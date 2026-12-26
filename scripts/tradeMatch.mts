// How a trade's salaries match (engine/tradeMatch.ts): each team splits a trade into the matches that make it legal.
// Checked against every possible split of small random trades, against real trades of the 2026-27 cap year (the exceptions
// they left and the hard caps they set, as reported), and in a league with real players, from the league office's answer to
// the cap sheets afterwards. Run: npx tsx scripts/tradeMatch.mts
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { Game } from '../src/engine/Game';
import { apronSalary, capState, checkTrade, matchLines, nums, setCap, teamSalary } from '../src/engine/cba';
import { tradeCap } from '../src/engine/cbaFlow';
import { mulberry32 } from '../src/engine/rng';
import { loadRealRoster, syncContracts } from '../src/engine/realRoster';
import { closestMatch, expandedLimit, planMatch, type MatchRules, type MatchSide } from '../src/engine/tradeMatch';
import { SEAT } from '../src/data/realTeams';

const rnd = mulberry32(27),
  near = (a: number, b: number, e = 0.011) => Math.abs(a - b) <= e;
const APRONS: MatchRules = { kind: 'aprons', CAP: 164.961, TAX: 200.428, AP1: 209.015, AP2: 221.686, ADD: 9.1, BUF: 0.25, MIN: 1.36 },
  CLASSIC: MatchRules = { kind: 'classic', CAP: 164.961, TAX: 200.428, AP1: 209.015, AP2: 221.686, ADD: 6.67, BUF: 0.13, MIN: 1.36 };

// ── Every split of a small trade, tried one by one: is it legal, and what's the loosest hard cap it can get away with? ──
function brute(R: MatchRules, x: MatchSide): number | null {
  const aprons = R.kind === 'aprons',
    grow = !aprons || x.apron <= R.AP1 + 1e-6,
    join = !aprons || x.apron <= R.AP2 + 1e-6,
    need = x.inn.filter(p => !p.min),
    O = x.out.length,
    E = x.exc.length,
    room = R.CAP + R.BUF - x.before,
    minPay = x.inn.reduce((n, p) => n + (p.min ? p.amt : 0), 0);
  if (!need.length || (x.after - minPay <= R.CAP + R.BUF && x.before <= R.CAP)) return 0;
  if (x.after - minPay <= R.CAP + R.BUF) return 0;
  let best: number | null = null;
  const inn = need.map(() => 0),
    out = x.out.map(() => 0),
    bins = O + E + (x.before < R.CAP ? 1 : 0);
  const score = () => {
    let cost = 0;
    for (let b = 0; b < bins; b++) {
      let load = 0,
        n = 0;
      inn.forEach((k, i) => k === b && ((load += need[i].amt), n++));
      if (!n) continue;
      if (b < O) {
        let sum = 0,
          c = 0;
        out.forEach((k, i) => k === b + 1 && ((sum += x.out[i].amt), c++));
        if (!c || (c > 1 && !join)) return;
        if (load > (grow ? expandedLimit(R, sum, x.after) : sum) + 5e-4) return;
        if (aprons) cost = Math.max(cost, load > sum + 5e-4 ? 2 : c > 1 ? 1 : 0);
      } else if (b < O + E) {
        const e = x.exc[b - O];
        if (e.amt < R.MIN || (aprons && e.old && !grow)) return;
        if (e.injury && (n > 1 || inn.some((k, i) => k === b && !need[i].last))) return;
        if (load > e.amt + (grow ? R.BUF : 0) + 5e-4) return;
        if (aprons) cost = Math.max(cost, e.old || load > e.amt + 5e-4 ? 2 : 0);
      } else if (load > room + 5e-4) return;
    }
    if (best == null || cost < best) best = cost;
  };
  const sent = (i: number): void => {
    if (i === O) return score();
    for (let k = 0; k <= O; k++) {
      out[i] = k;
      sent(i + 1);
    }
  };
  const got = (i: number): void => {
    if (best === 0) return;
    if (i === need.length) return sent(0);
    for (let k = 0; k < bins; k++) {
      inn[i] = k;
      got(i + 1);
    }
  };
  got(0);
  return best;
}
const CASES = 1500;
let legal = 0,
  split = 0,
  slow = 0;
