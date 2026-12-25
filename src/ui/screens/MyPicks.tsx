// Draft → Your picks: the picks your team has in the next drafts, and what happened to your own (ui/pickLedger.ts).
import type { VM } from '../vm';
import { pickLedger, type PickLine } from '../pickLedger';
import { openDraftPickTrade } from '../tradeAssetTabs';
import './MyPicks.css';

export function MyPicks({ vm }: { vm: VM }) {
  const { gm, s, T } = vm.ctx,
    years = pickLedger(gm, s, s.me),
    count = (rd: number) => years.reduce((n, y) => n + y.have.filter(x => x.rd === rd).length, 0),
    many = (n: number, one: string) => n + ' ' + one + (n === 1 ? '' : 's');
  const row = (x: PickLine, away: boolean) => (
    <li key={x.key}>
      <span className="my-picks-round">{x.rd === 1 ? '1st' : '2nd'}</span>
      <div className="my-picks-text">
        <strong>{x.what}</strong>
        {x.proj && <span className="my-picks-sub">{x.proj}</span>}
        {x.notes.map(n => (
          <span className="my-picks-sub" key={n}>
            {n}
          </span>
        ))}
      </div>
      {x.id && (
        <button type="button" className="btn btn-secondary" onClick={() => openDraftPickTrade(gm, x.id!, true)}>
          {away ? 'Trade for it' : 'Trade'}
        </button>
      )}
    </li>
  );
  return (
    <section className="my-picks" aria-label="Your draft picks">
      <h2>{T[s.me].region}’s draft picks</h2>
      <p className="my-picks-sub">
        {many(count(1), 'first-round pick')} and {many(count(2), 'second-round pick')} in the next{' '}
        {years.length === 1 ? 'draft' : years.length + ' drafts'}.
      </p>
      <div className="my-picks-years">
        {years.map(y => (
          <section key={y.yr} aria-label={y.yr + ' draft'}>
            <h3>{y.yr === gm.Y ? y.yr + ' · this June' : y.yr}</h3>
            {y.have.length ? <ul>{y.have.map(x => row(x, false))}</ul> : <p className="my-picks-sub">No picks in this draft.</p>}
            {y.swaps.map(t => (
              <p className="my-picks-sub" key={t}>
                {t}
              </p>
            ))}
            {y.gone.length > 0 && (
              <>
                <h4>Your own picks you don’t have</h4>
                <ul>{y.gone.map(x => row(x, true))}</ul>
              </>
            )}
          </section>
        ))}
      </div>
    </section>
  );
}
