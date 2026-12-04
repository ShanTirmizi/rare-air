// The whole prompt bank and every possible answer, built once from the data files.
import rawData from './data/countries.json';
import { PHYSICAL } from './data/curated-physical.ts';
import { FLAGS } from './data/curated-flags.ts';
import { PEAKS } from './data/peaks.ts';
import { PLACES, PLACE_PROMPTS } from './data/places-all.ts';
import { buildBank } from './prompts.ts';
import { Atlas } from './atlas.ts';
import type { DataFile, Prompt } from './types.ts';

export const data = rawData as unknown as DataFile;
export const atlas = new Atlas(data, PLACES);

let cached: Prompt[] | null = null;
export function bank(): Prompt[] {
  cached ??= buildBank({ data, physical: PHYSICAL, flags: FLAGS, peaks: PEAKS, places: PLACES, placePrompts: PLACE_PROMPTS });
  return cached;
}
