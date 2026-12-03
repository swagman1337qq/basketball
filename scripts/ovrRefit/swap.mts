// Whole-player swap test (overall re-fit, 2026-12-03). Each spec (a card-shaped player) takes the starting spot of his
// position group on team 0 of each test world (bigs: the taller starting big), plays MIN minutes with a game-made style,
// and the team's margin per 100 possessions over GAMES games is his worth there; the same game seeds for every spec.
// Args: specs.json seedsCsv games out.json [min]. CHUNK=i/n runs every n-th spec from i (one worker per core).
import { readFileSync, writeFileSync } from 'node:fs';
import { Game } from '../../src/engine/Game';
import { applyCard } from '../../src/engine/playerCard';
import { mulberry32 } from '../../src/engine/rng';
import { GameSim } from '../../src/engine/sim';
import { autoTen, optionRanks, TEN_KEYS } from '../../src/engine/tendencies';
const GROUP: Record<string, string> = { PG: 'G', SG: 'G', G: 'G', GF: 'W', SF: 'W', F: 'W', PF: 'B', FC: 'B', C: 'B' };
const [, , specFile, seedsCsv, gamesS, out, minS] = process.argv;
const [ci, cn] = (process.env.CHUNK || '0/1').split('/').map(Number);
const specs = JSON.parse(readFileSync(specFile, 'utf8')).filter((_: any, i: number) => i % cn === ci),
  games = +gamesS,
  minutes = +(minS || 32);
const res: any[] = [];
for (const seed of seedsCsv.split(',').map(Number)) {
  Math.random = mulberry32(991127 + seed);
  const g: any = Game.create(seed, [0]),
    s = g.state;
  const opponents = s.teams.slice(1).map((t: any) => g.simTeam(s, t.tid));
  const starters: number[] = s.rosters[0].slice(0, 5);
  const slot = (grp: string) => {
    const c = starters.filter(id => g.db.P[id].grp === grp).sort((a, b) => g.db.P[b].r.hgt - g.db.P[a].r.hgt);
    return (grp === 'B' ? c[0] : c[c.length - 1]) ?? starters[grp === 'G' ? 0 : grp === 'W' ? 2 : 4];
  };
  for (const spec of specs) {
    const pid = slot(GROUP[spec.card.pos]),
      original = g.db.P[pid],
      p = structuredClone(original);
    g.db.P[pid] = p;
    Math.random = mulberry32(771 + seed);
    Object.assign(p, {
      age: spec.card.age ?? p.age,
      fat: 0,
      adjust: 0,
      rot: minutes,
      ctype: 'standard',
      dev: false,
      inj: undefined,
      hot: 0,
    });
    const err = applyCard(p, spec.card, g.db.C);
    if (err) throw new Error(err);
    p.tenQ = Object.fromEntries(TEN_KEYS.map(k => [k, 0]));
    const rank = optionRanks(g.db.P, { 0: s.rosters[0] }).get(pid) ?? 0;
    autoTen(p, { rank, mode: g.strategies(s.teams, s, true)[0], roles: g.rolesOf(p) });
    const team = g.simTeam(s, 0),
      me = team.players.find((x: any) => x.id === pid);
    const others = team.players.filter((x: any) => x.id !== pid),
      sum = others.reduce((a: number, x: any) => a + x.target, 0);
    me.target = minutes;
    me.manual = true;
    for (const x of others) x.target *= (240 - minutes) / sum;
    const t: any = {
      id: spec.id,
      seed,
      n: 0,
      m: 0,
      m2: 0,
      o: 0,
      d: 0,
      min: 0,
      pts: 0,
      fga: 0,
      fta: 0,
      reb: 0,
      ast: 0,
      blk: 0,
      stl: 0,
      tov: 0,
    };
    for (let j = 0; j < games; j++) {
      Math.random = mulberry32(seed * 100003 + j);
      const opp = opponents[j % opponents.length],
        away = j % 2 === 1;
      const r = new GameSim(away ? opp : team, away ? team : opp, { norms: g.db.norms }).run();
      const us = away ? r.away : r.home,
        them = away ? r.home : r.away,
        b: any = us.box[pid] || {};
      const m = ((us.pts - them.pts) / ((us.poss + them.poss) / 2)) * 100;
      t.n++;
      t.m += m;
      t.m2 += m * m;
      t.o += (100 * us.pts) / us.poss;
      t.d += (100 * them.pts) / them.poss;
      t.min += b.min || 0;
      t.pts += b.pts || 0;
      t.fga += b.fga || 0;
      t.fta += b.fta || 0;
      t.reb += (b.orb || 0) + (b.drb || 0);
      t.ast += b.ast || 0;
      t.blk += b.blk || 0;
      t.stl += b.stl || 0;
      t.tov += b.tov || 0;
    }
    res.push(t);
    g.db.P[pid] = original;
  }
  writeFileSync(out, JSON.stringify(res)); // saved after each world
}
