// The coaching staff's tactics. Everything a team doesn't set by hand ("How we play" on the Roster page: pace, offense,
// lineup and focus) is the staff's call, made the way a real staff makes it, in three layers:
//  1. Identity: what the roster is built for (coachBase). Shooters spread the floor, a team of quick
//     players runs, a big front line owns the glass, a team that can't guard on the perimeter packs
//     the paint. It follows the roster as it changes. The offense is the one he thinks is worth most
//     with these players: what the games make of it (tactics.ts offenseWorth), and what he believes in
//     (beliefs), so a GM who sees that another one suits them better can overrule him.
//  2. A game plan for the opponent (gamePlan): slow the game down as the underdog and push it as the
//     favorite, dare a team that can't shoot to shoot, take away the threes of one that can, go small
//     against a slow front line, and set a junk defense on a lone star.
//  3. Reads during the game (liveTactics, every trip): the defense matches who is on the floor (a zone
//     against a lineup with no shooters, switching against five shooters, the box-and-one only while
//     the star plays), the staff looks at the box score every six minutes (a team hot from three gets
//     run off the line, one living at the rim meets a drop big), and the score late in the game decides
//     the pace, the press and the glass.
// Switching takes big men who can guard out on the floor and aren't missed at the rim (2026-12-28, SWITCH_BAR): without them
// the staff runs shooters off the line with a 3-2 zone, or stays in its own defense.
// The head coach's quality (the Coaching budget) decides how often the staff makes those reads: a great
// staff makes nearly all of them, a poor one misses about half.
import { mulberry32 } from './rng';
import {
  bigMinutes,
  fitsOf,
  LEANS,
  offenseWorth,
  outsideOf,
  switchCost,
  TAC_DEFAULT,
  type LeanNorms,
  type LineupStyle,
  type Offense,
  type Tactics,
} from './tactics';

const PACES = ['Very slow', 'Slow', 'Normal', 'Fast', 'Very fast'];
// How well an option suits a typical roster (league means of fitsOf on generated teams): the staff judges its own roster
// against them, so it picks what its players are relatively good at instead of whatever suits every roster a little. The junk
// defenses (box-and-one, triangle-and-two, the wall) and the press are situational, so the staff only reaches for them in a
// game plan or a read.
const TYPICAL: Record<'def' | 'reb' | 'focus', Record<string, number>> = {
  def: {
    Man: 0,
    Switch: 0.12,
    Drop: 0.19,
    Hedge: 0.02,
    Ice: 0.01,
    Aggressive: -0.04,
    'Pack line': 0.12,
    Blitz: 0,
    '2-3 zone': -0.44,
    '3-2 zone': -0.09,
    'Matchup zone': -0.13,
  },
  reb: { 'Crash the glass': -0.04, 'Get back': 0.04 },
  focus: { 'Offense first': -0.04, 'Defense first': 0.04 },
};
// A lineup style has to be worth half a point per 100 possessions to him. Whatever he believes in, he sees it when a style
// costs his better players their minutes: one really worth less than `seen` is out (2026-12-26: a coach who swore by small
// ball left a 65-rated center at 23 minutes).
const LINEUP_MARGIN = { worth: 0.5, seen: -0.3 };
const avg = (ps: any[], f: (p: any) => number) => (ps.length ? ps.reduce((a, p) => a + f(p), 0) / ps.length : 50);
// Switching: what his big men must be able to do out on the floor, the most it may cost at the rim (tactics.ts outsideOf,
// switchCost), and the shooting that asks for it. About a third of real teams can, three quarters of made-up ones.
export const SWITCH_BAR = { out: 47, cost: 0.0125, tp: 64 };
const shooter = (p: any) => (p.r.tp ?? 0) >= 55;
const offScore = (p: any) =>
  Math.max(p.r.tp ?? 0, p.r.fg ?? 0, ((p.r.dnk ?? 0) + (p.r.lay ?? p.r.dnk ?? 0) + (p.r.ins ?? 0)) / 3) * 0.6 + (p.ovr ?? 50) * 0.4;

