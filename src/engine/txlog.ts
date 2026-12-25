// Transaction history: every player's moves (drafted, signed, re-signed, waived, traded,
// taken in an expansion draft, retired), a league-wide record of every trade (who gave
// what), and what each traded draft pick became, so a trade can be followed all the way
// through ("traded for a 2028 1st, which became the No. 1 pick: …").
// Lives in the database (with the players), so it's saved with the league.
import type { Game } from './Game';

export interface Tx {
  k: 'draft' | 'sign' | 'waive' | 'trade' | 'expansion' | 'retire' | 'abroad' | 'extend' | 'request' | 'league' | 'god';
  season: number;
  date: string;
  tid?: number;
  from?: number;
  to?: number;
  trade?: number;
  n?: number;
  rd?: number;
  orig?: number;
  text?: string;
}
export interface Trade {
  id: number;
  season: number;
  date: string;
  a: number;
  b: number;
  aP: number[];
  bP: number[];
  aK: string[];
  bK: string[];
  note?: string;
}

export const dateOf = (g: Game, s: any) => {
  const ph = s.phase,
    Y = g.Y;
  if (ph === 'regular' || ph === 'preseason')
    return g.dateOf(s.day).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  if (ph === 'fa' && s.faStart != null)
    return g.faDate(s, Math.max(0, s.day - s.faStart)).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  return { playin: 'Apr ' + Y, playoffs: 'May ' + Y, lottery: 'May ' + Y, draft: 'Jun ' + Y, fa: 'Jul ' + Y }[ph as string] || String(Y);
};
export function addTx(g: Game, s: any, p: any, e: Omit<Tx, 'season' | 'date'>) {
  if (!p) return;
  (p.tx = p.tx || []).push({ season: g.Y, date: dateOf(g, s), ...e });
}
export function recordTrade(
  g: Game,
  s: any,
  a: number,
  b: number,
  aP: number[],
  bP: number[],
  aK: string[] = [],
  bK: string[] = [],
  note?: string,
) {
  const d: any = g.db,
    P = d.P,
    list: Trade[] = (d.trades = d.trades || []),
    id = list.length,
    day = g.calNow(s); // he can't be traded again for a while (cba.ts tradedUntil)
  list.push({ id, season: g.Y, date: dateOf(g, s), a, b, aP: aP.slice(), bP: bP.slice(), aK: aK.slice(), bK: bK.slice(), note });
  const moved = (pid: number, from: number, to: number) => {
    addTx(g, s, P[pid], { k: 'trade', from, to, trade: id });
    if (P[pid]) P[pid].traded = { tid: to, day };
  };
  aP.forEach(pid => moved(pid, a, b));
  bP.forEach(pid => moved(pid, b, a));
  return id;
}
// A draft pick was used: remember which player it became.
export function recordPick(g: Game, s: any, p: any, pk: { n: number; rd?: number; orig?: number }, tid: number) {
  const rd = pk.rd || 1,
    orig = pk.orig ?? tid,
    d: any = g.db;
  (d.pickUsed = d.pickUsed || {})[g.Y + '-' + rd + '-' + orig] = { n: pk.n, pid: p.id, tid, ovr: p.ovr, pot: p.pot }; // how he rated on draft night (past drafts)
  addTx(g, s, p, { k: 'draft', tid, n: pk.n, rd, orig });
}
export const tradesOf = (g: Game): Trade[] => (g.db as any).trades || [];
// A pick's key: 'year-round-original team'. That's its id, except for a share of several teams' picks (pickPools.ts), which
// has the key of the pick it became on lottery night (db.pickAs).
export const pickIs = (g: Game, id: string): string => (g.db as any).pickAs?.[id] || id;
export const pickUsed = (g: Game, id: string) => ((g.db as any).pickUsed || {})[pickIs(g, id)] || null;
const has = (g: Game, ids: string[], id: string) => ids.some(x => pickIs(g, x) === pickIs(g, id));
// Every trade a pick changed hands in, and who sent it to whom.
export const pickTrades = (g: Game, id: string): (Trade & { by: number; got: number })[] =>
  tradesOf(g)
    .filter(t => has(g, t.aK, id) || has(g, t.bK, id))
    .map(t => (has(g, t.aK, id) ? { ...t, by: t.a, got: t.b } : { ...t, by: t.b, got: t.a }));

// A short note on how a player came to this team, for roster rows: "#2 pick in 2027",
// "Signed as a free agent in 2027", "Traded from NSH in 2028". A later extension or
// re-signing replaces the arrival note ("extended 2028"). Players on the opening roster get nothing
// (unless they've since re-signed or extended).
// Claimed off waivers by `t`. Before 2026-12-25 only the text said so ("Seattle SuperSonics claimed …").
const claimedBy = (e: Tx, t: any) =>
  e.k === 'waive' && (e.to != null ? e.to === t?.tid : !!t && !!e.text?.startsWith(t.region + ' ' + t.name + ' claimed '));
