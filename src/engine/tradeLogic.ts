// Trade logic: what picks, swaps and contracts are worth, and why AI teams trade.
//  • Team outlook: every team's projected strength this season and the next few. Young players
//    grow toward the league's read of their potential, veterans age, contracts run out (good players
//    usually re-sign, others often leave), the gaps fill with replacement-level players; this season
//    also counts the record so far. A future pick's slot comes from that projection, pulled toward the
//    middle the further out it is, with more uncertainty each year. Worse teams' picks are worth more.
//  • A pick is worth its expected value over that uncertainty (a likely top-5 pick is worth far more
//    than a likely #19). A swap is worth the chance the other team's pick lands higher, times how much
//    higher: two swaps with a 3-win team are worth much more than a 50-win team's #19.
//  • Contracts: a bad contract costs the team taking it on, more for a team near the tax or aprons,
//    less for one with room; shedding one is worth more to a team over the tax. So a contender dumping
//    salary has to attach picks or young players, and a team with room demands them.
//  • AI-to-AI trades happen for a reason: a contender with a hole buys from a seller, an over-the-tax
//    team pays a team with room to take a contract, two teams swap surplus for need. Each side has to
//    come out ahead by its own read (its own scouts, its timeline, its needs), and the league office
//    has to approve. AI teams also bring you offers that fit their plans.
import type { Game } from './Game';
import { playerTradeStatus } from './tradeStatus';
import { checkTrade, nums, seasonMax, teamSalary, tradeHolds } from './cba';
import { expectedByRank } from './lottery';
import { poolOf, poolTeams, resolvePool, tied, type PickPool } from './pickPools';
import { protFactor } from './pickRules';
import { heldForTrade } from './realTrades';
import { decisionOverall, teamRating } from './ratings';
import { agingPath } from './agingOutlook';
import { hasRoom } from './rosterAI';
import { ovrExact } from './ratings';

const cl = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const PICK_YEARS = 4; // default: picks tradable up to four drafts after this one (God Mode setting)
export const pickHorizon = (s: any) => cl(Math.round(s?.pickYears ?? PICK_YEARS), 1, 7);

// ── Team outlook ─────────────────────────────────────────────────────────────────────
const OUT = new WeakMap<object, Map<number, number[]>>(); // state → years ahead → expected slot by team
// A team's projected strength n seasons ahead (a team-rating number, ~40–70).
export function projStrength(g: Game, s: any, tid: number, n: number) {
  const P = g.db.P,
    Y = g.Y,
    ids: number[] = s.rosters[tid] || [],
    REPL = 44;
  const vals = ids.map(id => {
    const p = P[id];
    if (!p) return REPL;
    let o = decisionOverall(p);
    // Growth for the young; aging from the same code that ages him (agingOutlook.ts: a shooter holds up, an athlete fades).
    const path = n > 0 && p.age + n >= 27 ? agingPath(p, n) : null,
      o0 = ovrExact(p);
    for (let i = 0; i < n; i++) {
      const a = p.age + i;
      o += a <= 26 ? Math.min(Math.max(0, (p.pot ?? o) - o), a <= 22 ? 3 : a <= 24 ? 2 : 1) : path ? path[i] - (i ? path[i - 1] : o0) : 0;
    }
    const stays = n === 0 || p.exp >= Y + n ? 1 : (o >= 62 ? 0.75 : o >= 54 ? 0.55 : 0.35) * (p.age + n >= 34 ? 0.5 : 1);
    return stays * o + (1 - stays) * REPL;
  });
  const fake: Record<number, any> = {};
  vals.forEach((o, i) => (fake[i] = { ovr: o }));
  let r = teamRating(
    fake,
    vals.map((_, i) => i),
  );
  // The record counts too: all of it for this season, some for next (how a team plays outlasts its ratings).
  {
    const t = s.teams[tid],
      gp = t.w + t.l;
    if (gp && n <= 2) {
      const w = n === 0 ? Math.min(0.85, (gp / 82) * 1.2) : n === 1 ? (0.35 * gp) / 82 : (0.15 * gp) / 82;
      r = r * (1 - w) + (45 + (t.w / gp - 0.5) * 32) * w;
    }
  }
  return r;
}
// Expected first-round slot for every team, n drafts from now (0 = this June).
export function expectedSlots(g: Game, s: any, n: number): number[] {
  let m = OUT.get(s);
  if (!m) {
    m = new Map();
    OUT.set(s, m);
  }
  const hit = m.get(n);
  if (hit) return hit;
  const T = s.teams,
    ex = expectedByRank(T.length),
    str = T.map((t: any) => projStrength(g, s, t.tid, n));
  const order = T.map((t: any) => t.tid).sort((a: number, b: number) => str[a] - str[b]); // worst first
  const shrink = n === 0 ? 1 : n === 1 ? 0.7 : n === 2 ? 0.5 : n === 3 ? 0.4 : 0.35,
    mid = (T.length + 1) / 2,
    out: number[] = [];
  order.forEach((tid: number, i: number) => {
    const e = ex[i + 1] ?? i + 1;
    out[tid] = mid + (e - mid) * shrink;
  });
  m.set(n, out);
  return out;
}
// How sure that slot is (standard deviation, in slots).
const slotSd = (g: Game, s: any, n: number) =>
  n === 0 ? 1.5 + 4.5 * (1 - Math.min(1, g.gamesPlayed(s) / 82)) : n === 1 ? 6 : n === 2 ? 7.5 : 8.5;
