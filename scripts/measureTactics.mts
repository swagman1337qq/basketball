// What "How we play" is worth in games (tactics.ts STYLE). In every game both teams play a random pace, offense, lineup and
// focus, set by hand (their coaching staffs run the rest, as always), in a league with real players and in three with
// generated ones. Each side's expected points per 100 possessions are then regressed on both sides' settings, with every
// team's own quality taken out.
//
//   npx tsx scripts/measureTactics.mts [seconds=60]            four workers; about 300 games a second in all
//   npx tsx scripts/measureTactics.mts [seconds] natural       without the part the engine adds for how well an offense suits
//                                                              the five on the floor: what each offense does by itself, for
//                                                              OFFENSE.own (`by` for a typical team, `per` for each standard
//                                                              deviation of what it leans on)
//   npx tsx scripts/measureTactics.mts solve a.json b.json …   several runs together (KEEP=<folder> keeps a run's files, SEED=1,
//                                                              2, … plays other games in other leagues)
//   npx tsx scripts/measureTactics.mts worth [seconds=60]      whole set-ups against leaving everything to the coaches: the same
//                                                              games once with each, in two real and two generated leagues (150
//                                                              seconds: ±.5 wins a season)
import { spawn } from 'child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { Game } from '../src/engine/Game';
import { loadRealRoster } from '../src/engine/realRoster';
import { mulberry32 } from '../src/engine/rng';
import { GameSim, NIGHT } from '../src/engine/sim';
import { bigMinutes, fitsOf, fitWord, LEANS, OFFENSE, offenseWorth, rotationLean, STYLE, type Tactics } from '../src/engine/tactics';

const [mode, ...args] = process.argv.slice(2),
  OPTS = STYLE.map(g => g.opts.map(o => o.v)),
  REF = [1, 0, 0, 0]; // Normal pace, a balanced offense, a normal lineup, a balanced focus

const SEED = +(process.env.SEED || 0),
  sum = (b: any, f: string) => Object.values(b).reduce((a: number, l: any) => a + (l[f] ?? 0), 0) as number,
  signed = (x: number, digits = 2) => (x >= 0 ? '+' : '') + x.toFixed(digits),
  rotationOf = (t: any) =>
    t.players
      .slice()
      .sort((a: any, b: any) => b.target - a.target)
      .slice(0, 8);
async function work(i: number, seconds: number, natural: boolean, out: string) {
  if (natural) Object.assign(OFFENSE, { gain: 0, cost: 0, own: Object.fromEntries(LEANS.map(o => [o, { by: 0, per: 0 }])) });
  NIGHT.touch = 0; // no hot and cold nights: less noise, the same averages
  const league = 20 + i + 4 * SEED;
  Math.random = mulberry32(league);
  const g: any = Game.create(league, [0], i === 0 ? { real: await loadRealRoster() } : {}),
    s = g.state,
    N = s.teams.length,
    sims = s.teams.map((t: any) => g.simTeam(s, t.tid)),
    lean = g.db.norms.lean;
  const about = sims.map((t: any) => {
    const rot = rotationOf(t),
      f = fitsOf(rot, bigMinutes(t.players));
    return {
      z: LEANS.map(o => Math.max(-2.5, Math.min(2.5, (rotationLean(o, rot) - lean[o][0]) / lean[o][1]))),
      worth: LEANS.map(o => offenseWorth(o, rot, lean)),
      lineup: OPTS[2].map(v => (f.lineup as any)[v]),
      focus: OPTS[3].map(v => (f.focus as any)[v]),
    };
  });
  const rnd = mulberry32(777000 + league),
    pick = () => OPTS.map(o => Math.floor(rnd() * o.length)),
    set = (v: number[]) => Object.fromEntries(STYLE.map((g, j) => [g.k, OPTS[j][v[j]]])),
    rows: number[][] = [],
    t0 = Date.now();
  while (Date.now() - t0 < seconds * 1000) {
    const h = Math.floor(rnd() * N);
    let a = Math.floor(rnd() * (N - 1));
    if (a >= h) a++;
    const vh = pick(),
      va = pick();
    Math.random = mulberry32((league * 1e7 + rows.length) >>> 0);
    const r: any = new GameSim({ ...sims[h], tactics: set(vh) }, { ...sims[a], tactics: set(va) }, { norms: g.db.norms }).run(),
      poss = (sum(r.home.box, 'onPO') + sum(r.away.box, 'onPO')) / 10;
    rows.push([h, a, 1, ...vh, ...va, (20 * sum(r.home.box, 'xF')) / poss], [a, h, 0, ...va, ...vh, (20 * sum(r.away.box, 'xF')) / poss]);
  }
  writeFileSync(out, JSON.stringify({ real: i === 0, N, about, rows }));
}