for (let n = 0; n < CASES; n++) {
  const R = n % 3 ? APRONS : CLASSIC,
    pay = () => +(1.4 + rnd() ** 2.2 * 48).toFixed(2),
    out = Array.from({ length: Math.floor(rnd() * 4) }, (_, i) => ({ id: i, amt: pay() })),
    inn = Array.from({ length: 1 + Math.floor(rnd() * 3) }, (_, i) => ({
      id: 100 + i,
      amt: out.length && rnd() < 0.7 ? +(out[Math.floor(rnd() * out.length)].amt * (0.7 + rnd() * 0.9)).toFixed(2) : pay(),
      min: rnd() < 0.08,
      last: rnd() < 0.5,
    })),
    exc = Array.from({ length: rnd() < 0.4 ? 1 + Math.floor(rnd() * 2) : 0 }, () => ({
      amt: +(1 + rnd() * 20).toFixed(2),
      old: rnd() < 0.4,
      injury: rnd() < 0.15,
    })),
    before = +(150 + rnd() * 80).toFixed(2),
    sum = (a: { amt: number }[]) => a.reduce((m, p) => m + p.amt, 0),
    after = +(before - sum(out) + sum(inn)).toFixed(2),
    x: MatchSide = { before, after, apron: +(after + (rnd() < 0.3 ? rnd() * 6 : 0)).toFixed(2), hard: null, out, inn, exc },
    want = brute(R, x),
    t0 = performance.now(),
    plan = planMatch(R, x),
    say = JSON.stringify({ kind: R.kind, x, want, plan });
  slow = Math.max(slow, performance.now() - t0);
  assert.equal(!!plan, want != null, 'legal or not: ' + say);
  if (!plan) continue;
  legal++;
  const cost = plan.cap === 'AP1' ? 2 : plan.cap === 'AP2' ? 1 : 0;
  assert.equal(cost, want, 'the loosest hard cap: ' + say);
  if (plan.parts.filter(p => p.how === 'match' && p.inn.length).length > 1) split++;
  const ins = plan.parts.flatMap(p => p.inn),
    outs = plan.parts.flatMap(p => p.out);
  assert.deepEqual(ins.slice().sort(), inn.map(p => p.id).sort(), 'everyone taken in is matched once: ' + say);
  assert(new Set(outs).size === outs.length, 'nobody sent is used twice: ' + say);
  for (const p of plan.parts) assert(p.inAmt <= p.limit + 0.006, 'inside its limit: ' + say);
}
assert(legal > CASES * 0.3 && split > 60, legal + ' legal, ' + split + ' split');

// ── Real trades: what the matcher finds is what the league recorded ─────────────────
const team = (o: Partial<MatchSide> & { out: number[]; inn: number[]; exc?: any[] }): MatchSide => {
  const out = o.out.map((amt, id) => ({ id, amt: amt / 1e6 })),
    inn = o.inn.map((amt, i) => ({ id: 100 + i, amt: amt / 1e6 })),
    before = o.before ?? 195,
    after = before - out.reduce((n, p) => n + p.amt, 0) + inn.reduce((n, p) => n + p.amt, 0);
  return { before, after, apron: after, hard: null, exc: [], ...o, out, inn } as MatchSide;
};
const left = (x: MatchSide) =>
  planMatch(APRONS, x)!
    .parts.filter(p => p.left && p.how === 'match')
    .map(p => p.left)
    .sort((a, b) => b - a);
