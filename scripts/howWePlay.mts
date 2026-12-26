// "How we play" (2026-12-26): four settings on the Roster page instead of the Tactics page's nine. The coaches decide until
// you pick; what you pick reaches the games and nothing else of theirs changes; the best offense depends on the players, in
// real and in generated leagues; and older saves keep what their GM had set himself.
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { BELIEF, beliefs, bestOffense, gamePlan, liveTactics } from '../src/engine/coach';
import { Game } from '../src/engine/Game';
import { loadRealRoster } from '../src/engine/realRoster';
import { lineupMinutes } from '../src/engine/rotation';
import { mulberry32 } from '../src/engine/rng';
import { GameSim } from '../src/engine/sim';
import {
  fitWord,
  LEANS,
  OFFENSE,
  offenseWorth,
  rotationLean,
  STYLE,
  STYLE_KEYS,
  styleWorth,
  TAC_DEFAULT,
  tacticEffects,
  tacticReps,
} from '../src/engine/tactics';

Math.random = mulberry32(2612);
const g: any = Game.create(2612, [0]),
  s = () => g.state,
  me = s().me,
  own = (t: any) => g.setState((st: any) => g.clubPatch(st, me, { tactics: t }));

// 1. A new league: nothing is set, so everything is the coaches' call.
assert.deepEqual(g.clubOf(s(), me).tactics, {}, 'a new GM has set nothing');
assert.deepEqual(g.effTactics(s(), me), g.coachTactics(s(), me));
assert.deepEqual(STYLE_KEYS, ['pace', 'off', 'lineup', 'focus']);
for (const group of STYLE) assert.equal(new Set(group.opts.map(o => o.v)).size, group.opts.length);

// 2. What you set reaches the game, against any opponent, and the rest stays theirs.
const mine: any = { pace: 'Slow', off: 'Threes', lineup: 'Two big men', focus: 'Offense first' };
own(mine);
assert.deepEqual(g.effTactics(s(), me), { ...g.coachTactics(s(), me), ...mine });
const us = { ...g.simTeam(s(), me), coach: 1 };
assert.deepEqual(us.tactics, mine);
let readsDefense = 0;
for (const t of s().teams) {
  if (t.tid === me) continue;
  const sim: any = new GameSim(us, g.simTeam(s(), t.tid), { norms: g.db.norms }),
    { base, notes } = sim.plan.home;
  for (const k of STYLE_KEYS) assert.equal(base[k], mine[k], k + ' stays as you set it against ' + t.abbr);
  assert.ok(!notes.some((n: string) => /game down|the pace|Went small|two bigs/.test(n)), 'no note about a call that is yours: ' + notes);
  if (base.def !== g.coachTactics(s(), me).def || base.reb !== g.coachTactics(s(), me).reb || sim.plan.home.junk) readsDefense++;
}
assert.ok(readsDefense > 0, 'the staff still prepares for the opponent');
// One setting alone leaves the other three with the staff, who do make their reads.
own({ off: 'Inside' });
const paces = new Set<string>(),
  one = { ...g.simTeam(s(), me), coach: 1 };
for (const t of s().teams)
  if (t.tid !== me) {
    const plan = gamePlan(one.players, g.simTeam(s(), t.tid).players, 1, { norms: g.db.norms, own: one.tactics });
    assert.equal(plan.base.off, 'Inside');
    paces.add(plan.base.pace);
  }
assert.ok(paces.size > 1, 'an unset pace follows the opponent: ' + [...paces]);

// 3. The end of a game is the staff's, whatever pace you set.
const late = (q: number, t: number, lead: number) =>
  liveTactics(
    gamePlan(us.players, us.players, 1, { norms: g.db.norms, own: { pace: 'Slow' } }),
    { q, t, lead, oppOn: us.players.slice(0, 5), oppBox: () => ({ tpm: 0, tpa: 0, rm: 0, ra: 0 }), ftPct: () => 0.8 },
    { cp: -1, def: null },
    1,
  ).pace;
assert.equal(late(2, 400, -15), 'Slow');
assert.equal(late(4, 200, -15), 'Very fast', 'down 15 late');
assert.equal(late(4, 200, 15), 'Very slow', 'up 15 late');