// The coach's quality from the Coaching budget ($5–40M a season; 18 is typical): 0.35 to 0.95.
export const coachQuality = (coachingBudget = 18) => Math.max(0.35, Math.min(0.95, 0.35 + ((coachingBudget - 5) / 35) * 0.6));

// 1. Identity from the roster (its top eight; sim or database players, both carry r, grp, ovr). Cached by
// who the eight are and their ratings: it is worked out once and reused until the roster or ratings change.
// 2026-11-26: the key holds every rating, not just the overall and age. A player whose ratings moved without
// changing his rounded overall got the old identity back, so a team's style depended on what the cache had seen (and
// a second league opened in the same session, or a background game player, gave different games).
const BASE_CACHE = new Map<string, Required<Tactics>>();
const ratingsKey = (p: any) => {
  let s = '';
  for (const k in p.r || {}) s += p.r[k] + '.';
  return s;
};
// Who makes the calls: a head coach, or your Lead Assistant, and how good he is (0.35–0.95).
export interface Caller {
  id: number;
  q: number;
}
// What a coach believes in: how much more or less than it's worth he thinks of each offense and lineup style, in points per
// 100 possessions. It is his for good (seeded by coach), and a better coach reads his players better. Measured with `BELIEF`
// 1.9 (2026-12-26, 9,124 games for each set-up in two real and two generated leagues, scripts/measureTactics.mts worth): the
// offense and lineup worth most, picked by hand, bring .56 (±.13) points per 100 over the staff's own choices, about one and
// a half wins a season; the ones worth least cost 2.2 (±.15), 6.2 (±.5) wins. Without beliefs the staff never misjudged a
// roster, and picking for yourself could only cost.
export const BELIEF = 1.9;
export function beliefs({ id, q }: Caller): Record<string, number> {
  const rnd = mulberry32((Math.imul(id + 11, 2654435761) ^ 0x57a1e) >>> 0),
    sd = (BELIEF * (1 - q)) / 0.4,
    normal = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
  return Object.fromEntries([...LEANS, 'Small ball', 'Two big men'].map(o => [o, sd * normal()]));
}
export function coachBase(top: any[], quick0 = 42, leans?: LeanNorms | null, by?: Caller | null, bigs48?: number): Required<Tactics> {
  const ck =
    top.map(p => p.id + ':' + p.ovr + ':' + (p.age ?? '') + ':' + (p.grp ?? '') + (p.pos ?? '') + ':' + ratingsKey(p)).join(',') +
    '|' +
    Math.round(quick0 * 10) +
    '|' +
    (leans ? LEANS.map(o => leans[o]).join() : '') +
    '|' +
    (by ? by.id + ':' + by.q : '') +
    '|' +
    (bigs48 == null ? '' : bigs48.toFixed(1));
  const hit = BASE_CACHE.get(ck);
  if (hit) return { ...hit };
  const res = coachBase0(top, quick0, leans, by && beliefs(by), bigs48);
  if (BASE_CACHE.size > 600) BASE_CACHE.clear();
  BASE_CACHE.set(ck, res);
  return { ...res };
}
// The offense worth most to this rotation (most minutes first), as a coach with these beliefs sees it (none: as it is); a
// balanced one when none is worth more.
export function bestOffense(top: any[], leans?: LeanNorms | null, belief?: Record<string, number> | null): Offense {
  const worth = (o: Offense) => offenseWorth(o, top, leans) + (belief?.[o] ?? 0);
  return LEANS.reduce<Offense>((a, o) => (worth(o) > worth(a) ? o : a), 'Balanced');
}
function coachBase0(
  top: any[],
  quick0 = 42,
  leans?: LeanNorms | null,
  belief?: Record<string, number> | null,
  bigs48?: number,
): Required<Tactics> {
  const t: any = { ...TAC_DEFAULT };
  if (!top.length) return t;
  t.off = bestOffense(top, leans, belief);
  // For the rest, an option replaces the plain one only when it suits this roster clearly better than it suits most.
  const fits = fitsOf(top, bigs48);
  const pick = (k: keyof typeof TYPICAL, margin = 0.2) => {
    const rel = (v: string) => ((fits[k] as Record<string, number>)[v] ?? 0) - (TYPICAL[k][v] ?? 0);
    let best = t[k],
      hi = rel(t[k]);
    for (const v in fits[k]) {
      const f = rel(v);
      if (f > hi + margin) {
        hi = f;
        best = v;
      }
    }
    t[k] = best;
  };
  pick('def');
  pick('reb');
  pick('focus');
  const sees = (l: LineupStyle) => (fits.lineup[l] < LINEUP_MARGIN.seen ? -Infinity : fits.lineup[l] + (belief?.[l] ?? 0)),
    small = sees('Small ball'),
    big = sees('Two big men');
  if (Math.max(small, big) >= LINEUP_MARGIN.worth) t.lineup = small > big ? 'Small ball' : 'Two big men';
  // Pace: quick, young rosters run, big veteran ones grind (Very fast and Very slow are for game plans and
  // late-game situations; NBA teams' paces sit within about 5% of the average).
  const quick = avg(top, p => ((p.r.spd ?? 50) + (p.r.acc ?? p.r.spd ?? 50)) / 2 - (p.r.stre ?? 50) * 0.3),
    age = avg(top, p => p.age ?? 26);
  const tempo = 1 - (quick - quick0) * 0.0012 + (age - 27) * 0.004; // the length of its trips, about 0.97–1.03 (quick0: the league's typical quickness, Norms.quick)
  t.pace = tempo < 0.985 ? 'Fast' : tempo > 1.012 ? 'Slow' : 'Normal';
  // Crunch time: a real star gets the ball; a handler and a finishing big run the pick and roll.
  const by = top.slice().sort((a, b) => offScore(b) - offScore(a)),
    star = by[0],
    second = by[1];
  const handler = top.reduce((a, p) => ((p.r.drb ?? 0) + (p.r.pss ?? 0) > (a.r.drb ?? 0) + (a.r.pss ?? 0) ? p : a), top[0]);
  const finisher = top.filter(p => p.grp === 'B').reduce((a: any, p) => (!a || (p.r.dnk ?? 0) > (a.r.dnk ?? 0) ? p : a), null);
  t.clutch =
    star && second && offScore(star) - offScore(second) >= 5 && (star.r.drb ?? 0) >= 55
      ? 'Isolate the star'
      : finisher && (handler.r.pss ?? 0) >= 60 && (finisher.r.dnk ?? 0) >= 60
        ? 'Pick and roll'
        : 'Motion';
  return t;
}

