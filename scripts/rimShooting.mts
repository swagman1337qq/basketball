// Shooting at the rim (2026-12-26): a new league starts at the NBA's level, with real players or without, and isn't "corrected"
// from a season it never played; the league and its stars make as many of their shots at the rim, and dunk as many of them, as
// in the NBA; and leagues and cards from before that keep playing the way they did.
// Run: npx tsx scripts/rimShooting.mts
import assert from 'node:assert/strict';
import { newLeague } from './lib/headless.mts';
import { Game } from '../src/engine/Game';
import { finisherPct, withBody } from '../src/engine/finishing';
import { applyCard, modernCard, PRESET_CARDS } from '../src/engine/playerCard';
import { loadRealRoster } from '../src/engine/realRoster';
import { mulberry32 } from '../src/engine/rng';
import { GameSim } from '../src/engine/sim';
import { dunkPlayed } from '../src/engine/tendencies';

const real = newLeague(5, await loadRealRoster()),
  gen = newLeague(6);
const byName = (g: any, name: string) => (Object.values(g.db.P) as any[]).find(p => p.name === name);

// A new league's level is the measured one. (A league of real players used to be corrected from their real 2025–26 season as if
// it had been played here: 3 points off everybody's shooting at the rim and a third more shots there.)
const start = { rim: -0.026, mid: -0.008, c3: -0.012, atb: -0.011 };
assert.deepEqual(real.db.norms.adj, start);
assert.deepEqual(gen.db.norms.adj, { rim: 0, mid: 0, c3: 0, atb: 0 });
for (const g of [real, gen]) {
  assert.deepEqual(g.db.norms.zoneM, { rim: 1, mid: 1, c3: 1, atb: 1 });
  assert.deepEqual([g.db.norms.paceM, g.db.norms.ftM, g.db.norms.tovM], [1, 1, 1]);
}

// Exhibition games. Makes are counted by each shot's own chance, so a few hundred games say enough.
interface Tally {
  p: any;
  n: number;
  made: number;
  dunks: number;
  dunkMade: number;
}
function play(g: any, games: number, seed: number) {
  const s = g.state,
    T = s.teams.map((t: any) => g.simTeam(s, t.tid)),
    by = new Map<number, Tally>();
  T.forEach((t: any) => t.players.forEach((p: any) => by.set(p.id, { p, n: 0, made: 0, dunks: 0, dunkMade: 0 })));
  let pts = 0;
  const onShot = (e: any) => {
    if (e.zone !== 'rim') return;
    const o = by.get(e.shooterId)!,
      made = e.probability;
    // A fouled shot only counts as an attempt when it goes in, as in the box score.
    o.n += e.fouled ? made : 1;
    o.made += made;
    if (e.technique !== 'dunk') return;
    o.dunks += e.fouled ? made : 1;
    o.dunkMade += made;
  };
  for (let i = 0; i < games; i++) {
    Math.random = mulberry32(seed * 100003 + i * 7 + 1);
    const a = i % T.length,
      b = (a + 1 + ((Math.floor(i / T.length) + seed * 7) % (T.length - 1))) % T.length,
      r: any = new GameSim(T[a], T[b], { norms: g.db.norms, onShot }).run();
    pts += r.home.pts + r.away.pts;
  }
  return { by, pts: pts / games / 2 };
}
const sum = (rows: Tally[]) =>
  rows.reduce((a, x) => ({ n: a.n + x.n, made: a.made + x.made, dunks: a.dunks + x.dunks, dunkMade: a.dunkMade + x.dunkMade }), {
    n: 0,
    made: 0,
    dunks: 0,
    dunkMade: 0,
  });
const say: string[] = [];
const within = (what: string, v: number, lo: number, hi: number) => assert.ok(v >= lo && v <= hi, `${what}: ${v.toFixed(3)}`);
const played: Record<string, ReturnType<typeof play>> = {};
for (const [name, g] of [
  ['real', real],
  ['generated', gen],
] as const) {
  const r = (played[name] = play(g, 300, 3)),
    rows = [...r.by.values()],
    all = sum(rows),
    group = (k: string) => sum(rows.filter(x => x.p.grp === k)),
    [G, W, B] = ['G', 'W', 'B'].map(k => group(k).dunks / group(k).n);
  within(name + ' points', r.pts, 108, 121);
  within(name + ' rim percentage (NBA .67)', all.made / all.n, 0.645, 0.7);
  within(name + ' dunks made (NBA .89)', all.dunkMade / all.dunks, 0.86, 0.94);
  // Of the shots at the rim: guards, wings and big men (NBA .10, .22, .33; the league .22, and it was .13 here).
  within(name + ' dunk share', all.dunks / all.n, 0.17, 0.27);
  within(name + ' guards', G, 0.05, 0.17);
  within(name + ' wings', W, 0.12, 0.28);
  within(name + ' big men', B, 0.21, 0.42);
  say.push(
    `${name} ${r.pts.toFixed(1)} points, rim ${(100 * (all.made / all.n)).toFixed(1)}%, dunks ${((100 * all.dunks) / all.n).toFixed(0)}% of it`,
  );
}

