// Picks shared by several teams, and picks promised under a condition (2026-12-25; the real traded picks of leagues with real
// players: realPicks.ts, docs/REAL_PICKS.md).
//
// A pool (s.pools) is a set of picks shared out by where they land: "Houston gets the better of its own and Brooklyn's,
// Brooklyn the worse". Each share is one asset: owned, valued and traded like any pick (a.pool, a.at: its place in the pool).
// Until lottery night a.orig is the pick it would be if the season ended today (seatPools, after every simulated day); then
// settlePools gives it the real one. Swaps on top of swaps are steps: a step's result can go into a later one.
//
// A condition (Cond): `top` N, the pick lands in the first N of the draft; `over` N, it lands after No. N (seconds: "only if
// it's 56–60"). Then it goes to `to` instead, and the team that loses it gets `alt`: other picks ('yr-rd-original team'), which
// can have a condition too. On a single pick or a share the condition is on the asset (a.prot / a.by for `top`, a.over /
// a.overTo for `over`, a.alt; pickRules.ts settles those), on a pick that goes into a pool it's in pool.in.
import type { Game } from './Game';
import { list } from './words';

export interface Alt {
  pick: string; // 'yr-rd-original team'
  top?: number;
  alt?: Alt[];
  from?: string; // the debt on that pick moves to this one (to whoever holds it)
  home?: boolean; // the debt on this pick is off: it stays with its own team
}
export interface Cond {
  top?: number;
  over?: number;
  to?: number;
  alt?: Alt[];
}
export interface PoolIn extends Cond {
  orig: number; // this team's pick leaves the pool…
  at: number | string; // …and takes this place (or stands for this result)
  for?: number; // the place whose holder gets `alt`
}
export type PoolStep = [picks: (number | string)[], shares: (number | string)[]]; // original teams or results → places or results, best first
export interface PickPool {
  id: string;
  yr: number;
  rd: number;
  steps: PoolStep[];
  in?: PoolIn[];
  lose?: Record<number, number>; // a pick another debt can call away: the place that goes with it
}

export const pickKey = (a: { yr: number; rd: number; orig: number }) => a.yr + '-' + a.rd + '-' + a.orig;
// n: where the pick lands (Infinity: there's no such pick, so no condition is met).
export const hits = (c: Cond, n: number) => Number.isFinite(n) && (c.top != null ? n <= c.top : c.over != null && n > c.over);

// Who gets which pick: place → original team, given each pick's number (a pick that doesn't exist: Infinity).
export function resolvePool(p: PickPool, no: (orig: number) => number): { seat: number[]; fired: PoolIn[] } {
  const seat: number[] = [],
    res: Record<string, number> = {},
    fired: PoolIn[] = [];
  const put = (o: number | string, orig: number) => (typeof o === 'number' ? (seat[o] = orig) : (res[o] = orig));
  for (const [picks, shares] of p.steps) {
    let a = picks.map(x => (typeof x === 'number' ? x : res[x])),
      left = shares;
    for (const h of p.in || [])
      if (picks.includes(h.orig) && hits(h, no(h.orig))) {
        a = a.filter(x => x !== h.orig);
        left = left.filter(o => o !== h.at);
        put(h.at, h.orig);
        fired.push(h);
      }
    a.sort((x, y) => no(x) - no(y));
    left.forEach((o, i) => put(o, a[i]));
  }
  return { seat, fired };
}

// This year's shares, each with the pick it would be if the season ended today. The same array when nothing moved.
export function seatPools(g: Game, s: any, assets: any[] = s.assets): any[] {
  const now = (s.pools || []).filter((p: PickPool) => p.yr === g.Y);
  if (!now.length) return assets;
  const no = new Map<string, number>(g.boardOrder(s).map((x: any) => [(x.rd || 1) + '-' + x.orig, x.n])),
    seats = new Map<string, number[]>(now.map((p: PickPool) => [p.id, resolvePool(p, t => no.get(p.rd + '-' + t) ?? Infinity).seat]));
  let out = assets;
  assets.forEach((a, i) => {
    const t = a.pool ? seats.get(a.pool)?.[a.at] : null;
    if (t == null || t === a.orig) return;
    if (out === assets) out = assets.slice();
    out[i] = { ...a, orig: t };
  });
  return out;
}

