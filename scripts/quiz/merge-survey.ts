// Merges the survey panel's estimates (scratch/quiz-cache/survey/out-*.json: for each
// prompt, how many of 100 typical UK players would give each answer) into
// src/quiz/data/survey.json, keeping only keys that are answers to that prompt.
// Scoring uses these shares first and falls back to familiarity for the long tail.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { bank, atlas } from '../../src/quiz/bank.ts';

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
// Hand corrections from the audit (scripts/quiz/survey-fixes.json) replace an entry outright.
const fixes = JSON.parse(readFileSync('scripts/quiz/survey-fixes.json', 'utf8')) as Record<string, Record<string, number>>;
let fixed = 0;
for (const [id, shares] of Object.entries(fixes)) {
  const p = B.get(id);
  if (!p) { console.warn(`fix for unknown prompt ${id}`); continue; }
  const ok = new Set([...p.valid, ...p.lenient]);
  out[id] = Object.fromEntries(Object.entries(shares).filter(([k]) => ok.has(k)));
  fixed++;
}
// Famous answers the panel left out (scripts/quiz/survey-adds.json, by name): added at
// the given share, with the rest of the entry scaled down to make room.
const adds = JSON.parse(readFileSync('scripts/quiz/survey-adds.json', 'utf8')) as Record<string, Record<string, number> | string>;
let added = 0;
for (const [id, byName] of Object.entries(adds)) {
  if (typeof byName === 'string') continue;
  const p = B.get(id);
  if (!p) { console.warn(`addition for unknown prompt ${id}`); continue; }
  const entry = { ...(out[id] ?? {}) };
  const extra: Record<string, number> = {};
  for (const [name, v] of Object.entries(byName)) {
    const key = p.valid.find(k => atlas.name(k) === name);
    if (!key) { console.warn(`${id}: no answer named ${name}`); continue; }
    if (!entry[key]) extra[key] = v;
  }
  const room = Object.values(extra).reduce((a, b) => a + b, 0);
  const have = Object.values(entry).reduce((a, b) => a + b, 0);
  if (have + room > 100) for (const k in entry) entry[k] = Math.round((entry[k] * (100 - room) * 10) / have) / 10;
  out[id] = { ...entry, ...extra };
  added += Object.keys(extra).length;
}
for (const id of B.keys()) if (!out[id]) missing++;
writeFileSync('src/quiz/data/survey.json', JSON.stringify(out));
console.log(`survey for ${Object.keys(out).length} prompts (${fixed} hand-corrected, ${added} answers added); ${missing} prompts without; ${dropped} unknown ids dropped`);
