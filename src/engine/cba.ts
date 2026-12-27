import { tied, tiedNote } from './pickPools';
import { canOfferSwap } from './pickRules';
// The collective bargaining agreement: salary cap, tax and aprons, every contract type
// and signing mechanism, extensions, trades, waivers and the calendar that governs them.
// Two rule sets (capRules): the classic NBA soft cap before the 2023 CBA (the default for leagues with generated
// players) and the 2023 CBA with its two aprons (the default with real players). Dollar figures are the CBA's real ratios to the salary
// cap (so everything scales when the cap grows, which it does by up to 10% a year).
import type { Game } from './Game';
import { capGrowthFor } from './capModel';
import { honorYears } from './honors';
import {
  closestMatch,
  expandedLimit,
  matchProblem,
  planMatch,
  type HeldException,
  type MatchPlan,
  type MatchRules,
  type MatchSide,
} from './tradeMatch';

// ── League calendar (82 game days spread from late October to mid-April) ────────────
export const DAY = {
  EXT_TRADE: 40,
  PLAYOFF_WAIVE: 61,
  TRADE_DEADLINE: 50,
  TEN_DAY_START: 36,
  DPE_DEADLINE: 66,
  SIGNEE_TRADE: 26,
  INSEASON_SIGNEE_WAIT: 42,
  TEN_DAY_LEN: 5,
  TWO_WAY_GAMES: 50,
};

// Roster limits: 15 standard contracts in season (21 in the offseason and training camp, six more
// than the season limit), plus up to 3 two-way players who don't count against them or the cap.
// Minimum 14 on opening night. God Mode can change the season maximum and the minimum (Settings).
export const isTwoWay = (p: any) => p?.ctype === 'twoWay';
export const stdIds = (g: Game, ids: number[]) => (ids || []).filter(id => !isTwoWay(g.db.P[id]));
export const twoWayIds = (g: Game, ids: number[]) => (ids || []).filter(id => isTwoWay(g.db.P[id]));
export const seasonMax = (s: any) => s?.rosterLim?.max ?? 15;
export const rosterMin = (s: any) => s?.rosterLim?.min ?? 14;
export const campMax = (s: any) => seasonMax(s) + 6;
export const inSeasonPhase = (s: any) => s.phase === 'regular' || s.phase === 'playin' || s.phase === 'playoffs';
export const rosterMax = (s: any) => (inSeasonPhase(s) ? seasonMax(s) : campMax(s));
// An authorized hardship replacement occupies an extra standard roster place until released.
export const hardshipSlots = (g: Game, s: any, tid: number) =>
  inSeasonPhase(s) ? (s.rosters[tid] || []).filter(id => g.db.P[id]?.ctype === 'hardship' && g.db.P[id]?.tenDay?.tid === tid).length : 0;
export const TWO_WAY_MAX = 3;
// A point on the league calendar, for exceptions that last a year (traded player exceptions).
export const stamp = (g: Game, s: any) => g.Y * 1000 + (s.phase === 'preseason' ? 50 : s.phase === 'regular' ? 100 + s.day : 300);

// ── Numbers as a share of the cap (2025–26 figures ÷ that season's cap) ─────────────
const PCT = {
  NTMLE: 0.0912,
  TPMLE: 0.0368,
  ROOM: 0.0568,
  BAE: 0.0332,
  E10_BONUS: 0.0005,
  TRADE_SMALL: 0.0551,
  TRADE_BIG: 0.2132,
  TRADE_ADD: 0.0551, // the middle band takes back outgoing + $7.5M
  TRADE_BUF: 0.00184,
  TAX_STEP: 0.0368,
};
// Classic cap (2017 CBA), as shares of the 2022–23 cap ($123.655M): non-taxpayer mid-level $10.49M, taxpayer
// mid-level $6.392M, room exception $5.401M, bi-annual $4.105M; trades over the cap take back 175% + $100K up to
// $6.533M out, outgoing + $5M up to $19.6M, then 125% + $100K; tax brackets of $5M.
const PCT_CLASSIC = {
  NTMLE: 0.0848,
  TPMLE: 0.0517,
  ROOM: 0.0437,
  BAE: 0.0332,
  TRADE_SMALL: 0.0528,
  TRADE_BIG: 0.1585,
  TRADE_ADD: 0.0404,
  TRADE_BUF: 0.00081,
  TAX_STEP: 0.0404,
};
// Minimum salary by years of service (0 … 10+).
const MIN_PCT = [0.00823, 0.01325, 0.01485, 0.01538, 0.01592, 0.01725, 0.01859, 0.01992, 0.02126, 0.02136, 0.0235];
// Rookie scale, year 1 at 100% of scale, by pick (share of cap). Teams sign at 120%.
const ROOKIE_PCT = [
  7.45, 6.66, 5.98, 5.39, 4.88, 4.43, 4.04, 3.69, 3.37, 3.21, 3.04, 2.89, 2.75, 2.61, 2.48, 2.35, 2.26, 2.16, 2.07, 1.99, 1.91, 1.83, 1.76,
  1.69, 1.63, 1.58, 1.54, 1.49, 1.47, 1.45,
].map(x => x / 100);

// Cached per cap table (rebuilt if any of its numbers change): called thousands of times a day.
const NUMS_CACHE = new WeakMap<object, { key: string; v: any }>();
const PROJECTED_CACHE = new WeakMap<object, { key: string; years: Map<number, ReturnType<typeof numsOf>> }>();
// Cap easy mode (Settings): no aprons. The 1st apron folds into the 2nd, which becomes a hard cap
// for every team; the soft cap, luxury tax and repeater tax stay.
export const capEasy = (g: Game) => !!g.state?.capEasy;
// Easy contracts (Settings, 2026-11-15): simple deals league-wide. One kind of contract (1–5 years, the same salary
// every year, up to his max, a player or team option), no exceptions or Bird rights: any team can sign anyone while
// its payroll stays under one hard ceiling (the 2nd apron; minimum deals always fit). No bonuses, kickers, no-trade
// clauses, qualifying offers or offer sheets; a player can extend whenever one season is left. Rookie scale, two-ways,
// Exhibit 10s, 10-days and hardship deals stay. Trades: a team can't end above the ceiling with more salary than before.
export const easyK = (g: Game) => !!g.state?.easyContracts;
// Cap rules (2026-12-05). 'classic', the default with generated players: the NBA's cap before the 2023 CBA. A soft cap, the
// luxury tax and repeater tax, and one apron (db.caps.AP1, about 5% of the cap above the tax line) that matters only
// as a hard cap: the non-taxpayer mid-level and the bi-annual hard-cap a team there for the season, and a team over it
// gets the smaller taxpayer mid-level (3 years, no hard cap). Exceptions and trade matching at the 2017 CBA's shares
// of the cap (PCT_CLASSIC); a team over the tax after a trade takes back 125% + $100K. No aggregation limit, frozen
// pick, draft-pick penalty or buyout limit, and veteran extensions start at up to 120% (not 140%). 'aprons': the 2023
// CBA with its 1st and 2nd aprons, the default with real players (2026-12-24); leagues made before 2026-12-05 keep it (a
// save with no capRules, Game.load). Cap easy mode ('hard', one hard cap) and Easy contracts ('simple') override both.
export type CapRules = 'classic' | 'aprons' | 'hard' | 'simple';
export const rulesOf = (s: any): CapRules =>
  s?.easyContracts ? 'simple' : s?.capEasy ? 'hard' : s?.capRules === 'classic' ? 'classic' : 'aprons';
