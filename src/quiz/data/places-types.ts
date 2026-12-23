// Answer types beyond countries and capitals: cities, states and provinces, rivers,
// mountains, islands, lakes, seas, deserts, volcanoes, waterfalls… Each topic file
// (places-*.ts / places-*.json) exports PLACES and PROMPTS in these shapes.

export type PlaceKind =
  | 'city'
  | 'region' // a state, province, county, canton… inside a country
  | 'river'
  | 'mountain' // a single peak
  | 'range' // a mountain range
  | 'island'
  | 'lake'
  | 'sea' // seas, gulfs, bays, straits and oceans
  | 'desert'
  | 'volcano'
  | 'waterfall'
  | 'landmark'; // a famous building, ruin, bridge, museum, stadium, park or natural wonder

export interface Place {
  /**
   * Unique, stable, lower case: `${kind}:${slug}`, e.g. 'city:br-rio-de-janeiro',
   * 'region:us-texas', 'river:danube', 'mountain:k2', 'island:gr-crete'.
   */
  key: string;
  kind: PlaceKind;
  /** The usual English name. */
  name: string;
  /**
   * Other names and spellings players might type: local names, old names still in
   * use, short forms ("Rio" for Rio de Janeiro, "NYC", "Kilimanjaro" for Mount
   * Kilimanjaro, "Mount Everest"/"Everest"/"Sagarmatha"). No names that belong to a
   * different place of the same kind.
   */
  aliases: string[];
  /** ISO 3166-1 alpha-2 (lower case) of every country it is in or flows through. */
  countries: string[];
  /** A representative point (a city centre, a summit, a river's midpoint, an island's centre). */
  lat: number;
  lon: number;
  /**
   * How readily a typical adult in the UK would think of it, 0 (almost nobody) … 1
   * (everyone: Paris, the Nile, Everest). Drives rarity: rarer answers score more.
   */
  fam: number;
  /** Facts the prompts are built from, e.g. { pop: 2100000 }, { m: 8849 }, { km: 2850 }. */
  props?: Record<string, number | string | boolean>;
}

export interface PlacePrompt {
  /** Unique and stable, e.g. 'us-states-pacific'. */
  id: string;
  theme: 'cities' | 'regions' | 'physical';
  /** Which kind of place the answer is. */
  kind: PlaceKind;
  /** Shown to the player, starting "Name a…" / "Name an…" / "Name one of…", no full stop. */
  text: string;
  /** Keys of every place that clearly fits. For a closed set (US states) this must be complete. */
  valid: string[];
  /** Keys of places that fit on some readings only: accepted, never marked wrong. */
  lenient?: string[];
  /** How obscure the idea is: 0 (everyone understands it) … 1 (specialist). */
  c: number;
  /** One short, interesting sentence shown after the answer. */
  note: string;
}
