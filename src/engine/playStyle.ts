// What a player's style comes to in games (2026-12-27): his usage rate (USG%: the share of his team's plays he ends with a shot, a
// trip to the line or a turnover while he's on the floor), his assist rate (AST%: the share of his teammates' baskets he sets up),
// and the sentence that opens Playing style on his profile.
//
// The usage and ball dominance settings of a style (tendencies.ts) are weights. In a game his part is his weight, which his skills
// count toward too, against the four others on the floor; and a real player's weight is tuned to give him his real part next to his
// real teammates. Read as if they were his part, they made Jokić, Antetokounmpo and Harden "low-usage role players", and
// Antetokounmpo's 37% usage "22% of plays". So the weights go through what a game does with them (sim.ts): who shoots (Inside feeds
// the big men, Ball movement evens it out, and nobody gets past the ceiling), who draws the fouls, who loses the ball, who puts
// misses back, and who makes the pass. A prospect's part is what he does for his college or club (amateurStats.ts), his last season
// on record once he has one; anybody else without a team is set among typical NBA players.
//
// Against 440 rotation players' games in two leagues of real players and 450 in two generated ones, usage is off by 1.3 to 1.9
// points on average (the weights alone: 2.7 to 4.5), assist rate by 2 to 2.6 (scripts/playStyle.mts watches both).
import { amateurPart, classStats } from './amateurStats';
import type { Game } from './Game';
import { BASE, foulDrawWeight, PASS_KNEE, PASS_SLOPE, passPull, rebPull, scorerUsageHeadroom, turnoverWeight, usageRaw } from './sim';
import { INSIDE_USE, MOVE_USE } from './tactics';
import { CRE_TEN, effTend, ensureTen, senseLine, typShare, usgMult, ZONE_TEN, type CreTen, type ZoneTen } from './tendencies';

export interface Part {
  usg: number; // USG%, 20 typical
  ast: number; // AST%, about 15 typical
}
// A team's plays in a game (as Game.usgOf counts them), and how many of its shots are putbacks.
const SHOTS = 89.1,
  FREE = 0.44 * 23.5,
  PUTBACKS = 6,
  PLAYS = SHOTS + FREE + BASE.tov;
const CEILING = 0.33, // the most of the shots one man gets, a great scorer a little more (sim.ts USG_CAP)
  UNIT = 0.3, // starters share the floor with starters more than with the bench, and the bench with the bench
  SET_UP = 0.69; // AST% for each point of his share of the passes

type Weight = 'use' | 'foul' | 'lost' | 'board' | 'pass';
type Man = Record<Weight, number> & { min: number; first: boolean };

// A player as a game reads him. `usage`: with another usage setting (while it's being edited).
function asPlayed(g: Game, p: any, usage?: number) {
  const tend = effTend(p) || {};
  if (usage != null) tend.usg = usgMult(usage, p.ten?.dom ?? 50);
  return { ...p, tend, roles: g.rolesOf(p), alpha: p.pers?.alpha, flashy: !!p.pers?.flashy, feel: p.intg?.feel ?? 50 };
}
// His weights: for the shots in his team's offense, and for what depends on how many he takes (`use`).
const useOf = (q: any, off?: string) =>
  Math.pow(usageRaw(q), off === 'Ball movement' ? MOVE_USE : 1) *
  (q.pers?.padder ? 1.12 : 1) *
  (off === 'Inside' && q.grp === 'B' ? INSIDE_USE : 1);
const weights = (q: any, use: number): Record<Weight, number> => ({
  use,
  foul: foulDrawWeight(q, use),
  lost: turnoverWeight(q, use),
  board: rebPull(q, true),
  pass: passPull(q) * (q.pers?.padder ? 0.85 : 1) * (q.flashy ? 1.12 : 1),
});
const manOf = (g: Game, p: any, min: number, first: boolean, off?: string): Man => {
  const q = asPlayed(g, p);
  return { ...weights(q, useOf(q, off)), min, first };
};
const mean = (men: Man[], k: Weight, w: (m: Man) => number) => {
  let sum = 0,
    of = 0;
  for (const m of men) {
    sum += m[k] * w(m);
    of += w(m);
  }
  return of ? sum / of : 0;
};