const Z: [number, number][] = [
  [-1.5, 0.1],
  [-0.75, 0.24],
  [0, 0.32],
  [0.75, 0.24],
  [1.5, 0.1],
];
// ── What a player's level is worth ───────────────────────────────────────────────────
// Trade points: a starter (52) 15, a high-level starter (58) 30, an All-Star (63) 45, a superstar (68) 64.
export const levelWorth = (level: number) => Math.pow(Math.max(0, level - 38), 1.9) / 10;
// What a young player still adds. In 32 test seasons his best season to come was worth, on average, what a player 45% of the way from
// his rating to his potential is worth, at every age and rating (4,563 players). So a 41 who could be a 58 is worth a little, a 52 who
// could be a 72 as much as the first pick. Until 2026-12-27 every point of potential counted the same, and a 27 with a 51 ceiling
// cost more than a good starter: teams gave stars away for him, and you could too.
export const GROWTH = 0.45;
export const growthWorth = (p: any, level: number, pot: number) =>
  p.age <= 28 && pot > level ? levelWorth(level + GROWTH * (pot - level)) - levelWorth(level) : 0;
// A first-round slot's worth (the same scale as player values).
export const slotValue = (slot: number) => 4 + 34 * Math.pow(cl(31 - slot, 0, 30) / 30, 1.6);
// The slot distribution of team orig's first, `yr`'s draft: [slot, weight][]. Exact once the order is set.
export function slotDist(g: Game, s: any, orig: number, yr: number): [number, number][] {
  const n = yr - g.Y,
    sd = slotSd(g, s, n),
    T = s.teams.length;
  if (n === 0) {
    const x = g.boardOrder(s).find((p: any) => (p.rd || 1) === 1 && p.orig === orig);
    if (x && (s.phase === 'draft' || (s.phase === 'lottery' && s.lotto))) return [[x.n, 1]];
  }
  const e = expectedSlots(g, s, Math.max(0, n))[orig] ?? (T + 1) / 2;
  return Z.map(([z, w]) => [cl(Math.round(e + z * sd), 1, T), w] as [number, number]);
}
// The same for a share of a pool of picks ("the better of Houston and Brooklyn", pickPools.ts): what comes out over a fixed
// spread of outcomes for the teams in it. A share that would go to somebody else counts as a pick after the round's last.
const OUTCOMES = 40,
  SPREAD = [0.9116, 0.831, 0.7575, 0.6906, 0.6295, 0.5739, 0.5231], // steps that cover seven teams evenly (R-sequence)
  zOf = (u: number) => (Math.pow(u, 0.135) - Math.pow(1 - u, 0.135)) / 0.1975; // a normal's quantile
const SHARES = new WeakMap<object, Map<string, [number, number][][]>>();
function shareDist(g: Game, s: any, p: PickPool): [number, number][][] {
  let m = SHARES.get(s);
  if (!m) SHARES.set(s, (m = new Map()));
  const hit = m.get(p.id);
  if (hit) return hit;
  const n = Math.max(0, p.yr - g.Y),
    T = s.teams.length,
    e = expectedSlots(g, s, n),
    sd = slotSd(g, s, n),
    teams = poolTeams(p),
    out = teams.map(() => new Map<number, number>());
  for (let i = 1; i <= OUTCOMES; i++) {
    const slot = new Map<number, number>();
    teams.forEach((t, j) => slot.set(t, cl(e[t] + sd * zOf((0.5 + i * SPREAD[j % SPREAD.length]) % 1), 1, T) + j / 1e4));
    const { seat, fired } = resolvePool(p, t => slot.get(t)!);
    seat.forEach((t, at) => {
      const x = fired.some(h => h.at === at && h.to != null) ? T + 1 : Math.round(slot.get(t)!);
      out[at]?.set(x, (out[at].get(x) || 0) + 1 / OUTCOMES);
    });
  }
  const res = out.map(x => [...x]);
  m.set(p.id, res);
  return res;
}
// Where a first could land: its team's, or a share of a pool.
export function pickSlots(g: Game, s: any, k: any): [number, number][] {
  const p = poolOf(s, k);
  return p ? shareDist(g, s, p)[k.at] : slotDist(g, s, k.orig, k.yr);
}
// A pick's worth: expected over its slot distribution (protections included), discounted for years.
export function pickWorth(g: Game, s: any, k: any) {
  if (k.rd !== 1) return 2.5;
  const n = k.yr - g.Y,
    d = pickSlots(g, s, k);
  return (
    d.reduce((a, [slot, w]) => a + w * slotValue(slot) * protFactor(slot, k.prot), 0) *
    (n <= 0 ? 1 : n === 1 ? 0.92 : n === 2 ? 0.86 : 0.82)
  );
}
// A swap right: the holder may take the grantor's first instead of its own. Worth the expected gain.
export function swapWorth(g: Game, s: any, yr: number, holder: number, grantor: number) {
  const a = slotDist(g, s, holder, yr),
    b = slotDist(g, s, grantor, yr),
    n = yr - g.Y;
  let e = 0;
  a.forEach(([sa, wa]) =>
    b.forEach(([sb, wb]) => {
      e += wa * wb * Math.max(0, slotValue(sb) - slotValue(sa));
    }),
  );
  return 0.5 + e * (n <= 0 ? 1 : n === 1 ? 0.92 : n === 2 ? 0.86 : 0.82);
}

