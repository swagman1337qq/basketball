import type { ReactNode } from 'react';
import { Link } from '../kit';
import type { VM } from '../vm';
import { SUMMER_COLUMNS, type SummerPlayerRow, type SummerSort, type SummerSortKey } from '../summerLeagueView';

export function SummerPlayerName({ vm, p, tid, children }: { vm: VM; p: any; tid: number; children?: ReactNode }) {
  return (
    <div className="sl-player-name">
      <div className="sl-player-face" aria-hidden="true">
        {vm.ctx.gm.faceEl(p.id, tid)}
      </div>
      <div className="sl-player-text">
        <Link
          pid={p.id}
          onClick={() => vm.ctx.open(p.id)}
          style={{ whiteSpace: 'normal', overflow: 'visible', maxWidth: '100%', textOverflow: 'clip' }}
        >
          {p.name}
        </Link>
        {children}
      </div>
    </div>
  );
}

export function SummerPlayerTable({
  vm,
  rows,
  sort,
  onSort,
  tid = -1,
  invite,
  label,
}: {
  vm: VM;
  rows: SummerPlayerRow[];
  sort: SummerSort;
  onSort: (key: SummerSortKey) => void;
  tid?: number;
  invite?: (id: number, on: boolean) => void;
  label: string;
}) {
  const columns: readonly (readonly [SummerSortKey, string])[] = invite ? SUMMER_COLUMNS.slice(0, 6) : SUMMER_COLUMNS;
  return (
    <div className="sl-scroll">
      <table className={'table sl-player-table' + (invite ? ' sl-invite-table' : '')} aria-label={label}>
        <colgroup>
          {columns.map(([key]) => (
            <col key={key} className={'sl-col-' + key} />
          ))}
        </colgroup>
        <thead>
          <tr className="sl-column-groups">
            <th scope="colgroup" colSpan={invite ? 5 : 6}>
              Player details
            </th>
            <th scope="colgroup" colSpan={invite ? 1 : 5}>
              {invite ? 'Invitations' : 'Summer averages'}
            </th>
          </tr>
          <tr>
            {columns.map(([key, title]) => (
              <th
                key={key}
                scope="col"
                className={'sl-field-' + key}
                aria-sort={sort.key === key ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'}
              >
                <button type="button" className="sl-sort" onClick={() => onSort(key)} title={'Sort by ' + title}>
                  {invite && key === 'name' ? 'Free agent' : title}
                  <span className="sl-sort-arrow" aria-hidden="true">
                    {sort.key === key ? (sort.dir === 1 ? '↑' : '↓') : '↕'}
                  </span>
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(row => (
            <tr key={row.id} data-player-id={row.id} className={invite && row.invited ? 'sl-mine' : undefined}>
              {columns.map(([key]) => (
                <td key={key} className={'sl-field-' + key + (sort.key === key ? ' sl-sorted' : '')}>
                  {key === 'name' ? (
                    <SummerPlayerName vm={vm} p={row.p} tid={tid} />
                  ) : key === 'status' && invite ? (
                    <button
                      type="button"
                      className={'btn ' + (row.invited ? 'btn-secondary' : 'btn-primary')}
                      onClick={() => invite(row.id, !row.invited)}
                    >
                      {row.invited ? 'Remove' : 'Invite'}
                    </button>
                  ) : row[key] == null ? (
                    '—'
                  ) : ['pts', 'reb', 'ast', 'fg'].includes(key) ? (
                    (row[key] as number).toFixed(1)
                  ) : (
                    row[key]
                  )}
                </td>
              ))}
            </tr>
          ))}
          {!rows.length && (
            <tr>
              <td className="sl-empty" colSpan={columns.length}>
                {invite ? 'No eligible free agents match this position.' : 'No players on this Summer League roster.'}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
