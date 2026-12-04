// Generates src/quiz/data/places-physical.ts from the hand-written tables in this folder
// (one .txt per kind). Run: npx tsx scripts/quiz/physical/gen.ts
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { load, type Kind, type P } from './lib.ts';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '../../..');
const states = new Set((JSON.parse(readFileSync(join(ROOT, 'src/quiz/data/countries.json'), 'utf8')).countries as { id: string }[]).map(c => c.id));
const places = load(HERE, states);
const byKey = new Map(places.map(p => [p.key, p]));
if (byKey.size !== places.length) throw new Error('duplicate key');
const of = (k: Kind) => places.filter(p => p.kind === k);

// ---------------------------------------------------------------- predicates
type Pred = (p: P) => boolean;
const T = (t: string): Pred => p => p.tags.has(t);
const S = (t: string): Pred => p => p.soft.has(t);
const C = (c: string): Pred => p => p.countries.includes(c);
const SC = (c: string): Pred => p => p.softC.includes(c);
const or = (...f: Pred[]): Pred => p => f.some(g => g(p));
const and = (...f: Pred[]): Pred => p => f.every(g => g(p));
const not = (f: Pred): Pred => p => !f(p);
const num = (k: string, min: number): Pred => p => typeof p.props[k] === 'number' && (p.props[k] as number) > min;
const prop = (k: string, v: unknown): Pred => p => p.props[k] === v;
const NONE: Pred = () => false;

// ---------------------------------------------------------------- water network
// Links between bodies of water: child → parent. `open` marks a child that plainly
// counts as part of its parent (the Adriatic is the Mediterranean); other links (the
// Black Sea "in" the Mediterranean, the North Sea "in" the Atlantic) are only lenient.
const PARENT: Record<string, string> = {
  gironde: 'atlantic', 'carmarthen-bay': 'bristol-channel', 'karimata-strait': 'south-china-sea',
  'encounter-bay': 'indian', 'moreton-bay': 'pacific', 'bismarck-sea': 'pacific', 'gulf-of-papua': 'coral-sea',
};
for (const s of of('sea')) if (typeof s.props.partOf === 'string') PARENT[s.slug] = s.props.partOf;
const OPEN = new Set([
  'adriatic', 'aegean', 'tyrrhenian', 'ligurian', 'ionian', 'gulf-of-lion', 'gulf-of-guinea', 'bay-of-biscay', 'gironde',
  'rio-de-la-plata', 'gulf-of-st-lawrence', 'chesapeake-bay', 'the-wash', 'moray-firth', 'firth-of-forth', 'gulf-of-finland',
  'gulf-of-bothnia', 'gulf-of-riga', 'kara-sea', 'laptev-sea', 'east-siberian-sea', 'barents-sea', 'white-sea',
  'beaufort-sea', 'chukchi-sea', 'greenland-sea', 'gulf-of-thailand', 'gulf-of-tonkin', 'manila-bay', 'tokyo-bay',
  'bay-of-bengal', 'arabian-sea', 'andaman-sea', 'mozambique-channel', 'gulf-of-papua',
]);
const ENDORHEIC = new Set(['caspian', 'aral', 'dead-sea', 'lake-chad', 'balkhash', 'okavango-delta', 'lake-eyre', 'lop-nur', 'sistan']);
const riverBySlug = new Map(of('river').map(r => [r.slug, r]));
const to = (r: P) => (typeof r.props.flowsInto === 'string' ? r.props.flowsInto : undefined);

/** 'valid' | 'lenient' | undefined: does this river's own mouth lie in `target`? */
function mouthIn(r: P, target: string): 'valid' | 'lenient' | undefined {
  let w = to(r);
  if (!w || riverBySlug.has(w)) return undefined;
  let open = true;
  while (w) {
    if (w === target) return open ? 'valid' : 'lenient';
    const parent: string | undefined = PARENT[w];
    if (parent && !OPEN.has(w)) open = false;
    w = parent;
  }
  return undefined;
}
/** Every river downstream of r, ending at its final water body. */
function downstream(r: P): string[] {
  const out: string[] = [];
  let w = to(r);
  const seen = new Set<string>();
  while (w && !seen.has(w)) {
    seen.add(w);
    out.push(w);
    const next = riverBySlug.get(w);
    w = next ? to(next) : undefined;
  }
  return out;
}

// ---------------------------------------------------------------- prompts
interface Def { id: string; kind: Kind; text: string; c: number; note: string; v: Pred; l?: Pred; vx?: string[]; lx?: string[]; closed?: boolean }
const defs: Def[] = [];
const P = (d: Def) => defs.push(d);

// ======================= RIVERS
const R: Kind = 'river';
const riverCont: [string, string, string, number, string][] = [
  ['eu', 'europe', 'Europe', 0, 'The Volga is the longest river in Europe, at about 3,500 km.'],
  ['as', 'asia', 'Asia', 0, 'The Yangtze is the longest river in Asia and the third longest in the world.'],
  ['af', 'africa', 'Africa', 0, 'The Congo is the deepest river in the world, with stretches more than 200 m deep.'],
  ['na', 'north-america', 'North America', 0.05, 'The Missouri is slightly longer than the Mississippi, which it joins near St Louis.'],
  ['sa', 'south-america', 'South America', 0.05, 'The Amazon carries more water than the next several largest rivers combined.'],
  ['oc', 'oceania', 'Australia or New Zealand', 0.25, 'The Murray–Darling basin covers about a seventh of Australia.'],
];
for (const [t, id, name, c, note] of riverCont) P({ id: `river-${id}`, kind: R, text: `Name a river in ${name}`, c, note, v: T(t), l: S(t) });

