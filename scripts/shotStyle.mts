// Better shot, more shots (2026-12-26): where the AI has a player shoot from follows his ratings steadily, with no cliffs, a
// step every month; a real player starts from the shots he really takes. And confidence from three: who keeps missing threes
// he should make takes fewer until they fall again, who keeps making them a few more, and a proven shooter never cuts back.
// Run: npx tsx scripts/shotStyle.mts
import assert from 'node:assert/strict';
import { clr, newLeague, rostered } from './lib/headless.mts';
import { Game } from '../src/engine/Game';
import { loadRealRoster } from '../src/engine/realRoster';
import { mulberry32 } from '../src/engine/rng';
import { confidenceRead, fadeThrees, FORM, formOf, noteThrees, provenShooter, threeFactor } from '../src/engine/shotConfidence';
import { GameSim } from '../src/engine/sim';
import { autoTen, CRE_TEN, targetTen, TEN_PACE, ZONE_TEN } from '../src/engine/tendencies';

const real: any = newLeague(5, await loadRealRoster()),
  gen: any = newLeague(6);
const byName = (name: string) => (Object.values(real.db.P) as any[]).find(p => p.name === name);
const threes = (t: any) => t.c3 + t.atb,
  inside = (t: any) => t.ra + t.paint,
  zones = (t: any) => ZONE_TEN.map(k => t[k]),
  sum = (a: number[]) => a.reduce((x, y) => x + y, 0),
  mean = (a: number[]) => sum(a) / a.length;
const within = (what: string, v: number, lo: number, hi: number) => assert.ok(v >= lo && v <= hi, `${what}: ${v.toFixed(2)}`);
const up = (p: any, d: Record<string, number>) => {
  const r = { ...p.r };
  Object.entries(d).forEach(([k, v]) => (r[k] = Math.max(1, Math.min(99, r[k] + v))));
  return { ...p, r };
};

// Ten points more in a shot are several more of every 100 shots from there, whatever the level.
const say: string[] = [];
for (const [name, g] of [
  ['real', real],
  ['generated', gen],
] as const) {
  const P = rostered(g).filter(p => p.ovr >= 44),
    gain = (S: any[], d: Record<string, number>, f: (t: any) => number) => mean(S.map(p => f(targetTen(up(p, d))) - f(targetTen(p)))),
    line: string[] = [];
  for (const [lo, hi, a, b] of [
    [25, 35, 7, 20],
    [35, 45, 6, 16],
    [45, 55, 5, 12],
    [55, 65, 3, 10],
    [65, 90, 3, 10],
  ]) {
    const v = gain(
      P.filter(p => p.r.tp >= lo && p.r.tp < hi),
      { tp: 10 },
      threes,
    );
    within(`${name}, Three-point ${lo}–${hi} plus 10`, v, a, b);
    line.push(`${lo}–${hi} +${v.toFixed(0)}`);
  }
  within(
    name + ', Mid-range plus 10',
    gain(P, { fg: 10 }, t => t.mid),
    3,
    8,
  );
  within(name + ', Inside, Layups and Dunks plus 10', gain(P, { ins: 10, lay: 10, dnk: 10 }, inside), 4, 11);
  say.push(`${name}: ten points more in Three-point ${line.join(', ')} threes of every 100 shots`);
}
// No cliffs: one point of Three-point never moves more than 3 of his 100 shots (it was up to 12), and
// always towards more threes.
for (const p of rostered(gen).filter((_: any, i: number) => i % 6 === 0))
  for (let tp = 15, was = threes(targetTen({ ...p, r: { ...p.r, tp } })); tp < 92; tp++) {
    const now = threes(targetTen({ ...p, r: { ...p.r, tp: tp + 1 } }));
    // (His whole game gets a little better with it, and so does his part in the offense: that can take a hair off.)
    within(`${p.name} Three-point ${tp} → ${tp + 1}`, now - was, -0.4, 3.2);
    was = now;
  }

