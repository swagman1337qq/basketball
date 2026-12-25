// The real people around the players (2026-12-24): in a league with real players, every team starts with its real head coach,
// assistants, general manager and owner, and some of the free coaches are real too, from data/nba-staff-2026-27.json
// (docs/REAL_STAFF.md: who they are, the sources, how head coaches' ratings were measured). Two rules for all of them:
//  • Only facts. A real coach's seasons, records and playing days are his real ones; what isn't known (a birth date, a
//    country) isn't shown. Nothing is made up about his life, and his personality is neutral.
//  • Nobody real is given words he never said: letters and statements come from the owner's office or the front office
//    (ownerSays, gmSays), and an owner's type is shown as his team's goal (ownerType).
// From opening night on, the league is the game's: coaches are fired and hired, teams are sold, and whoever comes in from
// outside the file is made up.
import type { Game } from './Game';
import { SEAT_TID } from '../data/realTeams';
import { namePools } from '../data/world';
import { firstSeason } from './contracts';
import { headCoachAsk, type Stint } from './coachCareer';
import { payF } from './carousel';
import { coachAsk, coachDb, coachOvr, CR_KEYS, mkCoach, repOf, type Coach, type CoachRole } from './staff';

// ── The file ────────────────────────────────────────────────────────────────────────
// A stretch in one job: [first season (the year it ended), team (an NBA code; another club's or a college's name when `level`
// is given), 1 head coach or 0 assistant, the head coach he worked under, a number a season, level (coachCareer.ts LV:
// 1 college, 2 abroad, 5 the G League; missing: the NBA)]. The numbers: a head coach's wins × 10000 + losses × 10 + finish
// (coachCareer.ts FINISH; a lone finish when the record isn't known); an assistant's 1 for a title.
export type RealJob = [from: number, team: string, job: 0 | 1, under: string, seasons: number[], level?: number];
// A season as an NBA player: the year it ended, team, games, minutes, points, rebounds and assists a game, FG%, 3P%, FT%.
export type RealPlaySeason<T = string> = [
  y: number,
  team: T,
  gp: number,
  mpg: number,
  pts: number,
  reb: number,
  ast: number,
  fg: number,
  tp: number,
  ft: number,
];
export interface RealCoach {
  n: [first: string, last: string];
  a?: number; // his age on opening night 2026-27; missing: not known
  c?: string; // his country; missing: not known
  f?: 1; // a woman
  u?: 1; // no source says he or she
  nba?: number; // his official NBA photo's number
  ph?: string; // another photo's file name in public/faces (credits: data/photoCredits.json)
  jobs: RealJob[];
  bg?: string; // where he worked last, when `jobs` doesn't say
  coy?: number[]; // the seasons he was Coach of the Year (shown on his profile; his ratings don't use it)
  star?: 1 | 2 | 3; // how good a player he was: 3 an All-Star, 2 a starter, 1 a role player (NBA players only)
  play?: RealPlaySeason[]; // his NBA seasons as a player
  r?: (number | null)[]; // measured ratings, in the order of CR_KEYS (null: can't be measured, so each league draws it)
  adj?: number; // reputation earned by his results as a head coach
  way?: [pace: number, depth: number]; // how his teams really play (staff.ts Way)
}
export interface RealPerson {
  name: string;
  title?: string; // when he runs the team under another title than general manager
  nba?: number;
  ph?: string;
}
export type OwnerGoal = 'win' | 'tax' | 'build' | 'crowd';
export interface RealOwner extends RealPerson {
  goal: OwnerGoal;
  year: number; // when he took control
  price?: number; // what was paid, $M; missing: not known, or he didn't buy the team (`how`)
  how?: string; // how he got the team, when he didn't simply buy it
  worth?: number; // his fortune, $B, as last published
  from: string; // where his money comes from
  bio: string; // facts only
}
export interface RealTeamStaff {
  hc: string; // keys of `coaches`
  lead: string;
  asst: string[]; // three: an AI team uses the first two (you're your own team's head coach, so you get all three)
  dev: string;
  gm: RealPerson;
  owner: RealOwner;
}
export interface RealStaff {
  coaches: Record<string, RealCoach>;
  teams: Record<string, RealTeamStaff>; // by NBA code
  free: string[]; // real coaches without a job on opening night
}

const START = 2027; // leagues with real players begin with 2026-27
const cl = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const bell = () => Math.random() + Math.random() + Math.random() - 1.5; // sd 0.5
const club = (t: any): string => t.region + ' ' + t.name;

