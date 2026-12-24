// Roster decisions: who a team keeps when it has to let someone go (AI teams' cuts and waivers, and
// yours when the staff makes free agency and roster decisions for you). Not one number sorted: each
// player's worth to this team, from
//  • what he gives now (overall) and what he can become (the team's own read of his potential, more
//    the younger he is) and which way he's heading (this year's change);
//  • the team's timeline: a contender leans on today, a rebuilding team on tomorrow and away from age;
//  • his role and the roster around him: a rotation player, the last of his position group, a skill
//    nobody else on the team has;
//  • his contract: guaranteed money is paid either way, so cutting a big guaranteed deal saves nothing
//    (a camp deal or a non-guaranteed contract is cheap to cut);
//  • the team's draft investment: a high pick gets years of patience from the team that drafted him
//    (a #1 pick is almost never cut in his first seasons), fading as his rookie deal runs out. His
//    potential isn't touched: if he doesn't develop, his ratings and play make the case over time.
import type { Game } from './Game';
import { remainingGuaranteed, stdIds } from './cba';
import { decisionOverall } from './ratings';
import { agingLoss, typicalLoss } from './agingOutlook';

const cl = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const EFFICIENCY_FORM = new WeakMap<
  object,
  {
    season: number;
    rows: any[];
    rowCount: number;
    games: number;
    minutes: number;
    points: number;
    ts: number;
    penalty: number;
  }
>();

// A coach can trim a sustained inefficient scorer's role, but a cold week is not
// evidence to bench him. The first ten shooting possessions per 36 are exempt:
// low-volume defenders and pass-first players keep their jobs on their other work.
// This only nudges close rotation choices (at most two points); it never changes
// ratings, shot choices, manual minutes, or the season's recorded statistics.
export function efficiencyRolePenalty(p: any, season?: number): number {
  if (!Number.isInteger(season) || !Number.isFinite(p.gp) || !(p.gp > 0) || !Array.isArray(p.stats)) return 0;
  const cached = EFFICIENCY_FORM.get(p);
  if (
    cached &&
    cached.season === season &&
    cached.rows === p.stats &&
    cached.rowCount === p.stats.length &&
    cached.games === p.gp &&
    cached.minutes === p.min &&
    cached.points === p.pts &&
    cached.ts === p.ts
  )
    return cached.penalty;
  let minutes = 0,
    points = 0,
    fga = 0,
    fta = 0;
  for (let i = p.stats.length - 1; i >= 0; i--) {
    const r = p.stats[i];
    if (!r || r.season !== season || r.po || !(r.min > 0)) continue;
    if (![r.min, r.pts, r.fga, r.fta].every(Number.isFinite) || r.pts < 0 || r.fga < 0 || r.fta < 0) return 0;
    minutes += r.min;
    points += r.pts;
    fga += r.fga;
    fta += r.fta;
  }
  if (![minutes, points, fga, fta].every(Number.isFinite)) return 0;
  const shots = fga + 0.44 * fta,
    shortfall = shots > 0 ? Math.max(0, 0.54 - points / (2 * shots)) : 0,
    load = minutes > 0 ? Math.max(0, (shots * 36) / minutes - 10) : 0,
    confidence = (minutes / (minutes + 600)) * (shots / (shots + 200)),
    penalty = Math.min(2, 0.8 * 2 * shortfall * load) * confidence;
  EFFICIENCY_FORM.set(p, {
    season: season!,
    rows: p.stats,
    rowCount: p.stats.length,
    games: p.gp,
    minutes: p.min,
    points: p.pts,
    ts: p.ts,
    penalty,
  });
  return penalty;
}
// Form is a secondary signal and needs NBA minutes to earn weight.
export function rotationValue(p: any, season?: number): number {
  const level = decisionOverall(p);
  const games = p.gp || 0;
  const expectedPER = 15 + (level - 50) * 0.75;
  const form = games >= 20 && Number.isFinite(p.per) ? cl((p.per - expectedPER) / 8, -1, 1) : 0;
  return level + (2 * form * games) / (games + 30) - efficiencyRolePenalty(p, season);
}

