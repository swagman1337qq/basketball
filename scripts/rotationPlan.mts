// How coaches share out minutes (2026-12-24, rotation.ts, rosterAI.ts roleTrust, assistants.ts lineupAdvice): equal
// players play about the same, a gap shows in the minutes, a second center waits behind the first, a deep position doesn't
// swallow the lineup, last season's role counts, and Easy lineup gives a star center star minutes.
import assert from 'node:assert/strict';
import { Game } from '../src/engine/Game';
import { rotationPlan, type RotMan } from '../src/engine/rotation';
import { roleTrust } from '../src/engine/rosterAI';
import { lineupAdvice } from '../src/engine/assistants';
import { OVR_K, POS_GROUP, ovrExact, ownWeights, setOverall } from '../src/engine/ratings';
import { newLeague } from './lib/headless.mts';

const ROT = Game.ROTATION;
let id = 0;
const man = (v: number, pos: string, up?: number): RotMan => ({ id: ++id, v, pos, grp: POS_GROUP[pos], up });
const total = (m: Record<number, number>) => Object.values(m).reduce((a, b) => a + b, 0);

// A typical ten: 240 minutes, starters first, about the usual shape.
const typical = [
  man(62, 'PG'),
  man(59, 'SF'),
  man(56, 'C'),
  man(54, 'SG'),
  man(52, 'PF'),
  man(50, 'SG'),
  man(48, 'SF'),
  man(47, 'C'),
  man(45, 'PG'),
  man(44, 'PF'),
  man(42, 'SF'),
  man(40, 'SG'),
  man(38, 'C'),
];
const t = rotationPlan(typical, ROT);
assert.ok(Math.abs(total(t.minutes) - 240) < 0.7, 'a game has 240 minutes to share: ' + total(t.minutes));
assert.deepEqual(new Set(t.order.slice(0, 5)), new Set(typical.slice(0, 5).map(m => m.id)), 'the best five start');
assert.ok(t.minutes[typical[0].id] >= 33 && t.minutes[typical[0].id] <= 36, 'the star plays about 34');
assert.ok(
  typical.filter(m => t.minutes[m.id] >= 5).length >= 9 && typical.filter(m => t.minutes[m.id] >= 5).length <= 11,
  'nine to eleven play',
);

// Half a point doesn't cost anyone eight minutes; six points do.
const near = [
    man(60, 'PG'),
    man(58, 'SF'),
    man(56, 'C'),
    man(53.5, 'SG'),
    man(51, 'PF'),
    man(50.7, 'SF'),
    man(50.4, 'SG'),
    man(44, 'C'),
    man(43, 'PG'),
    man(42, 'PF'),
  ],
  n = rotationPlan(near, ROT);
assert.ok(n.minutes[near[4].id] - n.minutes[near[6].id] < 4, 'players within a point play about the same');
assert.ok(n.minutes[near[6].id] - n.minutes[near[7].id] > 6, 'and well ahead of one six points worse');

// Two good centers: the better one starts and the other comes off the bench; a third one hardly plays.
const deep = [
    man(60, 'C'),
    man(58, 'PG'),
    man(56, 'SF'),
    man(55, 'C'),
    man(54, 'C'),
    man(54, 'SG'),
    man(53, 'PF'),
    man(50, 'SF'),
    man(49, 'PG'),
    man(47, 'SG'),
    man(45, 'SF'),
  ],
  d = rotationPlan(deep, ROT),
  isC = (x: number) => deep.find(m => m.id === x)!.pos === 'C';
assert.equal(d.order.slice(0, 5).filter(isC).length, 1, 'one center starts');
assert.ok(d.minutes[deep[3].id] >= 14, 'the second still plays');
assert.ok(d.minutes[deep[4].id] < d.minutes[deep[3].id], 'the third plays less');
assert.ok(deep.filter(m => m.pos === 'C').reduce((a, m) => a + d.minutes[m.id], 0) < 75, 'centers share about a position and a half');

