// Editorial edits to the prompt bank, from the December 2026 audit (docs/questions-research.md).
// Checked by scratch/check-bank-edits.ts.
//
// Apply these AFTER buildBank(), in this order: DROP, FIX, REWORD. REWORD must not reach the
// step in buildBank that accepts any city named in a prompt, or "a city in Germany other than
// Berlin" would start accepting Berlin.

/** Prompt ids to remove from the bank. */
export const DROP: string[] = [
  // Hard and hostile: most UK adults could not name one answer in 25 seconds. (18 is all the 170 floor allows; see DROP_NEXT.)
  'nbr-gn', 'place-cities-in-br-goias', 'place-cities-in-br-maranhao', 'place-cities-in-br-mato-grosso',
  'place-cities-in-br-mato-grosso-do-sul', 'place-cities-in-cn-anhui', 'place-cities-in-cn-jiangxi',
  'place-cities-in-cn-hebei', 'place-cities-in-cn-jilin', 'place-ch-half-cantons', 'place-be-walloon',
  'place-jp-chugoku', 'place-ng-borders-cameroon', 'place-river-trib-ganges', 'place-river-in-kz',
  'place-volcano-in-cl', 'river-tisza', 'river-amu-darya',

  // Medium: hostile, near-duplicate or too few answers. (26 is all the 170 floor allows.)
  'nbr-cf', 'nbr-bf', 'cap-nbr-ml', 'cap-nbr-mz', 'cap-nbr-bw', 'cap-nbr-zw', 'pop-under-5000000-Oceania',
  'club-mercosur', 'place-cities-in-cf', 'place-cities-in-lr', 'place-cities-in-rw', 'place-cities-in-kg',
  'place-cities-in-bf', 'place-cities-in-az', 'range-pamirs', 'range-tian-shan', 'range-dinaric-alps', 'lake-chad',
  'lake-tanganyika', 'sea-coral', 'place-volcano-in-jp', 'place-river-in-ro', 'place-river-in-pe',
  'place-cities-oceania-letter-m', 'place-island-japan-main', 'place-de-no-border',

  // Regions: vague borders ("Central Europe") or a near-copy of another prompt.
  'island-oceania', 'region-europe-central', 'region-africa-central',

  // Capitals: letter-by-letter and neighbour-by-neighbour clones; the best of each run is kept.
  'ctry-cap-start-c', 'ctry-cap-start-d', 'ctry-cap-start-k', 'ctry-cap-start-l', 'ctry-cap-start-n',
  'ctry-cap-start-p', 'ctry-cap-start-r', 'ctry-cap-start-t', 'cap-start-d', 'cap-start-r', 'cap-nbr-af',
  'cap-nbr-hu', 'cap-nbr-iq', 'cap-nbr-ir', 'cap-nbr-pe', 'cap-nbr-rs', 'cap-of-start-k', 'cap-of-start-l',
  'cap-of-start-n', 'cap-region-europe-central',

  // Numbers: 75 size and population lines that play as the same question. The 34 with the clearest reference point stay.
  'area-over-100000-Europe', 'area-over-100000-North America', 'area-over-1000000-Africa', 'area-over-2000000',
  'area-over-300000-Europe', 'area-over-300000-South America', 'area-under-10000', 'area-vs-af', 'area-vs-bg',
  'area-vs-cl', 'area-vs-et', 'area-vs-iq', 'area-vs-it', 'area-vs-mm', 'area-vs-pk', 'area-vs-pl', 'area-vs-ro',
  'area-vs-tr', 'area-vs-tz', 'pop-over-100000000-Asia', 'pop-over-30000000-Europe', 'pop-over-50000000-Africa',
  'pop-vs-af', 'pop-vs-be', 'pop-vs-cz', 'pop-vs-gh', 'pop-vs-gr', 'pop-vs-iq', 'pop-vs-ir', 'pop-vs-jm',
  'pop-vs-mg', 'pop-vs-mm', 'pop-vs-ph', 'pop-vs-pl', 'pop-vs-ro', 'pop-vs-se', 'pop-vs-th', 'pop-vs-tr',
  'pop-vs-ua', 'pop-vs-vn',

  // Spelling: letter-counting and overlapping endings. Players search the alphabet, not the map.
  'has-c', 'has-g', 'has-h', 'has-p', 'has-y', 'len-7', 'len-8', 'len-10', 'len-11', 'end-nia', 'cont-asia-end-a',
  'cont-asia-end-ia', 'cont-asia-end-an', 'cont-europe-end-a', 'cont-north-america-end-a', 'cont-africa-end-o',
  'has-land', 'same-ends',

  // Culture: continent cuts of a list we already ask whole, or lists with little spread.
  'club-commonwealth-north-america', 'club-commonwealth-oceania', 'club-commonwealth-asia',
  'lang-english-north-america', 'lang-english-oceania', 'lang-english-asia', 'lang-arabic-asia',
  'lang-spanish-north-america', 'lang-spanish-south-america', 'lang-french-europe', 'lang-italian', 'cur-shilling',

  // Physical: nested thresholds, overlaps with a better prompt, or an obvious answer the rules turn down.
  'place-mountain-7000', 'place-range-north-america', 'place-river-over-4000', 'place-river-capital-europe',
  'place-river-north-america', 'place-river-in-at', 'place-river-in-cz', 'place-river-in-co', 'place-river-in-pl',
  'place-mountain-in-cn', 'place-mountain-in-np', 'place-mountain-north-america', 'place-island-north-america',
  'place-island-100000', 'place-lake-10000', 'place-river-into-pacific', 'place-river-into-gulf-of-mexico',
  'place-sea-part-of-indian', 'peak-over-5000', 'peak-over-6000', 'sea-east-china', 'sea-arabian',

  // Cities: the plain version where an "other than the capital" twin exists, nested sizes, and thin lists.
  'place-cities-in-au', 'place-cities-in-br', 'place-cities-in-ca', 'place-cities-in-ch', 'place-cities-in-de',
  'place-cities-in-eg', 'place-cities-in-es', 'place-cities-in-fr', 'place-cities-in-gb', 'place-cities-in-gr',
  'place-cities-in-it', 'place-cities-in-jp', 'place-cities-in-ng', 'place-cities-in-nz', 'place-cities-in-pk',
  'place-cities-in-tr', 'place-cities-in-mg', 'place-cities-in-mn', 'place-cities-in-sn', 'place-cities-in-sv',
  'place-cities-in-by', 'place-cities-in-kp', 'place-cities-in-au-western-australia', 'place-cities-pop-5m',
  'place-cities-europe-2m', 'place-cities-asia-5m', 'place-cities-north-america-5m', 'place-cities-south-america-5m',
  'place-cities-in-5m', 'place-cities-mx-1m', 'place-cities-br-2m', 'place-cities-ca-1m', 'place-cities-au-500k',

  // States: the same list twice (with and without territories), or too small.
  'place-ca-provinces', 'place-au-states', 'place-fr-metropolitan', 'place-au-borders-sa',
];

