import assert from 'node:assert/strict';
import { Game } from '../src/engine/Game';
import { FRANCHISES } from '../src/data/franchises';
import { defaultTeamSpecs } from '../src/data/world';
import { LOUD_COLORS, LOUD_V7, PALETTE_V } from '../src/data/palette';
import { cityLL, sideOf, nearestDiv } from '../src/data/geo';
import { cityArena, cityTicket } from '../src/data/arenas';
import { cityRev } from '../src/data/cityRevenue';
import { EAST_MARKS } from '../src/ui/expansionMarksEast';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { newLeague } from './lib/headless.mts';
const names = { IND: 'Torch', ORL: 'Eclipse', NOL: 'Jazz', PHX: 'Spitfires', WAS: 'Blossoms', ABQ: 'Crystals', TSM: 'Steel Moris' };
for (const [abbr, name] of Object.entries(names)) {
  const rows = FRANCHISES.filter(f => f.abbr === abbr);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].name, name);
  assert.deepEqual(rows[0].colors, LOUD_COLORS[abbr]);
}
const starting = defaultTeamSpecs();
assert.equal(starting.length, 30);
for (const abbr of ['ABQ', 'TSM', 'IND', 'ORL', 'NOL'])
  assert(!starting.some(t => t.abbr === abbr), 'Expansion additions cannot silently join the starting league');
assert.deepEqual(LOUD_COLORS.TSM, ['#000000', '#ffffff']);
assert.equal(sideOf('Temecula'), 'West');
assert.equal(nearestDiv('West', 'Temecula'), 'Pacific');
const g: any = newLeague(912),
  save = () => JSON.parse(JSON.stringify({ db: { ...g.db, C: undefined }, state: g.state }));
assert.equal(g.state.teams.length, 30);
assert(!g.state.teams.some(t => ['ABQ', 'TSM'].includes(t.abbr)));
const d = save();
d.db.paletteV = 7;
for (const [tid, abbr, name, region] of [
  [0, 'PHX', 'Chill', 'Phoenix'],
  [1, 'WAS', 'Blossoms', 'Washington'],
] as const)
  for (const list of [d.db.teams, d.state.teams]) Object.assign(list[tid], { abbr, name, region, colors: [...LOUD_V7[abbr]] });
d.state.expTeams = [
  { ...FRANCHISES.find(f => f.abbr === 'ABQ'), name: 'Roadrunners', icon: 'Sun', colors: [...LOUD_V7.ABQ] },
  { ...FRANCHISES.find(f => f.abbr === 'TSM') },
];
d.state.history = [
  { season: g.Y - 1, teams: { 0: { abbr: 'PHX', name: 'Phoenix Chill' }, 1: { abbr: 'WAS', name: 'Washington Blossoms' } } },
];
const players = JSON.stringify(Object.values(d.db.P).map((p: any) => [p.id, p.r, p.stats]));
const h: any = Game.load(d);
for (const [tid, abbr] of [
  [0, 'PHX'],
  [1, 'WAS'],
] as const) {
  assert.equal(h.state.teams[tid].name, names[abbr]);
  assert.equal(h.db.teams[tid].name, names[abbr]);
  assert.deepEqual(h.state.teams[tid].colors, LOUD_COLORS[abbr]);
  assert.deepEqual(h.db.teams[tid].colors, LOUD_COLORS[abbr]);
}
assert.equal(h.state.expTeams[0].name, 'Crystals');
assert.equal(h.state.expTeams[0].icon, 'Gem');
assert.deepEqual(h.state.expTeams[0].colors, LOUD_COLORS.ABQ);
assert.equal(h.state.history[0].teams[0].name, 'Phoenix Spitfires');
assert.equal(h.db.paletteV, PALETTE_V);
assert.equal(h.state.teams.length, 30);
assert(!h.state.teams.some(t => ['ABQ', 'TSM'].includes(t.abbr)));
assert.equal(
  JSON.stringify(Object.values(h.db.P).map((p: any) => [p.id, p.r, p.stats])),
  players,
  'Rebranding must not alter ratings or player stats',
);
const custom = save();
custom.db.paletteV = 7;
for (const list of [custom.db.teams, custom.state.teams])
  Object.assign(list[0], { abbr: 'PHX', region: 'Phoenix', name: 'Custom Firebirds', colors: ['#123456', '#654321'] });
