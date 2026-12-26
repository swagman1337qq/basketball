// The trades the real league made in 2026-27 (data/realTrades.ts), in leagues with real players (2026-12-26): on its date each one
// happens here too, between the same two teams, with a mail that holds the sim. realEvents.ts runs them with the league's other
// news. Nothing is ever done for your own team, and a trade is off when one of its players has gone somewhere else: a mail says
// so, and the sim goes on. Until its date computer teams keep what a trade needs (`heldForTrade`: they don't trade or waive those
// players, nor offer those picks). You can still trade for them yourself.
import type { Game } from './Game';
import { fmtMoney as money } from './capModel';
import { DAY, seasonMax, stdIds, teamSalary } from './cba';
import { waivePlayer } from './contracts';
import { poolOf, poolWith, shareText } from './pickPools';
import { protLabel } from './pickRules';
import type { Notice } from './preFA';
import { newPicks, realPools } from './realPicks';
import { pickCut } from './rosterAI';
import { tradesOf } from './txlog';
import { REAL_TRADES, type RealTrade } from '../data/realTrades';
import { SEAT_TID } from '../data/realTeams';

const SEASON = 2027,
  NOTHING: ReadonlySet<any> = new Set(),
  NAMES = new WeakMap<object, Map<string, number>>(); // a league's real players by name
const idOf = (g: Game, name: string): number => {
  const P: any = g.db.P;
  let m = NAMES.get(P);
  if (!m) NAMES.set(P, (m = new Map((Object.values(P) as any[]).filter(p => p.rl).map(p => [p.name, p.id]))));
  return m.get(name) ?? -1;
};
const list = (a: string[], and = ' and ') => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + and + a[a.length - 1]);
// The players of a trade who aren't with the team that sends them (any more).
const gone = (g: Game, rosters: any, t: RealTrade): string[] =>
  [t.aP, t.bP].flatMap((names, i) => names.filter(n => !rosters[SEAT_TID[i ? t.b : t.a]]?.includes(idOf(g, n))));

// The asset team `from` sends for a pick on the list: that pick, or its share of the pool the pick went into. If it has given it
// away, or the league has no real traded picks (started before December 25, 2026), its own pick of that draft and round, else
// another one of that round, the nearest draft first. `later`: a draft the league hasn't got to yet (Game.ensureAssets); `other`:
// not the pick on the list.
type Sent = { a: any; later: boolean; other: boolean };
function pickFor(s: any, assets: any[], key: string, from: number, used: ReadonlySet<string>): Sent | null {
  const [y, rd, code] = key.split('-'),
    yr = +y,
    orig = SEAT_TID[code],
    pool = poolWith(s, yr, +rd, orig),
    later = !assets.some(a => a.yr === yr),
    mine = (xs: any[]) => xs.filter(a => a.owner === from && a.rd === +rd && !used.has(a.id)),
    his = mine(later ? newPicks(s, !!s.realPicks, yr, s.teams) : assets.filter(a => a.yr === yr)),
    it = his.find(a => (pool ? a.pool === pool.id : a.orig === orig && !a.pool));
  if (it) return { a: it, later, other: false };
  const a = his.find(a => a.orig === from && !a.pool) || his[0];
  if (a) return { a, later, other: true };
  const near = mine(assets.filter(a => a.yr > SEASON)).sort((p, q) => Math.abs(p.yr - yr) - Math.abs(q.yr - yr))[0];
  return near ? { a: near, later: false, other: true } : null;
}

const tooLate = (g: Game, day: number) => day >= g.ruleSlot(DAY.TRADE_DEADLINE),
  HELD = new WeakMap<object, { key: unknown[]; out: ReadonlySet<number | string> }>(); // the last answer, by s.rosters
export function heldForTrade(g: Game, s: any): ReadonlySet<number | string> {
  if (!(g.db as any).real || g.Y !== SEASON || s.phase !== 'regular' || tooLate(g, s.day)) return NOTHING;
  const done: string[] = s.realDone || [],
    key = [s.assets, s.realDone, s.managed, s.day],
    last = HELD.get(s.rosters);
  if (last?.key.every((x, i) => x === key[i])) return last.out;
  const out = new Set<number | string>();
  for (const t of REAL_TRADES) {
    if (done.includes(t.id) || g.isUser(s, SEAT_TID[t.a]) || g.isUser(s, SEAT_TID[t.b]) || gone(g, s.rosters, t).length) continue;
    [...t.aP, ...t.bP].forEach(n => out.add(idOf(g, n)));
    [t.aK, t.bK].forEach((keys, i) =>
      (keys || []).forEach(k => {
        const x = pickFor(s, s.assets || [], k, SEAT_TID[i ? t.b : t.a], NOTHING);
        if (x && !x.later) out.add(x.a.id);
      }),
    );
  }
  HELD.set(s.rosters, { key, out });
  return out;
}

