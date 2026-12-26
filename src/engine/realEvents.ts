// What the league really did around the 2026-27 season, in leagues with real players (2026-12-24): the punishments of the
// Clippers and the Bucks, the trades (realTrades.ts), and the two expansion teams, on their real dates (sources:
// docs/REAL_EVENTS.md). `openRealEvents` applies what came before opening night when the league is made; `realEventsTick` looks
// once per simulated day for the rest.
// s.realDone: the events that have happened. s.lostFirsts: { team: [years] }, first-round picks taken away for good, by the
// team whose pick it was (pickRules.ts lostPick); s.lostBy: { 'year-team': who had it }, when that's another team.
// p.barred: { tid, ruled }, a player his team may not trade, nor sign again once the league has ruled (cba.ts barredFrom).
// cap[tid].fines: league fines (frontOffice.ts financesOf). s.movedPicks: { pick id: owner }, traded picks of drafts that haven't
// joined the league yet (realPicks.ts newPicks).
// A league from before this update gets what's still ahead of it, and what it has already passed this season.
import type { Game } from './Game';
import { money } from './frontOffice';
import { addNotice, type Notice } from './preFA';
import { newPicks } from './realPicks';
import { runRealTrade } from './realTrades';
import { addTx } from './txlog';
import { letGo, vacancyOf, withOpening } from './gmMoves';
import { ownerFields, realGm, type RealOwner } from './realStaff';
import { SEAT_TID } from '../data/realTeams';
import { REAL_TRADES } from '../data/realTrades';
import { FRANCHISES, marketOf } from '../data/franchises';
import { defaultTeamSpecs, teamStyle } from '../data/world';

interface Ctx {
  s: any; // the state, read only (`teams` are the day's own copies)
  box: any; // rosters, cap and assets as the day leaves them
  lost: Record<number, number[]>; // s.lostFirsts to be
  lostBy: Record<string, number>; // and s.lostBy
  jobs: any; // s.jobs to be: open GM jobs (gmMoves.ts)
  moved: Record<string, number>; // and s.movedPicks
  day: number; // the day that was just played
  lgLog: any[]; // the transactions, newest first
  log: (tid: number | null, text: string, pids?: number[]) => void; // the league's transactions (null: the league itself)
}
interface RealEvent {
  id: string;
  at: [number, number, number]; // its date: year, month, day
  city?: string; // a new team's city: no news if the league already has a team there
  run: (g: Game, x: Ctx) => Omit<Notice, 'id'> | null; // the mail it brings, if any
}
const SEASON = 2027; // 2026-27: every event below falls in it
export const JOIN_SEASON = 2030; // 2029-30: the new teams' first season
const full = (s: any, tid: number) => s.teams[tid].region + ' ' + s.teams[tid].name,
  list = (a: (string | number)[]) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);

// Take away `n` first-round picks of a team, one a draft from `from` on: its own, or when that one is traded away or shared
// with other teams, one it had traded for (as the league took Indiana's 2029 first from the Clippers). With neither, the
// team gives up a later one instead: a pick it has sold stays with its new owner.
function forfeit(x: Ctx, tid: number, from: number, n: number): { yrs: number[]; note: string } {
  const yrs: number[] = [],
    theirs: string[] = [];
  for (let yr = from; yrs.length < n && yr < from + 20; yr++) {
    const have = x.box.assets.filter((k: any) => k.yr === yr && k.rd === 1),
      firsts = have.length ? have : newPicks(x.s, !!x.s.realPicks, yr, x.s.teams).filter(k => k.rd === 1), // a draft that hasn't joined the league yet
      mine = firsts.filter((k: any) => k.owner === tid && !k.pool),
      a = mine.find((k: any) => k.orig === tid) || mine.find((k: any) => k.prot == null);
    if (!a) continue;
    yrs.push(yr);
    x.lost[a.orig] = [...(x.lost[a.orig] || []), yr];
    if (a.orig !== tid) {
      x.lostBy[yr + '-' + a.orig] = tid;
      theirs.push('The ' + yr + ' one was ' + x.s.teams[a.orig].region + '’s.');
    }
    x.box.assets = x.box.assets.filter((k: any) => k.id !== a.id);
  }
  return { yrs, note: theirs.length ? ' ' + theirs.join(' ') : '' };
}
function fine(g: Game, x: Ctx, tid: number, amt: number) {
  const c = x.box.cap[tid] || {};
  x.box.cap[tid] = { ...c, fines: [...(c.fines || []), { amt, season: g.Y }] };
}
// Gary Trent Jr., whose contract the league looked into until December 19: his team can't trade or extend him meanwhile.
const trent = (g: Game): any => (Object.values(g.db.P) as any[]).find(p => p.rl && p.name === 'Gary Trent Jr.');
function watchTrent(g: Game, s: any, rosters: any) {
  const p = trent(g),
    mil = SEAT_TID.MIL;
  if (p && !p.barred && rosters[mil]?.includes(p.id)) p.barred = { tid: mil, ruled: false };
}

