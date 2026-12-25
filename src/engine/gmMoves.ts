// GM moves in the Mailbox (2026-12-25). You take a team over: its GM and the team part ways, and the mail says who you are
// (where you're from, experience, playing career, success, accomplishments, reputation, contract). Another team lets its GM go
// (after a season in frontOffice.ts seasonReview, a new owner in teamSales, or realEvents.ts): you can apply from the mail until
// opening night, when newGms names somebody. Until then the front office runs the team (realStaff.ts GM_OPEN), and a GM who left
// doesn't come back. In leagues with real people the mail says only that they left, and after what record.
import type { Game } from './Game';
import type { Notice } from './preFA';
import { reputation } from './frontOffice';
import { FRONT_OFFICE, gmAge, PLAYING, repWord, resumeOf, resumeYears } from './gmCareer';
import { GM_OPEN, gmLabel, ownerTag, realGm } from './realStaff';

export interface Vacancy {
  tid: number;
  reason: string; // for the league log and the Career page
  gm?: string; // who left (missing: nobody had the job), his title ("general manager") and how a headline calls him ("GM Sean Marks")
  title?: string;
  label?: string;
  after?: string; // "after a 17–65 season"
}
type Mail = Omit<Notice, 'id'>;
const club = (t: any): string => t.region + ' ' + t.name;
const list = (a: string[]) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);
const count = (n: number, one: string) => n + ' ' + one + (n === 1 ? '' : 's');
const season = (y: number) => y - 1 + '–' + String(y).slice(2);
const cap = (x: string) => (x ? x[0].toUpperCase() + x.slice(1) : x);
const titleOf = (t: any): string => realGm(t)?.title || 'general manager';
export const isOpen = (t: any): boolean => t?.gm === GM_OPEN.name;
const open = (t: any) => ({ ...t, gm: GM_OPEN.name, gmR: { ...GM_OPEN } });

// ── You take over ───────────────────────────────────────────────────────────────────
// Who you are, one line each. `s` is the league with you in it (s.gm, s.career).
export function aboutYou(g: Game, s: any): string[] {
  const me = s.gm;
  if (!me) return [];
  const R = resumeOf(me),
    yrs = resumeYears(me),
    c = s.career || {},
    ss: any[] = c.seasons || [],
    here = new Set(ss.map(x => x.season)).size,
    rep = reputation(s),
    won = ss.filter(x => x.fin === 'Won the title').map(x => String(x.season)),
    w = ss.reduce((a, x) => a + x.w, 0),
    l = ss.reduce((a, x) => a + x.l, 0),
    trips = ss.filter(x => !/Missed|play-in/.test(x.fin)).length,
    fo = here ? Math.max(3, won.length ? 4 : R.fo) : R.fo, // you've been a GM here, whatever you were before
    years = yrs.fo + here,
    k = c.contract;
  const done = [
    won.length && 'won the title in ' + list(won),
    R.fo === 4 && 'built a championship team as a general manager' + (here ? ' before this league' : ''),
    c.coy && 'Coach of the Year' + (c.coy > 1 ? ' ' + c.coy + ' times' : ''),
    R.play === 3 && 'NBA All-Star as a player',
    R.play === 4 && 'Hall of Famer as a player',
  ].filter(Boolean) as string[];
  return [
    'From: ' + (g.db.C?.[me.nat]?.n || 'unknown') + ', ' + gmAge(me, g.Y) + ' years old',
    'Experience: ' + (fo ? FRONT_OFFICE[fo].label + ', ' + count(years, 'year') + ' in front offices' : 'none in a front office yet'),
    'Playing career: ' + (R.play ? PLAYING[R.play].label + ', ' + count(yrs.play, 'season') : 'never played'),
    ss.length
      ? 'Success: ' +
        w +
        '–' +
        l +
        ' in ' +
        count(here, 'season') +
        ' in this league, ' +
        (trips ? count(trips, 'playoff trip') : 'no playoffs yet')
      : R.fo === 3
        ? 'Success: has run a team before, with mixed results'
        : R.fo < 3
          ? 'Success: first job running a team'
          : '',
    done.length ? 'Accomplishments: ' + cap(done.join(', ')) : '',
    'Reputation: ' + rep + ' out of 100 (' + repWord(s) + ')',
    k && s.managed?.includes(k.tid)
      ? 'Contract: ' +
        count(k.years, 'year') +
        ' at $' +
        k.salary.toFixed(2) +
        'M a season, through ' +
        season(k.thru ?? k.from + k.years - 1)
      : '',
  ].filter(Boolean);
}
// The teams in `tids` are yours now: their GMs are gone, and the Mailbox tells how and by whom they're replaced.
export function takeOverMail(g: Game, s: any, tids: number[], from?: Vacancy | null): { teams: any[]; notice: Mail; log: any[] } {
  const you = s.gm?.name || 'A new GM',
    T = s.teams,
    had = tids.filter(t => !isOpen(T[t]) && T[t].gm),
    t0 = T[tids[0]],
    duties = you + ' has taken over duties as general manager and head coach';
  const out =
      tids.length > 1
        ? had.length
          ? 'These general managers have mutually parted ways with their teams: ' +
            list(had.map(t => T[t].gm + ' (' + T[t].region + ')')) +
            '.'
          : ''
        : had.length
          ? cap(titleOf(t0)) + ' ' + t0.gm + ' has mutually parted ways with the ' + club(t0) + '.'
          : from?.gm
            ? 'The ' +
              club(t0) +
              ' let ' +
              (from.title || 'general manager') +
              ' ' +
              from.gm +
              ' go' +
              (from.after ? ' ' + from.after : '') +
              '.'
            : 'The ' + club(t0) + ' had no general manager.',
    how =
      out +
      (out ? ' ' : '') +
      duties +
      (tids.length > 1 ? ' of ' + (tids.length === 2 ? 'both' : 'all ' + tids.length + ' teams') : '') +
      '.';
  return {
    teams: T.map((t: any) => (tids.includes(t.tid) ? open(t) : t)),
    notice: {
      tone: 'good',
      title: you + ' takes over ' + (tids.length > 1 ? tids.length + ' teams' : 'the ' + club(t0)),
      lines: [how, ...aboutYou(g, s)],
      move: true,
    },
    log: had.map(t => ({
      day: s.day,
      type: 'Career',
      teams: T[t].abbr,
      text: T[t].gm + ' and the ' + club(T[t]) + ' mutually parted ways. ' + you + ' took over as GM & head coach',
    })),
  };
}

