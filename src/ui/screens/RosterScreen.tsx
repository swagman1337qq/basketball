// Roster: any team, any season, or its draft picks (TeamPicks.tsx). The header has the team's record, conference rank, team
// rating, margin of victory, average age, roster spots, payroll, cap and profit, the cap
// indicator, play-through-injury settings, sorting, a team note and your staff's
// lineup advice. The table has jersey numbers, a starter/bench color block, a minutes
// control and moods that explain themselves (badges are on the player's profile). Players are grouped
// by NBA roster rules: 15 standard contracts (10-days and hardship included), up to 3
// two-way players and, in the offseason, Exhibit 10 camp deals.
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import type { VM } from '../vm';
import { LockerRoomChip } from '../LockerRoom';
import { howAcquired, yearsWithTeam } from '../../engine/txlog';
import { baseline, deltas, fmtChange, potChange } from '../../engine/progress';
import { CapBar } from '../CapBar';
import { MoodChip } from '../MoodChip';
import { teamRating } from '../../engine/ratings';
import { nums, rosterMax, seasonMax, stdIds, TWO_WAY_MAX, twoWayIds } from '../../engine/cba';
import { financesOf } from '../../engine/frontOffice';
import { convertContract, convOptions } from '../../engine/cbaFlow';
import { fmtMoney } from '../../engine/capModel';
import { applyAdvice, lineupAdvice, type Advice } from '../../engine/assistants';
import { rampCap, rampLine } from '../../engine/injuryReturn';
import { Game } from '../../engine/Game';
import { byRecord } from '../../engine/standings';
import { AUTO_MODES, autoLineup, slotName, type AutoMode } from '../../engine/autoLineup';
import { AdviserName, alphaTeams, ExpYear, godBtn, Link, muted, NumInput, PN, Seg } from '../kit';
import { MiniBadges } from '../BadgeChip';
import { knownBadges } from '../../engine/scoutReport';
import { useAlignedTables } from '../useAlignedTables';
import { HowWePlay } from './HowWePlay';
import { RosterTeamDetails, RosterReports } from './RosterTeamDetails';
import { TeamPicks } from './TeamPicks';
import './RosterScreen.css';
import { seasonAdvanced } from '../../engine/advanced';
import { rosterSeasonStats, rosterPlayoffAdvanced } from '../rosterSeasonStats';
import { playerTradeStatus, setPlayerTradeStatus } from '../../engine/tradeStatus';
import { setRosterControl } from '../rosterControl';

const ROSTER_ADV: [string, string, number?][] = [
  ['per', 'PER'],
  ['tsp', 'TS%'],
  ['efg', 'eFG%'],
  ['usgp', 'USG%'],
  ['astp', 'AST%'],
  ['tovp', 'TOV%'],
  ['atr', 'AST/TO', 2],
  ['orbp', 'ORB%'],
  ['drbp', 'DRB%'],
  ['trbp', 'TRB%'],
  ['stlp', 'STL%'],
  ['blkp', 'BLK%'],
  ['tpar', '3PAr', 3],
  ['ftr', 'FTr', 3],
  ['ortg', 'ORtg', 0],
  ['drtg', 'DRtg', 0],
  ['ows', 'OWS'],
  ['dws', 'DWS'],
  ['ws', 'WS'],
  ['ws48', 'WS/48', 3],
  ['obpm', 'OBPM'],
  ['dbpm', 'DBPM'],
  ['bpm', 'BPM'],
  ['vorp', 'VORP'],
  ['ewa', 'EWA'],
  ['onOff100', 'On/Off'],
  ['epm', 'EPM'],
  ['lebron', 'LEBRON'],
  ['darko', 'DARKO'],
];

const PTI: [number, string][] = [
  [0, 'Only fully healthy players'],
  [1, '1 day'],
  [2, '2 days'],
  [3, '3 days'],
  [4, '4 days'],
  [7, '1 week'],
  [14, '2 weeks'],
  [99, 'Any injury'],
];
const perfOf = (d: number) => (d === 0 ? '' : ' (' + Math.max(80, 100 - Math.min(d, 8) * 2.5) + '% performance)');
const td0: React.CSSProperties = { padding: '4px 7px', borderBottom: '1px solid var(--color-divider)' },
  tdr0: React.CSSProperties = { ...td0, textAlign: 'right' },
  // Hadrian's Lover (Settings → Screen design): tighter cells
  tdD: React.CSSProperties = { padding: '3px 5px', borderBottom: '1px solid var(--color-divider)', whiteSpace: 'nowrap' },
  tdrD: React.CSSProperties = { ...tdD, textAlign: 'right' };
