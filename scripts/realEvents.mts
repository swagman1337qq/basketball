// What the real league did in 2026-27 (engine/realEvents.ts), in leagues with real players: the Clippers' and the Bucks'
// punishments (their dates, the picks, the fines, Gary Trent Jr.'s contract, the mail that holds the sim, the owner's view of
// them), a draft with first-round picks missing, and the two teams that join in 2029-30 (`npm run test:league:real` plays
// that far). The real trades, which come the same way, have their own test (realTrades.mts).
// Run: npx tsx scripts/realEvents.mts
import assert from 'node:assert/strict';
import { Game } from '../src/engine/Game';
import { acceptance } from '../src/engine/contracts';
import { checkTrade, deadThis, describeContract, extWindow, signingMethods } from '../src/engine/cba';
import { openFreeAgency } from '../src/engine/cbaFlow';
import { acceptJob, applyForJob, financesOf, ownerReview } from '../src/engine/frontOffice';
import { finishGMSetup } from '../src/engine/gmCareer';
import { jobState } from '../src/engine/gmMoves';
import { forfeitNote, takenNote, takenYears } from '../src/engine/pickRules';
import { expansionNotice, JOIN_SEASON, realExpansion } from '../src/engine/realEvents';
import { loadRealRoster } from '../src/engine/realRoster';
import { realOwner } from '../src/engine/realStaff';
import { SEAT_TID } from '../src/data/realTeams';
import { mulberry32 } from '../src/engine/rng';
import { REAL_TRADES } from '../src/data/realTrades';

const real = await loadRealRoster(),
  LAC = SEAT_TID.LAC,
  IND = SEAT_TID.IND,
  MIL = SEAT_TID.MIL,
  EASY = { lineup: true, cap: true, fa: true, draft: true, fire: true, scouting: true, injuries: true };
const league = (tid: number, extra: any = {}): any => {
  Math.random = mulberry32(4);
  const g: any = Game.create(4, [tid], { real, ...extra });
  g.setState({ gmSetup: false, easy: EASY });
  return g;
};
const copy = (g: any): any => Game.load(structuredClone(g.toSave()));
const read = (g: any) => g.setState({ mailRead: g.state.mailSeq || 0, letterUnread: null, letterOpen: null, inOffers: [], dialog: null });
const mails = (g: any, words: string) => (g.state.mail || []).filter((m: any) => m.title.includes(words));
const news = (g: any) => g.state.mail.filter((m: any) => m.league && m.tag !== 'Trade'); // from the league office
// The ones you haven't read that hold the sim (a trade offer or an agent's call can be waiting too).
const holding = (g: any) => news(g).filter((m: any) => (m.seq || 0) > (g.state.mailRead || 0) && g.mailNeedsAnswer(g.state, m)).length;
const TRADED = REAL_TRADES.map(t => t.id);
// The drafts for which a team's own first exists, whoever has it (real leagues: many are traded, realPicks.ts).
const firsts = (g: any, tid: number): number[] => g.state.assets.filter((a: any) => a.rd === 1 && a.orig === tid).map((a: any) => a.yr);
// The same league as it was before the real traded picks: every team with its own, up to 2031.
const ownPicks = (g: any, tids: number[] = g.state.teams.map((t: any) => t.tid)) =>
  [2027, 2028, 2029, 2030, 2031].flatMap(yr =>
    [1, 2].flatMap(rd => tids.map(tid => ({ id: yr + '-' + rd + '-' + tid, yr, rd, orig: tid, owner: tid }))),
  );
const withoutRealPicks = (g: any): any => {
  delete g.state.realPicks;
  delete g.state.pools;
  g.setState({ assets: ownPicks(g) });
  return g;
};
const trentOf = (g: any): any => Object.values(g.db.P).find((p: any) => p.rl && p.name === 'Gary Trent Jr.');
// Skip to a day and simulate it (the games in between aren't played).
const play = async (g: any, day: number) => {
  read(g);
  g.setState({ day });
  await g.sim(1);
};

