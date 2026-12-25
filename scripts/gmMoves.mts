// GM moves in the Mailbox (2026-12-25, src/engine/gmMoves.ts): you replace a GM and the mail says who you are; another team lets
// its GM go, and you can apply from the mail until opening night.
import assert from 'node:assert/strict';
import { Game } from '../src/engine/Game';
import { acceptJob, applyForJob, newGms, seasonReview, teamSales } from '../src/engine/frontOffice';
import { finishGMSetup, repWord, resumeYears } from '../src/engine/gmCareer';
import { isOpen, jobState, letGo } from '../src/engine/gmMoves';
import { GM_OPEN, gmName } from '../src/engine/realStaff';
import { mulberry32 } from '../src/engine/rng';
import { enterSpectator, manageTeam } from '../src/engine/spectator';

const club = (t: any) => t.region + ' ' + t.name;
const newest = (g: any) => g.state.mail[0];
const line = (m: any, k: string): string | undefined => m.lines.find((x: string) => x.startsWith(k + ': '));

// ── The start: the GM you replace is gone, and who you are.
Math.random = mulberry32(501);
const g: any = Game.create(501, [4]);
const before = g.state.teams[4].gm;
assert.ok(before && before !== GM_OPEN.name);
finishGMSetup(g, { name: 'Alex Tran', nat: 'VN', race: 'asian', seed: 1, age: 52, fo: 4, play: 4, foY: 15 });
{
  const s = g.state,
    m = newest(g),
    c = s.career.contract;
  assert.equal(m.title, 'Alex Tran takes over the ' + club(s.teams[4]));
  assert.equal(
    m.lines[0],
    'General manager ' +
      before +
      ' has mutually parted ways with the ' +
      club(s.teams[4]) +
      '. Alex Tran has taken over duties as general manager and head coach.',
  );
  assert.equal(line(m, 'From'), 'From: Vietnam, 52 years old');
  assert.equal(line(m, 'Experience'), 'Experience: Championship GM, 15 years in front offices');
  assert.equal(line(m, 'Playing career'), 'Playing career: Hall of Famer, 16 seasons');
  assert.equal(line(m, 'Accomplishments'), 'Accomplishments: Built a championship team as a general manager, Hall of Famer as a player');
  assert.equal(line(m, 'Reputation'), 'Reputation: 86 out of 100 (In demand)');
  assert.ok(line(m, 'Contract')!.startsWith('Contract: ' + c.years + ' years at $' + c.salary.toFixed(2) + 'M a season, through '));
  assert.equal(line(m, 'Success'), undefined);
  assert.ok(isOpen(s.teams[4]) && gmName(s, s.teams[4]) === 'Alex Tran');
  assert.ok(s.lgLog[0].text.includes(before) && s.lgLog[0].text.includes('mutually parted ways'));
  assert.equal(s.mailSeq - (s.mailRead || 0) >= 1, true, 'it counts as new mail');
  assert.equal(g.mailWaiting(), 0, 'but doesn’t hold the sim');
}
// A newcomer: nothing is made up for you.
{
  Math.random = mulberry32(502);
  const n: any = Game.create(502, [9]);
  finishGMSetup(n, { name: 'Sam Lee', nat: 'US', race: 'white', seed: 2, age: 24, fo: 0, play: 0 });
  const m = newest(n);
  assert.deepEqual(m.lines.slice(1, 6), [
    'From: United States, 24 years old',
    'Experience: none in a front office yet',
    'Playing career: never played',
    'Success: first job running a team',
    'Reputation: 26 out of 100 (Unknown)',
  ]);
  assert.equal(line(m, 'Accomplishments'), undefined);
  const after = (w: number) => ({
    career: { ...n.state.career, seasons: [{ season: 2027, tid: 9, w, l: 82 - w, fin: 'Missed the playoffs' }] },
  });
  assert.equal(repWord(after(12)), 'Damaged');
  assert.equal(repWord(after(33)), 'Unproven', 'a fair first season is no damage');
}
// Several teams at once: one mail, every GM named.
{
  Math.random = mulberry32(503);
  const n: any = Game.create(503, [2, 6, 11]),
    gms = [2, 6, 11].map(t => n.state.teams[t].gm);
  finishGMSetup(n, { name: 'Sam Lee', nat: 'US', race: 'white', seed: 2, age: 40, fo: 2, play: 1 });
  const m = newest(n);
  assert.equal(m.title, 'Sam Lee takes over 3 teams');
  gms.forEach(x => assert.ok(m.lines[0].includes(x)));
  assert.ok(m.lines[0].endsWith('of all 3 teams.'));
  assert.ok([2, 6, 11].every(t => isOpen(n.state.teams[t])));
}
// From Spectator Mode: the first team brings the profile and the mail, the next one the mail alone; nothing while you watch.
{
  Math.random = mulberry32(504);
  const n: any = Game.create(504, [0], { spectate: true }),
    gms = n.state.teams.map((t: any) => t.gm);
  assert.equal((n.state.mail || []).length, 0);
  manageTeam(n, 7);
  assert.ok(n.state.gmSetup && !(n.state.mail || []).length && n.state.teams[7].gm === gms[7]);
  finishGMSetup(n, { name: 'Sam Lee', nat: 'US', race: 'white', seed: 2, age: 40, fo: 2, play: 1 });
  assert.ok(newest(n).title === 'Sam Lee takes over the ' + club(n.state.teams[7]) && newest(n).lines[0].includes(gms[7]));
  enterSpectator(n);
  const mails = n.state.mail.length;
  manageTeam(n, 9);
  assert.equal(n.state.mail.length, mails + 1);
  assert.ok(newest(n).title === 'Sam Lee takes over the ' + club(n.state.teams[9]) && newest(n).lines[0].includes(gms[9]));
  assert.ok(isOpen(n.state.teams[7]) && isOpen(n.state.teams[9]));
}
// The years behind your résumé fit your age unless you set them.
assert.deepEqual(resumeYears({ age: 45, fo: 3, play: 0 }), { fo: 16, play: 0 });
assert.deepEqual(resumeYears({ age: 45, fo: 3, play: 4 }), { fo: 10, play: 16 });
assert.deepEqual(resumeYears({ age: 30, fo: 4, play: 3 }), { fo: 1, play: 11 });
assert.deepEqual(resumeYears({ age: 45, fo: 3, play: 4, foY: 3, playY: 20 }), { fo: 3, play: 20 });

