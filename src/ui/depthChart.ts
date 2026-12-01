// Natural display coverage; listed positions and simulation rules stay unchanged.
export const DEPTH_POSITIONS = ['PG', 'SG', 'SF', 'PF', 'C'] as const;
export type DepthPosition = (typeof DEPTH_POSITIONS)[number];
const COVERAGE: Record<string, readonly DepthPosition[]> = {
  PG: ['PG'],
  SG: ['SG'],
  G: ['PG', 'SG'],
  SF: ['SF'],
  GF: ['SG', 'SF'],
  F: ['SF', 'PF'],
  PF: ['PF'],
  FC: ['PF', 'C'],
  C: ['C'],
};
export const naturalDepthPositions = (pos: string): readonly DepthPosition[] => COVERAGE[pos] || [];
