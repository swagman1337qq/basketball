// The real traded draft picks of leagues with real players (data/realPicks.ts, engine/realPicks.ts, engine/pickPools.ts): the
// table, picks that several teams share by where they land, every kind of condition and what comes instead, later drafts,
// trades, the Draft tab's "Your picks" (ui/pickLedger.ts), saves, a real lottery night, and leagues without them.
// Run: npx tsx scripts/realPicks.mts
import assert from 'node:assert/strict';
import { Game } from '../src/engine/Game';
import { checkTrade } from '../src/engine/cba';
import { openFreeAgency } from '../src/engine/cbaFlow';
import { pickKey, pickNotes, poolOf, resolvePool, sharesOf, shareText, tied, type PickPool } from '../src/engine/pickPools';
import { canOfferSwap, pickList, settlePickRules, takenYears } from '../src/engine/pickRules';
import { realPickYears } from '../src/engine/realPicks';
import { loadRealRoster } from '../src/engine/realRoster';
import { mulberry32 } from '../src/engine/rng';
import { tradablePicks } from '../src/engine/tradeLogic';
import { pickIs, pickTrades, pickUsed } from '../src/engine/txlog';
import { SEAT_TID } from '../src/data/realTeams';
import { pickLedger } from '../src/ui/pickLedger';

const real = await loadRealRoster(),
  t = SEAT_TID,
  codes = Object.keys(t),
  codeOf = (tid: number) => codes.find(c => t[c] === tid)!;
const league = (tid: number, extra: any = { real }): any => {
  Math.random = mulberry32(4);
  const g: any = Game.create(4, [tid], extra);
  g.setState({ gmSetup: false, mailRead: 1e9 });
  return g;
};
const copy = (g: any): any => Game.load(structuredClone(g.toSave()));
const g = league(t.DEN),
  S = g.state;
const own = (assets: any[], yr: number, rd: number, code: string) =>
  assets.find((a: any) => a.yr === yr && a.rd === rd && a.orig === t[code] && !a.pool);
// A draft order: these teams at these places, everybody else in between.
const order = (at: Record<string, number> = {}): number[] => {
  const out: number[] = [],
    rest = codes.filter(c => at[c] == null).map(c => t[c]);
  for (let n = 1; n <= 30; n++) {
    const c = Object.keys(at).find(c => at[c] === n);
    out.push(c ? t[c] : rest.shift()!);
  }
  return out;
};
// Lottery night of draft `yr`, with this order in each round (rd 2 counts from 31): the picks as they leave it.
const night = (s: any, yr: number, first: Record<string, number> = {}, second: Record<string, number> = {}) => {
  const from2 = Object.fromEntries(Object.entries(second).map(([c, n]) => [c, n - 30])),
    r = settlePickRules({ Y: yr } as any, { ...s, season: yr }, pickList(order(first), order(from2)));
  const next = { ...s, season: yr + 1, assets: r.assets.filter((a: any) => a.yr > yr), pools: r.pools, swaps: r.swaps };
  return {
    ...r,
    next,
    owner: (code: string, rd = 1, y = yr) => {
      const a = own(r.assets, y, rd, code);
      return a && codeOf(a.owner);
    },
    text: r.log.map((l: any) => l.text).join('\n'),
  };
};
const once = (assets: any[], what: string) => {
  const keys = assets.map(pickKey),
    ids = assets.map((a: any) => a.id);
  assert.equal(new Set(keys).size, keys.length, what + ': every pick once');
  assert.equal(new Set(ids).size, ids.length, what + ': every id once');
};