// ── The season is over: every GM who was let go has a mail, and you can apply from it.
const s0 = g.state,
  rec = (t: number): [number, number] => (t === 4 ? [55, 27] : t < 4 ? [15 + t, 67 - t] : [41, 41]);
g.setState({
  phase: 'playoffs',
  po: { champ: 4, rounds: [[{ a: 4, b: 12, conf: 'East' }], [], [], []] },
  teams: s0.teams.map((t: any) => ({ ...t, w: rec(t.tid)[0], l: rec(t.tid)[1] })),
  history: [{ year: g.Y, teams: { 4: { fin: 'Won the title', w: 55, l: 27 } } }],
  mailRead: s0.mailSeq,
  letterUnread: null,
  god: false,
});
const was = g.state.teams.map((t: any) => t.gm);
Math.random = mulberry32(505);
seasonReview(g);
{
  const s = g.state,
    v = s.jobs.vacancies,
    mails = s.mail.filter((m: any) => m.jobTid != null);
  assert.ok(v.length >= 1 && v.every((x: any) => x.tid < 4), 'the losing teams let their GMs go');
  for (const x of v) {
    const m = mails.filter((m: any) => m.jobTid === x.tid),
      t = s.teams[x.tid];
    assert.equal(m.length, 1);
    assert.equal(x.gm, was[x.tid]);
    assert.equal(m[0].title, 'The ' + club(t) + ' fire GM ' + x.gm);
    assert.equal(m[0].lines[0], x.gm + ' is out after a ' + t.w + '–' + t.l + ' season.');
    assert.ok(isOpen(t), 'nobody has the job');
    assert.ok(['open', 'offer'].includes(jobState(g, s, m[0])));
  }
  assert.equal(
    mails.length,
    v.length + s.jobs.offers.filter((o: any) => o.from === 'poach').length,
    'one mail per opening, and one per team that would replace its GM with you',
  );
}
// Apply: turned down by one, hired by another.
{
  const s = g.state;
  g.setState({
    teams: s.teams.map((t: any) => (t.tid < 3 ? letGo(t) : t)),
    jobs: {
      ...s.jobs,
      offers: [],
      vacancies: [0, 1, 2].map(t => ({ tid: t, reason: '', gm: was[t], title: 'general manager', after: 'after a bad season' })),
    },
  });
  const mail = (t: number) => ({ jobTid: t, season: g.Y }),
    R = Math.random;
  Math.random = () => 0.9999999;
  applyForJob(g, 0);
  assert.equal(jobState(g, g.state, mail(0)), 'declined');
  Math.random = () => 0;
  applyForJob(g, 0);
  assert.equal(jobState(g, g.state, mail(0)), 'declined', 'one try a job');
  applyForJob(g, 1);
  Math.random = R;
  assert.equal(jobState(g, g.state, mail(1)), 'offer');
  assert.equal(jobState(g, g.state, mail(2)), 'open');
  assert.equal(jobState(g, g.state, { jobTid: 2, season: g.Y - 1 }), 'closed', 'last year’s mail is about last year’s job');
  const o = g.state.jobs.offers[0];
  acceptJob(g, o.id, 1, true);
  const st = g.state,
    m = newest(g);
  assert.deepEqual(st.managed, [1]);
  assert.equal(jobState(g, st, mail(1)), 'yours');
  assert.equal(m.title, 'Alex Tran takes over the ' + club(st.teams[1]));
  assert.ok(
    m.lines[0].startsWith(
      'The ' + club(st.teams[1]) + ' let general manager ' + was[1] + ' go after a bad season. Alex Tran has taken over',
    ),
  );
  assert.equal(line(m, 'Experience'), 'Experience: Championship GM, 16 years in front offices');
  assert.equal(line(m, 'Success'), 'Success: 55–27 in 1 season in this league, 1 playoff trip');
  assert.ok(line(m, 'Accomplishments')!.startsWith('Accomplishments: Won the title in 2027, built a championship team'));
  assert.deepEqual([st.career.contract.from, st.career.contract.thru], [g.Y + 1, g.Y + 3]);
  assert.ok(isOpen(st.teams[4]) && isOpen(st.teams[1]), 'the GM you replaced doesn’t come back when you leave');
}
// Opening night: the open jobs are filled.
{
  const log: any[] = [],
    teams = newGms(g, g.state, log);
  assert.ok(teams.every((t: any) => t.tid === 1 || !isOpen(t)));
  assert.equal(jobState(g, { ...g.state, jobs: null }, { jobTid: 2, season: g.Y }), 'closed');
}
// ── A new owner who fires the GM opens the job too.
{
  Math.random = mulberry32(77);
  g.setState({
    teamSales: 'often',
    salesDone: null,
    jobs: { season: g.Y, vacancies: [], offers: [], applied: {} },
    teams: g.state.teams.map((t: any) => (isOpen(t) && t.tid !== 1 ? { ...t, gm: 'Pat Doe', gmR: undefined } : t)),
  });
  let out: any[] = [];
  for (let i = 0; i < 12 && !out.length; i++) {
    teamSales(g);
    out = g.state.teams.filter((t: any) => t.sales?.at(-1)?.gm);
    if (!out.length) g.setState({ salesDone: null });
  }
  assert.ok(out.length, 'a new owner let the GM go');
  for (const t of out) {
    const m = g.state.mail.find((m: any) => m.jobTid === t.tid && m.lines[0].includes('owns the team'));
    assert.ok(m && isOpen(t));
    assert.equal(jobState(g, g.state, m), 'open');
    assert.equal(m.lines[0], t.sales.at(-1).gm.out + ' is out now that ' + t.owner + ' owns the team.');
  }
}
console.log('gmMoves: ok');
