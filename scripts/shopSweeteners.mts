// Shopping a player (tradeOffers.ts shopOffers, 2026-11-29): a team that wants him may ask you to add one of your
// picks or players, when your package alone doesn't get a deal done or for a bigger deal that's better for you.
// Every offer is one the team accepts and the league office allows; a package nobody can take now (just signed) is
// turned down at once with the reason. Run: npx tsx scripts/shopSweeteners.mts
import assert from 'node:assert/strict';
import { clr, newLeague } from './lib/headless.mts';
import { shopOffers, tradeBlocked } from '../src/engine/tradeOffers';
import { checkTrade } from '../src/engine/cba';

const g: any = newLeague(14);
for (let i = 0; i < 2; i++) {
  clr(g);
  await g.sim(10);
}
const s = g.state,
  P = g.db.P,
  me = s.me,
  roster: number[] = s.rosters[me].slice().sort((a: number, b: number) => P[b].ovr - P[a].ovr);
let asked = 0,
  pickAsked = 0,
  onlyWithAdd = 0;
for (const id of roster.slice(0, 8)) {
  const offers = shopOffers(g, s, [id], []),
    byTeam = new Map<number, any[]>();
  for (const o of offers) {
    // Each one is real: the team takes it and the league office allows it, and your player is in it.
    assert.ok(o.mine.includes(id));
    assert.ok(g.evalTrade({ ...s, tTid: o.tid }, o.mine, o.theirs, o.kMine, o.kTheirs).ok, 'the team accepts');
    assert.ok(checkTrade(g, { ...s, god: false }, me, o.tid, o.mine, o.theirs, o.kMine, o.kTheirs).ok, 'the league office allows it');
    const extra = o.mine.length - 1 + o.kMine.length;
    assert.ok(extra <= 1, 'at most one piece added');
    if (extra) {
      asked++;
      if (o.kMine.length) pickAsked++;
      assert.match(o.note, /add /);
    }
    byTeam.set(o.tid, [...(byTeam.get(o.tid) || []), o]);
  }
  for (const [, os] of byTeam) {
    assert.ok(os.length <= 2, 'one plain offer and one bigger one at most');
    if (os.length === 2) {
      // The bigger offer is the one asking you to add something (a plain offer may need a roster throw-in, same count).
      const big = os.find((o: any) => /ask you to add/.test(o.note))!,
        plain = os.find((o: any) => o !== big)!;
      assert.ok(big && big.value > plain.value, 'the bigger offer is worth more to you');
    }
    if (os.every((o: any) => o.mine.length + o.kMine.length > 1)) onlyWithAdd++;
  }
}
assert.ok(asked > 0 && pickAsked > 0, `teams ask you to add something (${asked}, ${pickAsked} of them a pick)`);
assert.ok(onlyWithAdd > 0, 'some teams only deal when you add something');

// A player who just signed: turned down at once, with the reason.
const fresh = roster[3];
P[fresh].signed = { season: g.Y, phase: 'regular', day: s.day };
const why = tradeBlocked(g, s, s.me, [fresh]);
assert.ok(
  why.some(w => /signed recently/.test(w)),
  why.join(' '),
);
const t0 = performance.now();
assert.deepEqual(shopOffers(g, s, [fresh], []), []);
assert.ok(performance.now() - t0 < 200, 'no search for a player nobody can take');
// And he's never asked for as an add-on.
for (const o of shopOffers(g, s, [roster[0]], [])) assert.ok(!o.mine.includes(fresh));
console.log(`shop sweeteners ok: ${asked} offers ask for one more piece (${pickAsked} a pick), ${onlyWithAdd} teams only with it`);
