// Opening night with every computer team far under the salary floor: a team lets a player go only for a better free agent and
// never pays the one it has just let go (2026-12-25: Indiana cut a man and gave him $22.6M the same day).
import assert from 'node:assert/strict';
import { nums } from '../src/engine/cba';
import { shiftOvr } from '../src/engine/ratings';
import { newLeague } from './lib/headless.mts';

// Everybody is a useful player on a cheap contract that ends this season; `left` are the free agents worth signing.
function openingNight(left: number[]) {
  const g: any = newLeague(82),
    P = g.db.P,
    min = nums(g).min(2);
  (Object.values(g.state.rosters).flat() as number[]).forEach(id => {
    Object.assign(P[id], { amt: min, exp: g.Y, inc: [], rookieScale: false, tx: [] });
    if (P[id].ovr < 48) shiftOvr(P[id], 48);
  });
  g.state.fa.forEach((id: number, i: number) => shiftOvr(P[id], left[i] ?? 38));
  g.setState({ phase: 'preseason', lgLog: [] });
  g.startSeason();
  const s = g.state;
  assert.equal(s.phase, 'regular');
  const moves = (Object.values(P) as any[]).flatMap(p => (p.tx || []).filter((e: any) => e.season === g.Y).map((e: any) => ({ ...e, p }))),
    gone = moves.filter(e => e.k === 'waive' && e.tid > 0),
    signed = s.lgLog.filter((x: any) => /to reach the salary floor/.test(x.text)).map((x: any) => P[x.pids[0]]);
  for (const e of gone)
    assert(!moves.some(x => x.k === 'sign' && x.tid === e.tid && x.p === e.p), `${s.teams[e.tid].abbr} signed ${e.p.name} back`);
  return { gone, signed };
}

const nobody = openingNight([]);
assert.equal(nobody.signed.length, 0, 'nobody worth signing was left');
const good = openingNight([60, 58, 56]);
assert.equal(good.signed.filter((p: any) => p.ovr >= 56).length, 3, 'all three good ones were signed to reach the floor');
console.log(
  `floor signings: ok (nobody good left: ${nobody.gone.length} let go; three left: ${good.signed.length} signed, ${good.gone.length} let go)`,
);