// 4. Lineup: one big man at a time, or two together, as long as the men it needs have minutes. The plan moves up to six
// minutes a man; before, small ball sat a star center and two big men played a team's only two for 43 minutes each.
const men = (...xs: [string, number, any?][]) => xs.map(([grp, target, more]) => ({ grp, target, ...more })),
  total = (xs: number[]) => xs.reduce((a, b) => a + b, 0),
  threeBigs = men(['G', 36], ['W', 32], ['B', 38], ['B', 33], ['W', 28], ['G', 24], ['B', 21], ['W', 16], ['G', 12], ['B', 0]),
  twoBigs = men(['G', 38], ['W', 35], ['G', 32], ['B', 30], ['W', 28], ['W', 24], ['W', 18], ['B', 14], ['G', 14], ['G', 7]);
assert.deepEqual(lineupMinutes(threeBigs, 'Normal'), [36, 32, 38, 33, 28, 24, 21, 16, 12, 0]);
const smallBall = lineupMinutes(threeBigs, 'Small ball');
assert.equal(smallBall[2], 38, 'small ball leaves the best big man his minutes');
assert.ok(smallBall[6] === 0 && smallBall[3] < 33, 'and takes them from the last ones');
const bothBigs = lineupMinutes(twoBigs, 'Two big men');
assert.deepEqual([bothBigs[3], bothBigs[7]], [36, 20], 'with two big men each plays six minutes more, not all night');
assert.ok(bothBigs[0] > 37 && bothBigs[9] < 6, 'and the smallest roles make room');
for (const [plan, t] of [
  [threeBigs, smallBall],
  [twoBigs, bothBigs],
] as const) {
  assert.ok(Math.abs(total(t) - total(plan.map(m => m.target))) < 1e-6, 'nobody’s minutes get lost');
  t.forEach((m, k) => assert.ok(m <= plan[k].target + 6 + 1e-9 && m >= 0 && (plan[k].target > 0 || m === 0), 'at most six more'));
}
const byHand = lineupMinutes(
  men(['B', 30, { manual: true }], ['B', 14, { limit: 18 }], ['W', 40], ['G', 40], ['G', 40], ['W', 38]),
  'Two big men',
);
assert.equal(byHand[0], 30, 'minutes you set by hand stay');
assert.ok(Math.abs(byHand[1] - 18) < 1e-9, 'and so does the limit of a man on his way back from an injury');

const played = (lineup: string) => {
  let big = 0,
    all = 0,
    past = 0,
    extra = 0;
  for (const t of s().teams) {
    const T = { ...g.simTeam(s(), t.tid), tactics: { lineup } } as any,
      min: Record<number, number> = {};
    for (let i = 0; i < 6; i++) {
      Math.random = mulberry32(100 + i);
      const box: any = new GameSim(T, g.simTeam(s(), (t.tid + 1 + i) % s().teams.length), { norms: g.db.norms }).run().home.box;
      for (const p of T.players) min[p.id] = (min[p.id] ?? 0) + box[p.id].min / 6;
    }
    for (const p of T.players) {
      all += min[p.id];
      if (p.grp === 'B') big += min[p.id];
      if (p.target > 0) past = Math.max(past, min[p.id] - p.target);
      else extra += min[p.id] / s().teams.length;
    }
  }
  return { bigs: (5 * big) / all, past, extra };
};
const small = played('Small ball'),
  normal = played('Normal'),
  two = played('Two big men');
for (const [n, x] of Object.entries({ 'small ball': small, normal, 'two big men': two }))
  console.log(
    `${n}: ${x.bigs.toFixed(2)} big men on the floor, nobody more than ${x.past.toFixed(1)} minutes past his plan, ${x.extra.toFixed(1)} for men outside it`,
  );
assert.ok(small.bigs <= 1.3 && two.bigs >= 1.7, 'the styles show on the floor');
assert.ok(normal.bigs > small.bigs + 0.2 && normal.bigs < two.bigs - 0.1, 'normal is in between: ' + normal.bigs);
for (const x of [small, two]) {
  assert.ok(x.past < 15, 'no style plays a man far past his minutes: ' + x.past);
  assert.ok(x.extra < normal.extra + 4, 'or empties the bench: ' + x.extra);
}
// Your minutes on the Roster page follow the style you pick.
own({ lineup: 'Two big men' });
const withTwo = g.minutesPlan(s(), me);
own({ lineup: 'Small ball' });
const withOne = g.minutesPlan(s(), me),
  bigMen = (m: any) =>
    total(
      s()
        .rosters[me].filter((id: number) => g.db.P[id].grp === 'B')
        .map((id: number) => m[id] ?? 0),
    );
