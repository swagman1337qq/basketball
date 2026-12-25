import { fmtMoney } from '../../engine/capModel';
import { teamRating } from '../../engine/ratings';
import { cloneElement, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { VM } from '../vm';
import { useSort } from '../sortable';
import { ExpYear, godBtn } from '../kit';
import { CapBar } from '../CapBar';
import { capLines, describeContract, nums, teamSalary } from '../../engine/cba';
import { parseCmp } from '../SearchFilter';
import type { TradeText } from './TradeNameLinks';
import { tradeAssetTabs, type AssetTab } from '../tradeAssetTabs';
import { tradeContractTerm, tradePlayerSortKeys } from '../tradePlayerColumns';
import './TradeBoard.css';

const FITS: Record<string, string[]> = {
  PG: ['PG', 'G'],
  SG: ['SG', 'G', 'GF'],
  SF: ['SF', 'GF', 'F'],
  PF: ['PF', 'F', 'FC'],
  C: ['C', 'FC'],
};
// Only the paired, visible asset lists need row measurements. Changes in selected assets do not
// remeasure the rosters; width, text, filtering, ordering and tab changes do. Nothing is stored in a save.
function useTradeAlignment(contentKey: string) {
  const root = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    let frame = 0,
      width = -1,
      fontSize = '';
    const align = () => {
      frame = 0;
      el.querySelectorAll<HTMLElement>('[data-trade-aligned]').forEach(node => {
        node.style.minHeight = '';
        node.style.height = '';
        delete node.dataset.tradeAligned;
      });
      const teams = Array.from(el.querySelectorAll<HTMLElement>('.trade-board-team-section'));
      if (teams.length !== 2 || Math.abs(teams[0].getBoundingClientRect().top - teams[1].getBoundingClientRect().top) > 1) return;
      const equal = (nodes: (HTMLElement | null | undefined)[]) => {
        const visible = nodes.filter((node): node is HTMLElement => !!node?.getClientRects().length);
        if (visible.length !== 2) return;
        const height = Math.ceil(Math.max(...visible.map(node => node.getBoundingClientRect().height)));
        for (const node of visible) {
          if (node.tagName === 'TR') node.style.height = height + 'px';
          else node.style.minHeight = height + 'px';
          node.dataset.tradeAligned = 'true';
        }
      };
      for (const selector of ['.trade-board-team', '.trade-board-asset-tabs', '.trade-board-roster-toolbar', '.trade-board-filter-panel'])
        equal(teams.map(team => team.querySelector<HTMLElement>(selector)));
      const lists = teams.map(team => Array.from(team.querySelectorAll<HTMLElement>('.trade-board-table tbody tr')));
      for (let i = 0; i < Math.max(...lists.map(rows => rows.length)); i++) equal(lists.map(rows => rows[i]));
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(align);
    };
    const observer = new ResizeObserver(entries => {
      const nextWidth = entries[0]?.contentRect.width;
      const nextFontSize = getComputedStyle(el).fontSize;
      if (nextWidth !== width || nextFontSize !== fontSize) {
        width = nextWidth;
        fontSize = nextFontSize;
        schedule();
      }
    });
    observer.observe(el);
    el.addEventListener('toggle', schedule, true);
    document.fonts?.addEventListener('loadingdone', schedule);
    schedule();
    return () => {
      observer.disconnect();
      el.removeEventListener('toggle', schedule, true);
      document.fonts?.removeEventListener('loadingdone', schedule);
      cancelAnimationFrame(frame);
    };
  }, [contentKey]);
  return root;
}

function PositionFilter({ value, set, rows }: { value: string; set: (value: string) => void; rows: any[] }) {
  return (
    <div className="trade-board-filters" role="group" aria-label="Filter by position">
      {['All', 'PG', 'SG', 'SF', 'PF', 'C'].map(pos => (
        <button
          key={pos}
          type="button"
          className={value === pos ? 'btn btn-primary' : 'btn btn-ghost'}
          aria-pressed={value === pos}
          onClick={() => set(pos)}
        >
          {pos}{' '}
          <span className="trade-board-muted">{pos === 'All' ? rows.length : rows.filter(p => FITS[pos].includes(p.pos)).length}</span>
        </button>
      ))}
    </div>
  );
}