// ── Opening night, as another team ──
const g0 = league(0);
{
  const s = g0.state,
    m = mails(g0, 'punished the Inglewood Kings')[0];
  assert.ok(m && m.stop && m.league && m.tone === 'info', 'the Clippers’ punishment is in the Mailbox');
  assert.match(
    m.lines.join(' '),
    /They lose five first-round picks \(2029, 2030, 2031, 2032 and 2033\) and pay a \$30M fine\. The 2029 one was Indiana’s\./,
  );
  assert.doesNotMatch(m.lines.join(' '), /job/, 'the line about your job is only for their GM');
  assert.equal(g0.mailWaiting(), 1);
  await g0.sim(1);
  assert.equal(g0.state.day, s.day, 'it holds the sim until you read it');
  assert.equal(g0.mailWaiting({ ...g0.state, mailStop: 'none' }), 0, 'unless Settings says nothing stops the sim');
  // Their own 2029 first is in a swap with Philadelphia: the league took Indiana's, which they had traded for.
  assert.deepEqual(firsts(g0, LAC), [2027, 2028, 2029], 'their own firsts from 2030 on are gone');
  assert.deepEqual(firsts(g0, IND), [2027, 2028, 2030, 2031]);
  assert.deepEqual(takenYears(s, LAC), [2029, 2030, 2031, 2032, 2033]);
  assert.deepEqual(takenYears(s, IND), [], 'Indiana wasn’t punished');
  assert.match(forfeitNote(s, 2029), /^No Indiana pick in the 2029 first round: the league took it away from the Inglewood Kings/);
  // The picks never come back as the years go by.
  const later = copy(g0);
  later.setState({ season: 2032 });
  assert.deepEqual(
    [
      ...new Set(
        later
          .ensureAssets()
          .filter((a: any) => a.rd === 1 && a.orig === LAC && a.yr > 2029)
          .map((a: any) => a.yr),
      ),
    ],
    [2034, 2035, 2036],
  );
  const F = financesOf(g0, g0.state, LAC);
  assert.ok(F.exp.some(([k, v]) => k === 'League fine' && v === 30) && F.fines === 30, 'the fine is in their books');
  assert.equal(financesOf(g0, g0.state, 0).fines, 0);
}

// ── News of the new teams: mail that doesn't stop the sim ──
{
  const g = copy(g0);
  await play(g, 61);
  assert.equal(mails(g, 'Las Vegas').length, 1);
  assert.equal(mails(g, 'Las Vegas')[0].date, 'Dec 22, 2026');
  // Skipping past December 19 brings that news too, once each.
  assert.equal(mails(g, 'punished the Milwaukee').length, 1);
  assert.equal(mails(g, 'fire GM Jon Horst').length, 1);
  assert.equal(g.state.teams[MIL].gm, 'Front office committee');
  assert(holding(g) === 1 && g.mailWaiting() >= 1, 'only the punishment holds the sim');
  // His job is open at once: apply from the mail (gmMoves.ts), and a job you take during the season starts now.
  {
    const h = copy(g),
      m = mails(h, 'fire GM Jon Horst')[0],
      R = Math.random;
    finishGMSetup(h, { name: 'Alex Tran', nat: 'VN', race: 'asian', seed: 1, age: 44, fo: 3, play: 0 });
    assert.match(
      h.state.mail[0].lines[0],
      /^President of Monumental Basketball Michael Winger has mutually parted ways with the Washington \w+\. Alex Tran has taken over/,
    );
    assert.equal(jobState(h, h.state, m), 'open');
    Math.random = () => 0;
    applyForJob(h, MIL);
    Math.random = R;
    assert.equal(jobState(h, h.state, m), 'offer');
    acceptJob(h, h.state.jobs.offers[0].id, 0, true);
    const s = h.state;
    assert.deepEqual([s.managed, s.me], [[MIL], MIL]);
    assert.match(s.mail[0].lines[0], /^The Milwaukee \w+ let general manager Jon Horst go\. Alex Tran has taken over duties/);
    assert.deepEqual([s.career.contract.tid, s.career.contract.from, s.career.contract.thru], [MIL, 2027, 2028]);
    assert.deepEqual([s.graceY, s.graceTid], [2027, MIL], 'no firing after a season you only joined');
    assert.equal(s.teams[0].gm, 'Front office committee', 'the team you left has no GM until the next opening night');
    read(h);
    await h.sim(1);
    assert.ok(h.state.day > s.day, 'and the season goes on');
  }
  await play(g, 103);
  assert.equal(mails(g, 'Seattle')[0].date, 'Feb 2, 2027');
  assert.equal(holding(g), 0);
  assert.deepEqual(g.state.realDone, ['lac', ...TRADED, 'mil', 'horst', 'lv', 'sea'], 'in the order they happened');
  await play(g, 104);
  assert.equal(news(g).length, 5, 'nothing comes twice');
}

