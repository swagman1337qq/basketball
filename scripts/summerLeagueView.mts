import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdir, mkdtemp, rm, rmdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  SUMMER_COLUMNS,
  nextSummerSort,
  sortSummerRows,
  summerPlayerRow,
  summerPreferences,
  type SummerSortKey,
} from '../src/ui/summerLeagueView';

const line = (gp: number, pts: number, fgm: number, fga: number) => ({ gp, pts, fgm, fga, orb: 2, drb: 4, ast: 5 }) as any;
const p = (id: number, name: string, age: number, ovr: number, pos = 'SG') => ({ id, name, age, ovr, pos, pot: 95 });
const rows = [
  summerPlayerRow(p(1, 'Zane Adams', 20, 46), 48, 'Roster', line(3, 9, 5, 20)),
  summerPlayerRow(p(2, 'Aaron Brown', 23, 49, 'PG'), 64, 'Two-way', line(3, 30, 10, 30)),
  summerPlayerRow({ ...p(3, 'Nguyen Van Hung', 19, 42, 'GF'), familyFirst: true }, 57, 'Invite', line(2, 14, 4, 10)),
  summerPlayerRow(p(4, 'No Games Young', 21, 40, 'FC'), 69, 'Your invite'),
  summerPlayerRow(p(5, 'No Attempts Zero', 22, 44, 'C'), 55, 'Roster', line(2, 6, 0, 0)),
  summerPlayerRow(p(6, 'Zero Makes West', 24, 43, 'PF'), 60, 'Invite', line(2, 0, 0, 10)),
];
const before = JSON.stringify(rows);
for (const [key] of SUMMER_COLUMNS) {
  const first = nextSummerSort({ key: key === 'name' ? 'ovr' : 'name', dir: 1 }, key);
  assert.equal(first.dir, ['name', 'pos', 'status'].includes(key) ? 1 : -1);
  assert.equal(nextSummerSort(first, key).dir, -first.dir);
  for (const dir of [1, -1] as const) {
    const sorted = sortSummerRows(Object.freeze(rows.slice()) as any, { key, dir });
    assert.equal(sorted.length, rows.length);
    const values = sorted.map(r => (key === 'name' ? r.nameSort : r[key]));
    const present = values.filter(v => v != null);
    assert(
      values.slice(present.length).every(v => v == null),
      key + ': missing values remain last',
    );
    for (let i = 1; i < present.length; i++) {
      const a = present[i - 1]!,
        b = present[i]!;
      const delta =
        typeof a === 'number' && typeof b === 'number'
          ? a - b
          : String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' });
      assert(delta * dir <= 0, key + ': ordered by the displayed values');
    }
  }
}
assert.equal(JSON.stringify(rows), before, 'sorting does not alter players, records or input order');
assert.equal(rows[0].pot, 48, 'displayed potential is used instead of true/raw potential');
assert.equal(rows[2].nameSort, 'nguyen nguyen van hung', 'family-name-first players retain surname sorting');
assert.equal(rows[4].fg, null, 'zero attempts are unavailable, not a zero percentage');
assert.equal(rows[5].fg, 0, 'a real zero percentage is retained');
assert.equal(rows[1].pts, 10);
assert.equal(rows[0].pts, 3);
assert(
  sortSummerRows(rows, { key: 'pts', dir: -1 }).findIndex(r => r.id === 2) <
    sortSummerRows(rows, { key: 'pts', dir: -1 }).findIndex(r => r.id === 1),
  'numeric sorting, not lexical',
);
const memoryDb = {};
const prefs = summerPreferences(memoryDb, 2040);
Object.assign(prefs, { tab: 'teams', tid: 7, position: 'W', rosterSort: { key: 'pot', dir: 1 } });
assert.equal(summerPreferences(memoryDb, 2040), prefs, 'profile and tab navigation reuse preferences');
assert.equal(summerPreferences({}, 2040).tid, undefined, 'separate leagues do not share selections');
assert.notEqual(summerPreferences(memoryDb, 2041), prefs, 'a new summer starts with fresh preferences');

