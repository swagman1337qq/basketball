import { useEffect, useRef } from 'react';
import type { VM } from '../vm';
import { dismissSeasonRecap, seasonRecap, seasonRecapYear } from '../seasonRecap';
import { teamWash } from '../teamTint';
import './SeasonRecapModal.css';

export function SeasonRecapModal({ vm }: { vm: VM }) {
  const { gm, s } = vm.ctx;
  const year = seasonRecapYear(s, gm.Y);
  const blocked =
    s.screen === 'game' ||
    s.modal ||
    s.teamModal != null ||
    s.listModal ||
    s.boxId ||
    s.dialog ||
    s.coachPid != null ||
    s.anPid != null ||
    s.letterOpen ||
    s.gmSetup ||
    s.tour != null ||
    s.specPick;
  return year != null && !blocked ? <Recap key={year} vm={vm} year={year} /> : null;
}

function Recap({ vm, year }: { vm: VM; year: number }) {
  const { gm, s, logo, open, openTeam } = vm.ctx;
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, []);
  const recap = seasonRecap(gm, year);
  if (!recap) return null;
  const close = () => {
    dialog.current?.close();
    gm.setState(dismissSeasonRecap(s, year));
  };
  const follow = (fn: () => void) => () => {
    close();
    fn();
  };
  const player = (p: any) => (
    <div
      className="season-recap-player"
      key={p.pid}
      style={gm.isUser(s, p.tid) ? { background: teamWash(s.teams[p.tid]?.colors?.[0]) } : undefined}
    >
      <div>
        <span>{p.pos} </span>
        <button className="btn btn-ghost" data-pid={p.pid} onClick={follow(() => open(p.pid))}>
          {p.name}
        </button>{' '}
        <button className="btn btn-ghost" onClick={follow(() => openTeam(p.tid))}>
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
    <dialog
      ref={dialog}
      className="season-recap-dialog"
      aria-labelledby="season-recap-title"
      onCancel={e => {
        e.preventDefault();
        e.stopPropagation();
        close();
      }}
    >
      <header>
        <div>
          <span>Season complete</span>
          <h2 id="season-recap-title">
            {year - 1}–{String(year).slice(2)} season recap
          </h2>
        </div>
        <button className="btn btn-secondary" onClick={close} autoFocus>
          Continue
        </button>
      </header>
      <div className="season-recap-columns">
        <div>
          <section>
            <h3>League champions</h3>
            {recap.champion && (
              <button className="btn btn-ghost season-recap-champion" onClick={follow(() => openTeam(recap.champion!.tid))}>
                {logo(recap.champion.tid, 32)}
                {recap.champion.name}
              </button>
            )}
            <button className="btn btn-ghost" onClick={follow(() => gm.setState({ screen: 'playoffs', modal: false }))}>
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
                <button className="btn btn-ghost" onClick={follow(() => openTeam(t.tid))}>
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
                onClick={follow(() =>
                  recap.coach.cid != null ? gm.setState({ coachPid: recap.coach.cid, coachTab: 'coach' }) : openTeam(recap.coach.tid),
                )}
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
        <button className="btn btn-secondary" onClick={follow(() => gm.setState({ screen: 'awards', awardsYear: year }))}>
          Full awards and voting
        </button>
        <button className="btn btn-primary" onClick={close}>
          Continue
        </button>
      </footer>
    </dialog>
  );
}