const riverCountry: [string, string, number, string][] = [
  ['gb', 'the UK', 0, 'The Severn, at 354 km, is the longest river in Great Britain.'],
  ['ie', 'the Republic of Ireland', 0.15, 'The Shannon is the longest river in the British Isles, at about 360 km.'],
  ['fr', 'France', 0.05, 'The Loire is the longest river that flows entirely within France.'],
  ['de', 'Germany', 0.1, 'The Danube rises in Germany\'s Black Forest, at Donaueschingen.'],
  ['es', 'Spain', 0.15, 'The Ebro is the only major Spanish river that flows into the Mediterranean.'],
  ['it', 'Italy', 0.1, 'The Po is Italy\'s longest river, crossing the north from the Alps to the Adriatic.'],
  ['pl', 'Poland', 0.2, 'The Vistula flows through both Kraków and Warsaw on its way to the Baltic.'],
  ['ru', 'Russia', 0.1, 'Russia has five of the world\'s twenty longest rivers: the Yenisei, Ob, Amur, Lena and Volga.'],
  ['ua', 'Ukraine', 0.25, 'The Dnieper splits Ukraine in two and flows through Kyiv.'],
  ['at', 'Austria', 0.25, 'The Inn joins the Danube at Passau, where Austria meets Germany.'],
  ['ro', 'Romania', 0.3, 'The Danube ends in Romania, in a delta full of reed beds and pelicans.'],
  ['cz', 'Czechia', 0.25, 'The Vltava joins the Elbe at Mělník, north of Prague.'],
  ['us', 'the United States', 0, 'The Missouri is the longest river in the United States.'],
  ['ca', 'Canada', 0.15, 'The Mackenzie is Canada\'s longest river, flowing north into the Arctic Ocean.'],
  ['mx', 'Mexico', 0.3, 'The Rio Grande is called the Río Bravo in Mexico.'],
  ['br', 'Brazil', 0.15, 'The São Francisco is the longest river that flows entirely within Brazil.'],
  ['ar', 'Argentina', 0.3, 'The Paraná and the Uruguay meet to form the Río de la Plata.'],
  ['co', 'Colombia', 0.3, 'The Magdalena runs the length of Colombia to the Caribbean.'],
  ['pe', 'Peru', 0.3, 'The Amazon\'s farthest source is in the Peruvian Andes.'],
  ['cn', 'China', 0.05, 'The Yellow River takes its colour from the loess silt it carries.'],
  ['in', 'India', 0.05, 'The Ganges is sacred in Hinduism and is worshipped as the goddess Ganga.'],
  ['pk', 'Pakistan', 0.2, 'The Indus has been Pakistan\'s lifeline since the Indus Valley civilisation.'],
  ['tr', 'Türkiye', 0.3, 'Both the Tigris and the Euphrates rise in the mountains of eastern Türkiye.'],
  ['kz', 'Kazakhstan', 0.4, 'The Ural River is often taken as part of the border between Europe and Asia.'],
  ['au', 'Australia', 0.15, 'The Murray is Australia\'s longest river, at about 2,500 km.'],
];
for (const [cc, name, c, note] of riverCountry) P({ id: `river-in-${cc}`, kind: R, text: `Name a river in ${name}`, c, note, v: C(cc), l: SC(cc) });
P({ id: 'river-england', kind: R, text: 'Name a river in England', c: 0, note: 'The Thames is the longest river entirely in England.', v: T('eng'), l: S('eng') });
P({ id: 'river-scotland', kind: R, text: 'Name a river in Scotland', c: 0.1, note: 'The Tay carries more water than any other river in the UK.', v: T('sco'), l: S('sco') });
P({ id: 'river-wales', kind: R, text: 'Name a river in Wales', c: 0.2, note: 'The Severn and the Wye both rise on the slopes of Plynlimon in mid Wales.', v: T('wal'), l: S('wal') });

const mouths: [string, string, number, string, string[]?, string[]?][] = [
  ['black-sea', 'the Black Sea', 0.25, 'The Danube delta on the Black Sea is the best-preserved river delta in Europe.'],
  ['mediterranean', 'the Mediterranean', 0.25, 'The Nile delta is so flat that rising seas threaten much of it.'],
  ['north-sea', 'the North Sea', 0.25, 'The Rhine–Meuse delta around Rotterdam holds Europe\'s busiest port.', [], ['medway']],
  ['baltic', 'the Baltic Sea', 0.35, 'The Baltic is so fed by rivers that it is only about a quarter as salty as the ocean.'],
  ['caspian', 'the Caspian Sea', 0.35, 'The Volga supplies about four fifths of the water flowing into the Caspian.', [], ['aras']],
  ['arctic', 'the Arctic Ocean', 0.35, 'Siberia\'s Ob, Yenisei and Lena pour huge amounts of fresh water into the Arctic.'],
  ['atlantic', 'the Atlantic Ocean', 0.2, 'The Amazon pushes fresh water more than 100 km out into the Atlantic.'],
  ['pacific', 'the Pacific Ocean', 0.3, 'The Columbia carries more water to the Pacific than any other river in the Americas.'],
  ['indian', 'the Indian Ocean', 0.3, 'The Zambezi is the largest African river flowing into the Indian Ocean.', [], ['brahmaputra', 'tigris', 'euphrates', 'karun']],
  ['gulf-of-mexico', 'the Gulf of Mexico', 0.3, 'The Mississippi drains about 40 percent of the lower 48 US states.'],
  ['bay-of-bengal', 'the Bay of Bengal', 0.4, 'The Ganges–Brahmaputra delta is the largest delta in the world.', [], ['brahmaputra', 'irrawaddy', 'salween']],
  ['arabian-sea', 'the Arabian Sea', 0.5, 'The Narmada is one of few big Indian rivers that flow west.'],
  ['south-china-sea', 'the South China Sea', 0.45, 'The Mekong splits into many channels in Vietnam, called the Nine Dragons.'],
  ['caribbean', 'the Caribbean Sea', 0.6, 'The Magdalena carries more sediment to the sea than any other river in South America\'s north.'],
  ['irish-sea', 'the Irish Sea', 0.35, 'The Mersey estuary made Liverpool one of the great Atlantic ports.'],
];
for (const [sea, name, c, note, vx, lx] of mouths) P({ id: `river-into-${sea}`, kind: R, text: `Name a river that flows into ${name}`, c, note, v: r => mouthIn(r, sea) === 'valid', l: r => mouthIn(r, sea) === 'lenient', vx, lx });

const tribs: [string, string, number, string, string[]?][] = [
  ['amazon', 'the Amazon', 0.45, 'The Rio Negro is so dark that it runs beside the muddy Amazon for miles before they mix.', ['maranon', 'ucayali', 'tocantins']],
  ['danube', 'the Danube', 0.45, 'The Danube gathers water from 19 countries, more than any other river.', ['mura', 'drina']],
  ['rhine', 'the Rhine', 0.45, 'The Moselle meets the Rhine at Koblenz, at a point called the Deutsches Eck.'],
  ['ganges', 'the Ganges', 0.5, 'The Yamuna meets the Ganges at Prayagraj, the site of the Kumbh Mela.', ['brahmaputra']],
  ['mississippi', 'the Mississippi', 0.35, 'The Missouri and the Mississippi meet just north of St Louis.', ['red-us']],
];
for (const [river, name, c, note, lx] of tribs) {
  P({ id: `river-trib-${river}`, kind: R, text: `Name a tributary of ${name}`, c, note, v: r => to(r) === river, l: r => downstream(r).slice(1).includes(river), lx });
}
P({ id: 'river-punjab', kind: R, text: 'Name one of the five rivers of the Punjab', c: 0.6, note: 'Punjab means "five waters" in Persian.', v: T('punjab'), l: NONE, closed: true });

