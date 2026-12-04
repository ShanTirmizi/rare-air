// Builds the data Rare Air ships with, from the raw sources fetched by
// fetch-sources.ts (run that first):
//
//   src/quiz/data/countries.json — every sovereign state: names and spellings players
//                                  might type, region, capital(s), area, population,
//                                  land borders, currencies, how well known it is, and
//                                  where it sits on the map; plus territories and big
//                                  non-capital cities, so we can say *why* an answer
//                                  doesn't count instead of "not recognised"
//   public/data/quiz-world.json  — a small world map (Equal Earth) for the answer reveal
//
// Every hand-made decision is in scripts/quiz/curation.ts, with a reason.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { feature, merge } from 'topojson-client';
import { geoArea, geoCentroid, geoPath, geoDistance } from 'd3-geo';
import type { Feature, MultiPolygon, Polygon, Position } from 'geojson';
import { worldProjection, project } from '../../src/quiz/data/projection.ts';
import type { CountryData, Capital, DataFile } from '../../src/quiz/types.ts';
import { norm } from '../../src/quiz/match.ts';
import * as K from './curation.ts';

const require = createRequire(import.meta.url);
const iso = require('i18n-iso-countries');
const C = 'scratch/quiz-cache';
for (const f of ['mledoze.json', 'wb-pop.json', 'ne-places.geojson', 'wiki-views.json']) {
  if (!existsSync(`${C}/${f}`)) throw new Error(`missing ${C}/${f}: run npx tsx scripts/quiz/fetch-sources.ts first`);
}
const md = JSON.parse(readFileSync(`${C}/mledoze.json`, 'utf8')) as any[];
const wb = JSON.parse(readFileSync(`${C}/wb-pop.json`, 'utf8'))[1] as any[];
const places = JSON.parse(readFileSync(`${C}/ne-places.geojson`, 'utf8')).features as any[];
const views = JSON.parse(readFileSync(`${C}/wiki-views.json`, 'utf8')) as Record<string, { views: number; capViews?: number }>;

const byCca3 = new Map(md.map(c => [c.cca3 as string, c]));
const popBy3 = new Map<string, number>();
for (const r of wb) if (r.value && (r.date === '2024' || !popBy3.has(r.countryiso3code))) popBy3.set(r.countryiso3code, r.value);

const states = md
  .filter(c => c.unMember || K.EXTRA_STATES.includes(c.cca2.toLowerCase()))
  .map(c => c.cca2.toLowerCase())
  .sort();
