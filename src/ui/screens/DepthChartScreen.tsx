import { useState } from 'react';
import type { VM } from '../vm';
import { DEPTH_POSITIONS, naturalDepthPositions } from '../depthChart';
import './DepthChartScreen.css';

type Preferences = { selected: number | null; sort: 'order' | 'name' | 'ovr'; dir: number };
const PREFERENCES = new WeakMap<object, Map<number, Preferences>>();

export function DepthChartScreen({ vm }: { vm: VM }) {
  return <RolesFirstDepthChart key={vm.ctx.s.me} vm={vm} />;
}

function RolesFirstDepthChart({ vm }: { vm: VM }) {
  const { gm, s, open } = vm.ctx;
  const ids: number[] = [...new Set<number>((s.rosters[s.me] || []).filter((id: number) => gm.db.P[id]))];
  const players = ids.map(id => gm.db.P[id]);
  let clubs = PREFERENCES.get(gm.db);
  if (!clubs) PREFERENCES.set(gm.db, (clubs = new Map()));
  let remembered = clubs.get(s.me);
  if (!remembered) {
    remembered = { selected: players.find(p => naturalDepthPositions(p.pos).length > 1)?.id ?? ids[0] ?? null, sort: 'order', dir: 1 };
    clubs.set(s.me, remembered);
  }
  const preferences = remembered;
  const [selectedId, setSelectedId] = useState(preferences.selected);
  const [sort, setSort] = useState(preferences.sort);
  const [dir, setDir] = useState(preferences.dir);
  const starters = new Map<number, any>(
    (vm.depth || []).filter((column: any) => column.s?.id != null).map((column: any) => [column.s.id, column]),
  );
  const selected = players.find(p => p.id === selectedId) || players[0];
  const ordered =
    sort === 'order' ? players : players.slice().sort((a, b) => dir * (sort === 'name' ? a.name.localeCompare(b.name) : a.ovr - b.ovr));
  const choose = (id: number) => {
    preferences.selected = id;
    setSelectedId(id);
  };
  const sortBy = (field: 'name' | 'ovr') => {
    const direction = sort === field ? -dir : field === 'name' ? 1 : -1;
    preferences.sort = field;
    preferences.dir = direction;
    setSort(field);
    setDir(direction);
  };
  const arrow = (field: 'name' | 'ovr') => (sort === field ? (dir === 1 ? ' ↑' : ' ↓') : '');
  const sortDirection = (field: 'name' | 'ovr'): 'ascending' | 'descending' | undefined =>
    sort === field ? (dir === 1 ? 'ascending' : 'descending') : undefined;
  const name = (id: number) => (
    <button type="button" className="depth-chart-name" onClick={() => open(id)}>
      {gm.db.P[id].name}
    </button>
  );
  const face = (id: number) => (
    <span className="gm-face depth-chart-face" aria-hidden="true">
      {gm.faceEl(id, s.me)}
    </span>
  );
  const identity = (p: any) => (
    <div className="depth-chart-person">
      {face(p.id)}
      <div>
        {name(p.id)}
        {gm.db.C[p.rep] && <img className="depth-chart-flag" src={gm.flag(p.rep)} alt={gm.db.C[p.rep].n} title={gm.db.C[p.rep].n} />}
        {p.inj && (
          <div className="depth-chart-injury">
            {p.inj.name} · {p.inj.dtd ? 'DTD' : gm.injText(p, true)}
          </div>
        )}
      </div>
    </div>
  );
  const coverage = (p: any) =>
    naturalDepthPositions(p.pos).map(pos => (
      <span className="depth-chart-position" key={pos}>
        {pos}
      </span>
    ));
  const countAt = (pos: string) => players.filter(p => naturalDepthPositions(p.pos).some(spot => spot === pos)).length;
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
      <div className="depth-chart-legend">
        <span>
          <strong>{ids.length} unique players</strong> · Coverage can span multiple positions
        </span>
        <span>G · PG / SG</span>
        <span>GF · SG / SF</span>
        <span>F · SF / PF</span>
        <span>FC · PF / C</span>
      </div>
      {selected && (
        <div className="depth-chart-focus" aria-live="polite" aria-label="Selected player coverage">
          {identity(selected)}
          <span className="depth-chart-muted">
            {selected.pos} · {selected.ovr} OVR · {starters.has(selected.id) ? 'Starts at ' + starters.get(selected.id).pos : 'Bench'}
          </span>
          <div className="depth-chart-covers">Can cover {coverage(selected)}</div>
          <button type="button" className="btn btn-secondary" onClick={() => open(selected.id)}>
            Open profile
          </button>
        </div>
      )}
      <section className="depth-chart-starters" aria-label="Starting five">
        {(vm.depth || []).map((column: any) => (
          <div key={column.pos} className="depth-chart-starter" data-starter-position={column.pos} data-player-id={column.s.id}>
            <div className="depth-chart-kicker">{column.pos} · Starter</div>
            {column.s.id != null ? (
              <>
                <span className="gm-face depth-chart-face" aria-hidden="true">
                  {column.s.face}
                </span>
                {name(column.s.id)}
                <span className="depth-chart-muted">
                  {column.s.pos} · {column.s.ovr} OVR
                </span>
                <span className="depth-chart-note">{column.s.note || '\u00a0'}</span>
              </>
            ) : (
              <span className="depth-chart-muted">No starter</span>
            )}
          </div>
        ))}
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
          Roles come from ratings, and a player can fill more than one. Starting assignments follow your Roster order and best fit; coverage
          does not change a player’s listed position.
        </p>
      </section>
      <section aria-label="Position coverage">
        <header className="depth-chart-heading">
          <h3>Depth chart</h3>
          <button type="button" className="btn btn-secondary" onClick={vm.goRoster}>
            Set lineup
          </button>
        </header>
        <div className="depth-chart-scroll">
          <table className="table depth-chart-matrix">
            <thead>
              <tr>
                <th aria-sort={sortDirection('name')}>
                  <button type="button" onClick={() => sortBy('name')}>
                    Player{arrow('name')}
                  </button>
                </th>
                <th>Listed</th>
                <th className="depth-chart-number" aria-sort={sortDirection('ovr')}>
                  <button type="button" onClick={() => sortBy('ovr')}>
                    OVR{arrow('ovr')}
                  </button>
                </th>
                {DEPTH_POSITIONS.map(pos => (
                  <th className="depth-chart-position-heading" key={pos}>
                    {pos}
                    <span>{countAt(pos)} can cover</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ordered.map(p => (
                <tr key={p.id} data-player-id={p.id} data-selected={selected?.id === p.id}>
                  <td className="depth-chart-player-cell">
                    {identity(p)}
                    {starters.get(p.id)?.s.note && <div className="depth-chart-note">{starters.get(p.id).s.note}</div>}
                  </td>
                  <td>{p.pos}</td>
                  <td className="depth-chart-number">{p.ovr}</td>
                  {DEPTH_POSITIONS.map(pos => {
                    const starter = starters.get(p.id)?.pos === pos,
                      fits = naturalDepthPositions(p.pos).includes(pos);
                    return (
                      <td key={pos} className="depth-chart-fit" data-position={pos}>
                        {fits || starter ? (
                          <button
                            type="button"
                            className={'depth-chart-fit-button' + (starter ? ' depth-chart-fit-starter' : '')}
                            aria-label={p.name + ' at ' + pos + (starter ? ', starter' : ', cover')}
                            aria-pressed={selected?.id === p.id}
                            onClick={() => choose(p.id)}
                          >
                            {starter ? 'Starter' : 'Cover'}
                          </button>
                        ) : (
                          <span className="depth-chart-muted">—</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
              {!players.length && (
                <tr>
                  <td colSpan={8} className="depth-chart-muted">
                    No players on this roster.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <p className="depth-chart-caption">
          Starter = assigned spot · Cover = another usual spot · — = not a usual spot. Each player counts once in the roster and role
          totals.
        </p>
      </section>
    </section>
  );
}
