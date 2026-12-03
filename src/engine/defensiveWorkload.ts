// Recent creation can leave less effort for pressure, contests and rotations.
// This state exists only during a game; no ability or saved statistic changes.
export const DEFENSIVE_WORKLOAD = {
  window: 24,
  warmup: 4,
  settled: 12,
  threshold: 0.1,
  full: 0.24,
  response: 0.36,
  maxResponse: 0.4,
  benchSeconds: 90,
  quarterRecovery: 0.5,
  halftimeRecovery: 0.1,
} as const;

export interface DefensiveWorkload {
  load: number;
  samples: number;
}

export function observeDefensiveWorkload(w: DefensiveWorkload, credit: number) {
  w.samples = Math.min(DEFENSIVE_WORKLOAD.window, w.samples + 1);
  w.load += (Math.max(0, Math.min(1, credit)) - w.load) / w.samples;
}

// Capacity is fixed from Endurance when the game's player cache is created.
// This bounds an execution multiplier, not a percentage of his raw ratings or
// an exact defensive-impact statistic; impact is measured in comparison games.
export function defensiveWorkloadLoss(w: DefensiveWorkload, capacity: number): number {
  const d = DEFENSIVE_WORKLOAD;
  if (w.samples <= d.warmup || w.load <= d.threshold) return 0;
  const burden = Math.min(1, (w.load - d.threshold) / (d.full - d.threshold));
  const settled = Math.min(1, (w.samples - d.warmup) / (d.settled - d.warmup));
  return Math.min(d.maxResponse, d.response * burden * settled * capacity);
}

export function restDefensiveWorkload(w: DefensiveWorkload, seconds: number) {
  w.load *= Math.max(0, 1 - seconds / DEFENSIVE_WORKLOAD.benchSeconds);
}
