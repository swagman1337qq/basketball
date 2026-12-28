// Perimeter Defense (`pdef`) and Interior Defense (`idef`), 2026-12-28.
import { overallBeforeDefense } from './ratings';

export const DEFENSE = ['pdef', 'idef'] as const;
void overallBeforeDefense;
export function giveDefense(p: any, again = false) {
  if (again || p.r.pdef == null) p.r.pdef = p.r.diq;
  if (again || p.r.idef == null) p.r.idef = p.r.diq;
}
