// Contracts in practice: signing (every method in cba.ts), whether a player accepts,
// how AI teams sign, and waiving (dead money, the stretch provision, buyouts, claims).
import { SETTLE_DAY } from './holdouts';
import type { Game } from './Game';
import { addTx } from './txlog';
import { worstFirst } from './standings';
import { callUpNote } from './gleague';
import {
  apronSalary,
  apronRules,
  capLineName,
  rulesOf,
  birdOf,
  capRoom,
  capState,
  DAY,
  exceptionsOf,
  freshExceptions,
  nums,
  contractSeason,
  yosForSeason,
  numsForSeason,
  yosForContract,
  maxFor,
  rosterMax,
  seasonMax,
  signingMethods,
  stdIds,
  teamSalary,
  TWO_WAY_MAX,
  twoWayIds,
  deadSchedule,
  easyK,
  type Method,
  barredFrom,
  BARRED,
} from './cba';

export interface Terms {
  method: string;
  amt: number;
  years: number;
  opt?: 'player' | 'team' | null;
  inc?: any[];
  kicker?: number;
  ntc?: boolean;
  raise?: number;
}

// First season a new contract covers: next season during the offseason, else this one.
export const firstSeason = contractSeason;

// Contract length a player wants: young players lock in years, veterans go shorter, and fringe
// players go year to year (minimum-level guys sign for one season, bench players for one or two).
export function prefYears(p: any) {
  const byAge = p.age <= 24 ? 4 : p.age <= 29 ? 3 : p.age <= 32 ? 2 : 1,
    byRole = p.ovr < 48 ? 1 : p.ovr < 52 ? 2 : p.ovr < 56 ? 3 : 5;
  return Math.max(1, Math.min(byAge, p.age <= 22 ? byRole + 1 : byRole));
}

// A two-way deal is for a player who can't get a real one: below a rotation player (47), or nobody pays him more than about the
// minimum. Until 2026-12-27 anybody below a starter (52) took one, so a 22-year-old asking for $7M signed for $0.7M.
export const takesTwoWay = (p: any, ask: number, minS: number) => p.ovr < 47 || ask <= minS * 1.3;

// Does the player sign? He wants at least his asking price per year; options, kickers and
// no-trade clauses sweeten a deal, years far from what he wants sour it.
export function acceptance(g: Game, s: any, tid: number, p: any, t: Terms) {
  const N = numsForSeason(g, firstSeason(g, s)),
    yos = yosForSeason(g, p, firstSeason(g, s)),
    minS = N.min(yos);
  if (barredFrom(p, tid)) return { ok: false, ask: p.ask || minS, why: BARRED };
  if (p.noResign?.tid === tid && p.noResign.season === g.Y)
    return { ok: false, ask: p.ask || minS, why: 'He asked for a trade and you kept him: he won’t re-sign with you.' }; // tradeRequests.ts
  const askBase = s.me === tid ? g.askFor(p, s) : p.ask || minS;
  if (t.method === 'twoWay' && !takesTwoWay(p, askBase, minS)) return { ok: false, ask: minS, why: 'He expects a real NBA contract.' };
  if (['twoWay', 'ex10', 'tenDay', 'hardship'].includes(t.method))
    return { ok: p.ovr < 52 || askBase <= minS * 1.3, ask: minS, why: p.ovr >= 52 ? 'He expects a real NBA contract.' : '' };
  const pref = prefYears(p),
    short = t.years < pref && s.phase === 'fa' && g.faDayOf(s) >= SETTLE_DAY && p.ovr >= 52, // three weeks in he'll take a short deal
    yrGap = short ? 0 : Math.abs(t.years - pref);
  const value =
    t.amt *
    (1 + (t.opt === 'player' ? 0.06 : t.opt === 'team' ? -0.06 : 0) + (t.kicker || 0) * 0.25 + (t.ntc ? 0.04 : 0)) *
    (1 - Math.max(0, yrGap - 1) * 0.04) *
    (t.method === 'bird' ? 1.03 : 1);
  const ask = +Math.max(minS, askBase).toFixed(2);
  return {
    ok: value >= ask - 0.01,
    ask,
    why:
      value >= ask - 0.01
        ? ''
        : 'He’s looking for about ' + ask.toFixed(2) + 'M a year' + (yrGap > 1 ? ' over ' + pref + ' years' : '') + '.',
  };
}

