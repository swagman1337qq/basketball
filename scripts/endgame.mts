// The last seconds of a close game, the bonus and foul trouble (2026-12-25, sim.ts), set to what NBA teams did in 2023-24 and
// 2024-25: who has the ball when nobody fouls, how long a team behind keeps fouling, when a foul costs free throws, and how a
// player with fouls is used. Run: npx tsx scripts/endgame.mts
import assert from 'node:assert/strict';
import { foulsOnPurpose, GameSim, LATE } from '../src/engine/sim';
import { mulberry32 } from '../src/engine/rng';
import { newLeague } from './lib/headless.mts';

const g = newLeague(4242),
  teams = g.state.teams.map((t: any) => g.simTeam(g.state, t.tid)),
  start = (i: number, more: any = {}, pbp = false) => {
    Math.random = mulberry32(31 * i + 7);
    const s: any = new GameSim(teams[i % 30], teams[(i * 7 + 11) % 30 === i % 30 ? (i + 1) % 30 : (i * 7 + 11) % 30], {
      norms: g.db.norms,
      pbp,
    });
    return Object.assign(s, more);
  };
const other = (k: string) => (k === 'home' ? 'away' : 'home');

// ── Nobody fouls: the team ahead still has the ball. (It went to the other team in one game of three.) ──
let held = 0;
for (let i = 0; i < 600; i++) {
  const s = start(i, { q: 4, t: 20 }, true),
    k = s.pos;
  s[k].pts = 100;
  s[other(k)].pts = 98 - (i % 3);
  for (let n = 0; n < 40 && !s.done && s.q === 4; n++) {
    const had = s.pos,
      lead = s[had].pts - s[other(had)].pts,
      seen = s.pbp.length;
    s.step();
    const said = s.pbp.slice(0, s.pbp.length - seen).find((e: any) => /^No foul: /.test(e.text));
    if (!said) continue;
    held++;
    assert.ok(lead > 0, 'only a team ahead runs the clock');
    assert.equal(s.pos, had, 'and it keeps the ball');
    assert.ok(s.t > 0);
  }
}
assert.ok(held > 60, held + ' held balls to look at');

// ── How long a team behind keeps fouling ──
const f = foulsOnPurpose;
for (const lead of [1, 2, 3]) {
  assert.ok(f(lead, 10) > 0.88 && f(lead, 4) > 0.8, 'one possession behind: to the end');
  assert.equal(f(lead, 40), 0, 'with a shot clock to play with, defense');
}
assert.ok(f(5, 20) > 0.85 && f(5, 2) < 0.2);
assert.ok(f(6, 10) > 0.35 && f(6, 10) < 0.55, 'six behind with ten seconds left: about half the time');
assert.ok(f(8, 12) < 0.2 && f(10, 24) < 0.12, 'eight or ten behind it lets the clock run out');
for (let lead = 1; lead <= 12; lead++) for (let t = 1; t < 24; t++) assert.ok(f(lead, t + 1) >= f(lead, t) && f(lead, t) <= 0.92);

// ── A shot at the buzzer is a heave, a tying three is a hard shot, a two when three aren't enough an easy one ──
assert.ok(LATE.heave[0] < -0.2 && LATE.three[1] < -0.15 && LATE.three[0] > 0.1 && LATE.tied[0] < -0.1);
const shots = (t: number, n: number) => {
  let made = 0,
    taken = 0;
  for (let i = 0; i < n; i++) {
    const s = start(i, { q: 4, t }),
      k = s.pos;
    s.home.pts = s.away.pts = 90;
    const sum = (x: string) => Object.values(s[k].box as Record<string, any>).reduce((a, b) => a + b[x], 0);
    const [a0, m0] = [sum('fga'), sum('fgm')];
    s.step();
    taken += sum('fga') - a0;
    made += sum('fgm') - m0;
  }
  return made / taken;
};
const buzzer = shots(0.7, 900),
  usual = shots(200, 900);
