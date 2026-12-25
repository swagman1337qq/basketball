// The CBA through the league year: signings and releases for the user, the offseason
// (options, qualifying offers, restricted free agency and offer sheets, re-signings),
// AI free agency, draftee contracts, the in-season tick (10-days, hardship, two-way games,
// disabled player exceptions) and the cap side of trades (TPEs, trade kickers).
import type { Game } from './Game';
import { exerciseOption, pickCut } from './rosterAI';
import { addTx, recordPick } from './txlog';
import {
  apronSalary,
  signingMethods,
  birdOf,
  capRoom,
  capState,
  checkTrade,
  DAY,
  freshExceptions,
  maxFor,
  nums,
  contractSeason,
  yosForSeason,
  numsForSeason,
  newExtension,
  extensionRules,
  validateExtension,
  extensionFirst,
  yosForContract,
  qoEligible,
  qoFor,
  rookieDeal,
  rosterMax,
  rosterMin,
  seasonMax,
  campMax,
  stamp,
  stdIds,
  teamSalary,
  tradePlan,
  kickerBump,
  capLineName,
  TWO_WAY_MAX,
  twoWayIds,
  yosOf,
  easyK,
  barredFrom,
  BARRED,
} from './cba';
import { inRound } from './pickRules';
import {
  acceptance,
  CONTEND_PREM_BIRD,
  aiTerms,
  applySigning,
  floorOverpay1,
  buyoutBlocked,
  CAP_METHODS,
  prefYears,
  validateSigning,
  waivePlayer,
  type Terms,
} from './contracts';
import { adjustGames } from './overseas';
import { affiliateOf } from './gleague';
import { fmtMoney as money } from './capModel';
import { addNotice } from './preFA';
import { agingEdge, agingLoss } from './agingOutlook';

type Box = { rosters: any; fa: number[]; overseas: number[]; cap: any };
const boxOf = (s: any): Box => ({
  rosters: { ...s.rosters },
  fa: s.fa.slice(),
  overseas: (s.overseas || []).slice(),
  cap: { ...(s.cap || {}) },
});
const shuffle = (a: any[]): any[] =>
  a
    .map(x => [Math.random(), x])
    .sort((x, y) => x[0] - y[0])
    .map(x => x[1]);

// Per-team log lines for managed clubs, folded into one state patch.
export function clubLogs(g: Game, s: any, by: Record<number, string[]>, day = s.day) {
  let clubs = { ...(s.clubs || {}) },
    top: any = {};
  Object.keys(by).forEach(k => {
    const t = +k,
      lines = by[t];
    if (!lines?.length || !g.isUser(s, t)) return;
    const st = { ...s, ...top, clubs },
      c = g.clubOf(st, t),
      pt = g.clubPatch(
        st,
        t,
        {
          log: [
            ...lines
              .slice()
              .reverse()
              .map(text => ({ date: g.fmtS(day), day, text })),
            ...((c && c.log) || []),
          ],
        },
        clubs,
      );
    if (pt.clubs) clubs = pt.clubs;
    else top = { ...top, ...pt };
  });
  return { ...top, clubs };
}

// What a free agent asks for: market value, his motivation, and never below his minimum.
// A free agent's asking price: what his overall is worth, less as he ages past 30 (teams pay
// for the years ahead, not the ones behind), nudged by his mood, and never above the max his
// years of service allow (25% / 30% / 35% of the cap) or below his minimum.
// What age takes off a contract (2026-10-18: from 30, 9% a year, was 7% from 31): 30: 0.91 · 31: 0.82 · 32: 0.73 · 34: 0.55.
// A star (priced like a top-15 player, base 66+) loses half as much: teams still pay the great ones into their thirties.
export const ageAskF = (age: number, base = 0) => {
  const f = age <= 29 ? 1 : Math.max(0.5, 1 - 0.09 * (age - 29));
  return base >= 66 ? 1 - (1 - f) / 2 : f;
};
// 2026-10-22: a star asks for the max. A player whose price is within MAX_SNAP (STAR_SNAP for a top-30 player) of the max his years of service
// allow asks for the max itself (as real stars sign for the full max, not 97% of it), and one priced at that
// level takes no age discount until 33 (teams pay the great ones into their thirties).
// A top-30 player (priced like one: Game.priceOvr STAR_B or more, about the 30th-best in a typical league) asks
// for the max from further down, within STAR_SNAP of it: real teams don't haggle their best players down to 80%.
export const MAX_SNAP = 0.9,
  STAR_SNAP = 0.75,
  STAR_B = 63;
export const snapAt = (b?: number) => (b != null && b >= STAR_B ? STAR_SNAP : MAX_SNAP);
export const snapMax = (amt: number, mx: number, b?: number) => (amt >= snapAt(b) * mx ? mx : amt);
// Young players are paid for what they'll become (2026-11-08): at 25 or younger a player is priced halfway to the level
// he's expected to reach (up to 6 points of the league's read of his potential: half the room at 22 and under, 35% at
// 23–24, 20% at 25), as AI extensions already were. Teams pay young players to grow into their deals, as NBA teams do.
export function pricedLevel(p: any) {
  const age = p.age ?? 27;
  if (age > 25) return p.ovr;
  const k = age <= 22 ? 0.5 : age <= 24 ? 0.35 : 0.2,
    proj = p.ovr + Math.min(6, Math.max(0, (p.pot ?? p.ovr) - p.ovr) * k);
  return (p.ovr + proj) / 2;
}
export function askOf(g: Game, p: any) {
  const N = numsForSeason(g, contractSeason(g)),
    yos = yosForSeason(g, p, contractSeason(g)),
    minS = N.min(yos),
    mx = N.max(yos),
    age = p.age ?? 27,
    lvl = pricedLevel(p),
    raw = g.fair(lvl);
  const b = g.priceOvr(lvl),
    af = raw >= snapAt(b) * mx && age <= 33 ? 1 : ageAskF(age, b) * (age >= 30 ? agingEdge(g, p, 0.04, 0.85, 1.15) : 1); // a veteran who'll hold up asks more (agingOutlook.ts)
  return +Math.max(minS, Math.min(mx, snapMax(raw * af * (p.mood === 'Eager' ? 0.9 : p.mood === 'Reluctant' ? 1.15 : 1), mx, b))).toFixed(
    2,
  );
}
// A star can discount his market, but not decay into an exception-level bargain.
// Rechecking today's value also lets aging players' demands come down normally.
export function askingFloor(g: Game, p: any) {
  if (g.priceOvr(p.ovr) < STAR_B) return 0;
  const current = askOf(g, p);
  return Math.max(current * 0.85, Math.min(p.ask0 ?? current, current) * 0.95);
}
// Players abroad (2026-10-28). What one asks to come over: about 45% of what an NBA free agent of his rating and
// age asks (he's unproven here, and clubs over there pay less), at most the non-taxpayer mid-level; at about 50
// overall or below he takes the minimum (or a two-way, with under 4 years of NBA service). Refreshed every summer.
// His club's buyout is separate (overseas.ts).
export function overseasAsk(g: Game, p: any) {
  const N = nums(g),
    minS = N.min(yosForContract(g, p));
  return p.ovr <= 50 ? minS : +Math.max(minS, Math.min(N.NTMLE, askOf(g, p) * 0.45)).toFixed(2);
}
// The pool abroad, once per league (a new one, or an older save): NBA service counts NBA seasons only (one who never
// played here has none), and about 60% of those who never played here went undrafted. Then everyone's price.
export function settleAbroad(g: Game, ids: number[], first: boolean) {
  ids.forEach(id => {
    const p = g.db.P[id];
    if (!p?.r || p.retired) return;
    if (first && !(p.stats || []).length && !p.draftTid) {
      p.yos0 = 0;
      const u = ((Math.imul(p.id, 2654435761) ^ 0x0b5ea5) >>> 0) / 4294967296;
      if (p.dr && u < 0.6) {
        p.dr = null;
        p.undrafted = p.draft;
      }
    }
    p.ask = overseasAsk(g, p);
  });
}
// 2026-10-22: a contender keeps its best players. Re-signing one of its top three (Bird rights), a contending
// team goes past its owner's usual ceiling, up to the second apron (how most NBA teams end up in the tax).
// Any team keeps its franchise player: one of its two best, priced like a top-30 player (STAR_B), up to the
// first apron.
export function keepStarLimit(g: Game, s: any, rosters: any, tid: number, p: any, strat: Record<number, string>) {
  const top = (rosters[tid] || [])
      .map((x: number) => g.db.P[x])
      .filter(Boolean)
      .sort((a: any, b: any) => b.ovr - a.ovr),
    N = nums(g);
  const inTop = (n: number) => top.slice(0, n).some((q: any) => q.id === p.id) || top.length < n || p.ovr >= top[n - 1].ovr;
  if (strat[tid] === 'contend' && inTop(3) && !g.taxWeary(s, tid)) return N.AP2; // not for a repeat taxpayer (Game.taxWeary)
  return inTop(2) && g.priceOvr(p.ovr) >= STAR_B ? N.AP1 : 0;
}

// AI teams keep their own rotation (2026-11-08): a top-eight player whose deal runs out is kept KEEP_ROT of the time (was 0.5,
// as for the end of the bench), a restricted free agent 0.8 (was 0.75), within the owner's limit. With the middle priced near
// market (Game.MID_DISC) this is how NBA payrolls go over the cap: Bird rights on the players a team already has.
export const KEEP_ROT = 0.75;
// Stars decide whether to stay (2026-11-08). An AI team's star (priced like a top-30 player, STAR_B) used to stay whenever
// his team wanted him (95% when his deal ran out, and extensions he never turned down), so cores that grew up together
// never broke up: top-30 players changed teams in 0.7% of seasons (NBA: several a year), and the best roster's lead
// grew season after season (70-win teams in a quarter of long-league seasons). Now he decides once per contract,
// before his first extension window: stay (he extends or re-signs as before) or test free agency, if another team has
// the room to pay him (openFreeAgency); his old team can't bid for two weeks (aiFreeAgencyDay). Restricted free agents
// are left out (their team can match).
export function stayChance(g: Game, s: any, tid: number, p: any): number {
  const T = s.teams[tid],
    mot = p.pers?.mot,
    strat = g.strategies(s.teams, s, true)[tid];
  const rank = (s.rosters[tid] || [])
    .map((x: number) => g.db.P[x])
    .filter(Boolean)
    .sort((a: any, b: any) => b.ovr - a.ovr)
    .findIndex((q: any) => q.id === p.id);
  let c = 0.62;
  if (mot === 'Loyalty') c += 0.25;
  if (mot === 'Winning') c += strat === 'contend' ? 0.15 : strat === 'rebuild' ? -0.3 : -0.1;
  if (mot === 'Money') c -= 0.1; // he wants to see what the market pays
  if (mot === 'Fame') c += ((T?.mkt ?? 1) - 1) * 0.6; // a big market keeps him, a small one doesn't
  if (rank >= 2 && (mot === 'Playing time' || p.pers?.alpha || p.pers?.touches)) c -= 0.25; // a third option who wants his own team
  if ((p.yrsWith || 0) >= 7) c += 0.1;
  if ((p.age ?? 27) >= 32) c += 0.1;
  if (p.rookieScale) c += 0.2; // young stars mostly sign their first big extension
  return Math.max(0.15, Math.min(0.95, c));
}
// Decided once per contract (keyed on the season it ends), so the extension windows and the summer it runs out agree.
export function starStays(g: Game, s: any, tid: number, p: any, exp: number = p.exp): boolean {
  if (p.stay?.tid === tid && p.stay.exp === exp) return !!p.stay.v;
  const v = Math.random() < stayChance(g, s, tid, p);
  p.stay = { tid, exp, v };
  return v;
}
const isStar = (g: Game, p: any) => g.priceOvr(p.ovr) >= STAR_B;

