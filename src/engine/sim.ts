// Possession-by-possession game engine. One engine plays every game: the Live Game
// screen steps it on a timer, quick sims run it to the end.
//
// Everything is anchored on the 2026 league baselines below (the 50th percentile).
// Player ratings only move a player away from those means (the "bell curve"), and the
// league normalization in norms.ts re-centres the curves every season, so rating drift
// never inflates league stats. These formulas are engine code, not save data: nothing in
// God Mode can edit them.

import { tacticEffects, type LeanNorms, type TacFx, type Tactics } from './tactics';
import { gamePlan, liveTactics, type CoachPlan, type CoachWay, type LiveMemory } from './coach';
import { lineupMinutes } from './rotation';
import { roleRamp } from '../data/world';
import { dunkEff } from './ratings';
import { assignJobs, jobCosts, leastLost, type JobGap } from './jobs';
import {
  observeOffensiveWorkload,
  offensiveWorkloadExtra,
  restOffensiveWorkload,
  OFFENSIVE_WORKLOAD,
  type OffensiveWorkload,
} from './offensiveWorkload';
import { ape, interiorD, interiorEdge, perimD, perimEdge } from './defense';
export { interiorD, perimD };
import {
  DEFENSIVE_WORKLOAD,
  defensiveCredit,
  defensiveWorkloadLoss,
  observeDefensiveWorkload,
  restDefensiveWorkload,
  type DefensiveWorkload,
} from './defensiveWorkload';
import {
  closeContestExposure,
  closeDefenseAdjustment,
  rimDenial,
  rimKept,
  rimOpening,
  usualOpening,
  RIM_FOCUS,
  rimFocus,
  DUNK_CONTACT,
  finishLabel,
  finisherPct,
  finishMean,
  finishMix,
  finishSkill,
  topTouch,
  finishingPct,
  dunkOpening,
  dunkContextBonus,
  type FinishNorms,
  type FinishType,
} from './finishing';
export type { Tactics } from './tactics';

export type Side = 'home' | 'away';
export type Zone = 'rim' | 'mid' | 'c3' | 'atb';
export const ZONES: Zone[] = ['rim', 'mid', 'c3', 'atb'];

// ── 2025-26 baselines (per team, per game; Basketball-Reference league averages) ─────
// The league's spread matches too: team scoring from about 106 to 122 a game (2025-26: Brooklyn 105.9,
// Denver 122.1), ORtg and net rating spreads, single-game margins and home court (LINEUP,
// TOV_K, LEAD_K, the venue and tempo effects).
// Role effects ramp in (data/world.ts roleRamp): a role's strength runs 0 → 1 over the ten rating points around
// its threshold, so its bonus (×m at full strength) grows smoothly instead of switching on at one point.
const roleW = (p: any, name: string): number => (p.rr ?? roleRamp(p))[name] ?? 0; // p.rr: set on game-day players (Game.simTeam)
const roleK = (p: any, name: string, m: number) => 1 + (m - 1) * roleW(p, name);
// Who gets the rebound: rebounding skill to this power (2026-10-17: 2 → 2.5, so the best rebounders get more of
// their team's boards, as in the NBA; team totals don't change).
const REB_EXP = 2.5;
const BOX_OWN = 600; // boxing out's small lift to his own rebounds: (box − 50) / BOX_OWN
const REB_OFF: Record<string, number> = { G: 0.62, W: 0.7, B: 1.2 },
  REB_DEF: Record<string, number> = { G: 1.45, W: 1.0, B: 0.92 }; // by position group (rebound())
export const BASE = {
  pace: 99.4,
  pts: 115.6,
  fg: 0.471,
  tp: 0.36,
  tpa: 37.0,
  ft: 0.783,
  trb: 43.8,
  orb: 11.4,
  drb: 32.4,
  ast: 26.7,
  stl: 8.4,
  blk: 4.8,
  tov: 14.5,
  ortg: 115.8,
  ts: 0.581,
  efg: 0.546,
  tovPct: 0.127,
  orbPct: 0.26,
  ftr: 0.206,
  dist: 14.5,
  rimPct: 0.696,
  c3Pct: 0.388,
  // The four shot-quality tiers the engine simulates: share of FGA, FG%, average
  // distance (ft) and assisted rate. Together they reproduce the league lines above
  // (47.1% FG, 43% of shots from three at 36.0%, corner threes 38.8%, rim 69.6%, 14.6 ft).
  zone: {
    // 2026-10-18: rim .696 → .67, mid tier .37 → .425 (NBA 2023-24: about .68 at 0–3 ft, .44 on floaters and hooks,
    // .42 from mid-range; the tier sat at .35–.39, so shot-makers away from the rim were punished and rim bigs looked great).
    rim: { share: 0.31, pct: 0.67, dist: 2.5, ast: 0.55 },
    mid: { share: 0.26, pct: 0.425, dist: 12.2, ast: 0.48 },
    c3: { share: 0.105, pct: 0.388, dist: 22.5, ast: 0.95 },
    atb: { share: 0.325, pct: 0.353, dist: 25.8, ast: 0.82 },
  } as Record<Zone, { share: number; pct: number; dist: number; ast: number }>,
};

// The mid tier holds two NBA shot zones: in the paint outside the restricted area (floaters, hooks,
// short turnarounds; about half of these shots) and mid-range. Paint shots go in a little more often
// (and touch around the rim counts for them); mid-range a little less, so the tier's average holds.
export const PAINT_SHARE = 0.52;
const PAINT_D = 0.01; // floaters and hooks about .44, mid-range about .42 (2026-10-18: was ±.02 around a lower tier)
// ── Creating jump shots (tendencies.ts: catch & shoot, pull-up, stepback, fadeaway) ──────────────────
export type Cre = 'cns' | 'pullup' | 'step' | 'fade';
export const CRES: Cre[] = ['cns', 'pullup', 'step', 'fade'];
export type JumpZone = 'mid' | 'c3' | 'atb';
// League shares of jump shots: about half off the catch, a third pulled up, stepbacks and fadeaways the rest.
export const CRE_BASE: Record<Cre, number> = { cns: 0.52, pullup: 0.32, step: 0.09, fade: 0.07 };
// Where each is taken: corner threes are nearly all catch-and-shoot, fadeaways are mid-range shots.
const CRE_Z: Record<JumpZone, Record<Cre, number>> = {
  mid: { cns: 0.75, pullup: 1, step: 0.8, fade: 1.9 },
  c3: { cns: 1, pullup: 0.3, step: 0.35, fade: 0.05 },
  atb: { cns: 1, pullup: 1, step: 1.15, fade: 0.25 },
};
export function creMix(cre: Record<Cre, number> | undefined, z: JumpZone): Record<Cre, number> {
  const c = cre || CRE_BASE,
    w = {} as Record<Cre, number>;
  let t = 0;
  for (const k of CRES) {
    w[k] = Math.max(0, c[k] ?? 0) * CRE_Z[z][k];
    t += w[k];
  }
  for (const k of CRES) w[k] = t > 0 ? w[k] / t : CRE_BASE[k];
  return w;
}
// Make rate by type (re-centred on the league below): off the catch is the cleanest look; his handle and
// mid-range touch make pull-ups, his handle, quickness and touch stepbacks, and touch, size and strength fadeaways.
export function creAdj(r: any, c: Cre): number {
  const drb = r.drb ?? 50,
    acc = r.acc ?? r.spd ?? 50,
    touch = MID_THREAT.jump * ((r.fg ?? 52) - 52);
  return c === 'cns'
    ? 0.022
    : c === 'pullup'
      ? -0.015 + 0.0006 * (drb - 55) + touch
      : c === 'step'
        ? -0.045 + 0.0012 * ((drb + acc) / 2 - 55) + touch
        : -0.035 + 0.001 * ((r.fg ?? 50) * 0.5 + (r.hgt ?? 50) * 0.25 + (r.stre ?? 50) * 0.25 - 52);
}
// Defenders have to respect a mid-range game (2026-12-24): it makes his pull-ups and stepbacks better (`jump`, threes too)
// and opens the lane on his way to the rim (`rim`), per point of Mid-range. In the NBA (938 three-season player samples,
// 2014-15 to 2025-26), one point of mid-range FG% goes with +0.5 at the rim and +0.24 from three beyond what height, dunks,
// shot volume, assisted share and free throws explain; this is a little less than that.
export const MID_THREAT = { jump: 0.001, rim: 0.0012 };
// Assisted (a catch-and-shoot make nearly always is, a stepback almost never) and blocked (fades and stepbacks create space).
const CRE_AST: Record<Cre, number> = { cns: 1.5, pullup: 0.22, step: 0.12, fade: 0.55 };
const CRE_BLK: Record<Cre, number> = { cns: 1, pullup: 1.1, step: 0.45, fade: 0.3 };
export interface CreMean {
  pct: number;
  ast: number;
  blk: number;
}
export function creMeanOf(r: any, cre: Record<Cre, number> | undefined, z: JumpZone): CreMean {
  const m = creMix(cre, z);
  let pct = 0,
    ast = 0,
    blk = 0;
  for (const k of CRES) {
    pct += m[k] * creAdj(r, k);
    ast += m[k] * CRE_AST[k];
    blk += m[k] * CRE_BLK[k];
  }
  return { pct, ast, blk };
}
const TYP_R = { drb: 55, acc: 55, spd: 55, fg: 52, hgt: 52, stre: 52 };
const DEFAULT_CRE: Record<JumpZone, CreMean> = {
  mid: creMeanOf(TYP_R, undefined, 'mid'),
  c3: creMeanOf(TYP_R, undefined, 'c3'),
  atb: creMeanOf(TYP_R, undefined, 'atb'),
};
const CRE_KEY: Record<Cre, [keyof BoxLine, keyof BoxLine]> = {
  cns: ['qm', 'qa'],
  pullup: ['um', 'ua'],
  step: ['sm', 'sa'],
  fade: ['dm', 'da'],
};
const CRE_LABEL: Record<Cre, string> = { cns: 'a catch-and-shoot', pullup: 'a pull-up', step: 'a stepback', fade: 'a fadeaway' };

// Per offensive trip at league average (≈115 trips a game: 89 FGA, 14.5 TOV, FT-only trips).
// Offensive-rebound chance per point of glass-skill edge between the lineups (2026-11-05: 0.0022 → 0.0019).
const ORB_K = 0.0019;
// Assisted share of makes by tier, calibrated (2026-10-17) on measured runs toward the NBA's (rim 0.55–0.65 counting
// putbacks, mid-range 0.45–0.50, corner three about 0.95, above the break 0.80–0.85): now 0.57 / 0.49 / 0.89 / 0.79
// (it was 0.60 / 0.65 / 0.83 / 0.66; pull-ups and stepbacks are rarely assisted, which caps the threes), and
// 0.62 of all makes assisted.
const ZONE_AST: Record<Zone, number> = { rim: 0.94, mid: 0.68, c3: 2.2, atb: 2.1 };
// How much a lineup's ball-handling, feel and IQ (offense) and pressure, feel and hands (defense) move
// the turnover rate: a 1/k change in the exponent per rating point (2025-26 team TOV% spread).
// 2026-10-17: handle 200 → 240, press 85 → 110: team TOV% spread was wider than the NBA's (sd 0.011–0.014 vs about
// 0.010) and turnovers drove too much of the gap between good and bad teams.
// 2026-12-28: press 110 → 75. NBA perimeter defenders force turnovers, and that now shows in Perimeter Defense.
const TOV_K = { handle: 240, press: 75, feelO: 400, feelD: 210, oiq: 350, hands: 90 }; // hands 90 (2026-11-06, was 130): quick hands force enough turnovers that steals help win
const RATE = {
  tov: 0.118,
  stealShare: 0.573,
  offFoul: 0.1,
  foulTrip: 0.088,
  nonShoot: 0.066,
  rebCredit: 0.89,
  liveFt: 0.9,
  astF: 1.39,
  dt: 1.075,
};
// Extra ball-security risk replaces an ordinary shot, keeping the shooting-foul
// interval intact. All categorical boundaries must include the same turnover risk.
export function possessionKind(roll: number, nonShoot: number, tov: number, trip: number, extraTov = 0) {
  const turnoverEnd = nonShoot + tov + extraTov;
  return roll < nonShoot ? 'nsf' : roll < turnoverEnd ? 'tov' : roll < turnoverEnd + trip ? 'trip' : 'fga';
}
// Small constant nudges (fatigue, venue and help penalties sit below zero on average);
// found by simulating full seasons against the baselines.
// 2026-12-26: rim .007 → .055 (it takes over the .025 the help at the rim used to give back, finishing.ts), mid .008 → −.009,
// c3 .007 → .009, atb .005 → .013: what the yearly correction (Game.leagueDrift) kept arriving at, so a new league plays its
// first season at the NBA's level too (it made .62 at the rim and scored 108–110 a game).
export const CAL: Record<Zone | 'ft', number> = { rim: 0.055, mid: -0.009, c3: 0.009, atb: 0.013, ft: 0.019 };
// Defenses key on a lineup of shot-makers and help off one that can't shoot, so part of a lineup's
// shooting edge (its players' usage-weighted average against the league) is given back on every
// shot; the differences between its own players stay. Without it, team shooting spread about twice
// as wide as the NBA's (2025-26 team eFG%: .520 to .577).
// reg (2026-11-29): 0.66 → 0.35. At 0.66 a better shooter mostly made his teammates' shots worse: +10 3PT on a team's
// guards was worth half what it is now, and the overall had little reason to count shooting. 0.35 keeps the standings'
// spread inside the NBA's (18 league-seasons: win% sd .130–.178, one 73-win team, which the old setting also
// produced; off entirely, 71- and 6-win teams appear). back: the
// league-wide lift the correction used to give (the average lineup's shot-making sits below the baseline), so a new
// league's first season scores as before.
export const LINEUP = { reg: 0.35, back: 0.005 };
// The venue's weight (GameSim: away role players' efficiency and ball security, and the defense they give the home
// team's shooters).
export const VENUE = { k: 1 };
// A team's shooting touch for the night (GameSim.nightTouch): its spread, on every shot's make chance. At 0.07 the same
// two teams' margins vary about 13.7 points game to game (12.3 with none; the NBA about 12.5), so favorites lose a little
// too often. Halving it (tried 2026-12-20) fixed that but spread the standings past the NBA's (win% sd .148 → .169, best
// record about 67 wins): team strength gaps are wider than the NBA's and this luck offsets them. Kept until a
// rebalance of both (FEATURE_MAP known issues).
export const NIGHT = { touch: 0.07 };
// The scoreboard: a team well ahead relaxes (looser shots, careless passes) and one well behind plays
// with urgency, so margins drift back a little, as in real games: NBA margins vary about 12–13 points
// around what the two teams' strength predicts (independent trips alone would give about 18).
const LEAD_K = 0.0018;
// The last five minutes (NBA play-by-play, 2023-25): a team ahead or within three takes 16.2 seconds a trip instead of 14.7,
// and the one ahead scores less a trip than the one behind (1.19 points against 1.25), though it's usually the better team.
const PROTECT = { time: 300, slow: 1.09, shot: 0.013 };
export const BLOCK_ON_MISS: Record<Zone, number> = { rim: 0.36, mid: 0.053, c3: 0.008, atb: 0.008 };

// ── The bell curve: rating → deviation from the baseline percentage ─────────────
// Asymmetric on purpose: elite ratings add little (a 90 three-point shooter is ~40%),
// poor ratings cost a lot (a 40 is ~27%). The norms' offsets re-centre the league mean.
export const CURVE: Record<string, { mid: number; up: number; down: number; soft?: number }> = {
  three: { mid: 65, up: 0.0016, down: 0.0029 },
  rim: { mid: 60, up: 0.0025, down: 0.006 }, // poor touch must matter even for a tall, athletic finisher; norms re-center the league
  // 2026-12-24: nearly straight (was up .0022 with soft 40, down .0028), and his touch counts again on pull-ups (creAdj).
  // Real players rated 78+ make 48.5% from mid-range and the very best 50–52% (2022-23 to 2025-26), those under 42 about
  // 38%; the game's made 44.6% at the top, hardly more than a 66, so a better mid-range game only moved his shots away
  // from threes and layups and made him worse.
  jumper: { mid: 55, up: 0.0025, down: 0.0015, soft: 400 },
  ft: { mid: 60, up: 0.005, down: 0.005, soft: 80 }, // the best shooters are 90–93% (Curry, Nash): a 90 is about 90%, a 100 about 92.5%
};
// Above average, each extra point is worth a little less (an elite finisher makes ~75–80% at the rim,
// not 90%), so superstars' efficiency stays in the range of the NBA's best. Past 85 a little is added back (finishing.ts TOP_TOUCH).
// Free throws fall off faster at the bottom: below 40 each point costs half again as much, so a 20
// shoots like Shaq (about 53–55%) and a 1 like Ben Wallace (about 41%), not a passable 51%.
const FT_KNEE = 40,
  FT_LOW = 0.0025,
  FT_PERFECT = 98.5; // a perfect 99: 98% (ftPct)
// Threes fall off faster at the very bottom too (2026-10-30): below a 20 each point costs half again as much, so a
// 4 shoots about 14% (Hansen Yang's rookie year: 5 of 42) instead of leveling off near 20%. Players this poor don't
// take threes unless their style is set by hand.
const TP_KNEE = 20,
  TP_LOW = 0.0045;
export const curve = (k: string, r: number) => {
  const c = CURVE[k],
    d = r - c.mid;
  return (
    (d >= 0 ? (d * c.up) / (1 + d / (c.soft ?? 40)) : d * c.down) +
    topTouch(k, r) -
    (k === 'ft' ? FT_LOW * Math.max(0, FT_KNEE - r) : k === 'three' ? TP_LOW * Math.max(0, TP_KNEE - r) : 0)
  );
};
export const CURVE_OF: Record<Zone, string> = { rim: 'rim', mid: 'jumper', c3: 'three', atb: 'three' };

// A player's skill for each tier (0–99 scale).
// At the rim, size counts: a 6'2" guard finishes over and around length that a 7-footer just
// shoots over, so in the NBA small guards make about 58–64% in the restricted area and centers
// 70%+. Height and length (wingspan) are a big part of finishing; touch and craft (Layups, Inside)
// let a skilled small guard still finish well.
// On top of that, a small straight size edge on every rim shot: 2 points of FG% between a 6'2" guard and a
// 7-footer with the same skills (centered on the league, so overall scoring doesn't move).
// 2026-12-26: 0.0015 → 0.0005. That was 6 points, on top of the dunks a tall player gets anyway: small guards finished too
// low and big men too high. Now guards make .644 at the rim, wings .697 and big men .708 (NBA .645, .677, .703).
export const RIM_SIZE = 0.0005;
// A big with no touch around the basket (Layups, Inside and Dunks averaging under 32) misses even from close:
// each point under costs 0.7% at the rim (2026-10-30; a raw 7-footer at 23 makes about 52%, not 60%). Guards'
// rim skill leans on height, so this is for bigs only; about 1 big in 30, all deep bench.
const RAW_KNEE = 32,
  RAW_K = 0.007;
