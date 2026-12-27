// Aging (engine/development.ts AGING): veterans fade at the pace NBA players do. They slip a little from 28, about a point a year at
// 30 and two at 36, never off a cliff; athletes sooner than shooters; and the forecast the league trades and pays by
// (agingOutlook.ts) goes the same way.
import assert from 'node:assert/strict';
import { agingPath } from '../src/engine/agingOutlook';
import { applyChange, bodyChange, BODY, skillAging } from '../src/engine/development';
import { ovrExact } from '../src/engine/ratings';
import { newLeague } from './lib/headless.mts';

const g: any = newLeague(8),
  on = new Set(Object.values(g.state.rosters).flat()),
  men = (Object.values(g.db.P) as any[]).filter(p => on.has(p.id) && p.ovr >= 47 && p.age >= 24 && p.age <= 32),
  mean = (xs: number[]) => xs.reduce((a, x) => a + x, 0) / xs.length;
// He plays on from 28, month by month, with aging alone: his overall and his ratings at each birthday.
const career = (p: any, years: number) => {
  const q: any = { ...p, age: 28, r: { ...p.r }, rx: {}, ph: undefined, dv0: undefined, godPot: undefined },
    out = [{ o: ovrExact(q), r: { ...q.r } }];
  for (let y = 0; y < years; y++) {
    for (let m = 0; m < 12; m++) {
      q.age = 28 + y + (m >= 7 ? 1 : 0);
      const body = bodyChange(q, 1 / 12, { work: 50, slow: 1, rnd: () => 0.5, dry: true });
      BODY.forEach(k => (body[k] = Math.min(0, body[k])));
      applyChange(q, { ...body, ...skillAging(q, 1 / 12, 1) });
    }
    out.push({ o: ovrExact(q), r: { ...q.r } });
  }
  return out;
};
const lives = men.map(p => ({ p, c: career(p, 13) })),
  loss = (age: number, of = lives) => mean(of.map(({ c }) => c[age - 28].o - c[age - 27].o));

// Overall points lost in the year from each age: NBA players' BPM since 1985, at .42 a point, gives .6 at 28, 1 at 30, 1.4 at 33, 2.1 at
// 36 and 2.5 at 38 (after work ethic and coaching, which take a little off here).
const BANDS: [number, number, number][] = [
  [28, 0.3, 1],
  [30, 0.7, 1.4],
  [33, 1.2, 2.2],
  [36, 1.8, 2.8],
  [38, 2, 3.1],
];
for (const [age, lo, hi] of BANDS) {
  const x = loss(age);
  assert(x >= lo && x <= hi, `from ${age} to ${age + 1} players lose ${x.toFixed(2)} (${lo} to ${hi})`);
}
for (let age = 28; age < 39; age++) assert(loss(age + 1) >= loss(age) - 0.2, `it only gets faster: ${age}`);
const worst = Math.max(...lives.flatMap(({ c }) => c.slice(0, 11).map((x, i) => (i ? c[i - 1].o - x.o : 0))));
assert(worst < 5.5, `nobody falls off a cliff in one year (${worst.toFixed(1)})`);

// What goes first: his legs, then his shot, his feel for the game last. A shooter holds up better than an athlete.
const part = (k: string, from: number, to: number) => mean(lives.map(({ c }) => c[to - 28].r[k] - c[from - 28].r[k]));
assert(part('jmp', 28, 31) < -5 && part('dnk', 28, 31) < -3, 'leaping and dunking go first');
assert(part('tp', 28, 31) > -0.5 && part('ft', 28, 31) > -0.5, 'the shot holds until 31');
assert(part('oiq', 28, 31) > -0.3, 'so does his feel for the game');
assert(part('tp', 33, 37) < -5, 'then the shot goes too');
const legs = (p: any) => (p.r.spd + p.r.acc + p.r.jmp) / 3,
  athletes = lives.filter(({ p }) => legs(p) >= 68),
  shooters = lives.filter(({ p }) => p.r.tp >= 62 && legs(p) < 60),
  by = (of: typeof lives, age: number) => mean(of.map(({ c }) => c[0].o - c[age - 28].o));
assert(athletes.length >= 5 && shooters.length >= 5);
assert(by(athletes, 34) > by(shooters, 34) + 0.8, `athletes ${by(athletes, 34).toFixed(1)} by 34, shooters ${by(shooters, 34).toFixed(1)}`);

// The forecast for a 28-year-old agrees with what happens to him.
const seen = lives.map(({ p, c }) => c[0].o - c[5].o - (ovrExact(p) - agingPath(p, 5, 28)[4]));
assert(Math.abs(mean(seen)) < 0.6, `the forecast is ${mean(seen).toFixed(2)} off over five years`);

const at = [28, 30, 32, 34, 36, 38].map(a => a + ' −' + loss(a).toFixed(1)).join(', ');
console.log(
  `PASS: aging, points a year: ${at}; by 34 athletes lose ${by(athletes, 34).toFixed(0)}, shooters ${by(shooters, 34).toFixed(0)}`,
);
