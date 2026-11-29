// Dunking (2026-11-29, finishing.ts DUNK_BODY and friends, ratings.ts dunkEff): the body decides whether and in how much
// traffic a player can dunk (standing reach from height and wingspan, plus lift from Jumping); the Dunks rating is the
// skill once he's up there, with diminishing returns past 69; the overall uses the same diminished Dunks.
// Run: npx tsx scripts/dunkBody.mts
import assert from 'node:assert/strict';
import { dunkAble, dunkMargin, dunkOpening, naturalDunkShare, withBody } from '../src/engine/finishing';
import { dunkEff, ovrExact, overallWith, ovrWeights } from '../src/engine/ratings';

const can = (r: any, c: 'open' | 'pressured' | 'contested') => dunkAble(r) * dunkOpening(c, r);
// A 7'4" giant with a poor vertical: dunks when open, often with a defender close, almost never through a contest.
const giant = { hIn: 88, ape: 5, hgt: 86, jmp: 20, dnk: 60 };
assert.ok(can(giant, 'open') > 0.6, 'giant dunks open looks');
assert.ok(can(giant, 'pressured') > 0.35, 'giant dunks with a defender close now and then');
assert.ok(can(giant, 'contested') < 0.03, 'giant hardly ever dunks through a contest');
// An athletic big goes up through traffic; a 6'3" leaper dunks clear looks; a 6'0" earthbound guard doesn't dunk.
const athlete = { hIn: 81, ape: 6, hgt: 58, jmp: 80, dnk: 85 },
  leaper = { hIn: 75, ape: 4, hgt: 34, jmp: 85, dnk: 75 },
  earthbound = { hIn: 72, ape: 1, hgt: 22, jmp: 35, dnk: 30 };
assert.ok(can(athlete, 'contested') > 0.15 && can(athlete, 'contested') > 5 * can(giant, 'contested'));
assert.ok(can(leaper, 'open') > 0.8);
assert.ok(can(earthbound, 'open') < 0.02 && naturalDunkShare(earthbound) < 0.01);
// The body: longer arms or more lift, more margin; the same body with poor Dunks dunks far less.
assert.ok(dunkMargin({ ...giant, ape: 9 }) > dunkMargin(giant) && dunkMargin({ ...giant, jmp: 60 }) > dunkMargin(giant));
assert.ok(can({ ...giant, dnk: 35 }, 'open') < can(giant, 'open') * 0.4, 'the Dunks skill gates even a giant');
// Diminishing returns past 69: as is to 69, then each point adds less; 70 about half a point, a 99 under 78.
for (const v of [10, 40, 69]) assert.equal(dunkEff(v), v);
assert.ok(dunkEff(70) - 69 < 0.55 && dunkEff(70) > 69);
let last = dunkEff(69),
  step = Infinity;
for (let v = 70; v <= 99; v++) {
  const d = dunkEff(v) - last;
  assert.ok(d > 0 && d < step, 'increasing, by less each point');
  step = d;
  last = dunkEff(v);
}
assert.ok(dunkEff(99) < 78);
// Past 69 the skill barely changes the dunks themselves.
assert.ok(can({ ...athlete, dnk: 99 }, 'contested') - can({ ...athlete, dnk: 85 }, 'contested') < 0.03);
// The overall takes the same diminished Dunks; a save's older weights (no D) used it as is.
const big = {
  grp: 'B',
  r: {
    hgt: 70,
    stre: 60,
    spd: 50,
    acc: 50,
    jmp: 60,
    endu: 60,
    ins: 60,
    dnk: 90,
    lay: 60,
    ft: 60,
    fg: 50,
    tp: 40,
    oiq: 55,
    diq: 60,
    blk: 60,
    stl: 50,
    drb: 45,
    pss: 50,
    reb: 60,
    box: 60,
  },
  intg: { feel: 50 },
};
const lower = { ...big, r: { ...big.r, dnk: 70 } },
  mid = { ...big, r: { ...big.r, dnk: 60 } };
assert.ok(ovrExact(big) - ovrExact(lower) < ovrExact(lower) - ovrExact(mid) + 0.01, '70 → 90 adds less than 60 → 70');
const old = { ...ovrWeights(), D: undefined };
assert.ok(overallWith(big, old) > ovrExact(big), 'without the curve a 90 counts in full');
assert.equal(ovrWeights().D, 1);
// Outside a game the player's listed height and wingspan are used.
const p = { hgt: '7\'4"', wing: 93, r: { hgt: 86, jmp: 20, dnk: 60 } };
assert.equal(withBody(p).hIn, 88);
assert.equal(withBody(p).ape, 5);
console.log(
  `dunk body ok: giant open ${(can(giant, 'open') * 100).toFixed(0)}% contested ${(can(giant, 'contested') * 100).toFixed(0)}%, athlete contested ${(can(athlete, 'contested') * 100).toFixed(0)}%, 99 Dunks plays like ${dunkEff(99).toFixed(1)}`,
);
