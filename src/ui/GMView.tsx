// Rarely visited screens load on demand (a smaller first download).
import { godFill } from './kit';
import { Fragment, lazy, Suspense, useEffect } from 'react';
import { AlmanacSidebar } from './shell/AlmanacSidebar';
import { DeskRail } from './shell/DeskRail';
import { BroadsheetMasthead } from './shell/BroadsheetMasthead';
import { DeskTopbar } from './shell/DeskTopbar';
import { DashboardScreen } from './screens/DashboardScreen';
import { SpectatorDashboard, SpectatorPicker } from './screens/SpectatorDashboard';
import { RosterScreen } from './screens/RosterScreen';
import { DepthChartScreen } from './screens/DepthChartScreen';
import { StandingsScreen } from './screens/StandingsScreen';
import { TradeScreen } from './screens/TradeScreen';
import { FreeAgencyScreen } from './screens/FreeAgencyScreen';
import { SummerLeagueScreen } from './screens/SummerLeagueScreen';
import { CardsScreen } from './screens/CardsScreen';
import { DraftClassesScreen } from './screens/DraftClassesScreen';
import { DraftScreen } from './screens/DraftScreen';
import { LiveGameScreen } from './screens/LiveGameScreen';
import { ScheduleScreen } from './screens/ScheduleScreen';
import { TransactionsScreen } from './screens/TransactionsScreen';
import { MailboxScreen } from './screens/MailboxScreen';
import { ShortlistScreen } from './screens/ShortlistScreen';
import { PlayoffsScreen } from './screens/PlayoffsScreen';
import { PlayinScreen } from './screens/PlayinScreen';
import { LotteryScreen } from './screens/LotteryScreen';
const AwardsScreen = lazy(() => import('./screens/AwardsScreen').then(m => ({ default: m.AwardsScreen })));
import { MyTeamsScreen } from './screens/MyTeamsScreen';
import { TacticsScreen } from './screens/TacticsScreen';
import { ScoutingScreen } from './screens/ScoutingScreen';
import { OverseasScreen } from './screens/OverseasScreen';
import { DevelopmentScreen } from './screens/DevelopmentScreen';
import { HierarchyScreen } from './screens/HierarchyScreen';
import { StaffScreen } from './screens/StaffScreen';
import { AnalyticsScreen } from './screens/AnalyticsScreen';
import { CoachProfile } from './modals/CoachProfile';
import { AnalystProfile } from './modals/AnalystProfile';
import { OwnerScreen } from './screens/OwnerScreen';
import { DailyScheduleScreen } from './screens/DailyScheduleScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { FinancesScreen } from './screens/FinancesScreen';
const CareerScreen = lazy(() => import('./screens/CareerScreen').then(m => ({ default: m.CareerScreen })));
const PressScreen = lazy(() => import('./screens/PressScreen').then(m => ({ default: m.PressScreen })));
const LeagueStatsScreen = lazy(() => import('./screens/LeagueStatsScreen').then(m => ({ default: m.LeagueStatsScreen })));
const LeagueEditorScreen = lazy(() => import('./screens/LeagueEditorScreen').then(m => ({ default: m.LeagueEditorScreen })));
const HallOfFameScreen = lazy(() => import('./screens/HallOfFameScreen').then(m => ({ default: m.HallOfFameScreen })));
const PredictionsScreen = lazy(() => import('./screens/PredictionsScreen').then(m => ({ default: m.PredictionsScreen })));
const ChangelogScreen = lazy(() => import('./screens/ChangelogScreen').then(m => ({ default: m.ChangelogScreen })));
const CapOutlookScreen = lazy(() => import('./screens/CapOutlookScreen').then(m => ({ default: m.CapOutlookScreen })));
const TeamHistoryScreen = lazy(() => import('./screens/TeamHistoryScreen').then(m => ({ default: m.TeamHistoryScreen })));
const LeagueFinancesScreen = lazy(() => import('./screens/LeagueFinancesScreen').then(m => ({ default: m.LeagueFinancesScreen })));
const LeagueLeadersScreen = lazy(() => import('./screens/LeagueLeadersScreen').then(m => ({ default: m.LeagueLeadersScreen })));
import { CapSheetScreen } from './screens/CapSheetScreen';
import { ContractsScreen } from './screens/ContractsScreen';
import { CcpScreen } from './screens/CcpScreen';
import { StatsScreen } from './screens/StatsScreen';
import { InboxCard } from './screens/InboxCard';
import { DeskPanel } from './shell/DeskPanel';
import { ListModal } from './modals/ListModal';
import { TeamModal } from './modals/TeamModal';
import { ErrorBoundary } from './ErrorBoundary';
import { PlayerModal } from './modals/PlayerModal';
import { ConfirmDialog } from './modals/ConfirmDialog';
import { ContractDialog } from './modals/ContractDialog';
import { PlayerSearch } from './PlayerSearch';
const TourOverlay = lazy(() => import('./Tour').then(m => ({ default: m.TourOverlay })));
import { OwnerLetterModal } from './modals/OwnerLetterModal';
import { PreFAScreen } from './screens/PreFAScreen';
import { BoxScoreModal } from './modals/BoxScoreModal';
import { SimMenu } from './SimMenu';
import { GMSetupModal } from './modals/GMSetupModal';
import { SeasonRecapScreen } from './screens/SeasonRecapScreen';
import { automaticSeasonRecap, pendingSeasonRecapYear } from './seasonRecap';
import type { VM } from './vm';