// The move that brought him to team `t` this time (his latest draft, trade, expansion pick, waiver claim or signing there), -1
// if none (he was on the team when the league began).
function arrivalIdx(tx: Tx[], tid: number, t: any) {
  let arrive = -1;
  tx.forEach((e, i) => {
    if (
      (e.k === 'draft' && e.tid === tid) ||
      (e.k === 'trade' && e.to === tid) ||
      (e.k === 'expansion' && e.to === tid) ||
      claimedBy(e, t) ||
      (e.k === 'sign' && e.tid === tid && !/^Re-signed/.test(e.text || ''))
    )
      arrive = i;
  });
  return arrive;
}
// YWT, years with the team: seasons since he arrived, this one included (at least 1). A move from June on counts
// toward the next season (the draft, free agency, summer trades); a team he's been on since the league began
// counts from its first season, or from the season a real player really joined it (p.arrived, realRoster.ts).
export function yearsWithTeam(g: Game, p: any, tid: number): number {
  const tx: Tx[] = p.tx || [],
    i = arrivalIdx(tx, tid, g.state.teams[tid]);
  let first = p.arrived?.tid === tid ? p.arrived.season : (g.db.firstSeason ?? 2027);
  if (i >= 0) {
    const e = tx[i],
      m = String(e.date || '').match(/^([A-Za-z]{3})\w*\.? .*?(\d{4})$/);
    if (m) {
      const mo = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'].indexOf(m[1]);
      first = +m[2] + (mo >= 5 ? 1 : 0);
    } else first = (e.season ?? first) + (e.k === 'draft' ? 1 : 0);
  }
  return Math.max(1, g.Y - first + 1);
}
export function howAcquired(g: Game, s: any, p: any, tid: number): string {
  const tx: Tx[] = p.tx || [],
    T = s.teams,
    yr = (e: Tx) => {
      const m = String(e.date || '').match(/(\d{4})$/);
      return m ? m[1] : String(e.season);
    };
  const arrive = arrivalIdx(tx, tid, T[tid]);
  let head = '';
  // A real player who has only ever played for the team that picked him.
  if (arrive < 0 && p.arrived?.tid === tid && p.draftTid === tid && p.dr)
    head = '#' + ((p.dr.rd - 1) * 30 + p.dr.pick) + ' pick in ' + p.draft;
  if (arrive >= 0) {
    const e = tx[arrive];
    head =
      e.k === 'draft'
        ? '#' + e.n + ' pick in ' + e.season
        : e.k === 'trade'
          ? 'Traded from ' + (T[e.from!]?.abbr || '?') + ' in ' + yr(e)
          : e.k === 'expansion'
            ? 'Expansion draft, ' + yr(e)
            : e.k === 'waive'
              ? 'Claimed off waivers from ' + (T[e.tid!]?.abbr || '?') + ' in ' + yr(e)
              : /two-way/i.test(e.text || '')
                ? 'Signed to a two-way in ' + yr(e)
                : /10-day/i.test(e.text || '')
                  ? 'Signed to a 10-day in ' + yr(e)
                  : 'Signed as a free agent in ' + yr(e);
  }
  // The latest extension or re-signing since he arrived.
  const later = tx
    .slice(arrive + 1)
    .reverse()
    .find(e => (e.k === 'extend' && e.tid === tid) || (e.k === 'sign' && e.tid === tid && /^Re-signed/.test(e.text || '')));
  const tail = later ? (later.k === 'extend' ? 'extended ' : 're-signed ') + yr(later) : '';
  return tail || head;
}

// The last NBA team he was on (a free agent's old team): the latest of his transactions (signed,
// traded to, drafted, waived by) and the seasons he played, so older saves without a full log work too.
// `drafted`: only his draft rights were ever there (a pick who never signed).
export function lastTeam(s: any, p: any): { tid: number; season: number; drafted?: boolean } | null {
  const T = s.teams || [];
  let best: { tid: number; season: number; drafted?: boolean } | null = null;
  for (const r of p.stats || [])
    if (r.tid != null && T[r.tid] && (!best || r.season >= best.season)) best = { tid: r.tid, season: r.season };
  for (const e of (p.tx || []) as Tx[]) {
    const tid =
      e.k === 'trade' || (e.k === 'waive' && e.to != null)
        ? e.to
        : ['sign', 'draft', 'waive', 'expansion', 'extend'].includes(e.k)
          ? e.tid
          : undefined;
    if (tid != null && T[tid] && (!best || e.season >= best.season))
      best = { tid, season: e.season, drafted: e.k === 'draft' && !(p.stats || []).some((r: any) => r.tid === tid) };
  }
  const w = p.waived?.tid ?? p.lastTid;
  if (!best && w != null && T[w]) best = { tid: w, season: p.waived?.season ?? 0 };
  return best;
}
