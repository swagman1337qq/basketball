// Trade offers on request. "Shop" your players: every AI team that wants them makes its best
// offer (one it would accept, that passes the league office). "Ask" another team what it wants
// for one of its players: it names every package from your roster it would take.
import type { Game } from './Game';
import { DAY, checkTrade, tradeHolds } from './cba';
import { mulberry32 } from './rng';
import { pickHorizon } from './tradeLogic';
import { tied } from './pickPools';
import { excludesTrade, pickExcluded, playerExcluded } from './tradeExclusions';

export interface Offer {
  tid: number;
  mine: number[];
  theirs: number[];
  kMine: string[];
  kTheirs: string[];
  value: number;
  note: string;
}

const usedPick = (g: Game, s: any, a: any) =>
  a.yr === g.Y && s.picks.some((x: any) => x.orig === a.orig && (x.rd || 1) === a.rd && x.pid) && !g.draftRights(a, s);
const assetsOf = (g: Game, s: any, tid: number) =>
  s.assets.filter((a: any) => a.owner === tid && a.yr <= g.Y + pickHorizon(s) && !usedPick(g, s, a) && !tied(s, a));

// Every single, pair and trio from a roster, each alone or with a pick or two (plus picks alone).
function combosOf(R: number[], picks: string[], seed: number) {
  const r = mulberry32(seed),
    combos: { p: number[]; k: string[] }[] = [];
  const addK = (p: number[]) => {
    combos.push({ p, k: [] });
    if (picks.length) {
      combos.push({ p, k: [picks[Math.floor(r() * picks.length)]] });
      if (picks.length > 1) {
        const a = Math.floor(r() * picks.length),
          b = (a + 1 + Math.floor(r() * (picks.length - 1))) % picks.length;
        combos.push({ p, k: [picks[a], picks[b]] });
      }
    }
  };
  for (let i = 0; i < R.length; i++) {
    addK([R[i]]);
    for (let j = i + 1; j < R.length; j++) {
      addK([R[i], R[j]]);
      for (let k = j + 1; k < R.length; k++) addK([R[i], R[j], R[k]]);
    }
  }
  picks.forEach(k => combos.push({ p: [], k: [k] }));
  return combos;
}

// Same judgement as Game.evalTrade (the AI team's view), with values cached per player/pick
// because offers try thousands of packages.
function evaluator(g: Game, s: any, tid: number) {
  const st = g.strategies(s.teams)[tid] || 'middle',
    P = g.db.P,
    vp = new Map<number, number>(),
    vk = new Map<string, number>();
  const pv = (id: number, giving: boolean) => {
    const key = giving ? -1 - id : id;
    let v = vp.get(key);
    if (v == null) {
      v = g.tradeP(P[id], st, tid, giving);
      vp.set(key, v);
    }
    return v;
  }; // through this team's own scouts
  const kv = (id: string, giving: boolean) => {
    const key = id + (giving ? '+' : '-');
    let v = vk.get(key);
    if (v == null) {
      v = g.tradeItemVal(s, id, st, giving, giving ? s.me : tid, giving ? tid : s.me);
      vk.set(key, v);
    }
    return v;
  };
  return (mine: number[], theirs: number[], kMine: string[], kTheirs: string[]) => {
    const recv = mine.reduce((a, id) => a + pv(id, false), 0) + kMine.reduce((a, id) => a + kv(id, false), 0),
      give = theirs.reduce((a, id) => a + pv(id, true), 0) + kTheirs.reduce((a, id) => a + kv(id, true), 0);
    return recv - give >= Math.max(1, Math.abs(give) * 0.06);
  };
}
function myValuer(g: Game, s: any) {
  const st = g.strategies(s.teams)[s.me] || 'middle',
    P = g.db.P,
    cache = new Map<string, number>();
  const one = (key: string, f: () => number) => {
    let v = cache.get(key);
    if (v == null) {
      v = f();
      cache.set(key, v);
    }
    return v;
  };
  return (ids: number[], kids: string[], giving: boolean) =>
    ids.reduce((a, id) => a + one('p' + id, () => g.pVal(P[id], st, s.me)), 0) +
    kids.reduce(
      (a, id) => a + one('k' + id + giving, () => g.tradeItemVal(s, id, st, giving, giving ? s.tTid : s.me, giving ? s.me : s.tTid)),
      0,
    );
}