// ── The table: each team's pick of each draft is there once, with an owner ──
{
  once(S.assets, 'opening night');
  assert.deepEqual(realPickYears(), [2027, 2028, 2029, 2030, 2031, 2032, 2033]);
  for (const yr of [2027, 2028, 2029, 2030, 2031]) {
    const n = (rd: number) => S.assets.filter((a: any) => a.yr === yr && a.rd === rd).length;
    assert.deepEqual([n(1), n(2)], [30 - (yr >= 2029 ? 1 : 0), 30], yr + ' (the Clippers’ punishment takes one first a year from 2029)');
  }
  // Firsts of 2027 to 2031 on opening night, counted by hand in the file's own list (nba-2026-27.json `picks`).
  const firsts = (code: string) => S.assets.filter((a: any) => a.rd === 1 && a.owner === t[code]).length;
  assert.deepEqual(Object.fromEntries(['OKC', 'BKN', 'MEM', 'PHX', 'MIA', 'LAC', 'DEN', 'NYK', 'UTA', 'HOU'].map(c => [c, firsts(c)])), {
    OKC: 8,
    BKN: 10,
    MEM: 10,
    PHX: 3,
    MIA: 3,
    LAC: 3,
    DEN: 4,
    NYK: 2,
    UTA: 7,
    HOU: 7,
  });
  // Every share says what it is, and its place can be found from the pick that goes into it.
  for (const p of S.pools as PickPool[]) {
    const shares = S.assets.filter((a: any) => a.pool === p.id);
    if (!shares.length) continue; // drafts that haven't joined the league yet
    const teams = p.steps.flatMap(([a]) => a.filter(x => typeof x === 'number')) as number[];
    assert.equal(shares.length, teams.length, p.id);
    assert.deepEqual(shares.map((a: any) => a.orig).sort(), teams.slice().sort(), p.id + ' has these teams’ picks');
    const texts = shares.map((a: any) => shareText(p, a.at, x => S.teams[x].abbr));
    assert.equal(new Set(texts).size, texts.length, p.id + ': no two shares read the same');
    texts.forEach((x: string) => assert.match(x, /^(second |third |fourth )?(better|worse|best|worst) of /));
    for (const x of teams) assert.ok(sharesOf(S, p.yr, p.rd, x).length > 0);
  }
  const share = S.assets.find((a: any) => a.owner === t.LAC && a.yr === 2027 && a.rd === 1);
  assert.equal(
    shareText(poolOf(S, share)!, share.at, x => codeOf(x)),
    'better of TOR and OKC/DEN/LAC’s worst',
  );
}

// ── Shares: each gets its pick by where they land ──
{
  const p: PickPool = {
    id: 'x',
    yr: 2027,
    rd: 1,
    steps: [
      [
        [1, 2, 3],
        ['a', 0],
      ],
      [
        ['a', 4],
        [1, 2],
      ],
    ] as any,
  };
  // Two of the three go on in this rule: the best of 1, 2 and 3 (result a) against team 4.
  const q = {
    ...p,
    steps: [
      [
        [1, 2],
        ['a', 0],
      ],
      [
        ['a', 4],
        [1, 2],
      ],
    ] as any,
  };
  const no = (x: number) => ({ 1: 9, 2: 5, 4: 7 })[x] ?? Infinity;
  assert.deepEqual(resolvePool(q, no).seat, [1, 2, 4], 'the better of (the better of 1 and 2) and 4 is team 2’s No. 5');
  // A pick that isn't there (the league took it) lands last and meets no condition.
  const none = resolvePool({ ...q, in: [{ orig: 4, over: 3, at: 1 }] }, x => (x === 4 ? Infinity : no(x)));
  assert.deepEqual([none.seat, none.fired], [[1, 2, 4], []]);

  const a = night(S, 2027, { BKN: 3, HOU: 20, NOP: 2, MIL: 17, UTA: 7, CLE: 9, MIN: 25, OKC: 30, DEN: 12, LAC: 15, TOR: 18 });
  assert.equal(a.owner('BKN'), 'HOU', 'Houston has the better of its own and Brooklyn’s');
  assert.equal(a.owner('HOU'), 'BKN');
  assert.equal(a.owner('NOP'), 'NOP');
  assert.equal(a.owner('MIL'), 'ATL', 'Atlanta gets the worse of New Orleans’ and Milwaukee’s');
  assert.deepEqual([a.owner('UTA'), a.owner('CLE'), a.owner('MIN')], ['MEM', 'UTA', 'PHX']);
  assert.deepEqual(
    [a.owner('DEN'), a.owner('LAC'), a.owner('TOR'), a.owner('OKC')],
    ['OKC', 'OKC', 'LAC', 'TOR'],
    'a swap on top of a swap',
  );
  assert.equal(own(a.assets, 2028, 1, 'DEN').owner, t.DEN, 'Denver has paid its debt: its next first stays');
  assert.match(a.text, /First-round swap settled: .*gets No\. 3/);
  once(
    a.assets.filter((x: any) => x.yr === 2027),
    'after the lottery',
  );
  assert.ok(!a.assets.some((x: any) => x.yr === 2027 && (x.pool || x.prot || x.alt || x.over)), 'nothing is left open');
  assert.ok(a.pools.every((x: PickPool) => x.yr > 2027));
  assert.equal(a.as['2027-1-p0.0'], '2027-1-' + t.BKN, 'which pick a share became');

  // Conditions on what goes in, and on what comes out.
  const b = night(S, 2027, { NOP: 1, MIL: 4, UTA: 2, CLE: 9, MIN: 6 });
  assert.equal(b.owner('MIL'), 'NOP', 'in the top 4, New Orleans keeps both');
  assert.deepEqual([b.owner('UTA'), b.owner('MIN'), b.owner('CLE')], ['UTA', 'MEM', 'PHX'], 'Utah keeps its own in the top 5');
  // Seconds: 'only if it's 56 to 60'.
  assert.equal(night(S, 2027, {}, { ATL: 55 }).owner('ATL', 2), codeOf(own(S.assets, 2027, 2, 'ATL').owner));
  assert.equal(night(S, 2027, {}, { ATL: 56 }).owner('ATL', 2), 'DAL');
}

