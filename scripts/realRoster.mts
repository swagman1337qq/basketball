// Real players (engine/realRoster.ts), checked with a made-up roster and with the one the game ships (data/nba-2026-27.json):
// everyone sits on the right club with his own contract, extension and two-way deal; nothing about him is invented; a
// normal new league is untouched; a save keeps it all; the league opens on opening night, 0–0, and plays its games.
// Run: npx tsx scripts/realRoster.mts [season]   ("season": the real league plays all 82 games, with leaders)
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { isValidElement } from 'react';
import { Game } from '../src/engine/Game';
import { teamSalary } from '../src/engine/cba';
import { BALANCED, loadRealRoster, type RealRoster } from '../src/engine/realRoster';
import { realTeamSpecs, SEAT } from '../src/data/realTeams';
import { FRANCHISES } from '../src/data/franchises';
import { defaultTeamSpecs } from '../src/data/world';
import { PlainPortrait } from '../src/engine/PlainPortrait';
import { mulberry32 } from '../src/engine/rng';
import { clr, playRegular } from './lib/headless.mts';

const POS = ['PG', 'SG', 'SF', 'PF', 'C'];
function madeUp(): RealRoster {
  const rnd = mulberry32(5),
    players: any[] = [];
  Object.keys(SEAT).forEach((team, t) => {
    for (let k = 0; k < 17; k++) {
      const two = k >= 15,
        rook = k === 4 || k === 9,
        ppg = +Math.max(2, 25 - k * 1.7 + rnd() * 3).toFixed(1),
        first = +(Math.max(2.5, 42 - k * 4.2) * 1e6).toFixed(0);
      players.push({
        team,
        first: 'Test' + t,
        last: 'Player' + k,
        pos: POS[k % 5],
        age: rook ? 20 + (k % 3) : 23 + Math.floor(rnd() * 11),
        hgt: [6, 1 + (k % 5) * 2],
        wt: 190 + (k % 5) * 14,
        country: k === 3 ? 'FR' : 'US',
        num: k + 1,
        draft: rook ? { year: k === 4 ? 2023 : 2025, pick: 1 + t } : k % 4 ? { year: 2017, pick: k === 1 ? 31 + t : null } : null,
        yos: rook ? (k === 4 ? 3 : 1) : 8,
        since: rook ? (k === 4 ? 2023 : 2025) : 2024,
        contract: two
          ? { type: 'twoWay', sal: [678882] }
          : rook
            ? k === 4
              ? { type: 'rookie', sal: [12e6, 36e6, 38.88e6, 41.76e6] } // the last rookie year, then a signed extension
              : { type: 'rookie', sal: [6e6, 6.3e6, 8e6], opt: { kind: 'team', season: 2029 } }
            : {
                type: 'standard',
                sal: k % 2 ? [first] : [first, first * 1.05, first * 1.1],
                ...(k === 0 ? { opt: { kind: 'player', season: 2029 } } : {}),
              },
        stats: { gp: 70, mpg: Math.max(6, 35 - k * 2), ppg, rpg: 4, apg: 3, spg: 1, bpg: 0.5, fgPct: 0.46, threePct: 0.36, ftPct: 0.78 },
      });
    }
  });
  for (let k = 0; k < 12; k++)
    players.push({
      team: null,
      first: 'Free',
      last: 'Agent' + k,
      pos: POS[k % 5],
      age: 30,
      hgt: [6, 6],
      wt: null,
      country: 'US',
      num: null,
      draft: null,
      yos: 6,
      since: null,
      contract: null,
      stats: null,
    });
  return { label: 'Test rosters', players };
}

const hash = (g: any) =>
  createHash('sha1')
    .update(JSON.stringify([g.db.P, g.state.rosters, g.state.assets]))
    .digest('hex');
Math.random = mulberry32(11);
const before = hash(Game.create(11, [0]));

