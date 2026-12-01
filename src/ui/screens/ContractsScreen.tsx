// Contracts: what's coming up on your roster, summer by summer. Who becomes a free agent and
// what kind (restricted with a qualifying offer, or unrestricted), the Bird rights you'll hold,
// player and team options, extension windows, estimated cap holds, and live offer sheets.
import { useState } from 'react';
import './ContractsScreen.css';
import type { VM } from '../vm';
import { BIRD_LABEL, capHold, describeContract, extWindow, qoFor, yosOf } from '../../engine/cba';
import { decisionsFor } from '../../engine/cbaFlow';
import { fmtMoney } from '../../engine/capModel';
import { ExpYear, Link, muted, ratingTier, ruleH4 } from '../kit';

const tdc: React.CSSProperties = { padding: '5px 8px', verticalAlign: 'top' },
  tdr: React.CSSProperties = { ...tdc, textAlign: 'right', whiteSpace: 'nowrap' };
const th: React.CSSProperties = {
  padding: '5px 8px',
  textAlign: 'left',
  fontWeight: 600,
  fontSize: '11px',
  letterSpacing: '.06em',
  textTransform: 'uppercase',
  color: 'var(--color-neutral-700)',
};
const tag = (text: string, color: string, title?: string) => (
  <span
    title={title}
    style={{
      display: 'inline-block',
      fontSize: '11px',
      padding: '1px 7px',
      borderRadius: 3,
      border: '1px solid ' + color,
      color,
      whiteSpace: 'nowrap',
      marginRight: 4,
    }}
  >
    {text}
  </span>
);
const C_RFA = 'var(--rt-0)',
  C_UFA = 'var(--rt-4)',
  C_OPT = 'var(--color-accent-700)';
const NO_BIRD = ['tenDay', 'hardship', 'ex10'];

