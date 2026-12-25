// Two rules that keep trades sane (2026-12-25): a traded player can't be traded again for 20 days (cba.ts TRADE_WAIT, for
// you and the computer teams alike), and computer teams don't change their plans after a few games (Game.strategies,
// planCheck). Run: npx tsx scripts/tradeWait.mts
import assert from 'node:assert/strict';
import { Game } from '../src/engine/Game';
import { TRADE_WAIT, checkTrade, tradeHolds, tradedUntil } from '../src/engine/cba';
import { recordTrade } from '../src/engine/txlog';
import { aiTradeIdea, offerToUser } from '../src/engine/tradeLogic';
import { askOffers, shopOffers, tradeBlocked } from '../src/engine/tradeOffers';
import { STAR_B } from '../src/engine/cbaFlow';
import { aiStarRequests, tradeRequestTick } from '../src/engine/tradeRequests';
import { autoBudget } from '../src/engine/frontOffice';
import { ourStrategy } from '../src/engine/tradeAdvice';
import { timelineOf } from '../src/engine/rosterAI';
import { mulberry32 } from '../src/engine/rng';
import { newLeague } from './lib/headless.mts';

// ── A traded player stays 20 days ──
{
  const g: any = Game.create(3841, [0]);
  g.setState({ phase: 'regular', day: 10, gmSetup: false, screen: 'trade', tTid: 1 });
  const s = () => g.state,
    P = g.db.P,
    free = (id: number) => ['signed', 'ntc', 'extNoTrade', 'barred', 'traded'].forEach(k => delete P[id][k]);
  Object.values(s().rosters)
    .flat()
    .forEach((id: any) => free(id));
  const [mine, spare] = s().rosters[0],
    [his] = s().rosters[1];
  for (const id of [mine, his, spare]) Object.assign(P[id], { amt: 5, exp: g.Y + 1, ctype: 'standard' });
  const swap = (a: number, b: number, x: number, y: number) =>
      g.setState((st: any) => ({
        rosters: {
          ...st.rosters,
          [a]: [...st.rosters[a].filter((id: number) => id !== x), y],
          [b]: [...st.rosters[b].filter((id: number) => id !== y), x],
        },
      })),
    legal = (a: number, b: number, x: number, y: number, god = false) =>
      checkTrade(g, { ...s(), god }, a, b, [x], [y], [], []).errs.filter((e: string) => /traded on/.test(e));
  assert.deepEqual(legal(0, 1, mine, his), [], 'nobody has moved yet');
  recordTrade(g, s(), 0, 1, [mine], [his]);
  swap(0, 1, mine, his);
  const start = g.calNow(),
    name = P[his].name;
  assert.equal(tradedUntil(g, s(), 0, P[his]), start + TRADE_WAIT);
  // Neither team can move the player it just got, to anybody; the note says since when and until when.
  const [why] = legal(0, 1, his, mine).filter((e: string) => e.startsWith(name));
  assert.equal(why, `${name} was traded on Oct 31 and can’t be traded again until Nov 20.`);
  assert.equal(legal(0, 2, his, s().rosters[2][0]).length, 1, 'whoever the partner');
  assert.equal(legal(1, 2, mine, s().rosters[2][0]).length, 1, 'the other team waits too');
  assert.deepEqual(legal(0, 1, his, mine, true), [], 'God Mode can do anything');
  assert.equal(tradeHolds(g, s(), 0, his)[0].short, 'No trade until Nov 20');
  assert.deepEqual(tradeBlocked(g, s(), 0, [his]), [why]);
  // The searches: shopping him or asking for him gives the reason at once, and nobody else's search uses him.
  assert.deepEqual(shopOffers(g, s(), [his], []), []);
  assert.deepEqual(askOffers(g, s(), 1, [mine], []), []);
  assert.ok(shopOffers(g, s(), [spare], []).every(o => !o.mine.includes(his) && !o.theirs.includes(mine)));
  g.setState({ tMine: [his], tTheirs: [], tkMine: [], tkTheirs: [] });
  g.balance();
  assert.match(s().tMsg, /^League office: .*can’t be traded again until Nov 20\.$/);
  g.setState({ tMine: [spare], tTheirs: [mine] });
  g.balance();
  assert.match(s().tMsg, /^League office: .*can’t be traded again until Nov 20\.$/, 'nor can you ask for one they just got');
  // Day 19: still there. Day 20: free to go.
  g.setState({ day: 10 + TRADE_WAIT - 1 });
  assert.equal(legal(0, 1, his, mine).length, 2);
  g.setState({ day: 10 + TRADE_WAIT });
  assert.deepEqual(legal(0, 1, his, mine), []);
  assert.deepEqual(tradeHolds(g, s(), 0, his), []);
  // Picks can move on at once, and a player who signs somewhere else leaves the wait behind.
  g.setState({ day: 12 });
  assert.equal(legal(0, 1, his, mine).length, 2);
  assert.equal(tradedUntil(g, s(), 5, P[his]), 0, 'the wait is his new team’s: a new contract elsewhere ends it');

  // The wait goes by the calendar in every part of the year.
  const at = (patch: any) => ({ ...s(), ...patch });
  const wait = (from: any, to: any) => {
    recordTrade(g, at(from), 1, 0, [spare], []);
    return !!tradedUntil(g, at(to), 0, P[spare]);
  };
  const Y = s().season || g.Y;
  assert.equal(Y, g.Y);
  const fa0 = 200,
    fa = (d: number) => ({ phase: 'fa', faStart: fa0, day: fa0 + d });
  assert.ok(wait({ phase: 'draft', preFA: false }, fa(14)), 'June 25 to July 14');
  assert.ok(!wait({ phase: 'draft', preFA: false }, fa(15)), 'June 25 to July 15');
  assert.ok(wait(fa(3), fa(22)) && !wait(fa(3), fa(23)));
  assert.ok(wait({ phase: 'preseason', day: 0 }, { phase: 'preseason', day: 0 }), 'training camp');
  assert.ok(!wait({ phase: 'preseason', day: 0 }, { phase: 'regular', day: 0 }), 'Sept 29 to opening night');
  assert.ok(
    wait({ phase: 'regular', day: 90 }, { phase: 'regular', day: 107 }),
    'nobody traded late in January moves again before the deadline',
  );
  delete P[spare].traded;

  // Newly signed: from the day he signs until mid-December, already in the summer. Draft picks can move in the summer,
  // and an extension that begins isn't a new signing.
  const held = (signed: any, now: any) => {
    P[spare].signed = signed;
    return tradeHolds(g, at(now), 0, spare).map(h => h.short);
  };
  const july = { season: Y + 1, phase: 'fa', day: fa0 + 1, tid: 0, method: 'cap' },
    dec16 = ['No trade until Dec 16'];
  assert.deepEqual(held(july, fa(1)), dec16, 'signed on July 1: not to be traded in July');
  assert.deepEqual(held(july, fa(90)), dec16);
  const mine2 = { ...july, season: Y };
  assert.deepEqual(held(mine2, { phase: 'preseason', day: 0 }), dec16);
  assert.deepEqual(held(mine2, { phase: 'regular', day: 55 }), dec16);
  assert.deepEqual(held(mine2, { phase: 'regular', day: 56 }), []);
  assert.deepEqual(held({ ...july, phase: 'draft', method: 'rookie' }, fa(5)), []);
  assert.deepEqual(held({ ...july, method: 'extension' }, fa(5)), []);
  assert.deepEqual(held({ ...mine2, method: 'extension' }, { phase: 'regular', day: 3 }), []);
  assert.deepEqual(held({ season: Y, phase: 'regular', day: 40, tid: 0, method: 'min' }, { phase: 'regular', day: 50 }), [
    'No trade until Feb 28',
  ]);
  // In December the wait is over for good: at the next draft and in the next summer he can go.
  const season = { season: Y, day: fa0 + 1, tid: 0 },
    later = [
      { phase: 'playoffs', day: 180 },
      { phase: 'lottery', day: 190 },
      { phase: 'draft', preFA: false, day: 190 },
      { phase: 'draft', preFA: true, day: 190 },
      fa(1),
    ];
  for (const now of later)
    for (const how of [
      { phase: 'fa', method: 'cap' },
      { phase: 'draft', method: 'rookie' },
      { phase: 'preseason', method: 'min' },
    ])
      assert.deepEqual(held({ ...season, ...how }, now), [], `${how.phase} signing, ${now.phase} after`);
  delete P[spare].signed;
  // An extension with a big raise: six months, from the summer into January, and not again in the next summer.
  const ext = (x: any, now: any) => {
    P[spare].extNoTrade = x;
    return tradeHolds(g, at(now), 0, spare).map(h => h.short);
  };
  const [until] = ext({ season: Y, phase: 'preseason', day: 0 }, { phase: 'preseason', day: 0 });
  assert.match(until, /^No trade until Jan \d+$/);
  const jan = [until];
  assert.deepEqual(ext({ season: Y, phase: 'preseason', day: 0 }, { phase: 'regular', day: 30 }), jan);
  assert.deepEqual(ext({ season: Y, phase: 'preseason', day: 0 }, { phase: 'regular', day: 100 }), []);
  assert.deepEqual(ext({ season: Y, phase: 'fa', day: fa0 + 8 }, fa(20)), jan, 'the same summer');
  assert.deepEqual(ext({ season: Y - 1, phase: 'fa', day: fa0 + 8 }, { phase: 'regular', day: 30 }), jan, 'into the season');
  for (const now of later) {
    assert.deepEqual(ext({ season: Y, phase: 'preseason', day: 0 }, now), []);
    assert.deepEqual(ext({ season: Y - 1, phase: 'fa', day: fa0 + 8 }, now), []);
    assert.deepEqual(ext({ season: Y, phase: 'regular', day: 60 }, now), ['Can’t be traded'], 'signed in season: not again this season');
  }
  g.setState({ easyContracts: true });
  assert.deepEqual(ext({ season: Y, phase: 'fa', day: fa0 + 8 }, fa(20)), [], 'Easy contracts have no such rule');
  g.setState({ easyContracts: false });
  delete P[spare].extNoTrade;

  // The dates are the same wherever you play.
  const tz = process.env.TZ;
  for (const zone of ['America/Los_Angeles', 'Europe/London', 'Asia/Tokyo', 'UTC']) {
    process.env.TZ = zone;
    assert.equal(g.fmtDay(g.calNow(at({ phase: 'regular', day: 0 }))), 'Oct 21, 2026', zone);
    assert.equal(g.fmtDay(g.calNow(at({ phase: 'regular', day: 20 })), false), 'Nov 10', zone);
    assert.equal(g.calNow(at({ phase: 'regular', day: 20 })) - g.calNow(at({ phase: 'regular', day: 0 })), 20, zone);
    assert.equal(g.fmtDay(g.calNow(at(fa(0)))), 'Jun 30, 2027', zone);
  }
  if (tz == null) delete process.env.TZ;
  else process.env.TZ = tz;
}