// Apply a signing to mutable copies (rosters, fa, overseas, cap map). Returns a log line.
export function applySigning(
  g: Game,
  s: any,
  box: { rosters: any; fa: number[]; overseas: number[]; cap: any },
  tid: number,
  p: any,
  t: Terms,
) {
  const N = numsForSeason(g, firstSeason(g, s)),
    Y1 = firstSeason(g, s),
    yos = yosForSeason(g, p, Y1),
    minS = N.min(yos);
  const cap = { ...(box.cap[tid] || {}) },
    exc = { ...(cap.exc || freshExceptions(g)), used: [...((cap.exc || {}).used || [])] };
  // The team he played for until his contract ran out (p.prior; its Bird rights in older saves, or after a season without a
  // team). If he signs with it again, his years there go on, whatever the contract.
  const from = p.prior && Y1 <= p.prior.season + 1 ? p.prior.tid : p.birdTid,
    stays = from === tid;
  delete p.prior;
  // Easy contracts: a re-signing (or any deal) is a plain contract: same salary every year, no bonuses or clauses.
  if (easyK(g) && !['twoWay', 'ex10', 'tenDay', 'hardship', 'rookie', 'god'].includes(t.method))
    t = { ...t, method: t.method === 'min' ? 'min' : 'std', raise: 0, inc: [], kicker: 0, ntc: false, years: Math.min(5, t.years) };
  delete p.ext;
  delete p.extNoTrade;
  delete p.pay;
  // Contract terms.
  p.prevAmt = p.amt;
  p.amt = +t.amt.toFixed(2);
  p.raiseBase = p.amt;
  p.inc = (t.inc || []).map(x => ({ ...x }));
  p.exp = Y1 + Math.max(1, t.years) - 1;
  p.raise = t.raise ?? (t.method === 'bird' ? 0.08 : ['min', 'twoWay', 'ex10', 'tenDay', 'hardship', 'dpe'].includes(t.method) ? 0 : 0.05);
  p.opt = t.opt && t.years >= 2 ? { kind: t.opt, season: p.exp } : undefined;
  p.kicker = t.kicker || 0;
  p.ntc = !!t.ntc;
  p.ctype =
    t.method === 'twoWay'
      ? 'twoWay'
      : t.method === 'ex10'
        ? 'ex10'
        : t.method === 'tenDay'
          ? 'tenDay'
          : t.method === 'hardship'
            ? 'hardship'
            : t.amt >= N.max(yos) - 0.05
              ? 'max'
              : t.amt <= minS * 1.02
                ? 'min'
                : 'standard';
  p.capOverride = t.method === 'twoWay' ? 0 : t.method === 'min' && t.years === 1 && yos >= 2 ? N.min(2) : undefined; // two-ways are off the cap; one-year veteran minimums count as the 2-year minimum
  if (s.phase === 'regular' && s.day > g.ruleSlot(DAY.PLAYOFF_WAIVE) && p.waived?.season === g.Y) p.poIneligible = g.Y; // waived after March 1: not playoff-eligible elsewhere
  delete p.waived;
  p.signed = { season: Y1, day: s.day, phase: s.phase, tid, method: t.method, ovr: p.ovr, ask: p.ask }; // (his level and ask when he signed)
  p.contractMeta = {
    season: Y1,
    service: yos,
    cap: N.CAP,
    max: maxFor(g, s, p, tid).amt,
    maxAtSigning: p.ctype === 'max',
    source: t.method,
  };
  if (t.method !== 'bird' && !stays) {
    if (from != null) p.leftAsFA = true;
    p.yrsWith = 0;
  }
  p.birdTid = null;
  delete p.rfa;
  p.rookie = false;
  delete p.rookieScale;
  if (t.method === 'tenDay' || t.method === 'hardship') {
    p.tenDay = { tid, start: s.day };
    p.tenDayWith = { ...(p.tenDayWith || {}), [tid]: ((p.tenDayWith || {})[tid] || 0) + (t.method === 'tenDay' ? 1 : 0) };
  }
  // Where he goes.
  box.fa.splice(0, box.fa.length, ...box.fa.filter(x => x !== p.id));
  box.overseas.splice(0, box.overseas.length, ...box.overseas.filter(x => x !== p.id));
  if (t.method === 'twoWay') p.twoWay = { tid, games: 0 };
  else delete p.twoWay;
  box.rosters[tid] = [...(box.rosters[tid] || []).filter(x => x !== p.id), p.id];
  // Exceptions and hard caps.
  if (['cap', 'room', 'ntmle', 'tpmle', 'bae'].includes(t.method)) {
    if (!exc.used.includes(t.method)) exc.used.push(t.method);
    if (exc[t.method] != null)
      exc[t.method] = Math.max(0, +(exc[t.method] - t.amt - (t.inc || []).reduce((a, x) => a + x.amt, 0)).toFixed(2));
  }
  if (t.method === 'bae') cap.baeLast = Y1;
  if (t.method === 'ntmle' || t.method === 'bae') cap.hardCap = 'AP1';
  if (t.method === 'tpmle' && cap.hardCap !== 'AP1' && apronRules(g)) cap.hardCap = 'AP2'; // the classic taxpayer mid-level doesn't hard-cap
  if (t.method === 'dpe') cap.dpe = null;
  cap.exc = exc;
  box.cap[tid] = cap;
  const T = s.teams[tid],
    cu = callUpNote(g, s, p, tid);
  const txt = T.region + ' ' + T.name + ' signed ' + p.name + ' · ' + describe(g, t, p) + cu;
  addTx(g, s, p, { k: 'sign', tid, text: (stays ? 'Re-signed' : 'Signed') + ' · ' + describe(g, t, p) + cu });
  return txt;
}
function describe(g: Game, t: Terms, p: any) {
  const lab: Record<string, string> = {
    god: 'God Mode',
    std: 'contract',
    cap: 'cap space',
    bird: 'Bird rights',
    ntmle: 'non-taxpayer mid-level',
    tpmle: 'taxpayer mid-level',
    room: 'room exception',
    bae: 'bi-annual exception',
    min: 'minimum',
    twoWay: 'two-way contract',
    ex10: 'Exhibit 10',
    tenDay: '10-day contract',
    hardship: 'hardship exception',
    dpe: 'disabled player exception',
    offer: 'offer sheet',
    rookie: 'rookie scale',
  };
  return (
    (t.method === 'twoWay' || t.method === 'tenDay' || t.method === 'ex10'
      ? ''
      : '$' + t.amt.toFixed(2) + 'M × ' + t.years + ' yr' + (t.years === 1 ? '' : 's') + ' through ' + p.exp + ' ') +
    '(' +
    (lab[t.method] || t.method) +
    ')' +
    (p.opt ? ', ' + p.opt.kind + ' option' : '')
  );
}

