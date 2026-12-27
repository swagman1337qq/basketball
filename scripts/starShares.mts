// Real players' pull on the ball (2026-12-27): all 30 teams on one scale (`style[0]` in the roster file, tendencies.ts
// usageScoreFor), so a star on a deep team gets his real part of the offense; a league already under way gets it once
// (realRoster.ts syncPulls). And the very best shot-makers make a little more (finishing.ts TOP_TOUCH).
// Run: npx tsx scripts/starShares.mts
import assert from 'node:assert/strict';
import { Game } from '../src/engine/Game';
import { finishCurve, TOP_TOUCH } from '../src/engine/finishing';
import { partOf } from '../src/engine/playStyle';
import { loadRealRoster, syncHabits, syncPulls } from '../src/engine/realRoster';
import { curve } from '../src/engine/sim';
import { newLeague } from './lib/headless.mts';

const copy = (x: any) => JSON.parse(JSON.stringify(x)),
  R = await loadRealRoster(),
  g = newLeague(77, R),
  men = (league: any) => new Map((Object.values(league.db.P) as any[]).filter(p => p.rl && p.r && p.tenBase).map(p => [p.name, p])),
  now = men(g);

// ── His real part of the offense, whoever plays next to him ──
// (on opening night's forecast; over a season the 27 highest real shares averaged 30.6% played, 30.9% real)
const share = (n: string) => partOf(g, now.get(n)).usg;
for (const [n, real] of [
  ['Stephen Curry', 31.6],
  ['Anthony Edwards', 32.4],
  ['Ty Jerome', 31.8],
  ['Shai Gilgeous-Alexander', 34.8],
  ['Giannis Antetokounmpo', 34],
  ['Nikola Jokić', 28.5],
  ['Jaylen Brown', 25.9],
] as [string, number][])
  assert.ok(Math.abs(share(n) - real) < 5, `${n}: ${share(n).toFixed(1)}% of the plays, ${real}% in real life`);
const pulls = R.players.filter((h: any) => h.style).map((h: any) => h.style[0]);
assert.ok(Math.max(...pulls) > 45, 'no ceiling at 36 any more');
assert.ok(pulls.length > 480 && pulls.every((x: number) => x > 0 && x < 100));

// ── A league from before ──
// Its styles came from pulls tuned team by team; opening it brings today's, once. What changed since opening night stays.
{
  const F = {
      ...R,
      players: R.players.map((h: any, i: number) => ({
        ...h,
        style: h.style && [Math.min(36, h.style[0] * (i % 2 ? 0.75 : 1.2)), ...h.style.slice(1)],
      })),
    },
    old: any = newLeague(77, F as any),
    was = men(old),
    kid = was.get('Cooper Flagg'),
    own = was.get('Devin Booker'),
    fresh = [...now.keys()].filter(n => was.has(n));
  assert.equal(syncPulls(g, R), false, 'a new league has them');
  delete old.db.pullV;
  kid.ten.usage += 6; // he has grown into a bigger role since
  own.tenLock = true; // set by hand
  const mine = copy(own.ten),
    before = copy(old.db.P);
  assert.equal(syncPulls(old, R), true);
  syncHabits(old.db, R);
  assert.equal(syncPulls(old, R), false, 'only once');
  let off = 0,
    far = 0;
  for (const n of fresh) {
    const [a, b] = [was.get(n), now.get(n)];
    if (n === own.name) continue;
    const d = Math.abs(a.ten.usage - (n === kid.name ? 6 : 0) - b.ten.usage);
    off += d / fresh.length;
    far = Math.max(far, d);
    assert.deepEqual(a.r, before[a.id].r, n + ': the same ratings');
  }
  assert.ok(off < 0.4 && far < 6, `as in a new league: ${off.toFixed(2)} apart, ${far.toFixed(1)} at most`);
  assert.deepEqual(own.ten, mine, 'a style set by hand stays');
  const again = Game.load(copy(old.toSave())) as any;
  assert.equal(syncPulls(again, R), false, 'nor after loading it again');
}

// ── The very best shot-makers ──
for (const k of ['jumper', 'three']) {
  const step = (r: number) => curve(k, r + 1) - curve(k, r);
  assert.ok(step(90) > step(80) + 0.003, k + ': a point past 85 is worth more');
  assert.ok(curve(k, 95) - curve(k, 85) > TOP_TOUCH.per * 10, k + ': on top of the curve everybody has');
}
assert.ok(finishCurve('floater', 95) - finishCurve('floater', 85) > 0.04 && finishCurve('dunk', 95) - finishCurve('dunk', 85) < 0.04);
console.log(
  'PASS star shares: Curry ' +
    share('Stephen Curry').toFixed(0) +
    '%, Edwards ' +
    share('Anthony Edwards').toFixed(0) +
    '%, Jerome ' +
    share('Ty Jerome').toFixed(0) +
    '% of the plays; older leagues catch up once',
);
