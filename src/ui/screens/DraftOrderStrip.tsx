import { useState } from 'react';
import type { VM } from '../vm';
import { DraftPickOrder } from './DraftPickOrder';

/** The clock belongs to the draft, while an inspected pick is only a trade target. */
export function DraftOrderStrip({ vm }: { vm: VM }) {
  const [inspected, setInspected] = useState<number | null>(null);
  const [orderOpen, setOrderOpen] = useState(!!vm.dr.isFuture);
  const order = vm.dr.order || [];
  const clock = order.find((pick: any) => pick.onClock);
  const next = order.filter((pick: any) => !pick.pid && (!clock || pick.n > clock.n)).slice(0, 4);
  const selected = order.find((pick: any) => pick.n === inspected);
  return (
    <section className="draft-order-overview" aria-label="Draft pick overview">
      {vm.dr.isCurrent && next.length > 0 && (
        <>
          <div className="draft-next-heading">
            <h3>{clock ? 'Next up' : 'Projected first picks'}</h3>
            <span className="draft-muted">Click a pick to trade for it</span>
          </div>
          <div className="draft-next-picks">
            {next.map((pick: any) => (
              <button
                key={pick.n}
                type="button"
                className="btn btn-secondary draft-next-pick"
                data-next-pick={pick.n}
                aria-pressed={inspected === pick.n}
                onClick={() => setInspected(pick.n)}
              >
                <span className="draft-next-number">
                  #{pick.n}
                  {pick.mine ? ' · Your pick' : ''}
                </span>
                <span className="draft-next-team">
                  <span className="draft-next-logo" aria-hidden="true">
                    {pick.logo}
                  </span>
                  <span>{pick.team}</span>
                </span>
                {pick.via && <span className="draft-muted">{pick.via}</span>}
              </button>
            ))}
          </div>
        </>
      )}
      {vm.dr.isCurrent && selected && (
        <div className="draft-pick-context" aria-label="Selected draft pick">
          <span>
            Selected pick <strong>#{selected.n}</strong> · {selected.team}
          </span>
          {selected.canTrade && (
            <>
              <button type="button" className="btn btn-secondary" onClick={selected.tradePick}>
                {selected.tradeLbl}
              </button>
              <button type="button" className="btn btn-ghost" onClick={selected.proposeTrade}>
                Propose trade
              </button>
            </>
          )}
          <button type="button" className="btn btn-ghost" onClick={selected.openT}>
            View team
          </button>
          <button type="button" className="btn btn-ghost" aria-label="Close selected pick" onClick={() => setInspected(null)}>
            ×
          </button>
        </div>
      )}
      <details className="draft-order-disclosure" open={orderOpen} onToggle={event => setOrderOpen(event.currentTarget.open)}>
        <summary>{vm.dr.isFuture ? 'Your picks in ' + vm.ctx.s.dClass : 'Full draft order · ' + order.length + ' picks'}</summary>
        <DraftPickOrder vm={vm} compact={vm.dr.isCurrent} onSelectPick={setInspected} visible={orderOpen} />
      </details>
    </section>
  );
}
