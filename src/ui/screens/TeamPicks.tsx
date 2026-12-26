// Roster → Draft picks: every pick the team has, one line each (ui/pickLedger.ts). What became of its own picks, and the
// buttons to trade them, are under Draft → Your picks.
import type { VM } from '../vm';
import { pickLedger } from '../pickLedger';
import './TeamPicks.css';

export function TeamPicks({ vm, tid }: { vm: VM; tid: number }) {
  const { gm, s, T } = vm.ctx,
    years = pickLedger(gm, s, tid, gm.isUser(s, tid)),
    count = (rd: number, one: string) => {
      const n = years.reduce((sum, y) => sum + y.have.filter(x => x.rd === rd).length, 0);
      return n + ' ' + one + (n === 1 ? '' : 's');
    },
    // "Projected mid first" → "Mid first", under the column's name.
    where = (proj: string) => {
      const x = proj.replace(/^Projected /, '');
      return x && x[0].toUpperCase() + x.slice(1);
    },
    notes = (list: string[]) =>
      list.map(t => (
        <span className="team-picks-note" key={t}>
          {t}
        </span>
      ));
  return (
    <section className="team-picks" aria-label={T[tid].region + '’s draft picks'}>
      <p className="team-picks-note">
        {T[tid].region} {T[tid].name}: {count(1, 'first-round pick')}, {count(2, 'second-round pick')}
      </p>
      <ul>
        <li className="team-picks-head" aria-hidden="true">
          <span>Draft</span>
          <span>Round</span>
          <span>Pick</span>
          <span>Projected</span>
        </li>
        {years.flatMap(y =>
          y.have.length
            ? y.have.map((x, i) => (
                <li key={x.key} className={i ? 'is-more' : undefined}>
                  <b>{y.yr}</b>
                  <span>{x.rd === 1 ? '1st' : '2nd'}</span>
                  <div>
                    {x.what}
                    {notes(x.notes)}
                    {i === y.have.length - 1 && notes(y.swaps)}
                  </div>
                  <span className="team-picks-where">{where(x.proj)}</span>
                </li>
              ))
            : [
                <li key={y.yr} className="is-none">
                  <b>{y.yr}</b>
                  <span />
                  <div>
                    No picks
                    {notes(y.swaps)}
                  </div>
                  <span />
                </li>,
              ],
        )}
      </ul>
    </section>
  );
}
