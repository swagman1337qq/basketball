// Real players: a new league from a roster file you load yourself (start screen → Players → Real players). The file
// (real names, teams, contracts and last season's stats; docs/REAL_ROSTER_FORMAT.md) never ships with the game: it stays
// in this browser (db/realRoster.ts). Game.makeDB seats these players instead of making rosters; everything around them
// (draft classes, players abroad, owners, coaches) is the game's own. Each real player carries p.rl: he gets the plain
// portrait (engine/PlainPortrait.tsx), no invented hometown, college, relatives or past seasons, and a neutral personality.
import type { Game } from './Game';
import { nums } from './cba';
import { initCeil, refreshPot, setTruePot, unsqueezeTop } from './potential';
import { inchesOf, shiftOvr, syncOvr, teamRating } from './ratings';
import { ensureTen, initTendencies } from './tendencies';

export interface RealPlayer {
  team: string | null; // the NBA team's code; null: a free agent
  first: string;
  last: string;
  pos: string;
  age: number;
  hgt: [number, number];
  wt: number | null;
  country: string;
  num: number | null;
  draft: { year: number; pick: number | null } | null; // pick null: undrafted; draft null: unknown
  yos: number | null;
  since: number | null; // the year he joined his team
  contract: { type: 'standard' | 'rookie' | 'twoWay'; sal: number[]; opt?: { kind: 'player' | 'team'; season: number } } | null;
  stats: Record<string, any> | null; // last season, per game
}
export interface RealRoster {
  label: string;
  players: RealPlayer[];
}

const GRP: Record<string, string> = { PG: 'G', SG: 'G', G: 'G', GF: 'W', SF: 'W', F: 'W', PF: 'B', FC: 'B', C: 'B' };
// The motive of a real player: nothing counts double for him (Game.moodOf), and no motive is made up for him.
export const BALANCED = 'A bit of everything';
const cl = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

// Which of this league's clubs each NBA team's players join: the same city or area where there is one.
export const SEAT: Record<string, string> = {
  ATL: 'ATL',
  BOS: 'INL',
  BKN: 'NWK',
  CHA: 'CHA',
  CHI: 'CHI',
  CLE: 'CLE',
  DAL: 'DAL',
  DEN: 'DEN',
  DET: 'DET',
  GSW: 'OAK',
  HOU: 'HOU',
  IND: 'CIN',
  LAC: 'SD',
  LAL: 'LA',
  MEM: 'NSH',
  MIA: 'BHM',
  MIL: 'STL',
  MIN: 'MIN',
  NOP: 'AUS',
  NYK: 'NY',
  OKC: 'SEA',
  ORL: 'RIC',
  PHI: 'PHI',
  PHX: 'LV',
  POR: 'POR',
  SAC: 'SJ',
  SAS: 'SA',
  TOR: 'VAN',
  UTA: 'WAZ',
  WAS: 'BAL',
};

// A roster file's text, checked: the rosters, or what's wrong with it in plain words.
export function parseRealRoster(text: string): RealRoster | string {
  let o: any;
  try {
    o = JSON.parse(text);
  } catch {
    return 'That file isn’t a roster file (it isn’t valid JSON).';
  }
  const list = o?.players;
  if (!Array.isArray(list) || !list.length) return 'No players in that file (it needs a "players" list).';
  if (list.length > 900) return 'That file has ' + list.length + ' players; the most is 900.';
  const n: Record<string, number> = {},
    num = (v: any, a: number, b: number) => typeof v === 'number' && v >= a && v <= b;
  for (let i = 0; i < list.length; i++) {
    const h = list[i],
      who = 'Player ' + (i + 1) + (h?.first ? ' (' + h.first + ' ' + (h.last || '') + ')' : '');
    if (!h || typeof h.first !== 'string' || typeof h.last !== 'string') return who + ': needs "first" and "last" names.';
    if (!GRP[h.pos]) return who + ': "pos" must be one of PG, SG, G, GF, SF, F, PF, FC, C.';
    if (!num(h.age, 17, 50)) return who + ': "age" must be 17 to 50.';
    if (!Array.isArray(h.hgt) || !num(h.hgt[0], 5, 7) || !num(h.hgt[1], 0, 11)) return who + ': "hgt" must be [feet, inches].';
    if (h.team != null) {
      if (!SEAT[h.team]) return who + ': "' + h.team + '" isn’t an NBA team code.';
      const c = h.contract;
      if (!c || !['standard', 'rookie', 'twoWay'].includes(c.type)) return who + ': needs a "contract" (standard, rookie or twoWay).';
      if (!Array.isArray(c.sal) || !c.sal.length || c.sal.length > 7 || !c.sal.every((x: any) => num(x, 1, 2e8)))
        return who + ': "sal" must list his salary in dollars for each season.';
      if (c.type !== 'twoWay') n[h.team] = (n[h.team] || 0) + 1;
    }
  }
  const short = Object.keys(SEAT).find(t => (n[t] || 0) < 13);
  if (short) return short + ' has ' + (n[short] || 0) + ' players; every team needs at least 13 on standard contracts.';
  return { label: typeof o.label === 'string' && o.label.trim() ? o.label.trim() : 'Real players', players: list };
}