function PlayerTable({
  rows,
  vm,
  label,
  sort,
  tid,
  showPortraits,
  emptyMessage = 'No players selected.',
}: {
  rows: any[];
  vm: VM;
  label: string;
  sort?: ReturnType<typeof useSort<any>>;
  tid: number;
  showPortraits: boolean;
  emptyMessage?: string;
}) {
  const { gm, s } = vm.ctx;
  const firstSeason = gm.Y + (s.phase === 'fa' ? 1 : 0);
  const head = (key: string, label: string, align: 'left' | 'right' = 'left') =>
    sort ? (
      cloneElement(sort.head(key, label, align), {
        tabIndex: 0,
        'aria-label': 'Sort by ' + label,
        onKeyDown: (event: React.KeyboardEvent<HTMLTableCellElement>) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            event.currentTarget.click();
          }
        },
      })
    ) : (
      <th className={align === 'right' ? 'trade-board-number' : undefined}>{label}</th>
    );
  return (
    <div className="trade-board-table-wrap">
      <table className="table trade-board-table" aria-label={label}>
        <colgroup>
          <col className="trade-board-check-col" />
          <col className="trade-board-check-col" />
          <col className="trade-board-player-col" />
          <col className="trade-board-position-col" />
          <col className="trade-board-age-col" />
          <col className="trade-board-rating-col" />
          <col className="trade-board-rating-col" />
          <col className="trade-board-salary-col" />
          <col className="trade-board-length-col" />
        </colgroup>
        <thead>
          <tr>
            <th aria-label="Selected" />
            <th aria-label="Exclude" title="Excluded from AI trade searches">
              X
            </th>
            {head('name', 'Player')}
            {head('pos', 'Pos')}
            {head('age', 'Age', 'right')}
            {head('ovr', 'OVR', 'right')}
            {head('pot', 'POT', 'right')}
            {head('salary', 'Contract $', 'right')}
            {head('length', 'Contract length', 'right')}
          </tr>
        </thead>
        <tbody>
          {rows.map(p => {
            const term = tradeContractTerm(p, firstSeason);
            return (
              <tr
                key={p.id}
                data-player-id={p.id}
                data-excluded={p.excluded || undefined}
                onClick={p.toggle}
                className={p.mark ? 'trade-board-selected' : undefined}
              >
                <td>
                  <input
                    type="checkbox"
                    aria-label={'Select ' + p.name}
                    checked={!!p.mark}
                    disabled={p.excluded}
                    onClick={e => e.stopPropagation()}
                    onChange={p.toggle}
                  />
                </td>
                <td onClick={e => e.stopPropagation()}>
                  <input type="checkbox" aria-label={'Exclude ' + p.name} checked={!!p.excluded} onChange={p.exclude} />
                </td>
                <td>
                  <div className="trade-board-player">
                    {showPortraits && <div className="trade-board-face">{gm.faceEl(p.id, tid)}</div>}
                    <div className="trade-board-player-text">
                      <button
                        className="trade-board-name"
                        type="button"
                        title={p.name + ': open his profile'}
                        onClick={e => {
                          e.stopPropagation();
                          p.open();
                        }}
                      >
                        {p.name}
                      </button>
                      {p.injTag && <span className="trade-board-injury"> · {p.injTag}</span>}
                      {p.hold && (
                        <span className="trade-board-sub" title={p.hold.text}>
                          {p.hold.short}
                        </span>
                      )}
                    </div>
                  </div>
                </td>
                <td data-label="Pos">{p.pos || '—'}</td>
                <td data-label="Age" className="trade-board-number">
                  {p.age ?? '—'}
                </td>
                <td data-label="OVR" className="trade-board-number" style={{ color: p.tone, fontWeight: 600 }}>
                  {p.ovr ?? '—'}
                </td>
                <td data-label="POT" className="trade-board-number" style={{ color: p.ptone }}>
                  {p.pot ?? '—'}
                </td>
                <td data-label="Contract $" className="trade-board-number" title={describeContract(gm, p)}>
                  {p.contract}
                </td>
                <td data-label="Contract length" className="trade-board-number" title={describeContract(gm, p)}>
                  <span>
                    {term.end == null && (p.ctype === 'tenDay' || p.ctype === 'hardship') ? (
                      <ExpYear y={gm.Y} cur={gm.Y} label={term.label} />
                    ) : (
                      term.label
                    )}
                  </span>
                  {term.end != null && (
                    <span className="trade-board-sub">
                      Through <ExpYear y={term.end} cur={gm.Y} />
                    </span>
                  )}
                  {(p.ctype === 'hardship' || p.ctype === 'twoWay' || p.ctype === 'ex10' || p.ext || p.opt) && (
                    <span className="trade-board-sub">
                      {[
                        p.ctype === 'hardship' ? 'Hardship' : p.ctype === 'twoWay' ? 'Two-way' : p.ctype === 'ex10' ? 'Exhibit 10' : '',
                        p.ext ? 'Includes ' + p.ext.yrs + '-year ext.' : '',
                        p.opt ? (p.opt.kind === 'player' ? 'PO' : 'TO') : '',
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {!rows.length && <p className="trade-board-empty">{emptyMessage}</p>}
    </div>
  );
}

function PickTable({ rows, vm, text, incoming = false }: { rows: any[]; vm: VM; text: TradeText; incoming?: boolean }) {
  return (
    <div className="trade-board-picks">
      {rows.map(k => (
        <div
          className={'trade-board-pick' + (k.mark ? ' trade-board-selected' : '')}
          key={k.id}
          data-pick-id={k.id}
          data-excluded={k.excluded || undefined}
          onClick={k.toggle}
        >
          <input
            type="checkbox"
            aria-label={'Select ' + k.label}
            checked={!!k.mark}
            disabled={k.excluded || k.locked}
            onClick={e => e.stopPropagation()}
            onChange={k.toggle || (() => {})}
          />
          <input
            type="checkbox"
            aria-label={'Exclude ' + k.label}
            checked={!!k.excluded}
            onClick={e => e.stopPropagation()}
            onChange={k.exclude}
          />
          <div className="trade-board-pick-text">
            <span style={{ fontStyle: k.swap ? 'italic' : undefined }}>{text(k.label)}</span>
            <span className="trade-board-sub">{text(k.proj)}</span>
            {k.note && (
              <span className="trade-board-sub">
                {text(k.note)}
                {k.locked && ' It can’t be traded until that’s settled.'}
              </span>
            )}
          </div>
          {k.prot && !incoming && (
            <select
              className="input"
              aria-label={'Protection for ' + k.label}
              value={k.prot.v}
              onClick={e => e.stopPropagation()}
              onChange={k.prot.set}
              title="If the pick lands inside the protection, its team keeps it and it rolls over (twice, then unprotected)."
            >
              {vm.protOpts.map(([value, label]: any) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          )}
        </div>
      ))}
    </div>
  );
}

export function TradeBoard({ vm, advice, text }: { vm: VM; advice: ReactNode; text: TradeText }) {
  const { gm, s } = vm.ctx;
  const firstSeason = gm.Y + (s.phase === 'fa' ? 1 : 0);
  const sortKeys = useMemo(() => tradePlayerSortKeys(firstSeason), [firstSeason]);
  const remembered = tradeAssetTabs(gm.db);
  const assetId = useId();
  const mine = useSort<any>(vm.tMine || [], sortKeys, ['name', 1]),
    theirs = useSort<any>(vm.tTheirs || [], sortKeys, ['name', 1]);
  const [assetMine, setAssetMine] = useState<AssetTab>(remembered.mine),
    [assetTheirs, setAssetTheirs] = useState<AssetTab>(remembered.theirs);
  const [posMine, setPosMine] = useState('All'),
    [posTheirs, setPosTheirs] = useState('All');
  const [ageMine, setAgeMine] = useState(''),
    [ageTheirs, setAgeTheirs] = useState('');
  const [qMine, setQMine] = useState(''),
    [qTheirs, setQTheirs] = useState('');
  const teamOptions = vm.teamOptions || [];
  const cycle = (direction: number) => {
    const i = teamOptions.findIndex((t: any) => String(t.value) === String(vm.tTid));
    if (teamOptions.length)
      vm.pickTeam({ target: { value: teamOptions[(i + direction + teamOptions.length) % teamOptions.length].value } });
  };
  const sides = [
    {
      key: 'mine',
      tid: s.me,
      logo: vm.myLogoTr,
      title: vm.myName,
      asset: assetMine,
      setAsset: (asset: AssetTab) => {
        remembered.mine = asset;
        setAssetMine(asset);
      },
      sort: mine,
      pos: posMine,
      setPos: setPosMine,
      age: ageMine,
      setAge: setAgeMine,
      q: qMine,
      setQ: setQMine,
      picks: vm.tMinePicks || [],
      taken: vm.tMineTaken,
      incoming: theirs.rows.filter(p => p.mark),
      incomingPicks: (vm.tTheirPicks || []).filter(k => k.mark),
      salary: vm.tr.in,
      out: vm.tr.out,
    },
    {
      key: 'theirs',
      tid: s.tTid,
      logo: vm.theirLogo,
      title: s.teams[s.tTid].region + ' ' + s.teams[s.tTid].name,
      asset: assetTheirs,
      setAsset: (asset: AssetTab) => {
        remembered.theirs = asset;
        setAssetTheirs(asset);
      },
      sort: theirs,
      pos: posTheirs,
      setPos: setPosTheirs,
      age: ageTheirs,
      setAge: setAgeTheirs,
      q: qTheirs,
      setQ: setQTheirs,
      picks: vm.tTheirPicks || [],
      taken: vm.tTheirTaken,
      incoming: mine.rows.filter(p => p.mark),
      incomingPicks: (vm.tMinePicks || []).filter(k => k.mark),
      salary: vm.tr.out,
      out: vm.tr.in,
    },
  ].map(side => {
    const ageTest = parseCmp(side.age.replace(/[–—]/g, '-'));
    const ageRows = side.sort.rows.filter(p => typeof ageTest !== 'function' || ageTest(p.age));
    const fold = (v: string) =>
      v
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();
    return {
      ...side,
      ageRows,
      ageInvalid: ageTest === 'bad',
      filtered: side.pos !== 'All' || !!side.age.trim() || !!side.q.trim(),
      visible: ageRows.filter(p => (side.pos === 'All' || FITS[side.pos].includes(p.pos)) && fold(p.name).includes(fold(side.q.trim()))),
    };
  });
  const boardRef = useTradeAlignment(
    sides
      .map(
        side =>
          side.asset +
          ':' +
          side.visible
            .map(p =>
              [p.id, p.name, p.pos, p.age, p.ovr, p.pot, p.injTag, p.hold?.short, p.contract, p.exp, p.ctype, p.ext?.yrs, p.opt?.kind].join(
                '|',
              ),
            )
            .join(';'),
      )
      .join('/'),
  );
  const N = nums(gm);
  const capMarks: [string, number][] = [['Floor', N.FLOOR], ...capLines(gm).map(([label, v]): [string, number] => [label, v])];
  return (
    <section className="trade-board" aria-label="Trade builder" ref={boardRef}>
      <div className="trade-board-cap">
        <CapBar gm={gm} s={s} tid={s.me} delta={vm.tr.delta} compact style={{ marginBottom: 5 }} />
        <div className="trade-board-cap-legend">
          {capMarks.map(([label, amount]) => (
            <span key={label}>
              {label} {fmtMoney(amount)}
            </span>
          ))}
        </div>
      </div>
      <div className="trade-board-partner" aria-label="Choose trade partner">
        <span className="trade-board-muted">Trade with</span>
        <button className="btn btn-ghost" type="button" aria-label="Previous team" onClick={() => cycle(-1)}>
          ‹
        </button>
        <select className="input" aria-label="Trade partner" value={vm.tTid} onChange={vm.pickTeam}>
          {teamOptions.map((t: any) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>
        <button className="btn btn-ghost" type="button" aria-label="Next team" onClick={() => cycle(1)}>
          ›
        </button>
      </div>
      <div className="trade-board-workspace">
        <div className="trade-board-rosters">
          {sides.map(side => (
            <section className="trade-board-team-section" key={side.key} aria-label={side.title + ' roster and picks'}>
              <header className="trade-board-team">
                <span className="trade-board-logo" aria-hidden="true">
                  {side.logo}
                </span>
                <h3>{text(side.title)}</h3>
              </header>
              <div className="trade-board-asset-tabs" role="tablist" aria-label={side.title + ' assets'}>
                {(['players', 'picks'] as const).map(asset => (
                  <button
                    key={asset}
                    type="button"
                    role="tab"
                    id={assetId + '-' + side.key + '-' + asset + '-tab'}
                    aria-controls={assetId + '-' + side.key + '-' + asset}
                    aria-selected={side.asset === asset}
                    tabIndex={side.asset === asset ? 0 : -1}
                    className={side.asset === asset ? 'btn btn-primary' : 'btn btn-ghost'}
                    onClick={() => side.setAsset(asset)}
                    onKeyDown={event => {
                      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
                      event.preventDefault();
                      const next =
                        event.key === 'Home' ? 'players' : event.key === 'End' ? 'picks' : asset === 'players' ? 'picks' : 'players';
                      side.setAsset(next);
                      document.getElementById(assetId + '-' + side.key + '-' + next + '-tab')?.focus();
                    }}
                  >
                    {asset === 'players' ? 'Players (' + side.sort.rows.length + ')' : 'Picks & swaps (' + side.picks.length + ')'}
                  </button>
                ))}
              </div>
              <div className="trade-board-asset-columns">
                <section
                  className="trade-board-roster"
                  role="tabpanel"
                  id={assetId + '-' + side.key + '-players'}
                  aria-labelledby={assetId + '-' + side.key + '-players-tab'}
                  hidden={side.asset !== 'players'}
                >
                  <div className="trade-board-roster-toolbar">
                    <input
                      className="input trade-board-search"
                      aria-label={side.title + ' search players'}
                      placeholder="Search players"
                      value={side.q}
                      onChange={e => side.setQ(e.target.value)}
                    />
                    <span className="trade-board-muted">
                      {side.filtered ? side.visible.length + ' / ' : ''}
                      {side.sort.rows.length} players · {side.sort.rows.filter(p => p.excluded).length} excluded
                    </span>
                  </div>
                  <details className="trade-board-filter-panel">
                    <summary>Filters{side.filtered ? ' · active' : ''}</summary>
                    <div className="trade-board-roster-filters">
                      <div className="trade-board-position-filter">
                        <span>Position</span>
                        <PositionFilter value={side.pos} set={side.setPos} rows={side.ageRows} />
                      </div>
                      <label className="trade-board-age-filter">
                        <span>Age</span>
                        <input
                          className="input"
                          aria-label={side.title + ' age filter'}
                          value={side.age}
                          placeholder="e.g. <=25"
                          aria-invalid={side.ageInvalid || undefined}
                          title="Age: 25, <=25, >=30 or 20-28"
                          onChange={e => side.setAge(e.target.value)}
                        />
                      </label>
                      {side.filtered && (
                        <button
                          className="btn btn-ghost trade-board-clear-filters"
                          type="button"
                          onClick={() => {
                            side.setPos('All');
                            side.setAge('');
                            side.setQ('');
                          }}
                        >
                          Clear filters
                        </button>
                      )}
                    </div>
                  </details>
                  <PlayerTable
                    rows={side.visible}
                    sort={side.sort}
                    vm={vm}
                    tid={side.tid}
                    showPortraits={side.asset === 'players'}
                    label={side.title + ' roster'}
                    emptyMessage="No players match these filters."
                  />
                </section>
                <section
                  className="trade-board-pick-section"
                  role="tabpanel"
                  id={assetId + '-' + side.key + '-picks'}
                  aria-labelledby={assetId + '-' + side.key + '-picks-tab'}
                  hidden={side.asset !== 'picks'}
                >
                  <div className="trade-board-section-title">
                    <strong>Draft picks & swaps</strong>
                    <span title="The second checkbox excludes the asset from AI trade searches">X = exclude</span>
                  </div>
                  <PickTable rows={side.picks} vm={vm} text={text} />
                  {side.taken && <p className="trade-board-muted">{side.taken}</p>}
                </section>
              </div>
              <footer className="trade-board-side-footer">
                <span>
                  Sending {side.sort.rows.filter(p => p.mark).length} players · {side.out}
                </span>
                <span className="trade-board-muted">
                  {side.sort.rows.filter(p => p.excluded).length + side.picks.filter(k => k.excluded).length} excluded
                </span>
                {side.key === 'theirs' && (
                  <button className="btn btn-ghost" type="button" onClick={vm.viewTradeTeam}>
                    View roster
                  </button>
                )}
              </footer>
            </section>
          ))}
        </div>
        <aside className="trade-board-sidebar" aria-label="Trade summary">
          <div className="trade-board-packages">
            {sides.map(side => {
              const outgoing = side.sort.rows.filter(p => p.mark).map(p => p.id),
                roster = s.rosters[side.tid] || [];
              const afterIds = [...roster.filter(id => !outgoing.includes(id)), ...side.incoming.map(p => p.id)];
              const before = teamRating(gm.db.P, roster),
                after = teamRating(gm.db.P, afterIds);
              const pay =
                teamSalary(gm, s, side.tid) -
                outgoing.reduce((sum, id) => sum + gm.capHit(gm.db.P[id]), 0) +
                side.incoming.reduce((sum, p) => sum + gm.capHit(p), 0);
              return (
                <section className="trade-board-incoming" key={side.key} aria-label={side.title + ' incoming assets'}>
                  <h3>{text(side.title)} receive:</h3>
                  <ul className="trade-board-summary-assets">
                    {side.incoming.map(p => {
                      const term = tradeContractTerm(p, firstSeason);
                      return (
                        <li key={p.id} data-player-id={p.id}>
                          <div>
                            <button type="button" className="trade-board-name" onClick={p.open}>
                              {p.name}
                            </button>
                            <span className="trade-board-sub">
                              {p.contract} /{' '}
                              {term.end != null ? (
                                <ExpYear y={term.end} cur={gm.Y} />
                              ) : p.ctype === 'tenDay' || p.ctype === 'hardship' ? (
                                <ExpYear y={gm.Y} cur={gm.Y} label={term.label} />
                              ) : (
                                term.label
                              )}
                            </span>
                          </div>
                          <button
                            className="btn btn-ghost trade-board-remove"
                            type="button"
                            aria-label={'Remove ' + p.name}
                            onClick={p.toggle}
                          >
                            ×
                          </button>
                        </li>
                      );
                    })}
                    {side.incomingPicks.map(k => (
                      <li key={k.id}>
                        <span>{text(k.label)}</span>
                        <button
                          className="btn btn-ghost trade-board-remove"
                          type="button"
                          aria-label={'Remove ' + k.label}
                          onClick={k.toggle}
                        >
                          ×
                        </button>
                      </li>
                    ))}
                  </ul>
                  {!side.incoming.length && !side.incomingPicks.length && <p className="trade-board-empty">No assets selected.</p>}
                  <div className="trade-board-summary-finances">
                    <div>
                      <span>Total salary</span>
                      <strong>{side.salary}</strong>
                    </div>
                    <div>
                      <span>Payroll after trade</span>
                      <strong>{fmtMoney(pay)}</strong>
                    </div>
                    <div>
                      <span>Salary cap</span>
                      <span>{fmtMoney(gm.CAP)}</span>
                    </div>
                  </div>
                  <details className="trade-board-impact">
                    <summary>Team impact</summary>
                    <div className="trade-board-impact-row">
                      <span>Team overall</span>
                      <span>
                        {Math.round(before)} →{' '}
                        <strong style={{ color: after >= before ? 'var(--gm-good)' : 'var(--gm-bad)' }}>{Math.round(after)}</strong>
                      </span>
                    </div>
                  </details>
                </section>
              );
            })}
          </div>
          <div className="trade-board-review">
            <div className="trade-board-checks">
              <div>
                <span>Salary rule</span>
                <strong style={{ color: vm.tr.salColor }}>{text(vm.tr.sal)}</strong>
              </div>
              <div>
                <span>Roster limits</span>
                <strong style={{ color: vm.tr.rosColor }}>{text(vm.tr.ros)}</strong>
              </div>
            </div>
            {vm.tr.match.length > 0 && (
              <div className="trade-board-match">
                <h4>How the salaries match</h4>
                {vm.tr.match.map(m => (
                  <div key={m.tid}>
                    <b>{s.teams[m.tid].abbr}</b>
                    <ul>
                      {m.lines.map((l, i) => (
                        <li key={i}>{l}</li>
                      ))}
                      {m.cap && <li className="trade-board-match-cap">{m.cap}</li>}
                    </ul>
                  </div>
                ))}
              </div>
            )}
            {vm.tr.hasMsg && (
              <div role="status" className="trade-board-message">
                {text(vm.tr.msg)}
              </div>
            )}
            <div className="trade-board-actions">
              <div className="trade-board-action-row" aria-label="Trade proposal actions">
                <button className="btn btn-primary" type="button" onClick={vm.propose} disabled={vm.tr.cantPropose}>
                  Propose trade
                </button>
                <button className="btn btn-secondary trade-board-balance" type="button" onClick={vm.balance} disabled={vm.tr.cantBalance}>
                  Ask for Counter
                </button>
                <button className="btn btn-ghost" type="button" onClick={vm.clearTrade}>
                  Clear
                </button>
              </div>
              <div className="trade-board-action-row" aria-label="Trade shopping and advice actions">
                <button className="btn btn-secondary" type="button" onClick={vm.shopOffers} disabled={!vm.canShop}>
                  Shop around league
                </button>
                <button className="btn btn-ghost" type="button" onClick={vm.tr.askAdvice} disabled={vm.tr.cantBalance}>
                  {s.tAdvice ? 'Hide advice' : 'Ask for advice'}
                </button>
                {!!vm.tr.god && (
                  <button
                    className="btn btn-secondary trade-board-force"
                    type="button"
                    onClick={vm.forceAccept}
                    disabled={vm.tr.cantForce}
                    style={godBtn}
                  >
                    ⚡ Force accept
                  </button>
                )}
              </div>
            </div>
            <section className="trade-board-direction" aria-label="Team priorities">
              <h4>Team priorities · {text(vm.tr.stratName)}</h4>
              <p>{text(vm.tr.stratDesc)}</p>
              <div className="trade-board-appetite" aria-hidden="true">
                <span style={{ left: vm.tr.meter }} />
              </div>
              <div className="trade-board-appetite-labels">
                <span>Decline</span>
                <span>Accept</span>
              </div>
              <p className="trade-board-verdict" role="status">
                {text(vm.tr.verdict)}
              </p>
            </section>
            {advice}
          </div>
        </aside>
      </div>
    </section>
  );
}
