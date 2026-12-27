// Shot sense: offensive IQ decides which shots a player picks among those his game allows, never his range.
// The same players' AI targets at OIQ 30 and 70 (everything else their own), in a fresh league.
// Run: npx tsx scripts/shotSense.mts
import assert from 'node:assert/strict';
import { newLeague, rostered } from './lib/headless.mts';
import { applyCard, PRESET_CARDS } from '../src/engine/playerCard';
import { OIQ_MID, readAnchor, senseLine, shotSense, targetTen, ZONE_TEN } from '../src/engine/tendencies';

const P = rostered(newLeague(7));
const at = (p: any, oiq: number) => targetTen({ ...p, r: { ...p.r, oiq }, tenLock: false }, null);
const mean = (S: any[], oiq: number, f: (t: any) => number) => S.reduce((a, p) => a + f(at(p, oiq)), 0) / S.length;
const hard = (t: any) => t.pullup + t.step + t.fade;

// A league-typical decision-maker is untouched.
const s0 = shotSense({ r: { oiq: OIQ_MID }, pers: {} });
assert.equal(s0.sharp, 1);
assert.ok(s0.bad === 0);
assert.equal(s0.b3, 0);

// Guards and wings: a poor decision-maker takes more tough jumpers and fewer catch-and-shoot and rim shots.
const perim = P.filter(p => p.grp !== 'B');
assert.ok(perim.length > 150);
const [h30, h70] = [mean(perim, 30, hard), mean(perim, 70, hard)];
assert.ok(h30 - h70 > 12, `tough jumpers ${h30.toFixed(1)} vs ${h70.toFixed(1)}`);
assert.ok(mean(perim, 30, t => t.cns) < mean(perim, 70, t => t.cns) - 12);
// (About a sixth more mid-range, give or take a few hundredths from league to league. He also runs less of the offense, which takes some of it away again: tendencies.ts ZONE_K.)
assert.ok(mean(perim, 30, t => t.mid) > mean(perim, 70, t => t.mid) * 1.13);
assert.ok(mean(perim, 30, t => t.ra) < mean(perim, 70, t => t.ra) - 3);

// A center who can't shoot barely takes threes or mid-range jumpers, however low his IQ; he forces paint shots instead. The
// NBA's big men with a three-point rating under 25 take 4 of every 100 shots from three, those between 25 and 35 take 13
// (2026-12-26; until then the game's took 1 and 2).
const bigs = P.filter(p => p.grp === 'B' && p.r.tp < 35 && p.r.fg < 45),
  none = bigs.filter(p => p.r.tp < 25),
  few = bigs.filter(p => p.r.tp >= 25);
assert.ok(none.length >= 8 && few.length >= 8, `${none.length} and ${few.length} non-shooting bigs`);
const three = (t: any) => t.c3 + t.atb;
assert.ok(mean(none, 30, three) < 6, `threes ${mean(none, 30, three).toFixed(1)}`);
assert.ok(mean(few, 30, three) < 15, `threes ${mean(few, 30, three).toFixed(1)}`);
assert.ok(Math.abs(mean(bigs, 30, three) - mean(bigs, 70, three)) < 2.5, `${mean(bigs, 30, three)} vs ${mean(bigs, 70, three)}`);
assert.ok(mean(bigs, 30, t => t.mid) < 6);
assert.ok(mean(bigs, 30, t => t.mid) - mean(bigs, 70, t => t.mid) < 1.5);
assert.ok(mean(bigs, 30, t => t.paint) > mean(bigs, 70, t => t.paint) * 1.16);
// Nobody under 35 from three gets the gunner's three-point belief.
for (const p of P.filter(q => q.r.tp < 35))
  assert.equal(shotSense({ ...p, r: { ...p.r, oiq: 20 }, pers: { alpha: true, heat: true } }).b3, 0);

// A low-IQ gunner with a shaky three (40–50) takes more threes above the break than a team-first one (8% more, as before
// 2026-12-26, when a sixth of these players' shots moved from there to the corners and the paint).
const shaky = P.filter(p => p.grp !== 'B' && p.r.tp >= 40 && p.r.tp < 50).slice(0, 40);
assert.ok(shaky.length >= 10);
const atbWith = (pers: any) =>
  shaky.reduce((a, p) => a + targetTen({ ...p, r: { ...p.r, oiq: 28 }, pers: { ...pers }, tenLock: false }, null).atb, 0) / shaky.length;
assert.ok(atbWith({ alpha: true }) > atbWith({ team: true }) * 1.06);

// The profile's phrase.
const g = P.find(p => p.grp !== 'B')!;
assert.match(senseLine({ ...g, r: { ...g.r, oiq: 30 } }), /Poor shot selection/);
assert.match(senseLine({ ...g, r: { ...g.r, oiq: 75 } }), /Picks his spots/);
assert.equal(senseLine({ ...g, r: { ...g.r, oiq: OIQ_MID } }), '');
assert.equal(senseLine({ ...g, r: { ...g.r, oiq: 30 }, tenLock: true }), '');
// A ready-made card keeps its authored shot mix: applied now, the AI's refresh lands on it.
const card = PRESET_CARDS[25].card;
const holder: any = { ...structuredClone(card), id: 951, name: 'Holder', age: card.age, grp: 'G', tid: 0, stats: [], amt: 4, exp: 2028 };
assert.equal(applyCard(holder, structuredClone(card), {}), '');
assert.equal(holder.tenBase.rule, 2);
const zonesOf = (t: any) => ZONE_TEN.map(k => t[k]);
zonesOf(targetTen(holder, null)).forEach((v, i) => assert.ok(Math.abs(v - zonesOf(holder.tenBase.ten)[i]) < 0.6, `zone ${ZONE_TEN[i]}`));
// On an older or younger player his part in the offense differs a little, and his shots move with it, not far.
zonesOf(targetTen({ ...holder, age: card.age + 3 }, null)).forEach((v, i) =>
  assert.ok(Math.abs(v - zonesOf(holder.tenBase.ten)[i]) < 5, `three years on, zone ${ZONE_TEN[i]}`),
);
// An anchor from before 2026-12-26 is read again once, from the way he plays now: nothing jumps, and his ratings move him from
// there. Frozen in God Mode, the card's own style stays the anchor for when he's handed back.
const old = structuredClone(holder.tenBase);
delete old.rule;
old.natural = { ...old.natural, ra: 60, paint: 5, mid: 5, c3: 10, atb: 20 }; // what older rules said about him
const plays = { ...holder.ten, ra: 20, paint: 20, mid: 20, c3: 10, atb: 30 };
const then: any = { ...holder, tenBase: old, ten: plays };
zonesOf(targetTen(then, null)).forEach((v, i) => assert.ok(Math.abs(v - zonesOf(plays)[i]) < 0.6, `old anchor ${ZONE_TEN[i]} ${v}`));
readAnchor(then);
assert.equal(then.tenBase.rule, 2);
assert.deepEqual(zonesOf(then.tenBase.ten), zonesOf(plays));
const better = targetTen({ ...then, r: { ...then.r, tp: Math.min(97, then.r.tp + 10) } }, null);
assert.ok(three(better) > three(plays) + 3, `a better three: ${three(plays)} → ${three(better)}`);
const frozen: any = { ...holder, tenBase: structuredClone(old), ten: plays, tenLock: true };
readAnchor(frozen);
assert.deepEqual(zonesOf(frozen.tenBase.ten), zonesOf(old.ten));
console.log('shot sense ok');
