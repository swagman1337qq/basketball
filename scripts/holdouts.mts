// Holdouts (engine/holdouts.ts): a star or starter nobody pays his price comes down after three weeks of free agency, never to the
// minimum, and takes a shorter deal from a team with cap space and a reason to want him.
import assert from 'node:assert/strict';
import { nums, stdIds, teamSalary, yosForContract } from '../src/engine/cba';
import { askOf } from '../src/engine/cbaFlow';
import { askingFloor, holdsOut, reasonsFor, SETTLE_DAY, settleDeal, settledNote } from '../src/engine/holdouts';
import { shiftOvr } from '../src/engine/ratings';
import { clr, newLeague } from './lib/headless.mts';

const league = (seed: number) => {
  const g: any = newLeague(seed),
    P = g.db.P,
    N = nums(g);
  g.state.fa.forEach((id: number) => P[id].ovr > 40 && shiftOvr(P[id], 40)); // nobody else worth the room
  // Every payroll at `total` million: over the cap unless a test gives a team room.
  const payroll = (tid: number, total: number) => {
    const ids = g.state.rosters[tid],
      k = total / teamSalary(g, g.state, tid);
    ids.forEach((id: number) => Object.assign(P[id], { amt: P[id].amt * k, inc: [], exp: g.Y + 1 }));
  };
  g.state.teams.forEach((t: any) => payroll(t.tid, N.TAX - 2));
  g.setState({ phase: 'fa', faStart: g.state.day, cap: {}, offerSheets: [], agentCalls: [] });
  // One of the free agents becomes the player a test needs.
  let next = 0;
  const agent = (ovr: number, age: number, more: any = {}) => {
    const p = P[g.state.fa[next++]];
    shiftOvr(p, ovr);
    Object.assign(p, { age, birdTid: null, rfa: null, noResign: null, retired: null, abroad: null, yos: Math.max(1, age - 20), ...more });
    p.ask = p.ask0 = askOf(g, p);
    return p;
  };
  const day = (d: number) => g.setState({ day: g.state.faStart + d });
  return { g, P, N, payroll, agent, day };
};