// Why team `tid` can't trade these players right now, whoever the partner (just traded or signed, a recent extension, a
// no-trade clause: cba.ts tradeHolds; the deadline): the search says so instead of trying every deal for nothing.
export function tradeBlocked(g: Game, s: any, tid: number, ids: number[]): string[] {
  const gd = { ...s, god: false },
    why = ids.flatMap(id => tradeHolds(g, gd, tid, id)).map(h => h.text),
    last = g.ruleSlot(DAY.TRADE_DEADLINE);
  if (s.phase === 'regular' && s.day > last) why.push('The trade deadline (' + g.fmtS(last) + ') has passed.');
  return why;
}
const free = (g: Game, gd: any, tid: number, id: number) => !tradeHolds(g, gd, tid, id).length; // gd: the state, God Mode off
// How many of a team's best packages are checked against its own judgement and the league office's rules, per
// package of yours (2026-11-29: a player nobody could take checked thousands, 3–10 seconds).
const LEGAL_TRIES = Infinity,
  SWEET_TRIES = 12;

// Offers for your players/picks from every AI team that can make one it would accept (0 to 29), best for you first.
// A team that wants your player may ask you to add something (2026-11-29): one of your picks or players when your
// package alone doesn't get a deal done, or for a bigger deal that's better for you; then you see both.
export function shopOffers(g: Game, s: any, mine: number[], kMine: string[]): Offer[] {
  if (mine.some(id => playerExcluded(s, id)) || kMine.some(id => pickExcluded(s, s.me, id))) return [];
  if (tradeBlocked(g, s, s.me, mine).length) return [];
  const mvF = myValuer(g, s),
    out: Offer[] = [],
    giveV = mvF(mine, kMine, true),
    gd = { ...s, god: false },
    P = g.db.P;
  const myStrat = g.strategies(s.teams)[s.me] || 'middle';
  // Your other players (least valuable to you first) and picks that could go with it.
  const others = (s.rosters[s.me] || [])
    .filter((id: number) => !mine.includes(id) && !playerExcluded(s, id) && free(g, gd, s.me, id))
    .sort((a: number, b: number) => g.pVal(P[a], myStrat) - g.pVal(P[b], myStrat));
  // Your least valuable players, for when the rules need you to add one (full roster, salary matching).
  const throwIns = others.slice(0, 4);
  const myPicks = assetsOf(g, s, s.me)
    .map((a: any) => a.id)
    .filter((k: string) => !kMine.includes(k) && !pickExcluded(s, s.me, k))
    .sort((a: string, b: string) => mvF([], [a], true) - mvF([], [b], true));
  // What a team may ask you to add: your cheapest picks and players (to you), one at a time.
  const adds: { p: number[]; k: string[] }[] = [
    ...myPicks.slice(0, 8).map((k: string) => ({ p: [], k: [k] })),
    ...others.slice(0, 4).map((id: number) => ({ p: [id], k: [] })),
  ];
  const label = (k: string) => {
    const a = s.assets.find((x: any) => x.id === k);
    return a ? g.pickLabel(a, s.teams) + ' pick' : 'a pick';
  };
  s.teams.forEach((t: any) => {
    const tid = t.tid;
    if (tid === s.me || g.isUser(s, tid)) return;
    const ev = evaluator(g, s, tid),
      roster: number[] = (s.rosters[tid] || []).filter((id: number) => !playerExcluded(s, id) && free(g, gd, tid, id)),
      picks = assetsOf(g, s, tid)
        .filter((a: any) => !pickExcluded(s, tid, a.id))
        .map((a: any) => a.id);
    const combos = combosOf(roster, picks, tid * 7919 + s.day * 31 + mine.length);
    const tryWith = (send: number[], kSend: string[], tries: number) => {
      const exP = send.filter(id => !mine.includes(id)),
        exK = kSend.filter(k => !kMine.includes(k)),
        extra = mvF(exP, exK, true);
      const cands = combos
        .filter(c => ev(send, c.p, kSend, c.k))
        .map(c => ({ ...c, mv: mvF(c.p, c.k, false) - extra }))
        .sort((a, b) => b.mv - a.mv);
      for (let i = 0; i < cands.length && i < tries; i++) {
        const c = cands[i];
        if (g.evalTrade({ ...s, tTid: tid }, send, c.p, kSend, c.k).ok && checkTrade(g, gd, s.me, tid, send, c.p, kSend, c.k).ok)
          return { ...c, send, kSend, exP, exK };
      }
      return null;
    };
    let base: any = tryWith(mine, kMine, LEGAL_TRIES);
    for (let i = 0; !base && i < throwIns.length; i++) base = tryWith([...mine, throwIns[i]], kMine, LEGAL_TRIES);
    // Something added: a deal they'd otherwise pass on, or a bigger one (worth clearly more to you than the plain offer).
    let more: any = null;
    for (const a of adds) {
      const o = tryWith([...mine, ...a.p], [...kMine, ...a.k], SWEET_TRIES);
      if (o && (!more || o.mv > more.mv)) more = o;
    }
    const push = (o: any, asked: boolean) => {
      const extraNames = [...o.exP.map((id: number) => P[id].name), ...o.exK.map(label)];
      out.push({
        tid,
        mine: o.send,
        theirs: o.p,
        kMine: o.kSend,
        kTheirs: o.k,
        value: o.mv,
        note:
          (o.mv >= giveV * 0.95 ? 'Strong offer' : o.mv >= giveV * 0.75 ? 'Fair offer' : 'Lowball') +
          (extraNames.length ? (asked ? ' · they ask you to add ' : ' · they need you to add ') + extraNames.join(' and ') : ''),
      });
    };
    if (base) push(base, false);
    if (more && (!base || more.mv > base.mv + Math.max(2, Math.abs(base.mv) * 0.1))) push(more, true);
  });
  return out.sort((a, b) => b.value - a.value);
}

