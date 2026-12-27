import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdir, mkdtemp, rm, readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
await mkdir('.review', { recursive: true });
const dir = await mkdtemp(resolve('.review/view-visibility-'));
try {
  await build({
    stdin: {
      contents: `
      export {Game} from './src/engine/Game'; export {GameSim} from './src/engine/sim';
      export {removeUnplayed, shrinkGone} from './src/engine/prune';
      export {BoxScoreModal} from './src/ui/modals/BoxScoreModal'; export {boxSummary} from './src/db/boxArchive'; export {buildView} from './src/ui/viewModel';
      export {ProfileOverview} from './src/ui/modals/ProfileMain';
      export {AccoladesTab} from './src/ui/modals/AccoladesTab';
      export {SummerLeagueScreen} from './src/ui/screens/SummerLeagueScreen';
      export {ListModal} from './src/ui/modals/ListModal';
      export {renderToString} from 'react-dom/server'; export {createElement} from 'react';
      export {FinancesScreen} from './src/ui/screens/FinancesScreen';
      export {OwnerScreen} from './src/ui/screens/OwnerScreen';
      export {TransactionsScreen} from './src/ui/screens/TransactionsScreen';
      export {ScoutingScreen} from './src/ui/screens/ScoutingScreen';
      export {DevelopmentScreen} from './src/ui/screens/DevelopmentScreen';
      export {TradeScreen} from './src/ui/screens/TradeScreen';
      export {tradeContractTerm} from './src/ui/tradePlayerColumns';
      export {DepthChartScreen} from './src/ui/screens/DepthChartScreen';
      export {ContractsScreen} from './src/ui/screens/ContractsScreen';
      export {CapSheetScreen} from './src/ui/screens/CapSheetScreen';
      export {TeamHistoryScreen} from './src/ui/screens/TeamHistoryScreen';
    `,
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
  const source = process.argv[2];
  const g = source ? m.Game.load(JSON.parse(await readFile(source, 'utf8')).data) : m.Game.create(938, [0]);
  const extras = { saveId: 'test', saveName: 'test', saveStatus: 'Saved', onExit() {}, onSwitch() {}, onExport() {} };
  const vm = () => m.buildView(g, { current: null }, extras);
  const checks = [
    ['fin', 'fin', 'FinancesScreen'],
    ['owner', 'own', 'OwnerScreen'],
    ['tx', 'txSegs', 'TransactionsScreen'],
    ['scouting', 'scoutRegions', 'ScoutingScreen'],
    ['dev', 'devRows', 'DevelopmentScreen'],
    ['trade', 'tMine', 'TradeScreen'],
    ['settings', 'natRows', null],
    ['draft', 'draftRows', null],
  ];
  for (const [screen, key, component] of checks) {
    g.setState({ screen, modal: false, teamModal: null, boxId: null });
    const current = vm();
    assert(current[key] != null, screen + ' data is present');
    if (Array.isArray(current[key])) assert(current[key].length > 0, screen + ' list populated');
    if (component) {
      const html = m.renderToString(m.createElement(m[component], { vm: current }));
      assert(html.length > 100, screen + ' renders');
      assert(!html.includes('Something went wrong'), screen + ' has no fallback error');
    }
    g.setState({ modal: true, pid: g.state.rosters[g.state.me][0], ptab: 'overview' });
    const hidden = vm();
    assert(hidden[key] == null || hidden[key].length === 0, screen + ' skips hidden data');
    assert.equal(hidden.books.length, current.books.length, 'Shared shell books remain available');
    assert.equal(hidden.ph.note, current.ph.note, 'Shared phase controls remain available');
  }

  // A player overseas: the game says that and nothing more, and there's nothing to sign or pay.
  {
    const ids = g.state.overseas.slice(0, 2),
      gone = g.db.P[ids[1]],
      text = (el: any) => m.renderToString(el).replace(/<!-- -->/g, '');
    g.setState({ screen: 'dash', overseas: g.state.overseas.filter((id: number) => id !== gone.id) });
    delete gone.abroad;
    gone.retired = { season: g.Y - 1, age: 27, tid: -1, why: 'Overseas' }; // for good
    for (const id of ids) {
      const p = g.db.P[id];
      g.setState({ modal: true, pid: id, ptab: 'overview', q: p.name });
      const v = vm(),
        row = v.matches.find((r: any) => r.name === p.name);
      assert.equal(v.pl.teamLabel, 'Overseas');
      assert.equal(v.pl.contractLine, id === gone.id ? 'Went overseas after the 2025–26 season, at 27' : 'Playing overseas');
      assert(!v.pl.isFA && !v.pl.isMine && !v.pl.isOther, 'no Sign, Trade or Release button');
      assert.equal(row.meta, p.pos + ' · Overseas · ' + p.ovr);
      assert(text(m.createElement(m.ProfileOverview, { vm: v })).length > 100);
      g.setState({ ptab: 'contract' });
      assert.deepEqual(vm().pl.cRows[0], { k: 'Status', v: 'Overseas' });
    }
    assert(!vm().nav.some((n: any) => n.key === 'overseas'), 'no page for them in the menu');
    g.setState({ modal: false, q: '' });
  }

  const extended = { exp: 2029, ext: { yrs: 2 }, opt: { kind: 'player', season: 2029 } },
    extendedBefore = structuredClone(extended);
  assert.deepEqual(
    m.tradeContractTerm(extended, 2027),
    { years: 5, end: 2031, label: '5 years' },
    'trade length includes a signed extension',
  );
  assert.equal(m.tradeContractTerm(extended, 2028).years, 4, 'free agency counts from the upcoming season');
  assert.equal(m.tradeContractTerm({ exp: 2027, opt: { kind: 'team' } }, 2027).label, '1 year', 'an option season still counts');
  assert.equal(m.tradeContractTerm({ exp: 2026 }, 2027).label, 'Expired');
  assert.equal(m.tradeContractTerm({}, 2027).years, null, 'missing contract dates are not invented');
  assert.equal(m.tradeContractTerm({ ctype: 'tenDay', exp: 2027 }, 2027).label, '10-day');
  assert.ok(m.tradeContractTerm({ ctype: 'tenDay', exp: 2027 }, 2027).years < 1, 'short deals sort below full seasons');
  assert.equal(m.tradeContractTerm({ ctype: 'hardship', exp: 2027 }, 2027).label, 'Up to 10 days');
  assert.equal(m.tradeContractTerm({ ctype: 'hardship', exp: 2027 }, 2027).end, null, 'a hardship deal does not imply a full season');
  assert.equal(m.tradeContractTerm({ ctype: 'twoWay', exp: 2028 }, 2027).years, 2);
  assert.deepEqual(extended, extendedBefore, 'displaying length does not alter the contract');

  let evaluations = 0;
  const evaluate = g.evalTrade.bind(g);
  g.evalTrade = (...args: any[]) => {
    evaluations++;
    return evaluate(...args);
  };
  g.setState({ screen: 'trade', modal: true });
  assert.equal(vm().tr, null);
  assert.equal(evaluations, 0, 'Hidden trades do not run trade evaluation');
  g.setState({ modal: false });
  assert(vm().tr);
  assert(evaluations > 0, 'Visible trades retain evaluation');
  g.setState({ screen: 'owner', modal: false, teamModal: 0 });
  assert.equal(vm().own, null, 'Team 0 also hides the underlying screen');

  const profilePlayer = g.db.P[g.state.rosters[g.state.me][0]],
    originalFrom = profilePlayer.from,
    originalBio = { born: profilePlayer.born, raised: profilePlayer.raised, rep: profilePlayer.rep };
  g.setState({ screen: 'dash', modal: true, pid: profilePlayer.id, ptab: 'overview', teamModal: null, listModal: null, boxId: null });
  for (const [country, league, team] of [
    ['US', 'NCAA', 'UCLA'],
    ['FR', 'LNB', 'Test French Club'],
    ['', 'Unknown', 'Unknown Location Club'],
  ]) {
    profilePlayer.from = { country, lg: league, team };
    profilePlayer.born = profilePlayer.raised = profilePlayer.rep = country === 'US' ? 'FR' : 'US';
    g.setState({ gv: (g.state.gv || 0) + 1, listModal: null });
    const current = vm(),
      row = current.pl.bgRows.find((r: any) => r.v === team || r.v.startsWith(team + ' ('));
    assert(row, 'School/club biography row is present');
    assert.equal(row.hasFlag, !!country);
    assert.equal(row.flag, country ? g.flag(country) : '', 'Flag follows the institution country, not nationality');
    assert(!current.pl.bgRows.some((r: any) => r.k === 'Grew up'));
    const html = m.renderToString(m.createElement(m.ProfileOverview, { vm: current }));
    assert(!html.includes('Grew up'));
    if (country) assert(html.includes('title="' + g.db.C[country].n + '"'), 'Institution country labels the flag');
    row.open();
    assert.equal(g.state.listModal.type, 'from');
    assert.equal(g.state.listModal.team, team, 'School/club still opens its existing list');
  }
  profilePlayer.from = originalFrom;
  Object.assign(profilePlayer, originalBio);
  g.setState({ listModal: null });

  const cohortYear = g.Y - 1;
  Object.assign(profilePlayer, { cls: g.Y + 1, draft: cohortYear, dr: { rd: 1, pick: 18 } });
  g.db.cls[cohortYear] = [];
  g.db.pickUsed = { ...(g.db.pickUsed || {}), [cohortYear + '-1-0']: { n: 18, pid: profilePlayer.id, tid: 0 } };
  const archivedId = g.db.nid++;
  g.db.P[archivedId] = {
    id: archivedId,
    name: 'Archived draft pick',
    pos: 'G',
    grp: 'G',
    age: 35,
    ovr: 40,
    pot: 40,
    rep: 'US',
    her: 'US',
    retired: { season: g.Y },
    gone: 1,
    stats: [],
  };
  g.db.pickUsed[cohortYear + '-2-0'] = { n: 32, pid: archivedId, tid: 0 };
  g.setState({ screen: 'dash', modal: false, boxId: null, listModal: { type: 'class', year: cohortYear } });
  const cohort = vm();
  assert.equal(cohort.lm.rows.find((p: any) => p.id === profilePlayer.id).extra, '18');
  assert(
    cohort.lm.rows.some((p: any) => p.id === archivedId),
    'archived picks render alongside current players',
  );
  const cohortHtml = m.renderToString(
    m.createElement(m.ListModal, {
      vm: { ...cohort, lm: { ...cohort.lm, rows: cohort.lm.rows.filter((p: any) => [profilePlayer.id, archivedId].includes(p.id)) } },
    }),
  );
  assert(cohortHtml.includes('Archived draft pick') && !cohortHtml.includes('Board #'));
  g.setState({ listModal: null });

  let bid = Object.keys(g.db.boxes || {})[0];
  if (!bid) bid = g.keepBox(new m.GameSim(g.simTeam(g.state, 0), g.simTeam(g.state, 1), { norms: g.db.norms, record: true }).run(), 0);
  g.setState({ screen: 'dash', modal: false, teamModal: null, boxId: bid });
  const fullBox = g.db.boxes[bid];
  const completeHtml = m.renderToString(m.createElement(m.BoxScoreModal, { vm: vm() }));
  assert(!completeHtml.includes('Loading game details'));
  g.db.boxes[bid] = m.boxSummary(fullBox, extras.saveId, bid);
  const lazyHtml = m.renderToString(m.createElement(m.BoxScoreModal, { vm: vm() }));
  assert(lazyHtml.includes('Loading game details'), 'Lazy games show loading rather than claim details were not recorded');
  assert(lazyHtml.includes('Line Score') && lazyHtml.includes('Four Factors'));
  assert(lazyHtml.includes('Play-by-Play') && lazyHtml.includes('Shot Charts') && lazyHtml.includes('Plus/Minus'));
  assert(lazyHtml.includes('Q1') && lazyHtml.includes('Q4'), 'Quarter controls remain available');
  // Flexible bench positions must appear at both natural spots without changing the players,
  // their actual starting assignments, role counts or existing dashboard/mailbox data paths.
  const dg = m.Game.create(681, [0]);
  const depthIds = dg.state.rosters[0];
  const depthPositions = ['G', 'GF', 'F', 'FC', 'C', 'G', 'GF', 'F', 'FC'];
  depthPositions.forEach((pos, i) => {
    dg.db.P[depthIds[i]].pos = pos;
  });
  dg.setState({ screen: 'depth', modal: false, teamModal: null, boxId: null });
  const depthPlayersBefore = structuredClone(depthIds.map(id => dg.db.P[id]));
  const depthOrderBefore = depthIds.slice();
  const depthVm = m.buildView(dg, { current: null }, extras);
  const depthHtml = m.renderToString(m.createElement(m.DepthChartScreen, { vm: depthVm }));
  assert(depthHtml.indexOf('depth-chart-ranked') < depthHtml.indexOf('depth-chart-roles'), 'position rows before the full roles table');
  assert.equal((depthHtml.match(/data-position=/g) || []).length, 5);
  assert.equal((depthHtml.match(/data-starter="true"/g) || []).length, 5);
  assert.equal((depthHtml.match(/data-role=/g) || []).length, depthVm.roles.length);
  assert(depthHtml.replace(/<!--[\s\S]*?-->/g, '').includes(depthIds.length + ' unique players'));
  assert.equal(depthVm.depth.filter(column => column.s.id != null).length, 5);
  assert.deepEqual(
    depthVm.depth.map(column => column.s.id),
    depthIds.slice(0, 5),
    'the first five keep their existing best-fit assignment',
  );
  for (const [index, expected] of [
    [5, ['PG', 'SG']],
    [6, ['SG', 'SF']],
    [7, ['SF', 'PF']],
    [8, ['PF', 'C']],
  ] as const) {
    const pid = depthIds[index];
    assert.deepEqual(
      depthVm.depth.filter(column => column.bench.some(p => p.id === pid)).map(column => column.pos),
      expected,
    );
    for (const pos of expected) {
      const row = depthHtml.match(new RegExp('<tr data-position="' + pos + '">([\\s\\S]*?)</tr>'))?.[1];
      assert(row?.includes('data-player-id="' + pid + '"'), 'flexible player remains visible at ' + pos);
    }
  }
  for (const role of depthVm.roles) {
    const expected = depthIds.filter(id => dg.rolesOf(dg.db.P[id]).includes(role.name));
    assert.deepEqual(role.playerIds, expected);
    assert.equal(role.count, expected.length, 'each person counts once per role');
    assert.equal(role.players, expected.map(id => dg.db.P[id].name).join(', ') || '—');
  }
  assert.deepEqual(depthIds, depthOrderBefore);
  assert.deepEqual(
    depthIds.map(id => dg.db.P[id]),
    depthPlayersBefore,
    'depth-chart display preserves ratings, stats, listed positions and contracts',
  );
  const cg = m.Game.create(713, [0]);
  const contractIds = cg.state.rosters[0].slice(0, 7),
    cy = cg.Y;
  cg.setState({ screen: 'contracts', phase: 'regular', day: 10, rosters: { ...cg.state.rosters, 0: contractIds } });
  for (const id of contractIds) {
    Object.assign(cg.db.P[id], { exp: cy + 5, ctype: 'standard', yrsWith: 5 });
    delete cg.db.P[id].opt;
    delete cg.db.P[id].ext;
    delete cg.db.P[id].rookieScale;
  }
  cg.db.P[contractIds[0]].exp = cy;
  Object.assign(cg.db.P[contractIds[1]], { exp: cy + 1, opt: { kind: 'team', season: cy + 1 } });
  Object.assign(cg.db.P[contractIds[2]], { exp: cy, ext: { yrs: 2, amt: 12, raise: 0.05 } });
  Object.assign(cg.db.P[contractIds[3]], { exp: cy, ctype: 'tenDay' });
  Object.assign(cg.db.P[contractIds[4]], { exp: cy, rookieScale: { pick: 10 } });
  Object.assign(cg.db.P[contractIds[5]], { exp: cy + 3 });
  const contractsBefore = structuredClone(contractIds.map(id => cg.db.P[id]));
  const contractsHtml = m.renderToString(m.createElement(m.ContractsScreen, { vm: m.buildView(cg, { current: null }, extras) }));
  assert.equal((contractsHtml.match(/data-contract-player=/g) || []).length, 6, 'one row per player within the four-summer window');
  for (const [index, year, kind] of [
    [0, cy, 'expiry'],
    [1, cy, 'option'],
    [1, cy + 1, 'expiry'],
    [2, cy + 2, 'expiry'],
    [3, cy, 'expiry'],
    [4, cy, 'expiry'],
    [5, cy + 3, 'expiry'],
  ] as const)
    assert(
      contractsHtml.includes('data-event-key="' + contractIds[index] + ':' + year + ':' + kind + '"'),
      'keeps option, expiry and signed-extension events',
    );
  assert(!contractsHtml.includes('data-contract-player="' + contractIds[6] + '"'), 'longer contracts remain outside the window');
  assert(contractsHtml.includes('Restricted') && contractsHtml.includes('QO ≈') && contractsHtml.includes('Contract details'));
  assert.deepEqual(
    contractIds.map(id => cg.db.P[id]),
    contractsBefore,
    'the timeline never rewrites a contract or player history',
  );
  cg.setState({ screen: 'capsheet' });
  const capHtml = m.renderToString(m.createElement(m.CapSheetScreen, { vm: m.buildView(cg, { current: null }, extras) }));
  assert.equal((capHtml.match(/data-cap-metric=/g) || []).length, 5, 'five live cap-position metrics under the classic cap (one apron)');
  cg.setState({ capRules: 'aprons' });
  const apronHtml = m.renderToString(m.createElement(m.CapSheetScreen, { vm: m.buildView(cg, { current: null }, extras) }));
  assert.equal((apronHtml.match(/data-cap-metric=/g) || []).length, 6, 'six with the aprons (1st and 2nd)');
  assert(apronHtml.includes('2nd apron') && !capHtml.includes('2nd apron'), 'the 2nd apron appears only under the apron rules');
  cg.setState({ capRules: 'classic' });
  assert(capHtml.includes('data-tour="capbar"'), 'reuses the salary cap bar');
  assert(capHtml.includes('aria-label="Cap decisions"') && capHtml.includes('aria-label="Exceptions"'));
  assert(capHtml.includes('CBA reference'));
  assert(!capHtml.includes('Contracts ·'), 'the separate contracts table is removed from Cap sheet');
  assert.deepEqual(
    contractIds.map(id => cg.db.P[id]),
    contractsBefore,
    'viewing Cap desk preserves contracts, ratings and history',
  );
  cg.setState({ screen: 'history', thFold: { overall: true, seasons: true, titles: true, retired: true, players: true } });
  const historyHtml = m.renderToString(m.createElement(m.TeamHistoryScreen, { vm: m.buildView(cg, { current: null }, extras) }));
  for (const title of ['Overall', 'Retired jerseys', 'Championships', 'Seasons', 'Players'])
    assert(historyHtml.includes('aria-label="' + title + '"'), 'history sections remain visible despite old collapsed preferences');
  assert(historyHtml.includes('No one has played a game for the team yet.'), 'fresh teams keep the visible player-history empty state');
  assert(!historyHtml.includes('aria-expanded='), 'history has no folding controls');
  const txg = m.Game.create(714, [0]),
    txTeams = txg.state.teams;
  txg.setState({
    screen: 'tx',
    modal: false,
    gmSetup: false,
    log: [{ day: 50, text: 'Signed my-private-marker' }],
    lgLog: [
      { day: 50, type: 'Trade', teams: txTeams[0].abbr + ' · ' + txTeams[1].abbr, text: 'shared-trade-marker' },
      { day: 49, type: 'Signing', teams: txTeams[1].abbr, text: 'other-signing-marker' },
      { day: 48, type: 'Signing', teams: txTeams[0].abbr, text: 'my-signing-marker' },
      { day: 47, type: 'Release', teams: txTeams[2].abbr, text: 'third-release-marker' },
      { day: 46, type: 'Injury', teams: txTeams[1].abbr, text: 'other-injury-marker' },
      { day: 45, type: 'Signing', teams: txTeams[0].abbr + 'X', text: 'partial-abbreviation-marker' },
      { day: 44, type: 'Cap', teams: 'League', text: 'The 2027–28 salary cap is $160M' },
      { day: 10, type: 'Trade', teams: txTeams[1].abbr + ' · ' + txTeams[2].abbr, text: 'past-trade-marker' },
      { day: 9, type: 'Signing', teams: txTeams[0].abbr, text: 'past-my-marker' },
    ],
  });
  const txvm = () => m.buildView(txg, { current: null }, extras);
  const moves = () => txvm().txRows.map((x: any) => x.text);
  const txPlayersBefore = JSON.stringify(txg.db.P),
    txLogsBefore = JSON.stringify([txg.state.lgLog, txg.state.log]);
  assert.equal(txvm().txTeam, 0, 'existing saves default to the active team, including team zero');
  assert.deepEqual(new Set(moves()), new Set(['Signed my-private-marker', 'shared-trade-marker', 'my-signing-marker']));
  assert.equal(txvm().txTeamOpts.length, txTeams.length + 1);
  txvm().setTxTeam(1);
  assert.deepEqual(new Set(moves()), new Set(['shared-trade-marker', 'other-signing-marker', 'other-injury-marker']));
  txg.setState({ txFilter: 'Signing' });
  assert.deepEqual(moves(), ['other-signing-marker']);
  txg.setState({ txFilter: 'Injury' });
  assert.deepEqual(moves(), ['other-injury-marker']);
  txg.setState({ txFilter: 'Trade', txYear: 1 });
  assert.deepEqual(moves(), ['past-trade-marker']);
  txvm().setTxTeam(2);
  assert.deepEqual(moves(), ['past-trade-marker'], 'the same trade belongs to both teams');
  txg.setState({ txFilter: 'Release' });
  assert.deepEqual(moves(), []);
  assert(m.renderToString(m.createElement(m.TransactionsScreen, { vm: txvm() })).includes('No transactions match these filters.'));
  txvm().setTxTeam('all');
  txg.setState({ txYear: 0, txFilter: 'All' });
  assert(
    moves().includes('other-signing-marker') &&
      moves().includes('third-release-marker') &&
      moves().includes('The 2027–28 salary cap is $160M'),
  );
  // Dates: free agency's days follow the calendar from June 30, and training camp (its last day) belongs to it.
  {
    const { log, lgLog, phase, day, faStart } = txg.state,
      x = (d: number, text: string, more = {}) => ({ day: d, type: 'Signing', teams: txTeams[0].abbr, text, ...more });
    txg.setState({
      lgLog: [
        x(3, 'season'),
        x(293, 'camp'),
        x(213, 'july', { date: 'Jul 12' }),
        x(212, 'no date'),
        x(201, 'The 2027–28 salary cap is $160M', { teams: 'League' }),
      ],
      log: [{ day: 213, date: 'Jul 6', text: 'Signed me' }],
    });
    assert.deepEqual(
      txvm().txRows.map((r: any) => [r.text, r.date]),
      [
        ['season', 'Oct 24'],
        ['camp', 'Sep 30'],
        ['Signed me', 'Jul 12'],
        ['july', 'Jul 12'],
        ['no date', 'Jul 11'],
        ['The 2027–28 salary cap is $160M', 'Jun 30'],
      ],
    );
    txg.setState({ phase: 'fa', faStart: 201, day: 213 });
    assert.deepEqual([txg.fmtS(213), txg.fmtS(3), txg.logEntry(txg.state, 'Signed')[0].date], ['Jul 12', 'Oct 24', 'Jul 12']);
    txg.setState({ log, lgLog, phase, day, faStart });
  }
  txvm().setTxTeam(1);
  txg.setState({ screen: 'roster' });
  txg.setState({ screen: 'tx' });
  assert.equal(txvm().txTeam, 1, 'chosen team survives navigation');
  const txReopened = m.Game.load(JSON.parse(JSON.stringify(txg.toSave())));
  assert.equal(m.buildView(txReopened, { current: null }, extras).txTeam, 1, 'chosen team survives save/reload');
  assert.equal(JSON.stringify(txg.db.P), txPlayersBefore);
  assert.equal(JSON.stringify([txg.state.lgLog, txg.state.log]), txLogsBefore, 'filtering never edits transaction history');
  txg.setState({ txTeam: 99999 });
  assert.equal(txvm().txTeam, 0, 'invalid/deleted team selections fall back to your team');
  txg.setState({ txTeam: undefined, spectator: true, managed: [] });
  assert.equal(txvm().txTeam, 'all', 'spectators start with All teams');

  const ag = m.Game.create(716, [0]),
    awardPlayer = ag.db.P[ag.state.rosters[0][0]],
    ay = ag.Y;
  awardPlayer.stats = [{ season: ay, tid: 0, po: true, gp: 20 }];
  ag.setState({
    pid: awardPlayer.id,
    modal: true,
    history: [{ year: ay, champ: 1, runner: 0 }],
    awards: { [ay]: { season: ay, fmvp: { pid: awardPlayer.id, tid: 0, line: 'Finals MVP fixture' } } },
  });
  const runnerHistory = JSON.stringify(ag.state.history),
    accolades = () => m.renderToString(m.createElement(m.AccoladesTab, { vm: m.buildView(ag, { current: null }, extras) }));
  const runnerHtml = accolades();
  assert(!runnerHtml.includes('Reached the Finals') && !runnerHtml.includes('Championships'), 'Finals appearances are not accolades');
  assert(runnerHtml.includes('Finals MVP fixture'), 'a genuine Finals MVP still appears');
  assert.equal(JSON.stringify(ag.state.history), runnerHistory, 'runner-up season history remains intact');
  awardPlayer.stats.push({ season: ay - 1, tid: 0, po: true, gp: 20 });
  ag.setState({ history: [...ag.state.history, { year: ay - 1, champ: 0, runner: 1 }] });
  const champHtml = accolades();
  assert(champHtml.includes('class="accolades-list"') && champHtml.includes('League Champion (' + (ay - 1) + ')'));
  assert(!champHtml.includes('Reached the Finals'), 'a champion with a runner-up season only gets the championship accolade');
  // Each honor opens to its seasons: the season, a team link and the stat line (2026-12-05).
  const titleSeason = ay - 2 + '–' + String(ay - 1).slice(2);
  assert(champHtml.includes('<details class="accolades-honor"'), 'honors are expandable rows');
  assert(
    champHtml.includes(titleSeason) && champHtml.includes('>' + ag.state.teams[0].abbr + '<'),
    'a title row shows its season and team link',
  );
  assert(champHtml.includes('Finals MVP fixture'), 'the stat line stays visible in the open row');
  ag.setState({ allStars: { [ay]: { East: { starters: [awardPlayer.id], reserves: [] }, West: { starters: [], reserves: [] } } } });
  const starHtml = accolades();
  assert(
    starHtml.includes('All-Star (' + ay + ')') && starHtml.includes('East starter'),
    'an All-Star selection with its conference and role',
  );
  assert(starHtml.includes('All-Star selections: twelve per conference'), 'the All-Star explanation note returns');
  // A resumed long save can retain a shortlisted or last-viewed prospect after his full profile is trimmed.
  {
    const h: any = m.Game.create(910, [0]),
      // (nobody with a relative in the league: his record is kept whole)
      [archivedId, retiredId] = h.state.fa.filter((id: number) => !h.db.P[id].family?.length),
      activeId = h.state.rosters[0][0],
      p = h.db.P[archivedId],
      veteran = h.db.P[retiredId];
    p.retired = { season: h.Y - 3, age: 27, tid: -1, why: 'Overseas' };
    p.stats = [];
    veteran.retired = { season: h.Y - 1, age: 37, tid: 0, why: 'Retired' };
    veteran.stats = [{ season: h.Y - 1, tid: 0, gp: 60, gs: 20, min: 1200, pts: 500 }];
    h.state.fa = h.state.fa.filter((id: number) => id !== archivedId && id !== retiredId);
    h.state.lists = [
      { id: 'mixed', name: 'Mixed shortlist', ids: [archivedId, 99999999, activeId, retiredId] },
      { id: 'archived', name: 'Old shortlist', ids: [archivedId] },
    ];
    h.state.pid = archivedId;
    m.removeUnplayed(h, h.state);
    delete h.db.goneY;
    m.shrinkGone(h);
    assert.equal(h.db.P[archivedId].rep, undefined, 'fixture matches old trimmed saves with no country code');
    const resumed: any = m.Game.load(JSON.parse(JSON.stringify(h.toSave()))),
      listsBefore = JSON.stringify(resumed.state.lists),
      recordsBefore = JSON.stringify([activeId, retiredId, archivedId].map(id => resumed.db.P[id])),
      rostersBefore = JSON.stringify(resumed.state.rosters),
      rngBefore = resumed.db.rs;
    const current = m.buildView(resumed, { current: null }, extras),
      mixed = current.shortlists.find((l: any) => l.id === 'mixed'),
      old = current.shortlists.find((l: any) => l.id === 'archived');
    assert.deepEqual(
      mixed.rows.map((r: any) => r.id),
      [activeId, retiredId],
      'live players and real NBA retirees stay listed',
    );
    assert.equal(mixed.count, '2 players');
    assert.equal(mixed.empty, false);
    assert.deepEqual(old.rows, [], 'name-only archives and missing ids cannot reach the full player renderer');
    assert.equal(old.count, '0 players');
    assert.equal(old.empty, true);
    assert.equal(current.pl.id, activeId, 'a stale last-viewed player falls back to a complete roster player');
    assert.equal(current.pl.flag, resumed.flag(resumed.db.P[activeId].rep));
    assert.equal(JSON.stringify(resumed.state.lists), listsBefore, 'displaying a shortlist does not rewrite saved choices');
    assert.equal(JSON.stringify([activeId, retiredId, archivedId].map(id => resumed.db.P[id])), recordsBefore);
    assert.equal(JSON.stringify(resumed.state.rosters), rostersBefore, 'resuming changes no team assignments');
    assert.equal(resumed.db.rs, rngBefore, 'displaying old shortlists consumes no simulation randomness');
    // Old draft classes intentionally include name-only records; they can still show the name without inventing a flag.
    const draftYear = resumed.Y - 5;
    resumed.db.pickUsed = { [draftYear + '-1-0']: { n: 18, pid: archivedId, tid: 0 } };
    resumed.state.listModal = { type: 'class', year: draftYear };
    const archivedClass = m.buildView(resumed, { current: null }, extras).lm,
      archivedRow = archivedClass.rows.find((r: any) => r.id === archivedId);
    assert(archivedRow, 'a named archival draft pick still appears');
    assert.equal(archivedRow.name, p.name);
    assert.equal(archivedRow.flag, undefined, 'no flag is requested for missing country metadata');
    assert.equal(archivedRow.cname, 'Unknown country');
    // Saving again does not bring the stale selection crash back.
    const again: any = m.Game.load(JSON.parse(JSON.stringify(resumed.toSave())));
    assert.equal(m.buildView(again, { current: null }, extras).pl.id, activeId);
  }
  // The Summer League tab (2026-12-05) during the summer: games with scores, standings, leaders.
  {
    const h: any = m.Game.create(62, [0]);
    h.setState({ phase: 'fa', faStart: h.state.day, gmSetup: false });
    h.setState({ day: h.state.faStart + 14, screen: 'summer' });
    h.runSummerLeague();
    const html = m.renderToString(m.createElement(m.SummerLeagueScreen, { vm: m.buildView(h, { current: null }, extras) }));
    assert(
      html.includes('Games') && html.includes('Standings') && html.includes('Leaders') && html.includes('Group games'),
      'Summer League tab',
    );
    assert(html.includes('Final') && html.includes('of about 76 games played'), 'Summer League scores');
  }
  console.log(
    'PASS: visible screen data, rendered finance/owner/transactions/scouting/development/trade screens, players overseas, hidden profile work and intact shell controls.',
  );
} finally {
  await rm(dir + '/bundle.mjs', { force: true });
  await (await import('node:fs/promises')).rmdir(dir);
}
