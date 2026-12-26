// How a coach shares out a game's 240 minutes (2026-12-24). Before this the best player by overall got 34 minutes, the next
// 33 and so on down a fixed list (34 33 32 30 28 24 20 17 14 6 2), so half a point of overall could be worth eight minutes,
// a team with four good centers played three of them at once and one with a single center never replaced him. Now:
//  • the order still starts from who is best, but a position fills up: a second center rarely starts next to the first,
//    and the fifth guard or third center waits behind someone the lineup needs (POSITION);
//  • minutes follow the gaps: players the coach sees as equal play about the same, a clearly weaker one gives minutes up.
// The slots passed in (Game.ROTATION, the playoff ones, a deep bench, a star's extra minutes) set the shape for a typical team.

export interface RotMan {
  id: number;
  v: number; // how good the coach thinks he is tonight, on the overall scale
  up?: number; // points he's moved up the order without being seen as better (a starter you chose)
  pos: string;
  grp: string;
}
export interface RotPlan {
  order: number[]; // starters first, then the bench by minutes
  minutes: Record<number, number>;
}

const cl = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
// How much of a center, a big man and a guard each position is.
const CENTER: Record<string, number> = { C: 1, FC: 0.6, PF: 0.1 };
const GUARD: Record<string, number> = { PG: 1, SG: 1, G: 1, GF: 0.5 };
// Points of value a crowded position costs the next man there, from minutes already promised to better players at it. NBA
// teams play about 45 minutes a game at center, 62 at the big spots, 99 at guard and 78 on the wing (2025-26 minutes by
// these positions). `start`: a second center in the starting five.
export const POSITION = {
  start: 2.5,
  center: { from: 40, over: 20, cost: 6 },
  big: { from: 74, over: 30, cost: 3 },
  guard: { from: 112, over: 40, cost: 3 },
  wing: { from: 112, over: 40, cost: 3 },
  need: 7, // the pull of a guard or a big man when the lineup has none (at 4 a team without good bigs played 9 minutes with one)
};
// The value of each man in a typical rotation against the average of its top nine (30 real and 30 made-up teams).
const TYPICAL_GAP = [10, 6.5, 3.8, 1, -1.1, -2.7, -4.4, -5.7, -7.2, -8.3, -9.7, -11.7, -13.7];
const gapAt = (i: number) => TYPICAL_GAP[i] ?? TYPICAL_GAP[TYPICAL_GAP.length - 1] - 2 * (i - TYPICAL_GAP.length + 1);
export const SHARE = {
  same: 2, // players within about this many points share minutes (the spread of the smoothing)
  perPoint: 0.5, // minutes gained or lost for each point better or worse than a typical man in his place
  tail: 1.5, // squeezes tiny roles so the bench stays nine or ten deep
  floor: 4, // under this he doesn't play
};

export function rotationPlan(men: RotMan[], slots: number[]): RotPlan {
  const left = men.slice().sort((a, b) => b.v - a.v || a.id - b.id),
    n = left.length,
    order: RotMan[] = [],
    val: number[] = [];
  let center = 0,
    big = 0,
    guard = 0,
    wing = 0;
  for (let i = 0; i < n; i++) {
    const starting = i < 5,
      last = i === 4, // the fifth starter fills what the other four are missing
      noBig = last && !order.some(m => m.grp === 'B'),
      noGuard = last && !order.some(m => m.grp === 'G'),
      benchBig = i === 7 && big < 34,
      benchGuard = i === 7 && guard < 48;
    let at = 0,
      best = -Infinity,
      worth = 0;
    left.forEach((m, k) => {
      if (m.v + (m.up ?? 0) < best - POSITION.need) return;
      const c = CENTER[m.pos] ?? 0,
        g = GUARD[m.pos] ?? 0,
        cost = (r: { from: number; over: number; cost: number }, now: number) => r.cost * cl((now - r.from) / r.over, 0, 1);
      let v = m.v + (m.up ?? 0);
      if (starting && c >= 0.6 && order.some(o => (CENTER[o.pos] ?? 0) >= 0.6)) v -= POSITION.start * c;
      v -= c * cost(POSITION.center, center);
      if (m.grp === 'B') v -= cost(POSITION.big, big);
      if (g) v -= g * cost(POSITION.guard, guard);
      if (m.grp === 'W') v -= cost(POSITION.wing, wing);
      let push = m.up ?? 0; // what moves him up without making him better
      if ((noBig || benchBig) && m.grp === 'B') push += POSITION.need;
      if ((noGuard || benchGuard) && m.grp === 'G') push += POSITION.need;
      v += push - (m.up ?? 0);
      if (v > best) {
        best = v;
        worth = v - push;
        at = k;
      }
    });
    const m = left.splice(at, 1)[0],
      min = slots[i] ?? 0;
    order.push(m);
    val.push(worth);
    center += min * (CENTER[m.pos] ?? 0);
    if (m.grp === 'B') big += min;
    if (m.grp === 'G') guard += min;
    if (m.grp === 'W') wing += min;
  }
  for (let i = n - 2; i >= 0; i--) val[i] = Math.max(val[i], val[i + 1]); // someone put ahead of a better man plays as much as him
  const total = Math.min(240, 48 * n),
    top = Math.max(...slots),
    cap = Math.min(48, Math.max(top + 1, (total / Math.max(1, n)) * 1.15)); // a short bench has to play more
  // Minutes by the slots, shared between players about as good as each other…
  const k9 = Math.min(9, n),
    mean = val.slice(0, k9).reduce((a, b) => a + b, 0) / Math.max(1, k9),
    typ = TYPICAL_GAP.slice(0, k9).reduce((a, b) => a + b, 0) / Math.max(1, k9);
  let mins = val.map(v => {
    let a = 0,
      b = 0,
      c = 0;
    val.forEach((u, j) => {
      const w = Math.exp(-0.5 * ((v - u) / SHARE.same) ** 2);
      a += w * (slots[j] ?? 0);
      c += w * gapAt(j);
      b += w;
    });
    // …then more for one clearly better than a typical man in his place, less for one clearly worse.
    const m = a / b + SHARE.perPoint * cl(v - mean - (c / b - typ), -8, 8);
    return m > 0 ? (m * m) / (m + SHARE.tail) : 0;
  });
  // Fit the game's 240 minutes; nobody over the cap, and a role too small to matter goes to the others.
  for (let it = 0; it < 6; it++) {
    const sum = mins.reduce((a, b) => a + b, 0);
    if (!(sum > 0)) break;
    mins = mins.map(m => Math.min(cap, (m * total) / sum));
    if (it === 2 && n > 8) mins = mins.map((m, i) => (i >= 8 && m < SHARE.floor ? 0 : m));
  }
  const idx = order.map((_, i) => i),
    bench = idx.slice(5).sort((a, b) => mins[b] - mins[a] || a - b),
    minutes: Record<number, number> = {};
  order.forEach((m, i) => (minutes[m.id] = +mins[i].toFixed(1)));
  return { order: [...idx.slice(0, 5), ...bench].map(i => order[i].id), minutes };
}

