// Unit tests for Rare Air. Run: npm run test:quiz
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bank, build, data, atlas } from '../bank.ts';
import { tierOf, plain } from '../prompts.ts';
import { PLACES } from '../data/places-all.ts';
import { Matcher, norm, distance } from '../match.ts';
import { rarities, famLookup, LEVELS, DETOUR } from '../score.ts';
import { CAMPUS, CAMPUS_PICKS } from '../data/curated-campus.ts';
import { drawRun, drawDaily, family, inPool, dailyNumber, today, Seen, type Store } from '../pool.ts';
import { rng } from '../rng.ts';
import type { Prompt } from '../types.ts';

/** Everything, retired prompts included, and what's drawn from now on. */
const ALL = bank();
const B = ALL.filter(p => !p.retired);
const OLD_23 = ['place-mountain-uk', 'area-vs-ro', 'place-es-atlantic', 'cur-rand', 'lake-chad', 'cap-nbr-cm', 'place-za-landlocked'];
const OLD_05 = ['pop-vs-gh', 'place-volcano-in-us', 'ctry-cap-start-v', 'place-waterfall-south-america', 'place-de-coast', 'nbr-gn', 'place-pl-all'];
const m = new Matcher(atlas);
const fam = famLookup(atlas);
const get = (id: string) => B.find(p => p.id === id)!;

// ------------------------------------------------------------------ the bank

test('the bank is big and every prompt is well formed', () => {
  assert.ok(B.length >= 1000, `only ${B.length} prompts`);
  assert.ok(B.every(p => p.valid.length >= 4), 'every prompt has at least four right answers');
  const seen = new Set<string>();
  for (const p of ALL) {
    assert.ok(!seen.has(p.id), `duplicate id ${p.id}`);
    seen.add(p.id);
    assert.ok(/^Name /.test(p.text) && !p.text.endsWith('.'), `${p.id}: text "${p.text}"`);

    assert.equal(new Set(p.valid).size, p.valid.length, `${p.id}: repeated valid answer`);
    for (const k of p.lenient) assert.ok(!p.valid.includes(k), `${p.id}: ${k} is both valid and lenient`);
    for (const k of [...p.valid, ...p.lenient]) {
      const e = atlas.get(k);
      assert.ok(e, `${p.id}: unknown answer ${k}`);
      assert.equal(e!.kind, p.kind, `${p.id}: ${k} is a ${e!.kind}, the prompt wants a ${p.kind}`);
    }
    assert.ok(p.d >= 0 && p.d <= 1);
    assert.equal(p.tier, tierOf(p.d));
  }
});

test('every difficulty and every theme has a real pool', () => {
  for (const tier of ['easy', 'medium', 'hard'] as const) {
    const n = B.filter(p => p.tier === tier).length;
    assert.ok(n >= 150, `only ${n} ${tier} prompts`);
  }
  for (const theme of [...new Set(B.map(p => p.theme))]) {
    const n = B.filter(p => p.theme === theme).length;
    assert.ok(n >= 25, `only ${n} ${theme} prompts`);
  }
});

test('the bank is deterministic', () => {
  assert.ok(JSON.stringify(build()) === JSON.stringify(ALL));
});

test('generated answer lists are right on known cases', () => {
  const has = (id: string, ...want: string[]) => { for (const w of want) assert.ok(get(id).valid.includes(w), `${id} should include ${w}`); };
  const not = (id: string, ...bad: string[]) => { for (const b of bad) assert.ok(![...get(id).valid, ...get(id).lenient].includes(b), `${id} should not accept ${b}`); };
  has('nbr-de', 'fr', 'pl', 'at', 'ch', 'dk', 'nl', 'be', 'lu', 'cz');
  assert.equal(get('nbr-de').valid.length, 9);
  not('nbr-de', 'it', 'gb');
  has('start-b', 'br', 'be', 'bt', 'bo', 'bs', 'gb'); // The Bahamas; Britain
  not('start-b', 'cd', 'ru');
  has('a-to-a', 'al', 'dz', 'ad', 'ao', 'ar', 'am', 'au', 'at', 'ag');
  has('cur-euro', 'fr', 'bg', 'hr', 'me', 'xk', 'va');
  not('cur-euro', 'gb', 'ch', 'pl');
  has('cap-cont-europe', 'fr:0', 'gb:0');
  assert.ok(get('cap-cont-africa').valid.includes('za:1') && get('cap-cont-africa').valid.includes('za:2'), 'South Africa has three capitals');
  assert.ok(get('cap-cont-europe').lenient.includes('nl:1'), 'The Hague: seat of government, accepted');
  assert.ok(get('cap-cont-africa').valid.includes('za:0'), 'Pretoria');
  not('cap-cont-asia', 'il:0');
  has('landlocked', 'bo', 'py', 'ch', 'at', 'np', 'mn', 'et');
  not('landlocked', 'pe', 'cl', 'mm');
  // France borders Brazil only through French Guiana: accepted, never wrong, never valid.
  assert.ok(get('nbr-fr').lenient.includes('br') && !get('nbr-fr').valid.includes('br'));
  assert.equal(plain('The Gambia'), 'GAMBIA');
  assert.equal(plain("Côte d'Ivoire"), 'COTE DIVOIRE');
});