export const rawBig = (p: { grp?: string; r: any }) =>
  p.grp === 'B' ? RAW_K * Math.max(0, RAW_KNEE - (p.r.lay + p.r.ins + p.r.dnk) / 3) : 0;
export function zoneSkill(r: any): Record<Zone, number> {
  // A taller shooter gets his jumper off over the contest a little more easily (a few points of skill for
  // half a foot); long arms help at the rim.
  // 2026-10-18: finishing skill counts more and height less (was 0.2 / 0.25 / 0.2 / 0.25 hgt): a tall big with no
  // touch made .72–.79 at the rim, where the NBA's backup bigs make about .65–.70. RIM_SIZE still adds the size edge.
  // Legacy callers need a rim-skill proxy. Actual attempts use their own technique
  // in finishing.ts; dunking/post skills never enter a fixed layup's execution.
  return { rim: finishSkill(r, 'layup'), mid: r.fg + 0.12 * (r.hgt - 50), c3: r.tp + 0.08 * (r.hgt - 50), atb: r.tp + 0.08 * (r.hgt - 50) };
}
// Offensive ability as a scorer and creator (not his overall: a defensive specialist can be a 70
// and still not a scorer). Rotation players average about 57.
// His scoring alone: his best way to score counts most (at the rim, mid-range or from three), then the next, plus free throws.
export function scoringOf(r: any) {
  const rim = Math.max(1, Math.min(99, 55 + (finisherPct(r) - 0.67) / 0.004)),
    z = [rim, r.fg, r.tp].sort((a, b) => b - a);
  return z[0] * 0.5 + z[1] * 0.3 + z[2] * 0.1 + r.ft * 0.1;
}
// Playmaking: passing first, then the handle and the reads to get the ball where it should go.
export const playmaking = (r: any) => r.pss * 0.5 + r.drb * 0.25 + r.oiq * 0.25;
export function offAbility(r: any) {
  return scoringOf(r) * 0.55 + r.drb * 0.17 + r.oiq * 0.15 + (r.acc ?? r.spd) * 0.13;
}

// Only an elite scorer who can create offense earns room above the ordinary
// on-floor shot-share guard. This never adds appetite: low-usage and pass-first
// players keep their chosen weights. Defense/overall alone cannot unlock it.
export const scorerUsageHeadroom = (r: any) => 0.05 * cl((offAbility(r) - 68) / 12, 0, 1) * cl((scoringOf(r) - 68) / 12, 0, 1);

// Raw usage weight: how often he ends a possession while on the floor. USG% in the UI is
// this relative to the league mean (= 20%). This is the usage-rate gatekeeper: volume
// comes from usage and minutes, efficiency from shooting ratings, so a pure shooter with
// low usage can't put up star numbers (points ≈ possessions × USG% × TS%). Two parts: what his
// offensive game earns him right away (a better scorer and creator gets more of the ball; his
// overall doesn't, so a defensive specialist isn't fed like a scorer), times his shot-volume
// tendency, which carries his role, confidence and habits and moves over seasons (tendencies.ts).
export function usageRaw(p: { ovr: number; r: any; alpha?: boolean; touches?: boolean; roles?: string[]; tend?: Tend }) {
  let u = Math.exp(0.019 * (offAbility(p.r) - 57)) * (p.tend?.usg ?? 1);
  if (p.alpha) u *= 1.05; // wanting touches (pers.touches) is ball dominance now, not shots (tendencies.ts dom, 2026-10-30)
  u *= roleK(p, 'Primary creator', 1.05);
  return u;
}
export const mental = (r: any) => (r.oiq + r.diq) / 2;
// A real player's heat checks and frustrated shots are in his real numbers already (SimPlayer.own). What those moods add, he takes a
// little less and hits a little better all night, so that a season comes out as his own (fitted over 17,000 games with the moods on and off, 2026-12-31;
// checked in scripts/realPersonality.mts).
interface Calm {
  use: number;
  rim: number;
  mid: number;
  c3: number;
  atb: number;
  fg: number;
}
export const CALM: Record<string, Calm> = {
  heat: { use: 0.965, rim: 1.015, mid: 1.015, c3: 1.06, atb: 0.915, fg: 0.0087 },
  volatile: { use: 0.95, rim: 1.07, mid: 0.935, c3: 1.04, atb: 0.95, fg: 0.0105 },
};
function calmOf(p: SimPlayer): Calm | null {
  const own = p.own?.filter(k => CALM[k] && (p as any)[k]);
  if (!own?.length) return null;
  const c = { ...CALM[own[0]] };
  own.slice(1).forEach(k => {
    for (const z of ['use', 'rim', 'mid', 'c3', 'atb'] as const) c[z] *= CALM[k][z];
    c.fg += CALM[k].fg;
  });
  return c;
}
// A flashy passer sets up a few more baskets and throws a lot more away.
export const FLASHY = { pass: 1.12, tov: 1.3 };
// Turnovers include catches, screens and short touches as well as on-ball creation.
// Raising usage to 1.7 all but exempted low-usage bigs from turning the ball over.
// These are credit weights only: the lineup still determines the team turnover rate.
export function turnoverWeight(p: { r: any; tend?: Tend; flashy?: boolean }, use: number): number {
  return (
    (0.3 + 0.7 * Math.max(0, use)) *
    (0.5 + p.r.pss / 100) *
    (1.25 - p.r.drb / 220) *
    (1.35 - p.r.oiq / 150) *
    (p.tend?.tov ?? 1) *
    (p.flashy ? FLASHY.tov : 1)
  );
}
// Who commits the foul. Fitted to 403 real players' seasons 2023–26 (2026-12-25): a big man fouls about a quarter more often
// than a guard or wing, every year of age takes 2% off, every point of Endurance about 1% (tired men reach). Defensive IQ has
// nothing to do with it: good defenders guard the best scorers and foul as often as bad ones (until then a poor defender
// fouled twice as often as a good one, and Durant or Towns fouled out of every few games).
export function foulWeight(p: { r: any; grp?: string; age?: number; tend?: Tend }): number {
  return Math.exp(-0.022 * ((p.age ?? 27) - 27) - 0.0088 * ((p.r.endu ?? 50) - 50)) * (p.grp === 'B' ? FOUL_BIG : 1) * (p.tend?.foul ?? 1);
}
const FOUL_BIG = 1.25;
export function foulDrawWeight(p: { r: any; tend?: Tend }, use: number): number {
  // Contact comes from strength, attacking and handling, not from making the
  // resulting shot. A raw, powerful finisher can draw fouls while missing layups.
  const r = p.r;
  return Math.max(0, use) * (60 + 0.55 * r.stre + 0.25 * (r.acc ?? r.spd) + 0.2 * r.drb + 0.2 * r.ins) * (p.tend?.draw ?? 1);
}
// How the look at the rim depends on his own creation against his man, and on the help inside (finishing.ts rimOpening).
const CREATE = { own: 0.6, help: 0.65 };
// How much a lineup's defense changes the make chance of a shot, per point over the league: the shooter's man and the rest on a
// jumper (out), and all five's Defensive IQ (iq). Little of it on threes: NBA defenders hardly differ in the three-point
// percentage against them (it doesn't repeat from season to season), and much more near the basket.
export const DEF_OUT = { mid: 0.0006, three: 0.0002 },
  DEF_IQ = { close: 0.0015, mid: 0.0003 };
// Piling up blocks takes everything at once: timing and leap (Blocks), height and length, the lift
// to get up, the lateral quickness to rotate over in time, and the positioning (Defensive IQ) to be
// there. A weighted geometric mean, so a weakness anywhere drags it down: a long, bouncy shot-blocker
// who's slow or out of position still blocks some shots, just not a league-leading number.
const g01 = (v: number) => Math.max(5, Math.min(100, v)) / 100;
export const blockSkill = (r: any) =>
  100 *
  Math.pow(g01(r.blk ?? r.hgt), 0.32) *
  Math.pow(g01(r.hgt), 0.18) *
  Math.pow(g01(50 + ape(r) * 6), 0.15) *
  Math.pow(g01(r.jmp), 0.12) *
  Math.pow(g01((r.acc ?? r.spd) * 0.6 + r.spd * 0.4), 0.1) *
  Math.pow(g01(r.diq), 0.16);
// Who gets the credit for a steal (the team's steals don't change): his steal skill (plus Feel, at least the floor) to
// this power, more for a point-of-attack defender and for the man guarding the ball handler. 2026-11-30: was power 1.2,
// ×1.5 and ×1.5, floor 32, which stacked to 2.25× for a stopper on the ball: the league's steal leaders averaged
// 2.6–2.8 a game (NBA 2.0–2.4) and a ready-made card needed Steals 50 to post Kawhi Leonard's 1.8. Now leaders 2.4,
// tenth 1.9; team steals unchanged (8.3 a game).
export const STEAL_CREDIT = { exp: 1.1, poa: 1.2, man: 1.2, floor: 24 };
// Rim-running bigs (2026-12-03). A big's way to the rim follows his game: he posts up as often as his post game (Inside,
// strength, size) allows and puts it on the floor as often as his handle (Dribbling) allows, each against the league's
// typical big (post 68, handle 45: his mix is unchanged), at RIM_RUN.lo to RIM_RUN.hi times the usual. And when the
// defense takes away a roll or a cut, the pass mostly doesn't come: only RIM_RUN.deny of the usual rim denial becomes a
// shot of his own in the paint (a drive or post-up that's walled off still ends in a hook, floater or short jumper).
// Before this every big posted up and drove alike and a denied roll became his own hook, so no big took more than about
// 60% of his shots at the rim (NBA rim-runners 70–85%) and a Rudy Gobert build shot 25% of his shots as 34% hooks.
export const RIM_RUN = { post0: 68, drive0: 45, k: 12, lo: 0.3, hi: 2, deny: 0.4 };
const bigWay = (v: number, typical: number) => Math.max(RIM_RUN.lo, Math.min(RIM_RUN.hi, Math.exp((v - typical) / RIM_RUN.k)));
export const bigPostK = (r: any) => bigWay(r.ins * 0.5 + (r.stre ?? 50) * 0.25 + r.hgt * 0.25, RIM_RUN.post0);
export const bigDriveK = (r: any) => bigWay(r.drb, RIM_RUN.drive0);
export const stealSkill = (r: any) => (r.stl ?? r.diq) * 0.7 + (r.acc ?? r.spd) * 0.15 + r.spd * 0.15 + ape(r) * 1.0;
// A passer's vision: Passing, sharpened a little by Feel and Offensive IQ (who sets up shots, and how good they are).
export const passQ = (p: { r: any; feel?: number }) => p.r.pss * (1 + ((p.feel ?? 54) - 54) / 300 + (p.r.oiq - 50) / 400);
// His pull on the passing: how often he, and not another teammate on the floor, sets up the shot. His vision and handle, the lead
// creator's job, and how much the offense runs through him (tendencies.ts effTend, a real player's own share of it included).
export const passPull = (p: { r: any; feel?: number; roles?: string[]; tend?: { pass?: number; own?: number } }) =>
  Math.pow(Math.max(PASS_FLOOR, passQ(p)), 2.4) *
  cl(0.45 + p.r.drb / 80, 0.75, 1.45) *
  (p.roles?.includes('Primary creator') ? 1.2 : 1) *
  (p.tend?.pass ?? 1) *
  (p.tend?.own ?? 1);
// Individual defense (2026-11-01): who guards whom. Before this every shot faced the five defenders' average.
// MATCH_W of a jumper's perimeter defense is his own man's (the rest the lineup's help and rotations); at the rim a
// big's own man counts MATCH_W of the interior defense, and a guard or wing driving gets MATCH_RIM per point his
// man's perimeter defense is over the lineup's (staying in front). Offenses look for the weak defender: a shooter's
// share of the shots × exp((the lineup's perimeter defense − his man's) / HUNT_K). His man also commits more of
// the shooting fouls on him, makes more of the blocks and gets more of the steals.
// Usage vs efficiency (2026-11-08: USG_K 0.18 → 0.45, knee 0.24 → 0.23; Offensive IQ softens it less: was /60, 0.4–1.5): each point of a shooter's share of his lineup's
// usage past USG_KNEE costs USG_K of a point of FG% (less for a smart player, more for an alpha). 25-point scorers shot
// about 62.6% TS (NBA 2023–24 about 60.5%) and 18 players a season reached a PER of 25 (NBA 7–9).
export const USG_KNEE = 0.23,
  USG_K = 0.45;
export const scoringAttentionShare = (ordinary: number, fouled: number, tripProbability: number) =>
  ordinary + (fouled - ordinary) * cl(tripProbability, 0, 1);
export const MATCH_W = 0.3,
  MATCH_RIM = 0.0006,
  HUNT_K = 200,
  STOP_GAP = 10;
// Matchups for two lineups: by size (tallest on tallest), then the defense's best perimeter defender (a guard or
// wing) takes the offense's main perimeter scorer if he's much better (STOP_GAP) than the one who had him. (At a
// gap of 4 and HUNT_K 50 stars were held down too much: 7 players a season scored 25+ instead of 12.)
// Hiding a creator (2026-12-04): with `exec` (a defender's delivered perimeter defense and his defensive workload
// loss, GameSim.defensiveExecution), the stopper is picked on delivered defense and is never a defender carrying the
// offense (loss HIDE.loss or more), and such a defender guarding one of the offense's two main options swaps with
// the teammate of his size guarding its least-used player of the same size. The offense still hunts him: shot
// choice follows the man's delivered defense (HUNT_K), so the player he hides on shoots a little more.
export const HIDE = { loss: 0.2 };
export function matchups(
  onO: SimPlayer[],
  onD: SimPlayer[],
  useOf: (p: SimPlayer) => number,
  exec?: (p: SimPlayer) => { perim: number; loss: number },
  tall?: (p: SimPlayer) => number, // a man moved to another position lines up with the men who play it
): Map<SimPlayer, SimPlayer> {
  const bySize = tall ? (a: SimPlayer, b: SimPlayer) => tall(a) - tall(b) : (a: SimPlayer, b: SimPlayer) => a.r.hgt - b.r.hgt,
    o = onO.slice().sort(bySize),
    d = onD.slice().sort(bySize),
    m = new Map<SimPlayer, SimPlayer>(),
    per = (p: SimPlayer) => (exec ? exec(p).perim : perimD(p.r)),
    hidden = (p: SimPlayer) => !!exec && exec(p).loss >= HIDE.loss;
  o.forEach((p, i) => m.set(p, d[Math.min(i, d.length - 1)]));
  const star = onO.filter(p => p.grp !== 'B').sort((a, b) => useOf(b) - useOf(a))[0],
    stop = onD.filter(p => p.grp !== 'B' && !hidden(p)).sort((a, b) => per(b) - per(a))[0];
  if (star && stop && m.get(star) !== stop && per(stop) - per(m.get(star)!) > STOP_GAP) {
    const was = m.get(star)!,
      other = [...m.entries()].find(([, v]) => v === stop)?.[0];
    m.set(star, stop);
    if (other) m.set(other, was);
  }
  if (exec) {
    const byUse = onO.slice().sort((a, b) => useOf(b) - useOf(a)),
      main = byUse.slice(0, 2),
      big = (p: SimPlayer) => p.grp === 'B';
    for (const def of onD) {
      if (!hidden(def)) continue;
      const his = main.find(x => m.get(x) === def);
      if (!his) continue;
      const spot = byUse
        .slice()
        .reverse()
        .find(x => {
          const t = m.get(x);
          return !main.includes(x) && big(x) === big(his) && !!t && t !== def && !hidden(t) && big(t) === big(def);
        });
      if (spot) {
        m.set(his, m.get(spot)!);
        m.set(spot, def);
      }
    }
  }
  return m;
}
export const SETUP_K = 0.0004; // +10 passing for a team's guards ≈ +0.5 points per 100 (it was about 0)
export const gambleB = (r: any) => Math.max(0, (r.blk ?? r.diq) - r.diq - 8);
export const gambleS = (r: any) => Math.max(0, (r.stl ?? r.diq) - r.diq - 8);
// Steals and blocks (2026-11-01): they must help the team that has them. A gambler (steals or blocks well past his
// Defensive IQ) still gives up easier shots, but less than before (GAMBLE, per point of gamble on the floor, was rim
// .0005 / mid .0003 / three .0004), quick hands force more turnovers (TOV_K.hands 130, was 420), and shot-blockers on
// the floor make shots at the rim harder (BLK_RIM per point of the two best blockers' skill over the league's), not
// just block shots that would have missed anyway. Before this, +10 steals for a team's guards cost it 0.76 points
// per 100 possessions and +10 blocks for its bigs 0.09; now they're worth about +0.3 and +0.3 to +0.8 (3,000-game
// tests; +10 three-point shooting for the guards is about +0.4).
// 2026-11-06: after the Nov 5 possession changes steals were worth nothing again (+10 for a team's guards about 0 net
// per 100): forced turnovers stronger (TOV_K.hands 130 → 90) and no easier jumpers for steal-gamblers (GAMBLE mid/three
// were .00003/.00004; shot-blocking gamblers still give up easier rim shots). Blocks fell to about 4.0 a team (NBA
// about 4.9) when clear finishes stopped being blocked: BLK_CAL 1.22 on the block chance of a miss (a label on a
// missed shot, so shooting is unchanged). Measured (45,000-game regression, +10 per rotation player): guards' steals
// +0.19, passing +0.12, threes +0.17; bigs' blocks +0.13.
// BLK_CAL is the one scale on the block chance of a miss: 1.4396 = the 1.18 it had before and the 1.22 added on
// 2026-11-06, folded into one number (2026-11-08; same value, so games are unchanged).
const GAMBLE = { rim: 0.00005, mid: 0, three: 0 },
  BLK_RIM = 0.008,
  BLK_CAL = 1.4396;
// Shot creation (2026-10-23): breaking a defender down, getting into the paint and making the defense
// collapse, which hands everyone on the floor an easier shot. Handle and burst first, the threat of the
// finish and the pull-up, and the read. A lineup's creation leans on its best creators (half its best,
// 30% the next, 20% the third), and every shot it takes is that much easier or harder than the league's
// (CRE_K per point). Before this the engine had no idea of creation: five spot-up shooters got the
// same looks as a lineup with an elite ball-handler, so handle, quickness and finishing barely won games.
export const creSkill = (r: any) =>
  0.3 * r.drb + 0.2 * (r.acc ?? r.spd) + 0.1 * r.spd + 0.2 * (r.lay ?? r.ins ?? 50) + 0.1 * r.fg + 0.1 * r.oiq;
