// Team rating and player badges.
//
// Team rating (0–100): the whole roster's overall ratings, weighted by how many minutes
// each slot plays in a normal rotation (best player 34 minutes … 10th man 6), so stars
// count most but depth still matters.
//
// Badges describe what a player does best. Each is earned at a rating threshold and
// upgrades Bronze → Silver → Gold → Hall of Fame every 6 points above it. They're drawn
// from the same ratings the game engine uses, so a badge always shows up in his play.
import { gapOf, jobGaps, JOBS_OF, playSize, type JobGap } from './jobs';

const W = [34, 33, 32, 30, 28, 24, 20, 17, 14, 6, 2, 1, 1, 1, 1];

export function teamRating(P: Record<number, any>, ids: number[]) {
  const o = ids.map(id => P[id]?.ovr ?? 0).sort((a, b) => b - a);
  let a = 0,
    w = 0;
  o.forEach((v, i) => {
    const k = W[i] ?? 0;
    a += v * k;
    w += k;
  });
  return w ? +(a / w).toFixed(1) : 0;
}

export interface Badge {
  key: string;
  name: string;
  desc: string;
  tier: number;
  tierName: string;
  color: string;
}
export const TIERS: [string, string][] = [
  ['Bronze', '#c08a55'],
  ['Silver', '#b9c3cf'],
  ['Gold', 'oklch(0.86 0.14 85)'],
  ['Hall of Fame', '#b99cff'],
];

type Def = [string, string, string, (p: any) => number | null, number?];
// [key, name, what it means, value (null = not eligible), threshold]. Every badge comes from ratings (or
// wingspan): cosmetic, it never changes a game, and a player only shows it if his ratings earn it.
const DEFS: Def[] = [
  ['sniper', 'Sniper', 'Knocks down threes at a high clip', p => p.r.tp, 64],
  ['stretch', 'Stretch Big', 'A big who pulls centers out to the three-point line', p => (p.grp === 'B' ? p.r.tp + 10 : null), 64],
  ['midrange', 'Mid-Range Maestro', 'Lethal pull-ups and turnarounds from 10–20 feet', p => p.r.fg, 64],
  [
    'tough',
    'Tough Shot Maker',
    'Contested, off-balance, off-the-glass: makes the shots nobody else can',
    p => (p.r.drb >= 70 ? (p.r.drb + p.r.fg + p.r.ins) / 3 + 4 : null),
    64,
  ],
  ['handles', 'Ankle Breaker', 'Elite handle that shakes defenders loose', p => p.r.drb, 68],
  ['flyer', 'High Flyer', 'Finishes above the rim', p => (p.r.jmp + p.r.dnk) / 2, 66],
  ['fast', 'Speed Demon', 'The fastest end-to-end players in the league', p => p.r.spd, 70],
  ['firststep', 'Blow-By', 'An explosive first step that beats defenders off the dribble', p => p.r.acc ?? null, 70],
  ['finisher', 'Crafty Finisher', 'Scoops, floaters and reverses: finishes around the rim without dunking', p => p.r.lay ?? null, 68],
  ['general', 'Floor General', 'Runs the offense and finds the open man', p => (p.r.pss + p.r.oiq) / 2, 64],
  [
    'lockdown',
    'Perimeter Lockdown',
    'Smothers ball handlers and wings',
    p => (p.grp !== 'B' ? (p.r.pdef ?? p.r.diq) * 0.7 + (p.r.spd + (p.r.acc ?? p.r.spd)) * 0.15 : null),
    60,
  ],
  [
    'rim',
    'Rim Protector',
    'Walls off the paint and blocks shots',
    p => (p.grp !== 'G' ? ((p.r.blk ?? p.r.hgt) + (p.r.idef ?? p.r.diq)) * 0.4 + p.r.hgt * 0.2 : null),
    63,
  ],
  ['swat', 'Shot Swatter', 'Sends shots into the stands', p => p.r.blk ?? null, 72],
  ['pickpocket', 'Pickpocket', 'Jumps passing lanes and strips ball handlers', p => p.r.stl ?? null, 68],
  [
    'anchor',
    'Defensive Anchor',
    'Always in the right spot: rotates on time, walls off drives, never gets caught out of position',
    p => p.r.diq,
    70,
  ],
  ['wall', 'Brick Wall', 'Bone-rattling screens and an immovable post', p => p.r.stre, 70],
  ['glass', 'Glass Cleaner', 'Owns the boards at both ends', p => p.r.reb, 66],
  ['boxout', 'Box-Out Beast', 'Seals his man every possession so teammates grab the rebound', p => p.r.box ?? null, 70],
  [
    'length',
    'Condor',
    'Freakish wingspan: contests shots and passing lanes other players can’t reach',
    p => {
      const m = String(p.hgt || '').match(/(\d+)\D+(\d+)/),
        h = m ? +m[1] * 12 + +m[2] : 0;
      return p.wing && h ? 58 + (p.wing - h) * 2 : null;
    },
    72,
  ],
  ['post', 'Post Scorer', 'Scores with his back to the basket', p => p.r.ins, 66],
  ['ft', 'Free Throw Ace', 'Automatic at the line', p => p.r.ft, 74],
  ['iron', 'Iron Man', 'Never tires; plays heavy minutes night after night', p => p.r.endu, 72],
  ['iq', 'Basketball Genius', 'Always in the right spot on both ends', p => (p.r.oiq + p.r.diq) / 2, 66],
  [
    'clutch',
    'Clutch Gene',
    'Wants the last shot, and has the poise and touch to make it',
    p => (p.pers?.clutch ? (p.intg?.poise ?? 50) * 0.45 + ((p.r.fg + p.r.ft) / 2) * 0.35 + p.r.oiq * 0.2 : null),
    64,
  ],
];

// A line of flavor for each badge: what it looks like on the floor.
export const BADGE_FLAVOR: Record<string, string> = {
  sniper: 'Give him a sliver of daylight and it’s already in the air. Defenses close out a step early and still get burned.',
  stretch: 'Drags the other team’s center out to the arc and leaves the paint wide open for everyone else.',
  midrange: 'The lost art. Two dribbles, elbow, rise, splash. Nobody wants to guard the pull-up.',
  tough: 'Fadeaways over two hands, reverses off the glass, one-legged floaters: the shot clock is never a problem.',
  handles: 'Crossovers that put defenders on the floor. Highlight reels follow him around.',
  flyer: 'Lobs thrown anywhere near the rim become dunks. Posters are a nightly risk for anyone in the way.',
  fast: 'Grab the rebound, blink, and he’s already at the other rim. Transition terror.',
  general: 'Directs traffic, sees passes before they open and makes four teammates better.',
  lockdown: 'Picks up full court, fights through every screen and makes stars work for every touch.',
  rim: 'Anything at the rim is contested. Drivers change their minds halfway through the lane.',
  swat: 'Times his jump perfectly. Drivers who see him coming float it early, and miss.',
  anchor: 'Talks, points and rotates before the pass is even thrown. The defense around him just works.',
  pickpocket: 'Quick hands in the passing lanes; careless dribblers get stripped and he’s off the other way.',
  wall: 'Screens that stop guards cold and a post nobody can move. Contact is his friend.',
  firststep: 'One hard dribble and he’s past you. Help defense has to rotate before the play even starts.',
  finisher: 'Doesn’t need to jump over anyone: touch off the glass, soft floaters and reverses on the other side of the rim.',
  boxout: 'Rarely leads the team in rebounds, but every one of his teammates does: his man never touches the ball.',
  length: 'Arms that go on forever. Shots that look open aren’t, and passing lanes close in a blink.',
  glass: 'Every miss is his. Second chances for his team, one-and-done for the other.',
  post: 'Back to the basket, drop steps and hook shots. Double-team him or pay for it.',
  ft: 'Money from the line. Foul him late and you’re just giving away points.',
  iron: 'Never seems to get tired. Heavy minutes, back-to-backs, overtime: same player every night.',
  iq: 'Always a step ahead: right rotation, right cut, right pass. Coaches love him.',
  clutch: 'Wants the ball with the game on the line, and the last shot tends to fall.',
};