// Default terms for the signing dialog: the first method that works, his asking price (within
// the method's limit) and the years he prefers.
export function defaultTerms(g: Game, s: any, tid: number, p: any, methods: any[]): Terms {
  const m = methods.find(x => x.ok) || methods[0],
    ask = s.me === tid ? g.askFor(p, s) : p.ask;
  if (!m) return { method: 'min', amt: nums(g).min(yosForContract(g, p)), years: 1 };
  const amt =
    m.key === 'twoWay' || m.key === 'tenDay' || m.key === 'hardship' || m.key === 'ex10' || m.key === 'min'
      ? m.maxFirst
      : +Math.max(m.minFirst || 0, Math.min(m.maxFirst, ask)).toFixed(2);
  const years = m.maxYears <= 0 ? 0 : Math.max(m.key === 'bird' && birdOf(p, tid) === 'early' ? 2 : 1, Math.min(m.maxYears, prefYears(p)));
  return { method: m.key, amt, years };
}

// ── The user signs a player (from the signing dialog in s.dialog) ────────────────────
// Every rule applies, God Mode included. force: God Mode's Force Sign, the one way past the salary cap,
// the roster limit and an overseas club's buyout clause (his club gets its asking price): he signs. A cap
// method he couldn't use becomes a plain God Mode contract, so no exception is spent and no hard cap is
// triggered. Over the roster limit, you can't play a game until you're back under it (Game.canPlay).
export function userSign(g: Game, force = false) {
  g.setState(s => {
    const dg = s.dialog;
    if (!dg || dg.type !== 'sign') return null;
    const P = g.db.P,
      p = P[dg.pid],
      tid = s.me,
      T = s.teams,
      N = nums(g);
    const t: Terms = {
      method: dg.method,
      amt: +dg.amt,
      years: +dg.years,
      opt: dg.opt || null,
      kicker: +(dg.kicker || 0) / 100,
      ntc: !!dg.ntc,
      inc: (dg.inc || []).map(x => ({ ...x })),
    };
    const err = (why: string) => ({ dialog: { ...dg, err: why } });
    if (force) {
      if (!s.god) return null;
      const likely = t.inc!.filter(x => x.likely).reduce((a, x) => a + x.amt, 0);
      if (CAP_METHODS.includes(t.method) && !validateSigning(g, s, tid, p, { ...t, amt: t.amt + likely }).ok) t.method = 'god';
    } else {
      if (p.abroad && p.abroad.clause === 'Buyout')
        return err('His club holds a buyout clause: agree a buyout on the Overseas screen first.');
      if (buyoutBlocked(g, s, tid, p))
        return err(
          'Above the 1st apron you can’t sign a player waived this season whose salary was over the mid-level (' + N.NTMLE + 'M).',
        );
      const likely = t.inc!.filter(x => x.likely).reduce((a, x) => a + x.amt, 0);
      const v = validateSigning(g, s, tid, p, { ...t, amt: t.amt + likely });
      if (!v.ok) return err(v.why!);
      const val = t.amt + t.inc!.reduce((a, x) => a + x.amt * (x.likely ? 1 : 0.6), 0);
      const acc = acceptance(g, s, tid, p, { ...t, amt: val });
      if (!acc.ok)
        return {
          dialog: null,
          offered: { ...(s.offered || {}), [p.id]: { season: g.Y, day: s.day, amt: t.amt, years: t.years } },
          notices: addNotice(s, {
            tone: 'bad',
            title: 'Declined: ' + p.name,
            lines: [
              p.name +
                ' turned down your offer (' +
                money(t.amt) +
                ' × ' +
                t.years +
                ' year' +
                (t.years === 1 ? '' : 's') +
                '). His camp: “' +
                acc.why +
                '”',
              'He’s still a free agent: you can make a better offer, and you’ll hear about it if he signs somewhere else.',
            ],
            pids: [p.id],
          }),
          log: g.logEntry(s, p.name + ' turned down your offer (' + money(t.amt) + ' × ' + t.years + ')'),
        };
    }
    if (p.rfa && p.rfa.tid !== tid) t.raise = vRaise(g, s, tid, p, t.method);
    const box = boxOf(s);
    let lgLog = s.lgLog,
      log = s.log,
      offerSheets = s.offerSheets || [];
    // Offer sheet to another team's restricted free agent: they decide right away.
    if (p.rfa && p.rfa.tid !== tid) {
      const orig = p.rfa.tid;
      if (!g.isUser(s, orig) && aiMatches(g, s, orig, p, t)) {
        const line = applySigning(g, s, box, orig, p, { ...t, method: 'bird' });
        return {
          dialog: null,
          ...unbox(box),
          lgLog: [
            { day: s.day, type: 'Signing', teams: T[orig].abbr, pids: [p.id], text: line + ' (matched ' + T[tid].abbr + '’s offer sheet)' },
            ...lgLog,
          ],
          log: g.logEntry(s, T[orig].region + ' matched your offer sheet for ' + p.name + '. He stays there.'),
          notices: addNotice(s, {
            tone: 'bad',
            title: T[orig].region + ' matched your offer sheet',
            lines: [
              p.name +
                ' stays with the ' +
                T[orig].region +
                ' ' +
                T[orig].name +
                ' on your terms: ' +
                money(t.amt) +
                ' × ' +
                t.years +
                ' year' +
                (t.years === 1 ? '' : 's') +
                '.',
              'He didn’t sign with you; nothing changes on your cap.',
            ],
            pids: [p.id],
          }),
        };
      }
      if (g.isUser(s, orig)) {
        offerSheets = [...offerSheets, { id: 'os' + p.id + '-' + s.day, pid: p.id, from: tid, to: orig, terms: t, day: s.day }];
        box.fa = box.fa.filter(x => x !== p.id);
        return {
          dialog: null,
          fa: box.fa,
          offerSheets,
          log: g.logEntry(s, 'Signed ' + p.name + ' to an offer sheet; ' + T[orig].abbr + ' (also yours) must match or decline'),
          notices: addNotice(s, {
            tone: 'info',
            title: 'Offer sheet signed',
            lines: [p.name + ' signed your offer sheet. ' + T[orig].abbr + ' (also yours) has to match or decline it on the Cap sheet.'],
            pids: [p.id],
          }),
        };
      }
    }
    const sheet = p.rfa && p.rfa.tid !== tid ? T[p.rfa.tid] : null; // he had an offer sheet the other team declined to match
    let cash = 0;
    const boughtOut =
      force && p.abroad?.clause === 'Buyout'
        ? p.abroad.club + ' got its asking price for him: a ' + money(p.abroad.fee) + ' buyout (Force Sign).'
        : '';
    if (p.abroad) {
      // NBA out clause: the fee is cash, and anything above $0.85M counts on the cap this season
      cash = p.abroad.fee;
      const over = Math.max(0, p.abroad.fee - 0.85);
      if (over > 0) {
        const c = { ...(box.cap[tid] || {}) };
        c.dead = [
          ...(c.dead || []),
          {
            pid: p.id,
            name: p.name + ' (buyout above the allowance)',
            amts: { [g.Y + (['fa', 'draft', 'lottery'].includes(s.phase) ? 1 : 0)]: +over.toFixed(2) },
            mode: 'buyout',
            season: g.Y,
          },
        ];
        box.cap[tid] = c;
      }
      p.adjust = adjustGames(p);
      p.overseasArc = {
        ...(p.overseasArc || {}),
        back: g.Y,
        club: p.abroad.club,
        lg: p.abroad.lg,
        line: p.abroad.pts + ' pts · ' + p.abroad.reb + ' reb · ' + p.abroad.ast + ' ast',
        conf: Math.round(p.conf ?? 50),
      };
      delete p.abroad;
    }
    const line = applySigning(g, s, box, tid, p, t);
    lgLog = [{ day: s.day, type: 'Signing', teams: T[tid].abbr, pids: [p.id], text: line }, ...lgLog];
    log = g.logEntry(
      s,
      line.replace(T[tid].region + ' ' + T[tid].name + ' signed', 'Signed') +
        (t.inc!.length ? ' + ' + t.inc!.reduce((a, x) => a + x.amt, 0).toFixed(2) + 'M in incentives' : ''),
    );
    const offered = { ...(s.offered || {}) };
    delete offered[p.id];
    const ids2 = box.rosters[tid],
      over = stdIds(g, ids2).length > rosterMax(s) || twoWayIds(g, ids2).length > TWO_WAY_MAX;
    const overLine = [
      ...(boughtOut ? [boughtOut] : []),
      ...(over
        ? [
            'You’re over the roster limit (' +
              stdIds(g, ids2).length +
              ' standard of ' +
              rosterMax(s) +
              ', ' +
              twoWayIds(g, ids2).length +
              ' two-way of ' +
              TWO_WAY_MAX +
              '): waive or trade players before your next game.',
          ]
        : []),
    ];
    const notices = addNotice(s, {
      tone: 'good',
      title: 'Signed: ' + p.name,
      lines: [
        ...overLine,
        (sheet ? sheet.region + ' declined to match your offer sheet. ' : '') +
          p.name +
          ' signed with the ' +
          T[tid].region +
          ' ' +
          T[tid].name +
          ': ' +
          money(t.amt) +
          ' × ' +
          t.years +
          ' year' +
          (t.years === 1 ? '' : 's') +
          '.',
      ],
      pids: [p.id],
    });
    return {
      dialog: null,
      ...unbox(box),
      buyoutCash: (s.buyoutCash || 0) + cash,
      lgLog,
      log,
      offered,
      notices,
      news: [g.pressSign(s, p, t.amt, t.inc), ...(s.news || [])],
    };
  });
}
const unbox = (b: Box) => ({ rosters: b.rosters, fa: b.fa, overseas: b.overseas, cap: b.cap });

const vRaise = (g: Game, s: any, tid: number, p: any, method: string) =>
  signingMethods(g, s, tid, p).find(x => x.key === method)?.raise ?? 0.05;

// Would an AI team match an offer sheet for its restricted free agent?
function aiMatches(g: Game, s: any, tid: number, p: any, t: Terms) {
  const N = nums(g),
    after = teamSalary(g, s, tid) + t.amt,
    ceil = g.teamCeiling(s.teams[tid]);
  const worth = g.fair(p.ovr) * (p.age <= 24 ? 1.25 : 1) >= t.amt * 0.9;
  return worth && after <= Math.max(ceil, N.TAX) + (p.ovr >= 60 ? 15 : 0) && after <= N.AP2 && Math.random() < 0.85;
}

