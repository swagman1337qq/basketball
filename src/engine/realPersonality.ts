// The personalities of the real players (2026-12-31, data/nba-personalities.json; how each was decided: docs/REAL_ROSTER_FORMAT.md,
// "Personalities"): what drives him, his traits and his work ethic, each with the fact behind it: six seasons of play-by-play
// (technical fouls, charges, late-game plays), awards and votes, contracts he signed or turned down. Whoever has nothing on record
// that stands out stays neutral, and nobody is called egotistic, selfish, streaky or crowd-fed: no fact says that about a man.
// The draft class stays neutral as well.
import { workLabel } from './development';
import type { Game } from './Game';
import { addNotice } from './preFA';
import { BALANCED, type RealRoster } from './realRoster';
import { FLASHY } from './sim';
import { HABIT_K } from './tendencies';
import { TRAIT } from './traits';

export interface RealPersonality {
  mot?: string; // what drives him, if one thing counts double,
  why?: string; // and the fact behind it
  work?: number; // work ethic (50: normal)
  works?: string;
  traits?: Record<string, string>; // trait (traits.ts): the fact behind it
}
export type RealPersonalities = Record<string, RealPersonality>;

let facts: RealPersonalities = {}; // kept from the file, for the profile (it isn't in the save)
export const learnPersonalities = (R: Pick<RealRoster, 'personalities'>) => void (facts = R.personalities || {});
// What the file says about him, as far as it's still so: he can change in a league, or be changed in God Mode.
export function personalityFacts(p: any): RealPersonality | null {
  const f = p?.rl && !p.cardName ? facts[p.name] : null;
  if (!f || !p.pers) return null;
  return {
    why: f.mot === p.pers.mot ? f.why : undefined,
    works: f.work === p.pers.work ? f.works : undefined,
    traits: Object.fromEntries(Object.entries(f.traits || {}).filter(([k]) => p.pers[k])),
  };
}

// Give a real player his, wherever he still is as neutral as he was made (realRoster.ts takeIdentity): a motive, a work ethic or a
// trait he got since, in the league or by hand, stays. The way he plays stays as well: his shots, assists and turnovers are his real
// ones already. Returns what's new about him, in words, or null if nothing is.
export function givePersonality(p: any, f?: RealPersonality): string[] | null {
  if (!f || !p.pers) return null;
  const got: string[] = [],
    add: any = {};
  if (f.mot && p.pers.mot === BALANCED) {
    add.mot = f.mot;
    got.push('driven by ' + f.mot.toLowerCase());
  }
  if (f.work && p.pers.work === 50) {
    add.work = f.work;
    if (f.work >= 60) got.push(workLabel(f.work).toLowerCase());
  }
  for (const k of Object.keys(f.traits || {})) {
    if (p.pers[k] !== undefined || (k === 'team' && (p.pers.alpha || p.pers.padder))) continue;
    add[k] = true;
    got.push(TRAIT[k].label.toLowerCase());
  }
  if (!Object.keys(add).length) return null;
  Object.assign(p.pers, add);
  const own = Object.keys(add).filter(k => TRAIT[k]);
  if (own.length && p.tenBase) p.tenBase.has = own;
  if (add.flashy && p.tenBase?.ten && !p.tenLock) {
    p.tenBase.pass = +((p.tenBase.pass ?? 1) / FLASHY.pass).toFixed(3);
    for (const t of [p.ten, p.tenBase.ten]) t.turnovers = +Math.max(2, (t.turnovers ?? 50) - HABIT_K * Math.log(FLASHY.tov)).toFixed(1);
  }
  return got;
}

// A league from before 2026-12-31 gets them once. A mail lists your players.
export function syncPersonalities(g: Game, R: RealRoster): boolean {
  const db: any = g.db,
    s = g.state,
    mine: string[] = [];
  if (db.persV) return false;
  db.persV = 1;
  let changed = false;
  for (const p of Object.values(db.P) as any[]) {
    if (!p.rl || !p.r || p.retired || p.gone || p.cardName || p.cardPreset) continue;
    const got = givePersonality(p, R.personalities?.[p.name]);
    if (!got) continue;
    changed = true;
    if (got.length && g.isUser(s, g.tidOf(s.rosters, p.id))) mine.push(p.name + ': ' + got.join(', '));
  }
  if (!changed) return false;
  g.setState((st: any) => ({
    notices: addNotice(st, {
      tone: 'info',
      title: 'Real players have personalities now',
      lines: [
        'What drives him, how hard he works and what he’s like, from his real career. The fact behind each one is on his profile. Whoever has nothing that stands out stays neutral.',
        ...(mine.length ? ['Your team:', ...mine] : []),
      ],
    }),
  }));
  return true;
}
