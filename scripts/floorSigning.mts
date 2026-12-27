// Opening night with every computer team far under the salary floor: a team lets a player go only for a better free agent and
// never pays the one it has just let go (2026-12-25: Indiana cut a man and gave him $22.6M the same day). And who leaves his
// two-way deal that night.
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
// Two-way players who have grown into the rotation (47+) get a real contract on opening night; the others, and yours, stay
// (2026-12-27: a computer team kept a starter at $0.7M, 50 games and no playoffs).
{
  const g: any = newLeague(83),
    P = g.db.P,
    s = g.state,
    ai = s.teams.find((t: any) => !g.isUser(s, t.tid)).tid,
    [grown, still] = s.rosters[ai].slice(-2),
    mine = s.rosters[s.me].slice(-1)[0];
  for (const [id, tid, ovr] of [
    [grown, ai, 52],
    [still, ai, 42],
    [mine, s.me, 52],
  ]) {
    Object.assign(P[id], { ctype: 'twoWay', amt: nums(g).TWO_WAY, exp: g.Y + 1, twoWay: { tid, games: 0 }, rookieScale: false });
    shiftOvr(P[id], ovr);
  }
  g.setState({ phase: 'preseason', lgLog: [] });
  g.startSeason();
  assert.deepEqual([P[grown].ctype, P[still].ctype, P[mine].ctype], ['min', 'twoWay', 'twoWay']);
  assert.ok(P[grown].amt >= nums(g).min(0) && !P[grown].twoWay && g.state.rosters[ai].includes(grown));
  assert.ok(g.state.lgLog.some((x: any) => x.pids?.[0] === grown && /two-way deal to a standard contract/.test(x.text)));
}
console.log(
  `floor signings: ok (nobody good left: ${nobody.gone.length} let go; three left: ${good.signed.length} signed, ${good.gone.length} let go)`,
);
