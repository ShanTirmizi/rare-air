// The map quiz's world: Natural Earth countries as TopoJSON, with each state's shapes
// keyed by its ISO alpha-2 id (lower case, as everywhere else in the quiz). The game
// projects them in the browser, so each region gets its own projection.
//   public/data/map-world.json      1:50m, drawn first
//   public/data/map-world-10m.json  1:10m, loaded in the background and drawn once
//                                   you zoom in, so coastlines stay true up close
import { writeFileSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import iso from 'i18n-iso-countries';

const require = createRequire(import.meta.url);
const data = JSON.parse(readFileSync('src/quiz/data/countries.json', 'utf8'));
const states = new Set<string>(data.countries.map((c: { id: string }) => c.id));

// Natural Earth splits a few states (the quiz uses internationally recognised borders)
// and leaves Kosovo without a code. Tuvalu is too small for 1:50m: the game draws a dot.
const PARTS: Record<string, string> = { 'N. Cyprus': 'cy', Somaliland: 'so', Kosovo: 'xk' };

function build(src: string, out: string) {
  const topo = structuredClone(require(src));
  const found = new Set<string>();
  for (const g of topo.objects.countries.geometries) {
    const name = g.properties?.name;
    const a2 = PARTS[name] ?? (g.id ? iso.numericToAlpha2(g.id)?.toLowerCase() : undefined);
    if (a2 && states.has(a2)) {
      g.id = a2;
      found.add(a2);
    } else if (a2 === 'aq') {
      // Kept apart: merged with the rest, its ring round the pole doesn't draw.
      g.id = 'aq';
    } else delete g.id;
    delete g.properties;
  }
  const missing = [...states].filter(s => !found.has(s));
  if (missing.length) console.warn(`${out}: no shape for`, missing.join(', '));
  writeFileSync(`public/data/${out}`, JSON.stringify(topo));
  console.log(`${out} ${Math.round(JSON.stringify(topo).length / 1024)} KB, ${found.size} states`);
}

build('world-atlas/countries-50m.json', 'map-world.json');
build('world-atlas/countries-10m.json', 'map-world-10m.json');