// ------------------------------------------------------------------ matching

test('matching forgives case, accents, punctuation, "the" and short forms', () => {
  const c = (s: string) => { const r = m.resolve(s, 'country'); return r.status === 'match' ? r.key : r.status; };
  assert.equal(c('brazil'), 'br');
  assert.equal(c('  BRAZIL '), 'br');
  assert.equal(c("Côte d'Ivoire"), 'ci');
  assert.equal(c('cote divoire'), 'ci');
  assert.equal(c('Ivory Coast'), 'ci');
  assert.equal(c('UK'), 'gb');
  assert.equal(c('Great Britain'), 'gb');
  assert.equal(c('USA'), 'us');
  assert.equal(c('the united states'), 'us');
  assert.equal(c('Holland'), 'nl');
  assert.equal(c('Burma'), 'mm');
  assert.equal(c('Swaziland'), 'sz');
  assert.equal(c('Czech Republic'), 'cz');
  assert.equal(c('Turkey'), 'tr');
  assert.equal(c('St Kitts & Nevis'), 'kn');
  assert.equal(c('Saint Kitts and Nevis'), 'kn');
  assert.equal(c('Bosnia'), 'ba');
  assert.equal(c('Niger'), 'ne');
  assert.equal(c('Nigeria'), 'ng');
  assert.equal(c('Dominica'), 'dm');
  assert.equal(c('Dominican Republic'), 'do');
  assert.equal(c('Guinea'), 'gn');
  assert.equal(c('Equatorial Guinea'), 'gq');
  assert.equal(c('Papua New Guinea'), 'pg');
  assert.equal(c('Georgia'), 'ge');
  assert.equal(c('Samoa'), 'ws');
});

test('typos are fixed only when one place is that close', () => {
  const r = m.resolve('Brazl', 'country');
  assert.equal(r.status, 'match');
  if (r.status === 'match') { assert.equal(r.key, 'br'); assert.ok(r.typo); }
  const k = m.resolve('Kazakstan', 'country');
  assert.ok(k.status === 'match' && k.key === 'kz');
  const l = m.resolve('Liechtenstien', 'country');
  assert.ok(l.status === 'match' && l.key === 'li');
  // Two places equally close ("Irat": Iraq or Iran?) means asking, not guessing.
  const irat = m.resolve('Irat', 'country');
  assert.equal(irat.status, 'suggest');
  if (irat.status === 'suggest') assert.deepEqual(irat.options.map(o => o.key).sort(), ['iq', 'ir']);
  // Random words never land on an answer by themselves: at most they offer a guess.
  for (const w of ['james', 'hello', 'banana', 'pizza', 'asdf', 'country', 'nothing', 'dog']) {
    assert.notEqual(m.resolve(w, 'country').status, 'match', w);
  }
});

test('bad spelling is forgiven: sounds-alike and common slips', () => {
  const cases: [string, string][] = [
    ['Columbia', 'co'], ['Phillipines', 'ph'], ['Isreal', 'il'], ['Lichtenstein', 'li'], ['Equador', 'ec'], ['Irak', 'iq'],
    ['Afganistan', 'af'], ['Azerbijan', 'az'], ['Madagasgar', 'mg'], ['Mozambik', 'mz'], ['Zimbabway', 'zw'], ['Venezuala', 've'],
    ['Nicuragua', 'ni'], ['Guatamala', 'gt'], ['Kirgizstan', 'kg'], ['Swizerland', 'ch'], ['Austrailia', 'au'], ['Belguim', 'be'],
    ['Seirra Leone', 'sl'], ['Morroco', 'ma'], ['Bangledesh', 'bd'], ['Veitnam', 'vn'], ['Uraguay', 'uy'], ['Sweeden', 'se'],
    ['Hungery', 'hu'], ['Malasia', 'my'], ['Bulgeria', 'bg'], ['Rwnada', 'rw'], ['Jordon', 'jo'], ['Quatar', 'qa'],
  ];
  for (const [typed, want] of cases) {
    const r = m.resolve(typed, 'country');
    assert.ok(r.status === 'match' && r.key === want, `${typed} → ${JSON.stringify(r)}`);
  }
  for (const [typed, want] of [['Budapast', 'hu:0'], ['Ouagadogou', 'bf:0'], ['Canbera', 'au:0'], ['Ottowa', 'ca:0'], ['Bogata', 'co:0'], ['Moskow', 'ru:0']]) {
    const r = m.resolve(typed, 'capital');
    assert.ok(r.status === 'match' && r.key === want, `${typed} → ${JSON.stringify(r)}`);
  }
  // A beginning offers the place; picking it counts.
  const k = m.resolve('Kyrgy', 'country');
  assert.ok(k.status === 'suggest' && k.options[0].key === 'kg');
  const chosen = m.choose('kg', 'country');
  assert.ok(chosen.status === 'match' && chosen.key === 'kg');
});

