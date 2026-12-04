// Shape of the hand-written prompts. Most prompts are generated from data in
// src/quiz/prompts.ts; these cover what the data can't (rivers, seas, flags…).

/**
 * A hand-written open prompt whose answers are countries, e.g.
 * "A country the Danube flows through".
 */
export interface CuratedPrompt {
  /** Stable and unique, e.g. 'river-danube'. Used to remember which prompts a player has seen. */
  id: string;
  /** Which themed run it belongs to. */
  theme: 'physical' | 'flags';
  /** Shown to the player. Starts with "A country…" and has no full stop. */
  text: string;
  /**
   * EVERY country that clearly fits (ISO 3166-1 alpha-2, lower case, from the list of
   * 197 states). It must be complete: a fitting answer missing from here would be
   * marked wrong.
   */
  valid: string[];
  /**
   * Countries that fit only on some readings (a river that just touches a border, a
   * territory overseas, a disputed claim). They are accepted, never marked wrong.
   */
  lenient?: string[];
  /** How obscure the idea itself is, 0 (everyone knows what it means) … 1 (specialist). */
  c: number;
  /** One short sentence shown after the answer. */
  note: string;
}

/** Highest point of a country. */
export interface Peak {
  /** ISO 3166-1 alpha-2, lower case. */
  id: string;
  name: string;
  /** Metres above sea level, as most commonly cited. */
  m: number;
  lat: number;
  lon: number;
}
