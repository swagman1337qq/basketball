// Pick protections and pick swaps, settled on lottery night once the draft order is known.
//
// A protected first (asset.prot = N, "top-N protected") stays with the team that traded it if
// it lands in the top N. The debt rolls over to the next year's first with the same protection;
// after two rollovers it conveys unprotected. If next year's first isn't his to give, the team
// that was owed gets his next-year second-rounder instead.
//
// A swap right (s.swaps: { yr, from, to }) lets team `to` trade its own first for team `from`'s
// that year if `from`'s lands higher. Protections settle first, then swaps.
//
// Real trades (2026-12-25) say more: who a protected pick stays with when it isn't the team it came from (asset.by; in-game
// trades set it too), what the other team gets instead (asset.alt), a pick that changes hands if it lands late (asset.over,
// asset.overTo), and picks several teams share by where they land (s.pools). Those are in pickPools.ts; pools settle first.
//
// A first the league took away (s.lostFirsts, realEvents.ts) doesn't exist: it's never created, has no balls in the lottery,
// and everyone behind it in the round moves up one, so a round can be shorter than the league. It's listed under the team
// whose pick it was; s.lostBy ('yr-team' → team) says who had it, when that's somebody else.
import type { Game } from './Game';
import { calledIn, pickKey, settlePools, tied, type PickPool } from './pickPools';

export const lostPick = (s: any, yr: number, tid: number): boolean => !!s?.lostFirsts?.[tid]?.includes(yr);
// The teams with no first-round pick of their own in a draft, by league punishment, and a line saying so ('' for none).
export const forfeited = (s: any, yr: number): number[] => s.teams.map((t: any) => t.tid).filter((t: number) => lostPick(s, yr, t));
export const forfeitNote = (s: any, yr: number): string => {
  const all = forfeited(s, yr),
    full = (t: number) => 'the ' + s.teams[t].region + ' ' + s.teams[t].name,
    f = all.filter(t => s.lostBy?.[yr + '-' + t] == null).map(full);
  return [
    ...(f.length
      ? ['No ' + yr + ' first-round pick for ' + f.join(' and ') + ': the league took ' + (f.length > 1 ? 'them' : 'it') + ' away.']
      : []),
    ...all
      .filter(t => s.lostBy?.[yr + '-' + t] != null)
      .map(
        t =>
          'No ' +
          s.teams[t].region +
          ' pick in the ' +
          yr +
          ' first round: the league took it away from ' +
          full(s.lostBy[yr + '-' + t]) +
          ', who had traded for it.',
      ),
  ].join(' ');
};
// The drafts in which the league has taken a first from this team, its own or one it had traded for.
export const takenYears = (s: any, tid: number): number[] =>
  [
    ...(s.lostFirsts?.[tid] || []).filter((y: number) => s.lostBy?.[y + '-' + tid] == null),
    ...Object.entries(s.lostBy || {})
      .filter(([, who]) => who === tid)
      .map(([k]) => +k.split('-')[0]),
  ].sort((a, b) => a - b);
// What the league has taken from one team, in the drafts still to come.
export const takenNote = (s: any, yr: number, tid: number): string => {
  const y = takenYears(s, tid).filter((x: number) => x >= yr);
  return y.length
    ? 'The league took away the ' +
        (y.length > 1 ? y.slice(0, -1).join(', ') + ' and ' + y.at(-1) : y[0]) +
        ' first' +
        (y.length > 1 ? 's' : '') +
        '.'
    : '';
};
// A draft's picks in order (the original teams of rounds 1 and 2); n counts through both rounds.
export const pickList = (r1: number[], r2: number[]) => [
  ...r1.map((orig, i) => ({ n: i + 1, rd: 1, orig, pid: null as number | null })),
  ...r2.map((orig, i) => ({ n: r1.length + i + 1, rd: 2, orig, pid: null as number | null })),
];
// Its place within the round.
export const inRound = (picks: { rd?: number }[], pk: { n: number; rd?: number }) =>
  pk.rd === 2 ? pk.n - picks.filter(x => (x.rd || 1) === 1).length : pk.n;

