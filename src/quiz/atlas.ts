// Every possible answer in one place: countries, capitals, and the other places
// (cities, regions, rivers, peaks, islands…). Answer keys:
//   country  → 'fr'
//   capital  → 'fr:0'           (country id : index into its capitals)
//   place    → 'river:danube'   (its own key)
import type { DataFile, Kind } from './types.ts';
import type { Place } from './data/places-types.ts';
import { project } from './data/projection.ts';

export interface Entity {
  key: string;
  kind: Kind;
  name: string;
  /** Other names that are recognised when typed. */
  aliases: string[];
  /** Countries it belongs to (for the flag next to it, and the map). */
  countries: string[];
  /** 0 = least known … 1 = best known. */
  fam: number;
  /** Position on the world map. */
  xy: [number, number];
  /** Shade a whole country on the map (country answers) rather than drop a pin. */
  shade?: string;
  /** Too small to see as a shape: draw a dot as well. */
  small?: boolean;
  /** For second capitals: why it counts. */
  why?: string;
}

export const KIND_LABEL: Record<Kind, { one: string; a: string }> = {
  country: { one: 'country', a: 'a country' },
  capital: { one: 'capital city', a: 'a capital city' },
  city: { one: 'city', a: 'a city' },
  region: { one: 'state or region', a: 'a state, province or region' },
  river: { one: 'river', a: 'a river' },
  mountain: { one: 'mountain', a: 'a mountain' },
  range: { one: 'mountain range', a: 'a mountain range' },
  island: { one: 'island', a: 'an island' },
  lake: { one: 'lake', a: 'a lake' },
  sea: { one: 'sea', a: 'a sea or ocean' },
  desert: { one: 'desert', a: 'a desert' },
  volcano: { one: 'volcano', a: 'a volcano' },
  waterfall: { one: 'waterfall', a: 'a waterfall' },
  landmark: { one: 'landmark', a: 'a place or landmark' },
};

export class Atlas {
  readonly entities = new Map<string, Entity>();

  constructor(readonly data: DataFile, places: Place[] = []) {
    for (const c of data.countries) {
      this.add({ key: c.id, kind: 'country', name: c.name, aliases: [...new Set([...c.names, ...c.aliases])], countries: [c.id], fam: c.fam, xy: c.xy, shade: c.id, small: c.area < 3000 });
      c.capitals.forEach((k, i) => {
        this.add({ key: `${c.id}:${i}`, kind: 'capital', name: k.name, aliases: k.aliases, countries: [c.id], fam: k.fam, xy: k.xy, small: true, why: k.why });
      });
    }
    for (const p of places) {
      if (this.entities.has(p.key)) throw new Error(`duplicate place key ${p.key}`);
      this.add({ key: p.key, kind: p.kind, name: p.name, aliases: p.aliases ?? [], countries: p.countries, fam: clamp01(p.fam), xy: project(p.lon, p.lat), small: true });
    }
  }

  private add(e: Entity) {
    this.entities.set(e.key, e);
  }

  get(key: string): Entity | undefined {
    return this.entities.get(key);
  }
  name(key: string): string {
    return this.entities.get(key)?.name ?? key;
  }
  fam(key: string): number {
    return this.entities.get(key)?.fam ?? 0;
  }
  /** "Ouagadougou (Burkina Faso)", "Danube" — with a country hint where it helps. */
  long(key: string): string {
    const e = this.entities.get(key);
    if (!e) return key;
    if ((e.kind === 'capital' || e.kind === 'city' || e.kind === 'region') && e.countries[0]) {
      return `${e.name} (${this.name(e.countries[0])})`;
    }
    return e.name;
  }
}

const clamp01 = (x: number) => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0));
