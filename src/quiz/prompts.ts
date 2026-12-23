// The prompt bank. Most prompts are generated from the country data; the rest are
// hand-written (src/quiz/data/curated-*.ts). Everything here is deterministic, so the
// bank, its ids and the daily expedition are identical on every device.
//
// Difficulty rules: see src/quiz/DIFFICULTY.md.
import type { CountryData, DataFile, Prompt, Theme, Kind, Tier } from './types.ts';
import type { CuratedPrompt, Peak } from './data/curated-types.ts';
import { LANGUAGES, MONEY, CLUBS } from './data/curated-culture.ts';
import { CAMPUS } from './data/curated-campus.ts';
import type { Place, PlacePrompt } from './data/places-types.ts';

export interface Sources {
  data: DataFile;
  physical: CuratedPrompt[];
  flags: CuratedPrompt[];
  peaks: Peak[];
  /** Cities, regions, rivers, peaks, islands…, and the prompts about them. */
  places?: Place[];
  placePrompts?: PlacePrompt[];
}

interface Draft {
  id: string;
  theme: Theme;
  kind: Kind;
  text: string;
  valid: string[];
  lenient?: string[];
  /** How obscure the idea is, 0…1. */
  c: number;
  note?: string;
}

/** "A country that borders Germany" → "Name a country that borders Germany". */
export function nameIt(text: string): string {
  if (/^Name\b/.test(text)) return text;
  return /^(A|An|The)\b/.test(text) ? `Name ${text[0].toLowerCase()}${text.slice(1)}` : `Name ${text}`;
}

/** Tier cut-offs on the difficulty score d (calibrated in DIFFICULTY.md). */
export const TIER_CUTS = { medium: 0.3, hard: 0.5 };

export function tierOf(d: number): Tier {
  return d < TIER_CUTS.medium ? 'easy' : d < TIER_CUTS.hard ? 'medium' : 'hard';
}

