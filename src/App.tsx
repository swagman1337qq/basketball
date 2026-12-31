import type { RealRoster } from './engine/realRoster';
import { disposeProfileStats } from './ui/profileStatsClient';
import { prewarmGamePool } from './engine/gamePool';
import { createSaveWriter } from './db/saveWriter';
import { SaveStatusContext } from './ui/SaveStatus';
import { SimulationGuard } from './ui/SimulationGuard';
import { bindGameSave, isStaleSave } from './db/playerArchive';
import { protectUnsavedLeave } from './ui/unsavedLeave';
import { confirmWatchedLeave, isWatchingGame } from './ui/live/watchedGame';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { getSave, newSaveId, putSave, summarize, exportSave, type SaveRow } from './db/saves';
import { adoptLeagueCards, loadCards } from './db/cards';
import type { TeamSpec } from './data/world';
import { Game } from './engine/Game';
import {
  loadRealRoster,
  syncContracts,
  syncDefense,
  syncHabits,
  syncPassing,
  syncPhotos,
  syncPositions,
  syncPulls,
} from './engine/realRoster';
import { syncHonors } from './engine/honors';
import { syncPersonalities } from './engine/realPersonality';
import { syncStaffPhotos } from './engine/realStaff';
import { GMView } from './ui/GMView';
import { TitleScreen } from './ui/TitleScreen';
import { applyTheme, rememberTheme } from './ui/theme';
import { buildView } from './ui/viewModel';
import { PlayerHover } from './ui/PlayerHover';
import { StatHover } from './ui/StatHover';
import { ErrorBoundary } from './ui/ErrorBoundary';
import { UpdateBanner } from './ui/UpdateBanner';

interface Open {
  id: string;
  name: string;
  createdAt: number;
  game: Game;
}

export function App() {
  const [open, setOpen] = useState<Open | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    loadCards();
  }, []); // the shared player-card library

  const onCreate = useCallback(
    async (
      name: string,
      seed: number,
      tids: number[],
      start: '' | 'worst' | 'hopeless' | 'spectate' = '',
      teams?: TeamSpec[],
      real?: RealRoster,
    ) => {
      const game = Game.create(seed, tids, {
        worst: start === 'worst',
        hopeless: start === 'hopeless',
        spectate: start === 'spectate',
        teams,
        real,
      });
      const now = Date.now();
      const row: SaveRow = { id: newSaveId(), name, createdAt: now, updatedAt: now, summary: '', data: game.toSave() };
      row.summary = summarize(row.data);
      try {
        await putSave(row);
        bindGameSave(game, row);
      } catch {
        setError('Could not write to browser storage; this league will not be saved.');
      }
      setOpen({ id: row.id, name, createdAt: now, game });
    },
    [],
  );

  const onOpen = useCallback(async (id: string) => {
    const row = await getSave(id, { lazyBoxes: true });
    if (!row) return;
    const game = Game.load(row.data);
    bindGameSave(game, row);
    // A league from before cards were shared: its cards join the shared library, then leave the save.
    if (game.state.cards) {
      try {
        await adoptLeagueCards(game.state.cards, row.name);
        game.setState({ cards: undefined });
      } catch {
        /* keep them in the save */
      }
    }
    if (game.db.real)
      loadRealRoster().then(
        R => {
          const staff = !!R.staff && syncStaffPhotos(game, R.staff);
          const moved = syncPositions(game.db, R),
            passing = syncPassing(game, R),
            pulls = syncPulls(game, R),
            habits = syncHabits(game.db, R),
            defense = syncDefense(game, R),
            pay = syncContracts(game, R),
            won = syncHonors(game.db, R),
            pers = syncPersonalities(game, R); // after the passing and the habits: a flashy passer's are his real ones already
          if (syncPhotos(game.db, R) || staff || moved || passing || pulls || habits || defense || pay || won || pers) game.setState({});
        },
        () => {},
      ); // no photos offline: the ones it has
    setOpen({ id, name: row.name, createdAt: row.createdAt, game });
  }, []);

  if (!open)
    return (
      <>
        <TitleScreen onOpen={onOpen} onCreate={onCreate} />
        <UpdateBanner />
      </>
    );
  return <GameScreen key={open.id} open={open} error={error} onExit={() => setOpen(null)} onSwitch={onOpen} />;
}

