// Player development, rating by rating.
//
// How much better (or worse) a player gets is worked out in Game.ts: his age, the room under his
// potential, his hidden development factor, work ethic, the season he had, minutes, coaching. This
// module decides where that change lands, so players grow in their own way instead of every rating
// rising together:
//  • His body follows its own track. Speed, burst and leaping barely grow after 20–21 and start to go
//    at his own athletic peak (27–29); strength and stamina fill out into the mid-20s. Each has a
//    yearly cap and a lifetime cap set by his frame, and none of it comes from skill work: a player
//    who learns to shoot doesn't get faster.
//  • His skills grow by his development profile, fixed for each player: where his growth tends to go
//    (a specialist pours it into one area, a well-rounded player spreads it), what he already has a
//    feel for, his age (feel for the game comes late, the dunk early), his training focus and his
//    team's system. Skills he isn't working on stall, and can slip.
// Below the elite range, growth is allocated by his profile; above 88, progressively less work lands. (Aging works the
// same way: athleticism goes first, feel for the game and the shot hold on.)
import { mulberry32 } from './rng';
import { ovrExact, ownWeights, RMAX, softTop as softBodyTop, ratingGrowthFactor, ratingGrowthGain } from './ratings';
import { bodyFit, DEFENSE_KEYS } from './defense';
import { GROUPS } from './translation';
import { repAffinity } from './tactics';
import { PHYSICAL, limitGrowth, ratingLimit } from './ratingCeilings';

export const BODY = PHYSICAL;
// The 16 basketball skills, in five groups. Perimeter and Interior Defense come last, so what's drawn at random for the others
// (ceilings, summer luck) is what it was before those two existed.
export const SKILLS = Object.values(GROUPS)
  .flatMap(g => g.keys)
  .sort((a, b) => +DEFENSE_KEYS.includes(a as any) - +DEFENSE_KEYS.includes(b as any));
const GROUP_OF: Record<string, string> = Object.fromEntries(Object.entries(GROUPS).flatMap(([g, x]) => x.keys.map(k => [k, g])));
export const groupOf = (k: string) => GROUP_OF[k];
const cl = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const seeded = (...xs: number[]) => mulberry32(xs.reduce((h, x) => (Math.imul(h ^ x, 2654435761) + 0x9e3779b9) >>> 0, 0x5eed1e5));
const nrm = (r: () => number) => (r() + r() + r() - 1.5) * 2; // roughly a standard normal

// Work ethic, 0–100 (average 50): from his id, so world generation and older saves get the same value.
export function workEthicOf(id: number) {
  return Math.round(cl(50 + nrm(seeded(id, 77)) * 18, 5, 99));
}
export const workLabel = (w: number) =>
  w >= 75 ? 'Tireless worker' : w >= 60 ? 'Hard worker' : w >= 40 ? 'Normal work ethic' : w >= 25 ? 'Coasts at times' : 'Poor work ethic';