custom.state.expTeams = [{ ...FRANCHISES.find(f => f.abbr === 'ABQ'), name: 'Roadrunners', colors: ['#112233', '#ddeeff'] }];
const kept: any = Game.load(custom);
assert.equal(kept.state.teams[0].name, 'Custom Firebirds');
assert.deepEqual(kept.state.teams[0].colors, ['#123456', '#654321']);
assert.equal(kept.state.expTeams[0].name, 'Crystals');
assert.deepEqual(kept.state.expTeams[0].colors, ['#112233', '#ddeeff']);
// Check both the active league and queued expansion in a save with the previous palette.
const previous = [
  { abbr: 'IND', region: 'Indianapolis', name: 'Crossroads', colors: ['#E03131', '#ffd43b'], icon: 'Trophy' },
  { abbr: 'ORL', region: 'Orlando', name: 'Citrus', colors: ['#ff8a1c', '#2f9e44'], icon: 'Citrus' },
  { abbr: 'NOL', region: 'New Orleans', name: 'Second Liners', colors: ['#7b2cbf', '#ffd23f'], icon: 'Music' },
];
const old = save();
old.db.paletteV = 8;
const past = {};
for (const [i, team] of previous.entries()) {
  for (const list of [old.db.teams, old.state.teams]) Object.assign(list[i], team);
  past[i] = { abbr: team.abbr, name: team.region + ' ' + team.name };
}
old.state.history = [{ season: g.Y - 1, teams: past }];
old.state.expTeams = previous.map(t => ({ ...t }));
const updated = Game.load(old);
for (const [i, { abbr }] of previous.entries()) {
  const fr = FRANCHISES.find(t => t.abbr === abbr)!;
  for (const list of [updated.db.teams, updated.state.teams, updated.state.expTeams]) {
    for (const key of ['abbr', 'region', 'name', 'colors', 'icon']) assert.deepEqual(list[i][key], fr[key]);
  }
  assert.equal(updated.state.history[0].teams[i].name, fr.region + ' ' + fr.name);
  assert.equal(EAST_MARKS[abbr].name, fr.name);
  const crest = (small: boolean) => renderToStaticMarkup(createElement('svg', {}, EAST_MARKS[abbr].draw('test', small, fr.colors)));
  const full = crest(false);
  for (const part of [fr.region, fr.name]) assert(full.includes('>' + part.toUpperCase() + '<'));
  assert(!crest(true).includes('<text'), 'Small crests must work without text');
}
assert.equal(updated.state.teams[0].region, 'Indiana');
for (const lookup of [cityLL, cityArena, cityTicket, cityRev]) assert.deepEqual(lookup('Indiana'), lookup('Indianapolis'));

const edited = save();
edited.db.paletteV = 8;
const customized = [
  { ...previous[0], name: 'Racers' },
  { ...previous[1], region: 'Orange County' },
  { ...previous[2], logoImg: 'custom.png', logoStyle: 'shield', icon: 'Bird', colors: ['#123456', '#fedcba'] },
];
edited.state.expTeams = customized.map(t => ({ ...t }));
const keptTeams = Game.load(edited).state.expTeams;
assert.deepEqual(keptTeams, [customized[0], customized[1], { ...customized[2], name: 'Jazz' }]);
console.log(
  'PASS: expansion catalogue, unchanged starting league, exact names/colors, West/Pacific geography, pending expansion, historical names, custom colors, unchanged player ratings/stats.',
);
