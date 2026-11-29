// New players only: finishing and shooting are distinct talents. Centered,
// symmetric offsets preserve mean skill while making complete bigs less routine.
export function scoringProfile(grp: string, rnd: () => number): Record<string, number> {
  if (grp !== 'B' || rnd() < 0.15) return {};
  const finish = (rnd() < 0.5 ? -1 : 1) * (6 + rnd() * 6);
  return { ins: finish, dnk: finish, lay: finish * 0.6, ft: -finish, fg: -finish, tp: -finish };
}