test('ambiguous names ask which one', () => {
  for (const s of ['Congo', 'congo', 'Korea']) {
    const r = m.resolve(s, 'country');
    assert.equal(r.status, 'ambiguous', s);
    if (r.status === 'ambiguous') assert.equal(r.options.length, 2);
  }
});

test('places of the wrong sort are explained, and only real wrong answers cost a try', () => {
  const s = m.resolve('Scotland', 'country');
  assert.ok(s.status === 'reject' && !s.strike && /United Kingdom/.test(s.message));
  const g = m.resolve('Greenland', 'country');
  assert.ok(g.status === 'reject' && !g.strike);
  const p = m.resolve('Paris', 'country');
  assert.ok(p.status === 'reject' && !p.strike, 'a capital typed for a country prompt is not a strike');
  const f = m.resolve('France', 'capital');
  assert.ok(f.status === 'reject' && !f.strike, 'a country typed for a capital prompt is not a strike');
  const sy = m.resolve('Sydney', 'capital');
  assert.ok(sy.status === 'reject' && sy.strike, 'a non-capital city is a wrong answer');
  assert.ok(sy.status === 'reject' && !/Canberra/.test(sy.message), "the message must not give away a capital");
  const j = m.resolve('Jerusalem', 'capital');
  assert.ok(j.status === 'reject' && !j.strike, 'disputed capitals are left out, not marked wrong');
});

test('capital spellings and second capitals', () => {
  const k = (s: string) => { const r = m.resolve(s, 'capital'); return r.status === 'match' ? r.key : r.status; };
  assert.equal(k('Kiev'), 'ua:0');
  assert.equal(k('Kyiv'), 'ua:0');
  assert.equal(k('Ulan Bator'), 'mn:0');
  assert.equal(k('Washington'), 'us:0');
  assert.equal(k('Bogota'), 'co:0');
  assert.equal(k('The Hague'), 'nl:1');
  assert.equal(k('La Paz'), 'bo:1');
  assert.equal(k('Kuwait'), 'kw:0');
  assert.equal(k('Luxembourg'), 'lu:0');
  assert.equal(k('Ciudad de la Paz'), 'gq:0');
});

test('distance counts swaps as one edit', () => {
  assert.equal(distance('brazil', 'brazil'), 0);
  assert.equal(distance('barzil', 'brazil'), 1);
  assert.equal(distance('brzil', 'brazil'), 1);
  assert.equal(norm('St. Lucia'), 'stlucia');
  assert.equal(norm('Saint Lucia'), 'stlucia');
  assert.equal(norm('Mt. Everest'), norm('Mount Everest'));
});

test('no two countries share a spelling, except the ones we ask about', () => {
  const owner = new Map<string, string>();
  for (const c of data.countries) {
    for (const s of [c.name, ...c.names, ...c.aliases]) {
      const k = norm(s);
      const prev = owner.get(k);
      assert.ok(!prev || prev === c.id || ['congo', 'korea'].includes(k), `"${s}" means both ${prev} and ${c.id}`);
      owner.set(k, c.id);
    }
  }
});

// ------------------------------------------------------------------ scoring

