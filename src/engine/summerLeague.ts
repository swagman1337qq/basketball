// Summer League (2026-11-22; Las Vegas format, its own tab, no kept stats 2026-12-05). In July (free agency) every team
// takes its young players (rookies, second-year players, two-ways, anyone 22 or under; no starters but rookies) and fills out to 8–12 with free
// agents 25 and under it invites: you pick up to SL_INV (the rest are picked for you), AI teams invite by position need.
// The games are on the CCP's light model (ccp.ts ccpQuickGame, about 0.4 ms a game), Las Vegas style: four group games
// each (July 10, 11, 13, 14), then the top four play semifinals and everyone else a placement game (July 16), and the
// final (July 17). That's 76 games for 30 teams, about what the old five rounds cost (75), and each team's side is
// built once a summer instead of for every game, so a summer costs a little less than before.
//  • Nothing extra while you sim: the save holds each game's teams, score and seed. Box scores are kept in memory while
//    you play (slBox) and rebuilt from the seed when you open one after reloading (the same random draws and the
//    summer's league baselines, s.sl.norms, so the same game; checked against the saved score, else the score alone).
//  • No stats are kept after the summer: the totals (s.sl.tot) feed the tab, profiles, leaders and standouts during
//    free agency and are dropped at training camp (slEnd, Game.startPreseason) with the schedule's seeds. The standings,
//    the bracket's scores and the champion stay until the next summer.
//  • Your scouts watch (+3 intel on everyone who played). Standouts (still free agents, 3+ games, a Game Score of 10 a
//    game or more, the best dozen) earn a two-way from the AI team that brought them if it has a slot and they're
//    eligible, or a Mailbox note if they were yours.
// Nothing here runs during the season.
import type { Game } from './Game';
import { ccpQuickGame, simSide } from './ccp';
import { applySigning } from './contracts';
import { nums, twoWayIds, TWO_WAY_MAX, yosOf } from './cba';
import { mulberry32 } from './rng';

// Free agency days of the games: group rounds, then semifinals and placement games, then the final.
export const SL_DAYS = [10, 11, 13, 14, 16, 17];
export const SL_DAY = SL_DAYS[0];
export const SL_ROUNDS = 4;
export const SL_INV = 6;
const SL_MAX = 12,
  SL_MIN = 8,
  NEED: Record<string, number> = { G: 4, W: 4, B: 4 }; // a summer roster's balance: 4 guards, 4 wings, 4 bigs
export const SL_K = ['min', 'pts', 'fgm', 'fga', 'tpm', 'tpa', 'ftm', 'fta', 'orb', 'drb', 'ast', 'stl', 'blk', 'tov', 'pf'] as const;
export type SlLine = { y: number; tid: number; gp: number } & Record<(typeof SL_K)[number], number>;
// A game: day index (SL_DAYS), kind (group, semifinal, placement, final), teams, seed, and once played the score.
export type SlGame = { d: number; k: 'g' | 's' | 'c' | 'f'; h: number; a: number; seed: number; hs?: number; as?: number; ot?: number };
export const SL_KIND = { g: 'Group game', s: 'Semifinal', c: 'Placement game', f: 'Final' } as const;

// Who can be invited: a free agent 25 or under who's still trying to make the league. A rotation player (47+) or one with a
// qualifying offer waits for his contract (2026-12-27: stars without a deal in July played here, and a two-way kept them at $0.7M
// for two years; about one starter a summer).
export const slEligible = (g: Game, s: any, p: any) =>
  !!p && !p.retired && p.age <= 25 && p.ovr < 47 && !p.rfa && (s.fa || []).includes(p.id);
export const slOpen = (g: Game, s: any) =>
  (s.phase === 'draft' && (s.picks || []).length > 0 && (s.picks || []).every((x: any) => x.pid)) ||
  s.phase === 'preFA' ||
  (s.phase === 'fa' && g.faDayOf(s) < SL_DAY && s.sl?.y !== g.Y);
