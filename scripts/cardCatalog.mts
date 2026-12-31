import 'fake-indexeddb/auto';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { db } from '../src/db/saves';
import { PRESET_CARDS } from '../src/engine/playerCard';
import type { CardRow } from '../src/db/cards';
import { cardChoices, cardTitle } from '../src/ui/cardChoices';

type CardLibrary = typeof import('../src/db/cards');
const originalPresetCount = 33,
  mkgId = 'preset33',
  mkg = JSON.parse(readFileSync(new URL('../public/cards/michael-kidd-gilchrist-2012-13.json', import.meta.url), 'utf8')),
  kawhiId = 'preset34',
  kawhi = JSON.parse(readFileSync(new URL('../public/cards/kawhi-leonard-2016-17.json', import.meta.url), 'utf8')),
  wigginsId = 'preset35',
  wiggins = JSON.parse(readFileSync(new URL('../public/cards/andrew-wiggins-2014-15.json', import.meta.url), 'utf8')),
  lonzoId = 'preset36',
  lonzo = JSON.parse(readFileSync(new URL('../public/cards/lonzo-ball-2017-18.json', import.meta.url), 'utf8')),
  clone = <T,>(value: T): T => structuredClone(value),
  presetRows: CardRow[] = PRESET_CARDS.map(({ label, card }, i) => ({ id: 'preset' + i, card: { ...clone(card), label } })),
  presetIds = presetRows.map(row => row.id),
  mkgRow = { id: mkgId, card: clone(mkg) },
  kawhiRow = { id: kawhiId, card: clone(kawhi) },
  wigginsRow = { id: wigginsId, card: clone(wiggins) },
  lonzoRow = { id: lonzoId, card: clone(lonzo) };

assert.equal(
  PRESET_CARDS.length,
  originalPresetCount + 4,
  'MKG, prime Kawhi, rookie Wiggins and rookie Lonzo append to the original 33 presets',
);
assert.deepEqual(PRESET_CARDS[originalPresetCount], { label: mkg.label, card: mkg }, 'The library offers the exact reviewed MKG card');
assert.deepEqual(
  PRESET_CARDS[originalPresetCount + 1],
  { label: kawhi.label, card: kawhi },
  'The library offers the exact prime Kawhi card',
);
assert.deepEqual(
  PRESET_CARDS[originalPresetCount + 2],
  { label: wiggins.label, card: wiggins },
  'The library offers the exact rookie Wiggins card',
);
assert.deepEqual(
  PRESET_CARDS[originalPresetCount + 3],
  { label: lonzo.label, card: lonzo },
  'The library offers the exact rookie Lonzo card',
);

// The current catalogue stays selectable even when a saved preset was edited
// or deleted. Building the menu must never overwrite those saved decisions.
const menuInput = clone(presetRows),
  editedBronny = menuInput.find(row => row.id === 'preset15')!;
editedBronny.card.r.ins = 1;
editedBronny.card.pers.work = 99;
editedBronny.card.notes = 'Keep my custom rookie';
menuInput.splice(
  menuInput.findIndex(row => row.id === mkgId),
  1,
);
const menuSnapshot = clone(menuInput),
  menu = cardChoices(menuInput),
  currentBronny = menu.ready.find(row => row.key === 'ready:15')!;
assert.equal(menu.ready.length, PRESET_CARDS.length, 'Every current ready-made card remains selectable');
assert.deepEqual(currentBronny.card, presetRows[15].card, 'Bronny opens the exact reviewed build');
assert(currentBronny.title.startsWith('James, Bronny'), 'Bronny is listed under James');
assert.equal(currentBronny.savedId, undefined, 'Opening current Bronny creates a separate draft from an edited preset');
assert.deepEqual(menu.saved.find(row => row.savedId === 'preset15')!.card, editedBronny.card, 'Edited Bronny stays selectable unchanged');
assert(
  menu.ready.some(row => row.key === 'ready:33' && !row.savedId),
  'A deleted saved card is still available as a current template',
);
assert.deepEqual(menuInput, menuSnapshot, 'Constructing the menu never mutates saved cards or resurrects deleted rows');
assert.equal(cardChoices(presetRows).saved.length, 0, 'Unedited saved presets appear once in the current group');
assert.equal(cardChoices([]).ready.length, PRESET_CARDS.length, 'An empty saved library can still open every current template');
assert.equal(
  cardTitle({ first: 'Michael', last: 'Kidd-Gilchrist', name: 'Michael Kidd-Gilchrist', label: mkg.label }),
  mkg.label.replace('Michael Kidd-Gilchrist', 'Kidd-Gilchrist, Michael'),
);
assert.equal(
  cardTitle({ first: 'Gary', last: 'Payton', name: 'Gary Payton II', label: 'Gary Payton II – Rookie' }),
  'Payton, Gary II – Rookie',
);
assert.equal(
  cardTitle({ first: 'Juan', last: 'de la Cruz', name: 'Juan de la Cruz', label: 'My custom guard' }),
  'de la Cruz, Juan — My custom guard',
);
assert.equal(cardTitle({ name: 'Nguyen Van Hung', familyFirst: true }), 'Nguyen, Van Hung');
const sorted = cardChoices([
  { id: 'z', card: { name: 'Mark Zeller', last: '' } },
  { id: 'b', card: { first: 'Bronny', last: 'James', name: 'Bronny James' } },
  { id: 'a', card: { first: 'Bam', last: 'Adebayo', name: 'Bam Adebayo' } },
  { id: 'c', card: { first: 'LeBron', last: 'James', name: 'LeBron James' } },
]).saved;
assert.deepEqual(
  sorted.map(row => row.savedId),
  ['a', 'b', 'c', 'z'],
  'Saved cards sort by surname, then given name, with a missing-surname fallback',
);