// The biggest scorers at the rim finish like themselves (real life, 2023–26: Antetokounmpo .76, Wembanyama .71, Davis .72), and
// a style's dunk share is the share he dunks (Antetokounmpo 39%, Gilgeous-Alexander 6%).
const of = (name: string) => played.real.by.get(byName(real, name).id)!;
for (const [name, lo] of [
  ['Giannis Antetokounmpo', 0.7],
  ['Victor Wembanyama', 0.66],
  ['Anthony Davis', 0.67],
] as const) {
  const o = of(name);
  assert.ok(o.n > 60, `${name} ${o.n.toFixed(0)} shots`);
  within(name, o.made / o.n, lo, 0.82);
}
for (const name of ['Giannis Antetokounmpo', 'Shai Gilgeous-Alexander', 'Rudy Gobert']) {
  const o = of(name);
  within(name + ' dunk share', o.dunks / o.n - byName(real, name).ten.dunk / 100, -0.12, 0.12);
}

// Who gets the shots doesn't depend on how often a player dunks: his finishing for that is read off a curve of its own.
const body = (r: any) => ({ hIn: 81, ape: 5, hgt: 58, jmp: 60, stre: 60, lay: 60, ins: 60, fg: 50, ...r });
within('finisher, Dunks 40', finisherPct(body({ dnk: 40 })), 0.575, 0.625);
assert.ok(finisherPct(body({ dnk: 80 })) > finisherPct(body({ dnk: 40 })) + 0.06);

// Leagues from before: a real player keeps his real dunk share (it comes true now), a card's player takes the card's real one,
// a frozen style keeps the dunks it really played, everybody else reads today's; the wrong first-season level goes.
const star = byName(real, 'Giannis Antetokounmpo').id,
  [, holder, frozen] = (real.state.rosters[3] as number[]).map(id => real.db.P[id]);
assert.equal(applyCard(holder, PRESET_CARDS[7].card, {}), ''); // Dwight Howard's
holder.cardPreset = 7;
holder.tenBase.ten.dunk = holder.ten.dunk = 70; // what that card had
delete holder.tenBase.load;
delete frozen.rl;
frozen.tenLock = true;
frozen.ten.dunk = 60;
const was = { star: real.db.P[star].ten.dunk, frozen: dunkPlayed(60, withBody(frozen)) };
delete real.db.P[star].tenBase.load;
real.db.P[star].tenBase.natural.dunk = 80; // the old measure of the same body
Object.assign(real.db.norms, {
  adj: { rim: -0.027, mid: -0.02, c3: 0, atb: 0.001 },
  adjFrom: 2026,
  paceM: 1.009,
  zoneM: { rim: 1.28, mid: 0.79, c3: 1, atb: 1 },
});
real.db.rimV = 2;
const save = () => JSON.parse(JSON.stringify(real.toSave())),
  up: any = Game.load(save());
assert.deepEqual(up.db.norms.adj, start);
assert.deepEqual(up.db.norms.zoneM, { rim: 1, mid: 1, c3: 1, atb: 1 });
assert.equal(up.db.driftFrom, undefined, 'no games yet: next season is corrected from this one');
assert.equal(up.db.P[frozen.id].ten.dunk, was.frozen);
assert.ok(was.frozen < 55);
assert.ok(Math.abs(up.db.P[holder.id].ten.dunk - PRESET_CARDS[7].card.ten.dunk) < 1.5, `card ${up.db.P[holder.id].ten.dunk}`);
within('an old real style', up.db.P[star].ten.dunk, was.star * 0.75, was.star * 1.35);
const again: any = Game.load(JSON.parse(JSON.stringify(up.toSave())));
for (const id of [star, holder.id, frozen.id]) assert.equal(again.db.P[id].ten.dunk, up.db.P[id].ten.dunk, 'read once');
// A first season played in part at the old level says nothing about today's: next season starts from the same level again.
real.state.teams.forEach((t: any, i: number) => ((t.w = i % 9), (t.l = 8 - (i % 9))));
const mid: any = Game.load(save());
assert.equal(mid.db.driftFrom, 2028);
assert.deepEqual(mid.leagueDrift(2027, mid.db.norms).adj, start);
// A generated league in a later season keeps what it has learned, less what every league now starts with.
Object.assign(gen.db.norms, { adj: { rim: 0.05, mid: -0.02, c3: 0.004, atb: 0.01 }, adjFrom: 2026 });
gen.db.firstSeason = 2025;
gen.db.rimV = 2;
const later: any = Game.load(JSON.parse(JSON.stringify(gen.toSave())));
assert.deepEqual(later.db.norms.adj, { rim: 0.002, mid: -0.003, c3: 0.002, atb: 0.002 });

// A card saved before is read as the share it really played, once; today's cards say what they mean.
const mine = { ...structuredClone(PRESET_CARDS[7].card), card: 1, ten: { ...PRESET_CARDS[7].card.ten, dunk: 70 } },
  read = modernCard(mine);
assert.equal(read.card, 2);
assert.equal(read.ten.dunk, dunkPlayed(70, withBody(mine)));
assert.equal(modernCard(read), read);
assert.ok(PRESET_CARDS.every((x: any) => x.card.card === 2));
console.log('rim shooting ok: ' + say.join('; '));
