// God Mode: edit a playing style the way the NBA reports it (tendencies.ts). Usage rate as the USG% he'll have in games; where his
// shots come from as % of his shots and how he creates his jump shots as % of his jumpers, each group
// adding up to 100% (change one and the others make room in proportion); free throw rate as free throw
// attempts per 100 shots. Used by the player editor and the card editor.
import type { Game } from '../engine/Game';
import {
  CRE_TEN,
  HABIT_TEN,
  setShare,
  TEN_DESC,
  TEN_LABEL,
  tenScore,
  tenUnit,
  typShare,
  ZONE_TEN,
  type CreTen,
  type ZoneTen,
} from '../engine/tendencies';
import { naturalDunkShare, withBody } from '../engine/finishing';
import { partAt, roleOf, usageFor } from '../engine/playStyle';
import { GOD_PINK, muted, NumInput } from './kit';

// `auto`: what the game's AI would set for him (tendencies.ts targetTen: his ratings, personality, age and role),
// for the Auto button; `onAuto`, if given, runs instead of setting those numbers (the player editor hands him back to the AI).
// `onFreeze` (the player editor): a separate Freeze tendencies button that toggles p.tenLock, so the AI's monthly
// refresh leaves them alone. The numbers are editable either way.
export function TendencyEditor({
  p,
  gm,
  onTen,
  auto,
  onAuto,
  onFreeze,
}: {
  p: any;
  gm: Game;
  onTen: (ten: Record<string, number>) => void;
  auto?: () => Record<string, number>;
  onAuto?: () => void;
  onFreeze?: () => void;
}) {
  const t = p.ten || {},
    at = partAt(gm, p), // his part in games next to the teammates he has, by his usage setting
    part = at();
  const head = (txt: string) => (
    <div style={{ ...muted, fontSize: '10.5px', letterSpacing: '.08em', textTransform: 'uppercase', margin: '8px 0 2px' }}>{txt}</div>
  );
  const row = (
    key: string,
    label: string,
    v: number,
    lo: number,
    hi: number,
    set: (v: number) => void,
    suffix: string,
    note: string,
    desc?: string,
  ) => (
    <label
      key={key}
      title={desc}
      style={{
        display: 'grid',
        gridTemplateColumns: '150px auto minmax(0,1fr)',
        gap: 8,
        alignItems: 'center',
        fontSize: '13px',
        padding: '2px 0',
      }}
    >
      <span>{label}</span>
      <NumInput value={v} min={lo} max={Math.max(lo + 1, hi)} onValue={set} width={64} suffix={suffix} />
      <span style={{ ...muted, fontSize: '11.5px' }}>{note}</span>
    </label>
  );
  const share = (k: ZoneTen | CreTen) =>
    row(k, TEN_LABEL[k], Math.round(t[k] ?? 0), 0, 100, v => onTen(setShare(t, k, v)), '%', 'typical ' + typShare(k) + '%', TEN_DESC[k]);
  const total = (keys: readonly string[]) => (
    <div style={{ ...muted, fontSize: '11.5px', paddingLeft: 158 }}>
      Total {Math.round(keys.reduce((a, k) => a + (t[k] ?? 0), 0))}% · change one and the others make room
    </div>
  );
  const uLo = Math.ceil(at(2).usg),
    uHi = Math.floor(at(98).usg);
  const fLo = Math.ceil(tenUnit('ftr', 2) * 100),
    fHi = Math.floor(tenUnit('ftr', 98) * 100);
  return (
    <div>
      {onFreeze ? (
        // The player editor: two separate buttons. Auto sets them to the AI's numbers now (and unfreezes them);
        // Freeze tendencies toggles the freeze that keeps the AI's monthly steps off them.
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', margin: '2px 0 4px' }}>
          <button
            className="btn btn-secondary"
            style={{ fontSize: '12px', padding: '2px 10px' }}
            onClick={() => (onAuto ? onAuto() : auto && onTen(auto()))}
            title="Set every number to what fits him now (his ratings, personality, age and role on his team) and unfreeze them"
          >
            Auto (let the AI set them)
          </button>
          <button
            className="btn btn-secondary"
            style={{
              fontSize: '12px',
              padding: '2px 10px',
              borderColor: GOD_PINK,
              ...(p.tenLock ? { background: GOD_PINK, color: '#fff' } : { color: GOD_PINK }),
            }}
            onClick={onFreeze}
            title={p.tenLock ? 'Let the AI adjust them every month again' : 'Keep them exactly as they are: the AI stops adjusting them'}
          >
            {p.tenLock ? 'Unfreeze tendencies' : 'Freeze tendencies'}
          </button>
          <span style={{ ...muted, fontSize: '11.5px' }}>
            {p.tenLock
              ? 'Frozen: they stay as set until you unfreeze them or press Auto.'
              : 'The AI moves them toward what fits him every month, so your edits fade. Freeze them to keep them.'}
          </span>
        </div>
      ) : (
        auto && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', margin: '2px 0 4px' }}>
            <button
              className="btn btn-secondary"
              style={{ fontSize: '12px', padding: '2px 10px' }}
              onClick={() => (onAuto ? onAuto() : onTen(auto()))}
              title="Set every number to what fits him now: his ratings, personality, age and role on his team"
            >
              Auto (let the AI set them)
            </button>
            <span style={{ ...muted, fontSize: '11.5px' }}>
              What the game would pick for him from his ratings, personality, age and role.
            </span>
          </div>
        )
      )}
      {head('His role in the offense')}
      {row(
        'usage',
        'Usage rate',
        Math.round(part.usg),
        uLo,
        uHi,
        v => onTen({ ...t, usage: usageFor(at, v) }),
        '% USG',
        'typical 20% (his game and his teammates set his range: ' + uLo + '–' + uHi + ')',
        TEN_DESC.usage,
      )}
      {row(
        'dom',
        'Ball dominance',
        Math.round(t.dom ?? 50),
        2,
        98,
        v => onTen({ ...t, dom: v }),
        '/100',
        'typical 50 · how much the offense runs through him: he sets up ' +
          Math.round(part.ast) +
          '% of his teammates’ baskets (typical 15%)',
        TEN_DESC.dom,
      )}
      <div style={{ ...muted, fontSize: '11.5px', paddingLeft: 158 }}>
        Together: <b style={{ color: 'var(--color-text)' }}>{roleOf(part, t).replace(/^A /, 'a ')}</b>
      </div>
      {head('Where his shots come from (% of his shots)')}
      {ZONE_TEN.map(share)}
      {total(ZONE_TEN)}
      {head('Finishing choice (% of restricted-area attempts)')}
      {row(
        'dunk',
        TEN_LABEL.dunk,
        Math.round(t.dunk ?? naturalDunkShare(withBody(p), p.grp) * 100),
        0,
        100,
        v => onTen({ ...t, dunk: v }),
        '%',
        'about the share he dunks in an average game · less if he can’t get up there',
        TEN_DESC.dunk,
      )}
      {head('How he creates his jump shots (% of his jumpers)')}
      {CRE_TEN.map(share)}
      {total(CRE_TEN)}
      {head('Getting to the line')}
      {row(
        'ftr',
        'Free throw rate',
        Math.round(tenUnit('ftr', t.ftr ?? 50) * 100),
        fLo,
        fHi,
        v => onTen({ ...t, ftr: tenScore('ftr', v / 100) }),
        'FTA per 100 FGA',
        'typical 25',
        TEN_DESC.ftr,
      )}
      {head('Other habits (50 = neutral)')}
      {HABIT_TEN.map(k =>
        row(k, TEN_LABEL[k], Math.round(t[k] ?? 50), 2, 98, v => onTen({ ...t, [k]: v }), '', 'higher = more often', TEN_DESC[k]),
      )}
    </div>
  );
}
