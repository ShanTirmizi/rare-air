// The map quiz's map: Natural Earth 1:50m countries projected in the browser, one
// projection per region, drawn as SVG. Pan with a drag, zoom with the wheel, a pinch
// or the buttons; a tap (not a drag) drops a pin. Pins, rings and labels keep the same
// size on screen at any zoom.
import { geoPath, geoEqualEarth, geoConicEqualArea, geoAzimuthalEqualArea, geoContains, geoDistance, geoBounds, geoArea, geoInterpolate, type GeoProjection, type GeoPath } from 'd3-geo';
import { merge, mesh, feature } from 'topojson-client';
import type { Feature, MultiPolygon, MultiLineString, Polygon, Position } from 'geojson';
import type { Board as BoardKind, Region, Line } from './questions.ts';

export interface World {
  states: Map<string, Feature<MultiPolygon>>;
  land: MultiPolygon;
  antarctica: Feature | null;
  borders: MultiLineString;
  /** [west, south, east, north] per state, to skip most states when hit-testing. */
  boxes: Map<string, [[number, number], [number, number]]>;
}

let worldP: Promise<World> | null = null;
export function loadMapWorld(): Promise<World> {
  worldP ??= fetch(`${import.meta.env.BASE_URL}data/map-world.json`)
    .then(r => {
      if (!r.ok) throw new Error(`map: ${r.status}`);
      return r.json();
    })
    .then((topo: any) => {
      const geoms: any[] = topo.objects.countries.geometries;
      const groups = new Map<string, any[]>();
      const aq = geoms.find(g => g.id === 'aq');
      for (const g of geoms) if (g.id && g !== aq) groups.set(g.id, [...(groups.get(g.id) ?? []), g]);
      const states = new Map<string, Feature<MultiPolygon>>();
      const boxes = new Map<string, [[number, number], [number, number]]>();
      for (const [id, gs] of groups) {
        const f: Feature<MultiPolygon> = { type: 'Feature', id, properties: {}, geometry: merge(topo, gs) as MultiPolygon };
        states.set(id, f);
        boxes.set(id, geoBounds(f) as [[number, number], [number, number]]);
      }
      const land = merge(topo, geoms.filter(g => g !== aq)) as MultiPolygon;
      const antarctica = aq ? (feature(topo, aq) as unknown as Feature) : null;
      const borders = mesh(topo, topo.objects.countries, (a: any, b: any) => a !== b && (a.id ?? a) !== (b.id ?? b)) as MultiLineString;
      return { states, land, antarctica, borders, boxes };
    });
  return worldP;
}

const NS = 'http://www.w3.org/2000/svg';
function el<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number> = {}, parent?: Element): SVGElementTagNameMap[K] {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  parent?.append(e);
  return e;
}

const W = 1000;

function projectionFor(reg: Region): GeoProjection {
  switch (reg.id) {
    case 'world': return geoEqualEarth();
    case 'europe': return geoConicEqualArea().parallels([40, 64]).rotate([-12, 0]);
    case 'africa': return geoAzimuthalEqualArea().rotate([-18, -1]).clipAngle(100);
    case 'asia': return geoConicEqualArea().parallels([8, 45]).rotate([-88, 0]);
    case 'americas': return geoAzimuthalEqualArea().rotate([88, -8]).clipAngle(100);
    case 'oceania': return geoAzimuthalEqualArea().rotate([-152, 18]).clipAngle(100);
  }
}

/** Points along the edge of a region's box, to fit the projection to. */
function boxOutline(reg: Region) {
  const [w, s, e, n] = reg.box;
  const pts: Position[] = [];
  for (let i = 0; i <= 24; i++) {
    const lon = w + ((e - w) * i) / 24;
    const lat = s + ((n - s) * i) / 24;
    pts.push([lon, s], [lon, n], [w, lat], [e, lat]);
  }
  return { type: 'MultiPoint' as const, coordinates: pts };
}

export interface View { x: number; y: number; w: number; h: number }

export interface Options {
  interactive: boolean;
  /** Where each country's name goes (and its ring, if it's tiny). */
  labelAt: Map<string, [number, number]>;
  names: Map<string, string>;
  /** States too small to see: ringed on boards with borders. */
  tiny: Set<string>;
}

