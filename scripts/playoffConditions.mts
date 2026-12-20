// The postseason as the NBA plays it (2026-12-20): games about every other day (a postseason day recovers two days'
// fatigue), stars play through knocks (AI teams, and yours on Easy injuries, play through injuries of up to
// Game.PO_PLAY_THROUGH games in the play-in and playoffs, none in the season; a team you run follows its own setting),
// and Easy lineup uses the coach's playoff rotation, not the regular-season minutes it set each week.
import assert from 'node:assert/strict';
import { Game } from '../src/engine/Game';
import { mulberry32 } from '../src/engine/rng';

Math.random = mulberry32(2020);
const g: any = Game.create(2020, [0]);
g.setState({ gmSetup: false });
const s0 = g.state,
  me = s0.me,
  ai = s0.teams.find((t: any) => t.tid !== me).tid,
  P = g.db.P;
const po = { ...s0, phase: 'playoffs', po: { rounds: [[]], champ: null, finals: {} } },
  reg = { ...s0, phase: 'regular' };

// Play through injuries: AI teams.
assert.equal(g.playThrough(reg, ai, false), 0, 'AI: no playing through in the season');
assert.equal(g.playThrough(po, ai, true), Game.PO_PLAY_THROUGH, 'AI: short injuries in the postseason');
// A team you run: its own setting, including a choice of none; Easy injuries plays like the AI.
assert.equal(g.playThrough(po, me, true), 4, 'yours by default: 4 games in the playoffs');
g.setState(g.clubPatch(g.state, me, { ptInj: { reg: 0, po: 0 } }));
assert.equal(g.playThrough({ ...g.state, phase: 'playoffs' }, me, true), 0, 'yours: your setting wins');
assert.equal(
  g.playThrough({ ...g.state, phase: 'playoffs', easy: { injuries: true } }, me, true),
  Game.PO_PLAY_THROUGH,
  'Easy injuries: as the AI',
);

// An AI star with a 3-game injury plays in the playoffs (at reduced strength), not in the season; a 10-game one sits.
const star = s0.rosters[ai].slice().sort((a: number, b: number) => P[b].ovr - P[a].ovr)[0];
P[star].inj = { name: 'Sprained ankle', games: 3 };
const inPo = g.simTeam(po, ai).players.find((x: any) => x.id === star),
  inReg = g.simTeam(reg, ai).players.find((x: any) => x.id === star);
assert.ok(inPo && inPo.dtd, 'he plays through it in the playoffs, at reduced strength');
assert.equal(inReg, undefined, 'and sits in the season');
P[star].inj = { name: 'Sprained ankle', games: 10 };
assert.equal(
  g.simTeam(po, ai).players.find((x: any) => x.id === star),
  undefined,
  'a longer one: he sits',
);
delete P[star].inj;

// Fatigue: a postseason day recovers two days' worth.
const ids = s0.rosters[ai],
  p = P[ids[0]];
p.fat = 30;
g.fatigueTick({ [ai]: ids }, { [p.id]: 0 }, Game.PO_RECOVERY);
assert.equal(+p.fat.toFixed(4), +Math.max(0, 30 - 2 * (8 + p.r.endu / 10)).toFixed(4), 'two days of recovery');

// Easy lineup: the coach's playoff rotation in the postseason; the weekly regular-season minutes in the season.
const mine = s0.rosters[me];
mine.forEach((id: number, i: number) => (P[id].rot = [30, 28, 28, 27, 25, 24, 22, 20, 18, 12, 6, 0, 0, 0, 0][i] ?? 0));
const easy = { ...s0, easy: { ...(s0.easy || {}), lineup: true } };
const t = (st: any) =>
  g
    .simTeam(st, me)
    .players.map((x: any) => x.target)
    .sort((a: number, b: number) => b - a);
assert.equal(Math.round(t({ ...easy, phase: 'regular' })[0]), 30, 'season: the minutes Easy lineup set');
assert.ok(t({ ...easy, phase: 'playoffs', po: po.po })[0] >= 38, 'playoffs: his starters play playoff minutes');
// Minutes you set by hand stay yours in the playoffs.
const hand = { ...s0, easy: { ...(s0.easy || {}), lineup: false } };
assert.equal(Math.round(t({ ...hand, phase: 'playoffs', po: po.po })[0]), 30, 'your own minutes stay yours');
// Through a real playoff game: the day's fatigue tick recovers two days.
{
  const h: any = Game.create(2021, [0]);
  h.setState({ gmSetup: false, mailRead: h.state.mailSeq || 0, letterUnread: null, notices: [] });
  const [a, b] = h.state.teams.filter((x: any) => x.tid !== h.state.me).map((x: any) => x.tid);
  h.setState({ phase: 'playoffs', po: { rounds: [[{ a, sa: 1, b, sb: 8, wa: 0, wb: 0, conf: 'East', g: [] }]], champ: null, finals: {} } });
  const got: number[] = [],
    f0 = h.fatigueTick.bind(h);
  h.fatigueTick = (r: any, m: any, rec = 1) => (got.push(rec), f0(r, m, rec));
  h.simPo('game');
  assert.equal(h.state.po.rounds[0][0].wa + h.state.po.rounds[0][0].wb, 1, 'a playoff game was played');
  assert.deepEqual(got, [Game.PO_RECOVERY], 'with two days of recovery');
  assert.equal(Game.PO_RECOVERY, 2);
}
console.log('playoffConditions: ok');