export const capRules = (g: Game) => rulesOf(g.state);
export const apronRules = (g: Game) => capRules(g) === 'aprons';
export const classicCap = (g: Game) => capRules(g) === 'classic';
// The name of a hard-cap line under the league's rules: "the apron", "the 1st apron", "the hard cap".
export function capLineName(g: Game, k: 'AP1' | 'AP2') {
  const r = capRules(g);
  return r === 'hard'
    ? 'the hard cap'
    : r === 'simple'
      ? 'the payroll ceiling'
      : r === 'classic'
        ? 'the apron'
        : k === 'AP1'
          ? 'the 1st apron'
          : 'the 2nd apron';
}
// The payroll lines a cap bar marks under the league's rules (the floor is drawn on its own).
export function capLines(g: Game): [string, number, 'CAP' | 'TAX' | 'AP1' | 'AP2'][] {
  const N = nums(g),
    r = capRules(g),
    base: [string, number, 'CAP' | 'TAX'][] = [
      ['Cap', N.CAP, 'CAP'],
      ['Tax', N.TAX, 'TAX'],
    ];
  if (r === 'hard') return [...base, ['Hard cap', N.AP2, 'AP2']];
  if (r === 'simple') return [...base, ['Ceiling', N.AP2, 'AP2']];
  if (r === 'classic') return [...base, ['Apron', N.AP1, 'AP1']];
  return [...base, ['1st apron', N.AP1, 'AP1'], ['2nd apron', N.AP2, 'AP2']];
}
export function nums(g: Game): ReturnType<typeof numsOf> {
  const C = g.db.caps,
    easy = capEasy(g) || easyK(g),
    classic = classicCap(g),
    key = C.CAP + '|' + C.TAX + '|' + C.AP1 + '|' + C.AP2 + '|' + C.MINP + '|' + easy + '|' + classic,
    hit = NUMS_CACHE.get(C);
  if (hit && hit.key === key) return hit.v;
  const v = numsOf(easy ? { ...C, AP1: C.AP2 } : C, classic);
  NUMS_CACHE.set(C, { key, v });
  return v;
}
function numsOf(C: any, classic = false) {
  const CAP = C.CAP,
    R = classic ? { ...PCT, ...PCT_CLASSIC } : PCT;
  return {
    CAP,
    TAX: C.TAX,
    AP1: C.AP1,
    AP2: C.AP2,
    FLOOR: C.MINP,
    classic,
    NTMLE: +(CAP * R.NTMLE).toFixed(2),
    TPMLE: +(CAP * R.TPMLE).toFixed(2),
    ROOM: +(CAP * R.ROOM).toFixed(2),
    BAE: +(CAP * R.BAE).toFixed(2),
    TRADE_SMALL: CAP * R.TRADE_SMALL,
    TRADE_BIG: CAP * R.TRADE_BIG,
    TRADE_ADD: CAP * R.TRADE_ADD,
    TRADE_BUF: CAP * R.TRADE_BUF,
    TAX_STEP: CAP * R.TAX_STEP,
    E10_BONUS: CAP * PCT.E10_BONUS,
    TWO_WAY: +(CAP * MIN_PCT[0] * 0.5).toFixed(2),
    min: (yos: number) => +(CAP * MIN_PCT[Math.max(0, Math.min(10, yos))]).toFixed(2),
    max: (yos: number, tier: 'rose' | 'super' | null = null) =>
      +(CAP * (tier === 'super' ? 0.35 : tier === 'rose' ? 0.3 : yos >= 10 ? 0.35 : yos >= 7 ? 0.3 : 0.25)).toFixed(2),
    rookie: (pick: number) => +(CAP * ROOKIE_PCT[Math.max(0, Math.min(29, pick - 1))] * 1.2).toFixed(2),
  };
}

// Years of service: seasons in the league before this one.
export function yosOf(g: Game, p: any) {
  return yosForSeason(g, p, g.Y);
}

// The offer's first season, not the year of the last game played. Free agency
// opens the new cap year while g.Y still names the completed season.
export const contractSeason = (g: Game, s: any = g.state) =>
  ['fa', 'draft', 'lottery', 'playoffs', 'playin'].includes(s?.phase) ? g.Y + 1 : g.Y;
export const yosForContract = (g: Game, p: any, s: any = g.state) => yosForSeason(g, p, contractSeason(g, s));

export function yosForSeason(g: Game, p: any, season: number, project = false): number {
  if (p.yos0 == null) p.yos0 = p.cls ? 0 : Math.max(0, 2026 - (p.draft || 2026));
  const played = new Set<number>((p.stats || []).filter(r => !r.po && r.season < season && r.season >= 2027).map(r => r.season));
  if (project) for (let y = g.Y; y < season; y++) played.add(y);
  return p.yos0 + played.size;
}

// Preserve customized cap tables and use the same yearly rounding as startFA.
// No projection is needed on the usual free-agent signing path.
export function numsForSeason(g: Game, season: number) {
  const year = Number.isInteger(g.db.capYear) ? g.db.capYear : g.state?.phase === 'fa' ? g.Y + 1 : g.Y;
  season = Number.isFinite(season) ? Math.trunc(season) : contractSeason(g);
  if (season === year) return nums(g);
  const caps = g.db.caps,
    easy = capEasy(g) || easyK(g),
    classic = classicCap(g),
    key = [year, caps.CAP, caps.TAX, caps.AP1, caps.AP2, caps.MINP, easy, classic].join('|');
  let cached = PROJECTED_CACHE.get(caps);
  if (!cached || cached.key !== key) {
    cached = { key, years: new Map() };
    PROJECTED_CACHE.set(caps, cached);
  }
  const hit = cached.years.get(season);
  if (hit) return hit;
  const C = { ...caps };
  for (let y = year; y !== season; y += season > year ? 1 : -1) {
    const f = season > year ? capGrowthFor(y + 1) : 1 / capGrowthFor(y);
    for (const k of Object.keys(C)) C[k] = +(C[k] * f).toFixed(1);
  }
  const result = numsOf(easy ? { ...C, AP1: C.AP2 } : C, classic);
  cached.years.set(season, result);
  return result;
}

// Honors that unlock the higher maximums (Rose Rule and Designated Veteran "supermax"):
// MVP in any of the last three seasons, or All-League / Defensive Player of the Year in
// the last season or in two of the last three. The last season is this one from its vote on, the one before until then.
export function honorsQualify(s: any, p: any, Y: number) {
  const A = s.awards || {},
    won = (y: number, k: string, classic: string) =>
      (A[y] && (A[y].list?.[k]?.[0]?.pid ?? A[y][classic]?.[0]?.pid) === p.id) || honorYears(p, k).includes(y),
    hon = (y: number) =>
      (A[y]?.allLeague || []).some((t: number[]) => t.includes(p.id)) ||
      won(y, 'DPOY', 'dpoy') ||
      honorYears(p, 'ALL1', 'ALL2', 'ALL3').includes(y),
    last = A[Y] ? Y : Y - 1,
    seasons = [last, last - 1, last - 2];
  return seasons.some(y => won(y, 'MVP', 'mvp')) || hon(last) || seasons.filter(hon).length >= 2;
}

// Maximum first-year salary for a new contract or extension with this team.
export function maxFor(g: Game, s: any, p: any, tid: number, kind: 'rookieExt' | 'vetExt' | 'fa' = 'fa') {
  const season = kind === 'fa' || !Number.isFinite(p.exp) || p.exp < g.Y ? contractSeason(g, s) : p.exp + 1,
    N = numsForSeason(g, season),
    yos = yosForSeason(g, p, season, kind !== 'fa');
  if (kind === 'rookieExt' && honorsQualify(s, p, g.Y)) return { amt: N.max(yos, 'rose'), tier: 'Rose Rule (30%)', designated: false };
  const withTeam = (p.draftTid === tid || p.rookieTid === tid) && !p.leftAsFA;
  if (yos >= 7 && yos <= 9 && withTeam && honorsQualify(s, p, g.Y) && (kind === 'vetExt' || p.birdTid === tid))
    return { amt: N.max(yos, 'super'), tier: 'Designated veteran "supermax" (35%)', designated: true };
  return {
    amt: N.max(yos),
    tier: (yos >= 10 ? '35%' : yos >= 7 ? '30%' : '25%') + ' max for ' + yos + ' years of service',
    designated: false,
  };
}

// One salary/length calculation for the extension form and the AI. A designated
// veteran deal uses its cap maximum, not the ordinary 140% limit (120% under the classic cap), and must cover
// six seasons including the remaining contract (CBA VII.7(a)(3), IX.1).
export function extensionRules(g: Game, s: any, p: any, tid: number, years?: number, average = avgSalary(g, s)) {
  const rookie = !!p.rookieScale,
    simple = easyK(g),
    start = p.exp + 1,
    N = numsForSeason(g, start),
    service = yosForSeason(g, p, start, true),
    mx = maxFor(g, s, p, tid, rookie ? 'rookieExt' : 'vetExt'),
    left = s.phase === 'fa' ? p.exp - g.Y : p.exp - g.Y + 1,
    over38 = Math.max(1, 38 - ((p.age ?? 27) + (p.exp - g.Y) + 1) + 1),
    ageYears = (p.age ?? 27) >= 33 ? Math.max(3, over38) : 5,
    ordinaryYears = Math.max(1, Math.min(rookie || simple ? 5 : 5 - left, ageYears)),
    designatedYears = !rookie && !simple && mx.designated && left >= 1 && left <= 2 ? 6 - left : null,
    offWindow = (s.phase === 'fa' && g.faDayOf(s) >= 6) || s.phase === 'preseason' || (s.phase === 'regular' && s.day === 0),
    sg = p.signed,
    now = s.phase === 'fa' ? g.Y : g.Y - 1 + 0.5,
    at = sg?.season != null ? sg.season - 1 + (sg.phase === 'regular' ? 0.5 : 0) : -Infinity,
    anniversary = sg?.season != null ? now - at >= 3 - 0.01 : (p.yrsWith || 0) >= 3;
  const designatedWhy =
    designatedYears == null
      ? ''
      : designatedYears > ageYears
        ? 'The over-38 limit prevents this supermax length.'
        : !offWindow
          ? 'Designated supermax extensions open in the offseason.'
          : !anniversary
            ? 'A designated supermax needs three years since his last contract signing.'
            : '';
  const canDesignate = designatedYears != null && !designatedWhy,
    maxYears = canDesignate ? designatedYears : ordinaryYears,
    defaultYears = canDesignate ? designatedYears : Math.min(3, maxYears),
    designated = canDesignate && (years ?? defaultYears) === designatedYears,
    ordinarySalaryMax = rookie || simple ? mx.amt : N.max(service),
    lastSalary = g.salAt(p, p.exp),
    // A veteran extension starts at up to 140% of his salary or of the average salary (120% under the classic cap).
    raiseCap = classicCap(g) ? 1.2 : 1.4,
    ordinaryMax = +(rookie || simple ? mx.amt : Math.min(ordinarySalaryMax, Math.max(lastSalary * raiseCap, average * raiseCap))).toFixed(
      2,
    );
  return {
    maxFirst: designated ? mx.amt : ordinaryMax,
    minFirst: designated ? N.max(service, 'rose') : N.min(service),
    maxYears,
    ordinaryYears,
    defaultYears,
    designated,
    designatedYears,
    designatedWhy,
    canDesignate,
    designatedMax: mx.amt,
    // Market asks keep his eligible maximum even when this extension cannot
    // reach it; otherwise the AI could force a discounted ordinary extension.
    maxSalary: mx.amt,
    ordinaryMax,
    left,
  };
}

