// Saves over decades (2026-12-05, prune.ts). compactRatingHistory: seasons two or more back keep only what the
// year-by-year table shows; the table, the ▲▼ baseline and a retired player's history read exactly as before, through
// a save and reload. shrinkGone: name-only records (never played here) three seasons on keep just name, position,
// age, ratings, flag and the season they left.
import assert from 'node:assert/strict';
import { Game } from '../src/engine/Game';
import { baseline, yearByYear } from '../src/engine/progress';
import { compactRatingHistory, GONE_KEEP, removeUnplayed, repairGoneCoaches, shrinkGone, slimRetired } from '../src/engine/prune';
import { coachPipeline } from '../src/engine/coachCareer';
import { mulberry32 } from '../src/engine/rng';

Math.random = mulberry32(909);
const g: any = Game.create(909, [0]),
  Y = g.Y,
  P = g.db.P,
  ids = g.state.rosters[0].slice(0, 6);
// Five seasons of history: opening night and end of season, every rating moving a little each year.
const rnd = mulberry32(17);
for (const id of ids) {
  const p = P[id],
    rh: any = {};
  let r = { ...p.r },
    ovr = p.ovr - 6;
  for (let y = Y - 5; y <= Y; y++) {
    const snap = (rr: any, o: number) => ({ ovr: o + 0.37, ovrI: Math.round(o), pot: p.pot, tp: p.pot, sv: p.pot - 1, r: { ...rr } });
    rh[y] = { o: snap(r, ovr) };
    const r2 = Object.fromEntries(Object.entries(r).map(([k, v]: any) => [k, +(v + (rnd() - 0.4) * 4).toFixed(2)]));
    if (y < Y) rh[y].e = snap(r2, ovr + 1.2);
    if (y === Y - 3) rh[y].why = ['A big summer'];
    r = Object.fromEntries(Object.entries(r2).map(([k, v]: any) => [k, +(v + (rnd() - 0.5) * 2).toFixed(2)]));
    ovr += 1.5;
  }
  p.rh = rh;
}
const before = ids.map((id: number) => JSON.stringify(yearByYear(g, P[id]))),
  base0 = ids.map((id: number) => JSON.stringify(baseline(g, P[id])));
delete g.db.rhY;
assert.equal(compactRatingHistory(g) >= ids.length, true);
for (const id of ids) {
  const rh = P[id].rh;
  for (const y of Object.keys(rh).map(Number)) {
    if (y <= Y - 2) assert.ok(!rh[y].o.r && !rh[y].e?.r, 'season ' + y + ' compacted');
    else assert.ok(rh[y].o.r, 'season ' + y + ' keeps its ratings');
  }
}
assert.deepEqual(
  ids.map((id: number) => JSON.stringify(yearByYear(g, P[id]))),
  before,
  'the year-by-year table reads the same',
);
assert.deepEqual(
  ids.map((id: number) => JSON.stringify(baseline(g, P[id]))),
  base0,
  'the ▲▼ arrows compare against the same snapshot',
);
assert.equal(compactRatingHistory(g), 0, 'once a season');
// Save and reload.
const g2: any = Game.load(JSON.parse(JSON.stringify(g.toSave())));
assert.deepEqual(
  ids.map((id: number) => JSON.stringify(yearByYear(g2, g2.db.P[id]))),
  before,
  'and after a reload',
);
// He retires: his compacted seasons slim and save like any retired player's.
const rid = ids[0];
g2.db.P[rid].retired = { season: Y, age: 30, tid: 0, why: 'Retired' };
g2.db.P[rid].stats = [{ season: Y - 1, tid: 0, gp: 60, gs: 20, min: 1200, pts: 500 }];
g2.setState({ rosters: { ...g2.state.rosters, 0: g2.state.rosters[0].filter((id: number) => id !== rid) } });
slimRetired(g2);
const g3: any = Game.load(JSON.parse(JSON.stringify(g2.toSave())));
const after = yearByYear(g3, g3.db.P[rid]),
  was = JSON.parse(before[0]);