// ── You run the Bucks ──
{
  const g = league(MIL),
    p = trentOf(g),
    s = () => g.state,
    other = s().rosters[0][8];
  const blocked = (out: number[], inn: number[], me: number, you: number) =>
    checkTrade(g, s(), me, you, out, inn, [], []).errs.filter((e: string) => /league/i.test(e)).length;
  assert.equal(blocked([p.id], [other], MIL, 0), 1, 'he can’t be traded while the league looks into his contract');
  assert.match(describeContract(g, p), /can’t be traded/);
  assert.equal(extWindow(g, s(), p).ok, false);
  const before = [2028, 2029, 2030].map(y => deadThis(g, s(), MIL, y));
  await play(g, 57);
  assert.equal(mails(g, 'punished your team').length, 0, 'December 18: nothing yet');
  await play(g, 58);
  const m = mails(g, 'punished your team')[0];
  assert.ok(m && m.tone === 'bad' && m.stop && m.date === 'Dec 19, 2026');
  assert.match(m.lines.join(' '), /You lose your first-round picks in 2031 and 2032 and pay a \$15M fine/);
  assert.match(m.lines.join(' '), /your job is safe/);
  assert.equal(g.mailWaiting(), 1);
  assert.deepEqual(firsts(g, MIL), [2027, 2028, 2029, 2030]);
  // His contract: this season only; the rest counts on the cap, but nobody is paid.
  assert.equal(p.exp, g.Y);
  assert.deepEqual(
    [2028, 2029, 2030].map((y, i) => +(deadThis(g, s(), MIL, y) - before[i]).toFixed(2)),
    [16.4, 16.4, 16],
  );
  assert.ok((p.tx || []).some((x: any) => x.k === 'league' && x.tid === MIL));
  assert.equal(blocked([p.id], [other], MIL, 0), 1, 'the league doesn’t let you trade him');
  g.setState({ god: true });
  assert.equal(blocked([p.id], [other], MIL, 0), 0, 'God Mode can');
  g.setState({ god: false });
  // The owner judges you without the fine and as if the picks were still there.
  const F = financesOf(g, s(), MIL),
    demands = (arch: string): [string, string, string][] => {
      const teams = s().teams.map((t: any) => (t.tid === MIL ? { ...t, arch } : t));
      return ownerReview(g, { ...s(), teams }, MIL).demands as any;
    };
  assert.equal(F.fines, 15);
  assert.ok(demands('Frugal Profit-Seeker').some(d => /profit/.test(d[0]) && /before the league’s fine/.test(d[1])));
  assert.ok(demands('Asset Hoarder').some(d => /first-round picks/.test(d[0]) && /1 taken by the league/.test(d[1])));
  assert.match(takenNote(s(), g.Y, MIL), /2031 and 2032 firsts/);
  // The summer: he's a free agent, but not for the Bucks.
  read(g);
  g.setState({ phase: 'draft', pi: 0, picks: [] });
  g.setState((st: any) => openFreeAgency(g, st));
  assert.ok(s().fa.includes(p.id), 'his contract is up');
  assert.equal(p.birdTid, null);
  const ways = (t: number) => signingMethods(g, s(), t, p);
  assert.ok(
    ways(MIL).every(x => !x.ok && /sign him again/.test(x.why || '')),
    'the Bucks have no way to sign him',
  );
  assert.ok(
    ways(0).some(x => x.ok),
    'another team does',
  );
  assert.match(acceptance(g, s(), MIL, p, { amt: 5, years: 1, opt: null, method: 'min' } as any).why || '', /sign him again/);
}

// ── You run the Clippers, or nobody ──
{
  const g = league(LAC),
    m = mails(g, 'punished your team')[0];
  assert.ok(m && m.tone === 'bad' && /Your job is safe/.test(m.lines.join(' ')));
  assert.equal(copy(g).mailWaiting(), 1, 'still waiting after a reload');
  const w = league(0, { spectate: true });
  w.setState({ day: 58 });
  await w.sim(1);
  assert.equal((w.state.mail || []).length, 0, 'Spectator Mode gets no mail');
  assert.deepEqual(
    [firsts(w, LAC), firsts(w, MIL)],
    [
      [2027, 2028, 2029],
      [2027, 2028, 2029, 2030],
    ],
  );
  assert.equal(trentOf(w).exp, w.Y);
}

// ── A save from before this update, already in January, with Trent traded and an ING pick sold ──
{
  const g = withoutRealPicks(copy(g0)),
    p = trentOf(g),
    sold = { id: '2030-1-' + LAC, yr: 2030, rd: 1, orig: LAC, owner: 3 };
  delete p.barred;
  const st = g.state;
  delete st.realDone;
  delete st.lostFirsts;
  delete st.lostBy;
  g.setState({
    mail: [],
    mailSeq: 0,
    mailRead: 0,
    cap: { ...st.cap, [LAC]: { ...st.cap[LAC], fines: undefined } },
    assets: st.assets.map((a: any) => (a.id === sold.id ? sold : a)),
    rosters: { ...st.rosters, [MIL]: st.rosters[MIL].filter((id: number) => id !== p.id), 5: [...st.rosters[5], p.id] },
    tTid: LAC,
    tkTheirs: ['2029-1-' + LAC, '2027-1-' + LAC],
  });
  await play(g, 90);
  assert.equal(news(g).length, 4, 'what it has passed comes at once');
  assert.deepEqual(g.state.lostFirsts[LAC], [2029, 2031, 2032, 2033, 2034], 'a sold pick stays sold: they give up the next one');
  assert.ok(g.state.assets.some((a: any) => a.id === sold.id && a.owner === 3));
  assert.equal(p.exp, 2030, 'a contract he has with another team stays as it is');
  assert.deepEqual(g.state.tkTheirs, ['2027-1-' + LAC], 'a pick that is gone leaves the trade you were building');
}