/** 'The Gambia' → 'GAMBIA', 'Côte d'Ivoire' → 'COTE DIVOIRE'. For spelling rules. */
export function plain(s: string): string {
  return s
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/^the\s+/i, '')
    .replace(/['’ʻ.]/g, '')
    .toUpperCase();
}
const lettersOf = (s: string) => plain(s).replace(/[^A-Z]/g, '');
const wordsOf = (s: string) => plain(s).split(/[\s-]+/).filter(Boolean);

const fmt = (n: number) => n.toLocaleString('en-GB');
const millions = (n: number) => (n >= 1e6 ? `${fmt(n / 1e6)} million` : fmt(n));
const the = (c: CountryData) => (/^(United|Central African|Dominican|Marshall|Solomon|Philippines|Comoros|Maldives|Seychelles|Netherlands|Czech Republic)/.test(c.name) ? `the ${c.name}` : c.name);

const CONTINENT_ADJ: Record<string, string> = {
  Africa: 'An African', Asia: 'An Asian', Europe: 'A European', 'North America': 'A North American',
  'South America': 'A South American', Oceania: 'An Oceanian',
};
/** 'An African country', but 'A country in Oceania' (nobody says Oceanian). */
const adjNoun = (k: string, noun: string) => (k === 'Oceania' ? `A ${noun} in Oceania` : `${CONTINENT_ADJ[k]} ${noun}`);
const CONTINENT_IN: Record<string, string> = {
  Africa: 'Africa', Asia: 'Asia', Europe: 'Europe', 'North America': 'North America', 'South America': 'South America', Oceania: 'Oceania',
};
/** Accepted, never marked wrong, for continent prompts: countries that straddle the line. */
const CONTINENT_LENIENT: Record<string, string[]> = {
  Europe: ['tr', 'kz', 'az', 'ge', 'am'],
  Asia: ['ru', 'cy', 'eg', 'ge', 'am', 'az', 'tr', 'kz'],
  Africa: [],
  Oceania: ['id', 'tl'],
  'North America': ['co', 'tt'],
  'South America': ['pa', 'tt'],
};

/**
 * Regions with a commonly understood membership. `valid` follows the UN's grouping
 * where that matches what players expect; `lenient` takes in the places people
 * reasonably put there too (UK in Western Europe, Zimbabwe in Southern Africa…).
 */
interface RegionDef { id: string; label: string; valid: string[]; lenient: string[]; c: number }
function regionDefs(S: CountryData[]): RegionDef[] {
  const sub = (name: string) => S.filter(c => c.sub === name).map(c => c.id);
  const byId = new Map(S.map(c => [c.id, c]));
  /** Same-continent neighbours of a set: fair to accept for fuzzy regions. */
  const fringe = (ids: string[], extra: string[] = []) => {
    const set = new Set(ids);
    const cont = new Set(ids.map(i => byId.get(i)!.continent));
    const out = new Set(extra);
    for (const i of ids) for (const b of byId.get(i)!.borders) if (!set.has(b) && cont.has(byId.get(b)!.continent)) out.add(b);
    for (const i of ids) out.delete(i);
    return [...out];
  };
  const defs: Omit<RegionDef, 'lenient'>[] & { extra?: string[] }[] = [];
  const add = (id: string, label: string, valid: string[], c: number, extra: string[] = [], noFringe = false) =>
    defs.push({ id, label, valid, c, extra, noFringe } as any);

  add('europe-north', 'Northern Europe', ['no', 'se', 'fi', 'dk', 'is', 'ee', 'lv', 'lt'], 0.15, ['gb', 'ie', 'de', 'nl'], true);
  add('europe-west', 'Western Europe', ['fr', 'be', 'nl', 'lu', 'de', 'ch', 'at', 'li', 'mc', 'gb', 'ie'], 0.1, ['es', 'pt', 'ad', 'it', 'dk', 'sm'], true);
  add('europe-south', 'Southern Europe', ['es', 'pt', 'it', 'gr', 'mt', 'sm', 'va', 'ad', 'cy'], 0.1, ['hr', 'si', 'al', 'ba', 'me', 'mk', 'rs', 'xk', 'bg', 'mc', 'fr', 'tr'], true);
  add('europe-east', 'Eastern Europe', ['ru', 'ua', 'by', 'md', 'pl', 'ro', 'bg', 'hu', 'cz', 'sk'], 0.15, ['ee', 'lv', 'lt', 'rs', 'me', 'ba', 'mk', 'al', 'hr', 'si', 'xk', 'ge', 'am', 'az', 'gr'], true);
  add('europe-central', 'Central Europe', ['de', 'at', 'ch', 'pl', 'cz', 'sk', 'hu', 'si', 'li'], 0.2, ['hr', 'ro', 'lu', 'ua', 'lt', 'by', 'rs', 'it'], true);
  add('middle-east', 'the Middle East', ['bh', 'eg', 'ir', 'iq', 'il', 'jo', 'kw', 'lb', 'om', 'ps', 'qa', 'sa', 'sy', 'tr', 'ae', 'ye'], 0.1, ['cy', 'am', 'az', 'ge', 'af', 'pk', 'ly', 'sd'], true);
  add('africa-north', 'North Africa', sub('Northern Africa'), 0.15, ['mr', 'td', 'ne', 'ml', 'ss']);
  add('africa-west', 'West Africa', sub('Western Africa'), 0.25, []);
  add('africa-central', 'Central Africa', sub('Central Africa'), 0.3, []);
  add('africa-east', 'East Africa', sub('Eastern Africa'), 0.25, ['ss', 'sd']);
  add('africa-south', 'Southern Africa', sub('Southern Africa'), 0.2, ['zw', 'zm', 'mw', 'mz', 'ao', 'mg', 'mu', 'km', 'sc']);
  add('asia-central', 'Central Asia', sub('Central Asia'), 0.25, ['af', 'mn', 'az']);
  add('asia-east', 'East Asia', sub('Eastern Asia'), 0.1, ['ru', 'vn', 'la', 'mm', 'ph']);
  add('asia-southeast', 'Southeast Asia', sub('Southeast Asia'), 0.15, ['pg']);
  add('asia-south', 'South Asia', sub('Southern Asia'), 0.2, ['mm', 'ir']);
  add('caribbean', 'the Caribbean', sub('Caribbean'), 0.15, ['gy', 'sr', 'bz', 'pa', 'co', 've', 'hn', 'ni', 'cr', 'gt', 'mx'], true);
  add('melanesia', 'Melanesia', sub('Melanesia'), 0.7, ['tl', 'nr', 'id'], true);
  add('micronesia', 'Micronesia (the Pacific region)', sub('Micronesia'), 0.75, ['pg', 'sb', 'tv'], true);
  add('polynesia', 'Polynesia', sub('Polynesia'), 0.65, ['nz', 'fj', 'ki'], true);

  return (defs as any[]).map(d => ({
    id: d.id, label: d.label, valid: d.valid, c: d.c,
    lenient: (d.noFringe ? [...new Set(d.extra as string[])] : fringe(d.valid, d.extra)).filter(x => !d.valid.includes(x)),
  }));
}

export function buildBank(src: Sources): Prompt[] {
  const { data } = src;
  const S = data.countries;
  const byId = new Map(S.map(c => [c.id, c]));
  const placeFam = new Map((src.places ?? []).map(p => [p.key, p.fam]));
  const fam = (key: string) => {
    if (placeFam.has(key)) return placeFam.get(key)!;
    const [id, i] = key.split(':');
    const c = byId.get(id)!;
    return i === undefined ? c.fam : c.capitals[+i].fam;
  };
  const arguable = (a: string, b: string) => data.arguableBorders.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
  const drafts: Draft[] = [];
  const push = (d: Draft) => drafts.push(d);
  const ids = (f: (c: CountryData) => boolean) => S.filter(f).map(c => c.id);
  const anyName = (c: CountryData, f: (n: string) => boolean) => [c.name, ...c.names].some(f);

  // ------------------------------------------------------------ spelling
  for (const L of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
    const valid = ids(c => anyName(c, n => plain(n).startsWith(L)));
    if (valid.length >= 3) push({ id: `start-${L.toLowerCase()}`, theme: 'spelling', kind: 'country', text: `A country beginning with ${L}`, valid, c: 0.05 });
  }
  {
    const counts = new Map<string, string[]>();
    for (const c of S) {
      const seen = new Set<string>();
      for (const n of [c.name, ...c.names]) {
        const w = lettersOf(n);
        for (let k = 1; k <= 4; k++) if (w.length > k) seen.add(w.slice(-k));
      }
      for (const s of seen) counts.set(s, [...(counts.get(s) ?? []), c.id]);
    }
    const kept: { suf: string; valid: string[] }[] = [];
    // Longest first, so of two endings with the same answers we keep the natural one ("-land", not "-nd").
    // Only endings that read naturally as a prompt.
    const NATURAL = new Set(['IA', 'LAND', 'STAN', 'AN', 'A', 'O', 'E', 'I', 'Y', 'NIA', 'ANA', 'AR', 'AL', 'ON', 'ES', 'US', 'ICA']);
    for (const [suf, valid] of [...counts].sort((a, b) => b[0].length - a[0].length || a[0].localeCompare(b[0]))) {
      if (!NATURAL.has(suf)) continue;
      const max = suf.length === 1 ? 60 : 45;
      if (valid.length < 3 || valid.length > max) continue;
      if (suf.length >= 3 && valid.length < 4) continue; // "-INIA" etc: too narrow to be fun
      const key = valid.join();
      if (kept.some(k => k.valid.join() === key)) continue; // same answers as a longer ending
      kept.push({ suf, valid });
    }
    for (const { suf, valid } of kept) {
      push({ id: `end-${suf.toLowerCase()}`, theme: 'spelling', kind: 'country', text: `A country whose name ends in "-${suf.toLowerCase()}"`, valid, c: suf.length === 1 ? 0.1 : 0.15 });
    }
  }
  for (const L of 'BCDFGHJKLMPQUVWXYZ') {
    const valid = ids(c => anyName(c, n => lettersOf(n).includes(L)));
    if (valid.length >= 3 && valid.length <= 45) push({ id: `has-${L.toLowerCase()}`, theme: 'spelling', kind: 'country', text: `A country with the letter ${L} in its name`, valid, c: 0.15 });
  }
  for (let n = 4; n <= 16; n++) {
    const valid = ids(c => anyName(c, x => lettersOf(x).length === n));
    if (valid.length >= 3) push({ id: `len-${n}`, theme: 'spelling', kind: 'country', text: `A country whose name has exactly ${n} letters`, valid, c: 0.3, note: 'Only letters count: no spaces, hyphens or apostrophes.' });
  }
  push({ id: 'has-land', theme: 'spelling', kind: 'country', text: 'A country with "land" somewhere in its name', valid: ids(c => anyName(c, n => lettersOf(n).includes('LAND'))), c: 0.25, note: 'Islands count: Marshall Islands and Solomon Islands both hide a "land".' });
  push({ id: 'words-3', theme: 'spelling', kind: 'country', text: 'A country whose name is three or more words', valid: ids(c => anyName(c, n => wordsOf(n).length >= 3)), c: 0.15 });
  push({ id: 'words-2', theme: 'spelling', kind: 'country', text: 'A country whose name is exactly two words', valid: ids(c => anyName(c, n => wordsOf(n).length === 2)), c: 0.1 });
  push({ id: 'same-ends', theme: 'spelling', kind: 'country', text: 'A country whose name starts and ends with the same letter', valid: ids(c => anyName(c, n => { const w = lettersOf(n); return w[0] === w[w.length - 1]; })), c: 0.35 });
  push({ id: 'a-to-a', theme: 'spelling', kind: 'country', text: 'A country that begins and ends with A', valid: ids(c => anyName(c, n => /^A.*A$/.test(lettersOf(n)))), c: 0.2 });
  push({ id: 'double-letter', theme: 'spelling', kind: 'country', text: 'A country with a double letter in its name (like the "cc" in Morocco)', valid: ids(c => anyName(c, n => /([A-Z])\1/.test(lettersOf(n)))), c: 0.35 });
  push({ id: 'all-vowels', theme: 'spelling', kind: 'country', text: 'A country whose name contains all five vowels (A, E, I, O, U)', valid: ids(c => anyName(c, n => [...'AEIOU'].every(v => lettersOf(n).includes(v)))), c: 0.5 });
  push({ id: 'one-vowel-type', theme: 'spelling', kind: 'country', text: 'A country whose name uses only one vowel, repeated or not (like Chad or Panama)', valid: ids(c => anyName(c, n => new Set(lettersOf(n).replace(/[^AEIOU]/g, '')).size === 1)), c: 0.5 });
  {
    const short = S.map(c => ({ id: c.id, w: lettersOf(c.name) })).filter(x => x.w.length >= 4);
    const valid = ids(c => anyName(c, n => short.some(o => o.id !== c.id && lettersOf(n).includes(o.w))));
    push({ id: 'contains-country', theme: 'spelling', kind: 'country', text: "A country whose name contains another country's name (like Nigeria contains Niger)", valid, c: 0.55 });
  }

  // ------------------------------------------------------------ regions
  const continents = ['Africa', 'Asia', 'Europe', 'North America', 'South America', 'Oceania'];
  for (const k of continents) {
    const valid = ids(c => c.continent === k);
    push({ id: `cont-${k.toLowerCase().replace(' ', '-')}`, theme: 'regions', kind: 'country', text: `A country in ${CONTINENT_IN[k]}`, valid, lenient: CONTINENT_LENIENT[k].filter(x => !valid.includes(x)), c: 0 });
  }
  const regions = regionDefs(S);
  for (const r of regions) push({ id: `region-${r.id}`, theme: 'regions', kind: 'country', text: `A country in ${r.label}`, valid: r.valid, lenient: r.lenient, c: r.c });
  for (const k of continents) {
    for (const L of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
      const valid = ids(c => c.continent === k && anyName(c, n => plain(n).startsWith(L)));
      if (valid.length >= 3) push({ id: `cont-${k.toLowerCase().replace(' ', '-')}-${L.toLowerCase()}`, theme: 'regions', kind: 'country', text: `${adjNoun(k, 'country')} beginning with ${L}`, valid, lenient: CONTINENT_LENIENT[k].filter(id => anyName(byId.get(id)!, n => plain(n).startsWith(L))), c: 0.1 });
    }
  }
  for (const r of regions) {
    for (const L of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
      const valid = r.valid.filter(id => anyName(byId.get(id)!, n => plain(n).startsWith(L)));
      if (valid.length >= 3) push({ id: `region-${r.id}-${L.toLowerCase()}`, theme: 'regions', kind: 'country', text: `A country in ${r.label} beginning with ${L}`, valid, lenient: r.lenient.filter(id => anyName(byId.get(id)!, n => plain(n).startsWith(L))), c: r.c + 0.1 });
    }
  }
  for (const k of continents) {
    for (const suf of ['IA', 'AN', 'A', 'O', 'E', 'I', 'Y', 'ND', 'NE', 'RE']) {
      const valid = ids(c => c.continent === k && anyName(c, n => lettersOf(n).endsWith(suf)));
      if (valid.length >= 3 && valid.length <= 20) push({ id: `cont-${k.toLowerCase().replace(' ', '-')}-end-${suf.toLowerCase()}`, theme: 'spelling', kind: 'country', text: `${adjNoun(k, 'country')} whose name ends in "-${suf.toLowerCase()}"`, valid, lenient: CONTINENT_LENIENT[k].filter(id => anyName(byId.get(id)!, n => lettersOf(n).endsWith(suf))), c: 0.2 });
    }
  }
  push({ id: 'landlocked', theme: 'regions', kind: 'country', text: 'A landlocked country', valid: ids(c => c.landlocked), c: 0.15, note: 'Landlocked: no coastline on the open sea. The Caspian counts as a lake.' });
  for (const k of continents) {
    const valid = ids(c => c.landlocked && c.continent === k);
    if (valid.length >= 3) push({ id: `landlocked-${k.toLowerCase().replace(' ', '-')}`, theme: 'regions', kind: 'country', text: `${adjNoun(k, 'country')} with no coastline`, valid, lenient: CONTINENT_LENIENT[k].filter(id => byId.get(id)!.landlocked), c: 0.2 });
  }
  push({ id: 'doubly-landlocked', theme: 'regions', kind: 'country', text: 'A doubly landlocked country (all its neighbours are landlocked too)', valid: ids(c => c.landlocked && c.borders.length > 0 && c.borders.every(b => byId.get(b)!.landlocked)), c: 0.85, note: 'Only two countries are doubly landlocked.' });
  push({ id: 'no-land-borders', theme: 'regions', kind: 'country', text: 'A country with no land borders', valid: ids(c => c.borders.length === 0), c: 0.25 });
  for (const k of continents) {
    const valid = ids(c => c.borders.length === 0 && c.continent === k);
    if (valid.length >= 3) push({ id: `island-${k.toLowerCase().replace(' ', '-')}`, theme: 'regions', kind: 'country', text: `${adjNoun(k, 'country')} with no land borders`, valid, c: 0.25 });
  }
  {
    const valid = ids(c => c.borders.length === 1);
    const lenient = ids(c => c.borders.length === 2 && c.borders.some(b => arguable(c.id, b)));
    push({ id: 'one-neighbour', theme: 'regions', kind: 'country', text: 'A country with exactly one land neighbour', valid, lenient, c: 0.35 });
    push({ id: 'many-neighbours', theme: 'regions', kind: 'country', text: 'A country with eight or more land neighbours', valid: ids(c => c.borders.length >= 8), lenient: ids(c => c.borders.length === 7), c: 0.45, note: 'China and Russia share the record: 14 land neighbours each.' });
  }

  // ------------------------------------------------------------ borders
  const realNeighbours = (c: CountryData) => c.borders.filter(b => !arguable(c.id, b));
  const arguableNeighbours = (c: CountryData) => [...new Set([...c.borders.filter(b => arguable(c.id, b)), ...data.arguableBorders.filter(p => p.includes(c.id)).map(p => (p[0] === c.id ? p[1] : p[0]))])];
  for (const c of S) {
    const valid = realNeighbours(c);
    if (valid.length < 2) continue;
    push({ id: `nbr-${c.id}`, theme: 'borders', kind: 'country', text: `A country that borders ${the(c)}`, valid, lenient: arguableNeighbours(c), c: 0.1 + 0.3 * (1 - c.fam), note: `${c.name} has ${valid.length} land neighbours.` });
  }
  for (let i = 0; i < S.length; i++) {
    for (let j = i + 1; j < S.length; j++) {
      const a = S[i], b = S[j];
      if (Math.min(a.fam, b.fam) < 0.35) continue;
      const common = realNeighbours(a).filter(x => realNeighbours(b).includes(x));
      if (common.length < 2) continue;
      const [x, y] = a.fam >= b.fam ? [a, b] : [b, a];
      push({ id: `nbr2-${a.id}-${b.id}`, theme: 'borders', kind: 'country', text: `A country that borders both ${the(x)} and ${the(y)}`, valid: common, c: 0.3 + 0.3 * (1 - Math.min(a.fam, b.fam)) });
    }
  }

  // ------------------------------------------------------------ capitals
  const capKeys = (cs: string[], officialOnly: boolean) =>
    cs.flatMap(id => byId.get(id)!.capitals.map((k, i) => ({ key: `${id}:${i}`, k })).filter(x => !officialOnly || !x.k.lenient).map(x => x.key));
  const capPrompt = (id: string, text: string, countries: string[], lenientCountries: string[], c: number, filter: (name: string) => boolean = () => true, note?: string) => {
    const fit = (key: string) => filter(byId.get(key.split(':')[0])!.capitals[+key.split(':')[1]].name);
    const valid = capKeys(countries, true).filter(fit);
    const lenient = [...capKeys(countries, false).filter(k => !valid.includes(k)), ...capKeys(lenientCountries, false)].filter(fit);
    if (valid.length >= 3) push({ id, theme: 'capitals', kind: 'capital', text, valid, lenient: [...new Set(lenient)], c, note });
  };
  for (const k of continents) {
    capPrompt(`cap-cont-${k.toLowerCase().replace(' ', '-')}`, `A capital city in ${CONTINENT_IN[k]}`, ids(c => c.continent === k), CONTINENT_LENIENT[k], 0.1);
  }
  for (const r of regions) capPrompt(`cap-region-${r.id}`, `A capital city in ${r.label}`, r.valid, r.lenient, r.c + 0.1);
  for (const L of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
    capPrompt(`cap-start-${L.toLowerCase()}`, `A capital city beginning with ${L}`, S.map(c => c.id), [], 0.15, n => plain(n).startsWith(L));
  }
  for (const k of continents) {
    for (const L of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
      capPrompt(`cap-cont-${k.toLowerCase().replace(' ', '-')}-${L.toLowerCase()}`, `${adjNoun(k, 'capital city')} beginning with ${L}`, ids(c => c.continent === k), CONTINENT_LENIENT[k], 0.2, n => plain(n).startsWith(L));
    }
  }
  for (const c of S) {
    const nb = realNeighbours(c);
    if (nb.length < 3) continue;
    capPrompt(`cap-nbr-${c.id}`, `The capital of a country that borders ${the(c)}`, nb, arguableNeighbours(c), 0.25 + 0.3 * (1 - c.fam));
  }
  for (const L of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
    // Country answers, capital clue: "A country whose capital begins with B".
    const valid = ids(c => !!c.capitals[0] && !c.capitals[0].lenient && plain(c.capitals[0].name).startsWith(L));
    const lenient = ids(c => !valid.includes(c.id) && c.capitals.some(k => plain(k.name).startsWith(L)));
    if (valid.length >= 3) push({ id: `ctry-cap-start-${L.toLowerCase()}`, theme: 'capitals', kind: 'country', text: `A country whose capital city begins with ${L}`, valid, lenient, c: 0.3 });
    capPrompt(`cap-of-start-${L.toLowerCase()}`, `The capital of a country beginning with ${L}`, ids(c => anyName(c, n => plain(n).startsWith(L))), [], 0.2);
  }
  for (const r of regions) {
    for (const L of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
      capPrompt(`cap-region-${r.id}-${L.toLowerCase()}`, `A capital city in ${r.label} beginning with ${L}`, r.valid, r.lenient, r.c + 0.2, n => plain(n).startsWith(L));
    }
  }
  {
    const same = (c: CountryData, n: string) => anyName(c, x => plain(x)[0] === plain(n)[0]);
    const valid = ids(c => !!c.capitals[0] && same(c, c.capitals[0].name));
    push({ id: 'ctry-cap-same-letter', theme: 'capitals', kind: 'country', text: 'A country whose capital begins with the same letter as the country (like Brazil and Brasília)', valid, lenient: ids(c => !valid.includes(c.id) && c.capitals.some(k => same(c, k.name))), c: 0.45 });
  }
  capPrompt('cap-landlocked', 'The capital of a landlocked country', ids(c => c.landlocked), [], 0.3);
  for (const k of ['Africa', 'Europe', 'Asia']) capPrompt(`cap-landlocked-${k.toLowerCase()}`, `The capital of a landlocked country in ${k}`, ids(c => c.landlocked && c.continent === k), [], 0.35);
  capPrompt('cap-words', 'A capital city whose name is two or more words', S.map(c => c.id), [], 0.25, n => wordsOf(n).length >= 2);
  {
    const shares = ids(c => c.capitals.some(k => { const a = lettersOf(k.name), b = lettersOf(c.name); return a.includes(b) || b.includes(a); }));
    capPrompt('cap-shares-name', "A capital city whose name contains its country's name, or the other way round", shares, [], 0.45, n => {
      const c = S.find(x => x.capitals.some(k => k.name === n))!;
      const a = lettersOf(n), b = lettersOf(c.name);
      return a.includes(b) || b.includes(a);
    }, 'Think Mexico City, Kuwait City, Singapore, Tunis, São Tomé…');
  }

  // ------------------------------------------------------------ numbers
  /** Valid if clearly over the line; lenient if within 6% of it (sources differ by that much). */
  const over = (v: number | undefined, t: number) => (v ?? 0) >= t * 1.06;
  const near = (v: number | undefined, t: number) => v !== undefined && Math.abs(v / t - 1) < 0.06;
  const under = (v: number | undefined, t: number) => v !== undefined && v <= t / 1.06;
  const numPrompt = (id: string, text: string, pool: CountryData[], f: (c: CountryData) => boolean, nearF: (c: CountryData) => boolean, c: number, min = 3, max = 999, note?: string) => {
    const valid = pool.filter(f).map(x => x.id);
    const lenient = pool.filter(x => !f(x) && nearF(x)).map(x => x.id);
    if (valid.length >= min && valid.length <= max) push({ id, theme: 'numbers', kind: 'country', text, valid, lenient, c, note });
  };
  for (const t of [1e6, 2e6, 3e6, 5e6]) numPrompt(`area-over-${t}`, `A country larger than ${millions(t)} km²`, S, x => over(x.area, t), x => near(x.area, t), 0.35, 3, 40, 'Total area, including lakes and rivers.');
  for (const t of [1000, 10_000, 30_000]) numPrompt(`area-under-${t}`, `A country smaller than ${fmt(t)} km²`, S, x => under(x.area, t), x => near(x.area, t), 0.35, 3, 60);
  for (const t of [1e8, 2e8]) numPrompt(`pop-over-${t}`, `A country with more than ${millions(t)} people`, S, x => over(x.pop, t), x => near(x.pop, t), 0.35, 3, 30, 'Populations are World Bank figures for 2024.');
  for (const t of [1e5, 1e6]) numPrompt(`pop-under-${t}`, `A country with fewer than ${millions(t)} people`, S, x => under(x.pop, t), x => near(x.pop, t), 0.4, 3, 60, 'Populations are World Bank figures for 2024.');
  for (const k of continents) {
    const pool = S.filter(x => x.continent === k);
    const adj = adjNoun(k, 'country');
    for (const t of [1e5, 3e5, 1e6, 2e6]) numPrompt(`area-over-${t}-${k}`, `${adj} larger than ${millions(t)} km²`, pool, x => over(x.area, t), x => near(x.area, t), 0.4, 3, 18);
    for (const t of [1e7, 3e7, 5e7, 1e8]) numPrompt(`pop-over-${t}-${k}`, `${adj} with more than ${millions(t)} people`, pool, x => over(x.pop, t), x => near(x.pop, t), 0.4, 3, 18);
    for (const t of [1e6, 5e6]) numPrompt(`pop-under-${t}-${k}`, `${adj} with fewer than ${millions(t)} people`, pool, x => under(x.pop, t), x => near(x.pop, t), 0.45, 3, 18);
    // Relative to a well-known country of the same continent.
    for (const ref of pool.filter(x => x.fam >= 0.6)) {
      numPrompt(`area-vs-${ref.id}`, `${adj} larger than ${the(ref)}`, pool, x => x.id !== ref.id && over(x.area, ref.area), x => x.id !== ref.id && near(x.area, ref.area), 0.45, 3, 14);
      numPrompt(`pop-vs-${ref.id}`, `${adj} with more people than ${the(ref)}`, pool, x => x.id !== ref.id && over(x.pop, ref.pop!), x => x.id !== ref.id && near(x.pop, ref.pop!), 0.45, 3, 14);
    }
  }
  {
    const peaks = new Map<string, number>();
    for (const p of src.peaks) peaks.set(p.id, Math.max(peaks.get(p.id) ?? 0, p.m));
    // Countries left out of the peaks table because their highest point is disputed,
    // with the lowest height any reading gives: accepted where that clears the bar.
    // India's Kangchenjunga (8,586 m) and Pakistan's Tirich Mir (7,708 m) are undisputed;
    // Italy's side of Mont Blanc is 4,748 m whichever border you take.
    const disputed: Record<string, number> = { in: 8586, pk: 7708, kz: 6900, co: 5700, mm: 5800, it: 4748, uz: 4600 };
    for (const t of [4000, 5000, 6000, 7000]) {
      const valid = [...peaks].filter(([, m]) => m >= t * 1.01).map(([id]) => id).concat(Object.entries(disputed).filter(([id, m]) => byId.has(id) && !peaks.has(id) && m >= t * 1.01).map(([id]) => id));
      const lenient = [...peaks].filter(([, m]) => Math.abs(m / t - 1) < 0.01).map(([id]) => id).concat(Object.entries(disputed).filter(([id, m]) => byId.has(id) && m >= t * 0.99).map(([id]) => id));
      push({ id: `peak-over-${t}`, theme: 'physical', kind: 'country', text: `A country whose highest point is over ${fmt(t)} m`, valid, lenient: lenient.filter(x => !valid.includes(x)), c: 0.5, note: 'Mount Everest, 8,849 m, is shared by Nepal and China.' });
    }
  }

  // ------------------------------------------------------------ language, money, clubs
  for (const p of [...LANGUAGES, ...MONEY, ...CLUBS]) push({ ...p, theme: 'culture', kind: 'country' });
  for (const p of CAMPUS) push({ ...p, kind: 'country' });
  for (const p of [...LANGUAGES.filter(l => ['lang-english', 'lang-french', 'lang-spanish', 'lang-portuguese', 'lang-arabic'].includes(l.id)), ...CLUBS.filter(l => l.id === 'club-commonwealth')]) {
    for (const k of continents) {
      const valid = p.valid.filter(id => byId.get(id)?.continent === k);
      if (valid.length < 3 || valid.length === p.valid.length) continue;
      const lang = p.text.replace(/^A (country where|member of)\s*/, '');
      const text = p.id.startsWith('lang') ? `${adjNoun(k, 'country')} where ${lang}` : `${adjNoun(k, 'country')} in the Commonwealth`;
      push({ id: `${p.id}-${k.toLowerCase().replace(' ', '-')}`, theme: 'culture', kind: 'country', text, valid, lenient: (p.lenient ?? []).filter(id => byId.get(id)?.continent === k), c: p.c + 0.15, note: p.note });
    }
  }

  // ------------------------------------------------------------ hand-written
  for (const p of src.physical) push({ ...p, kind: 'country' });
  for (const p of src.flags) push({ ...p, kind: 'country' });
  // A city named in the prompt itself ("Name a city in Buenos Aires province", "…in New
  // York State") is what many players will type: never mark it wrong.
  const citiesByName = new Map<string, string[]>();
  for (const pl of src.places ?? []) if (pl.kind === 'city') {
    const n = plain(pl.name).split(/[^A-Z]+/).filter(Boolean).join(' ');
    if (n.length >= 4) citiesByName.set(n, [...(citiesByName.get(n) ?? []), pl.key]);
  }
  for (const p of src.placePrompts ?? []) {
    let lenient = p.lenient ?? [];
    if (p.kind === 'city') {
      // Every run of 1–4 words in the prompt, looked up by name.
      const words = plain(p.text).split(/[^A-Z]+/).filter(Boolean);
      const named: string[] = [];
      for (let i = 0; i < words.length; i++) for (let j = i + 1; j <= Math.min(words.length, i + 4); j++) named.push(...(citiesByName.get(words.slice(i, j).join(' ')) ?? []));
      lenient = [...new Set([...lenient, ...named.filter(k => !p.valid.includes(k))])];
    }
    push({ ...p, lenient, id: `place-${p.id}`, theme: p.theme === 'regions' ? 'states' : p.theme });
  }

  // ------------------------------------------------------------ finish
  const out: Prompt[] = [];
  const seen = new Set<string>();
  for (const d of drafts) {
    // Rarity needs room to spread: too few answers and there's nothing rare to find.
    const curated = d.theme === 'physical' || d.theme === 'flags' || d.theme === 'culture' || d.theme === 'states' || d.id.startsWith('campus-');
    if (new Set(d.valid).size < (curated ? 4 : 6)) continue;
    if (seen.has(d.id)) throw new Error(`duplicate prompt id ${d.id}`);
    seen.add(d.id);
    const valid = [...new Set(d.valid)];
    const lenient = [...new Set(d.lenient ?? [])].filter(k => !valid.includes(k));
    for (const k of [...valid, ...lenient]) if (!placeFam.has(k) && !byId.has(k.split(':')[0])) throw new Error(`${d.id}: unknown answer ${k}`);
    const give = d.kind === 'country' && valid.every(k => byId.has(k)) && valid.some(id => [byId.get(id)!.name, ...byId.get(id)!.names].some(n => n.length >= 4 && plain(d.text).includes(plain(n))));
    out.push({ id: d.id, theme: d.theme, kind: d.kind, text: nameIt(d.text), valid, lenient, note: d.note, c: d.c, d: difficulty(d.theme, d.c, [...valid, ...lenient].map(fam), give), tier: 'easy' });
  }
  for (const p of out) p.tier = tierOf(p.d);
  return out.sort((a, b) => a.id.localeCompare(b.id));
}

/**
 * How hard a prompt is to answer at all (see DIFFICULTY.md). A linear model fitted
 * to blind judges' verdicts (0 easy, 1 medium, 2 hard), halved to give 0…1:
 *  - c: how obscure the idea is (0 "in Europe" … 1 "doubly landlocked");
 *  - unfam: 1 − mean familiarity of the three best-known answers;
 *  - give: an answer is named in the prompt ("Lake Malawi" → Malawi);
 *  - a per-theme offset: judges found flag, spelling and capital prompts harder,
 *    and size and language prompts easier, than the first two terms suggest.
 */
export const DIFFICULTY_MODEL = {
  intercept: -0.4, c: 1.78, unfam: 1.19, give: -0.22,
  theme: { regions: 0, borders: 0.09, capitals: 0.03, cities: -0.29, culture: -0.27, flags: 0.19, numbers: -0.31, physical: -0.03, spelling: 0.1, states: -0.15, landmarks: -0.29 } as Record<Theme, number>,
};

export function difficulty(theme: Theme, c: number, fams: number[], give: boolean): number {
  const top = [...fams].sort((a, b) => b - a);
  const top3 = (top[0] + (top[1] ?? 0) + (top[2] ?? 0)) / 3;
  const M = DIFFICULTY_MODEL;
  const judged = M.intercept + M.c * c + M.unfam * (1 - top3) + (give ? M.give : 0) + M.theme[theme];
  return Math.round(Math.min(1, Math.max(0, judged / 2)) * 1000) / 1000;
}
