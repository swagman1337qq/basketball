// The draft picks of leagues with real players: who really owns them on opening night of 2026-27 (data/realPicks.ts,
// docs/REAL_PICKS.md), as this game's picks and pools (pickPools.ts). Drafts join the league as the trading horizon reaches
// them (Game.ensureAssets), up to 2033; after that every team has its own again. s.realPicks marks a league made with them.
import { PICK_CONDS, PICK_POOLS, PICKS_TRADED, type AltCode, type CondCode } from '../data/realPicks';
import { SEAT_TID } from '../data/realTeams';
import { pickKey, type Alt, type PickPool, type PoolStep } from './pickPools';
import { lostPick } from './pickRules';

const tidOf = (code: string) => {
  const t = SEAT_TID[code];
  if (t == null) throw Error('Unknown team ' + code);
  return t;
};
const keyOf = (k: string) => {
  const [yr, rd, code] = k.split('-');
  return yr + '-' + rd + '-' + tidOf(code);
};
const altOf = (x: AltCode): Alt => ({
  pick: keyOf(x.pick),
  ...(x.top ? { top: x.top } : {}),
  ...(x.alt ? { alt: x.alt.map(altOf) } : {}),
  ...(x.from ? { from: keyOf(x.from) } : {}),
  ...(x.home ? { home: true } : {}),
});
// A condition on a pick or a share, as the asset's own fields.
const condOf = (c?: CondCode) =>
  !c
    ? {}
    : c.top != null
      ? { prot: c.top, ...(c.to ? { by: tidOf(c.to) } : {}), alt: (c.alt || []).map(altOf) }
      : { over: c.over, overTo: tidOf(c.to!) };

function build() {
  const byYear = new Map<number, any[]>(),
    pools: PickPool[] = [],
    done = new Set<string>(),
    add = (a: any) => {
      const list = byYear.get(a.yr) || [];
      byYear.set(a.yr, [...list, a]);
    },
    isPick = (x: string) => x === x.toUpperCase();
  for (const c of PICK_POOLS) {
    const id = c.yr + '-' + c.rd + '-p' + pools.filter(p => p.yr === c.yr && p.rd === c.rd).length,
      owners: number[] = [],
      teams: number[] = [],
      steps = c.rule.split(';').map((step): PoolStep => {
        const [picks, shares] = step.split(':').map(x => x.trim().split(' '));
        return [
          picks.map(x => (isPick(x) ? teams[teams.push(tidOf(x)) - 1] : x)),
          shares.map(x => (isPick(x) ? owners.push(tidOf(x)) - 1 : x)),
        ];
      });
    pools.push({
      id,
      yr: c.yr,
      rd: c.rd,
      steps,
      ...(c.in
        ? {
            in: Object.entries(c.in).map(([code, h]) => ({
              orig: tidOf(code),
              at: h.at,
              ...(h.top != null ? { top: h.top } : { over: h.over }),
              ...(h.to ? { to: tidOf(h.to) } : {}),
              ...(h.for != null ? { for: h.for } : {}),
              ...(h.alt ? { alt: h.alt.map(altOf) } : {}),
            })),
          }
        : {}),
      ...(c.lose ? { lose: Object.fromEntries(Object.entries(c.lose).map(([code, at]) => [tidOf(code), at])) } : {}),
    });
    teams.forEach((orig, at) => {
      done.add(c.yr + '-' + c.rd + '-' + orig);
      add({ id: id + '.' + at, yr: c.yr, rd: c.rd, orig, owner: owners[at], pool: id, at, ...condOf(c.out?.[at]) });
    });
  }
  const single = (yr: number, rd: number, code: string, owner: string) => {
    const orig = tidOf(code),
      id = yr + '-' + rd + '-' + orig;
    if (done.has(id)) return;
    done.add(id);
    add({ id, yr, rd, orig, owner: tidOf(owner), ...condOf(PICK_CONDS[yr + '-' + rd + '-' + code]) });
  };
  for (const [yr, rd, picks] of PICKS_TRADED)
    for (const x of picks.split(' ')) {
      const [from, to] = x.split('>');
      single(yr, rd, from, to);
    }
  for (const yr of new Set(PICKS_TRADED.map(x => x[0])))
    for (const rd of [1, 2]) for (const code of Object.keys(SEAT_TID)) single(yr, rd, code, code);
  return { byYear, pools };
}
let REAL: ReturnType<typeof build> | null = null;
const real = () => (REAL = REAL || build());
export const realPools = (): PickPool[] => structuredClone(real().pools);
export const realPickYears = (): number[] => [...real().byYear.keys()].sort();

// The picks of draft `yr` a league doesn't have yet (`have`: the ones it has, by pickKey): the real owners in a league made with
// the real picks, else each team its own. A first the league took away (pickRules.ts lostPick) is never made, and one that was
// traded before its draft joined goes to its new owner (s.movedPicks, realTrades.ts).
export function newPicks(s: any, isReal: boolean, yr: number, teams: { tid: number }[], have = new Set<string>()): any[] {
  const out: any[] = [],
    push = (a: any) => {
      const k = pickKey(a);
      if (have.has(k) || (a.rd === 1 && lostPick(s, yr, a.orig))) return;
      have.add(k);
      if (s?.movedPicks?.[a.id] != null) a.owner = s.movedPicks[a.id];
      out.push(a);
    };
  if (isReal) (real().byYear.get(yr) || []).forEach(a => push({ ...a }));
  teams.forEach(t => [1, 2].forEach(rd => push({ id: yr + '-' + rd + '-' + t.tid, yr, rd, orig: t.tid, owner: t.tid })));
  return isReal ? out.sort((a, b) => a.rd - b.rd) : out;
}