// The price: a star holds it for three weeks and never goes under about two thirds; a starter's never sinks to the minimum.
{
  const { g, N, agent } = league(84),
    star = agent(67, 27),
    starter = agent(55, 28),
    bench = agent(45, 28),
    market = askOf(g, star),
    min = N.min(yosForContract(g, starter));
  assert.ok(Math.abs(askingFloor(g, star, 10) - 0.95 * market) < 0.01 && Math.abs(askingFloor(g, star, 40) - 0.65 * market) < 0.01);
  assert.ok(askingFloor(g, starter, 40) >= 0.5 * askOf(g, starter) - 0.01 && askingFloor(g, starter, 40) > 1.5 * min - 0.01);
  assert.equal(askingFloor(g, bench, 40), 0);
  assert.ok(holdsOut(g, star) && holdsOut(g, starter) && !holdsOut(g, bench));
  shiftOvr(star, 58); // a bad injury: his price comes down with him
  assert.ok(askingFloor(g, star, 40) < 0.65 * market - 1);
}
// Who takes him: only a team with the room, never yours, for one or two years; a full bench is no obstacle.
{
  const { g, N, payroll, agent, day } = league(85),
    star = agent(66, 27);
  star.ask = +(star.ask0 * 0.75).toFixed(2);
  day(40);
  assert.equal(settleDeal(g, g.state, star), null, 'nobody has the room');
  payroll(g.state.me, N.CAP - star.ask - 5);
  assert.equal(settleDeal(g, g.state, star), null, 'yours is left to you');
  const T = g.state.teams.find((t: any) => t.tid !== g.state.me).tid;
  payroll(T, N.CAP - star.ask - 5);
  assert.ok(stdIds(g, g.state.rosters[T]).length >= 14);
  for (let i = 0; i < 20; i++) {
    const d = settleDeal(g, g.state, star)!;
    assert.ok(d.tid === T && d.why && d.terms.years <= 2 && d.terms.amt >= star.ask && d.terms.amt < star.ask0, JSON.stringify(d));
  }
  star.noResign = { tid: T, season: g.Y };
  assert.equal(settleDeal(g, g.state, star), null, 'he asked out of this team');
  star.noResign = null;
  // His old team pays more, for longer.
  Object.assign(star, { birdTid: T, birdYrs: 3, prevAmt: 30 });
  const back = settleDeal(g, g.state, star)!;
  assert.ok(back.tid === T && back.terms.amt > star.ask * 1.05 && back.terms.years >= 2, JSON.stringify(back));
  assert.match(settledNote(star, 40, back.why), /settled after 5 weeks/);
}
// Why: the position a team lacks, a veteran for young players, a contract to trade later, the salary minimum.
{
  const { g, P, N, payroll, agent } = league(86),
    s = g.state,
    T = s.teams.find((t: any) => t.tid !== s.me).tid,
    vet = agent(56, 33),
    kinds = () => reasonsFor(g, g.state, T, vet).map(r => r.k);
  vet.pers = { ...vet.pers, pro: 1, volatile: 0, padder: 0 };
  const plan = g.strategies;
  g.strategies = (...a: any[]) => ({ ...plan.apply(g, a), [T]: 'rebuild' });
  s.rosters[T].forEach((id: number, i: number) => {
    shiftOvr(P[id], i < 3 ? 53 : 44);
    Object.assign(P[id], { age: i < 3 ? 21 : 27, grp: vet.grp === 'G' ? 'W' : 'G' });
  });
  payroll(T, N.FLOOR - 30);
  for (const k of ['mentor', 'starter', 'trade', 'need', 'floor']) assert.ok(kinds().includes(k as any), k + ': ' + kinds());
  vet.pers.volatile = 1;
  payroll(T, N.TAX);
  assert.ok(!kinds().includes('mentor') && !kinds().includes('floor'), String(kinds()));
}
// In free agency itself: nobody has the room for five stars' prices. They wait three weeks, then sign for less, and the log says why.
{
  const { g, N, payroll, agent } = league(87),
    stars = [26, 27, 27, 28, 28].map(age => agent(66, age, { yos0: 7, stats: [] })), // the same price for all of them
    room = stars[0].ask0 * 0.72,
    free = (p: any) => g.state.fa.includes(p.id);
  g.state.teams.forEach((t: any) => t.tid !== g.state.me && payroll(t.tid, N.CAP - room));
  for (let i = 0; i < 23 && g.state.phase === 'fa' && stars.some(free); i++) {
    if (g.faDayOf(g.state) <= SETTLE_DAY)
      stars.filter(free).forEach(p => assert.ok(p.ask >= 0.94 * p.ask0, p.name + ' holds out for three weeks'));
    clr(g);
    g.advanceFA(4);
  }
  assert.ok(new Set(stars.map(p => p.ask0)).size === 1);
  const lines = stars.map(p => g.state.lgLog.find((x: any) => x.pids?.includes(p.id))?.text || ''),
    settled = lines.filter(l => /settled after \d+ weeks/.test(l));
  stars.forEach(p => {
    assert.ok(!free(p) && g.state.teams.some((t: any) => g.state.rosters[t.tid].includes(p.id)), p.name + ' has a team');
    assert.ok(p.amt > p.ask0 * 0.5 && p.amt > 3 * N.min(5), `${p.name}: ${p.amt} of ${p.ask0}`);
  });
  // (a team can make more room with a trade and pay one of them in full)
  assert.ok(settled.length >= 3, `${settled.length} of 5 settled: ${lines.join(' | ')}`);
  console.log(`holdouts: ok (${settled.length} of 5 stars settled; ${settled[0]})`);
}
