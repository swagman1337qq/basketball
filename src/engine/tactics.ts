// Tactics: how a team plays, and what every setting does in the game engine (sim.ts applies the effects each trip).
//
// Four settings are a club's own style, "How we play" on the Roster page (STYLE): pace, offense, lineup and focus. Each is
// the coaching staff's call until you pick an option. Everything else is always the staff's (coach.ts), because it follows
// the opponent, who is on the floor and the score: the defense, the press, rebounding, fouling and crunch time.
// (Until 2026-12-26 a Tactics page had nine settings with 50 options, and one offense was best for 27 of 30 teams.)
//
// Every option is a trade-off: it helps one thing and costs another, and shots a team forces beyond its natural mix go in a
// little less often. An offense pays off with the players it leans on (offenseWorth) and costs a little without them.
//
// Sources for the behaviour: pick-and-roll coverages (drop protects the rim and concedes
// pull-up mid-range; switching removes open threes but creates mismatches; blitzing forces
// turnovers but leaks weak-side shooters), zones (league-wide, zones give up about 0.05 more
// points per possession than man-to-man, invite threes and lose rebounds), junk defenses (the
// Raptors' 2019 box-and-one on Stephen Curry), the offensive rebounding vs transition defense
// trade-off, and the NBA's 2016 rule that an intentional foul away from the ball in the last
// two minutes of any quarter gives a free throw and the ball.

import { interiorD, perimD } from './defense';

type Z = 'rim' | 'mid' | 'c3' | 'atb';
const ZS: Z[] = ['rim', 'mid', 'c3', 'atb'];
export type Pace = 'Very slow' | 'Slow' | 'Normal' | 'Fast' | 'Very fast'; // the two extremes only late in a game (coach.ts)
export type Offense = 'Balanced' | 'Ball movement' | 'Pick and roll' | 'Threes' | 'Inside';
export type LineupStyle = 'Normal' | 'Small ball' | 'Two big men';
export type Focus = 'Balanced' | 'Offense first' | 'Defense first';
export type Defense =
  | 'Man' // everyone guards his man, nothing given up on purpose
  | 'Switch' // takes away threes; big men who can't guard outside get attacked, and rim protectors leave the rim
  | 'Drop' // the big protects the rim and concedes the pull-up
  | 'Hedge' // the big jumps out and races back
  | 'Blitz' // two defenders on the ball handler
  | 'Ice' // pick and rolls forced to the baseline
  | 'Aggressive' // denies passes and gambles for steals
  | 'Pack line' // everyone inside 16 feet
  | '2-3 zone'
  | '3-2 zone'
  | 'Matchup zone'
  | 'Box-and-one' // junk defenses, for a game plan: a chaser on their only scorer,
  | 'Wall' // all five in the paint against a star who can't shoot,
  | 'Triangle-and-two'; // or chasers on their only two scorers
export interface Tactics {
  pace?: Pace;
  off?: Offense;
  lineup?: LineupStyle;
  focus?: Focus;
  def?: Defense;
  press?: 'Off' | 'Full-court man';
  reb?: 'Crash the glass' | 'Balanced' | 'Get back';
  foul?: 'Normal' | 'Hack-a-Shaq';
  clutch?: 'Motion' | 'Isolate the star' | 'Pick and roll';
}