// Keep both legacy inline players and archived players in storage. Merely opening
// the shared library must never apply a card or rewrite either kind of league.
const player = {
  ...clone(mkg),
  id: 17,
  name: 'My league player',
  tid: 4,
  r: { ...mkg.r, spd: 41 },
  cardName: mkg.name,
  cardPreset: 33,
  contract: { amt: 8, exp: 2031 },
  stats: [{ season: 2029, gp: 5, pts: 73 }],
  hist: [{ season: 2029, text: 'User history' }],
};
await db.saves.put({
  id: 'catalog-league',
  name: 'Existing league',
  createdAt: 1,
  updatedAt: 2,
  summary: 'Keep this league unchanged',
  data: {
    db: { P: { 17: clone(player) }, boxes: {}, cards: [{ id: 'league-custom', card: clone(mkg) }] },
    state: { rosters: { 4: [17] } },
  } as any,
});
await db.players.put({ saveId: 'archived-league', pid: '17', raw: clone(player) });
await db.meta.put({ key: 'unrelated-setting', value: { enabled: true } });
const leagueSnapshot = async () => ({
  saves: await db.saves.toArray(),
  players: await db.players.toArray(),
  boxes: await db.boxes.toArray(),
  index: await db.saveIndex.toArray(),
  otherMeta: (await db.meta.toArray()).filter(row => row.key !== 'cards'),
});
const originalLeagues = await leagueSnapshot();
const unchangedLeagues = async () =>
  assert.deepEqual(
    await leagueSnapshot(),
    originalLeagues,
    'Loading the catalogue leaves all league/player data and other settings unchanged',
  );

let session = 0,
  previous: CardLibrary | undefined;
async function reopenLibrary() {
  db.close();
  await db.open();
  // A new module instance resets cards.ts's in-memory cache, just like reopening
  // the app, while fake-indexeddb retains the database written by the last session.
  const url = new URL('../src/db/cards.ts', import.meta.url);
  url.searchParams.set('catalog-session', String(session++));
  const library: CardLibrary = await import(url.href);
  assert.notEqual(library, previous, 'Each reopen starts with a fresh library module');
  previous = library;
  return library;
}
const storedLibrary = async () => (await db.meta.get('cards'))!.value as { cards: CardRow[]; presets: string[] };
const once = (rows: CardRow[]) => assert.equal(rows.filter(row => row.id === mkgId).length, 1, 'MKG is offered exactly once');