// Every team's rotation, for players without a team: once for the league's norms (they change with the season).
const LEAGUE = new WeakMap<object, Man[]>();
function leagueMen(g: Game): Man[] {
  const key = g.db.norms || g.db;
  let men = LEAGUE.get(key);
  if (!men) {
    const P = g.db.P as Record<number, any>;
    men = Object.values(g.state.rosters as Record<number, number[]>).flatMap(ids =>
      ids
        .map(id => P[id])
        .sort((a, b) => b.ovr - a.ovr)
        .slice(0, 9)
        .map((p, i) => manOf(g, p, i < 5 ? 32 : 18, i < 5)),
    );
    LEAGUE.set(key, men);
  }
  return men;
}
const isProspect = (p: any) => !!p.cls && !p.dr && !p.undrafted;

// His part in the offense, as a function of his usage setting (his own when none is given), so an editor can turn a usage rate
// into the setting that gives it.
export function partAt(g: Game, p: any): (usage?: number) => Part {
  ensureTen(p);
  const s = g.state,
    P = g.db.P as Record<number, any>,
    tid = P[p.id] === p ? g.tidOf(s.rosters, p.id) : -1; // (a card in the editor isn't in the league)
  if (tid < 0 && isProspect(p)) return usage => amateurPart(p, usage);
  let mates: Man[], off: string | undefined;
  const mine = { first: false };
  if (tid >= 0) {
    const min = g.minutesNow(s, tid),
      ids = Object.keys(min)
        .map(Number)
        .filter(id => id !== p.id && min[id] > 0)
        .sort((a, b) => min[b] - min[a]);
    off = g.effTactics(s, tid).off;
    // In the first five: more minutes than the fifth of the others, or as good when he can't play now.
    const fifth = ids[4];
    mine.first = fifth == null || (min[p.id] != null ? min[p.id] > min[fifth] : p.ovr >= P[fifth].ovr);
    mates = ids.map((id, i) => manOf(g, P[id], min[id], i < (mine.first ? 4 : 5), off));
  } else mates = leagueMen(g);
  if (!mates.length) mates = leagueMen(g);
  const near = (m: Man) => m.min * (tid < 0 ? 1 : m.first === mine.first ? 1 + UNIT : 1 - UNIT),
    typ = Object.fromEntries((['use', 'foul', 'lost', 'board', 'pass'] as Weight[]).map(k => [k, mean(mates, k, near)])) as Record<
      Weight,
      number
    >,
    top = CEILING + scorerUsageHeadroom(p.r);
  return usage => {
    const q = asPlayed(g, p, usage),
      me = weights(q, Math.min(useOf(q, off), (top / (1 - top)) * 4 * typ.use)),
      share = (k: Weight, others: number) => me[k] / Math.max(1e-9, me[k] + others * typ[k]);
    let pass = share('pass', 3); // one of the four is the shooter
    if (pass > PASS_KNEE) pass = PASS_KNEE + (pass - PASS_KNEE) * PASS_SLOPE;
    return {
      usg:
        (100 *
          ((SHOTS - PUTBACKS) * share('use', 4) + FREE * share('foul', 4) + BASE.tov * share('lost', 4) + PUTBACKS * share('board', 4))) /
        PLAYS,
      ast: 100 * SET_UP * pass,
    };
  };
}
// His part as it stands.
export function partOf(g: Game, p: any): Part {
  const cls = isProspect(p) && g.tidOf(g.state.rosters, p.id) < 0 ? g.db.cls?.[p.cls] : null,
    last = cls?.includes(p.id)
      ? classStats(g, p.cls, cls, g.state.gv || 0)
          [p.id]?.filter(l => l.gp >= 5)
          .pop()
      : null;
  return last ? { usg: last.adv.usgp, ast: last.adv.astp } : partAt(g, p)();
}
// What he has really done this season, once he has played enough to say (his main team's baskets for the assist rate, as the Stats
// tab counts it).
export function partPlayed(g: Game, p: any): Part | null {
  const t = g.seasonTotals(p, g.Y),
    team = t && g.state.tstats?.[t._tid];
  if (!t || t.gp < 5 || t.fga < 20) return null;
  const others = team?.gp ? (t.min / (48 * team.gp)) * team.fgm - t.fgm : 0;
  return { usg: g.usgOf(t), ast: others > 0 ? (100 * t.ast) / others : 0 };
}
// The usage setting that gives him this usage rate (God Mode).
export function usageFor(at: (usage?: number) => Part, usg: number) {
  let lo = 2,
    hi = 98;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (at(mid).usg < usg) lo = mid;
    else hi = mid;
  }
  return Math.round(((lo + hi) / 2) * 10) / 10;
}

