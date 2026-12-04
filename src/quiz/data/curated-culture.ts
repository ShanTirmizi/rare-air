// Hand-checked lists for the "language and money" prompts. Built from the
// mledoze/countries data (ODbL) and corrected by hand where it is out of date or
// counts a language as official when it isn't (reasons inline). As of late 2026.
import type { CuratedPrompt } from './curated-types.ts';

type Culture = Omit<CuratedPrompt, 'theme'> & { theme?: 'culture' };

export const LANGUAGES: Culture[] = [
  {
    id: 'lang-english', text: 'A country where English is an official language', c: 0.05,
    valid: ['ag', 'au', 'bs', 'bz', 'bb', 'bw', 'bi', 'ca', 'cm', 'dm', 'fj', 'fm', 'gb', 'gh', 'gm', 'gd', 'gy', 'in', 'ie', 'jm', 'ke', 'ki', 'kn', 'lr', 'lc', 'ls', 'mh', 'mt', 'mw', 'na', 'ng', 'nr', 'nz', 'pk', 'ph', 'pw', 'pg', 'rw', 'sd', 'sg', 'sb', 'sl', 'ss', 'sz', 'sc', 'to', 'tt', 'tv', 'tz', 'ug', 'us', 'vc', 'vu', 'ws', 'za', 'zm', 'zw'],
    // Eritrea: a working language, no official one. Malaysia, Brunei, Sri Lanka, Mauritius,
    // Cyprus, Bangladesh, Israel: widely used but not official.
    // checked: Niger's 2025 charter and Timor-Leste's constitution make English a "working language".
    lenient: ['er', 'my', 'bn', 'lk', 'mu', 'cy', 'bd', 'il', 'ae', 'qa', 'bh', 'kw', 'om', 'ne', 'tl'],
    note: 'English is official in nearly 60 countries, though the UK and Australia never wrote it into law.',
  },
  {
    id: 'lang-french', text: 'A country where French is an official language', c: 0.1,
    valid: ['bi', 'be', 'bj', 'cf', 'ca', 'ch', 'ci', 'cm', 'cd', 'cg', 'km', 'dj', 'fr', 'ga', 'gn', 'gq', 'ht', 'lu', 'mc', 'mg', 'rw', 'sn', 'sc', 'td', 'tg', 'vu'],
    // Mali (2023) and Burkina Faso (2023) made French a "working language"; Niger (2025)
    // likewise. Lebanon, Mauritius, Morocco, Algeria, Tunisia: widely used, not official.
    // checked: Mauritania too (French widely used in government and business, not official).
    lenient: ['ml', 'bf', 'ne', 'lb', 'mu', 'ma', 'dz', 'tn', 'mr', 'ad', 'la', 'vn', 'kh'],
    note: 'More people speak French in Africa than in France.',
  },
  {
    id: 'lang-spanish', text: 'A country where Spanish is an official language', c: 0.05,
    valid: ['ar', 'bo', 'cl', 'co', 'cr', 'cu', 'do', 'ec', 'es', 'gq', 'gt', 'hn', 'mx', 'ni', 'pa', 'pe', 'py', 'sv', 'uy', 've'],
    // checked: the Philippines had Spanish as an official language until 1987.
    lenient: ['bz', 'us', 'ad', 'ph'],
    note: 'Equatorial Guinea is the only African country where Spanish is official.',
  },
  {
    id: 'lang-portuguese', text: 'A country where Portuguese is an official language', c: 0.15,
    valid: ['ao', 'br', 'cv', 'gw', 'gq', 'mz', 'pt', 'st', 'tl'],
    lenient: [],
    note: 'Nine countries have Portuguese as an official language, on four continents.',
  },
  {
    id: 'lang-arabic', text: 'A country where Arabic is an official language', c: 0.1,
    valid: ['ae', 'bh', 'km', 'dj', 'dz', 'eg', 'iq', 'jo', 'kw', 'lb', 'ly', 'ma', 'mr', 'om', 'ps', 'qa', 'sa', 'sd', 'so', 'sy', 'td', 'tn', 'ye'],
    // Israel: "special status" since 2018. Eritrea: a working language.
    lenient: ['il', 'er'],
    note: 'Arabic is official in all 22 Arab League members, plus Chad.',
  },
  {
    id: 'lang-german', text: 'A country where German is an official language', c: 0.15,
    valid: ['de', 'at', 'ch', 'li', 'lu', 'be'],
    // Namibia: a recognised national language. Italy: official in South Tyrol only.
    lenient: ['na', 'it', 'dk', 'pl'],
    note: "Belgium's small German-speaking community lives in the east, near Eupen.",
  },
  {
    id: 'lang-dutch', text: 'A country where Dutch is an official language', c: 0.35,
    valid: ['nl', 'be', 'sr'],
    lenient: [],
    note: 'Suriname is the only country in South America where Dutch is official.',
  },
  {
    id: 'lang-russian', text: 'A country where Russian is an official language', c: 0.3,
    valid: ['ru', 'by', 'kz', 'kg'],
    // checked: Tajikistan calls Russian the "language of interethnic communication"; it is
    // co-official in Moldova's Gagauzia; the others are former Soviet states where it is still
    // widely used. Removed Estonia, Latvia, Lithuania, Georgia and Mongolia: Russian has no
    // official status in any of them.
    lenient: ['tj', 'uz', 'tm', 'az', 'md', 'ua', 'am'],
    note: 'Russian is official in four countries, and still a common language across Central Asia.',
  },
  {
    id: 'lang-italian', text: 'A country where Italian is an official language', c: 0.3,
    valid: ['it', 'sm', 'va', 'ch'],
    // Malta: widely spoken, not official since 1934. Slovenia and Croatia: regional.
    lenient: ['mt', 'si', 'hr', 'mc'],
    note: 'Italian is one of four national languages of Switzerland.',
  },
  {
    id: 'lang-swahili', text: 'A country where Swahili is an official language', c: 0.5,
    valid: ['tz', 'ke', 'ug', 'rw'],
    // DR Congo: a national language. Burundi, Mozambique, Somalia, Comoros: spoken.
    lenient: ['cd', 'bi', 'mz', 'so', 'km'],
    note: 'Swahili has more speakers than any other language in Africa south of the Sahara.',
  },
  {
    id: 'lang-malay', text: 'A country where Malay is an official language', c: 0.55,
    valid: ['my', 'bn', 'sg'],
    // Indonesian is a standardised form of Malay.
    // checked: Timor-Leste's constitution makes Indonesian a "working language". Removed
    // Thailand: Pattani Malay is spoken in the far south but has no official status.
    lenient: ['id', 'tl'],
    note: "Singapore's national anthem is sung in Malay.",
  },
  {
    id: 'lang-chinese', text: 'A country where Chinese is an official language', c: 0.3,
    valid: ['cn', 'tw', 'sg'],
    lenient: [],
    note: 'Singapore has four official languages: English, Malay, Mandarin and Tamil.',
  },
  {
    id: 'lang-quechua', text: 'A country where Quechua is an official language', c: 0.75,
    valid: ['pe', 'bo'],
    // Ecuador: Kichwa, a Quechua language, is official "for intercultural relations".
    lenient: ['ec', 'ar', 'co', 'cl'],
    note: 'Quechua was the language of the Inca Empire.',
  },
  {
    id: 'lang-persian', text: 'A country where Persian (Farsi, Dari or Tajik) is an official language', c: 0.6,
    valid: ['ir', 'af', 'tj'],
    lenient: [],
    note: 'Dari in Afghanistan and Tajik in Tajikistan are both forms of Persian.',
  },
  {
    id: 'lang-albanian', text: 'A country where Albanian is an official language', c: 0.7,
    valid: ['al', 'xk', 'mk'],
    lenient: ['me'],
    note: 'Albanian became co-official across North Macedonia in 2019.',
  },
  {
    id: 'lang-serbocroat', text: 'A country where Serbian, Croatian or Bosnian is an official language', c: 0.55,
    valid: ['rs', 'hr', 'ba', 'me', 'xk'],
    // checked: Croatian is an official language in Austria's Burgenland.
    lenient: ['mk', 'si', 'at'],
    note: 'Serbian, Croatian, Bosnian and Montenegrin are mutually intelligible.',
  },
  {
    id: 'lang-greek-turkish', text: 'A country where Greek or Turkish is an official language', c: 0.4,
    valid: ['gr', 'cy', 'tr'],
    // checked: Turkish is official in some municipalities of Kosovo (Prizren, Mamusha) and
    // North Macedonia (where 20% or more of the people speak it).
    lenient: ['xk', 'mk'],
    note: 'Cyprus has two official languages: Greek and Turkish.',
  },
  {
    id: 'lang-nordic', text: 'A country where Swedish, Danish or Norwegian is an official language', c: 0.3,
    valid: ['se', 'dk', 'no', 'fi'],
    lenient: ['is'],
    note: 'Finland has two official languages: Finnish and Swedish.',
  },
  {
    id: 'lang-romanian', text: 'A country where Romanian is an official language', c: 0.6,
    valid: ['ro', 'md'],
    lenient: ['rs', 'ua'],
    note: "Moldova's constitution was amended in 2023 to call its language Romanian.",
  },
];

