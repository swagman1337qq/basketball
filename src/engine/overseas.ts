// Overseas. A free agent with no NBA future, or an undrafted player, can leave to play overseas. The game says that he's overseas and
// nothing more (until 2026-12-26 there was a market with clubs, leagues, stats, prices and buyouts), and nobody can sign him there.
// The league keeps track of the most promising ones (s.overseas, at most OVERSEAS_MAX): they age and develop like everyone else, and
// the best of them come back as free agents in a later summer. The rest are overseas for good.
import type { Game } from './Game';
import { addTx } from './txlog';

export const OVERSEAS_MAX = 45;
const FOR_GOOD = 'Overseas'; // p.retired.why of a player nobody follows any more
const WENT = 'Went overseas';
export const MAY_RETURN = 'The good ones come back as free agents in a later summer.';

// Whether he's playing overseas: in the pool (p.abroad: the last season before he left) or for good.
export const isOverseas = (p: any): boolean => !!p && (!!p.abroad || p.retired?.why === FOR_GOOD);

export function goOverseas(g: Game, s: any, p: any) {
  p.abroad = g.Y;
  addTx(g, s, p, { k: 'abroad', text: WENT });
}
// logged: his move is already on his record (he was in the pool).
export function overseasForGood(g: Game, s: any, p: any, logged = false) {
  delete p.abroad;
  p.retired = { season: g.Y, age: p.age, tid: -1, why: FOR_GOOD };
  if (!logged) addTx(g, s, p, { k: 'abroad', text: WENT });
}

// Free agency opens: players good enough for the NBA come back to its market after a season away at least (about a third of those 49
// or better and 32 or younger, half of those 53+; at most four a summer). A draftee who refused to sign with the team that took him
// (Game.heistLoyal) always does. Returns who's back; the caller moves them to free agency.
export function backFromOverseas(g: Game, s: any, ids: number[]): number[] {
  const P = g.db.P,
    away = ids.filter(id => P[id]?.abroad && !P[id].retired && P[id].abroad < g.Y),
    back = away.filter(id => P[id].boycott),
    room = back.length + 4;
  away
    .filter(id => !P[id].boycott && P[id].age <= 32 && P[id].ovr >= 49)
    .sort((a, b) => P[b].ovr - P[a].ovr)
    .forEach(id => {
      if (back.length < room && Math.random() < (P[id].ovr >= 53 ? 0.5 : 0.3)) back.push(id);
    });
  back.forEach(id => {
    delete P[id].abroad;
    delete P[id].boycott;
    addTx(g, s, P[id], { k: 'abroad', text: 'Back from overseas: a free agent' });
  });
  return back;
}

// Saves from before 2026-12-26 (db.osV below 2): the clubs, stats, prices and buyouts go, and what's on record says "overseas".
export function plainOverseas(g: Game) {
  const s = g.state,
    P = g.db.P,
    pool = new Set<number>(s.overseas || []);
  const plain = (t: string) =>
    t
      .replace(/^Signed with .+ \(.+\)$|^(Left the league \(signed abroad\)|Stayed abroad) at \d+$/, WENT)
      .replace(/^Left .+ for NBA free agency$/, 'Back from overseas: a free agent')
      .replace(/^Released to play overseas for .+$/, 'Released to play overseas')
      .replace(/^(.+) left .+ to become an NBA free agent$/, '$1 is back from overseas: a free agent')
      .replace(/^Released (.+) to play for .+ \(.+\)$/, 'Released $1 to play overseas')
      .replace(/^Agreed a (\S+) buyout with .+ for (.+)$/, 'Agreed a $1 buyout for $2');
  (Object.values(P) as any[]).forEach(p => {
    if (!p) return;
    if (pool.has(p.id) && p.r && !p.retired) {
      // Before 2026-10-28: NBA service counts NBA seasons only, and about 60% of those who never played here went undrafted.
      if (!g.db.osV && !(p.stats || []).length && !p.draftTid) {
        p.yos0 = 0;
        if (p.dr && ((Math.imul(p.id, 2654435761) ^ 0x0b5ea5) >>> 0) / 4294967296 < 0.6) {
          p.dr = null;
          p.undrafted = p.draft;
        }
      }
      p.abroad = g.Y - 1;
    } else delete p.abroad;
    ['overseasArc', 'redeem', 'adjust'].forEach(k => delete p[k]);
    if (/signed abroad|Stayed abroad/.test(p.retired?.why || '')) p.retired.why = FOR_GOOD;
    if (p.retired?.why === 'Retired abroad') p.retired.why = 'Retired';
    if (p.tx?.some((e: any) => e.k === 'abroad' || e.k === 'retire'))
      p.tx = p.tx.map((e: any) => (e.k === 'abroad' || e.k === 'retire' ? { ...e, text: plain(e.text || '') } : e));
  });
  // Former players who became coaches without a season here: they played overseas, club unknown.
  (Object.values(g.db.coaches || {}) as any[]).forEach(c => {
    if (c?.pid != null && c.play?.k === 'overseas' && !c.bioPlayRows) delete c.play.where;
  });
  const log = (l: any[]) =>
    (l || []).map(e => (/overseas|buyout with|^Released .+ to play for /.test(e.text || '') ? { ...e, text: plain(e.text) } : e));
  const club = (c: any) => {
    const { buyoutCash, ...rest } = c;
    if (rest.log) rest.log = log(rest.log);
    if (rest.scouts)
      rest.scouts = rest.scouts.map((x: any) => (x.brief?.pool === 'overseas' ? { ...x, brief: { ...x.brief, pool: 'fa' } } : x));
    return rest;
  };
  // The mail about players on your shortlists.
  const note = (n: any) =>
    / signed abroad$/.test(n.title || '')
      ? {
          ...n,
          title: n.title.replace(/ signed abroad$/, ' went overseas'),
          lines: [...n.lines.slice(0, -1).map((l: string) => l.replace(/ overall\): .*$/, ' overall)')), MAY_RETURN],
        }
      : n;
  g.state = {
    ...club(s),
    clubs: Object.fromEntries(Object.entries(s.clubs || {}).map(([k, c]) => [k, club(c)])),
    lgLog: (s.lgLog || []).map((e: any) =>
      e.teams === 'Abroad'
        ? {
            ...e,
            teams: 'Overseas',
            ...(e.type === 'Signing' ? { type: 'Release', text: (P[e.pids?.[0]]?.name || 'A player') + ' went overseas' } : {}),
          }
        : / to become an NBA free agent$/.test(e.text || '')
          ? { ...e, text: plain(e.text) }
          : e,
    ),
    mail: (s.mail || []).map(note),
    notices: (s.notices || []).map(note),
    screen: s.screen === 'overseas' ? 'dash' : s.screen,
    pageStack: (s.pageStack || []).filter((x: any) => x.sc !== 'overseas'),
  };
  g.db.osV = 2;
}
