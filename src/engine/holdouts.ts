// Holdouts (2026-12-27): a star or a starter who wants a bigger, longer contract than anybody gives him bites the bullet after three
// weeks of free agency. His price comes down a little every day, never to the minimum, and he takes a shorter deal from a team with
// the cap space and a reason to want him: a hole at his position, young players who need a veteran, a contract to trade later if he
// plays well, a salary minimum to reach, seats to sell. If his old team still has his rights it can come back with a better offer,
// and a restricted free agent gets a real contract from his team instead of a season on the qualifying offer.
//
// Until then a star without a deal never came down more than 5%, so he sat until training camp and signed for a mid-level exception
// (a 66 aged 26 for $15.7M); a starter's price kept falling all the way to the minimum.
import type { Game } from './Game';
import { barredFrom, birdOf, easyK, nums, signingMethods, teamSalary, yosForContract, type Method } from './cba';
import { prefYears, validateSigning, type Terms } from './contracts';
import { askOf, keepStarLimit, STAR_B } from './cbaFlow';
import { isLeader } from './lockerRoom';
import { spotForSigning } from './rosterAI';
import { needOf } from './tradeLogic';

export const SETTLE_DAY = 21, // days into free agency (July 21)
  SETTLE_CHANCE = 0.09; // that he gives in on any day from then on: most have signed by the middle of August
const STARTER = 52, // levels.ts
  HOLD = 0.95, // a star's price until then, as a share of his market
  LOW = 0.65, // and how far it comes down
  LOW_STARTER = 0.5; // a starter's comes down from the first day

const isStar = (g: Game, p: any) => g.priceOvr(p.ovr) >= STAR_B,
  minOf = (g: Game, p: any) => nums(g).min(yosForContract(g, p));

// The least he lets his price fall to on this day of free agency (0: down to the minimum).
export function askingFloor(g: Game, p: any, day = SETTLE_DAY): number {
  const star = isStar(g, p);
  if (!star && p.ovr < STARTER) return 0;
  const now = askOf(g, p),
    market = Math.min(p.ask0 ?? now, now); // rechecked against today's value: an older or injured player's price comes down with him
  if (star) return market * (day < SETTLE_DAY ? HOLD : LOW);
  return Math.max(market * LOW_STARTER, Math.min(market, minOf(g, p) * 1.5));
}

// Is he one of them: good enough to start, and worth clearly more than the minimum.
export const holdsOut = (g: Game, p: any) =>
  !!p && !p.retired && !p.abroad && (p.ovr >= STARTER || isStar(g, p)) && askOf(g, p) > minOf(g, p) * 2;

const WORD: Record<string, string> = { G: 'a guard', W: 'a wing', B: 'a big man' };
export interface Reason {
  k: 'own' | 'floor' | 'need' | 'starter' | 'contend' | 'mentor' | 'trade' | 'name';
  w: number; // how much it counts
  text: string;
}
// Why a team would want him now, the best reason first (none: it passes).
export function reasonsFor(g: Game, s: any, tid: number, p: any): Reason[] {
  const P = g.db.P as Record<number, any>,
    team = (s.rosters[tid] || []).map((id: number) => P[id]).filter(Boolean),
    levels = team.map((q: any) => q.ovr).sort((a: number, b: number) => b - a),
    plan = (g.strategies(s.teams, s, true) as Record<number, string>)[tid],
    plays = p.ovr >= (levels[7] ?? 0),
    out: Reason[] = [];
  const add = (yes: boolean, k: Reason['k'], w: number, text: string) => yes && out.push({ k, w, text });
  add(p.birdTid === tid && plays, 'own', 3, 'back with his old team');
  add(plays && needOf(g, s, tid) === p.grp, 'need', 2.2, 'they needed ' + (WORD[p.grp] || 'help'));
  add(plays && plan === 'contend', 'contend', 2, 'one more piece for a title run');
  const kids = team.filter((q: any) => q.age <= 23 && g.potRead(q, tid, s) >= STARTER);
  add(
    p.age >= 30 && kids.length >= 2 && plan !== 'contend' && !p.pers?.volatile && !p.pers?.padder,
    'mentor',
    isLeader(p) ? 2.2 : 1.7,
    'a veteran for their young players',
  );
  add(p.ovr >= (levels[4] ?? 0), 'starter', 1.5, 'he starts for them');
  add(plays && plan !== 'contend' && p.age >= 25, 'trade', 1.5, 'a short deal they can trade later if he plays well');
  add(isStar(g, p) && (s.teams[tid].mkt ?? 1) < 1, 'name', 1.2, 'a star to sell tickets');
  add(teamSalary(g, s, tid) < nums(g).FLOOR, 'floor', 1, 'they had the salary minimum to reach');
  return out.sort((a, b) => b.w - a.w);
}

