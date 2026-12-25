// Real players (engine/realRoster.ts), checked with a made-up roster and with the one the game ships (data/nba-2026-27.json):
// everyone sits on the right club with his own contract, extension and two-way deal; nothing about him is invented; a
// normal new league is untouched; a save keeps it all; the league opens on opening night, 0–0, and plays its games.
// Run: npx tsx scripts/realRoster.mts [season]   ("season": the real league plays all 82 games, with leaders)
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { isValidElement } from 'react';
import { Game } from '../src/engine/Game';
import { apronSalary, capState, nums, teamSalary, unlikelyOf } from '../src/engine/cba';
import { howAcquired, yearsWithTeam } from '../src/engine/txlog';
import { BALANCED, loadRealRoster, PAST_FIELDS, REAL_RATINGS, syncPhotos, type RealRoster } from '../src/engine/realRoster';
import { realTeamSpecs, SEAT } from '../src/data/realTeams';
import { FRANCHISES } from '../src/data/franchises';
import { LEAGUES } from '../src/data/leagues';
import { defaultTeamSpecs } from '../src/data/world';
import { officialHeadshot, OfficialPortrait, PlainPortrait, RealPortrait } from '../src/engine/PlainPortrait';
import { POS_GROUP } from '../src/engine/ratings';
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
        wing: 77 + (k % 5) * 2,
        r: REAL_RATINGS.map((_, i) => Math.round(Math.max(12, 72 - k * 2.4 + rnd() * 16 - (i % 4) * 2))),
        style: k % 3 ? undefined : [22, 28, 16, 14, 10, 32, 0.25, 20, 60],
        past:
          k % 4
            ? undefined
            : [
                [2025, 'MIA', 0, 'SG', 60, 40, 1500, 200, 450, 50, 140, 90, 120, 30, 150, 110, 60, 40, 15, 90, 540, 18000],
                [2026, team, 0, 'SF', 70, 70, 2200, 420, 900, 100, 280, 160, 200, 50, 300, 210, 120, 70, 30, 150, 1100, 41000],
                [2026, team, 1, 'SF', 6, 6, 220, 40, 90, 8, 25, 14, 18, 5, 30, 20, 12, 6, 3, 15, 102],
              ],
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
      wing: 82,
      r: REAL_RATINGS.map(() => 38),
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
    real = (Object.values(P) as any[]).filter(p => p.rl && !p.cls);
  assert.equal(real.length, R.players.length, 'every player in the file is in the league');
  const byName = new Map(real.map(p => [p.name, p])),
    where = new Map<number, string>();
  s.teams.forEach((t: any) => s.rosters[t.tid].forEach((id: number) => where.set(id, t.abbr)));
  let cut = 0;
  for (const h of R.players) {
    const p: any = byName.get(h.first + ' ' + h.last);
    assert(p.pos === h.pos && p.grp === POS_GROUP[h.pos], p.name + ': rated as the position he plays');
    if (h.team && where.get(p.id) !== SEAT[h.team]) {
      cut++;
      assert(s.fa.includes(p.id), p.name + ' is a free agent if his team had no room');
      continue;
    }
    if (!h.team) {
      assert(!where.has(p.id), p.name + ' is unsigned');
      assert.deepEqual(p.abroad && [p.abroad.club, p.abroad.lg, p.abroad.country], h.abroad, p.name + ': his club abroad');
      assert((h.abroad ? s.overseas : s.fa).includes(p.id), p.name + (h.abroad ? ' plays abroad' : ' is a free agent'));
      continue;
    }
    const c = h.contract!;
    if (c.type === 'twoWay') {
      assert(p.ctype === 'twoWay' && p.twoWay.tid >= 0 && p.exp === 2027, p.name + ': two-way');
      continue;
    }
    // What he counts this season, and to the cent in every season his deal and extension run (a max extension follows the cap).
    const sal = [...c.sal, ...(c.ext?.sal || [])],
      last = 2026 + sal.length,
      lik = (c.likely?.[0] || 0) / 1e6;
    assert(Math.abs(g.capHit(p) - lik - c.sal[0] / 1e6) < 0.02, p.name + ': this season’s cap hit');
    assert(Math.abs(unlikelyOf(p) - (c.unlikely?.[0] || 0) / 1e6) < 0.006, p.name + ': bonuses he isn’t likely to earn stay apart');
    assert(g.salAt(p, last) > 0 && !g.salAt(p, last + 1), p.name + ': signed through ' + last);
    sal.forEach((x, i) => {
      if (i && !(c.ext?.max && i >= c.sal.length))
        assert(Math.abs(g.salAt(p, 2027 + i) - x / 1e6) < 0.021, p.name + ': pay in ' + (2027 + i));
    });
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
  for (const h of R.players) {
    const p: any = byName.get(h.first + ' ' + h.last);
    REAL_RATINGS.forEach((k, i) => assert.equal(k === 'feel' ? p.intg.feel : p.r[k], h.r[i], p.name + ': ' + k + ' as the file has it'));
    assert(p.wing === h.wing && p.pos === h.pos, p.name + ': wingspan and position');
    assert.equal(p.stats.length, h.past?.length ?? 0, p.name + ': his seasons so far');
    h.past?.forEach((a, i) => {
      const r = p.stats[i];
      assert(r.season === a[0] && s.teams[r.tid].abbr === SEAT[a[1]] && r.po === !!a[2], p.name + ': ' + a[0] + ' with ' + a[1]);
      PAST_FIELDS.forEach((k, j) => assert.equal(r[k], a[j + 4], p.name + ' ' + a[0] + ': ' + k));
    });
  }
  const missing = real.find(p => !p.photo)!;
  const el = g.faceEl(missing.id, 0);
  assert(isValidElement(el) && el.type === (officialHeadshot(missing.name) ? OfficialPortrait : PlainPortrait));
  // A league under way takes the photos the game has now, and loses one the game no longer has.
  const shot = { ...R, players: R.players.map((h, i) => (i ? h : { ...h, photo: 'a-b-123456' })) },
    first: any = byName.get(R.players[0].first + ' ' + R.players[0].last);
  assert(syncPhotos(g.db, shot) && !syncPhotos(g.db, shot) && first.photo === 'a-b-123456', 'photos reach a started league');
  const pic = g.faceEl(first.id, 0);
  assert(isValidElement(pic) && (pic.props as any).ph === 'a-b-123456', 'local photo is available to either renderer');
  assert(syncPhotos(g.db, R) && first.photo === R.players[0].photo, 'and back');
  const kid = g.faceEl(g.db.cls[2028][0], -1); // (the real 2027 class: scripts/realDraft.mts)
  assert(!isValidElement(kid) || kid.type !== PlainPortrait, 'made-up prospects keep their faces');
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
  assert.deepEqual([SEAT.LAC, SEAT.LAL, SEAT.GSW, SEAT.SAS], ['ING', 'LA', 'OAK', 'SA']);
  assert.deepEqual(
    defaultTeamSpecs()
      .filter(t => ['SD', 'OAK', 'ING', 'SF'].includes(t.abbr))
      .map(t => t.abbr)
      .sort(),
    ['OAK', 'SD'],
  );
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
// Photos of players, coaches, general managers and owners: a file and a credit for each, a free license, and nothing left over.
const CREDITS: Record<string, string[]> = JSON.parse(readFileSync(new URL('../src/data/photoCredits.json', import.meta.url), 'utf8')),
  shots = [
    ...F.players.map(h => ({ who: h.first + ' ' + h.last, photo: h.photo })),
    ...Object.values(F.staff!.coaches).map(c => ({ who: c.n.join(' '), photo: c.ph })),
    ...Object.values(F.staff!.teams).flatMap(T => [T.gm, T.owner].map(o => ({ who: o.name, photo: o.ph }))),
  ].filter(h => h.photo),
  faces = new URL('../public/faces/', import.meta.url);
for (const h of shots) {
  const c = CREDITS[h.photo!];
  assert(existsSync(new URL(h.photo + '.webp', faces)), h.who + ': the photo is there');
  assert(c && c[0] === h.who && c[1] && /^https:/.test(c[4]), h.who + ': credited');
  assert(/^(CC0|CC BY(-SA)? \d|Public domain)/i.test(c[2]) && (!/^CC BY/.test(c[2]) || /^https:/.test(c[3])), h.who + ': free to use');
}
assert.equal(Object.keys(CREDITS).length, shots.length, 'no credit without a photo');
assert.equal(existsSync(faces) ? readdirSync(faces).length : 0, shots.length, 'no photo without its person');
assert(F.players.length > 550 && new Set(F.players.map(h => h.first + ' ' + h.last)).size === F.players.length, 'no player twice');
for (const h of F.players) {
  const who = h.first + ' ' + h.last;
  assert(h.first && h.last && num(h.age, 18, 45) && num(h.hgt[0], 5, 7) && num(h.hgt[1], 0, 11), who + ': name, age and height');
  assert(['PG', 'SG', 'G', 'GF', 'SF', 'F', 'PF', 'FC', 'C'].includes(h.pos), who + ': position');
  assert(!!h.team === !!h.contract && (!h.team || !!SEAT[h.team]), who + ': team and contract');
  assert(h.r.length === REAL_RATINGS.length && h.r.every(x => Number.isInteger(x) && num(x, 1, 99)), who + ': all his ratings');
  assert(num(h.wing - h.hgt[0] * 12 - h.hgt[1], -4, 12), who + ': wingspan');
  for (const a of h.past || []) {
    const v = Object.fromEntries(PAST_FIELDS.map((k, i) => [k, a[i + 4] as number])),
      at = who + ' ' + a[0];
    assert(
      num(a[0], 2003, 2026) && !!SEAT[a[1]] && POS.includes(a[3] as string) && v.gp > 0 && v.gs <= v.gp,
      at + ': season, team and games',
    );
    assert(2 * v.fgm + v.tpm + v.ftm === v.pts && v.fgm <= v.fga && v.tpm <= v.tpa && v.ftm <= v.fta, at + ': points match his shots');
    if (v.ra != null)
      assert(
        v.rm + v.mm + v.cm + v.bm === v.fgm && v.ra + v.ma + v.ca + v.ba === v.fga && v.ka <= v.ma && v.km <= v.mm,
        at + ': zones add up',
      );
  }
  assert(!h.contract || (h.contract.sal.length <= 6 && h.contract.sal.every(x => num(x, 5e5, 9e7))), who + ': pay');
}
// A career that's easy to check: LeBron James through 2025-26 (basketball-reference.com, espn.com).
{
  const sum = (po: number) =>
    F.players
      .find(h => h.last === 'James' && h.first === 'LeBron')!
      .past!.filter(a => a[2] === po)
      .reduce((n, a) => n + (a[20] as number), 0);
  assert.deepEqual([sum(0), sum(1)], [43440, 8521], 'LeBron James’s points');
}
for (const t of Object.keys(SEAT)) {
  const n = F.players.filter(h => h.team === t && h.contract!.type !== 'twoWay').length;
  assert(n === 14 || n === 15, t + ': ' + n + ' on standard deals');
}
const { g: league, cut: over } = check(F),
  pay = league.state.teams.map((t: any) => teamSalary(league, league.state, t.tid)),
  full = process.argv[2] === 'season';
assert.equal(over, 0, 'nobody is let go for room');
// The NBA players who went abroad: at real clubs, in leagues the game knows, with a few made-up players among them.
{
  const { overseas, fa } = league.state,
    away = F.players.filter(h => h.abroad),
    fake = (ids: number[]) => ids.filter(id => !league.db.P[id].rl).length;
  for (const h of away) {
    const [club, lg, country] = h.abroad!;
    assert(!h.team && club && (lg === 'EuroLeague' || LEAGUES[country]?.[lg]), h.last + ': ' + club + ' in the ' + lg);
  }
  assert(away.length >= 35 && overseas.length === 45 && fake(overseas) === 45 - away.length, 'abroad: real players and a few made up');
  const pool = fa.filter((id: number) => !league.db.P[id].gl); // (G League players apart)
  assert(fake(pool) > 0 && fake(pool) < pool.length / 2, 'free agents: mostly real players, a few made up');
  const names = new Set(F.players.map(h => h.first + ' ' + h.last));
  assert(!(Object.values(league.db.P) as any[]).some(p => !p.rl && names.has(p.name)), 'nobody made up shares a real player’s name');
}
// Payrolls, dead money included, as recorded on opening night (salaryswish.com, December 24, 2026); hard caps and exceptions.
{
  const s = league.state,
    N = nums(league),
    at = (nba: string) => s.teams.findIndex((t: any) => t.abbr === SEAT[nba]),
    is = (n: string) => (Object.values(league.db.P) as any[]).find(p => p.rl && p.name === n);
  const REAL = {
    ATL: 201.08,
    BOS: 198.72,
    CHA: 168.58,
    DET: 194.5,
    GSW: 220.84,
    HOU: 202.23,
    MIL: 187.76,
    NYK: 220.86,
    PHI: 207.19,
    SAS: 198.28,
  };
  for (const [k, v] of Object.entries(REAL))
    assert(Math.abs(teamSalary(league, s, at(k)) - v) < 0.08, k + ': payroll ' + teamSalary(league, s, at(k)));
  assert.equal(s.capRules, 'aprons', 'real players come with the NBA’s cap rules');
  assert.equal(N.TAX, 200.4, 'and its tax line');
  let capped = 0;
  s.teams.forEach((t: any) => {
    const c = capState(s, t.tid);
    if (c.hardCap) capped++;
    if (c.hardCap) assert(apronSalary(league, s, t.tid) <= N[c.hardCap as 'AP1'], t.abbr + ' starts under its hard cap');
  });
  assert.equal(capped, 24, 'teams hard-capped on opening night');
  assert.equal(capState(s, at('CHA')).tpe.find((x: any) => x.from === 'LaMelo Ball').amt, 40.77, 'Charlotte’s exception');
  assert.equal(capState(s, at('MIL')).dead.find((x: any) => x.name === 'Damian Lillard').amts[2030], 21.31, 'Milwaukee still pays Lillard');
  const kid = is('Jaden McDaniels'),
    vet = is('LeBron James'),
    old = is('Mike Conley');
  assert(kid.ext.pay == null && league.salAt(kid, 2030) === 40, 'an extension after three more seasons');
  assert(vet.amt === 3.88 && old.amt > 3.8 && league.capHit(old) === 2.45, 'a one-year veteran minimum counts as the two-year one');
  // His pay follows the contract season by season, in free agency and after the new year.
  const uneven = is('Austin Reaves'),
    was = [2028, 2029, 2030].map(y => league.salAt(uneven, y));
  assert.deepEqual(was, [42.95, 46.25, 49.55]);
}
// Years with the team are real: they count from the season he joined it, and start over with a new team.
{
  F.players.forEach(h => assert(h.team ? num(h.with, 2003, 2027) : !h.with, h.first + ' ' + h.last + ': the season he joined his team'));
  const reload: any = Game.load(JSON.parse(JSON.stringify(league.toSave())));
  for (const lg of [league, reload]) {
    const who = (n: string) => (Object.values(lg.db.P) as any[]).find(p => p.name === n),
      at = (p: any) => lg.tidOf(lg.state.rosters, p.id),
      names = ['Stephen Curry', 'Joel Embiid', 'Luka Dončić', 'Brook Lopez', 'LeBron James'];
    assert.deepEqual(
      names.map(n => yearsWithTeam(lg, who(n), at(who(n)))),
      [18, 13, 3, 2, 1],
    );
    const curry = who('Stephen Curry'),
      home = at(curry),
      away = (home + 1) % 30;
    assert.equal(howAcquired(lg, lg.state, curry, home), '#7 pick in 2009');
    assert.equal(howAcquired(lg, lg.state, who('Luka Dončić'), at(who('Luka Dončić'))), '');
    const moved = { ...curry, tx: [...(curry.tx || []), { k: 'trade', from: home, to: away, date: 'Dec 20, 2026', season: 2027 }] };
    assert.equal(yearsWithTeam(lg, moved, away), 1);
  }
}
{
  const injured = (game: Game) => (Object.values(game.db.P) as any[]).filter(p => p.inj);
  const opening = injured(league);
  assert.equal(Object.keys(F.openingInjuries!).length, 66);
  assert.deepEqual(opening.map(p => p.name).sort(), Object.keys(F.openingInjuries!).sort());
  for (const p of opening) {
    const [name, days] = F.openingInjuries![p.name];
    const tid = league.tidOf(league.state.rosters, p.id);
    assert(p.rl && tid >= 0 && p.inj.name === name); // out two days can mean no game missed: some teams start later
    assert.equal(p.inj.until, league.calNow() + days);
    assert.equal(p.inj.games, league.injGamesOnCalendar(league.state, tid, p.inj.until));
    assert.equal(p.injHist.length, 1);
    assert.equal(p.injHist[0].tm, league.state.teams[tid].abbr);
    assert.equal(!!p.preInj, league.isUser(league.state, tid));
  }
  for (const team of league.state.teams) {
    assert(
      league.simTeam(league.state, team.tid).players.every(player => !league.db.P[player.id].inj?.games),
      team.abbr + ' opener', // (one who is back before his team's first game is in its lineup for it)
    );
  }
  const reload = Game.load(JSON.parse(JSON.stringify(league.toSave())));
  assert.equal(injured(reload).length, opening.length);
  const carter = injured(reload).find(p => p.name === 'Devin Carter');
  const simmons = injured(reload).find(p => p.name === 'Ben Simmons');
  reload.healCal({ ...reload.state, day: 2 });
  assert(!carter.inj && carter.injHist[0].back != null && simmons.inj, 'short and long absences heal independently');
  // On every team's first night the ones still out sit, and only they.
  const first = Game.load(JSON.parse(JSON.stringify(league.toSave())));
  for (let day = 0; day < 8; day++) {
    first.setState({ day });
    first.healCal(first.state);
    for (const tid of first.db.days[day].flat()) {
      const out = first.state.rosters[tid].filter((id: number) => first.db.P[id].inj),
        plays = new Set(first.simTeam(first.state, tid).players.map(p => p.id));
      assert(
        out.every((id: number) => first.db.P[id].inj.games >= 1 && !plays.has(id)),
        first.state.teams[tid].abbr + ' day ' + day,
      );
    }
  }
  const healthy = Game.create(11, [0], { real: { ...F, openingInjuries: undefined } });
  assert.equal(injured(healthy).length, 0);
  assert(!healthy.state.noInj && !Object.values(healthy.db.P).some((p: any) => p.preInj || p.injHist?.length));
  const again = Game.load(JSON.parse(JSON.stringify(healthy.toSave())));
  syncPhotos(again.db, F);
  assert.equal(injured(again).length, 0, 'loading a save never reapplies opening injuries');
  assert.equal(injured(league).length, 66, 'a healthy start leaves the roster snapshot and existing leagues alone');
}
{
  const real = (Object.values(league.db.P) as any[]).filter(p => p.rl && !p.cls); // (prospects: scripts/realDraft.mts)
  const urls = real.map(p => officialHeadshot(p.name)).filter(Boolean);
  assert.equal(
    new Set(urls).size,
    real.length - 4,
    'unique NBA links apart from three known placeholders and one player without a picture',
  );
  const luka = real.find(p => p.name === 'Luka Dončić');
  const portrait = (p: any) => renderToStaticMarkup(league.faceEl(p.id, -1));
  assert(portrait(luka).includes('https://cdn.nba.com/headshots/nba/latest/260x190/1629029.png'));
  assert(portrait(real.find(p => p.name === 'Henri Veesaar')).includes('faces/henri-veesaar'));
  assert(!officialHeadshot('Unknown player'));
  luka.faceImg = 'custom.png';
  assert(portrait(luka).includes('custom.png'));
  delete luka.faceImg;
  const loaded = Game.load(JSON.parse(JSON.stringify(league.toSave())));
  assert(renderToStaticMarkup(loaded.faceEl(luka.id, -1)).includes('1629029.png'));
  for (const p of real) {
    const url = officialHeadshot(p.name);
    assert(url || p.photo || p.name === 'Josh Oduro', p.name + ' needs at least one portrait');
    const face = league.faceEl(p.id, -1);
    assert.equal(face.type, url ? OfficialPortrait : p.photo ? RealPortrait : PlainPortrait, p.name);
    assert.equal(face.props.ph, p.photo);
  }
  league.setState({ officialHeadshots: false });
  assert(!portrait(luka).includes('nba.com'));
  for (const p of real) {
    const face = league.faceEl(p.id, -1),
      url = officialHeadshot(p.name);
    assert.equal(face.type, p.photo ? RealPortrait : url ? OfficialPortrait : PlainPortrait, p.name);
    if (p.photo || url) assert.equal(p.photo ? face.props.fallbackUrl : face.props.url, url);
  }
  const alt = Game.load(JSON.parse(JSON.stringify(league.toSave())));
  assert.equal(alt.faceEl(luka.id, -1).type, RealPortrait);
  league.setState({ officialHeadshots: true });
  assert(portrait(luka).includes('1629029.png'));
}
assert(league.state.season === 2027 && league.state.phase === 'regular' && league.state.day === 0, 'opening night');
assert.equal(league.state.teams[league.db.days[0][0][0]].region, 'New York', 'the 2026 champion hosts on opening night');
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
else
  for (let i = 0; i < 20 && league.state.day < 30; i++) {
    await league.sim(30 - league.state.day); // a sim can stop early for news (an injury, an offer); play on
    clr(league);
  }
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