await mkdir('.review', { recursive: true });
const dir = await mkdtemp(resolve('.review/summer-view-'));
try {
  await build({
    stdin: {
      contents: `
      export {Game} from './src/engine/Game';
      export {SummerLeagueScreen} from './src/ui/screens/SummerLeagueScreen';
      export {SummerPlayerName,SummerPlayerTable} from './src/ui/screens/SummerLeaguePlayers';
      export * from './src/ui/summerLeagueView';
      export {slLine,slInvite} from './src/engine/summerLeague';
      export {renderToStaticMarkup} from 'react-dom/server';
      export {createElement,Children} from 'react';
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
  const g: any = m.Game.create(624, [0]);
  g.setState({ phase: 'fa', faStart: g.state.day, gmSetup: false });
  g.setState({ day: g.state.faStart + 14 });
  g.runSummerLeague();
  const s = g.state,
    me = s.me,
    other = s.teams.find(t => t.tid !== me).tid;
  let opened: number | null = null;
  const faceCalls: [number, number][] = [];
  // Verify exact saved-player and summer-team delegation without drawing browser canvases.
  g.faceEl = (id: number, tid: number) => {
    faceCalls.push([id, tid]);
    return m.createElement('span', { 'data-saved-portrait': id, 'data-summer-team': tid });
  };
  const vm: any = {
    ctx: {
      gm: g,
      s,
      T: s.teams,
      isMine: (tid: number) => tid === me,
      potOf: (p: any) => p.pot - 3,
      open: (id: number) => {
        opened = id;
      },
    },
  };
  const saved = JSON.stringify(g.toSave());
  const remembered = m.summerPreferences(g.db, g.Y);
  Object.assign(remembered, { tab: 'teams', tid: other });
  const render = () => {
    const random = Math.random;
    Math.random = () => {
      throw Error('A view must not consume simulation randomness');
    };
    try {
      return m.renderToStaticMarkup(m.createElement(m.SummerLeagueScreen, { vm }));
    } finally {
      Math.random = random;
    }
  };
  const rosterIds: number[] = s.sl.ros[other];
  for (const [key] of SUMMER_COLUMNS)
    for (const direction of [1, -1] as const) {
      remembered.rosterSort = { key, dir: direction };
      const html = render();
      const actual = [...html.matchAll(/data-player-id="(\d+)"/g)].map(match => +match[1]);
      const makeRows = rosterIds.map(id =>
        m.summerPlayerRow(
          g.db.P[id],
          vm.ctx.potOf(g.db.P[id]),
          s.fa.includes(id) ? 'Invite' : g.db.P[id].ctype === 'twoWay' ? 'Two-way' : 'Roster',
          m.slLine(g, s, id),
        ),
      );
      assert.deepEqual(
        actual,
        Array.from(m.sortSummerRows(makeRows, remembered.rosterSort), (r: any) => r.id),
      );
      assert.equal((html.match(/class="sl-sort"/g) || []).length, 11);
      assert.equal((html.match(/data-saved-portrait=/g) || []).length, rosterIds.length);
      assert(html.includes('colSpan="6"') || html.includes('colspan="6"'));
      assert(html.includes('Player details') && html.includes('Summer averages'));
      assert(html.includes('aria-sort="' + (direction === 1 ? 'ascending' : 'descending') + '"'));
      assert(!html.includes('NaN') && !html.includes('Infinity'));
    }
  assert(
    faceCalls.every(([id, tid]) => rosterIds.includes(id) && tid === other),
    'portraits use the selected summer team, including its invites',
  );
  assert.equal(JSON.stringify(g.toSave()), saved, 'viewing and sorting leave league records, rosters and scores intact');
  const nameTree = m.SummerPlayerName({ vm, p: g.db.P[rosterIds[0]], tid: other });
  const elements = (element: any): any[] =>
    !element || typeof element !== 'object' ? [] : [element, ...m.Children.toArray(element.props?.children).flatMap(elements)];
  const nameLink = elements(nameTree).find(e => e.props?.pid === rosterIds[0]);
  nameLink.props.onClick();
  assert.equal(opened, rosterIds[0], 'names retain the actual profile link');
  const seen: SummerSortKey[] = [];
  const tableTree = m.SummerPlayerTable({
    vm,
    rows: [],
    sort: { key: 'ovr', dir: -1 },
    onSort: (key: SummerSortKey) => seen.push(key),
    tid: other,
    label: 'Test roster',
  });
  const headers = elements(tableTree).filter(e => e.type === 'button' && e.props.className === 'sl-sort');
  headers.forEach(e => e.props.onClick());
  assert.deepEqual(
    seen,
    SUMMER_COLUMNS.map(([key]) => key),
    'every native header button targets the right column',
  );
  const candidate = rows[0];
  let invited: any = null;
  const inviteTree = m.SummerPlayerTable({
    vm,
    rows: [candidate],
    sort: { key: 'age', dir: 1 },
    onSort() {},
    invite: (id: number, on: boolean) => {
      invited = [id, on];
    },
    label: 'Invites',
  });
  const action = elements(inviteTree).find(e => e.type === 'button' && String(e.props.className).includes('btn-primary'));
  action.props.onClick();
  assert.deepEqual(invited, [candidate.id, true]);
  const inviteHtml = m.renderToStaticMarkup(inviteTree);
  assert.equal((inviteHtml.match(/class="sl-sort"/g) || []).length, 6);
  assert(inviteHtml.includes('Invitations') && inviteHtml.includes('Free agent'));

  // A high-potential/young candidate outside the original first 60 must be discoverable by sorting.
  const h: any = m.Game.create(625, [0]);
  h.setState({ phase: 'fa', faStart: h.state.day, gmSetup: false });
  const prototype = h.db.P[h.state.fa.find(id => h.db.P[id].age <= 25 && !h.db.P[id].gone && !h.db.P[id].retired)];
  assert(prototype);
  const candidates = Array.from({ length: 70 }, (_, i) => {
    const id = h.db.nid++;
    h.db.P[id] = {
      ...structuredClone(prototype),
      id,
      name: 'Summer Candidate ' + i,
      age: i === 69 ? 18 : 22,
      ovr: 45,
      pot: 30 + i / 2,
      pos: i % 2 ? 'C' : 'PG',
      grp: i % 2 ? 'B' : 'G',
    };
    return id;
  });
  h.setState({ fa: candidates, slInv: [] });
  h.faceEl = (id: number, tid: number) => m.createElement('span', { 'data-saved-portrait': id, 'data-summer-team': tid });
  const inviteVm = {
    ctx: { gm: h, s: h.state, T: h.state.teams, isMine: (tid: number) => tid === h.state.me, potOf: (p: any) => p.pot - 2, open() {} },
  };
  const invitePrefs = m.summerPreferences(h.db, h.Y);
  Object.assign(invitePrefs, { tab: 'invites', inviteSort: { key: 'pot', dir: -1 } });
  const renderInvites = () => m.renderToStaticMarkup(m.createElement(m.SummerLeagueScreen, { vm: inviteVm }));
  const inviteOrder = (html: string) => [...html.matchAll(/data-player-id="(\d+)"/g)].map(match => +match[1]);
  const hSaved = JSON.stringify(h.toSave());
  assert.equal(inviteOrder(renderInvites())[0], candidates[69]);
  assert.equal(inviteOrder(renderInvites()).length, 60);
  invitePrefs.inviteSort = { key: 'age', dir: 1 };
  assert.equal(inviteOrder(renderInvites())[0], candidates[69]);
  invitePrefs.position = 'G';
  assert.deepEqual(
    inviteOrder(renderInvites())
      .slice()
      .sort((a, b) => a - b),
    candidates
      .filter(id => h.db.P[id].grp === 'G')
      .slice()
      .sort((a, b) => a - b),
  );
  assert.equal(JSON.stringify(h.toSave()), hSaved, 'invitation filtering and sorting leave the save intact');
  console.log(
    'PASS: 11 columns in both directions, missing/zero stats, displayed potential, surname sorting, grouped roster markup, saved portrait/profile links, invite action and isolated navigation preferences; league state unchanged.',
  );
} finally {
  await rm(dir + '/bundle.mjs', { force: true });
  await rmdir(dir);
}