// Can this signing go through? (Validates against the CBA methods.) God Mode too: only its Force Sign
// (forceSignBlock) skips the salary cap.
export function validateSigning(g: Game, s: any, tid: number, p: any, t: Terms): { ok: boolean; why?: string; m?: Method } {
  if ((s.offerSheets || []).some(x => x.from === tid))
    return { ok: false, why: 'Resolve your outstanding offer sheet before committing more salary.' };
  if (p.rfa && p.rfa.tid !== tid && t.years - (t.opt ? 1 : 0) < 2)
    return { ok: false, why: 'An offer sheet requires at least two seasons excluding an option season.' };
  const m = signingMethods(g, s, tid, p).find(x => x.key === t.method);
  if (!m) return { ok: false, why: 'That signing method isn’t available.' };
  if (!m.ok) return { ok: false, why: m.why || 'Not available', m };
  if (t.amt > m.maxFirst + 0.005)
    return { ok: false, why: m.label + ' allows at most ' + m.maxFirst.toFixed(2) + 'M in the first year.', m };
  const likely = (t.inc || []).filter(x => x.likely).reduce((a, x) => a + x.amt, 0),
    unlikely = (t.inc || []).filter(x => !x.likely).reduce((a, x) => a + x.amt, 0);
  if ((t.inc || []).some(x => !Number.isFinite(x.amt) || x.amt < 0)) return { ok: false, why: 'Invalid incentive amount.' };
  if (unlikely > (t.amt - likely) * 0.15 + 0.005) return { ok: false, why: 'Unlikely bonuses cannot exceed 15% of regular salary.' };
  if (t.amt + unlikely > m.maxFirst + 0.005) return { ok: false, why: 'First-year salary plus all bonuses must fit the signing limit.' };
  if (t.inc?.length && ['min', 'twoWay', 'ex10', 'tenDay', 'hardship'].includes(t.method))
    return { ok: false, why: 'This contract cannot contain performance bonuses.' };
  const minS = numsForSeason(g, firstSeason(g, s)).min(yosForSeason(g, p, firstSeason(g, s)));
  if (!['twoWay', 'tenDay', 'hardship'].includes(t.method) && t.amt - likely < minS - 0.005)
    return {
      ok: false,
      why: 'Below his minimum salary (' + minS.toFixed(2) + 'M for ' + yosForContract(g, p, s) + ' years of service).',
      m,
    };
  if (m.maxYears > 0 && (t.years < 1 || t.years > m.maxYears))
    return {
      ok: false,
      why: m.label + ' allows 1–' + m.maxYears + ' years' + (m.maxYears < 4 && p.age >= 35 ? ' (over-38 rule)' : '') + '.',
      m,
    };
  if (t.method === 'bird' && birdOf(p, tid) === 'early' && t.years < 2)
    return { ok: false, why: 'Early Bird contracts must be at least 2 years.', m };
  if (t.ntc && !(yosForContract(g, p, s) >= 8 && t.method === 'bird' && (p.yrsWith || 0) >= 4))
    return { ok: false, why: 'No-trade clauses need 8+ years of service and 4+ years with your team (re-signing with Bird rights).', m };
  if (t.kicker && (t.kicker < 0 || t.kicker > 0.15)) return { ok: false, why: 'Trade kickers are 0–15%.', m };
  // Hard cap after signing.
  const cs = capState(s, tid),
    N = nums(g),
    after = apronSalary(g, s, tid) + (t.method === 'twoWay' ? 0 : t.amt + unlikely),
    hc = m.hardCap || cs.hardCap;
  if (hc === 'AP1' && after > N.AP1)
    return { ok: false, why: 'This would put you over ' + capLineName(g, 'AP1') + ', where you’re hard-capped.', m };
  if (hc === 'AP2' && after > N.AP2)
    return { ok: false, why: 'This would put you over ' + capLineName(g, 'AP2') + ', where you’re hard-capped.', m };
  return { ok: true, m };
}

