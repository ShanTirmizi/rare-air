// The "Campus quiz" pack: quick-fire geography of the kind street and campus quiz
// videos run (BradyYourTutor's above all): US states, flags, currencies, "a country
// beginning with…", who hosted what. It is a collection, not a theme: hand-picked
// prompts from the rest of the bank, plus the new ones below. As of late 2026.
import type { Theme } from '../types.ts';

export interface CampusPrompt {
  id: string;
  theme: Theme;
  text: string;
  valid: string[];
  lenient?: string[];
  c: number;
  note: string;
}

export const CAMPUS: CampusPrompt[] = [
  {
    id: 'campus-wonders', theme: 'culture', c: 0.2,
    text: 'A country home to one of the New Seven Wonders of the World',
    valid: ['br', 'cn', 'in', 'it', 'jo', 'mx', 'pe'],
    // The Great Pyramid of Giza was given an honorary place outside the seven.
    lenient: ['eg'],
    note: 'The seven were picked by a public vote in 2007: the Great Wall, Petra, Christ the Redeemer, Machu Picchu, Chichén Itzá, the Colosseum and the Taj Mahal.',
  },
  {
    id: 'campus-world-cup-host', theme: 'culture', c: 0.15,
    text: "A country that has hosted the men's FIFA World Cup",
    // England hosted in 1966: the UK counts. 2002 was shared by South Korea and Japan;
    // 2026 by the US, Canada and Mexico.
    valid: ['ar', 'br', 'ca', 'ch', 'cl', 'de', 'es', 'fr', 'gb', 'it', 'jp', 'kr', 'mx', 'qa', 'ru', 'se', 'us', 'uy', 'za'],
    note: 'Mexico is the only country to have hosted three times: 1970, 1986 and 2026.',
  },
  {
    id: 'campus-summer-olympics', theme: 'culture', c: 0.2,
    text: 'A country that has hosted the Summer Olympics',
    // Moscow 1980 was in the Soviet Union: Russia counts.
    valid: ['au', 'be', 'br', 'ca', 'cn', 'de', 'es', 'fi', 'fr', 'gb', 'gr', 'it', 'jp', 'kr', 'mx', 'nl', 'ru', 'se', 'us'],
    note: 'London and Paris have each hosted three times; Los Angeles makes it three in 2028.',
  },
  {
    id: 'campus-winter-olympics', theme: 'culture', c: 0.3,
    text: 'A country that has hosted the Winter Olympics',
    valid: ['at', 'ca', 'ch', 'cn', 'de', 'fr', 'it', 'jp', 'kr', 'no', 'ru', 'us'],
    // Sarajevo 1984 was in Yugoslavia.
    lenient: ['ba'],
    note: 'Beijing is the only city to have hosted both the Summer and the Winter Games.',
  },
  {
    id: 'campus-nuclear', theme: 'culture', c: 0.2,
    text: 'A country with nuclear weapons',
    valid: ['cn', 'fr', 'gb', 'in', 'kp', 'pk', 'ru', 'us'],
    // Never confirmed or denied.
    lenient: ['il'],
    note: 'Israel has never confirmed or denied having nuclear weapons.',
  },
  {
    id: 'campus-monarchy-europe', theme: 'culture', c: 0.2,
    text: 'A European country with a king, queen or reigning prince',
    valid: ['be', 'dk', 'es', 'gb', 'li', 'lu', 'mc', 'nl', 'no', 'se'],
    // Andorra's co-princes (France's president and a Spanish bishop); the Pope.
    lenient: ['ad', 'va'],
    note: "Luxembourg is the world's last grand duchy.",
  },
  {
    id: 'campus-two-continents', theme: 'regions', c: 0.3,
    text: 'A country that spans two continents',
    valid: ['eg', 'kz', 'ru', 'tr'],
    // On some drawings of the Europe–Asia line (the Caucasus), Panama's canal, Indonesia's New Guinea, Yemen's Socotra.
    lenient: ['az', 'ge', 'id', 'pa', 'ye'],
    note: "Egypt's Sinai Peninsula is in Asia; the rest of the country is in Africa.",
  },
  {
    id: 'campus-named-after-person', theme: 'spelling', c: 0.35,
    text: 'A country named after a person',
    // Bolívar, Columbus, Philip II, the House of Saud, Amerigo Vespucci, John Marshall,
    // Moreau de Séchelles, Maurice of Nassau, and saints: Dominic, Thomas, Lucy,
    // Christopher (Kitts), Vincent, Marinus.
    valid: ['bo', 'co', 'ph', 'sa', 'us', 'mh', 'sc', 'mu', 'do', 'st', 'lc', 'kn', 'vc', 'sm'],
    // El Salvador (the Saviour), Israel (Jacob), Liechtenstein (a family named after a castle), Mozambique (a sultan, perhaps).
    lenient: ['sv', 'il', 'li', 'mz'],
    note: 'Bolivia is named after Simón Bolívar, and the Philippines after Philip II of Spain.',
  },
  {
    id: 'campus-capital-not-biggest', theme: 'capitals', c: 0.3,
    text: 'A country whose capital is not its biggest city',
    valid: ['ae', 'au', 'bi', 'bj', 'bo', 'br', 'bz', 'ca', 'ch', 'ci', 'cn', 'fm', 'gm', 'gq', 'kz', 'li', 'lk', 'ma', 'mm', 'mt', 'ng', 'nz', 'pk', 'pw', 'sm', 'tr', 'tt', 'tz', 'us', 'vn', 'za'],
    // Depends on whether you count the city proper or the whole urban area, or which capital.
    lenient: ['cm', 'ec', 'gh', 'id', 'in', 'kw', 'mw', 'nl', 'om', 'ph', 'sd', 'sy', 'sz', 've'],
    note: 'Australia chose Canberra in 1908 as a compromise between Sydney and Melbourne.',
  },
  {
    id: 'campus-direction-name', theme: 'spelling', c: 0.15,
    text: 'A country with North, South, East or West in its name',
    // Timor-Leste is East Timor.
    valid: ['kp', 'kr', 'mk', 'ss', 'tl', 'za'],
    note: 'Timor-Leste means East Timor, and "Timor" itself comes from the Malay for east.',
  },
  {
    id: 'campus-guinea', theme: 'spelling', c: 0.15,
    text: 'A country with "Guinea" in its name',
    valid: ['gn', 'gq', 'gw', 'pg'],
    note: 'Four countries share the name; Papua New Guinea is the only one outside Africa.',
  },
];

