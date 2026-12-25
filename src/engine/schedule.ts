// The regular season's games and days, built the way the NBA builds its own (2026-12-25, the user's wish).
//
// Who plays whom: every team of the other conference twice, home and away; the rest of the 82 games in the conference, spread
// evenly, with the extra ones against division rivals first. With 30 teams that is the NBA's formula: four games against each
// of 4 division rivals and of 6 other conference teams, three against the last 4, two against the other conference's 15:
// 52 of 82 in the conference. 41 at home, 41 away.
//
// When: two games on opening night; none on Thanksgiving, on Christmas Eve, in the All-Star break (the Friday before the third
// Sunday in February to the Wednesday after) and on the day before the last; five on Christmas Day; more on Wednesdays and
// Fridays than on Thursdays; everybody on the last day. No team plays three days in a row or four games in five days. It has
// about 15 back-to-backs, and goes on road trips instead of flying home after every game.
//
// The weights below were fitted to the NBA's five seasons from 2021-22 to 2025-26 (docs/FEATURE_MAP.md, "Schedule").
// Test: scripts/schedule.mts.
import { cityLL } from '../data/geo';

export interface Club {
  conf: string;
  div: string;
  region?: string;
}
export type Match = [home: number, away: number];
type Rnd = () => number;

const GAMES = 82;
export const LAST_DAY = 173; // counted from opening night, October 21: April 12, or 11 in a leap year

const shuffle = <T>(a: T[], rnd: Rnd): T[] => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// ── Dates ───────────────────────────────────────────────────────────────────────
// A date of the season that ends in Y, counted in days from opening night. month: 0 = January.
export const seasonDay = (Y: number, month: number, date: number) =>
  Math.round((Date.UTC(month < 8 ? Y : Y - 1, month, date) - Date.UTC(Y - 1, 9, 21)) / 864e5);
const weekday = (Y: number, day: number) => new Date(Date.UTC(Y - 1, 9, 21 + day)).getUTCDay();
// The k-th such weekday of a month (0 = Sunday), as a day of the season.
const nth = (Y: number, month: number, wd: number, k: number) => {
  const first = seasonDay(Y, month, 1);
  return first + ((wd - weekday(Y, first) + 7) % 7) + 7 * (k - 1);
};
export const allStarSunday = (Y: number) => nth(Y, 1, 0, 3);
// Why nobody plays on a day of the season; '' when there are games.
export function dayOff(Y: number, day: number): string {
  const star = allStarSunday(Y);
  return day === nth(Y, 10, 4, 4)
    ? 'Thanksgiving'
    : day === seasonDay(Y, 11, 24)
      ? 'Christmas Eve'
      : day === star
        ? 'All-Star Game'
        : day >= star - 2 && day <= star + 3
          ? 'All-Star break'
          : day === LAST_DAY - 1
            ? 'League day off'
            : '';
}
const PER_WEEKDAY = [7.7, 8, 6.1, 9.4, 5.3, 9.3, 6.9]; // the NBA's games a day, Sunday to Saturday

