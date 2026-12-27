// Stats tab: everything a player has put up, laid out like Basketball-Reference. Traditional
// numbers by season (per game, per 36 or totals; regular season or playoffs; NBA or CCP) with a
// row per team in traded seasons, league leaders in bold, an Awards column, career and
// per-team career lines; shooting efficiency and all five shot zones, advanced stats, and splits.
import { cloneElement, Fragment, isValidElement, useEffect, useMemo, useRef, useState, type ReactElement, type ReactNode } from 'react';
import type { VM } from '../vm';
import { Link, muted, Ring, ruleH4, Seg } from '../kit';
import { cachedProfileSeason, profileStatsEpoch, type ProfileSeasonData } from '../profileStatsData';
import { loadProfileStats } from '../profileStatsClient';
import { roundStat, statVal } from '../../engine/leaders';
import { allStarsOf } from '../../engine/allStar';
import { allLeague, honorYears } from '../../engine/honors';
import { awardTags } from '../awardTags';
import { titleYears } from '../../engine/hof';
import { fiveZones, LEAGUE_ZONE } from './ProfileExtras';
import './PlayerStatsTab.css';

type Mode = 'pg' | 'p36' | 'tot';
const f1 = (x: number) => (isFinite(x) ? x.toFixed(1) : '—');
const pct = (m: number, a: number) => (a ? ((100 * m) / a).toFixed(1) : '—');
const TH = ({ children, l, t, onClick, dir }: { children: ReactNode; l?: boolean; t?: string; onClick?: () => void; dir?: number }) => (
  <th
    title={t}
    onClick={onClick}
    style={{
      padding: '4px 4px',
      textAlign: l ? 'left' : 'right',
      whiteSpace: 'nowrap',
      cursor: onClick ? 'pointer' : undefined,
      userSelect: 'none',
      color: dir ? 'var(--color-accent-700)' : undefined,
    }}
  >
    {children}
    {dir ? (dir < 0 ? ' ↓' : ' ↑') : ''}
  </th>
);
const TD = ({ children, l, b, c }: { children: ReactNode; l?: boolean; b?: boolean; c?: string }) => (
  <td
    style={{
      padding: '2px 4px',
      textAlign: l ? 'left' : 'right',
      whiteSpace: 'nowrap',
      fontWeight: b ? 700 : undefined,
      color: c,
      fontVariantNumeric: 'tabular-nums',
    }}
  >
    {children}
  </td>
);
// Every table here sorts by any column (2026-10-30): click a header for highest first, again for lowest first, a third
// time for the usual order. Seasons sort as a unit (a traded season's team rows stay under it); career and team-total
// rows stay at the bottom. Values are read from the cells as shown.
const flat = (n: ReactNode): ReactNode[] =>
  Array.isArray(n)
    ? n.flatMap(flat)
    : isValidElement(n) && n.type === Fragment
      ? flat((n.props as any).children)
      : n == null || n === false || n === true
        ? []
        : [n];
const textOf = (n: ReactNode): string =>
  n == null || typeof n === 'boolean'
    ? ''
    : typeof n === 'string' || typeof n === 'number'
      ? String(n)
      : Array.isArray(n)
        ? n.map(textOf).join('')
        : isValidElement(n)
          ? textOf((n.props as any).children)
          : '';
const SEASON = /^\d{4}–\d{2}/;
const sortKey = (txt: string): number | string | null => {
  const t = txt.trim();
  if (!t || t === '—') return null;
  const m = t.match(/^[+-]?(\d+\.?\d*|\.\d+)/);
  return m ? parseFloat(m[0]) : t.toLowerCase();
};
function Wrap({ children }: { children: ReactNode }) {
  const [sort, setSort] = useState<[number, number] | null>(null);
  const parts = flat(children) as ReactElement<any>[],
    head = parts.find(x => x.type === 'thead'),
    bodies = parts.filter(x => x.type === 'tbody'),
    body = bodies[0],
    extra = bodies.slice(1); // more row groups (Per game's Last 5 games), kept as they are under the sorted rows
  if (!head || !body)
    return (
      <div style={{ overflowX: 'auto', marginBottom: 6 }}>
        <table className="table player-stats-table" style={{ fontSize: '12.5px', width: 'max-content', minWidth: 0 }}>
          {children}
        </table>
      </div>
    );
  const hRow = flat(head.props.children)[0] as ReactElement<any>,
    ths = flat(hRow.props.children) as ReactElement<any>[];
  const click = (i: number) => setSort(cur => (!cur || cur[0] !== i ? [i, -1] : cur[1] < 0 ? [i, 1] : null));
  const head2 = (
    <thead>
      <tr>{ths.map((th, i) => cloneElement(th, { key: 'h' + i, onClick: () => click(i), dir: sort && sort[0] === i ? sort[1] : 0 }))}</tr>
    </thead>
  );
  return (
    <div style={{ overflowX: 'auto', marginBottom: 6 }}>
      <table className="table player-stats-table" style={{ fontSize: '12.5px', width: 'max-content', minWidth: 0 }}>
        {head2}
        <tbody>{orderRows(body.props.children, sort)}</tbody>
        {extra.map((b, i) => cloneElement(b, { key: 'x' + i }))}
      </table>
    </div>
  );
}
export function orderRows(children: ReactNode, sort: [number, number] | null): ReactElement<any>[] {
  const rows = (flat(children) as ReactElement<any>[]).map((r, i) => cloneElement(r, { key: 'r' + i }));
  const cellsOf = (r: ReactElement<any>) => flat(r.props.children) as ReactElement<any>[],
    first = (r: ReactElement<any>) => textOf(cellsOf(r)[0]).trim();
  // Group rows into seasons (a season row plus the team rows under it); rows that aren't seasons stay at the bottom.
  const anySeason = rows.some(r => SEASON.test(first(r))),
    groups: ReactElement<any>[][] = [],
    tail: ReactElement<any>[] = [];
  rows.forEach(r => {
    const f = first(r),
      m = f.match(SEASON);
    if (anySeason && !m) tail.push(r);
    else if (m && groups.length && first(groups[groups.length - 1][0]).match(SEASON)?.[0] === m[0]) groups[groups.length - 1].push(r);
    else groups.push([r]);
  });
  if (sort) {
    const [c, d] = sort,
      val = (g: ReactElement<any>[]) => sortKey(textOf(cellsOf(g[0])[c]));
    groups.sort((a, b) => {
      const x = val(a),
        y = val(b);
      if (x == null || y == null) return x == null ? (y == null ? 0 : 1) : -1;
      return typeof x === 'number' && typeof y === 'number' ? (x - y) * d : String(x).localeCompare(String(y)) * d;
    });
  }
  return [...groups.flat(), ...tail];
}

