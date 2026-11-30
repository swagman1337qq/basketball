import { useMemo, useState, type MouseEvent } from 'react';
import { usePaged } from '../kit';
import type { VM } from '../vm';
import { byLast } from '../sortable';
import { useScoutSelect } from '../ScoutSelect';
import './ShortlistScreen.css';

type SortKey = 'name' | 'team' | 'pos' | 'age' | 'ovr' | 'pot' | 'money';
type Sort = [SortKey, 1 | -1];
type Preferences = { key: number; pick: string; sorts: Map<string, Sort> };
const PREFERENCES = new WeakMap<object, Map<number, Preferences>>();
let nextKey = 0;

export function ShortlistScreen({ vm }: { vm: VM }) {
  const { gm, s } = vm.ctx;
  let clubs = PREFERENCES.get(gm.db);
  if (!clubs) PREFERENCES.set(gm.db, (clubs = new Map()));
  let remembered = clubs.get(s.me);
  if (!remembered) clubs.set(s.me, (remembered = { key: nextKey++, pick: '', sorts: new Map() }));
  return <ShortlistView key={remembered.key} vm={vm} remembered={remembered} />;
}

type Undo =
  | { kind: 'category'; list: { id: string; name: string; ids: number[] }; index: number }
  | { kind: 'player'; listId: string; pid: number; index: number; name: string };

function ShortlistView({ vm, remembered }: { vm: VM; remembered: Preferences }) {
  const [pick, setPick0] = useState(remembered.pick);
  const [creating, setCreating] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [undo, setUndo] = useState<Undo | null>(null);
  const lists: any[] = vm.shortlists || [];
  const current = lists.find(list => list.id === pick) || lists[0];
  const setPick = (id: string) => {
    remembered.pick = id;
    setPick0(id);
    setConfirmDelete(false);
  };
  const undoLast = () => {
    if (!undo) return;
    vm.ctx.gm.setState(st => {
      if (undo.kind === 'category') {
        if (st.lists.some(list => list.id === undo.list.id)) return null;
        const restored = st.lists.slice();
        restored.splice(Math.min(undo.index, restored.length), 0, { ...undo.list, ids: undo.list.ids.slice() });
        return { lists: restored };
      }
      return {
        lists: st.lists.map(list => {
          if (list.id !== undo.listId || list.ids.includes(undo.pid)) return list;
          const ids = list.ids.slice();
          ids.splice(Math.min(undo.index, ids.length), 0, undo.pid);
          return { ...list, ids };
        }),
      };
    });
    if (undo.kind === 'category') setPick(undo.list.id);
    setUndo(null);
  };
  const removePlayer = (row: any, event: MouseEvent) => {
    const list = vm.ctx.s.lists.find(list => list.id === current.id);
    setUndo({ kind: 'player', listId: current.id, pid: row.id, index: list?.ids.indexOf(row.id) ?? 0, name: row.name });
    row.remove(event);
  };
  return (
    <section className="shortlist-screen" aria-label="Player shortlist">
      <div className="shortlist-toolbar">
        <label className="shortlist-category">
          Category
          <select
            className="input"
            aria-label="Shortlist category"
            value={current?.id ?? ''}
            onChange={event => setPick(event.target.value)}
            disabled={!lists.length}
          >
            {!lists.length && <option value="">No categories yet</option>}
            {lists.map(list => (
              <option key={list.id} value={list.id}>
                {list.name} ({list.rows.length})
              </option>
            ))}
          </select>
        </label>
        <div className="shortlist-category-actions">
          {!!current && (
            <button type="button" className="btn btn-ghost" onClick={() => setConfirmDelete(true)}>
              Delete category
            </button>
          )}
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => setCreating(!creating)}
            aria-expanded={creating}
            aria-controls="shortlist-create"
          >
            {creating ? 'Cancel new category' : '+ New category'}
          </button>
        </div>
      </div>
      {creating && (
        <form
          id="shortlist-create"
          className="shortlist-create"
          onSubmit={event => {
            event.preventDefault();
            if (vm.noNewList) return;
            vm.addList();
            const created = vm.ctx.gm.state.lists.at(-1);
            if (created) setPick(created.id);
            setCreating(false);
          }}
        >
          <input
            className="input"
            aria-label="New category name"
            value={vm.newList}
            onChange={vm.onNewList}
            placeholder="New category, e.g. Only if under $3M"
            autoFocus
          />
          <button type="submit" className="btn btn-primary" disabled={vm.noNewList}>
            Add category
          </button>
        </form>
      )}
      {confirmDelete && current && (
        <div className="shortlist-confirm" role="alertdialog" aria-label="Delete shortlist category">
          <span>
            Delete “{current.name}” and remove its {current.rows.length} players from this category?
          </span>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              const index = vm.ctx.s.lists.findIndex(list => list.id === current.id);
              const list = vm.ctx.s.lists[index];
              if (list) setUndo({ kind: 'category', list: { ...list, ids: list.ids.slice() }, index });
              current.del();
              setPick('');
            }}
          >
            Delete category
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => setConfirmDelete(false)}>
            Cancel
          </button>
        </div>
      )}
      {current ? (
        <ListTable key={current.id} vm={vm} list={current} remembered={remembered} onRemove={removePlayer} />
      ) : (
        <p className="shortlist-empty">No categories yet. Create a category, then add players from their profiles.</p>
      )}
      {!!undo && (
        <div className="shortlist-undo" role="status">
          <span>{undo.kind === 'category' ? 'Category deleted.' : undo.name + ' removed from this category.'}</span>
          <button type="button" className="btn btn-ghost" onClick={undoLast}>
            Undo
          </button>
        </div>
      )}
    </section>
  );
}