// Every badge's bar sits this much above its listed threshold, so badges mark real standouts: bench
// players have none, starters one or two, All-Stars about five.
export const BADGE_SHIFT = 4;
export function badgesOf(p: any): Badge[] {
  if (!p?.r) return [];
  const out: (Badge & { m: number })[] = [];
  DEFS.forEach(([key, name, desc, f, th0 = 72]) => {
    const th = th0 + BADGE_SHIFT,
      v = f(p);
    if (v == null || v < th) return;
    const m = v - th,
      tier = Math.min(3, Math.floor(m / 6));
    out.push({ key, name, desc, tier, tierName: TIERS[tier][0], color: TIERS[tier][1], m });
  });
  return out
    .sort((a, b) => b.tier - a.tier || b.m - a.m)
    .map(({ m, ...b }) => {
      void m;
      return b;
    });
}
export const BADGE_LIST = DEFS.map(d => ({ key: d[0], name: d[1], desc: d[2] }));

// How much each rating counts toward a player's overall, by position group (G guards, W wings,
// B bigs): guards live on handle, passing and shooting; bigs on size, rebounding and rim
// protection. Used when a rating is edited in God Mode, so the overall moves with it. Height counts for
// a lot at every position (2026-10-12: 2.6 for guards and bigs, 2.2 for wings): with the same skills a 6′5″
// guard is about 2.5 better than a 6′0″ one, a 7′1″ center about 1.5 better than a 6′10″ one.
// 2026-10-16: weights measured from the engine itself. Each rating was nudged up or down for every rotation
// player in 160,000 simulated games (4 leagues) and the change in net points per 100 possessions per +10 was fit
// by regression for guards, wings and bigs; each weight is that value as a share of the group's total (1% floor,
// so every rating still counts a little). Defensive IQ, height, rebounding, endurance, box out, 3PT and Offensive IQ
// move the score most; steals and blocks measure at or below zero because raising them past Defensive IQ makes a
// player gamble (sim.ts gambleS/gambleB). Each group adds up to 100. Earlier (2026-10-15): Endurance counts for more (.6 → .95). Offensive and Defensive IQ count for more (a guard's OIQ 7.7% → 12.2% of his overall), shooting,
// finishing, blocks and steals a little less. OVR_W_V1 (before) and OVR_W_V2 (a first, smaller step the same day)
// and OVR_W_V3 (before endurance) are kept for the save migration (Game.load iqV).
// 2026-10-23: measured again (160,000 games, 4 leagues) after shot creation joined the engine (sim.ts creSkill /
// lineupCre): ball handling, burst, speed and Offensive IQ count for more (a guard's handle 1% → 8.5%), Defensive
// IQ, height and rebounding a little less. OVR_W_V5 / FEEL_W_V5 / OVR_ADJ_V6 are the weights before.
// 2026-11-01: measured again (150,000 games, 3 leagues, scripts/measureOvr.mts: every rotation player's ratings nudged
// ±5 at random each game, the margin regressed on them; ±0.03 per +10) after one-on-one defense, the pass that sets
// up a shot and steals and blocks that help (sim.ts): a guard's passing 3% → 8.5%, steals 1% → 5%, a big's blocks
// 1% → 6%, a wing's speed 3.5% → 9%; Feel 6 for every group. OVR_ADJ keeps each group's average overall where it was
// (half of all overalls move under 0.7, 5% more than 1.5). OVR_W_V6 / FEEL_W_V6 / OVR_ADJ_V7 are the weights before.
const OVR_W_V7: Record<string, Record<string, number>> = {
  G: {
    hgt: 8,
    stre: 2,
    spd: 5,
    acc: 7,
    jmp: 1,
    endu: 6.5,
    ins: 1.5,
    dnk: 1,
    lay: 1.5,
    ft: 2,
    fg: 1,
    tp: 7.5,
    oiq: 9,
    diq: 17,
    blk: 1,
    stl: 5,
    drb: 5.5,
    pss: 8.5,
    reb: 7.5,
    box: 1,
  },
  W: {
    hgt: 14.5,
    stre: 1,
    spd: 9,
    acc: 7.5,
    jmp: 2,
    endu: 6.5,
    ins: 5,
    dnk: 4,
    lay: 1,
    ft: 1,
    fg: 1.5,
    tp: 6,
    oiq: 7.5,
    diq: 13,
    blk: 3,
    stl: 1.5,
    drb: 3.5,
    pss: 2.5,
    reb: 3.5,
    box: 6,
  },
  B: {
    hgt: 20,
    stre: 3,
    spd: 5.5,
    acc: 5.5,
    jmp: 6,
    endu: 8.5,
    ins: 1,
    dnk: 1,
    lay: 1,
    ft: 1,
    fg: 1,
    tp: 5.5,
    oiq: 3,
    diq: 16,
    blk: 6,
    stl: 2,
    drb: 5,
    pss: 3.5,
    reb: 4.5,
    box: 1,
  },
};
// 2026-11-08: measured again (scripts/measureOvr.mts baseline, 160,000 games; scripts/ratingValues.json) after strength joined
// post defense and the glass and the usage penalty grew; 60% the measured shares, 40% the previous weights (as on
// 2026-11-05). Saves follow on load (Game.migrateOverallWeights); the weights before are in each save's db.ovrW.
// Before that, 2026-11-05: 75,000 controlled games with shot access, help defense, and type-specific finishing,
// blended 60% measured / 40% previous.
// The weights from 2026-11-05 to 2026-11-08: saves made then don't record theirs (db.ovrW), so Game.load starts them here.
export const OVR_W_V8: Record<string, Record<string, number>> = {
  G: {
    hgt: 8.1,
    stre: 1.5,
    spd: 6.5,
    acc: 7.7,
    jmp: 2.3,
    endu: 4.6,
    ins: 1.3,
    dnk: 1,
    lay: 5.1,
    ft: 1.5,
    fg: 2.7,
    tp: 6.9,
    oiq: 10.4,
    diq: 13.7,
    blk: 1.4,
    stl: 4.3,
    drb: 6.4,
    pss: 6,
    reb: 4.7,
    box: 3.9,
  },
  W: {
    hgt: 16.3,
    stre: 1,
    spd: 8.4,
    acc: 8.1,
    jmp: 1.4,
    endu: 7.1,
    ins: 2.6,
    dnk: 2.2,
    lay: 1,
    ft: 1.4,
    fg: 2.8,
    tp: 5.6,
    oiq: 6.2,
    diq: 11.9,
    blk: 6,
    stl: 2.2,
    drb: 4.9,
    pss: 5.5,
    reb: 2,
    box: 3.4,
  },
  B: {
    hgt: 18,
    stre: 2.5,
    spd: 3.8,
    acc: 6.4,
    jmp: 5.3,
    endu: 5.7,
    ins: 1.1,
    dnk: 1.1,
    lay: 1.1,
    ft: 1.1,
    fg: 1.7,
    tp: 7.1,
    oiq: 5.4,
    diq: 15.2,
    blk: 7.6,
    stl: 2.8,
    drb: 3.6,
    pss: 4.7,
    reb: 4.4,
    box: 1.4,
  },
};
export const OVR_ADJ_V9: Record<string, number> = { G: 1.37, W: 1.86, B: 2.25 };
export const FEEL_W_V8: Record<string, number> = { G: 6.3, W: 5.9, B: 6.6 };
// 2026-12-03: re-fitted from whole-player swap tests (each of 489 league players and 45 extreme builds started for a
// team in 4 leagues × 400 games; worth regressed on his ratings, Feel and wingspan with his personality as a control, held
// toward the per-rating values in scripts/ratingValues.json, its strength chosen by cross-validation). Guards half the
// re-fit, half the 2026-11-29 weights (the mix predicted best); wings and bigs the re-fit. Dunks count for more (a
// finisher's shot choices, free throws and usage follow them, which the nudge measurement holds fixed; with shot choices
// and free throw rate refreshed, OVR_TEN=2, it finds half the value), and so do a wing's 3PT, steals and speed and
// a big's height, free throws and passing; a guard's free throws, a wing's height, handle and passing, a big's 3PT, blocks
// and rebounding, and wingspan (WNG_W) for less. Predicts a player's worth in games better (cross-validated error 0.230 →
// 0.223 guards, 0.378 → 0.245 wings, 0.325 → 0.249 bigs; noise 0.15). Before: 2026-11-29, measured again after the
// lineup correction fell to 0.35 (sim.ts LINEUP). Saves follow on load (Game.migrateOverallWeights).
// 2026-12-24: one formula for every position (weightedOverall): the perimeter set below and the big one, the better of the
// two. Weights measured again after small ball and mid-range shooting were fixed in the engine (every rotation player's
// ratings nudged at random in 300,000 games of real and made-up leagues, the margin per 100 regressed on them), fitted together
// with 659 whole players who each took a starter's place on the same teams, rounded to halves with a 1% floor. A point costs
// the same at every position (+10 everywhere is worth 4.6–4.9 points per 100 to a guard, a wing, a forward or a center).
// Changed most: Dunks (6.6% of a wing's overall and 5.9% of a big's → 1% and 3%: the shots a player gets follow his body
// and style, not this rating), a big's blocks (3.5% → 6%) and passing (7% → 4.5%), a guard's handle and passing (−1.5
// each), threes, rebounding and free throws on the perimeter (+.5 to +2).
const PERIMETER_V10: Record<string, number> = {
  hgt: 7.9,
  stre: 2.1,
  spd: 5.8,
  acc: 5.8,
  jmp: 1,
  endu: 5.8,
  ins: 1,
  dnk: 1,
  lay: 5.8,
  ft: 4.2,
  fg: 1,
  tp: 8.9,
  oiq: 9.4,
  diq: 11.4,
  blk: 2.6,
  stl: 4.2,
  drb: 5.8,
  pss: 7.9,
  reb: 6.3,
  box: 2.1,
};
const BIG_V10: Record<string, number> = {
  hgt: 17.2,
  stre: 3.1,
  spd: 2.1,
  acc: 5.2,
  jmp: 4.7,
  endu: 4.2,
  ins: 1,
  dnk: 3.1,
  lay: 2.1,
  ft: 3.1,
  fg: 1,
  tp: 4.7,
  oiq: 4.7,
  diq: 19.9,
  blk: 6.2,
  stl: 2.6,
  drb: 1.6,
  pss: 4.7,
  reb: 7.8,
  box: 1,
};
// 2026-12-28: Perimeter Defense and Interior Defense take their share of what Defensive IQ stood for alone (defense.ts).
// Measured with whole players again (542, each in a starter's place on the same teams, 867,200 games): the three together are 14%
// of a guard's or a wing's overall and 21% of a big's (Defensive IQ alone was 11% and 19%). For a guard or a wing Perimeter
// Defense counts as much as Defensive IQ and Interior Defense next to nothing; for a big both new ones count the same and
// Defensive IQ a little more. The other ratings and Feel keep their proportions to each other. It says better what a player is
// worth in games: off by .36, .47 and .56 points per 100 for guards, wings and bigs (.39, .52 and .63 before).
const PERIMETER: Record<string, number> = {
  hgt: 7.58,
  stre: 2.01,
  spd: 5.56,
  acc: 5.56,
  jmp: 0.96,
  endu: 5.56,
  ins: 0.96,
  dnk: 0.96,
  lay: 5.56,
  ft: 4.03,
  fg: 0.96,
  tp: 8.54,
  oiq: 9.02,
  diq: 6.72,
  pdef: 6.71,
  idef: 1.6,
  blk: 2.49,
  stl: 4.03,
  drb: 5.56,
  pss: 7.58,
  reb: 6.04,
  box: 2.01,
};
const BIG: Record<string, number> = {
  hgt: 16.74,
  stre: 3.02,
  spd: 2.04,
  acc: 5.06,
  jmp: 4.57,
  endu: 4.09,
  ins: 0.97,
  dnk: 3.02,
  lay: 2.04,
  ft: 3.02,
  fg: 0.97,
  tp: 4.57,
  oiq: 4.57,
  diq: 8.49,
  pdef: 6.79,
  idef: 6.79,
  blk: 6.03,
  stl: 2.53,
  drb: 1.56,
  pss: 4.57,
  reb: 7.59,
  box: 0.97,
};
export const OVR_W: Record<string, Record<string, number>> = { G: PERIMETER, W: PERIMETER, B: BIG };
// Before the 2026-11-01 measurement (with FEEL_W_V6 and OVR_ADJ_V7), for the save migration (Game.load iqV 7):
export const OVR_W_V6: Record<string, Record<string, number>> = {
  G: {
    hgt: 9,
    stre: 1,
    spd: 4.5,
    acc: 7.5,
    jmp: 1.5,
    endu: 7.5,
    ins: 1,
    dnk: 1.5,
    lay: 1.5,
    ft: 3.5,
    fg: 2.5,
    tp: 8,
    oiq: 10,
    diq: 17.5,
    blk: 1,
    stl: 1,
    drb: 8.5,
    pss: 3,
    reb: 5.5,
    box: 2,
  },
  W: {
    hgt: 10,
    stre: 1,
    spd: 3.5,
    acc: 6,
    jmp: 2,
    endu: 6,
    ins: 2,
    dnk: 1.5,
    lay: 1.5,
    ft: 4,
    fg: 3,
    tp: 7,
    oiq: 8,
    diq: 18,
    blk: 1.5,
    stl: 1,
    drb: 7.5,
    pss: 2,
    reb: 6.5,
    box: 3,
  },
  B: {
    hgt: 16,
    stre: 1,
    spd: 1,
    acc: 4,
    jmp: 3.5,
    endu: 6.5,
    ins: 1.5,
    dnk: 1.5,
    lay: 2,
    ft: 4,
    fg: 1.5,
    tp: 5,
    oiq: 9,
    diq: 22.5,
    blk: 1,
    stl: 1,
    drb: 5.5,
    pss: 1.5,
    reb: 4.5,
    box: 3,
  },
};
// Before shot creation (2026-10-23; with FEEL_W_V5 and OVR_ADJ_V6), for the save migration (Game.load iqV 6):
export const OVR_W_V5: Record<string, Record<string, number>> = {
  G: {
    hgt: 12.5,
    stre: 1,
    spd: 3,
    acc: 4.5,
    jmp: 2.5,
    endu: 7.5,
    ins: 1,
    dnk: 1,
    lay: 1,
    ft: 3.5,
    fg: 1,
    tp: 8,
    oiq: 7.5,
    diq: 22.5,
    blk: 1,
    stl: 1,
    drb: 1,
    pss: 3.5,
    reb: 10.5,
    box: 6.5,
  },
  W: {
    hgt: 15,
    stre: 1,
    spd: 2,
    acc: 3.5,
    jmp: 3.5,
    endu: 8.5,
    ins: 1,
    dnk: 1,
    lay: 2,
    ft: 4.5,
    fg: 1,
    tp: 8,
    oiq: 9,
    diq: 21,
    blk: 1,
    stl: 1,
    drb: 3,
    pss: 1,
    reb: 9,
    box: 4,
  },
  B: {
    hgt: 18,
    stre: 1,
    spd: 1,
    acc: 3,
    jmp: 3,
    endu: 6.5,
    ins: 2,
    dnk: 1,
    lay: 1,
    ft: 4.5,
    fg: 2,
    tp: 4,
    oiq: 8,
    diq: 23,
    blk: 1,
    stl: 1,
    drb: 3.5,
    pss: 2.5,
    reb: 9,
    box: 5.5,
  },
};
// Before the 2026-10-16 engine-measured weights:
export const OVR_W_V4: Record<string, Record<string, number>> = {
  G: {
    hgt: 2.6,
    stre: 0.5,
    spd: 1.5,
    acc: 1.5,
    jmp: 0.8,
    endu: 0.95,
    ins: 0.3,
    dnk: 0.4,
    lay: 0.95,
    ft: 0.45,
    fg: 0.95,
    tp: 1.3,
    oiq: 2.6,
    diq: 1.95,
    blk: 0.12,
    stl: 0.45,
    drb: 1.8,
    pss: 1.8,
    reb: 0.4,
    box: 0.3,
  },
  W: {
    hgt: 2.2,
    stre: 0.8,
    spd: 1.2,
    acc: 1.1,
    jmp: 1,
    endu: 0.95,
    ins: 0.55,
    dnk: 0.65,
    lay: 0.78,
    ft: 0.45,
    fg: 0.95,
    tp: 1.2,
    oiq: 2.25,
    diq: 2.35,
    blk: 0.3,
    stl: 0.45,
    drb: 1.1,
    pss: 1,
    reb: 0.8,
    box: 0.6,
  },
  B: {
    hgt: 2.6,
    stre: 1.4,
    spd: 0.6,
    acc: 0.5,
    jmp: 1.1,
    endu: 0.95,
    ins: 1.3,
    dnk: 0.88,
    lay: 0.65,
    ft: 0.4,
    fg: 0.55,
    tp: 0.45,
    oiq: 1.8,
    diq: 2.45,
    blk: 0.75,
    stl: 0.22,
    drb: 0.4,
    pss: 0.7,
    reb: 1.7,
    box: 1.3,
  },
};
// Before endurance counted for more (2026-10-15, endu .6 → .95):
export const OVR_W_V3: Record<string, Record<string, number>> = {
  G: {
    hgt: 2.6,
    stre: 0.5,
    spd: 1.5,
    acc: 1.5,
    jmp: 0.8,
    endu: 0.6,
    ins: 0.3,
    dnk: 0.4,
    lay: 0.95,
    ft: 0.45,
    fg: 0.95,
    tp: 1.3,
    oiq: 2.6,
    diq: 1.95,
    blk: 0.12,
    stl: 0.45,
    drb: 1.8,
    pss: 1.8,
    reb: 0.4,
    box: 0.3,
  },
  W: {
    hgt: 2.2,
    stre: 0.8,
    spd: 1.2,
    acc: 1.1,
    jmp: 1,
    endu: 0.6,
    ins: 0.55,
    dnk: 0.65,
    lay: 0.78,
    ft: 0.45,
    fg: 0.95,
    tp: 1.2,
    oiq: 2.25,
    diq: 2.35,
    blk: 0.3,
    stl: 0.45,
    drb: 1.1,
    pss: 1,
    reb: 0.8,
    box: 0.6,
  },
  B: {
    hgt: 2.6,
    stre: 1.4,
    spd: 0.6,
    acc: 0.5,
    jmp: 1.1,
    endu: 0.6,
    ins: 1.3,
    dnk: 0.88,
    lay: 0.65,
    ft: 0.4,
    fg: 0.55,
    tp: 0.45,
    oiq: 1.8,
    diq: 2.45,
    blk: 0.75,
    stl: 0.22,
    drb: 0.4,
    pss: 0.7,
    reb: 1.7,
    box: 1.3,
  },
};
export const OVR_W_V2: Record<string, Record<string, number>> = {
  G: {
    hgt: 2.6,
    stre: 0.5,
    spd: 1.5,
    acc: 1.5,
    jmp: 0.8,
    endu: 0.6,
    ins: 0.35,
    dnk: 0.45,
    lay: 1.05,
    ft: 0.5,
    fg: 1.05,
    tp: 1.4,
    oiq: 2.2,
    diq: 1.6,
    blk: 0.15,
    stl: 0.5,
    drb: 1.8,
    pss: 1.8,
    reb: 0.4,
    box: 0.3,
  },
  W: {
    hgt: 2.2,
    stre: 0.8,
    spd: 1.2,
    acc: 1.1,
    jmp: 1,
    endu: 0.6,
    ins: 0.6,
    dnk: 0.7,
    lay: 0.85,
    ft: 0.5,
    fg: 1.05,
    tp: 1.3,
    oiq: 1.9,
    diq: 2.0,
    blk: 0.35,
    stl: 0.5,
    drb: 1.1,
    pss: 1,
    reb: 0.8,
    box: 0.6,
  },
  B: {
    hgt: 2.6,
    stre: 1.4,
    spd: 0.6,
    acc: 0.5,
    jmp: 1.1,
    endu: 0.6,
    ins: 1.4,
    dnk: 0.95,
    lay: 0.7,
    ft: 0.45,
    fg: 0.6,
    tp: 0.5,
    oiq: 1.5,
    diq: 2.1,
    blk: 0.85,
    stl: 0.25,
    drb: 0.4,
    pss: 0.7,
    reb: 1.7,
    box: 1.3,
  },
};
export const OVR_W_V1: Record<string, Record<string, number>> = {
  G: {
    hgt: 2.6,
    stre: 0.5,
    spd: 1.5,
    acc: 1.5,
    jmp: 0.8,
    endu: 0.6,
    ins: 0.4,
    dnk: 0.5,
    lay: 1.2,
    ft: 0.6,
    fg: 1.2,
    tp: 1.6,
    oiq: 1.6,
    diq: 1.1,
    blk: 0.2,
    stl: 0.6,
    drb: 1.8,
    pss: 1.8,
    reb: 0.4,
    box: 0.3,
  },
  W: {
    hgt: 2.2,
    stre: 0.8,
    spd: 1.2,
    acc: 1.1,
    jmp: 1,
    endu: 0.6,
    ins: 0.7,
    dnk: 0.8,
    lay: 1,
    ft: 0.6,
    fg: 1.2,
    tp: 1.5,
    oiq: 1.4,
    diq: 1.5,
    blk: 0.4,
    stl: 0.6,
    drb: 1.1,
    pss: 1,
    reb: 0.8,
    box: 0.6,
  },
  B: {
    hgt: 2.6,
    stre: 1.4,
    spd: 0.6,
    acc: 0.5,
    jmp: 1.1,
    endu: 0.6,
    ins: 1.6,
    dnk: 1.1,
    lay: 0.8,
    ft: 0.5,
    fg: 0.7,
    tp: 0.6,
    oiq: 1.1,
    diq: 1.6,
    blk: 1,
    stl: 0.3,
    drb: 0.4,
    pss: 0.7,
    reb: 1.7,
    box: 1.3,
  },
};
export const OVR_ADJ_V1: Record<string, number> = { G: 1.76, W: 1.74, B: 4.76 };
export const OVR_ADJ_V2: Record<string, number> = { G: 1.65, W: 1.68, B: 4.58 };
// The overall IS the skills: a weighted average of every rating, Feel and his wingspan. Hidden decimal progress (p.rx)
// counts. Since 2026-12-24 everybody has the same formula, whatever position he's listed at: he's rated once as a perimeter
// player (OVR_W.W; OVR_W.G is the same set) and once as a big (OVR_W.B), each less its adjustment (OVR_ADJ), and his overall
// is the better of the two, the two blended where they're close (OVR_BLEND). Before, the label chose the formula: the same
// tall forward was 1.1 points better on average listed as a wing than as a big (Kawhi Leonard 67 or 62) and played the same
// in games. One formula also predicts what whole players are worth in games a little better than three (659 players each put
// in a starter's place: 0.871 against 0.865).
export const OVR_BLEND = 1;
export const OVR_ADJ_V3: Record<string, number> = { G: 1.6, W: 1.64, B: 4.44 };
export const OVR_ADJ_V4: Record<string, number> = { G: 1.6, W: 1.64, B: 4.38 };
export const OVR_ADJ_V5: Record<string, number> = { G: -2.2, W: 1.58, B: 3.49 }; // before Feel joined the overall (2026-10-17)
export const OVR_ADJ_V6: Record<string, number> = { G: -1.49, W: 1.92, B: 3.5 }; // before shot creation (2026-10-23)
const OVR_ADJ_V8: Record<string, number> = { G: 1.38, W: 1.92, B: 2.7 };
export const OVR_ADJ: Record<string, number> = { G: 0.98, W: 0.98, B: 3.6 }; // 2026-12-28: each group of real players keeps its average overall
export const OVR_ADJ_V7: Record<string, number> = { G: 1.03, W: 1.87, B: 2.18 }; // before 2026-11-01
// Feel (intangibles: vision and anticipation) counts too (2026-10-17): it improves shots, turnovers, assists and
// steals in games. Measured like OVR_W (the same 120,000-game regression with Feel added: +10 Feel is worth about
// 0.22 / 0.26 / 0.22 points per 100 for guards / wings / bigs, about what Offensive IQ is), in the same units
// (each group's OVR_W adds up to 100): 7.4% of a guard's overall, 9.0% of a wing's, 7.3% of a big's. A player
// without intangibles yet reads as 50.
const FEEL_W_V7: Record<string, number> = { G: 6, W: 6, B: 6 };
export const FEEL_W: Record<string, number> = { G: 6.52, W: 6.52, B: 6.03 };
export const FEEL_W_V6: Record<string, number> = { G: 6.5, W: 7, B: 8 }; // before 2026-11-01
// How far each reading is stretched from 50 (2026-12-28). Three defense ratings that aren't always high or low together spread
// players less than one that stood for all of it, most of all bigs. With the stretch a point of overall is worth the same in games
// as before (whole players: 1.00 to 1.01 on the perimeter, 1.06 to 1.09 for bigs), and there are as many superstars.
export const OVR_K: Record<string, number> = { G: 1.02, W: 1.02, B: 1.09 };
export const FEEL_W_V5: Record<string, number> = { G: 8, W: 9.8, B: 7.8 };
// AI uses the calibrated level between displayed whole-number ratings.
export function decisionOverall(p: any): number {
  const fraction = Number.isFinite(p.ox) ? Math.max(-0.5, Math.min(0.5, p.ox)) : 0;
  return Math.max(1, Math.min(100, p.ovr + fraction));
}

