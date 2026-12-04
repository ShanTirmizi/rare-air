// The one world-map projection the quiz uses, shared by the data build (which
// pre-draws every country as an SVG path) and the game (which drops pins on it).
// Equal Earth: equal-area, so the "which is bigger" hint map is honest.
import { geoEqualEarth } from 'd3-geo';

export const MAP_W = 960;
export const MAP_H = 468;

export const worldProjection = () => geoEqualEarth().scale(175).translate([MAP_W / 2, MAP_H / 2]).precision(0.2);

const proj = worldProjection();

/** [x, y] in map pixels for a longitude/latitude. */
export function project(lon: number, lat: number): [number, number] {
  const p = proj([lon, lat]);
  return p ? [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10] : [0, 0];
}