/**
 * Also hostile, but kept for now: dropping them would take the hard tier under 170.
 * Move these into DROP as new hard prompts land.
 */
export const DROP_NEXT: string[] = [
  'river-drava', 'river-sava', 'place-river-into-caribbean', 'place-river-into-arabian-sea', 'place-river-punjab',
  'place-river-trib-amazon', 'place-mountain-in-pe', 'place-mountain-in-ca', 'place-mountain-range-karakoram',
  'place-waterfall-asia', 'place-waterfall-oceania', 'place-volcano-central-america', 'place-island-in-lake',
  'place-ar-atlantic', 'place-be-flemish', 'place-jp-kanto', 'place-jp-tohoku', 'place-pl-all',
  'place-in-borders-assam', 'place-in-borders-bangladesh', 'place-in-borders-karnataka',
  'place-in-borders-madhya-pradesh', 'place-in-borders-maharashtra', 'place-in-borders-nepal',
  'place-in-borders-uttar-pradesh', 'place-cities-in-br-ceara', 'place-cities-in-br-para',
  'place-cities-in-br-pernambuco', 'place-cities-in-cn-gansu', 'place-cities-in-cn-heilongjiang',
  'place-cities-in-cn-inner-mongolia', 'place-cities-in-cn-shanxi', 'place-cities-in-cn-henan',
  'place-cities-in-cn-hunan', 'place-cities-in-in-haryana', 'place-cities-in-in-madhya-pradesh',
  'place-cities-in-in-andhra-pradesh', 'place-cities-in-mx-sonora', 'place-cities-in-mx-tamaulipas',
  'place-cities-in-mx-chihuahua', 'place-cities-in-bi', 'place-cities-in-pk-khyber-pakhtunkhwa',
  'place-cities-in-id-central-java', 'place-mx-landlocked',
];

