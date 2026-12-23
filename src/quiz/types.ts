// Shared types for Rare Air (game, prompt bank, data build and tests).

export interface Capital {
  name: string;
  /** Other spellings players type (Kiev, Ulan Bator…). */
  aliases: string[];
  /** Accepted, but not the official/constitutional capital (e.g. The Hague). */
  lenient?: boolean;
  /** Why this city counts (shown after the answer), for second capitals. */
  why?: string;
  /** 0…1, how well known the city is. */
  fam: number;
  /** Position on the world map. */
  xy: [number, number];
}

/** One sovereign state, as built by scripts/quiz/build-data.ts. */
export interface CountryData {
  /** ISO 3166-1 alpha-2, lower case (matches flag-icons). */
  id: string;
  name: string;
  /** Current names it goes by; spelling prompts accept any of them. */
  names: string[];
  /** Other spellings and short forms that are recognised when typed. */
  aliases: string[];
  continent: string;
  sub: string;
  /** Its continent is arguable (Russia, Türkiye, Egypt…). */
  transcontinental: boolean;
  /** Centre of its familiar landmass on the world map. */
  xy: [number, number];
  /** Official capital first. Empty when it's disputed (Israel, Palestine). */
  capitals: Capital[];
  /** km², total. */
  area: number;
  pop?: number;
  landlocked: boolean;
  /** Land neighbours. */
  borders: string[];
  /** ISO 4217 codes in use. */
  currencies: string[];
  /** 0 = least known … 1 = best known (percentile among all states). */
  fam: number;
}

export interface DataFile {
  sources: string;
  countries: CountryData[];
  arguableBorders: [string, string][];
  notStates: [string[], string][];
  noCapital: Record<string, string>;
  /** [name, country id] of big cities that are not capitals. */
  cities: [string, string][];
}

export type Theme = 'spelling' | 'regions' | 'borders' | 'capitals' | 'numbers' | 'culture' | 'physical' | 'flags' | 'cities' | 'states' | 'landmarks';
export type Tier = 'easy' | 'medium' | 'hard';

/** What a prompt asks for. */
export type Kind = 'country' | 'capital' | import('./data/places-types.ts').PlaceKind;

/**
 * One open prompt, e.g. "Name a country that borders Germany". Answers are keys: a
 * country id, `${countryId}:${capitalIndex}` for a capital, or a place's own key.
 */
export interface Prompt {
  /** Stable id. Never repeats for a player until its pool is used up. */
  id: string;
  theme: Theme;
  kind: Kind;
  text: string;
  /** Answers that fit. */
  valid: string[];
  /** Answers accepted on some readings: scored like valid ones, never marked wrong. */
  lenient: string[];
  /** How obscure the idea is, 0…1 (an input to d). */
  c: number;
  /** 0 (easiest) … 1 (hardest). */
  d: number;
  tier: Tier;
  /** Shown after the answer. */
  note?: string;
  /** How many of 100 players would give each answer, where a prompt brings its own estimate. */
  share?: Record<string, number>;
  /** No longer drawn, but kept so past climbs can still be opened. */
  retired?: boolean;
  /** Added after the first daily climbs (see NEW_BANK_FROM). */
  added?: boolean;
  /** The wording used before that date. */
  was?: string;
}

/** How rare an answer was. */
export interface Rarity {
  /** 0 = most common … 4 = rarest. */
  level: 0 | 1 | 2 | 3 | 4;
  points: number;
  /** Estimated share of players who would give this answer. */
  share: number;
  /** Fits only on a technicality (a lenient answer): a fixed, small score. */
  detour?: boolean;
}