// "How we play": what you can set yourself, in plain words.
export type StyleKey = 'pace' | 'off' | 'lineup' | 'focus';
export const STYLE: { k: StyleKey; label: string; opts: { v: string; desc: string }[] }[] = [
  {
    k: 'pace',
    label: 'Pace',
    opts: [
      { v: 'Slow', desc: 'Use the clock: about 6% fewer possessions and lower scores.' },
      { v: 'Normal', desc: 'The league’s usual speed.' },
      { v: 'Fast', desc: 'Push the ball: about 6% more possessions and higher scores.' },
    ],
  },
  {
    k: 'off',
    label: 'Offense',
    opts: [
      { v: 'Balanced', desc: 'A bit of everything. It works with any roster.' },
      { v: 'Ball movement', desc: 'Passing and cutting: more assists, and everybody shoots. Needs five who pass and read the game well.' },
      {
        v: 'Pick and roll',
        desc: 'Your best ball handler and a big man, every trip. Needs a handler who can score and a big who finishes.',
      },
      { v: 'Threes', desc: 'Everybody spreads out: many more threes. Needs shooters, all five of them.' },
      { v: 'Inside', desc: 'Through your big men: more shots at the rim and free throws, fewer threes. Needs a big who can score.' },
    ],
  },
  {
    k: 'lineup',
    label: 'Lineup',
    opts: [
      { v: 'Normal', desc: 'One or two big men, as the minutes fall.' },
      {
        v: 'Small ball',
        desc: 'One big man at a time, as long as the guards and wings last. Good when you have only one or two worth playing.',
      },
      { v: 'Two big men', desc: 'Two big men together, as long as their minutes last. Good when you have three worth playing.' },
    ],
  },
  {
    k: 'focus',
    label: 'Focus',
    opts: [
      { v: 'Balanced', desc: 'The same effort at both ends.' },
      { v: 'Offense first', desc: 'Save energy on defense for scoring: more points at both ends.' },
      { v: 'Defense first', desc: 'Grind on defense: fewer points at both ends.' },
    ],
  },
];
export const STYLE_KEYS = STYLE.map(g => g.k);
export const TAC_DEFAULT: Required<Tactics> = {
  pace: 'Normal',
  off: 'Balanced',
  lineup: 'Normal',
  focus: 'Balanced',
  def: 'Man',
  press: 'Off',
  reb: 'Balanced',
  foul: 'Normal',
  clutch: 'Motion',
};

// A club from before 2026-12-26 had all nine settings, a mode (the staff runs everything, nothing, or what's ticked) and
// presets for late leads. What its GM had set himself among the four that are still his stays, as the nearest option there is
// now; the staff takes the rest.
const NOW: Record<StyleKey, Record<string, string>> = {
  pace: { Average: 'Normal', Balanced: 'Normal', 'Very slow': 'Slow', 'Very fast': 'Fast', 'Seven seconds or less': 'Fast' },
  off: {
    Motion: 'Ball movement',
    Princeton: 'Ball movement',
    Flex: 'Ball movement',
    Isolation: 'Pick and roll',
    'Dribble drive': 'Threes',
    'Pace and space': 'Threes',
    Moreyball: 'Threes',
    Perimeter: 'Threes',
    'Post-up': 'Inside',
    Triangle: 'Inside',
  },
  lineup: { Standard: 'Normal', 'Twin towers': 'Two big men' },
  focus: {},
};
export function ownStyle(club: any, staffPicks = false) {
  if (!club || typeof club !== 'object') return;
  const old = club.tactics || {},
    before = 'def' in old || 'tacMode' in club, // (nine settings: a club from before)
    mode = club.tacMode || 'ai',
    out: Record<string, string> = {};
  for (const g of STYLE) {
    const mine = !before || mode === 'manual' || (mode === 'mix' && club.tacAI?.[g.k] === false),
      v = NOW[g.k][old[g.k]] ?? old[g.k];
    if (mine && !(before && staffPicks) && g.opts.some(o => o.v === v)) out[g.k] = v;
  }
  club.tactics = out;
  delete club.tacMode;
  delete club.tacAI;
  delete club.situ;
}

// ── Offenses and the players they need ──────────────────────────────────────────────────────
// What each offense leans on, as one number (on the ratings' scale) for five players.
export type Lean = Exclude<Offense, 'Balanced'>;
export const LEANS: Lean[] = ['Ball movement', 'Pick and roll', 'Threes', 'Inside'];
const avgOf = (ps: any[], f: (p: any) => number) => (ps.length ? ps.reduce((a, p) => a + f(p), 0) / ps.length : 50);
// What big men can do out on the floor (50 is usual).
export const outsideOf = (bigs: any[]) => avgOf(bigs, p => perimD(p.r));
// What switching everything gives up at the rim, in make chance (2026-12-28): the big men end up on the ball, so what they lack
// out there, and the best of them isn't at the rim (67 is usual). Before this only their speed counted.
export const SWITCH = { rim: 0.01, out: 0.0008, in: 0.0004 };
export const switchCost = (bigs: any[]) =>
  SWITCH.rim + SWITCH.out * (50 - outsideOf(bigs)) + SWITCH.in * (bigs.length ? Math.max(...bigs.map(p => interiorD(p.r))) - 67 : 0);
