// What a player's rating is called (engine/levels.ts): the steps match how many players the NBA has at each level, and a
// high-level starter picked for one of the last three All-Star Games is an All-Star, in real life before the league began and in
// the league after that. Anybody else's label is his rating's, with the picks next to it. The profile and the scouting report
// say the same.
// Run: npx tsx scripts/playerLevels.mts
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

await mkdir('.review', { recursive: true });
const dir = await mkdtemp(resolve('.review/levels-'));
try {
  await build({
    stdin: {
      contents: `
      export {Game} from './src/engine/Game'; export * as levels from './src/engine/levels';
      export {loadRealRoster} from './src/engine/realRoster';
      export {scoutReport} from './src/engine/scoutReport'; export {mulberry32} from './src/engine/rng';
      export {buildView} from './src/ui/viewModel'; export {ProfileHeader} from './src/ui/modals/ProfileMain';
      export {renderToString} from 'react-dom/server'; export {createElement} from 'react';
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
  const m: any = await import(pathToFileURL(dir + '/bundle.mjs').href),
    { LEVELS, levelAt, levelOf, allStarYears, ALL_STAR, HIGH_STARTER, STARTER, ROTATION } = m.levels,
    name = (level: number) => LEVELS[level][1];
  LEVELS.forEach(([from]: [number, string], i: number) => {
    assert.equal(levelAt(from), i, 'a step begins at its own number');
    if (i) assert.equal(levelAt(LEVELS[i - 1][0] - 1), i, 'and ends right under the one above');
  });

  const league = (seed: number, real?: any) => {
      Math.random = m.mulberry32(seed);
      const x = m.Game.create(seed, [0], real ? { real } : {});
      x.setState({ gmSetup: false });
      return x;
    },
    R = await m.loadRealRoster(),
    g = league(5, R),
    P: any[] = Object.values(g.db.P),
    who = (n: string) => {
      const all = P.filter(p => p.rl && p.name === n);
      assert.equal(all.length, 1, n + ' is in the league once');
      return all[0];
    },
    is = (n: string, level: number, why: string) => assert.equal(name(levelOf(g.state, who(n))), name(level), n + ': ' + why);

  // The real selections: 24 spots and the replacements, everybody in the league under that name.
  const picks = [2024, 2025, 2026].map((y): [number, string[]] => [y, Object.keys(R.honors).filter(n => R.honors[n].AS?.includes(y))]);
  assert.deepEqual(
    picks.map(([y, names]) => [y, new Set(names).size, names.length]),
    [
      [2024, 26, 26],
      [2025, 26, 26],
      [2026, 28, 28],
    ],
  );
  for (const n of new Set(picks.flatMap(x => x[1]))) {
    const p = who(n);
    if (p.ovr >= LEVELS[HIGH_STARTER][0]) assert.ok(levelOf(g.state, p) <= ALL_STAR, n + ' was picked: an All-Star');
    else is(n, levelAt(p.ovr), 'picked, but his label goes by his rating (' + p.ovr + ')');
  }
  for (const n of ['Tyrese Maxey', 'Jaylen Brown', 'Joel Embiid', 'Tyrese Haliburton', 'Pascal Siakam'])
    is(n, ALL_STAR, 'picked since 2024');
  for (const n of ['Andrew Nembhard', 'Ivica Zubac']) is(n, STARTER, 'starts, never picked');
  assert.deepEqual(allStarYears(g.state, who('Jaylen Brown')), [2024, 2025, 2026]);

  // As many players at each level as the NBA has, in the real league and in generated ones.
  for (const [label, x] of [
    ['real', g],
    ['generated 11', league(11)],
    ['generated 12', league(12)],
  ] as [string, any][]) {
    const all = (Object.values(x.state.rosters).flat() as number[]).map(id => x.db.P[id]),
      n = (level: number) => all.filter(p => levelAt(p.ovr) <= level).length,
      [stars, tops, starters, rotation] = [n(ALL_STAR), n(HIGH_STARTER), n(STARTER), n(ROTATION)];
    console.log(
      label + ': All-Star ' + stars + ', High-level starter ' + tops + ', Starter ' + starters + ', Rotation ' + rotation + ' (or better)',
    );
    assert.ok(stars >= 18 && stars <= 36, label + ': about as many All-Stars as the NBA picks, not ' + stars);
    assert.ok(tops >= 55 && tops <= 95, label + ': two or three high-level starters a team, not ' + tops);
    assert.ok(starters >= 130 && starters <= 195, label + ': about 150 starters, not ' + starters);
    assert.ok(rotation >= 230 && rotation <= 350, label + ': about ten a team in the rotation, not ' + rotation);
  }

  // A pick counts from a high-level starter up, and not for somebody else with the name.
  const brown = who('Jaylen Brown'),
    ovr = brown.ovr;
  brown.ovr = LEVELS[HIGH_STARTER][0] - 1;
  is('Jaylen Brown', STARTER, 'no All-Star anymore under a high-level starter’s rating');
  brown.ovr = LEVELS[0][0];
  is('Jaylen Brown', 0, 'a superstar stays one');
  brown.ovr = ovr;
  assert.equal(levelOf(g.state, { id: -1, name: 'Jaylen Brown', ovr }), levelAt(ovr), 'a generated player with his name');

  // The profile and the scouting report say so, and his ceiling isn't under what he is.
  const profile = (p: any) => {
      g.setState({ modal: true, pid: p.id, ptab: 'overview', teamModal: null, listModal: null });
      const vm = m.buildView(
        g,
        { current: null },
        { saveId: 't', saveName: 't', saveStatus: 'Saved', onExit() {}, onSwitch() {}, onExport() {} },
      );
      return m.renderToString(m.createElement(m.ProfileHeader, { vm })).replace(/<!--[\s\S]*?-->/g, '');
    },
    html = profile(brown),
    report = m.scoutReport(g, g.state, brown.id);
  assert.ok(html.includes('>All-Star<') && html.includes('>All-Star ceiling<'), 'his profile: All-Star, with an All-Star’s ceiling');
  assert.ok(html.includes('Picked for the All-Star Game in 2024, 2025, 2026. By rating alone: '), 'and why');
  assert.equal(report.projection, 'Currently an All-Star');
  for (const n of ['Tyrese Maxey', 'Joel Embiid', 'Tyrese Haliburton', 'Pascal Siakam', 'LeBron James', 'James Harden'])
    assert.equal(m.scoutReport(g, g.state, who(n).id).projection, 'Currently an All-Star', n + '’s report says what his profile says');
  assert.ok(report.ceiling.startsWith('Ceiling: All-Star'), report.ceiling);
  assert.ok(html.includes('★ All-Star 2024, 2025, 2026<'), 'with the games he was picked for');
  const nembhard = profile(who('Andrew Nembhard'));
  assert.ok(nembhard.includes('>Starter<') && !nembhard.includes('★ All-Star'), 'Nembhard’s: Starter, never picked');
  const ingram = profile(who('Brandon Ingram'));
  assert.ok(
    ingram.includes('>Starter<') && ingram.includes('★ All-Star 2026<') && !/>All-Star( ceiling)?</.test(ingram),
    'Ingram’s: Starter, and the game he was picked for apart from it',
  );

  // Once the league has played its own All-Star Game, that one counts and the oldest real one doesn't.
  const team = (ids: number[]) => ({ starters: ids, reserves: [] });
  is('OG Anunoby', HIGH_STARTER, 'never picked');
  g.setState({ allStars: { [g.Y]: { East: team([who('Andrew Nembhard').id, who('OG Anunoby').id]), West: team([]) } } });
  is('OG Anunoby', ALL_STAR, 'picked in the league');
  is('Andrew Nembhard', STARTER, 'picked in the league, with a starter’s rating');
  assert.ok(profile(who('Andrew Nembhard')).includes('★ All-Star ' + g.Y + '<'), 'and his profile says so');
  is('Joel Embiid', HIGH_STARTER, 'last picked four games ago');
  is('Jaylen Brown', ALL_STAR, 'picked in 2025 and 2026');
  const years = (season: number) => allStarYears({ ...g.state, season }, who('Andrew Nembhard'));
  assert.deepEqual([years(g.Y + 3), years(g.Y + 4)], [[g.Y], []], 'a pick counts until three more games have been played');
  console.log('PASS: levels, real and league All-Star selections, profile and scouting report');
} finally {
  await rm(dir, { recursive: true, force: true });
}
