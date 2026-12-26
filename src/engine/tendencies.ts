// Playing style: how a player chooses to shoot, apart from how well he shoots. Ratings decide ability
// (whether the shot goes in); tendencies decide behavior (how much of the offense he takes on, where
// his shots come from, how he gets them, how often he gets to the line).
//
// Stored on the player (p.ten, tenV 4) the way the NBA reports them:
//   Location: shares of all his shots, adding up to 100% (NBA.com shooting by zone)
//     ra      Restricted Area          paint   In the Paint (Non-RA)    mid   Mid-Range
//     c3      Corner 3                 atb     Above the Break 3
//   Creation: shares of his jump shots (mid-range and threes), adding up to 100%
//     cns     Catch & Shoot (no dribble)        pullup  Pull-Up (off the dribble)
//     step    Stepback (a pull-up off a step back: harder to make, almost never blocked)
//     fade    Fadeaway (fading or turning away, often from the post: hard to make, almost never blocked)
//   Separate, as a 0–100 score (50 = league typical):
//     usage   Usage rate (USG%): how much of the offense he takes on (shown as USG% through the engine)
//     ftr     Free throw rate: free throw attempts per field goal attempt
// What you set is what he takes; his ratings decide how many go in (sim.ts), and each creation type
// plays differently there (make rate, assisted, blocked).
//
// Each has a target: what his current abilities, role, team situation and personality point to,
// plus a personal quirk that never changes (two players with the same ratings don't play alike).
// The AI moves every player's tendencies to his target (autoTen): all the way when he's created, part of the
// way at the start of every month in season and every summer after development (TEN_PACE), so a better shot turns into
// more of those shots over a few months. Only hand-set tendencies (p.tenLock: changed by hand in God Mode) are left
// alone; the Auto button in Edit player hands them back to the AI. A real player's style (or a card's) is his own: it
// starts from the shots he really takes, and only what changes in his game since then moves it (p.tenBase).
//
// Shot volume (usage) is a behavior too, not his overall. It moves toward what his offensive game,
// his role and his personality point to: a player who becomes a better scorer or a more complete
// creator, or grows an elite weapon, or becomes his team's best option, takes on more of the
// offense over a season or two (young players grow into a bigger role fastest); one whose game
// declines, or who joins a team with better options, gives some back. Egotistic, ball-dominant and
// selfish players take more shots than their game earns, and believe in shots they can't make.
import {
  BASE,
  CRE_BASE,
  DEFAULT_NORMS,
  offAbility,
  PAINT_SHARE,
  playmaking,
  scoringOf,
  shotProfile,
  usageRaw,
  type Cre,
  type Norms,
  type Tend,
} from './sim';
import { clearDunks, clearWant, dunkOpenness, naturalDunkShare, withBody } from './finishing';
export { offAbility };

export const TEN_KEYS = ['usage', 'dom', 'ra', 'paint', 'mid', 'c3', 'atb', 'cns', 'pullup', 'step', 'fade', 'ftr', 'dunk'] as const;
export const HABIT_TEN = ['turnovers', 'fouls', 'crash'] as const;
export type TenKey = (typeof TEN_KEYS)[number] | (typeof HABIT_TEN)[number];
export const ZONE_TEN = ['ra', 'paint', 'mid', 'c3', 'atb'] as const;
export type ZoneTen = (typeof ZONE_TEN)[number];
export const CRE_TEN = ['cns', 'pullup', 'step', 'fade'] as const;
export type CreTen = (typeof CRE_TEN)[number];
export const TEN_LABEL: Record<TenKey, string> = {
  usage: 'Usage rate',
  dom: 'Ball dominance',
  ra: 'Restricted Area',
  paint: 'In the Paint (Non-RA)',
  mid: 'Mid-Range',
  c3: 'Corner 3',
  atb: 'Above the Break 3',
  cns: 'Catch & Shoot',
  pullup: 'Pull-Up',
  step: 'Stepback',
  fade: 'Fadeaway',
  ftr: 'Free throw rate',
  dunk: 'Dunk share',
  turnovers: 'Turnover risk',
  fouls: 'Foul frequency',
  crash: 'Crash offensive glass',
};
// The NBA's definitions (NBA.com stats: advanced, shooting by zone, shot dashboard, four factors).
export const TEN_DESC: Record<TenKey, string> = {
  turnovers:
    'Risk on passes, catches and other touches, beyond his skills and offensive role. 50 is neutral; higher means more turnovers. It changes who gets the turnovers, not a fixed turnovers-per-game target.',
  fouls:
    'How often he commits contact or reach-in fouls, against others of his position, age and stamina. 50 is neutral; higher means more fouls. Not a defensive ability rating.',
  crash:
    'How often he pursues offensive rebounds instead of getting back. 50 is neutral; higher means a larger share of offensive boards. His rebounding skills and opportunities still matter.',
  dunk: 'Dunks as a percentage of his restricted-area shots, separate from how well he dunks. In an average game this is about the share he dunks: more on open looks and in transition, fewer through contact. Zero means he never dunks, and a player who can’t get up there dunks less than he wants to',
  usage: 'Usage rate (USG%): the share of his team’s plays he uses (shots, free-throw trips, turnovers) while he’s on the floor',
  dom: 'Ball dominance (0–100, 50 = typical): how much the offense runs through his hands. A ball-dominant player makes more of his team’s passes into baskets (assists) and more of its turnovers; whether he shoots or passes is his usage rate. Luka: high on both; Chris Paul: high dominance, moderate usage; Klay Thompson: low dominance, high usage',
  ra: 'Restricted Area (shooting by zone): shots inside the restricted-area arc, four feet from the basket, as a share of his shots',
  paint:
    'In the Paint (Non-RA) (shooting by zone): shots in the paint outside the restricted area (floaters, hooks, short turnarounds), as a share of his shots',
  mid: 'Mid-Range (shooting by zone): shots outside the paint and inside the three-point line, as a share of his shots',
  c3: 'Corner 3 (shooting by zone): threes from either corner, below the break, as a share of his shots',
  atb: 'Above the Break 3 (shooting by zone): threes from anywhere but the corners, as a share of his shots',
  cns: 'Catch & Shoot: jump shots off a pass with no dribble, as a share of his jump shots. The easiest jumper, and almost always assisted',
  pullup:
    'Pull-Up: jump shots off the dribble, as a share of his jump shots. A little harder than catch-and-shoot, rarely assisted; his handle helps',
  step: 'Stepback: pull-ups off a step back for space, as a share of his jump shots. Harder to make unless he has the handle and quickness, almost never blocked',
  fade: 'Fadeaway: jumpers fading or turning away (often from the post), as a share of his jump shots. Hard to make, almost never blocked; mid-range touch, size and strength help',
  ftr: 'Free throw rate (FTA rate, one of the four factors): free throw attempts per field goal attempt',
};
// League shares of each zone (the engine's baselines; the paint and mid-range split its mid tier).
const ZB: Record<ZoneTen, number> = {
  ra: BASE.zone.rim.share,
  paint: BASE.zone.mid.share * PAINT_SHARE,
  mid: BASE.zone.mid.share * (1 - PAINT_SHARE),
  c3: BASE.zone.c3.share,
  atb: BASE.zone.atb.share,
};
// NBA units: league-typical value at 50, spread `k` (`kLo` below 50, where a zone falls off faster:
// a non-shooter takes almost no threes, a great shooter only somewhat more than most), cap. Usage is
// shown through the engine (expUsg), the zones through his whole shot mix (zoneShares, adding up to
// 100%), catch & shoot and pull-ups through his jump shots. Version 3 only (fromLegacy), and free throw rate.
type UnitKey = ZoneTen | 'cns' | 'pullup' | 'ftr'; // the version 3 scales (free throw rate still uses its own)
const UNIT: Record<UnitKey, { typ: number; k: number; kLo?: number; max: number; dp: number; suf: string }> = {
  ra: { typ: ZB.ra * 100, k: 28, kLo: 22, max: 85, dp: 0, suf: '% of shots' },
  paint: { typ: ZB.paint * 100, k: 28, kLo: 22, max: 60, dp: 0, suf: '% of shots' },
  mid: { typ: ZB.mid * 100, k: 28, kLo: 22, max: 60, dp: 0, suf: '% of shots' },
  c3: { typ: ZB.c3 * 100, k: 34, kLo: 14, max: 45, dp: 0, suf: '% of shots' },
  atb: { typ: ZB.atb * 100, k: 38, kLo: 14, max: 80, dp: 0, suf: '% of shots' },
  cns: { typ: 30, k: 30, max: 85, dp: 0, suf: '% of shots' },
  pullup: { typ: 22, k: 20, max: 70, dp: 0, suf: '% of shots' },
  ftr: { typ: 0.253, k: 42, max: 0.9, dp: 3, suf: ' FTA per FGA' }, // fitted to what players actually shoot (the engine's foul share is steeper: FTR_K)
};
export const tenUnit = (k: UnitKey, score: number) => {
  const u = UNIT[k];
  return Math.min(u.max, u.typ * Math.exp((score - 50) / (score < 50 && u.kLo ? u.kLo : u.k)));
};
export const tenScore = (k: UnitKey, val: number) => {
  const u = UNIT[k],
    x = Math.log(Math.max(0.001, val) / u.typ);
  return cl(50 + (x < 0 && u.kLo ? u.kLo : u.k) * x, 2, 98);
};
export const tenFmt = (k: UnitKey, val: number) => {
  const u = UNIT[k];
  return (u.dp === 3 ? val.toFixed(3).replace(/^0/, '') : val.toFixed(u.dp)) + u.suf;
};
export const tenSuffix = (k: UnitKey) => UNIT[k].suf.trim();

