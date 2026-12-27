// Overseas (2026-12-26, overseas.ts): free agents and undrafted players can leave to play overseas. The game only says that they're
// overseas (no clubs, leagues, stats or prices), nobody can sign them there, and the good ones come back as free agents in a later
// summer. One summer, and a save from before. Run: npx tsx scripts/overseas.mts
import assert from 'node:assert/strict';
import { clubs } from '../src/data/world';
import { userSign } from '../src/engine/cbaFlow';
import { Game } from '../src/engine/Game';
import { cantMove, nowLabel, whereIs } from '../src/engine/godMove';
import { backFromOverseas, isOverseas, MAY_RETURN, OVERSEAS_MAX } from '../src/engine/overseas';
import { mulberry32 } from '../src/engine/rng';
import { clr, newLeague, offseason } from './lib/headless.mts';

const g = newLeague(41),
  P = g.db.P,
  S = (): any => g.state,
  onTeam = (id: number) => (Object.values(S().rosters).flat() as number[]).includes(id),
  WENT = 'Went overseas',
  BACK = 'Back from overseas: a free agent';
assert(S().overseas.length >= 20, 'a new league has players overseas');
assert(
  S().overseas.every((id: number) => P[id].abroad === 2026 && isOverseas(P[id]) && !P[id].retired),
  'only the last season before he left is on record',
);

// Nobody can be signed there, not even with Force Sign.
{
  const id = S().overseas[0];
  for (const god of [false, true]) {
    g.setState({ god, dialog: { type: 'sign', pid: id, method: 'min', years: 1, amt: 3, inc: [] } });
    userSign(g, god);
    assert.match(S().dialog.err, /playing overseas/);
    assert(!onTeam(id) && S().overseas.includes(id));
  }
  assert.equal(whereIs(g, S(), id).label, 'overseas');
  assert.deepEqual(nowLabel(g, S(), P[id]), { label: 'Overseas', tid: -1 });
  assert.equal(cantMove(g, S(), id, 0), '', 'God Mode can still move him to a team');
  g.setState({ god: false, dialog: null });
}

// A summer. Last year one draftee refused to sign with the team that took him; this year the first pick does, and so do twenty of
// the last ones, so there are more overseas than the league follows, and those twenty are the worst of all. Five free agents nobody
// wants are on your shortlist (some of them wait here for another year).
const refusedBefore = S().overseas[3],
  board = g.db.cls[2027].slice().sort((a: number, b: number) => g.db.rank[a] - g.db.rank[b]),
  [refuses, ...refuseToo] = [board[0], ...board.slice(30, 50)],
  listed = S()
    .fa.slice()
    .sort((a: number, b: number) => P[a].ovr - P[b].ovr)
    .filter((id: number) => P[id].ovr >= 33 && P[id].age <= 28 && !(P[id].stats || []).length)
    .slice(0, 5);
