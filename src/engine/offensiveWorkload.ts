// Recent offensive creation, held only inside a GameSim. This adds a small cost
// to existing energy drain; it never edits ratings, tendencies or saved fatigue.
export const OFFENSIVE_WORKLOAD = {
  warmup: 8,
  threshold: 0.35,
  full: 0.65,
  maxExtra: 0.1,
  benchSeconds: 90,
  breakRecovery: 0.5,
} as const;

export interface OffensiveWorkload {
  load: number;
  samples: number;
}

// One observation per offensive trip, including unsuccessful creation. The first
// eight observations are an ordinary mean; subsequent trips smooth over eight.
export function observeOffensiveWorkload(w: OffensiveWorkload, credit: number) {
  w.samples = Math.min(OFFENSIVE_WORKLOAD.warmup, w.samples + 1);
  w.load += (Math.max(0, Math.min(1, credit)) - w.load) / w.samples;
}

export function offensiveWorkloadExtra(w: OffensiveWorkload): number {
  if (w.samples < OFFENSIVE_WORKLOAD.warmup || w.load <= OFFENSIVE_WORKLOAD.threshold) return 0;
  return (
    OFFENSIVE_WORKLOAD.maxExtra *
    Math.min(1, (w.load - OFFENSIVE_WORKLOAD.threshold) / (OFFENSIVE_WORKLOAD.full - OFFENSIVE_WORKLOAD.threshold))
  );
}

export function restOffensiveWorkload(w: OffensiveWorkload, seconds: number) {
  w.load *= Math.max(0, 1 - seconds / OFFENSIVE_WORKLOAD.benchSeconds);
}
