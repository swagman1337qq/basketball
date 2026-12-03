import type { Game } from '../../engine/Game';
import type { Side, SimTeam } from '../../engine/sim';
import { createGameReplay, type GameReplay } from './gameReplay';

export interface WatchedGame {
  home: SimTeam;
  away: SimTeam;
  userSide: Side;
  phase: string;
  replay: GameReplay;
  applied: Promise<void>;
  close: () => void;
  confirm: () => boolean;
}
const sessions = new WeakMap<Game, WatchedGame>();
const starting = new WeakMap<Game, Promise<WatchedGame | null>>();
export const getWatchedGame = (g: Game) => sessions.get(g);
export const isWatchingGame = (g: Game) => !!sessions.get(g) && !sessions.get(g)!.replay.sim.done;

export function confirmWatchedLeave(g: Game): boolean {
  const current = sessions.get(g);
  if (!current) return true;
  if (!current.replay.sim.done && !current.confirm()) return false;
  current.replay.toEnd();
  current.close();
  return true;
}

export function finishWatching(g: Game) {
  const current = sessions.get(g);
  if (!current) return;
  current.replay.toEnd();
  current.close();
  g.setState({ screen: current.phase === 'regular' ? 'dash' : 'playoffs' });
}

// The league records the finished result when viewing starts. The viewer only
// replays it; Continue, navigation, unmounting and refresh never submit it again.
export function startWatchedGame(
  g: Game,
  confirm = () =>
    globalThis.confirm(
      'Leaving this game will finish it automatically. The full result, win/loss and player statistics will count. Leave the game?',
    ),
): Promise<WatchedGame | null> {
  if (sessions.has(g)) return Promise.resolve(sessions.get(g)!);
  if (starting.has(g)) return starting.get(g)!;
  const begin = async (): Promise<WatchedGame | null> => {
    if (g.busy || g.state.spectator || g.mailWaiting() || !g.canPlay()) return null;
    if (g.state.phase === 'regular') {
      const next = g.nextUserGame(g.state.day);
      if (!next) return null;
      if (next.day > g.state.day) await g.sim(next.day - g.state.day);
      if (g.mailWaiting() || g.busy || !g.canPlay()) return null;
    }
    const s = g.state;
    const regular = s.phase === 'regular' ? g.userGame(s.day) : null;
    const post = ['playin', 'playoffs'].includes(s.phase) ? g.nextPostGame(s, s.me) : null;
    if (!regular && !post) return null;
    const homeId = post ? post.home : regular!.home ? s.me : regular!.opp;
    const awayId = post ? post.away : regular!.home ? regular!.opp : s.me;
    const home = structuredClone(g.simTeam(s, homeId)),
      away = structuredClone(g.simTeam(s, awayId));
    const replay = createGameReplay(home, away, g.db.norms),
      previousGuard = g.navigationGuard;
    const current: WatchedGame = {
      home,
      away,
      replay,
      userSide: homeId === s.me ? 'home' : 'away',
      phase: s.phase,
      applied: Promise.resolve(),
      confirm,
      close: () => {
        if (sessions.get(g) === current) sessions.delete(g);
        if (g.navigationGuard === guard) g.navigationGuard = previousGuard;
      },
    };
    const guard = (patch: any) => {
      if (previousGuard && !previousGuard(patch)) return false;
      const leaves =
        (patch.screen != null && patch.screen !== 'game') ||
        patch.modal === true ||
        patch.teamModal != null ||
        patch.boxId != null ||
        patch.listModal != null ||
        patch.coachPid != null ||
        patch.anPid != null ||
        patch.letterOpen != null;
      if (!leaves || sessions.get(g) !== current) return true;
      if (!confirmWatchedLeave(g)) return false;
      const returnTo = current.phase === 'regular' ? 'dash' : 'playoffs';
      if (patch.screen == null) patch.screen = returnTo;
      if (patch.pageStack) patch.pageStack = patch.pageStack.map((p: any) => (p.sc === 'game' ? { ...p, sc: returnTo } : p));
      return true;
    };
    sessions.set(g, current);
    g.navigationGuard = guard;
    g.setState({
      screen: 'game',
      modal: false,
      teamModal: null,
      boxId: null,
      listModal: null,
      coachPid: null,
      anPid: null,
      letterOpen: null,
      dialog: null,
      q: '',
      navTick: (s.navTick || 0) + 1,
    });
    current.applied = (async () => {
      if (s.phase === 'playin') g.simPlayin(replay.result);
      else if (s.phase === 'playoffs') g.simPo('game', replay.result);
      else await g.sim(1, replay.result);
    })();
    return current;
  };
  const job = begin().finally(() => starting.delete(g));
  starting.set(g, job);
  return job;
}