/** EU members as of late 2026 (27). */
export const EU = ['at', 'be', 'bg', 'hr', 'cy', 'cz', 'dk', 'ee', 'fi', 'fr', 'de', 'gr', 'hu', 'ie', 'it', 'lv', 'lt', 'lu', 'mt', 'nl', 'pl', 'pt', 'ro', 'sk', 'si', 'es', 'se'];
/** Euro area as of 2026 (21, Bulgaria joined on 1 January 2026). */
export const EUROZONE = ['at', 'be', 'bg', 'hr', 'cy', 'ee', 'fi', 'fr', 'de', 'gr', 'ie', 'it', 'lv', 'lt', 'lu', 'mt', 'nl', 'pt', 'sk', 'si', 'es'];

export const MONEY: Culture[] = [
  {
    id: 'cur-euro', text: 'A country that uses the euro', c: 0.05,
    // Plus the microstates with agreements, and Montenegro and Kosovo, which adopted it unilaterally.
    valid: [...EUROZONE, 'ad', 'mc', 'sm', 'va', 'me', 'xk'],
    lenient: [],
    note: 'Montenegro and Kosovo use the euro without being in the EU or having an agreement.',
  },
  {
    id: 'cur-euro-non-eu', text: 'A country that uses the euro but is not in the EU', c: 0.6,
    valid: ['ad', 'mc', 'sm', 'va', 'me', 'xk'],
    lenient: [],
    note: 'Andorra, Monaco, San Marino and Vatican City even mint their own euro coins.',
  },
  {
    id: 'cur-eu-no-euro', text: 'An EU country that does not use the euro', c: 0.45,
    valid: ['cz', 'dk', 'hu', 'pl', 'ro', 'se'],
    lenient: [],
    note: 'Denmark has a formal opt-out; the others are obliged to join one day.',
  },
  {
    id: 'cur-dollar', text: 'A country whose currency is called a dollar', c: 0.15,
    valid: ['us', 'ca', 'au', 'nz', 'bs', 'bb', 'bz', 'bn', 'fj', 'gy', 'jm', 'lr', 'na', 'sg', 'sb', 'sr', 'tt', 'tw', 'ki', 'tv', 'nr', 'ag', 'dm', 'gd', 'kn', 'lc', 'vc', 'ec', 'sv', 'pa', 'tl', 'mh', 'fm', 'pw'],
    // Zimbabwe and Cambodia use the US dollar alongside their own currency.
    lenient: ['zw', 'kh', 'lb', 'so', 've'],
    note: 'Over 30 countries use a currency called the dollar, their own or the US one.',
  },
  {
    id: 'cur-usd', text: 'A country that uses the US dollar as its official currency (other than the US)', c: 0.55,
    valid: ['ec', 'sv', 'pa', 'tl', 'mh', 'fm', 'pw', 'zw'],
    lenient: ['kh', 'lb', 'lr', 'so', 'bs', 've', 'us'],
    note: 'Ecuador switched to the US dollar in 2000; El Salvador followed in 2001.',
  },
  {
    id: 'cur-franc', text: 'A country whose currency is called a franc', c: 0.35,
    valid: ['ch', 'li', 'bi', 'cd', 'dj', 'gn', 'km', 'rw', 'bj', 'bf', 'ci', 'gw', 'ml', 'ne', 'sn', 'tg', 'cm', 'cf', 'td', 'cg', 'gq', 'ga'],
    lenient: ['fr', 'be', 'lu', 'mc'],
    note: 'France, Belgium and Luxembourg gave up their francs for the euro in 2002.',
  },
  {
    id: 'cur-cfa', text: 'A country that uses the CFA franc', c: 0.6,
    valid: ['bj', 'bf', 'ci', 'gw', 'ml', 'ne', 'sn', 'tg', 'cm', 'cf', 'td', 'cg', 'gq', 'ga'],
    lenient: [],
    note: 'There are two CFA francs, West and Central African, both pegged to the euro.',
  },
  {
    id: 'cur-peso', text: 'A country whose currency is called a peso', c: 0.25,
    valid: ['ar', 'cl', 'co', 'cu', 'do', 'mx', 'ph', 'uy'],
    lenient: [],
    note: 'The Philippines is the only peso country outside the Americas.',
  },
  {
    id: 'cur-dinar', text: 'A country whose currency is called a dinar', c: 0.45,
    valid: ['bh', 'dz', 'iq', 'jo', 'kw', 'ly', 'rs', 'tn'],
    // North Macedonia's denar; Palestine uses the Jordanian dinar among others.
    lenient: ['mk', 'ps'],
    note: "The Kuwaiti dinar is the world's highest-valued currency unit.",
  },
  {
    id: 'cur-pound', text: 'A country whose currency is called a pound', c: 0.3,
    valid: ['gb', 'eg', 'lb', 'sd', 'ss', 'sy'],
    lenient: ['ps', 'cy', 'mt', 'ie', 'il'],
    note: 'Egypt, Lebanon, Syria and both Sudans all have pounds.',
  },
  {
    id: 'cur-rupee', text: 'A country whose currency is called a rupee', c: 0.35,
    valid: ['in', 'pk', 'lk', 'np', 'mu', 'sc'],
    // Bhutan's ngultrum is pegged to, and circulates with, the Indian rupee. Indonesia's is the rupiah.
    lenient: ['bt', 'mv', 'id'],
    note: 'Mauritius and the Seychelles use rupees too, thanks to their Indian Ocean trade history.',
  },
  {
    id: 'cur-shilling', text: 'A country whose currency is called a shilling', c: 0.55,
    valid: ['ke', 'so', 'tz', 'ug'],
    lenient: ['gb', 'at'],
    note: 'All four shilling countries are in East Africa.',
  },
  {
    id: 'cur-riyal', text: 'A country whose currency is called a riyal or rial', c: 0.5,
    valid: ['sa', 'qa', 'om', 'ir', 'ye'],
    lenient: [],
    note: 'The name comes from the Spanish real.',
  },
  {
    id: 'cur-krone', text: 'A country whose currency is called a krone or krona', c: 0.4,
    valid: ['se', 'no', 'dk', 'is'],
    lenient: ['ee', 'cz', 'sk'],
    note: 'Krone and krona both mean "crown".',
  },
  {
    id: 'cur-rand', text: 'A country where the South African rand is legal tender', c: 0.7,
    valid: ['za', 'ls', 'na', 'sz'],
    // checked: Zimbabwe allows the rand as one of several currencies. Removed Botswana: the
    // pula is its only legal tender.
    lenient: ['zw'],
    note: 'Lesotho, Namibia and Eswatini peg their own currencies to the rand.',
  },
];

