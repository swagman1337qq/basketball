// The assistant coaches' lineup advice: who should start (best five with a sensible mix
// of guards, wings and bigs), and whose minutes should go up or down (fatigue, form,
// age, development, injuries), from your real staff: see advisers().
import type { Game } from './Game';
import { mulberry32 } from './rng';
import { capRoom, nums, seasonMax, signingMethods, stdIds, TWO_WAY_MAX, twoWayIds, yosOf } from './cba';
import { teamRating } from './ratings';
import { rotationValue } from './rosterAI';
import { rotationPlan } from './rotation';
import { ROLE_LABEL, staffOf, type Coach, type CoachRole } from './staff';
import { AN_ROLE_LABEL, contractValue, deptOf, deptView } from './analytics';

export interface AdviceLine {
  pid: number;
  kind: 'start' | 'bench' | 'more' | 'less' | 'rest' | 'dev' | 'hurt';
  text: string;
  by: string;
}
export interface Advice {
  staff: Adviser[];
  lines: AdviceLine[];
  order: number[];
  minutes: Record<number, number>;
  summary: string;
}

// Who gives the advice: your real staff (staff.ts) and analytics department (analytics.ts). The Lead Assistant picks the
// lineup (his eye for talent sets how well he reads who's playing well), the Head of Player Development speaks for
// rest, development and injuries, and the Head of Analytics for what the numbers say. A missing role falls back to
// the next person on the staff.
export interface Adviser {
  name: string;
  role: string;
  cid?: number; // a coach (CoachProfile)
  aid?: number; // an analyst (AnalystProfile)
}
export function advisers(g: Game, s: any, tid: number) {
  const st = staffOf(g, tid),
    find = (...roles: CoachRole[]) => roles.map(r => st.find(c => c.role === r)).find(Boolean),
    lead = find('lead', 'hc', 'asst'),
    dev = st.find(c => c.role === 'dev') || st.find(c => c.role === 'asst' && c !== lead) || lead,
    dept = deptOf(g, tid),
    an = dept.find(a => a.role === 'head') || dept[0];
  const ofC = (c: Coach | undefined): Adviser =>
    c ? { name: c.name, role: ROLE_LABEL[c.role!], cid: c.id } : { name: 'The coaching staff', role: 'Staff' };
  const L = ofC(lead),
    D = ofC(dev),
    A: Adviser | null = an ? { name: an.name, role: AN_ROLE_LABEL[an.role || 'analyst'], aid: an.id } : null;
  // Lineup accuracy from the Lead Assistant's eye for talent: an average eye (50) misjudges about as much as the
  // old typical Coaching budget did, a great one (80+) not at all.
  const eye = lead ? lead.r.eye : 30;
  return { lead: L, dev: D, ana: A, noise: Math.max(0, (80 - eye) * 0.048) };
}

