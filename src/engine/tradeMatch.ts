// How a trade's salaries match, for one team (2026-12-24: the engine used to treat a whole trade as one salary
// calculation). NBA teams split a trade into the separate matches that make it legal. Every player a team over the cap
// takes in must fit whole into one place:
//  • match: against one or more of the players it sends. One player sent brings back up to 100% of his pay, and what's
//    left becomes a trade exception; two or more combined bring back 100% together and leave nothing; or the expanded
//    limits (200% + $250K, 100% + $9.1M or 125% + $250K, by size; 175%/$5M/125% under the classic cap);
//  • exception: a trade exception it already has (or its injury exception, for one player on an expiring deal);
//  • room: its cap room;
//  • minimum: a minimum deal of one or two seasons needs no match.
// An exception never combines with another one, or with a player sent, to take in the same player.
// Apron rules (the 2023 CBA) attach a price: combining players' salaries hard-caps a team at the 2nd apron for the
// season (a team above it can't), and taking back more than it sends, or using an exception from a past season,
// hard-caps it at the 1st. Of all the ways to split a trade, a team takes the one with the loosest hard cap (none if it
// can), then the one that leaves it the best trade exceptions.
// No imports from cba.ts: it calls this file (tradePlan there gathers the numbers).

export type HardCap = 'AP1' | 'AP2' | null;
export interface MatchRules {
  kind: 'classic' | 'aprons' | 'hard';
  CAP: number;
  TAX: number;
  AP1: number;
  AP2: number;
  ADD: number; // the middle band: outgoing pay + this
  BUF: number; // the $250K (classic $100K) allowance
  MIN: number; // the smallest salary there is: an exception under it is worth nothing
}
export interface SentPlayer {
  id: number;
  amt: number; // his pay before the trade
}
export interface GotPlayer {
  id: number;
  amt: number; // his pay after it (trade kicker included)
  min?: boolean; // a minimum deal of one or two seasons
  last?: boolean; // his contract ends this season
}
export interface HeldException {
  amt: number;
  old?: boolean; // from a past season
  injury?: boolean; // the disabled player exception: one player on an expiring deal
}
export interface MatchSide {
  before: number; // team salary before the trade
  after: number; // and after it
  apron: number; // after it, as the aprons count it: unlikely bonuses and the minimum deals it still owes
  hard: HardCap; // already hard-capped there
  out: SentPlayer[];
  inn: GotPlayer[];
  exc: HeldException[];
}
export interface MatchPart {
  how: 'match' | 'exception' | 'room' | 'minimum';
  out: number[];
  inn: number[];
  outAmt: number;
  inAmt: number;
  limit: number; // the most it could have taken back here
  exc?: number; // which exception it uses (index into MatchSide.exc)
  left: number; // the new trade exception it leaves
}
export interface MatchPlan {
  parts: MatchPart[];
  cap: HardCap; // the hard cap the trade puts on the team (beyond one it already has)
}

const EPS = 0.0005,
  NODES = 20000;
const r2 = (x: number) => +x.toFixed(2);

// The most a team may take back for this much outgoing pay in one match under the expanded limits.
export function expandedLimit(R: MatchRules, out: number, after: number) {
  if (R.kind === 'classic' && after > R.TAX) return out * 1.25 + R.BUF; // a taxpayer under the classic cap
  const small = R.kind === 'classic' ? 1.75 : 2;
  return Math.max(Math.min(out * small + R.BUF, out + R.ADD), out * 1.25 + R.BUF);
}
// What a trade exception is worth to a team: one big one beats two halves.
const worth = (R: MatchRules, amt: number) => (amt < R.MIN ? 0 : amt ** 1.5);

interface Bin {
  how: 'match' | 'exception' | 'room';
  mask: number; // players sent (bits of `out`)
  n: number; // how many
  sum: number; // their pay, or the exception
  max: number; // the most it holds
  load: number;
  exc: number;
  one: boolean; // holds a single player
  count: number;
}

// Groups of players sent that can go into one match: every combination of up to six players; for a bigger trade single
// players, pairs, threes and everyone together.
function groups(out: SentPlayer[], combine: boolean, limit: (o: number) => number) {
  const m = out.length,
    list: { mask: number; n: number; sum: number; max: number }[] = [];
  const add = (mask: number) => {
    let n = 0,
      sum = 0;
    for (let i = 0; i < m; i++)
      if (mask & (1 << i)) {
        n++;
        sum += out[i].amt;
      }
    list.push({ mask, n, sum, max: limit(sum) });
  };
  if (!combine || m > 6) {
    for (let i = 0; i < m; i++) add(1 << i);
    if (combine) {
      for (let i = 0; i < m; i++)
        for (let j = i + 1; j < m; j++) {
          add((1 << i) | (1 << j));
          if (m <= 10) for (let k = j + 1; k < m; k++) add((1 << i) | (1 << j) | (1 << k));
        }
      add((1 << m) - 1);
    }
  } else for (let mask = 1; mask < 1 << m; mask++) add(mask);
  return list.sort((a, b) => (a.n > 1 ? 1 : 0) - (b.n > 1 ? 1 : 0) || a.sum - b.sum);
}