// ── Contracts ────────────────────────────────────────────────────────────────────────
const CK = new WeakMap<object, Map<number, number>>();
// How much a team minds paying more than a player is worth: a team with room least, one over the tax
// or the aprons most (it pays tax on every dollar); a contender a little more than a rebuilding team.
export function contractK(g: Game, s: any, tid: number, st: string) {
  let m = CK.get(s);
  if (!m) {
    m = new Map();
    CK.set(s, m);
  }
  const hit = m.get(tid);
  if (hit != null) return hit;
  const N = nums(g),
    pay = teamSalary(g, s, tid),
    room = pay < N.CAP - 5 ? 0.75 : pay < N.TAX ? 0.9 : pay < N.AP1 ? 1.2 : 1.55;
  const k = 0.5 * room * (st === 'rebuild' ? 0.85 : st === 'contend' ? 1.1 : 1);
  m.set(tid, k);
  return k;
}
// What a contract adds to or takes from a player's worth: years × (pay − worth), growing for an
// aging player (his later years are worse). A young player's pay is judged against the level he'll play at during the deal: for
// each year on it, 4.5% of the way from his rating to his potential (32 test seasons). A rookie-scale deal only counts against him
// if it's more than he'll be worth at his best: until 2026-12-27 a first pick lost nearly half his price the day he signed.
export function contractValue(g: Game, p: any, k: number, pot = p.pot ?? 0) {
  const yrs = Math.max(1, p.exp - (g.Y - 1)),
    now = decisionOverall(p),
    room = p.age <= 28 ? Math.max(0, pot - now) : 0;
  let over = p.amt - g.fair(now + 0.045 * yrs * room);
  if (over > 0 && p.rookieScale) over = Math.max(0, p.amt - g.fair(now + GROWTH * room));
  return over > 0 ? -over * yrs * k * (1 + 0.08 * Math.max(0, p.age - 29) * (yrs - 1)) : -over * yrs * 0.3;
}

// ── Needs and fit ────────────────────────────────────────────────────────────────────
const IDEAL: Record<string, number> = { G: 3, W: 3, B: 2 }; // a top eight's balance
// The position group a team is shortest at in its top eight (null if balanced).
export function needOf(g: Game, s: any, tid: number): string | null {
  const P = g.db.P,
    top = (s.rosters[tid] || [])
      .map((id: number) => P[id])
      .filter(Boolean)
      .sort((a: any, b: any) => b.ovr - a.ovr)
      .slice(0, 8);
  const c: Record<string, number> = { G: 0, W: 0, B: 0 };
  top.forEach((p: any) => (c[p.grp] = (c[p.grp] || 0) + 1));
  const short = Object.keys(IDEAL)
    .map(g2 => [g2, c[g2] - IDEAL[g2]] as [string, number])
    .sort((a, b) => a[1] - b[1])[0];
  return short && short[1] < 0 ? short[0] : null;
}
const GRP_WORD: Record<string, string> = { G: 'guard', W: 'wing', B: 'big' };
// Extra worth of incoming players to this team: filling its need (a starter-level player at its
// thinnest position), and for a rebuilding team, youth.
function fitBonus(g: Game, s: any, tid: number, st: string, ids: number[]) {
  const P = g.db.P,
    need = needOf(g, s, tid),
    fifth = (s.rosters[tid] || []).map((id: number) => P[id]?.ovr || 0).sort((a: number, b: number) => b - a)[4] ?? 45;
  return ids.reduce((a, id) => {
    const p = P[id];
    if (!p) return a;
    let b = 0;
    if (need && p.grp === need && p.ovr >= fifth - 2) b += st === 'contend' ? 4 : st === 'middle' ? 2.5 : 1;
    if (st === 'rebuild' && p.age <= 23) b += 2;
    return a + b;
  }, 0);
}

// ── One team's judgement of a trade ────────────────────────────────────────────────────
export const REQ_DISC = 0.8;
let AI_M = 0.06; // the margin each side needs (smaller between two AI teams)
const tradePlayerWorth = (g: Game, s: any, tid: number, strategy: string, id: number, giving: boolean) =>
  g.tradeP(g.db.P[id], strategy, tid, giving) *
  (giving && g.db.P[id]?.aiReq?.tid === tid && g.db.P[id].aiReq.season === g.Y ? REQ_DISC : 1);
const netTradeGain = (receive: number, give: number, margin: number) => receive - give - Math.max(1, Math.abs(give) * margin);
const usedPick = (g: Game, s: any, a: any) =>
  a.yr === g.Y && (s.picks || []).some((x: any) => x.orig === a.orig && (x.rd || 1) === a.rd && x.pid) && !g.draftRights(a, s);
export const tradablePicks = (g: Game, s: any, tid: number) =>
  (s.assets || []).filter(
    (a: any) => a.owner === tid && a.yr >= g.Y && a.yr <= g.Y + pickHorizon(s) && !usedPick(g, s, a) && !g.draftRights(a, s) && !tied(s, a),
  );
