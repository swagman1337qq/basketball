// The real players' personalities (engine/realPersonality.ts, data/nba-personalities.json): each comes with a fact, nobody gets one
// nobody can know, a new league and one under way end up with the same, what was changed by hand stays, scouts don't make
// anything up about a real player, and his shots, assists and turnovers stay his real ones.
// Run: npx tsx scripts/realPersonality.mts
import assert from 'node:assert/strict';
import type { Game } from '../src/engine/Game';
import { learnPersonalities, personalityFacts, type RealPersonality, syncPersonalities } from '../src/engine/realPersonality';
import { BALANCED, loadRealRoster } from '../src/engine/realRoster';
import { mulberry32 } from '../src/engine/rng';
import { FLASHY, GameSim, passPull, turnoverWeight } from '../src/engine/sim';
import { effTend, targetTen } from '../src/engine/tendencies';
import { TRAIT, traitDesc, traitRead } from '../src/engine/traits';
import { newLeague } from './lib/headless.mts';

const R = await loadRealRoster(),
  F = R.personalities!,
  names = new Set(R.players.map(h => h.first + ' ' + h.last)),
  KNOWN = ['volatile', 'pro', 'team', 'touches', 'heat', 'fearless', 'clutch', 'flashy', 'prone', 'legacy', 'villain'],
  MOTIVES = ['Winning', 'Money', 'Loyalty', 'Playing time'],
  of = (f?: RealPersonality) => ({
    mot: f?.mot ?? BALANCED,
    work: f?.work ?? 50,
    mal: 50,
    ...Object.fromEntries(Object.keys(f?.traits || {}).map(k => [k, true])),
  });

// ── The file ──
for (const [name, f] of Object.entries(F)) {
  assert(names.has(name), name + ' is in the roster');
  assert(!f.mot || (MOTIVES.includes(f.mot) && f.why), name + ': a motive with a fact');
  assert(!f.work || (f.work >= 50 && f.work <= 85), name + ': nobody is called lazy (' + f.work + ')'); // a pick who faded may have been hurt
  assert((f.work ?? 50) < 60 || f.works, name + ': hard work with a fact');
  const t = Object.entries(f.traits || {});
  assert(t.length <= 4, name + ': his most telling traits only');
  t.forEach(([k, why]) => assert(KNOWN.includes(k) && why.length > 15, name + ': ' + k + ' with a fact'));
}
const some = Object.values(F).filter(f => f.mot || f.traits || (f.work ?? 50) >= 60).length;
assert(some >= 400, some + ' players have something of their own');
assert(!R.prospects!.some(h => F[h.first + ' ' + h.last]), 'the draft class stays neutral');

// The same style (a flashy passer's habit apart, checked below).
const same = (who: string, now: any, was: any) =>
  Object.keys(was)
    .filter(k => k !== 'turnovers')
    .forEach(k => assert(Math.abs(now[k] - was[k]) <= 0.1, `${who}: ${k} ${was[k]} → ${now[k]}`));

// ── A new league ──
const g: any = newLeague(6, R),
  P = g.db.P,
  men = (Object.values(P) as any[]).filter(p => p.rl && names.has(p.name)),
  man = (n: string) => men.find(p => p.name === n)!;
for (const p of men) assert.deepEqual(p.pers, of(F[p.name]), p.name + ' has his own');
assert.equal(syncPersonalities(g, R), false, 'a new league has them from the start');
{
  // The same league without them: everybody as good as before, and he plays the same way.
  const g2: any = newLeague(6, { ...R, personalities: undefined }),
    plain = new Map((Object.values(g2.db.P) as any[]).filter(p => p.rl).map(p => [p.name, p]));
  for (const p of men) {
    const q = plain.get(p.name);
    assert(p.ovr === q.ovr && p.tpot === q.tpot, p.name + ': the same overall and potential');
    same(p.name, p.ten, q.ten);
  }
}

// ── His heat checks and frustrated shots are in his real numbers: in the same games with and without them he shoots as often and as well ──
{
  const st = g.state,
    play = (moods: boolean) => {
      const T = st.teams.map((t: any) => g.simTeam(st, t.tid)),
        who = new Set<number>(),
        sum = { n: 0, made: 0, min: 0 };
      for (const p of T.flatMap((t: any) => t.players)) {
        if (!p.heat && !p.volatile) continue;
        who.add(p.id);
        if (!moods) Object.assign(p, { heat: false, volatile: false });
      }
      const onShot = (e: any) => {
        if (!who.has(e.shooterId)) return;
        sum.n += e.fouled ? e.probability : 1;
        sum.made += e.probability;
      };
      for (let i = 0; i < 300; i++) {
        Math.random = mulberry32(900001 + i * 7);
        const [a, b] = [T[i % 30], T[(i + 1 + (Math.floor(i / 30) % 29)) % 30]],
          r: any = new GameSim(a, b, { norms: g.db.norms, onShot }).run();
        for (const side of [r.home, r.away]) who.forEach(id => (sum.min += side.box?.[id]?.min || 0));
      }
      return { fg: sum.made / sum.n, shots: (36 * sum.n) / sum.min };
    },
    off = play(false),
    on = play(true);
  console.log(
    `heat checkers and volatile players: ${(100 * off.fg).toFixed(1)}% on ${off.shots.toFixed(1)} shots, with their moods ${(100 * on.fg).toFixed(1)}% on ${on.shots.toFixed(1)}`,
  );
  assert(Math.abs(on.fg - off.fg) < 0.008 && Math.abs(on.shots - off.shots) < 0.5, 'his season is his own');
}

