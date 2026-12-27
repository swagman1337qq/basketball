// October (2026-12-27, rosterRoom.ts): a computer team with more players than roster spots lets the end of its bench go, and trades
// a player it would still have to pay. It cuts one of those only if no team wants him, and never takes players it has no spot
// for. Fixtures: every player of the league gets a plain contract, so each case differs in one thing only.
import assert from 'node:assert/strict';
import { checkTrade, nums, seasonMax, stdIds, teamSalary } from '../src/engine/cba';
import { cheapToCut, endOfBench, hasRoom, owedTo, pickCut, spotForSigning, spotsFor } from '../src/engine/rosterAI';
import { cutDown, roomTrade } from '../src/engine/rosterRoom';
import { aiTradeIdea, teamGain } from '../src/engine/tradeLogic';
import { mulberry32 } from '../src/engine/rng';
import { newLeague } from './lib/headless.mts';

const EXTRAS = ['signed', 'ntc', 'extNoTrade', 'rookieScale', 'twoWay', 'aiReq', 'inj', 'rfa', 'waived', 'kicker', 'opt', 'ext', 'tx'];
// Training camp: every team has fifteen men (thirteen where `open` says so) from 58 down to 44, paid what they're worth and under
// contract for two more seasons.
const g: any = newLeague(101),
  start = structuredClone({ P: g.db.P, rosters: g.state.rosters, fa: g.state.fa, assets: g.state.assets, teams: g.state.teams });
function camp(open: number[] = []) {
  const { P: players, ...rest } = structuredClone(start);
  Object.assign(g.db.P, players);
  g.setState({ ...rest, managed: [], me: -1, spectator: true, phase: 'fa', faStart: g.state.day, cap: {} });
  const s = g.state,
    P = g.db.P,
    free: number[] = s.fa.slice(),
    plain = (id: number, i: number) => {
      const p = P[id];
      EXTRAS.forEach(k => delete p[k]);
      Object.assign(p, { ctype: 'standard', age: 28, ovr: 58 - i, pot: 58 - i, inc: [], exp: g.Y + 2, birdTid: null, cls: undefined });
      p.amt = +Math.max(nums(g).min(5), g.fair(p.ovr)).toFixed(2);
    };
  for (const t of s.teams) {
    const ids = stdIds(g, s.rosters[t.tid]);
    while (ids.length < 15) ids.push(free.shift()!);
    s.rosters[t.tid] = ids.slice(0, open.includes(t.tid) ? 13 : 15);
    ids.slice(s.rosters[t.tid].length).forEach(id => free.push(id));
    s.rosters[t.tid].forEach(plain);
    t.capAdj = 0;
  }
  s.fa = free;
  const add = (tid: number, x: any) => {
    const id = free.shift()!;
    plain(id, 0);
    Object.assign(P[id], x);
    s.rosters[tid] = [...s.rosters[tid], id];
    return id;
  };
  const run = () => {
    const box: any = { rosters: { ...s.rosters }, fa: s.fa.slice(), overseas: [], cap: { ...s.cap }, assets: s.assets },
      log: any[] = [];
    cutDown(g, s, box, log, mulberry32(7));
    return { box, log, cut: log.filter(e => e.type === 'Release').flatMap(e => e.pids), trades: log.filter(e => e.type === 'Trade') };
  };
  return { s, P, add, run };
}

// 1. The end of the bench goes first: a 40 on the minimum, not the 52 who's owed $24M.
{
  const { s, add, run } = camp(),
    paid = add(3, { ovr: 52, pot: 52, amt: 12 }),
    end = add(3, { ovr: 40, pot: 40, age: 30, amt: nums(g).min(8), exp: g.Y + 1 });
  assert.ok(endOfBench(g, s, 3, s.rosters[3]).includes(end) && !cheapToCut(g, s, g.db.P[paid]));
  assert.ok(pickCut(g, s, 3, s.rosters[3])!.p.id === end, 'a 40 on the minimum is the one who goes');
  const { box, cut } = run();
  assert.ok(cut.includes(end) && !cut.includes(paid), 'the paid player stays');
  s.teams.forEach((t: any) => assert.ok(stdIds(g, box.rosters[t.tid]).length <= seasonMax(s), t.abbr + ' is down to the limit'));
  console.log('  end of the bench first');
}

// 2. Two paid players too many and teams with open spots: players are traded, and nobody who can play or earns real money is cut
// (a 44 on the minimum may be: a team would want a draft pick to take him).
{
  const { s, P, add, run } = camp([5, 9, 14, 20]),
    extra = [add(3, { ovr: 53, pot: 53, amt: 14 }), add(3, { ovr: 50, pot: 50, amt: 9 })],
    owed = extra.reduce((a, id) => a + owedTo(g, s, P[id]), 0);
  assert.ok(owed > 40 && spotsFor(g, s, 3) < 0, 'two men too many, $' + owed.toFixed(0) + 'M still to pay');
  const { box, cut, trades } = run();
  cut.forEach((id: number) =>
    assert.ok(P[id].ovr < 47 && owedTo(g, s, P[id]) < 7, 'cut a ' + P[id].ovr + ' owed $' + owedTo(g, s, P[id]) + 'M'),
  );
  assert.ok(trades.length >= 1, 'a player is traded');
  assert.ok(stdIds(g, box.rosters[3]).length <= 15);
  assert.ok(
    trades.every((e: any) => /roster spots/.test(e.text)),
    'the league log says why',
  );
  const all = Object.values(box.rosters).flat();
  assert.equal(new Set(all).size, all.length, 'nobody plays for two teams');
  s.teams.forEach((t: any) => assert.ok(stdIds(g, box.rosters[t.tid]).length <= 15));
  console.log(
    '  paid players are traded: ' +
      trades
        .map((e: any) => e.text)
        .join(' | ')
        .slice(0, 220),
  );
}