// Net gain for team tid: what it gets minus what it gives (its read of potential, its timeline, its
// cap situation, its needs), less a small margin. ≥ 0 means it would say yes.
export function teamGain(g: Game, s: any, tid: number, getP: number[], giveP: number[], getK: string[], giveK: string[], margin = 0.06) {
  const P = g.db.P,
    st = (g.strategies(s.teams, s) as any)[tid] || 'middle',
    T = s.teams,
    asset = (id: string) => (s.assets || []).find((a: any) => a.id === id);
  // A star who asked out (tradeRequests.ts aiStarRequests) is worth less to the team that has him: it's losing him anyway.
  const pv = (id: number, giving: boolean) => tradePlayerWorth(g, s, tid, st, id, giving);
  const recv =
    getP.reduce((a, id) => a + pv(id, false), 0) +
    fitBonus(g, s, tid, st, getP) +
    getK.reduce((a, id) => a + g.kVal(asset(id), st, false, T), 0);
  const give = giveP.reduce((a, id) => a + pv(id, true), 0) + giveK.reduce((a, id) => a + g.kVal(asset(id), st, true, T), 0);
  return netTradeGain(recv, give, margin);
}
// Subsets of up to `k` items (small lists only).
function subsets(xs: any[], k: number): any[][] {
  const out: any[][] = [[]];
  const go = (i: number, cur: any[]) => {
    for (let j = i; j < xs.length; j++) {
      const n = [...cur, xs[j]];
      out.push(n);
      if (n.length < k) go(j + 1, n);
    }
  };
  go(0, []);
  return out;
}

// The players a team may trade now: the searches leave out anyone the league office would stop whoever the partner
// (cba.ts tradeHolds: traded or signed too recently, a no-trade clause), and whoever is part of a real trade still to come
// (realTrades.ts).
export const movable = (g: Game, s: any, tid: number): number[] => {
  const gd = s.god ? { ...s, god: false } : s,
    held = heldForTrade(g, s);
  return (s.rosters[tid] || []).filter((id: number) => !held.has(id) && !tradeHolds(g, gd, tid, id).length);
};
// The picks a team can throw in: the same.
export const spendable = (g: Game, s: any, tid: number): any[] => {
  const held = heldForTrade(g, s);
  return tradablePicks(g, s, tid).filter((a: any) => !held.has(a.id));
};

export interface TradeIdea {
  a: number;
  b: number;
  aP: number[];
  bP: number[];
  aK: string[];
  bK: string[];
  why: string;
}
// The best package team `buyer` can send `seller` for `want` (players) that both accept: the buyer
// keeps its best players (top `keep`), and gives as little as it can. Null if nothing works. A computer team only takes players it
// has the roster spots for (rosterAI.ts hasRoom, 2026-12-27).
// `wide` (a star's trade request nobody could answer): more players and picks to choose from, three of each per offer.
let crowdedOut = false; // buildPackage: both teams wanted a package, but one of them had no roster spot for it
function buildPackage(
  g: Game,
  s: any,
  buyer: number,
  seller: number,
  want: number[],
  wantK: string[],
  keep: number,
  why: string,
  rnd: () => number,
  wide = false,
): TradeIdea | null {
  const P = g.db.P,
    gd = { ...s, god: false },
    strat = g.strategies(s.teams, s) as Record<number, string>,
    // What each player and pick is worth to each side: worked out once, the same numbers and margin as teamGain's.
    known = new Map<string, number>(),
    once = (key: string, worth: () => number) => {
      let v = known.get(key);
      if (v == null) known.set(key, (v = worth()));
      return v;
    },
    pv = (tid: number, id: number, giving: boolean) =>
      once(tid + ':' + id + ':' + giving, () => tradePlayerWorth(g, s, tid, strat[tid] || 'middle', id, giving)),
    kv = (tid: number, id: string, giving: boolean) =>
      once(tid + ':' + id + ':' + giving, () =>
        g.kVal(
          (s.assets || []).find((a: any) => a.id === id),
          strat[tid] || 'middle',
          giving,
          s.teams,
        ),
      ),
    top = (s.rosters[buyer] || [])
      .slice()
      .sort((a: number, b: number) => P[b].ovr - P[a].ovr)
      .slice(0, keep);
  const outP = movable(g, s, buyer)
    .filter((id: number) => !top.includes(id) && !want.includes(id))
    .sort((a: number, b: number) => P[b].amt - P[a].amt)
    .slice(0, 6);
  if (wide) {
    // Salary alone misses inexpensive young assets. Keep the same protected
    // core, adding at most two non-core players the seller actually values.
    const extra = movable(g, s, buyer)
      .filter((id: number) => !top.includes(id) && !want.includes(id) && !outP.includes(id))
      .sort((a: number, b: number) => pv(seller, b, false) - pv(seller, a, false))
      .slice(0, 2);
    outP.push(...extra);
  }
  const outK = spendable(g, s, buyer)
    .sort(wide ? (a: any, b: any) => kv(seller, b.id, false) - kv(seller, a.id, false) : () => rnd() - 0.5)
    .slice(0, 4)
    .map((a: any) => a.id);
  let best: TradeIdea | null = null,
    bestG = -Infinity;
  const playerSets: number[][] = subsets(outP, wide ? 3 : 2),
    pickSets: string[][] = subsets(outK, wide ? 3 : 2),
    sum = <X>(xs: X[], worth: (x: X) => number) => xs.reduce((a, x) => a + worth(x), 0);
  const sellerGive = sum(want, id => pv(seller, id, true)) + sum(wantK, id => kv(seller, id, true)),
    buyerGets =
      sum(want, id => pv(buyer, id, false)) +
      fitBonus(g, s, buyer, strat[buyer] || 'middle', want) +
      sum(wantK, id => kv(buyer, id, false));
  const players = playerSets.map(ps => ({
      ps,
      gets: sum(ps, id => pv(seller, id, false)) + fitBonus(g, s, seller, strat[seller] || 'middle', ps),
      gives: sum(ps, id => pv(buyer, id, true)),
    })),
    picks = pickSets.map(ks => ({ ks, gets: sum(ks, id => kv(seller, id, false)), gives: sum(ks, id => kv(buyer, id, true)) }));
  const room = (tid: number, out: number[], inn: number[]) => g.isUser(s, tid) || hasRoom(g, s, tid, out, inn);
  for (const { ps, gets, gives } of players) {
    let playersLegal: boolean | undefined, spots: boolean | undefined;
    for (const k of picks) {
      const ks = k.ks;
      if (!ps.length && !ks.length) continue;
      if (netTradeGain(gets + k.gets, sellerGive, AI_M) < 0) continue;
      const gb = netTradeGain(buyerGets, gives + k.gives, AI_M);
      if (gb < 0 || gb <= bestG) continue;
      if (!(spots ??= room(buyer, ps, want) && room(seller, want, ps))) {
        crowdedOut = true;
        break;
      }
      // Request fallback has no incoming picks: sending additional picks cannot
      // repair salary, roster, contract or existing Stepien violations. Check
      // those once per player package instead of repeating for every pick set.
      if (wide && !(playersLegal ??= checkTrade(g, gd, buyer, seller, ps, want, [], wantK).ok)) continue;
      if ((!wide || ks.length) && !checkTrade(g, gd, buyer, seller, ps, want, ks, wantK).ok) continue;
      bestG = gb;
      best = { a: buyer, b: seller, aP: ps, bP: want, aK: ks, bK: wantK, why };
    }
  }
  return best;
}

