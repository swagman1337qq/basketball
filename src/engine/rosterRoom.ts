// More players than roster spots (15 in the season): what computer teams do about it (2026-12-27, the user: "Keep or trade, do
// not just cut"). Until then nobody counted: a rebuilding team sold one player for two all summer, signed its draft picks and
// its own free agents, and came to camp with up to 21. Then October cut whoever looked weakest on paper: 10 a season with money
// left, starters and $40M contracts among them. Now
//  • a team takes nobody it has no spot for: trades (tradeLogic.ts), free agents who settle late (holdouts.ts) and the last
//    deals of the summer (cbaFlow.ts lastCall) count the spots (rosterAI.ts hasRoom, spotForSigning);
//  • a team with more players than it can keep shops one all summer (`shopPlayer`);
//  • at training camp and on opening night (`cutDown`) it lets the end of its bench go first, men who cost next to nothing and
//    don't play. If the next one is owed money, can play or has a future, it trades a player instead: to a team with a spot, for
//    a better one, a pick or nothing, with a pick on top if his contract is bad. Only if no team wants any of them does it cut
//    the one it costs least to lose.
import type { Game } from './Game';
import { checkTrade, nums, seasonMax, stdIds, teamSalary, TWO_WAY_MAX, twoWayIds } from './cba';
import { waivePlayer } from './contracts';
import { endOfBench, hasRoom, owedTo, pickCut, rosterValue, spotsFor, timelineOf } from './rosterAI';
import { contractK, contractValue, levelWorth, movable, spendable, teamGain, type TradeIdea } from './tradeLogic';

const MARGIN = 0.03, // between computer teams, as in tradeLogic.ts
  SPOT = levelWorth(46) * 0.9, // what a roster spot is worth: a free agent on the minimum (about a 46) fills it for nothing
  TRIES = 80; // league-office checks per search

// What a team loses by cutting him, in trade points (a second-round pick is about 4): what he's worth to it beyond a free agent on
// the minimum, and half a point for every million it goes on paying him.
export function cutLoss(g: Game, s: any, tid: number, p: any): number {
  const st = (g.strategies(s.teams, s) as any)[tid] || 'middle',
    worth = g.pVal(p, st, tid) - contractValue(g, p, contractK(g, g.state, tid, st), g.potRead(p, tid));
  return Math.max(0, worth - SPOT) + 0.5 * owedTo(g, s, p);
}

// The best trade that leaves team `a` with a player fewer: one of its own (never its three best) for nothing or a pick, or two for
// a better one, with a pick or two on top if the other team wouldn't want him otherwise. `most`: what it's ready to lose on the
// deal, in trade points. The other team has a spot for him and comes out ahead, and its owner pays for him.
export function roomTrade(g: Game, s: any, a: number, most: number, rnd: () => number = Math.random): TradeIdea | null {
  const P = g.db.P,
    T = s.teams,
    N = nums(g),
    gd = { ...s, god: false },
    strat = g.strategies(T, s) as any,
    st = (t: number) => strat[t] || 'middle',
    // His price for a team, worked out once.
    price = (t: number, giving: boolean) => {
      const m = new Map<number, number>();
      return (id: number) => {
        let v = m.get(id);
        if (v == null) m.set(id, (v = g.tradeP(P[id], st(t), t, giving) as number));
        return v;
      };
    },
    // Whoever a team may trade now, but its best three.
    spare = (t: number) => {
      const best = new Set([...(s.rosters[t] || [])].sort((x: number, y: number) => P[y].ovr - P[x].ovr).slice(0, 3));
      return movable(g, s, t).filter((id: number) => P[id].ctype !== 'twoWay' && !best.has(id));
    },
    picks = (t: number, to: number) =>
      spendable(g, s, t).map((k: any) => ({ id: k.id as string, gives: g.kVal(k, st(t), true, T), gets: g.kVal(k, st(to), false, T) })),
    n = stdIds(g, s.rosters[a] || []).length,
    mine = spare(a),
    aGive = price(a, true),
    aTake = price(a, false),
    found: { x: TradeIdea; rank: number }[] = [];
  if (!mine.length || !g.state.teams[a]) return null;
  const pairs = mine.flatMap((x, i) => mine.slice(i + 1).map(y => [x, y]));
  for (const { tid: r } of T) {
    // (A team that joins the league this very day has no scouts or books to judge a trade by yet.)
    if (r === a || g.isUser(s, r) || !g.state.teams[r] || spotsFor(g, s, r) < 1) continue;
    const pay = teamSalary(g, s, r),
      top = Math.max(N.CAP, g.teamCeiling(T[r])), // the payroll its owner goes to
      room = N.CAP - pay,
      rGive = price(r, true),
      rTake = price(r, false),
      theirs = spare(r).filter(y => P[y].amt >= 3),
      rPicks = picks(r, a).sort((x, y) => y.gets - x.gets),
      aPicks = picks(a, r).sort((x, y) => x.gives - y.gives);
    const offer = (out: number[], inn: number[]) => {
      const sent = out.reduce((t, id) => t + P[id].amt, 0),
        back = inn.reduce((t, id) => t + P[id].amt, 0);
      if (sent > back && pay + sent - back > top) return;
      // Salaries that can't match whatever the split (the league office has the last word below).
      if (inn.length && sent - back > Math.max(room, back + 0.5, 8)) return;
      const give = inn.reduce((t, id) => t + rGive(id), 0),
        gain = out.reduce((t, id) => t + rTake(id), 0) - give - Math.max(1, Math.abs(give) * MARGIN) - SPOT * (out.length - inn.length);
      let net = inn.reduce((t, id) => t + aTake(id), 0) - out.reduce((t, id) => t + aGive(id), 0),
        aK: string[] = [],
        bK: string[] = [];
      if (gain >= 0) {
        const k = rPicks.find(q => q.gives <= gain); // the best pick it would add
        if (k) {
          bK = [k.id];
          net += k.gets;
        }
      } else {
        // The cheapest pick, or two, that make up for it.
        const need = -gain,
          one = aPicks.find(q => q.gets >= need),
          two = one ? null : aPicks.flatMap((q, i) => aPicks.slice(i + 1, 6).map(w => [q, w])).find(([q, w]) => q.gets + w.gets >= need),
          ks = one ? [one] : two;
        if (!ks) return;
        aK = ks.map(k => k.id);
        net -= ks.reduce((t, k) => t + k.gives, 0);
      }
      if (net < -most) return;
      found.push({ x: { a, b: r, aP: out, bP: inn, aK, bK, why: '' }, rank: net + rnd() * 3 });
    };
    for (const id of mine) offer([id], []);
    for (const two of pairs) for (const y of theirs) offer(two, [y]);
  }
  found.sort((x, y) => y.rank - x.rank);
  for (const { x } of found.slice(0, TRIES)) {
    if (teamGain(g, s, x.b, x.aP, x.bP, x.aK, x.bK, MARGIN) < 0 || !hasRoom(g, s, x.b, x.bP, x.aP)) continue;
    if (!checkTrade(g, gd, a, x.b, x.aP, x.bP, x.aK, x.bK).ok) continue;
    const spots = n + ' players for ' + seasonMax(s) + ' roster spots';
    return {
      ...x,
      why:
        x.aK.length && !x.bP.length
          ? T[a].abbr + ' had ' + spots + ' and paid ' + T[x.b].abbr + ' to take ' + P[x.aP[0]].name + '’s contract'
          : T[a].abbr + ' had ' + spots,
    };
  }
  return null;
}

