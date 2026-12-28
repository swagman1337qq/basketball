// What each position asks of a player, and how much worse he is at one that isn't his (2026-12-25).
//
// A five on the floor has five jobs: PG, SG, SF, PF and C. Someone has to bring the ball up, someone has to stay with their
// quickest guard and someone has to hold the middle. Before this a position was only a word: five centers played like any
// other five of the same ratings, and Walker Kessler gave up about one point of overall as a point guard.
//
// `jobGaps` is what a man loses at each job, in overall points. The same number does both of these, so his rating and his
// play always agree:
//   • moved by hand to a position he can't play, his overall is his skills less the gap (ratings.ts lostHere) and he goes
//     into games as that player (ratings.ts asListed): his own numbers and his team fall as far as his rating;
//   • in an ordinary five where somebody has to do a job that isn't his (four guards, no big), the team pays for it while
//     he does (sim.ts JOB): turnovers and rushed shots for what he can't do with the ball, easier shots for the other
//     team for what he can't guard. His rating stays: he's still a good shooting guard.
// Everybody is himself at his own position (ratings.ts homePos): no gap there, whatever these formulas say.
//
// Each need is measured against his own level: a star needs a better handle than a deep reserve to run a team as well as he
// does everything else. The limits sit near the weakest tenth of the players who really play the position, in the 2026-27
// NBA and in made-up leagues alike.
export const JOBS = ['PG', 'SG', 'SF', 'PF', 'C'] as const;
export type Job = (typeof JOBS)[number];
// The jobs a listed position is at home in.
export const JOBS_OF: Record<string, readonly number[]> = {
  PG: [0],
  SG: [1],
  G: [0, 1],
  SF: [2],
  GF: [1, 2],
  F: [2, 3],
  PF: [3],
  FC: [3, 4],
  C: [4],
};
// How well a listed position fits each job, for choosing who does what when more than one way costs the same.
const FIT: Record<string, readonly number[]> = {
  PG: [1, 0.7, 0.3, 0.1, 0],
  SG: [0.6, 1, 0.7, 0.2, 0],
  G: [0.9, 0.9, 0.4, 0.1, 0],
  SF: [0.2, 0.7, 1, 0.7, 0.2],
  GF: [0.3, 0.9, 0.9, 0.4, 0.1],
  F: [0.1, 0.4, 0.9, 0.9, 0.4],
  PF: [0, 0.1, 0.6, 1, 0.6],
  FC: [0, 0, 0.3, 0.9, 0.9],
  C: [0, 0, 0.1, 0.6, 1],
};

export interface JobGap {
  o: number; // what his team loses on offense (the ball)
  d: number; // and on defense (his man, the rim)
}
export const gapOf = (g: JobGap) => g.o + g.d;
export const GAP_MAX = 40;

// His size in inches as he plays: height, long arms, and a guard's or a big's skills (what ratings.ts recommendPos goes by).
export function playSize(r: any, hIn: number, wing: number): number {
  const guard = ((r.drb ?? 50) + (r.pss ?? 50) + (r.spd ?? 50)) / 3,
    big = ((r.reb ?? 50) + (r.ins ?? 50) + (r.box ?? r.reb ?? 50) + (r.stre ?? 50)) / 4;
  return hIn + (wing - hIn - 4) * 0.25 + (big - guard) / 10;
}
// Bringing the ball up: the dribble first.
export const ballSkill = (r: any) => (r.drb ?? 50) * 0.65 + (r.pss ?? 50) * 0.2 + (r.acc ?? r.spd ?? 50) * 0.075 + (r.spd ?? 50) * 0.075;
// Holding the middle: size, the glass, blocks, strength and position. Interior Defense is counted against what's usual at his
// height (a 50 in height has about 4 less of it than of Defensive IQ, every point of height .76 more), so size counts once.
export const insideSkill = (r: any, hIn: number, wing: number) =>
  (r.hgt ?? 50) * 0.3 +
  (r.reb ?? 50) * 0.13 +
  (r.box ?? r.reb ?? 50) * 0.07 +
  (r.blk ?? 50) * 0.2 +
  (r.stre ?? 50) * 0.15 +
  (r.idef != null ? r.idef + 4 - ((r.hgt ?? 50) - 50) * 0.76 : (r.diq ?? 50)) * 0.15 +
  (wing - hIn - 4);

const cl = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
// A need at his level: `at` for a 50, `up` more per point above it; below 50 it falls faster (raw players lack everything).
const need = (L: number, at: number, up: number) => at + (L >= 50 ? up : 1.15) * (L - 50);
// Inches past the limit: the first five cost the most (nobody guards a guard at 6′11″; at 7′3″ it's hardly worse).
const inches = (x: number) => (x <= 0 ? 0 : x <= 5 ? x : 5 + (x - 5) * 0.45);
// Nothing at first, then point for point; past 20 lost he can't do the job at all, and it hardly matters how badly.
const ramp = (x: number) => (x <= 0 ? 0 : x < 5 ? (x * x) / 10 : x <= 22.5 ? x - 2.5 : 20 + (x - 22.5) * 0.6);