const SELECTIONS = new WeakMap<object, Map<number, string>>();
export function ContractsScreen({ vm }: { vm: VM }) {
  return <ContractTimeline key={vm.ctx.s.me} vm={vm} />;
}
function ContractTimeline({ vm }: { vm: VM }) {
  const { gm, s, T, open } = vm.ctx,
    P = gm.db.P,
    tid = s.me,
    Y = gm.Y,
    lbl = (y: number) => y - 1 + '–' + String(y).slice(2);
  const ids: number[] = s.rosters[tid] || [];
  const offseason = s.phase === 'fa';
  // Once free agency opens, this summer's free agents have already left the roster.
  const first = offseason ? Y + 1 : Y,
    summers = [first, first + 1, first + 2, first + 3];
  const endOf = (p: any) => p.exp + (p.ext?.yrs || 0);

  // What happens to a player in the summer his deal runs out.
  const outlook = (p: any, y: number) => {
    const ahead = Math.max(0, y - Y),
      yos = yosOf(gm, p) + ahead,
      yrs = (p.yrsWith || 0) + ahead;
    const noBird = NO_BIRD.includes(p.ctype),
      bird = noBird ? null : yrs >= 3 ? 'full' : yrs >= 2 ? 'early' : 'non';
    const rfa = !noBird && ((!!p.rookieScale && !p.ext) || yos <= 3);
    const sal = gm.salAt(p, y),
      qo = rfa ? (y === Y || (y === first && offseason) ? qoFor(gm, p) : +(sal * 1.3).toFixed(2)) : 0;
    const hold = noBird ? 0 : capHold(gm, s, { ...p, birdTid: tid, yrsWith: yrs, prevAmt: sal, amt: sal, rfa: rfa ? { qo } : undefined });
    return { rfa, qo, bird, hold, sal, yos };
  };
  const extNow = (p: any) => extWindow(gm, s, p).ok;
  const extNote = (p: any) => (p.ext ? 'Extended through ' + lbl(endOf(p)) : extWindow(gm, s, p).why);

  const extend = (id: number) => {
    open(id);
    gm.setState({ ptab: 'contract' });
  };
  const extBtn = (p: any) => (
    <button
      className="btn btn-primary"
      style={{ fontSize: '11.5px', padding: '2px 10px' }}
      onClick={() => extend(p.id)}
      title={extWindow(gm, s, p).why}
    >
      Extend…
    </button>
  );
  const who = (p: any) => (
    <td style={tdc}>
      <Link
        pid={p.id}
        onClick={() => open(p.id)}
        style={{ display: 'inline', maxWidth: 'none', whiteSpace: 'normal', overflow: 'visible', textOverflow: 'clip' }}
      >
        {p.name}
      </Link>{' '}
      <span style={muted}>
        {p.pos} · {p.age}
      </span>
      {tid === s.me && ids.includes(p.id) && (
        <button
          className="btn btn-ghost hv4"
          onClick={() => gm.setState({ dialog: { type: 'release', pid: p.id } })}
          title="Cut him: waive, stretch or buy out, with the dead money shown before you confirm"
          style={{ fontSize: '11px', padding: '0 6px', marginLeft: 6, color: 'var(--gm-bad)' }}
        >
          Cut
        </button>
      )}
    </td>
  );
  const rat = (p: any) => (
    <td style={tdr}>
      <b style={{ color: ratingTier(p.ovr).color }}>{p.ovr}</b> <span style={muted}>/</span>{' '}
      <span style={{ color: ratingTier(vm.ctx.potOf(p)).color }}>{vm.ctx.potOf(p)}</span>
    </td>
  );

  // Summer-by-summer groups: deals ending, and options to decide (the option year starts that fall).
  const groups = summers.map(y => {
    const ending = ids
      .map(id => P[id])
      .filter(p => endOf(p) === y && !(p.opt?.season === y + 1))
      .sort((a, b) => b.amt - a.amt);
    const opts = ids
      .map(id => P[id])
      .filter(p => p.opt?.season === y + 1 && !p.ext)
      .sort((a, b) => b.amt - a.amt);
    const off = ending.reduce((a, p) => a + gm.salAt(p, y), 0),
      rfaN = ending.filter(p => outlook(p, y).rfa).length;
    return { y, ending, opts, off, rfaN };
  });
  const sheets = (s.offerSheets || []).filter((o: any) => o.to === tid || o.from === tid);
  const mineFA = offseason
    ? (s.fa || [])
        .map((id: number) => P[id])
        .filter((p: any) => p.birdTid === tid)
        .sort((a: any, b: any) => b.ovr - a.ovr)
    : [];
  const decs = decisionsFor(gm, s, tid);
  const extNowL = ids.map(id => P[id]).filter(extNow);

  const box = (k: string, v: string, sub: string) => (
    <div key={k} style={{ borderTop: '1px solid var(--color-text)', paddingTop: 6 }}>
      <div style={{ ...muted, fontSize: '10.5px', letterSpacing: '.1em', textTransform: 'uppercase' }}>{k}</div>
      <div style={{ fontFamily: 'var(--font-heading)', fontSize: '24px' }}>{v}</div>
      <div style={{ ...muted, fontSize: '12px' }}>{sub}</div>
    </div>
  );

  const events = groups.flatMap(g => [
    ...g.opts.map(p => ({ key: p.id + ':' + g.y + ':option', p, y: g.y, option: true, o: outlook(p, g.y) })),
    ...g.ending.map(p => ({ key: p.id + ':' + g.y + ':expiry', p, y: g.y, option: false, o: outlook(p, g.y) })),
  ]);
  let selections = SELECTIONS.get(gm.db);
  if (!selections) SELECTIONS.set(gm.db, (selections = new Map()));
  const remembered = selections;
  const [selectedKey, setSelectedKey] = useState(remembered.get(tid));
  const selected = events.find(e => e.key === selectedKey) || events[0];
  const choose = (key: string) => {
    remembered.set(tid, key);
    setSelectedKey(key);
  };
  const timelinePlayers = [...new Map(events.map(e => [e.p.id, e.p])).values()];
  const cut = (p: any) =>
    ids.includes(p.id) && (
      <button
        type="button"
        className="btn btn-ghost contracts-cut"
        onClick={() => gm.setState({ dialog: { type: 'release', pid: p.id } })}
        title="Waive, stretch or buy out, with the dead money shown before you confirm"
      >
        Cut
      </button>
    );
  const person = (p: any) => (
    <div className="contracts-person">
      <span className="gm-face contracts-face" aria-hidden="true">
        {gm.faceEl(p.id, tid)}
      </span>
      <div>
        <div className="contracts-person-name">
          <Link
            pid={p.id}
            onClick={() => open(p.id)}
            style={{ display: 'inline', maxWidth: 'none', whiteSpace: 'normal', overflow: 'visible', textOverflow: 'clip' }}
          >
            {p.name}
          </Link>
          {gm.db.C[p.rep] && <img className="contracts-flag" src={gm.flag(p.rep)} alt={gm.db.C[p.rep].n} />}
        </div>
        <div className="contracts-muted">
          {p.pos} · Age {p.age} · OVR <b style={{ color: ratingTier(p.ovr).color }}>{p.ovr}</b> / POT{' '}
          <b style={{ color: ratingTier(vm.ctx.potOf(p)).color }}>{vm.ctx.potOf(p)}</b>
        </div>
      </div>
    </div>
  );
  const extension = (p: any) => (extNow(p) ? extBtn(p) : <span className="contracts-muted">{extNote(p)}</span>);
  const status = (e: (typeof events)[number]) =>
    e.option ? (e.p.opt.kind === 'player' ? 'Player option' : 'Team option') : e.o.rfa ? 'Restricted' : 'Unrestricted';
  return (
    <section className="contracts-screen" aria-label="Contracts timeline">
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(170px,1fr))', gap: 18, marginBottom: 16 }}>
        {groups
          .slice(0, 3)
          .map(g =>
            box(
              'Summer ' + g.y,
              g.ending.length + ' free agent' + (g.ending.length === 1 ? '' : 's'),
              (g.ending.length
                ? g.rfaN + ' restricted · ' + (g.ending.length - g.rfaN) + ' unrestricted · ' + fmtMoney(g.off) + ' off the books'
                : 'Nobody’s deal ends') + (g.opts.length ? ' · ' + g.opts.length + ' option' + (g.opts.length === 1 ? '' : 's') : ''),
            ),
          )}
        {box(
          'Extensions',
          String(extNowL.length),
          extNowL.length ? 'Eligible now: ' + extNowL.map(p => p.name).join(', ') : 'Nobody eligible right now',
        )}
      </div>

      <details className="contracts-guide">
        <summary>Restricted, unrestricted, Bird rights and cap holds</summary>
        <div>
          <p>
            {tag('Restricted', C_RFA)} extend his qualifying offer and you can match any offer sheet. {tag('Unrestricted', C_UFA)} he can
            sign anywhere.
          </p>
          <p>
            {tag('Full Bird', 'var(--color-text)')} re-sign him over the cap up to the max (3+ seasons with you); Early Bird up to 175% of
            his salary (2 seasons); Non-Bird up to 120%.
          </p>
          <p>
            The cap hold counts against your cap from the draft until he signs or you renounce him. Set qualifying offers and team options
            on the <Link onClick={() => gm.setState({ screen: 'capsheet' })}>Cap sheet</Link>.
          </p>
        </div>
      </details>
      {decs.length > 0 && (
        <p
          style={{
            fontSize: 13,
            margin: '0 0 16px',
            padding: '8px 12px',
            border: '1px solid var(--color-accent)',
            borderRadius: 'var(--radius-md)',
          }}
        >
          <b>
            {decs.length} decision{decs.length === 1 ? '' : 's'} due when free agency opens:
          </b>{' '}
          {decs
            .map(d => P[d.pid].name + ' (' + (d.kind === 'qo' ? 'qualifying offer ' : 'team option ') + fmtMoney(d.amt) + ')')
            .join(', ')}
          . <Link onClick={() => vm.ctx.gm.setState({ screen: 'capsheet' })}>Decide on the Cap sheet ›</Link>
        </p>
      )}

      <section aria-label="Four-summer timeline">
        <h3>Contract timeline</h3>
        <div className="contracts-scroll">
          <table className="table contracts-timeline">
            <caption className="contracts-sr-only">Select an event to see its full contract details below</caption>
            <thead>
              <tr>
                <th scope="col">Player · contract · current salary</th>
                {groups.map(g => (
                  <th scope="col" key={g.y}>
                    Summer {g.y}
                    <span className="contracts-season">
                      After {lbl(g.y)}
                      {g.y === first && !offseason ? ' · this season' : ''}
                    </span>
                    {!g.ending.length && !g.opts.length && (
                      <span className="contracts-season">No contracts end and no options come up.</span>
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {timelinePlayers.map(p => (
                <tr key={p.id} data-contract-player={p.id}>
                  <td>
                    {person(p)}
                    <div className="contracts-contract-type">
                      {describeContract(gm, p).split(' · ')[0]}
                      {p.ext ? ' + extension' : ''} · {fmtMoney(p.amt)} {cut(p)}
                    </div>
                  </td>
                  {summers.map(y => (
                    <td key={y} data-summer={y}>
                      {events
                        .filter(e => e.p.id === p.id && e.y === y)
                        .map(e => (
                          <button
                            type="button"
                            key={e.key}
                            data-event-key={e.key}
                            data-kind={e.option ? 'option' : e.o.rfa ? 'rfa' : 'ufa'}
                            className="contracts-event"
                            aria-pressed={selected?.key === e.key}
                            onClick={() => choose(e.key)}
                          >
                            <strong>{status(e)}</strong>
                            <span>Salary {fmtMoney(e.o.sal)}</span>
                            <span>
                              {e.o.bird ? BIRD_LABEL[e.o.bird] : 'No Bird rights'} · Hold {e.o.hold ? fmtMoney(e.o.hold) : '—'}
                            </span>
                            {e.option ? (
                              <span>
                                {fmtMoney(gm.salAt(p, y + 1))} for {lbl(y + 1)}
                              </span>
                            ) : e.o.rfa ? (
                              <span>QO ≈ {fmtMoney(e.o.qo)}</span>
                            ) : p.ext ? (
                              <span>Signed extension included</span>
                            ) : null}
                          </button>
                        ))}
                      {!events.some(e => e.p.id === p.id && e.y === y) && <span className="contracts-muted">—</span>}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!timelinePlayers.length && <p className="contracts-muted">No contracts end and no options come up in these four summers.</p>}
        <p className="contracts-caption">Select an event for the full breakdown. All four summers stay visible.</p>
      </section>
      <div className="contracts-workspace">
        <section className="contracts-detail" aria-label="Selected contract details" aria-live="polite" data-selected-event={selected?.key}>
          <h3>Contract details</h3>
          {selected ? (
            <>
              {person(selected.p)}
              <dl className="contracts-facts">
                <dt>Summer</dt>
                <dd>
                  {selected.y} · after {lbl(selected.y)}
                </dd>
                <dt>Contract</dt>
                <dd>
                  {describeContract(gm, selected.p).split(' · ')[0]}
                  {selected.p.ext ? ' + extension' : ''}
                </dd>
                <dt>Salary {lbl(selected.y)}</dt>
                <dd>{fmtMoney(selected.o.sal)}</dd>
                <dt>Becomes</dt>
                <dd>
                  {tag(status(selected), selected.option ? C_OPT : selected.o.rfa ? C_RFA : C_UFA)}
                  {selected.option ? (
                    <span>
                      {fmtMoney(gm.salAt(selected.p, selected.y + 1))} for {lbl(selected.y + 1)}:{' '}
                      {selected.p.opt.kind === 'player' ? 'he decides' : 'you decide'}. If{' '}
                      {selected.p.opt.kind === 'player' ? 'he opts out' : 'declined'}: unrestricted
                    </span>
                  ) : (
                    <>
                      {selected.o.rfa && <span>QO ≈ {fmtMoney(selected.o.qo)}</span>}
                      {NO_BIRD.includes(selected.p.ctype) && <span> (short-term deal)</span>}
                    </>
                  )}
                </dd>
                <dt>Your rights</dt>
                <dd>{selected.o.bird ? BIRD_LABEL[selected.o.bird] : 'None'}</dd>
                <dt>Est. cap hold</dt>
                <dd>{selected.o.hold ? fmtMoney(selected.o.hold) : '—'}</dd>
                <dt>Extension</dt>
                <dd>{extension(selected.p)}</dd>
              </dl>
              <div className="contracts-actions">
                <button type="button" className="btn btn-secondary" onClick={() => open(selected.p.id)}>
                  Open profile
                </button>
                {cut(selected.p)}
              </div>
            </>
          ) : (
            <p className="contracts-muted">No upcoming contract event to inspect.</p>
          )}
        </section>
        <aside className="contracts-current" aria-label="Current contract actions">
          {sheets.length > 0 && (
            <section style={{ marginBottom: 18 }}>
              <h4 style={{ ...ruleH4, color: 'var(--color-accent-800)' }}>Offer sheets</h4>
              {sheets.map((o: any) => {
                const p = P[o.pid],
                  yours = o.to === tid;
                return (
                  <div key={o.id} style={{ padding: '6px 0', borderBottom: '1px solid var(--color-divider)', fontSize: 13 }}>
                    {tag(yours ? 'To answer' : 'Waiting', yours ? C_RFA : C_OPT)}
                    <Link
                      pid={p.id}
                      onClick={() => open(p.id)}
                      style={{ display: 'inline', maxWidth: 'none', whiteSpace: 'normal', overflow: 'visible', textOverflow: 'clip' }}
                    >
                      {p.name}
                    </Link>{' '}
                    ·{' '}
                    {yours
                      ? 'signed an offer sheet with the ' + T[o.from].region + ' ' + T[o.from].name
                      : 'your offer sheet; the ' + T[o.to].region + ' ' + T[o.to].name + ' can match'}
                    : {fmtMoney(o.terms.amt)} × {o.terms.years} yrs
                    {yours && (
                      <>
                        {' '}
                        · <Link onClick={() => vm.ctx.gm.setState({ screen: 'capsheet' })}>Match or decline on the Cap sheet ›</Link>
                      </>
                    )}
                  </div>
                );
              })}
            </section>
          )}

          <section className="contracts-extensions" aria-label="Eligible extensions">
            <h3>
              Eligible for an extension now <span className="contracts-muted">· {extNowL.length}</span>
            </h3>
            {extNowL.length ? (
              extNowL.map(p => (
                <article className="contracts-extension" key={p.id} data-extension-player={p.id}>
                  {person(p)}
                  <div className="contracts-extension-summary">
                    {describeContract(gm, p).split(' · ')[0]} · {fmtMoney(p.amt)} · <ExpYear y={p.exp} cur={Y} label={'Summer ' + p.exp} />{' '}
                    {cut(p)}
                  </div>
                  <p className="contracts-muted">{extWindow(gm, s, p).why}</p>
                  {extBtn(p)}
                </article>
              ))
            ) : (
              <p className="contracts-muted">Nobody eligible right now.</p>
            )}
          </section>
        </aside>
      </div>
      <div className="contracts-scroll">
        {mineFA.length > 0 && (
          <section style={{ marginBottom: 18 }}>
            <h4 style={ruleH4}>Your free agents now</h4>
            <table className="table" style={{ fontSize: '12.5px' }}>
              <thead>
                <tr>
                  <th style={th}>Player</th>
                  <th style={{ ...th, textAlign: 'right' }}>Ovr / Pot</th>
                  <th style={th}>Status</th>
                  <th style={th}>Rights</th>
                  <th style={{ ...th, textAlign: 'right' }}>Cap hold</th>
                  <th style={{ ...th, textAlign: 'right' }}>Asking</th>
                </tr>
              </thead>
              <tbody>
                {mineFA.map((p: any) => (
                  <tr key={p.id}>
                    {who(p)}
                    {rat(p)}
                    <td style={tdc}>
                      {p.rfa ? tag('Restricted', C_RFA, 'Qualifying offer ' + fmtMoney(p.rfa.qo)) : tag('Unrestricted', C_UFA)}
                      {p.rfa && <span style={muted}>QO {fmtMoney(p.rfa.qo)}</span>}
                    </td>
                    <td style={tdc}>{BIRD_LABEL[(p.yrsWith || 0) >= 3 ? 'full' : (p.yrsWith || 0) >= 2 ? 'early' : 'non']}</td>
                    <td style={tdr}>{fmtMoney(capHold(gm, s, p))}</td>
                    <td style={tdr}>{fmtMoney(p.ask || 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}
      </div>
      <p className="contracts-caption">
        Later summers are estimates: Bird rights assume he stays with you, qualifying offers and cap holds are based on his salary then.
        Players whose deals run past {lbl(summers[3])} aren’t shown.
      </p>
    </section>
  );
}
