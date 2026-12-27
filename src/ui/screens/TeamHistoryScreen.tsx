// Team history: a franchise since the league began. Its overall record, every season, retired
// numbers, championship banners, and every player who has played for it (his regular-season
// career with the team), colored by where he is now. You retire a former player's number from
// his row (teams you run; any team in God Mode). All sections remain visible; player paging is optional and defaults to All.
import { cloneElement, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import type { VM } from '../vm';
import { byLast, useSort } from '../sortable';
import { alphaTeams, GOD_PINK, godBtn, HL, hlRow, inkOn, kickerStyle, Link, muted, onHL, Ring, Swatch, usePaged } from '../kit';
import { ChampBanner } from '../ChampBanner';
import { JERSEY_RE, numsWith, retireJersey, unretireJersey } from '../../engine/jerseys';
import { titleYears } from '../../engine/hof';
import './TeamHistoryScreen.css';

const btnS: CSSProperties = { fontSize: '11.5px', padding: '1px 8px', whiteSpace: 'nowrap' };
// Buttons on a highlighted (light) row: dark text in either theme; God Mode's pink, darkened to read.
const lbl = (y: number) => y - 1 + '–' + String(y).slice(2);
const numKey = (n: string) => (n === '00' ? -1 : +n);
const fold = (x: string) => x.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const f1 = (v: number) => v.toFixed(1);
const pct = (w: number, l: number) => (w + l ? (w / (w + l)).toFixed(3).replace(/^0/, '') : '—');
// How a season ended (league history's wording), as the Seasons list says it.
const FIN: [RegExp, string][] = [
  [/title/i, 'league champs'],
  [/lost in the finals/i, 'made finals'],
  [/conference finals/i, 'made conference finals'],
  [/semifinals/i, 'made conference semifinals'],
  [/first round/i, 'made playoffs'],
  [/play-in/i, 'lost in the play-in'],
  [/missed/i, 'missed playoffs'],
];
const finText = (fin: string) => FIN.find(([re]) => re.test(fin))?.[1] ?? fin.toLowerCase();
const madePO = (fin: string) => /title|finals|semifinals|first round/i.test(fin),
  madeFinals = (fin: string) => /title|lost in the finals/i.test(fin);
// Where a player is now: on the team, still playing elsewhere (another team, unsigned, overseas,
// the CCP), retired, or retired into the Hall of Fame.
// Row colors by where he is now. "On the team now" is your team's own color on the history of the team
// you're running, lavender on any other team's.
const rowBgs = (now: string): Record<string, string> => ({ now, away: HL.active, hof: HL.hof });

function HistorySection({ title, note, children }: { title: string; note?: ReactNode; children: ReactNode }) {
  return (
    <section className="team-history-section" aria-label={title}>
      <header className="team-history-section-heading">
        <h3>{title}</h3>
        {note != null && <span>{note}</span>}
      </header>
      {children}
    </section>
  );
}

export function TeamHistoryScreen({ vm }: { vm: VM }) {
  const { gm, s, T, logo, open, isMine, meColor } = vm.ctx,
    P = gm.db.P;
  const [view, setView] = useState<number>(s.me);
  const [ask, setAsk] = useState<{ pid: number; num: string } | null>(null);
  const [q, setQ] = useState(''),
    [size, setSize] = useState(0);
  const tid = T[view] ? view : s.me,
    t = T[tid],
    AT = alphaTeams(T);
  const pick = (x: number) => {
    setView(x);
    setAsk(null);
    setQ('');
    setSize(0);
  };
  const step = (d: number) => {
    const i = AT.findIndex(x => x.tid === tid);
    pick(AT[(i + d + AT.length) % AT.length].tid);
  };
  const canEdit = isMine(tid) || !!s.god,
    godOnly = !isMine(tid) && !!s.god,
    retired: any[] = t.retired || [];
  const ROW_BG = rowBgs(tid === s.me ? meColor : HL.mine),
    LEGEND: [string | null, string][] = [
      [ROW_BG.now, 'On the team now'],
      [HL.active, 'Still playing, for another team or unsigned'],
      [HL.hof, 'Hall of Fame'],
      [null, 'Retired'],
    ];
  const litBtn = (st: string) => onHL(ROW_BG[st]),
    godLit = (st: string): CSSProperties => ({
      ...litBtn(st),
      color: inkOn(ROW_BG[st]) === HL.ink ? '#a3105f' : '#ffd1ea',
      borderColor: GOD_PINK,
    });

  // Every season the team has played, newest first: finished ones from league history (saves
  // from before every team's line was kept have only the user's, then tid 0), then this one if
  // it's under way.
  const seasons = useMemo(() => {
    const out: { year: number; w: number; l: number; fin: string; done: boolean; champ: boolean }[] = [];
    (s.history || []).forEach((h: any) => {
      const x = h.teams?.[tid] || (!h.teams && tid === 0 && h.rec ? { rec: h.rec, fin: h.fin } : null);
      if (!x) return;
      const [w, l] = x.w != null ? [x.w, x.l] : String(x.rec).split(/[–-]/).map(Number);
      out.push({ year: h.year, w: w || 0, l: l || 0, fin: x.fin || '', done: true, champ: h.champ === tid });
    });
    if (!out.some(x => x.year === gm.Y) && t.w + t.l > 0) out.push({ year: gm.Y, w: t.w, l: t.l, fin: '', done: false, champ: false });
    return out.sort((a, b) => b.year - a.year);
  }, [tid, s.history, t.w, t.l]);
  const done = seasons.filter(x => x.done),
    W = seasons.reduce((a, x) => a + x.w, 0),
    L = seasons.reduce((a, x) => a + x.l, 0);
  const byPct = done.slice().sort((a, b) => b.w / Math.max(1, b.w + b.l) - a.w / Math.max(1, a.w + a.l) || b.w - a.w),
    best = byPct[0],
    worst = byPct[byPct.length - 1];
  const champYears = done
    .filter(x => x.champ)
    .map(x => x.year)
    .sort((a, b) => a - b);
  // A season's roster: the Roster screen opens on this team and year.
  const openRoster = (y: number) =>
    gm.setState((st: any) => ({
      screen: 'roster',
      rosterView: { tid, season: y },
      modal: false,
      teamModal: null,
      pageStack: [],
      navTick: (st.navTick || 0) + 1,
    }));
  const tile = (k: string, v: ReactNode, sub?: ReactNode) => (
    <div key={k} style={{ borderTop: '1px solid var(--color-divider)', paddingTop: 6 }}>
      <div style={kickerStyle}>{k}</div>
      <div style={{ fontFamily: 'var(--font-heading)', fontSize: '22px', lineHeight: 1.15 }}>{v}</div>
      {sub != null && <div style={{ ...muted, fontSize: '11.5px' }}>{sub}</div>}
    </div>
  );

  // Everyone who has played for the team: his regular-season line with it, the titles he won
  // there (titleYears), his last season there and where he is now.
  const rows = useMemo(() => {
    const hof = new Set((s.hof || []).map((h: any) => h.pid)),
      here = new Set<number>(s.rosters[tid] || []);
    const out: any[] = [];
    (Object.values(P) as any[]).forEach(p => {
      const lines = (p.stats || []).filter((r: any) => r.tid === tid);
      if (!lines.length || p.gone) return;
      const c = { gp: 0, min: 0, pts: 0, trb: 0, ast: 0, perMin: 0, ewa: 0 };
      lines.forEach((r: any) => {
        if (r.po) return;
        const per = gm.perOf(r, r.season);
        c.gp += r.gp;
        c.min += r.min;
        c.pts += r.pts;
        c.trb += (r.orb || 0) + (r.drb || 0);
        c.ast += r.ast;
        c.perMin += per * r.min;
        c.ewa += ((per - 11) * r.min) / 67 / 30; // EWA as advanced.ts counts it
      });
      const g = c.gp || 1,
        nums = numsWith(p, tid);
      out.push({
        p,
        id: p.id,
        nums,
        num: nums[0] ?? '',
        pos: p.pos,
        gp: c.gp,
        min: c.min / g,
        pts: c.pts / g,
        trb: c.trb / g,
        ast: c.ast / g,
        per: c.min ? c.perMin / c.min : 0,
        ewa: c.ewa,
        titles: titleYears(s, p, tid).length,
        last: Math.max(...lines.map((r: any) => r.season)),
        st: p.retired ? (hof.has(p.id) ? 'hof' : 'ret') : here.has(p.id) ? 'now' : 'away',
      });
    });
    return out;
  }, [tid, gm.version]); // gm.version moves with every change to the league

  const shown = useMemo(() => {
    const f = fold(q.trim());
    return f ? rows.filter(r => fold(r.p.name).includes(f) || (!!r.p.native && fold(r.p.native).includes(f))) : rows;
  }, [rows, q]);
  const keys = useMemo(
    () => ({
      num: (r: any) => (r.num === '' ? null : numKey(r.num)),
      name: (r: any) => byLast(r.p),
      pos: (r: any) => r.pos,
      gp: (r: any) => r.gp,
      min: (r: any) => r.min,
      pts: (r: any) => r.pts,
      trb: (r: any) => r.trb,
      ast: (r: any) => r.ast,
      per: (r: any) => r.per,
      ewa: (r: any) => r.ewa,
      titles: (r: any) => r.titles,
      last: (r: any) => r.last,
    }),
    [],
  );
  const sort = useSort(shown, keys, ['gp', -1]);
  const pg = usePaged(sort.rows, 'players', size || Math.max(1, sort.rows.length), tid + ':' + sort.sortKey + ':' + q);
  const byId = useMemo(() => new Map(rows.map(r => [r.id, r])), [rows]);

  const flag = (p: any) => (
    <img
      src={gm.flag(p.rep)}
      alt=""
      title={gm.db.C[p.rep]?.n}
      style={{ width: 16, height: 11, objectFit: 'cover', outline: '1px solid var(--color-divider)', flex: 'none' }}
    />
  );
  const nameCell = (p: any, lit: boolean) => (
    <span className="team-history-person">
      {flag(p)}
      <Link
        pid={p.id}
        onClick={() => open(p.id)}
        style={{
          color: lit ? 'inherit' : 'var(--color-accent-700)',
          fontWeight: lit ? 600 : 400,
          display: 'inline',
          maxWidth: 'none',
          whiteSpace: 'normal',
          overflow: 'visible',
          textOverflow: 'clip',
        }}
      >
        {p.name}
      </Link>
    </span>
  );
  const titlesCell = (n: number) =>
    n ? (
      <span style={{ display: 'inline-flex', gap: 3, alignItems: 'center' }}>
        <Ring />
        {n > 1 ? '×' + n : ''}
      </span>
    ) : (
      <span style={{ opacity: 0.5 }}>—</span>
    );

  // Retiring a number: the one he wore here (pick one if he wore several, or type it if the
  // league never recorded it). Not while he's still on the team.
  const action = (r: any) => {
    const done = retired.filter(x => x.pid === r.id),
      lit = !!ROW_BG[r.st],
      look = { ...btnS, ...(lit ? (godOnly ? godLit(r.st) : litBtn(r.st)) : godOnly ? godBtn : {}) };
    if (done.length) return <span style={{ fontSize: '12px' }}>No. {done.map(x => x.num).join(', ')} retired</span>;
    if (r.st === 'now')
      return (
        <button
          className="btn btn-secondary"
          disabled
          title="He’s on the team: retire his number after he leaves or retires"
          style={{ ...btnS, ...(lit ? litBtn(r.st) : {}) }}
        >
          Retire jersey
        </button>
      );
    if (ask && ask.pid === r.id) {
      const ok = JERSEY_RE.test(ask.num),
        set = (num: string) => setAsk({ pid: r.id, num });
      return (
        <span className="team-history-retire-controls">
          No.{' '}
          {r.nums.length > 1 ? (
            <select
              className="input"
              value={ask.num}
              onChange={e => set(e.target.value)}
              style={{ width: 'auto', padding: '1px 4px', fontSize: '12px' }}
            >
              {r.nums.map((n: string) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          ) : r.nums.length === 1 ? (
            <b>{ask.num}</b>
          ) : (
            <input
              className="input"
              autoFocus
              value={ask.num}
              onChange={e => set(e.target.value.replace(/\D/g, '').slice(0, 2))}
              onKeyDown={e => {
                if (e.key === 'Enter' && ok) {
                  retireJersey(gm, tid, r.id, ask.num);
                  setAsk(null);
                }
              }}
              placeholder="#"
              title="The number he wore here (0–99 or 00)"
              style={{ width: 44, padding: '1px 6px', fontSize: '12px' }}
            />
          )}
          <button
            className="btn btn-primary"
            disabled={!ok}
            onClick={() => {
              retireJersey(gm, tid, r.id, ask.num);
              setAsk(null);
            }}
            style={btnS}
          >
            Retire
          </button>
          <button className="btn btn-ghost" onClick={() => setAsk(null)} style={{ ...btnS, ...(lit ? litBtn(r.st) : {}) }}>
            Cancel
          </button>
        </span>
      );
    }
    const many = r.nums.length !== 1;
    return (
      <button
        className="btn btn-secondary"
        onClick={() => setAsk({ pid: r.id, num: r.nums[0] ?? '' })}
        title={
          (godOnly ? 'God Mode: ' : '') +
          (r.nums.length > 1
            ? 'He wore ' + r.nums.join(' and ') + ' here: pick the number to retire'
            : r.nums.length
              ? 'Retire No. ' + r.nums[0] + ' for ' + r.p.name
              : 'The league didn’t record his number here: enter it')
        }
        style={look}
      >
        {many ? 'Retire jersey…' : 'Retire jersey'}
      </button>
    );
  };

  const ret = retired.slice().sort((a, b) => numKey(a.num) - numKey(b.num) || a.season - b.season);
  const seasonHalf = Math.ceil(seasons.length / 2);
  const seasonGroups = seasons.length > 1 ? [seasons.slice(0, seasonHalf), seasons.slice(seasonHalf)] : [seasons];
  const visibleRows = size === 0 ? sort.rows : pg.rows;
  const header = (key: string, label: ReactNode, align: 'left' | 'right' = 'left') => {
    const cell = sort.head(key, label, align, { padding: '5px 4px', fontSize: '11px' });
    return cloneElement(cell, {
      tabIndex: 0,
      role: 'button',
      'data-history-sort': key,
      onKeyDown: (e: React.KeyboardEvent<HTMLElement>) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          e.currentTarget.click();
        }
      },
    });
  };
  return (
    <section className="team-history-screen" aria-label="Team History">
      <header className="team-history-top">
        <span className="team-history-note">Franchise history · {lbl(gm.Y)}</span>
        <div className="team-history-team-controls">
          <button type="button" className="btn btn-secondary" onClick={() => step(-1)} aria-label="Previous team">
            ‹
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => step(1)} aria-label="Next team">
            ›
          </button>
          <select className="input" value={tid} onChange={e => pick(+e.target.value)} aria-label="Team">
            {AT.map(x => (
              <option key={x.tid} value={x.tid}>
                {x.region} {x.name}
                {isMine(x.tid) ? ' (yours)' : ''}
              </option>
            ))}
          </select>
          {tid !== s.me && <Link onClick={() => pick(s.me)}>Back to my team</Link>}
        </div>
      </header>
      <div className="team-history-identity">
        {logo(tid, 48)}
        <h2>
          {t.region} {t.name}
        </h2>
      </div>
      <HistorySection title="Overall" note={seasons.length ? seasons.length + ' season' + (seasons.length === 1 ? '' : 's') : undefined}>
        {seasons.length === 0 ? (
          <p className="team-history-note">The team hasn’t played a game yet.</p>
        ) : (
          <div className="team-history-summary">
            {tile(
              'Record',
              W.toLocaleString() + '–' + L.toLocaleString(),
              done.length < seasons.length ? 'this season so far included' : undefined,
            )}
            {tile('Win %', pct(W, L))}
            {tile(
              'Playoffs',
              done.filter(x => madePO(x.fin)).length,
              'of ' + done.length + ' finished season' + (done.length === 1 ? '' : 's'),
            )}
            {tile('Finals', done.filter(x => madeFinals(x.fin)).length)}
            {tile('Championships', champYears.length, champYears.length ? champYears.join(', ') : undefined)}
            {best && tile('Best record', best.w + '–' + best.l, lbl(best.year))}
            {worst && done.length > 1 && tile('Worst record', worst.w + '–' + worst.l, lbl(worst.year))}
          </div>
        )}
      </HistorySection>
      <div className="team-history-honors">
        <HistorySection title="Retired jerseys" note={ret.length ? ret.length + ' number' + (ret.length === 1 ? '' : 's') : undefined}>
          {ret.length === 0 ? (
            <p className="team-history-note">
              No numbers retired yet.{canEdit ? ' Retire a former player’s number from his row under Players.' : ''}
            </p>
          ) : (
            <div className="team-history-scroll">
              <table className="team-history-table team-history-retired">
                <thead>
                  <tr>
                    <th className="team-history-number">No.</th>
                    <th>Pos</th>
                    <th>Player</th>
                    <th className="team-history-number" title="Championships with this team">
                      Titles
                    </th>
                    <th>Retired</th>
                    {canEdit && <th>Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {ret.map(x => {
                    const p = P[x.pid];
                    if (!p) return null;
                    return (
                      <tr key={x.num + ':' + x.pid} data-history-retired={x.pid + ':' + x.num}>
                        <td className="team-history-number team-history-retired-number" title={'Retired in ' + lbl(x.season)}>
                          {x.num}
                        </td>
                        <td>{p.pos}</td>
                        <td>{nameCell(p, false)}</td>
                        <td className="team-history-number">{titlesCell(byId.get(p.id)?.titles || 0)}</td>
                        <td>{lbl(x.season)}</td>
                        {canEdit && (
                          <td>
                            <button
                              type="button"
                              className="btn btn-ghost"
                              onClick={() => unretireJersey(gm, tid, x.pid, x.num)}
                              title={(godOnly ? 'God Mode: ' : '') + 'Put No. ' + x.num + ' back in circulation'}
                              style={{ ...btnS, ...(godOnly ? godBtn : {}) }}
                            >
                              Unretire
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </HistorySection>
        <HistorySection
          title="Championships"
          note={champYears.length ? champYears.length + ' title' + (champYears.length === 1 ? '' : 's') : undefined}
        >
          {champYears.length === 0 ? (
            <p className="team-history-note">No championships yet.</p>
          ) : (
            <div className="team-history-banners">
              {champYears.map(y => (
                <ChampBanner key={y} team={t} year={y} width={112} label={gm.db.real ? 'NBA Champions' : undefined} />
              ))}
            </div>
          )}
        </HistorySection>
      </div>
      <HistorySection title="Seasons" note={seasons.length ? seasons.length + ' seasons · select a year to open its roster' : undefined}>
        {seasons.length === 0 ? (
          <p className="team-history-note">No seasons yet.</p>
        ) : (
          <div className="team-history-seasons">
            {seasonGroups.map((group, i) => (
              <div key={i}>
                <div className="team-history-note team-history-season-range">
                  {lbl(group[0].year)}
                  {group.length > 1 ? ' to ' + lbl(group[group.length - 1].year) : ''}
                </div>
                <table className="team-history-table team-history-season-table">
                  <thead>
                    <tr>
                      <th>Season</th>
                      <th className="team-history-number">Record</th>
                      <th>Finish</th>
                    </tr>
                  </thead>
                  <tbody>
                    {group.map(x => (
                      <tr key={x.year} data-history-season={x.year} data-champion={x.champ}>
                        <td>
                          <Link onClick={() => openRoster(x.year)}>{lbl(x.year)}</Link>
                        </td>
                        <td className="team-history-number">
                          {x.w}–{x.l}
                        </td>
                        <td style={madePO(x.fin) ? { color: 'var(--color-accent-700)' } : muted}>
                          {x.done ? finText(x.fin) : 'season in progress'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
          </div>
        )}
      </HistorySection>
      <HistorySection
        title="Players"
        note={
          rows.length ? rows.length + ' players' + (gm.db.real ? '' : ' since ' + lbl(gm.db.firstSeason || 2027)) : undefined // real players' earlier seasons count
        }
      >
        <div className="team-history-legend">
          {LEGEND.map(([c, l]) => (
            <span key={l}>
              <Swatch c={c} />
              {l}
            </span>
          ))}
        </div>
        {rows.length === 0 ? (
          <p className="team-history-note">No one has played a game for the team yet.</p>
        ) : (
          <>
            <div className="team-history-player-tools">
              <label className="team-history-show">
                Show{' '}
                <select className="input" value={size} onChange={e => setSize(+e.target.value)} aria-label="Players per page">
                  <option value={0}>All players</option>
                  {[10, 25, 50, 100].map(n => (
                    <option key={n} value={n}>
                      {n} per page
                    </option>
                  ))}
                </select>
                <span className="team-history-note">
                  {size === 0 ? shown.length + ' of ' + rows.length + ' players shown' : rows.length + ' players'}
                </span>
              </label>
              <input
                className="input team-history-search"
                value={q}
                onChange={e => setQ(e.target.value)}
                placeholder="Search players"
                aria-label="Search players"
              />
            </div>
            <div className="team-history-scroll">
              <table className="team-history-table team-history-player-table">
                <colgroup>
                  <col className="team-history-jersey-col" />
                  <col className="team-history-name-col" />
                  <col className="team-history-position-col" />
                  {Array.from({ length: 7 }, (_, i) => (
                    <col className="team-history-stat-col" key={i} />
                  ))}
                  <col className="team-history-titles-col" />
                  <col className="team-history-last-col" />
                  {canEdit && <col className="team-history-action-col" />}
                </colgroup>
                <thead>
                  <tr>
                    {header('num', '#', 'right')}
                    {header('name', 'Player')}
                    {header('pos', 'Pos')}
                    {header('gp', <span title="Games played for this team">G</span>, 'right')}
                    {header('min', <span title="Minutes per game">MP</span>, 'right')}
                    {header('pts', 'PTS', 'right')}
                    {header('trb', 'TRB', 'right')}
                    {header('ast', 'AST', 'right')}
                    {header('per', <span title="Player efficiency rating with this team (15 is average)">PER</span>, 'right')}
                    {header('ewa', <span title="Estimated wins added for this team">EWA</span>, 'right')}
                    {header('titles', <span title="Championships with this team">Titles</span>, 'right')}
                    {header('last', 'Last season', 'right')}
                    {canEdit && <th>Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {visibleRows.map(r => {
                    const bg = ROW_BG[r.st],
                      p = r.p,
                      has = r.gp > 0;
                    return (
                      <tr key={r.id} data-history-player={r.id} data-status={r.st} style={hlRow(bg)}>
                        <td
                          className="team-history-number team-history-worn-numbers"
                          title={r.nums.length > 1 ? 'Wore ' + r.nums.join(', ') + ' here' : undefined}
                        >
                          {r.nums.join(', ') || '—'}
                        </td>
                        <td>{nameCell(p, !!bg)}</td>
                        <td>{r.pos}</td>
                        <td className="team-history-number">{r.gp}</td>
                        <td className="team-history-number">{has ? f1(r.min) : '—'}</td>
                        <td className="team-history-number">{has ? f1(r.pts) : '—'}</td>
                        <td className="team-history-number">{has ? f1(r.trb) : '—'}</td>
                        <td className="team-history-number">{has ? f1(r.ast) : '—'}</td>
                        <td className="team-history-number">{has ? f1(r.per) : '—'}</td>
                        <td className="team-history-number">{has ? f1(r.ewa) : '—'}</td>
                        <td className="team-history-number">{r.titles || ''}</td>
                        <td className="team-history-number">{lbl(r.last)}</td>
                        {canEdit && <td>{action(r)}</td>}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {size !== 0 && pg.pager}
            <p className="team-history-footnote">
              Regular-season career with the team. Titles count the seasons he was on the roster when the team won the Finals.
              {canEdit
                ? ' Retiring a number takes it out of circulation: no one new can wear it, though a current player who already does keeps it.'
                : ''}
            </p>
          </>
        )}
      </HistorySection>
    </section>
  );
}