// Last season's attempts, worked back from his points, percentages, share of shots from three and free-throw rate.
function shots(s: any) {
  const fg = s.fgPct ?? 0.46,
    tp = s.threePct ?? 0.33,
    ft = s.ftPct ?? 0.74,
    sh = s.threeShare ?? 0.38,
    fr = s.ftRate ?? 0.24,
    fga = (s.ppg || 0) / Math.max(0.5, 2 * fg + sh * tp + fr * ft),
    tpa = fga * sh;
  return { fg, tp, ft, fga, tpa, fta: fga * fr, two: tpa < fga ? cl((fga * fg - tpa * tp) / (fga - tpa), 0.3, 0.8) : fg };
}
// How good he is, on one scale (a star is about 20, the end of a bench 3): last season's play, and what teams pay him
// (the only sign of defense a box score misses), or his draft slot while he's on a rookie deal. The less he played, the less it counts.
export function realValue(h: RealPlayer): number {
  const s = h.stats,
    c = h.contract,
    abroad = s?.league ? 0.45 : 1; // G League numbers
  let play = 0,
    seen = 0;
  if (s?.ppg != null) {
    const a = shots(s),
      mpg = s.mpg ?? Math.min(34, 10 + s.ppg * 1.3),
      tov = a.fga * 0.13 + (s.apg || 0) * 0.22,
      made = a.fga * a.fg,
      gs =
        s.ppg +
        0.4 * made -
        0.7 * a.fga -
        0.4 * a.fta * (1 - a.ft) +
        0.45 * (s.rpg || 0) +
        (s.spg || 0) +
        0.7 * (s.apg || 0) +
        0.7 * (s.bpg || 0) -
        tov;
    play = (0.8 * gs + 0.1 * mpg) * abroad;
    seen = cl(((s.gp ?? 25) * mpg) / 1100, 0, 1);
  }
  const slot = h.draft?.pick ?? 60,
    young = c?.type === 'rookie' || (h.yos ?? 9) < 3,
    other = young ? 12.5 - 2.35 * Math.log(slot) : c && c.type === 'standard' ? 3 + 29 * Math.pow(c.sal[0] / 165e6, 0.6) : 2.8;
  const w = seen * (young ? 0.92 : 0.72);
  return play * w + other * (1 - w) - Math.max(0, h.age - 34) * 0.12;
}
// The overalls of a league the game makes itself, best player first (six new leagues averaged), so a real league starts
// with the same spread of talent. The end of a real bench is deeper than a made-up one's raw 14th men.
const CURVE: [number, number][] = [
  [1, 70.5],
  [2, 69.5],
  [3, 68.5],
  [5, 67.2],
  [10, 65.5],
  [15, 64.4],
  [20, 63.5],
  [30, 62.3],
  [50, 60.3],
  [80, 56.9],
  [100, 55.1],
  [150, 51.6],
  [200, 48.8],
  [250, 46.4],
  [300, 43.9],
  [350, 41.2],
  [450, 38.5],
  [600, 35],
  [900, 30],
];
export function curveAt(rank: number) {
  const j = Math.max(
      1,
      CURVE.findIndex(c => c[0] >= rank),
    ),
    [a, x] = CURVE[j - 1],
    [b, y] = CURVE[j];
  return x + ((y - x) * (cl(rank, a, b) - a)) / (b - a);
}
// Room to grow, by age: most for the youngest and the high picks, less for a player who is already a star.
const GROW: Record<number, number> = { 18: 18, 19: 17, 20: 15, 21: 12, 22: 9, 23: 6.5, 24: 4.5, 25: 3, 26: 1.5 };
export function realCeiling(h: RealPlayer, ovr: number) {
  const k = h.draft?.pick ?? 61,
    f = k <= 5 ? 1.15 : k <= 14 ? 1 : k <= 30 ? 0.85 : 0.6;
  return ovr + Math.max(0.5, (GROW[h.age] || 0) * f * cl(1 - (ovr - 50) / 45, 0.4, 1.1));
}
// His skills, leaned toward last season's numbers (per 36 minutes); the overall is set after.
function shape(p: any, s: any) {
  if (!s || s.ppg == null || !s.mpg || (s.gp || 0) * s.mpg < 150) return;
  const a = shots(s),
    k = 36 / s.mpg,
    three = a.tpa * k,
    tp = 0.355 + (a.tp - 0.355) * cl(((s.gp || 0) * a.tpa) / 250, 0.1, 1),
    ast = (s.apg || 0) * k,
    reb = (s.rpg || 0) * k;
  const want: Record<string, number> = {
    tp: three < 0.6 ? 22 : cl(40 + (tp - 0.355) * 260 + Math.min(20, three * 2.2), 20, 95),
    ft: cl(36 + (a.ft - 0.55) * 130, 12, 95),
    fg: cl(42 + (a.ft - 0.7) * 70 + (a.fga * k - 12) * 1.2, 18, 90),
    pss: cl(28 + ast * 6, 18, 95),
    drb: cl(34 + ast * 4 + (p.grp === 'G' ? 10 : p.grp === 'W' ? 3 : -6), 12, 92),
    reb: cl(24 + reb * 3.7, 15, 95),
    box: cl(24 + reb * 3.4, 15, 92),
    blk: cl(24 + (s.bpg || 0) * k * 16, 10, 97),
    stl: cl(26 + (s.spg || 0) * k * 17, 12, 92),
    lay: cl(42 + (a.two - 0.52) * 110 + a.fta * k * 2.2, 15, 92),
  };
  for (const r in want) if (p.r[r] != null) p.r[r] = Math.round(p.r[r] * 0.3 + want[r] * 0.7);
  syncOvr(p);
}