export const slInvites = (g: Game, s: any): number[] => (s.slInv?.y === g.Y ? s.slInv.ids : []);
export function slInvite(g: Game, s: any, pid: number, on: boolean): string {
  const p = g.db.P[pid];
  if (!slOpen(g, s)) return 'Summer League invites close when it starts on July ' + SL_DAY + '.';
  if (on && !slEligible(g, s, p))
    return p?.age <= 25 && (s.fa || []).includes(pid)
      ? p.name + ' expects a real contract: he won’t play in the Summer League.'
      : 'Only free agents 25 and under can be invited.';
  const cur = slInvites(g, s).filter(id => id !== pid);
  if (on && cur.length >= SL_INV) return 'You can invite ' + SL_INV + ' players.';
  g.setState({ slInv: { y: g.Y, ids: on ? [...cur, pid] : cur } });
  return '';
}
const gmsc = (l: any) =>
  l.pts +
  0.4 * l.fgm -
  0.7 * l.fga -
  0.4 * (l.fta - l.ftm) +
  0.7 * l.orb +
  0.3 * l.drb +
  l.stl +
  0.7 * l.ast +
  0.7 * l.blk -
  0.4 * l.pf -
  l.tov;
export const slGmSc = (l: SlLine) => (l.gp ? gmsc(l) / l.gp : 0);
// A player's totals this summer (s.sl.tot: [tid, gp, ...SL_K]), while they're kept.
export function slLine(g: Game, s: any, pid: number): SlLine | undefined {
  const t = s.sl?.y === g.Y ? s.sl.tot?.[pid] : null;
  if (!t) return undefined;
  const L: any = { y: s.sl.y, tid: t[0], gp: t[1] };
  SL_K.forEach((k, i) => (L[k] = t[2 + i]));
  return L;
}
const grp = (p: any) => (p?.grp === 'G' || p?.grp === 'W' || p?.grp === 'B' ? p.grp : 'W');

// The rosters: each team's young players, then invites (yours first), the rest chosen by position need. The pick order
// is fixed for the summer (seeded by the year), so the preview before July 10 is what happens unless players sign.
export function slRosters(g: Game, s: any): Record<number, number[]> {
  const P = g.db.P,
    used = new Set<number>(),
    out: Record<number, number[]> = {};
  const tids: number[] = s.teams.map((t: any) => t.tid);
  tids.forEach(tid => {
    const own = (s.rosters[tid] || [])
      .filter((id: number) => {
        const p = P[id];
        // A starter (52+) is done with it after his rookie year, like the NBA's.
        return p && !p.inj && (p.ctype === 'twoWay' || yosOf(g, p) <= 1 || p.age <= 22) && (p.ovr < 52 || yosOf(g, p) === 0);
      })
      .sort((a: number, b: number) => P[b].ovr - P[a].ovr)
      .slice(0, SL_MAX - 3);
    own.forEach((id: number) => used.add(id));
    out[tid] = own;
  });
  const val = (id: number) => P[id].ovr * 0.6 + P[id].pot * 0.4;
  const pool = (s.fa || []).filter((id: number) => slEligible(g, s, P[id]) && !P[id].inj).sort((a: number, b: number) => val(b) - val(a));
  const inv: Record<number, number> = {};
  const mine = (s.managed || [s.me]).filter((t: number) => out[t]);
  slInvites(g, s)
    .filter(id => pool.includes(id))
    .forEach(id => {
      const t = mine.find((t: number) => out[t].length < SL_MAX);
      if (t == null || used.has(id)) return;
      out[t].push(id);
      used.add(id);
      inv[t] = (inv[t] || 0) + 1;
    });
  // The rest, a pick at a time in a fixed shuffled order: each team takes the best player left at the position it's
  // shortest of, up to SL_INV invites and at least SL_MIN players.
  const rnd = mulberry32(g.Y * 7919 + 17),
    order = tids
      .map(t => [t, rnd()] as [number, number])
      .sort((a, b) => a[1] - b[1])
      .map(x => x[0]);
  for (let round = 0; round < SL_INV; round++)
    order.forEach(tid => {
      if (out[tid].length >= SL_MAX || (inv[tid] || 0) >= SL_INV || (round >= 2 && out[tid].length >= SL_MIN)) return;
      const have: Record<string, number> = { G: 0, W: 0, B: 0 };
      out[tid].forEach(id => have[grp(P[id])]++);
      const want = (['G', 'W', 'B'] as const).slice().sort((a, b) => have[a] - NEED[a] - (have[b] - NEED[b]))[0];
      const id = pool.find((x: number) => !used.has(x) && grp(P[x]) === want) ?? pool.find((x: number) => !used.has(x));
      if (id == null) return;
      out[tid].push(id);
      used.add(id);
      inv[tid] = (inv[tid] || 0) + 1;
    });
  return out;
}

