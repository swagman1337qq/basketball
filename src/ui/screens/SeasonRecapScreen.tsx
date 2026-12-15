import type { VM } from '../vm';
import { continueSeasonRecap, pendingSeasonRecapYear, seasonRecap, seasonRecapYear } from '../seasonRecap';
import { teamWash } from '../teamTint';
import './SeasonRecapScreen.css';

export function SeasonRecapScreen({ vm }: { vm: VM }) {
  const { gm, s, logo, open, openTeam } = vm.ctx;
  const year = seasonRecapYear(s, gm.Y);
  if (year == null) return <p>No completed season summary is available.</p>;
  const recap = seasonRecap(gm, year);
  if (!recap) return null;
  const close = () => gm.setState(st => continueSeasonRecap(st, gm.Y, year));
  const finishing = pendingSeasonRecapYear(s, gm.Y) === year;
  const nextLabel = finishing
    ? !s.spectator && s.letters?.[year]?.length && (s.letterUnread === year || s.letterOpen === year)
      ? 'Continue to owner letter'
      : 'Continue'
    : 'Return to awards';
  const player = (p: any) => (
    <div
      className="season-recap-player"
      key={p.pid}
      style={gm.isUser(s, p.tid) ? { background: teamWash(s.teams[p.tid]?.colors?.[0]) } : undefined}
    >
      <div>
        <span>{p.pos} </span>
        <button className="btn btn-ghost" data-pid={p.pid} onClick={() => open(p.pid)}>
          {p.name}
        </button>{' '}
        <button className="btn btn-ghost" onClick={() => openTeam(p.tid, year)}>
          ({p.abbr})
        </button>
      </div>
      <div className="season-recap-line">{p.line}</div>
    </div>
  );
  const group = (g: any) => (
    <section key={g.key}>
      <h3>{g.title}</h3>
      {g.teams.map((players: any[], i: number) => (
        <div key={i} className="season-recap-team">
          <h4>{['1st', '2nd', '3rd'][i] || i + 1 + 'th'} team</h4>
          {players.map(player)}
          {!players.length && <p>No eligible players.</p>}
        </div>
      ))}
    </section>
  );
  return (
    <section className="season-recap-screen" aria-labelledby="season-recap-title">
      <header>
        <div>
          <span>Season complete</span>
          <h2 id="season-recap-title">
            {year - 1}–{String(year).slice(2)} season summary
          </h2>
        </div>
        <button className="btn btn-secondary" onClick={close}>
          {nextLabel}
        </button>
      </header>
      <div className="season-recap-columns">
        <div>
          <section>
            <h3>League champions</h3>
            {recap.champion && (
              <button className="btn btn-ghost season-recap-champion" onClick={() => openTeam(recap.champion!.tid, year)}>
                {logo(recap.champion.tid, 32)}
                {recap.champion.name}
              </button>
            )}
            <button className="btn btn-ghost" onClick={() => vm.goTo('playoffs')}>
              Playoff bracket
            </button>
            {recap.finalsMvp && (
              <>
                <h4>Finals MVP</h4>
                {player(recap.finalsMvp)}
              </>
            )}
            {recap.conferenceMvps.length > 0 && (
              <>
                <h4>Conference Finals MVPs</h4>
                {recap.conferenceMvps.map((p: any) => (
                  <div key={p.conf}>
                    <small>{p.conf}</small>
                    {player(p)}
                  </div>
                ))}
              </>
            )}
          </section>
          <section>
            <h3>Best record</h3>
            {recap.bestRecords.map((t: any) => (
              <div key={t.conf}>
                <h4>{t.conf}ern Conference</h4>
                <button className="btn btn-ghost" onClick={() => openTeam(t.tid, year)}>
                  {t.name}
                </button>{' '}
                ({t.record})
              </div>
            ))}
          </section>
          {recap.individuals.map((a: any) => (
            <section key={a.key}>
              <h3>{a.title}</h3>
              {a.winner ? player(a.winner) : <p>Not awarded: no eligible players.</p>}
            </section>
          ))}
          {recap.coach && (
            <section>
              <h3>Coach of the Year</h3>
              <button
                className="btn btn-ghost"
                onClick={() =>
                  recap.coach.cid != null ? gm.setState({ coachPid: recap.coach.cid, coachTab: 'coach' }) : openTeam(recap.coach.tid, year)
                }
              >
                {recap.coach.name}
              </button>
              <div>
                {recap.coach.abbr} · {recap.coach.line}
              </div>
            </section>
          )}
        </div>
        <div>
          {recap.groups.filter((g: any) => g.key === 'ALL').map(group)}
          {recap.groups.filter((g: any) => !['ALL', 'DEF', 'ALR'].includes(g.key)).map(group)}
        </div>
        <div>{recap.groups.filter((g: any) => ['DEF', 'ALR'].includes(g.key)).map(group)}</div>
      </div>
      <footer>
        <button className="btn btn-secondary" onClick={() => gm.setState({ screen: 'awards', awardsYear: year })}>
          Full awards and voting
        </button>
        <button className="btn btn-primary" onClick={close}>
          {nextLabel}
        </button>
      </footer>
    </section>
  );
}