// ── What comes instead of a protected pick ──
{
  // Miami's first: Charlotte's from No. 15 on; in the top 14 Charlotte gets the 2028 one, no matter where.
  const paid = night(S, 2027, { MIA: 15 }),
    kept = night(S, 2027, { MIA: 14 });
  assert.equal(paid.owner('MIA'), 'CHA');
  assert.equal(own(paid.assets, 2028, 1, 'MIA').owner, t.MIA);
  assert.ok(tied(S, own(S.assets, 2028, 1, 'MIA')) && !tied(paid.next, own(paid.assets, 2028, 1, 'MIA')), 'and it’s free again');
  assert.equal(kept.owner('MIA'), 'MIA');
  const later = own(kept.assets, 2028, 1, 'MIA');
  assert.deepEqual([later.owner, later.prot], [t.CHA, undefined]);
  assert.match(kept.text, /inside its lottery-protected range: Miami keeps it and .* gets Miami’s 2028 first instead\./);
  // The Lakers' first (top 4): Memphis gets their second of the same draft from Brooklyn.
  const lal = night(S, 2027, { LAL: 4 });
  assert.deepEqual([lal.owner('LAL'), lal.owner('LAL', 2)], ['LAL', 'MEM']);
  assert.equal(night(S, 2027, { LAL: 5 }).owner('LAL', 2), 'BKN');
  // San Antonio's first stays with Sacramento, not with San Antonio, in the top 16.
  assert.deepEqual([night(S, 2027, { SAS: 16 }).owner('SAS'), night(S, 2027, { SAS: 17 }).owner('SAS')], ['SAC', 'OKC']);
  assert.equal(night(S, 2027, { SAS: 16 }).owner('SAC', 2), 'OKC');
  // Dallas's first in the top 2: Charlotte gets Miami's 2028 second, which leaves the swap it's in with its place.
  const dal = night(S, 2027, { DAL: 2 }),
    before = sharesOf(S, 2028, 2, t.MIA)[0].pool,
    pool = (x: any) => x.assets.filter((a: any) => a.pool === before);
  assert.equal(dal.owner('DAL'), 'DAL');
  assert.equal(own(dal.assets, 2028, 2, 'MIA').owner, t.CHA);
  assert.equal(pool(dal).length, pool(S).length - 1);
  once(
    dal.assets.filter((x: any) => x.yr === 2028),
    '2028 without Miami’s second in the swap',
  );
  const n28 = night(dal.next, 2028, {}, { DET: 40, NYK: 45, CHA: 50, LAC: 48 });
  assert.deepEqual(
    [n28.owner('DET', 2), n28.owner('NYK', 2), n28.owner('CHA', 2)],
    ['DET', 'DET', 'UTA'],
    'the other places settle as before',
  );
}