export type DevPath = 'specialist' | 'two' | 'rounded' | 'organic';
export interface DevProfile {
  aff: Record<string, number>;
  path: DevPath;
  lead: string[];
  low: string;
  athPeak: number;
  cap: Record<string, number>;
}
// How well a skill group suits his position: a guard leans to shooting and playmaking, a big to finishing,
// the glass and defense, a wing is even, and anyone can grow anything. Each group averages 1 over the three
// positions, so the league's average in every skill holds steady over the years. (2026-10-23: it came from
// the overall's weights, OVR_W^0.45; since those became the engine-measured value weights in c5b068f,
// Defensive IQ 21–23% and each finishing skill 1%, growth poured into defense and the glass while dunks,
// layups and inside scoring sank year after year. OVR_W keeps measuring what wins; this says what a
// position works on.)
const GROUP_FIT: Record<string, Record<string, number>> = {
  G: { shoot: 1.2, finish: 0.85, play: 1.25, def: 0.95, reb: 0.75 },
  W: { shoot: 1.05, finish: 1, play: 1, def: 1.05, reb: 0.9 },
  B: { shoot: 0.75, finish: 1.15, play: 0.75, def: 1, reb: 1.35 },
};
const fitOf = (grp: string, g: string) => (GROUP_FIT[grp] || GROUP_FIT.W)[g] ?? 1;
const PROFILES = new Map<string, DevProfile>();
// His development profile: hidden, fixed for life (from his id and position group).
//  • About 30% are specialists (one area takes most of the growth, another barely moves), 20% grow
//    two areas, 15% are well-rounded (a little everywhere) and the rest grow their own uneven way.
//  • His athletic peak (28–30; 26–29.5 before 2026-10-28), when speed, burst and leaping start to decline, and dunks and blocks with them.
//  • His frame: how much quickness (usually a little), strength and stamina he can still add from 18.
export function devProfile(p: any): DevProfile {
  const key = p.id + ':' + p.grp;
  let d = PROFILES.get(key);
  if (d) return d;
  const r = seeded(p.id, 101),
    gs = Object.keys(GROUPS),
    u = r();
  const path: DevPath = u < 0.3 ? 'specialist' : u < 0.5 ? 'two' : u < 0.65 ? 'rounded' : 'organic';
  const aff: Record<string, number> = Object.fromEntries(
    gs.map(g => [g, Math.exp((path === 'rounded' ? 0.15 : 0.4) * nrm(r)) * fitOf(p.grp, g)]),
  );
  const pick = (not: string[], byFit: boolean) => {
    const c = gs.filter(g => !not.includes(g)),
      w = c.map(g => (byFit ? fitOf(p.grp, g) : 1));
    let x = r() * w.reduce((a, b) => a + b, 0);
    for (let i = 0; i < c.length; i++) {
      x -= w[i];
      if (x <= 0) return c[i];
    }
    return c[c.length - 1];
  };
  const lead: string[] = [];
  const top = (not: string[]) => Math.max(...gs.filter(g => !not.includes(g)).map(g => aff[g]));
  if (path === 'specialist') {
    lead.push(pick([], true));
    aff[pick(lead, false)] *= 0.45;
    aff[lead[0]] = Math.max(aff[lead[0]] * 2.1, top(lead) * 1.6);
  } // his area clearly leads
  else if (path === 'two') {
    lead.push(pick([], true));
    lead.push(pick(lead, true));
    const t = top(lead);
    lead.forEach(g => (aff[g] = Math.max(aff[g] * 1.7, t * 1.2)));
  }
  const m = gs.reduce((a, g) => a + aff[g], 0) / gs.length;
  gs.forEach(g => (aff[g] = +(aff[g] / m).toFixed(3)));
  const ath = 0.5 + Math.pow(r(), 1.6) * 6.5;
  const cap = {
    spd: ath * (0.6 + r() * 0.8),
    acc: ath * (0.6 + r() * 0.8),
    jmp: ath * (0.6 + r() * 0.8),
    stre: 4 + r() * 12,
    endu: 3 + r() * 9,
  };
  d = { aff, path, lead, low: gs.slice().sort((a, b) => aff[a] - aff[b])[0], athPeak: +(27 + r() * 2).toFixed(1), cap };
  PROFILES.set(key, d);
  return d;
}

// This season's emphasis: what he happened to work on (a summer spent on his handle). Same all season.
function emphasis(p: any, year: number) {
  const r = seeded(p.id, year, 7);
  return Object.fromEntries(Object.keys(GROUPS).map(g => [g, Math.exp(0.25 * nrm(r))]));
}

