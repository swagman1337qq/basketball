// Leagues with real players: everybody starts with what he has really won (engine/honors.ts, data/nba-honors.json; sources:
// docs/REAL_ROSTER_FORMAT.md, "Honors"). The file fits his real seasons, the Accolades and Stats tabs show it, and whatever counts
// honors counts these: titles by team, the Hall of Fame, the voters, the supermax. Older leagues get them, generated ones don't.
// Run: npx tsx scripts/realHonors.mts
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

await mkdir('.review', { recursive: true });
const dir = await mkdtemp(resolve('.review/honors-'));
try {
  await build({
    stdin: {
      contents: `
      export {Game} from './src/engine/Game'; export * as honors from './src/engine/honors';
      export {loadRealRoster} from './src/engine/realRoster'; export {SEAT_TID} from './src/data/realTeams';
      export {computeAwards} from './src/engine/awards'; export {honorsQualify, maxFor} from './src/engine/cba';
      export {hofScore, honorsLine, retiredPlayers, titleYears, voteHof} from './src/engine/hof'; export {mulberry32} from './src/engine/rng';
      export {seasonRecap} from './src/ui/seasonRecap'; export {awardTags} from './src/ui/awardTags';
      export {buildView} from './src/ui/viewModel'; export {AccoladesTab} from './src/ui/modals/AccoladesTab';
      export {PlayerStatsTab} from './src/ui/modals/PlayerStatsTab';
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
    { VOTED, honorYears, syncHonors } = m.honors,
    R = await m.loadRealRoster(),
    code = Object.fromEntries(Object.entries(m.SEAT_TID).map(([c, t]) => [t as number, c]));

  // The file: every player is in the league file, played that season (or his team is written down), and nobody shares a trophy.
  const past = new Map<string, any[]>(R.players.map((h: any) => [h.first + ' ' + h.last, h.past || []])),
    NOT_PLAYED = ['CH', 'CUP', 'DUNK', 'THREE', 'HUSTLE', 'MATE', 'SPORT', 'T75'], // won without a game that season
    TEAM_OF = ['CH', 'CUP', 'DUNK', 'THREE', 'HUSTLE', 'MATE', 'SPORT'],
    ONE = ['FMVP', 'ECF', 'WCF', 'CUPMVP', 'LPTS', 'LTRB', 'LAST', 'LSTL', 'LBLK', 'DUNK', 'THREE', 'HUSTLE', 'MATE', 'SPORT'],
    LIMIT: Record<string, number> = { AS: 28, ALL1: 5, ALL2: 5, ALL3: 5, DEF1: 6, DEF2: 6, ALR1: 7, ALR2: 7, CUPT: 5, T75: 10 },
    per: Record<string, number> = {},
    winners: Record<string, string> = {};
  let rows = 0;
  for (const [name, by] of Object.entries(R.honors as Record<string, Record<string, any[]>>)) {
    assert.ok(past.has(name), name + ' is in the league file');
    for (const [k, list] of Object.entries(by)) {
      let before = 0;
      for (const e of list) {
        const y: number = Array.isArray(e) ? e[0] : e,
          at = name + ' ' + k + ' ' + y,
          his = past.get(name)!.filter(r => r[0] === y),
          teams = [...new Set(his.map(r => r[1]))];
        rows++;
        assert.ok(y >= 2004 && y <= 2026 && y >= before, at + ': a season before this league, in order');
        before = y;
        if (!NOT_PLAYED.includes(k)) assert.ok(teams.length, at + ': he played that season');
        if (TEAM_OF.includes(k)) assert.ok(Array.isArray(e) ? e[1] in m.SEAT_TID : teams.length === 1, at + ': with which team');
        if (Array.isArray(e) && !(k in VOTED)) assert.ok(typeof e[1] === 'string' && !(teams.length === 1 && teams[0] === e[1]), at);
        if (k in VOTED) {
          const [, place, share, first] = e;
          assert.ok(place >= 1 && place <= 10 && (share == null || (share > 0 && share <= 1)) && (first == null || first >= 0), at);
          if (place > 1) continue;
        }
        if (k in VOTED || ONE.includes(k)) {
          assert.equal(winners[k + y], undefined, at + ': one winner');
          winners[k + y] = name;
        } else if (LIMIT[k]) assert.ok((per[k + y] = (per[k + y] || 0) + 1) <= LIMIT[k], at + ': no more than ' + LIMIT[k]);
      }
    }
  }
  console.log(rows + ' honors of ' + Object.keys(R.honors).length + ' players');
  assert.ok(rows > 1500);

  Math.random = m.mulberry32(3);
  const g = m.Game.create(3, [0], { real: R }),
    s = () => g.state,
    who = (n: string, x = g) => (Object.values(x.db.P) as any[]).find(p => p.rl && p.name === n),
    years = (n: string, k: string) => honorYears(who(n), k),
    lebron = who('LeBron James');

  // What everybody knows.
  assert.deepEqual(years('LeBron James', 'CH'), [2012, 2013, 2016, 2020]);
  assert.deepEqual(
    lebron.honors.filter((h: any) => h.k === 'CH').map((h: any) => code[h.t]),
    ['MIA', 'MIA', 'CLE', 'LAL'],
  );
  assert.deepEqual(years('LeBron James', 'MVP'), [2009, 2010, 2012, 2013]);
  assert.deepEqual(years('LeBron James', 'FMVP'), [2012, 2013, 2016, 2020]);
  assert.deepEqual(
    ['AS', 'ALL1', 'ALL2', 'ALL3', 'DEF1', 'DEF2'].map(k => years('LeBron James', k).length),
    [22, 13, 4, 4, 5, 1],
  );
  assert.deepEqual(years('Stephen Curry', 'CH'), [2015, 2017, 2018, 2022]);
  assert.deepEqual(years('Stephen Curry', 'MVP'), [2015, 2016]);
  assert.deepEqual(years('Nikola Jokić', 'MVP'), [2021, 2022, 2024]);
  assert.deepEqual(years('Shai Gilgeous-Alexander', 'MVP'), [2025, 2026]);
  assert.deepEqual(years('Rudy Gobert', 'DPOY'), [2018, 2019, 2021, 2024]);
  assert.deepEqual(years('Jalen Brunson', 'FMVP'), [2026]);
  // On the champion's roster without a playoff game, or without a game all season; and one who was traded away before the playoffs.
  assert.deepEqual(years('Kevin McCullar Jr.', 'CH'), [2026]);
  assert.deepEqual(
    who('Nikola Topić').honors.map((h: any) => [h.y, h.k, code[h.t]]),
    [[2025, 'CH', 'OKC']],
  );
  assert.deepEqual(years('Guerschon Yabusele', 'CH'), []);
  assert.equal(who('AJ Dybantsa').honors, undefined, 'a rookie has won nothing yet');
  // The Cup with the team he had in December, not the one he ended the season with.
  assert.deepEqual(
    who('Khris Middleton')
      .honors.filter((h: any) => h.k === 'CUP')
      .map((h: any) => [h.y, code[h.t]]),
    [[2025, 'MIL']],
  );

  // The Accolades tab.
  const extras = { saveId: 't', saveName: 't', saveStatus: 'Saved', onExit() {}, onSwitch() {}, onExport() {} },
    tab = (T: any, x: any, p: any, ptab: string) => {
      x.setState({ modal: true, pid: p.id, ptab, teamModal: null, listModal: null });
      return m
        .renderToString(m.createElement(T, { vm: m.buildView(x, { current: null }, extras) }))
        .replace(/<!--[\s\S]*?-->/g, '')
        .replace(/&#x27;/g, "'");
    },
    text = (html: string) => html.replace(/<[^>]*>/g, '|').replace(/\|+/g, '|'),
    his = text(tab(m.AccoladesTab, g, lebron, 'accolades'));
  for (const x of [
    '4× NBA Champion (2012, 2013, 2016, 2020)',
    '4× Most Valuable Player (2009, 2010, 2012, 2013)',
    'Rookie of the Year (2004)',
    '22× All-Star (2005–2026)',
    '4× Finals MVP (2012, 2013, 2016, 2020)',
    '3× All-Star Game MVP (2006, 2008, 2018)',
    '13× All-NBA First Team (2006, 2008–2018, 2020)',
    '5× All-Defensive First Team (2009–2013)',
    'Scoring leader (2008)',
    'Assists leader (2020)',
    'NBA Cup champion (2024)',
    'NBA 75th Anniversary Team (2022)',
    'Most Valuable Player voting: 14 finishes, best 2nd (',
    'Clutch Player of the Year voting: 2 finishes, best 7th (2024, 2025)',
    '6th in Most Improved Player voting (2005)',
    '|2005–06|CLE|2nd, 55.0% share, 16 first-place votes · 31.4 pts · 7.0 reb · 6.6 ast · PER 28.1|',
    '|2007–08|CLE|30.0 per game|',
    'Everything before 2026–27 is what he really won in the NBA.',
  ])
    assert.ok(his.includes(x), x + '\n' + his);
  assert.ok(!his.includes('All-League') && !his.includes('No accolades yet') && !his.includes('twelve per conference'));
  assert.ok(/\|2019–20\|LA\|Playoffs: 27\.6 pts · 10\.8 reb · 8\.8 ast in 21 games\|/.test(his), 'a title with his playoffs');
  const harden = text(tab(m.AccoladesTab, g, who('James Harden'), 'accolades'));
  assert.ok(harden.includes('|2020–21|HOU|BKN|'), 'both teams of a season he was traded in');
  assert.ok(text(tab(m.AccoladesTab, g, who('Nikola Topić'), 'accolades')).includes('|2024–25|OKC|didn’t play in the playoffs|'));
  const rookie = (Object.values(g.db.P) as any[]).find(p => p.rl && p.draft === 2026 && p.dr?.pick !== 1);
  assert.ok(text(tab(m.AccoladesTab, g, rookie, 'accolades')).includes('No accolades yet.'), rookie.name);

  // The Stats tab: the awards column as Basketball Reference writes it, rings, stars, and his scoring title in bold.
  const tags = (n: string, y: number, po = false) =>
    m
      .awardTags(g.db, s(), who(n), y, po)
      .map((a: any) => a.tag)
      .join(', ');
  assert.equal(tags('LeBron James', 2013), 'MVP-1, DPOY-2, AS, NBA1, DEF1');
  assert.equal(tags('LeBron James', 2013, true), 'FMVP');
  assert.equal(tags('LeBron James', 2004), 'MVP-9, ROY-1, ROOK1');
  assert.equal(tags('Shai Gilgeous-Alexander', 2026), 'MVP-1, CPOY-1, AS, NBA1');
  assert.equal(tags('AJ Dybantsa', 2027), '');
  const stats = tab(m.PlayerStatsTab, g, lebron, 'stats');
  for (const [y, city] of ['2011–12 Miami', '2012–13 Miami', '2015–16 Cleveland', '2019–20 Los Angeles'].map(x => x.split(/ (.*)/)))
    assert.ok(stats.includes('Won the ' + y + ' championship with the ' + city), 'a ring: ' + y + ', ' + city);
  assert.equal(stats.split('title="All-Star"').length - 1, 22);
  assert.match(stats, /font-weight:800[^>]*title="Led the league"[^>]*>30\.0</, 'points a game in 2007–08');
  assert.ok(stats.includes('Most Valuable Player: see his accolades'), 'an award from before the league opens his accolades');
  assert.ok(text(stats).includes('NBA1–3 All-NBA'));

  // Titles by team, and the Hall of Fame.
  const miami = m.SEAT_TID.MIA;
  assert.deepEqual(m.titleYears(s(), lebron, miami), [2012, 2013]);
  assert.deepEqual(m.titleYears(s(), lebron, m.SEAT_TID.BOS), []);
  const hall = m.hofScore(g, s(), lebron);
  assert.equal(m.honorsLine(g.db, hall.c), '4× MVP · 4× Finals MVP · 4× champion · 21× All-NBA · 6× All-Defensive · 1× ROY · 22× All-Star');
  const best = (Object.values(g.db.P) as any[]).filter(p => p.rl).sort((a, b) => m.hofScore(g, s(), b).score - m.hofScore(g, s(), a).score);
  assert.equal(best[0], lebron);
  assert.ok(best.slice(0, 6).some(p => p.name === 'Stephen Curry') && m.hofScore(g, s(), who('AJ Dybantsa')).score < 1);

  // Nobody made up is on the ballot or voted in; the league's own retired players are, honors and all.
  assert.deepEqual([m.retiredPlayers(g, s()), m.voteHof(g, s())], [[], []]);
  lebron.retired = { season: 2020 };
  assert.deepEqual(
    m.voteHof(g, s()).map((h: any) => [h.pid, h.honors]),
    [[lebron.id, m.honorsLine(g.db, hall.c)]],
  );
  delete lebron.retired;

  // The higher maximums: an All-NBA player of last season, not one who last made it in 2023.
  const can = (n: string) => m.honorsQualify(s(), who(n), g.Y);
  assert.ok(can('Tyrese Maxey') && can('Cade Cunningham') && can('Victor Wembanyama'), 'All-NBA last season');
  assert.ok(can('Tyrese Haliburton') && can('Jayson Tatum'), 'All-NBA in two of the last three');
  assert.ok(!can('Julius Randle') && !can('Domantas Sabonis') && !can('Andrew Nembhard'));
  const maxey = who('Tyrese Maxey');
  assert.match(m.maxFor(g, s(), maxey, g.tidOf(s().rosters, maxey.id), 'vetExt').tier, /supermax/);

  // The voters know who has won before (an award formula can ask).
  g.setState({
    easy: { lineup: true, cap: true, fa: true, draft: true, fire: true, scouting: true, injuries: true },
    ownerFiring: false,
    gmSetup: false,
  });
  for (let i = 0; i < 20 && s().day < 8; i++) {
    g.setState({ mailRead: s().mailSeq || 0, letterUnread: null, letterOpen: null, notices: [], dialog: null });
    await g.sim(8 - s().day);
  }
  assert.ok(s().day >= 8);
  const count = { shortName: 'MVP', name: 'Most Valuable Player', formula: 'numWon.MVP*100 + numWonConsecutive.MVP*10 + 1' };
  g.setState({ awardDefs: [count, { shortName: 'ALL', name: 'All-League', numTeams: 3, formula: 'pts' }] });
  const vote = m.computeAwards(g, s()),
    points = (n: string) => vote.list.MVP.find((e: any) => e.pid === who(n).id)?.score;
  assert.equal(points('LeBron James'), 401, 'four, the last one years ago');
  assert.equal(points('Shai Gilgeous-Alexander'), 221, 'two in a row');

  // What he wins in the league joins them, under the NBA's names.
  const shai = who('Shai Gilgeous-Alexander'),
    entry = (p: any) => ({ pid: p.id, tid: g.tidOf(s().rosters, p.id), line: 'his line', share: 0.9, first: 80 });
  g.setState({
    awards: {
      2027: {
        ...vote,
        list: { MVP: [entry(shai), entry(lebron)] },
        mvp: [entry(shai)],
        allLeague: [[shai.id]],
        teams: { ALL: [[shai.id], []] },
      },
    },
    allStars: { 2027: { East: { starters: [], reserves: [] }, West: { starters: [shai.id], reserves: [] } } },
  });
  const now = text(tab(m.AccoladesTab, g, shai, 'accolades'));
  for (const x of ['3× Most Valuable Player (2025–2027)', '5× All-NBA First Team (2023–2027)', '5× All-Star (2023–2027)'])
    assert.ok(now.includes(x), x + '\n' + now);
  assert.ok(now.includes('twelve per conference') && !now.includes('at least 58 games'), 'how the league picks its own All-Stars');
  assert.equal(tags('Shai Gilgeous-Alexander', 2027), 'MVP-1, AS, NBA1');
  assert.ok(text(tab(m.AccoladesTab, g, lebron, 'accolades')).includes('Most Valuable Player voting: 15 finishes, best 2nd ('));
  assert.equal(m.hofScore(g, s(), shai).c.A.MVP, 3);
  assert.equal(m.seasonRecap(g, 2027).teams?.[0]?.title ?? 'All-NBA', 'All-NBA');

  // A saved league keeps them; one from before they were in the game gets them once, whatever has happened since.
  const load = (x: any) => m.Game.load(JSON.parse(JSON.stringify(x.toSave()))),
    kept = load(g);
  assert.deepEqual(who('LeBron James', kept).honors, lebron.honors);
  assert.equal(syncHonors(kept.db, R), false, 'nothing to do');
  (Object.values(kept.db.P) as any[]).forEach(p => delete p.honors);
  assert.equal(syncHonors(kept.db, R), true);
  for (const p of Object.values(g.db.P) as any[]) assert.deepEqual(kept.db.P[p.id].honors, p.honors, p.name);

  // Generated players have none, and their league says All-League.
  const x = m.Game.create(4, [0]),
    p = x.db.P[x.state.rosters[0][0]];
  assert.ok((Object.values(x.db.P) as any[]).every(q => !q.honors));
  assert.equal(syncHonors(x.db, R), false);
  assert.ok(
    m.retiredPlayers(x, x.state).some((q: any) => q.legacy),
    'their Hall of Fame starts with legends from before the league',
  );
  x.setState({ awards: { 2027: { season: 2027, defs: vote.defs, list: {}, teams: { ALL: [[p.id], []] }, allLeague: [[p.id]] } } });
  const plain = text(tab(m.AccoladesTab, x, p, 'accolades'));
  assert.ok(plain.includes('All-League First Team (2027)') && !plain.includes('NBA'), plain);
  console.log('PASS: real players start with their real honors, and everything that counts honors counts them');
} finally {
  await rm(dir, { recursive: true, force: true });
}