// It takes months, not a day: a third of the way each month, two thirds over a summer; the shares keep adding up to 100, and
// a frozen style stays.
{
  const p = structuredClone(rostered(gen).find(q => q.grp !== 'B' && q.r.tp >= 45 && q.r.tp < 55 && !q.tenBase)!);
  autoTen(p);
  const from = threes(p.ten);
  p.r.tp += 12;
  const to = threes(targetTen(p));
  assert.ok(to > from + 5);
  const part: number[] = [];
  for (let m = 0; m < 5; m++) {
    autoTen(p, undefined, TEN_PACE.month);
    part.push((threes(p.ten) - from) / (to - from));
    for (const keys of [ZONE_TEN, CRE_TEN]) within('adds up', sum(keys.map(k => p.ten[k])), 99.7, 100.3);
  }
  within('after a month', part[0], 0.25, 0.42);
  within('after five', part[4], 0.8, 0.95);
  const summer = structuredClone(p);
  summer.ten = { ...p.ten };
  summer.r.tp -= 12;
  const back = threes(p.ten);
  autoTen(summer, undefined, TEN_PACE.summer);
  within('over a summer', (back - threes(summer.ten)) / (back - threes(targetTen(summer))), 0.6, 0.73);
  const frozen = { ...structuredClone(p), tenLock: true };
  assert.equal(autoTen(frozen, undefined, TEN_PACE.month), false);
  assert.deepEqual(frozen.ten, p.ten);
}

// A real player starts from the shots he really takes, and the monthly step leaves them alone while his game stays the same.
for (const name of ['Stephen Curry', 'Nikola Jokić', 'Rudy Gobert', 'Giannis Antetokounmpo', 'Cooper Flagg']) {
  const p = structuredClone(byName(name)),
    own = zones(p.tenBase.ten);
  for (let m = 0; m < 6; m++) autoTen(p, { rank: 0, mode: 'contend' }, TEN_PACE.month);
  zones(p.ten).forEach((v, i) => within(`${name} ${ZONE_TEN[i]}`, v - own[i], -1.5, 1.5));
}

// Confidence. A bad night isn't a slump, a bad shooter who shoots like himself has lost nothing, and it stays between 25% fewer
// and 15% more.
const man = (o: any = {}) => ({ name: 'X', r: { tp: 55 }, stats: [], ten: { c3: 10, atb: 35 }, ...o });
{
  const p: any = man();
  noteThrees(p, 9, 0, 3.3);
  within('0 of 9 in one night', threeFactor(gen, p), 0.85, 0.97);
  const poor: any = man({ r: { tp: 30 } });
  for (let i = 0; i < 40; i++) noteThrees(poor, 4, 1, 1);
  assert.equal(threeFactor(gen, poor), 1);
  for (let i = 0; i < 40; i++) noteThrees(p, 5, 1, 1.9);
  assert.equal(formOf(p), -1);
  within('month after month of misses', threeFactor(gen, p), 1 - FORM.cold, 1 - FORM.cold);
  assert.equal(confidenceRead(gen, p)!.word, 'Low');
  assert.match(confidenceRead(gen, p)!.text, /25% fewer until they fall again/);
  // They fall again: twenty nights at his own rate and a little more, and he's back.
  for (let i = 0; i < 20; i++) noteThrees(p, 5, 2.2, 1.9);
  assert.ok(threeFactor(gen, p) > 0.97, `back: ${threeFactor(gen, p)}`);
  const hot: any = man();
  for (let i = 0; i < 40; i++) noteThrees(hot, 5, 3, 1.9);
  within('a hot shooter', threeFactor(gen, hot), 1 + FORM.hot, 1 + FORM.hot);
  assert.equal(confidenceRead(gen, hot)!.word, 'High');
  assert.equal(threeFactor(gen, { ...hot, tenLock: true }), 1, 'frozen in God Mode');
  const t3 = hot.t3.slice();
  fadeThrees(hot);
  assert.ok(hot.t3.every((v: number, i: number) => Math.abs(v - t3[i] * FORM.month) < 0.01));
  noteThrees(hot, 3, 1, undefined);
  assert.ok(hot.t3.every(Number.isFinite), 'a game without the chances leaves it alone');
}