// keys: the training focus's ratings; reps: his system's practice reps; role: his role in games (environment.ts roleReps)
export interface WeightOpts {
  year: number;
  keys?: string[];
  reps?: Record<string, number> | null;
  repF?: number;
  role?: Record<string, number> | null;
}
// w: each skill's share of growth; lazy: how far each is from what he's working on (0–1: a skill he
// isn't working on slips a little; one that's simply maxed out at its ceiling doesn't).
export interface Weights {
  w: Record<string, number>;
  lazy: Record<string, number>;
}
const LATE: Record<string, 1> = { oiq: 1, diq: 1, idef: 1, box: 1 }; // feel for the game and for the paint comes with years
const EARLY: Record<string, 1> = { dnk: 1, blk: 1 }; // the skills that ride on young legs
// How a year's growth is shared among his skills. A skill grows toward its own ceiling (p.ceil,
// potential.ts) and stops there.
export function skillWeights(p: any, o: WeightOpts): Weights {
  const d = devProfile(p),
    e = emphasis(p, o.year),
    a = p.age,
    focus = (o.keys || []).filter(k => SKILLS.includes(k));
  const v = (k: string) => p.r[k] + ((p.rx || {})[k] || 0),
    avg = SKILLS.reduce((s, k) => s + v(k), 0) / SKILLS.length,
    w: Record<string, number> = {},
    it: Record<string, number> = {};
  SKILLS.forEach(k => {
    const g = GROUP_OF[k];
    let i = d.aff[g] * e[g] * (o.role?.[g] ?? 1) * bodyFit(p, k); // what he works on, and what his role in games asks of him
    if (LATE[k]) i *= cl(0.65 + (a - 19) * 0.08, 0.65, 1.4);
    if (EARLY[k]) i *= cl(1.25 - (a - 21) * 0.08, 0.5, 1.25);
    if (focus.length) i *= focus.includes(k) ? 2.2 : 0.45; // the training focus decides where growth goes, not how much
    if (o.reps?.[k]) i *= 1 + o.reps[k] * (o.repF ?? 1) * repAffinity(p, k); // his system's practice reps
    it[k] = i;
    w[k] =
      i *
      cl(1 + (v(k) - avg) / 50, 0.6, 1.4) * // what he already has a feel for grows faster
      cl((ratingLimit(p, k) - v(k)) / 12, 0, 1.4) *
      cl((100 - v(k)) / 40, 0.05, 1.2); // and slows near its ceiling
  });
  const mi = SKILLS.reduce((s, k) => s + it[k], 0) / SKILLS.length || 1;
  return { w, lazy: Object.fromEntries(SKILLS.map(k => [k, cl(1 - it[k] / mi, 0, 1)])) };
}

// Where a decline shows first: the athletic skills go, feel for the game and the shot hold on.
const SLIP: Record<string, number> = {
  oiq: 0.35,
  diq: 0.5,
  idef: 0.6,
  pss: 0.45,
  box: 0.6,
  ft: 0.55,
  fg: 0.6,
  tp: 0.65,
  drb: 0.9,
  lay: 1,
  ins: 0.9,
  reb: 1,
  stl: 1.2,
  pdef: 1.1,
  blk: 1.5,
  dnk: 1.8,
};
const NEGLECT = 0.22; // the cost of growth elsewhere: a skill he isn't working on stalls, or slips
const SPILL = 1.6; // no skill grows more than about 1.6× faster than an even spread would need
export const SKILL_WORK_PER_YEAR = 10; // raw training work per skill, before the elite slowdown
export const dimAt = ratingGrowthFactor;
// Spread an overall change (in overall points) across his skills by the weights. A skill with a small
// share slips a little. `target` is the requested budget: personal caps and the elite curve can reduce it. When most goes into skills that
// count little at his position (a guard who learns to box out), part of it spills over evenly so a
// single skill doesn't run away. Returns rating changes.
export function skillChange(p: any, target: number, sw: Weights, frac = 1): Record<string, number> {
  const { W } = ownWeights(p),
    out: Record<string, number> = {};
  if (!target) {
    SKILLS.forEach(k => (out[k] = 0));
    return out;
  }
  const up = target > 0,
    workCap = up ? SKILL_WORK_PER_YEAR * Math.max(0, frac) : Infinity,
    base = up ? sw.w : SLIP,
    m = SKILLS.reduce((a, k) => a + base[k], 0) / SKILLS.length || 1;
  const u: Record<string, number> = Object.fromEntries(SKILLS.map(k => [k, base[k] / m - (up ? NEGLECT * sw.lazy[k] : 0)]));
  const ws = SKILLS.reduce((a, k) => a + W[k], 0),
    den = SKILLS.reduce((a, k) => a + W[k] * u[k], 0);
  if (den < ws / SPILL) {
    const b = (ws / SPILL - den) / (ws - den);
    SKILLS.forEach(k => (u[k] = (1 - b) * u[k] + b));
  }
  const c = target / SKILLS.reduce((a, k) => a + W[k] * u[k], 0);
  SKILLS.forEach(k => (out[k] = c * u[k]));
  // Individual ceilings are hard limits, including when every other skill is maxed out.
  // Excess growth can spill only into another skill with room, otherwise it is lost.
  for (let pass = 0; pass < 5; pass++) {
    const v = (k: string) => p.r[k] + ((p.rx || {})[k] || 0);
    let spill = 0;
    const open: string[] = [];
    SKILLS.forEach(k => {
      const top = ratingLimit(p, k),
        hi = Math.min(workCap, Math.max(0, top - v(k))),
        lo = Math.min(4, top) - v(k);
      if (out[k] > hi) {
        spill += W[k] * (out[k] - hi);
        out[k] = hi;
      } else if (out[k] < lo) {
        spill += W[k] * (out[k] - lo);
        out[k] = lo;
      } else if ((up || u[k] > 0) && (up ? v(k) + out[k] < top - 0.0001 && out[k] < workCap - 0.0001 : v(k) + out[k] > 6)) open.push(k);
    }); // growth that doesn't fit can land on any skill with room left
    if (!spill || !open.length) break;
    const sw2 = (k: string) => Math.max(0.15, u[k]) * (up ? dimAt(v(k), p.gen === k) : 1),
      den2 = open.reduce((a, k) => a + W[k] * sw2(k), 0);
    open.forEach(k => (out[k] += (spill * sw2(k)) / den2));
  }
  // Apply the 88+ slowdown after redistribution, so spill cannot give the lost work
  // straight back to highly rated skills. Personal ceilings still take priority.
  SKILLS.forEach(k => {
    const v = p.r[k] + ((p.rx || {})[k] || 0),
      floor = v < 4 ? Math.min(4, ratingLimit(p, k)) : 4;
    out[k] = Math.max(floor - v, limitGrowth(p, k, ratingGrowthGain(v, Math.min(workCap, out[k]), p.gen === k)));
  });
  return out;
}

