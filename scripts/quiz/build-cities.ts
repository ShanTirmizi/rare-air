// Builds src/quiz/data/places-cities.json: cities and towns for the open-answer
// "Name a city in…" prompts.
//
//   npx tsx scripts/quiz/build-cities.ts            (downloads once into scratch/quiz-cache/)
//
// Sources
//   Natural Earth 1:10m populated places (public domain) — the cities themselves:
//     names, country, coordinates, population (pop_max, roughly the urban area),
//     worldcity / megacity flags and scalerank (how early a cartographer labels it).
//   GeoNames cities1000 + admin1 codes (CC BY 4.0, credited in the output's `sources`) —
//     a cross-check and helper:
//       · the state/province (admin1) of each city, because Natural Earth's adm1name
//         is unreliable (garbled Brazilian/Argentine names, Indian towns filed under
//         "Dadra and Nagar Haveli", Buenos Aires province towns under the city…);
//       · a second population reading (city proper), so a stale Natural Earth figure
//         (Astana 345,604) can't make a real answer wrong;
//       · homonyms: if a prompt asks for a city in Texas and a player types "Paris",
//         we only know Paris, France — but Paris, Texas exists, so Paris goes in that
//         prompt's `lenient` list rather than being marked wrong.
//       · Natural Earth is thin in Europe (54 UK places: no Wolverhampton, Derby,
//         Preston), so for 15 western European countries towns of 50,000+ that Natural
//         Earth lacks are added from GeoNames (see SUPPLEMENT).
//
// Towns under 25,000 people (except capitals) are left out to keep the file near 1.5 MB.
// `--verbose` prints every fix, the familiarity ranking and any prompt ids given, e.g.
//   npx tsx scripts/quiz/build-cities.ts --verbose cities-in-gb cities-pop-10m
//
// Every hand-made decision is in the tables below, with a reason where it isn't obvious.
import { existsSync, mkdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { norm } from '../../src/quiz/match.ts';
import type { Place, PlacePrompt } from '../../src/quiz/data/places-types.ts';

const CACHE = 'scratch/quiz-cache';
const OUT = 'src/quiz/data/places-cities.json';
const UA = { 'User-Agent': 'fun-games-quiz-build/0.1 (offline data build)' };
const VERBOSE = process.argv.includes('--verbose');

async function grab(file: string, url: string) {
  const path = `${CACHE}/${file}`;
  if (existsSync(path)) return path;
  mkdirSync(path.slice(0, path.lastIndexOf('/')), { recursive: true });
  const res = await fetch(url, { headers: UA });
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  writeFileSync(path, Buffer.from(await res.arrayBuffer()));
  console.log('fetched', file);
  return path;
}

const nePath = await grab(
  'ne10-populated-places.geojson',
  'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_populated_places_simple.geojson',
);
await grab('geonames/cities1000.zip', 'https://download.geonames.org/export/dump/cities1000.zip');
await grab('geonames/admin1CodesASCII.txt', 'https://download.geonames.org/export/dump/admin1CodesASCII.txt');
if (!existsSync(`${CACHE}/geonames/cities1000.txt`)) execSync('unzip -o -q cities1000.zip', { cwd: `${CACHE}/geonames` });

// ================================================================ hand-made tables

/** Natural Earth names that aren't the usual English name (or are misspelt). Old name becomes an alias. */
const RENAME: Record<string, string> = {
  'be|Antwerpen': 'Antwerp', 'be|Brugge': 'Bruges', 'be|Gent': 'Ghent',
  'dk|København': 'Copenhagen', 'dk|Århus': 'Aarhus', 'se|Göteborg': 'Gothenburg',
  'de|Nürnberg': 'Nuremberg', 'cy|Lemosos': 'Limassol', 'cz|Pizen': 'Plzeň', 'fr|Poitier': 'Poitiers',
  'gr|Kerkira': 'Corfu', 'gr|Iraklio': 'Heraklion', 'gr|Hios': 'Chios', 'gr|Ioanina': 'Ioannina',
  'iq|Irbil': 'Erbil', 'in|Jullundur': 'Jalandhar', 'in|Nasik': 'Nashik', 'in|Sholapur': 'Solapur',
  'in|Simla': 'Shimla', 'in|Vishakhapatnam': 'Visakhapatnam', 'in|Haora': 'Howrah',
  'kr|Songnam': 'Seongnam', 'kz|Nur-Sultan': 'Astana', 'kz|Oostanay': 'Kostanay',
  'lb|Ṭarābulus': 'Tripoli', 'ly|Banghazi': 'Benghazi', 'eg|Bur Said': 'Port Said', 'eg|Rashid': 'Rosetta',
  'dz|Tiarat': 'Tiaret', 'dz|Tlimcen': 'Tlemcen', 'tr|Icel': 'Mersin', 'ru|Rostov@39.7': 'Rostov-on-Don', // not Rostov the Great, near Yaroslavl
 
  'sa|Makkah': 'Mecca', 'ad|Andorra': 'Andorra la Vella', 'ca|Québec': 'Quebec City', 'ch|Luzern': 'Lucerne',
  'es|La Coruña': 'A Coruña', 'lb|Saida': 'Sidon', 'in|Allahabad': 'Prayagraj', 'in|Gurgaon': 'Gurugram', 'us|Ft.  Worth': 'Fort Worth', 'us|Ft. Dodge': 'Fort Dodge', 'us|Ft. Myers': 'Fort Myers',
  'us|St.  Paul': 'Saint Paul', 'us|Washington,  D.C.': 'Washington, D.C.', 'ru|St.  Petersburg': 'Saint Petersburg',
  'pg|Mt.  Hagen': 'Mount Hagen', 'ca|Doline': 'Deline', 'cn|Shenyeng': 'Shenyang', 'cn|Yingkow': 'Yingkou',
  'cn|Zhaotang': 'Zhaotong', 'cn|Mudangiang': 'Mudanjiang', 'cn|Jianmen': 'Tianmen', // Jianmen sits on Tianmen
  'cn|Luan': "Lu'an", 'cn|Huaiyin': "Huai'an", 'cn|Xian': "Xi'an", 'id|Bandjarmasin': 'Banjarmasin',
  'ne|Niamey@7.1': 'Maradi', // a second "Niamey" at Maradi's coordinates, ascii name Maradi
  'af|Kondoz': 'Kunduz', 'af|Bamian': 'Bamyan', 'af|Gardiz': 'Gardez', 'ls|Mafetang': 'Mafeteng',
  'tn|Qairouan': 'Kairouan', 'vn|Lao Chi': 'Lao Cai', 'vn|Play Ku': 'Pleiku', 'kp|Hyeson': 'Hyesan',
  'uz|Urgentch': 'Urgench', 'uz|Fargona': 'Fergana', 'uz|Qoqon': 'Kokand', 'uz|Jizzax': 'Jizzakh', 'uz|Termiz': 'Termez',
  'ua|Zaporizhzhya': 'Zaporizhzhia', 'ua|Khmelnytskyy': 'Khmelnytskyi', 'ua|Uzhgorod': 'Uzhhorod', 'ua|Odessa': 'Odesa',
  'ie|Ros Comain': 'Roscommon', 'ie|Muineachan': 'Monaghan', 'gb|Stoke': 'Stoke-on-Trent', 'gb|Londonderry/Derry': 'Derry',
  'ru|Yoshkar Ola': 'Yoshkar-Ola', 'ru|Khanty Mansiysk': 'Khanty-Mansiysk', 'ru|Yuzhno Sakhalinsk': 'Yuzhno-Sakhalinsk',
  'ru|Gorno Altaysk': 'Gorno-Altaysk', 'ru|Naryan Mar': 'Naryan-Mar', 'mx|Ciudad de M': 'Mexico City',
  'co|Bogota': 'Bogotá', 'il|Beer Sheva': 'Beersheba', 'sd|Al-Ubayyid': 'El Obeid', 'ma|Marrakesh': 'Marrakesh',
  'tr|Şanlıurfa': 'Şanlıurfa', 'kh|Kompong Chhnang': 'Kampong Chhnang', 'sy|Aleppo': 'Aleppo',
  'ro|Tirgu Mures': 'Târgu Mureș', 'mn|Dund-Us': 'Khovd', 'kz|Taldyqorghan': 'Taldykorgan', 'kz|Zhezqazghan': 'Zhezkazgan',
};

for (const k of Object.keys(RENAME)) if (/\s{2}/.test(k)) RENAME[k.replace(/\s+/g, ' ')] = RENAME[k];

/** namealt / namepar values that are wrong (a different place, a region, a metro tag or garbage). By country|norm. */
const BAD_ALT = new Set([
  'bg|kurdzhali', 'br|saltodelguaira', 'br|nortenordestecatarinense', 'br|matogrosso', 'br|baixadasantista', 'br|grandes',
  'br|teresina', 'br|sitiovistaalegre', 'br|saopaulo|siopaulo', 'br|siopaulo', 'bz|belize', 'ca|ottawagatineau',
  'cd|gisenyi', 'cn|ergunzuoqi', 'cn|dongguanguangdong', 'cn|dongguan', 'cn|guangdong', 'cn|lianyungang', 'cn|fuyu', 'cn|rumqi', 'dz|eldjazacr', 'dz|ghardina',
  'es|grandevitpria', 'gb|westyorkshire', 'gt|ciudaddeguatemalaguatemalacity', 'hn|santarosa', 'id|denpasar', 'id|padang',
  'in|durgbhilainagar', 'in|gauhati', 'in|dispur', 'jp|fukuokakitakyushu', 'jp|osakakobe', 'kr|chungju', 'kw|kuwait',
  'kz|cosmodrome', 'mn|saynshand', 'mx|ciudaddem', 'ng|asaba', 'ne|uranium', 'pa|ciudaddepanam', 'pa|panama',
  'ru|klintsy', 'ru|novgorod', 'ru|nizhniynovgorod', 'ua|kovel', 'uy|maldonado', 'vn|h', 'vn|thnhphohochyminh', 'vn|haiphnng',
  'za|pietermaritzburgulundi', 'za|mmabathomafikeng', 'ma|fs', 'us|bridgeportstamford', 'us|dallasfortworth',
  'us|denveraurora', 'us|losangeleslongbeachsantaana', 'us|minneapolisstpaul', 'us|newyorknewark', 'us|phoenixmesa',
  'us|riversidesanbernardino', 'us|sanfranciscooakland', 'us|tampastpetersburg', 'us|columbusohio', 'us|jacksonvilleflorida',
  'fr|marseilleaixenprovence', 'fr|nicecannes', 'nz|southernauckland', 'nz|westernauckland', 'eg|medinetelharas',
  'mx|leondelosaldamas', 'za|ekurhuleni', 'za|eastrand', 'lr|bentol', 'td|ndjamnna', 'cd|lumumbashi', 'ae|fujairad',
  'ru|kuybyskev', 'ru|yaskarola', 'ro|drobetaturmusererin', 'ua|khmelnytskyz', 'ua|zhytomyra', 'ua|zaporiyhzhya',
  'tr|sanhurfa', 'mn|hovd', 'no|systrond', 'cn|tianmen', // (Tianmen is now the name)
  // GeoNames main names that are a district or seat town, not the city
  'cn|heshan', 'cn|longshan', 'cn|yulinshi', 'cn|wenshancity', 'tr|adapazari',
]);

/** English exonyms, short forms and former names players will type. country|English name → aliases. */
const EXTRA_ALIASES: Record<string, string[]> = {
  'za|East London': ['KuGompo City', 'KuGompo'], 'za|Graaff Reinet': ['Robert Sobukwe Town'],
  // (the other boroughs answer "a city in New York" the way Manhattan does)
  'us|New York': ['New York City', 'NYC', 'NY', 'Manhattan', 'Brooklyn', 'Queens', 'The Bronx', 'Bronx', 'Staten Island'], 'us|Los Angeles': ['LA', 'L.A.'],
  'us|San Francisco': ['SF', 'San Fran'], 'us|Las Vegas': ['Vegas'], 'us|Philadelphia': ['Philly'],
  'us|New Orleans': ['NOLA'], 'us|Washington, D.C.': ['Washington', 'Washington DC', 'DC', 'D.C.'],
  'us|Saint Paul': ['St Paul'], 'us|Salt Lake City': ['SLC'], 'us|Fort Worth': ['Ft Worth'],
  'br|Rio de Janeiro': ['Rio'], 'br|São Paulo': ['Sao Paulo'], 'in|Mumbai': ['Bombay'], 'in|Chennai': ['Madras'],
  'in|Kolkata': ['Calcutta'], 'in|Bengaluru': ['Bangalore'], 'in|Delhi': ['Old Delhi'], 'in|Varanasi': ['Benares', 'Banaras'],
  'in|Pune': ['Poona'], 'in|Kanpur': ['Cawnpore'], 'in|Visakhapatnam': ['Vizag'], 'in|Howrah': ['Haora'],
  'cn|Beijing': ['Peking'], 'cn|Guangzhou': ['Canton'], 'cn|Nanjing': ['Nanking'], 'cn|Chongqing': ['Chungking'],
  'cn|Tianjin': ['Tientsin'], "cn|Xi'an": ['Xian', "Sian"], 'cn|Ürümqi': ['Urumqi'], 'cn|Hong Kong': ['HK'],
  'cn|Macau': ['Macao'], 'cn|Lhasa': [], 'cn|Kashgar': ['Kashi'],
  'vn|Ho Chi Minh City': ['Saigon', 'HCMC', 'Ho Chi Minh'], 'mm|Yangon': ['Rangoon'], 'ua|Kyiv': ['Kiev'],
  'ua|Odesa': ['Odessa'], 'ua|Lviv': ['Lvov', 'Lemberg'], 'ua|Kharkiv': ['Kharkov'], 'ua|Dnipro': ['Dnepropetrovsk'],
  'ru|Saint Petersburg': ['St Petersburg', 'Leningrad', 'Petersburg', 'Sankt-Peterburg'], 'ru|Volgograd': ['Stalingrad'],
  'ru|Nizhny Novgorod': ['Gorky', 'Nizhniy Novgorod'], 'ru|Samara': ['Kuybyshev'], 'ru|Kaliningrad': ['Königsberg', 'Konigsberg'],
  'ru|Rostov-on-Don': ['Rostov', 'Rostov-na-Donu'], 'ru|Velikiy Novgorod': ['Veliky Novgorod', 'Novgorod'],
  'ru|Moscow': ['Moskva'], 'tr|Istanbul': ['Constantinople', 'Byzantium'], 'tr|İzmir': ['Izmir', 'Smyrna'],
  'tr|Antakya': ['Antioch'], 'tr|Trabzon': ['Trebizond'], 'tr|Edirne': ['Adrianople'], 'tr|Ankara': ['Angora'],
  'bd|Dhaka': ['Dacca'], 'cd|Kinshasa': ['Léopoldville', 'Leopoldville'], 'cd|Kisangani': ['Stanleyville'],
  'cd|Lubumbashi': ['Élisabethville', 'Elisabethville'], 'mz|Maputo': ['Lourenço Marques', 'Lourenco Marques'],
  'id|Jakarta': ['Batavia', 'Djakarta'], 'kz|Almaty': ['Alma-Ata'], 'kz|Astana': ['Nur-Sultan', 'Akmola', 'Tselinograd'],
  'kg|Bishkek': ['Frunze'], 'tm|Ashgabat': ['Ashkhabad'], 'ge|Tbilisi': ['Tiflis'], 'mn|Ulaanbaatar': ['Ulan Bator'],
  'mx|Mexico City': ['Ciudad de México', 'CDMX'], 'de|Munich': ['München', 'Munchen'], 'de|Cologne': ['Köln', 'Koln'],
  'de|Nuremberg': ['Nürnberg'], 'de|Hanover': ['Hannover'], 'de|Frankfurt': ['Frankfurt am Main'],
  'at|Vienna': ['Wien'], 'cz|Prague': ['Praha'], 'pl|Warsaw': ['Warszawa'], 'pl|Kraków': ['Krakow', 'Cracow'],
  'pl|Gdańsk': ['Danzig'], 'pl|Wrocław': ['Breslau'], 'it|Rome': ['Roma'], 'it|Florence': ['Firenze'],
  'it|Venice': ['Venezia'], 'it|Naples': ['Napoli'], 'it|Milan': ['Milano'], 'it|Turin': ['Torino'], 'it|Genoa': ['Genova'],
  'pt|Lisbon': ['Lisboa'], 'pt|Porto': ['Oporto'], 'gr|Athens': ['Athina'], 'gr|Thessaloniki': ['Salonika', 'Salonica'],
  'be|Brussels': ['Bruxelles', 'Brussel'], 'be|Antwerp': ['Anvers'], 'be|Liège': ['Liege', 'Luik'],
  'nl|The Hague': ['Den Haag', "'s-Gravenhage"], 'ch|Geneva': ['Genève', 'Geneve', 'Genf'], 'ch|Zürich': ['Zurich'],
  'ch|Bern': ['Berne'], 'ch|Basel': ['Bâle', 'Basle'], 'ch|Lucerne': ['Luzern'], 'es|Seville': ['Sevilla'],
  'es|Zaragoza': ['Saragossa'], 'es|Vitoria': ['Vitoria-Gasteiz', 'Gasteiz'], 'es|San Sebastián': ['Donostia', 'San Sebastian'],
  'es|A Coruña': ['Corunna'], 'rs|Belgrade': ['Beograd'], 'ro|Bucharest': ['București'],
  'md|Chișinău': ['Kishinev'], 'sk|Bratislava': ['Pressburg'], 'dk|Copenhagen': ['København'],
  'se|Gothenburg': ['Göteborg', 'Goteborg'], 'fi|Helsinki': ['Helsingfors'], 'fi|Turku': ['Åbo'],
  'gb|Derry': ['Londonderry'], 'gb|Newcastle': ['Newcastle upon Tyne'],
  'gb|Kingston upon Hull': ['Hull'], 'gb|Stoke-on-Trent': ['Stoke'],
  'il|Jerusalem': [], 'il|Tel Aviv': ['Tel Aviv-Yafo', 'Tel Aviv-Jaffa'], 'il|Beersheba': ['Beer Sheva', "Be'er Sheva"],
  'sa|Mecca': ['Makkah'], 'sa|Medina': ['Madinah', 'Al-Madinah'], 'sa|Jeddah': ['Jiddah', 'Jedda'],
  'ir|Tehran': ['Teheran'], 'kr|Busan': ['Pusan'], 'kr|Seoul': [], 'th|Bangkok': ['Krung Thep'],
  'my|Kuala Lumpur': ['KL'], 'my|George Town': ['Penang'], 'my|Malacca': ['Melaka'],
  'za|Johannesburg': ['Joburg', "Jo'burg", 'Jozi'], 'za|Pretoria': ['Tshwane'], 'tz|Dar es Salaam': ['Dar'],
  'dz|Algiers': ['Alger'], 'eg|Cairo': ['Al-Qahirah'], 'ma|Marrakesh': ['Marrakech'], 'ma|Fez': ['Fes', 'Fès'],
  'ma|Tangier': ['Tanger', 'Tangiers'], 'ly|Tripoli': ['Tarabulus'], 'ca|Quebec City': ['Quebec', 'Québec', 'Québec City'],
  'ca|Montréal': ['Montreal'], 'cu|Havana': ['La Habana'], 'pe|Cusco': ['Cuzco'], 'pk|Peshawar': [],
  'np|Kathmandu': ['Katmandu'], 'lk|Colombo': [], 'af|Mazar-i-Sharif': ['Mazar-e Sharif', 'Mazar'],
  'ae|Dubai': ['Dubayy'], 'ps|Gaza City': ['Gaza'], 'ar|Tucumán': ['San Miguel de Tucumán'],
  'bo|Santa Cruz': ['Santa Cruz de la Sierra'], 'co|Bogotá': ['Bogota'],  'au|Sydney': [], 'nz|Whanganui': ['Wanganui'],   'sy|Damascus': ['Dimashq', 'Sham'], 'sy|Aleppo': ['Halab'], 'sy|Homs': ['Hims'], 'lb|Sidon': ['Saida', 'Sayda'],
  'iq|Erbil': ['Irbil', 'Arbil'], 'iq|Basra': ['Basrah'], 'in|Thiruvananthapuram': ['Trivandrum'],
  'in|Kochi': ['Cochin'], 'in|Kozhikode': ['Calicut'], 'in|Mysuru': ['Mysore'], 'in|Mangaluru': ['Mangalore'],
  'in|Puducherry': ['Pondicherry', 'Pondy'], 'in|Vadodara': ['Baroda'], 'in|Prayagraj': ['Allahabad'], 'in|Gurugram': ['Gurgaon'], 'lk|Kandy': [], 'ru|Yekaterinburg': ['Ekaterinburg', 'Sverdlovsk'],
  'ru|Tolyatti': ['Togliatti'], 'ru|Vladikavkaz': [], 'by|Minsk': [], 'by|Homyel': ['Gomel'],
  'by|Mahilyow': ['Mogilev'], 'by|Hrodna': ['Grodno'], 'by|Vitsyebsk': ['Vitebsk'], 'by|Brest': [],
  'lt|Vilnius': ['Wilno', 'Vilna'], 'ee|Tallinn': ['Reval'], 'lv|Riga': [],
  'ug|Kampala': [], 'et|Addis Ababa': ['Addis'], 'ng|Port Harcourt': [], 'gh|Kumasi': [],
  // English exonyms and old English spellings a UK player may well type
  'de|Braunschweig': ['Brunswick'], 'fr|Marseille': ['Marseilles'], 'fr|Lyon': ['Lyons'], 'fr|Reims': ['Rheims'],
  'fr|Dunkirk': ['Dunkerque'], 'be|Leuven': ['Louvain'], 'pl|Szczecin': ['Stettin'],
  'pl|Poznań': ['Posen'], 'cz|Plzeň': ['Pilsen'], 'it|Livorno': ['Leghorn'], 'it|Bolzano': ['Bozen'],
  'it|Padua': ['Padova'], 'it|Siracusa': ['Syracuse'], 'mc|Monaco': ['Monte Carlo'], 'gb|Brighton': ['Brighton and Hove'],
  'id|Yogyakarta': ['Jogjakarta', 'Jogja'], 'in|Tiruchirappalli': ['Trichy'], 'ru|Archangel': ['Arkhangelsk'],
  'ps|Al Khalil': ['Hebron'], 'jo|Al Aqabah': ['Aqaba'], 'jo|Az Zarqa': ['Zarqa'], 'gr|Rodos': ['Rhodes'],
  'cy|Larnaka': ['Larnaca'], 'za|Port Elizabeth': ['Gqeberha'], 'es|Jerez de la Frontera': ['Jerez'], 'it|Mantua': ['Mantova'],
};

/** Places to leave out: suburbs Natural Earth lists as cities, abandoned towns. country|name. */
const DROP = new Set([
  'nz|Manukau', 'nz|North Shore', 'nz|Waitakere', // merged into Auckland in 2010
  'ua|Chernobyl', 'ua|Prypyat', // abandoned
  'in|Amaravati', // planned capital; Natural Earth gives it Vijayawada's metro population
]);

/**
 * Approximate 2025 urban-area populations for big cities whose Natural Earth figure is
 * stale, a fragment or a mistake. Rounded; prompts use ±25% bands so these needn't be exact.
 * (UN World Urbanization Prospects 2018, 2025 projection; US = 2023 metro areas.)
 */
const POP: Record<string, number> = {
  'jp|Tokyo': 37e6, 'in|Delhi': 34e6, 'cn|Shanghai': 29e6, 'bd|Dhaka': 23e6, 'br|São Paulo': 22.8e6,
  'eg|Cairo': 22.6e6, 'mx|Mexico City': 22.5e6, 'cn|Beijing': 22e6, 'in|Mumbai': 21.7e6, 'jp|Ōsaka': 19e6,
  'cn|Chongqing': 17.3e6, 'pk|Karachi': 17.6e6, 'cd|Kinshasa': 17e6, 'ng|Lagos': 16.5e6, 'tr|Istanbul': 15.8e6,
  'ar|Buenos Aires': 15.6e6, 'in|Kolkata': 15.6e6, 'ph|Manila': 14.9e6, 'cn|Guangzhou': 14.6e6, 'cn|Tianjin': 14.4e6,
  'pk|Lahore': 14.4e6, 'in|Bengaluru': 14e6, 'br|Rio de Janeiro': 13.8e6, 'cn|Shenzhen': 13.5e6, 'ru|Moscow': 12.7e6,
  'in|Chennai': 12.3e6, 'co|Bogotá': 11.8e6, 'id|Jakarta': 11.4e6, 'pe|Lima': 11.4e6, 'fr|Paris': 11.3e6,
  'th|Bangkok': 11.2e6, 'in|Hyderabad': 11.1e6, 'kr|Seoul': 10e6, 'jp|Nagoya': 9.6e6, 'gb|London': 9.8e6,
  'cn|Chengdu': 9.9e6, 'ir|Tehran': 9.6e6, 'vn|Ho Chi Minh City': 9.3e6, 'ao|Luanda': 9.6e6, 'cn|Nanjing': 9.7e6,
  'cn|Wuhan': 8.9e6, "cn|Xi'an": 8.9e6, 'in|Ahmedabad': 8.9e6, 'my|Kuala Lumpur': 8.9e6, 'cn|Hangzhou': 8.2e6,
  'cn|Hong Kong': 7.7e6, 'cn|Dongguan': 7.9e6, 'cn|Foshan': 8.1e6, 'sa|Riyadh': 7.9e6, 'iq|Baghdad': 7.7e6,
  'cl|Santiago': 6.9e6, 'in|Surat': 8.3e6, 'es|Madrid': 6.8e6, 'cn|Suzhou@31.3': 8.1e6, 'in|Pune': 7.2e6,
  'cn|Harbin': 6.7e6, 'ca|Toronto': 6.4e6, 'tz|Dar es Salaam': 7.8e6, 'br|Belo Horizonte': 6.2e6, 'sg|Singapore': 6e6,
  'sd|Khartoum': 6.2e6, 'es|Barcelona': 5.7e6, 'za|Johannesburg': 6.2e6, 'ru|Saint Petersburg': 5.5e6,
  'cn|Qingdao': 6.2e6, 'cn|Dalian': 6e6, 'mm|Yangon': 5.6e6, 'eg|Alexandria': 5.6e6, 'cn|Jinan': 5.5e6,
  'mx|Guadalajara': 5.3e6, 'ci|Abidjan': 5.6e6, 'bd|Chattogram': 5.1e6, 'tr|Ankara': 5.3e6, 'au|Melbourne': 5.2e6,
  'au|Sydney': 5.3e6, 'ke|Nairobi': 5.3e6, 'vn|Hanoi': 5.1e6, 'cn|Shenyang': 7.4e6, 'cn|Zhengzhou': 7e6,
  'cn|Changsha': 5.6e6, 'cn|Kunming': 5.1e6, 'cn|Hefei': 5.1e6, 'cn|Fuzhou@26.1': 4.5e6, 'cn|Xiamen': 5.1e6,
  'cn|Ningbo': 4.6e6, 'cn|Shantou': 4.4e6, 'cn|Wuxi': 4.3e6, 'cn|Changchun': 4.6e6, 'cn|Taiyuan': 4.4e6,
  'cn|Nanning': 4.3e6, 'cn|Ürümqi': 4.6e6, 'cn|Shijiazhuang': 4.8e6, 'cn|Zibo': 3.8e6, 'cn|Hechi': 0.4e6,
  'cn|Zhangzhou': 1.2e6, 'cn|Xiangtan': 1.2e6, 'cn|Jinxi': 1.0e6, 'cn|Lingyuan': 0.6e6, 'cn|Tianmen': 1.1e6,
  'ng|Kano': 4.4e6, 'ng|Ibadan': 3.8e6, 'ng|Abuja': 4e6, 'ng|Onitsha': 1.7e6, 'ng|Port Harcourt': 3.5e6,
  'gh|Accra': 4.5e6, 'gh|Kumasi': 3.6e6, 'sn|Dakar': 3.3e6, 'cm|Douala': 4.1e6, 'cm|Yaoundé': 4.5e6,
  'et|Addis Ababa': 5.5e6, 'ug|Kampala': 3.9e6, 'ma|Casablanca': 3.9e6, 'dz|Algiers': 3e6, 'za|Cape Town': 4.9e6,
  'za|Durban': 3.3e6, 'za|Pretoria': 2.9e6, 'za|Benoni': 3.9e6, 'zw|Harare': 1.7e6, 'zm|Lusaka': 3.2e6,
  'mg|Antananarivo': 4e6, 'ml|Bamako': 3.2e6, 'bf|Ouagadougou': 3.2e6, 'gn|Conakry': 2.2e6, 'so|Mogadishu': 2.8e6,
  'cd|Lubumbashi': 2.8e6, 'cd|Mbuji-Mayi': 2.9e6, 'ly|Tripoli': 1.2e6, 'tn|Tunis': 2.5e6, 'mz|Maputo': 1.2e6,
  'ao|Huambo': 1.2e6, 'cg|Brazzaville': 2.6e6, 'ne|Niamey': 1.5e6, 'td|N\'Djamena': 1.6e6, 'rw|Kigali': 1.3e6,
  'sd|Omdurman': 3e6, 'bj|Cotonou': 0.7e6, 'tg|Lomé': 2e6, 'mw|Lilongwe': 1.3e6,
  'kz|Astana': 1.4e6, 'kz|Almaty': 2.2e6, 'uz|Tashkent': 2.9e6, 'az|Baku': 2.4e6, 'ge|Tbilisi': 1.2e6,
  'am|Yerevan': 1.1e6, 'af|Kabul': 4.6e6, 'pk|Faisalabad': 3.7e6, 'pk|Rawalpindi': 2.4e6, 'pk|Islamabad': 1.3e6,
  'pk|Saidu': 0.33e6, 'in|Jaipur': 4.3e6, 'in|Lucknow': 4e6, 'in|Kanpur': 3.3e6, 'in|Nagpur': 3.1e6,
  'in|Indore': 3.3e6, 'in|Patna': 2.6e6, 'in|Howrah': 1.1e6, 'id|Surabaya': 3e6, 'id|Bandung': 2.7e6,
  'id|Medan': 2.5e6, 'id|Bekasi': 2.6e6, 'ph|Quezon City': 3e6, 'ph|Davao': 1.9e6, 'vn|Haiphong': 2.1e6,
  'kh|Phnom Penh': 2.3e6, 'jp|Fukuoka': 5.5e6, 'jp|Sapporo': 2.7e6, 'jp|Yokohama': 3.8e6, 'kr|Busan': 3.4e6,
  'kr|Incheon': 3e6, 'kr|Daegu': 2.4e6, 'tw|Taipei': 7e6, 'tw|Kaohsiung': 2.7e6, 'tw|Taichung': 2.8e6,
  'sa|Jeddah': 4.8e6, 'sa|Mecca': 2.1e6, 'sa|Dammam': 1.3e6, 'ae|Dubai': 3.0e6, 'ae|Abu Dhabi': 1.6e6,
  'il|Tel Aviv': 4.3e6, 'jo|Amman': 2.3e6, 'sy|Damascus': 2.6e6, 'sy|Aleppo': 2.2e6, 'iq|Mosul': 1.8e6,
  'ir|Mashhad': 3.4e6, 'ir|Isfahan': 2.3e6, 'ir|Tabriz': 1.7e6, 'ir|Shiraz': 1.7e6, 'ir|Karaj': 1.9e6,
  'kw|Kuwait City': 3.4e6, 'qa|Doha': 2.4e6, 'ye|Sanaa': 3.3e6, 'lb|Beirut': 2.4e6, 'tr|İzmir': 3.1e6, 'tr|Bursa': 2.1e6,
  'us|New York': 19.5e6, 'us|Los Angeles': 12.8e6, 'us|Chicago': 9.3e6, 'us|Dallas': 8.1e6, 'us|Houston': 7.5e6,
  'us|Atlanta': 6.3e6, 'us|Washington, D.C.': 6.3e6, 'us|Philadelphia': 6.2e6, 'us|Miami': 6.2e6, 'us|Phoenix': 5e6,
  'us|Boston': 4.9e6, 'us|San Francisco': 4.6e6, 'us|Detroit': 4.3e6, 'us|Seattle': 4e6, 'us|Minneapolis': 3.7e6,
  'us|San Diego': 3.3e6, 'us|Tampa': 3.3e6, 'us|Denver': 3e6, 'us|Baltimore': 2.8e6, 'us|St. Louis': 2.8e6,
  'us|Charlotte': 2.8e6, 'us|Orlando': 2.8e6, 'us|San Antonio': 2.7e6, 'us|Portland': 2.5e6, 'us|Sacramento': 2.4e6,
  'us|Pittsburgh': 2.4e6, 'us|Austin': 2.5e6, 'us|Las Vegas': 2.3e6, 'us|Cincinnati': 2.3e6, 'us|Kansas City': 2.2e6,
  'us|Columbus': 2.2e6, 'us|Indianapolis': 2.1e6, 'us|Cleveland': 2.2e6, 'us|San Jose': 2e6, 'us|Nashville': 2.1e6,
  'us|Irvine': 0.32e6, 'us|Long Beach': 0.45e6, 'us|Fort Lauderdale': 0.18e6, 'us|Fort Worth': 1e6, 'us|Oakland': 0.43e6,
  'us|Jacksonville': 1.7e6, 'us|Milwaukee': 1.6e6, 'us|Salt Lake City': 1.3e6, 'us|Raleigh': 1.5e6,
  'ca|Montréal': 4.3e6, 'ca|Vancouver': 2.7e6, 'ca|Calgary': 1.6e6, 'ca|Edmonton': 1.5e6, 'ca|Ottawa': 1.5e6,
  'ca|Winnipeg': 0.85e6, 'ca|Quebec City': 0.84e6, 'mx|Monterrey': 5.3e6, 'mx|Puebla': 3.3e6, 'mx|Toluca': 2.4e6,
  'mx|Tijuana': 2.2e6, 'mx|León': 1.9e6, 'mx|Ciudad Juárez': 1.6e6, 'gt|Guatemala City': 3.1e6, 'cu|Havana': 2.1e6,
  'do|Santo Domingo': 3.6e6, 'ht|Port-au-Prince': 3e6, 'pa|Panama City': 2e6, 'cr|San José': 1.4e6,
  'hn|Tegucigalpa': 1.5e6, 'sv|San Salvador': 1.1e6, 'ni|Managua': 1.1e6, 'jm|Kingston': 0.6e6,
  'br|Brasília': 4.9e6, 'br|Fortaleza': 4.2e6, 'br|Salvador': 4e6, 'br|Recife': 4.3e6, 'br|Porto Alegre': 4.2e6,
  'br|Curitiba': 3.8e6, 'br|Campinas': 3.4e6, 'br|Belém': 2.4e6, 'br|Goiânia': 2.7e6, 'br|Manaus': 2.3e6,
  've|Caracas': 3e6, 've|Maracaibo': 2.4e6, 've|Valencia': 1.9e6, 'co|Medellín': 4.1e6, 'co|Cali': 2.9e6,
  'co|Barranquilla': 2.3e6, 'ec|Guayaquil': 3.1e6, 'ec|Quito': 2e6, 'bo|Santa Cruz': 1.9e6, 'bo|La Paz': 1.9e6,
  'py|Asunción': 3.5e6, 'uy|Montevideo': 1.8e6, 'ar|Córdoba': 1.6e6, 'ar|Rosario': 1.6e6, 'ar|Mendoza': 1.2e6,
  'cl|Valparaíso': 1e6, 'pe|Arequipa': 1.1e6,
  'de|Berlin': 3.6e6, 'de|Hamburg': 1.9e6, 'de|Munich': 1.6e6, 'de|Cologne': 1.1e6, 'de|Frankfurt': 0.8e6,
  'de|Stuttgart': 0.63e6, 'de|Mannheim': 0.32e6, 'de|Duisburg': 0.5e6, 'de|Dortmund': 0.59e6, 'de|Essen': 0.58e6, 'de|Düsseldorf': 0.63e6,
  'it|Rome': 4.3e6, 'it|Milan': 3.2e6, 'it|Naples': 2.2e6, 'it|Turin': 1.8e6, 'gb|Birmingham': 2.7e6,
  'gb|Manchester': 2.8e6, 'gb|Leeds': 1.9e6, 'gb|Glasgow': 1.7e6, 'gb|Liverpool': 0.9e6, 'gb|Newcastle': 0.8e6,
  'gb|Sheffield': 0.7e6, 'gb|Cardiff': 0.48e6, 'gb|Southend-on-Sea': 0.3e6, 'gb|Edinburgh': 0.55e6,
  'es|Valencia': 0.85e6, 'es|Seville': 0.7e6, 'fr|Lyon': 1.75e6, 'fr|Marseille': 1.6e6, 'fr|Lille': 1.05e6,
  'fr|Toulouse': 1.0e6, 'fr|Nice': 0.95e6, 'fr|Bordeaux': 0.95e6, 'nl|Amsterdam': 1.6e6, 'nl|Rotterdam': 1e6, 'nl|The Hague': 0.8e6,
  'be|Brussels': 2.1e6, 'be|Antwerp': 1.05e6, 'at|Vienna': 2e6, 'ch|Zürich': 1.4e6, 'se|Stockholm': 1.7e6,
  'dk|Copenhagen': 1.4e6, 'no|Oslo': 1.1e6, 'fi|Helsinki': 1.3e6, 'ie|Dublin': 1.3e6, 'pt|Lisbon': 3e6,
  'pt|Porto': 1.3e6, 'gr|Athens': 3.2e6, 'pl|Warsaw': 3.1e6, 'pl|Katowice': 2.2e6, 'pl|Kraków': 0.8e6,
  'cz|Prague': 1.3e6, 'hu|Budapest': 1.8e6, 'ro|Bucharest': 1.8e6, 'bg|Sofia': 1.3e6, 'rs|Belgrade': 1.4e6,
  'ua|Kyiv': 3e6, 'ua|Kharkiv': 1.4e6, 'ua|Odesa': 1e6, 'ua|Dnipro': 0.95e6, 'by|Minsk': 2e6,
  'ru|Novosibirsk': 1.6e6, 'ru|Yekaterinburg': 1.5e6, 'ru|Kazan': 1.3e6, 'ru|Nizhny Novgorod': 1.2e6,
  'ru|Chelyabinsk': 1.2e6, 'ru|Samara': 1.2e6, 'ru|Omsk': 1.1e6, 'ru|Rostov-on-Don': 1.1e6, 'ru|Ufa': 1.1e6,
  'ru|Krasnoyarsk': 1.2e6, 'ru|Voronezh': 1.05e6, 'ru|Perm': 1.05e6, 'ru|Volgograd': 1e6, 'ru|Krasnodar': 1.1e6,
  'au|Brisbane': 2.7e6, 'au|Perth': 2.3e6, 'au|Adelaide': 1.45e6, 'au|Gold Coast': 0.72e6, 'au|Newcastle': 0.5e6,
  'au|Canberra': 0.47e6, 'au|Sunshine Coast': 0.36e6, 'au|Wollongong': 0.31e6, 'au|Hobart': 0.25e6,
  'au|Geelong': 0.29e6, 'au|Townsville': 0.18e6, 'au|Cairns': 0.16e6, 'au|Darwin': 0.15e6,
  'nz|Auckland': 1.7e6,
  // Natural Earth figures that belong to somewhere else (checked against GeoNames):
  'sa|Al Hillah': 30000, 'ru|Nakhodka@67.8': 1000, 'ru|Noginsk@64.5': 1000, 'mx|Mazatlán@29': 1300,
  'br|Natal@-7': 1000, 'br|Vila Velha@3.2': 1000, 'dz|Arak': 1000, 'au|Cranbourne': 30000, 'er|Mendefera': 25000,
  'bo|Santa Ana': 15000, 'us|West Palm Beach': 0.12e6, 'us|Sarasota': 0.9e6,
  // urban areas Natural Earth puts just under a prompt's ±25% band
  'ca|Hamilton': 0.79e6, 'mx|Acapulco': 0.85e6, 'mx|Morelia': 0.99e6,
  // towns added by hand (FORCE_ADD) whose GeoNames figure is missing or wrong
  'au|Ipswich': 0.23e6, 'gb|Port Talbot': 35000, 'in|Ooty': 90000,
};

/**
 * A wider reading of a city's size — metro area, city region or twin-city metro — where it
 * passes a population prompt's line but the urban-area figure above doesn't (Stuttgart:
 * 0.6 million in the city, 2.8 million in its region). A city whose wider figure reaches
 * the line goes in that prompt's `lenient` list. (Eurostat functional urban areas, US
 * metro areas, rounded; only cities players might plausibly offer.)
 */
const METRO: Record<string, number> = {
  'de|Stuttgart': 2.8e6, 'de|Frankfurt': 2.7e6, 'de|Cologne': 2e6, 'de|Düsseldorf': 1.5e6, 'de|Nuremberg': 1.3e6,
  'de|Hanover': 1.3e6, 'de|Bremen': 1.3e6, 'de|Dresden': 1.3e6, 'de|Dortmund': 1.2e6, 'de|Essen': 1.1e6, 'de|Leipzig': 1.1e6,
  'es|Seville': 1.5e6, 'es|Málaga': 1e6, 'it|Bologna': 1e6, 'it|Catania': 1.1e6, 'it|Bari': 1.25e6,
  'pl|Wrocław': 1.25e6, 'pl|Poznań': 1e6, 'pl|Gdańsk': 1.1e6, 'se|Gothenburg': 1.1e6, 'fr|Nantes': 1e6,
  'gb|Sheffield': 1.4e6, 'gb|Bristol': 1e6, 'gb|Liverpool': 1.6e6,
  'us|Saint Paul': 3.7e6, 'us|Fort Worth': 8.1e6, 'us|Arlington': 8.1e6, 'us|St. Petersburg': 3.3e6, 'us|Salt Lake City': 2.7e6,
  'ca|Gatineau': 1.5e6,
};

/**
 * How readily a UK adult thinks of a city, where population and map rank miss it (tourism,
 * history, sport, news). A floor: the formula's value is used if higher.
 */
const FAMOUS: Record<string, number> = {
  'gb|London': 1, 'fr|Paris': 1, 'us|New York': 1, 'jp|Tokyo': 0.99, 'it|Rome': 0.98, 'us|Los Angeles': 0.96,
  'de|Berlin': 0.96, 'es|Madrid': 0.95, 'es|Barcelona': 0.95, 'ru|Moscow': 0.94, 'au|Sydney': 0.95,
  'cn|Beijing': 0.93, 'nl|Amsterdam': 0.95, 'it|Venice': 0.94, 'cn|Hong Kong': 0.92, 'us|Chicago': 0.92,
  'ae|Dubai': 0.92, 'us|Washington, D.C.': 0.92, 'gb|Manchester': 0.96, 'gb|Liverpool': 0.95, 'gb|Birmingham': 0.95,
  'gb|Edinburgh': 0.95, 'gb|Glasgow': 0.93, 'ie|Dublin': 0.93, 'gb|Leeds': 0.91, 'gb|Bristol': 0.91,
  'gb|Cardiff': 0.91, 'gb|Belfast': 0.9, 'gb|Oxford': 0.92, 'gb|Cambridge': 0.92, 'gb|Newcastle': 0.9,
  'gb|Sheffield': 0.89, 'gb|Brighton': 0.88, 'gb|Nottingham': 0.88, 'gb|York': 0.87, 'gb|Leicester': 0.86,
  'gb|Southampton': 0.86, 'gb|Portsmouth': 0.85, 'gb|Plymouth': 0.84, 'gb|Aberdeen': 0.84, 'gb|Bath': 0.84,
  'gb|Coventry': 0.83, 'gb|Norwich': 0.82, 'gb|Swansea': 0.82, 'gb|Dundee': 0.8, 'gb|Exeter': 0.8,
  'gb|Kingston upon Hull': 0.8, 'gb|Inverness': 0.78, 'gb|Reading': 0.8, 'gb|Blackpool': 0.82, 'gb|Bradford': 0.82,
  'gb|Sunderland': 0.8, 'gb|Stoke-on-Trent': 0.78, 'gb|Luton': 0.8, 'gb|Bournemouth': 0.8, 'gb|Derry': 0.76,
  'gb|Middlesbrough': 0.78, 'gb|Ipswich': 0.76, 'gb|Peterborough': 0.74, 'gb|Chester': 0.76, 'gb|Carlisle': 0.72,
  'gb|Dover': 0.78, 'gb|Perth': 0.66, 'gb|Southend-on-Sea': 0.74, 'gb|Scarborough': 0.7, 'gb|Penzance': 0.62,
  'ie|Cork': 0.82, 'ie|Galway': 0.78, 'ie|Limerick': 0.76, 'ie|Waterford': 0.68, 'ie|Killarney': 0.6,
  'tr|Istanbul': 0.92, 'eg|Cairo': 0.88, 'br|Rio de Janeiro': 0.91, 'in|Mumbai': 0.85, 'in|Delhi': 0.84,
  'in|New Delhi': 0.85, 'th|Bangkok': 0.88, 'sg|Singapore': 0.9, 'ca|Toronto': 0.88, 'at|Vienna': 0.9,
  'gr|Athens': 0.9, 'pt|Lisbon': 0.89, 'cz|Prague': 0.89, 'it|Florence': 0.9, 'it|Milan': 0.91,
  'de|Munich': 0.89, 'be|Brussels': 0.88, 'dk|Copenhagen': 0.85, 'se|Stockholm': 0.86, 'no|Oslo': 0.83,
  'fi|Helsinki': 0.79, 'hu|Budapest': 0.84, 'pl|Warsaw': 0.8, 'us|Miami': 0.88, 'us|Boston': 0.88,
  'us|San Francisco': 0.9, 'us|Las Vegas': 0.9, 'us|Seattle': 0.82, 'ca|Vancouver': 0.82, 'au|Melbourne': 0.91,
  'za|Cape Town': 0.84, 'il|Jerusalem': 0.86, 'sa|Mecca': 0.82, 'cn|Shanghai': 0.87, 'kr|Seoul': 0.82,
  'jp|Kyoto': 0.8, 'mx|Mexico City': 0.84, 'ar|Buenos Aires': 0.82, 'cu|Havana': 0.8, 'it|Naples': 0.86,
  'it|Turin': 0.84, 'it|Pisa': 0.82, 'it|Verona': 0.8, 'it|Genoa': 0.78, 'it|Bologna': 0.78, 'it|Palermo': 0.76,
  'es|Seville': 0.84, 'es|Valencia': 0.84, 'es|Málaga': 0.84, 'es|Granada': 0.78, 'es|Bilbao': 0.76,
  'es|Palma': 0.8, 'fr|Marseille': 0.86, 'fr|Lyon': 0.84, 'fr|Nice': 0.85, 'fr|Bordeaux': 0.82, 'fr|Cannes': 0.82,
  'fr|Calais': 0.8, 'fr|Toulouse': 0.78, 'fr|Lille': 0.76, 'fr|Strasbourg': 0.76, 'fr|Nantes': 0.72,
  'de|Hamburg': 0.86, 'de|Frankfurt': 0.86, 'de|Cologne': 0.84, 'de|Dortmund': 0.78, 'de|Stuttgart': 0.78,
  'de|Düsseldorf': 0.78, 'de|Dresden': 0.76, 'de|Leipzig': 0.74, 'de|Bremen': 0.74, 'de|Nuremberg': 0.76,
  'nl|Rotterdam': 0.8, 'nl|The Hague': 0.78, 'be|Bruges': 0.8, 'be|Antwerp': 0.78, 'ch|Geneva': 0.84,
  'ch|Zürich': 0.84, 'mc|Monaco': 0.85, 'va|Vatican City': 0.88, 'pt|Porto': 0.82, 'gr|Thessaloniki': 0.7,
  'ru|Saint Petersburg': 0.86, 'ua|Kyiv': 0.86, 'pl|Kraków': 0.8, 'is|Reykjavík': 0.82,
  'us|Philadelphia': 0.82, 'us|Houston': 0.84, 'us|Dallas': 0.84, 'us|Atlanta': 0.82,
  'us|Detroit': 0.82, 'us|New Orleans': 0.84, 'us|Orlando': 0.84, 'us|San Diego': 0.8, 'us|Denver': 0.78,
  'us|Nashville': 0.8, 'us|Memphis': 0.78, 'us|Honolulu': 0.8, 'us|Phoenix': 0.78, 'us|Austin': 0.76,
  'us|Baltimore': 0.74, 'us|Pittsburgh': 0.74, 'us|Cleveland': 0.74, 'us|Minneapolis': 0.72, 'us|St. Louis': 0.72,
  'us|Anchorage': 0.66, 'us|Salt Lake City': 0.7, 'us|Portland': 0.72, 'ca|Montréal': 0.84, 'ca|Ottawa': 0.74,
  'ca|Quebec City': 0.72, 'ca|Calgary': 0.7, 'au|Brisbane': 0.82, 'au|Perth': 0.84, 'au|Adelaide': 0.8,
  'au|Canberra': 0.8, 'au|Darwin': 0.72, 'au|Gold Coast': 0.74, 'au|Hobart': 0.66, 'au|Alice Springs': 0.68,
  'nz|Auckland': 0.84, 'nz|Wellington': 0.82, 'nz|Christchurch': 0.76, 'nz|Queenstown': 0.66,
  'jp|Ōsaka': 0.82, 'jp|Hiroshima': 0.82, 'jp|Nagasaki': 0.74, 'jp|Yokohama': 0.7, 'cn|Hong Kong@': 0.92,
  'cn|Macau': 0.72, 'cn|Wuhan': 0.74, 'cn|Shenzhen': 0.7, 'cn|Guangzhou': 0.7, 'cn|Lhasa': 0.68, "cn|Xi'an": 0.62,
  'in|Kolkata': 0.78, 'in|Chennai': 0.7, 'in|Bengaluru': 0.74, 'in|Agra': 0.74, 'in|Varanasi': 0.6,
  'in|Hyderabad': 0.66, 'in|Jaipur': 0.64, 'pk|Karachi': 0.76, 'pk|Lahore': 0.72, 'pk|Islamabad': 0.76,
  'bd|Dhaka': 0.7, 'np|Kathmandu': 0.76, 'lk|Colombo': 0.7, 'mv|Malé': 0.6, 'vn|Hanoi': 0.76,
  'vn|Ho Chi Minh City': 0.72, 'kh|Phnom Penh': 0.68, 'kp|Pyongyang': 0.78, 'ph|Manila': 0.76, 'id|Jakarta': 0.72,
  'id|Denpasar': 0.5, 'my|Kuala Lumpur': 0.78, 'tw|Taipei': 0.72, 'mn|Ulaanbaatar': 0.6,
  'af|Kabul': 0.8, 'iq|Baghdad': 0.84, 'iq|Basra': 0.72, 'ir|Tehran': 0.82, 'sy|Damascus': 0.8, 'sy|Aleppo': 0.76,
  'lb|Beirut': 0.8, 'jo|Amman': 0.7, 'il|Tel Aviv': 0.8, 'ps|Gaza City': 0.8, 
  'sa|Riyadh': 0.76, 'sa|Medina': 0.72, 'sa|Jeddah': 0.7, 'qa|Doha': 0.8, 'ae|Abu Dhabi': 0.82, 'om|Muscat': 0.64,
  'kw|Kuwait City': 0.68, 'bh|Manama': 0.6, 'ye|Sanaa': 0.6, 'tr|Ankara': 0.76, 'tr|Antalya': 0.74,
  'tr|İzmir': 0.68, 'cy|Nicosia': 0.68, 'cy|Limassol': 0.66, 'cy|Paphos': 0.68,
  'eg|Alexandria': 0.78, 'eg|Luxor': 0.74, 'eg|Giza': 0.74, 'eg|Aswan': 0.66,
  'ma|Marrakesh': 0.8, 'ma|Casablanca': 0.82, 'ma|Fez': 0.68, 'ma|Tangier': 0.68, 'ma|Rabat': 0.66,
  'tn|Tunis': 0.68, 'dz|Algiers': 0.66, 'ly|Tripoli': 0.7, 'ly|Benghazi': 0.66, 'ng|Lagos': 0.8,
  'ng|Abuja': 0.6, 'ke|Nairobi': 0.8, 'ke|Mombasa': 0.66, 'et|Addis Ababa': 0.68, 'za|Johannesburg': 0.84,
  'za|Durban': 0.76, 'za|Pretoria': 0.72, 'zw|Harare': 0.68, 'tz|Dar es Salaam': 0.64,
  'tz|Zanzibar': 0.72, 'gh|Accra': 0.66, 'sn|Dakar': 0.66, 'cd|Kinshasa': 0.64, 'ug|Kampala': 0.66,
  'ml|Timbuktu': 0.74, 'so|Mogadishu': 0.7, 'sd|Khartoum': 0.7, 'rw|Kigali': 0.58,
  'br|São Paulo': 0.84, 'br|Brasília': 0.76, 'br|Salvador': 0.64, 'pe|Lima': 0.76, 'pe|Cusco': 0.7,
  'co|Bogotá': 0.76, 'co|Medellín': 0.7, 'cl|Santiago': 0.76, 've|Caracas': 0.7, 'ec|Quito': 0.66,
  'uy|Montevideo': 0.66, 'bo|La Paz': 0.68, 'py|Asunción': 0.56, 'mx|Cancún': 0.82, 'mx|Acapulco': 0.74,
  'mx|Guadalajara': 0.68, 'mx|Tijuana': 0.68, 'mx|Monterrey': 0.62, 'jm|Kingston': 0.78, 'jm|Montego Bay': 0.7,
  'pa|Panama City': 0.72, 'bs|Nassau': 0.68, 'bb|Bridgetown': 0.6, 'ht|Port-au-Prince': 0.62,
  'do|Santo Domingo': 0.6, 'ru|Volgograd': 0.66, 'ru|Vladivostok': 0.66, 'ru|Sochi': 0.66, 'ru|Kaliningrad': 0.6,
  'ru|Murmansk': 0.58, 'ua|Odesa': 0.74, 'ua|Kharkiv': 0.7, 'ua|Lviv': 0.66, 'ua|Mariupol': 0.68,
  'ua|Sevastopol': 0.66, 'ua|Donetsk': 0.68, 'by|Minsk': 0.68, 'lt|Vilnius': 0.64, 'lv|Riga': 0.7,
  'ee|Tallinn': 0.7, 'hr|Zagreb': 0.7, 'hr|Dubrovnik': 0.8, 'hr|Split': 0.74, 'si|Ljubljana': 0.6,
  'rs|Belgrade': 0.74, 'ba|Sarajevo': 0.74, 'ro|Bucharest': 0.76, 'bg|Sofia': 0.7, 'al|Tirana': 0.6,
  'mk|Skopje': 0.56, 'me|Podgorica': 0.48, 'xk|Pristina': 0.56, 'md|Chișinău': 0.5, 'sk|Bratislava': 0.68,
  'mt|Valletta': 0.72, 'lu|Luxembourg': 0.76, 'ad|Andorra la Vella': 0.6, 'li|Vaduz': 0.5, 'sm|San Marino': 0.68,
  'ge|Tbilisi': 0.6, 'am|Yerevan': 0.56, 'az|Baku': 0.66, 'kz|Astana': 0.52, 'kz|Almaty': 0.56,
  'uz|Samarkand': 0.6, 'uz|Tashkent': 0.56,
  // British towns added from GeoNames get no map-rank credit, so the formula puts Derby
  // (0.49) level with Kidderminster; these are the ones nearly every UK adult knows
  'gb|Wolverhampton': 0.76, 'gb|Derby': 0.78, 'gb|Preston': 0.72, 'gb|Milton Keynes': 0.76, 'gb|Swindon': 0.72,
  'gb|Northampton': 0.7, 'gb|Bolton': 0.72, 'gb|Wigan': 0.7, 'gb|Stockport': 0.64, 'gb|Warrington': 0.66, 'gb|Oldham': 0.64,
  'gb|Huddersfield': 0.68, 'gb|Blackburn': 0.7, 'gb|Burnley': 0.7, 'gb|Doncaster': 0.7, 'gb|Rotherham': 0.62, 'gb|Barnsley': 0.66,
  'gb|Wakefield': 0.66, 'gb|Halifax': 0.62, 'gb|Cheltenham': 0.72, 'gb|Gloucester': 0.72, 'gb|Worcester': 0.72,
  'gb|Hereford': 0.66, 'gb|Lincoln': 0.76, 'gb|Canterbury': 0.82, 'gb|St Albans': 0.7, 'gb|Colchester': 0.7,
  'gb|Chelmsford': 0.66, 'gb|Watford': 0.72, 'gb|Slough': 0.68, 'gb|Guildford': 0.66, 'gb|Maidstone': 0.64,
  'gb|Eastbourne': 0.68, 'gb|Hastings': 0.7, 'gb|Harrogate': 0.66, 'gb|Grimsby': 0.68, 'gb|Shrewsbury': 0.68,
  'gb|Torquay': 0.7, 'gb|Margate': 0.66, 'gb|Folkestone': 0.64, 'gb|Hartlepool': 0.64, 'gb|Darlington': 0.62,
  'gb|Poole': 0.68, 'gb|Walsall': 0.64, 'gb|Dudley': 0.62, 'gb|Solihull': 0.62, 'gb|Telford': 0.62, 'gb|Mansfield': 0.6,
  'gb|Bedford': 0.66, 'gb|Crewe': 0.64, 'gb|Southport': 0.66, 'gb|Weymouth': 0.64, 'gb|Great Yarmouth': 0.64,
  'gb|Salford': 0.72, 'gb|Durham': 0.8, 'gb|Winchester': 0.76, 'gb|Salisbury': 0.76, 'gb|Lancaster': 0.72,
  'gb|Stratford-upon-Avon': 0.76, 'gb|Truro': 0.64, 'gb|Wells': 0.58, 'gb|Ely': 0.6, 'gb|Chichester': 0.66,
  'gb|Lichfield': 0.6, 'gb|Ripon': 0.54, 'gb|Stirling': 0.76, 'gb|St Andrews': 0.76, 'gb|Fort William': 0.62,
  'gb|Paisley': 0.62, 'gb|Kilmarnock': 0.6, 'gb|Ayr': 0.6, 'gb|Falkirk': 0.6, 'gb|Kendal': 0.6,
  'gb|Whitby': 0.64, 'gb|Newquay': 0.68, 'gb|Newport': 0.7, 'gb|Wrexham': 0.72, 'gb|Bangor': 0.6, 'gb|Llandudno': 0.62,
  'gb|Aberystwyth': 0.62, 'gb|Merthyr Tydfil': 0.6, 'gb|Llanelli': 0.58, 'gb|St Davids': 0.5, 'gb|Armagh': 0.62,
  'gb|Newry': 0.56, 'gb|Lisburn': 0.54,
  'ie|Kilkenny': 0.6, 'ie|Sligo': 0.56, 'ie|Tralee': 0.52, 'ie|Drogheda': 0.5, 'ie|Dundalk': 0.5,
  // famous for tourism, history or the news, far beyond their size or map rank
  'de|Hanover': 0.64, 'de|Bonn': 0.68, 'de|Heidelberg': 0.62, 'de|Essen': 0.56, 'de|Aachen': 0.52, 'de|Trier': 0.46,
  'at|Salzburg': 0.74, 'at|Innsbruck': 0.66, 'ch|Bern': 0.7, 'ch|Basel': 0.66, 'ch|Lausanne': 0.6,
  'nl|Utrecht': 0.62, 'nl|Eindhoven': 0.56, 'nl|Maastricht': 0.6, 'be|Ghent': 0.66, 'be|Ypres': 0.64, 'be|Liège': 0.54,
  'es|Benidorm': 0.78, 'es|Alicante': 0.76, 'es|Marbella': 0.74, 'es|Torremolinos': 0.66, 'es|Toledo': 0.6,
  'es|Salamanca': 0.54, 'es|Santiago de Compostela': 0.6, 'es|Pamplona': 0.62, 'es|Ibiza': 0.78,
  'pt|Faro': 0.72, 'pt|Funchal': 0.62, 'fr|Avignon': 0.64, 'fr|Versailles': 0.72, 'fr|Reims': 0.6,
  'it|Siena': 0.7, 'it|Padua': 0.62, 'it|Bergamo': 0.6, 'it|Trieste': 0.6, 'it|Bari': 0.6, 'it|Catania': 0.62,
  'gr|Corfu': 0.74, 'gr|Heraklion': 0.64, 'gr|Rodos': 0.72, 'cy|Larnaka': 0.66, 'tr|Bodrum': 0.72,
  'pl|Gdańsk': 0.64, 'pl|Wrocław': 0.56, 'no|Bergen': 0.66, 'se|Malmö': 0.62,
  'jp|Kōbe': 0.72, 'jp|Nara': 0.62, 'jp|Sapporo': 0.6, 'jp|Nagoya': 0.56, 'kr|Busan': 0.6,
  'th|Phuket': 0.76, 'th|Pattaya': 0.72, 'th|Chiang Mai': 0.66, 'kh|Siem Reap': 0.62, 'vn|Da Nang': 0.56,
  'in|Amritsar': 0.56, 'lk|Kandy': 0.56, 'af|Kandahar': 0.66, 'af|Herat': 0.52, 'iq|Mosul': 0.66, 'iq|Kirkuk': 0.52,
  'ps|Bethlehem': 0.8, 'ps|Al Khalil': 0.6, 'ps|Ramallah': 0.62, 'il|Haifa': 0.62, 'il|Nazareth': 0.68, 'jo|Al Aqabah': 0.5,
  'eg|Sharm el-Sheikh': 0.76, 'eg|Hurghada': 0.66, 'ma|Agadir': 0.64, 'tn|Sousse': 0.6, 'tn|Hammamet': 0.56,
  'za|Soweto': 0.68, 'za|Port Elizabeth': 0.62, 'za|Stellenbosch': 0.5, 'zw|Victoria Falls': 0.66,
  'us|Atlantic City': 0.58, 'us|Key West': 0.62, 'us|Buffalo': 0.62, 'us|Milwaukee': 0.6, 'us|Kansas City': 0.62,
  'us|Cincinnati': 0.6, 'us|Indianapolis': 0.62, 'us|Newark': 0.6, 'us|Albuquerque': 0.56, 'us|Savannah': 0.56,
  'us|Santa Monica': 0.6, 'us|Palo Alto': 0.52, 'us|Princeton': 0.6, 'us|Anaheim': 0.56, 'us|Jersey City': 0.5,
  'ca|Halifax': 0.56, 'ca|Victoria': 0.54, 'ca|Winnipeg': 0.58, 'ca|Edmonton': 0.6,
  'ca|Mississauga': 0.45, 'nz|Rotorua': 0.56, 'nz|Dunedin': 0.56, 'mx|Puerto Vallarta': 0.54, 'ar|Ushuaia': 0.5,
};

/** Natural Earth puts these border towns in the wrong country (checked against GeoNames and maps). */
const COUNTRY_FIX: Record<string, string> = {
  "za|Qacha's Nek": 'ls', 'ga|Ebebiyín': 'gq', 'ar|Yacuíba': 'bo', 'mz|Luangwa': 'zm', 'so|Mandera': 'ke',
  'na|Cuangar': 'ao', 'az|Kapan': 'am', 'mr|Saint-Louis': 'sn', 'sn|Kaédi': 'mr',
};

/** Capitals in countries.json that Natural Earth spells differently. id → NE name. */
const CAPITAL_ALIASES: Record<string, string[]> = { kz: ['Nur-Sultan'], lk: ['Sri Jawewardenepura Kotte', 'Kotte'] };

// ================================================================ load

type CountryRec = { id: string; name: string; names: string[]; aliases: string[]; continent: string; transcontinental: boolean; fam: number; capitals: { name: string; aliases: string[] }[] };
const countriesFile = JSON.parse(readFileSync('src/quiz/data/countries.json', 'utf8'));
const COUNTRIES = countriesFile.countries as CountryRec[];
const CBY = new Map(COUNTRIES.map(c => [c.id, c]));
const countryNames = new Set<string>();
for (const c of COUNTRIES) for (const n of [c.name, ...c.names, ...c.aliases]) countryNames.add(norm(n));

const ne = (JSON.parse(readFileSync(nePath, 'utf8')).features as any[]).map(f => f.properties);

// GeoNames
type GN = { name: string; ascii: string; alts: string; lat: number; lon: number; fcode: string; cc: string; a1: string; pop: number };
const gn: GN[] = [];
for (const line of readFileSync(`${CACHE}/geonames/cities1000.txt`, 'utf8').split('\n')) {
  if (!line) continue;
  const f = line.split('\t');
  const fcode = f[7];
  if (fcode === 'PPLX' || fcode === 'PPLH' || fcode === 'PPLQ' || fcode === 'PPLW') continue; // sections, historic, abandoned
  gn.push({ name: f[1], ascii: f[2], alts: f[3], lat: +f[4], lon: +f[5], fcode, cc: f[8].toLowerCase(), a1: f[10], pop: +f[14] || 0 });
}
const A1 = new Map<string, string>();
for (const line of readFileSync(`${CACHE}/geonames/admin1CodesASCII.txt`, 'utf8').split('\n')) {
  const f = line.split('\t');
  if (f.length > 2) A1.set(f[0].toLowerCase(), f[1]);
}
const gnA1 = (g: GN) => A1.get(`${g.cc}.${g.a1.toLowerCase()}`) ?? '';
/** A GeoNames town's names worth offering as aliases: its main name, plus the ASCII form
 * only where the name has letters that don't fold to a-z (ł, ø, ß, ı…), not "Koeln"/"Nam GJinh". */
const gnNames = (g: GN) => [g.name, ...(/[łŁøØßıđĐæÆœŒþð]/.test(g.name) ? [g.ascii] : [])]
  .map(n => n.replace(/-(shi|si|gun)$/, '')).filter(n => n && !/[\d(]/.test(n));
const grid = new Map<string, GN[]>();
const cell = (lat: number, lon: number) => `${Math.floor(lat)}:${Math.floor(lon)}`;
for (const g of gn) {
  const k = cell(g.lat, g.lon);
  (grid.get(k) ?? grid.set(k, []).get(k)!).push(g);
}
function km(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const r = Math.PI / 180;
  const x = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lon - a.lon) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(x));
}
function near(lat: number, lon: number, rKm: number) {
  const out: [GN, number][] = [];
  const span = Math.ceil(rKm / 111) ;
  for (let i = -span; i <= span; i++)
    for (let j = -span - 1; j <= span + 1; j++)
      for (const g of grid.get(cell(lat + i, lon + j)) ?? []) {
        const d = km({ lat, lon }, g);
        if (d <= rKm) out.push([g, d]);
      }
  return out;
}