export function validateExtension(g: Game, s: any, p: any, tid: number, amt: number, years: number, average?: number) {
  const window = extWindow(g, s, p),
    rules = extensionRules(g, s, p, tid, years, average);
  if (!window.ok) return { ok: false, why: window.why };
  if (!Number.isInteger(years) || years < 1 || years > rules.maxYears)
    return { ok: false, why: 'This extension allows 1–' + rules.maxYears + ' new seasons.' };
  if (!Number.isFinite(amt) || amt < rules.minFirst - 0.005 || amt > rules.maxFirst + 0.005)
    return { ok: false, why: 'The first year must be between ' + rules.minFirst.toFixed(2) + 'M and ' + rules.maxFirst.toFixed(2) + 'M.' };
  return { ok: true, why: '' };
}

// Only an explicitly negotiated maximum follows the cap until activation.
// All other extensions, including legacy saves and God Mode amounts, keep dollars.
export function newExtension(g: Game, s: any, p: any, tid: number, amt: number, yrs: number, raise: number) {
  const start = p.exp + 1,
    N = numsForSeason(g, start),
    mx = maxFor(g, s, p, tid, p.rookieScale ? 'rookieExt' : 'vetExt').amt;
  return { amt, yrs, raise, start, ovr: p.ovr, ...(Math.abs(amt - mx) < 0.005 ? { maxPct: Math.round((mx / N.CAP) * 100) / 100 } : {}) };
}
export function extensionFirst(g: Game, p: any) {
  const e = p.ext;
  return e && [0.25, 0.3, 0.35].includes(e.maxPct) ? +(numsForSeason(g, p.exp + 1).CAP * e.maxPct).toFixed(2) : (e?.amt ?? 0);
}

// Bird rights of a team over a player (on its roster, or its own free agent).
export function birdOf(p: any, tid: number): 'full' | 'early' | 'non' | null {
  const own = p.birdTid === tid;
  if (!own) return null;
  const y = p.yrsWith || 0;
  return y >= 3 ? 'full' : y >= 2 ? 'early' : 'non';
}
export const BIRD_LABEL = { full: 'Full Bird', early: 'Early Bird', non: 'Non-Bird' };

export function avgSalary(g: Game, s: any) {
  const P = g.db.P,
    all = Object.values(s.rosters).flat() as number[];
  return all.reduce((a, id) => a + (P[id].amt || 0), 0) / Math.max(1, all.length);
}

// Cap hold of an unsigned free agent the team still has rights to.
export function capHold(g: Game, s: any, p: any, avg?: number) {
  const N = nums(g),
    prev = p.prevAmt || p.amt || N.min(0),
    lvl = birdOf(p, p.birdTid);
  if (p.rfa) return Math.max(p.rfa.qo, p.rookieScale ? prev * 2.5 : prev * 1.2);
  const r = lvl === 'full' ? (prev >= (avg ?? avgSalary(g, s)) ? 1.9 : 1.5) : lvl === 'early' ? 1.3 : 1.2;
  return +Math.min(maxFor(g, s, p, p.birdTid).amt, Math.max(N.min(yosForSeason(g, p, contractSeason(g, s))), prev * r)).toFixed(2);
}

// The league forbids a team a player (realEvents.ts): p.barred = { tid, ruled }. While the league looks into his contract the
// team can't trade or extend him; once it has ruled, it can't trade him, sign him or bring him back.
export const barredFrom = (p: any, tid: number): boolean => !!p?.barred?.ruled && p.barred.tid === tid;
export const BARRED = 'The league doesn’t allow this team to sign him again.';

// ── Team cap state (kept for every team in s.cap[tid]) ────────────────────────────
export function capState(s: any, tid: number) {
  const c = (s.cap || {})[tid] || {};
  return {
    dead: c.dead || [],
    tpe: c.tpe || [],
    twoWay: c.twoWay || [],
    exc: c.exc || null,
    hardCap: s.capEasy || s.easyContracts ? 'AP2' : (c.hardCap ?? null),
    baeLast: c.baeLast ?? null,
    renounced: c.renounced || [],
    frozen: !!c.frozen,
  };
}
export function setCap(s: any, tid: number, patch: any) {
  return { ...(s.cap || {}), [tid]: { ...((s.cap || {})[tid] || {}), ...patch } };
}

// The season a team's payroll is for: once free agency opens, the next one (its contracts: Game.capHit).
export const paySeason = (g: Game, s: any): number => (s?.phase === 'fa' ? g.Y + 1 : g.Y);
// What the team still owes players it waived. (Until 2026-12-26 it stayed on the season just played all summer: waiving a
// player in July freed his whole salary until opening night, and a hard-capped team whose dead money went up couldn't fill
// its roster.)
export function deadThis(g: Game, s: any, tid: number, season = paySeason(g, s)) {
  return capState(s, tid).dead.reduce((a, d) => a + (d.amts?.[season] || 0), 0);
}

// Team salary for cap, tax and apron purposes (plus holds/incomplete-roster charges when asked).
export function teamSalary(g: Game, s: any, tid: number, opts: { holds?: boolean } = {}) {
  const P = g.db.P,
    N = nums(g),
    T = s.teams[tid],
    ids = s.rosters[tid] || [];
  let sal = ids.reduce((a, id) => a + g.capHit(P[id]), 0) + deadThis(g, s, tid) + (T?.capAdj || 0);
  sal += (s.offerSheets || [])
    .filter(x => x.from === tid)
    .reduce((a, x) => a + x.terms.amt + (x.terms.inc || []).filter(b => b.likely).reduce((n, b) => n + b.amt, 0), 0);
  if (opts.holds) {
    const cs = capState(s, tid),
      own = [...new Set([...(s.fa || []), ...(s.offerSheets || []).filter(x => x.to === tid).map(x => x.pid)])].filter(
        id => P[id].birdTid === tid && !cs.renounced.includes(id),
      ),
      avg = own.length ? avgSalary(g, s) : 0,
      holds = own.map(id => capHold(g, s, P[id], avg));
    sal += holds.reduce((a, b) => a + b, 0);
    const n = ids.length + holds.length;
    if (n < 12) sal += (12 - n) * N.min(0); // incomplete-roster charge
  }
  return +sal.toFixed(2);
}
export function capRoom(g: Game, s: any, tid: number) {
  return +(nums(g).CAP - teamSalary(g, s, tid, { holds: s.phase === 'fa' || s.phase === 'draft' })).toFixed(2);
}

// Exceptions available this season. Reset when free agency opens.
export function freshExceptions(g: Game) {
  const N = nums(g);
  return { ntmle: N.NTMLE, tpmle: N.TPMLE, room: N.ROOM, bae: N.BAE, used: [] as string[] };
}
export function exceptionsOf(g: Game, s: any, tid: number) {
  const out = { ...(capState(s, tid).exc || freshExceptions(g)) };
  (s.offerSheets || [])
    .filter(x => x.from === tid)
    .forEach(x => {
      const k = x.terms.method;
      if (out[k] != null) out[k] = Math.max(0, out[k] - x.terms.amt - (x.terms.inc || []).reduce((n, b) => n + b.amt, 0));
    });
  return out;
}

// ── Signing: every way a team can sign a player, with its limits ───────────────────
export interface Method {
  key: string;
  label: string;
  maxFirst: number;
  maxYears: number;
  raise: number;
  hardCap?: 'AP1' | 'AP2';
  note: string;
  ok: boolean;
  why?: string;
  minFirst?: number;
}