const EVENTS: RealEvent[] = [
  {
    id: 'lac',
    at: [2026, 9, 2],
    run(g, x) {
      const t = SEAT_TID.LAC,
        me = g.isUser(x.s, t),
        nm = full(x.s, t),
        { yrs, note } = forfeit(x, t, 2029, 5);
      fine(g, x, t, 30);
      x.log(
        t,
        'The league punished the ' + nm + ' for getting around the salary cap: no first-round picks in ' + list(yrs) + ', $30M fine',
      );
      return {
        tone: me ? 'bad' : 'info',
        title: me ? 'The league has punished your team' : 'The league has punished the ' + nm,
        lines: [
          'On September 2 the NBA ruled that the ' +
            nm +
            ' broke the salary cap rules: they helped Kawhi Leonard get paid by companies the team did business with. He has since left.',
          (me ? 'You lose' : 'They lose') + ' five first-round picks (' + list(yrs) + ') and pay a $30M fine.' + note,
          'Owner Steve Ballmer is suspended for a year, business president Gillian Zucker for a year, and basketball president Lawrence Frank for six months. The league will watch the team’s books for five years.',
          ...(me
            ? ['This happened before you were the GM. Your job is safe, and the owner won’t hold the picks or the fine against you.']
            : []),
        ],
        league: true,
        stop: true,
      };
    },
  },
  {
    id: 'mil',
    at: [2026, 12, 19],
    run(g, x) {
      const t = SEAT_TID.MIL,
        me = g.isUser(x.s, t),
        nm = full(x.s, t),
        p = trent(g),
        { yrs, note } = forfeit(x, t, 2031, 2),
        his: string[] = [];
      fine(g, x, t, 15);
      if (p?.barred?.tid === t) {
        p.barred = { tid: t, ruled: true };
        // The contract they gave him ends with this season; its other seasons still count on their cap sheet.
        const at = g.tidOf(x.box.rosters, p.id),
          left: [number, number][] = [];
        if (at >= 0 && (p.signed?.tid ?? t) === t) for (let y = g.Y + 1; y <= p.exp; y++) left.push([y, g.salAt(p, y)]);
        if (left.length) {
          const c = x.box.cap[t] || {};
          x.box.cap[t] = {
            ...c,
            dead: [...(c.dead || []), { pid: p.id, name: p.name, amts: Object.fromEntries(left), mode: 'league', season: g.Y }],
          };
          p.exp = g.Y;
          delete p.opt;
          delete p.ext;
          delete p.pay;
          addTx(g, x.s, p, { k: 'league', tid: at, text: 'The league cut his contract to one season' });
          his.push(
            'His contract now ends after this season. He isn’t paid for the other three, but they still count on ' +
              (me ? 'your' : 'their') +
              ' cap sheet: ' +
              list(left.map(([y, a]) => money(a) + ' in ' + (y - 1) + '–' + String(y).slice(2))) +
              '.',
          );
        }
        his.push(
          me
            ? 'You can’t trade him, or sign him again when he’s a free agent.'
            : 'They can’t trade him, or sign him again. Any other team can sign him next summer.',
        );
      }
      x.log(
        t,
        'The league punished the ' + nm + ' over Gary Trent Jr.’s contract: no first-round picks in ' + list(yrs) + ', $15M fine',
        p ? [p.id] : [],
      );
      return {
        tone: me ? 'bad' : 'info',
        title: me ? 'The league has punished your team over Gary Trent Jr.' : 'The league has punished the ' + nm,
        lines: [
          'The NBA ruled that the ' +
            nm +
            ' broke the salary cap rules. In 2025 Gary Trent Jr. signed for less than he was worth, and the team promised him a bigger contract a year later. He got it in July: four years, $64M.',
          (me ? 'You lose your' : 'They lose their') + ' first-round picks in ' + list(yrs) + ' and pay a $15M fine.' + note,
          ...his,
          'Jon Horst, the GM who made that deal, is suspended through August 31, 2027.' +
            (me ? ' You weren’t here then: your job is safe, and the owner won’t hold the picks or the fine against you.' : ''),
        ],
        pids: p ? [p.id] : [],
        league: true,
        stop: true,
      };
    },
  },
  {
    // The Bucks named nobody in his place: the rest of the front office decides together. In the game that lasts until opening
    // night, when the team hires a new GM (frontOffice.ts newGms).
    id: 'horst',
    at: [2026, 12, 22],
    run(g, x) {
      const t = SEAT_TID.MIL,
        T = x.s.teams[t],
        nm = full(x.s, t);
      if (g.isUser(x.s, t) || realGm(T)?.name !== 'Jon Horst') return null;
      x.jobs = withOpening(g, x.jobs, vacancyOf(T, 'The ' + nm + ' fired GM Jon Horst'));
      Object.assign(T, letGo(T));
      x.log(t, 'The ' + nm + ' fired general manager Jon Horst');
      return {
        tone: 'info',
        title: 'The ' + nm + ' fire GM Jon Horst',
        lines: [
          'He is out three days after the league punished the team over Gary Trent Jr.’s contract.',
          'Nobody takes his place for now: the front office makes its decisions together.',
        ],
        league: true,
        jobTid: t,
      };
    },
  },
  {
    id: 'lv',
    at: [2026, 12, 22],
    city: 'Las Vegas',
    run(g, x) {
      const n = newTeams()[0];
      x.log(null, 'The league approved a new team in ' + n.region + ', to start in 2029–30');
      return {
        tone: 'info',
        title: 'The league approves a team in Las Vegas',
        lines: [
          'The owners voted for it unanimously. A group led by Nancy and Bill Laurie pays $10.5B to join.',
          'The ' + n.region + ' ' + n.name + ' start playing in 2029–30. An expansion draft the summer before fills their roster.',
        ],
        league: true,
      };
    },
  },
  {
    // The league hadn't set this vote's date by December 24, 2026; it was expected in January or February 2027.
    id: 'sea',
    at: [2027, 2, 2],
    city: 'Seattle',
    run(g, x) {
      const n = newTeams()[1];
      x.log(null, 'The league approved a new team in ' + n.region + ', to start in 2029–30');
      return {
        tone: 'info',
        title: 'The league approves a team in Seattle',
        lines: [
          'The NBA goes back to Seattle, which lost the SuperSonics in 2008. A group led by Samantha Holloway pays about $8B to join.',
          'The ' +
            n.region +
            ' ' +
            n.name +
            ' start playing in 2029–30, together with Las Vegas. The league will have 32 teams, and a team from the West moves to the East.',
        ],
        league: true,
      };
    },
  },
  ...REAL_TRADES.map((t): RealEvent => ({ id: t.id, at: t.at, run: (g, x) => runRealTrade(g, t, x) })),
];
const dateOf = (e: RealEvent) => new Date(e.at[0], e.at[1] - 1, e.at[2]).getTime();

