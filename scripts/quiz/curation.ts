// Hand-made decisions on top of the source data, each with its reason.
// Used by build-data.ts. Ids are ISO 3166-1 alpha-2, lower case.

/** Sovereign states that are not UN members but are in the game. Western Sahara is left out (disputed). */
export const EXTRA_STATES = ['xk', 'tw', 'ps', 'va'];

/** Display names, where the source's common name is not what a UK player expects. */
export const NAME: Record<string, string> = {
  cg: 'Republic of the Congo', cd: 'DR Congo', bs: 'The Bahamas', gm: 'The Gambia', fm: 'Micronesia',
  ps: 'Palestine', va: 'Vatican City', ci: 'Ivory Coast', cv: 'Cape Verde', tl: 'Timor-Leste', tr: 'Türkiye',
  kn: 'St Kitts and Nevis', lc: 'St Lucia', vc: 'St Vincent and the Grenadines', st: 'São Tomé and Príncipe',
  us: 'United States', gb: 'United Kingdom',
};

/**
 * Current names a country goes by, used for spelling prompts ("A country beginning
 * with B"): an answer counts if any of these fits. Former names (Swaziland, Zaire)
 * are recognised when typed but don't count for spelling prompts.
 */
export const NAMES: Record<string, string[]> = {
  ci: ['Ivory Coast', "Côte d'Ivoire"], cz: ['Czechia', 'Czech Republic'], tr: ['Türkiye', 'Turkey'],
  tl: ['Timor-Leste', 'East Timor'], cv: ['Cape Verde', 'Cabo Verde'], gm: ['The Gambia', 'Gambia'],
  bs: ['The Bahamas', 'Bahamas'], cd: ['DR Congo', 'Democratic Republic of the Congo', 'Congo-Kinshasa'],
  cg: ['Republic of the Congo', 'Congo', 'Congo-Brazzaville'], us: ['United States', 'United States of America'],
  gb: ['United Kingdom', 'Great Britain', 'Britain'], mm: ['Myanmar', 'Burma'], va: ['Vatican City', 'Vatican', 'Holy See'],
  fm: ['Micronesia', 'Federated States of Micronesia'], ps: ['Palestine', 'State of Palestine'],
  kn: ['St Kitts and Nevis', 'Saint Kitts and Nevis'], lc: ['St Lucia', 'Saint Lucia'],
  vc: ['St Vincent and the Grenadines', 'Saint Vincent and the Grenadines'], ie: ['Ireland', 'Republic of Ireland'],
  vn: ['Vietnam', 'Viet Nam'], sz: ['Eswatini'], mk: ['North Macedonia'], nl: ['Netherlands', 'The Netherlands'],
  ph: ['Philippines', 'The Philippines'],
};

