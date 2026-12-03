import assert from 'node:assert/strict';
import { Game } from '../src/engine/Game';
import { GameSim } from '../src/engine/sim';
import { mulberry32 } from '../src/engine/rng';
import { createGameReplay } from '../src/ui/live/gameReplay';

const original = Math.random,
  g = Game.create(333, [0]),
  times: number[] = [];
try {
  for (let seed = 1; seed <= 20; seed++) {
    const home = g.simTeam(g.state, seed % g.state.teams.length),
      away = g.simTeam(g.state, (seed + 1) % g.state.teams.length),
      inputs = JSON.stringify([home, away]);
    Math.random = mulberry32(seed);
    const expected = new GameSim(structuredClone(home), structuredClone(away), {
      record: true,
      pbp: true,
      norms: structuredClone(g.db.norms),
    }).run();
    const afterExpected = Math.random();
    Math.random = mulberry32(seed);
    const start = performance.now(),
      replay = createGameReplay(home, away, g.db.norms);
    times.push(performance.now() - start);
    assert.deepEqual(replay.result, expected, 'recorded result equals the existing engine');
    assert.equal(Math.random(), afterExpected, 'preparing consumes exactly the ordinary game random draws');
    Math.random = () => {
      throw Error('Playback must not draw from the league RNG');
    };
    assert.equal(replay.sim.home.pts, 0);
    assert.equal(replay.sim.away.pts, 0);
    for (let i = 0; i < 20; i++) replay.step();
    assert.equal(replay.sim.done, false);
    replay.toEnd();
    replay.toEnd();
    replay.step();
    assert.deepEqual(replay.sim.result(), expected, 'playback reaches the exact stored score, all box fields, shots and play-by-play');
    assert.equal(JSON.stringify([home, away]), inputs, 'inputs unchanged');
    assert(replay.randomCount < 100000, 'bounded temporary random tape');
  }
} finally {
  Math.random = original;
}
times.sort((a, b) => a - b);
console.log(
  'PASS: 20 exact watched-game/engine outcomes; play-by-play, all stats and RNG parity; unchanged inputs; repeated finish harmless. Median preparation ' +
    times[10].toFixed(1) +
    ' ms, max ' +
    times[19].toFixed(1) +
    ' ms.',
);