// Dunks has diminishing returns past 69 (2026-11-29): each point above adds less than the one before (70 about half a
// point, 80 plays like 73, 90 like 75.5, 99 like 77). The game's dunking uses it (finishing.ts), and so does the overall.
export const DUNK_KNEE = { at: 69, top: 10, k: 20 };
export const dunkEff = (v: number) =>
  v <= DUNK_KNEE.at ? v : DUNK_KNEE.at + DUNK_KNEE.top * (1 - Math.exp(-(v - DUNK_KNEE.at) / DUNK_KNEE.k));
// One group's reading of him. `over`: ratings to read in place of his own (potential.ts: his ceilings), Feel among them.
function groupReading(p: any, grp: string, w: OvrWeights, over?: Record<string, number>): number {
  const W = w.W[grp] || w.W.W,
    fw = w.F[grp] ?? 2.5;
  let a = fw * (over?.feel ?? p.intg?.feel ?? 50),
    t = fw;
  for (const k in W) {
    const v = over?.[k] ?? (p.r?.[k] == null ? null : p.r[k] + ((p.rx || {})[k] || 0));
    if (v == null) continue;
    a += W[k] * (w.D && k === 'dnk' ? dunkEff(v) : v);
    t += W[k];
  }
  return 50 + ((t ? a / t : 50) - 50) * (w.K?.[grp] ?? 1) + (wngRating(p) - 50) * ((w.L ?? WNG_W_V1)[grp] ?? 0.06) - (w.A[grp] ?? 2.5);
}
const blended = (side: number, big: number, S: number) => Math.max(side, big) + S * Math.log1p(Math.exp(-Math.abs(side - big) / S));
function weightedOverall(p: any, w: OvrWeights, over?: Record<string, number>): number {
  let o: number;
  if (w.S) {
    const side = groupReading(p, 'W', w, over);
    o = blended(side, groupReading(p, 'B', w, over), w.S);
    if (w.J && p.posLock) o -= w.J * lostHere(p, o, side, over);
  } else o = groupReading(p, p.grp, w, over);
  return Math.max(1, Math.min(100, o));
}
// ── His position is a job (2026-12-25, jobs.ts) ──
// The position a man is at home in is his listed one, unless somebody moved him by hand (p.posLock) to one he can't play:
// then a real player's is his real one (`p.home`, kept when he's moved) and a made-up one's follows his build (naturalPos),
// as Game.autoPos keeps it while his position isn't locked.
const exactSkills = (p: any) => {
  const r = { ...p.r };
  for (const k in p.rx) if (r[k] != null) r[k] += p.rx[k] || 0;
  return r;
};
const atHome = (pos: string, home: string) => pos === home || !JOBS_OF[pos] || JOBS_OF[pos].some(j => JOBS_OF[home]?.includes(j));
// Overall points he loses at his listed position (at the better one, if it covers two); half a point is nothing.
function lostHere(p: any, L: number, side: number, over?: Record<string, number>): number {
  if (!p.posLock || (p.rl && !p.home) || atHome(p.pos, p.home ?? naturalPos(p))) return 0;
  const h = inchesOf(p.hgt),
    r = exactSkills(p),
    G = jobGaps(over ? { ...r, ...over } : r, h, p.wing ?? h + 4, L, side),
    lost = Math.min(...JOBS_OF[p.pos].map(j => gapOf(G[j])));
  return lost < 0.5 ? 0 : lost;
}
// His skills alone, before what a wrong position costs him.
export function skillOverall(p: any): { L: number; side: number } {
  const w = weightsFor(p),
    side = groupReading(p, 'W', w);
  return { L: blended(side, groupReading(p, 'B', w), OVR_BLEND), side };
}
// Moved to a position he can't play as well as his own.
export function outOfPosition(p: any): boolean {
  if (!p.posLock || (p.rl && !p.home)) return false;
  const { L, side } = skillOverall(p);
  return lostHere(p, L, side) > 0;
}
export const homePos = (p: any): string => (p.posLock ? (p.home ?? (outOfPosition(p) ? naturalPos(p) : p.pos)) : p.pos);
// Guard, wing or big as he plays, whatever he's listed at.
export const homeGrp = (p: any): string => (p.posLock ? (POS_GROUP[homePos(p)] ?? p.grp) : p.grp);
// What he loses at each of the five jobs on the floor (PG, SG, SF, PF, C): nothing where he's at home.
export function gapsOf(p: any): JobGap[] {
  const { L, side } = skillOverall(p),
    h = inchesOf(p.hgt),
    G = jobGaps(exactSkills(p), h, p.wing ?? h + 4, L, side);
  for (const j of JOBS_OF[homePos(p)] || []) G[j] = { o: 0, d: 0 };
  return G;
}
// His overall at each of the five jobs (the position picker, the depth chart).
export function overallsByJob(p: any): number[] {
  const { L } = skillOverall(p);
  return gapsOf(p).map(g => Math.round(Math.max(1, Math.min(100, L - gapOf(g)))));
}
// How a man moved to a position he can't play (outOfPosition) goes into games: his own numbers and his team fall as far as
// his rating does. `p` has every skill but his height down by what he can't guard there; what he can't do with the ball
// (`ball`, overall points) comes as turnovers and worse shots while he's on the floor (sim.ts JOB).
export function asListed(p: any): { p: any; ball: number } {
  const G = gapsOf(p),
    at = JOBS_OF[p.pos].map(j => G[j]).reduce((a, b) => (gapOf(b) < gapOf(a) ? b : a)),
    to = skillOverall(p).L - at.d,
    q = { ...p, r: { ...p.r } },
    f = 1 / Math.max(0.5, 1 - ownShare(p, 'hgt'));
  for (let i = 0; i < 8; i++) {
    const d = to - skillOverall(q).L;
    if (Math.abs(d) < 0.1) break;
    for (const k in q.r) if (k !== 'hgt') q.r[k] = Math.max(1, Math.min(RMAX, q.r[k] + d * f));
  }
  return { p: q, ball: at.o };
}
// The weights a save's overalls were computed with (2026-11-08). Each save records them (db.ovrW); when OVR_W, FEEL_W
// or OVR_ADJ change, Game.load recomputes every overall from the recorded ones (Game.migrateOverallWeights), so a new
// measurement only edits the constants above: no more hand-written iqV steps or kept _V copies.
// D (2026-11-29): the overall takes Dunks through dunkEff (diminishing past 69); saves without it were made with Dunks as is.
// L (2026-12-03): wingspan per point (WNG_W); saves without it were made with WNG_W_V1.
// S (2026-12-24): one formula for every position, the better of the perimeter and the big reading (OVR_BLEND); saves
// without it were made with the formula of the listed position.
// J (2026-12-25): a position he was moved to by hand and can't play costs him (lostHere); saves without it were made when a
// listed position cost nothing.
// K (2026-12-28): how far each reading is stretched from 50 (OVR_K); saves without it were made with 1.
export type OvrWeights = {
  W: typeof OVR_W;
  F: typeof FEEL_W;
  A: typeof OVR_ADJ;
  D?: number;
  L?: typeof WNG_W;
  S?: number;
  J?: number;
  K?: typeof OVR_K;
};
const NOW = (): OvrWeights => ({ W: OVR_W, F: FEEL_W, A: OVR_ADJ, D: 1, L: WNG_W, S: OVR_BLEND, J: 1, K: OVR_K });
let now: OvrWeights | null = null;
// Without Perimeter and Interior Defense he is read by the formula they weren't in (BEFORE_DEFENSE).
const weightsFor = (p: any): OvrWeights => (p.r && p.r.pdef == null ? BEFORE_DEFENSE : (now ??= NOW()));
export const ovrExact = (p: any) => weightedOverall(p, weightsFor(p));
export const ovrExactV7 = (p: any) => weightedOverall(p, { W: OVR_W_V7, F: FEEL_W_V7, A: OVR_ADJ_V8 });
// His overall with some ratings replaced (his ceilings: potential.ts).
export const overallAt = (p: any, over: Record<string, number>) => weightedOverall(p, weightsFor(p), over);
export const ovrWeights = (): OvrWeights => JSON.parse(JSON.stringify(NOW()));
// The formula before Perimeter and Interior Defense (2026-12-24 to 2026-12-28), when Defensive IQ stood for all of a player's
// defense. Whoever comes without the two ratings (an older save, an exported card, the twenty ratings a new player is made of)
// is worth what this says, and defense.ts works the two out so that he stays worth it.
const BEFORE_DEFENSE: OvrWeights = {
  W: { G: PERIMETER_V10, W: PERIMETER_V10, B: BIG_V10 },
  F: { G: 6.8, W: 6.8, B: 6.2 },
  A: { G: 1.24, W: 1.24, B: 3.78 },
  D: 1,
  L: { G: 0.03, W: 0.03, B: 0.095 },
  S: 1,
  J: 1,
};
export const overallBeforeDefense = (p: any) => weightedOverall(p, BEFORE_DEFENSE);
export const ovrWeightsV10 = (): OvrWeights => JSON.parse(JSON.stringify(BEFORE_DEFENSE));
export const ovrWeightsV8 = (): OvrWeights => JSON.parse(JSON.stringify({ W: OVR_W_V8, F: FEEL_W_V8, A: OVR_ADJ_V9 }));
export const sameOvrWeights = (a: OvrWeights, b: OvrWeights) => JSON.stringify(a) === JSON.stringify(b);
export const overallWith = (p: any, w: OvrWeights) => weightedOverall(p, w);
// What a point of each rating adds to his overall: the perimeter and the big weights mixed the way his own overall mixes
// them, the stretch (OVR_K) included. They add up to about 1 with Feel (`feel`).
export function ownWeights(p: any): { W: Record<string, number>; feel: number; big: number } {
  const w = weightsFor(p),
    S = w.W.W,
    B = w.W.B,
    big = 1 / (1 + Math.exp((groupReading(p, 'W', w) - groupReading(p, 'B', w)) / OVR_BLEND)),
    sum = (g: string) => (Object.values(w.W[g]).reduce((a, x) => a + x, 0) + w.F[g]) / (w.K?.[g] ?? 1),
    ts = sum('W'),
    tb = sum('B'),
    mix = (side: number, b: number) => ((1 - big) * side) / ts + (big * b) / tb;
  return { W: Object.fromEntries(Object.keys(S).map(k => [k, mix(S[k], B[k])])), feel: mix(w.F.W, w.F.B), big };
}
export const ownShare = (p: any, k: string) => ownWeights(p).W[k] ?? 0;
// Recompute the overall from the ratings (after any rating change). movePot: the ceiling moves by the
// same amount (edits); growth toward the ceiling leaves it alone.
export function syncOvr(p: any, movePot = false) {
  if (!p?.r) return 0;
  const e = ovrExact(p),
    o = Math.round(e),
    d = o - p.ovr;
  p.ovr = o;
  p.ox = +(e - o).toFixed(3);
  p.ovrF = e;
  if (movePot && d) p.pot = Math.min(100, p.pot + d);
  if (p.pot < p.ovr) p.pot = p.ovr;
  return d;
}
// Kept for older callers: the overall now follows the ratings exactly.
export function nudgeOvr(p: any, _d: number) {
  syncOvr(p, true);
}
export function setRating(p: any, k: string, v: number) {
  p.r[k] = v;
  syncOvr(p, true);
}
// Set the overall directly (God Mode): every skill but height moves by the same amount until the
// overall lands there (a few passes, since ratings stop at 1 and 100).
export function setOverall(p: any, v: number) {
  const f = 1 / Math.max(0.5, 1 - ownShare(p, 'hgt'));
  for (let i = 0; i < 6; i++) {
    const d = v - ovrExact(p);
    if (Math.abs(d) < 0.5) break;
    Object.keys(p.r).forEach(k => {
      if (k !== 'hgt') p.r[k] = Math.max(1, Math.min(RMAX, Math.round(p.r[k] + d * f)));
    });
  }
  syncOvr(p, true);
}

