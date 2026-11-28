import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { checkTrade, nums, teamSalary } from '../src/engine/cba';
import { aiTradeIdea, teamGain } from '../src/engine/tradeLogic';
import { newLeague } from './lib/headless.mts';

// A rebuilding seller and a contender have a fair, legal three-player deal.
// The old request search never considers it: every two-player offer is short
// of the seller's existing valuation even after its existing request discount.
const fixture = () => {
  const g: any = newLeague(20261129),
    s = g.state,
    P = g.db.P;
  Object.assign(s, { teams: s.teams.slice(0, 2), me: -1, managed: [], phase: 'regular', day: 40, god: false, cap: {}, assets: [] });
  for (const tid of [0, 1]) {
    s.rosters[tid] = s.rosters[tid].slice(0, 13);
    s.teams[tid].capAdj = 0;
    s.rosters[tid].forEach((id: number, i: number) => {
      Object.assign(P[id], { ctype: 'standard', amt: 1, age: 27, ovr: 40, pot: 40, exp: g.Y + 2, kicker: 0, inc: [] });
      for (const k of ['signed', 'ntc', 'extNoTrade', 'rookieScale', 'twoWay', 'capOverride', 'aiReq']) delete P[id][k];
    });
  }
  const star = s.rosters[0][0],
    pieces = s.rosters[1].slice(3, 6);
  Object.assign(P[star], { amt: 40, ovr: 85, pot: 85, aiReq: { season: g.Y, tid: 0, day: 30 } });
  s.rosters[1].slice(0, 3).forEach((id: number, i: number) => Object.assign(P[id], { ovr: 90 - i, pot: 90 - i, amt: 10 }));
  pieces.forEach((id: number, i: number) => Object.assign(P[id], { amt: 13.5, ovr: 70 - i, pot: 70 - i }));
  g.strategies = () => ({ 0: 'rebuild', 1: 'contend' });
  g.tradeP = (p: any, _strat: string, tid: number) =>
    p.id === star ? (tid === 0 ? 100 : 130) : pieces.includes(p.id) ? (tid === 0 ? 30 : 20) : 0;
  g.kVal = () => 0;
  return { g, s, P, star, pieces };
};
const f = fixture(),
  { g, s, star, pieces } = f;
assert(checkTrade(g, s, 1, 0, pieces, [star], [], []).ok, 'the missed package is legal under production trade rules');
assert(teamGain(g, s, 0, pieces, [star], [], [], 0.03) >= 0, 'seller accepts without changing its valuation');
assert(teamGain(g, s, 1, [star], pieces, [], [], 0.03) >= 0, 'buyer also accepts');
for (let i = 0; i < pieces.length; i++)
  for (let j = i + 1; j < pieces.length; j++)
    assert(teamGain(g, s, 0, [pieces[i], pieces[j]], [star], [], [], 0.03) < 0, 'every smaller old-search package is insufficient');
