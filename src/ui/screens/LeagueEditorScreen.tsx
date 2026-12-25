// God Mode team & league editor: identity (names, colors, crest or uploaded logo,
// arena), finances (cap, tax and owner-budget adjustments, owner and GM), the owner (type,
// kind, background, fortune, when he got the team, the biography, or sell the team outright),
// and roster moves (sign free agents, release, force trades with no salary matching).
// Team IDs, engine formulas and past-season stats stay locked.
import { useEffect, useState } from 'react';
import type { VM } from '../vm';
import { teamSalary } from '../../engine/cba';
import { OWNER_ARCHETYPES } from '../../data/world';
import { KIND_LABEL, OWNER_BGS, ownerProfile } from '../../engine/owners';
import { arenaCapOf, forceTeamSale, ticketBaseOf } from '../../engine/frontOffice';
import { goalLabel, ownerTag } from '../../engine/realStaff';
import { CITY_ECON, cityArena } from '../../data/arenas';
import { cityRev } from '../../data/cityRevenue';
import { processImage } from '../upload';
import { alphaTeams, Link, muted, NumInput, ruleH4, GOD_PINK } from '../kit';
import { LOGO_STYLES, LOGO_STYLE_LABELS, TeamLogo } from '../TeamLogo';
import { FranchiseChooser } from '../FranchiseChooser';
import { relocateTeam } from '../../engine/relocate';

const GLYPHS = [
  'Drama',
  'Footprints',
  'Glasses',
  'Hand',
  'Palette',
  'Square',
  'Tent',
  'Anchor',
  'Anvil',
  'Award',
  'Axe',
  'Bird',
  'Castle',
  'Circle',
  'CloudRainWind',
  'Cog',
  'Compass',
  'Crown',
  'Feather',
  'Fish',
  'Flame',
  'Gem',
  'Guitar',
  'Hammer',
  'Moon',
  'Mountain',
  'MountainSnow',
  'Origami',
  'Rainbow',
  'Ship',
  'Spade',
  'Sparkles',
  'Star',
  'Sun',
  'Sunset',
  'TreeDeciduous',
  'TreePalm',
  'TreePine',
  'Waves',
  'Wind',
];