const cl = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const hash = (id: number, salt: number) => (((((id + 1) * 2654435761) ^ (salt * 40503)) >>> 0) % 100000) / 100000;
const nrmH = (id: number, salt: number) => (hash(id, salt) + hash(id, salt + 7) + hash(id, salt + 13) - 1.5) * 2; // about N(0, 1)

// His personal quirks: fixed per player (and per tendency), about ±7 on the 0–100 scale (±3.5 for shot volume).
const SALT: Record<TenKey, number> = {
  usage: 0,
  cns: 6,
  pullup: 7,
  mid: 8,
  ra: 11,
  paint: 12,
  c3: 13,
  atb: 14,
  ftr: 15,
  step: 16,
  fade: 17,
  turnovers: 18,
  fouls: 19,
  crash: 20,
  dom: 21,
  dunk: 22,
}; // fixed, so quirks survive list changes
export const quirkOf = (p: any, k: TenKey) =>
  p.tenQ?.[k] ?? +(nrmH(p.id, 101 + SALT[k]) * (k === 'usage' ? 3.5 : k === 'dom' ? 5 : 7)).toFixed(1);

// Defense and rebounding, on the same scale as offAbility: the gap says scorer or specialist.
export const defAbility = (r: any) =>
  r.diq * 0.3 + ((r.blk ?? r.diq) + (r.stl ?? r.diq)) * 0.1 + r.reb * 0.2 + (r.box ?? r.reb) * 0.1 + r.stre * 0.1 + r.hgt * 0.1;

// His team context, when known: his place among its rotation as an offensive option (0 = first
// option), and where the team is headed (Game.strategies). A bare number is the rank.
export interface TenCtx {
  rank?: number | null;
  mode?: 'rebuild' | 'middle' | 'contend';
}
const ctxOf = (c?: number | null | TenCtx): TenCtx => (typeof c === 'number' ? { rank: c } : c || { rank: null });

// Where his game points today. Each style is read against his own offensive level (what he does
// best compared with the rest of his game), plus a little for level itself, since better players
// create a bit more of everything.
// Centers (rotation players' typical values): passing minus scoring, and playmaking (2026-10-30).
const PF0 = -3,
  PF_K = 0.6,
  DOM0 = 54;
// Shot sense (2026-11-27): offensive IQ is how well he picks his shots, apart from where he can shoot from.
// `sharp` scales how much his shot mix follows what he does best (a smart player leans on his strengths
// and stays away from his weaknesses; a poor decision-maker barely tells them apart). `bad` (positive for
// a low IQ, negative for a high one) pulls him toward the hardest shots his game allows: long twos,
// pull-ups, stepbacks and fadeaways over catch-and-shoot, settling over attacking the rim, and for a big
// forced hooks and turnarounds. Gunners (alpha, heat checks, showmen, stat padders) make it worse, team
// players soften it. Range stays a skill: a three-point rating under 45 counts as it is, so a center who can't
// shoot still doesn't take threes. `b3`: a low-IQ gunner on the perimeter
// with a shaky shot (three-point rating 35–50, less and less up to 65) believes in his three anyway (a Josh Smith).
export const OIQ_MID = 52, // the league's typical offensive IQ (sim.ts n.oiq)
  SHARP_K = 0.35;