// The user answers an offer sheet another team gave one of their restricted free agents.
export function answerOfferSheet(g: Game, id: string, match: boolean) {
  g.setState(s => {
    const os = (s.offerSheets || []).find(x => x.id === id);
    if (!os) return null;
    const P = g.db.P,
      p = P[os.pid],
      T = s.teams,
      box = boxOf(s),
      N = nums(g);
    const hcLine = capState(s, os.to).hardCap;
    if (match && !s.god && hcLine && apronSalary(g, s, os.to) + os.terms.amt > N[hcLine as 'AP1' | 'AP2'])
      return { tMsg: null, offerMsg: 'Matching would break your hard cap.' };
    const tid = match ? os.to : os.from;
    if (!match) {
      const valid = validateSigning(g, { ...s, offerSheets: s.offerSheets.filter(x => x.id !== id) }, tid, p, {
        ...os.terms,
        amt: os.terms.amt + (os.terms.inc || []).filter(x => x.likely).reduce((a, x) => a + x.amt, 0),
      });
      if (!valid.ok) return { offerMsg: valid.why };
    }
    const line = applySigning(g, s, box, tid, p, match ? { ...os.terms, method: 'bird' } : os.terms);
    const text = match
      ? T[os.to].region + ' matched ' + T[os.from].abbr + '’s offer sheet for ' + p.name + ': ' + line.split(' · ')[1]
      : line + ' (' + T[os.to].abbr + ' declined to match)';
    const notices = addNotice(s, {
      tone: match ? 'good' : 'info',
      title: match ? 'Matched: ' + p.name + ' stays' : p.name + ' signed with ' + T[os.from].abbr,
      lines: [
        match
          ? 'You matched ' + T[os.from].abbr + '’s offer sheet: ' + money(os.terms.amt) + ' × ' + os.terms.years + '.'
          : 'You declined to match. He signed with the ' +
            T[os.from].region +
            ' ' +
            T[os.from].name +
            ' (' +
            money(os.terms.amt) +
            ' × ' +
            os.terms.years +
            ').',
      ],
      pids: [p.id],
    });
    return {
      ...unbox(box),
      notices,
      offerSheets: s.offerSheets.filter(x => x.id !== id),
      offerMsg: null,
      lgLog: [{ day: s.day, type: 'Signing', teams: T[tid].abbr, pids: [p.id], text }, ...s.lgLog],
      ...clubLogs(g, s, {
        [os.to]: [match ? 'Matched the offer sheet for ' + p.name : 'Let ' + p.name + ' go to ' + T[os.from].abbr + ' (declined to match)'],
      }),
    };
  });
}

// ── Agent calls ────────────────────────────────────────────────────────────────────
// Your own unrestricted free agents (you hold his Bird rights): before one signs with another team, his
// agent calls you with the offer and what it would take to keep him. How much he wants to stay
// (stayWith): his mood, loyalty, how your team did, the role he'd have, your market for a fame-seeker, an
// offer of yours he turned down. Keen to stay: match the offer and he's yours. Lukewarm: it costs more,
// and the years bend to what he cares about (money, a ring, security, a long deal while he's young).
// Done with you: no call, he just signs (and the agent lets you know).
export function stayWith(g: Game, s: any, tid: number, p: any): { x: number; why: string[] } {
  if (barredFrom(p, tid)) return { x: -1, why: [BARRED] };
  if (p.noResign?.tid === tid && p.noResign.season === g.Y)
    return { x: -1, why: ['He asked for a trade and you kept him. He’s done with you.'] };
  const T = s.teams[tid],
    mot = p.pers?.mot,
    why: string[] = [],
    wp = g.pct(T);
  let x = p.mood === 'Eager' ? 0.35 : p.mood === 'Reluctant' ? -0.3 : 0;
  if (p.mood === 'Eager') why.push('He enjoyed his time with you.');
  else if (p.mood === 'Reluctant') why.push('He wasn’t happy with you last season.');
  if (mot === 'Loyalty') {
    x += 0.35;
    why.push('Loyalty matters to him.');
  }
  x += ((p.pers?.loyalty ?? 50) - 50) / 200 + Math.min(0.2, (p.yrsWith || 0) * 0.05);
  const w = (wp - 0.5) * (mot === 'Winning' ? 1.4 : 0.5);
  x += w;
  if (mot === 'Winning')
    why.push(
      wp >= 0.55
        ? 'He wants to win, and you did (' + T.w + '–' + T.l + ').'
        : 'He wants to win, and your ' + T.w + '–' + T.l + ' season worries him.',
    );
  const P = g.db.P,
    rank = (s.rosters[tid] || [])
      .filter((id: number) => P[id])
      .map((id: number) => P[id].ovr)
      .filter((o: number) => o > p.ovr).length;
  if (mot === 'Playing time') {
    const r = rank < 5 ? 0.25 : rank > 8 ? -0.3 : 0;
    x += r;
    why.push(
      rank < 5
        ? 'He’d be a starter with you, which is what he wants.'
        : rank > 8
          ? 'He wants minutes, and he wouldn’t get many with you.'
          : 'He’d be in your rotation.',
    );
  }
  if (mot === 'Fame') {
    x += (T.mkt - 1) * 0.6;
    why.push(T.mkt >= 1.1 ? 'He likes your big market.' : 'He wants a bigger stage than yours.');
  }
  if (mot === 'Money') why.push('Money is what he cares about most.');
  if (s.offered?.[p.id]) {
    x -= 0.15;
    why.push('He already turned down an offer from you.');
  }
  if (p.pers?.volatile) x -= 0.05;
  return { x: Math.max(-1, Math.min(1, x)), why };
}
export function agentCall(g: Game, s: any, tid: number, from: number, p: any, terms: Terms) {
  const { x, why } = stayWith(g, s, tid, p);
  if (x < -0.3) return null; // he's done with you
  const N = nums(g),
    yos = yosForContract(g, p),
    mot = p.pers?.mot;
  let mult = x >= 0.35 ? 1 : x >= 0 ? 1.06 + (0.35 - x) * 0.3 : 1.17 + -x * 0.45,
    years = terms.years,
    how = '';
  if (x < 0.35) {
    if (mot === 'Money') {
      mult += 0.07;
      how = 'He wants to be paid: more money a year.';
    } else if (mot === 'Winning' && p.age >= 30) {
      years = Math.max(1, years - 1);
      mult += 0.03;
      how = 'He wants a shorter deal, so he can chase a ring elsewhere if this doesn’t work.';
    } else if (p.age >= 31) {
      years = Math.min(5, years + 1);
      how = 'At his age he wants security: an extra year.';
    } else if (p.age <= 25) {
      years = Math.min(5, years + 1);
      mult -= 0.03;
      how = 'He’d take a little less a year for a longer deal.';
    } else how = 'It’ll cost you more than their offer.';
  }
  const amt = +Math.max(N.min(yos), Math.min(N.max(yos), terms.amt * mult)).toFixed(2);
  return {
    id: 'ac' + p.id + '-' + g.Y + '-' + s.day,
    pid: p.id,
    from,
    to: tid,
    day: s.day,
    terms: { ...terms },
    ask: { amt, years },
    stance: x >= 0.35 ? 'match' : x >= 0 ? 'more' : 'much',
    why: [...why, ...(how ? [how] : [])],
  };
}
// The agent's email, for the pop-up and the Mailbox.
export function agentCallNotice(g: Game, s: any, c: any) {
  const p = g.db.P[c.pid],
    T = s.teams,
    F = T[c.from],
    same = c.ask.amt === c.terms.amt && c.ask.years === c.terms.years;
  const lead =
    c.stance === 'match'
      ? 'He’d rather stay with you: match it and he re-signs.'
      : c.stance === 'more'
        ? 'He’s open to coming back, but it’ll take a better deal.'
        : 'He’s leaning toward leaving. Only a clearly better deal keeps him.';
  return {
    tone: 'info' as const,
    title: 'From ' + p.name + '’s agent: an offer from the ' + F.region + ' ' + F.name,
    callId: c.id,
    pids: [p.id],
    lines: [
      'The ' +
        F.region +
        ' ' +
        F.name +
        ' offered ' +
        p.name +
        ' ' +
        money(c.terms.amt) +
        ' a year for ' +
        c.terms.years +
        ' year' +
        (c.terms.years === 1 ? '' : 's') +
        '. Before he signs: ' +
        lead,
      ...c.why,
      'To keep him: ' +
        money(c.ask.amt) +
        ' × ' +
        c.ask.years +
        ' year' +
        (c.ask.years === 1 ? '' : 's') +
        (same ? ' (their offer, matched).' : '.'),
      'Answer in the Mailbox, or here. Free agency waits for your answer.',
    ],
  };
}
// The best way you can pay him: his Bird rights first, then room or an exception.
function callMethod(g: Game, s: any, c: any, p: any): { t?: Terms; why?: string } {
  const st = { ...s, fa: s.fa.includes(p.id) ? s.fa : [...s.fa, p.id] };
  let why = '';
  for (const method of easyK(g) ? ['std', 'min'] : ['bird', 'cap', 'room', 'ntmle', 'tpmle', 'bae', 'min']) {
    const t: Terms = { method, amt: c.ask.amt, years: c.ask.years },
      v = validateSigning(g, st, c.to, p, t);
    if (v.ok) return { t };
    if (method === 'bird' || method === 'std') why = v.why || '';
  }
  return { why: why || 'No way to fit his salary.' };
}
export const callFits = (g: Game, s: any, c: any) => !callMethod(g, s, c, g.db.P[c.pid]).why || !!s.god;
export function answerAgentCall(g: Game, id: string, keep: boolean) {
  g.setState(s => {
    const c = (s.agentCalls || []).find((x: any) => x.id === id);
    if (!c) return null;
    const P = g.db.P,
      p = P[c.pid],
      T = s.teams,
      box = boxOf(s),
      F = T[c.from];
    let tid = c.from,
      t: Terms = c.terms;
    if (keep) {
      const m = callMethod(g, s, c, p);
      if (!m.t && !s.god) return { offerMsg: 'You can’t re-sign ' + p.name + ' on those terms: ' + m.why };
      tid = c.to;
      t = m.t || { method: 'bird', amt: c.ask.amt, years: c.ask.years };
    }
    const line = applySigning(g, { ...s, rosters: box.rosters, cap: box.cap }, box, tid, p, t);
    const notices = addNotice(
      s,
      keep
        ? {
            tone: 'good',
            title: 'Re-signed: ' + p.name + ' stays',
            lines: ['You kept him over the offer from the ' + F.region + ' ' + F.name + ': ' + money(t.amt) + ' × ' + t.years + '.'],
            pids: [p.id],
          }
        : {
            tone: 'info',
            title: p.name + ' signed with the ' + F.region + ' ' + F.name,
            lines: ['His agent: “Thanks for the call. He’s taking their offer: ' + money(c.terms.amt) + ' × ' + c.terms.years + '.”'],
            pids: [p.id],
          },
    );
    return {
      ...unbox(box),
      notices,
      agentCalls: s.agentCalls.filter((x: any) => x.id !== id),
      offerMsg: null,
      lgLog: [
        {
          day: s.day,
          type: 'Signing',
          teams: T[tid].abbr,
          pids: [p.id],
          text: line + (keep ? ' (kept him over ' + F.abbr + '’s offer)' : ''),
        },
        ...s.lgLog,
      ],
      ...clubLogs(g, s, {
        [c.to]: [keep ? 'Re-signed ' + p.name + ' over ' + F.abbr + '’s offer' : 'Let ' + p.name + ' sign with ' + F.abbr],
      }),
    };
  });
}