const before = JSON.stringify({
  rosters: s.rosters,
  assets: s.assets,
  players: Object.fromEntries([...pieces, star].map(id => [id, g.db.P[id]])),
});
const found = aiTradeIdea(g, s, () => 0.1);
if (process.argv.includes('--expect-miss')) {
  assert.equal(found, null, 'baseline misses the valid three-player trade');
  console.log('BASELINE CONFIRMED: fair, legal three-player requested-star package exists; old selector returns null.');
} else {
  assert(found && found.aP.length === 3 && found.bP.includes(star), 'search must find the fair three-player package');
  assert(checkTrade(g, s, found.a, found.b, found.aP, found.bP, found.aK, found.bK).ok);
  for (const [tid, getP, giveP, getK, giveK] of [
    [found.a, found.bP, found.aP, found.bK, found.aK],
    [found.b, found.aP, found.bP, found.aK, found.bK],
  ] as const)
    assert(teamGain(g, s, tid, getP, giveP, getK, giveK, 0.03) >= 0);
  assert.equal(
    JSON.stringify({ rosters: s.rosters, assets: s.assets, players: Object.fromEntries([...pieces, star].map(id => [id, g.db.P[id]])) }),
    before,
    'search proposes without mutating the league',
  );

  // A low-salary extra is absent from the old six-candidate search. Its value
  // is read once per side in fallback preparation, not once per subset.
  const memo = fixture(),
    extra = memo.s.rosters[1][9],
    scalarReads = new Map<string, number>(),
    rawValue = memo.g.tradeP;
  memo.g.tradeP = (p: any, st: string, tid: number, giving: boolean) => {
    if (p.id === extra) {
      const key = tid + ':' + giving;
      scalarReads.set(key, (scalarReads.get(key) || 0) + 1);
    }
    return rawValue(p, st, tid, giving);
  };
  const memoDeal = aiTradeIdea(memo.g, memo.s, () => 0.1);
  assert(memoDeal);
  assert.equal(scalarReads.get('0:false'), 1, 'seller reads the extra player once across all subsets and ranking');
  assert.equal(scalarReads.get('1:true'), 1, 'buyer reads the extra player once across all subsets');
  for (const [tid, getP, giveP, getK, giveK] of [
    [memoDeal.a, memoDeal.bP, memoDeal.aP, memoDeal.bK, memoDeal.aK],
    [memoDeal.b, memoDeal.aP, memoDeal.bP, memoDeal.aK, memoDeal.bK],
  ] as const)
    assert(teamGain(memo.g, memo.s, tid, getP, giveP, getK, giveK, 0.03) >= 0, 'cached decision agrees with original full teamGain');

  // The cheap path retains its original random draws and two-player packages.
  const cheap = fixture(),
    oldCheap = cheap.g.tradeP;
  cheap.g.tradeP = (p: any, st: string, tid: number, giving: boolean) =>
    p.id === cheap.star && tid === 0 ? 60 : oldCheap(p, st, tid, giving);
  let draws = 0;
  const cheapDeal = aiTradeIdea(cheap.g, cheap.s, () => {
    draws++;
    return 0.1;
  });
  assert(cheapDeal && cheapDeal.aP.length === 2);
  assert.equal(draws, 3, 'successful old path consumes no fallback random draws');

  const impossible = fixture();
  impossible.g.tradeP = (p: any, _st: string, tid: number) => (p.id === impossible.star ? (tid === 0 ? 10000 : 130) : 1);
  const impossibleBefore = JSON.stringify(impossible.g.toSave());
  assert.equal(
    aiTradeIdea(impossible.g, impossible.s, () => 0.1),
    null,
    'no discount or forced deal when valuation cannot work',
  );
  assert.equal(JSON.stringify(impossible.g.toSave()), impossibleBefore, 'unsuccessful search cannot mutate the save');

  const locked = fixture();
  locked.P[locked.star].ntc = true;
  locked.s.god = true;
  assert.equal(
    aiTradeIdea(locked.g, locked.s, () => 0.1),
    null,
    'AI still applies normal no-trade rules in God Mode',
  );
  const capped = fixture();
  capped.P[capped.star].amt = 80;
  capped.s.teams[1].capAdj = nums(capped.g).AP1 - teamSalary(capped.g, capped.s, 1) - 1;
  capped.s.cap[1] = { hardCap: 'AP1' };
  assert(!checkTrade(capped.g, capped.s, 1, 0, capped.pieces, [capped.star], [], []).ok);
  assert.equal(
    aiTradeIdea(capped.g, capped.s, () => 0.1),
    null,
    'a broader package cannot bypass matching or the hard cap',
  );
  for (const managed of [0, 1]) {
    const human = fixture();
    human.s.me = managed;
    human.s.managed = [managed];
    human.s.rejectTradeOffers = { [managed]: true };
    human.P[human.s.rosters[managed][0]].tradeStatus = { tid: managed, mode: 'untouchable' };
    assert.equal(
      aiTradeIdea(human.g, human.s, () => 0.1),
      null,
      'requested-star fallback never trades a human-managed roster',
    );
  }

  const picks = fixture();
  picks.g.tradeP = (p: any, _st: string, tid: number) => (p.id === picks.star ? (tid === 0 ? 100 : 130) : 0);
  picks.g.kVal = (_a: any, st: string) => (st === 'rebuild' ? 30 : 5);
  picks.s.assets = Array.from({ length: 4 }, (_, i) => ({ id: 'extra-second-' + i, yr: picks.g.Y + i, rd: 2, orig: 1, owner: 1 }));
  const draftDeal = aiTradeIdea(picks.g, picks.s, () => 0.1);
  assert(draftDeal && draftDeal.aK.length === 3, 'a fair package may need three draft assets');
  assert(checkTrade(picks.g, picks.s, draftDeal.a, draftDeal.b, draftDeal.aP, draftDeal.bP, draftDeal.aK, draftDeal.bK).ok);
  picks.P[picks.star].aiReq.season--;
  assert.equal(
    aiTradeIdea(picks.g, picks.s, () => 0.1),
    null,
    'expired requests do not widen ordinary trade search',
  );

  // Exhaust all eight fallback buyers with full candidate pools. Values cannot
  // satisfy the seller, and a second stress case passes value but fails payroll.
  // New fixture above trims teams to two; retain a normal nine-team world here.
  const full: any = newLeague(20261129),
    fs = full.state,
    fp = full.db.P;
  Object.assign(fs, { teams: fs.teams.slice(0, 9), me: -1, managed: [], phase: 'regular', day: 40, god: false, cap: {}, assets: [] });
  const stressStar = fs.rosters[0][0];
  for (let tid = 0; tid < 9; tid++) {
    fs.rosters[tid] = fs.rosters[tid].slice(0, 13);
    fs.teams[tid].capAdj = 0;
    fs.rosters[tid].forEach((id: number, i: number) => {
      Object.assign(fp[id], { amt: 1, ovr: i < 3 ? 90 - i : 40, ctype: 'standard', age: 27, exp: full.Y + 2, kicker: 0, inc: [] });
      for (const k of ['signed', 'ntc', 'extNoTrade', 'rookieScale', 'twoWay', 'capOverride', 'aiReq']) delete fp[id][k];
    });
    if (tid)
      for (let i = 0; i < 4; i++) fs.assets.push({ id: 'stress-second-' + tid + '-' + i, yr: full.Y + i, rd: 2, orig: tid, owner: tid });
  }
  Object.assign(fp[stressStar], { amt: 40, ovr: 95, aiReq: { season: full.Y, tid: 0, day: 30 } });
  fs.rosters[0].filter((id: number) => id !== stressStar).forEach((id: number) => (fp[id].ovr = 40));
  full.strategies = () => Object.fromEntries(fs.teams.map((t: any) => [t.tid, t.tid === 0 ? 'rebuild' : 'contend']));
  full.tradeP = (p: any, _st: string, tid: number) => (p.id === stressStar ? (tid === 0 ? 10000 : 130) : 1);
  full.kVal = () => 1;
  const time = (n: number) => {
    const start = performance.now();
    for (let i = 0; i < n; i++)
      assert.equal(
        aiTradeIdea(full, fs, () => 0.1),
        null,
      );
    return (performance.now() - start) / n;
  };
  const valueMs = time(5);
  fp[stressStar].amt = 80;
  full.tradeP = (p: any, _st: string, tid: number) => (p.id === stressStar ? (tid === 0 ? 100 : 130) : 30);
  full.kVal = () => 10;
  for (let tid = 1; tid < 9; tid++) {
    fs.teams[tid].capAdj = nums(full).AP1 - teamSalary(full, fs, tid) - 1;
    fs.cap[tid] = { hardCap: 'AP1' };
  }
  const capMs = time(5);
  const t0 = performance.now();
  for (let n = 0; n < 30; n++) aiTradeIdea(g, s, () => 0.1);
  console.log(
    'PASS: fair/legal requested-star search, unchanged valuations and no mutation; mean ' +
      ((performance.now() - t0) / 30).toFixed(2) +
      'ms/search; eight-buyer exhaustive value miss ' +
      valueMs.toFixed(2) +
      'ms, cap miss ' +
      capMs.toFixed(2) +
      'ms.',
  );
}
