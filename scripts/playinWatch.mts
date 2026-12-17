import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { mulberry32 } from '../src/engine/rng';

await mkdir('.review', { recursive: true });
const dir = await mkdtemp(resolve('.review/playin-watch-'));
const random = Math.random;
try {
  await build({
    stdin: {
      contents: `export {Game} from './src/engine/Game'; export {buildView} from './src/ui/viewModel'; export {PlayinBracket} from './src/ui/screens/PlayoffsScreen'; export {LiveGameScreen} from './src/ui/screens/LiveGameScreen'; export {getWatchedGame,finishWatching,acceptWatchedLeave} from './src/ui/live/watchedGame'; export {createElement} from 'react'; export {renderToString} from 'react-dom/server';`,
      resolveDir: process.cwd(),
      loader: 'tsx',
    },
    bundle: true,
    platform: 'node',
    format: 'esm',
    packages: 'external',
    jsx: 'automatic',
    loader: { '.css': 'empty', '.png': 'dataurl', '.webp': 'dataurl' },
    outfile: dir + '/bundle.mjs',
  });
  (globalThis as any).localStorage = { getItem: () => null, setItem() {} };
  const m = await import(pathToFileURL(dir + '/bundle.mjs').href);
  const extras = { saveId: 'test', saveName: 'test', saveStatus: 'Saved', onExit() {}, onSwitch() {}, onExport() {} };
  const view = (g: any) => m.buildView(g, { current: null }, extras);
  const clear = (g: any) => g.setState({ mailRead: g.state.mailSeq || 0, letterUnread: null, notices: [], dialog: null });
  const buttons = (node: any): any[] =>
    !node || typeof node !== 'object'
      ? []
      : Array.isArray(node)
        ? node.flatMap(buttons)
        : [...(node.type === 'button' ? [node] : []), ...buttons(node.props?.children)];
  const watchButtons = (g: any) => buttons(m.PlayinBracket({ vm: view(g) })).filter(b => b.props.children === 'Watch');
  const records = (g: any) =>
    JSON.stringify({
      teams: g.state.teams,
      games: g.state.games,
      playin: g.state.playin,
      stats: Object.values(g.db.P).map((p: any) => p.stats),
      tstats: g.state.tstats,
      rapm: g.db.rapm,
    });
  const fixture = (seed: number, rank: number) => {
    Math.random = mulberry32(seed);
    const g = m.Game.create(seed, [0]);
    g.setState({ gmSetup: false, easy: { ...g.state.easy, injuries: true }, day: g.db.days.length, screen: 'playin' });
    for (const conf of ['East', 'West'])
      g.state.teams
        .filter((t: any) => t.conf === conf)
        .forEach((t: any, i: number) => {
          t.w = 60 - i;
          t.l = 82 - t.w;
        });
    const tid = g.seeds(g.state, 'West')[rank - 1];
    g.takeOver(tid);
    clear(g);
    g.startPlayin();
    clear(g);
    assert.equal(g.state.phase, 'playin', 'real regular-season transition creates the bracket');
    return { g, tid };
  };
  let secondChances = 0;
  for (const rank of [7, 8, 9, 10]) {
    const { g, tid } = fixture(920 + rank, rank);
    const standings = JSON.stringify(g.state.teams.map((t: any) => [t.w, t.l]));
    const next = g.nextPostGame(g.state, tid);
    const click = watchButtons(g)[0];
    assert(click, rank + ' seed has a bracket Watch button');
    await Promise.all([click.props.onClick(), click.props.onClick()]);
    const watched = m.getWatchedGame(g);
    assert(watched, 'clicking the actual bracket Watch button starts a watched game');
    await watched.applied;
    assert.equal(g.state.screen, 'game');
    assert.equal(watched.home.tid, next.home);
    assert.equal(watched.away.tid, next.away);
    assert.equal(g.state.games.filter((x: any) => x.po === 'playin').length, 4, 'double-click records one play-in day');
    const logged = g.state.games.find((x: any) => x.h === next.home && x.a === next.away);
    assert.equal(logged.hp, watched.replay.result.home.pts);
    assert.equal(logged.ap, watched.replay.result.away.pts);
    for (const side of [watched.replay.result.home, watched.replay.result.away])
      for (const [id, b] of Object.entries(side.box) as any) {
        if (!b.min) continue;
        const row = g.db.P[id].stats.find((r: any) => r.season === g.Y && r.tid === side.tid && r.po);
        assert.equal(row.gp, 1);
        for (const k of ['min', 'pts', 'fgm', 'fga', 'tpm', 'tpa', 'ftm', 'fta', 'orb', 'drb', 'ast', 'stl', 'blk', 'tov', 'pf'])
          assert(Math.abs(row[k] - b[k]) < 0.001, 'play-in ' + k + ' matches the watched result');
      }
    const html = m.renderToString(m.createElement(m.LiveGameScreen, { vm: view(g) }));
    assert(!html.includes('This game has finished'), 'the real viewer has a replay to display');
    assert(html.includes(watched.home.name) && html.includes(watched.away.name));
    const saved = records(g);
    assert.equal(records(m.Game.load(JSON.parse(JSON.stringify(g.toSave())))), saved, 'refresh retains result and stats before Continue');
    m.finishWatching(g);
    m.finishWatching(g);
    assert.equal(g.state.screen, 'playin', 'Continue returns to the play-in bracket');
    assert.equal(records(g), saved, 'Continue never records twice');
    assert.equal(JSON.stringify(g.state.teams.map((t: any) => [t.w, t.l])), standings, 'play-in does not alter regular-season W/L');
    clear(g);
    if (g.nextPostGame(g.state, tid)) {
      secondChances++;
      await watchButtons(g)[0].props.onClick();
      const last = m.getWatchedGame(g);
      assert(last);
      await last.applied;
      assert.equal(g.state.games.filter((x: any) => x.po === 'playin').length, 6);
      const finalRecords = records(g);
      g.setState({ screen: 'playin' });
      assert.equal(g.state.dialog?.type, 'leaveWatchedGame', 'leaving the second game still asks first');
      await m.acceptWatchedLeave(g);
      assert.equal(g.state.screen, 'playin');
      assert.equal(records(g), finalRecords);
    }
    assert.equal(watchButtons(g).length, 0, 'completed or eliminated team has no stale Watch button');
  }
  assert(secondChances > 0, 'the deciding 8-seed game is covered');

  const { g, tid: west } = fixture(940, 7);
  const east = g.state.seeds.East[6];
  g.takeOver(east);
  clear(g);
  assert.equal(g.state.me, east);
  assert.equal(watchButtons(g).length, 2);
  const before = records(g);
  g.setState({ mailStop: 'all', mailSeq: 4, mailRead: 0 });
  await watchButtons(g)[0].props.onClick();
  assert.equal(g.state.screen, 'mail', 'bracket Watch shows blocking mail rather than an empty viewer');
  assert.equal(g.state.me, east, 'blocked Watch does not switch teams');
  assert.equal(records(g), before);
  clear(g);
  g.setState({ screen: 'playin' });
  await watchButtons(g)[0].props.onClick(); // West bracket appears first, although the East club is active.
  const watched = m.getWatchedGame(g);
  assert(watched);
  await watched.applied;
  assert.equal(g.state.me, west, 'Watch selects the controlled team whose bracket button was clicked');
  assert([watched.home.tid, watched.away.tid].includes(west));
  const saved = records(g);
  m.finishWatching(g);
  assert.equal(g.state.screen, 'playin');
  assert.equal(records(g), saved);
  console.log(
    'PASS: actual play-in Watch buttons for seeds 7–10, deciding games, multiple managed teams, exact results/stats, one recording, save/reload, navigation and mail holds.',
  );
} finally {
  Math.random = random;
  await rm(dir, { recursive: true, force: true });
}