export function lineupAdvice(g: Game, s: any, tid: number): Advice {
  const P = g.db.P,
    who = advisers(g, s, tid),
    noise = who.noise,
    assoc = who.lead,
    dev = who.dev,
    ana = who.ana || who.lead;
  const staff: Adviser[] = [assoc, ...(dev.name !== assoc.name ? [dev] : []), ...(who.ana ? [who.ana] : [])];
  const r = mulberry32(tid * 131 + (s.day || 0) * 7 + g.Y);
  const ids: number[] = s.rosters[tid] || [];
  const out = (id: number) => {
    const p = P[id];
    return (p.inj && !p.inj.dtd) || p.dev || (p.ctype === 'twoWay' && (p.twoWay?.games || 0) >= 50);
  };
  const avail = ids.filter(id => !out(id));
  const season = (p: any) =>
    (p.stats || [])
      .filter((x: any) => x.season === g.Y && !x.po)
      .reduce((a: any, x: any) => ({ gp: a.gp + x.gp, min: a.min + x.min }), { gp: 0, min: 0 });
  // Calibrated rotation value with staff uncertainty and availability costs.
  const val = (id: number) => {
    const p = P[id];
    return rotationValue(p, g.Y) - (p.fat || 0) * 0.04 - (p.inj?.dtd ? 2 : 0) + (r() - 0.5) * noise;
  };
  const V: Record<number, number> = {};
  avail.forEach(id => (V[id] = val(id)));
  // Best five by value with a balanced mix (at least one guard and one big, at most three of either).
  const pool = avail
    .slice()
    .sort((a, b) => V[b] - V[a])
    .slice(0, 9);
  let best: number[] = pool.slice(0, 5),
    bestScore = -1e9;
  const combos = (a: number[], k: number, start = 0, cur: number[] = []) => {
    if (cur.length === k) {
      const gN = cur.filter(id => P[id].grp === 'G').length,
        bN = cur.filter(id => P[id].grp === 'B').length;
      const sc =
        cur.reduce((t, id) => t + V[id], 0) -
        (gN < 1 ? 9 : 0) -
        (bN < 1 ? 9 : 0) -
        (gN > 3 ? 5 : 0) -
        (bN > 3 ? 5 : 0) -
        (gN + bN === 5 ? 3 : 0);
      if (sc > bestScore) {
        bestScore = sc;
        best = cur.slice();
      }
      return;
    }
    for (let i = start; i < a.length; i++) {
      cur.push(a[i]);
      combos(a, k, i + 1, cur);
      cur.pop();
    }
  };
  if (pool.length >= 5) combos(pool, 5);
  const starters = best
    .slice()
    .sort((a, b) => (({ G: 0, W: 1, B: 2 }) as any)[P[a].grp] - ({ G: 0, W: 1, B: 2 } as any)[P[b].grp] || V[b] - V[a]);
  const bench = avail.filter(id => !starters.includes(id)).sort((a, b) => V[b] - V[a]);
  const order = [...starters, ...bench, ...ids.filter(id => out(id))];
  const ROT = [34, 33, 32, 30, 28, 24, 20, 17, 14, 6, 2, 0, 0, 0, 0, 0, 0, 0];
  // Minutes by how good each is, not by where he's listed (2026-12-24: the five are listed guards first, so a star center got 28).
  const plan = rotationPlan(
      avail.map(id => ({ id, v: V[id], up: starters.includes(id) ? 6 : 0, pos: P[id].pos, grp: P[id].grp })),
      ROT,
    ),
    minutes: Record<number, number> = {};
  avail.forEach(id => (minutes[id] = Math.round(plan.minutes[id] ?? 0)));
  const lines: AdviceLine[] = [],
    cur = ids.filter(id => !out(id)),
    curStart = ids.slice(0, 5);
  const say = (pid: number, kind: AdviceLine['kind'], text: string, by = assoc.name) => lines.push({ pid, kind, text, by });
  starters
    .filter(id => !curStart.includes(id))
    .forEach(id => {
      const p = P[id],
        sn = season(p);
      say(
        id,
        'start',
        p.name +
          ' should start. ' +
          (sn.gp >= 5 && (p.per || 0) >= 17
            ? 'He’s been our most efficient guy off the bench (' + (p.per || 0).toFixed(1) + ' PER).'
            : p.grp === 'B'
              ? 'We need his size with the first unit.'
              : p.grp === 'G'
                ? 'We need another ball handler out there to start games.'
                : 'He’s the best wing we have available.'),
        sn.gp >= 5 ? ana.name : assoc.name,
      );
    });
  curStart
    .filter(id => !starters.includes(id) && !out(id))
    .forEach(id => {
      const p = P[id];
      say(
        id,
        'bench',
        'Move ' +
          p.name +
          ' to the bench. ' +
          ((p.per || 15) < 12 && season(p).gp >= 5
            ? 'His numbers have slipped (' + (p.per || 0).toFixed(1) + ' PER); a second-unit role might reset him.'
            : 'The balance is better with him leading the second unit.') +
          (p.pers?.alpha || p.pers?.mot === 'Playing time' ? ' Heads-up: he won’t like it.' : ''),
      );
    });
  curStart
    .filter(id => out(id))
    .forEach(id =>
      say(id, 'hurt', P[id].name + ' is out (' + (P[id].inj?.name || 'unavailable') + '). Don’t leave him in the starting five.', dev.name),
    );
  avail.forEach(id => {
    const p = P[id],
      sn = season(p),
      mpg = sn.gp ? sn.min / sn.gp : 0;
    if ((p.fat || 0) >= 55) {
      minutes[id] = Math.max(0, (minutes[id] || 0) - 6);
      say(id, 'rest', p.name + ' is running on fumes (fatigue ' + Math.round(p.fat) + '). Trim his minutes for a few games.', dev.name);
    } else if (p.age >= 33 && (minutes[id] || 0) > 28) {
      minutes[id] = 28;
      say(id, 'rest', 'Keep ' + p.name + ' under 28 minutes. At ' + p.age + ' we want his legs in April.', dev.name);
    }
    if (p.age <= 22 && p.pot - p.ovr >= 10 && (minutes[id] || 0) < 14) {
      minutes[id] = 14;
      say(id, 'dev', p.name + ' needs real minutes to grow (' + p.ovr + ' now, ' + p.pot + ' ceiling). Give him 12–16 a night.', dev.name);
    }
    if (sn.gp >= 8 && mpg >= 24 && (p.per || 15) < 10 && !starters.slice(0, 2).includes(id)) {
      minutes[id] = Math.max(8, (minutes[id] || 0) - 6);
      say(
        id,
        'less',
        p.name + ' is giving us ' + (p.per || 0).toFixed(1) + ' PER in ' + mpg.toFixed(0) + ' minutes. The numbers say cut that back.',
        ana.name,
      );
    }
    if (sn.gp >= 8 && mpg < 14 && (p.per || 0) >= 18) {
      minutes[id] = Math.max(minutes[id] || 0, 18);
      say(id, 'more', p.name + ' has a ' + (p.per || 0).toFixed(1) + ' PER in limited minutes. He’s earned a bigger role.', ana.name);
    }
    if (p.minMin && (minutes[id] || 0) < p.minMin)
      say(id, 'more', 'Remember ' + p.name + '’s incentive promise: at least ' + p.minMin + ' minutes.', assoc.name);
  });
  // Scale the rotation to 240 minutes (five players × 48), keeping each player's share.
  let tot = Object.values(minutes).reduce((a, b) => a + b, 0);
  if (tot > 0 && Math.abs(tot - 240) > 2) {
    const k = 240 / tot;
    Object.keys(minutes).forEach(id => (minutes[+id] = Math.min(42, Math.round(minutes[+id] * k))));
    tot = Object.values(minutes).reduce((a, b) => a + b, 0);
  }
  const summary = lines.length
    ? lines.length +
      ' suggestion' +
      (lines.length === 1 ? '' : 's') +
      '. Suggested rotation totals ' +
      Math.round(tot) +
      ' minutes (a game is 240).'
    : 'The staff likes the rotation as it is. No changes suggested.';
  void cur;
  return { staff, lines, order, minutes, summary };
}