// The best legal way to match a trade's salaries for one team, or null if there's none. (`extra`: as if every limit were
// that much higher, to find how close a trade comes: closestMatch.)
export function planMatch(R: MatchRules, x: MatchSide, extra = 0): MatchPlan | null {
  const aprons = R.kind === 'aprons',
    over = x.before > R.CAP - EPS,
    out = x.out.filter(p => p.amt > EPS),
    need = x.inn.filter(p => !p.min && p.amt > EPS).sort((a, b) => b.amt - a.amt),
    mins = x.inn.filter(p => p.min && p.amt > EPS),
    sumOf = (a: { amt: number }[]) => a.reduce((n, p) => n + p.amt, 0),
    inAmt = sumOf(need),
    canExpand = !aprons || x.apron <= R.AP1 + EPS, // may take back more than it sends
    canCombine = !aprons || x.apron <= R.AP2 + EPS;
  const minPart: MatchPart[] = mins.length
    ? [{ how: 'minimum', out: [], inn: mins.map(p => p.id), outAmt: 0, inAmt: r2(sumOf(mins)), limit: Infinity, left: 0 }]
    : [];
  const roomPart = (): MatchPlan => ({
    parts: [
      {
        how: 'room',
        out: out.map(p => p.id),
        inn: need.map(p => p.id),
        outAmt: r2(sumOf(out)),
        inAmt: r2(inAmt),
        limit: r2(Math.max(0, R.CAP + R.BUF - x.before + sumOf(out))),
        left: 0,
      },
      ...minPart,
    ],
    cap: null,
  });
  const fits = inAmt === 0 || x.after - sumOf(mins) <= R.CAP + R.BUF + EPS; // under the cap when it's done
  if (!over && fits) return roomPart();
  const limit = (o: number) => (canExpand ? expandedLimit(R, o, x.after) : o) + extra;
  const list = groups(out, canCombine, limit),
    bins: Bin[] = [];
  if (x.before < R.CAP - EPS)
    bins.push({ how: 'room', mask: 0, n: 0, sum: 0, max: R.CAP + R.BUF - x.before + extra, load: 0, exc: -1, one: false, count: 0 });
  x.exc.forEach((e, k) => {
    if (e.amt < R.MIN || (aprons && e.old && !canExpand)) return;
    const max = e.amt + (canExpand ? R.BUF : 0) + extra;
    bins.push({ how: 'exception', mask: 0, n: 0, sum: e.amt, max, load: 0, exc: k, one: !!e.injury, count: 0 });
  });
  // Quick answers: one player who fits nowhere, or more pay than every place together holds.
  if (need.length) {
    const most = Math.max(0, ...list.map(q => q.max), ...bins.map(b => b.max)),
      all = list.reduce((n, q) => n + (q.n === 1 ? q.max : 0), 0) + bins.reduce((n, b) => n + b.max, 0);
    if (need[0].amt > most + EPS || inAmt > all + EPS) return fits ? roomPart() : null;
  }
  // The price of a split: 2 = hard-capped at the 1st apron, 1 = at the 2nd, 0 = no hard cap (or none it doesn't have).
  const has = x.hard === 'AP1' ? 2 : x.hard === 'AP2' ? 1 : 0;
  const price = (b: Bin) =>
    !aprons || !b.count
      ? 0
      : b.how === 'room'
        ? 0
        : b.how === 'exception'
          ? x.exc[b.exc].old || b.load > b.sum + EPS
            ? 2
            : 0
          : b.load > b.sum + EPS
            ? 2
            : b.n > 1
              ? 1
              : 0;
  const at: number[] = [];
  let best: { cost: number; score: number; bins: Bin[]; at: number[]; used: number } | null = null,
    nodes = 0;
  const finish = (used: number) => {
    let cost = 0,
      score = 0;
    for (const b of bins) {
      cost = Math.max(cost, price(b));
      if (b.how === 'exception' && b.count && !x.exc[b.exc].injury)
        score += (worth(R, b.sum - b.load) - worth(R, b.sum)) * (x.exc[b.exc].old ? 0.5 : 1); // last season's runs out sooner
      if (over && b.how === 'match' && b.n === 1 && b.load <= b.sum) score += worth(R, b.sum - b.load);
    }
    if (over) for (let i = 0; i < out.length; i++) if (!(used & (1 << i))) score += worth(R, out[i].amt);
    if (cost <= has) cost = 0;
    if (!best || cost < best.cost || (cost === best.cost && score > best.score + 1e-9))
      best = { cost, score, bins: bins.map(b => ({ ...b })), at: at.slice(), used };
  };
  const place = (i: number, used: number, left: number) => {
    if (nodes++ > NODES) return;
    if (i === need.length) return finish(used);
    const amt = need[i].amt;
    // What's still open can't hold the rest.
    let open = 0;
    for (const b of bins) open += Math.max(0, b.max - b.load);
    for (const q of list) if (q.n === 1 && !(q.mask & used)) open += q.max;
    if (open + EPS < left) return;
    for (let k = 0; k < bins.length; k++) {
      const b = bins[k];
      if (b.load + amt > b.max + EPS || (b.one && (b.count || !need[i].last))) continue;
      b.load += amt;
      b.count++;
      at[i] = k;
      place(i + 1, used, left - amt);
      b.load -= amt;
      b.count--;
    }
    for (const q of list) {
      if (q.mask & used || q.max + EPS < amt) continue;
      bins.push({ how: 'match', mask: q.mask, n: q.n, sum: q.sum, max: q.max, load: amt, exc: -1, one: false, count: 1 });
      at[i] = bins.length - 1;
      place(i + 1, used | q.mask, left - amt);
      bins.pop();
    }
  };
  place(0, 0, inAmt);
  // Ending under the cap, a team can also take everyone into room: no hard cap, and no exceptions left.
  if (fits && !(best && (best as { cost: number }).cost === 0)) return roomPart();
  if (!best) return null;
  const plan = best as { cost: number; bins: Bin[]; at: number[]; used: number },
    parts: MatchPart[] = [];
  plan.bins.forEach((b, k) => {
    if (!b.count) return;
    const load = r2(b.load),
      left = b.how === 'exception' ? b.sum - b.load : over && b.n === 1 ? b.sum - b.load : 0;
    parts.push({
      how: b.how,
      out: out.filter((_, i) => b.mask & (1 << i)).map(p => p.id),
      inn: need.filter((_, i) => plan.at[i] === k).map(p => p.id),
      outAmt: b.how === 'match' ? r2(b.sum) : 0,
      inAmt: load,
      limit: r2(b.max),
      ...(b.how === 'exception' ? { exc: b.exc } : {}),
      left: left >= R.MIN ? r2(left) : 0,
    });
  });
  // Players sent for nothing back each leave an exception of their own.
  out.forEach((p, i) => {
    if (!(plan.used & (1 << i)))
      parts.push({
        how: 'match',
        out: [p.id],
        inn: [],
        outAmt: r2(p.amt),
        inAmt: 0,
        limit: r2(limit(p.amt)),
        left: over && p.amt >= R.MIN ? r2(p.amt) : 0,
      });
  });
  return { parts: [...parts, ...minPart], cap: plan.cost === 2 ? 'AP1' : plan.cost === 1 ? 'AP2' : null };
}

