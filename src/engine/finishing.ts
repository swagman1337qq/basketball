// Close-shot technique, preference and execution. These helpers have no random
// calls: the game chooses a technique once, then uses that same event for its
// result, statistics and description. Location alone never names the technique.
import { dunkEff, inchesOf } from './ratings';
export const FINISH_TYPES = ['layup', 'dunk', 'floater', 'hook', 'tip', 'paintJumper'] as const;
export type FinishType = (typeof FINISH_TYPES)[number];
export interface FinishPlayer {
  r: any;
  grp?: string;
  tend?: { dunk?: number };
}
export interface FinishContext {
  transition?: boolean;
  putback?: boolean;
  opening?: number;
  post?: boolean; // a post-up: his back to the basket, so more of his close shots are hooks and turnarounds (Inside)
  dunk?: number; // exactly this share of dunks (finisherPct)
}
export interface FinishNorms {
  offset: Record<FinishType, number>;
  skill: Record<FinishType, number>;
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const rating = (r: any, key: string, fallback = 55) => (Number.isFinite(r?.[key]) ? clamp(r[key], 1, 99) : fallback);
const sigmoid = (v: number) => 1 / (1 + Math.exp(-v));
const empty = (): Record<FinishType, number> => ({ layup: 0, dunk: 0, floater: 0, hook: 0, tip: 0, paintJumper: 0 });

// A rim protector's execution effect depends on whether he can contest this
// finish. Positioning already determines how often each opening occurs.
export type CloseContest = 'open' | 'pressured' | 'contested';
const neutralDifficulty = (contest: CloseContest, paint: boolean) =>
  contest === 'open' ? (paint ? 0.018 : 0.055) : contest === 'contested' ? -0.028 : -0.005;
export function closeContestExposure(contest: CloseContest, paint = false): number {
  const anchor = paint ? 0.06 : 0.11;
  return 1 - (neutralDifficulty(contest, paint) + 0.028) / anchor;
}

export function closeDefenseAdjustment(interior: number, contest: CloseContest, paint = false): number {
  const anchor = paint ? 0.06 : 0.11;
  // The league-average contest reproduces the previous difficulty curve. Scale
  // actual, nonnegative pressure, so a weak defender cannot make a tightly
  // contested finish easier than the identical open finish.
  return closeContestExposure(contest, paint) * Math.max(0, anchor + interior) - anchor + 0.028;
}

// A favorable gather improves the misses still available, rather than adding
// the same percentage points to a dunk and a difficult layup. This smooth
// headroom preserves skill ordering; fatigue/usage/contact penalties stay linear.
export function dunkContextBonus(base: number, positive: number): number {
  return positive > 0 ? positive * Math.min(1, Math.max(0, 1 - base) / (0.12 + positive)) : 0;
}

// Baseline attempts by technique, before matchup, fatigue, venue and the other
// game-context terms in sim.ts. This is a population model, not a conversion of
// any one player's observed FG% directly into a skill rating.
// 2026-11-08: dunks 0.94 → 0.87. Every dunk went in (98% after the open-look bonus, NBA about 90%), so a big's
// finishing rode on how often he dunked, not on his touch.
export const FINISH_BASE: Record<FinishType, number> = {
  layup: 0.56,
  dunk: 0.87,
  floater: 0.43,
  hook: 0.445,
  tip: 0.53,
  paintJumper: 0.43,
};

// Dunking (2026-11-29): a body question first, then a skill. Can he get the ball over the rim? His standing reach (listed
// height, and half of what his wingspan adds over it) plus his lift (Jumping), against the rim and the room a dunk needs
// (DUNK_BODY.need, inches): that margin decides whether he can dunk at all and in how much traffic. A 7'4" giant with a
// poor vertical dunks when he's open, now and then with a defender close, hardly ever through a contest; a 6'2" guard
// needs real hops; a short, short-armed, earthbound player doesn't dunk. Through a contest he also needs explosion of his
// own (lift), whatever his reach. The Dunks rating is the skill once he's up there: wanting it and pulling it off, the
// accuracy of the dunk, going up through contact, not getting blocked, and-ones; past 69 each point adds less than the
// one before (ratings.ts dunkEff: 70 adds about half a point, a 99 plays like a 77).
// History: 2026-11-08 the Dunks rating gated it across the whole scale and dunks fell from 98% to 87% made; before this
// change Height did most of the dunking and +10 Dunks was worth about nothing in games.
export const DUNK_BODY = { need: 128, spread: 3, pressured: 6, contested: 12, lift: 24, liftK: 4 };
const sInches = (r: any, k: string, fb: number) => (Number.isFinite(r?.[k]) ? r[k] : fb);
// Standing reach in inches: listed height (sim.ts passes it as r.hIn; estimated from the Height rating otherwise) and half of
// his wingspan over his height (r.ape, inches, NBA average about 4).
export const standingReach = (r: any) => {
  const h = sInches(r, 'hIn', 75 + (rating(r, 'hgt') - 34) / 4);
  return 1.3 * h + 0.5 * sInches(r, 'ape', 4);
};
// A player's ratings with his listed height and wingspan attached, for the dunk helpers outside a game.
export const withBody = (p: any) => {
  const hIn = inchesOf(p?.hgt);
  return { ...(p?.r || {}), hIn, ape: Number.isFinite(p?.wing) ? p.wing - hIn : 4 };
};
// His lift in a game, inches: Jumping 20 about 19, 50 about 27, 90 about 37.
export const dunkLift = (r: any) => 14 + 0.26 * rating(r, 'jmp');
// How far over the rim he gets the ball (inches, after the room a dunk needs): 0 is just enough.
export const dunkMargin = (r: any) => standingReach(r) + dunkLift(r) - DUNK_BODY.need;
const dnkE = (r: any) => dunkEff(rating(r, 'dnk'));
const clearOver = (r: any) => sigmoid(dunkMargin(r) / DUNK_BODY.spread); // how surely he gets it over the rim with nobody there
// How much of his work at the rim is dunks, when his playing style doesn't say (an authored share can be zero; it never
// changes how likely an attempt is to go in). Fitted on 292 real players' dunks a rim shot, 2023–26 (2026-12-26): the Dunks
// rating and the reach share it evenly (correlation .81), and nobody dunks much more than six rim shots in ten. Until then a
// cliff at a 55 rating: under 50 almost nobody dunked (NBA players rated 40–50: 15% of their rim shots) and over 70 nearly
// every clear look was one, so the league dunked half as often as the NBA (.126 of rim shots, NBA .216). By position now:
// guards .11, wings .18, big men .31 (NBA .10, .22, .33). A player whose reach and lift fall short of the rim still can't.
export const DUNK_WANT = { cap: 0.63, dnk: 74, dnkK: 24, reach: 104, reachK: 7.6, edge: -4, edgeK: 2 };
export function naturalDunkShare(r: any, _grp?: string): number {
  return (
    DUNK_WANT.cap *
    sigmoid((dnkE(r) - DUNK_WANT.dnk) / DUNK_WANT.dnkK + (standingReach(r) - DUNK_WANT.reach) / DUNK_WANT.reachK) *
    sigmoid((dunkMargin(r) - DUNK_WANT.edge) / DUNK_WANT.edgeK)
  );
}
// Whether he can finish a clear gather with a dunk (ability, whatever his playing style says): enough margin, and enough
// of the Dunks skill to go up for it.
export const DUNK_ABLE = { edge: -1, edgeK: 1.5, dnk: 35, k: 10 };
export const dunkAble = (r: any) =>
  sigmoid((dunkMargin(r) - DUNK_ABLE.edge) / DUNK_ABLE.edgeK) * sigmoid((dnkE(r) - DUNK_ABLE.dnk) / DUNK_ABLE.k);
// How the gather's openness changes that (finishMix `opening`): clear, 1; a defender close (sim.ts 'pressured'), he needs
// DUNK_BODY.pressured more inches; contested, DUNK_BODY.contested more, his own explosion (lift) and the Dunks skill to go
// up through it (DUNK_THROUGH.cap at most); then the contest makes it harder and blockable.
export const DUNK_THROUGH = { cap: 0.4, dnk: 60, k: 10 };
export const dunkOpening = (contest: CloseContest, r: any) => {
  if (contest === 'open') return 1;
  const m = dunkMargin(r),
    clear = Math.max(0.05, clearOver(r));
  if (contest === 'pressured') return Math.min(1, sigmoid((m - DUNK_BODY.pressured) / DUNK_BODY.spread) / clear);
  return Math.min(
    1,
    (DUNK_THROUGH.cap *
      sigmoid((m - DUNK_BODY.contested) / DUNK_BODY.spread) *
      sigmoid((dunkLift(r) - DUNK_BODY.lift) / DUNK_BODY.liftK) *
      sigmoid((dnkE(r) - DUNK_THROUGH.dnk) / DUNK_THROUGH.k)) /
      clear,
  );
};

// How open a player's gathers at the rim are in an average game (clear, a defender close, contested), for his body: what a dunk
// share is measured against, so that the share his playing style gives is the share he dunks (measured in 5,000 games).
export const DUNK_CTX = { open: 0.62, pressured: 0.16, contested: 0.29 };
export const dunkOpenness = (r: any) =>
  DUNK_CTX.open + DUNK_CTX.pressured * dunkOpening('pressured', r) + DUNK_CTX.contested * dunkOpening('contested', r);

// The help defense waits for a high-usage scorer at the rim (2026-11-29). Both parts scale with his usage past the knee
// times his rim share, so they fall on a big who lives at the rim; a star guard who drives now and then, and a low-usage
// rim-running big, are hardly touched. open: fewer clear gathers (and so fewer dunks). pct (sim.ts): his make chance at
// the rim. Before this, 20-PPG bigs got open looks more often than other bigs and made 74% at the rim (the top ones
// 77–85%), and 20-PPG scorers at 65%+ true shooting came 7–8 a season (NBA: 1–2).
// 2026-12-26: the help has a limit (`limit` of make chance, reached the sooner the higher `steep`): a defense can send two
// men, not four. Without one, the biggest rim scorers paid 10 points at the rim (Giannis Antetokounmpo) and 7–9 (Victor
// Wembanyama), an average star 2, and made 62% where they make 74–76% in real life. With it everyone at 20+ points pays
// 2–3 points. The .025 that used to be given back to every rim shot (`back`) is part of the league's level again (sim.ts
// CAL). Measured: docs/EFFICIENCY_BALANCE_2026-11-28.md.
export const RIM_FOCUS = { open: 20, knee: 0.2, pct: 1, limit: 0.03, steep: 1.5 };
export function rimFocus(usage: number, rimShare: number): number {
  const { knee, limit, steep } = RIM_FOCUS;
  return limit * Math.tanh((steep * Math.max(0, usage - knee) * rimShare) / limit);
}
// A clear gather depends on creation, help defense and how predictable the attack is.
const OPEN = { creation: 0.055, help: 0.045 };
export function rimOpening(
  creation: number,
  help: number,
  spacing: number,
  usage: number,
  rimShare: number,
  transition: boolean,
  putback: boolean,
): number {
  const attention = Math.max(0, usage - 0.19) * 4 + Math.max(0, rimShare - 0.38) * 1.8 + RIM_FOCUS.open * rimFocus(usage, rimShare);
  return sigmoid(0.1 + OPEN.creation * creation - OPEN.help * help + 0.024 * spacing - attention + (transition ? 2 : putback ? 0.65 : 0));
}

// ── One rule for what a defense takes away at the rim (2026-12-28) ──
// NBA defenders differ far more in how many shots at the rim they allow than in how often those go in (guards and wings
// above all: the man who stays in front). A shot at the rim is taken away by the shooter's own man on the outside (a big man
// shooting: only when he drives), the two tallest defenders inside and the Defensive IQ of all five, each measured against what
// a shooter at his position usually meets (norms.ts guard, inside, help), and becomes one of the other shots he takes, in
// proportion. A predictable attacker is still turned away more often (rimDenial), by the look he'd have against a usual
// defense (usualOpening): this defense counts once. Before this only that look moved his shots: a guard's defense changed
// other teams' rim tries .3 times as much as in the NBA.
export const RIM_GUARD = { front: 0.015, inside: 0.005, help: 0.004, lo: 0.65, hi: 1.35 };
export const rimKept = (front: number, inside: number, help: number) =>
  clamp(Math.exp(-RIM_GUARD.front * front - RIM_GUARD.inside * inside - RIM_GUARD.help * help), RIM_GUARD.lo, RIM_GUARD.hi);
// The opening with the creation this defender took away given back and the extra help removed.
export function usualOpening(opening: number, creationLost: number, extraHelp: number): number {
  const odds = opening * Math.exp(OPEN.creation * creationLost + OPEN.help * extraHelp);
  return odds / (1 - opening + odds);
}

export function rimDenial(opening: number, usage: number, rimShare: number): number {
  return (1 - opening) * clamp(0.1 + 0.78 * Math.max(0, rimShare - 0.32) + 0.8 * Math.max(0, usage - 0.2), 0, 1);
}

// How often this close look ends in a dunk. On a clear gather more often than his share, in traffic less, so an average game
// comes out at his share; what his body and skill allow is the limit (a smooth minimum of the two).
function dunkShare(p: FinishPlayer, context: FinishContext): number {
  const r = p.r,
    authored = p.tend?.dunk;
  let want = Number.isFinite(authored) ? clamp(authored!, 0, 1) : naturalDunkShare(r, p.grp);
  // Run-outs and rebound catches create different opportunities. The smooth
  // odds tilt leaves an explicit zero at zero and never introduces a threshold.
  const tilt = context.transition ? 1.4 : context.putback ? 1.15 : 1;
  want = (want * tilt) / (1 + want * (tilt - 1));
  const able = dunkAble(r);
  if (want <= 0 || able <= 0) return 0;
  const usual = dunkOpenness(r);
  return Math.pow(Math.pow(want / usual, -4) + Math.pow(able, -4), -0.25) * (context.opening ?? usual);
}

export function finishMix(p: FinishPlayer, zone: 'rim' | 'paint', context: FinishContext = {}): Record<FinishType, number> {
  const r = p.r,
    mix = empty(),
    big = p.grp === 'B',
    guard = p.grp === 'G';
  if (zone === 'paint') {
    // Non-RA paint contains short jumpers too. Floaters and hooks share a
    // location, but use different execution skills and can occur at every group.
    // Out of a post-up (2026-11-08) most are hooks and turnarounds, so Inside decides them.
    const post = !!context.post;
    mix.layup = big ? 0.04 : guard ? 0.02 : 0.03;
    mix.floater = post ? (big ? 0.04 : guard ? 0.3 : 0.15) : big ? 0.13 : guard ? 0.53 : 0.32;
    mix.hook = post ? (big ? 0.72 : guard ? 0.15 : 0.4) : big ? 0.54 : guard ? 0.025 : 0.18;
    mix.paintJumper = 1 - mix.layup - mix.floater - mix.hook;
    return mix;
  }
  const post = !!context.post && !context.putback;
  mix.dunk = context.dunk ?? dunkShare(p, context) * (post ? 0.7 : 1);
  const rest = 1 - mix.dunk;
  const tip = context.putback ? 0.4 : big ? 0.025 : 0.003;
  // A post-up that gets all the way to the rim ends in a jump hook as often as a layup (2026-11-08).
  const hook = context.putback ? (big ? 0.04 : 0.01) : post ? (big ? 0.3 : guard ? 0.06 : 0.15) : big ? 0.08 : guard ? 0.005 : 0.025;
  const floater = context.putback || post ? 0 : big ? 0.015 : guard ? 0.055 : 0.035;
  mix.tip = rest * tip;
  mix.hook = rest * hook;
  mix.floater = rest * floater;
  mix.layup = rest * (1 - tip - hook - floater);
  return mix;
}

export function finishSkill(r: any, type: FinishType): number {
  const lay = rating(r, 'lay');
  switch (type) {
    // In particular, Dunks and Inside are not inputs to an existing layup's
    // accuracy. Jumping is a small physical execution component, not preference.
    case 'layup':
      return 0.9 * lay + 0.1 * rating(r, 'jmp');
    case 'dunk':
      return 0.8 * dnkE(r) + 0.12 * rating(r, 'jmp') + 0.08 * rating(r, 'stre');
    case 'floater':
      return 0.75 * lay + 0.25 * rating(r, 'fg');
    case 'hook':
      return 0.85 * rating(r, 'ins') + 0.15 * rating(r, 'stre');
    case 'tip':
      return 0.6 * lay + 0.25 * rating(r, 'ins') + 0.15 * rating(r, 'jmp');
    case 'paintJumper':
      return rating(r, 'fg');
  }
}

// Each technique's skill → its change in make chance, per point from 55 (below, above). 2026-11-08: about half as steep
// again for layups, tips, hooks and floaters, and much steeper below 55 for dunks: +10 Layups was worth about 2.7
// points of layup accuracy and +10 Dunks 0.3 of dunk accuracy, so height and leaping did most of the finishing.
// Finishing through contact (2026-11-29, sim.ts): per Dunks point past 55, a dunk is that much less likely to be blocked
// (block) and a fouled dunk that much more likely to go in anyway (and1).
export const DUNK_CONTACT = { block: 0.006, and1: 0.006 };
export const FINISH_SLOPE: Record<FinishType, [number, number]> = {
  layup: [0.0065, 0.0045],
  tip: [0.0065, 0.0045],
  dunk: [0.006, 0.0045], // 2026-11-29: 0.0024 → 0.0045 above 55, as steep as layups (the league's dunk accuracy is re-centred by n.finish)
  hook: [0.005, 0.006],
  floater: [0.004, 0.0035],
  paintJumper: [0.003, 0.0028],
};
// The very best shot-makers (2026-12-27): a rating past 85 is rare (ratings.ts softTop), and each point up there adds this much more
// to the chance of a jumper, a three, a floater or a layup. The curves flatten at the top, while the defense's attention and heavy
// minutes land on just these players, so in seasons with real players those rated 90+ made 47.5% from mid-range (NBA 51.3%) and
// 39.4% of their threes (NBA 42.1%): Luka Dončić, Kevin Durant, Ty Jerome and Stephen Curry shot 2 to 5 points worse than they do.
// About 20 real players have such a rating, and 4 in a generated league.
export const TOP_TOUCH = { from: 85, per: 0.004, on: ['jumper', 'three', 'layup', 'floater', 'paintJumper'] };
export const topTouch = (k: string, skill: number) => (TOP_TOUCH.on.includes(k) ? TOP_TOUCH.per * Math.max(0, skill - TOP_TOUCH.from) : 0);
export function finishCurve(type: FinishType, skill: number): number {
  const d = skill - 55,
    [down, up] = FINISH_SLOPE[type];
  return d < 0 ? d * down : (d * up) / (1 + d / 40) + topTouch(type, skill);
}

export function finishingPct(p: FinishPlayer, type: FinishType, norms?: FinishNorms): number {
  const raw = FINISH_BASE[type] + finishCurve(type, finishSkill(p.r, type)) + (norms?.offset[type] ?? 0);
  // Dunks can exceed 90%; neither elite technique nor poor technique is forced
  // onto the old universal 10–90% bound. A later contest still changes the result.
  return clamp(raw, type === 'dunk' ? 0.15 : 0.03, type === 'dunk' ? 0.99 : type === 'layup' || type === 'tip' ? 0.96 : 0.85);
}

export function finishMean(p: FinishPlayer, zone: 'rim' | 'paint', norms?: FinishNorms, context: FinishContext = {}): number {
  const mix = finishMix(p, zone, context);
  return FINISH_TYPES.reduce((sum, type) => sum + mix[type] * finishingPct(p, type, norms), 0);
}

// How good a finisher he is at the rim, as one chance: his clear looks, a strong dunker's as dunks. It decides how much of a
// scorer he is (sim.ts scoringOf: who gets the shots, the order of a team's options), not how he shoots in a game, so it
// kept its curve when dunks in games got theirs from real life (2026-12-26): nobody's part in his offense changed.
const FINISHER = { cap: 0.9, edge: 3, edgeK: 4, dnk: 55, able: 52, dnkK: 8 };
// On that curve: how often he goes for a dunk when he's clear, and whether he gets it down (until 2026-12-26 this was also how
// often he dunked in games, so older saves' dunk shares are read with it: tendencies.ts dunkAsShare).
export const clearWant = (r: any) =>
  FINISHER.cap * sigmoid((dunkMargin(r) - FINISHER.edge) / FINISHER.edgeK) * sigmoid((dnkE(r) - FINISHER.dnk) / FINISHER.dnkK);
export const clearDunks = (r: any) => clearOver(r) * sigmoid((dnkE(r) - FINISHER.able) / FINISHER.dnkK);
export const finisherPct = (r: any) => finishMean({ r }, 'rim', undefined, { dunk: clearWant(r) * clearDunks(r) });

export function finishLabel(type: FinishType): string {
  return { layup: 'a layup', dunk: 'a dunk', floater: 'a floater', hook: 'a hook shot', tip: 'a tip-in', paintJumper: 'a short jumper' }[
    type
  ];
}

export function computeFinishNorms(entries: { p: FinishPlayer; rimWeight: number; paintWeight: number }[]): FinishNorms {
  const mass = empty(),
    skill = empty(),
    curve = empty();
  for (const entry of entries) {
    const rim = finishMix(entry.p, 'rim'),
      paint = finishMix(entry.p, 'paint');
    for (const type of FINISH_TYPES) {
      const w = Math.max(0, entry.rimWeight) * rim[type] + Math.max(0, entry.paintWeight) * paint[type];
      const s = finishSkill(entry.p.r, type);
      mass[type] += w;
      skill[type] += w * s;
      curve[type] += w * finishCurve(type, s);
    }
  }
  const offset = empty();
  for (const type of FINISH_TYPES) {
    skill[type] = mass[type] ? skill[type] / mass[type] : 55;
    offset[type] = mass[type] ? clamp(-curve[type] / mass[type], -0.08, 0.08) : 0;
  }
  return { offset, skill };
}