P({ id: 'river-over-4000', kind: R, text: 'Name a river longer than 4,000 km', c: 0.3, note: 'Measuring rivers is hard: sources, meanders and estuaries all change the total.', v: num('km', 4000), l: NONE, lx: ['parana', 'amur', 'mackenzie', 'mississippi', 'missouri', 'ob', 'yenisei'] });
P({ id: 'river-over-3000', kind: R, text: 'Name a river longer than 3,000 km', c: 0.3, note: 'Only about 30 rivers in the world are longer than 3,000 km.', v: num('km', 3000), l: NONE, lx: ['rio-grande', 'brahmaputra', 'purus', 'jurua', 'madeira', 'st-lawrence', 'syr-darya', 'darling', 'murray', 'paraguay', 'amur', 'mackenzie'] });
P({ id: 'river-capital', kind: R, text: 'Name a river that flows through a capital city', c: 0.1, note: 'The Danube flows through four capitals: Vienna, Bratislava, Budapest and Belgrade.', v: T('cap'), l: S('cap') });
P({ id: 'river-capital-europe', kind: R, text: 'Name a river that flows through a European capital', c: 0.15, note: 'Prague\'s river, the Vltava, is better known abroad by its German name, the Moldau.', v: and(T('cap'), T('eu')), l: or(and(S('cap'), or(T('eu'), S('eu'))), and(T('cap'), S('eu'))) });
P({ id: 'river-border', kind: R, text: 'Name a river that forms part of a border between countries', c: 0.3, note: 'The Rio Grande forms about 2,000 km of the border between the US and Mexico.', v: T('border'), l: S('border') });
P({ id: 'river-many-countries', kind: R, text: 'Name a river that flows through more than three countries', c: 0.4, note: 'The Danube flows through or along ten countries, more than any other river.', v: r => r.countries.length > 3, l: r => r.countries.length + r.softC.length > 3, lx: ['kagera', 'syr-darya'] });
P({ id: 'river-endorheic', kind: R, text: 'Name a river that never reaches the ocean', c: 0.6, note: 'The Okavango spreads out and evaporates in the Kalahari instead of reaching the sea.', v: r => downstream(r).some(w => ENDORHEIC.has(w)), l: NONE });

// ======================= MOUNTAINS
const M: Kind = 'mountain';
P({ id: 'mountain-8000', kind: M, text: 'Name a mountain over 8,000 metres', c: 0.3, note: 'All 14 of the world\'s 8,000-metre peaks are in the Himalaya and the Karakoram.', v: num('m', 8000), l: NONE, closed: true });
P({ id: 'mountain-7000', kind: M, text: 'Name a mountain over 7,000 metres', c: 0.4, note: 'Outside Asia, no mountain reaches 7,000 m: Aconcagua tops out at 6,961 m.', v: num('m', 7000), l: NONE, lx: ['khan-tengri'] });
P({ id: 'mountain-6000-americas', kind: M, text: 'Name a mountain in the Americas over 6,000 metres', c: 0.5, note: 'Chimborazo\'s summit is the point on Earth farthest from its centre, thanks to the equatorial bulge.', v: and(num('m', 6000), or(T('na'), T('sa'))), l: NONE });
P({ id: 'mountain-seven-summits', kind: M, text: 'Name one of the Seven Summits', c: 0.35, note: 'There are two lists: one has Kosciuszko for Australia, the other Puncak Jaya for Oceania.', v: T('seven'), l: S('seven'), closed: true });
P({ id: 'mountain-three-peaks', kind: M, text: 'Name one of the National Three Peaks', c: 0.3, note: 'The Three Peaks Challenge is to climb all three within 24 hours.', v: T('three'), l: NONE, closed: true });
const ranges: [string, string, number, string, string[]?][] = [
  ['himalaya', 'the Himalayas', 0.2, 'The Himalaya are still rising by a few millimetres a year as India pushes into Asia.', ['kailash']],
  ['karakoram', 'the Karakoram', 0.55, 'The Karakoram has some of the longest glaciers outside the polar regions.'],
  ['alps', 'the Alps', 0.1, 'Mont Blanc is the highest mountain in the Alps, at about 4,808 m.', ['mont-ventoux']],
  ['andes', 'the Andes', 0.3, 'The Andes are the longest continental mountain range in the world, about 7,000 km.'],
  ['rockies', 'the Rocky Mountains', 0.4, 'Mount Elbert in Colorado is the highest peak in the Rockies.'],
  ['pyrenees', 'the Pyrenees', 0.45, 'Aneto, in Spain, is the highest peak in the Pyrenees.'],
  ['caucasus', 'the Caucasus', 0.45, 'Elbrus, in the Caucasus, is often counted as Europe\'s highest mountain.'],
];
for (const [rg, name, c, note, lx] of ranges) P({ id: `mountain-range-${rg}`, kind: M, text: `Name a mountain in ${name}`, c, note, v: prop('range', rg), l: NONE, lx });
P({ id: 'mountain-alps-4000', kind: M, text: 'Name a mountain in the Alps over 4,000 metres', c: 0.45, note: 'The Alps have 82 official four-thousanders.', v: and(prop('range', 'alps'), num('m', 4000)), l: NONE });
const mtCont: [string, string, string, number, string][] = [
  ['eu', 'europe', 'Europe', 0.1, 'Whether Europe\'s highest mountain is Elbrus or Mont Blanc depends on where you draw the line.'],
  ['as', 'asia', 'Asia', 0.05, 'Asia has every mountain on Earth higher than 7,000 metres.'],
  ['af', 'africa', 'Africa', 0.1, 'Kilimanjaro is the tallest free-standing mountain in the world.'],
  ['na', 'north-america', 'North America', 0.15, 'Denali rises about 5,500 m from its base, more than Everest does from its plateau.'],
  ['sa', 'south-america', 'South America', 0.2, 'Aconcagua is the highest mountain outside Asia.'],
  ['oc', 'oceania', 'Oceania', 0.4, 'Puncak Jaya, on New Guinea, has small glaciers just south of the Equator.'],
];
for (const [t, id, name, c, note] of mtCont) P({ id: `mountain-${id}`, kind: M, text: `Name a mountain in ${name}`, c, note, v: T(t), l: S(t) });
const mtCountry: [string, string, number, string][] = [
  ['ch', 'Switzerland', 0.15, 'Switzerland has 48 peaks over 4,000 metres.'],
  ['it', 'Italy', 0.25, 'Italy shares Mont Blanc, Monte Rosa and the Matterhorn with its neighbours.'],
  ['fr', 'France', 0.25, 'The French side of Mont Blanc is reached from Chamonix, home of the first Winter Olympics.'],
  ['es', 'Spain', 0.35, 'Spain\'s highest mountain, Teide, is on Tenerife, not the mainland.'],
  ['us', 'the United States', 0.15, 'Mount Whitney and Death Valley, the highest and lowest points in the lower 48 states, are less than 150 km apart.'],
  ['ca', 'Canada', 0.4, 'Mount Logan has the largest base circumference of any non-volcanic mountain.'],
  ['np', 'Nepal', 0.3, 'Nepal has eight of the world\'s fourteen 8,000-metre peaks.'],
  ['cn', 'China', 0.35, 'Everest\'s north side, in Tibet, is climbed from China.'],
  ['pk', 'Pakistan', 0.4, 'Pakistan has five of the fourteen 8,000-metre peaks, including K2.'],
  ['ar', 'Argentina', 0.4, 'Aconcagua, in Argentina, is the highest mountain in the Western Hemisphere.'],
  ['pe', 'Peru', 0.5, 'Huascarán is the highest point in the tropics.'],
  ['cl', 'Chile', 0.5, 'Ojos del Salado on the Chile–Argentina border is the highest volcano on Earth.'],
];
for (const [cc, name, c, note] of mtCountry) P({ id: `mountain-in-${cc}`, kind: M, text: `Name a mountain in ${name}`, c, note, v: C(cc), l: SC(cc) });
P({ id: 'mountain-uk', kind: M, text: 'Name a mountain in the UK', c: 0, note: 'Ben Nevis is the highest mountain in the British Isles, at 1,345 m.', v: C('gb'), l: NONE });
P({ id: 'mountain-england', kind: M, text: 'Name a mountain in England', c: 0.1, note: 'Scafell Pike is England\'s highest mountain, at 978 m.', v: T('eng'), l: NONE });
P({ id: 'mountain-scotland', kind: M, text: 'Name a mountain in Scotland', c: 0.1, note: 'Scotland\'s 282 mountains over 3,000 feet are called Munros.', v: T('sco'), l: NONE });
P({ id: 'mountain-wales', kind: M, text: 'Name a mountain in Wales', c: 0.15, note: 'Snowdon\'s Welsh name, Yr Wyddfa, means "the burial mound".', v: T('wal'), l: NONE });
P({ id: 'mountain-ireland', kind: M, text: 'Name a mountain on the island of Ireland', c: 0.35, note: 'Carrauntoohil in County Kerry is Ireland\'s highest peak, at 1,038 m.', v: T('irl'), l: NONE });
P({ id: 'mountain-country-top', kind: M, text: "Name a mountain that is its country's highest point", c: 0.35, note: 'Everest is the highest point of two countries at once: Nepal and China.', v: T('top'), l: S('top') });