// ── Releases ────────────────────────────────────────────────────────────────────
// How much of what he's owed a player will give back in a buyout: veterans who want to
// join a contender give more; young players and stars give little.
export function buyoutWilling(g: Game, p: any) {
  return Math.max(
    0,
    Math.min(0.3, 0.04 + Math.max(0, p.age - 28) * 0.025 + (p.ovr < 55 ? 0.06 : 0) - (g.priceOvr(p.ovr) >= 65 ? 0.05 : 0)),
  );
}

export function userRelease(g: Game) {
  g.setState(s => {
    const dg = s.dialog;
    if (!dg || dg.type !== 'release') return null;
    const p = g.db.P[dg.pid],
      tid = s.me,
      mode = dg.mode || 'waive',
      give = +(dg.giveBack || 0) / 100;
    if (mode === 'buyout' && give > buyoutWilling(g, p) + 1e-6 && !s.god)
      return { dialog: { ...dg, err: p.name + '’s agent says he’ll give back at most ' + Math.round(buyoutWilling(g, p) * 100) + '%.' } };
    const box = boxOf(s),
      lines = waivePlayer(g, s, box, tid, p, mode, give);
    return {
      dialog: null,
      ...unbox(box),
      tMine: s.tMine.filter(x => x !== p.id),
      lgLog: [...lines.map(text => ({ day: s.day, type: 'Release', teams: s.teams[tid].abbr, pids: [p.id], text })), ...s.lgLog],
      log: g.logEntry(s, lines[0].replace(s.teams[tid].region + ' ' + s.teams[tid].name + ' ', '')),
    };
  });
}

// Contract conversions your own players can take, as the NBA allows them:
//   two-way  → standard (minimum for his service, or his salary if higher; needs a roster spot)
//   Exhibit 10 → two-way (under 4 years of service, 3 per team) or standard now (guaranteed)
//   10-day / hardship → rest of the season (standard minimum through this season)
export type ConvTo = 'twoWay' | 'standard';
export function convOptions(p: any): { to: ConvTo; label: string; short: string; why: string }[] {
  if (p.ctype === 'twoWay')
    return [
      {
        to: 'standard',
        label: 'Convert to a standard contract',
        short: 'Make standard',
        why: 'Pays him the minimum for his years of service (or his current salary, if higher) through the end of his deal; puts him on the 15-man roster and against the cap, makes him playoff-eligible and lets you extend him later. Needs an open roster spot.',
      },
    ];
  if (p.ctype === 'ex10')
    return [
      {
        to: 'twoWay',
        label: 'Convert to a two-way contract',
        short: 'To two-way',
        why: 'Off the 15-man roster and the cap; up to 50 NBA games. Under 4 years of service; up to 3 per team.',
      },
      {
        to: 'standard',
        label: 'Keep him: guarantee a standard contract now',
        short: 'Make standard',
        why: 'Guarantees his minimum deal today instead of waiting for opening night. Needs a spot on the 15-man roster once the season starts.',
      },
    ];
  if (p.ctype === 'tenDay' || p.ctype === 'hardship')
    return [
      {
        to: 'standard',
        label: 'Sign him for the rest of the season',
        short: 'Rest of season',
        why:
          'A standard minimum contract through the end of this season, so he no longer runs out' +
          (p.ctype === 'hardship' ? ' when your injured players return' : ' after 10 days') +
          '. He must fit on the 15-man roster.',
      },
    ];
  return [];
}

export function convertContract(g: Game, pid: number, to: ConvTo) {
  g.setState(s => {
    const P = g.db.P,
      p = P[pid],
      tid = s.me,
      N = nums(g),
      ids = s.rosters[tid] || [];
    if (!ids.includes(pid) || !convOptions(p).some(o => o.to === to)) return null;
    const from = p.ctype,
      what = from === 'tenDay' ? '10-day' : from === 'hardship' ? 'hardship' : from === 'ex10' ? 'Exhibit 10' : 'two-way';
    if (to === 'twoWay') {
      if (yosForContract(g, p) > 3) return { convMsg: p.name + ' has 4+ years of service: not two-way eligible.' };
      if (twoWayIds(g, ids).length >= TWO_WAY_MAX) return { convMsg: 'You already have ' + TWO_WAY_MAX + ' two-way players.' };
      delete p.pay;
      Object.assign(p, { ctype: 'twoWay', amt: N.TWO_WAY, capOverride: 0, twoWay: { tid, games: 0 }, raise: 0 });
      if (p.exp < g.Y) p.exp = g.Y;
    } else {
      const inSeason = ['regular', 'playin', 'playoffs'].includes(s.phase),
        std = stdIds(g, ids).length;
      // A two-way player takes a new spot; a hardship signing sits in a 16th spot that has to go.
      if (
        !s.god &&
        ((from === 'twoWay' && std >= rosterMax(s)) ||
          (from === 'hardship' && std > rosterMax(s)) ||
          (from === 'ex10' && inSeason && std > rosterMax(s)))
      )
        return { convMsg: 'No standard roster spot open (' + rosterMax(s) + '). Waive or trade someone first.' };
      const minS = N.min(yosForContract(g, p)),
        newAmt = from === 'twoWay' ? Math.max(p.amt, minS) : minS,
        cap = capState(s, tid).hardCap;
      const extra = newAmt - (from === 'twoWay' ? 0 : g.capHit(p));
      if (!s.god && extra > 0 && apronSalary(g, s, tid) + extra > (cap === 'AP1' ? N.AP1 : cap === 'AP2' ? N.AP2 : Infinity))
        return { convMsg: 'Converting would break your hard cap.' };
      Object.assign(p, { ctype: 'min', amt: newAmt, raise: 0 });
      delete p.capOverride;
      delete p.pay;
      delete p.twoWay;
      delete p.tenDay;
      if (from === 'tenDay' || from === 'hardship') p.exp = g.Y;
      if (p.exp < g.Y) p.exp = g.Y;
    }
    const txt =
      to === 'twoWay'
        ? 'Converted ' + p.name + ' to a two-way contract'
        : from === 'tenDay' || from === 'hardship'
          ? 'Signed ' + p.name + ' (' + what + ') for the rest of the season'
          : 'Converted ' + p.name + '’s ' + what + ' deal to a standard contract';
    return { convMsg: null, gv: (s.gv || 0) + 1, log: g.logEntry(s, txt) };
  });
}

// ── Draftees ────────────────────────────────────────────────────────────────────
// First-rounders sign the rookie scale (4 years; team options on years 3 and 4).
// Second-rounders sign a two-way deal if there's a slot, else a 2-year minimum, or go unsigned.
export function signDraftee(
  g: Game,
  s: any,
  box: { rosters: any; fa: number[] },
  tid: number,
  p: any,
  pk: { n: number; rd?: number },
  user: boolean,
) {
  const rd = pk.rd || 1,
    n = inRound(s.picks, pk),
    Y = g.Y,
    deal = rookieDeal(g, n, rd),
    N = nums(g);
  Object.assign(p, {
    dr: { rd, pick: n },
    draft: Y,
    yrsWith: 0,
    yos0: 0,
    draftTid: tid,
    rookieTid: tid,
    birdTid: null,
    inc: [],
    kicker: 0,
    ntc: false,
    signed: { season: Y + 1, day: s.day, phase: 'draft', tid, method: 'rookie' },
  });
  delete p.capOverride;
  delete p.opt;
  delete p.pay;
  delete p.leftAsFA;
  recordPick(g, s, p, pk as any, tid);
  if (rd === 1) {
    Object.assign(p, {
      amt: deal.amt,
      exp: Y + 4,
      raise: 0.05,
      ctype: 'rookie',
      rookie: true,
      rookieScale: { pick: n, tid },
      opt: { kind: 'team', season: Y + 3 },
    });
    box.rosters[tid] = [...box.rosters[tid], p.id];
    return 'rookie';
  }
  const ids = box.rosters[tid],
    tw = twoWayIds(g, ids).length,
    std = stdIds(g, ids).length;
  p.rookie = false;
  delete p.rookieScale;
  if (tw < TWO_WAY_MAX && (user || p.ovr < 46 || std >= seasonMax(s))) {
    Object.assign(p, { amt: N.TWO_WAY, capOverride: 0, exp: Y + 2, raise: 0, ctype: 'twoWay', twoWay: { tid, games: 0 } });
    box.rosters[tid] = [...ids, p.id];
    return 'twoWay';
  }
  if (user || std < seasonMax(s)) {
    Object.assign(p, { amt: N.min(0), exp: Y + 2, raise: 0.05, ctype: 'min' });
    box.rosters[tid] = [...ids, p.id];
    return 'min';
  }
  Object.assign(p, { amt: N.min(0), ask: N.min(0), exp: Y + 1, ctype: 'standard' });
  box.fa.push(p.id);
  return 'unsigned';
}

// Your draftees sign on draft night, an AI team's when free agency opens. A team can change hands in between (a new job, God
// Mode, Spectator Mode), so what counts is whether he has signed, not who runs the team now. (Until 2026-12-25 the draftees of
// a team you had left signed twice, and those of a team you had just taken over never did.)
const hasSigned = (g: Game, p: any): boolean => p.signed?.phase === 'draft' && p.signed.season === g.Y + 1;
// A team you take over between the draft and free agency: its draftees sign at once, like your own.
export function signDraftClass(g: Game, s: any, tid: number): Record<number, number[]> {
  const box = { rosters: { ...s.rosters }, fa: [] };
  if (s.phase === 'draft')
    s.picks.forEach((pk: any) => {
      const p = pk.pid ? g.db.P[pk.pid] : null;
      if (p && !p.boycott && !hasSigned(g, p) && g.owner2027(pk.orig, s.assets, pk.rd) === tid) signDraftee(g, s, box, tid, p, pk, true);
    });
  return box.rosters;
}

// ── Offseason: decisions that come due when free agency opens ───────────────────────
export interface Decision {
  pid: number;
  kind: 'teamOpt' | 'qo';
  label: string;
  amt: number;
  def: boolean;
  note: string;
}
// The user's pending decisions for a team (team options for next season, qualifying offers).
export function decisionsFor(g: Game, s: any, tid: number): Decision[] {
  const P = g.db.P,
    Y = g.Y,
    out: Decision[] = [];
  (s.rosters[tid] || []).forEach(id => {
    const p = P[id];
    if (p.opt?.kind === 'team' && p.opt.season === Y + 1 && !p.ext) {
      const sal = g.salAt(p, Y + 1);
      out.push({
        pid: id,
        kind: 'teamOpt',
        label: (p.rookieScale ? 'Rookie-scale ' : '') + 'team option for ' + Y + '–' + String(Y + 1).slice(2),
        amt: sal,
        def: exerciseOption(g, s, tid, p, sal),
        note:
          'Decline and he becomes an unrestricted free agent' +
          (p.rookieScale ? ' (and you can’t pay him more than the option amount to re-sign him)' : '') +
          '.',
      });
    } else if (p.exp === Y && !p.ext && qoEligible(g, p)) {
      const qo = qoFor(g, p);
      out.push({
        pid: id,
        kind: 'qo',
        label: 'Qualifying offer',
        amt: qo,
        def: g.fair(p.ovr) >= qo * 0.8,
        note: 'Extend it and he’s a restricted free agent: you can match any offer sheet. If nobody signs him he can accept the one-year QO.',
      });
    }
  });
  return out;
}
// AI team options (and your default): rosterAI.exerciseOption.