export function signingMethods(g: Game, s: any, tid: number, p: any): Method[] {
  const N = numsForSeason(g, contractSeason(g, s)),
    yos = yosForSeason(g, p, contractSeason(g, s)),
    minS = N.min(yos),
    max = maxFor(g, s, p, tid).amt;
  const sal = teamSalary(g, s, tid),
    room = capRoom(g, s, tid),
    exc = exceptionsOf(g, s, tid),
    cs = capState(s, tid),
    Y = g.Y;
  const phase = s.phase,
    inSeason = phase === 'regular',
    pre = phase === 'preseason',
    off = phase === 'fa' || phase === 'draft' || pre;
  const stdCount = stdIds(g, s.rosters[tid] || []).length,
    twCount = twoWayIds(g, s.rosters[tid] || []).length,
    lim = rosterMax(s);
  const hard = cs.hardCap === 'AP1' ? N.AP1 : cs.hardCap === 'AP2' ? N.AP2 : Infinity;
  // Under a hard cap the team must still fit what it already owes (2026-11-08: a team used its mid-level, then its
  // restricted free agent took his qualifying offer at camp and minimum deals filled the roster, $21M over the apron):
  // its pending qualifying offers and minimum deals up to the roster minimum.
  const qos = (s.fa || []).map((id: number) => g.db.P[id]).filter((q: any) => q && q.id !== p.id && q.rfa?.tid === tid);
  const owed = qos.reduce((a: number, q: any) => a + q.rfa.qo, 0) + Math.max(0, rosterMin(s) - stdCount - 1 - qos.length) * N.min(0);
  // Unlikely bonuses on the roster count against the aprons too.
  const asal = sal + (s.rosters[tid] || []).reduce((a: number, id: number) => a + unlikelyOf(g.db.P[id]), 0);
  const lvl = birdOf(p, tid),
    prev = p.prevAmt || p.amt || minS,
    age = p.age;
  const yearsCap = (n: number) => (n >= 4 && age + n - 1 > 38 ? Math.max(1, 38 - age + 1, 3) : n); // over-38 rule
  // A hard cap (the team's, or the one this method triggers) also limits the first-year salary.
  const m = (key, label, maxFirst, maxYears, raise, note, ok = true, why?, hardCap?, minFirst?): Method => {
    const lim = Math.min(hard, hardCap === 'AP1' ? N.AP1 : hardCap === 'AP2' ? N.AP2 : Infinity),
      fit = key === 'twoWay' ? Infinity : lim - asal - (lim < Infinity ? owed : 0);
    const mf = +Math.min(max, maxFirst, fit).toFixed(2);
    if (barredFrom(p, tid)) {
      ok = false;
      why = BARRED;
    }
    if (ok && fit < Math.min(maxFirst, minS) - 0.005) {
      ok = false;
      why = why || 'Would put you over ' + capLineName(g, lim === N.AP1 ? 'AP1' : 'AP2');
    }
    return { key, label, maxFirst: Math.max(0, mf), maxYears: yearsCap(maxYears), raise, note, ok, why, hardCap, minFirst };
  };
  const out: Method[] = [];
  if (easyK(g)) return easyMethods(g, s, tid, p, m, { sal, minS, yos, hard, stdCount, twCount, lim, inSeason, pre, phase });
  if (lvl) {
    const lim = lvl === 'full' ? max : lvl === 'early' ? Math.max(prev * 1.75, avgSalary(g, s) * 1.05) : Math.max(prev * 1.2, minS * 1.2);
    out.push(
      m(
        'bird',
        BIRD_LABEL[lvl] + ' rights',
        lim,
        lvl === 'early' ? 4 : 5,
        0.08,
        lvl === 'full'
          ? 'Exceed the cap up to his max.'
          : lvl === 'early'
            ? 'Up to 175% of his last salary or 105% of the average salary; at least 2 years.'
            : 'Up to 120% of his last salary.',
        asal + minS <= hard,
        asal + minS > hard ? 'Hard-capped' : undefined,
        undefined,
        lvl === 'early' ? undefined : undefined,
      ),
    );
  }
  if (room > 0)
    out.push(m('cap', 'Cap space', room, 4, 0.05, 'Fits under the cap (' + room.toFixed(1) + 'M of room, counting cap holds).'));
  // The room exception: for teams that used their cap room and are now below it (or at it).
  if (exc.used.includes('cap') && !exc.used.includes('room') && sal <= N.CAP + exc.room)
    out.push(m('room', 'Room exception', exc.room, 2, 0.05, 'For teams that used cap space: up to ' + exc.room + 'M, 2 years.'));
  if (!exc.used.includes('cap') && classicCap(g)) {
    // Classic cap: under the apron the full (non-taxpayer) mid-level, which hard-caps the team there for the season;
    // over it (or ending over it) the smaller taxpayer mid-level, 3 years, no hard cap. One or the other each season.
    const ntOk = exc.ntmle > 0.1 && !exc.used.includes('tpmle') && asal + minS <= N.AP1 && hard >= N.AP1;
    out.push(
      m(
        'ntmle',
        'Non-taxpayer mid-level',
        exc.ntmle,
        4,
        0.05,
        'Up to ' + exc.ntmle.toFixed(2) + 'M left, 4 years; hard-caps you at the apron (' + N.AP1.toFixed(1) + 'M) for the season.',
        ntOk,
        ntOk
          ? undefined
          : exc.used.includes('tpmle')
            ? 'You used the taxpayer mid-level'
            : exc.ntmle <= 0.1
              ? 'Already used'
              : 'Would put you over the apron',
        'AP1',
      ),
    );
    const tpOk = exc.tpmle > 0.1 && !exc.used.includes('ntmle') && asal + exc.tpmle > N.AP1;
    out.push(
      m(
        'tpmle',
        'Taxpayer mid-level',
        exc.tpmle,
        3,
        0.05,
        'Up to ' + exc.tpmle.toFixed(2) + 'M, 3 years, for a team over the apron (or ending over it); no hard cap.',
        tpOk,
        tpOk
          ? undefined
          : exc.used.includes('ntmle')
            ? 'You used the non-taxpayer mid-level'
            : exc.tpmle <= 0.1
              ? 'Already used'
              : 'Under the apron: use the non-taxpayer mid-level',
      ),
    );
    const baeOk = exc.bae > 0.1 && cs.baeLast !== Y - 1 && asal + minS <= N.AP1;
    out.push(
      m(
        'bae',
        'Bi-annual exception',
        exc.bae,
        2,
        0.05,
        'Up to ' + exc.bae.toFixed(2) + 'M, 2 years; not in back-to-back seasons; hard-caps you at the apron for the season.',
        baeOk,
        baeOk ? undefined : cs.baeLast === Y - 1 ? 'Used last season' : exc.bae <= 0.1 ? 'Already used' : 'Would put you over the apron',
        'AP1',
      ),
    );
  } else if (!exc.used.includes('cap')) {
    const ntOk = exc.ntmle > 0.1 && asal + minS <= N.AP1 && hard >= N.AP1;
    out.push(
      m(
        'ntmle',
        'Non-taxpayer mid-level',
        exc.ntmle,
        4,
        0.05,
        'Up to ' + exc.ntmle.toFixed(2) + 'M left, 4 years; hard-caps you at the 1st apron.',
        ntOk,
        ntOk ? undefined : exc.ntmle <= 0.1 ? 'Already used' : 'Would put you over the 1st apron',
        'AP1',
      ),
    );
    const tpOk = exc.tpmle > 0.1 && asal + minS <= N.AP2 && !exc.used.includes('ntmle');
    out.push(
      m(
        'tpmle',
        'Taxpayer mid-level',
        exc.tpmle,
        2,
        0.05,
        'Up to ' + exc.tpmle.toFixed(2) + 'M, 2 years; hard-caps you at the 2nd apron.',
        tpOk,
        tpOk ? undefined : exc.used.includes('ntmle') ? 'You used the non-taxpayer mid-level' : 'Not available above the 2nd apron',
        'AP2',
      ),
    );
    const baeOk = exc.bae > 0.1 && cs.baeLast !== Y - 1 && asal + minS <= N.AP1;
    out.push(
      m(
        'bae',
        'Bi-annual exception',
        exc.bae,
        2,
        0.05,
        'Up to ' + exc.bae.toFixed(2) + 'M, 2 years; not in back-to-back seasons; hard-caps you at the 1st apron.',
        baeOk,
        baeOk
          ? undefined
          : cs.baeLast === Y - 1
            ? 'Used last season'
            : exc.bae <= 0.1
              ? 'Already used'
              : 'Would put you over the 1st apron',
        'AP1',
      ),
    );
  }
  const dpe = s.cap?.[tid]?.dpe;
  if (dpe && inSeason && s.day <= g.ruleSlot(DAY.DPE_DEADLINE))
    out.push(
      m(
        'dpe',
        'Disabled player exception',
        dpe.amt,
        1,
        0,
        'Replaces ' + (g.db.P[dpe.pid]?.name || 'an injured player') + ': one season, up to ' + dpe.amt.toFixed(2) + 'M.',
      ),
    );
  const minOk = asal + minS <= hard;
  out.push(
    m(
      'min',
      'Minimum exception',
      minS,
      2,
      0.05,
      'The ' +
        yos +
        '-year minimum (' +
        minS.toFixed(2) +
        'M); over the cap is fine.' +
        (yos >= 2 ? ' One-year deals count as the 2-year minimum on your cap; the league pays the rest.' : ''),
      minOk,
      minOk ? undefined : 'Hard-capped',
      undefined,
      minS,
    ),
  );
  if (yos <= 3)
    out.push(
      m(
        'twoWay',
        'Two-way contract',
        N.TWO_WAY,
        2,
        0,
        'Up to 3 per team, for players with under 4 years of service; off the ' +
          seasonMax(s) +
          '-man roster and the cap; up to 50 NBA games a season.',
        twCount < TWO_WAY_MAX,
        twCount >= TWO_WAY_MAX ? 'You already have 3 two-way players' : undefined,
      ),
    );
  if (pre || phase === 'fa')
    out.push(
      m(
        'ex10',
        'Exhibit 10 (training camp)',
        minS,
        1,
        0,
        'One-year, non-guaranteed minimum deal for camp. Convert him to a two-way before opening night, keep him (he becomes a standard contract) or waive him for nothing; if waived and he joins your CCP team he earns a bonus of up to ' +
          N.E10_BONUS.toFixed(2) +
          'M.',
        stdCount < 21,
        stdCount >= 21 ? 'Camp roster full (21)' : undefined,
      ),
    );
  if (inSeason && s.day >= g.ruleSlot(DAY.TEN_DAY_START)) {
    const n = (p.tenDayWith || {})[tid] || 0;
    out.push(
      m(
        'tenDay',
        '10-day contract',
        +((minS * 10) / 174).toFixed(3),
        0,
        0,
        'Prorated minimum for 10 days; at most two with the same team, then rest of season.',
        n < 2,
        n >= 2 ? 'Two 10-days used: sign him for the rest of the season' : undefined,
      ),
    );
  }
  const injured = (s.rosters[tid] || []).filter(id => g.db.P[id].inj && !g.db.P[id].inj.dtd).length;
  if (inSeason && injured >= 4 && stdCount >= seasonMax(s) && !hardshipSlots(g, s, tid))
    out.push(
      m(
        'hardship',
        'Hardship exception',
        minS,
        0,
        0,
        injured +
          ' players out: one player past the ' +
          seasonMax(s) +
          '-man limit, on a non-guaranteed minimum deal until the roster is healthy.',
      ),
    );
  // Roster room.
  void off;
  return out.map(x => {
    if (p.rfa && p.rfa.tid !== tid) {
      if (['twoWay', 'ex10', 'tenDay', 'hardship', 'dpe'].includes(x.key))
        return { ...x, ok: false, why: 'A restricted free agent requires a standard offer sheet.' };
      x = { ...x, maxFirst: Math.min(x.maxFirst, yos <= 2 ? N.NTMLE : max), note: x.note + ' Offer sheet: the original club may match.' };
    }
    if (['twoWay', 'ex10', 'hardship'].includes(x.key)) return x;
    if (stdCount >= lim)
      return { ...x, ok: false, why: 'Roster full (' + lim + (inSeasonPhase(s) ? ' in season' : ' in the offseason') + ')' };
    return x;
  });
}