function ListTable({
  vm,
  list,
  remembered,
  onRemove,
}: {
  vm: VM;
  list: any;
  remembered: Preferences;
  onRemove: (row: any, event: MouseEvent) => void;
}) {
  const [sort, setSort] = useState<Sort>(remembered.sorts.get(list.id) ?? ['name', 1]);
  const rows: any[] = list.rows || [];
  const value = (row: any, key: SortKey): string | number | null => {
    if (key === 'name') return byLast(vm.ctx.gm.db.P[row.id] || row);
    if (key === 'money') return row.moneySort;
    return row[key];
  };
  const sorted = useMemo(
    () =>
      rows.slice().sort((a, b) => {
        const x = value(a, sort[0]),
          y = value(b, sort[0]);
        if (x == null) return y == null ? 0 : 1;
        if (y == null) return -1;
        return (
          (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), undefined, { numeric: true })) *
          sort[1]
        );
      }),
    [rows, sort, vm.ctx.gm.db],
  );
  const sc = useScoutSelect(
    vm,
    sorted.map(row => row.id),
    true,
  );
  const pg = usePaged(sorted, 'players', 25, sort.join(':'));
  const head = (key: SortKey, label: string, numeric = false) => (
    <th
      key={key}
      scope="col"
      className={numeric ? 'shortlist-number' : undefined}
      aria-sort={sort[0] === key ? (sort[1] === 1 ? 'ascending' : 'descending') : 'none'}
    >
      <button
        type="button"
        onClick={() => {
          const next: Sort = [key, sort[0] === key ? (sort[1] === 1 ? -1 : 1) : ['age', 'ovr', 'pot', 'money'].includes(key) ? -1 : 1];
          remembered.sorts.set(list.id, next);
          setSort(next);
        }}
      >
        {label}
        {sort[0] === key ? (sort[1] === 1 ? ' ↑' : ' ↓') : ''}
      </button>
    </th>
  );
  return (
    <>
      <div className="shortlist-selection">
        <span>{sc.count ? sc.count + ' selected' : rows.length + (rows.length === 1 ? ' player' : ' players')}</span>
        <div className="shortlist-selection-actions">
          {sc.count ? (
            <>
              <button type="button" className="btn btn-primary" onClick={sc.openScout}>
                Assign scout
              </button>
              <button type="button" className="btn btn-ghost" onClick={sc.openList}>
                Add to category
              </button>
              <button type="button" className="btn btn-ghost" onClick={sc.clear}>
                Clear
              </button>
            </>
          ) : (
            <span className="shortlist-hint">Click names for profiles · Select players for scouting</span>
          )}
        </div>
      </div>
      {sc.Menu()}
      {!!sc.message && (
        <p className="shortlist-status" role="status">
          {sc.message}
        </p>
      )}
      <div className="shortlist-table-scroll" role="region" aria-label={list.name + ' players'}>
        <table className="table shortlist-table" aria-label="Shortlisted players">
          <thead>
            <tr>
              {sc.head()}
              {head('name', 'Player')}
              {head('team', 'Team')}
              {head('pos', 'Position')}
              {head('age', 'Age', true)}
              {head('ovr', 'OVR', true)}
              {head('pot', 'POT', true)}
              {head('money', 'Contract / ask', true)}
              <th scope="col" aria-label="Remove player"></th>
            </tr>
          </thead>
          <tbody>
            {pg.rows.map(row => (
              <tr
                key={row.id}
                {...sc.row(row.id)}
                data-shortlist-player={row.id}
                className={sc.isSel(row.id) ? 'shortlist-selected' : undefined}
              >
                {sc.cell(row.id)}
                <td className="shortlist-name-cell">
                  <div className="shortlist-player">
                    <img src={row.flag} alt={row.cname} className="shortlist-flag" />
                    <button type="button" className="shortlist-player-link hv4" data-pid={row.id} onClick={row.open}>
                      {row.name}
                    </button>
                  </div>
                  {vm.ctx.s.scoutAssign?.[row.id] && <div className="shortlist-following">Following · {vm.ctx.s.scoutAssign[row.id]}</div>}
                </td>
                <td>
                  <button type="button" className="shortlist-player-link hv4" onClick={row.openT}>
                    {row.team}
                  </button>
                </td>
                <td>{row.pos}</td>
                <td className="shortlist-number">{row.age}</td>
                <td className="shortlist-number" style={{ color: row.tone, fontWeight: 600 }}>
                  {row.ovr}
                </td>
                <td className="shortlist-number" style={{ color: row.ptone }}>
                  {row.pot}
                </td>
                <td className="shortlist-number shortlist-contract">
                  {row.money}
                  {row.contractEnd != null && <span className="shortlist-hint"> · {row.contractEnd}</span>}
                </td>
                <td className="shortlist-remove-cell">
                  <button
                    type="button"
                    className="btn btn-ghost shortlist-remove"
                    aria-label={'Remove ' + row.name + ' from ' + list.name}
                    onClick={event => onRemove(row, event)}
                  >
                    ×
                  </button>
                </td>
              </tr>
            ))}
            {!rows.length && (
              <tr>
                <td colSpan={9} className="shortlist-empty">
                  Nobody here yet. Add players from their profiles or another player list.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {pg.pager}
    </>
  );
}
