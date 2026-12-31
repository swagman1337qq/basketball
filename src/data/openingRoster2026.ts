import roster from './nba-2026-27.json';
import honors from './nba-honors.json';
import personalities from './nba-personalities.json';
import staff from './nba-staff-2026-27.json';
import draft from './nba-draft-2027.json';
import type { RealRoster } from '../engine/realRoster';
import type { RealProspect } from '../engine/realDraft';
import type { RealStaff } from '../engine/realStaff';
import type { RealHonors } from '../engine/honors';
import type { RealPersonalities } from '../engine/realPersonality';

// NBA 11:45 PM ET reports, first game per team, Out for injury or illness only.
// See docs/REAL_ROSTER_FORMAT.md for links and unmatched names. Days are estimates
// of time left at the start of the simulation, not the original injury duration.
const openingInjuries: NonNullable<RealRoster['openingInjuries']> = {
  // October 20
  'Devin Carter': ['Illness', 2],
  'Dominick Barlow': ['Lower back stress reaction', 42],
  'Tacko Fall': ['Left quad strain', 12],
  'Ariel Hukporti': ['Torn right Achilles', 315],
  'Dean Wade': ['Sprained left ankle', 5],
  'Thomas Sorber': ['Right knee surgery recovery', 35],
  'Nikola Topić': ['Lower back surgery recovery', 28],
  'Tobias Harris': ['Left calf strain', 14],
  'Jayden Quaintance': ['Right knee surgery recovery', 84],

  // October 21
  'Mouhamed Gueye': ['Fractured left foot', 35],
  'Henri Veesaar': ['Torn right ACL', 300],
  'Anthony Black': ['Sprained right ankle', 7],
  'Jonathan Isaac': ['Left knee management', 2],
  'Izaiyah Nelson': ['Left ankle recovery', 14],
  'Noah Penda': ['Partial right hamstring tear', 35],
  'AJ Dybantsa': ['Sprained left ankle', 10],
  'Tristan Vukčević': ['Left hip impingement', 14],
  'Jamir Watkins': ['Left ACL surgery recovery', 230],
  'Kylan Boswell': ['Right knee surgery recovery', 42],
  'Kon Knueppel': ['Left hamstring strain', 10],
  'Coby White': ['Left calf strain', 14],
  'Grant Williams': ['Right hamstring strain', 10],
  'Tyler Bilodeau': ['Sprained right shoulder', 10],
  'Nic Claxton': ['Left hamstring strain', 14],
  'Jordan Hawkins': ['Stomach illness', 2],
  'Dailyn Swain': ['Stomach illness', 2],
  'Nate Bittle': ['Avulsion fracture in right foot', 42],
  'Donte DiVincenzo': ['Right Achilles surgery recovery', 85],
  'Johnny Furphy': ['Right ACL surgery recovery', 70],
  'T.J. McConnell': ['Right hamstring strain', 14],
  'Aaron Nesmith': ['Left hamstring strain', 10],
  'Trey Alexander': ['Bruised left knee', 10],
  'Tony Bradley': ['Left quad strain', 10],
  'Jusuf Nurkić': ['Torn plantar plate in right foot', 35],
  'Isaiah Stewart': ['Sprained left ankle', 7],
  'Santi Aldama': ['Right knee surgery recovery', 21],
  'Tarik Biberović': ['Right heel bursitis', 10],
  'Jett Howard': ['Right calf tightness', 4],
  'Dereck Lively II': ['Right foot surgery recovery', 2],
  'Caleb Martin': ['Sprained right thumb', 7],
  'Steven Adams': ['Right calf tightness', 4],
  'Charles Bassey': ['Right patellar tendinopathy', 14],
  'Jimmy Butler': ['Right ACL surgery recovery', 84],
  'Moses Moody': ['Left patellar tendon surgery recovery', 112],
  'Brandin Podziemski': ['Lower back soreness', 4],
  'Cameron Carr': ['Right oblique strain', 14],
  'Collin Sexton': ['Right soleus strain', 10],
  'Adou Thiero': ['Right knee swelling', 12],
  'Luke Kennard': ['Left knee tendinopathy', 10],
  'Mark Williams': ['Left shoulder surgery recovery', 105],
  'Branden Carlson': ['Concussion protocol', 7],
  'Shaedon Sharpe': ['Right meniscus surgery recovery', 160],
  'Chris Youngblood': ['Left ankle soreness', 4],
  'Dylan Cardwell': ['Left calf strain', 14],
  'Malik Monk': ['Left ankle soreness', 2],
  'Maxime Raynaud': ['Right kneecap subluxation', 28],
  'Ben Simmons': ['Torn right Achilles', 330],
  'Bradley Beal': ['Right knee management', 2],
  'Brandon Ingram': ['Right heel surgery recovery', 70],
  'Jordan Miller': ['Left rotator cuff surgery recovery', 130],
  'Yanic Konan Niederhauser': ['Right Lisfranc surgery recovery', 56],
  'Max Strus': ['Torn right plantar fascia', 35],

  // October 22 – only Cleveland and Denver were playing their first game.
  'Khalifa Diop': ['Left knee management', 2],
  "Nae'Qwan Tomlin": ['Lower back stress reaction', 42],
  'Spencer Jones': ['Hamstring management', 2],
  'Julian Strawther': ['Sprained left knee', 14],
};

export default {
  ...(roster as unknown as RealRoster),
  champ: 'NYK', // beat San Antonio 4–1 in the 2026 Finals
  openingInjuries,
  honors: honors as unknown as RealHonors,
  personalities: personalities as RealPersonalities,
  staff: staff as unknown as RealStaff,
  prospects: draft.players as unknown as RealProspect[],
};