test('every answer gets a rarity, rarer answers score more, technicalities score little', () => {
  for (const p of B) {
    const rs = rarities(p, fam);
    assert.equal(rs.size, p.valid.length + p.lenient.length, p.id);
    const sorted = [...rs].sort((a, b) => b[1].share - a[1].share);
    let total = 0;
    for (const [k, r] of rs) {
      total += r.share;
      if (p.lenient.includes(k)) assert.ok(r.detour && r.points === DETOUR.points, `${p.id}: lenient ${k} should be a detour`);
      else assert.equal(r.points, LEVELS[r.level].points);
    }
    assert.ok(Math.abs(total - 1) < 1e-9);
    // Among valid answers, a more common answer never outscores a rarer one.
    const valid = sorted.filter(([k]) => p.valid.includes(k));
    for (let i = 1; i < valid.length; i++) assert.ok(valid[i][1].level >= valid[i - 1][1].level, `${p.id}: levels not monotonic`);
    assert.equal(valid[0][1].level, 0, `${p.id}: the most common answer should be Tourist Trail`);
  }
});

test('the obvious answer in context is the common one, however obscure the place', () => {
  const top = (id: string) => [...rarities(get(id), fam)].filter(([k]) => get(id).valid.includes(k)).sort((a, b) => b[1].share - a[1].share)[0];
  // North Dakota is little known in general, but it's what everyone says for this.
  assert.equal(top('place-us-borders-south-dakota')[0], 'region:us-north-dakota');
  assert.equal(top('place-us-borders-south-dakota')[1].level, 0);
  assert.equal(top('forest-amazon')[0], 'br');
  assert.equal(top('place-mountain-8000')[0], 'mountain:everest');
});

test("real players' answers take over from the estimates as they come in", () => {
  const p = get('place-us-borders-south-dakota');
  const est = rarities(p, fam);
  // A handful of real answers barely moves things…
  const few = rarities(p, fam, { 'region:us-wyoming': 5 });
  assert.equal(few.get('region:us-north-dakota')!.level, est.get('region:us-north-dakota')!.level);
  // …but hundreds of players all saying Wyoming makes it the common answer.
  const many = rarities(p, fam, { 'region:us-wyoming': 600, 'region:us-north-dakota': 20 });
  assert.equal(many.get('region:us-wyoming')!.level, 0);
  assert.ok(many.get('region:us-north-dakota')!.level > 0);
});

test('obscure answers beat famous ones', () => {
  const rs = rarities(get('nbr-de'), fam);
  assert.ok(rs.get('lu')!.points > rs.get('fr')!.points);
  const az = rarities(get('cont-africa'), fam);
  assert.ok(az.get('st')!.points > az.get('eg')!.points);
  assert.ok(az.get('st')!.level >= 3);
});

// ------------------------------------------------------------------ drawing runs

const memStore = (): Store => { const m = new Map<string, string>(); return { get: k => m.get(k) ?? null, set: (k, v) => void m.set(k, v) }; };

test('a mixed run rises easy → medium → hard, with no theme twice in a row', () => {
  let adjacent = 0;
  for (let s = 0; s < 50; s++) {
    const { prompts } = drawRun(B, 'all', 'mixed', new Set(), rng(s));
    assert.equal(prompts.length, 7);
    assert.deepEqual(prompts.map(p => p.tier), ['easy', 'easy', 'medium', 'medium', 'medium', 'hard', 'hard']);
    assert.equal(new Set(prompts.map(p => p.id)).size, 7);
    for (let i = 1; i < prompts.length; i++) if (prompts[i].theme === prompts[i - 1].theme) adjacent++;
    const themes = new Map<string, number>();
    for (const p of prompts) themes.set(p.theme, (themes.get(p.theme) ?? 0) + 1);
    assert.ok([...themes.values()].every(n => n <= 2), `seed ${s}: a theme came up 3 times`);
  }
  assert.ok(adjacent <= 3, `${adjacent} runs out of 50 had one theme twice in a row`);
});

test('a run never repeats a question family, and the small families get a fair share', () => {
  const families = new Map<string, number>();
  let cities = 0, total = 0;
  for (let s = 0; s < 400; s++) {
    const { prompts } = drawRun(B, 'all', 'mixed', new Set(), rng(`fam/${s}`));
    const fams = prompts.map(p => family(p.id));
    assert.equal(new Set(fams).size, fams.length, `seed ${s}: ${fams.join(' ')}`);
    for (const f of fams) { families.set(f, (families.get(f) ?? 0) + 1); total++; if (f === 'place-cities') cities++; }
  }
  // About 70 families: most of them should turn up in 400 runs, and the biggest
  // ("a city in X", a quarter of the bank) should be well under a quarter of questions.
  const all = new Set(B.map(p => family(p.id)));
  assert.ok(families.size >= all.size * 0.8, `only ${families.size} of ${all.size} families in 400 runs`);
  assert.ok(cities / total < 0.1, `a city in X was ${((100 * cities) / total).toFixed(1)}% of questions`);
});

