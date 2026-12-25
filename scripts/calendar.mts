import assert from 'node:assert/strict';
import { DAY } from '../src/engine/cba';
import { Game } from '../src/engine/Game';
import { mulberry32 } from '../src/engine/rng';
import { LAST_DAY, rounds } from '../src/engine/schedule';
import { newLeague } from './lib/headless.mts';

// How the game uses the season's dates; the schedule itself: scripts/schedule.mts.
const game = newLeague(919);
assert.equal(game.ruleSlot(81), LAST_DAY, 'the 82nd round is the last day');
for (const round of Object.values(DAY)) {
  assert.equal(game.dateOf(game.ruleSlot(round)).getTime(), new Date(game.Y - 1, 9, 21 + Math.round(round * 2.14)).getTime());
}
const loaded = Game.load(structuredClone(game.toSave()));
assert.equal(loaded.db.calendarV, 2);
assert.deepEqual(loaded.db.days, game.db.days);

const legacy = newLeague(919);
delete legacy.db.calendarV;
legacy.db.days = rounds(30, mulberry32(991));
const legacyLoad = Game.load(structuredClone(legacy.toSave()));
assert.equal(legacyLoad.db.days.length, 82);
assert.equal(legacyLoad.fmtS(DAY.TRADE_DEADLINE), game.fmtS(game.ruleSlot(DAY.TRADE_DEADLINE)));

const day = game.db.days.findIndex((matches, slot) => slot > 0 && matches.length > 0 && !matches.flat().includes(0));
game.state.day = day;
const player = game.db.P[game.state.rosters[0][0]];
game.godInjure(player.id, 'Calendar test', 2);
player.fat = 60;
const returnDay = player.inj.until;
assert.equal(game.injGamesOnCalendar(game.state, 0, returnDay), 2);
const update = game.simDay(game.state, undefined, 0);
assert.equal(update.day, day + 1);
assert.equal(update.games.length, game.db.days[day].length);
assert.equal(update.teams[0].w + update.teams[0].l, 0);
assert.equal(player.inj.miss || 0, 0);
assert.equal(player.inj.games, 2);
assert.ok(player.fat < 60);
const team = 1;
const shortDay = game.db.days.findIndex((_, slot) => game.userGame(slot, team) && game.restDays(team, slot) === 0);
const restedDay = game.db.days.findIndex((_, slot) => game.userGame(slot, team) && game.restDays(team, slot) >= 2);
for (const id of game.state.rosters[team]) game.db.P[id].fat = 90;
// Full-game load management is a separate policy. Isolate minute-target reduction
// so this fixture cannot accidentally select a starter who is sitting out entirely.
const fullGameRest = Game.MGR_B2B;
try {
  Game.MGR_B2B = -Infinity;
  const rested = game.simTeam({ ...game.state, day: restedDay }, team).players[0];
  const tired = game.simTeam({ ...game.state, day: shortDay }, team).players.find(p => p.id === rested.id);
  assert.ok(tired && tired.target < rested.target, 'AI reduces a tired starter’s target on a back-to-back');
} finally {
  Game.MGR_B2B = fullGameRest;
}
const recoverySlot = game.db.days.findIndex((_, slot) => game.calNow({ ...game.state, day: slot }) === returnDay);
assert.ok(recoverySlot > day);
game.healCal({ ...game.state, day: recoverySlot });
assert.equal(player.inj, undefined, 'injury clears on the return date');
console.log(
  'Calendar passed: deadline dates, legacy and current saves, days off for an injured player, and tired starters on back-to-backs.',
);