// The pick and roll's two men: the best ball handler, and the best finisher among the other bigs (among the other four when
// the ball handler is the only big).
export function pickAndRollMen(five: any[]) {
  const handler = five.reduce((a, p) => (p.r.drb + p.r.pss > a.r.drb + a.r.pss ? p : a), five[0]),
    mates = five.filter(p => p !== handler),
    bigs = mates.filter(p => p.grp === 'B'),
    fin = (p: any) => p.r.dnk + (p.r.lay ?? p.r.dnk);
  return { handler, roller: (bigs.length ? bigs : mates).reduce((a, p) => (fin(p) > fin(a) ? p : a)) };
}
export function leanOf(off: Lean, five: any[]): number {
  if (off === 'Ball movement') return avgOf(five, p => p.r.pss * 0.5 + p.r.oiq * 0.5);
  if (off === 'Pick and roll') {
    const { handler: h, roller: b } = pickAndRollMen(five);
    return (h.r.drb + h.r.pss) * 0.175 + (h.r.fg + h.r.tp) * 0.125 + (b.r.dnk + (b.r.lay ?? b.r.dnk)) * 0.2;
  }
  if (off === 'Threes') {
    // Two who can't shoot are enough to clog the lane.
    const t = five.map(p => p.r.tp).sort((a, b) => a - b);
    return avgOf(five, p => p.r.tp) * 0.7 + (t[0] + (t[1] ?? t[0])) * 0.15;
  }
  // Inside: the big who gets the ball, and a little the other one.
  const bigs = five.filter(p => p.grp === 'B'),
    x = (bigs.length ? bigs : five).map(p => p.r.ins * 0.65 + p.r.stre * 0.2 + (p.r.lay ?? p.r.dnk) * 0.15).sort((a, b) => b - a);
  return x[0] * 0.7 + (x[1] ?? x[0] - 12) * 0.3 - (bigs.length ? 0 : 10);
}
// A rotation (most minutes first) as the floor sees it: about two thirds of a game with the five who play most, a third with
// the 4th to 8th.
export const rotationLean = (off: Lean, rot: any[]) =>
  rot.length < 8 ? leanOf(off, rot.slice(0, 5)) : 0.65 * leanOf(off, rot.slice(0, 5)) + 0.35 * leanOf(off, rot.slice(3, 8));
// The league's typical team and the spread around it (norms.ts), so an offense suits about as many teams in any league and year.
export type LeanNorms = Record<Lean, [mean: number, sd: number]>;
export const LEAN_TYPICAL: LeanNorms = { 'Ball movement': [57, 3.6], 'Pick and roll': [65.5, 4], Threes: [52.5, 5], Inside: [64.5, 7] };
export function leanNorms(rotations: any[][]): LeanNorms {
  const out: any = {};
  for (const off of LEANS) {
    const xs = rotations.filter(r => r.length >= 5).map(r => rotationLean(off, r));
    if (xs.length < 8) {
      out[off] = LEAN_TYPICAL[off];
      continue;
    }
    const m = xs.reduce((a, b) => a + b, 0) / xs.length,
      sd = Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / xs.length);
    out[off] = [+m.toFixed(2), +Math.max(LEAN_TYPICAL[off][1] * 0.6, sd).toFixed(2)];
  }
  return out;
}
// How far these players are from a typical team in what the offense leans on, in standard deviations.
const suits = (off: Lean, lean: number, n?: LeanNorms | null) => {
  const [m, sd] = (n || LEAN_TYPICAL)[off] || LEAN_TYPICAL[off];
  return Math.max(-2.5, Math.min(2.5, (lean - m) / sd));
};
// What each offense does for a team by itself (its shots, its passing, who takes them): points per 100 possessions against
// Balanced for a typical team (`by`), and how much of the players' part is in there already (`per`, for one standard deviation).
// Measured over 200,000 games (2026-12-26, scripts/measureTactics.mts). The engine adds the rest to every shot, so in
// games an offense is worth what offenseWorth says: `gain` for every standard deviation, less `cost` for giving up the balance.
// Substitutions even out the five on the floor: they are `floor.k` as far from typical as their rotation, and a little below it.
export const OFFENSE = {
  gain: 0.6,
  cost: 0.2,
  pct: 0.0083, // a point per 100 possessions, on every shot's chance to go in
  floor: { k: 0.8, below: 0.13 },
  own: {
    'Ball movement': { by: 0.66, per: 0.03 },
    'Pick and roll': { by: -0.33, per: -0.04 },
    Threes: { by: 0.08, per: 0.14 },
    Inside: { by: -0.37, per: -0.06 },
  } as Record<Lean, { by: number; per: number }>,
};
// What an offense is worth to a rotation (most minutes first), in points per 100 possessions against a balanced one.
export const offenseWorth = (off: Offense, rot: any[], n?: LeanNorms | null) =>
  off === 'Balanced' || rot.length < 5 ? 0 : OFFENSE.gain * suits(off, rotationLean(off, rot), n) - OFFENSE.cost;

