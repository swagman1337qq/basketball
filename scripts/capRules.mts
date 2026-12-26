// Salary cap rules (2026-12-05, cba.ts capRules): the classic NBA soft cap (before the 2023 CBA) is the default for new
// leagues; the 2023 aprons are a challenge in Settings, and leagues made before keep them. Checks both rule sets: the
// default and the old-save migration, the classic exceptions (full mid-level under the apron with a hard cap there,
// taxpayer mid-level above it without one, bi-annual), classic trade matching (175% + $100K / +$5M / 125% + $100K,
// 125% + $100K over the tax), no apron limits in classic (aggregation, frozen pick, buyouts, TPE above the apron), the
// apron rules when chosen, and the extension raise (120% classic, 140% aprons).
//
//   npx tsx scripts/capRules.mts
import assert from 'node:assert/strict';
import { Game } from '../src/engine/Game';
import {
  capRules,
  checkTrade,
  extensionRules,
  matchLimit,
  nums,
  rulesOf,
  setCap,
  signingMethods,
  stdIds,
  teamSalary,
  tradeHit,
} from '../src/engine/cba';
import { applySigning, buyoutBlocked } from '../src/engine/contracts';
import { newLeague } from './lib/headless.mts';

const g: any = newLeague(5);
const s = g.state,
  P = g.db.P;

// 1. New leagues use the classic cap; a save with no capRules (made before 2026-12-05) loads with the aprons.
assert.equal(capRules(g), 'classic', 'a new league uses the classic soft cap');
{
  const data = JSON.parse(JSON.stringify({ db: { ...g.db, C: undefined }, state: g.state }));
  delete data.state.capRules;
  assert.equal(capRules(Game.load(data)), 'aprons', 'a league from before the classic cap keeps its aprons');
  assert.equal(rulesOf({ capEasy: true, capRules: 'classic' }), 'hard', 'cap easy mode overrides');
  assert.equal(rulesOf({ easyContracts: true, capRules: 'classic' }), 'simple', 'easy contracts override');
}

// 2. Classic figures: the 2017 CBA's shares of the cap.
const N = nums(g);
assert.ok(Math.abs(N.NTMLE / N.CAP - 0.0848) < 0.001 && Math.abs(N.TPMLE / N.CAP - 0.0517) < 0.001, 'classic mid-levels');
assert.ok(Math.abs(N.ROOM / N.CAP - 0.0437) < 0.001 && Math.abs(N.TAX_STEP / N.CAP - 0.0404) < 0.001, 'room exception and tax step');
s.capRules = 'aprons';
assert.ok(nums(g).NTMLE > N.NTMLE && nums(g).TPMLE < N.TPMLE, 'the aprons use the 2023 figures');
s.capRules = 'classic';

// 3. Classic signing: a free agent without Bird rights, a team with an open roster spot and payroll set by capAdj.
// (A team that has used its cap space this season has no mid-level left, so not one of those.)
const T = [3, 4, 5, 9, 10, 11].find(t => !s.cap?.[t]?.exc?.used?.length)!,
  fa = (s.fa as number[]).map(id => P[id]).filter((p: any) => p.birdTid !== T && !p.rfa)[0];
s.rosters[T] = stdIds(g, s.rosters[T]).slice(0, 13);
const payTo = (tid: number, v: number) => {
  s.teams[tid].capAdj = 0;
  s.teams[tid].capAdj = +(v - teamSalary(g, s, tid)).toFixed(2);
};
const meth = (k: string) => signingMethods(g, s, T, fa).find(m => m.key === k)!;
payTo(T, N.AP1 - N.NTMLE - 3); // over the cap, well under the apron
assert.ok(
  meth('ntmle').ok && meth('ntmle').hardCap === 'AP1' && meth('ntmle').maxYears === 4,
  'under the apron: the full mid-level, hard cap',
);
assert.ok(!meth('tpmle').ok, 'under the apron the taxpayer mid-level is not the one to use');
assert.ok(meth('bae').ok && meth('bae').hardCap === 'AP1', 'the bi-annual hard-caps at the apron');
payTo(T, N.AP1 + 4); // above the apron
assert.ok(!meth('ntmle').ok && !meth('bae').ok, 'above the apron: no full mid-level or bi-annual');
const tp = meth('tpmle');
assert.ok(tp.ok && !tp.hardCap && tp.maxYears === 3, 'above the apron: the taxpayer mid-level, 3 years, no hard cap');
{
  const box = { rosters: { ...s.rosters }, fa: s.fa.slice(), overseas: (s.overseas || []).slice(), cap: { ...(s.cap || {}) } };
  applySigning(g, s, box, T, fa, { method: 'tpmle', amt: Math.min(2, tp.maxFirst), years: 2 });
  assert.ok(!box.cap[T]?.hardCap, 'signing with the classic taxpayer mid-level leaves no hard cap');
}

// 4. Classic trade matching.
const below = N.TAX - 10,
  over = N.TAX + 5;