// The split that comes closest when none is legal: its match that's over the limit, the limit and by how much.
export function closestMatch(R: MatchRules, x: MatchSide): { part: MatchPart; limit: number; over: number } | null {
  let lo = 0,
    hi = x.inn.reduce((n, p) => n + p.amt, 0),
    plan = planMatch(R, x, hi);
  while (plan && hi - lo > 0.0004) {
    const mid = (lo + hi) / 2,
      near = planMatch(R, x, mid);
    if (near) {
      hi = mid;
      plan = near;
    } else lo = mid;
  }
  const part = plan?.parts.filter(p => p.how !== 'minimum').sort((a, b) => b.inAmt - b.limit - (a.inAmt - a.limit))[0];
  if (!part) return null;
  const limit = r2(part.limit - hi),
    over = r2(part.inAmt - limit);
  return over > 0 ? { part, limit, over } : null;
}
// Why no split works, for the league office's answer: the player who fits nowhere (and the most the team could take
// back for one player), or the most it could take back in all.
export function matchProblem(R: MatchRules, x: MatchSide) {
  const canExpand = R.kind !== 'aprons' || x.apron <= R.AP1 + EPS,
    canCombine = R.kind !== 'aprons' || x.apron <= R.AP2 + EPS,
    limit = (o: number) => (canExpand ? expandedLimit(R, o, x.after) : o),
    out = x.out.filter(p => p.amt > EPS),
    need = x.inn.filter(p => !p.min && p.amt > EPS).sort((a, b) => b.amt - a.amt),
    held = [
      ...(x.before < R.CAP - EPS ? [R.CAP + R.BUF - x.before] : []),
      ...x.exc.filter(e => !e.injury && !(R.kind === 'aprons' && e.old && !canExpand)).map(e => e.amt + (canExpand ? R.BUF : 0)),
    ],
    together = out.reduce((n, p) => n + p.amt, 0),
    most = Math.max(0, limit(canCombine ? together : Math.max(0, ...out.map(p => p.amt))), ...held),
    all = out.reduce((n, p) => n + limit(p.amt), 0) + held.reduce((a, b) => a + b, 0);
  return {
    big: need[0]?.amt > most + EPS ? need[0] : null,
    most: r2(most),
    all: r2(all),
    // Combining the players it sends would have made it legal.
    combine: !canCombine && out.length > 1 && need.reduce((n, p) => n + p.amt, 0) <= together + EPS,
    expand: canExpand,
  };
}
