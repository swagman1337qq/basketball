import sd from '../assets/team-logos/sd-vintage.webp';
import van from '../assets/team-logos/van-vintage.webp';
import sj from '../assets/team-logos/sj-vintage.webp';
import sa from '../assets/team-logos/sa-vintage.webp';
import det from '../assets/team-logos/det-vintage.webp';
import waz from '../assets/team-logos/waz-vintage.webp';
import bhm from '../assets/team-logos/bhm-vintage.webp';
import phi from '../assets/team-logos/phi-vintage.webp';
import oak from '../assets/team-logos/oak-vintage.webp';
import nsh from '../assets/team-logos/nsh-vintage.webp';
import cle from '../assets/team-logos/cle-vintage.webp';
import cha from '../assets/team-logos/cha-vintage.webp';
import atl from '../assets/team-logos/atl-vintage.webp';
import aus from '../assets/team-logos/aus-vintage.webp';
import bal from '../assets/team-logos/bal-vintage.webp';
import chi from '../assets/team-logos/chi-vintage.webp';
import cin from '../assets/team-logos/cin-vintage.webp';
import dal from '../assets/team-logos/dal-vintage.webp';
import den from '../assets/team-logos/den-vintage.webp';
import hou from '../assets/team-logos/hou-vintage.webp';
import inl from '../assets/team-logos/inl-vintage.webp';
import lv from '../assets/team-logos/lv-vintage.webp';
import min from '../assets/team-logos/min-vintage.webp';
import ny from '../assets/team-logos/ny-vintage.webp';
import nwk from '../assets/team-logos/nwk-vintage.webp';
import por from '../assets/team-logos/por-vintage.webp';
import ric from '../assets/team-logos/ric-vintage.webp';
import sea from '../assets/team-logos/sea-vintage.webp';
import stl from '../assets/team-logos/stl-vintage.webp';
import phx from '../assets/team-logos/phx-vintage.webp';
import was from '../assets/team-logos/was-vintage.webp';
import abq from '../assets/team-logos/abq-vintage.webp';
import tsm from '../assets/team-logos/tsm-vintage.webp';
import ind from '../assets/team-logos/ind-vintage.webp';
import orl from '../assets/team-logos/orl-vintage.webp';
import nol from '../assets/team-logos/nol-vintage.webp';
import bos from '../assets/team-logos/bos-vintage.webp';
import bkn from '../assets/team-logos/bkn-vintage.webp';
import mia from '../assets/team-logos/mia-vintage.webp';
import mem from '../assets/team-logos/mem-vintage.webp';
import mke from '../assets/team-logos/mke-vintage.webp';
import okc from '../assets/team-logos/okc-vintage.webp';
import sac from '../assets/team-logos/sac-vintage.webp';
import slc from '../assets/team-logos/slc-vintage.webp';
import sf from '../assets/team-logos/sf-vintage.webp';
import ing from '../assets/team-logos/ing-vintage.webp';
import tor from '../assets/team-logos/tor-vintage.webp';

interface ApprovedLogo {
  src: string;
  label: string;
  choice: number;
  defaultOnly?: boolean;
  previousLabel?: string;
}

/** Selected franchise artwork. The December expansion set respects custom team branding. */
export const APPROVED_TEAM_LOGOS: Record<string, ApprovedLogo> = {
  IND: { src: ind, label: 'Indiana Torch', choice: 5, defaultOnly: true, previousLabel: 'Indianapolis Crossroads' },
  ORL: { src: orl, label: 'Orlando Eclipse', choice: 3, defaultOnly: true, previousLabel: 'Orlando Citrus' },
  NOL: { src: nol, label: 'New Orleans Jazz', choice: 4, defaultOnly: true, previousLabel: 'New Orleans Second Liners' },
  BOS: { src: bos, label: 'Boston Colonials', choice: 4, defaultOnly: true },
  BKN: { src: bkn, label: 'Brooklyn Squares', choice: 5, defaultOnly: true },
  MIA: { src: mia, label: 'Miami Flamingos', choice: 1, defaultOnly: true },
  MEM: { src: mem, label: 'Memphis Blues', choice: 1, defaultOnly: true },
  MKE: { src: mke, label: 'Milwaukee Brewmasters', choice: 2, defaultOnly: true },
  OKC: { src: okc, label: 'Oklahoma City Twisters', choice: 3, defaultOnly: true },
  SAC: { src: sac, label: 'Sacramento Wombats', choice: 2, defaultOnly: true },
  SLC: { src: slc, label: 'Salt Lake Gulls', choice: 1, defaultOnly: true },
  SF: { src: sf, label: 'San Francisco Fog', choice: 1, defaultOnly: true },
  ING: { src: ing, label: 'Inglewood Kings', choice: 8, defaultOnly: true },
  TOR: { src: tor, label: 'Toronto Towers', choice: 5, defaultOnly: true },
  PHX: { src: phx, label: 'Phoenix Spitfires', choice: 2 },
  WAS: { src: was, label: 'Washington Blossoms', choice: 1 },
  ABQ: { src: abq, label: 'Albuquerque Crystals', choice: 2 },
  TSM: { src: tsm, label: 'Temecula Steel Moris', choice: 3 },
  ATL: { src: atl, label: 'Atlanta Snowplows', choice: 2 },
  AUS: { src: aus, label: 'Austin Vampires', choice: 2 },
  BAL: { src: bal, label: 'Baltimore Camels', choice: 3 },
  CHI: { src: chi, label: 'Chicago Sloths', choice: 3 },
  CIN: { src: cin, label: 'Cincinnati Narwhals', choice: 2 },
  DAL: { src: dal, label: 'Dallas Lariats', choice: 3 },
  DEN: { src: den, label: 'Denver Deep', choice: 2 },
  HOU: { src: hou, label: 'Houston Caribou', choice: 2 },
  INL: { src: inl, label: 'Iŋaliq Ivories', choice: 1 },
  LV: { src: lv, label: 'Las Vegas Neon', choice: 3 },
  MIN: { src: min, label: 'Minneapolis Marauders', choice: 3 },
  NY: { src: ny, label: 'New York Hermits', choice: 3 },
  NWK: { src: nwk, label: 'Newark Navigators', choice: 2 },
  POR: { src: por, label: 'Portland Pines', choice: 3 },
  RIC: { src: ric, label: 'Richmond Opossums', choice: 2 },
  SEA: { src: sea, label: 'Seattle Scorpions', choice: 1 },
  STL: { src: stl, label: 'St. Louis Puffins', choice: 2 },
  CHA: { src: cha, label: 'Charlotte Racers', choice: 3 },
  CLE: { src: cle, label: 'Cleveland Cyclones', choice: 1 },
  NSH: { src: nsh, label: 'Nashville Owls', choice: 1 },
  OAK: { src: oak, label: 'Oakland Panthers', choice: 1 },
  PHI: { src: phi, label: 'Philadelphia Liberty', choice: 1 },
  BHM: { src: bhm, label: 'Birmingham Vulcans', choice: 2 },
  WAZ: { src: waz, label: 'Wazíbló Dragoons', choice: 1 },
  DET: { src: det, label: 'Detroit Groove', choice: 1 },
  SA: { src: sa, label: 'San Antonio Valor', choice: 2 },
  SJ: { src: sj, label: 'San Jose Electric', choice: 1 },
  VAN: { src: van, label: 'Vancouver Cascades', choice: 1 },
  SD: { src: sd, label: 'San Diego Hawks', choice: 3 },
};