// Between computer teams: the best package for player `id`. If the packages both want bring the seller more players than it has
// roster spots for, it sends one or two of its least valuable along (2026-12-27).
function dealFor(
  g: Game,
  s: any,
  buyer: number,
  seller: number,
  id: number,
  keep: number,
  why: string,
  rnd: () => number,
  wide = false,
): TradeIdea | null {
  crowdedOut = false;
  const x = buildPackage(g, s, buyer, seller, [id], [], keep, why, rnd, wide);
  if (x || !crowdedOut) return x;
  const P = g.db.P,
    st = (g.strategies(s.teams, s) as any)[seller] || 'middle',
    worth = new Map<number, number>(movable(g, s, seller).map((y: number) => [y, g.pVal(P[y], st, seller)])),
    extra = [...worth.keys()]
      .filter(y => y !== id && P[y].ctype !== 'twoWay' && throwIn(P[y]) && worth.get(y)! <= SPARE)
      .sort((a, b) => worth.get(a)! - worth.get(b)!)
      .slice(0, 2);
  for (let n = 1; n <= extra.length; n++) {
    const y = buildPackage(g, s, buyer, seller, [id, ...extra.slice(0, n)], [], keep, why, rnd, wide);
    if (y) return y;
  }
  return null;
}

// A contract worth dumping: paid well above what he's worth, judged on where a young player is
// heading, not only where he is. Rookie-scale deals never qualify (a team's draft picks are its
// cheapest assets: a No. 1 pick's salary is high for his rookie overall but low for what he becomes).
export function badContract(g: Game, p: any) {
  if (!p || p.amt < 8 || p.exp <= g.Y || p.rookieScale || p.ctype === 'rookie') return false;
  const proj = p.age <= 24 ? Math.max(p.ovr, p.ovr + 0.6 * Math.max(0, (p.pot ?? p.ovr) - p.ovr)) : p.ovr;
  return p.amt > g.fair(proj) * 1.4;
}
// A young player a dumping team would throw in: never a recent first-round pick from the top 14.
const throwIn = (p: any) => !((p.rookieScale?.pick ?? 99) <= 14 || (p.dr?.rd === 1 && (p.dr.pick ?? 99) <= 14 && p.age <= 23));

