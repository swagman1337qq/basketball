// Real players: a new league with the NBA's opening-night rosters of 2026-27 (start screen → Players → Real players), from
// data/nba-2026-27.json (names, teams, contracts and last season's stats; docs/REAL_ROSTER_FORMAT.md). Game.makeDB seats
// these players instead of making rosters. Coaches, general managers and owners come with them (realStaff.ts), and so does the
// 2027 draft class (realDraft.ts); later classes and the teams (data/realTeams.ts) are the game's own. Each real player carries
// p.rl: he gets a photo when available (engine/PlainPortrait.tsx), no invented hometown, college, relatives or past seasons, and
// a personality only as far as facts go (realPersonality.ts).
import type { Game } from './Game';
import { fmtMoney as money } from './capModel';
import { apronSalary, capRules, freshExceptions, nums } from './cba';
import { initCeil, keepRoom, refreshPot, setTruePot, unsqueezeTop } from './potential';
import { addNotice } from './preFA';
import { hgtFromInches, ovrExact, syncOvr, teamRating } from './ratings';
import { giveDefense } from './defense';
import { FLASHY, foulWeight, passPull, turnoverWeight, usageRaw } from './sim';
import {
  anchorCardStyle,
  cardDom,
  effTend,
  ensureTen,
  HABIT_K as TOV_K,
  initTendencies,
  round100,
  tenScore,
  usageScoreFor,
} from './tendencies';
import { SEAT } from '../data/realTeams';
import { syncHonors, type RealHonors } from './honors';
import type { RealStaff } from './realStaff';
import type { RealProspect } from './realDraft';
import { givePersonality, learnPersonalities, type RealPersonalities } from './realPersonality';

type RealOption = { kind: 'player' | 'team'; season: number }; // the season (the year it ends) the option is for
// Dollars, one amount per season from 2026-27 on. Bonuses are apart from his pay: likely ones count on the cap, unlikely
// ones only against the aprons, and neither counts in a trade's salary matching unless it's likely.
export interface RealContract {
  type: 'standard' | 'rookie' | 'min' | 'twoWay'; // min: signed with the minimum exception, for one or two seasons
  sal: number[];
  opt?: RealOption; // rookies: the next one
  likely?: number[];
  unlikely?: number[];
  ext?: { sal: number[]; opt?: RealOption; max?: number }; // an extension already signed; max: his share of that season's cap
  kick?: number; // trade kicker, a share of his pay
  ntc?: boolean; // can refuse a trade
}
// A team's cap sheet on opening night (dollars).
export interface RealCaps {
  team: string;
  hard?: 'AP1' | 'AP2'; // hard-capped this season
  used?: { cap?: 1; room?: number; ntmle?: number; tpmle?: number; bae?: number }; // cap room and exceptions it used this summer
  baeLast?: number; // the season it last used the bi-annual exception
  dead?: [name: string, ...pay: number[]][]; // players waived: what still counts, per season from 2026-27
  tpe?: [from: string, amt: number, made: string][]; // trade exceptions and the day each was made
}
export interface RealPlayer {
  team: string | null; // the NBA team's code; null: a free agent, or playing overseas
  first: string;
  last: string;
  pos: string;
  age: number;
  hgt: [number, number];
  wt: number | null;
  country: string;
  num: number | null;
  draft: { year: number; pick: number | null } | null; // pick null: undrafted; draft null: unknown
  yos: number | null;
  since: number | null; // the year he joined his team
  with?: number; // the first season of his current stretch with his team (2010: 2009-10)
  contract: RealContract | null;
  abroad?: 1; // no NBA team, but under contract overseas
  past?: (number | string)[][]; // his NBA seasons so far: one row per season and team, playoffs apart (PAST_FIELDS)
  wing: number; // wingspan in inches
  // His real playing style (last season's, older ones for few minutes; none: his skills decide): his pull on the ball (20 is typical, on
  // one scale for all teams: tendencies.ts usageScoreFor), his shots by zone
  // (restricted area, paint, mid-range, corner and other threes, %), free throws per shot, dunks per rim shot, catch-and-shoot jumpers (%),
  // and his pull on the passing (1: as often as the average player on the floor he, and not a teammate, sets up a basket).
  style?: [number, number, number, number, number, number, number, number, number, number?];
  photo?: string; // alternative photo's file name in public/faces (credits: data/photoCredits.json)
  r: number[]; // his ratings, in the order of REAL_RATINGS; the height rating follows from his height
}
export interface RealRoster {
  staff?: RealStaff; // coaches, general managers and owners (realStaff.ts)
  prospects?: RealProspect[]; // the 2027 draft class (realDraft.ts)
  label: string;
  champ?: string; // the code of the team that won the last title: it hosts on opening night (schedule.ts)
  players: RealPlayer[];
  caps?: RealCaps[];
  openingInjuries?: Record<string, [condition: string, daysRemaining: number]>;
  honors?: RealHonors; // what each player had won before the season (honors.ts)
  personalities?: RealPersonalities; // what drives him, his traits and work ethic, with the facts behind them (realPersonality.ts)
}