// ── Scouts and the profile: what's known is shown, nothing else ──
const s = g.state,
  away = men.filter(p => !g.isUser(s, g.tidOf(s.rosters, p.id)));
for (const p of away) {
  const read = traitRead(g, s, p);
  assert.deepEqual(read.keys.slice().sort(), Object.keys(F[p.name]?.traits || {}).sort(), p.name + ': as he is, by every scout');
}
{
  const p = man('Draymond Green'),
    f = personalityFacts(p)!;
  assert(f.traits!.volatile && f.why && f.works, 'the facts are on his profile');
  assert(!/mood|unhappy|problem/.test(traitDesc(TRAIT.volatile, p)), 'and nothing about his character');
  delete p.pers.volatile;
  p.pers.mot = 'Money';
  assert(!personalityFacts(p)!.traits!.volatile && !personalityFacts(p)!.why, 'what no longer holds has no fact behind it');
  Object.assign(p.pers, of(F[p.name]));
  p.cardName = 'My own Green';
  assert.equal(personalityFacts(p), null, 'nor has another man’s card');
  delete p.cardName;
}

// ── A league under way ──
const habits = (g: Game, p: any) => {
    const tend = effTend(p)!,
      flashy = !!p.pers.flashy;
    return {
      ten: targetTen(p),
      pass: passPull({ r: p.r, feel: p.intg.feel, roles: g.rolesOf(p), tend }) * (flashy ? FLASHY.pass : 1),
      tov: turnoverWeight({ r: p.r, tend, flashy }, 1),
    };
  },
  old: any = newLeague(6, { ...R, personalities: undefined }),
  O = (Object.values(old.db.P) as any[]).filter(p => p.rl && names.has(p.name)),
  one = (n: string) => O.find(p => p.name === n)!;
delete old.db.persV;
const trae = one('Trae Young'),
  dort = one('Luguentz Dort'),
  cur = one('Stephen Curry'),
  jok = one('Nikola Jokić'),
  bam = one('Bam Adebayo');
Object.assign(trae.pers, { mot: 'Fame', volatile: false }); // changed by hand
dort.pers.work = 20;
cur.cardName = 'My own Curry';
bam.pers.team = true; // learned from a teammate
jok.r.pss += 4; // got better since
const was = new Map(O.map(p => [p.id, habits(old, p)]));
assert.equal(syncPersonalities(old, R), true);
for (const p of O) {
  const now = habits(old, p),
    w = was.get(p.id)!;
  if (!p.tenBase) continue;
  same(p.name, now.ten, w.ten);
  assert(Math.abs(now.pass / w.pass - 1) < 0.01, p.name + ': his assists stay');
  if ((p.ten.turnovers ?? 50) > 2)
    assert(Math.abs(now.tov / w.tov - 1) < 0.01, `${p.name}: his turnovers stay (${w.tov.toFixed(3)} → ${now.tov.toFixed(3)})`);
}
assert(trae.pers.mot === 'Fame' && trae.pers.volatile === false && trae.pers.flashy, 'what you changed stays, the rest comes');
assert(dort.pers.work === 20 && cur.pers.mot === BALANCED && !cur.pers.clutch, 'an edited work ethic and a card stay');
assert(bam.pers.team && bam.pers.pro, 'what he learned stays');
const rest = O.filter(p => ![trae, dort, cur, bam].includes(p));
for (const p of rest) assert.deepEqual(p.pers, of(F[p.name]), p.name + ': the same as in a new league');
const mail = old.state.mail.find((m: any) => m.title === 'Real players have personalities now');
assert(mail?.lines.length > 5, 'a mail lists your players');
assert.equal(syncPersonalities(old, R), false, 'once');

learnPersonalities({});
assert.equal(personalityFacts(man('Trae Young')), null, 'without the file (offline) the profile shows him without facts');
console.log(`real personalities: ${Object.keys(F).length} in the file, ${some} with something of their own, the rest neutral`);