// ======================= VOLCANOES
const V: Kind = 'volcano';
const vCountry: [string, string, number, string][] = [
  ['it', 'Italy', 0.1, 'Vesuvius buried Pompeii and Herculaneum in AD 79.'],
  ['id', 'Indonesia', 0.35, 'Indonesia has more active volcanoes than any other country.'],
  ['jp', 'Japan', 0.3, 'Japan has about a tenth of the world\'s active volcanoes.'],
  ['is', 'Iceland', 0.3, 'Iceland sits on the Mid-Atlantic Ridge, where two plates pull apart.'],
  ['us', 'the United States', 0.2, 'Mount St Helens lost about 400 m of its height in the 1980 eruption.'],
  ['mx', 'Mexico', 0.45, 'Parícutin grew out of a cornfield in 1943, watched by the farmer who owned it.'],
  ['ec', 'Ecuador', 0.5, 'Cotopaxi is one of the highest active volcanoes in the world.'],
  ['cl', 'Chile', 0.5, 'Chile has around 90 volcanoes considered potentially active.'],
  ['nz', 'New Zealand', 0.45, 'Mount Ngauruhoe played Mount Doom in The Lord of the Rings films.'],
];
for (const [cc, name, c, note] of vCountry) P({ id: `volcano-in-${cc}`, kind: V, text: `Name a volcano in ${name}`, c, note, v: C(cc), l: SC(cc) });
P({ id: 'volcano-central-america', kind: V, text: 'Name a volcano in Central America', c: 0.55, note: 'Guatemala\'s Fuego has been erupting almost continuously since 2002.', v: or(C('gt'), C('sv'), C('hn'), C('ni'), C('cr'), C('pa'), C('bz')), l: NONE });
const vCont: [string, string, string, number, string][] = [
  ['eu', 'europe', 'Europe', 0.15, 'Etna is the most active volcano in Europe and has been erupting on and off for 500,000 years.'],
  ['as', 'asia', 'Asia', 0.2, 'Tambora\'s eruption in 1815 caused the "year without a summer" in Europe.'],
  ['af', 'africa', 'Africa', 0.35, 'Nyiragongo has one of the largest lava lakes on Earth.'],
  ['na', 'north-america', 'North America', 0.25, 'Popocatépetl, near Mexico City, is one of the most active volcanoes in Mexico.'],
  ['sa', 'south-america', 'South America', 0.3, 'Nevado del Ruiz\'s 1985 eruption melted glaciers and sent deadly mudflows into Armero.'],
  ['oc', 'oceania', 'Oceania', 0.35, 'Mauna Loa is the largest active volcano on Earth by volume.'],
];
for (const [t, id, name, c, note] of vCont) P({ id: `volcano-${id}`, kind: V, text: `Name a volcano in ${name}`, c, note, v: T(t), l: S(t) });
P({ id: 'volcano-active', kind: V, text: 'Name an active volcano', c: 0.15, note: 'About 50 volcanoes erupt somewhere in the world in a typical year.', v: T('act'), l: S('act') });
P({ id: 'volcano-ring-of-fire', kind: V, text: 'Name a volcano on the Pacific Ring of Fire', c: 0.4, note: 'About three quarters of the world\'s active volcanoes are around the Pacific.', v: T('rof'), l: S('rof') });
P({ id: 'volcano-5000', kind: V, text: 'Name a volcano over 5,000 metres', c: 0.5, note: 'Ojos del Salado, at 6,893 m, is the highest volcano on Earth.', v: num('m', 5000), l: NONE });

// ======================= RANGES
const G: Kind = 'range';
const rCont: [string, string, string, number, string][] = [
  ['eu', 'europe', 'Europe', 0, 'The Alps stretch across eight countries, from France to Slovenia.'],
  ['as', 'asia', 'Asia', 0.05, 'The Himalaya means "abode of snow" in Sanskrit.'],
  ['af', 'africa', 'Africa', 0.25, 'The Atlas Mountains separate the Mediterranean coast from the Sahara.'],
  ['oc', 'oceania', 'Australia or New Zealand', 0.35, 'The Great Dividing Range is the third-longest land range in the world.'],
];
for (const [t, id, name, c, note] of rCont) P({ id: `range-${id}`, kind: G, text: `Name a mountain range in ${name}`, c, note, v: T(t), l: S(t) });
P({ id: 'range-americas', kind: G, text: 'Name a mountain range in the Americas', c: 0.1, note: 'The Andes and the Rockies are both part of the mountain chain running down the Americas\' Pacific side.', v: or(T('na'), T('sa')), l: or(S('na'), S('sa')) });
P({ id: 'range-north-america', kind: G, text: 'Name a mountain range in North America', c: 0.15, note: 'The Appalachians are far older than the Rockies and were once as high.', v: T('na'), l: S('na') });
P({ id: 'range-uk', kind: G, text: 'Name a mountain range or upland in the UK', c: 0.2, note: 'The Pennines are often called the backbone of England.', v: T('uk'), l: NONE });
P({ id: 'range-us', kind: G, text: 'Name a mountain range in the United States', c: 0.2, note: 'The Sierra Nevada holds Yosemite and Mount Whitney.', v: C('us'), l: SC('us') });
P({ id: 'range-france', kind: G, text: 'Name a mountain range in France', c: 0.3, note: 'The Jura mountains gave their name to the Jurassic period.', v: C('fr'), l: SC('fr') });
P({ id: 'range-border', kind: G, text: 'Name a mountain range that forms part of a border between countries', c: 0.35, note: 'The Pyrenees form almost all of the border between France and Spain.', v: T('border'), l: S('border') });

