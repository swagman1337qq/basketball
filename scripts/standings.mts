// Who ranks ahead at the same record (engine/standings.ts), and three things found with it (2026-12-25): every team hosts 41
// games, a player claimed off waivers starts counting his years there, and undrafted players get their first summer.
// Run: npx tsx scripts/standings.mts
import assert from 'node:assert/strict';
import { Game } from '../src/engine/Game';
import { byRecord, finalsHome, lot, standings, worstFirst } from '../src/engine/standings';
import { waivePlayer } from '../src/engine/contracts';
import { addTx, howAcquired, yearsWithTeam } from '../src/engine/txlog';
import { mulberry32 } from '../src/engine/rng';

Math.random = mulberry32(5150);
const g: any = Game.create(5150, [0]),
  clubs: any[] = g.state.teams;
const of = (div: string) => clubs.filter(t => t.div === div).map(t => t.tid),
  [a, b, c, d, e] = of('Atlantic'),
  [m, n, o] = of('Central'),
  [p, q] = of('Southeast'),
  [w, x, y] = of('Pacific'),
  [v, u] = of('Northwest');
// A table from hand-made results: [winner, loser, margin, how often]. `level`: extra wins and losses that belong to no game,
// to bring the teams to the records a case needs.
type Row = [number, number, number?, number?];
const table = (rows: Row[], records: Record<number, [number, number]>) => {
  const games = rows.flatMap(([win, lose, by = 5, times = 1]) =>
    Array.from({ length: times }, (_, i) =>
      i % 2 ? { day: i, h: lose, a: win, hp: 100, ap: 100 + by } : { day: i, h: win, a: lose, hp: 100 + by, ap: 100 },
    ),
  );
  return { games, teams: clubs.map(t => ({ ...t, w: records[t.tid]?.[0] ?? 20, l: records[t.tid]?.[1] ?? 62 })) };
};
const ahead = (s: any, ...want: number[]) => {
  const l = standings(g, s).conf[clubs[want[0]].conf].filter(t => want.includes(t));
  assert.deepEqual(l, want, 'order ' + l.map(t => clubs[t].abbr) + ', not ' + want.map(t => clubs[t].abbr));
  const at = byRecord(g, s);
  want.slice(1).forEach((t, i) => assert.ok(at(s.teams[want[i]], s.teams[t]) < 0));
};
const top = { [c]: [60, 22], [o]: [60, 22] } as Record<number, [number, number]>; // somebody else wins the two divisions

// ── Two teams level ──
{
  const [lo, hi] = [Math.min(a, m), Math.max(a, m)],
    tie = { ...top, [lo]: [45, 37], [hi]: [45, 37] } as Record<number, [number, number]>;
  // 1. Their games against each other, whatever happened elsewhere, and whichever comes first in the game's list.
  ahead(table([[hi, lo, 1, 2], [lo, hi, 30, 1], [lo, p, 20, 9]], tie), hi, lo); // prettier-ignore
  ahead(
    table(
      [
        [lo, hi, 1, 2],
        [hi, lo, 30, 1],
      ],
      tie,
    ),
    lo,
    hi,
  );
  // 2. A division winner ahead of a team that isn't, but only when the series is even.
  const winner = { [lo]: [45, 37], [hi]: [45, 37], [clubs[hi].div === 'Atlantic' ? c : o]: [30, 52], [clubs[lo].div === 'Atlantic' ? c : o]: [60, 22] } as any; // prettier-ignore
  ahead(table([[hi, lo], [lo, hi], [lo, p, 20, 9]], winner), hi, lo); // prettier-ignore
  ahead(
    table(
      [
        [lo, hi, 5, 2],
        [hi, lo],
      ],
      winner,
    ),
    lo,
    hi,
  );
  // 3. The same division: the record in it.
  ahead(table([[a, b], [b, a], [b, d, 5, 3], [a, d], [d, a], [a, p, 40, 9]], { ...top, [a]: [45, 37], [b]: [45, 37] }), b, a); // prettier-ignore
  // 4. Different divisions: the record in the conference. m's is the better division record, and it doesn't count.
  const apart = { ...top, [a]: [45, 37], [m]: [45, 37] } as Record<number, [number, number]>;
  ahead(table([[a, m], [m, a], [a, b, 5, 3], [b, a], [a, p, 5, 4], [m, n, 5, 5], [q, m, 5, 3]], apart), a, m); // prettier-ignore
  ahead(table([[a, m], [m, a], [a, b, 5, 3], [p, a, 5, 4], [n, m, 5, 5], [m, q, 5, 7]], apart), m, a); // prettier-ignore
  // 5–6. Against the postseason teams of the conference, then of the other one.
  const post = { ...top, [a]: [45, 37], [m]: [45, 37], [w]: [50, 32] } as any;
  for (const t of [b, d, e, n, p, q]) post[t] = [40, 42]; // the East's top ten
  const low = clubs.filter(t => t.conf === 'East' && ![a, m, ...Object.keys(top).map(Number), b, d, e, n, p, q].includes(t.tid))[0].tid;
  ahead(table([[a, m], [m, a], [a, low], [n, a], [m, n], [low, m]], post), m, a); // prettier-ignore
  const west = clubs.filter(t => t.conf === 'West' && t.tid !== w).map(t => t.tid);
  west.slice(0, 9).forEach(t => (post[t] = [40, 42]));
  ahead(table([[a, m], [m, a], [w, a], [a, west[12]], [m, w], [west[12], m]], post), m, a); // prettier-ignore
  // 7. Points scored minus points allowed.
  ahead(table([[a, m, 1], [m, a, 30]], { ...top, [a]: [45, 37], [m]: [45, 37] }), m, a); // prettier-ignore
}

