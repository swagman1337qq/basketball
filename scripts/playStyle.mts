// The sentence and the two shares at the top of Playing style (engine/playStyle.ts, 2026-12-27) say what a player does in games:
// his usage rate and his assist rate next to the teammates he has, against a stretch of simulated games; the real stars, rim
// runners, prospects and players without a team; the God Mode editor's way back from a usage rate to the setting that gives it.
// Run: npx tsx scripts/playStyle.mts
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { clr, newLeague, rostered } from './lib/headless.mts';
import { seasonAdvanced } from '../src/engine/advanced';
import { classStats } from '../src/engine/amateurStats';
import { HIGH, leansOf, LOW, partAt, partOf, partPlayed, roleOf, styleLine, usageFor, type Part } from '../src/engine/playStyle';
import { loadRealRoster } from '../src/engine/realRoster';
import { CRE_TEN, typShare, ZONE_TEN } from '../src/engine/tendencies';
import { PlayingStyle } from '../src/ui/PlayingStyle';

const real: any = newLeague(5, await loadRealRoster()),
  gen: any = newLeague(6);
const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
const cor = (a: number[], b: number[]) => {
  const x = mean(a),
    y = mean(b),
    s = (f: (i: number) => number) => a.reduce((t, _, i) => t + f(i), 0);
  return s(i => (a[i] - x) * (b[i] - y)) / Math.sqrt(s(i => (a[i] - x) ** 2) * s(i => (b[i] - y) ** 2));
};
const within = (what: string, v: number, lo: number, hi: number) => assert.ok(v >= lo && v <= hi, `${what}: ${v.toFixed(2)}`);

// ── Opening day, by name: what they are for their teams ──
const byName = (name: string) => (Object.values(real.db.P) as any[]).find(p => p.name === name),
  line = (g: any, p: any) => styleLine(p, partOf(g, p));
for (const name of ['Nikola Jokić', 'Shai Gilgeous-Alexander', 'Luka Dončić', 'Giannis Antetokounmpo', 'Cade Cunningham', 'Jalen Brunson'])
  assert.match(line(real, byName(name)), /^A ball-dominant scorer and creator/, name);
for (const name of ['James Harden', 'Karl-Anthony Towns', 'Stephen Curry', 'Kevin Durant', 'LeBron James', 'Donovan Mitchell'])
  assert.doesNotMatch(line(real, byName(name)), /low-usage|rarely shoots/, name);
for (const name of ['Rudy Gobert', 'Walker Kessler']) assert.match(line(real, byName(name)), /^A low-usage finisher/, name);

// ── What the words claim ──
for (const g of [real, gen])
  for (const p of rostered(g)) {
    const part = partOf(g, p),
      say = roleOf(part, p.ten),
      t = p.ten,
      jumpers = t.mid + t.c3 + t.atb;
    assert.ok(part.usg > 3 && part.usg < 45 && part.ast >= 0 && part.ast < 70, `${p.name}: ${part.usg} / ${part.ast}`);
    assert.equal(/low-usage|rarely shoots/.test(say), part.usg < LOW.usg, p.name + ': ' + say);
    assert.equal(/volume|ball-dominant/.test(say), part.usg >= HIGH.usg, p.name + ': ' + say);
    if (/spot-up shooter/.test(say)) assert.ok(jumpers >= 50 && t.cns >= 45, p.name + ' takes spot-up jumpers');
    if (/finisher/.test(say)) assert.ok(jumpers < 50, p.name + ' finishes inside');
    assert.ok(!/undefined|NaN/.test(styleLine(p, part)) && leansOf(t).length <= 3, p.name);
  }
// "Heavy on" a kind of shot: at least 8 of every 100 shots, and more than is typical.
{
  const t: any = { ftr: 50, usage: 50, dom: 50 };
  ZONE_TEN.forEach(k => (t[k] = typShare(k)));
  CRE_TEN.forEach(k => (t[k] = typShare(k)));
  assert.deepEqual(leansOf(t), [], 'typical in everything: nothing to say');
  const rim = { ...t, ra: 75, paint: 17, mid: 6, c3: 1, atb: 1, cns: 20, pullup: 20, step: 35, fade: 25 };
  assert.deepEqual(leansOf(rim), ['shots at the rim'], 'eight jumpers in 100 shots, whatever kind, are no habit');
  assert.deepEqual(leansOf({ ...t, ftr: 90 }), ['trips to the line']);
}