// ======================= ISLANDS
const I: Kind = 'island';
P({ id: 'island-greek', kind: I, text: 'Name a Greek island', c: 0, note: 'Greece has about 6,000 islands, of which around 200 are inhabited.', v: C('gr'), l: NONE });
P({ id: 'island-canary', kind: I, text: 'Name one of the Canary Islands', c: 0.15, note: 'The Canaries are named after dogs (Latin canis), not birds.', v: T('canary'), l: NONE, closed: true });
P({ id: 'island-balearic', kind: I, text: 'Name one of the Balearic Islands', c: 0.2, note: 'Majorca, Minorca, Ibiza and Formentera are the four main Balearic Islands.', v: T('balearic'), l: NONE, closed: true });
P({ id: 'island-mediterranean', kind: I, text: 'Name an island in the Mediterranean', c: 0, note: 'Sicily is the largest island in the Mediterranean.', v: T('med'), l: S('med') });
P({ id: 'island-caribbean', kind: I, text: 'Name a Caribbean island', c: 0.05, note: 'Cuba is the largest island in the Caribbean.', v: T('carib'), l: S('carib') });
P({ id: 'island-hawaiian', kind: I, text: 'Name one of the Hawaiian Islands', c: 0.3, note: 'The island of Hawaiʻi is still growing, thanks to Kīlauea.', v: T('hawaii'), l: NONE, closed: true });
P({ id: 'island-scottish', kind: I, text: 'Name a Scottish island', c: 0.1, note: 'Scotland has about 900 offshore islands, around 100 of them inhabited.', v: T('sco'), l: S('sco') });
P({ id: 'island-english', kind: I, text: 'Name an English island', c: 0.25, note: 'The Isle of Wight is England\'s largest island.', v: T('eng'), l: S('eng') });
P({ id: 'island-welsh', kind: I, text: 'Name a Welsh island', c: 0.45, note: 'Anglesey is the largest island in Wales, joined to the mainland by two bridges.', v: T('wal'), l: S('wal') });
P({ id: 'island-british-isles', kind: I, text: 'Name an island in the British Isles', c: 0.1, note: 'The British Isles contain more than 6,000 islands.', v: or(T('bi'), T('eng'), T('sco'), T('wal'), T('ni')), l: S('bi') });
P({ id: 'island-irish', kind: I, text: 'Name an island off the coast of the Republic of Ireland', c: 0.55, note: 'Skellig Michael\'s monastery was used as a location in Star Wars.', v: and(C('ie'), not(prop('km2', 84421))), l: NONE });
P({ id: 'island-channel', kind: I, text: 'Name one of the Channel Islands', c: 0.25, note: 'The Channel Islands are Crown Dependencies: they are not part of the UK.', v: T('ci'), l: NONE, closed: true });
P({ id: 'island-japan', kind: I, text: 'Name a Japanese island', c: 0.25, note: 'Japan is made up of more than 14,000 islands.', v: C('jp'), l: NONE });
P({ id: 'island-japan-main', kind: I, text: "Name one of Japan's four main islands", c: 0.35, note: 'Honshu holds Tokyo, Osaka and Kyoto, and is the seventh-largest island in the world.', v: T('jp4'), l: NONE, closed: true });
P({ id: 'island-indonesia', kind: I, text: 'Name an Indonesian island', c: 0.2, note: 'Indonesia has about 17,000 islands, the most of any country.', v: C('id'), l: NONE });
P({ id: 'island-philippines', kind: I, text: 'Name an island of the Philippines', c: 0.45, note: 'The Philippines has more than 7,600 islands.', v: C('ph'), l: NONE });
P({ id: 'island-thailand', kind: I, text: 'Name a Thai island', c: 0.35, note: 'Phuket is Thailand\'s largest island.', v: C('th'), l: NONE });
P({ id: 'island-italy', kind: I, text: 'Name an Italian island', c: 0.15, note: 'Lampedusa is closer to Africa than to mainland Italy.', v: C('it'), l: NONE });
P({ id: 'island-croatia', kind: I, text: 'Name a Croatian island', c: 0.45, note: 'Croatia has more than a thousand islands along its Adriatic coast.', v: C('hr'), l: NONE });
P({ id: 'island-france', kind: I, text: 'Name an island that belongs to France', c: 0.25, note: 'Thanks to its overseas islands, France has territory in every ocean.', v: C('fr'), l: NONE });
P({ id: 'island-us', kind: I, text: 'Name an island that belongs to the United States', c: 0.2, note: 'Manhattan was bought from the Lenape in 1626 for goods said to be worth 60 guilders.', v: C('us'), l: NONE });
P({ id: 'island-canada', kind: I, text: 'Name a Canadian island', c: 0.3, note: 'Baffin Island is the fifth-largest island in the world.', v: C('ca'), l: NONE });
P({ id: 'island-australia', kind: I, text: 'Name an Australian island', c: 0.3, note: "K'gari, once called Fraser Island, is the world's largest sand island.", v: C('au'), l: NONE });
P({ id: 'island-nz', kind: I, text: 'Name a New Zealand island', c: 0.3, note: 'Stewart Island, or Rakiura, is one of the best places to see kiwi in the wild.', v: C('nz'), l: NONE });
P({ id: 'island-portugal', kind: I, text: 'Name a Portuguese island', c: 0.35, note: 'Pico, in the Azores, has Portugal\'s highest mountain.', v: C('pt'), l: NONE });
P({ id: 'island-germany', kind: I, text: 'Name a German island', c: 0.5, note: 'Rügen, in the Baltic, is Germany\'s largest island.', v: C('de'), l: NONE });
P({ id: 'island-baltic', kind: I, text: 'Name an island in the Baltic Sea', c: 0.5, note: 'Gotland is the largest island in the Baltic.', v: T('baltic'), l: S('baltic') });
P({ id: 'island-arctic', kind: I, text: 'Name an island in the Arctic Ocean', c: 0.45, note: 'Hans Island was split between Canada and Denmark in 2022, ending the "Whisky War".', v: T('arctic'), l: S('arctic') });
P({ id: 'island-atlantic', kind: I, text: 'Name an island in the Atlantic Ocean', c: 0.15, note: 'Tristan da Cunha is one of the most remote inhabited islands in the world.', v: T('atl'), l: or(S('atl'), T('carib'), S('carib')) });
P({ id: 'island-pacific', kind: I, text: 'Name an island in the Pacific Ocean', c: 0.15, note: 'Easter Island is more than 2,000 km from the nearest inhabited island.', v: T('pac'), l: S('pac') });
P({ id: 'island-indian', kind: I, text: 'Name an island in the Indian Ocean', c: 0.25, note: 'Madagascar split from India about 88 million years ago.', v: T('ind'), l: S('ind') });
P({ id: 'island-shared', kind: I, text: 'Name an island shared by more than one country', c: 0.35, note: 'Borneo is the only island divided between three countries.', v: p => p.countries.length > 1, l: NONE, lx: ['cyprus'] });
P({ id: 'island-bigger-than-gb', kind: I, text: 'Name an island bigger than Great Britain', c: 0.45, note: 'Great Britain is the ninth-largest island in the world.', v: num('km2', 209331), l: NONE, closed: true });
P({ id: 'island-100000', kind: I, text: 'Name an island larger than 100,000 km²', c: 0.45, note: 'Iceland only just makes it, at about 103,000 km² including small islands.', v: num('km2', 100000), l: NONE });
P({ id: 'island-in-lake', kind: I, text: 'Name an island in a lake', c: 0.6, note: 'Manitoulin, in Lake Huron, is the largest lake island in the world.', v: T('lake'), l: S('lake') });
P({ id: 'island-in-river', kind: I, text: 'Name an island in a river', c: 0.6, note: 'Paris began on the Île de la Cité, an island in the Seine.', v: T('river'), l: S('river') });
const iCont: [string, string, string, number, string][] = [
  ['eu', 'europe', 'Europe', 0.05, 'Great Britain is the largest island in Europe.'],
  ['as', 'asia', 'Asia', 0.15, 'Borneo is the largest island in Asia.'],
  ['af', 'africa', 'Africa', 0.25, 'Madagascar is the fourth-largest island in the world.'],
  ['na', 'north-america', 'North America', 0.15, 'Greenland is geographically part of North America, though it belongs to Denmark.'],
  ['sa', 'south-america', 'South America', 0.45, 'Darwin\'s visit to the Galápagos in 1835 helped inspire his theory of evolution.'],
  ['oc', 'oceania', 'Oceania', 0.2, 'New Guinea is the largest island in the Southern Hemisphere.'],
];
for (const [t, id, name, c, note] of iCont) P({ id: `island-${id}`, kind: I, text: `Name an island in ${name}`, c, note, v: T(t), l: S(t) });