// ── Engine effects ──────────────────────────────────────────────────────────────────────────
// Per possession, from the offense's and the defense's tactics and the ten players on the floor.
export interface TacFx {
  dt: number;
  tov: number;
  nsf: number;
  trip: number;
  ast: number;
  orb: number;
  useExp: number;
  prof: Partial<Record<Z, number>>;
  pct: Record<Z, number>;
  use: Map<any, number>;
  pctP: Map<any, number>;
}
const add = (o: Record<Z, number>, d: Partial<Record<Z, number>>, k = 1) => {
  for (const z of ZS) if (d[z]) o[z] += d[z]! * k;
};
const mul = (o: Partial<Record<Z, number>>, d: Partial<Record<Z, number>>) => {
  for (const z of ZS) if (d[z]) o[z] = (o[z] ?? 1) * d[z]!;
};

// What a lineup style adds per possession beyond the players it puts on the floor (2026-12-24). Their own ratings already
// decide who rebounds, protects the rim and spaces the floor, so these stay small and cut both ways: small ball opens the
// lane and the arc and switches out to shooters, for a few more rebounds and layups given up. Two big men own the glass, but
// only a team that can keep two on the floor plays well that way: with one out there (`short`), what was drawn up for both
// comes apart. So each depends on the players (2026-12-26, fitsOf): small ball suits a team with one good big man, two big
// men a team with three.
export type LineupFx = Partial<Record<Z, number>> & { orb?: number; dt?: number };
export const LINEUP_FX: Record<'off' | 'def', Record<string, LineupFx>> = {
  off: {
    'Small ball': { orb: -0.005, rim: 0.01, c3: 0.005, atb: 0.005, dt: 0.97 },
    'Two big men': { orb: 0.011, rim: 0.003, atb: -0.003 },
    short: { rim: -0.0085, mid: -0.0085, c3: -0.0085, atb: -0.0085 },
  },
  def: {
    'Small ball': { orb: 0.004, rim: 0.002, c3: -0.007, atb: -0.007 },
    'Two big men': { orb: -0.01, rim: -0.006, c3: 0.002, atb: 0.002 },
    short: { rim: 0.0085, mid: 0.0085, c3: 0.0085, atb: 0.0085 },
  },
};
// The style five men play: small ball with two big men out there is just basketball.
const lineupPlayed = (l: string | undefined, bigs: number) =>
  l === 'Two big men' ? (bigs > 1 ? l : 'short') : l === 'Small ball' && bigs > 1 ? '' : (l ?? '');

// The Pick and roll offense runs through two men: the ball handler and the roll man end more of its trips (their share of
// the shots, before the five on the floor are weighed against each other). From 2026-11-30 to 2026-12-24 these sat inside a
// comment, so the play gave them nothing (scripts/pickAndRoll.mts watches it).
export const PNR_USE = { handler: 1.2, roller: 1.15 };
// Ball movement evens out who ends the trips (everybody's share to this power); Inside gives its big men more of them.
export const MOVE_USE = 0.75,
  INSIDE_USE = 1.35;

// On every shot of a game between teams with a plan, so that a league scores as much as with the nine settings of the old
// Tactics page (2026-12-26: without it .4 points a game less, 45.9% from the field instead of 46.3%). A league's own correction
// (Game.leagueDrift) only starts in its second season.
export const PLAN_PCT = 0.003;