export function shotSense(p: any): { s: number; sharp: number; bad: number; b3: number } {
  const r = p.r || {},
    f = p.pers || {},
    s = cl(((r.oiq ?? OIQ_MID) - OIQ_MID) / 25, -1, 1),
    gunner = !!(f.alpha || f.heat || f.flashy || f.padder);
  const bad = -s * (s < 0 ? (gunner ? 1.3 : 1) * (f.team ? 0.6 : 1) : 1),
    tp = r.tp ?? 50,
    b3 = p.grp !== 'B' && gunner && s < 0 ? -s * 7 * cl((tp - 35) / 5, 0, 1) * cl((65 - tp) / 15, 0, 1) : 0;
  return { s, sharp: 1 + SHARP_K * s, bad, b3 };
}
// Where he shoots from (2026-12-26). Each rating pulls his shots its own way, the same at every level and with no jumps:
// ZONE_K is the pull per rating point in log odds, read off where the NBA's players shoot from (390 of them, their
// ratings against their real shots by zone; the three a little stronger). Ten points more in Three-point are 6 to 11 more
// threes of every 100 shots, in Mid-range about 5 more from there, in Inside, Layups and Dunks together about 7 more inside.
// A player who gets better at everything takes more of every shot instead (usage). In three seasons of games: 7 more threes
// of every 100 shots for ten points more, everything else equal (541 players seen two seasons in a row). Until then it was
// 3 to 4, built around a cliff: a three-point rating going from 40 to 50 took a player from hardly any threes to a full
// share of them, and ten points more after that were worth 1 or 2 shots.
//   base   the level, set so that a generated league shoots from where it did before (rim 30%, paint 18, mid-range 11,
//          threes 41) and its guards, wings and big men, stars and role players, shoot like the NBA's
//   hgt    tall players play closer to the basket, whatever they can do from outside
//   role   per ten points of usage tendency: the more of the offense a player carries, the more floaters, hooks and mid-range
//          shots he takes. From the same NBA player from one season to the next (1,053 pairs, 2021–26), against his threes:
//          rim ±0, paint +.10, mid-range +.12; a big man takes fewer at the rim (`bigRole`)
//   star   the same for the part he's headed for: today's, plus HEADED points for each point of overall he still has to
//          grow (by the scouts' view of his potential). Shot makers take harder shots from the start, so a prospect on his way
//          to stardom doesn't lose his threes to his growing role. Without it generated stars, better shooters than the NBA's,
//          got shots that were too easy (true shooting .606 for 20-point scorers; .591 in the NBA, .596 with it)
export const HEADED = 1.2;
export const ZONE_K = {
  ra: { base: -0.103, fin: 0.03, ins: 0.012, role: 0, star: -0.04, bigRole: -0.09, bigStar: -0.16 },
  paint: { base: 0.372, lay: 0.01, ins: 0.016, drb: 0.006, hgt: -0.018, role: 0.11, star: 0.17 },
  mid: { base: -0.301, fg: 0.036, hgt: -0.037, role: 0.13, star: 0.21 },
  three: { base: -0.28, tp: [0.12, 0.07, 0.045, 0.035], hgt: -0.024, role: 0, star: -0.06 },
};
// The pull of the three-point rating, per point under 35, from 35 to 45, from 45 to 60 and above: a non-shooter takes almost
// none, someone growing into the shot gets there steadily, and a great shooter only takes somewhat more than a good one.
export const threePull = (tp: number, [none, new_, good, great] = ZONE_K.three.tp) =>
  none * Math.min(0, tp - 35) + new_ * cl(tp - 45, -10, 0) + good * cl(tp - 45, 0, 15) + great * Math.max(0, tp - 60);