// Free agency opens: draftees sign, extensions start, options are decided, qualifying offers
// go out, AI teams re-sign some of their own free agents with Bird rights, everyone else hits
// the market with Bird rights and cap holds, and each team's exceptions reset.
export function openFreeAgency(g: Game, s: any) {
  let strat0: Record<number, string> | null = null;
  const stratOf = () => (strat0 ??= g.strategies(s.teams, s, true));
  const P = g.db.P,
    Y = g.Y,
    N = nums(g),
    box = boxOf(s),
    by: Record<number, string[]> = {},
    dec = s.decide || {};
  let lgLog = s.lgLog.slice();
  // Returning free agents open each new market at today's value, including
  // those who were unsigned before this summer (not just expired contracts).
  box.fa.forEach(id => {
    const p = P[id];
    if (p && !p.retired) p.ask = p.ask0 = askOf(g, p);
  });
  Object.values(P).forEach((p: any) => {
    if (!p.inc?.length) return;
    p.inc.forEach(x => {
      if (x.nextLikely != null) {
        x.likely = x.nextLikely;
        delete x.nextLikely;
      }
      x.paid = 0;
      if (x.by) x.amt = x.by[Y + 1] || 0; // a real contract's bonus has its own amount each season
    });
    if (p.inc.some(x => x.by && !x.amt)) p.inc = p.inc.filter(x => !x.by || x.amt);
  });
  const letGo: number[] = []; // your expiring players you chose not to re-sign (Pre-Free Agency): rights renounced
  const testers: number[] = []; // AI teams' stars who'd rather test free agency (stayChance)
  const note = (tid: number, text: string) => {
    if (g.isUser(s, tid)) (by[tid] = by[tid] || []).push(text);
  };
  const lg = (tid: number, text: string, pids: number[] = []) =>
    lgLog.unshift({ day: s.day, type: 'Signing', teams: s.teams[tid].abbr, pids, text });
  // Draft picks by AI teams join (or boycott, or go unsigned).
  const on = new Set((Object.values(box.rosters) as number[][]).flat());
  s.picks.forEach(pk => {
    const p = pk.pid ? P[pk.pid] : null;
    if (!p || hasSigned(g, p) || on.has(p.id)) return;
    const ow = g.owner2027(pk.orig, s.assets, pk.rd);
    if (p.boycott) {
      p.abroad = {
        club: p.from.team,
        lg: p.from.lg,
        country: p.from.country || p.raised,
        pts: 12,
        reb: 5,
        ast: 2,
        clause: 'Buyout',
        fee: 2.5,
      };
      Object.assign(p, { cls: 0, dr: { rd: pk.rd || 1, pick: inRound(s.picks, pk) }, draft: Y });
      box.overseas.push(pk.pid);
      return;
    }
    signDraftee(g, s, box, ow, p, pk, g.isUser(s, ow));
  });
  Object.keys(box.rosters).forEach(k => {
    const t = +k,
      user = g.isUser(s, t);
    box.rosters[t] = box.rosters[t].filter(id => {
      const p = P[id];
      // Extensions signed earlier take over when the old deal ends.
      if (p.ext && p.exp <= Y) {
        const { pay, opt } = p.ext,
          amt = extensionFirst(g, p),
          service = yosForSeason(g, p, Y + 1);
        Object.assign(p, {
          prevAmt: p.amt,
          amt,
          raiseBase: amt,
          exp: p.exp + p.ext.yrs,
          raise: p.ext.raise ?? 0.08,
          ctype: p.ext.maxPct || amt >= N.max(service) - 0.05 ? 'max' : 'standard',
          contractMeta: { season: Y + 1, service, cap: N.CAP, max: N.max(service), maxAtSigning: !!p.ext.maxPct, source: 'extension' },
          signed: { season: Y + 1, day: s.day, phase: 'fa', tid: t, method: 'extension', ovr: p.ext.ovr },
        });
        delete p.ext;
        delete p.rookieScale;
        p.rookie = false;
        delete p.opt;
        if (opt) p.opt = opt;
        delete p.pay;
        if (pay) p.pay = pay;
        delete p.capOverride;
        note(t, p.name + '’s new contract starts: ' + money(p.amt) + ' a year through ' + (p.exp - 1) + '–' + String(p.exp).slice(2) + '.');
        return true;
      }
      // Player options: he opts out if he can beat the option salary on the market.
      if (p.opt?.kind === 'player' && p.opt.season === Y + 1) {
        const sal = g.salAt(p, Y + 1),
          stay = g.fair(p.ovr) * 1.05 <= sal || (p.age >= 33 && g.fair(p.ovr) <= sal * 1.2);
        delete p.opt;
        if (stay) {
          note(t, p.name + ' exercised his player option (' + sal.toFixed(2) + 'M)');
        } else {
          p.exp = Y;
          note(t, p.name + ' declined his player option and is a free agent');
          lg(t, p.name + ' declined his player option with the ' + s.teams[t].region + ' ' + s.teams[t].name, [id]);
        }
      }
      // Team options.
      if (p.opt?.kind === 'team' && p.opt.season === Y + 1) {
        const sal = g.salAt(p, Y + 1),
          yes = user ? (dec['opt' + id] ?? exerciseOption(g, s, t, p, sal)) : exerciseOption(g, s, t, p, sal);
        if (yes) {
          p.opt = p.rookieScale && p.exp > Y + 1 ? { kind: 'team', season: Y + 2 } : undefined;
          if (!p.opt) delete p.opt;
          note(t, 'Exercised the team option on ' + p.name + ' (' + sal.toFixed(2) + 'M)');
        } else {
          delete p.opt;
          p.exp = Y;
          p.optDeclined = true;
          note(t, 'Declined the team option on ' + p.name);
          lg(t, 'The ' + s.teams[t].region + ' ' + s.teams[t].name + ' declined their option on ' + p.name, [id]);
        }
      }
      if (p.exp > Y) return true;
      // Contract up. Restricted free agency for rookie-scale players and young veterans.
      const banned = barredFrom(p, t), // the league doesn't let this team sign him again (realEvents.ts)
        gone = banned || (user && p.noResign?.tid === t && p.noResign.season === Y); // asked for a trade and you kept him (tradeRequests.ts): he walks
      const qo = qoEligible(g, p) && !p.optDeclined && !gone ? qoFor(g, p) : 0,
        wantQo = qo > 0 && (user ? (dec['qo' + id] ?? g.fair(p.ovr) >= qo * 0.8) : g.fair(p.ovr) >= qo * 0.85);
      const exp0 = p.exp;
      p.prevAmt = p.amt;
      p.birdTid = banned ? null : t;
      p.prior = { tid: t, season: Y }; // whom he played for, even if the team gives up its rights (contracts.ts applySigning)
      p.ask = p.ask0 = askOf(g, p);
      p.exp = Y + prefYears(p);
      delete p.optDeclined;
      delete p.pay;
      delete p.capOverride;
      if (['tenDay', 'hardship', 'ex10'].includes(p.ctype)) p.birdTid = null;
      if (wantQo) {
        p.rfa = { tid: t, qo };
        note(t, 'Extended a ' + qo.toFixed(2) + 'M qualifying offer to ' + p.name + ' (restricted free agent)');
      }
      // AI teams keep some of their own free agents before the market opens (Bird rights).
      const leaves = !user && p.birdTid === t && !p.rfa && isStar(g, p) && !starStays(g, { ...s, rosters: box.rosters }, t, p, exp0); // a star testing free agency
      if (leaves) {
        p.noResign = { tid: t, season: Y, test: true };
        testers.push(id);
      } // only if someone can pay him (below)
      if (!user && p.birdTid === t && !leaves) {
        const ids = box.rosters[t].map(x => P[x]).sort((a, b) => b.ovr - a.ovr),
          rank = ids.findIndex(x => x.id === id);
        const star = keepStarLimit(g, s, box.rosters, t, p, stratOf()); // a contender's top-three player: up to the second apron
        const keep =
          (rank < 9 || (p.age <= 24 && g.potRead(p, t, s) >= 60)) &&
          Math.random() < (star ? 0.95 : p.rfa ? 0.8 : rank < 8 ? KEEP_ROT : 0.5) &&
          teamSalary(g, { ...s, rosters: box.rosters }, t) - p.prevAmt + p.ask <=
            (easyK(g) ? Math.min(N.AP2, Math.max(g.teamCeiling(s.teams[t]), star)) : Math.max(g.teamCeiling(s.teams[t]), N.CAP, star));
        if (keep) {
          const amt = +Math.min(maxFor(g, s, p, t).amt, p.ask * (rank < 8 && stratOf()[t] === 'contend' ? CONTEND_PREM_BIRD : 1)).toFixed(
              2,
            ), // a contender pays to keep its rotation (contracts.ts aiTerms)
            years = Math.max(birdOf(p, t) === 'early' ? 2 : 1, Math.min(5, prefYears(p) + 1));
          lg(t, applySigning(g, { ...s, phase: 'fa' }, box, t, p, { method: 'bird', amt, years }) + ' (re-signed)', [id]);
          return true;
        }
      }
      if (gone) {
        p.birdTid = null;
        delete p.rfa;
        if (user)
          note(
            t,
            p.name +
              '’s contract expired. ' +
              (banned ? BARRED : 'He asked for a trade and you kept him, so he won’t re-sign.') +
              ' He’s an unrestricted free agent.',
          );
      } else if (user) {
        if (dec['let' + id]) letGo.push(id);
        else
          note(
            t,
            p.name +
              '’s contract expired: he’s a free agent' +
              (p.rfa
                ? ' (restricted: you can match any offer sheet)'
                : p.birdTid === t
                  ? ' (you hold his ' +
                    (birdOf(p, t) === 'full' ? 'full ' : birdOf(p, t) === 'early' ? 'early ' : 'non-') +
                    'Bird rights; re-sign him from Free agency)'
                  : '') +
              '.',
          );
      }
      p.rookie = false;
      box.fa.push(id);
      return false;
    });
  });
  // CCP contracts run for the season: last season's players become free again, and their
  // CCP teams keep returning rights.
  box.fa.forEach(id => {
    const p = P[id];
    if (p?.gl?.tid != null) {
      p.glHist = [...(p.glHist || []), { season: Y, team: affiliateOf(s, p.gl.tid), pts: p.gl.pts, reb: p.gl.reb, ast: p.gl.ast }];
      p.gl = { last: p.gl.tid };
    }
  });
  // A new league year: fresh exceptions, no hard cap until one is triggered, holds restored,
  // expired traded player exceptions and dead money cleared.
  const now = stamp(g, s);
  s.teams.forEach(t => {
    const c = { ...(box.cap[t.tid] || {}) };
    box.cap[t.tid] = {
      ...c,
      exc: { ...freshExceptions(g), used: [] },
      hardCap: null,
      renounced: [],
      dpe: null,
      tpe: (c.tpe || []).filter(x => x.until > now),
      dead: (c.dead || []).filter(d => Object.keys(d.amts || {}).some(y => +y > Y)),
    };
  });
  if (letGo.length) {
    letGo.forEach(id => {
      const p = P[id],
        tid = p.birdTid,
        c = box.cap[tid];
      box.cap[tid] = { ...c, renounced: [...(c.renounced || []), id] };
      p.birdTid = null;
      delete p.rfa;
      note(
        tid,
        p.name +
          '’s contract expired and you renounced his rights, as decided: he’s an unrestricted free agent and his cap hold is off your books.',
      );
    });
  }
  // Nobody may start free agency with more than the camp limit (21) under contract: AI teams trim.
  s.teams.forEach(t => {
    if (g.isUser(s, t.tid)) return;
    while (stdIds(g, box.rosters[t.tid]).length > campMax(s)) {
      const w = pickCut(g, { ...s, rosters: box.rosters }, t.tid, box.rosters[t.tid])!.p;
      waivePlayer(g, s, box, t.tid, w, 'waive');
    }
  }); // rosterAI: worth to the team, not overall alone
  // A star who wants to test free agency only leaves when another team has the cap room to pay him (its own cap
  // holds counted, one star per team's room, best stars first). With no market he re-signs: his team keeps first
  // call on him in free agency. (2026-11-08: without this, stars nobody could afford sat out the summer and went for
  // the minimum at training camp.)
  if (testers.length) {
    const st = { ...s, phase: 'fa', rosters: box.rosters, cap: box.cap, fa: box.fa },
      held: Record<number, number> = {};
    testers
      .sort((a, b) => P[b].ovr - P[a].ovr)
      .forEach(id => {
        const p = P[id],
          t = p.noResign.tid;
        const to = s.teams.find(x => x.tid !== t && capRoom(g, st, x.tid) - (held[x.tid] || 0) >= 0.95 * p.ask);
        if (!to) {
          delete p.noResign;
          return;
        }
        held[to.tid] = (held[to.tid] || 0) + p.ask;
        lg(t, p.name + ' turned down the ' + s.teams[t].region + ' ' + s.teams[t].name + ' and will test free agency', [id]);
      });
  }
  const nFA = box.fa.length,
    nR = box.fa.filter(id => P[id].rfa).length;
  lgLog = [
    {
      day: s.day,
      type: 'Signing',
      teams: 'League',
      text:
        'Free agency opened with ' +
        nFA +
        ' players available (' +
        nR +
        ' restricted). The ' +
        Y +
        '–' +
        String(Y + 1).slice(2) +
        ' mid-level is ' +
        N.NTMLE +
        'M (non-taxpayer), ' +
        N.TPMLE +
        'M (taxpayer), bi-annual ' +
        N.BAE +
        'M, room ' +
        N.ROOM +
        'M.',
    },
    ...lgLog,
  ];
  const logs: any = clubLogs(g, s, by);
  let st = { ...s, ...logs };
  (s.managed || []).forEach(tid => {
    const patch = g.clubPatch(st, tid, { bonusPaid: 0, bonusYear: Y + 1 });
    Object.assign(logs, patch);
    st = { ...st, ...patch };
  });
  return { ...logs, ...unbox(box), lgLog, decide: {}, offerSheets: [], faNotes: by[s.me] || [] };
}