// Move his overall to v (a new player's build): every rating but height by the same amount, his rebounding
// floor kept; the ceiling isn't touched (callers set it).
export function shiftOvr(p: any, v: number) {
  const f = 1 / Math.max(0.5, 1 - ownShare(p, 'hgt'));
  for (let i = 0; i < 6; i++) {
    const d = v - ovrExact(p);
    if (Math.abs(d) < 0.5) break;
    Object.keys(p.r).forEach(k => {
      if (k !== 'hgt') p.r[k] = Math.max(4, Math.min(RMAX, Math.round(p.r[k] + d * f)));
    });
    liftRebounding(p);
  }
  syncOvr(p);
}

// Blocks and Steals are their own skills, apart from Defensive IQ (positioning, rotations, reading
// the play). Shot-blocking leans on leaping, size and arm length; steals on quick hands and feet.
// Both only partly follow Defensive IQ, so a leaper can swat everything and still be lost in
// rotations (a Hassan Whiteside), and a guard can pile up steals without being a stopper (Luka).
// `noise` is −0.5…0.5 (random for new players, a fixed hash for older saves).
// The top of the skill scale: above 88 every point gets much harder, approaching 98.
// Every rating stops at 99, and a 99 is improbable (potential.ts breakthroughs, generational skills).
export const RMAX = 99;
export const SOFT_K = 88,
  TOP = 98;