export const CRE_W = [0.5, 0.3, 0.2];
export const lineupCre = (xs: number[]) => {
  const a = xs.slice().sort((x, y) => y - x);
  return CRE_W.reduce((t, w, i) => t + w * (a[i] ?? a[a.length - 1] ?? 50), 0);
};
export const CRE_K = 0.0015;
export const rebSkill = (r: any) => r.reb * 0.55 + r.hgt * 0.33 + r.jmp * 0.12 + ape(r) * 0.9;
// Team rebounding also counts box-outs: a great boxer wins the glass for his team without
// grabbing many rebounds himself.
export const glassSkill = (r: any) => rebSkill(r) * 0.65 + (r.box ?? r.reb) * 0.25 + (r.stre ?? 50) * 0.1; // and holding position under the glass (2026-11-08)
// Floors for handing out assists, steals, blocks and rebounds. Anyone playing real minutes picks
// up some of each just by being on the floor (a kick-out, a loose ball, a long rebound), so the
// worst passers, rebounders and defenders count as these skill levels when the credit is shared
// out. The team totals don't change, only who gets them; the best players lose a sliver.
// Without them a weak passer in 20+ minutes a night averaged 0.2 assists, a small guard under a
// rebound, a slow big 0.2 steals; nobody in NBA history with real minutes posts lines like that.
export const PASS_FLOOR = 42;
export const PASS_KNEE = 0.58,
  PASS_SLOPE = 0.32;
// Ball-stoppers (stat padders, 8% of a made-up league): assisted shots with one among the other four, and his own. RATE.astF was
// set with them on the floor, so a league of real players, whose personalities are neutral, had too many assists (2026-12-24: 28.1
// a team and four players a season at 10+; the NBA has 26.5 and one to three). norms.ts puts every league on the usual level (27.5,
// three); what's left comes from real shooters' catch-and-shoot threes, nearly all assisted.
export const STOPPER = { near: 0.9, own: 0.85, share: 0.08 };
export const stopperAst = (share: number) => (1 - (1 - STOPPER.near) * (1 - (1 - share) ** 4)) * (1 - (1 - STOPPER.own) * share);
const REB_FLOOR = 36,
  BLOCK_FLOOR = 30; // the steal floor is STEAL_CREDIT.floor
// His pull on a rebound when he isn't tired, on offense or defense: his rebounding, his position's job at that end, how much he
// crashes the offensive glass. Boxing out wins the glass for his team (glassSkill) and adds only a little to his own rebounds
// (2026-11-28: +8% at 99; a Brook Lopez boxes out well and still grabs few). It used to cost every point past 55, so 99 boxing out
// cut a 99 rebounder's boards by a quarter.
export const rebPull = (p: any, off: boolean) =>
  Math.pow(Math.max(REB_FLOOR, rebSkill(p.r)), REB_EXP) *
  (off ? (REB_OFF[p.grp] ?? 1) * (p.tend?.orb ?? 1) : (REB_DEF[p.grp] ?? 1)) *
  roleK(p, 'Rebounder', 1.3) *
  (1 + ((p.r.box ?? 50) - 50) / BOX_OWN);

export interface Norms {
  finish?: FinishNorms; // type-specific execution; absent in legacy saves until refresh
  season: number;
  usage: number; // minutes-weighted mean raw usage
  skill: Record<Zone, number>; // volume-weighted mean tier skill
  offset: Record<Zone, number>; // re-centres each tier's curve on its baseline
  shareCorr: Record<Zone, number>; // keeps the league shot mix on the baseline shares
  ftOffset: number;
  draw?: number; // usage-weighted contact/foul-drawing intensity, for team shooting-foul frequency
  perimD: number;
  interiorD: number;
  // 2026-12-28: minutes-weighted league means of the two ratings, and what a shooter usually meets on the floor: by his
  // position, his man's outside defense (out) and how much Perimeter Defense moves it from what Defensive IQ would have said
  // (off); the inside defense of the two tallest; the Defensive IQ of the five (over diq).
  pdef?: number;
  idef?: number;
  guard?: Record<string, { out: number; off: number }>;
  inside?: number;
  help?: number;
  reb: number;
  pss: number;
  handle: number;
  rimHgt?: number; // the league's typical height rating at the rim, weighted by rim attempts
  passQ?: number; // the typical setter's vision (passQ), weighted as the engine picks setters
  blkL?: number; // the typical lineup's two best shot-blockers on the floor (BLK_RIM)
  diq?: number;
  oiq?: number;
  stop?: number; // assists a league gets back or gives up for having more or fewer ball-stoppers than usual (STOPPER)
  blk?: number;
  stl?: number;
  gamB?: number;
  gamS?: number; // minutes-weighted league means (blk: each team's top shot-blockers)
  cre?: Record<JumpZone, CreMean>; // the league's jump-shot creation, per tier: keeps a typical mix on the league's make rate, assists and blocks
  adj?: Record<Zone, number>;
  tovM?: number;
  adjFrom?: number; // the league's drift correction (Game.leagueDrift): make rates by tier and turnovers, from last season's results
  paceM?: number;
  ftM?: number;
  zoneM?: Record<Zone, number>; // also (2026-10-17) trip length, free-throw trips and the shot mix by tier
  quick?: number; // the league's typical speed and quickness (each team's top eight), the zero point for team tempo
  rimFg?: number; // the league's typical Mid-range rating on shots at the rim (MID_THREAT)
  creL?: number; // the league's typical lineup creation (lineupCre over each team's rotation)
  lean?: LeanNorms; // what each offense leans on: the typical team and the spread around it (tactics.ts leanNorms)
}
export const DEFAULT_NORMS: Norms = {
  season: 0,
  usage: 1,
  skill: { rim: 58, mid: 55, c3: 55, atb: 55 },
  offset: { rim: 0, mid: 0, c3: 0, atb: 0 },
  shareCorr: { rim: 1, mid: 1, c3: 1, atb: 1 },
  ftOffset: 0,
  perimD: 55,
  interiorD: 58,
  reb: 58,
  pss: 55,
  handle: 55,
  diq: 52,
  oiq: 52,
  blk: 58,
  stl: 52,
  gamB: 2,
  gamS: 2,
};

// Shot profile: the league tier shares tilted by the player's relative skill, roles and tactics.
// Shot tendencies: real players' shot diets aren't only their skills (rookie Luka Dončić took 43% of
// his shots from three while making 33%). Multipliers on each zone's share and on drawing shooting
// fouls, and how loose he is with the ball (risky passes); 1 (or missing) = what his skills and
// roles suggest. Set per player in God Mode.
export interface Tend {
  rim?: number;
  mid?: number;
  c3?: number;
  atb?: number;
  pf?: number;
  dunk?: number;
  draw?: number;
  tov?: number;
  foul?: number;
  orb?: number;
  ast?: number;
  usg?: number;
  pass?: number;
  own?: number; // a real player's own share of the passes (realRoster.ts syncPassing)
  sf?: number;
  inv?: number;
  zs?: Record<Zone, number>;
  cre?: Record<Cre, number>;
} // zs: his shot mix as fractions (tendencies.ts, version 4: what he takes, used as is); cre: how he creates his jump shots // usg: how often he ends a possession (shot volume); pf: the share of his mid-tier shots taken in the paint; pass: how often he's the passer on a teammate's make
// Players carry evolving playing-style tendencies (tendencies.ts, effTend) that fill these in; autoTend
// below is only the fallback for a player without them.
// Every player's default shot diet, from his skills and personality (a hand-set tendency for a zone
// replaces it). A non-shooter barely takes threes (a big with no range lives at the rim); pull-up
// threes need a handle, so a spot-up shooter who can't dribble takes his threes from the corners and
// rarely drives; bad mid-range shooters avoid it. Heat checkers pull up, alphas and ball-stoppers
// take more of their own jumpers, team-first players more catch-and-shoot threes.
export function autoTend(p: any): Record<Zone, number> {
  const r = p.r || {},
    f = p.pers || p,
    big = p.grp === 'B',
    cl2 = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
  const gate = (v: number, lo: number, hi: number) => {
    const x = cl2(((v ?? 50) - lo) / (hi - lo), 0, 1);
    return 0.03 + 0.97 * x * x;
  };
  const three = gate(r.tp, 18, 42),
    creator = ((r.drb ?? 50) + (r.acc ?? r.spd ?? 50)) / 2;
  const t: Record<Zone, number> = { rim: 1, mid: gate(r.fg, 15, 38), c3: three, atb: three };
  t.atb *= cl2(0.6 + (creator - 45) / 60, 0.5, 1.4);
  t.c3 *= cl2(1.35 - (creator - 45) / 80, 0.8, 1.5);
  if (!big) t.rim *= cl2((creator - 20) / 35, 0.45, 1.35);
  if (f.heat) t.atb *= 1.15;
  if (f.alpha) {
    t.mid *= 1.1;
    t.atb *= 1.08;
  }
  if (f.touches) t.mid *= 1.08;
  if (f.flashy) t.atb *= 1.08;
  if (f.volatile) t.mid *= 1.08;
  if (f.team) {
    t.c3 *= 1.1;
    t.atb *= 0.93;
    t.mid *= 0.93;
  }
  if (f.pro) t.c3 *= 1.05;
  return t;
}
export function shotProfile(
  p: { r: any; roles?: string[]; tend?: Tend; pers?: any; grp?: string },
  n: Norms,
  mult?: Partial<Record<Zone, number>>,
) {
  // His own shot mix (tendencies.ts): what he takes, as set; only the game situation tilts it (tactics, a run-out).
  const zs = p.tend?.zs;
  if (zs) {
    let t = 0;
    const w = {} as Record<Zone, number>;
    for (const z of ZONES) {
      w[z] = Math.max(0, zs[z]) * (mult?.[z] ?? 1);
      t += w[z];
    }
    for (const z of ZONES) w[z] = t > 0 ? w[z] / t : BASE.zone[z].share;
    return w;
  }
  const sk = zoneSkill(p.r),
    roles = p.roles || [],
    auto = autoTend(p);
  const w = {} as Record<Zone, number>;
  let tot = 0;
  for (const z of ZONES) {
    // Skill tilts the mix a little right away; most of how a better shooter shoots more comes through his
    // tendencies, which follow his skills gradually (tendencies.ts).
    let x = BASE.zone[z].share * n.shareCorr[z] * Math.exp((p.tend?.[z] != null ? 0.02 : 0.04) * (sk[z] - n.skill[z]));
    if (z === 'rim') x *= roleK(p, 'Slasher', 1.3);
    if (z === 'c3' || z === 'atb') x *= roleK(p, 'Floor spacer', 1.25) * roleK(p, 'Stretch big', 1.5);
    if (z === 'c3') x *= roleK(p, '3-and-D wing', 1.4);
    x *= p.tend?.[z] ?? auto[z];
    if (mult?.[z]) x *= mult[z]!;
    w[z] = x;
    tot += x;
  }
  for (const z of ZONES) w[z] /= tot;
  return w;
}

export interface SimPlayer {
  id: number;
  name: string;
  pos: string;
  grp: string;
  ovr: number;
  r: any;
  crowd?: boolean;
  clutch?: boolean;
  padder?: boolean;
  selfish?: boolean;
  alpha?: boolean;
  touches?: boolean;
  dtd?: boolean;
  fat?: number;
  age?: number;
  protect?: boolean;
  flag?: string;
  conf?: number; // hidden confidence 0–100 (50 neutral): a small shooting nudge either way
  roles?: string[];
  feel?: number;
  poise?: number; // intangibles (intangibles.ts): vision and anticipation; composure
  flashy?: boolean;
  heat?: boolean;
  volatile?: boolean;
  own?: string[]; // a real player's traits that are in his real shots already (CALM)
  villain?: boolean;
  fearless?: boolean; // villain: hostile road crowds fire him up; fearless: wants the ball when it matters, pressure doesn't touch him
  // playing style: showtime passes; heat checks when hot; forced shots when frustrated
  tend?: Tend; // shot tendencies: how often he takes each shot and draws fouls (1 = what his skills suggest)
  hot?: number; // a streaky shooter's current run, −1 (ice cold) to +1 (on fire); 0 for everyone else
  jobs?: JobGap[]; // what he loses at each of the five jobs on the floor (jobs.ts); absent: nothing anywhere
  moved?: number; // moved by hand to a position that isn't his: that's the job he does, and this is what he costs with the ball there (ratings.ts asListed; what he can't guard is already in `r`)
  target: number; // minutes per 48 the coach wants him to play
  limit?: number; // tonight's minutes limit on the way back from a long injury (injuryReturn.ts): no lineup style goes past it
  manual?: boolean; // you set his minutes by hand (Roster: Manual): a lineup style doesn't push him far past them
}
export interface FourFactors {
  efg: number;
  tov: number;
  orb: number;
  ftr: number;
}
export interface SimTeam {
  tid: number;
  name: string;
  abbr: string;
  rec: string;
  players: SimPlayer[];
  tactics?: Tactics | null; // what its GM has set himself ({}: nothing); its coaching staff runs the rest (coach.ts). null: no tactics at all (tests, other leagues)
  ff?: FourFactors; // season Four Factors (regressed early on) for the clutch tiebreaker
  chem?: number; // locker room 0–100: a good room shoots a little better, a toxic one worse
  tempo?: number; // an extra pace multiplier on its trips' length (unused now that every team's staff sets the pace)
  coach?: number; // the staff's quality, 0.35–0.95 (coach.ts coachQuality): how often it makes its reads
  way?: CoachWay | null; // an AI head coach's own way (coach.ts withWay): his pace and focus
  by?: number | null; // who makes the calls (a coach's id; coach.ts beliefs)
  stO?: number; // your assistant coaches' edge on offense: shot quality (staff.ts staffFx, a few tenths of a percent)
  stD?: number; // and on defense: the opponent's shot quality, down
}
export type ShotAction = 'drive' | 'cut' | 'roll' | 'post' | 'transition' | 'putback' | 'perimeter';
export type HelpPosition = 'stays-home' | 'in-lane' | 'at-rim';
export type ShotContest = 'open' | 'pressured' | 'contested';
export interface ShotEvent {
  action: ShotAction;
  help: HelpPosition;
  helperId: number | null;
  contest: ShotContest;
  shooterId: number;
  zone: Zone | 'paint';
  technique: FinishType | 'jumper';
  origin: 'drive' | 'assisted' | 'post' | 'transition' | 'putback' | 'jumper';
  fouled: boolean;
  made: boolean;
  attempt: boolean;
  blocked: boolean;
  probability: number;
}
export interface SimOpts {
  record?: boolean;
  pbp?: boolean;
  norms?: Norms;
  onShot?: (event: Readonly<ShotEvent>) => void;
}

export interface BoxLine {
  dunkM: number;
  dunkA: number;
  layupM: number;
  layupA: number;
  floaterM: number;
  floaterA: number;
  hookM: number;
  hookA: number;
  tipM: number;
  tipA: number;
  paintJumpM: number;
  paintJumpA: number;
  finishRaA: number;
  finishPaintA: number;
  shotFoulA: number;
  closeFoulA: number;
  min: number;
  fgm: number;
  fga: number;
  tpm: number;
  tpa: number;
  ftm: number;
  fta: number;
  orb: number;
  drb: number;
  ast: number;
  tov: number;
  stl: number;
  blk: number;
  pf: number;
  pts: number;
  pm: number;
  gs: number;
  // On the floor (2026-10-17): team points for and against, offensive and defensive possessions, and expected
  // points for and against (each shot's make chance × its value, each free throw's chance), for real on/off and luck.
  onF: number;
  onA: number;
  onPO: number;
  onPD: number;
  xF: number;
  xA: number;
  xP: number; // xP: expected points from his own shots and free throws
  x3?: number; // threes he should have made: each attempt's chance (shotConfidence.ts); not kept in his stats
  rm: number;
  ra: number;
  mm: number;
  ma: number;
  cm: number;
  ca: number;
  bm: number;
  ba: number; // made/att: rim, mid, corner 3, above-the-break 3
  km: number;
  ka: number; // made/att in the paint outside the restricted area (floaters, hooks): part of the mid tier (mm/ma count them too)
  qm: number;
  qa: number;
  um: number;
  ua: number;
  sm: number;
  sa: number;
  dm: number;
  da: number; // jump shots made/att by how he created them: catch & shoot, pull-up, stepback, fadeaway
}
// Lineup stints (2026-10-17, for RAPM): each five's possessions, points and expected points on offense (stO) and
// allowed on defense (stD), keyed by the five ids sorted and joined.
export type Stints = Record<string, [number, number, number]>;
export interface SideState {
  pts: number;
  qs: number[];
  box: Record<number, BoxLine>;
  tiers: Record<string, [number, number]>;
  poss: number;
  fouls: number; // team fouls this period
  late: number; // of them, in its last two minutes
  stO?: Stints;
  stD?: Stints;
}
export interface SideResult {
  tid: number;
  pts: number;
  qs: number[];
  box: Record<number, BoxLine>;
  poss: number;
  stO?: Stints;
  stD?: Stints;
}
export interface GameResult {
  details?: GameDetails;
  home: SideResult;
  away: SideResult;
  ot: number;
  coach?: { home: string[]; away: string[] };
} // coach: the staffs' game plans and adjustments
export interface PbpEvent {
  q?: number;
  side: Side;
  time: string;
  text: string;
  sub: string;
  score: string;
  ids?: number[];
}

export interface GameDetails {
  periods: Record<Side, number[][]>[];
  shots: { side: Side; q: number; clock: number; pid: number; zone: Zone | 'paint'; made: boolean }[];
  timeline: [number, number, number[], number[], number, number][];
  pbp: PbpEvent[];
}

export const TIER_KEY: Record<Zone, ['rm' | 'mm' | 'cm' | 'bm', 'ra' | 'ma' | 'ca' | 'ba']> = {
  rim: ['rm', 'ra'],
  mid: ['mm', 'ma'],
  c3: ['cm', 'ca'],
  atb: ['bm', 'ba'],
};
export const blankLine = (): BoxLine => ({
  dunkM: 0,
  dunkA: 0,
  layupM: 0,
  layupA: 0,
  floaterM: 0,
  floaterA: 0,
  hookM: 0,
  hookA: 0,
  tipM: 0,
  tipA: 0,
  paintJumpM: 0,
  paintJumpA: 0,
  finishRaA: 0,
  finishPaintA: 0,
  shotFoulA: 0,
  closeFoulA: 0,
  min: 0,
  fgm: 0,
  fga: 0,
  tpm: 0,
  tpa: 0,
  ftm: 0,
  fta: 0,
  orb: 0,
  drb: 0,
  ast: 0,
  tov: 0,
  stl: 0,
  blk: 0,
  pf: 0,
  pts: 0,
  pm: 0,
  gs: 0,
  onF: 0,
  onA: 0,
  onPO: 0,
  onPD: 0,
  xF: 0,
  xA: 0,
  xP: 0,
  rm: 0,
  ra: 0,
  mm: 0,
  ma: 0,
  cm: 0,
  ca: 0,
  bm: 0,
  ba: 0,
  km: 0,
  ka: 0,
  qm: 0,
  qa: 0,
  um: 0,
  ua: 0,
  sm: 0,
  sa: 0,
  dm: 0,
  da: 0,
});
const cl = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const other = (s: Side): Side => (s === 'home' ? 'away' : 'home');
const avg = (arr: SimPlayer[], f: (p: SimPlayer) => number) => arr.reduce((s, p) => s + f(p), 0) / arr.length;
function wpick<T>(arr: T[], w: (x: T) => number): T {
  const ws = arr.map(w),
    tot = ws.reduce((a, b) => a + b, 0);
  let r = Math.random() * tot;
  for (let i = 0; i < arr.length; i++) {
    r -= ws[i];
    if (r <= 0) return arr[i];
  }
  return arr[arr.length - 1];
}
export const fmtClock = (t: number) => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
export const qName = (q: number) => (q <= 4 ? 'Q' + q : 'OT' + (q > 5 ? q - 4 : ''));
const LABEL: Record<Zone, string> = { rim: 'a layup', mid: 'a mid-range jumper', c3: 'a corner three', atb: 'a three pointer' };
const FINISH_KEY: Record<FinishType, [keyof BoxLine, keyof BoxLine]> = {
  layup: ['layupM', 'layupA'],
  dunk: ['dunkM', 'dunkA'],
  floater: ['floaterM', 'floaterA'],
  hook: ['hookM', 'hookA'],
  tip: ['tipM', 'tipA'],
  paintJumper: ['paintJumpM', 'paintJumpA'],
};