function check(R: RealRoster) {
  Math.random = mulberry32(11);
  const g: any = Game.create(11, [0], { real: R }),
    P = g.db.P,
    s = g.state,
    real = (Object.values(P) as any[]).filter(p => p.rl);
  assert.equal(real.length, R.players.length, 'every player in the file is in the league');
  const byName = new Map(real.map(p => [p.name, p])),
    where = new Map<number, string>();
  s.teams.forEach((t: any) => s.rosters[t.tid].forEach((id: number) => where.set(id, t.abbr)));
  let cut = 0;
  for (const h of R.players) {
    const p: any = byName.get(h.first + ' ' + h.last);
    if (h.team && where.get(p.id) !== SEAT[h.team]) {
      cut++;
      assert(s.fa.includes(p.id), p.name + ' is a free agent if his team had no room');
      continue;
    }
    if (!h.team) {
      assert(!where.has(p.id), p.name + ' is unsigned');
      continue;
    }
    const c = h.contract!;
    if (c.type === 'twoWay') {
      assert(p.ctype === 'twoWay' && p.twoWay.tid >= 0 && p.exp === 2027, p.name + ': two-way');
      continue;
    }
    assert(Math.abs(p.amt - c.sal[0] / 1e6) < 0.006, p.name + ': this season’s salary');
    const last = 2026 + c.sal.length;
    assert(g.salAt(p, last) > 0 && !g.salAt(p, last + 1), p.name + ': signed through ' + last);
    assert(Math.abs(g.salAt(p, last) - c.sal[c.sal.length - 1] / 1e6) < 0.12, p.name + ': pay in his last season');
  }
  s.teams.forEach((t: any) => {
    const ids = s.rosters[t.tid],
      std = ids.filter((id: number) => P[id].ctype !== 'twoWay').length;
    assert(std >= 13 && std <= 15 && ids.length - std <= 3, t.abbr + ': ' + std + ' standard, ' + (ids.length - std) + ' two-way');
  });
  for (const p of real) {
    assert(!p.heritage && !p.city && !p.from.team && !p.family && !p.native && !p.gem, p.name + ': nothing invented');
    assert(!p.pers.volatile && !p.pers.villain && p.pers.mot === BALANCED && !p.race, p.name + ': a neutral personality');
    assert(p.tpot >= p.ovr, p.name + ': ceiling');
  }
  const el = g.faceEl(real[0].id, 0);
  assert(isValidElement(el) && el.type === PlainPortrait, 'the plain portrait');
  assert(
    !isValidElement(g.faceEl(g.db.cls[2027][0], -1)) || g.faceEl(g.db.cls[2027][0], -1).type !== PlainPortrait,
    'prospects keep their faces',
  );
  return { g, cut };
}

const R = madeUp();
const { g, cut } = check(R);
assert.equal(cut, 0);
const p4 = g.state.rosters[0].map((id: number) => g.db.P[id]).find((p: any) => p.last === 'Player4');
assert(
  p4.exp === 2027 && p4.ext.start === 2028 && p4.ext.yrs === 3 && g.salAt(p4, 2028) === 36,
  'the last rookie year, then his extension',
);
Math.random = mulberry32(11);
assert.equal(hash(Game.create(11, [0])), before, 'a normal new league is the same as before');

// The teams: the game's own in the 30 NBA cities, none renamed or moved, in the NBA's conferences and divisions.
{
  const known = new Set([...defaultTeamSpecs(), ...FRANCHISES].map(t => t.abbr + '|' + t.region + '|' + t.name)),
    specs = realTeamSpecs();
  assert(specs.length === 30 && new Set(specs.map(t => t.abbr)).size === 30, '30 different teams');
  g.state.teams.forEach((t: any, i: number) => {
    assert(known.has(t.abbr + '|' + t.region + '|' + t.name), t.region + ' ' + t.name + ' is one of the game’s teams');
    assert(t.conf === specs[i].conf && t.div === specs[i].div, t.abbr + ': ' + t.conf + ' ' + t.div);
  });
  const teams0 = JSON.stringify(g.state.teams.map((t: any) => [t.region, t.name, t.abbr, t.colors, t.icon])),
    again: any = Game.load(JSON.parse(JSON.stringify(g.toSave())));
  assert.equal(
    JSON.stringify(again.state.teams.map((t: any) => [t.region, t.name, t.abbr, t.colors, t.icon])),
    teams0,
    'a loaded save keeps them',
  );
}

