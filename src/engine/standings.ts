// Who is ahead of whom at the same record. Everything that ranks teams by record asks here: the seeds and the play-in, the
// standings and every "3rd in the West", home court in the Finals, and the draft order. (Until 2026-12-25 a tie always went to
// the team with the lower number in the game's own list, so the same few clubs won every one of them.)
//
// Ties in a conference are broken by the NBA's procedure (2025-26). Two teams: their games against each other, a division
// winner ahead of a team that isn't, the record in their division (if it's the same one), the record in their conference, the
// record against its postseason teams, against the other conference's, and points scored minus points allowed. Three or more:
// division winner, the games among them, division (if all are in one), conference, its postseason teams, point difference.
// When a step separates only some of them, those left level start over among themselves. After all that it's a drawing.
import type { Game } from './Game';

export interface Standings {
  conf: Record<string, number[]>; // each conference, best first
  order: number[]; // the whole league, best first
  place: number[]; // team → its place in that order
}
interface Kept extends Standings {
  sig: number;
}
const kept = new WeakMap<object, Kept>(); // a day's standings, by its list of teams

const pct = (t: any) => (t.w + t.l ? t.w / (t.w + t.l) : 0);
const level = (a: number, b: number) => Math.abs(a - b) < 1e-9;

// A drawing that comes out the same whenever anyone looks: by league, season and team.
export function lot(g: Game, tid: number): number {
  let x = Math.imul(((g.db.seed | 0) ^ Math.imul(g.Y, 0x9e3779b1)) + tid * 7919, 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

export function standings(g: Game, s: any): Standings {
  const T: any[] = s.teams,
    games: any[] = s.games || [],
    sig = T.reduce((a, t) => (Math.imul(a, 31) + t.w * 97 + t.l) | 0, games.length),
    hit = kept.get(T);
  if (hit && hit.sig === sig) return hit;

  // Who beat whom this season, only when there is a tie to break.
  let won: Int16Array | null = null;
  const net = new Array(T.length).fill(0),
    n = T.length,
    beat = (a: number, b: number) => {
      if (!won) {
        won = new Int16Array(n * n);
        for (const x of games) {
          if (x.po || x.h >= n || x.a >= n) continue;
          const home = x.hp > x.ap;
          won[home ? x.h * n + x.a : x.a * n + x.h]++;
          net[x.h] += x.hp - x.ap;
          net[x.a] += x.ap - x.hp;
        }
      }
      return won[a * n + b];
    },
    against = (a: number, them: number[]) => {
      let w = 0,
        l = 0;
      for (const b of them)
        if (b !== a) {
          w += beat(a, b);
          l += beat(b, a);
        }
      return w + l ? w / (w + l) : 0.5;
    };

  const names = [...new Set(T.map(t => t.conf))] as string[],
    inConf: Record<string, number[]> = {},
    post: Record<string, number[]> = {}; // the teams with a top-ten record, ties for tenth included
  names.forEach(c => {
    const l = (inConf[c] = T.filter(t => t.conf === c).map(t => t.tid)),
      tenth = l.map(t => pct(T[t])).sort((a, b) => b - a)[Math.min(9, l.length - 1)];
    post[c] = l.filter(t => pct(T[t]) >= tenth - 1e-9);
  });
  const winners = new Set<number>();
  type Step = (tied: number[]) => ((t: number) => number) | null;
  const conf = (t: number) => T[t].conf,
    other = (t: number) => names.filter(c => c !== conf(t)).flatMap(c => post[c]),
    division: Step = l =>
      l.every(t => T[t].div === T[l[0]].div && conf(t) === conf(l[0]))
        ? t =>
            against(
              t,
              inConf[conf(t)].filter(x => T[x].div === T[t].div),
            )
        : null,
    each: Step = l => t => against(t, l),
    winner: Step = () => t => +winners.has(t),
    own: Step = () => t => against(t, inConf[conf(t)]),
    ownPost: Step = () => t => against(t, post[conf(t)]),
    otherPost: Step = () => t => against(t, other(t)),
    points: Step = () => t => (beat(t, t), net[t]),
    drawing: Step = () => t => lot(g, t);
  const two = [each, winner, division, own, ownPost, otherPost, points, drawing],
    more = [winner, each, division, own, ownPost, points, drawing];
  const settle = (tied: number[]): number[] => {
    if (tied.length < 2) return tied;
    for (const step of tied.length === 2 ? two : more) {
      const by = step(tied);
      if (!by) continue;
      const v = new Map(tied.map(t => [t, by(t)])),
        l = tied.slice().sort((a, b) => v.get(b)! - v.get(a)! || a - b);
      if (level(v.get(l[0])!, v.get(l[l.length - 1])!)) continue;
      const parts: number[][] = [];
      l.forEach((t, i) => (i && level(v.get(t)!, v.get(l[i - 1])!) ? parts[parts.length - 1].push(t) : parts.push([t])));
      return parts.flatMap(settle);
    }
    return tied;
  };
  const rank = (l: number[]): number[] => {
    const by = l.slice().sort((a, b) => pct(T[b]) - pct(T[a]) || a - b),
      parts: number[][] = [];
    by.forEach((t, i) => (i && level(pct(T[t]), pct(T[by[i - 1]])) ? parts[parts.length - 1].push(t) : parts.push([t])));
    return parts.flatMap(p => (p.some(t => T[t].w + T[t].l) ? settle(p) : p)); // nobody has played: the usual order
  };
  // The division winners first: a tie at the top of a division is broken among those teams alone, by the same steps.
  names.forEach(c =>
    [...new Set(inConf[c].map(t => T[t].div))].forEach(d => {
      const l = inConf[c].filter(t => T[t].div === d),
        top = Math.max(...l.map(t => pct(T[t]))),
        first = l.filter(t => level(pct(T[t]), top));
      if (top > 0) winners.add(settle(first)[0]);
    }),
  );
  const out: Kept = { sig, conf: {}, order: [], place: [] };
  names.forEach(c => (out.conf[c] = rank(inConf[c])));
  // The whole league in one list: equal records from the two conferences take turns.
  const at = new Map<number, number>();
  names.forEach(c => {
    let same = 0;
    out.conf[c].forEach((t, i) => at.set(t, (same = i && level(pct(T[t]), pct(T[out.conf[c][i - 1]])) ? same + 1 : 0)));
  });
  out.order = T.map(t => t.tid).sort((a, b) =>
    level(pct(T[a]), pct(T[b])) ? at.get(a)! - at.get(b)! || lot(g, b) - lot(g, a) || a - b : pct(T[b]) - pct(T[a]),
  );
  out.order.forEach((t, i) => (out.place[t] = i));
  kept.set(T, out);
  return out;
}

// Teams in the order of the standings, for lists of their own (a division, a page).
export const byRecord = (g: Game, s: any) => {
  const at = standings(g, s).place;
  return (a: { tid: number }, b: { tid: number }) => at[a.tid] - at[b.tid];
};

// The draft order, worst record first. The league draws among teams with the same record, and in the second round they pick
// the other way round.
export const worstFirst =
  (g: Game, s: any, round = 1) =>
  (a: number, b: number) => {
    const d = pct(s.teams[a]) - pct(s.teams[b]);
    return level(d, 0) ? (round === 2 ? lot(g, b) - lot(g, a) : lot(g, a) - lot(g, b)) || a - b : d;
  };

// Home court in the Finals: the better record, then the games between the two, then point difference.
export function finalsHome(g: Game, s: any, a: number, b: number): number {
  const d = pct(s.teams[a]) - pct(s.teams[b]);
  if (!level(d, 0)) return d > 0 ? a : b;
  let won = 0,
    net = 0;
  for (const x of s.games || []) {
    if (x.po) continue;
    const m = x.hp - x.ap;
    if (x.h === a || x.a === a) net += x.h === a ? m : -m;
    if (x.h === b || x.a === b) net -= x.h === b ? m : -m;
    if ((x.h === a && x.a === b) || (x.h === b && x.a === a)) won += m > 0 === (x.h === a) ? 1 : -1;
  }
  return (won || net || lot(g, a) - lot(g, b)) > 0 ? a : b;
}
