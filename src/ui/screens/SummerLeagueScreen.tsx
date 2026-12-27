// The Summer League tab (2026-12-05, summerLeague.ts): your invites before July 10, then the Las Vegas schedule day by
// day with every score and box score, the group standings and bracket, each team's summer roster and the leaders. Box
// scores are built when you open one (kept in memory while you play, or replayed from the game's seed), so the tab
// costs nothing while you sim. No stats are kept past training camp: during the season it shows last summer's
// standings, bracket and champion.
import { useMemo, useState } from 'react';
import type { VM } from '../vm';
import { Link, muted, Seg, td, th } from '../kit';
import {
  nextSummerSort,
  sortSummerRows,
  summerPlayerRow,
  summerPreferences,
  type SummerPosition,
  type SummerTab,
} from '../summerLeagueView';
import { SummerPlayerName, SummerPlayerTable } from './SummerLeaguePlayers';
import {
  SL_DAYS,
  SL_INV,
  SL_KIND,
  SL_ROUNDS,
  slBox,
  slEligible,
  slGmSc,
  slInvite,
  slInvites,
  slLine,
  slOpen,
  slRosters,
  slStandings,
  type SlGame,
  type SlLine,
} from '../../engine/summerLeague';
import './SummerLeagueScreen.css';

const f1 = (v: number) => (isFinite(v) ? v.toFixed(1) : '—');
const dayLabel = (d: number) =>
  new Date(2026, 5, 30 + SL_DAYS[d]).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
const stage = (d: number) => (d < SL_ROUNDS ? 'Group games' : d === SL_ROUNDS ? 'Semifinals and placement games' : 'Championship');

export function SummerLeagueScreen({ vm }: { vm: VM }) {
  return <SummerLeagueSeason key={vm.ctx.gm.Y} vm={vm} />;
}

