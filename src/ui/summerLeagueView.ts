import type { SlLine } from '../engine/summerLeague';
import { byLast } from './sortable';

export const SUMMER_COLUMNS = [
  ['name', 'Player'],
  ['pos', 'Pos'],
  ['age', 'Age'],
  ['ovr', 'OVR'],
  ['pot', 'POT'],
  ['status', 'Status'],
  ['gp', 'GP'],
  ['pts', 'PTS'],
  ['reb', 'REB'],
  ['ast', 'AST'],
  ['fg', 'FG%'],
] as const;
export type SummerSortKey = (typeof SUMMER_COLUMNS)[number][0];
export type SummerSort = { key: SummerSortKey; dir: 1 | -1 };
export type SummerTab = 'games' | 'standings' | 'teams' | 'leaders' | 'invites';
export type SummerPosition = 'all' | 'G' | 'W' | 'B';
type Preferences = {
  tab?: SummerTab;
  tid?: number;
  rosterSort: SummerSort;
  inviteSort: SummerSort;
  position: SummerPosition;
};
const PREFERENCES = new WeakMap<object, { year: number; value: Preferences }>();
// View-only, one season per open database. Sorting never changes a save or simulation state.
export function summerPreferences(db: object, year: number): Preferences {
  let entry = PREFERENCES.get(db);
  if (!entry || entry.year !== year) {
    entry = { year, value: { rosterSort: { key: 'ovr', dir: -1 }, inviteSort: { key: 'ovr', dir: -1 }, position: 'all' } };
    PREFERENCES.set(db, entry);
  }
  return entry.value;
}
export function nextSummerSort(current: SummerSort, key: SummerSortKey): SummerSort {
  return { key, dir: current.key === key ? (current.dir === 1 ? -1 : 1) : ['name', 'pos', 'status'].includes(key) ? 1 : -1 };
}
const number = (value: unknown): number | null => (typeof value === 'number' && Number.isFinite(value) ? value : null);
export function summerPlayerRow(p: any, pot: number, status: string, line: SlLine | null = null, invited = false) {
  const gp = number(line?.gp);
  return {
    id: p.id as number,
    p,
    name: String(p.name),
    nameSort: byLast(p),
    pos: String(p.pos || '—'),
    age: number(p.age),
    ovr: number(p.ovr),
    pot: number(pot),
    status,
    invited,
    gp,
    pts: gp && gp > 0 ? number(line!.pts / gp) : null,
    reb: gp && gp > 0 ? number((line!.orb + line!.drb) / gp) : null,
    ast: gp && gp > 0 ? number(line!.ast / gp) : null,
    fg: line && line.fga > 0 ? number((100 * line.fgm) / line.fga) : null,
  };
}
export type SummerPlayerRow = ReturnType<typeof summerPlayerRow>;
export function sortSummerRows(rows: SummerPlayerRow[], sort: SummerSort): SummerPlayerRow[] {
  const get = (row: SummerPlayerRow) => (sort.key === 'name' ? row.nameSort : row[sort.key]);
  return rows.slice().sort((a, b) => {
    const x = get(a),
      y = get(b);
    // Unplayed players and zero-attempt percentages stay last in either direction.
    if (x == null && y != null) return 1;
    if (y == null && x != null) return -1;
    const order =
      x == null || y == null
        ? 0
        : typeof x === 'number' && typeof y === 'number'
          ? x - y
          : String(x).localeCompare(String(y), undefined, { numeric: true, sensitivity: 'base' });
    return order * sort.dir || a.nameSort.localeCompare(b.nameSort) || a.id - b.id;
  });
}