// ================================================================ build raw cities

type Raw = {
  name: string; aliases: Set<string>; cc: string; lat: number; lon: number; popNE: number; popGN: number; pop: number;
  admin1: string; a1Source: string; capital: boolean; admin1Capital: boolean; worldcity: boolean; megacity: boolean;
  scalerank: number; sar?: boolean; crimea?: boolean; gn?: GN; neName: string; neA1: string;
  keep?: boolean; // hand-added (FORCE_ADD): kept whatever its size
};
const problems: string[] = [];
const raws: Raw[] = [];
const SKIP_CLASS = new Set(['Scientific station', 'Meteorological Station', 'Historic place']);
const TERRITORY_DROP = new Map<string, number>();

/** Split Natural Earth's namealt into clean candidate aliases. */
function altParts(cc: string, name: string, s: string | null): string[] {
  if (!s) return [];
  const out: string[] = [];
  for (let part of s.split('|')) {
    part = part.trim();
    if (!part || /\(|formerly/i.test(part)) continue;
    const m = part.match(/^(.*?),\s*(.*)$/);
    if (m && norm(m[1]) === norm(name)) continue; // "Changsha, Hunan", "Columbus, Ohio"
    for (const p of part.includes(',') ? part.split(',') : [part]) {
      const t = p.trim();
      if (t && !BAD_ALT.has(`${cc}|${norm(t)}`)) out.push(t);
    }
  }
  return out;
}

for (const p of ne) {
  if (SKIP_CLASS.has(p.featurecla)) continue;
  let cc = String(p.iso_a2 ?? '').toLowerCase();
  let sar = false, crimea = false;
  if (cc === '-99') cc = ({ Kosovo: 'xk', Somaliland: 'so', 'Northern Cyprus': 'cy' } as Record<string, string>)[p.adm0name] ?? '';
  if (cc === 'hk' || cc === 'mo') { cc = 'cn'; sar = true; } // part of China: lenient for "a city in China"
  if (cc === 'nz' && !/^Ne.?c?w Zealand$/.test(p.adm0name)) cc = ''; // Tokelau, Niue, Kermadecs, Chathams
  if (cc === 'ru' && p.adm1name === 'Crimea') { cc = 'ua'; crimea = true; } // internationally Ukraine
  if (cc === 'ma' && p.latitude < 27.667) cc = 'eh'; // Natural Earth files Western Sahara's towns under Morocco
  if (COUNTRY_FIX[`${cc}|${p.name}`]) {
    problems.push(`country fixed: ${p.name} ${cc} → ${COUNTRY_FIX[`${cc}|${p.name}`]}`);
    cc = COUNTRY_FIX[`${cc}|${p.name}`];
  }
  if (!CBY.has(cc)) {
    TERRITORY_DROP.set(`${p.iso_a2} ${p.adm0name}`, (TERRITORY_DROP.get(`${p.iso_a2} ${p.adm0name}`) ?? 0) + 1);
    continue;
  }
  const clean = (x: unknown) => String(x ?? '').replace(/[\u200b-\u200f\u202a-\u202e\ufeff]/g, '').replace(/\s+/g, ' ').trim();
  for (const f of ['name', 'nameascii', 'namealt', 'namepar']) if (p[f]) p[f] = clean(p[f]); // "Granada\u200e"
  let name = clean(p.name);
  const rk = `${cc}|${p.name}`;
  const rk2 = `${cc}|${p.name}@${Math.round(p.longitude * 10) / 10}`;
  const neName = name;
  const aliases = new Set<string>();
  if (RENAME[rk2] || RENAME[rk]) {
    const to = RENAME[rk2] ?? RENAME[rk];
    if (to !== name) {
      if (!RENAME[rk2] || rk2 === 'ru|Rostov@39.7') aliases.add(name);
      problems.push(`renamed ${cc}:${name} → ${to}`);
      name = to;
    }
  }
  if (name.includes(', D.C.')) aliases.add(name.replace(',', ''));
  if (DROP.has(`${cc}|${name}`)) { problems.push(`dropped ${cc}:${name} (${p.featurecla})`); continue; }
  if (RENAME[rk2]) {
    // the ascii/alt fields of the mislabelled record describe the real place
  } else {
    for (const a of [p.nameascii, ...altParts(cc, name, p.namealt), ...altParts(cc, name, p.namepar)]) if (a) aliases.add(String(a).replace(/\s{2,}/g, ' ').trim());
  }
  raws.push({
    name, aliases, cc, lat: p.latitude, lon: p.longitude, popNE: Math.max(0, p.pop_max ?? 0, p.pop_min ?? 0), popGN: 0, pop: 0,
    admin1: '', a1Source: '', capital: false, admin1Capital: p.featurecla === 'Admin-1 capital', worldcity: !!p.worldcity,
    megacity: !!p.megacity, scalerank: p.scalerank ?? 10, sar, crimea, neName, neA1: String(p.adm1name ?? ''),
  });
}

// ---- match to GeoNames: admin1, second population, country check
const cmp = (s: string) => norm(s).replace(/^(al|el|an|ar|as|ad|az|ash|at)(?=[a-z]{3})/, '');
let matched = 0, a1Near = 0, a1None = 0;
const gnAliasLog: string[] = [];
for (const r of raws) {
  const want = new Set([r.name, r.neName, ...r.aliases].map(cmp));
  const cands = near(r.lat, r.lon, 35);
  let best: [GN, number, number] | undefined;
  for (const [g, d] of cands) {
    let s = 0;
    if (want.has(cmp(g.name)) || want.has(cmp(g.ascii))) s = 3;
    else if (g.alts && g.alts.split(',').some(a => want.has(cmp(a)))) s = 2;
    if (!s) continue;
    if (g.cc !== r.cc) s -= 0.5;
    const score = s - d / 100 + Math.log10(g.pop + 10) / 20;
    if (!best || score > best[2]) best = [g, d, score];
  }
  if (best) {
    matched++;
    const g = best[0];
    r.gn = g;
    r.popGN = g.pop;
    if (g.cc !== r.cc && !(r.cc === 'cn' && r.sar) && !(r.cc === 'xk' || g.cc === 'xk') && !r.crimea)
      problems.push(`country? ${r.cc}:${r.name} matches GeoNames ${g.name} in ${g.cc} (${best[1].toFixed(0)} km)`);
    if (g.cc === r.cc) { r.admin1 = gnA1(g); r.a1Source = 'name'; }
    // GeoNames' main name is often the usual English one where Natural Earth's isn't
    // (Dumyat → Damietta, Archangel → Arkhangel'sk, Rodos → Rhodes, Sialkote → Sialkot).
    // In China its name is often a county seat's rather than the city's: prefecture seats only.
    if (g.cc === r.cc && best[1] < 15 && (r.cc !== 'cn' || g.fcode === 'PPLA' || g.fcode === 'PPLA2'))
      for (const t of gnNames(g)) if (norm(t) !== norm(r.name) && !BAD_ALT.has(`${r.cc}|${norm(t)}`)) { r.aliases.add(t); gnAliasLog.push(`${r.cc}:${r.name} + "${t}"`); }
  }
  if (!r.admin1) {
    // nearest sizeable GeoNames place in the same country decides the state/province
    const same = near(r.lat, r.lon, 60).filter(([g]) => g.cc === r.cc && g.a1 && g.a1 !== '00').sort((a, b) => a[1] - b[1]);
    if (same.length) { r.admin1 = gnA1(same[0][0]); r.a1Source = 'near'; a1Near++; }
    else { r.admin1 = ''; a1None++; }
  }
}
// Remote places with no GeoNames town nearby: translate Natural Earth's adm1name using the
// mapping its other towns in that country agree on (majority vote).
{
  const votes = new Map<string, Map<string, number>>();
  for (const r of raws) if (r.a1Source === 'name' && r.neA1) {
    const k = `${r.cc}|${r.neA1}`;
    const m = votes.get(k) ?? votes.set(k, new Map()).get(k)!;
    m.set(r.admin1, (m.get(r.admin1) ?? 0) + 1);
  }
  for (const r of raws) if (!r.admin1) {
    const m = votes.get(`${r.cc}|${r.neA1}`);
    if (m) { r.admin1 = [...m].sort((a, b) => b[1] - a[1])[0][0]; r.a1Source = 'vote'; a1None--; }
  }
}
// any town whose GeoNames neighbours (within 12 km) are all in another country?
for (const r of raws) {
  if (r.gn && r.gn.cc === r.cc) continue;
  const ns = near(r.lat, r.lon, 12);
  if (!ns.length || ns.some(([g]) => g.cc === r.cc)) continue;
  const other = [...new Set(ns.map(([g]) => g.cc))].join('/');
  problems.push(`country? ${r.cc}:${r.name} — every GeoNames place within 12 km is in ${other}`);
}
if (VERBOSE) for (const r of raws) if (['us', 'ca', 'au', 'in', 'br', 'mx', 'de', 'cn', 'za', 'es', 'it', 'gb'].includes(r.cc) && r.neA1 && r.admin1 && norm(r.neA1) !== norm(r.admin1))
  console.log(`  admin1 differs ${r.cc}:${r.name} NE "${r.neA1}" GeoNames "${r.admin1}" (${r.a1Source})`);
console.log(`GeoNames: ${matched}/${raws.length} matched by name; admin1 from nearest place for ${a1Near}; none for ${a1None}`);

// ---- Natural Earth is thin in Europe (54 UK towns: no Wolverhampton, Derby or Preston; no
// Cannes, Padua or Aachen). For the countries a UK player knows best, add GeoNames towns of
// 50,000+ that Natural Earth lacks. Districts of big cities (London boroughs, Madrid's
// Chamartín, "Marseille 15") are left out.
// GeoNames entries that are boroughs or estates rather than towns, or have a wrong population
const SUPPLEMENT_SKIP = new Set(['gb|Saint Peters', 'gb|Fylde', 'gb|Meikle Earnock', 'gb|Buckley', 'gb|High Peak']);
const SUPPLEMENT_RENAME: Record<string, string> = {
  'Ellesmere Port Town': 'Ellesmere Port', 'Royal Tunbridge Wells': 'Tunbridge Wells', 'Barrow in Furness': 'Barrow-in-Furness', 'Frankfurt (Oder)': 'Frankfurt an der Oder',
  'Saint Andrews': 'St Andrews', 'Saint Asaph': 'St Asaph', 'Saint Davids': 'St Davids', 'Nara-shi': 'Nara', 'Thāne': 'Thane', 'Ieper': 'Ypres', 'Ludwigshafen am Rhein': 'Ludwigshafen',
};
const SUPPLEMENT = new Set(['gb', 'ie', 'fr', 'de', 'it', 'es', 'pt', 'nl', 'be', 'ch', 'at', 'dk', 'se', 'no', 'gr']);
/**
 * Places players will type that every rule above misses, taken from GeoNames whatever their
 * size or distance from a bigger city. `cc|GeoNames name`, or `cc|name|admin1 code` where
 * the name is shared. Mostly: Britain's official cities (Durham, Stirling, St Davids…) and
 * enough Welsh and Northern Irish towns for "a city in Wales"; big cities Natural Earth
 * treats as suburbs (Mississauga, Kobe, Salford, Anaheim, Soweto); famous small towns.
 */
const FORCE_ADD = new Set([
  // UK cities by charter, and well-known towns under the 50,000 line or inside a conurbation
  'gb|Salford', 'gb|Durham', 'gb|Winchester', 'gb|Salisbury', 'gb|Lancaster', 'gb|Truro', 'gb|Wells', 'gb|Ely',
  'gb|Chichester', 'gb|Lichfield', 'gb|Ripon', 'gb|Stirling', 'gb|Saint Andrews', 'gb|Armagh', 'gb|Newry', 'gb|Burnley',
  'gb|Stratford-upon-Avon', 'gb|Kendal', 'gb|Penzance', 'gb|Whitby', 'gb|Newquay', 'gb|Kilmarnock', 'gb|Falkirk',
  'gb|East Kilbride', 'gb|Motherwell', 'gb|Fort William',
  'gb|Bangor|WLS', 'gb|Saint Asaph', 'gb|Saint Davids', 'gb|Merthyr Tydfil', 'gb|Bridgend', 'gb|Llanelli', 'gb|Neath',
  'gb|Port Talbot', 'gb|Aberystwyth', 'gb|Caerphilly', 'gb|Pontypridd', 'gb|Cwmbran', 'gb|Carmarthen', 'gb|Llandudno', 'gb|Rhyl',
  'gb|Ballymena', 'gb|Newtownards', 'gb|Coleraine', 'gb|Omagh', 'gb|Enniskillen', 'gb|Carrickfergus',
  'jp|Nara-shi', 'jp|Kamakura', 'jp|Himeji', 'jp|Saitama', 'jp|Chiba',
  'ca|Mississauga', 'ca|Brampton', 'ca|Surrey', 'ca|Gatineau', 'ca|Laval', 'ca|Markham', 'ca|Longueuil', 'ca|Burnaby',
  'us|Anaheim', 'us|Santa Ana', 'us|Fremont', 'us|Chula Vista', 'us|Huntington Beach', 'us|Oxnard', 'us|Santa Monica', 'us|Palo Alto',
  'us|Plano', 'us|Irving', 'us|Garland', 'us|Jersey City', 'us|Yonkers', 'us|Princeton|NJ', 'us|Henderson|NV', 'us|Chandler', 'us|Tempe',
  'us|Hialeah', 'us|Boca Raton', 'us|Clearwater', 'us|Lakeland', 'us|Overland Park', 'us|Naperville', 'us|Bellevue|WA', 'us|Dearborn',
  'us|Newport News', 'us|Chesapeake',
  'au|Ipswich', 'za|Soweto', 'za|Stellenbosch', 'in|Thāne', 'in|Noida', 'in|Jamnagar', 'in|Durgapur', 'in|Haridwar', 'in|Jaisalmer',
  'in|Ooty', 'in|Thrissur', 'th|Pattaya', 'eg|Sharm el-Sheikh', 'ps|Bethlehem', 'tn|Hammamet', 'tr|Bodrum',
  'de|Trier', 'de|Ludwigshafen am Rhein', 'es|Ibiza|07', 'it|Sanremo', 'it|Mantua', 'be|Ieper',
]);
{
  const used = new Set(raws.map(r => r.gn).filter(Boolean));
  const bigNE = raws.filter(r => r.popNE >= 1e6 || r.name === 'London');
  const forced = new Map<string, GN>();
  for (const g of gn) for (const k of [`${g.cc}|${g.name}`, `${g.cc}|${g.name}|${g.a1}`]) if (FORCE_ADD.has(k) && (!forced.has(k) || forced.get(k)!.pop < g.pop)) forced.set(k, g);
  for (const k of FORCE_ADD) if (!forced.has(k)) console.log(`  FORCE_ADD matches no GeoNames town: ${k}`);
  const forcedSet = new Set(forced.values());
  const forcedRaws = new Set<Raw>();
  let added = 0;
  for (const g of gn) {
    const force = forcedSet.has(g);
    if (used.has(g)) {
      if (force) raws.find(r => r.gn === g)!.keep = true; // on the map already, but maybe under 25,000
      continue;
    }
    if (!force) {
      if (!SUPPLEMENT.has(g.cc) || g.pop < 50000) continue;
      if (!['PPL', 'PPLA', 'PPLA2', 'PPLA3', 'PPLC'].includes(g.fcode) || /\d/.test(g.name)) continue;
      if (raws.some(r => r.cc === g.cc && km(r, g) < 6 && !forcedRaws.has(r))) continue; // (Motherwell mustn't hide Hamilton)
      if (SUPPLEMENT_SKIP.has(`${g.cc}|${g.name}`)) continue;
      if (bigNE.some(r => km(r, g) < (r.name === 'London' ? 25 : g.fcode === 'PPL' ? 15 : 0))) continue;
    }
    if (raws.some(r => r.cc === g.cc && km(r, g) < 30 && norm(r.name) === norm(g.name))) {
      if (force) console.log(`  FORCE_ADD ${g.cc}|${g.name} is already on the map`);
      continue;
    }
    const name = SUPPLEMENT_RENAME[g.name] ?? g.name.replace(/\s*\(.*\)$/, '');
    raws.push({
      name, aliases: new Set(gnNames(g).filter(n => norm(n) !== norm(name))), cc: g.cc, lat: g.lat, lon: g.lon, popNE: 0, popGN: g.pop, pop: 0,
      admin1: gnA1(g), a1Source: 'gn', capital: false, admin1Capital: g.fcode === 'PPLA', worldcity: false, megacity: false,
      scalerank: 9, gn: g, neName: name, neA1: '', keep: force,
    });
    if (force) forcedRaws.add(raws[raws.length - 1]);
    if (force && VERBOSE) console.log(`  force-added ${g.cc}:${name} (${gnA1(g)}, ${g.pop})`);
    added++;
  }
  console.log(`added ${added} towns from GeoNames (European towns of 50,000+ and FORCE_ADD)`);
}

// ---- same-name towns: hand tables keyed by name apply to the biggest one only
// (FAMOUS 'us|Portland' is Oregon's, not Maine's). Natural Earth sometimes copies one
// town's population onto a namesake (Crato, Ceará → Crato, Amazonas): when namesakes share
// an identical figure, only the one GeoNames agrees with keeps it.
const primary = new Map<string, Raw>();
{
  const same = new Map<string, Raw[]>();
  for (const r of raws) (same.get(`${r.cc}|${r.name}`) ?? same.set(`${r.cc}|${r.name}`, []).get(`${r.cc}|${r.name}`)!).push(r);
  for (const [k, list] of same) {
    if (list.length > 1) {
      const byPop = new Map<number, Raw[]>();
      for (const r of list) (byPop.get(r.popNE) ?? byPop.set(r.popNE, []).get(r.popNE)!).push(r);
      for (const [pop, twins] of byPop) if (twins.length > 1 && pop > 0) {
        const keep = twins.reduce((a, b) => (b.popGN > a.popGN ? b : a));
        for (const r of twins) if (r !== keep) {
          problems.push(`population copied from a namesake: ${r.cc}:${r.name} (${r.neA1}) ${pop} → ${r.popGN || 'unknown'}`);
          r.popNE = 0;
        }
      }
    }
    primary.set(k, list.reduce((a, b) => (b.popNE > a.popNE ? b : a)));
  }
  for (const [k, al] of Object.entries(EXTRA_ALIASES)) for (const a of al) primary.get(k)?.aliases.add(a);
}
const isPrimary = (r: Raw) => primary.get(`${r.cc}|${r.name}`) === r;

for (const [label, table] of [['POP', POP], ['METRO', METRO], ['FAMOUS', FAMOUS], ['EXTRA_ALIASES', EXTRA_ALIASES]] as const)
  for (const k of Object.keys(table)) if (!k.includes('@') && !primary.has(k)) console.log(`  ${label} key matches no town: ${k}`);

// ---- populations
for (const r of raws) {
  const k = `${r.cc}|${r.name}`;
  const k2 = `${r.cc}|${r.name}@${Math.round(r.lat * 10) / 10}`;
  const over = POP[k2] ?? (isPrimary(r) ? POP[k] : undefined);
  // GeoNames sometimes gives a whole municipality / prefecture (Chongqing 30M+) — don't let
  // it lift a Chinese figure; elsewhere it is city proper and a fair second reading.
  // GeoNames sometimes gives a whole district (Peshawar 4.8M) — cap the lift at 3×.
  const gnPop = r.a1Source === 'gn' ? r.popGN : Math.min(r.popGN, Math.max(r.popNE, 1000) * (r.cc === 'cn' ? 1.5 : 3));
  r.pop = over ?? Math.max(r.popNE, gnPop);
  if (!r.pop && r.popGN) r.pop = r.popGN;
  if (VERBOSE && !over && r.popGN > 2 * r.popNE && r.popGN > 1e6) console.log(`  pop jump ${r.cc}:${r.name} NE ${r.popNE} GN ${r.popGN}`);
}

// ---- national capitals from countries.json
for (const c of COUNTRIES) {
  for (const cap of c.capitals) {
    const names = new Set([cap.name, ...cap.aliases, ...(CAPITAL_ALIASES[c.id] ?? [])].map(norm));
    const hits = raws.filter(r => r.cc === c.id && [r.name, r.neName, ...r.aliases].some(n => names.has(norm(n))));
    if (!hits.length) { if (VERBOSE) console.log(`  capital not found: ${c.id} ${cap.name}`); continue; }
    hits.sort((a, b) => b.pop - a.pop)[0].capital = true;
  }
}

// ---- merge duplicates (same country, same name, within 30 km)
const groups = new Map<string, Raw[]>();
for (const r of raws) {
  const k = `${r.cc}|${norm(r.name)}`;
  (groups.get(k) ?? groups.set(k, []).get(k)!).push(r);
}
const dead = new Set<Raw>();
for (const list of groups.values()) {
  for (let i = 0; i < list.length; i++)
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j];
      if (dead.has(a) || dead.has(b) || km(a, b) > 30 || a.admin1 !== b.admin1) continue; // Kansas City KS ≠ MO
      const [keep, drop] = a.pop >= b.pop ? [a, b] : [b, a];
      for (const x of drop.aliases) keep.aliases.add(x);
      keep.capital ||= drop.capital; keep.worldcity ||= drop.worldcity; keep.megacity ||= drop.megacity;
      keep.scalerank = Math.min(keep.scalerank, drop.scalerank);
      dead.add(drop);
      problems.push(`merged duplicate ${drop.cc}:${drop.name}`);
    }
}
// Towns under 25,000 people are left out (size budget); a player who types one just gets
// "not on our map" (and same-name towns elsewhere are covered by the GeoNames homonym check).
// National and state capitals stay whatever their size.
const MIN_POP = 25000;
let cities = raws.filter(r => !dead.has(r) && (r.pop >= MIN_POP || r.capital || (r.admin1Capital && r.pop > 0) || r.keep));
const smallDropped = raws.filter(r => !dead.has(r) && !cities.includes(r)).length;
if (VERBOSE) for (const r of cities) {
  if (r.popNE < 150000) continue;
  const ns = near(r.lat, r.lon, 35);
  const maxNear = Math.max(0, ...ns.map(([g]) => g.pop));
  if (!r.gn && maxNear < 0.2 * r.popNE) console.log(`  suspicious pop ${r.cc}:${r.name} (${r.neA1}) NE ${r.popNE}, biggest GeoNames place within 35 km ${maxNear}`);
  else if (r.gn && r.gn.pop < 0.1 * r.popNE && maxNear < 0.2 * r.popNE) console.log(`  low GN ${r.cc}:${r.name} (${r.neA1}) NE ${r.popNE}, GN ${r.gn.pop}, near max ${maxNear}`);
}
console.log(`${smallDropped} towns under ${MIN_POP.toLocaleString('en-GB')} left out`);