// ── The two new teams ──
const NEW_OWNERS: Record<string, RealOwner> = {
  LV: {
    name: 'Nancy Walton Laurie',
    goal: 'build',
    year: 2026,
    price: 10500,
    how: 'was awarded the team',
    worth: 20.8,
    from: 'Walmart',
    bio: 'An heir to the Walmart fortune. She and Bill Laurie lead the group that brought the league to Las Vegas.',
  },
  SEA: {
    name: 'Samantha Holloway',
    goal: 'build',
    year: 2027,
    price: 8000,
    how: 'was awarded the team',
    from: 'Hockey (Seattle Kraken)',
    bio: 'She co-owns hockey’s Seattle Kraken and leads the group that brought the league back to Seattle.',
  },
};
const newTeams = (): any[] => {
  const all = defaultTeamSpecs();
  return ['LV', 'SEA'].map(k => ({ ...all.find(t => t.abbr === k)!, ...teamStyle(k), ...ownerFields(NEW_OWNERS[k]) }));
};
const inLeague = (teams: any[], n: { region: string; abbr: string }) => teams.some(t => t.region === n.region || t.abbr === n.abbr);
// Las Vegas and Seattle when the league gets ready for 2029-30 (Game.startPreseason): whichever isn't in it already. The schedule
// needs an even number of teams, so if only one of them is missing, the biggest city without a team joins with it.
export function realExpansion(g: Game, Y: number, teams: any[]): any[] {
  if (!(g.db as any).real || Y !== JOIN_SEASON) return [];
  const out = newTeams().filter(n => !inLeague(teams, n));
  if (out.length % 2) {
    const f = FRANCHISES.filter(f => !inLeague([...teams, ...out], f)).sort((a, b) => marketOf(b) - marketOf(a))[0];
    if (f)
      out.push({
        region: f.region,
        name: f.name,
        abbr: f.abbr,
        conf: f.conf,
        div: f.div,
        mkt: marketOf(f),
        colors: f.colors,
        icon: f.icon,
      });
  }
  return out;
}
// The Mailbox's word on the day they join: who they are, whom they took in the expansion draft, who changed conference.
export function expansionNotice(
  g: Game,
  s: any,
  teams: any[],
  joined: number[],
  taken: { id: number; from: number; to: number }[],
  moved: number[],
) {
  const P = g.db.P,
    s1 = (n: string) => n + (n.endsWith('s') ? '’' : '’s'),
    nm = (t: number) => teams[t].region + ' ' + teams[t].name,
    best = joined.map(t =>
      taken
        .filter(x => x.to === t)
        .sort((a, b) => P[b.id].ovr - P[a.id].ovr)
        .slice(0, 3),
    ),
    lost = taken.filter(x => g.isUser(s, x.from));
  return {
    tone: 'info' as const,
    title: list(joined.map(t => teams[t].region)) + (joined.length > 1 ? ' join' : ' joins') + ' the league',
    lines: [
      'The ' +
        list(joined.map(nm)).replace(' and ', ' and the ') +
        ' play their first season. The league now has ' +
        teams.length +
        ' teams.',
      ...joined.map((t, i) =>
        best[i].length
          ? 'The ' +
            s1(teams[t].name) +
            ' best picks in the expansion draft: ' +
            list(best[i].map(x => P[x.id].name + ' (' + teams[x.from].region + ')')) +
            '.'
          : '',
      ),
      'Every other team lost one player from outside its best eight' + (lost.length ? '.' : ', except yours: nobody was taken from you.'),
      ...moved.map(t => 'The ' + nm(t) + ' move to the ' + teams[t].conf + 'ern Conference to keep the two even.'),
    ].filter(Boolean),
    pids: best.flat().map(x => x.id),
    league: true,
  };
}

