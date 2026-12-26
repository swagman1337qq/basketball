// The help defense waits for a high-usage scorer at the rim (finishing.ts RIM_FOCUS, 2026-11-29): fewer clear gathers
// the more of the offense he is and the more of it comes at the rim; nothing changes for a player at or under the
// usage knee (a low-usage rim-running big keeps his efficiency); the settings stay where they were measured.
// 2026-12-26: the help has a limit. The biggest rim scorers get about 3 points of it, as in the NBA; it took 10 from them.
// Run: npx tsx scripts/rimFocus.mts
import assert from 'node:assert/strict';
import { RIM_FOCUS, rimFocus, rimOpening } from '../src/engine/finishing';

assert.deepEqual(RIM_FOCUS, { open: 20, knee: 0.2, pct: 1, limit: 0.03, steep: 1.5 });
const open = (usage: number, rimShare: number, focus = RIM_FOCUS.open) => {
  const was = RIM_FOCUS.open;
  RIM_FOCUS.open = focus;
  const v = rimOpening(4, 0, 0, usage, rimShare, false, false);
  RIM_FOCUS.open = was;
  return v;
};
// At or under the knee: exactly the old formula.
for (const rim of [0.3, 0.5, 0.75]) assert.equal(open(0.18, rim), open(0.18, rim, 0));
assert.equal(open(RIM_FOCUS.knee, 0.6), open(RIM_FOCUS.knee, 0.6, 0));
// A 20-PPG big living at the rim loses far more open looks than a star guard who drives now and then.
const bigStar = open(0.29, 0.55) / open(0.29, 0.55, 0),
  guardStar = open(0.3, 0.25) / open(0.3, 0.25, 0);
assert.ok(bigStar < 0.85, `focal rim big keeps ${(bigStar * 100).toFixed(0)}% of his open looks`);
assert.ok(guardStar > bigStar, 'rim share decides who loses the most open looks');
// The help grows with his part in the offense and with the rim's part in his shots, and stops at the limit: a Giannis (36% usage,
// 60% of it at the rim) gets hardly more than the ordinary star big man, not three times as much.
assert.equal(rimFocus(0.18, 0.7), 0);
assert.ok(rimFocus(0.3, 0.5) > rimFocus(0.25, 0.5) && rimFocus(0.25, 0.5) > rimFocus(0.25, 0.3) && rimFocus(0.25, 0.3) > 0);
for (const u of [0.3, 0.36, 0.45, 0.6]) assert.ok(rimFocus(u, 0.9) <= RIM_FOCUS.limit);
assert.ok(rimFocus(0.36, 0.6) < rimFocus(0.27, 0.55) * 1.15 && rimFocus(0.27, 0.55) > 0.8 * RIM_FOCUS.limit);
// More usage, more help: monotonic.
let prev = 1;
for (const u of [0.2, 0.24, 0.28, 0.32, 0.36]) {
  const v = open(u, 0.5);
  assert.ok(v <= prev);
  prev = v;
}
// Transition and putbacks stay easier than a half-court attack under the same attention.
assert.ok(rimOpening(4, 0, 0, 0.32, 0.6, true, false) > rimOpening(4, 0, 0, 0.32, 0.6, false, false));
assert.ok(rimOpening(4, 0, 0, 0.32, 0.6, false, true) > rimOpening(4, 0, 0, 0.32, 0.6, false, false));
console.log(
  `rim focus ok: a focal rim big keeps ${(bigStar * 100).toFixed(0)}% of his open looks, a star guard ${(guardStar * 100).toFixed(0)}%`,
);