// In memory only (never saved): each team's side for the summer and the box scores played this session.
const MEM = new WeakMap<object, { y: number; sides: Record<number, any>; boxes: Map<number, any> }>();
function mem(g: Game) {
  let m = MEM.get(g);
  if (!m || m.y !== g.Y) MEM.set(g, (m = { y: g.Y, sides: {}, boxes: new Map() }));
  return m;
}
function sideOf(g: Game, s: any, tid: number) {
  const m = mem(g);
  if (!m.sides[tid]) {
    const T = s.teams[tid],
      P = g.db.P;
    m.sides[tid] = simSide(g, tid, T.region + ' ' + T.name, T.abbr, s.sl.ros[tid] || []); // in rotation order, fixed for the summer
  }
  return m.sides[tid];
}
// One game on its own seed (the league's random draws untouched), with the score after each quarter.
function play(g: Game, s: any, gm: SlGame) {
  const old = Math.random,
    qs: number[][] = [];
  Math.random = mulberry32(gm.seed);
  try {
    return { ...ccpQuickGame(g, sideOf(g, s, gm.h), sideOf(g, s, gm.a), qs, s.sl.norms), qs };
  } finally {
    Math.random = old;
  }
}
// A game's box score: kept from when it was played this session, or replayed from its seed (checked against the score).
export function slBox(g: Game, s: any, i: number): { home: any; away: any; ot: number; qs: number[][] } | null {
  const gm: SlGame | undefined = s.sl?.y === g.Y ? s.sl.games?.[i] : undefined;
  if (!gm || gm.hs == null || !s.sl.ros) return null;
  const m = mem(g);
  let r = m.boxes.get(i);
  if (!r) {
    r = play(g, s, gm);
    if (r.home.pts !== gm.hs || r.away.pts !== gm.as) return null; // a player changed since: the score stands alone
    m.boxes.set(i, r);
  }
  return r;
}

// Group standings: wins, then point difference, then points scored.
export function slStandings(s: any): number[] {
  const rec: Record<number, number[]> = s.sl?.rec || {};
  return Object.keys(rec)
    .map(Number)
    .sort((a, b) => rec[b][0] - rec[a][0] || rec[b][2] - rec[b][3] - (rec[a][2] - rec[a][3]) || rec[b][2] - rec[a][2] || a - b);
}
const winner = (x: SlGame) => ((x.hs ?? 0) > (x.as ?? 0) ? x.h : x.a);

// Four group rounds of random pairings, avoiding rematches where possible (an odd team sits out a round in turn).
function groupSchedule(tids: number[]): { d: number; h: number; a: number }[] {
  const out: { d: number; h: number; a: number }[] = [],
    met = new Set<number>(),
    sat = new Set<number>(),
    key = (a: number, b: number) => (a < b ? a * 4096 + b : b * 4096 + a);
  const shuffled = () => {
    const o = tids.slice();
    for (let i = o.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1)),
        t = o[i];
      o[i] = o[j];
      o[j] = t;
    }
    return o;
  };
  for (let r = 0; r < SL_ROUNDS; r++) {
    let best: number[] = [],
      bestRe = Infinity;
    for (let tr = 0; tr < 30 && bestRe > 0; tr++) {
      let o = shuffled();
      if (o.length % 2) {
        const sit = o.find(t => !sat.has(t)) ?? o[0];
        o = [...o.filter(t => t !== sit), sit];
      }
      let re = 0;
      for (let i = 0; i + 1 < o.length; i += 2) if (met.has(key(o[i], o[i + 1]))) re++;
      if (re < bestRe) {
        best = o;
        bestRe = re;
      }
    }
    if (best.length % 2) sat.add(best[best.length - 1]);
    for (let i = 0; i + 1 < best.length; i += 2) {
      met.add(key(best[i], best[i + 1]));
      out.push({ d: r, h: best[i], a: best[i + 1] });
    }
  }
  return out;
}
const seedOf = () => Math.floor(Math.random() * 2147483647);

