// A subtle team-primary background that keeps ordinary text readable in either theme.
export const teamWash = (color: string) => 'color-mix(in srgb, ' + color + ' 12%, var(--color-bg))';

// A game or series card with your team's wash and border; null when neither team is yours.
export function mineTint(
  T: any[],
  isMine: (tid: number) => boolean,
  ...tids: (number | null | undefined)[]
): { border: string; background: string } | null {
  const tid = tids.find(t => t != null && isMine(t));
  if (tid == null) return null;
  const c = T[tid]?.colors?.[0] || 'var(--color-accent)';
  return {
    border: '1px solid color-mix(in srgb, ' + c + ' 60%, transparent)',
    background: 'color-mix(in srgb, ' + c + ' 16%, var(--color-bg))',
  };
}
