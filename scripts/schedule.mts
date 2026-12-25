// The season's schedule (engine/schedule.ts, 2026-12-25), built like the NBA's: who meets how often, home and away, the days
// without games, rest, trips, every league size, and how leagues from before get it. The ranges are the NBA's from 2021-22 to
// 2025-26, a little wider.
// Run: npx tsx scripts/schedule.mts
import assert from 'node:assert/strict';
import { allStarDay } from '../src/engine/allStar';
import { Game } from '../src/engine/Game';
import { mulberry32 } from '../src/engine/rng';
import { allStarSunday, dayOff, LAST_DAY, rounds, seasonDay, seasonSchedule, type Club, type Match } from '../src/engine/schedule';

const range = (a: number[]) => [Math.min(...a), Math.max(...a)],
  mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
// Every team's games in order (its day, whom, at home?), after checking that nobody plays twice a day or on a day off.
function seasons(n: number, days: Match[][], Y?: number) {
  const of: { day: number; foe: number; home: boolean }[][] = Array.from({ length: n }, () => []);
  days.forEach((games, day) => {
    const busy = games.flat();
    assert.equal(new Set(busy).size, busy.length, 'one game a day each');
    if (Y && dayOff(Y, day)) assert.equal(games.length, 0, 'nobody plays: ' + dayOff(Y, day));
    games.forEach(([h, a]) => {
      of[h].push({ day, foe: a, home: true });
      of[a].push({ day, foe: h, home: false });
    });
  });
  of.forEach((v, t) => {
    assert.equal(v.length, 82, 'team ' + t);
    assert.equal(v.filter(x => x.home).length, 41, 'team ' + t + ' at home');
  });
  return of;
}
const backToBacks = (v: { day: number }[]) => v.filter((x, i) => v[i + 1]?.day === x.day + 1).length;
function rested(of: { day: number }[][]) {
  for (const v of of)
    v.forEach((x, i) => {
      assert.ok(!(v[i + 2]?.day <= x.day + 2), 'three days in a row');
      assert.ok(!(v[i + 3]?.day <= x.day + 4), 'four games in five days');
    });
}

// ── The dates of 2026-27 ──
const on = (day: number) => new Date(Date.UTC(2026, 9, 21 + day)).toISOString().slice(0, 10);
assert.equal(on(allStarSunday(2027)), '2027-02-21'); // the NBA's date, in Phoenix
assert.equal(on(LAST_DAY), '2027-04-12');
assert.equal(on(seasonDay(2027, 0, 1)), '2027-01-01');
assert.deepEqual(
  Array.from({ length: LAST_DAY + 1 }, (_, d) => d)
    .filter(d => dayOff(2027, d))
    .map(d => on(d).slice(5) + ' ' + dayOff(2027, d)),
  [
    '11-26 Thanksgiving',
    '12-24 Christmas Eve',
    '02-19 All-Star break',
    '02-20 All-Star break',
    '02-21 All-Star Game',
    '02-22 All-Star break',
    '02-23 All-Star break',
    '02-24 All-Star break',
    '04-11 League day off',
  ],
);

// ── 30 teams: the NBA's formula and its rhythm ──
const league: any = Game.create(919, [0]),
  T: Club[] = league.state.teams;
for (let i = 0; i < 6; i++) {
  const Y = 2027 + i,
    days = seasonSchedule(T, Y, mulberry32(50 + i), 7 * (i % 4)),
    of = seasons(30, days, Y);
  assert.equal(days.length, LAST_DAY + 1);
  rested(of);
  of.forEach((v, t) => {
    const met = T.map((_, u) => v.filter(x => x.foe === u)),
      times = (f: (u: Club) => boolean) =>
        T.flatMap((u, k) => (k !== t && f(u) ? [met[k].length] : []))
          .sort()
          .join('');
    assert.equal(times(u => u.div === T[t].div), '4444'); // prettier-ignore
    assert.equal(
      times(u => u.conf === T[t].conf && u.div !== T[t].div),
      '3333444444',
    );
    assert.equal(
      times(u => u.conf !== T[t].conf),
      '2'.repeat(15),
    );
    met.forEach(g => assert.ok(Math.abs(2 * g.filter(x => x.home).length - g.length) <= 1, 'home and away take turns'));
  });
  assert.equal(days[0].length, 2, 'opening night');
  assert.equal(days[0][0][0], 7 * (i % 4), 'the champion hosts it');
  assert.equal(days[LAST_DAY].length, 15, 'everybody plays on the last day');
  const xmas = days[seasonDay(Y, 11, 25)].length;
  assert.ok(xmas >= 4 && xmas <= 7, xmas + ' games on Christmas Day');
  assert.ok(of.every(v => v[0].day <= 5));

  const b2b = of.map(backToBacks),
    gaps = of.flatMap(v => v.slice(1).map((x, k) => x.day - v[k].day)),
    share = (k: number) => gaps.filter(g => g === k).length / gaps.length;
  assert.ok(range(b2b)[0] >= 10 && range(b2b)[1] <= 18, 'back-to-backs ' + range(b2b));
  assert.ok(mean(b2b) > 13 && mean(b2b) < 15.5, 'back-to-backs ' + mean(b2b));
  assert.ok(share(2) > 0.55 && share(2) < 0.68 && share(3) > 0.12 && share(3) < 0.21, 'every other day ' + share(2) + ', ' + share(3));
  assert.ok(gaps.filter(g => g > 5).length <= 32, 'long rests only over the All-Star break');
  // Home and road games come in stretches of two or three, never endless.
  const runs = of.flatMap(v => {
    const out: number[] = [];
    v.forEach((x, k) => (k && v[k - 1].home === x.home ? out[out.length - 1]++ : out.push(1)));
    return out;
  });
  assert.ok(mean(runs) > 2 && mean(runs) < 2.8 && Math.max(...runs) <= 10, 'stretches ' + mean(runs) + ', longest ' + Math.max(...runs));
  // Nobody gets far ahead of the others, and Wednesdays and Fridays are the busy nights.
  const played = T.map(() => 0);
  let apart = 0;
  days.forEach(games => {
    games.flat().forEach(t => played[t]++);
    apart = Math.max(apart, Math.max(...played) - Math.min(...played));
  });
  assert.ok(apart <= 7, 'games played ' + apart + ' apart');
  const night = (wd: number) => mean(days.flatMap((g, d) => (d > 1 && d < LAST_DAY && g.length && new Date(Date.UTC(Y - 1, 9, 21 + d)).getUTCDay() === wd ? [g.length] : []))); // prettier-ignore
  assert.ok(Math.min(night(3), night(5)) > Math.max(night(2), night(4)) + 1.5, 'Wednesday and Friday');
}
// The same luck gives the same schedule.
assert.deepEqual(seasonSchedule(T, 2027, mulberry32(3)), seasonSchedule(T, 2027, mulberry32(3)));

