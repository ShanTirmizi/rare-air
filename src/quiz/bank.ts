// The whole prompt bank and every possible answer, built once from the data files.
import rawData from './data/countries.json';
import { PHYSICAL } from './data/curated-physical.ts';
import { FLAGS } from './data/curated-flags.ts';
import { PEAKS } from './data/peaks.ts';
import { PLACES, PLACE_PROMPTS } from './data/places-all.ts';
import { buildBank, difficulty, nameIt, tierOf } from './prompts.ts';
import { Atlas } from './atlas.ts';
import { DROP, DROP_NEXT, REWORD, FIX } from './data/bank-edits.ts';
import { MORE_COUNTRIES } from './data/more-countries.ts';
import type { DataFile, Prompt } from './types.ts';

export const data = rawData as unknown as DataFile;
export const atlas = new Atlas(data, PLACES);

let cached: Prompt[] | null = null;
export function bank(): Prompt[] {
  return (cached ??= build());
}
/** Exported for the tests; the game uses the cached bank above. */
export const build = (): Prompt[] => edit(buildBank({ data, physical: PHYSICAL, flags: FLAGS, peaks: PEAKS, places: PLACES, placePrompts: PLACE_PROMPTS }));

/**
 * The December 2026 edit: weak prompts retired, clumsy ones reworded, a few answer lists
 * corrected (docs/questions-research.md). Difficulty stays as it was judged, and retired
 * prompts stay in the bank, marked, so earlier daily climbs still open.
 */
function edit(all: Prompt[]): Prompt[] {
  const drop = new Set([...DROP, ...DROP_NEXT]);
  const added = MORE_COUNTRIES.map((p): Prompt => {
    const lenient = p.lenient ?? [], d = difficulty(p.theme, p.c, [...p.valid, ...lenient].map(k => atlas.fam(k)), false);
    return { id: p.id, theme: p.theme, kind: 'country', text: nameIt(p.text), valid: p.valid, lenient, c: p.c, d, tier: tierOf(d), note: p.note, share: p.share, added: true };
  });
  const kept = all.map(p => {
    const f = FIX[p.id], q = { ...p };
    if (drop.has(p.id)) q.retired = true;
    if (f) {
      q.valid = [...p.valid.filter(k => !f.remove?.includes(k)), ...(f.add ?? [])];
      q.lenient = [...p.lenient.filter(k => !q.valid.includes(k)), ...(f.lenient ?? [])];
      if (f.note) q.note = f.note;
    }
    if (REWORD[p.id]) { q.was = p.text; q.text = REWORD[p.id]; }
    return q;
  });
  return [...kept, ...added].sort((a, b) => a.id.localeCompare(b.id));
}
