import assert from 'node:assert/strict';
import { Game } from '../src/engine/Game';
import { fillRoster, acceptQualifyingOffers } from '../src/engine/cbaFlow';
import { deadThis, nums, stdIds, teamSalary, checkTrade, tradeHit } from '../src/engine/cba';
import { waivePlayer } from '../src/engine/contracts';
import { mulberry32 } from '../src/engine/rng';

function fixture(rule: 'classic' | 'aprons', hard: 'AP1' | 'AP2' | null, count: number) {
  Math.random = mulberry32(20401204);
  const g: any = Game.create(20401204, [0], { spectate: true });
  g.state.capRules = rule;
  g.state.phase = 'preseason';
  const tid = 8,
    P = g.db.P,
    N = nums(g);
  const all = [...g.state.rosters[tid], ...g.state.fa];
  g.state.rosters[tid] = all.slice(0, count);
  g.state.fa = all.slice(count);
  for (const id of g.state.fa) {
    const p = P[id];
    delete p.rfa;
    p.yos0 = 0;
    p.stats = [];
    p.ovr = 35;
  }
  g.state.cap[tid] = { ...g.state.cap[tid], hardCap: hard };
  const box = { rosters: { ...g.state.rosters }, fa: [...g.state.fa], cap: { ...g.state.cap }, overseas: [] };
  const limit = hard === 'AP2' ? N.AP2 : N.AP1;
  const payroll = () => teamSalary(g, { ...g.state, ...box }, tid);
  const room = (value: number) => {
    g.state.teams[tid].capAdj = 0;
    g.state.teams[tid].capAdj = +(limit - value - payroll()).toFixed(2);
  };
  return { g, tid, P, N, box, payroll, room, limit };
}
const failures: string[] = [];
const test = (name: string, fn: () => void) => {
  try {
    fn();
    console.log('PASS', name);
  } catch (e) {
    failures.push(name);
    console.error('FAIL', name, String(e));
  }
};

for (const rule of ['classic', 'aprons'] as const)
  for (const hard of ['AP1', 'AP2'] as const) {
    test(rule + '/' + hard + ': never sign beyond hard cap', () => {
      const f = fixture(rule, hard, 13);
      f.room(0.01);
      const history = JSON.stringify(Object.values(f.P).map((p: any) => p.stats));
      const signed = fillRoster(f.g, f.g.state, f.box, f.tid, []);
      assert.equal(signed.length, 0);
      assert(f.payroll() <= f.limit + 0.005);
      assert.equal(JSON.stringify(Object.values(f.P).map((p: any) => p.stats)), history);
    });
    test(rule + '/' + hard + ': save room for remaining roster spots', () => {
      const f = fixture(rule, hard, 12);
      const expensive = f.P[f.box.fa[0]];
      expensive.yos0 = 1;
      expensive.ovr = 90;
      f.room(2 * f.N.min(0) + 0.01);
      fillRoster(f.g, f.g.state, f.box, f.tid, []);
      assert.equal(stdIds(f.g, f.box.rosters[f.tid]).length, 14);
      assert(!f.box.rosters[f.tid].includes(expensive.id));
      assert(f.payroll() <= f.limit + 0.005);
    });
    test(rule + '/' + hard + ': qualifying offer leaves a complete legal roster', () => {
      const f = fixture(rule, hard, 10);
      const p = f.P[f.box.fa[0]];
      p.rfa = { tid: f.tid, qo: 4 * f.N.min(0) };
      f.room(4 * f.N.min(0) + 0.01);
      const log: any[] = [];
      acceptQualifyingOffers(f.g, f.g.state, f.box, log, {});
      fillRoster(f.g, f.g.state, f.box, f.tid, log);
      assert.equal(stdIds(f.g, f.box.rosters[f.tid]).length, 14);
      assert(f.payroll() <= f.limit + 0.005, String(f.payroll()));
    });
  }

