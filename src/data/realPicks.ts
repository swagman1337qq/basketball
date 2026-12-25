// Who owns the draft picks of 2027 to 2033 on opening night of 2026-27, as the NBA's trades left them (NBA codes; the list is
// in nba-2026-27.json `picks`, how it was read and what was simplified: docs/REAL_PICKS.md). engine/realPicks.ts turns it into
// a league's picks. A pick that isn't named here is its own team's.

// Picks that belong to one other team: [draft, round, 'FROM>TO ...'].
export const PICKS_TRADED: [yr: number, rd: 1 | 2, picks: string][] = [
  [2027, 1, 'NYK>BKN PHX>HOU ATL>SAS DAL>CHA MIA>CHA LAL>MEM SAS>OKC'],
  [2027, 2, 'LAL>BKN MEM>CHA CLE>CHI UTA>IND WAS>NYK CHI>OKC MIN>POR DEN>UTA LAC>UTA CHA>SAC'],
  [2028, 1, 'ORL>POR'],
  [2028, 2, 'ATL>BKN MEM>BKN HOU>CHA ORL>CHA MIN>DEN DAL>LAC SAC>POR UTA>OKC NOP>SAS CLE>UTA DEN>WAS'],
  [2029, 1, 'NYK>BKN LAL>DAL DEN>OKC IND>LAC'],
  [2029, 2, 'CLE>ATL DAL>BKN GSW>BKN MEM>BKN HOU>MEM LAL>MEM POR>MEM PHX>NYK SAC>NYK BOS>OKC LAC>SAS NOP>SAS DEN>CHA MIN>CHA'],
  [2030, 1, 'GSW>MEM ORL>MEM'],
  [2030, 2, 'NYK>ATL BOS>BKN DAL>BKN LAL>BKN TOR>LAC PHI>NYK ATL>OKC MIN>OKC MIL>ORL CLE>SAS SAC>SAS'],
  [2031, 1, 'PHI>BOS NYK>BKN CLE>DEN PHX>MEM MIA>MIL MIN>SAC LAL>UTA TOR>LAC'],
  [2031, 2, 'LAL>BKN MIL>CHA PHX>CHA DEN>CHI NYK>CHI SAC>DEN DAL>DET WAS>LAL TOR>NOP DET>OKC'],
  [2032, 1, 'DEN>BKN'],
  [2032, 2, 'DEN>BKN MIA>BKN TOR>BKN MIL>CHA MIN>CHA SAC>DEN WAS>LAL DAL>NYK ATL>OKC LAL>OKC CLE>UTA'],
  [2033, 1, 'MIN>CHA PHX>CHA MIA>MIL LAL>UTA TOR>LAC'],
  [2033, 2, 'SAC>ATL HOU>CHA MIN>CHA TOR>LAC OKC>MEM WAS>MEM MIA>MIL PHX>NYK DAL>WAS'],
];

// A condition on a pick. `top`: it lands in the first `top` of the draft; `over`: it lands after pick `over`. Then it goes to
// `to` (left out: the team it came from, or in a pool whoever holds that place keeps it) and the team that loses it gets
// `alt` instead (for: of that place in the pool). An `alt` pick can have a condition of its own; from: the debt on that pick
// moves to this one; home: the debt on it is off.
export interface AltCode { pick: string; top?: number; alt?: AltCode[]; from?: string; home?: true }
export interface CondCode { top?: number; over?: number; to?: string; alt?: AltCode[] }