// ── AI-to-AI trades with a reason ─────────────────────────────────────────────────────
export function aiTradeIdea(g: Game, s: any, rnd: () => number = Math.random): TradeIdea | null {
  AI_M = 0.03;
  try {
    return aiTradeIdea0(g, s, rnd);
  } finally {
    AI_M = 0.06;
  }
}
function aiTradeIdea0(g: Game, s: any, rnd: () => number): TradeIdea | null {
  const P = g.db.P,
    T = s.teams,
    strat = g.strategies(T, s) as any,
    N = nums(g),
    ai: number[] = T.map((t: any) => t.tid).filter((t: number) => !g.isUser(s, t));
  const pick = <X>(xs: X[]) => xs[Math.floor(rnd() * xs.length)],
    r = rnd();
  if (ai.length < 2) return null;
  // A star who asked out (tradeRequests.ts aiStarRequests): his team takes offers from up to six teams and keeps the
  // one worth most to it (a rebuilding seller wants young players and picks, which contenders usually have fewer of).
  // A Winning player only hears from contenders and teams on the rise; anyone else can go anywhere. Each buyer keeps
  // its best three and sends salary, young players and picks (buildPackage).
  const asked = ai.flatMap(t => movable(g, s, t).filter(id => P[id]?.aiReq?.tid === t && P[id].aiReq.season === g.Y));
  if (asked.length && rnd() < 0.6) {
    const id = pick(asked),
      p = P[id],
      seller = p.aiReq.tid,
      winNow = p.pers?.mot === 'Winning';
    const candidates = ai.filter(t => t !== seller && (!winNow || strat[t] === 'contend' || strat[t] === 'middle')).sort(() => rnd() - 0.5);
    const buyers = candidates.slice(0, 6);
    let best: TradeIdea | null = null,
      bestG = -Infinity;
    for (const buyer of buyers) {
      const idea = dealFor(
        g,
        s,
        buyer,
        seller,
        id,
        3,
        p.name + ' asked out of ' + T[seller].abbr + ': ' + T[buyer].abbr + ' traded for him',
        rnd,
      );
      if (!idea) continue;
      const gs = teamGain(g, s, seller, idea.aP, idea.bP, idea.aK, idea.bK, AI_M);
      if (gs > bestG) {
        bestG = gs;
        best = idea;
      }
    }
    if (best) return best;
    // Only after the ordinary search misses an active request: at most eight
    // buyers, eight non-core players and four picks, three of each per offer.
    // The 11,160 possible packages are bounded independently of league size;
    // both original valuations and every league-office check still apply.
    for (const buyer of candidates.slice(0, 8)) {
      const idea = dealFor(
        g,
        s,
        buyer,
        seller,
        id,
        3,
        p.name + ' asked out of ' + T[seller].abbr + ': ' + T[buyer].abbr + ' traded for him',
        rnd,
        true,
      );
      if (!idea) continue;
      const gs = teamGain(g, s, seller, idea.aP, idea.bP, idea.aK, idea.bK, AI_M);
      if (gs > bestG) {
        bestG = gs;
        best = idea;
      }
    }
    if (best) return best;
  }
  if (r < 0.55) {
    // A contender (or a team on the rise) fills a hole from a seller.
    const buyer = pick(ai.filter(t => strat[t] === 'contend' || (strat[t] === 'middle' && rnd() < 0.3)));
    if (buyer == null) return null;
    const need = needOf(g, s, buyer),
      fifth = (s.rosters[buyer] || []).map((id: number) => P[id].ovr).sort((a: number, b: number) => b - a)[4] ?? 45;
    // (2026-12-05: up to four sellers in turn, not one, so a call that finds nobody to deal with is rarer)
    const sellers = ai
      .filter(t => t !== buyer && (strat[t] === 'rebuild' || (strat[t] === 'middle' && rnd() < 0.4)))
      .sort(() => rnd() - 0.5);
    for (const seller of sellers.slice(0, 4)) {
      const targets = movable(g, s, seller)
        .map((id: number) => P[id])
        .filter((p: any) => p.age >= 24 && p.ovr >= fifth + 2 && (!need || p.grp === need))
        .sort((a: any, b: any) => b.ovr - a.ovr)
        .slice(0, 3);
      for (const t of targets) {
        const idea = dealFor(
          g,
          s,
          buyer,
          seller,
          t.id,
          4,
          T[buyer].abbr +
            (strat[buyer] === 'contend' ? ' is contending' : ' is on the rise') +
            (need ? ' and needed a ' + GRP_WORD[need] : '') +
            ', ' +
            T[seller].abbr +
            (strat[seller] === 'rebuild' ? ' is rebuilding' : ' is selling'),
          rnd,
        );
        if (idea) return idea;
      }
    }
    return null;
  }
  if (r < 0.8) {
    // Salary dump: a team over the tax pays a team with room to take a contract.
    // Over the tax (a contender: the 2nd apron, unless he's a repeat taxpayer) a team dumps a bad contract; 2026-11-08: so
    // does any non-rebuilding team over the cap half the time (a rebuilder takes the money for picks, as NBA rebuilders do).
    const taxed = ai.filter(t => teamSalary(g, s, t) > (strat[t] === 'contend' && !g.taxWeary(s, t) ? N.AP2 : N.TAX)),
      over = ai.filter(t => strat[t] !== 'rebuild' && teamSalary(g, s, t) > N.CAP);
    const dumper = pick(taxed.length && rnd() < 0.5 ? taxed : over);
    if (dumper == null) return null;
    const st = strat[dumper] || 'middle',
      k = (id: number) => g.pVal(P[id], st, dumper);
    const bad = movable(g, s, dumper)
      .map((id: number) => P[id])
      .filter((p: any) => badContract(g, p))
      .sort((a: any, b: any) => k(a.id) - k(b.id))[0];
    if (!bad) return null;
    const fits = (t: number) => t !== dumper && strat[t] !== 'contend' && teamSalary(g, s, t) + bad.amt <= N.TAX - 2,
      rebuilders = ai.filter(t => fits(t) && strat[t] === 'rebuild');
    const recv = pick(rebuilders.length && rnd() < 0.75 ? rebuilders : ai.filter(fits)); // rebuilders first
    if (recv == null) return null;
    const gd = { ...s, god: false },
      sweet = spendable(g, s, dumper)
        .map((a: any) => a.id)
        .sort(() => rnd() - 0.5)
        .slice(0, 4),
      young = movable(g, s, dumper)
        .filter((id: number) => P[id].age <= 22 && id !== bad.id && throwIn(P[id]))
        .sort((x: number, y: number) => k(x) - k(y))
        .slice(0, 2); // his least valuable young players
    const backs = [
      [],
      ...movable(g, s, recv)
        .filter((id: number) => P[id].amt <= 4 && P[id].exp <= g.Y + 1)
        .slice(0, 3)
        .map((id: number) => [id]),
    ];
    for (const ks of subsets(sweet, 2))
      for (const ys of subsets(young, 1))
        for (const back of backs) {
          const aP = [bad.id, ...ys];
          if (teamGain(g, s, recv, aP, back, ks, [], AI_M) < 0 || teamGain(g, s, dumper, back, aP, [], ks, AI_M) < 0) continue;
          if (!hasRoom(g, s, recv, back, aP) || !checkTrade(g, gd, dumper, recv, aP, back, ks, []).ok) continue;
          return {
            a: dumper,
            b: recv,
            aP,
            bP: back,
            aK: ks,
            bK: [],
            why: 'a salary dump: ' + T[dumper].abbr + ' paid ' + T[recv].abbr + ' to take ' + bad.name + '’s contract',
          };
        }
    return null;
  }
  // Need for need: two teams swap surplus at one position for help at another.
  const a = pick(ai),
    na = needOf(g, s, a);
  if (!na) return null;
  // (2026-12-05: up to six partners in turn, not one)
  const partners = ai.filter(t => t !== a && needOf(g, s, t) && needOf(g, s, t) !== na).sort(() => rnd() - 0.5);
  const gd = { ...s, god: false },
    freeA = movable(g, s, a);
  for (const b of partners.slice(0, 6)) {
    const nb = needOf(g, s, b),
      freeB = movable(g, s, b);
    if (!nb) continue;
    const pa = (s.rosters[a] || [])
        .map((id: number) => P[id])
        .filter((p: any) => p.grp === nb)
        .sort((x: any, y: any) => y.ovr - x.ovr)
        .slice(1, 4)
        .filter((p: any) => freeA.includes(p.id)),
      pb = (s.rosters[b] || [])
        .map((id: number) => P[id])
        .filter((p: any) => p.grp === na)
        .sort((x: any, y: any) => y.ovr - x.ovr)
        .slice(1, 4)
        .filter((p: any) => freeB.includes(p.id));
    for (const x of pa)
      for (const y of pb) {
        if (Math.abs(x.ovr - y.ovr) > 4) continue;
        if (teamGain(g, s, a, [y.id], [x.id], [], [], AI_M) < 0 || teamGain(g, s, b, [x.id], [y.id], [], [], AI_M) < 0) continue;
        if (!checkTrade(g, gd, a, b, [x.id], [y.id], [], []).ok) continue;
        return {
          a,
          b,
          aP: [x.id],
          bP: [y.id],
          aK: [],
          bK: [],
          why: 'need for need: ' + T[a].abbr + ' wanted a ' + GRP_WORD[na] + ', ' + T[b].abbr + ' a ' + GRP_WORD[nb],
        };
      }
  }
  return null;
}

