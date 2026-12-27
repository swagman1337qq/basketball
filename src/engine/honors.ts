// What a real player won before this league began (leagues with real players): awards and his places in the voting, season teams,
// All-Star Games, titles, stat titles, the NBA Cup, the contests. They come from data/nba-honors.json (its sources:
// docs/REAL_ROSTER_FORMAT.md, "Honors") and stay on the player, `p.honors`; what is won in the league itself is in s.awards,
// s.allStars and s.history as ever. Everything that counts honors asks for both: the Accolades and Stats tabs, the Hall of Fame,
// titles by team, the voters (they tire of the same winner), the supermax and the All-Star level.
import { SEAT_TID } from '../data/realTeams';
import type { RealRoster } from './realRoster';

export interface Honor {
  y: number; // the season (the year it ended)
  k: string; // which one: HONORS
  t?: number; // the team, unless his games of that season say it
  n?: number; // an award that's voted on: his place,
  sh?: number; // his share of the points
  f?: number; // and his first-place votes
}
// The file, by player and honor: the season, or the season with his place, share and first-place votes, or with his team.
export type RealHonors = Record<string, Record<string, (number | (number | string | null)[])[]>>;

// The awards that are voted on: first place is a win, places 2–10 are in the file too.
export const VOTED: Record<string, string> = {
  MVP: 'Most Valuable Player',
  DPOY: 'Defensive Player of the Year',
  ROY: 'Rookie of the Year',
  SMOY: 'Sixth Man of the Year',
  MIP: 'Most Improved Player',
  CPOY: 'Clutch Player of the Year',
};
const LEAGUE_TEAMS = ['ALL1', 'ALL2', 'ALL3'];

// The league's best three teams of a season go by the NBA's own name when its players do.
export const allLeague = (db: any): string => (db?.real ? 'All-NBA' : 'All-League');
export const awardName = (db: any, name: string): string => (name === 'All-League' ? allLeague(db) : name);

// The seasons he won it (a voted award: finished first), before this league began.
export const honorYears = (p: any, ...keys: string[]): number[] =>
  ((p?.honors || []) as Honor[]).filter(h => keys.includes(h.k) && (h.n ?? 1) === 1).map(h => h.y);
// Has he been a star before this league began: an All-Star, or on an All-NBA team?
export const wasStar = (p: any): boolean => honorYears(p, 'AS', ...LEAGUE_TEAMS).length > 0;

// The teams he played for that season, in order (`po`: in its playoffs).
export const teamsIn = (p: any, y: number, po = false): number[] => [
  ...new Set<number>((p?.stats || []).filter((r: any) => r.season === y && !!r.po === po).map((r: any) => r.tid)),
];

function read(p: any, raw: RealHonors[string]): Honor[] {
  return Object.entries(raw).flatMap(([k, list]) =>
    list.map((e): Honor => {
      if (k in VOTED) {
        const [y, n, sh, f] = e as (number | null)[];
        return { y: y!, k, n: n!, ...(sh != null && { sh }), ...(f && { f }) };
      }
      if (Array.isArray(e)) return { y: e[0] as number, k, t: SEAT_TID[e[1] as string] };
      return k === 'CH' ? { y: e, k, t: teamsIn(p, e)[0] } : { y: e, k };
    }),
  );
}

// Give the league's real players their honors: when it's made, and in a league under way once the file has something else.
export function syncHonors(db: any, R: Pick<RealRoster, 'honors'>): boolean {
  let changed = false;
  for (const p of Object.values(db.P) as any[]) {
    const raw = p.rl && R.honors?.[p.name];
    if (!raw) continue;
    const now = read(p, raw);
    if (JSON.stringify(now) === JSON.stringify(p.honors)) continue;
    p.honors = now;
    changed = true;
  }
  return changed;
}