// ── Computer teams don't try to trade a player they just got ──
{
  const g: any = Game.create(944, [0]),
    P = g.db.P;
  g.setState({ phase: 'regular', day: 60, gmSetup: false });
  const s = g.state,
    ids = Object.values(s.rosters).flat() as number[];
  ids.forEach(id => ['signed', 'ntc', 'extNoTrade', 'barred'].forEach(k => delete P[id][k]));
  // Tries until it has found `n` trades (about one try in four does).
  const rnd = mulberry32(5),
    ideas = (n: number) => {
      const out: any[] = [];
      for (let i = 0; i < 1000 && out.length < n; i++) {
        const x = i % 4 ? aiTradeIdea(g, s, rnd) : offerToUser(g, s, () => 10, rnd);
        if (x) out.push(x);
      }
      return out;
    };
  const before = ideas(15);
  assert.equal(before.length, 15, 'computer teams find trades');
  // Everyone in those trades was traded five days ago: none of them is in a trade now, and there are others to deal with.
  const moved = new Set<number>(before.flatMap(x => [...x.aP, ...x.bP]));
  moved.forEach(id => (P[id].traded = { tid: g.tidOf(s.rosters, id), day: g.calNow(s) - 5 }));
  const after = ideas(8);
  assert.equal(after.length, 8, 'they still find others');
  assert.ok(after.every(x => [...x.aP, ...x.bP].every(id => !moved.has(id))));
}