const chip: React.CSSProperties = { fontSize: '12px', padding: '2px 9px' };
// Hadrian's Lover: what the small tag after each name shows, picked with the ‹ › arrows in the Player header
// (s.rosterSub; the arrows show once there are two or more). Add an entry here to add a choice. How he got here has
// its own column (Acquired) since 2026-11-11.
const SUBS: [string, string][] = [['badges', 'Badges']];
// Latest transaction, shortened for the Acquired column ("extended 2027" → "ext ’27").
const shortHow = (h: string) =>
  h
    .replace(/#(\d+) pick in (\d{4})/, '#$1 pick ’$2')
    .replace(/^Traded from (\S+) in/, 'Trade $1')
    .replace(/^Signed as a free agent in/, 'FA')
    .replace(/^Signed to a two-way in/, 'Two-way')
    .replace(/^Signed to a 10-day in/, '10-day')
    .replace(/^Expansion draft,/, 'Expansion')
    .replace(/extended/, 'ext')
    .replace(/^re-signed/, 'Re-signed')
    .replace(/(\d{2})(\d{2})\b/g, (m, a, b) => (a === '20' ? '’' + b : m))
    .replace(/’’/g, '’');

export function RosterScreen({ vm }: { vm: VM }) {
  const { gm, s, T, logo, open, openTeamPage, isMine } = vm.ctx,
    P = gm.db.P,
    dense = !!vm.dense,
    td = dense ? tdD : td0,
    tdr = dense ? tdrD : tdr0;
  // The player whose ⋯ menu is open, and where (fixed to the window, so a table's scroll box can't
  // cut it off; it opens upward when there isn't room below). Scrolling or resizing closes it.
  const [menu, setMenu] = useState<{ id: number; right: number; top?: number; bottom?: number } | null>(null),
    menuFor = menu?.id ?? null,
    setMenuFor = (v: null) => setMenu(v);
  useEffect(() => {
    if (!menu) return;
    const close = () => setMenu(null);
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        close();
      }
    };
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
      window.removeEventListener('keydown', key);
    };
  }, [menu]);
  const subAt = Math.max(
      0,
      SUBS.findIndex(x => x[0] === s.rosterSub),
    ),
    sub = SUBS[subAt][0],
    cycleSub = (d: number) => gm.setState({ rosterSub: SUBS[(subAt + d + SUBS.length) % SUBS.length][0] });
  // The team and season on show live in the game state (rosterView), so clicking a team anywhere opens
  // its roster here and Back from a player returns to the same team. The Roster tab starts on yours.
  // `picks`: the Draft picks tab, as they are today; another season goes back to the roster.
  type View = { tid: number; season: number; po?: boolean; picks?: boolean };
  const view: View = s.rosterView || { tid: s.me, season: gm.Y },
    setView = (v: View) => gm.setState({ rosterView: { ...view, ...v } });
  const [advice, setAdvice] = useState<Advice | null>(null);
  const tid = T[view.tid] ? view.tid : s.me,
    season = view.season,
    playoffs = !!view.po,
    cur = season === gm.Y,
    mine = isMine(tid) && cur;
  const t = T[tid],
    first = gm.db.firstSeason || 2027,
    seasons = Array.from({ length: gm.Y - first + 1 }, (_, i) => gm.Y - i);
  const [statsMode, setStatsMode] = useState<'trad' | 'adv'>(() => {
    try {
      return localStorage.getItem('rosterStatsMode') === 'adv' ? 'adv' : 'trad';
    } catch {
      return 'trad';
    }
  });
  const seasonStats = useMemo(() => rosterSeasonStats(gm, s, season, playoffs), [gm, s, season, playoffs]);
  const advanced = useMemo(
    () => (playoffs ? rosterPlayoffAdvanced(gm, s, season, seasonStats) : statsMode === 'adv' ? seasonAdvanced(gm, s, season).byPid : {}),
    [gm, s, season, playoffs, seasonStats, statsMode],
  );
  const AT = alphaTeams(T),
    step = (d: number) => {
      const i = AT.findIndex(x => x.tid === tid);
      setView({ tid: AT[(i + d + AT.length) % AT.length].tid, season });
      setAdvice(null);
    };
  const club = gm.clubOf(s, tid),
    pti = club?.ptInj || { reg: 0, po: 4 };
  const setClub = (f: any) => gm.setState(st => gm.clubPatch(st, tid, f));
  // Saved lineups (per team you run, in its club): the roster order and every manual minutes target.
  const lineups: { id: string; name: string; order: number[]; rot: Record<number, number>; date: string }[] = club?.lineups || [];
  const [naming, setNaming] = useState<string | null>(null);
  const autoName = () => {
    let n = lineups.length + 1;
    while (lineups.some(l => l.name === 'Lineup ' + n)) n++;
    return 'Lineup ' + n;
  };
  const saveLineup = (name: string) => {
    const order = (s.rosters[tid] || []).slice(),
      rot: Record<number, number> = {};
    order.forEach((id: number) => {
      if (P[id]?.rot != null) rot[id] = P[id].rot;
    });
    setClub({
      lineups: [...lineups, { id: 'L' + Date.now().toString(36), name: name.trim() || autoName(), order, rot, date: gm.fmtS(s.day) }],
    });
    setNaming(null);
  };
  const loadLineup = (L: { order: number[]; rot: Record<number, number> }) => {
    const now: number[] = s.rosters[tid] || [],
      here = new Set(now),
      saved = new Set(L.order);
    const order = [...L.order.filter(id => here.has(id)), ...now.filter(id => !saved.has(id))]; // players gone since are skipped; new ones keep their place at the end
    order.forEach(id => {
      if (!saved.has(id)) return;
      if (L.rot[id] != null) P[id].rot = L.rot[id];
      else delete P[id].rot;
      delete P[id].preInj;
    });
    gm.setState(st => ({ ...gm.handOrder(st, tid, order), gv: (st.gv || 0) + 1 }));
  };
  const delLineup = (id: string) => setClub({ lineups: lineups.filter(l => l.id !== id) });
  // Auto set lineup (engine/autoLineup.ts): best, young prospects or bench players, always a sensible five.
  const [autoMode, setAutoMode] = useState<AutoMode>('best'),
    [autoMsg, setAutoMsg] = useState('');
  const runAuto = () => {
    const r = autoLineup(gm, s, tid, autoMode);
    Object.entries(r.rot).forEach(([id, v]) => {
      const p = P[+id];
      if (!p) return;
      delete p.preInj;
      if (v == null) delete p.rot;
      else p.rot = v;
    });
    gm.setState(st => ({ ...gm.handOrder(st, tid, r.order), gv: (st.gv || 0) + 1 }));
    setAutoMsg(
      (AUTO_MODES.find(m => m[0] === autoMode) || [, ''])[1] +
        ': ' +
        r.starters
          .map(
            (id, i) => slotName(i) + ' ' + P[id].name.split(' ').slice(-1)[0] + (P[id].pos !== slotName(i) ? ' (' + P[id].pos + ')' : ''),
          )
          .join(', '),
    );
  };
  // ── Header numbers ──
  const hist = (s.history || []).find((h: any) => h.year === season)?.teams?.[tid];
  const postTeam = seasonStats.teams[tid];
  const rec = playoffs ? (postTeam?.w != null ? postTeam.w + '–' + postTeam.l : '—') : cur ? t.w + '–' + t.l : hist?.rec || '—';
  const conf = T.filter(x => x.conf === t.conf).sort(byRecord(gm, s)),
    rank = conf.indexOf(t) + 1,
    lead = conf[0];
  const gb = cur && !playoffs && rank > 1 ? ((lead.w - t.w + t.l - lead.l) / 2).toFixed(1).replace('.0', '') + ' GB' : '';
  const games = seasonStats.games.filter((x: any) => x.h === tid || x.a === tid),
    mov = cur && games.length ? games.reduce((a: number, x: any) => a + (x.h === tid ? x.hp - x.ap : x.ap - x.hp), 0) / games.length : null;
  const ids: number[] = cur
    ? gm.isUser(s, tid)
      ? s.rosters[tid] || []
      : gm.aiOrder(s, tid)
    : (Object.values(P) as any[])
        .filter(p => (p.stats || []).some((r: any) => r.season === season && r.tid === tid && !!r.po === playoffs))
        .map(p => p.id);
  const ageOf = (p: any) => (cur ? p.age : gm.ageIn(p, season));
  const avgAge = ids.length ? ids.reduce((a, id) => a + ageOf(P[id]), 0) / ids.length : 0;
  const tr = teamRating(P, cur ? ids : []),
    trRank = cur ? 1 + T.filter(x => teamRating(P, s.rosters[x.tid] || []) > tr).length : 0;
  const N = nums(gm),
    std = stdIds(gm, ids),
    tw = twoWayIds(gm, ids),
    lim = rosterMax(s),
    fin = cur ? financesOf(gm, s, tid) : null;
  // ── Rows ──
  const line = (p: any) => {
    if (playoffs) {
      const t = (cur ? seasonStats.players[p.id] : seasonStats.teamPlayers[tid + ':' + p.id]) || {},
        gp = t.gp || 0;
      return {
        gp,
        min: gp ? t.min / gp : 0,
        pts: gp ? t.pts / gp : 0,
        reb: gp ? ((t.orb || 0) + (t.drb || 0)) / gp : 0,
        ast: gp ? (t.ast || 0) / gp : 0,
        per: advanced[p.id]?.per ?? 0,
      };
    }
    if (cur) return { gp: p.gp || 0, min: p.min || 0, pts: p.pts || 0, reb: p.reb || 0, ast: p.ast || 0, per: p.per || 0 };
    const rs = (p.stats || []).filter((r: any) => r.season === season && r.tid === tid && !r.po),
      tot: any = rs.reduce((a: any, r: any) => {
        Object.keys(r).forEach(k => {
          if (typeof r[k] === 'number') a[k] = (a[k] || 0) + r[k];
        });
        return a;
      }, {});
    const g = tot.gp || 1;
    return {
      gp: tot.gp || 0,
      min: tot.min / g,
      pts: tot.pts / g,
      reb: ((tot.orb || 0) + (tot.drb || 0)) / g,
      ast: tot.ast / g,
      per: gm.perOf(tot, season),
    };
  };
  const plan = cur && gm.isUser(s, tid) ? gm.minutesPlan(s, tid) : {},
    rotOf = (id: number) => Math.round(P[id].rot ?? plan[id] ?? 0); // auto: the coach's call (Game.userTargets)
  const move = (id: number, targetId: number | null, after = false) =>
    gm.setState(st => {
      delete P[id]?.preInj;
      /* you placed him: he stays there when he heals */ const o = st.rosters[tid].filter((x: number) => x !== id);
      let at = targetId == null ? o.length : o.indexOf(targetId) + (after ? 1 : 0);
      if (at < 0) at = o.length;
      o.splice(at, 0, id);
      return { ...gm.handOrder(st, tid, o), dragId: null, overId: null };
    });
  const mainIds = ids.filter(id => P[id].ctype !== 'twoWay' && P[id].ctype !== 'ex10'),
    ex10 = ids.filter(id => P[id].ctype === 'ex10');
  // Drag to reorder, live: while you drag, the list re-sorts under the cursor (the players you pass slide
  // out of the way), and the order is saved when you drop. Let go outside the table to cancel.
  const [drag, setDrag] = useState<number | null>(null),
    [order, setOrder] = useState<number[] | null>(null);
  // Filters: position (a group or one position), minimum overall and potential (the potential shown, God Mode's true one).
  const [fPos, setFPos] = useState(''),
    [fOvr, setFOvr] = useState(0),
    [fPot, setFPot] = useState(0);
  const filtering = !!(fPos || fOvr || fPot);
  const tablesRef = useRef<HTMLDivElement>(null);
  useAlignedTables(tablesRef, [s, tid, season, dense, fPos, fOvr, fPot, order, statsMode, playoffs]);
  const columnCount =
    7 +
    (mine && !dense ? 1 : 0) +
    (cur ? (dense ? 3 : 2) : 0) +
    (mine ? 1 : 0) +
    (statsMode === 'adv' ? 2 + ROSTER_ADV.length : 6) +
    (cur && isMine(tid) ? 1 : 0) +
    (dense && cur && !vm.spec?.on ? 1 : 0);
  const vis = (id: number) => {
    const p = P[id];
    return (!fPos || (fPos.startsWith('grp:') ? p.grp === fPos.slice(4) : p.pos === fPos)) && p.ovr >= fOvr && vm.ctx.potOf(p) >= fPot;
  };
  const listOf = (id: number) => (mainIds.includes(id) ? mainIds : tw.includes(id) ? tw : ex10);
  const shown = (list: number[]) => (order && drag != null && list.includes(drag) && order.length === list.length ? order : list);
  const place = (at: number) => {
    if (!order || drag == null) return;
    const o = order.filter(x => x !== drag);
    o.splice(Math.max(0, Math.min(o.length, at)), 0, drag);
    if (o.join() !== order.join()) setOrder(o);
  };
  const dragOver = (e: React.DragEvent, target: number) => {
    if (!mine || drag == null || !order) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (target === drag || !order.includes(target)) return;
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect(),
      o = order.filter(x => x !== drag);
    place(o.indexOf(target) + (e.clientY > r.top + r.height / 2 ? 1 : 0));
  };
  const endDrag = () => {
    setDrag(null);
    setOrder(null);
  };
  const commit = () => {
    if (drag == null || !order) return endDrag();
    const ord = order,
      d = drag;
    gm.setState(st => {
      delete P[d]?.preInj;
      /* you placed him: he stays there when he heals */ const inList = new Set(ord);
      let k = 0;
      return gm.handOrder(
        st,
        tid,
        (st.rosters[tid] || []).map((x: number) => (inList.has(x) ? ord[k++] : x)),
      );
    });
    endDrag();
  };
  const startersSet = new Set(cur ? (gm.isUser(s, tid) ? mainIds.slice(0, 5) : ids.filter(id => gm.canPlay1(s, P[id])).slice(0, 5)) : []); // an AI team: the five who start its next game
  const tag = (p: any) => (({ tenDay: '10-day', hardship: 'Hardship', ex10: 'Exhibit 10', twoWay: 'Two-way' }) as any)[p.ctype];
  const Row = ({ id, i, list }: { id: number; i: number; list: number[] }) => {
    const p = P[id],
      ln = line(p),
      totals = statsMode === 'adv' ? (playoffs ? seasonStats.players[id] : gm.seasonTotals(p, season)) : null,
      md = cur && isMine(tid) ? gm.moodOf(p, ids.indexOf(id), s, tid) : null,
      start = startersSet.has(id);
    const block = start
      ? 'var(--gm-good)'
      : p.ctype === 'twoWay'
        ? '#6b8fd6'
        : p.ctype === 'ex10'
          ? 'var(--color-accent)'
          : 'var(--color-neutral-400)';
    return (
      <tr
        key={id}
        onClick={() => open(id)}
        data-pid={id}
        data-simulation-browse
        draggable={mine}
        onDragStart={e => {
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', String(id));
          setDrag(id);
          setOrder(listOf(id).slice());
        }}
        onDragOver={e => dragOver(e, id)}
        onDrop={e => {
          e.preventDefault();
          commit();
        }}
        onDragEnd={endDrag}
        style={{
          cursor: mine ? 'grab' : 'pointer',
          background: drag === id ? 'var(--color-accent-100)' : undefined,
          opacity: drag === id ? 0.75 : 1,
          outline: drag === id ? '2px dashed var(--color-accent)' : undefined,
          outlineOffset: -2,
        }}
      >
        <td
          style={{ ...td, padding: 0, width: 6, background: block, opacity: p.inj && !p.inj.dtd ? 0.4 : 1 }}
          title={start ? 'Starter' : p.ctype === 'twoWay' ? 'Two-way' : 'Bench'}
        />
        {mine && !dense && (
          <td style={{ ...td, whiteSpace: 'nowrap', padding: '2px 3px' }} onClick={e => e.stopPropagation()}>
            <span style={{ cursor: 'grab', color: 'var(--color-neutral-500)', padding: '0 3px' }}>⋮⋮</span>
            <button
              className="hv5"
              title="Move up"
              onClick={() => i > 0 && move(id, list[i - 1])}
              style={{ all: 'unset', cursor: 'pointer', padding: '0 3px', color: 'var(--color-neutral-600)' }}
            >
              ↑
            </button>
            <button
              className="hv5"
              title="Move down"
              onClick={() => i < list.length - 1 && move(id, list[i + 1], true)}
              style={{ all: 'unset', cursor: 'pointer', padding: '0 3px', color: 'var(--color-neutral-600)' }}
            >
              ↓
            </button>
          </td>
        )}
        <td style={{ ...tdr, fontFamily: 'var(--font-heading)', fontSize: '15px', width: 34 }} title="Jersey number">
          {p.numTid === tid || cur ? p.num : ''}
        </td>
        <td style={{ ...td }}>
          <span style={{ display: 'inline-flex', gap: '7px', alignItems: 'center', flexWrap: dense ? 'nowrap' : 'wrap' }}>
            <img
              src={gm.flag(p.rep)}
              alt=""
              title={gm.db.C[p.rep]?.n}
              style={{ width: 16, height: 11, objectFit: 'cover', outline: '1px solid var(--color-divider)' }}
            />
            <span
              title={p.name + (p.native ? ' (' + p.native + ')' : '')}
              style={{
                color: 'var(--color-accent-700)',
                fontWeight: start ? 600 : 400,
                ...PN,
                maxWidth: 'none',
                overflow: 'visible',
                textOverflow: 'clip',
              }}
            >
              {p.name}
            </span>
            {dense && sub === 'badges' && <MiniBadges list={knownBadges(gm, s, p).list} max={2} />}
            {!dense && p.native && p.name.length + p.native.length <= 34 && (
              <span style={{ fontSize: '11px', color: 'var(--color-neutral-600)', ...PN, maxWidth: '18ch' }}>({p.native})</span>
            )}
            {p.dev && mine && (
              <button
                onClick={e => {
                  e.stopPropagation();
                  delete P[id].dev;
                  gm.setState(st => ({ gv: (st.gv || 0) + 1 }));
                }}
                title="He's playing in the CCP (the development league), so he doesn't play for you. Click to recall him; giving him minutes recalls him too."
                style={{
                  all: 'unset',
                  cursor: 'pointer',
                  fontSize: '10.5px',
                  padding: '0 6px',
                  borderRadius: 999,
                  border: '1px solid var(--color-accent)',
                  color: 'var(--color-accent-700)',
                }}
              >
                In the CCP · recall
              </button>
            )}
            {tag(p) && (
              <span
                style={{
                  fontSize: '10.5px',
                  padding: '0 6px',
                  borderRadius: 999,
                  border: '1px solid var(--color-divider)',
                  color: 'var(--color-neutral-700)',
                }}
              >
                {tag(p)}
                {p.ctype === 'twoWay' ? ' · ' + (p.twoWay?.games || 0) + '/50 g' : ''}
              </span>
            )}
            {!dense &&
              mine &&
              tid === s.me &&
              convOptions(p).map(o => (
                <button
                  key={o.to}
                  className="btn btn-ghost"
                  onClick={e => {
                    e.stopPropagation();
                    convertContract(gm, id, o.to);
                  }}
                  title={o.label + ': ' + o.why}
                  style={{ fontSize: '11px', padding: '0 6px' }}
                >
                  {p.ctype === 'twoWay' && o.to === 'standard' ? 'Convert to standard' : o.short}
                </button>
              ))}
            {!dense && mine && tid === s.me && cur && (
              <button
                className="btn btn-ghost hv4"
                onClick={e => {
                  e.stopPropagation();
                  gm.setState({ dialog: { type: 'release', pid: id } });
                }}
                title="Cut him: waive, stretch or buy out (same as the Cap sheet), with the dead money shown before you confirm"
                style={{ fontSize: '11px', padding: '0 6px', color: 'var(--gm-bad)' }}
              >
                Cut
              </button>
            )}
            {cur &&
              !dense &&
              (() => {
                const h = howAcquired(gm, s, p, tid);
                return h ? (
                  <span
                    title="How he joined the team (full history on his Transactions tab)"
                    style={{ fontSize: '12.5px', fontWeight: 500, color: 'var(--color-neutral-800)', whiteSpace: 'nowrap' }}
                  >
                    {h}
                  </span>
                ) : null;
              })()}
            {cur && p.inj && dense && (
              <span
                style={{ fontSize: '10.5px', fontWeight: 700, color: 'var(--gm-bad)' }}
                title={(p.inj.dtd ? 'Day-to-day: ' : 'Out: ') + p.inj.name + ' · ' + gm.injText(p, true)}
              >
                {p.inj.dtd ? 'DTD' : 'Out ' + gm.injText(p, true)}
              </span>
            )}
            {cur && p.inj && !dense && (
              <span style={{ fontSize: '11px', color: 'var(--gm-bad)' }}>
                {p.inj.dtd ? 'Day-to-day (' + gm.injText(p, true) + ')' : 'Out ' + gm.injText(p, true)} · {p.inj.name}
              </span>
            )}
            {cur && !p.inj && p.ramp && (
              <span
                style={{ fontSize: dense ? '10.5px' : '11px', fontWeight: dense ? 700 : 500, color: 'var(--color-accent-800)' }}
                title={rampLine(p)}
              >
                {p.ramp.lift ? '⏱ limit lifted' : '⏱ ' + rampCap(p) + ' min'}
              </span>
            )}
          </span>
        </td>
        <td style={td}>{p.pos}</td>
        <td style={tdr}>{ageOf(p)}</td>
        {(() => {
          const b = cur ? baseline(gm, p) : null,
            d = b ? deltas(p, b.snap) : null;
          const mark = (x: number, dec: number, what: string) =>
            b &&
            (dense ? (
              <span
                title={
                  what +
                  (x > 0 ? ' up ' : x < 0 ? ' down ' : ' unchanged ') +
                  (x ? Math.abs(x).toFixed(dec) + ' ' : '') +
                  'since ' +
                  b.label
                }
                style={{
                  fontSize: '10.5px',
                  fontWeight: 700,
                  marginLeft: 4,
                  display: 'inline-block',
                  minWidth: 22,
                  textAlign: 'left',
                  color: x > 0 ? 'var(--gm-good)' : x < 0 ? 'var(--gm-bad)' : 'var(--color-neutral-500)',
                }}
              >
                {x ? fmtChange(x, dec) : ''}
              </span>
            ) : (
              <div
                title={
                  what +
                  (x > 0 ? ' up ' : x < 0 ? ' down ' : ' unchanged ') +
                  (x ? Math.abs(x).toFixed(dec) + ' ' : '') +
                  'since ' +
                  b.label
                }
                style={{
                  fontSize: '10.5px',
                  fontWeight: 700,
                  lineHeight: 1,
                  marginTop: 1,
                  color: x > 0 ? 'var(--gm-good)' : x < 0 ? 'var(--gm-bad)' : 'var(--color-neutral-600)',
                }}
              >
                {fmtChange(x, dec)}
              </div>
            ));
          return (
            <>
              <td style={{ ...tdr, color: vm.ctx.tone(p.ovr), fontWeight: 600 }}>
                {p.ovr}
                {d && mark(d.ovr, 1, 'Overall')}
              </td>
              <td style={{ ...tdr, color: vm.ctx.tone(vm.ctx.potOf(p)) }}>
                {vm.ctx.potOf(p)}
                {d && b && mark(potChange(p, b.snap, vm.ctx.potOf(p), !!s.god), 0, s.god ? 'True potential' : 'Potential')}
              </td>
            </>
          );
        })()}
        {cur && dense && (
          <td style={tdr}>
            {fmtMoney(p.amt)} <span style={{ fontSize: '11px', color: 'var(--color-neutral-600)' }}>·</span>{' '}
            <ExpYear y={p.exp} cur={gm.Y} />
          </td>
        )}
        {cur && dense && (
          <td style={tdr} title="Years with the team, this season included">
            {yearsWithTeam(gm, p, tid)}
          </td>
        )}
        {cur &&
          dense &&
          (h => (
            <td style={td} title={h || 'On the team when the league began'}>
              <span
                style={{ display: 'inline-block', maxWidth: 120, overflow: 'hidden', textOverflow: 'ellipsis', verticalAlign: 'bottom' }}
              >
                {shortHow(h)}
              </span>
            </td>
          ))(howAcquired(gm, s, p, tid))}
        {cur && !dense && <td style={tdr}>{fmtMoney(p.amt)}</td>}
        {cur && !dense && (
          <td style={tdr}>
            <ExpYear y={p.exp} cur={gm.Y} />
          </td>
        )}
        {mine &&
          (() => {
            const man = P[id].rot != null,
              bump = () => gm.setState(st => ({ gv: (st.gv || 0) + 1 }));
            return (
              <td
                style={{ ...td, textAlign: 'center', whiteSpace: 'nowrap' }}
                onClick={e => e.stopPropagation()}
                title={
                  man
                    ? 'Your minutes target for him: he plays these'
                    : 'Automatic: the coach sets his minutes from his rating and how he is playing'
                }
              >
                <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center', opacity: man ? 1 : 0.45 }}>
                  <NumInput
                    stepper={!dense}
                    disabled={!man}
                    value={rotOf(id)}
                    min={0}
                    max={48}
                    step={1}
                    width={dense ? 44 : 56}
                    compact={dense}
                    onValue={v => {
                      P[id].rot = v;
                      if (v > 0) delete P[id].dev;
                      bump();
                    }}
                  />
                </span>
                <button
                  className="btn btn-secondary"
                  onClick={() => {
                    if (man) delete P[id].rot;
                    else {
                      P[id].rot = rotOf(id);
                      delete P[id].dev;
                    }
                    bump();
                  }}
                  title={man ? 'Go back to automatic minutes' : 'Set his minutes yourself'}
                  style={{
                    fontSize: dense ? '11px' : '11.5px',
                    padding: dense ? '1px 0' : '2px 0',
                    width: dense ? 34 : 62,
                    marginLeft: dense ? 4 : 6,
                    verticalAlign: 'middle',
                  }}
                >
                  {man ? 'Auto' : dense ? 'Set' : 'Manual'}
                </button>
              </td>
            );
          })()}
        <td style={tdr}>{ln.gp}</td>
        <td style={tdr}>{ln.min.toFixed(1)}</td>
        {statsMode === 'trad' ? (
          <>
            <td style={tdr}>{ln.pts.toFixed(1)}</td>
            <td style={tdr}>{ln.reb.toFixed(1)}</td>
            <td style={tdr}>{ln.ast.toFixed(1)}</td>
            <td style={tdr}>{ln.per.toFixed(1)}</td>
          </>
        ) : (
          ROSTER_ADV.map(([key, label, decimals = 1]) => {
            const value = key === 'atr' ? (totals?.tov ? totals.ast / totals.tov : NaN) : advanced[id]?.[key];
            return (
              <td key={key} style={tdr} title={label}>
                {Number.isFinite(value) ? value.toFixed(decimals) : '—'}
              </td>
            );
          })
        )}
        {md && (
          <td style={{ ...td, whiteSpace: 'nowrap' }} onClick={e => e.stopPropagation()}>
            <MoodChip label={md.hapLabel} color={md.hapColor} factors={md.factors} name={p.name} p={p} />
          </td>
        )}
        {dense && cur && !vm.spec?.on && (
          <td style={{ ...td, position: 'relative' }} onClick={e => e.stopPropagation()}>
            <button
              className="btn btn-ghost"
              aria-label={'Actions for ' + p.name}
              aria-haspopup="menu"
              aria-expanded={menuFor === id}
              title={
                'Player actions' +
                (playerTradeStatus(p, tid) === 'untouchable'
                  ? ' · Untouchable'
                  : playerTradeStatus(p, tid) === 'block'
                    ? ' · Trading block'
                    : '')
              }
              style={{ fontSize: '19px', padding: '0 9px', lineHeight: 1.2 }}
              onClick={e => {
                if (menuFor === id) return setMenu(null);
                const r = e.currentTarget.getBoundingClientRect();
                const count = 1 + (mine ? convOptions(p).length + 4 : 0);
                const up = window.innerHeight - r.bottom < 12 + count * 34;
                setMenu(
                  up
                    ? { id, right: window.innerWidth - r.right, bottom: window.innerHeight - r.top + 4 }
                    : { id, right: window.innerWidth - r.right, top: r.bottom + 4 },
                );
              }}
            >
              ⋯
            </button>
            {menuFor === id && (
              <>
                <div style={{ position: 'fixed', inset: 0, zIndex: 30 }} onClick={() => setMenuFor(null)} />
                <div
                  className="card"
                  role="menu"
                  aria-label={'Actions for ' + p.name}
                  style={{
                    position: 'fixed',
                    right: menu!.right,
                    top: menu!.top,
                    bottom: menu!.bottom,
                    zIndex: 31,
                    padding: 4,
                    gap: 0,
                    minWidth: 205,
                    maxHeight: '80vh',
                    overflowY: 'auto',
                    background: 'var(--color-surface)',
                    boxShadow: 'var(--shadow-lg)',
                  }}
                >
                  <button
                    className="btn btn-ghost"
                    role="menuitem"
                    style={{ justifyContent: 'flex-start' }}
                    onClick={() => {
                      setMenuFor(null);
                      gm.setState(
                        tid === s.me
                          ? { screen: 'trade', tMine: [id], tTheirs: [], tkMine: [], tkTheirs: [], tMsg: null }
                          : { screen: 'trade', tTid: tid, tTheirs: [id], tMine: [], tkMine: [], tkTheirs: [], tMsg: null },
                      );
                    }}
                  >
                    Trade
                  </button>
                  {mine && (
                    <>
                      <button
                        className="btn btn-ghost"
                        role="menuitem"
                        style={{ justifyContent: 'flex-start', color: 'var(--gm-bad)' }}
                        onClick={() => {
                          setMenuFor(null);
                          gm.setState({ dialog: { type: 'release', pid: id } });
                        }}
                      >
                        Cut
                      </button>
                      {convOptions(p).map(o => (
                        <button
                          key={o.to}
                          className="btn btn-ghost"
                          role="menuitem"
                          title={o.why}
                          style={{ justifyContent: 'flex-start' }}
                          onClick={() => {
                            setMenuFor(null);
                            convertContract(gm, id, o.to);
                          }}
                        >
                          {p.ctype === 'twoWay' && o.to === 'standard' ? 'Convert to standard' : o.label}
                        </button>
                      ))}
                      <hr style={{ border: 0, borderTop: '1px solid var(--color-divider)', margin: '4px 0' }} />
                      {(
                        [
                          ['untouchable', 'Untouchable'],
                          ['block', 'Trading block'],
                        ] as const
                      ).map(([mode, label]) => (
                        <button
                          key={mode}
                          className="btn btn-ghost"
                          role="menuitemcheckbox"
                          aria-checked={playerTradeStatus(p, tid) === mode}
                          title={
                            mode === 'untouchable'
                              ? 'Automatically reject offers for him and keep the rejected offer in your Mailbox'
                              : 'Let other teams know he is available for trade'
                          }
                          style={{ justifyContent: 'flex-start' }}
                          onClick={() => {
                            setMenuFor(null);
                            setPlayerTradeStatus(gm, id, playerTradeStatus(p, tid) === mode ? null : mode);
                          }}
                        >
                          <span aria-hidden="true">{playerTradeStatus(p, tid) === mode ? '☑' : '☐'}</span> {label}
                        </button>
                      ))}
                    </>
                  )}
                </div>
              </>
            )}
          </td>
        )}
      </tr>
    );
  };
  // The line between the starting five and the bench. Drop a player on it to make him the first man off the bench.
  const BenchBar = () => (
    <tr
      aria-hidden
      onDragOver={e => {
        if (!mine || drag == null || !order || !mainIds.includes(drag)) return;
        e.preventDefault();
        const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
        place(e.clientY < r.top + r.height / 2 ? 4 : 5);
      }}
      onDrop={e => {
        e.preventDefault();
        commit();
      }}
    >
      <td colSpan={columnCount} style={{ padding: 0, borderBottom: 'none' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: '5px 10px',
            borderTop: '3px solid var(--color-accent-700)',
            background: 'color-mix(in srgb, var(--color-accent-700) 9%, transparent)',
            fontSize: '10.5px',
            fontWeight: 700,
            letterSpacing: '.1em',
            textTransform: 'uppercase',
            color: 'var(--color-accent-700)',
          }}
        >
          <span>▲ Starters</span>
          <span style={{ flex: 1, height: 1, background: 'color-mix(in srgb, var(--color-accent-700) 35%, transparent)' }} />
          <span>Bench ▼</span>
        </div>
      </td>
    </tr>
  );
  const Head = () => (
    <thead>
      <tr>
        <th style={{ width: 6, padding: 0 }} />
        {mine && !dense && <th />}
        <th style={{ ...tdr, fontWeight: 600 }}>#</th>
        <th style={{ ...td, fontWeight: 600, textAlign: 'left' }}>
          Player
          {dense && SUBS.length > 1 && (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 2,
                marginLeft: 10,
                textTransform: 'none',
                letterSpacing: 0,
                fontWeight: 400,
                color: 'var(--color-neutral-700)',
              }}
              title={'Tag after each name: ' + SUBS[subAt][1] + '. Arrows switch it.'}
            >
              <button
                className="hv5"
                aria-label="Previous tag"
                onClick={() => cycleSub(-1)}
                style={{ all: 'unset', cursor: 'pointer', padding: '0 4px' }}
              >
                ‹
              </button>
              <button
                className="hv5"
                aria-label="Next tag"
                onClick={() => cycleSub(1)}
                style={{ all: 'unset', cursor: 'pointer', padding: '0 4px' }}
              >
                ›
              </button>
            </span>
          )}
        </th>
        <th style={{ ...td, textAlign: 'left' }}>Pos</th>
        <th style={tdr}>Age</th>
        <th style={tdr}>Ovr</th>
        <th style={tdr}>Pot</th>
        {cur && <th style={tdr}>Contract</th>}
        {cur && !dense && <th style={tdr}>Exp</th>}
        {cur && dense && (
          <th style={tdr} title="Years with the team, this season included">
            YWT
          </th>
        )}
        {cur && dense && <th style={{ ...td, textAlign: 'left' }}>Acquired</th>}
        {mine && (
          <th
            style={{ ...tdr, textAlign: 'center' }}
            title="Target minutes per game: automatic by rotation slot, or Manual to set them yourself"
          >
            {dense ? 'Min tgt' : 'Min target'}
          </th>
        )}
        <th style={tdr}>GP</th>
        <th style={tdr}>Min</th>
        {statsMode === 'trad' ? (
          <>
            <th style={tdr}>Pts</th>
            <th style={tdr}>Reb</th>
            <th style={tdr}>Ast</th>
            <th style={tdr}>PER</th>
          </>
        ) : (
          ROSTER_ADV.map(([key, label]) => (
            <th key={key} style={tdr}>
              {label}
            </th>
          ))
        )}
        {cur && isMine(tid) && <th style={{ ...td, textAlign: 'left' }}>Mood</th>}
        {dense && cur && !vm.spec?.on && <th style={{ ...td, textAlign: 'left' }}>Actions</th>}
      </tr>
    </thead>
  );
  const note = (s.teamNotes || {})[tid] || '';
  const [noteOpen, setNoteOpen] = useState(false);
  const pastIds = cur ? [] : ids.slice().sort((a, b) => line(P[b]).min * line(P[b]).gp - line(P[a]).min * line(P[a]).gp);
  const godActions = s.god && cur && (
    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', margin: dense ? 0 : '0 0 10px' }}>
      <button
        className="btn btn-secondary"
        style={{ fontSize: '12.5px', ...godBtn }}
        title="God Mode: every player on this roster at 90 happiness (Thrilled). Adjust or reset one in Edit player."
        onClick={() => {
          ids.forEach(id => (P[id].hapGod = 90));
          gm.setState(st => ({ gv: (st.gv || 0) + 1 }));
        }}
      >
        Make everyone happy
      </button>
      {ids.some(id => P[id].hapGod != null) && (
        <button
          className="btn btn-ghost"
          style={{ fontSize: '12.5px', ...godBtn }}
          onClick={() => {
            ids.forEach(id => delete P[id].hapGod);
            gm.setState(st => ({ gv: (st.gv || 0) + 1 }));
          }}
        >
          Happiness back to normal
        </button>
      )}
    </div>
  );
  const noteControl = (
    <div className={'roster-team-note' + (noteOpen ? ' is-open' : '')} style={{ marginBottom: dense ? 0 : 12 }}>
      {!noteOpen && (
        <button className="btn btn-ghost" style={{ fontSize: '12.5px' }} onClick={() => setNoteOpen(true)}>
          {note ? '✎ Team note: ' + (note.length > 80 ? note.slice(0, 80) + '…' : note) : '+ Add team note'}
        </button>
      )}
      {noteOpen && (
        <div>
          <textarea
            className="input"
            defaultValue={note}
            rows={3}
            style={{ width: '100%', maxWidth: 640, fontSize: '13px' }}
            placeholder="Notes about this team: targets, plans, who to watch…"
            onBlur={e => {
              const v = e.target.value;
              gm.setState(st => ({ teamNotes: { ...(st.teamNotes || {}), [tid]: v } }));
              setNoteOpen(false);
            }}
            autoFocus
          />
        </div>
      )}
    </div>
  );
  const controls = (
    <div data-simulation-read-region style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap', marginBottom: '14px' }}>
      {(s.pageStack || []).length > 0 && (
        <button className="btn btn-ghost" onClick={vm.goBack} style={{ fontSize: '13px', marginRight: 6 }}>
          ← Back
        </button>
      )}
      <button className="btn btn-secondary" onClick={() => step(-1)} style={{ padding: '3px 9px' }} aria-label="Previous team">
        ‹
      </button>
      <button className="btn btn-secondary" onClick={() => step(1)} style={{ padding: '3px 9px' }} aria-label="Next team">
        ›
      </button>
      <select
        className="input"
        value={tid}
        onChange={e => {
          setView({ tid: +e.target.value, season });
          setAdvice(null);
        }}
        style={{ width: 'auto', minWidth: 220 }}
      >
        {AT.map(x => (
          <option key={x.tid} value={x.tid}>
            {x.region} {x.name}
            {isMine(x.tid) ? ' (yours)' : ''}
          </option>
        ))}
      </select>
      <button
        className="btn btn-secondary"
        onClick={() => setView({ tid, season: Math.max(first, season - 1), picks: false })}
        style={{ padding: '3px 9px' }}
        aria-label="Previous season"
      >
        ‹
      </button>
      <button
        className="btn btn-secondary"
        onClick={() => setView({ tid, season: Math.min(gm.Y, season + 1), picks: false })}
        style={{ padding: '3px 9px' }}
        aria-label="Next season"
      >
        ›
      </button>
      <select
        className="input"
        value={season}
        onChange={e => setView({ tid, season: +e.target.value, picks: false })}
        style={{ width: 'auto' }}
      >
        {seasons.map(y => (
          <option key={y} value={y}>
            {y - 1}–{String(y).slice(2)}
          </option>
        ))}
      </select>
      <Seg<'regular' | 'playoffs' | 'picks'>
        value={view.picks ? 'picks' : playoffs ? 'playoffs' : 'regular'}
        options={[
          ['regular', 'Regular season'],
          ['playoffs', 'Playoffs'],
          ['picks', 'Draft picks'],
        ]}
        onChange={v => setView({ tid, season: v === 'picks' ? gm.Y : season, po: v === 'playoffs', picks: v === 'picks' })}
      />
      {tid !== s.me && (
        <Link onClick={() => setView({ tid: s.me, season: gm.Y })} style={{ marginLeft: 6, fontSize: '12.5px' }}>
          Back to my team
        </Link>
      )}
      {!!s.god && (
        <button
          type="button"
          className="btn btn-secondary"
          style={godBtn}
          data-roster-control={isMine(tid) ? 'relinquish' : 'take'}
          disabled={gm.busy}
          onClick={() => setRosterControl(gm, tid, !isMine(tid))}
        >
          {isMine(tid) ? 'Relinquish control' : 'Take Control'}
        </button>
      )}
    </div>
  );
  if (view.picks)
    return (
      <div className="roster-page" ref={tablesRef}>
        {controls}
        <TeamPicks vm={vm} tid={tid} />
      </div>
    );
  return (
    <div className={'roster-page' + (dense ? ' roster-page--dense' : '')} ref={tablesRef}>
      {controls}
      {dense && (
        <div className="roster-header-region">
          <div
            className={'roster-summary' + (mine ? ' is-managed' : '')}
            style={{
              padding: '8px 12px',
              marginBottom: 8,
              border: '1px solid var(--color-divider)',
              borderRadius: 'var(--radius-md)',
              background: 'color-mix(in srgb, var(--color-text) 3%, transparent)',
              fontSize: '13px',
            }}
          >
            <div className="roster-overview" style={{ display: 'flex', gap: 12, alignItems: 'flex-start', minWidth: 0 }}>
              <div style={{ cursor: 'pointer', flex: '0 0 auto' }} onClick={() => openTeamPage(tid)} title="Team overview">
                {logo(tid, 120)}
              </div>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontFamily: 'var(--font-heading)', fontSize: '17px', marginBottom: 3 }}>
                  {t.region} {t.name}{' '}
                  <Link onClick={() => openTeamPage(tid)} style={{ fontFamily: 'var(--font-body)', fontSize: '12px', marginLeft: 4 }}>
                    Overview
                  </Link>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'auto auto', gap: '1px 12px', justifyContent: 'start' }}>
                  <span style={muted}>Record</span>
                  <span>
                    <b style={{ color: cur && t.w >= t.l ? 'var(--gm-good)' : undefined }}>{rec}</b>
                    {cur && !playoffs ? ' · ' + rank + (['st', 'nd', 'rd'][rank - 1] || 'th') + ' ' + t.conf + (gb ? ', ' + gb : '') : ''}
                    {hist?.fin ? ' · ' + hist.fin : ''}
                  </span>
                  {cur && (
                    <>
                      <span style={muted}>Team rating</span>
                      <span>
                        <b>{tr}</b>{' '}
                        <span style={muted}>
                          ({trRank}
                          {['st', 'nd', 'rd'][trRank - 1] || 'th'} of {T.length})
                        </span>
                      </span>
                    </>
                  )}
                  <span style={muted}>{mov != null ? 'MOV · age' : 'Average age'}</span>
                  <span>
                    {mov != null && (
                      <>
                        <b style={{ color: mov >= 0 ? 'var(--gm-good)' : 'var(--gm-bad)' }}>
                          {mov >= 0 ? '+' : ''}
                          {mov.toFixed(1)}
                        </b>
                        {' · '}
                      </>
                    )}
                    {avgAge.toFixed(1)}
                  </span>
                  {cur && (
                    <>
                      <span style={muted}>Roster</span>
                      <span
                        title={
                          lim > seasonMax(s)
                            ? 'Up to ' + lim + ' until opening night, ' + seasonMax(s) + ' after'
                            : Math.max(0, lim - std.length) + ' open spot' + (lim - std.length === 1 ? '' : 's')
                        }
                        style={{ color: lim > seasonMax(s) && std.length > seasonMax(s) ? 'var(--color-accent-700)' : undefined }}
                      >
                        {std.length} of {lim > seasonMax(s) ? seasonMax(s) + ' (' + lim + ' till opening night)' : lim}
                        {ex10.length ? ' · Exhibit 10 ' + ex10.length : ''}
                      </span>
                      <span style={muted}>Two-way</span>
                      <span style={{ whiteSpace: 'nowrap' }}>
                        {tw.length}/{TWO_WAY_MAX}
                      </span>
                    </>
                  )}
                  {fin && (
                    <>
                      <span style={muted}>Payroll</span>
                      <span style={{ whiteSpace: 'nowrap' }}>{fmtMoney(fin.payroll)}</span>
                      <span style={muted}>Cap</span>
                      <span style={{ whiteSpace: 'nowrap' }}>{fmtMoney(N.CAP)}</span>
                      <span style={muted}>Profit</span>
                      <b style={{ color: fin.net >= 0 ? 'var(--gm-good)' : 'var(--gm-bad)', whiteSpace: 'nowrap' }}>{fmtMoney(fin.net)}</b>
                    </>
                  )}
                  <span style={muted}>Locker room</span>
                  <span>
                    <LockerRoomChip vm={vm} tid={tid} />
                  </span>
                </div>
                {cur && lim > seasonMax(s) && std.length > seasonMax(s) && (
                  <div style={{ fontSize: '12px', color: 'var(--color-accent-700)', marginTop: 3 }}>
                    Cut {std.length - seasonMax(s)} by opening night (or convert Exhibit 10s to two-way deals).
                  </div>
                )}
              </div>
            </div>
            <div className="roster-summary-middle">
              {mine && (
                <div className="roster-lineup" style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                    <b>Lineup</b>
                    <label style={{ display: 'flex', gap: 5, alignItems: 'center', cursor: 'pointer', fontSize: '12.5px' }}>
                      <input type="checkbox" checked={!!club?.keepSorted} onChange={e => setClub({ keepSorted: e.target.checked })} /> Keep
                      auto-sorted
                    </label>
                  </div>
                  <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                    <button
                      className="btn btn-secondary"
                      style={chip}
                      onClick={() => gm.setState(st => ({ rosters: { ...st.rosters, [tid]: gm.autoSorted(st.rosters[tid]) } }))}
                    >
                      Sort now
                    </button>
                    <button
                      className="btn btn-secondary"
                      style={chip}
                      title="Make every player's minutes yours to set, starting from the coach's current plan"
                      onClick={() => {
                        ids.forEach(id => {
                          if (P[id].rot == null) P[id].rot = rotOf(id);
                        });
                        gm.setState(st => ({ gv: (st.gv || 0) + 1 }));
                      }}
                    >
                      Set all minutes
                    </button>
                    <button
                      className="btn btn-secondary"
                      style={chip}
                      title="Give every player back to the coach"
                      onClick={() => {
                        ids.forEach(id => delete P[id].rot);
                        gm.setState(st => ({ gv: (st.gv || 0) + 1 }));
                      }}
                    >
                      Reset minutes
                    </button>
                    <button data-tour="advice" className="btn btn-primary" style={chip} onClick={() => setAdvice(lineupAdvice(gm, s, tid))}>
                      Ask staff
                    </button>
                  </div>
                  <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', alignItems: 'center' }}>
                    <span style={{ display: 'inline-flex' }}>
                      <button
                        className="btn btn-secondary"
                        style={{ ...chip, borderTopRightRadius: 0, borderBottomRightRadius: 0 }}
                        onClick={runAuto}
                        title="Set the order and minutes for you. The starting five always covers PG, SG, SF, PF and C."
                      >
                        Auto set
                      </button>
                      <select
                        className="input"
                        value={autoMode}
                        onChange={e => setAutoMode(e.target.value as AutoMode)}
                        style={{
                          fontSize: '12px',
                          width: 'auto',
                          padding: '2px 6px',
                          borderTopLeftRadius: 0,
                          borderBottomLeftRadius: 0,
                          marginLeft: -1,
                        }}
                      >
                        {AUTO_MODES.map(([k, l]) => (
                          <option key={k} value={k}>
                            {l}
                          </option>
                        ))}
                      </select>
                    </span>
                    <button
                      className="btn btn-secondary"
                      style={chip}
                      onClick={() => setNaming('')}
                      title="Save this order and everyone's minutes targets under a name, to load again later"
                    >
                      Save lineup
                    </button>
                    {lineups.map(L => (
                      <span key={L.id} style={{ display: 'inline-flex', alignItems: 'center' }}>
                        <button
                          className="btn btn-ghost"
                          style={{ ...chip, padding: '2px 6px' }}
                          title={
                            'Load ' +
                            L.name +
                            ' (saved ' +
                            L.date +
                            '): ' +
                            L.order
                              .filter(
                                id => P[id] && (s.rosters[tid] || []).includes(id) && P[id].ctype !== 'twoWay' && P[id].ctype !== 'ex10',
                              )
                              .slice(0, 5)
                              .map(id => P[id].name.split(' ').slice(-1)[0])
                              .join(', ')
                          }
                          onClick={() => loadLineup(L)}
                        >
                          ↺ {L.name}
                        </button>
                        <button
                          className="btn btn-ghost hv4"
                          style={{ fontSize: '11px', padding: '0 4px', color: 'var(--gm-bad)' }}
                          title={'Delete ' + L.name}
                          onClick={() => delLineup(L.id)}
                        >
                          ✕
                        </button>
                      </span>
                    ))}
                  </div>
                  {autoMsg && <div style={{ fontSize: '12px', color: 'var(--color-accent-700)' }}>{autoMsg}</div>}
                </div>
              )}
              <RosterTeamDetails vm={vm} tid={tid} season={season} playoffs={playoffs} data={seasonStats} />
            </div>
            {mine && (
              <div className="roster-injury-settings" style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
                <HowWePlay vm={vm} tid={tid} />
                <div
                  style={{ fontWeight: 600 }}
                  title="How long an injury has to be before a player sits. Players who play through an injury perform worse."
                >
                  Play through injuries
                </div>
                {(['reg', 'po'] as const).map(k => (
                  <label key={k} style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                    <span style={{ ...muted, width: 64 }}>{k === 'reg' ? 'Season' : 'Playoffs'}</span>
                    <select
                      className="input"
                      value={pti[k]}
                      onChange={e => setClub({ ptInj: { ...pti, [k]: +e.target.value } })}
                      style={{ fontSize: '12px', width: 'auto', padding: '2px 6px' }}
                    >
                      {PTI.map(([d, l]) => (
                        <option key={d} value={d}>
                          {l}
                        </option>
                      ))}
                    </select>
                    <span style={{ ...muted, fontSize: '11.5px' }}>{perfOf(pti[k])}</span>
                  </label>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
      {!dense && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'auto minmax(0,1fr) minmax(0,1fr)',
            gap: '22px',
            alignItems: 'start',
            marginBottom: '14px',
          }}
        >
          <div style={{ cursor: 'pointer' }} onClick={() => openTeamPage(tid)} title="Team overview">
            {logo(tid, 130)}
          </div>
          <div style={{ fontSize: '13px', lineHeight: 1.6 }}>
            <div style={{ fontFamily: 'var(--font-heading)', fontSize: '20px' }}>
              {t.region} {t.name}{' '}
              <Link onClick={() => openTeamPage(tid)} style={{ fontFamily: 'var(--font-body)', fontSize: '12.5px', marginLeft: 6 }}>
                Team overview
              </Link>
            </div>
            <div>
              Record: <b style={{ color: cur && t.w >= t.l ? 'var(--gm-good)' : undefined }}>{rec}</b>
              {hist?.fin ? ' · ' + hist.fin : ''}
            </div>
            <RosterTeamDetails vm={vm} tid={tid} season={season} playoffs={playoffs} data={seasonStats} />
            {cur && !playoffs && (
              <div>
                {rank}
                {['st', 'nd', 'rd'][rank - 1] || 'th'} in the {t.conf}
                {gb ? ', ' + gb : ''}
              </div>
            )}
            {cur && (
              <div>
                Team rating: <b>{tr}</b>/100{' '}
                <span style={muted}>
                  ({trRank}
                  {['st', 'nd', 'rd'][trRank - 1] || 'th'} of {T.length})
                </span>
              </div>
            )}
            <div>
              {mov != null && (
                <>
                  MOV:{' '}
                  <b style={{ color: mov >= 0 ? 'var(--gm-good)' : 'var(--gm-bad)' }}>
                    {mov >= 0 ? '+' : ''}
                    {mov.toFixed(1)}
                  </b>{' '}
                  ·{' '}
                </>
              )}
              Average age {avgAge.toFixed(1)}
            </div>
            <div>
              Locker room: <LockerRoomChip vm={vm} tid={tid} />
            </div>
            {cur &&
              (lim > seasonMax(s) ? (
                // Offseason: up to 21 now (Exhibit 10 camp deals included), but only 15 on opening night.
                <div style={{ marginTop: 6 }}>
                  <b style={{ color: std.length > seasonMax(s) ? 'var(--color-accent-700)' : undefined }}>
                    {std.length}/{seasonMax(s)}
                  </b>{' '}
                  standard contracts · you can carry up to {lim} until opening night · two-way {tw.length}/{TWO_WAY_MAX}
                  {ex10.length ? ' · Exhibit 10 ' + ex10.length : ''}
                  <div
                    style={{ fontSize: '12px', color: std.length > seasonMax(s) ? 'var(--color-accent-700)' : 'var(--color-neutral-700)' }}
                  >
                    {std.length > seasonMax(s)
                      ? 'You’ll need to cut ' +
                        (std.length - seasonMax(s)) +
                        ' player' +
                        (std.length - seasonMax(s) === 1 ? '' : 's') +
                        ' when the regular season starts (or convert Exhibit 10s to two-way deals).'
                      : std.length === 15
                        ? 'Full for opening night.'
                        : 15 -
                          std.length +
                          ' open spot' +
                          (15 - std.length === 1 ? '' : 's') +
                          ' for opening night; ' +
                          (lim - std.length) +
                          ' more you can add before then.'}
                  </div>
                </div>
              ) : (
                <div style={{ marginTop: 6 }}>
                  {Math.max(0, lim - std.length)} open roster spot{lim - std.length === 1 ? '' : 's'} ({std.length}/{lim}) · two-way{' '}
                  {tw.length}/{TWO_WAY_MAX}
                  {ex10.length ? ' · Exhibit 10 ' + ex10.length : ''}
                </div>
              ))}
            {fin && (
              <div>
                Payroll {fmtMoney(fin.payroll)} · Salary cap {fmtMoney(N.CAP)} · Profit{' '}
                <b style={{ color: fin.net >= 0 ? 'var(--gm-good)' : 'var(--gm-bad)' }}>{fmtMoney(fin.net)}</b>
              </div>
            )}
          </div>
          {mine && (
            <div style={{ fontSize: '13px' }}>
              <div
                style={{ fontWeight: 600, marginBottom: 4 }}
                title="How long an injury has to be before a player sits. Players who play through an injury perform worse."
              >
                Play through injuries
              </div>
              {(['reg', 'po'] as const).map(k => (
                <div
                  key={k}
                  style={{ display: 'grid', gridTemplateColumns: '96px minmax(0,1fr)', gap: 8, alignItems: 'center', marginBottom: 4 }}
                >
                  <span style={muted}>{k === 'reg' ? 'Regular season' : 'Playoffs'}</span>
                  <span>
                    <select
                      className="input"
                      value={pti[k]}
                      onChange={e => setClub({ ptInj: { ...pti, [k]: +e.target.value } })}
                      style={{ fontSize: '12.5px', width: 'auto' }}
                    >
                      {PTI.map(([d, l]) => (
                        <option key={d} value={d}>
                          {l}
                        </option>
                      ))}
                    </select>
                    <span style={{ ...muted, fontSize: '11.5px' }}>{perfOf(pti[k])}</span>
                  </span>
                </div>
              ))}
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
                <button
                  className="btn btn-secondary"
                  style={{ fontSize: '12.5px' }}
                  onClick={() => gm.setState(st => ({ rosters: { ...st.rosters, [tid]: gm.autoSorted(st.rosters[tid]) } }))}
                >
                  Auto sort roster
                </button>
                <button
                  className="btn btn-secondary"
                  style={{ fontSize: '12.5px' }}
                  onClick={() => {
                    ids.forEach(id => {
                      if (P[id].rot == null) P[id].rot = rotOf(id);
                    });
                    gm.setState(st => ({ gv: (st.gv || 0) + 1 }));
                  }}
                  title="Make every player's minutes yours to set, starting from the coach's current plan"
                >
                  Set all minutes
                </button>
                <button
                  className="btn btn-secondary"
                  style={{ fontSize: '12.5px' }}
                  onClick={() => {
                    ids.forEach(id => delete P[id].rot);
                    gm.setState(st => ({ gv: (st.gv || 0) + 1 }));
                  }}
                  title="Give every player back to the coach"
                >
                  Reset playing time
                </button>
                <button
                  data-tour="advice"
                  className="btn btn-primary"
                  style={{ fontSize: '12.5px' }}
                  onClick={() => setAdvice(lineupAdvice(gm, s, tid))}
                >
                  Ask your staff
                </button>
              </div>
              <label style={{ display: 'flex', gap: 6, alignItems: 'center', marginTop: 6, fontSize: '12.5px', cursor: 'pointer' }}>
                <input type="checkbox" checked={!!club?.keepSorted} onChange={e => setClub({ keepSorted: e.target.checked })} /> Keep auto
                sorted (re-sorts before every game)
              </label>
              {mine && (
                <div style={{ marginTop: 10 }}>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                    <button
                      className="btn btn-primary"
                      style={{ fontSize: '12.5px' }}
                      onClick={() => setNaming('')}
                      title="Save this order and everyone's minutes targets under a name, to load again later"
                    >
                      Save lineup
                    </button>
                    <span style={{ display: 'inline-flex', gap: 0 }}>
                      <button
                        className="btn btn-secondary"
                        style={{ fontSize: '12.5px', borderTopRightRadius: 0, borderBottomRightRadius: 0 }}
                        onClick={runAuto}
                        title="Set the order and minutes for you. The starting five always covers PG, SG, SF, PF and C."
                      >
                        Auto set lineup
                      </button>
                      <select
                        className="input"
                        value={autoMode}
                        onChange={e => setAutoMode(e.target.value as AutoMode)}
                        style={{ fontSize: '12.5px', width: 'auto', borderTopLeftRadius: 0, borderBottomLeftRadius: 0, marginLeft: -1 }}
                      >
                        {AUTO_MODES.map(([k, l]) => (
                          <option key={k} value={k}>
                            {l}
                          </option>
                        ))}
                      </select>
                    </span>
                    {!lineups.length && <span style={{ ...muted, fontSize: '11.5px' }}>Saves the order and the minutes targets.</span>}
                  </div>
                  {autoMsg && <div style={{ fontSize: '12px', marginTop: 6, color: 'var(--color-accent-700)' }}>{autoMsg}</div>}
                  {lineups.length > 0 && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 6 }}>
                      {lineups.map(L => {
                        const five = L.order
                          .filter(id => P[id] && (s.rosters[tid] || []).includes(id) && P[id].ctype !== 'twoWay' && P[id].ctype !== 'ex10')
                          .slice(0, 5);
                        return (
                          <div key={L.id} style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: '12.5px', flexWrap: 'wrap' }}>
                            <b style={{ minWidth: 90 }}>{L.name}</b>
                            <span
                              style={{ ...muted, fontSize: '11.5px', flex: 1, minWidth: 160 }}
                              title={'Saved ' + L.date + ' · ' + Object.keys(L.rot).length + ' manual minutes targets'}
                            >
                              {five.map(id => P[id].name.split(' ').slice(-1)[0]).join(', ')}
                              {Object.keys(L.rot).length ? ' · ' + Object.keys(L.rot).length + ' set minutes' : ''}
                            </span>
                            <button
                              className="btn btn-secondary"
                              style={{ fontSize: '12px', padding: '2px 10px' }}
                              onClick={() => loadLineup(L)}
                            >
                              Load
                            </button>
                            <button
                              className="btn btn-ghost hv4"
                              style={{ fontSize: '12px', padding: '2px 6px', color: 'var(--gm-bad)' }}
                              title="Delete this lineup"
                              onClick={() => delLineup(L.id)}
                            >
                              ✕
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
              <HowWePlay vm={vm} tid={tid} />
            </div>
          )}
        </div>
      )}
      {!dense && godActions}
      {cur && <CapBar gm={gm} s={s} tid={tid} style={dense ? { marginBottom: 4 } : undefined} />}
      {!dense && noteControl}
      {naming != null && (
        <div
          onClick={() => setNaming(null)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 40,
            display: 'grid',
            placeItems: 'center',
            background: 'color-mix(in srgb, var(--color-neutral-900) 50%, transparent)',
          }}
        >
          <div
            className="card"
            onClick={e => e.stopPropagation()}
            style={{
              width: 'min(420px, 92vw)',
              padding: '18px 20px',
              gap: 10,
              background: 'var(--color-surface)',
              boxShadow: 'var(--shadow-lg)',
            }}
          >
            <div style={{ fontFamily: 'var(--font-heading)', fontSize: '19px' }}>Save lineup</div>
            <div style={{ ...muted, fontSize: '12.5px' }}>
              Starting:{' '}
              {mainIds
                .slice(0, 5)
                .map(id => P[id].name)
                .join(', ')}
              {ids.some(id => P[id].rot != null)
                ? ' · ' + ids.filter(id => P[id].rot != null).length + ' players with set minutes'
                : ' · automatic minutes'}
            </div>
            <input
              className="input"
              autoFocus
              value={naming}
              placeholder={autoName()}
              onChange={e => setNaming(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter') saveLineup(naming);
                if (e.key === 'Escape') setNaming(null);
              }}
            />
            <div style={{ ...muted, fontSize: '11.5px' }}>Leave it blank and it's called “{autoName()}”.</div>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button className="btn btn-ghost" onClick={() => setNaming(null)}>
                Cancel
              </button>
              <button className="btn btn-primary" onClick={() => saveLineup(naming)}>
                Create
              </button>
            </div>
          </div>
        </div>
      )}
      {advice && (
        <AdvicePanel
          vm={vm}
          advice={advice}
          onApply={() => {
            applyAdvice(gm, tid, advice);
            setAdvice(null);
          }}
          onClose={() => setAdvice(null)}
        />
      )}
      <div className={dense ? 'roster-tools' : 'roster-tools-classic'}>
        {(() => {
          const all = cur ? ids : pastIds,
            nShow = all.filter(vis).length,
            sel = { fontSize: '12.5px', padding: '3px 6px', width: 'auto', flex: '0 0 auto' };
          return (
            <div
              data-simulation-read-region
              className="roster-filters"
              style={{
                display: 'flex',
                gap: dense ? 8 : 10,
                alignItems: 'center',
                flexWrap: 'wrap',
                margin: dense ? 0 : '0 0 8px',
                fontSize: '12.5px',
              }}
            >
              <span style={{ fontWeight: 600 }}>Filter</span>
              <select className="input" value={fPos} onChange={e => setFPos(e.target.value)} style={sel} title="Position">
                <option value="">All positions</option>
                <option value="grp:G">Guards</option>
                <option value="grp:W">Wings</option>
                <option value="grp:B">Bigs</option>
                {['PG', 'SG', 'G', 'GF', 'SF', 'F', 'PF', 'FC', 'C'].map(x => (
                  <option key={x} value={x}>
                    {x}
                  </option>
                ))}
              </select>
              <label style={{ display: 'flex', gap: 5, alignItems: 'center' }}>
                Overall ≥ <NumInput value={fOvr} min={0} max={99} onValue={setFOvr} width={52} />
              </label>
              <label style={{ display: 'flex', gap: 5, alignItems: 'center' }}>
                Potential ≥ <NumInput value={fPot} min={0} max={99} onValue={setFPot} width={52} />
              </label>
              {filtering && (
                <>
                  <span style={muted}>
                    Showing {nShow} of {all.length}
                  </span>
                  <button
                    className="btn btn-ghost"
                    style={{ fontSize: '12px', padding: '2px 8px' }}
                    onClick={() => {
                      setFPos('');
                      setFOvr(0);
                      setFPot(0);
                    }}
                  >
                    Clear
                  </button>
                </>
              )}
            </div>
          );
        })()}
        <div
          className="roster-stat-controls"
          style={{ display: 'flex', gap: dense ? 8 : 12, alignItems: 'center', flexWrap: 'wrap', marginBottom: dense ? 0 : 10 }}
        >
          <Seg<'trad' | 'adv'>
            browse
            value={statsMode}
            options={[
              ['trad', 'Traditional'],
              ['adv', 'Advanced'],
            ]}
            onChange={mode => {
              setStatsMode(mode);
              try {
                localStorage.setItem('rosterStatsMode', mode);
              } catch {
                /* private mode */
              }
            }}
          />
          {statsMode === 'adv' && (
            <span style={{ ...muted, fontSize: '12px' }}>
              {playoffs ? 'Playoff' : 'Full-season'} advanced stats · includes all teams played for that season.
            </span>
          )}
          {dense && godActions}
        </div>
        {dense && noteControl}
      </div>
      {cur ? (
        <>
          <p style={{ ...muted, fontSize: '12px', margin: '0 0 6px' }}>
            {mine && dense
              ? 'Drag a row up or down to change the rotation · green: starters · Min tgt greyed: the coach’s call (Set to choose them yourself) · targets add up to ' +
                Math.round(ids.reduce((a: number, id: number) => a + (P[id].inj && !P[id].inj.dtd ? 0 : rotOf(id)), 0)) +
                ' of 240 · Ovr change since ' +
                ((ids.length && baseline(gm, P[ids[0]])?.label) || 'the season began')
              : mine
                ? 'Drag rows or use the arrows to set the rotation; the green block and the Starters / Bench bar mark the starting five. Min target is the coach’s call (greyed out): he plays the players who are playing well, whatever their place in the order. Press Manual (or Set all minutes) to set minutes yourself; he then plays your target. Auto hands it back. Targets add up to ' +
                  Math.round(ids.reduce((a: number, id: number) => a + (P[id].inj && !P[id].inj.dtd ? 0 : rotOf(id)), 0)) +
                  ' of 240 minutes.'
                : 'Green marks the starting five.'}
          </p>
          <div style={{ fontWeight: 600, fontSize: '13px', margin: '4px 0' }}>
            Standard contracts · {std.length - ex10.length} of {seasonMax(s)}
            {s.phase !== 'regular' && s.phase !== 'playoffs' && s.phase !== 'playin'
              ? ' (' + rosterMax(s) + ' allowed in the offseason, ' + seasonMax(s) + ' by opening night)'
              : ''}
          </div>
          {tid === s.me && s.convMsg && <div style={{ color: 'var(--gm-bad)', fontSize: '12.5px', margin: '0 0 6px' }}>{s.convMsg}</div>}
          <div data-tour="roster-table" style={{ overflowX: 'auto' }}>
            <table
              data-align-columns
              className={dense ? 'table dense roster-players' : 'table roster-players'}
              style={{ fontSize: dense ? '12.5px' : '13px' }}
            >
              {Head()}
              <tbody>
                {shown(mainIds).map((id, i) => (
                  <Fragment key={id}>
                    {vis(id) && Row({ id, i, list: mainIds })}
                    {i === 4 && cur && !filtering && mainIds.length > 5 && BenchBar()}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
          <div style={{ fontWeight: 600, fontSize: '13px', margin: '16px 0 4px' }}>
            Two-way contracts · {tw.length} of {TWO_WAY_MAX}{' '}
            <span style={{ ...muted, fontWeight: 400, fontSize: '12px' }}>
              Off the {seasonMax(s)}-man roster and the cap; up to 50 NBA games; not playoff-eligible.
              {mine ? ' Press Convert to standard to give one a standard contract.' : ''}
            </span>
          </div>
          {tw.length ? (
            <div style={{ overflowX: 'auto' }}>
              <table
                data-align-columns
                className={dense ? 'table dense roster-players' : 'table roster-players'}
                style={{ fontSize: dense ? '12.5px' : '13px' }}
              >
                {Head()}
                <tbody>{shown(tw).map((id, i) => vis(id) && Row({ id, i, list: tw }))}</tbody>
              </table>
            </div>
          ) : (
            <p style={{ ...muted, fontSize: '12.5px', margin: 0 }}>
              No two-way players. Sign players with under 4 years of service from Free agency.
            </p>
          )}
          {ex10.length > 0 && (
            <>
              <div style={{ fontWeight: 600, fontSize: '13px', margin: '16px 0 4px' }}>
                Exhibit 10 (training camp) · {ex10.length}{' '}
                <span style={{ ...muted, fontWeight: 400, fontSize: '12px' }}>
                  Press To two-way or Make standard, or waive him by opening night.
                </span>
              </div>
              <div style={{ overflowX: 'auto' }}>
                <table
                  data-align-columns
                  className={dense ? 'table dense roster-players' : 'table roster-players'}
                  style={{ fontSize: dense ? '12.5px' : '13px' }}
                >
                  {Head()}
                  <tbody>{shown(ex10).map((id, i) => vis(id) && Row({ id, i, list: ex10 }))}</tbody>
                </table>
              </div>
            </>
          )}
        </>
      ) : (
        <>
          <div style={{ fontWeight: 600, fontSize: '13px', margin: '4px 0' }}>
            {season - 1}–{String(season).slice(2)} roster: everyone who played for {t.abbr} that season
          </div>
          {pastIds.length ? (
            <div style={{ overflowX: 'auto' }}>
              <table data-align-columns className="table roster-players" style={{ fontSize: '13px' }}>
                {Head()}
                <tbody>{pastIds.map((id, i) => vis(id) && Row({ id, i, list: pastIds }))}</tbody>
              </table>
            </div>
          ) : (
            <p style={muted}>No games recorded for this team that season.</p>
          )}
        </>
      )}
      <RosterReports vm={vm} tid={tid} season={season} ids={ids} />
    </div>
  );
}

function AdvicePanel({ vm, advice, onApply, onClose }: { vm: VM; advice: Advice; onApply: () => void; onClose: () => void }) {
  const { gm, open } = vm.ctx,
    P = gm.db.P;
  const icon = {
    start: '▲ Start',
    bench: '▼ Bench',
    more: '+ Minutes',
    less: '− Minutes',
    rest: '◐ Rest',
    dev: '★ Develop',
    hurt: '✚ Injury',
  } as any;
  const color = {
    start: 'var(--gm-good)',
    more: 'var(--gm-good)',
    dev: 'var(--color-accent-700)',
    bench: 'var(--color-accent-800)',
    less: 'var(--color-accent-800)',
    rest: 'var(--color-accent-800)',
    hurt: 'var(--gm-bad)',
  } as any;
  return (
    <div style={{ border: '1px solid var(--color-accent)', borderRadius: 'var(--radius-md)', padding: '10px 14px', marginBottom: 16 }}>
      <div style={{ display: 'flex', gap: 10, alignItems: 'baseline', flexWrap: 'wrap' }}>
        <div style={{ fontFamily: 'var(--font-heading)', fontSize: '17px', flex: 1 }}>From your staff</div>
        <span style={{ ...muted, fontSize: '12px' }}>
          {advice.staff.map((x, i) => (
            <span key={i}>
              {i > 0 && ' · '}
              <AdviserName gm={gm} a={x} /> ({x.role})
            </span>
          ))}
        </span>
      </div>
      <p style={{ margin: '4px 0 8px', fontSize: '13px' }}>
        {advice.summary} Suggested starters:{' '}
        {advice.order
          .slice(0, 5)
          .map(id => P[id].name)
          .join(', ')}
        .
      </p>
      {advice.lines.map((l, i) => (
        <div
          key={i}
          style={{
            display: 'grid',
            gridTemplateColumns: '92px minmax(0,1fr)',
            gap: 8,
            padding: '3px 0',
            borderTop: '1px solid var(--color-divider)',
            fontSize: '12.5px',
          }}
        >
          <span style={{ color: color[l.kind], fontWeight: 600 }}>{icon[l.kind]}</span>
          <span>
            <Link pid={l.pid} onClick={() => open(l.pid)}>
              {P[l.pid].name}
            </Link>
            : {l.text}{' '}
            <span style={muted}>
              — <AdviserName gm={gm} a={advice.staff.find(x => x.name === l.by) || { name: l.by }} />
            </span>
          </span>
        </div>
      ))}
      <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
        <button className="btn btn-primary" style={{ fontSize: '12.5px' }} onClick={onApply}>
          Apply their lineup and minutes
        </button>
        <button className="btn btn-secondary" style={{ fontSize: '12.5px' }} onClick={onClose}>
          Dismiss
        </button>
      </div>
    </div>
  );
}