// 3. The trade is legal, both teams come out right, and the partner has the spot and its owner's money for it.
{
  const { s, P, add } = camp([5, 9]);
  add(3, { ovr: 53, pot: 53, amt: 14 });
  const x = roomTrade(g, s, 3, 40, mulberry32(3))!;
  assert.ok(x && x.a === 3 && x.aP.length === x.bP.length + 1, 'one player fewer');
  assert.ok(checkTrade(g, { ...s, god: false }, x.a, x.b, x.aP, x.bP, x.aK, x.bK).ok, 'the league office approves');
  assert.ok(teamGain(g, s, x.b, x.aP, x.bP, x.aK, x.bK, 0.03) >= 0, 'the other team gains');
  assert.ok(hasRoom(g, s, x.b, x.bP, x.aP), 'and has the roster spot');
  const top3 = [...s.rosters[3]].sort((a: number, b: number) => P[b].ovr - P[a].ovr).slice(0, 3);
  assert.ok(!x.aP.some(id => top3.includes(id)), 'never one of its three best');
  const add2 = x.aP.reduce((a, id) => a + P[id].amt, 0) - x.bP.reduce((a, id) => a + P[id].amt, 0);
  assert.ok(add2 <= 0 || teamSalary(g, s, x.b) + add2 <= Math.max(nums(g).CAP, g.teamCeiling(s.teams[x.b])) + 0.01);
  // A team it may lose nothing to: no fair price, no trade.
  assert.equal(roomTrade(g, { ...s, rosters: { ...s.rosters, 5: s.rosters[7], 9: s.rosters[8] } }, 3, -1000), null);
  console.log('  legal and fair: ' + x.why);
}

// 4. Nobody has a spot: the one it costs least to lose goes, never a starter with money left.
{
  const { s, P, add, run } = camp(),
    good = add(3, { ovr: 53, pot: 53, amt: 14 });
  s.teams.forEach((t: any) =>
    s.rosters[t.tid].forEach((id: number) => Object.assign(P[id], { amt: Math.max(P[id].amt, 5), exp: g.Y + 2 })),
  );
  assert.equal(
    s.teams.filter((t: any) => t.tid !== 3 && spotsFor(g, s, t.tid) > 0).length,
    0,
    'every roster is full and nobody is cheap to cut',
  );
  const { cut, trades } = run();
  assert.equal(trades.length, 0);
  assert.equal(cut.length, 1);
  assert.ok(cut[0] !== good && P[cut[0]].ovr < 47, 'a ' + P[cut[0]].ovr + ' goes, not the 53');
  console.log('  nobody has a spot: the ' + P[cut[0]].ovr + ' goes');
}

// 5. Signings: no spot for a free agent on a full team, unless a man at the end of the bench is clearly worse and cheap to cut.
{
  const { s, P, add } = camp([5]),
    fa = s.fa[s.fa.length - 1];
  Object.assign(P[fa], { ovr: 54, pot: 54, age: 28 });
  assert.equal(spotForSigning(g, s, 5, P[fa]), true, 'an open spot');
  assert.equal(spotForSigning(g, s, 3, P[fa]), false, 'fifteen men with real contracts');
  s.rosters[3] = s.rosters[3].slice(0, 14);
  add(3, { ovr: 40, pot: 40, age: 30, amt: nums(g).min(8), exp: g.Y + 1 });
  assert.equal(spotForSigning(g, s, 3, P[fa]), true, 'the 40 on the minimum makes way');
  P[fa].ovr = P[fa].pot = 41;
  assert.equal(spotForSigning(g, s, 3, P[fa]), false, 'not for a man no better than he is');
  console.log('  signings count the spots');
}

// 6. Computer trades: a full team doesn't take two for one in the season, and nobody ends the summer with more than he can keep.
{
  const { s } = camp([2, 4, 6]);
  const rnd = mulberry32(11);
  let n = 0;
  for (const phase of ['fa', 'regular'])
    for (let i = 0; i < 60; i++) {
      const st = { ...s, phase, day: phase === 'fa' ? s.day : 90 },
        x = aiTradeIdea(g, st, rnd);
      if (!x) continue;
      n++;
      for (const [t, out, inn] of [
        [x.a, x.aP, x.bP],
        [x.b, x.bP, x.aP],
      ] as [number, number[], number[]][])
        assert.ok(hasRoom(g, st, t, out, inn), phase + ': a trade with a player more than ' + s.teams[t].abbr + ' has spots for');
    }
  console.log('  ' + n + ' computer trades, all within the roster spots');
}

// 7. A cut still costs what the contract says: the money he's owed stays on the books.
{
  const { s, P, add, run } = camp(),
    end = add(3, { ovr: 38, pot: 38, age: 33, amt: nums(g).min(8), exp: g.Y + 1 }),
    owed = owedTo(g, s, P[end]);
  const { box, cut } = run();
  assert.deepEqual(cut, [end]);
  const dead = (box.cap[3]?.dead || []).find((d: any) => d.pid === end);
  assert.ok(owed > 0 && Math.abs(Object.values(dead.amts as Record<string, number>).reduce((a, x) => a + x, 0) - owed) < 0.02);
  console.log('  the money of a cut player stays on the books');
}
console.log('PASS octoberCuts');
