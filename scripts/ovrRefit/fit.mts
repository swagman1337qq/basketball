// Overall re-fit from the whole-player swap test. For each position group: worth (team net per 100 with him in the
// starting spot) regressed on his ratings (Dunks through dunkEff), Feel and wingspan rating, anchored to the per-rating
// values measured by nudges (ratingValues.json): ridge toward that prior, its strength chosen by 10-fold cross-validation.
// Args: specs.json values.json out1.json [out2.json ...]
import { readFileSync, writeFileSync } from 'node:fs';
import { Game } from '../../src/engine/Game';
import { applyCard } from '../../src/engine/playerCard';
import { OVR_W, FEEL_W, OVR_ADJ, WNG_W, dunkEff, wngRating, ovrExact } from '../../src/engine/ratings';
const [, , specFile, valFile, ...outs] = process.argv;
const specs: any[] = JSON.parse(readFileSync(specFile, 'utf8'));
const VAL = JSON.parse(readFileSync(valFile, 'utf8')).values;
const rows: any[] = outs.flatMap(f => JSON.parse(readFileSync(f, 'utf8')));
const g: any = Game.create(101, [0]),
  probe = g.db.P[g.state.rosters[0][0]];
const K = Object.keys(OVR_W.G);
// CONTROLS=1: personality, poise and age as controls (not part of the overall; league players have them, the builds don't).
const CTRL = [
  ...(process.env.CONTROLS
    ? [
        'poise',
        'age',
        'alpha',
        'touches',
        'volatile',
        'flashy',
        'streaky',
        'padder',
        'clutch',
        'fearless',
        'heat',
        'villain',
        'selfish',
        'pro',
        'team',
      ]
    : []),
  ...(process.env.HINGE ? process.env.HINGE.split(',').map(h => 'h:' + h) : []),
]; // HINGE=tp:40,...: how far a rating is below a level, as a control
const NX = K.length + 2; // rating, Feel and wingspan features (the controls come after)
const data = specs
  .map(s => {
    const rs = rows.filter(r => r.id === s.id);
    if (!rs.length) return null;
    const n = rs.reduce((a, r) => a + r.n, 0),
      m = rs.reduce((a, r) => a + r.m, 0),
      m2 = rs.reduce((a, r) => a + r.m2, 0);
    const p = structuredClone(probe);
    applyCard(p, s.card, g.db.C);
    const pe = s.card.pers || {};
    const x = [
      ...K.map(k => (k === 'dnk' ? dunkEff(p.r[k]) : p.r[k])),
      p.intg?.feel ?? 50,
      wngRating(p),
      ...CTRL.map(f =>
        f === 'poise'
          ? (s.card.intg?.poise ?? 50)
          : f === 'age'
            ? (s.card.age ?? 27)
            : f.startsWith('h:')
              ? Math.max(0, +f.split(':')[2] - p.r[f.split(':')[1]])
              : pe[f]
                ? 1
                : 0,
      ),
    ];
    return { id: s.id, kind: s.kind, grp: p.grp, ovr: ovrExact(p), x, v: m / n, se: Math.sqrt((m2 / n - (m / n) ** 2) / n) };
  })
  .filter(Boolean) as any[];