// The most growth can carry a rating: 98 (a generational skill, or one that broke through, p.brk, 99).
export const skillTop = (p: any, k: string) => (p.gen === k || p.brk?.[k] ? RMAX + 0.4 : TOP + 0.4); // scale limit; ratingCeilings.ts also enforces his fixed personal ceiling
// An exceptional raw ceiling of about 117 reaches 95; 98 remains an asymptote.
export const SOFT_SCALE = 24;
export function softTop(v: number, top = TOP) {
  if (v <= SOFT_K) return v;
  const room = top - SOFT_K;
  return SOFT_K + room * (1 - Math.exp(-(v - SOFT_K) / ((room * SOFT_SCALE) / (TOP - SOFT_K))));
}
// Marginal growth above 88: about 51% at 90, 26% at 92, 10% at 95, 5% at 97.
export const ratingGrowthFactor = (v: number, gen = false) => (v <= SOFT_K ? 1 : Math.exp(-(v - SOFT_K) / (gen ? 5 : 3)));
// Integrate that slowdown across the whole gain. A big camp/month cannot jump across
// the difficult range using the easier rate at its starting value. Splitting work up is equivalent.
export function ratingGrowthGain(value: number, work: number, gen = false): number {
  if (!(work > 0)) return work;
  const easy = Math.min(work, Math.max(0, SOFT_K - value));
  const tail = work - easy,
    start = value + easy,
    scale = gen ? 5 : 3;
  return easy + scale * Math.log1p((tail / scale) * ratingGrowthFactor(start, gen));
}
export function deriveDefense(p: any, noise: (k: number) => number) {
  const r = p.r,
    hIn = inchesOf(p.hgt),
    ape = (p.wing ?? hIn + 4) - hIn - 4,
    base = p.ovr ?? 50,
    g = p.grp;
  const c = (v: number) => Math.round(softTop(Math.max(4, Math.min(RMAX, v))));
  r.blk = c(r.jmp * 0.3 + r.hgt * 0.3 + base * 0.3 + r.diq * 0.1 + ape * 2.2 + (g === 'B' ? 4 : g === 'G' ? -9 : -2) + noise(1) * 24);
  r.stl = c(
    (r.acc ?? r.spd) * 0.25 +
      r.spd * 0.15 +
      base * 0.4 +
      r.diq * 0.1 +
      (r.pss ?? 50) * 0.1 +
      ape * 1.2 +
      (g === 'G' ? 4 : g === 'B' ? -6 : 1) +
      noise(2) * 24,
  );
}

