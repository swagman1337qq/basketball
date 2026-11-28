import assert from 'node:assert/strict';
import { Game } from '../src/engine/Game';
import { efficiencyRolePenalty, rotationValue } from '../src/engine/rosterAI';

const Y = 2027;
function scorer(games = 60, ts = 0.45, load = 24, mpg = 30, level = 60): any {
  const min = games * mpg,
    shots = (min * load) / 36,
    fta = games * 4,
    fga = Math.max(0, shots - 0.44 * fta),
    pts = ts * 2 * shots;
  return {
    ovr: level,
    ox: 0,
    gp: games,
    min: mpg,
    pts: pts / games,
    per: 15 + (level - 50) * 0.75,
    ts,
    stats: [
      {
        season: Y,
        tid: 1,
        gp: games,
        min,
        pts,
        fga,
        fta,
        fgm: (pts - fta * 0.75) / 2,
        ftm: fta * 0.75,
        tpm: 0,
        tpa: 0,
        ast: 0,
        orb: 0,
        drb: 0,
        reb: 0,
        stl: 0,
        blk: 0,
        tov: 0,
        pf: 0,
      },
    ],
  };
}
const bad = scorer(),
  small = scorer(1),
  lowMinutes = scorer(20, 0.3, 24, 1);
const fullPenalty = efficiencyRolePenalty(bad, Y);
assert.ok(fullPenalty > 1 && fullPenalty < 1.5, 'a sustained inefficient high-volume role gets a modest adjustment');
assert.ok(efficiencyRolePenalty(small, Y) < 0.02, 'one cold game earns almost no weight');
assert.ok(efficiencyRolePenalty(lowMinutes, Y) < 0.01, 'twenty bench cameos do not count as a full sample');
assert.ok(efficiencyRolePenalty(scorer(15), Y) < efficiencyRolePenalty(scorer(30), Y));
assert.ok(efficiencyRolePenalty(scorer(30), Y) < fullPenalty, 'evidence grows gradually, without a twenty-game cliff');
assert.equal(efficiencyRolePenalty(scorer(60, 0.4, 8), Y), 0, 'a low-volume defender or pass-first player keeps his other work');
assert.equal(efficiencyRolePenalty(scorer(60, 0.54), Y), 0);
assert.equal(efficiencyRolePenalty(scorer(60, 0.7), Y), 0, 'efficient finishing gets no extra box-score boost');
assert.ok(efficiencyRolePenalty(scorer(5000, 0.1, 50), Y) < 2, 'even extreme evidence cannot override a large talent gap');
assert.ok(
  rotationValue({ ...bad, per: 40 }, Y) > rotationValue(scorer(60, 0.6), Y),
  'strong all-around PER can offset modest shooting drag',
);
assert.ok(rotationValue(scorer(60, 0.4, 30, 30, 68), Y) > rotationValue(scorer(60, 0.6), Y));
assert.equal(rotationValue(bad), 60, 'callers without a season retain the earlier API behavior');
assert.equal(efficiencyRolePenalty({ ...bad, gp: 0 }, Y), 0);
assert.equal(efficiencyRolePenalty({ ...bad, stats: undefined }, Y), 0);
assert.equal(efficiencyRolePenalty({ ...bad, stats: [{ season: Y, min: 600, pts: 100, fga: NaN, fta: 0 }] }, Y), 0);
assert.equal(
  efficiencyRolePenalty({ ...bad, stats: [{ season: Y, min: 600, pts: 100 }] }, Y),
  0,
  'missing shooting data is not evidence of poor play',
);

const traded = scorer();
const first = { ...traded.stats[0] },
  second = { ...first, tid: 2 };
for (const k of ['gp', 'min', 'pts', 'fga', 'fta']) {
  first[k] /= 2;
  second[k] /= 2;
}
traded.stats = [first, second];
assert.equal(efficiencyRolePenalty(traded, Y), fullPenalty, 'traded-team stints combine');
traded.stats = [
  ...traded.stats,
  { ...scorer(60, 0.1).stats[0], season: Y - 1 },
  { ...scorer(60, 0.1).stats[0], season: Y + 1 },
  { ...scorer(60, 0.1).stats[0], po: true },
];
assert.equal(efficiencyRolePenalty(traded, Y), fullPenalty, 'past, future and playoff lines never contaminate the regular-season signal');