// ── Coaches ─────────────────────────────────────────────────────────────────────────
const seasonsOf = (h: RealCoach) => new Set(h.jobs.flatMap(j => j[4].map((_, i) => j[0] + i))).size;
const hcSeasons = (h: RealCoach) => h.jobs.reduce((a, j) => a + (j[2] && !j[5] ? j[4].length : 0), 0);
// A real coach as the game keeps coaches. Head coaches carry the ratings measured from their results. What can't be measured
// (everything about an assistant; a head coach's teaching, say) is drawn anew for each league, around the same average as the
// made-up coaches (staff.ts mkCoach, coachCareer.ts mkHeadCoach), a little higher for the experienced.
function mkRealCoach(g: Game, h: RealCoach, key: string): Coach {
  const yrs = seasonsOf(h),
    c = mkCoach(g, { age: h.a ?? cl(30 + yrs, 32, 60), fem: !!h.f, play: 'none' }),
    known = (h.r || []).filter((x): x is number => x != null),
    base = cl((hcSeasons(h) ? 50 : 47) + cl((yrs - 8) * 0.25, -1.5, 3.5) + bell() * 16, 25, 78),
    mid = known.length ? (known.reduce((a, x) => a + x, 0) / known.length + base) / 2 : base; // the rest leans the way his results do
  CR_KEYS.forEach((k, i) => (c.r[k] = Math.round(h.r?.[i] ?? cl(mid + bell() * 16, 15, 92))));
  const teams = g.state.teams,
    pz: Stint[] = h.jobs.map(([y, team, job, under, v, lv]) => {
      const tid = lv == null ? (SEAT_TID[team] ?? -1) : -1;
      return [y, tid >= 0 ? teams[tid].abbr : team, tid, lv ?? 4, job, under, v, 1];
    }),
    last = h.jobs[h.jobs.length - 1],
    lastTid = last && last[5] == null ? (SEAT_TID[last[1]] ?? -1) : -1;
  delete c.native;
  Object.assign(c, {
    rl: key,
    name: h.n.join(' '),
    first: h.n[0],
    last: h.n[1],
    nat: h.c || '',
    race: '',
    pers: { amb: 50, money: 50, loyal: 50, ego: 50, temper: 50 },
    play: h.play?.length ? { k: 'pro', yrs: new Set(h.play.map(r => r[0])).size, tier: h.star ?? 1 } : { k: 'none', yrs: 0 },
    pz,
    since: Math.min(g.Y, ...h.jobs.map(j => j[0])),
    bg: h.bg || (lastTid >= 0 ? (last[2] ? 'Head coach, ' : 'Assistant, ') + club(teams[lastTid]) : ''), // '': not known
    ...(h.a ? {} : { noAge: 1 }),
    ...(h.u ? { they: 1 } : {}),
    ...(h.nba ? { nba: h.nba } : {}),
    ...(h.ph ? { photo: h.ph } : {}),
    ...(h.play?.length ? { rp: h.play.map(([y, team, ...v]) => [y, SEAT_TID[team] ?? -1, ...v]) } : {}),
    ...(h.way ? { way: h.way } : {}),
    ...(h.coy ? { coy: [...h.coy] } : {}),
    ...(h.adj ? { repAdj: h.adj } : {}),
  });
  const ov = coachOvr(c);
  c.ceil = Math.round(cl(ov + Math.random() * (yrs < 6 ? 14 : yrs < 15 ? 8 : 4), ov, 95));
  c.rep = repOf(g, c);
  c.read = cl(hcSeasons(h) * 0.08, 0, 0.8); // what a head coach has done is no secret
  return c;
}

