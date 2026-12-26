// The trades NBA teams really made in 2026-27 (data/realTrades.ts, engine/realTrades.ts), in leagues with real players: each on
// its date, with everything in it and a mail that holds the sim; never for your own team, nor when a player has gone somewhere
// else; and computer teams keep what a trade needs until then. Run: npx tsx scripts/realTrades.mts
import assert from 'node:assert/strict';
import { Game } from '../src/engine/Game';
import { stdIds, teamSalary, tradedUntil } from '../src/engine/cba';
import { pickList, settlePickRules } from '../src/engine/pickRules';
import { loadRealRoster } from '../src/engine/realRoster';
import { heldForTrade } from '../src/engine/realTrades';
import { pickCut } from '../src/engine/rosterAI';
import { mulberry32 } from '../src/engine/rng';
import { tradesOf } from '../src/engine/txlog';
import { REAL_TRADES } from '../src/data/realTrades';
import { SEAT_TID } from '../src/data/realTeams';

const real = await loadRealRoster(),
  t = SEAT_TID,
  IDS = REAL_TRADES.map(x => x.id),
  NOV8 = 17, // the day before each trade: the news comes when it's over
  DEC3 = 42,
  DEC11 = 50,
  DEC16 = 55;
const league = (tid: number, extra: any = {}): any => {
  Math.random = mulberry32(4);
  const g: any = Game.create(4, [tid], { real, ...extra });
  g.setState({
    gmSetup: false,
    easy: { lineup: true, cap: true, fa: true, draft: true, fire: true, scouting: true, injuries: true },
  });
  return g;
};
const copy = (g: any): any => Game.load(structuredClone(g.toSave()));
const read = (g: any) => g.setState({ mailRead: g.state.mailSeq || 0, letterUnread: null, letterOpen: null, inOffers: [], dialog: null });
// Skip to a day and simulate it (the games in between aren't played).
const play = async (g: any, day: number) => {
  read(g);
  g.setState({ day });
  await g.sim(1);
};
const mails = (g: any, words = '') => (g.state.mail || []).filter((m: any) => m.tag === 'Trade' && m.title.includes(words));
const idOf = (g: any, name: string): number => (Object.values(g.db.P) as any[]).find(p => p.rl && p.name === name).id;
const teamOf = (g: any, name: string) => Number(Object.keys(g.state.rosters).find(k => g.state.rosters[k].includes(idOf(g, name))));
const pick = (g: any, yr: number, rd: number, code: string) =>
  g.state.assets.find((a: any) => a.yr === yr && a.rd === rd && a.orig === t[code] && !a.pool);
const holds = (g: any, m: any) => (m.seq || 0) > (g.state.mailRead || 0) && g.mailNeedsAnswer(g.state, m);

// The list itself: real teams and players of the roster file, picks written right, dates in order.
{
  const g = league(t.LAL);
  for (const x of REAL_TRADES) {
    assert.ok(t[x.a] != null && t[x.b] != null && x.a !== x.b, x.id);
    for (const n of x.aP) assert.equal(teamOf(g, n), t[x.a], n);
    for (const n of x.bP) assert.equal(teamOf(g, n), t[x.b], n);
    for (const k of [...(x.aK || []), ...(x.bK || [])]) assert.match(k, /^20\d\d-[12]-[A-Z]{3}$/);
    for (const k of Object.keys(x.prot || {})) assert.ok([...(x.aK || []), ...(x.bK || [])].includes(k));
    assert.ok(x.aP.length + x.bP.length > 0, 'somebody changes teams');
  }
  const days = REAL_TRADES.map(x => Date.UTC(...x.at));
  assert.deepEqual(
    days,
    days.slice().sort((a, b) => a - b),
  );
  assert.equal(new Set(IDS).size, IDS.length);
}