// Make the file's players and put them on their clubs. Returns the unsigned ones.
export function seatReal(g: Game, R: RealRoster, teams: any[], rosters: Record<number, number[]>): number[] {
  const db: any = g.db,
    tidOf: Record<string, number> = {};
  Object.entries(SEAT).forEach(([nba, abbr]) => (tidOf[nba] = teams.findIndex(t => t.abbr === abbr)));
  if (Object.values(tidOf).some(t => t < 0) || teams.length !== 30) throw new Error('Real players need the default 30 teams.');
  const fa: number[] = [];
  teams.forEach(t => {
    rosters[t.tid] = [];
    t.str = 50;
  });
  const ranked = R.players.map(h => ({ h, v: realValue(h) })).sort((a, b) => b.v - a.v);
  // A team over the 15-man limit lets go of its least valuable player.
  const std: Record<string, number> = {},
    cut = new Set<RealPlayer>();
  ranked.forEach(({ h }) => {
    if (h.team && h.contract?.type !== 'twoWay' && (std[h.team] = (std[h.team] || 0) + 1) > 15) cut.add(h);
  });
  ranked.forEach(({ h }, i) => {
    const target = curveAt(i + 1),
      c = db.C[h.country] ? h.country : 'US',
      p: any = g.mkPlayer(unsqueezeTop(target), h.age, { [c]: 1 }, 0, GRP[h.pos]),
      tid = h.team && !cut.has(h) ? tidOf[h.team] : null;
    ['native', 'nativeFirst', 'nativeLast', 'familyFirst', 'nOrder', 'nSep', 'state', 'gem', 'mix', 'tribe2', 'nat', 'race'].forEach(
      k => delete p[k],
    );
    Object.assign(p, { rl: 1, first: h.first, last: h.last, name: h.first + ' ' + h.last, pos: h.pos, posLock: true });
    // Only what the file says: no hometown, college or ethnic background is made up for him.
    Object.assign(p, { rep: c, born: c, raised: c, her: c, heritage: '', city: '', elig: [{ c, why: 'citizen by birth' }] });
    p.from = { team: '', lg: '', country: c };
    p.pers = { mot: BALANCED, work: 50, mal: 50 };
    const inches = h.hgt[0] * 12 + h.hgt[1],
      delta = inches - inchesOf(p.hgt);
    p.hgt = h.hgt[0] + '′' + h.hgt[1] + '″';
    p.r.hgt = cl(p.r.hgt + delta * 4, 4, 99);
    p.wing = inches + 4; // the NBA average for his height: the file has no wingspans
    if (h.wt) p.wt = h.wt;
    if (h.num != null) p.num = p.numFav = String(h.num);
    shape(p, h.stats);
    shiftOvr(p, target);
    delete p.ceil;
    initCeil(p, p.ovr);
    setTruePot(p, realCeiling(h, p.ovr), false);
    p.perr = 0;
    refreshPot(p);
    delete p.ten;
    delete p.tenQ;
    initTendencies(p, { roles: g.rolesOf(p) });
    ensureTen(p);
    const pick = h.draft?.pick;
    p.draft = h.draft?.year ?? 2026 - (h.yos ?? Math.max(0, h.age - 22));
    p.dr = pick ? { rd: pick <= 30 ? 1 : 2, pick: ((pick - 1) % 30) + 1 } : null;
    p.yos0 = h.yos ?? Math.max(0, 2026 - p.draft);
    p.rookie = tid != null && h.contract?.type === 'rookie';
    p.yrsWith = tid != null && h.since ? Math.max(0, 2026 - h.since) : 0;
    p.exp = 2027;
    p.rc = tid != null ? h.contract : null; // read by realContracts, then dropped
    (tid != null ? rosters[tid] : fa).push(p.id);
  });
  teams.forEach(t => rosters[t.tid].sort((a, b) => db.P[b].ovr - db.P[a].ovr));
  const avg = teams.reduce((a, t) => a + teamRating(db.P, rosters[t.tid]), 0) / teams.length;
  teams.forEach(t => (t.str = 50 + (teamRating(db.P, rosters[t.tid]) - avg)));
  return fa;
}