// ── Three or more ──
{
  const tie = { ...top, [a]: [45, 37], [m]: [45, 37], [p]: [45, 37] } as Record<number, [number, number]>;
  // The division winner first (here the Southeast's), then the games among them all, not just between two.
  ahead(table([[a, m, 5, 2], [a, p, 5, 2], [m, p, 5, 2]], tie), p, a, m); // prettier-ignore
  // Without one: 3–1 among the three, then 2–2, then 1–3.
  const none = { ...tie, [q]: [60, 22] } as any;
  ahead(table([[m, a, 5, 2], [m, p], [p, m], [a, p], [p, a], [p, a]], none), m, p, a); // prettier-ignore
  // One of the three is separated: the other two start over with their own games against each other.
  ahead(table([[p, a, 5, 2], [p, m, 5, 2], [m, a], [a, d, 20, 9], [q, m, 1, 3], [a, m, 1, 0]], none), p, m, a); // prettier-ignore
}

// ── A division's own tie is settled first ──
{
  // a and b level at the top of the Atlantic: b won the series, so b is its winner, and passes m (level with both, 1–1 each).
  const s = table([[b, a, 5, 3], [a, m], [m, a], [b, m], [m, b], [m, n, 30, 9]], { [a]: [45, 37], [b]: [45, 37], [m]: [45, 37], [o]: [60, 22] }); // prettier-ignore
  assert.equal(standings(g, s).conf.East.filter(t => [a, b, m].includes(t))[0], b);
}

// ── Draft order and the Finals ──
{
  const s = table([[a, w, 5, 1]], { [a]: [30, 52], [w]: [30, 52], [v]: [30, 52] }),
    order = (round: number) => [a, w, v].sort(worstFirst(g, s, round));
  assert.deepEqual(order(2), order(1).reverse(), 'drawn, and turned around in the second round');
  assert.deepEqual(
    [...order(1)].sort((i, j) => lot(g, i) - lot(g, j)),
    order(1),
  );
  assert.ok(worstFirst(g, s)(u, a) < 0, 'the worse record always goes first');
  const f = table([[x, a, 3, 1], [a, d, 30, 5]], { [a]: [55, 27], [x]: [55, 27], [y]: [56, 26] }); // prettier-ignore
  assert.equal(finalsHome(g, f, a, x), x, 'the same record: who won their games');
  assert.equal(finalsHome(g, f, a, y), y, 'the better record');
  f.games = f.games.filter(r => ![r.h, r.a].includes(x));
  assert.equal(finalsHome(g, f, a, x), a, 'then points');
}

// ── A whole season at random: a full order, the same one every time, and nobody favored for his number ──
let low = 0,
  ties = 0;
for (let season = 0; season < 40; season++) {
  const rnd = mulberry32(900 + season),
    days = g.buildSchedule(30, rnd, true) as number[][][],
    games = days.flatMap((day, i) =>
      day.map(([h, r]) => ({ day: i, h, a: r, hp: 100 + (rnd() < 0.5 + (r - h) / 200 ? 6 : -6) + Math.floor(rnd() * 5), ap: 100 })),
    ),
    rec = clubs.map(() => [0, 0]);
  games.forEach(r => {
    rec[r.h][r.hp > r.ap ? 0 : 1]++;
    rec[r.a][r.hp > r.ap ? 1 : 0]++;
  });
  const s = { games, teams: clubs.map(t => ({ ...t, w: rec[t.tid][0], l: rec[t.tid][1] })) },
    st = standings(g, s),
    again = standings(g, { games: games.slice(), teams: s.teams.map(t => ({ ...t })) });
  assert.deepEqual(again.order, st.order, 'the same standings give the same order');
  assert.equal(new Set(st.order).size, 30);
  for (let i = 1; i < 30; i++) assert.ok(rec[st.order[i - 1]][0] >= rec[st.order[i]][0], 'the better record first');
  for (const k of ['East', 'West']) {
    assert.deepEqual(g.seeds(s, k), st.conf[k]);
    assert.deepEqual(st.order.filter(t => clubs[t].conf === k), st.conf[k]); // prettier-ignore
    st.conf[k].forEach((t, i) => {
      const next = st.conf[k][i + 1];
      if (next == null || rec[t][0] !== rec[next][0]) return;
      ties++;
      if (t < next) low++;
    });
  }
}
assert.ok(ties > 250 && low / ties > 0.4 && low / ties < 0.6, `the lower number won ${low} of ${ties} ties (it was all of them)`);