export class MapBoard {
  readonly svg: SVGSVGElement;
  proj!: GeoProjection;
  path!: GeoPath;
  H = 500;
  view: View = { x: 0, y: 0, w: W, h: 500 };
  kind: BoardKind = 'borders';
  onPick?: (xy: [number, number], ll: [number, number]) => void;
  private world!: World;
  private gLand!: SVGGElement;
  private gLabels!: SVGGElement;
  private gRings!: SVGGElement;
  private gOver!: SVGGElement;
  private gTop!: SVGGElement;
  private hover!: SVGPathElement;
  private pathCache = new Map<string, string>();
  private labelSizes = new Map<string, number>();
  private labelTimer = 0;
  private tween: { kill(): void } | null = null;

  constructor(private host: HTMLElement, private opts: Options) {
    this.svg = el('svg', { class: 'mq-svg', role: 'img' });
    host.prepend(this.svg);
    if (opts.interactive) this.bindInput();
    new ResizeObserver(() => this.resized()).observe(host);
  }

  /** Draws the region's map at this board's level of detail. */
  draw(world: World, reg: Region, kind: BoardKind) {
    this.world = world;
    this.kind = kind;
    this.pathCache.clear();
    this.labelSizes.clear();
    const proj = projectionFor(reg);
    if (reg.id === 'world') proj.fitWidth(W, { type: 'Sphere' });
    else proj.fitWidth(W, boxOutline(reg));
    const b = geoPath(proj).bounds(reg.id === 'world' ? { type: 'Sphere' } : boxOutline(reg));
    this.H = Math.round(b[1][1] - b[0][1]);
    proj.translate([proj.translate()[0], proj.translate()[1] - b[0][1]]);
    proj.clipExtent([[-W * 0.4, -this.H * 0.4], [W * 1.4, this.H * 1.4]]);
    this.proj = proj;
    this.path = geoPath(proj).digits(2);

    const svg = this.svg;
    svg.replaceChildren();
    svg.dataset.board = kind;
    el('rect', { x: -W, y: -this.H, width: W * 3, height: this.H * 3, class: 'mq-sea' }, svg);
    if (reg.id === 'world') el('path', { d: this.path({ type: 'Sphere' }) ?? '', class: 'mq-sphere' }, svg);
    this.gLand = el('g', { class: 'mq-land-g' }, svg);
    el('path', { d: this.path(world.land) ?? '', class: 'mq-land' }, this.gLand);
    if (world.antarctica) el('path', { d: this.path(world.antarctica) ?? '', class: 'mq-land' }, this.gLand);
    if (kind !== 'bare') el('path', { d: this.path(world.borders) ?? '', class: 'mq-borders' }, this.gLand);
    this.hover = el('path', { class: 'mq-hover' }, svg);
    this.gOver = el('g', { class: 'mq-over' }, svg);
    this.gRings = el('g', { class: 'mq-rings' }, svg);
    if (kind !== 'bare') {
      for (const id of this.opts.tiny) {
        const at = this.opts.labelAt.get(id);
        if (!at) continue;
        const p = this.proj(at);
        if (!p) continue;
        const g = el('g', { 'data-at': `${p[0]} ${p[1]}` }, this.gRings);
        el('circle', { r: 5, class: 'mq-ring' }, g);
      }
    }
    this.gLabels = el('g', { class: 'mq-labels' }, svg);
    this.gTop = el('g', { class: 'mq-top' }, svg);
    if (kind === 'names') {
      for (const [id, f] of world.states) {
        const a = this.path.area(f);
        this.labelSizes.set(id, Math.sqrt(Math.max(a, 0)));
      }
    }
    this.view = this.fullView();
    this.apply();
    this.placeLabels();
  }

  // ------------------------------------------------------------------ view

  private aspect() {
    const r = this.host.getBoundingClientRect();
    return r.width > 0 && r.height > 0 ? r.width / r.height : W / this.H;
  }

  /** The smallest view (at the element's shape) that shows the whole map. */
  fullView(): View {
    const a = this.aspect();
    let w = W, h = this.H;
    if (w / h > a) h = w / a;
    else w = h * a;
    return { x: (W - w) / 2, y: (this.H - h) / 2, w, h };
  }

