// Perimeter Defense and Interior Defense (2026-12-28; engine/defense.ts): everybody has both, a league's seed still makes the
// same league, a save from before them keeps everybody's overall and potential, a real league under way takes the numbers made
// by hand, cards bring theirs, each does its own job in games, and over whole careers neither runs away from the others.
// Run: npx tsx scripts/defenseRatings.mts
import assert from 'node:assert/strict';
import openingRoster from '../src/data/openingRoster2026';
import { DEFENSE_KEYS, defender, usualDefense } from '../src/engine/defense';
import { applyChange, develop, SKILLS } from '../src/engine/development';
import { Game } from '../src/engine/Game';
import { applyCard, PRESET_CARDS, upgradePresetCard } from '../src/engine/playerCard';
import { capToT, refreshPot, trueT } from '../src/engine/potential';
import { ratingLimit } from '../src/engine/ratingCeilings';
import { overallBeforeDefense, ovrExact, ovrWeights, ovrWeightsV10, ownShare, ratingGrowthGain, syncOvr } from '../src/engine/ratings';
import { REAL_RATINGS, syncDefense } from '../src/engine/realRoster';
import { mulberry32 } from '../src/engine/rng';
import { GameSim, NIGHT } from '../src/engine/sim';
import { newLeague } from './lib/headless.mts';

const mean = (xs: number[]) => xs.reduce((a, x) => a + x, 0) / (xs.length || 1),
  live = (g: any) => (Object.values(g.db.P) as any[]).filter(p => p?.r && !p.gone),
  active = (g: any) => live(g).filter(p => !p.retired),
  exact = (p: any, k: string) => p.r[k] + (p.rx?.[k] || 0),
  copy = (g: any) => JSON.parse(JSON.stringify({ db: { ...g.db, C: undefined }, state: g.state }));

// ── Everybody has both ──
const g: any = newLeague(5);
for (const p of active(g)) {
  for (const k of DEFENSE_KEYS) {
    assert(Number.isInteger(p.r[k]) && p.r[k] >= 4 && p.r[k] <= 97, `${p.name}: ${k} ${p.r[k]}`);
    if (p.ceil)
      assert(p.ceil[k] >= exact(p, k) - 0.06, `${p.name}: his ceiling for ${k} (${p.ceil[k]}) is under what he has (${exact(p, k)})`);
  }
}
{
  // The two came last: the other twenty ratings were drawn as ever, and the league is as good as they always made it. A single
  // player may differ by about two points, because his two stay within reach of what's usual for him (DEFENSE_SPAN).
  const d = active(g).map(p => ({ p, x: ovrExact(p) - overallBeforeDefense(p) })),
    far = d.reduce((a, b) => (Math.abs(b.x) > Math.abs(a.x) ? b : a)),
    typical = Math.sqrt(mean(d.map(y => y.x * y.x)));
  assert(Math.abs(mean(d.map(y => y.x))) < 0.25, 'the league is as good as before: ' + mean(d.map(y => y.x)).toFixed(2));
  assert(typical < 0.5, 'hardly anybody comes out at another overall: ' + typical.toFixed(2));
  assert(Math.abs(far.x) < 2.5, `${far.p.name}: ${overallBeforeDefense(far.p).toFixed(1)} → ${ovrExact(far.p).toFixed(1)}`);
}
{
  const by = (grp: string, k: string) =>
    mean(
      active(g)
        .filter(p => p.grp === grp && p.ovr >= 45)
        .map(p => p.r[k]),
    );
  assert(by('G', 'pdef') > by('G', 'idef') + 8 && by('B', 'idef') > by('B', 'pdef') + 8, 'guards guard the perimeter, big men the paint');
  assert(by('B', 'idef') > by('W', 'idef') && by('W', 'idef') > by('G', 'idef'), 'inside, size counts');
}

