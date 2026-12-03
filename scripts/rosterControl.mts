import assert from 'node:assert/strict';
import { Game } from '../src/engine/Game';
import { setRosterControl } from '../src/ui/rosterControl';

const g = Game.create(992, [0]),
  snapshot = () =>
    JSON.stringify({
      teams: g.state.teams,
      stats: Object.values(g.db.P).map(p => p.stats),
      contracts: Object.values(g.db.P).map(p => [p.amt, p.exp, p.ext]),
    });
assert.equal(setRosterControl(g, 1, true), false, 'normal mode cannot take control');
g.setState({ god: true, screen: 'roster', rosterView: { tid: 1, season: g.Y } });
const before = snapshot();
assert.equal(setRosterControl(g, -1, true), false);
assert.equal(setRosterControl(g, 1, true), true);
assert.deepEqual(g.state.managed, [0, 1]);
assert.equal(g.state.me, 1);
assert.equal(g.state.screen, 'roster');
assert.equal(g.state.rosterView.tid, 1);
assert.equal(setRosterControl(g, 1, true), false, 'taking control twice is harmless');
assert.equal(setRosterControl(g, 0, false), true);
assert.deepEqual(g.state.managed, [1]);
assert.equal(g.state.me, 1);
assert.equal(setRosterControl(g, 1, false), true);
assert.equal(g.state.spectator, true);
assert.deepEqual(g.state.managed, []);
assert.equal(g.state.screen, 'roster');
assert.equal(setRosterControl(g, 1, false), false);
assert.equal(setRosterControl(g, 1, true), true);
assert.equal(g.state.spectator, false);
assert.deepEqual(g.state.managed, [1]);
assert.equal(snapshot(), before, 'team records, player statistics and contracts are unchanged');
g.busy = true;
assert.equal(setRosterControl(g, 0, true), false, 'ownership cannot change during an in-progress simulation');
g.busy = false;
g.setState({ god: false });
assert.equal(setRosterControl(g, 0, true), false, 'stale God Mode callbacks recheck permission');
const loaded = Game.load(JSON.parse(JSON.stringify(g.toSave())));
assert.deepEqual(loaded.state.managed, [1]);
console.log(
  'PASS: God-only roster control, multi-team transitions, last-team Spectator Mode, taking control again, stale/busy protection, persistence and unchanged records/contracts.',
);
