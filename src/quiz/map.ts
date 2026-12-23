// The answer map: every answer that fitted, shaded by how rare it was, with the
// player's own answer picked out. A pre-drawn Equal Earth world (public/data/
// quiz-world.json) that zooms to wherever the answers are.
import { MAP_W, MAP_H } from './data/projection.ts';

interface World { countries: Record<string, string>; rest: string }
let world: Promise<World> | null = null;

export function loadWorld(): Promise<World> {
  world ??= fetch(`${import.meta.env.BASE_URL}data/quiz-world.json`).then(r => {
    if (!r.ok) throw new Error(`world map: ${r.status}`);
    return r.json();
  });
  return world;
}

export interface MapMark {
  /** Country to shade (country prompts). */
  id?: string;
  /** Where it is: used to zoom, and for the dot. */
  xy: [number, number];
  /** Draw a dot (capitals, and countries too small to see as a shape). */
  dot: boolean;
  /** Leave out of the zoom (far-flung answers that only fit on some readings). */
  noZoom?: boolean;
  level: number;
  you?: boolean;
  label?: string;
}

const NS = 'http://www.w3.org/2000/svg';
const el = <K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number> = {}) => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  return e;
};

/** Draws the marks into `svg`, replacing what was there. */
export async function drawMap(svg: SVGSVGElement, marks: MapMark[]) {
  const w = await loadWorld();
  svg.replaceChildren();
  svg.setAttribute('viewBox', `0 0 ${MAP_W} ${MAP_H}`);
  svg.setAttribute('role', 'img');

  const sphere = el('rect', { x: -2000, y: -2000, width: 6000, height: 6000, class: 'm-sea' });
  svg.append(sphere);
  svg.append(el('path', { d: w.rest, class: 'm-land m-other' }));
  const shaded = new Map(marks.filter(m => m.id).map(m => [m.id!, m]));
  const g = el('g');
  for (const [id, d] of Object.entries(w.countries)) {
    const m = shaded.get(id);
    const p = el('path', { d, class: m ? `m-land m-hit l${m.level}${m.you ? ' m-you' : ''}` : 'm-land' });
    if (m?.label) p.append(Object.assign(el('title'), { textContent: m.label }));
    g.append(p);
  }
  svg.append(g);
  // The player's country on top, so its outline isn't hidden by neighbours.
  const you = g.querySelector('.m-you');
  if (you) g.append(you);

  // Zoom to the answers (with room around them), never closer than a fifth of the world
  // (closer for pins alone: every answer may be in one city).
  // Dots keep the same on-screen size at any zoom (strokes use non-scaling-stroke).
  let k = 1;
  const pts = (marks.some(m => !m.noZoom) ? marks.filter(m => !m.noZoom) : marks).map(m => m.xy);
  if (pts.length) {
    let x0 = Math.min(...pts.map(p => p[0])), x1 = Math.max(...pts.map(p => p[0]));
    let y0 = Math.min(...pts.map(p => p[1])), y1 = Math.max(...pts.map(p => p[1]));
    const near = marks.some(m => m.id) ? 5 : 12, pad = near === 5 ? 40 : 14;
    x0 -= pad; x1 += pad; y0 -= pad; y1 += pad;
    let vw = Math.max(x1 - x0, MAP_W / near), vh = Math.max(y1 - y0, MAP_H / near);
    // Keep the map's shape.
    const aspect = MAP_W / MAP_H;
    if (vw / vh > aspect) vh = vw / aspect;
    else vw = vh * aspect;
    vw = Math.min(vw, MAP_W);
    vh = Math.min(vh, MAP_H);
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    const vx = Math.max(0, Math.min(MAP_W - vw, cx - vw / 2));
    const vy = Math.max(0, Math.min(MAP_H - vh, cy - vh / 2));
    svg.setAttribute('viewBox', `${vx.toFixed(1)} ${vy.toFixed(1)} ${vw.toFixed(1)} ${vh.toFixed(1)}`);
    k = vw / MAP_W;
  }

  const dots = el('g', { class: 'm-dots' });
  for (const m of marks) {
    if (!m.dot) continue;
    const c = el('circle', { cx: m.xy[0], cy: m.xy[1], r: (m.you ? 7 : 5) * k, class: `m-dot l${m.level}${m.you ? ' m-you' : ''}` });
    if (m.label) c.append(Object.assign(el('title'), { textContent: m.label }));
    dots.append(c);
  }
  const youDot = dots.querySelector('.m-you');
  if (youDot) {
    dots.append(youDot);
    const [cx, cy] = [youDot.getAttribute('cx')!, youDot.getAttribute('cy')!];
    dots.append(el('circle', { cx, cy, r: 7 * k, class: 'm-ping' }));
  }
  svg.append(dots);

}