// ── Another setting, another part; and back from a usage rate to its setting ──
for (const g of [real, gen])
  for (const p of rostered(g)
    .sort((a, b) => b.ovr - a.ovr)
    .slice(0, 60)) {
    const at = partAt(g, p),
      lo = at(2).usg,
      hi = at(98).usg;
    assert.ok(hi - lo > 5, `${p.name} can go from ${lo.toFixed(1)} to ${hi.toFixed(1)}`);
    within(p.name + ', his own setting', at(p.ten.usage).usg - at().usg, -0.01, 0.01);
    for (const x of [0.25, 0.5, 0.75]) {
      const want = lo + x * (hi - lo);
      within(`${p.name} at ${want.toFixed(1)}%`, at(usageFor(at, want)).usg, want - 0.15, want + 0.15);
    }
  }

// ── Without a team ──
for (const g of [real, gen]) {
  const P = g.db.P,
    ids: number[] = g.db.cls[g.Y],
    board = [...ids].sort((a, b) => P[b].ovr - P[a].ovr).slice(0, 25),
    lines = classStats(g, g.Y, ids);
  // A prospect: what he does for his college or club.
  let few = 0;
  for (const id of board) {
    const last = lines[id]?.filter((l: any) => l.gp >= 5).at(-1),
      part = partOf(g, P[id]);
    if (last) assert.equal(part.usg, last.adv.usgp, P[id].name + ': his season');
    if (part.usg < LOW.usg) few++;
  }
  assert.ok(few <= 6, `${few} of the 25 best prospects read "low-usage"`);
  // A free agent, and a card in the editor (its id is no player's): among typical NBA players, never next to somebody's teammates.
  const p = rostered(g).sort((a, b) => b.ovr - a.ovr)[20],
    free = Object.values(P).find((q: any) => q.r && !q.cls && !q.retired && g.tidOf(g.state.rosters, q.id) < 0) as any;
  if (free) within('a free agent', partOf(g, free).usg, 5, 35);
  const card = (id: number) => partOf(g, { ...p, id });
  assert.deepEqual(card(0), card(p.id), 'a copy of him reads the same whatever its id');
}

// ── Against games ──
const say: string[] = [];
for (const [name, g] of [
  ['real players', real],
  ['generated players', gen],
] as const) {
  const home: Record<number, number> = {};
  for (const k in g.state.rosters) g.state.rosters[k].forEach((id: number) => (home[id] = +k));
  const t0 = performance.now(),
    all = rostered(g).map(p => partOf(g, p)),
    ms = (performance.now() - t0) / all.length;
  assert.ok(ms < 8, `${ms.toFixed(1)} ms a player`);
  for (let i = 0; i < 60 && g.state.day < 36; i++) {
    clr(g);
    await g.sim(36 - g.state.day);
  }
  const rows: { said: Part; did: Part }[] = [];
  for (const p of rostered(g)) {
    const t = g.seasonTotals(p, g.Y);
    if (t && t.gp >= 10 && t.min / t.gp >= 16 && home[p.id] === g.tidOf(g.state.rosters, p.id))
      rows.push({ said: partOf(g, p), did: partPlayed(g, p)! });
  }
  assert.ok(rows.length > 150, `${rows.length} players to compare`);
  const read = (k: keyof Part) => [
      cor(
        rows.map(r => r.said[k]),
        rows.map(r => r.did[k]),
      ),
      mean(rows.map(r => Math.abs(r.said[k] - r.did[k]))),
    ],
    [cu, mu] = read('usg'),
    [ca, ma] = read('ast');
  say.push(
    `${name}: usage within ${mu.toFixed(1)} points of ${rows.length} players' games (r ${cu.toFixed(2)}), assist rate ${ma.toFixed(1)} (r ${ca.toFixed(2)})`,
  );
  within(name + ', usage: match', cu, 0.86, 1);
  within(name + ', usage: miss', mu, 0, 2.6);
  within(name + ', assists: match', ca, 0.86, 1);
  within(name + ', assists: miss', ma, 0, 3.6);
}

// ── The profile shows the same numbers ──
{
  const p = byName('Giannis Antetokounmpo'),
    part = partOf(real, p),
    did = partPlayed(real, p)!,
    html = renderToStaticMarkup(createElement(PlayingStyle, { p, gm: real })).replace(/<!-- -->/g, '');
  assert.ok(html.includes(Math.round(part.usg) + '% of plays') && html.includes(Math.round(part.ast) + '% of baskets'), 'his two shares');
  assert.ok(
    html.includes('this season ' + Math.round(did.usg) + '%') && html.includes('this season ' + Math.round(did.ast) + '%'),
    'and this season',
  );
  assert.ok(html.includes(roleOf(part, p.ten)), 'his sentence');
  // His assist rate this season is the one on the Stats tab.
  within('assist rate, against the Stats tab', did.ast - seasonAdvanced(real, real.state, real.Y).byPid[p.id].astp, -0.01, 0.01);
}
console.log('PASS: Playing style says what a player does in games. ' + say.join('; ') + '.');
