// The Meddling Micromanager's favorite (2026-12-05): he is the highest-potential player among the team's eight best,
// a benched game counts only when the team played and he was healthy but outside the healthy starting five, and the
// owner's letter keeps his name's capitals.
import assert from 'node:assert/strict';
import { Game } from '../src/engine/Game';
import { ownerFavorite, ownerReview } from '../src/engine/frontOffice';
import { yearEndLetter } from '../src/engine/ownerLetter';
import { mulberry32 } from '../src/engine/rng';

Math.random = mulberry32(5150);
const base: any = Game.create(5150, [0]).toSave();
const fresh = () => {
  Math.random = mulberry32(5150);
  const g: any = Game.load(structuredClone(base));
  g.setState({
    gmSetup: false,
    ownerFiring: false,
    teams: g.state.teams.map((t: any) => (t.tid === 0 ? { ...t, arch: 'Meddling Micromanager' } : t)),
  });
  // Everyone healthy, so the starting five is the first five on the roster.
  for (const id of g.state.rosters[0]) delete g.db.P[id].inj;
  return g;
};
const clr = (g: any) => g.setState({ mailRead: g.state.mailSeq || 0, letterUnread: null, letterOpen: null, notices: [], dialog: null });
const games = (g: any) => g.state.teams[0].w + g.state.teams[0].l;
// Put the favorite at a roster spot and sim nine days, keeping him there and as healthy as asked (played again with other luck
// if he gets hurt on the way).
async function run(at: number, hurt: boolean, luck = 0): Promise<any> {
  const g = fresh(),
    s = g.state,
    fav = ownerFavorite(g, s, 0),
    r = s.rosters[0].filter((id: number) => id !== fav);
  r.splice(at, 0, fav);
  g.setState({ rosters: { ...s.rosters, 0: r } });
  if (hurt) g.db.P[fav].inj = { name: 'Sprained ankle', games: 40 };
  const g0 = games(g);
  Math.random = mulberry32(5150 + luck);
  for (let d = 0; d < 9; d++) {
    clr(g);
    await g.sim(1);
    if (!hurt && g.db.P[fav].inj && luck < 9) return run(at, hurt, luck + 1);
  }
  return { g, fav, played: games(g) - g0, bench: (g.state.favBench || {})[0] || 0 };
}

// 1. The favorite comes from the top eight by overall: a low-rated project with the highest potential is not him.
{
  const g = fresh(),
    P = g.db.P,
    ids = g.state.rosters[0].slice().sort((a: number, b: number) => P[b].ovr - P[a].ovr),
    proj = ids[ids.length - 1];
  P[proj].pot = 99;
  const fav = ownerFavorite(g, g.state, 0);
  assert.notEqual(fav, proj, 'a low-rated project is not the favorite');
  assert.ok(ids.slice(0, 8).includes(fav), 'the favorite is one of the eight best');
  const top8 = ids.slice(0, 8);
  assert.equal(P[fav].pot, Math.max(...top8.map((id: number) => P[id].pot)), 'he has the most potential of the eight');
}
// 2. Benched and healthy: each game the team played counts once, and days off count nothing.
{
  const { played, bench } = await run(7, false);
  assert.ok(played > 0 && played < 9, 'the team had days off (' + played + ' games in 9 days)');
  assert.equal(bench, played, 'benched games = games played');
  console.log('benched and healthy: ' + bench + ' of ' + played + ' games counted');
}
// 3. Injured: nothing counts.
{
  const { bench } = await run(7, true);
  assert.equal(bench, 0, 'an injured favorite is not benched');
}
// 4. Starting: nothing counts.
{
  const { bench } = await run(0, false);
  assert.equal(bench, 0, 'a starting favorite is not benched');
}
// 5. The letter keeps his name's capitals.
{
  const { g, fav } = await run(7, false);
  g.setState({ favBench: { 0: 30 } });
  const name = g.db.P[fav].name,
    rv = ownerReview(g, g.state, 0),
    dem = rv.demands.find((d: any) => d[0].startsWith('Start '));
  assert.equal(dem[0], 'Start ' + name);
  const L: any = yearEndLetter(g, g.state, 0, 'fin'),
    txt = JSON.stringify(L);
  assert.ok(txt.includes('start ' + name), 'the demand line keeps the capitals: ' + name);
  assert.ok(txt.includes('You benched ' + name + ' for 30 games'), 'the benched line names the favorite');
}
// 6. Old saves: the wrong day counts start again from zero.
{
  const g = fresh(),
    sv: any = g.toSave();
  sv.state.favBench = { 0: 120 };
  delete sv.db.favV;
  assert.deepEqual(Game.load(structuredClone(sv)).state.favBench, {}, 'old counts are cleared on load');
  sv.db.favV = 1;
  assert.deepEqual(Game.load(sv).state.favBench, { 0: 120 }, 'counts in a fixed save are kept');
}
console.log('ownerFavorite: ok');
