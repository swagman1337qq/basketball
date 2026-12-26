// The real 2027 draft class of a real-player league (engine/realDraft.ts, data/nba-draft-2027.json): who is in it, what is
// shown about each prospect, the class's talent next to a made-up one, and a draft, the summer after it, a save and a class
// file. Run: npx tsx scripts/realDraft.mts
import assert from 'node:assert/strict';
import { isValidElement } from 'react';
import { Game } from '../src/engine/Game';
import { classStats, compLevel, hasAmateur } from '../src/engine/amateurStats';
import { analystView } from '../src/engine/analytics';
import { yosOf } from '../src/engine/cba';
import { exportDraftClass, loadDraftClass, parseDraftClass } from '../src/engine/historical';
import { collegeHeadshot, OfficialPortrait } from '../src/engine/PlainPortrait';
import { SEASON_FIELDS } from '../src/engine/realDraft';
import { BALANCED, loadRealRoster, REAL_RATINGS } from '../src/engine/realRoster';
import { woReport } from '../src/engine/workouts';
import { hometownOf } from '../src/data/hometown';
import { clr, newLeague, offseason } from './lib/headless.mts';

const R = await loadRealRoster(),
  F = R.prospects!,
  full = (h: { first: string; last: string }) => h.first + ' ' + h.last;

// ── The file ──
{
  const pros = new Set(R.players.map(full));
  assert.equal(F.length, 105);
  assert.equal(new Set(F.map(full)).size, F.length, 'nobody twice');
  assert.equal(new Set(F.map(h => h.espn).filter(Boolean)).size, F.filter(h => h.espn).length, 'nobody shares a picture');
  for (const h of F) {
    const who = full(h);
    assert(!pros.has(who), who + ' already plays in the league');
    assert(h.age >= 18 && h.age <= 24, who + ': an adult');
    assert(h.r.length === REAL_RATINGS.length && h.r.every(v => Number.isInteger(v) && v >= 4 && v <= 99), who + ': ratings');
    assert(h.wt > 140 && h.hgt[0] * 12 + h.hgt[1] >= 68 && Math.abs(h.wing - (h.hgt[0] * 12 + h.hgt[1])) <= 9, who + ': body');
    assert(h.from[1] !== 'NCAA' || compLevel({ team: h.from[0], lg: 'NCAA' }).label !== 'NCAA', who + ': a school the game knows');
    for (const a of h.past || []) {
      assert(a.length === SEASON_FIELDS.length && (a[0] as number) <= 2026 && (a[2] as number) > 0, who + ': a season on record');
      assert(compLevel({ team: a[1], lg: 'NCAA' }).label !== 'NCAA', who + ': ' + a[1]);
    }
    if (h.espn != null) assert(Number.isSafeInteger(h.espn) && h.espn > 0);
    const n = h.now;
    assert(!!n === (h.from[1] === 'NCAA'), who + ': a season under way');
    if (n) assert(n.length === SEASON_FIELDS.length - 1 && n[0] > 0 && n[0] <= n[1] && n[2] <= n[0] && n[3] <= 45 && n.at(-1)! < 40, who);
  }
}

// ── The class of a new league ──
const g = newLeague(11, R),
  P = g.db.P,
  cls = (x: any = g, y = 2027): any[] => x.db.cls[y].map((id: number) => x.db.P[id]);
