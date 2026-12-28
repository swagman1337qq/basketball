import assert from 'node:assert/strict';
import fs from 'node:fs';
import { applyCard, cardUndoSnapshot, modernCard, PRESET_CARDS, restoreCardUndo, upgradePresetCard } from '../src/engine/playerCard';
import { Game } from '../src/engine/Game';
import { mulberry32 } from '../src/engine/rng';
import { seasonLine } from '../src/engine/amateurStats';

const audit = JSON.parse(fs.readFileSync(new URL('../docs/PLAYER_CARD_REFINEMENT_2026-11-27.json', import.meta.url), 'utf8'));
const realism = JSON.parse(fs.readFileSync(new URL('../docs/PLAYER_CARD_REALISM_2026-11-27.json', import.meta.url), 'utf8'));
// 2026-11-30: steals are credited less heavily to the man on the ball (sim.ts STEAL_CREDIT); each card's Steals was refit
// so it posts the steals it was reviewed with. The shipped build is the review's with that one rating changed.
const steals = JSON.parse(fs.readFileSync(new URL('../docs/PLAYER_CARD_STEALS_2026-11-30.json', import.meta.url), 'utf8'));
const clone = (value: any) => structuredClone(value);
const bronny = JSON.parse(fs.readFileSync(new URL('../docs/BRONNY_JAMES_CARD_2026-12-03.json', import.meta.url), 'utf8'));
// 2026-12-25: who commits a foul goes by position, age and stamina (sim.ts foulWeight); the foul habit of 25 cards was refit so
// they commit their real fouls again.
const fouls = JSON.parse(fs.readFileSync(new URL('../docs/PLAYER_CARD_FOULS_2026-12-25.json', import.meta.url), 'utf8'));
// 2026-12-26: a card's dunk share is its player's real one (dunks per restricted-area shot), and the card says so (format 2).
const dunks = JSON.parse(fs.readFileSync(new URL('../docs/PLAYER_CARD_DUNKS_2026-12-26.json', import.meta.url), 'utf8'));
// 2026-12-28: Perimeter and Interior Defense, made by hand; nothing else about a card changed (`ovr` follows the ratings).
const defense = JSON.parse(fs.readFileSync(new URL('../docs/PLAYER_CARD_DEFENSE_2026-12-28.json', import.meta.url), 'utf8'));
const reviewed = (card: any, label: string) => {
  if (label === bronny.label) return clone(bronny.finalCard);
  const refit = steals.cards.find((x: any) => x.label === label);
  return refit ? { ...clone(card), r: { ...card.r, stl: refit.after } } : card;
};
const shipped = (card: any, label: string) => {
  const build = clone(reviewed(card, label)),
    refit = fouls.cards.find((x: any) => x.label === label),
    dunk = dunks.cards.find((x: any) => x.label === label),
    two = defense.cards.find((x: any) => x.label === label);
  build.card = 2;
  if (refit) build.ten.fouls = refit.after;
  if (dunk) build.ten.dunk = dunk.after;
  if (dunk?.college) build.am.habits.dunk = dunk.college.after;
  Object.assign(build.r, { pdef: two.pdef, idef: two.idef });
  build.ovr = two.shows;
  return build;
};
assert.equal(audit.cards.length, 37);
assert.ok(PRESET_CARDS.length >= 34);
Math.random = mulberry32(92737);
const game = Game.create(92737, [0]);
const carrier = game.db.P[game.state.rosters[0][0]];
let upgraded = 0;
for (const record of audit.cards) {
  const latest = realism.cards.find((x: any) => x.index === record.index);
  assert.ok(latest, record.label + ' overall review');
  const card = shipped(latest.revised, record.label);
  assert.deepEqual(
    JSON.parse(fs.readFileSync(new URL('../public/cards/' + latest.file, import.meta.url), 'utf8')),
    card,
    record.label + ' downloadable build matches shipped template',
  );
  assert.deepEqual(
    card.historical,
    record.index === 15 ? bronny.finalCard.historical : record.revised.historical,
    record.label + ' exact references preserved',
  );
  if (record.index === 15) {
    assert.equal(bronny.totalGames, 320000);
    assert.equal(bronny.fitPassed, true);
    assert.equal(bronny.integrityPassed, true);
    assert.deepEqual(bronny.issues, []);
    assert.equal(card.r.ins, 20);
    assert.equal(card.r.dnk, 40);
    assert.equal(card.historical.totals.min, 181);
    const { min, minutesApproximate, ...actual } = card.historical.totals;
    const { min: oldMin, minutesApproximate: oldApprox, ...expected } = record.revised.historical.totals;
    assert.deepEqual(actual, expected, 'All other Bronny historical season totals are retained');
  }
  assert.equal(Object.keys(card.r).length, 22, record.label + ' all ratings');
  assert.ok(Object.values(card.r).every(v => Number.isInteger(v) && Number(v) >= 1 && Number(v) <= 99));
  assert.ok(
    Object.values(card.ten).every(v => typeof v === 'number' && Number.isFinite(v)),
    record.label + ' finite tendencies',
  );
  for (const keys of [
    ['ra', 'paint', 'mid', 'c3', 'atb'],
    ['cns', 'pullup', 'step', 'fade'],
  ])
    assert.ok(Math.abs(keys.reduce((sum, key) => sum + card.ten[key], 0) - 100) < 0.02, record.label + ' complete shares');
  const source = record.reference.totals;
  assert.equal(source.pts, 2 * source.fgm + source.tpm + source.ftm, record.label + ' source scoring identity');
  assert.equal(source.reb, source.orb + source.drb, record.label + ' source rebounding identity');
  const p = clone(carrier),
    before = clone(p),
    undo = cardUndoSnapshot(p);
  assert.equal(applyCard(p, card, game.db.C), '');
  for (const key of ['id', 'name', 'first', 'last', 'age', 'dob', 'rep', 'born', 'raised', 'race', 'face', 'hist', 'contract', 'tid'])
    assert.deepEqual(p[key], before[key], record.label + ' identity/history ' + key);
  assert.deepEqual(p.r, card.r);
  assert.ok(p.tpot >= p.ovr);
  assert.equal(restoreCardUndo(p, undo, game.db.C), '');
  assert.deepEqual(p.r, before.r, record.label + ' undo');
  assert.deepEqual(p.am, before.am, record.label + ' undo restores college build');
  assert.deepEqual(p.dx, before.dx, record.label + ' undo restores pending translation');
  const customCollege = clone(carrier);
  customCollege.am = { r: { ...carrier.r, pss: 23 }, habits: { usage: 29 }, zones: { ra: 50, paint: 20, mid: 20, c3: 2, atb: 8 } };
  customCollege.dx = { o: 4, c: -3, sh: { tp: 2 }, tier: 'different' };
  const collegeBefore = clone(customCollege),
    collegeUndo = cardUndoSnapshot(customCollege);
  assert.equal(applyCard(customCollege, card, game.db.C), '');
  assert.equal(restoreCardUndo(customCollege, JSON.parse(JSON.stringify(collegeUndo)), game.db.C), '');
  assert.deepEqual(customCollege.am, collegeBefore.am, record.label + ' persisted undo restores existing college edits');
  assert.deepEqual(customCollege.dx, collegeBefore.dx, record.label + ' persisted undo restores existing translation');
  if (record.collegeCheck) {
    const source = record.collegeCheck;
    for (const id of [85001, 85002, 85501, 86200]) {
      const make = () => ({
        id,
        age: card.age,
        r: {},
        intg: { feel: 50, poise: 50 },
        pers: {},
        pot: card.pot,
        from: { lg: 'NCAA', team: source.entry.school },
      });
      const actual: any = make(),
        expected: any = make();
      assert.equal(applyCard(actual, card, {}), '');
      // (with the installed build's two defensive ratings: the tested one is from before them)
      const tested = { ...source.card, r: { ...source.card.r, pdef: card.r.pdef, idef: card.r.idef } };
      assert.equal(applyCard(expected, tested, {}), '');
      // The installed build says how often he dunks in college (am.habits.dunk); the tested build reads it from the dunk rules of
      // its day, so the comparison uses the installed one.
      if (card.am?.habits?.dunk != null) expected.ten.dunk = card.am.habits.dunk;
      assert.deepEqual(
        seasonLine(actual, source.entry.year, 0).disp,
        seasonLine(expected, source.entry.year, 0).disp,
        record.label + ' installed college build matches its tested build',
      );
    }
  }
  if (record.index >= 33) {
    if (record.index === 36) {
      assert.equal(PRESET_CARDS[33].label, record.label, 'MKG is offered in the built-in library');
      assert.deepEqual(PRESET_CARDS[33].card, card, 'MKG preset is the exact reviewed downloadable build');
    }
    continue;
  }
  assert.equal(PRESET_CARDS[record.index].label, record.label, 'preset positions stay stable');
  assert.deepEqual(PRESET_CARDS[record.index].card, card);
  const published = { id: 'preset' + record.index, card: clone(record.revised) };
  upgradePresetCard(published);
  for (const key of ['r', 'pot', 'intg', 'ten', 'am', 'validation'])
    assert.deepEqual(published.card[key], card[key], record.label + ' prior published template updates ' + key);
  const old = record.previous;
  const row = { id: 'preset' + record.index, card: clone(old) };
  if (upgradePresetCard(row)) upgraded++;
  assert.deepEqual(row.card.r, card.r, record.label + ' untouched copy gets revised ratings');
  assert.deepEqual(row.card.ten, card.ten, record.label + ' untouched copy gets revised style');
  assert.deepEqual(row.card.am, card.am, record.label + ' untouched college build updates');
  assert.deepEqual(row.card.pot, card.pot, record.label + ' potential-only update is recognized');
  assert.equal(upgradePresetCard(row), false, record.label + ' upgrade is idempotent');
  const edits: Array<(c: any) => void> = [
    c => {
      c.r.pss = c.r.pss >= 98 ? c.r.pss - 1 : c.r.pss + 1;
    },
    c => {
      c.ten.usage = c.ten.usage === 50 ? 51 : 50;
    },
    c => {
      c.pot += 1;
    },
    c => {
      c.intg.feel = c.intg.feel === 50 ? 51 : 50;
    },
    c => {
      c.pers.work = c.pers.work === 50 ? 51 : 50;
    },
    c => {
      c.am = { ...(c.am || {}), r: { ...(c.am?.r || c.r), pss: 13 } };
    },
  ];
  for (const edit of edits) {
    // An edited copy keeps every edit. One from before 2026-12-26 is only read in today's format: the dunks it played.
    const custom = { id: 'preset' + record.index, card: clone(old) };
    edit(custom.card);
    const expected = modernCard(clone(custom.card));
    // The two defensive ratings come along when his other ratings are today's: they're new, not something you edited.
    const { pdef, idef, ...before } = card.r;
    if (JSON.stringify(expected.r) === JSON.stringify(before)) Object.assign(expected.r, { pdef, idef });
    assert.equal(expected.card, 2);
    assert.deepEqual({ ...expected.ten, dunk: 0 }, { ...custom.card.ten, dunk: 0 });
    assert.equal(upgradePresetCard(custom), true, record.label + ' older format is read once');
    assert.deepEqual(custom.card, expected, record.label + ' explicit edits are protected');
    assert.equal(upgradePresetCard(custom), false);
    const today = { id: 'preset' + record.index, card: clone(card) };
    edit(today.card);
    const kept = clone(today.card);
    assert.equal(upgradePresetCard(today), false, record.label + ' edits of the current card are protected');
    assert.deepEqual(today.card, kept);
  }
  const notes = { id: 'preset' + record.index, card: { ...clone(old), notes: 'My custom scouting notes', sources: ['my-source'] } };
  upgradePresetCard(notes);
  assert.equal(notes.card.notes, 'My custom scouting notes');
  assert.deepEqual(notes.card.sources, ['my-source']);
}
for (const candidate of realism.candidates.filter((x: any) => x.accepted)) {
  assert.ok(candidate.errorAfter <= candidate.errorBefore * 0.98);
  assert.ok(candidate.fullErrorAfter <= candidate.fullErrorBefore * 0.98);
  assert.deepEqual(candidate.issues, []);
}
console.log(
  `Checked ${audit.cards.length} cards: source identities, finite complete builds, import/apply/undo, ${upgraded} untouched preset updates, stable IDs and protected rating/style/potential/feel/work/college/reference edits.`,
);
