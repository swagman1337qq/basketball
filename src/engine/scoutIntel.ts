// Scouting intel: what a scout learns by watching. Each month an assigned scout adds intel on every prospect in his region, and a
// scout who follows a player personally learns much faster. The longer they watch, the tighter the read (scoutReport.ts).
import type { Game } from './Game';

// Each month an assigned scout adds intel on every prospect in his region (more with
// skill, specialty and budget); focused prospects get triple. Margins divide by intelF.
export function intelF(s: any, pid: number) {
  const v = (s.intel || {})[pid] || 0;
  return 1 + Math.min(v, 12) / 6;
}
export function scoutTick(g: Game, s: any) {
  const P = g.db.P,
    intel = { ...(s.intel || {}) },
    budget = s.budget?.Scouting ?? 4,
    bF = 0.6 + budget / 10;
  const pros = [g.Y, g.Y + 1, g.Y + 2].flatMap(y => g.db.cls[y] || []);
  // Each prospect's region, and how many prospects share it (computed once, not per prospect).
  const regOf = new Map<number, string>(),
    perReg: Record<string, number> = {};
  pros.forEach(id => {
    const p = P[id],
      reg = g.regionKey((p.from && p.from.country) || p.raised);
    regOf.set(id, reg);
    perReg[reg] = (perReg[reg] || 0) + 1;
  });
  pros.forEach(id => {
    const reg = regOf.get(id)!;
    const sc = (s.scouts || []).filter(x => x.assign === reg);
    if (!sc.length) return;
    const gain =
      (sc.reduce((a, x) => a + (x.spec === reg ? 1 : 0.6) * (0.5 + x.skill * 0.15), 0) * bF * ((s.scoutFocus || []).includes(id) ? 3 : 1)) /
      Math.max(1, perReg[reg] / 8);
    intel[id] = +Math.min(12, (intel[id] || 0) + gain).toFixed(2);
  });
  // Players a scout follows personally (right-click → assign on the draft board): much faster than
  // regional coverage, split between everyone he follows, better in his own region.
  const asg: Record<number, string> = s.scoutAssign || {},
    load: Record<string, number> = {};
  Object.values(asg).forEach(n => (load[n] = (load[n] || 0) + 1));
  Object.entries(asg).forEach(([k, n]) => {
    const id = +k,
      p = P[id],
      x = (s.scouts || []).find((y: any) => y.name === n);
    if (!p || !x || p.retired) return;
    const reg = g.regionKey((p.from && p.from.country) || p.raised),
      per = ((x.spec === reg ? 1.3 : 0.9) * (0.5 + x.skill * 0.15) * bF * 2.4) / Math.sqrt(load[n]);
    intel[id] = +Math.min(12, (intel[id] || 0) + per).toFixed(2);
  });
  // Players on the scouting list outside the draft classes (NBA players, free agents):
  // the best pro scout adds intel every month.
  const best = Math.max(0, ...(s.scouts || []).map((x: any) => x.skill));
  (s.scoutList || [])
    .filter((id: number) => !pros.includes(id) && P[id] && !P[id].retired)
    .forEach((id: number) => {
      intel[id] = +Math.min(12, (intel[id] || 0) + (1 + best * 0.3) * bF).toFixed(2);
    });
  return intel;
}

// Personal scouting: which scout follows which players. Each scout can follow PERSONAL_MAX at once.
export const PERSONAL_MAX = 8;
export function assignScout(g: Game, name: string, ids: number[]): string {
  let msg = '';
  g.setState((st: any) => {
    // Players you assign by hand always win: they bump the scout's own brief picks (scoutBrief.ts)
    // and only your hand-picked players count against his limit.
    const asg = { ...(st.scoutAssign || {}) },
      picks = { ...(st.briefPicks || {}) };
    const manual = () => Object.keys(asg).filter(k => asg[+k] === name && !picks[+k]).length;
    const add = ids.filter(id => asg[id] !== name || picks[id]),
      room = Math.max(0, PERSONAL_MAX - manual()),
      take = add.slice(0, room);
    take.forEach(id => {
      asg[id] = name;
      delete picks[id];
    });
    const auto = Object.keys(picks).filter(k => picks[+k].by === name);
    while (Object.values(asg).filter(n => n === name).length > PERSONAL_MAX && auto.length) {
      const k = +auto.pop()!;
      delete picks[k];
      delete asg[k];
    }
    msg = take.length
      ? name +
        ' will follow ' +
        take.length +
        ' player' +
        (take.length === 1 ? '' : 's') +
        ' personally' +
        (add.length > take.length
          ? '; ' + (add.length - take.length) + ' not added (a scout can follow ' + PERSONAL_MAX + ' you picked at a time)'
          : '') +
        '.'
      : name + ' is already following ' + PERSONAL_MAX + ' players you picked. Free him up first.';
    return { scoutAssign: asg, briefPicks: picks };
  });
  return msg;
}
export function unassignScout(g: Game, ids: number[]) {
  g.setState((st: any) => {
    const asg = { ...(st.scoutAssign || {}) },
      picks = { ...(st.briefPicks || {}) };
    ids.forEach(id => {
      delete asg[id];
      delete picks[id];
    });
    return { scoutAssign: asg, briefPicks: picks };
  });
}