// Every player's ratings come from play-by-play, box scores (this season's first weeks included), age and injuries, never from
// anyone's ranking or projection, on the scale of a league the game makes itself (2026-12-24: docs/REAL_ROSTER_FORMAT.md, Ratings).
// The last two, Perimeter and Interior Defense, may be left out: the game then works them out (defense.ts).
export const REAL_RATINGS = 'stre spd acc jmp endu ins dnk lay ft fg tp oiq diq blk stl drb pss reb box feel pdef idef'.split(' ');
const GRP: Record<string, string> = { PG: 'G', SG: 'G', G: 'G', GF: 'W', SF: 'W', F: 'W', PF: 'B', FC: 'B', C: 'B' };
// A row of his career: season (the year it ended), team code, playoffs (0/1), position, then these totals. The last ten, his
// made and attempted shots by zone (restricted area, paint, mid-range, corner and other threes), are there for regular seasons.
export const PAST_FIELDS = 'gp gs min fgm fga tpm tpa ftm fta orb drb ast tov stl blk pf pts perM rm ra km ka mm ma cm ca bm ba'.split(' ');
const pastRow = (a: (number | string)[], tidOf: Record<string, number>) => {
  const row: any = { season: a[0], tid: tidOf[a[1]], po: !!a[2] };
  PAST_FIELDS.forEach((k, i) => a[i + 4] != null && (row[k] = a[i + 4]));
  row.posMin = { [a[3]]: row.min }; // the position he was listed at that year
  return row;
};
const realRatings = (h: RealPlayer) => {
  const r: Record<string, number> = { hgt: cl(hgtFromInches(h.hgt[0] * 12 + h.hgt[1]), 4, 99) };
  REAL_RATINGS.forEach((k, i) => k !== 'feel' && h.r[i] != null && (r[k] = h.r[i]));
  return { r, feel: h.r[REAL_RATINGS.indexOf('feel')] };
};
// The motive of a real player whose own isn't on record: nothing counts double for him (Game.moodOf), and none is made up.
export const BALANCED = 'A bit of everything';
const cl = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

// The rosters ship with the game (data/nba-2026-27.json) as a file of their own, fetched only when a new league wants them.
export const loadRealRoster = (): Promise<RealRoster> =>
  import('../data/openingRoster2026').then(m => {
    learnPersonalities(m.default);
    return m.default;
  });

// Apply once, after challenge starts have moved players and the schedule and managed teams are known.
// Use the normal injury calendar without reapplying attribute losses to the opening ratings.
export function applyOpeningInjuries(g: Game, injuries: NonNullable<RealRoster['openingInjuries']>) {
  const s = g.state,
    day = g.calNow(s);
  for (const p of Object.values(g.db.P) as any[]) {
    if (!p.rl || !Object.hasOwn(injuries, p.name)) continue;
    const [name, days] = injuries[p.name],
      tid = g.tidOf(s.rosters, p.id),
      until = day + days,
      games = tid < 0 ? g.injGamesTo(s, until) : g.injGamesOnCalendar(s, tid, until);
    p.inj = { name, games, until, h: 0 };
    p.injHist = [{ name, games, days, day, season: g.seasonLbl(), tm: s.teams[tid]?.abbr, opening: true }];
    if (tid >= 0 && g.isUser(s, tid)) g.injAway(s.rosters, tid, p);
  }
}

// A league already under way takes the photos the game has now: the file names change when a photo is replaced.
export function syncPhotos(db: any, R: RealRoster): boolean {
  const at = new Map(R.players.map(h => [h.first + ' ' + h.last, h.photo]));
  let changed = false;
  for (const p of Object.values(db.P) as any[]) {
    if (!p.rl || !at.has(p.name) || p.photo === at.get(p.name)) continue;
    if (at.get(p.name)) p.photo = at.get(p.name);
    else delete p.photo;
    changed = true;
  }
  return changed;
}

// A real player's own position is the file's. In a league from before 2026-12-25 one you had moved by hand doesn't say where
// from (`p.home`, ratings.ts homePos), so his new position still costs him nothing: fill it in. Returns true if any did.
export function syncPositions(db: any, R: RealRoster): boolean {
  const own = new Map([...R.players, ...(R.prospects || [])].map(h => [h.first + ' ' + h.last, h.pos]));
  let changed = false;
  for (const p of Object.values(db.P) as any[]) {
    const pos = p.rl && p.r && !p.home && own.get(p.name);
    if (!pos || pos === p.pos) continue;
    keepRoom(p, () => (p.home = pos));
    changed = true;
  }
  return changed;
}

// Room to grow, by age: most for the youngest and the high picks, less for a player who is already a star.
const GROW: Record<number, number> = { 18: 18, 19: 17, 20: 15, 21: 12, 22: 9, 23: 6.5, 24: 4.5, 25: 3, 26: 1.5 };
export function realCeiling(h: RealPlayer, ovr: number) {
  const k = h.draft?.pick ?? 61,
    f = k <= 5 ? 1.15 : k <= 14 ? 1 : k <= 30 ? 0.85 : 0.6;
  return ovr + Math.max(0.5, (GROW[h.age] || 0) * f * cl(1 - (ovr - 50) / 45, 0.4, 1.1));
}
// His playing style from his real shots (usage, where they come from, free throws, dunks, catch-and-shoot): kept the way a
// player card's own style is (tendencies.ts anchorCardStyle), so it changes with his game and his role as he ages.
function realStyle(p: any, st: NonNullable<RealPlayer['style']>, roles: string[]) {
  const [usg, ra, paint, mid, c3, atb, ftr, dunk, cns] = st,
    made = Math.max(1, 100 - p.ten.cns), // his jumpers off the dribble keep the mix his skills point to
    k = (100 - cns) / made;
  Object.assign(p.ten, round100({ ra, paint, mid, c3, atb }));
  Object.assign(p.ten, round100({ cns, pullup: p.ten.pullup * k, step: p.ten.step * k, fade: p.ten.fade * k }));
  Object.assign(p.ten, { ftr: +tenScore('ftr', ftr).toFixed(1), dunk });
  p.ten.usage = usageScoreFor(p, roles, usg);
  p.ten.dom = cardDom(p.ten.dom, p.ten.usage);
  anchorCardStyle(p, p.ten);
}