/** Extra spellings and short forms players type. */
export const ALIASES: Record<string, string[]> = {
  us: ['USA', 'US', 'U.S.', 'U.S.A.', 'America', 'United States of America', 'The United States', 'The US', 'The USA'],
  gb: ['UK', 'U.K.', 'Great Britain', 'Britain', 'The UK', 'The United Kingdom'],
  ae: ['UAE', 'U.A.E.', 'Emirates', 'The Emirates'], cd: ['DRC', 'Zaire', 'Congo Kinshasa', 'Congo-Kinshasa', 'Democratic Republic of the Congo', 'DR Congo', 'D.R. Congo'],
  cg: ['Congo Brazzaville', 'Congo-Brazzaville', 'Republic of Congo'], cf: ['CAR', 'Central Africa Republic'],
  kp: ['DPRK', 'N Korea', 'N. Korea', 'Democratic Peoples Republic of Korea'], kr: ['ROK', 'S Korea', 'S. Korea', 'Republic of Korea'],
  nl: ['Holland', 'The Netherlands'], cz: ['Czech Republic', 'Czechia', 'Czech'], tr: ['Turkey', 'Turkiye'],
  mk: ['Macedonia', 'FYROM', 'Republic of North Macedonia'], sz: ['Swaziland'], mm: ['Burma'], tl: ['East Timor'],
  ci: ["Cote d'Ivoire", 'Ivory Coast'], cv: ['Cabo Verde'], lk: ['Ceylon'], va: ['Vatican', 'Holy See', 'The Vatican'],
  ps: ['State of Palestine', 'Palestinian Territories'],
  bs: ['Bahamas'], gm: ['Gambia'], ph: ['The Philippines'], ru: ['Russian Federation'], ir: ['Persia'],
  la: ["Lao People's Democratic Republic", 'Lao'], sy: ['Syrian Arab Republic'], bn: ['Brunei Darussalam'],
  fm: ['Federated States of Micronesia', 'FSM'], pg: ['PNG'], ba: ['Bosnia', 'Bosnia-Herzegovina', 'BiH'],
  tt: ['Trinidad', 'Trinidad & Tobago'], ag: ['Antigua', 'Antigua & Barbuda'], kn: ['St Kitts', 'Saint Kitts', 'St Kitts & Nevis'],
  vc: ['St Vincent', 'Saint Vincent', 'St Vincent & the Grenadines'], lc: ['Saint Lucia'], st: ['Sao Tome', 'São Tomé', 'Sao Tome & Principe'],
  gw: ['Guinea Bissau'], gq: ['Equatorial Guinea'], sa: ['KSA', 'Saudi'], nz: ['Aotearoa'], ie: ['Eire', 'Éire', 'Republic of Ireland', 'ROI'],
  de: ['Deutschland'], es: ['España'], ch: ['Swiss Confederation'], md: ['Moldavia'], by: ['Belorussia', 'Byelorussia'],
  kg: ['Kirghizia', 'Kirgizstan'], bf: ['Upper Volta'], bj: ['Dahomey'], zw: ['Rhodesia'], gh: ['Gold Coast'],
  th: ['Siam'], kh: ['Kampuchea'], bw: ['Bechuanaland'], mw: ['Nyasaland'], zm: ['Northern Rhodesia'], tz: ['Tanganyika'],
  tw: ['Republic of China', 'ROC', 'Chinese Taipei'], cn: ["People's Republic of China", 'PRC'], xk: ['Kosova'],
  sb: ['Solomons'], mh: ['Marshalls'], tv: ['Ellice Islands'], ki: ['Gilbert Islands'], vu: ['New Hebrides'], bz: ['British Honduras'],
  sr: ['Surinam', 'Dutch Guiana'], gy: ['British Guiana'], dj: ['French Somaliland'], et: ['Abyssinia'], mg: ['Malagasy Republic'],
  na: ['South West Africa'], ls: ['Basutoland'], ga: ['Gabonese Republic'],
};
/** Source alternatives we drop, because they are ambiguous or misleading. */
export const NOT_ALIASES: Record<string, string[]> = {
  cg: ['Congo'], cd: ['Congo'], kr: ['Korea'], kp: ['Korea'],
};

// ---------------------------------------------------------------- regions

export const CONTINENT_OF_SUB: Record<string, string> = {
  'Northern Europe': 'Europe', 'Western Europe': 'Europe', 'Central Europe': 'Europe', 'Southern Europe': 'Europe',
  'Southeast Europe': 'Europe', 'Eastern Europe': 'Europe',
  'Northern Africa': 'Africa', 'Western Africa': 'Africa', 'Middle Africa': 'Africa', 'Eastern Africa': 'Africa', 'Southern Africa': 'Africa',
  'Western Asia': 'Asia', 'Central Asia': 'Asia', 'Southern Asia': 'Asia', 'Eastern Asia': 'Asia', 'South-Eastern Asia': 'Asia',
  'North America': 'North America', 'Central America': 'North America', Caribbean: 'North America', 'South America': 'South America',
  'Australia and New Zealand': 'Oceania', Melanesia: 'Oceania', Micronesia: 'Oceania', Polynesia: 'Oceania',
};
/** Clearer sub-region names. */
export const SUB_FIX: Record<string, string> = { 'Australia and New Zealand': 'Australasia', 'South-Eastern Asia': 'Southeast Asia', 'Middle Africa': 'Central Africa' };
/** The source puts Iran in Southern Asia (UN M49 does too); players think Middle East. South Sudan: the UN has it in Eastern Africa. */
export const SUB_OVERRIDE: Record<string, string> = { ir: 'Western Asia', ss: 'Eastern Africa' };
/**
 * Countries whose continent is arguable. For continent prompts they are accepted for
 * either side (never marked wrong) — see prompts.ts.
 */
export const TRANSCONTINENTAL = ['ru', 'tr', 'kz', 'eg', 'az', 'ge', 'am', 'cy', 'id', 'pa', 'tl', 'pg'];