const SPARE = levelWorth(47); // the most a team under the floor sends back (below)
// A team under the salary floor takes on a contract: a team over the cap (the most expensive first) sends it a
// well-paid player it values least per dollar, on a deal ending within three seasons, for nothing or a cheap
// expiring player back. Money the floor team would pay as a shortfall buys a real player, and the other team
// clears salary (it has to gain from the trade; the floor team takes it as long as it's legal).
export function floorTradeIdea(g: Game, s: any, recv: number): TradeIdea | null {
  const P = g.db.P,
    T = s.teams,
    N = nums(g),
    strat = g.strategies(T, s) as any,
    gap = N.FLOOR - teamSalary(g, s, recv);
  if (gap < 2) return null;
  const gd = { ...s, god: false },
    kR = (id: number) => g.pVal(P[id], strat[recv] || 'middle', recv);
  const full = (s.rosters[recv] || []).filter((id: number) => P[id].ctype !== 'twoWay').length >= seasonMax(s);
  // What it can send back: nothing (if it has a roster spot) or one of its three least valuable players on a
  // standard deal (never a recent top-14 pick), so the salary coming in is more than going out. Only a spare one, worth
  // no more than a man at the end of the rotation: on opening night most of a team can't be traded yet, and the least
  // valuable of the others can be its star (2026-12-27: a 65 went for a 54 of 34 years with a $34M contract).
  const spare = movable(g, s, recv)
    .filter((id: number) => P[id].ctype !== 'twoWay' && throwIn(P[id]) && kR(id) <= SPARE)
    .sort((x: number, y: number) => kR(x) - kR(y))
    .slice(0, 3);
  const backs: number[][] = [...(full ? [] : [[]]), ...spare.map((id: number) => [id])];
  const givers = T.map((t: any) => t.tid)
    .filter((t: number) => t !== recv && !g.isUser(s, t) && teamSalary(g, s, t) > N.CAP)
    .sort((x: number, y: number) => teamSalary(g, s, y) - teamSalary(g, s, x));
  for (const a of givers) {
    const k = (id: number) => g.pVal(P[id], strat[a] || 'middle', a);
    const cands = movable(g, s, a)
      .map((id: number) => P[id])
      .filter((p: any) => p.amt >= 3 && p.exp <= g.Y + 2 && !p.rookieScale && p.ctype !== 'rookie' && p.ctype !== 'twoWay')
      .sort((x: any, y: any) => k(x.id) / x.amt - k(y.id) / y.amt)
      .slice(0, 6);
    for (const p of cands)
      for (const back of backs) {
        const net = p.amt - back.reduce((x: number, id: number) => x + P[id].amt, 0);
        if (net < 1 || net > gap + 8) continue; // brings him to (or near) the floor, not far past it
        if (teamGain(g, s, a, back, [p.id], [], [], AI_M) < 0) continue;
        if (!checkTrade(g, gd, a, recv, [p.id], back, [], []).ok) continue;
        return {
          a,
          b: recv,
          aP: [p.id],
          bP: back,
          aK: [],
          bK: [],
          why: T[recv].abbr + ' took on his contract to reach the salary floor, ' + T[a].abbr + ' cleared salary',
        };
      }
  }
  return null;
}