// The signing methods that spend cap room or an exception (God Mode's Force Sign turns one he can't use
// into a plain God Mode contract).
export const CAP_METHODS = ['cap', 'room', 'ntmle', 'tpmle', 'bae', 'bird', 'min', 'dpe', 'std'];

// How an AI team would sign a player now (or null).
// How far over his ask a team under the salary floor will go on a multi-year deal: half again, and no more than
// $8M over it. On a one-year deal it can go to floorOverpay1 (aiTerms, cbaFlow.ts floorSigning).
export const floorOverpay = (ask: number) => Math.min(ask * 1.5, ask + 8);
// On a one-year deal a team under the floor goes further, but a bench player's price stays a bench player's: twice
// his ask, at most $12M over it (2026-10-22: it was up to the whole gap).
export const floorOverpay1 = (ask: number) => Math.min(ask * 2, ask + 12);
export const CONTEND_PREM = 1.25,
  CONTEND_PREM_BIRD = 1.1;
export function aiTerms(g: Game, s: any, tid: number, p: any): Terms | null {
  const N = numsForSeason(g, firstSeason(g, s)),
    yos = yosForSeason(g, p, firstSeason(g, s)),
    minS = N.min(yos),
    ask = Math.max(minS, p.ask || minS),
    yrs = Math.min(prefYears(p), 4),
    minYrs = p.age <= 23 || yrs > 2 ? Math.min(2, yrs) : 1; // minimum deals are almost always one year; who wants three or more takes two
  const ms = signingMethods(g, s, tid, p).filter(m => m.ok && !['twoWay', 'ex10', 'tenDay', 'hardship', 'offer'].includes(m.key));
  const room = capRoom(g, s, tid);
  const pick = (k: string) => ms.find(m => m.key === k);
  // A contender pays to compete (2026-11-08): for a player who'd be in its top eight it offers CONTEND_PREM over his ask
  // (its own free agents CONTEND_PREM_BIRD), within what the method allows, rather than lose him to a team with room.
  const top8 = (s.rosters[tid] || []).map((id: number) => g.db.P[id]?.ovr ?? 0).sort((a: number, b: number) => b - a)[7] ?? 0,
    contend = p.ovr >= top8 && (g.strategies(s.teams, s, true) as any)[tid] === 'contend';
  const prem = (lim: number, f: number) => (contend ? +Math.max(ask, Math.min(lim, ask * f)).toFixed(2) : ask);
  if (pick('bird') && ask <= pick('bird')!.maxFirst)
    return { method: 'bird', amt: prem(pick('bird')!.maxFirst, CONTEND_PREM_BIRD), years: Math.min(yrs + 1, pick('bird')!.maxYears) };
  // Easy contracts: one plain deal under the ceiling (own free agents with a little more loyalty pay), else the minimum.
  if (easyK(g)) {
    const m = pick('std'),
      own = p.birdTid === tid;
    if (m && ask <= m.maxFirst) {
      const gap0 = N.FLOOR - teamSalary(g, s, tid),
        fl = gap0 > ask && p.ovr >= 45 ? +Math.max(ask, Math.min(m.maxFirst, N.max(yos), gap0, floorOverpay1(ask))).toFixed(2) : ask,
        amt = Math.max(fl, prem(m.maxFirst, own ? CONTEND_PREM_BIRD : CONTEND_PREM));
      return { method: 'std', amt, years: Math.min(amt > floorOverpay(ask) ? 1 : amt > ask * 1.5 ? 2 : own ? yrs + 1 : yrs, m.maxYears) };
    }
    if (ask <= minS * 1.25 && pick('min')) return { method: 'min', amt: minS, years: minYrs };
    return null;
  }
  const gap = N.FLOOR - teamSalary(g, s, tid),
    min: Terms | null = ask <= minS * 1.25 && pick('min') ? { method: 'min', amt: minS, years: minYrs } : null;
  // A minimum player gets the minimum: cap room or an exception spent on him is gone for somebody better, and the mid-level and the
  // bi-annual exception hard-cap the team (2026-12-27: 2–6 teams a summer were hard-capped for a $2–3M player). A team under the
  // salary floor still pays him more (below).
  if (min && !(gap > ask && p.ovr >= 45)) return min;
  // A team under the salary floor pays over market value to get closer to it (shorter deals) instead of paying
  // the shortfall at season's end, within what the method allows. The rest of the gap is for trades
  // (tradeLogic.ts floorTradeIdea).
  // 2026-10-22: past floorOverpay only on a one-year deal, and then up to floorOverpay1 (real teams under the floor
  // overpay a vet for one season rather than hand the shortfall back).
  const floorPay = (lim: number) =>
    gap > ask && p.ovr >= 45 ? +Math.max(ask, Math.min(lim, N.max(yos), gap, floorOverpay1(ask))).toFixed(2) : ask;
  const yrsFor = (amt: number, maxY: number) => Math.min(amt > floorOverpay(ask) ? 1 : amt > ask * 1.5 ? 2 : yrs, maxY);
  if (room >= ask && pick('cap')) {
    const amt = Math.max(floorPay(room), prem(room, CONTEND_PREM));
    return { method: 'cap', amt, years: yrsFor(amt, 4) };
  }
  for (const k of ['ntmle', 'tpmle', 'bae', 'room']) {
    const m = pick(k);
    if (m && ask <= m.maxFirst) {
      const amt = Math.max(floorPay(m.maxFirst), prem(m.maxFirst, CONTEND_PREM));
      return { method: k, amt, years: yrsFor(amt, m.maxYears) };
    }
  }
  return min;
}