// ── Who plays whom ──────────────────────────────────────────────────────────────
// How often each pair of teams meets, as an n × n table. A league that can't play two games across and at least two inside
// (more than 42 teams, or not two conferences) spreads all 82 evenly.
function meetings(teams: Club[], rnd: Rnd): Int8Array {
  const n = teams.length,
    M = new Int8Array(n * n).fill(2),
    all = teams.map((_, t) => t),
    confs = [...new Set(teams.map(t => t.conf))].map(c => all.filter(t => teams[t].conf === c)),
    inside = (own: number[]) => GAMES - 2 * (n - own.length),
    split = confs.length === 2 && confs.every(own => inside(own) >= 2 * (own.length - 1));
  for (const own of split ? confs : [all]) {
    const m = own.length,
      total = split ? inside(own) : GAMES,
      each = Math.floor(total / (m - 1)),
      more = total - each * (m - 1); // so many opponents get one game more
    shuffle(own, rnd);
    // Start from a ring in which everybody has `more` of them, then trade partners two pairs at a time (nobody's number
    // changes): toward division rivals, and otherwise as evenly over the other divisions as it goes.
    const rival = own.map(t => teams[t].div),
      names = [...new Set(rival)],
      div = rival.map(d => names.indexOf(d)),
      extra = new Uint8Array(m * m),
      from = new Int8Array(m * names.length), // team × division: extra games against it
      pairs: Match[] = [];
    const set = (a: number, b: number, on: number) => {
      extra[a * m + b] = extra[b * m + a] = on;
      from[a * names.length + div[b]] += on ? 1 : -1;
      from[b * names.length + div[a]] += on ? 1 : -1;
    };
    for (let k = 1; k <= more / 2; k++) for (let i = 0; i < m; i++) pairs.push([i, (i + k) % m]);
    if (more % 2) for (let i = 0; i < m / 2; i++) pairs.push([i, i + m / 2]);
    pairs.forEach(([a, b]) => set(a, b, 1));
    const worth = (a: number, b: number) =>
      div[a] === div[b] ? 10 : -0.5 * (from[a * names.length + div[b]] + from[b * names.length + div[a]]);
    for (let i = 0; i < 6000 && pairs.length > 1; i++) {
      const p = Math.floor(rnd() * pairs.length),
        q = Math.floor(rnd() * pairs.length),
        [a, b] = pairs[p],
        [c, d] = rnd() < 0.5 ? pairs[q] : [pairs[q][1], pairs[q][0]];
      if (a === c || a === d || b === c || b === d || extra[a * m + c] || extra[b * m + d]) continue;
      const gain = worth(a, c) + worth(b, d) - worth(a, b) - worth(c, d);
      if (gain < 0 && rnd() > Math.exp(gain / (i < 4000 ? 1 : 0.1))) continue;
      set(a, b, 0);
      set(c, d, 0);
      set(a, c, 1);
      set(b, d, 1);
      pairs[p] = [a, c];
      pairs[q] = [b, d];
    }
    own.forEach((a, i) => own.forEach((b, j) => (M[a * n + b] = i === j ? 0 : each + extra[i * m + j])));
  }
  return M;
}

// The games, half of each pair's at either place. Pairs with an odd number go round in circles, each team hosting the next one's
// odd game, so everybody hosts as many as it plays away.
function fixtures(n: number, M: Int8Array, rnd: Rnd): Match[] {
  const games: Match[] = [],
    odd = Array.from({ length: n }, () => new Set<number>());
  for (let a = 0; a < n; a++)
    for (let b = a + 1; b < n; b++) {
      for (let k = 0; k < M[a * n + b] >> 1; k++) games.push([a, b], [b, a]);
      if (M[a * n + b] % 2) {
        odd[a].add(b);
        odd[b].add(a);
      }
    }
  for (let start = 0; start < n; start++)
    while (odd[start].size) {
      let a = start;
      do {
        const next = [...odd[a]][Math.floor(rnd() * odd[a].size)];
        odd[a].delete(next);
        odd[next].delete(a);
        games.push([a, next]);
        a = next;
      } while (a !== start);
    }
  return games;
}