function SummerLeagueSeason({ vm }: { vm: VM }) {
  const { gm, s, T } = vm.ctx;
  const Y = gm.Y,
    cur = s.sl?.y === Y ? s.sl : null,
    last = !cur && s.sl?.done ? s.sl : null,
    open = slOpen(gm, s),
    started = !!cur;
  const preferences = summerPreferences(gm.db, Y);
  const [tab, setTab] = useState<SummerTab>(preferences.tab ?? (open ? 'invites' : started ? 'games' : 'standings'));
  const tabs: [SummerTab, string][] = [
    ...(started ? ([['games', 'Games']] as [SummerTab, string][]) : []),
    ...(started || last ? ([['standings', 'Standings']] as [SummerTab, string][]) : []),
    ['teams', 'Teams'],
    ...(started ? ([['leaders', 'Leaders']] as [SummerTab, string][]) : []),
    ['invites', 'Your invites'],
  ];
  const t = tabs.some(x => x[0] === tab) ? tab : tabs[0][0];
  const champ = (cur?.done ? cur.champ : last?.champ) as number | null | undefined;
  const status = cur
    ? cur.done
      ? (T[champ!]?.region || '') + ' ' + (T[champ!]?.name || '') + ' won the ' + Y + ' Summer League.'
      : 'Las Vegas, July ' +
        SL_DAYS[0] +
        '–' +
        SL_DAYS[SL_DAYS.length - 1] +
        ': ' +
        cur.games.filter((x: SlGame) => x.hs != null).length +
        ' of about 76 games played.'
    : open
      ? 'Las Vegas, July ' +
        SL_DAYS[0] +
        '–' +
        SL_DAYS[SL_DAYS.length - 1] +
        '. Invite up to ' +
        SL_INV +
        ' free agents 25 and under until July ' +
        SL_DAYS[0] +
        '.'
      : last
        ? 'Last summer: ' +
          (T[last.champ]?.region || '') +
          ' ' +
          (T[last.champ]?.name || '') +
          ' won. The next Summer League is in July; invites open after the draft.'
        : 'The Summer League is in July, during free agency. Invites open after the draft.';
  return (
    <div className="sl-screen">
      <p className="sl-status">{status}</p>
      <div className="sl-tabs">
        <Seg
          value={t}
          options={tabs}
          onChange={value => {
            preferences.tab = value;
            setTab(value);
          }}
          browse
        />
      </div>
      {t === 'games' && cur && <Games vm={vm} sl={cur} />}
      {t === 'standings' && (cur || last) && <Standings vm={vm} sl={cur || last} />}
      {t === 'teams' && <Teams vm={vm} />}
      {t === 'leaders' && cur && <Leaders vm={vm} />}
      {t === 'invites' && <Invites vm={vm} />}
      <p className="sl-note">
        Games are played on the quick game model (as the CCP's) and no stats are kept: box scores and totals last until training camp.
      </p>
    </div>
  );
}

function TeamName({ vm, tid, abbr }: { vm: VM; tid: number; abbr?: boolean }) {
  const { T, logo, openTeam } = vm.ctx;
  return (
    <span className="sl-team">
      {logo(tid, 20)}
      <Link onClick={() => openTeam(tid)}>{abbr ? T[tid]?.abbr : T[tid]?.region + ' ' + T[tid]?.name}</Link>
    </span>
  );
}

function Games({ vm, sl }: { vm: VM; sl: any }) {
  const { gm, s, T, isMine } = vm.ctx;
  const [openG, setOpenG] = useState<number | null>(null);
  const games: SlGame[] = sl.games || [];
  const fd = gm.faDayOf(s);
  return (
    <div className="sl-days">
      {SL_DAYS.map((day, d) => {
        const list = games.map((x, i) => ({ x, i })).filter(({ x }) => x.d === d);
        return (
          <section key={d} className="sl-day">
            <h3>
              {dayLabel(d)} <span style={muted}>· {stage(d)}</span>
            </h3>
            {!list.length ? (
              <p style={muted}>
                {d === SL_ROUNDS
                  ? 'The top four after the group games play the semifinals; everyone else a placement game.'
                  : 'The semifinal winners play for the title.'}
              </p>
            ) : (
              <div className="sl-games">
                {list.map(({ x, i }) => {
                  const played = x.hs != null,
                    hw = played && x.hs! > x.as!,
                    mine = isMine(x.h) || isMine(x.a);
                  return (
                    <div key={i} className={'sl-game' + (mine ? ' sl-mine' : '')}>
                      <button
                        className="sl-game-row"
                        disabled={!played}
                        aria-expanded={openG === i}
                        onClick={() => setOpenG(openG === i ? null : i)}
                        title={played ? 'Box score' : day > fd ? 'Not played yet' : ''}
                      >
                        <span className="sl-kind">{x.k === 'g' ? '' : SL_KIND[x.k]}</span>
                        <span className={'sl-side' + (played && !hw ? ' sl-won' : '')}>
                          {T[x.a]?.abbr} {played ? x.as : ''}
                        </span>
                        <span style={muted}>{played ? '–' : 'vs'}</span>
                        <span className={'sl-side' + (hw ? ' sl-won' : '')}>
                          {played ? x.hs : ''} {T[x.h]?.abbr}
                        </span>
                        <span style={muted}>{played ? (x.ot ? 'Final/' + (x.ot > 1 ? x.ot : '') + 'OT' : 'Final') : 'July ' + day}</span>
                      </button>
                      {openG === i && played && <BoxScore vm={vm} i={i} g={x} />}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}

function BoxScore({ vm, i, g }: { vm: VM; i: number; g: SlGame }) {
  const { gm, s, T } = vm.ctx;
  const r = useMemo(() => slBox(gm, s, i), [gm, s.sl, i]);
  if (!r)
    return (
      <p className="sl-box-missing">
        Final {g.as}–{g.hs}. This box score isn’t available any more (a player changed since).
      </p>
    );
  const P = gm.db.P,
    per = r.qs.length ? r.qs : [[g.hs!, g.as!]],
    cols = per.map((_, k) => (k < 4 ? 'Q' + (k + 1) : per.length > 5 ? 'OT' + (k - 3) : 'OT'));
  const diff = (side: 0 | 1) => {
    const v = per.map((q, k) => q[side] - (k ? per[k - 1][side] : 0));
    const fin = side === 0 ? g.hs! : g.as!;
    v[v.length - 1] += fin - per[per.length - 1][side]; // six overtimes settled by a point
    return v;
  };
  const team = (tid: number, box: any) => {
    const rows = Object.entries(box)
      .map(([id, b]: any) => ({ p: P[+id], b }))
      .filter(x => x.p)
      .sort((a, b) => (b.b.min || 0) - (a.b.min || 0));
    const sum = (k: string) => rows.reduce((a, x) => a + (x.b[k] || 0), 0);
    return (
      <div className="sl-box-team">
        <h4>
          <TeamName vm={vm} tid={tid} />
        </h4>
        <div className="sl-scroll">
          <table className="table sl-box-table">
            <thead>
              <tr>
                <th style={th()}>Player</th>
                {['MIN', 'PTS', 'REB', 'AST', 'STL', 'BLK', 'FG', '3P', 'FT', 'TOV', 'PF', '+/-'].map(h => (
                  <th key={h} style={th('right')}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(({ p, b }) => (
                <tr key={p.id}>
                  <td style={td()}>
                    <SummerPlayerName vm={vm} p={p} tid={tid}>
                      <span style={muted}>{p.pos}</span>
                    </SummerPlayerName>
                  </td>
                  {(b.min || 0) > 0 ? (
                    <>
                      <td style={td('right')}>{Math.round(b.min)}</td>
                      <td style={td('right')}>{b.pts}</td>
                      <td style={td('right')}>{(b.orb || 0) + (b.drb || 0)}</td>
                      <td style={td('right')}>{b.ast}</td>
                      <td style={td('right')}>{b.stl}</td>
                      <td style={td('right')}>{b.blk}</td>
                      <td style={td('right')}>
                        {b.fgm}-{b.fga}
                      </td>
                      <td style={td('right')}>
                        {b.tpm}-{b.tpa}
                      </td>
                      <td style={td('right')}>
                        {b.ftm}-{b.fta}
                      </td>
                      <td style={td('right')}>{b.tov}</td>
                      <td style={td('right')}>{b.pf}</td>
                      <td style={td('right')}>{(b.pm > 0 ? '+' : '') + (b.pm ?? 0)}</td>
                    </>
                  ) : (
                    <td style={{ ...td(), ...muted }} colSpan={12}>
                      DNP
                    </td>
                  )}
                </tr>
              ))}
              <tr className="sl-totals">
                <td style={td()}>Team</td>
                <td style={td('right')}></td>
                <td style={td('right')}>{sum('pts')}</td>
                <td style={td('right')}>{sum('orb') + sum('drb')}</td>
                <td style={td('right')}>{sum('ast')}</td>
                <td style={td('right')}>{sum('stl')}</td>
                <td style={td('right')}>{sum('blk')}</td>
                <td style={td('right')}>
                  {sum('fgm')}-{sum('fga')}
                </td>
                <td style={td('right')}>
                  {sum('tpm')}-{sum('tpa')}
                </td>
                <td style={td('right')}>
                  {sum('ftm')}-{sum('fta')}
                </td>
                <td style={td('right')}>{sum('tov')}</td>
                <td style={td('right')}>{sum('pf')}</td>
                <td style={td('right')}></td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    );
  };
  return (
    <div className="sl-box">
      <table className="table sl-line">
        <thead>
          <tr>
            <th style={th()}>{SL_KIND[g.k]}</th>
            {cols.map(c => (
              <th key={c} style={th('right')}>
                {c}
              </th>
            ))}
            <th style={th('right')}>Final</th>
          </tr>
        </thead>
        <tbody>
          {(
            [
              [g.a, diff(1), g.as],
              [g.h, diff(0), g.hs],
            ] as [number, number[], number][]
          ).map(([tid, q, fin]) => (
            <tr key={tid}>
              <td style={td()}>{T[tid]?.abbr}</td>
              {q.map((v, k) => (
                <td key={k} style={td('right')}>
                  {v}
                </td>
              ))}
              <td style={{ ...td('right'), fontWeight: 700 }}>{fin}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {team(g.a, r.away.box)}
      {team(g.h, r.home.box)}
    </div>
  );
}

function Standings({ vm, sl }: { vm: VM; sl: any }) {
  const { isMine } = vm.ctx;
  const rank = slStandings({ sl }),
    games: SlGame[] = sl.games || [],
    fin = games.find(x => x.k === 'f'),
    semis = games.filter(x => x.k === 's');
  const won = (x?: SlGame) => (x && x.hs != null ? (x.hs > x.as! ? x.h : x.a) : null);
  const place = (tid: number) => {
    if (sl.champ === tid && sl.done) return 'Champion';
    if (fin && fin.hs != null && (fin.h === tid || fin.a === tid)) return 'Runner-up';
    if (semis.some(x => x.h === tid || x.a === tid)) return 'Semifinal';
    const c = games.find(x => x.k === 'c' && (x.h === tid || x.a === tid));
    return c ? (c.hs == null ? 'Placement game' : won(c) === tid ? 'Won placement game' : 'Lost placement game') : '';
  };
  const g = (x?: SlGame, label?: string) =>
    x ? (
      <div className="sl-bracket-game">
        <span style={muted}>{label}</span>
        <TeamName vm={vm} tid={x.a} abbr /> {x.hs != null ? x.as + '–' + x.hs : 'vs'} <TeamName vm={vm} tid={x.h} abbr />
      </div>
    ) : null;
  return (
    <div className="sl-standings">
      {(semis.length > 0 || fin) && (
        <div className="sl-bracket">
          {g(semis[0], 'Semifinal')}
          {g(semis[1], 'Semifinal')}
          {g(fin, 'Final')}
        </div>
      )}
      <div className="sl-scroll">
        <table className="table">
          <thead>
            <tr>
              <th style={th('right')}>#</th>
              <th style={th()}>Team</th>
              <th style={th('right')}>W</th>
              <th style={th('right')}>L</th>
              <th style={th('right')}>PF</th>
              <th style={th('right')}>PA</th>
              <th style={th('right')}>Diff</th>
              <th style={th()}>Finish</th>
            </tr>
          </thead>
          <tbody>
            {rank.map((tid, i) => {
              const R = sl.rec[tid];
              return (
                <tr key={tid} className={isMine(tid) ? 'sl-mine' : undefined}>
                  <td style={td('right')}>{i + 1}</td>
                  <td style={td()}>
                    <TeamName vm={vm} tid={tid} />
                  </td>
                  <td style={td('right')}>{R[0]}</td>
                  <td style={td('right')}>{R[1]}</td>
                  <td style={td('right')}>{R[2]}</td>
                  <td style={td('right')}>{R[3]}</td>
                  <td style={td('right')}>{(R[2] - R[3] > 0 ? '+' : '') + (R[2] - R[3])}</td>
                  <td style={td()}>{place(tid)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="sl-note">Group games decide the seeds: wins, then point difference.</p>
    </div>
  );
}

function Teams({ vm }: { vm: VM }) {
  const { gm, s, T, isMine } = vm.ctx;
  const P = gm.db.P,
    cur = s.sl?.y === gm.Y ? s.sl : null;
  const invites = slInvites(gm, s);
  const ros: Record<number, number[]> = useMemo(
    () => (cur?.ros ? cur.ros : slOpen(gm, s) || s.phase === 'fa' ? slRosters(gm, s) : {}),
    [cur, s.fa, s.rosters, invites.join(','), gm.Y],
  );
  const tids = Object.keys(ros).map(Number);
  const preferences = summerPreferences(gm.db, gm.Y);
  const [tid, setTid] = useState<number>(
    preferences.tid != null && tids.includes(preferences.tid) ? preferences.tid : tids.includes(s.me) ? s.me : tids[0],
  );
  const [sort, setSort] = useState(preferences.rosterSort);
  const selectedTid = tids.includes(tid) ? tid : tids.includes(s.me) ? s.me : tids[0];
  if (!tids.length) return <p style={muted}>Summer League rosters are set in July, after the draft.</p>;
  const how = (id: number) =>
    invites.includes(id) && isMine(selectedTid)
      ? 'Your invite'
      : (s.fa || []).includes(id)
        ? 'Invite'
        : P[id]?.ctype === 'twoWay'
          ? 'Two-way'
          : 'Roster';
  const rows = sortSummerRows(
    (ros[selectedTid] || []).filter(id => P[id]).map(id => summerPlayerRow(P[id], vm.ctx.potOf(P[id]), how(id), slLine(gm, s, id))),
    sort,
  );
  return (
    <div className="sl-teams">
      <div className="sl-roster-toolbar">
        <label className="sl-pick">
          Team{' '}
          <select
            className="input"
            aria-label="Summer League team"
            value={selectedTid}
            onChange={e => {
              preferences.tid = +e.target.value;
              setTid(preferences.tid);
            }}
            style={{ width: 'auto' }}
          >
            {tids.map(t => (
              <option key={t} value={t}>
                {T[t].region + ' ' + T[t].name}
              </option>
            ))}
          </select>
        </label>
        <span className="sl-note">{rows.length} players</span>
      </div>
      <SummerPlayerTable
        vm={vm}
        rows={rows}
        sort={sort}
        tid={selectedTid}
        label={T[selectedTid].region + ' ' + T[selectedTid].name + ' Summer League roster'}
        onSort={key => setSort(current => (preferences.rosterSort = nextSummerSort(current, key)))}
      />
      <p className="sl-note">PTS, REB and AST are per game.</p>
    </div>
  );
}

function Leaders({ vm }: { vm: VM }) {
  const { gm, s, T } = vm.ctx;
  const P = gm.db.P;
  const lines = useMemo(
    () =>
      Object.keys(s.sl?.tot || {})
        .map(Number)
        .map(id => ({ p: P[id], L: slLine(gm, s, id)! }))
        .filter(x => x.p && x.L && x.L.gp >= 2),
    [s.sl],
  );
  const cats: [string, (L: SlLine) => number, (L: SlLine) => boolean, (v: number) => string][] = [
    ['Points', L => L.pts / L.gp, () => true, f1],
    ['Rebounds', L => (L.orb + L.drb) / L.gp, () => true, f1],
    ['Assists', L => L.ast / L.gp, () => true, f1],
    ['Steals', L => L.stl / L.gp, () => true, f1],
    ['Blocks', L => L.blk / L.gp, () => true, f1],
    ['Game Score', L => slGmSc(L), () => true, f1],
    ['Field goal %', L => (L.fga ? (100 * L.fgm) / L.fga : 0), L => L.fga >= 15, v => v.toFixed(1)],
    ['3-point %', L => (L.tpa ? (100 * L.tpm) / L.tpa : 0), L => L.tpa >= 8, v => v.toFixed(1)],
  ];
  return (
    <div className="sl-leaders">
      {cats.map(([name, f, ok, fmt]) => (
        <section key={name} className="sl-leader">
          <h4>{name}</h4>
          <table className="table">
            <tbody>
              {lines
                .filter(x => ok(x.L))
                .sort((a, b) => f(b.L) - f(a.L))
                .slice(0, 8)
                .map(({ p, L }) => (
                  <tr key={p.id}>
                    <td style={td()}>
                      <SummerPlayerName vm={vm} p={p} tid={L.tid}>
                        <span style={muted}>{T[L.tid]?.abbr}</span>
                      </SummerPlayerName>
                    </td>
                    <td style={td('right')}>{fmt(f(L))}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </section>
      ))}
      <p className="sl-note">Per game, at least 2 games (15 shots for field goal %, 8 threes for 3-point %).</p>
    </div>
  );
}

function Invites({ vm }: { vm: VM }) {
  const { gm, s } = vm.ctx;
  const P = gm.db.P,
    open = slOpen(gm, s),
    mine = slInvites(gm, s);
  const preferences = summerPreferences(gm.db, gm.Y);
  const [msg, setMsg] = useState(''),
    [pos, setPos] = useState<SummerPosition>(preferences.position);
  const [sort, setSort] = useState(preferences.inviteSort);
  const pool = useMemo(() => (s.fa || []).filter((id: number) => slEligible(gm, s, P[id])), [s.fa, s.gv, gm.Y]);
  const toggle = (id: number, on: boolean) => setMsg(slInvite(gm, s, id, on));
  const rows = sortSummerRows(
    pool
      .filter((id: number) => pos === 'all' || P[id].grp === pos)
      .map((id: number) =>
        summerPlayerRow(P[id], vm.ctx.potOf(P[id]), mine.includes(id) ? 'Invited' : 'Available', null, mine.includes(id)),
      ),
    sort,
  );
  const shown = rows.slice(0, 60);
  if (!open)
    return (
      <p style={muted}>
        {s.sl?.y === gm.Y
          ? 'Invites closed on July ' + SL_DAYS[0] + ' when the Summer League started.'
          : 'Invites open after the draft and close on July ' + SL_DAYS[0] + '.'}
      </p>
    );
  return (
    <div className="sl-invites">
      <p>
        Your invites: <b>{mine.length}</b> of {SL_INV}. Your young players (rookies, second-year players, two-ways and anyone 22 or under)
        play automatically, except starters after their rookie year; the rest of your roster is filled for you, by position.
      </p>
      {msg && <p className="sl-msg">{msg}</p>}
      <div className="sl-pick">
        <Seg
          value={pos}
          options={[
            ['all', 'All'],
            ['G', 'Guards'],
            ['W', 'Wings'],
            ['B', 'Bigs'],
          ]}
          onChange={value => {
            preferences.position = value;
            setPos(value);
          }}
          browse
        />
      </div>
      <SummerPlayerTable
        vm={vm}
        rows={shown}
        sort={sort}
        label="Summer League free agent invites"
        invite={toggle}
        onSort={key => setSort(current => (preferences.inviteSort = nextSummerSort(current, key)))}
      />
      {rows.length > shown.length && (
        <p className="sl-note">
          Showing the first 60 of {rows.length} matching players in the selected order. Filter by position to narrow the list.
        </p>
      )}
    </div>
  );
}

// On the Free agency screen: where Summer League went.
export function SummerLeagueLink({ vm }: { vm: VM }) {
  const { gm, s } = vm.ctx;
  const cur = s.sl?.y === gm.Y ? s.sl : null;
  if (!cur && !slOpen(gm, s)) return null;
  return (
    <div className="sl-link">
      <b>Summer League</b>{' '}
      {cur
        ? cur.done
          ? 'is over: scores, box scores and leaders are on its tab until training camp.'
          : 'is on in Las Vegas: scores and box scores are on its tab.'
        : 'starts July ' +
          SL_DAYS[0] +
          ': invite up to ' +
          SL_INV +
          ' free agents on its tab (' +
          slInvites(gm, s).length +
          ' so far).'}{' '}
      <Link onClick={() => gm.setState({ screen: 'summer' })}>Open Summer League</Link>
    </div>
  );
}
