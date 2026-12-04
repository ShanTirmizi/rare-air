import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export type Kind = 'river' | 'mountain' | 'range' | 'island' | 'lake' | 'sea' | 'desert' | 'volcano' | 'waterfall';
export const KINDS: Kind[] = ['river', 'mountain', 'volcano', 'range', 'island', 'lake', 'sea', 'desert', 'waterfall'];

export interface P {
  key: string; kind: Kind; slug: string; name: string; aliases: string[];
  countries: string[]; softC: string[]; lat: number; lon: number; fam: number;
  props: Record<string, number | string | boolean>; tags: Set<string>; soft: Set<string>;
}

const CONT: Record<string, string> = { eu: 'europe', as: 'asia', af: 'africa', na: 'north-america', sa: 'south-america', oc: 'oceania', an: 'antarctica' };

export function load(dir: string, states: Set<string>): P[] {
  const out: P[] = [];
  for (const kind of KINDS) {
    const text = readFileSync(join(dir, `${kind}.txt`), 'utf8');
    text.split('\n').forEach((line, i) => {
      if (!line.trim() || line.trim().startsWith('#')) return;
      const f = line.split('|').map(s => s.trim());
      if (f.length !== 8) throw new Error(`${kind}.txt:${i + 1}: ${f.length} fields`);
      const [slug, name, al, cc, ll, fam, pr, tg] = f;
      const [hard, softPart = ''] = cc.split('~');
      const countries = hard.split(/\s+/).filter(Boolean);
      const softC = softPart.split(/\s+/).filter(Boolean);
      for (const c of [...countries, ...softC]) if (!states.has(c)) throw new Error(`${kind}:${slug}: bad country ${c}`);
      const [lat, lon] = ll.split(/\s+/).map(Number);
      if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) throw new Error(`${kind}:${slug}: bad lat/lon`);
      const props: P['props'] = {};
      for (const kv of pr.split(/\s+/).filter(Boolean)) {
        const [k, v] = kv.split('=');
        const key = k === 'to' ? 'flowsInto' : k;
        props[key] = v === 'true' ? true : v === 'false' ? false : /^-?\d+(\.\d+)?$/.test(v) ? Number(v) : v;
      }
      const tags = new Set<string>(), soft = new Set<string>();
      for (const t of tg.split(/\s+/).filter(Boolean)) (t.startsWith('~') ? soft : tags).add(t.replace(/^~/, ''));
      const cont = [...tags].find(t => CONT[t]) ?? [...soft].find(t => CONT[t]);
      if (cont && !props.continent) props.continent = CONT[cont];
      if (kind === 'volcano' && props.active === undefined) props.active = false;
      const aliases = [...new Set(al.split(';').map(s => s.trim()).filter(s => s && s !== name))];
      out.push({ key: `${kind}:${slug}`, kind, slug, name, aliases, countries, softC, lat, lon, fam: Number(fam), props, tags, soft });
    });
  }
  return out;
}