// What the coach already knows of him (2026-12-24): a player who played far more last season than men this good usually do
// keeps part of that role, one who played far less has to earn a bigger one. Points of overall for the rotation order only:
// 0.6 for each minute a game away from the usual (22 at 47.5, 0.7 more per point; real 2025-26 minutes, 372 players), at most
// about five either way; less after a trade, after few games, for a young player on the way up, and as this season's games
// speak for themselves. Real players start with their real 2025-26 minutes; everyone else has a season here to go by. It
// costs a team about a tenth of an overall point. Without it 41 of 211 real regulars (22+ minutes) opened under 12.
export function roleTrust(p: any, tid: number, season: number): number {
  let gp = 0,
    min = 0,
    last: any = null;
  const rows: any[] = p.stats || [];
  for (let i = rows.length - 1; i >= 0; i--) {
    const r = rows[i];
    if (!r || r.season < season - 1) break;
    if (r.season !== season - 1 || r.po || !(r.gp > 0) || !Number.isFinite(r.min)) continue;
    gp += r.gp;
    min += r.min;
    last ??= r.tid;
  }
  if (gp < 20) return 0;
  const mpg = min / gp,
    usual = cl(22 + (decisionOverall(p) - 47.5) * 0.7, 10, 35),
    now = p.gp || 0;
  return (
    cl((mpg - usual) * 0.6, -4.8, 6) *
    Math.min(1, gp / 50) *
    (last === tid ? 1 : 0.75) *
    (mpg < usual && p.age <= 22 ? 0.4 : 1) *
    (0.4 + (0.6 * 30) / (30 + now))
  );
}

export function draftValue(p: any, potential: number, timeline: string = 'middle'): number {
  const readiness = timeline === 'contend' ? 0.4 : timeline === 'rebuild' ? 0.22 : 0.3;
  return readiness * decisionOverall(p) + (1 - readiness) * potential;
}

const MIN_GRP: Record<string, number> = { G: 4, W: 4, B: 3 }; // a roster needs this many at each position group