const real: [string, MatchSide, number[], 'AP1' | 'AP2' | null][] = [
  // Phoenix and New Orleans, December 3: Jalen Green for Dejounte Murray.
  ['PHX', team({ out: [36251166], inn: [32785071], before: 214 }), [3.47], null],
  ['NOP', team({ out: [32785071], inn: [36251166] }), [], 'AP1'],
  // Sacramento and Oklahoma City, November 8: Nique Clifford into the Aaron Wiggins exception.
  ['SAC', team({ out: [3263400], inn: [] }), [3.26], null],
  ['OKC', team({ out: [], inn: [3263400], exc: [{ amt: 11.32 }, { amt: 9.22 }, { amt: 17.72 }], before: 214.3 }), [], null],
  // Charlotte, September 27: Rob Dillingham into an exception, Buddy Hield out for a new one.
  ['CHA', team({ out: [9658536], inn: [6889320], exc: [{ amt: 7 }] }), [9.66], null],
  // Atlanta, September 22: Dorian Finney-Smith for Buddy Hield; Ryan Nembhard on his own.
  ['ATL', team({ out: [9658536, 2150917], inn: [14196974] }), [2.15], 'AP1'],
  // The Clippers, September 14: Kawhi Leonard for Brandon Ingram and Gradey Dick.
  ['LAC', team({ out: [50300000], inn: [40000000, 7131510] }), [3.17], null],
  // Minnesota, August 29: Josh Green for John Konchar and Cody Williams.
  ['MIN', team({ out: [14679012], inn: [6165000, 6015600] }), [2.5], null],
  // Cleveland, August 20: Strus and Schröder out, Watson and Whitmore in (Whitmore into the Hunter exception). It took the
  // 1st-apron hard cap to keep an exception for Strus; capped there already, that's what the matcher finds too.
  ['CLE', team({ out: [16660836, 14809200], inn: [19642857, 5458310], exc: [{ amt: 6.9, old: true }], hard: 'AP1' }), [16.66], null],
  // Not capped yet, the matcher takes the looser cap: the two together for both, at the 2nd apron.
  ['CLE, no cap yet', team({ out: [16660836, 14809200], inn: [19642857, 5458310], exc: [{ amt: 6.9, old: true }] }), [], 'AP2'],
];
for (const [who, x, exceptions, cap] of real) {
  const plan = planMatch(APRONS, x)!;
  assert(plan, who + ': legal');
  assert(left(x).length === exceptions.length && left(x).every((v, i) => near(v, exceptions[i])), who + ': exceptions ' + left(x));
  assert.equal(plan.cap, cap, who + ': hard cap');
}

// ── A league with real players: the Clippers' trade with Denver, December 16 ────────
Math.random = mulberry32(27);
const F = await loadRealRoster(),
  g: any = Game.create(27, [0], { real: F }),
  P = g.db.P,
  N = nums(g),
  s = g.state,
  at = (nba: string) => s.teams.findIndex((t: any) => t.abbr === SEAT[nba]),
  who = (n: string) => (Object.values(P) as any[]).find(p => p.rl && p.name === n).id as number,
  office = (st: any, a: string, b: string, A: string[], B: string[]) => checkTrade(g, st, at(a), at(b), A.map(who), B.map(who), [], []);
assert.equal(s.capRules, 'aprons', 'real players start with the NBA’s rules');
const gordon = P[who('Aaron Gordon')];
assert(
  near(g.capHit(gordon), 31.98) && near(g.salAt(gordon, 2028), 34.54) && near(g.salAt(gordon, 2029), 37.09),
  'Gordon’s pay, without bonuses',
);
assert(near(apronSalary(g, s, at('DEN')) - teamSalary(g, s, at('DEN')), 1.68 + 3.94), 'Denver’s unlikely bonuses count against the aprons');
const LAC = ['Kris Dunn', 'Rui Hachimura', 'Derrick Jones Jr.'],
  DEN = ['Aaron Gordon', 'Zeke Nnaji'],
  deal = office(s, 'LAC', 'DEN', LAC, DEN);
assert(deal.ok, deal.errs.join(' '));
const [clippers, denver] = deal.plans;
assert.deepEqual(
  clippers
    .plan!.parts.map(p => [p.out.map(id => P[id].last).sort(), p.inn.map(id => P[id].last)])
    .sort((a, b) => a[0].length - b[0].length),
  [
    [['Dunn'], ['Nnaji']],
    [['Hachimura', 'Jones Jr.'], ['Gordon']],
  ],
  'two matches: Dunn for Nnaji, Hachimura and Jones for Gordon',
);
assert(
  matchLines(g, clippers).some(l => l.startsWith('Dunn (5.68M) → Nnaji (7.47M)')),
  matchLines(g, clippers).join(' | '),
);
const asOne = clippers.out.reduce((n, p) => n + p.amt, 0),
  back = clippers.inn.reduce((n, p) => n + p.amt, 0);
