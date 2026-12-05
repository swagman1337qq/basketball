// Salary-cap indicator: team salary against the floor, cap, tax line and the league's apron or hard cap lines
// (cba.ts capLines: one apron under the classic cap, two under the 2023 apron rules).
import type { Game } from '../engine/Game';
import type { CSSProperties } from 'react';
import { capLineName, capLines, capRules, capState, nums, teamSalary } from '../engine/cba';
import { fmtMoney } from '../engine/capModel';

// delta: a hypothetical change (a trade being built): the bar and numbers show payroll after it,
// with a tick where payroll is now.
export function CapBar({
  gm,
  s,
  tid,
  compact,
  delta = 0,
  style,
}: {
  gm: Game;
  s: any;
  tid: number;
  compact?: boolean;
  delta?: number;
  style?: CSSProperties;
}) {
  const N = nums(gm),
    offseason = s.phase === 'fa' || s.phase === 'draft';
  const pay0 = teamSalary(gm, s, tid),
    payH0 = offseason ? teamSalary(gm, s, tid, { holds: true }) : pay0,
    pay = pay0 + delta,
    payH = payH0 + delta;
  const rules = capRules(gm),
    lines = capLines(gm),
    top = lines[lines.length - 1][1],
    max = Math.max(top * 1.08, payH * 1.04),
    x = (v: number) => (Math.min(v, max) / max) * 100;
  const state =
    rules === 'aprons' && payH > N.AP2
      ? ['Above the 2nd apron', 'var(--gm-bad)']
      : rules === 'aprons' && payH > N.AP1
        ? ['Above the 1st apron', 'var(--gm-bad)']
        : (rules === 'hard' || rules === 'simple') && payH > N.AP2
          ? [rules === 'hard' ? 'Over the hard cap' : 'Over the ceiling', 'var(--gm-bad)']
          : rules === 'classic' && payH > N.AP1
            ? ['Above the apron', 'var(--color-accent-900)']
            : payH > N.TAX
              ? ['Taxpayer', 'var(--color-accent-800)']
              : payH > N.CAP
                ? ['Over the cap', 'var(--color-accent-700)']
                : ['Under the cap', 'var(--gm-good)'];
  const marks: [string, number][] = [['Floor', N.FLOOR], ...lines.map(([l, v]): [string, number] => [l, v])],
    last = lines[lines.length - 1],
    lastName = last[2] === 'AP1' || last[2] === 'AP2' ? capLineName(gm, last[2]) : '';
  const room = N.CAP - payH;
  return (
    <div data-tour="capbar" style={{ marginTop: 0, marginRight: 0, marginBottom: compact ? 12 : 16, marginLeft: 0, ...style }}>
      <div style={{ display: 'flex', gap: '12px', alignItems: 'baseline', flexWrap: 'wrap', fontSize: '12.5px', marginBottom: '4px' }}>
        <b style={{ color: state[1] }}>{state[0]}</b>
        <span>
          {delta !== 0 ? 'After this trade: ' : 'Team salary '}
          {fmtMoney(pay)}
          {payH !== pay ? ' · ' + fmtMoney(payH) + ' with cap holds' : ''}
          {delta !== 0 ? (
            <span style={{ color: delta > 0 ? 'var(--gm-bad)' : 'var(--gm-good)' }}>
              {' '}
              ({delta > 0 ? '+' : '−'}
              {fmtMoney(Math.abs(delta))})
            </span>
          ) : null}
        </span>
        <span style={{ color: 'var(--color-neutral-700)' }}>
          {room >= 0 ? fmtMoney(room) + ' in cap room' : fmtMoney(-room) + ' over the cap'} ·{' '}
          {payH <= N.TAX ? fmtMoney(N.TAX - payH) + ' under the tax' : fmtMoney(payH - N.TAX) + ' over the tax'} ·{' '}
          {rules === 'aprons' && payH <= N.AP1
            ? fmtMoney(N.AP1 - payH) + ' under the 1st apron'
            : payH <= last[1]
              ? fmtMoney(last[1] - payH) + ' under ' + lastName
              : fmtMoney(payH - last[1]) + ' over ' + lastName}
        </span>
      </div>
      <div
        style={{
          position: 'relative',
          height: compact ? 10 : 14,
          background: 'var(--color-neutral-100)',
          borderRadius: 3,
          overflow: 'visible',
        }}
        title={'Team salary against the floor, cap, tax line and ' + (rules === 'aprons' ? 'aprons' : lastName.replace(/^the /, ''))}
      >
        <div
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            bottom: 0,
            width: x(pay) + '%',
            background: state[1],
            opacity: 0.75,
            borderRadius: 3,
          }}
        />
        {payH !== pay && (
          <div
            style={{
              position: 'absolute',
              left: x(pay) + '%',
              top: 0,
              bottom: 0,
              width: x(payH) - x(pay) + '%',
              background: state[1],
              opacity: 0.3,
            }}
          />
        )}
        {marks.map(([k, v]) => (
          <div key={k} style={{ position: 'absolute', left: x(v) + '%', top: -3, bottom: -3, width: 1, background: 'var(--color-text)' }} />
        ))}
        {delta !== 0 && (
          <div
            title={'Now: ' + fmtMoney(payH0)}
            style={{
              position: 'absolute',
              left: x(payH0) + '%',
              top: -5,
              bottom: -5,
              width: 3,
              marginLeft: -1,
              background: 'var(--color-neutral-600)',
              borderRadius: 2,
            }}
          />
        )}
      </div>
      {!compact && (
        <div style={{ position: 'relative', height: 26, fontSize: '10.5px', color: 'var(--color-neutral-700)' }}>
          {marks.map(([k, v], i) => (
            <span
              key={k}
              style={{ position: 'absolute', left: x(v) + '%', top: i % 2 ? 13 : 1, transform: 'translateX(-50%)', whiteSpace: 'nowrap' }}
            >
              {k} {fmtMoney(v)}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

// How much room is left before each line, in plain words: "$4.2M left until the 1st apron".
export function capLeft(gm: Game, s: any, tid: number, pay: number): { label: string; v: number; over: boolean; hard?: boolean }[] {
  const N = nums(gm),
    hc = capState(s, tid).hardCap,
    rows: { label: string; v: number; over: boolean; hard?: boolean }[] = [];
  const add = (label: string, line: number, hard = false) => rows.push({ label, v: Math.abs(line - pay), over: pay > line, hard });
  add('the cap', N.CAP);
  add('the luxury tax', N.TAX);
  const rules = capRules(gm);
  if (rules === 'hard') add('the hard cap', N.AP2, true);
  else if (rules === 'simple') add('the payroll ceiling', N.AP2, true);
  else if (rules === 'classic') add('the apron', N.AP1, !!hc);
  else {
    add('the 1st apron', N.AP1, hc === 'AP1');
    add('the 2nd apron', N.AP2, hc === 'AP2');
  }
  return rows;
}
export function CapLeft({ gm, s, tid, pay }: { gm: Game; s: any; tid: number; pay: number }) {
  const rows = capLeft(gm, s, tid, pay),
    hc = capState(s, tid).hardCap;
  return (
    <div style={{ display: 'grid', gap: 3, fontSize: '12px' }}>
      {rows.map(r => (
        <div key={r.label} style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
          <span style={{ color: 'var(--color-neutral-700)' }}>
            {r.over ? 'Over ' : 'Until '}
            {r.label}
            {r.hard && r.label.includes('apron') ? ' (your hard cap)' : ''}
          </span>
          <b
            style={{
              color: r.over ? (r.hard ? 'var(--gm-bad)' : 'var(--color-accent-800)') : r.hard ? 'var(--gm-good)' : 'var(--color-text)',
              whiteSpace: 'nowrap',
            }}
          >
            {r.over ? fmtMoney(r.v) + ' over' : fmtMoney(r.v) + ' left'}
          </b>
        </div>
      ))}
      {hc && (capRules(gm) === 'aprons' || capRules(gm) === 'classic') && (
        <div style={{ color: 'var(--color-neutral-700)', fontSize: '11px' }}>
          You’re hard-capped at {capLineName(gm, hc)} this season: payroll can’t go past it.
        </div>
      )}
    </div>
  );
}