// His pull on the ball in a league already under way (2026-12-27). `style[0]` used to be tuned team by team, so 20 meant something
// else on every team and a star on a deep one didn't get his real part (Stephen Curry took 14 shots a game, 19 in real life). Now
// all 30 teams are on one scale. Once per league, before syncHabits: the style he started with moves to the new pull, his own of today
// by as much, and whatever changed since opening night stays. Returns true if anything changed.
export function syncPulls(g: Game, R: RealRoster): boolean {
  const db: any = g.db,
    of = new Map((Object.values(db.P) as any[]).filter(p => p.rl && p.r).map(p => [p.name, p])),
    lim = (v: number) => +cl(v, 2, 98).toFixed(1);
  if (db.pullV) return false;
  db.pullV = 1;
  let changed = false;
  for (const h of R.players) {
    const p = of.get(h.first + ' ' + h.last),
      base = p?.tenBase?.ten;
    if (!h.style || !base || p.tenLock) continue;
    const { r } = realRatings(h),
      natural = p.tenBase.natural?.dom ?? base.dom,
      then = { ...p, r, ten: { ...base, dom: natural }, tenBase: undefined },
      usage = usageScoreFor(then, g.rolesOf(then), h.style[0]),
      dom = cardDom(natural, usage);
    if (Math.abs(usage - base.usage) < 0.5) continue;
    p.ten.usage = lim(p.ten.usage + usage - base.usage);
    p.ten.dom = lim(p.ten.dom + dom - base.dom);
    if (p.ten.turnovers === base.turnovers && p.ten.fouls === base.fouls)
      [p.ten, base].forEach(t => Object.assign(t, { fouls: 50, turnovers: 50 })); // more of the ball, more turnovers: syncHabits works them out again
    Object.assign(base, { usage, dom });
    changed = true;
  }
  return changed;
}

// A flashy passer throws a lot more away and sets up a few more baskets in games (sim.ts FLASHY). When that's in his real numbers
// already, his turnover habit and his share of the passes are that much smaller.
export const flashyTurnovers = (score: number) => +Math.max(2, score - TOV_K * Math.log(FLASHY.tov)).toFixed(1);
export const flashyShare = (share: number) => +(share / FLASHY.pass).toFixed(3);
// The two habits his shots don't show: how often he fouls and turns the ball over, beyond what his position, age, ratings and
// part in the offense say (tendencies.ts, 50 = as they say). From his real seasons, the latest counting most; with few minutes
// played he stays closer to 50. Read from the file and the style he started with, so a league under way gets the same.
const HABIT_SEASONS: Record<number, number> = { 2026: 1, 2025: 0.6, 2024: 0.3 },
  HABIT_MIN = 300,
  HABIT_USE = 2,
  HABIT_K = 42; // 35 points are e times as often (tendencies.ts effTend); a bit more, because who guards whom evens it out
export function syncHabits(db: any, R: RealRoster): boolean {
  const of = new Map((Object.values(db.P) as any[]).filter(p => p.rl).map(p => [p.name, p])),
    at = (k: string) => PAST_FIELDS.indexOf(k) + 4,
    [MIN, PF, TOV] = ['min', 'pf', 'tov'].map(at),
    men: { p: any; min: number; pf: number; tov: number; pf0: number; use: number; tov0: (use: number) => number }[] = [];
  for (const h of R.players) {
    const p = of.get(h.first + ' ' + h.last);
    if (!p?.tenBase?.ten || !h.past) continue;
    let min = 0,
      pf = 0,
      tov = 0;
    for (const a of h.past) {
      const w = a[2] ? 0 : HABIT_SEASONS[a[0] as number] || 0;
      min += w * +(a[MIN] ?? 0);
      pf += w * +(a[PF] ?? 0);
      tov += w * +(a[TOV] ?? 0);
    }
    if (min < 100) continue;
    const r = realRatings(h).r,
      tend = effTend({ ...p, r, tenBase: undefined, ten: { ...p.tenBase.ten, fouls: 50, turnovers: 50 } })!,
      use = usageRaw({ ovr: p.ovr, r, tend });
    men.push({
      p,
      min,
      pf,
      tov,
      pf0: min * foulWeight({ r, grp: GRP[h.pos], age: h.age }),
      use,
      tov0: u => min * turnoverWeight({ r, tend }, u),
    });
  }
  const sum = (f: (m: (typeof men)[number]) => number) => men.reduce((a, m) => a + f(m), 0),
    most = (HABIT_USE * sum(m => m.min * m.use)) / sum(m => m.min), // no one uses more than about a third of his team's trips (sim.ts USG_CAP)
    tov0 = (m: (typeof men)[number]) => m.tov0(Math.min(m.use, most)),
    kF = sum(m => m.pf0) / sum(m => m.pf),
    kT = sum(tov0) / sum(m => m.tov);
  let changed = false;
  for (const m of men) {
    if (m.p.tenLock || (m.p.ten.fouls ?? 50) !== 50 || (m.p.ten.turnovers ?? 50) !== 50) continue;
    const habit = (real: number, usual: number, k: number) =>
        +cl(50 + (HABIT_K * Math.log((Math.max(1, real) * k) / usual) * m.min) / (m.min + HABIT_MIN), 5, 95).toFixed(1),
      flashy = m.p.tenBase.has?.includes('flashy'), // his showy passes are in his real turnovers already (realPersonality.ts)
      real = habit(m.tov, tov0(m), kT),
      own = { fouls: habit(m.pf, m.pf0, kF), turnovers: flashy ? flashyTurnovers(real) : real };
    if (own.fouls === 50 && own.turnovers === 50) continue;
    Object.assign(m.p.ten, own);
    Object.assign(m.p.tenBase.ten, own);
    changed = true;
  }
  return changed;
}

