// A position is a job (2026-12-25; engine/jobs.ts, ratings.ts homePos and asListed, sim.ts JOB). Nobody loses anything at his
// own position; a man moved by hand to one he can't play loses overall and plays that much worse, his own numbers and his
// team both; moving him back gives everything back; a five without a guard or a big pays for it and the coach avoids it; the
// position picker, the profile and the depth chart show what the games do; saves from before the rule and player cards come
// along. Run: npx tsx scripts/positions.mts
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

await mkdir('.review', { recursive: true });
const dir = await mkdtemp(resolve('.review/positions-'));
try {
  await build({
    stdin: {
      contents: `
      export {Game} from './src/engine/Game'; export {GameSim, NIGHT, lineupJobs} from './src/engine/sim';
      export * as jobs from './src/engine/jobs'; export * as ratings from './src/engine/ratings';
      export {loadRealRoster, syncPositions} from './src/engine/realRoster'; 
      export {applyCard, exportCard, PRESET_CARDS} from './src/engine/playerCard'; export {mulberry32} from './src/engine/rng';
      export {buildView} from './src/ui/viewModel'; export {DepthChartScreen} from './src/ui/screens/DepthChartScreen';
      export {ProfileOverview} from './src/ui/modals/ProfileMain';
      export {renderToString} from 'react-dom/server'; export {createElement} from 'react';
    `,
      resolveDir: process.cwd(),
      loader: 'tsx',
    },
    bundle: true,
    platform: 'node',
    format: 'esm',
    packages: 'external',
    jsx: 'automatic',
    loader: { '.css': 'empty', '.png': 'dataurl', '.webp': 'dataurl' },
    outfile: dir + '/bundle.mjs',
  });
  (globalThis as any).localStorage = { getItem: () => null, setItem() {} };
  const m: any = await import(pathToFileURL(dir + '/bundle.mjs').href),
    { JOBS_OF, gapOf, jobGaps, assignJobs } = m.jobs,
    { ovrExact, skillOverall, gapsOf, overallsByJob, outOfPosition, homePos, naturalPos, asListed } = m.ratings;
  const real = await m.loadRealRoster();
  Math.random = m.mulberry32(11);
  const g: any = m.Game.create(11, [0], { real });
  g.setState({ gmSetup: false });
  const s = g.state,
    P = g.db.P,
    by = (name: string): any => Object.values(P).find((p: any) => p.name === name && p.rl);

  // ── At home: the rating is his skills, everywhere ──
  const live = (x: any) => (Object.values(x.db.P) as any[]).filter(p => p.r && !p.gone);
  Math.random = m.mulberry32(7);
  const made: any = m.Game.create(7, [0]);
  for (const x of [g, made])
    for (const p of live(x)) {
      assert.ok(!outOfPosition(p), p.name + ' is at home at ' + p.pos);
      assert.ok(Math.abs(ovrExact(p) - Math.max(1, Math.min(100, skillOverall(p).L))) < 1e-9, p.name + ': his skills are his overall');
    }
  // Nearly everybody can play where he's listed, by the formula itself and not only because it's his.
  const raw = (p: any) => {
    const { L, side } = skillOverall(p),
      h = g.inches(p.hgt);
    return Math.min(...JOBS_OF[p.pos].map((j: number) => gapOf(jobGaps(p.r, h, p.wing ?? h + 4, L, side)[j])));
  };
  for (const [x, what] of [
    [g, 'real'],
    [made, 'made-up'],
  ] as const) {
    const all = live(x),
      odd = all.filter(p => raw(p) > 1);
    assert.ok(odd.length <= all.length * 0.01, what + ' players the formula sees out of position at home: ' + odd.length);
  }

  // ── What a wrong position costs ──
  const at = (name: string) => {
    const p = by(name),
      v = overallsByJob(p);
    return { p, lost: v.map((x: number) => p.ovr - x) as number[] };
  };
  for (const [name, least] of [
    ['Rudy Gobert', 30],
    ['Walker Kessler', 28],
    ['Jaxson Hayes', 18],
    ['Nic Claxton', 12],
  ] as const)
    assert.ok(at(name).lost[0] >= least, name + ' is no point guard: ' + at(name).lost[0]);
  assert.ok(at('Jalen Brunson').lost[4] >= 25, 'nor is a small guard a center');
  const luka = at('Luka Dončić');
  assert.ok(luka.lost[4] >= 7 && luka.lost[4] <= 14 && luka.lost[1] <= 1 && luka.lost[2] <= 1, 'Dončić at center: ' + luka.lost);
  for (const name of ['LeBron James', 'Scottie Barnes', 'Paolo Banchero', 'Giannis Antetokounmpo'])
    assert.ok(at(name).lost[0] <= 2, name + ' can bring the ball up: ' + at(name).lost);
  // The further from home, the more it costs.
  for (const p of live(g).filter(p => p.pos === 'C' && p.ovr >= 45)) {
    const v = overallsByJob(p);
    assert.ok(v[4] >= v[3] && v[3] >= v[2] && v[2] >= Math.max(v[0], v[1]) && v[1] >= v[0] - 2, p.name + ': ' + v);
  }

  // ── The editor: rated for the position, his room to grow kept, and all of it back when he moves back ──
  const vm = () =>
    m.buildView(g, { current: null }, { saveId: 't', saveName: 't', saveStatus: 'Saved', onExit() {}, onSwitch() {}, onExport() {} });
  const open = (p: any, extra: any = {}) =>
    g.setState({ god: true, modal: true, pid: p.id, ptab: 'edit', teamModal: null, listModal: null, ...extra });
  const pick = (v: string) => vm().pl.ed.setPos({ target: { value: v } });
  const mine = (p: any) => ({ ovr: p.ovr, pot: p.pot, tpot: p.tpot, godPot: p.godPot, dv: p.dv0?.o });
  for (const name of ['Walker Kessler', 'Luka Dončić']) {
    const p = by(name),
      home = p.pos,
      away = home === 'C' ? 'PG' : 'C',
      was = mine(p);
    open(p);
    const there = +/(\d+)$/.exec(vm().pl.ed.posOpts.find((o: any) => o.v === away).label)![1];
    pick(away);
    assert.ok(outOfPosition(p) && homePos(p) === home && p.pos === away, name + ' is a ' + home + ' listed at ' + away);
    assert.equal(p.ovr, there, name + ': the picker said what he’d be');
    assert.ok(p.ovr <= was.ovr - 7 && Math.abs(was.tpot - p.tpot - (was.ovr - p.ovr)) <= 1, name + ': rating and potential fall together');
    assert.match(vm().pl.ed.posRec.text, new RegExp('^Not his position: he’s ' + was.ovr + ' at ' + home + ' and ' + p.ovr + ' here'));
    g.setState({ ptab: 'overview' });
    const html = m.renderToString(m.createElement(m.ProfileOverview, { vm: vm() })).replace(/<!--[\s\S]*?-->/g, '');
    assert.ok(
      html.includes('By position') && html.includes('Out of position: he’s a ' + home + ' (' + was.ovr + ')'),
      'the profile says so',
    );
    g.setState({ ptab: 'edit' });
    pick(home);
    assert.deepEqual(mine(p), was, name + ' is himself again back home');
  }
  g.setState({ modal: false, god: false });

  // ── In games: his numbers and his team fall with his rating ──
  m.NIGHT.touch = 0;
  const sims = s.teams.map((t: any) => g.simTeam(s, t.tid)),
    sum = (b: any, f: string) => Object.values(b).reduce((a: number, l: any) => a + (l[f] ?? 0), 0) as number;
  const GAMES = 180; // (over 90, Kessler's cost, about 9 per 100 possessions, was anywhere from 5 to 13)
  const moves = [
    ['Walker Kessler', 'PG', -6, 0.75],
    ['Luka Dončić', 'C', -1, 0.95],
  ] as const;
  for (const [name, pos, net, share] of moves) {
    const p = by(name),
      ti = s.teams.findIndex((t: any) => s.rosters[t.tid].includes(p.id)),
      home = p.pos;
    p.inj = null;
    const A = g.simTeam(s, s.teams[ti].tid);
    p.home = home;
    p.pos = pos;
    const q = g.simTeam(s, s.teams[ti].tid).players.find((x: any) => x.id === p.id);
    assert.ok(q.moved != null && q.grp === A.players.find((x: any) => x.id === p.id).grp, 'he keeps his own style');
    p.pos = home;
    delete p.home;
    const B = { ...A, players: A.players.map((x: any) => (x.id === p.id ? { ...q, target: x.target } : x)) },
      tot = [A, B].map(() => ({ diff: 0, pts: 0, poss: 0 }));
    for (let i = 0; i < GAMES; i++) {
      const opp = sims[(ti + 1 + (i % (sims.length - 1))) % sims.length];
      [A, B].forEach((me, k) => {
        Math.random = m.mulberry32((9000 + i * 7919) >>> 0);
        const r: any = new m.GameSim(me, opp, { norms: g.db.norms }).run();
        tot[k].diff += r.home.pts - r.away.pts;
        tot[k].pts += r.home.box[p.id].pts;
        tot[k].poss += sum(r.home.box, 'onPO') / 5;
      });
    }
    const change = (100 * tot[1].diff) / tot[1].poss - (100 * tot[0].diff) / tot[0].poss;
    assert.ok(change < net, name + ' at ' + pos + ' costs his team: ' + change.toFixed(1) + ' per 100');
    assert.ok(tot[1].pts < tot[0].pts * share, name + ' scores less there: ' + tot[0].pts / GAMES + ' → ' + tot[1].pts / GAMES);
  }

  // ── Ordinary fives: natural ones pay nothing, odd ones do, and the coach avoids them ──
  const team = sims.map((t: any) => t.players);
  const all = team.flat(),
    pickFive = (want: string[]) => want.map(w => all.filter((p: any) => p.pos === w).sort((a: any, b: any) => b.ovr - a.ovr)[0]);
  const natural = m.lineupJobs(pickFive(['PG', 'SG', 'SF', 'PF', 'C']));
  assert.deepEqual([natural.at, natural.oSum, natural.dSum], [[0, 1, 2, 3, 4], 0, 0], 'everybody at his own job');
  // (centers who play inside: Jokić, Şengün and the like can bring the ball up)
  const bigs = ['Donovan Clingan', 'Rudy Gobert', 'Walker Kessler', 'Jalen Duren', 'Joel Embiid'].map(n =>
      all.find((p: any) => p.id === by(n).id),
    ),
    allBigs = m.lineupJobs(bigs);
  assert.ok(new Set(allBigs.at).size === 5 && allBigs.oSum + allBigs.dSum > 25, 'five centers have nobody to bring the ball up');
  const listed = assignJobs(['C', 'PG', 'PF', 'SG', 'SF'].map(pos => ({ pos })));
  assert.deepEqual(listed, [4, 0, 3, 1, 2], 'jobs follow the listed positions when nothing costs');
  {
    let odd = 0,
      n = 0;
    Math.random = m.mulberry32(5);
    for (let i = 0; i < 24; i++) {
      const gs: any = new m.GameSim(sims[i % 30], sims[(i + 7) % 30], { norms: g.db.norms }),
        trip = gs.trip.bind(gs);
      gs.trip = (...a: any[]) => {
        for (const k of ['home', 'away']) {
          const L = m.lineupJobs(gs.on[k]);
          odd += L.oSum + L.dSum;
          n++;
        }
        return trip(...a);
      };
      gs.run();
    }
    assert.ok(n > 4000 && odd / n < 0.8, 'fives in ordinary games fit: ' + (odd / n).toFixed(2) + ' points given up, ' + n);
  }

  // ── The depth chart is who does what in games ──
  const tid = s.me,
    five = s.rosters[tid].slice(0, 5),
    jobsIn = m.lineupJobs(
      g
        .simTeam(s, tid)
        .players.filter((p: any) => five.includes(p.id))
        .sort((a: any, b: any) => five.indexOf(a.id) - five.indexOf(b.id)),
    );
  g.setState({ screen: 'depth' });
  if (five.every((id: number) => !P[id].inj))
    assert.deepEqual(
      vm().depth.map((c: any) => c.s.id),
      [0, 1, 2, 3, 4].map(j => five[jobsIn.at.indexOf(j)]),
      'the depth chart puts them where the coach does',
    );
  {
    const p = P[five.find((id: number) => P[id].grp === 'G') ?? five[0]],
      was = p.pos;
    p.home = was;
    p.pos = 'C';
    const col = vm().depth.find((c: any) => c.s.id === p.id),
      html = m.renderToString(m.createElement(m.DepthChartScreen, { vm: vm() })).replace(/<!--[\s\S]*?-->/g, '');
    assert.equal(col.pos, 'C', 'a man you moved plays where you put him');
    assert.match(col.s.note, new RegExp('^Out of position: \\d+ at ' + was + '$'));
    assert.ok(html.includes(col.s.note));
    p.pos = was;
    delete p.home;
  }

  // ── Older saves, past draft classes and cards ──
  {
    const kess = by('Walker Kessler'),
      old = structuredClone(g.toSave()),
      x = old.db.P[kess.id],
      someone: any = (Object.values(made.db.P) as any[]).find(p => p.r && !p.gone && naturalPos(p) === 'C' && p.ovr > 40);
    delete old.db.ovrW.J; // made when a position cost nothing
    x.pos = 'PG';
    x.grp = 'G';
    const h: any = m.Game.load(old),
      q = h.db.P[kess.id];
    assert.equal(q.ovr, kess.ovr, 'the save alone doesn’t know where he’s from');
    assert.ok(m.syncPositions(h.db, real) && homePos(q) === 'C' && q.ovr <= kess.ovr - 28 && q.tpot <= kess.tpot - 27, 'the file does');
    assert.ok(!m.syncPositions(h.db, real), 'and only once');
    assert.equal(live(h).filter(p => p.home).length, 1, 'nobody else changes');
    const old2 = structuredClone(made.toSave()),
      y = old2.db.P[someone.id];
    delete old2.db.ovrW.J;
    Object.assign(y, { pos: 'PG', grp: 'G', posLock: true });
    const z = m.Game.load(old2).db.P[someone.id];
    assert.ok(z.ovr <= someone.ovr - 8 && homePos(z) === 'C', 'a made-up center set at point guard: ' + someone.ovr + ' → ' + z.ovr);
  }
  for (const { label, card } of m.PRESET_CARDS) {
    const c = { ...card, posLock: true };
    assert.ok(!outOfPosition(c), label + ' is at home at ' + card.pos);
  }
  {
    const from: any = (Object.values(made.db.P) as any[]).find(p => p.r && !p.gone && p.pos === 'C' && p.ovr > 45),
      to: any = (Object.values(made.db.P) as any[]).find(p => p.r && !p.gone && p.pos === 'SG' && p.ovr > 40),
      q = { ...structuredClone(from), pos: 'PG', posLock: true, home: 'C' };
    q.ovr = Math.round(ovrExact(q));
    const card = m.exportCard(q);
    assert.equal(card.home, 'C');
    assert.equal(m.applyCard(to, card, made.db.C), '');
    // (a card carries whole ratings, so he can come out a point off)
    assert.ok(outOfPosition(to) && Math.abs(to.ovr - q.ovr) <= 1 && to.ovr < from.ovr - 8, 'a card takes a wrong position along');
    m.applyCard(to, m.exportCard(from), made.db.C);
    assert.ok(!outOfPosition(to) && to.home === undefined && Math.abs(to.ovr - from.ovr) <= 1, 'and leaves nothing behind');
  }
  // As he goes into games: down by as much as his rating, his height the same.
  {
    const p = { ...structuredClone(by('Luka Dončić')), home: 'PG', pos: 'C' },
      q = asListed(p),
      G = gapsOf(p)[4];
    assert.ok(q.p.r.hgt === p.r.hgt && Math.abs(skillOverall(q.p).L - (skillOverall(p).L - G.d)) < 0.5 && Math.abs(q.ball - G.o) < 1e-9);
  }
  console.log('Positions: ratings, games, lineups, screens, older saves and cards passed.');
} finally {
  await rm(dir, { recursive: true, force: true });
}