// A team's timeline: an AI team's strategy, or for a team you run, where it stands in the league.
export function timelineOf(g: Game, s: any, tid: number): 'contend' | 'middle' | 'rebuild' {
  const st = (g.strategies(s.teams, s) as any)[tid];
  if (st) return st;
  const sc = (t: any) => g.pct(t) * 0.65 + (((t.str ?? 45) - 45) / 12) * 0.35,
    rank = s.teams
      .slice()
      .sort((a: any, b: any) => sc(b) - sc(a))
      .findIndex((t: any) => t.tid === tid);
  return rank < 9 ? 'contend' : rank >= s.teams.length - 10 ? 'rebuild' : 'middle';
}
// The team's draft investment in him: by where he was picked, fading over his rookie deal (half as
// much for a team that traded for him).
export function draftInvestment(g: Game, p: any, tid: number) {
  if (!p?.dr || p.draft == null) return 0;
  const n = (p.dr.rd - 1) * 30 + p.dr.pick,
    yrs = g.Y - p.draft;
  const base = n <= 3 ? 26 : n <= 5 ? 18 : n <= 10 ? 12 : n <= 14 ? 8 : n <= 20 ? 5 : n <= 30 ? 3 : 1;
  const fade = yrs <= 1 ? 1 : yrs === 2 ? 0.75 : yrs === 3 ? 0.45 : yrs === 4 ? 0.2 : 0;
  return base * fade * (p.draftTid === tid ? 1 : 0.5);
}
// His worth to team tid, out of the players `ids` (the roster he'd be cut from).
export function rosterValue(g: Game, s: any, tid: number, p: any, ids: number[], tl = timelineOf(g, s, tid)) {
  const P = g.db.P,
    Y = g.Y,
    age = p.age;
  const wNow = tl === 'contend' ? 1.15 : tl === 'rebuild' ? 0.8 : 1,
    wFut = tl === 'contend' ? 0.5 : tl === 'rebuild' ? 1.3 : 0.9;
  const pot = g.potRead(p, tid, s),
    youth = age <= 21 ? 0.75 : age <= 23 ? 0.6 : age <= 25 ? 0.35 : age <= 27 ? 0.12 : 0;
  const level = decisionOverall(p);
  let v = level * wNow + Math.max(0, pot - level) * youth * wFut;
  // Which way he's heading: this year's change, for players still growing.
  const ref = p.rh?.[Y]?.o?.ovrI ?? p.rh?.[Y - 1]?.o?.ovrI;
  if (ref != null && age <= 26) v += cl(p.ovr - ref, -4, 6) * 0.5;
  // Age against the timeline.
  if (age >= 33) v -= (age - 32) * 1.5 * (tl === 'rebuild' ? 1.5 : 1);
  else if (tl === 'rebuild' && age >= 29) v -= (age - 28) * 0.8;
  if (age >= 29) v += (typicalLoss(g, age) - agingLoss(g, p)) * 0.6; // how he'll age against a typical player his age (agingOutlook.ts)
  // His contract: guaranteed money is paid anyway; camp deals are cheap to cut.
  const guar = Object.values(remainingGuaranteed(g, s, p)).reduce((a: number, x: any) => a + x, 0);
  v += Math.min(7, Math.sqrt(guar) * 1.2) - (p.ctype === 'ex10' ? 4 : 0);
  // The team's draft investment.
  v += draftInvestment(g, p, tid);
  // His role and the roster around him.
  const others = ids.filter(id => id !== p.id && P[id]),
    rank = others.filter(id => decisionOverall(P[id]) > level).length; // players better than him
  if (rank < 8) v += 3;
  else if (rank < 10) v += 1.5; // a rotation player
  const sameGrp = others.filter(id => P[id].grp === p.grp).length;
  if (sameGrp < (MIN_GRP[p.grp] ?? 3)) v += 6; // the last of his position group
  const mine = g.rolesOf(p),
    theirs = new Set(others.filter(id => others.filter(x => P[x].ovr > P[id].ovr).length < 10).flatMap(id => g.rolesOf(P[id])));
  v += Math.min(4, mine.filter(r => !theirs.has(r)).length * 2); // a skill the rotation doesn't have
  return v;
}
// Who goes: the standard-contract player with the least worth to the team (two-ways aside).
export function pickCut(g: Game, s: any, tid: number, ids: number[]) {
  const P = g.db.P,
    std = stdIds(g, ids),
    tl = timelineOf(g, s, tid);
  let best: any = null,
    low = Infinity;
  std.forEach(id => {
    const p = P[id];
    if (!p) return;
    const v = rosterValue(g, s, tid, p, std, tl);
    if (v < low) {
      low = v;
      best = p;
    }
  });
  return best ? { p: best, v: low } : null;
}
// A team option: worth keeping if he's worth the salary, counting what a young player is becoming (the
// team's own read) and, for a draft pick, the investment (a lottery pick's third year is nearly always
// picked up).
export function exerciseOption(g: Game, s: any, tid: number, p: any, sal: number) {
  const proj = p.age <= 24 ? p.ovr + 0.5 * Math.max(0, g.potRead(p, tid, s) - p.ovr) : p.ovr;
  return g.fair(proj) * (p.age <= 24 ? 1.15 : 1) + draftInvestment(g, p, tid) * 0.4 >= sal * 0.85;
}
// The extra minutes a team gives a young high pick to develop (its rotation order), by its timeline.
export function devMinutes(g: Game, s: any, tid: number, p: any) {
  const inv = draftInvestment(g, p, tid);
  if (!inv || p.age > 24) return 0;
  const tl = timelineOf(g, s, tid);
  return inv * (tl === 'rebuild' ? 0.2 : tl === 'middle' ? 0.12 : 0.05);
}
