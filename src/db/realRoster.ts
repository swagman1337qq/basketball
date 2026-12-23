// The real-player roster file you loaded on the start screen (engine/realRoster.ts), kept in this browser's IndexedDB
// next to the saves (meta row 'realRoster'), so you choose it once. It is never sent anywhere.
import { db } from './saves';
import { parseRealRoster, type RealRoster } from '../engine/realRoster';

export async function getRealRoster(): Promise<RealRoster | null> {
  try {
    return (await db.meta.get('realRoster'))?.value ?? null;
  } catch {
    return null;
  }
}
// Check a file and keep it. Returns the rosters, or what's wrong with the file.
export async function addRealRoster(file: File): Promise<RealRoster | string> {
  const r = parseRealRoster(await file.text());
  if (typeof r === 'string') return r;
  try {
    await db.meta.put({ key: 'realRoster', value: r });
  } catch {
    /* used for this league only */
  }
  return r;
}
export async function removeRealRoster() {
  try {
    await db.meta.delete('realRoster');
  } catch {
    /* nothing kept */
  }
}
