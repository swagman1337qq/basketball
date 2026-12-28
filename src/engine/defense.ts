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
import { inchesOf, overallBeforeDefense, ovrExact, ownWeights, softTop } from './ratings';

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
// `exact`: a player in a save. His Defensive IQ stood for his whole defense until now, so the two may go as far from what's usual
// as they must, and the decimals go into his hidden progress: his overall is the same to the last digit.
export const DEFENSE_SPAN = 9; // otherwise no more than this from his first numbers
export function giveDefense(p: any, keep: number = overallBeforeDefense(p), { lean = true, exact = false } = {}) {
  const u = usualDefense(p.r),
    [a, b] = lean ? ownLean(p) : [0, 0],
    first = { pdef: cl(u.pdef + a, 4, 97), idef: cl(u.idef + b, 4, 97) },
    room = { pdef: 36, idef: p.grp === 'B' ? 36 : 16 },
    span = exact ? 40 : DEFENSE_SPAN;
  Object.assign(p.r, first);
  if (p.rx) DEFENSE_KEYS.forEach(k => delete p.rx[k]);
  for (let i = 0; i < 12; i++) {
    const d = keep - ovrExact(p);
    if (Math.abs(d) < (exact ? 1e-6 : 0.02)) break;
    const { W } = ownWeights(p),
      t = W.pdef * W.pdef * room.pdef + W.idef * W.idef * room.idef;
    for (const k of DEFENSE_KEYS)
      p.r[k] = cl(p.r[k] + (d * W[k] * room[k]) / t, Math.max(4, first[k] - span), Math.min(97, first[k] + span));
  }
  for (const k of DEFENSE_KEYS) {
    const v = p.r[k];
    p.r[k] = Math.round(v);
    if (exact) p.rx = { ...p.rx, [k]: +(v - p.r[k]).toFixed(5) };
    else if (p.rx) p.rx[k] = 0;
  }
}

// ── Growing ──
// How fast each of the two grows next to his other skills, and how high it can go (potential.ts), by his body: outside for the
// quick, the long and above all the small (it's where a guard's defense is), inside for the strong and the big, so a slow
// 7-footer doesn't become a stopper and a small guard no rim protector. Measured over the whole careers of 48 draft classes
// (2026-12-28), so that in the long run the players of each position have both as they're usual with their other ratings
// (usualDefense), like the opening league: within a point. Inside, size does much of the job by itself, so that rating moves
// least. Other skills: 1.
export function bodyFit(p: any, k: string): number {
  if (k !== 'pdef' && k !== 'idef') return 1;
  const r = p.r,
    h = (r.hgt - 50) / 20,
    arms = p.wing ? (p.wing - inchesOf(p.hgt) - 4) / 10 : 0;
  return k === 'pdef'
    ? cl(0.7 + ((r.spd + (r.acc ?? r.spd)) / 2 - 55) / 90 - (h < 0 ? 0.25 : 0.05) * h + 0.5 * arms, 0.35, 1.5)
    : cl(0.35 + 0.025 * h + (r.stre - 50) / 150 + 0.3 * arms, 0.2, 1);
}

// ── Older saves ──
// A player in a save from before the two (Game.load): he gets both, and nothing else about him changes, his overall not even in
// the last digit. As much room to grow as his Defensive IQ has, as far as his body allows (without a ceiling he couldn't improve),
// and the ▲▼ start from here: last season's and this season's snapshots get the same numbers, older ones stay without ("–").
// A retired player stays as he was. Returns true if he got them.
export function fillDefense(p: any, Y: number): boolean {
  if (!p?.r || p.gone || p.retired || DEFENSE_KEYS.every(k => p.r[k] != null)) return false;
  giveDefense(p, undefined, { exact: true });
  const at = (k: string) => p.r[k] + (p.rx?.[k] || 0);
  if (p.ceil) {
    const room = Math.max(0, (p.ceil.diq ?? 0) - at('diq'));
    DEFENSE_KEYS.forEach(k => (p.ceil[k] = +Math.max(at(k), softTop(at(k) + room * bodyFit(p, k))).toFixed(1)));
  }
  [p.rh?.[Y]?.o, p.rh?.[Y]?.e, p.rh?.[Y - 1]?.o, p.rh?.[Y - 1]?.e].forEach(
    x => x?.r && DEFENSE_KEYS.forEach(k => (x.r[k] ??= +at(k).toFixed(2))),
  );
  return true;
}
// Before God Mode changes a player who has gone without them (retired before 2026-12-28): both, his overall as it was.
export const ensureDefense = (p: any) => {
  if (p?.r && DEFENSE_KEYS.some(k => p.r[k] == null)) giveDefense(p, undefined, { exact: true });
};
// The same player without them, for a formula from before they existed (Game.migrateOverallWeights).
export const withoutDefense = (p: any) => ({ ...p, r: { ...p.r, pdef: undefined, idef: undefined } });