// ---------------------------------------------------------------- capitals

export interface CapitalSpec {
  name: string;
  aliases?: string[];
  /** Accepted, but not the official/constitutional capital. */
  lenient?: boolean;
  why?: string;
  /** 0…1 how well known, where we have no pageviews of our own. */
  fam?: number;
  at?: [number, number];
}

/** Spelling fixes to the source's capital name. */
export const CAPITAL_FIX: Record<string, string> = {
  mn: 'Ulaanbaatar', is: 'Reykjavík', ag: "St John's", gd: "St George's", us: 'Washington, D.C.',
  md: 'Chișinău', ye: "Sana'a", lk: 'Sri Jayawardenepura Kotte',
};

/** Countries with more than one capital, or capitals with common alternative spellings. */
export const CAPITALS: Record<string, CapitalSpec[]> = {
  bo: [{ name: 'Sucre' }, { name: 'La Paz', why: 'seat of government', fam: 0.75 }],
  za: [{ name: 'Pretoria' }, { name: 'Cape Town', why: 'legislative capital', fam: 0.92 }, { name: 'Bloemfontein', why: 'judicial capital', fam: 0.4 }],
  sz: [{ name: 'Mbabane' }, { name: 'Lobamba', why: 'royal and legislative capital', fam: 0.08, at: [31.2, -26.45] }],
  lk: [{ name: 'Sri Jayawardenepura Kotte', aliases: ['Kotte', 'Sri Jayewardenepura Kotte'] }, { name: 'Colombo', lenient: true, why: 'commercial capital and seat of the executive', fam: 0.7 }],
  ye: [{ name: "Sana'a", aliases: ['Sanaa', 'Sana'] }, { name: 'Aden', lenient: true, why: 'temporary seat of the internationally recognised government', fam: 0.5 }],
  nr: [{ name: 'Yaren', lenient: true, why: 'Nauru has no official capital; Yaren is the seat of government', aliases: ['Yaren District'], at: [166.92, -0.547] }],
  id: [{ name: 'Jakarta' }, { name: 'Nusantara', lenient: true, why: 'the planned new capital', fam: 0.2, at: [116.7, -0.97] }],
  // Ciudad de la Paz became the official capital by decree in January 2026.
  gq: [{ name: 'Ciudad de la Paz', aliases: ['Oyala'], fam: 0.03, at: [10.45, 1.6] }, { name: 'Malabo', lenient: true, why: 'the capital until 2026, still home to most of the government', fam: 0.3 }],
  bi: [{ name: 'Gitega' }, { name: 'Bujumbura', lenient: true, why: 'the capital until 2019, still the economic capital', fam: 0.35 }],
  ci: [{ name: 'Yamoussoukro' }, { name: 'Abidjan', lenient: true, why: 'the former capital, where most of the government still sits', fam: 0.5 }],
  bj: [{ name: 'Porto-Novo', aliases: ['Porto Novo'] }, { name: 'Cotonou', lenient: true, why: 'seat of government', fam: 0.3 }],
  tz: [{ name: 'Dodoma' }, { name: 'Dar es Salaam', lenient: true, why: 'the former capital and largest city', fam: 0.6, aliases: ['Dar-es-Salaam', 'Dar'] }],
  nl: [{ name: 'Amsterdam' }, { name: 'The Hague', lenient: true, why: 'seat of government', fam: 0.75, aliases: ['Den Haag', "'s-Gravenhage", 'Hague'] }],
  my: [{ name: 'Kuala Lumpur', aliases: ['KL'] }, { name: 'Putrajaya', lenient: true, why: 'administrative capital', fam: 0.3 }],
  ki: [{ name: 'South Tarawa', aliases: ['Tarawa', 'Bairiki'] }],
  us: [{ name: 'Washington, D.C.', aliases: ['Washington', 'Washington DC', 'DC', 'D.C.', 'Washington D.C.'] }],
  ua: [{ name: 'Kyiv', aliases: ['Kiev'] }],
  mn: [{ name: 'Ulaanbaatar', aliases: ['Ulan Bator', 'Ulaan Baatar'] }],
  kz: [{ name: 'Astana', aliases: ['Nur-Sultan', 'Akmola'] }],
  mm: [{ name: 'Naypyidaw', aliases: ['Nay Pyi Taw', 'Naypyitaw', 'Nay Pyi Daw'] }],
  td: [{ name: "N'Djamena", aliases: ['Ndjamena', 'NDjamena'] }],
  np: [{ name: 'Kathmandu', aliases: ['Katmandu'] }],
  tm: [{ name: 'Ashgabat', aliases: ['Ashkhabad', 'Asgabat'] }],
  kg: [{ name: 'Bishkek', aliases: ['Frunze'] }],
  mx: [{ name: 'Mexico City', aliases: ['Ciudad de Mexico', 'CDMX'] }],
  kw: [{ name: 'Kuwait City', aliases: ['Kuwait'] }],
  gt: [{ name: 'Guatemala City', aliases: ['Guatemala', 'Ciudad de Guatemala'] }],
  pa: [{ name: 'Panama City', aliases: ['Panama', 'Ciudad de Panama'] }],
  dj: [{ name: 'Djibouti', aliases: ['Djibouti City'] }],
  lu: [{ name: 'Luxembourg', aliases: ['Luxembourg City'] }],
  sm: [{ name: 'San Marino', aliases: ['City of San Marino'] }],
  va: [{ name: 'Vatican City', aliases: ['Vatican'] }],
  sg: [{ name: 'Singapore', aliases: ['Singapore City'] }],
  mc: [{ name: 'Monaco', aliases: ['Monaco-Ville', 'Monaco Ville'] }],
  tt: [{ name: 'Port of Spain', aliases: ['Port-of-Spain'] }],
  ht: [{ name: 'Port-au-Prince', aliases: ['Port au Prince'] }],
  ag: [{ name: "St John's", aliases: ["Saint John's", 'St Johns'] }],
  gd: [{ name: "St George's", aliases: ["Saint George's", 'St Georges'] }],
  to: [{ name: "Nuku'alofa", aliases: ['Nukualofa', 'Nukuʻalofa'] }],
  pw: [{ name: 'Ngerulmud', aliases: ['Melekeok'] }],
  st: [{ name: 'São Tomé', aliases: ['Sao Tome', 'São Tomé City'] }],
  cv: [{ name: 'Praia' }],
  bn: [{ name: 'Bandar Seri Begawan', aliases: ['BSB'] }],
  vn: [{ name: 'Hanoi', aliases: ['Ha Noi'] }],
  ir: [{ name: 'Tehran', aliases: ['Teheran'] }],
  co: [{ name: 'Bogotá', aliases: ['Santa Fe de Bogota'] }],
  sa: [{ name: 'Riyadh', aliases: ['Riyad'] }],
  in: [{ name: 'New Delhi', aliases: ['Delhi'] }],
  kr: [{ name: 'Seoul' }],
  cn: [{ name: 'Beijing', aliases: ['Peking'] }],
  bf: [{ name: 'Ouagadougou', aliases: ['Ouaga'] }],
  af: [{ name: 'Kabul' }],
  tw: [{ name: 'Taipei', aliases: ['Taipei City'] }],
  xk: [{ name: 'Pristina', aliases: ['Prishtina', 'Priština', 'Prishtinë'], at: [21.166, 42.667] }],
  mk: [{ name: 'Skopje' }],
  md: [{ name: 'Chișinău', aliases: ['Chisinau', 'Kishinev'] }],
  by: [{ name: 'Minsk' }],
  ge: [{ name: 'Tbilisi', aliases: ['Tiflis'] }],
  me: [{ name: 'Podgorica' }, { name: 'Cetinje', lenient: true, why: 'the "Old Royal Capital" in the constitution', fam: 0.1, at: [18.92, 42.39] }],
};

