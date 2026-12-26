// Three-point confidence (2026-12-26). A player who keeps missing his threes takes fewer of them until they fall again, and
// one whose threes keep falling takes a few more. A proven shooter never cuts back.
//
// It looks at what he made lately against what he should have made: every three has its own chance in the game (his rating,
// the defense, how he got the shot), so a bad shooter who shoots like himself hasn't lost anything, and a good one who is far
// under his own level has. A streaky shooter's cold weeks count as misses, not as harder shots. Regular season and playoffs;
// a new season starts fresh. Kept on the player as p.t3 = [taken, made, should have made], older threes fading.
// (NBA, 2021–26: a season five points under his usual, a player who isn't proven takes about 3% fewer threes a minute the next
// one, after one five points over 10% more; the proven ones take the same. Here it's stronger and faster, so you can see it.)
// It changes only what he does in games (Game.simTeam), not the style on his profile. A style frozen in God Mode stays put.
import { yosOf } from './cba';
import type { Game } from './Game';
import type { Tend } from './sim';

export const FORM = {
  fade: 80, // threes: one taken this many ago counts 1/e as much, so it's about his last 150
  month: 0.75, // what's left of it at the start of a month in season: time off and practice
  prior: 80, // threes at his own level it's weighed against
  few: 20, // with this many on record it counts half: one bad night isn't a slump (0 of 9: a tenth fewer)
  full: 0.032, // as low or as high as it gets: about 10 points under or over his level lately
  cold: 0.25, // the most threes he gives up
  hot: 0.15, // and the most he adds
};
// Proven: this many career threes at this rate (Curry, LeBron, Durant, Dončić and Jokić all are; 129 of the NBA's players). A
// generated veteran's seasons before the league began aren't on record: these years and this rating stand in for them (five in
// six of the real players who have both are proven).
export const PROVEN = { made: 500, pct: 0.33, years: 6, tp: 55 };

const cl = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export function noteThrees(p: any, taken: number, made: number, should: number | undefined) {
  if (!(taken > 0) || !Number.isFinite(should)) return;
  const k = Math.exp(-taken / FORM.fade),
    was = p.t3 || [0, 0, 0];
  p.t3 = [taken, made, should as number].map((v, i) => +(was[i] * k + v).toFixed(2));
}
export function fadeThrees(p: any) {
  if (p?.t3) p.t3 = p.t3.map((v: number) => +(v * FORM.month).toFixed(2));
}

export function careerThrees(p: any) {
  let made = 0,
    taken = 0;
  for (const r of p.stats || [])
    if (!r.po) {
      made += r.tpm || 0;
      taken += r.tpa || 0;
    }
  return { made, taken, pct: taken ? made / taken : 0 };
}
export function provenShooter(g: Game, p: any): boolean {
  const c = careerThrees(p);
  if (c.made >= PROVEN.made) return c.pct >= PROVEN.pct;
  if (p.rl || (p.r?.tp ?? 0) < PROVEN.tp || (p.yos0 ?? 0) < 1) return false; // yos0: seasons from before the league
  return yosOf(g, p) >= PROVEN.years;
}

// −1 (as cold as it gets) to 1 (as hot).
export function formOf(p: any): number {
  const [taken, made, should] = p?.t3 || [0, 0, 0];
  return taken > 0 ? cl((((made - should) / (taken + FORM.prior)) * taken) / (taken + FORM.few) / FORM.full, -1, 1) : 0;
}
// How many threes he takes, against his usual.
export function threeFactor(g: Game, p: any): number {
  const form = p.tenLock ? 0 : formOf(p);
  if (form >= 0) return 1 + FORM.hot * form;
  return provenShooter(g, p) ? 1 : 1 + FORM.cold * form;
}
// His part of the game with that many threes: half of the ones he passes up become other shots of his, the other half somebody
// else's (his shot volume goes down a little); the other way around when he's hot. `TELLS`: in a game some threes come to him
// whatever he likes to do, so what he sets out to do changes a bit more than what he ends up doing (measured: 98 players cold,
// then hot, in the same 900 games).
const TELLS = 1.2;
export function withConfidence(t: Tend | undefined, factor: number): Tend | undefined {
  const z = t?.zs;
  if (!t || !z || factor === 1) return t;
  const f = Math.pow(factor, TELLS),
    three = z.c3 + z.atb,
    other = z.rim + z.mid,
    moved = (three * (1 - f)) / 2,
    all = three + other - moved;
  if (!(three > 0) || !(other > 0)) return t;
  const k = (other + moved) / other / all;
  return { ...t, zs: { rim: z.rim * k, mid: z.mid * k, c3: (z.c3 * f) / all, atb: (z.atb * f) / all }, usg: (t.usg ?? 1) * all };
}

// For his profile: a word for it, and why. Nothing for a player who doesn't take threes or whose style is frozen.
export function confidenceRead(g: Game, p: any): { word: 'Low' | 'Normal' | 'High'; text: string } | null {
  if (!p?.r || p.tenLock || (p.ten?.c3 || 0) + (p.ten?.atb || 0) < 5) return null;
  const [taken, made, should] = p.t3 || [0, 0, 0],
    f = threeFactor(g, p),
    cold = formOf(p) < -0.3,
    c = careerThrees(p),
    who =
      'a proven shooter' +
      (c.made >= PROVEN.made ? ` (${c.made.toLocaleString('en-US')} career threes, ${Math.round(100 * c.pct)}% made)` : ''),
    proven = provenShooter(g, p);
  if (taken < 15)
    return {
      word: 'Normal',
      text: proven
        ? `He is ${who}: he keeps shooting even when his threes don’t fall.`
        : 'It drops when he keeps missing threes he should make, and rises when they keep falling.',
    };
  const pct = (v: number) => Math.round((100 * v) / taken) + '%',
    lately = `Lately he makes ${pct(made)} of his threes and should make about ${pct(should)}.`;
  if (f >= 1.05) return { word: 'High', text: `${lately} He takes ${Math.round(100 * (f - 1))}% more of them while it lasts.` };
  if (f <= 0.95) return { word: 'Low', text: `${lately} He takes ${Math.round(100 * (1 - f))}% fewer until they fall again.` };
  return { word: 'Normal', text: cold && proven ? `${lately} But he is ${who}, so he keeps shooting.` : lately };
}