// ── When ────────────────────────────────────────────────────────────────────────
const STEPS = 200; // tries per game of the schedule
const COST = {
  gap: [0, 0, 0, 0.35, 1.2, 3, 5, 7, 9, 11, 14], // days from one game to the next (one: a back-to-back, counted below)
  run: [0, 0, 0, 0.05, 0.2, 0.4, 0.8, 1.6, 4, 8], // games in a row at home, or on the road; 5 for each one more
  miles: 2.2, // a thousand miles
  milesB2B: 3.6, // the same between two days
  homeB2B: 0.9, // two home games on two days
  again: 2.5, // the same opponent twice running
  series: -3, // the same, but both games in one building within three days (a trip saved)
  five: 1.5, // five games in seven days
  late: 2, // a first game later than the third day, for each day
  ahead: 0.03, // a team's games more or fewer than the league's by that day, squared, for each game
  b2b: 14.4, // back-to-backs a team should have
  b2bOff: 0.4, // for each one more or fewer, squared
  day: 0.3, // for each game more or fewer than the day should have, squared
  holiday: 3, // the same on Christmas Day
};
// Miles between two cities, in thousands, at most three (a team in Berlin isn't in every road trip's way).
const thousandMiles = ([a, b]: [number, number], [c, d]: [number, number]) => {
  const r = Math.PI / 180,
    h = Math.sin(((c - a) * r) / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin(((d - b) * r) / 2) ** 2;
  return Math.min(3, 7.918 * Math.asin(Math.sqrt(h)));
};
// The four days before a game and the four after it, a bit each: would it be the third game in three days or the fourth in five?
const TIGHT = Uint8Array.from({ length: 512 }, (_, bits) => {
  const on = (i: number) => (i === 4 ? 1 : (bits >> i) & 1);
  for (let i = 0; i < 7; i++) if (i <= 4 && i + 2 >= 4 && on(i) + on(i + 1) + on(i + 2) === 3) return 1;
  for (let i = 0; i < 5; i++) if (on(i) + on(i + 1) + on(i + 2) + on(i + 3) + on(i + 4) >= 4) return 1;
  return 0;
});

// Every game gets a day: first the least bad one, then by annealing: single games move, or two trade days, and a change for the
// worse is taken less and less often. `opener` hosts on opening night (last season's champion).
function calendar(teams: Club[], games: Match[], Y: number, rnd: Rnd, opener?: number): Match[][] {
  const n = teams.length,
    N = games.length,
    D = LAST_DAY + 1,
    PAD = 8, // so the days before opening night have bits too (empty ones)
    W = (D + 2 * PAD + 31) >> 5,
    home = Int16Array.from(games, g => g[0]),
    away = Int16Array.from(games, g => g[1]);
  const at = teams.map(t => cityLL(t.region) || ([39.8, -98.6] as [number, number])),
    trip = new Float64Array(n * n),
    rush = new Float64Array(n * n);
  for (let a = 0; a < n; a++)
    for (let b = 0; b < n; b++) {
      const k = thousandMiles(at[a], at[b]);
      trip[a * n + b] = k * COST.miles;
      rush[a * n + b] = k * COST.milesB2B;
    }

  const day = new Int16Array(N).fill(-1),
    count = new Int16Array(D),
    busy = new Int32Array(n * W), // a team's days with a game, a bit each
    site = new Int8Array(n * D), // where it plays that day, and whom
    foe = new Int8Array(n * D);
  const flip = (g: number, d: number) => {
    const w = (d + PAD) >> 5,
      bit = 1 << ((d + PAD) & 31);
    busy[home[g] * W + w] ^= bit;
    busy[away[g] * W + w] ^= bit;
  };
  const put = (g: number, d: number) => {
    const h = home[g],
      a = away[g];
    flip(g, d);
    site[h * D + d] = site[a * D + d] = h;
    foe[h * D + d] = a;
    foe[a * D + d] = h;
    day[g] = d;
    count[d]++;
  };
  const take = (g: number) => {
    flip(g, day[g]);
    count[day[g]]--;
  };
  const plays = (t: number, d: number) => (busy[t * W + ((d + PAD) >> 5)] >>> ((d + PAD) & 31)) & 1;
  const around = (t: number, d: number) => {
    const from = d + PAD - 4,
      w = t * W + (from >> 5),
      s = from & 31;
    return ((busy[w] >>> s) | (s > 23 ? busy[w + 1] << (32 - s) : 0)) & 511; // its days d − 4 to d + 4
  };
  const rested = (t: number, d: number) => !TIGHT[around(t, d)];
  // Could the team play on day d, once its game on day `not` is gone?
  const fits = (t: number, d: number, not: number) => {
    let bits = around(t, d);
    if (bits & 16) return false;
    if (not >= d - 4 && not <= d + 4) bits &= ~(1 << (not - d + 4));
    return !TIGHT[bits];
  };

  // Opening night and the last day are set first.
  const loose = shuffle(
      games.map((_, g) => g),
      rnd,
    ),
    fix = (g: number, d: number) => {
      put(g, d);
      loose.splice(loose.indexOf(g), 1);
    },
    near = (g: number) => (teams[home[g]].div === teams[away[g]].div ? 0 : teams[home[g]].conf === teams[away[g]].conf ? 1 : 2);
  for (const t of shuffle(
    teams.map((_, i) => i),
    rnd,
  ))
    if (!plays(t, LAST_DAY)) {
      const mine = loose.filter(g => (home[g] === t || away[g] === t) && !plays(home[g], LAST_DAY) && !plays(away[g], LAST_DAY));
      fix(mine.sort((a, b) => near(a) - near(b))[0], LAST_DAY);
    }
  fix((opener == null ? undefined : loose.find(g => home[g] === opener)) ?? loose[0], 0);
  fix(
    loose.find(g => !plays(home[g], 0) && !plays(away[g], 0))!,
    0,
  );

  const xmas = seasonDay(Y, 11, 25),
    open = Array.from({ length: LAST_DAY - 1 }, (_, i) => i + 1).filter(d => !dayOff(Y, d)),
    want = new Float64Array(D),
    weight = new Float64Array(D).fill(COST.day);
  open.forEach(d => (want[d] = d === 1 ? 12 : d === xmas ? 5 : PER_WEEKDAY[weekday(Y, d)]));
  {
    const k = loose.length / open.reduce((a, d) => a + want[d], 0);
    open.forEach(d => (want[d] *= k));
    want[xmas] = Math.round(n / 6);
    weight[xmas] = COST.holiday;
  }
  const dayCost = (d: number) => weight[d] * (count[d] - want[d]) ** 2,
    pace = new Float64Array(D); // games a team has played before that day, on average
  for (let d = 1; d < D; d++) pace[d] = pace[d - 1] + (2 / n) * (want[d - 1] || count[d - 1]);
  for (const g of loose) {
    let best = -1,
      least = Infinity;
    for (const d of open) {
      if (plays(home[g], d) || plays(away[g], d)) continue;
      const c = count[d] - want[d] + 2 * rnd() + (fits(home[g], d, -1) ? 0 : 25) + (fits(away[g], d, -1) ? 0 : 25);
      if (c < least) {
        least = c;
        best = d;
      }
    }
    put(g, best);
  }

  // What a team's season costs.
  const GAP = Float64Array.from({ length: D }, (_, i) => COST.gap[Math.min(i, COST.gap.length - 1)]),
    RUN = Float64Array.from({ length: GAMES + 1 }, (_, i) => COST.run[i] ?? COST.run[9] + 5 * (i - 9));
  const cost = (t: number) => {
    let c = 0,
      d1 = -1, // the last game's day, and the ones before it
      d2 = -9,
      d3 = -9,
      d4 = -9,
      was = t, // where the last game was, and against whom
      whom = -1,
      run = 0,
      b2b = 0,
      played = 0;
    for (let k = 0; k < W; k++)
      for (let bits = busy[t * W + k]; bits; bits &= bits - 1) {
        const d = (k << 5) + 31 - Math.clz32(bits & -bits) - PAD,
          here = site[t * D + d],
          foeNow = foe[t * D + d],
          ahead = played++ - pace[d];
        c += COST.ahead * ahead * ahead;
        if (d1 < 0) {
          c += trip[was * n + here] + (d > 2 ? (d - 2) * COST.late : 0);
          run = 1;
        } else {
          const gap = d - d1;
          if (gap === 1) {
            b2b++;
            c += rush[was * n + here];
            if (here === t && was === t) c += COST.homeB2B;
            if (d - d2 === 2) c += 40;
          } else c += trip[was * n + here] + GAP[gap];
          if (d - d3 <= 4) c += 12;
          if (d - d4 <= 6) c += COST.five;
          if (foeNow === whom) c += gap <= 3 && here === was ? COST.series : COST.again;
          if ((here === t) === (was === t)) run++;
          else {
            c += RUN[run];
            run = 1;
          }
        }
        d4 = d3;
        d3 = d2;
        d2 = d1;
        d1 = d;
        was = here;
        whom = foeNow;
      }
    return c + RUN[run] + trip[was * n + t] + COST.b2bOff * (b2b - COST.b2b) ** 2;
  };
  const now = Float64Array.from(teams, (_, t) => cost(t)),
    mine = teams.map((_, t) => loose.filter(g => home[g] === t || away[g] === t)),
    back = games.map((_, g) => mine[home[g]].filter(q => home[q] === away[g] && away[q] === home[g])); // the return games
  const steps = STEPS * N,
    HOT = 3,
    COLD = 0.2,
    cool = (COLD / HOT) ** (1 / steps),
    who = [0, 0, 0],
    next = [0, 0, 0],
    pick = (a: number[]) => a[Math.floor(rnd() * a.length)];
  // The first placement can leave a team with three games in three days. The moves below never make such a thing, and get rid of
  // it early on; if one is still there at the end, they go on until it's gone.
  const worn = () => loose.some(g => !rested(home[g], day[g]) || !rested(away[g], day[g]));
  for (let i = 0, temp = HOT; i < steps || (i < 4 * steps && (i % 1000 || worn())); i++) {
    if (i < steps) temp *= cool;
    const g = pick(loose),
      h = home[g],
      a = away[g],
      d = day[g],
      kind = rnd();
    let q = -1, // the game it trades days with
      e: number,
      k = 2;
    who[0] = h;
    who[1] = a;
    if (kind < 0.55) {
      e = kind < 0.25 ? d + (rnd() < 0.5 ? -1 : 1) * (1 + Math.floor(rnd() * 6)) : pick(open);
      if (e < 1 || e === d || !want[e] || !fits(h, e, d) || !fits(a, e, d)) continue;
    } else {
      // With the return game home and away change places; with another game of one of the two, that team keeps its days.
      const t = rnd() < 0.5 ? h : a;
      q = kind < 0.7 ? pick(back[g]) : pick(mine[t]);
      if (q == null || day[q] === d) continue;
      e = day[q];
      const u = t === h ? a : h,
        v = home[q] === t ? away[q] : home[q];
      if (u !== v && kind >= 0.7) {
        if (!fits(u, e, d) || !fits(v, d, e)) continue;
        who[k++] = v;
      }
    }
    let diff = q < 0 ? -dayCost(d) - dayCost(e) : 0;
    take(g);
    if (q >= 0) {
      take(q);
      put(q, d);
    }
    put(g, e);
    if (q < 0) diff += dayCost(d) + dayCost(e);
    for (let j = 0; j < k; j++) diff += (next[j] = cost(who[j])) - now[who[j]];
    if (diff <= 0 || rnd() < Math.exp(-diff / temp)) for (let j = 0; j < k; j++) now[who[j]] = next[j];
    else {
      take(g);
      if (q >= 0) {
        take(q);
        put(q, e);
      }
      put(g, d);
    }
  }
  const days: Match[][] = Array.from({ length: D }, () => []);
  games.forEach((g, i) => days[day[i]].push(g));
  days[0].sort((a, b) => +(b[0] === opener) - +(a[0] === opener));
  return days;
}

// A season's schedule: for each day from opening night on, its games as [home, away]. teams: by their number in the league.
export function seasonSchedule(teams: Club[], Y: number, rnd: Rnd, opener?: number): Match[][] {
  return calendar(teams, fixtures(teams.length, meetings(teams, rnd), rnd), Y, rnd, opener);
}

// 82 rounds in which everybody plays: the first version's saves, whose seasons had no dates (Game.migrateV1).
export function rounds(n: number, rnd: Rnd): Match[][] {
  const ids = shuffle(
      Array.from({ length: n }, (_, i) => i),
      rnd,
    ),
    circle: Match[][] = [],
    M = new Int8Array(n * n);
  for (let r = 0; r < n - 1; r++) {
    circle.push(Array.from({ length: n / 2 }, (_, i) => [ids[i], ids[n - 1 - i]]));
    ids.splice(1, 0, ids.pop()!);
  }
  const all = Array.from({ length: GAMES }, (_, r) => circle[r % circle.length]),
    pair = (a: number, b: number) => Math.min(a, b) * n + Math.max(a, b),
    left = new Map<number, Match[]>(); // each pair's games, home and away already settled
  all.flat().forEach(([a, b]) => {
    M[a * n + b]++;
    M[b * n + a]++;
  });
  fixtures(n, M, rnd).forEach(g => left.set(pair(...g), [...(left.get(pair(...g)) || []), g]));
  return all.map(day => day.map(([a, b]) => left.get(pair(a, b))!.pop()!));
}