// ── Words ────────────────────────────────────────────────────────────────────────────
type Node = number | { i: number; n: number; of: Node[] }; // a team's pick, or the i-th best of n
function nodeOf(p: PickPool, place: number | string): Node {
  const [picks, shares] = p.steps.find(([, o]) => o.includes(place))!,
    i = shares.indexOf(place),
    n = shares.length;
  // The better of (the better of A and B) and C is the best of A, B and C.
  const of = picks.flatMap((x): Node[] => {
    const y = typeof x === 'number' ? x : nodeOf(p, x);
    return typeof y === 'object' && ((i === 0 && y.i === 0) || (i === n - 1 && y.i === y.n - 1)) ? y.of : [y];
  });
  return { i: i === 0 ? 0 : i === n - 1 ? of.length - 1 : i, n: of.length, of };
}
const rankWord = (i: number, n: number) =>
  n === 2 ? ['better', 'worse'][i] : i === 0 ? 'best' : i === n - 1 ? 'worst' : ['second', 'third', 'fourth', 'fifth'][i - 1] + ' best';
const say = (x: Node, nm: (t: number) => string): string => {
  if (typeof x === 'number') return nm(x);
  const teams = x.of.filter(y => typeof y === 'number') as number[],
    rest = x.of.filter(y => typeof y !== 'number') as Exclude<Node, number>[];
  return (
    rankWord(x.i, x.n) +
    ' of ' +
    list([
      ...teams.map(nm),
      ...rest.map(y =>
        y.of.every(z => typeof z === 'number')
          ? y.of.map(z => nm(z as number)).join('/') + '’s ' + rankWord(y.i, y.n)
          : '(' + say(y, nm) + ')',
      ),
    ])
  );
};
export const poolOf = (s: any, a: any): PickPool | null =>
  a?.pool ? (s.pools || []).find((p: PickPool) => p.id === a.pool) || null : null;
// "better of BKN and HOU": what a share is.
export const shareText = (p: PickPool, at: number, nm: (t: number) => string) => say(nodeOf(p, at), nm);
// A pick in a sentence: "Cleveland’s 2031 first-round pick", "2029 first-round pick (worst of Houston, Dallas and Phoenix)". With
// the team that gives it (`from`): "a 2030 first-round pick" for its own, and an article for a share. note: "top-4 protected".
export function pickText(s: any, a: any, from?: number, note = ''): string {
  const nm = (t: number) => s.teams[t].region,
    round = a.yr + ' ' + (a.rd === 1 ? 'first' : 'second') + '-round pick',
    pool = poolOf(s, a),
    whose = pool ? (from == null ? '' : 'a ') : a.orig === from ? 'a ' : nm(a.orig) + '’s ',
    notes = [pool ? shareText(pool, a.at, nm) : '', note].filter(Boolean);
  return whose + round + (notes.length ? ' (' + notes.join(', ') + ')' : '');
}
// The teams whose picks a pool shares out.
export const poolTeams = (p: PickPool): number[] => p.steps.flatMap(([a]) => a.filter(x => typeof x === 'number') as number[]);

// The places a team's own pick can end up at.
export function placesOf(p: PickPool, orig: number): number[] {
  const from = new Set<number | string>([orig]), // his pick, and the results it can be
    places: number[] = [];
  for (const [picks, shares] of p.steps)
    if (picks.some(x => from.has(x))) shares.forEach(o => (typeof o === 'number' ? places.push(o) : from.add(o)));
  return places;
}
// The pool a team's own pick goes into, if any.
export const poolWith = (s: any, yr: number, rd: number, orig: number): PickPool | null =>
  (s.pools || []).find((p: PickPool) => p.yr === yr && p.rd === rd && poolTeams(p).includes(orig)) || null;
// The shares a team's own pick can end up as (none: it's in no pool).
export function sharesOf(s: any, yr: number, rd: number, orig: number): any[] {
  const p = poolWith(s, yr, rd, orig),
    at = p ? placesOf(p, orig) : [];
  return p ? s.assets.filter((a: any) => a.pool === p.id && at.includes(a.at)) : [];
}

