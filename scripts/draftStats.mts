// Exercise the real draft component's state transitions without opening a browser or touching a user's save.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
await mkdir('.review', { recursive: true });
const dir = await mkdtemp(resolve('.review/draft-stats-'));
try {
  const adapter = `export * from 'actual-react'; export const useState=x=>globalThis.__draftHooks.state(x); export const useRef=x=>globalThis.__draftHooks.ref(x); export const useMemo=(f,d)=>globalThis.__draftHooks.memo(f,d); export const useCallback=(f,d)=>globalThis.__draftHooks.memo(()=>f,d); export const useEffect=(f,d)=>globalThis.__draftHooks.effect(f,d); export const useLayoutEffect=useEffect;`;
  await build({
    stdin: {
      contents: `export {Game} from './src/engine/Game'; export {buildView} from './src/ui/viewModel'; export {DraftScreen} from './src/ui/screens/DraftScreen'; export {classStats} from './src/engine/amateurStats'; export {alignDraftControls} from './src/ui/screens/DraftDeskLayout';`,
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
    plugins: [
      {
        name: 'draft-state-driver',
        setup(b) {
          b.onResolve({ filter: /^react$/ }, () => ({ path: 'react', namespace: 'hooks' }));
          b.onResolve({ filter: /^actual-react$/ }, () => ({ path: 'react', external: true }));
          b.onLoad({ filter: /.*/, namespace: 'hooks' }, () => ({ contents: adapter, loader: 'js' }));
        },
      },
    ],
  });
  const slots: any[] = [];
  let cursor = 0,
    pending: (() => void)[] = [],
    dirty = false;
  const changed = (a: any[], b: any[]) => !a || !b || a.length !== b.length || a.some((x, i) => !Object.is(x, b[i]));
  (globalThis as any).__draftHooks = {
    state(x: any) {
      const i = cursor++;
      if (!(i in slots)) slots[i] = typeof x === 'function' ? x() : x;
      return [
        slots[i],
        (n: any) => {
          const v = typeof n === 'function' ? n(slots[i]) : n;
          if (!Object.is(v, slots[i])) {
            slots[i] = v;
            dirty = true;
          }
        },
      ];
    },
    ref(x: any) {
      const i = cursor++;
      if (!(i in slots)) slots[i] = { current: x };
      return slots[i];
    },
    memo(f: any, d: any[]) {
      const i = cursor++;
      if (!slots[i] || changed(slots[i].d, d)) slots[i] = { d, v: f() };
      return slots[i].v;
    },
    effect(f: any, d: any[]) {
      const i = cursor++;
      if (!slots[i] || changed(slots[i].d, d)) {
        slots[i] = { d };
        pending.push(f);
      }
    },
  };
  (globalThis as any).window = { addEventListener() {}, removeEventListener() {} };
  (globalThis as any).localStorage = { getItem: () => null, setItem() {} };
  const m = await import(pathToFileURL(dir + '/bundle.mjs').href);
  const g = m.Game.create(912, [0]);
  g.setState({ screen: 'draft', gmSetup: false });
  const extras = { saveId: 'test', saveName: 'test', saveStatus: 'Saved', onExit() {}, onSwitch() {}, onExport() {} };
  let tree: any;
  const nodes = (x: any): any[] =>
    Array.isArray(x) ? x.flatMap(nodes) : !x || typeof x !== 'object' ? [] : [x, ...nodes(x.props?.children)];
  const text = (x: any): string =>
    Array.isArray(x)
      ? x.map(text).join('')
      : x == null || typeof x === 'boolean'
        ? ''
        : typeof x !== 'object'
          ? String(x)
          : text(x.props?.children);
  const render = () => {
    for (let i = 0; i < 5; i++) {
      cursor = 0;
      pending = [];
      dirty = false;
      const top = m.DraftScreen({ vm: m.buildView(g, { current: null }, extras) });
      tree = top.type(top.props);
      pending.forEach(f => f());
      if (!dirty) return;
    }
    throw Error('Draft render failed to settle');
  };
  const table = () => nodes(tree).find(x => x.type === 'table' && x.props['aria-label'] === 'Draft prospects');
  const heads = () =>
    nodes(table())
      .filter(x => x.type === 'th')
      .map(text);
  const click = (label: string) => {
    const button = nodes(tree).find(x => x.type === 'button' && text(x) === label);
    assert(button, label + ' exists');
    button.props.onClick();
    render();
  };
  const rows = () => nodes(table()).filter(x => x.type === 'tr' && x.props['data-prospect-id']);
  const values = (row: any) =>
    nodes(row)
      .filter(x => x.type === 'td')
      .map(text);
  render();
  const initialIds = rows().map(row => row.props['data-prospect-id']);
  assert.equal(initialIds.length, 25);
  const before = JSON.stringify([g.db.P, g.db.rs, g.state.picks, g.state.rosters]);
  click('Show traditional stats');
  for (const h of ['MPG', 'PPG', 'RPG', 'APG', 'SPG', 'BPG', 'FG%', '3P%', 'FT%', 'PER']) assert(heads().includes(h), h + ' visible');
  const classLines = m.classStats(g, g.Y, g.db.cls[g.Y], g.state.gv || 0);
  const first = rows()[0],
    pid = first.props['data-prospect-id'];
  const line = classLines[pid].filter((x: any) => x.gp > 0).at(-1);
  assert.equal(values(first)[heads().indexOf('PPG')], (line.disp.pts / line.disp.gp).toFixed(1));
  assert.equal(values(first)[heads().indexOf('FG%')], ((100 * line.disp.fgm) / line.disp.fga).toFixed(1));
  click('Show advanced stats');
  for (const h of ['TS%', 'eFG%', 'USG%', 'ORtg']) assert(heads().includes(h));
  assert.equal(values(rows()[0])[heads().indexOf('TS%')], line.adv.tsp.toFixed(1));
  click('Rebounding and defense');
  for (const h of ['ORB%', 'DRB%', 'TRB%', 'STL%', 'BLK%', 'DRtg', 'DWS']) assert(heads().includes(h));
  click('Impact');
  for (const h of ['WS', 'WS/40', 'BPM', 'EPM', 'LEBRON', 'DARKO']) assert(heads().includes(h));
  click('Scoring');
  click('TS%');
  const numbers = rows().map(row => +values(row)[heads().findIndex(h => h.startsWith('TS%'))]);
  assert(
    numbers.every((n, i) => !i || numbers[i - 1] >= n),
    'advanced columns sort numerically',
  );
  click('Overview');
  assert(heads().includes('Hgt') && !heads().some(h => h.startsWith('TS%')));
  click('Show traditional stats');
  assert(heads().includes('PPG'), 'returning from Overview still shows stats');
  assert.equal(
    JSON.stringify([g.db.P, g.db.rs, g.state.picks, g.state.rosters]),
    before,
    'viewing/sorting stats changes no player, draft or simulation data',
  );

  // Alignment follows natural control heights and can shrink again; it never sets a table height.
  let heights = [90.2, 145.4],
    value = '',
    writes = 0;
  const root: any = {
    querySelectorAll: () => heights.map(height => ({ getBoundingClientRect: () => ({ height }) })),
    style: {
      getPropertyValue: () => value,
      setProperty: (key: string, v: string) => {
        assert.equal(key, '--draft-controls-height');
        value = v;
        writes++;
      },
      removeProperty: () => {
        value = '';
      },
    },
  };
  m.alignDraftControls(root);
  assert.equal(value, '146px');
  m.alignDraftControls(root);
  assert.equal(writes, 1, 'stable layout does not trigger repeated writes');
  heights = [70, 40];
  m.alignDraftControls(root);
  assert.equal(value, '70px', 'shorter controls can shrink after changing views');
  heights = [60];
  m.alignDraftControls(root);
  assert.equal(value, '', 'future/mock/stacked single-pane views need no shared height');
  console.log(
    'PASS: draft stats clicks, real traditional/advanced values, every stat group, numeric sorting, intact league data and independent table layout alignment.',
  );
} finally {
  delete (globalThis as any).__draftHooks;
  await rm(dir, { recursive: true, force: true });
}
