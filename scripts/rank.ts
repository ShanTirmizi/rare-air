// Headless ranking: every country, from many starting tilts, down several slopes.
// Run: npm run rank [-- --starts 12 --slopes 12,18,24]
import RAPIER from '@dimforge/rapier3d-compat';
import { readFileSync, writeFileSync } from 'node:fs';
import { Race } from '../src/physics/race.ts';
import type { CountryShape, RankingFile, RankingRow } from '../src/physics/types.ts';

await RAPIER.init();
const arg = (k: string, d: string) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const STARTS = +arg('starts', '12');
const SLOPES = arg('slopes', '12,18,24').split(',').map(Number);
const LENGTH = +arg('length', '40');
const OUT = arg('out', 'public/data/rankings.json');
const only = arg('only', '');

let shapes: CountryShape[] = JSON.parse(readFileSync('public/data/shapes.json', 'utf8'));
if (only) shapes = shapes.filter(s => only.split(',').includes(s.id));

interface Acc { progress: number[]; finished: number; times: number[]; bySlope: Record<string, number> }
const acc = new Map<string, Acc>(shapes.map(s => [s.id, { progress: [], finished: 0, times: [], bySlope: {} }]));
const t0 = Date.now();

for (const slope of SLOPES) {
  for (let k = 0; k < STARTS; k++) {
    const angle = (2 * Math.PI * k) / STARTS;
    const race = new Race(RAPIER, shapes, { slopeDeg: slope, length: LENGTH, maxTime: 60, freezeFinished: true }, shapes.map(() => angle));
    while (!race.done) race.step();
    for (const r of race.runners) {
      const a = acc.get(r.shape.id)!;
      const fin = r.status === 'finished';
      a.progress.push(fin ? 1 : Math.max(0, r.best) / LENGTH);
      if (fin) { a.finished++; a.times.push(r.finishTime!); }
      a.bySlope[slope] = (a.bySlope[slope] ?? 0) + (fin ? 1 / STARTS : 0);
    }
    const rolling = race.runners.filter(r => r.status === 'rolling').length;
    console.log(`slope ${slope}°, tilt ${Math.round((angle * 180) / Math.PI)}°: ${race.runners.filter(r => r.status === 'finished').length} finished, ${rolling} still rolling at ${race.time.toFixed(1)} s  [${((Date.now() - t0) / 1000).toFixed(0)} s]`);
    race.free();
  }
}

const runs = SLOPES.length * STARTS;
const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
const rows: RankingRow[] = shapes.map(s => {
  const a = acc.get(s.id)!;
  return {
    id: s.id, name: s.name, rank: 0,
    score: 100 * mean(a.progress),
    finishRate: a.finished / runs,
    meanDistance: mean(a.progress),
    meanFinishTime: a.times.length ? mean(a.times) : null,
    mustRollDeg: s.mustRollDeg,
    roundness: s.roundness,
    bySlope: Object.fromEntries(Object.entries(a.bySlope).map(([k, v]) => [k, Math.round(v * 1000) / 1000])),
  };
});
rows.sort((a, b) => b.score - a.score || (a.meanFinishTime ?? 1e9) - (b.meanFinishTime ?? 1e9) || a.mustRollDeg - b.mustRollDeg);
rows.forEach((r, i) => { r.rank = i + 1; r.score = Math.round(r.score * 10) / 10; r.finishRate = Math.round(r.finishRate * 1000) / 1000; });

const file: RankingFile = {
  generated: new Date().toISOString(),
  method: `Every country started from rest at ${STARTS} evenly spaced tilts (every ${360 / STARTS}°) on slopes of ${SLOPES.join('°, ')}°: ${runs} runs each, on a ${LENGTH} m course, in upright mode. The score is the average share of the course covered, so 100 means it reached the finish every time. Ties go to the faster average finish time.`,
  slopes: SLOPES, starts: STARTS, courseLength: LENGTH, rows,
};
writeFileSync(OUT, JSON.stringify(file, null, 1));
console.log(`\nWrote ${OUT} in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
console.log('Top 15:'); rows.slice(0, 15).forEach(r => console.log(`  ${r.rank}. ${r.name}  score ${r.score}  finished ${(r.finishRate * 100).toFixed(0)}%  ${r.meanFinishTime?.toFixed(1) ?? '-'} s  must-roll ${r.mustRollDeg.toFixed(1)}°`));
console.log('Bottom 5:'); rows.slice(-5).forEach(r => console.log(`  ${r.rank}. ${r.name}  score ${r.score}  must-roll ${r.mustRollDeg.toFixed(1)}°`));