assert.ok(Math.abs(matchLimit(g, 2, below) - (2 * 1.75 + N.TRADE_BUF)) < 1e-9, '175% + $100K for a small salary');
assert.ok(
  Math.abs(matchLimit(g, (N.TRADE_SMALL + N.TRADE_BIG) / 2, below) - ((N.TRADE_SMALL + N.TRADE_BIG) / 2 + N.TRADE_ADD)) < 1e-9,
  'outgoing + $5M',
);
assert.ok(
  Math.abs(matchLimit(g, N.TRADE_BIG + 10, below) - ((N.TRADE_BIG + 10) * 1.25 + N.TRADE_BUF)) < 1e-9,
  '125% + $100K for a big salary',
);
assert.ok(Math.abs(matchLimit(g, 2, over) - (2 * 1.25 + N.TRADE_BUF)) < 1e-9, '125% + $100K over the tax');
assert.ok(Math.abs(N.TRADE_BUF / N.CAP - 0.1 / 123.655) < 1e-5 && Math.abs(N.TRADE_ADD / N.CAP - 5 / 123.655) < 1e-4, 'the 2017 amounts');

// 5. No apron limits in classic: a team far above the old 2nd apron combines salaries and trades its furthest first.
const A = 6,
  B = 7,
  hit = (id: number) => tradeHit(g, P[id]),
  // (a player on a minimum deal needs no matching)
  cheap = (tid: number): number[] =>
    stdIds(g, s.rosters[tid])
      .filter((id: number) => P[id].ctype !== 'min')
      .sort((x: number, y: number) => hit(x) - hit(y));
// Two of A's players for one of B's who makes more than either of them but no more than both: only together do they match him.
let outA: number[] = [],
  inB: number | undefined;
for (let i = 0; inB == null && i + 1 < cheap(A).length; i++) {
  outA = cheap(A).slice(i, i + 2);
  inB = cheap(B).find(id => hit(id) > hit(outA[1]) + 0.5 && hit(id) <= hit(outA[0]) + hit(outA[1]));
}
const far = Math.max(...s.assets.filter((k: any) => k.rd === 1).map((k: any) => k.yr)),
  farPick = s.assets.find((k: any) => k.rd === 1 && k.yr === far && k.owner === A)?.id;
payTo(A, N.AP2 + 15);
assert.ok(inB != null && farPick, 'a player to take back and the furthest first');
{
  const r = checkTrade(g, s, A, B, outA, [inB], farPick ? [farPick] : [], []);
  assert.ok(!r.errs.some((e: string) => /aggregate|frozen/.test(e)), 'classic: no aggregation limit or frozen pick: ' + r.errs.join(' | '));
  s.capRules = 'aprons';
  const r2 = checkTrade(g, s, A, B, outA, [inB], farPick ? [farPick] : [], []);
  assert.ok(
    r2.errs.some((e: string) => /aggregate/.test(e)),
    'aprons: no combining salaries above the 2nd apron',
  );
  if (farPick)
    assert.ok(
      r2.errs.some((e: string) => /frozen/.test(e)),
      'aprons: the furthest first is frozen above the 2nd apron',
    );
  s.capRules = 'classic';
}

// 6. Buyouts: an apron rule only.
const vet = { id: -1, waived: { season: g.Y, prevAmt: N.NTMLE + 5 } };
s.phase = 'regular';
payTo(A, N.AP1 + 3);
assert.equal(buyoutBlocked(g, s, A, vet), false, 'classic: any team can sign a bought-out player');
s.capRules = 'aprons';
assert.equal(buyoutBlocked(g, s, A, vet), true, 'aprons: not above the 1st apron');
s.capRules = 'classic';
s.phase = 'preseason';

// 7. Extensions start at up to 120% under the classic cap, 140% under the aprons.
{
  const E = [8, 12, 13, 14, 15, 16].find(t =>
      stdIds(g, s.rosters[t]).some((id: number) => !P[id].rookieScale && P[id].amt > 15 && P[id].amt < 25),
    )!,
    p = stdIds(g, s.rosters[E])
      .map((id: number) => P[id])
      .find((q: any) => !q.rookieScale && q.amt > 15 && q.amt < 25);
  assert.ok(p, 'a veteran to extend');
  {
    const avg = 1;
    const cl = extensionRules(g, s, p, E, 3, avg).ordinaryMax;
    s.capRules = 'aprons';
    const ap = extensionRules(g, s, p, E, 3, avg).ordinaryMax;
    s.capRules = 'classic';
    const last = g.salAt(p, p.exp);
    assert.ok(Math.abs(cl - Math.min(cl, last * 1.2)) < 0.02 && ap > cl, 'classic 120% (' + cl + ') vs aprons 140% (' + ap + ')');
  }
}

// 8. Hard cap at the apron after the full mid-level, enforced in trades too.
{
  s.cap = setCap(s, A, { hardCap: 'AP1' });
  payTo(A, N.AP1 - 0.3);
  const pays = (lo: number) => cheap(B).find(id => hit(id) > hit(lo) + 1 && hit(id) < hit(lo) * 1.7),
    lo = cheap(A).find(id => pays(id) != null)!,
    hi = lo == null ? undefined : pays(lo);
  assert.ok(hi != null, 'a player paid a little more');
  {
    const r = checkTrade(g, s, A, B, [lo], [hi], [], []);
    assert.ok(
      r.errs.some((e: string) => /hard-capped at the apron/.test(e)),
      'a hard-capped team can’t end above the apron: ' + r.errs.join(' | '),
    );
  }
}
console.log(
  'Cap rules passed: classic default and old saves on the aprons, classic exceptions, matching, no apron limits, apron rules when chosen, extensions, hard cap.',
);
