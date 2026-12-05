// Expected shot quality must draw rim attention even when raw usage is modest.
// The neutral control disables only the cached threat weight; no makes, boxes or random draws are forced.
import assert from 'node:assert/strict';
import { Game } from '../src/engine/Game';
import { GameSim, type ShotEvent } from '../src/engine/sim';
import { mulberry32 } from '../src/engine/rng';
Math.random = mulberry32(20401205);
const g: any = Game.create(20401205, [0], { spectate: true });
const home = g.simTeam(g.state, 0),
  away = g.simTeam(g.state, 1);
const target = home.players.filter(p => p.grp === 'B').sort((a, b) => b.target - a.target)[0];
assert(target);
target.r = {
  hgt: 70,
  stre: 79,
  spd: 77,
  acc: 59,
  jmp: 77,
  endu: 64,
  ins: 89,
  dnk: 87,
  lay: 84,
  ft: 48,
  fg: 48,
  tp: 42,
  oiq: 62,
  diq: 75,
  blk: 80,
  stl: 63,
  drb: 47,
  pss: 48,
  reb: 74,
  box: 59,
  hIn: 84,
  ape: 4,
};
target.ovr = 63;
target.target = 32;
target.roles = [];
target.hot = 0;
target.heat = false;
target.tend = { ...target.tend, usg: 1, zs: { rim: 0.7, mid: 0.25, c3: 0.01, atb: 0.04 }, pf: 0.8 };
const norms = { ...g.db.norms, adj: { ...g.db.norms.adj, rim: 0.06 } };
const savedStats = JSON.stringify(Object.values(g.db.P).map((p: any) => p.stats));
function run(neutral: boolean) {
  let rim = 0,
    open = 0,
    points = 0;
  for (let i = 0; i < 160; i++) {
    Math.random = mulberry32(731000 + i);
    const sim: any = new GameSim(structuredClone(home), structuredClone(away), {
      norms,
      onShot: (e: Readonly<ShotEvent>) => {
        if (e.shooterId === target.id && e.zone === 'rim') {
          rim++;
          if (e.contest === 'open') open++;
        }
      },
    });
    if (neutral) for (const c of sim.cache.values()) c.scoringThreat = 1;
    const result = sim.run();
    points += result.home.pts + result.away.pts;
    for (const side of [result.home, result.away]) {
      assert.equal(
        Object.values(side.box).reduce((n: number, b: any) => n + b.pts, 0),
        side.pts,
      );
      for (const b of Object.values(side.box) as any[]) {
        assert.equal(b.pts, 2 * b.fgm + b.tpm + b.ftm);
        assert(b.fgm <= b.fga && b.tpm <= b.tpa && b.ftm <= b.fta);
      }
    }
  }
  return { rim, open, rate: open / rim, points };
}
const before = run(true),
  after = run(false);
assert(before.rim > 300 && after.rim > 300, 'enough independent rim opportunities');
assert(after.rate < before.rate - 0.01, JSON.stringify({ before, after }));
assert.equal(JSON.stringify(Object.values(g.db.P).map((p: any) => p.stats)), savedStats, 'gameplay preserves stored career statistics');
const cacheOf = (team: any, seed: number) => {
  Math.random = mulberry32(seed);
  const sim: any = new GameSim(structuredClone(team), structuredClone(away), { norms });
  return sim.cache.get(sim.teams.home.players.find((p: any) => p.id === target.id)).scoringThreat;
};
const ftOnly = structuredClone(home);
ftOnly.players.find(p => p.id === target.id)!.r.ft = 95;
assert.equal(cacheOf(home, 1), cacheOf(home, 2), 'random game-night form cannot change predicted ability');
assert.equal(cacheOf(home, 1), cacheOf(ftOnly, 1), 'FT accuracy is separate from field-shot threat');
// Reused lineup data must track substitutions, in-place reordering and short-handed sides.
const lineupSim: any = new GameSim(structuredClone(home), structuredClone(away), { norms });
const originalOn = lineupSim.on.home.slice();
const first = lineupSim.lineup('home');
lineupSim.on.home = originalOn.slice();
assert.equal(lineupSim.lineup('home'), first, 'unchanged membership reuses the lineup data');
lineupSim.on.home.reverse();
const reordered = lineupSim.lineup('home');
assert.notEqual(reordered, first, 'ordered membership changes invalidate cached indices');
assert.equal(reordered.key, first.key, 'the same five retain their lineup-stat identity');
assert.equal(reordered.caches[0], lineupSim.cache.get(lineupSim.on.home[0]));
const substitute = lineupSim.teams.home.players.find((p: any) => !lineupSim.on.home.includes(p));
assert(substitute);
lineupSim.on.home[0] = substitute;
assert.notEqual(lineupSim.lineup('home').key, first.key, 'a substitution changes the lineup-stat identity');
lineupSim.on.home.pop();
const short = lineupSim.lineup('home');
assert.equal(short.players.length, 4);
assert.equal(
  short.key,
  lineupSim.on.home
    .map((p: any) => p.id)
    .sort((a: number, b: number) => a - b)
    .join(','),
);
const liveCache = lineupSim.cache.get(lineupSim.on.home[0]);
liveCache.defense.loss += 0.01;
assert.equal(short.caches[0].defense.loss, liveCache.defense.loss, 'workload updates use live cache references');
console.log(
  'PASS: ability-based rim attention, neutral control, unchanged histories, independent FT/form; ' + JSON.stringify({ before, after }),
);
