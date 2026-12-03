import type { Game } from '../engine/Game';

// These shortcuts share the existing multi-team and spectator transitions.
// Recheck permission when invoked, including callbacks from a stale roster view.
export function setRosterControl(g: Game, tid: number, take: boolean): boolean {
  const s = g.state;
  if (!s.god || !s.teams[tid] || g.busy || g.isUser(s, tid) === take) return false;
  const view = s.rosterView || { tid, season: g.Y };
  if (take) g.takeOver(tid);
  else if (s.managed.length === 1) g.enterSpectator();
  else g.handToAI(tid, 'God Mode: relinquished control of');
  g.setState(st => ({ screen: 'roster', rosterView: view, pageStack: [], navTick: (st.navTick || 0) + 1 }));
  return true;
}
