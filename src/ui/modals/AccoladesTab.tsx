// Accolades: every honor a player has earned in this league, straight from the season awards
// (your award formulas in Settings → Award formulas), the playoffs, the stat leaderboards, the
// draft and the Hall of Fame. Like Basketball Reference's "Awards" box plus voting finishes.
import { useMemo, type ReactNode } from 'react';
import type { VM } from '../vm';
import { Link, muted, ruleH4 } from '../kit';
import './AccoladesTab.css';

const ORD = (n: number) => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
const TEAM_N = ['First', 'Second', 'Third', 'Fourth', 'Fifth'];
const TEAM_AB: Record<string, string> = { ALL: 'All-League', DEF: 'All-Def', ALR: 'All-Rookie' }; // existing short names attached to award rows
// Joke awards (the defaults, plus any you add with a name like these) go in their own box.
const DUBIOUS = new Set(['LVP', 'AVG', 'LIP', 'LEP', 'WDP']),
  dubious = (sn: string, name: string) => DUBIOUS.has(sn) || /least|worst|perfectly average/i.test(name);
const CLASSIC: Record<string, [string, string]> = {
  mvp: ['MVP', 'Most Valuable Player'],
  dpoy: ['DPOY', 'Defensive Player of the Year'],
  roy: ['ROY', 'Rookie of the Year'],
  smoy: ['SMOY', 'Sixth Man of the Year'],
  mip: ['MIP', 'Most Improved Player'],
};
const LEAD: [string, string, (t: any) => number][] = [
  ['pts', 'Scoring', t => t.pts],
  ['trb', 'Rebounding', t => (t.orb || 0) + (t.drb || 0)],
  ['ast', 'Assists', t => t.ast],
  ['stl', 'Steals', t => t.stl],
  ['blk', 'Blocks', t => t.blk],
];
const MIN_GP = 58; // NBA stat titles: 70% of the schedule

interface Row {
  season: number;
  label: string;
  tid?: number;
  line?: string;
  key: string;
  abbr?: string;
} // abbr: the award's existing short name