export function LeagueEditorScreen({ vm }: { vm: VM }) {
  const { gm, s, T, logo, open, money } = vm.ctx,
    P = gm.db.P;
  const [tid, setTid] = useState<number>(s.editorTid ?? s.me),
    [other, setOther] = useState<number>(T.find(t => t.tid !== s.me)?.tid ?? 0);
  const [pa, setPa] = useState<number | ''>(''),
    [pb, setPb] = useState<number | ''>(''),
    [err, setErr] = useState(''),
    [msg, setMsg] = useState('');
  const [buyer, setBuyer] = useState(''),
    [buyArch, setBuyArch] = useState(''),
    [buyBg, setBuyBg] = useState(''),
    [saleMsg, setSaleMsg] = useState('');
  // Relocate or replace: the panel, the franchise picked (waiting for Confirm) and the result
  const [moveOpen, setMoveOpen] = useState(false),
    [moveTo, setMoveTo] = useState<any>(null),
    [moveMsg, setMoveMsg] = useState('');
  useEffect(() => {
    if (s.editorTid != null) gm.setState({ editorTid: null });
  }, []); // opened from the Owner screen on a given team
  if (!s.god) return null; // God Mode only (the tab isn't shown without it)
  const t = T[tid];
  const setT = (f: Record<string, any>) =>
    gm.setState(st => {
      Object.assign(gm.db.teams[tid] || {}, f);
      return { teams: st.teams.map(x => (x.tid === tid ? { ...x, ...f } : x)) };
    });
  const log = (text: string) => gm.setState(st => ({ lgLog: [{ day: st.day, type: 'Trade', teams: 'God Mode', text }, ...st.lgLog] }));
  const release = (id: number) => {
    gm.setState(st => ({ rosters: { ...st.rosters, [tid]: st.rosters[tid].filter(x => x !== id) }, fa: [id, ...st.fa] }));
    log('God Mode: ' + P[id].name + ' released by ' + t.abbr);
  };
  const sign = (id: number) => {
    gm.setState(st => ({ fa: st.fa.filter(x => x !== id), rosters: { ...st.rosters, [tid]: [...st.rosters[tid], id] } }));
    P[id].amt = P[id].ask;
    log('God Mode: ' + t.abbr + ' signed ' + P[id].name);
  };
  const trade = () => {
    if (pa === '' || pb === '') return;
    const a = pa as number,
      b = pb as number;
    gm.setState(st => ({
      rosters: {
        ...st.rosters,
        [tid]: st.rosters[tid].map(x => (x === a ? b : x)),
        [other]: st.rosters[other].map(x => (x === b ? a : x)),
      },
    }));
    log('God Mode: forced trade, ' + P[a].name + ' (' + t.abbr + ') for ' + P[b].name + ' (' + T[other].abbr + ')');
    setPa('');
    setPb('');
    setMsg('Trade done. Salary matching was skipped.');
  };
  const upload = async (f?: File) => {
    if (!f) return;
    setErr('');
    try {
      setT({ logoImg: await processImage(f, 256, 256, 'image/png') });
    } catch (e: any) {
      setErr(e.message);
    }
  };
  const setAbbr = (v: string) => {
    const a = v
      .toUpperCase()
      .replace(/[^A-Z]/g, '')
      .slice(0, 4);
    if (a.length >= 2 && !T.some(x => x.tid !== tid && x.abbr === a)) setT({ abbr: a });
  };
  const grid = { display: 'grid', gridTemplateColumns: '130px minmax(0,1fr)', gap: '8px 12px', alignItems: 'center' } as const;
  const adj = (label: string, k: string, mn: number, mx: number, help: string) => (
    <>
      <span style={muted}>{label}</span>
      <span>
        <span style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <NumInput value={t[k] || 0} min={mn} max={mx} step={0.5} width={84} onValue={v => setT({ [k]: v })} suffix="$M" />
        </span>
        <span style={{ ...muted, fontSize: '11px' }}>{help}</span>
      </span>
    </>
  );
  const pay = teamSalary(gm, s, tid);
  return (
    <>
      <div
        style={{
          padding: '8px 12px',
          marginBottom: 12,
          borderLeft: '3px solid ' + GOD_PINK,
          background: 'color-mix(in srgb, ' + GOD_PINK + ' 8%, transparent)',
          fontSize: '12.5px',
        }}
      >
        <b style={{ color: GOD_PINK }}>God Mode</b> · Edit any team, its roster and the league. No rules apply here.
      </div>
      <div style={{ display: 'flex', gap: '10px', alignItems: 'center', marginBottom: '18px', flexWrap: 'wrap' }}>
        {logo(tid, 36)}
        <select
          className="input"
          value={tid}
          onChange={e => {
            setTid(+e.target.value);
            setPa('');
            setPb('');
            setMsg('');
          }}
          style={{ minWidth: '240px' }}
        >
          {alphaTeams(T).map(x => (
            <option key={x.tid} value={x.tid}>
              {x.region} {x.name}
              {gm.isUser(s, x.tid) ? ' (yours)' : ''}
            </option>
          ))}
        </select>
        <span style={{ ...muted, fontSize: '12px' }}>Team ID #{tid} is permanent. Past seasons’ standings and stats are read-only.</span>
        <button
          className={moveOpen ? 'btn btn-primary' : 'btn btn-secondary'}
          style={{ fontSize: '12.5px', marginLeft: 'auto' }}
          onClick={() => {
            setMoveOpen(!moveOpen);
            setMoveTo(null);
            setMoveMsg('');
          }}
        >
          Relocate or replace…
        </button>
      </div>
      {moveMsg && <div style={{ fontSize: '12.5px', margin: '-8px 0 12px', color: 'var(--gm-good)' }}>{moveMsg}</div>}
      {moveOpen && (
        <section
          key={'mv' + tid}
          style={{ border: '1px solid ' + GOD_PINK, borderRadius: 'var(--radius-md)', padding: '12px 14px', marginBottom: 18 }}
        >
          <div style={{ fontWeight: 600, marginBottom: 2 }}>
            Relocate or replace the {t.region} {t.name}
          </div>
          <p style={{ ...muted, fontSize: '12px', margin: '0 0 6px' }}>
            Pick a franchise to replace them, or Create your own to move them (keep the nickname and change the city) or rebrand them. The
            club keeps its players, contracts, draft picks, owner and records; past seasons keep the old name. A move to the other side of
            the country changes conference at the next season.
          </p>
          {moveTo ? (
            <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap', padding: '8px 0' }}>
              {logo(tid, 40)}
              <span style={{ fontSize: '18px' }}>→</span>
              <TeamLogo team={moveTo} size={40} />
              <span style={{ fontSize: '13px' }}>
                The {t.region} {t.name} become the{' '}
                <b>
                  {moveTo.region} {moveTo.name}
                </b>{' '}
                ({moveTo.abbr}).
              </span>
              <button
                className="btn btn-primary"
                onClick={() => {
                  const e = relocateTeam(gm, tid, moveTo);
                  if (e) return (setMoveMsg(''), setErr(e));
                  setErr('');
                  setMoveMsg('Done: the ' + moveTo.region + ' ' + moveTo.name + ' (' + moveTo.abbr + ').');
                  setMoveTo(null);
                  setMoveOpen(false);
                }}
              >
                Confirm
              </button>
              <button className="btn btn-ghost" onClick={() => setMoveTo(null)}>
                Back
              </button>
            </div>
          ) : (
            <FranchiseChooser
              taken={new Set<string>(T.filter(x => x.tid !== tid).map(x => x.abbr))}
              inLeague={new Set<string>(T.filter(x => x.tid !== tid).map(x => x.region + '|' + x.name))}
              onPick={x => setMoveTo(x)}
              pickLabel="Replace with this"
              customLabel="Use this"
              clearAfter={false}
              customInit={{ name: t.name, abbr: '', colors: t.colors, icon: t.icon, conf: t.conf, div: t.div, mkt: t.mkt }}
            />
          )}
          {err && <div style={{ color: 'var(--gm-bad)', fontSize: '12.5px' }}>{err}</div>}
        </section>
      )}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,minmax(0,1fr))', gap: '30px', alignItems: 'start' }}>
        <section>
          <h4 style={ruleH4}>Identity</h4>
          <div style={grid}>
            <span style={muted}>City</span>
            <input className="input" value={t.region} onChange={e => setT({ region: e.target.value })} />
            <span style={muted}>Nickname</span>
            <input className="input" value={t.name} onChange={e => setT({ name: e.target.value })} />
            <span style={muted}>Abbreviation</span>
            <input className="input" defaultValue={t.abbr} key={'ab' + tid + t.abbr} onBlur={e => setAbbr(e.target.value)} />
            <span style={muted}>Colors</span>
            <span style={{ display: 'flex', gap: '8px' }}>
              {[0, 1].map(i => (
                <input
                  key={i}
                  type="color"
                  value={(t.colors || ['#444444', '#eeeeee'])[i]}
                  onChange={e => {
                    const c = [...(t.colors || ['#444444', '#eeeeee'])];
                    c[i] = e.target.value;
                    setT({ colors: c });
                  }}
                  style={{ width: 48, height: 30, border: 'none', background: 'none' }}
                />
              ))}
            </span>
            <span style={muted}>Logo style</span>
            <select className="input" value={t.logoStyle || ''} onChange={e => setT({ logoStyle: e.target.value || undefined })}>
              <option value="">Default</option>
              {LOGO_STYLES.map(x => (
                <option key={x} value={x}>
                  {LOGO_STYLE_LABELS[x]}
                </option>
              ))}
            </select>
            <span style={muted}>Crest</span>
            <select className="input" value={t.icon || 'Circle'} onChange={e => setT({ icon: e.target.value })}>
              {GLYPHS.map(g => (
                <option key={g}>{g}</option>
              ))}
            </select>
            <span style={muted}>Logo image</span>
            <span style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
              <label className="btn btn-secondary" style={{ fontSize: '12px', cursor: 'pointer' }}>
                Upload
                <input type="file" accept="image/png,image/jpeg" style={{ display: 'none' }} onChange={e => upload(e.target.files?.[0])} />
              </label>
              {t.logoImg && (
                <button className="btn btn-ghost" style={{ fontSize: '12px' }} onClick={() => setT({ logoImg: undefined })}>
                  Use crest
                </button>
              )}
              <span style={{ ...muted, fontSize: '11px' }}>Cropped square, 256 px</span>
            </span>
            <span style={muted}>Arena</span>
            <input className="input" value={t.arena ?? t.region + ' Arena'} onChange={e => setT({ arena: e.target.value })} />
            <span style={muted}>Capacity</span>
            <NumInput
              value={arenaCapOf(t)}
              min={4000}
              max={25000}
              step={100}
              width={96}
              onValue={v => setT({ arenaCap: v })}
              suffix={
                'seats (4,000–25,000)' +
                (cityArena(t.region)
                  ? '; real-life default: ' +
                    cityArena(t.region)![0] +
                    ', the biggest in ' +
                    (CITY_ECON[t.region][0].length === 2 && !['MX', 'GB', 'DE', 'ES', 'FR'].includes(CITY_ECON[t.region][0])
                      ? 'the state or province'
                      : 'the country')
                  : '')
              }
            />
            <span style={muted}>Typical ticket</span>
            <NumInput
              value={ticketBaseOf(t)}
              min={35}
              max={450}
              step={1}
              width={96}
              onValue={v => setT({ tix0: v })}
              suffix={CITY_ECON[t.region]?.[1] ? '$ (from the real NBA team’s average price)' : '$ (from the city’s cost of living)'}
            />
            <span style={muted}>Local TV deal</span>
            <NumInput
              value={t.tv?.fee ?? cityRev(t.region, t.mkt)[0]}
              min={0}
              max={500}
              step={1}
              width={96}
              onValue={v => setT({ tv: { ...(t.tv || { name: 'Local TV', raise: 0.04, from: gm.Y, to: gm.Y + 4 }), fee: v } })}
              suffix={'$M this season' + (t.tv ? ' · ' + t.tv.name + ', through ' + (t.tv.to - 1) + '–' + String(t.tv.to).slice(2) : '')}
            />
            <span style={muted}>Lead sponsor</span>
            <NumInput
              value={t.spon?.fee ?? cityRev(t.region, t.mkt)[1]}
              min={0}
              max={500}
              step={1}
              width={96}
              onValue={v => setT({ spon: { ...(t.spon || { name: 'Sponsor', raise: 0.04, from: gm.Y, to: gm.Y + 3 }), fee: v } })}
              suffix={
                '$M this season' + (t.spon ? ' · ' + t.spon.name + ', through ' + (t.spon.to - 1) + '–' + String(t.spon.to).slice(2) : '')
              }
            />
          </div>
          {err && <p style={{ color: 'var(--gm-bad)', fontSize: '12px' }}>{err}</p>}
          <div style={{ display: 'flex', gap: '10px', alignItems: 'center', marginTop: '12px' }}>
            {logo(tid, 64)}
            {logo(tid, 32)}
            {logo(tid, 18)}
          </div>
        </section>
        <section>
          <h4 style={ruleH4}>Finances & ownership</h4>
          <div style={grid}>
            {adj('Payroll adjustment', 'capAdj', -60, 60, 'Negative adds cap space; positive uses it up. Payroll now ' + money(pay) + '.')}
            {adj('Tax bill adjustment', 'taxAdj', -50, 50, 'Added to (or taken off) this season’s luxury tax bill.')}
            {adj(
              'Owner budget',
              'ceilAdj',
              -40,
              40,
              'Moves the owner’s payroll ceiling: ' + money(gm.ownerCeiling(t.arch) + (t.ceilAdj || 0)) + '.',
            )}
            <span style={muted}>Owner</span>
            <span style={{ fontSize: '12.5px' }}>
              {t.owner} ({ownerTag(t)}): edit below
            </span>
            <span style={muted}>{gm.isUser(s, tid) ? 'GM & head coach' : 'General manager'}</span>
            <input
              className="input"
              value={gm.isUser(s, tid) ? s.gm?.name || 'You' : t.gm}
              disabled={gm.isUser(s, tid)}
              title={gm.isUser(s, tid) ? 'You run this team' : ''}
              onChange={e => setT({ gm: e.target.value })}
            />
          </div>
        </section>
        <section>
          <h4 style={ruleH4}>Roster · {s.rosters[tid].length} players</h4>
          {s.rosters[tid].map(id => (
            <div
              key={id}
              style={{
                display: 'flex',
                gap: '8px',
                alignItems: 'center',
                padding: '3px 0',
                borderBottom: '1px solid var(--color-divider)',
                fontSize: '12.5px',
              }}
            >
              <Link pid={id} onClick={() => open(id)}>
                {P[id].name}
              </Link>
              <span style={muted}>
                {P[id].pos} · {P[id].ovr} · {money(P[id].amt)}
              </span>
              <button
                className="btn btn-ghost"
                onClick={() => release(id)}
                style={{ marginLeft: 'auto', fontSize: '11.5px', padding: '1px 8px' }}
              >
                Remove
              </button>
            </div>
          ))}
          <select
            className="input"
            value=""
            onChange={e => e.target.value && sign(+e.target.value)}
            style={{ width: '100%', marginTop: '8px' }}
          >
            <option value="">Add a free agent…</option>
            {s.fa
              .slice()
              .sort((a, b) => P[b].ovr - P[a].ovr)
              .map(id => (
                <option key={id} value={id}>
                  {P[id].name} · {P[id].pos} · {P[id].ovr}
                </option>
              ))}
          </select>
        </section>
      </div>
      <OwnerEditor vm={vm} tid={tid} setT={setT} />
      <section style={{ marginTop: '26px' }}>
        <h4 style={ruleH4}>Sell the team</h4>
        <p style={{ ...muted, fontSize: '12px', margin: '0 0 8px' }}>
          {t.owner} sells the whole club now, at about what it’s worth. Name the buyer or leave it blank for a new one; the owner type and
          background fit the buyer unless you pick them.
        </p>
        <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
          <input
            className="input"
            placeholder="Buyer (blank: a new owner)"
            value={buyer}
            onChange={e => setBuyer(e.target.value)}
            style={{ width: 220 }}
          />
          <select className="input" value={buyArch} onChange={e => setBuyArch(e.target.value)} style={{ width: 'auto' }}>
            <option value="">Owner type: random</option>
            {OWNER_ARCHETYPES.map(a => (
              <option key={a}>{a}</option>
            ))}
          </select>
          <select className="input" value={buyBg} onChange={e => setBuyBg(e.target.value)} style={{ width: 'auto', maxWidth: 260 }}>
            <option value="">Background: fits the buyer</option>
            {OWNER_BGS.filter(b => !b.acq || b.acq === 'group').map(b => (
              <option key={b.key} value={b.key}>
                {b.label}
              </option>
            ))}
          </select>
          <button
            className="btn btn-primary"
            onClick={() => {
              const before = gm.state.teams[tid].owner;
              forceTeamSale(gm, tid, { owner: buyer, arch: buyArch || undefined, bg: buyBg || undefined });
              const after = gm.state.teams[tid];
              setSaleMsg(
                after.owner !== before
                  ? 'Sold: ' + before + ' → ' + after.owner + ' (' + after.arch + ').'
                  : 'That buyer already owns the team.',
              );
              setBuyer('');
            }}
          >
            Sell the team now
          </button>
          {saleMsg && <span style={{ color: 'var(--gm-good)', fontSize: '12px' }}>{saleMsg}</span>}
        </div>
      </section>
      <section style={{ marginTop: '26px' }}>
        <h4 style={ruleH4}>Force a trade</h4>
        <p style={{ ...muted, fontSize: '12px', margin: '0 0 8px' }}>
          Swap any two players between any two teams, AI-run or yours, with no salary matching or other cap rules.
        </p>
        <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
          <span style={{ display: 'inline-flex', gap: '6px', alignItems: 'center' }}>
            {logo(tid, 20)}
            <select className="input" value={pa} onChange={e => setPa(e.target.value === '' ? '' : +e.target.value)}>
              <option value="">{t.abbr} player…</option>
              {s.rosters[tid].map(id => (
                <option key={id} value={id}>
                  {P[id].name} ({P[id].ovr})
                </option>
              ))}
            </select>
          </span>
          <span>for</span>
          <select
            className="input"
            value={other}
            onChange={e => {
              setOther(+e.target.value);
              setPb('');
            }}
          >
            {alphaTeams(T.filter(x => x.tid !== tid)).map(x => (
              <option key={x.tid} value={x.tid}>
                {x.abbr}
              </option>
            ))}
          </select>
          <select className="input" value={pb} onChange={e => setPb(e.target.value === '' ? '' : +e.target.value)}>
            <option value="">{T[other]?.abbr} player…</option>
            {(s.rosters[other] || []).map(id => (
              <option key={id} value={id}>
                {P[id].name} ({P[id].ovr})
              </option>
            ))}
          </select>
          <button className="btn btn-primary" disabled={pa === '' || pb === '' || other === tid} onClick={trade}>
            Force trade
          </button>
          {msg && <span style={{ color: 'var(--gm-good)', fontSize: '12px' }}>{msg}</span>}
        </div>
      </section>
    </>
  );
}

