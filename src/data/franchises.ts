import { LOUD_COLORS } from './palette';
import { nearestDiv, sideOf } from './geo';
// Ready-made franchises for expansion: each nods to what its city is known for, with
// colors, a crest glyph and the metro-area population (millions; latest census estimates:
// U.S. Census Bureau 2023 metro estimates, Statistics Canada, INEGI 2020, Eurostat).
// Cities under 1 million are kept (flagged) so you can still add them if you want.
export interface Franchise { region: string; name: string; abbr: string; conf: 'East' | 'West'; div: string; colors: [string, string]; icon: string; pop: number; known: string; mkt?: number }

export const FRANCHISES: Franchise[] = [
  // ── East ──
  { region: 'New York', name: 'Hermits', abbr: 'NY', conf: 'East', div: 'Atlantic', colors: ['#1c2541', '#c9a227'], icon: 'Tent', pop: 19.5, known: 'The Empire State and the skyline', mkt: 1.55 },
  { region: 'Philadelphia', name: 'Liberty', abbr: 'PHI', conf: 'East', div: 'Atlantic', colors: ['#3b2a1a', '#d9a441'], icon: 'Bell', pop: 6.2, known: 'The Liberty Bell', mkt: 1.2 },
  { region: 'Washington', name: 'Blossoms', abbr: 'WAS', conf: 'East', div: 'Southeast', colors: ['#1d2f55', '#e5e1d8'], icon: 'Sparkles', pop: 6.3, known: 'The cherry blossoms by the Tidal Basin, and the monuments on the National Mall' },
  { region: 'Boston', name: 'Colonials', abbr: 'BOS', conf: 'East', div: 'Atlantic', colors: ['#6b1e27', '#f0e2c4'], icon: 'Flag', pop: 4.9, known: 'Colonial history and the Freedom Trail' },
  { region: 'Miami', name: 'Flamingos', abbr: 'MIA', conf: 'East', div: 'Southeast', colors: ['#ef6f94', '#12b5b0'], icon: 'Bird', pop: 6.2, known: 'Art Deco, pink flamingos and South Beach' },
  { region: 'Orlando', name: 'Eclipse', abbr: 'ORL', conf: 'East', div: 'Southeast', colors: ['#f28c1f', '#2f6b3b'], icon: 'Moon', pop: 2.8, known: 'Solar eclipses and the rockets that launch from nearby Cape Canaveral' },
  { region: 'Jacksonville', name: 'Navigators', abbr: 'JAX', conf: 'East', div: 'Southeast', colors: ['#12355b', '#8fd3e8'], icon: 'Compass', pop: 1.7, known: 'Its naval bases and the St. Johns River' },
  { region: 'Chicago', name: 'Sloths', abbr: 'CHI', conf: 'East', div: 'Central', colors: ['#16324f', '#9bc0e3'], icon: 'TreePine', pop: 9.3, known: 'The Windy City', mkt: 1.35 },
  { region: 'Indiana', name: 'Torch', abbr: 'IND', conf: 'East', div: 'Central', colors: ['#20315f', '#e2b43b'], icon: 'Flame', pop: 2.1, known: 'Based in Indianapolis, the team takes its name from the state flag’s torch of liberty and enlightenment' },
  { region: 'Milwaukee', name: 'Brewmasters', abbr: 'MKE', conf: 'East', div: 'Central', colors: ['#6a3b16', '#f2c14e'], icon: 'Beer', pop: 1.56, known: 'Its brewing history' },
  { region: 'Louisville', name: 'Thoroughbreds', abbr: 'LOU', conf: 'East', div: 'Central', colors: ['#5c1a2e', '#d4b16a'], icon: 'Trophy', pop: 1.36, known: 'The Kentucky Derby' },
  { region: 'Buffalo', name: 'Falls', abbr: 'BUF', conf: 'East', div: 'Atlantic', colors: ['#1e4d6b', '#bfe6f0'], icon: 'Droplets', pop: 1.16, known: 'Niagara Falls next door' },
  { region: 'Rochester', name: 'Shutters', abbr: 'ROC', conf: 'East', div: 'Atlantic', colors: ['#b8860b', '#1f1f1f'], icon: 'Camera', pop: 1.06, known: 'The birthplace of the Kodak camera' },
  { region: 'Richmond', name: 'Opossums', abbr: 'RIC', conf: 'East', div: 'Southeast', colors: ['#2a2f5c', '#c8a24a'], icon: 'Moon', pop: 1.35, known: 'Patrick Henry’s “Give me liberty, or give me death!” speech at St. John’s Church, 1775', mkt: 0.8 },
  { region: 'Raleigh', name: 'Gondolas', abbr: 'RAL', conf: 'East', div: 'Southeast', colors: ['#35573a', '#e8dcc0'], icon: 'Ship', pop: 1.59, known: 'The City of Oaks', mkt: 0.8 },
  { region: 'Norfolk', name: 'Shipwrights', abbr: 'NOR', conf: 'East', div: 'Southeast', colors: ['#0d2c4a', '#c5a15a'], icon: 'ShipWheel', pop: 1.79, known: 'Shipbuilding and the world’s largest naval base' },
  { region: 'Birmingham', name: 'Vulcans', abbr: 'BHM', conf: 'East', div: 'Southeast', colors: ['#7a2e14', '#f0a13a'], icon: 'Hammer', pop: 1.18, known: 'Steel, the Magic City and its Vulcan statue' },
  { region: 'Pittsburgh', name: 'Ballerinas', abbr: 'PIT', conf: 'East', div: 'Central', colors: ['#1b1b1b', '#f0b429'], icon: 'Music', pop: 2.43, known: 'Three rivers, steel and the inclines' },
  { region: 'Memphis', name: 'Blues', abbr: 'MEM', conf: 'East', div: 'Southeast', colors: ['#1b3a6b', '#79a7d8'], icon: 'Music', pop: 1.33, known: 'Beale Street and the blues' },
  { region: 'Toronto', name: 'Towers', abbr: 'TOR', conf: 'East', div: 'Atlantic', colors: ['#24292e', '#d6452b'], icon: 'TowerControl', pop: 6.7, known: 'The CN Tower' },
  { region: 'Montreal', name: 'Voyageurs', abbr: 'MTL', conf: 'East', div: 'Atlantic', colors: ['#20306b', '#d73b3e'], icon: 'Compass', pop: 4.3, known: 'The fur-trade canoeists who opened the continent' },
  { region: 'Ottawa', name: 'Skaters', abbr: 'OTT', conf: 'East', div: 'Atlantic', colors: ['#7a1f2b', '#d9e6ef'], icon: 'Snowflake', pop: 1.5, known: 'Skating the frozen Rideau Canal' },
  { region: 'Grand Rapids', name: 'Craftsmen', abbr: 'GRR', conf: 'East', div: 'Central', colors: ['#4b3621', '#d9b48f'], icon: 'Armchair', pop: 1.1, known: 'Furniture City' },
  { region: 'London', name: 'Beefeaters', abbr: 'LDN', conf: 'East', div: 'Atlantic', colors: ['#8c1c13', '#e6c229'], icon: 'Crown', pop: 14.8, known: 'The Tower of London guards' },
  { region: 'Paris', name: 'Lumières', abbr: 'PAR', conf: 'East', div: 'Atlantic', colors: ['#12264f', '#f2d479'], icon: 'Sparkles', pop: 12.3, known: 'The City of Light' },
  { region: 'Madrid', name: 'Osos', abbr: 'MAD', conf: 'East', div: 'Atlantic', colors: ['#a3162e', '#f3d9a4'], icon: 'Castle', pop: 6.9, known: 'The bear on the city’s coat of arms' },
  { region: 'Berlin', name: 'Gatekeepers', abbr: 'BER', conf: 'East', div: 'Central', colors: ['#222222', '#d4af37'], icon: 'Landmark', pop: 6.2, known: 'The Brandenburg Gate' },
  { region: 'New Orleans', name: 'Jazz', abbr: 'NOL', conf: 'East', div: 'Southeast', colors: ['#4b2e83', '#d4af37'], icon: 'Music', pop: 0.96, known: 'The brass bands and second-line parades of the birthplace of jazz' },
  // Original teams, now expansion franchises (New York, Philadelphia and Chicago took their places).
  { region: 'Hartford', name: 'Jesters', abbr: 'HFD', conf: 'East', div: 'Atlantic', colors: ['#8e3b1f', '#f1e3c8'], icon: 'Drama', pop: 1.15, known: 'The Insurance Capital of the World', mkt: 0.75 },
  { region: 'Providence', name: 'Emus', abbr: 'PRV', conf: 'East', div: 'Atlantic', colors: ['#1f5f63', '#e9efe8'], icon: 'Award', pop: 1.68, known: 'Its jewelry-making heritage', mkt: 0.75 },
  { region: 'Columbus', name: 'Ibex', abbr: 'CBS', conf: 'East', div: 'Central', colors: ['#2d4a36', '#d8c29a'], icon: 'Anvil', pop: 2.2, known: 'The explorer it’s named after', mkt: 0.85 },
  { region: 'Tampa', name: 'Sleds', abbr: 'TPA', conf: 'East', div: 'Southeast', colors: ['#1e6f5c', '#e8f3ec'], icon: 'Wind', pop: 3.3, known: 'Sled races on a beach that never sees snow', mkt: 1.0 },
  // ── West ──
  { region: 'Phoenix', name: 'Spitfires', abbr: 'PHX', conf: 'West', div: 'Southwest', colors: ['#c1461d', '#fbe3c1'], icon: 'Flame', pop: 5.0, known: 'A mythological phoenix rising from ashes: rebirth, renewal and resilience', mkt: 1.15 },
  // Original teams, now expansion franchises (Los Angeles and Houston took their places).
  { region: 'Sacramento', name: 'Wombats', abbr: 'SAC', conf: 'West', div: 'Pacific', colors: ['#3a2f5b', '#d9a93a'], icon: 'Coffee', pop: 2.4, known: 'The 1849 Gold Rush', mkt: 0.85 },
  { region: 'Kansas City', name: 'Sailors', abbr: 'KC', conf: 'West', div: 'Northwest', colors: ['#1f2f4d', '#e4b363'], icon: 'Sailboat', pop: 2.25, known: 'Kansas City barbecue', mkt: 0.85 },
  { region: 'Los Angeles', name: 'Stars', abbr: 'LA', conf: 'West', div: 'Pacific', colors: ['#2b1a4f', '#f4c542'], icon: 'Footprints', pop: 12.8, known: 'Hollywood premieres', mkt: 1.5 },
  { region: 'Inland Empire', name: 'Groves', abbr: 'IE', conf: 'West', div: 'Pacific', colors: ['#2e6b30', '#f39a1e'], icon: 'Citrus', pop: 4.7, known: 'The citrus groves of Riverside' },
  { region: 'San Francisco', name: 'Fog', abbr: 'SF', conf: 'West', div: 'Pacific', colors: ['#8b2a1f', '#cfd8dc'], icon: 'CloudFog', pop: 4.6, known: 'Karl the Fog and the Golden Gate' },
  { region: 'Salt Lake', name: 'Gulls', abbr: 'SLC', conf: 'West', div: 'Northwest', colors: ['#1f3b63', '#eef2f5'], icon: 'Bird', pop: 1.3, known: 'The California gulls of the Great Salt Lake', mkt: .8 },
  { region: 'Houston', name: 'Caribou', abbr: 'HOU', conf: 'West', div: 'Southwest', colors: ['#141d3b', '#f26b21'], icon: 'Compass', pop: 7.5, known: 'Mission Control and the space program', mkt: 1.25 },
  { region: 'Oklahoma City', name: 'Twisters', abbr: 'OKC', conf: 'West', div: 'Southwest', colors: ['#3f4b5a', '#f4a259'], icon: 'Tornado', pop: 1.48, known: 'Tornado Alley' },
  { region: 'Tulsa', name: 'Gushers', abbr: 'TUL', conf: 'West', div: 'Southwest', colors: ['#161616', '#e0b04a'], icon: 'Fuel', pop: 1.03, known: 'The Oil Capital of the World and Route 66' },
  { region: 'Tucson', name: 'Stargazers', abbr: 'TUC', conf: 'West', div: 'Southwest', colors: ['#1a1446', '#e98a4f'], icon: 'Telescope', pop: 1.07, known: 'Dark skies and its observatories' },
  { region: 'Fresno', name: 'Harvesters', abbr: 'FRE', conf: 'West', div: 'Pacific', colors: ['#5a3d74', '#a7c957'], icon: 'Grape', pop: 1.18, known: 'The Central Valley’s raisin and grape harvest' },
  // Brooklyn left the league for Minneapolis (2026-10); the Squares can come back as an expansion team.
  { region: 'Brooklyn', name: 'Squares', abbr: 'BKN', conf: 'East', div: 'Atlantic', colors: ['#2b2b2b', '#c9894f'], icon: 'BrickWall', pop: 2.6, known: 'Brownstones and its street grid', mkt: 1.2 },
  { region: 'Calgary', name: 'Stampede', abbr: 'CGY', conf: 'West', div: 'Northwest', colors: ['#8a1c1c', '#f2c14e'], icon: 'Star', pop: 1.6, known: 'The Calgary Stampede rodeo' },
  { region: 'Edmonton', name: 'Roughnecks', abbr: 'EDM', conf: 'West', div: 'Northwest', colors: ['#16325c', '#f08a24'], icon: 'Drill', pop: 1.5, known: 'The oil sands workers' },
  { region: 'Mexico City', name: 'Águilas', abbr: 'MEX', conf: 'West', div: 'Southwest', colors: ['#0b5d3b', '#d4af37'], icon: 'Bird', pop: 22.3, known: 'The eagle on the cactus of the city’s founding', mkt: 1.3 },
  { region: 'Guadalajara', name: 'Mariachis', abbr: 'GDL', conf: 'West', div: 'Southwest', colors: ['#1a1a1a', '#c9a227'], icon: 'Guitar', pop: 5.3, known: 'The birthplace of mariachi' },
  { region: 'Monterrey', name: 'Montañeses', abbr: 'MTY', conf: 'West', div: 'Southwest', colors: ['#27496d', '#dfe7ec'], icon: 'Mountain', pop: 5.3, known: 'Cerro de la Silla and the Sierra Madre' },
  { region: 'Tijuana', name: 'Fronterizos', abbr: 'TIJ', conf: 'West', div: 'Pacific', colors: ['#b0302b', '#f2e6c9'], icon: 'Sun', pop: 2.2, known: 'The busiest border city in the world' },
  { region: 'Omaha', name: 'Stockyards', abbr: 'OMA', conf: 'West', div: 'Northwest', colors: ['#5b3a1e', '#e2c290'], icon: 'Wheat', pop: 0.98, known: 'Its stockyards and steak' },
  { region: 'Honolulu', name: 'Waves', abbr: 'HNL', conf: 'West', div: 'Pacific', colors: ['#127a7a', '#f7c8a3'], icon: 'TreePalm', pop: 0.99, known: 'Waikiki, the birthplace of modern surfing' },
  { region: 'Albuquerque', name: 'Crystals', abbr: 'ABQ', conf: 'West', div: 'Southwest', colors: ['#b5412a', '#f2d49b'], icon: 'Gem', pop: 0.92, known: 'Blue crystals, desert mesas and a Breaking Bad-inspired New Mexico identity' },
  // Temecula is in the Riverside–San Bernardino metro; this is the regional population, not the city's alone.
  { region: 'Temecula', name: 'Steel Moris', abbr: 'TSM', conf: 'West', div: 'Pacific', colors: ['#000000', '#ffffff'], icon: 'Footprints', pop: 4.7, known: 'Temecula, California; the resilient Mongolian horse, or mori', mkt: .75 },
  { region: 'Inglewood', name: 'Kings', abbr: 'ING', conf: 'West', div: 'Pacific', colors: ['#00665f', '#ffb829'], icon: 'Crown', pop: 12.8, known: 'The Forum and the Kings’ crowned lion', mkt: 1.25 },
];
// The original palette (to spot saves still wearing it), then the 2026-09 loud repaint.
export const CLASSIC_COLORS: Record<string, [string, string]> = Object.fromEntries(FRANCHISES.map(f => [f.abbr, f.colors]));
FRANCHISES.forEach(f => { if (LOUD_COLORS[f.abbr]) f.colors = LOUD_COLORS[f.abbr]; });
// Each franchise's side of Lebanon, Kansas and its nearest division there (data/geo.ts); the league
// still evens the conferences out when franchises join.
FRANCHISES.forEach(f => { const sd = sideOf(f.region); if (sd) { f.conf = sd; f.div = nearestDiv(sd, f.region); } });

// Market size from metro population (a multiplier on revenue and free-agent appeal).
export const marketOf = (f: Franchise) => f.mkt ?? +Math.max(0.65, Math.min(1.45, 0.65 + Math.log10(Math.max(1, f.pop)) * 0.55)).toFixed(2);