export function tacticEffects(
  tO: Tactics,
  tD: Tactics,
  onO: any[],
  onD: any[],
  useOf: (p: any) => number,
  leans?: LeanNorms | null,
): TacFx {
  const fx: TacFx = {
    dt: 1,
    tov: 0,
    nsf: 1,
    trip: 1,
    ast: 1,
    orb: 0,
    useExp: 1,
    prof: {},
    pct: { rim: PLAN_PCT, mid: PLAN_PCT, c3: PLAN_PCT, atb: PLAN_PCT },
    use: new Map(),
    pctP: new Map(),
  };
  const um = (p: any, x: number) => fx.use.set(p, (fx.use.get(p) ?? 1) * x),
    pm = (p: any, x: number) => fx.pctP.set(p, (fx.pctP.get(p) ?? 0) + x);
  const byUse = onO.slice().sort((a, b) => useOf(b) - useOf(a)),
    star = byUse[0];
  const oiq = avgOf(onO, p => p.r.oiq),
    bigsO = onO.filter(p => p.grp === 'B'),
    bigsD = onD.filter(p => p.grp === 'B');

  // Pace (the offense's clock).
  if (tO.pace === 'Very slow') fx.dt *= 1.13;
  if (tO.pace === 'Slow') fx.dt *= 1.06;
  if (tO.pace === 'Fast') fx.dt *= 0.94;
  if (tO.pace === 'Very fast') {
    fx.dt *= 0.88;
    mul(fx.prof, { rim: 1.06, atb: 1.06, mid: 0.9 });
    fx.tov += 0.004;
  }

  // The offense: whose shots, from where, and how the ball moves.
  switch (tO.off) {
    case 'Ball movement':
      fx.ast *= 1.1;
      fx.useExp = MOVE_USE;
      fx.tov -= 0.003;
      fx.dt *= 1.03;
      break;
    case 'Pick and roll': {
      const { handler, roller } = pickAndRollMen(onO);
      um(handler, PNR_USE.handler);
      um(roller, PNR_USE.roller);
      mul(fx.prof, { rim: 1.12, mid: 1.05, atb: 1.03 }); // the roll man at the rim, pull-ups and kick-outs above the break
      break;
    }
    case 'Threes':
      mul(fx.prof, { atb: 1.25, c3: 1.3, mid: 0.7, rim: 0.9 });
      add(fx.pct, { rim: 0.006 }); // an open lane
      break;
    case 'Inside':
      mul(fx.prof, { rim: 1.2, mid: 1.15, atb: 0.8, c3: 0.85 });
      bigsO.forEach(p => um(p, INSIDE_USE));
      fx.trip *= 1.15;
      fx.ast *= 0.92;
      fx.dt *= 1.06;
      break;
  }
  // How well it suits the five on the floor (OFFENSE).
  if (tO.off && tO.off !== 'Balanced') {
    const o = OFFENSE.own[tO.off],
      s = (suits(tO.off, leanOf(tO.off, onO), leans) + OFFENSE.floor.below) / OFFENSE.floor.k,
      x = OFFENSE.pct * (-OFFENSE.cost - o.by + (OFFENSE.gain - o.per) * s);
    for (const z of ZS) fx.pct[z] += x;
  }
  // Lineup styles, on top of what the five players' own ratings already do (LINEUP_FX).
  const lo = LINEUP_FX.off[lineupPlayed(tO.lineup, bigsO.length)],
    ld = LINEUP_FX.def[lineupPlayed(tD.lineup, bigsD.length)];
  for (const l of [lo, ld])
    if (l) {
      fx.orb += l.orb ?? 0;
      add(fx.pct, l);
      if (l.dt) fx.dt *= l.dt;
    }
  // Big men who can't guard out on the floor can't stay with five players who drive and shoot.
  const out = outsideOf(bigsD);
  if (tO.lineup === 'Small ball' && bigsD.length) {
    const beaten = Math.max(-1, Math.min(1.5, (50.5 - out) / 7));
    add(fx.pct, { rim: 0.004 * beaten, atb: 0.002 * beaten });
  }

  // Defensive scheme (effects are on the offense's shots: minus helps the defense).
  const hgtD = avgOf(onD, p => p.r.hgt),
    diqD = avgOf(onD, p => p.r.diq);
  const zoneOrb = (x: number) => (fx.orb += x);
  switch (tD.def) {
    case 'Switch':
      add(fx.pct, { c3: -0.012, atb: -0.012, rim: switchCost(bigsD), mid: 0.004 });
      break;
    case 'Drop':
      add(fx.pct, { mid: 0.022, atb: 0.006, rim: -0.02 - 0.0003 * (avgOf(bigsD, p => p.r.hgt) - 60) });
      mul(fx.prof, { mid: 1.1 });
      break;
    case 'Hedge':
      fx.tov += 0.006;
      add(fx.pct, { atb: 0.006, c3: 0.004, mid: -0.006, rim: -0.004 - 0.0005 * (out - 50) });
      fx.nsf *= 1.05;
      break;
    case 'Blitz':
      fx.tov += 0.02;
      add(fx.pct, { c3: 0.02, atb: 0.015, rim: 0.006 });
      um(star, 0.8);
      fx.ast *= 1.08;
      fx.nsf *= 1.1;
      break;
    case 'Ice':
      add(fx.pct, { rim: -0.01, c3: -0.008, atb: 0.008, mid: 0.006 });
      break;
    case 'Aggressive':
      fx.tov += 0.016;
      fx.trip *= 1.15;
      fx.nsf *= 1.25;
      add(fx.pct, { rim: 0.006 });
      break;
    case 'Pack line':
      add(fx.pct, { rim: -0.018, mid: -0.004, c3: 0.01, atb: 0.01 });
      mul(fx.prof, { rim: 0.92, atb: 1.08, c3: 1.08 });
      fx.tov -= 0.006;
      fx.trip *= 0.9;
      fx.nsf *= 0.9;
      break;
    case '2-3 zone':
      mul(fx.prof, { rim: 0.85, c3: 1.15, atb: 1.12 });
      add(fx.pct, { rim: -0.02 - 0.0003 * (hgtD - 60), mid: 0.008, c3: 0.018, atb: 0.012 });
      zoneOrb(0.03);
      fx.trip *= 0.85;
      fx.nsf *= 0.85;
      fx.tov += 0.004;
      break;
    case '3-2 zone':
      mul(fx.prof, { c3: 0.9, atb: 0.85, rim: 1.1, mid: 1.1 });
      add(fx.pct, { atb: -0.012, c3: -0.008, mid: 0.006, rim: 0.01 });
      zoneOrb(0.015);
      break;
    case 'Matchup zone':
      fx.tov += 0.006;
      add(fx.pct, { c3: 0.005, atb: 0.005, rim: -0.012 });
      zoneOrb(0.012);
      break;
    case 'Box-and-one': {
      const second = byUse[1] || star,
        k = Math.max(0.15, Math.min(1, (useOf(star) / Math.max(0.01, useOf(second)) - 1.05) / 0.5)); // one lone scorer → works
      um(star, 1 - 0.45 * k);
      pm(star, -0.035 * k);
      onO.forEach(p => p !== star && pm(p, 0.006 + 0.012 * (1 - k)));
      add(fx.pct, { mid: 0.006 });
      zoneOrb(0.015);
      break;
    }
    case 'Wall': {
      const sTp = star.r.tp,
        k = Math.max(-0.6, Math.min(1, (58 - sTp) / 20)); // a downhill star who can't shoot → works
      pm(star, -0.03 * k);
      um(star, 1 - 0.12 * Math.max(0, k));
      onO.forEach(p => p !== star && pm(p, 0.008));
      add(fx.pct, { c3: 0.004, atb: 0.004 });
      break;
    }
    case 'Triangle-and-two':
      byUse.slice(0, 2).forEach(p => {
        um(p, 0.7);
        pm(p, -0.022);
      });
      byUse.slice(2).forEach(p => pm(p, 0.014));
      zoneOrb(0.015);
      break;
  }
  // Better defenders run any scheme a little better.
  if (tD.def && tD.def !== 'Switch' && tD.def !== 'Man') add(fx.pct, { rim: 1, mid: 1, c3: 1, atb: 1 }, -0.0002 * (diqD - 55));

  // Press (the defense's), scaled by how quick the pressing team is.
  const qk = (avgOf(onD, p => (p.r.spd + (p.r.acc ?? p.r.spd)) / 2) - 55) / 10;
  if (tD.press === 'Full-court man') {
    fx.tov += 0.004 + 0.003 * qk;
    fx.dt *= 1.03;
    add(fx.pct, { rim: -0.003 + 0.002 * -qk, mid: -0.006, c3: -0.005, atb: -0.005 }, 1);
    fx.nsf *= 1.12;
  }
  // Pressing all game tires your own legs on the other end.
  if (tO.press && tO.press !== 'Off') add(fx.pct, { rim: 1, mid: 1, c3: 1, atb: 1 }, -0.004 - 0.0004 * (55 - avgOf(onO, p => p.r.endu)));

  // Rebounding (offense's choice) and transition (the defense's "get back").
  if (tO.reb === 'Crash the glass') fx.orb += 0.04;
  if (tO.reb === 'Get back') fx.orb -= 0.03;
  if (tD.reb === 'Get back') {
    add(fx.pct, { rim: -0.012, atb: -0.003 });
    mul(fx.prof, { rim: 0.95 });
  }

  // Emphasis: effort moves from one end to the other, scaled by where the talent is.
  const oiqD = avgOf(onD, p => p.r.oiq);
  if (tO.focus === 'Offense first') {
    add(fx.pct, { rim: 1, mid: 1, c3: 1, atb: 1 }, (0.008 * oiq) / 55);
    fx.dt *= 0.98;
  }
  if (tO.focus === 'Defense first') add(fx.pct, { rim: 1, mid: 1, c3: 1, atb: 1 }, (-0.0068 * oiq) / 55);
  if (tD.focus === 'Offense first') add(fx.pct, { rim: 1, mid: 1, c3: 1, atb: 1 }, (0.008 * diqD) / 55);
  if (tD.focus === 'Defense first') add(fx.pct, { rim: 1, mid: 1, c3: 1, atb: 1 }, (-0.008 * diqD) / 55 + 0 * oiqD);
  return fx;
}