// Four Factors composite (Dean Oliver's 40/25/20/15 weights), in rough league standard deviations.
export const ffScore = (f: FourFactors) =>
  (0.4 * (f.efg - BASE.efg)) / 0.025 +
  (0.25 * (BASE.tovPct - f.tov)) / 0.012 +
  (0.2 * (f.orb - BASE.orbPct)) / 0.025 +
  (0.15 * (f.ftr - BASE.ftr)) / 0.03;

// Intangibles are measured from the NBA average (Feel ≈ 54, Poise ≈ 55), so only the unusual stand out.
const FEEL_MID = 54,
  POISE_MID = 55;
const TIRED0 = 0.13; // a typical player's tiredness on the floor: fatigue effects are measured from it, so league totals hold
// The last 48 seconds of a close game, measured on every NBA game of 2023-24 and 2024-25 (2,466 games, 2026-12-25). What a
// shot gains or loses against his normal chance, [twos, threes]: a heave with under a second, a hurried shot with two or
// three, a tip-in then; a shot to win when tied; one or two behind; three behind (the defense takes away the three and gives
// up the two); further behind, before and after the 24-second mark; and ahead, after running the shot clock down. `ft`: free
// throws in the last 24 seconds of a close game.
type Late = 'heave' | 'short' | 'tip' | 'tied' | 'down' | 'three' | 'chase' | 'early' | 'milk';
export const LATE: Record<Late, [number, number]> & { ft: number } = {
  heave: [-0.27, -0.25],
  short: [-0.16, -0.17],
  tip: [-0.08, -0.17],
  tied: [-0.15, -0.13],
  down: [-0.03, -0.15],
  three: [0.13, -0.2],
  chase: [0.07, -0.14],
  early: [0.02, -0.12],
  milk: [0.04, -0.05],
  ft: -0.035,
};
// When a team behind still fouls on purpose (the same games): by the lead it faces, the seconds left at which it's an even call
// and how quickly that changes. One to three behind it fouls to the end; six behind with ten seconds left half the time; eight
// or more behind it usually lets the clock run out.
const STILL_FOULS: [seconds: number, spread: number][] = [
  [0, 1],
  [1.7, 0.8],
  [1.7, 0.8],
  [1.8, 0.8],
  [2.8, 1.1],
  [5, 1.8],
  [10, 5],
  [18, 8],
  [27, 9],
  [30, 8],
  [42, 8],
  [50, 8],
  [56, 8],
];
export function foulsOnPurpose(lead: number, t: number): number {
  const [at, spread] = STILL_FOULS[lead],
    p = 0.92 / (1 + Math.exp((at - t) / spread));
  // With more than a shot clock left, a team one to three behind plays defense, unless hardly anything would be left after it.
  return t <= 24 ? p : lead <= 3 ? cl((34 - t) / 12, 0, 0.6) : 0.75 * p;
}
const SHOT_CLOCK = 24; // no trip takes longer (until 2026-12-25 a slow team's could: about one every two games, up to 29 seconds)
const SUB_MARGIN = 285; // seconds ahead of his minutes target before a bench player comes in
export const SUB = { fit: 25 }; // seconds he waits, or hurries, for each point the change costs or saves in men out of position (jobs.ts)
const STYLE_PAST = 60; // seconds past his minutes from which a lineup style doesn't bring a man in (shape)

interface DefensiveExecution extends DefensiveWorkload {
  capacity: number;
  loss: number;
  perim0: number;
  perimEdge: number;
  perim: number;
  interior0: number;
  interiorEdge: number;
  interior: number;
  post0: number;
  postEdge: number;
  post: number;
  position0: number;
  positionEdge: number;
  position: number;
  contest0: number;
  contestEdge: number;
  contest: number;
  poa0: number;
  poa: number;
  rim0: number;
  rim: number;
}

interface PlayerCache {
  use: number;
  usageHeadroom: number;
  scoringThreat: number;
  calm: Calm | null;
  prof: Record<Zone, number>;
  skill: Record<Zone, number>;
  role: boolean;
  star: boolean;
  q: number;
  cre: number;
  workload: OffensiveWorkload;
  defense: DefensiveExecution;
  jobCost: number[]; // what he costs at each of the five jobs (jobs.ts), for the coach's substitutions
  bit: number; // his place in this team's list, as a bit: a five is five of them
} // q: his shot-making against the league, over his own shot mix
type Ev = (ids: number[], text: () => string, sub?: () => string, scoring?: boolean) => void;

// ── Five men, five jobs (2026-12-25, jobs.ts) ──
// Who brings the ball up, who guards whom and who holds the middle. A five where everybody does his own job plays exactly
// as it always did. A man doing one that isn't his costs his team about what the same points off his overall would: .41 per
// 100 possessions for each point of his gap. The game itself charges nearly half of that (a guard under the basket is
// small, a center on the perimeter is slow); these add the rest, per point: on offense turnovers (his own) and worse shots
// for everybody, on defense easier shots for the other team, JOB.own of it for the man he guards. A man moved there by
// hand has his skills down already (ratings.ts asListed) and pays the ball's share in full (JOB.full times).
export const JOB = { tov: 0.0013, shot: 0.0005, def: 0.0017, own: 0.5, full: 1.8 };
// How tall the men at each job usually rate (Height): whom a man moved to that job guards.
const JOB_HGT = [35, 42, 52, 61, 70];
export interface LineupJobs {
  at: number[]; // each man's job, in the lineup's order
  o: number[]; // what he costs on offense there
  d: number[]; // and on defense
  oSum: number;
  dSum: number;
}
export function lineupJobs(five: SimPlayer[]): LineupJobs {
  const at = assignJobs(five.map(p => ({ pos: p.pos, gaps: p.jobs, set: p.moved != null }))),
    o = five.map((p, i) => (p.moved != null ? p.moved * JOB.full : (p.jobs?.[at[i]].o ?? 0))),
    d = five.map((p, i) => p.jobs?.[at[i]].d ?? 0);
  return { at, o, d, oSum: o.reduce((a, x) => a + x, 0), dSum: d.reduce((a, x) => a + x, 0) };
}
const ALL_HOME: LineupJobs = { at: [], o: [0, 0, 0, 0, 0], d: [0, 0, 0, 0, 0], oSum: 0, dSum: 0 }; // (nobody asks who does what)

export class GameSim {
  q = 1;
  t = 720;
  // Shared game-night shooting form adds variance independent of roster strength (its size: NIGHT.touch).
  private touch: Record<Side, number> = { home: this.nightTouch(), away: this.nightTouch() };

  private nightTouch() {
    return NIGHT.touch * (Math.random() + Math.random() + Math.random() - 1.5);
  }

  pos: Side = Math.random() < 0.5 ? 'home' : 'away';
  done = false;
  pbp: PbpEvent[] = [];
  details: Omit<GameDetails, 'pbp'> = { periods: [], shots: [], timeline: [] };
  home: SideState;
  away: SideState;
  on: Record<Side, SimPlayer[]> = { home: [], away: [] };
  teams: Record<Side, SimTeam>;
  norms: Norms;
  private cache = new Map<SimPlayer, PlayerCache>();
  private lineupCache: Partial<Record<Side, { players: SimPlayer[]; key: string; caches: PlayerCache[]; jobs: LineupJobs }>> = {};
  private lineup(k: Side) {
    const players = this.on[k],
      previous = this.lineupCache[k];
    // Rotations can return a fresh array with the same players. Compare the ordered
    // membership, including short-handed lineups, before reusing keys and live caches.
    if (previous && previous.players.length === players.length && players.every((p, i) => p === previous.players[i])) return previous;
    return (this.lineupCache[k] = {
      players: players.slice(),
      key: players
        .map(p => p.id)
        .sort((a, b) => a - b)
        .join(','),
      caches: players.map(p => this.cache.get(p)!),
      // Most fives fit: nothing to work out.
      jobs:
        this.moved ||
        this.oddness(
          k,
          players.reduce((a, p) => a | this.cache.get(p)!.bit, 0),
        )
          ? lineupJobs(players)
          : ALL_HOME,
    });
  }
  private afterOrb = false;
  private orbOwner: SimPlayer | null = null;
  private streak = new Map<number, number>(); // makes (+) or misses (−) in a row tonight, for heat checks and frustration
  // Energy tonight (0–100). It drains on the floor (slower with Endurance, faster for players 33 and up),
  // comes back on the bench and at the breaks, and starts lower for a player worn down by recent heavy
  // minutes (p.fat). A tired player (below about 88) shoots, handles, defends and rebounds worse, and the
  // rotation brings him out sooner. Sustained offensive creation adds at most
  // 10% to that drain, using recent possession actions rather than scoring totals.
  en = new Map<SimPlayer, number>(); // read by the live game view
  private tired(p: SimPlayer) {
    return cl((88 - (this.en.get(p) ?? 100)) / 60, 0, 1);
  }
  private defensiveExecution(p: SimPlayer): DefensiveExecution {
    const r = p.r,
      n = this.norms,
      idef = r.idef ?? r.diq,
      perimeter = perimD(r),
      interior = interiorD(r),
      contest = blockSkill(r),
      neutralBlock = blockSkill({ ...r, diq: n.diq ?? 52, blk: n.blk ?? 58 }),
      poa = roleW(p, 'Point-of-attack defender'),
      rim = roleW(p, 'Rim protector');
    return {
      load: DEFENSIVE_WORKLOAD.prior,
      samples: 0,
      capacity: cl(1 - (r.endu - 60) / 100, 0.65, 1.15),
      loss: 0,
      perim0: perimeter,
      perimEdge: perimEdge(r, n),
      perim: perimeter,
      interior0: interior,
      interiorEdge: interiorEdge(r, n),
      interior,
      post0: idef,
      postEdge: 4 + Math.max(0, idef - (n.idef ?? n.diq ?? 52)),
      post: idef,
      position0: r.diq,
      positionEdge: 4 + Math.max(0, r.diq - (n.diq ?? 52)),
      position: r.diq,
      contest0: contest,
      contestEdge: 2 + Math.max(0, contest - neutralBlock),
      contest,
      poa0: poa,
      poa,
      rim0: rim,
      rim,
    };
  }
  // Refresh when work changes, rather than rebuilding defense on every shot.
  // Height, length and strength remain in the baseline. Only the effort needed
  // to deliver pressure, contests, help and rotations changes. Event skills and
  // the IQ used for decisions such as intentional fouls still read raw ratings.
  private refreshDefense(d: DefensiveExecution) {
    const loss = defensiveWorkloadLoss(d, d.capacity);
    if (loss === d.loss) return;
    d.loss = loss;
    d.perim = d.perim0 - loss * d.perimEdge;
    d.interior = d.interior0 - loss * d.interiorEdge;
    d.post = d.post0 - loss * d.postEdge;
    d.position = d.position0 - loss * d.positionEdge;
    d.contest = d.contest0 - loss * d.contestEdge;
    d.poa = d.poa0 * (1 - loss);
    d.rim = d.rim0 * (1 - loss);
  }
  private drain(sec: number) {
    (['home', 'away'] as Side[]).forEach(k =>
      this.teams[k].players.forEach(p => {
        const e = this.en.get(p) ?? 100,
          on = this.on[k].includes(p),
          cache = this.cache.get(p)!,
          workload = cache.workload;
        this.en.set(
          p,
          cl(
            on
              ? e - (sec / 60) * 3.7 * (1.55 - p.r.endu / 100) * ((p.age ?? 0) >= 33 ? 1.1 : 1) * (1 + offensiveWorkloadExtra(workload))
              : e + (sec / 60) * 2.8,
            0,
            100,
          ),
        );
        if (!on) {
          if (workload.load > 0) restOffensiveWorkload(workload, sec);
          if (cache.defense.load > 0) {
            restDefensiveWorkload(cache.defense, sec);
            this.refreshDefense(cache.defense);
          }
        }
      }),
    );
  }
  private rest(x: number) {
    this.en.forEach((e, p) => {
      this.en.set(p, Math.min(100, e + x));
      const c = this.cache.get(p)!;
      c.workload.load *= OFFENSIVE_WORKLOAD.breakRecovery;
      c.defense.load *= x >= 18 ? DEFENSIVE_WORKLOAD.halftimeRecovery : DEFENSIVE_WORKLOAD.quarterRecovery;
      this.refreshDefense(c.defense);
    });
  }
  private curSt: [[number, number, number], [number, number, number]] = [
    [0, 0, 0],
    [0, 0, 0],
  ]; // this trip's stint entries (free-throw expected points)
  private newPoss = true; // the next step starts a new possession (on-floor possession counts)
  private mCache = new Map<string, Map<SimPlayer, SimPlayer>>(); // matchups by the two lineups
  private fastBreak = false; // the defense crashed the glass and lost the rebound: this trip is a run-out

  constructor(
    home: SimTeam,
    away: SimTeam,
    public opts: SimOpts = {},
  ) {
    this.teams = { home, away };
    this.norms = opts.norms || DEFAULT_NORMS;
    const side = (t: SimTeam): SideState => ({
      pts: 0,
      qs: [0, 0, 0, 0],
      box: Object.fromEntries(t.players.map(p => [p.id, blankLine()])),
      tiers: {},
      poss: 0,
      fouls: 0,
      late: 0,
    });
    this.home = side(home);
    this.away = side(away);
    [...home.players, ...away.players].forEach(p => this.en.set(p, cl(100 - 0.35 * (p.fat || 0) - (p.dtd ? 5 : 0), 55, 100)));
    // Each coaching staff's plan for tonight's opponent (coach.ts).
    (['home', 'away'] as Side[]).forEach(k => {
      const T = this.teams[k];
      if (T.tactics)
        this.plan[k] = gamePlan(T.players, this.teams[other(k)].players, T.coach ?? 0.65, {
          norms: this.norms,
          way: T.way,
          by: T.by,
          own: T.tactics,
        });
    });
    (['home', 'away'] as Side[]).forEach(k => {
      const minutes = lineupMinutes(this.teams[k].players, this.plan[k]?.base.lineup);
      this.teams[k].players.forEach((p, i) => {
        this.minutes.set(p, minutes[i]);
        const use = usageRaw(p),
          rel = use / this.norms.usage;
        const prof = shotProfile(p, this.norms),
          skill = zoneSkill(p.r);
        // Expected field-shot points: defenses notice an efficient scoring threat even
        // at ordinary usage. Share the quality loop; no career stats, game-night form,
        // FT accuracy, extra random draws or saved player fields enter this estimate.
        let scoringThreat = 0;
        let q = 0;
        for (const z of ZONES) {
          const pf = p.tend?.pf ?? PAINT_SHARE;
          const quality =
            z === 'rim'
              ? finishMean(p, 'rim', this.norms.finish) - BASE.zone.rim.pct
              : z === 'mid'
                ? pf * (finishMean(p, 'paint', this.norms.finish) - (BASE.zone.mid.pct + PAINT_D)) +
                  (1 - pf) * (curve('jumper', skill.mid) + this.norms.offset.mid)
                : curve(CURVE_OF[z], skill[z]) + this.norms.offset[z];
          const chance = cl(
            BASE.zone[z].pct +
              quality +
              CAL[z] +
              (this.norms.adj?.[z] ?? 0) +
              (z === 'rim' ? RIM_SIZE * (p.r.hgt - (this.norms.rimHgt ?? 55)) : 0),
            0.01,
            0.99,
          );
          scoringThreat += prof[z] * chance * (z === 'c3' || z === 'atb' ? 3 : 2);
          q += prof[z] * quality;
        }
        this.cache.set(p, {
          use,
          usageHeadroom: scorerUsageHeadroom(p.r),
          prof,
          skill,
          role: rel < 0.9 && mental(p.r) < 62,
          star: rel >= 1.25 || mental(p.r) >= 65,
          q,
          scoringThreat: Math.max(0.1, scoringThreat),
          calm: calmOf(p),
          cre: creSkill(p.r),
          workload: { load: 0, samples: 0 },
          defense: this.defensiveExecution(p),
          jobCost: jobCosts({ pos: p.pos, gaps: p.jobs, set: p.moved != null }),
          bit: 1 << i,
        });
        if (p.moved != null) this.moved = true;
      });
      this.on[k] = this.avail(k).slice(0, 5);
      this.on[k].forEach(p => (this[k].box[p.id].gs = 1));
    });
    this[this.pos].poss++;
  }

  usgPct(p: SimPlayer) {
    return (20 * (this.cache.get(p)?.use || 1)) / this.norms.usage;
  }
  // A common foul by this team costs two free throws: from its 5th team foul of a quarter (the 4th in overtime), or its 2nd in
  // the last two minutes of a period.
  private bonus(S: SideState) {
    return S.fouls > (this.q > 4 ? 3 : 4) || S.late > 1;
  }
  private elapsed() {
    return this.q <= 4 ? (this.q - 1) * 720 + (720 - this.t) : 2880 + (this.q - 5) * 300 + (300 - this.t);
  }
  private avail(k: Side) {
    const ps = this.teams[k].players.filter(p => this[k].box[p.id].pf < 6);
    return ps.length >= 5 ? ps : this.teams[k].players.slice(0, 5);
  }

  // A man in foul trouble keeps his hands off: against their own rates, NBA players in 2023-25 fouled about 0.8 times as
  // often one foul short of trouble and 0.55–0.6 times as often in it (with five fouls in the last six minutes 0.75 times;
  // four don't matter then). A foul on purpose is somebody else's job.
  private careful(pf: number, onPurpose: boolean): number {
    if (onPurpose) return pf >= 5 ? 0.1 : pf === 4 ? 0.5 : 1;
    const over = pf - Math.min(4, this.q);
    if (over < 0) return 1;
    if (this.q > 4 || (this.q === 4 && this.t < 360)) return over ? 0.7 : 1;
    return over ? 0.55 : 0.8;
  }

