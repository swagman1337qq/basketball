// Elite scoring headroom changes a selection-share limit, never shooting accuracy
// or the player's authored appetite. Run: node --import tsx scripts/scorerHeadroom.mts
import assert from 'node:assert/strict';
import { newLeague } from './lib/headless.mts';
import { GameSim, scorerUsageHeadroom, type SimTeam } from '../src/engine/sim';
import { mulberry32 } from '../src/engine/rng';

const g = newLeague(19),
  normal = { ...g.simTeam(g.state, 0).players[0].r };
for (const key of Object.keys(normal)) normal[key] = key === 'ape' ? 4 : 50;
const elite = { ...normal, fg: 85, tp: 85, ft: 80, lay: 78, dnk: 75, ins: 75, drb: 85, oiq: 82, acc: 80, spd: 75 };
assert.equal(scorerUsageHeadroom(normal), 0);
assert.ok(scorerUsageHeadroom(elite) > 0.035 && scorerUsageHeadroom(elite) <= 0.05);
assert.equal(scorerUsageHeadroom({ ...normal, diq: 99, reb: 99, blk: 99, stl: 99 }), 0, 'defense cannot unlock scorer volume');
assert.equal(scorerUsageHeadroom({ ...normal, pss: 99, drb: 99, oiq: 99 }), 0, 'playmaking alone is not elite scoring');
assert.equal(scorerUsageHeadroom({ ...normal, fg: 99, tp: 99, drb: 20, oiq: 30, acc: 30 }), 0, 'a shooting specialist lacks creation');
assert.equal(scorerUsageHeadroom({ ...elite, diq: 1, stl: 1, blk: 1 }), scorerUsageHeadroom(elite), 'overall defense is irrelevant');

const targets = [36, 33, 31, 29, 28, 24, 21, 18, 14, 6];
const team = (tid: number): SimTeam => {
  const t = g.simTeam(g.state, tid);
  return {
    ...t,
    tactics: null,
    aiKeys: [],
    way: null,
    players: t.players.slice(0, 10).map((p: any, i: number) => ({
      ...p,
      r: { ...normal, endu: 65 },
      ovr: 55,
      target: targets[i],
      alpha: false,
      selfish: false,
      padder: false,
      heat: false,
      volatile: false,
      roles: [],
      rr: {},
      tend: { usg: 1, dom: 1, sf: 0.5, inv: 1 },
    })),
  };
};
const home = team(0),
  away = team(1),
  star = home.players[0];
star.r = { ...elite, endu: 75 };
star.ovr = 67; // a normal overall gap: the old extreme-roster exception is not in play
star.tend = { usg: 2.2, sf: 1, inv: 1, pass: 1 };
const identity = structuredClone(star);

function run(a: SimTeam, seed: number, previous: boolean, pbp = false) {
  Math.random = mulberry32(seed);
  const sim = new GameSim(structuredClone(a), structuredClone(away), { norms: g.db.norms, pbp });
  // The old policy is exactly the production calculation with zero new headroom.
  // No random calls or shot probabilities are replaced to construct this control.
  if (previous) for (const c of (sim as any).cache.values()) c.usageHeadroom = 0;
  return sim.run();
}
const totals = (previous: boolean) => {
  const sum = { pts: 0, fga: 0, fgm: 0, fta: 0, min: 0, team: 0 },
    t0 = performance.now();
  for (let seed = 42000; seed < 42120; seed++) {
    const result = run(home, seed, previous),
      b = result.home.box[star.id];
    for (const side of [result.home, result.away]) {
      const rows = Object.values(side.box);
      assert.equal(
        rows.reduce((s, p) => s + p.pts, 0),
        side.pts,
      );
      for (const p of rows) {
        assert.equal(p.pts, 2 * (p.fgm - p.tpm) + 3 * p.tpm + p.ftm);
        for (const v of Object.values(p)) if (typeof v === 'number') assert.ok(Number.isFinite(v));
      }
    }
    for (const k of ['pts', 'fga', 'fgm', 'fta', 'min']) sum[k] += b[k];
    sum.team += result.home.pts;
  }
  return { ...Object.fromEntries(Object.entries(sum).map(([k, v]) => [k, v / 120])), ms: performance.now() - t0 };
};
const before = totals(true),
  after = totals(false);
assert.ok(after.fga > before.fga + 0.8, 'a willing elite creator can actually take the previously clipped shots');
assert.ok(after.pts > before.pts + 1, 'elite scoring ceiling opens without a shooting buff');
assert.ok(after.fga < before.fga + 6 && after.pts < before.pts + 8, 'headroom is bounded');
assert.ok(Math.abs(after.min - before.min) < 1, 'this does not change the coach minutes targets');
assert.deepEqual(star, identity, 'all authored skills, tendencies and manual targets remain intact');

// More capacity does not tell a pass-first or low-usage player to shoot. With no
// other elite scorer on this roster, the whole match is identical to the old rule.
for (const [name, tend] of [
  ['pass-first', { usg: 0.4, sf: 0.2, inv: 1, pass: 1.8 }],
  ['low-usage', { usg: 0.2, sf: 0.7, inv: 0.2, pass: 0.7 }],
] as const) {
  const a = structuredClone(home);
  a.players[0].tend = { ...tend };
  for (let seed = 43000; seed < 43020; seed++) assert.deepEqual(run(a, seed, false), run(a, seed, true), name);
}
assert.deepEqual(run(home, 44000, false, true), run(home, 44000, false), 'watched and quick games agree');
console.log(JSON.stringify({ check: 'scorer headroom', before, after, passFirstAndLowUsageUnchanged: true, authoredStylePreserved: true }));
