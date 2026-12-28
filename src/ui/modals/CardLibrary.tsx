// God Mode card library: player cards you can build from scratch (a blank template), fill from any
// player, edit field by field with a live overall and badges, save, download, and apply to a
// player. Cards are shared by every league (db/cards.ts); the ready-made ones are ordinary editable cards.
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { cardLib, cardsVersion, loadCards, setCardLib, subscribeCards } from '../../db/cards';
import type { VM } from '../vm';
import { Combo, CountryPicker, FtInInput, muted, NumInput, ruleH4 } from '../kit';
import {
  applyCard,
  BLANK_CARD,
  CARD_FORMAT,
  cardUndoSnapshot,
  exportCard,
  modernCard,
  restoreCardUndo,
  withDefense,
} from '../../engine/playerCard';
import { badgesOf, ovrExact } from '../../engine/ratings';
import { TRAITS } from '../../engine/traits';
import { TendencyEditor } from '../TendencyEditor';
import { targetTen } from '../../engine/tendencies';
import { cardChoices } from '../cardChoices';

// The card's ratings in three blocks, like a scouting sheet.
const BLOCKS: [string, [string, string][]][] = [
  [
    'Physical',
    [
      ['hgt', 'Height'],
      ['stre', 'Strength'],
      ['spd', 'Speed'],
      ['acc', 'Acceleration'],
      ['jmp', 'Jumping'],
      ['endu', 'Endurance'],
    ],
  ],
  [
    'Technical',
    [
      ['ins', 'Inside'],
      ['dnk', 'Dunks'],
      ['lay', 'Layups'],
      ['ft', 'Free throws'],
      ['fg', 'Mid-range'],
      ['tp', 'Three-pointers'],
      ['drb', 'Dribbling'],
      ['pss', 'Passing'],
      ['reb', 'Rebounding'],
      ['box', 'Boxing out'],
      ['pdef', 'Perimeter defense'],
      ['idef', 'Interior defense'],
      ['blk', 'Blocks'],
      ['stl', 'Steals'],
    ],
  ],
  [
    'Mental',
    [
      ['oiq', 'Offensive IQ'],
      ['diq', 'Defensive IQ'],
      ['feel', 'Feel'],
      ['poise', 'Poise'],
      ['work', 'Work ethic'],
    ],
  ],
];
const POS = ['PG', 'SG', 'G', 'GF', 'SF', 'F', 'PF', 'FC', 'C'];
const GRP: Record<string, string> = { PG: 'G', SG: 'G', G: 'G', GF: 'W', SF: 'W', F: 'W', PF: 'B', FC: 'B', C: 'B' };
const MOTS = ['Winning', 'Money', 'Fame', 'Loyalty', 'Playing time'];
const inchesOf = (h: string) => {
  const m = String(h || '').match(/(\d+)\D+(\d+)/);
  return m ? +m[1] * 12 + +m[2] : 78;
};
const fmtH = (i: number) => Math.floor(i / 12) + '′' + (i % 12) + '″';
const clone = (x: any) => JSON.parse(JSON.stringify(x));
const newId = () => 'c' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36);

// The library: shared by every league in this browser (db/cards.ts). Applying a card copies its build (never
// the name or bio: playerCard.ts applyCard) onto a player in this league only; editing or deleting a card never changes a player.
export function cardsOf(_s?: any): { id: string; card: any }[] {
  return cardLib();
}

// Everyone in the league (rosters, free agents, overseas, prospects), for "New card from any player".
let OPTS: { key: number; list: any[] } | null = null;
export const playerOpts = (gm: any, s: any) => {
  const key = (s.gv || 0) * 1000 + s.day;
  if (OPTS && OPTS.key === key) return OPTS.list;
  const tidOf: Record<number, string> = {};
  Object.keys(s.rosters).forEach(t => s.rosters[t].forEach((id: number) => (tidOf[id] = s.teams[+t].abbr)));
  const list = (Object.values(gm.db.P) as any[])
    .filter(q => q.r && !q.gone && !q.retired)
    .sort((a, b) => b.ovr - a.ovr)
    .map(q => ({ v: q.name, sub: q.pos + ' · ' + (tidOf[q.id] || (q.cls ? 'Class of ' + q.cls : 'FA')) + ' · ' + q.ovr, id: q.id }));
  OPTS = { key, list };
  return list;
};