/** Prompts from the rest of the bank that belong in the pack too. */
export const CAMPUS_PICKS = [
  // US states, quick-fire
  'place-us-states', 'place-us-states-m', 'place-us-states-n', 'place-us-states-two-words', 'place-us-states-vowel',
  'place-us-states-ends-a', 'place-us-borders-canada', 'place-us-original-13', 'place-us-great-lakes', 'place-us-gulf',
  'place-us-pacific', 'place-us-new-england', 'place-us-named-after-person', 'place-us-landlocked',
  'place-cities-in-us', 'place-mountain-in-us', 'place-river-in-us',
  // Name a country in…, beginning with…, ending in…
  'cont-africa', 'cont-asia', 'cont-europe', 'cont-south-america', 'cont-oceania', 'cont-north-america',
  'region-central-america', 'region-caribbean', 'region-middle-east', 'region-asia-southeast', 'region-balkans',
  'start-a', 'start-b', 'start-m', 'start-s', 'start-u', 'start-i', 'end-stan', 'end-land', 'end-ia', 'len-4', 'double-letter',
  'landlocked', 'island-north-america', 'one-neighbour', 'nbr-ru', 'nbr-cn', 'nbr-br', 'nbr-fr', 'nbr-de',
  // Capitals
  'cap-cont-europe', 'cap-cont-south-america', 'cap-cont-asia', 'cap-cont-africa', 'cap-start-b', 'cap-words',
  // Flags
  'flag-union-jack', 'flag-star', 'flag-crescent', 'flag-nordic-cross', 'flag-red-white', 'flag-animal', 'flag-sun', 'flag-red-white-blue',
  // Money, language, clubs
  'cur-dollar', 'cur-euro', 'cur-peso', 'cur-pound', 'cur-franc', 'cur-rupee',
  'lang-spanish', 'lang-french', 'lang-portuguese', 'lang-english', 'club-g7', 'club-un-security', 'club-nato', 'club-eu',
  // Biggest, busiest
  'area-over-3000000', 'area-over-5000000', 'pop-over-100000000', 'pop-over-200000000',
];

export const CAMPUS_IDS = new Set([...CAMPUS.map(p => p.id), ...CAMPUS_PICKS]);