function solve(D: any[], label: string) {
  const T = D.reduce((a, d) => a + d.N, 0),
    names: string[] = [],
    at: Record<string, number> = {};
  const col = (n: string) => at[n] ?? ((at[n] = 2 * T + 1 + names.length), names.push(n), at[n]);
  // Columns: each team's attack and defense, home court, then the settings.
  const rows: { x: [number, number][]; y: number }[] = [];
  let base = 0;
  for (const d of D) {
    const mean = (f: (a: any) => number) => d.about.reduce((a: number, x: any) => a + f(x), 0) / d.N,
      m2 = OPTS[2].map((_, j) => mean(a => a.lineup[j])),
      m3 = OPTS[3].map((_, j) => mean(a => a.focus[j]));
    for (const r of d.rows) {
      const [o, e, home] = r,
        x: [number, number][] = [
          [base + o, 1],
          [T + base + e, 1],
          [2 * T, home],
        ];
      for (const [side, tid, k] of [
        ['for', o, 3],
        ['against', e, 7],
      ] as [string, number, number][])
        STYLE.forEach((g, j) => {
          const v = r[k + j];
          if (v === REF[j]) return;
          const n = side + ' ' + g.k + ' ' + OPTS[j][v];
          x.push([col(n), 1]);
          if (g.k === 'off') x.push([col(n + ' × its players'), d.about[tid].z[v - 1]]);
          if (g.k === 'lineup') x.push([col(n + ' × its number'), d.about[tid].lineup[v] - m2[v]]);
          if (g.k === 'focus') x.push([col(n + ' × its number'), d.about[tid].focus[v] - m3[v]]);
        });
      rows.push({ x, y: r[11] });
    }
    base += d.N;
  }
  const n = 2 * T + 1 + names.length,
    A = Array.from({ length: n }, () => new Float64Array(n)),
    b = new Float64Array(n),
    my = rows.reduce((a, r) => a + r.y, 0) / rows.length;
  for (const { x, y } of rows)
    for (const [i, v] of x) {
      b[i] += v * (y - my);
      for (const [j, w] of x) A[i][j] += v * w;
    }
  for (let i = 0; i < n; i++) A[i][i] += 1e-3;
  // Cholesky, then the coefficients and their margins.
  for (let j = 0; j < n; j++) {
    for (let k = 0; k < j; k++) if (A[j][k]) for (let i = j; i < n; i++) A[i][j] -= A[i][k] * A[j][k];
    const d = Math.sqrt(A[j][j]);
    for (let i = j; i < n; i++) A[i][j] /= d;
  }
  const back = (v: Float64Array) => {
    const y = Float64Array.from(v);
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < i; k++) y[i] -= A[i][k] * y[k];
      y[i] /= A[i][i];
    }
    for (let i = n - 1; i >= 0; i--) {
      for (let k = i + 1; k < n; k++) y[i] -= A[k][i] * y[k];
      y[i] /= A[i][i];
    }
    return y;
  };
  const c = back(b),
    s2 = rows.reduce((a, r) => a + (r.y - my - r.x.reduce((q, [i, v]) => q + c[i] * v, 0)) ** 2, 0) / (rows.length - n);
  // Worth = what it adds to your points less what it adds to theirs.
  const both = (name: string) => {
    const i = at['for ' + name],
      j = at['against ' + name],
      e = new Float64Array(n);
    if (i != null) e[i] = 1;
    if (j != null) e[j] = -1;
    const w = back(e);
    return [(c[i] ?? 0) - (c[j] ?? 0), Math.sqrt(s2 * w.reduce((a, v, q) => a + v * e[q], 0)), c[i] ?? 0, c[j] ?? 0];
  };
  console.log(
    `\n${label}: ${rows.length / 2} games; points per 100 possessions against the plain option (what it adds to yours less what it adds to theirs)\n`,
  );
  const says = (v: number) => D.reduce((a, d) => a + d.about.reduce((b: number, x: any) => b + x.lineup[v], 0), 0) / T;
  STYLE.forEach((g, j) =>
    OPTS[j].forEach((v, k) => {
      if (k === REF[j]) return;
      const [w, se, o, d] = both(g.k + ' ' + v),
        per = g.k === 'pace' ? null : both(g.k + ' ' + v + (g.k === 'off' ? ' × its players' : ' × its number'));
      console.log(
        `${g.label.padEnd(8)} ${v.padEnd(14)} for a typical team ${signed(w)} ±${se.toFixed(2)}${g.k === 'lineup' ? `, its number says ${signed(says(k))}` : ''} (yours ${signed(o)}, theirs ${signed(d)})` +
          (per
            ? `   ${g.k === 'off' ? 'each sd of its players' : 'each point of its number'} ${signed(per[0])} ±${per[1].toFixed(2)}`
            : ''),
      );
    }),
  );
}

