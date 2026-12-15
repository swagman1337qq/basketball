import type { Game } from '../engine/Game';

const complete = (s: any, year: number) => !!s.awards?.[year] && (s.history || []).some((h: any) => h.year === year && h.champ != null);

/** Only an official completed season enters the summary; completion survives a reload. */
export function pendingSeasonRecapYear(s: any, year: number): number | null {
  return s.po?.champ != null && (s.seasonRecapSeen ?? 0) < year && complete(s, year) ? year : null;
}

export function seasonRecapYear(s: any, year: number): number | null {
  const requested = s.seasonRecapOpen;
  if (requested != null && complete(s, requested)) return requested;
  return pendingSeasonRecapYear(s, year);
}

export function openSeasonRecap(s: any, year: number) {
  return {
    screen: 'seasonRecap',
    seasonRecapOpen: year,
    seasonRecapStarted: Math.max(s.seasonRecapStarted || 0, year),
    modal: false,
    teamModal: null,
    boxId: null,
    listModal: null,
    q: '',
    navTick: (s.navTick || 0) + 1,
  };
}

/** Route once, after a watched game/simulation and other open UI have finished. */
export function automaticSeasonRecap(s: any, year: number) {
  const pending = pendingSeasonRecapYear(s, year);
  if (
    pending == null ||
    (s.seasonRecapStarted || 0) >= pending ||
    (s.seasonRecapOpen != null && s.seasonRecapOpen !== pending) ||
    s.screen === 'game' ||
    s.simming ||
    s.modal ||
    s.teamModal != null ||
    s.listModal ||
    s.boxId ||
    s.dialog ||
    s.coachPid != null ||
    s.anPid != null ||
    s.gmSetup ||
    s.tour != null ||
    s.specPick
  )
    return null;
  return openSeasonRecap(s, pending);
}

export function dismissSeasonRecap(s: any, year: number) {
  return { seasonRecapSeen: Math.max(s.seasonRecapSeen || 0, year), seasonRecapOpen: null };
}

export function continueSeasonRecap(s: any, currentYear: number, year: number) {
  const finishing = pendingSeasonRecapYear(s, currentYear) === year;
  const letter = finishing && !s.spectator && s.letters?.[year]?.length > 0 && (s.letterUnread === year || s.letterOpen === year);
  return {
    ...dismissSeasonRecap(s, year),
    screen: finishing ? 'playoffs' : 'awards',
    awardsYear: finishing ? null : year,
    ...(letter ? { letterOpen: year, letterUnread: s.letterUnread === year ? null : s.letterUnread } : {}),
  };
}

export function seasonRecap(g: Game, year: number) {
  const s = g.state,
    a = s.awards?.[year];
  if (!a) return null;
  const history = (s.history || []).find((h: any) => h.year === year);
  const teams =
    history?.teams || (year === g.Y ? Object.fromEntries(s.teams.map((t: any) => [t.tid, { ...t, name: t.region + ' ' + t.name }])) : {});
  const team = (tid: number) => ({
    tid,
    name: teams[tid]?.name || (s.teams[tid] ? s.teams[tid].region + ' ' + s.teams[tid].name : 'Unknown team'),
    abbr: teams[tid]?.abbr || s.teams[tid]?.abbr || '—',
  });
  const player = (pid: number, defense = false, entry?: any) => {
    const p = g.db.P[pid],
      t = p ? g.seasonTotals(p, year) : null;
    const tid = entry?.tid ?? t?._tid ?? (p?.stats || []).find((r: any) => r.season === year && !r.po)?.tid;
    const v = (k: string) => (t?.gp ? ((t[k] || 0) / t.gp).toFixed(1) : '—');
    const reb = t?.gp ? (((t.orb || 0) + (t.drb || 0)) / t.gp).toFixed(1) : '—';
    const line = !t?.gp
      ? 'No season statistics recorded.'
      : defense
        ? reb + ' REB · ' + v('blk') + ' BLK · ' + v('stl') + ' STL'
        : v('pts') + ' PTS · ' + reb + ' REB · ' + v('ast') + ' AST';
    return { ...team(tid), pid, name: p?.name || 'Unknown player', pos: p?.pos || '', line: entry?.line || line };
  };
  const classic = [
    ['mvp', 'Most Valuable Player'],
    ['dpoy', 'Defensive Player of the Year'],
    ['roy', 'Rookie of the Year'],
    ['smoy', 'Sixth Man of the Year'],
    ['mip', 'Most Improved Player'],
  ];
  const individuals = a.list
    ? (a.defs || [])
        .filter((d: any) => !d.numTeams && !d.statRange)
        .map((d: any) => ({ key: d.shortName, title: d.name, entry: a.list[d.shortName]?.[0] }))
    : classic.map(([key, title]) => ({ key, title, entry: a[key]?.[0] }));
  const definitions = a.defs?.filter((d: any) => d.numTeams) || [];
  const groups = a.teams
    ? Object.entries(a.teams).map(([key, teams]) => ({
        key,
        title: definitions.find((d: any) => d.shortName === key)?.name || key,
        defense: definitions.find((d: any) => d.shortName === key)?.showStats === 'defense',
        teams,
      }))
    : [
        { key: 'ALL', title: 'All-League', teams: a.allLeague || [] },
        { key: 'DEF', title: 'All-Defensive', defense: true, teams: a.allDef || [] },
        { key: 'ALR', title: 'All-Rookie', teams: a.teams?.ALR || [a.allRookie || []] },
      ];
  const conferences = [
    ...new Set(
      Object.values(teams)
        .map((t: any) => t.conf)
        .filter(Boolean),
    ),
  ];
  return {
    year,
    champion: history?.champ != null ? team(history.champ) : null,
    finalsMvp: a.fmvp ? player(a.fmvp.pid, false, a.fmvp) : null,
    conferenceMvps: Object.entries(a.sfmvp || {})
      .filter(([, e]) => e)
      .map(([conf, e]: any) => ({ conf, ...player(e.pid, false, e) })),
    bestRecords: conferences
      .map(conf => {
        const best = Object.entries(teams)
          .filter(([, t]: any) => t.conf === conf)
          .sort(([, x]: any, [, y]: any) => y.w / (y.w + y.l || 1) - x.w / (x.w + x.l || 1) || y.w - x.w)[0];
        return best ? { conf, ...team(+best[0]), record: (best[1] as any).w + '–' + (best[1] as any).l } : null;
      })
      .filter(Boolean),
    individuals: individuals.map((d: any) => ({
      key: d.key,
      title: d.title,
      winner: d.entry ? player(d.entry.pid, d.key === 'DPOY' || d.key === 'dpoy', d.entry) : null,
    })),
    coach: a.coy?.[0]
      ? {
          ...a.coy[0],
          ...team(a.coy[0].tid),
          name: a.coy[0].name === 'You (GM & head coach)' ? s.gm?.name || s.teams[a.coy[0].tid]?.gm || a.coy[0].name : a.coy[0].name,
        }
      : null,
    groups: groups.map((d: any) => ({ ...d, teams: d.teams.map((ids: number[]) => ids.map(pid => player(pid, !!d.defense))) })),
  };
}
