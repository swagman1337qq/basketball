// The play-by-play against the rules: the clock and the 24 seconds, the score, who is on the floor, whose steal it is, free
// throws, and that every play is in the box score. Then the end of a game: a team that stops the clock with a foul to give
// goes on fouling (2026-12-25; once in 90 games it let the clock run out instead, and a trip could take 29 seconds).
import assert from 'node:assert/strict';
import { Game } from '../src/engine/Game';
import { mulberry32 } from '../src/engine/rng';
import { GameSim } from '../src/engine/sim';

Math.random = mulberry32(6);
const g: any = Game.create(6, [0]),
  teams = g.state.teams.map((t: any) => g.simTeam(g.state, t.tid)),
  n = teams.length;
const total = (box: any, f: string) => Object.values(box).reduce((a: number, l: any) => a + l[f], 0) as number;

for (let j = 0; j < 240; j++) {
  const h = j % n,
    a = (h + 1 + (Math.floor(j / n) % (n - 1))) % n;
  Math.random = mulberry32(6e6 + j);
  const r: any = new GameSim(teams[h], teams[a], { norms: g.db.norms, record: true }).run(),
    box = { ...r.home.box, ...r.away.box },
    side = new Map<number, string>(),
    seen: Record<string, number> = {},
    add = (k: string, x = 1) => (seen[k] = (seen[k] || 0) + x);
  teams[h].players.forEach((p: any) => side.set(p.id, 'home'));
  teams[a].players.forEach((p: any) => side.set(p.id, 'away'));

  // 1. The plays, in order.
  let q = 0,
    clock = 0,
    home = 0,
    away = 0,
    before = '';
  for (const e of r.details.pbp) {
    if (e.time === 'Final') continue;
    const at = `game ${j}, ${e.time}: ${e.text} (${e.sub}) ${e.score}`,
      [m, s] = e.time.split(' ')[1].split(':').map(Number),
      t = m * 60 + s,
      ids: number[] = e.ids || [];
    if (e.q !== q) {
      assert.equal(e.q, q + 1, at);
      q = e.q;
      clock = q <= 4 ? 720 : 300;
    }
    assert(t <= clock, 'the clock runs backwards: ' + at);
    clock = t;
    assert(!/undefined|NaN|null/.test(e.text + e.sub), at);
    assert(
      ids.every(id => side.has(id)),
      at,
    );
    if (e.score) {
      const [x, y] = e.score.split('–').map(Number),
        up = x - away + y - home;
      assert(x >= away && y >= home && (x === away || y === home) && up <= 3, `${at}, was ${away}–${home}`);
      if (up) assert(ids.some(id => side.get(id) === (y > home ? 'home' : 'away')) && total(box, 'pts') > 0, at);
      [away, home] = [x, y];
    }
    if (/ makes (a|an|the) /.test(e.text)) {
      add('fgm');
      if (/three/.test(e.text)) add('tpm');
      if (/Assisted by/.test(e.sub)) {
        add('ast');
        assert(ids[0] !== ids[1] && side.get(ids[0]) === side.get(ids[1]), at);
      }
    }
    for (const [says, k] of [
      ['steals the ball', 'stl'],
      [' blocks ', 'blk'],
    ])
      if (e.text.includes(says)) {
        add(k);
        assert(side.get(ids[0]) !== side.get(ids[1]), at);
      }
    const ft = / makes (\d) of (\d) free throws?/.exec(e.sub),
      tech = /(makes|misses) the technical free throw/.exec(e.sub);
    if (ft) {
      add('ftm', +ft[1]);
      add('fta', +ft[2]);
      if (/is fouled attempting/.test(before)) assert.equal(+ft[2], /three/.test(before) ? 3 : 2, before + ' → ' + at);
    }
    if (tech) {
      add('ftm', tech[1] === 'makes' ? 1 : 0);
      add('fta');
    }
    before = e.text;
  }
  assert.deepEqual([away, home], [r.away.pts, r.home.pts], 'the plays add up to the final score');
  for (const f of ['fgm', 'tpm', 'ftm', 'fta', 'ast', 'stl', 'blk']) assert.equal(seen[f] || 0, total(box, f), `game ${j}: ${f}`);

  // 2. Trip by trip: five against five, no time lost, nothing longer than the shot clock, minutes from the floor.
  const min: Record<number, number> = {};
  let now = 0;
  for (const [from, to, on, off] of r.details.timeline) {
    const ten = [...on, ...off];
    assert(on.length === 5 && off.length === 5 && new Set(ten).size === 10, `game ${j}: five against five`);
    assert(on.every((id: number) => side.get(id) === 'home') && off.every((id: number) => side.get(id) === 'away'));
    assert(Math.abs(from - now) < 1e-6, `game ${j}: time lost at ${now}`);
    assert(to - from <= 24 + 1e-6, `game ${j}: a trip of ${(to - from).toFixed(1)} seconds`);
    now = to;
    ten.forEach((id: number) => (min[id] = (min[id] || 0) + (to - from) / 60));
  }
  for (const id in min) assert(Math.abs(min[id] - box[id].min) < 0.01, `game ${j}: minutes`);
  assert(Object.values(box).every((l: any) => l.pf <= 6));
}

// 3. Five behind, 19 seconds left, with a foul to give: once they have fouled, they foul again.
let gave = 0,
  again = 0;
for (let j = 0; j < 600; j++) {
  Math.random = mulberry32(7e6 + j);
  const x: any = new GameSim(teams[j % n], teams[(j + 7) % n], { norms: g.db.norms, record: true });
  Object.assign(x, { q: 4, t: 19, pos: 'home' });
  x.home.pts = 100;
  x.away.pts = 95;
  x.home.qs = [25, 25, 25, 25];
  x.away.qs = [25, 25, 25, 20];
  x.step();
  if (!/A foul to give/.test(x.pbp[0]?.sub)) continue;
  gave++;
  x.step();
  if (/ fouls .* on purpose/.test(x.pbp.find((e: any) => /fouls|clock/.test(e.text)).text)) again++;
}
assert(gave > 200 && again > 0.9 * gave, `fouled on purpose ${gave} times, then again ${again}`);
console.log(`play by play: ok (240 games; ${gave} fouls to give, then another ${again} times)`);