  private clamp(v: View): View {
    const full = this.fullView();
    const w = Math.min(full.w, Math.max(full.w / 18, v.w));
    const h = w * (full.h / full.w);
    let cx = v.x + v.w / 2, cy = v.y + v.h / 2;
    cx = w >= W ? W / 2 : Math.min(W - w * 0.2, Math.max(w * 0.2, cx));
    cy = h >= this.H ? this.H / 2 : Math.min(this.H - h * 0.2, Math.max(h * 0.2, cy));
    return { x: cx - w / 2, y: cy - h / 2, w, h };
  }

  /** Map units per screen pixel. */
  unit() {
    const r = this.svg.getBoundingClientRect();
    return r.width ? this.view.w / r.width : 1;
  }

  private apply() {
    const v = this.view;
    this.svg.setAttribute('viewBox', `${v.x.toFixed(2)} ${v.y.toFixed(2)} ${v.w.toFixed(2)} ${v.h.toFixed(2)}`);
    const u = this.unit();
    this.svg.style.setProperty('--u', String(u));
    for (const g of this.svg.querySelectorAll<SVGGElement>('[data-at]')) {
      g.setAttribute('transform', `translate(${g.dataset.at!.replace(' ', ',')}) scale(${u})`);
    }
    clearTimeout(this.labelTimer);
    this.labelTimer = window.setTimeout(() => this.placeLabels(), 90);
  }