// Apply the advice: the suggested order (starters first) and minute targets.
export function applyAdvice(g: Game, tid: number, a: Advice) {
  const P = g.db.P;
  Object.entries(a.minutes).forEach(([id, m]) => {
    P[+id].rot = m;
  });
  g.setState((st: any) => ({
    rosters: {
      ...st.rosters,
      [tid]: a.order.filter(id => st.rosters[tid].includes(id)).concat(st.rosters[tid].filter((id: number) => !a.order.includes(id))),
    },
    advice: null,
    gv: (st.gv || 0) + 1,
  }));
}

// ── Your staff's free-agent picks (the Lead Assistant, with the Head of Analytics' price check) ──
// Who to sign for the season: players we can actually get (a signing method that fits his
// asking price, with the money already spent on earlier picks taken out), ranked by what the
// team needs: a contender wants help now, a rebuilding team wants youth and upside, everyone
// wants the thin position filled and good value. Each pick comes with a short reason.
export interface FaPick {
  pid: number;
  why: string;
  kind: 'std' | 'twoWay';
}
export interface FaAdvice {
  by: Adviser; // your Lead Assistant
  ana?: Adviser | null; // your Head of Analytics: a price check on each pick
  summary: string;
  picks: FaPick[];
}
export function faAdvice(g: Game, s: any, tid: number): FaAdvice {
  const P = g.db.P,
    N = nums(g),
    ids: number[] = s.rosters[tid] || [],
    std = stdIds(g, ids),
    tw = twoWayIds(g, ids);
  const who = advisers(g, s, tid),
    by = who.lead,
    ana = who.ana;
  const rot = std.map(id => P[id]).sort((a, b) => b.ovr - a.ovr),
    eighth = rot[7]?.ovr ?? 40;
  const ranks = s.teams.map((t: any) => ({ tid: t.tid, r: teamRating(P, s.rosters[t.tid] || []) })).sort((a: any, b: any) => b.r - a.r);
  const rank = ranks.findIndex((x: any) => x.tid === tid) + 1,
    nT = ranks.length;
  const mode = rank <= 10 ? 'contend' : rank > nT - 10 ? 'rebuild' : 'middle';
  const top9 = rot.slice(0, 9),
    IDEAL: Record<string, number> = { G: 3.5, W: 3, B: 2.5 },
    WORD: Record<string, string> = { G: 'guard', W: 'wing', B: 'big' };
  const added: any[] = [],
    needOf = () => {
      const n = (['G', 'W', 'B'] as const)
        .map(k => ({ k, d: IDEAL[k] - top9.filter(p => p.grp === k).length - added.filter(p => p.grp === k).length }))
        .sort((a, b) => b.d - a.d)[0];
      return n.d >= 0.5 ? n.k : null;
    };
  let needGrp: string | null = needOf();
  const need0 = needGrp;
  const spots = Math.max(0, seasonMax(s) - std.length),
    twSpots = Math.max(0, TWO_WAY_MAX - tw.length);
  // The budget, spent as we pick.
  let roomLeft = capRoom(g, s, tid),
    mleUsed = false,
    baeUsed = false,
    roomExcUsed = false;
  const money = (x: number) => '$' + x.toFixed(x < 10 ? 2 : 1) + 'M';
  const fit = (p: any, ask: number): string | null => {
    const minS = N.min(yosOf(g, p)),
      ms = signingMethods(g, s, tid, p).filter(m => m.ok),
      m = (k: string) => ms.find(x => x.key === k);
    if (m('min') && ask <= minS * 1.25) return 'a minimum deal';
    if (m('bird') && ask <= m('bird')!.maxFirst) return 'his Bird rights';
    if (m('offer') && ask <= m('offer')!.maxFirst && ask <= Math.max(roomLeft, mleUsed ? 0 : N.NTMLE)) {
      if (roomLeft >= ask) roomLeft -= ask;
      else mleUsed = true;
      return 'an offer sheet (his team can match)';
    }
    if (m('cap') && ask <= roomLeft) {
      roomLeft -= ask;
      return 'cap space';
    }
    for (const k of ['ntmle', 'tpmle'])
      if (!mleUsed && m(k) && ask <= m(k)!.maxFirst) {
        mleUsed = true;
        return 'the mid-level exception';
      }
    if (!baeUsed && m('bae') && ask <= m('bae')!.maxFirst) {
      baeUsed = true;
      return 'the bi-annual exception';
    }
    if (!roomExcUsed && m('room') && ask <= m('room')!.maxFirst) {
      roomExcUsed = true;
      return 'the room exception';
    }
    return null;
  };
  const line = (p: any) =>
    p.gp >= 10
      ? p.pts.toFixed(1) + ' pts, ' + p.reb.toFixed(1) + ' reb, ' + p.ast.toFixed(1) + ' ast last season'
      : p.glT || p.gl?.tid != null
        ? 'playing in the CCP'
        : 'no NBA stats last season';
  const cands = (s.fa || []).map((id: number) => P[id]).filter((p: any) => p && !p.retired && !(p.abroad && p.abroad.clause === 'Buyout'));
  const score = (p: any, ask: number) => {
    const imp = Math.max(0, p.ovr - eighth),
      val = Math.max(0.5, Math.min(2, g.fair(p.ovr) / Math.max(0.5, ask))),
      young = p.age <= 24 ? Math.max(0, g.potRead(p, tid, s) - 45) : 0;
    const fits = needGrp && p.grp === needGrp ? 1 : 0;
    if (mode === 'contend') return imp * 3 + p.ovr * 0.6 + fits * 4 + val * 3 - (p.age >= 34 ? 2 : 0);
    if (mode === 'rebuild') return young * 0.9 + p.ovr * 0.35 + imp + fits * 2 + val * 3 - Math.max(0, p.age - 28) * 2.5;
    return imp * 2 + p.ovr * 0.5 + young * 0.35 + fits * 3 + val * 3 - Math.max(0, p.age - 31) * 1.5;
  };
  const ordered = cands
    .map((p: any) => {
      const ask = g.askFor(p, s);
      return { p, ask, sc: score(p, ask) };
    })
    .sort((a: any, b: any) => b.sc - a.sc);
  const picks: FaPick[] = [],
    maxStd = spots > 0 ? Math.min(spots, 4) : 1;
  for (const c of ordered) {
    if (picks.length >= maxStd) break;
    const p = c.p,
      imp = p.ovr - eighth;
    if (spots === 0 && imp < 4) continue; // roster full: only a clear upgrade is worth a cut
    const how = fit(p, c.ask);
    if (!how) continue;
    const place = rot.filter(x => x.ovr > p.ovr).length + 1,
      fair = g.fair(p.ovr);
    const nth = place === 1 ? 'our best player' : 'our ' + ordinal(place) + '-best player';
    const role =
      needGrp && p.grp === needGrp
        ? 'We’re thin at ' + WORD[needGrp] + ' and he’d be ' + nth + '.'
        : mode === 'rebuild' && p.age <= 24
          ? p.age + ' with a ' + g.potRead(p, tid, s) + ' ceiling (our read): fits the rebuild.'
          : place <= 8
            ? 'He’d be ' + nth + ': real rotation help' + (mode === 'contend' ? ' for a playoff run.' : '.')
            : 'Solid depth for the end of the bench.';
    const value = fair > c.ask * 1.2 ? ' A bargain: worth about ' + money(fair) + '.' : '';
    // The Head of Analytics' price check: what his numbers say he's worth a year against what he asks.
    const v = ana ? deptView(g, s, tid, p) : null,
      cv = v ? contractValue(g, v, c.ask) : null;
    const anTake = !ana
      ? ''
      : ' ' +
        ana.name.split(' ').slice(-1)[0] +
        ' (analytics): ' +
        (!cv
          ? 'not enough NBA numbers on him to put a price on.'
          : cv.surplus >= 1
            ? 'a bargain by the numbers, worth about ' + money(cv.worth) + '.'
            : cv.surplus >= -1
              ? 'about the right price by the numbers (' + money(cv.worth) + ').'
              : 'overpriced by the numbers, worth about ' + money(cv.worth) + '.');
    added.push(p);
    needGrp = needOf();
    const ln = line(p);
    picks.push({
      pid: p.id,
      kind: 'std',
      why:
        role +
        ' ' +
        ln[0].toUpperCase() +
        ln.slice(1) +
        '. Asking ' +
        money(c.ask) +
        ', fits ' +
        how +
        '.' +
        value +
        anTake +
        (spots === 0 ? ' Roster’s full: you’d have to waive or trade someone.' : ''),
    });
  }
  // Two-way ideas: young players with a ceiling who'd take a two-way deal.
  if (twSpots > 0)
    cands
      .filter(
        (p: any) =>
          yosOf(g, p) <= 3 && p.age <= 24 && !picks.some(x => x.pid === p.id) && (p.ovr < 52 || g.askFor(p, s) <= N.min(yosOf(g, p)) * 1.3),
      )
      .sort((a: any, b: any) => g.potRead(b, tid, s) * 0.7 + b.ovr * 0.3 - (g.potRead(a, tid, s) * 0.7 + a.ovr * 0.3))
      .slice(0, Math.min(twSpots, 2))
      .forEach((p: any) =>
        picks.push({
          pid: p.id,
          kind: 'twoWay',
          why:
            'Two-way idea: ' +
            p.age +
            ' years old, ' +
            p.ovr +
            ' now with a ' +
            g.potRead(p, tid, s) +
            ' ceiling (our read). Costs nothing against the cap; let him develop.',
        }),
      );
  const modeS =
    mode === 'contend'
      ? 'We’re a top-10 roster (' + ordinal(rank) + '), so I’m after players who help now.'
      : mode === 'rebuild'
        ? 'We’re rebuilding (' + ordinal(rank) + ' of ' + nT + ' by roster), so I’m after youth and upside, not expensive veterans.'
        : 'We’re in the middle of the pack (' + ordinal(rank) + '), so I want value: players who help now without blocking the young guys.';
  const room = capRoom(g, s, tid);
  const budgetS =
    spots === 0
      ? 'The roster is full at ' + seasonMax(s) + ', so only a clear upgrade makes sense.'
      : spots +
        ' open roster spot' +
        (spots === 1 ? '' : 's') +
        (room > 1 ? ', ' + money(room) + ' of cap space' : ', no cap space') +
        (need0 ? '; our biggest need is a ' + WORD[need0] + '.' : '.');
  const summary = modeS + ' ' + budgetS + (picks.length ? '' : ' Nobody out there we can afford would help right now.');
  return { by, ana, summary, picks };
}
const ordinal = (n: number) => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
