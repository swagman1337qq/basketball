import type { VM } from '../vm';
import { DEPTH_POSITIONS, naturalDepthPositions } from '../depthChart';
import { Link, ratingTier } from '../kit';
import './DepthChartScreen.css';

const rankLabel = (rank: number) => (rank === 0 ? 'Starter' : rank === 1 ? '2nd' : rank === 2 ? '3rd' : rank + 1 + 'th');

export function DepthChartScreen({ vm }: { vm: VM }) {
  const { gm, s, open, potOf } = vm.ctx;
  const ids: number[] = [...new Set<number>((s.rosters[s.me] || []).filter((id: number) => gm.db.P[id]))];
  const players = ids.map(id => gm.db.P[id]);
  const starters = new Map<number, any>(
    (vm.depth || []).filter((column: any) => column.s?.id != null).map((column: any) => [column.s.id, column]),
  );
  const rows = DEPTH_POSITIONS.map(pos => {
    const starter = vm.depth?.find((column: any) => column.pos === pos)?.s;
    // Keep the assigned starter first. Other starters may also cover an alternate position.
    const backup = players.filter(p => p.id !== starter?.id && naturalDepthPositions(p.pos).includes(pos));
    return { pos, starter, entries: [starter?.id != null ? gm.db.P[starter.id] : null, ...backup] };
  });
  const ranks = Array.from({ length: Math.max(5, ...rows.map(row => row.entries.length)) }, (_, i) => i);
  const shown = new Set(rows.flatMap(row => row.entries.filter(Boolean).map(p => p.id)));
  const unplaced = players.filter(p => !shown.has(p.id));
  const name = (id: number) => (
    <Link
      pid={id}
      onClick={() => open(id)}
      style={{ display: 'inline', maxWidth: 'none', whiteSpace: 'normal', overflow: 'visible', textOverflow: 'clip' }}
    >
      {gm.db.P[id].name}
    </Link>
  );
  const identity = (p: any, note?: string) => (
    <div className="depth-chart-person">
      <span className="gm-face depth-chart-face" aria-hidden="true">
        {gm.faceEl(p.id, s.me)}
      </span>
      <div>
        <div className="depth-chart-name">
          {name(p.id)}
          {gm.db.C[p.rep] && <img className="depth-chart-flag" src={gm.flag(p.rep)} alt={gm.db.C[p.rep].n} title={gm.db.C[p.rep].n} />}
        </div>
        <div className="depth-chart-meta">
          <span>
            {p.pos} · Age {p.age}
          </span>
          <span>
            OVR <b style={{ color: ratingTier(p.ovr).color }}>{p.ovr}</b> · POT{' '}
            <b style={{ color: ratingTier(potOf(p)).color }}>{potOf(p)}</b>
          </span>
        </div>
        {note && <div className="depth-chart-note">{note}</div>}
        {p.inj && (
          <div className="depth-chart-injury">
            {p.inj.name} · {p.inj.dtd ? 'DTD' : gm.injText(p, true)}
          </div>
        )}
      </div>
    </div>
  );
  return (
    <section className="depth-chart-screen" aria-label="Depth chart">
      <div className="depth-chart-summary">
        {(vm.comp || []).map((stat: any) => (
          <div key={stat.label}>
            <div className="depth-chart-kicker">{stat.label}</div>
            <strong>{stat.value === 'NaN' ? '—' : stat.value}</strong>
            <div className="depth-chart-muted">{stat.sub}</div>
          </div>
        ))}
      </div>
      <section aria-label="Position depth">
        <header className="depth-chart-heading">
          <h3>Depth chart</h3>
          <button type="button" className="btn btn-secondary" onClick={vm.goRoster}>
            Set lineup
          </button>
        </header>
        <div className="depth-chart-scroll">
          <table className="table depth-chart-ranked" style={{ minWidth: 44 + ranks.length * 200 }}>
            <caption className="depth-chart-sr-only">Position depth in roster order, with the assigned starter first</caption>
            <thead>
              <tr>
                <th scope="col">Pos</th>
                {ranks.map(rank => (
                  <th scope="col" key={rank}>
                    {rankLabel(rank)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(row => (
                <tr key={row.pos} data-position={row.pos}>
                  <th scope="row">{row.pos}</th>
                  {ranks.map(rank => {
                    const p = row.entries[rank];
                    const assigned = p ? starters.get(p.id) : null;
                    const note = rank === 0 ? row.starter?.note : assigned ? 'Starts at ' + assigned.pos : '';
                    return (
                      <td key={rank} data-rank={rank + 1} data-player-id={p?.id} data-starter={rank === 0 && !!p}>
                        {p ? identity(p, note) : <span className="depth-chart-muted">—</span>}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!players.length && <p className="depth-chart-muted">No players on this roster.</p>}
        {unplaced.length > 0 && (
          <div className="depth-chart-unplaced">
            <h3>Other roster players</h3>
            {unplaced.map(p => (
              <div key={p.id}>{identity(p)}</div>
            ))}
          </div>
        )}
        <div className="depth-chart-legend">
          <span>
            <strong>{ids.length} unique players</strong> · Players appear at every usual position they cover
          </span>
          <span>G · PG / SG</span>
          <span>GF · SG / SF</span>
          <span>F · SF / PF</span>
          <span>FC · PF / C</span>
        </div>
        <p className="depth-chart-caption">
          Starters follow your Roster order and best fit. Depth follows roster order; an alternate-position entry does not create another
          starter or change minutes.
        </p>
      </section>
      <section className="depth-chart-roles" aria-label="Team roles">
        <h3>Roles</h3>
        <div className="depth-chart-scroll">
          <table className="table depth-chart-role-table">
            <thead>
              <tr>
                <th>Role</th>
                <th>What it means</th>
                <th className="depth-chart-number">Have</th>
                <th className="depth-chart-number">Target</th>
                <th>Status</th>
                <th>Players</th>
              </tr>
            </thead>
            <tbody>
              {(vm.roles || []).map((role: any) => (
                <tr key={role.name} data-role={role.name}>
                  <th scope="row">{role.name}</th>
                  <td className="depth-chart-muted">{role.desc}</td>
                  <td className="depth-chart-number">{role.count}</td>
                  <td className="depth-chart-number depth-chart-muted">{role.target}</td>
                  <td>
                    <span className={'depth-chart-status' + (role.status === 'Thin' ? ' depth-chart-thin' : '')}>{role.status}</span>
                  </td>
                  <td className="depth-chart-role-players">
                    {role.playerIds?.length
                      ? role.playerIds.map((id: number, index: number) => (
                          <span key={id}>
                            {index > 0 && ', '}
                            {name(id)}
                          </span>
                        ))
                      : role.players || '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="depth-chart-caption">
          Roles come from ratings, and a player can fill more than one. Each player counts once in the roster and each role.
        </p>
      </section>
    </section>
  );
}