export function CardLibrary({ vm, p }: { vm: VM; p: any | null }) {
  useSyncExternalStore(subscribeCards, cardsVersion);
  useEffect(() => {
    loadCards();
  }, []);
  const { gm, s } = vm.ctx,
    C = gm.db.C,
    lib = cardsOf(s);
  const choices = useMemo(() => cardChoices(lib), [lib]),
    allChoices = [...choices.ready, ...choices.saved];
  const [who, setWho] = useState(''),
    [sel, setSel] = useState(''),
    [choice, setChoice] = useState(''),
    [draft, setDraft] = useState<any>(null),
    [msg, setMsg] = useState(''),
    [paste, setPaste] = useState('');
  const saveLib = (next: { id: string; card: any }[]) => {
    setCardLib(next);
  };
  const undo = p && s.cardUndo && s.cardUndo.pid === p.id ? s.cardUndo : null;
  const say = (m: string) => setMsg(m);

  const apply = (card: any, label: string) => {
    if (!p) return say('✗ Pick a player to apply it to first.');
    const before = cardUndoSnapshot(p),
      err = applyCard(p, card, C);
    if (err) return say('✗ ' + err);
    gm.resetFace(p.id);
    gm.setState(st => ({ gv: (st.gv || 0) + 1, cardUndo: { pid: p.id, prev: before } }));
    gm.enforceRetirement();
    say('✓ Applied ' + label + ' to this player: ' + p.name + ', ' + p.ovr + ' overall / ' + p.pot + ' potential.');
  };
  const open = (id: string, card: any, key = 'saved:' + id) => {
    setSel(id);
    setChoice(key);
    setDraft(withDefense(clone(card)));
    setMsg('');
  };
  const saveDraft = () => {
    if (!draft) return;
    const label = draft.label || draft.name || 'Untitled card',
      i = lib.findIndex(x => x.id === sel);
    const next =
      i >= 0
        ? lib.map(x => (x.id === sel ? { id: sel, card: { ...clone(draft), label } } : x))
        : [...lib, { id: sel || newId(), card: { ...clone(draft), label } }];
    saveLib(next);
    const savedId = i >= 0 ? sel : next[next.length - 1].id;
    setSel(savedId);
    setChoice('saved:' + savedId);
    say('✓ Saved “' + label + '”.');
  };
  const download = (card: any) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(card, null, 2)], { type: 'application/json' }));
    a.download = String(card.label || card.name || 'card').replace(/[^\w]+/g, '_') + '.json';
    a.click();
  };
  const importText = (t: string, from: string) => {
    try {
      const c = JSON.parse(t);
      if (!c?.r) return say('✗ That isn’t a player card (it needs his ratings, "r").');
      open(newId(), { ...modernCard(c), label: c.label || c.name || from });
      say('Opened ' + from + ' as a new card: edit it, then Save or Apply.');
    } catch {
      say('✗ That isn’t valid JSON.');
    }
  };

  // Live preview of the draft: overall and badges from its ratings.
  const prev = draft
    ? (() => {
        const q: any = {
          r: draft.r,
          pos: draft.pos || 'SF',
          posLock: true,
          home: draft.home,
          grp: GRP[draft.pos] || 'W',
          hgt: draft.hgt,
          wing: draft.wing,
          pers: draft.pers || {},
          intg: draft.intg || {},
        };
        return { ovr: Math.round(ovrExact(q)), badges: badgesOf(q) };
      })()
    : null;
  const set = (f: (d: any) => void) =>
    setDraft((d: any) => {
      const n = clone(d);
      f(n);
      return n;
    });
  const grid = { display: 'grid', gridTemplateColumns: '130px minmax(0,1fr)', gap: '6px 10px', alignItems: 'center' } as const;
  const rgrid = { display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(150px,1fr))', gap: '6px 12px' } as const;

  return (
    <>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
        <select
          className="input"
          aria-label="Player card"
          value={allChoices.find(x => x.key === choice)?.key || allChoices.find(x => x.savedId === sel)?.key || ''}
          onChange={e => {
            const x = allChoices.find(c => c.key === e.target.value);
            if (x) {
              open(x.savedId || newId(), x.card, x.key);
              if (!x.savedId) say('Opened the current ready-made card. Save to keep a separate copy.');
            }
          }}
          style={{ width: 'auto', maxWidth: 'min(440px, 100%)' }}
        >
          <option value="">Choose a card…</option>
          <optgroup label="Ready-made cards · current">
            {choices.ready.map(x => (
              <option key={x.key} value={x.key}>
                {x.title}
              </option>
            ))}
          </optgroup>
          {choices.saved.length > 0 && (
            <optgroup label="Your saved cards">
              {choices.saved.map(x => (
                <option key={x.key} value={x.key}>
                  {x.title}
                </option>
              ))}
            </optgroup>
          )}
        </select>
        <button
          className="btn btn-secondary"
          style={{ fontSize: '12px' }}
          onClick={() => {
            open(newId(), clone(BLANK_CARD));
            say('New blank card: fill it in, then Save or Apply.');
          }}
        >
          New blank card
        </button>
        {p && (
          <button
            className="btn btn-secondary"
            style={{ fontSize: '12px' }}
            onClick={() => {
              open(newId(), { ...exportCard(p), label: p.name });
              say('Filled a new card from ' + p.name + '. Edit it, then Save.');
            }}
            title="A new card with this player’s current build"
          >
            New card from {p.name}
          </button>
        )}
        <Combo
          value={who}
          options={playerOpts(gm, s)}
          placeholder="New card from any player…"
          width={220}
          onChange={setWho}
          onPick={o => {
            const q = gm.db.P[(o as any).id];
            setWho('');
            if (q) {
              open(newId(), { ...exportCard(q), label: q.name });
              say('Filled a new card from ' + q.name + '. Edit it, then Save or Apply.');
            }
          }}
        />
        <label className="btn btn-ghost" style={{ fontSize: '12px', cursor: 'pointer' }}>
          Import file…
          <input
            type="file"
            accept=".json,application/json"
            style={{ display: 'none' }}
            onChange={async e => {
              const f = e.target.files?.[0];
              if (f) importText(await f.text(), f.name.replace(/\.json$/, ''));
              e.target.value = '';
            }}
          />
        </label>
        {undo && (
          <button
            className="btn btn-ghost"
            style={{ fontSize: '12px' }}
            onClick={() => {
              restoreCardUndo(p, undo.prev, C);
              gm.resetFace(p.id);
              gm.setState(st => ({ gv: (st.gv || 0) + 1, cardUndo: null }));
              say('Undone: ' + p.name + ' is back to his old build.');
            }}
          >
            Undo last apply
          </button>
        )}
      </div>
      <textarea
        className="input"
        value={paste}
        onChange={e => setPaste(e.target.value)}
        placeholder="…or paste a card’s JSON here"
        rows={paste ? 5 : 1}
        style={{ width: '100%', marginTop: 6, fontFamily: 'monospace', fontSize: '11.5px' }}
      />
      {paste.trim() && (
        <button
          className="btn btn-secondary"
          style={{ fontSize: '12px', marginTop: 4 }}
          onClick={() => {
            importText(paste, 'Pasted card');
            setPaste('');
          }}
        >
          Open pasted card
        </button>
      )}
      {msg && (
        <div
          style={{
            fontSize: '12px',
            marginTop: 4,
            color: msg.startsWith('✗') ? 'var(--gm-bad)' : msg.startsWith('✓') ? 'var(--gm-good)' : undefined,
          }}
        >
          {msg}
          {p && msg.startsWith('✓ Applied') && s.screen === 'cards' && (
            <>
              {' '}
              ·{' '}
              <button
                className="hv4"
                onClick={() => vm.ctx.open(p.id)}
                style={{ all: 'unset', cursor: 'pointer', color: 'var(--color-accent-700)' }}
              >
                open his profile →
              </button>
            </>
          )}
        </div>
      )}

      {draft && prev && (
        <div className="card" style={{ padding: '10px 12px', marginTop: 10, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', gap: 10, alignItems: 'baseline', flexWrap: 'wrap' }}>
            <input
              className="input"
              value={draft.label ?? ''}
              placeholder="Card name (e.g. Rookie Luka)"
              onChange={e =>
                set(d => {
                  d.label = e.target.value;
                })
              }
              style={{ flex: 1, minWidth: 160, fontWeight: 600 }}
            />
            <span style={{ fontSize: '13px' }}>
              Overall <b style={{ color: vm.ctx.tone(prev.ovr) }}>{prev.ovr}</b> · Potential{' '}
              <b>{Math.max(prev.ovr, draft.pot ?? prev.ovr)}</b>
            </span>
          </div>
          <div style={{ fontSize: '12px', ...muted }}>
            {prev.badges.length
              ? 'Badges: ' + prev.badges.map(b => b.name + ' (' + b.tierName + ')').join(', ')
              : 'No badges at these ratings.'}
          </div>

          <div style={grid}>
            <span style={muted}>Name</span>
            <span style={{ display: 'flex', gap: 6 }}>
              <input
                className="input"
                value={draft.first ?? ''}
                placeholder="First"
                onChange={e =>
                  set(d => {
                    d.first = e.target.value;
                    d.name = (d.first + ' ' + (d.last || '')).trim();
                  })
                }
                style={{ flex: 1, minWidth: 0 }}
              />
              <input
                className="input"
                value={draft.last ?? ''}
                placeholder="Last"
                onChange={e =>
                  set(d => {
                    d.last = e.target.value;
                    d.name = ((d.first || '') + ' ' + d.last).trim();
                  })
                }
                style={{ flex: 1, minWidth: 0 }}
              />
            </span>
            <span style={muted}>Position · age</span>
            <span style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <select
                className="input"
                value={draft.pos || 'SF'}
                onChange={e =>
                  set(d => {
                    d.pos = e.target.value;
                  })
                }
                style={{ width: 'auto' }}
              >
                {POS.map(x => (
                  <option key={x}>{x}</option>
                ))}
              </select>
              <NumInput
                value={draft.age ?? 19}
                min={15}
                max={45}
                onValue={v =>
                  set(d => {
                    d.age = v;
                    delete d.dob;
                  })
                }
                width={70}
                suffix="years"
              />
            </span>
            <span style={muted}>Height · weight</span>
            <span style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
              <FtInInput
                inches={inchesOf(draft.hgt)}
                min={66}
                max={91}
                onValue={v =>
                  set(d => {
                    d.hgt = fmtH(v);
                  })
                }
              />
              <NumInput
                value={draft.wt ?? 210}
                min={150}
                max={320}
                onValue={v =>
                  set(d => {
                    d.wt = v;
                  })
                }
                width={70}
                suffix="lb"
              />
            </span>
            <span style={muted}>Wingspan</span>
            <span style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <FtInInput
                inches={draft.wing ?? inchesOf(draft.hgt) + 4}
                min={inchesOf(draft.hgt) - 8}
                max={inchesOf(draft.hgt) + 14}
                onValue={v =>
                  set(d => {
                    d.wing = v;
                  })
                }
              />
              <span style={{ ...muted, fontSize: '12px' }}>
                {((draft.wing ?? inchesOf(draft.hgt) + 4) - inchesOf(draft.hgt) >= 0 ? '+' : '') +
                  ((draft.wing ?? inchesOf(draft.hgt) + 4) - inchesOf(draft.hgt))}
                ″ vs height
              </span>
            </span>
            <span style={muted}>Country · city</span>
            <span style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
              <CountryPicker
                C={C}
                value={draft.rep || 'US'}
                onPick={c =>
                  set(d => {
                    d.rep = c;
                    d.born = c;
                    d.raised = c;
                    d.her = c;
                    delete d.heritage;
                    if (c !== 'US') delete d.state;
                  })
                }
                width={170}
              />
              <input
                className="input"
                value={draft.city ?? ''}
                placeholder="City"
                onChange={e =>
                  set(d => {
                    d.city = e.target.value;
                  })
                }
                style={{ flex: 1, minWidth: 100 }}
              />
            </span>
          </div>

          <label style={{ display: 'flex', gap: 10, alignItems: 'center', fontSize: '13px' }}>
            <b>Potential</b>
            <NumInput
              value={draft.pot ?? 60}
              min={1}
              max={100}
              onValue={v =>
                set(d => {
                  d.pot = v;
                })
              }
              width={66}
            />
            <span style={{ ...muted, fontSize: '12px' }}>
              his true potential: the highest overall he can ever reach (it never changes on its own)
            </span>
          </label>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(210px,1fr))', gap: 12 }}>
            {BLOCKS.map(([title, rows]) => (
              <div key={title} style={{ border: '1px solid var(--color-divider)', borderRadius: 'var(--radius-md)', padding: '8px 10px' }}>
                <div
                  style={{
                    fontWeight: 700,
                    fontSize: '12px',
                    letterSpacing: '.08em',
                    textTransform: 'uppercase',
                    marginBottom: 6,
                    color: 'var(--color-accent-700)',
                  }}
                >
                  {title}
                </div>
                {rows.map(([k, label]) => {
                  const v =
                    k === 'feel' || k === 'poise'
                      ? (draft.intg?.[k] ?? 50)
                      : k === 'work'
                        ? (draft.pers?.work ?? 50)
                        : (draft.r?.[k] ?? 50);
                  const setV = (x: number) =>
                    set(d => {
                      if (k === 'feel' || k === 'poise') d.intg = { ...(d.intg || {}), [k]: x };
                      else if (k === 'work') d.pers = { ...(d.pers || {}), work: x };
                      else d.r = { ...(d.r || {}), [k]: x };
                    });
                  return (
                    <label
                      key={k}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 8,
                        fontSize: '13px',
                        padding: '2px 0',
                      }}
                    >
                      <span>{label}</span>
                      <NumInput value={v} min={1} max={99} onValue={setV} width={66} />
                    </label>
                  );
                })}
              </div>
            ))}
          </div>

          <div style={{ fontWeight: 600, fontSize: '12.5px' }}>Personality</div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
            <select
              className="input"
              value={draft.pers?.mot || 'Winning'}
              onChange={e =>
                set(d => {
                  d.pers = { ...(d.pers || {}), mot: e.target.value };
                })
              }
              style={{ width: 'auto' }}
              title="What he wants most"
            >
              {MOTS.map(m => (
                <option key={m}>{m}</option>
              ))}
            </select>
            {TRAITS.map(t => {
              const on = !!draft.pers?.[t.k];
              return (
                <button
                  key={t.k}
                  title={t.desc}
                  className={on ? 'btn btn-primary' : 'btn btn-ghost'}
                  style={{ fontSize: '11.5px', padding: '2px 8px' }}
                  onClick={() =>
                    set(d => {
                      d.pers = { ...(d.pers || {}), [t.k]: !on };
                    })
                  }
                >
                  {on ? '✓ ' : ''}
                  {t.label}
                </button>
              );
            })}
          </div>

          <CardStyle gm={gm} draft={draft} set={set} />

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button
              className="btn btn-primary"
              style={{ fontSize: '12px' }}
              disabled={!p}
              title={p ? '' : 'Pick a player above first'}
              onClick={() => apply(draft, '“' + (draft.label || draft.name || 'this card') + '”')}
            >
              {p ? 'Apply to ' + p.name : 'Pick a player to apply to'}
            </button>
            <button className="btn btn-secondary" style={{ fontSize: '12px' }} onClick={saveDraft}>
              Save card
            </button>
            <button
              className="btn btn-ghost"
              style={{ fontSize: '12px' }}
              onClick={() => {
                const id = newId();
                saveLib([...lib, { id, card: { ...clone(draft), label: (draft.label || draft.name || 'Card') + ' (copy)' } }]);
                open(id, { ...draft, label: (draft.label || draft.name || 'Card') + ' (copy)' });
                say('✓ Duplicated.');
              }}
            >
              Duplicate
            </button>
            <button className="btn btn-ghost" style={{ fontSize: '12px' }} onClick={() => download({ ...draft, card: CARD_FORMAT })}>
              Download
            </button>
            <button
              className="btn btn-ghost"
              style={{ fontSize: '12px' }}
              onClick={() => {
                navigator.clipboard?.writeText(JSON.stringify(draft, null, 2)).then(
                  () => say('✓ Copied the card’s JSON.'),
                  () => say('✗ Couldn’t copy; use Download.'),
                );
              }}
            >
              Copy JSON
            </button>
            {lib.some(x => x.id === sel) && (
              <button
                className="btn btn-ghost"
                style={{ fontSize: '12px', color: 'var(--gm-bad)' }}
                onClick={() => {
                  if (!confirm('Delete this card?')) return;
                  saveLib(lib.filter(x => x.id !== sel));
                  setDraft(null);
                  setSel('');
                  setChoice('');
                  say('Deleted.');
                }}
              >
                Delete
              </button>
            )}
            <button
              className="btn btn-ghost"
              style={{ fontSize: '12px' }}
              onClick={() => {
                setDraft(null);
                setSel('');
                setChoice('');
              }}
            >
              Close
            </button>
          </div>
        </div>
      )}
      <p style={{ ...muted, fontSize: '11.5px' }}>
        A card is a build: ratings, shot tendencies, height, weight, wingspan, position, potential, personality and intangibles. Applying
        one gives the player that build and nothing else: he keeps his own name, age, hometown, country, heritage and face, and his team,
        contract, stats and history; his overall comes from the ratings. A card’s name and bio are just its label. Edits aren’t kept until
        you press Save card.
      </p>
    </>
  );
}