// Easy contracts: a standard deal under the hard ceiling, the minimum (always fits), and the short and two-way deals.
function easyMethods(g: Game, s: any, tid: number, p: any, m: any, c: any): Method[] {
  const N = nums(g),
    { sal, minS, yos, hard, stdCount, twCount, lim, inSeason, pre, phase } = c;
  const out: Method[] = [
    m(
      'std',
      'Contract',
      Infinity,
      5,
      0,
      'Any salary up to his max, 1–5 years, the same every year; your payroll must stay under the ' + N.AP2.toFixed(1) + 'M ceiling.',
      sal + minS <= hard,
      sal + minS > hard ? 'Your payroll is at the ceiling: minimum deals only' : undefined,
    ),
    {
      ...m(
        'min',
        'Minimum contract',
        minS,
        2,
        0,
        'The ' + yos + '-year minimum (' + minS.toFixed(2) + 'M); always allowed, even at the ceiling.',
      ),
      ok: true,
      why: undefined,
      maxFirst: minS,
      minFirst: minS,
    },
  ];
  if (yos <= 3)
    out.push(
      m(
        'twoWay',
        'Two-way contract',
        N.TWO_WAY,
        2,
        0,
        'Up to 3 per team, for players with under 4 years of service; off the ' + seasonMax(s) + '-man roster and the payroll.',
        twCount < TWO_WAY_MAX,
        twCount >= TWO_WAY_MAX ? 'You already have 3 two-way players' : undefined,
      ),
    );
  if (pre || phase === 'fa')
    out.push(
      m(
        'ex10',
        'Exhibit 10 (training camp)',
        minS,
        1,
        0,
        'One-year, non-guaranteed minimum deal for camp.',
        stdCount < 21,
        stdCount >= 21 ? 'Camp roster full (21)' : undefined,
      ),
    );
  if (inSeason && s.day >= g.ruleSlot(DAY.TEN_DAY_START)) {
    const n = (p.tenDayWith || {})[tid] || 0;
    out.push(
      m(
        'tenDay',
        '10-day contract',
        +((minS * 10) / 174).toFixed(3),
        0,
        0,
        'Prorated minimum for 10 days; at most two with the same team.',
        n < 2,
        n >= 2 ? 'Two 10-days used: sign him for the rest of the season' : undefined,
      ),
    );
  }
  const injured = (s.rosters[tid] || []).filter(id => g.db.P[id].inj && !g.db.P[id].inj.dtd).length;
  if (inSeason && injured >= 4 && stdCount >= seasonMax(s) && !hardshipSlots(g, s, tid))
    out.push(
      m(
        'hardship',
        'Hardship exception',
        minS,
        0,
        0,
        injured + ' players out: one player past the ' + seasonMax(s) + '-man limit until the roster is healthy.',
      ),
    );
  return out.map(x =>
    ['twoWay', 'ex10', 'hardship'].includes(x.key) || stdCount < lim
      ? x
      : { ...x, ok: false, why: 'Roster full (' + lim + (inSeasonPhase(s) ? ' in season' : ' in the offseason') + ')' },
  );
}

// ── Trades: salary matching and apron rules, checked for both teams ────────────────
// The most a team over the cap may take back for `out` in one match (its payroll after the trade decides which limits it
// gets). A trade can be split into several matches: tradePlan.
export function matchLimit(g: Game, out: number, after: number) {
  const R = matchRules(g);
  return R.kind === 'aprons' && after > R.AP1 ? out : expandedLimit(R, out, after);
}
function matchRules(g: Game): MatchRules {
  const N = nums(g),
    r = capRules(g);
  return {
    kind: r === 'classic' ? 'classic' : r === 'aprons' ? 'aprons' : 'hard',
    CAP: N.CAP,
    TAX: N.TAX,
    AP1: N.AP1,
    AP2: N.AP2,
    ADD: N.TRADE_ADD,
    BUF: N.TRADE_BUF,
    MIN: N.min(0),
  };
}
// Bonuses he isn't likely to earn: off the cap and the tax, but counted against the aprons and hard caps.
export const unlikelyOf = (p: any) => (p?.inc || []).reduce((a: number, x: any) => a + (x.likely ? 0 : x.amt || 0), 0);
// Team salary as the aprons count it.
export const apronSalary = (g: Game, s: any, tid: number) =>
  +(teamSalary(g, s, tid) + (s.rosters[tid] || []).reduce((a: number, id: number) => a + unlikelyOf(g.db.P[id]), 0)).toFixed(2);
// What a hard-capped team still has to pay this season: its pending qualifying offers and minimum deals up to the roster
// minimum, with `std` players on standard contracts.
function stillOwed(g: Game, s: any, tid: number, std: number) {
  let n = std,
    sum = 0;
  for (const id of s.fa || []) {
    const r = g.db.P[id]?.rfa;
    if (r && r.tid === tid) {
      n++;
      sum += r.qo;
    }
  }
  return sum + Math.max(0, rosterMin(s) - n) * nums(g).min(0);
}
// The cap year a trade exception was made in: a new one opens with free agency (stamp).
const capYearOf = (st: number) => Math.floor(st / 1000) + (st % 1000 >= 300 ? 1 : 0);
// Seasons on his current contract, from the first.
const dealYears = (g: Game, p: any) => (p.signed?.season ? p.exp - p.signed.season + 1 : p.exp - g.Y + 1);