// A head coach's own way (2026-11-22, staff.ts coachWay): the pace he likes (−1 slower, 0, +1 faster: one step from
// what the roster is built for, within Slow–Fast) and the end he puts first when the roster leaves it balanced.
export interface CoachWay {
  pace: number;
  focus: 'Offense first' | 'Defense first' | null;
}
export function withWay(base: Required<Tactics>, way?: CoachWay | null): Required<Tactics> {
  if (!way) return base;
  if (way.pace) {
    const j = PACES.indexOf(base.pace);
    if (j >= 0) base.pace = PACES[Math.max(1, Math.min(3, j + way.pace))] as any;
  }
  if (way.focus && base.focus === 'Balanced') base.focus = way.focus as any;
  return base;
}

export interface CoachPlan {
  base: Required<Tactics>; // identity adjusted for tonight's opponent
  junk: string | null;
  junkOn: number[]; // a junk defense and whose being on the floor triggers it
  zoneOk: boolean; // the staff will zone a lineup that can't shoot
  switchOk: boolean; // its big men can guard out on the floor
  notes: string[];
}

// 2. Tonight's plan against `them` (sim players with minutes targets). `q` is the coach's quality, `rnd` 0–1; `norms` holds
// what's typical in the league, `by` who makes the calls (his id: beliefs), `own` what the GM has set himself: the staff
// leaves that alone.
export function gamePlan(
  us: any[],
  them: any[],
  q: number,
  o: {
    norms?: { quick?: number; lean?: LeanNorms };
    way?: CoachWay | null;
    by?: number | null;
    own?: Tactics | null;
    rnd?: () => number;
  } = {},
): CoachPlan {
  const { way, own, by, rnd = Math.random } = o;
  const top = (ps: any[]) =>
    ps
      .slice()
      .sort((a, b) => (b.target ?? 0) - (a.target ?? 0))
      .slice(0, 8);
  const U = top(us),
    T = top(them),
    // The roster's identity, then the head coach's own way, then what the GM has set.
    bigs48 = bigMinutes(us),
    lineups = fitsOf(U, bigs48).lineup,
    base = { ...withWay(coachBase(U, o.norms?.quick, o.norms?.lean, by == null ? null : { id: by, q }, bigs48), way), ...own },
    notes: string[] = [];
  const bigsU = U.filter(p => p.grp === 'B'),
    switchOk = outsideOf(bigsU) >= SWITCH_BAR.out && switchCost(bigsU) <= SWITCH_BAR.cost;
  const plan: CoachPlan = { base, junk: null, junkOn: [], zoneOk: rnd() < q, switchOk, notes };
  const sees = () => rnd() < q; // does the staff make this read?
  const wavg = (ps: any[], f: (p: any) => number) => {
    const w = ps.reduce((a, p) => a + (p.target || 1), 0) || 1;
    return ps.reduce((a, p) => a + f(p) * (p.target || 1), 0) / w;
  };
  // Pace: the underdog shortens the game, the favorite stretches it.
  const edge = wavg(U, p => p.ovr) - wavg(T, p => p.ovr),
    i = PACES.indexOf(base.pace);
  if (own?.pace) {
    // (his call)
  } else if (edge <= -3 && i > 0 && sees()) {
    base.pace = PACES[i - 1] as any;
    notes.push('Slowed the game down as the underdog');
  } else if (edge >= 3 && i < 4 && sees()) {
    base.pace = PACES[i + 1] as any;
    notes.push('Pushed the pace as the better team');
  }
  // Their shooting decides the everyday defense.
  const tpT = wavg(T, p => p.r.tp ?? 40);
  if (tpT < 44 && sees()) {
    base.def = 'Pack line';
    notes.push('Packed the paint and dared them to shoot');
  } else if (switchOk && tpT >= SWITCH_BAR.tp && sees()) {
    base.def = 'Switch';
    notes.push('Switched everything to take away their threes');
  }
  // A lone star gets a junk defense (only while he's on the floor).
  const byT = T.slice().sort((a, b) => offScore(b) - offScore(a)),
    [s1, s2, s3] = byT;
  if (s1 && s2 && sees()) {
    if (offScore(s1) - offScore(s2) >= 12 && (s1.r.tp ?? 0) < 48 && (s1.r.dnk ?? 0) + (s1.r.lay ?? 0) >= 130) {
      plan.junk = 'Wall';
      plan.junkOn = [s1.id];
      notes.push('Built a wall in the paint against ' + s1.name);
    } else if (offScore(s1) - offScore(s2) >= 14) {
      plan.junk = 'Box-and-one';
      plan.junkOn = [s1.id];
      notes.push('Box-and-one on ' + s1.name);
    } else if (s3 && offScore(s2) - offScore(s3) >= 11 && offScore(s1) - offScore(s2) < 4) {
      plan.junk = 'Triangle-and-two';
      plan.junkOn = [s1.id, s2.id];
      notes.push('Triangle-and-two on ' + s1.name + ' and ' + s2.name);
    }
  }
  // Size: go small against a slow front line, big against a small team, if the roster suits it at least as well as most.
  const bigsT = T.filter(p => p.grp === 'B'),
    wingsU = U.filter(p => p.grp === 'W');
  if (own?.lineup) {
    // (his call)
  } else if (bigsT.length && avg(bigsT, p => p.r.spd ?? 50) < 45 && wingsU.length >= 3 && lineups['Small ball'] >= -0.5 && sees()) {
    base.lineup = 'Small ball';
    notes.push('Went small against their slow front line');
  } else if (bigsT.length <= 1 && bigsU.length >= 3 && lineups['Two big men'] >= 0 && sees()) {
    base.lineup = 'Two big men';
    notes.push('Played two bigs against their small lineup');
  }
  // The glass: crash it when the bigger team, get back against a running team.
  const glass = (ps: any[]) => avg(ps, p => (p.r.reb ?? 50) * 0.6 + (p.r.hgt ?? 50) * 0.4),
    runT = avg(T, p => p.r.spd ?? 50);
  if (glass(U) - glass(T) >= 4 && sees()) {
    base.reb = 'Crash the glass';
    notes.push('Crashed the offensive glass');
  } else if (runT >= 62 && sees()) {
    base.reb = 'Get back';
    notes.push('Sprinted back against their transition game');
  }
  return plan;
}