assert.ok(bigMen(withTwo) > bigMen(withOne), 'the minutes you see follow the lineup: ' + bigMen(withTwo) + ' and ' + bigMen(withOne));
own({});

// 5. An offense gets better with the players it leans on, and only that one does.
const five = g.simTeam(s(), 3).players.slice(0, 5),
  pct = (off: string, on: any[]) =>
    tacticEffects({ ...TAC_DEFAULT, off } as any, TAC_DEFAULT, on, g.simTeam(s(), 4).players.slice(0, 5), () => 1, g.db.norms.lean).pct.mid;
const better = (keys: string[]) => five.map((p: any) => ({ ...p, r: { ...p.r, ...Object.fromEntries(keys.map(k => [k, p.r[k] + 8])) } }));
for (const [off, keys] of [
  ['Ball movement', ['pss', 'oiq']],
  ['Pick and roll', ['drb', 'pss', 'fg', 'dnk', 'lay']],
  ['Threes', ['tp']],
  ['Inside', ['ins', 'stre']],
] as const)
  assert.ok(pct(off, better([...keys])) > pct(off, five) + 0.002, off + ' is better with better ' + keys);
assert.equal(pct('Balanced', better(['tp', 'ins', 'pss', 'oiq'])), pct('Balanced', five), 'a balanced offense asks for nothing');
assert.ok(Math.abs(pct('Threes', better(['ins', 'stre', 'pss'])) - pct('Threes', five)) < 1e-9, 'threes only care about shooting');

// 6. No offense is best for everybody, in either kind of league: the coaches use at least four, and every one suits some
// teams and doesn't suit others. The coaches choose sensibly, but by what they believe in too, so a GM can do a little better.
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length,
  spread = (q: number) => Math.sqrt(mean(Array.from({ length: 600 }, (_, id) => beliefs({ id, q }).Threes ** 2)));
assert.deepEqual(beliefs({ id: 7, q: 0.6 }), beliefs({ id: 7, q: 0.6 }), 'a coach keeps his beliefs');
assert.notDeepEqual(beliefs({ id: 7, q: 0.6 }), beliefs({ id: 8, q: 0.6 }), 'and has his own');
assert.ok(Math.abs(spread(0.6) / BELIEF - 1) < 0.15 && spread(0.9) < spread(0.5) * 0.3, 'a better coach misjudges less');
for (const o of [...LEANS, 'Small ball', 'Two big men'])
  assert.ok(
    Math.abs(mean(Array.from({ length: 3000 }, (_, id) => beliefs({ id, q: 0.6 })[o]))) < 0.06 * BELIEF,
    'and none is everybody’s favorite: ' + o,
  );
