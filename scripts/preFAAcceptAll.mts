// Pre-Free Agency's Accept all ★ (2026-12-05): every undecided row takes its recommended choice in one click, and
// a player recommended to re-sign now (a negotiation) keeps his rights to re-sign in free agency instead.
import assert from 'node:assert/strict';
import { Game } from '../src/engine/Game';
import { preFAAcceptRecs, preFAChoose, preFAPending, preFARows, startPreFA } from '../src/engine/preFA';
import { mulberry32 } from '../src/engine/rng';

let checked = 0;
for (const seed of [41, 42, 43]) {
  Math.random = mulberry32(seed);
  const g: any = Game.create(seed, [0]);
  g.setState({ gmSetup: false, phase: 'draft', picks: [], pi: 0, preFA: null });
  startPreFA(g);
  assert.ok(g.state.preFA, 'Pre-Free Agency started');
  const rows0 = preFARows(g, g.state, g.state.me);
  if (!rows0.length) continue;
  // One choice made by hand stays as it is.
  const hand = rows0.find(r => r.kind === 'expiring' && r.choices.some(c => c.k === 'let' && !c.rec));
  if (hand) preFAChoose(g, hand.pid, 'let');
  const n = preFAAcceptRecs(g, g.state.me),
    rows = preFARows(g, g.state, g.state.me);
  assert.equal(preFAPending(g, g.state, g.state.me), 0, 'nothing required is left');
  assert.ok(n > 0, 'it decided something');
  for (const r of rows) {
    const r0 = rows0.find(x => x.pid === r.pid)!;
    if (hand && r.pid === hand.pid) {
      assert.equal(r.choices.find(c => c.on)?.k, 'let', 'a hand-made choice is kept');
      continue;
    }
    const rec = r0.choices.find(c => c.rec);
    if (!rec || r0.decided) continue;
    const on = r.choices.find(c => c.on)?.k;
    assert.equal(on, rec.k === 'resignNow' ? 'resignFA' : rec.k, 'recommended choice taken for ' + g.db.P[r.pid].name);
    checked++;
  }
  // A second click has nothing left to do.
  assert.equal(preFAAcceptRecs(g, g.state.me), 0);
}
assert.ok(checked >= 3, 'enough rows checked (' + checked + ')');
console.log('preFAAcceptAll: ok (' + checked + ' rows)');
