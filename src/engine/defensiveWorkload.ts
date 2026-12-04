// Recent creation can leave less effort for pressure, contests and rotations.
// This state exists only during a game; no ability or saved statistic changes.
// 2026-12-04, made to count: the load is his creation over his team's last `window` trips while he plays (only creation,
// defensiveCredit), starting from a typical `prior` (worth `priorN` trips, so two early shots aren't a heavy role), with
// breaks restoring little (a role lasts the game) and rest helping over minutes. Loss = min(maxResponse, response ×
// burden × settled) × Endurance capacity (.65–1.15, after the cap so Endurance always helps). Measured in 2,400 AI
// games: the highest-usage fifth of rotation players defends at 20% average loss (top tenth 22%; above 20% on 36% of
// trips), the lowest fifth at 4%. It was 9% and 3% (the load followed short bursts, catches counted, breaks wiped it).
export const DEFENSIVE_WORKLOAD = {
  window: 48,
  prior: 0.05,
  priorN: 10,
  warmup: 6,
  settled: 18,
  threshold: 0.09,
  full: 0.2,
  response: 1.5,
  maxResponse: 0.65,
  benchSeconds: 240,
  quarterRecovery: 0.85,
  halftimeRecovery: 0.6,
} as const;

export interface DefensiveWorkload {
  load: number;
  samples: number;
}

// Only creation builds it: his own shot creation (1), a ball handler's turnover (.7) and setting a teammate up (the
// offensive workload's creator credit). Catching and shooting (.25) or finishing a teammate's pass (.35) does not.
export const defensiveCredit = (credit: number, finisher: boolean) => (finisher && credit < 0.7 ? 0 : credit);

export function observeDefensiveWorkload(w: DefensiveWorkload, credit: number) {
  const d = DEFENSIVE_WORKLOAD;
  w.samples = Math.min(d.window, w.samples + 1);
  w.load += (Math.max(0, Math.min(1, credit)) - w.load) / Math.min(d.window, w.samples + d.priorN);
}

// Capacity is fixed from Endurance when the game's player cache is created.
// This bounds an execution multiplier, not a percentage of his raw ratings or
// an exact defensive-impact statistic; impact is measured in comparison games.
export function defensiveWorkloadLoss(w: DefensiveWorkload, capacity: number): number {
  const d = DEFENSIVE_WORKLOAD;
  if (w.samples <= d.warmup || w.load <= d.threshold) return 0;
  const burden = Math.min(1, (w.load - d.threshold) / (d.full - d.threshold));
  const settled = Math.min(1, (w.samples - d.warmup) / (d.settled - d.warmup));
  return Math.min(d.maxResponse, d.response * burden * settled) * capacity;
}

export function restDefensiveWorkload(w: DefensiveWorkload, seconds: number) {
  w.load *= Math.max(0, 1 - seconds / DEFENSIVE_WORKLOAD.benchSeconds);
}