// Too big or too clumsy for a job out on the floor (PG, SG, SF, and a center at PF).
type Out = { ball: number; up: number; b: number; spare: number; top: number; in: number; q: number; loss: number };
const OUT: (Out | null)[] = [
  { ball: 49.5, up: 0.65, b: 1.2, spare: 6, top: 77.5, in: 2, q: 0.3, loss: 1 },
  { ball: 43, up: 0.65, b: 0.7, spare: 4, top: 78.5, in: 1.9, q: 0.25, loss: 1 },
  { ball: 40, up: 0.6, b: 0.5, spare: 3, top: 80.5, in: 1.6, q: 0.2, loss: 0.8 },
  { ball: 0, up: 0, b: 0, spare: 0, top: 86.5, in: 1.2, q: 0.15, loss: 0 },
  null,
];
// Too small for a job inside.
type In = { bot: number; in: number; at: number; up: number; i: number; spare: number };
const IN: (In | null)[] = [
  null,
  null,
  { bot: 76.5, in: 1.8, at: 42, up: 0.7, i: 0.5, spare: 4 },
  { bot: 80, in: 1.7, at: 48, up: 0.5, i: 0.7, spare: 4 },
  { bot: 82, in: 1.8, at: 54, up: 0.5, i: 0.85, spare: 4 },
];

// What he loses at each of the five jobs. `L`: his overall from his skills alone; `side`: how he rates as a perimeter player
// (ratings.ts), because a big man out on the floor leaves what he does inside behind.
export function jobGaps(r: any, hIn: number, wing: number, L: number, side: number): JobGap[] {
  const size = playSize(r, hIn, wing),
    ball = ballSkill(r),
    inside = insideSkill(r, hIn, wing),
    quick = ((r.spd ?? 50) + (r.acc ?? r.spd ?? 50)) / 2,
    left = Math.max(0, L - side - 0.7); // (0.7: what being equally good both ways adds, ratings.ts OVR_BLEND)
  return JOBS.map((_, j) => {
    let o = 0,
      d = 0,
      x = 0;
    const out = OUT[j],
      inn = IN[j];
    if (out) {
      const b = out.b ? Math.max(-out.spare, out.b * (need(L, out.ball, out.up) - ball)) : 0,
        body = Math.max(0, out.in * inches(size - out.top) + cl(out.q * (L - 6 - quick), -2, 9)),
        l = out.loss * left;
      x = b + body + l;
      o = Math.max(0, b) + l / 2;
      d = body + l / 2;
    }
    if (inn) {
      const y = inn.in * Math.max(0, inn.bot - size) + Math.max(-inn.spare, inn.i * (need(L, inn.at, inn.up) - inside));
      if (y > x) {
        x = y;
        o = 0;
        d = 1;
      }
    }
    const g = Math.min(GAP_MAX, ramp(x));
    return g > 0 ? { o: (g * o) / (o + d), d: (g * d) / (o + d) } : { o: 0, d: 0 };
  });
}

// ── Who does which job ──
export interface JobMan {
  pos: string;
  gaps?: JobGap[]; // what he loses at each job (0 at his own); absent: nothing anywhere
  set?: boolean; // moved to this position by hand: that's the job he does, whatever it costs
}
// What it costs to give him each job, in overall points. A man you moved by hand plays where you listed him.
export function jobCosts(m: JobMan): number[] {
  const own = JOBS_OF[m.pos] || [],
    fit = FIT[m.pos] || FIT.SF;
  return JOBS.map((_, j) => (m.gaps ? gapOf(m.gaps[j]) : 0) + (m.set && !own.includes(j) ? 200 * (1 - fit[j]) : 0));
}
// The least a five gives up in all, whoever does what (each man's jobCosts): the coach's quick look at a five before he
// sends it out. Fills the jobs man by man, keeping the cheapest way to have each set of jobs filled.
const SETS: number[][] = [[], [], [], [], [], []],
  spent = new Float64Array(32);
for (let m = 0; m < 32; m++) SETS[JOBS.reduce((n, _, j) => n + ((m >> j) & 1), 0)].push(m);
export function leastLost(five: number[][]): number {
  spent.fill(Infinity);
  spent[0] = 0;
  for (let i = 0; i < five.length; i++)
    for (const m of SETS[i])
      for (let j = 0; j < 5; j++) {
        if ((m >> j) & 1) continue;
        const c = spent[m] + five[i][j],
          k = m | (1 << j);
        if (c < spent[k]) spent[k] = c;
      }
  return five.length === 5 ? spent[31] : Math.min(...SETS[five.length].map(m => spent[m]));
}
// Every way to put five men on five jobs.
const WAYS: number[][] = (() => {
  const all: number[][] = [],
    go = (a: number[]) => {
      if (a.length === 5) all.push(a);
      else for (let j = 0; j < 5; j++) if (!a.includes(j)) go([...a, j]);
    };
  go([]);
  return all;
})();
// The coach puts his five where they lose the least; close calls follow the listed positions. Returns each man's job, in the
// order given.
export function assignJobs(five: JobMan[]): number[] {
  const cost = five.map(m => jobCosts(m).map((c, j) => c + 0.5 * (1 - (FIT[m.pos] || FIT.SF)[j])));
  let best = WAYS[0],
    least = Infinity;
  for (const w of WAYS) {
    let c = 0;
    for (let i = 0; i < cost.length && c < least; i++) c += cost[i][w[i]];
    if (c < least) {
      least = c;
      best = w;
    }
  }
  return best.slice(0, five.length);
}
