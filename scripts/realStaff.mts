// The real coaches, general managers and owners of leagues with real players (engine/realStaff.ts): who works where on opening
// night, their real careers, what the texts may say about them (no quotes, no guessed ages or pronouns), what replaces them when
// they go, and that saves keep it all. Run: npx tsx scripts/realStaff.mts
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { Game } from '../src/engine/Game';
import { careerSummary, coachRows, playRows } from '../src/engine/coachCareer';
import { newGms } from '../src/engine/frontOffice';
import { headshotById } from '../src/engine/PlainPortrait';
import { loadRealRoster } from '../src/engine/realRoster';
import {
  asOffice,
  gmAfterYou,
  gmLabel,
  gmTitle,
  ownerFields,
  ownerSays,
  ownerTag,
  realGm,
  realOwner,
  syncStaffPhotos,
} from '../src/engine/realStaff';
import { ageText, coachAge, coachDb, coachOvr, coachWording, coachYears, CR_KEYS, POOL, staffOf } from '../src/engine/staff';
import { SEAT_TID } from '../src/data/realTeams';
import { mulberry32 } from '../src/engine/rng';
import { coachBioDraft, saveCoachBio } from '../src/ui/coachEditing';

const real = await loadRealRoster(),
  R = real.staff!,
  codes = Object.keys(SEAT_TID),
  MIL = SEAT_TID.MIL,
  MIA = SEAT_TID.MIA;
const league = (seed: number, tid: number, extra: any = {}): any => {
  Math.random = mulberry32(seed);
  const g: any = Game.create(seed, [tid], { real, ...extra });
  g.setState({ gmSetup: false });
  return g;
};
const nameOf = (key: string) => R.coaches[key].n.join(' ');

// ── The file ──
{
  assert.equal(codes.length, 30);
  const faces = new Set(readdirSync(new URL('../public/faces', import.meta.url)).map(f => f.replace(/\.webp$/, '')));
  const jobs = codes.flatMap(code => {
    const T = R.teams[code];
    assert.ok(T, code);
    assert.equal(T.asst.length, 3, code);
    assert.ok(T.gm.name && T.owner.name && T.owner.from && T.owner.bio, code);
    assert.ok(T.owner.year >= 1960 && T.owner.year <= 2026, T.owner.name);
    for (const who of [T.gm, T.owner]) assert.ok(!who.ph || faces.has(who.ph), who.name + '’s photo file');
    return [T.hc, T.lead, ...T.asst, T.dev];
  });
  const all = [...jobs, ...R.free];
  assert.equal(new Set(all).size, all.length, 'nobody has two jobs');
  assert.deepEqual(new Set(all), new Set(Object.keys(R.coaches)), 'everyone in the file is used');
  for (const [key, c] of Object.entries(R.coaches)) {
    const nm = nameOf(key);
    assert.ok(c.n.length === 2 && c.n.every(Boolean), key);
    assert.ok(c.a == null || (c.a >= 28 && c.a <= 85), nm + '’s age');
    assert.ok(c.nba == null || headshotById(c.nba), nm + '’s photo number');
    assert.ok(!c.ph || faces.has(c.ph), nm + '’s photo file');
    let last = 0;
    for (const [from, team, job, , v, lv] of c.jobs) {
      assert.ok(from >= last && from + v.length - 1 <= 2026, nm + ': seasons in order, none after 2025–26');
      assert.ok(lv != null || SEAT_TID[team] != null, nm + ' at ' + team);
      if (job && lv == null)
        assert.ok(
          v.every(x => x >= 10 && Math.floor(x / 10000) + Math.floor((x % 10000) / 10) <= 82),
          nm + '’s records',
        );
      last = from;
    }
    for (const [y, team, gp] of c.play || []) assert.ok(y <= 2026 && SEAT_TID[team] != null && gp > 0 && gp <= 82, nm + ' as a player');
    assert.ok(!(c.f && c.u), nm);
  }
}