// The card's playing style, edited like a player's (TendencyEditor): usage rate, his shots by zone and how
// he creates his jumpers (each adding up to 100%), free throw rate. Shown on a stand-in player built from
// the card, so usage reads in USG% for these ratings; older cards (0–100 scores) show the mix they play.
// Cards without an authored style use the generic targets; explicit preferences stay anchored as skills and age change.
function cardPlayer(draft: any) {
  const q: any = {
    id: 0,
    pos: draft.pos || 'SF',
    posLock: true,
    home: draft.home,
    grp: GRP[draft.pos] || 'W',
    age: draft.age ?? 25,
    r: { ...(draft.r || {}) },
    hgt: draft.hgt,
    wing: draft.wing,
    pers: { ...(draft.pers || {}) },
    intg: { ...(draft.intg || {}) },
  };
  q.ovr = Math.round(ovrExact(q));
  q.pot = Math.max(q.ovr, draft.pot ?? q.ovr);
  applyCard(q, { card: draft.card, r: q.r, ten: draft.ten, tend: draft.tend }, {});
  return q;
}
function CardStyle({ gm, draft, set }: { gm: any; draft: any; set: (f: (d: any) => void) => void }) {
  const q = cardPlayer(draft),
    own = !!draft.ten || !!draft.tend;
  return (
    <div style={{ border: '1px solid var(--color-divider)', borderRadius: 'var(--radius-md)', padding: '8px 10px' }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap', marginBottom: 2 }}>
        <span
          style={{
            fontWeight: 700,
            fontSize: '12px',
            letterSpacing: '.08em',
            textTransform: 'uppercase',
            color: 'var(--color-accent-700)',
          }}
        >
          Playing style
        </span>
        <span style={{ ...muted, fontSize: '12px' }}>
          {own ? 'Set on this card.' : 'From his ratings (change any number to set your own).'}
        </span>
        {own && (
          <button
            className="btn btn-ghost"
            style={{ fontSize: '11.5px', padding: '1px 8px', marginLeft: 'auto' }}
            onClick={() =>
              set(d => {
                delete d.ten;
                delete d.tend;
              })
            }
            title="Drop the card's own tendencies: he plays the way his ratings point"
          >
            Match his ratings
          </button>
        )}
      </div>
      <TendencyEditor
        p={q}
        gm={gm}
        onTen={ten =>
          set(d => {
            d.ten = { ...ten };
            delete d.tend;
          })
        }
        auto={() => targetTen({ ...q, tenBase: undefined })}
      />
      <div style={{ ...muted, fontSize: '11.5px', marginTop: 4 }}>
        His card preferences stay with him as the AI adapts his style to changes in skills, age and role. Freeze tendencies on the player to
        keep every value fixed.
      </div>
    </div>
  );
}
