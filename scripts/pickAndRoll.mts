// The Pick and roll offense gives its two men more of the shots (2026-12-24, tactics.ts PNR_USE). From 2026-11-30 the two
// lines that do it sat behind a comment, so the play worked without them and nothing noticed.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Game } from '../src/engine/Game';
import { GameSim } from '../src/engine/sim';
import { PNR_USE, TAC_DEFAULT, tacticEffects } from '../src/engine/tactics';
import { mulberry32 } from '../src/engine/rng';

// The two men: the best ball handler, and the best finisher among the other bigs (among the other four when he is the only
// big), so a passing big such as Giannis Antetokounmpo is never both. Nobody else's share is touched.
Math.random = mulberry32(4101);
const g: any = Game.create(4101, [0]),
  s = g.state,
  sims = s.teams.map((t: any) => g.simTeam(s, t.tid));
const men = (on: any[]) => {
  const handler = on.reduce((a, p) => (p.r.drb + p.r.pss > a.r.drb + a.r.pss ? p : a)),
    mates = on.filter(p => p !== handler),
    bigs = mates.filter(p => p.grp === 'B'),
    roller = (bigs.length ? bigs : mates).reduce((a, p) => (p.r.dnk + p.r.lay > a.r.dnk + a.r.lay ? p : a));
  return { handler, roller };
};
const shares = (on: any[]) =>
  tacticEffects({ ...TAC_DEFAULT, off: 'Pick and roll' }, TAC_DEFAULT, on, sims[11].players.slice(0, 5), () => 1).use;
assert.ok(PNR_USE.handler >= 1.1 && PNR_USE.roller >= 1.1, 'both men get clearly more of the shots');
for (const t of sims) {
  const on = t.players.slice(0, 5),
    { handler, roller } = men(on),
    use = shares(on);
  on.forEach((p: any) => {
    const want = p === handler ? PNR_USE.handler : p === roller ? PNR_USE.roller : 1;
    assert.ok(Math.abs((use.get(p) ?? 1) - want) < 1e-9, p.name + ': ' + use.get(p) + ', not ' + want);
  });
}
// A big who handles the ball best: with another big beside him, and as the only big.
for (const bigs of [2, 1]) {
  const on = sims[0].players.slice(0, 5).map((p: any, i: number) => ({ ...p, grp: i < bigs ? 'B' : 'W', r: { ...p.r } }));
  Object.assign(on[0].r, { drb: 90, pss: 90, dnk: 90, lay: 90 });
  const use = shares(on),
    { roller } = men(on);
  assert.equal(use.get(on[0]), PNR_USE.handler, 'the passing big is only the ball handler');
  assert.ok(roller !== on[0] && use.get(roller) === PNR_USE.roller, 'somebody else rolls');
  assert.equal(use.size, 2, 'and only those two get more');
}

// In games: the same teams and opponents, running the pick and roll with and without the extra shots.
const N = 90, // (over 40, chance alone moves either man's extra shots by a point and a half)
  real = { ...PNR_USE },
  sum = { on: [0, 0, 0], off: [0, 0, 0] };
for (const [k, use] of [
  ['off', { handler: 1, roller: 1 }],
  ['on', real],
] as const) {
  Object.assign(PNR_USE, use);
  for (let i = 0; i < 8; i++)
    for (let j = 0; j < N; j++) {
      Math.random = mulberry32(1000 * i + j + 1);
      const me = sims[i],
        sim: any = new GameSim(me, sims[(i + 1 + j) % sims.length], { norms: g.db.norms });
      sim.plan.home.base.off = 'Pick and roll';
      const box = sim.run().home.box,
        { handler, roller } = men(me.players.slice(0, 8)),
        shots = (id: number) => (box[id] ? box[id].fga + 0.44 * box[id].fta : 0),
        per = (id: number) => (box[id]?.min ? (240 * shots(id)) / box[id].min / 5 : 0);
      const team = Object.keys(box).reduce((a, id) => a + shots(+id), 0);
      sum[k][0] += per(handler.id) / team;
      sum[k][1] += per(roller.id) / team;
      sum[k][2]++;
    }
}
Object.assign(PNR_USE, real);
const gain = (i: number) => sum.on[i] / sum.on[2] / (sum.off[i] / sum.off[2]) - 1;
assert.ok(gain(0) > 0.03, 'the ball handler shoots more: ' + (100 * gain(0)).toFixed(1) + '%');
assert.ok(gain(1) > 0.02, 'the roll man shoots more: ' + (100 * gain(1)).toFixed(1) + '%');

// A tactic's effect must never hide in a comment again.
const hidden = readFileSync(new URL('../src/engine/tactics.ts', import.meta.url), 'utf8')
  .split('\n')
  .map((l, i) => [i + 1, l] as const)
  .filter(([, l]) => /\/\/.*(\b(um|pm|mul|add)\([^)]|\bfx\.\w+ ?[-+*]?=)/.test(l));
assert.deepEqual(hidden, [], 'tactics.ts has an effect inside a comment');

console.log(
  `Pick and roll: the ball handler takes ${(100 * gain(0)).toFixed(0)}% more shots and the roll man ${(100 * gain(1)).toFixed(0)}% more than without the play's extra share`,
);
