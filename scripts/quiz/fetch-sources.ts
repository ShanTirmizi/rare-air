// Downloads the raw sources the quiz bank is built from into scratch/quiz-cache/
// (git-ignored). Run once; build-data.ts reads the cache and writes the small,
// committed data files the game ships with.
//
//   mledoze/countries  — names, capitals, regions, borders, currencies, languages, area (ODbL 1.0)
//   World Bank API     — population, SP.POP.TOTL, 2024 (CC BY 4.0)
//   Natural Earth      — populated places, for capital coordinates (public domain)
//   Wikipedia API      — English Wikipedia daily pageviews, last 60 days (CC0), used only as a
//                        "how well known is this country" signal for difficulty
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const DIR = 'scratch/quiz-cache';
mkdirSync(DIR, { recursive: true });
const UA = { 'User-Agent': 'fun-games-quiz-build/0.1 (offline data build)' };
const refresh = process.argv.includes('--refresh');

async function grab(file: string, url: string) {
  const path = `${DIR}/${file}`;
  if (existsSync(path) && !refresh) return;
  const res = await fetch(url, { headers: UA });
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  writeFileSync(path, Buffer.from(await res.arrayBuffer()));
  console.log('fetched', file);
}

await grab('mledoze.json', 'https://raw.githubusercontent.com/mledoze/countries/master/countries.json');
await grab('mledoze-LICENSE', 'https://raw.githubusercontent.com/mledoze/countries/master/LICENSE');
await grab('wb-pop.json', 'https://api.worldbank.org/v2/country/all/indicator/SP.POP.TOTL?date=2023:2024&format=json&per_page=1000');
await grab('ne-places.geojson', 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_populated_places_simple.geojson');

// Wikipedia article titles where the common name lands on the wrong page.
const TITLE: Record<string, string> = {
  ge: 'Georgia (country)', ie: 'Republic of Ireland', cg: 'Republic of the Congo', cd: 'Democratic Republic of the Congo',
  fm: 'Federated States of Micronesia', ps: 'State of Palestine', mf: 'Collectivity of Saint Martin', gm: 'The Gambia',
  bs: 'The Bahamas', tl: 'East Timor', cz: 'Czech Republic', tr: 'Turkey', jo: 'Jordan', je: 'Jersey', nr: 'Nauru',
  sh: 'Saint Helena, Ascension and Tristan da Cunha', gs: 'South Georgia and the South Sandwich Islands', va: 'Vatican City',
  mo: 'Macau', ci: 'Ivory Coast', cv: 'Cape Verde', sz: 'Eswatini', mk: 'North Macedonia', us: 'United States',
  gb: 'United Kingdom', kr: 'South Korea', kp: 'North Korea', la: 'Laos', sy: 'Syria', ru: 'Russia', bo: 'Bolivia',
  ve: 'Venezuela', ir: 'Iran', vn: 'Vietnam', tw: 'Taiwan', xk: 'Kosovo', md: 'Moldova', tz: 'Tanzania',
  bq: 'Caribbean Netherlands', sj: 'Svalbard and Jan Mayen', um: 'United States Minor Outlying Islands',
  pn: 'Pitcairn Islands', vi: 'United States Virgin Islands', ax: 'Åland',
};

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
async function getJson(url: string): Promise<any> {
  for (let attempt = 0; ; attempt++) {
    const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(15000) }).catch(() => null);
    if (r?.ok) return r.json();
    if (r?.status === 404) return null;
    if (attempt > 5) throw new Error(`${url}: ${r?.status ?? 'timeout'}`);
    await sleep(800 * 2 ** attempt);
  }
}

/**
 * Resolves titles (following redirects) 50 at a time, flags disambiguation pages, and
 * reads each page's daily views for the last 60 days (MediaWiki PageViewInfo). We keep
 * the median day, so one news spike doesn't make a country "famous".
 */
async function lookup(titles: string[]): Promise<Map<string, { title: string; ok: boolean; views: number }>> {
  const out = new Map<string, { title: string; ok: boolean; views: number }>();
  for (let i = 0; i < titles.length; i += 50) {
    const batch = titles.slice(i, i + 50);
    const map = new Map<string, string>();
    const pages = new Map<string, any>();
    let cont: Record<string, string> = {};
    for (;;) {
      const params = new URLSearchParams({ action: 'query', format: 'json', redirects: '1', prop: 'pageprops|pageviews', ppprop: 'disambiguation', pvipdays: '60', titles: batch.join('|'), ...cont });
      const q = await getJson(`https://en.wikipedia.org/w/api.php?${params}`);
      for (const n of q.query.normalized ?? []) map.set(n.from, n.to);
      for (const n of q.query.redirects ?? []) map.set(n.from, n.to);
      for (const p of Object.values(q.query.pages) as any[]) {
        const prev = pages.get(p.title) ?? {};
        pages.set(p.title, { ...prev, ...p, pageviews: { ...(prev.pageviews ?? {}), ...(p.pageviews ?? {}) } });
      }
      await sleep(300);
      if (!q.continue) break;
      cont = q.continue;
    }
    for (const t0 of batch) {
      let t = t0;
      for (let k = 0; k < 3 && map.has(t); k++) t = map.get(t)!;
      const p = pages.get(t);
      const days = Object.values(p?.pageviews ?? {}).filter((v): v is number => typeof v === 'number').sort((x, y) => x - y);
      const median = days.length ? days[Math.floor(days.length / 2)] : 0;
      out.set(t0, { title: t, ok: !!p && !('missing' in p) && !p.pageprops?.disambiguation, views: median });
    }
  }
  return out;
}