// For players who existed before Blocks and Steals: shift both by the same amount so his overall
// stays exactly where it was (the shape, a shot-blocker vs a pickpocket, is kept).
export function deriveDefenseKeepOvr(p: any, noise: (k: number) => number) {
  const before = ovrExact(p);
  deriveDefense(p, noise);
  const { W } = ownWeights(p),
    k = 1 / ((W.blk ?? 0) + (W.stl ?? 0) || 1);
  for (let i = 0; i < 4; i++) {
    const d = before - ovrExact(p);
    if (Math.abs(d) < 0.05) break;
    p.r.blk = Math.max(4, Math.min(RMAX, Math.round(p.r.blk + d * k)));
    p.r.stl = Math.max(4, Math.min(RMAX, Math.round(p.r.stl + d * k)));
  }
}

// Wingspan as a rating: arm length for his height. 50 is the league norm (+4″ longer than he is
// tall); every inch longer or shorter is 6 points. It counts toward the overall at a set rate per
// position: a great wingspan (+12″, about 98) is worth up to ~+4.6 for a big, +3.6 for a wing, +2.4
// for a guard, and a short one costs the same (a 7-footer with a 7′10″ span is about 5.7 better than
// one whose arms are as long as he is tall).
// The height rating: his size (about 4 points an inch: a 6′3″ guard ≈ 34, a 6′7″ wing ≈ 50, a 6′11″
// big ≈ 66) plus a fixed lean of his own (±5): some players use their length and strength like a bigger
// man, some play small. It used to keep 40% of the rating he was generated with, which tracked his
// overall, so every prospect (a low overall) rated about 7 points short for his height for good; as they
// replaced the first generation the league's height ratings sank (6′6″: 46 in a new league, 39 after 27
// seasons) with the same listed heights. `_old` is no longer used.
export const hgtFromInches = (inches: number) => 34 + (inches - 75) * 4;
export const hgtLean = (p: any) => (((((p.id * 2654435761) ^ 0x4e1) >>> 0) % 1000) / 1000 - 0.5) * 10;
export function blendHeight(p: any, _old?: number) {
  return Math.round(Math.max(4, Math.min(RMAX, hgtFromInches(inchesOf(p.hgt)) + hgtLean(p))));
}
// Set the height rating and move his other ratings the other way so his overall stays put.
export function setHgtKeepOvr(p: any, v: number) {
  const before = ovrExact(p),
    { W, feel } = ownWeights(p),
    k = 1 / (1 - feel - (W.hgt ?? 0));
  p.r.hgt = v;
  for (let i = 0; i < 5; i++) {
    const d = before - ovrExact(p);
    if (Math.abs(d) < 0.08) break;
    p.rx = p.rx || {};
    Object.keys(p.r).forEach(x => {
      if (x === 'hgt') return;
      const t = (p.rx[x] || 0) + d * k,
        w = Math.trunc(t);
      p.r[x] = Math.max(4, Math.min(RMAX, p.r[x] + w));
      p.rx[x] = +(t - w).toFixed(4);
    });
  }
}
// The least a player rebounds and boxes out just by his body: size, spring and strength (a 6′5″ guard with an average
// body about 25, a 7-footer about 40). Generation used to leave raw young players far under it (a 6′5″ guard at 5).
export const rebFloor = (p: any) => Math.round(Math.max(4, 0.3 * p.r.hgt + 0.2 * p.r.jmp + 0.15 * p.r.stre - 6));
export function liftRebounding(p: any) {
  const f = rebFloor(p);
  let up = false;
  if (p.r.reb < f) {
    p.r.reb = f;
    up = true;
  }
  if ((p.r.box ?? 0) < f - 4) {
    p.r.box = f - 4;
    up = true;
  }
  if (up && p.ceil) {
    p.ceil.reb = Math.max(p.ceil.reb ?? 0, p.r.reb + 6);
    p.ceil.box = Math.max(p.ceil.box ?? 0, p.r.box + 6);
  }
  return up;
}
export const inchesOf = (h: any) => {
  const m = String(h || '').match(/(\d+)\D+(\d+)/);
  return m ? +m[1] * 12 + +m[2] : 78;
};
// Overall points per point of wingspan rating above 50 (the overall's other part, ratings.ts weightedOverall). 2026-12-03:
// re-fitted with the rest of the overall from whole-player swap tests; WNG_W_V1 is the weight before (saves record theirs,
// OvrWeights L).
export const WNG_W: Record<string, number> = { G: 0.03, W: 0.03, B: 0.095 };
export const WNG_W_V1: Record<string, number> = { G: 0.05, W: 0.075, B: 0.095 };
export const wngOf = (wing: number, hIn: number) => Math.round(Math.max(1, Math.min(RMAX, 50 + (wing - hIn - 4) * 6)));
export const wngRating = (p: any) => wngOf(p.wing ?? inchesOf(p.hgt) + 4, inchesOf(p.hgt));
export const wngBonus = (p: any, L: Record<string, number> = WNG_W) => (wngRating(p) - 50) * (L[p.grp] ?? 0.06);
export function setWing(p: any, inches: number) {
  p.wing = inches;
  syncOvr(p, true);
}