// ── Each trade on its date, as another team ──
const g = league(t.LAL),
  P = g.db.P,
  s = () => g.state;
{
  const [clifford, green, murray] = ['Nique Clifford', 'Jalen Green', 'Dejounte Murray'].map(n => idOf(g, n)),
    held = heldForTrade(g, s());
  for (const x of REAL_TRADES) for (const n of [...x.aP, ...x.bP]) assert.ok(held.has(idOf(g, n)), n + ' stays where he is until then');
  for (const [yr, rd, code] of [
    [2028, 2, 'UTA'],
    [2030, 2, 'MIN'],
    [2027, 1, 'NYK'],
    [2031, 1, 'CLE'],
  ] as const)
    assert.ok(held.has(pick(g, yr, rd, code).id), 'so does the ' + yr + ' pick of ' + code);
  assert.notEqual(pickCut(g, s(), t.SAC, [clifford, ...s().rosters[t.SAC].slice(-3)])?.p.id, clifford, 'he isn’t waived');
  assert.equal(pickCut(g, s(), t.SAC, [clifford]), null);

  await play(g, NOV8 - 1);
  assert.equal(mails(g).length, 0, 'November 7: nothing yet');
  const tax = [t.OKC, t.SAC].map(tid => teamSalary(g, s(), tid));
  await play(g, NOV8);
  const m = mails(g)[0];
  assert.equal(m.title, 'Trade: Nique Clifford to Oklahoma City');
  assert.ok(m.stop && m.league && holds(g, m) && m.date === 'Nov 8, 2026');
  assert.deepEqual(m.pids, [clifford]);
  const p = P[clifford],
    text = m.lines.join('\n');
  assert.match(
    text,
    /^As in real life on November 8, the Oklahoma City \w+ and the Sacramento \w+ make a trade\.\nOklahoma City gets:\n• /,
  );
  assert.ok(
    text.includes(
      '• Nique Clifford (' + p.pos + ', ' + p.age + ', overall ' + p.ovr + '): $3.3M this season, $3.4M in 2027–28 (team option)',
    ),
  );
  assert.ok(text.includes('Sacramento gets:\n• Salt Lake’s 2028 second-round pick\n• Minneapolis’s 2030 second-round pick\n'));
  assert.match(text, /Payroll now: Oklahoma City \$[\d.]+M \(up \$3\.3M\), Sacramento \$[\d.]+M \(down \$3\.3M\)\./);
  assert.deepEqual(
    [t.OKC, t.SAC].map((tid, i) => +(teamSalary(g, s(), tid) - tax[i]).toFixed(1)),
    [+p.amt.toFixed(1), -+p.amt.toFixed(1)],
  );
  assert.equal(teamOf(g, 'Nique Clifford'), t.OKC);
  assert.deepEqual([pick(g, 2028, 2, 'UTA').owner, pick(g, 2030, 2, 'MIN').owner], [t.SAC, t.SAC]);
  const day = s().day;
  await g.sim(1);
  assert.equal(s().day, day, 'the sim waits until you have read it');
  assert.equal(g.mailWaiting({ ...s(), mailStop: 'none' }), 0, 'unless Settings says nothing stops it');
  // It's a trade like any other: in the records and the log, and he can't be traded again for 20 days.
  const rec = tradesOf(g).at(-1)!;
  assert.deepEqual(
    [rec.a, rec.b, rec.bP, rec.aK, rec.date],
    [t.OKC, t.SAC, [clifford], [pick(g, 2028, 2, 'UTA').id, pick(g, 2030, 2, 'MIN').id], 'Nov 8, 2026'],
  );
  assert.ok(tradedUntil(g, s(), t.OKC, p), 'he stays for a while');
  assert.match(
    s().lgLog.find((l: any) => /real life/.test(l.text)).text,
    /^Oklahoma City traded Salt Lake’s 2028 .* to Sacramento for Nique Clifford \(as in real life\)$/,
  );
  assert.ok(!heldForTrade(g, s()).has(clifford) && heldForTrade(g, s()).has(green));

  await play(g, DEC3);
  assert.equal(mails(g)[0].title, 'Trade: Dejounte Murray to Phoenix, Jalen Green to New Orleans');
  assert.deepEqual([teamOf(g, 'Jalen Green'), teamOf(g, 'Dejounte Murray')], [t.NOP, t.PHX]);
  assert.deepEqual(
    mails(g)[0].pids,
    [murray, green].sort((a, b) => P[b].ovr - P[a].ovr),
  );
  assert.match(mails(g)[0].lines.join('\n'), /• New Orleans’s 2033 second-round pick\n/);
  assert.match(
    mails(g)[0].lines.at(-1),
    /^In real life Phoenix also got the right to swap 2032 .* and New Orleans got \$3M in cash\. The game leaves that out\.$/,
  );
  // Picks of drafts the league hasn't got to yet: they join with their new owner.
  assert.equal(pick(g, 2033, 2, 'NOP'), undefined);
  assert.ok(
    tradesOf(g)
      .at(-1)!
      .bK.includes('2033-2-' + t.NOP),
    'and the record has it',
  );
}
await play(g, DEC11);
{
  const m = mails(g)[0],
    text = m.lines.join('\n');
  assert.equal(m.title, 'Trade: Trey Murphy III to Brooklyn, Michael Porter Jr. to New Orleans');
  assert.equal(m.date, 'Dec 11, 2026');
  assert.ok(text.includes('• New York’s 2027 first-round pick (top-16 protected: Brooklyn keeps it if it lands there)\n'));
  assert.ok(text.includes('• 2029 first-round pick (worst of Houston, Dallas and Phoenix)\n'));
  assert.ok(text.includes('• Jordan Poole (SG, ') && /Jordan Poole .*: \$34\.0M this season, the last one of his contract/.test(text));
  assert.deepEqual(
    ['Trey Murphy III', 'Jordan Poole', 'Michael Porter Jr.', 'Terance Mann'].map(n => teamOf(g, n)),
    [t.BKN, t.BKN, t.NOP, t.NOP],
  );
  assert.deepEqual([pick(g, 2027, 2, 'LAL').owner, pick(g, 2028, 2, 'BKN').owner], [t.NOP, t.NOP]);
  const shares = s().assets.filter((a: any) => a.pool === '2029-1-p0');
  assert.deepEqual(
    shares.filter((a: any) => a.owner === t.NOP).map((a: any) => a.at),
    [2],
    'the worst of the three is theirs',
  );
  // Lottery night: inside the top 16 the Knicks' pick stays with Brooklyn, and nothing comes instead.
  const night = (n: number) => {
    const rest = s()
        .teams.map((x: any) => x.tid)
        .filter((x: number) => x !== t.NYK),
      order = [...rest.slice(0, n - 1), t.NYK, ...rest.slice(n - 1)],
      r = settlePickRules({ Y: 2027 } as any, { ...s(), season: 2027 }, pickList(order, order));
    return {
      owner: r.assets.find((a: any) => a.id === '2027-1-' + t.NYK).owner,
      text: r.log.map((l: any) => l.text).join('\n'),
      next: r.assets,
    };
  };
  assert.deepEqual([night(16).owner, night(17).owner], [t.BKN, t.NOP]);
  assert.match(night(9).text, /New York’s pick landed at No\. 9, inside its top-16 protected range: Brooklyn keeps it/);
  assert.equal(
    night(9).next.filter((a: any) => a.owner === t.NOP && a.yr > 2027).length,
    night(20).next.filter((a: any) => a.owner === t.NOP && a.yr > 2027).length,
  );
}
{
  // Denver has its 15 players: somebody else has to make room for the third one it gets.
  const fa = s().fa.filter((id: number) => P[id].ovr < 44),
    roster = s().rosters[t.DEN].slice();
  while (stdIds(g, roster).length < 15) {
    const id = fa.shift()!;
    Object.assign(P[id], { amt: 2.4, exp: 2027, ctype: 'min' });
    roster.push(id);
  }
  g.setState({ rosters: { ...s().rosters, [t.DEN]: roster }, fa: s().fa.filter((id: number) => !roster.includes(id)) });
  const offer = {
      id: 'x1',
      a: t.CHI,
      b: s().me,
      aP: [s().rosters[t.CHI][5]],
      bP: [s().rosters[s().me][7]],
      aK: [],
      bK: [],
      day: DEC16,
      exp: DEC16 + 5,
    },
    gone = { ...offer, id: 'x2', a: t.DEN, aP: [idOf(g, 'Aaron Gordon')] };
  read(g);
  const den = s().assets.find((a: any) => a.owner === t.DEN && a !== pick(g, 2031, 1, 'CLE')).id; // stays theirs
  g.setState({
    day: DEC16,
    inOffers: [offer, gone],
    mailStop: 'none',
    tTid: t.DEN,
    tkMine: [],
    tkTheirs: [den, pick(g, 2031, 1, 'CLE').id],
  });
  await g.sim(1);
  g.setState({ mailStop: undefined });
  const m = mails(g)[0],
    text = m.lines.join('\n'),
    cut = /Denver waived (.+) to make room\./.exec(text)?.[1];
  assert.match(m.title, /^Trade: .+ to Denver, Aaron Gordon to Inglewood$/);
  assert.ok(cut && !['Rui Hachimura', 'Derrick Jones Jr.', 'Kris Dunn'].includes(cut), 'one of the others goes');
  assert.equal(stdIds(g, s().rosters[t.DEN]).length, 15);
  assert.ok(s().lgLog.some((l: any) => l.type === 'Release' && l.text.includes(cut)));
  assert.deepEqual(
    ['Aaron Gordon', 'Zeke Nnaji', 'Rui Hachimura', 'Derrick Jones Jr.', 'Kris Dunn'].map(n => teamOf(g, n)),
    [t.LAC, t.LAC, t.DEN, t.DEN, t.DEN],
  );
  assert.equal(pick(g, 2031, 1, 'CLE').owner, t.LAC);
  assert.ok(!s().inOffers.some((o: any) => o.id === 'x2'), 'an offer with somebody who just left is off');
  assert.ok(
    s().inOffers.some((o: any) => o.id === 'x1'),
    'the others stand',
  );
  assert.deepEqual(s().tkTheirs, [den], 'and a pick that left Denver leaves the trade you were building');
  assert.equal(heldForTrade(g, s()).size, 0, 'nobody waits for anything any more');
  // The years go by: the picks of 2032 and 2033 join with the teams that got them, also after a reload.
  const later = copy(g);
  later.setState({ season: 2029 });
  later.setState({ assets: later.ensureAssets() });
  assert.deepEqual([pick(later, 2032, 2, 'SAC').owner, pick(later, 2033, 2, 'NOP').owner], [t.LAC, t.PHX]);
  // Nothing comes twice.
  await play(g, DEC16 + 10);
  assert.equal(mails(g).length, IDS.length);
}