for (const real of [false, true]) {
  const use: Record<string, number> = {},
    good: Record<string, number> = {},
    poor: Record<string, number> = {},
    lost: number[] = [], // what the coaches' choice is short of the best one, in points per 100 possessions
    sense: number[] = []; // and what it is worth beyond an offense picked blindly
  const lineups: Record<string, number> = {};
  let teams = 0,
    same = 0;
  for (const seed of real ? [31] : [32, 33, 34]) {
    Math.random = mulberry32(seed);
    const l: any = Game.create(seed, [0], real ? { real: await loadRealRoster() } : {}),
      st = l.state;
    for (const t of st.teams) {
      teams++;
      const { top, bigs48 } = l.rotationNow(st, t.tid),
        worth = styleWorth(top, l.db.norms.lean, bigs48),
        off = l.coachTactics(st, t.tid).off;
      use[off] = (use[off] || 0) + 1;
      const all = [0, ...LEANS.map(o => worth.off![o])],
        got = offenseWorth(off, top, l.db.norms.lean);
      assert.ok(Math.abs(offenseWorth(bestOffense(top, l.db.norms.lean), top, l.db.norms.lean) - Math.max(...all)) < 1e-9);
      lost.push(Math.max(...all) - got);
      sense.push(got - mean(all));
      const sim: any = new GameSim(l.simTeam(st, t.tid), l.simTeam(st, (t.tid + 1) % st.teams.length), { norms: l.db.norms });
      if (sim.plan.home.base.off === off) same++;
      const lineup = l.coachTactics(st, t.tid).lineup;
      lineups[lineup] = (lineups[lineup] || 0) + 1;
      assert.ok(worth.lineup![lineup] >= -0.3, 'no coach plays a lineup that clearly hurts: ' + lineup + ' ' + worth.lineup![lineup]);
      for (const o of [...LEANS, 'Small ball', 'Two big men']) {
        const w = fitWord((worth.off as any)[o] ?? (worth.lineup as any)[o]);
        if (w === 'good fit') good[o] = (good[o] || 0) + 1;
        if (w === 'poor fit') poor[o] = (poor[o] || 0) + 1;
      }
    }
  }
  console.log(real ? 'real players:' : 'generated players:', use, lineups, 'good', good, 'poor', poor);
  console.log(`  the coaches' choice: ${mean(lost).toFixed(2)} short of the best, ${mean(sense).toFixed(2)} better than a blind one`);
  assert.ok(mean(lost) > 0.12 && mean(lost) < 0.65, 'a GM who picks well does a little better: ' + mean(lost));
  assert.ok(mean(sense) > 0.08, 'the coaches know their players: ' + mean(sense));
  assert.ok(same >= teams * 0.9, 'what the box says is what they play: ' + same + ' of ' + teams);
  assert.ok(
    Object.values(use).every(n => n <= teams * 0.45),
    'no offense is most teams’ best: ' + JSON.stringify(use),
  );
  assert.ok(Object.keys(use).length >= 4, 'at least four offenses are played');
  for (const o of LEANS) {
    assert.ok(good[o] >= teams * 0.05 && good[o] <= teams * 0.5, o + ' is a good fit for some: ' + good[o]);
    assert.ok(poor[o] >= teams * 0.05 && poor[o] <= teams * 0.55, o + ' is a poor fit for some: ' + poor[o]);
  }
}
assert.ok(OFFENSE.gain >= 0.5 && OFFENSE.gain <= 0.8, 'one offense never decides a season');

// 7. Practice follows what you play.
own({ off: 'Threes' });
assert.ok(tacticReps(g.effTactics(s(), me)).tp > 0);
own({ off: 'Inside' });
assert.ok(tacticReps(g.effTactics(s(), me)).ins > 0);

// 8. Saves from before: what the GM had set himself stays (as the nearest option), the coaches take the rest.
const old = {
  pace: 'Seven seconds or less',
  off: 'Pace and space',
  lineup: 'Twin towers',
  focus: 'Defense first',
  def: 'Drop',
  press: 'Off',
  reb: 'Balanced',
  foul: 'Normal',
  clutch: 'Motion',
};
const reopen = (club: any, state: any = {}, other?: any) => {
  own({});
  const data = structuredClone(g.toSave()),
    st = data.state as any;
  // (toSave may pack the state: put the old fields where load() reads them)
  Object.assign(st, club, state);
  if (other) {
    st.managed = [me, 5];
    st.clubs = { ...(st.clubs || {}), 5: { ...(st.clubs?.[5] || {}), ...other } };
  }
  return Game.load(data) as any;
};
const situ = { lead: { pace: 'Slow' }, trail: { pace: 'Fast' } };
for (const [label, club, want] of [
  [
    'you controlled everything',
    { tactics: old, tacMode: 'manual', situ },
    { pace: 'Fast', off: 'Threes', lineup: 'Two big men', focus: 'Defense first' },
  ],
  ['you had picked some', { tactics: old, tacMode: 'mix', tacAI: { off: false, def: false }, situ }, { off: 'Threes' }],
  ['the staff ran it all', { tactics: old, tacMode: 'ai' }, {}],
  ['before there was a mode', { tactics: old }, {}],
] as const) {
  const l = reopen(club);
  assert.deepEqual(l.clubOf(l.state, me).tactics, want, label);
  for (const k of ['tacMode', 'tacAI', 'situ']) assert.ok(!(k in l.state), k + ' is gone (' + label + ')');
  assert.deepEqual(Game.load(l.toSave() as any).state.tactics, want, label + ', saved and opened again');
}
// Easy mode's automatic tactics become the coaches'; another team you run keeps its own; and the page that is gone opens Roster.
const easy = reopen(
  { tactics: old, tacMode: 'manual' },
  { easy: { lineup: true, tactics: true }, screen: 'tactics' },
  { tactics: { ...old, off: 'Post-up' }, tacMode: 'manual' },
);
assert.deepEqual(easy.state.tactics, {}, 'the easy setting meant: let the staff do it');
assert.ok(!('tactics' in easy.state.easy) && easy.state.easy.lineup, 'and only that easy setting is gone');
assert.equal(easy.state.screen, 'roster');
const twoTeams = reopen({ tactics: old, tacMode: 'ai' }, {}, { tactics: { ...old, off: 'Post-up' }, tacMode: 'manual' });
assert.deepEqual(twoTeams.state.clubs[5].tactics, { pace: 'Fast', off: 'Inside', lineup: 'Two big men', focus: 'Defense first' });
assert.deepEqual(twoTeams.state.tactics, {});
// A league that has no numbers yet for what an offense needs gets them from its own teams.
const before = structuredClone(g.db.norms);
delete g.db.norms.lean;
const lean = (Game.load(g.toSave() as any) as any).db.norms.lean;
g.db.norms = before;
for (const o of LEANS) assert.ok(lean[o][0] > 30 && lean[o][1] > 1, o + ' ' + lean[o]);
assert.ok(Number.isFinite(rotationLean('Inside', g.topEight(s(), me))));