// A new passing rating without a new overall: his other skills give or take a point here and there.
const GIVE = ['oiq', 'lay', 'fg', 'diq', 'ins', 'tp', 'reb', 'stl', 'drb', 'ft', 'box', 'stre'];
export function setPassing(p: any, to: number) {
  const was = ovrExact(p),
    moved: Record<string, number> = {};
  p.r.pss = to;
  for (let most = 1; most <= 3; most++)
    for (;;) {
      const off = was - ovrExact(p),
        d = Math.sign(off),
        near = GIVE.filter(k => Math.abs((moved[k] || 0) + d) <= most && p.r[k] + d >= 5 && p.r[k] + d <= 97)
          .map(k => ({ k, off: Math.abs(was - ovrExact({ ...p, r: { ...p.r, [k]: p.r[k] + d } })) }))
          .sort((a, b) => a.off - b.off)[0];
      if (!near || near.off >= Math.abs(off) - 1e-9) break;
      p.r[near.k] += d;
      moved[near.k] = (moved[near.k] || 0) + d;
    }
}

// How much of the passing a real player does (2026-12-26). His ratings say one thing about how many of his teammates' baskets
// he sets up and his real games another (the tenth number of `style`: four seasons of play-by-play and this season's games,
// who else was on the floor included). The difference stays with him (tenBase.pass, Tend.own in the games), so he gets
// about his real assists on any team, more next to weak passers and fewer next to good ones, and it moves with his passing as
// he develops. Before, his passing rating alone was fitted to his assists on his own team, and teammates pushed each other up:
// Paolo Banchero's reached 70 and he averaged 8 assists on a team without Orlando's other passers.
// A league under way gets this once (before syncHabits), with the new passing ratings, each on top of what has changed since its
// opening night. One in its third season or later no longer knows those and stays as it was (db.passV -1). `opening`: a new
// league, whose players have the file's ratings. Returns true if anything changed.
export function syncPassing(g: Game, R: RealRoster, opening = false): boolean {
  const db: any = g.db,
    of = new Map((Object.values(db.P) as any[]).filter(p => p.rl && p.r).map(p => [p.name, p])),
    first = db.firstSeason ?? 2027,
    began = (p: any) => p.rh?.[first]?.o?.r?.pss as number | undefined,
    MIN = PAST_FIELDS.indexOf('min') + 4,
    men: { p: any; w: number; pull: number; says: number }[] = [];
  if (!opening && db.passV) return false;
  db.passV = opening || [...of.values()].some(p => began(p) != null) ? 1 : -1;
  if (db.passV < 0) return false;
  for (const h of R.players) {
    const p = of.get(h.first + ' ' + h.last);
    if (!p) continue;
    const { r, feel } = realRatings(h),
      then = began(p);
    if (!opening && then != null && Math.round(then) !== r.pss) {
      const was = { ...p.r };
      setPassing(p, cl(p.r.pss + r.pss - Math.round(then), 5, 97));
      syncOvr(p);
      [p.ceil, ...Object.values(p.rh as Record<string, any>).flatMap(y => [y.o?.r, y.e?.r])].forEach(
        x => x && Object.keys(was).forEach(k => p.r[k] !== was[k] && x[k] != null && (x[k] = +(x[k] + p.r[k] - was[k]).toFixed(2))),
      ); // the same room to grow, and the same ▲▼
      const base = p.tenBase?.ten;
      if (base && !p.tenLock && p.ten?.turnovers === base.turnovers && p.ten.fouls === base.fouls)
        [p.ten, base].forEach(t => Object.assign(t, { fouls: 50, turnovers: 50 })); // syncHabits works them out again: a passer turns it over more
    }
    if (!h.style?.[9] || !p.tenBase?.ten) continue;
    men.push({
      p,
      w: 100 + (h.past || []).reduce((a, x) => a + (x[2] ? 0 : (HABIT_SEASONS[x[0] as number] || 0) * +(x[MIN] ?? 0)), 0),
      pull: Math.log(h.style[9]),
      says: Math.log(
        passPull({ r, feel, roles: g.rolesOf({ ...p, r }), tend: effTend({ ...p, r, tenBase: undefined, ten: p.tenBase.ten }) }),
      ),
    });
  }
  const W = men.reduce((a, m) => a + m.w, 0),
    mid = men.reduce((a, m) => a + m.w * (m.says - m.pull), 0) / (W || 1);
  for (const m of men) {
    const share = +cl(Math.exp(m.pull - m.says + mid), 0.3, 3).toFixed(3);
    m.p.tenBase.pass = m.p.tenBase.has?.includes('flashy') ? flashyShare(share) : share;
  }
  if (!opening) g.refreshNorms(g.state); // the league's typical passer moved with them
  return true;
}