// Which part of his threes come from the corners (log odds): spot-up wings wait there, a better ball handler or shooter
// takes his from above the break (the same 390 players: guards 23% of their threes, wings 33%, big men 29%).
const cornerPart = (r: any, wing: boolean) => 1 / (1 + Math.exp(0.95 + 0.0244 * (r.drb - 50) + 0.0153 * (r.tp - 55) - (wing ? 0.33 : 0)));
const CORNER0 = BASE.zone.c3.share / (BASE.zone.c3.share + BASE.zone.atb.share);
const ZS = 28; // score points per step of e in a zone's weight: how personality, shot sense and quirks (±7) come in
// Zones are scores too (50 = the league's typical share), without the 2–98 limits: ZS turns them into shares.
export function tenTargets(p: any, ctx?: number | null | TenCtx): Record<TenKey, number> {
  const r = p.r || {},
    f = p.pers || {},
    g = p.grp,
    big = g === 'B',
    guard = g === 'G',
    wing = !big && !guard,
    age = p.age ?? 25,
    { rank, mode } = ctxOf(ctx);
  const t = (v: number) => cl(v, 2, 98),
    acc = r.acc ?? r.spd,
    finish = Math.max(r.dnk, r.lay ?? r.dnk),
    lay = r.lay ?? r.dnk;
  const L = (r.drb + r.pss + r.fg + r.tp + r.ins + finish + acc + r.oiq) / 8,
    lvl0 = 0.3 * (L - 52),
    { sharp, bad, b3 } = shotSense(p),
    relF = (x: number) => x - L + lvl0,
    rel = (x: number) => (x - L) * sharp + lvl0, // shot choices: a smart player leans harder on what he does best (shotSense)
    own = (x: number) => L + (x - L) * sharp - 50; // the same for the zones, in points over 50
  // Non-shooters stop taking threes; between 40 and 50 a player grows into the shot gradually (it used to jump
  // from almost none at 39 to a full share at 40). `ramp` blends a below-par score into his game-relative one.
  const ramp = (lo: (v: number) => number, hi: number) =>
    r.tp < 40 ? lo(r.tp) : r.tp < 50 ? lo(r.tp) + (Math.max(lo(r.tp), hi) - lo(r.tp)) * ((r.tp - 40) / 10) : hi;
  const handle = (r.drb + acc) / 2,
    postSk = r.ins * 0.5 + r.stre * 0.25 + r.hgt * 0.25,
    offA = offAbility(r),
    tall = r.hgt - 50,
    Z = ZONE_K,
    zone = (lw: number, extra: number) => 50 + ZS * lw + extra,
    three = Z.three.base + threePull(r.tp > 45 ? Math.max(45, own(r.tp) + 50) : r.tp) + Z.three.hgt * tall,
    corner = cornerPart(r, wing);
  // Drawing fouls: attacking off the dribble, or a big's strength and touch inside.
  const attack = big ? postSk * 0.45 + r.dnk * 0.3 + r.stre * 0.25 : acc * 0.3 + r.spd * 0.15 + r.drb * 0.25 + finish * 0.3;
  const out: Record<TenKey, number> = {
    turnovers: 50,
    fouls: 50,
    crash: 50,
    dunk: naturalDunkShare(withBody(p), g) * 100,
    // An older big man takes fewer of his shots at the rim every year (NBA: about 6% fewer a year past 30; guards and wings
    // only as their finishing goes). A poor decision-maker settles instead of attacking it.
    ra: zone(Z.ra.base + Z.ra.fin * own(finish) + Z.ra.ins * own(r.ins) - (big ? 0.064 * Math.max(0, age - 30) : 0), -bad * (big ? 3 : 4)),
    paint: zone(
      Z.paint.base + Z.paint.lay * own(lay) + Z.paint.ins * own(r.ins) + Z.paint.drb * own(r.drb) + Z.paint.hgt * tall,
      bad * (big ? 6 : 1),
    ), // a big's hooks, a guard's floaters (a big's forced ones)
    mid: zone(
      Z.mid.base + Z.mid.fg * own(r.fg) + Z.mid.hgt * tall,
      (f.alpha ? 4 : 0) + (f.touches ? 4 : 0) + (f.volatile ? 3 : 0) + bad * 4 * (big ? cl((r.fg - 45) / 15, 0, 1) : 1),
    ), // long twos; a big without a jumper still doesn't take them
    c3: zone(three + Math.log(corner / CORNER0), f.team ? 4 : 0),
    atb: zone(three + Math.log((1 - corner) / (1 - CORNER0)), (f.heat ? 4 : 0) + (f.alpha ? 2 : 0) + b3),
    cns: t(ramp(v => 50 + (v - 50) * 1.8, 50 + rel(r.tp) * 0.85) - (handle - L) * 0.5 + (f.team ? 8 : 0) + (f.pro ? 3 : 0) - bad * 6),
    pullup: t(
      50 +
        rel((r.drb + (r.fg + r.tp) / 2) / 2) * 1.3 +
        (f.heat ? 6 : 0) +
        (f.flashy ? 3 : 0) +
        (f.alpha ? 3 : 0) +
        (f.touches ? 3 : 0) +
        (big ? -10 : 0) +
        bad * 4,
    ),
    // Stepbacks take a handle, quickness and range; showmen, heat checkers and alphas love them; bigs rarely.
    step: t(
      50 +
        rel((r.drb + acc + Math.max(r.tp, r.fg)) / 3) * 1.3 +
        (f.flashy ? 5 : 0) +
        (f.heat ? 4 : 0) +
        (f.alpha ? 3 : 0) +
        (big ? -16 : wing ? -2 : 2) -
        (age >= 32 ? (age - 31) * 1.5 : 0) +
        bad * (big ? 2 : 5),
    ),
    // Fadeaways and turnarounds: mid-range touch and a post game; veterans who lost a step lean on them.
    fade: t(
      50 +
        rel(r.fg * 0.55 + postSk * 0.45) * 1.1 +
        (f.alpha ? 3 : 0) +
        (f.touches ? 3 : 0) +
        (big ? 3 : guard ? -3 : 0) +
        (age >= 30 ? (age - 29) * 1.2 : 0) +
        bad * 4,
    ),
    ftr: t(41.5 + relF(attack) * 1.1 + (big ? 3 : 0) + (f.fearless ? 2 : 0) + (f.flashy ? 1 : 0) - (age >= 32 ? age - 31 : 0)),
    usage: 50,
    dom: 50,
  };
  // Shot volume, on top of what his offensive game earns him right away in the engine (usageRaw):
  // - his level as a scorer and creator against the league (rotation players average about 57):
  //   a better scorer or a more complete creator earns a bigger share, a declining one gives it back;
  // - an elite scoring weapon earns shots even in a narrow game (a sniper, a rim finisher);
  // - a scorer more than a stopper wants the ball; a defensive specialist is asked to fit in;
  // - his role: the first option carries the load, the fifth fits in; on a rebuilding team the young
  //   talent gets the ball, on a contender a young role player waits his turn;
  // - personality: egotistic, ball-dominant and selfish players want more shots than their game earns
  //   and believe in shots they can't make (a weak game pulls the egotistic and selfish down only half
  //   as much); heat checkers, fearless and legacy-driven players a little more; team players fewer;
  // - a pass-first player finishes fewer possessions; a teenager defers unless he's the best option;
  //   veterans hand some over.
  // Pass first (2026-10-30): a player whose passing runs ahead of his scoring looks to set others up, so he
  // shoots less than his offensive game alone would earn (his handle and reads count in that game). Chris Paul's
  // prime: about −12; a Rondo who can't shoot: the full −18; a scorer who also passes, like Luka: about −6.
  const passFirst = cl((r.pss - scoringOf(r) - PF0) * PF_K, -3, 18);
  const rimS = 0.25 * r.dnk + 0.25 * (r.lay ?? r.dnk) + 0.3 * r.ins + 0.1 * r.hgt + 0.1 * r.jmp,
    weapon = Math.max(rimS, r.fg, r.tp);
  // A pass-first player's level comes partly from his handle and reads, which he uses to set others up: that part
  // doesn't earn him shots (pfShare, 2026-10-30).
  const pfShare = cl((r.pss - scoringOf(r) - PF0) / 40, 0, 0.6),
    belief = f.alpha || f.padder ? 0.5 : f.heat || f.fearless ? 0.85 : 1,
    lvl = (offA - 57) * 0.55 * (offA > 57 ? 1 - pfShare : 1);
  const ego = cl(
    (f.alpha ? 6 : 0) +
      (f.padder ? 3 : 0) +
      (f.heat ? 2 : 0) +
      (f.fearless ? 2 : 0) +
      (f.legacy ? 1.5 : 0) +
      (f.flashy ? 1 : 0) +
      (f.volatile ? 1 : 0) -
      (f.team ? 5 : 0),
    -5,
    6,
  ); // traits overlap: one appetite (cap 8 → 6, 2026-10-18)
  // A first or second option's extra shots scale with how good a scorer he is: a weak team's best player
  // shoots more than his teammates (the engine already gives him the bigger share) but isn't fed like a star.
  // 2026-10-18: +6/+3 → +4/+2, scaled; a 61-overall first option on a 17-win team averaged 28 points.
  const rk0 = rank == null ? 0 : [4, 2, 0, -2, -4, -5, -6][Math.min(6, rank)],
    rankB = rk0 > 0 ? rk0 * cl((offA - 58) / 16, 0.25, 1) : rk0;
  const situation = age > 24 ? 0 : mode === 'rebuild' && (rank ?? 9) > 0 ? 2 : mode === 'contend' && (rank ?? 9) > 0 ? -2 : 0; // young talent gets the ball on a rebuilding team (not on top of a first option's)
  out.usage = t(
    48 +
      (lvl < 0 ? lvl * belief : lvl) +
      cl((weapon - 64) * 0.25, 0, 4) +
      cl((offA - defAbility(r)) * 0.35, -6, 3) +
      rankB +
      situation +
      ego -
      passFirst +
      (age <= 20 && (rank ?? 9) > 0 ? -3 : 0) +
      (age >= 33 ? -3 : 0),
  );
  // A rookie (first NBA season, 23 or younger) defers a little even as his team's first option (2026-10-18:
  // rookies on bad teams averaged 23–31 points; real rookies of the year score about 15–21).
  const rookie = (p.age ?? 30) <= 23 && new Set((p.stats || []).filter((x: any) => !x.po).map((x: any) => x.season)).size <= 1;
  out.usage = Math.min(80, out.usage - (rookie ? 4 : 0));
  // Where he shoots from also follows his part in the offense: today's, and the one he's headed for (ZONE_K).
  const now = (out.usage - 50) / 10,
    star = Math.min(3, now + (HEADED * Math.max(0, (p.pot ?? 0) - (p.ovr ?? 99))) / 10),
    part = (k: ZoneTen, today: number, headed: number) => (out[k] += ZS * (today * now + headed * star));
  part('ra', big ? Z.ra.bigRole : Z.ra.role, big ? Z.ra.bigStar : Z.ra.star);
  part('paint', Z.paint.role, Z.paint.star);
  part('mid', Z.mid.role, Z.mid.star);
  part('c3', Z.three.role, Z.three.star);
  part('atb', Z.three.role, Z.three.star);
  // Ball dominance (2026-10-30): how much the offense runs through him, apart from how often he shoots. It comes
  // from his playmaking (passing, handle, reads), a guard's job, his place among his team's options and wanting the
  // ball (Wants touches: he wants it in his hands, not necessarily to shoot it). Usage stays his shot volume.
  const domRank = rank == null ? 0 : [5, 2, 0, -2, -3, -4, -5][Math.min(6, rank)];
  out.dom = t(
    50 + (playmaking(r) - DOM0) * 0.9 + (guard ? 5 : big ? -6 : 0) + (f.touches ? 8 : 0) + (f.alpha ? 2 : 0) + (f.team ? 2 : 0) + domRank,
  );
  return out;
}