export interface LiveState {
  q: number;
  t: number;
  lead: number; // quarter, seconds left in it, our lead
  oppOn: any[]; // their players on the floor (when we defend)
  oppBox: () => { tpm: number; tpa: number; rm: number; ra: number }; // their shooting so far tonight (read every six minutes)
  ftPct: (p: any) => number;
}
export interface LiveMemory {
  cp: number;
  def: string | null;
  note?: string;
}

// 3. The staff's tactics for this trip. The clock late in a game is the staff's even when the GM has set the pace: nobody
// runs up ten with four minutes left, or walks the ball up down ten.
export function liveTactics(plan: CoachPlan, st: LiveState, mem: LiveMemory, q: number, rnd: () => number = Math.random): Tactics {
  const t: any = { ...plan.base };
  // Every six minutes the staff reads the box score.
  const el = st.q <= 4 ? (st.q - 1) * 720 + (720 - st.t) : 2880 + (st.q - 5) * 300 + (300 - st.t),
    cp = Math.floor(el / 360);
  if (cp !== mem.cp) {
    mem.cp = cp;
    const b = st.oppBox();
    if (rnd() < q) {
      if (b.tpa >= 10 && b.tpm / b.tpa >= 0.42) {
        mem.def = plan.switchOk && plan.base.def !== 'Switch' ? 'Switch' : plan.zoneOk ? '3-2 zone' : null;
        if (mem.def) mem.note = 'Ran them off the three-point line';
      } else if (b.ra >= 12 && b.rm / b.ra >= 0.7) {
        mem.def = 'Drop';
        mem.note = 'Dropped a big into the paint to stop the layups';
      } else mem.def = null;
    }
  }
  if (mem.def) t.def = mem.def;
  // Who is on the floor right now.
  const on = st.oppOn,
    shooters = on.filter(shooter).length;
  if (plan.junk && plan.junkOn.every(id => on.some(p => p.id === id))) t.def = plan.junk;
  else if (shooters <= 1 && plan.zoneOk) t.def = '2-3 zone';
  else if (shooters >= 5 && plan.switchOk && t.def !== 'Switch' && plan.zoneOk) t.def = 'Switch';
  // The score late in the game.
  const late = st.q >= 4 && st.t <= 360;
  if (late && st.lead <= -10) {
    t.pace = 'Very fast';
    t.press = 'Full-court man';
    t.reb = 'Crash the glass';
  } else if (late && st.lead >= 10) {
    t.pace = 'Very slow';
    t.press = 'Off';
    t.reb = 'Get back';
  } else if (st.q >= 4 && st.t <= 180 && st.lead < 0) t.pace = 'Fast';
  // Hack a poor free-throw shooter when chasing late (the engine keeps it out of the last two minutes).
  if (st.q >= 4 && st.t <= 300 && st.lead < 0 && st.lead >= -12 && on.some(p => st.ftPct(p) < 0.5)) t.foul = 'Hack-a-Shaq';
  return t;
}