Object.assign(P[refusedBefore], { boycott: true, age: 22, ovr: 40 });
[refuses, ...refuseToo].forEach(id => (P[id].boycott = true));
{
  const start = g.startPreseason;
  g.startPreseason = () => {
    refuseToo.forEach((id: number) => Object.keys(P[id].r).forEach(k => (P[id].r[k] = 15)));
    start.call(g);
  };
}
g.setState((s: any) => ({
  day: 170,
  lists: [{ id: 'mine', name: 'Mine', ids: listed }],
  // (your team wins 62, so it doesn't draft the first pick itself: he would sign)
  teams: s.teams.map((t: any, i: number) =>
    i === s.me ? { ...t, w: 62, l: 20 } : { ...t, w: 20 + ((i * 7) % 43), l: 62 - ((i * 7) % 43) },
  ),
}));
clr(g);
offseason(g);
assert.equal(S().phase, 'regular');
const texts = (id: number) => (P[id].tx || []).filter((e: any) => e.k === 'abroad').map((e: any) => e.text);
assert(
  !P[refusedBefore].abroad && !P[refusedBefore].boycott && texts(refusedBefore).at(-1) === BACK,
  'a draftee who refused is a free agent the next summer, however good he is',
);
assert(S().overseas.includes(refuses) && P[refuses].abroad === 2027 && P[refuses].dr, 'and spends the season before that overseas');
assert.deepEqual(texts(refuses), [WENT]);
{
  // (one your own team drafts signs)
  const all = refuseToo.filter((id: number) => P[id].dr && P[id].draftTid !== S().me),
    lost = all.filter((id: number) => !S().overseas.includes(id));
  assert(all.length >= 10 && !lost.length, lost.length + ' of ' + all.length + ' who refused are gone for good');
}
// (counted on the draft class: those who refused take most of the places on the list, and who leaves for good without having played
// here keeps no record of where he went undrafted)
const undrafted = g.db.cls[2027].filter((id: number) => !P[id].dr && isOverseas(P[id]));
assert(undrafted.length >= 5, 'undrafted players go overseas (' + undrafted.length + ')');
const forGood = (Object.values(P) as any[]).filter(p => p.retired?.why === 'Overseas');
assert(forGood.length > 20, 'so do free agents nobody signed (' + forGood.length + ' for good)');
assert(
  forGood.every(p => !p.abroad && isOverseas(p)),
  'nobody follows them any more',
);
assert(S().overseas.length <= OVERSEAS_MAX, 'at most ' + OVERSEAS_MAX + ' are followed (' + S().overseas.length + ')');
for (const id of S().overseas) {
  assert(typeof P[id].abroad === 'number' && !P[id].retired && !onTeam(id) && !S().fa.includes(id), P[id].name + ' is overseas');
  assert(
    texts(id).every((t: string) => t === WENT || t === BACK),
    texts(id).join(),
  );
}
const left = listed.filter((id: number) => isOverseas(P[id]));
assert(left.length > 0, 'none of the shortlisted free agents went');
{
  const who = (left.length === 1 ? P[left[0]].name : left.length + ' players on your shortlists') + ' went overseas',
    n = S().mail.find((m: any) => m.title === who);
  assert(n && left.every((id: number) => S().overseas.includes(id)), 'players on your shortlist are followed there, and you get a mail');
  assert(left.length === 1 || left.every((id: number) => n.lines.join(' ').includes(P[id].name)), 'it names them');
  assert.equal(n.lines.at(-1), MAY_RETURN);
}
const lines = S().lgLog.filter((e: any) => /overseas/i.test(e.teams + e.text));
assert(
  lines.length &&
    lines.every(
      (e: any) => (e.teams === 'Overseas' && / went overseas$/.test(e.text)) || / is back from overseas: a free agent$/.test(e.text),
    ),
  'the league’s log says no more than that',
);

// Who comes back: after a season away at least, 32 or younger and good enough, four a summer at most (and everyone who refused).
{
  const [a, b, c, d, e, f, h, i, j] = S().overseas.slice(-9);
  [a, b, c, d, e].forEach(id => Object.assign(P[id], { abroad: 2027, age: 26, ovr: 60 }));
  Object.assign(P[f], { abroad: 2028, age: 26, ovr: 62 }); // left this summer
  Object.assign(P[h], { abroad: 2027, age: 33, ovr: 62 });
  Object.assign(P[i], { abroad: 2027, age: 26, ovr: 48 });
  Object.assign(P[j], { abroad: 2027, age: 30, ovr: 41, boycott: true });
  Math.random = () => 0;
  const back = backFromOverseas(g, S(), [a, b, c, d, e, f, h, i, j]);
  assert.deepEqual([...back].sort(), [a, b, c, d, j].sort());
  assert(back.every(id => !P[id].abroad && !P[id].boycott && texts(id).at(-1) === BACK));
  assert(isOverseas(P[e]) && isOverseas(P[f]));
  Math.random = mulberry32(5);
}

