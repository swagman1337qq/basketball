// The teams of a real-player league (engine/realRoster.ts): for each NBA team, this game's own team in that city, exactly as
// it is everywhere else (city, nickname, colors, logo). Half are the default clubs; the rest are the ready-made expansion
// franchises (data/franchises.ts): the Miami Flamingos, the Boston Colonials. No team is renamed or moved.
import { FRANCHISES, marketOf } from './franchises';
import { defaultTeamSpecs, type TeamSpec } from './world';

// [NBA team, this game's team (its code), division], in the order of the default clubs, so a club in both lists keeps its place.
const REAL: [nba: string, club: string, div: string][] = [
  ['WAS', 'WAS', 'Southeast'],
  ['NYK', 'NY', 'Atlantic'],
  ['MIN', 'MIN', 'Northwest'],
  ['BKN', 'BKN', 'Atlantic'],
  ['PHI', 'PHI', 'Atlantic'],
  ['CLE', 'CLE', 'Central'],
  ['DET', 'DET', 'Central'],
  ['CHI', 'CHI', 'Central'],
  ['MIA', 'MIA', 'Southeast'],
  ['IND', 'IND', 'Central'],
  ['CHA', 'CHA', 'Southeast'],
  ['ATL', 'ATL', 'Southeast'],
  ['BOS', 'BOS', 'Atlantic'],
  ['ORL', 'ORL', 'Southeast'],
  ['MEM', 'MEM', 'Southwest'],
  ['OKC', 'OKC', 'Northwest'],
  ['POR', 'POR', 'Northwest'],
  ['TOR', 'TOR', 'Atlantic'],
  ['MIL', 'MKE', 'Central'],
  ['DEN', 'DEN', 'Northwest'],
  ['LAC', 'ING', 'Pacific'],
  ['GSW', 'OAK', 'Pacific'],
  ['PHX', 'PHX', 'Pacific'],
  ['LAL', 'LA', 'Pacific'],
  ['SAC', 'SAC', 'Pacific'],
  ['NOP', 'NOL', 'Southwest'],
  ['SAS', 'SA', 'Southwest'],
  ['UTA', 'SLC', 'Northwest'],
  ['DAL', 'DAL', 'Southwest'],
  ['HOU', 'HOU', 'Southwest'],
];
// NBA team code → this game's team
export const SEAT: Record<string, string> = Object.fromEntries(REAL.map(([nba, club]) => [nba, club]));
// NBA team code → its place in a real-player league (tid), whatever the club has been renamed or moved to since
export const SEAT_TID: Record<string, number> = Object.fromEntries(REAL.map(([nba], i) => [nba, i]));

export const realTeamSpecs = (): TeamSpec[] => {
  const own = defaultTeamSpecs();
  return REAL.map(([, club, div]) => {
    const conf = ['Atlantic', 'Central', 'Southeast'].includes(div) ? 'East' : 'West',
      t = own.find(x => x.abbr === club);
    if (t) return { ...t, conf, div };
    const f = FRANCHISES.find(x => x.abbr === club)!;
    return { region: f.region, name: f.name, abbr: f.abbr, conf, div, mkt: marketOf(f), colors: f.colors, icon: f.icon };
  });
};