// One team's side of a trade, as the salary matcher reads it (tradeMatch.ts), and the way it splits it (null: no legal way).
export interface TradePlan extends MatchSide {
  tid: number;
  plan: MatchPlan | null;
  problem: ReturnType<typeof matchProblem> | null;
  held: any[]; // the trade exceptions behind `exc` (the injury exception last)
}
export function tradePlan(g: Game, s: any, tid: number, out: number[], inn: number[]): TradePlan {
  const P = g.db.P,
    R = matchRules(g),
    cs = capState(s, tid),
    now = stamp(g, s),
    sum = (a: { amt: number }[]) => a.reduce((n, p) => n + p.amt, 0),
    before = teamSalary(g, s, tid),
    sent = out.map(id => ({ id, amt: g.capHit(P[id]) })),
    got = inn.map(id => ({
      id,
      amt: +tradeHit(g, P[id]).toFixed(2),
      min: P[id].ctype === 'min' && dealYears(g, P[id]) <= 2,
      last: P[id].exp <= g.Y && !P[id].ext,
    })),
    after = +(before - sum(sent) + sum(got)).toFixed(2),
    held = cs.tpe.filter(t => t.until > now),
    exc: HeldException[] = held.map(t => ({ amt: t.amt, old: capYearOf(t.until - 1000) < capYearOf(now) })),
    dpe = s.cap?.[tid]?.dpe;
  if (dpe && inSeasonPhase(s)) {
    held.push(dpe);
    exc.push({ amt: dpe.amt, injury: true });
  }
  const std = stdIds(g, s.rosters[tid] || []).length - stdIds(g, out).length + stdIds(g, inn).length,
    bonus = (ids: number[]) => ids.reduce((n, id) => n + unlikelyOf(P[id]), 0),
    side: MatchSide = {
      before,
      after,
      apron: +(after + bonus(s.rosters[tid] || []) - bonus(out) + bonus(inn) + stillOwed(g, s, tid, std)).toFixed(2),
      hard: R.kind === 'aprons' ? cs.hardCap : null,
      out: sent,
      inn: got,
      exc,
    },
    plan = planMatch(R, side);
  return { ...side, tid, plan, problem: plan ? null : matchProblem(R, side), held };
}
// A trade's salary matches for one team, in words: "Hachimura + Jones (24.48M) → Gordon (31.98M)".
export function matchLines(g: Game, t: TradePlan): string[] {
  const nm = (ids: number[]) => ids.map(id => g.db.P[id].last || g.db.P[id].name).join(' + '),
    m = (x: number) => x.toFixed(2) + 'M';
  return (t.plan?.parts || [])
    .filter(p => p.inn.length || p.left)
    .map(p => {
      const got = p.inn.length ? nm(p.inn) + ' (' + m(p.inAmt) + ')' : 'nothing';
      if (p.how === 'minimum') return got + ': minimum ' + (p.inn.length > 1 ? 'deals need' : 'deal, needs') + ' no match';
      if (p.how === 'room') return got + ' into cap room';
      if (p.how === 'exception') {
        const e = t.held[p.exc!];
        return got + ' into the ' + m(t.exc[p.exc!].amt) + (e.from ? ' exception from ' + e.from : ' injury exception');
      }
      return nm(p.out) + ' (' + m(p.outAmt) + ') → ' + got + (p.left ? ', leaving a ' + m(p.left) + ' exception' : '');
    });
}

// How close an illegal trade comes, in words: the match that doesn't work, and by how much.
function missBy(g: Game, t: TradePlan): string {
  const near = closestMatch(matchRules(g), t);
  if (!near) return '';
  const nm = (ids: number[]) => ids.map(id => g.db.P[id].last || g.db.P[id].name).join(' + '),
    m = (x: number) => x.toFixed(2) + 'M',
    { part, limit, over } = near;
  return (
    'The closest split misses by ' +
    m(over) +
    ': ' +
    (part.how === 'match'
      ? nm(part.out) + ' (' + m(part.outAmt) + ') can bring back'
      : part.how === 'room'
        ? 'its cap room holds'
        : 'its ' + m(t.exc[part.exc!].amt) + ' exception holds') +
    ' at most ' +
    m(limit) +
    ', and ' +
    nm(part.inn) +
    (part.inn.length > 1 ? ' count ' : ' counts ') +
    m(part.inAmt)
  );
}