/** Prompt id to its new text. */
export const REWORD: Record<string, string> = {
  // Naming the capital to avoid is quicker to read than "that isn't the capital".
  'place-cities-in-au-not-capital': 'Name a city in Australia other than Canberra',
  'place-cities-in-br-not-capital': 'Name a city in Brazil other than Brasília',
  'place-cities-in-ca-not-capital': 'Name a city in Canada other than Ottawa',
  'place-cities-in-ch-not-capital': 'Name a city in Switzerland other than Bern',
  'place-cities-in-de-not-capital': 'Name a city in Germany other than Berlin',
  'place-cities-in-eg-not-capital': 'Name a city in Egypt other than Cairo',
  'place-cities-in-es-not-capital': 'Name a city in Spain other than Madrid',
  'place-cities-in-fr-not-capital': 'Name a city in France other than Paris',
  'place-cities-in-gr-not-capital': 'Name a city in Greece other than Athens',
  'place-cities-in-it-not-capital': 'Name a city in Italy other than Rome',
  'place-cities-in-jp-not-capital': 'Name a city in Japan other than Tokyo',
  'place-cities-in-ng-not-capital': 'Name a city in Nigeria other than Abuja',
  'place-cities-in-nz-not-capital': 'Name a city in New Zealand other than Wellington',
  'place-cities-in-pk-not-capital': 'Name a city in Pakistan other than Islamabad',
  'place-cities-in-tr-not-capital': 'Name a city in Türkiye other than Ankara',

  // The data takes towns as well as cities, so say so: UK players argue about city status.
  'place-cities-in-gb-not-capital': 'Name a UK town or city other than London',
  'place-cities-in-gb-england': 'Name a town or city in England',
  'place-cities-in-gb-scotland': 'Name a town or city in Scotland',
  'place-cities-in-gb-wales': 'Name a town or city in Wales',
  'place-cities-in-gb-northern-ireland': 'Name a town or city in Northern Ireland',
  'place-cities-in-ie': 'Name a town or city in the Republic of Ireland',

  // Place first, country second. Where the province is a blank to most UK players, one true clue that is not itself an answer.
  'place-cities-in-br-amazonas': 'Name a city in Amazonas, Brazil',
  'place-cities-in-br-bahia': 'Name a city in Bahia, Brazil',
  'place-cities-in-br-ceara': 'Name a city in Ceará, Brazil',
  'place-cities-in-br-minas-gerais': 'Name a city in Minas Gerais, Brazil',
  'place-cities-in-br-para': 'Name a city in Pará, Brazil',
  'place-cities-in-br-parana': 'Name a city in Paraná, Brazil',
  'place-cities-in-br-pernambuco': 'Name a city in Pernambuco, Brazil',
  'place-cities-in-br-rio-de-janeiro': 'Name a city in Rio de Janeiro state, Brazil',
  'place-cities-in-br-rio-grande-do-sul': 'Name a city in Rio Grande do Sul, Brazil',
  'place-cities-in-br-santa-catarina': 'Name a city in Santa Catarina, Brazil',
  'place-cities-in-br-sao-paulo': 'Name a city in São Paulo state, Brazil',
  'place-cities-in-cn-fujian': 'Name a city in Fujian, China (facing Taiwan)',
  'place-cities-in-cn-gansu': 'Name a city in Gansu, China (on the old Silk Road)',
  'place-cities-in-cn-guangdong': 'Name a city in Guangdong, China (the south coast)',
  'place-cities-in-cn-heilongjiang': 'Name a city in Heilongjiang, China (the far north-east)',
  'place-cities-in-cn-henan': 'Name a city in Henan, China',
  'place-cities-in-cn-hubei': 'Name a city in Hubei, China',
  'place-cities-in-cn-hunan': 'Name a city in Hunan, China',
  'place-cities-in-cn-jiangsu': 'Name a city in Jiangsu, China (on the lower Yangtze)',
  'place-cities-in-cn-liaoning': 'Name a city in Liaoning, China',
  'place-cities-in-cn-shaanxi': 'Name a city in Shaanxi, China (home of the Terracotta Army)',
  'place-cities-in-cn-shandong': 'Name a city in Shandong, China (home of Confucius)',
  'place-cities-in-cn-shanxi': 'Name a city in Shanxi, China',
  'place-cities-in-cn-sichuan': 'Name a city in Sichuan, China (panda country)',
  'place-cities-in-cn-xinjiang': 'Name a city in Xinjiang, China (the far north-west)',
  'place-cities-in-cn-yunnan': 'Name a city in Yunnan, China (bordering Vietnam, Laos and Myanmar)',
  'place-cities-in-cn-zhejiang': 'Name a city in Zhejiang, China',
  'place-cities-in-id-central-java': 'Name a city in Central Java, Indonesia',
  'place-cities-in-id-east-java': 'Name a city in East Java, Indonesia',
  'place-cities-in-in-andhra-pradesh': 'Name a city in Andhra Pradesh, India',
  'place-cities-in-in-gujarat': 'Name a city in Gujarat, India',
  'place-cities-in-in-haryana': 'Name a city in Haryana, India',
  'place-cities-in-in-karnataka': 'Name a city in Karnataka, India',
  'place-cities-in-in-madhya-pradesh': 'Name a city in Madhya Pradesh, India',
  'place-cities-in-in-maharashtra': 'Name a city in Maharashtra, India',
  'place-cities-in-in-rajasthan': 'Name a city in Rajasthan, India',
  'place-cities-in-in-tamil-nadu': 'Name a city in Tamil Nadu, India',
  'place-cities-in-in-uttar-pradesh': 'Name a city in Uttar Pradesh, India (home of the Taj Mahal)',
  'place-cities-in-in-west-bengal': 'Name a city in West Bengal, India',
  'place-cities-in-mx-chihuahua': 'Name a city in Chihuahua, Mexico',
  'place-cities-in-mx-sonora': 'Name a city in Sonora, Mexico',
  'place-cities-in-mx-tamaulipas': 'Name a city in Tamaulipas, Mexico',
  'place-cities-in-mx-veracruz': 'Name a city in Veracruz, Mexico',
  'place-cities-in-pk-khyber-pakhtunkhwa': 'Name a city in Khyber Pakhtunkhwa, Pakistan',
  'place-cities-in-pk-punjab': 'Name a city in Punjab, Pakistan',
  'place-cities-in-us-georgia': 'Name a city in Georgia, the US state',
  'place-cities-in-au-queensland': 'Name a city in Queensland, Australia',
  'place-cities-in-au-new-south-wales': 'Name a city in New South Wales, Australia',
  'place-cities-in-au-victoria': 'Name a city in Victoria, Australia',
  'place-cities-in-ar-cordoba': 'Name a city in Córdoba province, Argentina',
  'place-cities-in-ar-buenos-aires': 'Name a city in Buenos Aires province, Argentina',
  'place-cities-in-ca-quebec': 'Name a city in Quebec, Canada',
  'place-cities-in-ca-ontario': 'Name a city in Ontario, Canada',
  'place-cities-in-ca-british-columbia': 'Name a city in British Columbia, Canada',
  'place-cities-in-jp-hokkaido': "Name a city on Hokkaido, Japan's northern island",
  'place-cities-in-it-apulia': 'Name a city in Apulia (Puglia), the heel of Italy',
  'place-cities-in-it-campania': 'Name a city in Campania, Italy (the region around Vesuvius)',
  'place-cities-in-it-emilia-romagna': 'Name a city in Emilia-Romagna, Italy',
  'place-cities-in-it-lombardy': 'Name a city in Lombardy, Italy',
  'place-cities-in-de-hesse': 'Name a city in Hesse, Germany',
  'place-cities-in-de-lower-saxony': 'Name a city in Lower Saxony, Germany',
  'place-cities-in-de-baden-wurttemberg': "Name a city in Baden-Württemberg, Germany's south-west",
  'place-cities-in-de-rheinland-pfalz': 'Name a city in Rhineland-Palatinate, Germany',
  'place-cities-in-de-north-rhine-westphalia': 'Name a city in North Rhine-Westphalia, Germany',
  'place-cities-in-es-castille-and-leon': 'Name a city in Castile and León, Spain',
  'place-cities-in-es-andalusia': 'Name a city in Andalusia, Spain',
  'place-cities-in-es-catalonia': 'Name a city in Catalonia, Spain',
  'place-cities-in-es-valencia': 'Name a city in the Valencian Community, Spain',

  // A bare number means nothing in 25 seconds; a comparison does. (UK 243,000 km², Belgium 30,700, Greater London 1,570.)
  'area-over-1000000': 'Name a country bigger than 1 million km² (about four UKs)',
  'area-over-3000000': 'Name a country bigger than 3 million km² (about 12 UKs)',
  'area-over-5000000': 'Name a country bigger than 5 million km² (about 20 UKs)',
  'area-over-1000000-Asia': 'Name an Asian country bigger than 1 million km² (about four UKs)',
  'area-over-100000-South America': 'Name a South American country bigger than 100,000 km² (under half a UK)',
  'area-under-1000': 'Name a country smaller than 1,000 km² (about two-thirds of Greater London)',
  'area-under-30000': 'Name a country smaller than 30,000 km² (roughly the size of Belgium)',
  'area-vs-gb': 'Name a European country bigger than the UK',
  'area-vs-gr': 'Name a European country bigger than Greece',
  'area-vs-no': 'Name a European country bigger than Norway',
  'area-vs-eg': 'Name an African country bigger than Egypt',
  'area-vs-ng': 'Name an African country bigger than Nigeria',
  'area-vs-th': 'Name an Asian country bigger than Thailand',
  'area-vs-jm': 'Name a North American country bigger than Jamaica',

  // The picture first, the ruling second and shorter. Every ruling is kept.
  'flag-animal': 'Name a country with an animal on its flag (mythical beasts and coats of arms count)',
  'flag-bird': 'Name a country with a bird on its flag (coats of arms count)',
  'flag-building': 'Name a country with a building on its flag, such as a temple, castle or tower',
  'flag-canton': 'Name a country whose flag has a separate box in the top corner by the flagpole',
  'flag-circle': "Name a country with a circle on its flag (a sun with rays doesn't count)",
  'flag-crescent': 'Name a country with a crescent moon on its flag',
  'flag-crescent-and-star': 'Name a country with a crescent moon and a star on its flag',
  'flag-crescent-no-star': 'Name a country with a crescent moon but no star on its flag',
  'flag-cross': 'Name a country with a cross on its flag (Union Jacks and coats of arms count)',
  'flag-crown': 'Name a country with a crown on its flag',
  'flag-diagonal': 'Name a country with a diagonal stripe on its flag',
  'flag-green-yellow-red': 'Name a country with green, yellow and red all on its flag',
  'flag-hoist-triangle': 'Name a country whose flag has a triangle on the flagpole side',
  'flag-horizontal-tricolour': 'Name a country whose flag is three horizontal stripes in three colours (emblems allowed)',
  'flag-vertical-tricolour': 'Name a country whose flag is three upright stripes in three colours (emblems allowed)',
  'flag-no-red': 'Name a country with no red anywhere on its flag',
  'flag-nordic-cross': 'Name a country with an off-centre Nordic cross on its flag',
  'flag-one-star': "Name a country with exactly one star on its flag (a sun doesn't count)",
  'flag-orange': 'Name a country with orange on its flag',
  'flag-plant': 'Name a country with a tree, leaf or other plant on its flag (coats of arms count)',
  'flag-red-cross': 'Name a country with a red cross on its flag (a Union Jack counts)',
  'flag-red-white': 'Name a country whose flag is only red and white',
  'flag-red-white-blue': 'Name a country whose flag is only red, white and blue',
  'flag-star': "Name a country with at least one star on its flag (a sun doesn't count)",
  'flag-sun': 'Name a country with a sun on its flag',
  'flag-text': 'Name a country with writing on its flag (coats of arms count)',
  'flag-two-colours': 'Name a country whose flag has exactly two colours (coats of arms count)',
  'flag-union-jack': 'Name a country with the Union Jack on its flag',
  'flag-weapon': 'Name a country with a weapon on its flag (coats of arms count)',

  // Shorter, or an ambiguity closed.
  'sea-adriatic': 'Name a country on the Adriatic Sea',
  'sea-baltic': 'Name a country on the Baltic Sea',
  'sea-black': 'Name a country on the Black Sea',
  'sea-caribbean': 'Name a country on the Caribbean Sea',
  'sea-caspian': 'Name a country on the Caspian Sea',
  'sea-japan': 'Name a country on the Sea of Japan',
  'sea-mediterranean': 'Name a country on the Mediterranean',
  'sea-north': 'Name a country on the North Sea',
  'sea-red': 'Name a country on the Red Sea',
  'sea-south-china': 'Name a country on the South China Sea',
  'bay-bengal': 'Name a country on the Bay of Bengal',
  'gulf-guinea': 'Name a country on the Gulf of Guinea',
  'gulf-persian': 'Name a country on the Persian Gulf',
  'ocean-arctic': 'Name a country on the Arctic Ocean',
  'ocean-indian': 'Name a country on the Indian Ocean',
  'coast-africa-atlantic': 'Name an African country on the Atlantic',
  'coast-americas-pacific': 'Name a country in the Americas on the Pacific',
  'forest-amazon': 'Name a country with a piece of the Amazon rainforest',
  'forest-congo': 'Name a country with a piece of the Congo rainforest',
  'desert-sahara': 'Name a country with a piece of the Sahara',
  'desert-syrian': 'Name a country with a piece of the Syrian Desert',
  'desert-rub-al-khali': "Name a country with a piece of Arabia's Empty Quarter desert",
  'range-alps': 'Name a country with a slice of the Alps',
  'range-andes': 'Name a country with a slice of the Andes',
  'range-himalayas': 'Name a country with a slice of the Himalayas',
  'range-carpathians': 'Name a country with a slice of the Carpathians',
  'range-caucasus': 'Name a country with a slice of the Caucasus Mountains',
  'range-altai': 'Name a country with a slice of the Altai Mountains',
  'line-equator': 'Name a country on the Equator',
  'line-prime-meridian': 'Name a country on the Greenwich Meridian',
  'line-tropic-cancer': 'Name a country on the Tropic of Cancer',
  'line-tropic-capricorn': 'Name a country on the Tropic of Capricorn',
  'line-arctic-circle': 'Name a country that reaches inside the Arctic Circle',
  'peak-over-4000': 'Name a country with a mountain over 4,000 m',
  'peak-over-7000': 'Name a country with a mountain over 7,000 m',
  'place-river-endorheic': "Name a river that never reaches an ocean (the Caspian doesn't count as one)",
  'place-river-many-countries': 'Name a river that flows through four or more countries',
  'place-mountain-country-top': "Name any country's highest mountain",
  'place-lake-reservoir': 'Name a reservoir or other man-made lake',
  'place-desert-cold': 'Name a cold desert, where winters freeze',
  'place-range-uk': 'Name a range of hills or mountains in the UK',
  'place-range-border': 'Name a mountain range on a border between countries',
  'place-river-border': 'Name a river that forms a border between countries',
  'place-river-punjab': "Name one of the Punjab's famous five rivers",

  // Drop the officialese; say what the thing is.
  'place-us-gulf': 'Name a US state on the Gulf of Mexico',
  'place-us-northeast': 'Name a US state in the Northeast',
  'place-us-south': 'Name a US state in the South',
  'place-us-west': 'Name a US state in the West',
  'place-us-olympics': 'Name a US state that has hosted an Olympics, summer or winter',
  'place-us-rockies': 'Name a US state with a slice of the Rocky Mountains',
  'place-us-atlantic': 'Name a US state on the Atlantic',
  'place-us-pacific': 'Name a US state on the Pacific',
  'place-us-landlocked': 'Name a US state with no sea coast',
  'place-pl-all': 'Name a Polish province (voivodeship)',
  'place-cn-provinces': 'Name a province of China',
  'place-de-all': "Name one of Germany's 16 states",
  'place-de-coast': 'Name a German state on the sea',
  'place-de-former-east': 'Name a German state that used to be in East Germany',
  'place-de-elbe': 'Name a German state on the River Elbe',
  'place-es-all': 'Name a region of Spain (an autonomous community)',
  'place-es-language': 'Name a Spanish region with an official language besides Spanish',
  'place-es-landlocked': 'Name a Spanish region with no coast',
  'place-it-special': "Name one of Italy's five autonomous regions",
  'place-it-landlocked': 'Name an Italian region with no coast',
  'place-ie-landlocked': 'Name an Irish county with no coast, north or south of the border',
  'place-ie-all': 'Name a county in Ireland, north or south',
  'place-ie-connacht': 'Name a county in Connacht, the west of Ireland',
  'place-ie-munster': 'Name a county in Munster, the south of Ireland',
  'place-ie-leinster': 'Name a county in Leinster, the east of Ireland',
  'place-ie-ulster': 'Name a county in Ulster (all nine count)',
  'place-fr-overseas': "Name one of France's five overseas regions",
  'place-en-shire': 'Name an English county ending in "-shire"',
  'place-new-names': 'Name a state, province or territory starting with "New"',
  'place-in-pradesh': 'Name an Indian state ending in "Pradesh"',
  'place-in-seven-sisters': "Name one of India's north-eastern 'Seven Sister' states",
  'place-ar-patagonia': 'Name a province in Argentine Patagonia',
  'place-br-northeast': "Name a state in Brazil's north-east",
  'place-cn-yangtze': 'Name a Chinese province or municipality on the Yangtze',
  'place-jp-kansai': 'Name a Japanese prefecture in Kansai, in west-central Honshu',
  'place-jp-kanto': 'Name a Japanese prefecture in Kanto, the region around the capital',
  'place-jp-chubu': 'Name a Japanese prefecture in Chubu, the middle of Honshu',
  'place-jp-tohoku': 'Name a Japanese prefecture in Tohoku, the north of Honshu',
  'place-jp-landlocked': 'Name a Japanese prefecture with no coast',

  // Plain words for clubs and money.
  'club-arab-league': 'Name a country in the Arab League',
  'club-asean': 'Name a country in ASEAN, the Southeast Asian club',
  'club-commonwealth': 'Name a country in the Commonwealth',
  'club-eu': 'Name a country in the EU',
  'club-g7': 'Name a country in the G7',
  'club-nato': 'Name a country in NATO',
  'club-un-security': 'Name a country with a permanent seat on the UN Security Council',
  'cur-dinar': 'Name a country whose money is the dinar',
  'cur-dollar': 'Name a country whose money is called the dollar',
  'cur-franc': 'Name a country whose money is called the franc',
  'cur-krone': 'Name a country whose money is the krone or krona',
  'cur-peso': 'Name a country whose money is the peso',
  'cur-pound': 'Name a country whose money is called the pound',
  'cur-riyal': 'Name a country whose money is the riyal or rial',
  'cur-rupee': 'Name a country whose money is called the rupee',
  'cur-eu-no-euro': "Name an EU country that hasn't joined the euro",
  'cur-euro-non-eu': "Name a country that uses the euro but isn't in the EU",
  'cur-rand': 'Name a country where you can pay in South African rand',
  'cur-usd': 'Name a country, other than the US, that uses the US dollar',
  'campus-world-cup-host': "Name a country that has hosted the men's football World Cup",
  'campus-wonders': 'Name a country with one of the New Seven Wonders of the World',
  'campus-capital-not-biggest': "Name a country whose capital isn't its biggest city",
  'campus-two-continents': 'Name a country on two continents',

  // "Whose name" adds nothing.
  'end-an': 'Name a country ending in "-an"',
  'end-e': 'Name a country ending in E',
  'end-es': 'Name a country ending in "-es"',
  'end-i': 'Name a country ending in I',
  'end-ia': 'Name a country ending in "-ia"',
  'end-land': 'Name a country ending in "-land"',
  'end-o': 'Name a country ending in O',
  'end-stan': 'Name a country ending in "-stan"',
  'end-y': 'Name a country ending in Y',
  'len-4': 'Name a country with exactly four letters',
  'len-5': 'Name a country with exactly five letters',
  'len-6': 'Name a country with exactly six letters',
  'len-9': 'Name a country with exactly nine letters',
  'all-vowels': 'Name a country with all five vowels in its name',
  'one-vowel-type': 'Name a country with only one vowel in its name, repeats allowed (like Panama)',
  'contains-country': "Name a country with another country's name hidden inside it (as Niger is in Nigeria)",
  'words-2': 'Name a country with a two-word name',
  'words-3': 'Name a country with three or more words in its name',

  // Shorter.
  'cap-shares-name': 'Name a capital that shares part of its name with its country (like Kuwait City)',
  'cap-words': 'Name a capital with two or more words in its name',
  'landlocked-africa': 'Name an African country with no coast',
  'landlocked-asia': 'Name an Asian country with no coast',
  'landlocked-europe': 'Name a European country with no coast',
  'landlocked': 'Name a country with no coast at all',
  'no-land-borders': 'Name a country that borders no other country',
  'many-neighbours': 'Name a country that borders eight or more others',
  'one-neighbour': 'Name a country that borders only one other',
  'island-africa': 'Name an African country that borders no other',
  'island-asia': 'Name an Asian country that borders no other',
  'island-north-america': 'Name a North American country that borders no other',
  'region-great-rift-valley': "Name a country on Africa's Great Rift Valley",
  'region-maghreb': 'Name a country in the Maghreb, in north-west Africa',
  'region-sahel': 'Name a country in the Sahel, the strip south of the Sahara',
};

