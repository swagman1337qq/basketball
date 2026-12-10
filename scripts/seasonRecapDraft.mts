import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { mulberry32 } from '../src/engine/rng';
await mkdir('.review', { recursive: true });
const dir = await mkdtemp(resolve('.review/season-recap-draft-'));
try {
  await build({
    stdin: {
      contents: `export {Game} from './src/engine/Game'; export {buildView} from './src/ui/viewModel'; export {seasonRecapYear,dismissSeasonRecap,seasonRecap} from './src/ui/seasonRecap'; export {draftResultRows,draftResultPreferences,simToDraftPick} from './src/ui/draftDesk'; export {tradeAssetTabs} from './src/ui/tradeAssetTabs'; export {DraftScreen} from './src/ui/screens/DraftScreen'; export {SeasonRecapModal} from './src/ui/modals/SeasonRecapModal'; export {createElement} from 'react'; export {renderToString} from 'react-dom/server';`,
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
  const render = (component: any, vm: any) => m.renderToString(m.createElement(component, { vm }));
  const clear = (g: any) =>
    g.setState({ gmSetup: false, notices: [], dialog: null, mailRead: g.state.mailSeq || 0, letterUnread: null, letterOpen: null });
  Math.random = mulberry32(810);
  const h = m.Game.create(810, [0]),
    y = h.Y,
    ids = h.state.rosters[0].slice(0, 5),
    pid = ids[0],
    p = h.db.P[pid];
  assert.equal(m.seasonRecapYear(h.state, y), null, 'no recap for a new league');
  p.stats = [{ season: y, tid: 0, gp: 40, min: 1200, pts: 1000, orb: 80, drb: 240, ast: 200, blk: 40, stl: 60 }];
  const snapshot = Object.fromEntries(
    h.state.teams.map((t: any) => [
      t.tid,
      { name: t.region + ' ' + t.name, abbr: t.abbr, conf: t.conf, w: t.tid === 0 ? 65 : 40, l: t.tid === 0 ? 17 : 42 },
    ]),
  );
  const winner = { pid, tid: 0, line: '25.0 PTS · Finals fixture', score: 100 };
  h.state.awards = {
    [y]: {
      season: y,
      list: { MVP: [winner], PASS: [winner] },
      defs: [
        { shortName: 'MVP', name: 'Most Valuable Player' },
        { shortName: 'PASS', name: 'Passing award fixture' },
        { shortName: 'ALL', name: 'All-League', numTeams: 3 },
        { shortName: 'DEF', name: 'All-Defensive', numTeams: 2, showStats: 'defense' },
        { shortName: 'ALR', name: 'All-Rookie', numTeams: 1 },
      ],
      teams: { ALL: [ids, ids, ids], DEF: [ids, ids], ALR: [ids] },
      fmvp: winner,
      sfmvp: { East: winner },
      coy: [{ tid: 0, name: 'Fictional Coach', line: '65–17' }],
    },
  };
  assert.equal(m.seasonRecapYear(h.state, y), null, 'regular-season awards alone do not trigger a recap');
  h.state.po = { champ: 0, runner: 1, rounds: [], finals: [], cf: {} };
  assert.equal(m.seasonRecapYear(h.state, y), null, 'championship must be committed to season history');
  h.state.history = [{ year: y, champ: 0, runner: 1, teams: snapshot }];
  clear(h);
  assert.equal(m.seasonRecapYear(h.state, y), y, 'team zero is a valid champion');
  const before = JSON.stringify([h.db.P, h.state.awards, h.state.history, h.db.rs]);
  const recap = m.seasonRecap(h, y);
  assert.equal(recap.champion.tid, 0);
  assert.equal(recap.finalsMvp.name, p.name, 'player identity is not overwritten by his team name');
  assert.equal(recap.finalsMvp.line, winner.line, 'series MVP retains the recorded series line');
  assert.equal(recap.groups.find((g: any) => g.key === 'ALL').teams[0][0].line, '25.0 PTS · 8.0 REB · 5.0 AST');
  assert.equal(recap.groups.find((g: any) => g.key === 'DEF').teams[0][0].line, '8.0 REB · 1.0 BLK · 1.5 STL');
  assert.deepEqual(
    recap.individuals.map((a: any) => a.title),
    ['Most Valuable Player', 'Passing award fixture'],
    'uses the saved custom awards only',
  );
  assert.equal(recap.bestRecords.find((t: any) => t.tid === 0).record, '65–17');
  const html = render(m.SeasonRecapModal, view(h));
  for (const text of [
    'season recap',
    'League champions',
    'Best record',
    'Finals MVP',
    'Conference Finals MVPs',
    'All-League',
    'All-Defensive',
    'All-Rookie',
    'Fictional Coach',
    p.name,
    '25.0 PTS',
    'Full awards and voting',
  ])
    assert(html.includes(text), text + ' visible in recap');
  assert(!html.includes('<details'), 'recap does not hide selections in disclosures');
  h.setState({ screen: 'game' });
  assert.equal(render(m.SeasonRecapModal, view(h)), '', 'a pre-recorded final result never spoils a watched game');
  h.setState({ screen: 'dash' });
  assert.equal(
    JSON.stringify([h.db.P, h.state.awards, h.state.history, h.db.rs]),
    before,
    'recap never changes stats, awards, history or random state',
  );
  h.setState(m.dismissSeasonRecap(h.state, y));
  assert.equal(m.seasonRecapYear(h.state, y), null, 'dismissed recap stays closed');
  const reloaded = m.Game.load(JSON.parse(JSON.stringify(h.toSave())));
  assert.equal(m.seasonRecapYear(reloaded.state, y), null, 'dismissal survives save/reload');
  reloaded.setState({ seasonRecapOpen: y });
  assert.equal(m.seasonRecapYear(reloaded.state, y), y, 'Awards screen can reopen the saved recap');
  reloaded.setState({ modal: true });
  assert.equal(render(m.SeasonRecapModal, view(reloaded)), '', 'never stacks on an existing player modal');
  assert.equal(
    m.dismissSeasonRecap({ seasonRecapSeen: y + 1 }, y).seasonRecapSeen,
    y + 1,
    'viewing history cannot reset the newer dismissal',
  );
  h.state.awards[y].teams = {};
  assert.equal(m.seasonRecap(h, y).groups.length, 0, 'disabled team awards are not added back');

  // Real draft callbacks: stop before the chosen pick and before a managed team's pick, even with auto-draft enabled.
  const g = m.Game.create(811, [0]);
  clear(g);
  g.state.teams.forEach((t: any) => {
    t.w = 41;
    t.l = 41;
  });
  g.startPlayin();
  clear(g);
  g.simPlayin();
  clear(g);
  g.simPlayin();
  clear(g);
  g.startPlayoffs();
  for (let i = 0; i < 80 && g.state.po?.champ == null; i++) {
    clear(g);
    g.simPo('all');
  }
  clear(g);
  assert(g.state.po?.champ != null, 'real postseason reaches a champion');
  assert.equal(m.seasonRecapYear(g.state, g.Y), g.Y, 'real championship transition opens the recap');
  g.setState(m.dismissSeasonRecap(g.state, g.Y));
  g.setState({ phase: 'lottery' });
  g.runLottery();
  clear(g);
  g.state.assets = g.state.assets.map((a: any) => ({ ...a, owner: 1 }));
  const own = g.state.picks[5];
  g.state.assets.find((a: any) => a.yr === g.Y && a.orig === own.orig && a.rd === (own.rd || 1)).owner = 0;
  g.setState({ screen: 'draft', easy: { ...g.state.easy, draft: true } });
  const initial = view(g),
    undrafted = initial.draftRows.length;
  assert.equal(initial.dr.order.length, g.state.teams.length * 2);
  const draftHtml = render(m.DraftScreen, initial);
  assert(draftHtml.includes('Undrafted players') && draftHtml.includes('Draft results'));
  assert.equal((draftHtml.match(/data-prospect-id=/g) || []).length, 25, '25 prospects start visible instead of eight');
  assert.equal((draftHtml.match(/data-pick-number=/g) || []).length, g.state.picks.length, 'every pick stays open');
  for (const text of ['Next pick:', 'You’re up in', 'Sim to pick', 'Trade for pick', 'Draft player', 'and sim', 'Search results'])
    assert(draftHtml.includes(text), text + ' available directly');
  assert(draftHtml.includes('data-label="Pos"') && draftHtml.includes('data-label="Age"'));
  assert(
    !draftHtml.includes('Full draft order ·') && !draftHtml.includes('Choose column…'),
    'no disclosure or sort menu required to see picks and core fields',
  );
  const existing = JSON.stringify(g.db.P[g.state.rosters[0][0]].stats);
  initial.dr.order[2].simTo();
  assert.equal(g.state.pi, 2, 'sim to pick stops before that pick');
  view(g).dr.order[8].simTo();
  assert.equal(g.state.pi, 5, 'cannot simulate across a managed pick, even in auto-draft easy mode');
  const atMine = view(g),
    prospect = atMine.draftRows[0];
  assert(atMine.dr.mineClock);
  atMine.simToMine();
  assert.equal(g.state.pi, 5, 'sim to your pick never selects for you');
  const count = g.state.rosters[0].length;
  prospect.draft();
  assert.equal(g.state.pi, 6);
  assert.equal(g.state.rosters[0].length, count + 1);
  assert(g.state.rosters[0].includes(prospect.id));
  const after = view(g);
  assert.equal(after.draftRows.length, undrafted - 6, 'drafted players leave the available board');
  const selected = after.dr.order[5];
  assert.equal(selected.pid, prospect.id);
  assert.equal(selected.age, g.db.P[prospect.id].age);
  assert.equal(selected.pos, g.db.P[prospect.id].pos);
  assert.equal(selected.pot, after.ctx.potOf(g.db.P[prospect.id]), 'results keep the same potential read as the roster');
  const selectedHtml = render(m.DraftScreen, after);
  assert(selectedHtml.includes('draft-result-face') && selectedHtml.includes(prospect.name));
  assert.equal(JSON.stringify(g.db.P[g.state.rosters[0][0]].stats), existing, 'UI draft actions change no existing season statistics');
  after.dr.order[8].tradePick();
  assert.equal(g.state.screen, 'trade');
  assert.equal(m.tradeAssetTabs(g.db).theirs, 'picks', 'pick trade opens the picks tab');
  after.dr.order[5].openP();
  assert.equal(g.state.pid, prospect.id);
  assert.equal(g.state.modal, true);
  // Numeric sorting, unavailable prospects last, stable order and no mutations.
  const rows = [
    { n: 10, pid: 2, team: 'Beta', who: 'Zed', pos: 'C', age: 21, ovr: 60, pot: 72 },
    { n: 2, pid: 1, team: 'Alpha', who: 'Anne', pos: 'PG', age: 19, ovr: 50, pot: 80 },
    { n: 1, pid: null, team: 'Alpha', who: 'On the clock', age: null },
  ];
  const unchanged = JSON.stringify(rows);
  for (const key of ['n', 'team', 'who', 'pos', 'age', 'ovr', 'pot'])
    for (const dir of [1, -1]) {
      const sorted = m.draftResultRows(rows, '', [key, dir]);
      assert.equal(sorted.length, 3);
      if (!['n', 'team'].includes(key)) assert.equal(sorted.at(-1).pid, null, 'upcoming pick stays last for ' + key);
    }
  assert.deepEqual(
    m.draftResultRows(rows, '', ['n', 1]).map((r: any) => r.n),
    [1, 2, 10],
  );
  assert.deepEqual(
    m.draftResultRows(rows, 'beta', ['n', 1]).map((r: any) => r.n),
    [10],
  );
  assert.equal(JSON.stringify(rows), unchanged);
  m.draftResultPreferences(g.db, g.Y).sort = ['age', -1];
  assert.deepEqual(m.draftResultPreferences(g.db, g.Y).sort, ['age', -1]);
  assert.deepEqual(m.draftResultPreferences(g.db, g.Y + 1).sort, ['n', 1]);
  console.log('PASS: automatic season recap, saved dismissal, real winners/stats, open draft board/results and safe draft controls.');
} finally {
  await rm(dir, { recursive: true, force: true });
}