// After a trade a player stays with his new team for 20 days: nobody can trade him before that (2026-12-25, the user's
// rule, so nobody flips players; the NBA's own only stops a team combining his salary with others' for two months). A
// trade puts the day on him (txlog.ts recordTrade: p.traded); a new contract somewhere else ends the wait.
export const TRADE_WAIT = 20;
// The day (Game.calNow) team `tid` can trade a player it traded for lately, or 0 if he can go now.
export function tradedUntil(g: Game, s: any, tid: number, p: any): number {
  if (p?.traded?.tid !== tid) return 0;
  const until = p.traded.day + TRADE_WAIT;
  return g.calNow(s) < until ? until : 0;
}
// Why team `tid` can't trade a player right now, whoever the partner: traded or signed too recently, an extension with a
// big raise, a no-trade clause, a contract the league is looking into. `short` goes next to his name. None in God Mode.
export interface TradeHold {
  short: string;
  text: string;
}
export function tradeHolds(g: Game, s: any, tid: number, id: number): TradeHold[] {
  if (s.god) return [];
  const q = g.db.P[id],
    holds: TradeHold[] = [],
    hold = (text: string, day = '') => holds.push({ short: day ? 'No trade until ' + day : 'Can’t be traded', text: q.name + ' ' + text });
  const back = tradedUntil(g, s, tid, q);
  if (back) {
    const day = g.fmtDay(back, false);
    hold('was traded on ' + g.fmtDay(back - TRADE_WAIT, false) + ' and can’t be traded again until ' + day + '.', day);
  }
  // Up to a day of the season that is coming or under way. (Once it's over, that day is past: until 2026-12-25 the wait of
  // everyone who signed last summer came back in the playoffs and lasted through the draft and the next free agency.)
  const before = (slot: number) => s.phase === 'preseason' || (s.phase === 'regular' && s.day < slot);
  // Newly signed players can't be traded yet: until mid-December after a summer signing, about three months in season. The
  // wait starts the day he signs (2026-12-25: in free agency a contract counts for the season to come, so players signed on
  // June 30 were traded in July). An extension that starts now isn't a new signing (the rule below is for those).
  const sg = q.signed;
  if (sg && sg.method !== 'extension') {
    const inSeason = sg.phase === 'regular',
      from = inSeason ? g.ruleWaitSlot(sg.day, DAY.INSEASON_SIGNEE_WAIT) : g.ruleSlot(DAY.SIGNEE_TRADE),
      thisSummer = s.phase === 'fa' && sg.phase === 'fa' && sg.season === g.Y + 1;
    if (thisSummer || (sg.season === g.Y && (inSeason ? s.day < from : ['fa', 'draft', 'preseason'].includes(sg.phase) && before(from)))) {
      const day = inSeason ? g.fmtRuleWait(sg.day, DAY.INSEASON_SIGNEE_WAIT) : g.fmtS(from);
      hold('signed recently and can’t be traded until ' + day + '.', day);
    }
  }
  // Extend-and-trade rule: an extension with a raise over 5% blocks trades for six months.
  const x = q.extNoTrade;
  if (x && !easyK(g)) {
    const inSeason = ['regular', 'playin', 'playoffs'].includes(x.phase),
      summer = ['lottery', 'draft', 'fa'].includes(x.phase),
      from = g.ruleSlot(DAY.EXT_TRADE);
    if (x.season === g.Y ? inSeason || summer || before(from) : summer && x.season === g.Y - 1 && before(from))
      hold(
        'signed an extension with a raise over 5% and can’t be traded for six months' +
          (inSeason ? ' (not again this season).' : ' (until ' + g.fmtS(from) + ').'),
        inSeason ? '' : g.fmtS(from),
      );
  }
  if (q.ntc) holds.push({ short: 'No-trade clause', text: q.name + ' has a no-trade clause and won’t waive it.' });
  if (q.barred?.tid === tid) {
    const nm = s.teams[tid].abbr;
    holds.push({
      short: 'Can’t be traded',
      text: q.barred.ruled
        ? 'The league doesn’t allow ' + nm + ' to trade ' + q.name + '.'
        : 'The league is looking into ' + q.name + '’s contract, so ' + nm + ' can’t trade him.',
    });
  }
  return holds;
}
// `explain`: say how close the salaries come (slower: for the trade you're looking at, not for the computer teams' search).
export function checkTrade(
  g: Game,
  s: any,
  a: number,
  b: number,
  fromA: number[],
  fromB: number[],
  picksA: string[],
  picksB: string[],
  explain = false,
) {
  const P = g.db.P,
    N = nums(g),
    errs: string[] = [],
    notes: string[] = [];
  const side = (tid: number, out: number[], inn: number[]) => {
    const t = tradePlan(g, s, tid, out, inn),
      { after, before } = t,
      i = t.inn.reduce((n, p) => n + p.amt, 0),
      o = t.out.reduce((n, p) => n + p.amt, 0),
      cs = capState(s, tid);
    const nm = s.teams[tid].abbr,
      ez = easyK(g);
    // Easy contracts: no salary matching; a team can't end above the ceiling with more salary than it had.
    if (ez && after > N.AP2 && after > before + 0.005)
      errs.push(nm + ' would be over the ' + N.AP2.toFixed(1) + 'M payroll ceiling (' + after.toFixed(2) + 'M).');
    if (!ez && !t.plan) {
      const x = t.problem!;
      if (x.combine) errs.push(nm + ' would be above the 2nd apron: it can’t aggregate salaries (' + out.length + ' players out).');
      else
        errs.push(
          nm +
            ' takes back ' +
            i.toFixed(2) +
            'M for ' +
            o.toFixed(2) +
            'M out. ' +
            (x.big
              ? P[x.big.id].name +
                ' (' +
                x.big.amt.toFixed(2) +
                'M) is more than it can match: at most ' +
                x.most.toFixed(2) +
                'M for one player'
              : (explain && missBy(g, t)) ||
                'Matching each salary on its own or together, over the cap it may take back at most ' + x.all.toFixed(2) + 'M') +
            (apronRules(g) && !x.expand
              ? ' (100% above the 1st apron)'
              : classicCap(g) && after > N.TAX
                ? ' (125% + ' + N.TRADE_BUF.toFixed(2) + 'M over the tax)'
                : '') +
            '.',
        );
    }
    // Under a hard cap the team must still be able to fill its roster to the minimum with minimum deals (2026-11-28: a
    // trade took the room a mid-level signing had kept for the 14th player, and opening night's fill went over). A team
    // already over its line may still make a trade that lowers its payroll.
    const std = stdIds(g, s.rosters[tid] || []).length - stdIds(g, out).length + stdIds(g, inn).length,
      lim = rosterMax(s),
      line = cs.hardCap === 'AP1' && !capEasy(g) ? N.AP1 : !ez && cs.hardCap === 'AP2' ? N.AP2 : Infinity,
      was = () => apronSalary(g, s, tid) + stillOwed(g, s, tid, stdIds(g, s.rosters[tid] || []).length);
    if (t.apron > line && !(was() > line && t.apron < was() - 0.005)) {
      const k = cs.hardCap as 'AP1' | 'AP2';
      errs.push(
        capEasy(g)
          ? nm + ' would be over the hard cap (' + N.AP2 + 'M).'
          : nm +
              ' is hard-capped at ' +
              capLineName(g, k) +
              ' (' +
              line +
              'M) this season' +
              (after <= line
                ? ', and needs room to fill its roster with minimum deals' + (t.apron > after ? ' and for bonuses' : '')
                : '') +
              '.',
      );
    }
    if (std > lim && std > stdIds(g, s.rosters[tid] || []).length) errs.push(nm + ' would have ' + std + ' players (' + lim + ' max).');
    const twBefore = twoWayIds(g, s.rosters[tid] || []).length,
      twAfter = twBefore - twoWayIds(g, out).length + twoWayIds(g, inn).length;
    if (twAfter > TWO_WAY_MAX && twAfter > twBefore)
      errs.push(nm + ' would have ' + twAfter + ' two-way players (' + TWO_WAY_MAX + ' max).');
    out.forEach(id => tradeHolds(g, s, tid, id).forEach(h => errs.push(h.text)));
    inn.forEach(id => {
      if (barredFrom(P[id], tid) && !s.god) errs.push('The league doesn’t allow ' + nm + ' to bring ' + P[id].name + ' back.');
    });
    if (s.phase === 'regular' && s.day > g.ruleSlot(DAY.TRADE_DEADLINE))
      errs.push('The trade deadline (' + g.fmtS(g.ruleSlot(DAY.TRADE_DEADLINE)) + ') has passed.');
    if (!ez && t.plan) {
      t.plan.parts.forEach(p => {
        if (p.how === 'exception')
          notes.push(
            nm +
              ' takes in ' +
              p.inn.map(id => P[id].name).join(' and ') +
              ' with its ' +
              t.exc[p.exc!].amt.toFixed(2) +
              'M ' +
              (t.exc[p.exc!].injury ? 'injury exception.' : 'trade exception.'),
          );
        if (p.how === 'match' && p.left) notes.push(nm + ' gets a ' + p.left.toFixed(2) + 'M trade exception, good for a year.');
      });
      if (t.plan.cap)
        notes.push(
          nm +
            ' would be hard-capped at ' +
            capLineName(g, t.plan.cap) +
            ' (' +
            N[t.plan.cap] +
            'M) for the season: it ' +
            (t.plan.cap === 'AP2' ? 'combines salaries.' : 'takes back more than it sends or uses an exception from last season.'),
        );
    }
    return t;
  };
  const plans = [side(a, fromA, fromB), side(b, fromB, fromA)];
  // Stepien rule: a trade can't leave a team without a first-round pick in consecutive future drafts (a gap it already had
  // is no reason to stop it).
  [
    [a, picksA, picksB],
    [b, picksB, picksA],
  ].forEach(([tid, give, receive]: any) => {
    const firsts = s.assets.filter(k => k.rd === 1),
      had = new Set(firsts.filter(k => k.owner === tid).map(k => k.yr)),
      own = new Set(firsts.filter(k => (k.owner === tid && !give.includes(k.id)) || receive.includes(k.id)).map(k => k.yr));
    const yrs = [...new Set(firsts.map(k => k.yr))].sort() as number[];
    for (let i = 1; i < yrs.length; i++)
      if (!own.has(yrs[i]) && !own.has(yrs[i - 1]) && (had.has(yrs[i]) || had.has(yrs[i - 1]))) {
        errs.push(s.teams[tid].abbr + ' would have no first-round pick in both ' + yrs[i - 1] + ' and ' + yrs[i] + ' (Stepien rule).');
        break;
      }
  });
  // 2nd apron: a team above it can't trade its first-round pick furthest in the future.
  [
    [a, picksA],
    [b, picksB],
  ].forEach(([tid, give]: any) => {
    if (!apronRules(g) || teamSalary(g, s, tid) <= N.AP2) return;
    const far = Math.max(...s.assets.filter(k => k.rd === 1).map(k => k.yr));
    if (
      give.some(id => {
        const k = s.assets.find(x => x.id === id);
        return k && k.rd === 1 && k.yr === far;
      })
    )
      errs.push(s.teams[tid].abbr + ' is above the 2nd apron, so its ' + far + ' first-round pick is frozen.');
  });
  for (const [tid, give] of [
    [a, picksA],
    [b, picksB],
  ] as any)
    for (const id of give) {
      if (id.startsWith('swap:')) {
        const yr = +id.slice(5);
        if (
          !canOfferSwap(s, yr, a, b) ||
          [...picksA, ...picksB].some(x => s.assets.some(p => p.id === x && p.rd === 1 && p.yr === yr)) ||
          (picksA.includes(id) && picksB.includes(id))
        )
          errs.push('A swap requires both original firsts, still owned and unencumbered; a pick and its swap cannot be traded together.');
      } else {
        const p = s.assets.find(p => p.id === id);
        if (!p || p.owner !== tid) errs.push('You cannot trade a pick you do not own.');
        if (p && tied(s, p)) errs.push(tiedNote(s, p));
        if (p?.rd === 1 && (s.swaps || []).some(w => w.yr === p.yr && [w.from, w.to].includes(p.orig)))
          errs.push('This first is committed to an existing swap.');
      }
    }
  return { ok: errs.length === 0, errs: [...new Set(errs)], notes, plans };
}
// What a player's trade kicker adds to his salary when he's traded: that share of it, never past his max.
export const kickerBump = (g: Game, p: any) => (p.kicker ? Math.min(p.amt * p.kicker, Math.max(0, nums(g).max(yosOf(g, p)) - p.amt)) : 0);
// Salary a player counts for with the team that takes him in (his old team counts what it paid him).
export function tradeHit(g: Game, p: any) {
  return g.capHit(p) + kickerBump(g, p);
}

// ── Luxury tax (incremental brackets; repeaters pay a point more per bracket) ────────
export function taxBill(g: Game, payroll: number, repeater: boolean) {
  // Brackets of about $5.7M: 1.50, 1.75, 2.50, 3.25, then +0.50 each; repeaters +1.00.
  const N = nums(g),
    RATES = [1.5, 1.75, 2.5, 3.25];
  let over = payroll - N.TAX,
    bill = 0,
    k = 0;
  while (over > 0) {
    const rate = (k < 4 ? RATES[k] : 3.25 + 0.5 * (k - 3)) + (repeater ? 1 : 0);
    bill += Math.min(N.TAX_STEP, over) * rate;
    over -= N.TAX_STEP;
    k++;
  }
  return +bill.toFixed(2);
}