export const PROT_OPTIONS: [number, string][] = [
  [0, 'Unprotected'],
  [1, 'Top-1 protected'],
  [3, 'Top-3 protected'],
  [5, 'Top-5 protected'],
  [8, 'Top-8 protected'],
  [10, 'Top-10 protected'],
  [14, 'Lottery protected (top-14)'],
  [20, 'Top-20 protected'],
];
export const protLabel = (n?: number) => (n ? (n === 14 ? 'lottery-protected' : 'top-' + n + ' protected') : '');
export const MAX_ROLLS = 2;

export interface SwapRight {
  id: string;
  yr: number;
  from: number;
  to: number;
}

export function settlePickRules(g: Game, s: any, picks: { n: number; rd: number; orig: number }[]) {
  const Y = g.Y,
    T = s.teams,
    assets = s.assets.map((a: any) => ({ ...a })),
    pools: PickPool[] = structuredClone(s.pools || []),
    log: any[] = [],
    line = (abbr: string, text: string) => log.push({ day: s.day, type: 'Draft', teams: abbr, text }),
    num = new Map(picks.map(p => [p.rd + '-' + p.orig, p.n]));
  // Shared picks: each share becomes a real pick. as: which one, by the share's id (txlog.ts).
  settlePools(g, s, assets, pools, (rd, orig) => num.get(rd + '-' + orig) ?? Infinity, line);
  const as: Record<string, string> = Object.fromEntries(
    assets.filter((a: any) => a.yr === Y && a.id !== pickKey(a)).map((a: any) => [a.id, pickKey(a)]),
  );
  const kept = new Set<number>(); // picks that stayed home under their protection: no swap can touch them
  const first = (yr: number, orig: number) => assets.find((a: any) => a.yr === yr && a.rd === 1 && a.orig === orig && !a.pool);
  picks.forEach(p => {
    const a = assets.find((x: any) => x.yr === Y && x.rd === p.rd && x.orig === p.orig);
    if (!a) return;
    const rd = p.rd === 1 ? 'first' : 'second';
    if (a.over != null) {
      const { over, overTo } = a;
      delete a.over;
      delete a.overTo;
      if (p.n <= over || a.owner === overTo) return;
      line(T[overTo].abbr, T[a.orig].region + '’s ' + rd + '-round pick landed at No. ' + p.n + ' and goes to ' + T[overTo].region);
      a.owner = overTo;
      return;
    }
    if (!a.prot) return;
    const prot = a.prot,
      holder = a.owner,
      home = a.by ?? a.orig, // the team that keeps it inside the protection
      alt = a.alt,
      rolls = (a.rolls || 0) + 1;
    delete a.prot;
    delete a.by;
    delete a.alt;
    if (holder === home) return;
    const who = T[a.orig].region + '’s',
      to = T[holder].region;
    if (p.n > prot) {
      line(T[holder].abbr, who + ' ' + rd + '-round pick (' + protLabel(prot) + ') landed at No. ' + p.n + ' and conveys to ' + to);
      return;
    }
    a.owner = home; // protected: he keeps it
    kept.add(a.orig);
    const start = who + ' pick landed at No. ' + p.n + ', inside its ' + protLabel(prot) + ' range';
    // A real trade says what comes instead.
    if (alt) {
      const got = calledIn(T, assets, pools, holder, alt);
      line(
        T[home].abbr,
        start +
          ': ' +
          T[home].region +
          ' keeps it' +
          (got ? ' and ' + to + ' gets ' + got + ' instead.' : '; the obligation is extinguished.'),
      );
      return;
    }
    const nx = first(Y + 1, home);
    if (nx && nx.owner === home && !nx.prot && !tied({ ...s, assets: assets.slice(), pools }, nx)) {
      nx.owner = holder;
      if (rolls <= MAX_ROLLS) {
        nx.prot = prot;
        nx.rolls = rolls;
      }
      line(
        T[home].abbr,
        start +
          ', so ' +
          T[home].region +
          ' keeps it. ' +
          to +
          ' gets their ' +
          (Y + 1) +
          ' first instead' +
          (rolls <= MAX_ROLLS ? ' (' + protLabel(prot) + ')' : ', unprotected') +
          '.',
      );
    } else {
      const sec = assets.find((x: any) => x.yr === Y + 1 && x.rd === 2 && x.orig === home && x.owner === home && !x.pool);
      if (sec) sec.owner = holder;
      line(
        T[home].abbr,
        start +
          ': ' +
          T[home].region +
          ' keeps it' +
          (sec ? ' and ' + to + ' gets their ' + (Y + 1) + ' second-round pick instead.' : '; the obligation is extinguished.'),
      );
    }
  });
  const swaps: SwapRight[] = s.swaps || [];
  swaps
    .filter(w => w.yr === Y)
    .forEach(w => {
      const pa = picks.find(p => p.rd === 1 && p.orig === w.to),
        pb = picks.find(p => p.rd === 1 && p.orig === w.from),
        A = first(Y, w.to),
        B = first(Y, w.from);
      if (!pa || !pb || !A || !B || A.owner !== w.to || B.owner !== w.from) return;
      if (kept.has(w.from) || kept.has(w.to)) {
        line(
          T[w.to].abbr,
          T[w.to].region + '’s ' + Y + ' swap with ' + T[w.from].region + ' is void: one of the picks stayed home under its protection',
        );
        return;
      }
      if (pb.n < pa.n) {
        const o = A.owner;
        A.owner = B.owner;
        B.owner = o;
        line(T[w.to].abbr, T[w.to].region + ' swapped firsts with ' + T[w.from].region + ': No. ' + pa.n + ' for No. ' + pb.n);
      } else
        line(
          T[w.to].abbr,
          T[w.to].region +
            ' kept its own first (No. ' +
            pa.n +
            '); swapping with ' +
            T[w.from].region +
            '’s No. ' +
            pb.n +
            ' wouldn’t help',
        );
    });
  return { assets, swaps: swaps.filter(w => w.yr !== Y), pools: pools.filter(p => p.yr > Y), as, log };
}