test('uncapped team can still fill its roster above the apron', () => {
  const f = fixture('classic', null, 13);
  f.room(0.01);
  assert.equal(fillRoster(f.g, f.g.state, f.box, f.tid, []).length, 1);
  assert.equal(stdIds(f.g, f.box.rosters[f.tid]).length, 14);
});
test('one-year veteran minimum uses its actual two-year cap charge', () => {
  const f = fixture('aprons', 'AP1', 13);
  const p = f.P[f.box.fa[0]];
  f.box.fa = [p.id];
  p.yos0 = 10;
  f.room(f.N.min(2) + 0.01);
  assert.equal(fillRoster(f.g, f.g.state, f.box, f.tid, []).length, 1);
  assert(f.payroll() <= f.limit + 0.005);
});
test('easy contracts retain their intentional minimum-salary exception', () => {
  const f = fixture('classic', 'AP2', 13);
  f.g.state.easyContracts = true;
  f.room(0.01);
  assert.equal(fillRoster(f.g, f.g.state, f.box, f.tid, []).length, 1);
});
test('trade preserves pending qualifying offers as well as minimum spots', () => {
  const f = fixture('classic', 'AP1', 13);
  const s = f.g.state,
    A = f.tid,
    B = 5;
  const pay = (id: number) => tradeHit(f.g, f.P[id]),
    pair = (more: (x: number, y: number) => boolean) =>
      s.rosters[A].flatMap((x: number) =>
        s.rosters[B].filter((y: number) => pay(x) > 4 && more(pay(x), pay(y))).map((y: number) => [x, y]),
      )[0],
    [a, b] = pair((x, y) => y > x + 0.4 && y < x * 1.25),
    q = f.P[f.box.fa[0]];
  q.rfa = { tid: A, qo: 5 * f.N.min(0) };
  const plus = tradeHit(f.g, f.P[b]) - tradeHit(f.g, f.P[a]);
  f.room(plus + 2 * f.N.min(0));
  const r = checkTrade(f.g, s, A, B, [a], [b], [], []);
  assert(
    r.errs.some((e: string) => /hard-capped/.test(e)),
    JSON.stringify(r),
  );
  // Over its line already, it may still make a trade that lowers its payroll.
  const [c, d] = pair((x, y) => y < x - 0.4 && y > x * 0.8);
  assert(checkTrade(f.g, s, A, B, [c], [d], [], []).ok, 'a trade that lowers its payroll stays open');
});
// A raise projected in free agency is the salary the summer's rollover stores, to the cent (2026-12-20: unrounded, a
// team reserved its minimum spots exactly in free agency, then sat a cent over the apron at camp and couldn't fill).
{
  Math.random = mulberry32(5);
  const g: any = Game.create(5, [0], { spectate: true });
  const p = g.db.P[g.state.rosters[3][0]];
  Object.assign(p, { amt: 13.37, raiseBase: 13.37, raise: 0.05, exp: g.Y + 3, capOverride: undefined, inc: [] });
  delete p.signed;
  g.state.phase = 'fa';
  const projected = g.capHit(p);
  assert.equal(projected, +(13.37 + 13.37 * 0.05).toFixed(2), 'projected at the cent');
  assert.equal(projected, g.salAt(p, g.Y + 1), 'equal to the salary the rollover stores');
}
// A summer's payroll counts what the team owes next season to players it waived (2026-12-26: it counted the season just
// played, so waiving a player in July freed his whole salary until opening night, and a hard-capped team whose dead money
// went up that fall opened the season with 11 to 13 players).
{
  Math.random = mulberry32(6);
  const g: any = Game.create(6, [0], { spectate: true }),
    s = g.state,
    p = g.db.P[s.rosters[4].find((id: number) => g.db.P[id].amt > 8)];
  Object.assign(p, { exp: g.Y + 2, raise: 0.05, raiseBase: p.amt, capOverride: undefined, inc: [], opt: undefined });
  delete p.signed;
  s.phase = 'fa';
  s.cap[4] = { ...s.cap[4], dead: [{ pid: 1, name: 'Waived before', amts: { [g.Y]: 2, [g.Y + 1]: 3 }, mode: 'waive', season: g.Y }] };
  const box: any = { rosters: { ...s.rosters }, fa: [...s.fa], cap: { ...s.cap }, overseas: [] },
    pay = (phase: string) => teamSalary(g, { ...s, rosters: box.rosters, cap: box.cap, phase }, 4),
    before = pay('fa');
  waivePlayer(g, s, box, 4, p, 'waive', 0, false);
  assert.equal(pay('fa'), before, 'waiving a player with next season guaranteed frees no room in the summer');
  assert.equal(deadThis(g, s, 4), 3, 'free agency counts next season’s dead money');
  assert.equal(deadThis(g, { ...s, phase: 'regular' }, 4), 2, 'the season counts its own');
}
assert.equal(failures.length, 0, failures.join('; '));
console.log('hard-cap roster and qualifying-offer checks passed');