/** Countries whose capital we never ask about or accept: its status is disputed. */
export const NO_CAPITAL: Record<string, string> = {
  il: 'Israel names Jerusalem as its capital, but most countries do not recognise it as such',
  ps: 'Palestine claims East Jerusalem; its government sits in Ramallah',
};

// ---------------------------------------------------------------- borders

/**
 * Land borders that exist only through an overseas territory, an exclave or a claim,
 * or are otherwise arguable. Accepted for "borders X" prompts, never marked wrong.
 */
export const ARGUABLE_BORDERS: [string, string][] = [
  ['fr', 'br'], ['fr', 'sr'], ['fr', 'nl'], // French Guiana and Saint-Martin
  ['gb', 'es'], ['gb', 'cy'], // Gibraltar; Akrotiri and Dhekelia
  ['dk', 'ca'], // Hans Island, since 2022
  ['in', 'af'], // via Gilgit-Baltistan, claimed by India
  ['us', 'ru'], // the Diomede Islands, 4 km apart, but no land border
  ['es', 'ma'], // Ceuta and Melilla (the source lists it; keep it arguable either way)
  ['ma', 'mr'], // through Western Sahara, which Morocco controls
  ['us', 'cu'], // the Guantánamo Bay base
];

/** Borders the source lists that don't exist on land. */
export const BORDER_REMOVE: [string, string][] = [
  ['lk', 'in'], // Adam's Bridge is a chain of shoals, not a land border
];