// What a team wants from your roster for its players/picks: every package it would take (each
// built around a different player of yours), cheapest for you first.
export function askOffers(
  g: Game,
  s: any,
  tid: number,
  theirs: number[],
  kTheirs: string[],
  requiredMine: number[] = [],
  requiredPicks: string[] = [],
): Offer[] {
  if (excludesTrade(s, tid, requiredMine, theirs, requiredPicks, kTheirs)) return [];
  if (tradeBlocked(g, s, tid, theirs).length || tradeBlocked(g, s, s.me, requiredMine).length) return [];
  const ev = evaluator(g, s, tid),
    mvF = myValuer(g, s),
    gd = { ...s, god: false },
    plan = g.strategies(s.teams)[tid],
    roster: number[] = (s.rosters[s.me] || []).filter(
      (id: number) => !requiredMine.includes(id) && !playerExcluded(s, id) && free(g, gd, s.me, id),
    ),
    picks = assetsOf(g, s, s.me)
      .filter((a: any) => !requiredPicks.includes(a.id) && !pickExcluded(s, s.me, a.id))
      .map((a: any) => a.id);
  const combos = [{ p: [] as number[], k: [] as string[] }, ...combosOf(roster, picks, tid * 104729 + s.day * 17 + theirs.length)].map(
    c => ({ p: [...requiredMine, ...c.p], k: [...requiredPicks, ...c.k] }),
  );
  // Over the apron they can't take back more salary than they send, so they may add a small
  // contract of their own to make the money work (their least valuable players).
  const fill = (s.rosters[tid] || [])
    .filter((id: number) => !theirs.includes(id) && !playerExcluded(s, id) && free(g, gd, tid, id))
    .sort((a: number, b: number) => g.pVal(g.db.P[a], plan) - g.pVal(g.db.P[b], plan))
    .slice(0, 5);
  const cands: any[] = [];
  combos.forEach(c =>
    [[], ...fill.map((f: number) => [f])].forEach(extra => {
      const th = [...theirs, ...extra];
      if (ev(c.p, th, c.k, kTheirs)) cands.push({ ...c, th, mv: mvF(c.p, c.k, true) - mvF(extra, [], false) });
    }),
  );
  cands.sort((a, b) => a.mv - b.mv);
  const out: Offer[] = [],
    used = new Set<string>();
  for (const c of cands) {
    const lead = c.p.length ? 'p' + c.p.slice().sort((a: number, b: number) => g.db.P[b].ovr - g.db.P[a].ovr)[0] : 'k' + c.k[0];
    if (used.has(lead)) continue; // a different centerpiece for each option
    if (!g.evalTrade({ ...s, tTid: tid }, c.p, c.th, c.k, kTheirs).ok || !checkTrade(g, gd, s.me, tid, c.p, c.th, c.k, kTheirs).ok)
      continue;
    used.add(lead);
    out.push({ tid, mine: c.p, theirs: c.th, kMine: c.k, kTheirs, value: -c.mv, note: 'Option ' + (out.length + 1) });
  }
  return out;
}