// Play every Summer League day up to today's free agency day (several at once after a jump). Returns the state
// update, or null when nothing is due.
export function slAdvance(g: Game, s: any) {
  if (s.phase !== 'fa') return null;
  const fd = g.faDayOf(s),
    Y = g.Y;
  if (fd < SL_DAY || (s.sl?.y === Y && s.sl.done)) return null;
  let sl: any = s.sl?.y === Y ? { ...s.sl, games: s.sl.games.slice(), rec: { ...s.sl.rec }, tot: { ...s.sl.tot } } : null;
  if (!sl) {
    const ros = slRosters(g, s),
      tids = Object.keys(ros)
        .map(Number)
        .filter(t => ros[t].length >= 5);
    const games: SlGame[] = groupSchedule(tids).map(x => ({ ...x, k: 'g' as const, seed: seedOf() }));
    sl = {
      y: Y,
      ros: Object.fromEntries(tids.map(t => [t, ros[t].slice().sort((a: number, b: number) => g.db.P[b].ovr - g.db.P[a].ovr)])), // rotation order
      games,
      rec: Object.fromEntries(tids.map(t => [t, [0, 0, 0, 0]])),
      norms: g.db.norms ? JSON.parse(JSON.stringify(g.db.norms)) : undefined, // the summer's baselines, for exact replays
      tot: {},
      champ: null,
      done: false,
    };
    MEM.delete(g);
  }
  const m = mem(g),
    fresh = new Set<string>(); // totals and records copied once per call (the state before stays as it was)
  const own = (o: any, k: string | number, init: () => number[]) => {
    const id = typeof k === 'number' ? 'r' + k : k;
    if (!fresh.has(id)) {
      o[k] = (o[k] || init()).slice();
      fresh.add(id);
    }
    return o[k] as number[];
  };
  const playDay = (d: number) => {
    sl.games.forEach((gm: SlGame, i: number) => {
      if (gm.d !== d || gm.hs != null) return;
      const r = play(g, { ...s, sl }, gm);
      m.boxes.set(i, r);
      sl.games[i] = { ...gm, hs: r.home.pts, as: r.away.pts, ot: r.ot };
      if (gm.k === 'g')
        [
          [gm.h, r.home.pts, r.away.pts],
          [gm.a, r.away.pts, r.home.pts],
        ].forEach(([t, pf, pa]) => {
          const R = own(sl.rec, t, () => [0, 0, 0, 0]);
          R[pf > pa ? 0 : 1]++;
          R[2] += pf;
          R[3] += pa;
        });
      [
        [gm.h, r.home.box],
        [gm.a, r.away.box],
      ].forEach(([t, box]: any) =>
        Object.entries(box).forEach(([id, b]: any) => {
          if (!((b.min || 0) > 0)) return;
          const L = own(sl.tot, id, () => [t, 0, ...SL_K.map(() => 0)]);
          L[1]++;
          L[2] = Math.round((L[2] + b.min) * 10) / 10; // minutes keep a decimal; the counting stats are whole
          for (let j = 1; j < SL_K.length; j++) L[2 + j] += b[SL_K[j]] || 0;
        }),
      );
    });
  };
  for (let d = 0; d < SL_DAYS.length && SL_DAYS[d] <= fd; d++) {
    if (d === SL_ROUNDS && !sl.games.some((x: SlGame) => x.d === d)) {
      // Semifinals 1 v 4 and 2 v 3; everyone else a placement game by group rank (5 v 6, 7 v 8, …).
      const r = slStandings({ sl });
      if (r.length >= 4) sl.games.push({ d, k: 's', h: r[0], a: r[3], seed: seedOf() }, { d, k: 's', h: r[1], a: r[2], seed: seedOf() });
      for (let i = 4; i + 1 < r.length; i += 2) sl.games.push({ d, k: 'c', h: r[i], a: r[i + 1], seed: seedOf() });
    }
    if (d === SL_ROUNDS + 1 && !sl.games.some((x: SlGame) => x.d === d)) {
      const semis = sl.games.filter((x: SlGame) => x.k === 's');
      if (semis.length === 2) sl.games.push({ d, k: 'f', h: winner(semis[0]), a: winner(semis[1]), seed: seedOf() });
    }
    playDay(d);
  }
  const fin = sl.games.find((x: SlGame) => x.k === 'f' && x.hs != null);
  if (!fin && !(SL_DAYS[SL_DAYS.length - 1] <= fd)) return { sl, box: null, lgLog: [], notices: [], intel: null };
  sl.champ = fin ? winner(fin) : (slStandings({ sl })[0] ?? null);
  sl.done = true;
  return { sl, ...slFinish(g, s, sl) };
}