// The same minutes under a lineup style (2026-12-26). Small ball wants one big man on the floor: each guard and wing in the
// rotation plays up to `more` minutes longer, and the big men furthest down the bench make room, until they have 48 minutes
// between them. Two big men want 96: each big man in the rotation plays up to `more` minutes longer, and the guards and wings
// with the smallest roles make room. Once those minutes are used up the team plays on as it would without a style: nobody
// plays far past his plan for it, and nobody comes off the end of the bench. Before, the styles only swapped men during the
// game, whatever the plan said: small ball took as much from a star center as from the third big man (38 minutes → 23), with
// two big men a 30-minute center played 43 and a backup 38, and the end of the bench made up the rest. Minutes you set by
// hand stay as they are.
export const LINEUP_MINUTES = {
  more: 6, // the most a style adds to anybody's minutes
  top: 40, // …and only up to here
};
export interface StyleMan {
  target: number;
  grp: string;
  manual?: boolean; // minutes set by hand
  limit?: number; // the most he can play tonight
}
export function lineupMinutes(men: StyleMan[], lineup?: string): number[] {
  const t = men.map(m => m.target);
  if (lineup !== 'Small ball' && lineup !== 'Two big men') return t;
  const small = lineup === 'Small ball',
    { more, top } = LINEUP_MINUTES,
    room = (i: number) => Math.min(more, Math.max(0, Math.min(top, men[i].limit ?? top) - t[i])),
    all = men.map((_, i) => i),
    rot = all.filter(i => !men[i].manual && t[i] > 0),
    bigs = rot.filter(i => men[i].grp === 'B'),
    others = rot.filter(i => men[i].grp !== 'B'),
    now = all.reduce((a, i) => a + (men[i].grp === 'B' ? t[i] : 0), 0), // the big men's minutes in the plan
    [up, down] = small ? [others, bigs] : [bigs, others],
    rooms = up.map(room),
    most = rooms.reduce((a, r) => a + r, 0),
    move = Math.min(
      Math.max(0, small ? now - 48 : 96 - now),
      most,
      down.reduce((a, i) => a + t[i], 0),
    );
  if (!(move > 0)) return t;
  up.forEach((i, j) => (t[i] += (move * rooms[j]) / most));
  if (small) {
    let due = move;
    for (const i of down.sort((a, b) => t[a] - t[b])) {
      const m = Math.min(t[i], due);
      t[i] -= m;
      due -= m;
    }
  } else
    for (let k = 0, due = move; k < 4 && due > 0.01; k++) {
      const w = (i: number) => (t[i] > 0 ? Math.max(2, top - t[i]) : 0),
        sum = down.reduce((a, i) => a + w(i), 0),
        ask = due;
      if (!(sum > 0)) break;
      for (const i of down) {
        const m = Math.min(t[i], (ask * w(i)) / sum);
        t[i] -= m;
        due -= m;
      }
    }
  return t;
}