// ── Shares ─────────────────────────────────────────────────────────────────────────────────────────
// Round a group of shares to one decimal so they add up to exactly 100 (`keep` stays as given and the
// others make room in proportion).
export function round100<T extends string>(o: Record<T, number>, keep?: T): Record<T, number> {
  const ks = Object.keys(o) as T[],
    out = {} as Record<T, number>,
    pos = (k: T) => Math.max(0, +o[k] || 0);
  const others = keep ? ks.filter(k => k !== keep) : ks,
    ot = others.reduce((a, k) => a + pos(k), 0);
  let rest = 100;
  if (keep) {
    out[keep] = Math.round(cl(+o[keep] || 0, 0, 100) * 10) / 10;
    rest = 100 - out[keep];
  }
  others.forEach(k => (out[k] = Math.round((ot > 0 ? (pos(k) * rest) / ot : rest / others.length) * 10) / 10));
  const diff = Math.round((100 - ks.reduce((a, k) => a + out[k], 0)) * 10) / 10;
  if (diff && others.length) {
    const big = others.reduce((a, k) => (out[k] > out[a] ? k : a), others[0]);
    out[big] = Math.round((out[big] + diff) * 10) / 10;
  }
  return out;
}
// Calibration of the creation targets: a league of target mixes lands on the NBA's shares.
const CCAL: Record<CreTen, number> = { cns: 1.083, pullup: 1.016, step: 0.73, fade: 0.86 };
const CK: Record<CreTen, number> = { cns: 22, pullup: 20, step: 15, fade: 15 }; // how far a score moves a share off the league's
// Shares from scores (50 = league typical): a zone's weight is its league share scaled by his score, then the zones add up to
// 100; the same for the four ways he creates jumpers.
export function sharesFromScores(sc: Partial<Record<TenKey, number>>): Record<ZoneTen | CreTen, number> {
  const z = {} as Record<ZoneTen, number>,
    c = {} as Record<CreTen, number>;
  ZONE_TEN.forEach(k => (z[k] = ZB[k] * Math.exp(((sc[k] ?? 50) - 50) / ZS)));
  CRE_TEN.forEach(k => (c[k] = CRE_BASE[k] * CCAL[k] * Math.exp(((sc[k] ?? 50) - 50) / CK[k])));
  return { ...round100(z), ...round100(c) };
}
const quirks = (p: any) => Object.fromEntries(TEN_KEYS.map(k => [k, quirkOf(p, k)])) as Record<TenKey, number>;
// His targets: usage and free throw rate as scores, location and creation as shares, quirks included.
export const automaticFoulAppetite = (v: number) => (v > 50 ? 50 + (v - 50) / 2 : v);
// Contact happens at the rim (2026-12-03): a player's free throw rate also follows how much of his game is there, RIM_DRAW.k
// points per point of rim share (ra) away from the league's typical 32%. A rim-running big at 85% about 1.5× the trips per
// shot he drew before, a big who lives on the perimeter about 0.9×, a guard who never gets there about 0.8×. Before this a
// big's free throw rate didn't depend on where he shot (every big 0.23–0.37 FTA per FGA; NBA rim-runners up to 0.7).
export const RIM_DRAW = { k: 0.22, mid: 32 };
function naturalTen(p: any, ctx?: number | null | TenCtx): Record<TenKey, number> {
  const tg = tenTargets(p, ctx),
    q = quirks(p),
    sc = {} as Record<TenKey, number>;
  // A habit moves a score by up to about 7 either way, and a dunk share by up to about a third of itself.
  TEN_KEYS.forEach(k => (sc[k] = k === 'dunk' ? cl(tg[k] * (1 + q[k] / 20), 0, 100) : isZone(k) ? tg[k] + q[k] : cl(tg[k] + q[k], 2, 98)));
  const shares = sharesFromScores(sc),
    ftr = automaticFoulAppetite(Math.round(sc.ftr * 10) / 10);
  return {
    ...shares,
    usage: Math.round(sc.usage * 10) / 10,
    dom: Math.round(sc.dom * 10) / 10,
    ftr: Math.round(cl(ftr + RIM_DRAW.k * (shares.ra - RIM_DRAW.mid), 2, 98) * 10) / 10,
    dunk: Math.round(sc.dunk * 10) / 10,
    turnovers: 50,
    fouls: 50,
    crash: 50,
  };
}

// A real player's playing style, or a supplied card's, is part of who he is. Keep that preference as skills and age
// evolve instead of replacing it with the generic archetype each month: `ten` is that style and `natural` what the rules
// above say about the game he had with it, so only what changes from there moves it. Team role still changes volume.
// Ordinary generated players have no anchor and use naturalTen.
const TEN_RULE = 2; // the rules `natural` was read with (2: ZONE_K, 2026-12-26)
// An anchor read with older rules is read again once: where he shoots from, how he creates his jumpers and how he gets to
// the line start over from the way he plays now. (A style frozen in God Mode keeps the anchor's own for when it's handed back.)
function anchorNow(p: any) {
  const a = p.tenBase;
  if (!a?.ten || !a?.natural) return null;
  if (a.rule === TEN_RULE) return a;
  const today = naturalTen(p),
    ten = { ...a.ten },
    natural = { ...a.natural };
  for (const k of [...ZONE_TEN, ...CRE_TEN, 'ftr'] as const) {
    if (!p.tenLock && Number.isFinite(p.ten?.[k])) ten[k] = p.ten[k];
    natural[k] = today[k];
  }
  const { sense: _s, softerDrawing: _d, rimDraw: _r, lean: _l, ...rest } = a;
  return { ...rest, ten, natural, load: 1, rule: TEN_RULE };
}
export function readAnchor(p: any) {
  const a = anchorNow(p);
  if (a) p.tenBase = a;
}
export function targetTen(p: any, ctx?: number | null | TenCtx): Record<TenKey, number> {
  const out = naturalTen(p, ctx),
    a = anchorNow(p);
  if (!a) return out;
  const now = naturalTen(p);
  for (const keys of [ZONE_TEN, CRE_TEN]) {
    const weights = Object.fromEntries(keys.map(k => [k, (Math.max(0, a.ten[k] ?? 0) * (now[k] + 0.1)) / (a.natural[k] + 0.1)]));
    Object.assign(out, round100(weights));
  }
  out.usage = +cl(a.ten.usage + out.usage - a.natural.usage, 2, 98).toFixed(1);
  out.ftr = +cl(a.ten.ftr + now.ftr - a.natural.ftr, 2, 98).toFixed(1);
  if (a.ten.dom != null && a.natural.dom != null) out.dom = +cl(a.ten.dom + out.dom - a.natural.dom, 2, 98).toFixed(1); // ball dominance follows the card's like usage
  // A zero authored dunk preference remains zero. A nonzero preference follows
  // changes in his own opportunity profile rather than becoming a generic dunker.
  if (Number.isFinite(a.ten.dunk) && Number.isFinite(a.natural.dunk))
    out.dunk = +cl((a.ten.dunk * (now.dunk + 0.1)) / (a.natural.dunk + 0.1), 0, 100).toFixed(1);
  HABIT_TEN.forEach(k => (out[k] = cl(a.ten[k] ?? 50, 2, 98)));
  return out;
}