export function GMView({ vm }: { vm: VM }) {
  const { gm, s } = vm.ctx;
  const recapPending = pendingSeasonRecapYear(s, gm.Y) != null;
  useEffect(() => {
    const next = automaticSeasonRecap(gm.state, gm.Y);
    if (next) gm.setState(next);
  }, [gm, s]);
  return (
    <>
      <div
        ref={vm.rootRef}
        style={{
          display: 'flex',
          width: '100%',
          height: '100%',
          overflow: 'hidden',
          position: 'relative',
          background: 'var(--color-bg)',
          color: 'var(--color-text)',
          fontFamily: 'var(--font-body)',
          fontSize: '13px',
          lineHeight: '1.45',
          fontVariantNumeric: 'lining-nums',
        }}
      >
        {!!vm.isA && <AlmanacSidebar vm={vm} />}
        {!!vm.isC && <DeskRail vm={vm} />}
        <div style={{ flex: '1', minWidth: '0', display: 'flex', flexDirection: 'column' }}>
          {!!vm.isB && <BroadsheetMasthead vm={vm} />}
          {!!vm.isC && <DeskTopbar vm={vm} />}
          <main style={{ flex: '1', overflow: 'auto', padding: '22px 28px 40px' }}>
            <ErrorBoundary
              resetKey={[vm.ctx.s.screen, vm.ctx.s.modal, vm.ctx.s.pid, vm.ctx.s.boxId, vm.ctx.s.teamModal].join('|')}
              onHome={() => vm.ctx.gm.setState({ screen: 'dash', modal: false, teamModal: null, boxId: null })}
            >
              <Suspense fallback={<p style={{ opacity: 0.6 }}>Loading…</p>}>
                <div className="team-stripe" />
                <div
                  data-tour="phase"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px',
                    flexWrap: 'wrap',
                    margin: '-6px 0 16px',
                    padding: '7px 12px',
                    border: '1px solid var(--color-divider)',
                    borderRadius: 'var(--radius-md)',
                  }}
                >
                  <span
                    style={{
                      fontSize: '10.5px',
                      letterSpacing: '.1em',
                      textTransform: 'uppercase',
                      color: 'var(--color-accent-700)',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {vm.ph.season}
                  </span>
                  {(vm.ph.steps || []).map((st: any, i: number) => (
                    <button
                      key={i}
                      onClick={st.go}
                      title={st.title}
                      style={{
                        all: 'unset',
                        cursor: st.cursor,
                        fontSize: '12px',
                        whiteSpace: 'nowrap',
                        padding: '2px 7px',
                        borderRadius: 'var(--radius-sm)',
                        border: st.border,
                        color: st.color,
                        fontWeight: st.fw,
                      }}
                    >
                      {st.label}
                    </button>
                  ))}
                  <span style={{ flex: '1', minWidth: '120px', fontSize: '12px', color: 'var(--color-neutral-700)', textAlign: 'right' }}>
                    {vm.ph.note}
                  </span>
                  <SimMenu actions={vm.ph.actions || []} />
                </div>
                {vm.ctx.s.boxId && (vm.ctx.gm.db as any).boxes?.[vm.ctx.s.boxId] ? (
                  <BoxScoreModal vm={vm} />
                ) : vm.hasModal ? (
                  <PlayerModal vm={vm} />
                ) : vm.hasTeamModal ? (
                  <TeamModal vm={vm} />
                ) : (
                  <Fragment key={vm.ctx.s.navTick || 0}>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'flex-end',
                        gap: '16px',
                        marginBottom: '18px',
                        paddingBottom: '10px',
                        borderBottom: '1px solid var(--color-divider)',
                      }}
                    >
                      <div style={{ flex: '1', minWidth: '0' }}>
                        <div
                          style={{
                            fontSize: '10.5px',
                            letterSpacing: '.1em',
                            textTransform: 'uppercase',
                            color: 'var(--color-accent-700)',
                          }}
                        >
                          {vm.page.kicker}
                          {!!vm.ctx.s.god && (
                            <button
                              onClick={() => vm.ctx.gm.setState({ screen: 'settings', modal: false, teamModal: null })}
                              title="God Mode is on (Settings to turn it off). Everything pink is a God Mode tool."
                              style={{
                                all: 'unset',
                                cursor: 'pointer',
                                marginLeft: 10,
                                padding: '1px 8px',
                                borderRadius: 999,
                                fontWeight: 700,
                                ...godFill,
                              }}
                            >
                              God Mode
                            </button>
                          )}
                        </div>
                        <h2 style={{ margin: '2px 0 0', fontSize: '32px', fontWeight: '400' }}>{vm.page.title}</h2>
                      </div>
                      <div style={{ color: 'var(--color-neutral-700)', textAlign: 'right' }}>{vm.page.meta}</div>
                      {!vm.isC && <PlayerSearch vm={vm} />}
                    </div>
                    {!!vm.is.dash && !vm.spec.on && <InboxCard vm={vm} />}
                    {!!vm.is.dash && (vm.spec.on ? <SpectatorDashboard vm={vm} /> : <DashboardScreen vm={vm} />)}
                    {!!vm.is.roster && <RosterScreen vm={vm} />}
                    {!!vm.is.depth && <DepthChartScreen vm={vm} />}
                    {!!vm.is.standings && <StandingsScreen vm={vm} />}
                    {!!vm.is.trade && <TradeScreen vm={vm} />}
                    {!!vm.is.prefa && <PreFAScreen vm={vm} />}
                    {!!vm.is.fa && <FreeAgencyScreen vm={vm} />}
                    {!!vm.is.summer && <SummerLeagueScreen vm={vm} />}
                    {!!vm.is.cards && <CardsScreen vm={vm} />}
                    {!!vm.is.draftClasses && <DraftClassesScreen vm={vm} />}
                    {!!vm.is.daily && <DailyScheduleScreen vm={vm} />}
                    {!!vm.is.draft && <DraftScreen vm={vm} />}
                    {!!vm.is.game && <LiveGameScreen vm={vm} />}
                    {!!vm.is.schedule && <ScheduleScreen vm={vm} />}
                    {!!vm.is.tx && <TransactionsScreen vm={vm} />}
                    {!!vm.is.mail && <MailboxScreen vm={vm} />}
                    {!!vm.is.short && <ShortlistScreen vm={vm} />}
                    {!!vm.is.playoffs && <PlayoffsScreen vm={vm} />}
                    {!!vm.is.playin && <PlayinScreen vm={vm} />}
                    {!!vm.is.lottery && <LotteryScreen vm={vm} />}
                    {!!vm.is.awards && <AwardsScreen vm={vm} />}
                    {!!vm.is.seasonRecap && <SeasonRecapScreen vm={vm} />}
                    {!!vm.is.teams && <MyTeamsScreen vm={vm} />}
                    {!!vm.is.tactics && <TacticsScreen vm={vm} />}
                    {!!vm.is.scouting && <ScoutingScreen vm={vm} />}
                    {!!vm.is.overseas && <OverseasScreen vm={vm} />}
                    {!!vm.is.dev && <DevelopmentScreen vm={vm} />}
                    {!!vm.is.hier && <HierarchyScreen vm={vm} />}
                    {!!vm.is.staff && <StaffScreen vm={vm} />}
                    {!!vm.is.analytics && <AnalyticsScreen vm={vm} />}
                    {!!vm.is.owner && <OwnerScreen vm={vm} />}
                    {!!vm.is.settings && <SettingsScreen vm={vm} />}
                    {!!vm.is.fin && <FinancesScreen vm={vm} />}
                    {!!vm.is.career && <CareerScreen vm={vm} />}
                    {!!vm.is.press && <PressScreen vm={vm} />}
                    {!!vm.is.league && <LeagueStatsScreen vm={vm} />}
                    {!!vm.is.editor && <LeagueEditorScreen vm={vm} />}
                    {!!vm.is.hof && <HallOfFameScreen vm={vm} />}
                    {!!vm.is.preds && <PredictionsScreen vm={vm} />}
                    {!!vm.is.changelog && <ChangelogScreen />}
                    {!!vm.is.caps && <CapOutlookScreen vm={vm} />}
                    {!!vm.is.lgfin && <LeagueFinancesScreen vm={vm} />}
                    {!!vm.is.capsheet && <CapSheetScreen vm={vm} />}
                    {!!vm.is.contracts && <ContractsScreen vm={vm} />}
                    {!!vm.is.history && <TeamHistoryScreen vm={vm} />}
                    {!!vm.is.ccp && <CcpScreen vm={vm} />}
                    {!!vm.is.stats && <StatsScreen vm={vm} />}
                    {!!vm.is.leaders && <LeagueLeadersScreen vm={vm} />}
                  </Fragment>
                )}
              </Suspense>
            </ErrorBoundary>
          </main>
        </div>
        {!!vm.isC && !vm.spec.on && <DeskPanel vm={vm} />}
        {!!vm.hasList && <ListModal vm={vm} />}
        {!!vm.hasDialog &&
          (vm.ctx.s.dialog.type === 'sign' || vm.ctx.s.dialog.type === 'release' ? <ContractDialog vm={vm} /> : <ConfirmDialog vm={vm} />)}
        {vm.ctx.s.coachPid != null && <CoachProfile vm={vm} />}
        {vm.ctx.s.anPid != null && <AnalystProfile vm={vm} />}
        {!!vm.ctx.s.letterOpen && !vm.spec.on && !recapPending && !vm.is.seasonRecap && <OwnerLetterModal vm={vm} />}
        {!!vm.ctx.s.specPick && vm.spec.on && <SpectatorPicker vm={vm} />}
        {!!vm.ctx.s.gmSetup && <GMSetupModal vm={vm} />}
        {vm.ctx.s.tour != null && (
          <Suspense fallback={null}>
            <TourOverlay vm={vm} />
          </Suspense>
        )}
      </div>
    </>
  );
}