// Perimeter and Interior Defense, and Defensive IQ without the work those two do now (2026-12-28), as made by hand for every real
// player. A league under way gets them once, on top of what each has gained or lost since its opening night: his Defensive IQ
// says how much, and his potential, his room to grow and his ▲▼ move along, so only the correction itself shows in his overall.
// Whoever was changed in God Mode (a card, or a Defensive IQ further from the opening night's than a player can get by himself)
// keeps what he has and the two numbers the game worked out for him (defense.ts fillDefense). So does everybody in a league past
// its second season: it no longer knows what they started with. A mail lists your players whose overall moved.
export function syncDefense(g: Game, R: RealRoster): boolean {
  const db: any = g.db,
    first = db.firstSeason ?? 2027;
  if (db.defV) return false;
  db.defV = 1;
  if (g.Y > first + 1) return false;
  const byName = (list: { first: string; last: string; r: number[] }[] = []) =>
      new Map(list.map(h => [h.first + ' ' + h.last, Object.fromEntries(REAL_RATINGS.map((k, i) => [k, h.r[i]]))])),
    file = byName(R.players),
    draft = byName(R.prospects),
    SK = REAL_RATINGS.filter(k => k !== 'feel' && k !== 'pdef' && k !== 'idef' && k !== 'diq'),
    far = g.Y > first ? 12 : 5,
    now = (p: any, k: string) => p.r[k] + (p.rx?.[k] || 0),
    mine: string[] = [],
    s = g.state;
  let changed = false;
  for (const p of Object.values(db.P) as any[]) {
    if (!p.rl || !p.r || p.retired || p.gone || p.cardName || p.cardPreset) continue;
    const f = file.get(p.name) ?? draft.get(p.name);
    if (f?.pdef == null || f.idef == null) continue;
    let was: number; // his Defensive IQ in the beginning
    if (file.has(p.name)) {
      const o = p.rh?.[first]?.o?.r?.diq;
      if (o == null || Math.abs(now(p, 'diq') - o) > far) continue;
      was = o;
    } else {
      // A prospect came in at his class's level: all his skills moved from the file's by about as much.
      const moved = SK.reduce((a, k) => a + now(p, k) - f[k], 0) / SK.length;
      if (Math.abs(now(p, 'diq') - f.diq - moved) > far) continue;
      was = now(p, 'diq');
      f.pdef += moved;
      f.idef += moved;
      f.diq = was;
    }
    const to: Record<string, number> = {},
      by: Record<string, number> = {},
      o0 = ovrExact(p),
      v0 = p.ovr;
    for (const k of ['pdef', 'idef', 'diq']) {
      to[k] = cl(f[k] + now(p, 'diq') - was, 4, 97);
      by[k] = to[k] - now(p, k);
    }
    const iq = by.diq;
    keepRoom(p, () => {
      p.rx = { ...p.rx };
      for (const k in to) {
        p.r[k] = Math.round(to[k]);
        p.rx[k] = +(to[k] - p.r[k]).toFixed(4);
        if (p.ceil?.[k] != null) p.ceil[k] = +cl(p.ceil[k] + by[k], to[k], 97.5).toFixed(1);
      }
    });
    const d = ovrExact(p) - o0;
    for (const y of Object.values(p.rh || {}) as any[])
      for (const x of [y.o, y.e]) {
        if (x?.r?.diq == null) continue;
        const then = x.r.diq - was;
        Object.assign(x.r, { diq: +(x.r.diq + iq).toFixed(2), pdef: +(f.pdef + then).toFixed(2), idef: +(f.idef + then).toFixed(2) });
        x.ovr = +(x.ovr + d).toFixed(2);
        x.ovrI = Math.round(x.ovr);
        for (const k of ['pot', 'tp', 'sv']) if (x[k] != null) x[k] += p.ovr - v0;
      }
    changed = true;
    if (p.ovr !== v0 && g.isUser(s, g.tidOf(s.rosters, p.id))) mine.push(p.name + ' ' + p.ovr + ' (was ' + v0 + ')');
  }
  if (!changed) return false;
  g.refreshNorms(s);
  g.setState((st: any) => ({
    notices: addNotice(st, {
      tone: 'info',
      title: 'Two new ratings: Perimeter Defense and Interior Defense',
      lines: [
        'Perimeter Defense is guarding the man with the ball, Interior Defense is guarding the basket and the post. Defensive IQ is now the help behind them, so some stoppers have less of it than before.',
        mine.length ? 'Overalls that changed on your team: ' + mine.join(', ') + '.' : 'No overall on your team changed.',
      ],
    }),
  }));
  return true;
}