// ── Offers to you ──────────────────────────────────────────────────────────────────────
// An AI team brings you a trade that fits its plans (or null): a contender after one of your players
// at the position it needs, a rebuilding team selling a veteran for your young players or picks, or
// a team over the tax paying you to take a contract when you have room. You have to get fair value
// too (by your own read), or it doesn't bother calling.
export function offerToUser(
  g: Game,
  s: any,
  myGain: (getP: number[], giveP: number[], getK: string[], giveK: string[]) => number,
  rnd: () => number = Math.random,
): TradeIdea | null {
  const P = g.db.P,
    T = s.teams,
    me = s.me,
    strat = g.strategies(T, s) as any,
    N = nums(g),
    ai: number[] = T.map((t: any) => t.tid).filter((t: number) => !g.isUser(s, t));
  const pick = <X>(xs: X[]) => xs[Math.floor(rnd() * xs.length)],
    r = rnd(),
    mine = movable(g, s, me),
    gd = { ...s, god: false };
  const ok = (x: TradeIdea | null) => (x && myGain(x.aP, x.bP, x.aK, x.bK) > -3 ? x : null); // fair enough for you (a = the AI team, giving aP/aK; b = you)
  const onBlock = mine.some(id => playerTradeStatus(P[id], me) === 'block');
  if (r < 0.5 || onBlock) {
    // A contender (or a team on the rise) wants one of your players at its need.
    for (const t of ai
      .filter(x => onBlock || strat[x] === 'contend' || strat[x] === 'middle')
      .sort(() => rnd() - 0.5)
      .slice(0, 5)) {
      const need = needOf(g, s, t),
        fifth = (s.rosters[t] || []).map((id: number) => P[id].ovr).sort((a: number, b: number) => b - a)[4] ?? 45;
      const target = mine
        .map(id => P[id])
        .filter((p: any) => playerTradeStatus(p, me) === 'block' || (p.age >= 23 && p.ovr >= fifth + 1 && (!need || p.grp === need)))
        .sort(
          (a: any, b: any) => Number(playerTradeStatus(b, me) === 'block') - Number(playerTradeStatus(a, me) === 'block') || b.ovr - a.ovr,
        )[0];
      if (!target) continue;
      const x = ok(
        buildPackage(
          g,
          s,
          t,
          me,
          [target.id],
          [],
          4,
          T[t].region +
            ' are ' +
            (strat[t] === 'contend' ? 'contending' : 'on the rise') +
            (need ? ' and need a ' + GRP_WORD[need] : '') +
            ': they want ' +
            target.name +
            '.',
          rnd,
        ),
      );
      if (x) return x;
    }
    return null;
  }
  if (r < 0.8) {
    // A rebuilding team sells a veteran for youth or picks.
    const t = pick(ai.filter(x => strat[x] === 'rebuild'));
    if (t == null) return null;
    const vet = movable(g, s, t)
      .map((id: number) => P[id])
      .filter((p: any) => p.age >= 27 && p.ovr >= 54)
      .sort((a: any, b: any) => b.ovr - a.ovr)[0];
    if (!vet) return null;
    const youth = mine
        .filter(id => P[id].age <= 23)
        .sort((a, b) => g.potRead(P[b], t, s) - g.potRead(P[a], t, s))
        .slice(0, 4),
      picks = tradablePicks(g, s, me)
        .map((a: any) => a.id)
        .slice(0, 4),
      filler = mine
        .filter(id => P[id].age > 23)
        .sort((a, b) => P[b].amt - P[a].amt)
        .slice(0, 4);
    // Like any team making a call, it asks for the most it thinks you'd still say yes to.
    let best: TradeIdea | null = null,
      bestG = -Infinity;
    for (const ys of subsets(youth, 1))
      for (const ks of subsets(picks, 2))
        for (const fs of subsets(filler, 1)) {
          const myP = [...ys, ...fs];
          if (!myP.length && !ks.length) continue;
          const tg = teamGain(g, s, t, myP, [vet.id], ks, []);
          if (tg < 0 || tg <= bestG) continue;
          if (myGain([vet.id], myP, [], ks) <= -3) continue;
          if (!checkTrade(g, gd, t, me, [vet.id], myP, [], ks).ok) continue;
          bestG = tg;
          best = {
            a: t,
            b: me,
            aP: [vet.id],
            bP: myP,
            aK: [],
            bK: ks,
            why: T[t].region + ' are rebuilding: they’d move ' + vet.name + ' for young talent or picks.',
          };
        }
    return ok(best);
  }
  // A team over the tax pays you to take a contract, if you have the room.
  const strat2 = g.strategies(s.teams, s, true);
  for (const t of ai
    .filter(x => teamSalary(g, s, x) > (strat2[x] === 'contend' && !g.taxWeary(s, x) ? N.AP2 : N.TAX))
    .sort(() => rnd() - 0.5)
    .slice(0, 3)) {
    const bad = movable(g, s, t)
      .map((id: number) => P[id])
      .filter((p: any) => badContract(g, p))[0];
    if (!bad || teamSalary(g, s, me) + bad.amt > N.TAX - 2) continue;
    const sweet = spendable(g, s, t)
      .map((a: any) => a.id)
      .slice(0, 4);
    for (const ks of subsets(sweet, 2)) {
      if (!ks.length) continue;
      if (teamGain(g, s, t, [], [bad.id], [], ks) < 0) continue;
      if (!checkTrade(g, gd, t, me, [bad.id], [], ks, []).ok) continue;
      const x = ok({
        a: t,
        b: me,
        aP: [bad.id],
        bP: [],
        aK: ks,
        bK: [],
        why: T[t].region + ' are over the tax and want to clear ' + bad.name + '’s contract: they’ll pay you to take it.',
      });
      if (x) return x;
    }
  }
  return null;
}