// ── Your own team: you decide ──
{
  const g = league(t.LAC),
    before = structuredClone([g.state.rosters[t.LAC], g.state.rosters[t.DEN]]);
  assert.ok(!heldForTrade(g, g.state).has(idOf(g, 'Aaron Gordon')), 'Denver may still offer him to you');
  g.setState({ day: DEC16 - 1, realDone: [...g.state.realDone, 'trade-clifford', 'trade-murray', 'trade-murphy'] });
  await play(g, DEC16);
  const m = mails(g)[0];
  assert.equal(m.title, 'Your team made a trade in real life');
  assert.ok(!m.stop && !holds(g, m), 'the sim goes on');
  assert.deepEqual(m.lines.slice(1), [
    '• Denver got Rui Hachimura, Derrick Jones Jr. and Kris Dunn.',
    '• Inglewood got Aaron Gordon, Zeke Nnaji, Cleveland’s 2031 first-round pick and Sacramento’s 2032 second-round pick.',
    'Nothing changes here: you make the trades for your team.',
  ]);
  for (const n of ['Aaron Gordon', 'Zeke Nnaji']) assert.equal(teamOf(g, n), t.DEN);
  assert.deepEqual(
    before[0].filter((id: number) => !g.state.rosters[t.LAC].includes(id)),
    [],
  );
}