// A made-up player becomes a real one: his name, size and number, and only what the file says about him. No hometown, college
// or ethnic background is made up, and his personality is neutral until facts say something else (realPersonality.ts).
export function takeIdentity(g: Game, p: any, h: Pick<RealPlayer, 'first' | 'last' | 'pos' | 'hgt' | 'wt' | 'num' | 'country' | 'wing'>) {
  const c = g.db.C[h.country] ? h.country : 'US';
  ['native', 'nativeFirst', 'nativeLast', 'familyFirst', 'nOrder', 'nSep', 'state', 'gem', 'mix', 'tribe2', 'nat', 'race'].forEach(
    k => delete p[k],
  );
  Object.assign(p, { rl: 1, first: h.first, last: h.last, name: h.first + ' ' + h.last, pos: h.pos, posLock: true });
  p.grp = GRP[h.pos]; // mkPlayer may have moved the player it made to another group (autoPos), which weighs his overall differently
  Object.assign(p, { rep: c, born: c, raised: c, her: c, heritage: '', city: '', elig: [{ c, why: 'citizen by birth' }] });
  p.from = { team: '', lg: '', country: c };
  p.pers = { mot: BALANCED, work: 50, mal: 50 };
  p.hgt = h.hgt[0] + '′' + h.hgt[1] + '″';
  p.wing = h.wing;
  if (h.wt) p.wt = h.wt;
  if (h.num != null) p.num = p.numFav = String(h.num);
}

// Make the file's players and put them on their clubs. Returns the unsigned ones and the ones playing overseas.
export function seatReal(g: Game, R: RealRoster, teams: any[], rosters: Record<number, number[]>): { fa: number[]; abroad: number[] } {
  const db: any = g.db,
    tidOf: Record<string, number> = {};
  Object.entries(SEAT).forEach(([nba, abbr]) => (tidOf[nba] = teams.findIndex(t => t.abbr === abbr)));
  if (Object.values(tidOf).some(t => t < 0) || teams.length !== 30) throw new Error('Real players need the teams of the 30 NBA cities.');
  const fa: number[] = [],
    abroad: number[] = [];
  teams.forEach(t => {
    rosters[t.tid] = [];
    t.str = 50;
  });
  const level = (h: RealPlayer) => {
    const { r, feel } = realRatings(h);
    return ovrExact({ grp: GRP[h.pos], hgt: h.hgt[0] + '′' + h.hgt[1] + '″', wing: h.wing, r, intg: { feel } });
  };
  const ranked = R.players.map(h => ({ h, v: level(h) })).sort((a, b) => b.v - a.v);
  // A team over the 15-man limit lets go of its least valuable player.
  const std: Record<string, number> = {},
    cut = new Set<RealPlayer>();
  ranked.forEach(({ h }) => {
    if (h.team && h.contract?.type !== 'twoWay' && (std[h.team] = (std[h.team] || 0) + 1) > 15) cut.add(h);
  });
  ranked.forEach(({ h, v }) => {
    const c = db.C[h.country] ? h.country : 'US',
      p: any = g.mkPlayer(unsqueezeTop(v), h.age, { [c]: 1 }, 0, GRP[h.pos]),
      tid = h.team && !cut.has(h) ? tidOf[h.team] : null;
    takeIdentity(g, p, h);
    const { r, feel } = realRatings(h);
    p.r = r;
    p.intg = { feel, poise: Math.round(cl(44 + 1.6 * (h.yos ?? 0), 44, 66)) }; // composure: only what experience gives him
    if (r.pdef == null || r.idef == null) giveDefense(p);
    delete p.rx;
    p.stats = (h.past || []).map(a => pastRow(a, tidOf));
    if (h.photo) p.photo = h.photo;
    syncOvr(p);
    delete p.ceil;
    initCeil(p, p.ovr);
    setTruePot(p, realCeiling(h, p.ovr), false);
    p.perr = 0;
    refreshPot(p);
    delete p.ten;
    delete p.tenQ;
    initTendencies(p);
    ensureTen(p);
    if (h.style) realStyle(p, h.style, g.rolesOf(p));
    const pick = h.draft?.pick;
    p.draft = h.draft?.year ?? 2026 - (h.yos ?? Math.max(0, h.age - 22));
    p.dr = pick ? { rd: pick <= 30 ? 1 : 2, pick: ((pick - 1) % 30) + 1 } : null;
    p.yos0 = h.yos ?? Math.max(0, 2026 - p.draft);
    p.rookie = tid != null && h.contract?.type === 'rookie';
    const first = h.with ?? (h.since ? h.since + 1 : 2027);
    p.yrsWith = tid != null ? Math.max(0, 2027 - first) : 0;
    if (tid != null) p.arrived = { tid, season: first }; // years with the team count from here (txlog.ts yearsWithTeam)
    p.exp = 2027;
    p.rc = tid != null ? h.contract : null; // read by realContracts, then dropped
    (tid != null ? rosters[tid] : h.abroad ? abroad : fa).push(p.id);
  });
  syncHonors(db, R);
  syncPassing(g, R, true);
  syncHabits(db, R);
  (Object.values(db.P) as any[]).forEach(p => p.rl && givePersonality(p, R.personalities?.[p.name])); // on top of the way he really plays
  db.pullV = db.defV = db.persV = 1;
  teams.forEach(t => rosters[t.tid].sort((a, b) => db.P[b].ovr - db.P[a].ovr));
  const avg = teams.reduce((a, t) => a + teamRating(db.P, rosters[t.tid]), 0) / teams.length;
  teams.forEach(t => (t.str = 50 + (teamRating(db.P, rosters[t.tid]) - avg)));
  return { fa, abroad };
}