// ======================= LAKES
const L: Kind = 'lake';
P({ id: 'lake-great-lakes', kind: L, text: 'Name one of the Great Lakes', c: 0.1, note: 'Lake Michigan is the only Great Lake entirely within the United States.', v: T('great'), l: NONE, closed: true });
P({ id: 'lake-african-great-lakes', kind: L, text: "Name one of Africa's Great Lakes", c: 0.4, note: 'Lake Tanganyika is the second-deepest lake in the world.', v: T('afgl'), l: NONE });
const lCont: [string, string, string, number, string][] = [
  ['eu', 'europe', 'Europe', 0.1, 'Lake Ladoga, near St Petersburg, is the largest lake in Europe.'],
  ['as', 'asia', 'Asia', 0.15, 'Lake Baikal holds about a fifth of the world\'s unfrozen fresh surface water.'],
  ['af', 'africa', 'Africa', 0.15, 'Lake Victoria is the largest lake in Africa and the source of the White Nile.'],
  ['na', 'north-america', 'North America', 0.1, 'Lake Superior holds about ten percent of the world\'s fresh surface water.'],
  ['sa', 'south-america', 'South America', 0.45, 'Lake Titicaca is often called the highest navigable lake in the world.'],
  ['oc', 'oceania', 'Australia or New Zealand', 0.45, 'Lake Taupō fills the crater of a supervolcano.'],
];
for (const [t, id, name, c, note] of lCont) P({ id: `lake-${id}`, kind: L, text: `Name a lake in ${name}`, c, note, v: T(t), l: S(t) });
P({ id: 'lake-uk', kind: L, text: 'Name a lake or loch in the UK', c: 0.05, note: 'Lough Neagh in Northern Ireland is the largest lake in the UK.', v: C('gb'), l: NONE });
P({ id: 'lake-scotland', kind: L, text: 'Name a Scottish loch', c: 0.15, note: 'Loch Ness holds more water than all the lakes of England and Wales together.', v: T('sco'), l: NONE });
P({ id: 'lake-district', kind: L, text: 'Name a lake in the Lake District', c: 0.2, note: 'Bassenthwaite Lake is the only body of water in the Lake District with "Lake" in its name.', v: T('eng'), l: NONE });
P({ id: 'lake-italy', kind: L, text: 'Name an Italian lake', c: 0.3, note: 'Lake Garda is the largest lake in Italy.', v: C('it'), l: NONE });
P({ id: 'lake-switzerland', kind: L, text: 'Name a Swiss lake', c: 0.3, note: 'Lake Geneva is shaped like a crescent and shared with France.', v: C('ch'), l: NONE });
P({ id: 'lake-russia', kind: L, text: 'Name a lake in Russia', c: 0.4, note: 'Baikal is the oldest lake on Earth, at about 25 million years.', v: C('ru'), l: NONE });
P({ id: 'lake-10000', kind: L, text: 'Name a lake larger than 10,000 km²', c: 0.45, note: 'The Caspian Sea is by far the largest lake on Earth, at about 371,000 km².', v: num('km2', 10000), l: NONE, lx: ['aral', 'maracaibo', 'vostok'] });
P({ id: 'lake-shared', kind: L, text: 'Name a lake shared by more than one country', c: 0.3, note: 'Lake Constance has no agreed border between Germany, Switzerland and Austria.', v: p => p.countries.length > 1, l: NONE });
P({ id: 'lake-salt', kind: L, text: 'Name a salt lake', c: 0.4, note: 'The Dead Sea is almost ten times saltier than the ocean.', v: T('salt'), l: S('salt') });
P({ id: 'lake-reservoir', kind: L, text: 'Name a man-made lake', c: 0.5, note: 'Lake Volta in Ghana is the largest reservoir in the world by area.', v: T('made'), l: NONE });