try {
  const fresh = await reopenLibrary();
  assert.deepEqual(fresh.cardLib(), presetRows, 'A fresh library exposes every preset before its storage load');
  await Promise.all([fresh.loadCards(), fresh.loadCards()]);
  assert.deepEqual(fresh.cardLib(), presetRows, 'A fresh library includes the MKG preset');
  once(fresh.cardLib());
  assert.deepEqual(await storedLibrary(), { cards: presetRows, presets: presetIds }, 'All fresh presets are persisted');
  await unchangedLeagues();

  const freshAgain = await reopenLibrary();
  await freshAgain.loadCards();
  assert.deepEqual(freshAgain.cardLib(), presetRows, 'Reopening a fresh library preserves the exact catalogue');
  once(freshAgain.cardLib());
  await unchangedLeagues();

  // Simulate an existing browser that has seen the old catalogue, edited one
  // preset, created its own card and deliberately deleted another old preset.
  const deletedId = 'preset4',
    editedId = 'preset7',
    oldRows = clone(presetRows.slice(0, originalPresetCount)).filter(row => row.id !== deletedId),
    edited = oldRows.find(row => row.id === editedId)!;
  edited.card.r.spd = edited.card.r.spd === 41 ? 42 : 41;
  edited.card.notes = 'My saved preset edit';
  oldRows.push({
    id: 'custom-card',
    card: { ...clone(mkg), name: 'Custom wing', label: 'My own card', notes: 'Keep every custom field', custom: { values: [1, 2] } },
  });
  const originalRows = clone(oldRows),
    oldIds = presetIds.slice(0, originalPresetCount),
    upgradedRows = [...originalRows, mkgRow, kawhiRow, wigginsRow, lonzoRow];
  await db.meta.put({ key: 'cards', value: { cards: oldRows, presets: oldIds } });

  const saved = await reopenLibrary();
  await Promise.all([saved.loadCards(), saved.loadCards()]);
  assert.deepEqual(saved.cardLib(), upgradedRows, 'An existing library only appends the new cards and preserves all existing/custom cards');
  assert(!saved.cardLib().some(row => row.id === deletedId), 'An intentionally deleted earlier preset stays deleted');
  once(saved.cardLib());
  assert.deepEqual(await storedLibrary(), { cards: upgradedRows, presets: presetIds }, 'MKG and its offered marker persist together');
  await unchangedLeagues();

  const savedAgain = await reopenLibrary();
  await savedAgain.loadCards();
  assert.deepEqual(savedAgain.cardLib(), upgradedRows, 'A later session preserves the addition and existing edits');
  once(savedAgain.cardLib());
  assert.deepEqual(await storedLibrary(), { cards: upgradedRows, presets: presetIds });
  await unchangedLeagues();

  await savedAgain.setCardLib(savedAgain.cardLib().filter(row => row.id !== mkgId));
  assert.deepEqual(
    await storedLibrary(),
    { cards: [...originalRows, kawhiRow, wigginsRow, lonzoRow], presets: presetIds },
    'Deleting MKG retains its offered marker',
  );
  const afterDeletion = await reopenLibrary();
  await afterDeletion.loadCards();
  assert.deepEqual(
    afterDeletion.cardLib(),
    [...originalRows, kawhiRow, wigginsRow, lonzoRow],
    'An intentionally deleted MKG stays deleted after reopening',
  );
  assert(!afterDeletion.cardLib().some(row => row.id === mkgId));
  assert.deepEqual(await storedLibrary(), { cards: [...originalRows, kawhiRow, wigginsRow, lonzoRow], presets: presetIds });
  await unchangedLeagues();

  // A library that already had MKG (the 34-card catalogue) gets only the later cards, once.
  const withMkg = [...originalRows, mkgRow];
  await db.meta.put({ key: 'cards', value: { cards: clone(withMkg), presets: presetIds.slice(0, originalPresetCount + 1) } });
  const later = await reopenLibrary();
  await Promise.all([later.loadCards(), later.loadCards()]);
  assert.deepEqual(
    later.cardLib(),
    [...withMkg, kawhiRow, wigginsRow, lonzoRow],
    'A 34-card library appends only prime Kawhi, rookie Wiggins and rookie Lonzo',
  );
  assert.equal(later.cardLib().filter(row => row.id === kawhiId).length, 1, 'prime Kawhi is offered exactly once');
  assert.deepEqual(await storedLibrary(), { cards: [...withMkg, kawhiRow, wigginsRow, lonzoRow], presets: presetIds });
  await unchangedLeagues();

  // The 35-card catalogue (everybody's until 2026-12-27) gets only rookie Wiggins and rookie Lonzo, once.
  const withKawhi = [...originalRows, mkgRow, kawhiRow];
  await db.meta.put({ key: 'cards', value: { cards: clone(withKawhi), presets: presetIds.slice(0, originalPresetCount + 2) } });
  const latest = await reopenLibrary();
  await Promise.all([latest.loadCards(), latest.loadCards()]);
  assert.deepEqual(
    latest.cardLib(),
    [...withKawhi, wigginsRow, lonzoRow],
    'A 35-card library appends only rookie Wiggins and rookie Lonzo',
  );
  assert.deepEqual(await storedLibrary(), { cards: [...withKawhi, wigginsRow, lonzoRow], presets: presetIds });
  await unchangedLeagues();

  // The 36-card catalogue (everybody's until 2026-12-31) gets only rookie Lonzo, once.
  const withWiggins = [...originalRows, mkgRow, kawhiRow, wigginsRow];
  await db.meta.put({ key: 'cards', value: { cards: clone(withWiggins), presets: presetIds.slice(0, originalPresetCount + 3) } });
  const newest = await reopenLibrary();
  await Promise.all([newest.loadCards(), newest.loadCards()]);
  assert.deepEqual(newest.cardLib(), [...withWiggins, lonzoRow], 'A 36-card library appends only rookie Lonzo');
  assert.deepEqual(await storedLibrary(), { cards: [...withWiggins, lonzoRow], presets: presetIds });
  await unchangedLeagues();
} finally {
  await db.delete();
}

console.log(
  'Card catalogue passed: fresh/saved MKG, prime Kawhi, rookie Wiggins and rookie Lonzo visibility, one-time persistence, intentional deletion, preserved edits/custom cards and unchanged leagues.',
);