// How much a protection takes off a pick's value to the team receiving it (the chance it lands
// inside the protection, from its projected slot, times what's lost when it rolls over).
export function protFactor(slot: number, prot?: number) {
  if (!prot) return 1;
  const p = 1 / (1 + Math.exp((slot - prot - 0.5) / 2.2)); // chance it lands inside
  return 1 - p * 0.55;
}

// Only unencumbered, still-owned firsts can support this game's two-club swap.
export function canOfferSwap(s: any, year: number, a: number, b: number) {
  return (
    [a, b].every(t =>
      s.assets.some(p => p.yr === year && p.rd === 1 && p.orig === t && p.owner === t && !p.prot && !p.pool && !tied(s, p)),
    ) && !(s.swaps || []).some(w => w.yr === year && [w.from, w.to].some(t => t === a || t === b))
  );
}
export function toggleTradePick(s: any, key: string, id: string) {
  const selected = s[key] || [];
  if (selected.includes(id)) return { [key]: selected.filter(x => x !== id), tMsg: null };
  const isSwap = id.startsWith('swap:'),
    asset = s.assets.find(a => a.id === id),
    year = isSwap ? +id.slice(5) : asset?.rd === 1 ? asset.yr : null;
  const out: any = { tkMine: [...s.tkMine], tkTheirs: [...s.tkTheirs], tMsg: null };
  if (year != null)
    for (const k of ['tkMine', 'tkTheirs'])
      out[k] = out[k].filter(x =>
        isSwap ? x !== 'swap:' + year && !s.assets.some(a => a.id === x && a.rd === 1 && a.yr === year) : x !== 'swap:' + year,
      );
  out[key].push(id);
  return out;
}