// ── A save from before them ──
{
  const d = copy(g);
  Object.assign(d.db, { ovrW: ovrWeightsV10() });
  const was = new Map<number, any>();
  for (const p of Object.values(d.db.P) as any[]) {
    if (!p?.r || p.gone) continue;
    for (const k of DEFENSE_KEYS)
      [p.r, p.rx, p.ceil, ...Object.values(p.rh || {}).flatMap((y: any) => [y.o?.r, y.e?.r])].forEach(x => x && delete x[k]);
    syncOvr(p); // (as he was in the old game)
    was.set(p.id, { o: ovrExact(p), ovr: p.ovr, pot: p.pot, tpot: p.tpot, r: { ...p.r }, diq: exact(p, 'diq'), top: p.ceil?.diq });
  }
  const h: any = Game.load(JSON.parse(JSON.stringify(d)));
  let off = 0;
  for (const p of live(h)) {
    const w = was.get(p.id);
    if (p.retired) {
      assert(p.r.pdef == null && p.ovr === w.ovr, p.name + ' is retired: he stays as he was');
      continue;
    }
    for (const k in w.r) assert.equal(p.r[k], w.r[k], `${p.name}: nothing but the two is new (${k})`);
    assert(
      DEFENSE_KEYS.every(k => Number.isFinite(p.r[k]) && (!p.ceil || Number.isFinite(p.ceil[k]))),
      p.name + ' has both',
    );
    if (Math.abs(ovrExact(p) - w.o) > 0.002) off++;
    else assert.deepEqual([p.ovr, p.tpot], [w.ovr, w.tpot], p.name + ': his overall and true potential');
    // No ceiling, no growth: his room is his Defensive IQ's, as far as his body goes.
    if (p.ceil && w.top - w.diq > 6) assert(p.ceil.pdef > exact(p, 'pdef') + 0.5, p.name + ' can still learn to guard the ball');
  }
  assert(off <= 4, 'the same overall to the last digit: ' + off + ' differ');
  const again: any = Game.load(copy(h));
  for (const p of active(again))
    assert.deepEqual(
      DEFENSE_KEYS.map(k => p.r[k]),
      DEFENSE_KEYS.map(k => h.db.P[p.id].r[k]),
      'and only once',
    );
  // Everything that walks through a player's skills can work with him (a missing one made everything NaN).
  const p = active(h).find(x => x.age >= 20 && x.age <= 24 && x.pot > x.ovr + 4),
    dl = develop(p, 1, 0.5, { year: h.Y, work: 50, slow: 1, rnd: () => 0.5, dry: true });
  assert(SKILLS.length === 16 && SKILLS.every(k => Number.isFinite(dl[k])), 'he grows');
}

// ── The real players ──
const R: any = openingRoster,
  file = new Map<string, any>(
    R.players.map((h: any) => [h.first + ' ' + h.last, Object.fromEntries(REAL_RATINGS.map((k: string, i: number) => [k, h.r[i]]))]),
  ),
  of = (name: string) => file.get(name);
for (const [name, k, lo, hi] of [
  ['Luguentz Dort', 'pdef', 78, 90],
  ['Ausar Thompson', 'pdef', 84, 95],
  ['Amen Thompson', 'pdef', 74, 90],
  ['Evan Mobley', 'idef', 70, 85],
  ['Rudy Gobert', 'idef', 86, 97],
  ['Rudy Gobert', 'pdef', 20, 48],
  ['Victor Wembanyama', 'idef', 92, 97],
  ['LeBron James', 'diq', 65, 80],
  ['Stephen Curry', 'pdef', 20, 45],
  ['Luka Dončić', 'pdef', 20, 50],
  ['Trae Young', 'pdef', 4, 30],
] as const)
  assert(of(name)[k] >= lo && of(name)[k] <= hi, `${name}: ${k} ${of(name)[k]} (${lo} to ${hi})`);
{
  // A league that began in the old game: the numbers made by hand, moved by what his Defensive IQ gained or lost since.
  const real: any = newLeague(6, R),
    P = real.db.P,
    first = real.db.firstSeason ?? 2027,
    man = (name: string): any => Object.values(P).find((p: any) => p.name === name && p.rl);
  assert.equal(real.db.defV, 1, 'a new league has them from the start');
  assert.equal(syncDefense(real, R), false);
  for (const p of active(real)) {
    if (!p.rl || !file.has(p.name)) continue;
    assert.deepEqual(
      [p.r.pdef, p.r.idef, p.r.diq],
      ['pdef', 'idef', 'diq'].map(k => of(p.name)[k]),
      p.name + ' has his numbers',
    );
  }
  delete real.db.defV;
  for (const p of active(real)) {
    (p.rh ||= {})[first] ??= { o: { ovr: ovrExact(p), pot: p.pot, r: Object.fromEntries(Object.keys(p.r).map(k => [k, exact(p, k)])) } };
    if (p.rl) Object.assign(p.r, { pdef: 50, idef: 50 });
    syncOvr(p);
  }
  const dort = man('Luguentz Dort'),
    card = man('Stephen Curry'),
    moved = man('Evan Mobley'),
    room = dort.tpot - dort.ovr;
  dort.r.diq += 2; // he got better since
  card.cardName = 'My own Curry';
  moved.r.diq = 20; // changed in God Mode
  assert.equal(syncDefense(real, R), true);
  const f = of('Luguentz Dort');
  assert.deepEqual([dort.r.pdef, dort.r.idef, dort.r.diq], [f.pdef + 2, f.idef + 2, f.diq + 2], 'his numbers, and what he gained');
  assert(Math.abs(dort.tpot - dort.ovr - room) <= 1, 'his room to grow stays');
  assert(card.r.pdef === 50 && moved.r.pdef === 50, 'who you changed stays as he is');
  assert.equal(syncDefense(real, R), false, 'once');
}