// Pools: several teams' picks shared out by where they land, best first ('BKN HOU: HOU BKN' = Houston gets the better of the
// two). A lower-case name is a result used further on. `out`: a condition on what comes out, by place in the list of owners
// (0 = the first owner named); `in`: a condition on what goes in: the pick leaves the pool and takes place `at`.
export interface PoolCode {
  yr: number; rd: 1 | 2; rule: string;
  out?: Record<number, CondCode>;
  in?: Record<string, CondCode & { at: number | string; for?: number }>;
  lose?: Record<string, number>; // a pick that can be called away (another pick's `alt`), and the place that goes with it
}
// Denver owes Oklahoma City two firsts, the second at least two years after the first and by 2030. The first can roll over to
// 2028 and 2029, which moves the second to 2030 and then cancels it.
const DEN_2028: AltCode[] = [
  { pick: '2030-1-DEN', from: '2029-1-DEN', top: 5 },
  { pick: '2028-1-DEN', top: 5, alt: [{ pick: '2030-1-DEN', home: true }, { pick: '2029-1-DEN', top: 5, alt: [{ pick: '2029-2-DEN' }] }] },
];
export const PICK_POOLS: PoolCode[] = [
  { yr: 2027, rd: 1, rule: 'BKN HOU: HOU BKN' },
  { yr: 2027, rd: 1, rule: 'NOP MIL: NOP ATL', out: { 1: { top: 4, to: 'NOP' } } },
  { yr: 2027, rd: 1, rule: 'UTA CLE MIN: MEM UTA PHX', in: { UTA: { top: 5, at: 1 } } },
  { yr: 2027, rd: 1, rule: 'OKC DEN LAC: OKC OKC x; x TOR: LAC TOR', in: { DEN: { top: 5, at: 1, to: 'DEN', for: 1, alt: DEN_2028 } } },
  { yr: 2027, rd: 2, rule: 'NOP POR: CHA POR', out: { 1: { over: 55, to: 'HOU' } } },
  { yr: 2027, rd: 2, rule: 'BKN DAL: WAS MIL' },
  { yr: 2027, rd: 2, rule: 'BOS ORL: UTA PHX' },
  { yr: 2027, rd: 2, rule: 'GSW PHX: g WAS; OKC HOU IND MIA: a NOP NYK b; b SAS: SAS MIA; PHI a g: PHI WAS PHI' },
  { yr: 2028, rd: 1, rule: 'CHA MIN: CHA MIN' },
  { yr: 2028, rd: 1, rule: 'DAL OKC: OKC DAL' },
  { yr: 2028, rd: 1, rule: 'UTA CLE: u v; u LAL: UTA LAL; v ATL: ATL CLE' },
  { yr: 2028, rd: 1, rule: 'BOS SAS: SAS z; z LAC: BOS PHI', in: { BOS: { top: 1, at: 'z', for: 0, alt: [{ pick: '2028-2-BOS' }] }, LAC: { over: 16, at: 2, to: 'BOS' } } },
  { yr: 2028, rd: 1, rule: 'PHI BKN PHX NYK: BKN BKN NYK x; x WAS: y PHX; POR MIL: POR m; y m: WAS MIL', in: { PHI: { top: 8, at: 1, to: 'PHI', for: 1, alt: [{ pick: '2028-2-PHI' }] } } },
  { yr: 2028, rd: 2, rule: 'CHA LAC: CHA w; DET w MIA NYK: DET DET DET UTA', in: { DET: { over: 55, at: 3, to: 'PHI' } }, lose: { MIA: 2 } },
  { yr: 2028, rd: 2, rule: 'IND PHX: i NYK; i CHI: CHI IND' },
  { yr: 2028, rd: 2, rule: 'GSW MIL OKC: BOS PHI PHI' },
  { yr: 2028, rd: 2, rule: 'LAL WAS: ORL WAS' },
  { yr: 2029, rd: 1, rule: 'HOU DAL PHX: HOU HOU BKN' },
  { yr: 2029, rd: 1, rule: 'UTA CLE MIN: UTA UTA CHA', in: { MIN: { top: 5, at: 1, to: 'MIN', for: 1, alt: [{ pick: '2029-2-MIN' }] } } },
  { yr: 2029, rd: 1, rule: 'MEM ORL: MEM ORL', in: { ORL: { top: 2, at: 1, for: 0, alt: [{ pick: '2029-2-ORL' }] } } },
  { yr: 2029, rd: 1, rule: 'PHI LAC: PHI LAC', in: { LAC: { top: 3, at: 1 } } },
  { yr: 2029, rd: 1, rule: 'POR BOS MIL: POR WAS POR' },
  { yr: 2029, rd: 2, rule: 'ATL MIA: CHA OKC' },
  { yr: 2029, rd: 2, rule: 'DET MIL NYK: DET DET CHI' },
  { yr: 2029, rd: 2, rule: 'IND WAS: IND POR' },
  { yr: 2030, rd: 1, rule: 'SAS DAL: s DAL; s MIN: SAS m; m CHA: CHA MIN', in: { MIN: { top: 1, at: 'm' } } },
  { yr: 2030, rd: 1, rule: 'WAS PHX: WAS p; p MEM: MEM PHX' },
  { yr: 2030, rd: 1, rule: 'LAL UTA: UTA LAL' },
  { yr: 2030, rd: 1, rule: 'MIL POR: POR q; q MIA: MIL MIA' },
  { yr: 2030, rd: 2, rule: 'PHX POR: h WAS; h WAS: BOS PHI' },
  { yr: 2030, rd: 2, rule: 'LAC UTA: CHA UTA' },
  { yr: 2030, rd: 2, rule: 'CHI IND: CHI IND' },
  { yr: 2030, rd: 2, rule: 'DEN HOU MIA: MEM OKC OKC' },
  { yr: 2030, rd: 2, rule: 'NOP ORL: ORL NOP' },
  { yr: 2031, rd: 1, rule: 'SAS SAC: SAS SAC' },
  { yr: 2031, rd: 2, rule: 'BOS CLE: UTA BOS' },
  { yr: 2031, rd: 2, rule: 'MIN GSW: CHI DET' },
  { yr: 2031, rd: 2, rule: 'ATL HOU: OKC HOU', in: { HOU: { over: 55, at: 1, to: 'BOS' } } },
  { yr: 2031, rd: 2, rule: 'IND MIA: WAS r; r MEM: MEM IND' },
  { yr: 2031, rd: 2, rule: 'NOP ORL: ORL OKC' },
  { yr: 2032, rd: 2, rule: 'HOU PHX: CHI PHX' },
  { yr: 2032, rd: 2, rule: 'MEM PHI: e PHI; e UTA: MEM WAS' },
];

// Conditions on single picks.
export const PICK_CONDS: Record<string, CondCode> = {
  '2027-1-DAL': { top: 2, alt: [{ pick: '2028-2-MIA' }] },
  '2027-1-MIA': { top: 14, alt: [{ pick: '2028-1-MIA' }] },
  '2027-1-LAL': { top: 4, alt: [{ pick: '2027-2-LAL' }] },
  '2027-1-SAS': { top: 16, to: 'SAC', alt: [{ pick: '2027-2-SAC' }, { pick: '2027-2-CHA' }] },
  '2027-2-ATL': { over: 55, to: 'DAL' },
  '2028-2-BOS': { over: 45, to: 'NYK' },
  '2028-2-DEN': { top: 33 },
  '2029-1-DEN': { top: 5, alt: [{ pick: '2030-1-DEN', top: 5 }] },
  '2030-1-GSW': { top: 20, alt: [{ pick: '2030-2-GSW' }] },
  '2030-2-CHA': { over: 55, to: 'BOS' },
  '2030-2-MEM': { over: 50, to: 'MIN' },
  '2032-2-GSW': { over: 50, to: 'MEM' },
};