// A lineup with no big gets one, and a starter you chose isn't dropped for someone a little better.
const small = [man(60, 'PG'), man(59, 'SG'), man(57, 'SF'), man(55, 'SG'), man(53, 'SF'), man(51, 'C'), man(48, 'PG'), man(46, 'PF')];
assert.ok(rotationPlan(small, ROT).order.slice(0, 5).includes(small[5].id), 'the fifth starter is the big the other four are missing');
const mine = [
    man(60, 'PG', 6),
    man(58, 'SG', 6),
    man(55, 'SF', 6),
    man(54, 'PF', 6),
    man(48, 'C', 6),
    man(50, 'C'),
    man(49, 'SG'),
    man(47, 'SF'),
    man(45, 'PG'),
  ],
  m = rotationPlan(mine, ROT);
assert.ok(
  m.order.slice(0, 5).includes(mine[4].id) && m.minutes[mine[4].id] >= m.minutes[mine[5].id] - 0.1,
  'your starter stays ahead of a slightly better sub',
);

// Eight men have to cover the whole game.
const eight = typical.slice(0, 8),
  e = rotationPlan(eight, ROT);
assert.ok(Math.abs(total(e.minutes) - 240) < 0.5 && Math.max(...Object.values(e.minutes)) <= 48, 'a short bench covers the game');

// Last season's role: a 45 who played 30 a game keeps some of it, one who sat has to earn more; it fades with this season's games.
const vet = (mpg: number, gp = 70, over: any = {}) => ({
  ovr: 45,
  ox: 0,
  age: 30,
  gp: 0,
  stats: [{ season: 2026, tid: 3, gp, min: mpg * gp }],
  ...over,
});
assert.ok(roleTrust(vet(30), 3, 2027) > 4 && roleTrust(vet(8), 3, 2027) < -3);
assert.ok(roleTrust(vet(30), 5, 2027) < roleTrust(vet(30), 3, 2027), 'less on a new team');
assert.ok(roleTrust(vet(30, 70, { gp: 60 }), 3, 2027) < roleTrust(vet(30), 3, 2027) * 0.75, 'less as the season goes on');
assert.equal(roleTrust(vet(30, 12), 3, 2027), 0, 'a dozen games say nothing');
assert.equal(roleTrust({ ovr: 45, age: 20, stats: [] }, 3, 2027), 0, 'a rookie has no past role');

// Whole teams: every AI team shares 240 minutes with one center starting almost everywhere, and the Roster order matches.
const g: any = newLeague(4),
  s = g.state,
  P = g.db.P;
const sim = g.simTeam(s, 5);
assert.deepEqual(
  sim.players.slice(0, 5).map((p: any) => p.id),
  g.aiOrder(s, 5).slice(0, 5),
  'the five listed first take the floor',
);
assert.ok(Math.abs(sim.players.reduce((a: number, p: any) => a + (p.target ?? 0), 0) - 240) < 12, 'targets add up to a game');

// Easy lineup: a star center is listed fifth (guards first) and still plays star minutes.
const mineIds: number[] = s.rosters[s.me].filter((x: number) => !P[x].inj),
  big = mineIds.find(x => P[x].pos === 'C' || P[x].pos === 'FC') ?? mineIds.find(x => P[x].grp === 'B')!;
setOverall(P[big], 75);
const adv: any = lineupAdvice(g, s, s.me);
assert.ok(adv.order.slice(0, 5).includes(big) && adv.minutes[big] >= 33, 'the 75 center plays ' + adv.minutes[big]);

// The label alone never changes an overall (one set by hand to a position he can't play does: positions.mts), and every
// rating raises it.
for (const p of Object.values(P).slice(0, 300) as any[]) {
  if (!p.r) continue;
  const o = ovrExact(p),
    w = ownWeights(p);
  for (const pos of ['PG', 'SF', 'PF', 'C']) assert.equal(ovrExact({ ...p, pos, grp: POS_GROUP[pos] }), o, p.name + ' as ' + pos);
  const all = (1 - w.big) * OVR_K.W + w.big * OVR_K.B; // the stretch of the overall (ratings.ts OVR_K)
  assert.ok(Math.abs(Object.values(w.W).reduce((a, b) => a + b, 0) + w.feel - all) < 1e-9 && Object.values(w.W).every(x => x > 0));
}
console.log('Rotation plan: gaps, positions, last season’s role, Easy lineup and a label-free overall passed.');