const byName = new Map(cls().map(p => [p.name, p]));
assert(byName.size === 105 && cls().every(p => p.rl && p.cls === 2027), 'all of it real');
assert(cls(g, 2028).length === 100 && ![...cls(g, 2028), ...cls(g, 2029)].some(p => p.rl || byName.has(p.name)), 'the next ones made up');
const lines = classStats(g, 2027, g.db.cls[2027]);
for (const h of F) {
  const p = byName.get(full(h)),
    who = full(h);
  assert(
    p.pos === h.pos && p.posLock && p.dAge === h.age && p.age === h.age && p.wt === h.wt && p.wing === h.wing,
    who + ': as the file has him',
  );
  assert(p.from.team === h.from[0] && p.from.lg === h.from[1], who + ': plays for ' + h.from[0] + ', an 18-year-old too');
  assert(!p.family && !p.native && !p.heritage && !p.race && p.dr == null, who + ': nothing made up');
  assert(p.pers.mot === BALANCED && p.pers.work === 50 && !p.pers.volatile && !p.pers.prone, who + ': a neutral personality');
  assert(p.tpot >= p.ovr && p.ovr >= 18 && Object.values(p.r).every((v: any) => v >= 4 && v <= 99), who + ': ratings');
  // His earlier seasons as they were, then the one under way: his averages so far (abroad, the game's own). None added.
  const L = lines[p.id];
  assert.deepEqual(
    L.map(l => [l.season, l.team]),
    [...(h.past || []).map(a => [a[0], a[1]]), [2027, h.from[0]]],
    who + ': his seasons',
  );
  h.past?.forEach((a, i) => assert(Math.abs(L[i].disp.pts / L[i].gp - (a[18] as number)) < 0.01 && L[i].gp === a[2], who + ': on record'));
  const now = L.at(-1)!;
  assert(now.gp > 0 && now.gp <= (h.now ? 33 : 34), who + ' plays this season'); // (the game's own club seasons: 22 to 34 games)
  if (h.now) {
    const d = now.disp,
      avg = [d.min, d.fgm, d.fga, d.tpm, d.tpa, d.ftm, d.fta, d.orb, d.drb, d.ast, d.stl, d.blk, d.tov, d.pf, d.pts].map(v => v / now.gp);
    assert(
      avg.every((v, i) => Math.abs(v - h.now![i + 3]) < 0.01),
      who + ': as he has played so far',
    );
    assert(d.gs <= now.gp && now.mpg === h.now[3], who);
  }
  const rep = woReport(p);
  assert(!rep.flagged && rep.medical === 'Clean.', who + ': no made-up injury');
  // His picture: his number at ESPN, or a plain figure.
  const el: any = g.faceEl(p.id, 0);
  assert(isValidElement(el) && (el.type === OfficialPortrait) === !!h.espn, who + ': picture');
}
// The analytics department reads this class as well as a made-up one (from the real numbers it was 8 points too high).
{
  const sharp: any = { id: 1, skill: 99, bias: {} },
    v = cls().map(p => ({ now: analystView(g, sharp, p)!.now, ovr: p.ovr })),
    m = (f: (x: any) => number) => v.reduce((a, x) => a + f(x), 0) / v.length,
    [a, b] = [m(x => x.now), m(x => x.ovr)],
    r = m(x => (x.now - a) * (x.ovr - b)) / Math.sqrt(m(x => (x.now - a) ** 2) * m(x => (x.ovr - b) ** 2));
  assert(a - b < 6.5 && r > 0.8, 'analytics: ' + (a - b).toFixed(1) + ' too high, r ' + r.toFixed(2));
}
const smith = byName.get('Jordan Smith Jr.');
assert.equal(hometownOf(smith, g.db.C), 'Washington, D.C., United States');
for (const bad of ['1', '12/../x', -3, 0, 1.5, NaN, null, undefined, {}])
  assert.equal(collegeHeadshot(bad), undefined, 'only a whole number');