  // Tonight's minutes targets: the coach's plan, moved to fit the lineup style (rotation.ts lineupMinutes).
  private minutes = new Map<SimPlayer, number>();
  private target = (p: SimPlayer) => this.minutes.get(p) ?? p.target;

  // Who is on the floor for the coming trip: minute targets, foul trouble, clutch and garbage time.
  private rotate(k: Side) {
    const S = this[k],
      ps = this.avail(k),
      diff = Math.abs(this.home.pts - this.away.pts);
    if (ps.length <= 5) {
      this.on[k] = ps;
      return;
    }
    const late = this.q >= 4 && this.t < 300;
    const lead = this[k].pts - this[other(k)].pts,
      rem = this.q === 4 ? this.t : this.q === 3 ? this.t + 720 : 1e9;
    // Garbage time (2026-11-07): the team well ahead empties its bench first; the trailing team keeps its starters a little
    // longer. Before, both went to their benches at the same moment (only in the last 3–8 minutes), so big leads held
    // through the 4th: a 20–24-point lead after three quarters changed by 0 on average (now about −2, 25+ about −3), and
    // final margins ran wide (average 13.4, 23.6% of games by 20+, 7.1% by 30+; now 12.6, 19.4%, 5.0%; NBA about 12.4,
    // 19.5%, 6.1%). `rem`: seconds left in regulation (none in overtime).
    const garbage =
      lead > 0
        ? (rem < 540 && lead >= 26) || (rem < 360 && lead >= 21) || (rem < 180 && lead >= 16)
        : (rem < 300 && -lead >= 26) || (rem < 180 && -lead >= 20) || (rem < 90 && -lead >= 15);
    if (garbage) {
      // garbage time
      const deep = ps.slice(5).sort((a, b) => this.target(a) - this.target(b));
      this.on[k] = (deep.length >= 5 ? deep : [...deep, ...ps.slice(0, 5)]).slice(0, 5);
      return;
    }
    if (late && diff <= 8) {
      this.on[k] = this.shape(
        k,
        ps
          .slice()
          .sort((a, b) => this.target(b) - this.target(a))
          .slice(0, 5),
        ps,
      );
      return;
    }
    if (this.q === 3 && this.t === 720) {
      this.on[k] = this.shape(k, ps.slice(0, 5), ps);
      return;
    }
    const el = this.elapsed();
    // Foul trouble: a coach sits a man with two fouls in the 1st quarter, three in the 2nd, four in the 3rd and five in the
    // 4th until six minutes are left (what NBA coaches did in 2023-25 on most of those fouls; until 2026-12-25 one foul later,
    // and never in the 4th).
    const trouble = (p: SimPlayer) => this.q <= 4 && S.box[p.id].pf > this.q && !(this.q === 4 && this.t < 360);
    const deficit = (p: SimPlayer) =>
      (this.target(p) * 60 * el) / 2880 - S.box[p.id].min * 60 - (trouble(p) ? 900 : 0) - Math.max(0, 66 - (this.en.get(p) ?? 100)) * 8; // a gassed player sits (2026-10-17: from 66, was 72 × 10 s: stars play star minutes)
    let on = this.on[k].filter(p => ps.includes(p));
    for (const p of ps) if (on.length < 5 && !on.includes(p)) on.push(p);
    // The change most due, a little sooner when it leaves a better-fitting five on the floor and a little later when a
    // worse one (2026-12-25): a big man for a big man where he can. Everybody still gets his minutes, he just doesn't get
    // them next to four other guards.
    const owed = ps.map(deficit),
      bits = ps.map(p => this.cache.get(p)!.bit),
      floor = on.map(p => ps.indexOf(p));
    let five = 0;
    for (const i of floor) five |= bits[i];
    for (let guard = 0; guard < 5; guard++) {
      const odd = SUB.fit * this.oddness(k, five);
      let top = -Infinity,
        low = Infinity;
      for (let i = 0; i < ps.length; i++)
        if (five & bits[i]) low = Math.min(low, owed[i]);
        else top = Math.max(top, owed[i]);
      let best = SUB_MARGIN,
        come = -1,
        go = 0;
      if (top - low + odd <= best) break; // nobody is due, not even with a perfect fit
      for (let i = 0; i < ps.length; i++) {
        if (five & bits[i]) continue;
        for (let j = 0; j < floor.length; j++) {
          const due = owed[i] - owed[floor[j]] + odd;
          if (due <= best) continue;
          const v = due - SUB.fit * this.oddness(k, (five & ~bits[floor[j]]) | bits[i]);
          if (v > best) {
            best = v;
            come = i;
            go = j;
          }
        }
      }
      if (come < 0) break;
      five = (five & ~bits[floor[go]]) | bits[come];
      floor[go] = come;
    }
    on = floor.map(i => ps[i]);
    this.on[k] = this.shape(k, on, ps, deficit);
  }

  // What a five gives up in men out of position, remembered for the game: a coach goes back to the same few fives.
  private odds: Record<Side, Map<number, number>> = { home: new Map(), away: new Map() };
  private moved = false; // somebody tonight was moved by hand to a position that isn't his
  private oddness(k: Side, five: number): number {
    const seen = this.odds[k].get(five);
    if (seen !== undefined) return seen;
    const men = this.teams[k].players.filter((_, i) => (five >> i) & 1).map(p => this.cache.get(p)!.jobCost),
      v = men.length > 5 ? 0 : leastLost(men);
    this.odds[k].set(five, v);
    return v;
  }

  // Lineup style: small ball keeps one big man on the floor, two big men keeps two there, as long as the men it needs have
  // minutes left (tonight's plan gives them the minutes the style needs: rotation.ts lineupMinutes). In the run of play the
  // swaps follow those minutes (`need`: how far behind them each player is): with two big men the one most due comes in for
  // the guard or wing least due, with small ball it's the other way round, but nobody is brought in past his minutes for it,
  // or from outside the rotation (2026-12-26: with two big men on the roster both played about 40). Without `need` (the
  // second-half and closing lineups) they follow the targets.
  private shape(k: Side, on: SimPlayer[], ps: SimPlayer[], need?: (p: SimPlayer) => number) {
    const lu = this.teams[k].tactics ? this.tac(k).lineup : null;
    if (lu !== 'Small ball' && lu !== 'Two big men') return on;
    const big = (p: SimPlayer) => p.grp === 'B',
      small = lu === 'Small ball',
      wanted = small ? (p: SimPlayer) => !big(p) : big, // who comes in for the style
      off = (five: SimPlayer[]) => (small ? five.filter(big).length - 1 : 2 - five.filter(big).length); // swaps still to make
    if (off(on) <= 0) return on; // already the right shape
    // A player on minutes you set is first in line while he's short of them and last once he has them (2026-10-18:
    // a lineup style used to sit a manual 42-minute center at 28).
    const ow = new Map<SimPlayer, number>(
      ps.map(p => {
        const d = need ? need(p) : 0;
        return [p, need ? d + (p.manual ? (d > 0 ? 1e5 : -1e5) : 0) : this.target(p)];
      }),
    );
    const due = (a: SimPlayer, b: SimPlayer) => ow.get(b)! - ow.get(a)!; // most due first
    for (let guard = 0; guard < 3 && off(on) > 0; guard++) {
      const inP = ps.filter(p => !on.includes(p) && wanted(p) && (this.target(p) > 0 || !need)).sort(due)[0];
      if (!inP || (need && ow.get(inP)! < -STYLE_PAST)) break;
      const outP = on
        .filter(p => !wanted(p))
        .sort(due)
        .pop();
      if (!outP) break;
      on = on.map(p => (p === outP ? inP : p));
    }
    return on;
  }

  plan: Partial<Record<Side, CoachPlan>> = {};
  mem: Record<Side, LiveMemory> = { home: { cp: -1, def: null }, away: { cp: -1, def: null } };
  // Tactics in force for a side right now: tonight's plan (what the GM has set himself is in it) and the staff's call for
  // this trip (coach.ts liveTactics).
  tac(k: Side): Tactics {
    const plan = this.plan[k];
    if (!plan) return {};
    const key = (this.home.poss + this.away.poss) * 16 + this.q,
      c = this.tacCache[k]; // one call per side per trip
    if (c && c.key === key) return c.t;
    const O = this[other(k)],
      ob = () => {
        const b = { tpm: 0, tpa: 0, rm: 0, ra: 0 };
        for (const id in O.box) {
          const l = O.box[id];
          b.tpm += l.tpm;
          b.tpa += l.tpa;
          b.rm += l.rm;
          b.ra += l.ra;
        }
        return b;
      };
    const m = this.mem[k],
      before = m.note;
    const t = liveTactics(
      plan,
      { q: this.q, t: this.t, lead: this[k].pts - O.pts, oppOn: this.on[other(k)] || [], oppBox: ob, ftPct: p => this.ftPct(p) },
      m,
      this.teams[k].coach ?? 0.65,
    );
    if (m.note && m.note !== before) this.notes[k].push(m.note + ' (' + (this.q <= 4 ? 'Q' + this.q : 'OT') + ')');
    this.tacCache[k] = { key, t };
    return t;
  }
  private gaveFoul: Side | null = null; // the team that has just fouled on purpose without a trip to the line (endgame)
  private tacCache: Partial<Record<Side, { key: number; t: Tactics }>> = {};
  notes: Record<Side, string[]> = { home: [], away: [] };