function happen(g: Game, s: any, box: any, lgLog: any[], day: number, due: RealEvent[], notices: any[]) {
  const x: Ctx = {
    s,
    box,
    lost: { ...(s.lostFirsts || {}) },
    lostBy: { ...(s.lostBy || {}) },
    jobs: s.jobs,
    moved: { ...(s.movedPicks || {}) },
    day,
    lgLog,
    log: (tid, text, pids) =>
      lgLog.unshift({ day, type: 'Team', teams: tid == null ? 'League' : s.teams[tid].abbr, ...(pids?.length ? { pids } : {}), text }),
  };
  for (const e of due) {
    const mail = e.city && s.teams.some((t: any) => t.region === e.city) ? null : e.run(g, x);
    if (mail) notices = addNotice({ ...s, notices }, mail);
  }
  return {
    lostFirsts: x.lost,
    lostBy: x.lostBy,
    ...(x.jobs !== s.jobs ? { jobs: x.jobs } : {}),
    ...(Object.keys(x.moved).length ? { movedPicks: x.moved } : {}),
    realDone: [...(s.realDone || []), ...due.map(e => e.id)],
    notices,
  };
}
// A new league with real players: what the league did over the summer, in the Mailbox on opening night.
export function openRealEvents(g: Game) {
  const s = g.state,
    box = { rosters: s.rosters, cap: { ...(s.cap || {}) }, assets: s.assets },
    lgLog = (s.lgLog || []).slice(),
    r = happen(g, s, box, lgLog, 0, [EVENTS[0]], s.notices || []);
  watchTrent(g, s, s.rosters);
  g.state = { ...s, ...r, cap: box.cap, assets: box.assets, lgLog };
}
// After a simulated day (Game.simDaySteps): what the new date brings. Null almost always.
export function realEventsTick(g: Game, s: any, day: number, box: any, lgLog: any[], notices: any[]) {
  const done: string[] = s.realDone || [];
  if (!(g.db as any).real || g.Y !== SEASON || done.length === EVENTS.length) return null;
  if (!done.includes('mil')) watchTrent(g, s, box.rosters);
  const now = g.dateOf(day + 1).getTime(),
    due = EVENTS.filter(e => !done.includes(e.id) && dateOf(e) <= now).sort((a, b) => dateOf(a) - dateOf(b));
  return due.length ? happen(g, s, box, lgLog, day, due, notices) : null;
}
