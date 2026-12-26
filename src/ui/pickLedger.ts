// Every pick a team has, draft by draft, and what became of its own (2026-12-25): Draft → Your picks (MyPicks.tsx) and
// Roster → Draft picks (TeamPicks.tsx).
import type { Game } from '../engine/Game';
import { pickNotes, poolNotes, poolOf, sharesOf, shareText, tied } from '../engine/pickPools';
import { protLabel, takenYears } from '../engine/pickRules';
import { pickHorizon } from '../engine/tradeLogic';

export interface PickLine {
  key: string;
  rd: 1 | 2;
  id: string | null; // the pick to trade (away, or for), if it can be
  what: string;
  proj: string; // where it's expected to land
  notes: string[];
}
export interface PickYear {
  yr: number;
  have: PickLine[]; // its picks
  gone: PickLine[]; // its own picks that other teams have, or the league took
  swaps: string[]; // swap rights from trades in this league
}

// Where a pick is expected to land: this year by the draft board, later firsts by the team outlook.
function projOf(g: Game, s: any, a: any): string {
  if (a.yr === g.Y) {
    const n = g.boardOrder(s).find((x: any) => (x.rd || 1) === a.rd && x.orig === a.orig)?.n;
    return n == null ? '' : (s.phase === 'draft' ? 'No. ' : 'Projected No. ') + n;
  }
  if (a.rd === 2) return '';
  const n = g.projSlot(a, s.teams);
  return n <= 14 ? 'Projected lottery pick' : n <= 22 ? 'Projected mid first' : 'Projected late first';
}

// `you`: the reader runs the team, so its picks are "your own".
export function pickLedger(g: Game, s: any, tid: number, you = true): PickYear[] {
  const T = s.teams,
    me = you ? tid : undefined,
    abbr = (t: number) => T[t].abbr,
    used = (a: any) => a.yr === g.Y && (s.picks || []).some((x: any) => x.orig === a.orig && (x.rd || 1) === a.rd && x.pid),
    taken = takenYears(s, tid),
    over = s.phase === 'fa' || (s.phase === 'draft' && s.pi >= s.picks.length), // this year's draft is done
    years = Array.from({ length: pickHorizon(s) + 1 }, (_, i) => g.Y + i).filter(yr => yr > g.Y || !over);
  const line = (a: any, what: string, away = false): PickLine => ({
    key: a.id,
    rd: a.rd,
    id: tied(s, a) ? null : a.id,
    what: what + (a.prot && (a.by ?? a.orig) !== a.owner ? ', ' + protLabel(a.prot) : ''),
    proj: away ? '' : projOf(g, s, a),
    notes: [
      ...pickNotes(s, a, me),
      ...(!away && tied(s, a) ? [you ? 'You can’t trade it until that’s settled.' : 'It can’t be traded until that’s settled.'] : []),
    ],
  });
  const byRound = (x: PickLine[]) => x.sort((a, b) => a.rd - b.rd);
  return years.map(yr => {
    const all = s.assets.filter((a: any) => a.yr === yr && !used(a));
    const have = all
      .filter((a: any) => a.owner === tid)
      .map((a: any) => {
        const p = poolOf(s, a);
        return line(
          a,
          p ? 'The ' + shareText(p, a.at, abbr) : a.orig === tid ? (you ? 'Your own' : 'Its own') : 'From ' + T[a.orig].region,
        );
      });
    const gone: PickLine[] = all
      .filter((a: any) => a.orig === tid && a.owner !== tid && !a.pool)
      .map((a: any) => line(a, T[a.owner].region + ' has it', true));
    // Its own pick is shared out by where it lands, and none of the shares is his.
    for (const rd of [1, 2] as const) {
      const shares = sharesOf(s, yr, rd, tid);
      if (!shares.length || shares.some(a => a.owner === tid)) continue;
      const to = [...new Set<number>(shares.map(a => a.owner))].map(t => T[t].region);
      gone.push({
        key: 'pool' + yr + rd,
        rd,
        id: null,
        what: 'Goes to ' + (to.length > 1 ? to.slice(0, -1).join(', ') + ' or ' : '') + to.at(-1),
        proj: '',
        notes: [
          ...shares.map(a => T[a.owner].region + ' gets the ' + shareText(poolOf(s, a)!, a.at, abbr) + '.'),
          ...poolNotes(s, poolOf(s, shares[0])!, me),
        ],
      });
    }
    if (taken.includes(yr))
      gone.push({
        key: 'lost' + yr,
        rd: 1,
        id: null,
        what: 'Taken away by the league',
        proj: '',
        notes: Object.keys(s.lostBy || {})
          .filter(k => +k.split('-')[0] === yr && s.lostBy[k] === tid)
          .map(k => 'It was ' + T[+k.split('-')[1]].region + '’s pick, which ' + (you ? 'you' : T[tid].region) + ' had traded for.'),
      });
    // Traded, then taken by the league from the team that had it.
    const had = s.lostBy?.[yr + '-' + tid];
    if (had != null)
      gone.push({
        key: 'away' + yr,
        rd: 1,
        id: null,
        what: 'Taken away by the league',
        proj: '',
        notes: [T[had].region + ' had traded for it.'],
      });
    const swaps = (s.swaps || [])
      .filter((w: any) => w.yr === yr && (w.to === tid || w.from === tid))
      .map((w: any) =>
        !you
          ? T[w.to].region + ' can swap firsts with ' + T[w.from].region + ', for the pick that lands higher.'
          : w.to === tid
            ? 'You can swap firsts with ' + T[w.from].region + ': you get theirs if it lands higher than yours.'
            : T[w.to].region + ' can swap firsts with you: they get yours if it lands higher than theirs.',
      );
    return { yr, have: byRound(have), gone: byRound(gone), swaps };
  });
}