// Proven: 500 career threes at 33%.
const cold = [100, 24, 37];
for (const name of ['Stephen Curry', 'LeBron James', 'Kevin Durant', 'Luka Dončić', 'Nikola Jokić']) {
  const p = { ...byName(name), t3: cold };
  assert.ok(provenShooter(real, p), name);
  assert.equal(threeFactor(real, p), 1, name + ' keeps shooting');
  assert.match(confidenceRead(real, p)!.text, /proven shooter/);
}
for (const name of ['Giannis Antetokounmpo', 'Cooper Flagg', 'Rudy Gobert']) {
  const p = { ...byName(name), t3: cold };
  assert.ok(!provenShooter(real, p), name);
  assert.ok(threeFactor(real, p) < 0.8, name);
}
// (No past seasons in a generated league: a veteran with a good three counts as one, a young player doesn't.)
{
  const P = rostered(gen),
    n = P.filter(p => provenShooter(gen, p)).length;
  within('proven in a generated league', n, 60, 170);
  assert.ok(P.every(p => p.age >= 24 || !provenShooter(gen, p)));
}

// In the games: a cold shooter takes about a quarter fewer threes, a few more shots inside and fewer shots in all.
{
  const s = gen.state,
    tid = 0,
    p = (s.rosters[tid] as number[])
      .map(id => gen.db.P[id])
      .filter(q => q.r && threes(q.ten) >= 35 && threes(q.ten) <= 70 && !provenShooter(gen, q))
      .sort((a, b) => b.ovr - a.ovr)[0];
  assert.ok(p, 'someone who shoots threes and isn’t proven');
  const rival = gen.simTeam(s, 9),
    shots = (t3: number[] | undefined) => {
      if (t3) p.t3 = t3;
      else delete p.t3;
      const T = gen.simTeam(s, tid),
        o = { three: 0, other: 0 };
      T.players.forEach((q: any) => (q.target = q.id === p.id ? 36 : q.target));
      for (let i = 0; i < 260; i++) {
        Math.random = mulberry32(9001 + i * 7);
        new GameSim(T, rival, {
          norms: gen.db.norms,
          onShot: (e: any) => {
            if (e.shooterId === p.id) o[e.zone === 'c3' || e.zone === 'atb' ? 'three' : 'other']++;
          },
        }).run();
      }
      delete p.t3;
      return o;
    };
  const usual = shots(undefined),
    low = shots(cold);
  within('threes when cold, against his usual', low.three / usual.three, 0.66, 0.85);
  within('other shots', low.other / usual.other, 0.98, 1.28);
  assert.ok(low.three + low.other < usual.three + usual.other);
  say.push(`cold, ${p.name} takes ${low.three} threes in 260 games instead of ${usual.three}`);
}

// A few days of a season: his threes are on record, what he should have made about what he made over the league, and nothing
// of it in the season's numbers.
{
  for (let i = 0; i < 4 && real.state.day < 10; i++) {
    clr(real); // the mails at the start of a real season stop the sim
    await real.sim(6);
  }
  const P = (Object.values(real.db.P) as any[]).filter(p => p.t3),
    [taken, made, should] = [0, 1, 2].map(i => sum(P.map(p => p.t3[i])));
  assert.ok(P.length > 200, `${P.length} players with threes`);
  within('made against should have made', made / should, 0.92, 1.08);
  within('threes made', made / taken, 0.3, 0.42);
  assert.ok((Object.values(real.db.P) as any[]).every(p => (p.stats || []).every((r: any) => !('x3' in r))));
}

// A league from before: on load everybody still plays the way he did, and real players go on from there.
{
  const save = JSON.parse(JSON.stringify(real.toSave())),
    old: any = Game.load(save),
    names = ['Stephen Curry', 'Anthony Edwards', 'Rudy Gobert'],
    find = (g: any, n: string) => (Object.values(g.db.P) as any[]).find(p => p.name === n);
  for (const n of names) {
    const p = find(old, n);
    p.tenBase = { ...p.tenBase, sense: 1, softerDrawing: 1, rimDraw: 1, lean: 1, natural: { ...p.tenBase.natural, ra: 40, atb: 5 } };
    delete p.tenBase.rule;
  }
  const were = names.map(n => ({ ...find(old, n).ten })),
    now: any = Game.load(JSON.parse(JSON.stringify(old.toSave())));
  names.forEach((n, i) => {
    const p = find(now, n);
    assert.deepEqual(zones(p.ten), zones(were[i]), n);
    assert.equal(p.tenBase.rule, 2);
    zones(targetTen(p)).forEach((v, k) => within(`${n} ${ZONE_TEN[k]}`, v - zones(were[i])[k], -0.6, 0.6));
  });
}
console.log('PASS: better shot, more shots. ' + say.join('. ') + '.');