// ── Nobody asks for a trade while he can't be traded: you'd have no way to grant it, and he'd hold it against you ──
{
  const g: any = Game.create(58, [0]),
    P = g.db.P,
    chance = Math.random;
  g.setState({ phase: 'regular', day: 70, gmSetup: false, treqs: [], teams: g.state.teams.map((t: any) => ({ ...t, w: 10, l: 25 })) });
  const s = g.state,
    id = s.rosters[0].slice().sort((a: number, b: number) => P[b].ovr - P[a].ovr)[0],
    p = P[id];
  ['signed', 'ntc', 'extNoTrade', 'barred', 'rookieScale'].forEach(k => delete p[k]);
  Object.assign(p, { exp: g.Y + 2, pers: { mot: 'Playing time' } });
  // He's fed up with his small role; everybody else is happy.
  g.moodOf = (q: any) => (q === p ? { hap: 10, factors: [['Barely playing', -40]] } : { hap: 80, factors: [] });
  const asks = (day = 70) => {
    while (!g.ruleElapsed(day - 1, day)) day++; // requests come up every other day or so
    delete p.treq;
    const r = tradeRequestTick(g, { ...s, day }, day, []);
    return { open: r.treqs.includes(id), text: JSON.stringify(r.notices) };
  };
  try {
    Math.random = () => 0;
    assert.ok(asks().open, 'he asks out');
    p.traded = { tid: 0, day: g.calNow({ ...s, day: 66 }) };
    assert.ok(!asks().open, 'days after a trade he doesn’t');
    assert.ok(asks(86).open, 'twenty days after it he can');
    delete p.traded;
    p.ntc = true;
    assert.ok(!asks().open, 'nor does a player with a no-trade clause');
    delete p.ntc;
    // In the last year of his deal he can still ask for an extension, but the news doesn't tell you to trade him.
    Object.assign(p, { exp: g.Y, ext: null, yrsWith: 4, ovr: Math.max(p.ovr, 60) });
    g.moodOf = (q: any) => (q === p ? { hap: 10, factors: [['No extension offered', -40]] } : { hap: 80, factors: [] });
    const free = asks();
    assert.ok(free.open && /or trade him by/.test(free.text), free.text);
    p.traded = { tid: 0, day: g.calNow({ ...s, day: 66 }) };
    const held = asks();
    assert.ok(held.open && !/trade him/.test(held.text), held.text);

    // Computer teams' stars wait too, and ask later.
    const star = (Object.values(s.rosters).slice(1).flat() as number[]).find(
      x => P[x].age >= 24 && P[x].exp > g.Y && !P[x].rookieScale && g.priceOvr(P[x].ovr) >= STAR_B,
    )!;
    const q = P[star],
      tid = g.tidOf(s.rosters, star);
    ['signed', 'ntc', 'extNoTrade', 'barred', 'aiReq', 'aiReqChk'].forEach(k => delete q[k]);
    q.traded = { tid, day: g.calNow(s) - 5 };
    aiStarRequests(g, s, 70, []);
    assert.ok(!q.aiReq && !q.aiReqChk);
    aiStarRequests(g, { ...s, day: 90 }, 90, []);
    assert.equal(q.aiReq?.tid, tid);
  } finally {
    Math.random = chance;
  }
}