assert.equal(Game.preview(11, undefined, R).length, 30);
for (const opt of ['worst', 'hopeless', 'spectate'] as const) {
  const w: any = Game.create(11, [0], { real: R, [opt]: true });
  w.state.teams.forEach((t: any) => {
    const ps = w.state.rosters[t.tid].map((id: number) => w.db.P[id]);
    assert(
      ps.every((p: any) => p.ctype !== 'twoWay' || p.twoWay.tid === t.tid),
      opt + ' start: two-way deals follow the player to ' + t.abbr,
    );
    assert(ps.filter((p: any) => p.ctype !== 'twoWay').length <= 15, opt + ' start: ' + t.abbr + ' has room');
  });
  assert(
    w.state.fa.every((id: number) => w.db.P[id].ctype !== 'twoWay'),
    opt + ' start: nobody unsigned is on a two-way',
  );
}

const saved: any = Game.load(JSON.parse(JSON.stringify(g.toSave()))),
  q = saved.db.P[p4.id];
assert(q.rl && q.name === p4.name && q.heritage === '' && q.ext.yrs === 3, 'a save keeps him as he was');

// The rosters the game ships: every row complete, and each team as it was on opening night (14 or 15 on standard deals).
const F = await loadRealRoster(),
  num = (v: any, a: number, b: number) => typeof v === 'number' && v >= a && v <= b;
assert(F.players.length > 550 && new Set(F.players.map(h => h.first + ' ' + h.last)).size === F.players.length, 'no player twice');
for (const h of F.players) {
  const who = h.first + ' ' + h.last;
  assert(h.first && h.last && num(h.age, 18, 45) && num(h.hgt[0], 5, 7) && num(h.hgt[1], 0, 11), who + ': name, age and height');
  assert(['PG', 'SG', 'G', 'GF', 'SF', 'F', 'PF', 'FC', 'C'].includes(h.pos), who + ': position');
  assert(!!h.team === !!h.contract && (!h.team || !!SEAT[h.team]), who + ': team and contract');
  assert(!h.contract || (h.contract.sal.length <= 6 && h.contract.sal.every(x => num(x, 5e5, 9e7))), who + ': pay');
}
for (const t of Object.keys(SEAT)) {
  const n = F.players.filter(h => h.team === t && h.contract!.type !== 'twoWay').length;
  assert(n === 14 || n === 15, t + ': ' + n + ' on standard deals');
}
const { g: league, cut: over } = check(F),
  pay = league.state.teams.map((t: any) => teamSalary(league, league.state, t.tid)),
  full = process.argv[2] === 'season';
assert.equal(over, 0, 'nobody is let go for room');
assert(league.state.season === 2027 && league.state.phase === 'regular' && league.state.day === 0, 'opening night');
assert(
  league.state.teams.every((t: any) => t.w === 0 && t.l === 0),
  'everyone starts 0–0',
);
console.log(F.players.length + ' players, payrolls $' + Math.min(...pay).toFixed(0) + 'M–$' + Math.max(...pay).toFixed(0) + 'M');
league.setState({
  easy: { lineup: true, tactics: true, cap: true, fa: true, draft: true, fire: true, scouting: true, injuries: true },
  ownerFiring: false,
  gmSetup: false,
});
clr(league);
if (full) await playRegular(league);
else await league.sim(30);
const T = league.state.teams;
assert(
  T.every((t: any) => (full ? t.w + t.l === 82 : t.w + t.l >= 10)),
  'the league plays its games',
);
if (full) {
  const P = league.db.P;
  console.log(
    T.slice()
      .sort((a: any, b: any) => b.w - a.w)
      .map((t: any) => t.abbr + ' ' + t.w)
      .join(' '),
  );
  const L = (Object.values(P) as any[])
    .map(p => ({ p, r: (p.stats || []).find((x: any) => x.season === 2027 && !x.po) }))
    .filter(x => x.r?.gp >= 40);
  L.forEach(x => (x.r = { ...x.r, reb: x.r.orb + x.r.drb }));
  for (const k of ['pts', 'reb', 'ast'])
    console.log(
      k,
      L.sort((a, b) => b.r[k] / b.r.gp - a.r[k] / a.r.gp)
        .slice(0, 10)
        .map(x => x.p.last + ' ' + (x.r[k] / x.r.gp).toFixed(1))
        .join(', '),
    );
}
console.log('PASS: real players');