// The owner, rewritten at will: his type (what he demands), his kind, where the money came from,
// what he's worth, when he got the team and for how much, and the biography itself.
function OwnerEditor({ vm, tid, setT }: { vm: VM; tid: number; setT: (f: Record<string, any>) => void }) {
  const { gm, s, money } = vm.ctx,
    t = s.teams[tid],
    o = ownerProfile(gm, s, tid);
  const grid = { display: 'grid', gridTemplateColumns: '150px minmax(0,1fr)', gap: '8px 12px', alignItems: 'center' } as const;
  const reset = (k: string) => (
    <button className="btn btn-ghost" style={{ fontSize: '11.5px', padding: '1px 8px' }} onClick={() => setT({ [k]: undefined })}>
      Reset
    </button>
  );
  return (
    <section style={{ marginTop: '26px' }}>
      <h4 style={ruleH4}>Owner · {t.owner}</h4>
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1.4fr)', gap: '30px', alignItems: 'start' }}>
        <div style={grid}>
          <span style={muted}>Name</span>
          <input className="input" value={t.owner} onChange={e => setT({ owner: e.target.value })} />
          <span style={muted}>{o.real ? 'Goal' : 'Personality (type)'}</span>
          <select className="input" value={t.arch} onChange={e => setT({ arch: e.target.value })}>
            {OWNER_ARCHETYPES.map(a => (
              <option key={a} value={a}>
                {o.real ? goalLabel(a) : a}
              </option>
            ))}
          </select>
          {!o.real && (
            <>
              <span style={muted}>Kind</span>
              <span style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                <select className="input" value={t.ownerKind || ''} onChange={e => setT({ ownerKind: e.target.value || undefined })}>
                  <option value="">From his type ({KIND_LABEL[o.kind]})</option>
                  {Object.entries(KIND_LABEL).map(([k, l]) => (
                    <option key={k} value={k}>
                      {l}
                    </option>
                  ))}
                </select>
              </span>
            </>
          )}
          <span style={muted}>Made the money in</span>
          {o.real ? (
            <span style={{ fontSize: '12.5px' }}>{o.bgLabel}</span>
          ) : (
            <select
              className="input"
              value={t.ownerBg || o.bg || ''}
              onChange={e => setT({ ownerBg: e.target.value || undefined, ownerBio: undefined })}
            >
              {!o.bg && <option value="">{o.bgLabel || 'Written by hand'}</option>}
              {OWNER_BGS.map(b => (
                <option key={b.key} value={b.key}>
                  {b.label}
                </option>
              ))}
            </select>
          )}
          <span style={muted}>Net worth</span>
          <span style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <NumInput
              value={+o.worth.toFixed(1)}
              min={0.1}
              max={2000}
              step={0.1}
              width={90}
              onValue={v => setT({ ownerWorth: v })}
              suffix="$B"
            />
            {t.ownerWorth != null && reset('ownerWorth')}
          </span>
          <span style={muted}>Got the team in</span>
          <span style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <NumInput value={o.year} min={1946} max={gm.Y + 1} step={1} width={80} onValue={v => setT({ ownerYear: v })} />
            {t.ownerYear != null && reset('ownerYear')}
          </span>
          <span style={muted}>Paid</span>
          <span style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <NumInput
              value={o.price}
              min={1}
              max={50000}
              step={5}
              width={90}
              onValue={v => setT({ ownerPrice: v })}
              suffix={'$M · ' + money(o.price)}
            />
            {t.ownerPrice != null && reset('ownerPrice')}
          </span>
        </div>
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 4 }}>
            <span style={muted}>
              Biography{t.ownerBio ? ' (written in God Mode)' : o.real ? ' (edit to rewrite it)' : ' (generated: edit to rewrite it)'}
            </span>
            {!!t.ownerBio && (
              <button
                className="btn btn-ghost"
                style={{ fontSize: '11.5px', padding: '1px 8px' }}
                onClick={() => setT({ ownerBio: undefined })}
              >
                {o.real ? 'Use the original' : 'Use the generated one'}
              </button>
            )}
          </div>
          <textarea
            className="input"
            value={o.bio}
            onChange={e => setT({ ownerBio: e.target.value })}
            rows={8}
            style={{ width: '100%', boxSizing: 'border-box', fontSize: '13px', lineHeight: 1.5, minHeight: 150, resize: 'vertical' }}
          />
          <p style={{ ...muted, fontSize: '11.5px', margin: '4px 0 0' }}>
            {[o.kindLabel, o.bgLabel, o.worthLabel, o.acq].filter(Boolean).join(' · ')}
          </p>
        </div>
      </div>
    </section>
  );
}
