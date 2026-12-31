// Who commits the fouls and turnovers (2026-12-25): position, age and stamina, not Defensive IQ (sim.ts foulWeight); a real
// player's own habits come from his last three seasons (realRoster.ts syncHabits); the ready-made cards' habits were fitted to
// their real rates again (playerCard.ts). And who passes (2026-12-26): his own share of it comes from his real games
// (syncPassing). Run: npx tsx scripts/foulHabits.mts
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Game } from '../src/engine/Game';
import { foulWeight } from '../src/engine/sim';
import { loadRealRoster, PAST_FIELDS, REAL_RATINGS, setPassing, syncHabits, syncPassing } from '../src/engine/realRoster';
import { ovrExact } from '../src/engine/ratings';
import { applyCard, PRESET_CARDS, upgradePresetCard } from '../src/engine/playerCard';
import { mulberry32 } from '../src/engine/rng';
import { newLeague } from './lib/headless.mts';

// ── Who fouls ──
const man = (more: any = {}) => ({ grp: 'W', age: 27, ...more, r: { diq: 50, blk: 50, endu: 50, ...more.r } });
assert.equal(foulWeight(man({ r: { diq: 90 } })), foulWeight(man({ r: { diq: 20 } })), 'good defenders foul as often as bad ones');
assert.equal(foulWeight(man({ r: { blk: 95 } })), foulWeight(man()), 'so do shot blockers of the same position');
assert.ok(foulWeight(man({ grp: 'B' })) > 1.15 * foulWeight(man()), 'big men more');
assert.ok(foulWeight(man({ age: 36 })) < foulWeight(man()) && foulWeight(man()) < foulWeight(man({ age: 20 })), 'fewer with age');
assert.ok(foulWeight(man({ r: { endu: 80 } })) < foulWeight(man({ r: { endu: 30 } })), 'tired men reach');
assert.ok(Math.abs(foulWeight(man({ tend: { foul: 2 } })) / foulWeight(man()) - 2) < 1e-9);

// ── Real players: their own rates ──
const copy = (x: any) => JSON.parse(JSON.stringify(x)),
  R = await loadRealRoster(),
  g = newLeague(77, R),
  col = (k: string) => PAST_FIELDS.indexOf(k as any) + 4,
  real = new Map(
    R.players.map((h: any) => {
      let min = 0,
        pf = 0,
        tov = 0,
        ast = 0;
      for (const a of h.past || [])
        if (!a[2] && a[0] >= 2024) {
          const t = (k: string) => +(a[col(k)] ?? 0);
          [min, pf, tov, ast] = [min + t('min'), pf + t('pf'), tov + t('tov'), ast + t('ast')];
        }
      return [h.first + ' ' + h.last, { min, pf: (36 * pf) / min, tov: (36 * tov) / min, ast: (36 * ast) / min }];
    }),
  ),
  corr = (xy: number[][]) => {
    const n = xy.length,
      [mx, my] = [0, 1].map(i => xy.reduce((a, v) => a + v[i], 0) / n),
      s = (f: (v: number[]) => number) => xy.reduce((a, v) => a + f(v), 0);
    return s(v => (v[0] - mx) * (v[1] - my)) / Math.sqrt(s(v => (v[0] - mx) ** 2) * s(v => (v[1] - my) ** 2));
  };
// Fifteen games each against everyone, box scores added up.
const sum = new Map<string, any>();
Math.random = mulberry32(778);
const sims = g.state.teams.map((t: any) => g.simTeam(g.state, t.tid));
const { GameSim } = await import('../src/engine/sim');
for (let i = 0; i < 900; i++) {
  const h = i % 30,
    a = (h + 1 + (i % 29)) % 30,
    r = new GameSim(sims[h], sims[a], { norms: g.db.norms }).run();
  for (const side of [r.home, r.away])
    for (const [id, b] of Object.entries(side.box) as any) {
      const x = sum.get(g.db.P[id].name) ?? { min: 0, pf: 0, tov: 0, ast: 0 };
      sum.set(g.db.P[id].name, { min: x.min + b.min, pf: x.pf + b.pf, tov: x.tov + b.tov, ast: x.ast + b.ast });
    }
}
const pairs = [...sum].map(([name, x]) => ({ name, x, r: real.get(name) as any })).filter(o => o.r?.min >= 1500 && o.x.min >= 600);
assert.ok(pairs.length > 180, pairs.length + ' regulars');
const cF = corr(pairs.map(o => [(36 * o.x.pf) / o.x.min, o.r.pf])),
  cT = corr(pairs.map(o => [(36 * o.x.tov) / o.x.min, o.r.tov])),
  missA = pairs.reduce((a, o) => a + Math.abs((36 * o.x.ast) / o.x.min - o.r.ast), 0) / pairs.length;