// 9. The box: four menus, the staff's call in each, your own choice selected, and a word on what suits these players.
await mkdir('.review', { recursive: true });
const dir = await mkdtemp(resolve('.review/how-we-play-'));
try {
  const outfile = resolve(dir, 'box.mjs');
  await build({
    stdin: {
      contents: `export { HowWePlay } from './src/ui/screens/HowWePlay'; export { FocusPreview } from './src/ui/screens/DevelopmentScreen';`,
      resolveDir: process.cwd(),
    },
    outfile,
    bundle: true,
    platform: 'node',
    format: 'esm',
    packages: 'external',
    jsx: 'automatic',
    loader: { '.png': 'dataurl', '.webp': 'dataurl', '.css': 'empty' },
  });
  const { HowWePlay, FocusPreview } = await import(pathToFileURL(outfile).href);
  own({ off: 'Inside' });
  const html = renderToStaticMarkup(createElement(HowWePlay, { vm: { ctx: { gm: g, s: s() } }, tid: me })),
    staff = g.coachTactics(s(), me);
  assert.equal(html.match(/<select/g)!.length, 4);
  for (const k of STYLE_KEYS) assert.ok(html.includes('Coach decides (' + staff[k] + ')'), k);
  assert.match(html, /<option value="Inside" selected="">/);
  const words = LEANS.map(o => fitWord(offenseWorth(o, g.topEight(s(), me), g.db.norms.lean))).filter(Boolean);
  assert.ok(words.length > 0 && words.every(w => html.includes(' · ' + w)), 'the box says what suits them: ' + words);
  // The training preview moved to the Development page: a young player grows, and a veteran's bars add up to a loss.
  const P = g.db.P,
    all = (Object.values(s().rosters).flat() as number[]).map(id => P[id]).sort((a, b) => a.age - b.age),
    preview = (p: any) =>
      renderToStaticMarkup(
        createElement(FocusPreview, {
          vm: { ctx: { gm: g, s: s() }, devRows: [{ id: p.id, name: p.name, age: p.age, ovr: p.ovr, focus: 'Shooting' }] },
        }),
      );
  const young = all.find(p => p.age <= 21 && p.pot > p.ovr + 8),
    old = all.findLast(p => p.age >= 34);
  assert.match(preview(young), /Expected \+0\.\d*[1-9]\d* overall per month/);
  assert.match(preview(old), /Expected −0\.\d*[1-9]\d* overall per month/);
  assert.equal(preview(young).match(/ per month"/g)!.length, 19, 'a bar for each skill');
  assert.match(preview(young), /<option value="Shooting" selected="">Shooting \(now\)<\/option>/);
} finally {
  await rm(dir, { recursive: true, force: true });
}
console.log('howWePlay: ok');