// ── Denver's two firsts for Oklahoma City, over four drafts ──
{
  const den = (a: any[], yr: number) => {
    const x = own(a, yr, 1, 'DEN');
    return x && codeOf(x.owner) + (x.prot ? ' top ' + x.prot : '');
  };
  assert.deepEqual(
    [2028, 2029, 2030].map(y => den(S.assets, y)),
    ['DEN', 'OKC top 5', 'DEN'],
  );
  // The first one is paid in 2027: the second is 2029's, and rolls to 2030's.
  const a = night(S, 2027, { DEN: 12 });
  assert.deepEqual(
    [2028, 2029, 2030].map(y => den(a.assets, y)),
    ['DEN', 'OKC top 5', 'DEN'],
  );
  const a29 = night({ ...a.next, assets: a.next.assets.filter((x: any) => x.yr > 2028) }, 2029, { DEN: 3 });
  assert.equal(a29.owner('DEN'), 'DEN');
  assert.equal(den(a29.assets, 2030), 'OKC top 5');
  // 2027's lands in the top 5: 2028's first instead, and the second one moves on to 2030.
  const b = night(S, 2027, { DEN: 5 });
  assert.equal(b.owner('DEN'), 'DEN');
  assert.deepEqual(
    [2028, 2029, 2030].map(y => den(b.assets, y)),
    ['OKC top 5', 'DEN', 'OKC top 5'],
  );
  assert.match(b.text, /Denver keeps it, and Oklahoma City gets Denver’s 2028 first \(top-5 protected\) instead/);
  // Again in the top 5: 2029's, and the second one is off.
  const c = night(b.next, 2028, { DEN: 1 });
  assert.equal(c.owner('DEN'), 'DEN');
  assert.deepEqual(
    [2029, 2030].map(y => den(c.assets, y)),
    ['OKC top 5', 'DEN'],
  );
  // And again: only the 2029 second is left.
  const d = night(c.next, 2029, { DEN: 2 });
  assert.deepEqual([d.owner('DEN'), d.owner('DEN', 2)], ['DEN', 'OKC']);
  assert.equal(den(d.assets, 2030), 'DEN');
}

// ── Later drafts join with their real owners; after 2033 everybody has his own again ──
{
  const h = copy(g);
  h.setState({ season: 2030 });
  const a = h.ensureAssets(),
    of = (yr: number, code: string) => codeOf(own(a, yr, 1, code).owner);
  once(a, 'the drafts to come');
  assert.deepEqual([of(2032, 'DEN'), of(2033, 'PHX'), of(2033, 'MIN'), of(2033, 'TOR')], ['BKN', 'CHA', 'CHA', 'LAC']);
  assert.ok(sharesOf({ ...h.state, assets: a }, 2032, 2, t.PHX).length === 2);
  assert.ok(a.filter((x: any) => x.yr === 2034).every((x: any) => x.owner === x.orig && !x.pool));
  assert.ok(!a.some((x: any) => x.rd === 1 && x.orig === t.LAC && [2032, 2033].includes(x.yr)), 'the picks the league took stay away');
}

// ── Trades: a share is one pick; a promised pick stays where it is ──
{
  const h = copy(g),
    s = () => h.state,
    mine = own(s().assets, 2028, 1, 'DEN'),
    okc = s().assets.find((a: any) => a.owner === t.OKC && a.pool && a.yr === 2027 && a.rd === 1);
  assert.ok(tied(s(), mine) && !tradablePicks(h, s(), t.DEN).some((a: any) => a.id === mine.id), 'no AI team asks for it');
  assert.match(
    checkTrade(h, s(), t.DEN, t.OKC, [], [], [mine.id], []).errs.join(' '),
    /can’t be traded yet: Oklahoma City gets it if Denver’s 2027 first lands in the top 5\./,
  );
  assert.equal(canOfferSwap(s(), 2028, t.DEN, t.MIA), false, 'nor can it be swapped');
  assert.equal(canOfferSwap(s(), 2027, t.OKC, t.SAC), false, 'nor a pick that’s in a swap already');
  assert.match(h.pickLabel(okc, s().teams), /^2027 1st \((second )?best of OKC, DEN and ING\)$/);
  // God Mode: Denver takes one of Oklahoma City's shares, protected.
  h.setState({ god: true, tTid: t.OKC, tMine: [], tTheirs: [], tkMine: [], tkTheirs: [okc.id], tProt: { [okc.id]: 10 }, mailRead: 1e9 });
  h.propose(true);
  const now = s().assets.find((a: any) => a.id === okc.id);
  assert.deepEqual(
    [now.owner, now.prot, now.by, now.pool],
    [t.DEN, 10, t.OKC, okc.pool],
    'the share moves, and Oklahoma City keeps it in the top 10',
  );
  const inTop = night(s(), 2027, { DEN: 7, OKC: 28, LAC: 30 }),
    out = night(s(), 2027, { DEN: 12, OKC: 28, LAC: 30 });
  assert.deepEqual([inTop.owner('DEN'), out.owner('DEN')], ['OKC', okc.at === 0 ? 'DEN' : 'OKC']);
  assert.deepEqual(
    pickTrades(h, okc.id).map(x => [x.by, x.got]),
    [[t.OKC, t.DEN]],
    'the trade is in its history',
  );
  // A protected pick somebody got in another trade goes back to him, not to the team it came from.
  const atl = own(s().assets, 2027, 1, 'ATL');
  h.setState({ tTid: t.SAS, tMine: [], tTheirs: [], tkMine: [], tkTheirs: [atl.id], tProt: { [atl.id]: 8 } });
  h.propose(true);
  assert.equal(night(s(), 2027, { ATL: 6 }).owner('ATL'), 'SAS');
  assert.equal(night(s(), 2027, { ATL: 9 }).owner('ATL'), 'DEN');
  // Saved and loaded, nothing changes.
  const back = copy(h);
  assert.deepEqual([back.state.pools, back.state.assets, back.state.realPicks], [s().pools, s().assets, 1]);
}