/**
 * Corrections to the answer lists. add/remove change the valid answers; lenient adds
 * answers accepted on a technicality (a removed key can also be listed there).
 */
export const FIX: Record<string, { add?: string[]; remove?: string[]; lenient?: string[]; note?: string }> = {
  // Nauru became Naoero on 30-31 July 2026. The old name is still what most people will type, so
  // it keeps counting on a technicality. countries.json needs the new name too.
  // https://www.abc.net.au/news/2026-07-30/nauru-officially-changes-name-to-naoero/106978670
  // https://www.aljazeera.com/news/2026/7/31/pacific-island-nation-nauru-officially-changes-name-to-naoero
  'end-o': { add: ['nr'], note: 'Nauru has officially been Naoero since July 2026.' },
  'len-6': { add: ['nr'], note: 'Nauru has officially been Naoero since July 2026.' },
  'len-5': { remove: ['nr'], lenient: ['nr'], note: 'Nauru has officially been Naoero, six letters, since July 2026.' },

  // Missing: Eswatini (King Mswati II), Kiribati (a local form of "Gilberts", after Thomas
  // Gilbert) and Solomon Islands (King Solomon).
  // https://en.wikipedia.org/wiki/Eswatini
  // https://en.wikipedia.org/wiki/List_of_country-name_etymologies
  'campus-named-after-person': { add: ['sz', 'ki', 'sb'] },

  // Khan Tengri is 7,010 m with its ice cap, 6,995 m of rock; kept on a technicality.
  // https://en.wikipedia.org/wiki/Khan_Tengri
  'peak-over-7000': { lenient: ['kz'] },

  // Zimbabwe's own currency has been the ZiG since April 2024; the US dollar is legal tender
  // beside it. cur-dollar already treats Zimbabwe as a technicality.
  // https://en.wikipedia.org/wiki/Zimbabwean_ZiG
  'cur-usd': { remove: ['zw'], lenient: ['zw'] },

  // Countries with a part on another continent: Spain (Canaries, Ceuta), France (Guadeloupe,
  // Martinique), Netherlands (Bonaire), Portugal (Madeira), Italy (Lampedusa), Greece (eastern
  // Aegean islands), Chile (Easter Island), US (Hawaii).
  // https://en.wikipedia.org/wiki/Boundaries_between_the_continents
  'campus-two-continents': { lenient: ['es', 'fr', 'nl', 'pt', 'it', 'gr', 'cl', 'us'] },

  // Not an error, but the reworded prompt ("shares part of its name") invites them: Algiers and
  // Algeria, Brasília and Brazil.
  'cap-shares-name': { lenient: ['dz:0', 'br:0'] },
};