// Pay as the game keeps it: the first season's, one yearly raise, and the exact amounts when the steps aren't even (p.pay).
function payPlan(sal: number[], first: number) {
  const m = sal.map(x => +(x / 1e6).toFixed(2)),
    n = m.length,
    raise = n > 1 ? +((m[n - 1] / m[0] - 1) / (n - 1)).toFixed(4) : 0,
    even = m.every((x, i) => Math.abs(x - m[0] * (1 + raise * i)) <= 0.015);
  return { amt: m[0], raise, pay: even ? undefined : Object.fromEntries(m.slice(1).map((x, i) => [first + 1 + i, x])) };
}

// His contract as the file has it: this deal, then the extension he has signed, if any. (In a file without extensions of
// their own, a deal whose pay jumps is this contract plus one.)
function realDeal(g: Game, p: any, tid: number, c: NonNullable<RealPlayer['contract']>) {
  const N = nums(g);
  if (c.type === 'twoWay') {
    Object.assign(p, { ctype: 'twoWay', amt: N.TWO_WAY, capOverride: 0, twoWay: { tid, games: 0 }, raise: 0, exp: 2027 });
    return;
  }
  let now = c.sal,
    ext = c.ext;
  if (!ext) {
    let n = now.length;
    if (c.type === 'rookie') n = cl(p.draft + 4 - 2026, 1, n);
    else {
      const j = now.findIndex((x, i) => i > 0 && x > 8e6 && x / now[i - 1] > 1.12 && !c.opt);
      if (j > 0) n = j;
    }
    if (n < now.length) ext = { sal: now.slice(n, n + 5) };
    now = now.slice(0, n);
  }
  const d = payPlan(now, 2027);
  Object.assign(p, { amt: d.amt, raiseBase: d.amt, raise: d.raise, exp: 2026 + now.length });
  if (d.pay) p.pay = d.pay;
  p.opt = c.opt && c.opt.season <= p.exp ? { ...c.opt } : undefined;
  if (ext) {
    const e = payPlan(ext.sal, p.exp + 1);
    p.ext = { amt: e.amt, yrs: ext.sal.length, raise: ext.max ? 0.08 : e.raise, start: p.exp + 1, ovr: p.ovr };
    if (ext.max)
      p.ext.maxPct = ext.max; // a max deal follows the cap of the season it starts in
    else if (e.pay) p.ext.pay = e.pay;
    if (ext.opt) p.ext.opt = { ...ext.opt };
  }
  const by = (a: number[]) => Object.fromEntries(a.map((x, i) => [2027 + i, +(x / 1e6).toFixed(2)]).filter(x => x[1]));
  p.inc = (['likely', 'unlikely'] as const)
    .filter(q => c[q]?.some(Boolean))
    .map(q => {
      const m = by(c[q]!);
      return {
        k: 'real',
        label: q === 'likely' ? 'Likely bonuses' : 'Unlikely bonuses',
        target: 0,
        amt: m[2027] || 0,
        likely: q === 'likely',
        by: m,
      };
    });
  p.kicker = c.kick || 0;
  p.ntc = !!c.ntc;
  if (c.type === 'rookie') {
    p.ctype = 'rookie';
    p.rookieScale = { pick: p.dr?.pick ?? 30, tid };
  } else if (c.type === 'min') {
    // A one-year minimum for a veteran: the league pays what's above the two-year minimum, which is what the cap counts.
    p.ctype = 'min';
    if (now.length === 1 && p.yos0 > 2 && Math.abs(d.amt - N.min(2)) < 0.02) {
      p.capOverride = d.amt;
      p.amt = p.raiseBase = N.min(p.yos0);
    }
  } else p.ctype = p.amt >= N.max(p.yos0) - 0.35 ? 'max' : 'standard';
  if (p.yrsWith >= p.yos0) p.draftTid = tid;
  p.contractMeta = {
    season: 2027,
    service: p.yos0,
    cap: N.CAP,
    max: N.max(p.yos0),
    maxAtSigning: p.ctype === 'max',
    source: 'initial',
  };
}
export function realContracts(g: Game, rosters: Record<number, number[]>) {
  Object.keys(rosters).forEach(k =>
    rosters[+k].forEach(id => {
      const p = g.db.P[id],
        c = p.rc as RealPlayer['contract'];
      if (!c) return;
      delete p.rc;
      realDeal(g, p, +k, c);
    }),
  );
}
// The contracts were checked again on December 24, 2026: bonuses a player is unlikely to earn are no longer in his salary
// (Aaron Gordon counts $31.98M, not $33.66M), and pay, options and extensions are exact. A league of real players started
// before that gets them when it's opened (2026-12-26), for everyone still on the contract he came with, told by the missing
// `kicker`. Once the league is past its first season, or that season's options are settled, only the pay changes. Such a
// league also began on the classic cap, before the NBA's own rules became the default with real players: in its first
// season it moves to those (Settings can take it back). A mail says so.
export function syncContracts(g: Game, R: RealRoster): boolean {
  const s = g.state,
    file = new Map(R.players.map(h => [h.first + ' ' + h.last, h.contract])),
    first = g.Y === 2027,
    whole = first && ['preseason', 'regular', 'playin', 'playoffs'].includes(s.phase),
    i = g.Y - 2027,
    mine: string[] = [];
  let changed = false;
  Object.keys(s.rosters).forEach(k =>
    s.rosters[+k].forEach((id: number) => {
      const p = g.db.P[id],
        c = p?.rl && file.get(p.name);
      if (!c || p.kicker !== undefined || p.contractMeta?.source !== 'initial' || p.ctype === 'twoWay' || c.type === 'twoWay') return;
      changed = true;
      const was = money(g.capHit(p));
      if (whole && !p.barred?.ruled) {
        const { ext, draftTid, rookieScale } = p;
        delete p.pay;
        delete p.ext;
        delete p.capOverride;
        realDeal(g, p, +k, c);
        if (p.tx?.some((t: any) => t.k === 'extend')) p.ext = ext; // one he signed in this league
        if (draftTid === undefined) delete p.draftTid;
        else p.draftTid = draftTid;
        if (rookieScale) p.rookieScale = rookieScale;
      } else {
        p.kicker = c.kick || 0;
        p.ntc = !!c.ntc;
        if (c.sal[i] && p.capOverride == null && c.type !== 'min' && p.exp <= 2026 + c.sal.length) {
          const d = payPlan(c.sal, 2027);
          Object.assign(p, { amt: +(c.sal[i] / 1e6).toFixed(2), raiseBase: d.amt, raise: d.raise });
          if (d.pay && p.exp > g.Y) p.pay = d.pay;
          else delete p.pay;
        }
      }
      const now = money(g.capHit(p));
      if (g.isUser(s, +k) && now !== was) mine.push(p.name + ' ' + now + ' (was ' + was + ')');
    }),
  );
  if (!changed || !first) return changed;
  const old = capRules(g) === 'classic'; // the easy modes stay as they are
  if (old) g.setState({ capRules: 'aprons' });
  g.setState((st: any) => ({
    notices: addNotice(st, {
      tone: 'info',
      title: old ? 'Real contracts and trade rules updated' : 'Real contracts updated',
      lines: [
        'The real players’ contracts in this league were checked again. Bonuses a player isn’t likely to earn no longer count in his salary: Aaron Gordon, for example, counts $31.98M, not $33.66M.',
        ...(mine.length ? ['On your team: ' + mine.join(', ') + '.'] : []),
        ...(old
          ? [
              'The league also plays by the NBA’s current salary rules now (the aprons), like every new league with real players. Players you combine in a trade can bring back up to ' +
                money(nums(g).TRADE_ADD) +
                ' more than they earn, if your team stays under the 1st apron. To go back to the old rules: Settings, Salary cap rules.',
            ]
          : []),
      ],
    }),
  }));
  return true;
}