// ── Opening night ──
const g0 = league(3, MIL);
{
  const s = g0.state,
    db: any[] = Object.values(coachDb(g0));
  for (const code of codes) {
    const tid = SEAT_TID[code],
      T = R.teams[code],
      mine = tid === MIL,
      st = staffOf(g0, tid),
      by = (role: string) => st.filter((c: any) => c.role === role).map((c: any) => c.name);
    assert.deepEqual(by('hc'), mine ? [] : [nameOf(T.hc)], code);
    assert.deepEqual(by('lead'), [nameOf(T.lead)], code);
    assert.deepEqual(new Set(by('asst')), new Set(T.asst.slice(0, mine ? 3 : 2).map(nameOf)), code);
    assert.deepEqual(by('dev'), [nameOf(T.dev)], code);
    assert.ok(
      st.every((c: any) => c.amt > 0 && c.exp >= g0.Y),
      code + ': everyone has a contract',
    );
    const t = s.teams[tid];
    assert.equal(realOwner(t)?.name, T.owner.name);
    assert.equal(realGm(t)?.name, T.gm.name);
  }
  const free = db.filter(c => c.tid == null),
    jenkins = free.find(c => c.name === nameOf(R.teams.MIL.hc));
  assert.equal(free.length, POOL, 'the market is as big as in a made-up league');
  assert.ok(jenkins, 'you have the head coach’s job, so he is out of one');
  assert.equal(free.filter(c => c.rl).length, R.free.length + 1, 'part of the market is real, the rest made up');
  assert.ok(db.every(c => c.rep >= 0 && c.rep <= 100 && CR_KEYS.every(k => c.r[k] >= 1 && c.r[k] <= 99)));
  // How the AI runs a team follows its owner's goal; nobody real plays favorites.
  const archs = new Set(s.teams.map((t: any) => t.arch));
  assert.deepEqual([...archs].sort(), ['Asset Hoarder', 'Frugal Profit-Seeker', 'Hype Focus', 'Win-Now Spender']);
}

// ── Careers ──
{
  const s = g0.state,
    of = (n: string): any => Object.values(coachDb(g0)).find((c: any) => c.name === n),
    sum = (n: string) => careerSummary(coachRows(g0, s, of(n))),
    kerr = sum('Steve Kerr'),
    spo = of('Erik Spoelstra');
  assert.deepEqual([kerr.nbaW, kerr.nbaL, kerr.hcRings], [604, 353, 4]);
  assert.deepEqual([sum('Erik Spoelstra').hcRings, sum('Erik Spoelstra').asstRings], [2, 1]);
  assert.equal(sum('Dusty May').nbaW, 0, 'college wins aren’t NBA wins');
  assert.equal(sum('Dusty May').hcW, 190);
  assert.equal(coachAge(g0, spo), 55, 'his age on opening night');
  assert.deepEqual(of('Mike Brown').coy, [2009, 2023], 'Coach of the Year');
  assert.ok(playRows(g0, s, of('Sam Cassell')).some((r: any) => r.season === 2000 && r.team === 'MKE' && r.gp === 81));
  // Seasons that aren't on record are never made up.
  for (const [key, h] of Object.entries(R.coaches)) {
    const c = of(nameOf(key));
    if (!c) continue; // a third assistant of an AI team
    const rows = coachRows(g0, s, c).filter((r: any) => r.season < g0.Y),
      n = h.jobs.reduce((a, j) => a + j[4].length, 0);
    assert.equal(rows.length, n, c.name + '’s seasons');
    assert.ok(h.jobs.length || !coachYears(g0, c), c.name);
    assert.equal(playRows(g0, s, c).length, h.play?.length || 0, c.name + ' as a player');
    assert.equal(ageText(g0, c), h.a ? String(h.a) : '—');
    assert.equal(c.nat, h.c || '');
  }
}

// ── What the texts say ──
{
  const t = g0.state.teams[MIA];
  assert.deepEqual(ownerSays(t), { who: 'The owner’s office', role: 'Miami Flamingos' });
  assert.match(ownerTag(t), /^goal: /);
  assert.equal(gmLabel(t), 'President Pat Riley');
  assert.equal(gmTitle(g0.state.teams[SEAT_TID.BKN]), 'General manager');
  assert.deepEqual(ownerSays({ ...t, owner: 'Someone Else' }).who, 'Someone Else', 'a new owner speaks for himself');
  assert.equal(asOffice('I like my team. Maybe I’m early, but I trust you.'), 'We like our team. Maybe we’re early, but we trust you.');
  assert.equal(
    coachWording({ they: 1 } as any, 'He’s under contract, so he leaves when his deal ends.'),
    'They’re under contract, so they leave when their deal ends.',
  );
  assert.equal(coachWording({ fem: true } as any, 'he leaves'), 'she leaves');
  assert.equal(coachWording({} as any, 'he leaves'), 'he leaves');
}