// ── Words ──────────────────────────────────────────────────────────
const years = (y: number) => y - 1 + '–' + String(y).slice(2);
// "$14.0M this season and $14.0M in 2027–28 (team option)". On a rookie deal every year after the next option is one too.
function pay(g: Game, p: any): string {
  const option = (y: number) =>
      y > p.exp ? p.ext?.opt?.season === y && p.ext.opt.kind : (p.opt?.season === y || (p.rookieScale && p.opt?.season < y)) && p.opt.kind,
    parts = [money(p.amt) + ' this season'];
  for (let y = SEASON + 1; y <= p.exp + (p.ext?.yrs || 0); y++)
    parts.push(money(g.salAt(p, y)) + ' in ' + years(y) + (option(y) ? ' (' + option(y) + ' option)' : ''));
  return parts.length > 1 ? list(parts) : parts[0] + ', the last one of his contract';
}
// "Cleveland’s 2031 first-round pick", "2029 first-round pick (worst of Houston, Dallas and Phoenix)"
function pickText(s: any, a: any): string {
  const nm = (t: number) => s.teams[t].region,
    round = a.yr + ' ' + (a.rd === 1 ? 'first' : 'second') + '-round pick',
    pool = poolOf(s, a);
  return pool ? round + ' (' + shareText(pool, a.at, nm) + ')' : nm(a.orig) + '’s ' + round;
}
// The pick team `from` gave up in real life, whoever has it in this league.
function realPick(s: any, key: string, from: number): string {
  const [y, rd, code] = key.split('-'),
    own = { yr: +y, rd: +rd, orig: SEAT_TID[code] },
    all = { teams: s.teams, pools: realPools() }, // as on opening night, also in a league without the real picks
    pool = poolWith(all, own.yr, own.rd, own.orig),
    share = pool && newPicks(all, true, own.yr, s.teams).find(a => a.pool === pool.id && a.owner === from);
  return pickText(all, share || own);
}