const appended = scorer(20, 0.65);
assert.equal(efficiencyRolePenalty(appended, Y), 0);
appended.stats.push({ ...scorer(40, 0.3).stats[0], tid: 2 });
assert.ok(efficiencyRolePenalty(appended, Y) > 0, 'adding a trade stint invalidates cached evidence');
appended.stats = scorer(60, 0.7).stats;
assert.equal(efficiencyRolePenalty(appended, Y), 0, 'replacing history invalidates the cache');

let historyReads = 0;
const cached = scorer();
cached.stats = Array.from({ length: 30 }, (_, i) => ({ ...bad.stats[0], season: Y - 30 + i }));
cached.stats.push(
  new Proxy(
    { ...bad.stats[0] },
    {
      get(target, prop, receiver) {
        if (prop === 'season') historyReads++;
        return Reflect.get(target, prop, receiver);
      },
    },
  ),
);
efficiencyRolePenalty(cached, Y);
historyReads = 0;
for (let i = 0; i < 10000; i++) efficiencyRolePenalty(cached, Y);
assert.equal(historyReads, 0, 'unchanged rotation queries reuse evidence rather than rescan long careers');

// Use actual AI ordering and minutes targets, then verify manual minutes and
// authored shot preferences remain the user's choices.
const g: any = Game.create(90271, [0]),
  s = g.state;
const tid = 1,
  [badId, peerId] = s.rosters[tid];
for (const id of s.rosters[tid]) {
  const p = g.db.P[id];
  Object.assign(p, { ovr: 42, ox: 0, inj: null, dev: false, ctype: 'standard', minMin: 0, gp: 0, per: 0, stats: [] });
  delete p.dr;
  delete p.ramp;
}
const bp = g.db.P[badId],
  peer = g.db.P[peerId];
Object.assign(bp, scorer());
Object.assign(peer, scorer(60, 0.6, 18, 30, 59));
peer.ox = 0.5;
const saved = structuredClone({ stats: bp.stats, r: bp.r, ten: bp.ten });
const order = g.aiOrder(s, tid),
  plan = g.simTeam(s, tid);
assert.ok(order.indexOf(peerId) < order.indexOf(badId), 'a credible near-peer earns the larger role');
assert.ok(plan.players.find(p => p.id === peerId).target > plan.players.find(p => p.id === badId).target);
peer.ovr = 53;
assert.ok(
  g.aiOrder(s, tid).indexOf(badId) < g.aiOrder(s, tid).indexOf(peerId),
  'a bad team without a better alternative can still rely on its scorer',
);
assert.deepEqual({ stats: bp.stats, r: bp.r, ten: bp.ten }, saved, 'ordering never rewrites ratings, tendencies or past production');

const manualId = s.rosters[0][0],
  manual = g.db.P[manualId];
Object.assign(manual, scorer(), { inj: null, dev: false, ctype: 'standard', rot: 37, tenLock: true, tenFreeze: true });
delete manual.ramp;
const originalTen = structuredClone(manual.ten);
const userPlan = g.simTeam(s, 0).players.find(p => p.id === manualId);
assert.equal(userPlan.target, 37, 'manual minutes remain exact');
assert.deepEqual(manual.ten, originalTen, 'locked and frozen authored shot preferences stay unchanged');

// Actual season-summary accumulation/reset uses the production refresh path.
const before = efficiencyRolePenalty(bp, Y);
Object.assign(bp.stats[0], { gp: bp.stats[0].gp + 1, min: bp.stats[0].min + 30, fga: bp.stats[0].fga + 35 });
g.seasonDirty();
g.refreshAverages([badId]);
assert.ok(efficiencyRolePenalty(bp, Y) > before, 'real stat accumulation and refreshed summaries invalidate evidence');
const history = structuredClone(bp.stats);
g.setState({ season: Y + 1 });
g.seasonDirty();
g.refreshAverages([badId]);
assert.equal(bp.gp, 0);
assert.equal(efficiencyRolePenalty(bp, g.Y), 0, 'a new season starts without the old penalty');
assert.deepEqual(bp.stats, history, 'season reset preserves history');

console.log(
  'PASS: bounded rotation feedback, sample shrinkage, all-around roles, close alternatives, manual minutes, authored styles, season isolation/reset, cache invalidation and unchanged statistics.',
);