assert.ok(buzzer < 0.33 && usual > 0.42, `at the buzzer ${(100 * buzzer).toFixed(0)}%, usually ${(100 * usual).toFixed(0)}%`);

// ── The bonus: the 5th foul of a quarter, the 4th of an overtime, or the 2nd in the last two minutes ──
{
  const s = start(1),
    S = s.home,
    at = (q: number, fouls: number, late: number) => {
      s.q = q;
      Object.assign(S, { fouls, late });
      return s.bonus(S);
    };
  assert.deepEqual([at(1, 4, 0), at(1, 5, 0), at(4, 4, 1), at(4, 3, 2), at(5, 3, 1), at(5, 4, 0)], [false, true, false, true, false, true]);
  // In play: fouls in the last two minutes count for it, and every period starts over.
  let late = 0;
  for (let i = 0; i < 12; i++) {
    const m = start(i);
    while (!m.done) {
      const was = [m.home.fouls + m.away.fouls, m.home.late + m.away.late],
        q = m.q;
      m.step();
      if (m.q !== q) assert.equal(m.home.late + m.away.late + m.home.fouls + m.away.fouls, 0);
      else {
        const [all, counted] = [m.home.fouls + m.away.fouls - was[0], m.home.late + m.away.late - was[1]];
        assert.equal(counted, m.t <= 120 ? all : 0);
        late += counted;
      }
    }
  }
  assert.ok(late > 40, 'late fouls: ' + late);
}

// ── Foul trouble: two fouls in the 1st, three in the 2nd, four in the 3rd, five in the 4th until six minutes are left ──
{
  const best = (s: any, k: string) => [...s.teams[k].players].sort((a: any, b: any) => b.target - a.target)[0],
    on = (q: number, t: number, pf: number) => {
      let there = 0;
      for (let i = 0; i < 80; i++) {
        const s = start(i, { q, t }),
          p = best(s, 'home');
        // As if he had played his share so far.
        for (const x of s.teams.home.players) s.home.box[x.id].min = (x.target * (2880 - ((4 - q) * 720 + t))) / 2880;
        s.home.box[p.id].pf = pf;
        s.home.pts = s.away.pts = 25 * q;
        for (let n = 0; n < 6; n++) s.step();
        there += Number(s.on.home.some((x: any) => x.id === p.id));
      }
      return there / 80;
    };
  for (const [q, pf] of [[1, 2], [2, 3], [3, 4], [4, 5]]) // prettier-ignore
    assert.ok(on(q, 500, pf) < 0.35 && on(q, 500, pf - 1) > 0.55, `quarter ${q}: ${on(q, 500, pf)} with ${pf} fouls, ${on(q, 500, pf - 1)} with one fewer`); // prettier-ignore
  assert.ok(on(4, 200, 5) > 0.7, 'the last six minutes he plays');
  const s = start(3);
  s.q = 2;
  assert.ok(s.careful(1, false) === 1 && s.careful(2, false) < 1 && s.careful(3, false) < s.careful(2, false), 'he keeps his hands off');
  assert.ok(s.careful(5, true) <= 0.1, 'a foul on purpose is somebody else’s job');
}

// ── Whole games: foul-outs and fouls as in the NBA (.18–.20 and 18.7) ──
let out = 0,
  fouls = 0;
const N = 160;
for (let i = 0; i < N; i++) {
  const r = start(1000 + i).run();
  for (const side of [r.home, r.away])
    for (const b of Object.values(side.box) as any[]) {
      out += Number(b.pf >= 6);
      fouls += b.pf;
    }
}
assert.ok(out / N < 0.45, 'foul-outs a game: ' + out / N);
assert.ok(fouls / N / 2 > 16.5 && fouls / N / 2 < 21.5, 'fouls a team: ' + fouls / N / 2);
console.log(`endgame: ok (${held} held balls kept, ${(out / N).toFixed(2)} foul-outs and ${(fouls / N / 2).toFixed(1)} fouls a team, ${(100 * buzzer).toFixed(0)}% at the buzzer)`); // prettier-ignore
