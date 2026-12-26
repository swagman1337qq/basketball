// "How we play" on the Roster page: pace, offense, lineup and focus. Each is the coaching staff's call until you pick an
// option; the staff always keeps what depends on the opponent and the score (coach.ts).
import type { VM } from '../vm';
import { fitWord, STYLE, styleWorth, type StyleKey } from '../../engine/tactics';
import { muted } from '../kit';
import './HowWePlay.css';

export function HowWePlay({ vm, tid }: { vm: VM; tid: number }) {
  const { gm, s } = vm.ctx,
    own: any = gm.clubOf(s, tid)?.tactics || {},
    staff: any = gm.coachTactics(s, tid),
    { top, bigs48 } = gm.rotationNow(s, tid),
    worth = styleWorth(top, gm.db.norms?.lean, bigs48);
  const fit = (k: StyleKey, v: string) => {
    const w = fitWord(worth[k]?.[v]);
    return w ? ' · ' + w : '';
  };
  const set = (k: StyleKey, v: string) =>
    gm.setState((st: any) => {
      const t = { ...(gm.clubOf(st, tid)?.tactics || {}) };
      if (v) t[k] = v;
      else delete t[k];
      return gm.clubPatch(st, tid, { tactics: t });
    });
  return (
    <div className="how-we-play" data-tour="howweplay">
      <div>
        <b>How we play</b> <span style={{ ...muted, fontSize: '11.5px' }}>Your coaches decide the rest, game by game.</span>
      </div>
      <div className="how-we-play-rows">
        {STYLE.map(g => (
          <label key={g.k}>
            <span style={muted}>{g.label}</span>
            <select className="input" value={own[g.k] || ''} onChange={e => set(g.k, e.target.value)}>
              <option value="">Coach decides ({staff[g.k]})</option>
              {g.opts.map(o => (
                <option key={o.v} value={o.v}>
                  {o.v + fit(g.k, o.v)}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <details>
        <summary style={muted}>What these do</summary>
        {STYLE.map(g => (
          <p key={g.k}>
            <b>{g.label}.</b>{' '}
            {g.opts.map(o => (
              <span key={o.v}>
                <i>{o.v}:</i> {o.desc}{' '}
              </span>
            ))}
          </p>
        ))}
        <p>
          Your coaches have beliefs of their own, so what they choose isn&rsquo;t always the best fit. The better your Lead Assistant, the
          better they judge your players. They always run the defense, the matchups and the end of close games.
        </p>
        <p>Your players also practice how you play: they get better a little faster at what it needs.</p>
      </details>
    </div>
  );
}
