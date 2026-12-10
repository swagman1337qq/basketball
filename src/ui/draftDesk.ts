import type { Game } from '../engine/Game';
export type DraftResultKey = 'n' | 'team' | 'who' | 'pos' | 'age' | 'ovr' | 'pot';
export type DraftResultSort = [DraftResultKey, number];
const preferences = new WeakMap<object, Map<number, { query: string; sort: DraftResultSort }>>();
export function draftResultPreferences(db: object, year: number) {
  let years = preferences.get(db);
  if (!years) preferences.set(db, (years = new Map()));
  let value = years.get(year);
  if (!value) years.set(year, (value = { query: '', sort: ['n', 1] }));
  return value;
}
export function draftResultRows(order: any[], query: string, sort: DraftResultSort) {
  const q = query.trim().toLocaleLowerCase();
  return order
    .filter(p => !q || (p.team + ' ' + p.abbr + ' ' + (p.pid ? p.who : '') + ' ' + p.n).toLocaleLowerCase().includes(q))
    .slice()
    .sort((a, b) => {
      const value = (p: any) => (sort[0] === 'n' || sort[0] === 'team' || p.pid ? p[sort[0]] : null);
      const x = value(a),
        y = value(b);
      if (x == null || x === '') return y == null || y === '' ? a.n - b.n : 1;
      if (y == null || y === '') return -1;
      return sort[1] * (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y))) || a.n - b.n;
    });
}

/** Stop before the chosen pick and before any managed team's turn, including in auto-draft easy mode. */
export function simToDraftPick(g: Game, target: number) {
  const s = g.state;
  if (s.phase !== 'draft' || target <= s.pi) return;
  const nextUser = s.picks.findIndex((p: any, i: number) => i >= s.pi && g.isUser(s, g.owner2027(p.orig, s.assets, p.rd)));
  const limit = Math.max(0, Math.min(target, nextUser < 0 ? target : nextUser) - s.pi);
  if (limit) g.aiDraft(true, limit);
}
