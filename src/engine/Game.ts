import { runCooperatively, yieldToBrowser } from './cooperative';
import { gamePool, type GamePool, type Played } from './gamePool';
import { protectedOfferNotice } from './tradeStatus';
import { naturalDunkShare, withBody } from './finishing';
import { repairSchools } from './amateurStats';
import { keepFreeAgent, retirementChance, retirementProduction } from './retirement';
import { archiveDashboardMail } from './dashboardMail';
import { collegeRouteChance, youthBackground } from './prospectPathways';
import { TRAINABLE, MENTAL, ratingLimit, growIntangible, breakthroughEligible } from './ratingCeilings';
import { askOffers, tradeBlocked } from './tradeOffers';
import { excludesTrade } from './tradeExclusions';
// The league: world generation, the season engine, and a tiny observable store.
// Rules follow HANDOFF.md and the Claude Design prototype; the UI reads a view
// model built from this state (see ui/viewModel.ts).
import { darkoUpdate, hollingerU, PER_TEAM_FIELDS } from './advanced';
import { PRESET_CARDS, refitCarrierFouls, retuneCarriers, upgradePresetCard } from './playerCard';
import { allStarDay, runAllStar } from './allStar';
import { placeNamedOwners, stampOwnerBgs } from './owners';
import {
  gmAfterYou,
  gmName,
  gmSays,
  gmTalks,
  gmWords,
  ownerSays,
  ownerTag,
  ownerWords,
  realOffices,
  realOwner,
  seatRealStaff,
} from './realStaff';
import { expansionNotice, openRealEvents, realEventsTick, realExpansion } from './realEvents';
import { pickKey, poolOf, seatPools, shareText } from './pickPools';
import { lostPick, pickList, protLabel, settlePickRules } from './pickRules';
import { newPicks, realPools } from './realPicks';
import { LOUD_COLORS, LOUD_V2, LOUD_V4, LOUD_V6, LOUD_V7, PALETTE_V } from '../data/palette';
import { realign } from '../data/geo';
import { CLASSIC_COLORS } from '../data/franchises';
import { applyCoachPlans, coachFocus } from './coaches';
import { createElement } from 'react';
import { migrateTactics, TAC_DEFAULT, tacticFit, repAffinity, tacticReps, tacticUnlocks } from './tactics';
import { coachBase, coachQuality, TAC_KEYS, withWay, type TacKey } from './coach';
import { coachPipeline, headCoachOf, syncHeadCoaches } from './coachCareer';
import { midSeasonFirings } from './carousel';
import { anContractsEnd, anDraftBoard, anExpiring, anMonth, anOpening, anYear, ensureAnalytics } from './analytics';
import {
  coachingOf,
  coachWay,
  devSlip,
  ensureStaff,
  hasStaff,
  notify,
  staffContractsEnd,
  staffExpiring,
  staffFx,
  staffMonth,
  staffRev,
  staffYear,
  type Way,
} from './staff';
import {
  americanFirst,
  applyNativeMix,
  deepenLook,
  MIXED_NATIVE_SHARE,
  NATIVE_MIX,
  nameFromGroup,
  pickGroup,
  randomName,
  scriptOk,
  TRIBE_CITIES,
  TRIBE_TOWNS,
  TWO_TRIBES_SHARE,
} from '../data/heritage';
import { voteHof } from './hof';
import { autoTen, effTend, ensureTen, initTendencies, optionRanks, quirkOf, tenTargets } from './tendencies';
import {
  decisionOverall,
  blendHeight,
  inchesOf,
  liftRebounding,
  deriveDefense,
  deriveDefenseKeepOvr,
  OVR_ADJ_V1,
  OVR_ADJ_V2,
  OVR_ADJ_V3,
  OVR_ADJ_V4,
  OVR_ADJ_V5,
  OVR_ADJ_V6,
  OVR_ADJ_V7,
  FEEL_W_V5,
  FEEL_W_V6,
  OVR_W,
  OVR_W_V5,
  OVR_W_V6,
  OVR_W_V1,
  OVR_W_V2,
  OVR_W_V3,
  OVR_W_V4,
  ovrExact,
  ovrExactV7,
  ownShare,
  ovrWeights,
  ovrWeightsV8,
  sameOvrWeights,
  overallWith,
  asListed,
  gapsOf,
  homeGrp,
  outOfPosition,
  POS_GROUP,
  recommendPos,
  setHgtKeepOvr,
  setRating,
  shiftOvr,
  ratingGrowthGain,
  syncOvr,
  teamRating,
  wngBonus,
  WNG_W_V1,
  wngRating,
} from './ratings';
import { ensureIntg, gemTick, rollGem } from './intangibles';
import { runBriefs } from './scoutBrief';
import { mulberry32 as seeded } from './rng';
import { mediaPreds } from './media';
import { RNAME, snapEnd, snapOpening } from './progress';
import {
  capState,
  checkTrade,
  deadSchedule,
  inSeasonPhase,
  nums,
  rulesOf,
  extensionFirst,
  contractSeason,
  yosForSeason,
  numsForSeason,
  rosterMax,
  rosterMin,
  seasonMax,
  setCap,
  stdIds,
  teamSalary,
  TWO_WAY_MAX,
  twoWayIds,
  yosOf,
  DAY,
} from './cba';
import {
  agentCallNotice,
  askOf,
  settleAbroad,
  acceptQualifyingOffers,
  aiFreeAgencyDay,
  lastCall,
  clubLogs,
  floorSigning,
  fillRoster,
  openFreeAgency,
  seasonTick,
  signDraftClass,
  signDraftee,
  tradeCap,
  trimRoster,
  repairAITwoWays,
  userRelease,
  userSign,
  aiExtensions,
} from './cbaFlow';
import { hardshipSlots } from './cba';
import { acceptance, aiTerms, applySigning, buyoutBlocked, validateSigning, waivePlayer } from './contracts';
import { capGrowthFor, fmtMoney } from './capModel';
import { assignNumbers, numsWith, retiredNums } from './jerseys';
import { gLeagueTick, placeInGLeague } from './gleague';
import { compactRatingHistory, dropOldSplits, removeUnplayed, repairGoneCoaches, shrinkGone, slimRetired, trimLeagueLog } from './prune';
import { decodeDb, decodeState, encodeDb, encodeState } from './saveCodec';
import { ccpNewSeason, ccpPlay, ccpPlaySteps, ccpRefreshClubs, ccpTopUp, dnOf } from './ccp';
import { bestTactics, easyCuts, easyFreeAgency, easyLineups, easyMatch } from './easy';
import { FRANCHISES, marketOf } from '../data/franchises';
import { yearEndLetter } from './ownerLetter';
import { answerOffer } from './gmCareer';
import { applyTranslation, ensureTranslation, translationLine } from './translation';
import { applyChange, bodyAhead, coachAging, coachMult, develop, skillChange, SKILLS, skillWeights, workEthicOf } from './development';
import {
  capToT,
  ceilMax,
  fitCeilToT,
  floorCeil,
  compressT,
  squeezeTop,
  unsqueezeTop,
  compressTruePot,
  fullCeil,
  initCeil,
  moveTruePot,
  trueT,
  paceOf,
  planRate,
  planStatus,
  potView,
  refreshPot,
  rollPerr,
  scoutSd,
  sharpen,
  softTop,
  teamRead,
  TYPICAL,
} from './potential';
import { runCombine, woPot, worked } from './workouts';
import { slAdvance, slEnd } from './summerLeague';
import { rampCap, rampRisk, rampTick, startRamp } from './injuryReturn';
import { envOf, envWhy, roleLead, ROLE_NOUN, roleReps, teamBudget } from './environment';
import { devMinutes, draftValue, pickCut, roleTrust, rosterValue, rotationValue } from './rosterAI';
import { rotationPlan, type RotMan } from './rotation';
import { scoringProfile } from './scoringProfile';
import {
  aiTradeIdea,
  contractK,
  floorTradeIdea,
  contractValue,
  offerToUser,
  pickHorizon,
  pickWorth,
  pickSlots,
  swapWorth,
  teamGain,
} from './tradeLogic';
import { BROTHER_RATE, legacyCareer, maybeBrother, maybeSon, familyTag } from './family';
import { regionOfCountry } from '../data/world';
import { roleRamp } from '../data/world';
import {
  clubs,
  COLLEGES,
  countries,
  pickCollege,
  pickSmallCollege,
  cyr,
  EXPANSION,
  namePools,
  natDefault,
  nativeMaps,
  OWNER_ARCHETYPES,
  OWNER_SURNAMES,
  OLD_NICKNAMES,
  RATING_KEYS,
  regions,
  roleDefs,
  TEAM_STYLE,
  TEAMS,
  defaultTeamSpecs,
  type TeamSpec,
  teamStyle,
} from '../data/world';
import { faceSvg, makeFace } from './faces';
import { hopelessPicks, hopelessReport, hopelessTid, makeHopeless } from './startRoster';
import { applyOpeningInjuries, realCaps, realContracts, retieTwoWays, seatReal, type Club, type RealRoster } from './realRoster';
import { seatProspects } from './realDraft';
import { collegeHeadshot, officialHeadshot, realPortrait } from './PlainPortrait';
import { realTeamSpecs } from '../data/realTeams';
import { mulberry32, nextRandom } from './rng';
import { drawLottery, expectedByRank, expectedPick, firstRoundOrder, lotteryField, lotteryOdds } from './lottery';
import { finalsHome, standings, worstFirst } from './standings';
import { awardDefs, computeAwards, seriesMvp } from './awards';
import { INJ_DTD, INJ_MAJOR, INJ_SHORT, INJ_WEEKS, rollInjury } from '../data/injuries';
import { OLD_AWARD_FORMULAS, DEFAULT_AWARDS } from '../data/awardDefs';
import { computeNorms } from './norms';
import { addNotice, contractLine, preFAPending, startPreFA } from './preFA';
import { enterSpectator, manageTeam, spectate, type SpecGoal } from './spectator';
import { ensureDeals, dealsYearTurn } from './mediaDeals';
import {
  applyAutoBudget,
  ticketBaseOf,
  inboxTick,
  newGms,
  offseasonMandates,
  openingNightFireSales,
  ownerFavorite,
  teamSales,
} from './frontOffice';
import { adjustGames, confidenceTick, leagueStr, scoutTick } from './overseas';
import { lockerRoom, mentorTick } from './lockerRoom';
import { addTx, dateOf as txDate, pickUsed, recordTrade } from './txlog';
import { aiStarRequests, losingYears, requestFactors, tradeRequestTick } from './tradeRequests';
import { BASE, blankLine, GameSim, zoneSkill, type FourFactors, type GameResult, type ShotEvent, type SimTeam } from './sim';
import { agingEdge } from './agingOutlook';

const OVERSEAS_MAX = 45; // players abroad the league keeps track of: every summer the best ones stay on the list
// 2026–27 cap figures ($M). They rise 2% when the league expands, so they live on the save.
export const CAPS0 = { CAP: 165.0, MINP: 148.5, TAX: 201.0, AP1: 209.0, AP2: 221.7, VMIN: 3.87, MLE: 15.0, MAXC: 57.7 };
// What a player of a given overall is worth per year at the 2026-27 scale ($M, before the league's
// salary scale and cap growth). Bench players sit at the minimum; the money goes to starters and stars:
// 46 → 1.5 · 48 → 2.0 · 50 → 3.4 · 52 → 5.8 · 55 → 11.2 · 58 → 18.8 · 60 → 25 · 63 → 36 · 65 → 45.
// Draft picks in trades: a team's worth multiplier [receiving, giving] by strategy. A rebuilding team
// prizes picks and a contender less, but a contender still won't give one away for under ~90% of
// what it fetches around the league, and a rebuilding team won't pay more than ~115% for one.
const PICK_M: Record<string, [number, number]> = { rebuild: [1.38, 1.6], middle: [1.05, 1.45], contend: [0.7, 1.08] };
export const valueCurve = (ovr: number) => 1.5 + 0.12 * Math.pow(Math.max(0, ovr - 46), 2);
// Salaries are priced by league rank (Game.priceOvr): a player is paid like the player at the same percentile
// of the league's first season, so pay stays the same share of the cap when the league's talent drifts.
// PRICE_PC: the percentiles kept (finer at the top, where pay is steep); PRICE_Q0: a typical first season's
// overalls at those percentiles (rostered players, six new leagues), for leagues made before 2026-10-17.
export const PRICE_PC = [
  0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 88, 90, 92, 94, 95, 96, 97, 98, 99, 99.5, 100,
];
export const PRICE_Q0 = [
  22.3, 30.9, 33.5, 35.7, 37.4, 39.2, 41, 42.7, 44.1, 45.4, 46.8, 48.5, 50.1, 51.8, 53.4, 55.1, 57, 59.2, 60.8, 62, 63.4, 65.5, 67.1, 68.4,
  70.2, 73, 76.4, 78.4, 82,
];
export const priceQuantiles = (v: number[]) => {
  const a = v.slice().sort((x, y) => x - y);
  if (!a.length) return PRICE_Q0.slice();
  return PRICE_PC.map(pc => {
    const x = (pc / 100) * (a.length - 1),
      lo = Math.floor(x),
      hi = Math.min(a.length - 1, lo + 1);
    return +(a[lo] + (a[hi] - a[lo]) * (x - lo)).toFixed(2);
  });
};

const POS = [
  ['PG', 'G'],
  ['SG', 'G'],
  ['G', 'G'],
  ['SF', 'W'],
  ['GF', 'W'],
  ['F', 'W'],
  ['PF', 'B'],
  ['FC', 'B'],
  ['C', 'B'],
];
const BIAS = {
  G: { spd: 8, acc: 9, drb: 10, pss: 10, tp: 8, lay: 4, hgt: -14, ins: -10, reb: -10, box: -12, stre: -6 },
  W: { tp: 5, fg: 4, spd: 3, acc: 3, jmp: 4, diq: 3, lay: 2 },
  B: { hgt: 14, ins: 12, reb: 12, box: 12, stre: 10, dnk: 6, drb: -12, pss: -8, tp: -12, spd: -6, acc: -9 },
};
const DIAS = ['BR', 'NG', 'SN', 'CM', 'CD', 'DO', 'GR', 'IT', 'PH', 'ML', 'JP', 'HR', 'RS', 'BS'];

// What decides where a pick would land today (seatPools).
const SEAT_KEYS = new Set(['teams', 'phase', 'picks', 'playin', 'seeds', 'season', 'assets', 'pools', 'simming']);
// Browsing does not change league data. It is saved with the next real change or explicit flush.
const NAVIGATION_KEYS = new Set([
  'screen',
  'mailKind',
  'modal',
  'pid',
  'ptab',
  'ptabHist',
  'pageStack',
  'teamModal',
  'listModal',
  'boxId',
  'q',
  'rosterAt',
  'rosterView',
  'showJson',
]);
// These patches affect presentation/proposed trades, not recorded statistics.
// Everything else invalidates conservatively, including games, edits and completed trades.
const STATS_VIEW_KEYS = new Set([
  ...NAVIGATION_KEYS,
  'tradeStatusRevision',
  'rejectTradeOffers',
  'tMine',
  'tTheirs',
  'tkMine',
  'tkTheirs',
  'tTid',
  'tMsg',
  'tAdvice',
  'tExcludeP',
  'tExcludeK',
  'tProt',
  'offers',
  'sort',
  'adv',
]);
// What only changes what you're looking at (the page, a profile, a tab, a sort): applied at once even while a simulated
// day is being played (setState). Everything else waits for the day to finish. Trade selections aren't here: a day's
// result rewrites them.
const LIVE_VIEW_KEYS = new Set([
  ...NAVIGATION_KEYS,
  'boxTeam',
  'rosterSub',
  'baseY',
  'navTick',
  'awardsYear',
  'standMode',
  'standSeg',
  'stand',
  'navCollapsed',
  'navArrange',
  'adv',
  'sort',
  'anPid',
  'anTab',
  'coachPid',
  'coachTab',
  'dialog',
  'tour',
  'tourMode',
]);
// UI-only keys that should not survive a reload.
const SHORT_DATE = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }),
  MONTH_YR = new Intl.DateTimeFormat('en-US', { month: 'short', year: '2-digit' });
// A date as a day number (days since 1970), the same in every time zone (Game.calNow, fmtDay).
const dayNum = (d: Date) => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
const TRANSIENT = {
  navArrange: false,
  tour: null,
  tourMode: null,
  modal: false,
  dialog: null,
  teamModal: null,
  listModal: null,
  q: '',
  dragId: null,
  overId: null,
  showJson: false,
  tMsg: null,
  extMsg: null,
  rosterAt: null,
  rosterView: null,
};

// A sim day's requests to its driver when its games are played in the background (simDaySteps `pooled`).
export type DayStep = { games: ({ home: SimTeam; away: SimTeam } | null)[] } | { await: number };

export interface SaveData {
  db: any;
  state: any;
}

// What the drift correction (Game.leagueDrift) steers a settled league toward (2026-11-01): a little under the NBA
// baselines (BASE pace 99.4, threes 43% of shots), which left long leagues at 117–118 points and 39 threes a game;
// these settle near 117 and 38.
const DRIFT_PACE = 98.6,
  DRIFT_3 = 0.42;
const DRIFT_SHARE = (z: string) => {
  const b = BASE.zone as any,
    three = b.c3.share + b.atb.share;
  return z === 'c3' || z === 'atb' ? b[z].share * (DRIFT_3 / three) : b[z].share * ((1 - DRIFT_3) / (1 - three));
};

export class Game {
  db: any;
  state: any;
  version = 0;
  private listeners = new Set<() => void>();
  private faceCache: Record<number, any> = {};

  // A new league. `tids` are the franchises the user will run (1 to all of them);
  // the first is the one on screen.
  static create(
    seed = 2027,
    tids: number | number[] = 0,
    opts: { worst?: boolean; hopeless?: boolean; spectate?: boolean; teams?: TeamSpec[]; real?: RealRoster } = {},
  ) {
    const g = new Game();
    g.makeDB(seed, opts.teams, opts.real);
    if (opts.worst) g.swapToWorst(Array.isArray(tids) ? tids : [tids]);
    else if (opts.hopeless) makeHopeless(g, Array.isArray(tids) ? tids : [tids]); // startRoster.ts
    if (opts.real) retieTwoWays(g);
    g.state = g.initState(Array.isArray(tids) ? tids : [tids]);
    if (opts.real) realCaps(g, opts.real.caps); // each team's dead money, exceptions and hard cap on opening night
    g.state.teams = stampOwnerBgs(g.state.teams);
    g.db.ownerBgV = 1;
    ensureDeals(g, g.state.teams);
    g.db.laTvV = 1; // every club's local TV deal and lead sponsor (mediaDeals.ts) // every owner's background (owners.ts)
    g.db.bodyV = 1; // its prospects were made with a body ahead of their game already (development.ts)
    {
      const q = priceQuantiles((Object.values(g.state.rosters).flat() as number[]).map(id => ovrExact(g.db.P[id])));
      g.db.priceQ = q;
      g.db.priceQ0 = q.map(unsqueezeTop);
    } // salaries keep this season's pay scale by rank (priceOvr), read on the unsqueezed scale the pay curve was made for (potential.ts squeezeTop)
    g.db.potV = 1; // its ceilings already compressed (potential.ts compressT)
    g.db.slV = 1; // Summer League keeps no stats on profiles (summerLeague.ts)
    g.db.coachFixV = 1; // nothing to repair in a new league (prune.ts repairGoneCoaches)
    g.db.favV = 1; // the owner's favorite counts benched games, not days (Game.ts simDaySteps)
    settleAbroad(g, g.state.overseas || [], false);
    g.db.osV = 1; // players abroad: their price (cbaFlow.ts); their NBA years and draft were set with the world
    g.db.payOpen = +(
      g.state.teams.reduce((a: number, t: any) => a + teamSalary(g, g.state, t.tid), 0) /
      g.state.teams.length /
      g.CAP
    ).toFixed(4);
    g.db.mkt = 1; // opening-night payroll ÷ cap, for the first summer's market step
    g.db.prosV = 1; // and at a draft-night level that follows their true potential (Game.draftLevel)
    g.db.dlV = 1; // (from the stored, compressed true potential: Game.draftNightLevel)
    g.db.ceilV = 1;
    g.db.topV = 1;
    g.db.r99V = 1;
    g.db.tV = 1; // and every player with his own ceilings (potential.ts), 99s already rare
    g.db.ratingCeilV = 1; // all 21 trainable ratings have fixed personal limits
    g.db.hgtV = 1; // and height ratings that follow listed height (ratings.ts blendHeight)
    g.db.finishV = 2;
    g.db.cardV = 8; // and nobody yet carrying a ready-made card's earlier build (playerCard.ts retuneCarriers)
    g.state = { ...g.state, assets: g.ensureAssets(g.state) }; // picks through the trading horizon (tradeLogic.ts)
    g.state.assets = seatPools(g, g.state);
    if (opts.hopeless) {
      const T = Array.isArray(tids) ? tids : [tids];
      hopelessPicks(g, g.state, T);
      g.state.notices = addNotice(g.state, {
        tone: 'info',
        title: 'What you inherited: the most hopeless situation in the league',
        lines: hopelessReport(g, g.state, T[0]),
      });
    }
    {
      const rk = optionRanks(g.db.P, g.state.rosters),
        md = g.strategies(g.state.teams, g.state, true);
      Object.keys(g.state.rosters).forEach(k =>
        g.state.rosters[k].forEach((id: number) => {
          if (rk.has(id)) initTendencies(g.db.P[id], { rank: rk.get(id), mode: md[k], roles: g.rolesOf(g.db.P[id]) });
        }),
      );
    } // playing styles that fit each player's role on his team (tendencies.ts)
    g.db.usgV = 1;
    g.db.ten3 = 1; // shot volume follows the offensive game and role; tendencies are the NBA's shot categories (tendencies.ts)
    g.refreshNorms(g.state);
    g.db.rimV = 2;
    g.db.ftV = 4;
    g.state.intel = scoutTick(g, g.state, g.state.overseas);
    placeInGLeague(g, g.state, g.state.fa, g.rng(seed + 77)); // unsigned players start the season in the CCP
    ccpNewSeason(g, g.state);
    ccpTopUp(g, g.state, g.state.fa); // the CCP (development league) season
    for (const id of g.state.fa) g.db.P[id].ask = g.db.P[id].ask0 = askOf(g, g.db.P[id]);
    assignNumbers(g.db.P, g.state.rosters, undefined, retiredNums(g.state.teams));
    g._rosterRef = g.state.rosters;
    snapOpening(g, g.state); // opening-night ratings, for year-over-year progress
    g.rollDevYear(g.state);
    if (opts.spectate) g.enterSpectator(); // spectator.ts: no team, the AI runs all of them
    if (opts.real?.staff) seatRealStaff(g, opts.real.staff); // the real coaches (realStaff.ts)
    ensureStaff(g); // coaches: a pool, and a staff for each of your teams (staff.ts)
    syncHeadCoaches(g, g.state); // and a head coach for every AI team (coachCareer.ts)
    ensureAnalytics(g); // an analytics department for each of your teams (analytics.ts)
    if (opts.real?.openingInjuries) applyOpeningInjuries(g, opts.real.openingInjuries);
    if (opts.real) openRealEvents(g); // what the league did over the summer (realEvents.ts)
    g.mailNotices();
    return g;
  }

  // Contract details for the starting league: type, 5% raises, rookie-scale slots and
  // options, service-based minimums, a few player/team options, trade kickers and no-trade
  // clauses (only for 8+ year veterans with 4+ years on their team, as the CBA requires).
  initContracts(rosters, rnd) {
    const P = this.db.P,
      N = nums(this);
    Object.keys(rosters).forEach(k =>
      rosters[k].forEach(id => {
        const p = P[id],
          yos = yosOf(this, p),
          minS = N.min(yos);
        if (p.rl) return; // his real contract (realRoster.ts)
        p.raise = 0.05;
        if (p.amt < minS) p.amt = minS;
        if (p.yrsWith >= yos) p.draftTid = +k;
        if (p.rookie && p.dr) {
          p.ctype = 'rookie';
          p.rookieScale = { pick: p.dr.pick, tid: +k };
          p.draftTid = +k;
          const y3 = p.draft + 3,
            y4 = p.draft + 4;
          p.opt = y3 > 2027 ? { kind: 'team', season: y3 } : y4 > 2027 ? { kind: 'team', season: y4 } : undefined;
        } else {
          p.amt = +Math.min(N.max(yos), Math.max(minS, p.amt)).toFixed(2);
          p.ctype = p.amt <= minS * 1.05 ? 'min' : p.amt >= N.max(yos) - 0.05 ? 'max' : 'standard';
        }
        p.contractMeta = { season: 2027, service: yos, cap: N.CAP, max: N.max(yos), maxAtSigning: p.ctype === 'max', source: 'initial' };
        if (!p.opt && p.ctype !== 'rookie' && p.exp > 2027 && rnd() < 0.2)
          p.opt = { kind: rnd() < 0.75 ? 'player' : 'team', season: p.exp };
        if (p.amt >= N.CAP * 0.15 && rnd() < 0.12) p.kicker = 0.15;
        if (yos >= 8 && p.yrsWith >= 4 && p.ovr >= 64 && rnd() < 0.5) p.ntc = true;
      }),
    );
    [...(this.db.fa || []), ...(this.db.os || [])].forEach(id => {
      const p = P[id];
      p.raise = 0.05;
      p.ctype = 'standard';
    });
  }
  // Start-screen option: the teams you picked take the league's worst rosters (the first
  // pick gets the very worst), swapping with whoever had them: the weakest on the floor today,
  // without a stash of prospects (the weakest roster is usually a rebuilder's, full of raw kids
  // with real ceilings). Its young players with real upside go to other teams, one for one, for
  // veterans about as good today with little upside left; one modest prospect may stay.
  swapToWorst(tids: number[]) {
    const d = this.db,
      P = d.P,
      done: number[] = [];
    tids.forEach(mine => {
      const worst = d.teams
        .map(t => t.tid)
        .filter(t => !done.includes(t))
        .sort((a, b) => teamRating(P, d.rosters[a]) - teamRating(P, d.rosters[b]))[0];
      if (worst != null && worst !== mine) {
        [d.rosters[mine], d.rosters[worst]] = [d.rosters[worst], d.rosters[mine]];
        const a = d.teams[mine],
          b = d.teams[worst];
        [a.str, b.str] = [b.str, a.str];
      }
      done.push(mine);
      this.thinProspects(mine, [...new Set([...tids, ...done])]);
    });
    // The first pick still gets the very worst of them.
    const built = tids.map(t => ({ ids: d.rosters[t], str: d.teams[t].str })).sort((a, b) => teamRating(P, a.ids) - teamRating(P, b.ids));
    tids.forEach((t, i) => {
      d.rosters[t] = built[i].ids;
      d.teams[t].str = built[i].str;
    });
  }
  private thinProspects(mine: number, keepOut: number[]) {
    const d = this.db,
      P = d.P,
      tp = (p: any) => p.tpot ?? p.pot,
      tr = (t: number) => teamRating(P, d.rosters[t]);
    const others = () => d.teams.map(t => t.tid).filter(t => !keepOut.includes(t));
    const put = (t: number | 'fa', out: number, inn: number) => {
      const L = t === 'fa' ? d.fa : d.rosters[t];
      L[L.indexOf(out)] = inn;
    };
    const trade = (p: any, q: any, t: number | 'fa') => {
      put(mine, p.id, q.id);
      put(t, q.id, p.id);
      p.yrsWith = 0;
      q.yrsWith = 0;
    };
    const vet = (q: any) => q.age >= 24 && tp(q) - q.ovr <= 3 && !q.ntc && !q.rookie,
      grp = (q: any, p: any) => (q.grp === p.grp ? 0 : 1); // a veteran with little upside left; same position group first
    const young = d.rosters[mine]
      .map(id => P[id])
      .filter(p => p.age <= 23 && tp(p) >= 56)
      .sort((a, b) => tp(a) - tp(b));
    const stay = young.length && tp(young[0]) < 64 ? young[0].id : null;
    young
      .filter(p => p.id !== stay)
      .forEach(p => {
        const deep =
          d.rosters[mine]
            .map(id => P[id].ovr)
            .sort((a, b) => b - a)
            .indexOf(p.ovr) >= 10; // past the top ten: barely counts in the team rating
        const pool = (cap: number) =>
          [
            ...others().flatMap(t => d.rosters[t].map(id => ({ q: P[id], t: t as number | 'fa' }))),
            ...d.fa.map(id => ({ q: P[id], t: 'fa' as number | 'fa' })),
          ]
            .filter(({ q }) => q && q.r && vet(q) && q.ovr <= p.ovr + cap && q.ovr >= p.ovr - 8)
            .sort(
              (a, b) =>
                grp(a.q, p) - grp(b.q, p) ||
                (a.t === 'fa' ? 1 : 0) - (b.t === 'fa' ? 1 : 0) ||
                Math.abs(p.ovr - a.q.ovr) + Math.abs(a.q.amt - p.amt) * 0.6 - (Math.abs(p.ovr - b.q.ovr) + Math.abs(b.q.amt - p.amt) * 0.6),
            ); // closest in level and salary (payrolls hold)
        const m = pool(0)[0] || (deep ? pool(6)[0] : null);
        if (m) trade(p, m.q, m.t);
      });
    // Still the weakest roster: if not, his best player goes for a slightly weaker veteran from the
    // weakest of the rest, until it is.
    for (let i = 0; i < 6; i++) {
      const rest = others(),
        low = rest.sort((a, b) => tr(a) - tr(b))[0];
      if (low == null || tr(mine) <= tr(low)) break;
      const best = d.rosters[mine].map(id => P[id]).sort((a, b) => b.ovr - a.ovr)[0];
      const q = d.rosters[low]
        .map(id => P[id])
        .filter(x => x.ovr < best.ovr && x.age >= 24 && tp(x) - x.ovr <= 3 && !x.ntc)
        .sort((a, b) => b.ovr - a.ovr)[0];
      if (!q) break;
      trade(best, q, low);
    }
  }
  // Team cards for the start screen, from the same seeded world create() would build.
  static preview(seed = 2027, teams?: TeamSpec[], real?: RealRoster) {
    const g = new Game();
    const d = g.makeDB(seed, teams, real),
      P = d.P;
    const top8 = t => teamRating(P, d.rosters[t.tid]);
    const out = d.teams.map(t => {
      const ids = d.rosters[t.tid],
        star = ids.map(id => P[id]).sort((a, b) => b.ovr - a.ovr)[0];
      return {
        tid: t.tid,
        region: t.region,
        name: t.name,
        abbr: t.abbr,
        conf: t.conf,
        div: t.div,
        colors: t.colors,
        icon: t.icon,
        mkt: t.mkt,
        arch: ownerTag(t),
        owner: t.owner,
        top8: top8(t),
        payroll: ids.reduce((a, id) => a + P[id].amt, 0),
        star: { name: star.name, pos: star.pos, ovr: star.ovr, age: star.age },
      };
    });
    const rk = out
      .slice()
      .sort((a, b) => b.top8 - a.top8)
      .map(t => t.tid);
    const hop = hopelessTid(g); // the roster "Give me the most hopeless roster" starts from (startRoster.ts)
    out.forEach(t => {
      const r = rk.indexOf(t.tid) + 1;
      t.rank = r;
      t.outlook = r <= 8 ? 'Contender' : r <= 20 ? 'In the mix' : 'Rebuilding';
      t.hopeless = t.tid === hop;
    });
    return out;
  }

  // Notices written while a league was being made or loaded, sent on to the Mailbox (setState).
  private mailNotices() {
    const n = this.state.notices;
    if (!n?.length) return;
    this.state.notices = [];
    this.setState({ notices: n });
  }
  static load(data: SaveData) {
    const g = new Game();
    data = { db: decodeDb(data.db), state: decodeState(data.state) }; // compact saves (saveCodec.ts)
    g.db = { ...data.db, C: countries() };
    g.state = { ...data.state, ...TRANSIENT, simming: null, screen: data.state.screen === 'game' ? 'dash' : data.state.screen };
    if (g.state.gm && g.state.gm.y0 == null) g.state.gm = { ...g.state.gm, y0: g.Y - ((g.state.career?.seasons || []).length || 0) }; // older saves: your age counts from your first season (gmCareer.gmAge)
    g.mailNotices(); // pop-ups from older saves go to the Mailbox
    if ((g.db.v || 1) < 2) g.migrateV1();
    if (g.state.capRules == null) g.state.capRules = 'aprons'; // 2026-12-05: leagues made before the classic cap keep their aprons
    // 2026-12-05: Summer League keeps no stats: drop the lines profiles kept (p.sl, up to three summers) and close an
    // old-format summer (no schedule).
    if (!g.db.slV) {
      for (const p of Object.values(g.db.P) as any[]) if (p?.sl) delete p.sl;
      if (g.state.sl && !g.state.sl.games)
        g.state.sl = { y: g.state.sl.y, rec: g.state.sl.rec || {}, champ: g.state.sl.champ, games: [], done: true };
      g.db.slV = 1;
    }
    // 2026-12-05: the owner's favorite was counted as benched every calendar day, injured or not. Those counts
    // were wrong, so they start again from zero.
    if (!g.db.favV) {
      g.state.favBench = {};
      g.db.favV = 1;
    }
    if (!g.state.tstats) g.state.tstats = {};
    // Legacy overseas pick payments left an asset with no NBA owner. Restore its original franchise.
    g.state.assets = (g.state.assets || []).map(a => (a.owner === -1 && a.rd === 2 ? { ...a, owner: a.orig } : a));
    // Teams renamed in 2026 to fit their cities: saves that kept the old default nicknames update.
    // Only migrate these expansion teams when their entire former identity matches.
    // Keep custom cities, names, uploads, colors and glyphs chosen in the team editor.
    const expansionRebrands: Record<string, { from: string; icon: string; colors: string[] }> = {
      IND: { from: 'Indianapolis Crossroads', icon: 'Trophy', colors: ['#e03131', '#ffd43b'] },
      ORL: { from: 'Orlando Citrus', icon: 'Citrus', colors: ['#ff8a1c', '#2f9e44'] },
      NOL: { from: 'New Orleans Second Liners', icon: 'Music', colors: ['#7b2cbf', '#ffd23f'] },
    };
    const fix = (t: any) => {
      const old = expansionRebrands[t?.abbr];
      if (old && t.region + ' ' + t.name === old.from) {
        const fr = FRANCHISES.find(f => f.abbr === t.abbr)!;
        t.region = fr.region;
        t.name = fr.name;
        if (!t.icon || t.icon === old.icon) t.icon = fr.icon;
        if (!t.colors || [old.colors, CLASSIC_COLORS[t.abbr]].some(pair => pair.every((color, i) => t.colors[i]?.toLowerCase() === color)))
          t.colors = [...fr.colors];
        if ('known' in t) t.known = fr.known;
      }
      if (t && (OLD_NICKNAMES[t.abbr] || []).includes(t.name)) {
        const nt = TEAMS.find(x => x[2] === t.abbr),
          fr = FRANCHISES.find(x => x.abbr === t.abbr),
          nm = nt ? nt[1] : fr?.name;
        if (nm) {
          t.name = nm;
          Object.assign(t, { icon: nt ? teamStyle(t.abbr).icon : fr!.icon });
        }
      }
    };
    g.db.teams.forEach(fix);
    g.state.teams = g.state.teams.map((t: any) => {
      const c = { ...t };
      fix(c);
      return c;
    });
    if (Array.isArray(g.state.expTeams))
      g.state.expTeams = g.state.expTeams.map((t: any) => {
        const c = { ...t };
        fix(c);
        return c;
      });
    // Default renames, including the November 13 identity changes: past standings take the new name too.
    const renamedTeams: Record<string, [string | string[], string]> = {
      PHX: [['Phoenix Chill', 'Phoenix Scorch', 'Phoenix Saguaros', 'Phoenix Icebergs'], 'Phoenix Spitfires'],
      ABQ: ['Albuquerque Roadrunners', 'Albuquerque Crystals'],
      NWK: ['Newark Monocles', 'Newark Navigators'],
      SD: [['San Diego Mittens', 'San Diego Seals'], 'San Diego Hawks'],
      LV: ['Las Vegas Monks', 'Las Vegas Neon'],
      AUS: ['Austin Hush', 'Austin Vampires'],
      DAL: ['Dallas Axolotls', 'Dallas Lariats'],
      LA: ['Los Angeles Strollers', 'Los Angeles Stars'],
      PHI: ['Philadelphia Koalas', 'Philadelphia Liberty'],
      CLE: ['Cleveland Parasols', 'Cleveland Cyclones'],
      DET: ['Detroit Oxcarts', 'Detroit Groove'],
      NSH: ['Nashville Librarians', 'Nashville Owls'],
      OAK: ['Oakland Barons', 'Oakland Panthers'],
      CHA: ['Charlotte Bohemians', 'Charlotte Racers'],
      SJ: ['San Jose Typewriters', 'San Jose Electric'],
      SA: ['San Antonio Frost', 'San Antonio Valor'],
      VAN: ['Vancouver Drought', 'Vancouver Cascades'],
    };
    for (const [abbr, old] of Object.entries(expansionRebrands)) {
      const fr = FRANCHISES.find(f => f.abbr === abbr)!;
      renamedTeams[abbr] = [old.from, fr.region + ' ' + fr.name];
    }
    (g.state.history || []).forEach((h: any) =>
      Object.values(h?.teams || {}).forEach((e: any) => {
        const r = e && renamedTeams[e.abbr];
        if (
          r &&
          (Array.isArray(r[0]) ? r[0].includes(e.name) : e.name === r[0]) &&
          g.state.teams.some((t: any) => t.abbr === e.abbr && t.region + ' ' + t.name === r[1])
        )
          e.name = r[1];
      }),
    );
    if (!g.state.managed) g.migrateV2();
    // Relatives trimmed to a name-only record before families were exempt: they take their look
    // and heritage back from a son or brother.
    (Object.values(g.db.P) as any[]).forEach((q: any) =>
      (q.family || []).forEach((f: any) => {
        const r = g.db.P[f.pid];
        if (r && r.gone && !r.race && q.race) Object.assign(r, { race: q.race, her: r.her || q.her, heritage: r.heritage || q.heritage });
      }),
    );
    // Players an old fire sale "waived" into nowhere (off every roster, not in free agency): back to free agency.
    {
      const st = g.state,
        on = new Set<number>([
          ...(Object.values(st.rosters || {}).flat() as number[]),
          ...(st.fa || []),
          ...(st.overseas || []),
          ...(Object.values(g.db.cls || {}).flat() as number[]),
          ...(st.picks || []).map((x: any) => x.pid).filter((x: any) => x != null),
        ]);
      const lost = (Object.values(g.db.P) as any[]).filter(
        p =>
          p.r && !p.retired && !p.gone && p.cls == null && !on.has(p.id) && (p.tx || []).some((t: any) => /fire sale/i.test(t.text || '')),
      );
      if (lost.length) g.state = { ...g.state, fa: [...lost.map(p => p.id), ...(st.fa || [])] };
    }
    // Kared Jushner was renamed Tanner Matthews.
    if (g.state.teams.some((t: any) => t.owner === 'Kared Jushner'))
      g.state = {
        ...g.state,
        teams: g.state.teams.map((t: any) =>
          t.owner === 'Kared Jushner' || (t.sales || []).some((x: any) => x.to === 'Kared Jushner' || x.from === 'Kared Jushner')
            ? {
                ...t,
                owner: t.owner === 'Kared Jushner' ? 'Tanner Matthews' : t.owner,
                sales: (t.sales || []).map((x: any) => ({
                  ...x,
                  to: x.to === 'Kared Jushner' ? 'Tanner Matthews' : x.to,
                  from: x.from === 'Kared Jushner' ? 'Tanner Matthews' : x.from,
                })),
              }
            : t,
        ),
      };
    // 2026-11-28: college stats of players whose school was changed in God Mode follow it (amateurStats.ts repairSchools).
    if (!g.db.schoolV) {
      repairSchools(g.db.P);
      g.db.schoolV = 1;
    }
    // 2026-09: the hand-written owners join older leagues (never on a team you run).
    if (!g.db.ownersV) {
      const st = { ...g.state, teams: g.state.teams.map((t: any) => ({ ...t })) };
      placeNamedOwners(st.teams, tid => g.isUser(g.state, tid));
      g.state = { ...g.state, teams: st.teams };
      g.db.ownersV = 1;
    }
    // 2026-10: owners get a background each (how the money was made, how they got the team), stored so it never changes.
    // 2026-10: draft surprises. Prospects (and this June's draftees who haven't been to camp yet) get their hidden translation.
    // 2026-10: prospects not yet in the league get a body ahead of their game, like new ones (development.ts).
    if (!g.db.bodyV) {
      Object.keys(g.db.cls || {}).forEach(y => {
        if (+y >= g.Y)
          (g.db.cls[y] || []).forEach((id: number) => {
            const p = g.db.P[id];
            if (p && !p.retired && !p.gone && !(p.stats || []).length) {
              bodyAhead(p, p.pot - p.ovr);
              syncOvr(p);
            }
          });
      });
      g.db.bodyV = 1;
    }
    // 2026-10-17: prospects not yet drafted come in at a level that follows their true potential and age
    // (Game.draftLevel), once; only ever up, true potential unchanged.
    if (!g.db.prosV) {
      const onTeam = new Set([...(Object.values(g.state.rosters || {}).flat() as number[]), ...(g.state.fa || [])]);
      Object.keys(g.db.cls || {}).forEach(y => {
        if (+y < g.Y) return;
        (g.db.cls[y] || []).forEach((id: number) => {
          const p = g.db.P[id];
          if (!p?.r || p.retired || p.gone || p.dr || p.frozen || onTeam.has(id) || (p.stats || []).length) return;
          const r = mulberry32(((id * 2246822519) ^ 0x5eed) >>> 0);
          if (g.draftLevel(p, p.tpot ?? p.pot, (r() + r() + r() - 1.5) * 5.3, true)) refreshPot(p);
        });
      });
      g.db.prosV = 1;
    }
    // 2026-10-23: ticket prices go up to $450 (the priciest cities' typical price is near $285).
    if (g.db.BUD?.Tickets && g.db.BUD.Tickets[1] < 450)
      g.db.BUD = { ...g.db.BUD, Tickets: [g.db.BUD.Tickets[0], 450, ...g.db.BUD.Tickets.slice(2)] };
    // 2026-10-22: the market factor (marketStep) needs last opening night's payroll; older saves take today's.
    // 2026-10-26: every club gets a local TV deal and a lead sponsor, part-way through (mediaDeals.ts).
    // 2026-10-26: Los Angeles's local TV is the Lakers' $200M deal (it had averaged the Lakers and the Clippers, $115M).
    if (!g.db.ceilFitV) {
      Object.values(g.db.P).forEach((p: any) => {
        if (p?.ceil && p.r && !p.retired && !p.gone) {
          floorCeil(p);
          fitCeilToT(p);
        }
      });
      g.db.ceilFitV = 1;
    } // 2026-10-28: ceilings add up to at least true potential (potential.ts fitCeilToT)
    if (!g.db.ceilFloorV) {
      Object.values(g.db.P).forEach((p: any) => {
        if (p?.ceil && !p.retired && !p.gone) floorCeil(p);
      });
      g.db.ceilFloorV = 1;
    } // 2026-10-28: no ceiling far below the skill (potential.ts floorCeil)
    if (!g.db.osV) {
      settleAbroad(g, g.state.overseas || [], true);
      g.db.osV = 1;
    } // 2026-10-28: players abroad (cbaFlow.ts settleAbroad)
    ensureStaff(g); // 2026-11-15: coaches as people, your assistant staff (staff.ts)
    {
      const hl = syncHeadCoaches(g, g.state); // every AI team's head coach; your teams' staffs (coachCareer.ts)
      if (hl.length) g.state.lgLog = [...hl, ...(g.state.lgLog || [])];
    }
    ensureAnalytics(g); // 2026-11-20: the analytics department (analytics.ts)
    if (!g.db.laTvV) {
      (g.state.teams || []).forEach((t: any) => {
        if (t.region === 'Los Angeles' && t.tv) t.tv = { ...t.tv, fee: +((t.tv.fee * 200) / 115).toFixed(1) };
      });
      g.db.laTvV = 1;
    }
    if (g.state.teams && g.state.teams.some((t: any) => !t.tv || !t.spon)) {
      g.state.teams = g.state.teams.map((t: any) => ({ ...t }));
      ensureDeals(g, g.state.teams);
    }
    if (g.db.payOpen == null && g.state.teams && g.CAP)
      g.db.payOpen = +(
        g.state.teams.reduce((a: number, t: any) => a + teamSalary(g, g.state, t.tid), 0) /
        g.state.teams.length /
        g.CAP
      ).toFixed(4);
    // 2026-10-22: draft-night levels came from the uncompressed true potential, so the best prospects arrived far
    // too good. Prospects not yet drafted come down to the corrected level (Game.draftNightLevel) once; never up,
    // true potential unchanged, and his plan moves with his level (as at training camp).
    if (!g.db.dlV) {
      const onTeam = new Set([...(Object.values(g.state.rosters || {}).flat() as number[]), ...(g.state.fa || [])]);
      Object.keys(g.db.cls || {}).forEach(y => {
        if (+y < g.Y) return;
        (g.db.cls[y] || []).forEach((id: number) => {
          const p = g.db.P[id];
          if (!p?.r || p.retired || p.gone || p.dr || p.frozen || p.godPot != null || onTeam.has(id) || (p.stats || []).length) return;
          const r = mulberry32(((id * 2246822519) ^ 0x5eed) >>> 0),
            want = g.draftNightLevel(p.tpot ?? p.pot, p.dAge ?? 19, (r() + r() + r() - 1.5) * 5.3),
            e0 = ovrExact(p);
          if (want >= e0 - 0.5) return;
          shiftOvr(p, want);
          if (p.dv0) p.dv0.o = +(p.dv0.o + ovrExact(p) - e0).toFixed(2);
          refreshPot(p);
        });
      });
      g.db.dlV = 1;
    }
    // 2026-10-17: true potential above 70 compressed (potential.ts compressT); pace raised so growth is unchanged.
    if (!g.db.potV) {
      (Object.values(g.db.P) as any[]).forEach(p => {
        if (p?.r && !p.retired && !p.gone) compressTruePot(p);
      });
      g.db.potV = 1;
    }
    // 2026-10: potential becomes a ceiling (potential.ts). The old potential was his expected peak: his
    // ceilings are set so a typical career reaches it, and the league's read of it starts a little off.
    // 2026-10: the height rating mostly follows his listed height now (ratings.ts); his overall doesn't move.
    // 2026-10: training camp used to add every pick two years out a second time. One copy of each stays:
    // the first, the one trades, protections and swaps found and updated.
    {
      const seen = new Set<string>();
      g.state = { ...g.state, assets: (g.state.assets || []).filter((a: any) => !seen.has(a.id) && !!seen.add(a.id)) };
    }
    g.state = { ...g.state, assets: g.ensureAssets(g.state) }; // picks through the trading horizon
    // 2026-10-15: height ratings follow listed height for everyone (ratings.ts blendHeight). Players generated
    // with the old blend (every prospect since the league began) rated short for their height: bring them up,
    // keeping each overall (his other ratings give the difference back). Nobody is lowered.
    if (!g.db.hgtV2) {
      Object.values(g.db.P).forEach((p: any) => {
        if (!p?.r || p.gone || p.retired || !p.hgt) return;
        const v = blendHeight(p);
        if (v > p.r.hgt + 2) {
          setHgtKeepOvr(p, v);
          syncOvr(p);
        }
      });
      if (g.db.norms) g.db.norms.season = -1;
      g.db.hgtV2 = 1;
    } // the league's norms are re-read below
    if (!g.db.hgtV) {
      Object.values(g.db.P).forEach((p: any) => {
        if (!p?.r || p.gone || p.retired || !p.hgt) return;
        setHgtKeepOvr(p, blendHeight(p, p.r.hgt));
        syncOvr(p);
      });
      g.db.hgtV = 1;
    }
    if (!g.db.ceilV) {
      Object.values(g.db.P).forEach((p: any) => {
        if (!p?.r || p.gone || p.retired) return;
        initCeil(p, Math.max(p.ovr, p.pot ?? p.ovr), true);
        rollPerr(p, p.age <= 22 ? (p.cls ? 3.5 : 2.5) : p.age <= 26 ? 1.2 : 0);
        refreshPot(p);
      });
      g.db.ceilV = 1;
    }
    // 2026-10: 99 is extremely hard to reach (potential.ts softTop): skill ceilings past 85 thin out, below
    // 98 for everyone but a rare generational skill. Ratings already there stay; the ceilings above them come down.
    // 2026-10: true potential is fixed and a hard cap (potential.ts): set once from his full ceiling (plus a hidden gem's unsurfaced part).
    if (!g.db.tV) {
      Object.values(g.db.P).forEach((p: any) => {
        if (!p?.r || p.retired || p.gone || !p.ceil) return;
        p.tpot = Math.round(Math.min(99, Math.max(p.ovr, fullCeil(p) + ((p.gem && p.gem.left) || 0))));
        refreshPot(p);
      });
      g.db.tV = 1;
    }
    // 2026-10: every rating stops at 99.
    if (!g.db.r99V) {
      Object.values(g.db.P).forEach((p: any) => {
        if (!p?.r) return;
        Object.keys(p.r).forEach(k => {
          if (p.r[k] > 99) p.r[k] = 99;
        });
        if (p.ceil)
          Object.keys(p.ceil).forEach(k => {
            if (p.ceil[k] > 99.4) p.ceil[k] = 99.4;
          });
        if (p.ovr != null && !p.retired) syncOvr(p);
      });
      g.db.r99V = 1;
    }
    if (!g.db.topV) {
      Object.values(g.db.P).forEach((p: any) => {
        if (!p?.r || !p.ceil || p.gone || p.retired || p.godPot != null) return;
        SKILLS.forEach(k => {
          const c = p.ceil[k];
          if (c > 85) p.ceil[k] = +Math.max(p.r[k], Math.min(ceilMax(p, k), softTop(c))).toFixed(1);
        });
        refreshPot(p);
      });
      g.db.topV = 1;
    }
    if (!g.db.dxV) {
      Object.keys(g.db.cls || {}).forEach(y => {
        if (+y >= g.Y)
          (g.db.cls[y] || []).forEach((id: number) => {
            const p = g.db.P[id];
            if (p && !p.retired && !p.gone && !(p.stats || []).length) ensureTranslation(p);
          });
      });
      g.db.dxV = 1;
    }
    if (!g.db.ownerBgV) {
      g.state = { ...g.state, teams: stampOwnerBgs(g.state.teams) };
      g.db.ownerBgV = 1;
    }
    // 2026-10: Brooklyn's franchise moves to Minneapolis (the Marauders, in the Central; Cleveland moves to
    // the Atlantic). Its players, picks, owner and records go with it; past seasons keep the Brooklyn name.
    // Only while the team still has its default name, and once.
    if (!g.db.minV) {
      const same = (a: any, b: any) => a && b && a[0]?.toLowerCase() === b[0]?.toLowerCase() && a[1]?.toLowerCase() === b[1]?.toLowerCase();
      const has = (ts: any[]) => ts.some(t => t?.abbr === 'MIN');
      const move = (t: any) => {
        if (t?.abbr !== 'BKN' || t.name !== 'Squares') return t;
        const dflt = [CLASSIC_COLORS.BKN, TEAM_STYLE.BKN?.colors, LOUD_V2.BKN].some(c => same(t.colors, c));
        return {
          ...t,
          region: 'Minneapolis',
          name: 'Marauders',
          abbr: 'MIN',
          icon: teamStyle('MIN').icon,
          conf: 'East',
          div: 'Central',
          mkt: 1.0,
          ...(dflt ? { colors: LOUD_COLORS.MIN } : {}),
        };
      };
      const cle = (t: any) => (t?.abbr === 'CLE' && t.div === 'Central' && t.conf === 'East' ? { ...t, div: 'Atlantic' } : t);
      if (!has(g.state.teams) && g.state.teams.some((t: any) => t.abbr === 'BKN' && t.name === 'Squares')) {
        g.state.teams = g.state.teams.map(move).map(cle);
        g.db.teams = (g.db.teams || []).map(move).map(cle);
      }
      g.db.minV = 1;
    }
    // Repaints (2026-09 louder, 2026-10 brighter without clashes): teams still in a default palette get the new one.
    if ((g.db.paletteV || 1) < PALETTE_V) {
      const same = (a: any, b: any) => a && b && a[0]?.toLowerCase() === b[0]?.toLowerCase() && a[1]?.toLowerCase() === b[1]?.toLowerCase();
      const repaint = (t: any) => {
        const nw = LOUD_COLORS[t?.abbr];
        if (
          nw &&
          (same(t.colors, CLASSIC_COLORS[t.abbr]) ||
            same(t.colors, TEAM_STYLE[t.abbr]?.colors) ||
            same(t.colors, LOUD_V2[t.abbr]) ||
            same(t.colors, LOUD_V4[t.abbr]) ||
            same(t.colors, LOUD_V6[t.abbr]) ||
            same(t.colors, LOUD_V7[t.abbr]))
        )
          t.colors = nw;
      };
      g.db.teams.forEach(repaint);
      g.state.teams = g.state.teams.map((t: any) => {
        const c = { ...t };
        repaint(c);
        return c;
      });
      if (Array.isArray(g.state.expTeams))
        g.state.expTeams = g.state.expTeams.map((t: any) => {
          const c = { ...t };
          repaint(c);
          return c;
        });
      g.db.paletteV = PALETTE_V;
    }
    // 2026-10: conferences by geography (data/geo.ts). Saves between seasons realign now; saves in the
    // middle of a season wait for the next preseason (the rollover realigns every season).
    if (!g.db.confV && !['regular', 'playin', 'playoffs'].includes(g.state.phase)) {
      const x = realign(g.state.teams);
      g.state = { ...g.state, teams: g.state.teams.map((t: any, i: number) => ({ ...t, ...x[i] })) };
      (g.db.teams || []).forEach((t: any) => {
        const i = g.state.teams.findIndex((y: any) => y.tid === t.tid);
        if (i >= 0) Object.assign(t, x[i]);
      });
      g.db.confV = 1;
    }
    // Older saves: the overall becomes the ratings (position-weighted; ratings.ts), the ceiling moving with it.
    if (!g.db.ovrV) {
      (Object.values(g.db.P) as any[]).forEach(p => {
        if (p.r) syncOvr(p, true);
      });
      g.db.ovrV = 1;
    }
    // Older saves: free agents' asks above their max, or not discounted for age (askOf).
    // Luka's ready-made card: a road villain and fearless, not crowd-fed (saved libraries included).
    (g.state.cards || []).forEach((c: any) => {
      const p = c.card?.pers;
      if (c.id === 'preset0' && p && p.crowd && p.villain === undefined) Object.assign(p, { crowd: false, villain: true, fearless: true });
    });
    // ...and retuned to his real 2018–19 shooting splits: an unedited saved copy takes the new build.
    (g.state.cards || []).forEach((c: any) => {
      if (c.id === 'preset0' && c.card?.r?.fg === 45 && c.card?.r?.tp === 56 && c.card?.r?.oiq === 82) {
        const nw = PRESET_CARDS[0].card;
        c.card = { ...c.card, r: { ...nw.r }, ten: { ...nw.ten }, intg: { ...nw.intg } };
        delete c.card.tend;
      }
    });
    // 2026-10: seven more ready-made rookie cards (Knecht, Simmons, Horford, Paul, Thompson, Leonard, Howard) join saved card libraries, once.
    if (g.state.cards && !g.state.cardsV) {
      const have = new Set(g.state.cards.map((c: any) => c.id));
      g.state = {
        ...g.state,
        cardsV: 2,
        cards: [
          ...g.state.cards,
          ...PRESET_CARDS.map((x, i) => ({ id: 'preset' + i, card: { ...JSON.parse(JSON.stringify(x.card)), label: x.label } })).filter(
            c => c.id !== 'preset0' && !have.has(c.id),
          ),
        ],
      };
    }
    (g.state.cards || []).forEach((c: any) => upgradePresetCard(c)); // ready-made cards' playing style, 2026-10-08
    // 2026-10-18: the ready-made cards were retuned for today's engine (then Luka's again, for his shot zones); players given an
    // earlier build take the new one (growth kept).
    if ((g.db.cardV || 0) < 7) {
      retuneCarriers(g.db.P);
      g.db.cardV = 7;
    } // 5: historical styles and contact/rebounding habits; 6 (2026-11-09): four dunkers' Dunks ratings; 7 (2026-11-18):
    // Culver, Vanderbilt and Griffin (his draft night became his rookie year)
    if (g.db.cardV < 8) {
      refitCarrierFouls(g.db.P); // 8 (2026-12-25): foul habits, fitted to the new formula for who fouls
      g.db.cardV = 8;
    }
    if (!g.db.askV) {
      (g.state.fa || []).forEach((id: number) => {
        const p = g.db.P[id];
        if (p && !p.rfa) p.ask = Math.min(p.ask || 0, askOf(g, p));
      });
      g.db.askV = 1;
    }
    // A U.S. state left on a player now born elsewhere (changing his nationality used to keep it).
    if (!g.db.stateV) {
      Object.values(g.db.P).forEach((p: any) => {
        if (p.state && p.born !== 'US') delete p.state;
      });
      g.db.stateV = 1;
    }
    // Re-price the free agents already on the market after the new value curve (bench players near the minimum).
    if ((g.db.askV || 0) < 2) {
      (g.state.fa || []).forEach((id: number) => {
        const p = g.db.P[id];
        if (p && !p.rfa) p.ask = Math.min(p.ask || 0, askOf(g, p));
      });
      g.db.askV = 2;
    }
    // Older saves: give everyone Feel and Poise, and young players their chance at being a hidden gem.
    (Object.values(g.db.P) as any[]).forEach(p => {
      if (!p.intg && !p.gone) {
        ensureIntg(p);
        rollGem(p, seeded(p.id * 31 + 5), 0.05);
      }
    });
    // Tactics renamed in 2026 (Inside → Post-up, Perimeter → Five-out).
    [g.state, ...Object.values(g.state.clubs || {})].forEach((c: any) => {
      migrateTactics(c?.tactics);
      migrateTactics(c?.situ?.lead);
      migrateTactics(c?.situ?.trail);
    });
    if (!g.db.norms || g.db.norms.season !== g.state.season) g.refreshNorms(g.state);
    else if (g.db.norms.adjFrom == null) Object.assign(g.db.norms, g.leagueDrift(g.db.norms.season - 1, g.db.norms)); // 2026-10-15: older saves pick up the drift correction from last season now
    // 2026-10-17: older saves pick up the pace, free-throw and shot-mix corrections (from last season, as a first step)
    // and the league's quickness for team tempo now; the make-rate and turnover corrections they already have stay.
    if (g.db.norms && g.db.norms.paceM == null) {
      const n = g.db.norms,
        d = g.leagueDrift(n.season - 1, { ...n, adjFrom: null, paceM: undefined, ftM: undefined, zoneM: undefined });
      Object.assign(n, { paceM: d.paceM ?? 1, ftM: d.ftM ?? 1, zoneM: d.zoneM ?? { rim: 1, mid: 1, c3: 1, atb: 1 } });
      const { adj, tovM, adjFrom } = n;
      g.refreshNorms(g.state);
      Object.assign(g.db.norms, { adj, tovM, adjFrom, paceM: n.paceM, ftM: n.ftM, zoneM: n.zoneM });
    }
    ccpRefreshClubs(g.state);
    removeUnplayed(g, g.state);
    slimRetired(g);
    dropOldSplits(g);
    compactRatingHistory(g);
    repairGoneCoaches(g);
    shrinkGone(g);
    g.state.lgLog = trimLeagueLog(g.state.lgLog || []); // older saves: remove retirees who never played here, trim the rest and the league log
    // Saves from before the CCP: set up this season's (played to date) unless it's the summer.
    if (!g.state.ccp && !['fa', 'preseason'].includes(g.state.phase)) {
      const st = g.state,
        fa = st.fa.slice();
      ccpNewSeason(g, st);
      ccpTopUp(g, st, fa);
      st.fa = fa;
      ccpPlay(g, st, st.phase === 'regular' ? dnOf(g.Y, g.dateOf(st.day)) : 999);
    }
    // Saves from before layups / acceleration / box out / measured wingspans: derive them.
    Object.values(g.db.P).forEach((p: any) => {
      if (!p.r) return;
      const h = (x: number) => (((p.id * x + 7) >>> 0) % 1000) / 1000 - 0.5,
        c = (v: number) => Math.round(Math.max(4, Math.min(100, v)));
      if (p.r.lay == null) p.r.lay = c((p.r.dnk + p.r.ins) / 2 + (p.grp === 'G' ? 4 : 0) + h(97) * 16);
      if (p.r.acc == null) p.r.acc = c(p.r.spd + (p.grp === 'G' ? 2 : p.grp === 'B' ? -3 : 0) + h(131) * 14);
      if (p.r.box == null) p.r.box = c(p.r.reb * 0.45 + p.r.stre * 0.35 + p.r.hgt * 0.2 + h(173) * 20);
      // Saves from before Blocks and Steals: derived from his body, quickness and length (the overall is re-synced below).
      if (p.r.blk == null || p.r.stl == null) deriveDefenseKeepOvr(p, k => h(k === 1 ? 241 : 251));
      if (p.wing == null) {
        const m = String(p.hgt || '').match(/(\d+)\D+(\d+)/),
          hIn = m ? +m[1] * 12 + +m[2] : 78;
        p.wing = hIn + Math.round(Math.max(-6, Math.min(12, (h(211) + h(223) + h(227)) * 6 + 3.8)));
      }
    });
    // Saves from before evolving tendencies: each player's style starts where his game and role point.
    {
      const rk = optionRanks(g.db.P, g.state.rosters || {});
      Object.values(g.db.P).forEach((p: any) => {
        if (p.r && !p.retired && !p.ten) initTendencies(p, rk.get(p.id) ?? null);
      });
    }
    // 2026-10: shot volume follows the offensive game, role and personality, not the overall (sim.ts usageRaw,
    // tendencies.ts): saved usage tendencies start over from the new target plus each player's quirk (the
    // change-since-summer arrow kept), and the league's usage mean moves to the new scale.
    // 2026-10: tendencies become the NBA's tracked shot categories (tendencies.ts: zones, catch & shoot,
    // pull-ups, free throw rate, usage): every player moves over (hand-set multipliers too), and the
    // league's shot-mix norms are recomputed for the new mix.
    if (!g.db.ten3) {
      (Object.values(g.db.P) as any[]).forEach(p => {
        if (p.r && (p.ten || !p.retired)) ensureTen(p);
      });
      g.refreshNorms(g.state);
      g.db.ten3 = 1;
    }
    // 2026-10-08: tendencies the way the NBA reports them (tendencies.ts, version 4): the shot zones and the
    // ways he creates jumpers (catch & shoot, pull-up, stepback, fadeaway) as shares adding up to 100. Each
    // player keeps the shot mix he played (with the league's norms and his roles); stepbacks and fadeaways
    // come from his game. Then the league's norms (jump-shot creation included) are recomputed.
    if (!g.db.ten4) {
      const norms = g.db.norms;
      (Object.values(g.db.P) as any[]).forEach(p => {
        if (p.r && p.ten && p.tenV !== 4) ensureTen(p, norms, p.retired ? [] : g.rolesOf(p));
      });
      g.refreshNorms(g.state);
      g.db.ten4 = 1;
    }
    if (!g.db.usgV) {
      const st = g.state,
        R = st.rosters || {},
        rk = optionRanks(g.db.P, R),
        md = g.strategies(st.teams, st, true),
        tOf = new Map<number, number>();
      Object.keys(R).forEach(k => R[k].forEach((id: number) => tOf.set(id, +k)));
      Object.values(g.db.P).forEach((p: any) => {
        if (!p.r || p.retired || !p.ten || p.tenLock) return;
        const nx = Math.round(
          Math.max(
            2,
            Math.min(98, tenTargets(p, { rank: rk.get(p.id) ?? null, mode: md[tOf.get(p.id) as number] }).usage + quirkOf(p, 'usage')),
          ),
        );
        if (p.tenPrev?.usage != null) p.tenPrev.usage += nx - p.ten.usage;
        p.ten.usage = nx;
      });
      const old = g.db.norms;
      g.refreshNorms(st);
      if (old) g.db.norms = { ...old, usage: g.db.norms.usage };
      g.db.usgV = 1;
    }
    // 2026-10-12: the AI sets every player's tendencies outright (tendencies.ts autoTen) unless they were set by
    // hand, instead of drifting toward them: bring everyone up to date once.
    // 2026-10-12: height and wingspan count for more (ratings.ts OVR_W hgt, WNG_W; sim.ts size and length terms).
    // Every overall is recomputed; his potential and true potential move by the same amount so his growth
    // room is unchanged, and the league's norms are recomputed for the engine's new size terms.
    if (!g.db.hwV) {
      const OH: any = { G: 1, W: 1.1, B: 1.8 },
        OWG: any = { G: 0.04, W: 0.06, B: 0.08 },
        OA: any = { G: 2.7, W: 1.6, B: 4.1 };
      const oldOvr = (p: any) => {
        const W = { ...(OVR_W[p.grp] || OVR_W.W), hgt: OH[p.grp] ?? 1.1 };
        let a = 0,
          t = 0;
        for (const k in W) {
          const v = p.r[k];
          if (v == null) continue;
          a += W[k] * (v + ((p.rx || {})[k] || 0));
          t += W[k];
        }
        return Math.max(1, Math.min(100, a / t + (wngRating(p) - 50) * (OWG[p.grp] ?? 0.06) - (OA[p.grp] ?? 2.5)));
      };
      (Object.values(g.db.P) as any[]).forEach(p => {
        if (!p?.r || p.gone) return;
        const d = Math.round(ovrExact(p) - oldOvr(p));
        if (p.tpot != null) p.tpot = Math.max(1, Math.min(99, p.tpot + d));
        syncOvr(p, true);
        if (!p.retired) refreshPot(p);
      });
      g.refreshNorms(g.state);
      g.db.hwV = 1;
    }
    // 2026-10-15: Offensive and Defensive IQ count for more in the overall, shooting, finishing, blocks and steals a
    // little less (ratings.ts OVR_W). Every overall is recomputed (most move under a point); his potential, true
    // potential and plan move by the same amount so his growth room is unchanged.
    // 2026-10-16 (iqV 4): weights measured from the engine (ratings.ts OVR_W); same recompute and shift.
    // 2026-10-17 (iqV 5): Feel joins the overall (ratings.ts FEEL_W); same recompute and shift.
    const recalibrateValue = (g.db.iqV || 0) < 8;
    if ((g.db.iqV || 0) < 5) {
      const v = g.db.iqV || 0,
        WV = v === 4 ? OVR_W_V5 : v === 3 ? OVR_W_V4 : v === 2 ? OVR_W_V3 : v === 1 ? OVR_W_V2 : OVR_W_V1,
        AV = v === 4 ? OVR_ADJ_V5 : v === 3 ? OVR_ADJ_V4 : v === 2 ? OVR_ADJ_V3 : v === 1 ? OVR_ADJ_V2 : OVR_ADJ_V1;
      const oldOvr = (p: any) => {
        const W = WV[p.grp] || WV.W;
        let a = 0,
          t = 0;
        for (const k in W) {
          const v = p.r[k];
          if (v == null) continue;
          a += W[k] * (v + ((p.rx || {})[k] || 0));
          t += W[k];
        }
        return Math.max(1, Math.min(100, a / t + wngBonus(p, WNG_W_V1) - (AV[p.grp] ?? 2.5)));
      };
      (Object.values(g.db.P) as any[]).forEach(p => {
        if (!p?.r || p.gone) return;
        const d = ovrExact(p) - oldOvr(p),
          di = Math.round(d);
        if (p.tpot != null) p.tpot = Math.max(1, Math.min(99, p.tpot + di));
        if (p.godPot != null) p.godPot = Math.max(1, Math.min(100, p.godPot + di));
        if (p.dv0?.o != null) p.dv0.o = +(p.dv0.o + d).toFixed(2);
        syncOvr(p, true);
        if (!p.retired) refreshPot(p);
      });
      g.refreshNorms(g.state);
      g.db.iqV = 8;
    } // straight to today's weights
    // 2026-10-23 (iqV 6): weights measured again after shot creation joined the engine (sim.ts creSkill); same recompute and shift.
    if ((g.db.iqV || 0) < 6) {
      const oldOvr = (p: any) => {
        const W = OVR_W_V5[p.grp] || OVR_W_V5.W,
          fw = FEEL_W_V5[p.grp] ?? 2.5;
        let a = fw * (p.intg?.feel ?? 50),
          t = fw;
        for (const k in W) {
          const v = p.r[k];
          if (v == null) continue;
          a += W[k] * (v + ((p.rx || {})[k] || 0));
          t += W[k];
        }
        return Math.max(1, Math.min(100, a / t + wngBonus(p, WNG_W_V1) - (OVR_ADJ_V6[p.grp] ?? 2.5)));
      };
      (Object.values(g.db.P) as any[]).forEach(p => {
        if (!p?.r || p.gone) return;
        const d = ovrExact(p) - oldOvr(p),
          di = Math.round(d);
        if (p.tpot != null) p.tpot = Math.max(1, Math.min(99, p.tpot + di));
        if (p.godPot != null) p.godPot = Math.max(1, Math.min(100, p.godPot + di));
        if (p.dv0?.o != null) p.dv0.o = +(p.dv0.o + d).toFixed(2);
        syncOvr(p, true);
        if (!p.retired) refreshPot(p);
      });
      g.refreshNorms(g.state);
      g.db.iqV = 8;
    } // straight to today's weights
    // 2026-11-01 (iqV 7): weights measured again after one-on-one defense, the pass that sets up a shot, and steals and
    // blocks that help (sim.ts matchups, setupD, GAMBLE/BLK_RIM); same recompute and shift.
    if ((g.db.iqV || 0) < 7) {
      const oldOvr = (p: any) => {
        const W = OVR_W_V6[p.grp] || OVR_W_V6.W,
          fw = FEEL_W_V6[p.grp] ?? 2.5;
        let a = fw * (p.intg?.feel ?? 50),
          t = fw;
        for (const k in W) {
          const v = p.r[k];
          if (v == null) continue;
          a += W[k] * (v + ((p.rx || {})[k] || 0));
          t += W[k];
        }
        return Math.max(1, Math.min(100, a / t + wngBonus(p, WNG_W_V1) - (OVR_ADJ_V7[p.grp] ?? 2.5)));
      };
      (Object.values(g.db.P) as any[]).forEach(p => {
        if (!p?.r || p.gone) return;
        const d = ovrExact(p) - oldOvr(p),
          di = Math.round(d);
        if (p.tpot != null) p.tpot = Math.max(1, Math.min(99, p.tpot + di));
        if (p.godPot != null) p.godPot = Math.max(1, Math.min(100, p.godPot + di));
        if (p.dv0?.o != null) p.dv0.o = +(p.dv0.o + d).toFixed(2);
        syncOvr(p, true);
        if (!p.retired) refreshPot(p);
      });
      g.refreshNorms(g.state);
      g.db.iqV = 8;
    }
    // Recalibrate overall without rewriting skills, past statistics, or contracts.
    if ((g.db.iqV || 0) < 8) {
      for (const p of Object.values(g.db.P) as any[]) {
        if (!p?.r || p.gone) continue;
        const old = ovrExactV7(p),
          next = ovrExact(p),
          delta = Math.round(next) - Math.round(old);
        if (p.tpot != null) p.tpot = Math.max(1, Math.min(99, p.tpot + delta));
        if (p.dv0?.o != null) p.dv0.o = +(p.dv0.o + next - old).toFixed(2);
        syncOvr(p, true);
        if (!p.retired) refreshPot(p);
      }
      g.db.iqV = 8;
    }
    // From here on a save records the weights its overalls were computed with (db.ovrW, ratings.ts ovrWeights); a save
    // without them was made with the 2026-11-05 weights (the steps above end there, ovrWeightsV8). Weights changed since:
    // recompute (no new step needed).
    if (!g.db.ovrW) g.db.ovrW = ovrWeightsV8(); // saves from before db.ovrW (2026-11-08) were made with these
    g.migrateOverallWeights();
    // 2026-11-01 (retAgeV 1): retired players' ages used to stop when they retired; bring them to this season's age.
    // A summer retiree's stored age is already the next season's (his season is the one he finished); one who hit the
    // mandatory retirement age retired after the season turned over; the league's starting legends were made at their
    // age in its first season.
    if (!g.db.retAgeV) {
      const Y = g.Y,
        first = g.db.firstSeason ?? 2027;
      (Object.values(g.db.P) as any[]).forEach(p => {
        const r = p?.retired;
        if (!r || p.gone || p.age == null) return;
        if (r.legacy) {
          p.age += Math.max(0, Y - first);
          return;
        }
        if (r.age == null || r.season == null) return;
        const base = /^Reached the retirement age/.test(r.why || '') ? r.season : r.season + 1;
        p.age = r.age + Math.max(0, Y - base);
      });
      g.db.retAgeV = 1;
    }
    // Positions follow each player's game unless set by hand (Game.autoPos), in every league as it loads.
    (Object.values(g.db.P) as any[]).forEach(p => g.autoPos(p));
    // 2026-10-16: rebounding and box-out at least what a player's body gives him (ratings.ts rebFloor); his overall
    // rises a little with it (true potential too, if it would pass it).
    // 2026-10-17/18: new DPOY and ROY formulas; a league that saved an earlier default word for word moves to today's.
    if (Array.isArray(g.state.awardDefs))
      g.state.awardDefs = g.state.awardDefs.map((d: any) => {
        const now = DEFAULT_AWARDS.find(x => x.shortName === d?.shortName);
        return now && OLD_AWARD_FORMULAS[d.shortName]?.includes(d.formula) ? { ...d, formula: now.formula } : d;
      });
    if (!g.db.rebV) {
      (Object.values(g.db.P) as any[]).forEach(p => {
        if (!p?.r || p.gone || p.retired) return;
        if (liftRebounding(p)) {
          syncOvr(p);
          if (p.tpot != null && p.ovr > p.tpot) p.tpot = p.ovr;
        }
      });
      g.refreshNorms(g.state);
      g.db.rebV = 1;
    }
    // 2026-10-17: salaries priced by league rank (priceOvr); an older league (after the migrations above) reads ranks off a typical first season.
    if (g.db.priceQ0 === undefined) {
      g.db.priceQ0 = PRICE_Q0.slice();
      g.refreshPrices(g.state.rosters || {});
    }
    // 2026-10-16: breakout years narrowed (rollDevYear): this season's rolls come into the new range.
    if (!g.db.dyV) {
      (Object.values(g.db.P) as any[]).forEach(p => {
        if (p?.dy != null) p.dy = Math.max(-0.5, Math.min(2.2, p.dy));
      });
      g.db.dyV = 1;
    }
    // 2026-10-14: the scouts' miss on potential goes either way (potential.ts refreshPot, teamRead): re-read everyone once.
    if (!g.db.perrV) {
      (Object.values(g.db.P) as any[]).forEach(p => {
        if (p?.r && !p.gone && !p.retired) refreshPot(p);
      });
      g.db.perrV = 1;
    }
    if (!g.db.tenAuto) {
      const st = g.state,
        R = st.rosters || {},
        rk = optionRanks(g.db.P, R),
        md = g.strategies(st.teams, st, true),
        tOf = new Map<number, number>();
      Object.keys(R).forEach(k => R[k].forEach((id: number) => tOf.set(id, +k)));
      Object.values(g.db.P).forEach((p: any) => {
        if (p.r && !p.retired && !p.gone)
          autoTen(p, { rank: rk.get(p.id) ?? null, mode: md[tOf.get(p.id) as number], roles: g.rolesOf(p) });
      });
      const old = g.db.norms;
      g.refreshNorms(st);
      if (old) g.db.norms = { ...old, usage: g.db.norms.usage };
      g.db.tenAuto = 1;
    }
    // 2026-10: height and length count for more at the rim (sim.ts zoneSkill): re-center the league's rim norms once.
    if (!g.db.finishV || !g.db.norms?.finish) {
      g.refreshNorms(g.state);
      if (g.db.norms.adj) {
        g.db.norms.adj.rim = 0;
        g.db.norms.adj.mid = 0;
      }
      g.db.finishV = 1;
    } // type-specific finishing; preserve skills and old statistics
    // 2026-11-08 (finishing.ts: steeper layups, hooks and dunks, dunks that can miss): re-center each technique on the
    // new curves once (the league's drift corrections carry over).
    if (g.db.finishV < 2) {
      g.refreshNorms(g.state);
      g.db.finishV = 2;
    }
    if ((g.db.rimV || 0) < 2) {
      const old = g.db.norms;
      g.refreshNorms(g.state);
      const nw = g.db.norms;
      if (old)
        g.db.norms = {
          ...old,
          skill: { ...old.skill, rim: nw.skill.rim },
          offset: { ...old.offset, rim: nw.offset.rim },
          rimHgt: nw.rimHgt,
        };
      g.db.rimV = 2;
    }
    // 2026-10: free throws fall off faster below a 40 rating and the best shooters reach 90%+ (sim.ts curve): re-center the league's free throw norm once.
    if ((g.db.ftV || 0) < 4) {
      const old = g.db.norms;
      g.refreshNorms(g.state);
      const nw = g.db.norms;
      if (old) g.db.norms = { ...old, ftOffset: nw.ftOffset, draw: nw.draw };
      g.db.ftV = 4;
    }
    // Monthly reports written before Acceleration had a short name read "undefined +0.2": fix the text.
    {
      const fixR = (x: any) => x && JSON.parse(JSON.stringify(x).replace(/undefined ([+-]\d)/g, 'Acc $1'));
      if (g.state.reports) g.state.reports = fixR(g.state.reports);
      if (g.state.clubs)
        Object.values(g.state.clubs).forEach((c: any) => {
          if (c?.reports) c.reports = fixR(c.reports);
        });
    }
    // Saves from before wingspan counted toward the overall.
    Object.values(g.db.P).forEach((p: any) => {
      if (p.r && !p.wOvr) {
        const w = Math.round(wngBonus(p));
        p.ovr = Math.max(1, Math.min(100, p.ovr + w));
        p.pot = Math.max(p.ovr, Math.min(100, p.pot + w));
        p.wOvr = 1;
      }
    });
    // Saves from before the Team player trait: hand it out the same way new players get it.
    Object.values(g.db.P).forEach((p: any) => {
      if (p.pers && p.pers.streaky === undefined) p.pers.streaky = ((p.id * 2246822519) >>> 0) % 100 < 12;
    }); // 2026-10: the Streaky trait
    Object.values(g.db.P).forEach((p: any) => {
      if (p.pers && p.pers.work == null) p.pers.work = workEthicOf(p.id);
    }); // 2026-10: every player has a work ethic (it was missing)
    Object.values(g.db.P).forEach((p: any) => {
      if (p.pers && p.pers.team === undefined)
        p.pers.team = !p.pers.alpha && !p.pers.padder && !p.pers.touches && ((p.id * 2654435761) >>> 0) % 100 < 30;
      if (p.pers && p.pers.legacy === undefined) p.pers.legacy = ((p.id * 40503 + 7) >>> 0) % 100 < 12;
      if (p.pers && p.pers.mal === undefined) {
        const h = (x: number) => (((p.id * x + 11) >>> 0) % 1000) / 1000;
        p.pers.mal = Math.round(Math.max(3, Math.min(97, 50 + (h(2654435761) + h(40503) + h(97) - 1.5) * 45)));
      }
    });
    // Run after older migrations have supplied layups/acceleration/box out and position fields.
    // Keep earned/manual ratings; a legacy rating already above its ceiling cannot gain farther.
    if (!g.db.ratingCeilV) {
      Object.values(g.db.P).forEach((p: any) => {
        if (!p?.r || p.gone || p.retired) return;
        ensureIntg(p);
        if (!p.ceil) initCeil(p, p.pot ?? p.ovr, true);
        floorCeil(p);
      });
      g.db.ratingCeilV = 1;
    }
    assignNumbers(g.db.P, g.state.rosters, undefined, retiredNums(g.state.teams));
    g._rosterRef = g.state.rosters;
    if (recalibrateValue) {
      g.refreshPrices(g.state.rosters);
      g.refreshNorms(g.state);
      for (const year of Object.keys(g.db.cls || {})) {
        if (+year < g.Y || (+year === g.Y && g.state.phase === 'draft')) continue;
        const ids: number[] = g.db.cls[year];
        if (ids.some(id => !g.db.P[id]?.r || g.db.P[id].dr)) continue;
        ids.sort((a, b) => draftValue(g.db.P[b], g.db.P[b].pot) - draftValue(g.db.P[a], g.db.P[a].pot));
        ids.forEach((id, i) => {
          g.db.rank[id] = i + 1;
        });
      }
    }
    const twoWayRepair = repairAITwoWays(g, g.state);
    if (twoWayRepair) {
      g.state = { ...g.state, ...twoWayRepair };
      g._rosterRef = g.state.rosters;
    }
    g.state = archiveDashboardMail(g, g.state, true); // existing dashboard decisions also belong in the Mailbox
    snapOpening(g, g.state); // a baseline for year-over-year progress (older saves start it now)
    return g;
  }

  // Saves from the first version: estimated stats, the user's schedule only, a January start.
  private migrateV1() {
    const d = this.db,
      s = this.state;
    d.v = 2;
    d.firstSeason = 2027;
    d.lgRate = {};
    d.midStart = true;
    d.days = this.buildSchedule(s.teams.length);
    delete d.sched;
    const style = t => {
      if (!t.colors) Object.assign(t, teamStyle(t.abbr));
    };
    d.teams.forEach(style);
    s.teams.forEach(style);
    (Object.values(d.P) as any[]).forEach(p => {
      p.stats = [];
      Object.assign(p, { gp: 0, min: 0, pts: 0, reb: 0, ast: 0, per: 0 });
    });
  }

  // Saves from before multi-team control: the user ran tid 0 and results were user-only.
  private migrateV2() {
    const s = this.state;
    s.managed = [0];
    s.me = 0;
    s.clubs = {};
    s.situ = s.situ || null;
    s.inbox = s.inbox || [];
    s.games = (s.results || []).map(r => ({
      day: r.day,
      h: r.home ? 0 : r.opp,
      a: r.home ? r.opp : 0,
      hp: r.home ? r.us : r.them,
      ap: r.home ? r.them : r.us,
    }));
    delete s.results;
  }

  // The save file is compacted (saveCodec.ts): the same data, lists stored as key list + rows.
  // A cheap snapshot envelope; worker postMessage clones it atomically before returning.
  saveSnapshot(): SaveData {
    if (this.dayInProgress) throw new Error('Finish the simulation day before taking a save snapshot.');
    const { C, ...db } = this.db;
    return { db, state: { ...this.state, ...TRANSIENT } };
  }
  toSave(): SaveData {
    const { db, state } = this.saveSnapshot();
    return { db: encodeDb(db, RATING_KEYS), state: encodeState(state) };
  }

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };
  getVersion = () => this.version;
  saveVersion = 0; // advances only for updates that can change persistent league data
  statsVersion = 0; // excludes only known presentation/proposed-trade changes
  // Optional, transient UI guard (watched-game leave confirmation). Never serialized.
  navigationGuard?: (patch: any) => boolean;

  // Same contract as React's class setState: an object patch or an updater returning one (or null for no change).
  setState(u: any, cb?: () => void) {
    // While a sim day is being played (it pauses now and then so the page stays responsive), anything that only changes
    // what you're looking at applies at once; anything else waits until the day is done (a fraction of a second), so it
    // can't run against a half-finished day or be overwritten by it (2026-11-24: it used to be dropped).
    if (this.dayInProgress && !this.applyingSimStep) {
      if (typeof u === 'function' || !u || !Object.keys(u).every(k => LIVE_VIEW_KEYS.has(k))) {
        this.afterDay.push([u, cb]);
        return;
      }
    }
    const patch = typeof u === 'function' ? u(this.state) : u;
    if (patch && this.navigationGuard && !this.navigationGuard(patch)) return;
    if (patch) {
      const prevNotices = this.state.notices,
        prevPhase = this.state.phase;
      this.state = { ...this.state, ...patch };
      // A new phase moves the calendar on (the lottery, the draft, free agency, camp, opening night): anyone
      // whose recovery is over by then is healthy, and the rest's games left follow the days (healCal).
      if (patch.phase && patch.phase !== prevPhase && this.db?.P && this.state.rosters && !['playin', 'playoffs'].includes(patch.phase)) {
        if (patch.phase !== 'regular')
          Object.values(this.state.rosters).forEach((ids: any) => ids.forEach((id: number) => delete this.db.P[id]?.ramp)); // the summer finishes every comeback
        const rosters = { ...this.state.rosters };
        if (this.healCal(this.state, rosters).length) {
          this.state.rosters = rosters;
          patch.rosters = rosters;
        }
      }
      // Nothing pops up: every notice goes straight to the Mailbox (s.mail, newest first, the last 250),
      // dated and numbered so the Mailbox tab can count what's new; unread mail holds the game (mailWaiting).
      if (patch.notices && patch.notices !== prevNotices && patch.notices.length && !this.state.spectator) {
        const mail: any[] = this.state.mail || [],
          seen = new Set(mail.map((m: any) => m.id)),
          add = patch.notices.filter((n: any) => !seen.has(n.id));
        if (add.length) {
          let seq = this.state.mailSeq || 0;
          const date = txDate(this, this.state);
          this.state.mail = [...add.map((n: any) => ({ ...n, season: this.Y, date, seq: ++seq })).reverse(), ...mail].slice(0, 250);
          this.state.mailSeq = seq;
        }
        this.state.notices = [];
      }
      if (['inbox', 'clubs', 'managed', 'me', 'spectator'].some(k => Object.hasOwn(patch, k)))
        this.state = archiveDashboardMail(this, this.state);
      if (patch.rosters && this.db?.P) {
        const prev = this._rosterRef || {},
          ch = Object.keys(patch.rosters)
            .map(Number)
            .filter(t => patch.rosters[t] !== prev[t]);
        assignNumbers(this.db.P, patch.rosters, ch, retiredNums(this.state.teams));
        for (const tid of ch)
          for (const id of prev[tid] || []) {
            const p = this.db.P[id];
            if (p?.tradeStatus?.tid === tid && !patch.rosters[tid]?.includes(id)) delete p.tradeStatus;
          }
        this._rosterRef = patch.rosters;
      }
      // A share of several teams' picks is always the pick it would be if the season ended today (pickPools.ts); during a
      // long sim, only at its end.
      if (this.state.pools?.length && !this.state.simming && Object.keys(patch).some(k => SEAT_KEYS.has(k)))
        this.state.assets = seatPools(this, this.state);
      this.version++;
      if (!Object.keys(patch).every(k => NAVIGATION_KEYS.has(k) || (['extYears', 'extAmt', 'extMsg'].includes(k) && patch[k] == null)))
        this.saveVersion++;
      if (!Object.keys(patch).every(k => STATS_VIEW_KEYS.has(k) || (['extYears', 'extAmt', 'extMsg'].includes(k) && patch[k] == null)))
        this.statsVersion++;
      // Editing statistics can leave the same game counts; drop PER context and player indices too.
      if ('gv' in patch || 'tstatsHist' in patch || 'tstats' in patch) {
        this.perCache.clear();
        if ('gv' in patch) this.seasonDirty();
      }
      // During a multi-day sim the screen redraws after a simulated day only when enough time has passed since the last
      // redraw (emitGap: a second or more, longer for a screen that's slow to draw, so redrawing costs the sim only a few
      // percent); anything you do yourself (a click, opening a page) redraws at once.
      const now = Date.now();
      if (this.quiet && this.simPatch && (this.pooledRun || now - this.lastEmit < this.emitGap())) this.pendingEmit = true;
      else {
        this.lastEmit = now;
        this.pendingEmit = false;
        this.listeners.forEach(l => l());
      }
    }
    if (cb) cb();
  }
  private quiet = false;
  private lastEmit = 0;
  private pendingEmit = false;
  private simPatch = false; // the setState in progress is a simulated day's result (throttled redraws)
  private afterDay: [any, (() => void) | undefined][] = []; // changes made while a day was being played, applied after it
  // How long the screen takes to redraw (ms, smoothed; App.tsx reports it after every redraw).
  renderMs = 0;
  noteRender(ms: number) {
    if (!(ms >= 0) || ms > 10000) return;
    this.renderMs = this.renderMs ? this.renderMs * 0.7 + ms * 0.3 : ms;
  }
  emitGap() {
    return Math.max(Game.EMIT_MIN, Math.min(Game.EMIT_MAX, this.renderMs * Game.EMIT_K));
  }
  // Redraws during a sim: at least EMIT_MIN ms apart and EMIT_K × what React's part of a redraw costs (the browser's layout
  // and paint come on top, about as much again), at most EMIT_MAX. Measured 2026-11-24 in a production build, two
  // simulated months per screen: time not spent playing games was 3–8% (Dashboard 3%, League stats 5%, League leaders
  // 7–8%) against 2–7% with the frozen copy it replaced; with EMIT 300 / K 10 it was 6–20%.
  static EMIT_MIN = 1000;
  static EMIT_MAX = 4000;
  static EMIT_K = 60;
  private flushAfterDay() {
    const q = this.afterDay;
    this.afterDay = [];
    q.forEach(([u, cb]) => this.setState(u, cb));
  }
  // Mail you haven't read (new Mailbox items, an unopened owner letter) holds the game: no sims, no next
  // phase, until you open the Mailbox. Not in Spectator Mode.
  // What holds the sim (s.mailStop, Settings → Mail stops the sim, 2026-12-05): by default only unread mail that
  // needs your answer (a live trade offer, an agent's call, a player's request, an owner's question or payroll order), a
  // league punishment (m.stop, realEvents.ts) and the owner's year-end letter; 'all' stops for every new message, 'none' for nothing.
  mailWaiting(s = this.state): number {
    if (s.spectator || s.mailStop === 'none') return 0;
    const unread = Math.max(0, (s.mailSeq || 0) - (s.mailRead || 0)),
      letter = s.letterUnread ? 1 : 0;
    if (s.mailStop === 'all' || !unread) return unread + letter;
    let n = 0;
    for (const m of s.mail || []) if ((m.seq || 0) > (s.mailRead || 0) && this.mailNeedsAnswer(s, m)) n++;
    return n + letter;
  }
  mailNeedsAnswer(s: any, m: any): boolean {
    if (m.offerId) return (s.inOffers || []).some((o: any) => o.id === m.offerId);
    if (m.callId) return (s.agentCalls || []).some((c: any) => c.id === m.callId);
    if (m.reqPid != null || m.stop) return true;
    if (m.inboxItem) {
      const live = this.clubOf(s, m.inboxTid)?.inbox?.find((x: any) => x.mailId === m.id) || m.inboxItem;
      return !live.done || (live.kind === 'mandate' && !live.resolved);
    }
    return false;
  }
  private stopReq = false;
  stopSim() {
    this.stopReq = true;
    this.specStop = true;
  }
  // Spectator Mode (spectator.ts): the AI runs every team; the driver runs the season toward a goal.
  spectating = false;
  specStop = false;
  specLabel = '';
  enterSpectator() {
    enterSpectator(this);
  }
  manageTeam(tid: number) {
    manageTeam(this, tid);
  }
  spectate(goal: SpecGoal) {
    return spectate(this, goal);
  }
  private flushEmit() {
    this.quiet = false;
    if (this.pendingEmit) {
      this.pendingEmit = false;
      this.lastEmit = Date.now();
      this.listeners.forEach(l => l());
    }
  }

  get CAP() {
    return this.db.caps.CAP;
  }
  get MINP() {
    return this.db.caps.MINP;
  }
  get TAX() {
    return this.db.caps.TAX;
  }
  get AP1() {
    return this.state?.capEasy || this.state?.easyContracts ? this.db.caps.AP2 : this.db.caps.AP1;
  } // cap easy mode and easy contracts: no 1st apron
  get AP2() {
    return this.db.caps.AP2;
  }
  get VMIN() {
    return this.db.caps.VMIN;
  }
  get MLE() {
    return this.db.caps.MLE;
  }
  get MAXC() {
    return this.db.caps.MAXC;
  }

  // World-generation randomness comes from the saved seed stream; game results use Math.random.
  rnd() {
    return nextRandom(this.db);
  }
  wpick(o) {
    const e: [string, any][] = Object.entries(o) as [string, any][];
    let t = e.reduce((a, x) => a + x[1], 0) * this.rnd();
    for (const [k, w] of e) {
      t -= w;
      if (t <= 0) return k;
    }
    return e[0][0];
  }

  // Faces mix in the league's seed (the same id looks different in every league) and resemble a
  // relative: his father, or without one in the league, his eldest brother. A birthday redraws him
  // (grey, hairline, lines).
  face(pid) {
    const c = this.faceCache[pid],
      p = this.db.P[pid];
    if (c && c.age?.years === (p?.age ?? 25)) return c;
    return (this.faceCache[pid] = makeFace(p || { id: pid }, this.db.seed | 0, p ? this.kinFace(p, 0) : undefined));
  }
  private kinFace(p, depth) {
    const P = this.db.P,
      fam = p.family || [];
    if (depth > 3 || !fam.length) return undefined;
    const k =
      fam.find(x => x.rel === 'father' && P[x.pid]) ||
      fam.filter(x => x.rel === 'brother' && P[x.pid] && x.pid < p.id).sort((a, b) => a.pid - b.pid)[0];
    return k ? makeFace(P[k.pid], this.db.seed | 0, this.kinFace(P[k.pid], depth + 1)) : undefined;
  }
  resetFace(pid) {
    delete this.faceCache[pid];
    (this.db.P[pid]?.family || []).forEach(x => delete this.faceCache[x.pid]);
  }
  // God Mode: a fresh set of ratings around his overall, shaped by his position (height stays).
  randomRatings(p) {
    const o = p.ovr;
    RATING_KEYS.forEach(k => {
      if (k !== 'hgt') {
        const v = this.cl(o + (BIAS[p.grp]?.[k] || 0) + (Math.random() - 0.5) * 22, 4, 99);
        p.r[k] = Math.round(softTop(v));
      }
    });
    deriveDefense(p, () => Math.random() - 0.5);
    syncOvr(p);
  }
  // God Mode: a player now represents another country. Heritage, look and name follow it.
  renationalize(p, code, withName = true) {
    const C = this.db.C;
    if (!C[code]) return null;
    const undo = {
      pid: p.id,
      rep: p.rep,
      her: p.her,
      race: p.race,
      heritage: p.heritage,
      mix: p.mix,
      tribe2: p.tribe2,
      familyFirst: p.familyFirst,
      name: p.name,
      native: p.native,
      first: p.first,
      last: p.last,
      nativeFirst: p.nativeFirst,
      nativeLast: p.nativeLast,
    };
    // Eligibility isn't touched: you manage it yourself on the player's profile.
    p.rep = C[code].repAs || code; // tribal nations: heritage and name change, he still represents the U.S.
    p.her = code;
    const nm = randomName(code);
    p.race = nm.race;
    p.heritage = nm.heritage;
    delete p.mix;
    delete p.tribe2;
    this.resetFace(p.id);
    if (withName) {
      const { race, heritage, ...name } = nm;
      void race;
      void heritage;
      Object.assign(p, name);
    }
    return undo;
  }
  // Jersey in the team's colors; free agents and prospects wear grey.
  // Faces are drawn once per look (face + team colors) and reused: drawing them is slow.
  private faceElCache = new WeakMap<object, Map<string, any>>(); // per face (replaced when the face changes) and team colors
  // With a team, the jersey carries its nickname and his number with that team (the one he wears now, else
  // his last there).
  faceEl(pid, tid) {
    const p = this.db.P[pid];
    if (p?.faceImg)
      return createElement('img', {
        src: p.faceImg,
        alt: '',
        style: { width: '100%', height: '100%', objectFit: 'cover', display: 'block' },
      });
    // Older leagues without an explicit preference also use official headshots by default.
    if (p?.rl) return realPortrait(officialHeadshot(p.name) ?? collegeHeadshot(p.espn), p.photo, this.state?.officialHeadshots !== false);
    const t = tid >= 0 && this.state?.teams[tid],
      f = this.face(pid),
      cols = t && t.colors ? t.colors : undefined;
    const label = t ? { name: t.name, num: p ? numsWith(p, tid)[0] : undefined } : undefined,
      key = (cols ? cols.join() : '') + '|' + (label ? label.name + '#' + (label.num ?? '') : '');
    let m = this.faceElCache.get(f);
    if (!m) {
      m = new Map();
      this.faceElCache.set(f, m);
    }
    let el = m.get(key);
    if (!el) {
      el = faceSvg(f, cols, label);
      m.set(key, el);
    }
    return el;
  }
  downloadFaces() {
    const out = (Object.values(this.db.P) as any[]).map((p: any) => ({
      id: p.id,
      name: p.name,
      heritage: this.db.C[p.her].n,
      face: this.face(p.id),
    }));
    const url = URL.createObjectURL(new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'faces.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // `real`: real players from a roster file take the rosters' place (realRoster.ts); without it nothing here changes.
  makeDB(seed: number, specs?: TeamSpec[], real?: RealRoster) {
    const db: any = (this.db = {
      v: 2,
      ovrV: 1,
      askV: 2,
      ten4: 1,
      hwV: 1,
      tenAuto: 1,
      perrV: 1,
      hgtV2: 1,
      iqV: 8,
      ovrW: ovrWeights(),
      retAgeV: 1,
      dyV: 1,
      rebV: 1,
      seed,
      rs: seed,
      nid: 1,
      P: {},
      C: countries(),
      caps: { ...CAPS0, ...(real ? { TAX: 200.4 } : {}) }, // (the tax line is the only one of the season's real numbers that differs)
      capYear: 2027,
      firstSeason: 2027,
      lgRate: {},
    });
    const rnd = () => this.rnd(),
      cl = this.cl,
      pick = a => a[Math.floor(rnd() * a.length)];
    const P = db.P,
      NP = namePools(),
      CLUBS = clubs(),
      W_NBA = natDefault();
    const mk = (base, age, Wt, cls, forceGrp?) => this.mkPlayer(base, age, Wt, cls, forceGrp);
    // The default 30 clubs, or the list from the start screen's Teams editor (TeamSpec, data/world.ts)
    // (with real players: the game's teams in the NBA's cities, data/realTeams.ts)
    const teams: any[] = (real ? realTeamSpecs() : specs && specs.length ? specs : defaultTeamSpecs()).map((t, i) => ({
      tid: i,
      region: t.region,
      name: t.name,
      abbr: t.abbr,
      conf: t.conf,
      div: t.div,
      str: 45 + rnd() * 12,
      mkt: t.mkt ?? 1,
      ...(t.colors ? { colors: t.colors, icon: t.icon || 'Circle' } : teamStyle(t.abbr)),
      ...(t.logoStyle ? { logoStyle: t.logoStyle } : {}),
      seq: [],
      w: 0,
      l: 0,
      hw: 0,
      hl: 0,
      rw: 0,
      rl: 0,
    }));
    teams.forEach((t, i) => {
      t.owner = pick(NP.us.f) + ' ' + pick(OWNER_SURNAMES);
      t.arch = pick(OWNER_ARCHETYPES);
      t.gm = pick(NP.us.f) + ' ' + pick(NP.us.l);
    });
    if (real?.staff)
      realOffices(teams, real.staff); // the teams' real owners and general managers (realStaff.ts)
    else placeNamedOwners(teams, undefined, rnd); // Panny Macquiao, Mao Ying, Tanner Matthews and the Aurelian fund, each at a random club (owners.ts)
    realign(teams).forEach((x, i) => Object.assign(teams[i], x)); // conferences by geography (data/geo.ts): west or east of Lebanon, Kansas
    const rosters = {};
    // Team situations, like the real league: contenders built on veteran stars, good teams, capped-out
    // teams paying above-average starters with no young stars and no room (think Sacramento), the
    // middle, rebuilders with young high-ceiling prospects, and hopeless teams: bad, no young talent,
    // bad contracts. Ages follow ratings: young stars are rare, most 20–22-year-olds are still raw.
    const KIND: [string, number, number, number][] = [
      ['contender', 5, 54, 56.5],
      ['good', 6, 51.5, 54],
      ['capped', 4, 50, 52.5],
      ['middling', 4, 48, 51],
      ['rebuild', 6, 46, 48.5],
      ['hopeless', 5, 45, 47.5],
    ];
    const kinds = KIND.flatMap(([k, n]) => Array(n).fill(k));
    for (let i = kinds.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [kinds[i], kinds[j]] = [kinds[j], kinds[i]];
    }
    const ageFor = (kind: string, k: number, base: number) => {
      const x = rnd(),
        star = base >= 58;
      const pYoung =
        (kind === 'rebuild'
          ? k < 5
            ? 0.45
            : 0.35
          : kind === 'contender'
            ? 0.08
            : kind === 'capped'
              ? 0.04
              : kind === 'hopeless'
                ? 0.1
                : kind === 'good'
                  ? 0.15
                  : 0.2) * (star && kind !== 'rebuild' ? 0.3 : 1);
      const pOld = kind === 'contender' || kind === 'capped' || kind === 'hopeless' ? (k < 6 ? 0.3 : 0.35) : 0.15;
      if (x < pYoung) return 20 + Math.floor(rnd() * 3);
      if (x < pYoung + pOld) return 31 + Math.floor(rnd() * 5);
      return star ? 25 + Math.floor(rnd() * 6) : 23 + Math.floor(rnd() * 8);
    };
    const buildRoster = (t: any, ti: number, str?: number) => {
      const kind = kinds[ti % kinds.length],
        K = KIND.find(x => x[0] === kind)!;
      t.kind = kind;
      t.str = str ?? K[2] + rnd() * (K[3] - K[2]);
      // Keep recognizable team tiers without concentrating every strong reserve on a few clubs.
      const rosterStrength = 50 + 0.56 * (t.str - 50);
      const slots = ['G', 'G', 'G', 'G', 'G', 'W', 'W', 'W', 'W', 'B', 'B', 'B', 'B', 'B'];
      for (let i = slots.length - 1; i > 0; i--) {
        const j = Math.floor(rnd() * (i + 1));
        [slots[i], slots[j]] = [slots[j], slots[i]];
      }
      const ps: any[] = [];
      let young8 = 0; // raw 20–22-year-olds among a rebuilding team's top eight (REBUILD_YOUNG)
      for (let k = 0; k < 14; k++) {
        // 2026-10-17: the shape a league settles into after a few seasons, so a new league doesn't drift: 2.2 a slot to
        // the 8th man, 0.9 a slot to the 11th (about 44, NBA-level bench), then 3.5 a slot for the last three (raw
        // young players and fringe guys, down to about 33). It was 2.2 a slot all the way, a deep bench of 33–42.
        let base =
          rosterStrength + 12 - Math.min(k, 7) * 2.2 - Math.max(0, Math.min(k, 10) - 7) * 0.4 - Math.max(0, k - 10) * 4 + (rnd() - 0.5) * 6;
        // Real superstars (75+): contenders and good teams build around one; capped-out and hopeless teams don't have one.
        if (k === 0) base += ({ contender: 9, good: 7, middling: 5, rebuild: 3, capped: 2, hopeless: 0 } as any)[kind] + rnd() * 5;
        if (k === 1 && (kind === 'contender' || kind === 'good')) base += 2 + rnd() * 3;
        // 2026-11-08: a star-level starting player isn't a rookie (new leagues had 65–68-overall 21-year-olds, who scored
        // 25–31 points in their "rookie" season; real rookies top out near 60): from a raw 66 he's at least 23, from 70, 24.
        let age = Math.max(ageFor(kind, k, base), base >= 70 ? 24 : base >= 66 ? 23 : 0);
        // 2026-11-27: at most REBUILD_YOUNG raw kids in a rebuilding team's top eight. With more, the weakest new team
        // started 5–7 points of team rating below the league (a settled league's weakest is 2–5) and won 9–12 games.
        if (kind === 'rebuild' && k < 8 && age <= 22 && young8++ >= Game.REBUILD_YOUNG) age = 23 + Math.floor(rnd() * 5);
        if (age <= 22) base -= (23 - age) * 2.5; // still raw at 20–22
        const p = mk(base, age, W_NBA, 0, slots[k]);
        // Rebuilders' kids have real ceilings; the hopeless team's don't.
        if (age <= 22) {
          p.pot = Math.max(
            p.ovr,
            Math.round(kind === 'rebuild' ? p.ovr + 10 + rnd() * 16 : kind === 'hopeless' ? p.ovr + 3 + rnd() * 6 : p.pot),
          );
          initCeil(p, p.pot);
          refreshPot(p);
        }
        // Capped-out teams overpaid their starters on long deals; hopeless teams carry a couple of bad contracts.
        if ((kind === 'capped' && k < 6 && age >= 25) || (kind === 'hopeless' && age >= 28 && rnd() < 0.35)) {
          p.amt = Math.min(this.MAXC, p.amt * (1.35 + rnd() * 0.25) + 4);
          p.exp = Math.max(p.exp, 2029 + Math.floor(rnd() * 2));
        }
        ps.push(p);
      }
      ps.sort((a, b) => b.ovr - a.ovr);
      rosters[t.tid] = ps.map(p => p.id);
    };
    if (real) this.rlNames = new Set([...real.players, ...(real.prospects || [])].map(h => h.first + ' ' + h.last));
    const seated = real ? seatReal(this, real, teams, rosters) : null;
    if (!real) teams.forEach((t, ti) => buildRoster(t, ti));
    // 2026-11-27: no new team starts more than ROSTER_FLOOR points of team rating below the league. A roster that does
    // (the draws went badly: a weak team type, several raw kids, a low star) is made again a little stronger, up to three
    // times. Before, the weakest new team averaged 4.8 below (as low as 7.1; a settled league's is 2–5) and a new
    // league's first season had a 9-win team about one time in eight.
    for (let pass = 0; pass < 3 && !real; pass++) {
      const rate = (tid: number) => teamRating(P, rosters[tid]),
        avg = teams.reduce((a, t) => a + rate(t.tid), 0) / teams.length;
      const low = teams.filter(t => rate(t.tid) - avg < -Game.ROSTER_FLOOR);
      if (!low.length) break;
      low.forEach(t => {
        const short = -Game.ROSTER_FLOOR - (rate(t.tid) - avg);
        rosters[t.tid].forEach((id: number) => delete P[id]);
        buildRoster(t, teams.indexOf(t), t.str + (short + 0.3) / 0.56); // a roster's level moves 0.56 a point of strength
      });
    }
    // About 90 unsigned players at any time in season, like the NBA's pool of veterans, CCP
    // call-up candidates and undrafted players: a few useful vets, the rest end-of-bench types.
    const fa: any[] = [...(seated?.fa || [])];
    // (with real players, made-up ones fill the end of the pool)
    if (real) for (let k = fa.length; k < 90; k++) fa.push(mk(34 + rnd() * 6, 22 + Math.floor(rnd() * 8), W_NBA, 0).id);
    else
      for (let k = 0; k < 90; k++)
        fa.push(mk(k < 5 ? 54 + rnd() * 6 : k < 25 ? 47 + rnd() * 8 : 38 + rnd() * 12, 22 + Math.floor(rnd() * 13), W_NBA, 0).id);
    // Players abroad (2026-10-28): a mix, like the real pool. [how many, ages, overall, NBA years, share drafted]
    //   flamed out after a season or two · never made an NBA team · had a few chances in their mid-to-late 20s ·
    //   a year or two in the league, then years abroad · veterans finishing their careers there
    const os: any[] = [],
      AB: [number, number, number, number, number, number, number, number][] = [
        [6, 22, 25, 41, 50, 1, 2, 0.7],
        [7, 22, 26, 40, 52, 0, 0, 0.1],
        [6, 26, 29, 45, 53, 3, 5, 0.75],
        [5, 28, 32, 46, 55, 1, 2, 0.55],
        [6, 32, 35, 44, 53, 3, 10, 0.65],
      ];
    // With real players (2026-12-24): the NBA players who went abroad, at the clubs they signed with, and a few made-up players of
    // each kind, no better than they are, for the places left (the pool is cut to OVERSEAS_MAX every summer).
    (seated?.abroad || []).forEach(([id, club]) => {
      this.sendAbroad(P[id], rnd, club);
      os.push(id);
    });
    const few = os.length ? Math.max(0, Math.ceil((OVERSEAS_MAX - os.length) / AB.length)) : Infinity;
    AB.forEach(([n, a0, a1, o0, o1, y0, y1, dp]) => {
      for (let k = 0; k < Math.min(n, few); k++) {
        const age = a0 + Math.floor(rnd() * (a1 - a0 + 1)),
          p = mk(few < n ? 36 + rnd() * 8 : o0 + rnd() * (o1 - o0), age, W_NBA, 0);
        p.yos0 = y0 + Math.floor(rnd() * (y1 - y0 + 1));
        p.dr = rnd() < dp ? { rd: 2, pick: 1 } : null; // (draft slots are dealt out below)
        this.sendAbroad(p, rnd);
        os.push(p.id);
      }
    });
    const cls: Record<number, number[]> = { 2027: [], 2028: [], 2029: [] };
    for (let k = 0; k < 105; k++) {
      const p = this.mkProspect(29 + rnd() * 14, 2027, 0, W_NBA);
      p.pot = this.prospectPot(p, rnd);
      cls[2027].push(p.id);
    }
    if (real?.prospects) seatProspects(this, real.prospects, cls[2027], rnd); // the real class takes their places (realDraft.ts)
    for (let k = 0; k < 100; k++) {
      const p = this.mkProspect(25 + rnd() * 11, 2028, 1, W_NBA);
      p.pot = this.prospectPot(p, rnd);
      cls[2028].push(p.id);
    }
    for (let k = 0; k < 100; k++) {
      const p = this.mkProspect(22 + rnd() * 10, 2029, 2, W_NBA);
      p.pot = this.prospectPot(p, rnd);
      cls[2029].push(p.id);
    }
    (Object.values(P) as any[])
      .filter(p => p.cls)
      .forEach(p => {
        p.exp = p.cls + 3;
      });
    // Real draft slots for today's players: each past class gets unique picks 1–60
    // (best prospects first, with some noise); the rest went undrafted.
    const byYear: Record<number, any[]> = {};
    // With real players, the real drafts stand: nobody made up takes a slot in one.
    if (real) (Object.values(P) as any[]).forEach(p => !p.cls && !p.rl && ((p.dr = null), (p.rookie = false)));
    (Object.values(P) as any[]).filter(p => !p.cls && !p.rl && p.dr).forEach(p => (byYear[p.draft] = byYear[p.draft] || []).push(p));
    Object.values(byYear).forEach(ps =>
      ps
        .map(p => ({ p, k: p.pot + rnd() * 14 }))
        .sort((a, b) => b.k - a.k)
        .forEach(({ p }, i) => {
          p.dr = i < 60 ? { rd: i < 30 ? 1 : 2, pick: (i % 30) + 1 } : null;
          p.rookie = !!p.dr && p.dr.rd === 1 && 2026 - p.draft <= 3;
          if (p.rookie) p.exp = Math.max(2027, p.draft + 4);
        }),
    );
    // Scale contracts so the average payroll sits near $172M, then pull every team
    // between the salary floor and the 2nd apron (real payrolls cluster there).
    const tot = Object.values(rosters).reduce((a: number, ids: any) => a + ids.reduce((x, id) => x + P[id].amt, 0), 0) as number;
    const sf = (172 * teams.length) / tot;
    Object.values(P).forEach((p: any) => {
      p.amt *= sf;
    });
    // First-round picks still on their rookie deals are paid on the rookie scale, not by rating.
    Object.values(P).forEach((p: any) => {
      if (p.rookie && p.dr) p.amt = (this.rookieAmt(Math.min(30, p.dr.pick)) * CAPS0.CAP) / 165;
    });
    Object.values(rosters).forEach((ids: any) => {
      const vet = ids.filter(id => !P[id].rookie),
        fixed = ids.filter(id => P[id].rookie).reduce((x, id) => x + P[id].amt, 0),
        pay = vet.reduce((x, id) => x + P[id].amt, 0) + fixed,
        tgt = pay < CAPS0.MINP + 2 ? CAPS0.MINP + 2 + rnd() * 14 : pay > CAPS0.AP2 ? CAPS0.AP2 - 2 - rnd() * 10 : pay;
      if (tgt !== pay && pay > fixed) vet.forEach(id => (P[id].amt *= (tgt - fixed) / (pay - fixed)));
    });
    (Object.values(P) as any[]).forEach(p => {
      p.amt = +cl(p.amt, p.age <= 22 ? 1.35 : 2.44, this.MAXC).toFixed(1);
      p.ask = +Math.max(2.44, p.amt * (p.mood === 'Eager' ? 0.9 : p.mood === 'Reluctant' ? 1.25 : 1)).toFixed(1);
    });
    if (real) this.db.real = 1;
    if (real) realContracts(this, rosters); // the real contracts, after everyone made up is paid
    // Families. Former players from before the league's records (fathers for future sons),
    // then brothers and sons among today's players and prospects at real NBA rates.
    for (let k = 0; k < 60; k++) {
      const p = mk(44 + rnd() * 26, 40 + Math.floor(rnd() * 22), W_NBA, 0);
      p.retired = {
        season: 2026 - Math.floor(rnd() * Math.max(1, p.age - 35)),
        age: 34 + Math.floor(rnd() * 5),
        tid: -1,
        why: 'Retired',
        legacy: true,
      };
      p.draft = 2026 - (p.age - 21);
      legacyCareer(p, rnd);
    }
    {
      const used = new Set((Object.values(P) as any[]).filter(p => p.dr && !p.legacy).map(p => p.draft + '-' + p.dr.rd + '-' + p.dr.pick));
      (Object.values(P) as any[])
        .filter(p => p.legacy)
        .forEach(p => {
          if (!p.dr) return;
          let n = 1 + Math.floor(rnd() * 40);
          for (let k = 0; k < 60 && used.has(p.draft + '-' + (n <= 30 ? 1 : 2) + '-' + (((n - 1) % 30) + 1)); k++) n = (n % 60) + 1;
          p.dr = { rd: n <= 30 ? 1 : 2, pick: ((n - 1) % 30) + 1 };
          used.add(p.draft + '-' + p.dr.rd + '-' + p.dr.pick);
        });
    }
    const st0 = { rosters, fa, overseas: os };
    db.cls = cls;
    const everyone = [...Object.values(rosters).flat(), ...fa, ...os, ...cls[2027], ...cls[2028], ...cls[2029]] as number[];
    everyone.forEach(id => {
      const p = P[id];
      if (p.family || p.rl) return;
      if (!maybeSon(this, p, rnd) && rnd() < BROTHER_RATE / 2) maybeBrother(this, { ...st0, rosters }, p, rnd, true);
    });
    const rank = {};
    Object.keys(cls).forEach(y => {
      cls[y].sort((a, b) => draftValue(P[b], P[b].pot) - draftValue(P[a], P[a].pot));
      cls[y].forEach((id, i) => (rank[id] = i + 1));
    });
    const order = teams
      .slice()
      .sort((a, b) => a.w - b.w || b.l - a.l)
      .map(t => t.tid);
    // Everybody's own picks; with real players, whoever really has them (realPicks.ts).
    const assets: any[] = [2027, 2028, 2029].flatMap(yr => newPicks(null, !!real, yr, teams)).sort((a, b) => a.yr - b.yr || a.rd - b.rd);
    for (let k = 0; k < 10 && !real; k++) {
      const a = pick(assets.filter(x => x.owner === x.orig && x.orig !== 0));
      a.owner = 1 + Math.floor(rnd() * (teams.length - 1)); // any other club (29 in the default league: unchanged)
    }
    if (!real) assets.find(a => a.yr === 2028 && a.rd === 2 && a.orig === 1).owner = 0;
    db.calendarV = 1;
    const days = this.buildSchedule(teams.length, rnd, true);
    const results: any[] = [];
    const BUD = {
      Coaching: [5, 40, 18, 0.5],
      Health: [3, 25, 10, 0.5],
      Facilities: [3, 30, 14, 0.5],
      Scouting: [1, 12, 4, 0.25],
      Tickets: [35, 450, 118, 1],
    };
    const lg = {};
    (Object.entries(BUD) as [string, any][]).forEach(([k, [mn, mx, df]]) => {
      lg[k] = [];
      for (let i = 0; i < 29; i++) lg[k].push(+cl(df * (0.55 + rnd() * 0.9), mn, mx).toFixed(1));
    });
    Object.assign(db, { os, teams, rosters, fa, cls, rank, order, assets, days, results, lg, BUD, sf });
    this.initContracts(rosters, rnd);
    return db;
  }

  bio(Wt) {
    const rnd = () => this.rnd(),
      pick = a => a[Math.floor(rnd() * a.length)],
      wpick = o => this.wpick(o);
    const C = this.db.C,
      NP = namePools();
    const her = wpick(Wt);
    let born = her,
      raised = her;
    const x = rnd();
    if (her === 'SS') {
      if (x < 0.65) {
        born = 'KE';
        raised = pick(['AU', 'AU', 'US', 'CA']);
      } else if (x < 0.8) {
        born = 'US';
        raised = 'US';
      }
    } else if (DIAS.includes(her) && x < 0.3) {
      born = pick(['US', 'US', 'CA']);
      raised = born;
    } else if (['NG', 'SN', 'CM', 'ML', 'CD'].includes(her) && x < 0.8) {
      raised = x < 0.55 ? 'US' : pick(['FR', 'ES']);
    } else if (her === 'US' && x < 0.04) {
      born = pick(['DE', 'IT', 'JP']);
    } else if (C[her].eu && x < 0.1) {
      raised = 'US';
    } else if (her === 'CA' && x < 0.15) {
      raised = 'US';
    }
    // Heritage group by the country's population shares: it sets the name and the look.
    const grp = pickGroup(her, rnd),
      nm = grp ? nameFromGroup(her, grp, rnd) : null;
    let race = nm ? nm.race : deepenLook(wpick(C[her].race), her, undefined, rnd);
    const amer = (born === 'US' || born === 'CA') && born !== her && rnd() < 0.35,
      pk = amer ? 'us' : C[her].pool,
      np = NP[pk] || NP.us;
    const f = pick(np.f),
      l = pick(np.l);
    const elig: any[] = [],
      add = (c, why) => {
        if (!elig.find(e => e.c === c)) elig.push({ c, why });
      };
    if (born === her) add(born, 'citizen by birth');
    else if (C[born].soli) add(born, 'born there');
    if (her !== born) add(her, 'through parents');
    if (raised !== born && raised !== her) add(raised, 'naturalized');
    // Native American: born in a tribal nation, a U.S. citizen, and eligible only for the United States.
    if (her === 'XN') {
      elig.length = 0;
      add('US', 'U.S. citizen (tribal nation)');
    }
    let rep = elig[0].c;
    if (elig.length > 1) rep = her === 'SS' ? 'SS' : born === 'US' || born === 'CA' ? (rnd() < 0.6 ? her : born) : pick(elig).c;
    const NM = nativeMaps();
    let native = '',
      disp = np.lf ? l + ' ' + f : f + ' ' + l;
    if (pk === 'cn') {
      native = NM.cn[l] + NM.cn[f];
      disp = NM.cnT[l] + ' ' + NM.cnT[f];
    } else if (pk === 'kr') native = NM.kr[l] + NM.kr[f];
    else if (pk === 'jp') native = NM.jp[l] + ' ' + NM.jp[f];
    else if (pk === 'gr' || pk === 'ge' || pk === 'il') native = NM[pk][f] + ' ' + NM[pk][l];
    else if (pk === 'rs' && ['RS', 'ME', 'BA'].includes(her)) native = cyr(f) + ' ' + cyr(l);
    // Born in North America to immigrant parents: about a third get an American first name
    // and keep the family surname (the way Okafor or Achiuwa did).
    let amerFirst = '';
    // Born outside his heritage country, in one that writes names another way (an American of Lebanese
    // descent): his name is written the local way, without the native script.
    if (nm && nm.native && born !== her && !scriptOk(born, nm.script)) Object.assign(nm, { native: '', nativeFirst: '', nativeLast: '' });
    if (nm && amer) {
      amerFirst = americanFirst(race, rnd);
      disp = amerFirst + ' ' + nm.last;
      native = '';
    } else if (nm) {
      disp = nm.name;
      native = nm.native;
    }
    const nmx =
      nm && amer
        ? { first: amerFirst, last: nm.last, nativeFirst: '', nativeLast: '', familyFirst: false, nOrder: 'fl', nSep: ' ' }
        : nm
          ? {
              first: nm.first,
              last: nm.last,
              nativeFirst: nm.nativeFirst,
              nativeLast: nm.nativeLast,
              familyFirst: nm.familyFirst,
              nOrder: nm.nOrder,
              nSep: nm.nSep,
            }
          : { first: f, last: l, nativeFirst: '', nativeLast: '', familyFirst: false, nOrder: 'fl', nSep: ' ' };
    // Native American: some belong to two tribal nations (like Kiowa and Cherokee), and many are
    // mixed race, often born and raised off the reservation anywhere in the U.S.
    const extra: any = {};
    let who: any = { disp, native, nmx };
    if (her === 'XN' && nm) {
      if (rnd() < TWO_TRIBES_SHARE) {
        const t = pickGroup('XN', rnd);
        if (t && t.k !== nm.heritage) extra.tribe2 = t.k;
      }
      if (rnd() < MIXED_NATIVE_SHARE) {
        const q: any = { ...nmx };
        applyNativeMix(q, wpick(Object.fromEntries(Object.entries(NATIVE_MIX).map(([k, v]) => [k, v.w]))), rnd);
        extra.mix = q.mix;
        race = q.race;
        if (rnd() < 0.7) {
          born = 'US';
          raised = 'US';
        }
        who = {
          disp: q.name,
          native: '',
          nmx: { first: q.first, last: q.last, nativeFirst: '', nativeLast: '', familyFirst: false, nOrder: 'fl', nSep: ' ' },
        };
      }
    }
    const towns =
      born === 'XN' && nm?.heritage
        ? [...(TRIBE_TOWNS[nm.heritage] || []), ...(extra.tribe2 ? TRIBE_TOWNS[extra.tribe2] || [] : [])]
        : null;
    const near =
      extra.mix && born === 'US' && nm && rnd() < 0.6
        ? [...(TRIBE_CITIES[nm.heritage] || []), ...(extra.tribe2 ? TRIBE_CITIES[extra.tribe2] || [] : [])]
        : null;
    return {
      her,
      born,
      raised,
      race,
      name: who.disp,
      native: who.native,
      heritage: nm?.heritage,
      ...extra,
      ...who.nmx,
      elig,
      rep,
      city: pick(towns && towns.length ? towns : near && near.length ? near : C[born].cities),
    };
  }
  pipe(raised, cls) {
    const rnd = () => this.rnd(),
      pick = a => a[Math.floor(rnd() * a.length)];
    const C = this.db.C,
      CLUBS = clubs();
    const cc = CLUBS[raised];
    if (cls > 2027) {
      return youthBackground(raised, C, cc || [], rnd);
    }
    const cp = collegeRouteChance(raised, C);
    if (!cc || rnd() < cp) return { team: pickCollege(rnd), lg: 'NCAA', country: 'US' }; // spread over ~280 schools like the NBA's (world.ts pickCollege)
    const k = pick(cc);
    return { team: k[0], lg: k[1], country: raised };
  }
  // The names of a league's real players (2026-12-24): nobody made up gets one, or the free agents had a second Jalen Smith.
  rlNames: Set<string> | null = null;
  realNames() {
    if (!this.rlNames) this.rlNames = new Set(this.db.real ? (Object.values(this.db.P) as any[]).filter(p => p.rl).map(p => p.name) : []);
    return this.rlNames;
  }
  mkPlayer(base, age, Wt, cls, forceGrp?) {
    const rnd = () => this.rnd(),
      cl = this.cl,
      pick = a => a[Math.floor(rnd() * a.length)],
      wpick = o => this.wpick(o);
    const P = this.db.P,
      taken = this.realNames();
    let b = this.bio(Wt);
    for (let k = 0; k < 30 && taken.has(b.name); k++) b = this.bio(Wt);
    const [pos, grp] = forceGrp ? pick(POS.filter(x => x[1] === forceGrp)) : pick(POS);
    const raw = Math.round(cl(base, 22, 92)),
      ovr = Math.round(squeezeTop(raw)); // the top of the scale squeezed (potential.ts squeezeTop); pay and potential from the unsqueezed level
    const pot = Math.round(age < 23 ? raw + 4 + (23 - age) * 3 * (0.5 + rnd()) : age < 27 ? raw + rnd() * 5 : raw);
    const r: any = {},
      scoringShape = scoringProfile(grp, rnd);
    RATING_KEYS.forEach(k => {
      const v = cl(ovr + (BIAS[grp][k] || 0) + (scoringShape[k] || 0) + (rnd() - 0.5) * 22, 4, 99);
      r[k] = Math.round(softTop(v));
    }); // every rating thins out past 85 (ratings.ts softTop)
    const hIn = grp === 'G' ? 73 + Math.floor(rnd() * 5) : grp === 'W' ? 77 + Math.floor(rnd() * 4) : 81 + Math.floor(rnd() * 5);
    // Wingspan: NBA players average about 4 inches longer than their height, from −6 to +12.
    const wing = hIn + Math.round(cl((rnd() + rnd() + rnd() - 1.5) * 6 + 3.8, -6, 12));
    const p: any = {
      id: this.db.nid++,
      pos,
      grp,
      age,
      ovr,
      pot: Math.min(pot, 95),
      r,
      wing,
      hgt: Math.floor(hIn / 12) + '′' + (hIn % 12) + '″',
      wt: Math.round(hIn * 2.9 - 5 + rnd() * 25),
      amt: Math.min(this.MAXC, valueCurve(raw)),
      exp: 2027 + Math.floor(rnd() * 4),
      draft: Math.min(2026, 2026 - (age - 21)),
      mood: pick(['Eager', 'Open', 'Open', 'Reluctant']),
      from: this.pipe(b.raised, cls),
      cls,
      dr: (() => {
        if (cls) return null;
        // Undrafted by level (2026-11-14; was a flat 8%, which made 1 in 12 of today's starters and stars undrafted):
        // about a quarter of the fringe, 8% of bench players, under 2% of starters and stars (the VanVleet, Reaves rarity).
        const x = rnd(),
          pu = 0.012 + 0.26 / (1 + Math.exp((raw - 47) / 2.5));
        if (x < pu) return null;
        return (x - pu) / (1 - pu) < 0.76 ? { rd: 1, pick: 1 + Math.floor(rnd() * 30) } : { rd: 2, pick: 1 + Math.floor(rnd() * 30) };
      })(),
      nz: [rnd() - 0.5, rnd() - 0.5],
      gp: 0,
      min: 0,
      pts: 0,
      reb: 0,
      ast: 0,
      per: 0,
      stats: [],
      ...b,
    };
    p.pers = {
      mot: wpick({ Winning: 3, Money: 3, Fame: 1.5, Loyalty: 1.5, 'Playing time': 2 }),
      alpha: rnd() < 0.2,
      touches: rnd() < 0.3,
      pro: rnd() < 0.35,
      volatile: rnd() < 0.15,
      crowd: rnd() < 0.15,
      clutch: rnd() < 0.1,
      prone: rnd() < 0.08,
      padder: rnd() < 0.08,
      flashy: rnd() < 0.08,
      heat: rnd() < 0.1,
      villain: rnd() < 0.05,
      fearless: rnd() < 0.07,
    };
    p.pers.team = !p.pers.alpha && !p.pers.padder && !p.pers.touches && rnd() < 0.3; // team player
    p.pers.legacy = rnd() < 0.12; // legacy-driven
    p.pers.streaky = ((p.id * 2246822519) >>> 0) % 100 < 12; // streaky shooter (from his id, so world generation is unchanged)
    p.pers.work = workEthicOf(p.id); // work ethic, 0–100 (development.ts), also from his id
    p.pers.mal = Math.round(Math.max(3, Math.min(97, 50 + (rnd() + rnd() + rnd() - 1.5) * 45))); // hidden: how open he is to change
    p.fat = 0;
    p.yrsWith = cls ? 0 : 1 + Math.floor(rnd() * Math.min(6, Math.max(1, 2026 - p.draft)));
    p.rookie = !cls && !!p.dr && p.dr.rd === 1 && 2026 - p.draft <= 3;
    if (p.rookie) p.exp = Math.max(2027, p.draft + 4);
    setHgtKeepOvr(p, blendHeight(p, p.r.hgt)); // his height rating mostly follows his listed height (ratings.ts)
    liftRebounding(p); // at least what his body gives him on the glass (ratings.ts rebFloor)
    deriveDefense(p, () => rnd() - 0.5); // blocks and steals come from his body and quickness, only partly from Defensive IQ
    syncOvr(p, true);
    p.wOvr = 1; // the overall is his ratings (position-weighted, wingspan included); the ceiling moves with it
    this.autoPos(p, true); // listed where his game puts him, at the level he was made at
    initTendencies(p, { roles: this.rolesOf(p) }); // his playing style: where his game points, plus his own quirks (tendencies.ts)
    if (!cls && age <= 23) {
      bodyAhead(p, squeezeTop(p.pot) - p.ovr);
      syncOvr(p);
    } // a young body is ahead of his game (development.ts); prospects: prospectPot
    ensureIntg(p, rnd);
    initCeil(p, p.pot);
    rollPerr(p, age <= 22 ? 2.5 : age <= 26 ? 1.2 : 0);
    refreshPot(p); // potential is a ceiling (potential.ts); p.pot is the league's read
    rollGem(p, rnd, age <= 19 ? 0.07 : 0.05); // intangibles, and maybe a hidden gem (intangibles.ts)
    if (cls) ensureTranslation(p); // how his game will translate to the NBA: hidden until his first camp (translation.ts)
    P[p.id] = p;
    return p;
  }
  // A draft prospect's ceiling: his likely career peak, drawn like the real league's. Per class of about
  // 100: roughly 15–20 future starters (56+), 3–4 All-Stars (63+) and about one franchise player (70+),
  // plus a rare generational talent; hidden gems add to it later. (Ceilings set as "today plus a big
  // gap" made a third of every class a future star, and the league inflated for a decade.)
  static ROSTER_FLOOR = 4.5; // a new league: no team's top-player rating more than this below the league's (makeDB)
  static REBUILD_YOUNG = 3; // a new league's rebuilding team: raw 20–22-year-olds in its top eight, at most (makeDB)
  // Age on draft night, the NBA's mix (both rounds, recent drafts): most are 19 or 20 (one-and-done
  // freshmen and sophomores), a few 18-year-olds straight from high school or a junior team, and a long
  // tail of juniors, seniors and overseas pros up to 24 (a 23-year-old who turns 24 as the season opens).
  static DRAFT_AGE: Record<string, number> = { 18: 7, 19: 33, 20: 22, 21: 15, 22: 12, 23: 8, 24: 3 };
  // A draft prospect in class `cls`, `ahead` drafts away. His draft-night age is drawn from DRAFT_AGE, and his
  // path matches it: an 18-year-old comes straight from high school (or a junior team abroad), a younger
  // American plays high school ball and then college until he's drafted, a player abroad moves from his
  // club's junior team to its senior side (some come over to college). Older prospects arrive more polished
  // (higher overall now) with a little less ceiling (prospectPot).
  mkProspect(base: number, cls: number, ahead: number, Wt) {
    const rnd = () => this.rnd(),
      da = +this.wpick(Game.DRAFT_AGE);
    const p = this.mkPlayer(base + (da - 19) * 3, Math.max(15, da - ahead), Wt, cls);
    p.dAge = da;
    this.sizeTax(p, rnd);
    const home = p.raised || p.born,
      cc = ['US', 'CA', 'BS'].includes(home) ? [] : clubs()[home] || [],
      intl = cc.length > 0;
    const youth = youthBackground(home, this.db.C, cc, rnd);
    let k: 'hs' | 'col' | 'club',
      to: any = null;
    if (da === 18) k = 'hs';
    else if (intl && rnd() >= collegeRouteChance(home, this.db.C)) {
      const c = cc[Math.floor(rnd() * cc.length)];
      k = 'club';
      to = { team: c[0], lg: c[1], country: p.raised || p.born };
    } else {
      k = 'col';
      to = { team: pickCollege(rnd), lg: 'NCAA', country: 'US' };
      // 2026-10-30: about 1.5 in 100 older college prospects (a conservative estimate) never played Division I (Division II, the NAIA, now and then
      // Division III), like Ben Wallace, Charles Oakley and Haywood Highsmith. Most are raw athletes, rebounders and defenders
      // who grew late; some are scorers the big schools missed.
      if (da >= 21 && rnd() < 0.015) {
        to = { ...pickSmallCollege(rnd), country: 'US' };
        const ath = rnd() < 0.7,
          add = (k2: string, v: number) => {
            if (p.r[k2] != null) p.r[k2] = Math.max(4, Math.min(95, p.r[k2] + v));
          };
        if (ath) {
          add('jmp', 4);
          add('spd', 3);
          add('stre', 3);
          add('reb', 4);
          add('blk', 3);
          add('diq', 3);
          add('drb', -3);
          add('pss', -3);
          add('tp', -2);
        } else {
          add('fg', 4);
          add('tp', 3);
          add('ft', 3);
          add('diq', -2);
        }
        syncOvr(p);
      }
    }
    p.pth = { k, youth, to };
    p.from = this.prospectFrom(p);
    return p;
  }
  // Size costs a draftee a little quickness: taller than usual for his position (a guard over 6′3″, a wing over
  // 6′6″, a big over 6′11″) or heavier than his frame, he loses some speed, acceleration and (less) leaping, up
  // to about 8 for the biggest, heaviest. A skinny frame offsets part of the height (a tall, wiry big keeps his
  // bounce), and about 1 in 20 is a freak athlete who loses nothing.
  sizeTax(p, rnd: () => number) {
    const hIn = inchesOf(p.hgt),
      mid = ({ G: 75, W: 78.5, B: 83 } as Record<string, number>)[p.grp] ?? 78.5,
      heavy = (p.wt - (hIn * 2.9 + 7.5)) / 10;
    const load = Math.max(0, hIn - mid + 1.2 * heavy);
    if (!load || rnd() < 0.05) return;
    (
      [
        ['spd', 2.2],
        ['acc', 2.5],
        ['jmp', 1.6],
      ] as [string, number][]
    ).forEach(([k, w]) => (p.r[k] = Math.max(4, Math.round(p.r[k] - load * w))));
    syncOvr(p);
  }
  // Where a prospect plays at his age now: high school or a junior team until he's 18, then his college or
  // his club's senior side (a prep-to-pro prospect stays in high school until the draft).
  prospectFrom(p) {
    const t = p.pth;
    if (!t) return p.from;
    if (t.k === 'hs' || !t.to) return t.youth;
    return p.age <= (t.k === 'club' ? 17 : 18) ? t.youth : t.to;
  }
  // How far below his true potential a prospect is on draft night, by draft-night age: a 19-year-old is about
  // 22 short, each year older about 3 closer (a 24-year-old about 7). Prospects don't develop before the draft.
  static DRAFT_GAP = (age: number) => Math.max(7, 22 - 3 * (age - 19));
  prospectPot(p, rnd: () => number = Math.random) {
    const z = (rnd() + rnd() + rnd() + rnd() - 2) * 1.732 - Math.max(0, (p.dAge ?? 19) - 19) * 0.35,
      gen = rnd() < 0.01 ? 7 : 0; // older draftees: a little less ceiling
    // The top of the scale stretches: a one-in-a-hundred prospect becomes a 75+ superstar.
    const room = Math.max(1, 6 - Math.max(0, (p.dAge ?? 19) - 19)); // a polished senior has less growth left than a teenager
    // 2026-12-05: centred at 52 (was 47). At 47 a class grew about five players into 60+ and a long league thinned
    // to about 35 of them; at 52 three 12-season leagues held 48–53 (the starting league has about 55; npm run test:long).
    const pot = Math.round(this.cl(Math.max(52 + 8 * z + (z > 1.2 ? (z - 1.2) * 9 : 0) + gen, p.ovr + room), 40, 95));
    // True potential as before (from the raw build mkProspect made), so the league's ceilings are unchanged.
    const o0 = ovrExact(p),
      T = Math.round(Math.min(99, Math.max(p.ovr, o0 + Math.max(0, pot - o0) / TYPICAL)));
    this.draftLevel(p, T, (rnd() + rnd() + rnd() - 1.5) * 5.3);
    // His ceilings sit above his expected peak (potential.ts) and the league's read of them is a few points
    // off either way. Returns that read.
    // International club players are harder to read than college players the whole league watches (2026-12-05).
    rollPerr(p, p.pth?.k === 'club' ? 5 : 3.5);
    refreshPot(p);
    return p.pot;
  }
  // 2026-10-17: a prospect's level on draft night follows his true potential T and his age (DRAFT_GAP, with
  // `noise`, about ±4), so the best prospects can play as rookies. (It used to be the same raw level whatever
  // his ceiling, so top picks averaged about 32 and sat.) Every skill but height moves by the same amount, and
  // his ceilings are set again so T stays his true potential, reached the usual share of the way from here.
  // `lift` (older saves): only ever raises him, and his body is left as it is.
  // 2026-10-22: the level comes from his true potential as it's stored (compressed above 70, potential.ts
  // compressT; T itself is the uncompressed one and still sets his peak and ceilings), aimed at opening night
  // (less the first summer's growth: about 2 at 19–20, 1 at 21–22), and the top is trimmed progressively.
  // `lift`: T is already a stored (compressed) true potential.
  static DRAFT_TRIM = 53;
  draftNightLevel(Tc: number, age: number, noise: number) {
    const summer = age <= 20 ? 2 : age <= 22 ? 1 : 0,
      top = Game.DRAFT_TRIM;
    let want = this.cl(Tc - Game.DRAFT_GAP(age) + noise - summer, 18, Math.max(18, Tc - 2));
    if (want > top) want = top + Math.min(6, want - top) / 2 + Math.max(0, want - top - 6) / 4; // even a generational talent arrives short of a star
    return want;
  }
  draftLevel(p, T: number, noise: number, lift = false) {
    const want = this.draftNightLevel(lift ? T : compressT(T), p.dAge ?? 19, noise);
    if (lift && want < ovrExact(p) + 0.5) return false;
    shiftOvr(p, want);
    // A hidden gem (intangibles.ts rollGem) is extra ceiling the scouts can't see: it isn't in his draft-night level,
    // but it is in the ceiling fitted here (2026-12-05: this refit used to drop it, so a drafted gem only read
    // lower, slipped down the board and never bloomed).
    const hidden = lift ? 0 : (p.gem && p.gem.left) || 0,
      o = ovrExact(p),
      peak = o + Math.max(0, T + hidden - o) * TYPICAL;
    if (!lift) {
      bodyAhead(p, peak - p.ovr);
      syncOvr(p);
    } // his body arrives ahead of his game (development.ts)
    initCeil(p, peak); // his true potential: T, compressed above 70 (potential.ts compressT)
    return true;
  }
  rng(seed) {
    return mulberry32(seed);
  }
  cl(v, a, b) {
    return Math.max(a, Math.min(b, v));
  }
  regionKey(code) {
    return regionOfCountry(code);
  }
  regFactorK(k, s) {
    const sc = (s.scouts || []).filter(x => x.assign === k);
    return sc.length ? Math.min(...sc.map(x => (x.spec === k ? 0.45 : 0.75) * (1.2 - x.skill * 0.08))) : 1.25;
  }
  regFactor(p, s) {
    return this.regFactorK(this.regionKey((p.from && p.from.country) || p.raised), s);
  }
  tacFit(ids, t) {
    const P = this.db.P;
    return tacticFit(
      ids
        .slice(0, 8)
        .map(id => P[id])
        .filter(Boolean),
      t,
    );
  }
  initState(tids: number[] = [0]) {
    const d = this.db,
      rosters0 = { ...d.rosters },
      fa0 = d.fa.slice(),
      lg0: any[] = [],
      me = tids[0];
    const base: any = { managed: tids.slice(), me, clubs: {} };
    tids.slice(1).forEach((t, i) => (base.clubs[t] = this.defaultClub(i + 1, d.teams[t])));
    const box0 = { rosters: rosters0, fa: fa0, overseas: [], cap: {} },
      st0 = {
        ...base,
        capRules: d.real ? 'aprons' : 'classic', // the NBA's rules with real players, else the classic soft cap; switched in Settings (cba.ts capRules)
        teams: d.teams,
        phase: 'preseason',
        day: 0,
        rosters: rosters0,
        fa: fa0,
        cap: box0.cap,
        assets: d.assets,
        god: false,
      };
    // The preseason's moves (none with real players: their rosters stand as loaded).
    for (let k = 0; k < 14 && !d.real; k++) {
      const e = this.aiMove(box0, -14 + k, st0);
      if (e) lg0.unshift(e);
    }
    return {
      ...base,
      ...this.defaultClub(0, d.teams[me]),
      screen: 'dash',
      pid: d.rosters[me][0],
      teams: d.teams.map(t => ({ ...t, seq: t.seq.slice() })),
      rosters: box0.rosters,
      fa: box0.fa,
      cap: box0.cap,
      lgLog: lg0,
      natW: natDefault(),
      overseas: d.os.slice(),
      listModal: null,
      god: false,
      capRules: st0.capRules,
      phase: 'regular',
      season: 2027,
      po: null,
      playin: null,
      playinRes: [],
      history: [],
      expansion: false,
      expanded: false,
      lotto: null,
      gmSetup: true,
      lists: [{ id: 'l1', name: 'Watchlist', ids: [] }],
      newList: '',
      txFilter: 'All',
      day: 0,
      games: [],
      sort: { roster: ['rk', 1], fa: ['ovr', -1], draft: ['rank', 1] },
      stand: 'conf',
      tTid: d.teams.find(t => !tids.includes(t.tid)).tid,
      tMine: [],
      tTheirs: [],
      tkMine: [],
      tkTheirs: [],
      tMsg: null,
      assets: d.assets.map(a => ({ ...a })),
      ...(d.real ? { realPicks: 1, pools: realPools() } : {}),
      picks: pickList(d.order, d.order),
      pi: 0,
      dClass: 2027,
      adv: {},
      q: '',
      dialog: null,
      showJson: false,
      tstats: {},
      awards: {},
      news: [],
      career: { seasons: [], hires: [] },
    };
  }
  get Y() {
    return (this.state && this.state.season) || 2027;
  }
  seasonLbl() {
    return this.Y - 1 + '–' + String(this.Y).slice(2);
  }
  // His age in season y, counted back from his age this season. Retired players keep aging (startPreseason, and the
  // retAgeV migration for older saves), so this holds for them too; p.retired.age is his age when he retired.
  ageIn(p: any, y: number) {
    return p.age - (this.Y - y);
  }
  // Game days are spread over the real calendar: opening night Oct 21, game 82 in mid-April.
  dateOf(off) {
    if (this.db.calendarV) {
      const last = this.db.days.length - 1;
      return new Date(this.Y - 1, 9, 21 + (off <= last ? off : last + Math.round((off - last) * 2.14)));
    }
    return this.db.midStart && this.Y === 2027
      ? new Date(2027, 0, 14 + Math.round(off * 1.1))
      : new Date(this.Y - 1, 9, 21 + Math.round(off * 2.14));
  }
  // Play-in and playoff games are simulated in full; their stats go on the playoff line.
  gameWin(s, a, b, homeA) {
    const r = this.playGame(s, homeA ? a : b, homeA ? b : a);
    this.addBox(r, true);
    return (r.home.pts > r.away.pts ? r.home.tid : r.away.tid) === a;
  }

  // Default minutes per 48 by rotation slot (sums to 240): the shape for a typical team; who gets what follows the gaps
  // between the players (rotation.ts rotationPlan). The user can override per player on Tactics.
  static ROTATION = [34, 33, 32, 30, 28, 24, 20, 17, 14, 6, 2, 0, 0, 0, 0];
  // The playoffs: coaches shorten the bench to about eight and ride their starters (38–41 minutes,
  // as NBA stars do in the postseason); in an elimination game, seven (and a spot-up cameo).
  static PO_ROTATION = [39, 38, 37, 35, 32, 24, 18, 12, 5, 0, 0, 0, 0, 0, 0];
  static PO_ELIM_ROTATION = [41, 40, 38, 36, 34, 27, 21, 3, 0, 0, 0, 0, 0, 0, 0];
  // A real star plays star minutes (2026-10-17): the top spot's target rises with his lead over the team's
  // 6th-best player (up to +3) and his Endurance (±0.4 per 10 points from 50), at most 38 (rotation.ts may add one); the extra minutes
  // come off the end of the bench (spots 11, 10, then 9). Regular season only (playoff rotations are set).
  starMinutes(ROT: number[], ps: any[]) {
    if (ROT !== Game.ROTATION || ps.length < 9 || !ps[0]?.r) return ROT;
    const star = ps[0],
      sixth = ps[5],
      gap = Math.max(0, (star.ovr ?? 0) - (sixth?.ovr ?? star.ovr));
    const want = Math.max(31, Math.min(38, ROT[0] + Math.min(3, gap / 4) + ((star.r.endu ?? 50) - 50) / 25)),
      out = ROT.slice();
    let d = +(want - ROT[0]).toFixed(1);
    out[0] = ROT[0] + d;
    for (const i of [10, 9, 8]) {
      if (d <= 0) break;
      const take = Math.min(d, out[i] - (i === 8 ? 8 : 0));
      out[i] -= take;
      d -= take;
    }
    if (d < 0) out[8] -= d; // a low-Endurance star gives his minutes to the 9th man
    return out;
  }
  // How many games an injury can be expected to last and the player still plays through it, at reduced strength
  // (simTeam: dtd). A team you run follows its Roster setting (Play through injuries: none in the season, 4 games in
  // the playoffs unless you change it). Everyone else (AI teams, and yours on Easy injuries) plays through nothing in
  // the season and through injuries of up to 4 games in the postseason, as NBA players do (2026-12-20: AI teams sat
  // out every knock in the playoffs, so their heavy-minute stars missed whole series).
  static PO_PLAY_THROUGH = 4;
  playThrough(s, tid: number, post: boolean): number {
    if (this.isUser(s, tid) && !s.easy?.injuries) {
      const c = this.clubOf(s, tid);
      return (c?.ptInj || { reg: 0, po: 4 })[post ? 'po' : 'reg'] ?? 0;
    }
    return post ? Game.PO_PLAY_THROUGH : 0;
  }
  rotationFor(s, tid) {
    if (s.phase !== 'playoffs' || !s.po) return Game.ROTATION;
    const ser = (s.po.rounds || []).flat().find((x: any) => (x.a === tid || x.b === tid) && x.wa < 4 && x.wb < 4);
    return ser && (ser.wa === 3 || ser.wb === 3) ? Game.PO_ELIM_ROTATION : Game.PO_ROTATION;
  }

  // ── Multi-team control ─────────────────────────────────────────────────────────
  // `managed` are the franchises a human runs; `me` is the one on screen. Per-club settings
  // (CLUB_KEYS) live at the top level of state for `me` and in `clubs[tid]` for the others.
  static CLUB_KEYS = [
    'tactics',
    'tacMode',
    'tacAI',
    'situ',
    'budget',
    'train',
    'scouts',
    'promises',
    'agentRep',
    'mleUsed',
    'buyoutCash',
    'bonusPaid',
    'bonusYear',
    'taxHist',
    'reports',
    'log',
    'prog',
    'inbox',
    'intel',
    'scoutFocus',
    'scoutAssign',
    'briefPicks',
    'coachAuto',
    'ptInj',
    'keepSorted',
    'teamNote',
    'scoutReports',
    'scoutList',
    'anList',
    'staffList',
    'mentors',
    'budgetAuto',
    'lineups',
  ];
  isUser(s, tid) {
    return (s.managed || [0]).includes(tid);
  }
  clubOf(s, tid) {
    return s.spectator ? null : tid === s.me ? s : this.isUser(s, tid) ? s.clubs?.[tid] || null : null;
  } // Spectator Mode: no club is yours
  defaultClub(i = 0, T?: any) {
    // T: the club's team, whose city sets the opening ticket price
    const SC = [
      ['Dale Whitcombe', 'NA', 4],
      ['Inés Morales', 'WEU', 3],
      ['Goran Vuković', 'BAL', 4],
      ['Kwame Asante', 'AFR', 2],
    ];
    const NP = namePools(),
      R = Object.keys(regions()),
      pick = a => a[Math.floor(Math.random() * a.length)];
    const scouts =
      i === 0
        ? SC.map(([name, spec, skill]) => ({ name, spec, skill, assign: spec }))
        : R.slice(0, 4).map(k => {
            const k2 = pick(R);
            return { name: pick(NP.us.f) + ' ' + pick(NP.us.l), spec: k2, skill: 2 + Math.floor(Math.random() * 3), assign: k2 };
          });
    return {
      tactics: { ...TAC_DEFAULT },
      situ: null,
      budget: { Coaching: 18, Health: 10, Facilities: 14, Scouting: 4, Tickets: T ? ticketBaseOf(T) : 118 },
      train: {},
      scouts,
      promises: {},
      agentRep: 50,
      mleUsed: false,
      buyoutCash: 0,
      bonusPaid: 0,
      bonusYear: this.Y,
      taxHist: [],
      reports: [],
      log: [],
      prog: null,
      inbox: [],
    };
  }
  // A patch that writes club fields for any managed team (top level if it's on screen).
  clubPatch(s, tid, fields, clubs?) {
    if (s.spectator) return {};
    if (tid === s.me) return fields;
    const c = clubs || { ...(s.clubs || {}) };
    c[tid] = { ...(c[tid] || this.defaultClub(1)), ...fields };
    return { clubs: c };
  }
  logFor(s, tid, text, day = s.day) {
    const c = this.clubOf(s, tid);
    return this.clubPatch(s, tid, { log: [{ date: this.fmtS(day), day, text }, ...((c && c.log) || [])] });
  }
  switchTeam(tid) {
    this.setState(s => {
      if (!this.isUser(s, tid) || tid === s.me) return null;
      const clubs = { ...(s.clubs || {}) },
        cur: any = {};
      Game.CLUB_KEYS.forEach(k => (cur[k] = s[k]));
      clubs[s.me] = cur;
      const nxt = clubs[tid] || this.defaultClub(1);
      delete clubs[tid];
      return {
        ...nxt,
        clubs,
        me: tid,
        pid: s.rosters[tid][0],
        tTid: s.teams.find(t => t.tid !== tid)?.tid ?? 0,
        tMine: [],
        tTheirs: [],
        tkMine: [],
        tkTheirs: [],
        tMsg: null,
        teamModal: null,
        modal: false,
        screen: s.screen === 'game' ? 'dash' : s.screen,
      };
    });
  }
  // God Mode or a new job: add a franchise to the ones you run and switch to it.
  takeOver(tid, why = 'God Mode: took over') {
    if (this.state.spectator) {
      this.manageTeam(tid);
      return;
    } // Spectator Mode ends: you run this team
    this.setState(s => {
      if (this.isUser(s, tid)) return null;
      const T = s.teams[tid];
      return {
        managed: [...s.managed, tid],
        rosters: signDraftClass(this, s, tid),
        clubs: { ...(s.clubs || {}), [tid]: this.defaultClub(1, T) },
        lgLog: [{ day: s.day, type: 'Career', teams: T.abbr, text: why + ' the ' + T.region + ' ' + T.name }, ...s.lgLog],
      };
    });
    this.switchTeam(tid);
  }
  // Resign / hand a franchise to the AI, which then runs it by its owner's archetype.
  handToAI(tid, why = 'Handed to the AI:') {
    const s0 = this.state;
    if (!this.isUser(s0, tid) || s0.managed.length < 2) return;
    if (tid === s0.me) this.switchTeam(s0.managed.find(t => t !== tid));
    this.setState(s => {
      const clubs = { ...(s.clubs || {}) };
      delete clubs[tid];
      const T = s.teams[tid],
        rosters = { ...s.rosters, [tid]: s.rosters[tid].slice().sort((a, b) => this.db.P[b].ovr - this.db.P[a].ovr) };
      return {
        managed: s.managed.filter(t => t !== tid),
        teams: s.teams.map(t => (t.tid === tid ? { ...t, ...gmAfterYou(this, t) } : t)),
        clubs,
        rosters,
        lgLog: [{ day: s.day, type: 'Career', teams: T.abbr, text: why + ' the ' + T.region + ' ' + T.name }, ...s.lgLog],
      };
    });
  }
  // This season's results for a team, newest first: { day, win, us, them, opp, home, po }.
  resultsOf(s, tid) {
    return (s.games || [])
      .filter(g => g.h === tid || g.a === tid)
      .map(g => {
        const home = g.h === tid;
        return {
          day: g.day,
          win: home ? g.hp > g.ap : g.ap > g.hp,
          us: home ? g.hp : g.ap,
          them: home ? g.ap : g.hp,
          opp: home ? g.a : g.h,
          home,
          po: g.po,
          bid: g.bid,
        };
      })
      .reverse();
  }
  gamesPlayed(s) {
    return Math.max(0, ...s.teams.map(t => t.w + t.l));
  }

  // A team as the engine sees it: healthy (or playing-through) players in rotation order,
  // each with roles, traits and condition; the club's tactics if a human runs it.
  simTeam(s, tid): SimTeam {
    const P = this.db.P,
      T = s.teams[tid],
      user = this.isUser(s, tid),
      club = this.clubOf(s, tid);
    // Two-way players: 50 regular-season games, none in the postseason; players waived after
    // March 1 who signed elsewhere can't play in the postseason either.
    const post = s.phase === 'playoffs' || s.phase === 'playin';
    // Play through injuries: a managed club's setting (days of injury he'll play through,
    // regular season and postseason); he plays at reduced strength.
    const thr = this.playThrough(s, tid, post),
      hurt = (p: any) => !!p.inj && !p.inj.dtd && p.inj.games <= thr;
    let ids = s.rosters[tid].filter(id => this.canPlay1(s, P[id], post, hurt));
    if (!user) ids = this.aiOrder(s, tid).filter(id => ids.includes(id)); // AI: as its coach orders them (rotation.ts)
    // Late-season rest (2026-11-07): an AI team whose playoff seed can no longer change rests its best players in its last
    // REST_GAMES games, as NBA contenders do: each of its top three sits about two games in five (decided per day, so a
    // preview and the game agree). Teams you run play whoever you choose.
    if (!user && s.phase === 'regular' && ids.length >= 10) {
      const t = s.teams[tid],
        left = 82 - t.w - t.l;
      if (left > 0 && left <= Game.REST_GAMES && this.seedLocked(s, tid)) {
        const sit = ids.slice(0, 3).filter(id => ((s.day * 31 + id * 17 + tid * 7) % 100) / 100 < Game.REST_P);
        if (sit.length) ids = ids.filter(id => !sit.includes(id));
      }
    }
    // Load management (2026-11-08): on the second night of a back-to-back an AI team's top three may sit (MGR_B2B, more
    // at 30+ and on a comfortable contender; two at most), so stars play about 68 games, as in the NBA, not 73.
    const comfy = !user && this.comfyContender(s, tid);
    if (!user && s.phase === 'regular' && ids.length >= 10 && this.db.calendarV && this.restDays(tid, s.day) === 0) {
      const sit = ids
        .slice(0, 3)
        .filter(
          id => ((s.day * 37 + id * 13 + tid * 11) % 100) / 100 < Game.MGR_B2B + ((P[id].age ?? 0) >= 30 ? 0.15 : 0) + (comfy ? 0.1 : 0),
        )
        .slice(0, 2);
      if (sit.length) ids = ids.filter(id => !sit.includes(id));
    }
    if (ids.length < 5) ids = [...ids, ...s.rosters[tid].filter(id => !ids.includes(id))].slice(0, 5);
    const way = user ? null : this.coachWayFor(s, tid); // an AI head coach's own way (staff.ts coachWay)
    const ROT00 = this.starMinutes(
        this.rotationFor(s, tid),
        (user ? this.userRank(ids) : ids).map(id => P[id]), // the star: yours as the coach ranks them, wherever he's listed
      ),
      // His rotation: a deep bench takes 1.5 minutes from each starter for the 6th–9th men, a tight one the reverse.
      ROT0 = way?.depth ? ROT00.map((m, i) => (i < 5 ? m - way.depth * 1.5 : i <= 8 ? m + way.depth * 1.875 : m)) : ROT00,
      // A comfortable contender spares its top three MGR_MIN minutes a night all season and plays its bench more, as
      // NBA contenders do (2026-11-08: a contender's stars played the same minutes as a lottery team's).
      ROT =
        comfy && s.phase === 'regular' && ids.length >= 9
          ? ROT0.map((m, i) => (i < 3 ? m - Game.MGR_MIN : i >= 5 && i <= 7 ? m + Game.MGR_MIN : m))
          : ROT0,
      tgt = user ? this.userTargets(s, ids, ROT) : null,
      plan = user ? null : rotationPlan(this.rotMen(s, tid, ids), ROT); // whoever plays tonight, by how good he is and what the lineup needs
    if (plan) ids = plan.order;
    const shortRest = this.db.calendarV && s.phase === 'regular' && this.restDays(tid, s.day) === 0;
    const target = (id: number, i: number) => {
      const p = P[id],
        minutes = tgt ? tgt[i] : Math.max(p.minMin || 0, plan!.minutes[id] || 0);
      return Math.min(
        rampCap(p), // back from a long injury: tonight's minutes limit (injuryReturn.ts)
        shortRest && (!user || p.rot == null || s.easy?.lineup)
          ? Math.max(p.minMin || 0, minutes - Math.min(5, Math.max(0, ((p.fat || 0) - 24) / 12)))
          : minutes,
      );
    };
    return {
      tid,
      name: T.region + ' ' + T.name,
      abbr: T.abbr,
      rec: T.w + '–' + T.l,
      ff: this.teamFF(s, tid),
      chem: lockerRoom(this, s, tid).score,
      // Tactics: yours where you set them, the coaching staff's everywhere else (coach.ts); AI teams' staffs run all of it.
      tactics: club ? club.tactics : {},
      situ: club ? club.situ || null : null,
      aiKeys: this.aiTacKeys(club),
      coach: hasStaff(this, s, tid) ? staffFx(this, s, tid).q : coachQuality(teamBudget(this, s, tid).Coaching), // your Lead Assistant (staff.ts), else the owner's budget
      way: way ? { pace: way.pace, focus: way.focus } : null,
      stO: hasStaff(this, s, tid) ? staffFx(this, s, tid).stO : 0,
      stD: hasStaff(this, s, tid) ? staffFx(this, s, tid).stD : 0,
      players: ids.map((id, i) => {
        const moved = outOfPosition(P[id]) ? asListed(P[id]) : null,
          p = moved ? moved.p : P[id]; // moved to a position that isn't his: he plays like his rating there
        return {
          id,
          name: p.name,
          pos: p.pos,
          grp: homeGrp(p),
          jobs: moved ? undefined : gapsOf(p),
          moved: moved?.ball,
          ovr: p.ovr,
          age: p.age,
          r: { ...p.r, ape: (p.wing ?? 0) ? p.wing - this.inches(p.hgt) : 4, hIn: this.inches(p.hgt) }, // hIn: listed height, for dunking (finishing.ts)
          roles: this.rolesOf(p),
          rr: roleRamp(p),
          crowd: p.pers.crowd,
          clutch: p.pers.clutch,
          padder: p.pers.padder || !!p.padding,
          selfish: !!p.pers.padder,
          conf: p.conf,
          alpha: p.pers.alpha,
          touches: p.pers.touches,
          adj: p.adjust > 0,
          dtd: !!(p.inj && (p.inj.dtd || hurt(p))),
          fat: p.fat || 0,
          protect: !!p.protect,
          feel: p.intg?.feel ?? 50,
          poise: p.intg?.poise ?? 50,
          tend: effTend(p),
          flashy: !!p.pers.flashy,
          heat: !!p.pers.heat,
          volatile: !!p.pers.volatile,
          hot: p.pers.streaky ? p.hot || 0 : 0,
          villain: !!p.pers.villain,
          fearless: !!p.pers.fearless,
          team: !!p.pers.team,
          pro: !!p.pers.pro,
          flag: this.flag(p.rep),
          target: target(id, i),
          manual: user && p.rot != null && !s.easy?.lineup,
        };
      }),
    };
  }

  // Your team's minutes targets for tonight, in the order of `ids` (who can play). A player whose minutes you set
  // plays them; the rest are the coach's call (2026-10-18): he ranks them by overall and how well they're playing
  // this season (PER against what his overall predicts), and the minutes left over after yours are shared out as every
  // coach does it (rotation.ts), whatever their place on the roster (the order still decides who starts, and a starter
  // is ranked as if 6 points better).
  coachValue(p) {
    return rotationValue(p, this.Y);
  }
  // Your players as the coach ranks them for minutes: overall and form, starters given the benefit of the doubt. The
  // order inside the starting five and inside the bench doesn't matter (2026-11-13: the star's extra minutes,
  // starMinutes, came from whoever was listed first, so moving your best player to the 5th starter spot cost him 3).
  userRank(ids: number[]) {
    const P = this.db.P,
      v = (id: number) => this.coachValue(P[id]) + (ids.indexOf(id) < 5 ? 6 : 0);
    return ids.slice().sort((a, b) => v(b) - v(a));
  }
  userTargets(s, ids: number[], ROT: number[]) {
    // Easy lineup sets everyone's minutes once a week in the season (easy.ts easyLineups); in the play-in and playoffs
    // the coach's postseason rotation applies instead (2026-12-20: those regular-season minutes carried over, so a team
    // on Easy lineup played its bench as in November while everyone else rode its starters).
    const P = this.db.P,
      easyPost = !!s.easy?.lineup && (s.phase === 'playoffs' || s.phase === 'playin'),
      set = (id: number) => !easyPost && P[id].rot != null,
      man = ids.filter(set),
      auto = ids.filter(id => !set(id));
    const plan = rotationPlan(
        ids.map((id, i) => ({ id, v: this.coachValue(P[id]), up: i < 5 ? 6 : 0, pos: P[id].pos, grp: P[id].grp })),
        ROT,
      ),
      want = new Map<number, number>();
    auto.forEach(id => want.set(id, plan.minutes[id] ?? 0));
    const left = Math.max(0, 240 - man.reduce((a, id) => a + P[id].rot, 0)),
      sum = auto.reduce((a, id) => a + want.get(id)!, 0),
      k = sum > 0 ? left / sum : 0;
    return ids.map(id => {
      const p = P[id];
      if (set(id)) return p.rot;
      const m = Math.min(40, want.get(id)! * k);
      return p.minMin ? Math.max(p.minMin, m) : m;
    });
  }
  // The minutes targets shown on Roster for a team you run (healthy players; 0 for the rest).
  minutesPlan(s, tid) {
    const P = this.db.P,
      post = s.phase === 'playoffs' || s.phase === 'playin',
      thr = this.playThrough(s, tid, post), // (as simTeam: whoever plays through an injury is in the plan)
      ids = (s.rosters[tid] || []).filter(id => this.canPlay1(s, P[id], post, (p: any) => !!p.inj && !p.inj.dtd && p.inj.games <= thr)),
      ROT = this.starMinutes(
        this.rotationFor(s, tid),
        this.userRank(ids).map(id => P[id]),
      ),
      t = this.userTargets(s, ids, ROT),
      m: Record<number, number> = {};
    ids.forEach((id, i) => (m[id] = Math.round(t[i])));
    return m;
  }
  // Can he play tonight: healthy (or playing through it), not in the development league, a two-way player
  // with games left (none in the postseason), not barred from this postseason.
  canPlay1(s, p: any, post = s.phase === 'playoffs' || s.phase === 'playin', hurt: (p: any) => boolean = () => false) {
    return (
      (!p.inj || p.inj.dtd || hurt(p)) &&
      !p.dev &&
      !(p.ctype === 'twoWay' && (post || (p.twoWay?.games || 0) >= DAY.TWO_WAY_GAMES)) &&
      !(post && p.poIneligible === this.Y)
    );
  }
  // An AI team's players as its coach rates them for tonight: overall and form (rosterAI rotationValue), real minutes for a
  // young high pick (devMinutes) and the role he had last season (roleTrust).
  rotMen(s, tid, ids: number[]): RotMan[] {
    const P = this.db.P;
    return ids.map(id => ({
      id,
      v: rotationValue(P[id], this.Y) + devMinutes(this, s, tid, P[id]) + roleTrust(P[id], tid, this.Y),
      pos: P[id].pos,
      grp: P[id].grp,
    }));
  }
  // An AI team's rotation as its coach sets it before every game (rotation.ts: the best players the lineup has room for
  // first), then anyone who can't play. The Roster page shows AI teams in this order, so its starting five is the one that
  // takes the floor.
  aiOrder(s, tid) {
    const P = this.db.P;
    const available = (s.rosters[tid] || []).filter((id: number) => P[id]),
      men = this.rotMen(s, tid, available),
      fit = (m: RotMan) => this.canPlay1(s, P[m.id]);
    return [
      ...rotationPlan(men.filter(fit), Game.ROTATION).order,
      ...men
        .filter(m => !fit(m))
        .sort((a, b) => b.v - a.v)
        .map(m => m.id),
    ];
  }

  // An AI team's pace (a multiplier on the length of its trips): its coach's taste, new each season, plus
  // its roster: quick, young teams run, veteran teams grind. About 95 to 104 possessions a game, as in the
  // NBA (2025-26: Boston 94.8, Miami 103.4). Teams you run set theirs in Tactics.
  // The settings a team's coaching staff controls: all of them for an AI team, or for yours if you let the AI
  // control your tactics (the default); none if you control everything; the ticked ones if you pick and choose.
  aiTacKeys(club: any): TacKey[] {
    if (!club) return TAC_KEYS.slice();
    const mode = club.tacMode || 'ai';
    return mode === 'manual' ? [] : mode === 'mix' ? TAC_KEYS.filter(k => club.tacAI?.[k] !== false) : TAC_KEYS.slice();
  }
  // A team's tactics as they stand: yours where you set them, the staff's identity elsewhere (practice reps follow them).
  effTactics(s, tid) {
    const club = this.clubOf(s, tid),
      ai = this.aiTacKeys(club),
      st: any = ai.length ? this.coachTactics(s, tid) : {},
      t: any = { ...TAC_DEFAULT, ...(club?.tactics || {}) };
    ai.forEach(k => (t[k] = st[k]));
    return t;
  }
  // The staff's current call for a team (its identity, before a game plan or in-game reads): shown on Tactics.
  coachTactics(s, tid) {
    const P = this.db.P,
      ids = (s.rosters[tid] || []).filter(id => this.canPlay1(s, P[id]));
    const w = this.isUser(s, tid) ? null : this.coachWayFor(s, tid);
    return withWay(
      coachBase(
        ids
          .slice(0, 8)
          .map(id => P[id])
          .filter(Boolean),
        this.db.norms?.quick,
      ),
      w && { pace: w.pace, focus: w.focus },
    );
  }
  // An AI team's head coach's way (staff.ts coachWay), cached until the staffs change (staffRev).
  private wayCache: { rev: number; m: Map<number, Way | null> } = { rev: -1, m: new Map() };
  coachWayFor(s, tid: number): Way | null {
    if (!hasStaff(this, s, tid)) return null;
    const rev = staffRev(this);
    if (this.wayCache.rev !== rev) this.wayCache = { rev, m: new Map() };
    if (!this.wayCache.m.has(tid)) {
      const hc = headCoachOf(this, tid);
      this.wayCache.m.set(tid, hc ? coachWay(hc) : null);
    }
    return this.wayCache.m.get(tid) ?? null;
  }
  tempoOf(s, tid) {
    const P = this.db.P,
      top = (s.rosters[tid] || [])
        .map(id => P[id])
        .filter(Boolean)
        .sort((a, b) => b.ovr - a.ovr)
        .slice(0, 8);
    if (!top.length) return 1;
    const quick = top.reduce((a, p) => a + (p.r.spd + (p.r.acc ?? p.r.spd)) / 2 - p.r.stre * 0.3, 0) / top.length,
      age = top.reduce((a, p) => a + p.age, 0) / top.length;
    const coach = (((((tid + 1) * 2654435761) ^ (this.Y * 40503)) >>> 0) % 1000) / 1000 - 0.5;
    return this.cl(1 - coach * 0.075 - (quick - (this.db.norms?.quick ?? 42)) * 0.0012 + (age - 27) * 0.004, 0.945, 1.055);
  }
  // Optional diagnostics hook. Shot details are streamed, never written to the save.
  shotObserver?: (event: Readonly<ShotEvent>) => void;
  playGame(s, home, away): GameResult {
    return new GameSim(this.simTeam(s, home), this.simTeam(s, away), {
      record: true,
      norms: this.db.norms,
      onShot: this.shotObserver,
    }).run();
  }
  // God Mode: a game whose winner you picked. Played for real until that team wins (a few tries);
  // if it keeps losing, its best scorer gets the free throws that swing it, in the last quarter.
  playFixed(s, home, away, winner: number): GameResult {
    const steps = this.playFixedSteps(s, home, away, winner);
    let next = steps.next();
    while (!next.done) next = steps.next();
    return next.value;
  }

  *playGameSteps(s, home, away): Generator<void, GameResult, unknown> {
    return yield* new GameSim(this.simTeam(s, home), this.simTeam(s, away), {
      record: true,
      norms: this.db.norms,
      onShot: this.shotObserver,
    }).runSteps();
  }
  *playFixedSteps(s, home, away, winner: number): Generator<void, GameResult, unknown> {
    let res: GameResult = yield* this.playGameSteps(s, home, away);
    for (let i = 0; i < 30 && (res.home.pts > res.away.pts ? home : away) !== winner; i++) res = yield* this.playGameSteps(s, home, away);
    const W = res.home.tid === winner ? res.home : res.away,
      L = W === res.home ? res.away : res.home;
    if (W.pts <= L.pts) {
      const d = L.pts - W.pts + 1 + Math.floor(Math.random() * 4),
        top = Object.entries(W.box).sort((x: any, y: any) => y[1].pts - x[1].pts)[0];
      if (top) {
        const b: any = top[1];
        b.pts += d;
        b.ftm += d;
        b.fta += d;
      }
      W.pts += d;
      W.qs[W.qs.length - 1] += d;
      // A synthetic God Mode override has no corresponding possession history.
      delete res.details;
    }
    return res;
  }

  // League normalization from the current rosters (expected minutes by rotation slot).
  refreshNorms(s) {
    const P = this.db.P,
      entries: any[] = [];
    Object.keys(s.rosters).forEach(k => {
      const ids = s.rosters[k].slice().sort((a, b) => P[b].ovr - P[a].ovr);
      ids.forEach((id, i) => entries.push({ p: P[id], roles: this.rolesOf(P[id]), min: Game.ROTATION[i] ?? 0, tid: +k }));
    });
    const prev = this.db.norms,
      n = (this.db.norms = computeNorms(entries, s.season || this.Y));
    // The league's typical quickness (each team's top eight): team tempo is measured from it, so a league whose
    // speed ratings drift doesn't slow down (or speed up) as a whole.
    const qk = Object.keys(s.rosters)
      .map(k => {
        const top = s.rosters[k]
          .map(id => P[id])
          .filter(Boolean)
          .sort((a, b) => b.ovr - a.ovr)
          .slice(0, 8);
        return top.length ? top.reduce((a, p) => a + (p.r.spd + (p.r.acc ?? p.r.spd)) / 2 - p.r.stre * 0.3, 0) / top.length : null;
      })
      .filter(v => v != null) as number[];
    if (qk.length) n.quick = +(qk.reduce((a, b) => a + b, 0) / qk.length).toFixed(2);
    Object.assign(n, this.leagueDrift(n.season - 1, prev));
  }
  // The norms re-center the engine on the ratings, but as a league ages its ratings drift in ways they
  // don't fully catch (skills grow over careers, the league gets shorter), and scoring crept up: 117 a
  // game in a new league, 120 and .377 from three after 27 seasons. So each season also looks at last
  // season's results: how the league shot from each tier and how often it turned the ball over, against
  // the NBA's (BASE), and the correction in use moves most of the way to close the gap (each season
  // only once). A league in its first season, or one too young to have played one, has none.
  leagueDrift(
    season: number,
    prev?: any,
  ): { adj?: Record<string, number>; tovM?: number; paceM?: number; ftM?: number; zoneM?: Record<string, number>; adjFrom?: number } {
    const keep = (p: any) => (p ? { adj: p.adj, tovM: p.tovM, paceM: p.paceM, ftM: p.ftM, zoneM: p.zoneM } : {});
    if (prev?.adjFrom === season) return { ...keep(prev), adjFrom: season };
    const T: Record<string, number> = {
      rm: 0,
      ra: 0,
      mm: 0,
      ma: 0,
      cm: 0,
      ca: 0,
      bm: 0,
      ba: 0,
      tov: 0,
      fga: 0,
      fta: 0,
      ftm: 0,
      orb: 0,
      min: 0,
    };
    // (Lines without zones are skipped whole: retired players' old lines drop them, prune.ts.)
    for (const p of this.playersIn(season))
      for (const r of p.stats || []) if (r.season === season && !r.po && r.ra != null) for (const k in T) T[k] += r[k] || 0;
    if (T.fga < 20000) return prev?.adj ? { ...keep(prev), adjFrom: prev.adjFrom } : {};
    const cl = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)),
      adj: Record<string, number> = {},
      zoneM: Record<string, number> = {};
    const ZT = [
        ['rim', 'rm', 'ra'],
        ['mid', 'mm', 'ma'],
        ['c3', 'cm', 'ca'],
        ['atb', 'bm', 'ba'],
      ] as const,
      att = ZT.reduce((x, [, , a]) => x + T[a], 0);
    ZT.forEach(([z, m, a]) => {
      const was = prev?.adj?.[z] ?? 0;
      adj[z] = T[a] > 500 ? +cl(was + 0.8 * (BASE.zone[z].pct - T[m] / T[a]), -0.06, 0.06).toFixed(4) : was;
      // The shot mix: each tier's share of shots back toward the NBA's (rim .31, mid .26, corner .105, above the break .325).
      const wasM = prev?.zoneM?.[z] ?? 1;
      zoneM[z] = T[a] > 500 && att > 0 ? +cl(wasM * Math.pow(DRIFT_SHARE(z) / (T[a] / att), 0.8), 0.75, 1.33).toFixed(4) : wasM;
    });
    const tovPct = T.tov / Math.max(1, T.fga + 0.44 * T.fta + T.tov),
      tovM = +cl((prev?.tovM ?? 1) * Math.pow(BASE.tovPct / Math.max(0.01, tovPct), 0.8), 0.8, 1.25).toFixed(4);
    // Pace (possessions per 48 minutes of team play) and free-throw rate (FTM per FGA) back toward the NBA's.
    // Pace from last season's team totals (the same estimate the league stats show, possOf), or from the player rows.
    const TT = Object.values(
        (this.state?.tstatsHist || {})[season] || (this.state?.season === season ? this.state.tstats : null) || {},
      ) as any[],
      tg = TT.reduce((a, t) => a + (t.gp || 0), 0);
    const games = T.min / 240,
      pace =
        tg > 300
          ? TT.reduce((a, t) => a + (t.gp ? this.possOf(t) : 0), 0) / tg
          : games > 0
            ? (T.fga + 0.4 * T.fta + T.tov - 1.07 * T.orb) / games
            : BASE.pace;
    const paceM = +cl((prev?.paceM ?? 1) * Math.pow(pace / DRIFT_PACE, 0.8), 0.85, 1.18).toFixed(4);
    const ftM = +cl((prev?.ftM ?? 1) * Math.pow(BASE.ftr / Math.max(0.05, T.ftm / T.fga), 0.8), 0.8, 1.25).toFixed(4);
    return { adj, tovM, paceM, ftM, zoneM, adjFrom: season };
  }

  // Team Four Factors for the clutch tiebreaker: season stats, regressed toward a
  // ratings-based expectation early in the season.
  teamFF(s, tid): FourFactors {
    const P = this.db.P,
      n = this.db.norms,
      ids = s.rosters[tid]
        .slice()
        .sort((a, b) => P[b].ovr - P[a].ovr)
        .slice(0, 8)
        .map(id => P[id]);
    const av = f => ids.reduce((a, p) => a + f(p), 0) / Math.max(1, ids.length);
    const prior: FourFactors = n
      ? {
          efg:
            BASE.efg +
            0.0015 *
              (av(p => {
                const z = zoneSkill(p.r);
                return (z.rim + z.mid + z.atb * 1.5) / 3.5;
              }) -
                (n.skill.rim + n.skill.mid + n.skill.atb * 1.5) / 3.5),
          tov: BASE.tovPct - 0.0008 * (av(p => (p.r.drb + p.r.pss) / 2) - n.handle),
          orb: BASE.orbPct + 0.002 * (av(p => p.r.reb * 0.6 + p.r.hgt * 0.25 + p.r.jmp * 0.15) - n.reb),
          ftr: BASE.ftr + 0.002 * (av(p => (p.r.ins + p.r.dnk) / 2) - 55),
        }
      : { efg: BASE.efg, tov: BASE.tovPct, orb: BASE.orbPct, ftr: BASE.ftr };
    const t = (s.tstats || {})[tid];
    if (!t || !t.gp) return prior;
    const act = this.fourFactors(t),
      w = t.gp / (t.gp + 10);
    return {
      efg: w * act.efg + (1 - w) * prior.efg,
      tov: w * act.tov + (1 - w) * prior.tov,
      orb: w * act.orb + (1 - w) * prior.orb,
      ftr: w * act.ftr + (1 - w) * prior.ftr,
    };
  }
  fourFactors(t) {
    return {
      efg: t.fga ? (t.fgm + 0.5 * t.tpm) / t.fga : BASE.efg,
      tov: t.tov / Math.max(1, t.fga + 0.44 * t.fta + t.tov),
      orb: t.orb / Math.max(1, t.orb + t.oDrb),
      ftr: t.fga ? t.ftm / t.fga : BASE.ftr,
    };
  }
  // Basketball-Reference possession estimate, averaged over both sides.
  possOf(t) {
    const one = (fga, fta, orb, oDrb, fgm, tov) => fga + 0.4 * fta - 1.07 * (orb / Math.max(1, orb + oDrb)) * (fga - fgm) + tov;
    return 0.5 * (one(t.fga, t.fta, t.orb, t.oDrb, t.fgm, t.tov) + one(t.oFga, t.oFta, t.oOrb, t.drb, t.oFgm, t.oTov));
  }

  // Box score → season totals. One stat row per player, season, team and regular/playoffs,
  // with home/road splits and the four shot tiers; team totals feed the Four Factors.
  // Box scores for this season's games, compact: quarter scores and one line per player who
  // played ([pid, min, pts, fgm, fga, tpm, tpa, ftm, fta, orb, drb, ast, stl, blk, tov, pf, +/-,
  // started]). Kept for the current season only so saves stay small.
  static BOX_F = ['min', 'pts', 'fgm', 'fga', 'tpm', 'tpa', 'ftm', 'fta', 'orb', 'drb', 'ast', 'stl', 'blk', 'tov', 'pf', 'pm', 'gs'];
  keepBox(res: GameResult, day: number, kind?: string) {
    const d: any = this.db,
      id = this.Y + '-' + (d.boxSeq = (d.boxSeq || 0) + 1),
      boxes = (d.boxes = d.boxes || {}),
      details = res.details;
    const side = (sd: any) => ({
      tid: sd.tid,
      pts: sd.pts,
      record: (() => {
        const t = this.state.teams[sd.tid],
          win = sd.pts > (sd === res.home ? res.away.pts : res.home.pts),
          regular = !kind || kind === 'reg';
        return t.w + (regular && win ? 1 : 0) + '–' + (t.l + (regular && !win ? 1 : 0));
      })(),
      qs: details
        ? details.periods.map((period: any, i: number) => {
            const side = sd === res.home ? 'home' : 'away',
              sum = (rows: number[][]) => rows.reduce((n, l) => n + l[2], 0);
            return sum(period[side]) - sum(details.periods[i - 1]?.[side] || []);
          })
        : sd.qs,
      lines: Object.entries(sd.box)
        .filter(([, b]: any) => b.min > 0)
        .map(([pid, b]: any) => [+pid, ...Game.BOX_F.map(f => (f === 'min' ? +(b.min || 0).toFixed(3) : b[f] || 0))]),
    });
    const mine = (this.state?.managed || []).some((t: number) => t === res.home.tid || t === res.away.tid); // coaching notes: kept for your teams' games
    boxes[id] = {
      season: this.Y,
      day,
      kind: kind || 'reg',
      ot: res.ot,
      home: side(res.home),
      away: side(res.away),
      ...(res.details ? { details: res.details } : {}),
      ...(mine && res.coach ? { coach: res.coach } : {}),
    };
    return id;
  }
  // Regression totals for RAPM (advanced.ts), from each game's lineup stints (sim.ts Stints): per season and
  // team, offense (O) and defense (D) blocks of X'X (possessions two players shared on the floor, keyed
  // 'a,b' with a <= b), and each player's points and expected points for (O) or allowed (D). Kept for this
  // season and last.
  addStints(Y: number, tid: number, stO?: Record<string, number[]>, stD?: Record<string, number[]>) {
    const R = (this.db.rapm ||= {}),
      S = (R[Y] ||= {}),
      T = (S[tid] ||= { O: { xx: {}, yp: {}, yx: {} }, D: { xx: {}, yp: {}, yx: {} } });
    const add = (M: any, st?: Record<string, number[]>) => {
      if (!st) return;
      for (const key in st) {
        const [n, pts, x] = st[key],
          ids = key.split(',').map(Number);
        if (!n && !pts) continue;
        for (let i = 0; i < ids.length; i++) {
          M.yp[ids[i]] = (M.yp[ids[i]] || 0) + pts;
          M.yx[ids[i]] = +((M.yx[ids[i]] || 0) + x).toFixed(2);
          for (let j = i; j < ids.length; j++) {
            const a = Math.min(ids[i], ids[j]),
              b = Math.max(ids[i], ids[j]),
              kk = a + ',' + b;
            M.xx[kk] = (M.xx[kk] || 0) + n;
          }
        }
      }
    };
    add(T.O, stO);
    add(T.D, stD);
    Object.keys(R).forEach(y => {
      if (+y < Y - 1) delete R[y];
    });
  }
  addBox(res: GameResult, po: boolean, touched?: number[], mins?: Record<number, number>, s?: any) {
    const P = this.db.P,
      Y = this.Y,
      SPLIT = ['gp', 'min', 'pts', 'fgm', 'fga', 'tpm', 'tpa', 'ftm', 'fta', 'orb', 'drb', 'ast', 'tov', 'stl', 'blk'];
    const sum = side => {
      const t: any = blankLine();
      Object.values(side.box).forEach((b: any) => Object.keys(t).forEach(k => (t[k] += b[k] || 0)));
      return t;
    };
    const tot = { home: sum(res.home), away: sum(res.away) };
    (['home', 'away'] as const).forEach(k => {
      const side = res[k];
      Object.entries(side.box).forEach(([key, b]) => {
        const id = +key,
          p = P[id];
        if (!p || b.min <= 0) return;
        p.stats = p.stats || [];
        let row = p.stats.find(x => x.season === Y && x.tid === side.tid && !!x.po === po);
        if (!row) {
          row = { season: Y, tid: side.tid, po, gp: 0, ...blankLine(), h: {}, a: {} };
          row.gs = 0;
          p.stats.push(row);
          if (this.curIdx?.y === Y) this.curIdx!.ids.add(p.id);
        }
        row.gp++;
        if (p.numTid === side.tid && p.num != null) row.num = p.num; // the number he wore for them (Team history)
        // Minutes at each position, by the position he was listed at that day: the season's Pos is where he played most.
        if (p.pos) (row.posMin = row.posMin || {})[p.pos] = Math.round(((row.posMin[p.pos] || 0) + b.min) * 10) / 10;
        Object.keys(b).forEach(f => {
          if (typeof b[f] === 'number' && f !== 'gp' && f !== 'season' && f !== 'tid')
            row[f] = f === 'xF' || f === 'xA' || f === 'xP' ? +((row[f] || 0) + b[f]).toFixed(2) : (row[f] || 0) + b[f];
        });
        const sp = k === 'home' ? (row.h = row.h || {}) : (row.a = row.a || {});
        SPLIT.forEach(f => (sp[f] = (sp[f] || 0) + (f === 'gp' ? 1 : b[f] || 0)));
        if (!po) {
          const gmsc =
            b.pts +
            0.4 * b.fgm -
            0.7 * b.fga -
            0.4 * (b.fta - b.ftm) +
            0.7 * b.orb +
            0.3 * b.drb +
            b.stl +
            0.7 * b.ast +
            0.7 * b.blk -
            0.4 * b.pf -
            b.tov;
          p.last5 = [
            { pts: b.pts, reb: b.orb + b.drb, ast: b.ast, min: +b.min.toFixed(1), gmsc: +gmsc.toFixed(1), home: k === 'home' },
            ...(p.last5 || []),
          ].slice(0, 5);
        }
        if (!po) darkoUpdate(this, p, b, Y); // DARKO, game by game (advanced.ts)
        if (touched) touched.push(id);
        if (mins) mins[id] = b.min;
      });
      if (!po) this.addStints(Y, side.tid, side.stO, side.stD);
      if (!po && s) {
        const me = tot[k],
          op = tot[k === 'home' ? 'away' : 'home'],
          T = (s.tstats[side.tid] = s.tstats[side.tid] || { gp: 0 });
        T.gp++;
        [
          ['pts', 'pts'],
          ['fgm', 'fgm'],
          ['fga', 'fga'],
          ['tpm', 'tpm'],
          ['tpa', 'tpa'],
          ['ftm', 'ftm'],
          ['fta', 'fta'],
          ['orb', 'orb'],
          ['drb', 'drb'],
          ['ast', 'ast'],
          ['stl', 'stl'],
          ['blk', 'blk'],
          ['tov', 'tov'],
          ['pf', 'pf'],
          ['rm', 'rm'],
          ['ra', 'ra'],
          ['mm', 'mm'],
          ['ma', 'ma'],
          ['cm', 'cm'],
          ['ca', 'ca'],
          ['bm', 'bm'],
          ['ba', 'ba'],
          ...[
            'dunkM',
            'dunkA',
            'layupM',
            'layupA',
            'floaterM',
            'floaterA',
            'hookM',
            'hookA',
            'tipM',
            'tipA',
            'paintJumpM',
            'paintJumpA',
            'finishRaA',
            'finishPaintA',
            'shotFoulA',
            'closeFoulA',
          ].map(k => [k, k]),
        ].forEach(([f]) => (T[f] = (T[f] || 0) + me[f]));
        [
          ['oPts', 'pts'],
          ['oFgm', 'fgm'],
          ['oFga', 'fga'],
          ['oTpm', 'tpm'],
          ['oTpa', 'tpa'],
          ['oFtm', 'ftm'],
          ['oFta', 'fta'],
          ['oOrb', 'orb'],
          ['oDrb', 'drb'],
          ['oTov', 'tov'],
        ].forEach(([f, g]) => (T[f] = (T[f] || 0) + op[g]));
      }
    });
  }

  // Totals for a season (all teams), or null if he didn't play.
  seasonTotals(p, season, po = false) {
    const rows = (p.stats || []).filter(x => x.season === season && !!x.po === po);
    if (!rows.length) return null;
    const t: any = {};
    rows.forEach(r =>
      Object.keys(r).forEach(k => {
        if (typeof r[k] === 'number' && k !== 'season' && k !== 'tid') t[k] = (t[k] || 0) + r[k];
      }),
    );
    Object.defineProperty(t, '_tid', { value: rows.slice().sort((a, b) => (b.min || 0) - (a.min || 0))[0].tid, enumerable: false }); // his main team (PER's team context), out of the fields
    return t;
  }
  tsOf(t) {
    return t.fga + t.fta ? t.pts / (2 * (t.fga + 0.44 * t.fta)) : 0;
  }
  // USG%: share of team plays used while on the floor (team plays per minute from the baselines).
  usgOf(t) {
    const teamPlaysPer48 = 89.1 + 0.44 * 23.5 + BASE.tov;
    return t.min ? (100 * (t.fga + 0.44 * t.fta + t.tov) * 48) / (t.min * teamPlaysPer48) : 0;
  }
  eff(t) {
    return t.pts + t.orb + t.drb + t.ast + t.stl + t.blk - (t.fga - t.fgm) - (t.fta - t.ftm) - t.tov;
  }
  // The players with a stat line in `season`. Past seasons don't change, so each is indexed once. The
  // current season keeps a running list (`curIdx`): built once by a scan, then a player joins it when he
  // gets his first stat line of the season (addStatRow), so the daily refresh never walks every player
  // ever saved (a long league has tens of thousands retired). `seasonDirty()` drops the lists after an
  // edit that adds or moves stat lines (God Mode clones, imports).
  private seasonIdx = new Map<number, number[]>();
  private curIdx: { y: number; ids: Set<number> } | null = null;
  playersIn(season: number): any[] {
    const P = this.db.P,
      has = (p: any) => (p.stats || []).some((r: any) => r.season === season);
    if (season >= this.Y) {
      if (!this.curIdx || this.curIdx.y !== season)
        this.curIdx = { y: season, ids: new Set((Object.values(P) as any[]).filter(p => !p.gone && has(p)).map(p => p.id)) };
      const out: any[] = [];
      this.curIdx.ids.forEach(id => {
        const p = P[id];
        if (p && !p.gone && (!p.retired || (p.retired.season ?? 0) >= season)) out.push(p);
      });
      return out;
    }
    let ids = this.seasonIdx.get(season);
    if (!ids) {
      ids = (Object.values(P) as any[]).filter(has).map(p => p.id);
      this.seasonIdx.set(season, ids);
    }
    return ids.map(id => P[id]).filter(Boolean);
  }
  seasonDirty() {
    this.seasonIdx.clear();
    this.curIdx = null;
  }

  // A simple PER: efficiency per minute, scaled so the league average is 15.
  // PER (2026-11-01): Hollinger's full formula (advanced.ts hollingerU), in the season's league context with his
  // team's assist rate and pace when the line has a team (a season row), else a league-average team; scaled so the
  // league's minute-weighted average is 15. A season with no team totals kept uses the old efficiency per minute.
  perOf(t, season, tid?: number) {
    if (!t || !t.min) return 0;
    if (t.perM != null) return t.perM / t.min; // a real player's season before the league began: his actual PER × minutes
    const L = this.perLeague(season);
    if (!L) {
      const lr = this.db.lgRate?.[season] || 0.55;
      return (15 * (this.eff(t) / t.min)) / lr;
    }
    const T = L.teams[tid ?? t.tid ?? t._tid] || null;
    return (15 * hollingerU(t, L.lg, T) * (T ? L.pace / Math.max(1, T.pace) : 1)) / L.lgA;
  }
  private perCache = new Map<number, { k: string; v: any }>();
  // A season's league totals, teams (with pace) and minute-weighted aPER, kept until another game is played.
  perLeague(season: number): { lg: any; teams: Record<number, any>; pace: number; lgA: number } | null {
    const s = this.state,
      src = season === this.Y ? s?.tstats : (s?.tstatsHist || {})[season];
    if (!src) return null;
    const TT = Object.entries(src).filter(([, t]: any) => t && t.gp) as [string, any][],
      gp = TT.reduce((a, [, t]) => a + t.gp, 0);
    if (gp < 10) return null;
    const k = season + ':' + gp,
      c = this.perCache.get(season);
    if (c && c.k === k) return c.v;
    const lg: any = {};
    TT.forEach(([, t]) => PER_TEAM_FIELDS.forEach(f => (lg[f] = (lg[f] || 0) + (t[f] || 0))));
    const teams: Record<number, any> = {};
    TT.forEach(([tid, t]) => (teams[+tid] = { ...t, pace: this.possOf(t) / t.gp }));
    const pace = this.possOf(lg) / lg.gp;
    let a = 0,
      w = 0;
    this.playersIn(season).forEach(p => {
      const rs = (p.stats || []).filter(r => r.season === season && !r.po && r.min > 0);
      rs.forEach(r => {
        const T = teams[r.tid] || null;
        a += hollingerU(r, lg, T) * (T ? pace / Math.max(1, T.pace) : 1) * r.min;
        w += r.min;
      });
    });
    const v = { lg, teams, pace, lgA: w && a > 0 ? a / w : 1 };
    this.perCache.set(season, { k, v });
    return v;
  }

  // Per-game averages shown across the app = season totals ÷ games played.
  refreshAverages(ids: number[]) {
    const P = this.db.P,
      Y = this.Y;
    let e = 0,
      m = 0;
    this.playersIn(Y).forEach(p => {
      const t = this.seasonTotals(p, Y);
      if (t) {
        e += this.eff(t);
        m += t.min;
      }
    });
    if (m) (this.db.lgRate = this.db.lgRate || {})[Y] = e / m;
    new Set(ids).forEach(id => {
      const p = P[id],
        t = this.seasonTotals(p, Y);
      if (!t) {
        Object.assign(p, { gp: 0, min: 0, pts: 0, reb: 0, ast: 0, per: 0 });
        return;
      }
      const r1 = v => +(v / t.gp).toFixed(1);
      Object.assign(p, {
        gp: t.gp,
        min: r1(t.min),
        pts: r1(t.pts),
        reb: r1(t.orb + t.drb),
        ast: r1(t.ast),
        per: +this.perOf(t, Y).toFixed(1),
        ts: +this.tsOf(t).toFixed(3),
        usg: +this.usgOf(t).toFixed(1),
      });
    });
  }

  // Build the balanced rounds first. Stagger each round across adjacent dates.
  buildSchedule(n, rnd: () => number = Math.random, calendar = false) {
    // Turns games around until every team hosts as many as it plays away (41 and 41): from a team with a home game too many,
    // along games each next team hosts, to one with a home game too few. (Until 2026-12-25 eight to ten teams had 40 or 42.)
    const evenHome = (days: number[][][], home: number[], away: number[]) => {
      for (let from = home.findIndex((h, t) => h > away[t]); from >= 0; from = home.findIndex((h, t) => h > away[t])) {
        const by = new Map<number, number[]>([[from, []]]), // team → the game that leads to it
          line = [from];
        let to = -1;
        for (const t of line) {
          if (home[t] < away[t]) {
            to = t;
            break;
          }
          for (const day of days)
            for (const game of day)
              if (game[0] === t && !by.has(game[1])) {
                by.set(game[1], game);
                line.push(game[1]);
              }
        }
        if (to < 0) return;
        home[from]--;
        away[from]++;
        home[to]++;
        away[to]--;
        for (let t = to; t !== from;) {
          const game = by.get(t)!,
            host = game[0];
          game.reverse();
          t = host;
        }
      }
    };
    const shuffle = a => {
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(rnd() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    };
    const ids = shuffle(Array.from({ length: n }, (_, i) => i)),
      rounds: any[] = [];
    for (let r = 0; r < n - 1; r++) {
      const pairs: any[] = [];
      for (let i = 0; i < n / 2; i++) {
        const a = ids[i],
          b = ids[n - 1 - i];
        pairs.push((r + i) % 2 ? [a, b] : [b, a]);
      }
      rounds.push(pairs);
      ids.splice(1, 0, ids.pop());
    }
    // Home court goes to whichever side has hosted less so far, so everyone ends near 41/41.
    const days: any[] = [],
      home = new Array(n).fill(0),
      away = new Array(n).fill(0);
    while (days.length < 82) {
      for (const i of shuffle(rounds.map((_, k) => k))) {
        if (days.length >= 82) break;
        days.push(
          rounds[i].map(([x, y]) => {
            const xHome = home[x] - away[x] < home[y] - away[y] || (home[x] - away[x] === home[y] - away[y] && rnd() < 0.5);
            const [h, a] = xHome ? [x, y] : [y, x];
            home[h]++;
            away[a]++;
            return [h, a];
          }),
        );
      }
    }
    evenHome(days, home, away);
    if (!calendar) return days;
    const dates: number[][][] = Array.from({ length: this.ruleCalendarDay(81) + 1 }, () => []);
    days.forEach((pairs, round) => {
      const date = this.ruleCalendarDay(round);
      pairs.forEach((pair, i) => {
        // Keep the final round together so awards and the play-in open after every club finishes.
        const late =
          round > 0 &&
          round < 81 &&
          ((Math.imul(pair[0] + 1, 2654435761) ^ Math.imul(round + 1, 1597334677) ^ Math.imul(i + 3, 2246822519)) >>> 0) % 101 < 50;
        dates[date + Number(late)].push(pair);
      });
    });
    return dates;
  }

  private ruleCalendarDay(round: number) {
    return Math.round(round * 2.14);
  }
  ruleSlot(round: number) {
    return this.db.calendarV ? this.ruleCalendarDay(round) : round;
  }
  ruleElapsed(from: number, to: number) {
    if (!this.db.calendarV) return to - from;
    const round = (day: number) => {
      const estimate = Math.floor(day / 2.14);
      return this.ruleCalendarDay(estimate + 1) <= day ? estimate + 1 : estimate;
    };
    return round(to) - round(from);
  }
  ruleWaitSlot(from: number, rounds: number) {
    return this.db.calendarV ? from + this.ruleSlot(rounds) : from + rounds;
  }
  fmtRuleWait(from: number, rounds: number) {
    const slot = this.ruleWaitSlot(from, rounds);
    return this.db.calendarV ? SHORT_DATE.format(new Date(this.Y - 1, 9, 21 + slot)) : this.fmtS(slot);
  }

  // The user's game on a schedule day: { opp, home }.
  userGame(day, tid = this.state.me) {
    const game = this.db.days[day]?.find(([home, away]) => home === tid || away === tid);
    return game ? { day, opp: game[0] === tid ? game[1] : game[0], home: game[0] === tid } : null;
  }
  nextUserGame(day: number, tid = this.state.me) {
    for (let slot = Math.max(0, day); slot < this.db.days.length; slot++) {
      const game = this.userGame(slot, tid);
      if (game) return game;
    }
    return null;
  }
  remainingGames(tid: number, day: number) {
    return this.db.days.slice(day).filter(games => games.some(([h, a]) => h === tid || a === tid)).length;
  }
  restDays(tid: number, day: number) {
    for (let slot = day - 1; slot >= 0; slot--)
      if (this.userGame(slot, tid)) {
        return Math.max(0, Math.round((this.dateOf(day).getTime() - this.dateOf(slot).getTime()) / 86400000) - 1);
      }
    return 3;
  }
  static REST_GAMES = 10;
  static REST_P = 0.4;
  // Load management (2026-11-08): the base chance an AI star sits the second night of a back-to-back, and the minutes a
  // comfortable contender (comfyContender) takes off each of its top three a night.
  static MGR_B2B = 0.2;
  static MGR_MIN = 2.5;
  // Winning 60% of its games after 15 or more: in the playoff picture with room to spare.
  comfyContender(s, tid) {
    const t = s.teams[tid],
      gp = t.w + t.l;
    return s.phase === 'regular' && gp >= 15 && t.w / gp >= 0.6;
  }
  // His team's playoff seed can't change any more: a top-six seed it can't climb from (the team above is out of reach) or
  // fall from (the team below can't catch it), with the games each has left.
  seedLocked(s, tid) {
    const t = s.teams[tid],
      conf = this.seeds(s, t.conf),
      i = conf.indexOf(tid),
      left = (x: any) => Math.max(0, 82 - x.w - x.l);
    if (i < 0 || i > 5) return false;
    const up = i > 0 ? s.teams[conf[i - 1]] : null,
      down = conf[i + 1] != null ? s.teams[conf[i + 1]] : null;
    return (!up || t.w + left(t) < up.w) && (!down || down.w + left(down) < t.w);
  }
  // A conference, best first (standings.ts: the NBA's tiebreakers).
  seeds(s, conf): number[] {
    return (standings(this, s).conf[conf] || []).slice();
  }
  // ── Postseason ──────────────────────────────────────────────────────────────────
  // Play-in per conference: A = 7 v 8 (winner is the 7 seed), B = 9 v 10, C = loser A v
  // winner B for the 8 seed. Then four best-of-7 rounds, East and West separately, with
  // the conference champions meeting in the Finals. Home court: 2-2-1-1-1 to the higher seed.
  startPlayin() {
    if (this.mailWaiting()) return;
    this.setState(s => {
      if (s.phase !== 'regular' || this.gamesPlayed(s) < 82) return null;
      ccpPlay(this, s, 999); // the CCP finishes its season (playoffs in early April)
      const seeds: any = {},
        playin: any = {};
      ['East', 'West'].forEach(c => {
        const sd = this.seeds(s, c);
        seeds[c] = sd;
        playin[c] = [
          { id: 'A', label: '7 vs 8', a: sd[6], sa: 7, b: sd[7], sb: 8 },
          { id: 'B', label: '9 vs 10', a: sd[8], sa: 9, b: sd[9], sb: 10 },
          { id: 'C', label: 'For the 8 seed', a: null, sa: null, b: null, sb: null },
        ];
      });
      const aw = computeAwards(this, s),
        P = this.db.P,
        T = s.teams,
        lgLog = s.lgLog.slice(),
        news = (s.news || []).slice();
      const LB = {
        mvp: 'Most Valuable Player',
        dpoy: 'Defensive Player of the Year',
        roy: 'Rookie of the Year',
        smoy: 'Sixth Man of the Year',
        mip: 'Most Improved Player',
      };
      Object.keys(LB).forEach(k => {
        const w = aw[k][0];
        if (!w) return;
        lgLog.unshift({
          day: s.day,
          type: 'Award',
          teams: T[w.tid]?.abbr || 'League',
          pids: [w.pid],
          text: P[w.pid].name + ' (' + (T[w.tid]?.abbr || 'FA') + ') is the ' + LB[k] + ': ' + w.line,
        });
        if (k === 'mvp' && T[w.tid])
          news.unshift({
            day: s.day,
            season: this.Y,
            kind: 'award',
            tid: w.tid,
            ...ownerSays(T[w.tid]),
            pids: [w.pid],
            quote: P[w.pid].name + ' carried this franchise all year. Nobody in this league was more valuable, and nobody worked harder.',
          });
      });
      (aw.defs || [])
        .filter(d => !d.numTeams && !d.statRange && !['MVP', 'DPOY', 'ROY', 'SMOY', 'MIP'].includes(d.shortName))
        .forEach(d => {
          const w = aw.list?.[d.shortName]?.[0];
          if (w)
            lgLog.unshift({
              day: s.day,
              type: 'Award',
              teams: T[w.tid]?.abbr || 'League',
              pids: [w.pid],
              text: P[w.pid].name + ' (' + (T[w.tid]?.abbr || 'FA') + ') wins the ' + d.name + ': ' + w.line,
            });
        });
      if (aw.coy[0])
        lgLog.unshift({
          day: s.day,
          type: 'Award',
          teams: T[aw.coy[0].tid].abbr,
          text: aw.coy[0].name + ' (' + T[aw.coy[0].tid].abbr + ') is the Coach of the Year: ' + aw.coy[0].line,
        });
      // The luxury tax is assessed on the last day of the regular season.
      const cap = { ...(s.cap || {}) };
      T.forEach(t => {
        const pay = teamSalary(this, s, t.tid),
          c = { ...(cap[t.tid] || {}) };
        c.taxHist = [...(c.taxHist || []), pay > this.TAX];
        c.ap2Hist = [...(c.ap2Hist || []), rulesOf(s) === 'aprons' && pay > this.AP2]; // only seasons under the apron rules count
        cap[t.tid] = c;
      });
      return { phase: 'playin', seeds, playin, cap, awards: { ...(s.awards || {}), [this.Y]: aw }, lgLog, news };
    });
  }
  playinPending(pi) {
    const out: any[] = [];
    ['East', 'West'].forEach(c => {
      const [A, B] = pi[c];
      [A, B].forEach(x => {
        if (!x.done) out.push({ c, x });
      });
    });
    if (out.length) return out;
    ['East', 'West'].forEach(c => {
      const C = pi[c][2];
      if (!C.done) out.push({ c, x: C });
    });
    return out;
  }
  // One postseason game: simulated (or the finished Live Game), logged, stats on the playoff line.
  private postGame(s, home, away, forced, kind, finals?) {
    const pick = (s.godWin || {})[this.Y + ':' + s.day + ':' + home + ':' + away]; // God Mode: a winner ticked on the Daily or Team schedule
    const res =
      forced && forced.home.tid === home && forced.away.tid === away
        ? forced
        : pick != null
          ? this.playFixed(s, home, away, pick)
          : this.playGame(s, home, away);
    this.addBox(res, true);
    const bid = this.keepBox(res, s.day, kind);
    if (finals)
      [res.home, res.away].forEach(sd =>
        Object.entries(sd.box).forEach(([k, b]: any) => {
          if (b.min <= 0) return;
          const t = (finals[k] = finals[k] || {
            gp: 0,
            min: 0,
            pts: 0,
            fgm: 0,
            fga: 0,
            tpm: 0,
            tpa: 0,
            ftm: 0,
            fta: 0,
            orb: 0,
            drb: 0,
            ast: 0,
            stl: 0,
            blk: 0,
            tov: 0,
            pf: 0,
            pm: 0,
          });
          t.gp++;
          Object.keys(t).forEach(f => {
            if (f !== 'gp') t[f] += b[f] || 0;
          });
        }),
      );
    return { res, log: { day: s.day, h: home, a: away, hp: res.home.pts, ap: res.away.pts, ot: res.ot, po: kind, bid } };
  }
  // After a postseason day's games: fatigue and injuries. Postseason games come about every other day in the NBA, so
  // each postseason day recovers two days' worth (2026-12-20: one day's recovery between daily games wore heavy-minute
  // starters down series after series and fed their injury risk, which made the playoffs a lottery).
  static PO_RECOVERY = 2;
  private postConditions(s, rosters, results, recovery = 1) {
    const mins: Record<number, number> = {},
      participating = {};
    results.forEach(res =>
      [res.home, res.away].forEach(side => {
        participating[side.tid] = rosters[side.tid];
        Object.entries(side.box).forEach(([id, b]: any) => {
          mins[+id] = (mins[+id] || 0) + b.min;
        });
      }),
    );
    this.fatigueTick(rosters, mins, recovery);
    const injuries: any[] = [];
    this.injTick(participating, s.day, s, injuries, mins);
    Object.assign(rosters, participating);
    return injuries;
  }
  simPlayin(forced?: GameResult) {
    if (this.mailWaiting() || (this.state.phase === 'playin' && !this.canPlay())) return;
    this.setState(s => {
      if (s.phase !== 'playin') return null;
      const pi = JSON.parse(JSON.stringify(s.playin)),
        todo = this.playinPending(pi),
        results: any[] = [];
      if (!todo.length) return null;
      const games = (s.games || []).slice(),
        rosters = { ...s.rosters };
      let st: any = { ...s },
        clubs = { ...(s.clubs || {}) };
      const note = (t, text) => {
        const pt = this.clubPatch(
          { ...st, clubs },
          t,
          { log: [{ date: this.fmtS(s.day), day: s.day, text }, ...((this.clubOf({ ...st, clubs }, t) || {}).log || [])] },
          clubs,
        );
        if (pt.clubs) clubs = pt.clubs;
        else st = { ...st, ...pt };
      };
      todo.forEach(({ c, x }) => {
        const { res, log } = this.postGame(s, x.a, x.b, forced, 'playin');
        results.push(res);
        Object.assign(x, {
          hp: res.home.pts,
          ap: res.away.pts,
          bid: log.bid,
          done: true,
          w: res.home.pts > res.away.pts ? x.a : x.b,
          l: res.home.pts > res.away.pts ? x.b : x.a,
        });
        games.push(log);
        [x.a, x.b].forEach(t => {
          if (this.isUser(s, t))
            note(
              t,
              (x.w === t ? 'Won' : 'Lost') +
                ' the play-in (' +
                x.label +
                ') vs ' +
                s.teams[x.w === t ? x.l : x.w].abbr +
                ', ' +
                Math.max(x.hp, x.ap) +
                '–' +
                Math.min(x.hp, x.ap),
            );
        });
        if (x.id === 'B' || x.id === 'A') {
          const [A, B, C] = pi[c];
          if (A.done && B.done) Object.assign(C, { a: A.l, sa: A.l === A.a ? 7 : 8, b: B.w, sb: B.w === B.a ? 9 : 10 });
        }
      });
      const injuries = this.postConditions(s, rosters, results, Game.PO_RECOVERY);
      const alive = new Set<number>(['East', 'West'].flatMap(c => (s.seeds?.[c] || []).slice(0, 10))); // still playing: the top six and the play-in
      this.healCal({ ...s, day: s.day + 1, rosters }, rosters, alive);
      return {
        ...st,
        clubs,
        playin: pi,
        games,
        rosters,
        lgLog: [...injuries.map(x => ({ day: s.day, type: 'Injury', teams: s.teams[x.tid].abbr, text: x.text })), ...s.lgLog],
        day: s.day + 1,
      };
    });
  }
  startPlayoffs() {
    if (this.mailWaiting()) return;
    this.setState(s => {
      if (s.phase !== 'playin' || this.playinPending(s.playin).length) return null;
      const rounds: any[][] = [[]];
      ['East', 'West'].forEach(c => {
        const sd = s.seeds[c],
          [A, , C] = s.playin[c],
          top = [...sd.slice(0, 6), A.w, C.w];
        [
          [0, 7],
          [3, 4],
          [2, 5],
          [1, 6],
        ].forEach(([i, j]) => rounds[0].push({ a: top[i], sa: i + 1, b: top[j], sb: j + 1, wa: 0, wb: 0, conf: c, g: [] }));
      });
      return { phase: 'playoffs', po: { rounds, champ: null, finals: {} } };
    });
  }
  simPo(mode, forced?: GameResult) {
    if (this.mailWaiting() || (this.state.phase === 'playoffs' && !this.canPlay())) return;
    this.setState(s => {
      if (s.phase !== 'playoffs' || !s.po || s.po.champ != null) return null;
      const po = {
        ...s.po,
        finals: { ...(s.po.finals || {}) },
        cf: { ...(s.po.cf || {}) },
        rounds: s.po.rounds.map(r => r.map(x => ({ ...x, g: (x.g || []).slice() }))),
      };
      const RN = ['first round', 'conference semifinals', 'conference finals', 'Finals'];
      const W = x => (x.wa === 4 ? { t: x.a, sd: x.sa } : { t: x.b, sd: x.sb }),
        L = x => (x.wa === 4 ? x.b : x.a),
        done = x => x.wa === 4 || x.wb === 4;
      const games = (s.games || []).slice(),
        poRosters = { ...s.rosters };
      let day = s.day,
        st: any = { ...s },
        clubs = { ...(s.clubs || {}) },
        used = false;
      const note = (t, text) => {
        const pt = this.clubPatch(
          { ...st, clubs },
          t,
          { log: [{ date: this.fmtS(day), day, text }, ...((this.clubOf({ ...st, clubs }, t) || {}).log || [])] },
          clubs,
        );
        if (pt.clubs) clubs = pt.clubs;
        else st = { ...st, ...pt };
      };
      const advance = () => {
        const r = po.rounds[po.rounds.length - 1];
        if (r.length === 1) {
          po.champ = W(r[0]).t;
          po.runner = L(r[0]);
          return;
        }
        let nr: any[] = [];
        if (r.length === 2) {
          let e = W(r[0]),
            w = W(r[1]);
          if (finalsHome(this, s, e.t, w.t) === w.t) [e, w] = [w, e];
          nr = [{ a: e.t, sa: e.sd, b: w.t, sb: w.sd, wa: 0, wb: 0, conf: 'Finals', g: [] }];
        } else
          ['East', 'West'].forEach(c => {
            const cs = r.filter(x => x.conf === c);
            for (let i = 0; i < cs.length; i += 2) {
              const x = W(cs[i]),
                y = W(cs[i + 1]);
              const [hi, lo] = x.sd <= y.sd ? [x, y] : [y, x];
              nr.push({ a: hi.t, sa: hi.sd, b: lo.t, sb: lo.sd, wa: 0, wb: 0, conf: c, g: [] });
            }
          });
        po.rounds.push(nr);
      };
      const playDay = () => {
        const ri = po.rounds.length - 1,
          r = po.rounds[ri],
          results: any[] = [];
        r.forEach(x => {
          if (done(x)) return;
          const n = x.wa + x.wb,
            aHome = [0, 1, 4, 6].includes(n),
            home = aHome ? x.a : x.b,
            away = aHome ? x.b : x.a;
          const f = !used && forced && forced.home.tid === home && forced.away.tid === away ? forced : undefined;
          if (f) used = true;
          const { res, log } = this.postGame(
            { ...s, day, rosters: poRosters },
            home,
            away,
            f,
            'po',
            ri === 3 ? po.finals : ri === 2 ? po.cf : null,
          );
          results.push(res);
          games.push(log);
          const aWon = res.home.pts > res.away.pts === aHome;
          if (aWon) x.wa++;
          else x.wb++;
          x.g.push({ h: home, hp: res.home.pts, ap: res.away.pts, bid: log.bid });
          if (done(x))
            [x.a, x.b].forEach(t => {
              if (this.isUser(s, t))
                note(
                  t,
                  (W(x).t === t ? 'Won ' : 'Lost ') +
                    (ri === 3 ? 'the Finals' : 'the ' + RN[ri]) +
                    ' vs ' +
                    s.teams[t === x.a ? x.b : x.a].abbr +
                    ', ' +
                    Math.max(x.wa, x.wb) +
                    '–' +
                    Math.min(x.wa, x.wb),
                );
            });
        });
        const injuries = this.postConditions({ ...s, day, rosters: poRosters }, poRosters, results, Game.PO_RECOVERY);
        if (injuries.length)
          st.lgLog = [...injuries.map(x => ({ day, type: 'Injury', teams: s.teams[x.tid].abbr, text: x.text })), ...st.lgLog];
        day++;
        if (r.every(done)) advance();
      };
      let g = 0;
      if (mode === 'game') playDay();
      else if (mode === 'round') {
        const n0 = po.rounds.length;
        while (po.rounds.length === n0 && po.champ == null && g++ < 10) playDay();
      } else while (po.champ == null && g++ < 40) playDay();
      const out: any = { ...st, clubs, po, games, day, rosters: poRosters };
      {
        const last = po.rounds[po.rounds.length - 1],
          alive = new Set<number>(po.champ == null ? last.filter(x => !done(x)).flatMap(x => [x.a, x.b]) : []);
        this.healCal({ ...s, day, rosters: poRosters }, poRosters, alive);
      } // knocked-out teams heal on the calendar
      if (po.champ != null) {
        const T = s.teams,
          defs = awardDefs(s),
          fd = defs.find(d => d.statRange === -1),
          sd = defs.find(d => d.statRange === -2);
        const fin = po.rounds[3][0],
          fm = fd ? seriesMvp(this, s, fd, po.finals, { a: fin.a, b: fin.b, winner: po.champ }) : null;
        const sfmvp: Record<string, any> = {};
        if (sd && po.rounds[2])
          po.rounds[2].forEach(x => {
            sfmvp[x.conf] = seriesMvp(this, s, sd, po.cf, { a: x.a, b: x.b, winner: W(x).t });
          });
        const aw = { ...((s.awards || {})[this.Y] || {}), fmvp: fm, sfmvp };
        const finOf = tid => {
          let fin = 'Missed the playoffs';
          po.rounds.forEach((r, i) =>
            r.forEach(x => {
              if (x.a === tid || x.b === tid) fin = W(x).t === tid ? (i === 3 ? 'Won the title' : fin) : 'Lost in the ' + RN[i];
            }),
          );
          if (fin === 'Missed the playoffs' && ['East', 'West'].some(c => s.playin?.[c]?.some(x => x.a === tid || x.b === tid)))
            fin = 'Lost in the play-in';
          return fin;
        };
        const teams = {};
        T.forEach(
          t =>
            (teams[t.tid] = {
              rec: t.w + '–' + t.l,
              w: t.w,
              l: t.l,
              fin: finOf(t.tid),
              conf: t.conf,
              name: t.region + ' ' + t.name,
              abbr: t.abbr,
            }),
        ); // every team, for league history
        out.history = [
          {
            season: this.seasonLbl(),
            year: this.Y,
            champ: po.champ,
            runner: po.runner,
            rec: T[s.me].w + '–' + T[s.me].l,
            fin: finOf(s.me),
            teams,
            fmvp: fm?.pid,
            ring: (poRosters[po.champ] || []).slice(),
          },
          ...s.history,
        ]; // ring: the champion's roster at the final buzzer
        out.awards = { ...(s.awards || {}), [this.Y]: aw };
        out.lgLog = [
          {
            day,
            type: 'Award',
            teams: T[po.champ].abbr,
            text: T[po.champ].region + ' ' + T[po.champ].name + ' won the ' + this.seasonLbl() + ' championship',
          },
          ...(fm
            ? [
                {
                  day,
                  type: 'Award',
                  teams: T[po.champ].abbr,
                  pids: [fm.pid],
                  text: this.db.P[fm.pid].name + ' is the Finals MVP: ' + fm.line,
                },
              ]
            : []),
          ...st.lgLog,
        ];
        out.news = [
          {
            day,
            season: this.Y,
            kind: 'title',
            tid: po.champ,
            ...ownerSays(T[po.champ]),
            quote: ownerWords(
              T[po.champ],
              'This city deserved this. I promised a champion and ' + gmName(s, T[po.champ]) + ' and this group delivered one.',
            ),
          },
          ...(s.news || []),
        ];
        // The owner's year-end letter for each franchise you run.
        out.letters = { ...(s.letters || {}), [this.Y]: s.managed.map(t => yearEndLetter(this, { ...s, ...out }, t, finOf(t))) };
        out.letterUnread = s.spectator ? null : this.Y; // not opened on its own: the sim button offers "Next: Owner letter" (none in Spectator Mode)
        // Hall of Fame class of this year.
        const hofClass = voteHof(this, { ...s, awards: out.awards, history: out.history });
        if (hofClass.length) {
          out.hof = [...(s.hof || []), ...hofClass];
          out.lgLog = [
            {
              day,
              type: 'Award',
              teams: 'Hall of Fame',
              pids: hofClass.map(h => h.pid),
              text:
                'Hall of Fame class of ' +
                this.Y +
                ': ' +
                hofClass.map(h => this.db.P[h.pid].name + (h.firstBallot ? ' (first ballot)' : '')).join(', '),
            },
            ...out.lgLog,
          ];
          const top = hofClass[0],
            tp = this.db.P[top.pid],
            lt = top.tids.slice(-1)[0];
          if (T[lt])
            out.news = [
              {
                day,
                season: this.Y,
                kind: 'hof',
                tid: lt,
                ...ownerSays(T[lt]),
                pids: [top.pid],
                quote: tp.name + ' belongs in the Hall. What he gave this game will outlast all of us.',
              },
              ...out.news,
            ];
        }
      }
      return out;
    });
  }
  // The next postseason game involving a team, if any: { home, away, label }.
  nextPostGame(s, tid) {
    if (s.phase === 'playin' && s.playin) {
      const g = this.playinPending(s.playin).find(({ x }) => x.a === tid || x.b === tid);
      return g ? { home: g.x.a, away: g.x.b, label: 'Play-in · ' + g.c + ' ' + g.x.label } : null;
    }
    if (s.phase === 'playoffs' && s.po && s.po.champ == null) {
      const ri = s.po.rounds.length - 1,
        x = s.po.rounds[ri].find(y => (y.a === tid || y.b === tid) && y.wa < 4 && y.wb < 4);
      if (!x) return null;
      const n = x.wa + x.wb,
        aHome = [0, 1, 4, 6].includes(n);
      return {
        home: aHome ? x.a : x.b,
        away: aHome ? x.b : x.a,
        label: ['First round', 'Conference semifinals', 'Conference finals', 'Finals'][ri] + ' · Game ' + (n + 1),
      };
    }
    return null;
  }
  // The postseason as schedule days, for the Daily and Team schedules: every play-in and playoff game
  // played (s.games entries with po, labeled from the bracket), then the next day still to come: the
  // play-in games waiting (and the 8-seed games, teams to be decided) or the next game of every open
  // series. [{ day, stage, games: [{ h, a, stage, label, r?, tbd? }] }], in day order.
  postSchedule(s) {
    const RN = ['First round', 'Conference semifinals', 'Conference finals', 'Finals'],
      ab = (t: number) => s.teams[t]?.abbr || '?';
    const info = new Map<string, { stage: string; label: string }>();
    ['East', 'West'].forEach(c =>
      (s.playin?.[c] || []).forEach(x => {
        if (x.bid) info.set(x.bid, { stage: 'Play-in', label: c + ' play-in · ' + x.label });
      }),
    );
    (s.po?.rounds || []).forEach((r, ri) =>
      r.forEach(x => {
        let wa = 0,
          wb = 0;
        (x.g || []).forEach((g, k) => {
          const aWon = g.hp > g.ap === (g.h === x.a);
          if (aWon) wa++;
          else wb++;
          const st =
            wa === 4 || wb === 4
              ? ab(wa === 4 ? x.a : x.b) + ' wins ' + Math.max(wa, wb) + '–' + Math.min(wa, wb)
              : wa === wb
                ? 'Series tied ' + wa + '–' + wb
                : ab(wa > wb ? x.a : x.b) + ' leads ' + Math.max(wa, wb) + '–' + Math.min(wa, wb);
          if (g.bid) info.set(g.bid, { stage: RN[ri], label: (ri < 3 ? x.conf + ' · ' : '') + 'Game ' + (k + 1) + ' · ' + st });
        });
      }),
    );
    const days = new Map<number, any>(),
      add = (day: number, g: any) => {
        if (!days.has(day)) days.set(day, { day, stage: g.stage, games: [] });
        days.get(day).games.push(g);
      };
    (s.games || []).forEach(g => {
      if (!g.po) return;
      const i = info.get(g.bid) || { stage: g.po === 'playin' ? 'Play-in' : 'Playoffs', label: '' };
      add(g.day, { h: g.h, a: g.a, stage: i.stage, label: i.label, r: g });
    });
    if (s.phase === 'playin' && s.playin) {
      const todo = this.playinPending(s.playin);
      todo.forEach(({ c, x }) => add(s.day, { h: x.a, a: x.b, stage: 'Play-in', label: c + ' play-in · ' + x.label }));
      if (todo.some(({ x }) => x.id !== 'C'))
        ['East', 'West'].forEach(c =>
          add(s.day + 1, {
            h: null,
            a: null,
            stage: 'Play-in',
            label: c + ' play-in · For the 8 seed',
            tbd: 'Loser of 7 vs 8 hosts the winner of 9 vs 10',
          }),
        );
    }
    if (s.phase === 'playoffs' && s.po && s.po.champ == null) {
      const ri = s.po.rounds.length - 1;
      s.po.rounds[ri].forEach(x => {
        if (x.wa >= 4 || x.wb >= 4) return;
        const n = x.wa + x.wb,
          aHome = [0, 1, 4, 6].includes(n);
        add(s.day, {
          h: aHome ? x.a : x.b,
          a: aHome ? x.b : x.a,
          stage: RN[ri],
          label:
            (ri < 3 ? x.conf + ' · ' : '') +
            'Game ' +
            (n + 1) +
            ' · ' +
            (x.wa === x.wb
              ? 'Series tied ' + x.wa + '–' + x.wb
              : ab(x.wa > x.wb ? x.a : x.b) + ' leads ' + Math.max(x.wa, x.wb) + '–' + Math.min(x.wa, x.wb)),
        });
      });
    }
    return [...days.values()].sort((a, b) => a.day - b.day);
  }
  runLottery() {
    if (this.mailWaiting()) return;
    runCombine(this, this.state); // an older save that reached the lottery before the combine existed (workouts.ts)
    this.setState(s => {
      if (s.unemployed) return null;
      if (s.phase !== 'lottery') return null;
      // The 3-2-1 lottery (lottery.ts): all 16 lottery picks are drawn.
      const lgLog0: any[] = [];
      const f = lotteryField(this, s),
        drawn = drawLottery(f.teams),
        { order: r1 } = firstRoundOrder(this, s, drawn);
      const lotto = drawn.map((i, k) => {
        const x = f.teams[i],
          odds = lotteryOdds(f.teams)[i];
        return {
          n: k + 1,
          t: x.tid,
          from: i + 1,
          tier: x.tier,
          balls: x.balls,
          noOne: x.noOne,
          noTop5: x.noTop5,
          odds1: odds[0],
          exp: +expectedPick(odds).toFixed(1),
        };
      });
      // Teams above the 2nd apron in 3 of the last 5 seasons pick last in the first round (apron rules only).
      const demoted = rulesOf(s) === 'aprons' ? r1.filter(t => (s.cap?.[t]?.ap2Hist || []).slice(-5).filter(Boolean).length >= 3) : [];
      const first = [...r1.filter(t => !demoted.includes(t)), ...demoted],
        second = s.teams.map(t => t.tid).sort(worstFirst(this, s, 2));
      const picks = pickList(first, second);
      if (demoted.length)
        lgLog0.push(
          ...demoted.map(t => ({
            day: s.day,
            type: 'Draft',
            teams: s.teams[t].abbr,
            text: s.teams[t].region + '’s first-round pick moved to the end of the round: above the 2nd apron in 3 of the last 5 seasons',
          })),
        );
      const pr = settlePickRules(this, s, picks);
      lgLog0.push(...pr.log); // pick protections and swaps
      if (Object.keys(pr.as).length) this.db.pickAs = { ...(this.db.pickAs || {}), ...pr.as }; // the real pick each share of a pool became (txlog.ts)
      const jump = lotto.filter(x => x.n < x.exp - 0.5),
        lotHist = { ...(s.lotHist || {}), [this.Y]: Object.fromEntries(first.map((t, i) => [t, i + 1])) };
      return {
        phase: 'draft',
        picks,
        pi: 0,
        lotto,
        lotHist,
        assets: pr.assets,
        swaps: pr.swaps,
        ...(s.pools ? { pools: pr.pools } : {}),
        lotReveal: 0,
        dClass: this.Y,
        lgLog: [
          ...lgLog0,
          {
            day: s.day,
            type: 'Draft',
            teams: s.teams[lotto[0].t!].abbr,
            text:
              s.teams[lotto[0].t!].region +
              ' won the draft lottery with ' +
              lotto[0].balls +
              ' ball' +
              (lotto[0].balls === 1 ? '' : 's') +
              ' in the drum (' +
              (lotto[0].odds1 * 100).toFixed(1) +
              '% odds)' +
              (jump.length > 1 ? '. ' + jump.length + ' teams beat their expected slot.' : ''),
          },
          ...s.lgLog,
        ],
      };
    });
    if (this.state.phase === 'draft') anDraftBoard(this, this.state); // your analysts' draft boards, graded three seasons on
  }
  startPreFA() {
    if (this.mailWaiting()) return;
    const was = !!this.state.preFA;
    startPreFA(this);
    if (!was && this.state.preFA) {
      const n = [...staffExpiring(this, this.state), ...anExpiring(this, this.state)];
      if (n.length) this.setState(st => ({ notices: notify(st, n) })); // coaches' deals ending (staff.ts)
    }
  }
  startFA() {
    if (this.mailWaiting()) return;
    if (this.state.god && this.state.gmOffer?.kind === 'expiring' && !this.state.unemployed) answerOffer(this, true); // God Mode: your contract renews itself
    this.setState(s => {
      if (s.phase !== 'draft' || s.pi < s.picks.length) return null;
      if (s.gmOffer?.kind === 'expiring' && !s.unemployed) return null; // answer the owner's contract offer first
      if (!s.preFA || (!s.easy?.cap && !s.spectator && s.managed.some(t => preFAPending(this, s, t) > 0))) return null; // Pre-Free Agency first, with every decision made (the AI's, in Spectator Mode)
      // A new league year starts when free agency opens: the cap follows the projected cap
      // outlook (at most +10% a year, as the CBA allows), and every number tied to it (tax,
      // aprons, exceptions, max and min salaries) moves with it.
      const d = this.db,
        Y = this.Y + 1,
        growth = capGrowthFor(Y),
        capsBefore = { ...d.caps };
      this.refreshPrices(s.rosters); // salaries priced by league rank this year (priceOvr)
      this.marketStep(); // and at the market's level (db.mkt)
      ['CAP', 'MINP', 'TAX', 'AP1', 'AP2', 'VMIN', 'MLE', 'MAXC'].forEach(k => (d.caps[k] = +(d.caps[k] * growth).toFixed(1)));
      d.capYear = Y;
      const capLine = {
        day: s.day,
        type: 'Signing',
        teams: 'League',
        text:
          'The ' +
          (Y - 1) +
          '–' +
          String(Y).slice(2) +
          ' salary cap is $' +
          d.caps.CAP +
          'M (' +
          (growth >= 1 ? 'up ' : 'down ') +
          Math.abs((growth - 1) * 100).toFixed(1) +
          '% from $' +
          capsBefore.CAP +
          'M); tax line $' +
          d.caps.TAX +
          'M, aprons $' +
          d.caps.AP1 +
          'M and $' +
          d.caps.AP2 +
          'M.',
      };
      const extPlan = Object.keys(s.decide || {})
          .filter(k => k.startsWith('ext') && s.decide[k])
          .map(k => +k.slice(3)),
        rePlan = Object.keys(s.decide || {})
          .filter(k => k.startsWith('re') && s.decide[k])
          .map(k => +k.slice(2));
      const { faNotes, ...out } = openFreeAgency(this, s),
        Pp = this.db.P;
      // 2026-10-28: players abroad good enough for the NBA come back to its market (about a third of those 49 or better and
      // 32 or younger, half of those 53+; at most four a summer): free agents like any other, still finding their feet here.
      {
        const ov: number[] = ((out as any).overseas || s.overseas || []).slice(),
          back: number[] = [];
        ov.filter(id => {
          const p = Pp[id];
          return p?.abroad && !p.retired && p.age <= 32 && p.ovr >= 49;
        })
          .sort((a, b) => Pp[b].ovr - Pp[a].ovr)
          .forEach(id => {
            if (back.length < 4 && Math.random() < (Pp[id].ovr >= 53 ? 0.5 : 0.3)) back.push(id);
          });
        back.forEach(id => {
          const p = Pp[id],
            a = p.abroad;
          p.adjust = adjustGames(p);
          p.overseasArc = {
            ...(p.overseasArc || {}),
            back: Y,
            club: a.club,
            lg: a.lg,
            line: a.pts + ' pts · ' + a.reb + ' reb · ' + a.ast + ' ast',
            conf: Math.round(p.conf ?? 50),
          };
          delete p.abroad;
          p.ask = askOf(this, p);
          p.exp = Y;
          p.birdTid = null;
          p.yrsWith = 0;
          addTx(this, s, p, { k: 'abroad', text: 'Left ' + a.club + ' for NBA free agency' });
          out.lgLog = [
            {
              day: s.day,
              type: 'Signing',
              teams: 'FA',
              pids: [id],
              text: p.name + ' left ' + a.club + ' (' + a.lg + ') to become an NBA free agent',
            },
            ...out.lgLog,
          ];
        });
        if (back.length) {
          (out as any).overseas = ov.filter(id => !back.includes(id));
          out.fa = [...out.fa, ...back];
        }
      }
      const reLine = rePlan.filter(id => out.fa.includes(id)).map(id => Pp[id].name);
      const notices = addNotice(s, {
        tone: 'info',
        title: 'Free agency is open',
        lines: [
          ...faNotes,
          ...(reLine.length
            ? [
                'You planned to re-sign ' +
                  reLine.join(', ') +
                  ': make your offer' +
                  (reLine.length > 1 ? 's' : '') +
                  ' on the Free agency screen. Other teams can bid now too.',
              ]
            : []),
        ].filter(Boolean),
        pids: [],
      });
      const faTop = (out.fa || s.fa)
        .slice()
        .sort((a, b) => this.db.P[b].ovr - this.db.P[a].ovr)
        .slice(0, 50);
      return {
        ...out,
        notices: faNotes.length || reLine.length ? notices : s.notices,
        preFA: null,
        extPlan,
        faStart: s.day,
        faTop,
        lgLog: trimLeagueLog(
          this.stampFA({ ...s, faStart: s.day }, [...out.lgLog.slice(0, 1), capLine, ...out.lgLog.slice(1)], s.lgLog.length),
        ) /* the last 10 seasons (prune.ts) */,
        phase: 'fa',
        log: s.spectator
          ? s.log
          : this.logEntry(
              s,
              'Free agency opened. Your free agents keep their Bird rights and cap holds until they sign or you renounce them.',
            ),
      };
    });
    if (this.state.phase === 'fa') {
      teamSales(this);
      offseasonMandates(this);
      if (!this.db.coachEndY || this.db.coachEndY < this.Y) {
        this.db.coachEndY = this.Y;
        const n = [...staffContractsEnd(this, this.state), ...anContractsEnd(this, this.state)];
        if (n.length) this.setState(st => ({ notices: notify(st, n) })); // coaches whose deals ran out leave (staff.ts)
      }
    } // team sales close with the new league year; owners' payroll orders
  }
  // Free agency runs on the NBA calendar: negotiations open June 30 (day 0), the moratorium ends
  // July 6, Summer League is mid-July, then the market thins out until training camps open
  // September 30. Most of the big names agree in the first days; the rest trickle in.
  static FA_END = 92;
  // Development calibration: the share of his plan a player grows each year at a normal pace (players
  // were reaching about 89% of their planned growth by their late 20s against a design of 77%, and the
  // league filled up with stars), and the most everything that speeds him up (work ethic, the hidden
  // factor, a breakout year, his environment) can stack to: outliers exist, but not 4–8× a normal pace.
  // 2026-10-28: 0.96 → 0.86 with the later growth curve (potential.ts W_AGE): growth at 23–26 lands more fully than at 19–20, so the same plan would make about 25% more 60+ players
  static REALIZE = 0.86;
  static GROW_CAP = 1.8; // 2026-10-16: breakout years narrowed (form roll −0.5…2.2, at most 1.8× the plan; was −1…3 and 2.5×), REALIZE up 2% to keep careers the same on average
  // The chance, each summer, that any rating in the league sitting at 98 breaks through to 99 (age 31 or
  // younger): about once in 150 seasons, however many 98s there are.
  static BREAK = 1 / 150;
  faDayOf(s = this.state) {
    return s.phase === 'fa' ? Math.max(0, s.day - (s.faStart ?? s.day)) : 0;
  }
  faDate(s = this.state, fd = this.faDayOf(s)) {
    return new Date(this.Y, 5, 30 + fd);
  }
  faStage(fd: number) {
    return fd === 0
      ? 'Negotiations open at 6 p.m. ET'
      : fd < 6
        ? 'Moratorium: deals are agreed now and become official July 6'
        : fd < 10
          ? 'Deals are official'
          : fd <= 20
            ? 'Summer League in Las Vegas'
            : fd <= 60
              ? 'The quiet stretch: the market thins out'
              : fd < Game.FA_END
                ? 'Camp invites and last-minute deals'
                : 'Training camps open';
  }
  // How many moves AI teams try each day: a frenzy the first night, tapering to a trickle.
  static faPace(fd: number) {
    return fd === 0 ? 30 : fd === 1 ? 20 : fd === 2 ? 12 : fd < 6 ? 6 : fd < 10 ? 4 : fd <= 20 ? 2.5 : fd <= 45 ? 1 : fd <= 80 ? 0.6 : 1.5;
  }
  // Log entries made during free agency carry their real calendar date.
  stampFA(s, lgLog: any[], oldLen: number) {
    const n = lgLog.length - oldLen;
    if (n <= 0 || s.faStart == null) return lgLog;
    return lgLog.map((e, i) =>
      i < n && !e.date && e.day >= s.faStart
        ? { ...e, date: new Date(this.Y, 5, 30 + e.day - s.faStart).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) }
        : e,
    );
  }
  advanceFA(days) {
    if (this.mailWaiting()) return;
    this.setState(s => {
      if (s.phase !== 'fa' || (s.offerSheets || []).length || (s.agentCalls || []).length) return null;
      const fd0 = this.faDayOf(s),
        n = Math.max(0, Math.min(days, Game.FA_END - fd0));
      if (!n) return null;
      const box = { rosters: { ...s.rosters }, fa: s.fa.slice(), overseas: (s.overseas || []).slice(), cap: { ...(s.cap || {}) } },
        lgLog = s.lgLog.slice(),
        offerSheets = (s.offerSheets || []).slice(),
        sheets0 = offerSheets.length,
        calls = (s.agentCalls || []).slice(),
        calls0 = calls.length;
      let done = 0;
      // Players you're watching: ones who turned down your offer, and your own free agents.
      const P = this.db.P,
        watch = box.fa.filter(id => s.offered?.[id] || (P[id].birdTid != null && this.isUser(s, P[id].birdTid)));
      for (let d = 0; d < n; d++) {
        const fd = fd0 + d,
          pace = Game.faPace(fd),
          moves = Math.floor(pace) + (Math.random() < pace % 1 ? 1 : 0),
          st = { ...s, day: s.day + d };
        aiFreeAgencyDay(this, st, box, lgLog, offerSheets, moves, fd < 3 ? 0.94 : fd < 7 ? 0.96 : fd <= 20 ? 0.98 : 0.99, calls);
        easyFreeAgency(this, st, box, lgLog);
        done++;
        // The summer trade market (tradeLogic.ts): AI teams deal for a reason here too.
        // (2026-12-05: most days with six tries, up from 30% with four)
        if (Math.random() < 0.7) {
          const bx: any = box;
          bx.assets = bx.assets || s.assets;
          const st3 = { ...st, rosters: box.rosters, cap: box.cap, assets: bx.assets };
          for (let i = 0; i < 6; i++) {
            const x = aiTradeIdea(this, st3);
            if (x) {
              lgLog.unshift(this.execTrade(st3, bx, x, st.day));
              break;
            }
          }
        }
        if (fd === 10) lgLog.unshift(...aiExtensions(this, { ...st, rosters: box.rosters, cap: box.cap }, 0.45)); // July: the first extension window
        if ((offerSheets.length > sheets0 && !s.easy?.cap) || calls.length > calls0) break;
      } // stop the clock: an offer sheet for one of your restricted free agents, or an agent's call about one of your own
      // Easy mode answers offer sheets for your restricted free agents.
      const easyLines: string[] = [];
      if (s.easy?.cap)
        for (const o of offerSheets.slice()) {
          if (!this.isUser(s, o.to)) continue;
          const m = easyMatch(this, { ...s, rosters: box.rosters, cap: box.cap }, o),
            p = this.db.P[o.pid];
          lgLog.unshift({
            day: s.day,
            type: 'Signing',
            teams: s.teams[m ? o.to : o.from].abbr,
            pids: [o.pid],
            text:
              applySigning(this, { ...s, rosters: box.rosters }, box, m ? o.to : o.from, p, m ? { ...o.terms, method: 'bird' } : o.terms) +
              (m ? ' (matched the offer sheet, easy mode)' : ' (' + s.teams[o.to].abbr + ' declined to match, easy mode)'),
          });
          offerSheets.splice(offerSheets.indexOf(o), 1);
          if (o.to === s.me)
            easyLines.push(
              m
                ? 'Your assistant matched the ' +
                    s.teams[o.from].abbr +
                    ' offer sheet for ' +
                    p.name +
                    ' (' +
                    fmtMoney(o.terms.amt) +
                    ' × ' +
                    o.terms.years +
                    '): he stays.'
                : 'Your assistant declined to match the ' +
                    s.teams[o.from].abbr +
                    ' offer sheet for ' +
                    p.name +
                    ': he signed there (' +
                    fmtMoney(o.terms.amt) +
                    ' × ' +
                    o.terms.years +
                    ').',
            );
        }
      let notices = s.notices;
      const T = s.teams,
        lines: string[] = [],
        pids: number[] = [];
      watch.forEach(id => {
        if (box.fa.includes(id)) return;
        const t = this.tidOf(box.rosters, id);
        if (t < 0 || this.isUser(s, t)) return;
        const p = P[id],
          o = s.offered?.[id];
        lines.push(
          o
            ? p.name +
                ', who turned down your offer (' +
                fmtMoney(o.amt) +
                ' × ' +
                o.years +
                '), signed with the ' +
                T[t].region +
                ' ' +
                T[t].name +
                ': ' +
                contractLine(this, p) +
                '.'
            : p.name +
                '’s agent: “He’s moving on. He signed with the ' +
                T[t].region +
                ' ' +
                T[t].name +
                ': ' +
                contractLine(this, p) +
                '.”',
        );
        pids.push(id);
      });
      if (easyLines.length)
        notices = addNotice({ notices }, { tone: 'info', title: 'Offer sheets answered (easy mode)', lines: easyLines });
      if (lines.length)
        notices = addNotice(
          { notices },
          { tone: 'bad', title: lines.length === 1 ? 'Signed elsewhere' : lines.length + ' players signed elsewhere', lines, pids },
        );
      offerSheets.slice(sheets0).forEach(o => {
        if (o.to !== s.me) return;
        const p = P[o.pid];
        notices = addNotice(
          { notices },
          {
            tone: 'info',
            title: 'Offer sheet for ' + p.name,
            lines: [
              'The ' +
                T[o.from].region +
                ' ' +
                T[o.from].name +
                ' signed your restricted free agent ' +
                p.name +
                ' to an offer sheet: ' +
                fmtMoney(o.terms.amt) +
                ' × ' +
                o.terms.years +
                '.',
              'Match it to keep him, or decline and he goes there. Answer on the Cap sheet; free agency is paused until you do.',
            ],
            pids: [o.pid],
          },
        );
      });
      if (fd0 < 6 && fd0 + done >= 6 && (s.extPlan || []).length) {
        const xs = s.extPlan.filter(id => (box.rosters[s.me] || []).includes(id)).map(id => P[id]);
        if (xs.length)
          notices = addNotice(
            { notices },
            {
              tone: 'info',
              title: 'The extension window is open',
              lines: [
                'It’s July 6: you planned to extend ' +
                  xs.map(p => p.name).join(', ') +
                  '. Open each player’s Contract tab to make an offer.',
              ],
              pids: xs.map(p => p.id),
            },
          );
      }
      this.healIdle({ ...s, ...box, day: s.day + done }); // unsigned players heal over the summer
      calls.slice(calls0).forEach(c => {
        notices = addNotice({ notices }, agentCallNotice(this, s, c));
      });
      return {
        ...box,
        notices,
        lgLog: this.stampFA(s, lgLog, s.lgLog.length),
        offerSheets,
        agentCalls: calls,
        day: s.day + done,
        faPrev: s.day,
      };
    });
    offseasonMandates(this); // the owner's payroll order follows your payroll through the summer
    if (this.state.phase === 'fa') this.runSummerLeague(); // Summer League days now due (none before July 10: a quick check)
  }
  // Summer League (summerLeague.ts): the July days now due (games, then at the final the standouts' two-ways, your
  // notes, the champion and your scouts' intel).
  runSummerLeague() {
    const r = slAdvance(this, this.state);
    if (!r) return;
    this.setState(st => {
      let notices = st.notices;
      r.notices.forEach(n => (notices = addNotice({ notices }, n)));
      return {
        ...(r.box || {}),
        notices,
        ...(r.intel ? { intel: r.intel } : {}),
        sl: r.sl,
        lgLog: [...r.lgLog.map(x => ({ ...x, day: st.day })), ...(st.lgLog || [])],
      };
    });
  }
  startPreseason() {
    // Training camp: play out what's left of free agency first (stops if one of your restricted
    // free agents gets an offer sheet you need to answer).
    if (this.mailWaiting()) return;
    if (this.state.phase === 'fa' && !(this.state.offerSheets || []).length && !(this.state.agentCalls || []).length) {
      const left = Game.FA_END - this.faDayOf();
      if (left > 0) this.advanceFA(left);
    }
    let dealNote: any = null,
      abroadNote: any = null,
      joinNote: any = null;
    this.setState(s => {
      if (s.phase !== 'fa' || (s.offerSheets || []).length || (s.agentCalls || []).length || this.mailWaiting(s)) return null;
      snapEnd(this, s); // ratings at the end of the season, before summer development
      const P = this.db.P,
        d = this.db,
        Y = this.Y + 1,
        focusOf = (k, id) => {
          const c = this.clubOf(s, +k);
          return c ? ((c.coachAuto || {})[id] ? coachFocus(P[id]).focus : c.train?.[id] || 'Balanced') : 'Balanced';
        },
        progBy: Record<number, any[]> = {};
      (d.cls[this.Y] || []).forEach((id: number) => {
        const p = P[id];
        if (p?.r && !p.am)
          p.am = {
            r: { ...p.r },
            rx: p.rx ? { ...p.rx } : null,
            grp: p.grp,
            feel: p.intg?.feel,
            habits: Object.fromEntries(
              ['usage', 'ftr', 'turnovers', 'fouls', 'crash', 'dunk'].map(k => [
                k,
                p.ten?.[k] ?? (k === 'dunk' ? naturalDunkShare(withBody(p), p.grp) * 100 : 50),
              ]),
            ),
            ...(p.tenBase ? { zones: Object.fromEntries(['ra', 'paint', 'mid', 'c3', 'atb'].map(k => [k, p.ten[k]])) } : {}),
          };
      }); // the class's college/club game, before camp and the summer change it: their amateur stats stay put (amateurStats.ts)
      const dl = dealsYearTurn(this, s, Y);
      dealNote = dl.notice; // local TV and sponsorship deals: raises, renewals, new partners (mediaDeals.ts), on last season's record
      let rosters = { ...s.rosters },
        fa = s.fa.slice(),
        teams = dl.teams.map(t => ({ ...t, seq: [], w: 0, l: 0, hw: 0, hl: 0, rw: 0, rl: 0, look: null })),
        assets = s.assets.filter(a => a.yr > this.Y),
        log = s.log,
        lgLog = s.lgLog,
        prog: any[] = [];
      // Annual raises on contracts that began before this season.
      Object.values(rosters)
        .flat()
        .forEach((id: any) => {
          const p = P[id];
          if (p.exp >= Y && p.signed?.season !== Y) {
            if (p.pay?.[Y] != null) p.amt = p.pay[Y];
            else if (p.raise) {
              p.raiseBase ??= p.amt;
              p.amt = +(p.amt + p.raiseBase * p.raise).toFixed(2);
            }
          }
          if (p.pay && !(p.exp > Y)) delete p.pay;
        });
      // Breakthroughs to 99: one in about 150 seasons league-wide, shared among the ratings sitting at 98 this summer.
      const BK = TRAINABLE,
        at98 = [...(Object.values(rosters).flat() as number[]), ...fa].reduce((n, id) => {
          const q = P[id];
          return q?.r && q.age < 31 ? n + BK.filter(k => breakthroughEligible(q, k)).length : n;
        }, 0),
        brkP = Game.BREAK / Math.max(1, at98);
      const grow = (p, tid = -1, focus = 'Balanced') => {
        const env = envOf(this, s, p, tid, rosters),
          cm = tid >= 0 ? coachMult(coachingOf(this, s, tid, teamBudget(this, s, tid).Coaching)) : 1;
        let pen = 0;
        if (p.age < 24 && (p.minorCount || 0) >= 4) {
          pen = -2;
          moveTruePot(p, -(1 + Math.floor(Math.random() * 3)));
        }
        p.minorCount = 0;
        p.age++;
        if (p.frozen) return p.ovr;
        const a = p.age,
          rate = this.devRate(p, a),
          form = this.seasonForm(p),
          wk = p.pers?.work ?? 50,
          nz = () => (Math.random() + Math.random() + Math.random() - 1.5) * 2;
        // The offseason: his rate, shaped by personality and the hidden factor, a bit of confidence
        // from the season he just had, and luck. Now and then a young player breaks out or stalls.
        const boost =
          rate > 0
            ? Math.min(
                Game.GROW_CAP,
                this.devMult(p, rate) * env.mult * (p.dyS === this.Y ? Math.max(p.godPot != null ? 0 : -0.5, p.dy ?? 1) : 1),
              )
            : this.devMult(p, rate) * coachAging(cm); // everything that speeds him up, together at most GROW_CAP× his plan
        let x = rate * boost * (0.25 + Math.random() * 0.5) + (a <= 25 ? form * 0.8 : form * 0.3) + nz() * (a <= 24 ? 1.3 : 0.8) + pen;
        // Summer luck stays under the fixed overall upper bound and each personal rating limit.
        if (x > 0) x = Math.min(x, Math.max(0, trueT(p) - ovrExact(p))); // never past his true potential (potential.ts)
        let potD = 0;
        if (a <= 24 && (p.tpot ?? p.pot) - p.ovr >= 5) {
          const r = Math.random();
          if (r < 0.04) {
            x += 2 + Math.random() * 2;
            potD += 3;
          } else if (r < 0.07) {
            x -= 1 + Math.random();
            potD -= 4;
          }
        }
        // The year's change goes into his ratings his own way (development.ts): his body on its own
        // track, the rest into his skills by his development profile and focus, with a little noise.
        const from = p.ovr,
          dl = develop(p, x, 0.5, {
            year: this.Y,
            focus,
            keys: Game.FOCUS[focus],
            role: roleReps(this.seasonTotals(p, this.Y)),
            work: wk,
            slow: this.devMult(p, -1) * coachAging(cm),
            rnd: Math.random,
          });
        SKILLS.forEach(k => {
          const v0 = p.r[k] + (p.rx?.[k] || 0),
            room = Math.max(0, ratingLimit(p, k) - v0),
            noise = (Math.random() - 0.5) * 3;
          dl[k] = Math.min((dl[k] || 0) + ratingGrowthGain(v0 + (dl[k] || 0), noise, p.gen === k), room);
        }); // summer luck also stops at each fixed personal ceiling
        applyChange(p, dl);
        syncOvr(p);
        // A breakthrough, almost unheard of: a rating already at the top of the scale (98) makes the last step to 99.
        capToT(p);
        syncOvr(p);
        if (a <= 31 && ovrExact(p) < trueT(p) - 0.3)
          BK.forEach(k => {
            if (!breakthroughEligible(p, k) || Math.random() >= brkP) return;
            p.brk = { ...(p.brk || {}), [k]: 1 };
            if (MENTAL.includes(k)) {
              p.intg[k] = 99;
              if (p.ix) p.ix[k === 'feel' ? 'f' : 'p'] = 0;
            } else {
              p.r[k] = 99;
              if (p.rx) p.rx[k] = 0;
            }
            p.ceil[k] = 99; // the sole natural exception: a recorded, exceptionally rare breakthrough
            syncOvr(p);
            lgLog = [
              {
                day: s.day,
                type: 'Team',
                teams: s.teams[Object.keys(rosters).find(k2 => rosters[k2].includes(p.id)) as any]?.abbr || 'FA',
                pids: [p.id],
                text: p.name + ' made the jump to a 99 in ' + (RNAME[k] || k) + ', almost unheard of',
              },
              ...lgLog,
            ];
          });
        // His true ceiling moves only with real events: a breakout or a bust (above), a serious injury, a
        // rookie who couldn't adapt. A young player who stalls loses nothing up front, but the clock runs:
        // his potential (what he can still reach) shrinks with every lost year (potential.ts).
        if (a < 27) {
          const why: string[] = [],
            o0 = p.rh?.[this.Y]?.o?.ovrI ?? from,
            gain = p.ovr - o0,
            expG = Math.max(0, rate * this.devMult(p, rate));
          let pd = potD;
          const inj = (p.injHist || []).find((h: any) => h.season === this.seasonLbl() && h.games >= 40);
          if (inj) {
            pd -= 2 + Math.random() * 3;
            why.push('Setback: ' + inj.name);
          }
          if (p.draft === this.Y - 1 && form < -0.25) {
            pd -= 1 + Math.random() * 2;
            why.push('Couldn’t adapt to the NBA’s ' + (p.r.stre <= p.r.spd ? 'strength' : 'speed and pace'));
          }
          if (a <= 24 && gain <= 0 && !inj) why.push('Stalled');
          if (gain >= 0.7 * expG + 3) why.push('Breakout year');
          else if (!why.length && p.dyS === this.Y && (p.dy ?? 1) < 0.2)
            why.push(p.draft === this.Y - 2 ? 'Sophomore slump' : 'A lost year');
          if (env.mult <= 0.88)
            why.push(
              'Held back by his situation (' +
                (env.parts.slice().sort((x2, y2) => x2[1] - y2[1])[0]?.[0] || 'environment').toLowerCase() +
                ')',
            );
          else if (env.mult >= 1.12) why.push('A good place to grow');
          {
            const rl = roleLead(roleReps(this.seasonTotals(p, this.Y)), 1.3);
            if (rl && gain > 0) why.push('His role made him more of a ' + ROLE_NOUN[rl]);
          }
          if (planStatus(p) === 'behind' && a >= 22) why.push('Behind his development plan');
          moveTruePot(p, pd);
          if (why.length && p.rh?.[this.Y]) p.rh[this.Y].why = why;
        }
        // A hidden gem's ceiling surfaces each summer too (intangibles.ts), prospects included.
        if (p.gem && p.gem.left > 0 && a <= 29) {
          const gx = Math.min(p.gem.left, p.gem.add * 0.3);
          p.gem.left = +(p.gem.left - gx).toFixed(3);
          moveTruePot(p, gx);
          if (gx >= 1 && p.rh?.[this.Y]) p.rh[this.Y].why = [...(p.rh[this.Y].why || []), 'Outgrowing his projection'];
        }
        sharpen(p);
        refreshPot(p); // the league's read of his potential gets closer every year
        // A late growth spurt: extremely rare, only for teenagers and 20–21-year-olds, one inch
        // (4 height points). Wingspan never changes.
        const spurt = a <= 19 ? 0.003 : a <= 21 ? 0.001 : 0; // about one player every two or three seasons, league-wide
        if (Math.random() < spurt) {
          const inch = 1,
            hIn = this.inches(p.hgt),
            nIn = Math.min(91, hIn + inch);
          if (nIn > hIn) {
            p.hgt = Math.floor(nIn / 12) + '′' + (nIn % 12) + '″';
            setRating(p, 'hgt', Math.min(99, p.r.hgt + 4 * (nIn - hIn)));
            lgLog = [
              {
                day: s.day,
                type: 'Team',
                teams: s.teams[Object.keys(rosters).find(k2 => rosters[k2].includes(p.id)) as any]?.abbr || 'FA',
                pids: [p.id],
                text: p.name + ' grew ' + (nIn - hIn === 1 ? 'an inch' : 'two inches') + ' over the summer (now ' + p.hgt + ')',
              },
              ...lgLog,
            ];
          }
        }
        return from;
      };
      // First NBA training camp: how each rookie's game translates (translation.ts). The scouts couldn't see it.
      const camp: Record<number, string[]> = {},
        campIds: number[] = [];
      Object.keys(rosters).forEach(k =>
        rosters[k].forEach(id => {
          const p = P[id];
          if (!p?.dx || p.frozen) return;
          const e0 = ovrExact(p),
            tc = p.dx.c || 0,
            x = applyTranslation(p);
          if (!x) return;
          if (p.dv0) p.dv0.o = +(p.dv0.o + ovrExact(p) - e0).toFixed(2); // camp moved his level, not his growth: the plan moves with it (or a steal grows as if the jump were still ahead of him)
          // Camp reveals his ability within his fixed limits; it cannot raise those limits.
          capToT(p);
          syncOvr(p);
          p.perr = +((p.perr || 0) * 0.75).toFixed(2);
          refreshPot(p);
          x.pot = p.pot; // camp shows what the scouts missed; his true potential stays
          if (this.isUser(s, +k)) {
            (camp[+k] = camp[+k] || []).push((s.managed.length > 1 ? teams[k].abbr + ': ' : '') + translationLine(p, x));
            campIds.push(id);
          }
          if (Math.abs(x.to - x.from) >= 7)
            lgLog = [
              {
                day: s.day,
                type: 'Team',
                teams: teams[k].abbr,
                pids: [id],
                text:
                  'Training camp: ' +
                  p.name +
                  ' looks ' +
                  (x.to > x.from ? 'far better' : 'far worse') +
                  ' than the scouts saw (' +
                  x.from +
                  ' → ' +
                  x.to +
                  ')',
              },
              ...lgLog,
            ];
        }),
      );
      Object.keys(rosters).forEach(k =>
        rosters[k].forEach(id => {
          const from = grow(P[id], +k, focusOf(k, id));
          P[id].yrsWith = (P[id].yrsWith || 0) + 1;
          if (this.isUser(s, +k)) (progBy[+k] = progBy[+k] || []).push({ id, from, to: P[id].ovr });
        }),
      );
      fa.forEach(id => grow(P[id]));
      (s.overseas || []).forEach(id => {
        if (P[id]?.r && !P[id].retired) grow(P[id]);
      }); // free agents and players abroad: their summer too
      // His playing style catches up with his game: the AI sets it to what his new skills and role point to
      // (tendencies.ts autoTen; hand-set tendencies stay). tenPrev keeps last season's for the arrows.
      {
        const rk = optionRanks(P, rosters),
          md = this.strategies(s.teams, s, true),
          tOf = new Map<number, number>();
        Object.keys(rosters).forEach(k => rosters[k].forEach((id: number) => tOf.set(id, +k)));
        [...Object.values(rosters).flat(), ...fa, ...(s.overseas || [])].forEach((id: any) => {
          const p = P[id];
          if (!p?.r || p.retired) return;
          this.autoPos(p);
          ensureTen(p);
          p.tenPrev = { ...p.ten };
          autoTen(p, { rank: rk.get(id) ?? null, mode: md[tOf.get(id) as number], roles: this.rolesOf(p) });
        });
      }
      // Retired players keep getting older (2026-11-01): a year for everyone who retired before this summer (this
      // summer's retirees were aged above). His age when he retired stays in p.retired.age.
      (Object.values(P) as any[]).forEach(p => {
        if (p?.retired && !p.gone && p.age != null) p.age++;
      });
      // Recent production and a remaining NBA role keep veterans playing. The
      // same small voluntary-exit risk applies to managed and AI clubs.
      const retire = (id, rostered: boolean) => {
        const chance = retirementChance(P[id], this.Y, rostered);
        return chance > 0 && Math.random() < chance;
      };
      fa = fa.filter(id => {
        if (!retire(id, false)) return true;
        P[id].retired = { season: this.Y, age: P[id].age, tid: -1, why: 'Retired' };
        addTx(this, s, P[id], { k: 'retire', text: 'Retired at ' + P[id].age });
        return false;
      });
      Object.keys(rosters).forEach(k => {
        const out = rosters[k].filter(id => retire(id, true));
        out.forEach(id => {
          P[id].retired = { season: this.Y, age: P[id].age, tid: +k, why: 'Retired' };
          addTx(this, s, P[id], { k: 'retire', tid: +k, text: 'Retired at ' + P[id].age });
        });
        if (out.length) {
          rosters[k] = rosters[k].filter(id => !out.includes(id));
          out.forEach(
            id =>
              (lgLog = [{ day: s.day, type: 'Release', teams: teams[k].abbr, text: P[id].name + ' retired at ' + P[id].age }, ...lgLog]),
          );
        }
      });
      // About 100 prospects declare each year and 60 are drafted; the best ~45 undrafted players
      // sign as free agents (Exhibit 10s, two-ways, the CCP). The rest go overseas or back to school.
      // 2026-10-28: five of the undrafted who are 19 or older sign with clubs abroad instead (players raised outside the
      // US first, then the best): the pool of players abroad keeps going, and some grow into players worth bringing over
      // in their mid-20s. The oldest players abroad retire.
      const undr = d.cls[this.Y].filter(id => !s.picks.some(x => x.pid === id) && P[id]?.r && !P[id].retired);
      const abroadNew = undr
        .filter(id => (P[id].age ?? 0) >= 19)
        .sort((a, b) => +(P[b].raised !== 'US') - +(P[a].raised !== 'US') || P[b].ovr - P[a].ovr)
        .slice(0, 5);
      const left = undr.filter(id => !abroadNew.includes(id)).slice(0, 45);
      // Their first summer as pros, as for everybody else (until 2026-12-25 they skipped it: a year younger than the
      // drafted players of their class, and no better than on draft night).
      [...left, ...abroadNew].forEach(id => grow(P[id]));
      left.forEach(id => {
        Object.assign(P[id], {
          undrafted: this.Y,
          cls: 0,
          dr: null,
          draft: this.Y,
          amt: nums(this).min(0),
          ask: nums(this).min(0),
          exp: Y + 1,
          yrsWith: 0,
          yos0: 0,
        });
        fa.push(id);
      });
      abroadNew.forEach(id => {
        Object.assign(P[id], { undrafted: this.Y, cls: 0, dr: null, draft: this.Y, exp: Y + 1, yrsWith: 0, yos0: 0 });
        this.sendAbroad(P[id]);
      });
      const abroadOut = (s.overseas || []).filter(id => {
        const q = P[id];
        return q && !q.retired && (q.age >= 36 || (q.age >= 33 && Math.random() < 0.3));
      });
      abroadOut.forEach(id => {
        const q = P[id];
        q.retired = { season: this.Y, age: q.age, tid: -1, why: 'Retired abroad' };
        delete q.abroad;
      });
      [Y, Y + 1].forEach(yr =>
        (d.cls[yr] || []).forEach(id => {
          const p = P[id];
          p.age++;
          if (p.pth) {
            if (yr === Y && p.pth.k === 'hs') p.pth = { ...p.pth, k: 'col', to: { team: pickCollege(), lg: 'NCAA', country: 'US' } };
            p.from = this.prospectFrom(p);
            return;
          }
          if (yr === Y) {
            if (p.from.lg === 'High school') p.from = { team: pickCollege(), lg: 'NCAA', country: 'US' };
            else if (p.from.lg === 'Junior') p.from = { ...p.from, team: p.from.team.replace(' U18', ''), lg: 'Senior club' };
          }
        }),
      );
      d.cls[Y + 2] = [];
      for (let k = 0; k < 100 + 3 * (teams.length - 30); k++) {
        const p = this.mkProspect(23 + Math.random() * 12, Y + 2, 2, s.natW || natDefault());
        if (!maybeSon(this, p, Math.random)) maybeBrother(this, { rosters, fa }, p, Math.random);
        p.pot = this.prospectPot(p, Math.random);
        p.exp = Y + 5;
        d.cls[Y + 2].push(p.id);
      }
      d.cls[Y + 2].sort((a, b) => draftValue(P[b], P[b].pot) - draftValue(P[a], P[a].pot)).forEach((id, i) => (d.rank[id] = i + 1));
      // Picks two years out, unless the trading horizon already made them (it usually has: adding them
      // again duplicated every one of them).
      assets.push(...newPicks(s, !!s.realPicks, Y + 2, teams, new Set(assets.map(pickKey))));
      // Expansion: any even number of new franchises (chosen from the franchise database or
      // designed in Settings) join now; the league can expand again later.
      let expanded = s.expanded,
        expansion = s.expansion,
        expTeams = s.expTeams;
      const nBefore = teams.length,
        taken: { id: number; from: number; to: number }[] = [],
        moved: number[] = [];
      let real: any[] = realExpansion(this, Y, teams); // Las Vegas and Seattle, 2029-30 (realEvents.ts)
      if (s.expansion || real.length) {
        const picks = (s.expTeams || [])
          .filter(Boolean)
          .filter(n => !teams.some(t => t.abbr === n.abbr || t.region + t.name === n.region + n.name));
        const dflt = ['East', 'West']
          .map(c => FRANCHISES.find(f => f.conf === c && f.pop >= 1 && !teams.some(t => t.region === f.region || t.abbr === f.abbr)))
          .filter(Boolean)
          .map((f: any) => ({
            region: f.region,
            name: f.name,
            abbr: f.abbr,
            conf: f.conf,
            div: f.div,
            mkt: marketOf(f),
            colors: f.colors,
            icon: f.icon,
          }));
        const own = !s.expansion ? [] : picks.length >= 2 && picks.length % 2 === 0 ? picks : dflt;
        real = realExpansion(this, Y, [...teams, ...own]);
        const NEW = [...own, ...real];
        NEW.forEach(n => {
          const tid = teams.length;
          const t = {
            tid,
            ...n,
            str: 46,
            owner: n.owner || namePools().us.f[(tid * 7) % 20] + ' ' + OWNER_SURNAMES[(tid * 3) % OWNER_SURNAMES.length],
            arch: n.arch || OWNER_ARCHETYPES[tid % OWNER_ARCHETYPES.length],
            gm: namePools().us.f[(tid * 5) % 20] + ' ' + namePools().us.l[(tid * 11) % 20],
            seq: [],
            w: 0,
            l: 0,
            hw: 0,
            hl: 0,
            rw: 0,
            rl: 0,
          };
          teams.push(t);
          d.teams.push({ ...t });
          rosters[tid] = [];
          [Y, Y + 1, Y + 2].forEach(yr =>
            [1, 2].forEach(rd => assets.push({ id: yr + '-' + rd + '-' + tid, yr, rd, orig: tid, owner: tid })),
          );
        });
        const first = teams.length - NEW.length,
          newT = NEW.map((_, j) => first + j);
        // Expansion draft: each existing AI club loses one player outside its top eight.
        for (let t = 0; t < first; t++) {
          if (this.isUser(s, t)) continue;
          const ids = rosters[t]
            .slice()
            .sort((a, b) => P[b].ovr - P[a].ovr)
            .slice(8);
          if (!ids.length) continue;
          const id = ids[Math.floor(Math.random() * ids.length)];
          rosters[t] = rosters[t].filter(x => x !== id);
          const nt = newT[t % newT.length];
          rosters[nt] = [...rosters[nt], id];
          taken.push({ id, from: t, to: nt });
          addTx(this, s, P[id], { k: 'expansion', from: t, to: nt });
        }
        newT.forEach(nt => {
          while (rosters[nt].length < rosterMin(s) && fa.length) {
            const id = fa.sort((a, b) => P[b].ovr - P[a].ovr).shift();
            P[id].amt = P[id].ask;
            rosters[nt] = [...rosters[nt], id];
          }
        });
        for (let k = 0; k < NEW.length; k++) {
          const p = this.mkProspect(30 + Math.random() * 10, Y + 1, 1, s.natW || natDefault());
          p.pot = this.prospectPot(p, Math.random);
          d.cls[Y + 1].push(p.id);
        }
        expanded = (typeof s.expanded === 'number' ? s.expanded : s.expanded ? 2 : 0) + NEW.length;
        expansion = false;
        expTeams = [];
        lgLog = [
          {
            day: s.day,
            type: 'Signing',
            teams: NEW.map(n => n.abbr).join(' · '),
            text: 'The league expanded to ' + teams.length + ' teams: ' + NEW.map(n => n.region + ' ' + n.name).join(', ') + '.',
          },
          ...lgLog,
        ];
      }
      // Conferences by geography (data/geo.ts): every team west of Lebanon, Kansas in the West, east of it
      // in the East, the teams nearest the line moving across to keep them even. New franchises join the
      // nearest division with room; a team that changes conference joins the nearest one there.
      {
        const fresh = new Set(teams.slice(nBefore).map(t => t.tid));
        realign(teams.map(t => (fresh.has(t.tid) ? { ...t, div: undefined } : t))).forEach((x, i) => {
          const t = teams[i];
          if (t.conf === x.conf && t.div === x.div) return;
          if (!fresh.has(t.tid) && t.conf !== x.conf) {
            moved.push(t.tid);
            lgLog = [
              {
                day: s.day,
                type: 'Team',
                teams: t.abbr,
                text: 'Realignment: the ' + t.region + ' ' + t.name + ' move to the ' + x.conf + 'ern Conference (' + x.div + ' division)',
              },
              ...lgLog,
            ];
          }
          teams[i] = { ...t, ...x };
          const dt = d.teams.find((y: any) => y.tid === t.tid);
          if (dt) Object.assign(dt, x);
        });
        if (real.length) joinNote = expansionNotice(this, s, teams, [...fresh], taken, moved);
      }
      // Restricted free agents nobody signed take their qualifying offers; AI clubs fill to the minimum
      // (14) with minimum deals and cut to the limit (15; guaranteed money they waive stays on their cap).
      const box = {
          rosters,
          fa,
          overseas: [...(s.overseas || []).filter(id => !abroadOut.includes(id)), ...abroadNew],
          cap: { ...(s.cap || {}) },
        },
        byClub: Record<number, string[]> = {};
      const lgA: any[] = [],
        sT = { ...s, teams };
      acceptQualifyingOffers(this, sT, box, lgA, byClub);
      lastCall(this, sT, box, lgA);
      Object.keys(box.rosters).forEach(k => {
        if (this.isUser(s, +k)) return;
        fillRoster(this, sT, box, +k, lgA);
        trimRoster(this, sT, box, +k, lgA);
      });
      // Free agents with no NBA future leave the league.
      // Unsigned free agents with no NBA future leave the league (or retire when they're old).
      // 2026-10-28: most of the young and prime-age ones sign abroad instead, and some veterans (abroadMove).
      const toAbroad: number[] = [],
        abroadMove = (p: any) => {
          const ch = p.age <= 29 ? 0.85 : p.age <= 32 ? 0.6 : p.age <= 34 ? 0.35 : 0;
          if (p.ovr < 33 || Math.random() >= ch) return false;
          toAbroad.push(p.id);
          return true;
        };
      box.fa = box.fa.filter(id => {
        const p = P[id];
        if (keepFreeAgent(p, this.Y)) return true;
        if (abroadMove(p)) return false;
        p.retired = { season: this.Y, age: p.age, tid: -1, why: p.age >= 33 ? 'Retired' : 'Left the league' };
        return false;
      });
      // The market holds about 90 players into the season (the NBA's in-season pool of unsigned
      // veterans and CCP hopefuls); the rest sign abroad or move on.
      if (box.fa.length > 90) {
        const val = id => P[id].ovr + (P[id].age < 25 ? Math.max(0, P[id].pot - P[id].ovr) * 0.5 : 0) + (P[id].rfa ? 50 : 0);
        const keep = new Set(
          box.fa
            .slice()
            .sort((a, b) => val(b) - val(a))
            .slice(0, 90),
        );
        box.fa
          .filter(id => P[id].undrafted === this.Y && P[id].cls === 0)
          .sort((a, b) => P[b].pot - P[a].pot)
          .slice(0, 20)
          .forEach(id => keep.add(id)); // the draft's best undrafted rookies stay (the CCP), as camp invites and two-ways do
        box.fa.forEach(id => {
          if (retirementProduction(P[id], this.Y).useful) keep.add(id);
        }); // recent contributors remain signable; the pool cap cannot retire them indirectly
        box.fa = box.fa.filter(id => {
          if (keep.has(id)) return true;
          if (abroadMove(P[id])) return false;
          P[id].retired = { season: this.Y, age: P[id].age, tid: -1, why: P[id].age >= 32 ? 'Retired' : 'Left the league (signed abroad)' };
          addTx(this, s, P[id], { k: 'retire', text: P[id].retired.why + ' at ' + P[id].age });
          return false;
        });
      }
      // About 45 players abroad at most, so only some of them are followed there: players on your shortlists first, then
      // the most promising (the youngest, the best); the rest leave the league as before. Past 45, the least promising of
      // the players already abroad stay over there for good.
      {
        const onList0 = new Set<number>((s.lists || []).flatMap((l: any) => l.ids || [])),
          v = (id: number) =>
            P[id].ovr +
            (P[id].age < 26 ? Math.max(0, P[id].pot - P[id].ovr) * 0.5 : 0) -
            Math.max(0, P[id].age - 30) +
            (onList0.has(id) ? 100 : 0);
        const room = Math.max(0, 45 - box.overseas.length),
          go = toAbroad.slice().sort((a, b) => v(b) - v(a)),
          keepGo = go.slice(0, Math.max(room, go.filter(id => onList0.has(id)).length));
        go.filter(id => !keepGo.includes(id)).forEach(id => {
          const p = P[id];
          p.retired = { season: this.Y, age: p.age, tid: -1, why: 'Left the league (signed abroad)' };
          addTx(this, s, p, { k: 'retire', text: p.retired.why + ' at ' + p.age });
        });
        toAbroad.length = 0;
        toAbroad.push(...keepGo);
        toAbroad.forEach(id => {
          const p = P[id];
          this.sendAbroad(p);
          box.overseas.push(id);
          addTx(this, s, p, { k: 'abroad', text: 'Signed with ' + p.abroad.club + ' (' + p.abroad.lg + ')' });
          lgA.push({
            day: s.day,
            type: 'Signing',
            teams: 'Abroad',
            pids: [id],
            text: p.name + ' signed with ' + p.abroad.club + ' (' + p.abroad.lg + ')',
          });
        });
        if (box.overseas.length > OVERSEAS_MAX) {
          const keepA = new Set(
            box.overseas
              .slice()
              .sort((a, b) => v(b) - v(a))
              .slice(0, OVERSEAS_MAX),
          );
          box.overseas = box.overseas.filter(id => {
            if (keepA.has(id)) return true;
            const q = P[id];
            q.retired = { season: this.Y, age: q.age, tid: -1, why: 'Stayed abroad' };
            delete q.abroad;
            return false;
          });
        }
      }
      settleAbroad(this, box.overseas, false); // a new summer, a new price (cbaFlow.ts overseasAsk)
      // Players on your shortlists who signed abroad this summer: a note in the Mailbox.
      {
        const onList = new Set<number>((s.lists || []).flatMap((l: any) => l.ids || [])),
          went = [...abroadNew, ...toAbroad].filter(id => onList.has(id) && box.overseas.includes(id));
        if (went.length)
          abroadNote = {
            tone: 'info',
            title: (went.length === 1 ? P[went[0]].name + ' signed' : went.length + ' players on your shortlists signed') + ' abroad',
            lines: went
              .map(id => {
                const p = P[id];
                return (
                  p.name +
                  ' (' +
                  p.pos +
                  ', ' +
                  p.age +
                  ', ' +
                  p.ovr +
                  ' overall): ' +
                  p.abroad.club +
                  ', ' +
                  p.abroad.lg +
                  '. ' +
                  (p.abroad.clause === 'NBA out clause' ? 'He has an NBA out clause.' : 'His club would want a buyout.')
                );
              })
              .concat(['You can still bring them over from the Overseas screen.']),
            pids: went,
          };
      }
      rosters = box.rosters;
      fa = box.fa;
      lgLog = [...lgA, ...lgLog];
      [...Object.values(rosters).flat(), ...fa].forEach((id: any) =>
        Object.assign(P[id], { gp: 0, min: 0, pts: 0, reb: 0, ast: 0, per: 0 }),
      );
      Object.keys(rosters).forEach(k => {
        if (!this.isUser(s, +k)) {
          const o = rosters[k]
            .map(id => P[id].ovr)
            .sort((a, b) => b - a)
            .slice(0, 8);
          teams[k].str = o.reduce((a, b) => a + b, 0) / o.length - 4.3;
        }
      });
      d.calendarV = 1;
      d.days = this.buildSchedule(teams.length, Math.random, true);
      const order = teams
        .slice()
        .sort((a, b) => a.str - b.str)
        .map(t => t.tid);
      d.rank = { ...d.rank };
      d.cls[Y].sort((a, b) => draftValue(P[b], P[b].pot) - draftValue(P[a], P[a].pot)).forEach((id, i) => (d.rank[id] = i + 1));
      Object.values(progBy).forEach(x => x.sort((a, b) => b.to - b.from - (a.to - a.from)));
      [...Object.values(rosters).flat(), ...fa].forEach((id: any) => {
        if (P[id].twoWay) P[id].twoWay.games = 0;
        delete P[id].poIneligible;
        P[id].fat = 0;
        P[id].last5 = [];
        P[id].protect = false;
        P[id].minMin = 0;
        P[id].padding = false;
        P[id].moodAdj = Math.round((P[id].moodAdj || 0) / 2);
      });
      this.refreshNorms({ rosters, season: Y });
      let clubs = { ...(s.clubs || {}) },
        top: any = {};
      s.managed.forEach(t => {
        const f: any = { prog: progBy[t] || [], bonusPaid: 0, bonusYear: Y };
        if (byClub[t]) {
          const c = this.clubOf(s, t);
          f.log = [...byClub[t].map(text => ({ date: this.fmtS(s.day), day: s.day, text })), ...((c && c.log) || [])];
        }
        const pt = this.clubPatch(s, t, f, clubs);
        if (pt.clubs) clubs = pt.clubs;
        else top = { ...top, ...pt };
      });
      (this.db as any).boxes = {}; // last season's box scores go with its game log
      const qoMine = (byClub[s.me] || []).filter(x => /qualifying offer/.test(x)),
        campLines = s.managed.flatMap((t: number) => camp[t] || []);
      const campNotes = campLines.length
        ? addNotice(s, {
            tone: 'info',
            title: 'Training camp: your rookies',
            lines: [...campLines, 'Draft boards show how a player looked as an amateur; camp shows how his game carries over to the NBA.'],
            pids: campIds,
          })
        : s.notices;
      return {
        ...top,
        notices: campNotes,
        ...(qoMine.length
          ? {
              notices: addNotice(
                { notices: campNotes },
                {
                  tone: 'info',
                  title: 'Qualifying offers accepted',
                  lines: qoMine.map(x => x + ' (one year; he’s under contract with you this season).'),
                },
              ),
            }
          : {}),
        clubs,
        offered: {},
        extPlan: [],
        cap: box.cap,
        overseas: box.overseas,
        tstats: {},
        tstatsHist: { ...(s.tstatsHist || {}), [this.Y]: s.tstats || {} },
        favBench: {},
        mandateFails: {},
        season: Y,
        phase: 'preseason',
        sl: slEnd(s), // Summer League keeps no stats past training camp: standings, bracket scores and the champion only
        rosters,
        fa,
        teams,
        assets,
        day: 0,
        expansion,
        expTeams,
        games: [],
        po: null,
        playin: null,
        playinRes: [],
        lotto: null,
        picks: pickList(
          order.filter(t => !lostPick(s, Y, t)),
          order,
        ),
        pi: 0,
        dClass: Y,
        adv: {},
        expanded,
        lgLog,
        screen: s.spectator ? s.screen : 'dash',
        tTid: s.teams.find(t => !this.isUser(s, t.tid)).tid,
        tMine: [],
        tTheirs: [],
        tkMine: [],
        tkTheirs: [],
      };
    });
    this.enforceRetirement();
    offseasonMandates(this);
    if (!this.db.coachYearY || this.db.coachYearY < this.Y) {
      this.db.coachYearY = this.Y;
      const { notices: cn } = staffYear(this, this.state); // coaches grow, retire, ask for raises (staff.ts)
      coachPipeline(this, this.state); // a quarter of this year's retiring players turn to coaching (coachCareer.ts)
      cn.push(...anYear(this, this.state)); // analysts: experience, retirements, the pool (analytics.ts)
      const hl = syncHeadCoaches(this, this.state, cn); // a team whose head coach retired names a new one (carousel.ts)
      this.setState(st => ({ ...(cn.length ? { notices: notify(st, cn) } : {}), ...(hl.length ? { lgLog: [...hl, ...st.lgLog] } : {}) }));
    }
    if (dealNote) this.setState(st => ({ notices: addNotice(st, dealNote) })); // the summer's deals in the Mailbox
    if (abroadNote) this.setState(st => ({ notices: addNotice(st, abroadNote) })); // shortlisted players who signed abroad
    if (joinNote) this.setState(st => ({ notices: addNotice(st, joinNote) })); // Las Vegas and Seattle (realEvents.ts)
  }
  // Opening night: every club needs 13 players. Short-handed managed clubs sign the best
  // remaining free agents to minimum deals (logged), as the league would require.
  // Mandatory retirement age (Settings): anyone at or past it retires on the spot,
  // from a roster, free agency or a club abroad.
  enforceRetirement() {
    this.setState(s => {
      const lim = s.retireAge;
      if (!lim) return null;
      const P = this.db.P,
        gone: [number, number][] = [],
        rosters = { ...s.rosters };
      Object.keys(rosters).forEach(k => {
        const out = rosters[k].filter(id => P[id].age >= lim);
        if (out.length) {
          rosters[k] = rosters[k].filter(id => !out.includes(id));
          out.forEach(id => gone.push([id, +k]));
        }
      });
      const fa = s.fa.filter(id => {
        if (P[id].age < lim) return true;
        gone.push([id, -1]);
        return false;
      });
      const overseas = (s.overseas || []).filter(id => {
        if (P[id].age < lim) return true;
        gone.push([id, -2]);
        return false;
      });
      if (!gone.length) return null;
      let clubs = { ...(s.clubs || {}) },
        top: any = {};
      const lgLog = [
        ...gone.map(([id, t]) => {
          const p = P[id];
          p.retired = { season: this.Y, age: p.age, tid: t >= 0 ? t : -1, why: 'Reached the retirement age (' + lim + ')' };
          delete p.abroad;
          return {
            day: s.day,
            type: 'Release',
            teams: t >= 0 ? s.teams[t].abbr : t === -2 ? 'Abroad' : 'FA',
            pids: [id],
            text: p.name + ' retired at ' + p.age + ': the league’s mandatory retirement age is ' + lim,
          };
        }),
        ...s.lgLog,
      ];
      s.managed.forEach(t => {
        const mine = gone.filter(x => x[1] === t);
        if (!mine.length) return;
        const c = this.clubOf({ ...s, ...top, clubs }, t),
          pt = this.clubPatch(
            { ...s, ...top, clubs },
            t,
            {
              log: [
                ...mine.map(([id]) => ({
                  date: this.fmtS(s.day),
                  day: s.day,
                  text: P[id].name + ' retired (reached the retirement age of ' + lim + ')',
                })),
                ...(c.log || []),
              ],
            },
            clubs,
          );
        if (pt.clubs) clubs = pt.clubs;
        else top = { ...top, ...pt };
      });
      return {
        ...top,
        clubs,
        rosters,
        fa,
        overseas,
        lgLog,
        tMine: s.tMine.filter(id => !P[id].retired),
        tTheirs: s.tTheirs.filter(id => !P[id].retired),
      };
    });
  }
  // Opening night: at most 15 standard contracts (the season limit) and 3 two-ways, at least 14. Exhibit 10
  // players still on the roster become standard contracts; short clubs sign minimum deals.
  startSeason() {
    if (this.mailWaiting()) return;
    this.healIdle(this.state);
    this.setState(st => ({ assets: this.ensureAssets(st) })); // a new year of picks joins the trading horizon
    // Safety net: every overall matches its ratings on opening night (ratings.ts).
    (Object.values(this.db.P) as any[]).forEach(p => {
      if (p.r && !p.retired && !p.gone) syncOvr(p);
    });
    this.setState(s => {
      if (s.phase !== 'preseason' || s.unemployed) return null;
      const P = this.db.P,
        box = { rosters: { ...s.rosters }, fa: s.fa.slice(), overseas: (s.overseas || []).slice(), cap: { ...(s.cap || {}) } },
        lgLog = s.lgLog.slice(),
        by: Record<number, string[]> = {};
      easyCuts(this, s, box, lgLog);
      if (
        !s.managed.every(t => stdIds(this, box.rosters[t]).length <= seasonMax(s) && twoWayIds(this, box.rosters[t]).length <= TWO_WAY_MAX)
      )
        return null;
      Object.keys(box.rosters).forEach(k => {
        const t = +k;
        box.rosters[t].forEach(id => {
          if (P[id].ctype === 'ex10') P[id].ctype = 'min';
        });
        if (!this.isUser(s, t)) trimRoster(this, s, box, t, lgLog);
        const signed = fillRoster(this, s, box, t, lgLog);
        if (signed.length && this.isUser(s, t))
          by[t] = ['League minimum of ' + rosterMin(s) + ' players: signed ' + signed.join(', ') + ' to minimum deals'];
      });
      // Opening night: an owner's payroll order still unmet → his fire sale, before the first game
      // (after AI teams cut to 15, so the teams taking the contracts have room).
      const fsPatch = openingNightFireSales(this, s, box.rosters, lgLog, box.fa);
      s = { ...s, ...fsPatch };
      // AI teams still under the salary floor sign a free agent over market value (cbaFlow.ts floorSigning) or
      // take on a contract by trade (tradeLogic.ts floorTradeIdea) instead of paying the shortfall.
      const bxa: any = box;
      bxa.assets = bxa.assets || s.assets;
      s.teams.forEach(t => {
        if (this.isUser(s, t.tid)) return;
        for (let i = 0; i < 6; i++) {
          const st = { ...s, rosters: box.rosters, cap: box.cap, fa: box.fa, assets: bxa.assets };
          if (teamSalary(this, st, t.tid) >= nums(this).FLOOR - 0.5) break;
          if (floorSigning(this, st, box, t.tid, lgLog)) continue;
          const x = floorTradeIdea(this, st, t.tid);
          if (x) {
            lgLog.unshift(this.execTrade(st, bxa, x, s.day));
            continue;
          }
          // No trade: waive his least valuable player on a cheap expiring deal (the money still counts) to open a spot.
          const P0 = this.db.P,
            cut = box.rosters[t.tid]
              .filter(id => {
                const q = P0[id];
                return q.ctype !== 'twoWay' && !q.rookieScale && q.amt <= nums(this).min(10) * 1.5 && q.exp <= this.Y;
              })
              .sort((a, b) => this.pVal(P0[a], 'middle', t.tid) - this.pVal(P0[b], 'middle', t.tid))[0];
          if (cut == null || stdIds(this, box.rosters[t.tid]).length < seasonMax(s)) break;
          waivePlayer(this, st, box, t.tid, P0[cut], 'waive').forEach(text =>
            lgLog.unshift({ day: s.day, type: 'Release', teams: t.abbr, pids: [cut], text }),
          );
          if (!floorSigning(this, st, box, t.tid, lgLog)) break;
        }
      });
      // A floor trade or an owner's fire sale can take a player for nothing (2026-11-08: teams opened the season with
      // 12–13): every team fills back to the minimum.
      s.teams.forEach(t => {
        const signed = fillRoster(this, { ...s, rosters: box.rosters, cap: box.cap, fa: box.fa }, box, t.tid, lgLog);
        if (signed.length && this.isUser(s, t.tid))
          by[t.tid] = [
            ...(by[t.tid] || []),
            'Back to the league minimum of ' + rosterMin(s) + ' players: signed ' + signed.join(', ') + ' to minimum deals',
          ];
      });
      // The league always has about 90 unsigned players on opening night: journeymen back from
      // overseas, CCP veterans and late bloomers join the pool if it has run low.
      // 2026-10-17: replacement level (33–46, ages 24–32), the bench level of a new league; at 38–51 and 23–31 these
      // fillers became most of the league's deep benches and squeezed the spread of overalls from below.
      for (let k = 0; box.fa.length < 90 && k < 200; k++) {
        const age = 24 + Math.floor(Math.random() * 9),
          p = this.mkPlayer(33 + Math.random() * 13, age, s.natW || natDefault(), 0);
        Object.assign(p, { yos0: Math.max(0, age - 23), exp: this.Y + 1, inc: [], draft: this.Y - (age - 21), dr: null });
        p.amt = nums(this).min(p.yos0);
        p.ask = askOf(this, p);
        box.fa.push(p.id);
      }
      placeInGLeague(this, s, box.fa);
      ccpNewSeason(this, s, this.Y);
      ccpTopUp(this, s, box.fa); // a new CCP season (tips off in November)
      removeUnplayed(this, s);
      slimRetired(this);
      dropOldSplits(this); // this summer's retirees: remove those who never played here, trim the rest
      compactRatingHistory(this); // ratings two or more seasons back keep only what the year-by-year table shows
      shrinkGone(this); // name-only records three seasons on keep just what old draft results and transactions read
      const teams = newGms(this, s, lgLog); // teams that fired their GM have a new one
      {
        const st = { ...s, ...box };
        this.db.payOpen = +(s.teams.reduce((a, t) => a + teamSalary(this, st, t.tid), 0) / s.teams.length / this.CAP).toFixed(4);
      } // opening-night payroll ÷ cap (marketStep)
      return { ...fsPatch, ...clubLogs(this, s, by), ...box, lgLog, teams, phase: 'regular', prog: null, jobs: null };
    });
    if (this.state.phase === 'regular') {
      // Opening night: the extension deadline (AI teams finish their deals), and the media's
      // preseason predictions are locked in.
      const ext = aiExtensions(this, this.state, 0.5);
      if (ext.length) this.setState(st => ({ lgLog: [...ext, ...st.lgLog] }));
      mediaPreds(this, this.state);
      snapOpening(this, this.state); // opening-night ratings for year-over-year progress
      anOpening(this, this.state); // your analysts' projections, graded at season's end (analytics.ts)
      this.rollDevYear(this.state);
    }
  }
  // "Oct 21": one shared formatter and a per-season cache (formatting dates is slow).
  private fmtCache: { k: string; m: Map<number, string> } = { k: '', m: new Map() };
  fmtS(off) {
    const k = this.Y + '|' + (this.db.midStart ? 1 : 0);
    if (this.fmtCache.k !== k) this.fmtCache = { k, m: new Map() };
    let v = this.fmtCache.m.get(off);
    if (v == null) {
      v = SHORT_DATE.format(this.dateOf(off));
      this.fmtCache.m.set(off, v);
    }
    return v;
  }
  logEntry(st, text) {
    return [{ date: this.fmtS(st.day), day: st.day, text }, ...st.log];
  }
  flag(code) {
    return 'flags/' + this.db.C[code].iso + '.svg';
  }
  pct(t) {
    return t.w + t.l ? t.w / (t.w + t.l) : 0;
  }
  // The record as his players feel it (2026-12-24): until the team has played 20 games, the missing ones count as a win
  // and a loss in equal parts. At 0–0 nobody is losing yet.
  moodPct(t) {
    const gp = t.w + t.l;
    return gp >= 20 ? t.w / gp : (t.w + (20 - gp) / 2) / 20;
  }
  inches(h) {
    const m = String(h || '').match(/(\d+)\D+(\d+)/);
    return m ? +m[1] * 12 + +m[2] : 78;
  }
  owner2027(orig, assets, rd = 1) {
    return (assets.find(a => a.yr === this.Y && a.rd === (rd || 1) && a.orig === orig) || { owner: orig }).owner;
  }
  // db.mkt (2026-10-22): the market's level, steered each summer so league payroll sits just over the cap (marketStep).
  fair(ovr) {
    const b = this.priceOvr(ovr),
      mt = Game.midTierF(b);
    return Math.min(this.MAXC, (valueCurve(b) * mt * this.db.sf * Game.mktFor(this.db.mkt ?? 1, mt) * this.CAP) / CAPS0.CAP);
  }
  // The market factor for one price: the cheaper middle (midTierF) never goes past MKT_SHIELD; the rest of the
  // market takes all of it (2026-10-22: so a rising market lifts stars and starters, not 56s and 57s).
  static MKT_SHIELD = 1.4; // 2026-11-08: was 1.25; with the middle priced closer to full (MID_DISC) the market steers all of it
  static mktFor(m: number, mt: number) {
    if (m <= Game.MKT_SHIELD) return m;
    const depth = Math.max(0, Math.min(1, Math.abs(1 - mt) / Math.abs(Game.MID_DISC)));
    return Game.MKT_SHIELD + (m - Game.MKT_SHIELD) * (1 - depth);
  }
  // The market follows the money: each summer, before free agency, last opening night's league payroll ÷ cap
  // (db.payOpen) moves every price toward MKT_TARGET (as leagueDrift steers pace): × (target / actual)^0.6, kept
  // within 0.85–MKT_MAX. Pricing changes (or a league's own drift) can't leave payroll stuck under the cap.
  static MKT_TARGET = 1.15; // 2026-10-22: was 1.04, then 1.11; NBA payrolls average well over the cap (Bird rights), which is what puts 5–10 teams in the tax
  static MKT_MAX = 1.4; // the market's ceiling (1.25 until 2026-10-22; the middle is shielded at MKT_SHIELD)
  marketStep() {
    const d = this.db;
    if (!(d.payOpen > 0)) return;
    d.mkt = +Math.max(0.85, Math.min(Game.MKT_MAX, (d.mkt ?? 1) * Math.pow(Game.MKT_TARGET / d.payOpen, 0.6))).toFixed(4);
  }
  // The middle of the market (2026-10-18): players ranked about 40th–120th (a first-season overall of 54.5–62.5) are
  // paid 22% less, tapering back to full price by 51.5 and 65.5. Priced straight off the NBA's salary ranks, a 57
  // (about the 70th-best player) asked about $30M, where real players of that quality get $15–25M.
  // 2026-10-22: the band narrowed to about ranks 45–120 (full price from a first-season 61.5, about the 40th-best), so the
  // players just below the stars (ranks 25–45) are priced near their max, as in the NBA.
  // 2026-11-08: the discount 0.22 became a premium (MID_DISC −0.15: the middle is paid 15% over the curve). Players ranked
  // about 61–150 earned 8–9% of the cap (NBA about 12–14%) and league payroll sat at the cap (NBA about 1.15×, 5–10 tax
  // teams). The max holds stars below their worth, so in the NBA the money goes to the middle: teams pay starters and
  // sixth men for what they hope they become and to stay in contention (cbaFlow.ts pricedLevel, contracts.ts CONTEND_PREM).
  static MID_DISC = -0.15;
  static midTierF(b: number) {
    const d = b < 54.5 ? (b - 51.5) / 3 : b > 59.5 ? (61.5 - b) / 2 : 1;
    return 1 - Game.MID_DISC * Math.max(0, Math.min(1, d));
  }
  // The overall a salary is priced at: his place in today's league (db.priceQ, rostered players, taken each
  // summer as the league year turns) read off the league's first season (db.priceQ0). Before the first summer
  // the two are the same.
  priceOvr(ovr: number) {
    const cur = this.db.priceQ,
      base = this.db.priceQ0 || PRICE_Q0;
    if (!cur) return ovr;
    const n = cur.length - 1;
    if (ovr <= cur[0]) return base[0] + ovr - cur[0];
    if (ovr >= cur[n]) return base[n] + ovr - cur[n];
    let i = 0;
    while (i < n - 1 && cur[i + 1] <= ovr) i++;
    const f = cur[i + 1] > cur[i] ? (ovr - cur[i]) / (cur[i + 1] - cur[i]) : 0.5;
    return base[i] + (base[i + 1] - base[i]) * f;
  }
  refreshPrices(rosters: Record<number, number[]>) {
    this.db.priceQ = priceQuantiles(
      (Object.values(rosters).flat() as number[])
        .map(id => this.db.P[id])
        .filter(p => p?.r)
        .map(p => ovrExact(p)),
    );
  }
  // Where each AI team is headed (`all`: the teams you run too): contending, the middle, rebuilding, by its record and its
  // roster's strength. A plan doesn't follow the record day by day (2026-12-25: after a handful of games teams switched
  // between buying and selling all the time, about 160 changes of plan a season before the trade deadline; now about 20).
  // Until every team has played 20 games only the roster counts, then the record at the league's last check (planCheck).
  static PLAN_GAMES = 20;
  static PLAN_EVERY = 10;
  strategies(T, s = this.state, all = false) {
    const early = T.some(t => t.w + t.l < Game.PLAN_GAMES),
      rec = t => (early ? 0.5 : s.phase === 'regular' ? (t.look ?? this.pct(t)) : this.pct(t)),
      sc = t => rec(t) * 0.65 + (((t.str ?? 45) - 45) / 12) * 0.35;
    const srt = T.filter(t => all || !this.isUser(s, t.tid)).sort((a, b) => sc(b) - sc(a)),
      out = {};
    srt.forEach((t, i) => (out[t.tid] = i < 9 ? 'contend' : i >= 20 ? 'rebuild' : 'middle'));
    return out;
  }
  // After a day's games: every ten games from the 20th on, all teams take stock of their record at once (t.look). `was`:
  // the teams before the day. A league that comes in mid-season takes stock on its first day here.
  planCheck(was, teams) {
    const least = T => T.reduce((n, t) => Math.min(n, t.w + t.l), Infinity),
      now = least(teams),
      check = n => Math.floor((n - Game.PLAN_GAMES) / Game.PLAN_EVERY);
    if (now < Game.PLAN_GAMES || (check(now) === check(least(was)) && teams.every(t => t.look != null))) return;
    teams.forEach(t => (t.look = +this.pct(t).toFixed(3)));
  }
  // Where a team ranks, worst first: by record, or before any games by roster strength (the
  // order this season's picks were set in).
  slotOf(orig, T) {
    if (!this.gamesPlayed(this.state)) {
      const i = this.state.picks.filter(x => (x.rd || 1) === 1).findIndex(x => x.orig === orig);
      if (i >= 0) return i + 1;
    }
    const worst = worstFirst(this, { teams: T });
    return (
      T.map(t => t.tid)
        .sort(worst)
        .indexOf(orig) + 1
    );
  }
  // This year's draft order, as the draft board shows it and trades value it: the real order
  // once it's set; before that a projection, the lottery teams by expected pick under the
  // 3-2-1 lottery and everyone else worst first (by record, or by roster strength before any
  // games are played).
  private boardCache = new WeakMap<object, any[]>();
  boardOrder(s = this.state) {
    const hit = this.boardCache.get(s);
    if (hit) return hit;
    const T = s.teams,
      gp = this.gamesPlayed(s);
    let out = s.picks;
    if (['regular', 'playin', 'playoffs', 'lottery'].includes(s.phase) && gp > 0)
      out = pickList(firstRoundOrder(this, s).order, T.map(t => t.tid).sort(worstFirst(this, s, 2)));
    else if (['preseason', 'regular'].includes(s.phase) && !gp) {
      const r1 = s.picks.filter(x => (x.rd || 1) === 1).map(x => x.orig),
        ex = expectedByRank(T.length),
        L = Math.min(r1.length, ex.length - 1);
      const lot = r1
        .slice(0, L)
        .map((orig, i) => ({ orig, e: ex[i + 1] }))
        .sort((a, b) => a.e - b.e)
        .map(x => x.orig);
      out = pickList(
        [...lot, ...r1.slice(L)],
        s.picks.filter(x => x.rd === 2).map(x => x.orig),
      );
    }
    this.boardCache.set(s, out);
    return out;
  }
  // Expected slot under the 3-2-1 lottery (the worst records no longer mean the best odds).
  // This year's firsts use the draft board's order, so the two always agree.
  // For future years: the team outlook (tradeLogic.ts): projected strength from the roster, ages and
  // contracts, pulled toward the middle the further out it is.
  projSlot(k, T) {
    if (k.yr === this.Y && (k.rd || 1) === 1) {
      const x = this.boardOrder().find(p => (p.rd || 1) === 1 && p.orig === k.orig);
      if (x && this.gamesPlayed(this.state) > 0) return x.n;
    }
    void T;
    return pickSlots(this, this.state, k).reduce((a, [sl, w]) => a + sl * w, 0);
  }
  // Team tid's read of a player's potential (potential.ts): its own staff's for its own players, its
  // scouts' (the league's read plus their miss; the budget buys accuracy) for everyone else. God Mode:
  // you see the truth.
  potRead(p, tid, s = this.state) {
    if (tid == null || tid < 0 || !p) return p?.pot ?? 0;
    if (s.god && this.isUser(s, tid)) return p.tpot ?? p.pot;
    if ((s.rosters[tid] || []).includes(p.id)) return potView(p, { own: true, eye: staffFx(this, s, tid).eye });
    const v = teamRead(p, tid, scoutSd(teamBudget(this, s, tid).Scouting, !!s.easy?.scouting && this.isUser(s, tid)));
    return s.wo && worked(s, this.Y, tid, p.id) ? woPot(p, v) : v; // a pre-draft workout halves the miss (workouts.ts)
  }
  // A player's worth to a team with strategy st; tid: whose eyes (its read of his potential).
  pVal(p, st, tid?: number) {
    const pot = tid == null ? p.pot : this.potRead(p, tid),
      level = decisionOverall(p);
    const base = Math.pow(Math.max(0, level - 38), 1.9) / 10;
    const gap = Math.max(0, pot - level),
      youth = p.age <= 22 ? gap * 1.2 : p.age <= 25 ? gap * 0.6 : 0;
    const agePen = p.age >= 31 ? 0.65 : p.age >= 29 ? 0.85 : 1;
    const M = { rebuild: [p.age >= 29 ? 0.55 : 0.9, 1.7, 0.35], middle: [0.9, 1.4, 1.0], contend: [1.35, 0.5, 0.75] }[st];
    let v = base * agePen * agingEdge(this, p) * M[0] + youth * M[1]; // agingEdge: a veteran who'll hold up (a shooter) is worth more than one who'll fade (agingOutlook.ts)
    if (st === 'middle' && p.age <= 24 && pot >= 60) v += 8;
    return v + contractValue(this, p, tid == null ? 0.35 * M[2] : contractK(this, this.state, tid, st)); // tradeLogic: a bad contract costs more near the tax, less with room
  }
  // A player's worth in a trade, to team tid with strategy st. Its timeline tilts the price (a
  // contender pays a little more for help now, a rebuilding team for youth) but never far from what
  // the player would fetch around the league (his worth to a team in the middle): no team gives a
  // player away for less than 90% of that, or pays more than 115%, since it could flip him.
  tradeP(p, st, tid, giving) {
    const v = this.pVal(p, st, tid);
    if (st === 'middle' || !p) return v;
    const m = this.pVal(p, 'middle', tid);
    return giving ? Math.max(v, m - 0.1 * Math.abs(m)) : Math.min(v, m + 0.15 * Math.abs(m));
  }
  kVal(k, st, giving, T) {
    // Draft rights are worth the player (on his rookie deal), not the slot.
    const r = this.draftRights(k);
    if (r) {
      const p = this.db.P[r.pid];
      return Math.max(2, this.pVal({ ...p, amt: (r.rd || 1) === 1 ? this.rookieAmt(r.n) : nums(this).min(0), exp: this.Y + 4 }, st));
    }
    // Expected value over where it could land (tradeLogic.ts: the team outlook, uncertainty growing by year).
    void T;
    const v = pickWorth(this, this.state, k);
    return v * (PICK_M[st] || PICK_M.middle)[giving ? 1 : 0];
  }
  // A pick in a trade, with any protection you're attaching to it (s.tProt).
  tradeAsset(s, id) {
    const a = s.assets.find(x => x.id === id);
    if (!a) return null;
    const pr = (s.tProt || {})[id];
    return pr && !a.prot && a.rd === 1 ? { ...a, prot: pr } : a;
  }
  // Swap rights ("swap:2028"): the holder may trade its own first for the grantor's that year if the
  // grantor's lands higher. Worth the expected gain (bigger when the grantor looks worse) plus a little.
  swapVal(yr, holder, grantor, st, T, giving = false) {
    void T;
    return swapWorth(this, this.state, yr, holder, grantor) * (PICK_M[st] || PICK_M.middle)[giving ? 1 : 0];
  } // tradeLogic: expected gain under uncertainty
  static isSwap = (id: any) => typeof id === 'string' && id.startsWith('swap:');
  tradeItemVal(s, id, st, giving, holder, grantor) {
    if (Game.isSwap(id)) return this.swapVal(+id.slice(5), holder, grantor, st, s.teams, giving);
    const a = this.tradeAsset(s, id);
    return a ? this.kVal(a, st, giving, s.teams) : 0;
  }
  tradeItemLabel(s, id, T) {
    if (Game.isSwap(id)) return id.slice(5) + ' first-round swap rights';
    const a = this.tradeAsset(s, id);
    return a ? this.pickLabel(a, T) : '';
  }
  evalTrade(s, mine, theirs, kMine, kTheirs) {
    const P = this.db.P,
      st = this.strategies(s.teams)[s.tTid];
    const recv =
      mine.reduce((a, id) => a + this.tradeP(P[id], st, s.tTid, false), 0) +
      kMine.reduce((a, id) => a + this.tradeItemVal(s, id, st, false, s.tTid, s.me), 0);
    const give =
      theirs.reduce((a, id) => a + this.tradeP(P[id], st, s.tTid, true), 0) +
      kTheirs.reduce((a, id) => a + this.tradeItemVal(s, id, st, true, s.me, s.tTid), 0);
    const thr = Math.max(1, Math.abs(give) * 0.06);
    return { st, recv, give, diff: recv - give - thr, ok: recv - give >= thr };
  }
  // ── Injury countdowns: games and days ──────────────────────────────────────────────
  // An injury is a recovery time on the calendar: the day he's back (inj.until). He's healthy when that day
  // comes, whatever his team is doing: playing, knocked out of the playoffs, or off for the summer. The games
  // he'll miss (inj.games) count down one per game his team plays; while it isn't playing they follow the
  // days (how many of next season's games fall before he's back). Injuries are set in games at the season's
  // pace (a game every ~2.14 days), so 10 games is about three weeks, and a torn ACL 9 to 12 months.
  // Today, as a day number: game days spread over the real calendar (dateOf), fixed dates in the summer.
  calNow(s = this.state) {
    const Y = s.season || this.Y,
      ph = s.phase;
    if (ph === 'lottery') return dayNum(new Date(Y, 5, 20));
    if (ph === 'draft') return dayNum(new Date(Y, 5, s.preFA ? 28 : 25));
    if (ph === 'fa') return dayNum(this.faDate(s));
    if (ph === 'preseason') return dayNum(new Date(Y - 1, 8, 29));
    return dayNum(this.dateOf(s.day));
  }
  // The day he's back after `games` more of his team's games. last: the last game day played; gp: games
  // played through it (between game days: the defaults; inside a day's injury tick: that day).
  injUntil(s, games, last = s.day - 1, tid = -1) {
    // In season the game days run on through the playoffs and into the summer on the same calendar (dateOf):
    // the day of his first game back, or that much time later. Out of season: that much time from today.
    if (s.phase === 'regular' && this.db.calendarV) {
      const future =
        tid < 0
          ? []
          : this.db.days.flatMap((matches, day) => (day > last && matches.some(([h, a]) => h === tid || a === tid) ? [day] : []));
      if (future[games] != null) return dayNum(this.dateOf(future[games]));
      return dayNum(this.dateOf(Math.max(0, last + 1))) + Math.round(Math.max(0, games) * 2.14);
    }
    if (s.phase === 'regular' || s.phase === 'playin' || s.phase === 'playoffs') return dayNum(this.dateOf(last + Math.max(0, games) + 1));
    return this.calNow(s) + Math.round(Math.max(0, games) * 2.14);
  }
  // Next season's games that fall before a day (out of season, or while his team isn't playing).
  injGamesNext(s, until) {
    const Y = s.season || this.Y,
      open = dayNum(new Date(s.phase === 'preseason' ? Y - 1 : Y, 9, 21));
    return until <= open ? 0 : 1 + Math.floor((until - open) / 2.14);
  }
  // Everyone heals on the calendar (rosters, free agents, players abroad): when his day comes he's back,
  // whether or not his team played. Teams in `alive` are still playing (the play-in, the playoffs): their
  // players miss the postseason games before that day; everyone else's games are next season's. Returns who healed.
  healCal(s, rosters = s.rosters, alive?: Set<number>) {
    const now = this.calNow(s),
      P = this.db.P,
      healed: number[] = [];
    const step = (id: number, tid: number) => {
      const p = P[id];
      if (!p?.inj) return;
      if (p.inj.until == null) p.inj.until = this.injUntil(s, p.inj.games, s.day - 1, tid);
      if (p.inj.until <= now) {
        if (this.db.calendarV && s.phase === 'regular') this.injuryRust(p);
        this.injDone(p, s);
        delete p.inj;
        if (tid >= 0) this.injBack(s, rosters, tid, p);
        else delete p.preInj;
        healed.push(id);
        return;
      }
      if (s.phase === 'regular') {
        if (this.db.calendarV && tid >= 0) p.inj.games = this.injGamesOnCalendar(s, tid, p.inj.until);
        else if (tid < 0) p.inj.games = this.injGamesTo(s, p.inj.until);
      } else if (alive && tid >= 0 && alive.has(tid))
        p.inj.games = Math.max(1, Math.ceil((p.inj.until - now) / 2.14)); // a postseason game every ~2.14 days
      else p.inj.games = this.injGamesNext(s, p.inj.until);
    };
    Object.keys(rosters || {}).forEach(k => (rosters[k] || []).slice().forEach((id: number) => step(id, +k)));
    [...(s.fa || []), ...(s.overseas || [])].forEach((id: number) => step(id, -1));
    return healed;
  }
  // His injury is over: its entry in his injury history (p.injHist) gets the day he was back and the games
  // he actually missed (his team's games he sat out; a day-to-day knock he played through misses none).
  private injuryRust(p) {
    if (!p.inj?.major || p.inj.god || p.frozen || Math.random() >= 0.5) return '';
    const skills = ['drb', 'fg', 'tp', 'ins', 'pss'];
    const key = skills[Math.floor(Math.random() * skills.length)];
    const amount = 1 + Math.floor(Math.random() * 3);
    p.r[key] = Math.max(4, p.r[key] - amount);
    syncOvr(p);
    const note =
      ' (lost ' + amount + ' ' + { drb: 'dribbling', fg: 'mid-range', tp: 'three-point', ins: 'inside', pss: 'passing' }[key] + ')';
    if (p.injHist?.length) p.injHist[p.injHist.length - 1].lost = note;
    return note;
  }
  injDone(p, s = this.state) {
    const i = p?.inj,
      h = i?.h != null ? p.injHist?.[i.h] : null;
    if (!h || h.back != null) return;
    h.back = this.calNow(s);
    h.missed = i.miss || 0;
  }
  // A day number (calNow) as a date: "Mar 4, 2031", or "Mar 4".
  fmtDay(dn: number, year = true) {
    return new Date(dn * 864e5).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      ...(year ? { year: 'numeric' } : {}),
      timeZone: 'UTC',
    });
  }
  // God Mode: injure a player by hand (any type, or a made-up one, for `games` games). It never costs him
  // ratings, now or when he's back (god: true skips the rust a major injury can leave). On a team you run
  // he leaves the rotation like any injured player, unless it's a day-to-day knock.
  godInjure(id: number, name: string, games: number, o: { major?: boolean; dtd?: boolean } = {}) {
    this.setState(s => {
      const p = this.db.P[id];
      if (!p || !name.trim() || !(games >= 1)) return null;
      if (p.inj) this.injDone(p, s);
      const g = Math.round(games),
        inj: any = { name: name.trim(), games: g, god: true, ...(o.major ? { major: true } : {}), ...(o.dtd ? { dtd: true } : {}) };
      inj.until = this.injUntil(s, g, s.day - 1, this.tidOf(s.rosters, id));
      const rosters = { ...s.rosters },
        tid = this.tidOf(rosters, id);
      if (tid >= 0 && this.isUser(s, tid) && !inj.dtd && !p.preInj) {
        rosters[tid] = rosters[tid].slice();
        this.injAway(rosters, tid, p);
      }
      const H = (p.injHist = p.injHist || []);
      inj.h = H.length;
      H.push({
        name: inj.name,
        games: g,
        season: this.seasonLbl(),
        day: this.calNow(s),
        tm: s.teams[tid]?.abbr,
        days: Math.max(1, inj.until - this.calNow(s)),
        god: true,
        ...(inj.dtd ? { dtd: true } : {}),
        ...(inj.major ? { major: true } : {}),
      });
      p.inj = inj;
      return { rosters, gv: (s.gv || 0) + 1 };
    });
  }
  // Games and days left (null if healthy).
  injLeft(p, s = this.state) {
    const i = p?.inj;
    if (!i) return null;
    if (i.until == null) i.until = this.injUntil(s, i.games, s.day - 1, this.tidOf(s.rosters, p.id));
    return { games: Math.max(0, i.games), days: Math.max(0, i.until - this.calNow(s)) };
  }
  // "5 games / 12 days" (short: "5g / 12d").
  injText(p, short = false, s = this.state) {
    const l = this.injLeft(p, s);
    if (!l) return '';
    const d = l.days + (short ? 'd' : ' day' + (l.days === 1 ? '' : 's'));
    return !l.games && s.phase !== 'regular'
      ? d + (short ? '' : ' (back before next season)')
      : short
        ? l.games + 'g / ' + d
        : l.games + ' game' + (l.games === 1 ? '' : 's') + ' / ' + d;
  }
  // Free agents and players abroad heal on the calendar; in season their games left follow the days.
  healIdle(s) {
    this.healCal(s, s.rosters);
  }
  // In season: how many of a team's games fall before that day (this season's, then next season's).
  injGamesOnCalendar(s, tid: number, until: number) {
    const now = this.calNow(s);
    const remaining = this.db.days.slice(s.day, s.day + Math.max(0, until - now));
    return remaining.filter(games => games.some(([h, a]) => h === tid || a === tid)).length;
  }
  injGamesTo(s, until) {
    if (this.db.calendarV) return Math.max(0, Math.ceil((until - this.calNow(s)) / 2.14));
    const gp = this.gamesPlayed(s),
      left = Math.max(0, 82 - gp),
      now = this.calNow(s),
      end = dayNum(this.dateOf(s.day - 1 + left));
    if (until <= end) return Math.max(1, Math.round((until - now) / 2.14));
    return left + Math.max(0, Math.round((until - dayNum(new Date(s.season || this.Y, 9, 21))) / 2.14));
  }
  // A team you run: an injured player who won't play through it drops to the end of the roster (out of
  // the rotation), and when he's healthy he goes back to his old spot and minutes. (Without a record of
  // his spot: back among the healthy players by rating.)
  injAway(rosters, tid, p) {
    const i = (rosters[tid] || []).indexOf(p.id);
    if (i < 0) return;
    p.preInj = { tid, i, rot: p.rot ?? null };
    rosters[tid] = [...rosters[tid].filter(x => x !== p.id), p.id];
  }
  // You set the order by hand: "Keep auto sorted" switches off (it would undo your order before the next game),
  // and if the starting five changed, anyone parked by injury comes back to the bench, not to his old start.
  handOrder(st, tid, order) {
    const five = (a: number[]) =>
      a
        .slice(0, 5)
        .sort((x, y) => x - y)
        .join();
    if (five(st.rosters[tid] || []) !== five(order))
      order.forEach(id => {
        const b = this.db.P[id]?.preInj;
        if (b) b.bench = 1;
      });
    return { ...this.clubPatch(st, tid, { keepSorted: false }), rosters: { ...st.rosters, [tid]: order } };
  }
  injBack(s, rosters, tid, p) {
    const b = p.preInj;
    delete p.preInj;
    if (!this.isUser(s, tid) || !rosters[tid]?.includes(p.id)) return;
    // He goes back to his old spot unless you moved him yourself while he was out (moving him on the
    // roster forgets his spot: he stays where you put him). A player parked before spots were
    // remembered (older saves) is placed by his overall, if he's still at the end.
    const P = this.db.P,
      at0 = rosters[tid].indexOf(p.id);
    if (!b && rosters[tid].slice(at0 + 1).some(x => !P[x].inj || P[x].inj.dtd)) return;
    // If you changed the starting five while he was out, he comes back at the top of the bench instead
    // of taking back his starting spot (that would push the player you put in to the bench).
    const rest = rosters[tid].filter(x => x !== p.id),
      at =
        b && b.tid === tid ? (b.bench ? Math.max(b.i, 5) : b.i) : rest.filter(x => (!P[x].inj || P[x].inj.dtd) && P[x].ovr > p.ovr).length;
    rest.splice(Math.min(at, rest.length), 0, p.id);
    rosters[tid] = rest;
    if (b && b.tid === tid) {
      if (b.rot == null) delete p.rot;
      else p.rot = b.rot;
    } else if (p.rot === 0) delete p.rot;
  }
  // A postseason game: his team played one, so his injury is one game shorter.
  injGame(s, rosters, tid) {
    (rosters[tid] || []).forEach((id: number) => {
      const p = this.db.P[id];
      if (!p?.inj) return;
      p.inj.games--;
      if (!p.inj.dtd) p.inj.miss = (p.inj.miss || 0) + 1;
      if (p.inj.games <= 0) {
        const missed = p.inj.dtd ? 0 : p.inj.miss || 0;
        this.injDone(p, s);
        delete p.inj;
        startRamp(p, missed);
        this.injBack(s, rosters, tid, p);
      }
    });
  }
  injTick(rosters, day, s, out, mins: Record<number, number> = {}) {
    const P = this.db.P;
    const hbOf = k => 1 - (teamBudget(this, s, +k).Health - 10) / 40; // the medical staff: yours from Finances, an AI team's from its owner
    const played = new Set(
      Object.keys(rosters)
        .filter(k => rosters[k].some((id: number) => mins[id] > 0))
        .map(Number),
    ); // teams that played today: their injured players missed a game
    Object.keys(rosters).forEach(k =>
      rosters[k].forEach(id => {
        const p = P[id];
        if (p.ramp && mins[id] > 0) rampTick(p); // a game on the way back from injury (injuryReturn.ts)
        if (p.inj) {
          if (this.db.calendarV && !played.has(+k)) return;
          p.inj.games--;
          if (played.has(+k) && !mins[id]) p.inj.miss = (p.inj.miss || 0) + 1;
          if (p.inj.games <= 0 && (!this.db.calendarV || p.inj.until == null || p.inj.until <= this.calNow({ ...s, day: day + 1 }))) {
            const lost = this.injuryRust(p),
              missed = p.inj.dtd ? 0 : p.inj.miss || 0;
            if (this.isUser(s, +k)) out.push({ mine: true, tid: +k, text: p.name + ' returned from ' + p.inj.name.toLowerCase() + lost });
            this.injDone(p, s);
            delete p.inj;
            startRamp(p, missed); // a minutes limit on the way back from a long one (injuryReturn.ts)
            this.injBack(s, rosters, +k, p);
          }
          if (!p.inj || !p.inj.dtd || !mins[id]) return;
        }
        // Injury rates from the NBA's own injury database (Mack et al., Sports Health 2024, seasons
        // 2013-14 to 2018-19): 34.7 injuries per 1,000 player-games, 6.2 game-loss injuries per 10,000
        // player-minutes, and just over a third of injuries costing games. A team: ~30 injuries a
        // season, ~12 that cost games. Risk rises with minutes, age, fatigue, low endurance/strength.
        const risk =
          0.05 *
          (1 + Math.max(0, p.age - 27) * 0.05) *
          (1.45 - p.r.endu / 100) *
          (1.25 - p.r.stre / 200) *
          ((mins[id] || 0) / 30) *
          (p.pers.prone ? 1.8 : 1) *
          (1 + (p.fat || 0) / 80) *
          (p.inj ? 1.5 : 1) *
          rampRisk(p, hbOf(k)); // just back from a long injury: more likely to get hurt again
        if (s.noInj || Math.random() >= risk) return; // Settings → Injuries off (2026-11-09): nobody gets hurt
        const x = Math.random();
        let inj;
        // ~0.7% career-altering tears (about six a season league-wide), ~7% multi-week injuries,
        // ~28% short absences, and the rest (~64%) day-to-day knocks he plays through.
        // Types and recovery ranges: data/injuries.ts (2026-10-18: 5 major, 18 multi-week, 23 short, 18 day-to-day).
        if (x < 0.007) {
          const r = rollInjury(INJ_MAJOR);
          inj = { name: r.name, games: r.games, major: true };
          if (!p.frozen && r.body) {
            const [lo, ex] = r.body;
            ['spd', 'acc', 'jmp', 'stre', 'endu'].forEach(
              k2 => (p.r[k2] = Math.max(4, p.r[k2] - lo - Math.floor(Math.random() * (ex + 1)))),
            );
            syncOvr(p);
          }
        } else if (x < 0.077) inj = rollInjury(INJ_WEEKS);
        else if (x < 0.36) {
          inj = rollInjury(INJ_SHORT);
          p.minorCount = (p.minorCount || 0) + 1;
        } else inj = { ...rollInjury(INJ_DTD), dtd: true }; // plays through it, at reduced strength
        inj.games = Math.max(1, Math.round(inj.games * hbOf(k)));
        inj.until =
          s.phase === 'regular' && this.db.calendarV ? this.calNow(s) + Math.round(inj.games * 2.14) : this.injUntil(s, inj.games, day, +k);
        if (this.isUser(s, +k) && !inj.dtd && !p.preInj) {
          const thr = this.playThrough(s, +k, s.phase === 'playoffs' || s.phase === 'playin');
          if (inj.games > thr) this.injAway(rosters, +k, p);
        }
        if (p.inj) this.injDone(p, s); // a new injury on top of a knock he was playing through: that one's over
        const H = (p.injHist = p.injHist || []);
        inj.h = H.length;
        H.push({
          name: inj.name,
          games: inj.games,
          season: this.seasonLbl(),
          day: this.calNow(s),
          tm: s.teams[k]?.abbr,
          days: Math.max(1, inj.until - this.calNow(s)),
          ...(inj.dtd ? { dtd: true } : {}),
          ...(inj.major ? { major: true } : {}),
        });
        p.inj = inj;
        if (!inj.dtd) delete p.ramp; // hurt again on the way back: this comeback is over (the next one gets its own limit)
        out.push({
          mine: this.isUser(s, +k),
          major: !!inj.major,
          tid: +k,
          pid: id,
          text:
            p.name +
            ' (' +
            s.teams[k].abbr +
            '): ' +
            inj.name.toLowerCase() +
            (inj.dtd ? ', day-to-day for about ' : ', out ') +
            inj.games +
            ' game' +
            (inj.games === 1 ? '' : 's') +
            ' (about ' +
            Math.max(1, inj.until - this.calNow(s)) +
            ' days)',
        });
      }),
    );
  }
  static FOCUS: Record<string, string[]> = {
    Balanced: [],
    Shooting: ['tp', 'fg', 'ft'],
    Finishing: ['ins', 'dnk', 'lay'],
    Playmaking: ['drb', 'pss', 'oiq'],
    Defense: ['diq', 'blk', 'stl'],
    Rebounding: ['reb', 'box', 'stre'],
    Athleticism: ['spd', 'acc', 'jmp', 'stre'],
    Conditioning: ['endu'],
  };
  // Expected monthly change per attribute for a player under a training focus (devTick without the dice).
  growthPreview(s, tid, p, focus) {
    const a = p.age,
      club = this.clubOf(s, tid),
      coach = coachMult(coachingOf(this, s, tid, teamBudget(this, s, tid).Coaching)),
      wk = p.pers?.work ?? 50,
      annual = this.devRate(p),
      env = envOf(this, s, p, tid);
    const stunt = a < 24 && (p.minorCount || 0) >= 2 ? Math.max(0.4, 1 - 0.12 * p.minorCount) : 1;
    const monthly = (annual / 12) * (annual > 0 ? env.mult * stunt * (0.85 + wk / 333) : coachAging(coach)),
      keys = Game.FOCUS[focus] || [];
    const tReps = monthly > 0 && club ? tacticReps(this.effTactics(s, tid)) : null,
      repF = p.dev ? 0 : (p.min || 0) >= 12 ? 1 : 0.4;
    const dl = develop(p, monthly * (1 - ownShare(p, 'hgt')), 1 / 12, {
      year: this.Y,
      focus,
      keys,
      reps: tReps,
      repF,
      role: roleReps(this.seasonTotals(p, this.Y)),
      work: wk,
      slow: this.devMult(p, -1),
      rnd: () => 0.5,
      dry: true,
    });
    const out: Record<string, number> = {};
    Object.keys(p.r).forEach(r => {
      if (r !== 'hgt') out[r] = dl[r] || 0;
    }); // height only changes in a rare growth spurt
    return { monthly, per: out };
  }
  // Tactics a roster can run: some options need players with the right roles.
  tacticUnlocks(ids) {
    const R = ids.map(id => this.rolesOf(this.db.P[id]));
    return tacticUnlocks(role => R.filter(r => r.includes(role)).length);
  }
  // Development: how a player's overall moves is an accumulation of things, not just his age.
  //  - Potential: young players grow toward their ceiling, faster the further below it they are
  //    (on course to reach it around 27); one already at his ceiling barely moves.
  //  - Work ethic: hard workers grow faster and age slower, and keep improving without minutes
  //    (the rookie buried on the bench who lives in the gym).
  //  - Playing time, the CCP, the coaching budget, training focus, the locker room, mentors.
  //  - Traits: legacy-driven and professional players push themselves; volatile ones don't.
  //  - A hidden development factor, fixed for each player: some keep getting better for years,
  //    some peak early and never improve (the great rookie season that turns out to be his best).
  //  - The season he had: a breakout year builds confidence and raises his ceiling a little.
  //  - Luck: every year has some.
  // That decides how much his overall moves; where it lands (which ratings, his body apart from his
  // skills) is his own development profile: development.ts.
  devK(p) {
    if (p.devK == null) {
      const h = (x: number) => (((p.id * x + 11) >>> 0) % 1000) / 1000;
      p.devK = +Math.exp((h(7919) + h(104729) + h(15485863) - 1.5) * 2 * 0.28).toFixed(2);
    }
    return p.devK;
  }
  // This season's development form, rolled on opening night: progress isn't linear. Most years
  // are normal (about 1), some are breakouts (up to about 2), and some go nowhere or slip back (0 or below:
  // a player who can't adapt, loses confidence, or just has a lost year). Hard workers lean up.
  rollDevYear(s = this.state) {
    const P = this.db.P,
      g3 = () => (Math.random() + Math.random() + Math.random() - 1.5) * 2;
    // Timing too: growth that comes early (a breakout) is partly given back the next year, and a down
    // year is partly made up (a sophomore slump, then a bounce): bigger swings, same careers on average.
    [...(Object.values(s.rosters).flat() as number[]), ...(s.fa || [])].forEach(id => {
      const p = P[id];
      if (!p) return;
      const t = 0.35 * g3();
      p.dy = +Math.max(-0.5, Math.min(2.2, 1 + 0.55 * g3() + t - 0.7 * (p.dyT || 0) + ((p.pers?.work ?? 50) - 50) / 200)).toFixed(2);
      p.dyT = +t.toFixed(2);
      p.dyS = this.Y;
    });
  }
  // Expected yearly change in overall before personality, minutes and luck.
  // His development plan (potential.ts): this age's share of the way from where he came into the league
  // to his full ceiling, at his own hidden pace. Nothing makes up a lost year, and a typical player gets
  // about four fifths of the way; work ethic, the hidden factor, minutes, coaching and luck decide the rest.
  devRate(p, age = p.age) {
    if (age >= 29) return p.dv0?.n ? planRate(p, age) * paceOf(p) : 0; // 2026-10-28: aging is skill by skill now (development.ts skillAging, inside develop); a God Mode plan (potential.ts) still grows
    return planRate(p, age) * paceOf(p) * Game.REALIZE;
  }
  // Personality, traits and the hidden factor: speeds growth (rate > 0) or slows decline (rate < 0).
  devMult(p, rate) {
    const w = p.pers?.work ?? 50,
      k = this.devK(p);
    if (rate > 0)
      return (0.7 + w / 167) * (p.pers?.legacy ? 1.08 : 1) * (p.pers?.pro ? 1.06 : 1) * (p.pers?.volatile ? 0.94 : 1) * Math.pow(k, 0.6); // the hidden factor matters, but not wildly (0.81–1.24 for most)
    return ((1.2 - w / 250) * (p.pers?.pro ? 0.9 : 1)) / Math.sqrt(k);
  }
  // How his season went against what his overall predicted (−1 … +1; 0 with under 20 games).
  seasonForm(p, season = this.Y) {
    const r = (p.stats || []).find(x => x.season === season && !x.po);
    if (!r || r.gp < 20) return 0;
    return this.cl((this.perOf(r, season) - (15 + (p.ovr - 50) * 0.75)) / 8, -1, 1);
  }
  // His listed position is, by default, where the engine reads his game (ratings.ts recommendPos: height, length,
  // and a guard's or a big's skills), kept up as his ratings change: each month in season, each summer (growth,
  // camp), on load and on every God Mode edit. Only the editor (or a player card) sets it by hand (p.posLock), and
  // then it stays. A move between guard, wing and big changes how his overall is weighed; his potentials and plan
  // move by the same amount, so his room to grow is unchanged. `keepLevel` (a new player): his ratings shift
  // instead, so he's still the level he was made at.
  autoPos(p, keepLevel = false) {
    if (!p?.r || p.posLock || p.retired || p.gone) return false;
    const rec = recommendPos(p).pos;
    if (rec === p.pos) return false;
    const g = POS_GROUP[rec];
    if (!g) return false;
    if (g === p.grp) {
      p.pos = rec;
      return true;
    }
    const before = ovrExact(p);
    p.pos = rec;
    p.grp = g;
    if (keepLevel) {
      shiftOvr(p, before);
      return true;
    }
    const d = ovrExact(p) - before,
      di = Math.round(d);
    if (p.tpot != null) p.tpot = Math.max(1, Math.min(99, p.tpot + di));
    if (p.godPot != null) p.godPot = Math.max(1, Math.min(100, p.godPot + di));
    if (p.dv0?.o != null) p.dv0.o = +(p.dv0.o + d).toFixed(2);
    syncOvr(p, true);
    refreshPot(p);
    return true;
  }
  devTick(s, rosters, day) {
    const P = this.db.P,
      cl = this.cl,
      reps: Record<number, any[]> = {};
    const FOC = Game.FOCUS;
    const LB = {
      hgt: 'Hgt',
      stre: 'Str',
      spd: 'Spd',
      acc: 'Acc',
      jmp: 'Jmp',
      endu: 'End',
      ins: 'Ins',
      dnk: 'Dnk',
      lay: 'Lay',
      ft: 'FT',
      fg: 'Mid',
      tp: '3PT',
      oiq: 'OIQ',
      diq: 'DIQ',
      blk: 'Blk',
      stl: 'Stl',
      drb: 'Drb',
      pss: 'Pss',
      reb: 'Reb',
      box: 'Box',
    };
    staffMonth(this, s); // you get to know your coaches (staff.ts)
    anMonth(this, s); // and your analysts (analytics.ts)
    // Assistant coaches re-check the CCP assignments they're in charge of.
    Object.keys(rosters).forEach(k => {
      const club = this.clubOf(s, +k);
      if (club?.coachAuto) applyCoachPlans(this, s, club, rosters[k]);
    });
    const rk = optionRanks(P, rosters),
      md = this.strategies(s.teams, s, true);
    Object.keys(rosters).forEach(k =>
      rosters[k].forEach(id => {
        const p = P[id],
          a = p.age,
          club = this.clubOf(s, +k),
          mine = !!club;
        this.autoPos(p); // his position follows his game (not if set by hand)
        autoTen(p, { rank: rk.get(id) ?? null, mode: md[k], roles: this.rolesOf(p) }); // the AI resets his playing style each month to what his game, role and team ask (not if set by hand)
        if (p.frozen) return; // God Mode's Freeze attributes: no growth or decline (he still ages, gets hurt, heals and has moods)
        const annual0 = this.devRate(p),
          annual = annual0 > 0 ? annual0 * (p.dyS === this.Y ? (p.godPot != null ? Math.max(0, p.dy ?? 1) : (p.dy ?? 1)) : 1) : annual0,
          wk = p.pers?.work ?? 50; // God Mode's potential (potential.ts): a down year is no growth, not a slide as big as the plan
        const injF = p.inj ? (p.inj.major ? 0.2 : 0.7) : 1;
        // Cumulative youth stunting: frequent minor knocks slow a young player's growth and can cost potential.
        const stunt = a < 24 && (p.minorCount || 0) >= 2 ? Math.max(0.4, 1 - 0.12 * p.minorCount) : 1;
        if (a < 24 && (p.minorCount || 0) >= 3 && Math.random() < 0.2) moveTruePot(p, -1);
        // His environment (environment.ts): coaching, facilities, playing time, the locker room and a
        // mentor, together capped at ±25% and weighted toward fringe players. Good coaching also slows aging.
        const work = this.devMult(p, annual),
          env = envOf(this, s, p, +k, rosters),
          cm = coachMult(coachingOf(this, s, +k, teamBudget(this, s, +k).Coaching));
        const monthly =
          annual > 0
            ? (annual0 / 12) * Math.min(Game.GROW_CAP, (annual / annual0) * env.mult * work) * injF * stunt * (0.6 + Math.random() * 0.8) // personality, the hidden factor, this year's form and his environment, together at most GROW_CAP× his plan
            : (annual / 12) * coachAging(cm) * injF * work * (0.6 + Math.random() * 0.8);
        const focus = mine ? ((club.coachAuto || {})[id] ? coachFocus(p).focus : club.train[id] || 'Balanced') : 'Balanced',
          keys = FOC[focus],
          rolesB = mine ? this.rolesOf(p) : null,
          dl = {};
        p.rx = p.rx || {};
        // Practice reps in your system (tactics.ts) steer some growth into the skills it uses, if he has a
        // feel for them (a center with no touch shooting a thousand threes won't become a shooter). The
        // month's change lands his own way (development.ts): his body on its own track, the rest into his
        // skills by his development profile and training focus.
        const tReps = mine && monthly > 0 ? tacticReps(this.effTactics(s, +k)) : null,
          repF = p.dev ? 0 : (p.min || 0) >= 12 ? 1 : 0.4,
          role = roleReps(this.seasonTotals(p, this.Y));
        const mo = monthly > 0 ? Math.min(monthly, Math.max(0, trueT(p) - ovrExact(p))) : monthly; // never past his true potential
        Object.assign(
          dl,
          develop(p, mo * (1 - ownShare(p, 'hgt')), 1 / 12, {
            year: this.Y,
            focus,
            keys,
            reps: tReps,
            repF,
            role,
            work: wk,
            slow: this.devMult(p, -1) * coachAging(cm),
            rnd: Math.random,
          }),
        );
        applyChange(p, dl);
        // A poor coaching staff (staff.ts devSlip), on any team: his skills slip a little each month.
        if (hasStaff(this, s, +k)) {
          const sl = devSlip(staffFx(this, s, +k).devQ);
          if (sl > 0) {
            const sk = SKILLS[Math.floor(Math.random() * SKILLS.length)];
            p.rx[sk] = (p.rx[sk] || 0) - sl * 2;
            const w = Math.trunc(p.rx[sk]);
            if (w) {
              p.r[sk] = Math.max(1, p.r[sk] + w);
              p.rx[sk] -= w;
            }
          }
        }
        capToT(p);
        // A hidden gem's extra ceiling surfaces (intangibles.ts), and his potential is re-read (potential.ts).
        const gemUp = gemTick(p),
          pot0 = p.pot;
        if (gemUp > 0) moveTruePot(p, gemUp);
        syncOvr(p);
        refreshPot(p);
        const wp = p.pot - pot0;
        // Intangibles grow slowly: composure with experience (to about 31), feel a little while young.
        {
          ensureIntg(p);
          if (a <= 31) growIntangible(p, 'poise', 0.1);
          if (a <= 27) growIntangible(p, 'feel', 0.03 * (0.7 + wk / 167));
        }
        syncOvr(p); // the overall is the (new) ratings
        p.feed = [
          {
            m: MONTH_YR.format(this.dateOf(day - 1)),
            o: +mo.toFixed(2),
            dev: !!p.dev,
            f: focus,
            r: Object.fromEntries(
              (Object.entries(dl) as [string, number][])
                .filter(([r]) => r !== 'hgt')
                .sort((x, y) => Math.abs(y[1]) - Math.abs(x[1]))
                .slice(0, 4)
                .map(([r, v]) => [r, +v.toFixed(2)]),
            ),
          },
          ...(p.feed || []),
        ].slice(0, 12);
        if (mine) {
          const top = (Object.entries(dl) as [string, any][])
            .filter(([r]) => r !== 'hgt')
            .sort((x, y) => Math.abs(y[1]) - Math.abs(x[1]))
            .slice(0, 3)
            .map(([r, v]) => LB[r] + ' ' + (v >= 0 ? '+' : '') + v.toFixed(1))
            .join(' · ');
          const unlocked = this.rolesOf(p).filter(r => !rolesB!.includes(r));
          const note =
            gemUp > 0 && wp > 0
              ? 'Outgrowing his scouting report: the staff sees more in him every month (potential ' + p.pot + ')'
              : unlocked.length
                ? 'Unlocked: ' + unlocked.join(', ')
                : stunt < 1 && annual > 0
                  ? 'Growth stunted by repeated minor injuries (' + p.minorCount + ' this season)'
                  : p.inj
                    ? 'Growth slowed by injury'
                    : monthly < 0
                      ? 'Age-related decline: athleticism goes first'
                      : (p.tpot ?? p.pot) - p.ovr <= 1 && a <= 26
                        ? 'Close to his ceiling: not much growth left'
                        : (() => {
                            const ew = envWhy(env),
                              ps = planStatus(p),
                              rl = roleLead(role);
                            return env.mult <= 0.92 && ew
                              ? ew
                              : ps === 'behind'
                                ? 'Falling behind his development plan'
                                : rl
                                  ? 'His role is making him a ' + ROLE_NOUN[rl]
                                  : ew
                                    ? ew
                                    : ps === 'ahead'
                                      ? 'Ahead of schedule'
                                      : p.dev
                                        ? 'CCP reps are accelerating his growth'
                                        : focus !== 'Balanced'
                                          ? focus + ' focus is paying off'
                                          : 'Steady progress';
                          })();
          (reps[+k] = reps[+k] || []).push({
            id,
            name: p.name,
            focus,
            dev: !!p.dev,
            d: (mo >= 0 ? '+' : '') + mo.toFixed(2),
            up: mo >= 0,
            changes: top,
            note,
            ovr: p.ovr,
          });
        }
      }),
    );
    const label = this.dateOf(day - 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
      out: Record<number, any> = {};
    Object.keys(reps).forEach(k => (out[k] = { label, rows: reps[k] }));
    return out;
  }
  // Payroll ceiling each owner archetype tolerates (shown on the Owner screen, used by the AI).
  // The payroll an owner allows: his type's line, any God Mode adjustment, and a new owner's first-year splash.
  // 2026-10-22: any owner spends to the first apron while his team contends (Game.strategies' top nine), and goes back
  // to his usual line when it stops winning.
  teamCeiling(t) {
    const base = this.ownerCeiling(t.arch) + (t.ceilAdj || 0) + (t.splash && this.Y <= t.splash.thru ? t.splash.amt : 0);
    const ceil =
      this.state?.teams && this.strategies(this.state.teams, this.state, true)[t.tid] === 'contend' && !this.taxWeary(this.state, t.tid)
        ? Math.max(base, this.db.caps.AP1)
        : base;
    return this.taxWeary(this.state, t.tid)
      ? Math.min(ceil, t.arch === 'Win-Now Spender' || !this.repeater(this.state, t.tid) ? this.db.caps.AP1 : this.TAX)
      : ceil;
  }
  // The aprons bite (2026-11-08): an AI owner whose team paid the tax in three of the last four seasons (a repeater,
  // frontOffice.ts) or went past the 2nd apron last season stops paying for more. No contender's lift to the 1st
  // apron, and payroll held to the tax line (a Win-Now Spender's, or after one season past the 2nd apron, to the 1st
  // apron), so the third and fourth stars of a team that stayed together too long leave or are traded for less.
  // Teams you run are left to you and your owner.
  repeater(s: any, tid: number) {
    return (s?.cap?.[tid]?.taxHist || []).slice(-4).filter(Boolean).length >= 3;
  }
  taxWeary(s: any, tid: number) {
    return (
      !!s?.teams &&
      !this.isUser(s, tid) &&
      (this.repeater(s, tid) || (rulesOf(s) === 'aprons' && !!(s.cap?.[tid]?.ap2Hist || []).slice(-1)[0]))
    );
  }
  // The overall weights changed since this save was made (ratings.ts OVR_W / FEEL_W / OVR_ADJ, re-measured from the
  // engine): every overall is recomputed with today's weights, and true potential, God Mode potential and the
  // development plan move by the same amount, so each player's room to grow is unchanged. Returns how many moved.
  migrateOverallWeights(): number {
    const was = this.db.ovrW,
      now = ovrWeights();
    if (!was || sameOvrWeights(was, now)) return 0;
    let moved = 0;
    for (const p of Object.values(this.db.P) as any[]) {
      if (!p?.r || p.gone) continue;
      if (!was.J && p.real && !p.rl && p.posLock) p.home ??= p.pos; // a past class: listed where he really played (historical.ts)
      const old = overallWith(p, was),
        next = ovrExact(p),
        delta = Math.round(next) - Math.round(old);
      if (p.tpot != null) p.tpot = Math.max(1, Math.min(99, p.tpot + delta));
      if (p.godPot != null) p.godPot = Math.max(1, Math.min(100, p.godPot + delta));
      if (p.dv0?.o != null) p.dv0.o = +(p.dv0.o + next - old).toFixed(2);
      const o0 = p.ovr;
      syncOvr(p, true);
      if (!p.retired) refreshPot(p);
      if (p.ovr !== o0) moved++;
    }
    this.db.ovrW = now;
    if (this.state) this.refreshNorms(this.state);
    return moved;
  }
  ownerCeiling(arch) {
    const AP1 = this.db.caps.AP1;
    return (
      (
        {
          'Win-Now Spender': this.AP2,
          'Frugal Profit-Seeker': this.TAX,
          'Asset Hoarder': AP1,
          'Hype Focus': AP1,
          'Meddling Micromanager': this.TAX,
        } as any
      )[arch] ?? this.TAX
    );
  }
  payrollOf(ids) {
    return ids.reduce((a, id) => a + this.capHit(this.db.P[id]), 0);
  }
  // Cap hit: salary (or the 2-year minimum for a one-year veteran minimum deal) plus likely bonuses.
  // In free agency (the new league year) a continuing contract counts at next season's salary.
  capHit(p) {
    // In free agency, next season's salary, rounded to the cent as the summer's rollover stores it (2026-12-20: unrounded,
    // a hard-capped team could sit exactly at the apron with its minimum spots reserved in free agency, then be a cent
    // over after the rollover and unable to fill its roster).
    const next =
      this.state?.phase === 'fa' && p.capOverride == null && p.exp > this.Y && p.signed?.season !== this.Y + 1 && (p.raise || p.pay)
        ? this.salAt(p, this.Y + 1)
        : p.amt;
    return (p.capOverride ?? next) + (p.inc || []).filter(x => x.likely).reduce((a, x) => a + x.amt, 0);
  }

  // One random move by an AI-run team: a signing (through a CBA method, within its owner's
  // budget), a like-for-like trade that passes the league office, or a waiver to open a spot.
  // A month of development for a player without an NBA team (the CCP, abroad): his plan at his pace in
  // his environment, like everyone else (no shortcut to his ceiling).
  devIdle(s, p) {
    if (!p?.r || p.frozen || p.retired || p.gone) return;
    const annual0 = this.devRate(p),
      annual = annual0 > 0 ? annual0 * (p.dyS === this.Y ? (p.dy ?? 1) : 1) : annual0,
      env = envOf(this, s, p, -1);
    const monthly = (annual / 12) * (annual > 0 ? env.mult : 1) * this.devMult(p, annual) * (0.6 + Math.random() * 0.8);
    applyChange(
      p,
      develop(p, monthly * (1 - ownShare(p, 'hgt')), 1 / 12, {
        year: this.Y,
        work: p.pers?.work ?? 50,
        slow: this.devMult(p, -1),
        rnd: Math.random,
      }),
    );
    syncOvr(p);
    refreshPot(p);
  }
  // Carry out an AI-to-AI trade (tradeLogic.ts) and log it with its reason.
  execTrade(st, box, x, day) {
    const P = this.db.P,
      T = st.teams;
    tradeCap(this, st, box.cap, x.a, x.b, x.aP, x.bP);
    recordTrade(this, st, x.a, x.b, x.aP, x.bP, x.aK, x.bK);
    box.rosters[x.a] = [...box.rosters[x.a].filter(id => !x.aP.includes(id)), ...x.bP];
    box.rosters[x.b] = [...box.rosters[x.b].filter(id => !x.bP.includes(id)), ...x.aP];
    const nm = (ps, ks) =>
      [
        ...ps.map(id => P[id].name),
        ...ks.map(
          id =>
            'a ' +
            this.pickLabel(
              box.assets.find(k => k.id === id),
              T,
            ) +
            ' pick',
        ),
      ].join(' and ') || 'nothing';
    const text = T[x.a].region + ' traded ' + nm(x.aP, x.aK) + ' to ' + T[x.b].region + ' for ' + nm(x.bP, x.bK) + ' (' + x.why + ')';
    box.assets = box.assets.map(k => (x.aK.includes(k.id) ? { ...k, owner: x.b } : x.bK.includes(k.id) ? { ...k, owner: x.a } : k));
    return { day, type: 'Trade', teams: T[x.a].abbr + ' · ' + T[x.b].abbr, pids: [...x.aP, ...x.bP], got: x.bP[0] ?? null, text }; // got: the main player the first team took in (press story)
  }
  // The trade you're building without picks that no longer exist (the league took them: realEvents.ts).
  dropPicks(s: any, assets: any[]) {
    const has = new Set(assets.map(a => a.id)),
      left = (ks: string[]) => (ks || []).filter(k => Game.isSwap(k) || has.has(k));
    return { tkMine: left(s.tkMine), tkTheirs: left(s.tkTheirs) };
  }
  // Every team's picks exist through the trading horizon (God Mode setting; default four drafts ahead), except firsts the
  // league took away (pickRules.ts lostPick). In a league with the real traded picks, a new draft's belong to whoever has them.
  ensureAssets(s = this.state) {
    const H = pickHorizon(s),
      have = new Set<string>((s.assets || []).map(pickKey)),
      add: any[] = [];
    for (let yr = this.Y + 1; yr <= this.Y + H; yr++) add.push(...newPicks(s, !!s.realPicks, yr, s.teams, have));
    return add.length ? [...(s.assets || []), ...add] : s.assets;
  }
  aiMove(box, day, s) {
    const P = this.db.P,
      T = s.teams,
      ai = T.map(t => t.tid).filter(t => !this.isUser(s, t)),
      r = Math.random(),
      tid = () => ai[Math.floor(Math.random() * ai.length)];
    if (!ai.length) return null;
    const st = { ...s, day, rosters: box.rosters, fa: box.fa, cap: box.cap };
    if (r < 0.4) {
      const t = tid();
      if (stdIds(this, box.rosters[t]).length >= seasonMax(st) || !box.fa.length) return null;
      const c = box.fa
        .slice()
        .filter(x => !P[x].rfa)
        .sort((a, b) => P[b].ovr - P[a].ovr)
        .slice(0, 5);
      const id = c[Math.floor(Math.random() * c.length)];
      if (id == null) return null;
      const p = P[id],
        terms = aiTerms(this, st, t, p);
      if (!terms || (s.day >= this.ruleSlot(DAY.TEN_DAY_START) && p.ovr < 45)) return null;
      if (terms.method !== 'min' && teamSalary(this, st, t) + terms.amt > this.teamCeiling(T[t])) return null;
      if (buyoutBlocked(this, st, t, p)) return null;
      return { day, type: 'Signing', teams: T[t].abbr, pids: [id], text: applySigning(this, st, box, t, p, terms) };
    }
    // Trades for a reason (tradeLogic.ts): a contender fills a hole from a seller, a team over the tax
    // pays one with room to take a contract, two teams swap surplus for need. Both sides must come out
    // ahead by their own read, and the league office must approve; no deal, no trade.
    if (r < 0.85 && box.assets && day < this.ruleSlot(DAY.TRADE_DEADLINE)) {
      const st2 = { ...st, assets: box.assets };
      for (let i = 0; i < 6; i++) {
        const x = aiTradeIdea(this, st2);
        if (x) return this.execTrade(st2, box, x, day);
      }
      return null;
    }
    // A waiver: the least valuable player (rosterAI: worth to this team, the draft investment included),
    // only for a free agent clearly worth more to the team.
    const t = tid(),
      std = stdIds(this, box.rosters[t]);
    if (std.length < seasonMax(st)) return null;
    const st2 = { ...st, rosters: box.rosters },
      cut = pickCut(this, st2, t, box.rosters[t]);
    if (!cut) return null;
    const w = cut.p;
    // Plan the whole upgrade before cutting anyone. Use the no-claim case so his
    // guaranteed money still counts when checking the replacement's contract.
    const amts = deadSchedule(this, st2, w, false),
      cap = box.cap[t] || {};
    const projected = {
      ...st2,
      rosters: { ...box.rosters, [t]: box.rosters[t].filter(id => id !== w.id) },
      cap: {
        ...box.cap,
        [t]: {
          ...cap,
          dead: [
            ...(cap.dead || []),
            ...(Object.values(amts).some(x => x > 0) ? [{ pid: w.id, name: w.name, amts, mode: 'waive', season: this.Y }] : []),
          ],
        },
      },
    };
    const cand = box.fa
      .map(id => P[id])
      .filter(q => q && !q.inj && !q.retired && !q.abroad && !q.rfa && q.ovr >= w.ovr - 2)
      .sort((a, b) => b.ovr - a.ovr)
      .slice(0, 6)
      .map(q => ({ q, value: rosterValue(this, st2, t, q, std.filter(x => x !== w.id).concat(q.id)) }))
      .sort((a, b) => b.value - a.value);
    for (const { q, value } of cand) {
      if (value < cut.v + 4 || buyoutBlocked(this, projected, t, q)) continue;
      const terms = aiTerms(this, projected, t, q);
      if (!terms || !validateSigning(this, projected, t, q, terms).ok || !acceptance(this, projected, t, q, terms).ok) continue;
      if (terms.method !== 'min' && teamSalary(this, projected, t) + terms.amt > this.teamCeiling(T[t])) continue;
      const lines = waivePlayer(this, st, box, t, w, 'waive');
      const signed = applySigning(this, { ...st, rosters: box.rosters, cap: box.cap, fa: box.fa }, box, t, q, terms);
      return { day, type: 'Signing', teams: T[t].abbr, pids: [q.id, w.id], text: [...lines, signed].join(' ') };
    }
    return null;
  }
  // Optional UI read-copy barrier, completed before any player/day is mutated.
  prepareSimulation?: (stopped: () => boolean) => Promise<void>;
  busy = false;
  dayInProgress = false;
  private applyingSimStep = false;
  private simulationDone?: Promise<void>;
  private finishSimulation?: () => void;
  private simulationListeners = new Set<() => void>();
  subscribeSimulation = (fn: () => void) => {
    this.simulationListeners.add(fn);
    return () => {
      this.simulationListeners.delete(fn);
    };
  };
  isSimulating = () => this.busy;
  whenSimulationIdle() {
    return this.simulationDone || Promise.resolve();
  }
  private simulationStep<T, Y = void>(steps: Iterator<Y, T, any>, input?: any): IteratorResult<Y, T> {
    this.applyingSimStep = true;
    try {
      return steps.next(input);
    } finally {
      this.applyingSimStep = false;
    }
  }
  _rosterRef: any = null;

  // Your teams over the roster limit (God Mode can sign and move players past it).
  rosterOver(s = this.state): { tid: number; std: number; tw: number }[] {
    const lim = rosterMax(s);
    return (s.managed || [])
      .map(t => ({ tid: t, std: stdIds(this, s.rosters[t] || []).length, tw: twoWayIds(this, s.rosters[t] || []).length }))
      .filter(x => x.std > lim + hardshipSlots(this, s, x.tid) || x.tw > TWO_WAY_MAX);
  }
  // No games while one of your teams is over the limit: a notice says who to cut, and false.
  canPlay() {
    const s = this.state,
      o = inSeasonPhase(s) ? this.rosterOver(s) : [];
    if (!o.length) return true;
    const lim = rosterMax(s),
      T = s.teams;
    this.setState(st => ({
      notices: addNotice(st, {
        tone: 'bad',
        title: 'Over the roster limit',
        lines: [
          ...o.map(
            x =>
              T[x.tid].region +
              ' ' +
              T[x.tid].name +
              ': ' +
              x.std +
              ' standard contracts (the limit is ' +
              lim +
              ')' +
              (x.tw > TWO_WAY_MAX ? ' and ' + x.tw + ' two-ways (the limit is ' + TWO_WAY_MAX + ')' : '') +
              '.',
          ),
          'Waive or trade players before the next game. God Mode lets you sign past the limit, not play past it.',
        ],
      }),
    }));
    return false;
  }
  // God Mode: the league's roster size (the season maximum and the opening-night minimum; the offseason
  // limit stays six above the maximum). AI teams over the new limit waive their least valuable players
  // now, and in season short ones sign minimum deals; your teams get until their next game.
  setRosterLimits(max: number, min: number) {
    this.setState(s => {
      if (!s.god) return null;
      const mx = Math.max(10, Math.min(20, Math.round(max))),
        lim = { max: mx, min: Math.max(8, Math.min(mx, Math.round(min))) },
        s2 = { ...s, rosterLim: lim };
      const box = { rosters: { ...s.rosters }, fa: s.fa.slice(), overseas: (s.overseas || []).slice(), cap: { ...(s.cap || {}) } },
        lgLog = s.lgLog.slice();
      s.teams.forEach(t => {
        if (this.isUser(s, t.tid)) return;
        trimRoster(this, s2, box, t.tid, lgLog, rosterMax(s2));
        if (s.phase === 'regular') fillRoster(this, s2, box, t.tid, lgLog);
      });
      return { rosterLim: lim, ...box, lgLog };
    });
  }

  // Play n days. Every game is simulated in full; `forced` is the finished Live Game
  // for the user's game on the first day. Pause inside games and between ordered daily tasks;
  // publish only completed days. Stop still finishes the day already in progress.
  async sim(n, forced?: GameResult) {
    if (this.busy || this.state.phase !== 'regular' || this.mailWaiting() || !this.canPlay()) return;
    this.busy = true;
    this.simulationDone = new Promise<void>(resolve => {
      this.finishSimulation = resolve;
    });
    this.quiet = n > 1;
    this.stopReq = false;
    try {
      this.simulationListeners.forEach(fn => fn());
      if (this.prepareSimulation) await this.prepareSimulation(() => this.stopReq);
      await yieldToBrowser(); // paint the running/Stop control before the first day
      for (let i = 0; i < n; i++) {
        if ((this.stopReq || this.mailWaiting()) && !(i === 0 && forced)) break; // a watched game already started must count, even if Stop was pressed before the first yield
        const v = this.version;
        this.dayInProgress = true;
        const pool = this.shotObserver ? null : gamePool(); // background game players (gamePool.ts), where available
        const steps = this.simDaySteps(this.state, i === 0 ? forced : undefined, n - i - 1, !!pool);
        const d0 = performance.now();
        this.pooledRun = !!pool;
        this.lastLate = null;
        const patch = pool
          ? await this.runPooledDay(steps, pool)
          : await runCooperatively({ next: () => this.simulationStep(steps) as IteratorResult<void, any> });
        if (pool && this.lastLate != null) this.notePooledDay(performance.now() - d0, this.lastLate);
        this.dayInProgress = false;
        this.simPatch = true;
        try {
          this.setState(patch);
        } finally {
          this.simPatch = false;
        }
        this.flushAfterDay(); // what you did while the day was being played
        if (this.version === v) break;
        if (this.mailWaiting()) break; // new mail, including dashboard news: stop so you can read it
        if (!(this.state.allStars || {})[this.Y] && this.state.day >= allStarDay(this)) runAllStar(this); // All-Star Weekend
        if (i < n - 1) await yieldToBrowser();
      }
    } finally {
      this.dayInProgress = false;
      this.busy = false;
      this.pooledRun = false;
      this.flushAfterDay();
      this.finishSimulation?.();
      this.finishSimulation = undefined;
      this.simulationDone = undefined;
      this.simulationListeners.forEach(fn => fn());
      this.flushEmit();
      if (this.state.simming) this.setState({ simming: null });
    }
  }

  // One day with its ordinary games played in the background (gamePool.ts). Pauses as runCooperatively does (8 ms
  // slices); results go back to the day in schedule order as they arrive, while later games are still being played. A
  // game whose worker failed is played here instead. The redraw of the last day happens while this day's games are
  // being played (liveRedraw), when the page would otherwise sit waiting.
  private async runPooledDay(steps: Iterator<void | DayStep, any, any>, pool: GamePool) {
    let start = performance.now(),
      input: any,
      jobs: ({ home: SimTeam; away: SimTeam } | null)[] = [],
      pending: (Promise<Played | null> | null)[] = [],
      settled: boolean[] = [],
      last = -1;
    for (;;) {
      const next = this.simulationStep(steps, input);
      input = undefined;
      if (next.done) return next.value;
      const v = next.value as DayStep | void;
      if (v && 'games' in v) {
        jobs = v.games;
        const norms = this.db.norms;
        pending = jobs.map(j => (j ? pool.play(j.home, j.away, norms).catch(() => null) : null));
        settled = pending.map(() => false);
        pending.forEach((q, i) => void q?.then(() => (settled[i] = true)));
        last = jobs.reduce((x, j, i) => (j ? i : x), -1);
        this.liveRedraw();
        continue;
      }
      if (v && 'await' in v) {
        if (!settled[v.await]) this.liveRedrawGame(); // the page would wait anyway: show the games recorded so far
        const got = await pending[v.await];
        let r = got?.res;
        if (!r) {
          const j = jobs[v.await]!;
          r = new GameSim(j.home, j.away, { record: true, norms: this.db.norms }).run(); // the worker failed: play it here
        }
        // How long the day's last result waited for the page (it held the day up by that much).
        if (v.await === last && got?.at != null) this.lastLate = Math.max(0, performance.timeOrigin + performance.now() - got.at);
        input = r;
        start = performance.now();
        continue;
      }
      if (performance.now() - start >= 8) {
        await yieldToBrowser();
        start = performance.now();
      }
    }
  }
  // Redraws while games are played in the background (2026-11-25): after every simulated day while that costs the sim
  // nothing, else every k days. It measures itself with each worker's finishing time: a day ends when its last result
  // is recorded, so a redraw that makes that result wait (late) held the whole sim up by that much. Measured against
  // days without a redraw (the baseline, sampled every sixth day when it redraws daily), k is set so redraws cost
  // at most LIVE_COST of the sim's time, and comes back down to every day when they cost nothing.
  private pooledRun = false;
  private lastLate: number | null = null;
  live = { k: 1, since: 0, n: 0, drew: false, base: 0, extra: 0 };
  // The share of the sim's time redraws may take (2026-11-25). Playing games in the background made sims about 25%
  // faster on 4 cores (measured); redraws spend part of that, so a sim is still faster than playing on the page.
  static LIVE_COST = 0.12;
  private liveRedraw() {
    const L = this.live;
    if (!this.pendingEmit) return;
    if (++L.since < L.k) return;
    if (L.k === 1 && ++L.n % 6 === 0) return; // now and then a day without one: the baseline
    L.since = 0;
    L.drew = true;
    this.lastEmit = Date.now();
    this.pendingEmit = false;
    this.listeners.forEach(l => l());
  }
  // A redraw in the middle of a day (2026-11-26, plan step 4): after a game is recorded, while the next result isn't
  // back yet. Only for a screen the control redraws every day (k 1), on a day that has one (not the baseline days), at
  // most once a frame and when the last redraw took well under the time since it (so it fits in the wait). Its cost
  // shows up in the day's last result like any redraw (notePooledDay), and k goes up if it holds the sim up.
  private liveRedrawGame() {
    const L = this.live,
      now = Date.now();
    if (L.k !== 1 || !L.drew || now - this.lastEmit < Math.max(33, this.renderMs * 2.5)) return;
    this.version++;
    this.statsVersion++; // the stats moved (Game.addBox); caches keyed on it refresh
    this.lastEmit = now;
    this.listeners.forEach(l => l());
  }
  notePooledDay(dayMs: number, late: number) {
    const L = this.live;
    if (L.drew) {
      L.extra = L.extra * 0.6 + Math.max(0, late - L.base) * 0.4; // what a redraw holds the day up
      L.k = Math.max(1, Math.min(30, Math.ceil(L.extra / (Game.LIVE_COST * dayMs))));
    } else L.base = L.base * 0.7 + late * 0.3;
    L.drew = false;
  }
  simDay(s, forced: GameResult | undefined, left: number) {
    const steps = this.simDaySteps(s, forced, left);
    let next = steps.next();
    while (!next.done) next = steps.next();
    return next.value;
  }
  // `pooled` (2026-11-25, Game.sim with gamePool.ts): the day's ordinary games are played by background workers. The
  // generator then yields one DayGames request with every such game's two teams, built where the day's first game
  // would start (each team plays once a day, so no game changes another's teams: checked on 1,680 teams, identical),
  // and for each of those games a DayAwait for its result, which the driver passes back in; everything else, and every
  // result's recording, is unchanged. Your Live Game and God Mode's forced wins are still played here.
  *simDaySteps(s, forced: GameResult | undefined, left: number, pooled = false): Generator<void | DayStep, any, any> {
    if (s.phase !== 'regular' || this.gamesPlayed(s) >= 82) return null;
    const day = s.day,
      games = this.db.days[day];
    if (!games) return null;
    const playing = new Set<number>(games.flat());
    const routineDay = !this.db.calendarV || day === 0 || this.ruleElapsed(day - 1, day) > 0;
    const rosters = { ...s.rosters };
    s.managed.forEach(t => {
      if (this.clubOf(s, t)?.keepSorted) rosters[t] = this.autoSorted(rosters[t]);
    });
    easyLineups(this, s, rosters, day);
    // Streaky shooters' runs drift from game to game: hot and cold stretches that last a few weeks.
    Object.entries(rosters)
      .filter(([tid]) => playing.has(+tid))
      .forEach(([, ids]: any) =>
        ids.forEach((id: number) => {
          const q = this.db.P[id];
          if (q?.pers?.streaky)
            q.hot = +Math.max(-1, Math.min(1, 0.85 * (q.hot || 0) + (Math.random() + Math.random() + Math.random() - 1.5) * 0.56)).toFixed(
              3,
            );
        }),
      );
    const fa = s.fa.slice(),
      lgLog = s.lgLog.slice(),
      inj: any[] = [],
      box: any = { rosters, fa, overseas: s.overseas || [], cap: { ...(s.cap || {}) }, assets: s.assets };
    const teams = s.teams.map(t => ({ ...t, seq: t.seq.slice() })),
      gameLog = (s.games || []).slice();
    const rec = (t, win, home) => {
      if (win) {
        t.w++;
        home ? t.hw++ : t.rw++;
      } else {
        t.l++;
        home ? t.hl++ : t.rl++;
      }
      t.seq.push(win);
    };
    let news = s.news || [];
    // The deadline rush (2026-12-05): in the last two weeks before the trade deadline teams work the phones every day,
    // on top of the usual moves, as the NBA's deals bunch up there.
    const toDeadline = this.ruleSlot(DAY.TRADE_DEADLINE) - day;
    if (routineDay && toDeadline > 0 && toDeadline <= 14 && Math.random() < 0.8) {
      const ai = s.teams.filter(t => !this.isUser(s, t.tid));
      if (ai.length) {
        const bx: any = box;
        bx.assets = bx.assets || s.assets;
        const st2 = { ...s, day, rosters: box.rosters, fa: box.fa, cap: box.cap, assets: bx.assets };
        for (let i = 0; i < 6; i++) {
          const x = aiTradeIdea(this, st2);
          if (x) {
            lgLog.unshift(this.execTrade(st2, bx, x, day));
            break;
          }
        }
      }
    }
    if (routineDay && Math.random() < 0.35) {
      const e = this.aiMove(box, day, s);
      if (e) {
        lgLog.unshift(e);
        if (e.type === 'Trade' && Math.random() < 0.6) {
          const ab = e.teams.split(' · '),
            tid = s.teams.find(t => t.abbr === ab[0])?.tid;
          const got = (e as any).got ?? e.pids[1];
          if (tid != null && got != null && this.db.P[got])
            news = [this.pressTrade(s, tid, this.db.P[got].name, [got]), ...news].slice(0, 80);
        }
      }
    }
    const tstats = { ...(s.tstats || {}) };
    Object.keys(tstats).forEach(k => (tstats[k] = { ...tstats[k] }));
    const cur = { ...s, rosters, tstats },
      touched: number[] = [],
      mins: Record<number, number> = {};
    if (this.db.calendarV && games.length) this.healCal(cur, rosters);
    yield;
    const pickOf = (h: number, a: number) => (s.godWin || {})[this.Y + ':' + day + ':' + h + ':' + a],
      forcedHere = (h: number, a: number) => !!forced && forced.home.tid === h && forced.away.tid === a,
      plain = games.map(([h, a]) => !forcedHere(h, a) && pickOf(h, a) == null);
    if (pooled && plain.some(Boolean))
      yield { games: games.map(([h, a], i) => (plain[i] ? { home: this.simTeam(cur, h), away: this.simTeam(cur, a) } : null)) };
    for (let gi = 0; gi < games.length; gi++) {
      const [h, a] = games[gi],
        pick = pickOf(h, a);
      const res: GameResult = forcedHere(h, a)
        ? forced!
        : pick != null
          ? yield* this.playFixedSteps(cur, h, a, pick)
          : pooled
            ? yield { await: gi }
            : yield* this.playGameSteps(cur, h, a);
      this.addBox(res, false, touched, mins, cur);
      const bid = this.keepBox(res, day);
      const homeWon = res.home.pts > res.away.pts;
      rec(teams[h], homeWon, true);
      rec(teams[a], !homeWon, false);
      gameLog.push({ day, h, a, hp: res.home.pts, ap: res.away.pts, ot: res.ot, bid });
      yield;
    }
    this.planCheck(s.teams, teams);
    if (touched.length) this.refreshAverages(touched);
    touched.forEach(id => {
      const q = this.db.P[id];
      if (q.adjust > 0) {
        const c = this.clubOf(s, this.tidOf(rosters, id));
        q.adjust = Math.max(0, q.adjust - 1 - (mins[id] >= 24 ? 0.5 : 0) - (c && c.budget.Coaching >= 25 ? 0.25 : 0));
      }
    });
    this.fatigueTick(rosters, mins, this.db.calendarV ? 1 / 2.14 : 1);
    this.injTick(rosters, day, s, inj, mins);
    this.healCal({ ...s, day: this.db.calendarV ? day + 1 : day, rosters }, rosters); // anyone whose day has come (free agents and players abroad too)
    const cbaLog: Record<number, string[]> = {};
    seasonTick(this, s, day, box, lgLog, cbaLog, touched, inj, routineDay);
    yield;
    // A new league's first season has no opening night (startSeason): the media's predictions, the owners' targets
    // (carousel.ts), are locked on its first game day.
    if (s.phase === 'regular' && !(this.db as any).preds?.[this.Y]) mediaPreds(this, s);
    let clubs = { ...(s.clubs || {}) },
      patch: any = {},
      midFire: any[] = [];
    // Monthly club upkeep: scouting intel, scouts with a brief picking their own players (scoutBrief.ts), dev reports, mentoring.
    const addClub = (tid, f) => {
      const pt = this.clubPatch({ ...s, clubs }, tid, f(this.clubOf({ ...s, ...patch, clubs }, tid)), clubs);
      if (pt.clubs) clubs = pt.clubs;
      else patch = { ...patch, ...pt };
    };
    if (this.dateOf(day).getMonth() !== this.dateOf(day - 1).getMonth()) {
      const reps = this.devTick(s, rosters, day),
        mnt = mentorTick(this, s, rosters);
      s.managed.forEach(t =>
        addClub(t, c => ({
          intel: scoutTick(this, c, s.overseas),
          ...runBriefs(this, s, c, t),
          ...(reps[t] ? { reports: [reps[t], ...(c.reports || [])].slice(0, 6) } : {}),
          ...(mnt[t]
            ? { log: [...mnt[t].map(text => ({ date: this.fmtS(day), day, text: 'Mentoring: ' + text })), ...(c.log || [])] }
            : {}),
        })),
      );
      Object.entries(mnt).forEach(([t, xs]) => xs.forEach(text => lgLog.unshift({ day, type: 'Team', teams: s.teams[+t].abbr, text })));
      confidenceTick(this, s, rosters);
      {
        const mf = midSeasonFirings(this, { ...s, teams, rosters }, day); // include the games he coached today before handing over
        lgLog.unshift(...mf.log);
        midFire = mf.notices;
      }
      placeInGLeague(this, s, box.fa);
      ccpTopUp(this, s, box.fa);
      gLeagueTick(this, box.fa, this.gamesPlayed(s));
      if (s.easy?.tactics) s.managed.forEach(t => addClub(t, c => ({ tactics: bestTactics(this, rosters[t], c.tactics) })));
      (s.overseas || []).forEach(id => {
        const q = this.db.P[id];
        if (q?.abroad) {
          this.devIdle(s, q);
          q.abroad.pts = +Math.max(2, 8 + (q.ovr - 44) * 1.1 + 2).toFixed(1);
        }
      }); // players abroad develop on their plan (devIdle)
    }
    yield;
    // Budget categories on Auto follow the recommendation as the record and revenue move.
    s.managed.forEach(t => {
      const c = this.clubOf({ ...s, ...patch, clubs }, t),
        a = c?.budgetAuto;
      if (a && Object.values(a).some(Boolean)) addClub(t, c1 => ({ budget: applyAutoBudget(this, { ...s, rosters }, t, c1.budget, a) }));
    });
    // Front office: incentive dilemmas, the owner's favorite on the bench, payroll mandates.
    const ib = inboxTick(this, s, day, rosters),
      favBench = { ...(s.favBench || {}) },
      mandateFails = { ...(s.mandateFails || {}) };
    s.managed.forEach(t => {
      const Tm = s.teams[t],
        c0 = this.clubOf({ ...s, ...patch, clubs }, t);
      // A benched game counts only when the team played and the favorite was healthy but outside the healthy five.
      if (Tm.arch === 'Meddling Micromanager' && playing.has(t)) {
        const fav = ownerFavorite(this, { ...s, rosters }, t),
          up = (id: number) => !this.db.P[id]?.inj || this.db.P[id].inj.dtd;
        if (fav != null && up(fav) && !rosters[t].filter(up).slice(0, 5).includes(fav)) favBench[t] = (favBench[t] || 0) + 1;
      }
      let inbox = c0?.inbox || [],
        changed = false;
      // Payroll orders and fire sales happen only in the offseason (offseasonMandates / openingNightFireSales).
      const open = inbox.find(x => x.kind === 'mandate' && !x.resolved && x.deadline !== 'opening');
      if (open) {
        inbox = inbox.map(x => (x === open ? { ...x, resolved: 'expired', done: true } : x));
        changed = true;
      } // an old in-season order lapses
      if (ib[t] || changed) {
        const add = ib[t] || [];
        addClub(t, () => ({ inbox: [...add, ...inbox].slice(0, 40) }));
      }
    });
    s.managed.forEach(t => {
      const mine = [
        ...inj
          .filter(x => x.mine && x.tid === t)
          .reverse()
          .map(x => x.text),
        ...(cbaLog[t] || []),
      ];
      if (mine.length) addClub(t, c => ({ log: [...mine.map(text => ({ date: this.fmtS(day), day, text })), ...(c.log || [])] }));
    });
    inj.filter(x => x.major).forEach(x => lgLog.unshift({ day: day + 1, type: 'Injury', teams: s.teams[x.tid].abbr, text: x.text }));
    yield* ccpPlaySteps(this, { ...s, fa: box.fa, rosters: box.rosters }, dnOf(this.Y, this.dateOf(day))); // today's CCP games
    yield;
    // AI teams call you with trades that fit their plans (tradeLogic.ts offerToUser); an offer lasts about
    // ten days, and goes away if the players in it move.
    let inOffers = (s.inOffers || []).filter(
      (o: any) =>
        this.ruleElapsed(o.day, day) <= 10 &&
        day < this.ruleSlot(DAY.TRADE_DEADLINE) &&
        o.aP.every((id: number) => box.rosters[o.a]?.includes(id)) &&
        o.bP.every((id: number) => box.rosters[o.b]?.includes(id)),
    );
    let notices = patch.notices ?? s.notices;
    if (midFire.length) notices = notify({ ...s, notices }, midFire);
    let offerPast: string[] = s.offerPast || [];
    const okey = (o: any) => o.a + ':' + [...o.aP, ...o.bP].sort().join(','); // an offer you've seen isn't made again
    if (!s.spectator && routineDay && day < this.ruleSlot(DAY.TRADE_DEADLINE) && inOffers.length < 2 && Math.random() < 0.15) {
      const st2 = { ...s, rosters: box.rosters, cap: box.cap, assets: box.assets };
      let x: any = null;
      for (let i = 0; i < 4 && !x; i++) {
        x = offerToUser(this, st2, (gp, gv, gk, gvk) => teamGain(this, st2, s.me, gp, gv, gk, gvk));
        if (x && offerPast.includes(okey(x))) x = null;
      }
      if (x) offerPast = [...offerPast, okey(x)].slice(-80);
      if (x && !inOffers.some((o: any) => o.a === x.a)) {
        const T = s.teams,
          nm = (ps, ks) =>
            [
              ...ps.map(id => this.db.P[id].name),
              ...ks.map(
                id =>
                  this.pickLabel(
                    box.assets.find(k => k.id === id),
                    T,
                  ) + ' pick',
              ),
            ].join(', ') || 'nothing';
        const oid = 'o' + this.Y + '-' + day + '-' + x.a;
        const offered = { ...x, id: oid, day };
        const rejected = protectedOfferNotice(this, { ...s, assets: box.assets, rosters: box.rosters }, offered);
        if (!rejected) inOffers = [...inOffers, offered];
        notices = rejected
          ? addNotice({ ...s, notices }, rejected)
          : addNotice(
              { notices },
              {
                tone: 'info',
                title: 'Trade offer from ' + T[x.a].region + ' ' + T[x.a].name,
                lines: [
                  x.why,
                  'They offer ' + nm(x.aP, x.aK) + ' for ' + nm(x.bP, x.bK) + '.',
                  'Accept, negotiate or decline it from the offer (also under Trade → Offers to you). It stands for about ten days.',
                ],
                pids: [...x.aP, ...x.bP],
                offerId: oid,
              },
            );
      }
    }
    // Players on your teams who've had enough ask for a trade, or for an extension at their price (tradeRequests.ts).
    aiStarRequests(this, { ...s, teams, rosters: box.rosters }, day, lgLog); // AI teams' stars ask out too
    const rq = tradeRequestTick(this, { ...s, teams, rosters: box.rosters, games: gameLog }, day, notices);
    notices = rq.notices;
    // What the real league did by the new date (real players): punishments, expansion votes.
    const real = realEventsTick(this, { ...s, teams }, day, box, lgLog, notices);
    if (real) {
      notices = real.notices;
      const has = new Set(box.assets.map(a => a.id));
      inOffers = inOffers.filter((o: any) => [...o.aK, ...o.bK].every((k: string) => Game.isSwap(k) || has.has(k)));
    }
    return {
      ...patch,
      ...(real ? { ...real, ...this.dropPicks(s, box.assets) } : {}),
      clubs,
      news,
      tstats,
      teams,
      favBench,
      mandateFails,
      treqs: rq.treqs,
      games: gameLog,
      day: day + 1,
      rosters: box.rosters,
      fa: box.fa,
      cap: box.cap,
      assets: box.assets,
      lgLog,
      inOffers,
      offerPast,
      notices,
      simming: left > 0 ? { left } : null,
      tTheirs: s.tTheirs.filter(id => rosters[s.tTid].includes(id)),
    };
  }

  // Rotation order by rating: healthy players first, two-way players after the standard contracts.
  autoSorted(ids) {
    const P = this.db.P,
      ok = id => !P[id].inj || P[id].inj.dtd;
    return ids
      .slice()
      .sort(
        (a, b) =>
          (ok(b) ? 1 : 0) - (ok(a) ? 1 : 0) || (P[a].ctype === 'twoWay' ? 1 : 0) - (P[b].ctype === 'twoWay' ? 1 : 0) || P[b].ovr - P[a].ovr,
      );
  }
  tidOf(rosters, id) {
    for (const k of Object.keys(rosters)) if (rosters[k].includes(id)) return +k;
    return -1;
  }
  // Game-to-game fatigue: heavy minutes build it, a day off (and endurance) clears it.
  fatigueTick(rosters, mins: Record<number, number>, recovery = 1) {
    const P = this.db.P;
    Object.values(rosters)
      .flat()
      .forEach((id: any) => {
        const p = P[id],
          m = mins[id] || 0;
        p.fat = Math.max(
          0,
          Math.min(
            100,
            (p.fat || 0) - recovery * (8 + p.r.endu / 10) + Math.max(0, m - 20) * 1.1 + (m && p.age > 30 ? (p.age - 30) * 0.3 : 0),
          ),
        );
      });
  }
  // How close in draft value a prospect must be to an AI team's top
  // choice for it to take him instead.
  static DRAFT_CLOSE = 3;
  rookieAmt(n) {
    return +(2.9 + Math.pow((30 - n) / 29, 1.6) * 10.9).toFixed(1);
  }
  // Draft picks by the AI. Stops at a managed team's pick when untilMine; otherwise auto-picks for them too.
  // AI picks until it's a managed team's turn (untilMine), for everyone, or for `limit` picks.
  aiDraft(untilMine, limit = Infinity) {
    if (this.mailWaiting()) return;
    this.setState(s => {
      if (s.phase !== 'draft') return null;
      const picks = s.picks.map(p => ({ ...p }));
      let pi = s.pi;
      const taken = new Set(picks.filter(p => p.pid).map(p => p.pid));
      const rosters = { ...s.rosters },
        lgLog = s.lgLog.slice(),
        news = (s.news || []).slice();
      let st = s,
        clubs = { ...(s.clubs || {}) },
        top: any = {};
      const setClub = (t, f) => {
        const pt = this.clubPatch({ ...st, clubs }, t, f, clubs);
        if (pt.clubs) clubs = pt.clubs;
        else top = { ...top, ...pt };
        st = { ...s, ...top, clubs };
      };
      const promiseOwner = id => s.managed.find(t => (this.clubOf(st, t)?.promises || {})[id]);
      let made = 0;
      const timelines = this.strategies(s.teams, s, true);
      while (
        pi < picks.length &&
        made < limit &&
        !(untilMine && !s.easy?.draft && this.isUser(s, this.owner2027(picks[pi].orig, s.assets, picks[pi].rd)))
      ) {
        const ow = this.owner2027(picks[pi].orig, s.assets, picks[pi].rd),
          ai = !this.isUser(s, ow);
        const avail0 = this.db.cls[this.Y].filter(id => !taken.has(id));
        const skip = x => promiseOwner(x) != null && Math.random() >= 0.4 && this.db.rank[x] > 3;
        const avail = ai && avail0.some(x => !skip(x)) ? avail0.filter(x => !skip(x)) : avail0;
        if (!avail.length) {
          pi = picks.length;
          break;
        } // class exhausted: the remaining picks are forfeited
        // An AI team drafts on its own read: the league's read of each prospect plus its own scouts' miss
        // (a frugal owner's thin staff misses more). Your auto-draft uses the board as shown.
        // It takes its top choice most of the time, else one of the next two, but only among prospects close
        // to the best on its board (within DRAFT_CLOSE): a clear-cut best player always goes first.
        let close = 3;
        const ranked = ai
          ? (() => {
              const val = (x: number) => {
                const q = this.db.P[x];
                return draftValue(q, this.potRead(q, ow, s), timelines[ow]);
              };
              const v = new Map<number, number>(avail.map((x: number) => [x, val(x)] as [number, number]));
              const r = avail.slice().sort((a2, b2) => v.get(b2)! - v.get(a2)!);
              close = r.filter(x => v.get(r[0])! - v.get(x)! <= Game.DRAFT_CLOSE).length;
              return r;
            })()
          : avail;
        const id = ranked[Math.min(ranked.length - 1, close - 1, Math.floor(Math.random() * Math.random() * 3))];
        picks[pi].pid = id;
        taken.add(id);
        const p = this.db.P[id],
          T = s.teams[ow];
        const pt = promiseOwner(id);
        if (pt != null && ai) {
          // Draft-night heist: a rival took a player you promised.
          const c = this.clubOf(st, pt),
            pr = c.promises[id],
            loyal = this.heistLoyal(p, pr);
          const pr2 = { ...c.promises };
          delete pr2[id];
          const text = loyal
            ? p.name +
              ' refused to report to ' +
              T.abbr +
              ' and will return to ' +
              p.from.team +
              ', honoring his commitment to ' +
              s.teams[pt].region
            : p.name + ' signed with ' + T.abbr + ' despite his promise to ' + s.teams[pt].region + '. Agent reputation fell.';
          if (loyal) p.boycott = true;
          setClub(pt, {
            promises: pr2,
            agentRep: this.cl(c.agentRep + (loyal ? 3 : -10), 0, 100),
            log: [{ date: this.fmtS(s.day), day: s.day, text }, ...(c.log || [])],
          });
        }
        if (!ai) {
          signDraftee(this, s, { rosters, fa: [] }, ow, p, picks[pi], true);
          const c = this.clubOf(st, ow);
          setClub(ow, {
            log: [{ date: this.fmtS(s.day), day: s.day, text: 'Auto-drafted ' + p.name + ' at #' + picks[pi].n }, ...(c.log || [])],
          });
        } else if (picks[pi].n <= 10) news.unshift(this.pressDraft(s, ow, p, picks[pi].n));
        lgLog.unshift({
          day: s.day,
          type: 'Draft',
          teams: T.abbr,
          pids: [id],
          text:
            '#' +
            picks[pi].n +
            ' ' +
            T.region +
            ' ' +
            T.name +
            ' selected ' +
            p.name +
            ' (' +
            p.pos +
            ', ' +
            p.from.team +
            familyTag(this, p) +
            ')',
        });
        pi++;
        made++;
      }
      return { ...top, clubs, picks, pi, rosters, adv: {}, lgLog, news };
    });
  }
  // Hidden loyalty vs ambition decides whether a promised player boycotts a rival.
  heistLoyal(p, pr) {
    const loy = p.pers.loyalty ?? (p.pers.mot === 'Loyalty' ? 75 : 45),
      amb = p.pers.ambition ?? (p.pers.mot === 'Money' || p.pers.mot === 'Fame' ? 75 : 45);
    return loy + (pr.str - 50) * 0.6 + (p.pers.pro ? 10 : 0) > amb + 5;
  }
  pressDraft(s, tid, p, n) {
    const T = s.teams[tid];
    return {
      day: s.day,
      season: this.Y,
      kind: 'draft',
      tid,
      ...gmSays(T, this.isUser(s, tid)),
      pids: [p.id],
      quote: [
        'We had ' + p.name + ' at the top of our board. That\u2019s a franchise kind of talent.',
        p.name + ' fits exactly what we want to be. We didn\u2019t hesitate.',
        'You don\u2019t pass on a ' + p.pos + ' with his tools at No. ' + n + '.',
      ][n % 3],
    };
  }
  // Press room quotes from the fictional owners and GMs around the league.
  pressTrade(s, tid, got, pids) {
    const T = s.teams[tid],
      sp = Math.random() < 0.5;
    return {
      day: s.day,
      season: this.Y,
      kind: 'trade',
      tid,
      ...(sp ? gmSays(T, this.isUser(s, tid)) : ownerSays(T)),
      pids,
      quote: sp
        ? [
            'We love what ' + got + ' brings. Toughness, and he fits how we play.',
            'This makes us better today and gives us flexibility tomorrow.',
            'We\u2019ve had our eye on ' + got + ' for a while.',
          ][Math.floor(Math.random() * 3)]
        : ownerWords(
            T,
            [
              'I signed off on it. ' + gmName(s, T).replace(/^the /, 'The ') + ' made a strong case.',
              'Our fans deserve a winner. This is a step.',
              'I’ll judge it in April.',
            ][Math.floor(Math.random() * 3)],
          ),
    };
  }
  pressSign(s, p, amt, inc) {
    const T = s.teams[s.me],
      ai = s.teams.filter(t => !this.isUser(s, t.tid)),
      R = ai[Math.floor(Math.random() * ai.length)] || T;
    const rival = Math.random() < 0.35 && amt > 12;
    return rival
      ? {
          day: s.day,
          season: this.Y,
          kind: 'sign',
          tid: R.tid,
          ...gmSays(R),
          pids: [p.id],
          quote: amt.toFixed(0) + ' million for ' + p.name + '? Good for him. We had a number and we stuck to it.',
        }
      : {
          day: s.day,
          season: this.Y,
          kind: 'sign',
          tid: s.me,
          ...ownerSays(T),
          pids: [p.id],
          quote: inc.length
            ? 'Structured the right way: he earns the bonuses by producing.'
            : p.name + ' wanted to be here. That matters to ' + (realOwner(T) ? 'us.' : 'me.'),
        };
  }
  draftPick(id) {
    this.setState(s => {
      const cur = s.phase === 'draft' ? s.picks[s.pi] : null,
        ow = cur ? this.owner2027(cur.orig, s.assets, cur.rd) : -1;
      if (!cur || !this.isUser(s, ow)) return null;
      const picks = s.picks.map((p, i) => (i === s.pi ? { ...p, pid: id } : p)),
        p = this.db.P[id];
      const rosters = { ...s.rosters },
        how = signDraftee(this, s, { rosters, fa: [] }, ow, p, cur, true);
      const c = this.clubOf(s, ow),
        promises = { ...c.promises };
      let rep = c.agentRep;
      const mineP = Object.keys(promises).find(k => promises[k].n === cur.n);
      if (mineP) {
        rep += +mineP === id ? 5 : -15;
        delete promises[mineP];
      }
      if (promises[id]) {
        rep += 5;
        delete promises[id];
      }
      const T = s.teams[ow];
      return {
        ...this.clubPatch(s, ow, {
          promises,
          agentRep: this.cl(rep, 0, 100),
          log: [
            {
              date: this.fmtS(s.day),
              day: s.day,
              text:
                'Drafted ' +
                p.name +
                ' at #' +
                cur.n +
                (how === 'rookie'
                  ? ' (rookie scale: ' + p.amt.toFixed(2) + 'M, 4 years, team options on years 3 and 4)'
                  : how === 'twoWay'
                    ? ' (two-way contract)'
                    : ' (2-year minimum deal)'),
            },
            ...(c.log || []),
          ],
        }),
        picks,
        pi: s.pi + 1,
        adv: {},
        rosters,
        lgLog: [
          {
            day: s.day,
            type: 'Draft',
            teams: T.abbr,
            pids: [id],
            text:
              '#' +
              cur.n +
              ' ' +
              T.region +
              ' ' +
              T.name +
              ' selected ' +
              p.name +
              ' (' +
              p.pos +
              ', ' +
              p.from.team +
              familyTag(this, p) +
              ')',
          },
          ...s.lgLog,
        ],
      };
    });
  }
  // A player signs with a club abroad (2026-10-28). Where: a league about his level (overseas.ts leagueStr: a
  // EuroLeague club for the best, second divisions and smaller leagues for the rest), often at home if his country has
  // one, and China's CBA is a favourite of former NBA players and veterans (it pays the most). Japan, Australia, Korea,
  // the Philippines, Puerto Rico and the rest take their share. `at`: the club a real player signed with.
  sendAbroad(p: any, r: () => number = Math.random, at?: Club) {
    const CL: Record<string, [string, string][]> = clubs() as any,
      home = p.raised || p.born,
      nba = (p.stats || []).length > 0 || (p.yos0 || 0) > 0;
    const CW: Record<string, number> = {
      ES: 1.5,
      TR: 1.4,
      FR: 1.3,
      GR: 1.2,
      IT: 1.2,
      DE: 1,
      IL: 0.9,
      RS: 0.8,
      LT: 0.7,
      HR: 0.4,
      SI: 0.2,
      ME: 0.2,
      BA: 0.2,
      LV: 0.3,
      GE: 0.2,
      FI: 0.2,
      GB: 0.3,
      AU: 1.5,
      NZ: 0.3,
      CN: nba || p.age >= 27 ? 5 : 2,
      JP: 2.2,
      KR: 0.9,
      PH: 0.6,
      PR: 0.7,
      TW: 0.5,
      LB: 0.4,
      DO: 0.3,
      BR: 0.3,
      AR: 0.3,
      MX: 0.4,
      VE: 0.3,
      UY: 0.2,
      AO: 0.2,
    };
    const opts: [string, string, string, number][] = [];
    Object.keys(CL).forEach(cc =>
      CL[cc].forEach(([club, lg]) => {
        const lvl = 20 + 50 * leagueStr(lg),
          fit = Math.exp(-(((p.ovr - lvl) / 6) ** 2)) + 0.005;
        opts.push([club, lg, cc, ((CW[cc] ?? 0.2) * (cc === home ? 6 : 1) * fit) / CL[cc].length]);
      }),
    );
    let x = r() * opts.reduce((a, o) => a + o[3], 0),
      k2 = opts[0];
    for (const o of opts) {
      x -= o[3];
      if (x <= 0) {
        k2 = o;
        break;
      }
    }
    if (at) k2 = [...at, 0];
    const out = r() < 0.45;
    p.abroad = {
      club: k2[0],
      lg: k2[1],
      country: k2[2],
      pts: +Math.max(2, 8 + (p.ovr - 44) * 1.1 + r() * 4).toFixed(1),
      reb: +(2 + p.r.reb / 14 + r() * 2).toFixed(1),
      ast: +(1 + p.r.pss / 18 + r() * 2).toFixed(1),
      clause: out ? 'NBA out clause' : 'Buyout',
      fee: +(out ? 0.3 + r() * 0.7 : 1.5 + r() * 3.5).toFixed(1),
    };
  }
  askFor(p, s) {
    const me = s.teams[s.me],
      top = this.seeds(s, me.conf).indexOf(me.tid) < 6,
      m = p.pers.mot;
    let x = p.ask;
    if (m === 'Money') x *= p.age >= 30 ? 1.2 : 1.1;
    if (m === 'Winning') x *= top ? (p.age >= 30 ? 0.8 : 0.9) : p.age >= 30 ? 1.15 : 1;
    if (m === 'Fame') x *= 1 - (me.mkt - 1) * 0.4;
    const N = numsForSeason(this, contractSeason(this, s)),
      yos = yosForSeason(this, p, contractSeason(this, s));
    return +Math.max(N.min(yos), Math.min(N.max(yos), x || 0)).toFixed(2); // never above his max
  }
  moodOf(p, idx, s, tid = s.me, noRoom = false) {
    const me = s.teams[tid],
      wp = this.moodPct(me),
      m = p.pers.mot,
      w = k => (m === k ? 2 : 1),
      P = this.db.P;
    const rank = s.rosters[tid]
      .map(id => P[id])
      .sort((a, b) => b.ovr - a.ovr)
      .findIndex(x => x.id === p.id);
    const f: any[] = [['Team success', (wp - 0.5) * 50 * (m === 'Winning' ? 2 : 0.6)]];
    if (idx >= 5 && rank < 5) f.push(['Coming off the bench', -10 * w('Playing time')]);
    else if (idx < 5) f.push(['Starting role', 5 * w('Playing time')]);
    else if (idx >= 10 && p.age >= 24) f.push(['Barely playing', -6 * w('Playing time')]);
    if (p.pers.alpha) f.push(rank === 0 ? ['Leading his own team', 8] : ['Wants to be the No. 1 option', -7]);
    if (p.pers.touches && p.gp >= 5 && p.pts < 12 && p.ovr >= 52) f.push(['Wants the ball more', -6]);
    if (p.pers.team) {
      f.forEach(x => {
        if (x[0] === 'Coming off the bench' || x[0] === 'Barely playing') x[1] /= 2;
      });
      if (wp >= 0.5) f.push(['Team-first', 3]);
    }
    if (!p.pers.pro && !p.pers.padder && s.rosters[tid].some(id => id !== p.id && P[id].pers?.padder && (P[id].min || 0) >= 15))
      f.push(['Selfish teammate', -3]);
    if (p.pers.legacy) {
      if (wp >= 0.55 && rank <= 1) f.push(['Chasing a legacy', 5]);
      else if (wp < 0.4 && (s.games || []).length > 20) f.push(['Chasing a legacy', -5]);
    }
    const fair = this.fair(p.ovr);
    if (!p.rookie && p.amt < fair * 0.75) f.push(['Feels underpaid', -8 * w('Money')]);
    else if (p.amt > fair * 1.1) f.push(['Well paid', 4 * w('Money')]);
    // In his contract year with no extension: it eats at him more as the season goes on.
    if (p.exp === this.Y && !p.ext && p.ovr >= 52) {
      const prog = s.phase === 'regular' ? Math.min(1, this.gamesPlayed(s) / 82) : s.phase === 'preseason' || s.phase === 'fa' ? 0 : 1;
      f.push(['No extension offered', -(6 + 10 * prog) * (m === 'Money' || m === 'Loyalty' ? 1.5 : 1)]);
    }
    // Years of losing here wear on a player who wants to win.
    {
      const ly = losingYears(this, s, tid, p);
      if (ly >= 2) f.push(['Years of losing', -(ly - 1) * 4 * (m === 'Winning' ? 2 : p.pers.legacy ? 1.5 : 0.5)]);
    }
    f.push(...requestFactors(this, p, tid));
    if (m === 'Fame') f.push(['Market size', (me.mkt - 1) * 40]);
    if (m === 'Loyalty') f.push(['Years with the team', p.yrsWith * 3]);
    {
      const c = this.clubOf(s, tid),
        fac = c?.budget?.Facilities;
      if (fac != null && Math.abs(fac - 14) >= 3) f.push(['Team facilities', Math.round((fac - 14) / 3)]);
    }
    if (hasStaff(this, s, tid)) {
      const mv = staffFx(this, s, tid).mot;
      if (mv) f.push(['Coaching staff', mv]); // your coaches' motivation (staff.ts)
    }
    if (me.mkt >= 1.1 && wp >= 0.55) f.push(['Fan energy', 2]);
    else if (wp < 0.3 && (s.games || []).length > 60) f.push(['Fan energy', -2]);
    if (p.ext) f.push(['Recently extended', 8]);
    if (p.moodAdj) f.push([p.moodAdj < 0 ? 'Incentive dispute with the front office' : 'Front office backed him', p.moodAdj]);
    if (!noRoom) {
      const rm = lockerRoom(this, s, tid);
      const v = Math.round((rm.score - 50) / 10);
      if (v) f.push(['Locker room', v]);
    }
    const k = p.pers.volatile ? 1.4 : p.pers.pro ? 0.7 : 1;
    const fs = f.map(([n, v]) => [n, Math.round(v * k)]);
    if (p.pers.pro) fs.push(['Consummate professional', 5]);
    const out = fs.filter(x => x[1] !== 0);
    let hap = Math.round(this.cl(55 + out.reduce((a, x) => a + x[1], 0), 0, 100));
    if (p.hapGod != null) {
      out.push(['Set in God Mode (' + p.hapGod + ')', p.hapGod - hap]);
      hap = p.hapGod;
    } // God Mode: happiness fixed at a value
    return {
      hap,
      hapLabel: hap >= 80 ? 'Thrilled' : hap >= 62 ? 'Content' : hap >= 45 ? 'Neutral' : hap >= 30 ? 'Frustrated' : 'Wants out',
      hapColor: hap >= 62 ? 'var(--gm-good)' : hap < 45 ? 'var(--gm-bad)' : 'var(--color-text)',
      factors: out,
    };
  }
  // Salary in a future season: this season's salary with the contract's annual raises, or the exact amount where a real
  // contract's raises aren't even (p.pay; realRoster.ts).
  salAt(p, y) {
    if (y <= p.exp && y > this.Y && p.pay?.[y] != null) return p.pay[y];
    if (y <= p.exp) return +(p.amt + (p.raiseBase ?? p.amt) * (p.raise || 0) * Math.max(0, y - this.Y)).toFixed(2);
    if (p.ext && y <= p.exp + p.ext.yrs)
      return p.ext.pay?.[y] ?? +(extensionFirst(this, p) * (1 + (p.ext.raise ?? p.raise ?? 0) * (y - p.exp - 1))).toFixed(2);
    return 0;
  }
  // God Mode's Force Sign on the signing dialog: past the salary cap (cbaFlow.userSign).
  forceSign() {
    if (this.state.dialog?.type === 'sign' && this.state.god) userSign(this, true);
  }
  confirmDialog() {
    const dg0 = this.state.dialog;
    if (dg0?.type === 'sign') return userSign(this);
    if (dg0?.type === 'release') return userRelease(this);
    this.setState(s => {
      const dg = s.dialog;
      if (!dg) return null;
      const p = this.db.P[dg.pid];
      if (dg.type === 'abroad') {
        const box = { rosters: { ...s.rosters }, fa: [...s.fa], cap: { ...s.cap } };
        waivePlayer(this, s, box, s.me, p, 'waive', 0, false);
        const CL = clubs(),
          cc0 = ['ES', 'TR', 'GR', 'IT', 'FR', 'DE', 'CN', 'AU'][Math.floor(Math.random() * 8)],
          k2 = CL[cc0][Math.floor(Math.random() * CL[cc0].length)];
        p.abroad = { club: k2[0], lg: k2[1], country: cc0, pts: 0, reb: 0, ast: 0, clause: 'NBA out clause', fee: 0.5 };
        p.redeem = true;
        addTx(this, s, p, { k: 'abroad', tid: s.me, text: 'Released to play overseas for ' + k2[0] + ' (' + k2[1] + ')' });
        p.overseasArc = { left: this.Y, from: s.teams[s.me].abbr, ovr: p.ovr, club: k2[0], lg: k2[1] };
        p.ask = Math.max(2.44, p.amt * 0.7);
        return {
          dialog: null,
          overseas: [p.id, ...(s.overseas || [])],
          cap: box.cap,
          rosters: box.rosters,
          log: this.logEntry(s, 'Released ' + p.name + ' to play for ' + k2[0] + ' (' + k2[1] + ')'),
        };
      }
      if (dg.type === 'release') {
        p.ask = Math.max(2.44, p.amt);
        return {
          dialog: null,
          fa: [p.id, ...s.fa],
          rosters: { ...s.rosters, [s.me]: s.rosters[s.me].filter(x => x !== p.id) },
          log: this.logEntry(s, 'Released ' + p.name),
        };
      }
      return { dialog: null };
    });
  }
  // Draft rights: on draft night, a pick that's been used on a player who hasn't signed yet (AI
  // teams' picks sign when free agency opens). Trading the pick trades the player.
  draftRights(k, s = this.state) {
    if (!k || s.phase !== 'draft' || k.yr !== this.Y) return null;
    const pk = s.picks.find(x => x.orig === k.orig && (x.rd || 1) === k.rd && x.pid);
    if (!pk) return null;
    const onRoster = Object.values(s.rosters).some((ids: any) => ids.includes(pk.pid));
    return onRoster ? null : pk;
  }
  pickLabel(k, T) {
    const r = this.draftRights(k);
    if (r) {
      const p = this.db.P[r.pid];
      return 'Draft rights: ' + p.name + ' (#' + r.n + ', ' + p.pos + ')';
    }
    const pool = poolOf(this.state, k); // a share of several teams' picks: "2027 1st (better of BKN and HOU)"
    return (
      k.yr +
      ' ' +
      (k.rd === 1 ? '1st' : '2nd') +
      (pool ? ' (' + shareText(pool, k.at, t => T[t].abbr) + ')' : k.orig === k.owner ? '' : ' (via ' + T[k.orig].abbr + ')') +
      (k.prot ? ' · ' + protLabel(k.prot) : '') +
      (k.over != null && k.overTo !== k.owner ? ' · ' + T[k.overTo].abbr + ' gets it after No. ' + k.over : '')
    );
  }
  // force (God Mode only): the other team accepts and the league office approves no matter what.
  // honorId: you accepted an offer an AI team called you with (s.inOffers): their GM stands by it, so only the
  // league office checks it; it leaves your offers once the trade goes through.
  propose(force = false, honorId: string | null = null) {
    this.setState(s => {
      if (honorId) {
        const offer = (s.inOffers || []).find((o: any) => o.id === honorId);
        if (!offer) return { tMsg: 'That trade offer is no longer available.' };
        const rejected = protectedOfferNotice(this, s, offer);
        if (rejected)
          return {
            tMsg: rejected.lines[1],
            inOffers: (s.inOffers || []).filter((o: any) => o.id !== honorId),
            notices: addNotice(s, rejected),
          };
      }
      if (excludesTrade(s, s.tTid, s.tMine, s.tTheirs, s.tkMine, s.tkTheirs))
        return { tMsg: 'No deal: an excluded player or pick is selected. Include that asset before proposing it.' };
      force = force && !!s.god;
      const honor = !!honorId && (s.inOffers || []).some((o: any) => o.id === honorId);
      const P = this.db.P,
        T = s.teams,
        t = T[s.tTid],
        ev = this.evalTrade(s, s.tMine, s.tTheirs, s.tkMine, s.tkTheirs);
      // What the other GM says, in his own words (a few ways to say it).
      const WANT: Record<string, string[]> = {
        rebuild: [
          'We’re building through the draft. Bring me picks and young talent and I’ll take on salary to get them.',
          'Draft capital and young players are what we need right now. I can absorb a contract if that’s what it takes.',
          'We’re rebuilding. Picks and kids move the needle for me; veterans don’t.',
        ],
        middle: [
          'I want young, high-upside players, and I’m not giving up our picks easily.',
          'Show me young guys with a real ceiling. Our picks stay put unless the return is right.',
          'We like upside. Give me a young player who can grow and we can talk, but I’m holding on to our picks.',
        ],
        contend: [
          'We’re trying to win now. I need proven players who can help us tonight.',
          'Picks don’t help us this season. Give me someone who can play real minutes for a contender.',
          'We’re in win-now mode: bring me a contributor, not a project.',
        ],
      };
      const say = (st: string) => {
        const a = WANT[st] || WANT.middle;
        return a[(s.tTid * 7 + s.day + (s.tTheirs.length + s.tMine.length) * 3) % a.length];
      };
      if (!force) {
        const chk = checkTrade(this, { ...s, god: false }, s.me, s.tTid, s.tMine, s.tTheirs, s.tkMine, s.tkTheirs);
        if (!chk.ok) return { tMsg: 'League office: ' + chk.errs.join(' ') };
      }
      if (!ev.ok && !force && !honor && !this.isUser(s, s.tTid))
        return {
          tMsg:
            gmTalks(t) +
            ': \u201c' +
            gmWords(t, (ev.diff < -Math.max(10, ev.give) * 0.4 ? 'We’re not close. ' : 'We’re close, but not there. ') + say(ev.st)) +
            '\u201d',
        };
      // Picks change hands (with any protection you attached); swap rights are recorded.
      // by: who keeps it inside the protection, when it isn't the pick of the team trading it.
      const withProt = (a, by) => {
        const pr = (s.tProt || {})[a.id];
        return pr && !a.prot && a.rd === 1 ? { ...a, prot: pr, rolls: 0, ...(by !== a.orig || a.pool ? { by } : {}) } : a;
      };
      const assets = s.assets.map(a =>
        s.tkMine.includes(a.id)
          ? withProt({ ...a, owner: s.tTid }, s.me)
          : s.tkTheirs.includes(a.id)
            ? withProt({ ...a, owner: s.me }, s.tTid)
            : a,
      );
      const swaps = [
        ...(s.swaps || []),
        ...s.tkMine.filter(Game.isSwap).map(id => ({ id: id + ':' + s.me + '>' + s.tTid, yr: +id.slice(5), from: s.me, to: s.tTid })),
        ...s.tkTheirs.filter(Game.isSwap).map(id => ({ id: id + ':' + s.tTid + '>' + s.me, yr: +id.slice(5), from: s.tTid, to: s.me })),
      ];
      const rosters = {
        ...s.rosters,
        [s.me]: [...s.rosters[s.me].filter(id => !s.tMine.includes(id)), ...s.tTheirs],
        [s.tTid]: [...s.rosters[s.tTid].filter(id => !s.tTheirs.includes(id)), ...s.tMine],
      };
      // Draft rights you receive: he signs his rookie deal with you right away (like your own picks).
      const signed: string[] = [];
      // As in the NBA: the team on the clock made the pick on your behalf and traded you his rights,
      // so his draft record shows them; he signs his rookie deal with you.
      const rightsIn: number[] = [];
      s.tkTheirs.forEach(kid => {
        const r = this.draftRights(
          s.assets.find(a => a.id === kid),
          s,
        );
        if (!r) return;
        const p = P[r.pid];
        signDraftee(this, s, { rosters, fa: [] }, s.me, p, r, true);
        signed.push(p.name);
        rightsIn.push(p.id);
        p.draftTid = s.tTid;
        const dt = (p.tx || [])
          .slice()
          .reverse()
          .find((e: any) => e.k === 'draft');
        if (dt) dt.tid = s.tTid;
        const pu = pickUsed(this, kid);
        if (pu) pu.tid = s.tTid;
      });
      const cap = { ...(s.cap || {}) },
        capNotes = tradeCap(this, s, cap, s.me, s.tTid, s.tMine, s.tTheirs);
      const tradeId = recordTrade(this, s, s.me, s.tTid, s.tMine, s.tTheirs, s.tkMine, s.tkTheirs);
      rightsIn.forEach(id => addTx(this, s, P[id], { k: 'trade', from: s.tTid, to: s.me, trade: tradeId, text: 'Draft rights traded' }));
      const A = id => this.tradeItemLabel(s, id, T);
      const names = (ps, ks) => {
        const x = [...ps.map(id => P[id].name), ...ks.map(A)];
        return x.length ? x.join(', ') : 'nothing';
      };
      return {
        ...(honor ? { inOffers: (s.inOffers || []).filter((o: any) => o.id !== honorId) } : {}),
        rosters,
        assets,
        swaps,
        tProt: {},
        cap,
        tMine: [],
        tTheirs: [],
        tkMine: [],
        tkTheirs: [],
        tMsg:
          gmTalks(t) +
          ': \u201cWe have a deal.\u201d ' +
          T[s.me].region +
          ' receives ' +
          names(s.tTheirs, s.tkTheirs) +
          '.' +
          (capNotes.length ? ' ' + capNotes.join(' ') : '') +
          (signed.length
            ? ' ' +
              T[s.tTid].abbr +
              ' made the pick on your behalf; ' +
              signed.join(' and ') +
              (signed.length === 1 ? ' signs his' : ' sign their') +
              ' rookie deal with you.'
            : ''),
        news: [this.pressTrade(s, s.tTid, names(s.tMine, s.tkMine), s.tMine), ...(s.news || [])],
        lgLog: [
          {
            day: s.day,
            type: 'Trade',
            teams: T[s.me].abbr + ' · ' + t.abbr,
            pids: [...s.tMine, ...s.tTheirs],
            text: T[s.me].region + ' traded ' + names(s.tMine, s.tkMine) + ' to ' + t.region + ' for ' + names(s.tTheirs, s.tkTheirs),
          },
          ...s.lgLog,
        ],
        log: this.logEntry(s, 'Traded ' + names(s.tMine, s.tkMine) + ' to ' + t.abbr + ' for ' + names(s.tTheirs, s.tkTheirs)),
      };
    });
  }
  // Draft board shortcuts. Someone else's pick: trade with the team that owns it ("Trade for
  // pick" puts the pick on their side of the table). Your pick: trade with the partner you had
  // up ("Trade pick" puts it on yours). "Propose trade" opens the same screen with nothing selected.
  // A player of yours (his profile's Trade button): the trade screen with him on your side, facing the
  // partner you had up (or the first AI team). Another team's player goes on their side.
  playerToTrade(pid: number) {
    const s0 = this.state;
    let own = -1;
    Object.keys(s0.rosters).forEach(k => {
      if (s0.rosters[k].includes(pid)) own = +k;
    });
    if (own < 0) return;
    if (this.isUser(s0, own) && own !== s0.me) this.switchTeam(own);
    this.setState(s => {
      const base = { modal: false, teamModal: null, listModal: null, screen: 'trade', tkMine: [], tkTheirs: [], tMsg: null };
      if (own !== s.me) return { ...base, tTid: own, tMine: [], tTheirs: [pid] };
      const tTid = s.tTid == null || this.isUser(s, s.tTid) ? (s.teams.find(t => !this.isUser(s, t.tid))?.tid ?? 0) : s.tTid;
      return { ...base, tTid, tMine: [pid], tTheirs: [] };
    });
  }
  pickToTrade(assetId: string, select: boolean) {
    const a0 = this.state.assets.find(a => a.id === assetId);
    if (!a0) return;
    if (this.isUser(this.state, a0.owner) && a0.owner !== this.state.me) this.switchTeam(a0.owner);
    this.setState(s => {
      const a = s.assets.find(x => x.id === assetId);
      if (!a) return null;
      const mine = a.owner === s.me,
        tTid = mine ? (this.isUser(s, s.tTid) ? (s.teams.find(t => !this.isUser(s, t.tid))?.tid ?? s.tTid) : s.tTid) : a.owner;
      return {
        modal: false,
        teamModal: null,
        listModal: null,
        screen: 'trade',
        tTid,
        tMine: [],
        tTheirs: [],
        tkMine: select && mine ? [assetId] : [],
        tkTheirs: select && !mine ? [assetId] : [],
        tMsg: null,
      };
    });
  }
  balance() {
    this.setState(s => {
      if (!s.tMine.length && !s.tTheirs.length && !s.tkMine.length && !s.tkTheirs.length)
        return { tMsg: 'Select a player or pick to build a trade.' };
      if (excludesTrade(s, s.tTid, s.tMine, s.tTheirs, s.tkMine, s.tkTheirs))
        return { tMsg: 'No deal: remove the excluded assets from the selected package first.' };
      if (
        this.evalTrade(s, s.tMine, s.tTheirs, s.tkMine, s.tkTheirs).ok &&
        checkTrade(this, { ...s, god: false }, s.me, s.tTid, s.tMine, s.tTheirs, s.tkMine, s.tkTheirs).ok
      )
        return { tMsg: 'They would accept the current offer. It passes the league office.' };
      const blocked = [...tradeBlocked(this, s, s.me, s.tMine), ...tradeBlocked(this, s, s.tTid, s.tTheirs)];
      if (blocked.length) return { tMsg: 'League office: ' + [...new Set(blocked)].join(' ') };
      const best = askOffers(this, s, s.tTid, s.tTheirs, s.tkTheirs, s.tMine, s.tkMine)[0];
      if (!best) return { tMsg: 'No deal found using the allowed players and picks. Try asking for less or changing your exclusions.' };
      return {
        tMine: best.mine,
        tTheirs: best.theirs,
        tkMine: best.kMine,
        tkTheirs: best.kTheirs,
        tMsg: 'They would accept this package. It passes the league office and keeps all excluded assets out.',
      };
    });
  }
  // Roles he fills now, or (proj) the ones he projects into at his ceiling: every skill grows by
  // 60% of the gap between his overall and his potential (a number = the scouts' estimate of it:
  // most players don't hit their full ceiling in every skill); height
  // doesn't grow. A raw 19-year-old only "projects as a shooter" if his shot gets there.
  rolesOf(p, proj?: boolean | number) {
    const up = proj ? 0.6 * Math.max(0, (typeof proj === 'number' ? proj : p.pot) - p.ovr) * 1.3 : 0,
      v = k => (['hgt', 'spd', 'acc', 'jmp', 'stre', 'endu'].includes(k) ? p.r[k] : p.r[k] + up);
    /* projected: his skills grow, his body mostly doesn't */ return roleDefs()
      .filter(r => r[4](v, p))
      .map(r => r[0]);
  }
}