// ── AI free agency, one day at a time ─────────────────────────────────────────────
export function aiFreeAgencyDay(g: Game, s: any, box: Box, lgLog: any[], offerSheets: any[], moves = 12, decay = 0.97, calls?: any[]) {
  let strat0: Record<number, string> | null = null;
  const stratOf = () => (strat0 ??= g.strategies(s.teams, s, true));
  const P = g.db.P,
    N = nums(g),
    T = s.teams;
  // A star who left his team to test free agency (openFreeAgency) and has no deal after two weeks may go back to it.
  if (g.faDayOf(s) >= 14)
    box.fa.forEach(id => {
      const p = P[id];
      if (p.noResign?.test) delete p.noResign;
    });
  // Unsigned players lower their asks as the market dries up.
  // Asks come down as free agency goes on, but a top-30 player's (STAR_B) stays within 5% of where he opened (p.ask0):
  // stars don't wait out the market and sign for an exception (2026-10-22: a 75 overall signed for the mid-level).
  box.fa.forEach(id => {
    const p = P[id],
      minS = N.min(yosForContract(g, p)),
      floor = askingFloor(g, p);
    p.ask = +Math.max(p.rfa ? Math.min(p.ask, p.rfa.qo) : minS, floor, (p.ask || minS) * decay).toFixed(2);
  });
  const tried = new Set<number>(); // stars testing free agency go first, once a day: the teams that kept room for them get first call
  for (let k = 0; k < moves; k++) {
    const pool = box.fa
      .filter(id => !P[id].retired)
      .sort((a, b) => P[b].ovr - P[a].ovr)
      .slice(0, 10);
    if (!pool.length) break;
    const tst = box.fa.find(x => P[x].noResign?.test && !P[x].retired && !tried.has(x));
    if (tst != null) tried.add(tst);
    const id = tst ?? pool[Math.floor(Math.random() * Math.min(pool.length, 6))],
      p = P[id],
      st = { ...s, rosters: box.rosters, cap: box.cap, fa: box.fa, offerSheets };
    // His own team (Bird rights) first, then the teams with the most cap room, then everyone else.
    // Each team's room, worked out once per move (nothing changes until someone signs).
    const roomOf = new Map<number, number>(
        T.filter(t => !g.isUser(s, t.tid)).map(t => [t.tid, N.CAP - teamSalary(g, st, t.tid, { holds: true })]),
      ),
      room = (t: number) => roomOf.get(t) ?? 0;
    const underOf = new Map<number, number>(T.map(t => [t.tid, teamSalary(g, st, t.tid) < N.FLOOR ? 1 : 0])),
      under = (t: number) => underOf.get(t) ?? 0; // teams under the salary floor bid first (after his own team)
    const teams = shuffle(T.map(t => t.tid).filter(t => !g.isUser(s, t))).sort(
      (a, b) => (b === p.birdTid ? 1 : 0) - (a === p.birdTid ? 1 : 0) || under(b) - under(a) || Math.max(0, room(b)) - Math.max(0, room(a)),
    );
    for (const t of teams) {
      if (barredFrom(p, t) || (p.noResign?.tid === t && p.noResign.season === g.Y)) continue; // he left this team (or asked out of it), or the league forbids it
      const ids = box.rosters[t],
        std = stdIds(g, ids).length,
        depth = ids.map(x => P[x].ovr).sort((a, b) => b - a),
        spare = room(t) > p.ask;
      if (std >= seasonMax(s) || (std >= seasonMax(s) - 2 && !spare && p.ovr <= (depth[seasonMax(s) - 3] ?? 0) + 1 && p.birdTid !== t))
        continue;
      const terms = aiTerms(g, st, t, p);
      if (!terms) continue;
      if (p.rfa && p.rfa.tid !== t) terms.raise = vRaise(g, st, t, p, terms.method);
      if (!validateSigning(g, st, t, p, terms).ok) continue;
      const ownB = terms.method === 'bird' || (easyK(g) && p.birdTid === t); // easy contracts: his own team, as with Bird rights
      if (
        terms.method !== 'min' &&
        teamSalary(g, st, t) + terms.amt >
          Math.max(g.teamCeiling(T[t]) + (ownB && p.ovr >= 62 ? 8 : 0), N.CAP, ownB ? keepStarLimit(g, s, box.rosters, t, p, stratOf()) : 0)
      )
        continue;
      if (p.rfa && p.rfa.tid !== t) {
        // offer sheet
        const orig = p.rfa.tid,
          sheet = { ...terms, method: terms.method };
        if (g.isUser(s, orig)) {
          offerSheets.push({ id: 'os' + id + '-' + s.day + '-' + k, pid: id, from: t, to: orig, terms: sheet, day: s.day });
          box.fa.splice(box.fa.indexOf(id), 1);
          lgLog.unshift({
            day: s.day,
            type: 'Signing',
            teams: T[t].abbr + ' · ' + T[orig].abbr,
            pids: [id],
            text:
              T[t].region +
              ' ' +
              T[t].name +
              ' signed restricted free agent ' +
              p.name +
              ' to an offer sheet ($' +
              terms.amt.toFixed(2) +
              'M × ' +
              terms.years +
              '). ' +
              T[orig].abbr +
              ' can match.',
          });
          break;
        }
        if (aiMatches(g, st, orig, p, sheet)) {
          lgLog.unshift({
            day: s.day,
            type: 'Signing',
            teams: T[orig].abbr,
            pids: [id],
            text: applySigning(g, st, box, orig, p, { ...sheet, method: 'bird' }) + ' (matched ' + T[t].abbr + '’s offer sheet)',
          });
          break;
        }
      }
      // Your own unrestricted free agent: before he signs elsewhere his agent gives you a last call (agentCall).
      if (calls && !p.rfa && p.birdTid != null && p.birdTid !== t && g.isUser(s, p.birdTid) && !s.easy?.fa && p.called !== g.Y) {
        p.called = g.Y;
        const c = agentCall(g, st, p.birdTid, t, p, terms);
        if (c) {
          calls.push(c);
          box.fa.splice(box.fa.indexOf(id), 1);
          break;
        } // he waits for your answer
      }
      lgLog.unshift({ day: s.day, type: 'Signing', teams: T[t].abbr, pids: [id], text: applySigning(g, st, box, t, p, terms) });
      break;
    }
  }
}

// Your restricted free agents still holding your qualifying offer (2026-11-06): if nobody signs them by training camp
// they accept it and join your roster (acceptQualifyingOffers), so free agency shows them and counts them.
export function pendingQOs(g: Game, s: any, tid: number): any[] {
  return (s.fa || []).map((id: number) => g.db.P[id]).filter((p: any) => p && p.rfa?.tid === tid);
}