// ── Waivers: dead money, the stretch provision, buyouts ────────────────────────────
export function remainingGuaranteed(g: Game, s: any, p: any) {
  const out: Record<number, number> = {};
  if (['ex10', 'tenDay', 'hardship', 'twoWay'].includes(p.ctype)) return out; // non-guaranteed
  // Waived salary already paid still counts on the cap for that salary-cap year (Art. VII 4(a)(1)(i)).
  for (let y = g.Y; y <= p.exp + (p.ext?.yrs || 0); y++) {
    if (p.opt?.kind === 'team' && y === p.opt.season) break;
    const sal = g.salAt(p, y);
    out[y] = +sal.toFixed(2);
  }
  if (s.phase === 'fa' || s.phase === 'draft' || s.phase === 'lottery') delete out[g.Y];
  return out;
}
export function deadSchedule(g: Game, s: any, p: any, stretch: boolean, giveBack = 0) {
  const rem = remainingGuaranteed(g, s, p),
    yrs = Object.keys(rem).map(Number).sort();
  if (!stretch || !yrs.length) {
    const o: Record<number, number> = {};
    yrs.forEach(y => (o[y] = +(rem[y] * (1 - giveBack)).toFixed(2)));
    return o;
  }
  // After August 31 the current year's salary stays intact; only future years stretch.
  const beforeSeptember = s.phase === 'fa' && g.faDate(s).getMonth() < 8;
  const current = beforeSeptember ? g.Y + 1 : g.Y;
  const eligible = yrs.filter(y => beforeSeptember || y > current),
    o: Record<number, number> = {};
  yrs
    .filter(y => !eligible.includes(y))
    .forEach(y => {
      o[y] = +(rem[y] * (1 - giveBack)).toFixed(2);
    });
  if (!eligible.length) return o;
  const first = eligible[0],
    n = eligible.length * 2 + 1,
    stretched = eligible.reduce((a, y) => a + rem[y], 0) * (1 - giveBack);
  for (let i = 0; i < n; i++) o[first + i] = +(stretched / n).toFixed(2);
  return o;
}

// ── Rookie contracts and qualifying offers ─────────────────────────────────────────
export function rookieDeal(g: Game, pick: number, rd: number) {
  const N = nums(g);
  if (rd === 1) return { amt: N.rookie(pick), years: 4, raise: 0.05, ctype: 'rookie', opts: [g.Y + 3, g.Y + 4] };
  return { amt: N.min(0), years: 2, raise: 0.05, ctype: 'standard', opts: [] as number[] };
}
export function qoFor(g: Game, p: any) {
  const N = numsForSeason(g, contractSeason(g)),
    yos = yosForSeason(g, p, contractSeason(g));
  if (p.rookieScale) {
    const pk = p.rookieScale.pick;
    return +(p.amt * (1.3 + ((Math.min(30, pk) - 1) / 29) * 0.2)).toFixed(2);
  }
  return +Math.max(p.amt * 1.25, N.min(yos) + N.CAP * 0.0013).toFixed(2);
}
export const qoEligible = (g: Game, p: any) => !easyK(g) && (!!p.rookieScale || yosForSeason(g, p, contractSeason(g)) <= 3);

// Years with the team and Bird rights carry through trades; they reset when he signs elsewhere.
export function describeContract(g: Game, p: any) {
  const t =
    p.ctype === 'rookie'
      ? 'Rookie scale'
      : p.ctype === 'twoWay'
        ? 'Two-way'
        : p.ctype === 'ex10'
          ? 'Exhibit 10'
          : p.ctype === 'tenDay'
            ? '10-day'
            : p.ctype === 'hardship'
              ? 'Hardship'
              : p.ctype === 'max'
                ? 'Max'
                : p.ctype === 'min'
                  ? 'Minimum'
                  : 'Veteran';
  return (
    t +
    (p.opt
      ? ' · ' + (p.opt.kind === 'player' ? 'player' : 'team') + ' option ' + (p.opt.season - 1) + '–' + String(p.opt.season).slice(2)
      : '') +
    (p.kicker ? ' · ' + Math.round(p.kicker * 100) + '% trade kicker' : '') +
    (p.ntc ? ' · no-trade clause' : '') +
    (p.barred && g.tidOf(g.state.rosters, p.id) === p.barred.tid ? ' · can’t be traded' : '')
  );
}

// ── Extensions (NBA rules) ──────────────────────────────────────────────────────
// Rookie scale: the summer before the last year of his rookie deal, from July 6 until the day
// before the regular season. Veteran: two years after he signed (three for a five-year deal);
// with more than one season left only in the off-season window (July 6 to opening night), in
// the final season any time until June 30. Up to five seasons including the current one (six
// for a designated-veteran supermax); rookie-scale extensions add up to five new seasons.
export function extWindow(g: Game, s: any, p: any): { ok: boolean; kind: 'rookie' | 'vet' | null; why: string; left: number } {
  const Y = g.Y,
    ph = s.phase,
    fa = ph === 'fa',
    fd = fa ? g.faDayOf(s) : 0;
  if (p.barred && g.tidOf(s.rosters, p.id) === p.barred.tid)
    return { ok: false, kind: null, why: p.barred.ruled ? BARRED : 'The league is looking into his contract.', left: 0 };
  const offWin = (fa && fd >= 6) || ph === 'preseason' || (ph === 'regular' && s.day === 0);
  const left = fa ? p.exp - Y : p.exp - Y + 1; // seasons left on the deal, counting the current one
  const july = (y: number) => 'July 6, ' + y;
  if (p.ext)
    return {
      ok: false,
      kind: null,
      why: 'Already extended through ' + (p.exp + p.ext.yrs - 1) + '–' + String(p.exp + p.ext.yrs).slice(2) + '.',
      left,
    };
  if (['twoWay', 'ex10', 'tenDay', 'hardship'].includes(p.ctype))
    return {
      ok: false,
      kind: null,
      why:
        'Two-way, Exhibit 10, 10-day and hardship deals can’t be extended' +
        (p.ctype === 'twoWay' ? ' (convert him to a standard contract first).' : '.'),
      left,
    };
  if (left < 1) return { ok: false, kind: null, why: 'His contract has run out.', left };
  if (easyK(g))
    return left === 1
      ? { ok: true, kind: p.rookieScale ? 'rookie' : 'vet', why: 'One season left on his deal: he can extend now.', left }
      : {
          ok: false,
          kind: null,
          why: 'He can extend once one season is left on his deal (' + (p.exp - 1) + '–' + String(p.exp).slice(2) + ').',
          left,
        };
  if (fa && fd < 6)
    return { ok: false, kind: null, why: 'Extensions can’t be signed during the July moratorium: from ' + july(Y) + '.', left };
  if (p.rookieScale) {
    if (left === 1 && offWin)
      return { ok: true, kind: 'rookie', why: 'Rookie-scale extension window: until the day before the regular season.', left };
    if (left === 1)
      return {
        ok: false,
        kind: 'rookie',
        why: 'His rookie-scale extension window closed on opening night. He can be a restricted free agent next summer (extend his qualifying offer).',
        left,
      };
    const y = p.exp - 1;
    return {
      ok: false,
      kind: 'rookie',
      why: 'Rookie-scale extension window: the summer before his final rookie year, ' + july(y) + ' until opening night.',
      left,
    };
  }
  // Two-year anniversary of the signing (three for a five-year deal).
  const sg = p.signed,
    len = sg?.season != null ? p.exp - sg.season + 1 : 0,
    need = len >= 5 ? 3 : 2;
  const now = fa || ph === 'draft' ? Y + (fa ? 0 : -0.1) : Y - 1 + 0.5,
    at = sg?.season != null ? sg.season - 1 + (sg.phase === 'regular' ? 0.5 : 0) : -Infinity;
  const anniv = sg?.season != null ? now - at >= need - 0.01 : (p.yrsWith || 0) >= 2;
  if (!anniv) {
    const y = sg?.season != null ? Math.ceil(at + need) : Math.ceil(now) + (2 - (p.yrsWith || 0));
    return {
      ok: false,
      kind: 'vet',
      why:
        'Veteran extensions need ' +
        need +
        ' years since he signed' +
        (need === 3 ? ' (it’s a five-year deal)' : '') +
        (y >= p.exp
          ? ', so he can’t be extended before his deal runs out: re-sign him in free agency instead (you’ll hold his Bird rights).'
          : ': eligible from summer ' + y + '.'),
      left,
    };
  }
  if (left === 1) return { ok: true, kind: 'vet', why: 'Final season of his deal: he can extend any time until June 30.', left };
  if (offWin) return { ok: true, kind: 'vet', why: 'Off-season extension window (July 6 to the day before the regular season).', left };
  return {
    ok: false,
    kind: 'vet',
    why:
      'With ' +
      left +
      ' seasons left he can only extend in the off-season window (July 6 to opening night), or any time once he’s in the final year of his deal.',
    left,
  };
}
