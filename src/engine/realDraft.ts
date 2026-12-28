// The real 2027 draft class of a real-player league (data/nba-draft-2027.json; docs/REAL_DRAFT.md: who, sources, how rated).
// The game makes its own class first; the real prospects then take those places, so the class holds as much talent, as many
// surprises and as many scouting mistakes as any other. Who gets which place follows my score of each prospect (from his own
// numbers, nobody's ranking) and a little luck: every league has its own board, steals and busts. 2028 on are made up.
import type { Game } from './Game';
import { hgtFromInches, syncOvr } from './ratings';
import { giveDefense } from './defense';
import { refreshPot } from './potential';
import { draftValue } from './rosterAI';
import { ensureTen, initTendencies } from './tendencies';
import { REAL_RATINGS, takeIdentity } from './realRoster';

export interface RealProspect {
  first: string;
  last: string;
  pos: string;
  age: number; // on draft night, in June 2027 (18 or older)
  hgt: [number, number];
  wt: number;
  wing: number; // wingspan in inches, estimated from his size and the way he plays: nobody publishes it before the combine
  country: string;
  city?: string;
  state?: string;
  num: number | null;
  from: [team: string, league: string, country: string]; // his college, or his club abroad
  s: number; // my score: the level he should reach, counting the chance that he never plays in the NBA
  r: number[]; // the shape of his game as a first-year NBA player, in the order of REAL_RATINGS, as if his overall were about 45
  past?: (number | string)[][]; // his college seasons before this one, per game (SEASON_FIELDS)
  now?: number[]; // his season through December 24, 2026: games, his team's games, then per game from `gs` on (SEASON_FIELDS)
  espn?: number; // his number at ESPN, for his college headshot (PlainPortrait.tsx)
}
export const SEASON_FIELDS = 'season team gp gs mp fg fga tp tpa ft fta orb drb ast stl blk tov pf pts'.split(' ');
const COLLEGE_GAMES = 33; // a college team's season, with a few games in March
const LUCK = 2.5; // how far a league's scouts stray from my score (points of overall, typical size)

export function seatProspects(g: Game, list: RealProspect[], ids: number[], rnd: () => number) {
  const P = g.db.P,
    worth = (p: any) => draftValue(p, p.pot);
  const places = ids.map(id => ({ p: P[id], v: worth(P[id]) })).sort((a, b) => b.v - a.v);
  list
    .map(h => ({ h, k: h.s + (rnd() + rnd() + rnd() - 1.5) * 2 * LUCK }))
    .sort((a, b) => b.k - a.k)
    .slice(0, places.length)
    .forEach(({ h }, i) => {
      const { p, v } = places[i];
      become(g, p, h);
      // The same worth on draft boards as the prospect he replaces, at his own age: an older one is better now and has less
      // room to grow (Game.draftLevel).
      const shape = { ...p.r },
        noise = (rnd() + rnd() + rnd() - 1.5) * 5.3;
      let T = p.tpot - ((p.gem && p.gem.left) || 0);
      for (let k = 0; k < 8; k++) {
        p.r = { ...shape };
        delete p.rx;
        syncOvr(p);
        g.draftLevel(p, T, noise);
        refreshPot(p);
        const off = v - worth(p);
        if (Math.abs(off) < 0.5) break;
        T = g.cl(T + off * (off > 0 && p.tpot > 62 ? 2 : 1.2), 30, 99);
      }
      delete p.ten;
      delete p.tenQ;
      initTendencies(p);
      ensureTen(p);
    });
}

function become(g: Game, p: any, h: RealProspect) {
  const gem = p.gem; // the hidden ceiling that comes with the place (intangibles.ts)
  takeIdentity(g, p, h);
  p.gem = gem;
  Object.assign(p, { age: h.age, dAge: h.age, draft: Math.min(2026, 2047 - h.age), city: h.city || '' });
  if (h.state) p.state = h.state;
  const [team, lg, country] = h.from,
    from = { team, lg, country };
  p.pth = { k: lg === 'NCAA' ? 'col' : 'club', youth: from, to: { ...from } }; // an 18-year-old freshman plays for his college too
  p.from = { ...from };
  p.r = { hgt: g.cl(hgtFromInches(h.hgt[0] * 12 + h.hgt[1]), 4, 99) };
  REAL_RATINGS.forEach((k, i) => k !== 'feel' && h.r[i] != null && (p.r[k] = h.r[i]));
  p.intg = { feel: h.r[REAL_RATINGS.indexOf('feel')], poise: g.cl(25 + h.age, 44, 48) }; // composure: only what his age gives him
  if (p.r.pdef == null || p.r.idef == null) giveDefense(p);
  // His college seasons as they were. This one is his averages so far, kept up over a full season (as many games as he has
  // been playing of his team's); a prospect abroad gets the game's own numbers for it (amateurStats.ts classStats).
  const rows = [...(h.past || [])];
  if (h.now) {
    const [gp, all, gs, ...avg] = h.now,
      k = COLLEGE_GAMES / all;
    rows.push([p.cls, team, Math.round(gp * k), Math.round(gs * k), ...avg]);
  }
  p.real = rows.map(a => Object.fromEntries(SEASON_FIELDS.map((k, i) => [k, a[i]])));
  if (h.espn) p.espn = h.espn;
}
