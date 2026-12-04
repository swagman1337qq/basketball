import assert from 'node:assert/strict';
import { GameSim, perimD, stealSkill, blockSkill, matchups, HIDE, type SimTeam, type ShotEvent } from '../src/engine/sim';
import {
  DEFENSIVE_WORKLOAD as W,
  observeDefensiveWorkload as observe,
  defensiveWorkloadLoss as loss,
  defensiveCredit,
} from '../src/engine/defensiveWorkload';
import { newLeague } from './lib/headless.mts';
import { mulberry32 } from '../src/engine/rng';

const original = Math.random;
try {
  const w = { load: 0, samples: 0 };
  for (let i = 0; i < W.warmup; i++) observe(w, 1);
  assert.equal(loss(w, 1), 0, 'brief opening involvement is not sustained workload');
  observe(w, 1);
  assert(loss(w, 1) > 0 && loss(w, 1) < W.response, 'the effect starts gradually');
  for (let i = 0; i < 10000; i++) observe(w, 1);
  assert.equal(w.samples, W.window, 'workload history remains bounded');
  assert(loss(w, 1.15) <= W.maxResponse * 1.15 && loss(w, 0.65) < loss(w, 1.15), 'endurance softens it, even at the cap');
  const catchOnly = { load: 0, samples: 0 };
  for (let i = 0; i < 100; i++) observe(catchOnly, 0.05);
  assert.equal(loss(catchOnly, 1), 0, 'low creation involvement has no added execution cost');
  assert.equal(defensiveCredit(0.25, true), 0, 'a catch-and-shoot attempt is not creation');
  assert.equal(defensiveCredit(0.35, true), 0, "finishing a teammate's pass is not creation");
  assert.equal(defensiveCredit(1, true), 1, 'his own shot creation counts in full');
  assert.equal(defensiveCredit(0.7, true), 0.7, "a ball handler's turnover counts");
  assert.equal(defensiveCredit(0.4, false), 0.4, 'setting a teammate up counts');

  const g = newLeague(1638),
    targets = [36, 33, 31, 29, 27, 24, 21, 18, 13, 8];
  const team = (tid: number): SimTeam => {
    const t = g.simTeam(g.state, tid);
    return {
      ...t,
      tactics: null,
      aiKeys: [],
      way: null,
      players: t.players.slice(0, 10).map((p, i) => ({
        ...p,
        target: targets[i],
        age: 27,
        fat: 0,
        dtd: false,
        adj: false,
        conf: 50,
        ovr: 55,
        alpha: false,
        selfish: false,
        padder: false,
        heat: false,
        volatile: false,
        rr: {},
        r: { ...Object.fromEntries(Object.keys(p.r).map(k => [k, k === 'ape' ? 4 : 55])), endu: 70 },
        tend: { ...p.tend, usg: 1, dom: 1, inv: 1, pass: 1, sf: 0.5 },
      })),
    };
  };
  const home = team(0),
    away = team(1);
  Object.assign(home.players[0].r, { diq: 88, spd: 75, acc: 76, stl: 78, blk: 76 });
  home.players[0].rr = { 'Point-of-attack defender': 1, 'Rim protector': 1 };
  const before = JSON.stringify([home, away]);
  const make = (seed = 1, h = home, opts = {}) => {
    Math.random = mulberry32(seed);
    return new GameSim(structuredClone(h), structuredClone(away), { norms: g.db.norms, ...opts }) as any;
  };
  function burden(sim, player, credit = 1) {
    const d = sim.cache.get(player).defense;
    for (let i = 0; i < W.window; i++) observe(d, credit);
    sim.refreshDefense(d);
    return d;
  }
  const sim = make(),
    p = sim.teams.home.players[0],
    ratings = structuredClone(p.r),
    skills = [perimD(p.r), stealSkill(p.r), blockSkill(p.r)],
    d = burden(sim, p, 0.3),
    heavy = d.loss;
  assert(d.perim < d.perim0 && d.interior < d.interior0 && d.position < d.position0 && d.contest < d.contest0);
  assert.deepEqual(p.r, ratings, 'execution changes never edit DIQ or other attributes');
  assert.deepEqual([perimD(p.r), stealSkill(p.r), blockSkill(p.r)], skills, 'raw ability helpers retain the same values');
  // A moderate role: breaks relieve part of it (a role lasts the game), halftime more than a quarter break.
  const ms = make(),
    mp = ms.teams.home.players[0],
    md = burden(ms, mp, 0.12),
    moderate = md.loss;
  ms.rest(6);
  const afterQuarter = md.loss;
  assert(afterQuarter < moderate && afterQuarter > 0, 'a quarter break relieves part of recent creation');
  burden(ms, mp, 0.12);
  ms.rest(18);
  assert(md.loss < afterQuarter, 'halftime relieves more than a quarter break');
  burden(sim, p, 0.3);
  sim.rest(6);
  assert(d.loss > 0.8 * heavy, 'a quarter break barely changes a heavy creator');
  burden(sim, p, 0.3);
  sim.on.home = sim.teams.home.players.slice(1, 6);
  sim.drain(1);
  assert(d.loss > 0, 'a one-second substitution does not reset the effect');
  sim.drain(W.benchSeconds);
  assert.equal(d.loss, 0, 'bench rest restores execution');
  const sturdy = structuredClone(home);
  sturdy.players[0].r.endu = 90;
  const resilient = make(1, sturdy),
    rp = resilient.teams.home.players[0],
    rd = burden(resilient, rp, 0.3);
  assert(rd.loss > 0 && rd.loss < heavy, 'higher endurance protects defensive execution');

  // The body still provides the same contest advantage even under equal work.
  const larger = structuredClone(home);
  larger.players[0].r.hgt += 10;
  larger.players[0].r.ape += 2;
  larger.players[0].r.stre += 10;
  const a = make(2),
    b = make(2, larger),
    ap = a.teams.home.players[0],
    bp = b.teams.home.players[0];
  const ad = burden(a, ap),
    bd = burden(b, bp);
  assert(Math.abs(bd.perim - ad.perim - (bd.perim0 - ad.perim0)) < 1e-9, 'height and wingspan contest advantages remain intact');
  assert(Math.abs(bd.interior - ad.interior - (bd.interior0 - ad.interior0)) < 1e-9, 'strength and size advantages remain intact');

  // Hiding a creator (sim.ts matchups): the stopper is never a defender carrying the offense, and such a defender on
  // one of the two main options moves to the least-used player of the same size.
  {
    const mkP = (id: number, grp: string, hgt: number, diq: number) => ({ id, grp, r: { hgt, diq, spd: 60, acc: 60, ape: 4 } }) as any;
    const O = [mkP(1, 'G', 40, 50), mkP(2, 'G', 45, 50), mkP(3, 'W', 55, 50), mkP(4, 'B', 65, 50), mkP(5, 'B', 70, 50)],
      Dd = [mkP(11, 'G', 41, 90), mkP(12, 'G', 46, 50), mkP(13, 'W', 56, 70), mkP(14, 'B', 66, 50), mkP(15, 'B', 71, 50)];
    const useO: Record<number, number> = { 1: 10, 2: 1, 3: 6, 4: 2, 5: 1 },
      use = (q: any) => useO[q.id] ?? 0;
    const fresh = (q: any) => ({ perim: perimD(q.r), loss: 0 }),
      tired = (q: any) => (q.id === 11 ? { perim: perimD(q.r) - 8, loss: HIDE.loss + 0.1 } : fresh(q));
    const base = matchups(O, Dd, use, fresh);
    assert.equal(base.get(O[0])!.id, 11, 'a fresh lockdown guard takes the main scorer');
    const hid = matchups(O, Dd, use, tired);
    const onStar = hid.get(O[0])!.id,
      on11 = [...hid.entries()].find(([, v]) => v.id === 11)![0];
    assert(onStar !== 11, 'a defender carrying the offense is not the stopper');
    assert(use(on11) <= 2 && on11.grp !== 'B', 'he hides on a little-used player of his size');
    assert.deepEqual(
      [...matchups(O, Dd, use).entries()].map(([a, b]) => [a.id, b.id]),
      [...base.entries()].map(([a, b]) => [a.id, b.id]),
      'without workload the matchups are unchanged',
    );
  }

  let probabilityIncrease = 0,
    compared = 0;
  for (let seed = 1000; seed < 1160; seed++) {
    const events: ShotEvent[][] = [[], []];
    for (let loaded = 0; loaded < 2; loaded++) {
      const s = make(seed, home, { onShot: (e: ShotEvent) => events[loaded].push(e) });
      s.pos = 'away';
      if (loaded) burden(s, s.teams.home.players[0]);
      s.step();
    }
    if (
      events[0].length === 1 &&
      events[1].length === 1 &&
      events[0][0].shooterId === events[1][0].shooterId &&
      events[0][0].zone === events[1][0].zone
    ) {
      probabilityIncrease += events[1][0].probability - events[0][0].probability;
      compared++;
    }
  }
  assert(compared > 80 && probabilityIncrease > 0, 'workload must affect actual defensive shot prevention');

  for (let seed = 2000; seed < 2020; seed++) {
    const a = make(seed),
      b = make(seed);
    a.pos = b.pos = 'home';
    burden(b, b.teams.home.players[0]);
    Math.random = mulberry32(seed);
    a.step();
    const draw = Math.random();
    Math.random = mulberry32(seed);
    b.step();
    assert.deepEqual(b.result(), a.result(), 'no direct offensive penalty from defensive conservation');
    assert.equal(Math.random(), draw, 'defensive bookkeeping adds no random draws');
  }
  for (let seed = 3000; seed < 3008; seed++) {
    const quick = make(seed).run(),
      draw = Math.random();
    const live = make(seed, home, { record: true }).run(),
      next = Math.random();
    const { details, ...box } = live;
    assert.deepEqual(box, quick);
    assert.equal(next, draw, 'watched and quick games use identical random draws');
    assert(details.timeline.length && details.shots.length);
    for (const side of [quick.home, quick.away]) {
      const rows: any[] = Object.values(side.box);
      assert.equal(
        side.pts,
        rows.reduce((sum, b) => sum + b.pts, 0),
      );
      assert(Math.abs(rows.reduce((sum, b) => sum + b.min, 0) - (240 + 25 * quick.ot)) < 1e-6);
      for (const b of rows) {
        assert.equal(b.pts, 2 * b.fgm + b.tpm + b.ftm);
        assert.equal(b.fga, b.ra + b.ma + b.ca + b.ba);
        for (const value of Object.values(b)) if (typeof value === 'number') assert(Number.isFinite(value));
      }
    }
  }
  assert.equal(JSON.stringify([home, away]), before, 'game inputs, ratings, styles and targets remain untouched');
  console.log(
    JSON.stringify({
      check: 'defensive workload',
      defensiveProbabilityIncreasePp: (100 * probabilityIncrease) / compared,
      matchedShots: compared,
    }),
  );
  console.log(
    'PASS: gradual/bounded execution, low involvement, endurance, bench/quarter/halftime recovery, retained abilities and body advantages, real shot prevention, unaffected offensive possessions, recording/RNG parity and valid game totals.',
  );
} finally {
  Math.random = original;
}