// Restricted free agents nobody signed take their one-year qualifying offer.
export function acceptQualifyingOffers(g: Game, s: any, box: Box, lgLog: any[], by: Record<number, string[]>) {
  const P = g.db.P,
    N = nums(g);
  box.fa.slice().forEach(id => {
    const p = P[id];
    if (!p.rfa) return;
    const t = p.rfa.tid;
    // Keep room for the minimum roster too: accepting a QO must not force illegal minimum signings at camp.
    const hc = capState({ ...s, cap: box.cap }, t).hardCap,
      lim = hc === 'AP1' ? N.AP1 : hc === 'AP2' ? N.AP2 : Infinity,
      reserve = lim < Infinity ? Math.max(0, rosterMin(s) - stdIds(g, box.rosters[t]).length - 1) * N.min(0) : 0;
    if (apronSalary(g, { ...s, rosters: box.rosters, cap: box.cap, fa: box.fa }, t) + p.rfa.qo + reserve > lim + 1e-6) {
      const qo = p.rfa.qo;
      delete p.rfa;
      p.birdTid = null;
      lgLog.unshift({
        day: s.day,
        type: 'Signing',
        teams: s.teams[t].abbr,
        pids: [id],
        text:
          'The ' +
          s.teams[t].region +
          ' ' +
          s.teams[t].name +
          ' withdrew their qualifying offer to ' +
          p.name +
          ' (hard-capped): he’s an unrestricted free agent',
      });
      if (g.isUser(s, t))
        (by[t] = by[t] || []).push(
          'Your ' +
            qo.toFixed(2) +
            'M qualifying offer to ' +
            p.name +
            ' would leave too little room under the hard cap to fill your roster: it was withdrawn and he’s an unrestricted free agent.',
        );
      return;
    }
    const line = applySigning(g, s, box, t, p, { method: 'bird', amt: p.rfa.qo, years: 1 });
    lgLog.unshift({
      day: s.day,
      type: 'Signing',
      teams: s.teams[t].abbr,
      pids: [id],
      text: line.replace('(Bird rights)', '(accepted his qualifying offer)'),
    });
    if (g.isUser(s, t)) (by[t] = by[t] || []).push(p.name + ' accepted his ' + p.amt.toFixed(2) + 'M qualifying offer');
  });
}

// The free agent it would be: the best one left, never a player it let go itself this season (2026-12-25: a team cut a man to
// open a spot and gave him $22.6M the same day).
export function floorPick(g: Game, fa: number[], tid: number): number | undefined {
  const P = g.db.P;
  return fa
    .filter(x => {
      const p = P[x];
      return (
        p &&
        !p.retired &&
        !p.rfa &&
        !p.abroad &&
        p.ovr >= 45 &&
        !barredFrom(p, tid) &&
        !(p.tx || []).some((e: any) => e.k === 'waive' && e.tid === tid && e.season === g.Y)
      );
    })
    .sort((x, y) => P[y].ovr - P[x].ovr)[0];
}
// Opening night: an AI team still under the salary floor with an open roster spot signs the best free agent
// left (45+) to a one-year deal over his market value, up to the gap and contracts.ts floorOverpay1 (twice his ask, $12M over at most),
// instead of paying the shortfall at season's end. Returns whether it signed someone.
export function floorSigning(g: Game, s: any, box: Box, tid: number, lgLog: any[]) {
  const P = g.db.P,
    N = nums(g),
    gap = N.FLOOR - teamSalary(g, s, tid);
  if (gap < 1 || stdIds(g, box.rosters[tid]).length >= seasonMax(s)) return false;
  const id = floorPick(g, box.fa, tid);
  if (id == null) return false;
  const p = P[id],
    ask = Math.max(N.min(yosForContract(g, p)), p.ask || askOf(g, p)),
    amt = +Math.max(ask, Math.min(gap, N.max(yosForContract(g, p)), floorOverpay1(ask), N.CAP - teamSalary(g, s, tid))).toFixed(2); // one year: up to floorOverpay1
  lgLog.unshift({
    day: s.day,
    type: 'Signing',
    teams: s.teams[tid].abbr,
    pids: [id],
    text: applySigning(g, s, box, tid, p, { method: 'cap', amt, years: 1 }) + ' (over market value, to reach the salary floor)',
  });
  return true;
}

// Training camp (2026-11-08): a good free agent still waiting for his price takes the best offer left, from cap room or
// an exception, for one or two years, instead of sitting until a team fills its roster with him at the minimum
// (fillRoster: a 69 overall once started a season on a minimum deal). Best players first; the AI team that can pay
// the most gets him.
export function lastCall(g: Game, s: any, box: Box, lgLog: any[]) {
  const P = g.db.P,
    N = nums(g);
  const left = box.fa
    .filter(id => {
      const p = P[id];
      return p && !p.retired && !p.rfa && !p.abroad && p.ovr >= 55 && (p.ask || 0) > N.min(yosForContract(g, p)) * 1.25;
    })
    .sort((a, b) => P[b].ovr - P[a].ovr);
  left.forEach(id => {
    const p = P[id],
      st = { ...s, rosters: box.rosters, cap: box.cap, fa: box.fa },
      floor = N.min(yosForContract(g, p)) * 1.25;
    let best: { t: number; terms: Terms } | null = null;
    s.teams.forEach((T: any) => {
      const t = T.tid;
      if (g.isUser(s, t) || stdIds(g, box.rosters[t]).length >= campMax(s)) return;
      signingMethods(g, st, t, p).forEach((m: any) => {
        if (!m.ok || !['cap', 'room', 'ntmle', 'tpmle', 'bae', 'std'].includes(m.key)) return;
        const terms: Terms = { method: m.key, amt: +Math.min(p.ask, m.maxFirst).toFixed(2), years: Math.max(1, Math.min(2, m.maxYears)) };
        if (
          terms.amt <= (best?.terms.amt ?? floor) ||
          teamSalary(g, st, t) + terms.amt > Math.max(g.teamCeiling(T), N.CAP) ||
          !validateSigning(g, st, t, p, terms).ok
        )
          return;
        best = { t, terms };
      });
    });
    if (best) {
      const b: { t: number; terms: Terms } = best;
      lgLog.unshift({
        day: s.day,
        type: 'Signing',
        teams: s.teams[b.t].abbr,
        pids: [id],
        text: applySigning(g, st, box, b.t, p, b.terms) + ' (the best offer left at training camp)',
      });
    }
  });
}

// Opening-night rosters: at least the minimum (14); AI clubs fill with minimum deals and trim to the
// season limit (15).
export function fillRoster(g: Game, s: any, box: Box, tid: number, lgLog: any[], to = rosterMin(s)) {
  const P = g.db.P,
    N = nums(g),
    signed: string[] = [];
  // Every minimum must fit and leave room for the remaining spots. One-year veteran minimums count at the
  // two-year cap charge (applySigning). If no legal deal fits, never bypass the hard cap with a fallback signing.
  const hc = capState({ ...s, cap: box.cap }, tid).hardCap,
    lim = easyK(g) ? Infinity : hc === 'AP1' ? N.AP1 : hc === 'AP2' ? N.AP2 : Infinity,
    room = () => lim - apronSalary(g, { ...s, rosters: box.rosters, cap: box.cap, fa: box.fa }, tid);
  while (stdIds(g, box.rosters[tid]).length < to && box.fa.length) {
    const free = box.fa.filter(x => !P[x].rfa && !barredFrom(P[x], tid)),
      budget = lim < Infinity ? room() - Math.max(0, to - stdIds(g, box.rosters[tid]).length - 1) * N.min(0) : Infinity,
      fits = lim < Infinity ? free.filter(x => N.min(Math.min(2, yosForContract(g, P[x]))) <= budget + 1e-6) : free;
    const id = fits.sort((a, b) => P[b].ovr - P[a].ovr)[0];
    if (id == null) break;
    const p = P[id];
    lgLog.unshift({
      day: s.day,
      type: 'Signing',
      teams: s.teams[tid].abbr,
      pids: [id],
      text: applySigning(g, s, box, tid, p, { method: 'min', amt: N.min(yosForContract(g, p)), years: 1 }),
    });
    signed.push(p.name);
  }
  return signed;
}
export function trimRoster(g: Game, s: any, box: Box, tid: number, lgLog: any[], max = seasonMax(s)) {
  const P = g.db.P;
  while (stdIds(g, box.rosters[tid]).length > max) {
    const w = pickCut(g, { ...s, rosters: box.rosters }, tid, box.rosters[tid])!.p; // rosterAI: the least worth to this team
    waivePlayer(g, s, box, tid, w, 'waive').forEach(text =>
      lgLog.unshift({ day: s.day, type: 'Release', teams: s.teams[tid].abbr, pids: [w.id], text }),
    );
  }
  // Too many two-ways (after trades): release the extras.
  while (twoWayIds(g, box.rosters[tid]).length > TWO_WAY_MAX) {
    const w = P[twoWayIds(g, box.rosters[tid])[0]];
    waivePlayer(g, s, box, tid, w, 'waive');
  }
}

// Older saves may already have an AI club above the two-way limit after a trade.
// Keep its best three; normal non-guaranteed waivers preserve stats and record the
// release. Claims are disabled here so loading is deterministic and cannot move
// the same excess contract to another club. Managed teams keep manual control.
export function repairAITwoWays(g: Game, s: any) {
  const over = s.teams.filter((t: any) => !g.isUser(s, t.tid) && twoWayIds(g, s.rosters[t.tid] || []).length > TWO_WAY_MAX);
  if (!over.length) return null;
  const box = boxOf(s),
    lgLog = [...(s.lgLog || [])];
  for (const t of over) {
    const ids = twoWayIds(g, box.rosters[t.tid]).sort((a, b) => g.db.P[a].ovr - g.db.P[b].ovr || a - b);
    for (const id of ids.slice(0, ids.length - TWO_WAY_MAX)) {
      const p = g.db.P[id];
      waivePlayer(g, s, box, t.tid, p, 'waive', 0, false).forEach(text =>
        lgLog.unshift({ day: s.day, type: 'Release', teams: t.abbr, pids: [id], text: text + ' (two-way roster limit)' }),
      );
    }
  }
  return { ...box, lgLog };
}