// The end of the summer: standouts' two-ways, your notes, the champion in the league log, your scouts' intel.
function slFinish(g: Game, s: any, sl: any) {
  const P = g.db.P,
    T = s.teams,
    N = nums(g),
    champ = sl.champ;
  const line = (id: number) => slLine(g, { ...s, sl }, id)!;
  const box = { rosters: { ...s.rosters }, fa: (s.fa || []).slice(), overseas: (s.overseas || []).slice(), cap: { ...(s.cap || {}) } },
    lgLog: any[] = [],
    notices: any[] = [];
  const standouts = Object.keys(sl.tot)
    .map(Number)
    .map(id => ({ id, L: line(id) }))
    .map(x => ({ ...x, gs: slGmSc(x.L) }))
    .filter(x => x.L.gp >= 3 && slEligible(g, s, P[x.id]) && x.gs >= 10)
    .sort((a, b) => b.gs - a.gs)
    .slice(0, 12);
  const mineT = new Set<number>(s.managed || [s.me]);
  standouts.forEach(({ id, L, gs }) => {
    const p = P[id],
      tid = L.tid,
      ppg = (L.pts / L.gp).toFixed(1);
    if (mineT.has(tid)) {
      notices.push({
        tone: 'good',
        title: 'Summer League standout: ' + p.name,
        lines: [
          p.name +
            ' (your invite) averaged ' +
            ppg +
            ' points (Game Score ' +
            gs.toFixed(1) +
            '). He’s still a free agent: sign him if you want him.',
        ],
      });
      return;
    }
    if (yosOf(g, p) > 3 || twoWayIds(g, box.rosters[tid] || []).length >= TWO_WAY_MAX) return;
    const text = applySigning(g, { ...s, rosters: box.rosters, cap: box.cap }, box, tid, p, { method: 'twoWay', amt: N.TWO_WAY, years: 2 });
    lgLog.push({
      day: s.day,
      type: 'Signing',
      teams: T[tid].abbr,
      text: text + ' after a strong Summer League (' + ppg + ' ppg)',
      pids: [id],
    });
  });
  const rank = slStandings({ sl });
  [...mineT].forEach(tid => {
    const R = sl.rec[tid];
    if (!R) return;
    const games = sl.games.filter((x: SlGame) => x.hs != null && (x.h === tid || x.a === tid)),
      w = games.filter((x: SlGame) => winner(x) === tid).length;
    const best = (sl.ros[tid] || [])
      .filter((id: number) => sl.tot[id])
      .map((id: number) => ({ p: P[id], L: line(id) }))
      .sort((a: any, b: any) => slGmSc(b.L) - slGmSc(a.L))
      .slice(0, 3)
      .map((x: any) => x.p.name + ' ' + (x.L.pts / x.L.gp).toFixed(1) + ' ppg');
    notices.push({
      tone: 'info',
      title:
        'Summer League: ' + w + '–' + (games.length - w) + (tid === champ ? ', champions' : rank.indexOf(tid) < 4 ? ', semifinalists' : ''),
      lines: ['Your best: ' + best.join(', ') + '.', 'Every game and box score is on the Summer League tab until training camp.'],
    });
  });
  const fin = sl.games.find((x: SlGame) => x.k === 'f');
  lgLog.push({
    day: s.day,
    type: 'Summer League',
    teams: T[champ]?.abbr,
    text:
      (T[champ]?.region || '') +
      ' won the Summer League' +
      (fin?.hs != null
        ? ' (' + Math.max(fin.hs, fin.as!) + '–' + Math.min(fin.hs, fin.as!) + ' over ' + T[fin.h === champ ? fin.a : fin.h]?.abbr + ')'
        : ''),
  });
  const intel = { ...(s.intel || {}) };
  Object.keys(sl.tot).forEach(id => (intel[+id] = +Math.min(12, (intel[+id] || 0) + 3).toFixed(2)));
  return { box, lgLog, notices, intel };
}

// Training camp: no stats are kept. The standings, the bracket's scores and the champion stay until next summer.
export function slEnd(s: any) {
  if (!s.sl) return s.sl;
  const { y, rec, champ, games } = s.sl;
  return {
    y,
    rec,
    champ,
    games: (games || []).filter((x: SlGame) => x.k !== 'g' && x.hs != null).map(({ seed, ...x }: SlGame) => x),
    done: true,
  };
}