  step() {
    if (!this.opts.record || this.done) return this.trip();
    const q = this.q,
      t = this.t,
      hp = this.home.pts,
      ap = this.away.pts;
    this.trip();
    const elapsed = (quarter: number, clock: number) => (quarter <= 4 ? quarter * 720 - clock : 2880 + (quarter - 4) * 300 - clock);
    this.details.timeline.push([
      elapsed(q, t),
      elapsed(this.q, this.t),
      this.on.home.map(p => p.id),
      this.on.away.map(p => p.id),
      this.home.pts - hp,
      this.away.pts - ap,
    ]);
    if (this.q === q && !this.done) return;
    const fields = ['min', 'pts', 'fgm', 'fga', 'tpm', 'tpa', 'ftm', 'fta', 'orb', 'drb', 'ast', 'stl', 'blk', 'tov', 'pf', 'pm', 'gs'];
    const snapshot = (k: Side) => Object.entries(this[k].box).map(([id, b]) => [+id, ...fields.map(f => b[f])]);
    this.details.periods[q - 1] = { home: snapshot('home'), away: snapshot('away') };
  }
  private trip() {
    if (this.done) return;
    this.rotate('home');
    this.rotate('away');
    const n = this.norms,
      offK = this.pos,
      defK = other(offK),
      O = this[offK],
      D = this[defK];
    const onO = this.on[offK],
      onD = this.on[defK],
      tO = this.tac(offK),
      tD = this.tac(defK);
    const C = (p: SimPlayer) => this.cache.get(p)!;
    let worker: SimPlayer | null = null,
      workerCredit = 0,
      creatorWorker: SimPlayer | null = null,
      creatorCredit = 0;
    const pbp = !!this.opts.pbp || !!this.opts.record;
    const rebounder = this.orbOwner,
      recycled = this.afterOrb;
    const putback = recycled && rebounder != null && onO.includes(rebounder) && Math.random() < 0.55;
    this.orbOwner = null;
    const lineupO = this.lineup(offK),
      lineupD = this.lineup(defK);
    const kO = lineupO.key,
      kD = lineupD.key,
      stO = ((O.stO ||= {})[kO] ||= [0, 0, 0]),
      stD = ((D.stD ||= {})[kD] ||= [0, 0, 0]); // this trip's two lineups
    if (this.newPoss) {
      this.newPoss = false;
      onO.forEach(y => O.box[y.id].onPO++);
      onD.forEach(y => D.box[y.id].onPD++);
      stO[0]++;
      stD[0]++;
    } // a new trip: count it for everyone on the floor
    this.curSt = [stO, stD];
    this.afterOrb = false;

    // Clutch: last 5:00 of the 4th or OT within 6 points → the Four Factors tiebreaker.
    const clutch = this.q >= 4 && this.t < 300 && Math.abs(this.home.pts - this.away.pts) <= 6;
    const fo = this.teams[offK].ff,
      fd = this.teams[defK].ff;
    const cAdv = clutch && fo && fd ? cl((ffScore(fo) - ffScore(fd)) / 2, -2, 2) : 0;

    // Venue: away role players lose efficiency, ball security and defense; stars don't. Worth about 2.5
    // points a game to the home team, as in the NBA (home teams win about 55%).
    const awayOff = offK === 'away',
      awayDef = defK === 'away';
    const roadPen = (p: SimPlayer) =>
      awayOff && !p.villain && C(p).role && !C(p).star
        ? VENUE.k * (p.crowd ? 0.026 : 0.013) * cl(1 - ((p.poise ?? POISE_MID) - POISE_MID) / 60, 0.3, 1.6)
        : 0; // poise steadies him on the road
    const roadDef = awayDef ? VENUE.k * onD.filter(p => C(p).role && !C(p).star).length * 0.002 : 0;
    const condPen = (p: SimPlayer) => (p.dtd ? 0.03 : 0) + (p.conf == null ? 0 : cl((50 - p.conf) * 0.0004, -0.012, 0.012));

    const handleO = avg(onO, p => p.r.drb * 0.45 + p.r.pss * 0.45 + (p.r.acc ?? p.r.drb) * 0.1),
      pressD = avg(onD, p => C(p).defense.perim);
    // Intangibles: Feel on the floor finds better shots and fewer turnovers (and reads passing lanes
    // on defense); Poise keeps a team steady against pressure.
    const feelO = avg(onO, p => p.feel ?? FEEL_MID),
      feelD = avg(onD, p => p.feel ?? FEEL_MID),
      poiseO = avg(onO, p => p.poise ?? POISE_MID);
    const connectors = onO.reduce((a, p) => a + roleW(p, 'Connector'), 0),
      poa = onD.reduce((a, p) => a + C(p).defense.poa, 0);
    // Offensive IQ is decision-making (the read, the cut, when to pass, when to shoot); Defensive IQ is
    // positioning and rotations; quick hands (Steals) force turnovers. All relative to the league.
    const oiqO = avg(onO, p => p.r.oiq) - (n.oiq ?? 52),
      diqD = avg(onD, p => C(p).defense.position) - (n.diq ?? 52),
      handsD = avg(onD, p => stealSkill(p.r)) - (n.stl ?? 52);
    const gamB = onD.reduce((a, p) => a + gambleB(p.r), 0) - 5 * (n.gamB ?? 2),
      gamS = onD.reduce((a, p) => a + gambleS(p.r), 0) - 5 * (n.gamS ?? 2);
    const star = onO.reduce((a, b) => (C(b).use > C(a).use ? b : a));
    // Usage decides who ends the trip (the gatekeeper); ball-handling decides turnovers.
    // Selfish players take far more shots (big numbers), stop the ball for everyone else and
    // don't get back on defense: good stats, a worse team.
    // Tactics: every team's, from its GM and its coaching staff (null when neither team has any: tests, other leagues).
    const fx: TacFx | null = this.plan[offK] || this.plan[defK] ? tacticEffects(tO, tD, onO, onD, p => C(p).use, n.lean) : null;
    const fb = this.fastBreak;
    this.fastBreak = false;
    const cl2 = clutch ? this.clutchPick(onO, tO) : null;
    const useBase = (p: SimPlayer) =>
      (fx && fx.useExp !== 1 ? Math.pow(C(p).use, fx.useExp) : C(p).use) *
      (fx?.use.get(p) ?? 1) *
      (p.selfish ? 1.12 : p.padder ? 1.06 : 1) *
      /* a stat padder's appetite is also in his shot-volume tendency (tendencies.ts ego); 1.3 counted it twice (2026-10-18) */ (p.dtd
        ? 0.9
        : 1) *
      (clutch && tO.clutch === 'Isolate the star' && p === star ? 2.5 : 1) *
      (cl2 && cl2.includes(p) ? 2.2 : 1);
    // Ordinary players keep a 33% on-floor selection-share guard. Elite scorers
    // with creation skill can reach 38%; their actual weights still come from
    // their tendencies, teammates and tactics. Extreme roster gaps keep their
    // existing 50% headroom, and clutch possessions can exceed this guard.
    // This share is not displayed USG%: turnover and foul credit have their own weights.
    // Moods: a heat-check player who's hit two straight wants the ball and pulls up from deep; a
    // volatile one who's missed three straight (or just missed with his team down 18+) forces bad shots.
    const trail = O.pts - D.pts <= -18,
      mood = (p: SimPlayer) => {
        const k = this.streak.get(p.id) || 0;
        return clutch ? '' : p.heat && k >= 2 ? 'heat' : p.volatile && (k <= -3 || (trail && k < 0)) ? 'tilt' : '';
      };
    const useMood = (p: SimPlayer) => {
      const m = mood(p);
      return (
        (C(p).calm?.use ?? 1) *
        (m === 'heat' ? 1.45 : m === 'tilt' ? 1.3 : 1) *
        (awayOff && p.villain ? 1.08 : 1) *
        (clutch && p.fearless ? 1.6 : 1)
      );
    };
    const uw = onO.map(p => useBase(p) * useMood(p)),
      others = (i: number) => onO.filter((_, j) => j !== i).reduce((a, p) => a + p.ovr, 0) / Math.max(1, onO.length - 1);
    // A star far better than everyone around him has to take over (2026-10-30: the best player, not the busiest
    // shooter). How he takes over is his style: a scorer shoots more, a pass-first star (ball dominance well above his
    // usage: tendencies.ts sf) runs more of the offense and sets more of it up; a player with little part in the
    // offense (inv) hardly takes over at all.
    const bi = onO.reduce((a, p, i) => (p.ovr > onO[a].ovr ? i : a), 0),
      bp = onO[bi],
      tk = (Math.max(0, bp.ovr - others(bi) - 25) / 20) * (bp.tend?.inv ?? 1),
      sfB = bp.tend?.sf ?? 1;
    uw[bi] *= 1 + tk * sfB;
    const tkPass = 1 + 2 * tk * (1 - sfB);
    // The usage ceiling holds whoever ends up with the biggest share.
    const ui = uw.indexOf(Math.max(...uw)),
      gapO = onO[ui].ovr - others(ui),
      USG_CAP = 0.33 + Math.max(0.17 * cl((gapO - 28) / 27, 0, 1), C(onO[ui]).usageHeadroom),
      ut2 = uw.reduce((a, b) => a + b, 0);
    const uF = !clutch && uw[ui] / ut2 > USG_CAP ? ((USG_CAP / (1 - USG_CAP)) * (ut2 - uw[ui])) / uw[ui] : 1;
    const use = (p: SimPlayer) => {
      const i = onO.indexOf(p);
      return i < 0 ? useBase(p) * useMood(p) : uw[i] * (i === ui ? uF : 1);
    };
    // Matchups follow the defenders' workload (hiding a creator, matchups above) in steps of .1 of execution loss.
    const mk = kO + '|' + kD + '|' + onD.map(p => Math.floor(C(p).defense.loss * 10)).join(''),
      M =
        this.mCache.get(mk) ||
        this.mCache
          .set(
            mk,
            matchups(
              onO,
              onD,
              p => C(p).use,
              p => C(p).defense,
              this.moved
                ? p => {
                    if (p.moved == null) return p.r.hgt;
                    const L = onO.includes(p) ? lineupO : lineupD;
                    return JOB_HGT[L.jobs.at[L.players.indexOf(p)]];
                  }
                : undefined,
            ),
          )
          .get(mk)!,
      manOf = (p: SimPlayer) => M.get(p) || onD[0];
    // Somebody bringing the ball up who can't: more turnovers, his own.
    const jobO = lineupO.jobs,
      jobD = lineupD.jobs,
      jobTov = JOB.tov * jobO.oSum;
    const pTov =
      (1 + 0.02 * onO.filter(p => p.flashy).length) *
        (1 + 0.3 * (avg(onO, p => this.tired(p)) - TIRED0)) *
        RATE.tov *
        (n.tovM ?? 1) *
        Math.exp(
          -(handleO - n.handle) / TOV_K.handle +
            (pressD - n.perimD) / TOV_K.press -
            (feelO - FEEL_MID) / TOV_K.feelO +
            (feelD - FEEL_MID) / TOV_K.feelD,
        ) *
        (1 - 0.015 * connectors) *
        (1 + 0.025 * poa) *
        (1 - 0.08 * cAdv) *
        Math.exp(-oiqO / TOV_K.oiq + handsD / TOV_K.hands) +
      jobTov +
      (fx ? fx.tov * (fx.tov > 0 ? cl(1 - (poiseO - POISE_MID) / 100, 0.5, 1.5) : 1) : 0) -
      (fb ? 0.03 : 0);
    const drawO =
      onO.reduce((a, p) => a + foulDrawWeight(p, use(p)), 0) /
      Math.max(
        1e-6,
        onO.reduce((a, p) => a + use(p), 0),
      );
    // Foul drawing must create trips as well as decide who takes them. Previously
    // an elite attacker could only take his teammates' fixed free-throw allowance.
    const drawTrips = cl(Math.pow(drawO / (n.draw ?? 120), 0.4), 0.7, 1.5);
    const pTrip = RATE.foulTrip * drawTrips * (1 + 0.1 * cAdv) * (fx ? fx.trip : 1) * (n.ftM ?? 1);
    const pNsf = putback ? 0 : RATE.nonShoot * (fx ? fx.nsf : 1);
    // Hack-a-Shaq: in the penalty, foul their worst free-throw shooter away from the ball (not in
    // the last two minutes of a quarter, when that earns a free throw and the ball).
    const hackT =
      tD.foul === 'Hack-a-Shaq' && !putback && this.bonus(D) && this.t > 120
        ? onO.reduce((a: SimPlayer | null, p) => (this.ftPct(p) < 0.62 && (!a || this.ftPct(p) < this.ftPct(a)) ? p : a), null)
        : null;
    // Who coughs it up: whoever has the ball, so usage first. Creators handle it most and throw the
    // riskiest passes (star playmakers lead the NBA in turnovers: about 4 a game); a good handle
    // only trims that a little.
    const handler =
      jobTov > 0 && Math.random() * pTov < jobTov ? wpick(onO, p => jobO.o[onO.indexOf(p)]) : wpick(onO, p => turnoverWeight(p, use(p)));
    const r = Math.random();
    const kind0 = hackT && Math.random() < 0.5 ? 'hack' : possessionKind(r, pNsf, pTov, pTrip, roadPen(handler));
    // Defensive three seconds: bigs who don't read the play camp in the lane (about 0.4 a game).
    const p3 = putback ? 0 : 0.0011 * onD.reduce((a, p) => a + (p.grp === 'B' ? Math.exp((52 - p.r.diq) / 12) : 0), 0);
    const kind1 = kind0 === 'fga' && Math.random() < p3 ? 'd3' : kind0;
    // The end of a close game (the 4th or overtime): the score and the clock decide what each side does.
    const eg = this.endgame(O, D, onO, onD, offK, defK, putback);
    const kind = eg.foul
      ? kind1 === 'tov' && Math.random() < 0.6 // the press gets the ball before it has to foul
        ? 'tov'
        : 'ifoul'
      : eg.last
        ? eg.hold
          ? 'hold'
          : 'fga'
        : eg.hold && (kind1 !== 'tov' || Math.random() < 0.75) // a few seconds of dribbling: far fewer turnovers than a whole trip
          ? 'hold'
          : kind1;

    // Clock: a whistle, a quick putback, or a normal trip at the offense's pace.
    const ahead = O.pts - D.pts,
      paceF =
        (fx ? fx.dt : 1) *
        Math.pow(this.teams[offK].tempo ?? 1, 0.7) *
        Math.pow(this.teams[defK].tempo ?? 1, 0.3) *
        (this.q >= 4 && this.t <= PROTECT.time && ahead >= -3 && ahead <= 11 ? PROTECT.slow : 1);
    const t0 = this.t,
      dt = Math.min(
        this.t,
        eg.dt != null && kind !== 'nsf' && kind !== 'd3'
          ? eg.dt
          : (kind === 'nsf' || kind === 'd3') && this.q >= 4 && this.t <= 24
            ? 0.4 + Math.random() * 1.6
            : kind === 'nsf' || kind === 'hack' || kind === 'd3'
              ? 2 + Math.random() * 4
              : recycled
                ? 3 + Math.random() * 6
                : fb
                  ? 3 + Math.random() * 5
                  : Math.min(SHOT_CLOCK, (7 + Math.random() * 12.6) * paceF * RATE.dt * (n.paceM ?? 1)),
      );
    onO.forEach(p => (O.box[p.id].min += dt / 60));
    onD.forEach(p => (D.box[p.id].min += dt / 60));
    this.drain(dt);
    this.t -= dt;
    const qi = this.q - 1; // the four quarters, then one for each overtime
    const addQ = (S: SideState, x: number) => {
      while (S.qs.length <= qi) S.qs.push(0);
      S.qs[qi] += x;
    };
    const time = pbp ? qName(this.q) + ' ' + fmtClock(this.t) : '';
    const ev: Ev = (ids, text, sub, scoring) => {
      if (pbp)
        this.pbp.unshift({
          q: this.q,
          side: ids?.length ? (this.away.box[ids[0]] ? 'away' : 'home') : offK,
          time,
          text: text(),
          sub: sub ? sub() : '',
          score: scoring ? this.away.pts + '–' + this.home.pts : '',
          ids,
        });
    };
    const score = (p: SimPlayer, x: number) => {
      O.pts += x;
      addQ(O, x);
      O.box[p.id].pts += x;
      stO[1] += x;
      stD[1] += x;
      onO.forEach(y => {
        O.box[y.id].pm += x;
        O.box[y.id].onF += x;
      });
      onD.forEach(y => {
        D.box[y.id].pm -= x;
        D.box[y.id].onA += x;
      });
    };
    const foul = (on?: SimPlayer, onPurpose = false) => {
      const mm = on ? manOf(on) : null,
        f = wpick(onD, p => foulWeight(p) * (p === mm ? 3 : 1) * this.careful(D.box[p.id].pf, onPurpose));
      D.box[f.id].pf++;
      D.fouls++;
      if (this.t <= 120) D.late++;
      return f;
    }; // a shooting foul: most often his own man

    let keep = false;
    if (kind === 'ifoul' && eg.foul) {
      // A foul on purpose: the trailing team stops the clock, or the team up 3 fouls before a three can go up.
      const f = foul(undefined, true),
        tg = eg.foul;
      if (this.bonus(D)) keep = this.freeThrows(O, D, onO, onD, tg, 2, score, ev, f, eg.up3 ? 'up3' : 'int', cAdv);
      else {
        ev(
          [f.id, tg.id],
          () => f.name + ' fouls ' + tg.name + (eg.up3 ? ' before he can shoot (up 3)' : ' on purpose'),
          () => 'A foul to give: side out',
        );
        keep = true;
        if (!eg.up3) this.gaveFoul = defK;
      }
    } else if (kind === 'hold') {
      // Ahead with the shot clock off: dribble out the clock.
      const h = onO.reduce((a, p) => (p.r.drb + p.r.pss > a.r.drb + a.r.pss ? p : a));
      ev([h.id], () =>
        eg.last ? 'Time runs out' : this.t <= 0 ? h.name + ' dribbles out the clock' : 'No foul: ' + h.name + ' runs the clock',
      );
      keep = this.t > 0; // still his team's ball (until 2026-12-25 the other team got it)
    } else if (kind === 'hack' && hackT) {
      const f = foul(undefined, true);
      keep = this.freeThrows(O, D, onO, onD, hackT, 2, score, ev, f, 'hack', cAdv);
    } else if (kind === 'd3') {
      const v = onD.filter(p => p.grp === 'B').reduce((a: SimPlayer | null, p) => (!a || p.r.diq < a.r.diq ? p : a), null) || onD[0];
      keep = this.freeThrows(
        O,
        D,
        onO,
        onD,
        onO.reduce((a, p) => (p.r.ft > a.r.ft ? p : a)),
        1,
        score,
        ev,
        v,
        'tech',
        cAdv,
      );
    } else if (kind === 'nsf') {
      // Non-shooting foul: a side-out, or two free throws once the defense is in the bonus.
      const f = foul();
      if (this.bonus(D))
        keep = this.freeThrows(
          O,
          D,
          onO,
          onD,
          wpick(onO, p => use(p)),
          2,
          score,
          ev,
          f,
          'bonus',
          cAdv,
        );
      else {
        ev(
          [f.id],
          () => 'Foul on ' + f.name,
          () => 'Side out',
        );
        keep = true;
      }
    } else if (kind === 'tov') {
      if (!fb && !putback) {
        worker = handler;
        workerCredit = 0.7;
      }
      O.box[handler.id].tov++;
      const x = Math.random();
      const stealShare = cl(RATE.stealShare * Math.exp(handsD / 160), 0.35, 0.8);
      if (x < stealShare) {
        const s2 = wpick(
          onD,
          p =>
            Math.pow(Math.max(STEAL_CREDIT.floor, stealSkill(p.r) + ((p.feel ?? FEEL_MID) - FEEL_MID) * 0.4), STEAL_CREDIT.exp) *
            roleK(p, 'Point-of-attack defender', STEAL_CREDIT.poa) *
            (p === manOf(handler) ? STEAL_CREDIT.man : 1),
        );
        D.box[s2.id].stl++;
        ev(
          [s2.id, handler.id],
          () => s2.name + ' steals the ball from ' + handler.name,
          () => '(' + D.box[s2.id].stl + ' STL)',
        );
      } else if (x < stealShare + RATE.offFoul) {
        O.box[handler.id].pf++;
        ev(
          [handler.id],
          () => 'Offensive foul on ' + handler.name,
          () => '(' + O.box[handler.id].tov + ' TOV)',
        );
      } else
        ev(
          [handler.id],
          () => handler.name + ' turns the ball over',
          () => '(' + O.box[handler.id].tov + ' TOV)',
        );
    } else {
      // Shooting fouls and ordinary releases share the same actual shot context.
      const shootingFoul = kind === 'trip';
      // Field goal attempt: usage picks the shooter, his profile picks the tier.
      const sh =
        putback && rebounder && !eg.need3
          ? rebounder
          : wpick(
              onO,
              p =>
                (shootingFoul ? foulDrawWeight(p, use(p)) : use(p)) *
                Math.exp((pressD - C(manOf(p)).defense.perim + (n.guard?.[p.grp ?? 'W']?.off ?? 0)) / HUNT_K) *
                (eg.need3 ? Math.exp((p.r.tp - 50) / 14) : 1),
            ); // needing a three, it goes to a shooter
      const prof1 = this.profile(sh, tO, fx, fb),
        calm = C(sh).calm,
        prof0 = calm ? { rim: prof1.rim * calm.rim, mid: prof1.mid * calm.mid, c3: prof1.c3 * calm.c3, atb: prof1.atb * calm.atb } : prof1,
        md = mood(sh);
      // A heat check is a deep pull-up; a frustrated shot is a contested jumper, rarely a drive.
      const prof =
        md === 'heat'
          ? { ...prof0, atb: prof0.atb * 2, c3: prof0.c3 * 0.6 }
          : md === 'tilt'
            ? { ...prof0, mid: prof0.mid * 1.5, atb: prof0.atb * 1.4, rim: prof0.rim * 0.6 }
            : prof0;
      // A high-usage player can't live on spot-up threes: the defense keys on him and his shots come off
      // the dribble, at the rim and from mid-range too. The more of the offense he carries, the more a
      // three-heavy mix (over 48% threes) bends back: 20+ shots a night at 75% threes becomes about 55%.
      // Reuse these totals below instead of repeating lineup usage reductions.
      let totalUse = 0,
        totalThreat = 0;
      for (let i = 0; i < onO.length; i++) {
        const weight = uw[i] * (i === ui ? uF : 1);
        totalUse += weight;
        totalThreat += weight * lineupO.caches[i].scoringThreat;
      }
      const shUse = use(sh);
      const shS = shUse / totalUse,
        s3 = prof.c3 + prof.atb,
        sAll = s3 + prof.rim + prof.mid,
        f3 = sAll > 0 ? s3 / sAll : 0,
        hi3 = cl((shS - 0.17) / 0.15, 0, 1);
      const n3 = f3 > 0.48 && hi3 > 0 ? f3 - (f3 - 0.48) * 0.8 * hi3 : f3,
        k3 = f3 > 0 ? n3 / f3 : 1,
        kO = f3 < 1 ? (1 - n3) / (1 - f3) : 1;
      // Late: needing a three he shoots one, unless he loses track of the score (a low Offensive IQ); needing two he attacks.
      const egZ = eg.need3 ? (Math.random() < this.brainfart(sh.r.oiq) * 1.5 ? 'two' : 'three') : eg.go2 ? 'two' : null;
      const zw = Object.fromEntries(
        ZONES.map(k => [
          k,
          prof[k] * (n.zoneM?.[k] ?? 1) * (k === 'c3' || k === 'atb' ? k3 * (egZ === 'two' ? 0.08 : 1) : kO * (egZ === 'three' ? 0 : 1)),
        ]),
      ) as Record<Zone, number>;
      const teammates = onO.filter(p => p !== sh);
      const bigs = onD
        .slice()
        .sort((a, b) => b.r.hgt - a.r.hgt)
        .slice(0, 2);
      const intD = avg(bigs, p => C(p).defense.interior);
      const rimShare =
        zw.rim /
        Math.max(
          1e-6,
          ZONES.reduce((sum, zone) => sum + zw[zone], 0),
        );
      // Shot volume still follows raw usage. Rim help also follows the share of
      // expected scoring: a dangerous finisher cannot keep getting role-player space.
      const rimAttention = Math.max(shS, (shUse * C(sh).scoringThreat) / totalThreat);
      const ownCreation = 0.45 * sh.r.drb + 0.35 * (sh.r.acc ?? sh.r.spd) + 0.2 * sh.r.oiq;
      const marker = manOf(sh),
        usualMan = n.guard?.[sh.grp ?? 'W'],
        // His man on the ball. Big men's Perimeter Defense is usually lower than their Defensive IQ and guards' about the same:
        // what's usual at the position is taken out, so each position creates against its own defenders as it did before.
        onBall = C(marker).defense.perim - (usualMan?.off ?? 0);
      const spacing = avg(teammates, p => p.r.tp) - 55;
      const action: ShotAction = putback
        ? 'putback'
        : fb
          ? 'transition'
          : egZ === 'three'
            ? 'perimeter'
            : wpick<ShotAction>(['drive', 'cut', 'roll', 'post', 'perimeter'], play => {
                if (play === 'drive') return rimShare * (sh.grp === 'B' ? 0.45 * bigDriveK(sh.r) : 1.2);
                if (play === 'cut') return rimShare * 0.45 * (tO.off === 'Ball movement' ? 1.5 : 1);
                if (play === 'roll') return rimShare * (sh.grp === 'B' ? 0.95 : 0.2) * (tO.off === 'Pick and roll' ? 1.8 : 1);
                if (play === 'post') return rimShare * (sh.grp === 'B' ? 0.85 * bigPostK(sh.r) : 0.15) * (tO.off === 'Inside' ? 1.8 : 1);
                return 1 - rimShare;
              });
      const assistedAction = action === 'cut' || action === 'roll';
      const creator = assistedAction
        ? wpick(teammates, p => Math.pow(Math.max(PASS_FLOOR, passQ(p)), 2.4) * (p.tend?.pass ?? 1) * (p.tend?.own ?? 1))
        : teammates.reduce((best, player) => (passQ(player) > passQ(best) ? player : best));
      const vision = passQ(creator) - (n.passQ ?? 60);
      const creation = assistedAction
        ? 0.75 * vision + 0.25 * (sh.r.acc - 55)
        : action === 'post'
          ? 0.45 * (sh.r.ins - C(marker).defense.post) + 0.35 * (sh.r.stre - marker.r.stre) + 0.2 * vision
          : CREATE.own * (ownCreation - onBall) + 0.4 * vision;
      const helper = bigs.find(p => p !== marker);
      const helpPressure = CREATE.help * (intD - n.interiorD) - 150 * (fx?.pct.rim ?? 0);
      const rotation = helper
        ? cl(0.53 + 0.011 * helpPressure - 0.012 * spacing + 0.42 * Math.max(0, rimShare - 0.32) - (fb ? 0.3 : 0), 0.07, 0.93)
        : 0;
      const helpRead = Math.random();
      const help: HelpPosition = helpRead < rotation * 0.52 ? 'at-rim' : helpRead < rotation ? 'in-lane' : 'stays-home';
      const opening = rimOpening(
        creation,
        helpPressure + (help === 'at-rim' ? 9 : help === 'in-lane' ? 1 : -5),
        spacing,
        rimAttention,
        rimShare,
        fb,
        putback,
      );
      if (!putback && !fb && egZ !== 'three') {
        // How this defense compares with what he usually meets: his man on the outside, the two tallest inside.
        const front = C(marker).defense.perim - (usualMan?.out ?? n.perimD),
          inside = intD - (n.inside ?? n.interiorD),
          creates = action === 'drive' || action === 'perimeter',
          look = usualOpening(opening, creates ? CREATE.own * front : 0, CREATE.help * inside);
        const denied = zw.rim * rimDenial(look, rimAttention, rimShare) * (assistedAction ? RIM_RUN.deny : 1); // a denied roll or cut: the pass mostly doesn't come
        zw.rim -= denied;
        const kickOut = (0.35 * (zw.atb + zw.c3)) / Math.max(1e-6, zw.atb + zw.c3 + zw.mid);
        zw.mid += denied * (1 - kickOut);
        zw.atb += denied * kickOut;
        // What this defense takes away at the rim (finishing.ts RIM_GUARD).
        const others = zw.mid + zw.c3 + zw.atb;
        if (others > 1e-6) {
          const away = zw.rim * (1 - rimKept(sh.grp !== 'B' || action === 'drive' ? front : 0, inside, diqD - (n.help ?? 0))),
            more = 1 + away / others;
          zw.rim -= away;
          zw.mid *= more;
          zw.c3 *= more;
          zw.atb *= more;
        }
      }
      if (!putback) {
        // Reserve transition/contact exposure and each player's share of team putbacks, rather than
        // taking the same rim preference away from a guard and a glass-crashing big.
        const boardWeight = (p: SimPlayer) =>
          Math.pow(Math.max(REB_FLOOR, rebSkill(p.r)), REB_EXP) * (REB_OFF[p.grp] ?? 1) * (p.tend?.orb ?? 1);
        const boardTotal = onO.reduce((a, p) => a + boardWeight(p), 0);
        const pbShare = cl(0.02 + (0.055 * boardWeight(sh)) / Math.max(1, boardTotal) / Math.max(0.03, shS), 0, 0.45);
        const targetRim =
          zw.rim /
          Math.max(
            1e-6,
            ZONES.reduce((a, z) => a + zw[z], 0),
          );
        if (targetRim > 0) zw.rim *= cl((targetRim - pbShare) / Math.max(1e-6, targetRim * (1 - pbShare)), 0.15, 1);
      }
      if (shootingFoul) {
        zw.rim *= 1.8;
        zw.mid *= 0.9;
        zw.c3 *= 0.18;
        zw.atb *= 0.3;
      }
      if (putback && sh === rebounder && !eg.need3) {
        zw.rim *= 12;
        zw.mid *= 0.5;
        zw.c3 = 0;
        zw.atb = 0;
      }
      const z = wpick(ZONES, k => zw[k]);
      const lateK: Late | null = t0 < 1 ? 'heave' : t0 <= 2.5 ? (putback ? 'tip' : 'short') : putback ? null : (eg.shot ?? null),
        rush = lateK ? -LATE[lateK][z === 'rim' || z === 'mid' ? 0 : 1] : 0; // against the clock (LATE)
      const paint = z === 'mid' && Math.random() < (sh.tend?.pf ?? PAINT_SHARE),
        cs = C(sh).skill; // a mid-tier shot in the paint (non-RA) or from mid-range
      const close = z === 'rim' || paint;
      const closeRead = close ? Math.random() : 0;
      const clearGather = z === 'rim' && closeRead < opening;
      const contest: ShotContest = close
        ? closeRead < opening
          ? 'open'
          : help === 'at-rim' || closeRead > opening + 0.24
            ? 'contested'
            : 'pressured'
        : rush > 0 || onBall - ownCreation > 12
          ? 'contested'
          : onBall < ownCreation - 8
            ? 'open'
            : 'pressured';
      const mix = close
        ? finishMix(sh, paint ? 'paint' : 'rim', {
            transition: fb,
            putback: putback && sh === rebounder,
            opening: z === 'rim' ? dunkOpening(contest, sh.r) : 0,
            post: action === 'post',
          })
        : null;
      const finish: FinishType | null = mix ? wpick(Object.keys(mix) as FinishType[], type => mix[type]) : null;
      const sk = finish ? finishSkill(sh.r, finish) : cs[z],
        subD = z === 'mid' && !paint ? (-PAINT_D * PAINT_SHARE) / (1 - PAINT_SHARE) : 0;
      const shotBase = finish
        ? finishingPct(sh, finish, n.finish) + CAL[z]
        : BASE.zone[z].pct + subD + CAL[z] + curve(CURVE_OF[z], sk) + n.offset[z];
      // A jump shot (mid-range or a three): how he creates it. A heat check comes off the dribble.
      const jz: JumpZone | null = z === 'rim' || paint ? null : (z as JumpZone),
        cm = jz ? (n.cre?.[jz] ?? DEFAULT_CRE[jz]) : null;
      const cre: Cre | null = jz
        ? (() => {
            const m = creMix(sh.tend?.cre, jz);
            return wpick(CRES, k => m[k] * (md === 'heat' && k === 'cns' ? 0.2 : 1));
          })()
        : null;
      const creD = cre && cm ? creAdj(sh.r, cre) - cm.pct : 0;
      const lab = () =>
        finish
          ? finishLabel(finish)
          : cre && cre !== 'cns'
            ? CRE_LABEL[cre] + (z === 'mid' ? (cre === 'fade' ? '' : ' jumper') : z === 'c3' ? ' corner three' : ' three')
            : LABEL[z];
      const rimPro = onD.reduce((a, p) => Math.max(a, C(p).defense.rim), 0);
      // Rotations (the whole lineup's Defensive IQ) make shots harder, above all near the basket; gamblers leave easier ones.
      const small = z === 'rim' ? cl(1 + (55 - sh.r.hgt) / 100, 0.75, 1.3) : 1; // good rim protection bothers a small finisher more than a big one, who shoots over it
      const blkTop = close
        ? (() => {
            const b = onD.map(p => C(p).defense.contest).sort((a, b) => b - a);
            return (b[0] + (b[1] ?? b[0])) / 2;
          })()
        : 0;
      const man = manOf(sh),
        pD = (1 - MATCH_W) * pressD + MATCH_W * C(man).defense.perim,
        intM = sh.grp === 'B' ? (1 - MATCH_W) * intD + MATCH_W * C(man).defense.interior : intD,
        stay = sh.grp === 'B' ? 0 : MATCH_RIM * (C(man).defense.perim - pressD);
      const interiorWeight =
        z === 'rim'
          ? 1
          : paint
            ? finish === 'hook' || finish === 'layup' || finish === 'tip'
              ? 0.8
              : finish === 'floater'
                ? 0.45
                : 0.2
            : 0;
      const interiorContest =
        small * (0.0021 * (intM - n.interiorD) + 0.007 * rimPro + BLK_RIM * (blkTop - (n.blkL ?? n.blk ?? 58))) + stay - GAMBLE.rim * gamB;
      const perimeterContest =
        z === 'mid' ? DEF_OUT.mid * (pD - n.perimD) - GAMBLE.mid * gamS : DEF_OUT.three * (pD - n.perimD) - GAMBLE.three * gamS;
      const contestExposure = close ? closeContestExposure(contest, paint) : 1;
      const closeDef = close ? closeDefenseAdjustment(interiorWeight * interiorContest, contest, paint) : 0;
      const defAdj = closeDef + (1 - interiorWeight) * perimeterContest + (close ? DEF_IQ.close : z === 'mid' ? DEF_IQ.mid : 0) * diqD;
      // Tactics: the scheme's effect on this shot, the player's own adjustment (a box-and-one chaser,
      // an isolation star), and a cost for shots forced beyond his natural mix; a run-out is easier.
      const natural = C(sh).prof[z],
        forced = fx && natural > 0 ? Math.log(Math.max(0.2, prof[z] / natural)) : 0; // a shot he never takes (share 0) has no natural mix to compare with
      const tacD = fx
        ? fx.pct[z] +
          (fx.pctP.get(sh) ?? 0) -
          (forced > 0
            ? forced * (0.07 + 0.0025 * Math.max(0, (finish ? (n.finish?.skill[finish] ?? 55) : n.skill[z]) - sk))
            : 0.02 * forced)
        : 0; // a poor shooter forced into shots suffers most
      const fbD = fb && z === 'rim' ? 0.06 : 0;
      // Usage vs efficiency: the more of the offense runs through him, the more the defense keys on
      // him, so a heavy-usage star's shots get a little harder (the NBA's well-known trade-off).
      // A smart player keyed on by the defense makes the read and gets a better shot; an alpha (or a hot
      // hand) chucks it over the double team anyway.
      const normalShare = shS,
        // Attention follows both ordinary attempts and attacks earning trips.
        // Use expected opportunities, rather than hot scoring or FT accuracy.
        foulShare = foulDrawWeight(sh, shUse) / Math.max(1e-6, drawO * totalUse),
        tripShare = cl(pTrip, 0, 1),
        shShare = scoringAttentionShare(normalShare, foulShare, tripShare),
        oiqSh = sh.r.oiq - (n.oiq ?? 52);
      const usgPen =
        shShare > USG_KNEE ? (shShare - USG_KNEE) * USG_K * (sh.alpha || md === 'heat' ? 1.1 : cl(1 - oiqSh / 100, 0.6, 1.3)) : 0;
      const readD = oiqSh >= 0 ? 0.00015 * oiqSh : 0.00025 * oiqSh; // reading the defense on the shot he took (2026-11-27: halved; which shots he takes is now his shot sense, tendencies.ts)
      const moodD = (md === 'heat' ? -0.02 : md === 'tilt' ? -0.04 : 0) + (calm?.fg ?? 0);
      const hotD = sh.hot ? sh.hot * (z === 'rim' ? 0.025 : 0.09) : 0; // a streaky shooter's hot or cold stretch
      const lineQ =
          onO.reduce((a, p) => a + C(p).q * C(p).use, 0) /
          Math.max(
            1e-6,
            onO.reduce((a, p) => a + C(p).use, 0),
          ),
        leadD =
          -LEAD_K * cl(O.pts - D.pts, -30, 30) - (this.q >= 4 && t0 <= PROTECT.time ? PROTECT.shot * Math.tanh((O.pts - D.pts) / 5) : 0);
      // At the rim, a guard or wing who can't shoot (his best of 3PT and mid-range under 55) finds the paint packed:
      // the defense sags off him (up to −6% at the worst); shooters around him open the lane a little (and vice versa).
      // The pass (2026-11-01): who would set this shot up is chosen before it goes up, and a better passer makes it a
      // better shot: SETUP_K per point of his vision over the league's typical setter (n.passQ), times how likely this
      // kind of shot is to come off a pass (a catch-and-shoot three almost always; a stepback hardly ever). If it goes
      // in on an assisted look, he gets the assist. Before this, passing only decided who was credited.
      const aRate =
        RATE.astF *
          BASE.zone[z].ast *
          ZONE_AST[z] *
          Math.exp(
            (avg(
              onO.filter(p => p !== sh),
              p => Math.max(p.r.pss, (p.r.pss + p.r.drb) / 2),
            ) -
              n.pss) /
              60,
          ) *
          (fx ? fx.ast : 1) *
          Math.exp((feelO - FEEL_MID) / 120) *
          Math.exp(
            (avg(
              onO.filter(p => p !== sh),
              p => p.r.oiq,
            ) -
              (n.oiq ?? 52)) /
              110,
          ) +
        0.02 * connectors;
      const stopper = onO.some(p => p.selfish && p !== sh) ? STOPPER.near : 1,
        iso = sh.selfish ? STOPPER.own : 1; // a selfish player stops the ball: less sharing around him, and he makes his own shots off the dribble
      const aChance = putback ? 0 : cl(aRate * (cre && cm ? CRE_AST[cre] / cm.ast : 1) * stopper * iso * (n.stop ?? 1), 0.05, 0.97); // a self-creator's makes come off his own dribble
      // A soft ceiling on one passer's share (2026-11-01): past PASS_KNEE of his teammates' assisted baskets, his share
      // grows only PASS_SLOPE as fast, so even an elite pass-first guard tops out near the NBA's best (about 50% AST%).
      // Vision (Feel) and decision-making (Offensive IQ) sharpen his passing a little; the best passer gets about 40% of
      // his team's assists while he's on the floor, like an NBA lead guard (Chris Paul's rookie AST% was 36.7).
      const cands = onO.filter(p => p.id !== sh.id),
        ws = cands.map(p => passPull(p) * (p === bp ? tkPass : 1) * (p.selfish ? 0.85 : 1) * (p.flashy ? FLASHY.pass : 1)),
        wt = ws.reduce((x, y) => x + y, 0),
        wi = ws.indexOf(Math.max(...ws)),
        top = wt > 0 ? ws[wi] / wt : 0;
      if (top > PASS_KNEE) {
        const sh2 = PASS_KNEE + (top - PASS_KNEE) * PASS_SLOPE;
        ws[wi] = (sh2 * (wt - ws[wi])) / (1 - sh2);
      }
      const setter = putback || !cands.length ? null : assistedAction ? creator : wpick(cands, p => ws[cands.indexOf(p)]),
        setupD = setter && !assistedAction ? SETUP_K * aChance * (passQ(setter) - (n.passQ ?? 60)) : 0; // a cut or roll's passer already made the opening (creation): his vision counts once
      const setup = setter && Math.random() < aChance ? setter : null;
      // Credit the action before its outcome, so missed shots, missed shooting
      // fouls and passes into misses count too. Catch finishes cost much less
      // than self-creation; assists themselves and points scored never enter it.
      // Transition, putbacks, heaves and intentional fouls are not creation load.
      if (!fb && !putback && rush === 0) {
        const assistedFinish = close && assistedAction;
        worker = sh;
        workerCredit = cre === 'cns' ? 0.25 : assistedFinish ? 0.35 : 1;
        creatorWorker = setter;
        creatorCredit = assistedFinish ? 1 : 0.8 * aChance;
      }
      let pct =
        this.touch[offK] +
        setupD +
        creD +
        hotD +
        readD +
        moodD +
        leadD +
        shotBase +
        (n.adj?.[z] ?? 0) -
        rush -
        0.055 * (this.tired(sh) - TIRED0) * (z === 'rim' ? 0.8 : 1.15) +
        0.025 * (avg(onD, p => this.tired(p)) - TIRED0) -
        LINEUP.reg * lineQ +
        LINEUP.back -
        defAdj +
        CRE_K * (lineupCre(onO.map(p => C(p).cre)) - (n.creL ?? 62)) +
        tacD +
        fbD -
        usgPen +
        0.00012 * (feelO - FEEL_MID) -
        0.0001 * (feelD - FEEL_MID) +
        (clutch ? 0.0005 * ((sh.fearless ? Math.max(80, sh.poise ?? POISE_MID) : (sh.poise ?? POISE_MID)) - POISE_MID) : 0) +
        (awayOff && sh.villain ? 0.02 : 0) +
        roadDef +
        0.012 * cAdv +
        (clutch && sh.clutch ? 0.03 : 0) -
        roadPen(sh) -
        condPen(sh) +
        (z === 'rim'
          ? RIM_SIZE * (sh.r.hgt - (n.rimHgt ?? 55)) -
            RIM_FOCUS.pct * rimFocus(Math.max(shShare, rimAttention), rimShare) -
            (sh.grp !== 'B' && !putback ? 0.15 * cl((55 - Math.max(sh.r.tp, sh.r.fg)) / 100, 0, 0.4) : 0) +
            (putback || fb ? 0 : MID_THREAT.rim * (sh.r.fg - (n.rimFg ?? 52))) +
            0.0006 *
              (avg(
                onO.filter(p => p !== sh),
                p => p.r.tp,
              ) -
                50)
          : 0) -
        (sh.protect && z !== 'rim' ? 0.02 : 0) -
        (onO.some(p => p.selfish && p !== sh) ? 0.015 : 0) +
        (onD.some(p => p.selfish) ? 0.012 : 0) +
        ((this.teams[offK].chem ?? 50) - 50) * 0.00015 +
        (this.teams[offK].stO ?? 0) -
        (this.teams[defK].stD ?? 0) -
        JOB.shot * jobO.oSum +
        (jobD.dSum ? JOB.def * ((1 - JOB.own) * jobD.dSum + JOB.own * 5 * jobD.d[onD.indexOf(man)]) : 0);

      if (finish === 'dunk') {
        const positive =
          Math.max(0, CAL[z]) +
          Math.max(0, n.adj?.[z] ?? 0) +
          Math.max(0, -closeDef) +
          fbD +
          Math.max(0, RIM_SIZE * (sh.r.hgt - (n.rimHgt ?? 55)));
        pct += dunkContextBonus(shotBase - CAL[z], positive) - positive;
      }

      const three = z === 'c3' || z === 'atb',
        b = O.box[sh.id],
        [mk, at] = TIER_KEY[z];
      const shootingFouler = shootingFoul ? foul(sh) : null;
      if (shootingFoul) {
        b.shotFoulA++;
        if (close) b.closeFoulA++;
      }
      // The foul is already part of this action. A fouled miss is not an FGA;
      // a fouled make counts as a make/attempt and receives one extra free throw.
      const probability = cl(
        pct * (shootingFoul ? 0.45 * (finish === 'dunk' ? cl(1 + DUNK_CONTACT.and1 * (dunkEff(sh.r.dnk) - 55), 0.7, 1.4) : 1) : 1),
        0.01,
        finish === 'dunk' ? 0.995 : 0.96,
      );
      const detail = () => {
        if (!close) return '';
        const play =
          action === 'post' ? 'Post entry' : action === 'perimeter' ? 'Perimeter action' : action[0].toUpperCase() + action.slice(1);
        const rotationNote =
          help === 'stays-home' || !helper ? '' : ' · ' + helper.name + (help === 'at-rim' ? ' at the rim' : ' in the lane');
        return play + ' · ' + contest + rotationNote;
      };
      const origin: ShotEvent['origin'] =
        putback && sh === rebounder
          ? 'putback'
          : fb
            ? 'transition'
            : finish === 'hook'
              ? 'post'
              : setup
                ? 'assisted'
                : close
                  ? 'drive'
                  : 'jumper';
      const countAttempt = (made: boolean) => {
        b.fga++;
        b[at]++;
        if (three) {
          b.tpa++;
          b.x3 = (b.x3 || 0) + (shootingFoul ? 1 : cl(probability - hotD, 0, 1)); // (a fouled three only counts when it goes in; a cold stretch isn't a harder shot)
        }
        if (paint) b.ka++;
        if (z === 'rim') b.finishRaA++;
        if (paint) b.finishPaintA++;
        if (cre) (b as any)[CRE_KEY[cre][1]]++;
        if (finish) b[FINISH_KEY[finish][1]]++;
        const tier = O.tiers[z] || [0, 0];
        O.tiers[z] = [tier[0] + (made ? 1 : 0), tier[1] + 1];
        if (made) {
          b.fgm++;
          b[mk]++;
          if (three) b.tpm++;
          if (paint) b.km++;
          if (cre) (b as any)[CRE_KEY[cre][0]]++;
          if (finish) b[FINISH_KEY[finish][0]]++;
        }
      };
      {
        const xv = probability * (three ? 3 : 2);
        onO.forEach(y => (O.box[y.id].xF += xv));
        onD.forEach(y => (D.box[y.id].xA += xv));
        b.xP += xv;
        stO[2] += xv;
        stD[2] += xv;
      }
      const made = Math.random() < probability;
      let blocked = false;
      if (made) {
        countAttempt(true);
        this.streak.set(sh.id, Math.max(0, this.streak.get(sh.id) || 0) + 1);
        score(sh, three ? 3 : 2);
        if (setup) O.box[setup.id].ast++;
        ev(
          setup ? [sh.id, setup.id] : [sh.id],
          () => sh.name + ' makes ' + lab() + ' (' + b.pts + ' PTS)',
          () => [setup ? 'Assisted by ' + setup.name + ' (' + O.box[setup.id].ast + ' AST)' : '', detail()].filter(Boolean).join(' · '),
          true,
        );
        if (shootingFouler) keep = this.freeThrows(O, D, onO, onD, sh, 1, score, ev, shootingFouler, 'and1', cAdv);
      } else if (shootingFouler) {
        ev([sh.id, shootingFouler.id], () => sh.name + ' is fouled attempting ' + lab(), detail);
        keep = this.freeThrows(O, D, onO, onD, sh, three ? 3 : 2, score, ev, shootingFouler, 'shot', cAdv);
      } else {
        countAttempt(false);
        this.streak.set(sh.id, Math.min(0, this.streak.get(sh.id) || 0) - 1);
        const bs2 = onD.map(p => blockSkill(p.r)).sort((a, b) => b - a),
          blkT = (bs2[0] + (bs2[1] ?? bs2[0])) / 2;
        const blockBase = paint
          ? finish === 'hook' || finish === 'layup'
            ? 0.14
            : finish === 'floater'
              ? 0.1
              : BLOCK_ON_MISS.mid
          : BLOCK_ON_MISS[z];
        const typeBlock =
          finish === 'dunk' ? 0.45 * cl(1 - DUNK_CONTACT.block * (dunkEff(sh.r.dnk) - 55), 0.5, 1.3) : finish === 'tip' ? 0.7 : 1;
        const blkP = cl(
          BLK_CAL *
            blockBase *
            typeBlock *
            Math.exp((blkT - (n.blk ?? 58)) / 22) *
            (1 + 0.3 * rimPro) *
            (close ? contestExposure * Math.exp((55 - sh.r.hgt) / 150) : 1) *
            (cre && cm ? CRE_BLK[cre] / cm.blk : 1),
          0,
          0.95,
        );
        if (Math.random() < blkP) {
          blocked = true;
          const bl = wpick(
            onD,
            p => Math.pow(Math.max(BLOCK_FLOOR, blockSkill(p.r)), 3) * roleK(p, 'Rim protector', 1.6) * (p === man ? 1.5 : 1),
          );
          D.box[bl.id].blk++;
          ev(
            [bl.id, sh.id],
            () => bl.name + ' blocks ' + sh.name + ' on ' + lab(),
            () => ['(' + D.box[bl.id].blk + ' BLK)', detail()].filter(Boolean).join(' · '),
          );
        } else ev([sh.id], () => sh.name + ' misses ' + lab(), detail);
        keep = this.rebound(O, D, onO, onD, cAdv, ev, fx ? fx.orb : 0);
        if (!keep && tO.reb === 'Crash the glass' && Math.random() < 0.35) this.fastBreak = true;
      }
      if (this.opts.record && (!shootingFoul || made))
        this.details.shots.push({ side: offK, q: this.q, clock: this.t, pid: sh.id, zone: paint ? 'paint' : z, made });
      this.opts.onShot?.(
        Object.freeze({
          shooterId: sh.id,
          action,
          help,
          helperId: help === 'stays-home' ? null : (helper?.id ?? null),
          contest,
          zone: paint ? 'paint' : z,
          technique: finish ?? 'jumper',
          origin,
          fouled: shootingFoul,
          made,
          attempt: !shootingFoul || made,
          blocked,
          probability,
        }),
      );
    }
    // Applied after the trip, affecting future energy and defensive execution. No new random draws,
    // player edits, extra stat fields or different paths for watched/worker games.
    onO.forEach(p => {
      const c = C(p),
        credit = p === worker ? workerCredit : p === creatorWorker ? creatorCredit : 0;
      observeOffensiveWorkload(c.workload, credit);
      observeDefensiveWorkload(c.defense, defensiveCredit(credit, p === worker));
      this.refreshDefense(c.defense);
    });
    if (!keep) {
      this.pos = defK;
      this[defK].poss++;
      this.newPoss = true;
    }
    if (this.t <= 0) {
      if (this.q >= 4 && this.home.pts !== this.away.pts) {
        this.done = true;
        if (pbp)
          this.pbp.unshift({
            q: this.q,
            side: this.home.pts > this.away.pts ? 'home' : 'away',
            time: 'Final',
            text: 'Final: ' + this.teams.away.abbr + ' ' + this.away.pts + ', ' + this.teams.home.abbr + ' ' + this.home.pts,
            sub: '',
            score: '',
          });
      } else {
        if (pbp)
          this.pbp.unshift({
            q: this.q,
            side: offK,
            time: qName(this.q) + ' 0:00',
            text: 'End of ' + (this.q <= 4 ? 'quarter ' + this.q : 'overtime'),
            sub: '',
            score: '',
          });
        this.afterOrb = false;
        this.orbOwner = null;
        this.fastBreak = false;
        this.q++;
        this.t = this.q > 4 ? 300 : 720;
        this.home.fouls = this.away.fouls = 0;
        this.home.late = this.away.late = 0;
        this.rest(this.q === 3 ? 18 : 6); // halftime, or a quarter break (before overtime too)
      }
    }
    if (!this.opts.record && this.pbp.length > 220) this.pbp.length = 220;
  }

