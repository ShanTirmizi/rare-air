// Builds public/data/shapes.json: every country's main landmass as a flat
// shape of area 1 m², centred on its centre of mass, north up.
//
// Source: Natural Earth 1:10m admin-0 countries (via world-atlas).
// Projection: Lambert azimuthal equal-area centred on each landmass, so area is
// exact and shape distortion is as small as it can be for that country (no
// Mercator-sized Greenland or Russia).
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { feature } from 'topojson-client';
import { geoArea, geoCentroid, geoAzimuthalEqualArea } from 'd3-geo';
import type { Feature, MultiPolygon, Polygon } from 'geojson';
import {
  type Pt, polygonMoments, convexHull, simplifyRing, mustRollAngle, hullRoundness, comOffset, ringArea,
} from '../src/physics/geometry.ts';
import type { CountryShape } from '../src/physics/types.ts';

const require = createRequire(import.meta.url);
const countries = require('i18n-iso-countries');
const topo = JSON.parse(readFileSync('node_modules/world-atlas/countries-10m.json', 'utf8'));

const EXTRA_ISO: Record<string, string> = { Kosovo: 'xk' };
const SKIP = new Set(['Antarctica']); // the pole sits inside it; not a rollable country anyway
const EARTH_R_KM = 6371.0088;
const r5 = (v: number) => Math.round(v * 1e5) / 1e5;

const out: CountryShape[] = [];
const skipped: string[] = [];

for (const geom of topo.objects.countries.geometries) {
  const name: string = geom.properties.name;
  const iso2: string | undefined = (geom.id && countries.numericToAlpha2(geom.id)?.toLowerCase()) || EXTRA_ISO[name];
  if (SKIP.has(name) || !iso2 || !existsSync(`node_modules/flag-icons/flags/4x3/${iso2}.svg`)) {
    skipped.push(`${name} (no flag)`);
    continue;
  }
  const f = feature(topo, geom) as unknown as Feature<Polygon | MultiPolygon>;
  const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
  const areas = polys.map(p => geoArea({ type: 'Polygon', coordinates: p }));
  const totalArea = areas.reduce((a, b) => a + b, 0);
  const iMain = areas.indexOf(Math.max(...areas));
  const main = polys[iMain];
  if (main[0].length < 24) {
    skipped.push(`${name} (outline too coarse: ${main[0].length} points)`);
    continue;
  }

  const [lon, lat] = geoCentroid({ type: 'Polygon', coordinates: main });
  const proj = geoAzimuthalEqualArea().rotate([-lon, -lat]).scale(1).translate([0, 0]).clipAngle(179);
  const projRing = (ring: number[][]): Pt[] => {
    const pts: Pt[] = [];
    for (const c of ring.slice(0, -1)) {
      const p = proj(c as [number, number]);
      if (p) pts.push([p[0], -p[1]]); // screen y points down; flip so north is up
    }
    return pts;
  };
  const rings = main.map(projRing);

  // Normalise: area 1 m², centre of mass at the origin.
  const m0 = polygonMoments(rings);
  const k = 1 / Math.sqrt(m0.A);
  const norm = rings.map(r => r.map(([x, y]) => [(x - m0.cx) * k, (y - m0.cy) * k] as Pt));
  const m = polygonMoments(norm);

  const hull = convexHull(norm[0]);
  const tol = 0.0025;
  const outer = simplifyRing(norm[0], tol);
  const holes = norm.slice(1).filter(h => Math.abs(ringArea(h)) > 0.002).map(h => simplifyRing(h, tol));

  out.push({
    id: iso2,
    name,
    areaKm2: Math.round(areas[iMain] * EARTH_R_KM ** 2),
    mainShare: r5(areas[iMain] / totalArea),
    hull: hull.flat().map(r5),
    rings: [outer, ...holes].map(r => r.flat().map(r5)),
    moments: { Sxx: r5(m.Sxx), Syy: r5(m.Syy), Sxy: r5(m.Sxy) },
    mustRollDeg: r5(mustRollAngle(hull)),
    roundness: r5(hullRoundness(hull)),
    comOffset: r5(comOffset(hull)),
    sourcePoints: norm[0].length,
  });
}

out.sort((a, b) => a.name.localeCompare(b.name));
mkdirSync('public/data', { recursive: true });
writeFileSync('public/data/shapes.json', JSON.stringify(out));
console.log(`${out.length} countries written to public/data/shapes.json`);
console.log(`Skipped ${skipped.length}: ${skipped.join(', ')}`);
const byRoll = [...out].sort((a, b) => a.mustRollDeg - b.mustRollDeg);
console.log('Lowest must-roll angle:', byRoll.slice(0, 10).map(c => `${c.name} ${c.mustRollDeg.toFixed(1)}°`).join(', '));
console.log('Highest must-roll angle:', byRoll.slice(-5).map(c => `${c.name} ${c.mustRollDeg.toFixed(1)}°`).join(', '));