const STAT_TITLES = [
  ['LPTS', 'pts'],
  ['LTRB', 'trb'],
  ['LAST', 'ast'],
  ['LSTL', 'stl'],
  ['LBLK', 'blk'],
];
export function PlayerStatsTab({ vm }: { vm: VM }) {
  const { gm, s } = vm.ctx,
    p = gm.db.P[s.pid];
  const [po, setPo] = useState(false),
    [mode, setMode] = useState<Mode>('pg'),
    [lgSel, setLg] = useState<'nba' | 'ccp'>('nba');
  const T = s.teams,
    hasCcp = !!p && Object.keys(p.ccpS || {}).length > 0,
    ccp = lgSel === 'ccp' && hasCcp;
  // CCP lines: p.ccpS["2027"] (regular season) and ["2027p"] (playoffs), one team a season.
  const ccpLine = (y: number) => p?.ccpS?.[y + (po ? 'p' : '')];
  const seasons = useMemo(
    () =>
      (ccp
        ? Object.keys(p.ccpS || {})
            .filter(k => k.endsWith('p') === po)
            .map(k => parseInt(k, 10))
        : [...new Set((p?.stats || []).filter((r: any) => !!r.po === po).map((r: any) => r.season))]
      ).sort((a: any, b: any) => a - b) as number[],
    [p, po, s.day, s.gv, gm.Y, gm.statsVersion, ccp],
  );
  // Paint traditional stats first; the worker supplies revision-checked advanced rows.
  const epoch = profileStatsEpoch(gm, s);
  const token = [epoch, p?.id, +po, +ccp, seasons.join()].join('|');

  const currentToken = useRef(token);
  currentToken.current = token;
  const [retry, setRetry] = useState(0);
  const [loaded, setLoaded] = useState<{ token: string; rows: Record<number, ProfileSeasonData>; pending: boolean; error: string }>({
    token: '',
    rows: {},
    pending: false,
    error: '',
  });
  const ready: Record<number, ProfileSeasonData> =
    loaded.token === token
      ? loaded.rows
      : Object.fromEntries(
          seasons.flatMap(y => {
            const hit = cachedProfileSeason(gm, s, p?.id, y, po, ccp);
            return hit ? [[y, hit]] : [];
          }),
        );

  useEffect(() => {
    if (!p || !seasons.length) return;
    const abort = new AbortController();
    const isCurrent = () =>
      !abort.signal.aborted &&
      currentToken.current === token &&
      profileStatsEpoch(gm, gm.state) === epoch &&
      gm.state.pid === p.id &&
      !!gm.state.modal &&
      gm.state.ptab === 'stats';
    const out = { ...ready };
    setLoaded({ token, rows: { ...out }, pending: true, error: '' });
    void loadProfileStats(gm, p.id, seasons, po, ccp, {
      signal: abort.signal,
      isCurrent,
      onSeason: (year, value) => {
        if (!isCurrent()) return;
        out[year] = value;
        // Retain valid partial results for recovery; redraw the tables only once at completion.
      },
    })
      .then(rows => {
        if (isCurrent()) setLoaded({ token, rows, pending: false, error: '' });
      })
      .catch(error => {
        if (!isCurrent() || error?.name === 'AbortError') return;
        setLoaded({ token, rows: { ...out }, pending: false, error: 'Some advanced stats could not be calculated.' });
      });
    return () => abort.abort();
  }, [token, gm.db, retry]);

  const adv: Record<number, any> = Object.fromEntries(Object.entries(ready).map(([y, data]) => [y, data.advanced]));
  const calculating = seasons.some(y => !ready[y]) && (loaded.token !== token || loaded.pending);
  const calculationError = loaded.token === token ? loaded.error : '';
  if (!p) return null;
  const lgSeg = (
    <span style={{ display: 'inline-flex', gap: 4 }}>
      {(['nba', 'ccp'] as const).map(k => {
        const dis = k === 'ccp' && !hasCcp,
          on = (k === 'ccp') === ccp;
        return (
          <button
            key={k}
            className={'btn ' + (on ? 'btn-primary' : 'btn-ghost')}
            disabled={dis}
            onClick={() => setLg(k)}
            title={dis ? 'He hasn’t played a CCP game' : k === 'ccp' ? 'His games in the CCP (the development league)' : 'His NBA games'}
            style={{ fontSize: '12px', padding: '3px 10px', opacity: dis ? 0.4 : 1 }}
          >
            {k === 'nba' ? 'NBA' : 'CCP'}
          </button>
        );
      })}
    </span>
  );
  const controls = (
    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', marginBottom: 10 }}>
      {lgSeg}
      <Seg<string>
        value={po ? 'po' : 'rs'}
        options={[
          ['rs', 'Regular season'],
          ['po', 'Playoffs'],
        ]}
        onChange={x => setPo(x === 'po')}
      />
      <Seg<Mode>
        value={mode}
        options={[
          ['pg', 'Per game'],
          ['p36', 'Per 36 min'],
          ['tot', 'Totals'],
        ]}
        onChange={setMode}
      />
    </div>
  );
  if (!seasons.length)
    return (
      <div>
        {controls}
        <p style={{ ...muted, fontStyle: 'italic' }}>
          No {po ? 'playoff' : ccp ? 'CCP' : 'NBA'} games yet.{po ? '' : ' Stats appear here once he plays.'}
        </p>
      </div>
    );

  const sumRows = (rs: any[]) => {
    const t: any = {};
    rs.forEach(r =>
      Object.keys(r).forEach(k => {
        if (typeof r[k] === 'number' && k !== 'season' && k !== 'tid') t[k] = (t[k] || 0) + r[k];
      }),
    );
    return t;
  };
  const rowsOf = (y: number) => (p.stats || []).filter((r: any) => r.season === y && !!r.po === po);
  // Where he played most: minutes at each listed position (Game.addBox, row.posMin, from 2026-11-19); an older
  // season without that record shows his position now.
  const posOf = (rs: any[]) => {
    const m: Record<string, number> = {};
    rs.forEach((r: any) => Object.entries(r.posMin || {}).forEach(([k, v]) => (m[k] = (m[k] || 0) + (v as number))));
    const best = Object.entries(m).sort((a, b) => b[1] - a[1])[0];
    return best ? best[0] : p.pos;
  };
  type Part = { team: string; t: any; tid?: number; pos?: string };
  const lines = seasons.map(y => {
    if (ccp) {
      const c = ccpLine(y);
      return { y, t: c, teams: c?.team || '—', parts: [] as Part[], tid: undefined as number | undefined, pos: p.pos };
    }
    const rs = rowsOf(y),
      tids = [...new Set(rs.map((r: any) => r.tid))] as number[],
      main = rs.slice().sort((a: any, b: any) => (b.min || 0) - (a.min || 0))[0]?.tid;
    return {
      y,
      t: gm.seasonTotals(p, y, po),
      teams: tids.length > 1 ? tids.length + 'TM' : T[tids[0]]?.abbr || '—',
      tid: main as number | undefined,
      pos: posOf(rs),
      parts: (tids.length > 1
        ? tids.map(tid => {
            const tr = rs.filter((r: any) => r.tid === tid);
            return { team: T[tid]?.abbr || '—', t: sumRows(tr), tid, pos: posOf(tr) };
          })
        : []) as Part[],
    };
  });
  const career: any = {};
  lines.forEach(({ t }) =>
    Object.keys(t || {}).forEach(k => {
      if (typeof t[k] === 'number') career[k] = (career[k] || 0) + t[k];
    }),
  );
  // Career with each team (NBA): "DAL (7 Yrs)".
  const byTeam = ccp
    ? []
    : ([...new Set((p.stats || []).filter((r: any) => !!r.po === po).map((r: any) => r.tid))] as number[])
        .map(tid => {
          const rs = (p.stats || []).filter((r: any) => !!r.po === po && r.tid === tid);
          return { tid, yrs: new Set(rs.map((r: any) => r.season)).size, t: sumRows(rs) };
        })
        .filter(x => x.t.gp);
  const lbl = (y: number) => y - 1 + '–' + String(y).slice(2),
    ageIn = (y: number) => gm.ageIn(p, y);
  const v = (t: any, x: number) =>
    mode === 'tot' ? String(Math.round(x)) : mode === 'p36' ? f1(t.min ? (x / t.min) * 36 : 0) : f1(t.gp ? x / t.gp : 0);
  const tradRow = (t: any, first: ReactNode, team: string, age: ReactNode, bold = false) => (
    <tr>
      <TD l b={bold}>
        {first}
      </TD>
      <TD l>{team}</TD>
      <TD>{age}</TD>
      <TD>{t.gp}</TD>
      <TD>{t.gs ?? '—'}</TD>
      <TD>{mode === 'tot' ? Math.round(t.min) : f1(t.gp ? t.min / t.gp : 0)}</TD>
      <TD b>{v(t, t.pts)}</TD>
      <TD>{v(t, t.orb)}</TD>
      <TD>{v(t, t.drb)}</TD>
      <TD b>{v(t, t.orb + t.drb)}</TD>
      <TD b>{v(t, t.ast)}</TD>
      <TD>{v(t, t.stl)}</TD>
      <TD>{v(t, t.blk)}</TD>
      <TD>{v(t, t.tov)}</TD>
      <TD>{v(t, t.pf || 0)}</TD>
      <TD>
        {v(t, t.fgm)}-{v(t, t.fga)}
      </TD>
      <TD>{pct(t.fgm, t.fga)}</TD>
      <TD>
        {v(t, t.tpm)}-{v(t, t.tpa)}
      </TD>
      <TD>{pct(t.tpm, t.tpa)}</TD>
      <TD>
        {v(t, t.ftm)}-{v(t, t.fta)}
      </TD>
      <TD>{pct(t.ftm, t.fta)}</TD>
      <TD c={t.pm == null ? 'var(--color-neutral-600)' : t.pm >= 0 ? 'var(--gm-good)' : 'var(--gm-bad)'}>
        {t.pm == null ? '—' : mode === 'tot' ? Math.round(t.pm || 0) : f1(t.gp ? (t.pm || 0) / t.gp : 0)}
      </TD>
    </tr>
  );
  const shootRow = (t: any, first: ReactNode, bold = false) => {
    const z = fiveZones(t),
      tsp = t.fga + t.fta ? (100 * t.pts) / (2 * (t.fga + 0.44 * t.fta)) : 0,
      efg = t.fga ? (100 * (t.fgm + 0.5 * t.tpm)) / t.fga : 0;
    return (
      <tr>
        <TD l b={bold}>
          {first}
        </TD>
        <TD b>{f1(tsp)}</TD>
        <TD>{f1(efg)}</TD>
        <TD>{t.fga ? (t.tpa / t.fga).toFixed(3) : '—'}</TD>
        <TD>{t.fga ? (t.fta / t.fga).toFixed(3) : '—'}</TD>
        {z.map(([k, m, a], i) =>
          t.ra == null && t.fga ? (
            <TD key={k} c="var(--color-neutral-600)">
              —
            </TD> /* a retired player's old seasons keep no zones (prune.ts) */
          ) : (
            <TD key={k} c={a >= 10 ? ((a ? m / a : 0) >= LEAGUE_ZONE[i] ? 'var(--gm-good)' : 'var(--gm-bad)') : undefined}>
              {pct(m, a)} <span style={{ ...muted, fontSize: '11px' }}>{t.fga ? Math.round((100 * a) / t.fga) + '%' : ''}</span>
            </TD>
          ),
        )}
      </tr>
    );
  };
  const A = (x: any, k: string, d = 1) => (x && x[k] != null && isFinite(x[k]) ? (+x[k]).toFixed(d) : '—');
  const H: any = {},
    R: any = {};
  (p.stats || [])
    .filter((r: any) => r.season === gm.Y && !r.po)
    .forEach((r: any) => {
      Object.entries(r.h || {}).forEach(([k, x]) => (H[k] = (H[k] || 0) + (x as number)));
      Object.entries(r.a || {}).forEach(([k, x]) => (R[k] = (R[k] || 0) + (x as number)));
    });
  const split = (o: any, name: string) =>
    o.gp ? (
      <tr>
        <TD l>{name}</TD>
        <TD>{o.gp}</TD>
        <TD>{f1(o.min / o.gp)}</TD>
        <TD b>{f1(o.pts / o.gp)}</TD>
        <TD>{f1((o.orb + o.drb) / o.gp)}</TD>
        <TD>{f1(o.ast / o.gp)}</TD>
        <TD>{pct(o.fgm, o.fga)}</TD>
        <TD>{pct(o.tpm, o.tpa)}</TD>
        <TD>{pct(o.ftm, o.fta)}</TD>
        <TD>{f1(o.tov / o.gp)}</TD>
      </tr>
    ) : null;

  // Basketball-Reference's main table. League leaders (NBA regular season, per game or totals) in bold.
  const lead = (y: number) =>
    !ccp && !po && mode !== 'p36' ? (ready[y]?.[mode === 'tot' ? 'tot' : 'pg'] ?? (mode === 'pg' ? ledBefore(y) : null)) : null;
  // The stat titles a real player won before the league (points, rebounds, assists, steals, blocks a game).
  const ledBefore = (y: number) => {
    const ks = STAT_TITLES.filter(([k]) => honorYears(p, k).includes(y)).map(([, stat]) => stat),
      t = ks.length ? gm.seasonTotals(p, y) : null;
    return t ? Object.fromEntries(ks.map(k => [k, roundStat(k, statVal(t, k, 'pg'), 'pg')])) : null;
  };
  const COLS: [string, string, string?][] = [
    ['gp', 'G'],
    ['gs', 'GS'],
    ['min', 'MP'],
    ['fgm', 'FG'],
    ['fga', 'FGA'],
    ['fgp', 'FG%'],
    ['tpm', '3P'],
    ['tpa', '3PA'],
    ['tpp', '3P%'],
    ['twm', '2P'],
    ['twa', '2PA'],
    ['twp', '2P%'],
    ['efg', 'eFG%', 'Effective FG%: threes count 1.5 field goals'],
    ['ftm', 'FT'],
    ['fta', 'FTA'],
    ['ftp', 'FT%'],
    ['orb', 'ORB'],
    ['drb', 'DRB'],
    ['trb', 'TRB'],
    ['ast', 'AST'],
    ['stl', 'STL'],
    ['blk', 'BLK'],
    ['tov', 'TOV'],
    ['pf', 'PF'],
    ['pts', 'PTS'],
  ];
  const PCTK = new Set(['fgp', 'tpp', 'twp', 'efg', 'ftp']);
  const cell = (t: any, k: string, L: Record<string, number> | null, grey = false) => {
    const v = statVal(t, k, mode),
      txt = !isFinite(v)
        ? ''
        : PCTK.has(k)
          ? v.toFixed(3).replace(/^0/, '')
          : k === 'gp' || k === 'gs' || mode === 'tot'
            ? String(Math.round(v))
            : v.toFixed(1);
    const b = !!L && L[k] != null && isFinite(v) && roundStat(k, v, mode === 'tot' ? 'tot' : 'pg') === L[k];
    return (
      <td
        key={k}
        style={{
          padding: '2px 4px',
          textAlign: 'right',
          whiteSpace: 'nowrap',
          fontVariantNumeric: 'tabular-nums',
          fontWeight: b ? 800 : undefined,
          color: grey ? 'var(--color-neutral-600)' : undefined,
        }}
        title={b ? 'Led the league' : undefined}
      >
        {txt}
      </td>
    );
  };
  const Aw = ({ y }: { y: number }) => {
    if (ccp) return <td />;
    const tags = awardTags(gm.db, s, p, y, po);
    return (
      <td style={{ padding: '2px 4px', whiteSpace: 'nowrap', fontSize: '11.5px' }}>
        {tags.map((a, i) => (
          <span key={a.tag}>
            {i ? ', ' : ''}
            <button
              className="hv4"
              title={a.name + (a.before ? ': see his accolades' : ': see the ' + (y - 1) + '–' + String(y).slice(2) + ' awards')}
              onClick={() =>
                gm.setState((st: any) =>
                  a.before
                    ? { ptab: 'accolades', ptabHist: [...(st.ptabHist || []), st.ptab || 'overview'].slice(-10) }
                    : { screen: 'awards', awardsYear: y, modal: false, teamModal: null, boxId: null },
                )
              }
              style={{
                all: 'unset',
                cursor: 'pointer',
                fontWeight: a.won ? 800 : undefined,
                color: 'var(--color-accent-700)',
                textDecoration: 'underline',
                textDecorationStyle: 'dotted',
                textUnderlineOffset: 2,
              }}
            >
              {a.tag}
            </button>
          </span>
        ))}
      </td>
    );
  };
  const start = gm.db.firstSeason || 2027; // a real player's earlier seasons: his own numbers only
  const lgName = ccp ? 'CCP' : 'NBA',
    allStar = (y: number) => !ccp && !po && (allStarsOf(s, y).includes(p.id) || honorYears(p, 'AS').includes(y));
  const titles = new Set(ccp ? [] : titleYears(s, p)),
    champOf = (y: number) =>
      T[(s.history || []).find((h: any) => h.year === y)?.champ ?? (p.honors || []).find((h: any) => h.k === 'CH' && h.y === y)?.t];
  const bbRow = (
    key: string,
    first: ReactNode,
    age: ReactNode,
    team: string,
    t: any,
    y: number | null,
    opts: { grey?: boolean; bold?: boolean; top?: boolean; pos?: string; tid?: number; teamLink?: boolean } = {},
  ) => {
    // The season and the team open that team's roster that year (its playoff roster from the Playoffs view).
    const go = opts.tid != null && y != null && !ccp && y >= start ? () => vm.ctx.openTeam(opts.tid!, y, po) : null,
      goStyle = {
        color: 'var(--color-accent-700)',
        textDecoration: 'underline',
        textDecorationStyle: 'dotted' as const,
        textUnderlineOffset: 2,
      },
      seasonTitle = go ? 'The ' + (T[opts.tid!]?.abbr || '') + ' roster in ' + lbl(y!) + (po ? ' (playoffs)' : '') : undefined;
    return (
      <tr
        key={key}
        style={{
          borderTop: opts.top ? '2px solid var(--color-text)' : undefined,
          background: opts.bold ? 'var(--color-neutral-100)' : undefined,
        }}
      >
        <td
          style={{
            padding: '2px 4px',
            whiteSpace: 'nowrap',
            fontWeight: opts.bold ? 700 : undefined,
            color: opts.grey ? 'var(--color-neutral-600)' : undefined,
          }}
        >
          {go ? (
            <span title={seasonTitle}>
              <Link onClick={go} style={goStyle}>
                {first}
              </Link>
            </span>
          ) : (
            first
          )}
        </td>
        <td style={{ padding: '2px 4px', textAlign: 'right', color: opts.grey ? 'var(--color-neutral-600)' : undefined }}>{age}</td>
        <td style={{ padding: '2px 4px', color: opts.grey ? 'var(--color-neutral-600)' : undefined }}>
          {go && opts.teamLink ? (
            <span title={seasonTitle}>
              <Link onClick={go} style={goStyle}>
                {team}
              </Link>
            </span>
          ) : (
            team
          )}
        </td>
        <td style={{ padding: '2px 4px', color: 'var(--color-neutral-600)' }}>{y != null ? lgName : ''}</td>
        <td style={{ padding: '2px 4px', color: opts.grey ? 'var(--color-neutral-600)' : undefined }}>
          {y != null ? (opts.pos ?? p.pos) : ''}
        </td>
        {COLS.map(([k]) => cell(t, k, y != null && !opts.grey ? lead(y) : null, opts.grey))}
        {y != null && !opts.grey ? <Aw y={y} /> : <td />}
      </tr>
    );
  };
  const nYrs = seasons.length;
  // His last five games this season (the Regular season or Playoffs view: play-in and playoff games), newest
  // first, from the kept box scores (Game.keepBox: every game this season, lines in Game.BOX_F order), shown as
  // rows of the Per game table so each stat sits under its column.
  const BOX_F: string[] = (gm.constructor as any).BOX_F || [],
    recent: any[] = [];
  if (!ccp) {
    const boxes = (gm.db as any).boxes || {},
      seq = (id: string) => +String(id).split('-')[1] || 0;
    Object.keys(boxes)
      .filter(id => {
        const b = boxes[id],
          k = b?.kind || 'reg';
        return b && b.season === gm.Y && (po ? k === 'po' || k === 'playin' : k === 'reg');
      })
      .sort((a, b) => seq(b) - seq(a))
      .some(id => {
        const b = boxes[id];
        for (const side of ['home', 'away'] as const) {
          const ln = (b[side]?.lines || []).find((l: any[]) => l[0] === p.id);
          if (!ln) continue;
          const o: any = Object.fromEntries(BOX_F.map((f, i) => [f, ln[i + 1] || 0])),
            me = b[side],
            op = b[side === 'home' ? 'away' : 'home'];
          recent.push({ id, b, o, home: side === 'home', tid: me.tid, opp: op.tid, sc: me.pts, os: op.pts });
          break;
        }
        return recent.length >= 5;
      });
  }
  const ymd = (day: number) => {
      const d = gm.dateOf(day);
      return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    },
    pct3 = (m: number, a: number) => (a ? (m / a).toFixed(3).replace(/^0/, '') : ''),
    gmScore = (o: any) =>
      o.pts +
      0.4 * o.fgm -
      0.7 * o.fga -
      0.4 * (o.fta - o.ftm) +
      0.7 * o.orb +
      0.3 * o.drb +
      o.stl +
      0.7 * o.ast +
      0.7 * o.blk -
      0.4 * o.pf -
      o.tov,
    dotted = {
      color: 'var(--color-accent-700)',
      textDecoration: 'underline',
      textDecorationStyle: 'dotted' as const,
      textUnderlineOffset: 2,
    };
  const gameCell = (o: any, k: string) => {
    const v: Record<string, any> = {
      gp: '',
      gs: o.gs ? '*' : '',
      min: Math.round(o.min),
      fgp: pct3(o.fgm, o.fga),
      tpp: pct3(o.tpm, o.tpa),
      twm: o.fgm - o.tpm,
      twa: o.fga - o.tpa,
      twp: pct3(o.fgm - o.tpm, o.fga - o.tpa),
      efg: o.fga ? ((o.fgm + 0.5 * o.tpm) / o.fga).toFixed(3).replace(/^0/, '') : '',
      ftp: pct3(o.ftm, o.fta),
      trb: o.orb + o.drb,
    };
    return (
      <td key={k} style={{ padding: '2px 4px', textAlign: 'right', whiteSpace: 'nowrap', fontWeight: k === 'pts' ? 700 : undefined }}>
        {k in v ? v[k] : o[k]}
      </td>
    );
  };
  const hcell = (txt: ReactNode, l = false, span = 1, title?: string) => (
    <th
      colSpan={span}
      title={title}
      style={{
        padding: '4px 4px',
        textAlign: l ? 'left' : 'right',
        whiteSpace: 'nowrap',
        fontSize: '11px',
        color: 'var(--color-neutral-600)',
      }}
    >
      {txt}
    </th>
  );
  const lastFive = ccp ? null : (
    <tbody>
      <tr>
        <td colSpan={6 + COLS.length} style={{ padding: '16px 6px 4px', borderBottom: '1px solid var(--color-text)' }}>
          <b style={{ fontFamily: 'var(--font-heading)', fontSize: '15px' }}>Last 5 games</b>
          <span style={{ ...muted, fontSize: '11.5px', marginLeft: 8 }}>
            {lbl(gm.Y)} {po ? 'play-in and playoffs' : 'regular season'} · click a date for the box score
          </span>
        </td>
      </tr>
      <tr>
        {hcell('Date', true)}
        {hcell('')}
        {hcell('Team', true)}
        {hcell('Opp · Result', true, 2)}
        {COLS.map(([k, h]) => (k === 'gp' ? <th key={k} /> : <Fragment key={k}>{hcell(h)}</Fragment>))}
        {hcell('GmSc · +/-', true, 1, 'Game Score (one number for his game) and plus-minus')}
      </tr>
      {recent.length ? (
        recent.map(g => {
          const won = g.sc > g.os,
            o = g.o,
            gs = gmScore(o);
          return (
            <tr key={g.id}>
              <td style={{ padding: '2px 4px', whiteSpace: 'nowrap' }}>
                <Link onClick={() => gm.setState({ boxId: g.id })} style={dotted}>
                  {ymd(g.b.day)}
                </Link>
              </td>
              <td />
              <td style={{ padding: '2px 4px' }}>{T[g.tid]?.abbr || '—'}</td>
              <td colSpan={2} style={{ padding: '2px 4px', whiteSpace: 'nowrap' }}>
                {g.home ? 'vs ' : '@ '}
                {T[g.opp] ? <Link onClick={() => vm.ctx.openTeam(g.opp)}>{T[g.opp].abbr}</Link> : '—'}{' '}
                <span style={{ color: won ? 'var(--gm-good)' : 'var(--gm-bad)', fontWeight: 600 }}>{won ? 'W' : 'L'}</span> {g.sc}–{g.os}
                {g.b.ot ? ' (' + (g.b.ot > 1 ? g.b.ot : '') + 'OT)' : ''}
              </td>
              {COLS.map(([k]) => gameCell(o, k))}
              <td style={{ padding: '2px 4px', whiteSpace: 'nowrap' }}>
                {gs.toFixed(1)} ·{' '}
                <span style={{ color: o.pm > 0 ? 'var(--gm-good)' : o.pm < 0 ? 'var(--gm-bad)' : undefined }}>
                  {o.pm > 0 ? '+' + o.pm : o.pm}
                </span>
              </td>
            </tr>
          );
        })
      ) : (
        <tr>
          <td colSpan={6 + COLS.length} style={{ ...muted, padding: '6px', fontStyle: 'italic' }}>
            No {po ? 'play-in or playoff ' : ''}games yet this season.
          </td>
        </tr>
      )}
    </tbody>
  );
  return (
    <div data-simulation-read-region>
      {controls}
      {calculating && (
        <p role="status" style={{ ...muted, fontSize: 12 }}>
          Calculating advanced stats…
        </p>
      )}

      {calculationError && (
        <p role="status" style={{ ...muted, fontSize: 12 }}>
          {calculationError}{' '}
          <button className="btn btn-ghost" onClick={() => setRetry(n => n + 1)}>
            Retry
          </button>
        </p>
      )}

      <h4 style={ruleH4}>
        {ccp ? 'CCP ' : ''}
        {po ? 'Playoffs ' : ''}
        {mode === 'tot' ? 'Totals' : mode === 'p36' ? 'Per 36 minutes' : 'Per game'}
      </h4>
      <Wrap>
        <thead>
          <tr>
            <TH l>Season</TH>
            <TH>Age</TH>
            <TH l>Team</TH>
            <TH l>Lg</TH>
            <TH l>Pos</TH>
            {COLS.map(([k, h, t]) => (
              <TH key={k} t={t}>
                {h}
              </TH>
            ))}
            <TH l>Awards</TH>
          </tr>
        </thead>
        <tbody>
          {lines.map(({ y, t, teams, parts, tid, pos }) => (
            <Fragment key={y}>
              {bbRow(
                's' + y,
                <>
                  {lbl(y)}
                  {titles.has(y) && (
                    <span style={{ marginLeft: 4 }}>
                      <Ring
                        size={12}
                        title={
                          'Won the ' +
                          lbl(y) +
                          ' championship' +
                          (champOf(y) ? ' with the ' + champOf(y).region + ' ' + champOf(y).name : '')
                        }
                      />
                    </span>
                  )}
                  {allStar(y) && (
                    <span title="All-Star" style={{ color: 'var(--color-neutral-500)', marginLeft: 4, fontSize: '11px' }}>
                      ★
                    </span>
                  )}
                </>,
                ageIn(y),
                teams,
                t,
                y,
                { tid, pos, teamLink: !parts.length },
              )}
              {parts.map(x =>
                bbRow('s' + y + x.team, lbl(y), ageIn(y), x.team, x.t, y, { grey: true, tid: x.tid, pos: x.pos, teamLink: true }),
              )}
            </Fragment>
          ))}
          {nYrs > 1 && bbRow('car', nYrs + ' Yr' + (nYrs === 1 ? '' : 's'), '', '', career, null, { bold: true, top: true })}
          {byTeam.length > 1 &&
            byTeam.map(x =>
              bbRow('t' + x.tid, (T[x.tid]?.abbr || '—') + ' (' + x.yrs + ' Yr' + (x.yrs === 1 ? '' : 's') + ')', '', '', x.t, null, {
                bold: true,
              }),
            )}
        </tbody>
        {lastFive}
      </Wrap>
      <p style={{ ...muted, fontSize: '11px', margin: '0 0 6px' }}>
        {ccp ? (
          'His CCP games (the development league).'
        ) : (
          <>
            Bold: led the league that season (per game with 70% of the games; percentages with 300 made field goals, 82 threes or 125 free
            throws over a full season). <Ring size={11} title="Champion" /> Won the title (on the champion’s roster at the end of the
            Finals). ★ All-Star. Awards: voting finish (MVP-4 = 4th in MVP voting; winners in bold), AS All-Star, NBA1–3 {allLeague(gm.db)},
            DEF All-Defensive, ROOK All-Rookie{po ? ', FMVP Finals MVP' : ''}.
          </>
        )}
      </p>

      <h4 style={{ ...ruleH4, marginTop: 18 }}>Scoring and plus-minus</h4>
      <Wrap>
        <thead>
          <tr>
            <TH l>Season</TH>
            <TH l>Team</TH>
            <TH>Age</TH>
            <TH>GP</TH>
            <TH>GS</TH>
            <TH>MIN</TH>
            <TH>PTS</TH>
            <TH>ORB</TH>
            <TH>DRB</TH>
            <TH>REB</TH>
            <TH>AST</TH>
            <TH>STL</TH>
            <TH>BLK</TH>
            <TH>TOV</TH>
            <TH>PF</TH>
            <TH>FG</TH>
            <TH>FG%</TH>
            <TH>3P</TH>
            <TH>3P%</TH>
            <TH>FT</TH>
            <TH>FT%</TH>
            <TH t="Plus-minus: points scored minus allowed while he was on the floor">+/-</TH>
          </tr>
        </thead>
        <tbody>
          {lines.map(({ y, t, teams }) => (
            <Fragment key={y}>{tradRow(t, lbl(y), teams, ageIn(y))}</Fragment>
          ))}
          {lines.length > 1 && tradRow(career, 'Career', '', '', true)}
        </tbody>
      </Wrap>

      <h4 style={{ ...ruleH4, marginTop: 18 }}>Shooting</h4>
      <p style={{ ...muted, fontSize: '11.5px', margin: '0 0 4px' }}>
        FG% by zone, with his share of shots from there. Green beats the league average for that zone (restricted area{' '}
        {Math.round(LEAGUE_ZONE[0] * 100)}%, paint {Math.round(LEAGUE_ZONE[1] * 100)}%, mid-range {Math.round(LEAGUE_ZONE[2] * 100)}%,
        corner 3 {Math.round(LEAGUE_ZONE[3] * 100)}%, above the break {Math.round(LEAGUE_ZONE[4] * 100)}%).
      </p>
      <Wrap>
        <thead>
          <tr>
            <TH l>Season</TH>
            <TH t="True shooting: points per shooting possession, free throws included">TS%</TH>
            <TH t="Effective FG%: threes count 1.5 field goals">eFG%</TH>
            <TH t="Share of shots that are threes">3PAr</TH>
            <TH t="Free throws per shot">FTr</TH>
            <TH>Restricted area</TH>
            <TH>Paint (non-RA)</TH>
            <TH>Mid-range</TH>
            <TH>Corner 3</TH>
            <TH>Above the break 3</TH>
          </tr>
        </thead>
        <tbody>
          {lines.map(({ y, t }) => (
            <Fragment key={y}>{shootRow(t, lbl(y))}</Fragment>
          ))}
          {lines.length > 1 && shootRow(career, 'Career', true)}
        </tbody>
      </Wrap>

      {
        <>
          <h4 style={{ ...ruleH4, marginTop: 18 }}>Advanced{po ? ' (playoffs)' : ''}</h4>
          {!ccp && lines[0]?.y < start && (
            <p style={{ ...muted, fontSize: '11.5px', margin: '0 0 4px' }}>
              Seasons before {lbl(start)} show {po ? 'assists per turnover' : 'PER and assists per turnover'} only.
            </p>
          )}
          <Wrap>
            <thead>
              <tr>
                <TH l>Season</TH>
                <TH t="Player efficiency rating (15 is average)">PER</TH>
                <TH t="Usage: share of team plays he ends while on the floor">USG%</TH>
                <TH>AST%</TH>
                <TH>TOV%</TH>
                <TH t="Assists per turnover">AST/TO</TH>
                <TH>ORB%</TH>
                <TH>DRB%</TH>
                <TH>TRB%</TH>
                <TH>STL%</TH>
                <TH>BLK%</TH>
                <TH t="Points produced per 100 possessions">ORtg</TH>
                <TH t="Points allowed per 100 possessions">DRtg</TH>
                <TH t="Offensive win shares">OWS</TH>
                <TH t="Defensive win shares">DWS</TH>
                <TH t="Win shares">WS</TH>
                <TH>WS/48</TH>
                <TH>OBPM</TH>
                <TH>DBPM</TH>
                <TH t="Box plus-minus: points per 100 over an average player">BPM</TH>
                <TH t="Value over a replacement-level player">VORP</TH>
                <TH t="Team net rating per 100 with him on the floor vs off">On/Off</TH>
                <TH t="Estimated plus-minus (estimate): box score blended with on/off, points per 100 over an average player">EPM</TH>
                <TH t="LEBRON (estimate): box prior plus luck-adjusted, regularized on/off, points per 100">LEBRON</TH>
                <TH t="DARKO (estimate): his current level from this season and recent ones, recent games weighted most, adjusted for age, points per 100">
                  DARKO
                </TH>
              </tr>
            </thead>
            <tbody>
              {lines.map(({ y, t }) => {
                const x = adv[y],
                  atr = t ? statVal(t, 'atr', mode) : NaN;
                return (
                  <tr key={y}>
                    <TD l>{lbl(y)}</TD>
                    <TD b>{A(x, 'per')}</TD>
                    <TD>{A(x, 'usgp')}</TD>
                    <TD>{A(x, 'astp')}</TD>
                    <TD>{A(x, 'tovp')}</TD>
                    <TD>{isFinite(atr) ? atr.toFixed(2) : ''}</TD>
                    <TD>{A(x, 'orbp')}</TD>
                    <TD>{A(x, 'drbp')}</TD>
                    <TD>{A(x, 'trbp')}</TD>
                    <TD>{A(x, 'stlp')}</TD>
                    <TD>{A(x, 'blkp')}</TD>
                    <TD>{A(x, 'ortg', 0)}</TD>
                    <TD>{A(x, 'drtg', 0)}</TD>
                    <TD>{A(x, 'ows')}</TD>
                    <TD>{A(x, 'dws')}</TD>
                    <TD b>{A(x, 'ws')}</TD>
                    <TD>{A(x, 'ws48', 3)}</TD>
                    <TD>{A(x, 'obpm')}</TD>
                    <TD>{A(x, 'dbpm')}</TD>
                    <TD b>{A(x, 'bpm')}</TD>
                    <TD>{A(x, 'vorp')}</TD>
                    <TD>{A(x, 'onOff100')}</TD>
                    <TD b>{A(x, 'epm')}</TD>
                    <TD b>{A(x, 'lebron')}</TD>
                    <TD b>{A(x, 'darko')}</TD>
                  </tr>
                );
              })}
            </tbody>
          </Wrap>
          {!po && !ccp && (H.gp || R.gp) ? (
            <>
              <h4 style={{ ...ruleH4, marginTop: 18 }}>This season's splits</h4>
              <Wrap>
                <thead>
                  <tr>
                    <TH l>Split</TH>
                    <TH>GP</TH>
                    <TH>MIN</TH>
                    <TH>PTS</TH>
                    <TH>REB</TH>
                    <TH>AST</TH>
                    <TH>FG%</TH>
                    <TH>3P%</TH>
                    <TH>FT%</TH>
                    <TH>TOV</TH>
                  </tr>
                </thead>
                <tbody>
                  {split(H, 'Home')}
                  {split(R, 'Road')}
                  {(p.last5 || []).length > 0 && (
                    <tr>
                      <TD l>Last {(p.last5 || []).length} games</TD>
                      <TD>{(p.last5 || []).length}</TD>
                      <TD>{f1((p.last5 || []).reduce((a: number, x: any) => a + x.min, 0) / (p.last5 || []).length)}</TD>
                      <TD b>{f1((p.last5 || []).reduce((a: number, x: any) => a + x.pts, 0) / (p.last5 || []).length)}</TD>
                      <TD>{f1((p.last5 || []).reduce((a: number, x: any) => a + x.reb, 0) / (p.last5 || []).length)}</TD>
                      <TD>{f1((p.last5 || []).reduce((a: number, x: any) => a + x.ast, 0) / (p.last5 || []).length)}</TD>
                      <TD>—</TD>
                      <TD>—</TD>
                      <TD>—</TD>
                      <TD>—</TD>
                    </tr>
                  )}
                </tbody>
              </Wrap>
            </>
          ) : null}
        </>
      }
    </div>
  );
}
