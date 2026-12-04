// Every place file, gathered in one spot so the bank and the tests load the same set.
import type { Place, PlacePrompt } from './places-types.ts';
import * as regions from './places-regions.ts';
import cities from './places-cities.json';
import * as physical from './places-physical.ts';

const sets: { places: Place[]; prompts: PlacePrompt[] }[] = [
  { places: regions.PLACES, prompts: regions.PROMPTS },
  { places: physical.PLACES, prompts: physical.PROMPTS },
  { places: (cities as unknown as { places: Place[] }).places, prompts: (cities as unknown as { prompts: PlacePrompt[] }).prompts },
];

export const PLACES: Place[] = sets.flatMap(s => s.places);
export const PLACE_PROMPTS: PlacePrompt[] = sets.flatMap(s => s.prompts);