// ── Plans: the roster until every team has played 20 games, then the record every ten games ──
{
  const g: any = newLeague(77);
  g.setState({ mailStop: 'none' });
  const plans = () => JSON.stringify(g.strategies(g.state.teams, g.state, true)),
    games = () => Math.min(...g.state.teams.map((t: any) => t.w + t.l));
  const first = plans(),
    byRoster = g.state.teams
      .slice()
      .sort((a: any, b: any) => b.str - a.str)
      .map((t: any) => t.tid);
  assert.ok(
    byRoster.slice(0, 9).every((t: number) => JSON.parse(first)[t] === 'contend'),
    'before the first game the best rosters contend',
  );
  const seen: { at: number; plan: string }[] = [{ at: 0, plan: first }];
  // The results come from a coin, not from played games: this is about what the teams make of them.
  const rnd = mulberry32(3);
  for (let day = 0; games() < 82; day++) {
    const was = g.state.teams,
      teams = was.map((t: any) => ({ ...t }));
    const order = teams.slice().sort(() => rnd() - 0.5);
    for (let i = 0; i + 1 < order.length; i += 2) {
      const [a, b] = order.slice(i, i + 2);
      if (a.w + a.l >= 82 || b.w + b.l >= 82 || rnd() < 0.5) continue;
      const w = rnd() < 0.5 + (a.str - b.str) * 0.03 ? a : b;
      w.w++;
      (w === a ? b : a).l++;
    }
    // Everyone gets to 82 (a team without an opponent left plays nobody in particular).
    if (day > 400) teams.forEach((t: any) => t.w + t.l < 82 && t.l++);
    g.planCheck(was, teams);
    g.setState({ teams });
    if (plans() !== seen[seen.length - 1].plan) seen.push({ at: games(), plan: plans() });
  }
  const at = seen.slice(1).map(x => x.at);
  assert.ok(at.length >= 2 && at.length <= 7, `plans change at the checks only (${at})`);
  assert.ok(
    at.every(n => n >= 20 && n % 10 === 0),
    `first at 20 games, then every ten: ${at}`,
  );
  // Your own team's plan, for the auto budget, the assistant's advice and the roster decisions, is the same one.
  const all = g.strategies(g.state.teams, g.state, true);
  g.setState({ me: 4, managed: [4] });
  assert.equal(ourStrategy(g, g.state), all[4]);
  assert.equal(timelineOf(g, g.state, 4), all[4]);
  assert.ok(g.strategies(g.state.teams, g.state)[4] === undefined);
  assert.ok(autoBudget(g, g.state, 4, 'Scouting', g.clubOf(g.state, 4)?.budget || {}) > 0);
  // Once the season is over the whole record counts, and a new season starts from the rosters again.
  const T = g.state.teams.map((t: any) => ({ ...t, look: 0.5 }));
  assert.notDeepEqual(g.strategies(T, { ...g.state, phase: 'draft' }, true), g.strategies(T, g.state, true));
  const zero = g.state.teams.map((t: any) => ({ ...t, w: 0, l: 0, look: null }));
  assert.equal(JSON.stringify(g.strategies(zero, { ...g.state, phase: 'preseason' }, true)), first);
  // A league from before this rule, in mid-season: the record as it stands until its next game day, then the same checks.
  const old = g.state.teams.map(({ look, ...t }: any) => ({ ...t, w: Math.round(t.w / 2), l: 41 - Math.round(t.w / 2) }));
  const now = g.strategies(old, g.state, true);
  g.planCheck(old, old);
  assert.ok(old.every((t: any) => t.look === +(t.w / 41).toFixed(3)));
  assert.deepEqual(g.strategies(old, g.state, true), now);
  // Every simulated day does the check: nobody has 20 games, then everybody does.
  const start = (w: number, l: number) =>
    g.setState({ day: 20, teams: g.state.teams.map((t: any) => ({ ...t, w, l, look: null, seq: [] })) });
  start(9, 9);
  await g.sim(1);
  assert.ok(g.state.day === 21 && g.state.teams.every((t: any) => t.look == null));
  start(10, 10);
  await g.sim(1);
  assert.ok(g.state.teams.every((t: any) => t.look === +g.pct(t).toFixed(3)));
}
console.log('tradeWait: ok');