export interface TradeCtx {
  s: any; // the state, read only (`teams` are the day's own copies)
  box: any; // rosters, cap and assets as the day leaves them
  day: number; // the day that was just played: the trade is dated the next one
  lgLog: any[];
  moved: Record<string, number>; // s.movedPicks to be: picks of drafts still to come that have a new owner (realPicks.ts newPicks)
}
export function runRealTrade(g: Game, t: RealTrade, x: TradeCtx): Omit<Notice, 'id'> | null {
  const { s, box, day } = x,
    T = s.teams,
    P: any = g.db.P,
    A = SEAT_TID[t.a],
    B = SEAT_TID[t.b],
    aP = t.aP.map(n => idOf(g, n)),
    bP = t.bP.map(n => idOf(g, n)),
    full = (tid: number) => 'the ' + T[tid].region + ' ' + T[tid].name,
    on = new Date(t.at[0], t.at[1] - 1, t.at[2]).toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
  if (tooLate(g, day)) return null;

  // Your own team's trades are up to you, and it takes every player to be where he was in real life.
  const mine = g.isUser(s, A) || g.isUser(s, B),
    away = gone(g, box.rosters, t);
  if (mine || away.length) {
    const got = (tid: number, names: string[], keys: string[] | undefined, from: number) =>
        '• ' + T[tid].region + ' got ' + list([...names, ...(keys || []).map(k => realPick(s, k, from))]) + '.',
      left = (names: string[], tid: number) => {
        const who = names.filter(n => away.includes(n));
        return who.length ? [list(who) + (who.length > 1 ? ' aren’t' : ' isn’t') + ' with ' + T[tid].region + ' anymore'] : [];
      };
    return {
      tone: 'info',
      title: mine ? 'Your team made a trade in real life' : 'A real trade that doesn’t happen here',
      lines: [
        'On ' + on + ', ' + full(A) + ' and ' + full(B) + ' made a trade in real life.',
        got(A, t.bP, t.bK, B),
        got(B, t.aP, t.aK, A),
        mine
          ? 'Nothing changes here: you make the trades for your team.'
          : 'Here ' + list([...left(t.aP, A), ...left(t.bP, B)]) + ', so it’s off.',
      ],
      pids: [...aP, ...bP].filter(id => P[id]),
      league: true,
      tag: 'Trade',
    };
  }

  // ── The trade ──
  const st = () => ({ ...s, day: day + 1, rosters: box.rosters, fa: box.fa, cap: box.cap, assets: box.assets, movedPicks: x.moved }),
    pays = () => [A, B].map(tid => teamSalary(g, st(), tid)),
    used = new Set<string>(),
    take = (keys: string[] | undefined, from: number) =>
      (keys || []).flatMap(key => {
        const k = pickFor(st(), box.assets, key, from, used);
        if (!k) return [];
        used.add(k.a.id);
        return [{ ...k, key, prot: k.a.prot ? undefined : t.prot?.[key] }];
      }),
    aK = take(t.aK, A),
    bK = take(t.bK, B),
    now = (ks: Sent[]) => ks.filter(k => !k.later).map(k => k.a.id as string),
    before = pays(),
    entry = g.execTrade(st(), box, { a: A, b: B, aP, bP, aK: now(aK), bK: now(bK), why: 'as in real life' }, day + 1),
    record = tradesOf(g)[tradesOf(g).length - 1],
    gives = [
      { ks: aK, from: A, to: B, sent: record.aK },
      { ks: bK, from: B, to: A, sent: record.bK },
    ];
  for (const { ks, from, to, sent } of gives)
    for (const k of ks) {
      if (k.later) {
        x.moved[k.a.id] = to;
        sent.push(k.a.id);
      } else if (k.prot) {
        // Nothing comes in its place when it stays; a debt that isn't the real one rolls over, as in any trade here (pickRules.ts).
        const cond = { prot: k.prot, by: from, ...(k.other ? {} : { alt: [] }) };
        box.assets = box.assets.map((a: any) => (a.id === k.a.id ? { ...a, ...cond } : a));
      }
    }
  const [aW, bW] = gives.map(({ ks, from }) =>
      ks.map(({ a, prot }) => {
        const n = prot || a.prot;
        return pickText(s, a) + (n ? ' (' + protLabel(n) + (prot ? ': ' + T[from].region + ' keeps it if it lands there' : '') + ')' : '');
      }),
    ),
    all = (ids: number[], picks: string[]) => list([...ids.map(id => P[id].name), ...picks]);
  x.lgLog.unshift({
    ...entry,
    text: T[A].region + ' traded ' + all(aP, aW) + ' to ' + T[B].region + ' for ' + all(bP, bW) + ' (as in real life)',
  });

  // More than 15 players: the least useful of the others has to go.
  const fresh = new Set([...aP, ...bP]),
    cut: string[] = [];
  for (const tid of [A, B])
    while (stdIds(g, box.rosters[tid]).length > seasonMax(s)) {
      const s2 = st(),
        p = pickCut(g, s2, tid, box.rosters[tid], fresh)?.p;
      if (!p) break;
      for (const text of waivePlayer(g, s2, box, tid, p, 'waive'))
        x.lgLog.unshift({ day: day + 1, type: 'Release', teams: T[tid].abbr, pids: [p.id], text });
      cut.push(T[tid].region + ' waived ' + p.name + ' to make room.');
    }

  const after = pays(),
    change = (d: number) => (Math.abs(d) < 0.05 ? 'no change' : (d > 0 ? 'up ' : 'down ') + money(Math.abs(d))),
    gets = (tid: number, ids: number[], picks: string[]) => [
      T[tid].region + ' gets:',
      ...ids.map(id => '• ' + P[id].name + ' (' + P[id].pos + ', ' + P[id].age + ', overall ' + P[id].ovr + '): ' + pay(g, P[id])),
      ...picks.map(k => '• ' + k),
    ],
    [a1, b1] = [aP, bP].map(ids => ids.map(id => P[id]).sort((p, q) => q.ovr - p.ovr)[0]?.name); // the best player each one sends
  return {
    tone: 'info',
    title: 'Trade: ' + [b1 && b1 + ' to ' + T[A].region, a1 && a1 + ' to ' + T[B].region].filter(Boolean).join(', '),
    lines: [
      'As in real life on ' + on + ', ' + full(A) + ' and ' + full(B) + ' make a trade.',
      ...gets(A, bP, bW),
      ...gets(B, aP, aW),
      'Payroll now: ' +
        [A, B].map((tid, i) => T[tid].region + ' ' + money(after[i]) + ' (' + change(after[i] - before[i]) + ')').join(', ') +
        '.',
      ...gives.flatMap(({ ks, from }) => {
        const no = ks.filter(k => k.other).map(k => realPick(s, k.key, from));
        return no.length
          ? [
              'Here ' +
                T[from].region +
                ' doesn’t have ' +
                list(no, ' or ') +
                ', so it sends ' +
                (no.length > 1 ? 'others.' : 'another one.'),
            ]
          : [];
      }),
      ...cut,
      ...(t.also ? ['In real life ' + t.also.replace('{a}', T[A].region).replace('{b}', T[B].region) + '. The game leaves that out.'] : []),
    ],
    pids: [...aP, ...bP].sort((p, q) => P[q].ovr - P[p].ovr),
    league: true,
    tag: 'Trade',
    stop: true,
  };
}