// ── How well the staff's settings suit a roster ─────────────────────────────────────────────
// Every option of a setting for the top eight players (most minutes first), roughly in points per 100 possessions against
// the plain one; the lineup's come true in games (scripts/measureTactics.mts). The coaches pick by them (coach.ts), and the
// offense by offenseWorth.
export interface Fits {
  def: Partial<Record<Defense, number>>;
  reb: Record<string, number>;
  lineup: Record<LineupStyle, number>;
  focus: Record<Focus, number>;
}
// The minutes a team's big men have in its plan, of a game's 240: from tonight's targets, or for players without any (most
// minutes first) what their place in a rotation usually gets.
const PLACE = [36, 34, 32, 30, 27, 22, 18, 14, 9, 5];
export function bigMinutes(men: any[]): number {
  const min = men.map((p, i) => p.target ?? PLACE[i] ?? 0),
    all = min.reduce((a, m) => a + m, 0);
  return all ? (240 * men.reduce((a, p, i) => a + (p.grp === 'B' ? min[i] : 0), 0)) / all : 0;
}
export function fitsOf(top: any[], bigs48 = bigMinutes(top)): Fits {
  const av = (k: string) => avgOf(top, p => p.r[k] ?? 50),
    bigs = top.filter(p => p.grp === 'B'),
    bigAv = (k: string, d = 45) => (bigs.length ? avgOf(bigs, p => p.r[k] ?? 50) : d);
  const tp = av('tp'),
    spd0 = av('spd'),
    spd = (spd0 + av('endu')) / 2,
    oiq = av('oiq'),
    diq = av('diq'),
    hgt = av('hgt'),
    ape = avgOf(top, p => p.r.ape ?? 4),
    pdef = avgOf(top, p => p.r.pdef ?? p.r.diq - 6.5), // (a rotation has about 6.5 less of it than of Defensive IQ)
    perim = (pdef + 6.5 + spd0) / 2;
  const c = (x: number, m = 1.5) => Math.max(-m, Math.min(m, x));
  // A lineup style moves minutes between the big men and the rest (rotation.ts), so what decides is how many the big men have
  // in the coach's plan, which already says how good they are next to the guards and wings (2026-12-26, 35,000 games: how
  // good the second big man or the fifth wing is, the shooting and the rebounding add almost nothing to it).
  const x = bigs48 / 48;
  return {
    def: {
      Man: 0,
      Switch: c(((spd0 - 55) / 10) * 0.2 + (SWITCH.rim - switchCost(bigs)) * 70), // big men who can guard outside first
      Drop: c(((bigAv('hgt') - 62) / 10) * 0.3 + (((bigs.length ? avgOf(bigs, p => p.r.idef ?? p.r.diq + 5.5) : 50.5) - 60.5) / 10) * 0.2), // a rim protector
      Hedge: c(((outsideOf(bigs) - 51) / 10) * 0.5 + ((diq - 55) / 10) * 0.1),
      Ice: c(((diq - 55) / 10) * 0.3),
      'Pack line': c(((bigAv('hgt') - 60) / 10) * 0.2 + ((55 - perim) / 10) * 0.2),
      Aggressive: c(((pdef - 50.5) / 10) * 0.15 + ((diq - 57) / 10) * 0.15 + ((av('stl') - 55) / 10) * 0.3 + ((ape - 4) / 4) * 0.2), // gambling for steals: quick hands first
      Blitz: c(((diq - 57) / 10) * 0.3 + ((spd0 - 57) / 10) * 0.2),
      '2-3 zone': c(((hgt - 60) / 10) * 0.3 + ((55 - perim) / 10) * 0.3 - 0.1),
      '3-2 zone': c(((perim - 57) / 10) * 0.3 - 0.1),
      'Matchup zone': c(((diq - 58) / 10) * 0.3 - 0.05),
    },
    reb: {
      Balanced: 0,
      'Crash the glass': c(((av('reb') - 55) / 10) * 0.5 - ((spd - 55) / 10) * 0.1),
      'Get back': c(((55 - av('reb')) / 10) * 0.3 + ((spd - 55) / 10) * 0.1),
    },
    lineup: {
      Normal: 0,
      'Small ball': c(3.9 - 3.1 * Math.max(1, x), 3),
      'Two big men': c(2.4 * Math.min(1.8, x) - 3.55, 3),
    },
    focus: { Balanced: 0, 'Offense first': c(((oiq - diq) / 10) * 0.5), 'Defense first': c(((diq - oiq) / 10) * 0.5) },
  };
}

