// What players and picks cost in a trade (Game.ts pVal, tradeLogic.ts growthWorth and slotValue): one scale for all of them, so a
// fresh rookie costs about what the pick used on him did, and prospects who won't get past the bench don't buy a star
// (2026-12-27: until then a 27 with a 51 ceiling cost more than a good starter). Run: npx tsx scripts/tradePrices.mts
import assert from 'node:assert/strict';
import { checkTrade, nums } from '../src/engine/cba';
import { loadRealRoster } from '../src/engine/realRoster';
import { badContract, floorTradeIdea, slotValue } from '../src/engine/tradeLogic';
import { newLeague } from './lib/headless.mts';

const g: any = newLeague(6),
  base = g.db.P[g.state.rosters[1][0]],
  man = (age: number, ovr: number, pot: number, more: any = {}) => ({
    ...{ ...base, id: 9e6, age, ovr, pot, tpot: pot, amt: nums(g).min(2), exp: g.Y, inc: [], rookieScale: null },
    ...more,
    ...{ r: { ...base.r }, ox: 0 },
  }),
  worth = (p: any, st = 'middle') => g.pVal(p, st) as number;

// A rookie on his rookie deal against the pick (the ratings a pick has on opening night, 12 test seasons).
const drafted: [number, number, number][] = [
  [1, 52, 72],
  [3, 52, 71],
  [5, 50, 68],
  [8, 47, 67],
  [11, 47, 66],
  [14, 46, 64],
  [18, 44, 63],
  [22, 42, 61],
  [30, 41, 58],
];
for (const [n, ovr, pot] of drafted) {
  const p = man(20, ovr, pot, { amt: g.rookieAmt(n), exp: g.Y + 3, rookieScale: { pick: n } }),
    v = worth(p);
  assert.ok(Math.abs(v - slotValue(n)) < 8, `pick ${n}: the player ${v.toFixed(1)}, the pick ${slotValue(n).toFixed(1)}`);
}

// A long shot is worth less than a bench player who plays, a real prospect more than a rotation player, a star more than any of them.
const bench = worth(man(27, 47, 47));
for (const [ovr, pot] of [
  [22, 43],
  [27, 51],
  [32, 54],
  [33, 50],
])
  for (const st of ['rebuild', 'middle', 'contend']) assert.ok(worth(man(20, ovr, pot), st) < bench, `${ovr}/${pot} costs more than a 47`);
assert.ok(worth(man(20, 50, 68)) > 2 * bench && worth(man(27, 63, 64)) > worth(man(20, 50, 68)));
// Better or with a higher ceiling never costs less, and a birthday doesn't change what his growth is worth.
for (const st of ['rebuild', 'middle', 'contend'])
  for (let age = 19; age <= 28; age++)
    for (let o = 30; o < 66; o += 3)
      for (let pot = o; pot < 80; pot += 4) {
        const v = worth(man(age, o, pot), st);
        assert.ok(worth(man(age, o, pot + 3), st) >= v - 1e-9, `${st} ${age}: ${o}/${pot + 3} costs less than ${o}/${pot}`);
        if (o + 3 <= pot)
          assert.ok(worth(man(age, o + 3, pot), st) >= v - 1e-9, `${st} ${age}: ${o + 3}/${pot} costs less than ${o}/${pot}`);
        const growth = (at: number) => worth(man(at, o, pot), st) - worth(man(at, o, o), st);
        if (age < 28) assert.ok(Math.abs(growth(age + 1) - growth(age)) < 1, `${st}: ${o}/${pot} at ${age} and ${age + 1}`);
      }
// Nor does a birthday past his prime make him worth more, in any new league (2026-12-27: about half of the generated ones took everybody
// of 29 to 33 for somebody who falls off soon, for the whole first season).
for (const seed of [6, 8]) {
  const l: any = seed === 6 ? g : newLeague(seed),
    old = (p: any, age: number) =>
      l.pVal({ ...p, id: 9e6 + age * 1000 + p.id, age, amt: l.fair(p.ovr), exp: l.Y, inc: [] }, 'middle') as number;
  for (const id of (Object.values(l.state.rosters).flat() as number[]).filter(x => l.db.P[x].ovr >= 58))
    for (let age = 28; age < 37; age++) {
      const [a, b] = [old(l.db.P[id], age), old(l.db.P[id], age + 1)];
      assert.ok(b < a * 1.04, `seed ${seed}: ${l.db.P[id].name} is worth ${a.toFixed(1)} at ${age} and ${b.toFixed(1)} a year later`);
    }
}
// A bust on a high pick's money is a bad contract like any other.
assert.ok(worth(man(22, 42, 45, { amt: 10, exp: g.Y + 1, rookieScale: { pick: 3 } })) < worth(man(22, 42, 45)));