// ── Somebody isn't there any more ──
{
  const g = league(t.LAL),
    id = idOf(g, 'Jalen Green'),
    r = g.state.rosters;
  g.setState({ rosters: { ...r, [t.PHX]: r[t.PHX].filter((x: number) => x !== id), [t.CHI]: [...r[t.CHI], id] } });
  assert.ok(!heldForTrade(g, g.state).has(idOf(g, 'Dejounte Murray')), 'nobody waits for a trade that is off');
  // A league under way gets the trades it has passed at once.
  await play(g, DEC3);
  assert.deepEqual(
    mails(g).map((m: any) => m.title),
    ['A real trade that doesn’t happen here', 'Trade: Nique Clifford to Oklahoma City'],
  );
  const m = mails(g)[0];
  assert.ok(!m.stop);
  assert.equal(m.lines[2], '• New Orleans got Jalen Green.');
  assert.equal(m.lines.at(-1), 'Here Jalen Green isn’t with Phoenix anymore, so it’s off.');
  assert.equal(teamOf(g, 'Dejounte Murray'), t.NOP);
  assert.equal(g.state.movedPicks, undefined);
  // The real pick was traded away before: another one of the same round goes in its place.
  const cle = pick(g, 2031, 1, 'CLE');
  g.setState({ assets: g.state.assets.map((a: any) => (a === cle ? { ...a, owner: t.MIA } : a)) });
  await play(g, DEC16);
  assert.equal(pick(g, 2031, 1, 'CLE').owner, t.MIA);
  const got = tradesOf(g)
    .at(-1)!
    .aK.map((k: string) => g.state.assets.find((a: any) => a.id === k))
    .filter(Boolean);
  assert.ok(got.length && got.every((a: any) => a.owner === t.LAC));
  assert.ok(
    got.some((a: any) => a.rd === 1),
    'the Clippers still get a first',
  );
  assert.ok(mails(g)[0].lines.includes('Here Denver doesn’t have Cleveland’s 2031 first-round pick, so it sends another one.'));
}

