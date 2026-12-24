// Real players: a new league with the NBA's opening-night rosters of 2026-27 (start screen → Players → Real players), from
// data/nba-2026-27.json (names, teams, contracts and last season's stats; docs/REAL_ROSTER_FORMAT.md). Game.makeDB seats
// these players instead of making rosters; everything around them (draft classes, players abroad, owners, coaches) is the
// game's own, and so are the teams (data/realTeams.ts). Each real player carries p.rl: he gets a photo when available
// (engine/PlainPortrait.tsx), no invented hometown, college, relatives or past seasons, and a neutral personality.
import type { Game } from './Game';
import { nums } from './cba';
import { initCeil, refreshPot, setTruePot, unsqueezeTop } from './potential';
import { hgtFromInches, ovrExact, syncOvr, teamRating } from './ratings';
import { anchorCardStyle, cardDom, ensureTen, initTendencies, round100, tenScore, usageScoreFor } from './tendencies';
import { SEAT } from '../data/realTeams';

export interface RealPlayer {
  team: string | null; // the NBA team's code; null: a free agent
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
  contract: { type: 'standard' | 'rookie' | 'twoWay'; sal: number[]; opt?: { kind: 'player' | 'team'; season: number } } | null;
  past?: (number | string)[][]; // his NBA seasons so far: one row per season and team, playoffs apart (PAST_FIELDS)
  wing: number; // wingspan in inches
  // His real playing style (last season's, older ones for few minutes; none: his skills decide): usage rate, his shots by zone
  // (restricted area, paint, mid-range, corner and other threes, %), free throws per shot, dunks per rim shot, catch-and-shoot jumpers (%).
  style?: [number, number, number, number, number, number, number, number, number];
  photo?: string; // alternative photo's file name in public/faces (credits: data/photoCredits.json)
  r: number[]; // his ratings, in the order of REAL_RATINGS; the height rating follows from his height
}
export interface RealRoster {
  label: string;
  players: RealPlayer[];
  openingInjuries?: Record<string, [condition: string, daysRemaining: number]>;
}

// Every player's ratings come from play-by-play, box scores (this season's first weeks included), age and injuries, never from
// anyone's ranking or projection, on the scale of a league the game makes itself (2026-12-24: docs/REAL_ROSTER_FORMAT.md, Ratings).
export const REAL_RATINGS = 'stre spd acc jmp endu ins dnk lay ft fg tp oiq diq blk stl drb pss reb box feel'.split(' ');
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
// The motive of a real player: nothing counts double for him (Game.moodOf), and no motive is made up for him.
export const BALANCED = 'A bit of everything';
const cl = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

// The rosters ship with the game (data/nba-2026-27.json) as a file of their own, fetched only when a new league wants them.
export const loadRealRoster = (): Promise<RealRoster> => import('../data/openingRoster2026').then(m => m.default);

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
  p.ten.usage = usageScoreFor(p, null, roles, usg);
  p.ten.dom = cardDom(p.ten.dom, p.ten.usage);
  anchorCardStyle(p, p.ten);
}

