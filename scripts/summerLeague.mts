// Summer League (summerLeague.ts, Las Vegas format 2026-12-05): invites (free agents 25 and under, at most SL_INV),
// rosters by position need, the schedule day by day (four group rounds, semifinals and placement games, the final),
// box scores kept in memory and replayed from each game's seed after a save, nothing kept past training camp, the
// CCP's quick game unchanged.
import assert from 'node:assert/strict';
import { Game } from '../src/engine/Game';
import * as SL from '../src/engine/summerLeague';
import { ccpQuickGame, simSide } from '../src/engine/ccp';
import { mulberry32 } from '../src/engine/rng';
import { acceptance } from '../src/engine/contracts';

// A league that has been saved and loaded once, like any real save (a fresh league's first load settles a few things).
const g = Game.load(JSON.parse(JSON.stringify(Game.create(61, [0]).toSave()))),
  me = (g.state as any).me,
  Y = g.Y,
  P: any = g.db.P;
g.setState({ phase: 'fa', faStart: (g.state as any).day });
const s = () => g.state as any;
const toDay = (fd: number) => {
  g.setState({ day: s().faStart + fd });
  g.runSummerLeague();
};

// Invites: free agents 25 and under, six at most.
const eligible = (s().fa as number[]).filter(id => SL.slEligible(g, s(), P[id]));
assert.ok(eligible.length >= 7, 'free agents to invite: ' + eligible.length);
const vet = (Object.values(s().rosters) as number[][]).flat().find(id => P[id].age >= 28)!;
assert.match(SL.slInvite(g, s(), vet, true), /25 and under/);
// Nobody good enough for a rotation (47+), or waiting for a new deal with a qualifying offer, plays there (2026-12-27: a starter
// without a contract in July did, and took a two-way out of it for two years).
{
  const p = P[eligible[0]],
    ovr = p.ovr;
  Object.assign(p, { ovr: 55 });
  assert.equal(SL.slEligible(g, s(), p), false, 'a starter stays out');
  assert.match(SL.slInvite(g, s(), p.id, true), /expects a real contract/);
  assert.ok(!Object.values(SL.slRosters(g, s())).flat().includes(p.id));
  const two = (ask: number) => {
    Object.assign(p, { ask });
    return acceptance(g, s(), me === 0 ? 1 : 0, p, { method: 'twoWay', amt: 0.6, years: 2 } as any);
  };
  const was = p.ask;
  assert.deepEqual(
    [two(8).ok, two(8).why, two(1).ok],
    [false, 'He expects a real NBA contract.', true],
    'a two-way only if nobody pays him',
  );
  const young = P[s().rosters[me].find((id: number) => P[id].age <= 22 && !P[id].inj && P[id].ovr < 52)],
    keep = [young.ovr, young.yos0, young.draft];
  const plays = (o: any) => (Object.assign(young, o), Object.values(SL.slRosters(g, s())).flat().includes(young.id));
  assert.deepEqual([plays({ ovr: 60 }), plays({ yos0: 0, draft: Y })], [false, true], 'your own starter plays only as a rookie');
  Object.assign(young, { ovr: keep[0], yos0: keep[1], draft: keep[2] });
  Object.assign(p, { ovr, ask: was, rfa: { tid: 1, qo: 5 } });
  assert.equal(SL.slEligible(g, s(), p), false, 'a restricted free agent waits');
  delete p.rfa;
}
for (const id of eligible.slice(0, SL.SL_INV)) assert.equal(SL.slInvite(g, s(), id, true), '');
assert.match(SL.slInvite(g, s(), eligible[SL.SL_INV], true), /invite 6/);
const mine = SL.slInvites(g, s());
assert.equal(mine.length, SL.SL_INV);

// Rosters: your invites play for you; nobody plays twice; 5–12 each; the preview is what happens (fixed pick order).
const ros = SL.slRosters(g, s());
assert.deepEqual(SL.slRosters(g, s()), ros, 'the preview is stable');
mine.forEach(id => assert.ok(ros[me].includes(id), 'your invite plays for you'));
const all = Object.values(ros).flat();
assert.equal(new Set(all).size, all.length, 'one team each');
Object.values(ros).forEach(r => assert.ok(r.length >= 5 && r.length <= 12));
const lopsided = Object.values(ros).filter(r => ['G', 'W', 'B'].some(k => r.filter(id => P[id].grp === k).length > 7)).length;
assert.ok(lopsided <= 3, 'AI invites balance positions: ' + lopsided + ' lopsided teams');

// Day by day: nothing before July 10, the first group round on July 10, the bracket on July 16, the final on July 17.
toDay(9);
assert.ok(s().sl?.y !== Y, 'nothing before July 10');
toDay(10);
const games = () => s().sl.games as SL.SlGame[];
assert.equal(s().sl.y, Y);
assert.ok(
  games()
    .filter(x => x.d === 0)
    .every(x => x.hs != null) &&
    games()
      .filter(x => x.d > 0)
      .every(x => x.hs == null),
  'only July 10 played',
);
assert.equal(SL.slOpen(g, s()), false, 'invites close when it starts');
toDay(14);
const teams = Object.keys(s().sl.rec).length;
Object.values(s().sl.rec as Record<number, number[]>).forEach(r =>
  assert.ok(r[0] + r[1] >= SL.SL_ROUNDS - 1 && r[0] + r[1] <= SL.SL_ROUNDS),
);
assert.equal(games().filter(x => x.k === 'g').length, Math.floor(teams / 2) * SL.SL_ROUNDS, 'four group rounds');
assert.equal(s().sl.done, false);
const t0 = performance.now();
toDay(17);
console.log('Summer League bracket days:', (performance.now() - t0).toFixed(0), 'ms;', games().length, 'games for', teams, 'teams');
const semis = games().filter(x => x.k === 's'),
  fin = games().find(x => x.k === 'f')!;
