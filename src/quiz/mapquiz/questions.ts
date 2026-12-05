// The map quiz: ten questions answered on a map. How much the map gives away (the
// board) and how hard the questions are (the level) are chosen separately, so a
// well-known country on a bare coastline map can be harder than an obscure one with
// every name printed. Everything here is pure: no DOM, no map drawing.
import type { CountryData } from '../types.ts';
import type { Place, PlaceKind } from '../data/places-types.ts';
import type { Rng } from '../rng.ts';

/** How much the map shows: country names, borders without names, or coastlines only. */
export type Board = 'names' | 'borders' | 'bare';
export type Level = 'easy' | 'medium' | 'hard';
export type RegionId = 'world' | 'europe' | 'africa' | 'asia' | 'americas' | 'oceania';

export const BOARDS: { id: Board; label: string; hint: string }[] = [
  { id: 'names', label: 'Names shown', hint: 'Every country is labelled. You still have to find it.' },
  { id: 'borders', label: 'Borders only', hint: 'Borders are drawn, but nothing is named.' },
  { id: 'bare', label: 'Coastlines only', hint: 'Just land and sea. No borders, no names.' },
];
export const LEVELS: { id: Level; label: string }[] = [
  { id: 'easy', label: 'Easy' },
  { id: 'medium', label: 'Medium' },
  { id: 'hard', label: 'Hard' },
];

export interface Region {
  id: RegionId;
  label: string;
  /** Continents (as in countries.json) whose countries are asked about. */
  continents: string[];
  /** The area shown: [west, south, east, north] in degrees (east may pass 180). */
  box: [number, number, number, number];
}

export const REGIONS: Region[] = [
  { id: 'world', label: 'World', continents: ['Europe', 'Asia', 'Africa', 'North America', 'South America', 'Oceania'], box: [-180, -90, 180, 90] },
  { id: 'europe', label: 'Europe', continents: ['Europe'], box: [-25, 34, 45, 71] },
  { id: 'africa', label: 'Africa', continents: ['Africa'], box: [-20, -36, 55, 38] },
  { id: 'asia', label: 'Asia', continents: ['Asia'], box: [25, -11, 150, 56] },
  { id: 'americas', label: 'Americas', continents: ['North America', 'South America'], box: [-170, -56, -30, 72] },
  { id: 'oceania', label: 'Oceania', continents: ['Oceania'], box: [110, -48, 190, 16] },
];
export const region = (id: RegionId) => REGIONS.find(r => r.id === id)!;

/** A line on the globe. Parallels have `lat`, meridians `lon`. */
export interface Line {
  id: string;
  name: string;
  lat?: number;
  lon?: number;
  level: Level;
  note: string;
}

export const LINES: Line[] = [
  { id: 'equator', name: 'the Equator', lat: 0, level: 'easy', note: 'The Equator crosses 13 countries, among them Ecuador, Brazil, the DR Congo, Kenya and Indonesia.' },
  { id: 'prime', name: 'the Prime Meridian', lon: 0, level: 'easy', note: 'It runs through Greenwich in London, then France, Spain, Algeria, Mali, Burkina Faso, Togo and Ghana.' },
  { id: 'cancer', name: 'the Tropic of Cancer', lat: 23.44, level: 'medium', note: 'On the June solstice the noon sun is straight overhead here. It crosses Mexico, the Sahara, Saudi Arabia, India and southern China.' },
  { id: 'capricorn', name: 'the Tropic of Capricorn', lat: -23.44, level: 'medium', note: 'On the December solstice the noon sun is straight overhead here. It crosses Chile, Brazil, Namibia, Botswana, South Africa, Madagascar and Australia.' },
  { id: 'arctic', name: 'the Arctic Circle', lat: 66.56, level: 'medium', note: 'North of it the sun stays up all night at midsummer. It crosses Norway, Sweden, Finland, Russia, Alaska, Canada and Greenland.' },
  { id: 'antarctic', name: 'the Antarctic Circle', lat: -66.56, level: 'hard', note: 'It crosses no country at all: only Antarctica and the Southern Ocean.' },
  { id: 'dateline', name: 'the International Date Line', lon: 180, level: 'hard', note: 'Cross it heading west and you skip a day. It bends round Kiribati, Samoa and Tonga so each keeps one date; we score against 180°.' },
];

export type Question =
  /** Click inside a country. */
  | { type: 'country'; id: string; text: string; sub?: string; note: string }
  /** Click as close as you can to a point (a capital, a city, a mountain…). */
  | { type: 'point'; at: [number, number]; name: string; r0: number; text: string; sub?: string; note: string; country?: string }
  /** Click anywhere on a line of latitude or longitude. */
  | { type: 'line'; line: Line; text: string; sub?: string; note: string }
  /** A country is lit up: type its name, or its capital's. */
  | { type: 'name'; id: string; ask: 'country' | 'capital'; text: string; sub?: string; note: string };

