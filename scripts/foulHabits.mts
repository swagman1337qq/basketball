// Who commits the fouls and turnovers (2026-12-25): position, age and stamina, not Defensive IQ (sim.ts foulWeight); a real
// player's own habits come from his last three seasons (realRoster.ts syncHabits); the ready-made cards' habits were fitted to
// their real rates again (playerCard.ts). Run: npx tsx scripts/foulHabits.mts
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Game } from '../src/engine/Game';
import { foulWeight } from '../src/engine/sim';
import { loadRealRoster, PAST_FIELDS, syncHabits } from '../src/engine/realRoster';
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
const R = await loadRealRoster(),
  g = newLeague(77, R),
  col = (k: string) => PAST_FIELDS.indexOf(k as any) + 4,
  real = new Map(
    R.players.map((h: any) => {
      let min = 0,
        pf = 0,
        tov = 0;
      for (const a of h.past || [])
        if (!a[2] && a[0] >= 2024) [min, pf, tov] = [min + +(a[col('min')] ?? 0), pf + +(a[col('pf')] ?? 0), tov + +(a[col('tov')] ?? 0)]; // prettier-ignore
      return [h.first + ' ' + h.last, { min, pf: (36 * pf) / min, tov: (36 * tov) / min }];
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
      const x = sum.get(g.db.P[id].name) ?? { min: 0, pf: 0, tov: 0 };
      sum.set(g.db.P[id].name, { min: x.min + b.min, pf: x.pf + b.pf, tov: x.tov + b.tov });
    }
}
const pairs = [...sum].map(([name, x]) => ({ name, x, r: real.get(name) as any })).filter(o => o.r?.min >= 1500 && o.x.min >= 600);
assert.ok(pairs.length > 180, pairs.length + ' regulars');
const cF = corr(pairs.map(o => [(36 * o.x.pf) / o.x.min, o.r.pf])),
  cT = corr(pairs.map(o => [(36 * o.x.tov) / o.x.min, o.r.tov]));
assert.ok(cF > 0.7, 'fouls against last seasons’: ' + cF.toFixed(2) + ' (.15 before)');
assert.ok(cT > 0.7, 'turnovers: ' + cT.toFixed(2) + ' (.61 before)');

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

// ── Ready-made cards ──
const list = JSON.parse(readFileSync(new URL('../docs/PLAYER_CARD_FOULS_2026-12-25.json', import.meta.url), 'utf8')).cards,
  copy = (x: any) => JSON.parse(JSON.stringify(x)),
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
console.log(`foulHabits: ok (real players' fouls ${cF.toFixed(2)}, turnovers ${cT.toFixed(2)} against life; ${presets.length} cards)`);