  private profile(p: SimPlayer, _t: Tactics, fx: TacFx | null, fb = false) {
    const m: Partial<Record<Zone, number>> = { ...(fx ? fx.prof : {}) };
    if (fb) m.rim = (m.rim || 1) * 2.2; // a run-out ends at the rim
    if (p.protect) Object.assign(m, { c3: (m.c3 || 1) * 0.5, atb: (m.atb || 1) * 0.5 });
    if (!Object.keys(m).length) return this.cache.get(p)!.prof;
    // The same system tilts the same player the same way all night: cache each tilt (a big share of a game's time otherwise).
    const key = (m.rim ?? 1) + ',' + (m.mid ?? 1) + ',' + (m.c3 ?? 1) + ',' + (m.atb ?? 1);
    let pc = this.profCache.get(p);
    if (!pc) this.profCache.set(p, (pc = new Map()));
    let pr = pc.get(key);
    if (!pr) pc.set(key, (pr = shotProfile(p, this.norms, m)));
    return pr;
  }
  private profCache = new Map<SimPlayer, Map<string, Record<Zone, number>>>();
  // A perfect 99 is a different animal: 98% every season, José Calderón's record year (98.1% in
  // 2008–09) as his normal. Everyone else follows the curve (a 98 is about 92%).
  private ftPct(p: SimPlayer) {
    return p.r.ft >= FT_PERFECT ? 0.98 : BASE.ft + CAL.ft + curve('ft', p.r.ft) + this.norms.ftOffset;
  }
  // Crunch time beyond isolating the star: the pick and roll pair.
  private clutchPick(onO: SimPlayer[], t: Tactics): SimPlayer[] | null {
    if (t.clutch === 'Pick and roll') {
      const h = onO.reduce((a, p) => (p.r.drb + p.r.pss > a.r.drb + a.r.pss ? p : a)),
        rest = onO.filter(p => p !== h);
      return [h, rest.reduce((a, p) => (p.r.dnk + p.r.hgt > a.r.dnk + a.r.hgt ? p : a))];
    }
    return null;
  }