// The body: how much of each physical rating's lifetime growth is still ahead at each age.
const YOUTH: Record<string, (a: number) => number> = {
  spd: a => cl((22.5 - a) / 4.5, 0, 1),
  acc: a => cl((22.5 - a) / 4.5, 0, 1),
  jmp: a => cl((22.5 - a) / 4.5, 0, 1),
  stre: a => cl((26.5 - a) / 8.5, 0, 1),
  endu: a => cl((27 - a) / 9, 0, 1),
};
const YEAR_CAP: Record<string, number> = { spd: 2.5, acc: 2.5, jmp: 2.5, stre: 4, endu: 4 };
// How much a physical rating can still grow (his frame, at his age).
export function bodyLeft(p: any, k: string) {
  const d = devProfile(p),
    ph = p.ph || { a0: p.age, g: {} };
  const frame = Math.max(0, Math.min(d.cap[k] * YOUTH[k](ph.a0) - (ph.g[k] || 0), d.cap[k] * YOUTH[k](p.age)));
  return p.ceil?.[k] == null ? frame : limitGrowth(p, k, frame);
}
// How much of an athlete he is (speed, burst and leap; 1 at 55): what rides on his legs fades in proportion when they go,
// so an explosive player loses more than a shooter who never played above the rim. (k: unused, kept for the call sites.)
const athF = (p: any, _k?: string) => {
  const r = p.r || {},
    a = ((r.spd ?? 55) + (r.acc ?? 55) + (r.jmp ?? 55)) / 3;
  return cl(Math.pow(a / 55, 1.5), 0.4, 2);
};
export interface BodyOpts {
  focus?: string;
  work: number;
  slow: number;
  rnd: () => number;
  dry?: boolean;
  pk?: number;
} // pk: an athletic peak to use instead of his own (a projection that can't see it)
// His physical ratings over part of a year (frac: 1/12 for a month in season, 0.5 for the summer).
// Growth comes from his frame and age only (Athleticism or Conditioning focus speeds it up, never past
// his frame); decline starts at his athletic peak for speed, burst and leap, at 29 for stamina and 31
// for strength (`slow`: work ethic and professionalism slow it). `dry`: a preview, nothing is recorded.
export function bodyChange(p: any, frac: number, o: BodyOpts): Record<string, number> {
  const d = devProfile(p),
    a = p.age,
    ph = p.ph || { a0: a, g: {} },
    out: Record<string, number> = {};
  if (!o.dry && !p.ph) p.ph = ph;
  BODY.forEach(k => {
    const Y = YOUTH[k],
      left = d.cap[k] * Y(ph.a0) - (ph.g[k] || 0);
    let x = 0;
    if (left > 0) {
      const f =
        (o.focus === 'Athleticism' && k !== 'endu') || (o.focus === 'Conditioning' && k === 'endu')
          ? 1.5
          : o.focus === 'Rebounding' && k === 'stre'
            ? 1.2
            : 1;
      x = Math.min(
        left,
        Math.min(YEAR_CAP[k], d.cap[k] * Math.max(0, Y(a) - Y(a + 1)) * f * (0.85 + o.work / 333) * (0.5 + o.rnd())) * frac,
      );
      x = limitGrowth(p, k, ratingGrowthGain(p.r[k] + (p.rx?.[k] || 0), x, p.gen === k));
      if (!o.dry) ph.g[k] = +((ph.g[k] || 0) + x).toFixed(3);
    }
    const t = k === 'stre' ? a - 31 : k === 'endu' ? a - 28 : a - (o.pk ?? d.athPeak);
    // (2026-10-28: speed, burst and leap fall in proportion to how much he has: an explosive athlete loses more than a shooter who never had much)
    if (t >= 0) x -= (k === 'stre' ? pace('stre', t) : k === 'endu' ? pace('endu', t) : pace('body', t) * athF(p, k)) * o.slow * frac;
    out[k] = x;
  });
  return out;
}
// A young player's body arrives ahead of his game: athletes come into the league close to the speed
// and leaping they'll have at their peak, while their skills have most of the way to go. So a new young
// player's physical ratings start about where his peak would put them (less what his
// frame still adds), and his skills start lower by the same weight: his overall doesn't change. `room`:
// how much his overall is expected to grow (potential − overall).
export function bodyAhead(p: any, room: number) {
  if (!(room > 0) || !p.r) return;
  const d = devProfile(p),
    { W } = ownWeights(p),
    sh: Record<string, number> = {};
  BODY.forEach(k => {
    const raw = cl(room - d.cap[k] * YOUTH[k](p.age), 0, 30);
    sh[k] = Math.round(cl(Math.max(p.r[k], softBodyTop(p.r[k] + raw)), 4, RMAX)) - p.r[k];
  });
  const down = BODY.reduce((a, k) => a + W[k] * sh[k], 0) / SKILLS.reduce((a, k) => a + W[k], 0);
  BODY.forEach(k => (p.r[k] += sh[k]));
  SKILLS.forEach(k => (p.r[k] = Math.round(cl(p.r[k] - down, 4, RMAX))));
}
// The overall change a set of rating changes makes.
export function ovrDelta(p: any, dl: Record<string, number>) {
  const { W } = ownWeights(p);
  let x = 0;
  for (const k in dl) x += (W[k] ?? 0) * dl[k];
  return x;
}
// Add rating changes through the hidden decimals (whole points land on the rating).
export function applyChange(p: any, dl: Record<string, number>) {
  p.rx = p.rx || {};
  for (const k in dl) {
    if (k === 'hgt' || !dl[k]) continue;
    const x = (p.rx[k] || 0) + limitGrowth(p, k, dl[k]),
      whole = Math.trunc(x + Math.sign(x) * 1e-9),
      r = p.r[k] + whole,
      floor = r < 4 ? Math.min(4, Math.floor(ratingLimit(p, k))) : 4;
    if (r > RMAX || r < floor) {
      p.r[k] = cl(r, floor, RMAX);
      p.rx[k] = 0;
    } else {
      p.r[k] = r;
      p.rx[k] = +(x - whole).toFixed(4);
    }
  }
}
// One stretch of development: the body on its own track, then the rest of the overall change (target)
// spread across his skills. Body growth never pulls his skills down; body decline is part of the target.
// Aging, skill by skill (2026-10-28), per year (frac: part of one). Like the body, each kind of skill has its own clock:
//  • dunks and blocks ride on his legs: they start to fall at his athletic peak (27–29);
//  • finishing inside, rebounding and steals half a year after it;
//  • defending the perimeter slips a little from then on, and goes fast from the age the shot goes: real players keep theirs until
//    about 33, and from 34 on it's about 6 points under what's usual with the rest of their game;
//  • passing, the handle, the mid-range game and boxing out slip a little from then on, because he gets by his man less;
//  • defending the paint holds as long as the shot, then fades at little more than half its pace: size and strength stay;
//  • the shot (threes and free throws) holds until 31–33 (his own age, `hold`), and then all of these fall gently;
//  • feel for the game (offensive IQ, and Defensive IQ twice as fast) inches up from 28 until then, never past his true potential,
//    and goes last, reading the play on defense slowest of all: that's how old defenders get by.
// So an old shooter stays useful and an old athlete falls off. `slow`: work ethic, professionalism and coaching.
//
// AGING is the pace, points a year: [at the start, more each year after]. 2026-12-27: fitted to how NBA players' value changes with age
// (BPM of everybody since 1985, those who lost their place included): his overall falls about .6 at 28, 1 at 30, 1.5 at 33, 2 at 36 and
// 2.5 at 38. Until then he held on too long and then fell off a cliff: hardly a point before 31, 3 to 4 a year from 35, stars 4 to 6.
export const AGING: Record<'body' | 'endu' | 'stre' | 'air' | 'legs' | 'craft' | 'touch' | 'iq' | 'iqUp', [number, number]> = {
  body: [2.6, 0.35], // speed, burst and leaping, in proportion to how much of them he has
  endu: [1.4, 0.4], // from 28
  stre: [0.4, 0.35], // from 31
  air: [2, 0.3],
  legs: [1.7, 0.25],
  craft: [1.2, 0], // until `hold`
  touch: [1.7, 0.32], // from `hold`, craft too
  iq: [1.4, 0.44],
  iqUp: [0.2, 0],
};
const pace = (k: keyof typeof AGING, t: number) => (t >= 0 ? AGING[k][0] + AGING[k][1] * t : 0);
export const holdAge = (p: any) => +(31 + 2 * mulberry32(((p.id * 3266489917) ^ 0x401d) >>> 0)()).toFixed(1);
export function skillAging(p: any, frac: number, slow = 1, seen?: { pk: number; hold: number }): Record<string, number> {
  const out: Record<string, number> = {};
  if (p.godPot != null && p.dv0?.n) return out; // God Mode's plan for a veteran: no aging while it runs
  const a = p.age,
    peak = seen?.pk ?? devProfile(p).athPeak, // seen: the ages a projection uses instead of his hidden ones
    hold = seen?.hold ?? holdAge(p),
    ath = athF(p), // the more of an athlete he is, the more he has to lose
    lose = (keys: string[], x: number) => keys.forEach(k => (out[k] = -x * slow * frac));
  lose(['dnk', 'blk'], pace('air', a - peak) * ath);
  lose(['ins', 'lay', 'stl', 'reb'], pace('legs', a - peak - 0.5) * Math.sqrt(ath));
  lose(['pdef'], (a < hold ? 0.4 : 1.1) * pace('legs', a - peak - 0.5) * Math.sqrt(ath));
  lose(['idef'], 0.6 * pace('touch', a - hold));
  lose(['tp', 'ft'], pace('touch', a - hold));
  lose(['fg', 'pss', 'drb', 'box'], a >= hold ? pace('touch', a - hold) : pace('craft', a - peak));
  if (a >= 28 && a < hold) {
    out.oiq = AGING.iqUp[0] * (0.6 + (p.pers?.work ?? 50) / 125) * frac;
    out.diq = 2 * out.oiq;
  } else {
    lose(['oiq'], pace('iq', a - hold));
    lose(['diq'], 0.4 * pace('iq', a - hold)); // what age takes from his defense shows in Perimeter and Interior Defense, blocks and steals
  }
  ['oiq', 'diq'].forEach(k => {
    if (out[k] > 0) out[k] = ratingGrowthGain(p.r[k] + (p.rx?.[k] || 0), out[k], p.gen === k);
  });
  return out;
}
export function develop(p: any, target: number, frac: number, o: BodyOpts & WeightOpts): Record<string, number> {
  const body = bodyChange(p, frac, o);
  BODY.forEach(k => {
    const v = p.r[k] + ((p.rx || {})[k] || 0);
    if (body[k] > 0) body[k] = limitGrowth(p, k, body[k]);
  });
  let bo = ovrDelta(p, body);
  if (target >= 0 && bo > target && bo > 0) {
    const f = target / bo;
    BODY.forEach(k => (body[k] = (body[k] || 0) * f));
    bo = target;
  } // at his true potential the body stops growing too
  const rest = target >= 0 ? Math.max(0, target - bo) : target - bo;
  const sk = skillChange(p, rest, skillWeights(p, o), frac);
  // Aging on top (skillAging); feel for the game only grows while there's room under his true potential.
  const ag = skillAging(p, frac, o.slow);
  const iqUp = (ag.oiq || 0) > 0 ? ovrDelta(p, { oiq: ag.oiq, diq: ag.diq }) : 0;
  if (iqUp > 0) {
    const room = Math.max(0, (p.tpot ?? 99) - ovrExact(p) - ovrDelta(p, { ...body, ...sk })),
      f = Math.min(1, room / iqUp);
    ag.oiq *= f;
    ag.diq *= f;
  }
  Object.keys(ag).forEach(k => (sk[k] = (sk[k] || 0) + ag[k]));
  Object.keys(sk).forEach(k => (sk[k] = limitGrowth(p, k, sk[k])));
  return { ...body, ...sk };
}

