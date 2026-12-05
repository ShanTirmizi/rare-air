// Tests for the map quiz's questions and scoring. Run: npm run test:quiz
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { data } from '../bank.ts';
import { PLACES } from '../data/places-all.ts';
import { worldProjection } from '../data/projection.ts';
import { rng } from '../rng.ts';
import {
  makeRound, REGIONS, BOARDS, LEVELS, LINES, ROUND, inBox, region, placeName, the,
  pointScore, countryScore, lineScore, kmFromLine, type Question,
} from '../mapquiz/questions.ts';

const inv = worldProjection();
const quiz = { countries: data.countries, places: PLACES, lonLat: (xy: [number, number]) => inv.invert!(xy) as [number, number] };
const byId = new Map(data.countries.map(c => [c.id, c]));

function where(q: Question): [number, number] | null {
  if (q.type === 'point') return q.at;
  if (q.type === 'country' || q.type === 'name') return quiz.lonLat(byId.get(q.id)!.xy);
  return null;
}

test('every board, level and region gives ten different questions inside the region', () => {
  for (const b of BOARDS) for (const l of LEVELS) for (const reg of REGIONS) {
    for (let seed = 0; seed < 6; seed++) {
      const qs = makeRound(quiz, b.id, l.id, reg.id, rng(`t/${b.id}/${l.id}/${reg.id}/${seed}`));
      const tag = `${b.id}/${l.id}/${reg.id}/${seed}`;
      assert.equal(qs.length, ROUND, `${tag}: ${qs.length} questions`);
      const texts = qs.map(q => q.text);
      const countries = qs.filter(q => q.type === 'country' || q.type === 'name').map(q => (q as { id: string }).id);
      assert.equal(new Set(countries).size, countries.length, `${tag}: a country asked twice: ${texts.join(' | ')}`);
      for (const q of qs) {
        const at = where(q);
        if (at && q.type !== 'name') assert.ok(inBox(region(reg.id), at), `${tag}: ${q.text} is outside ${reg.label}`);
        if (q.type === 'line') {
          const [, s, , n] = region(reg.id).box;
          if (q.line.lat != null) assert.ok(q.line.lat >= s && q.line.lat <= n, `${tag}: ${q.line.name} isn't on the map`);
        }
      }
      // With every name printed, "which country is this?" would answer itself.
      if (b.id === 'names') assert.ok(!qs.some(q => q.type === 'name' && q.ask === 'country'), `${tag}: asks to name a labelled country`);
    }
  }
});

test('easy rounds ask about well-known countries, hard rounds about obscure ones', () => {
  const avg = (level: 'easy' | 'hard') => {
    const fams: number[] = [];
    for (let seed = 0; seed < 30; seed++) {
      for (const q of makeRound(quiz, 'borders', level, 'world', rng(`fam/${level}/${seed}`))) {
        if (q.type === 'country') fams.push(byId.get(q.id)!.fam);
      }
    }
    return fams.reduce((a, b) => a + b, 0) / fams.length;
  };
  const easy = avg('easy'), hard = avg('hard');
  assert.ok(easy > 0.75, `easy average fame ${easy.toFixed(2)}`);
  assert.ok(hard < 0.45, `hard average fame ${hard.toFixed(2)}`);
});

test('scoring: closer is better, and full marks are possible', () => {
  assert.equal(pointScore(10, 60), 100);
  assert.ok(pointScore(300, 60) > pointScore(900, 60));
  assert.ok(pointScore(5000, 60) <= 1);
  assert.equal(countryScore(true, 0, false), 100);
  assert.equal(countryScore(false, 10, false), 100, 'a click just off the coast counts');
  assert.ok(countryScore(false, 10, false, true) < 100, 'a click in the neighbour next door does not');
  assert.equal(countryScore(false, 60, true, true), 100, 'a click by a tiny country counts, even inside its neighbour');
  assert.ok(countryScore(false, 200, false) < countryScore(false, 50, false, true) + 1);
  assert.equal(lineScore(100), 100);
  const eq = LINES.find(l => l.id === 'equator')!;
  assert.ok(Math.abs(kmFromLine(eq, [30, 1]) - 111) < 1);
  const dl = LINES.find(l => l.id === 'dateline')!;
  assert.ok(kmFromLine(dl, [-179, 0]) < 112, 'the Date Line wraps round');
});

test('place questions read naturally', () => {
  assert.equal(placeName({ name: 'Sahara', kind: 'desert' }), 'the Sahara');
  assert.equal(placeName({ name: 'Alps', kind: 'range' }), 'the Alps');
  assert.equal(placeName({ name: 'Mount Etna', kind: 'volcano' }), 'Mount Etna');
  assert.equal(placeName({ name: 'Crete', kind: 'island' }), 'Crete');
  assert.equal(placeName({ name: 'Canary Islands', kind: 'island' }), 'the Canary Islands');
  assert.equal(placeName({ name: 'Lake Victoria', kind: 'lake' }), 'Lake Victoria');
  assert.equal(the('United Kingdom'), 'the United Kingdom');
  assert.equal(the('The Gambia'), 'the Gambia');
  assert.equal(the('Solomon Islands'), 'the Solomon Islands');
  assert.equal(the('France'), 'France');
});

test('the map file has a shape for every state but Tuvalu', () => {
  const topo = JSON.parse(readFileSync('public/data/map-world.json', 'utf8'));
  const ids = new Set(topo.objects.countries.geometries.map((g: { id?: string }) => g.id).filter(Boolean));
  const missing = data.countries.map(c => c.id).filter(id => !ids.has(id));
  assert.deepEqual(missing, ['tv']);
});

test('the detailed 1:10m map has every state, Tuvalu included', () => {
  const topo = JSON.parse(readFileSync('public/data/map-world-10m.json', 'utf8'));
  const ids = new Set(topo.objects.countries.geometries.map((g: { id?: string }) => g.id).filter(Boolean));
  assert.deepEqual(data.countries.map(c => c.id).filter(id => !ids.has(id)), []);
});
