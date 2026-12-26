// The trades NBA teams made in 2026-27, as of December 26, 2026 (sources and what was simplified: docs/REAL_EVENTS.md). In a
// league with real players each one happens on its date (engine/realTrades.ts). To add one, add an entry.
export interface RealTrade {
  id: string; // in s.realDone once its day has come
  at: [year: number, month: number, day: number];
  a: string; b: string; // the two teams (NBA codes)
  aP: string[]; bP: string[]; // the players each one sends
  // The picks each one sends: 'draft-round-original team'. A share of several teams' picks (data/realPicks.ts PICK_POOLS) goes by
  // the pick that stands in its place there.
  aK?: string[]; bK?: string[];
  prot?: Record<string, number>; // a pick the team that sends it keeps if it lands in the first N
  also?: string; // what else changed hands in real life and isn't in the game
}
export const REAL_TRADES: RealTrade[] = [
  {
    id: 'trade-clifford', at: [2026, 11, 8], a: 'OKC', b: 'SAC',
    aP: [], bP: ['Nique Clifford'],
    aK: ['2028-2-UTA', '2030-2-MIN'],
  },
  {
    id: 'trade-murray', at: [2026, 12, 3], a: 'PHX', b: 'NOP',
    aP: ['Jalen Green'], bP: ['Dejounte Murray'],
    bK: ['2033-2-NOP'],
    also: '{a} also got the right to swap 2032 second-round picks, and {b} got $3M in cash',
  },
  {
    id: 'trade-murphy', at: [2026, 12, 11], a: 'BKN', b: 'NOP',
    aP: ['Michael Porter Jr.', 'Terance Mann'], bP: ['Trey Murphy III', 'Jordan Poole'],
    aK: ['2027-1-NYK', '2029-1-PHX', '2027-2-LAL', '2028-2-BKN'],
    prot: { '2027-1-NYK': 16 },
  },
  {
    id: 'trade-gordon', at: [2026, 12, 16], a: 'DEN', b: 'LAC',
    aP: ['Aaron Gordon', 'Zeke Nnaji'], bP: ['Rui Hachimura', 'Derrick Jones Jr.', 'Kris Dunn'],
    aK: ['2031-1-CLE', '2032-2-SAC'],
  },
];
