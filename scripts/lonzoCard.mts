// The rookie Lonzo Ball card (2017–18): the same build in the game and in the file, his real season adds up, applying it keeps
// who the player is, and in games he puts up his real numbers from his real spots.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Game } from '../src/engine/Game';
import { applyCard, PRESET_CARDS } from '../src/engine/playerCard';
import { autoTen, CRE_TEN, ZONE_TEN } from '../src/engine/tendencies';
import { mulberry32 } from '../src/engine/rng';
import { evaluateCard } from './cardAccuracyHarness.mts';

const card = JSON.parse(readFileSync(new URL('../public/cards/lonzo-ball-2017-18.json', import.meta.url), 'utf8'));
assert.deepEqual(PRESET_CARDS[36], { label: card.label, card }, 'Rookie Lonzo keeps its preset ID and exact downloadable build');
assert.equal(card.card, 2);
assert.equal(Object.keys(card.r).length, 22);
assert.ok(Object.values(card.r).every(value => Number.isInteger(value) && Number(value) >= 1 && Number(value) <= 99));
for (const keys of [ZONE_TEN, CRE_TEN]) assert.ok(Math.abs(keys.reduce((sum, key) => sum + card.ten[key], 0) - 100) < 0.02);

// His season, 203 of 564 in 52 games: the totals and the shot chart agree.
const { totals: T, perGame: G, nbaShotZones: Z } = card.historical;
assert.equal(T.pts, 2 * (T.fgm - T.tpm) + 3 * T.tpm + T.ftm);
assert.equal(T.reb, T.orb + T.drb);
assert.equal(
  Object.values(Z).reduce((sum: number, z: any) => sum + z.fga, 0),
  T.fga,
);
assert.equal(
  Object.values(Z).reduce((sum: number, z: any) => sum + z.fgm, 0),
  T.fgm,
);

// Applying him: a build, not a person.
Math.random = mulberry32(2026123136);
const game = Game.create(2026123136, [0]);
const player: any = structuredClone(game.db.P[game.state.rosters[0][0]]);
player.age = card.age;
const before = structuredClone(player);
assert.equal(applyCard(player, card, game.db.C), '');
for (const key of ['id', 'name', 'first', 'last', 'age', 'dob', 'rep', 'born', 'race', 'face', 'hist', 'stats', 'amt', 'exp'])
  assert.deepEqual(player[key], before[key], 'Applying the build preserves identity, history and contract: ' + key);
assert.equal(player.ovr, card.ovr, 'Published overall comes from the normal rating calculation');
assert.equal(player.tpot, card.pot);
assert.ok(player.tenBase && !player.tenLock, 'Authored style is anchored, not frozen');
assert.equal(autoTen(player, { rank: 3, mode: 'rebuild' }), true);
for (const key of [...ZONE_TEN, ...CRE_TEN])
  assert.equal(player.ten[key], card.ten[key], 'AI refresh preserves authored shot preference ' + key);

// In games: eight teams he wasn't tuned on, 40 games each, 34.2 minutes.
const r = evaluateCard(card, {
  games: 40,
  seeds: [32001, 32048, 32098, 32150, 32212, 32259, 32309, 32361],
  rank: 3,
  modes: ['authored'],
}).authored!;
const near = (what: string, got: number, real: number, by: number) =>
  assert.ok(Math.abs(got - real) <= by, `${what} ${got.toFixed(3)}, really ${real.toFixed(3)} (at most ${by} apart)`);
near('points', r.pts, G.pts, 1.5);
near('shots', r.fga, G.fga, 1.5);
near('threes', r.tpa, G.tpa, 0.9);
near('free throws', r.fta, G.fta, 0.4);
near('rebounds', r.orb + r.drb, G.reb, 1);
near('assists', r.ast, G.ast, 0.9);
near('steals', r.stl, G.stl, 0.3);
near('blocks', r.blk, G.blk, 0.3); // 0.7 on these short benches, 0.8 over whole seasons (docs/LONZO_BALL_CARD.md)
near('turnovers', r.tov, G.tov, 0.35);
near('fouls', r.pf, G.pf, 0.35);
near('field goals', r.fg, G.fg, 0.035);
near('threes made', r.tp, G.tp, 0.045);
near('free throws made', r.ft, G.ft, 0.075);
for (const [zone, by] of Object.entries({ rim: 0.04, paint: 0.03, mid: 0.04, corner: 0.02, aboveBreak: 0.03 }))
  near(zone + ' shots', (r.zones as any)[zone].share, Z[zone].share, by);
console.log(
  `Rookie Lonzo passed: ${r.pts.toFixed(1)} points on ${r.fga.toFixed(1)} shots (really ${G.pts.toFixed(1)} on ${G.fga.toFixed(1)}), ${(100 * r.fg).toFixed(1)}% from the field (${(100 * G.fg).toFixed(1)}%), ${(100 * (r.zones as any).rim.share).toFixed(0)}% of them at the rim (${(100 * Z.rim.share).toFixed(0)}%)`,
);
