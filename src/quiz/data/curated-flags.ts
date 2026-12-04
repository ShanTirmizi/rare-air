// Hand-written "flags" prompts. Every list was derived from a feature table of all
// 197 flags, checked against the flag-icons SVGs (the national flag the game shows,
// not state, war or civil ensigns).
//
// Rules used throughout:
//   - Emblems and coats of arms count: a lion on a shield is "an animal on the flag".
//     Details that are tiny, stylised or open to argument (a cross on top of a crown,
//     a sun-like star, a sword drawn as part of a calligraphic emblem) go in `lenient`.
//   - A sun is not a star, and a star is not a sun. Plain discs that only stand for
//     the sun (Japan, Bangladesh, Niger) are lenient for "a sun".
//   - Colour counts include EVERY colour on the flag, emblem details included, with
//     black and white counted as colours. Shades are merged (maroon and carmine count
//     as red, sky blue as blue, gold as yellow); orange is its own colour.
//   - "Tricolour" means three parallel stripes in three different colours. Stripe
//     widths may differ and an emblem on top is allowed. Two-colour tribands
//     (Austria, Canada…) and tricolours with an extra hoist triangle or thin edging
//     stripes are lenient.

import type { CuratedPrompt } from './curated-types.ts';

export const FLAGS: CuratedPrompt[] = [
  // ------------------------------------------------------------ Moons and stars
  {
    id: 'flag-crescent',
    theme: 'flags',
    text: 'A country whose flag has a crescent moon',
    valid: [
      'az', 'bn', 'dz', 'km', 'ly', 'mn', 'mr', 'mv', 'my', 'np', 'pk', 'sg', 'tm', 'tn',
      'tr', 'uz',
    ],
    lenient: ['hr', 'md', 'ir'],
    c: 0.1,
    note: 'Nepal\'s crescent and Mongolia\'s sit inside larger symbols, beside a sun and a flame.',
  },
  {
    id: 'flag-crescent-no-star',
    theme: 'flags',
    text: 'A country whose flag has a crescent moon but no star',
    valid: ['bn', 'mn', 'mv', 'np'],
    lenient: ['ir'],
    c: 0.7,
    note: 'The Maldives\' white crescent sits alone on a green panel framed in red.',
  },
  {
    id: 'flag-crescent-and-star',
    theme: 'flags',
    text: 'A country whose flag has a crescent moon and a star together',
    valid: ['az', 'dz', 'km', 'ly', 'mr', 'my', 'pk', 'sg', 'tm', 'tn', 'tr', 'uz'],
    lenient: ['hr', 'md'],
    c: 0.2,
    note: 'Mauritania\'s crescent opens upwards like a bowl, with the star resting above it.',
  },
  {
    id: 'flag-star',
    theme: 'flags',
    text: 'A country whose flag has at least one star (a sun does not count)',
    valid: [
      'ao', 'au', 'az', 'ba', 'bf', 'bi', 'bo', 'br', 'cd', 'cf', 'cl', 'cm', 'cn', 'cu',
      'cv', 'dj', 'dm', 'dz', 'et', 'fm', 'gd', 'gh', 'gq', 'gw', 'hn', 'il', 'jo', 'km',
      'kn', 'kp', 'lr', 'ly', 'ma', 'md', 'mh', 'mm', 'mr', 'my', 'mz', 'nr', 'nz', 'pa',
      'pg', 'ph', 'pk', 'py', 'sb', 'sg', 'si', 'sn', 'so', 'sr', 'ss', 'st', 'sy', 'tg',
      'tj', 'tl', 'tm', 'tn', 'tr', 'tv', 'us', 'uz', 've', 'vn', 'ws', 'xk', 'zw',
    ],
    lenient: ['hr', 'tw'],
    c: 0,
    note: 'Brazil\'s 27 stars show the sky over Rio de Janeiro on the morning the republic was declared.',
  },
  {
    id: 'flag-one-star',
    theme: 'flags',
    text: 'A country whose flag has exactly one star (a sun does not count)',
    valid: [
      'ao', 'az', 'bf', 'cd', 'cf', 'cl', 'cm', 'cu', 'dj', 'dz', 'et', 'gh', 'gw', 'il',
      'jo', 'kp', 'lr', 'ly', 'ma', 'md', 'mh', 'mm', 'mr', 'my', 'mz', 'nr', 'pk', 'py',
      'sn', 'so', 'sr', 'ss', 'tg', 'tl', 'tn', 'tr', 'vn', 'zw',
    ],
    lenient: ['tw'],
    c: 0.3,
    note: 'Jordan\'s white star has seven points, one for each verse of the Quran\'s opening chapter.',
  },
  {
    id: 'flag-sun',
    theme: 'flags',
    text: 'A country whose flag has a sun',
    valid: ['ag', 'ar', 'bo', 'ec', 'kg', 'ki', 'kz', 'mk', 'mw', 'na', 'np', 'ph', 'rw', 'tw', 'uy'],
    // checked: Afghanistan's emblem has small rising-sun rays under the takbir.
    lenient: ['jp', 'bd', 'ne', 'mn', 'mh', 'my', 'af'],
    c: 0.2,
    note: 'Kyrgyzstan\'s sun frames the crossed roof poles of a yurt, seen from inside.',
  },

  // ------------------------------------------------------------------ Crosses
  {
    id: 'flag-union-jack',
    theme: 'flags',
    text: 'A country whose flag includes the Union Jack',
    valid: ['gb', 'au', 'nz', 'fj', 'tv'],
    c: 0,
    note: 'Tuvalu\'s nine stars are placed to match the layout of its nine islands.',
  },
  {
    id: 'flag-nordic-cross',
    theme: 'flags',
    text: 'A country whose flag has a Nordic cross (shifted towards the flagpole)',
    valid: ['dk', 'fi', 'is', 'no', 'se'],
    c: 0.1,
    note: 'Denmark\'s red and white design is the oldest of them and the model for the rest.',
  },
  {
    id: 'flag-cross',
    theme: 'flags',
    text: 'A country whose flag features a Christian-style cross (Union Jacks and emblems count)',
    valid: [
      'ch', 'dk', 'fi', 'is', 'no', 'se', 'gr', 'ge', 'to', 'dm', 'do', 'mt', 'sk', 'gb',
      'au', 'nz', 'fj', 'tv', 'rs', 'va', 'md',
    ],
    lenient: ['jm', 'bi', 'me', 'li', 'es', 'sm', 'pt'],
    c: 0.2,
    note: 'Dominica\'s cross is striped in yellow, black and white, standing for the Trinity.',
  },
  {
    id: 'flag-red-cross',
    theme: 'flags',
    text: 'A country whose flag has a red cross (a Union Jack counts)',
    valid: ['gb', 'au', 'nz', 'fj', 'tv', 'ge', 'to', 'is'],
    lenient: ['mt'],
    c: 0.4,
    note: 'Georgia\'s flag has five red crosses: one large and four small.',
  },

  // ------------------------------------------------------------ Living things
  {
    id: 'flag-bird',
    theme: 'flags',
    text: 'A country whose flag features a bird (even inside an emblem)',
    valid: [
      'al', 'bo', 'dm', 'ec', 'eg', 'fj', 'gt', 'ki', 'kz', 'md', 'me', 'mx', 'pg', 'rs',
      'ug', 'zm', 'zw',
    ],
    lenient: ['bn'],
    c: 0.3,
    note: 'Dominica\'s sisserou parrot is found nowhere else on Earth.',
  },
  {
    id: 'flag-animal',
    theme: 'flags',
    text: 'A country whose flag features an animal, real or mythical (even inside an emblem)',
    valid: [
      'ad', 'al', 'bo', 'bt', 'dm', 'ec', 'eg', 'es', 'fj', 'gt', 'ki', 'kz', 'lk', 'md',
      'me', 'mx', 'pg', 'rs', 'ug', 'zm', 'zw',
    ],
    lenient: ['hr', 'mt', 'vu', 'bn'],
    c: 0.3,
    note: 'Andorra\'s coat of arms includes two red cows from the old county of Béarn.',
  },
  {
    id: 'flag-plant',
    theme: 'flags',
    text: 'A country whose flag features a tree, leaf or other plant (even inside an emblem)',
    valid: [
      'af', 'bo', 'bz', 'ca', 'cy', 'do', 'ec', 'er', 'fj', 'gd', 'gq', 'gt', 'ht', 'lb',
      'lk', 'md', 'mx', 'py', 'sm', 'sv', 'tm', 'vu',
    ],
    lenient: ['es', 'rs'],
    c: 0.4,
    note: 'The yellow and red shape near Grenada\'s hoist is a nutmeg, the island\'s famous spice.',
  },

  // ------------------------------------------------------------------- Objects
  {
    id: 'flag-weapon',
    theme: 'flags',
    text: 'A country whose flag features a weapon (even inside an emblem)',
    valid: ['ao', 'bb', 'bo', 'gt', 'ht', 'ke', 'lk', 'mz', 'om', 'sa', 'sz'],
    // checked: El Salvador removed: its arms show flags on finial-topped poles, no weapon.
    lenient: ['ec', 'do', 'ir', 'mt', 'bz'],
    c: 0.6,
    note: 'Mozambique\'s flag is the only national flag with a modern rifle, an AK-47.',
  },
  {
    id: 'flag-tool',
    theme: 'flags',
    text: 'A country whose flag features a working tool such as a hoe, saw or cogwheel',
    valid: ['ao', 'bz', 'mz'],
    lenient: ['bo', 'ec', 'ht', 'va'],
    c: 0.8,
    note: 'Belize\'s coat of arms shows the axes and saw of the mahogany trade.',
  },
  {
    id: 'flag-building',
    theme: 'flags',
    text: 'A country whose flag features a building such as a temple, castle or tower',
    valid: ['kh', 'af', 'es', 'pt', 'sm'],
    lenient: ['bo', 'kg'],
    c: 0.6,
    note: 'San Marino\'s three towers stand on the peaks of Monte Titano.',
  },
  {
    id: 'flag-crown',
    theme: 'flags',
    text: 'A country whose flag features a crown',
    valid: ['es', 'li', 'me', 'rs', 'sm', 'tj'],
    lenient: ['hr', 'va'],
    c: 0.5,
    note: 'Liechtenstein added its gold crown after finding its flag matched Haiti\'s at the 1936 Olympics.',
  },
  {
    id: 'flag-text',
    theme: 'flags',
    text: 'A country whose flag has writing on it (even inside an emblem)',
    valid: [
      'ad', 'af', 'bn', 'bo', 'br', 'bz', 'do', 'eg', 'es', 'gq', 'gt', 'ht', 'iq', 'ir',
      'ni', 'py', 'sa', 'sm', 'sv',
    ],
    // checked: Serbia's four firesteels are widely read as the Cyrillic letter С.
    lenient: ['mt', 'rs'],
    c: 0.5,
    note: 'Iran\'s flag repeats "God is great" 22 times along the edges of its white stripe.',
  },
  {
    id: 'flag-circle',
    theme: 'flags',
    text: 'A country whose flag has a circle or disc (a sun with rays does not count)',
    valid: [
      'bd', 'bi', 'br', 'bz', 'dm', 'et', 'gd', 'in', 'jp', 'kp', 'kr', 'la', 'ne', 'pw',
      'py', 'tn', 'ug',
    ],
    // checked: Antigua's half sun added to match Malawi's.
    lenient: [
      'ar', 'uy', 'kz', 'kg', 'mk', 'na', 'mw', 'ph', 'tw', 'rw', 'ki', 'mn', 'cv', 'pt', 'ni',
      'sv', 'vu', 'ag',
    ],
    c: 0.3,
    note: 'Palau\'s yellow disc is a full moon, set slightly towards the flagpole.',
  },

  // ---------------------------------------------------------------- Shapes
  {
    id: 'flag-hoist-triangle',
    theme: 'flags',
    text: 'A country whose flag has a triangle pointing in from the flagpole side',
    valid: [
      'bs', 'cu', 'cz', 'dj', 'er', 'gq', 'gy', 'jo', 'km', 'mz', 'ph', 'ps', 'sd', 'ss',
      'st', 'tl', 'vu', 'za', 'zw',
    ],
    lenient: ['bh', 'qa', 'kw', 'jm', 'bi', 'gd', 'ag', 'np'],
    c: 0.4,
    note: 'Czechia kept the blue triangle when Czechoslovakia split, though it had been agreed neither side would.',
  },
  {
    id: 'flag-diagonal',
    theme: 'flags',
    text: 'A country whose flag has a diagonal stripe',
    valid: ['bn', 'bi', 'cd', 'cg', 'jm', 'kn', 'mh', 'na', 'sb', 'sc', 'tt', 'tz'],
    lenient: ['ba', 'bt', 'pg', 'gd', 'za', 'vu', 'gb', 'au', 'nz', 'fj', 'tv'],
    c: 0.4,
    note: 'The Seychelles\' five bands fan out from the bottom corner by the flagpole.',
  },
  {
    id: 'flag-vertical-tricolour',
    theme: 'flags',
    text: 'A country whose flag is a vertical tricolour (three upright stripes in three different colours, emblems allowed)',
    valid: [
      'ad', 'af', 'be', 'ci', 'cm', 'fr', 'gn', 'ie', 'it', 'ml', 'md', 'mx', 'ro', 'sn',
      'td', 'vc',
    ],
    // checked: Sri Lanka's green, orange and maroon blocks read as three upright bands, like Zambia's.
    lenient: ['bb', 'ca', 'gt', 'mn', 'ng', 'pe', 'zm', 'lk'],
    c: 0.2,
    note: 'Chad and Romania fly almost the same flag; Chad\'s blue is only a shade darker.',
  },
  {
    id: 'flag-horizontal-tricolour',
    theme: 'flags',
    text: 'A country whose flag is a horizontal tricolour (three stripes in three different colours, emblems allowed)',
    valid: [
      'am', 'az', 'bg', 'bo', 'co', 'de', 'ec', 'ee', 'eg', 'et', 'ga', 'hr', 'hu', 'in',
      'iq', 'ir', 'lt', 'lu', 'ls', 'ly', 'mm', 'mw', 'ne', 'nl', 'rs', 'ru', 'rw', 'si',
      'sk', 'sl', 'sy', 'tj', 've', 'ye', 'gh',
    ],
    // checked: Ghana was missing (red-yellow-green with a star). Mauritania is a two-colour
    // triband like Austria; Suriname is a two-colour triband with thin edging like Botswana.
    lenient: [
      'gm', 'ke', 'uz', 'at', 'lv', 'lb', 'ar', 'hn', 'ni', 'sv', 'la', 'es', 'bw', 'kh',
      'ae', 'gq', 'jo', 'kw', 'ps', 'sd', 'ss', 'mr', 'sr',
    ],
    c: 0.2,
    note: 'Take away its coat of arms and Slovenia\'s flag would be identical to Russia\'s.',
  },

  // ---------------------------------------------------------------- Colours
  {
    id: 'flag-two-colours',
    theme: 'flags',
    text: 'A country whose flag uses exactly two colours (every colour counts, even inside an emblem)',
    valid: [
      'al', 'at', 'bd', 'bh', 'ca', 'ch', 'cn', 'dk', 'fi', 'fm', 'ge', 'gr', 'hn', 'id',
      'il', 'jp', 'kg', 'kz', 'lv', 'ma', 'mc', 'mk', 'ng', 'pe', 'pk', 'pl', 'pw', 'qa',
      'sa', 'se', 'sg', 'so', 'tn', 'to', 'tr', 'ua', 'vn',
    ],
    c: 0.8,
    note: 'Albania\'s two-headed eagle makes it one of the few flags in just red and black.',
  },
  {
    id: 'flag-red-white',
    theme: 'flags',
    text: 'A country whose flag uses only red and white',
    // checked: Qatar's maroon counts as red under the header rule, as Latvia's carmine does.
    valid: [
      'at', 'bh', 'ca', 'ch', 'dk', 'ge', 'id', 'jp', 'lv', 'mc', 'pe', 'pl', 'qa', 'sg', 'tn',
      'to', 'tr',
    ],
    lenient: ['mt'],
    c: 0.3,
    note: 'Indonesia and Monaco share the same red-over-white design, differing only in shape.',
  },
  {
    id: 'flag-red-white-blue',
    theme: 'flags',
    text: 'A country whose flag uses only red, white and blue',
    valid: [
      'au', 'cl', 'cr', 'cu', 'cz', 'fr', 'gb', 'is', 'kp', 'la', 'lr', 'lu', 'nl', 'no',
      'np', 'nz', 'pa', 'ru', 'sk', 'th', 'tw', 'us', 'ws',
    ],
    lenient: ['kh'],
    c: 0.3,
    note: 'Nepal\'s red, white and blue flag is the only national flag that is not a rectangle.',
  },
  {
    id: 'flag-green-yellow-red',
    theme: 'flags',
    text: 'A country whose flag uses green, yellow and red (all three must appear)',
    valid: [
      'bf', 'bj', 'bo', 'cf', 'cg', 'cm', 'dm', 'er', 'et', 'gd', 'gh', 'gn', 'gw', 'gy',
      'km', 'kn', 'lk', 'lt', 'ml', 'mm', 'mr', 'mu', 'mz', 'na', 'pt', 'sc', 'sn', 'sr',
      'ss', 'st', 'tg', 'tj', 'tm', 'vu', 'za', 'zw',
    ],
    lenient: [
      'gq', 'ec', 'bz', 'mx', 'md', 'me', 'sv', 'gt', 'ht', 'es', 'do', 'zm', 'sm',
      'fj', 'ni', 'py',
    ],
    c: 0.3,
    // checked: Afghanistan removed: its emblem is all white, so the flag has no yellow.
    note: 'Many African flags borrowed these colours from Ethiopia, a symbol of independence.',
  },
  {
    id: 'flag-no-red',
    theme: 'flags',
    text: 'A country whose flag has no red at all',
    valid: [
      'ar', 'ba', 'bb', 'br', 'bs', 'bw', 'ci', 'cy', 'ee', 'fi', 'fm', 'ga', 'gr', 'hn',
      'ie', 'il', 'in', 'jm', 'kz', 'lc', 'ls', 'mh', 'ne', 'ng', 'nr', 'pk', 'pw', 'rw',
      'sa', 'sb', 'se', 'sl', 'so', 'tz', 'ua', 'uy', 'vc', 'xk',
    ],
    // checked: Guatemala (quetzal's breast), Nicaragua and El Salvador (red caps, rainbows) and
    // Vatican City (red cord) all show red, so they are removed.
    lenient: ['bt'],
    c: 0.5,
    note: 'Jamaica\'s is the only national flag with no red, white or blue in it.',
  },
  {
    id: 'flag-orange',
    theme: 'flags',
    text: 'A country whose flag has orange on it',
    valid: ['am', 'bt', 'ci', 'cy', 'ie', 'in', 'lk', 'mh', 'ne', 'zm'],
    lenient: ['ni', 'sv', 'bz', 'ki'],
    c: 0.5,
    note: 'Cyprus\'s map is copper-orange, after the metal the island gave its name to.',
  },
  {
    id: 'flag-purple',
    theme: 'flags',
    text: 'A country whose flag has purple on it (even a small detail)',
    valid: ['dm', 'ni', 'sv'],
    // checked: Spain's lion of León is heraldic purple (drawn pinkish-purple in the game's flag).
    lenient: ['bz', 'es'],
    c: 0.9,
    note: 'Purple dye was once so costly that almost no flag used it; Dominica\'s parrot is the boldest exception.',
  },
  {
    id: 'flag-canton',
    theme: 'flags',
    text: 'A country whose flag has a separate rectangle in its top corner by the flagpole (a canton)',
    valid: ['au', 'cl', 'fj', 'gr', 'lr', 'my', 'nz', 'tg', 'to', 'tv', 'tw', 'us', 'ws'],
    lenient: ['uy', 'pa', 'do', 'mt'],
    c: 0.5,
    note: 'Liberia modelled its flag on the United States\' but kept just one star.',
  },
];