// ── Another team lets its GM go ─────────────────────────────────────────────────────
// He's out: the front office runs the team until it hires somebody.
export const letGo = open;
export const vacancyOf = (t: any, reason: string, after?: string): Vacancy => ({
  tid: t.tid,
  reason,
  ...(isOpen(t) ? {} : { gm: t.gm, title: titleOf(t), label: gmLabel(t).replace(/^[A-Z](?=[a-z])/, x => x.toLowerCase()) }),
  ...(after ? { after } : {}),
});
// The open jobs with one more (s.jobs; the Career page's list, open until opening night).
export function withOpening(g: Game, jobs: any, v: Vacancy) {
  const j = jobs && jobs.season === g.Y ? jobs : { season: g.Y, vacancies: [], offers: [], applied: {} };
  return { ...j, vacancies: [...j.vacancies.filter((x: Vacancy) => x.tid !== v.tid), v] };
}
const aboutTeam = (g: Game, s: any, tid: number): { lines: string[]; pids: number[] } => {
  const P = g.db.P,
    t = s.teams[tid],
    best = ((s.rosters[tid] || []) as number[])
      .slice()
      .sort((a, b) => P[b].ovr - P[a].ovr)
      .slice(0, 3);
  return {
    lines: [
      'Owner: ' + t.owner + ' (' + ownerTag(t) + ')',
      best.length ? 'Best players: ' + list(best.map(id => P[id].name + ' (' + P[id].ovr + ')')) : '',
    ].filter(Boolean),
    pids: best,
  };
};
// (What you can do about it, and what came of it, is the Mailbox's last line: jobState.)
export function openingMail(g: Game, s: any, v: Vacancy): Mail {
  const t = s.teams[v.tid],
    about = aboutTeam(g, s, v.tid);
  return {
    tone: 'info',
    title: 'The ' + club(t) + (v.gm ? ' fire ' + (v.label || 'GM ' + v.gm) : ' look for a new GM'),
    lines: [
      v.gm
        ? v.gm + ' is out' + (v.after ? ' ' + v.after : '') + '.'
        : 'Nobody has the job now. They went ' + t.w + '–' + t.l + ' this season.',
      ...about.lines,
    ],
    pids: about.pids,
    jobTid: v.tid,
  };
}
// An offer from a team that has a GM and would rather have you.
export function poachMail(g: Game, s: any, tid: number): Mail {
  const t = s.teams[tid],
    about = aboutTeam(g, s, tid);
  return {
    tone: 'good',
    title: 'The ' + club(t) + ' want you as their GM',
    lines: ['After a ' + t.w + '–' + t.l + ' season they would replace ' + titleOf(t) + ' ' + t.gm + ' to bring you in.', ...about.lines],
    pids: about.pids,
    jobTid: tid,
  };
}
// Where a job stands, for the mail about it.
export type JobState = 'yours' | 'closed' | 'offer' | 'declined' | 'open';
export function jobState(g: Game, s: any, m: { jobTid?: number; season?: number }): JobState {
  const tid = m.jobTid!,
    j = s.jobs;
  if (g.isUser(s, tid)) return 'yours';
  if (!j || s.spectator || j.season !== m.season) return 'closed';
  if (j.offers.some((o: any) => o.tid === tid)) return 'offer';
  if (j.applied?.[tid] === 'declined') return 'declined';
  return j.applied?.[tid] || !j.vacancies.some((v: Vacancy) => v.tid === tid) ? 'closed' : 'open';
}