// God Mode: an unknown gender shows as not set, stays that way until one is picked, and the texts follow the pick.
{
  const g = league(8, MIA),
    c: any = Object.values(coachDb(g)).find((x: any) => x.rl && x.they && x.tid != null);
  g.setState({ god: true });
  const d = coachBioDraft(g, c);
  assert.equal(d.they, 1);
  assert.equal(saveCoachBio(g, c.id, d), '');
  assert.equal(c.they, 1, 'nothing picked');
  assert.equal(saveCoachBio(g, c.id, { ...d, they: undefined }), '');
  assert.equal(coachWording(c, 'he leaves'), 'he leaves');
  assert.equal(coachBioDraft(g, c).they, undefined);
  assert.equal(saveCoachBio(g, c.id, { ...coachBioDraft(g, c), fem: true }), '');
  assert.equal(coachWording(c, 'he leaves'), 'she leaves');
}

// ── Photos: a save can't point the game at another site ──
for (const bad of ['1787', '../x', 'https://example.com/a.png', -4, 1.5, NaN, null, undefined, {}])
  assert.equal(headshotById(bad), undefined);

// ── Who comes after them ──
{
  // You gave up the team within the season you took it: its GM is still there. Later the team has hired somebody else.
  const g = league(5, MIL),
    t = g.state.teams[MIL];
  assert.deepEqual(gmAfterYou(g, t), {});
  const later = gmAfterYou({ Y: 2028 } as any, t) as any;
  assert.ok(later.gm && later.gm !== 'Jon Horst' && realGm({ ...t, ...later }) === null);
  // A fired GM is gone by opening night, whoever hires the next one.
  const log: any[] = [],
    teams = newGms(g, { ...g.state, jobs: { vacancies: [{ tid: MIA }] } }, log);
  assert.ok(realGm(teams[MIA]) === null && teams[MIA].gm !== 'Pat Riley' && log.length === 1);
  assert.equal(realGm(teams[SEAT_TID.OKC])?.name, 'Sam Presti');
  // Spectator Mode: nobody is replaced, every team has its head coach.
  const w = league(6, 0, { spectate: true });
  assert.ok(codes.every(code => staffOf(w, SEAT_TID[code]).some((c: any) => c.role === 'hc' && c.name === nameOf(R.teams[code].hc))));
  // The owner's fields come and go together.
  assert.equal(realOwner(ownerFields(R.teams.LAC.owner))?.name, 'Steve Ballmer');
}

// ── Save and load ──
{
  const g: any = Game.load(structuredClone(g0.toSave())),
    pick = (x: any) =>
      Object.values(coachDb(x)).map((c: any) => [
        c.name,
        c.tid,
        c.role,
        c.rl,
        c.nba,
        c.photo,
        coachOvr(c),
        c.rep,
        coachRows(x, x.state, c).length,
      ]);
  assert.deepEqual(pick(g), pick(g0));
  assert.equal(realOwner(g.state.teams[MIA])?.name, R.teams.MIA.owner.name);
  // A league from before a photo existed gets it, and loses one the game no longer has.
  const old = structuredClone(R),
    kidd: any = Object.values(coachDb(g)).find((c: any) => c.name === 'Jason Kidd');
  assert.ok(kidd.photo && realGm(g.state.teams[MIA])?.ph && realOwner(g.state.teams[MIA])?.ph, 'photos of all three kinds');
  [...Object.values(old.coaches), ...Object.values(old.teams).flatMap(T => [T.gm, T.owner])].forEach(o => delete o.ph);
  assert.ok(syncStaffPhotos(g, old) && !syncStaffPhotos(g, old) && !kidd.photo && !realGm(g.state.teams[MIA])?.ph);
  assert.ok(syncStaffPhotos(g, R) && !syncStaffPhotos(g, R), 'photos reach a started league');
  assert.deepEqual(pick(g), pick(g0));
  assert.equal(realOwner(g.state.teams[MIA])?.ph, R.teams.MIA.owner.ph);
}

// ── A league with made-up players has nobody real ──
{
  Math.random = mulberry32(3);
  const g: any = Game.create(3, [0]);
  assert.ok(Object.values(coachDb(g)).every((c: any) => !c.rl && !c.nba && !c.photo));
  assert.ok(g.state.teams.every((t: any) => !t.ownerR && !t.gmR));
}
console.log('realStaff: ok', Object.keys(R.coaches).length, 'coaches');
