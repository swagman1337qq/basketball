// The overall a player is shown with is what his ratings say, from the first day of a new league (2026-12-28). Until then Feel,
// about 6% of it, was drawn after the overall had been worked out: with generated players four in ten started a point off (one in
// twenty by two), a new league showed 25 All-Stars instead of 30, and the numbers jumped in the second week, when ratings first
// change.
// Run: npx tsx scripts/newLeagueOveralls.mts
import assert from 'node:assert/strict';
(globalThis as any).localStorage ??= { getItem: () => null, setItem() {} };
const { Game } = await import('../src/engine/Game'),
  { ovrExact } = await import('../src/engine/ratings'),
  { ratingValue } = await import('../src/engine/ratingCeilings'),
  { loadRealRoster } = await import('../src/engine/realRoster'),
  { clr, newLeague } = await import('./lib/headless.mts');

const active = (g: any): any[] => Object.values(g.db.P).filter((p: any) => p.r && !p.gone && !p.retired),
  off = (g: any) => active(g).filter(p => p.ovr !== Math.round(ovrExact(p))),
  say = (ps: any[]) => ps.slice(0, 5).map(p => `${p.name} shown ${p.ovr}, his ratings say ${ovrExact(p).toFixed(2)}`);

const real = await loadRealRoster(),
  leagues: [string, any][] = [
    ['generated players', newLeague(11)],
    ['generated players, another league', newLeague(12)],
    ['real players', newLeague(11, real)],
  ];
for (const [name, g] of leagues) {
  const all = active(g);
  assert(all.length > 700, name + ': everybody is there');
  assert.deepEqual(say(off(g)), [], name + ': the overall shown is what his ratings say, on teams, unsigned and in the draft classes');
  // (the check means something: without Feel, many would be off)
  const bare = all.filter(p => p.ovr !== Math.round(ovrExact({ ...p, intg: { ...p.intg, feel: 50 } })));
  assert(bare.length > 200, name + ': Feel moves the overalls of many (' + bare.length + ')');
  for (const p of all) {
    assert(p.pot >= p.ovr && p.tpot >= p.ovr, `${name}: ${p.name} can become at least what he is`);
    for (const k of ['pdef', 'idef', 'diq', 'tp', 'pss', 'feel'])
      assert(p.ceil[k] >= ratingValue(p, k) - 0.06, `${name}: ${p.name}'s ceiling for ${k} isn't under his rating`);
  }
  // Saving and loading changes nobody.
  const before = new Map(all.map(p => [p.id, [p.ovr, p.pot, p.tpot]])),
    again: any = Game.load(JSON.parse(JSON.stringify({ db: g.db, state: g.state })));
  for (const [id, x] of before) {
    const p = again.db.P[id];
    assert.deepEqual([p.ovr, p.pot, p.tpot], x, `${name}: ${p.name} is the same after saving and loading`);
  }
  console.log(`ok  ${name}: ${all.length} players, all shown as their ratings say, also after loading`);
}

// And two weeks into the season, once ratings have started to change: nobody jumps.
{
  const [, g] = leagues[0],
    was = new Map(active(g).map(p => [p.id, { ovr: p.ovr, exact: ovrExact(p) }]));
  for (let i = 0; i < 2; i++) {
    clr(g);
    await g.sim(7);
  }
  assert.deepEqual(say(off(g)), [], 'two weeks in, the overall shown is still what his ratings say');
  const now = active(g).filter(p => was.has(p.id)),
    grown = now.filter(p => Math.abs(ovrExact(p) - was.get(p.id)!.exact) > 0.01),
    jumps = now.filter(p => Math.abs(p.ovr - was.get(p.id)!.ovr) >= 2);
  assert(grown.length > 200, 'ratings have started to change (' + grown.length + ' players)');
  assert(jumps.length < 5, 'hardly anybody has moved by two points or more in two weeks: ' + say(jumps).join(', '));
  console.log(`ok  two weeks in: ${grown.length} players have changed a little, ${jumps.length} by two points or more`);
}
console.log('PASS: overalls are right from the first day.');