// ── Draft → Your picks and Roster → Draft picks: nothing missing, nothing twice ──
{
  const made = league(3, {});
  for (const [x, name] of [
    [g, 'real'],
    [made, 'made up'],
  ] as const) {
    const s = x.state;
    for (const team of s.teams) {
      const years = pickLedger(x, s, team.tid),
        have = years.flatMap(y => y.have),
        gone = years.flatMap(y => y.gone);
      assert.equal(have.length, s.assets.filter((a: any) => a.owner === team.tid).length, name + ' ' + team.abbr + ': all its picks');
      assert.equal(new Set([...have, ...gone].map(l => l.key)).size, have.length + gone.length);
      for (const y of years)
        for (const rd of [1, 2]) {
          const own = s.assets.find((a: any) => a.yr === y.yr && a.rd === rd && a.orig === team.tid && !a.pool),
            shares = sharesOf(s, y.yr, rd, team.tid),
            has = own ? own.owner === team.tid : shares.some((a: any) => a.owner === team.tid),
            lost = y.gone.filter(l => l.rd === rd && !l.notes.some(n => n.startsWith('It was ')));
          assert.equal(lost.length, has ? 0 : 1, name + ' ' + team.abbr + ' ' + y.yr + ' round ' + rd + ': what became of its own pick');
        }
      assert.deepEqual(
        years.filter(y => y.gone.some(l => l.key === 'lost' + y.yr)).map(y => y.yr),
        takenYears(s, team.tid).filter(y => y <= 2031),
      );
    }
  }
  const den = pickLedger(g, S, t.DEN),
    first = den[1].have[0];
  assert.deepEqual([den[1].yr, first.what, first.id], [2028, 'Your own', null]);
  assert.match(
    first.notes.join(' '),
    /Oklahoma City gets it if your 2027 first lands in the top 5\. You can’t trade it until that’s settled\./,
  );
  // Roster → Draft picks shows any team's: for one that isn't yours, the same picks without a "you".
  for (const team of S.teams) {
    const [mine, theirs] = [true, false].map(you => pickLedger(g, S, team.tid, you)),
      text = theirs.flatMap(y => [...y.have, ...y.gone].flatMap(l => [l.what, ...l.notes]).concat(y.swaps));
    assert.ok(!text.some(x => /\byou/i.test(x)), team.abbr + ': ' + text.find(x => /\byou/i.test(x)));
    assert.deepEqual(
      theirs.map(y => y.have.map(l => l.key)),
      mine.map(y => y.have.map(l => l.key)),
    );
  }
  assert.deepEqual(pickLedger(g, S, t.DEN, false)[1].have[0].notes.slice(-1), ['It can’t be traded until that’s settled.']);
  const lac = pickLedger(g, S, t.LAC)[2];
  assert.deepEqual(lac.gone.find(l => l.rd === 1)!.notes, ['It was Indiana’s pick, which you had traded for.']);
  // Notes read the same with and without "you".
  const sas = own(S.assets, 2027, 1, 'SAS');
  assert.deepEqual(pickNotes(S, sas), [
    'Sacramento keeps it if it lands in the top 16, and Oklahoma City gets Sacramento’s 2027 second and Charlotte’s 2027 second instead.',
  ]);
  assert.match(pickNotes(S, sas, t.SAC)[0], /^You keep it if it lands in the top 16, and Oklahoma City gets your 2027 second and /);
}