// A save from before: clubs, leagues, stats, prices and buyouts go, and everything on record says "overseas".
{
  const h: any = Game.create(42, [0, 5]),
    Q = h.db.P,
    CL: any = clubs(),
    [club, lg] = CL.ES[0],
    pool = h.state.overseas,
    at = club + ' (' + lg + ')',
    [left, stayed, retired, home, brief] = h.state.fa;
  pool.forEach((id: number) => {
    Q[id].abroad = { club, lg, country: 'ES', pts: 12, reb: 5, ast: 2, clause: 'Buyout', fee: 2.5, floor: 1.8 };
    Q[id].tx = [{ season: 2027, k: 'abroad', text: 'Signed with ' + at }];
  });
  Object.assign(Q[pool[0]], { redeem: true, overseasArc: { left: 2027, from: 'BOS', ovr: 50, club, lg } });
  Q[pool[0]].tx = [{ season: 2027, k: 'abroad', tid: 0, text: 'Released to play overseas for ' + at }];
  const gone = (id: number, why: string, text: string) => {
    Q[id].retired = { season: 2026, age: 27, tid: -1, why };
    Q[id].stats = [{ season: 2026, tid: 0, gp: 60, gs: 20, min: 1200, pts: 500 }];
    Q[id].tx = [{ season: 2026, k: 'retire', text }];
  };
  gone(left, 'Left the league (signed abroad)', 'Left the league (signed abroad) at 27');
  gone(stayed, 'Stayed abroad', 'Signed with ' + at);
  Q[stayed].tx[0].k = 'abroad';
  gone(retired, 'Retired abroad', 'Signed with ' + at);
  Q[retired].tx[0].k = 'abroad';
  Object.assign(Q[home], { adjust: 9, overseasArc: { back: 2026, club, lg, line: '12 pts' } });
  Q[home].tx = [{ season: 2026, k: 'abroad', text: 'Left ' + club + ' for NBA free agency' }];
  h.state.fa = h.state.fa.filter((id: number) => ![left, stayed, retired].includes(id));
  const n = (id: number) => Q[id].name;
  h.state.lgLog = [
    { day: 1, type: 'Signing', teams: 'Abroad', pids: [pool[1]], text: n(pool[1]) + ' signed with ' + at },
    { day: 1, type: 'Signing', teams: 'FA', pids: [home], text: n(home) + ' left ' + at + ' to become an NBA free agent' },
    { day: 1, type: 'Trade', teams: 'BOS · NYK', pids: [], text: 'A trade' },
  ];
  const myLog = [
    { day: 1, text: 'Released ' + n(pool[0]) + ' to play for ' + at },
    { day: 1, text: 'Agreed a $2.10M buyout with ' + club + ' for ' + n(brief) },
    { day: 1, text: 'Won a game' },
  ];
  h.state.log = myLog;
  h.state.mail = [
    {
      id: 1,
      tone: 'info',
      title: n(pool[1]) + ' signed abroad',
      lines: [
        n(pool[1]) + ' (PG, 25, 50 overall): ' + club + ', ' + lg + '. His club would want a buyout.',
        'You can still bring them over from the Overseas screen.',
      ],
      pids: [pool[1]],
    },
  ];
  const scout = (c: any) => (c.scouts[0].brief = { pool: 'overseas', pos: 'any', age: 'any', focus: 'best' });
  scout(h.state);
  scout(h.state.clubs[5]);
  Object.assign(h.state, {
    buyoutCash: 2.1,
    screen: 'overseas',
    pageStack: [{ sc: 'fa' }, { sc: 'overseas' }],
  });
  Object.assign(h.state.clubs[5], { buyoutCash: 1, log: myLog });
  h.db.osV = 1;
  const before = JSON.stringify(h.toSave());
  assert(before.includes(at));
  const o: any = Game.load(JSON.parse(before)),
    O = o.db.P,
    s = o.state,
    after = JSON.stringify([s, pool.concat(left, stayed, retired, home, brief).map((id: number) => ({ ...O[id], from: 0 }))]);
  [club, 'buyoutCash', 'overseasArc', 'redeem', '"adjust"', 'abroad"', 'signed abroad', 'Overseas screen'].forEach(x =>
    assert(
      !after
        .replace(/"k":"abroad"/g, '')
        .replace(/"abroad":2026/g, '')
        .includes(x),
      x + ' is gone',
    ),
  );
  assert(pool.every((id: number) => O[id].abroad === 2026 && isOverseas(O[id]) && s.overseas.includes(id)));
  assert.deepEqual(
    [left, stayed, retired].map(id => O[id].retired.why),
    ['Overseas', 'Overseas', 'Retired'],
  );
  assert.deepEqual(
    [pool[0], pool[1], left, stayed, home].map(id => O[id].tx[0].text),
    ['Released to play overseas', WENT, WENT, WENT, BACK],
  );
  assert.deepEqual(
    s.lgLog.map((e: any) => [e.type, e.teams, e.text]),
    [
      ['Release', 'Overseas', n(pool[1]) + ' went overseas'],
      ['Signing', 'FA', n(home) + ' is back from overseas: a free agent'],
      ['Trade', 'BOS · NYK', 'A trade'],
    ],
  );
  for (const c of [s, s.clubs[5]]) {
    assert.deepEqual(
      c.log.map((e: any) => e.text),
      ['Released ' + n(pool[0]) + ' to play overseas', 'Agreed a $2.10M buyout for ' + n(brief), 'Won a game'],
    );
    assert.equal(c.scouts[0].brief.pool, 'fa', 'a scout told to look overseas looks at free agents');
  }
  assert.deepEqual([s.mail[0].title, s.mail[0].lines], [n(pool[1]) + ' went overseas', [n(pool[1]) + ' (PG, 25, 50 overall)', MAY_RETURN]]);
  assert.deepEqual([s.screen, s.pageStack, o.db.osV], ['dash', [{ sc: 'fa' }], 2], 'the page is gone');
}
console.log('overseas: ok');