// ── A league without the real traded picks, one past the deadline, and one nobody plays in ──
{
  const g = league(t.LAL);
  delete g.state.realPicks;
  delete g.state.pools;
  const all = g.state.teams.map((x: any) => x.tid);
  g.setState({
    assets: [2027, 2028, 2029, 2030, 2031].flatMap(yr =>
      [1, 2].flatMap(rd => all.map((tid: number) => ({ id: yr + '-' + rd + '-' + tid, yr, rd, orig: tid, owner: tid }))),
    ),
  });
  const late = copy(g);
  await play(g, DEC16);
  assert.equal(mails(g).filter((m: any) => m.stop).length, 4);
  const [a, , c, d] = tradesOf(g).slice(-4);
  assert.deepEqual(a.aK, ['2028-2-' + t.OKC, '2030-2-' + t.OKC], 'the teams send their own picks');
  assert.deepEqual(
    c.aK,
    ['2027-1', '2029-1', '2027-2', '2028-2'].map(k => k + '-' + t.BKN),
  );
  assert.deepEqual(d.aK, ['2031-1-' + t.DEN, '2032-2-' + t.DEN]);
  assert.equal(g.state.movedPicks['2032-2-' + t.DEN], t.LAC);
  assert.ok(
    mails(g, 'Trey Murphy III')[0].lines.includes(
      'Here Brooklyn doesn’t have New York’s 2027 first-round pick, 2029 first-round pick (worst of Houston, Dallas and Phoenix) or Los Angeles’s 2027 second-round pick, so it sends others.',
    ),
  );
  // The protected one rolls over like any debt when Brooklyn keeps it.
  const first = g.state.assets.find((a: any) => a.id === '2027-1-' + t.BKN);
  assert.deepEqual([first.owner, first.prot, first.by, first.alt], [t.NOP, 16, t.BKN, undefined]);

  assert.ok(heldForTrade(late, late.state).size > 0);
  for (const x of [{ phase: 'playoffs' }, { phase: 'draft' }, { day: 120 }])
    assert.equal(heldForTrade(late, { ...late.state, ...x }).size, 0, 'nobody waits once no trade can come');
  await play(late, 120);
  assert.equal(mails(late).length, 0, 'after the deadline there is nothing to trade');
  assert.equal(teamOf(late, 'Nique Clifford'), t.SAC);
  assert.ok(
    IDS.every(id => late.state.realDone.includes(id)),
    'and it doesn’t come up again',
  );

  const w = league(0, { spectate: true });
  w.setState({ day: DEC16 });
  await w.sim(1);
  assert.equal((w.state.mail || []).length, 0);
  assert.equal(teamOf(w, 'Aaron Gordon'), t.LAC, 'Spectator Mode: the trades happen, without the mail');
  assert.equal(heldForTrade({ db: {}, Y: 2027 } as any, {}).size, 0, 'generated leagues have no such trades');
}
console.log('realTrades: ok');