const stateSet = new Set(states);
const L = (s: string) => /^[\p{Script=Latin}\s'’.,()-]+$/u.test(s);

// ---------------------------------------------------------------- familiarity

/** Percentile rank (0…1) of each value among all values. */
function percentiles(entries: [string, number][]): Map<string, number> {
  const sorted = entries.map(e => e[1]).sort((a, b) => a - b);
  const out = new Map<string, number>();
  for (const [k, v] of entries) {
    let lo = 0;
    while (lo < sorted.length && sorted[lo] < v) lo++;
    let hi = lo;
    while (hi < sorted.length && sorted[hi] === v) hi++;
    out.set(k, Math.round((((lo + hi - 1) / 2) / (sorted.length - 1)) * 1000) / 1000);
  }
  return out;
}
const lg = (x: number | undefined) => Math.log10(Math.max(1, x ?? 1));
// How likely a player is to think of a country. Two signals, blended:
//  - how much people read about it: English Wikipedia, median day over the last 60 days,
//    steadied a little by population and size;
//  - salience.json: two independent model raters' 1–10 scores for how readily a UK
//    adult thinks of it (they agreed within one point on 174 of 197; Spearman 0.95).
// Pageviews alone over-rate countries in the news and under-rate small famous ones.
const salience = JSON.parse(readFileSync('scripts/quiz/salience.json', 'utf8')) as Record<string, number>;
const viewsPct = percentiles(states.map(id => {
  const c = md.find(x => x.cca2.toLowerCase() === id)!;
  return [id, 0.85 * lg(views[id]?.views) + 0.1 * lg(popBy3.get(c.cca3) ?? 1e4) + 0.05 * lg(c.area)] as [string, number];
}));
const panelPct = percentiles(states.map(id => [id, salience[id] ?? 1] as [string, number]));
const fam = percentiles(states.map(id => [id, 0.4 * viewsPct.get(id)! + 0.6 * panelPct.get(id)!] as [string, number]));

// ---------------------------------------------------------------- geometry

type Geom = Feature<Polygon | MultiPolygon>;
const topo50 = require('world-atlas/countries-50m.json');
const topo110 = require('world-atlas/countries-110m.json');
const topo10 = require('world-atlas/countries-10m.json');

/** Natural Earth splits some countries; put them back together (internationally recognised borders). */
const PARTS: Record<string, string[]> = { cy: ['N. Cyprus'], so: ['Somaliland'] };
function geometryFor(topo: any, id: string): Geom | null {
  const geoms = topo.objects.countries.geometries.filter((g: any) => {
    const gid = g.id ? iso.numericToAlpha2(g.id)?.toLowerCase() : g.properties.name === 'Kosovo' ? 'xk' : undefined;
    return gid === id || (PARTS[id] ?? []).includes(g.properties.name);
  });
  if (!geoms.length) return null;
  const m = merge(topo, geoms) as MultiPolygon;
  if (!m.coordinates.length) return null;
  return { type: 'Feature', properties: {}, geometry: m };
}

/**
 * The parts of a country that make up its familiar shape: the largest landmass plus
 * every island chained to it by gaps under ~600 km. Used for the map pin, so France's
 * pin sits in France and not somewhere between it and French Guiana.
 */
function familiarParts(f: Geom): Position[][][] {
  const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
  const areas = polys.map(p => geoArea({ type: 'Polygon', coordinates: p }));
  const iMain = areas.indexOf(Math.max(...areas));
  const samples = polys.map(p => p[0].filter((_, i) => i % Math.max(1, Math.floor(p[0].length / 60)) === 0) as [number, number][]);
  const kept = new Set([iMain]);
  const gap = (a: number, b: number) => {
    let best = Infinity;
    for (const p of samples[a]) for (const q of samples[b]) best = Math.min(best, geoDistance(p, q));
    return best * 6371;
  };
  for (let grew = true; grew; ) {
    grew = false;
    for (let i = 0; i < polys.length; i++) {
      if (kept.has(i) || areas[i] < areas[iMain] * 0.002) continue;
      for (const k of kept) if (gap(i, k) < 600) { kept.add(i); grew = true; break; }
    }
  }
  return polys.filter((_, i) => kept.has(i));
}

// ---------------------------------------------------------------- capitals

const capByName = new Map<string, [number, number]>();
const capFirst = new Map<string, [number, number]>();
for (const f of places) {
  const p = f.properties;
  const id = String(p.iso_a2 ?? '').toLowerCase();
  capByName.set(`${id}|${norm(p.name)}`, [p.longitude, p.latitude]);
  capByName.set(`${id}|${norm(p.nameascii ?? p.name)}`, [p.longitude, p.latitude]);
  if (p.adm0cap === 1 && !capFirst.has(id)) capFirst.set(id, [p.longitude, p.latitude]);
}
const capViews = percentiles(states.filter(id => (views[id]?.capViews ?? 0) > 0).map(id => [id, lg(views[id].capViews)]));

function capitalsOf(id: string, c: any): Capital[] {
  if (K.NO_CAPITAL[id]) return [];
  const list = K.CAPITALS[id] ?? [{ name: K.CAPITAL_FIX[id] ?? c.capital?.[0] }];
  return list.filter(k => k.name).map((k, i) => {
    const at = k.at ?? capByName.get(`${id}|${norm(k.name)}`) ?? (i === 0 ? capByName.get(`${id}|${norm(c.capital?.[0] ?? '')}`) ?? capFirst.get(id) : undefined);
    if (!at) console.warn(`no coordinates for capital ${k.name} (${id})`);
    // A capital's fame: its own pageviews, but never far below its country's (Tripoli's
    // article title is ambiguous, for instance, so its count is useless).
    const own = i === 0 ? capViews.get(id) : undefined;
    const famK = k.fam ?? Math.max(own ?? 0, (fam.get(id) ?? 0) * 0.7);
    return {
      name: k.name,
      aliases: k.aliases ?? [],
      lenient: k.lenient || undefined,
      why: k.why,
      fam: Math.round(famK * 1000) / 1000,
      xy: at ? project(at[0], at[1]) : project(c.latlng[1], c.latlng[0]),
    };
  });
}

// ---------------------------------------------------------------- go

const countries: CountryData[] = [];
for (const id of states) {
  const c = md.find(x => x.cca2.toLowerCase() === id)!;
  const sub0: string = K.SUB_OVERRIDE[id] ?? c.subregion ?? '';
  const continent = K.CONTINENT_OF_SUB[sub0];
  if (!continent) throw new Error(`${id}: no continent for '${sub0}'`);
  const g = geometryFor(topo50, id) ?? geometryFor(topo10, id);
  let [lon, lat] = [c.latlng[1], c.latlng[0]];
  if (g) [lon, lat] = geoCentroid({ type: 'MultiPolygon', coordinates: familiarParts(g) });

  const name = K.NAME[id] ?? c.name.common;
  // Spellings a player might type. Every Latin-script name and alternative the source
  // lists, plus ours; ambiguous ones ("Congo", "Korea") are resolved by asking.
  const aliases = new Set<string>([c.name.common, c.name.official, ...(c.altSpellings as string[]).filter(s => s.length > 3 && L(s)), ...(K.ALIASES[id] ?? [])]);
  for (const n of Object.values(c.name.native ?? {}) as any[]) for (const s of [n.common, n.official]) if (s && L(s)) aliases.add(s);
  for (const bad of K.NOT_ALIASES[id] ?? []) aliases.delete(bad);
  aliases.delete(name);

  const currencies = [...Object.keys(c.currencies ?? {}), ...(K.EXTRA_CURRENCY[id] ?? [])];
  countries.push({
    id,
    name,
    names: K.NAMES[id] ?? [name],
    aliases: [...aliases],
    continent,
    sub: K.SUB_FIX[sub0] ?? sub0,
    transcontinental: K.TRANSCONTINENTAL.includes(id),
    xy: project(lon, lat),
    capitals: capitalsOf(id, c),
    area: c.area,
    pop: popBy3.get(c.cca3) ?? K.POP_EXTRA[id],
    landlocked: !!c.landlocked,
    borders: (c.borders as string[]).map(b => byCca3.get(b)?.cca2.toLowerCase()).filter((b): b is string => !!b && stateSet.has(b) && !K.BORDER_REMOVE.some(([x, y]) => (x === id && y === b) || (y === id && x === b))).sort(),
    currencies: [...new Set(currencies)].sort(),
    fam: fam.get(id)!,
  });
}

// Borders must be symmetric; a one-sided entry would make a wrong answer.
const rec = new Map(countries.map(r => [r.id, r]));
for (const r of countries) for (const b of r.borders) if (!rec.get(b)?.borders.includes(r.id)) console.warn(`asymmetric border ${r.id}–${b}`);

// Big cities that are not capitals, so "Sydney" gets "not a capital" rather than "not recognised".
const capitalNames = new Set(countries.flatMap(r => r.capitals.flatMap(k => [k.name, ...k.aliases].map(norm))));
const cities: [string, string][] = [];
const seenCity = new Set<string>();
for (const f of places) {
  const p = f.properties;
  if (!/Populated place|Admin-1|Admin-0 region capital|Admin-0 capital alt/.test(p.featurecla)) continue;
  const id = String(p.iso_a2 ?? '').toLowerCase();
  const n = norm(p.name);
  if (!n || capitalNames.has(n) || seenCity.has(n)) continue;
  seenCity.add(n);
  cities.push([p.name, id]);
}

// World map: one path per state (110m, falling back to 50m for small ones).
const path = geoPath(worldProjection()).digits(1);
const world: Record<string, string> = {};
for (const id of states) {
  const g = geometryFor(topo110, id) ?? geometryFor(topo50, id);
  if (g) world[id] = path(g) ?? '';
}
const others = topo110.objects.countries.geometries.filter((g: any) => {
  const gid = g.id ? iso.numericToAlpha2(g.id)?.toLowerCase() : undefined;
  return (!gid || !stateSet.has(gid)) && !['N. Cyprus', 'Somaliland', 'Kosovo'].includes(g.properties.name);
});
const rest = path(feature(topo110, { type: 'GeometryCollection', geometries: others } as any) as any) ?? '';

const out: DataFile = {
  sources: 'mledoze/countries (ODbL 1.0); World Bank SP.POP.TOTL 2024 (CC BY 4.0); Natural Earth (public domain); Wikipedia pageviews (CC0)',
  countries,
  arguableBorders: K.ARGUABLE_BORDERS,
  notStates: K.NOT_STATES,
  noCapital: K.NO_CAPITAL,
  cities,
};
writeFileSync('src/quiz/data/countries.json', JSON.stringify(out));
writeFileSync('public/data/quiz-world.json', JSON.stringify({ countries: world, rest }));

const kb = (f: string) => `${Math.round(readFileSync(f).length / 1024)} KB`;
console.log(`${countries.length} states; ${countries.reduce((a, r) => a + r.capitals.length, 0)} capital names; ${cities.length} other cities; pop for ${countries.filter(r => r.pop).length}`);
console.log(`countries.json ${kb('src/quiz/data/countries.json')}, world ${kb('public/data/quiz-world.json')}`);
console.log('least known:', [...countries].sort((a, b) => a.fam - b.fam).slice(0, 12).map(r => r.name).join(', '));
console.log('best known:', [...countries].sort((a, b) => b.fam - a.fam).slice(0, 12).map(r => r.name).join(', '));
