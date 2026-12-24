import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { FRANCHISES } from '../src/data/franchises';

const expected = { IND: 5, ORL: 3, NOL: 4, BOS: 4, BKN: 5, MIA: 1, MEM: 1, MKE: 2, OKC: 3, SAC: 2, SLC: 1, SF: 1, TOR: 5, ING: 8 };
const { assets } = JSON.parse(readFileSync('src/assets/team-logos/approved-2026-12-23.json', 'utf8'));
assert.equal(assets.length, Object.keys(expected).length);
await mkdir('.review', { recursive: true });
const dir = await mkdtemp(resolve('.review/expansion-logos-'));
try {
  // Exercise the actual chooser and image imports, including offline asset bytes.
  const outfile = resolve(dir, 'preview.mjs');
  await build({
    stdin: {
      contents: `export { TeamLogo } from './src/ui/TeamLogo';
        export { APPROVED_TEAM_LOGOS } from './src/ui/ApprovedTeamLogos';
        export { toTeam } from './src/ui/FranchiseChooser';
        export { ExpansionPicker } from './src/ui/screens/ExpansionPicker';`,
      resolveDir: process.cwd(),
    },
    outfile,
    bundle: true,
    platform: 'node',
    format: 'esm',
    packages: 'external',
    jsx: 'automatic',
    loader: { '.png': 'dataurl', '.webp': 'dataurl', '.css': 'empty' },
  });
  const { TeamLogo, APPROVED_TEAM_LOGOS, toTeam, ExpansionPicker } = await import(pathToFileURL(outfile).href);
  const draw = (team: any, size = 18) => renderToStaticMarkup(createElement(TeamLogo, { team, size }));
  const teams = Object.keys(expected).map(abbr => toTeam(FRANCHISES.find(t => t.abbr === abbr)!));
  const vm = { ctx: { T: [], gm: {}, s: { expansion: true, expTeams: teams } } };
  const picker = renderToStaticMarkup(createElement(ExpansionPicker, { vm }));
  for (const team of teams) {
    const { abbr } = team;
    const asset = assets.find(a => a.abbr === abbr);
    const logo = APPROVED_TEAM_LOGOS[abbr];
    assert.equal(asset.choice, expected[abbr]);
    assert.equal(logo.choice, expected[abbr]);
    assert.equal(logo.label, team.region + ' ' + team.name);
    assert.equal(asset.label, logo.label);
    assert.equal(asset.file, 'src/assets/team-logos/' + abbr.toLowerCase() + '-vintage.webp');
    const bytes = readFileSync(asset.file);
    assert.equal(bytes.toString('ascii', 8, 12), 'WEBP');
    assert.equal(logo.src, 'data:image/webp;base64,' + bytes.toString('base64'), abbr + ' artwork');
    const marker = 'data-team-mark="' + abbr.toLowerCase() + '-approved-vintage"';
    assert(picker.includes(marker), abbr + ' expansion picker');
    for (const size of [16, 18, 34, 40, 96]) {
      const html = draw(team, size);
      assert(html.includes(marker) && html.includes(logo.src));
      assert(html.includes('aria-label="' + logo.label + ' logo"'));
      assert(html.includes('width="' + size + '" height="' + size + '"'));
      assert(html.includes('preserveAspectRatio="xMidYMid meet"'));
    }
    assert(draw({ abbr }).includes(marker));
    assert(draw({ abbr, name: team.name }).includes(marker));
    if (logo.previousLabel) assert(draw({ abbr, name: logo.previousLabel }).includes(marker));
    assert(draw({ ...team, logoImg: 'custom.png' }).includes('src="custom.png"'));
    for (const change of [{ name: 'Custom' }, { region: 'Another City' }, { logoStyle: 'shield' }])
      assert(!draw({ ...team, ...change }).includes(marker));
  }
  assert(draw({ abbr: 'PHX', logoStyle: 'shield' }).includes('phx-approved-vintage'));
  assert(draw({ abbr: 'LA' }).includes('la-stars-retro'));
  console.log('PASS: all fourteen selections, expansion picker, standings sizes, old previews and custom branding.');
} finally {
  await rm(dir, { recursive: true, force: true });
}