// His part in one phrase. Usage: about one rotation player in six is at 24% or more (a team's first option), a third under 16.5%.
// Assists: one in six sets up 24% or more of his teammates' baskets, one in four under 9%.
export const HIGH = { usg: 24, ast: 24 },
  LOW = { usg: 16.5, ast: 9 };
export function roleOf(part: Part, ten: any): string {
  const band = (k: 'usg' | 'ast') => (part[k] >= HIGH[k] ? 2 : part[k] < LOW[k] ? 0 : 1),
    jumpers = (ten?.mid ?? 0) + (ten?.c3 ?? 0) + (ten?.atb ?? 0),
    few = jumpers < 50 ? 'A low-usage finisher' : (ten?.cns ?? 0) >= 45 ? 'A low-usage spot-up shooter' : 'A low-usage player';
  return [
    [few, 'A low-usage player', 'A pass-first floor general who rarely shoots'],
    ['Scores off the ball', 'A balanced option', 'A pass-first creator'],
    ['A volume scorer who rarely sets others up', 'A volume scorer who also makes plays', 'A ball-dominant scorer and creator'],
  ][band('usg')][band('ast')];
}

// What he leans on, his two or three strongest: a kind of shot he takes at least 1.4 times as often as is typical, and on at least 8
// of every 100 shots. How he creates his jumpers counts by all his shots too: a few stepbacks don't make a non-shooter "heavy on
// stepbacks" because they're half of his ten jumpers.
const STYLE: Record<ZoneTen | CreTen | 'ftr', string> = {
  ra: 'shots at the rim',
  paint: 'floaters and hooks',
  mid: 'mid-range shots',
  c3: 'corner threes',
  atb: 'threes above the break',
  cns: 'catch-and-shoot jumpers',
  pullup: 'pull-up jumpers',
  step: 'stepbacks',
  fade: 'fadeaways',
  ftr: 'trips to the line',
};
const JUMPERS = (typShare('mid') + typShare('c3') + typShare('atb')) / 100;
export function leansOf(t: any): string[] {
  const jumpers = ((t.mid ?? 0) + (t.c3 ?? 0) + (t.atb ?? 0)) / 100,
    lean: [keyof typeof STYLE, number, number][] = [
      ...ZONE_TEN.map(k => [k, t[k], t[k] / typShare(k)] as [ZoneTen, number, number]),
      ...CRE_TEN.map(k => [k, t[k] * jumpers, (t[k] * jumpers) / (typShare(k) * JUMPERS)] as [CreTen, number, number]),
    ];
  if (t.ftr >= 62) lean.push(['ftr', 100, 1.4 + (t.ftr - 62) / 30]);
  return lean
    .filter(([, share, x]) => share >= 8 && x >= 1.4)
    .sort((a, b) => b[2] - a[2])
    .slice(0, 3)
    .map(([k]) => STYLE[k]);
}
export function styleLine(p: any, part: Part): string {
  const t = ensureTen(p);
  if (!t) return '';
  const top = leansOf(t);
  return (
    roleOf(part, t) +
    (top.length ? ', heavy on ' + (top.length > 1 ? top.slice(0, -1).join(', ') + ' and ' + top[top.length - 1] : top[0]) : '') +
    '.' +
    senseLine(p)
  );
}