export const ROUND = 10;

type Slot = 'find-country' | 'find-capital' | 'capital-of' | 'country-by-capital' | 'name-country' | 'name-capital' | 'line' | 'place';
const PLAN: Record<Level, Slot[]> = {
  easy: ['find-country', 'find-country', 'find-country', 'find-country', 'find-capital', 'find-capital', 'name-capital', 'name-country', 'line', 'place'],
  medium: ['find-country', 'find-country', 'find-country', 'capital-of', 'capital-of', 'country-by-capital', 'name-country', 'name-capital', 'line', 'place'],
  hard: ['find-country', 'find-country', 'find-country', 'find-capital', 'country-by-capital', 'name-country', 'name-capital', 'line', 'place', 'place'],
};

/** How well known a country, capital or place should be at each level (0…1). */
const BAND: Record<Level, [number, number]> = { easy: [0.72, 1], medium: [0.42, 0.85], hard: [0, 0.58] };
const PLACE_BAND: Record<Level, [number, number]> = { easy: [0.86, 1], medium: [0.62, 0.9], hard: [0.3, 0.7] };

/** Full marks within this many km of the point, by kind of place. */
const RADIUS: Partial<Record<PlaceKind | 'capital', number>> = {
  capital: 60, city: 60, mountain: 80, volcano: 80, waterfall: 80, island: 120, lake: 120, range: 300, desert: 400, sea: 300,
};
const PLACE_KINDS: PlaceKind[] = ['city', 'mountain', 'volcano', 'waterfall', 'island', 'lake', 'range', 'desert', 'sea'];
const KIND_NAME: Partial<Record<PlaceKind, string>> = {
  city: 'City', mountain: 'Mountain', volcano: 'Volcano', waterfall: 'Waterfall', island: 'Island', lake: 'Lake', range: 'Mountain range', desert: 'Desert', sea: 'Sea',
};

export interface QuizData {
  countries: CountryData[];
  places: Place[];
  /** Longitude and latitude of a point on the quiz's shared world map (country centres, capitals). */
  lonLat: (xy: [number, number]) => [number, number];
}

const inBand = (f: number, [lo, hi]: [number, number]) => f >= lo && f <= hi;
const fromBand = (f: number, [lo, hi]: [number, number]) => (f < lo ? lo - f : f > hi ? f - hi : 0);

/** Picks one item, preferring those whose fame is in the band, then the nearest to it. */
function pick<T>(items: T[], fame: (t: T) => number, band: [number, number], r: Rng): T | undefined {
  if (!items.length) return undefined;
  const fits = items.filter(t => inBand(fame(t), band));
  if (fits.length) return fits[Math.floor(r() * fits.length)];
  const sorted = [...items].sort((a, b) => fromBand(fame(a), band) - fromBand(fame(b), band));
  const near = sorted.slice(0, Math.max(3, Math.ceil(sorted.length / 5)));
  return near[Math.floor(r() * near.length)];
}

/** Is a longitude/latitude inside the region's box? */
export function inBox(reg: Region, [lon, lat]: [number, number]): boolean {
  const [w, s, e, n] = reg.box;
  if (lat < s || lat > n) return false;
  if (e - w >= 360) return true;
  const l = lon < w ? lon + 360 : lon;
  return l >= w && l <= e;
}

function lineShows(reg: Region, l: Line): boolean {
  const [w, s, e, n] = reg.box;
  if (l.lat != null) return l.lat >= s && l.lat <= n;
  const lon = l.lon!;
  return [lon, lon + 360, lon - 360].some(x => x >= w && x <= e);
}