// The coaching budget's effect: diminishing returns, at most +12% growth at the maximum ($40M) and −9%
// at the minimum ($5M); it slows aging by a little less. A multiplier, never flat points: good coaching
// helps a player reach his ceiling, it doesn't raise it.
export function coachMult(budget = 18) {
  const c = cl((budget - 18) / 22, -0.6, 1);
  return c >= 0 ? 1 + (0.12 * (1 - Math.exp(-2.5 * c))) / (1 - Math.exp(-2.5)) : 1 + 0.15 * c;
}
export const coachAging = (m: number) => 1 - (m - 1) * 0.6;

// What his coaching staff can tell you about how he develops (exact: God Mode adds the hidden numbers).
export function devOutlook(p: any, exact: boolean): [string, string][] {
  const d = devProfile(p),
    L = (g: string) => GROUPS[g].label,
    a = p.age,
    out: [string, string][] = [];
  const top = Object.keys(d.aff).sort((x, y) => d.aff[y] - d.aff[x]),
    f = (g: string) => d.aff[g];
  out.push([
    'Growth goes to',
    f(top[0]) >= 1.6 * f(top[1])
      ? 'Mostly ' + L(top[0]) + ' (a specialist)'
      : f(top[4]) >= 0.7 && f(top[0]) <= 1.35
        ? 'A little of everything (well-rounded)'
        : f(top[1]) >= 1.15 * f(top[2])
          ? L(top[0]) + ' and ' + L(top[1])
          : L(top[0]) + ', then ' + L(top[1]),
  ]);
  out.push(['Slowest to grow', L(d.low)]);
  const ph = p.ph || { a0: a, g: {} },
    left = (k: string) => d.cap[k] * YOUTH[k](ph.a0) - (ph.g[k] || 0);
  const quick = ['spd', 'acc', 'jmp'].some(k => left(k) > 0.5 && YOUTH[k](a) > 0),
    strong = left('stre') > 1 && YOUTH.stre(a) > 0;
  out.push([
    'Body',
    a >= d.athPeak
      ? 'Past his athletic peak: speed and leaping are going'
      : quick
        ? 'Still getting a little quicker; ' + (strong ? 'filling out' : 'close to his full strength')
        : strong
          ? 'Quickness is set; still filling out'
          : a >= d.athPeak - 1.5
            ? 'At his athletic peak'
            : 'Physically mature',
  ]);
  out.push(['Work ethic', workLabel(p.pers?.work ?? 50)]);
  if (exact)
    out.push([
      'Hidden profile',
      Object.keys(d.aff)
        .map(g => L(g) + ' ' + d.aff[g].toFixed(2))
        .join(' · ') +
        ' · athletic peak ' +
        d.athPeak +
        ' (dunks and blocks fall from then) · shot holds to ' +
        holdAge(p) +
        ' · frame left: ' +
        BODY.map(k => k + ' +' + Math.max(0, left(k)).toFixed(1)).join(', ') +
        ' · work ' +
        (p.pers?.work ?? 50),
    ]);
  return out;
}