const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
// Each team's cap sheet on opening night: dead money, trade exceptions, the exceptions it used in the summer and its hard cap.
export function realCaps(g: Game, caps: RealCaps[] | undefined) {
  const s = g.state;
  if (!caps) return;
  const m = (x: number) => +(x / 1e6).toFixed(2),
    byName = new Map((Object.values(g.db.P) as any[]).filter(p => p.rl).map(p => [p.name, p.id]));
  s.cap = { ...(s.cap || {}) };
  for (const c of caps) {
    const tid = s.teams.findIndex((t: any) => t.abbr === SEAT[c.team]);
    if (tid < 0) continue;
    const exc: any = { ...freshExceptions(g), used: Object.keys(c.used || {}) },
      cap: any = { ...(s.cap[tid] || {}), exc };
    (['room', 'ntmle', 'tpmle', 'bae'] as const).forEach(k => (exc[k] = Math.max(0, +(exc[k] - m(c.used?.[k] || 0)).toFixed(2))));
    if (c.used?.bae) cap.baeLast = 2027;
    else if (c.baeLast) cap.baeLast = c.baeLast;
    if (c.dead)
      cap.dead = c.dead.map(([name, ...pay]) => ({
        pid: byName.get(name) ?? null,
        name,
        amts: Object.fromEntries(pay.map((x, i) => [2027 + i, m(x)])),
        mode: 'waive',
        season: 2027,
      }));
    if (c.tpe)
      cap.tpe = c.tpe.map(([from, amt, made]) => {
        const [y, mo, d] = made.split('-').map(Number);
        return { amt: m(amt), from, created: MONTHS[mo - 1] + ' ' + d + ' ' + y, until: exceptionEnds(g, made) };
      });
    s.cap[tid] = cap;
    // A start that reshuffles the rosters can leave a team above the line it was capped at: no hard cap then.
    if (c.hard && apronSalary(g, s, tid) <= nums(g)[c.hard]) cap.hardCap = c.hard;
  }
}
// A trade exception lasts a year from the day it was made, on the game's own calendar (cba.ts stamp): this summer's end
// when free agency opens, older ones during the season.
function exceptionEnds(g: Game, made: string) {
  const [y, mo, d] = made.split('-').map(Number);
  if (y === 2026 && mo >= 7) return 2027300;
  const days = Math.round((new Date(mo >= 7 ? 2026 : 2027, mo - 1, d).getTime() - g.dateOf(0).getTime()) / 864e5);
  return 2027100 + cl(days, 1, 199);
}

// The worst-roster and hopeless starts move players between clubs: a two-way deal moves with him, and ends if he's now unsigned.
export function retieTwoWays(g: Game) {
  const P = g.db.P;
  g.db.teams.forEach((t: any) =>
    g.db.rosters[t.tid].forEach((id: number) => {
      if (P[id].rl && P[id].twoWay) P[id].twoWay.tid = t.tid;
    }),
  );
  g.db.fa.forEach((id: number) => {
    const p = P[id];
    if (!p.rl || !p.twoWay) return;
    delete p.twoWay;
    delete p.ctype;
    delete p.capOverride;
  });
}