// ── Cards ──
PRESET_CARDS.forEach(({ label, card }: any, i) => {
  assert(
    DEFENSE_KEYS.every(k => Number.isInteger(card.r[k])),
    label + ' has both',
  );
  const before = structuredClone(card);
  DEFENSE_KEYS.forEach(k => delete before.r[k]);
  const row = { id: 'preset' + i, card: structuredClone(before) };
  assert(upgradePresetCard(row) && row.card.r.pdef === card.r.pdef && row.card.r.idef === card.r.idef, label + ': your copy gets them');
  // A card file from before them still works, at the overall it always gave.
  const p: any = structuredClone(active(g)[40 + i]);
  p.age = card.age ?? p.age;
  assert.equal(applyCard(p, { ...before, name: 'Somebody Else' }, g.db.C), '');
  assert(
    DEFENSE_KEYS.every(k => Number.isInteger(p.r[k])) && Math.abs(ovrExact(p) - overallBeforeDefense(p)) < 1.2,
    label + ': an old file',
  );
});

// ── In games: each does its own job ──
{
  NIGHT.touch = 0;
  const s = g.state,
    sims = s.teams.map((t: any) => g.simTeam(s, t.tid)),
    N = 110;
  // One team's five starters all better (or worse) at one of the three; what its opponents get against them.
  const against = (key: string | null, by: number) => {
    const t = { rim: 0, rimM: 0, fga: 0, tov: 0, pts: 0, poss: 0, three: 0 };
    for (let i = 0; i < N; i++) {
      const me = sims[i % 6],
        opp = sims[6 + (i % (sims.length - 6))],
        mine = key
          ? { ...me, players: me.players.map((p: any) => ({ ...p, r: { ...p.r, [key]: Math.max(4, Math.min(97, p.r[key] + by)) } })) }
          : me;
      Math.random = mulberry32(90001 + i * 7919);
      const res: any = new GameSim(mine, opp, { norms: g.db.norms }).run(),
        box = Object.values(res.away.box) as any[],
        add = (f: string) => box.reduce((a, l) => a + (l[f] ?? 0), 0);
      t.rim += add('ra');
      t.rimM += add('rm');
      t.fga += add('fga');
      t.three += add('tpa');
      t.tov += add('tov');
      t.pts += res.away.pts;
      t.poss += add('onPO') / 5;
    }
    return { rim: t.rim / t.fga, rimFg: t.rimM / t.rim, tov: t.tov / t.poss, three: t.three / t.poss, per100: (100 * t.pts) / t.poss };
  };
  const base = against(null, 0),
    p = [against('pdef', 25), against('pdef', -25)],
    i = [against('idef', 25), against('idef', -25)],
    q = [against('diq', 25), against('diq', -25)];
  assert(base.rim > 0.15 && base.rim < 0.45, 'rim shots are counted: ' + base.rim);
  assert(p[0].rim < p[1].rim * 0.93, `on the ball: fewer drives to the rim (${p[0].rim.toFixed(3)} against ${p[1].rim.toFixed(3)})`);
  assert(p[0].tov > p[1].tov * 1.02, `and more turnovers (${p[0].tov.toFixed(3)} against ${p[1].tov.toFixed(3)})`);
  assert(i[0].rimFg < i[1].rimFg - 0.03, `inside: harder shots at the rim (${i[0].rimFg.toFixed(3)} against ${i[1].rimFg.toFixed(3)})`);
  for (const [name, x] of [
    ['Perimeter', p],
    ['Interior', i],
    ['IQ', q],
  ] as const)
    assert(x[0].per100 < x[1].per100 - 2, `${name}: ${x[0].per100.toFixed(1)} against ${x[1].per100.toFixed(1)} points per 100`);
  if (process.env.SHOW) console.log(base, p, i, q);
  assert(p[0].three > p[1].three * 0.97 && i[0].three > i[1].three * 0.97, 'neither scares anybody off threes');
  // One number for the whole defender: the better job first.
  assert(defender({ pdef: 85, idef: 40, diq: 60 }) > defender({ pdef: 62, idef: 62, diq: 60 }), 'a stopper beats somebody average at both');
}