// Everyone at work on opening night, before the game fills in the rest (Game.create, before staff.ts ensureStaff). You are the
// head coach of the teams you run, so their real head coaches are out of a job.
export function seatRealStaff(g: Game, R: RealStaff) {
  const s: any = g.state,
    Y1 = firstSeason(g, s);
  coachDb(g);
  const mk = (key: string) => mkRealCoach(g, R.coaches[key], key),
    seat = (c: Coach, tid: number, role: CoachRole, amt: number, exp: number) => Object.assign(c, { tid, role, amt: +amt.toFixed(2), exp });
  Object.entries(R.teams).forEach(([code, T]) => {
    const tid = SEAT_TID[code],
      mine = !s.spectator && g.isUser(s, tid),
      hc = mk(T.hc);
    if (mine) hc.bg = 'Head coach, ' + club(s.teams[tid]);
    else seat(hc, tid, 'hc', headCoachAsk(g, hc), Y1 + 1 + Math.floor(Math.random() * 3));
    const jobs: [CoachRole, string][] = [['lead', T.lead], ...T.asst.slice(0, mine ? 3 : 2).map((k): [CoachRole, string] => ['asst', k])];
    [...jobs, ['dev', T.dev] as [CoachRole, string]].forEach(([role, key], i) => {
      const c = mk(key);
      if (mine) {
        // Your first staff is an ordinary one, like a made-up league's (staff.ts starterStaff): no head start, no handicap.
        const off = cl(coachOvr(c), 45, 55) - coachOvr(c);
        CR_KEYS.forEach(k => (c.r[k] = Math.round(cl(c.r[k] + off, 1, 99))));
        if (role === 'dev') c.r.dev = Math.round(cl(c.r.dev, 44, 58));
        if (role === 'lead') c.r.game = Math.round(cl(c.r.game, 44, 58));
        c.ceil = Math.max(c.ceil, Math.round(coachOvr(c)));
        c.rep = repOf(g, c);
        c.read = Math.max(c.read, 0.35);
      }
      seat(c, tid, role, coachAsk(g, c, role) * (mine ? 1 : payF(s, tid)), Y1 + (mine ? 1 + (i % 2) : Math.floor(Math.random() * 3)));
    });
  });
  R.free.forEach(mk);
}

// ── Owners and general managers ─────────────────────────────────────────────────────
// How the game runs a team follows its owner's type, so a real owner's comes from what his team does in 2026-27 (the file's
// `goal`: deep in the luxury tax, clear of it, stocked with young players and extra picks, or in between).
const TYPE: Record<OwnerGoal, string> = {
  win: 'Win-Now Spender',
  tax: 'Frugal Profit-Seeker',
  build: 'Asset Hoarder',
  crowd: 'Hype Focus',
};
export const ownerFields = (o: RealOwner) => ({ owner: o.name, arch: TYPE[o.goal], ownerR: { ...o } });
// Put them in place (Game.makeDB).
export function realOffices(teams: any[], R: RealStaff) {
  Object.entries(R.teams).forEach(([code, T]) =>
    Object.assign(teams[SEAT_TID[code]], ownerFields(T.owner), { gm: T.gm.name, gmR: { ...T.gm } }),
  );
}
// A league already under way takes the photos the game has now (as realRoster.ts syncPhotos does for players).
export function syncStaffPhotos(g: Game, R: RealStaff): boolean {
  let changed = false;
  const put = (o: any, key: 'ph' | 'photo', ph: string | undefined) => {
    if (o[key] === ph) return;
    if (ph) o[key] = ph;
    else delete o[key];
    changed = true;
  };
  for (const c of Object.values(coachDb(g))) if (c.rl && R.coaches[c.rl]) put(c, 'photo', R.coaches[c.rl].ph);
  const office = new Map(Object.values(R.teams).flatMap(T => [T.gm, T.owner].map((o): [string, string | undefined] => [o.name, o.ph])));
  for (const t of g.state.teams as any[]) for (const o of [t.gmR, t.ownerR]) if (o && office.has(o.name)) put(o, 'ph', office.get(o.name));
  return changed;
}
// The real one behind a team's owner or GM, until someone else has the job (or God Mode has renamed him).
export const realOwner = (t: any): RealOwner | null => (t?.ownerR && t.ownerR.name === t.owner ? t.ownerR : null);
export const realGm = (t: any): RealPerson | null => (t?.gmR && t.gmR.name === t.gm ? t.gmR : null);
// You leave a team: its real GM is back only if you didn't finish a season in his place. After that the team has hired
// somebody else.
export const gmAfterYou = (g: Game, t: any): { gm?: string; gmR?: undefined } => {
  if (!realGm(t) || g.Y <= START) return {};
  const { f, l } = namePools().us;
  return { gm: f[Math.floor(Math.random() * f.length)] + ' ' + l[Math.floor(Math.random() * l.length)], gmR: undefined };
};
// His title, for a label: "General manager", "President of basketball operations".
export function gmTitle(t: any): string {
  const title = realGm(t)?.title ?? 'general manager';
  return title ? title[0].toUpperCase() + title.slice(1) : 'In charge';
}
// "GM Sean Marks", "President Pat Riley". A team that has let its GM go is run by its front office until opening night
// (frontOffice.ts newGms).
export const GM_OPEN: RealPerson = { name: 'Front office committee', title: '' };
export function gmLabel(t: any): string {
  const title = realGm(t)?.title ?? 'GM',
    short = /vice president/.test(title)
      ? 'Executive'
      : /interim/.test(title)
        ? 'Interim president'
        : /president/.test(title)
          ? 'President'
          : title;
  return (short + ' ' + t.gm).trim();
}