// ── A draft with two firsts missing ──
{
  const g = withoutRealPicks(copy(g0)),
    gone = [LAC, MIL];
  read(g);
  // A finished season: the Clippers last, the Bucks somewhere in the middle.
  const wins = (i: number) => (i === LAC ? 9 : 20 + ((i * 7) % 43));
  g.setState((st: any) => ({
    day: 175,
    lostFirsts: Object.fromEntries(gone.map(t => [t, [2027]])),
    lostBy: {},
    assets: st.assets.filter((a: any) => !(a.rd === 1 && a.yr === 2027 && gone.includes(a.orig))),
    teams: st.teams.map((t: any, i: number) => ({ ...t, w: wins(i), l: 82 - wins(i) })),
  }));
  g.startPlayin();
  assert.match(forfeitNote(g.state, 2027), /Kings and the .*Brewmasters|Brewmasters and the .*Kings/);
  for (let i = 0; i < 2; i++) {
    read(g);
    g.simPlayin();
  }
  read(g);
  g.setState({ phase: 'lottery' });
  g.runLottery();
  const pk = g.state.picks,
    r1 = pk.filter((x: any) => x.rd === 1);
  assert.equal(r1.length, 28);
  assert.equal(pk.length, 58);
  assert.deepEqual(
    pk.map((x: any) => x.n),
    pk.map((_: any, i: number) => i + 1),
  );
  assert.ok(r1.every((x: any) => !gone.includes(x.orig)) && new Set(r1.map((x: any) => x.orig)).size === 28);
  assert.equal(Object.keys(g.state.lotHist[2027]).length, 28);
  read(g);
  for (let i = 0; i < 70 && g.state.pi < 58; i++) {
    g.aiDraft(false);
    if (g.state.pi < 58) {
      const taken = new Set(g.state.picks.map((x: any) => x.pid));
      g.draftPick(
        g.db.cls[2027]
          .filter((id: number) => !taken.has(id))
          .sort((a: number, b: number) => (g.db.rank[a] ?? 999) - (g.db.rank[b] ?? 999))[0],
      );
    }
  }
  assert.equal(g.state.pi, 58, 'all 58 picks are made');
  g.setState((s: any) => openFreeAgency(g, s));
  const P = g.db.P,
    last1 = P[g.state.picks[27].pid],
    first2 = P[g.state.picks[28].pid];
  assert.deepEqual([last1.dr.rd, last1.dr.pick], [1, 28]);
  assert.deepEqual([first2.dr.rd, first2.dr.pick], [2, 1], 'the first pick of round 2 is No. 29');
}

// ── 2029-30: Las Vegas and Seattle ──
{
  const teams = g0.state.teams,
    two = realExpansion(g0, JOIN_SEASON, teams);
  assert.deepEqual(
    two.map((t: any) => t.region),
    ['Las Vegas', 'Seattle'],
  );
  assert.ok(two.every((t: any) => t.colors.length === 2 && t.icon && t.mkt && t.arch && realOwner(t)));
  assert.equal(realExpansion(g0, JOIN_SEASON - 1, teams).length, 0);
  assert.equal(realExpansion(g0, JOIN_SEASON + 1, teams).length, 0, 'only that summer');
  // One of them is in the league already: the biggest city left comes along, so the schedule stays even.
  const one = realExpansion(g0, JOIN_SEASON, [...teams, { region: 'Seattle', abbr: 'XXX' }]);
  assert.equal(one.length, 2);
  assert.equal(one[0].region, 'Las Vegas');
  assert.ok(!teams.some((t: any) => t.region === one[1].region));
  const gen: any = { db: {} };
  assert.equal(realExpansion(gen, JOIN_SEASON, teams).length, 0, 'made-up leagues have their own expansion (Settings)');
  const all = [...teams, { ...two[0], tid: 30 }, { ...two[1], tid: 31 }],
    [a, b] = [g0.state.rosters[1][9], g0.state.rosters[2][9]],
    n = expansionNotice(
      g0,
      g0.state,
      all,
      [30, 31],
      [
        { id: a, from: 1, to: 30 },
        { id: b, from: 2, to: 31 },
      ],
      [SEAT_TID.MEM],
    );
  assert.equal(n.title, 'Las Vegas and Seattle join the league');
  assert.match(n.lines[0], /32 teams/);
  assert.match(n.lines[1], /The Neon’s best picks/);
  assert.match(n.lines[2], /The Scorpions’ best picks/);
}
console.log('realEvents: ok');