export function GameScreen({
  open,
  error,
  onExit,
  onSwitch,
}: {
  open: Open;
  error: string;
  onExit: () => void;
  onSwitch: (id: string) => void;
}) {
  const { game } = open;
  // While a sim runs the screens show the live league (2026-11-24: a frozen copy used to): every page can be opened and
  // the numbers move as the days are played. How long each redraw takes goes back to the engine, which spaces its
  // redraws so they never cost the sim more than about a tenth of its time (Game.emitGap).
  const renderStart = performance.now();
  const version = useSyncExternalStore(game.subscribe, game.getVersion);
  useLayoutEffect(() => {
    if (game.busy) game.noteRender(performance.now() - renderStart);
  });
  const viewGame = game,
    viewVersion = version;
  const rootRef = useRef<HTMLDivElement>(null);
  // The save status line. Set only when it changes: during a sim the autosave effect below runs after every redraw,
  // and a state update that changes nothing still queues a re-render, which React counts as a nested update (a long
  // sim reached its limit of 50: "Maximum update depth exceeded", React error #185, and the sim stopped).
  const [status, setStatusRaw] = useState(error || 'Saved');
  const statusNow = useRef(status);
  const setStatus = useCallback((next: string) => {
    if (statusNow.current === next) return;
    statusNow.current = next;
    setStatusRaw(next);
  }, []);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const lastSaved = useRef(game.saveVersion);
  const lastSavedView = useRef(game.version);
  const writer = useMemo(() => createSaveWriter(), [game]);
  const saving = useRef<Promise<void> | null>(null);
  useEffect(() => () => disposeProfileStats(game), [game]);
  useEffect(() => prewarmGamePool(), []); // background game players load while you look around (gamePool.ts)

  const save = useCallback(
    async (force = false) => {
      clearTimeout(timer.current);
      if (force) writer.expedite();
      if (force && game.busy) game.stopSim();
      while (game.busy) await game.whenSimulationIdle();
      // Coalesce simultaneous autosave, exit and visibility requests. An explicit exit
      // waits for the latest version, even if a previous save was already in flight.
      while (saving.current) await saving.current;
      if (lastSaved.current === game.saveVersion && (!force || lastSavedView.current === game.version)) return;
      const viewVersion = game.version;
      const job = (async () => {
        try {
          lastSaved.current = await writer.save(game, open, { urgent: force });
          lastSavedView.current = viewVersion;
          setStatus(lastSaved.current === game.saveVersion ? 'Saved' : 'Saving…');
        } catch (error) {
          setStatus(
            isStaleSave(error)
              ? 'Save stopped: this league changed in another session. Reload before continuing.'
              : 'Save failed: browser storage unavailable',
          );
          if (force) throw error;
        }
      })();
      saving.current = job;
      try {
        await job;
      } finally {
        if (saving.current === job) saving.current = null;
      }
      if (force && (lastSaved.current !== game.saveVersion || lastSavedView.current !== game.version)) await save(true);
    },
    [game, open, writer, setStatus],
  );

  // Autosave shortly after every change, and immediately when the tab is hidden or closed. While a
  // multi-day sim runs, nothing is saved until it stops (writing a long league's whole save between
  // days slowed the sim down); the change that ends the sim brings the save.
  useEffect(() => {
    if (game.saveVersion === lastSaved.current) return;
    setStatus('Saving…');
    clearTimeout(timer.current);
    if (game.busy || game.state.simming) return;
    timer.current = setTimeout(() => void save(), 700);
  }, [version, save, game, setStatus]);
  useEffect(() => {
    const flush = () => {
      if (document.visibilityState === 'hidden') void save(true).catch(() => {});
    };
    const hide = () => void save(true).catch(() => {});
    window.addEventListener('pagehide', hide);
    document.addEventListener('visibilitychange', flush);
    const removeLeaveGuard = protectUnsavedLeave(
      window,
      game,
      () => lastSaved.current === game.saveVersion && !isWatchingGame(game),
      () => {
        void save(true).catch(() => {});
      },
    );
    return () => {
      window.removeEventListener('pagehide', hide);
      document.removeEventListener('visibilitychange', flush);
      removeLeaveGuard();
      clearTimeout(timer.current);
      void save(true)
        .catch(() => {})
        .finally(() => writer.dispose());
    };
  }, [save, writer]);

  // Escape closes the topmost overlay: confirm dialog, then player, team and list modals.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      const s = viewGame.state;
      if (s.dialog) viewGame.setState({ dialog: null });
      else if (s.boxId) viewGame.setState({ boxId: null });
      else if (s.letterOpen) viewGame.setState({ letterOpen: null });
      else if (s.modal) viewGame.setState({ modal: false });
      else if (s.teamModal != null) viewGame.setState({ teamModal: null });
      else if (s.listModal) viewGame.setState({ listModal: null });
      else if (s.q) viewGame.setState({ q: '' });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [viewGame]);

  const dark = (game.state.theme ?? 'dark') === 'dark';
  useLayoutEffect(() => {
    applyTheme(rootRef.current, dark, game.state.teams[game.state.me]?.colors);
    rememberTheme(dark ? 'dark' : 'light');
  }, [dark, game.state.me, game.state.teams[game.state.me]?.colors]);

  const exportNow = async () => {
    try {
      if (game.busy) game.stopSim();
      while (game.busy) await game.whenSimulationIdle();
      await exportSave({
        id: open.id,
        name: open.name,
        createdAt: open.createdAt,
        updatedAt: Date.now(),
        summary: '',
        data: game.toSave(),
      });
    } catch {
      setStatus('Export failed: game details could not be loaded. Please try again.');
    }
  };
  const vm = useMemo(
    () =>
      buildView(viewGame, rootRef, {
        saveId: open.id,
        saveName: open.name,
        saveStatus: 'Saved',
        onExit: async () => {
          const exit = async () => {
            try {
              await save(true);
              onExit();
            } catch {
              /* Keep the league open; save status explains the failure. */
            }
          };
          if (confirmWatchedLeave(game, exit)) await exit();
        },
        onSwitch: async (id: string) => {
          const switchSave = async () => {
            try {
              await save(true);
              onSwitch(id);
            } catch {
              /* Keep the league open; save status explains the failure. */
            }
          };
          if (confirmWatchedLeave(game, switchSave)) await switchSave();
        },
        onExport: exportNow,
      }),
    [game, viewGame, viewVersion, open, save, onExit, onSwitch],
  );
  const content = useMemo(() => <GMView vm={vm} />, [vm]);
  return (
    <SimulationGuard game={game}>
      <SaveStatusContext.Provider value={status}>{content}</SaveStatusContext.Provider>
      <ErrorBoundary quiet resetKey={String(version)}>
        <PlayerHover gm={viewGame} />
        <StatHover />
      </ErrorBoundary>
      <UpdateBanner beforeReload={() => save(true)} />
    </SimulationGuard>
  );
}