  // A late-game mental mistake (losing track of the score, the clock or the foul count): rare for a sharp
  // player (under 1% at a 70), more common for a low-IQ one (about 3% at 50, 17% at 30).
  private brainfart(iq: number) {
    return cl(0.05 * Math.exp((45 - iq) / 12), 0.004, 0.25);
  }
  // The last 48 seconds of the 4th or overtime in a game within 12. From the offense's side (lead = its
  // margin) it returns what the two teams do on this trip:
  // - trailing on defense: foul on purpose to stop the clock, as often as NBA teams do at that margin and time
  //   (foulsOnPurpose: one to three behind to the very end, further back only while there is time to catch up); the ball
  //   goes to a sure handler and good free throw shooter, so that's who gets fouled (foul);
  // - leading on offense and not fouled: dribble out the clock with the shot clock off (hold; the defense gets another
  //   chance to foul while it still wants to), or work the shot clock before that (dt);
  // - up 3 on defense with 7 seconds or less: sometimes foul before a three can go up (up3; better staffs
  //   more often), so the trailing team gets two free throws instead of a shot to tie;
  // - tied or down 1–2: hold for the last shot or go right away, down 1–2 a bit more for two (go2); down 3: a quick
  //   shot, more and more a three as the clock runs down (need3); down more: hurry;
  // - after an offensive rebound with seconds left: a quick putback or kick-out.
  // The defense knows all that too: a shot to tie or win is a hard one, a two when three aren't enough an easy one (shot, LATE).
  // Low-IQ teams and players botch some of it (brainfart): no foul, a quick shot when ahead, a two when down 3.
  private endgame(O: SideState, D: SideState, onO: SimPlayer[], onD: SimPlayer[], _offK: Side, defK: Side, putback: boolean) {
    const out: {
      foul?: SimPlayer;
      up3?: boolean;
      dt?: number;
      need3?: boolean;
      go2?: boolean;
      hold?: boolean;
      last?: boolean;
      shot?: Late; // how the situation changes his shot (LATE)
    } = {};
    const t = this.t,
      lead = O.pts - D.pts,
      again = this.gaveFoul === defK;
    this.gaveFoul = null;
    if (this.q < 4 || t > 48) return out;
    if (lead > 12 && t <= 24 && !putback) {
      out.hold = true; // the game is decided: dribble it out
      out.dt = t;
      return out;
    }
    if (Math.abs(lead) > 12) return out;
    // Under a second: no time to run anything. Ahead, the clock runs out; behind or tied, a catch and heave.
    if (t < 1) {
      out.last = true;
      out.dt = t;
      out.hold = lead > 0;
      out.need3 = lead <= -3;
      return out;
    }
    const diqD = avg(onD, p => p.r.diq),
      oiqO = avg(onO, p => p.r.oiq),
      coachD = this.teams[defK].coach ?? 0.65;
    const target = () => wpick(onO, p => Math.max(10, p.r.drb + p.r.pss) * Math.exp((p.r.ft - 60) / 30));
    if (lead > 0) {
      if (putback) return out;
      // Whoever has just stopped the clock with a foul to give does it again (it let the clock run out one time in ten).
      if (Math.random() < (again ? 0.97 : foulsOnPurpose(lead, t)) * (1 - this.brainfart(diqD))) {
        out.foul = target();
        out.dt = 0.8 + Math.random() * 2.2;
        return out;
      }
      // Not fouled: one to four behind, with more than six seconds left the defense gets another chance to.
      if (t <= 24) {
        if (Math.random() > this.brainfart(oiqO)) {
          out.hold = true;
          out.dt = lead <= 4 && t > 6 ? 2 + Math.random() * 4 : t; // the clock runs out
        }
        return out;
      }
      if (Math.random() > this.brainfart(oiqO)) {
        out.dt = 14 + Math.random() * 9;
        out.shot = 'milk';
      }
      return out;
    }
    if (lead === -3 && !putback && t <= 7 && Math.random() < 0.15 + 0.35 * coachD) {
      out.foul = target();
      out.up3 = true;
      out.dt = 0.6 + Math.random() * 1.2;
      return out;
    }
    const d = -lead;
    if (d > 3) out.shot = t > 24 ? 'early' : 'chase';
    else if (t <= 24) out.shot = d === 0 ? 'tied' : d < 3 ? 'down' : 'three';
    if (putback) {
      out.dt = Math.min(t, 0.6 + Math.random() * 1.6);
      out.need3 = d === 3 && t <= 10 && Math.random() < 0.7;
      return out;
    }
    if (d <= 2) {
      if (t <= 24) {
        // Hold for the last shot (in the air and on the glass it takes its time too, so about a quarter end at the buzzer), or
        // go right away: half the time a team behind does, to have time left for another chance.
        out.dt =
          t > 9 && Math.random() < (d ? 0.5 : 0.25) ? 3.5 + Math.random() * 6 : Math.min(t, Math.max(1, t - (Math.random() * 4.3 - 1.1)));
        out.go2 = d > 0 && t > 2.5 && Math.random() < 0.3;
      }
    } else if (d === 3) {
      if (t <= 24) out.dt = Math.min(t, 1.5 + Math.random() * 7);
      out.need3 = Math.random() < (t <= 3 ? 1 : t <= 8 ? 0.8 : t <= 14 ? 0.55 : 0.3);
    } else {
      out.dt = Math.min(t, 1.5 + Math.random() * 5);
      out.need3 = d <= 9 && Math.random() < (t <= 20 ? 0.42 : 0.15);
    }
    return out;
  }

  // Free throws. Returns true if the offense keeps the ball (offensive rebound off a live miss).
  private freeThrows(
    O: SideState,
    D: SideState,
    onO: SimPlayer[],
    onD: SimPlayer[],
    sh: SimPlayer,
    n: number,
    score: (p: SimPlayer, x: number) => void,
    ev: Ev,
    fouler: SimPlayer,
    kind: 'shot' | 'bonus' | 'and1' | 'hack' | 'tech' | 'int' | 'up3',
    cAdv: number,
  ) {
    const pct = cl(
      this.ftPct(sh) -
        0.03 * (this.tired(sh) - TIRED0) +
        (this.q >= 4 && this.t < 300 ? 0.0006 * ((sh.poise ?? POISE_MID) - POISE_MID) : 0) +
        (this.q >= 4 && this.t <= 24 && Math.abs(O.pts - D.pts) <= 10 ? LATE.ft : 0),
      0.3,
      sh.r.ft >= FT_PERFECT ? 0.99 : 0.95,
    );
    let made = 0,
      last = false,
      miss: '' | 'rim' | 'air' | 'in' | 'forgot' = '';
    for (let i = 0; i < n; i++) {
      // The last one with seconds left, when making it can't tie or win (down 2 or more): miss it on purpose off
      // the rim and fight for the rebound. It sometimes drops in anyway, or misses the rim (a violation); a
      // low-IQ shooter can forget and make it.
      if (i === n - 1 && kind !== 'tech' && this.q >= 4 && this.t <= 3.5 && this.t >= 0.6 && O.pts + made - D.pts <= -2) {
        if (Math.random() < this.brainfart(sh.r.oiq)) miss = 'forgot';
        else {
          O.box[sh.id].fta++;
          const x = Math.random();
          miss = x < 0.05 ? 'in' : x < 0.12 ? 'air' : 'rim';
          last = miss === 'in';
          if (last) {
            made++;
            O.box[sh.id].ftm++;
          }
          continue;
        }
      }
      O.box[sh.id].fta++;
      onO.forEach(y => (O.box[y.id].xF += pct));
      onD.forEach(y => (D.box[y.id].xA += pct));
      O.box[sh.id].xP += pct;
      this.curSt[0][2] += pct;
      this.curSt[1][2] += pct;
      last = Math.random() < pct;
      if (last) {
        made++;
        O.box[sh.id].ftm++;
      }
    }
    if (made) score(sh, made);
    if (kind === 'tech') {
      ev(
        [sh.id, fouler.id],
        () => 'Defensive three seconds on ' + fouler.name,
        () => sh.name + (made ? ' makes' : ' misses') + ' the technical free throw',
        !!made,
      );
      return true;
    }
    const how =
      kind === 'bonus'
        ? ' (bonus)'
        : kind === 'hack'
          ? ' on purpose (Hack-a-Shaq)'
          : kind === 'int'
            ? ' on purpose to stop the clock'
            : kind === 'up3'
              ? ' before he can shoot (up 3)'
              : ' on the shot';
    const after =
      miss === 'rim'
        ? ' and misses the last one on purpose'
        : miss === 'air'
          ? ', then misses the rim on purpose: a violation'
          : miss === 'in'
            ? ': he tried to miss the last one, but it dropped in'
            : miss === 'forgot'
              ? ' (he forgot to miss the last one on purpose)'
              : '';
    ev(
      [sh.id, fouler.id],
      () => (kind === 'and1' ? 'And one: ' + fouler.name + ' fouls ' + sh.name : fouler.name + ' fouls ' + sh.name + how),
      () => sh.name + ' makes ' + made + ' of ' + n + ' free throw' + (n === 1 ? '' : 's') + after,
      made > 0,
    );
    if (miss === 'air') return false;
    if (miss === 'rim') return this.rebound(O, D, onO, onD, cAdv, ev, -0.08); // a scramble the defense usually wins
    if (!last && Math.random() < RATE.liveFt) return this.rebound(O, D, onO, onD, cAdv, ev);
    return false;
  }

  private rebound(O: SideState, D: SideState, onO: SimPlayer[], onD: SimPlayer[], cAdv: number, ev: Ev, tacOrb = 0) {
    // November 5 calibration: the 100-season audit's ORB/DRB spreads were
    // 3.07/1.78 percentage points, above the recent three-season NBA means.
    // A smaller continuous skill response preserves the league mean and tactics.
    const orbP = cl(
      BASE.orbPct +
        ORB_K * (avg(onO, p => glassSkill(p.r)) - avg(onD, p => glassSkill(p.r))) +
        0.03 * (avg(onD, p => this.tired(p)) - avg(onO, p => this.tired(p))) +
        0.015 * cAdv +
        tacOrb,
      0.12,
      0.45,
    );
    const off = Math.random() < orbP;
    if (Math.random() < RATE.rebCredit) {
      const pool = off ? onO : onD,
        S = off ? O : D;
      // Guards get back on defense instead of crashing the offensive glass and pick up long defensive rebounds;
      // bigs live on the offensive glass (NBA: about 17% of a guard's rebounds are offensive, 29% of a big's).
      const rb = wpick(pool, p => rebPull(p, off) * (1 - 0.35 * this.tired(p)));
      if (off) {
        S.box[rb.id].orb++;
        this.orbOwner = rb;
      } else S.box[rb.id].drb++;
      ev(
        [rb.id],
        () => rb.name + ' grabs the ' + (off ? 'offensive' : 'defensive') + ' rebound',
        () => '(' + (S.box[rb.id].orb + S.box[rb.id].drb) + ' REB)',
      );
    }
    if (off) this.afterOrb = true;
    return off;
  }

  *runSteps(): Generator<void, GameResult, unknown> {
    let guard = 0;
    while (!this.done && guard++ < 8000) {
      this.step();
      if (guard % 24 === 0) yield;
    }
    return this.result();
  }
  run() {
    const steps = this.runSteps();
    let next = steps.next();
    while (!next.done) next = steps.next();
    return next.value;
  }

  result(): GameResult {
    const pack = (k: Side): SideResult => ({
      tid: this.teams[k].tid,
      pts: this[k].pts,
      qs: this[k].qs.slice(),
      box: this[k].box,
      poss: this[k].poss,
      stO: this[k].stO,
      stD: this[k].stD,
    });
    const cn = (k: Side) => [...(this.plan[k]?.notes || []), ...this.notes[k]];
    return {
      home: pack('home'),
      away: pack('away'),
      ot: Math.max(0, this.q - 4),
      ...(this.opts.record ? { details: { ...this.details, pbp: this.pbp.slice().reverse() } } : {}),
      ...(this.plan.home || this.plan.away ? { coach: { home: cn('home'), away: cn('away') } } : {}),
    };
  }
}