assert.match(collegeHeadshot(5142729)!, /^https:\/\/a\.espncdn\.com\/[^"<>\s]*\/5142729\.png&w=260&h=189$/);

// ── As much talent as a made-up class, and another board in every league ──
{
  const boards = new Set<string>(),
    n = { a: 0, b: 0, c: 0, mean: 0 },
    K = 4;
  let top = 0;
  for (let k = 0; k < K; k++) {
    const x = cls(newLeague(500 + k, R));
    boards.add(
      x
        .slice(0, 14)
        .map(p => p.name)
        .join(),
    );
    n.a += x.filter(p => p.tpot >= 56).length / K;
    n.b += x.filter(p => p.tpot >= 63).length / K;
    n.c += x.filter(p => p.tpot >= 70).length / K;
    n.mean += x.reduce((s, p) => s + p.tpot, 0) / x.length / K;
    top += x.findIndex(p => p.name === F[0].first + ' ' + F[0].last) < 5 ? 1 : 0;
  }
  // 30 leagues each (2026-12-25): made up 45.6, 21.7 and 5.4 of 105, mean 55.2; real 46.9, 21.2 and 4.7, mean 55.1.
  assert(n.a > 37 && n.a < 56 && n.b > 14 && n.b < 28 && n.c > 1.5 && n.c < 9 && Math.abs(n.mean - 55.1) < 1.6, JSON.stringify(n));
  assert.equal(boards.size, K, 'no two boards alike');
  assert(top >= K - 1, 'the best prospect goes near the top');
  console.log('true potential 56+ / 63+ / 70+:', n.a.toFixed(1), n.b.toFixed(1), n.c.toFixed(1), '· mean', n.mean.toFixed(1));
}

// ── A class file: his seasons go along, the one under way too ──
{
  const file = exportDraftClass(g, 2027),
    fresh = file.players.find(h => full(h) === 'Quentin Coleman')!;
  assert(fresh.real!.length === 1 && fresh.real![0].y === 0 && fresh.real![0].pts! > 0);
  assert.equal(file.players.find(h => full(h) === 'Stefan Joksimovic')!.real, null, 'no seasons on record: the game makes them');
  const back = parseDraftClass(JSON.stringify(file));
  assert.notEqual(typeof back, 'string', String(back));
  const other: any = Game.create(3, [0]);
  loadDraftClass(other, back as any, 2028);
  const q = cls(other, 2028).find(p => p.name === 'Quentin Coleman');
  assert(q && !q.rl && q.real.length === 1, 'he can join another league, as a player of its own');
}

// ── The draft and the summer after it ──
{
  const before = new Map(cls().map(p => [p.id, lines[p.id].map(l => [l.season, l.team, l.gp, l.disp.pts])])),
    ids = [...g.db.cls[2027]];
  g.state.teams.forEach((t: any, i: number) => Object.assign(t, { w: 41 + (i % 7), l: 41 - (i % 7) })); // the games aren't played
  g.setState({ day: 200 });
  let night: number[] = [];
  const go = g.startPreFA.bind(g);
  g.startPreFA = () => {
    night = g.state.picks.map((x: any) => x.pid);
    return go();
  };
  offseason(g);
  clr(g);
  assert.equal(g.Y, 2028);
  assert(night.length === 60 && night.every(id => ids.includes(id)), 'every pick comes from the class');
  const picks = night.map(id => P[id]).filter(p => p.r); // (a few second-rounders make no team and leave the league)
  assert(picks.length >= 50, picks.length + ' picks still in the league');
  const first = picks.filter(p => p.dr.rd === 1);
  assert(first.filter(p => p.ctype === 'rookie' && p.rookieScale).length >= first.length - 2, 'first-rounders are on rookie deals');
  assert(
    picks.every(p => p.rl && p.draft === 2027 && yosOf(g, p) === 0 && !p.stats?.some((r: any) => r.season < 2028)),
    'rookies',
  );
  assert(
    ids.map(id => P[id]).some(p => p.undrafted === 2027 && (g.state.fa.includes(p.id) || p.abroad || !p.dr)),
    'the others go on',
  );
  // His college seasons stay what they were, whatever the summer did to his game.
  const after = classStats(g, 2027, ids);
  for (const p of picks) {
    assert(hasAmateur(g, p), p.name);
    assert.deepEqual(
      after[p.id].map(l => [l.season, l.team, l.gp, l.disp.pts]),
      before.get(p.id),
      p.name + ': college stats',
    );
  }
  assert(![...cls(g, 2028), ...cls(g, 2029)].some(p => p.rl), 'the next classes are made up');
  const again: any = Game.load(structuredClone(g.toSave()));
  for (const p of picks) {
    const q = again.db.P[p.id];
    assert(q.name === p.name && q.espn === p.espn && q.rl && q.real.length === p.real.length, p.name + ': saved');
  }
}
console.log('realDraft: ok');