// ── In season ───────────────────────────────────────────────────────────────────
// 10-day and hardship contracts run out, two-way players count NBA games, season-ending
// injuries before the deadline grant a disabled player exception, TPEs expire.
export function seasonTick(
  g: Game,
  s: any,
  day: number,
  box: Box,
  lgLog: any[],
  by: Record<number, string[]>,
  played: number[],
  injuries: any[],
  routineDay = true,
) {
  const P = g.db.P,
    N = nums(g),
    now = stamp(g, { ...s, day });
  played.forEach(id => {
    const p = P[id];
    if (p.ctype === 'twoWay' && p.twoWay) p.twoWay.games = (p.twoWay.games || 0) + 1;
  });
  // Nobody signed him: in season, a free agent's price falls toward his minimum.
  if (routineDay)
    box.fa.forEach(id => {
      const p = P[id],
        minS = N.min(yosForContract(g, p));
      if ((p.ask || 0) > minS) p.ask = +Math.max(minS, askingFloor(g, p), p.ask * 0.97).toFixed(2);
    });
  Object.keys(box.rosters).forEach(k => {
    const t = +k;
    const out = box.rosters[t].filter(id => {
      const p = P[id];
      if (!p.tenDay) return false;
      if (p.ctype === 'hardship') {
        const hurt = box.rosters[t].filter(x => P[x].inj && !P[x].inj.dtd).length;
        return hurt < 4 || g.ruleElapsed(p.tenDay.start, day) >= 10;
      }
      return g.ruleElapsed(p.tenDay.start, day) >= DAY.TEN_DAY_LEN;
    });
    out.forEach(id => {
      const p = P[id],
        n = (p.tenDayWith || {})[t] || 0;
      box.rosters[t] = box.rosters[t].filter(x => x !== id);
      box.fa.push(id);
      const kind = p.ctype === 'hardship' ? 'hardship' : '10-day';
      delete p.tenDay;
      p.ctype = 'standard';
      p.ask = N.min(yosForContract(g, p));
      p.birdTid = null;
      if (g.isUser(s, t))
        (by[t] = by[t] || []).push(
          p.name +
            '’s ' +
            kind +
            ' contract expired' +
            (kind === '10-day'
              ? n >= 2
                ? ' (his second with you: next time it has to be for the rest of the season)'
                : ' (you can sign him to a second 10-day)'
              : ' (roster healthy again)'),
        );
      lgLog.unshift({
        day,
        type: 'Release',
        teams: s.teams[t].abbr,
        pids: [id],
        text: p.name + '’s ' + kind + ' contract with ' + s.teams[t].abbr + ' expired',
      });
    });
    const c = box.cap[t];
    if (c?.tpe?.some(x => x.until <= now)) box.cap[t] = { ...c, tpe: c.tpe.filter(x => x.until > now) };
    if (c?.dpe && day > g.ruleSlot(DAY.DPE_DEADLINE)) box.cap[t] = { ...box.cap[t], dpe: null };
  });
  injuries
    .filter(x => x.major && x.pid != null && day <= g.ruleSlot(DAY.DPE_DEADLINE))
    .forEach(x => {
      const p = P[x.pid],
        left = g.db.calendarV ? g.remainingGames(x.tid, day + 1) : 82 - day;
      if (!p.inj || p.inj.games < left) return;
      const amt = +Math.min(N.NTMLE, g.capHit(p) * 0.5).toFixed(2);
      box.cap[x.tid] = { ...(box.cap[x.tid] || {}), dpe: { pid: p.id, amt, day } };
      if (g.isUser(s, x.tid))
        (by[x.tid] = by[x.tid] || []).push(
          'The league granted a ' +
            amt.toFixed(2) +
            'M disabled player exception for ' +
            p.name +
            ' (out for the season). Use it to sign or trade for a player by ' +
            g.fmtS(g.ruleSlot(DAY.DPE_DEADLINE)) +
            '.',
        );
    });
}

// ── Trades: the cap side ─────────────────────────────────────────────────────────
// After a trade, each team's salary matches take effect (tradeMatch.ts): an exception it used shrinks or is gone, a player
// sent for less than his pay leaves a new one (good for a year), and combining salaries or taking back more than it sent
// hard-caps it for the season under the apron rules. Then trade kickers pay out (raising the player's salary, up to the max).
export function tradeCap(g: Game, s: any, cap: any, a: number, b: number, fromA: number[], fromB: number[]) {
  const P = g.db.P,
    notes: string[] = [],
    now = stamp(g, s),
    st = { ...s, cap };
  if (!easyK(g))
    [tradePlan(g, st, a, fromA, fromB), tradePlan(g, st, b, fromB, fromA)].forEach(t => {
      if (!t.plan) return; // forced through in God Mode
      const c = { ...(cap[t.tid] || {}) },
        nm = s.teams[t.tid].abbr;
      let tpe = (c.tpe || []).slice();
      for (const p of t.plan.parts) {
        if (p.how === 'exception') {
          const e = t.held[p.exc!];
          if (t.exc[p.exc!].injury) c.dpe = null;
          else tpe = p.left ? tpe.map(x => (x === e ? { ...e, amt: p.left } : x)) : tpe.filter(x => x !== e);
          notes.push(nm + ' used a ' + (t.exc[p.exc!].injury ? 'disabled player' : 'traded player') + ' exception.');
        } else if (p.how === 'match' && p.left) {
          tpe.push({ amt: p.left, until: now + 1000, from: p.out.map(id => P[id].name).join(', '), created: g.fmtS(s.day) + ' ' + g.Y });
          notes.push(nm + ' created a ' + p.left.toFixed(2) + 'M traded player exception.');
        }
      }
      c.tpe = tpe;
      if (t.plan.cap && c.hardCap !== 'AP1' && c.hardCap !== t.plan.cap) {
        c.hardCap = t.plan.cap;
        notes.push(nm + ' is hard-capped at ' + capLineName(g, t.plan.cap) + ' for the season.');
      }
      cap[t.tid] = c;
    });
  [...fromA, ...fromB].forEach(id => {
    const p = P[id];
    if (!p.kicker) return;
    const bump = kickerBump(g, p);
    if (bump > 0.01) {
      p.amt = +(p.amt + bump).toFixed(2);
      if (p.pay) p.pay = Object.fromEntries(Object.entries(p.pay).map(([y, x]: any) => [y, +(x + bump).toFixed(2)]));
      notes.push(p.name + '’s trade kicker added ' + bump.toFixed(2) + 'M.');
    }
    p.kicker = 0;
  });
  return notes;
}
export { checkTrade };

// Renounce a free agent: his cap hold comes off your books and you lose his Bird rights.
export function renounce(g: Game, pid: number) {
  g.setState(s => {
    const p = g.db.P[pid],
      tid = s.me;
    if (p.birdTid !== tid) return null;
    const c = { ...((s.cap || {})[tid] || {}) };
    c.renounced = [...(c.renounced || []), pid];
    p.birdTid = null;
    delete p.rfa;
    return { cap: { ...(s.cap || {}), [tid]: c }, log: g.logEntry(s, 'Renounced ' + p.name + ' (cap hold cleared, Bird rights gone)') };
  });
}

// AI teams extend their own players, as in the NBA: rookie-scale extensions for the young
// players they believe in, and veteran extensions for the ones they want to keep before free
// agency. Two windows: early July (once the new league year opens) and the October deadline
// before opening night. `share` is the chance an eligible deal gets done in this window.
export function aiExtensions(g: Game, s: any, share: number): any[] {
  const P = g.db.P,
    N = nums(g),
    out: any[] = [],
    inFA = s.phase === 'fa',
    last = inFA ? g.Y + 1 : g.Y; // his final contract season
  const all = Object.values(s.rosters).flat() as number[],
    avg = all.reduce((a, id) => a + (P[id]?.amt || 0), 0) / Math.max(1, all.length);
  Object.keys(s.rosters).forEach(k => {
    const t = +k;
    if (g.isUser(s, t)) return;
    let payroll = teamSalary(g, s, t);
    s.rosters[t].forEach((id: number) => {
      const p = P[id];
      if (!p || p.ext || p.exp !== last || ['twoWay', 'ex10', 'tenDay', 'hardship'].includes(p.ctype)) return;
      const rook = !!p.rookieScale,
        ez = easyK(g),
        vetOk = !rook && (ez || (p.signed?.season != null ? g.Y - p.signed.season >= 2 : (p.yrsWith || 0) >= 2));
      if (!rook && !vetOk) return;
      // Worth keeping? Young players on what they'll become, veterans on what they are.
      const proj = p.age <= 24 ? p.ovr + Math.min(6, Math.max(0, g.potRead(p, t, s) - p.ovr) * 0.5) : p.ovr; // his team's own read of his potential
      if (proj < (rook ? 56 : 58) || p.age >= 36 || (p.age >= 33 && p.ovr - agingLoss(g, p, 2) < (rook ? 56 : 58))) return; // a veteran only if he'll still be worth it in two years (agingOutlook.ts)
      if (isStar(g, p) && !starStays(g, s, t, p)) return; // he'll test free agency (stayChance)
      const mot = p.pers?.mot,
        will =
          (mot === 'Loyalty' ? 1.4 : mot === 'Money' ? 0.6 : mot === 'Winning' ? 0.9 : 1) *
          (p.mood === 'Wants out' || p.mood === 'Frustrated' ? 0.3 : 1);
      if (Math.random() > share * will * (g.priceOvr(proj) >= 66 ? 1.3 : 1)) return;
      const start = p.exp + 1,
        future = numsForSeason(g, start),
        preferredYears = rook ? (proj >= 66 ? 5 : 4) : p.age <= 27 ? 4 : p.age <= 29 ? 3 : 2;
      let rules = extensionRules(g, s, p, t, undefined, avg),
        yrs = rules.canDesignate ? rules.designatedYears! : Math.min(preferredYears, rules.ordinaryYears);
      rules = extensionRules(g, s, p, t, yrs, avg);
      // 2026-10-22: priced halfway between what he is and what he'll become (paying for all of the projection gave
      // 50s and 53s who never developed a fifth of the cap); the rookie max only for a player already good (62+).
      const raw = (g.fair((p.ovr + proj) / 2) * future.CAP) / N.CAP,
        bNow = g.priceOvr(p.ovr);
      const quote = () => {
        const mx = rules.maxSalary,
          af = rook || (raw >= snapAt(bNow) * mx && (p.age ?? 27) + 1 <= 33) ? 1 : ageAskF((p.age ?? 27) + 1, g.priceOvr(proj));
        return {
          bid: rook && g.priceOvr(proj) >= 64 && bNow >= 62 ? mx : snapMax(raw * af * (mot === 'Money' ? 1.1 : 1), mx, bNow),
          wanted: Math.min(mx, ((g.fair(p.ovr) * future.CAP) / N.CAP) * af) * (mot === 'Loyalty' ? 0.9 : mot === 'Money' ? 1 : 0.95),
        };
      };
      let want = quote();
      if (rules.designated && want.bid < rules.minFirst - 0.005) {
        yrs = Math.min(preferredYears, rules.ordinaryYears);
        rules = extensionRules(g, s, p, t, yrs, avg);
        want = quote();
      }
      const amt = +Math.max(rules.minFirst, Math.min(rules.maxFirst, want.bid)).toFixed(2);
      // A below-market veteran cannot be forced into another discounted deal by
      // the extension limit. He can wait for free agency when that limit binds.
      if (amt + 0.01 < want.wanted || !validateExtension(g, s, p, t, amt, yrs, avg).ok) return;
      if (payroll - p.amt + amt > ((g.teamCeiling(s.teams[t]) + 6) * future.CAP) / N.CAP) return; // the owner's future-year budget
      if (ez && payroll - p.amt + amt > future.AP2) return; // easy contracts: never over the ceiling
      const rz = ez ? 0 : 0.08;
      p.ext = newExtension(g, s, p, t, amt, yrs, rz);
      payroll += amt - p.amt; // (his level when he signed it)
      const total = Array.from({ length: yrs }, (_, i) => amt * Math.pow(1 + rz, i)).reduce((a, x) => a + x, 0),
        T = s.teams[t];
      addTx(g, s, p, {
        k: 'extend',
        tid: t,
        text: 'Signed a ' + yrs + '-year ' + (rook ? 'rookie-scale ' : '') + 'extension · $' + total.toFixed(1) + 'M total',
      });
      out.push({
        day: s.day,
        type: 'Signing',
        teams: T.abbr,
        pids: [id],
        text:
          T.region +
          ' ' +
          T.name +
          ' signed ' +
          p.name +
          ' to a ' +
          yrs +
          '-year, $' +
          total.toFixed(1) +
          'M ' +
          (rook ? 'rookie-scale ' : '') +
          'extension (starts ' +
          last +
          '–' +
          String(last + 1).slice(2) +
          ')',
      });
    });
  });
  return out;
}
