import { GameSim, type GameResult, type Norms, type SimTeam } from '../../engine/sim';

export interface GameReplay {
  sim: GameSim;
  result: GameResult;
  randomCount: number;
  step: () => void;
  toEnd: () => void;
}

function withRandom<T>(random: () => number, run: () => T): T {
  const previous = Math.random;
  Math.random = random;
  try {
    return run();
  } finally {
    Math.random = previous;
  }
}

// Resolve the real game once, then replay its exact random draws. Playback never
// consumes league randomness or touches a player record. No per-play snapshots
// or second result are stored in the save.
export function createGameReplay(home: SimTeam, away: SimTeam, norms?: Norms): GameReplay {
  const draws: number[] = [],
    random = Math.random;
  const result = withRandom(
    () => {
      const value = random();
      draws.push(value);
      return value;
    },
    () => new GameSim(structuredClone(home), structuredClone(away), { record: true, pbp: true, norms: structuredClone(norms) }).run(),
  );
  let index = 0;
  const replayRandom = () => {
    if (index >= draws.length) throw new Error('The watched-game replay ran past its recorded plays.');
    return draws[index++];
  };
  const sim = withRandom(
    replayRandom,
    () => new GameSim(structuredClone(home), structuredClone(away), { record: true, pbp: true, norms: structuredClone(norms) }),
  );
  return {
    sim,
    result,
    randomCount: draws.length,
    step: () =>
      withRandom(replayRandom, () => {
        if (!sim.done) sim.step();
      }),
    toEnd: () =>
      withRandom(replayRandom, () => {
        if (!sim.done) sim.run();
      }),
  };
}