test('the Campus quiz pack is real, big enough, and draws from across the bank', () => {
  const ids = new Set(B.map(p => p.id));
  for (const id of [...CAMPUS.map(p => p.id), ...CAMPUS_PICKS]) assert.ok(ids.has(id), `campus prompt ${id} is not in the bank`);
  const pool = B.filter(p => inPool(p, 'campus', 'mixed'));
  assert.ok(pool.length >= 80, `only ${pool.length} campus prompts`);
  for (let s = 0; s < 30; s++) {
    const { prompts } = drawRun(B, 'campus', 'mixed', new Set(), rng(`campus/${s}`));
    assert.equal(prompts.length, 7);
    assert.ok(prompts.every(p => inPool(p, 'campus', 'mixed')));
  }
});

test('no prompt repeats until its pool runs dry', () => {
  for (const [theme, tier] of [['capitals', 'hard'], ['flags', 'easy'], ['all', 'medium']] as const) {
    const pool = B.filter(p => inPool(p, theme, tier));
    const seen = new Seen(memStore());
    const r = rng(`${theme}/${tier}`);
    const played: string[] = [];
    for (;;) {
      const draw = drawRun(B, theme, tier, seen.set, r);
      if (draw.recycled) break;
      for (const p of draw.prompts) { assert.ok(!seen.has(p.id), `${p.id} repeated`); seen.add(p.id); played.push(p.id); }
    }
    assert.equal(new Set(played).size, played.length);
    // Every prompt in the pool was played before anything came round again (bar a final partial run).
    assert.ok(played.length >= pool.length - 7, `${theme}/${tier}: played ${played.length} of ${pool.length}`);
  }
});

test('seen prompts persist across reloads, and survive a corrupt store', () => {
  const store = memStore();
  const a = new Seen(store);
  a.add('start-b');
  assert.ok(new Seen(store).has('start-b'));
  store.set('rare-air:seen', '{not json');
  assert.equal(new Seen(store).count(B), 0);
});

test('the daily expedition is the same for everyone and changes each day', () => {
  const a = drawDaily(B, '2027-01-04').map(p => p.id);
  const b = drawDaily(B, '2027-01-04').map(p => p.id);
  const c = drawDaily(B, '2027-01-05').map(p => p.id);
  assert.deepEqual(a, b);
  assert.notDeepEqual(a, c);
  assert.equal(a.length, 7);
  // Three months of dailies: always seven distinct prompts, and they vary a lot.
  const all = new Set<string>();
  const d = new Date('2027-01-01T12:00:00');
  for (let i = 0; i < 90; i++) {
    const ids = drawDaily(B, today(d)).map(p => p.id);
    assert.equal(new Set(ids).size, 7);
    ids.forEach(x => all.add(x));
    d.setDate(d.getDate() + 1);
  }
  assert.ok(all.size > 440, `only ${all.size} different prompts in 90 days of dailies`);
  assert.equal(dailyNumber('2026-12-01'), 1);
  assert.equal(dailyNumber('2027-12-01'), 366);
});

test('no prompt comes round twice within a fortnight of dailies', () => {
  const seen = new Set<string>();
  for (let d = 24; d <= 31; d++) for (const p of drawDaily(ALL, `2026-12-${d}`)) { assert.ok(!seen.has(p.id), p.id); assert.ok(!p.retired); seen.add(p.id); }
  for (let d = 1; d <= 6; d++) for (const p of drawDaily(ALL, `2027-01-0${d}`)) { assert.ok(!seen.has(p.id), p.id); seen.add(p.id); }
});

test('daily climbs from before the bank was revised still give the prompts people played', () => {
  // Drawn on 23 December 2026 from the bank as it was live.
  assert.deepEqual(drawDaily(ALL, '2026-12-23').map(p => p.id), OLD_23);
  assert.deepEqual(drawDaily(ALL, '2026-12-05').map(p => p.id), OLD_05);
});

test('difficulty: the tiers mean something', () => {
  const avg = (ps: Prompt[], f: (p: Prompt) => number) => ps.reduce((a, p) => a + f(p), 0) / ps.length;
  const tiers = ['easy', 'medium', 'hard'].map(t => B.filter(p => p.tier === t));
  const topFam = (p: Prompt) => Math.max(...[...p.valid, ...p.lenient].map(fam));
  // Harder tiers: the best-known answer is less well known, and there are fewer answers.
  assert.ok(avg(tiers[0], topFam) > avg(tiers[1], topFam) && avg(tiers[1], topFam) > avg(tiers[2], topFam));
  assert.ok(avg(tiers[0], p => p.valid.length) > avg(tiers[2], p => p.valid.length));
});
