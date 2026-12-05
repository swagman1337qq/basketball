import assert from 'node:assert/strict';
import { Game } from '../src/engine/Game';
import { computeAwards } from '../src/engine/awards';
import { mulberry32 } from '../src/engine/rng';

Math.random = mulberry32(20401204);
const original: any = Game.create(20401204, [0], { spectate: true }).toSave();
const scenarios = [
  { label: 'delayed debut', draft: 2042, yos0: 0, prior: [], eligible: true },
  { label: 'ordinary rookie', draft: 2047, yos0: 0, prior: [], eligible: true },
  {
    label: 'playoff rows do not use regular-season rookie eligibility',
    draft: 2047,
    yos0: 0,
    prior: [{ season: 2047, gp: 3, po: true }],
    eligible: true,
  },
  { label: 'current-season traded player remains a rookie', draft: 2047, yos0: 0, prior: [{ season: 2048, gp: 3 }], eligible: true },
  { label: 'zero-game rows do not use rookie eligibility', draft: 2047, yos0: 0, prior: [{ season: 2047, gp: 0 }], eligible: true },
  { label: 'prior regular-season appearance', draft: 2047, yos0: 0, prior: [{ season: 2047, gp: 1 }], eligible: false },
  { label: 'prehistory service is retained', draft: 2047, yos0: 8, prior: [], eligible: false },
  { label: 'legacy initial veteran without yos0', draft: 2020, yos0: undefined, prior: [], eligible: false },
  { label: 'legacy later draft without yos0', draft: 2042, yos0: undefined, prior: [], eligible: true },
];
let failures = 0;
for (const c of scenarios) {
  const g: any = Game.load(structuredClone(original)),
    Y = 2048,
    pid = g.state.rosters[0][0],
    p = g.db.P[pid];
  p.draft = c.draft;
  p.yos0 = c.yos0;
  delete p.cls;
  p.stats = [
    ...c.prior.map(r => ({ ...r, tid: 0, min: (r.gp || 0) * 10 })),
    {
      season: Y,
      tid: 0,
      gp: 77,
      gs: 77,
      min: 77 * 17.5,
      pts: 711,
      fgm: 280,
      fga: 600,
      tpm: 41,
      tpa: 120,
      ftm: 110,
      fta: 140,
      orb: 40,
      drb: 140,
      ast: 110,
      stl: 45,
      blk: 15,
      tov: 70,
      pf: 130,
      pm: 0,
    },
  ];
  g.setState({
    season: Y,
    awardDefs: [
      { shortName: 'ROY', name: 'Rookie of the Year', rookie: true, actAs: 'roy', formula: 'pts' },
      { shortName: 'ALR', name: 'All-Rookie', rookie: true, numTeams: 2, formula: 'pts' },
    ],
  });
  const before = JSON.stringify({ stats: p.stats, ceilings: p.ceil, history: g.state.awards });
  const result = computeAwards(g, g.state);
  const inVote = result.list.ROY.some((x: any) => x.pid === pid);
  const inTeam = result.allRookie.includes(pid);
  try {
    assert.equal(inVote, c.eligible, c.label + ' vote');
    assert.equal(inTeam, c.eligible, c.label + ' team');
    assert.equal(JSON.stringify({ stats: p.stats, ceilings: p.ceil, history: g.state.awards }), before, 'existing records stay untouched');
    console.log('PASS', c.label);
  } catch (e) {
    failures++;
    console.error('FAIL', c.label, String(e));
  }
}
assert.equal(failures, 0);
console.log('rookie eligibility checks passed');