assert(back > expandedLimit({ ...APRONS, ADD: N.TRADE_ADD, BUF: N.TRADE_BUF }, asOne, clippers.after), 'as one match it wouldn’t be legal');
assert(
  denver.plan!.parts.length === 2 && denver.plan!.parts.every(p => p.left > 1),
  'Denver sends each on his own and keeps two exceptions',
);

// The cap sheets afterwards.
const st: any = { ...s, cap: { ...s.cap } },
  cap = st.cap,
  had = capState(s, at('DEN')).tpe.length;
const notes = tradeCap(g, st, cap, at('LAC'), at('DEN'), LAC.map(who), DEN.map(who));
assert(
  cap[at('DEN')].tpe.length === had + 2 && near(cap[at('DEN')].tpe[had].amt + cap[at('DEN')].tpe[had + 1].amt, 31.98 + 7.47 - 25 - 5.68),
  notes.join(' '),
);
assert(
  near(gordon.amt, 31.98 * 1.03) && gordon.kicker === 0 && near(g.salAt(gordon, 2028), 34.54 + 0.96, 0.02),
  'his 3% trade kicker is paid',
);

// An exception next to other players: Oklahoma City takes Clifford into the Wiggins exception while swapping two others.
{
  const ok = at('OKC'),
    kid = who('Nique Clifford'),
    pay = (id: number) => g.capHit(P[id]),
    free = (id: number) => P[id].ctype !== 'twoWay' && !P[id].kicker && !P[id].ntc && pay(id) > 4,
    // One for two: the other player alone matches what they send, but not with Clifford on top.
    [mine, his] = s.rosters[ok]
      .filter(free)
      .flatMap((x: number) =>
        (Object.values(s.rosters).flat() as number[])
          .filter(y => !s.rosters[ok].includes(y) && free(y) && pay(y) <= pay(x) && pay(y) + pay(kid) > pay(x) + 1)
          .map(y => [x, y]),
      )[0],
    sac = g.tidOf(s.rosters, his),
    st2: any = { ...s, rosters: { ...s.rosters, [at('SAC')]: s.rosters[at('SAC')].filter((id: number) => id !== kid) } };
  st2.rosters[sac] = [...st2.rosters[sac].filter((id: number) => id !== kid), kid]; // (Clifford and the other player on one team)
  const r = checkTrade(g, st2, sac, ok, [kid, his], [mine], [], []),
    parts = r.plans[1].plan?.parts || [];
  assert(r.plans[1].plan, 'legal for Oklahoma City: ' + r.errs.join(' '));
  assert(
    parts.filter(p => p.how === 'exception').length >= 1,
    'an exception inside a trade of several players: ' + matchLines(g, r.plans[1]).join(' | '),
  );
  const c2 = { ...s.cap },
    total = (c: any) => (c[ok].tpe || []).reduce((n: number, x: any) => n + x.amt, 0),
    used = parts.filter(p => p.how === 'exception').reduce((n, p) => n + p.inAmt, 0),
    made = parts.filter(p => p.how === 'match').reduce((n, p) => n + p.left, 0);
  tradeCap(g, st2, c2, sac, ok, [kid, his], [mine]);
  assert(near(used, pay(kid)) && near(total(c2), total(s.cap) - used + made, 0.02), 'the exception shrinks by what it took in');
}
// Hard caps: taking back more than it sends caps a team at the 1st apron; combining two caps it at the 2nd; above the
// 2nd it can't combine at all.
{
  const por = at('POR'),
    free = { ...s, cap: setCap(s, por, { hardCap: null, tpe: [] }) },
    ids = s.rosters[por]
      .filter((id: number) => P[id].ctype !== 'twoWay' && !P[id].ntc)
      .sort((a: number, b: number) => g.capHit(P[a]) - g.capHit(P[b])),
    pair = [ids[ids.length - 3], ids[ids.length - 4]],
    both = pair.reduce((n, id) => n + g.capHit(P[id]), 0),
    other = (lo: number, hi: number) =>
      (Object.values(s.rosters).flat() as number[]).find(
        id => !s.rosters[por].includes(id) && !P[id].ntc && !P[id].kicker && g.capHit(P[id]) > lo && g.capHit(P[id]) < hi,
      )!,
    trade = (state: any, mine: number[], his: number) => checkTrade(g, state, por, g.tidOf(s.rosters, his), mine, [his], [], []).plans[0],
    joined = other(Math.max(...pair.map(id => g.capHit(P[id]))) + 10, both),
    a = trade(free, pair, joined);
  assert.equal(a.plan?.cap, 'AP2', 'combining salaries: ' + matchLines(g, a).join(' | '));
  const one = pair[0],
    more = other(g.capHit(P[one]) + 0.5, g.capHit(P[one]) + 7);
  assert.equal(trade(free, [one], more).plan?.cap, 'AP1', 'taking back more');
  const rich = { ...free, teams: s.teams.map((t: any) => (t.tid === por ? { ...t, capAdj: N.AP2 - teamSalary(g, s, por) + both } : t)) },
    r = checkTrade(g, rich, por, g.tidOf(s.rosters, joined), pair, [joined], [], []);
  assert(!r.ok && r.errs.some(e => /aggregate/.test(e)), 'above the 2nd apron: ' + r.errs.join(' '));
}

