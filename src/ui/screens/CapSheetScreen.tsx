// Cap desk: live payroll position, upcoming decisions, exceptions and the original CBA reference.
import { useState } from 'react';
import type { VM } from '../vm';
import {
  capLineName,
  capLines,
  apronSalary,
  capRules,
  BIRD_LABEL,
  birdOf,
  campMax,
  capHold,
  capState,
  DAY,
  exceptionsOf,
  nums,
  rosterMin,
  seasonMax,
  stdIds,
  taxBill,
  teamSalary,
  TRADE_WAIT,
  twoWayIds,
} from '../../engine/cba';
import { decisionsFor, renounce } from '../../engine/cbaFlow';
import { fmtMoney } from '../../engine/capModel';
import { allLeague } from '../../engine/honors';
import { Link, muted } from '../kit';
import { CapBar } from '../CapBar';
import './CapSheetScreen.css';

const tdc: React.CSSProperties = { padding: '4px 8px' };
const fullName: React.CSSProperties = {
  display: 'inline',
  maxWidth: 'none',
  whiteSpace: 'normal',
  overflow: 'visible',
  textOverflow: 'clip',
};

export function CapSheetScreen({ vm }: { vm: VM }) {
  const { gm, s, open } = vm.ctx,
    P = gm.db.P,
    tid = s.me,
    N = nums(gm),
    Y = gm.Y,
    cs = capState(s, tid);
  const [ref, setRef] = useState(false);
  const off = ['draft', 'fa', 'lottery'].includes(s.phase) || (s.phase === 'playoffs' && s.po?.champ != null);
  const Y0 = off ? Y + 1 : Y;
  const withHolds = s.phase === 'fa' || s.phase === 'draft';
  const pay = teamSalary(gm, s, tid),
    payH = teamSalary(gm, s, tid, { holds: true }),
    payS = withHolds ? payH : pay,
    apay = apronSalary(gm, s, tid), // the aprons also count bonuses he isn't likely to earn
    bonusNote = apay !== pay ? ' · incl. ' + fmtMoney(apay - pay) + ' in unlikely bonuses' : '';
  const taxH = (cs as any).taxHist || s.cap?.[tid]?.taxHist || [],
    repeater = taxH.slice(-4).filter(Boolean).length >= 3,
    bill = taxBill(gm, pay, repeater);
  const rules = capRules(gm);
  const status =
    rules === 'classic' && payS > N.AP1
      ? [
          'Above the apron',
          'Taxpayer mid-level only (up to 3 years, no hard cap); the full mid-level and the bi-annual would hard-cap you below here. You pay the luxury tax; trades take back 125% + ' +
            fmtMoney(N.TRADE_BUF) +
            '.',
        ]
      : (rules === 'hard' || rules === 'simple') && payS >= N.AP2 - 0.005
        ? [
            rules === 'hard' ? 'At the hard cap' : 'At the payroll ceiling',
            'No team can go over it: minimum deals only' + (rules === 'hard' ? ', and trades can’t add salary.' : '.'),
          ]
        : rules === 'aprons' && payS > N.AP2
          ? [
              'Above the 2nd apron',
              'No mid-level, no aggregating salaries or taking back more in trades, no cash in trades, the pick seven years out is frozen; 3 of 5 seasons here and your first-rounder drops to 30th.',
            ]
          : rules === 'aprons' && payS > N.AP1
            ? [
                'Above the 1st apron',
                'Taxpayer mid-level only; can’t take back more than 100% of outgoing salary, sign-and-trades or bought-out players who earned over the mid-level.',
              ]
            : payS > N.TAX
              ? ['Taxpayer', 'You pay the luxury tax on the amount over the tax line.']
              : payS > N.CAP
                ? ['Over the cap', 'Sign with exceptions (mid-level, bi-annual, minimum) and Bird rights; match salaries in trades.']
                : ['Under the cap', 'Sign free agents into cap space; absorb salary in trades.'];
  const sheets = (s.offerSheets || []).filter(o => s.managed.includes(o.to));
  const decs = decisionsFor(gm, s, tid),
    dec = s.decide || {};
  const setDec = (k: string, v: boolean) => gm.setState(st => ({ decide: { ...(st.decide || {}), [k]: v } }));
  const exc = exceptionsOf(gm, s, tid),
    ids = s.rosters[tid] || [],
    std = stdIds(gm, ids),
    tw = twoWayIds(gm, ids);
  const holds = withHolds ? s.fa.filter(id => P[id].birdTid === tid) : [];
  // Dead money still to come: whose it is, why, and how much counts each season.
  const DEAD: Record<string, string> = {
      league: 'The league cut his contract short; it still counts on your cap',
      stretch: 'Waived, his salary stretched over more seasons',
      buyout: 'Bought out',
    },
    dead = (cs.dead as any[])
      .map(d => ({
        ...d,
        due: Object.keys(d.amts || {})
          .map(Number)
          .filter(y => y >= Y0 && d.amts[y] > 0),
      }))
      .filter(d => d.due.length);
  const box = (key: string, label: string, value: string, context: React.ReactNode, tone?: 'over' | 'under' | 'at') => (
    <div className="cap-desk-metric" data-cap-metric={key} data-tone={tone}>
      <h3>{label}</h3>
      <div className="cap-desk-value">{value}</div>
      <div className="cap-desk-context">{context}</div>
    </div>
  );
  const distance = (key: string, label: string, line: number, basis: number, context: React.ReactNode) => {
    const delta = +(basis - line).toFixed(2),
      tone = delta > 0 ? 'over' : delta < 0 ? 'under' : 'at';
    return box(key, (delta > 0 ? 'Over ' : delta < 0 ? 'Under ' : 'At ') + label, fmtMoney(Math.abs(delta)), context, tone);
  };
  const exceptionRows = [
    {
      name: 'Non-taxpayer mid-level',
      value: exc.used.includes('cap') ? 'Not available' : exc.used.includes('tpmle') ? 'Not available' : fmtMoney(exc.ntmle) + ' left',
      note: exc.used.includes('cap')
        ? 'You used cap space.'
        : exc.used.includes('tpmle')
          ? 'You used the taxpayer MLE.'
          : 'Up to 4 years · hard cap at ' + capLineName(gm, 'AP1') + '.',
    },
    {
      name: 'Taxpayer mid-level',
      value: exc.used.includes('cap') || exc.used.includes('ntmle') ? 'Not available' : fmtMoney(exc.tpmle),
      note:
        exc.used.includes('cap') || exc.used.includes('ntmle')
          ? 'Unavailable after using cap space or the non-taxpayer MLE.'
          : rules === 'classic'
            ? 'Up to 3 years · for a team over the apron · no hard cap.'
            : 'Up to 2 years · hard cap at 2nd apron.',
    },
    {
      name: 'Bi-annual exception',
      value: exc.used.includes('cap')
        ? 'Not available'
        : cs.baeLast === Y - 1 || cs.baeLast === Y0 - 1
          ? 'Used last season'
          : fmtMoney(exc.bae) + ' left',
      note: exc.used.includes('cap')
        ? 'You used cap space.'
        : cs.baeLast === Y - 1 || cs.baeLast === Y0 - 1
          ? 'Not available in back-to-back seasons.'
          : 'Up to 2 years' + (rules === 'classic' ? ' · hard cap at the apron.' : '.'),
    },
    {
      name: 'Room exception',
      value: exc.used.includes('cap') ? fmtMoney(exc.room) : '—',
      note: exc.used.includes('cap') ? 'Up to 2 years, after using cap space.' : 'Only after using cap space.',
    },
    {
      name: 'Disabled player exception',
      value: s.cap?.[tid]?.dpe ? fmtMoney(s.cap[tid].dpe.amt) : 'None',
      note: s.cap?.[tid]?.dpe
        ? 'For ' + P[s.cap[tid].dpe.pid]?.name + ' · until ' + gm.fmtS(gm.ruleSlot(DAY.DPE_DEADLINE))
        : 'Granted for a season-ending injury.',
    },
    {
      name: 'Minimum exception',
      value: fmtMoney(N.min(0)) + ' to ' + fmtMoney(N.min(10)),
      note: 'By service · always available below a hard cap.',
    },
    {
      name: 'Traded player exceptions',
      value: cs.tpe.length ? cs.tpe.map((x: any) => fmtMoney(x.amt) + ' (from ' + x.from + ')').join(' · ') : 'None',
      note: '',
    },
  ];
  const marks: [string, number][] = [['Floor', N.FLOOR], ...capLines(gm).map(([label, v]): [string, number] => [label, v])];
  return (
    <section className="cap-desk" aria-label="Cap desk">
      <div className="cap-desk-metrics" aria-label="Salary and cap position">
        {box(
          'salary',
          'Team salary',
          fmtMoney(pay),
          <>
            {std.length} standard · {tw.length} two-way
            {withHolds && payH !== pay && (
              <>
                <br />
                {fmtMoney(payH)} with cap holds
              </>
            )}
          </>,
        )}
        {distance(
          'cap',
          'the cap',
          N.CAP,
          payS,
          <>
            Salary cap {fmtMoney(N.CAP)}
            {withHolds && payH !== pay && ' · including cap holds'}
          </>,
        )}
        {distance(
          'tax',
          'tax line',
          N.TAX,
          pay,
          <>
            Tax line {fmtMoney(N.TAX)} · {pay > N.TAX ? 'bill ' + fmtMoney(bill) + (repeater ? ' (repeater)' : '') : 'no tax bill'}
          </>,
        )}
        {rules === 'aprons' && distance('apron1', '1st apron', N.AP1, apay, '1st apron ' + fmtMoney(N.AP1) + bonusNote)}
        {rules === 'aprons' && distance('apron2', '2nd apron', N.AP2, apay, '2nd apron ' + fmtMoney(N.AP2) + bonusNote)}
        {rules === 'classic' && distance('apron1', 'the apron', N.AP1, pay, 'Apron ' + fmtMoney(N.AP1))}
        {rules === 'hard' || rules === 'simple'
          ? distance(
              'hard',
              rules === 'hard' ? 'hard cap' : 'ceiling',
              N.AP2,
              pay,
              (rules === 'hard' ? 'Hard cap ' : 'Ceiling ') + fmtMoney(N.AP2),
            )
          : cs.hardCap
            ? distance(
                'hard',
                'hard cap',
                cs.hardCap === 'AP1' ? N.AP1 : N.AP2,
                apay,
                capLineName(gm, cs.hardCap).replace(/^the (.)/, (_, c: string) => c.toUpperCase()) +
                  ' ' +
                  fmtMoney(cs.hardCap === 'AP1' ? N.AP1 : N.AP2) +
                  ' · for this season' +
                  (apay !== pay ? ' · counts ' + fmtMoney(apay - pay) + ' in unlikely bonuses' : ''),
              )
            : box(
                'hard',
                'Hard cap',
                'None',
                rules === 'aprons'
                  ? 'A mid-level, the bi-annual, or a trade that combines salaries or takes back more than it sends triggers one'
                  : 'Using the non-taxpayer mid-level or the bi-annual triggers one',
              )}
      </div>
      <div className="cap-desk-bar">
        <CapBar gm={gm} s={s} tid={tid} compact style={{ marginBottom: 6 }} />
        <div className="cap-desk-bar-legend">
          {marks.map(([label, value]) => (
            <span key={label}>
              {label} <b>{fmtMoney(value)}</b>
            </span>
          ))}
        </div>
        {withHolds && payH !== pay && (
          <p className="cap-desk-note">Cap space and the bar include cap holds. Tax and apron amounts above use team salary.</p>
        )}
      </div>
      <div className="cap-desk-status">
        <b>
          {status[0]}
          {payS !== pay ? ' (counting cap holds)' : ''}.
        </b>{' '}
        {status[1]} Salary floor {fmtMoney(N.FLOOR)}
        {pay < N.FLOOR ? ': you’re ' + fmtMoney(N.FLOOR - pay) + ' short, and the shortfall is paid to your players at season’s end.' : '.'}
      </div>
      <div className="cap-desk-main">
        <section className="cap-desk-decisions" aria-label="Cap decisions">
          <header className="cap-desk-heading">
            <h3>Decisions</h3>
            <span>Due when free agency opens</span>
          </header>
          {decs.length > 0 && s.phase !== 'fa' ? (
            <div className="cap-desk-scroll">
              <table className="table cap-desk-decision-table">
                <thead>
                  <tr>
                    <th>Player / decision</th>
                    <th className="cap-desk-number">Amount</th>
                    <th>Your choice</th>
                  </tr>
                </thead>
                <tbody>
                  {decs.map(d => {
                    const k = (d.kind === 'teamOpt' ? 'opt' : 'qo') + d.pid,
                      v = dec[k] ?? d.def,
                      p = P[d.pid];
                    return (
                      <tr key={k} data-decision={k}>
                        <td>
                          <Link pid={p.id} onClick={() => open(p.id)} style={fullName}>
                            {p.name}
                          </Link>
                          <div className="cap-desk-note">
                            {p.pos} · Age {p.age} · OVR {p.ovr}
                          </div>
                          <div>{d.label}</div>
                          <p className="cap-desk-note">{d.note}</p>
                        </td>
                        <td className="cap-desk-number">{fmtMoney(d.amt)}</td>
                        <td>
                          <label className="cap-desk-choice">
                            <input
                              type="checkbox"
                              checked={v}
                              aria-label={d.label + ' for ' + p.name}
                              onChange={e => setDec(k, e.target.checked)}
                            />
                            <span>
                              {d.kind === 'teamOpt'
                                ? v
                                  ? 'Exercise'
                                  : 'Decline'
                                : v
                                  ? 'Extend (restricted FA)'
                                  : 'Don’t extend (unrestricted)'}
                            </span>
                          </label>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="cap-desk-note">
              {s.phase === 'fa'
                ? 'Option and qualifying-offer decisions for this summer have been resolved.'
                : 'No option or qualifying-offer decisions due.'}
            </p>
          )}
          {sheets.length > 0 && (
            <div className="cap-desk-offers">
              <div>
                <b>
                  {sheets.length} offer sheet{sheets.length === 1 ? '' : 's'} to answer:
                </b>{' '}
                {sheets.map((o, i) => (
                  <span key={o.id}>
                    {i ? ', ' : ''}
                    <Link pid={o.pid} onClick={() => open(o.pid)} style={fullName}>
                      {P[o.pid]?.name}
                    </Link>{' '}
                    ({fmtMoney(o.terms.amt)} × {o.terms.years})
                  </span>
                ))}
                . <span className="cap-desk-note">Match or decline in your Mailbox (matching adds his salary here).</span>
              </div>
              <button type="button" className="btn btn-primary" onClick={() => gm.setState({ screen: 'mail' })}>
                Open the Mailbox
              </button>
            </div>
          )}
          {holds.length > 0 && (
            <section className="cap-desk-holds" aria-label="Free-agent cap holds">
              <h4>Cap holds</h4>
              <div className="cap-desk-scroll">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Player / rights</th>
                      <th className="cap-desk-number">Cap hold</th>
                      <th>Decision</th>
                    </tr>
                  </thead>
                  <tbody>
                    {holds.map(id => {
                      const p = P[id];
                      return (
                        <tr key={id} data-hold-player={id}>
                          <td>
                            <Link pid={id} onClick={() => open(id)} style={fullName}>
                              {p.name}
                            </Link>
                            <div className="cap-desk-note">
                              {BIRD_LABEL[birdOf(p, tid) || 'non']}
                              {p.rfa ? ' · RFA, QO ' + fmtMoney(p.rfa.qo) : ''}
                            </div>
                          </td>
                          <td className="cap-desk-number">{fmtMoney(capHold(gm, s, p))}</td>
                          <td>
                            <button type="button" className="btn btn-ghost" onClick={() => renounce(gm, id)}>
                              Renounce
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <p className="cap-desk-note">
                Cap holds count until the player signs or you renounce him. Renouncing clears his hold and gives up his Bird rights.
              </p>
            </section>
          )}
          {dead.length > 0 && (
            <section className="cap-desk-holds" aria-label="Dead money">
              <h4>Dead money</h4>
              <div className="cap-desk-scroll">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Player</th>
                      <th className="cap-desk-number">Counts on your cap</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dead.map((d, i) => (
                      <tr key={i} data-dead={d.name}>
                        <td>
                          {P[d.pid] && !P[d.pid].gone ? (
                            <Link pid={d.pid} onClick={() => open(d.pid)} style={fullName}>
                              {d.name}
                            </Link>
                          ) : (
                            d.name
                          )}
                          <div className="cap-desk-note">{DEAD[d.mode] || 'Waived'}</div>
                        </td>
                        <td className="cap-desk-number">
                          {d.due.map((y: number) => (
                            <div key={y}>
                              {fmtMoney(d.amts[y])} <span className="cap-desk-note">in {y - 1 + '–' + String(y).slice(2)}</span>
                            </div>
                          ))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </section>
        <section className="cap-desk-exceptions" aria-label="Exceptions">
          <header className="cap-desk-heading">
            <h3>Exceptions</h3>
            <span>{off ? 'Reset when free agency opens' : 'Remaining this season'}</span>
          </header>
          <table className="table">
            <thead>
              <tr>
                <th>Exception</th>
                <th>Available</th>
                <th>Conditions</th>
              </tr>
            </thead>
            <tbody>
              {exceptionRows.map(row => (
                <tr key={row.name} data-exception={row.name}>
                  <td>{row.name}</td>
                  <td>{row.value}</td>
                  <td className="cap-desk-note">{row.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
      <section className="cap-desk-reference" aria-label="CBA reference">
        <button type="button" className="cap-desk-reference-toggle" aria-expanded={ref} onClick={() => setRef(!ref)}>
          {ref ? '▾' : '▸'} CBA reference <span className="cap-desk-note">(this season’s numbers)</span>
        </button>
        {ref && (
          <div className="cap-desk-scroll">
            <CbaReference vm={vm} />
          </div>
        )}
      </section>
    </section>
  );
}

function CbaReference({ vm }: { vm: VM }) {
  const { gm, s } = vm.ctx,
    N = nums(gm),
    M = fmtMoney,
    mx = seasonMax(s),
    rules = capRules(gm),
    classic = rules === 'classic',
    waits =
      'A traded player can’t be traded again for ' +
      TRADE_WAIT +
      ' days; a newly signed one waits longer (until ' +
      gm.fmtS(gm.ruleSlot(DAY.SIGNEE_TRADE)) +
      ' after an offseason signing, about 3 months in season).';
  const lines =
    rules === 'classic'
      ? ', apron ' + M(N.AP1)
      : rules === 'aprons'
        ? ', 1st apron ' + M(N.AP1) + ', 2nd apron ' + M(N.AP2)
        : ', hard cap ' + M(N.AP2);
  const rows: [string, string][] = [
    [
      'Cap rules',
      rules === 'classic'
        ? 'Classic soft cap: the NBA’s rules before the 2023 CBA (Settings → Salary cap rules).'
        : rules === 'aprons'
          ? 'Aprons: the NBA’s current rules, the 2023 CBA with both aprons (Settings → Salary cap rules).'
          : 'One hard cap at ' + M(N.AP2) + ' for every team (Settings → Salary cap rules).',
    ],
    [
      'Salary cap',
      M(N.CAP) +
        '. Follows the league’s cap outlook (League → Cap outlook); up to +10% a year. Tax line ' +
        M(N.TAX) +
        lines +
        ', salary floor ' +
        M(N.FLOOR) +
        ' (a team under it pays its players the difference).',
    ],
    [
      'Maximum salary',
      '25% of the cap with 0–6 years of service (' +
        M(N.max(0)) +
        '), 30% with 7–9 (' +
        M(N.max(7)) +
        '), 35% with 10+ (' +
        M(N.max(10)) +
        '). Raises up to 8% with Bird rights, 5% otherwise.',
    ],
    [
      'Rose Rule',
      'A rookie-scale extension can start at 30% of the cap if the player won MVP or made an ' +
        allLeague(gm.db) +
        ' team (or DPOY) in the last season or two of the last three.',
    ],
    [
      'Designated veteran (supermax)',
      '35% for players with 7–9 years of service still with the team that drafted them (or traded for them on their rookie deal), after MVP, DPOY or ' +
        allLeague(gm.db) +
        ' honors. Up to 5 years.',
    ],
    [
      'Minimum salary',
      'By service: ' +
        M(N.min(0)) +
        ' (rookie) to ' +
        M(N.min(10)) +
        ' (10+ years). One-year minimums for 2+ year veterans count as the 2-year minimum on the cap; the league pays the rest.',
    ],
    [
      'Rookie scale',
      'First-round picks sign 4-year deals at 120% of the scale (No. 1: ' +
        M(N.rookie(1)) +
        ', No. 30: ' +
        M(N.rookie(30)) +
        '), with team options on years 3 and 4. Second-rounders sign minimum or two-way deals.',
    ],
    [
      'Qualifying offer',
      'Keeps a player with a rookie-scale deal or 3 or fewer years of service restricted: 130–150% of his rookie salary by pick, otherwise 125% of his salary (at least the minimum plus a bit). He can sign it for one year.',
    ],
    [
      'Restricted free agency',
      'Other teams sign him to an offer sheet; his team can match it (with Bird rights). Arenas provision: for players with 1–2 years of service, offer sheets can’t start above the non-taxpayer mid-level.',
    ],
    [
      'Bird rights',
      'Full Bird (3 seasons with the team without changing teams as a free agent): re-sign up to the max over the cap, up to 5 years. Early Bird (2 seasons): up to 175% of last salary or 105% of the average salary, 2–4 years. Non-Bird: up to 120% of last salary. Rights travel with trades and survive waivers claimed by another team.',
    ],
    [
      'Cap holds',
      'Your unsigned free agents count against the cap until they sign or you renounce them: 120–190% of last salary by Bird level, 250% of salary for rookie-scale RFAs; incomplete-roster charges for spots under 12.',
    ],
    [
      'Mid-level exceptions',
      classic
        ? 'Non-taxpayer ' +
          M(N.NTMLE) +
          ' (4 years, for a team under the apron; using it hard-caps you there for the season). Taxpayer ' +
          M(N.TPMLE) +
          ' (3 years, for a team over the apron or ending over it; no hard cap). One or the other each season. Room ' +
          M(N.ROOM) +
          ' (2 years) for teams that used cap space.'
        : 'Non-taxpayer ' +
          M(N.NTMLE) +
          ' (4 years; hard-caps you at the 1st apron). Taxpayer ' +
          M(N.TPMLE) +
          ' (2 years; hard cap at the 2nd apron; not available above it). Room ' +
          M(N.ROOM) +
          ' (2 years) for teams that used cap space.',
    ],
    [
      'Bi-annual exception',
      M(N.BAE) +
        ', up to 2 years; not in consecutive seasons; hard cap at the ' +
        (classic ? 'apron' : '1st apron') +
        '; not for teams above it.',
    ],
    [
      'Disabled player exception',
      'For a season-ending injury (before ' +
        gm.fmtS(gm.ruleSlot(DAY.DPE_DEADLINE)) +
        '): half his salary or the non-taxpayer MLE, whichever is less, to sign or trade for one player on a one-year deal.',
    ],
    [
      'Two-way contracts',
      'Up to 3 per team for players with fewer than 4 years of service; ' +
        M(N.TWO_WAY) +
        ', off the ' +
        mx +
        '-man roster and the cap; up to ' +
        DAY.TWO_WAY_GAMES +
        ' NBA games; not playoff-eligible. Can be converted to a standard contract.',
    ],
    [
      'Exhibit 10',
      'One-year, non-guaranteed minimum deals for training camp (' +
        campMax(s) +
        '-man offseason limit). Convert to a two-way before opening night, keep (becomes standard) or waive at no cap cost; a waived Exhibit 10 who joins your CCP team earns up to ' +
        M(N.E10_BONUS) +
        '.',
    ],
    [
      '10-day contracts',
      'From ' +
        gm.fmtS(gm.ruleSlot(DAY.TEN_DAY_START)) +
        ': prorated minimum for 10 days, at most two with the same team; after that it’s the rest of the season.',
    ],
    [
      'Hardship exception',
      'With 4+ players out, one player past the ' + mx + '-man limit on a non-guaranteed minimum deal until the roster is healthy.',
    ],
    [
      'Roster',
      mx +
        ' standard contracts in season (' +
        campMax(s) +
        ' in the offseason), at least ' +
        rosterMin(s) +
        '; plus up to 3 two-ways.' +
        (s.rosterLim ? ' (Changed in God Mode; the NBA has 15, 21 and 14.)' : ''),
    ],
    [
      'Options, kickers, no-trade clauses',
      'Player or team option on the final year. Trade kicker: up to 15% of remaining salary, paid when traded (never above the max). No-trade clauses only for 8+ year veterans with 4+ years on the team, re-signing with Bird rights.',
    ],
    ['Over-38 rule', 'Contracts of 4+ years can’t run past his 38th birthday (in effect: fewer years for older players).'],
    [
      'Extensions',
      'Rookie scale: in the offseason before his final season until opening night, up to 5 years. Veterans: 2 years after signing, with 2 or fewer years left; first year up to ' +
        (classic ? '120%' : '140%') +
        ' of his salary or of the average salary; 4 years (5 for supermax).',
    ],
    [
      'Waivers',
      'Guaranteed salary stays on the cap as dead money in the seasons it was due. Stretch provision: spread over twice the remaining years plus one. Buyouts: he gives some back. Teams under the cap can claim waived players. Released after March 1: not playoff-eligible for a new team.',
    ],
    [
      'Trades',
      classic
        ? 'Over the cap you may take back 175% + ' +
          M(N.TRADE_BUF) +
          ' for up to ' +
          M(N.TRADE_SMALL) +
          ' out, outgoing + ' +
          M(N.TRADE_ADD) +
          ' up to ' +
          M(N.TRADE_BIG) +
          ', then 125% + ' +
          M(N.TRADE_BUF) +
          '; a team over the tax after the trade takes back 125% + ' +
          M(N.TRADE_BUF) +
          '. Any team may combine salaries. A hard-capped team can’t end above the apron. ' +
          waits +
          ' Deadline ' +
          gm.fmtS(gm.ruleSlot(DAY.TRADE_DEADLINE)) +
          '. Stepien rule: never without a first-rounder in consecutive future drafts.'
        : 'Over the cap you may take back 200% + ' +
          M(N.TRADE_BUF) +
          ' for up to ' +
          M(N.TRADE_SMALL) +
          ' out, outgoing + ' +
          M(N.TRADE_ADD) +
          ' up to ' +
          M(N.TRADE_BIG) +
          ', then 125% + ' +
          M(N.TRADE_BUF) +
          '. A team above the 1st apron after the trade: 100%. Taking back more than you send hard-caps you at the 1st apron for the season; combining players’ salaries hard-caps you at the 2nd, and a team above it can’t. ' +
          waits +
          ' Deadline ' +
          gm.fmtS(gm.ruleSlot(DAY.TRADE_DEADLINE)) +
          '. Stepien rule: never without a first-rounder in consecutive future drafts.',
    ],
    [
      'Salary matching',
      'A trade doesn’t have to match as a whole. Each team may split it into separate matches: a player against a player, two together against another, one into a trade exception or cap room. Every player taken in has to fit whole into one of them; minimum deals of up to two seasons need no match. The league office finds the split for you and shows it on the Trade screen. Likely bonuses count as salary; unlikely ones only count against ' +
        (rules === 'aprons' ? 'the aprons' : 'a hard cap') +
        '.',
    ],
    [
      'Traded player exception',
      'A player traded on his own for less than his salary, while you’re over the cap, leaves the difference as an exception for one year. Any later trade can use it to take in a player whose salary fits, next to other players' +
        (rules === 'aprons' ? '; one from a past season hard-caps you at the 1st apron' : '') +
        '.',
    ],
    [
      'Luxury tax',
      'On the last day of the regular season: $1.50 per $1 over for the first ' +
        M(N.TAX_STEP) +
        ', then $1.75, $2.50, $3.25, and +$0.50 per bracket after. Repeaters (taxpayers in 3 of the previous 4 seasons) pay $1 more per bracket.',
    ],
    ...((rules === 'aprons'
      ? [
          [
            '1st apron limits',
            'Above it: no non-taxpayer mid-level or bi-annual, trades take back at most 100% of outgoing salary, a trade exception from a past season can’t be used, and you can’t sign a player waived this season who earned more than the non-taxpayer mid-level.',
          ],
          [
            '2nd apron penalties',
            'Above it: no taxpayer mid-level, no combining salaries in trades, the first-round pick furthest out is frozen in trades; above it in 3 of 5 seasons, your first-rounder moves to the end of the round.',
          ],
        ]
      : classic
        ? [
            [
              'Hard cap',
              'Using the non-taxpayer mid-level or the bi-annual hard-caps you at the apron (' +
                M(N.AP1) +
                ') until the next league year: no signing or trade may take you over it, with room kept to fill the roster with minimum deals. Otherwise there is no ceiling: teams pay the tax instead.',
            ],
          ]
        : []) as [string, string][]),
  ];
  return (
    <table className="table" style={{ fontSize: '12.5px' }}>
      <tbody>
        {rows.map(([k, v]) => (
          <tr key={k}>
            <td style={{ ...tdc, fontWeight: 600, width: '200px', verticalAlign: 'top' }}>{k}</td>
            <td style={tdc}>{v}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
