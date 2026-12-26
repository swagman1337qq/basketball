import assert from 'node:assert/strict';
import { scoringAttentionShare } from '../src/engine/sim';
import { scoringProfile } from '../src/engine/scoringProfile';
import { effTend, automaticFoulAppetite, anchorCardStyle, targetTen } from '../src/engine/tendencies';
import { mulberry32 } from '../src/engine/rng';
import { newLeague } from './lib/headless.mts';
assert.equal(scoringAttentionShare(0.3, 0.3, 0.2), 0.3);
assert.equal(scoringAttentionShare(0.3, 0.7, 0), 0.3);
assert.ok(scoringAttentionShare(0.3, 0.7, 0.2) > 0.3);
assert.equal(scoringAttentionShare(0.3, 0.7, 1), 0.7);
const g: any = newLeague(931),
  p = g.db.P[g.state.rosters[0][0]];
p.tenLock = true;
const original = structuredClone(p);
const draw = (v: number) => {
  const q = structuredClone(p);
  q.ten.ftr = v;
  return effTend(q)!.draw!;
};
assert.equal(draw(50), 1);
assert.equal(draw(30), Math.exp(-20 / 28));
assert.ok(draw(90) > draw(70) && draw(70) > 1);
assert.equal(draw(90), Math.exp(40 / 28), 'authored/locked numbers retain their shared physical meaning');
assert.equal(automaticFoulAppetite(30), 30);
assert.equal(automaticFoulAppetite(90), 70);
for (const v of [51, 70, 98]) assert.equal(Math.exp((automaticFoulAppetite(v) - 50) / 28), Math.exp((v - 50) / 56));
const authored = structuredClone(p);
anchorCardStyle(authored, { ...authored.ten, ftr: 78 });
assert.equal(targetTen(authored).ftr, 78, 'new authored appetite retains its meaning');
// An anchor from before 2026-12-26 is read again: frozen, his authored number stays; otherwise the one he plays with now.
const legacy = structuredClone(authored);
delete legacy.tenBase.rule;
legacy.tenBase.natural.ftr = 90; // what an older model said about the same player
assert.equal(targetTen(legacy).ftr, 78, 'a frozen style keeps its authored appetite');
delete legacy.tenLock;
legacy.ten.ftr = 66;
assert.equal(targetTen(legacy).ftr, 66, 'an older anchor starts over from the appetite he plays with');
assert.deepEqual(p, original, 'reading effective appetite never rewrites saved preferences or ratings');
const rnd = mulberry32(281126),
  profiles = Array.from({ length: 10000 }, () => scoringProfile('B', rnd));
const mean = (key: string) => profiles.reduce((s, r) => s + (r[key] || 0), 0) / profiles.length;
assert.ok(Math.abs(mean('ft')) < 0.3 && Math.abs(mean('ins')) < 0.3, 'profile offsets retain mean skill');
assert.ok(profiles.filter(r => !Object.keys(r).length).length > 1000, 'complete hybrids remain possible');
assert.ok(profiles.some(r => r.ins > 0 && r.ft < 0) && profiles.some(r => r.ins < 0 && r.ft > 0));
assert.deepEqual(
  scoringProfile('G', () => {
    throw Error('unchanged guard generation consumes no extra randomness');
  }),
  {},
);
assert.deepEqual(p, original);
console.log(
  'PASS: attention includes foul opportunities, appetite is monotonic and tempered, generation profiles are centered/diverse, saved inputs stay intact.',
);