// Whole set-ups against leaving all four to the coaches: every game is played once with each, from the same dice.
async function workWorth(league: number, seconds: number, real: boolean, out: string) {
  NIGHT.touch = 0;
  Math.random = mulberry32(league);
  const g: any = Game.create(league, [0], real ? { real: await loadRealRoster() } : {}),
    s = g.state,
    sims = s.teams.map((t: any) => g.simTeam(s, t.tid)),
    N = sims.length;
  const byWorth = (o: Record<string, number>) => Object.keys(o).sort((a, b) => o[b] - o[a]);
  const sets: Record<string, Tactics>[] = sims.map((t: any) => {
    const rot = rotationOf(t),
      off = Object.fromEntries(['Balanced', ...LEANS].map(o => [o, offenseWorth(o as any, rot, g.db.norms.lean)])),
      lineup = fitsOf(rot, bigMinutes(t.players)).lineup as Record<string, number>,
      [o, l] = [byWorth(off), byWorth(lineup)],
      good: any = {};
    if (fitWord(off[o[0]]) === 'good fit') good.off = o[0];
    if (fitWord(lineup[l[0]]) === 'good fit') good.lineup = l[0];
    return {
      'the coaches': {},
      'best offense and lineup': { off: o[0], lineup: l[0] },
      'only what the box calls a good fit': good,
      'worst offense and lineup': { off: o.at(-1), lineup: l.at(-1) },
      'everything plain': { pace: 'Normal', off: 'Balanced', lineup: 'Normal', focus: 'Balanced' },
    } as any;
  });
  const res: Record<string, number[][]> = Object.fromEntries(Object.keys(sets[0]).map(n => [n, []])),
    rnd = mulberry32(league * 31),
    t0 = Date.now();
  for (let i = 0; Date.now() - t0 < seconds * 1000; i++) {
    const me = Math.floor(rnd() * N);
    let opp = Math.floor(rnd() * (N - 1));
    if (opp >= me) opp++;
    for (const n in res) {
      Math.random = mulberry32((league * 1e6 + i) >>> 0);
      const mine = { ...sims[me], tactics: sets[me][n] },
        r: any = new GameSim(...((i % 2 ? [sims[opp], mine] : [mine, sims[opp]]) as [any, any]), { norms: g.db.norms }).run(),
        [us, them] = i % 2 ? [r.away, r.home] : [r.home, r.away],
        poss = (sum(us.box, 'onPO') + sum(them.box, 'onPO')) / 10;
      res[n].push([(20 * (sum(us.box, 'xF') - sum(them.box, 'xF'))) / poss, us.pts > them.pts ? 82 : 0]);
    }
  }
  writeFileSync(out, JSON.stringify({ real, res }));
}
const reportWorth = (files: string[]) => {
  const D = files.map(f => JSON.parse(readFileSync(f, 'utf8')));
  for (const [label, some] of [
    ['Real players', D.filter(d => d.real)],
    ['Generated players', D.filter(d => !d.real)],
    ['All leagues', D],
  ] as [string, any[]][]) {
    console.log(
      `\n${label}: ${some.reduce((a, d) => a + d.res['the coaches'].length, 0)} games with each, against leaving all four to the coaches`,
    );
    for (const n in some[0].res) {
      if (n === 'the coaches') continue;
      const gap = [0, 1].map(j => {
        const v = some.flatMap(d => d.res[n].map((x: number[], i: number) => x[j] - d.res['the coaches'][i][j])),
          m = v.reduce((a: number, x: number) => a + x, 0) / v.length;
        return [m, Math.sqrt(v.reduce((a: number, x: number) => a + (x - m) ** 2, 0)) / v.length];
      });
      console.log(
        `${n.padEnd(36)} ${signed(gap[0][0])} ±${gap[0][1].toFixed(2)} points per 100 possessions, ${signed(gap[1][0], 1)} ±${gap[1][1].toFixed(1)} wins a season`,
      );
    }
  }
};

const report = (files: string[]) => {
  const D = files.map(f => JSON.parse(readFileSync(f, 'utf8')));
  solve(D, 'All leagues');
  for (const real of [true, false]) {
    const some = D.filter(d => d.real === real);
    if (some.length && some.length < D.length) solve(some, real ? 'Real players' : 'Generated players');
  }
};
if (mode === 'solve') report(args);
else if (mode === 'worker') await work(+args[0], +args[1], args[2] === 'natural', args[3]);
else if (mode === 'worthWorker') await workWorth([11, 12, 41, 42][+args[0]] + 100 * SEED, +args[1], +args[0] < 2, args[3]);
else {
  const dir = process.env.KEEP || mkdtempSync(join(tmpdir(), 'tactics-')),
    worth = mode === 'worth',
    seconds = String(+((worth ? args[0] : mode) || 60) || 60),
    files = [0, 1, 2, 3].map(i => join(dir, `${worth ? 'worth-' : ''}${SEED}-${i}.json`)),
    call = (i: number) => [worth ? 'worthWorker' : 'worker', String(i), seconds, (!worth && args[0]) || '-', files[i]];
  await Promise.all(
    files.map(
      (_, i) =>
        new Promise<void>((ok, no) =>
          spawn(process.execPath, [...process.execArgv, process.argv[1], ...call(i)], { stdio: 'inherit' }).on('exit', code =>
            code ? no(new Error('worker ' + i + ' failed')) : ok(),
          ),
        ),
    ),
  );
  (worth ? reportWorth : report)(files);
}