// ======================= SEAS
const W: Kind = 'sea';
const ocean = prop('type', 'ocean');
P({ id: 'sea-ocean', kind: W, text: 'Name an ocean', c: 0, note: 'The Southern Ocean was recognised by National Geographic as the fifth ocean in 2021.', v: ocean, l: NONE, closed: true });
const partOf = (target: string, depth: 'direct' | 'any'): Pred => p => {
  let w = typeof p.props.partOf === 'string' ? p.props.partOf : undefined;
  let first = true;
  while (w) {
    if (w === target) return depth === 'any' || first;
    first = false;
    w = PARENT[w];
  }
  return false;
};
P({ id: 'sea-part-of-med', kind: W, text: 'Name a sea that is part of the Mediterranean', c: 0.4, note: 'The Adriatic gets its name from the ancient port of Adria, near Venice.', v: and(partOf('mediterranean', 'direct'), prop('type', 'sea'), p => p.slug !== 'black-sea'), l: or(and(partOf('mediterranean', 'any'), not(prop('type', 'sea'))), p => p.slug === 'black-sea' || p.slug === 'sea-of-azov') });
const oceanParts: [string, string, number, string][] = [
  ['atlantic', 'the Atlantic Ocean', 0.3, 'The Sargasso Sea is the only sea with no coastline.'],
  ['pacific', 'the Pacific Ocean', 0.35, 'The South China Sea is one of the busiest shipping routes in the world.'],
  ['indian', 'the Indian Ocean', 0.35, 'The Red Sea is getting wider by about a centimetre a year.'],
  ['arctic', 'the Arctic Ocean', 0.45, 'The Barents Sea stays ice-free in winter thanks to the North Atlantic Current.'],
];
for (const [o, name, c, note] of oceanParts) {
  P({ id: `sea-part-of-${o}`, kind: W, text: `Name a sea, gulf or bay that is part of ${name}`, c, note, v: and(or(prop('type', 'sea'), prop('type', 'gulf'), prop('type', 'bay')), partOf(o, 'direct')), l: and(not(ocean), partOf(o, 'any')), lx: o === 'atlantic' ? ['weddell-sea'] : o === 'pacific' ? ['ross-sea', 'timor-sea'] : o === 'indian' ? ['arafura-sea', 'java-sea', 'gulf-of-carpentaria'] : o === 'arctic' ? ['norwegian-sea'] : [] });
}
const seaBorders: [string, string, string, number, string][] = [
  ['ru', 'borders-russia', 'Name a sea that borders Russia', 0.35, 'Russia has the longest Arctic coastline of any country.'],
  ['it', 'borders-italy', 'Name a sea that borders Italy', 0.3, 'No point in Italy is more than about 200 km from the sea.'],
  ['tr', 'turkey', "Name a sea or strait on Türkiye's coast", 0.3, 'Istanbul straddles the Bosphorus, with one side in Europe and the other in Asia.'],
  ['gb', 'uk', 'Name a sea, channel or bay around the UK', 0.15, 'The Strait of Dover is only about 33 km wide at its narrowest.'],
  ['au', 'australia', "Name a sea, strait or bay on Australia's coast", 0.45, 'Captain Cook first landed in Australia at Botany Bay in 1770.'],
  ['cn', 'china', "Name a sea or strait on China's coast", 0.45, 'The Yellow Sea is named after the silt the Yellow River pours into it.'],
  ['jp', 'japan', "Name a sea, strait or bay on Japan's coast", 0.5, 'Tokyo Bay was where the Second World War formally ended, aboard USS Missouri.'],
  ['id', 'indonesia', "Name a sea or strait on Indonesia's coast", 0.55, 'The Strait of Malacca is one of the busiest shipping lanes in the world.'],
  ['ca', 'canada', "Name a sea, bay or strait on Canada's coast", 0.45, 'The Bay of Fundy has the highest tides in the world, up to 16 m.'],
  ['us', 'usa', "Name a sea, bay or strait on the US coast", 0.35, 'The Golden Gate is the strait under the bridge, not the bridge itself.'],
  ['se', 'sweden', "Name a sea or strait on Sweden's coast", 0.5, 'The Øresund Bridge links Sweden with Denmark.'],
];
for (const [cc, id, text, c, note] of seaBorders) {
  const seaOnly = id.startsWith('borders-');
  // The UK's overseas territories touch half the world's seas; "around the UK" means home waters.
  const l = cc === 'gb' ? (p: P) => p.slug === 'atlantic' : or(and(ocean, or(C(cc), SC(cc))), SC(cc), seaOnly ? and(C(cc), not(prop('type', 'sea'))) : NONE);
  P({ id: `sea-${id}`, kind: W, text, c, note, v: and(C(cc), not(ocean), seaOnly ? prop('type', 'sea') : () => true), l, lx: cc === 'au' ? ['southern'] : [] });
}
P({ id: 'sea-strait', kind: W, text: 'Name a strait', c: 0.25, note: 'The Strait of Gibraltar is only about 14 km wide.', v: prop('type', 'strait'), l: prop('type', 'channel') });
P({ id: 'sea-gulf', kind: W, text: 'Name a gulf', c: 0.25, note: 'The Gulf of Mexico is the largest gulf in the world.', v: prop('type', 'gulf'), l: NONE });
P({ id: 'sea-bay', kind: W, text: 'Name a bay (not a gulf or strait)', c: 0.3, note: 'Hudson Bay is so big that it is sometimes counted as a sea.', v: prop('type', 'bay'), l: NONE });
P({ id: 'sea-europe', kind: W, text: 'Name a sea around Europe', c: 0.1, note: 'The Baltic is one of the least salty seas in the world.', v: and(T('eu'), prop('type', 'sea')), l: or(and(S('eu'), prop('type', 'sea')), and(T('eu'), not(prop('type', 'sea')))) });
P({ id: 'sea-asia', kind: W, text: 'Name a sea around Asia', c: 0.25, note: 'The Sea of Okhotsk is the southernmost sea in the world to freeze over.', v: and(T('as'), prop('type', 'sea')), l: or(and(S('as'), prop('type', 'sea')), and(T('as'), not(prop('type', 'sea')))) });
P({ id: 'sea-africa', kind: W, text: "Name a sea or gulf on Africa's coast", c: 0.35, note: 'The Gulf of Guinea holds the point where the Equator crosses the Prime Meridian.', v: and(T('af'), or(prop('type', 'sea'), prop('type', 'gulf'))), l: or(and(T('af'), not(or(prop('type', 'sea'), prop('type', 'gulf')))), S('af'), and(ocean, C('za'))) });
P({ id: 'sea-colour', kind: W, text: 'Name a sea named after a colour', c: 0.3, note: 'The Black, Red, White and Yellow Seas may get their names from old compass colours.', v: p => ['black-sea', 'red-sea', 'white-sea', 'yellow-sea'].includes(p.slug), l: NONE, closed: true });

// ======================= DESERTS
const D: Kind = 'desert';
P({ id: 'desert-africa', kind: D, text: 'Name a desert in Africa', c: 0.05, note: 'The Sahara is about the size of the United States.', v: T('af'), l: S('af') });
P({ id: 'desert-asia', kind: D, text: 'Name a desert in Asia', c: 0.2, note: 'The Gobi is one of the best places on Earth to find dinosaur eggs.', v: T('as'), l: S('as') });
P({ id: 'desert-americas', kind: D, text: 'Name a desert in the Americas', c: 0.25, note: 'Parts of the Atacama have never recorded any rain.', v: or(T('na'), T('sa')), l: NONE });
P({ id: 'desert-australia', kind: D, text: 'Name a desert in Australia', c: 0.5, note: 'The Great Victoria Desert is Australia\'s largest.', v: T('oc'), l: NONE });
P({ id: 'desert-cold', kind: D, text: 'Name a cold desert', c: 0.55, note: 'Antarctica is the largest desert in the world, because so little snow falls there.', v: T('cold'), l: S('cold') });
P({ id: 'desert-shared', kind: D, text: 'Name a desert that spans more than one country', c: 0.3, note: 'The Sahara stretches across ten countries.', v: p => p.countries.length > 1, l: p => p.softC.length > 0 });

// ======================= WATERFALLS
const F: Kind = 'waterfall';
const fCont: [string, string, string, number, string][] = [
  ['af', 'africa', 'Africa', 0.25, 'Victoria Falls is known locally as Mosi-oa-Tunya, "the smoke that thunders".'],
  ['sa', 'south-america', 'South America', 0.3, 'Angel Falls is named after Jimmie Angel, an American pilot who flew over it in 1933.'],
  ['eu', 'europe', 'Europe', 0.4, 'Sherlock Holmes fought Moriarty at the Reichenbach Falls.'],
  ['na', 'north-america', 'North America', 0.4, 'Niagara Falls has moved about 11 km upstream over the past 12,000 years.'],
  ['as', 'asia', 'Asia', 0.65, 'Ban Gioc–Detian Falls straddles the border between Vietnam and China.'],
  ['oc', 'oceania', 'Australia or New Zealand', 0.7, 'Sutherland Falls in Fiordland is one of New Zealand\'s tallest waterfalls.'],
];
for (const [t, id, name, c, note] of fCont) P({ id: `waterfall-${id}`, kind: F, text: `Name a waterfall in ${name}`, c, note, v: T(t), l: S(t) });
P({ id: 'waterfall-iceland', kind: F, text: 'Name a waterfall in Iceland', c: 0.5, note: 'Icelandic waterfalls end in "foss", meaning waterfall.', v: C('is'), l: NONE });
P({ id: 'waterfall-uk', kind: F, text: 'Name a waterfall in the UK', c: 0.55, note: 'Eas a\' Chual Aluinn in Sutherland is the UK\'s highest waterfall, about 200 m.', v: T('uk'), l: NONE });
P({ id: 'waterfall-border', kind: F, text: 'Name a waterfall on a border between two countries', c: 0.35, note: 'Iguazu Falls is made up of about 275 separate drops along the Argentina–Brazil border.', v: p => p.countries.length > 1, l: NONE });
P({ id: 'waterfall-500', kind: F, text: 'Name a waterfall taller than 500 metres', c: 0.6, note: 'Angel Falls, at 979 m, is the highest uninterrupted waterfall on Earth.', v: num('m', 500), l: NONE });