// A real owner's type in words: only what his team is after in this league.
const GOAL: Record<string, [label: string, desc: string, pay: string]> = {
  'Win-Now Spender': ['Win now', 'The team wants to contend now and pays for it, deep into the luxury tax.', 'A GM who wins is paid well.'],
  'Frugal Profit-Seeker': [
    'Stay out of the tax',
    'The team wants a profit every season and won’t pay the luxury tax.',
    'GM pay stays low.',
  ],
  'Asset Hoarder': ['Build for later', 'The team protects its draft picks and young players.', 'GM deals run long.'],
  'Hype Focus': ['Stars and full seats', 'The team wants a full arena and a star people pay to see.', 'GM pay follows results.'],
  'Meddling Micromanager': ['Play the favorite', 'The owner’s favorite player has to start.', 'GM deals run short.'],
};
export const ownerType = (t: any): string => (realOwner(t) && GOAL[t.arch]?.[0]) || t?.arch || '';
export const goalLabel = (arch: string): string => GOAL[arch]?.[0] || arch;
// After his name: "Win-Now Spender", or "goal: win now".
export const ownerTag = (t: any): string => (realOwner(t) && GOAL[t.arch] ? 'goal: ' + GOAL[t.arch][0].toLowerCase() : t?.arch || '');
export const ownerDesc = (t: any, desc: string): string => (realOwner(t) && GOAL[t.arch]?.[1]) || desc;
// "Tanner Matthews is a Win-Now Spender and pays top dollar to keep a winner." (a made-up owner)
export const ownerLine = (t: any, note: string): string => {
  const G = realOwner(t) && GOAL[t.arch];
  return G ? 'The team’s goal: ' + G[0].toLowerCase() + '. ' + G[2] : t.owner + ' is a ' + t.arch + ' and ' + note + '.';
};

// ── Statements ──────────────────────────────────────────────────────────────────────
// Who says something the game wrote: a made-up owner or GM, or a real one's office.
export const ownerSays = (t: any): { who: string; role: string } =>
  realOwner(t) ? { who: 'The owner’s office', role: club(t) } : { who: t?.owner || '', role: 'Owner, ' + (t?.abbr || '') };
// "The Milwaukee front office", in a sentence.
export const gmTalks = (t: any): string => (realGm(t) ? 'The ' + t.region + ' front office' : t.gm + ', ' + t.abbr + ' GM');
export const gmSays = (t: any, yours = false): { who: string; role: string } =>
  yours || realGm(t) ? { who: 'The front office', role: club(t) } : { who: t?.gm || '', role: 'GM, ' + (t?.abbr || '') };
// Who runs a team, in a sentence: you, if it's yours (s.gm), or the front office while it has no GM.
export const gmName = (s: any, t: any): string =>
  !s.spectator && s.managed?.includes(t.tid) ? s.gm?.name || 'our GM' : t.gm === GM_OPEN.name ? 'the front office' : t.gm;
// An office speaks as "we".
const WE: [RegExp, string][] = [
  [/\bI’m\b/g, 'We’re'],
  [/\bI’ve\b/g, 'We’ve'],
  [/\bI’ll\b/g, 'We’ll'],
  [/\bI’d\b/g, 'We’d'],
  [/\bI\b/g, 'We'],
  [/\bmyself\b/g, 'ourselves'],
  [/\bmine\b/g, 'ours'],
  [/\bme\b/g, 'us'],
  [/\bmy\b/g, 'our'],
  [/\bMy\b/g, 'Our'],
];
export const asOffice = (text: string): string =>
  WE.reduce((x, [re, to]) => x.replace(re, to), text).replace(
    /([^.!?“\s]["”’)]?[,;:]?\s+)We\b/g, // in the middle of a sentence
    '$1we',
  );
export const ownerWords = (t: any, text: string): string => (realOwner(t) ? asOffice(text) : text);
export const gmWords = (t: any, text: string): string => (realGm(t) ? asOffice(text) : text);
