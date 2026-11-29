// The help defense waits for a high-usage scorer at the rim (finishing.ts RIM_FOCUS, 2026-11-29): fewer clear gathers
// the more of the offense he is and the more of it comes at the rim; nothing changes for a player at or under the
// usage knee (a low-usage rim-running big keeps his efficiency); the settings stay where they were measured.
// Run: npx tsx scripts/rimFocus.mts
import assert from 'node:assert/strict';
import { RIM_FOCUS, rimOpening } from '../src/engine/finishing';

assert.deepEqual(RIM_FOCUS, { open: 20, knee: 0.2, pct: 1, back: 0.025 });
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
