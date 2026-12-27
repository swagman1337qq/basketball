// `npm test` (2026-11-08): every fast check, four at a time, in about two and a half minutes: the unit tests and each
// regression script. Exits 1 if any fails. `npm run test:quick` (--quick, 2026-12-05) skips the slowest scripts (SLOW,
// 12 seconds or more each) for a check in about a minute while you work; run the full `npm test` before every push.
// The slow guards stay separate: `npm run test:league` (3 seasons with offseasons, about 3 minutes) and
// `npm run test:ratings` (100,000 games, about 8 minutes).
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const SCRIPTS = [
  'illustratedPortraits',
  'fullPortraits',
  'teamIdentities',
  'expansionLogos',
  'unit',
  'responsiveness',
  'simulationYield',
  'gamePool',
  'gamePoolRules',
  'dashboardMail',
  'mailTeamLinks',
  'rosterControl',
  'gameReplay',
  'offensiveWorkload',
  'defensiveWorkload',
  'watchedGame',
  'playinWatch',
  'playerPersistence',
  'playerSaveWorker',
  'profileStatsWorker',
  'profileHistoryCache',
  'saveSummaries',
  'lazyBoxArchive',
  'viewVisibility',
  'seasonRecapDraft',
  'draftStats',
  'staffContracts',
  'coachCarousel',
  'staffInterviews',
  'analytics',
  'analystEditing',
  'advisers',
  'keepSmall',
  'workouts',
  'summerLeague',
  'summerLeagueView',
  'injuryReturn',
  'retirement',
  'overseas',
  'coachWay',
  'coachYearRecord',
  'coachExperience',
  'midSeason',
  'prospectPathways',
  'ratingCeilings',
  'lowRatingCeilings',
  'upperTail',
  'boxScoreDetails',
  'teamSeasonStats',
  'rosterSeasonStats',
  'tradeExclusions',
  'tradePrices',
  'tradeMatch',
  'tradeStatus',
  'tradeWait',
  'twoWayTrades',
  'contractCalendar',
  'extensionLimits',
  'draftRecords',
  'ovrMigration',
  'aiRosterUpgrade',
  'octoberCuts',
  'rotationEfficiency',
  'rotationPlan',
  'positions',
  'pickAndRoll',
  'howWePlay',
  'endgame',
  'playByPlay',
  'foulHabits',
  'standings',
  'openingMood',
  'efficiencyBalance',
  'starTradeSearch',
  'calendar',
  'schedule',
  'floorSigning',
  'holdouts',
  'aging',
  'starShares',
  'sameTeam',
  'playerValue',
  'amateurAge',
  'possessionEvents',
  'shotContext',
  'scorerHeadroom',
  'reboundResponse',
  'finishingKernel',
  'dunkHeadroom',
  'finishingPreferences',
  'finishingIntegration',
  'historicalClass',
  'realRoster',
  'realEvents',
  'realPicks',
  'realTrades',
  'realStaff',
  'realHonors',
  'playerLevels',
  'playerEdits',
  'realDraft',
  'shotSense',
  'shotStyle',
  'playStyle',
  'analyticsReports',
  'analyticsProspects',
  'collegeEdit',
  'hardCapTrade',
  'hardCapRoster',
  'rookieEligibility',
  'awardVotes',
  'capRules',
  'staffSearch',
  'shopSweeteners',
  'rimFocus',
  'rimAttention',
  'rimShooting',
  'dunkBody',
  'playerCardRefinement',
  'cardCatalog',
  'kawhiCard',
  'wigginsCard',
  'draftScouting',
  'ownerFavorite',
  'mailStops',
  'gmMoves',
  'jobChange',
  'preFAAcceptAll',
  'longSaves',
  'playoffConditions',
];
const SLOW = new Set([
  'wigginsCard',
  'foulHabits',
  'playStyle',
  'rimShooting',
  'shotStyle',
  'gamePoolRules',
  'realDraft',
  'overseas',
  'simulationYield',
  'profileHistoryCache',
  'playerPersistence',
  'hardCapRoster',
  'ratingCeilings',
  'gamePool',
  'shopSweeteners',
  'starTradeSearch',
  'fullPortraits',
  'watchedGame',
  'staffContracts',
  'analyticsReports',
]);
const quick = process.argv.includes('--quick');
const run = (name: string) =>
  new Promise<{ name: string; ok: boolean; s: number; tail: string }>(done => {
    const t0 = Date.now(),
      c = spawn(process.execPath, [...process.execArgv, join(here, name + '.mts')], { stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    c.stdout.on('data', d => (out += d));
    c.stderr.on('data', d => (out += d));
    c.on('exit', code =>
      done({ name, ok: code === 0, s: (Date.now() - t0) / 1000, tail: out.trim().split('\n').slice(-20).join('\n    ') }),
    );
  });
const t0 = Date.now(),
  results: Awaited<ReturnType<typeof run>>[] = [],
  queue = SCRIPTS.filter(n => !quick || !SLOW.has(n));
await Promise.all(
  Array.from({ length: 4 }, async () => {
    while (queue.length) {
      const r = await run(queue.shift()!);
      results.push(r);
      console.log((r.ok ? 'ok   ' : 'FAIL ') + r.name.padEnd(22) + r.s.toFixed(0).padStart(4) + 's' + (r.ok ? '' : '\n    ' + r.tail));
    }
  }),
);
const bad = results.filter(r => !r.ok);
console.log(
  (bad.length ? 'FAIL: ' + bad.map(r => r.name).join(', ') : 'PASS: all ' + results.length + (quick ? ' quick' : '') + ' checks') +
    ' in ' +
    ((Date.now() - t0) / 1000).toFixed(0) +
    's',
);
process.exit(bad.length ? 1 : 0);