assert.ok(cF > 0.7, 'fouls against last seasons’: ' + cF.toFixed(2) + ' (.15 before)');
assert.ok(cT > 0.7, 'turnovers: ' + cT.toFixed(2) + ' (.61 before)');
assert.ok(missA < 0.75, 'assists per 36 minutes, typical miss: ' + missA.toFixed(2) + ' (.98 without his own share)');

// An older save has no habits: opening it gives the same ones, once; a style set by hand is left alone.
const P: any[] = Object.values(g.db.P),
  habits = (p: any) => [p.ten.fouls, p.ten.turnovers, p.tenBase.ten.fouls, p.tenBase.ten.turnovers],
  men = P.filter(p => p.rl && p.tenBase?.ten && p.ten.fouls !== 50);
assert.ok(men.length > 350, men.length + ' players with habits of their own');
const was = men.map(habits),
  locked = men[5];
assert.equal(syncHabits(g.db, R), false, 'nothing left to do');
men.forEach(p => [p.ten, p.tenBase.ten].forEach(t => Object.assign(t, { fouls: 50, turnovers: 50 })));
locked.tenLock = true;
assert.equal(syncHabits(g.db, R), true);
men.forEach((p, i) => assert.deepEqual(habits(p), p === locked ? [50, 50, 50, 50] : was[i], p.name));
men.forEach(p => assert.ok(p.ten.fouls >= 5 && p.ten.fouls <= 95));
locked.tenLock = false;
syncHabits(g.db, R); // and his own again

// ── Who passes ──
// A real player's own share of the passes: everyone whose real games are known has one, made-up players don't.
const shares = R.players.filter((h: any) => h.style?.[9]).length,
  known = new Set(R.players.filter((h: any) => h.style?.[9]).map((h: any) => h.first + ' ' + h.last)),
  // (a flashy passer with too few real games has one as well: what his flair adds in games comes off it, realPersonality.ts)
  own = P.filter(p => p.tenBase?.pass != null && (known.has(p.name) || !p.tenBase.has?.includes('flashy')));
assert.ok(shares > 350 && own.length === shares && own.every(p => p.rl && p.tenBase.pass >= 0.3 && p.tenBase.pass <= 3), 'own shares');
assert.equal(syncPassing(g, R), false, 'a new league has them already');
assert.equal((Game.load(copy(g.toSave())) as any).db.P[own[0].id].tenBase.pass, own[0].tenBase.pass, 'a save keeps them');
// A new passing rating leaves the overall where it was: other skills give or take up to three points.
for (const p of own.slice(0, 80))
  for (const d of [-12, 9]) {
    const q = copy(p);
    setPassing(q, Math.max(20, Math.min(97, q.r.pss + d)));
    assert.ok(Math.abs(ovrExact(q) - ovrExact(p)) < 0.06, p.name + ': the same overall');
    assert.ok(
      Object.keys(q.r).every(k => k === 'pss' || Math.abs(q.r[k] - p.r[k]) <= 3),
      p.name + ': small steps',
    );
  }