// ---------------------------------------------------------------- not states

/** Places players will type that are not sovereign states, and what to tell them. */
export const NOT_STATES: [string[], string][] = [
  [['England', 'Scotland', 'Wales', 'Northern Ireland'], 'part of the United Kingdom'],
  [['Greenland', 'Faroe Islands', 'Faroes'], 'part of the Kingdom of Denmark'],
  [['Puerto Rico', 'Guam', 'American Samoa', 'US Virgin Islands', 'Northern Mariana Islands', 'Hawaii', 'Alaska'], 'a territory or state of the United States'],
  [['Hong Kong', 'Macau', 'Macao', 'Tibet'], 'part of China'],
  [['French Guiana', 'Guadeloupe', 'Martinique', 'Réunion', 'Reunion', 'Mayotte', 'New Caledonia', 'French Polynesia', 'Tahiti', 'Corsica', 'Saint Martin', 'Saint Barthélemy', 'Wallis and Futuna', 'Saint Pierre and Miquelon'], 'part of France'],
  [['Aruba', 'Curaçao', 'Curacao', 'Sint Maarten', 'Bonaire'], 'part of the Kingdom of the Netherlands'],
  [['Bermuda', 'Gibraltar', 'Cayman Islands', 'British Virgin Islands', 'Falkland Islands', 'Falklands', 'Anguilla', 'Montserrat', 'Turks and Caicos Islands', 'Saint Helena', 'Pitcairn Islands', 'Isle of Man', 'Jersey', 'Guernsey'], 'a British territory or Crown dependency'],
  [['Cook Islands', 'Niue', 'Tokelau'], 'self-governing in association with New Zealand, not a UN member'],
  [['Åland', 'Aland', 'Aland Islands', 'Åland Islands'], 'part of Finland'],
  [['Svalbard'], 'part of Norway'],
  [['Christmas Island', 'Norfolk Island', 'Cocos Islands', 'Tasmania'], 'part of Australia'],
  [['Western Sahara', 'Sahrawi Republic'], 'disputed, and left out of this game'],
  [['Somaliland'], 'self-declared, internationally recognised as part of Somalia'],
  [['Northern Cyprus', 'Transnistria', 'Abkhazia', 'South Ossetia', 'Nagorno-Karabakh', 'Artsakh'], 'not widely recognised as a state'],
  [['Catalonia', 'Basque Country', 'Bavaria', 'Sicily', 'Sardinia', 'Crimea', 'Kurdistan', 'Zanzibar', 'Quebec', 'Texas', 'California', 'Siberia'], 'a region, not a sovereign state'],
  [['Yugoslavia', 'Czechoslovakia', 'USSR', 'Soviet Union', 'East Germany', 'West Germany', 'Prussia', 'Ottoman Empire', 'Austria-Hungary', 'Rhodesia'], 'a country that no longer exists'],
  [['Antarctica', 'Europe', 'Africa', 'Asia', 'Oceania', 'Scandinavia', 'Arabia', 'Borneo', 'Hispaniola', 'Lapland', 'Patagonia', 'Balkans', 'Caribbean', 'Middle East'], 'a region or continent, not a country'],
];

// ---------------------------------------------------------------- currencies and population

/** Currencies the source misses (ISO 4217 codes). */
export const EXTRA_CURRENCY: Record<string, string[]> = { fm: ['USD'], pw: ['USD'], mh: ['USD'] };
/** Population where the World Bank has none (2024 national estimates, rounded). */
export const POP_EXTRA: Record<string, number> = { tw: 23_400_000, va: 900, xk: 1_600_000, er: 3_500_000 };
