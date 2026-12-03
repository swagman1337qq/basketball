import assert from 'node:assert/strict';
import { GameSim, type SimTeam, type ShotEvent, perimD, stealSkill, blockSkill } from '../src/engine/sim';
import {
  OFFENSIVE_WORKLOAD as W,
  observeOffensiveWorkload as observe,
  offensiveWorkloadExtra as extra,
  restOffensiveWorkload as recover,
} from '../src/engine/offensiveWorkload';
import { newLeague } from './lib/headless.mts';
import { mulberry32 } from '../src/engine/rng';

const original = Math.random;
try {
  const load = { load: 0, samples: 0 };
  for (let i = 0; i < W.warmup - 1; i++) observe(load, 1);
  assert.equal(extra(load), 0, 'a short hot stretch does not immediately add fatigue');
  observe(load, 1);
  assert.equal(extra(load), W.maxExtra);
  for (let i = 0; i < 10000; i++) observe(load, 1);
  assert.equal(extra(load), W.maxExtra, 'sustained overload cannot exceed the cap');
  assert.equal(load.samples, W.warmup, 'no unbounded history or counters');
  recover(load, W.benchSeconds);
  assert.equal(extra(load), 0, 'bench rest relieves creation burden');
  assert.equal(load.load, 0);
  recover(load, W.benchSeconds * 2);
  assert.equal(load.load, 0, 'long rest cannot create negative workload');
  const ordinary = { load: 0, samples: 0 };
  for (let i = 0; i < 200; i++) observe(ordinary, 0.25);
  assert.equal(extra(ordinary), 0, 'sustainable involvement has no extra charge');
  const mid = { load: (W.threshold + W.full) / 2, samples: W.warmup };
  assert(Math.abs(extra(mid) - W.maxExtra / 2) < 1e-10, 'the response is gradual');

  const g = newLeague(771),
    targets = [36, 33, 31, 29, 27, 24, 21, 18, 13, 8];
  const team = (tid: number): SimTeam => {
    const t = g.simTeam(g.state, tid);
    return {
      ...t,
      tactics: null,
      aiKeys: [],
      way: null,
      players: t.players.slice(0, 10).map((p: any, i: number) => ({
        ...p,
        age: 27,
        fat: 0,
        dtd: false,
        adj: false,
        conf: 50,
        target: targets[i],
        ovr: 55,
        alpha: false,
        selfish: false,
        padder: false,
        heat: false,
        volatile: false,
        roles: [],
        rr: {},
        r: { ...Object.fromEntries(Object.keys(p.r).map(k => [k, k === 'ape' ? 4 : 55])), endu: 70 },
        tend: { ...p.tend, usg: 1, dom: 1, sf: 0.5, inv: 1, pass: 1, cre: { cns: 0.5, pullup: 0.35, step: 0.1, fade: 0.05 } },
      })),
    };
  };
  const home = team(0),
    away = team(1);
  const make = (h = home, a = away, seed = 1, opts = {}) => {
    Math.random = mulberry32(seed);
    return new GameSim(structuredClone(h), structuredClone(a), { norms: g.db.norms, ...opts }) as any;
  };
  const neutral = make(),
    loaded = make(),
    np = neutral.teams.home.players[0],
    lp = loaded.teams.home.players[0];
  for (let i = 0; i < W.warmup; i++) observe(loaded.cache.get(lp).workload, 1);
  neutral.drain(60);
  loaded.drain(60);
  const baseCost = 100 - neutral.en.get(np),
    loadedCost = 100 - loaded.en.get(lp);
  assert(Math.abs(loadedCost / baseCost - (1 + W.maxExtra)) < 1e-10, 'only the bounded existing energy drain is increased');
  const highEndurance = make(),
    hp = highEndurance.teams.home.players[0];
  hp.r.endu = 90;
  for (let i = 0; i < W.warmup; i++) observe(highEndurance.cache.get(hp).workload, 1);
  highEndurance.drain(60);
  assert(highEndurance.en.get(hp) > loaded.en.get(lp), 'endurance still protects energy');
  const beforeBreak = loaded.cache.get(lp).workload.load;
  loaded.rest(6);
  assert.equal(loaded.cache.get(lp).workload.load, beforeBreak * W.breakRecovery);
  loaded.on.home = loaded.teams.home.players.slice(1, 6);
  loaded.drain(90);
  assert.equal(extra(loaded.cache.get(lp).workload), 0, 'actual substitutions apply bench recovery');
  assert(loaded.en.get(lp) > 100 - loadedCost);

  // Same players and minutes, with different ways of producing offense. Measure
  // the actual multiplier used by drain, not final points or made assists.
  function style(kind: 'self' | 'catch' | 'pass' | 'shared') {
    const t = structuredClone(home),
      p = t.players[0];
    Object.assign(p.r, { drb: 80, pss: 80, oiq: 80, fg: 75, tp: 75, lay: 75, diq: 85, stl: 75, blk: 70 });
    p.ovr = 67;
    p.tend = {
      ...p.tend,
      usg: kind === 'pass' ? 0.45 : 2.5,
      pass: kind === 'pass' ? 3 : 1,
      dom: 2,
      inv: 1,
      cre: kind === 'catch' ? { cns: 1, pullup: 0, step: 0, fade: 0 } : { cns: 0, pullup: 0.8, step: 0.15, fade: 0.05 },
    };
    if (kind === 'shared') {
      Object.assign(t.players[1].r, { drb: 82, pss: 85, oiq: 82, fg: 78, tp: 78 });
      t.players[1].tend = { ...t.players[1].tend, usg: 2.5, pass: 3, dom: 2, inv: 1 };
    }
    return t;
  }
  const report: any = {};
  for (const kind of ['self', 'catch', 'pass', 'shared'] as const) {
    const t = style(kind),
      before = JSON.stringify(t);
    let seconds = 0,
      weightedExtra = 0,
      ppg = 0,
      minutes = 0;
    for (let seed = 1000; seed < 1040; seed++) {
      const sim = make(t, away, seed),
        p = sim.teams.home.players[0],
        drain = sim.drain.bind(sim);
      sim.drain = (sec: number) => {
        if (sim.on.home.includes(p)) {
          seconds += sec;
          weightedExtra += extra(sim.cache.get(p).workload) * sec;
        }
        drain(sec);
      };
      const result = sim.run();
      ppg += result.home.box[p.id].pts;
      minutes += result.home.box[p.id].min;
      for (const side of [result.home, result.away]) {
        const rows: any[] = Object.values(side.box);
        assert.equal(
          rows.reduce((s, b) => s + b.pts, 0),
          side.pts,
        );
        assert(Math.abs(rows.reduce((s, b) => s + b.min, 0) - (240 + result.ot * 25)) < 1e-6, 'five players account for every game minute');
        for (const b of rows) {
          assert.equal(b.pts, 2 * b.fgm + b.tpm + b.ftm);
          assert.equal(b.fga, b.ra + b.ma + b.ca + b.ba);
          for (const v of Object.values(b)) if (typeof v === 'number') assert(Number.isFinite(v));
        }
      }
      for (const w of sim.cache.values()) {
        assert(w.workload.load >= 0 && w.workload.load <= 1);
        assert(extra(w.workload) >= 0 && extra(w.workload) <= W.maxExtra);
      }
    }
    assert.equal(JSON.stringify(t), before, 'skills, identity, authored style and minute targets are never edited');
    report[kind] = { meanExtraDrainPct: (100 * weightedExtra) / seconds, pts: ppg / 40, min: minutes / 40 };
  }
  assert(report.self.meanExtraDrainPct > report.catch.meanExtraDrainPct, 'self-creation costs more than catch-and-shoot scoring');
  assert(report.pass.meanExtraDrainPct > 0.3, 'pass-first creation is not ignored');
  assert(report.shared.meanExtraDrainPct < report.self.meanExtraDrainPct, 'another creator relieves the first player');
  assert(report.self.meanExtraDrainPct > 0.5 && report.self.meanExtraDrainPct < 10);

  // Feed energy from a sustained overloaded stint into identical defensive
  // possessions: the new workload cost must change actual shot prevention,
  // without reducing DIQ, Steals, Blocks or any other attribute.
  const normalStint = make(),
    heavyStint = make(),
    normalDefender = normalStint.teams.home.players[0],
    heavyDefender = heavyStint.teams.home.players[0];
  for (let i = 0; i < W.warmup; i++) observe(heavyStint.cache.get(heavyDefender).workload, 1);
  normalStint.drain(8 * 60);
  heavyStint.drain(8 * 60);
  const normalEnergy = normalStint.en.get(normalDefender),
    heavyEnergy = heavyStint.en.get(heavyDefender);
  assert(heavyEnergy < normalEnergy && heavyEnergy > 66, 'a capped heavy stint costs energy without immediately forcing a substitution');
  let probabilityDiff = 0,
    compared = 0;
  for (let seed = 3000; seed < 3100; seed++) {
    const events: ShotEvent[][] = [[], []];
    for (let fatigue = 0; fatigue <= 1; fatigue++) {
      const sim = make(home, away, seed, { onShot: (e: ShotEvent) => events[fatigue].push(e) });
      sim.pos = 'away';
      const p = sim.teams.home.players[0],
        r = structuredClone(p.r),
        skills = [perimD(r), stealSkill(r), blockSkill(r)];
      sim.en.set(p, fatigue ? heavyEnergy : normalEnergy);
      sim.step();
      assert.deepEqual(p.r, r);
      assert.deepEqual([perimD(p.r), stealSkill(p.r), blockSkill(p.r)], skills);
    }
    if (events[0].length === 1 && events[1].length === 1 && events[0][0].shooterId === events[1][0].shooterId) {
      probabilityDiff += events[1][0].probability - events[0][0].probability;
      compared++;
    }
  }
  assert(compared > 50);
  assert(probabilityDiff > 0, 'lower energy worsens actual defensive shot prevention');
  for (let seed = 4000; seed < 4008; seed++) {
    const h = style('self'),
      before = JSON.stringify([h, away]);
    const quick = make(h, away, seed).run(),
      watched = make(h, away, seed, { pbp: true }).run();
    assert.deepEqual(watched, quick, 'recording play-by-play does not change workload or outcomes');
    assert.equal(JSON.stringify([h, away]), before);
  }
  console.log(
    JSON.stringify({
      check: 'offensive workload',
      styles: report,
      overloadedStint: { normalEnergy, heavyEnergy, defensiveProbabilityIncreasePp: (100 * probabilityDiff) / compared },
    }),
  );
  console.log(
    'PASS: bounded creation fatigue, warmup, gradual response, endurance, breaks/bench relief, catches vs self-creation, pass-first/shared creators, actual defensive effect, unchanged ratings/styles, valid boxes/minutes and watched parity.',
  );
} finally {
  Math.random = original;
}