export function anchorCardStyle(
  p: any,
  style: Record<string, number>,
  age = p.age,
  ratings = p.r,
  dunkAuthored = Number.isFinite(style.dunk),
) {
  // The authored style already supplies the personal preferences. Recipient
  // quirks must not silently turn the same card into a different shot diet.
  p.tenQ = Object.fromEntries(TEN_KEYS.map(k => [k, 0]));
  const natural = naturalTen({ ...p, r: ratings, age }),
    ten = { ...style };
  if (ten.dom == null) ten.dom = cardDom(natural.dom, ten.usage);
  ten.dunk = Number.isFinite(ten.dunk) ? cl(ten.dunk, 0, 100) : natural.dunk;
  p.tenBase = { ten, natural, dunkAuthored, load: 1, rule: TEN_RULE }; // load: its dunk share is read as today's (dunkAsShare)
  if (p.ten && style === p.ten) {
    p.ten.dom = ten.dom;
    p.ten.dunk = ten.dunk;
  }
}
// Older saves (2026-12-26): `ten.dunk` is the share of his restricted-area shots he dunks. Until then it was how often he
// wanted to on a clear look, and his body and the defense took a fifth to all of it away. Read once (Game.ts rimV 3): a real
// player's is his real share and now comes true, so does a ready-made card's (`card`, playerCard.ts cardDunkRefit), another
// card's or an edited style keeps what it really played, and everyone else gets today's habit right away.
export const dunkPlayed = (v: number, r: any) => +cl((v || 0) * clearDunks(r) * dunkOpenness(r), 0, 100).toFixed(1);
export const collegeDunkPlayed = (v: number, r: any) => +cl((v || 0) * clearDunks(r) * 0.75, 0, 100).toFixed(1); // college games had no gathers
export function dunkAsShare(p: any, card?: any) {
  if (!p?.r || !p.ten) return;
  const body = withBody(p),
    a = p.tenBase,
    played = (v: number) => dunkPlayed(v, body);
  if (Number.isFinite(p.am?.habits?.dunk)) p.am.habits.dunk = collegeDunkPlayed(p.am.habits.dunk, { ...body, ...(p.am.r || {}) });
  if (p.tenLock && !p.rl) p.ten.dunk = played(p.ten.dunk);
  if (a?.load) return; // anchored today
  if (card && a?.natural) {
    a.ten.dunk = card.ten.dunk;
    a.natural.dunk = naturalTen({ ...p, r: card.r, age: card.age }).dunk;
    if (!p.tenLock) p.ten.dunk = +cl((a.ten.dunk * (naturalTen(p).dunk + 0.1)) / (a.natural.dunk + 0.1), 0, 100).toFixed(1);
  } else if (a?.ten && a?.natural) {
    const grown = (a.ten.dunk * (clearWant(body) * 100 + 0.1)) / ((a.natural.dunk ?? 0) + 0.1); // his share with today's ratings
    a.ten.dunk = p.rl ? +cl(grown || 0, 0, 100).toFixed(1) : played(grown);
    a.natural.dunk = naturalTen(p).dunk;
    if (!p.tenLock) p.ten.dunk = a.ten.dunk;
  } else if (!p.tenLock) p.ten.dunk = naturalTen(p).dunk;
}
// A card from before ball dominance (no dom of its own): his game's dominance, capped at usage + 20 so the faster
// fall-off for pass-first players (usgMult) doesn't change the shot volume the card was tuned for (2026-11-01).
export const cardDom = (natural: number, usage: number) => +Math.min(natural ?? 50, (usage ?? 50) + 20).toFixed(1);