// ── A league with real players started before their contracts were checked again (December 24): opened today, it gets them,
// and the NBA's current rules with them. The user's trade for Gordon was illegal there under the old ones. ────────
{
  const h: any = Game.create(28, [at('LAC')], { real: F }),
    Q = h.db.P,
    id = (n: string) => (Object.values(Q) as any[]).find(p => p.rl && p.name === n).id as number,
    keys = [
      'amt',
      'raiseBase',
      'raise',
      'exp',
      'pay',
      'opt',
      'ext',
      'inc',
      'kicker',
      'ntc',
      'ctype',
      'capOverride',
      'rookieScale',
      'draftTid',
    ],
    sheet = (n: string) => JSON.stringify(keys.map(k => Q[id(n)][k])),
    names = (Object.values(h.state.rosters).flat() as number[]).filter(x => Q[x].rl).map(x => Q[x].name),
    today = new Map(names.map(n => [n, sheet(n)])),
    ask = (explain = true) => checkTrade(h, h.state, at('LAC'), at('DEN'), LAC.map(id), DEN.map(id), [], [], explain);
  // As it was then: no bonuses of their own, no trade kickers, Gordon with his unlikely bonus in his salary, Curry's
  // extension part of his contract.
  for (const n of names) {
    const p = Q[id(n)];
    if (p.ctype === 'twoWay') continue;
    delete p.kicker;
    delete p.inc;
    delete p.ntc;
  }
  Object.assign(Q[id('Aaron Gordon')], { amt: 33.66, raiseBase: 33.66 });
  Object.assign(Q[id('Stephen Curry')], { exp: 2029, ext: undefined });
  Object.assign(Q[id('Kris Dunn')], { amt: 5.5, raiseBase: 5.5 }); // on your team: the mail names him
  h.state.capRules = 'classic';
  // Two contracts of this league's own: an extension he signed here, and a deal the league cut short.
  const mine = { amt: 20, yrs: 3, raise: 0.08, start: 2028, ovr: 60 },
    kept = Q[id('Rui Hachimura')],
    cut = Q[id('Gary Trent Jr.')];
  kept.ext = mine;
  kept.tx = [...(kept.tx || []), { season: 2027, date: '', k: 'extend', text: '' }];
  Object.assign(cut, { exp: 2027, opt: undefined, ext: undefined, pay: undefined, barred: { tid: at('MIL'), ruled: true } });
  const was = ask();
  assert(
    !was.ok && /The closest split misses by 2\.\d\dM: Hachimura \+ Jones Jr\. \(24\.48M\) can bring back at most 31\./.test(was.errs[0]),
    was.errs[0],
  );
  assert(/over the cap it may take back at most/.test(ask(false).errs[0]), 'the short answer for the computer teams');
  const mails = (h.state.mail || []).length;
  assert(syncContracts(h, F) && !syncContracts(h, F), 'corrected once');
  const off = names.filter(n => sheet(n) !== today.get(n)).sort();
  assert.deepEqual(off, ['Gary Trent Jr.', 'Rui Hachimura'], 'everyone else has today’s contract');
  assert(kept.ext === mine && cut.exp === 2027 && !cut.opt && !cut.pay, 'what this league decided stays');
  assert.equal(h.state.capRules, 'aprons');
  const mail = h.state.mail[0]; // the newest one: in the mailbox at once, not only when the league is opened again
  assert(
    h.state.mail.length === mails + 1 &&
      !h.state.notices?.length &&
      /On your team: Kris Dunn \$5\.7M \(was \$5\.5M\)\./.test(mail.lines.join(' ')),
    mail.lines.join(' '),
  );
  const ok = ask();
  assert(ok.ok, 'the trade for Gordon: ' + ok.errs.join(' '));
  // Next season only the pay is corrected, the rules stay the user's.
  const w: any = Game.create(29, [0], { real: F }),
    g29 = (Object.values(w.db.P) as any[]).find(p => p.rl && p.name === 'Aaron Gordon');
  Object.assign(g29, { amt: 36.35, raiseBase: 33.66, kicker: undefined, inc: [] });
  w.state = { ...w.state, season: 2028, capRules: 'classic' };
  assert(
    syncContracts(w, F) && near(g29.amt, 34.54) && near(w.salAt(g29, 2029), 37.09) && w.state.capRules === 'classic',
    'a later season',
  );
}
// How close an illegal trade comes: raise that one limit by what's missing and it's legal, a cent less and it isn't.
{
  let n = 0;
  for (let i = 0; i < 400 && n < 60; i++) {
    const pay = () => 2 + rnd() * 30,
      x: MatchSide = {
        before: 185,
        after: 185,
        apron: 185,
        hard: null,
        out: Array.from({ length: 1 + Math.floor(rnd() * 3) }, (_, k) => ({ id: k, amt: +pay().toFixed(2) })),
        inn: Array.from({ length: 1 + Math.floor(rnd() * 3) }, (_, k) => ({ id: 10 + k, amt: +(pay() * 1.4).toFixed(2) })),
        exc: [],
      };
    if (planMatch(APRONS, x)) continue;
    const c = closestMatch(APRONS, x)!;
    n++;
    assert(
      c.over > 0 && planMatch(APRONS, x, c.over + 0.011) && !planMatch(APRONS, x, c.over - 0.011) && near(c.part.inAmt - c.limit, c.over),
      JSON.stringify({ x, c }),
    );
  }
  assert(n >= 60, 'enough illegal trades');
}

// Fast enough to be asked thousands of times a day by the AI teams.
{
  const big: MatchSide = team({
      out: [9e6, 7.1e6, 5.2e6, 4.4e6, 12.3e6, 3.9e6, 2.8e6],
      inn: [8.8e6, 7.7e6, 6.1e6, 5.5e6, 9.9e6, 4.1e6],
      exc: [{ amt: 5 }, { amt: 9, old: true }, { amt: 3 }],
    }),
    t0 = performance.now();
  planMatch(APRONS, big);
  const ms = performance.now() - t0;
  assert(ms < 400, 'thirteen players in ' + ms.toFixed(0) + ' ms');
}
console.log(
  'Trade matching passed: ' +
    CASES +
    ' random trades (' +
    legal +
    ' legal, ' +
    split +
    ' in several matches; slowest ' +
    slow.toFixed(1) +
    ' ms), ' +
    real.length +
    ' real team sides, the Clippers’ trade with Denver (also in an older league), exceptions and hard caps.',
);
