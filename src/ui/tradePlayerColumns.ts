import { byLast } from './sortable';

const POSITIONS = ['PG', 'G', 'SG', 'GF', 'SF', 'F', 'PF', 'FC', 'C'];

// A signed extension follows the existing deal. The current season counts until
// free agency, when the list starts with the upcoming season instead.
export function tradeContractTerm(p: any, firstSeason: number) {
  if (p.ctype === 'tenDay' || p.ctype === 'hardship')
    return { years: 10 / 365.25, end: null, label: p.ctype === 'hardship' ? 'Up to 10 days' : '10-day' };
  if (!Number.isFinite(p.exp)) return { years: null, end: null, label: '—' };
  const extension = Number.isFinite(p.ext?.yrs) ? Math.max(0, Math.trunc(p.ext.yrs)) : 0,
    end = p.exp + extension,
    years = Math.max(0, end - firstSeason + 1);
  return { years, end, label: years ? years + (years === 1 ? ' year' : ' years') : 'Expired' };
}

export function tradePlayerSortKeys(firstSeason: number) {
  return {
    name: (p: any) => byLast(p),
    pos: (p: any) => {
      const rank = POSITIONS.indexOf(p.pos);
      // Text keys start ascending in useSort: guards first, then wings and bigs.
      return rank < 0 ? null : String(rank);
    },
    age: (p: any) => (Number.isFinite(p.age) ? p.age : null),
    ovr: (p: any) => (Number.isFinite(p.ovr) ? p.ovr : null),
    pot: (p: any) => (Number.isFinite(p.pot) ? p.pot : null),
    salary: (p: any) => (Number.isFinite(p.amt) ? p.amt : null),
    length: (p: any) => tradeContractTerm(p, firstSeason).years,
  };
}