// In two leagues: nobody gets a man in his prime rated 58 or better for a contract of a 52 or less and prospects who end up on a bench,
// unless his contract is a burden: a bad one, or a fifth more than he's worth for three seasons or longer.
const burden = (l: any, p: any) => badContract(l, p) || (p.exp >= l.Y + 2 && p.amt > l.fair(p.ovr) * 1.2);
const leagues: [string, any][] = [
  ['generated', g],
  ['real', newLeague(5, await loadRealRoster())],
];
for (const [name, l] of leagues) {
  const s = l.state,
    P = l.db.P,
    of = (tid: number) => s.rosters[tid].map((id: number) => P[id]);
  let tried = 0,
    stars = 0;
  for (const T of s.teams) {
    const me = T.tid,
      mine = of(me),
      prospects = mine
        .filter((p: any) => p.ovr < 45 && p.pot < 56 && p.age <= 23 && p.ctype !== 'twoWay')
        .sort((a: any, b: any) => b.pot - a.pot)
        .slice(0, 3),
      salary = mine.filter((p: any) => p.ovr <= 52 && p.pot <= 58 && p.amt >= 8);
    if (!prospects.length) continue;
    for (const O of s.teams) {
      if (O.tid === me || l.isUser(s, O.tid)) continue; // (your own team doesn't answer for itself)
      const st = { ...s, me, managed: [me], tTid: O.tid };
      for (const star of of(O.tid)) {
        if (star.ovr < 58 || star.age < 24 || star.age > 29 || burden(l, star)) continue;
        stars++;
        for (const c of [null, ...salary])
          for (let k = 1; k <= prospects.length; k++) {
            const give = [...(c ? [c] : []), ...prospects.slice(0, k)].map((p: any) => p.id);
            tried++;
            if (l.evalTrade(st, give, [star.id], [], []).ok && checkTrade(l, st, me, O.tid, give, [star.id], [], []).ok)
              assert.fail(
                `${name}: ${T.abbr} gets ${star.name} (${star.ovr}) for ${give.map((id: number) => `${P[id].name} ${P[id].ovr}/${P[id].pot}`).join(' + ')}`,
              );
          }
      }
    }
  }
  assert.ok(stars > 100 && tried > 500, `${name}: ${tried} offers for ${stars} stars`);
  console.log(`${name}: ${tried} offers of prospects and a contract for ${stars} stars, none accepted`);
}

// A team under the salary floor takes on a contract, but never sends its star back for it, even if he's one of the few on the team
// who can be traded that day (2026-12-27: on opening night everybody else had just signed, and a 65 went for a 54 of 34 years).
{
  let deals = 0;
  for (let tid = 1; tid < 30; tid++) {
    const l: any = newLeague(6),
      s = l.state,
      P = l.db.P,
      ids: number[] = s.rosters[tid],
      by = ids.slice().sort((a, b) => P[b].ovr - P[a].ovr);
    if (l.isUser(s, tid)) continue;
    // everybody earns little, and only the best three can be traded
    by.forEach((id, i) => Object.assign(P[id], { amt: i < 3 ? 14 : 3, exp: l.Y, inc: [], rookieScale: null, ntc: i >= 3, dr: null }));
    const x = floorTradeIdea(l, s, tid);
    if (!x) continue;
    deals++;
    for (const id of x.bP) assert.fail(`${s.teams[tid].abbr} sent ${P[id].name} (${P[id].ovr}) for ${P[x.aP[0]].name} (${P[x.aP[0]].ovr})`);
  }
  console.log(`29 teams under the floor: ${deals} took on a contract, nobody sent a good player back`);
}
console.log('PASS: players, prospects and picks are priced on one scale.');