// Before the first game the list is as it always was.
assert.deepEqual(standings(g, { teams: clubs, games: [] }).conf.East, clubs.filter(t => t.conf === 'East').map(t => t.tid)); // prettier-ignore

// ── 41 home games each, 30 teams or 32, with real dates or without ──
for (const [n, calendar] of [
  [30, true],
  [30, false],
  [32, true],
] as const)
  // prettier-ignore
  for (let i = 0; i < 12; i++) {
    const home = new Array(n).fill(0),
      away = new Array(n).fill(0);
    (g.buildSchedule(n, mulberry32(70 + i), calendar) as number[][][]).forEach(day => {
      const busy = day.flat();
      assert.equal(new Set(busy).size, busy.length, 'one game a day each');
      day.forEach(([h, r]) => {
        home[h]++;
        away[r]++;
      });
    });
    assert.ok(home.every(k => k === 41) && away.every(k => k === 41), n + ' teams: ' + home);
  }

// ── A waiver claim: a new team, so his years there start over ──
{
  g.setState({ phase: 'regular', day: 10, gmSetup: false });
  const s = g.state,
    from = 3,
    P = g.db.P,
    man = P[s.rosters[from].find((id: number) => P[id].ovr >= 48)],
    to = s.teams.find((t: any) => t.tid !== from && !g.isUser(s, t.tid)).tid,
    was = [...s.rosters[to]];
  Object.assign(man, { amt: 2, exp: g.Y + 1, ctype: 'standard', yrsWith: 4 });
  delete man.arrived;
  const box = { rosters: { ...s.rosters, [to]: was.slice(0, 11) }, fa: [], cap: { ...s.cap } },
    room = { ...s, teams: s.teams.map((t: any) => ({ ...t, w: t.tid === to ? 1 : 9, l: t.tid === to ? 9 : 1 })) };
  // Only `to` has a place for him, and it always claims.
  for (const t of s.teams) if (t.tid !== to && t.tid !== from) box.rosters[t.tid] = Array.from({ length: 21 }, (_, i) => s.rosters[t.tid][i % s.rosters[t.tid].length]); // prettier-ignore
  box.rosters[to].forEach((id: number) => (P[id].amt = 1));
  const was2 = Math.random;
  Math.random = () => 0;
  const [line] = waivePlayer(g, room, box as any, from, man);
  Math.random = was2;
  assert.match(line, /claimed .* off waivers/);
  assert.ok(box.rosters[to].includes(man.id));
  const last = man.tx.at(-1);
  assert.deepEqual([last.k, last.tid, last.to], ['waive', from, to]);
  assert.equal(yearsWithTeam(g, man, to), 1);
  assert.equal(howAcquired(g, s, man, to), `Claimed off waivers from ${clubs[from].abbr} in ${g.Y - 1}`);
  delete last.to; // as saves from before kept it
  assert.equal(yearsWithTeam(g, man, to), 1);
  assert.match(howAcquired(g, s, man, to), /^Claimed off waivers/);
  assert.equal(howAcquired(g, s, man, from), '', 'not an arrival at the team that waived him');
  addTx(g, s, man, { k: 'waive', tid: to, text: 'Waived' });
}

// ── Undrafted players' first summer: a year older, like the rest of their class ──
{
  const f: any = Game.create(6161, [0]);
  f.setState({ gmSetup: false, phase: 'fa', faStart: f.state.day, letterOpen: null, gmOpen: [] });
  const P = f.db.P,
    Y = f.Y,
    cls: number[] = [...f.db.cls[Y]],
    before = new Map(cls.map(id => [id, { age: P[id].age, r: JSON.stringify(P[id].r) }]));
  f.startPreseason();
  assert.equal(f.Y, Y + 1, 'the new season');
  const went = cls.filter(id => P[id]?.undrafted === Y);
  assert.ok(went.length >= 45, went.length + ' undrafted players');
  went.forEach(id => assert.equal(P[id].age, before.get(id)!.age + 1, P[id].name + ' had his birthday'));
  const grew = went.filter(id => JSON.stringify(P[id].r) !== before.get(id)!.r).length;
  assert.ok(grew > went.length * 0.8, grew + ' of ' + went.length + ' worked on their game');
}
console.log(`standings: ok (the lower number won ${low} of ${ties} ties)`);