// A new player (or one from an older save): his tendencies start where his game points, plus quirks.
export function initTendencies(p: any, ctx?: number | null | TenCtx) {
  p.tenQ = quirks(p);
  p.ten = targetTen(p, ctx);
  p.tenV = 4;
  return p.ten;
}
// Hand-set multipliers (older saves' God Mode fine-tuning, player cards) on the engine's zones, foul
// drawing, assisted makes and usage, turned into the same change on his (version 3) scores.
export function applyMult(p: any, h: any) {
  if (!h || !p.ten) return;
  const add = (k: TenKey, m: number, kk: number) => {
    if (m > 0 && isFinite(m) && p.ten[k] != null) p.ten[k] = Math.round(cl(p.ten[k] + kk * Math.log(m), 2, 98));
  };
  const zk = (k: ZoneTen, m: number) => (m < 1 ? (UNIT[k].kLo ?? UNIT[k].k) : UNIT[k].k);
  add('ra', h.rim, zk('ra', h.rim));
  add('paint', h.mid, zk('paint', h.mid));
  add('mid', h.mid, zk('mid', h.mid));
  add('c3', h.c3, zk('c3', h.c3));
  add('atb', h.atb, zk('atb', h.atb));
  add('ftr', h.draw, FTR_K);
  add('usage', h.usg, USG_K);
  if (h.ast > 0) {
    add('cns', h.ast, 30);
    add('pullup', 1 / h.ast, 30);
  } // assisted rate = exp((C&S − pull-up) / 60)
}
// Version 3 (2026-10-07 and before) stored every tendency as a 0–100 score that the engine turned into a
// shot mix. Turn one into the shot mix it played (the same norms and roles the engine used), so a save
// or card plays the same; stepbacks and fadeaways (new) come from his game, carved out of his pull-ups
// and catch-and-shoot jumpers in proportion.
export function fromLegacy(p: any, norms?: Norms | null, roles: string[] = []) {
  const t = p.ten,
    w = (k: ZoneTen) => tenUnit(k, t[k] ?? 50) / UNIT[k].typ,
    wp = ZB.paint * w('paint'),
    wm = ZB.mid * w('mid'),
    pf = wp / (wp + wm);
  const prof = shotProfile(
    {
      r: p.r,
      roles,
      tend: { rim: w('ra'), mid: (wp + wm) / (ZB.paint + ZB.mid), pf, c3: w('c3'), atb: w('atb') },
      pers: p.pers,
      grp: p.grp,
    },
    norms || DEFAULT_NORMS,
  );
  const zones = round100({ ra: prof.rim, paint: prof.mid * pf, mid: prof.mid * (1 - pf), c3: prof.c3, atb: prof.atb });
  const tg = targetTen({ ...p, ten: undefined }),
    sf = Math.min(60, tg.step + tg.fade);
  const wc = (0.53 * tenUnit('cns', t.cns ?? 50)) / UNIT.cns.typ,
    wu = (0.47 * tenUnit('pullup', t.pullup ?? 50)) / UNIT.pullup.typ;
  const cre = round100({ cns: ((100 - sf) * wc) / (wc + wu), pullup: ((100 - sf) * wu) / (wc + wu), step: tg.step, fade: tg.fade });
  p.ten = { usage: t.usage ?? 50, ftr: t.ftr ?? 50, ...(Number.isFinite(t.dunk) ? { dunk: cl(t.dunk, 0, 100) } : {}), ...zones, ...cre };
  p.tenV = 4; // ball dominance: ensureTen
  p.tenQ = { ...quirks(p), ...(p.tenQ || {}) };
  delete p.tenPrev; // last summer's arrows were on the old scale
  return p.ten;
}
// His targets on version 3's scales, where each zone had a spread of its own (cards and saves from before 2026-10-08).
export function v3Targets(p: any): Record<TenKey, number> {
  const tg = tenTargets(p, null);
  ZONE_TEN.forEach(k => (tg[k] = tenScore(k, UNIT[k].typ * Math.exp((tg[k] - 50) / ZS))));
  return tg;
}
// Keys from before the NBA's shot categories, removed on load.
const OLD_KEYS = ['drive', 'iso', 'pnr', 'roll', 'post', 'three', 'pass'];
const V3_KEYS = ['usage', 'ra', 'paint', 'mid', 'c3', 'atb', 'cns', 'pullup', 'ftr'] as const;
// Every player gets version 4 tendencies: new players from their game; older saves move over through
// version 3 (hand-set multipliers included) to the shot mix they played. `norms` and `roles` are what the
// engine used then (Game passes them when a save loads; defaults otherwise).
export function ensureTen(p: any, norms?: Norms | null, roles?: string[]) {
  if (!p?.r) return null;
  if (!p.ten || !p.tenQ) {
    if (p.ten && p.tenV === 3 && !p.tenQ) p.tenQ = quirks(p);
    else {
      const dunk = p.ten?.dunk;
      initTendencies(p);
      if (Number.isFinite(dunk)) p.ten.dunk = cl(dunk, 0, 100);
      delete p.tend;
      return p.ten;
    }
  }
  if (p.tenV !== 4) {
    if (p.tenV !== 3 || V3_KEYS.some(k => p.ten[k] == null)) {
      // from before the NBA's categories: keep usage, catch & shoot, pull-ups and mid-range
      const tg = v3Targets(p),
        keep = p.tenV === 3 ? V3_KEYS : ['usage', 'cns', 'pullup', 'mid'];
      V3_KEYS.forEach(k => {
        if (p.ten[k] == null || !keep.includes(k)) {
          p.tenQ[k] = quirkOf(p, k);
          p.ten[k] = Math.round(cl(tg[k] + p.tenQ[k], 2, 98));
        }
      });
      OLD_KEYS.forEach(k => {
        delete p.ten[k];
        delete p.tenQ[k];
      });
    }
    if (p.tend) applyMult(p, p.tend);
    fromLegacy(p, norms, roles);
  }
  HABIT_TEN.forEach(k => {
    if (!Number.isFinite(p.ten[k])) p.ten[k] = 50;
  });
  if (p.ten.dom == null) {
    p.tenQ.dom = quirkOf(p, 'dom');
    p.ten.dom = Math.round(cl(tenTargets(p, null).dom + p.tenQ.dom, 2, 98) * 10) / 10;
  } // saves from before ball dominance (2026-10-30)
  if (!Number.isFinite(p.ten.dunk)) p.ten.dunk = Math.round(naturalDunkShare(withBody(p), p.grp) * 1000) / 10;
  else p.ten.dunk = cl(p.ten.dunk, 0, 100);
  // Old anchored cards gain a reference for the new preference without changing
  // their other authored choices. Unknown historical attempt counts stay unknown.
  if (p.tenBase?.ten && p.tenBase?.natural) {
    if (p.tenBase.dunkAuthored == null) p.tenBase.dunkAuthored = Number.isFinite(p.tenBase.ten.dunk);
    if (!Number.isFinite(p.tenBase.ten.dunk)) p.tenBase.ten.dunk = p.ten.dunk;
    if (!Number.isFinite(p.tenBase.natural.dunk)) p.tenBase.natural.dunk = naturalTen(p).dunk;
  }
  delete p.tend;
  return p.ten;
}

// How much of the way to his targets he goes at the start of a month in season, and over a summer (2026-12-26): a shot that
// got better turns into more of those shots within a few months, a new shot isn't there overnight.
export const TEN_PACE = { month: 1 / 3, summer: 2 / 3 };
// The AI's call: his tendencies moved to his targets as they stand (his ratings, personality, age, role and team), unless
// they were set by hand (p.tenLock). Where he shoots from, how he creates his jumpers and how often he gets to the line go
// `pace` of the way; his part in the offense follows his team at once. Returns whether it set them.
export function autoTen(p: any, ctx?: number | null | TenCtx, pace = 1): boolean {
  if (!ensureTen(p) || p.tenLock) return false;
  if (p.tenBase && p.tenBase.rule !== TEN_RULE) readAnchor(p);
  const to = targetTen(p, ctx);
  if (pace < 1) {
    const from = p.ten,
      part = (k: TenKey) => (Number.isFinite(from[k]) ? from[k] + (to[k] - from[k]) * pace : to[k]);
    for (const keys of [ZONE_TEN, CRE_TEN]) Object.assign(to, round100(Object.fromEntries(keys.map(k => [k, part(k)]))));
    to.ftr = +part('ftr').toFixed(1);
  }
  p.ten = to;
  return true;
}

// What the engine plays (sim.ts): his shot mix and how he creates his jumpers as fractions, how often
// he's the one fouled, and his shot volume.
// Shot volume: +20 on the tendency is about 40% more of the offense. For a ball-dominant player who chooses to pass
// (ball dominance 20+ above his usage), it falls off faster below 30 (2026-10-30), so a star like Chris Paul at 25 can
// take a role player's share of shots. A low-usage player who doesn't run the offense (a Biyombo) is unaffected.
const USG_KNEE = 30,
  USG_LOW_K = 25;
export const usgMult = (v: number, dom = 50) =>
  Math.exp((v - 50) / USG_K - (Math.max(0, USG_KNEE - v) / USG_LOW_K) * cl((dom - v - 20) / 30, 0, 1));
const ex = (v: number, k: number) => Math.exp((v - 50) / k),
  USG_K = 60,
  FTR_K = 28,
  DOM_PASS_K = 150,
  DOM_TOV_K = 160; // shot volume: +20 on the tendency is about 40% more of the offense
