// Turn fit.json (fit.mts) into the overall's tables: rating shares (sum exactly 100), Feel weight, wingspan per point; each
// group's offset re-centred on fresh leagues so its average overall stays; how many overalls move; a few named builds.
// Args: fit.json [specs.json [out.json ...]] (with the swap results: worth per overall point before and after)
import { readFileSync } from 'node:fs';
import { newLeague } from '../lib/headless.mts';
import { OVR_W, FEEL_W, OVR_ADJ, WNG_W, overallWith, ovrWeights } from '../../src/engine/ratings';
import { applyCard } from '../../src/engine/playerCard';
const fit = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const specs: any[] = process.argv[3] ? JSON.parse(readFileSync(process.argv[3], 'utf8')) : [];
const W2: any = {},
  F2: any = {},
  L2: any = {};
// BLEND=G:0.5,W:1,B:1: the re-fit's share per group, the rest today's weights (per point of overall, then back to shares).
const BL: Record<string, number> = Object.fromEntries(
  (process.env.BLEND || 'G:1,W:1,B:1').split(',').map(x => [x.split(':')[0], +x.split(':')[1]]),
);
for (const g of ['G', 'W', 'B']) {
  const keys = Object.keys(OVR_W[g]),
    a = BL[g] ?? 1,
    Fn = fit[g].F,
    Fc = FEEL_W[g];
  const per = (k: string) => a * (fit[g].W[k] / (100 + Fn)) + (1 - a) * (OVR_W[g][k] / (100 + Fc));
  const f = a * (Fn / (100 + Fn)) + (1 - a) * (Fc / (100 + Fc)),
    Sr = keys.reduce((t, k) => t + per(k), 0);
  const w: Record<string, number> = Object.fromEntries(keys.map(k => [k, +((100 * per(k)) / Sr).toFixed(1)]));
  const diff = +(100 - keys.reduce((t, k) => t + w[k], 0)).toFixed(1),
    top = keys.reduce((m, k) => (w[k] > w[m] ? k : m), keys[0]);
  w[top] = +(w[top] + diff).toFixed(1);
  W2[g] = w;
  F2[g] = +((100 * f) / Sr).toFixed(1);
  L2[g] = +(a * fit[g].WNG + (1 - a) * WNG_W[g]).toFixed(3);
}
const oldW = ovrWeights();
const P: any[] = [];
let probe: any;
for (const seed of [91, 92, 93]) {
  const g: any = newLeague(seed);
  probe ??= { g, p: g.db.P[g.state.rosters[0][0]] };
  for (const p of Object.values(g.db.P) as any[]) if (p?.r && ['G', 'W', 'B'].includes(p.grp) && !p.retired) P.push(p);
}
const A2: any = {};
for (const g of ['G', 'W', 'B']) {
  const ps = P.filter(p => p.grp === g),
    m = ps.reduce((a, p) => a + overallWith(p, { W: W2, F: F2, A: OVR_ADJ, D: 1, L: L2 }) - overallWith(p, oldW), 0) / ps.length;
  A2[g] = +(OVR_ADJ[g] + m).toFixed(2);
}
const newW = { W: W2, F: F2, A: A2, D: 1, L: L2 };
console.log('OVR_W', JSON.stringify(W2));
console.log('FEEL_W', JSON.stringify(F2), 'was', JSON.stringify(FEEL_W));
console.log('OVR_ADJ', JSON.stringify(A2), 'was', JSON.stringify(OVR_ADJ));
console.log('WNG_W', JSON.stringify(L2), 'was', JSON.stringify(WNG_W));
for (const g of ['G', 'W', 'B']) {
  const ps = P.filter(p => p.grp === g),
    d = ps.map(p => Math.round(overallWith(p, newW)) - Math.round(overallWith(p, oldW)));
  const top = ps.filter(p => overallWith(p, oldW) >= 60),
    dt = top.map(p => overallWith(p, newW) - overallWith(p, oldW));
  const hist: Record<string, number> = {};
  d.forEach(x => (hist[x] = (hist[x] || 0) + 1));
  const ab = d.map(Math.abs).sort((a, b) => a - b);
  console.log(
    `${g}: ${ps.length} players; overall moves ${JSON.stringify(hist)}; median |move| ${ab[ab.length >> 1]}, 95th ${ab[Math.floor(ab.length * 0.95)]}; 60+ players mean ${(dt.reduce((a, b) => a + b, 0) / dt.length).toFixed(2)}`,
  );
}
// Named builds: the swap-test archetypes, old vs new overall.
for (const s of specs.filter(s => s.kind !== 'league')) {
  const p = structuredClone(probe.p);
  applyCard(p, s.card, probe.g.db.C);
  console.log(`  ${s.id.padEnd(16)} ${overallWith(p, oldW).toFixed(1)} → ${overallWith(p, newW).toFixed(1)}`);
}
// Worth per overall point in the swap test (league players), today's overall and the new one, per group.
if (process.argv[4]) {
  const rows: any[] = process.argv.slice(4).flatMap(f => JSON.parse(readFileSync(f, 'utf8')));
  for (const g of ['G', 'W', 'B']) {
    const pts = specs
      .filter(s => s.kind === 'league' && s.grp === g)
      .map(s => {
        const rs = rows.filter(r => r.id === s.id),
          p = structuredClone(probe.p);
        applyCard(p, s.card, probe.g.db.C);
        return {
          v: rs.reduce((a, r) => a + r.m, 0) / rs.reduce((a, r) => a + r.n, 0),
          o: overallWith(p, oldW),
          n: overallWith(p, newW),
          grp: p.grp,
        };
      })
      .filter(d => d.grp === g);
    const sl = (k: 'o' | 'n') => {
      const mx = pts.reduce((a, d) => a + d[k], 0) / pts.length,
        my = pts.reduce((a, d) => a + d.v, 0) / pts.length;
      return [
        pts.reduce((a, d) => a + (d[k] - mx) * (d.v - my), 0) / pts.reduce((a, d) => a + (d[k] - mx) ** 2, 0),
        Math.sqrt(pts.reduce((a, d) => a + (d[k] - mx) ** 2, 0) / pts.length),
      ];
    };
    const [so, sdo] = sl('o'),
      [sn, sdn] = sl('n');
    console.log(
      `${g}: worth per overall point ${so.toFixed(3)} → ${sn.toFixed(3)}; overall spread (sd) ${sdo.toFixed(2)} → ${sdn.toFixed(2)} (${pts.length} players)`,
    );
  }
}