export function AccoladesTab({ vm }: { vm: VM }) {
  const { gm, s } = vm.ctx,
    p = gm.db.P[s.pid],
    T = s.teams,
    P = gm.db.P;
  const lbl = (y: number) => y - 1 + '–' + String(y).slice(2);
  const tidIn = (y: number, po = false) => {
    const r = (p?.stats || []).filter((x: any) => x.season === y && !!x.po === po);
    return r.length ? r[r.length - 1].tid : undefined;
  };
  const nAw = Object.keys(s.awards || {}).length;

  const data = useMemo(() => {
    const won: Row[] = [],
      teams: Row[] = [],
      votes: Row[] = [],
      dub: Row[] = [],
      series: Row[] = [];
    if (!p) return { won, teams, votes, dub, series, titles: [] as Row[], leads: [] as Row[], allStar: [] as Row[] };
    Object.values(s.awards || {})
      .sort((a: any, b: any) => a.season - b.season)
      .forEach((a: any) => {
        const y = a.season;
        // Single-winner awards: a win, or a finish in the voting.
        const lists: [string, string, any[]][] = a.list
          ? (a.defs || []).filter((d: any) => !d.numTeams && !d.statRange).map((d: any) => [d.shortName, d.name, a.list[d.shortName] || []])
          : Object.entries(CLASSIC).map(([k, [sn, nm]]) => [sn, nm, a[k] || []]);
        lists.forEach(([sn, name, l]) => {
          const i = l.findIndex((e: any) => e.pid === p.id);
          if (i < 0) return;
          const e = l[i],
            bad = dubious(sn, name),
            row: Row = { season: y, tid: e.tid, line: e.line, key: sn, label: name, abbr: sn };
          if (i === 0) (bad ? dub : won).push(row);
          else if (!bad)
            votes.push({
              ...row,
              label:
                ORD(i + 1) +
                ' in ' +
                name +
                ' voting' +
                (e.share != null
                  ? ' (' +
                    (e.share * 100).toFixed(1) +
                    '% share' +
                    (e.first ? ', ' + e.first + ' first-place vote' + (e.first === 1 ? '' : 's') : '') +
                    ')'
                  : ''),
            });
        });
        // Team awards (All-League, All-Defensive, All-Rookie, and any you added).
        const tms: [string, string, number[][]][] = a.teams
          ? (a.defs || []).filter((d: any) => d.numTeams).map((d: any) => [d.shortName, d.name, a.teams[d.shortName] || []])
          : [
              ['ALL', 'All-League', a.allLeague || []],
              ['DEF', 'All-Defensive', a.allDef || []],
              ['ALR', 'All-Rookie', a.allRookie?.length ? [a.allRookie] : []],
            ];
        tms.forEach(([sn, name, t]) =>
          t.forEach((tm, i) => {
            if (tm.includes(p.id))
              teams.push({
                season: y,
                key: sn + (i + 1),
                tid: tidIn(y),
                label: (t.length > 1 ? TEAM_N[i] + ' Team ' : '') + name,
                abbr: (TEAM_AB[sn] || sn) + (t.length > 1 ? ' ' + ORD(i + 1) : ''),
              });
          }),
        );
        // Series MVPs.
        if (a.fmvp?.pid === p.id)
          series.push({ season: y, key: 'FMVP', tid: a.fmvp.tid, line: a.fmvp.line, label: 'Finals MVP', abbr: 'FMVP' });
        Object.entries(a.sfmvp || {}).forEach(([c, e]: any) => {
          if (e?.pid === p.id)
            series.push({ season: y, key: 'SFMVP', tid: e.tid, line: e.line, label: c + ' Finals MVP', abbr: String(c)[0] + 'CF MVP' });
        });
      });
    // All-Star selections and All-Star Game MVPs.
    const allStar: Row[] = [];
    Object.entries(s.allStars || {}).forEach(([y, a]: any) => {
      (['East', 'West'] as const).forEach(c => {
        const st = a[c].starters.includes(p.id),
          rs = a[c].reserves.includes(p.id);
        if (st || rs) allStar.push({ season: +y, key: 'AS', tid: tidIn(+y), label: 'All-Star', line: c + (st ? ' starter' : ' reserve') });
      });
      if (a.game?.mvp === p.id)
        series.push({ season: +y, key: 'ASMVP', tid: a.game.mvpTid, line: a.game.mvpLine, label: 'All-Star Game MVP', abbr: 'ASG MVP' });
    });
    // Championship wins only; a Finals appearance is season history, not an accolade.
    const titles: Row[] = [];
    (s.history || []).forEach((h: any) => {
      const t = tidIn(h.year, true) ?? tidIn(h.year);
      if (t == null) return; // hurt all playoffs still gets the ring
      if (h.champ === t) titles.push({ season: h.year, key: 'CH', tid: t, label: 'League Champion' });
    });
    // League leader in a counting stat (per game, at least 58 games), in seasons the awards were voted.
    const leads: Row[] = [];
    const mySeasons = [...new Set((p.stats || []).filter((r: any) => !r.po).map((r: any) => r.season))] as number[];
    const all = Object.values(P) as any[];
    mySeasons
      .filter(y => (s.awards || {})[y])
      .forEach(y => {
        const mine = gm.seasonTotals(p, y);
        if (!mine || mine.gp < MIN_GP) return;
        const pool = all
          .filter(q => (q.stats || []).some((r: any) => r.season === y && !r.po))
          .map(q => ({ q, t: gm.seasonTotals(q, y) }))
          .filter(x => x.t && x.t.gp >= MIN_GP);
        LEAD.forEach(([k, name, f]) => {
          const best = pool.reduce((b, x) => (f(x.t) / x.t.gp > f(b.t) / b.t.gp ? x : b), pool[0]);
          if (best?.q.id === p.id)
            leads.push({
              season: y,
              key: 'LEAD' + k,
              tid: tidIn(y),
              label: 'Led the league in ' + name.toLowerCase(),
              line: (f(mine) / mine.gp).toFixed(1) + ' per game',
              abbr: (k === 'trb' ? 'REB' : k.toUpperCase()) + ' leader',
            });
        });
      });
    return { won, teams, votes, dub, series, titles, leads, allStar };
  }, [p?.id, nAw, (s.history || []).length, Object.keys(s.allStars || {}).length]);

  if (!p) return null;
  const { won, teams, votes, dub, series, titles, leads, allStar } = data;
  const hof = (s.hof || []).find((h: any) => h.pid === p.id),
    no1 = p.dr?.rd === 1 && p.dr?.pick === 1,
    L = p.legacy;

  // Group the same existing honors, using full names instead of summary chips.
  const count = (rows: Row[]) => {
    const groups = new Map<string, { label: string; years: number[]; rows: Row[] }>();
    for (const r of rows) {
      const group = groups.get(r.label) || { label: r.label, years: [], rows: [] };
      group.years.push(r.season);
      group.rows.push(r);
      groups.set(r.label, group);
    }
    return [...groups.values()];
  };
  // Three or more consecutive award years form a range; pairs stay separate.
  const yearsText = (years: number[]) => {
    const sorted = [...new Set(years)].sort((a, b) => a - b),
      parts: string[] = [];
    for (let i = 0; i < sorted.length;) {
      let end = i;
      while (end + 1 < sorted.length && sorted[end + 1] === sorted[end] + 1) end++;
      if (end - i >= 2) parts.push(sorted[i] + '–' + sorted[end]);
      else for (let j = i; j <= end; j++) parts.push(String(sorted[j]));
      i = end + 1;
    }
    return parts.join(', ');
  };
  const honors = [
    ...count(titles),
    ...count(won),
    ...count(allStar),
    ...count(series),
    ...count(teams).map(c => ({ ...c, label: c.label.replace(/^(First|Second|Third|Fourth|Fifth) Team (.+)$/, '$2 $1 Team') })),
    ...count(leads).map(c => ({
      ...c,
      label: c.label.replace(/^Led the league in (.+)$/, (_, name: string) => name[0].toUpperCase() + name.slice(1) + ' leader'),
    })),
  ];
  const listStyle = { margin: '0 0 18px', paddingLeft: 24, fontSize: 15, lineHeight: 1.65, listStyleType: 'disc' };
  const Team = ({ tid }: { tid?: number }) =>
    tid != null && T[tid] ? (
      <Link onClick={() => gm.setState({ teamModal: tid, modal: false })}>{T[tid].abbr}</Link>
    ) : (
      <span style={muted}>—</span>
    );
  // Each grouped honor opens to its seasons (newest first): the season, the team (a link) and the stat line.
  const HonorList = ({ groups }: { groups: ReturnType<typeof count> }) => (
    <ul className="accolades-list" style={listStyle}>
      {groups.map((c, i) => (
        <li key={i} style={{ marginBottom: 4, overflowWrap: 'anywhere' }}>
          <details className="accolades-honor">
            <summary>{(c.rows.length > 1 ? c.rows.length + '× ' : '') + c.label + ' (' + yearsText(c.years) + ')'}</summary>
            <ul className="accolades-seasons">
              {[...c.rows]
                .sort((a, b) => b.season - a.season)
                .map((r, j) => (
                  <li key={j}>
                    <span>{lbl(r.season)}</span>
                    <Team tid={r.tid} />
                    <span className="accolades-line">{r.line || ''}</span>
                  </li>
                ))}
            </ul>
          </details>
        </li>
      ))}
    </ul>
  );
  const Section = ({ title, rows, note }: { title: string; rows: Row[]; note?: ReactNode }) =>
    rows.length ? (
      <section style={{ marginBottom: 18 }}>
        <h4 style={ruleH4}>{title}</h4>
        <HonorList groups={count(rows)} />
        {note && <p style={{ ...muted, fontSize: '11.5px', margin: '-12px 0 0' }}>{note}</p>}
      </section>
    ) : null;

  const nothing = !honors.length && !votes.length && !dub.length && !hof && !no1 && !L;
  return (
    <div style={{ marginTop: 18 }}>
      {honors.length > 0 && <HonorList groups={honors} />}
      {(allStar.length > 0 || leads.length > 0) && (
        <div className="accolades-notes">
          {allStar.length > 0 && (
            <p>All-Star selections: twelve per conference at mid-season, five starters (the fan vote) and seven reserves (the coaches).</p>
          )}
          {leads.length > 0 && (
            <p>League leaders: per game, among players with at least {MIN_GP} games (70% of the season), like the NBA’s stat titles.</p>
          )}
        </div>
      )}
      {(hof || no1 || L) && (
        <section style={{ marginBottom: 18 }}>
          <h4 style={ruleH4}>Career milestones</h4>
          <ul style={listStyle}>
            {hof && (
              <li>
                Hall of Fame ({hof.year}){hof.firstBallot ? ' · First ballot' : ''}
                {hof.honors ? <span style={muted}> · {hof.honors}</span> : ''}
              </li>
            )}
            {no1 && (
              <li>
                No. 1 overall pick ({p.draft})
                {p.draftTid != null && T[p.draftTid] ? ' · ' + T[p.draftTid].region + ' ' + T[p.draftTid].name : ''}
              </li>
            )}
            {L && (
              <li>
                Before this league: {L.seasons} seasons, {L.pts} pts · {L.reb} reb · {L.ast} ast
                {L.allStar ? ', ' + L.allStar + '× All-Star' : ''}
              </li>
            )}
          </ul>
        </section>
      )}
      <Section title="Award voting" rows={votes} note="Finishes in the media vote without winning (100 voters)." />
      <Section title="Dubious honors" rows={dub} note="The joke awards from your award formulas." />
      {nothing && <p style={{ ...muted, fontStyle: 'italic' }}>No accolades yet. Awards are voted at the end of each regular season.</p>}
      <p style={{ ...muted, fontSize: '11.5px', marginTop: 10 }}>
        Awards come from your award formulas (
        <Link onClick={() => gm.setState({ screen: 'settings', modal: false })}>Settings → Award formulas</Link>); every season’s full
        results are on the <Link onClick={() => gm.setState({ screen: 'awards', modal: false })}>Awards</Link> screen.
      </p>
    </div>
  );
}