  setView(v: View, seconds = 0) {
    const to = this.clamp(v);
    this.tween?.kill();
    if (!seconds || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.view = to;
      this.apply();
      return;
    }
    const from = { ...this.view };
    const t0 = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / (seconds * 1000));
      const e = k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2;
      // Zoom in log space so it doesn't lurch.
      const w = Math.exp(Math.log(from.w) + (Math.log(to.w) - Math.log(from.w)) * e);
      const h = w * (to.h / to.w);
      const cx = from.x + from.w / 2 + (to.x + to.w / 2 - from.x - from.w / 2) * e;
      const cy = from.y + from.h / 2 + (to.y + to.h / 2 - from.y - from.h / 2) * e;
      this.view = { x: cx - w / 2, y: cy - h / 2, w, h };
      this.apply();
      if (k < 1) raf = requestAnimationFrame(step);
      else this.tween = null;
    };
    raf = requestAnimationFrame(step);
    this.tween = { kill: () => cancelAnimationFrame(raf) };
  }

  reset(seconds = 0.6) {
    this.setView(this.fullView(), seconds);
  }

  zoomBy(f: number, about?: [number, number], seconds = 0.25) {
    const v = this.view;
    const [ax, ay] = about ?? [v.x + v.w / 2, v.y + v.h / 2];
    const w = v.w / f, h = v.h / f;
    this.setView({ x: ax - (ax - v.x) / f, y: ay - (ay - v.y) / f, w, h }, seconds);
  }

  /** Shows a box of map units, with room around it, no closer than `minW` wide. */
  fit([[x0, y0], [x1, y1]]: [[number, number], [number, number]], seconds = 0.8, pad = 0.35, minW = W / 7) {
    const full = this.fullView();
    const a = full.w / full.h;
    let w = Math.max((x1 - x0) * (1 + pad * 2), minW), h = (y1 - y0) * (1 + pad * 2);
    if (w / h > a) h = w / a;
    else w = h * a;
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    this.setView({ x: cx - w / 2, y: cy - h / 2, w, h }, seconds);
  }

  private resized() {
    if (!this.proj) return;
    const full = this.fullView();
    // Keep the centre and the zoom level, at the new shape.
    const k = this.view.w / (this.view.w > 0 ? full.w : 1);
    const cx = this.view.x + this.view.w / 2, cy = this.view.y + this.view.h / 2;
    const w = full.w * Math.min(1, k || 1), h = full.h * Math.min(1, k || 1);
    this.view = this.clamp({ x: cx - w / 2, y: cy - h / 2, w, h });
    this.apply();
  }

  // ------------------------------------------------------------------ input

  private toMap(clientX: number, clientY: number): [number, number] {
    const r = this.svg.getBoundingClientRect();
    const v = this.view;
    // preserveAspectRatio meet, centred: the view fills one axis exactly.
    const s = Math.min(r.width / v.w, r.height / v.h);
    const ox = (r.width - v.w * s) / 2, oy = (r.height - v.h * s) / 2;
    return [v.x + (clientX - r.left - ox) / s, v.y + (clientY - r.top - oy) / s];
  }

  private bindInput() {
    const svg = this.svg;
    const pts = new Map<number, { x: number; y: number }>();
    let start: { x: number; y: number; view: View; t: number } | null = null;
    let pinch: { d: number; mid: [number, number]; view: View } | null = null;
    let moved = false;
    let hoverRaf = 0;

    svg.addEventListener('pointerdown', e => {
      try { svg.setPointerCapture(e.pointerId); } catch { /* synthetic events */ }
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      this.tween?.kill();
      if (pts.size === 1) {
        start = { x: e.clientX, y: e.clientY, view: { ...this.view }, t: performance.now() };
        moved = false;
      } else if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), mid: this.toMap((a.x + b.x) / 2, (a.y + b.y) / 2), view: { ...this.view } };
        moved = true;
      }
    });
    svg.addEventListener('pointermove', e => {
      if (!pts.has(e.pointerId)) {
        // Hover: light up the country under the cursor (never on the coastline-only map).
        if (e.pointerType === 'mouse' && this.kind !== 'bare' && !hoverRaf) {
          hoverRaf = requestAnimationFrame(() => {
            hoverRaf = 0;
            const ll = this.proj.invert?.(this.toMap(e.clientX, e.clientY));
            const id = ll ? this.stateAt(ll as [number, number]) : undefined;
            this.hover.setAttribute('d', id ? this.statePath(id) : '');
          });
        }
        return;
      }
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 2 && pinch) {
        const [a, b] = [...pts.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        const f = d / pinch.d;
        const v = pinch.view;
        const r = this.svg.getBoundingClientRect();
        const s = Math.min(r.width / v.w, r.height / v.h);
        const midNow = [(a.x + b.x) / 2, (a.y + b.y) / 2];
        const w = v.w / f, h = v.h / f;
        // Keep the map point under the fingers' midpoint under it.
        const px = (midNow[0] - r.left) / (s * f), py = (midNow[1] - r.top) / (s * f);
        this.view = this.clamp({ x: pinch.mid[0] - px, y: pinch.mid[1] - py, w, h });
        this.apply();
        return;
      }
      if (pts.size === 1 && start) {
        const dx = e.clientX - start.x, dy = e.clientY - start.y;
        if (!moved && Math.hypot(dx, dy) < 6) return;
        moved = true;
        svg.classList.add('dragging');
        const r = this.svg.getBoundingClientRect();
        const s = Math.min(r.width / start.view.w, r.height / start.view.h);
        this.view = this.clamp({ ...start.view, x: start.view.x - dx / s, y: start.view.y - dy / s });
        this.apply();
      }
    });
    const end = (e: PointerEvent) => {
      if (!pts.has(e.pointerId)) return;
      pts.delete(e.pointerId);
      if (pts.size < 2) pinch = null;
      if (pts.size === 0) {
        svg.classList.remove('dragging');
        if (!moved && start && e.type === 'pointerup' && performance.now() - start.t < 900) {
          const xy = this.toMap(e.clientX, e.clientY);
          const ll = this.proj.invert?.(xy);
          if (ll && Number.isFinite(ll[0])) this.onPick?.(xy, ll as [number, number]);
        }
        start = null;
      } else if (pts.size === 1) {
        // One finger left after a pinch: carry on as a drag from here.
        const [p] = [...pts.values()];
        start = { x: p.x, y: p.y, view: { ...this.view }, t: 0 };
      }
    };
    svg.addEventListener('pointerup', end);
    svg.addEventListener('pointercancel', end);
    svg.addEventListener('pointerleave', () => { if (!pts.size) this.hover.setAttribute('d', ''); });
    svg.addEventListener('wheel', e => {
      e.preventDefault();
      const f = Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.05 : 0.0022));
      const about = this.toMap(e.clientX, e.clientY);
      this.tween?.kill();
      const v = this.view;
      this.view = this.clamp({ x: about[0] - (about[0] - v.x) / f, y: about[1] - (about[1] - v.y) / f, w: v.w / f, h: v.h / f });
      this.apply();
    }, { passive: false });
    svg.addEventListener('dblclick', e => {
      e.preventDefault();
      this.zoomBy(2, this.toMap(e.clientX, e.clientY));
    });
  }

  // ------------------------------------------------------------------ geography

  project(ll: [number, number]): [number, number] | null {
    const p = this.proj(ll);
    return p ? [p[0], p[1]] : null;
  }

  /** The state a longitude/latitude falls in, if any. */
  stateAt(ll: [number, number]): string | undefined {
    for (const [id, [[w, s], [e, n]]] of this.world.boxes) {
      if (ll[1] < s || ll[1] > n) continue;
      const inLon = w <= e ? ll[0] >= w && ll[0] <= e : ll[0] >= w || ll[0] <= e;
      if (!inLon) continue;
      if (geoContains(this.world.states.get(id)!, ll)) return id;
    }
    return undefined;
  }

  hasShape(id: string) {
    return this.world.states.has(id);
  }

  /** Distance in km from a point to the nearest edge of a state (0 inside it). */
  kmToState(id: string, ll: [number, number], fallback?: [number, number]): number {
    const f = this.world.states.get(id);
    if (!f) return fallback ? geoDistance(ll, fallback) * 6371 : Infinity;
    if (geoContains(f, ll)) return 0;
    let best = Infinity;
    for (const poly of f.geometry.coordinates) {
      const ring = poly[0];
      const step = Math.max(1, Math.floor(ring.length / 400));
      for (let i = 0; i < ring.length; i += step) best = Math.min(best, geoDistance(ll, ring[i] as [number, number]));
    }
    return best * 6371;
  }

  /** The nearest point of a state's edge to a point (for the line drawn after a miss). */
  nearestPoint(id: string, ll: [number, number]): [number, number] | undefined {
    const f = this.world.states.get(id);
    if (!f) return undefined;
    let best = Infinity, at: [number, number] | undefined;
    for (const poly of f.geometry.coordinates) {
      for (const p of poly[0]) {
        const d = geoDistance(ll, p as [number, number]);
        if (d < best) { best = d; at = p as [number, number]; }
      }
    }
    return at;
  }

  private statePath(id: string): string {
    let d = this.pathCache.get(id);
    if (d == null) {
      const f = this.world.states.get(id);
      d = f ? this.path(f) ?? '' : '';
      this.pathCache.set(id, d);
    }
    return d;
  }

  /** Map-unit box of a state's main landmass (France without French Guiana). */
  stateBox(id: string): [[number, number], [number, number]] | undefined {
    const f = this.world.states.get(id);
    if (!f) {
      const at = this.opts.labelAt.get(id);
      const p = at && this.proj(at);
      return p ? [[p[0] - 4, p[1] - 4], [p[0] + 4, p[1] + 4]] : undefined;
    }
    const polys = f.geometry.coordinates;
    const areas = polys.map(p => geoArea({ type: 'Polygon', coordinates: p } as Polygon));
    const main = polys[areas.indexOf(Math.max(...areas))];
    return this.path.bounds({ type: 'Polygon', coordinates: main } as Polygon) as [[number, number], [number, number]];
  }

  // ------------------------------------------------------------------ marks

  clear() {
    this.gOver.replaceChildren();
    this.gTop.replaceChildren();
    this.hover.setAttribute('d', '');
  }

  /** Fills a state (and rings it if it's tiny, so it can be seen). */
  shade(id: string, cls: string) {
    const d = this.statePath(id);
    if (d) el('path', { d, class: `mq-shade ${cls}` }, this.gOver);
    if (!d || this.opts.tiny.has(id)) {
      const at = this.opts.labelAt.get(id);
      const p = at && this.proj(at);
      if (p) {
        const g = el('g', { 'data-at': `${p[0]} ${p[1]}` }, this.gTop);
        el('circle', { r: 11, class: `mq-target-ring ${cls}` }, g);
      }
    }
    this.apply();
  }

  pin(xy: [number, number], cls = '') {
    this.gTop.querySelector('.mq-pin')?.remove();
    const g = el('g', { class: `mq-pin ${cls}`, 'data-at': `${xy[0]} ${xy[1]}` }, this.gTop);
    el('ellipse', { cx: 0, cy: 0, rx: 5, ry: 2, class: 'mq-pin-shadow' }, g);
    el('path', { d: 'M0 0C-1.5-5-9-9.5-9-17a9 9 0 1 1 18 0c0 7.5-7.5 12-9 17z', class: 'mq-pin-body' }, g);
    el('circle', { cx: 0, cy: -17, r: 3.4, class: 'mq-pin-eye' }, g);
    this.apply();
    return g;
  }

  /** A target point: a ring with a dot, and its name. */
  target(ll: [number, number], label?: string) {
    const p = this.proj(ll);
    if (!p) return;
    const g = el('g', { class: 'mq-target', 'data-at': `${p[0]} ${p[1]}` }, this.gTop);
    el('circle', { r: 13, class: 'mq-target-pulse' }, g);
    el('circle', { r: 7, class: 'mq-target-ring' }, g);
    el('circle', { r: 2.6, class: 'mq-target-dot' }, g);
    if (label) this.tag(g, label, 0, -16);
    this.apply();
  }

  /** A name tag in screen pixels, inside an anchored group. */
  private tag(g: SVGGElement, text: string, dx: number, dy: number) {
    const t = el('text', { x: dx, y: dy, class: 'mq-tag', 'text-anchor': 'middle' }, g);
    t.textContent = text;
  }

  label(ll: [number, number], text: string, cls = '') {
    const p = this.proj(ll);
    if (!p) return;
    const g = el('g', { class: `mq-callout ${cls}`, 'data-at': `${p[0]} ${p[1]}` }, this.gTop);
    this.tag(g, text, 0, 4);
    this.apply();
  }

  /** The great-circle route between two points, dashed. */
  route(a: [number, number], b: [number, number]) {
    const d = this.path({ type: 'LineString', coordinates: [a, b] });
    if (d) el('path', { d, class: 'mq-route' }, this.gOver);
    return geoInterpolate(a, b)(0.5) as [number, number];
  }

  drawLine(l: Line) {
    const coords: Position[] = [];
    if (l.lat != null) for (let lon = -180; lon <= 180; lon += 1) coords.push([lon, l.lat]);
    else for (let lat = -89; lat <= 89; lat += 1) coords.push([l.lon!, lat]);
    const d = this.path({ type: 'LineString', coordinates: coords });
    // Fades in (a dash-drawn line would break: non-scaling strokes dash in screen pixels).
    if (d) el('path', { d, class: 'mq-line' }, this.gOver);
  }

  /** Box (map units) around some longitude/latitude points. */
  boxOf(lls: [number, number][]): [[number, number], [number, number]] | undefined {
    const ps = lls.map(ll => this.proj(ll)).filter((p): p is [number, number] => !!p);
    if (!ps.length) return undefined;
    return [[Math.min(...ps.map(p => p[0])), Math.min(...ps.map(p => p[1]))], [Math.max(...ps.map(p => p[0])), Math.max(...ps.map(p => p[1]))]];
  }

  // ------------------------------------------------------------------ names

  /** Country names, biggest first, as many as fit without overlapping at this zoom. */
  private placeLabels() {
    if (!this.gLabels) return;
    this.gLabels.replaceChildren();
    if (this.kind !== 'names') return;
    const u = this.unit();
    const v = this.view;
    const placed: [number, number, number, number][] = [];
    const order = [...this.labelSizes.entries()].sort((a, b) => b[1] - a[1]);
    for (const id of this.opts.tiny) if (!this.labelSizes.has(id)) order.push([id, 0]);
    for (const [id, size] of order) {
      const px = Math.max(size, this.opts.tiny.has(id) ? 9 : 0) / u;
      if (px < 26) continue;
      const at = this.opts.labelAt.get(id);
      const p = at && this.proj(at);
      if (!p) continue;
      if (p[0] < v.x || p[0] > v.x + v.w || p[1] < v.y || p[1] > v.y + v.h) continue;
      const name = this.opts.names.get(id) ?? id;
      const big = px > 120;
      const fs = big ? 13 : 11.5;
      const wpx = name.length * fs * 0.56 + 6, hpx = fs + 4;
      const sx = (p[0] - v.x) / u, sy = (p[1] - v.y) / u;
      const box: [number, number, number, number] = [sx - wpx / 2, sy - hpx / 2, sx + wpx / 2, sy + hpx / 2];
      if (placed.some(b => b[0] < box[2] && box[0] < b[2] && b[1] < box[3] && box[1] < b[3])) continue;
      placed.push(box);
      const g = el('g', { transform: `translate(${p[0]},${p[1]}) scale(${u})` }, this.gLabels);
      const t = el('text', { class: `mq-name${big ? ' big' : ''}`, 'text-anchor': 'middle', y: fs * 0.35 }, g);
      t.textContent = name;
    }
  }
}
