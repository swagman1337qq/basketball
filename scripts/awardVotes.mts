// Most Improved and Rookie of the Year with the default formulas (2026-12-27): nobody wins Most Improved for coming back from an
// injury year, nobody over 30 and nobody who has been a star; a rookie off the bench doesn't beat one who plays 33 minutes. A
// league that saved the earlier default formulas word for word moves to today's when it loads; an edited one stays.
import assert from 'node:assert/strict';
import { Game } from '../src/engine/Game';
import { computeAwards } from '../src/engine/awards';
import { DEFAULT_AWARDS, OLD_AWARD_FORMULAS } from '../src/data/awardDefs';
import { mulberry32 } from '../src/engine/rng';

Math.random = mulberry32(20261227);
const g: any = Game.load(JSON.parse(JSON.stringify(Game.create(20261227, [0], { spectate: true }).toSave()))),
  P = g.db.P,
  Y = 2048;
const ids = Object.values(g.state.rosters).flat() as number[];
// A season a game: games, minutes, points, rebounds, assists (its shots follow the points).
const line = (season: number, tid: number, [gp, min, pts, reb, ast]: number[]) => ({
  season,
  tid,
  gp,
  gs: min > 24 ? gp : 0,
  ...Object.fromEntries(
    Object.entries({
      min,
      pts,
      fgm: pts * 0.38,
      fga: pts * 0.78,
      tpm: pts * 0.08,
      tpa: pts * 0.22,
      ftm: pts * 0.16,
      fta: pts * 0.2,
      orb: reb * 0.25,
      drb: reb * 0.75,
      ast,
      stl: 0.9,
      blk: 0.6,
      tov: 0.4 + pts * 0.08,
      pf: 2,
    }).map(([k, v]) => [k, Math.round(v * gp)]),
  ),
  pm: 0,
});
const make = (i: number, age: number, seasons: number[][]) => {
  const p = P[ids[i]],
    tid = +Object.keys(g.state.rosters).find(t => g.state.rosters[t].includes(p.id))!;
  Object.assign(p, { age, draft: Y - seasons.length, yos0: 0, stats: seasons.map((l, k) => line(Y - seasons.length + 1 + k, tid, l)) });
  delete p.cls;
  return p.id as number;
};
const riser = make(1, 24, [
    [70, 18, 8, 4, 2],
    [74, 26, 11, 5, 3],
    [76, 33, 20, 6, 4],
  ]),
  hurt = make(2, 27, [
    [75, 35, 28, 8, 5],
    [28, 30, 20, 7, 4],
    [76, 35, 27.5, 8, 5],
  ]),
  old = make(3, 32, [
    [75, 25, 12, 4, 2],
    [75, 25, 12, 4, 2],
    [75, 34, 24, 6, 4],
  ]),
  star = make(4, 26, [
    [70, 30, 15, 5, 3],
    [70, 30, 14, 5, 3],
    [74, 35, 25, 7, 5],
  ]),
  second = make(5, 21, [
    [70, 26, 11, 5, 3],
    [76, 33, 18, 6, 4],
  ]),
  bench = make(6, 21, [[74, 19, 9.6, 6.7, 0.5]]),
  starter = make(7, 21, [[74, 33, 12.3, 3.9, 1.6]]);
const team = (id: number) => ({ starters: [id], reserves: [] });
g.setState({ season: Y, allStars: { [Y - 2]: { East: team(star), West: team(-1) } } });
const vote = computeAwards(g, g.state),
  mip = vote.list!.MIP.map(x => x.pid);
assert.equal(mip[0], riser, 'the player who took a step wins: ' + mip.map(id => P[id].name + ' ' + id));
assert.ok(mip.includes(second), 'a second-year player can be voted for');
[hurt, old, star].forEach((id, i) => assert.ok(!mip.includes(id), ['back from an injury', '32 years old', 'an All-Star before'][i]));
assert.equal(vote.list!.ROY[0].pid, starter, 'the rookie who plays 33 minutes');
assert.ok(vote.list!.ROY.some(x => x.pid === bench));

// Leagues that saved the defaults.
const old2 = DEFAULT_AWARDS.map(d => ({ ...d, formula: OLD_AWARD_FORMULAS[d.shortName]?.at(-1) || d.formula }));
const load = (awardDefs: any[]) => (Game.load({ ...g.toSave(), state: { ...g.toSave().state, awardDefs } }) as any).state.awardDefs;
assert.deepEqual(load(old2), DEFAULT_AWARDS, 'the earlier defaults move on');
const own = DEFAULT_AWARDS.map(d => (d.shortName === 'MIP' ? { ...d, formula: 'pts' } : d));
assert.deepEqual(load(own), own, 'an edited formula stays');
console.log('PASS: Most Improved and Rookie of the Year go to the right kind of player, and saved default formulas move on.');
