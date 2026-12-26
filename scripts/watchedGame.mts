import assert from 'node:assert/strict';
import { Game } from '../src/engine/Game';
import { newLeague, clr } from './lib/headless.mts';
import {
  acceptWatchedLeave,
  cancelWatchedLeave,
  confirmWatchedLeave,
  finishWatching,
  getWatchedGame,
  isWatchingGame,
  startWatchedGame,
} from '../src/ui/live/watchedGame';

const records = (g: Game) =>
  JSON.stringify({
    teams: g.state.teams,
    stats: Object.values(g.db.P).map(p => p.stats),
    games: g.state.games,
    tstats: g.state.tstats,
    rapm: g.db.rapm,
  });
const original = Math.random;
try {
  const g: Game = newLeague(631);
  clr(g);
  const open = () => g.setState({ coachPid: 7, anPid: 8, letterOpen: g.Y - 1, dialog: { type: 'old-dialog' }, modal: true });
  open();
  let start = await startWatchedGame(g);
  if (!start) {
    clr(g); // mail on the way to the first game (a trade offer) comes first: read it, then go on
    open();
    start = await startWatchedGame(g);
  }
  assert(start);
  g.stopSim();
  assert.equal(g.state.screen, 'game');
  assert.equal(g.state.coachPid, null);
  assert.equal(g.state.anPid, null);
  assert.equal(g.state.letterOpen, null);
  assert.equal(g.state.dialog, null);
  assert.equal(g.state.modal, false, 'starting from another profile opens the game cleanly');
  assert(isWatchingGame(g));
  assert.equal(await startWatchedGame(g), start, 'double-click does not create another game');
  g.setState({ screen: 'trade' });
  assert.equal(g.state.screen, 'game', 'navigation waits for an in-game confirmation');
  assert.equal(g.state.dialog?.type, 'leaveWatchedGame');
  cancelWatchedLeave(g);
  assert.equal(g.state.dialog, null);
  assert(isWatchingGame(g), 'Keep watching preserves the session');
  await start.applied;
  assert.equal(g.state.teams[0].w + g.state.teams[0].l, 1, 'W/L counts before Continue, including Stop before first sim slice');
  const game = g.state.games.find(x => x.h === start.home.tid && x.a === start.away.tid)!;
  assert(game);
  assert.equal(game.hp, start.replay.result.home.pts);
  assert.equal(game.ap, start.replay.result.away.pts);
  for (const side of [start.replay.result.home, start.replay.result.away])
    for (const [pid, line] of Object.entries(side.box)) {
      if (!line.min) continue;
      const row = g.db.P[+pid].stats.find(x => x.season === g.Y && x.tid === side.tid && !x.po)!;
      for (const key of ['min', 'pts', 'fgm', 'fga', 'tpm', 'tpa', 'ftm', 'fta', 'orb', 'drb', 'ast', 'stl', 'blk', 'tov', 'pf'])
        assert(Math.abs(row[key] - line[key]) < 0.001, key + ' recorded at start');
      assert.equal(row.gp, 1);
    }
  const recorded = records(g);
  const reopened = Game.load(JSON.parse(JSON.stringify(g.toSave())));
  assert.equal(records(reopened), recorded, 'saving before Continue retains result and all stats');
  assert.equal(reopened.state.screen, 'dash');
  assert(!getWatchedGame(reopened));
  g.setState({ modal: true, pid: g.state.rosters[0][0] });
  assert.equal(g.state.modal, false, 'profile navigation also prompts');
  assert(isWatchingGame(g));
  g.setState({ dialog: null }); // The App's Escape handler follows this path.
  await acceptWatchedLeave(g);
  assert.equal(g.state.modal, false, 'Escape discards the pending player link');
  g.setState({ screen: 'roster' });
  const leaving = acceptWatchedLeave(g);
  assert.equal(acceptWatchedLeave(g), leaving, 'double-confirm is one operation');
  await leaving;
  assert.equal(g.state.screen, 'roster');
  assert.equal(g.state.dialog, null);
  assert.equal(start.replay.sim.done, true);
  assert(!getWatchedGame(g));
  finishWatching(g);
  finishWatching(g);
  assert.equal(records(g), recorded, 'leave and repeated Continue cannot duplicate any statistics');
  await acceptWatchedLeave(g);
  assert.equal(records(g), recorded, 'a stale confirmation cannot act after leaving');

  const c: Game = newLeague(633);
  clr(c);
  const completed = await startWatchedGame(c);
  assert(completed);
  await completed.applied;
  const cRecorded = records(c);
  completed.replay.toEnd();
  c.setState({ screen: 'trade' });
  assert.equal(c.state.screen, 'trade', 'a completed replay navigates without a prompt');
  assert.equal(c.state.dialog, null);
  finishWatching(c);
  finishWatching(c);
  assert.equal(records(c), cRecorded);
  assert.equal(c.state.screen, 'trade');

  const p: Game = newLeague(635);
  clr(p);
  p.setState({
    phase: 'playoffs',
    po: { rounds: [[{ a: 0, b: 1, sa: 1, sb: 2, wa: 0, wb: 0, conf: p.state.teams[0].conf, g: [] }]], champ: null, finals: {} },
  });
  const playoff = await startWatchedGame(p);
  assert(playoff);
  await playoff.applied;
  assert.equal(p.state.po.rounds[0][0].g.length, 1);
  assert.equal(p.state.po.rounds[0][0].wa + p.state.po.rounds[0][0].wb, 1);
  assert(
    Object.values(p.db.P).some(x => x.stats.some(r => r.po && r.gp === 1)),
    'playoff lines recorded',
  );
  const pRecorded = records(p);
  p.setState({ screen: 'standings' });
  assert.equal(p.state.screen, 'game');
  await acceptWatchedLeave(p);
  assert.equal(p.state.screen, 'standings');
  finishWatching(p);
  assert.equal(records(p), pRecorded);

  const pi: Game = newLeague(636);
  clr(pi);
  const seeds = Object.fromEntries(
    ['East', 'West'].map(conf => [
      conf,
      pi.state.teams
        .filter(t => t.conf === conf)
        .slice(0, 10)
        .map(t => t.tid),
    ]),
  );
  const our = seeds[pi.state.teams[0].conf][6];
  pi.takeOver(our);
  const playin = Object.fromEntries(
    ['East', 'West'].map(conf => {
      const t = seeds[conf];
      return [
        conf,
        [
          { id: 'A', a: t[6], b: t[7], label: '7 vs 8', done: false },
          { id: 'B', a: t[8], b: t[9], label: '9 vs 10', done: false },
          { id: 'C', a: -1, b: -1, label: 'For the 8 seed', done: false },
        ],
      ];
    }),
  );
  pi.setState({ phase: 'playin', seeds, playin });
  const playinView = await startWatchedGame(pi);
  assert(playinView);
  await playinView.applied;
  assert.equal(pi.state.games.filter(x => x.po === 'playin').length, 4);
  const piRecorded = records(pi);
  finishWatching(pi);
  assert.equal(records(pi), piRecorded);
  assert.equal(pi.state.screen, 'playin');

  const early: Game = newLeague(637);
  clr(early);
  const earlyView = await startWatchedGame(early);
  assert(earlyView);
  let release: () => void;
  const recording = earlyView.applied;
  earlyView.applied = recording.then(
    () =>
      new Promise<void>(resolve => {
        release = resolve;
      }),
  );
  let exits = 0;
  assert.equal(
    confirmWatchedLeave(early, () => {
      exits++;
    }),
    false,
  );
  const exiting = acceptWatchedLeave(early);
  assert.equal(early.state.dialog.busy, true);
  cancelWatchedLeave(early);
  early.setState({ dialog: null });
  assert.equal(early.state.dialog.busy, true, 'Escape/backdrop cannot interrupt the accepted result recording');
  await recording;
  await Promise.resolve();
  assert.equal(exits, 0, 'the requested action waits for the existing result recorder');
  release!();
  await exiting;
  assert.equal(exits, 1, 'the original action resumes exactly once');
  assert.equal(early.state.teams[0].w + early.state.teams[0].l, 1);
  assert.equal(early.state.screen, 'dash');
  assert.equal(early.state.dialog, null);

  const held: Game = newLeague(638);
  held.setState({ mailStop: 'all', mailSeq: 4, mailRead: 0 }); // every message holds the game with All mail (Settings)
  assert.equal(await startWatchedGame(held), null, 'unread mail still blocks starting');
  assert(!getWatchedGame(held));
  console.log(
    'PASS: watched games record at start; regular/play-in/playoff stats and W/L, Stop safety, in-game leave/cancel/Escape, deferred destinations, double-confirm, recording waits, profile navigation, save/reload, completed playback, repeated Continue and mail holds.',
  );
} finally {
  Math.random = original;
}
