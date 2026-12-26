// A coach's face (staff.ts coaches: a suit, no jersey), drawn once per coach and age. Real people (realStaff.ts) have a photo.
import type { ReactNode } from 'react';
import { makeFace, faceSvg } from '../engine/faces';
import { headshotById, realPortrait } from '../engine/PlainPortrait';
import type { Coach } from '../engine/staff';
import type { Game } from '../engine/Game';
import { hasDrawnFace, type EditableCoach } from './coachEditing';

const CACHE = new Map<string, any>();
export function coachFaceData(gm: Game | undefined, c: EditableCoach, age: number) {
  const pl = c.pid != null && gm ? gm.db.P[c.pid] : null;
  if (pl && !c.bioFace && c.faceSeed == null && !c.faceX && c.fem === !!pl.fem) return gm!.face(c.pid);
  const base = pl || { id: 700000 + c.id };
  return makeFace(
    {
      ...base,
      race: c.race,
      age,
      fem: c.fem,
      faceSeed: c.faceSeed ?? base.faceSeed,
      faceX: c.faceX ?? (pl && c.faceSeed == null && c.fem === !!pl.fem && c.race === pl.race ? pl.faceX : undefined),
    },
    pl ? gm!.db.seed | 0 : 0,
  );
}
// A former player in this league (c.pid) keeps his own face, as old as he is now.
export function CoachFace({ c, age, size = 40, gm }: { c: Coach; age: number; size?: number; gm?: Game }) {
  const editable = c as EditableCoach;
  const pl = c.pid != null && gm ? (gm.db.P as any)[c.pid] : null;
  const edited = !!editable.bioFace;
  // A picture you added, or the one he had as a player unless he was given a face of his own since.
  const img = editable.faceImg ?? (editable.faceSeed == null && !editable.faceX ? pl?.faceImg : undefined);
  if (img)
    return (
      <Box size={size}>
        <img src={img} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
      </Box>
    );
  if (!hasDrawnFace(editable)) {
    if (c.rl) return <Photo size={size} gm={gm} who={{ nba: c.nba, ph: c.photo }} />;
    if (pl?.rl) return <Box size={size}>{gm!.faceEl(c.pid, -1)}</Box>; // a real player who became a coach (realRoster.ts)
  }
  const key =
    (gm?.db.seed ?? '') +
    '|' +
    c.id +
    '|' +
    age +
    '|' +
    c.race +
    '|' +
    (c.fem ? 1 : 0) +
    '|' +
    (pl ? 'p' : '') +
    '|' +
    edited +
    '|' +
    editable.faceSeed +
    '|' +
    JSON.stringify(editable.faceX) +
    '|' +
    (pl?.faceSeed ?? '') +
    '|' +
    JSON.stringify(pl?.faceX);
  let el = CACHE.get(key);
  if (!el) {
    el = faceSvg(coachFaceData(gm, editable, age), ['#2f3136', '#d8d4cc'], undefined, 'staff');
    if (CACHE.size > 400) CACHE.clear();
    CACHE.set(key, el);
  }
  return <Box size={size}>{el}</Box>;
}
const Box = ({ size, children }: { size: number; children: ReactNode }) => (
  <div
    style={{
      width: size,
      height: size,
      borderRadius: 'var(--radius-sm)',
      overflow: 'hidden',
      background: 'var(--color-neutral-100)',
      flex: 'none',
    }}
  >
    {children}
  </div>
);
// The photo of a real coach, owner or general manager.
export const Photo = ({ who, size, gm }: { who: { nba?: number; ph?: string }; size: number; gm?: Game }) => (
  <Box size={size}>{realPortrait(headshotById(who.nba), who.ph, gm?.state?.officialHeadshots !== false)}</Box>
);