// ── Every other league size, with divisions as uneven as an expansion can leave them ──
const DIVS: Record<string, string[]> = { East: ['Atlantic', 'Central', 'Southeast'], West: ['Northwest', 'Pacific', 'Southwest'] };
for (let n = 20; n <= 40; n += n === 28 ? 4 : 2) {
  const half = n / 2,
    clubs: Club[] = Array.from({ length: n }, (_, t) => {
      const conf = t < half ? 'East' : 'West',
        i = t % half;
      return { conf, div: DIVS[conf][i < 3 ? 0 : i < 3 + Math.ceil((half - 3) / 2) ? 1 : 2] };
    }),
    of = seasons(n, seasonSchedule(clubs, 2030, mulberry32(n)), 2030);
  rested(of);
  of.forEach((v, t) =>
    clubs.forEach((c, u) => {
      const k = v.filter(x => x.foe === u).length;
      if (c.conf !== clubs[t].conf) assert.equal(k, 2, n + ' teams');
      else if (u !== t) assert.ok(k >= 2 && k <= 7, n + ' teams: ' + k);
    }),
  );
  assert.ok(
    of.map(backToBacks).every(k => k >= 9 && k <= 19),
    n + ' teams: ' + range(of.map(backToBacks)),
  );
}
// Uneven conferences, or none at all: still 82 games, 41 at home.
for (const conf of [(t: number) => (t < 16 ? 'East' : 'West'), () => 'All'])
  rested(seasons(30, seasonSchedule(Array.from({ length: 30 }, (_, t) => ({ conf: conf(t), div: 'D' + (t % 5) })), 2031, mulberry32(8)), 2031)); // prettier-ignore
for (const n of [20, 30, 32]) {
  const days = rounds(n, mulberry32(n)); // the first version's saves
  assert.ok(days.length === 82 && days.every(games => games.length === n / 2));
  seasons(n, days);
}

// ── In a league ──
assert.equal(league.db.calendarV, 2);
assert.equal(league.dateOf(allStarDay(league)).getDate(), 21);
assert.equal(league.db.days[allStarDay(league)].length, 0);
// One from before keeps its schedule once the season has begun; before the first game it gets the new one.
const old = structuredClone(league.toSave()),
  oldDays = Array.from({ length: 174 }, (_, d) => (d % 2 ? [] : [[0, 1]]));
Object.assign(old.db, { calendarV: 1, days: oldDays });
const fresh = Game.load(structuredClone(old));
assert.equal(fresh.db.calendarV, 2);
rested(seasons(30, fresh.db.days, 2027));
old.state.phase = 'regular';
old.state.day = 30;
const running: any = Game.load(structuredClone(old));
assert.equal(running.db.calendarV, 1);
assert.deepEqual(running.db.days, oldDays);
assert.ok(running.dateOf(allStarDay(running)).getDate() === 21);
// Every new season has its own, with last season's champion at home on opening night.
Math.random = mulberry32(77);
league.setState({
  gmSetup: false,
  phase: 'fa',
  faStart: league.state.day,
  letterOpen: null,
  gmOpen: [],
  history: [{ season: '2026–27', year: 2027, champ: 11, runner: 3, teams: {} }],
});
league.startPreseason();
assert.equal(league.Y, 2028);
assert.equal(league.db.days[0][0][0], 11);
rested(seasons(30, league.db.days, 2028));
console.log('schedule: ok (the NBA’s formula and dates, 41 home games, rest, 20 to 40 teams, older leagues, a new season)');
