// More prompts whose answers are countries: food, sport, animals, history, transport, screen, records.
// The bank is heavy on letters, borders and areas; these bring the rest of the world in.
//
// Every list was read from the source in the comment above it, in December 2026. Facts that move
// are pinned to a year in the text. Borderline answers are in `lenient`, so nobody is told they are
// wrong for a fair answer. Checked by scratch/check-more-countries.ts.
import type { Theme } from '../types.ts';

export interface MoreCountry {
  /** 'mc-' plus a slug whose first word is the topic, e.g. 'mc-food-coffee'. */
  id: string;
  theme: Theme;
  /** Starts "A country…", no full stop, under 80 characters. */
  text: string;
  /** Every country that clearly fits (ISO alpha-2, lower case). */
  valid: string[];
  /** Fits only on some readings, or just missed the cut. Accepted, never marked wrong. */
  lenient?: string[];
  /** How obscure the idea is, 0…1 (see DIFFICULTY.md). */
  c: number;
  /** One surprising true sentence shown after the answer. */
  note: string;
  /** Of 100 typical UK players, how many would give each answer. The likely ones only. */
  share: Record<string, number>;
}

/** 'fr de it' → ['fr', 'de', 'it'] */
const w = (s: string): string[] => s.split(' ');

export const MORE_COUNTRIES: MoreCountry[] = [
  // ───────────────────────── Food and drink ─────────────────────────
  // https://www.fao.org/faostat/en/#data/QCL – Coffee, green, 2024
  { id: 'mc-food-coffee', theme: 'culture', text: "A country in the UN's top ten coffee growers for 2024", valid: w('br vn co id et ug in pe cf hn'), lenient: w('mx gt la gn cr ke'), c: 0.3,
    note: 'Vietnam grows more coffee than any country except Brazil.', share: { br: 38, co: 30, et: 7, ke: 5, vn: 4, pe: 3, id: 2, ug: 1, in: 1, cr: 2 } },
  // https://www.fao.org/faostat/en/#data/QCL – Cocoa beans, 2024
  { id: 'mc-food-cocoa', theme: 'culture', text: "A country in the UN's top ten cocoa growers for 2024", valid: w('ci id gh ec ng cm br pe sl co'), lenient: w('do ug cd pg tg'), c: 0.77,
    note: 'Cocoa trees come from South America, but most of the world\'s cocoa now grows in West Africa.', share: { gh: 27, br: 20, ci: 17, co: 9, pe: 6, ec: 6, ng: 5, cm: 2, id: 2 } },
  // https://www.fao.org/faostat/en/#data/QCL – Tea leaves, 2024
  { id: 'mc-food-tea', theme: 'culture', text: "A country in the UN's top ten tea growers for 2024", valid: w('cn in ke lk tr vn id bd ug ar'), lenient: w('jp mw rw np mm ir tz'), c: 0.25,
    note: 'Argentina makes the top ten, and most of the tea it exports goes to the United States, largely for iced tea.', share: { in: 42, cn: 24, lk: 16, ke: 7, jp: 3, tr: 1, bd: 1 } },
  // https://www.fao.org/faostat/en/#data/QCL – Wine, 2023
  { id: 'mc-food-wine', theme: 'culture', text: "A country in the UN's top ten wine makers for 2023", valid: w('fr it es us cn cl au za ar pt'), lenient: w('ru de ro nz ge md'), c: 0.15,
    note: 'China makes the top ten, but New Zealand does not.', share: { fr: 42, it: 21, es: 11, au: 6, cl: 4, za: 3, ar: 3, pt: 2, us: 2, nz: 1 } },
  // https://www.fao.org/faostat/en/#data/QCL – Beer of barley, malted, 2023
  { id: 'mc-food-beer', theme: 'culture', text: "A country in the UN's top ten beer makers for 2023", valid: w('cn us br mx de ru es pl za gb'), lenient: w('vn in co be cz nl jp ie'), c: 0.3,
    note: 'China brews more beer than any other country.', share: { de: 48, us: 10, gb: 9, be: 7, cz: 5, mx: 4, cn: 3, es: 3, ie: 3, pl: 2 } },
  // https://www.fao.org/faostat/en/#data/QCL – cheese items added up, 2023
  { id: 'mc-food-cheese', theme: 'culture', text: "A country in the UN's top ten cheese makers for 2023", valid: w('us de fr it pl nl tr ru eg ca'), lenient: w('es gb dk ar gr ch'), c: 0.25,
    note: 'The biggest cheese maker of all is the United States, not France or Italy.', share: { fr: 45, it: 14, nl: 11, ch: 9, gb: 5, us: 4, de: 3, gr: 2 } },
  // https://www.fao.org/faostat/en/#data/QCL – Bananas, 2024
  { id: 'mc-food-bananas', theme: 'culture', text: "A country in the UN's top ten banana growers for 2024", valid: w('in cn id ec br ng ph ao tz gt'), lenient: w('mx vn co cr do bi rw'), c: 0.79,
    note: 'India grows the most bananas but eats nearly all of them; Ecuador sells the most abroad.', share: { br: 27, ec: 13, in: 11, cr: 9, co: 7, ph: 5, id: 5, do: 4, mx: 3, gt: 3, ng: 2, cn: 2 } },
  // https://www.fao.org/faostat/en/#data/QCL – Potatoes, 2024
  { id: 'mc-food-potatoes', theme: 'culture', text: "A country in the UN's top ten potato growers for 2024", valid: w('cn in ua us ru de bd fr pk eg'), lenient: w('tr pe ca nl gb pl'), c: 0.4,
    note: 'China and India together grow more than a third of the world\'s potatoes.', share: { us: 20, cn: 13, ru: 11, de: 8, in: 8, fr: 8, pe: 7, gb: 7, pl: 6, ua: 4 } },
  // https://www.fao.org/faostat/en/#data/QCL – Rice, 2024
  { id: 'mc-food-rice', theme: 'culture', text: "A country in the UN's top ten rice growers for 2024", valid: w('in cn bd id vn th mm ph pk kh'), lenient: w('br jp us ng'), c: 0.15,
    note: 'Bangladesh is smaller than England and Wales put together, yet it is the third biggest rice grower.', share: { cn: 38, in: 26, th: 9, vn: 9, jp: 5, id: 3, bd: 2, pk: 2 } },
  // https://www.fao.org/faostat/en/#data/QCL – Olive oil, 2023
  { id: 'mc-food-olive-oil', theme: 'culture', text: "A country in the UN's top ten olive oil makers for 2023", valid: w('es it tr gr tn pt ma sy dz eg'), lenient: w('ar al jo au hr il lb ly'), c: 0.25,
    note: 'Spain makes far more olive oil than Italy and Greece do.', share: { it: 34, gr: 28, es: 24, tr: 3, pt: 3, ma: 1, tn: 1 } },
  // https://www.fao.org/faostat/en/#data/QCL – Avocados, 2024
  { id: 'mc-food-avocados', theme: 'culture', text: "A country in the UN's top ten avocado growers for 2024", valid: w('mx co do pe id ke br il et ht'), lenient: w('vn cl us au za es'), c: 0.74,
    note: 'Avocado comes from the Aztec word ahuacatl.', share: { mx: 56, br: 9, pe: 8, us: 5, es: 4, co: 4, il: 3, cl: 2, ke: 2 } },
  // https://www.fao.org/faostat/en/#data/QCL – Pineapples, 2024
  { id: 'mc-food-pineapples', theme: 'culture', text: "A country in the UN's top ten pineapple growers for 2024", valid: w('cr ph id br cn in ng mx th co'), lenient: w('ao vn gh do us'), c: 0.81,
    note: 'Pineapples were so costly in Georgian Britain that hosts rented one to show off at dinner.', share: { br: 24, cr: 16, th: 11, us: 9, ph: 8, mx: 7, in: 5, co: 4, id: 4, gh: 2 } },
  // https://www.fao.org/faostat/en/#data/QCL – Dates, 2024
  { id: 'mc-food-dates', theme: 'culture', text: "A country in the UN's top ten date growers for 2024", valid: w('sa eg dz ir pk iq sd om tn ae'), lenient: w('ly cn ma kw il jo'), c: 0.75,
    note: 'A date palm stands above two crossed swords on Saudi Arabia\'s national emblem.', share: { sa: 24, eg: 19, ir: 10, ma: 8, ae: 7, iq: 7, il: 4, tn: 4, dz: 3, pk: 2, jo: 2 } },
  // https://www.fao.org/faostat/en/#data/QCL – Kiwi fruit, 2024
  { id: 'mc-food-kiwi', theme: 'culture', text: "A country in the UN's top ten kiwi fruit growers for 2024", valid: w('cn nz it gr ir cl tr fr us pt'), lenient: w('es jp in kr'), c: 0.79,
    note: 'Kiwi fruit came from China as the Chinese gooseberry; New Zealand growers renamed it.', share: { nz: 60, cn: 9, it: 8, us: 4, fr: 3, es: 3, gr: 3, cl: 2 } },
  // https://www.fao.org/faostat/en/#data/QCL – Honey, 2024
  { id: 'mc-food-honey', theme: 'culture', text: "A country in the UN's top ten honey makers for 2024", valid: w('cn in tr et ir ar br ru us mx'), lenient: w('ua ca es tz nz'), c: 0.84,
    note: 'Manuka honey is famous, but New Zealand is nowhere near the top ten.', share: { nz: 26, cn: 16, us: 14, tr: 9, in: 6, ru: 5, mx: 3, br: 3, es: 3, ca: 3 } },
  // https://www.fao.org/faostat/en/#data/QCL – Almonds, in shell, 2024
  { id: 'mc-food-almonds', theme: 'culture', text: "A country in the UN's top ten almond growers for 2024", valid: w('us au es tr ma ir pt it tn af'), lenient: w('dz sy cn gr'), c: 0.85,
    note: 'California grows most of the world\'s almonds, and needs over a million beehives to do it.', share: { us: 33, es: 16, it: 9, tr: 7, ir: 6, ma: 6, au: 5, gr: 3, pt: 3 } },
  // https://www.fao.org/faostat/en/#data/QCL – Hazelnuts, in shell, 2024
  { id: 'mc-food-hazelnuts', theme: 'culture', text: "A country in the UN's top ten hazelnut growers for 2024", valid: w('tr it us az cl ge cn ir pl rs'), lenient: w('fr kg es'), c: 0.96,
    note: 'Türkiye grows most of the world\'s hazelnuts, and a lot of them end up in chocolate spread.', share: { tr: 36, it: 23, us: 13, fr: 6, cn: 4, ge: 2, ir: 2, pl: 2 } },
  // https://www.fao.org/faostat/en/#data/QCL – Cashew nuts, in shell, 2024
  { id: 'mc-food-cashews', theme: 'culture', text: "A country in the UN's top ten cashew growers for 2024", valid: w('ci in tz vn gh bj br bf mz id'), lenient: w('ph gw ng ml kh'), c: 0.95,
    note: 'Each cashew hangs outside its own fruit, below a juicy "apple".', share: { in: 38, br: 15, vn: 13, id: 6, ng: 4, gh: 4, mz: 3, tz: 3, ci: 2 } },
  // https://www.fao.org/faostat/en/#data/QCL – Vanilla, raw, 2024 (French Polynesia also ranks near the cut)
  { id: 'mc-food-vanilla', theme: 'culture', text: "A country in the UN's top ten vanilla growers for 2024", valid: w('mg id mx pg cn tr km to ug'), lenient: w('mw ke zw vu fr'), c: 0.96,
    note: 'Vanilla is the pod of an orchid that has to be pollinated by hand almost everywhere it grows.', share: { mg: 62, mx: 10, id: 7, cn: 4, tr: 2, ug: 2, fr: 1, ke: 2 } },
  // https://www.fao.org/faostat/en/#data/QCL – Cloves (whole stems), raw, 2024
  { id: 'mc-food-cloves', theme: 'culture', text: "A country in the UN's top ten clove growers for 2024", valid: w('id mg tz km lk ke cn my gd'), lenient: w('in'), c: 0.92,
    note: 'Until the 1700s nearly every clove on Earth came from a few small islands in Indonesia.', share: { in: 25, id: 24, lk: 12, mg: 11, tz: 9, cn: 7, my: 3 } },
  // https://www.fao.org/faostat/en/#data/QCL – Hop cones, 2024
  { id: 'mc-food-hops', theme: 'culture', text: "A country in the UN's top ten hop growers for 2024", valid: w('de et us cn cz pl si kp al es'), lenient: w('gb nz fr jp au be'), c: 0.96,
    note: 'Slovenia, smaller than Wales, is one of the world\'s big hop growers.', share: { de: 38, gb: 20, us: 13, cz: 8, be: 6, pl: 3, nz: 2, cn: 2 } },
  // https://www.fao.org/faostat/en/#data/QCL – Meat of camels, fresh or chilled, 2024
  { id: 'mc-food-camel-meat', theme: 'culture', text: "A country in the UN's top ten camel meat producers for 2024", valid: w('sd ke sa so ae cn et eg mr tm'), lenient: w('om dz ne mn ma qa'), c: 0.94,
    note: 'Australia has hundreds of thousands of wild camels, brought over to cross the outback.', share: { eg: 28, sa: 25, ae: 8, ma: 7, sd: 6, so: 4, ke: 3, mn: 3, et: 2, cn: 2 } },
  // https://www.fao.org/faostat/en/#data/QCL – Meat of sheep, fresh or chilled, 2024
  { id: 'mc-food-lamb', theme: 'culture', text: "A country in the UN's top ten lamb and mutton producers for 2024", valid: w('cn in au tr nz dz sd uz gb td'), lenient: w('pk ir sy ru gr'), c: 0.35,
    note: 'China produces more lamb and mutton than Australia and New Zealand put together.', share: { nz: 48, gb: 21, au: 14, cn: 4, tr: 3, in: 3 } },

  // ───────────────────────── Shops and restaurants ─────────────────────────
  // https://en.wikipedia.org/wiki/Lidl – stores by country, December 2026
  { id: 'mc-shops-lidl', theme: 'culture', text: 'A country with a Lidl supermarket at the end of 2026', valid: w('de fr gb pl it es nl ro cz be pt at gr hu se fi us ch ie sk dk bg hr lt rs si lv cy ee lu mt'), c: 0.15,
    note: 'Lidl gave up on Norway in 2008, only four years after arriving.', share: { de: 38, gb: 25, fr: 9, es: 7, it: 3, ie: 3, pl: 3, us: 3, nl: 1, pt: 1 } },
  // https://en.wikipedia.org/wiki/Aldi – geographic distribution, December 2026
  { id: 'mc-shops-aldi', theme: 'culture', text: 'A country with an Aldi supermarket at the end of 2026', valid: w('au at be cn fr de hu ie it lu nl pl pt si es ch gb us'), c: 0.2,
    note: 'Two brothers split Aldi in the early 1960s, reportedly in a row over whether to sell cigarettes.', share: { de: 38, gb: 24, us: 9, au: 6, fr: 6, es: 5, ie: 3, nl: 1, it: 1 } },
  // https://en.wikipedia.org/wiki/IKEA – first store opening in each location
  { id: 'mc-shops-ikea', theme: 'culture', text: 'A country with an IKEA store at the end of 2026', valid: w('se no dk ch de jp au ca at nl sg es fr is sa be kw us gb it hu pl cz ae sk tw fi my cn gr il pt tr ro cy ie do bg th qa lt eg jo hr id kr ma rs in lv bh si mx ph om cl ee co nz'), lenient: w('ua lu'), c: 0.08,
    note: 'New Zealand waited until December 2025 for its first IKEA.', share: { se: 48, gb: 18, us: 5, de: 5, fr: 4, no: 3, dk: 3, es: 2, fi: 1, au: 1, ie: 1 } },
  // https://en.wikipedia.org/wiki/List_of_Michelin_3-star_restaurants – 2026 guides
  { id: 'mc-shops-michelin', theme: 'culture', text: 'A country with a three-Michelin-star restaurant in the 2026 guides', valid: w('fr mc jp us es it cn de gb ch dk sg tw at be br no ae th nl si kr se'), c: 0.3,
    note: 'Michelin first gave out its guide free, to get drivers on the road wearing out their tyres.', share: { fr: 49, gb: 14, it: 8, jp: 7, es: 6, us: 4, dk: 3, ch: 1, de: 1 } },
  // https://en.wikipedia.org/wiki/List_of_countries_with_McDonald's_restaurants – former locations
  { id: 'mc-shops-mcdonalds-gone', theme: 'culture', text: "A country that once had McDonald's but had none at the end of 2026", valid: w('bb bo jm me is mk sm ru by ba kz lk'), lenient: w('ir'), c: 0.84,
    note: 'Barbados had just one, and it soon closed because too few people ate there.', share: { ru: 58, is: 14, by: 5, bo: 3, kz: 3, ir: 3, jm: 3, lk: 2, ba: 1 } },

  // ───────────────────────── Sport ─────────────────────────
  // https://en.wikipedia.org/wiki/Rugby_World_Cup https://en.wikipedia.org/wiki/National_team_appearances_in_the_Rugby_World_Cup – 1987–2023
  { id: 'mc-sport-rugby-wc-teams', theme: 'culture', text: "A country that has played in the men's Rugby World Cup (by 2023)", valid: w('ar au ca gb fj fr ie it jp nz ro to us zw ws ci za na es uy ge pt ru cl'), c: 0.15,
    note: 'Ivory Coast played in 1995 and has never been back.', share: { nz: 25, gb: 24, za: 14, au: 11, fr: 7, ie: 4, it: 2, fj: 2, jp: 2, ar: 2, ws: 1 } },
  // https://en.wikipedia.org/wiki/Rugby_World_Cup – hosts, including co-hosts of 1991, 1999 and 2007
  { id: 'mc-sport-rugby-wc-hosts', theme: 'culture', text: "A country that has staged men's Rugby World Cup matches (by 2023)", valid: w('nz au gb fr ie za jp'), c: 0.74,
    note: 'The same referee\'s whistle has started the first match of every tournament since 1987.', share: { gb: 28, za: 19, nz: 15, au: 13, fr: 12, jp: 9 } },
  // https://en.wikipedia.org/wiki/Cricket_World_Cup – teams' performances, 1975–2023
  { id: 'mc-sport-cricket-wc-teams', theme: 'culture', text: "A country that has played in the men's 50-over Cricket World Cup (by 2023)", valid: w('af au bd ca gb in ie ke na nl nz pk za lk ae zw'), lenient: w('ag bb dm gd gy jm kn lc vc tt tz ug zm'), c: 0.15,
    note: 'Kenya reached the semi-finals in 2003.', share: { in: 27, au: 21, gb: 17, pk: 9, za: 6, nz: 5, lk: 4, bd: 2, jm: 1 } },
  // https://en.wikipedia.org/wiki/List_of_Formula_One_Grands_Prix – host nations, 1950–2026: 34
  { id: 'mc-sport-f1-hosts', theme: 'culture', text: 'A country that has hosted a Formula One championship race (by 2026)', valid: w('ar au at az bh be br ca cn fr de hu in it jp my mx mc ma nl pt qa ru sa sg za kr es se ch tr ae gb us'), lenient: w('sm lu'), c: 0.12,
    note: 'Morocco held its only championship race in 1958.', share: { gb: 25, mc: 21, it: 9, us: 6, ae: 5, au: 5, be: 5, br: 4, fr: 3, es: 3, jp: 2, sg: 2, sa: 2, bh: 1 } },
  // https://en.wikipedia.org/wiki/List_of_Formula_One_World_Drivers'_Champions – by nationality: 15
  { id: 'mc-sport-f1-champions', theme: 'culture', text: 'A country that has produced a Formula One world champion (by 2026)', valid: w('gb de br ar au at fr fi nl it us es nz za ca'), c: 0.25,
    note: 'Jochen Rindt won the 1970 title for Austria after his death in practice at Monza.', share: { gb: 41, de: 16, nl: 11, br: 9, fi: 5, es: 4, it: 3, fr: 2, au: 2, at: 1, ar: 1 } },
  // https://en.wikipedia.org/wiki/UEFA_European_Championship – winners
  { id: 'mc-sport-euros-winners', theme: 'culture', text: "A country that has won the men's football Euros (by 2024)", valid: w('es it de fr nl dk gr pt ru cz'), lenient: w('sk'), c: 0.25,
    note: 'Denmark won in 1992 after failing to qualify: they were called up when Yugoslavia was banned.', share: { es: 25, it: 20, de: 17, fr: 13, pt: 7, gr: 6, dk: 4, nl: 3 } },
  // https://en.wikipedia.org/wiki/FIFA_World_Cup – results
  { id: 'mc-sport-worldcup-winners', theme: 'culture', text: "A country that has won the men's football World Cup (by 2026)", valid: w('br de it ar fr uy es gb'), c: 0.05,
    note: 'Uruguay has two titles and fewer people than Scotland.', share: { br: 32, gb: 20, de: 11, ar: 11, fr: 8, it: 6, es: 6, uy: 2 } },
  // https://en.wikipedia.org/wiki/2026_FIFA_World_Cup – qualified teams; Curaçao is not a state
  { id: 'mc-sport-worldcup-2026-teams', theme: 'culture', text: "A country that played in the 2026 men's World Cup", valid: w('au ir iq jp jo qa sa kr uz dz cv cd eg gh ci ma sn za tn ca ht mx pa us ar br co ec py uy nz at be ba hr cz gb fr de nl no pt es se ch tr'), c: 0.05,
    note: 'Cape Verde and Uzbekistan were both there for the first time.', share: { gb: 28, br: 14, fr: 9, es: 9, ar: 9, us: 6, de: 6, mx: 4, pt: 3, no: 2, ca: 2, nl: 1 } },
  // https://en.wikipedia.org/wiki/FIFA_Women's_World_Cup – hosts
  { id: 'mc-sport-womens-worldcup-hosts', theme: 'culture', text: "A country that has hosted the women's football World Cup (by 2023)", valid: w('cn se us de ca fr au nz'), c: 0.79,
    note: 'The first one, in China in 1991, had matches of only 80 minutes.', share: { au: 34, fr: 17, us: 13, nz: 10, ca: 8, de: 6, cn: 3, se: 2 } },
  // https://en.wikipedia.org/wiki/Africa_Cup_of_Nations – winners
  { id: 'mc-sport-afcon-winners', theme: 'culture', text: "A country that has won football's Africa Cup of Nations (by 2025)", valid: w('eg cm gh ng ci sn dz cd zm tn ma sd za et cg'), c: 0.73,
    note: 'Zambia won in 2012, in the city where a plane crash had killed most of its team in 1993.', share: { eg: 18, ng: 16, sn: 14, cm: 10, ma: 9, gh: 8, ci: 7, za: 5, dz: 4, tn: 2 } },
  // https://en.wikipedia.org/wiki/Copa_Am%C3%A9rica – winners
  { id: 'mc-sport-copa-winners', theme: 'culture', text: "A country that has won football's Copa América (by 2024)", valid: w('ar uy br py pe co cl bo'), c: 0.2,
    note: 'Bolivia won its only title in 1963, playing at home high in the Andes.', share: { ar: 38, br: 31, uy: 9, cl: 6, co: 6, pe: 2, py: 1 } },
  // https://en.wikipedia.org/wiki/Asian_Games – hosts
  { id: 'mc-sport-asian-games-hosts', theme: 'culture', text: 'A country that has hosted the Asian Games (by 2026)', valid: w('in ph jp id th ir kr cn qa'), c: 0.94,
    note: 'Bangkok has hosted four times, twice as a stand-in for cities that pulled out.', share: { cn: 29, jp: 27, in: 11, kr: 10, th: 5, qa: 4, id: 4, ph: 2 } },
  // https://en.wikipedia.org/wiki/Commonwealth_Games – editions
  { id: 'mc-sport-commonwealth-games', theme: 'culture', text: 'A country that has hosted the Commonwealth Games (by 2026)', valid: w('ca gb au nz jm my in'), c: 0.3,
    note: 'The first, in Canada in 1930, were called the British Empire Games.', share: { gb: 44, au: 22, in: 12, ca: 8, nz: 5, my: 2, jm: 2 } },
  // https://en.wikipedia.org/wiki/List_of_ATP_number_1_ranked_singles_tennis_players – by country, November 2026
  { id: 'mc-sport-tennis-men-no1', theme: 'culture', text: "A country with a men's world number one in tennis since 1973 (by 2026)", valid: w('us rs ch es cz se it au br gb ro de ru at cl'), lenient: w('sk'), c: 0.3,
    note: 'Marcelo Ríos of Chile got to number one without ever winning a Grand Slam singles title.', share: { gb: 23, es: 20, us: 17, ch: 14, rs: 13, it: 3, se: 2, de: 2, au: 1 } },
  // https://en.wikipedia.org/wiki/List_of_WTA_number_1_ranked_singles_tennis_players – by country, September 2026
  { id: 'mc-sport-tennis-women-no1', theme: 'culture', text: "A country with a women's world number one in tennis since 1975 (by 2026)", valid: w('us de ch rs be pl au dk ro by ru fr jp es kz cz'), lenient: w('me'), c: 0.79,
    note: 'Karolína Plíšková\'s twin sister Kristýna was a professional too.', share: { us: 47, ru: 10, pl: 8, au: 6, de: 6, ch: 4, be: 4, by: 3, jp: 3, dk: 2 } },
  // https://en.wikipedia.org/wiki/List_of_men's_major_championships_winning_golfers – by country
  { id: 'mc-sport-golf-majors', theme: 'culture', text: "A country with a winner of one of men's golf's four majors (by 2026)", valid: w('us gb za au es de ie zw fj ar nz fr ca jp kr se it'), c: 0.74,
    note: 'Fiji has three majors, all won by Vijay Singh.', share: { us: 38, gb: 26, ie: 9, es: 7, za: 6, au: 4, de: 2, se: 1, jp: 1 } },
  // https://en.wikipedia.org/wiki/List_of_Tour_de_France_Grands_D%C3%A9parts https://en.wikipedia.org/wiki/Tour_de_France – Grands Départs
  { id: 'mc-sport-tour-de-france-starts', theme: 'culture', text: "A country where the men's Tour de France has started (by 2026)", valid: w('fr nl be de es lu gb dk ie it mc ch'), c: 0.76,
    note: 'Amsterdam in 1954 was the first start outside France.', share: { fr: 43, gb: 20, be: 8, es: 7, nl: 6, it: 5, dk: 3, de: 2, lu: 1 } },
  // https://en.wikipedia.org/wiki/List_of_Tour_de_France_general_classification_winners
  { id: 'mc-sport-tour-de-france-winners', theme: 'culture', text: "A country with a winner of the men's Tour de France (by 2026)", valid: w('fr be es it gb lu si dk us ch nl ie de au co'), c: 0.3,
    note: 'Lance Armstrong lost his seven wins, but Greg LeMond\'s three still count for America.', share: { gb: 32, fr: 25, es: 9, us: 6, be: 6, it: 5, si: 3, dk: 3, nl: 2, au: 1 } },
  // https://en.wikipedia.org/wiki/Giro_d'Italia – starts outside Italy
  { id: 'mc-sport-giro-starts', theme: 'culture', text: "A country outside Italy where cycling's Giro d'Italia has started (by 2026)", valid: w('sm mc be va gr fr nl dk gb il hu al bg'), c: 0.96,
    note: 'The 1974 race set off from Vatican City after an audience with the Pope.', share: { fr: 33, gb: 13, nl: 11, be: 9, va: 6, sm: 5, mc: 4, gr: 3, hu: 2, dk: 2, al: 2 } },
  // https://en.wikipedia.org/wiki/World's_Strongest_Man – championships by country
  { id: 'mc-sport-strongest-man', theme: 'culture', text: "A country that has produced a World's Strongest Man winner (by 2026)", valid: w('us is gb pl lt fi ca ua se nl za no'), c: 0.79,
    note: 'Iceland has nine titles from fewer people than live in Bristol.', share: { gb: 30, is: 27, us: 15, no: 4, pl: 3, se: 3, ca: 2, fi: 2, ua: 2 } },
  // https://en.wikipedia.org/wiki/Ballon_d'Or – by player nationality
  { id: 'mc-sport-ballon-dor', theme: 'culture', text: "A country with a winner of the men's Ballon d'Or (by 2026)", valid: w('fr ar de nl pt gb it br es ru ua bg hr cz dk hu lr'), lenient: w('sk'), c: 0.25,
    note: 'George Weah, the 1995 winner, went on to be president of Liberia.', share: { ar: 34, pt: 26, br: 12, fr: 8, gb: 4, es: 3, nl: 2, hr: 2, it: 1 } },
  // https://en.wikipedia.org/wiki/List_of_European_Cup_and_UEFA_Champions_League_finals
  { id: 'mc-sport-champions-league', theme: 'culture', text: 'A country whose club has won the European Cup or Champions League (by 2026)', valid: w('es gb it de nl pt fr ro rs'), c: 0.15,
    note: 'Steaua Bucharest beat Barcelona in 1986 when Barcelona missed all four of their penalties.', share: { gb: 38, es: 28, de: 9, it: 8, fr: 7, nl: 3, pt: 2 } },
  // https://en.wikipedia.org/wiki/List_of_IIHF_World_Championship_medalists – medal table
  { id: 'mc-sport-ice-hockey', theme: 'culture', text: "A country that has won a men's ice hockey world championship (by 2026)", valid: w('ca ru cz se fi us gb sk'), c: 0.3,
    note: 'Great Britain were world champions in 1936, with a team mostly raised in Canada.', share: { ca: 42, us: 16, ru: 14, se: 8, fi: 7, cz: 3, gb: 2 } },
  // https://en.wikipedia.org/wiki/World_Baseball_Classic – results, 2006–2026; Puerto Rico is not a state
  { id: 'mc-sport-baseball', theme: 'culture', text: 'A country with a top-four finish in the World Baseball Classic (by 2026)', valid: w('jp cu kr do ve us nl mx it'), c: 0.84,
    note: 'Japan has won it three times.', share: { us: 44, jp: 28, cu: 8, mx: 5, kr: 3, do: 3, ve: 1 } },
  // https://en.wikipedia.org/wiki/Rugby_League_World_Cup – debut of national teams
  { id: 'mc-sport-rugby-league', theme: 'culture', text: "A country that has played in the men's Rugby League World Cup (by 2026)", valid: w('au fr gb nz pg fj ws za to ie lb ru it us gr jm'), c: 0.76,
    note: 'Rugby league is the national sport of Papua New Guinea.', share: { gb: 31, au: 30, nz: 15, fr: 5, za: 3, pg: 3, to: 2, ws: 2, ie: 2, fj: 2 } },
  // https://en.wikipedia.org/wiki/2024_Summer_Olympics_medal_table – after later changes
  { id: 'mc-sport-paris-africa-gold', theme: 'culture', text: 'A country in Africa that won a gold medal at the Paris 2024 Olympics', valid: w('ke dz za et eg tn bw ug ma'), c: 0.89,
    note: 'Botswana gave everyone an afternoon off after Letsile Tebogo won its first gold, in the 200 metres.', share: { ke: 41, za: 19, et: 13, eg: 4, ma: 4, dz: 3, bw: 2, ug: 2 } },
  // https://en.wikipedia.org/wiki/Tropical_nations_at_the_Winter_Olympics – African entries, tropical and not
  { id: 'mc-sport-africa-winter-olympics', theme: 'culture', text: 'A country in Africa that has competed at a Winter Olympics (by 2026)', valid: w('bj cm er et gh gw ke mg ng sn tg zw sz ma dz eg za'), c: 0.9,
    note: 'Ghana\'s first Winter Olympian learned to ski on a slope in Milton Keynes.', share: { za: 32, ng: 13, ke: 13, ma: 8, eg: 7, gh: 7, et: 4, dz: 2, zw: 2 } },

  // ───────────────────────── Song, stage and screen ─────────────────────────
  // https://en.wikipedia.org/wiki/List_of_Eurovision_Song_Contest_winners – Yugoslavia won with a Croatian band
  { id: 'mc-screen-eurovision-winners', theme: 'culture', text: 'A country that has won Eurovision (by 2026)', valid: w('at az be bg dk ee fi fr de gr ie il it lv lu mc nl no pt ru rs es se ch tr ua gb'), lenient: w('hr'), c: 0.08,
    note: 'The 1969 contest had no tie-break, so Britain, France, Spain and the Netherlands all won.', share: { gb: 26, se: 23, ua: 13, ie: 7, fi: 5, it: 4, il: 4, fr: 3, de: 3, no: 2, at: 2 } },
  // https://en.wikipedia.org/wiki/List_of_countries_in_the_Eurovision_Song_Contest
  { id: 'mc-screen-eurovision-never-won', theme: 'culture', text: 'A country that has entered Eurovision but never won (by 2026)', valid: w('al ad am au by ba hr cy cz ge hu is lt mt md me ma mk pl ro sm sk si'), c: 0.73,
    note: 'Morocco has entered just once, in 1980.', share: { au: 22, mt: 14, is: 13, pl: 9, cy: 7, hr: 5, ro: 5, cz: 3, hu: 3, al: 2, md: 2, lt: 2 } },
  // https://en.wikipedia.org/wiki/List_of_countries_by_number_of_Academy_Awards_for_Best_International_Feature_Film
  { id: 'mc-screen-oscar', theme: 'culture', text: "A country that has won the Oscar for best international film (by 2026)", valid: w('it fr jp es dk se de ru nl hu ar cz ch at ir pl mx ca no br dz tw gb cl ba za kr ci'), lenient: w('sk'), c: 0.73,
    note: 'Italy has won the most, thanks partly to Fellini.', share: { kr: 24, fr: 21, it: 10, de: 8, es: 8, jp: 5, mx: 4, dk: 3, br: 3, pl: 2 } },
  // https://en.wikipedia.org/wiki/Game_of_Thrones – filming locations
  { id: 'mc-screen-game-of-thrones', theme: 'culture', text: 'A country where Game of Thrones was filmed', valid: w('gb ca hr is mt ma es'), lenient: w('us'), c: 0.3,
    note: 'Malta\'s Azure Window, the backdrop to Daenerys\'s wedding, fell into the sea in 2017.', share: { gb: 38, hr: 27, is: 15, es: 7, mt: 3, ma: 2 } },
  // https://en.wikipedia.org/wiki/Race_Across_the_World – series 1–6 routes
  { id: 'mc-screen-race-across-world', theme: 'culture', text: "A country where a Race Across the World series began or ended (to 2026)", valid: w('gb sg mx ar ca jp id cn in it mn'), lenient: w('ma no br cl co my au'), c: 0.82,
    note: 'The first series ran from Greenwich to Singapore without a single flight.', share: { gb: 24, sg: 13, ca: 12, jp: 10, cn: 8, in: 8, ar: 7, mx: 6, id: 3 } },
  // https://en.wikipedia.org/wiki/Around_the_World_in_Eighty_Days – itinerary and plot
  { id: 'mc-screen-eighty-days', theme: 'culture', text: 'A country on the route in the book Around the World in Eighty Days', valid: w('gb fr it eg ye in sg cn jp us ie'), c: 0.76,
    note: 'There is no hot-air balloon trip in the book: that came from the 1956 film.', share: { gb: 24, fr: 19, in: 18, us: 9, cn: 7, eg: 6, jp: 4, it: 3 } },
  // https://en.wikipedia.org/wiki/Long_Way_Down – route
  { id: 'mc-screen-long-way-down', theme: 'culture', text: 'A country on Ewan McGregor\'s motorbike ride in Long Way Down', valid: w('gb fr it tn ly eg sd et ke ug rw tz mw zm na bw za'), c: 0.94,
    note: 'They began at John o\' Groats and finished at the southern tip of Africa.', share: { za: 34, gb: 17, ke: 8, eg: 7, fr: 5, et: 3, tz: 4, na: 3, bw: 2, sd: 2, it: 2 } },
  // https://en.wikipedia.org/wiki/Risk_(game) – territories on the classic board that share a present-day state's name
  { id: 'mc-screen-risk', theme: 'culture', text: 'A country named on the classic Risk board', valid: w('ar br pe ve is ua eg mg za af cn in jp mn id'), lenient: w('gb cd cg us au pg th ru'), c: 0.78,
    note: 'Risk was invented by Albert Lamorisse, who also won an Oscar for the film The Red Balloon.', share: { cn: 12, br: 12, jp: 11, ua: 10, gb: 9, in: 8, eg: 6, au: 5, mg: 5, ar: 4, is: 3, mn: 2, af: 2 } },
  // https://en.wikipedia.org/wiki/List_of_Miss_World_titleholders – by number of wins, 2026
  { id: 'mc-screen-miss-world', theme: 'culture', text: 'A country that has won Miss World (by 2026)', valid: w('in ve jm gb za us is se do cz pl cn ru pe at ar au nl th mx es ph ie tr ng il gr tt br gd fi de eg fr'), c: 0.74,
    note: 'India and Venezuela lead with six wins each.', share: { us: 20, br: 12, in: 12, gb: 11, ve: 9, za: 6, jm: 5, fr: 3, ph: 4, au: 2, se: 2, ie: 2, es: 1 } },
  // https://en.wikipedia.org/wiki/Legoland – parks
  { id: 'mc-screen-legoland', theme: 'culture', text: 'A country with a Legoland park (by 2026)', valid: w('gb dk de us jp my ae kr cn'), lenient: w('it'), c: 0.74,
    note: 'Lego comes from the Danish "leg godt", which means "play well".', share: { dk: 40, gb: 34, us: 10, de: 5, ae: 2, jp: 1, my: 1 } },

  // ───────────────────────── Animals ─────────────────────────
  // https://en.wikipedia.org/wiki/Panthera_leo_leo https://en.wikipedia.org/wiki/Panthera_leo_melanochaita – lion conservation units by country
  { id: 'mc-animals-lions', theme: 'physical', text: 'A country where lions live in the wild', valid: w('in bj bf ne ng cm cf td cd sd ss et so ke tz ug rw mz za zm mw bw na zw ao sn sz'), lenient: w('gn gw ml gh er ga ci tg'), c: 0.12,
    note: 'India\'s wild lions all live in one corner of one state, Gujarat.', share: { ke: 32, za: 27, tz: 13, bw: 6, zw: 4, na: 3, ug: 2, zm: 2, in: 2, ng: 2 } },
  // https://en.wikipedia.org/wiki/Tiger – population table by country
  { id: 'mc-animals-tigers', theme: 'physical', text: 'A country where tigers live in the wild', valid: w('bd bt cn in id my mm np ru th'), lenient: w('la vn kh kz kp'), c: 0.15,
    note: 'More than half of the world\'s wild tigers live in India.', share: { in: 60, cn: 9, ru: 7, id: 5, bd: 4, np: 3, th: 2, my: 2 } },
  // https://en.wikipedia.org/wiki/Asian_elephant – range; 13 range states
  { id: 'mc-animals-asian-elephants', theme: 'physical', text: 'A country in Asia where elephants live in the wild', valid: w('bd bt kh cn in id la my mm np lk th vn'), c: 0.18,
    note: 'Laos used to be called Lan Xang: the land of a million elephants.', share: { in: 53, th: 21, lk: 9, id: 3, cn: 2, np: 2, vn: 2, my: 1 } },
  // https://en.wikipedia.org/wiki/Gorilla https://en.wikipedia.org/wiki/Western_gorilla https://en.wikipedia.org/wiki/Eastern_gorilla https://en.wikipedia.org/wiki/Cross_River_gorilla
  { id: 'mc-animals-gorillas', theme: 'physical', text: 'A country where gorillas live in the wild', valid: w('ng cm cf gq ga cg ao cd rw ug'), c: 0.5,
    note: 'Mountain gorillas live in just three countries, and there are only about a thousand of them.', share: { rw: 28, cd: 23, ug: 20, cg: 6, cm: 5, ga: 2, ng: 2, cf: 2 } },
  // https://en.wikipedia.org/wiki/Chimpanzee – subspecies ranges
  { id: 'mc-animals-chimpanzees', theme: 'physical', text: 'A country where chimpanzees live in the wild', valid: w('cm cf gq ga cg cd ci gn lr ml sl gw sn gh ng ss ug rw bi tz zm'), lenient: w('ao ke bf bj tg'), c: 0.54,
    note: 'Jane Goodall watched chimps make tools at Gombe, in Tanzania.', share: { cd: 22, ug: 13, tz: 13, rw: 8, ke: 7, cm: 7, ng: 5, cg: 5, ga: 3, sl: 2 } },
  // https://en.wikipedia.org/wiki/Black_rhinoceros https://en.wikipedia.org/wiki/White_rhinoceros https://en.wikipedia.org/wiki/Indian_rhinoceros https://en.wikipedia.org/wiki/Javan_rhinoceros – ranges
  { id: 'mc-animals-rhinos', theme: 'physical', text: 'A country where rhinos live in the wild', valid: w('za na zw ke bw tz zm mw sz ug rw mz ao in np id'), lenient: w('td cd sn ls my bt'), c: 0.62,
    note: 'Fewer than a hundred Javan rhinos survive, all in one national park in Indonesia.', share: { za: 37, ke: 21, in: 7, zw: 7, na: 6, bw: 5, tz: 5, np: 2, id: 2 } },
  // https://en.wikipedia.org/wiki/Snow_leopard – range countries
  { id: 'mc-animals-snow-leopards', theme: 'physical', text: 'A country where snow leopards live in the wild', valid: w('af bt cn in kz kg mn np pk ru tj uz'), lenient: w('mm'), c: 0.81,
    note: 'Snow leopards can\'t roar.', share: { np: 25, ru: 19, cn: 14, mn: 9, in: 8, bt: 4, pk: 3, af: 3, kz: 2 } },
  // https://en.wikipedia.org/wiki/Jaguar – range
  { id: 'mc-animals-jaguars', theme: 'physical', text: 'A country where jaguars live in the wild', valid: w('mx bz gt hn ni cr pa co ve gy sr ec pe bo br py ar'), lenient: w('us fr sv uy'), c: 0.63,
    note: 'Belize has the world\'s first jaguar reserve.', share: { br: 53, mx: 8, pe: 7, co: 6, ar: 5, ec: 3, bo: 3, cr: 3, bz: 1 } },
  // https://en.wikipedia.org/wiki/Brown-throated_sloth https://en.wikipedia.org/wiki/Pale-throated_sloth https://en.wikipedia.org/wiki/Hoffmann's_two-toed_sloth https://en.wikipedia.org/wiki/Linnaeus's_two-toed_sloth – ranges
  { id: 'mc-animals-sloths', theme: 'physical', text: 'A country where sloths live in the wild', valid: w('hn ni cr pa co ve ec pe br bo gy sr'), lenient: w('py ar fr gt bz'), c: 0.58,
    note: 'Three-toed sloths climb down from their tree only about once a week, to go to the toilet.', share: { br: 39, cr: 28, pe: 6, pa: 5, co: 5, ec: 4, ve: 2 } },
  // https://en.wikipedia.org/wiki/Capybara – "all countries in South America except Chile"
  { id: 'mc-animals-capybaras', theme: 'physical', text: 'A country where capybaras live in the wild', valid: w('br ar uy py bo pe ec co ve gy sr'), lenient: w('pa fr us'), c: 0.65,
    note: 'Chile is the only South American country without them.', share: { br: 51, ar: 11, pe: 9, co: 6, ve: 4, bo: 4, ec: 3, uy: 1 } },
  // https://en.wikipedia.org/wiki/Humboldt_penguin https://en.wikipedia.org/wiki/Magellanic_penguin https://en.wikipedia.org/wiki/Gal%C3%A1pagos_penguin https://en.wikipedia.org/wiki/African_penguin https://en.wikipedia.org/wiki/Little_penguin – breeding
  { id: 'mc-animals-penguins', theme: 'physical', text: 'A country where penguins breed in the wild', valid: w('ar cl pe ec za na au nz'), lenient: w('gb fr no ao br uy'), c: 0.32,
    note: 'The Galápagos penguin, in Ecuador, is the only one that strays north of the Equator.', share: { za: 32, ar: 16, au: 13, cl: 12, nz: 11, gb: 3, ec: 2, pe: 1 } },
  // https://en.wikipedia.org/wiki/Atlantic_puffin – breeding distribution; Denmark by way of the Faroe Islands and Greenland
  { id: 'mc-animals-puffins', theme: 'physical', text: 'A country where puffins nest, counting its territories', valid: w('is no gb ie dk ca us ru fr'), lenient: w('se jp'), c: 0.68,
    note: 'About six in ten of the world\'s Atlantic puffins nest in Iceland.', share: { gb: 47, is: 27, no: 7, ie: 6, dk: 3, ca: 3 } },
  // https://en.wikipedia.org/wiki/Reindeer – distribution, wild and herded
  { id: 'mc-animals-reindeer', theme: 'physical', text: 'A country where reindeer roam, wild or herded', valid: w('no se fi ru us ca dk is mn cn gb'), lenient: w('fr ee'), c: 0.15,
    note: 'Britain has a free-ranging herd, in the Cairngorms.', share: { fi: 32, no: 24, se: 13, ru: 7, ca: 7, is: 4, gb: 4, dk: 2 } },
  // https://en.wikipedia.org/wiki/Moose – Europe and Asia, North America
  { id: 'mc-animals-moose', theme: 'physical', text: 'A country where moose live in the wild', valid: w('ca us no se fi ru ee lv lt pl by ua cz mn cn kz'), lenient: w('sk de ro md'), c: 0.12,
    note: 'In Europe the same animal is usually called an elk.', share: { ca: 57, us: 13, se: 8, no: 7, fi: 4, ru: 3, pl: 1 } },
  // https://en.wikipedia.org/wiki/Wolverine – distribution
  { id: 'mc-animals-wolverines', theme: 'physical', text: 'A country where wolverines live in the wild', valid: w('ca us ru no se fi mn cn'), lenient: w('ee lv'), c: 0.7,
    note: 'A wolverine is a giant weasel, no bigger than a medium-sized dog.', share: { ca: 48, us: 24, ru: 8, no: 5, fi: 4, se: 4 } },
  // https://en.wikipedia.org/wiki/Saltwater_crocodile – distribution
  { id: 'mc-animals-saltwater-crocs', theme: 'physical', text: 'A country where saltwater crocodiles live in the wild', valid: w('au in id my bn pg sb lk bd mm ph sg tl pw vu'), lenient: w('th vn kh fm'), c: 0.66,
    note: 'They ride ocean currents, and one turned up on Iwo Jima, in Japan.', share: { au: 69, id: 6, in: 4, my: 3, pg: 3, ph: 2, th: 2, lk: 1 } },

  // ───────────────────────── History ─────────────────────────
  // https://en.wikipedia.org/wiki/Post-Soviet_states
  { id: 'mc-history-ussr', theme: 'regions', text: 'A country that was once part of the Soviet Union', valid: w('ru ua by ee lv lt md ge am az kz uz tm kg tj'), c: 0.12,
    note: 'Kazakhstan was the last republic to declare independence, ten days before the Soviet Union ended.', share: { ua: 27, ru: 24, ee: 9, lv: 8, lt: 8, by: 6, ge: 6, kz: 4, az: 1, am: 1, uz: 1 } },
  // https://en.wikipedia.org/wiki/Yugoslavia
  { id: 'mc-history-yugoslavia', theme: 'regions', text: 'A country that was once part of Yugoslavia', valid: w('si hr ba rs me mk xk'), c: 0.2,
    note: 'Slovenia\'s fight for independence in 1991 lasted ten days.', share: { rs: 27, hr: 26, ba: 20, si: 9, mk: 5, me: 5, xk: 4 } },
  // https://en.wikipedia.org/wiki/Warsaw_Pact – members, including the Soviet republics as they are now
  { id: 'mc-history-warsaw-pact', theme: 'regions', text: 'A country with land that was once in the Warsaw Pact', valid: w('al bg cz sk de hu pl ro ru ua by ee lv lt md ge am az kz uz tm tj kg'), c: 0.64,
    note: 'Albania walked out in 1968, after the pact invaded Czechoslovakia.', share: { pl: 34, ru: 21, de: 9, hu: 8, ro: 7, cz: 5, ua: 4, bg: 3, sk: 1 } },
  // https://en.wikipedia.org/wiki/Roman_province https://en.wikipedia.org/wiki/Roman_Empire – provinces
  { id: 'mc-history-roman-empire', theme: 'regions', text: 'A country with land that was once in the Roman Empire', valid: w('it fr es pt gb be nl lu de ch li at hu hr si ba rs me mk al xk gr bg ro tr cy mt sy lb il ps jo eg ly tn dz ma mc ad sm va'), lenient: w('iq am md ua ge sk cz sa sd az ir kw ru ye'), c: 0.05,
    note: 'One Roman emperor, Septimius Severus, was born in Libya and died in York.', share: { it: 30, gb: 22, fr: 11, es: 7, gr: 7, eg: 5, de: 4, tr: 3, tn: 1, ly: 1 } },
  // https://en.wikipedia.org/wiki/Territorial_evolution_of_the_Ottoman_Empire https://en.wikipedia.org/wiki/List_of_Ottoman_Empire_territories – extent
  { id: 'mc-history-ottoman-empire', theme: 'regions', text: 'A country with land that was once in the Ottoman Empire', valid: w('tr gr bg mk al xk me rs ba hr hu ro md ua cy ge am sy lb il ps jo iq kw sa ye eg ly tn dz sd er qa'), lenient: w('az ru dj so et bh ae sk si at pl it ir om ma td ss ne'), c: 0.58,
    note: 'The Ottoman Empire outlived the First World War, ending in 1922.', share: { tr: 48, gr: 11, eg: 6, bg: 5, sy: 4, iq: 4, rs: 3, hu: 3, il: 2, ro: 2, al: 2 } },
  // https://en.wikipedia.org/wiki/Austria-Hungary – borders of 1914
  { id: 'mc-history-austria-hungary', theme: 'regions', text: 'A country with land that was in Austria-Hungary in 1914', valid: w('at hu cz sk si hr ba it pl ua ro rs me'), lenient: w('cn'), c: 0.56,
    note: 'Its last navy chief, Admiral Horthy, went on to rule Hungary, which had no coast left.', share: { at: 33, hu: 27, cz: 9, sk: 6, rs: 5, hr: 4, si: 3, ba: 3, pl: 2, ro: 2 } },
  // https://en.wikipedia.org/wiki/Inca_Empire – lead and extent
  { id: 'mc-history-inca-empire', theme: 'regions', text: 'A country with land that was once in the Inca Empire', valid: w('pe ec bo cl ar co'), c: 0.57,
    note: 'The Incas ran an empire the length of the Andes with knotted strings instead of writing.', share: { pe: 60, bo: 9, cl: 7, ec: 6, co: 6, ar: 4 } },
  // https://en.wikipedia.org/wiki/List_of_French_possessions_and_colonies – Africa
  { id: 'mc-history-french-africa', theme: 'regions', text: 'A country in Africa that was once ruled by France', valid: w('dz tn ma mr sn ml gn ci bf bj ne tg cm td cf cg ga dj mg km mu sc'), lenient: w('eg gm st ng lr ly'), c: 0.2,
    note: 'Chad, Gabon and Congo got their independence within a week of each other in 1960.', share: { dz: 30, ma: 17, ci: 11, sn: 10, tn: 8, ml: 6, cm: 4, mg: 3, td: 2, ne: 2 } },
  // https://en.wikipedia.org/wiki/List_of_countries_that_have_gained_independence_from_the_United_Kingdom
  { id: 'mc-history-british-africa', theme: 'regions', text: 'A country in Africa that was once ruled by Britain', valid: w('bw eg sz gm gh ke ls mw mu ng sc sl sd tz ug zm zw za ss so cm'), lenient: w('ly na er tg et'), c: 0.1,
    note: 'Zimbabwe was the last British colony in Africa to become independent, in 1980.', share: { za: 29, ke: 18, ng: 14, zw: 11, eg: 6, gh: 6, ug: 4, sd: 2, zm: 2, tz: 2 } },
  // https://en.wikipedia.org/wiki/German_colonial_empire – 1912 table
  { id: 'mc-history-german-colonies', theme: 'regions', text: 'A country outside Europe with land that was once a German colony', valid: w('cm tg na tz rw bi pg nr mh fm pw ws'), lenient: w('gh ng td ga cf cg ke mz sb cn'), c: 0.54,
    note: 'Papua New Guinea still has a Bismarck Sea.', share: { na: 40, tz: 13, cm: 13, tg: 5, rw: 4, pg: 4, ws: 3, cn: 2, gh: 2, ke: 2 } },
  // https://en.wikipedia.org/wiki/Dutch_Empire – former Dutch colonial possessions
  { id: 'mc-history-dutch-colonies', theme: 'regions', text: 'A country outside Europe with land that was once a Dutch colony', valid: w('id sr za lk in my tw br gh mu gy us bd'), lenient: w('tt jp ca ao st sn ir cl au mr th kh tl vn ye bj'), c: 0.79,
    note: 'New York was New Amsterdam until the English took it in 1664.', share: { za: 34, id: 24, sr: 13, us: 7, in: 3, lk: 3, gy: 2, br: 2, my: 1 } },
  // https://en.wikipedia.org/wiki/Spanish_Empire https://en.wikipedia.org/wiki/Spanish_colonization_of_the_Americas
  { id: 'mc-history-spanish-americas', theme: 'regions', text: 'A country in the Americas with land that was once ruled by Spain', valid: w('mx gt sv hn ni cr pa cu do co ve ec pe bo py uy ar cl us jm tt'), lenient: w('ht bz gy bb gd lc bs ca ag br'), c: 0.08,
    note: 'Jamaica was Spanish for over 140 years before the English took it in 1655.', share: { mx: 32, ar: 13, pe: 10, co: 9, cl: 7, cu: 6, ve: 4, us: 3, bo: 3, ec: 2, cr: 1 } },
  // https://en.wikipedia.org/wiki/Year_of_Africa https://en.wikipedia.org/wiki/Decolonisation_of_Africa
  { id: 'mc-history-africa-1960', theme: 'regions', text: 'A country in Africa that became independent in 1960', valid: w('cm tg mg cd so bj ne bf ci td cf cg ga sn ml ng mr'), c: 0.66,
    note: 'Seventeen African countries became independent that year.', share: { ng: 25, sn: 10, ci: 9, cd: 9, cm: 8, ml: 6, mg: 5, so: 5, td: 4, ne: 3 } },
  // https://en.wikipedia.org/wiki/Marshall_Plan – expenditures
  { id: 'mc-history-marshall-plan', theme: 'regions', text: 'A country that got money from the Marshall Plan after the Second World War', valid: w('at be lu dk fr de gr is ie it nl no pt se tr gb'), lenient: w('ch'), c: 0.58,
    note: 'Britain got more Marshall money than any other country, including Germany.', share: { de: 41, gb: 23, fr: 14, it: 6, nl: 3, be: 2, at: 2, gr: 1 } },
  // https://en.wikipedia.org/wiki/Enlargement_of_the_European_Union – 2004, 2007, 2013
  { id: 'mc-history-eu-2004', theme: 'culture', text: 'A country that joined the European Union in 2004 or later', valid: w('cy cz ee hu lv lt mt pl sk si bg ro hr'), c: 0.25,
    note: 'Ten countries joined on the same day: 1 May 2004.', share: { pl: 28, ro: 14, hr: 11, bg: 8, hu: 7, ee: 6, lv: 5, cz: 5, lt: 4, si: 3, mt: 2, cy: 1 } },
  // https://en.wikipedia.org/wiki/Geographical_renaming https://en.wikipedia.org/wiki/List_of_countries_that_have_gained_independence_from_the_United_Kingdom – countries, with pre-independence names
  { id: 'mc-history-renamed', theme: 'culture', text: 'A country that has changed its name since 1900', valid: w('th ir lk mm bf bj zw zm mw gh ls bw sz cd mk cv tl kh ie et iq jo bd bz vu tv ki gy tr id ws mg cf na ml nr sr cz gq gw dj tz sa ph om'), lenient: w('ci ru cn kr kp vn la eg sy lb il ps ye ae my sg pk in rs me ba hr si md by kz uz tm tj kg ge am az ua ee lv lt cg ga td ne gn sn tg cm bi rw ug ke mz ao so er sd ss ly ma mr sl mu km de at hu sk pg sb fm mh pw jm bn np mn za mv st lr es pt gr al cu fj is xk gb br ve bo af au bg bh fi nz pl ro tw'), c: 0.2,
    note: 'Siam became Thailand in 1939, went back to being Siam in 1945, then changed to Thailand again.', share: { zw: 15, lk: 14, mm: 11, th: 9, ir: 9, tr: 7, mk: 7, sz: 5, cz: 4, bf: 3, cd: 3, bd: 2, gh: 2 } },
  // https://en.wikipedia.org/wiki/Commonwealth_realm
  { id: 'mc-history-king-charles', theme: 'culture', text: 'A country with King Charles as its head of state', valid: w('ag au bs bz ca gd jm nz pg kn lc vc sb tv gb'), c: 0.12,
    note: 'Tuvalu has voted twice on dropping the monarchy, and kept it both times.', share: { gb: 34, au: 23, ca: 21, nz: 9, jm: 4, bs: 1, bz: 1 } },
  // https://en.wikipedia.org/wiki/List_of_current_monarchies
  { id: 'mc-history-monarchies-outside-europe', theme: 'culture', text: 'A country outside Europe with a king, queen, emperor, sultan or emir', valid: w('bh bt bn kh sz jp jo kw ls my ma om qa sa th to ae'), lenient: w('ag au bs bz ca gd jm nz pg kn lc vc sb tv'), c: 0.25,
    note: 'Malaysia\'s nine sultans and rulers take turns to be king, five years at a time.', share: { sa: 26, th: 15, jo: 12, jp: 11, ma: 7, bn: 6, ae: 5, om: 3, qa: 3, my: 2 } },

  // ───────────────────────── Getting around ─────────────────────────
  // https://en.wikipedia.org/wiki/Left-_and_right-hand_traffic – list of countries
  { id: 'mc-travel-drives-left', theme: 'culture', text: 'A country that drives on the left', valid: w('ag au bs bd bb bt bw bn cy dm sz fj gd gy in id ie jm jp ke ki ls mw my mv mt mu mz na nr np nz pk pg kn lc vc ws sc sg sb za lk sr tz th tl to tt tv ug gb zm zw'), c: 0.05,
    note: 'Samoa switched to the left in 2009, so people could use cheap cars from Australia and New Zealand.', share: { gb: 32, au: 19, jp: 11, ie: 9, nz: 6, in: 6, za: 4, cy: 3, mt: 3, th: 1 } },
  // https://en.wikipedia.org/wiki/Left-_and_right-hand_traffic – Africa
  { id: 'mc-travel-drives-left-africa', theme: 'culture', text: 'A country in Africa that drives on the left', valid: w('bw sz ke ls mw mu mz na sc za tz ug zm zw'), c: 0.7,
    note: 'Mozambique was Portuguese, but it drives on the left to match its neighbours.', share: { za: 49, ke: 18, zw: 7, ug: 4, tz: 4, bw: 3, zm: 2, mu: 2, na: 2 } },
  // https://en.wikipedia.org/wiki/Left-_and_right-hand_traffic – Americas
  { id: 'mc-travel-drives-left-americas', theme: 'culture', text: 'A country in the Americas that drives on the left', valid: w('ag bs bb dm gd gy jm kn lc vc sr tt'), c: 0.56,
    note: 'Guyana and Suriname are the only two on the South American mainland.', share: { jm: 37, bb: 22, bs: 9, tt: 8, ag: 5, lc: 5, gy: 4, gd: 2, sr: 1 } },
  // https://en.wikipedia.org/wiki/List_of_metro_systems
  { id: 'mc-travel-metro-europe', theme: 'culture', text: 'A country in Europe with a metro or underground railway', valid: w('at by be bg cz dk fi fr de gr hu it nl no pl pt ro ru es se ch tr ua gb'), lenient: w('am az ge kz rs'), c: 0.08,
    note: 'Budapest opened its first underground line in 1896, four years before Paris.', share: { gb: 42, fr: 26, de: 7, es: 6, it: 5, cz: 2, hu: 2, ru: 2, pt: 1 } },
  // https://en.wikipedia.org/wiki/Pan-American_Highway – route
  { id: 'mc-travel-pan-american', theme: 'culture', text: 'A country on the Pan-American Highway', valid: w('ca us mx gt sv hn ni cr pa co ec pe cl ar'), lenient: w('bo br py uy ve'), c: 0.25,
    note: 'There is a gap of about 100 km in it: nobody has built a road through the Darién jungle.', share: { us: 32, mx: 15, br: 9, ca: 8, ar: 8, pa: 7, pe: 6, cl: 5, co: 4 } },
  // https://en.wikipedia.org/wiki/Interrail – coverage; San Marino and others have no railway
  { id: 'mc-travel-interrail', theme: 'culture', text: 'A country where an Interrail pass was valid in 2026', valid: w('at li be ba bg hr cz dk ee fi fr mc de gb gr hu ie it lv lt lu me nl mk no pl pt ro rs sk si es ch se tr'), c: 0.05,
    note: 'Interrail began in 1972, for people aged 21 and under.', share: { fr: 33, de: 17, it: 12, es: 8, nl: 6, be: 4, gb: 4, ch: 3, at: 2, hr: 2, cz: 2 } },
  // https://en.wikipedia.org/wiki/List_of_busiest_airports_by_passenger_traffic – 2025, ranks 1–25; Hong Kong counts for China
  { id: 'mc-travel-busiest-airports', theme: 'culture', text: "A country with one of the world's 25 busiest airports in 2025", valid: w('us ae jp cn gb tr in kr fr sg nl es my de th'), lenient: w('id qa mx ca sa'), c: 0.15,
    note: 'Atlanta was the busiest, with over 106 million passengers.', share: { us: 35, gb: 28, ae: 15, cn: 3, nl: 3, jp: 3, fr: 3, de: 2, sg: 2, in: 1 } },
  // https://en.wikipedia.org/wiki/List_of_countries_without_an_airport
  { id: 'mc-travel-no-airport', theme: 'culture', text: 'A country with no airport inside its borders', valid: w('ad li mc sm va ps'), c: 0.55,
    note: 'Monaco has a heliport: the flight to Nice takes about seven minutes.', share: { va: 34, mc: 25, li: 15, sm: 9, ad: 8, ps: 2 } },
  // https://en.wikipedia.org/wiki/Mains_electricity_by_country – type G
  { id: 'mc-travel-uk-plug', theme: 'culture', text: 'A country outside the UK where some sockets take a UK plug', valid: w('bh bd bz bt bw bn kh cy dm gm gh gd gy iq ie jo ke kw lb mw my mv mt mu mm ng om pk qa rw kn lc vc sa sc sl sg so ss lk sd tz ug ae ye zm zw'), lenient: w('cn id np ag bb tt vn sv gt'), c: 0.66,
    note: 'Hong Kong, Singapore and Malaysia all use the British three-pin plug.', share: { ie: 40, cy: 14, mt: 13, ae: 7, sg: 6, my: 4, ke: 2, qa: 2, lk: 1, ng: 1 } },
  // https://en.wikipedia.org/wiki/North_American_Numbering_Plan – members
  { id: 'mc-travel-dialling-code-1', theme: 'culture', text: 'A country you phone by dialling +1', valid: w('ag bs bb ca dm do gd jm kn lc vc tt us'), c: 0.3,
    note: 'Canada, the United States and much of the Caribbean all share one numbering plan.', share: { us: 77, ca: 12, jm: 2, bb: 2, bs: 1 } },
  // https://en.wikipedia.org/wiki/International_vehicle_registration_code – single letters
  { id: 'mc-travel-one-letter-car-code', theme: 'spelling', text: 'A country whose international car sticker is a single letter', valid: w('at be de es fr ga hu it jp lu mt no pt qa se th va zm'), lenient: w('kh ro ps'), c: 0.65,
    note: 'Spain is E, for España, and Germany is D, for Deutschland.', share: { fr: 33, de: 26, it: 12, es: 10, be: 4, pt: 2, se: 2, jp: 1 } },
  // https://en.wikipedia.org/wiki/Country_code_top-level_domain – compared with the English name (Kosovo has no official one)
  { id: 'mc-travel-web-address', theme: 'spelling', text: 'A country whose web address starts with a different letter from its name', valid: w('ae ch ci de dz es fm gq hr kh km kn kp kr lc lk mk rs sv sz td vc ws za'), lenient: w('xk cd cg gb tl mm bs gm nl va'), c: 0.73,
    note: 'Croatia is .hr, from Hrvatska.', share: { de: 38, es: 29, ch: 11, za: 6, hr: 5, ae: 1, kr: 1 } },

  // ───────────────────────── Clubs, science and records ─────────────────────────
  // https://en.wikipedia.org/wiki/Nuclear_power_by_country – countries with reactors in operation
  { id: 'mc-science-nuclear-power', theme: 'culture', text: 'A country with a working nuclear power station at the end of 2025', valid: w('us cn fr ru kr in ca jp ua gb es se pk cz sk be fi hu ch ae ar br by bg mx ro za ir nl am si'), lenient: w('bd'), c: 0.12,
    note: 'Germany switched off its last three reactors in April 2023.', share: { us: 25, gb: 23, fr: 18, ru: 9, cn: 5, jp: 5, ua: 3, ir: 2, in: 1 } },
  // https://en.wikipedia.org/wiki/European_Space_Agency – member states
  { id: 'mc-science-esa', theme: 'culture', text: 'A country in the European Space Agency at the end of 2025', valid: w('at be cz dk ee fi fr de gr hu ie it lu nl no pl pt ro si es se ch gb'), lenient: w('ca cy lv lt sk'), c: 0.2,
    note: 'ESA launches its big rockets from French Guiana, close to the Equator.', share: { gb: 25, fr: 28, de: 20, it: 8, es: 5, nl: 2, se: 1, be: 1 } },
  // https://en.wikipedia.org/wiki/List_of_countries_without_armed_forces – no standing army
  { id: 'mc-clubs-no-army', theme: 'culture', text: 'A country with no army of its own', valid: w('ad dm gd ki li mh fm nr pw lc vc ws sb tv vu va cr is mu mc pa'), lenient: w('sm ht kn'), c: 0.57,
    note: 'Costa Rica abolished its army in 1948 and turned the headquarters into a museum.', share: { va: 23, is: 19, mc: 13, cr: 13, li: 7, ad: 6, sm: 5, lc: 1, mu: 1 } },
  // https://en.wikipedia.org/wiki/OPEC – membership at the end of 2025; the UAE left in 2026
  { id: 'mc-clubs-opec', theme: 'culture', text: 'A country that was in OPEC, the oil producers\' club, at the end of 2025', valid: w('dz cg gq ga ir iq kw ly ng sa ae ve'), c: 0.68,
    note: 'OPEC\'s headquarters are in Vienna, though Austria has never been a member.', share: { sa: 43, ae: 11, iq: 9, ir: 8, kw: 7, ve: 5, ng: 3, ly: 1 } },
  // https://en.wikipedia.org/wiki/BRICS – members in 2025
  { id: 'mc-clubs-brics', theme: 'culture', text: 'A country in the BRICS club at the end of 2025', valid: w('br cn eg et in id ir ru za ae'), lenient: w('sa'), c: 0.78,
    note: 'A Goldman Sachs economist from Manchester coined the name in 2001.', share: { br: 28, in: 18, cn: 18, ru: 16, za: 8, id: 1, ir: 1 } },
  // https://en.wikipedia.org/wiki/Comprehensive_and_Progressive_Agreement_for_Trans-Pacific_Partnership
  { id: 'mc-clubs-cptpp', theme: 'culture', text: 'A country in the CPTPP, the trans-Pacific trade pact, at the end of 2025', valid: w('au bn ca cl jp my mx nz pe sg vn gb'), lenient: w('cr'), c: 0.97,
    note: 'Britain joined in December 2024: its only Pacific land is the tiny Pitcairn Islands.', share: { jp: 23, au: 21, gb: 10, ca: 9, nz: 8, sg: 5, vn: 3, mx: 3, my: 2 } },
  // https://en.wikipedia.org/wiki/Caribbean_Community – full members; Montserrat is not a state
  { id: 'mc-clubs-caricom', theme: 'culture', text: 'A country in CARICOM, the Caribbean Community', valid: w('ag bs bb bz dm gd gy ht jm kn lc vc sr tt'), c: 0.55,
    note: 'Cuba and the Dominican Republic are not full members.', share: { jm: 37, bb: 20, tt: 9, bs: 7, ag: 4, lc: 5, ht: 3, gd: 3, gy: 1 } },
  // https://en.wikipedia.org/wiki/Antarctica – territorial claims
  { id: 'mc-clubs-antarctica', theme: 'regions', text: 'A country that claims a slice of Antarctica', valid: w('ar au cl fr nz no gb'), c: 0.68,
    note: 'Australia claims about two fifths of the whole continent.', share: { gb: 27, ar: 21, au: 14, no: 11, cl: 8, nz: 7, fr: 3 } },
  // https://en.wikipedia.org/wiki/World_Tourism_rankings – international arrivals, 2024
  { id: 'mc-records-most-visited', theme: 'numbers', text: 'A country in the top ten for foreign visitors in 2024', valid: w('fr es us tr it mx gb de jp gr'), lenient: w('th at'), c: 0.1,
    note: 'France had about 100 million foreign visitors, far more than its own population.', share: { fr: 25, es: 24, us: 18, gb: 8, it: 8, gr: 3, th: 3, jp: 3, tr: 1 } },
  // https://en.wikipedia.org/wiki/List_of_tallest_buildings – 350 m and above
  { id: 'mc-records-tall-buildings', theme: 'numbers', text: 'A country with a building over 350 metres tall (the Shard is 310)', valid: w('cn ae us my ru sa kr tw vn kw eg id tr ca'), lenient: w('jp'), c: 0.2,
    note: 'Egypt has Africa\'s tallest building, in the new capital it is building in the desert.', share: { ae: 44, us: 26, cn: 9, my: 6, sa: 3, tw: 3, jp: 2, kr: 1 } },
  // https://en.wikipedia.org/wiki/World_Happiness_Report – 2026 report
  { id: 'mc-records-happiest', theme: 'numbers', text: 'A country in the top ten of the World Happiness Report 2026', valid: w('fi is dk cr se no nl il lu ch'), lenient: w('nz mx ie'), c: 0.32,
    note: 'Costa Rica came fourth, ahead of Sweden and Norway.', share: { fi: 26, dk: 23, no: 16, se: 14, is: 5, ch: 4, nl: 3, nz: 2 } },
  // OWID average-height-of-men (NCD-RisC, men born in 1996) https://ourworldindata.org/grapher/average-height-of-men
  { id: 'mc-records-tallest-men', theme: 'numbers', text: 'A country in the top ten for the average height of men born in 1996', valid: w('nl be ee lv dk ba hr rs is cz'), lenient: w('de si no fr me ua sk se'), c: 0.84,
    note: 'Dutch men were among the shortest in Europe 200 years ago.', share: { nl: 45, no: 9, dk: 8, se: 8, de: 6, rs: 4, hr: 3, is: 3, ba: 1 } },
  // https://data.worldbank.org/indicator/SP.POP.TOTL – 2024 population, divided by the area in countries.json
  { id: 'mc-records-crowded', theme: 'numbers', text: 'A country with more than 500 people per square kilometre', valid: w('mc sg bh va mt mv bd ps bb tw mu nr sm lb rw kr bi'), lenient: w('il in km nl'), c: 0.84,
    note: 'If Britain were as crowded as Bangladesh, about 285 million people would live here.', share: { sg: 27, bd: 20, mc: 13, in: 10, va: 5, mt: 4, tw: 3, kr: 3, nl: 2 } },
  // https://data.worldbank.org/indicator/SP.POP.TOTL – 2024 population, divided by the area in countries.json
  { id: 'mc-records-empty', theme: 'numbers', text: 'A country with fewer than 10 people per square kilometre', valid: w('mn au na is gy sr ca ly bw mr kz ru cf ga'), lenient: w('bo'), c: 0.76,
    note: 'Mongolia is six times the size of the UK and has about as many people as Wales.', share: { ru: 20, is: 18, au: 15, mn: 14, ca: 13, na: 3, kz: 3, ly: 2 } },
  // UNESCO World Heritage List dataset whc001 https://data.unesco.org/explore/dataset/whc001/
  { id: 'mc-records-most-world-heritage', theme: 'numbers', text: 'A country in the top ten for UNESCO World Heritage Sites (2026)', valid: w('it cn fr de es in mx gb ru ir'), lenient: w('jp us br'), c: 0.2,
    note: 'Italy has the most, one ahead of China.', share: { it: 28, gb: 22, cn: 13, fr: 10, es: 8, in: 5, us: 2, mx: 1, de: 1 } },
  // https://data.unesco.org/explore/dataset/whc001/ – states with no entry
  { id: 'mc-records-no-world-heritage', theme: 'numbers', text: 'A country with no UNESCO World Heritage Site (by the end of 2026)', valid: w('bi bn bs bt dj gd gq gy kw li lr mc mv nr so sz tl to tt tv tw vc ws xk'), c: 0.75,
    note: 'Bhutan has none, for all its cliff-top monasteries.', share: { mc: 17, li: 11, kw: 9, mv: 8, tw: 7, bs: 6, so: 6, gd: 4, xk: 4, tt: 4, tv: 2, lr: 2 } },
  // https://ourworldindata.org/grapher/oil-production-by-country – (Energy Institute), 2024
  { id: 'mc-records-oil', theme: 'numbers', text: 'A country in the top ten oil producers for 2024', valid: w('us ru sa ca ir cn iq br ae kw'), lenient: w('mx no kz ng'), c: 0.12,
    note: 'Canada pumps more oil than Iran, Iraq or Kuwait.', share: { sa: 39, us: 18, ru: 14, ae: 6, iq: 5, ir: 4, kw: 4, no: 2, ca: 1 } },
  // https://en.wikipedia.org/wiki/List_of_countries_by_gold_production – USGS, 2024
  { id: 'mc-records-gold', theme: 'numbers', text: 'A country that mined 100 tonnes of gold or more in 2024', valid: w('cn ru au ca us kz mx gh uz za id pe'), lenient: w('br ml co tz bf sd'), c: 0.78,
    note: 'South Africa was the world\'s biggest gold miner until 2006.', share: { za: 40, au: 12, us: 9, cn: 8, ru: 7, gh: 7, pe: 3, ca: 3, br: 2 } },
  // https://en.wikipedia.org/wiki/List_of_countries_by_diamond_production – Kimberley Process, 2024
  { id: 'mc-records-diamonds', theme: 'numbers', text: 'A country in the top ten diamond miners for 2024', valid: w('ru bw ao ca cd za zw na ls sl'), lenient: w('tz gh gn au'), c: 0.81,
    note: 'Russia mines more diamonds than any other country.', share: { za: 51, cd: 9, sl: 8, bw: 7, ru: 6, ao: 3, na: 2, zw: 2, au: 2 } },
  // https://en.wikipedia.org/wiki/List_of_countries_by_lithium_production – USGS, 2024
  { id: 'mc-records-lithium', theme: 'numbers', text: 'A country in the top ten lithium miners for 2024', valid: w('au cl cn zw ar br ca na us bo'), lenient: w('pt ng'), c: 1,
    note: 'Bolivia has some of the biggest lithium deposits on Earth but mines hardly any.', share: { cn: 33, cl: 14, au: 11, us: 9, bo: 8, ar: 5, br: 4, ca: 2 } },
  // https://ourworldindata.org/grapher/cumulative-installed-wind-energy-capacity-gigawatts – , 2024
  { id: 'mc-records-wind', theme: 'numbers', text: 'A country in the top ten for wind power capacity in 2024', valid: w('cn us de in br es gb fr ca se'), lenient: w('au it tr dk nl'), c: 0.76,
    note: 'China has more wind power than the next nine countries put together.', share: { gb: 31, dk: 15, de: 14, cn: 12, nl: 7, us: 7, es: 3, fr: 2, se: 2 } },
  // https://ourworldindata.org/grapher/share-electricity-renewables – (Ember), 2024
  { id: 'mc-records-renewables', theme: 'numbers', text: 'A country that got over 95% of its electricity from renewables in 2024', valid: w('py np is et cd bt al cr uy no na ug sz mw sl'), lenient: w('tj ke lu ls cf'), c: 0.8,
    note: 'Paraguay shares the giant Itaipu dam with Brazil and sells it a lot of the power.', share: { is: 42, no: 27, cr: 8, bt: 3, np: 2, uy: 1, al: 1, ke: 1 } },
  // https://ourworldindata.org/grapher/installed-geothermal-capacity – (IRENA), 2024
  { id: 'mc-records-geothermal', theme: 'numbers', text: 'A country in the top ten for geothermal power capacity in 2024', valid: w('us id ph tr nz mx ke is it jp'), lenient: w('cr sv'), c: 0.96,
    note: 'The first geothermal power station opened in Tuscany before the First World War.', share: { is: 63, nz: 9, us: 7, jp: 4, it: 3, id: 2, ke: 1 } },
  // https://en.wikipedia.org/wiki/List_of_world_expositions – World Expos, 1851–2025
  { id: 'mc-records-world-expo', theme: 'culture', text: 'A country that has hosted a World Expo or world\'s fair (by 2025)', valid: w('gb fr at us es be it ht ca jp de cn ae au'), lenient: w('sa kz kr pt se fi il hu bg ie nz in br za dk nl ru vn gt cl jm pe th tr qa'), c: 0.74,
    note: 'The Eiffel Tower was built for the 1889 one and was meant to come down after 20 years.', share: { fr: 25, gb: 24, us: 15, jp: 10, ae: 8, cn: 4, es: 4, be: 2, it: 2 } },

  // ───────────────────────── Earth, clocks and maps ─────────────────────────
  // Smithsonian Global Volcanism Program, eruptions since 2010 https://volcano.si.edu/
  { id: 'mc-earth-volcano-since-2010', theme: 'physical', text: 'A country where a volcano has erupted since 2010, territories included', valid: w('it ye et er tz cd fr au nz to pg sb vu in id ph jp us ru mx gt sv ni cr co ec pe cl ar gb vc gd is es cv'), lenient: w('km cm az'), c: 0.08,
    note: 'One in the Red Sea made a brand new island for Yemen in 2011.', share: { is: 45, it: 21, id: 7, es: 6, us: 6, jp: 3, nz: 3, ph: 2, gt: 1 } },
  // https://en.wikipedia.org/wiki/Ring_of_Fire – distribution of volcanoes, by country
  { id: 'mc-earth-ring-of-fire', theme: 'physical', text: "A country on the Pacific's Ring of Fire", valid: w('cl ar bo pe ec co cr ni hn sv gt mx us ca ru jp tw ph id pg sb vu fj ws to nz'), lenient: w('pa my tl pw fm ki tv kr cn au'), c: 0.15,
    note: 'About 90 per cent of the world\'s earthquakes happen along it.', share: { jp: 33, id: 21, us: 9, ph: 8, nz: 7, cl: 6, pe: 2, mx: 3, ru: 1 } },
  // https://en.wikipedia.org/wiki/List_of_countries_without_rivers
  { id: 'mc-earth-no-rivers', theme: 'physical', text: 'A country with no permanent rivers', valid: w('dj ly kw mv qa sa ae ye bh mt mc va ki mh nr to tv'), lenient: w('li om bs bb ag kn sm km fm cv'), c: 0.66,
    note: 'Saudi Arabia is the biggest country with no permanent river.', share: { va: 18, sa: 15, mc: 14, mt: 11, ae: 8, qa: 7, mv: 6, kw: 5, ly: 3 } },
  // https://en.wikipedia.org/wiki/List_of_capital_cities_by_elevation – above 2,000 m
  { id: 'mc-earth-high-capital', theme: 'capitals', text: 'A country whose capital city is more than 2,000 metres up', valid: w('bo ec co et bt er ye mx'), lenient: w('af'), c: 0.69,
    note: 'La Paz is so high that visiting football teams often struggle for breath.', share: { bo: 25, ec: 14, mx: 16, co: 12, bt: 10, et: 6, af: 4 } },
  // https://en.wikipedia.org/wiki/List_of_national_capitals_by_latitude – London is at 51.5°N
  { id: 'mc-earth-capital-north-of-london', theme: 'capitals', text: 'A country whose capital city is further north than London', valid: w('pl nl de ie dk lt lv ee no se fi is by ru'), c: 0.12,
    note: 'Berlin, Warsaw and Amsterdam are all north of London; Prague and Kyiv are south.', share: { no: 24, se: 17, is: 13, fi: 11, dk: 11, ru: 7, ie: 5, de: 4, nl: 3 } },
  // Natural Earth 1:10m admin-0 countries https://www.naturalearthdata.com/ (northernmost point south of 0°)
  { id: 'mc-earth-all-south-of-equator', theme: 'physical', text: 'A country that lies wholly south of the Equator', valid: w('ao ar au bi bo bw cl fj km ls mg mu mw mz na nr nz pe pg py rw sb sc sz tl to tv tz uy vu ws za zm zw'), c: 0.08,
    note: 'Peru misses the Equator by only a few kilometres.', share: { au: 38, nz: 20, za: 14, ar: 11, cl: 4, na: 1, zw: 1, bw: 1, mg: 1, pe: 1 } },
  // https://en.wikipedia.org/wiki/40th_parallel_north
  { id: 'mc-earth-40-north', theme: 'physical', text: 'A country that the line of 40° north runs through', valid: w('es pt it al gr tr am az tm uz tj kg cn kp jp us'), c: 0.81,
    note: 'Madrid, Beijing, Philadelphia and Ankara all lie close to the line.', share: { us: 28, es: 20, it: 11, tr: 9, gr: 9, cn: 5, jp: 5, pt: 4 } },
  // https://en.wikipedia.org/wiki/List_of_time_zones_by_country
  { id: 'mc-earth-many-time-zones', theme: 'numbers', text: 'A country with more than one time zone, counting its territories', valid: w('fr ru us au gb ca nz br dk mx cl id ki cd ec fm nl mn pg pt za es'), lenient: w('kz no cy ua cn'), c: 0.1,
    note: 'France has the most, with 12, thanks to its islands around the world.', share: { us: 56, ru: 16, au: 10, ca: 7, br: 2, fr: 2 } },
  // https://en.wikipedia.org/wiki/List_of_time_zones_by_country – offsets of 30 and 45 minutes
  { id: 'mc-earth-half-hour-clocks', theme: 'numbers', text: 'A country where some clocks are half or quarter of an hour off the rest of us', valid: w('in lk np mm af ir au ca nz'), lenient: w('fr'), c: 0.97,
    note: 'Nepal is 5 hours and 45 minutes ahead of Greenwich.', share: { in: 47, au: 18, np: 10, ir: 5, lk: 4, ca: 3, af: 2, nz: 1 } },
  // https://en.wikipedia.org/wiki/Daylight_saving_time_by_country – 2026
  { id: 'mc-earth-clock-change', theme: 'culture', text: 'A country outside Europe where some clocks go forward for summer (2026)', valid: w('bs ca ht mx us cu lb il ps eg cl au nz'), lenient: w('cy dk gb ma fr'), c: 0.76,
    note: 'Egypt brought summer time back in 2023, after several years without it.', share: { us: 47, au: 17, ca: 13, nz: 6, mx: 2, il: 1, eg: 1 } },
];