// What each option of "How we play" is worth to a rotation (most minutes first) against the plain one, in points per 100
// possessions, where it depends on the players; and in a word.
export const styleWorth = (top: any[], leans?: LeanNorms | null, bigs48?: number): Partial<Record<StyleKey, Record<string, number>>> => ({
  off: Object.fromEntries(LEANS.map(o => [o, offenseWorth(o, top, leans)])),
  lineup: fitsOf(top, bigs48).lineup,
});
export const fitWord = (worth: number | undefined) => (worth == null ? '' : worth >= 0.3 ? 'good fit' : worth <= -0.6 ? 'poor fit' : '');

// ── Practice reps ───────────────────────────────────────────────────────────────────────────
// A system is practised every day: players who play in it grow a little faster in the skills it
// uses (a team that lives on threes gets up thousands of them). Extra growth share per rating, on top of
// the training focus; only when a player is improving, and less for players who barely play.
const REPS: Record<string, Record<string, Record<string, number>>> = {
  pace: { Fast: { endu: 0.2, spd: 0.1 }, Slow: { oiq: 0.1 } },
  off: {
    'Ball movement': { pss: 0.25, oiq: 0.25 },
    'Pick and roll': { drb: 0.2, pss: 0.2, dnk: 0.15 },
    Threes: { tp: 0.35 },
    Inside: { ins: 0.35, stre: 0.15 },
  },
  lineup: { 'Small ball': { spd: 0.1, tp: 0.1 }, 'Two big men': { reb: 0.15, ins: 0.1 } },
  def: {
    Switch: { spd: 0.1, pdef: 0.15 },
    Drop: { idef: 0.15 },
    Hedge: { spd: 0.1, pdef: 0.1 },
    Blitz: { pdef: 0.1, diq: 0.05, acc: 0.15 },
    Ice: { pdef: 0.1, diq: 0.05 },
    Aggressive: { stl: 0.2, pdef: 0.1, acc: 0.15 },
    'Pack line': { idef: 0.1, diq: 0.1 },
    '2-3 zone': { idef: 0.05, diq: 0.05, reb: 0.1 },
    '3-2 zone': { pdef: 0.05, diq: 0.05, spd: 0.05 },
    'Matchup zone': { diq: 0.2 },
  },
  reb: { 'Crash the glass': { reb: 0.25, box: 0.2 }, 'Get back': { spd: 0.1 } },
};
export function tacticReps(t: Tactics | null | undefined): Record<string, number> {
  const out: Record<string, number> = {};
  if (t)
    for (const g in REPS) {
      const r = REPS[g][(t as any)[g]];
      if (r) for (const k in r) out[k] = (out[k] || 0) + r[k];
    }
  return out;
}
// How much of a system's reps a player can absorb in one rating (0.1–1): a skill he's already
// decent at grows with practice; one he has no feel for barely moves. Bigs have less touch from
// three and guards less size-based skill, whatever they practise.
export function repAffinity(p: any, k: string) {
  const cur = p.r?.[k] ?? 50,
    base = Math.max(0.1, Math.min(1, (cur - 30) / 35));
  const bodyCap =
    (k === 'tp' || k === 'drb' || k === 'pdef') && p.grp === 'B'
      ? 0.5
      : (k === 'ins' || k === 'reb' || k === 'box' || k === 'idef') && p.grp === 'G'
        ? 0.6
        : 1;
  return base * bodyCap;
}
