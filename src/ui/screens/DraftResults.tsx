import { useEffect, useState } from 'react';
import type { VM } from '../vm';
import { teamWash } from '../teamTint';
import { draftResultPreferences, draftResultRows, type DraftResultKey as Key, type DraftResultSort } from '../draftDesk';

export function DraftResults({ vm }: { vm: VM }) {
  const { gm, s } = vm.ctx;
  const remembered = draftResultPreferences(gm.db, s.dClass);
  const [query, setQuery] = useState(remembered.query);
  const [sort, setSort] = useState<DraftResultSort>(remembered.sort);
  useEffect(() => {
    remembered.query = query;
    remembered.sort = sort;
  }, [remembered, query, sort]);
  const all = vm.dr.order || [];
  const rows = draftResultRows(all, query, sort);
  const headings: [Key, string][] = [
    ['n', 'Pick'],
    ['team', 'Team'],
    ['who', 'Player'],
    ['pos', 'Pos'],
    ['age', 'Age'],
    ['ovr', 'OVR'],
    ['pot', 'POT'],
  ];
  return (
    <section className="draft-results" aria-label="Draft results and pick order">
      <div className="draft-controls-slot">
        <div className="draft-table-controls">
          <div className="draft-results-heading">
            <h2>{s.phase === 'draft' || all.some((p: any) => p.pid) ? 'Draft results' : 'Projected pick order'}</h2>
            <span className="draft-muted">
              {all.filter((p: any) => p.pid).length} of {all.length} selected
            </span>
          </div>
          <label className="draft-results-search">
            Search results
            <input className="input" value={query} onChange={e => setQuery(e.target.value)} placeholder="Team, player or pick" />
          </label>
        </div>
      </div>
      <div className="draft-table-wrap draft-results-wrap">
        <table className="table draft-results-table" aria-label="Draft results">
          <thead>
            <tr>
              {headings.map(([key, label]) => (
                <th key={key} aria-sort={sort[0] === key ? (sort[1] > 0 ? 'ascending' : 'descending') : 'none'}>
                  <button
                    type="button"
                    onClick={() => setSort(prev => [key, prev[0] === key ? -prev[1] : key === 'ovr' || key === 'pot' ? -1 : 1])}
                  >
                    {label}
                    {sort[0] === key ? (sort[1] > 0 ? ' ↑' : ' ↓') : ''}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((pick: any) => (
              <tr
                key={pick.n}
                data-pick-number={pick.n}
                data-on-clock={!!pick.onClock}
                data-user-pick={!!pick.mine}
                aria-current={pick.onClock ? 'step' : undefined}
                style={pick.mine ? { background: teamWash(pick.primaryColor) } : undefined}
              >
                <td title={'Overall pick #' + pick.n}>
                  {pick.n > s.teams.length ? 2 : 1}-{((pick.n - 1) % s.teams.length) + 1}
                </td>
                <td>
                  <div className="draft-result-team">
                    {pick.logo}
                    <button type="button" className="btn btn-ghost" onClick={pick.openT} title={pick.team}>
                      {pick.abbr}
                    </button>
                  </div>
                  {pick.via && <small className="draft-muted">{pick.via}</small>}
                </td>
                <td>
                  {pick.pid ? (
                    <div className="draft-result-player">
                      <span className="draft-result-face">{gm.faceEl(pick.pid, pick.tid)}</span>
                      <div>
                        <button type="button" className="btn btn-ghost" onClick={pick.openP} data-pid={pick.pid}>
                          {pick.who}
                        </button>
                        <small className="draft-muted">{gm.db.P[pick.pid]?.from?.team || ''}</small>
                        {pick.canTrade && (
                          <button type="button" className="btn btn-ghost draft-result-trade" onClick={pick.tradePick}>
                            {pick.tradeLbl}
                          </button>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="draft-result-actions">
                      {pick.onClock && <strong>{pick.mine ? 'Your pick' : 'On the clock'}</strong>}
                      {pick.canSim && (
                        <button type="button" className="btn btn-secondary" onClick={pick.simTo}>
                          Sim to pick
                        </button>
                      )}
                      {pick.canTrade && (
                        <>
                          <button type="button" className="btn btn-secondary" onClick={pick.tradePick}>
                            {pick.mine ? 'Trade away pick' : 'Trade for pick'}
                          </button>
                          <button type="button" className="btn btn-ghost" onClick={pick.proposeTrade}>
                            Propose trade
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </td>
                <td>{pick.pos || '—'}</td>
                <td>{pick.age ?? '—'}</td>
                <td>{pick.ovr ?? '—'}</td>
                <td>{pick.pot ?? '—'}</td>
              </tr>
            ))}
            {!rows.length && (
              <tr>
                <td colSpan={7}>No picks match this search.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="draft-board-note">
        Your remaining picks:{' '}
        {all
          .filter((p: any) => p.mine && !p.pid)
          .map((p: any) => '#' + p.n)
          .join(' · ') || 'None'}
        . Sim to pick stops at your turn.
      </p>
    </section>
  );
}
