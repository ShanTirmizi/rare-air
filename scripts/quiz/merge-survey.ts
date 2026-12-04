// Merges the survey panel's estimates (scratch/quiz-cache/survey/out-*.json: for each
// prompt, how many of 100 typical UK players would give each answer) into
// src/quiz/data/survey.json, keeping only keys that are answers to that prompt.
// Scoring uses these shares first and falls back to familiarity for the long tail.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { bank } from '../../src/quiz/bank.ts';

const DIR = 'scratch/quiz-cache/survey';
const B = new Map(bank().map(p => [p.id, p]));
const out: Record<string, Record<string, number>> = {};
let dropped = 0, missing = 0;
for (const f of readdirSync(DIR).filter(f => /^out-\d+\.json$/.test(f)).sort()) {
  const part = JSON.parse(readFileSync(`${DIR}/${f}`, 'utf8')) as Record<string, Record<string, number>>;
  for (const [id, shares] of Object.entries(part)) {
    const p = B.get(id);
    if (!p) { dropped++; continue; }
    const ok = new Set([...p.valid, ...p.lenient]);
    const clean: Record<string, number> = {};
    for (const [k, v] of Object.entries(shares)) if (ok.has(k) && typeof v === 'number' && v > 0) clean[k] = Math.round(v * 10) / 10;
    const total = Object.values(clean).reduce((a, b) => a + b, 0);
    if (total > 100) for (const k in clean) clean[k] = Math.round((clean[k] * 1000) / total) / 10;
    if (Object.keys(clean).length) out[id] = clean;
  }
}
for (const id of B.keys()) if (!out[id]) missing++;
writeFileSync('src/quiz/data/survey.json', JSON.stringify(out));
console.log(`survey for ${Object.keys(out).length} prompts; ${missing} prompts without; ${dropped} unknown ids dropped`);
