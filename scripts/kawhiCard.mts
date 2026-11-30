import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Game } from '../src/engine/Game';
import { applyCard, PRESET_CARDS, upgradePresetCard } from '../src/engine/playerCard';
import { OLD_CARD_BUILDS } from '../src/data/cardBuilds';
import { autoTen, CRE_TEN, ZONE_TEN } from '../src/engine/tendencies';
import { mulberry32 } from '../src/engine/rng';

const card = JSON.parse(readFileSync(new URL('../public/cards/kawhi-leonard-2016-17.json', import.meta.url), 'utf8'));
const clone = <T,>(value: T): T => structuredClone(value);
assert.deepEqual(PRESET_CARDS[34], { label: card.label, card }, 'Prime Kawhi keeps its preset ID and exact downloadable build');
assert.equal(card.validation.options.rank, 0, 'First offensive option is zero, not one');
assert.ok(
  card.historical.dataNotes.some((line: string) => /third.*Defensive Player/.test(line)),
  '2017 DPOY finish is third',
);
assert.ok(!card.historical.dataNotes.some((line: string) => /second.*Defensive Player/.test(line)));
assert.equal(Object.keys(card.r).length, 20);
assert.ok(Object.values(card.r).every(value => Number.isInteger(value) && Number(value) >= 1 && Number(value) <= 99));
for (const keys of [ZONE_TEN, CRE_TEN]) assert.ok(Math.abs(keys.reduce((sum, key) => sum + card.ten[key], 0) - 100) < 0.02);

const archives = OLD_CARD_BUILDS[card.name].filter(build => build.preset === 34 && build.ten);
assert.equal(archives.length, 2, 'Both published prime builds remain recognizable without duplicate archives');
for (const archived of archives) {
  const old = { ...clone(card), ...clone(archived) };
  delete old.preset;
  for (const key of ['notes', 'sources', 'validation', 'historical'])
    if (!Object.prototype.hasOwnProperty.call(archived, key)) delete old[key];
  const row = { id: 'preset34', card: clone(old) };
  assert.equal(upgradePresetCard(row), true, 'Untouched earlier template upgrades');
  for (const key of ['r', 'pot', 'intg', 'ten', 'notes', 'sources', 'validation', 'historical'])
    assert.deepEqual(row.card[key], card[key], 'Upgrade refreshes ' + key);
  assert.equal(upgradePresetCard(row), false, 'Upgrade runs once');

  const reference = { id: 'preset34', card: clone(old) };
  reference.card.historical = clone(old.historical || card.historical);
  reference.card.historical.perGame.pts = 17.123;
  const editedReference = clone(reference.card.historical);
  upgradePresetCard(reference);
  assert.deepEqual(reference.card.historical, editedReference, 'A custom historical reference survives');

  for (const edit of [
    (copy: any) => copy.r.tp++,
    (copy: any) => copy.ten.usage++,
    (copy: any) => copy.intg.feel++,
    (copy: any) => copy.pot++,
    (copy: any) => copy.pers.work--,
  ]) {
    const custom = { id: 'preset34', card: clone(old) };
    edit(custom.card);
    const before = clone(custom);
    upgradePresetCard(custom);
    assert.deepEqual(custom, before, 'Explicit ability, style, potential and work edits are protected');
  }
}

Math.random = mulberry32(2026113034);
const game = Game.create(2026113034, [0]);
const player: any = clone(game.db.P[game.state.rosters[0][0]]);
player.age = card.age;
const before = clone(player);
assert.equal(applyCard(player, card, game.db.C), '');
for (const key of ['id', 'name', 'first', 'last', 'age', 'dob', 'rep', 'born', 'race', 'face', 'hist', 'stats', 'amt', 'exp'])
  assert.deepEqual(player[key], before[key], 'Applying the build preserves identity, history and contract: ' + key);
assert.equal(player.ovr, card.ovr, 'Published overall comes from the normal rating calculation');
assert.ok(player.tpot >= player.ovr);
assert.ok(player.tenBase && !player.tenLock, 'Authored style is anchored, not frozen');
assert.equal(autoTen(player, { rank: 0, mode: 'contend', roles: game.rolesOf(player) }), true);
for (const key of [...ZONE_TEN, ...CRE_TEN])
  assert.equal(player.ten[key], card.ten[key], 'AI refresh preserves authored shot preference ' + key);
const primeStyle = clone(player.ten);
player.age += 10;
assert.equal(autoTen(player, { rank: 0, mode: 'contend', roles: game.rolesOf(player) }), true);
assert.notDeepEqual(player.ten, primeStyle, 'Style still evolves with age');
console.log(
  'Prime Kawhi passed: exact template, first-option validation, corrected history, protected custom edits, safe library upgrades, identity preservation and evolving AI style.',
);
