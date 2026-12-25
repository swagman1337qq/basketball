// You can change jobs from the Mailbox at any time of the summer, and since December 2026 during a season (gmMoves.ts): a team
// can change hands between any two steps. One summer with a new team at each of them: every player is in one place, every
// draftee signs once with the team that has his rights, and the season opens with full rosters. (Until 2026-12-25 the
// draftees of a team you left after the draft signed twice, those of a team you took over never did, and the game could crash
// on opening night.) Run: npx tsx scripts/jobChange.mts [seed]
import assert from 'node:assert/strict';
import { rosterMin, seasonMax, stdIds, twoWayIds, TWO_WAY_MAX } from '../src/engine/cba';
import { acceptJob, seasonReview } from '../src/engine/frontOffice';
import { answerOffer, finishGMSetup } from '../src/engine/gmCareer';
import { enterSpectator, manageTeam } from '../src/engine/spectator';
import { clr, newLeague } from './lib/headless.mts';

const g = newLeague(+(process.argv[2] || 31)),
  P = g.db.P,
  S = (): any => g.state;
finishGMSetup(g, { name: 'Alex Tran', nat: 'VN', race: 'asian', seed: 1, age: 44, fo: 3, play: 1 });
// Nobody in two places, nobody who has left the league on a list.
const check = (when: string) => {
  const at = new Map<number, string>(),
    put = (id: number, where: string) => {
      assert.ok(!at.has(id), when + ': ' + P[id]?.name + ' is at ' + at.get(id) + ' and ' + where);
      assert.ok(P[id]?.r && !P[id].retired && !P[id].gone, when + ': ' + P[id]?.name + ' has left the league, but is at ' + where);
      at.set(id, where);
    };
  Object.entries(S().rosters as Record<string, number[]>).forEach(([t, ids]) => ids.forEach(id => put(id, S().teams[+t].abbr)));
  S().fa.forEach((id: number) => put(id, 'free agency'));
  (S().overseas || []).forEach((id: number) => put(id, 'a club abroad'));
  return at;
};
// The players a team drafted this June: those who have signed, and how often.
const ownerOf = (pk: any): number => g.owner2027(pk.orig, S().assets, pk.rd),
  drafted = (tid: number): number[] =>
    S()
      .picks.filter((pk: any) => pk.pid && ownerOf(pk) === tid)
      .map((pk: any) => pk.pid),
  signings = (id: number) => P[id].tx.filter((e: any) => e.k === 'draft').length;
// A new job, the way the Mailbox does it: leave your team, or keep both.
const change = (to: number, when: string, leave = true) => {
  const from = S().me;
  g.setState((s: any) => ({
    jobs: {
      ...(s.jobs || { season: g.Y, vacancies: [], applied: {} }),
      offers: [{ id: 'x' + to, tid: to, from: 'applied', note: '', options: [{ years: 3, salary: 4 }] }],
    },
  }));
  acceptJob(g, 'x' + to, 0, leave);
  if (S().gmOffer) answerOffer(g, true);
  assert.deepEqual([S().me, S().managed.includes(from)], [to, !leave], when);
  check(when + ', new job');
  if (S().phase === 'draft')
    for (const id of drafted(to)) assert.ok(S().rosters[to].includes(id), when + ': ' + P[id].name + ' signs at once');
};
// Teams with a pick to come and one already made, so both cases happen.
const withPicks = (not: number[]) =>
  S().teams.find((t: any) => !not.includes(t.tid) && !S().managed.includes(t.tid) && drafted(t.tid).length >= 2)?.tid as number;

// The regular season by strength; the play-in, playoffs and review as usual.
g.setState((s: any) => ({
  day: 170,
  teams: s.teams.map((t: any, i: number) => ({ ...t, w: 20 + ((i * 7) % 43), l: 62 - ((i * 7) % 43) })),
}));
clr(g);
g.startPlayin();
for (let i = 0; i < 2; i++) {
  clr(g);
  g.simPlayin();
}
clr(g);
g.startPlayoffs();
for (let i = 0; i < 30 && S().po?.champ == null; i++) {
  clr(g);
  g.simPo('all');
}
clr(g);
seasonReview(g);
check('the review');
change(5, 'before the lottery');
clr(g);
g.runLottery();
clr(g);
g.aiDraft(false, 40);
check('the draft');
const left = S().me,
  mid = withPicks([left]);
change(mid, 'during the draft');
clr(g);
g.aiDraft(false);
assert.equal(S().pi, S().picks.length);
const after = withPicks([left, mid]);
change(after, 'after the draft');
clr(g);
g.startPreFA();
const pre = withPicks([left, mid, after]);
change(pre, 'in Pre-Free Agency');
// Watch for a moment and come back with another team: Spectator Mode changes hands too.
enterSpectator(g);
check('Spectator Mode');
const spec = withPicks([left, mid, after, pre]);
manageTeam(g, spec);
check('back from Spectator Mode');
for (const id of drafted(spec)) assert.ok(S().rosters[spec].includes(id));
g.setState({ gmOffer: null });
clr(g);
if (!S().preFA) g.startPreFA();
clr(g);
g.startFA();
assert.equal(S().phase, 'fa');
{
  const at = check('free agency opens');
  for (const pk of S().picks) {
    assert.ok(at.has(pk.pid), P[pk.pid].name + ' (#' + pk.n + ') is nowhere');
    assert.equal(signings(pk.pid), 1, P[pk.pid].name + ' was drafted once');
    if (pk.rd === 1) assert.equal(at.get(pk.pid), S().teams[ownerOf(pk)].abbr, P[pk.pid].name + ' plays for the team that drafted him');
  }
}
change(20, 'free agency');
for (let d = 0; d < 6; d++) {
  clr(g);
  g.advanceFA(5);
  if (d === 2) change(21, 'mid-July', false);
}
check('the end of the summer');
for (let i = 0; i < 6 && S().phase === 'fa'; i++) {
  g.setState({ offerSheets: [], agentCalls: [] });
  clr(g);
  g.startPreseason();
}
check('training camp');
change(22, 'training camp');
clr(g);
g.startSeason();
assert.equal(S().phase, 'regular');
check('opening night');
for (const t of S().teams) {
  const ids = S().rosters[t.tid];
  assert.ok(
    stdIds(g, ids).length >= rosterMin(S()) && stdIds(g, ids).length <= seasonMax(S()) && twoWayIds(g, ids).length <= TWO_WAY_MAX,
    t.abbr,
  );
}
clr(g);
await g.sim(2);
change(23, 'during the season');
clr(g);
await g.sim(2);
check('the season');
console.log('jobChange: ok');