// Make the file's players and put them on their clubs. Returns the unsigned ones.
export function seatReal(g: Game, R: RealRoster, teams: any[], rosters: Record<number, number[]>): number[] {
  const db: any = g.db,
    tidOf: Record<string, number> = {};
  Object.entries(SEAT).forEach(([nba, abbr]) => (tidOf[nba] = teams.findIndex(t => t.abbr === abbr)));
  if (Object.values(tidOf).some(t => t < 0) || teams.length !== 30) throw new Error('Real players need the teams of the 30 NBA cities.');
  const fa: number[] = [];
  teams.forEach(t => {
    rosters[t.tid] = [];
    t.str = 50;
  });
  const ratings = (h: RealPlayer) => {
    const r: Record<string, number> = { hgt: cl(hgtFromInches(h.hgt[0] * 12 + h.hgt[1]), 4, 99) };
    REAL_RATINGS.forEach((k, i) => k !== 'feel' && (r[k] = h.r[i]));
    return { r, feel: h.r[REAL_RATINGS.indexOf('feel')] };
  };
  const level = (h: RealPlayer) => {
    const { r, feel } = ratings(h);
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
    ['native', 'nativeFirst', 'nativeLast', 'familyFirst', 'nOrder', 'nSep', 'state', 'gem', 'mix', 'tribe2', 'nat', 'race'].forEach(
      k => delete p[k],
    );
    Object.assign(p, { rl: 1, first: h.first, last: h.last, name: h.first + ' ' + h.last, pos: h.pos, posLock: true });
    p.grp = GRP[h.pos]; // mkPlayer may have moved the player it made to another group (autoPos), which weighs his overall differently
    // Only what the file says: no hometown, college or ethnic background is made up for him.
    Object.assign(p, { rep: c, born: c, raised: c, her: c, heritage: '', city: '', elig: [{ c, why: 'citizen by birth' }] });
    p.from = { team: '', lg: '', country: c };
    p.pers = { mot: BALANCED, work: 50, mal: 50 };
    p.hgt = h.hgt[0] + '′' + h.hgt[1] + '″';
    p.wing = h.wing;
    const { r, feel } = ratings(h);
    p.r = r;
    p.intg = { feel, poise: Math.round(cl(44 + 1.6 * (h.yos ?? 0), 44, 66)) }; // composure: only what experience gives him
    delete p.rx;
    p.stats = (h.past || []).map(a => pastRow(a, tidOf));
    if (h.photo) p.photo = h.photo;
    if (h.wt) p.wt = h.wt;
    if (h.num != null) p.num = p.numFav = String(h.num);
    syncOvr(p);
    delete p.ceil;
    initCeil(p, p.ovr);
    setTruePot(p, realCeiling(h, p.ovr), false);
    p.perr = 0;
    refreshPot(p);
    delete p.ten;
    delete p.tenQ;
    initTendencies(p, { roles: g.rolesOf(p) });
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
    (tid != null ? rosters[tid] : fa).push(p.id);
  });
  teams.forEach(t => rosters[t.tid].sort((a, b) => db.P[b].ovr - db.P[a].ovr));
  const avg = teams.reduce((a, t) => a + teamRating(db.P, rosters[t.tid]), 0) / teams.length;
  teams.forEach(t => (t.str = 50 + (teamRating(db.P, rosters[t.tid]) - avg)));
  return fa;
}

// His contract as the file has it. The game keeps one yearly raise per contract, so a deal whose pay jumps (an extension
// already signed) becomes this contract plus that extension; smaller steps are evened out between the first and last year.
export function realContracts(g: Game, rosters: Record<number, number[]>) {
  const P = g.db.P,
    N = nums(g);
  Object.keys(rosters).forEach(k =>
    rosters[+k].forEach(id => {
      const p = P[id],
        c = p.rc as RealPlayer['contract'];
      if (!c) return;
      delete p.rc;
      const tid = +k;
      if (c.type === 'twoWay') {
        Object.assign(p, { ctype: 'twoWay', amt: N.TWO_WAY, capOverride: 0, twoWay: { tid, games: 0 }, raise: 0, exp: 2027 });
        return;
      }
      const m = c.sal.map(x => +(x / 1e6).toFixed(2)),
        slope = (a: number[]) => (a.length > 1 ? +((a[a.length - 1] / a[0] - 1) / (a.length - 1)).toFixed(4) : 0);
      let n = m.length;
      if (c.type === 'rookie') n = cl(p.draft + 4 - 2026, 1, m.length);
      else {
        const j = m.findIndex((x, i) => i > 0 && x > 8 && x / m[i - 1] > 1.12);
        if (j > 0) n = j;
      }
      const now = m.slice(0, n),
        later = m.slice(n, n + 5);
      p.amt = p.raiseBase = now[0];
      p.raise = slope(now);
      p.exp = 2026 + n;
      p.opt = c.opt && c.opt.season <= p.exp ? { ...c.opt } : undefined;
      if (later.length) p.ext = { amt: later[0], yrs: later.length, raise: slope(later), start: p.exp + 1, ovr: p.ovr };
      if (c.type === 'rookie') {
        p.ctype = 'rookie';
        p.rookieScale = { pick: p.dr?.pick ?? 30, tid };
      } else p.ctype = p.amt <= N.min(p.yos0) * 1.05 ? 'min' : p.amt >= N.max(p.yos0) - 0.05 ? 'max' : 'standard';
      if (p.yrsWith >= p.yos0) p.draftTid = tid;
      p.contractMeta = {
        season: 2027,
        service: p.yos0,
        cap: N.CAP,
        max: N.max(p.yos0),
        maxAtSigning: p.ctype === 'max',
        source: 'initial',
      };
    }),
  );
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
