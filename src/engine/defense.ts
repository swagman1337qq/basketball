// Three ratings of defense (2026-12-28; until then Defensive IQ did all three jobs, so a stopper on the ball and a rim
// protector had the same rating for different work):
// - Perimeter Defense (`pdef`): staying in front, fighting over screens, ball pressure, closing out. Fewer drives to the rim,
//   more turnovers, harder jumpers.
// - Interior Defense (`idef`): protecting the rim, holding position, defending the post. Harder and fewer shots at the rim.
// - Defensive IQ (`diq`): help and rotations on time, reading the play, recovering, not gambling. Shots near the basket are
//   harder for everyone, a few rim tries never happen, and no defensive three seconds. It doesn't make him foul less: NBA
//   players who defend well foul as often as the others (sim.ts foulWeight).
// Blocks and Steals are separate skills: they decide who gets the blocks and steals. A defender whose shot-blocking or steals
// run well ahead of his Defensive IQ gambles: he racks up the numbers but leaves his spot, so the shots he doesn't get to are
// easier (the Hassan Whiteside effect).
import { mulberry32 } from './rng';
import { overallBeforeDefense, ovrExact, ownWeights } from './ratings';

export const DEFENSE_KEYS = ['pdef', 'idef'] as const;
const cl = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

// ── In a game ──
// `ape` is wingspan minus height in inches (the league averages about +4): long arms help contests, blocks, rebounds and
// steals; short arms hurt them.
export const ape = (r: any) => (r.ape ?? 4) - 4;
// What a defender is worth out on the floor and inside: the rating first, and the body that goes with it.
export const perimD = (r: any) => (r.pdef ?? r.diq) * 0.5 + r.spd * 0.125 + (r.acc ?? r.spd) * 0.125 + r.hgt * 0.25 + ape(r) * 0.8;
export const interiorD = (r: any) => (r.idef ?? r.diq) * 0.7 + r.hgt * 0.15 + (r.blk ?? r.hgt) * 0.05 + (r.stre ?? 50) * 0.1 + ape(r) * 1.5;
// What he can lose of each when he carries the offense (sim.ts defensiveExecution): the part above average, and a little.
type Usual = { pdef?: number; idef?: number; diq?: number; quick?: number; blk?: number };
export const perimEdge = (r: any, n: Usual) =>
  4 +
  Math.max(
    0,
    (r.pdef ?? r.diq) * 0.5 + r.spd * 0.125 + (r.acc ?? r.spd) * 0.125 - ((n.pdef ?? n.diq ?? 52) * 0.5 + (n.quick ?? 55) * 0.25),
  );
export const interiorEdge = (r: any, n: Usual) =>
  4 + Math.max(0, ((r.idef ?? r.diq) - (n.idef ?? n.diq ?? 52)) * 0.7 + ((r.blk ?? r.hgt) - (n.blk ?? 58)) * 0.05);
// How much of it a night's work on offense usually takes (defensiveWorkloadLoss averaged over the floor, measured), for the
// league's usual defense (norms.ts guard, inside, help).
export const USUAL_LOSS = 0.1;

// How good a defender he is, all told (awards, bonuses, scouting, his playing style): his better job counts most (a stopper on
// the ball, a rim protector), then his head for it, then the other job.
export const defender = (r: any) => {
  const p = r.pdef ?? r.diq,
    i = r.idef ?? r.diq;
  return Math.max(p, i) * 0.45 + r.diq * 0.4 + Math.min(p, i) * 0.15;
};

// ── For everybody who comes without the two ──
// A new made-up player (drawn from the same twenty ratings as ever, so a league's seed makes the same league), a player in an
// older save, an exported card, a real player whose file leaves them out. First what players with his other ratings usually
// have (usualDefense, fitted to the real players rated by hand), then a lean of his own that never changes (from his id), then
// both a little up or down until his overall is what it was: nothing else about him moves.
// Ratings count from 50, `h` is Height in 20s, quick the average of Speed and Quickness. Quick, heady players with fast hands
// guard the perimeter, wings best of all; for a big man quickness counts more and Defensive IQ less. Inside it's size, blocks,
// Defensive IQ and strength. Fitted to the 624 real players' numbers made by hand (2026-12-28; R² .74 and .88).
export function usualDefense(r: any): { pdef: number; idef: number } {
  const z = (k: string) => (r[k] ?? 50) - 50,
    h = z('hgt') / 20,
    q = (z('spd') + (r.acc ?? r.spd ?? 50) - 50) / 2;
  return {
    pdef: 48.4 + (0.618 - 0.3 * h) * z('diq') + 0.192 * z('stl') + (0.188 + 0.16 * h) * q - 5.9 * h - 3.8 * Math.abs(h),
    idef: 44.7 + 0.374 * z('diq') + (0.169 + 0.186 * h) * z('blk') + 0.122 * z('stre') + 12 * h - 2.7 * Math.abs(h),
  };
}
// How far he sits from what's usual, always the same for him: about 6 points outside, 5 inside for a big man, 3 for others.
const LEAN = { pdef: 6, big: 5, small: 3 };
function ownLean(p: any): [number, number] {
  const rnd = mulberry32((p.id * 2654435761 + 0xdef) >>> 0),
    n = () => (rnd() + rnd() + rnd() + rnd() - 2) * 1.73;
  return [n() * LEAN.pdef, n() * (p.grp === 'B' ? LEAN.big : LEAN.small)];
}
// `keep`: the overall he has to come out at (left out: what his other ratings say in the formula from before the two).
// `lean` false: exactly what's usual (a card is a build, the same on everybody who carries it).
export const DEFENSE_SPAN = 9; // no more than this from his first numbers
export function giveDefense(p: any, keep: number = overallBeforeDefense(p), lean = true) {
  const u = usualDefense(p.r),
    [a, b] = lean ? ownLean(p) : [0, 0],
    first = { pdef: cl(u.pdef + a, 4, 97), idef: cl(u.idef + b, 4, 97) },
    room = { pdef: 36, idef: p.grp === 'B' ? 36 : 16 };
  Object.assign(p.r, first);
  for (let i = 0; i < 6; i++) {
    const d = keep - ovrExact(p);
    if (Math.abs(d) < 0.02) break;
    const { W } = ownWeights(p),
      t = W.pdef * W.pdef * room.pdef + W.idef * W.idef * room.idef;
    for (const k of DEFENSE_KEYS)
      p.r[k] = cl(p.r[k] + (d * W[k] * room[k]) / t, Math.max(4, first[k] - DEFENSE_SPAN), Math.min(97, first[k] + DEFENSE_SPAN));
  }
  for (const k of DEFENSE_KEYS) p.r[k] = Math.round(p.r[k]);
}