// A summer day: one computer team with more players than it can keep shops one. It waits for a fair price at first and settles for
// less as training camp gets closer.
export function shopPlayer(g: Game, s: any, fd: number, faEnd: number, rnd: () => number = Math.random): TradeIdea | null {
  if (rnd() > 0.5) return null;
  const crowded = s.teams.map((t: any) => t.tid).filter((t: number) => !g.isUser(s, t) && spotsFor(g, s, t) < 0);
  if (!crowded.length) return null;
  const t: number = crowded[Math.floor(rnd() * crowded.length)],
    c = pickCut(g, s, t, s.rosters[t]);
  return c && roomTrade(g, s, t, cutLoss(g, s, t, c.p) * Math.min(1, Math.max(0, fd - 7) / (faEnd - 20)), rnd);
}

// Down to the season's roster limit, every computer team (training camp, opening night). `box.assets`: the picks, when they can
// change hands.
export function cutDown(g: Game, s: any, box: any, lgLog: any[], rnd: () => number = Math.random) {
  const P = g.db.P,
    max = seasonMax(s),
    ai: number[] = s.teams.map((t: any) => t.tid).filter((t: number) => !g.isUser(s, t)),
    now = () => ({ ...s, rosters: box.rosters, cap: box.cap, fa: box.fa, assets: box.assets || s.assets }),
    over = (t: number) => stdIds(g, box.rosters[t] || []).length - max,
    waive = (t: number, p: any) =>
      waivePlayer(g, s, box, t, p, 'waive').forEach(text =>
        lgLog.unshift({ day: s.day, type: 'Release', teams: s.teams[t].abbr, pids: [p.id], text }),
      ),
    // The end of the bench, the least useful first.
    bench = (t: number) => {
      while (over(t) > 0) {
        const st = now(),
          ids = box.rosters[t],
          tl = timelineOf(g, st, t),
          worth = (id: number) => rosterValue(g, st, t, P[id], ids, tl),
          w = endOfBench(g, st, t, ids).sort((x, y) => worth(x) - worth(y))[0];
        if (w == null) return;
        waive(t, P[w]);
      }
    };
  ai.forEach(bench);
  for (let guard = 0; guard < 90; guard++) {
    const t = ai.filter(x => over(x) > 0).sort((x, y) => over(y) - over(x))[0];
    if (t == null) break;
    const st = now(),
      c = pickCut(g, st, t, box.rosters[t]);
    if (!c) break;
    const x = roomTrade(g, st, t, cutLoss(g, st, t, c.p), rnd);
    if (!x) {
      waive(t, c.p);
      continue;
    }
    lgLog.unshift(g.execTrade(st, box, x, s.day));
    bench(x.b); // whoever took him in may have to let a man at the end of its bench go
  }
  // Too many two-ways (after trades): release the extras.
  ai.forEach(t => {
    while (twoWayIds(g, box.rosters[t]).length > TWO_WAY_MAX) waivePlayer(g, s, box, t, P[twoWayIds(g, box.rosters[t])[0]], 'waive');
  });
}
