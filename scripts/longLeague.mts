// `npm run test:long` (2026-12-05): one seeded league over many seasons (default 12, about 15 minutes), checking that it
// stays healthy over decades: enough good players (the count of 60+ players over the last third of the run), AI teams
// still trading, draft steals that happen but stay rare (no second-round or undrafted superstar), and a save that
// grows slowly. Args: --seed N --seasons N. Exits 1 if anything is outside its band.
import { newLeague, offseason, playRegular } from './lib/headless.mts';

const arg = (k: string, d: number) => {
  const i = process.argv.indexOf('--' + k);
  return i > 0 ? +process.argv[i + 1] : d;
};
const SEED = arg('seed', 13),
  N = arg('seasons', 12);
const BANDS = {
  p60: [40, 65], // players rated 60+ on opening night, averaged over the last third of the run (the starting league has ~50)
  trades: [15, 55], // trades a season, averaged (about 18–28 in a long league)
  lateSteals: [1, 40], // second-rounders and undrafted players who reached 55+ (role players and better)
  lateStars: [0, 1], // ... and 70+ (a superstar from there should be extremely rare)
  mbPerSeason: [0, 0.75], // save growth a season after the first
};
const g: any = newLeague(SEED);
g.setState({ gmSetup: false });
const seen = new Set<string>(),
  key = (e: any) => e.day + '|' + e.text;
(g.state.lgLog || []).forEach((e: any) => e.type === 'Trade' && seen.add(key(e)));
const p60: number[] = [],
  trades: number[] = [],
  size: number[] = [];
const t0 = Date.now();
for (let k = 0; k < N; k++) {
  const ids = [...(Object.values(g.state.rosters).flat() as number[]), ...(g.state.fa || [])];
  p60.push(ids.filter(id => g.db.P[id]?.ovr >= 60).length);
  await playRegular(g);
  offseason(g);
  let n = 0;
  for (const e of g.state.lgLog || []) if (e.type === 'Trade' && !seen.has(key(e))) (seen.add(key(e)), n++);
  trades.push(n);
  size.push(JSON.stringify(g.toSave()).length / 1e6);
  console.log('season ' + (k + 1) + '/' + N + ': 60+ ' + p60[k] + ', trades ' + n + ', save ' + size[k].toFixed(2) + ' MB');
}
const P = Object.values(g.db.P) as any[],
  Y0 = g.Y - N,
  peak = (p: any) =>
    Math.max(p.retired ? 0 : p.ovr, ...Object.values(p.rh || {}).map((h: any) => h?.o?.ovrI ?? Math.round(h?.o?.ovr ?? 0)));
const late = P.filter(p => !p.gone && p.draft != null && p.draft > Y0 && p.draft <= g.Y - 4 && (!p.dr || p.dr.rd === 2)).map(peak);
const avg = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
const got = {
  p60: avg(p60.slice(-Math.max(1, Math.round(N / 3)))),
  trades: avg(trades),
  lateSteals: late.filter(v => v >= 55).length,
  lateStars: late.filter(v => v >= 70).length,
  mbPerSeason: (size[size.length - 1] - size[0]) / Math.max(1, N - 1),
};
let bad = 0;
for (const [k, [lo, hi]] of Object.entries(BANDS)) {
  const v = (got as any)[k],
    ok = v >= lo && v <= hi;
  if (!ok) bad++;
  console.log((ok ? 'ok   ' : 'FAIL ') + k.padEnd(12) + String(+v.toFixed(2)).padStart(7) + '   band ' + lo + '–' + hi);
}
console.log(
  (bad ? 'FAIL: ' + bad + ' outside the bands' : 'PASS') +
    ' · seed ' +
    SEED +
    ', ' +
    N +
    ' seasons in ' +
    ((Date.now() - t0) / 60000).toFixed(1) +
    ' min',
);
process.exit(bad ? 1 : 0);