// ---------------------------------------------------------------- build & check
interface Out { id: string; theme: 'physical'; kind: Kind; text: string; valid: string[]; lenient?: string[]; c: number; note: string }
const outPrompts: Out[] = [];
const problems: string[] = [];
const used = new Set<string>();
const resolveKey = (kind: Kind, s: string) => {
  const k = s.includes(':') ? s : `${kind}:${s}`;
  if (!byKey.has(k)) throw new Error(`unknown key ${k}`);
  return k;
};
for (const d of defs) {
  const pool = of(d.kind);
  const lx = new Set((d.lx ?? []).map(s => resolveKey(d.kind, s)));
  const len = new Set([...pool.filter(p => d.l?.(p)).map(p => p.key), ...lx]);
  const valid = [...new Set([...pool.filter(p => d.v(p)).map(p => p.key), ...(d.vx ?? []).map(s => resolveKey(d.kind, s))])].filter(k => !len.has(k) || !lx.has(k));
  const lenient = [...len].filter(k => !valid.includes(k));
  if (valid.length < 5 && !d.closed) problems.push(`${d.id}: only ${valid.length} valid`);
  if (valid.length < 3) problems.push(`${d.id}: fewer than 3 valid`);
  if (!/^Name (a|an|one) /.test(d.text) || d.text.endsWith('.')) problems.push(`${d.id}: bad text`);
  for (const k of [...valid, ...lenient]) used.add(k);
  outPrompts.push({ id: d.id, theme: 'physical', kind: d.kind, text: d.text, valid, ...(lenient.length ? { lenient } : {}), c: d.c, note: d.note });
}
const ids = new Set<string>();
for (const p of outPrompts) { if (ids.has(p.id)) problems.push(`dup id ${p.id}`); ids.add(p.id); }
for (const p of places) if (!used.has(p.key)) problems.push(`unused ${p.key}`);

// ---------------------------------------------------------------- emit
const q = (s: string) => `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
const arr = (a: string[]) => `[${a.map(q).join(', ')}]`;
const propsStr = (o: P['props']) => `{ ${Object.entries(o).map(([k, v]) => `${k}: ${typeof v === 'string' ? q(v) : v}`).join(', ')} }`;
const lines: string[] = [];
lines.push(`// Physical geography answers for the open-answer place game: rivers, mountains,`);
lines.push(`// volcanoes, mountain ranges, islands, lakes, seas, deserts and waterfalls.`);
lines.push(`//`);
lines.push(`// Conventions:`);
lines.push(`//  - countries: every sovereign state the place is in, flows through or borders (seas:`);
lines.push(`//    coastal states; coasts of overseas territories are only accepted leniently).`);
lines.push(`//  - Rivers: the main stream. props.flowsInto is a water body (north-sea…) or, for a`);
lines.push(`//    tributary, the river it joins. Lengths (km) are common published figures.`);
lines.push(`//  - A few volcanic peaks (Fuji, Kilimanjaro, Elbrus, Teide, Rainier, Ojos del Salado,`);
lines.push(`//    Chimborazo, Damavand, Ararat, Orizaba, Etna, Vesuvius, St Helens, Popocatépetl,`);
lines.push(`//    Cotopaxi, Llullaillaco, Mount Cameroon, Paektu) are listed twice, as 'mountain:' and`);
lines.push(`//    'volcano:', so they count in both kinds of prompt. The Caspian is both a lake and a sea.`);
lines.push(`//  - Fits that depend on a definition (where a sea ends, whether a volcano is active,`);
lines.push(`//    disputed lengths and heights, continent boundaries) go in 'lenient'.`);
lines.push(`//  - Islands with disputed ownership (Kurils, Senkakus, Falklands, Chagos, Mayotte…)`);
lines.push(`//    are left out.`);
lines.push(`// Generated from hand-written tables, then checked: every prompt key exists, ids and keys`);
lines.push(`// are unique, no key is both valid and lenient, and every place is used by some prompt.`);
lines.push(``);
lines.push(`import type { Place, PlacePrompt } from './places-types.ts';`);
lines.push(``);
// One array per kind: a single 1,300-element literal is too much for tsc's type inference.
const KIND_CONST: Record<string, string> = { river: 'RIVERS', mountain: 'MOUNTAINS', volcano: 'VOLCANOES', range: 'RANGES', island: 'ISLANDS', lake: 'LAKES', sea: 'SEAS', desert: 'DESERTS', waterfall: 'WATERFALLS' };
for (const kind of Object.keys(KIND_CONST)) {
  lines.push(`const ${KIND_CONST[kind]}: Place[] = [`);
  for (const p of places.filter(x => x.kind === kind)) {
    const pr = Object.keys(p.props).length ? `, props: ${propsStr(p.props)}` : '';
    lines.push(`  { key: ${q(p.key)}, kind: ${q(p.kind)}, name: ${q(p.name)}, aliases: ${arr(p.aliases)}, countries: ${arr(p.countries)}, lat: ${p.lat}, lon: ${p.lon}, fam: ${p.fam}${pr} },`);
  }
  lines.push(`];`);
  lines.push(``);
}
lines.push(`export const PLACES: Place[] = [${Object.values(KIND_CONST).map(k => `...${k}`).join(', ')}];`);
lines.push(``);
lines.push(`export const PROMPTS: PlacePrompt[] = [`);
for (const p of outPrompts) {
  lines.push(`  {`);
  lines.push(`    id: ${q(p.id)},`);
  lines.push(`    theme: 'physical',`);
  lines.push(`    kind: ${q(p.kind)},`);
  lines.push(`    text: ${q(p.text)},`);
  lines.push(`    valid: ${arr(p.valid)},`);
  if (p.lenient) lines.push(`    lenient: ${arr(p.lenient)},`);
  lines.push(`    c: ${p.c},`);
  lines.push(`    note: ${q(p.note)},`);
  lines.push(`  },`);
}
lines.push(`];`);
lines.push(``);
writeFileSync(join(ROOT, 'src/quiz/data/places-physical.ts'), lines.join('\n'));

const counts: Record<string, number> = {};
for (const p of places) counts[p.kind] = (counts[p.kind] ?? 0) + 1;
console.log('places', places.length, counts);
console.log('prompts', outPrompts.length);
for (const p of outPrompts) console.log(`${String(p.valid.length).padStart(4)} ${String(p.lenient?.length ?? 0).padStart(3)}  ${p.id}`);
console.log(problems.length ? 'PROBLEMS:\n' + problems.join('\n') : 'no problems');
