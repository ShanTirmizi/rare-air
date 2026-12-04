// Highest point of each sovereign country, for the generated
// "What is the highest point of <country>?" questions.
//
// Only countries with one clear, widely agreed answer are listed. Left out on
// purpose (disputed, ambiguous, a trick, or an unnamed/obscure spot), e.g.:
// India, Pakistan (K2 is in disputed Kashmir), Italy, Australia, Netherlands,
// Portugal, Denmark, Colombia, Myanmar, Israel, Syria (Hermon), Kazakhstan,
// Serbia and Montenegro, Kosovo, Taiwan, Cyprus (also "Mount Olympus", same
// name as Greece's), Finland (a shoulder of Halti), Luxembourg, Lithuania,
// Belize, Saudi Arabia, the UAE, Somalia (Shimbiris is in Somaliland), etc.
//
// SHARED SUMMITS: these entries use the exact same `name`, so the generator must
// never offer one as a wrong option for the other:
//   - 'Mount Everest'   : cn, np
//   - 'Korab'           : al, mk
//   - 'Mount Nimba'     : gn, ci
//   - 'Margherita Peak' : cd, ug
// Names are unique across all other entries.

import type { Peak } from './curated-types.ts';

export const PEAKS: Peak[] = [
  // ---------------------------------------------------------------- Europe
  // Shared with North Macedonia (same summit on the border).
  { id: 'al', name: 'Korab', m: 2764, lat: 41.79, lon: 20.55 },
  { id: 'ad', name: 'Coma Pedrosa', m: 2942, lat: 42.59, lon: 1.44 },
  { id: 'at', name: 'Grossglockner', m: 3798, lat: 47.07, lon: 12.69 },
  { id: 'by', name: 'Dzyarzhynskaya Hara', m: 345, lat: 53.87, lon: 27.15 },
  { id: 'be', name: 'Signal de Botrange', m: 694, lat: 50.5, lon: 6.09 },
  { id: 'ba', name: 'Maglić', m: 2386, lat: 43.28, lon: 18.73 },
  { id: 'bg', name: 'Musala', m: 2925, lat: 42.18, lon: 23.58 },
  { id: 'hr', name: 'Dinara', m: 1831, lat: 44.06, lon: 16.39 },
  { id: 'cz', name: 'Sněžka', m: 1603, lat: 50.74, lon: 15.74 },
  { id: 'ee', name: 'Suur Munamägi', m: 318, lat: 57.71, lon: 27.06 },
  // Mont Blanc: 4806 m (2021 survey 4805.6 m; 4808 m is the older figure).
  // Fine for France; Italy is left out because of the summit border dispute.
  { id: 'fr', name: 'Mont Blanc', m: 4806, lat: 45.83, lon: 6.86 },
  { id: 'de', name: 'Zugspitze', m: 2962, lat: 47.42, lon: 10.99 },
  // Mytikas summit; 2917 m is also often cited.
  { id: 'gr', name: 'Mount Olympus', m: 2918, lat: 40.09, lon: 22.36 },
  { id: 'hu', name: 'Kékes', m: 1014, lat: 47.87, lon: 20.01 },
  { id: 'is', name: 'Hvannadalshnúkur', m: 2110, lat: 64.01, lon: -16.68 },
  { id: 'ie', name: 'Carrauntoohil', m: 1039, lat: 52.0, lon: -9.74 },
  { id: 'lv', name: 'Gaiziņkalns', m: 312, lat: 56.87, lon: 25.96 },
  { id: 'li', name: 'Grauspitz', m: 2599, lat: 47.06, lon: 9.58 },
  { id: 'mt', name: "Ta' Dmejrek", m: 253, lat: 35.86, lon: 14.375 },
  { id: 'md', name: 'Bălănești Hill', m: 430, lat: 47.15, lon: 28.07 },
  // Shared with Albania (same summit on the border).
  { id: 'mk', name: 'Korab', m: 2764, lat: 41.79, lon: 20.55 },
  { id: 'no', name: 'Galdhøpiggen', m: 2469, lat: 61.64, lon: 8.31 },
  // Rysy's main summit (2503 m) is in Slovakia; Poland's highest point is its
  // north-west summit, 2499 m. Name is the same either way.
  { id: 'pl', name: 'Rysy', m: 2499, lat: 49.18, lon: 20.09 },
  { id: 'ro', name: 'Moldoveanu', m: 2544, lat: 45.6, lon: 24.74 },
  { id: 'ru', name: 'Mount Elbrus', m: 5642, lat: 43.35, lon: 42.44 },
  { id: 'sm', name: 'Monte Titano', m: 739, lat: 43.94, lon: 12.45 },
  { id: 'sk', name: 'Gerlachovský štít', m: 2655, lat: 49.16, lon: 20.13 },
  { id: 'si', name: 'Triglav', m: 2864, lat: 46.38, lon: 13.84 },
  // Teide on Tenerife (Canary Islands are an integral part of Spain); 3718 m also cited.
  { id: 'es', name: 'Mount Teide', m: 3715, lat: 28.27, lon: -16.64 },
  // The glaciated south summit melted below the rock north summit (2097 m) in 2019.
  { id: 'se', name: 'Kebnekaise', m: 2097, lat: 67.9, lon: 18.52 },
  // Dufourspitze (Monte Rosa massif) lies wholly in Switzerland.
  { id: 'ch', name: 'Dufourspitze', m: 4634, lat: 45.94, lon: 7.87 },
  { id: 'ua', name: 'Hoverla', m: 2061, lat: 48.16, lon: 24.5 },
  { id: 'gb', name: 'Ben Nevis', m: 1345, lat: 56.8, lon: -5.0 },
  { id: 'am', name: 'Mount Aragats', m: 4090, lat: 40.53, lon: 44.2 },
  { id: 'az', name: 'Bazardüzü', m: 4466, lat: 41.22, lon: 47.86 },
  { id: 'ge', name: 'Shkhara', m: 5193, lat: 43.0, lon: 43.11 },
  { id: 'tr', name: 'Mount Ararat', m: 5137, lat: 39.7, lon: 44.3 },

  // ------------------------------------------------------------------ Asia
  { id: 'af', name: 'Noshaq', m: 7492, lat: 36.43, lon: 71.83 },
  // Universally cited as Bhutan's highest point, though the border near it is not formally agreed.
  { id: 'bt', name: 'Gangkhar Puensum', m: 7570, lat: 28.05, lon: 90.45 },
  { id: 'bn', name: 'Bukit Pagon', m: 1850, lat: 4.31, lon: 115.32 },
  { id: 'kh', name: 'Phnom Aural', m: 1813, lat: 12.03, lon: 104.17 },
  // Shared with Nepal (summit on the border).
  { id: 'cn', name: 'Mount Everest', m: 8849, lat: 27.99, lon: 86.93 },
  // Shared with China.
  { id: 'np', name: 'Mount Everest', m: 8849, lat: 27.99, lon: 86.93 },
  { id: 'id', name: 'Puncak Jaya', m: 4884, lat: -4.08, lon: 137.16 },
  // 5610 m is the modern figure; older sources give 5671 m.
  { id: 'ir', name: 'Mount Damavand', m: 5610, lat: 35.95, lon: 52.11 },
  { id: 'jp', name: 'Mount Fuji', m: 3776, lat: 35.36, lon: 138.73 },
  // Also called Victory Peak / Pik Pobeda; summit on the China border
  // (China's own highest point is Everest, so no clash).
  { id: 'kg', name: 'Jengish Chokusu', m: 7439, lat: 42.04, lon: 80.13 },
  { id: 'tj', name: 'Ismoil Somoni Peak', m: 7495, lat: 38.94, lon: 72.02 },
  // Summit on the China border; China's highest point is Everest, so no clash.
  { id: 'kp', name: 'Paektu Mountain', m: 2744, lat: 41.99, lon: 128.08 },
  { id: 'kr', name: 'Hallasan', m: 1947, lat: 33.36, lon: 126.53 },
  { id: 'la', name: 'Phou Bia', m: 2818, lat: 18.98, lon: 103.15 },
  { id: 'lb', name: 'Qurnat as Sawda', m: 3088, lat: 34.3, lon: 36.13 },
  { id: 'my', name: 'Mount Kinabalu', m: 4095, lat: 6.08, lon: 116.56 },
  // 4374 m is the usual figure; some recent sources give 4356 m.
  { id: 'mn', name: 'Khüiten Peak', m: 4374, lat: 49.15, lon: 87.82 },
  // Heights vary between sources (2997-3028 m); 3009 m is the most common.
  { id: 'om', name: 'Jebel Shams', m: 3009, lat: 23.24, lon: 57.26 },
  { id: 'ph', name: 'Mount Apo', m: 2954, lat: 6.99, lon: 125.27 },
  { id: 'sg', name: 'Bukit Timah Hill', m: 164, lat: 1.35, lon: 103.78 },
  { id: 'lk', name: 'Pidurutalagala', m: 2524, lat: 7.0, lon: 80.77 },
  { id: 'th', name: 'Doi Inthanon', m: 2565, lat: 18.59, lon: 98.49 },
  // Also known as Tatamailau; 2986 m is sometimes cited.
  { id: 'tl', name: 'Mount Ramelau', m: 2963, lat: -8.91, lon: 125.49 },
  { id: 'vn', name: 'Fansipan', m: 3143, lat: 22.3, lon: 103.78 },
  { id: 'ye', name: "Jabal an-Nabi Shu'ayb", m: 3666, lat: 15.28, lon: 43.98 },

  // ---------------------------------------------------------------- Africa
  { id: 'dz', name: 'Mount Tahat', m: 2908, lat: 23.29, lon: 5.53 },
  { id: 'ao', name: 'Mount Moco', m: 2620, lat: -12.46, lon: 15.17 },
  { id: 'bi', name: 'Mount Heha', m: 2684, lat: -3.6, lon: 29.5 },
  // 4040 m is the usual figure; 4095 m also appears.
  { id: 'cm', name: 'Mount Cameroon', m: 4040, lat: 4.22, lon: 9.17 },
  { id: 'cv', name: 'Pico do Fogo', m: 2829, lat: 14.95, lon: -24.35 },
  { id: 'td', name: 'Emi Koussi', m: 3415, lat: 19.79, lon: 18.55 },
  { id: 'km', name: 'Mount Karthala', m: 2361, lat: -11.75, lon: 43.38 },
  // Margherita Peak of Mount Stanley (Rwenzori); summit on the DRC-Uganda border.
  // Shared with Uganda.
  { id: 'cd', name: 'Margherita Peak', m: 5109, lat: 0.39, lon: 29.87 },
  // Summit at the Djibouti-Eritrea-Ethiopia tripoint; Eritrea's and Ethiopia's
  // own highest points are elsewhere, so no clash.
  { id: 'dj', name: 'Mousa Ali', m: 2028, lat: 12.47, lon: 42.4 },
  { id: 'eg', name: 'Mount Catherine', m: 2629, lat: 28.51, lon: 33.96 },
  { id: 'gq', name: 'Pico Basilé', m: 3011, lat: 3.58, lon: 8.76 },
  { id: 'er', name: 'Emba Soira', m: 3018, lat: 14.65, lon: 39.43 },
  { id: 'sz', name: 'Emlembe', m: 1862, lat: -25.94, lon: 31.13 },
  // 4550 m is the usual figure; a recent survey gives 4533 m.
  { id: 'et', name: 'Ras Dashen', m: 4550, lat: 13.24, lon: 38.37 },
  // Summit (Richard-Molard) on the Guinea-Côte d'Ivoire border. Shared with ci.
  { id: 'gn', name: 'Mount Nimba', m: 1752, lat: 7.61, lon: -8.42 },
  // Shared with Guinea.
  { id: 'ci', name: 'Mount Nimba', m: 1752, lat: 7.61, lon: -8.42 },
  { id: 'ke', name: 'Mount Kenya', m: 5199, lat: -0.15, lon: 37.31 },
  { id: 'ls', name: 'Thabana Ntlenyana', m: 3482, lat: -29.47, lon: 29.27 },
  // In the Tibesti, just north of the Chad border.
  { id: 'ly', name: 'Bikku Bitti', m: 2267, lat: 22.03, lon: 19.13 },
  { id: 'mg', name: 'Maromokotro', m: 2876, lat: -14.02, lon: 48.98 },
  // Highest summit is Sapitwa Peak on the Mulanje massif; quiz players know "Mount Mulanje".
  { id: 'mw', name: 'Mount Mulanje', m: 3002, lat: -15.95, lon: 35.6 },
  { id: 'ml', name: 'Hombori Tondo', m: 1155, lat: 15.27, lon: -1.67 },
  { id: 'mr', name: 'Kediet ej Jill', m: 915, lat: 22.65, lon: -12.55 },
  { id: 'mu', name: 'Piton de la Petite Rivière Noire', m: 828, lat: -20.41, lon: 57.44 },
  { id: 'ma', name: 'Toubkal', m: 4167, lat: 31.06, lon: -7.92 },
  // On the Zimbabwe border; Zimbabwe's highest is Nyangani, so no clash.
  { id: 'mz', name: 'Monte Binga', m: 2436, lat: -19.76, lon: 33.06 },
  // Summit is Königstein on the Brandberg massif.
  { id: 'na', name: 'Brandberg', m: 2573, lat: -21.14, lon: 14.57 },
  { id: 'ne', name: 'Mont Idoukal-n-Taghès', m: 2022, lat: 17.93, lon: 8.81 },
  { id: 'ng', name: 'Chappal Waddi', m: 2419, lat: 7.03, lon: 11.7 },
  { id: 'rw', name: 'Mount Karisimbi', m: 4507, lat: -1.51, lon: 29.45 },
  { id: 'st', name: 'Pico de São Tomé', m: 2024, lat: 0.27, lon: 6.55 },
  { id: 'sc', name: 'Morne Seychellois', m: 905, lat: -4.66, lon: 55.43 },
  { id: 'sl', name: 'Mount Bintumani', m: 1945, lat: 9.17, lon: -11.12 },
  // Mafadi is on the Lesotho border; Lesotho's highest is Thabana Ntlenyana, so no clash.
  { id: 'za', name: 'Mafadi', m: 3450, lat: -29.2, lon: 29.36 },
  { id: 'ss', name: 'Mount Kinyeti', m: 3187, lat: 3.95, lon: 32.92 },
  // Since South Sudan's independence (2011) Sudan's highest point is Jebel Marra
  // (its summit is the rim of the Deriba Caldera).
  { id: 'sd', name: 'Jebel Marra', m: 3042, lat: 12.95, lon: 24.27 },
  { id: 'tz', name: 'Kilimanjaro', m: 5895, lat: -3.07, lon: 37.36 },
  { id: 'tg', name: 'Mont Agou', m: 986, lat: 6.87, lon: 0.74 },
  { id: 'tn', name: 'Jebel ech Chambi', m: 1544, lat: 35.21, lon: 8.67 },
  // Shared with DR Congo.
  { id: 'ug', name: 'Margherita Peak', m: 5109, lat: 0.39, lon: 29.87 },
  { id: 'zw', name: 'Mount Nyangani', m: 2592, lat: -18.3, lon: 32.84 },

  // -------------------------------------------------------------- Americas
  { id: 'ar', name: 'Aconcagua', m: 6961, lat: -32.65, lon: -70.01 },
  { id: 'bo', name: 'Nevado Sajama', m: 6542, lat: -18.11, lon: -68.88 },
  { id: 'br', name: 'Pico da Neblina', m: 2995, lat: 0.8, lon: -66.01 },
  // Summit on the Argentina border; Argentina's highest is Aconcagua, so no clash.
  { id: 'cl', name: 'Ojos del Salado', m: 6893, lat: -27.11, lon: -68.54 },
  { id: 'ec', name: 'Chimborazo', m: 6263, lat: -1.47, lon: -78.82 },
  // Roraima's top (2810 m) is in Venezuela; Guyana's highest point is its
  // Laberintos del Norte, 2772 m. Venezuela's own highest is Pico Bolívar, so no clash.
  { id: 'gy', name: 'Mount Roraima', m: 2772, lat: 5.2, lon: -60.73 },
  { id: 'pe', name: 'Huascarán', m: 6768, lat: -9.12, lon: -77.6 },
  { id: 'sr', name: 'Julianatop', m: 1280, lat: 3.68, lon: -56.52 },
  { id: 'uy', name: 'Cerro Catedral', m: 514, lat: -34.38, lon: -54.7 },
  { id: 've', name: 'Pico Bolívar', m: 4978, lat: 8.54, lon: -71.05 },
  { id: 'ca', name: 'Mount Logan', m: 5959, lat: 60.57, lon: -140.41 },
  { id: 'us', name: 'Denali', m: 6190, lat: 63.07, lon: -151.01 },
  // Also called Citlaltépetl.
  { id: 'mx', name: 'Pico de Orizaba', m: 5636, lat: 19.03, lon: -97.27 },
  { id: 'gt', name: 'Tajumulco', m: 4220, lat: 15.04, lon: -91.9 },
  { id: 'sv', name: 'Cerro El Pital', m: 2730, lat: 14.39, lon: -89.12 },
  { id: 'ni', name: 'Mogotón', m: 2107, lat: 13.76, lon: -86.4 },
  { id: 'cr', name: 'Cerro Chirripó', m: 3820, lat: 9.48, lon: -83.49 },
  { id: 'pa', name: 'Volcán Barú', m: 3474, lat: 8.81, lon: -82.54 },
  { id: 'cu', name: 'Pico Turquino', m: 1974, lat: 19.99, lon: -76.84 },
  { id: 'jm', name: 'Blue Mountain Peak', m: 2256, lat: 18.05, lon: -76.58 },
  { id: 'ht', name: 'Pic la Selle', m: 2680, lat: 18.36, lon: -71.98 },
  { id: 'do', name: 'Pico Duarte', m: 3098, lat: 19.02, lon: -71.0 },
  { id: 'tt', name: 'El Cerro del Aripo', m: 940, lat: 10.72, lon: -61.25 },
  { id: 'dm', name: 'Morne Diablotins', m: 1447, lat: 15.5, lon: -61.4 },
  { id: 'lc', name: 'Mount Gimie', m: 950, lat: 13.86, lon: -61.01 },
  { id: 'vc', name: 'La Soufrière', m: 1234, lat: 13.33, lon: -61.18 },
  { id: 'gd', name: 'Mount St Catherine', m: 840, lat: 12.16, lon: -61.67 },
  { id: 'kn', name: 'Mount Liamuiga', m: 1156, lat: 17.37, lon: -62.8 },
  { id: 'bb', name: 'Mount Hillaby', m: 340, lat: 13.2, lon: -59.58 },

  // --------------------------------------------------------------- Oceania
  { id: 'nz', name: 'Aoraki / Mount Cook', m: 3724, lat: -43.6, lon: 170.14 },
  { id: 'pg', name: 'Mount Wilhelm', m: 4509, lat: -5.78, lon: 145.03 },
  // Also called Mount Victoria.
  { id: 'fj', name: 'Tomanivi', m: 1324, lat: -17.62, lon: 178.01 },
  { id: 'ws', name: 'Mount Silisili', m: 1858, lat: -13.59, lon: -172.53 },
  { id: 'to', name: 'Kao', m: 1046, lat: -19.67, lon: -175.02 },
  { id: 'vu', name: 'Mount Tabwemasana', m: 1879, lat: -15.37, lon: 166.75 },
  { id: 'pw', name: 'Mount Ngerchelchuus', m: 242, lat: 7.51, lon: 134.6 },
];