const FEAT = [...K, 'feel', 'wing', ...CTRL];
function solve(A: number[][], b: number[]) {
  // Gaussian elimination
  const n = b.length,
    M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let pv = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[pv][c])) pv = r;
    [M[c], M[pv]] = [M[pv], M[c]];
    for (let r = 0; r < n; r++)
      if (r !== c) {
        const f = M[r][c] / M[c][c];
        for (let j = c; j <= n; j++) M[r][j] -= f * M[c][j];
      }
  }
  return M.map((r, i) => r[n] / r[i]);
}
// Ridge toward a prior: min Σ(y − a − x·β)² + λ Σ ((β − β0)/scale)². Features centred; intercept free.
function ridge(X: number[][], y: number[], b0: number[], lam: number, sc: number[], w: number[] = X.map(() => 1)) {
  const p = b0.length,
    sw = w.reduce((a, v) => a + v, 0),
    mx = Array.from({ length: p }, (_, j) => X.reduce((a, r, i) => a + w[i] * r[j], 0) / sw),
    my = y.reduce((a, v, i) => a + w[i] * v, 0) / sw;
  const A = Array.from({ length: p }, () => Array(p).fill(0)),
    b = Array(p).fill(0);
  X.forEach((r, i) => {
    const xc = r.map((v, j) => v - mx[j]),
      yc = y[i] - my;
    for (let a = 0; a < p; a++) {
      b[a] += w[i] * xc[a] * yc;
      for (let c = 0; c < p; c++) A[a][c] += w[i] * xc[a] * xc[c];
    }
  });
  for (let a = 0; a < p; a++) {
    A[a][a] += lam / sc[a] ** 2;
    b[a] += (lam * b0[a]) / sc[a] ** 2;
  }
  const beta = solve(A, b),
    a0 = my - beta.reduce((s, v, j) => s + v * mx[j], 0);
  return { beta, a0, pred: (r: number[]) => a0 + r.reduce((s, v, j) => s + v * beta[j], 0) };
}
const result: any = {};
for (const G of ['G', 'W', 'B']) {
  const D = data.filter(d => d.grp === G);
  if (D.length < 30) continue;
  const W = OVR_W[G],
    F = FEEL_W[G],
    T = 100 + F;
  // Prior (overall points per rating point): the nudge values as shares, 1% floor (as measureOvr combine), Feel the same;
  // wingspan keeps today's WNG_W.
  const v = [...K.map(k => VAL[G][k][0]), VAL[G].feel[0]],
    tot = v.reduce((a, x) => a + Math.max(0, x), 0),
    floor = (0.01 * tot) / 0.79;
  const vv = v.map(x => Math.max(floor, x)),
    S = vv.slice(0, K.length).reduce((a, x) => a + x, 0);
  const share = vv.map(x => (100 * x) / S),
    Tp = 100 + share[K.length];
  const priorO = [...share.map(x => x / Tp), WNG_W[G], ...CTRL.map(() => 0)]; // per point, in overall units
  const priorOvr = (x: number[]) => x.reduce((a, xi, j) => a + xi * priorO[j], 0);
  const curO = [...K.map(k => W[k] / T), F / T, WNG_W[G], ...CTRL.map(() => 0)];
  const curOvr = (x: number[]) => x.reduce((a, xi, j) => a + xi * curO[j], 0);
  // Scale: worth per overall point (prior overall).
  const y = D.map(d => d.v),
    X = D.map(d => d.x),
    wt = D.map(d => (d.kind === 'league' ? 1 : +(process.env.AW || 1)));
  const lin = (f: (x: number[]) => number) => {
    const z = X.map(f),
      mz = z.reduce((a, b) => a + b, 0) / z.length,
      my = y.reduce((a, b) => a + b, 0) / y.length;
    const s = z.reduce((a, zi, i) => a + (zi - mz) * (y[i] - my), 0) / z.reduce((a, zi) => a + (zi - mz) ** 2, 0);
    return { s, a: my - s * mz, pred: (x: number[]) => my + s * (f(x) - mz) };
  };
  const Lp = lin(priorOvr);
  let Lc = lin(curOvr);
  const b0 = priorO.map(x => x * Lp.s);
  const sd = FEAT.map((_, j) => {
    const m = X.reduce((a, r) => a + r[j], 0) / X.length;
    return Math.sqrt(X.reduce((a, r) => a + (r[j] - m) ** 2, 0) / X.length) || 1;
  });
  const sc = sd.map((s, j) => ((process.env.FIX || '').split(',').includes(FEAT[j]) ? 1e-4 : 1) / s); // penalise in standard-deviation units of each feature (FIXWING: wingspan held at today's WNG_W)
  // 10-fold CV over λ.
  const folds = D.map((_, i) => (i * 7919) % 10);
  const cv = (fn: (tr: number[]) => (x: number[]) => number) => {
    let e = 0;
    for (let f = 0; f < 10; f++) {
      const tr = D.map((_, i) => i).filter(i => folds[i] !== f),
        te = D.map((_, i) => i).filter(i => folds[i] === f);
      const pr = fn(tr);
      for (const i of te) if (D[i].kind === 'league') e += (y[i] - pr(X[i])) ** 2;
    }
    return e / D.filter(d => d.kind === 'league').length;
  };
  const lamCV = (lam: number) =>
    cv(
      tr =>
        ridge(
          tr.map(i => X[i]),
          tr.map(i => y[i]),
          b0,
          lam,
          sc,
          tr.map(i => wt[i]),
        ).pred,
    );
  const lams = [0.3, 1, 3, 10, 30, 100, 300, 1000, 3000, 10000, 1e5];
  const errs = lams.map(lamCV),
    best = process.env.LAM ? +process.env.LAM : lams[errs.indexOf(Math.min(...errs))];
  const noise = D.reduce((a, d) => a + d.se ** 2, 0) / D.length;
  // The current overall (with the same controls), fitted on the same folds.
  const xc = (x: number[]) => [curOvr(x), ...x.slice(NX)],
    scC = [1, ...CTRL.map(() => 1e3)];
  const eCur = cv(tr => {
    const f = ridge(
      tr.map(i => xc(X[i])),
      tr.map(i => y[i]),
      scC.map(() => 0),
      1e-9,
      scC,
    );
    return (x: number[]) => f.pred(xc(x));
  });
  // Blends of the re-fit and today's overall, cross-validated the same way (the re-fit's rating part, today's overall
  // scaled on the training folds, mixed; then worth on the mix and the controls).
  const blendCV = (al: number) =>
    cv(tr => {
      const r = ridge(
        tr.map(i => X[i]),
        tr.map(i => y[i]),
        b0,
        best,
        sc,
        tr.map(i => wt[i]),
      );
      const c = ridge(
        tr.map(i => xc(X[i])),
        tr.map(i => y[i]),
        scC.map(() => 0),
        1e-9,
        scC,
      );
      const z = (x: number[]) => al * x.slice(0, NX).reduce((a, v, j) => a + v * r.beta[j], 0) + (1 - al) * c.beta[0] * curOvr(x);
      const f = ridge(
        tr.map(i => [z(X[i]), ...X[i].slice(NX)]),
        tr.map(i => y[i]),
        scC.map(() => 0),
        1e-9,
        scC,
      );
      return (x: number[]) => f.pred([z(x), ...x.slice(NX)]);
    });
  console.log(`   blends (re-fit share: CV error)`, [0, 0.25, 0.5, 0.75, 1].map(a => `${a}: ${blendCV(a).toFixed(3)}`).join(', '));
  const fit = ridge(X, y, b0, best, sc, wt);
  if (CTRL.length) {
    // take the controls' fitted effects out of worth, for the comparisons below
    const mc = CTRL.map((_, j) => X.reduce((a, r) => a + r[NX + j], 0) / X.length);
    y.forEach((_, i) => {
      y[i] -= CTRL.reduce((a, _c, j) => a + fit.beta[NX + j] * (X[i][NX + j] - mc[j]), 0);
    });
    Lc = lin(curOvr);
    console.log(`   controls (net per 100 per point / if set):`, CTRL.map((c, j) => `${c} ${fit.beta[NX + j].toFixed(2)}`).join(', '));
  }
  // Back to the overall's form: rating shares (sum 100), Feel weight, wingspan per point.
  const bR = fit.beta.slice(0, K.length),
    bF = fit.beta[K.length],
    bW = fit.beta[K.length + 1];
  const tR = bR.reduce((a, x) => a + Math.max(0, x), 0),
    fl = (0.01 * tR) / 0.79,
    bRf = bR.map(x => Math.max(fl, x)),
    SR = bRf.reduce((a, x) => a + x, 0);
  const newW = Object.fromEntries(K.map((k, j) => [k, +(Math.round(((100 * bRf[j]) / SR) * 2) / 2).toFixed(1)]));
  const newF = +((100 * Math.max(0, bF)) / SR).toFixed(1);
  // Worth per overall point: the rating and Feel weights are an average (their per-point parts add up to 1).
  const slope = SR + Math.max(0, bF);
  const wngPer = +(Math.max(0, bW) / slope).toFixed(3);
  result[G] = {
    n: D.length,
    lambda: best,
    cv: Object.fromEntries(lams.map((l, i) => [l, +errs[i].toFixed(3)])),
    cvCurrent: +eCur.toFixed(3),
    noise: +noise.toFixed(3),
    slopeCurrent: +Lc.s.toFixed(3),
    W: newW,
    F: newF,
    WNG: wngPer,
    beta: Object.fromEntries(FEAT.map((k, j) => [k, +fit.beta[j].toFixed(4)])),
    prior: Object.fromEntries(FEAT.map((k, j) => [k, +b0[j].toFixed(4)])),
  };
  console.log(
    `${G}: ${D.length} players; λ ${best}; CV error ${Math.min(...errs).toFixed(3)} (current overall ${eCur.toFixed(3)}, noise ${noise.toFixed(3)})`,
  );
  console.log(
    '   new shares',
    JSON.stringify(newW),
    'feel',
    newF,
    'wing/pt',
    wngPer,
    '| now',
    JSON.stringify(W),
    'feel',
    F,
    'wing',
    WNG_W[G],
  );
  // Archetype residuals under the current overall and the re-fit.
  const newO = [...K.map(k => newW[k] / (100 + newF)), newF / (100 + newF), wngPer, ...CTRL.map(() => 0)],
    newOvr = (x: number[]) => x.reduce((a, xi, j) => a + xi * newO[j], 0);
  const Ln = lin(newOvr);
  const kinds = [...new Set(D.map(d => d.kind))].filter(k => k !== 'league');
  for (const k of kinds) {
    const A = D.filter(d => d.kind === k);
    const rc = A.reduce((a, d) => a + (d.v - Lc.pred(d.x)), 0) / A.length / Lc.s,
      rn = A.reduce((a, d) => a + (d.v - Ln.pred(d.x)), 0) / A.length / Ln.s;
    console.log(
      `   ${k.padEnd(12)} plays like overall ${rc >= 0 ? '+' : ''}${rc.toFixed(1)} now, ${rn >= 0 ? '+' : ''}${rn.toFixed(1)} re-fit`,
    );
  }
}
writeFileSync(specFile.replace(/specs\.json$/, 'fit.json'), JSON.stringify(result, null, 1));