const top4 = SL.slStandings(s()).slice(0, 4);
assert.deepEqual(semis.flatMap(x => [x.h, x.a]).sort(), top4.slice().sort(), 'the top four play the semifinals');
assert.ok(fin && fin.hs != null && s().sl.champ === (fin.hs > fin.as! ? fin.h : fin.a), 'the final decides the champion');
assert.ok(games().filter(x => x.k === 'c').length >= Math.floor((teams - 4) / 2), 'everyone else plays a placement game');
assert.equal(s().sl.done, true);
assert.ok(
  (s().lgLog || []).some((x: any) => x.type === 'Summer League'),
  'a champion in the log',
);
const played = Object.keys(s().sl.tot).map(Number);
assert.ok(played.length >= 180, 'players who played: ' + played.length);
mine.forEach(id => assert.equal(SL.slLine(g, s(), id)?.tid, me));
assert.ok((s().intel?.[played[0]] || 0) >= 3, 'your scouts watched');
assert.ok(!Object.values(P).some((p: any) => p.sl), 'no lines on profiles');
(s().lgLog || [])
  .filter((x: any) => /strong Summer League/.test(x.text || ''))
  .forEach((x: any) => assert.equal(P[x.pids[0]].ctype, 'twoWay'));
// Once a summer.
const before = JSON.stringify(s().sl);
toDay(20);
assert.equal(JSON.stringify(s().sl), before);

// Box scores: in memory now, replayed from the seed after a save; points add up; quarters reach the final.
const check = (gm: Game, i: number) => {
  const st: any = gm.state,
    x: SL.SlGame = st.sl.games[i],
    b = SL.slBox(gm, st, i)!;
  assert.ok(b, 'a box score for game ' + i);
  assert.equal(b.home.pts, x.hs);
  assert.equal(
    Object.values(b.home.box).reduce((a: number, r: any) => a + r.pts, 0),
    x.hs,
  );
  assert.ok(b.qs.length >= 4 && b.qs[3][0] <= x.hs! && b.qs[b.qs.length - 1][0] >= x.hs! - 1);
  return JSON.stringify(b);
};
const live = [0, 17, games().length - 1].map(i => check(g, i));
const re = Game.load(JSON.parse(JSON.stringify(g.toSave())));
assert.deepEqual(
  [0, 17, games().length - 1].map(i => check(re, i)),
  live,
  'a reloaded save replays the same box scores',
);

// Training camp: nothing kept but the standings, the bracket's scores and the champion.
g.setState({ day: s().faStart + 92 });
g.setState({
  mailRead: s().mailSeq || 0,
  letterUnread: null,
  letterOpen: null,
  notices: [],
  dialog: null,
  offerSheets: [],
  agentCalls: [],
});
g.startPreseason();
assert.equal(s().phase, 'preseason');
const kept = s().sl;
assert.ok(kept.y === Y && kept.champ != null && kept.rec && !kept.tot && !kept.ros, 'only standings and champion: ' + Object.keys(kept));
assert.ok(
  kept.games.every((x: any) => x.k !== 'g' && x.seed == null),
  'the bracket scores, no seeds',
);

// An old save: kept profile lines are dropped, an old-format summer is closed.
{
  const d = JSON.parse(JSON.stringify(re.toSave()));
  const old: any = Game.load(d);
  const pid = Number(Object.keys(old.db.P)[0]);
  old.db.P[pid].sl = [{ y: Y - 1, tid: 0, gp: 5 }];
  old.state.sl = { y: Y - 1, rec: { 0: [3, 2, 400, 390] }, champ: 0, ros: {} };
  delete old.db.slV;
  const re2: any = Game.load(JSON.parse(JSON.stringify(old.toSave())));
  assert.ok(!re2.db.P[pid].sl, 'old profile lines dropped');
  assert.ok(re2.state.sl.done && Array.isArray(re2.state.sl.games), 'an old summer is closed');
}

// The CCP's quick game is unchanged when no quarters are asked for: the same draws, the same game.
{
  const tids = Object.keys(ros).map(Number);
  const side = (t: number) => simSide(g, t, 'A', 'A', ros[t]);
  const run = (qs?: number[][]) => {
    const old = Math.random;
    Math.random = mulberry32(12345);
    try {
      return JSON.stringify(ccpQuickGame(g, side(tids[0]), side(tids[1]), qs));
    } finally {
      Math.random = old;
    }
  };
  assert.equal(run([]), run(), 'quarters change nothing');
}

// The tab's rendering is checked in viewVisibility.mts (it bundles the screen with its stylesheet).
console.log('summerLeague: ok');
