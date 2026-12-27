// Players' moods before the season has said anything (Game.moodPct, 2026-12-24): 0–0 isn't a losing record, a hot or cold start
// counts a little, and after 20 games the record counts in full. And who starts, as the locker room sees it (lockerRoom.ts
// roomOrder). Run: npx tsx scripts/openingMood.mts
import assert from 'node:assert/strict';
import { Game } from '../src/engine/Game';
import { lockerRoom, roomOrder } from '../src/engine/lockerRoom';
import { mulberry32 } from '../src/engine/rng';

Math.random = mulberry32(5);
const g: any = Game.create(5, [0]),
  s = g.state,
  P = g.db.P;
const success = (id: number, i: number, tid: number, w: number, l: number) => {
  const teams = s.teams.map((t: any) => (t.tid === tid ? { ...t, w, l } : t));
  return (g.moodOf(P[id], i, { ...s, teams }, tid, true).factors.find((f: any) => f[0] === 'Team success') || [0, 0])[1];
};

// Opening night: the record is nobody's reason, and hardly anyone wants out.
const moods = s.teams.flatMap((t: any) =>
  s.rosters[t.tid].map((id: number, i: number) => ({ id, i, tid: t.tid, ...g.moodOf(P[id], i, s, t.tid, true) })),
);
assert.ok(s.teams.every((t: any) => t.w + t.l === 0));
assert.ok(moods.every((m: any) => m.factors.every((f: any) => f[0] !== 'Team success')));
const out = moods.filter((m: any) => m.hapLabel === 'Wants out').length,
  avg = moods.reduce((a: number, m: any) => a + m.hap, 0) / moods.length;
assert.ok(out / moods.length < 0.03, 'want out on opening night: ' + out + ' of ' + moods.length);
assert.ok(avg > 50 && avg < 62, 'average mood ' + avg.toFixed(1));

// From then on, for someone who plays to win and for someone who doesn't.
const wins = moods.find((m: any) => P[m.id].pers.mot === 'Winning' && !P[m.id].pers.volatile && !P[m.id].pers.pro)!,
  other = moods.find((m: any) => P[m.id].pers.mot === 'Money' && !P[m.id].pers.volatile && !P[m.id].pers.pro)!;
const at = (m: any, w: number, l: number) => success(m.id, m.i, m.tid, w, l);
assert.deepEqual([at(wins, 0, 2), at(wins, 0, 4), at(wins, 4, 0)], [-5, -10, 10]);
assert.deepEqual([at(other, 0, 4), at(other, 4, 0)], [-3, 3]);
// 20 games in: the real record, as before.
assert.deepEqual([at(wins, 0, 20), at(wins, 5, 15), at(wins, 15, 5), at(wins, 41, 41)], [-50, -25, 25, 0]);
assert.deepEqual([at(other, 0, 20), at(other, 5, 15), at(other, 60, 22)], [-15, -7, 7]);

// On a computer team the coach's five are the starters, whatever order its list is in (2026-12-27: the first five on the list were,
// and real starters were angry about the bench); on yours, the first five you list.
const benched = (st: any, tid: number, starters: number[]) =>
  roomOrder(g, st, tid).filter(
    (id, i) => starters.includes(id) && g.moodOf(P[id], i, st, tid, true).factors.some((f: any) => f[0] === 'Coming off the bench'),
  );
for (const { tid } of s.teams.filter((t: any) => !g.isUser(s, t.tid))) {
  const turned = { ...s, rosters: { ...s.rosters, [tid]: s.rosters[tid].slice().reverse() } },
    five = g.aiOrder(s, tid).slice(0, 5);
  assert.deepEqual([benched(s, tid, five), benched(turned, tid, five)], [[], []]);
  const [x, y] = [s, turned].map(st => lockerRoom(g, st, tid).score); // (two players the coach rates the same can still swap places)
  assert.ok(Math.abs(x - y) <= 4, s.teams[tid].abbr + ': the order of the list changed the room from ' + x + ' to ' + y);
}
assert.deepEqual(roomOrder(g, s, s.me), s.rosters[s.me]);

console.log('openingMood: ok, average', avg.toFixed(1), '· want out', out, 'of', moods.length);
