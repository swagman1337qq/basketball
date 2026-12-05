import assert from 'node:assert/strict';
import { applyChange, skillChange, SKILLS } from '../src/engine/development';
import { PHYSICAL, ratingValue } from '../src/engine/ratingCeilings';

const keys = [...SKILLS, ...PHYSICAL];
const make = (): any => ({
  id: 16000001,
  age: 20,
  grp: 'W',
  r: { hgt: 55, ...Object.fromEntries(keys.map(k => [k, 50])) },
  rx: {},
  ceil: Object.fromEntries(keys.map(k => [k, 70])),
  gen: null,
  pers: { work: 50 },
  intg: { feel: 50, poise: 50 },
});
const weights = { w: Object.fromEntries(SKILLS.map(k => [k, 1])), lazy: Object.fromEntries(SKILLS.map(k => [k, 0])) };
const p = make();
p.r.tp = 3;
p.ceil.tp = 3.3317;
applyChange(p, skillChange(p, 0.1, weights));
assert(ratingValue(p, 'tp') <= 3.33171, 'ordinary skill growth must not jump to 4 above a 3.3317 ceiling');

let cases = 0;
for (const key of keys)
  for (const ceiling of [1, 1.25, 2.9999, 3.3317, 3.9999, 4, 4.5, 70, 98]) {
    const q = make();
    q.ceil[key] = ceiling;
    q.r[key] = Math.max(1, Math.floor(ceiling - 0.1));
    const before = structuredClone(q.ceil);
    for (let i = 0; i < 10; i++) {
      if (SKILLS.includes(key)) applyChange(q, skillChange(q, i % 2 ? -0.1 : 0.1, weights));
      applyChange(q, { [key]: 100 });
      assert(ratingValue(q, key) <= ceiling + 0.00011, key + ' ceiling ' + ceiling);
      assert(Number.isInteger(q.r[key]), 'whole ratings retain separate hidden decimals');
      applyChange(q, { [key]: -0.2 });
      assert(ratingValue(q, key) <= ceiling + 0.00011);
    }
    assert.deepEqual(q.ceil, before, 'development never raises personal ceilings');
    cases++;
  }

const edited = make();
edited.ceil.tp = 70;
edited.r.tp = 98;
applyChange(edited, { tp: 100 });
assert.equal(ratingValue(edited, 'tp'), 98, 'ordinary development preserves an over-ceiling editor value');
applyChange(edited, { tp: -0.25 });
assert.equal(ratingValue(edited, 'tp'), 97.75, 'normal decline still applies');
applyChange(edited, { tp: 100 });
assert.equal(ratingValue(edited, 'tp'), 97.75, 'an edited value gets no further natural growth above its ceiling');
assert.equal(edited.ceil.tp, 70);
console.log('PASS: original floor reproduction, ' + cases + ' skill/body ceiling cases and over-ceiling editor preservation');