// The position his body and skills point to: mostly height, nudged by wingspan (long arms play
// bigger) and by whether his skills are a guard's (handling, passing, speed) or a big's
// (rebounding, inside scoring, strength). A 7-footer is a center; a 6′9″ playmaker is a wing.
export const POS_GROUP: Record<string, string> = { PG: 'G', SG: 'G', G: 'G', GF: 'W', SF: 'W', F: 'W', PF: 'B', FC: 'B', C: 'B' };
export function naturalPos(p: any): string {
  const r = p.r || {},
    h = inchesOf(p.hgt),
    eff = playSize(r, h, p.wing ?? h + 4),
    creator = (r.pss ?? 50) * 0.6 + (r.drb ?? 50) * 0.4,
    shooter = ((r.tp ?? 50) + (r.fg ?? 50)) / 2;
  return eff < 75
    ? creator >= shooter + 3
      ? 'PG'
      : creator <= shooter - 3
        ? 'SG'
        : 'G'
    : eff < 77
      ? creator >= shooter + 6
        ? 'G'
        : 'SG'
      : eff < 78.5
        ? 'GF'
        : eff < 80
          ? 'SF'
          : eff < 81
            ? 'F'
            : eff < 82.5
              ? 'PF'
              : eff < 83.5
                ? 'FC'
                : 'C';
}
export function recommendPos(p: any): { pos: string; why: string } {
  const r = p.r || {},
    h = inchesOf(p.hgt),
    ape = (p.wing ?? h + 4) - h,
    gs = ((r.drb ?? 50) + (r.pss ?? 50) + (r.spd ?? 50)) / 3,
    bs = ((r.reb ?? 50) + (r.ins ?? 50) + (r.box ?? r.reb ?? 50) + (r.stre ?? 50)) / 4;
  const ft = (n: number) => Math.floor(n / 12) + '′' + (n % 12) + '″';
  const lean =
    bs - gs >= 6
      ? 'big-man skills (rebounding ' + (r.reb ?? 50) + ', inside ' + (r.ins ?? 50) + ')'
      : gs - bs >= 6
        ? 'guard skills (handling ' + (r.drb ?? 50) + ', passing ' + (r.pss ?? 50) + ')'
        : 'a balanced skill set';
  return { pos: naturalPos(p), why: ft(h) + ' with a ' + ft(h + ape) + ' wingspan and ' + lean + '.' };
}
