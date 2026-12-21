// Free agents who choose (2026-12-21, cbaFlow.ts faChoice): money, winning, market, role and loyalty, each weighted by
// what he wants, instead of signing with whichever team had the most cap room.
import assert from 'node:assert/strict';
import { Game } from '../src/engine/Game';
import { faChoice, FA_CHOOSY } from '../src/engine/cbaFlow';
import { mulberry32 } from '../src/engine/rng';

Math.random = mulberry32(31);
const g: any = Game.create(31, [0], { spectate: true });
const s = g.state,
  P = g.db.P;
// Two teams alike but for last season's record.
const [good, bad] = [1, 2];
s.teams[good] = { ...s.teams[good], w: 62, l: 20, mkt: 1 };
s.teams[bad] = { ...s.teams[bad], w: 22, l: 60, mkt: 1 };
const p = P[s.fa[0]];
Object.assign(p, { ovr: FA_CHOOSY + 6, age: 27, ask: 20, birdTid: null, pers: { ...p.pers, mot: 'Money' } });
const v = (t: number, amt: number, q = p) => faChoice(g, s, q, t, { method: 'room', amt, years: 3 } as any);
// Same money: the better team.
assert.ok(v(good, 20) > v(bad, 20), 'same money: he picks the winning team');
// Money-minded: 20% more from the bad team wins.
assert.ok(v(bad, 24) > v(good, 20), 'a money-minded player takes the bigger offer');
// Wants to win: takes 20% less to join the winner.
p.pers = { ...p.pers, mot: 'Winning' };
assert.ok(v(good, 20) > v(bad, 24), 'a player who wants to win takes less to join a winner');
// A veteran ring chaser who doesn't care most about winning still leans to the winner on close money.
p.pers = { ...p.pers, mot: 'Fame' };
p.age = 33;
assert.ok(v(good, 20) > v(bad, 21), 'a veteran leans to the winner when the money is close');
// But nobody takes a third of the money for a better record unless winning is what he wants.
p.age = 27;
assert.ok(v(bad, 20) > v(good, 7), 'a big money gap wins for a player who doesn’t care most about winning');
// Loyalty: his own team gets the nod at equal money and record.
s.teams[3] = { ...s.teams[3], w: 41, l: 41, mkt: 1 };
s.teams[4] = { ...s.teams[4], w: 41, l: 41, mkt: 1 };
p.birdTid = 3;
assert.ok(v(3, 20) > v(4, 20), 'his own team at equal money');
console.log('faChoice: ok');