// ── Picks promised to somebody ───────────────────────────────────────────────────────
export interface Owed {
  to: any; // the asset whose holder gets it
  key: string; // the pick that decides
  cond: Cond;
}
const PROMISED = new WeakMap<object, Map<string, Owed>>();
const altsOf = (alt: Alt[] | undefined): string[] => (alt || []).flatMap(x => [...(x.home ? [] : [x.pick]), ...altsOf(x.alt)]);
// Picks that change hands if another one doesn't convey: 'yr-rd-original team' → who gets it, and when.
export function promised(s: any): Map<string, Owed> {
  const list = s.assets || [];
  let m = PROMISED.get(list);
  if (m) return m;
  m = new Map();
  const add = (to: any, key: string, cond: Cond) => altsOf(cond.alt).forEach(k => !m!.has(k) && m!.set(k, { to, key, cond }));
  for (const a of list) if (a.alt?.length) add(a, pickKey(a), { top: a.prot, to: a.by ?? a.orig, alt: a.alt });
  for (const p of (s.pools || []) as PickPool[])
    for (const h of p.in || []) {
      const to = h.alt?.length ? list.find((a: any) => a.pool === p.id && a.at === h.for) : null;
      if (to) add(to, p.yr + '-' + p.rd + '-' + h.orig, h);
    }
  PROMISED.set(list, m);
  return m;
}
const owedBy = (s: any, a: any): Owed | null => {
  const w = a && !a.pool ? promised(s).get(pickKey(a)) : null;
  return w && w.to.owner !== a.owner ? w : null;
};
// A team's own pick that's promised to somebody can't be traded until that's settled, as in the NBA.
export const tied = (s: any, a: any): boolean => !!a && a.owner === a.orig && !!owedBy(s, a);

// Sentences about picks. `me`: the team that reads them, for "you" ("Dallas keeps it", "you keep it"); none in the league's log.
const whenText = (c: Cond) => (c.top === 1 ? 'is No. 1' : c.top != null ? 'lands in the top ' + c.top : 'lands after No. ' + c.over),
  does = (T: any[], t: number, verb: string, me?: number) => (t === me ? 'you ' + verb : T[t].region + ' ' + verb + 's'),
  cap = (x: string) => x && x[0].toUpperCase() + x.slice(1);
// "Miami’s 2027 first": a pick by its key.
export const pickWords = (T: any[], key: string, me?: number) => {
  const [yr, rd, orig] = key.split('-').map(Number);
  return (orig === me ? 'your' : T[orig].region + '’s') + ' ' + yr + ' ' + (rd === 1 ? 'first' : 'second');
};
const protWords = (n?: number) => (n ? ' (top-' + n + ' protected)' : '');
// What a team gets in place of a pick that doesn't convey.
const altWords = (T: any[], alt: Alt[] | undefined, me?: number) =>
  list((alt || []).filter(x => !x.home && !x.from).map(x => pickWords(T, x.pick, me) + protWords(x.top)));
// "Charlotte gets it if Miami’s 2027 first lands in the top 14.": why a promised pick isn't sure ('' for any other).
export const promiseNote = (s: any, a: any, me?: number): string => {
  const w = owedBy(s, a);
  return w ? cap(does(s.teams, w.to.owner, 'get', me)) + ' it if ' + pickWords(s.teams, w.key, me) + ' ' + whenText(w.cond) + '.' : '';
};
export const tiedNote = (s: any, a: any): string => pickWords(s.teams, pickKey(a)) + ' can’t be traded yet: ' + promiseNote(s, a);
const instead = (T: any[], who: number | undefined, alt: Alt[] | undefined, me?: number) => {
  const got = who == null ? '' : altWords(T, alt, me);
  return got ? ', and ' + does(T, who!, 'get', me) + ' ' + got + ' instead.' : '.';
};
// A pool's conditions: "If Denver’s pick lands in the top 5, Denver keeps it, and Oklahoma City gets … instead."
export function poolNotes(s: any, p: PickPool, me?: number): string[] {
  const T = s.teams,
    holder = (at?: number | string) => (s.assets || []).find((x: any) => x.pool === p.id && x.at === at)?.owner;
  return (p.in || []).flatMap(h => {
    const who = h.to ?? holder(h.at);
    if (who == null) return [];
    const whose = h.orig === me ? 'your' : T[h.orig].region + '’s';
    return [
      'If ' +
        whose +
        ' pick ' +
        whenText(h) +
        ', ' +
        does(T, who, who === h.orig ? 'keep' : 'get', me) +
        ' it' +
        instead(T, holder(h.for), h.alt, me),
    ];
  });
}
// Everything that can still change about a pick, in sentences.
export function pickNotes(s: any, a: any, me?: number): string[] {
  const T = s.teams,
    p = poolOf(s, a),
    home = a.by ?? a.orig, // the team that keeps a protected pick
    out: string[] = [];
  if (a.prot && home !== a.owner)
    out.push(cap(does(T, home, 'keep', me)) + ' it if it ' + whenText({ top: a.prot }) + instead(T, a.owner, a.alt, me));
  if (a.over != null && a.overTo !== a.owner) out.push(cap(does(T, a.overTo, 'get', me)) + ' it if it ' + whenText(a) + '.');
  if (p) out.push(...poolNotes(s, p, me));
  const w = promiseNote(s, a, me);
  if (w) out.push(w);
  return out;
}