export const CLUBS: Culture[] = [
  {
    id: 'club-eu', text: 'A member of the European Union', c: 0.05, valid: EU, lenient: [],
    note: 'The EU has 27 members since the UK left in 2020.',
  },
  {
    id: 'club-nato', text: 'A member of NATO', c: 0.15,
    valid: ['al', 'be', 'bg', 'ca', 'hr', 'cz', 'dk', 'ee', 'fi', 'fr', 'de', 'gr', 'hu', 'is', 'it', 'lv', 'lt', 'lu', 'me', 'nl', 'mk', 'no', 'pl', 'pt', 'ro', 'sk', 'si', 'es', 'se', 'tr', 'gb', 'us'],
    lenient: [],
    note: 'NATO has 32 members; Finland joined in 2023 and Sweden in 2024.',
  },
  {
    id: 'club-g7', text: 'A member of the G7', c: 0.25,
    valid: ['ca', 'fr', 'de', 'it', 'jp', 'gb', 'us'], lenient: ['ru'],
    note: 'Russia was suspended from what was then the G8 in 2014.',
  },
  {
    id: 'club-g20', text: 'A country in the G20', c: 0.35,
    valid: ['ar', 'au', 'br', 'ca', 'cn', 'fr', 'de', 'in', 'id', 'it', 'jp', 'mx', 'ru', 'sa', 'za', 'kr', 'tr', 'gb', 'us'],
    // Spain is a permanent guest; the African Union and EU are the other members.
    // checked: Poland was invited to the 2026 US-hosted G20 but is not a member. South Africa
    // was not invited in 2026, but it is still a member.
    lenient: ['es', 'pl'],
    note: 'The G20 is 19 countries plus the European Union and the African Union.',
  },
  {
    id: 'club-commonwealth', text: 'A member of the Commonwealth', c: 0.3,
    valid: ['ag', 'au', 'bs', 'bd', 'bb', 'bz', 'bw', 'bn', 'cm', 'ca', 'cy', 'dm', 'sz', 'fj', 'ga', 'gm', 'gh', 'gd', 'gy', 'in', 'jm', 'ke', 'ki', 'ls', 'mw', 'my', 'mv', 'mt', 'mu', 'mz', 'na', 'nr', 'nz', 'ng', 'pk', 'pg', 'rw', 'kn', 'lc', 'vc', 'ws', 'sc', 'sl', 'sg', 'sb', 'za', 'lk', 'tz', 'tg', 'to', 'tt', 'tv', 'ug', 'gb', 'vu', 'zm'],
    // Former members.
    lenient: ['ie', 'zw'],
    note: 'Gabon and Togo joined in 2022, though neither was ever British.',
  },
  {
    id: 'club-asean', text: 'A member of ASEAN', c: 0.55,
    valid: ['bn', 'kh', 'id', 'la', 'my', 'mm', 'ph', 'sg', 'th', 'vn', 'tl'], lenient: ['pg'],
    note: 'Timor-Leste became ASEAN\'s 11th member in October 2025.',
  },
  {
    id: 'club-arab-league', text: 'A member of the Arab League', c: 0.45,
    valid: ['dz', 'bh', 'km', 'dj', 'eg', 'iq', 'jo', 'kw', 'lb', 'ly', 'mr', 'ma', 'om', 'ps', 'qa', 'sa', 'so', 'sd', 'sy', 'tn', 'ae', 'ye'],
    lenient: [],
    note: 'Comoros, Djibouti and Somalia are Arab League members too.',
  },
  {
    id: 'club-mercosur', text: 'A full member of Mercosur', c: 0.65,
    valid: ['ar', 'br', 'py', 'uy', 'bo'],
    // Venezuela: suspended since 2016. Associates: Chile, Colombia, Ecuador, Peru…
    // checked: Panama became an associate state in December 2024.
    lenient: ['ve', 'cl', 'co', 'ec', 'pe', 'gy', 'sr', 'pa'],
    note: 'Bolivia became a full member in 2024.',
  },
  {
    id: 'club-un-security', text: 'A permanent member of the UN Security Council', c: 0.3,
    valid: ['cn', 'fr', 'ru', 'gb', 'us'], lenient: [],
    note: 'The five permanent members each hold a veto.',
  },
];