export function effTend(p: any): Tend | undefined {
  const t = ensureTen(p);
  if (!t) return undefined;
  const mid = (t.paint || 0) + (t.mid || 0);
  return {
    zs: { rim: t.ra / 100, mid: mid / 100, c3: t.c3 / 100, atb: t.atb / 100 },
    pf: mid > 0 ? t.paint / mid : PAINT_SHARE,
    cre: { cns: t.cns / 100, pullup: t.pullup / 100, step: t.step / 100, fade: t.fade / 100 },
    dunk: t.dunk / 100,
    draw: Math.exp((t.ftr - 50) / FTR_K), // shared preference conversion, including authored and locked styles
    usg: usgMult(t.usage, t.dom ?? 50),
    // Ball dominance: his share of the passes into baskets and of the turnovers (with his turnover habit); when he's far
    // the best player on the floor and takes over, how much of it goes to his own shots (sf) and how big the takeover is (inv).
    pass: ex(t.dom ?? 50, DOM_PASS_K),
    own: p.tenBase?.pass ?? 1, // what a real player's games say about his share of the passes beyond his ratings (realRoster.ts syncPassing)
    tov: ex(t.turnovers ?? 50, 35) * ex(t.dom ?? 50, DOM_TOV_K),
    foul: ex(t.fouls ?? 50, 35),
    orb: ex(t.crash ?? 50, 35),
    sf: cl(0.5 + (t.usage - (t.dom ?? 50)) / 60, 0.2, 1),
    inv: cl((Math.max(t.usage, t.dom ?? 50) - 35) / 30, 0, 1),
  };
}

// For the editors and the profile: his shares, and setting one (the others in its group make room in
// proportion, so they still add up to 100).
export const zoneShares = (p: any) => {
  const t = ensureTen(p);
  return Object.fromEntries(ZONE_TEN.map(k => [k, t?.[k] ?? 0])) as Record<ZoneTen, number>;
};
export const creShares = (p: any) => {
  const t = ensureTen(p);
  return Object.fromEntries(CRE_TEN.map(k => [k, t?.[k] ?? 0])) as Record<CreTen, number>;
};
export const isZone = (k: string): k is ZoneTen => (ZONE_TEN as readonly string[]).includes(k);
export const isCre = (k: string): k is CreTen => (CRE_TEN as readonly string[]).includes(k);
export function setShare(ten: Record<string, number>, k: ZoneTen | CreTen, v: number): Record<string, number> {
  const keys = (isZone(k) ? ZONE_TEN : CRE_TEN) as readonly string[],
    g = Object.fromEntries(keys.map(x => [x, x === k ? v : (ten[x] ?? 0)]));
  return { ...ten, ...round100(g as Record<string, number>, k as string) };
}
// The league's typical share for each (the line on the profile's bars).
export const typShare = (k: ZoneTen | CreTen) => Math.round((isZone(k) ? ZB[k] : CRE_BASE[k]) * 1000) / 10;

// Each team's rotation ranked as offensive options (by offensive ability, among its top 9 by overall).
export function optionRanks(P: Record<number, any>, rosters: Record<string, number[]>): Map<number, number> {
  const m = new Map<number, number>();
  Object.values(rosters).forEach(ids => {
    const rot = ids
      .map(id => P[id])
      .filter(q => q?.r && !q.inj?.major)
      .sort((a, b) => b.ovr - a.ovr)
      .slice(0, 9);
    rot
      .slice()
      .sort((a, b) => offAbility(b.r) - offAbility(a.r))
      .forEach((q, i) => m.set(q.id, i));
  });
  return m;
}

// A short read of his style for the profile: his two or three strongest leanings.
const STYLE: Record<ZoneTen | CreTen | 'ftr', string> = {
  ra: 'shots at the rim',
  paint: 'floaters and hooks',
  mid: 'mid-range shots',
  c3: 'corner threes',
  atb: 'threes above the break',
  cns: 'catch-and-shoot jumpers',
  pullup: 'pull-up jumpers',
  step: 'stepbacks',
  fade: 'fadeaways',
  ftr: 'trips to the line',
};
// His role in one phrase (2026-11-01), from the two settings: usage (how often he shoots) and ball dominance (how
// much the offense runs through him). Three bands each, 50 typical: low ≤ 37, high ≥ 63 (usage 60 for "high").
export function roleOf(t: { usage?: number; dom?: number }): string {
  const u = t.usage ?? 50,
    d = t.dom ?? 50,
    U = u >= 60 ? 2 : u <= 38 ? 0 : 1,
    D = d >= 63 ? 2 : d <= 37 ? 0 : 1;
  return [
    ['A spot-up role player', 'A low-usage role player', 'A pass-first floor general who rarely shoots'],
    ['Scores off the ball', 'A balanced option', 'A pass-first creator'],
    ['A volume scorer who rarely sets others up', 'A volume scorer who also makes plays', 'A ball-dominant scorer and creator'],
  ][U][D];
}

// His shot selection in a phrase, from his offensive IQ (shotSense), only where it stands out and the AI sets his style.
export function senseLine(p: any): string {
  if (!p?.r || p.tenLock) return '';
  const { s } = shotSense(p);
  if (s <= -0.6)
    return p.grp === 'B'
      ? ' Poor shot selection: he forces hooks and turnarounds instead of finishing at the rim.'
      : ' Poor shot selection: he settles for tough jumpers he rarely makes.';
  return s >= 0.6 ? ' Picks his spots: he takes the shots his game gives him.' : '';
}
export function styleLine(p: any): string {
  const t = ensureTen(p);
  if (!t) return '';
  const lean: [keyof typeof STYLE, number][] = [
    ...ZONE_TEN.filter(k => t[k] >= 8).map(k => [k, t[k] / (ZB[k] * 100)] as [ZoneTen, number]),
    ...CRE_TEN.filter(k => t[k] >= 12).map(k => [k, t[k] / (CRE_BASE[k] * 100)] as [CreTen, number]),
  ];
  if (t.ftr >= 62) lean.push(['ftr', 1.4 + (t.ftr - 62) / 30]);
  const top = lean
    .filter(([, v]) => v >= 1.4)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([k]) => STYLE[k]);
  return (
    roleOf(t) +
    (top.length ? ', heavy on ' + (top.length > 1 ? top.slice(0, -1).join(', ') + ' and ' + top[top.length - 1] : top[0]) : '') +
    '.' +
    senseLine(p)
  );
}

// Usage rate in NBA terms (USG%, league mean 20): what the engine expects from his usage tendency
// together with the usage his offensive game earns him. `score` overrides the tendency (editing).
export function expUsg(p: any, norms: Norms | null | undefined, roles: string[] = [], score?: number) {
  const t = ensureTen(p),
    e = effTend(p) || {};
  if (t && score != null) e.usg = usgMult(score, t.dom ?? 50);
  return Math.min(
    36,
    (20 * usageRaw({ ovr: p.ovr, r: p.r, alpha: p.pers?.alpha, touches: p.pers?.touches, roles, tend: e })) / (norms?.usage || 1),
  ); // the engine holds a star near 34–36% (sim.ts USG_CAP)
}
// The usage tendency that gives a USG% (God Mode editing).
export function usageScoreFor(p: any, norms: Norms | null | undefined, roles: string[], usg: number) {
  let lo = 2,
    hi = 98;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (expUsg(p, norms, roles, mid) < usg) lo = mid;
    else hi = mid;
  }
  return Math.round(((lo + hi) / 2) * 10) / 10;
}