// ================================================================ aliases

const fold = (s: string) => s.normalize('NFKD').replace(/[̀-ͯ]/g, '');
const slug = (s: string) => fold(s).toLowerCase().replace(/['’`]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const byCountry = new Map<string, Raw[]>();
for (const r of cities) (byCountry.get(r.cc) ?? byCountry.set(r.cc, []).get(r.cc)!).push(r);
const handAliases = new Set(Object.entries(EXTRA_ALIASES).flatMap(([k, v]) => v.map(a => `${k.split('|')[0]}|${norm(a)}`)));
for (const [cc, list] of byCountry) {
  const nameOwners = new Map<string, number>();
  for (const r of list) nameOwners.set(norm(r.name), (nameOwners.get(norm(r.name)) ?? 0) + 1);
  for (const r of list) {
    const own = norm(r.name);
    const seen = new Set([own]);
    const keep: string[] = [];
    for (const a of r.aliases) {
      const n = norm(a);
      if (n.length < 2 || seen.has(n)) continue;
      if (countryNames.has(n)) { problems.push(`alias dropped (a country's name): ${cc}:${r.name} "${a}"`); continue; }
      if (nameOwners.has(n)) { problems.push(`alias dropped (another ${cc} city's name): ${r.name} "${a}"`); continue; }
      if (!handAliases.has(`${cc}|${n}`) && /^[A-Z]{1,3}$/.test(a)) continue; // stray codes
      seen.add(n);
      keep.push(a);
    }
    r.aliases = new Set(keep);
  }
  // an alias two cities share is ambiguous: drop it from both (unless hand-made for one)
  const aliasOwners = new Map<string, Raw[]>();
  for (const r of list) for (const a of r.aliases) (aliasOwners.get(norm(a)) ?? aliasOwners.set(norm(a), []).get(norm(a))!).push(r);
  for (const [n, owners] of aliasOwners) if (owners.length > 1) {
    for (const r of owners) for (const a of [...r.aliases]) if (norm(a) === n && !handAliases.has(`${cc}|${n}`)) r.aliases.delete(a);
    problems.push(`alias dropped (shared by ${owners.map(o => o.name).join(' & ')}): ${cc} "${n}"`);
  }
}

// ================================================================ familiarity

const clamp = (x: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x));
const famOf = new Map<Raw, number>();
const TOWN_KNOWLEDGE: Record<string, number> = {
  gb: 1, ie: 0.95, us: 0.9, ca: 0.85, au: 0.85, nz: 0.8,
  fr: 0.85, de: 0.85, it: 0.85, es: 0.85, pt: 0.8, nl: 0.8, be: 0.8, ch: 0.8, at: 0.8, lu: 0.75, mc: 0.75, mt: 0.75,
  dk: 0.72, se: 0.72, no: 0.72, fi: 0.65, is: 0.7, gr: 0.75, cy: 0.72, tr: 0.62, il: 0.6, ps: 0.55,
  pl: 0.6, cz: 0.6, hu: 0.6, hr: 0.62, ru: 0.52, ua: 0.55,
  jp: 0.6, in: 0.5, pk: 0.45, cn: 0.32, kr: 0.45, th: 0.5, vn: 0.45, ae: 0.6, eg: 0.55, ma: 0.55, za: 0.55, ke: 0.45,
  mx: 0.5, br: 0.5, ar: 0.48, jm: 0.55, cu: 0.5,
  Europe: 0.55, Asia: 0.38, Africa: 0.38, 'North America': 0.45, 'South America': 0.42, Oceania: 0.4,
};
// A UK adult's sense of a city: mostly size (log population), then how prominently maps
// label it (Natural Earth scalerank, which already folds in history and importance),
// world-city status and being a national capital; all scaled by how familiar the country
// is, so a Chinese prefecture city of 2 million rates below Brighton. Hand floors for icons.
for (const r of cities) {
  const lp = clamp((Math.log10(Math.max(r.pop, 1)) - 3.7) / (7.4 - 3.7));
  const sr = clamp((8 - r.scalerank) / 8);
  let f = 0.5 * lp ** 1.3 + 0.22 * sr ** 1.3 + 0.1 * +r.worldcity + 0.04 * +r.megacity + 0.18 * +r.capital;
  // how well UK adults know the country's *towns* (China is famous; its cities mostly aren't)
  const R = 0.8 * (TOWN_KNOWLEDGE[r.cc] ?? TOWN_KNOWLEDGE[CBY.get(r.cc)!.continent]) + 0.2 * CBY.get(r.cc)!.fam;
  f *= 0.25 + 0.75 * R;
  if (r.cc === 'gb') f = 0.35 + 0.75 * f; // home turf
  if (r.cc === 'ie') f = 0.1 + 0.9 * f;
  const floor = isPrimary(r) ? FAMOUS[`${r.cc}|${r.name}`] ?? 0 : 0;
  famOf.set(r, Math.round(clamp(Math.max(f, floor), 0.02, 1) * 100) / 100);
}

// ================================================================ places

const keyOf = new Map<Raw, string>();
{
  const used = new Map<string, Raw>();
  const sorted = [...cities].sort((a, b) => b.pop - a.pop);
  for (const r of sorted) {
    let k = `city:${r.cc}-${slug(r.name)}`;
    if (used.has(k)) k = `${k}-${slug(r.admin1 || 'x')}`;
    for (let i = 2; used.has(k); i++) k = `${k.replace(/-\d+$/, '')}-${i}`;
    used.set(k, r);
    keyOf.set(r, k);
  }
}
const allNames = (r: Raw) => [r.name, ...r.aliases];

// ---- continents (transcontinental countries split by geography; the other reading is lenient)
function continentsOf(r: Raw): { valid: Set<string>; lenient: Set<string> } {
  const c = CBY.get(r.cc)!;
  const v = new Set([c.continent]), l = new Set<string>();
  const both = (a: string, b: string) => { v.clear(); v.add(a); l.add(b); };
  switch (r.cc) {
    case 'ru':
      if (r.lon <= 58) both('Europe', 'Asia');
      else if (r.lon < 62) { v.clear(); l.add('Europe'); l.add('Asia'); } // Yekaterinburg, Chelyabinsk: on the Urals
      else both('Asia', 'Europe');
      break;
    case 'tr':
      if (r.lat > 40.8 && r.lon > 28.6 && r.lon < 29.4) { v.clear(); v.add('Europe'); v.add('Asia'); } // Istanbul spans the Bosphorus
      else if (r.lat > 40.3 && r.lon < 29.0) both('Europe', 'Asia'); // East Thrace
      else both('Asia', 'Europe');
      break;
    case 'kz': if (r.lon < 52.5) l.add('Europe'); break; // west of the Ural River
    case 'eg': if (r.lon > 32.6 && r.lat < 31.4) l.add('Asia'); break; // Sinai
    case 'cy': case 'ge': case 'am': case 'az': l.add(c.continent === 'Europe' ? 'Asia' : 'Europe'); break;
    case 'es': if (r.lat < 36 && (r.lon < -13 || r.lat < 35.95)) { v.clear(); l.add('Europe'); l.add('Africa'); } break; // Canaries, Ceuta, Melilla
    case 'id': if (r.lon > 130.5) l.add('Oceania'); break; // New Guinea
    case 'tl': l.add('Oceania'); break;
    case 'pg': l.add('Asia'); break;
    case 'us': if (r.lat < 23 && r.lon < -150) l.add('Oceania'); break; // Hawaii
    case 'cl': if (r.lon < -100) l.add('Oceania'); break; // Easter Island
    case 'pa': l.add('South America'); break;
  }
  return { valid: v, lenient: l };
}

// ================================================================ prompts

const prompts: PlacePrompt[] = [];
/** Same-name towns smaller than this aren't worth a lenient entry (nobody types a hamlet). */
const HOMONYM_MIN_POP = 10000;
const skipped: string[] = [];
const gnByName = new Map<string, GN[]>();
for (const g of gn) for (const n of new Set([norm(g.name), norm(g.ascii)])) (gnByName.get(n) ?? gnByName.set(n, []).get(n)!).push(g);
const cityNorms = new Map<Raw, string[]>(cities.map(r => [r, [...new Set(allNames(r).map(norm))]]));

/**
 * Add a prompt. `homonym` picks GeoNames towns that would also fit: any of our cities
 * sharing a name with one of them goes in `lenient` (Paris for "a city in Texas").
 */
function addPrompt(p: { id: string; text: string; valid: Raw[]; lenient?: Raw[]; c: number; note: string; homonym?: (g: GN) => boolean; exclude?: Set<Raw> }) {
  const valid = new Set(p.valid);
  const lenient = new Set((p.lenient ?? []).filter(r => !valid.has(r)));
  if (p.homonym) {
    for (const r of cities) {
      if (valid.has(r) || lenient.has(r) || p.exclude?.has(r)) continue;
      if (cityNorms.get(r)!.some(n => (gnByName.get(n) ?? []).some(g => g.pop >= HOMONYM_MIN_POP && p.homonym!(g)))) lenient.add(r);
    }
  }
  if (valid.size < 6) { skipped.push(`${p.id} (${valid.size} valid)`); return; }
  prompts.push({
    id: p.id, theme: 'cities', kind: 'city', text: p.text,
    valid: [...valid].sort((a, b) => famOf.get(b)! - famOf.get(a)!).map(r => keyOf.get(r)!),
    ...(lenient.size ? { lenient: [...lenient].sort((a, b) => famOf.get(b)! - famOf.get(a)!).map(r => keyOf.get(r)!) } : {}),
    c: Math.round(p.c * 100) / 100, note: p.note,
  });
}

const fmt = (n: number) => n >= 1e6 ? `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1).replace(/\.0$/, '')} million` : (Math.round(n / 1000) * 1000).toLocaleString('en-GB');
const THE = new Set(['us', 'gb', 'nl', 'ph', 'cd', 'cg', 'cf', 'do', 'ae', 'gm', 'bs', 'sb', 'mh', 'mv', 'km', 'sc', 'va']);
const cname = (cc: string) => (THE.has(cc) ? 'the ' : '') + CBY.get(cc)!.name;
const famSort = (l: Raw[]) => [...l].sort((a, b) => famOf.get(b)! - famOf.get(a)!);
const popSort = (l: Raw[]) => [...l].sort((a, b) => b.pop - a.pop);

// ---- 1. Name a city in <country>
const CONTINENT_ADJ: Record<string, string> = { Europe: 'European', Asia: 'Asian', Africa: 'African', 'North America': 'North American', 'South America': 'South American', Oceania: 'Oceanian' };
const COUNTRY_NOTE: Record<string, string> = {
  us: 'There are more places called Springfield in the US than in any other country — at least 30.',
  gb: 'Britain has only 76 places with official city status; Reading, Britain\'s biggest town, isn\'t one of them.',
  cn: 'China has over 100 cities of more than a million people; most of them are unknown outside China.',
  in: 'Many Indian cities have readopted local names since 1995: Bombay became Mumbai, Madras Chennai, Calcutta Kolkata.',
  br: 'Brasília, the capital, was built from scratch in the 1950s and opened in 1960.',
  au: 'Canberra was chosen as the capital in 1908 as a compromise between rivals Sydney and Melbourne.',
  ca: 'Ottawa became the capital partly because it was harder for the US to attack than Toronto or Montreal.',
  ru: 'Russia spans 11 time zones: it is still breakfast in Kaliningrad when it is evening in Petropavlovsk-Kamchatsky.',
  de: 'Berlin is Germany\'s capital and biggest city, but Bonn was the capital of West Germany until 1990.',
  fr: 'Paris\'s urban area holds almost a fifth of France\'s people; the next biggest, Lyon and Marseille, are a sixth its size.',
  it: 'Rome has been a capital for over 2,500 years, but Turin and Florence were capitals of united Italy first.',
  es: 'Madrid was made capital in 1561, largely because it sits almost exactly in the middle of Spain.',
  jp: 'Greater Tokyo is the world\'s biggest urban area, home to around 37 million people.',
  mx: 'Mexico City is built on the bed of Lake Texcoco and has sunk by up to 10 metres in the last century.',
  ng: 'Abuja replaced Lagos as Nigeria\'s capital in 1991; Lagos is still by far the biggest city.',
  tr: 'Istanbul is Türkiye\'s biggest city, but the capital has been Ankara since 1923.',
  nl: 'Amsterdam is the capital of the Netherlands, but the government, parliament and king all sit in The Hague.',
  pk: 'Islamabad was built as Pakistan\'s capital in the 1960s; Karachi, the old capital, is ten times bigger.',
  eg: 'Over 95% of Egyptians live on about 5% of the land, along the Nile and its delta.',
  za: 'South Africa has three capitals: Pretoria (government), Cape Town (parliament) and Bloemfontein (courts).',
  kz: 'Kazakhstan moved its capital from Almaty to Astana in 1997; Astana has since been renamed twice.',
  ar: 'Over a third of Argentines live in greater Buenos Aires.',
  id: 'Indonesia is building a new capital, Nusantara, on Borneo because Jakarta is sinking.',
  nz: 'Wellington is the world\'s southernmost national capital.',
  ie: 'Dublin\'s name comes from the Irish "Dubh Linn", meaning black pool.',
  mm: 'Myanmar\'s capital, Naypyidaw, was built in secret and unveiled in 2005; it is famous for its empty 20-lane roads.',
};
for (const [cc, list] of byCountry) {
  if (list.length < 10) continue;
  const c = CBY.get(cc)!;
  const main = list.filter(r => !r.sar);
  const sars = list.filter(r => r.sar);
  const crimeaForRu = cc === 'ru' ? cities.filter(r => r.crimea) : [];
  const [big, second] = popSort(main);
  const caps = main.filter(r => r.capital);
  const note = COUNTRY_NOTE[cc] ?? (
    second && second.pop > 0.85 * big.pop ? `${big.name} and ${second.name} are the biggest cities in ${cname(cc)}${caps.length === 1 && caps[0] !== big && caps[0] !== second ? `; the capital is ${caps[0].name}` : ''}.`
    : caps.length > 1 ? `${cname(cc).replace(/^the/, 'The')} has two capitals, ${caps.map(x => x.name).join(' and ')}; the biggest city is ${big.name}, with about ${fmt(big.pop)} people.`
    : caps.length && caps[0] !== big ? `${big.name} is the biggest city in ${cname(cc)}, with about ${fmt(big.pop)} people; the capital is ${caps[0].name}.`
    : `${big.name} is both the capital and the biggest city of ${cname(cc)}, with about ${fmt(big.pop)} people.`);
  addPrompt({
    id: `cities-in-${cc}`, text: `Name a city in ${cname(cc)}`, valid: main, lenient: [...sars, ...crimeaForRu],
    c: clamp(0.05 + 0.55 * (1 - c.fam) ** 1.2), note, homonym: g => g.cc === cc || (cc === 'cn' && (g.cc === 'hk' || g.cc === 'mo')),
  });
}

// ---- 2. Name a city in <state / province>
type SubCfg = { base: number; label: (a: string) => string; famous?: string[]; names?: Record<string, string> };
const SUB: Record<string, SubCfg> = {
  us: { base: 0.3, famous: ['Texas', 'California', 'Florida', 'New York', 'Alaska', 'Hawaii'], label: a => ({ Georgia: 'the US state of Georgia', Washington: 'Washington State', 'New York': 'New York State' }[a] ?? a) },
  ca: { base: 0.35, famous: ['Ontario', 'Quebec', 'British Columbia'], label: a => a === 'Quebec' ? 'the province of Quebec' : a },
  au: { base: 0.35, famous: ['New South Wales', 'Queensland'], label: a => ({ Victoria: 'the Australian state of Victoria', 'Northern Territory': "Australia's Northern Territory" }[a] ?? a) },
  gb: { base: 0.1, label: a => a },
  de: { base: 0.45, famous: ['Bavaria'], label: a => ({ 'Baden-Wurttemberg': 'Baden-Württemberg', 'Rheinland-Pfalz': 'Rhineland-Palatinate' }[a] ?? a) },
  es: { base: 0.45, label: a => ({ 'Castille and León': 'Castile and León', 'Castille-La Mancha': 'Castilla–La Mancha', Valencia: 'the Valencian Community', Madrid: 'the Community of Madrid' }[a] ?? a) },
  it: { base: 0.45, label: a => a },
  in: { base: 0.62, label: a => `the Indian state of ${a}` },
  cn: { base: 0.75, label: a => ['Inner Mongolia', 'Xinjiang', 'Tibet', 'Guangxi', 'Ningxia'].includes(a) ? `${a}, China` : `the Chinese province of ${a}` },
  br: { base: 0.65, label: a => ({ 'São Paulo': 'São Paulo state', 'Rio de Janeiro': 'Rio de Janeiro state' }[a] ?? `the Brazilian state of ${a}`) },
  mx: { base: 0.62, label: a => a === 'México' ? 'the State of Mexico' : `the Mexican state of ${a}` },
  za: { base: 0.55, label: a => ({ 'Eastern Cape': "South Africa's Eastern Cape", 'Western Cape': "South Africa's Western Cape", 'Northern Cape': "South Africa's Northern Cape", 'Free State': "South Africa's Free State", 'North West': "South Africa's North West province" }[a] ?? `the South African province of ${a}`) },
  ar: { base: 0.7, label: a => a === 'Buenos Aires' ? 'Buenos Aires province' : `the Argentine province of ${a}` },
  jp: { base: 0.5, label: a => a === 'Hokkaido' ? 'Hokkaido' : `${a} prefecture` },
  pk: { base: 0.62, label: a => `the Pakistani province of ${a}` },
  id: { base: 0.75, label: a => `the Indonesian province of ${a}` },
  ru: { base: 0.8, label: a => `the Russian region of ${a}` },
};
const SUB_NOTE: Record<string, string> = {
  'us|Texas': 'Houston is Texas\'s biggest city, but the capital is Austin — and Dallas–Fort Worth is the biggest metro area.',
  'us|California': 'Sacramento has been California\'s capital since 1854; LA, San Diego, San Jose and San Francisco are all bigger.',
  'us|Florida': 'Tallahassee was picked as Florida\'s capital in 1824 because it lay halfway between St Augustine and Pensacola.',
  'us|New York': 'Albany, not New York City, is the capital of New York State.',
  'us|Alaska': 'Juneau, Alaska\'s capital, cannot be reached by road from the rest of the state.',
  'gb|Scotland': 'Glasgow is Scotland\'s biggest city, but Edinburgh is the capital.',
  'gb|Wales': 'Cardiff only became the capital of Wales in 1955.',
  'gb|England': 'England has more than 50 places with city status, from London to tiny Wells (pop. about 12,000).',
  'ca|Ontario': 'Ontario holds almost 40% of Canadians, and both Toronto and the national capital, Ottawa.',
  'ca|Quebec': 'Montreal is the second-largest mainly French-speaking city in the world after Paris (or Kinshasa, by some counts).',
  'au|New South Wales': 'Sydney is the state capital and Australia\'s biggest city; Newcastle and Wollongong are next.',
  'de|Bavaria': 'Munich is Bavaria\'s capital; Nuremberg is its second city.',
  'in|Kerala': 'Kerala\'s capital Thiruvananthapuram was long known in English as Trivandrum.',
  // the generated note would be wrong: Natural Earth marks Tomakomai as Hokkaido's capital,
  // and its urban-area figures put Koblenz above Mainz
  'jp|Hokkaido': 'Sapporo, Hokkaido\'s capital and biggest city, hosted the 1972 Winter Olympics.',
  'de|Rheinland-Pfalz': 'Mainz is the capital and biggest city of Rhineland-Palatinate; Trier, founded by the Romans, claims to be Germany\'s oldest city.',
  'ca|British Columbia': 'Victoria, not Vancouver, is the capital of British Columbia.',
};
/**
 * Cities just outside a state that players will reasonably file under it — enclaves and
 * shared capitals. Lenient, never wrong. `cc|admin1` → city names in the same country.
 */
const SUB_LENIENT: Record<string, string[]> = {
  'in|Tamil Nadu': ['Puducherry'], // its own territory, but surrounded by Tamil Nadu
  'in|Haryana': ['Chandigarh'], // Haryana's (and Punjab's) capital, though a union territory
  'in|Andhra Pradesh': ['Hyderabad'], // the state's capital until 2014, shared until 2024
  'de|Lower Saxony': ['Bremen', 'Bremerhaven'], // the city-state of Bremen sits inside Lower Saxony
  'au|New South Wales': ['Canberra'], // the ACT is an enclave in New South Wales
  'pk|Punjab': ['Islamabad'], // a capital territory carved out of Punjab, beside Rawalpindi
  'cn|Guangdong': ['Hong Kong', 'Macau'], // separate SARs on Guangdong's coast
};
{
  const groupsA = new Map<string, Raw[]>();
  for (const r of cities) if (r.admin1 && SUB[r.cc] && !r.sar) {
    const k = `${r.cc}|${r.admin1}`;
    (groupsA.get(k) ?? groupsA.set(k, []).get(k)!).push(r);
  }
  for (const [k, list] of groupsA) {
    const [cc, a1] = k.split('|');
    const cfg = SUB[cc];
    if (list.length < 8 || popSort(list)[0].pop < 100000) continue;
    if (cc === 'ru') continue; // Russian region names are too obscure for a general quiz
    if (k === 'es|Madrid') continue; // a city-region: "Madrid" answers it, so there's no puzzle
    const label = cfg.label(a1);
    // "biggest city" means city proper in the US, Canada and Australia (GeoNames), the urban area elsewhere
    const notePop = (r: Raw) => (['us', 'ca', 'au'].includes(cc) && r.popGN ? r.popGN : r.pop);
    const [big, second] = [...list].sort((a, b) => notePop(b) - notePop(a));
    const caps = list.filter(r => r.admin1Capital);
    const capital = caps.length === 1 ? caps[0] : undefined;
    const close = second && notePop(second) > 0.85 * notePop(big);
    const note = SUB_NOTE[k] ?? (close
      ? `${big.name} and ${second.name} are the biggest cities in ${label}${capital && capital !== big && capital !== second ? `; the capital is ${capital.name}` : ''}.`
      : capital && capital !== big
      ? `${big.name} is the biggest city in ${label}, but the capital is ${capital.name}.`
      : capital ? `${capital.name} is both the capital and the biggest city of ${label}.`
        : `${big.name} is the biggest city in ${label}, with about ${fmt(notePop(big))} people.`);
    const c = clamp(cfg.base - (cfg.famous?.includes(a1) ? 0.12 : 0) + 0.06 * Math.min(1, 8 / list.length));
    const a1code = [...A1].find(([code, n]) => n === a1 && code.startsWith(cc + '.'))?.[0];
    const extra = cities.filter(r => r.cc === cc && SUB_LENIENT[k]?.includes(r.name) && !list.includes(r));
    if (SUB_LENIENT[k] && extra.length < SUB_LENIENT[k].length) console.log(`  SUB_LENIENT ${k}: only found ${extra.map(r => r.name).join(', ')}`);
    addPrompt({
      id: `cities-in-${cc}-${slug(a1)}`, text: `Name a city in ${label}`, valid: list, lenient: extra, c, note,
      homonym: g => g.cc === cc && `${g.cc}.${g.a1.toLowerCase()}` === a1code,
    });
  }
}

// ---- 3. population thresholds (fuzzy: ±25% of the threshold is lenient)
type PopCfg = { id: string; text: string; T: number; where: (r: Raw) => 'v' | 'l' | ''; c: number; note: string };
const inCont = (cont: string) => (r: Raw) => { const x = continentsOf(r); return x.valid.has(cont) ? 'v' : x.lenient.has(cont) ? 'l' : ''; };
const inCc = (cc: string) => (r: Raw) => (r.cc === cc ? 'v' : '') as 'v' | '';
const anywhere = () => 'v' as const;
const POPS: PopCfg[] = [
  { id: 'cities-pop-10m', text: 'Name a city with more than 10 million people', T: 10e6, where: anywhere, c: 0.3, note: 'In 1950 only New York and Tokyo had more than 10 million people; now over 30 urban areas do.' },
  { id: 'cities-pop-5m', text: 'Name a city with more than 5 million people', T: 5e6, where: anywhere, c: 0.3, note: 'More than half of the world\'s people now live in towns and cities — up from under a third in 1950.' },
  { id: 'cities-asia-10m', text: 'Name an Asian city with more than 10 million people', T: 10e6, where: inCont('Asia'), c: 0.35, note: 'Around two-thirds of the world\'s megacities are in Asia.' },
  { id: 'cities-asia-5m', text: 'Name an Asian city with more than 5 million people', T: 5e6, where: inCont('Asia'), c: 0.4, note: 'China alone has more cities of over 5 million people than Europe and the Americas combined.' },
  { id: 'cities-europe-1m', text: 'Name a European city with more than 1 million people', T: 1e6, where: inCont('Europe'), c: 0.35, note: 'Istanbul and Moscow are Europe\'s biggest cities; London is third.' },
  { id: 'cities-europe-2m', text: 'Name a European city with more than 2 million people', T: 2e6, where: inCont('Europe'), c: 0.4, note: 'Only around 15 European urban areas pass 2 million people.' },
  { id: 'cities-africa-2m', text: 'Name an African city with more than 2 million people', T: 2e6, where: inCont('Africa'), c: 0.5, note: 'Lagos and Kinshasa are among the fastest-growing big cities on Earth, each gaining over half a million people a year.' },
  { id: 'cities-africa-5m', text: 'Name an African city with more than 5 million people', T: 5e6, where: inCont('Africa'), c: 0.5, note: 'Cairo is Africa\'s biggest urban area, with more than 20 million people.' },
  { id: 'cities-south-america-2m', text: 'Name a South American city with more than 2 million people', T: 2e6, where: inCont('South America'), c: 0.45, note: 'South America is one of the most urbanised continents: over 80% of its people live in cities.' },
  { id: 'cities-south-america-5m', text: 'Name a South American city with more than 5 million people', T: 5e6, where: inCont('South America'), c: 0.45, note: 'Greater São Paulo, with over 20 million people, is the biggest urban area in the southern hemisphere.' },
  { id: 'cities-north-america-1m', text: 'Name a North American city with more than 1 million people', T: 1e6, where: inCont('North America'), c: 0.35, note: 'Mexico City, not New York, is North America\'s biggest city by most counts.' },
  { id: 'cities-north-america-5m', text: 'Name a North American city with more than 5 million people', T: 5e6, where: inCont('North America'), c: 0.4, note: 'Toronto is Canada\'s only urban area of more than 5 million people.' },
  { id: 'cities-au-500k', text: 'Name an Australian city with more than 500,000 people', T: 5e5, where: inCc('au'), c: 0.4, note: 'Australia has only five cities of over a million people; Gold Coast is the biggest that isn\'t a state capital.' },
  { id: 'cities-us-2m', text: 'Name a US city with more than 2 million people', T: 2e6, where: inCc('us'), c: 0.4, note: 'Only New York, Los Angeles, Chicago and Houston have more than 2 million people within their city limits; counting metro areas, many more do.' },
  { id: 'cities-in-5m', text: 'Name an Indian city with more than 5 million people', T: 5e6, where: inCc('in'), c: 0.5, note: 'India has more than 50 cities of over a million people.' },
  { id: 'cities-br-2m', text: 'Name a Brazilian city with more than 2 million people', T: 2e6, where: inCc('br'), c: 0.5, note: 'Brazil\'s biggest cities are on or near the coast; Brasília and Manaus are the big exceptions.' },
  { id: 'cities-ca-1m', text: 'Name a Canadian city with more than 1 million people', T: 1e6, where: inCc('ca'), c: 0.35, note: 'Canada has six metro areas of over a million people: Toronto, Montreal, Vancouver, Calgary, Edmonton and Ottawa–Gatineau.' },
  { id: 'cities-mx-1m', text: 'Name a Mexican city with more than 1 million people', T: 1e6, where: inCc('mx'), c: 0.5, note: 'Tijuana, on the US border, has grown from about 60,000 people in 1950 to over 2 million.' },
];
for (const p of POPS) {
  const valid: Raw[] = [], lenient: Raw[] = [];
  for (const r of cities) {
    const w = p.where(r);
    const wide = isPrimary(r) ? METRO[`${r.cc}|${r.name}`] ?? 0 : 0;
    if (!w || (r.pop < 0.75 * p.T && wide < p.T)) continue;
    if (w === 'v' && r.pop >= 1.25 * p.T) valid.push(r);
    else lenient.push(r);
  }
  addPrompt({ id: p.id, text: p.text, valid, lenient, c: p.c, note: p.note });
}

// ---- 4. Name a <continent> city beginning with <letter>
const firstLetters = (s: string) => new Set([norm(s)[0], fold(s).toLowerCase().replace(/[^a-z]/g, '')[0]].filter(Boolean));
const LETTER_PICK: Record<string, number> = { Europe: 7, Asia: 6, 'North America': 5, Africa: 5, 'South America': 5, Oceania: 3 };
const contOfCc = new Map(COUNTRIES.map(c => [c.id, c.continent]));
for (const [cont, k] of Object.entries(LETTER_PICK)) {
  const adj = CONTINENT_ADJ[cont];
  const options: { L: string; valid: Raw[]; lenient: Raw[]; score: number }[] = [];
  for (const L of 'abcdefghijklmnopqrstuvwxyz') {
    const valid: Raw[] = [], lenient: Raw[] = [];
    for (const r of cities) {
      const cs = continentsOf(r);
      if (!cs.valid.has(cont) && !cs.lenient.has(cont)) continue;
      const nameHit = firstLetters(r.name).has(L);
      const aliasHit = [...r.aliases].some(a => firstLetters(a).has(L));
      if (nameHit && cs.valid.has(cont)) valid.push(r);
      else if (nameHit || aliasHit) lenient.push(r);
    }
    if (valid.length < 10) continue;
    const top = famSort(valid).slice(0, 3).map(r => famOf.get(r)!);
    options.push({ L, valid, lenient, score: top.reduce((a, b) => a + b, 0) / 3 });
  }
  // the k letters with the best-known answers, skipping the most crowded (S, B, M are too easy)
  const picked = options.sort((a, b) => b.score - a.score).slice(0, k);
  for (const o of picked) {
    const U = o.L.toUpperCase();
    const f = famSort(o.valid);
    addPrompt({
      id: `cities-${slug(cont)}-letter-${o.L}`,
      text: cont === 'Oceania' ? `Name a city in Oceania beginning with ${U}` : `Name ${/^(Asian|African)/.test(adj) ? 'an' : 'a'} ${adj} city beginning with ${U}`,
      valid: o.valid, lenient: o.lenient, c: 0.3 + 0.2 * (1 - o.score),
      note: `${o.valid.length} cities in ${cont} on our map begin with ${U}, from ${f[0].name} to ${f[f.length - 1].name}.`,
      homonym: g => contOfCc.get(g.cc) === cont && firstLetters(g.name).has(o.L),
    });
  }
}
for (const L of ['q', 'x', 'z', 'y', 'u']) {
  const valid = cities.filter(r => firstLetters(r.name).has(L));
  const lenient = cities.filter(r => !valid.includes(r) && [...r.aliases].some(a => firstLetters(a).has(L)));
  const f = famSort(valid);
  addPrompt({
    id: `cities-letter-${L}`, text: `Name a city beginning with ${L.toUpperCase()}`, valid, lenient, c: 0.35,
    note: `Only ${valid.length} cities on our map begin with ${L.toUpperCase()}; the best known is probably ${f[0].name}, the least known perhaps ${f[f.length - 1].name}.`,
    homonym: g => firstLetters(g.name).has(L),
  });
}

// ---- 5. Name a city in <country> that isn't the capital
const NOT_CAP: Record<string, string> = {
  fr: 'Marseille is France\'s second city and its oldest, founded by Greek settlers around 600 BC.',
  it: 'Milan is Italy\'s richest city and its financial capital; Rome only became capital in 1871.',
  es: 'Barcelona, Spain\'s second city, is the capital of Catalonia.',
  de: 'Hamburg is Germany\'s second city and has more bridges than Venice and Amsterdam combined.',
  gb: 'Birmingham and Manchester both claim to be Britain\'s "second city".',
  jp: 'Kyoto was Japan\'s capital for over a thousand years, until 1868.',
  tr: 'Istanbul is not the capital of Türkiye: Ankara is.',
  au: 'Sydney and Melbourne are not the capital of Australia: Canberra is.',
  ca: 'Toronto and Montreal are not the capital of Canada: Ottawa is.',
  br: 'Rio de Janeiro was Brazil\'s capital until 1960.',
  ng: 'Lagos was Nigeria\'s capital until 1991.',
  pk: 'Karachi was Pakistan\'s capital until 1959.',
  ch: 'Switzerland has no official capital; Bern is the "federal city".',
  nz: 'Auckland was New Zealand\'s capital until 1865, when Wellington took over.',
  eg: 'Alexandria was Egypt\'s capital for almost a thousand years, from Alexander the Great to the Arab conquest.',
  gr: 'Thessaloniki is Greece\'s second city and was founded in 315 BC.',
};
for (const [cc, note] of Object.entries(NOT_CAP)) {
  const list = (byCountry.get(cc) ?? []).filter(r => !r.sar);
  const caps = list.filter(r => r.capital);
  if (!caps.length) { skipped.push(`not-capital ${cc} (no capital found)`); continue; }
  // Bern is only the "federal city" (see the note), so it isn't wrong for Switzerland
  const lenient = cc === 'in' ? list.filter(r => r.name === 'Delhi') : cc === 'ch' ? caps : [];
  const valid = list.filter(r => !r.capital && !lenient.includes(r));
  const capNames = caps.map(r => r.name).join(' and ');
  addPrompt({
    id: `cities-in-${cc}-not-capital`, text: `Name a city in ${cname(cc)} that isn't the capital`, valid, lenient,
    c: 0.12 + 0.3 * (1 - CBY.get(cc)!.fam), note: note.includes(capNames) ? note : note, exclude: new Set(caps),
    homonym: g => g.cc === cc && !caps.some(cap => norm(g.name) === norm(cap.name) && km(g, cap) < 30),
  });
}

// ================================================================ output

const inPrompt = new Set(prompts.flatMap(p => [...p.valid, ...(p.lenient ?? [])]));
const places: Place[] = popSort(cities)
  .filter(r => inPrompt.has(keyOf.get(r)!) || r.pop >= 50000)
  .sort((a, b) => a.cc.localeCompare(b.cc) || b.pop - a.pop)
  .map(r => ({
    key: keyOf.get(r)!, kind: 'city' as const, name: r.name, aliases: [...r.aliases].sort(),
    countries: [r.cc], lat: Math.round(r.lat * 100) / 100, lon: Math.round(r.lon * 100) / 100, fam: famOf.get(r)!,
    props: { pop: Math.round(r.pop), capital: r.capital, admin1: r.admin1 },
  }));
writeFileSync(OUT, JSON.stringify({
  sources: 'Natural Earth 1:10m populated places (public domain); GeoNames cities1000 and admin1 codes (CC BY 4.0) for states/provinces, a second population figure and same-name towns',
  places, prompts,
}) + '\n');

// ================================================================ checks

const keys = new Set<string>();
const errors: string[] = [];
for (const p of places) { if (keys.has(p.key)) errors.push(`duplicate key ${p.key}`); keys.add(p.key); }
const ids = new Set<string>();
for (const p of prompts) {
  if (ids.has(p.id)) errors.push(`duplicate prompt id ${p.id}`);
  ids.add(p.id);
  for (const k of [...p.valid, ...(p.lenient ?? [])]) if (!keys.has(k)) errors.push(`${p.id}: missing ${k}`);
  const v = new Set(p.valid);
  for (const k of p.lenient ?? []) if (v.has(k)) errors.push(`${p.id}: ${k} in valid and lenient`);
  if (new Set(p.valid).size !== p.valid.length) errors.push(`${p.id}: duplicate in valid`);
  if (!/^Name (a|an|one of) /.test(p.text) || /\.$/.test(p.text)) errors.push(`${p.id}: bad text "${p.text}"`);
}
// same normalised name/alias for two cities in one country
const collisions: string[] = [];
{
  const m = new Map<string, Place[]>();
  for (const p of places) for (const n of new Set([p.name, ...p.aliases].map(norm))) {
    const k = `${p.countries[0]}|${n}`;
    (m.get(k) ?? m.set(k, []).get(k)!).push(p);
  }
  for (const [k, ps] of m) if (ps.length > 1)
    collisions.push(`${k}: ${ps.map(p => `${p.name} (${p.props!.admin1}, pop ${fmt(+p.props!.pop)}, ${p.lat},${p.lon})`).join(' / ')}`);
}

// ================================================================ report

const byKey = new Map(places.map(p => [p.key, p]));
console.log(`\nplaces ${places.length}, prompts ${prompts.length}, ${(statSync(OUT).size / 1e6).toFixed(2)} MB`);
console.log(`errors: ${errors.length ? '\n  ' + errors.slice(0, 30).join('\n  ') : 'none'}`);
console.log(`\nsame-name cities in one country (${collisions.length}):\n  ${collisions.join('\n  ')}`);
console.log(`\nskipped prompts: ${skipped.join(', ')}`);
if (VERBOSE) {
  console.log('\nproblems fixed / noted:\n  ' + problems.join('\n  '));
  console.log('\naliases from GeoNames names:\n  ' + gnAliasLog.join('\n  '));
  const top = [...places].sort((a, b) => b.fam - a.fam);
  console.log('\ntop 40 fam: ' + top.slice(0, 40).map(p => `${p.name} ${p.fam}`).join(', '));
  console.log('\nranks 100-160: ' + top.slice(100, 160).map(p => `${p.name}/${p.countries[0]} ${p.fam}`).join(', '));
  console.log('\nranks 400-440: ' + top.slice(400, 440).map(p => `${p.name}/${p.countries[0]} ${p.fam}`).join(', '));
  console.log('\nranks 1500-1530: ' + top.slice(1500, 1530).map(p => `${p.name}/${p.countries[0]} ${p.fam}`).join(', '));
  const low = top.filter((_, i) => i % 300 === 7).slice(-12);
  console.log('\nlow sample: ' + low.map(p => `${p.name}/${p.countries[0]} pop ${p.props!.pop} ${p.fam}`).join(', '));
  const show = (id: string) => {
    const p = prompts.find(x => x.id === id);
    if (!p) return console.log(`(no ${id})`);
    const f = (k: string) => `${byKey.get(k)!.name} ${byKey.get(k)!.fam}`;
    console.log(`\n${p.text}  [c ${p.c}] valid ${p.valid.length}, lenient ${p.lenient?.length ?? 0}\n  top: ${p.valid.slice(0, 3).map(f).join(', ')}\n  rarest: ${p.valid.slice(-3).map(f).join(', ')}\n  lenient: ${(p.lenient ?? []).slice(0, 12).map(f).join(', ')}\n  note: ${p.note}`);
  };
  for (const id of process.argv.filter(a => a.startsWith('cities-'))) show(id);
  const fam: Record<string, number> = {};
  for (const p of prompts) fam[p.id.replace(/-[a-z0-9]+$/, '')] = (fam[p.id.replace(/-[a-z0-9]+$/, '')] ?? 0) + 1;
}