// (finished seasons: the live one ends with the end-of-season snapshot the real summer takes before anyone retires)
const done = (rows: any[]) => rows.filter((r: any) => r.season < Y).map((r: any) => [r.season, r.open, r.pot, r.up, r.down, r.why]);
assert.deepEqual(done(after), done(was), 'a retired player keeps his seasons, moves and notes');
// Name-only records.
{
  const h: any = Game.create(910, [0]),
    Y2 = h.Y,
    fa = h.state.fa.filter((id: number) => h.db.P[id].heritage && !h.db.P[id].family?.length).slice(0, 3); // (records of relatives stay whole)
  fa.forEach((id: number, i: number) => {
    h.db.P[id].retired = { season: Y2 - GONE_KEEP + (i === 2 ? 1 : 0), age: 27, tid: -1, why: 'Overseas' };
    h.db.P[id].stats = [];
  });
  h.setState({ fa: h.state.fa.filter((id: number) => !fa.includes(id)) });
  removeUnplayed(h, h.state);
  const old = fa.slice(0, 2).map((id: number) => h.db.P[id]),
    keep = (p: any) => [p.id, p.name, p.pos, p.grp, p.age, p.ovr, p.pot, p.her, p.retired.season];
  const was = old.map(keep);
  assert.ok(
    old.every((p: any) => p.gone && p.retired.why && p.heritage),
    'a name-only record starts with its reason and heritage',
  );
  delete h.db.goneY;
  assert.equal(shrinkGone(h), 2, 'only those gone three seasons');
  assert.ok(h.db.P[fa[2]].retired.why, 'a recent one keeps its reason (the coaching pipeline and retirement lists read it)');
  old.forEach((p: any) => {
    assert.equal(p.retired.why, undefined);
    assert.equal(p.heritage, undefined);
    assert.equal(p.intg, undefined);
    assert.deepEqual(p.stats, []);
  });
  assert.deepEqual(old.map(keep), was, 'name, position, age, ratings, flag and season stay');
  const h2: any = Game.load(JSON.parse(JSON.stringify(h.toSave())));
  assert.deepEqual(
    fa.slice(0, 2).map((id: number) => keep(h2.db.P[id])),
    was,
    'and read back after a reload, with nothing added back',
  );
  assert.ok(
    fa.slice(0, 2).every((id: number) => !h2.db.P[id].intg && !h2.db.P[id].gem),
    'loading adds no intangibles to them',
  );
  // The coaching pipeline has already looked at them: summer after summer, none becomes a coach.
  h2.db.coachPipeY = Y2 - GONE_KEEP; // (as in a long league: the pipeline looks at everyone since the league began)
  const nC = Object.keys(h2.db.coaches).length;
  for (let k = 0; k < 12; k++) {
    delete h2.db.goneY; // each summer: the trim, then the coaching pipeline
    shrinkGone(h2);
    coachPipeline(h2, h2.state);
  }
  assert.ok(
    Object.values(h2.db.coaches).every((c: any) => !fa.slice(0, 2).includes(c.pid)),
    'a shrunk record never turns into a coach later (' + (Object.keys(h2.db.coaches).length - nC) + ' new coaches)',
  );
  // Repair for leagues that ran a summer with the bug: unhired coaches made from shrunk records go; hired ones stay.
  const C: any = h2.db.coaches,
    proto: any = Object.values(C)[0],
    mk = (id: number, pid: number, tid: number | null) =>
      (C[id] = { ...structuredClone(proto), id, pid, tid, since: Y2 + 1, h: [], coy: [] });
  mk(900001, fa[0], null);
  mk(900002, fa[1], 3);
  delete h2.db.P[fa[0]].coachRoll;
  delete h2.db.coachFixV;
  assert.equal(repairGoneCoaches(h2), 1);
  assert.ok(!C[900001] && C[900002], 'the unhired one is removed, the hired one stays');
  assert.equal(h2.db.P[fa[0]].coachRoll, 1, 'and the mark is back');
}
console.log('longSaves: ok');