// ── Over whole careers ──
{
  // Four draft classes from draft night to 38 with nothing but their own development: every summer, then six months of the season.
  Math.random = mulberry32(77);
  const g3 = () => (Math.random() + Math.random() + Math.random() - 1.5) * 2,
    W = { US: 0.8, FR: 0.1, RS: 0.1 },
    above: Record<string, number[][]> = { G: [], W: [], B: [] },
    open: Record<string, number[][]> = { G: [], W: [], B: [] },
    row = (p: any) => {
      const u = usualDefense(p.r);
      return [exact(p, 'pdef') - u.pdef, exact(p, 'idef') - u.idef];
    },
    grow = (p: any, x: number, frac: number) => {
      const target = x > 0 ? Math.min(x, Math.max(0, trueT(p) - ovrExact(p))) : x;
      return develop(p, target * (1 - ownShare(p, 'hgt')), frac, {
        year: 2010 + p.age,
        work: p.pers?.work ?? 50,
        slow: g.devMult(p, -1),
        rnd: Math.random,
      });
    },
    land = (p: any, dl: Record<string, number>) => {
      applyChange(p, dl);
      syncOvr(p);
      capToT(p);
      syncOvr(p);
    };
  for (const p of active(g)) if (ovrExact(p) >= 46.5) open[p.grp].push(row(p));
  for (let n = 0; n < 400; n++) {
    const p = g.mkProspect(23 + Math.random() * 12, 2029, 2, W);
    p.pot = g.prospectPot(p, Math.random);
    p.age = p.dAge;
    while (p.age < 38) {
      p.age++;
      const rate = g.devRate(p, p.age),
        pull = rate * g.devMult(p, rate),
        dl = grow(p, pull * (0.25 + Math.random() * 0.5) + g3() * (p.age <= 24 ? 1.3 : 0.8), 0.5);
      SKILLS.forEach(k => {
        const v = exact(p, k),
          gain = ratingGrowthGain(v + (dl[k] || 0), (Math.random() - 0.5) * 3, p.gen === k);
        dl[k] = Math.min((dl[k] || 0) + gain, Math.max(0, ratingLimit(p, k) - v));
      });
      land(p, dl);
      refreshPot(p);
      if (ovrExact(p) >= 46.5) above[p.grp].push(row(p));
      else if ((p.age >= 24 && p.ovr < 40) || (p.age >= 28 && p.ovr < 44)) break;
      for (let m = 0; m < 6; m++) land(p, grow(p, (pull / 12) * (0.6 + Math.random() * 0.8), 1 / 12));
    }
    delete g.db.P[p.id];
  }
  for (const grp of ['G', 'W', 'B'])
    DEFENSE_KEYS.forEach((k, i) => {
      assert(above[grp].length > 200, grp + ': ' + above[grp].length);
      const d = mean(above[grp].map(x => x[i])) - mean(open[grp].map(x => x[i]));
      if (process.env.SHOW) console.log(grp, k, d.toFixed(1), above[grp].length);
      assert(Math.abs(d) < 5, `${grp} ${k}: ${d.toFixed(1)} from what's usual after whole careers`);
    });
}
assert(ovrWeights().W.G.pdef > 0 && ovrWeights().W.B.idef > ovrWeights().W.G.idef, 'both count in the overall, inside most for a big man');
console.log('defenseRatings: ok');