// What he makes of a reason, by what he's after.
const LIKES: Record<string, Reason['k'][]> = {
  Winning: ['contend'],
  'Playing time': ['need', 'starter'],
  Loyalty: ['own'],
  Money: ['own'],
  Fame: ['name', 'starter'],
};

// The payroll a team goes to for him: what its owner pays for and the cap; for its own player (Bird rights) $8M more, past the tax to
// the first apron for a high-level starter, and as far as it goes for its best players (cbaFlow.ts keepStarLimit).
export function payLimit(g: Game, s: any, tid: number, p: any, own: boolean) {
  const N = nums(g),
    base = Math.max(g.teamCeiling(s.teams[tid]) + (own ? 8 : 0), N.CAP);
  if (!own) return base;
  const star = keepStarLimit(g, s, s.rosters, tid, p, g.strategies(s.teams, s, true) as any);
  return Math.max(base, star, p.ovr >= 58 && !g.taxWeary(s, tid) ? N.AP1 : 0);
}

export interface Settled {
  tid: number;
  terms: Terms;
  why: string;
}
// The deal he settles for today, or null if nobody with the room has a reason. `rnd`: for tests.
export function settleDeal(g: Game, s: any, p: any, rnd: () => number = Math.random): Settled | null {
  const price = Math.max(minOf(g, p) * 1.5, p.ask || 0);
  let best: (Settled & { score: number }) | null = null;
  for (const T of s.teams) {
    const tid = T.tid,
      own = p.birdTid === tid,
      restricted = p.rfa && p.rfa.tid !== tid;
    if (g.isUser(s, tid) || barredFrom(p, tid) || (p.noResign?.tid === tid && p.noResign.season === g.Y)) continue;
    if (!spotForSigning(g, s, tid, p)) continue; // a roster spot: an open one, or a man at the end of the bench makes way (rosterAI.ts)
    const reasons = reasonsFor(g, s, tid, p);
    if (!reasons.length) continue;
    const ways = signingMethods(g, s, tid, p).filter((m: Method) => m.ok && m.maxFirst >= price - 0.005),
      way = (own && ways.find(m => m.key === 'bird')) || ways.find(m => m.key === 'cap') || (easyK(g) && ways.find(m => m.key === 'std'));
    if (!way) continue;
    // His old team pays a little more and adds a year.
    const bird = way.key === 'bird' || (easyK(g) && own),
      payroll = teamSalary(g, s, tid),
      low = reasons.some(r => r.k === 'floor'),
      why = reasons
        .map(r => ({ r, w: r.w * (LIKES[p.pers?.mot]?.includes(r.k) ? 1.4 : 1) * (0.7 + 0.6 * rnd()) }))
        .sort((a, b) => b.w - a.w)[0],
      amt = +Math.min(way.maxFirst, bird ? Math.max(price, Math.min(price * 1.1, 0.95 * (p.ask0 || price))) : price).toFixed(2),
      least = restricted || (bird && birdOf(p, tid) === 'early') ? 2 : 1, // an offer sheet covers two seasons, Early Bird rights too
      years = Math.min(way.maxYears, Math.max(least, bird || p.rfa ? Math.min(3, prefYears(p) + (p.rfa ? 1 : 0)) : rnd() < 0.6 ? 1 : 2)),
      terms: Terms = { method: way.key, amt, years };
    // On a two-year deal he can leave after one, unless they took him to trade him: then they pay a little more and the second year is theirs.
    if (years === 2 && least === 1 && !bird && !easyK(g)) {
      const more = +(price / 0.94 + 0.01).toFixed(2);
      if (why.r.k === 'trade' && more <= way.maxFirst) {
        terms.opt = 'team';
        terms.amt = Math.max(amt, more);
      } else terms.opt = 'player';
    }
    if (payroll + terms.amt > payLimit(g, s, tid, p, bird) || !validateSigning(g, s, tid, p, terms).ok) continue;
    const score = (why.w + (low ? 0.5 : 0)) * (0.6 + (0.4 * terms.amt) / price);
    if (!best || score > best.score)
      best = { tid, terms, why: why.r.text + (low && why.r.k !== 'floor' ? ', and the salary minimum to reach' : ''), score };
  }
  return best && { tid: best.tid, terms: best.terms, why: best.why };
}
// "…: settled for less after 4 weeks (he wanted $31.0M), they needed a wing"
export function settledNote(p: any, day: number, why: string) {
  const weeks = Math.max(3, Math.floor(day / 7)),
    want = p.ask0 > 0 ? ' (he wanted $' + p.ask0.toFixed(1) + 'M a year)' : '';
  return ' · settled after ' + weeks + ' weeks without his price' + want + ': ' + why;
}