// Capitals whose plain name lands on the wrong article.
const CAPITAL_TITLE: Record<string, string> = {
  sc: 'Victoria, Seychelles', jm: 'Kingston, Jamaica', gy: 'Georgetown, Guyana', cr: 'San José, Costa Rica',
  cl: 'Santiago', lb: 'Beirut', gd: "St. George's, Grenada", ag: "St. John's, Antigua and Barbuda", us: 'Washington, D.C.',
  gt: 'Guatemala City', kw: 'Kuwait City', pa: 'Panama City', mx: 'Mexico City', lu: 'Luxembourg City', mc: 'Monaco',
  sg: 'Singapore', dj: 'Djibouti (city)', sm: 'City of San Marino', va: 'Vatican City', vc: 'Kingstown', kn: 'Basseterre',
  lc: 'Castries', dm: 'Roseau', bb: 'Bridgetown', tt: 'Port of Spain', bs: 'Nassau, Bahamas', ws: 'Apia', to: "Nuku'alofa",
  mn: 'Ulaanbaatar', is: 'Reykjavík', md: 'Chișinău', ni: 'Managua', hn: 'Tegucigalpa', sv: 'San Salvador', bz: 'Belmopan',
  pw: 'Ngerulmud', fm: 'Palikir', mh: 'Majuro', tv: 'Funafuti', sb: 'Honiara', vu: 'Port Vila', fj: 'Suva', pg: 'Port Moresby',
  ki: 'South Tarawa', nr: 'Yaren District', ls: 'Maseru', bw: 'Gaborone', sz: 'Mbabane', km: 'Moroni, Comoros',
  mu: 'Port Louis', cv: 'Praia', st: 'São Tomé', gq: 'Malabo', ga: 'Libreville', cg: 'Brazzaville', cd: 'Kinshasa',
  ly: 'Tripoli, Libya', ao: 'Luanda', zm: 'Lusaka', zw: 'Harare', mw: 'Lilongwe', mz: 'Maputo', tz: 'Dodoma', ke: 'Nairobi', ug: 'Kampala',
  rw: 'Kigali', bi: 'Gitega', ss: 'Juba', sd: 'Khartoum', er: 'Asmara', et: 'Addis Ababa', so: 'Mogadishu',
  tn: 'Tunis', dz: 'Algiers', ma: 'Rabat', mr: 'Nouakchott', sn: 'Dakar', gm: 'Banjul', gw: 'Bissau', gn: 'Conakry',
  sl: 'Freetown', lr: 'Monrovia', ci: 'Yamoussoukro', gh: 'Accra', tg: 'Lomé', bj: 'Porto-Novo', ng: 'Abuja', ne: 'Niamey',
  bf: 'Ouagadougou', ml: 'Bamako', td: "N'Djamena", cf: 'Bangui', cm: 'Yaoundé', na: 'Windhoek', mg: 'Antananarivo',
  ye: "Sanaa", ps: 'Ramallah', ad: 'Andorra la Vella', ba: 'Sarajevo', me: 'Podgorica', mk: 'Skopje', xk: 'Pristina',
  pe: 'Lima', bo: 'Sucre', py: 'Asunción', uy: 'Montevideo', ar: 'Buenos Aires', br: 'Brasília', co: 'Bogotá', ec: 'Quito',
  ve: 'Caracas', sr: 'Paramaribo', cu: 'Havana', ht: 'Port-au-Prince', do: 'Santo Domingo', ca: 'Ottawa', au: 'Canberra',
  nz: 'Wellington', gb: 'London', ie: 'Dublin', gr: 'Athens', ge: 'Tbilisi', lk: 'Sri Jayawardenepura Kotte',
  hk: 'Hong Kong', tl: 'Dili', bn: 'Bandar Seri Begawan', mv: 'Malé', bt: 'Thimphu', np: 'Kathmandu',
};

const viewsPath = `${DIR}/wiki-views.json`;
if (!existsSync(viewsPath) || refresh) {
  const countries = JSON.parse(readFileSync(`${DIR}/mledoze.json`, 'utf8')) as { cca2: string; name: { common: string }; capital?: string[] }[];
  const ctitle = (c: (typeof countries)[number]) => TITLE[c.cca2.toLowerCase()] ?? c.name.common;
  const ktitle = (c: (typeof countries)[number]) => CAPITAL_TITLE[c.cca2.toLowerCase()] ?? c.capital?.[0];
  const C = await lookup(countries.map(ctitle));
  const K = await lookup(countries.map(ktitle).filter((t): t is string => !!t));
  const out: Record<string, { title: string; views: number; capTitle?: string; capViews?: number }> = {};
  for (const c of countries) {
    const id = c.cca2.toLowerCase();
    const cr = C.get(ctitle(c))!;
    const k = ktitle(c);
    const kr = k ? K.get(k) : undefined;
    if (!cr.ok) console.warn(`country title not an article: ${id} ${cr.title}`);
    if (k && !kr?.ok) console.warn(`capital title not an article: ${id} ${k} -> ${kr?.title}`);
    out[id] = { title: cr.title, views: cr.views, capTitle: kr?.ok ? kr.title : undefined, capViews: kr?.ok ? kr.views : 0 };
  }
  writeFileSync(viewsPath, JSON.stringify(out, null, 1));
  console.log('fetched wiki-views.json (median daily views, last 60 days)');
}
