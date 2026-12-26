// What a player's rating is called: on his profile, under Overall and Potential, and in the scouting reports. The steps follow
// how many players the NBA has at each level. In real and generated leagues, from opening night to three seasons on, 21–31
// players reach All-Star (24 are picked, plus injury replacements), 63–81 High-level starter (the two or three best of a team), 145–184
// Starter (150 start) and about 300 Rotation (ten a team); Bench ends with the 15-man rosters. Until 2026-12-26 Starter began at
// 56 (99 players, so a third of the real starters were "Rotation"), with no step between it and All-Star.
import { REAL_ALL_STARS } from '../data/realAllStars';
import { allStarsOf } from './allStar';

export const LEVELS: [number, string][] = [
  [68, 'Superstar'],
  [63, 'All-Star'],
  [58, 'High-level starter'],
  [52, 'Starter'],
  [47, 'Rotation'],
  [41, 'Bench'],
  [0, 'Fringe'],
];
// A level is its place in LEVELS: 0 is the highest.
export const ALL_STAR = 1,
  HIGH_STARTER = 2,
  STARTER = 3,
  ROTATION = 4,
  BENCH = 5;

// The level a rating stands for.
export const levelAt = (v: number) =>
  Math.max(
    0,
    LEVELS.findIndex(([from]) => v >= from),
  );

// Which of the last three All-Star Games he was picked for: in this league, or in real life before it began.
export function allStarYears(s: any, p: any): number[] {
  const last = (s.allStars || {})[s.season] ? s.season : s.season - 1;
  return [last - 2, last - 1, last].filter(y => allStarsOf(s, y).includes(p.id) || (!!p.rl && !!REAL_ALL_STARS[y]?.includes(p.name)));
}

// His level: what his rating says, and All-Star for a high-level starter picked for one of the last three All-Star Games. Below
// that a pick changes nothing: a 53 called "All-Star" (Ingram, until 2026-12-26) says two things at once, so the profile shows
// the picks on their own. `v`: his rating as it's seen (a scout's guess).
export function levelOf(s: any, p: any, v: number = p.ovr) {
  const i = levelAt(v);
  return i === HIGH_STARTER && allStarYears(s, p).length ? ALL_STAR : i;
}