// ── A lottery night in a real league ──
{
  const h = copy(g),
    s = () => h.state,
    read = () => h.setState({ mailRead: s().mailSeq || 0, letterUnread: null, letterOpen: null, inOffers: [], dialog: null }),
    wins = (i: number) => 18 + ((i * 7) % 47);
  read();
  h.setState((st: any) => ({ day: 175, teams: st.teams.map((x: any, i: number) => ({ ...x, w: wins(i), l: 82 - wins(i) })) }));
  once(s().assets, 'the shares after a season');
  h.startPlayin();
  for (let i = 0; i < 2; i++) {
    read();
    h.simPlayin();
  }
  read();
  h.setState({ phase: 'lottery' });
  const held = structuredClone(s().assets.filter((a: any) => a.yr === 2027 && a.pool));
  h.runLottery();
  once(s().assets, 'after a real lottery');
  const pk = s().picks,
    no = (orig: number, rd: number) => pk.find((x: any) => x.orig === orig && x.rd === rd).n;
  assert.equal(pk.length, 60);
  assert.ok(!s().assets.some((a: any) => a.yr === 2027 && (a.pool || a.prot || a.alt || a.over != null)));
  assert.ok(s().pools.length > 0 && s().pools.every((p: PickPool) => p.yr > 2027));
  // The better of two: his number is lower than the other's.
  const [hou, bkn] = ['2027-1-p0.0', '2027-1-p0.1'].map(id => +pickIs(h, id).split('-')[2]);
  assert.ok(no(hou, 1) < no(bkn, 1));
  assert.equal(h.owner2027(hou, s().assets, 1), t.HOU);
  assert.ok(
    held.every((a: any) => pickIs(h, a.id) !== a.id),
    'every share has become a pick',
  );
  // The draft: the team that holds a share makes the pick, and the share's history tells who it became.
  read();
  const owners = new Map<string, number>(
    s()
      .assets.filter((a: any) => a.yr === 2027)
      .map((a: any) => [a.id, a.owner]),
  );
  for (let i = 0; i < 80 && s().pi < 60; i++) {
    h.aiDraft(false);
    if (s().pi >= 60) break;
    const taken = new Set(s().picks.map((x: any) => x.pid)),
      left = h.db.cls[2027].filter((id: number) => !taken.has(id));
    h.draftPick(left.sort((a: number, b: number) => (h.db.rank[a] ?? 999) - (h.db.rank[b] ?? 999))[0]);
  }
  assert.equal(s().pi, 60);
  h.setState((st: any) => openFreeAgency(h, st));
  for (const a of held) {
    const u = pickUsed(h, a.id);
    assert.ok(u && h.db.P[u.pid].dr, a.id + ' became a player');
    assert.equal(u.tid, owners.get(a.id), a.id + ' was used by the team that held it');
  }
  assert.ok(
    pickLedger(h, s(), t.DEN).every(y => y.yr > 2027),
    'the list starts with the next draft',
  );
}

// ── Leagues without the real picks: made-up ones, and real ones from before ──
{
  const made = league(3, {});
  assert.ok(!made.state.realPicks && !made.state.pools?.length && made.state.assets.every((a: any) => !a.pool && !a.alt));
  const old = copy(g);
  delete old.state.realPicks;
  delete old.state.pools;
  const plain = [2027, 2028, 2029].flatMap(yr =>
    [1, 2].flatMap(rd => old.state.teams.map((x: any) => ({ id: yr + '-' + rd + '-' + x.tid, yr, rd, orig: x.tid, owner: x.tid }))),
  );
  old.state.assets = plain;
  old.setState({ assets: old.ensureAssets() });
  assert.ok(
    old.state.assets.every((a: any) => a.owner === a.orig && !a.pool),
    'a league that started with the old picks keeps them',
  );
}
console.log('realPicks: ok');