// A league from before had other passing ratings and no shares. Opening it brings both, once: overall, potential, room to grow
// and what he gained since opening night stay as they were.
{
  const PSS = REAL_RATINGS.indexOf('pss'),
    F = {
      ...R,
      players: R.players.map((h: any, i: number) => ({
        ...h,
        style: h.style?.slice(0, 9),
        r: h.r.map((v: number, k: number) => (k === PSS ? Math.max(20, Math.min(97, v + (i % 3 ? 7 : -9))) : v)),
      })),
    },
    old: any = newLeague(77, F as any),
    kids: any[] = (Object.values(old.db.P) as any[]).filter(p => p.rl && p.r && !p.cls),
    grown = kids.find(p => p.name === 'Paolo Banchero'),
    view = (p: any) => ({
      ovr: Math.round(ovrExact(p) * 10) / 10,
      shown: p.ovr,
      pot: p.pot,
      gained: Object.keys(p.r).map(k => +(p.r[k] - p.rh[2027].o.r[k]).toFixed(1)),
      room: Object.keys(p.ceil).map(k => +(p.ceil[k] - (p.r[k] ?? 0)).toFixed(1)),
    });
  grown.r.pss += 2; // he has learned something since
  delete old.db.passV;
  kids.forEach(p => p.tenBase && delete p.tenBase.pass);
  const late = Game.load(copy(old.toSave())) as any, // the same league two seasons on: opening night's ratings are gone
    before = kids.map(view);
  assert.equal(syncPassing(old, R), true);
  assert.equal(syncPassing(old, R), false, 'only once');
  syncHabits(old.db, R);
  const file = new Map(R.players.map((h: any) => [h.first + ' ' + h.last, h.r[PSS]])),
    fresh = new Map(own.map(p => [p.name, p]));
  let off = 0,
    lost = 0,
    edge = 0,
    n = 0;
  kids.forEach((p, i) => {
    const now = view(p);
    assert.ok(Math.abs(now.ovr - before[i].ovr) < 0.15, p.name + ': the same overall');
    assert.deepEqual([now.gained, now.room], [before[i].gained, before[i].room], p.name);
    // (a hundredth of a point can carry an overall over the line between two whole numbers, and a veteran's potential with it)
    if (now.shown !== before[i].shown) edge++;
    assert.ok(Math.abs(now.pot - before[i].pot) <= Math.abs(now.shown - before[i].shown), p.name + ': the same potential');
    assert.equal(p.rh[2027].o.r.pss, file.get(p.name), p.name + ': opened with today’s passing');
    const f = fresh.get(p.name);
    if (!f) return;
    n++;
    off += Math.abs(Math.log(p.tenBase.pass / f.tenBase.pass));
    lost += Math.abs(p.ten.turnovers - f.ten.turnovers);
  });
  assert.ok(edge <= 0.02 * kids.length, edge + ' of ' + kids.length + ' shown a point off');
  assert.equal(grown.r.pss, file.get(grown.name) + 2);
  assert.ok(n === shares && off / n < 0.05 && lost / n < 2.5, `as in a new league: ${off / n}, turnovers ${lost / n}`);
  Object.values(late.db.P).forEach((p: any) => p.rh?.[2027]?.o && delete p.rh[2027].o.r);
  const kept = JSON.stringify(late.db.P);
  assert.ok(!syncPassing(late, R) && !syncPassing(late, R) && late.db.passV === -1);
  assert.equal(JSON.stringify(late.db.P), kept, 'a league in its third season stays as it is');
}

// ── Ready-made cards ──
const list = JSON.parse(readFileSync(new URL('../docs/PLAYER_CARD_FOULS_2026-12-25.json', import.meta.url), 'utf8')).cards,
  presets = list.filter((x: any) => x.preset != null);
assert.equal(list.length, 25);
for (const x of presets) {
  const { label, card } = PRESET_CARDS[x.preset],
    before = { ...copy(card), ten: { ...copy(card).ten, fouls: x.before } };
  assert.equal(label, x.label);
  assert.equal(card.ten.fouls, x.after);
  assert.ok(Math.abs(x.foulsPer36.newFormulaAfterRefit - x.foulsPer36.real) < 0.1);
  // An untouched copy in somebody's library takes it once; an edited one keeps every number it has.
  const row = { id: 'preset' + x.preset, card: copy(before) };
  assert.equal(upgradePresetCard(row), true, label);
  assert.deepEqual(row.card, copy(card));
  assert.equal(upgradePresetCard(row), false);
  for (const edit of [(c: any) => c.r.tp++, (c: any) => c.ten.crash++, (c: any) => c.pot++, (c: any) => c.ten.fouls++]) {
    const mine = { id: 'preset' + x.preset, card: copy(before) };
    edit(mine.card);
    const kept = copy(mine);
    upgradePresetCard(mine);
    assert.deepEqual(mine.card.ten.fouls, kept.card.ten.fouls, label + ': an edited card stays');
  }
}
// A league saved before with players who carry the prime Kawhi card: one as given, one with a style set by hand.
{
  const old: any = Game.create(909, [0]),
    [a, b] = old.state.rosters[0].slice(0, 2).map((id: number) => old.db.P[id]),
    card = copy(PRESET_CARDS[34].card);
  card.ten.fouls = 58;
  for (const p of [a, b]) {
    assert.equal(applyCard(p, card, old.db.C), '');
    p.cardPreset = 34;
  }
  b.tenLock = true;
  old.db.cardV = 7;
  const l: any = Game.load(copy(old.toSave())),
    [a2, b2] = [l.db.P[a.id], l.db.P[b.id]];
  assert.deepEqual([a2.ten.fouls, a2.tenBase.ten.fouls], [31, 31]);
  assert.equal(b2.ten.fouls, 58);
  assert.equal(l.db.cardV, 8);
}
console.log(
  `foulHabits: ok (real players' fouls ${cF.toFixed(2)}, turnovers ${cT.toFixed(2)} against life, assists off by ${missA.toFixed(2)}; ${presets.length} cards)`,
);