// Waive a player. 'waive': remaining guaranteed salary stays on the cap as dead money in the
// seasons it was due; 'stretch': spread over twice the remaining years plus one; 'buyout': he
// gives back part of what he's owed first. A team under the cap may claim him off waivers.
export function waivePlayer(
  g: Game,
  s: any,
  box: { rosters: any; fa: number[]; cap: any },
  tid: number,
  p: any,
  mode: 'waive' | 'stretch' | 'buyout' = 'waive',
  giveBack = 0,
  allowClaim = true,
) {
  const T = s.teams[tid],
    lines: string[] = [];
  const amts = deadSchedule(g, s, p, mode === 'stretch', mode === 'buyout' ? giveBack : 0);
  box.rosters[tid] = (box.rosters[tid] || []).filter(x => x !== p.id);
  const cap = { ...(box.cap[tid] || {}) };
  // Waiver claim: an AI team with room for the whole contract takes it over (no dead money), the worst record first.
  const worst = worstFirst(g, s),
    claimant =
      allowClaim &&
      s.teams
        .filter(
          t =>
            t.tid !== tid &&
            !g.isUser(s, t.tid) &&
            (p.ctype !== 'twoWay' || twoWayIds(g, box.rosters[t.tid] || []).length < TWO_WAY_MAX) &&
            stdIds(g, box.rosters[t.tid] || []).length < seasonMax(s) &&
            capRoom(g, { ...s, rosters: box.rosters }, t.tid) >= p.amt &&
            p.ovr >= 48 &&
            mode !== 'buyout',
        )
        .sort((a, b) => worst(a.tid, b.tid))[0],
    claimed = !!claimant && Math.random() < 0.5 && p.ctype !== 'tenDay';
  if (claimed) {
    box.rosters[claimant.tid] = [...box.rosters[claimant.tid], p.id];
    p.yrsWith = 0;
    lines.push(claimant.region + ' ' + claimant.name + ' claimed ' + p.name + ' off waivers from ' + T.abbr + ' (contract and all).');
  } else {
    const total = Object.values(amts).reduce((a: number, b: any) => a + b, 0) as number;
    if (total > 0) cap.dead = [...(cap.dead || []), { pid: p.id, name: p.name, amts, mode, season: g.Y }];
    box.fa.push(p.id);
    p.waived = { season: g.Y, day: s.day, prevAmt: p.amt, tid };
    p.lastTid = tid;
    if (p.ctype === 'ex10') p.wasEx10 = true;
    delete p.ext;
    delete p.extNoTrade;
    delete p.pay;
    p.ask = Math.max(nums(g).min(yosForContract(g, p, s)), +(g.fair(p.ovr) * 0.8).toFixed(2));
    p.birdTid = null;
    p.yrsWith = 0;
    p.ctype = 'standard';
    delete p.opt;
    delete p.tenDay;
    delete p.twoWay;
    delete p.capOverride;
    p.kicker = 0;
    p.ntc = false;
    p.inc = [];
    lines.push(
      T.region +
        ' ' +
        T.name +
        (mode === 'buyout' ? ' bought out ' : ' waived ') +
        p.name +
        (total > 0
          ? ' · ' +
            total.toFixed(2) +
            'M dead money' +
            (mode === 'stretch' ? ' stretched over ' + Object.keys(amts).length + ' seasons' : '')
          : ''),
    );
  }
  box.cap[tid] = cap;
  addTx(g, s, p, { k: 'waive', tid, ...(claimed ? { to: claimant.tid } : {}), text: lines[0] });
  return lines;
}

// Players waived during the season (buyout market): teams over the 1st apron can't sign
// anyone whose pre-waiver salary exceeded the non-taxpayer mid-level. An apron rule (2023 CBA) only.
export function buyoutBlocked(g: Game, s: any, tid: number, p: any) {
  const N = nums(g);
  return (
    rulesOf(s) === 'aprons' &&
    s.phase === 'regular' &&
    p.waived?.season === g.Y &&
    p.waived.prevAmt > N.NTMLE &&
    teamSalary(g, s, tid) > N.AP1
  );
}

export { DAY, exceptionsOf };