// His contract as the file has it. The game keeps one yearly raise per contract, so a deal whose pay jumps (an extension
// already signed) becomes this contract plus that extension; smaller steps are evened out between the first and last year.
export function realContracts(g: Game, rosters: Record<number, number[]>) {
  const P = g.db.P,
    N = nums(g);
  Object.keys(rosters).forEach(k =>
    rosters[+k].forEach(id => {
      const p = P[id],
        c = p.rc as RealPlayer['contract'];
      if (!c) return;
      delete p.rc;
      const tid = +k;
      if (c.type === 'twoWay') {
        Object.assign(p, { ctype: 'twoWay', amt: N.TWO_WAY, capOverride: 0, twoWay: { tid, games: 0 }, raise: 0, exp: 2027 });
        return;
      }
      const m = c.sal.map(x => +(x / 1e6).toFixed(2)),
        slope = (a: number[]) => (a.length > 1 ? +((a[a.length - 1] / a[0] - 1) / (a.length - 1)).toFixed(4) : 0);
      let n = m.length;
      if (c.type === 'rookie') n = cl(p.draft + 4 - 2026, 1, m.length);
      else {
        const j = m.findIndex((x, i) => i > 0 && x > 8 && x / m[i - 1] > 1.12);
        if (j > 0) n = j;
      }
      const now = m.slice(0, n),
        later = m.slice(n, n + 5);
      p.amt = p.raiseBase = now[0];
      p.raise = slope(now);
      p.exp = 2026 + n;
      p.opt = c.opt && c.opt.season <= p.exp ? { ...c.opt } : undefined;
      if (later.length) p.ext = { amt: later[0], yrs: later.length, raise: slope(later), start: p.exp + 1, ovr: p.ovr };
      if (c.type === 'rookie') {
        p.ctype = 'rookie';
        p.rookieScale = { pick: p.dr?.pick ?? 30, tid };
      } else p.ctype = p.amt <= N.min(p.yos0) * 1.05 ? 'min' : p.amt >= N.max(p.yos0) - 0.05 ? 'max' : 'standard';
      if (p.yrsWith >= p.yos0) p.draftTid = tid;
      p.contractMeta = {
        season: 2027,
        service: p.yos0,
        cap: N.CAP,
        max: N.max(p.yos0),
        maxAtSigning: p.ctype === 'max',
        source: 'initial',
      };
    }),
  );
}

// The worst-roster and hopeless starts move players between clubs: a two-way deal moves with him, and ends if he's now unsigned.
export function retieTwoWays(g: Game) {
  const P = g.db.P;
  g.db.teams.forEach((t: any) =>
    g.db.rosters[t.tid].forEach((id: number) => {
      if (P[id].rl && P[id].twoWay) P[id].twoWay.tid = t.tid;
    }),
  );
  g.db.fa.forEach((id: number) => {
    const p = P[id];
    if (!p.rl || !p.twoWay) return;
    delete p.twoWay;
    delete p.ctype;
    delete p.capOverride;
  });
}
