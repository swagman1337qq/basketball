// A real player's honors from before the league (engine/honors.ts), as rows of the Accolades tab: which list they belong in, the
// honor's name, the teams he played for that season and his numbers in it.
import { awardName, teamsIn, VOTED, type Honor } from '../engine/honors';

export interface HonorRow {
  season: number;
  label: string;
  key: string;
  tid?: number | number[];
  line?: string;
  place?: number; // a finish in the voting
}
export type HonorList = 'titles' | 'won' | 'votes' | 'allStar' | 'series' | 'teams' | 'leads' | 'more';

const SERIES: Record<string, string> = {
  FMVP: 'Finals MVP',
  ECF: 'East Finals MVP',
  WCF: 'West Finals MVP',
  ASMVP: 'All-Star Game MVP',
};
const TEAMS: Record<string, string> = { ALL: 'All-League', DEF: 'All-Defensive', ALR: 'All-Rookie' };
const LEADS: Record<string, [string, (t: any) => number]> = {
  LPTS: ['scoring', t => t.pts],
  LTRB: ['rebounding', t => t.orb + t.drb],
  LAST: ['assists', t => t.ast],
  LSTL: ['steals', t => t.stl],
  LBLK: ['blocks', t => t.blk],
};
const MORE: Record<string, string> = {
  CUP: 'NBA Cup champion',
  CUPMVP: 'NBA Cup MVP',
  CUPT: 'NBA Cup All-Tournament Team',
  DUNK: 'Slam Dunk Contest winner',
  THREE: 'Three-Point Contest winner',
  HUSTLE: 'Hustle Award',
  MATE: 'Teammate of the Year',
  SPORT: 'Sportsmanship Award',
  T75: 'NBA 75th Anniversary Team',
};

const ORD = (n: number) => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
// "2nd, 55.0% share, 16 first-place votes": a finish in the voting.
export const finish = (place: number, share?: number, first?: number) =>
  ORD(place) +
  (share != null ? ', ' + (share * 100).toFixed(1) + '% share' : '') +
  (first ? ', ' + first + ' first-place vote' + (first === 1 ? '' : 's') : '');

// His averages that season (a defender's: steals, blocks, defensive rebounds); `po`: in its playoffs, and in how many games.
export function avgLine(gm: any, p: any, y: number, o: { def?: boolean; per?: boolean; po?: boolean } = {}): string {
  const t = gm.seasonTotals(p, y, !!o.po);
  if (!t?.gp) return '';
  const f = (v: number) => ((v || 0) / t.gp).toFixed(1);
  if (o.def) return f(t.stl) + ' stl · ' + f(t.blk) + ' blk · ' + f(t.drb) + ' dreb';
  const line = f(t.pts) + ' pts · ' + f((t.orb || 0) + (t.drb || 0)) + ' reb · ' + f(t.ast) + ' ast';
  if (o.po) return 'Playoffs: ' + line + ' in ' + t.gp + (t.gp === 1 ? ' game' : ' games');
  return line + (o.per ? ' · PER ' + gm.perOf(t, y).toFixed(1) : '');
}

export function realHonors(gm: any, p: any): Record<HonorList, HonorRow[]> {
  const out: Record<HonorList, HonorRow[]> = { titles: [], won: [], votes: [], allStar: [], series: [], teams: [], leads: [], more: [] };
  ((p?.honors || []) as Honor[]).forEach(h => {
    const y = h.y,
      row = (label: string, line = '', po = false): HonorRow => {
        const inPo = po ? teamsIn(p, y, true) : [];
        return { season: y, key: h.k, label, line, tid: h.t ?? (inPo.length ? inPo : teamsIn(p, y)) };
      };
    if (h.k === 'CH') out.titles.push(row('NBA Champion', avgLine(gm, p, y, { po: true }) || 'didn’t play in the playoffs', true));
    else if (h.k in VOTED) {
      const was = h.k === 'MIP' && gm.seasonTotals(p, y - 1),
        now = gm.seasonTotals(p, y),
        up = was?.gp && now?.gp ? now.pts / now.gp - was.pts / was.gp : null,
        line =
          avgLine(gm, p, y, { def: h.k === 'DPOY', per: true }) +
          (up != null ? ' · ' + (up >= 0 ? '+' : '') + up.toFixed(1) + ' pts vs last year' : '');
      if (h.n === 1) out.won.push(row(VOTED[h.k], line));
      else out.votes.push({ ...row(VOTED[h.k], finish(h.n!, h.sh, h.f) + ' · ' + line), place: h.n });
    } else if (h.k === 'AS') out.allStar.push(row('All-Star', avgLine(gm, p, y)));
    else if (SERIES[h.k]) out.series.push(row(SERIES[h.k], h.k === 'ASMVP' ? '' : avgLine(gm, p, y, { po: true }), h.k !== 'ASMVP'));
    else if (LEADS[h.k]) {
      const t = gm.seasonTotals(p, y),
        [name, f] = LEADS[h.k];
      out.leads.push(row('Led the league in ' + name, t?.gp ? (f(t) / t.gp).toFixed(1) + ' per game' : ''));
    } else if (MORE[h.k]) out.more.push(row(MORE[h.k]));
    else {
      const sn = h.k.slice(0, 3),
        nth = ['First', 'Second', 'Third'][+h.k[3] - 1];
      if (TEAMS[sn] && nth) out.teams.push(row(nth + ' Team ' + awardName(gm.db, TEAMS[sn]), avgLine(gm, p, y, { def: sn === 'DEF' })));
    }
  });
  return out;
}