// ── Lottery night ────────────────────────────────────────────────────────────────────
// Bring a pick that's owed to `holder` (assets and pools are this night's own copies). Null if there's no such pick any more.
export function callIn(assets: any[], pools: PickPool[], holder: number, x: Alt): any | null {
  const [yr, rd, orig] = x.pick.split('-').map(Number),
    at = (k: string) => assets.find(a => !a.pool && pickKey(a) === k),
    clear = (b: any) => ['prot', 'rolls', 'by', 'alt'].forEach(k => delete b[k]);
  let a = at(x.pick);
  if (!a) {
    // It's in a pool: it leaves with the place that goes with it.
    const p = pools.find(p => p.yr === yr && p.rd === rd && p.lose?.[orig] != null && poolTeams(p).includes(orig));
    if (!p) return null;
    const place = p.lose![orig],
      share = assets.find(b => b.pool === p.id && b.at === place),
      other = assets.find(b => b.pool === p.id && b.orig === orig);
    if (!share) return null;
    p.steps = p.steps.map(([i, o]) => (i.includes(orig) ? [i.filter(t => t !== orig), o.filter(q => q !== place)] : [i, o]) as PoolStep);
    if (other && other !== share) other.orig = share.orig;
    share.orig = orig;
    delete share.pool;
    delete share.at;
    a = share;
  }
  if (x.home) {
    clear(a);
    a.owner = a.orig;
    return a;
  }
  if (x.from) {
    const old = at(x.from);
    if (!old || old.owner === old.orig) return null;
    holder = old.owner;
    old.owner = old.orig;
    clear(old);
  }
  clear(a);
  a.owner = holder;
  if (x.top) {
    a.prot = x.top;
    a.alt = x.alt || [];
  }
  return a;
}
// "Miami’s 2028 first and Boston’s 2028 second (…)": what a team got in place of a pick that didn't convey.
export const calledIn = (T: any[], assets: any[], pools: PickPool[], holder: number, alt: Alt[] | undefined): string =>
  list(
    (alt || [])
      .map(x => ({ x, a: callIn(assets, pools, holder, x) }))
      .filter(y => y.a && !y.x.home && !y.x.from)
      .map(y => pickWords(T, y.x.pick) + protWords(y.a.prot)),
  );
// The pools of this draft, settled once its order is known. `line` writes the league's log.
export function settlePools(
  g: Game,
  s: any,
  assets: any[],
  pools: PickPool[],
  no: (rd: number, orig: number) => number,
  line: (abbr: string, text: string) => void,
) {
  const T = s.teams;
  for (const p of pools.filter(p => p.yr === g.Y).sort((a, b) => a.rd - b.rd)) {
    const { seat, fired } = resolvePool(p, t => no(p.rd, t)),
      shares = new Map<number, any>(assets.filter(a => a.pool === p.id).map(a => [a.at, a]));
    shares.forEach((a, at) => {
      a.orig = seat[at];
      delete a.pool;
      delete a.at;
    });
    fired.forEach(h => {
      const share = shares.get(h.at as number),
        owed = shares.get(h.for as number)?.owner; // before the pick itself moves: he may hold that place
      if (share && h.to != null) share.owner = h.to;
      const got = owed == null ? '' : calledIn(T, assets, pools, owed, h.alt),
        who = share?.owner;
      line(
        T[h.orig].abbr,
        T[h.orig].region +
          '’s ' +
          (p.rd === 1 ? 'first' : 'second') +
          '-round pick landed at No. ' +
          no(p.rd, h.orig) +
          (who == null ? '' : ': ' + T[who].region + (who === h.orig ? ' keeps' : ' gets') + ' it') +
          (got ? (who == null ? ': ' : ', and ') + T[owed].region + ' gets ' + got + ' instead' : ''),
      );
    });
    if (p.rd === 2) continue;
    const got = new Map<number, number[]>();
    [...shares.values()]
      .map(a => ({ owner: a.owner, n: no(1, a.orig) }))
      .filter(x => Number.isFinite(x.n))
      .sort((a, b) => a.n - b.n)
      .forEach(x => got.set(x.owner, [...(got.get(x.owner) || []), x.n]));
    line(
      poolTeams(p)
        .map(t => T[t].abbr)
        .join(' · '),
      'First-round swap settled: ' + [...got].map(([t, n]) => T[t].region + ' gets ' + list(n.map(x => 'No. ' + x))).join(', '),
    );
  }
}