function shuffle<T>(xs: T[], r: Rng): T[] {
  const a = xs.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Ten questions for a board, level and region. */
export function makeRound(data: QuizData, board: Board, level: Level, regionId: RegionId, r: Rng): Question[] {
  const reg = region(regionId);
  const byId = new Map(data.countries.map(c => [c.id, c]));
  const name = (id: string) => byId.get(id)!.name;
  const where = (c: CountryData) => `${cap(the(c.name))} is in ${c.sub}`;
  const countries = data.countries.filter(c => reg.continents.includes(c.continent) && inBox(reg, data.lonLat(c.xy)));
  const withCapital = countries.filter(c => c.capitals.length && inBox(reg, data.lonLat(c.capitals[0].xy)));
  const usedCountries = new Set<string>();
  const usedPlaces = new Set<string>();
  const usedLines = new Set<string>();
  const free = <T extends { id: string }>(xs: T[]) => xs.filter(c => !usedCountries.has(c.id));
  // Tiny countries are hard to spot at all: none in easy rounds, and only hard ones ask for the tiniest.
  const findable = (c: CountryData) => (level === 'easy' ? c.area >= 20000 : level === 'medium' ? c.area >= 3000 : true);
  const band = BAND[level];

  const places = (() => {
    // Not a place that shares its name with a country (the island of Cyprus) or a
    // capital (Paris the city): those have questions of their own.
    const seen = new Set<string>([
      ...data.countries.map(c => c.name.toLowerCase()),
      ...data.countries.flatMap(c => c.capitals.map(k => k.name.toLowerCase())),
    ]);
    return data.places.filter(p => {
      if (!PLACE_KINDS.includes(p.kind) || !p.countries.length) return false;
      // Too big to point at.
      if (/Ocean|Antarctic/.test(p.name)) return false;
      if (!inBox(reg, [p.lon, p.lat])) return false;
      if (regionId !== 'world' && !p.countries.some(id => reg.continents.includes(byId.get(id)?.continent ?? ''))) return false;
      const k = p.name.toLowerCase();
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  })();

  let plan = PLAN[level].slice();
  // With every name printed, "which country is this?" answers itself: ask for a capital instead.
  if (board === 'names') plan = plan.map(s => (s === 'name-country' ? 'capital-of' : s));

  const out: Question[] = [];
  for (const slot of plan) {
    const q = make(slot);
    if (q) out.push(q);
  }
  // Fill any gap (a small region that has run out of countries at this level, or has
  // no line or place) with whatever it still has.
  const spare: Slot[] = ['find-country', 'place', 'find-capital', 'place', 'line'];
  for (let guard = 0; out.length < ROUND && guard < 30; guard++) {
    const q = make(spare[guard % spare.length]);
    if (q) out.push(q);
  }
  return shuffle(out, r);

  function make(slot: Slot): Question | undefined {
    switch (slot) {
      case 'find-country': {
        const c = pick(free(countries.filter(findable)), c => c.fam, band, r) ?? pick(free(countries), c => c.fam, band, r);
        if (!c) return;
        usedCountries.add(c.id);
        return { type: 'country', id: c.id, text: `Find ${the(c.name)}`, note: capitalNote(c) };
      }
      case 'find-capital': {
        const c = pick(free(withCapital), c => (c.capitals[0].fam + c.fam) / 2, band, r);
        if (!c) return;
        usedCountries.add(c.id);
        const k = c.capitals[0];
        return {
          type: 'point', at: data.lonLat(k.xy), name: k.name, r0: RADIUS.capital!, country: c.id,
          text: `Find ${k.name}`, sub: level === 'easy' ? `The capital of ${the(c.name)}` : 'A capital city', note: `${k.name} is the capital of ${the(c.name)}.`,
        };
      }
      case 'capital-of': {
        const c = pick(free(withCapital), c => c.fam, band, r);
        if (!c) return;
        usedCountries.add(c.id);
        const k = c.capitals[0];
        return {
          type: 'point', at: data.lonLat(k.xy), name: k.name, r0: RADIUS.capital!, country: c.id,
          text: `Find the capital of ${the(c.name)}`, note: `The capital of ${the(c.name)} is ${k.name}.`,
        };
      }
      case 'country-by-capital': {
        const c = pick(free(withCapital), c => c.capitals[0].fam, band, r);
        if (!c) return;
        usedCountries.add(c.id);
        return { type: 'country', id: c.id, text: `Find the country whose capital is ${c.capitals[0].name}`, note: `${c.capitals[0].name} is the capital of ${the(c.name)}.` };
      }
      case 'name-country': {
        const c = pick(free(countries.filter(c => c.area >= (level === 'hard' ? 2000 : 30000))), c => c.fam, band, r);
        if (!c) return;
        usedCountries.add(c.id);
        return { type: 'name', id: c.id, ask: 'country', text: 'Which country is this?', note: capitalNote(c) };
      }
      case 'name-capital': {
        const c = pick(free(withCapital.filter(c => c.area >= 2000)), c => (c.capitals[0].fam + c.fam) / 2, band, r);
        if (!c) return;
        usedCountries.add(c.id);
        return {
          type: 'name', id: c.id, ask: 'capital',
          text: board === 'bare' || board === 'borders' ? 'What is the capital of this country?' : `What is the capital of ${the(c.name)}?`,
          note: `The capital of ${the(c.name)} is ${c.capitals[0].name}.`,
        };
      }
      case 'line': {
        const shown = LINES.filter(l => lineShows(reg, l) && !usedLines.has(l.id));
        if (!shown.length) return;
        const order: Level[] = ['easy', 'medium', 'hard'];
        const at = shown.filter(l => l.level === level);
        const pool = at.length ? at : shown.filter(l => Math.abs(order.indexOf(l.level) - order.indexOf(level)) === 1).length
          ? shown.filter(l => Math.abs(order.indexOf(l.level) - order.indexOf(level)) === 1)
          : shown;
        const l = pool[Math.floor(r() * pool.length)];
        usedLines.add(l.id);
        return { type: 'line', line: l, text: `Find ${l.name}`, sub: 'Click anywhere along it', note: l.note };
      }
      case 'place': {
        // A kind first, then a place of that kind, so the thousands of cities don't crowd out the lakes.
        const left = places.filter(p => !usedPlaces.has(p.key));
        // Kinds with a place at this level, if any have one.
        const fitting = left.filter(p => inBand(p.fam, PLACE_BAND[level]));
        const kinds = [...new Set((fitting.length ? fitting : left).map(p => p.kind))];
        const kindPick = kinds[Math.floor(r() * kinds.length)];
        const p = pick(left.filter(p => p.kind === kindPick), p => p.fam, PLACE_BAND[level], r);
        if (!p) return;
        usedPlaces.add(p.key);
        const kind = KIND_NAME[p.kind] ?? 'Place';
        const inCountry = p.countries.length === 1 && byId.has(p.countries[0]) ? ` in ${the(name(p.countries[0]))}` : '';
        return {
          type: 'point', at: [p.lon, p.lat], name: p.name, r0: RADIUS[p.kind] ?? 100,
          text: `Find ${placeName(p)}`,
          sub: level === 'easy' && inCountry ? `${kind}${inCountry}` : kind,
          note: placeNote(p, kind, inCountry),
        };
      }
    }
  }

  function capitalNote(c: CountryData) {
    const cap = c.capitals[0]?.name;
    return `${where(c)}${cap ? `, and its capital is ${cap}` : ''}.`;
  }
}

/** "the United Kingdom", "the Philippines", "the Central African Republic"; "France". */
export function the(country: string): string {
  if (country.startsWith('The ')) return `the ${country.slice(4)}`;
  return /^(United |Central African|Dominican|Republic of|Netherlands|Philippines|Bahamas|Gambia|Maldives|Comoros|Seychelles|Vatican)|Islands$/.test(country) ? `the ${country}` : country;
}
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

/** "the Sahara", "the Alps", "the Canary Islands", but "Mount Etna", "Loch Ness", "Crete". */
export function placeName(p: Pick<Place, 'name' | 'kind'>): string {
  const the = (p.kind === 'range' || p.kind === 'desert' || p.kind === 'sea' || /(Islands|Isles)$/.test(p.name)) && !/^(Lake|Loch|Mount|The) /.test(p.name);
  return the ? `the ${p.name}` : p.name;
}

function placeNote(p: Place, kind: string, inCountry: string): string {
  const m = p.props?.m;
  if (typeof m === 'number' && (p.kind === 'mountain' || p.kind === 'volcano')) return `${p.name}${inCountry}, ${m.toLocaleString('en-GB')} m high.`;
  const n = placeName(p);
  return `${n[0].toUpperCase()}${n.slice(1)}: ${kind.toLowerCase()}${inCountry}.`;
}

// ------------------------------------------------------------------ scoring

export const MAX = 100;

/** A click `km` from a point: full marks inside `r0`, then falling away. */
export function pointScore(km: number, r0: number): number {
  if (km <= r0) return MAX;
  return Math.max(0, Math.round(MAX * Math.exp(-(km - r0) / 550)));
}

/**
 * A click for a country: full marks inside it, just off its coast (the coastline is
 * drawn at 1:50m, so a click on the edge can land in the sea), or right by a tiny one.
 * Part marks close by.
 */
export function countryScore(inside: boolean, km: number, tiny: boolean, inAnother = false): number {
  if (inside || (!inAnother && km <= 25) || (tiny && km <= 80)) return MAX;
  return Math.max(0, Math.round(60 * Math.exp(-km / 320)));
}

/** A click for a line: full marks within 150 km of it. */
export function lineScore(km: number): number {
  return pointScore(km, 150);
}

/** Distance in km from a point to a line of latitude or longitude. */
export function kmFromLine(l: Line, [lon, lat]: [number, number]): number {
  const KM = 111.2;
  if (l.lat != null) return Math.abs(lat - l.lat) * KM;
  let d = Math.abs(lon - l.lon!) % 360;
  if (d > 180) d = 360 - d;
  return d * KM * Math.cos((lat * Math.PI) / 180);
}

export function verdict(points: number): string {
  return points >= 95 ? 'Spot on' : points >= 60 ? 'Close' : points >= 25 ? 'In the area' : points > 0 ? 'Way off' : 'Missed';
}
