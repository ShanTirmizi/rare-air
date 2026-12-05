// The map quiz's map. Natural Earth countries, projected in the browser (one
// projection per region) and painted on a canvas: at 1:50m to start, and at 1:10m
// (loaded in the background) once you zoom in, so coastlines stay true up close.
// Pins, targets and routes sit in an SVG on top, which also takes the input: drag to
// pan, wheel / pinch / double-tap / buttons to zoom, tap to drop a pin.
import { geoPath, geoEqualEarth, geoConicEqualArea, geoAzimuthalEqualArea, geoContains, geoDistance, geoBounds, geoArea, geoInterpolate, type GeoProjection, type GeoPath } from 'd3-geo';
import { mesh, feature } from 'topojson-client';
import type { Feature, MultiPolygon, MultiLineString, Polygon, Position, Geometry } from 'geojson';
import type { Board as BoardKind, Region, Line } from './questions.ts';

// ------------------------------------------------------------------ data

/** One resolution of the world, unprojected. */
export interface Res {
  states: Map<string, Feature<Geometry>>;
  /** Land that isn't a state: Greenland, Western Sahara, Antarctica… */
  others: Feature<Geometry>[];
  /** Borders between states, and coastlines. */
  borders: MultiLineString;
  coast: MultiLineString;
  /** [[west, south], [east, north]] per state, to skip most states when hit-testing. */
  boxes: Map<string, [[number, number], [number, number]]>;
}
export interface World { coarse: Res }

/**
 * d3 reads a ring's winding to tell inside from out, and a few Natural Earth 1:10m
 * polygons (the Maldives) are wound the other way: drawn as-is they'd cover the whole
 * globe except the islands. Any polygon "bigger" than half the sphere is turned round.
 */
function fixWinding(f: Feature<Geometry>): Feature<Geometry> {
  const g = f.geometry;
  const fix = (poly: Position[][]) => (geoArea({ type: 'Polygon', coordinates: poly } as Polygon) > 2 * Math.PI ? poly.map(r => r.slice().reverse()) : poly);
  if (g.type === 'Polygon') g.coordinates = fix(g.coordinates);
  else if (g.type === 'MultiPolygon') g.coordinates = g.coordinates.map(fix);
  return f;
}

function toRes(topo: any): Res {
  const geoms: any[] = topo.objects.countries.geometries;
  const states = new Map<string, Feature<Geometry>>();
  const others: Feature<Geometry>[] = [];
  const parts = new Map<string, any[]>();
  for (const g of geoms) {
    if (g.id && g.id !== 'aq') parts.set(g.id, [...(parts.get(g.id) ?? []), g]);
    else others.push(fixWinding(feature(topo, g) as unknown as Feature<Geometry>));
  }
  for (const [id, gs] of parts) {
    let f: Feature<Geometry>;
    if (gs.length === 1) f = feature(topo, gs[0]) as unknown as Feature<Geometry>;
    else {
      // A state Natural Earth splits in two (Cyprus, Somalia): one shape with every part.
      const coords: Position[][][] = [];
      for (const g of gs) {
        const x = feature(topo, g) as unknown as Feature<Polygon | MultiPolygon>;
        if (x.geometry.type === 'Polygon') coords.push(x.geometry.coordinates);
        else coords.push(...x.geometry.coordinates);
      }
      f = { type: 'Feature', properties: {}, geometry: { type: 'MultiPolygon', coordinates: coords } };
    }
    f.id = id;
    states.set(id, fixWinding(f));
  }
  const boxes = new Map<string, [[number, number], [number, number]]>();
  for (const [id, f] of states) boxes.set(id, geoBounds(f) as [[number, number], [number, number]]);
  const key = (a: any) => a.id ?? a;
  const borders = mesh(topo, topo.objects.countries, (a: any, b: any) => a !== b && key(a) !== key(b)) as MultiLineString;
  const coast = mesh(topo, topo.objects.countries, (a: any, b: any) => a === b) as MultiLineString;
  return { states, others, borders, coast, boxes };
}

const fetchJson = (file: string) => fetch(`${import.meta.env.BASE_URL}data/${file}`).then(r => {
  if (!r.ok) throw new Error(`map: ${r.status}`);
  return r.json();
});

let worldP: Promise<World> | null = null;
export function loadMapWorld(): Promise<World> {
  worldP ??= fetchJson('map-world.json').then(t => ({ coarse: toRes(t) }));
  return worldP;
}
let fineP: Promise<Res> | null = null;
function loadFine(): Promise<Res> {
  if (!fineP) {
    fineP = fetchJson('map-world-10m.json').then(toRes);
    fineP.catch(() => { fineP = null; });
  }
  return fineP;
}

// ------------------------------------------------------------------ projected shapes

type Box = [number, number, number, number];
interface Shape { p: Path2D; box: Box }
interface Projected {
  states: Map<string, Shape>;
  others: Shape[];
  borders: Shape[];
  coast: Shape[];
}

/** A d3 path context that builds a Path2D and measures it as it goes. */
function shapeOf(proj: GeoProjection, g: any): Shape {
  const p = new Path2D();
  const box: Box = [Infinity, Infinity, -Infinity, -Infinity];
  const ext = (x: number, y: number) => {
    if (x < box[0]) box[0] = x;
    if (y < box[1]) box[1] = y;
    if (x > box[2]) box[2] = x;
    if (y > box[3]) box[3] = y;
  };
  const ctx = {
    moveTo(x: number, y: number) { p.moveTo(x, y); ext(x, y); },
    lineTo(x: number, y: number) { p.lineTo(x, y); ext(x, y); },
    closePath() { p.closePath(); },
    arc() { /* points are not drawn */ },
  };
  geoPath(proj, ctx as any)(g);
  return { p, box };
}

const line = (c: Position[]) => ({ type: 'LineString', coordinates: c });

/** Projects a resolution all at once (1:50m: a few tens of ms). */
function projectNow(proj: GeoProjection, res: Res): Projected {
  const states = new Map<string, Shape>();
  for (const [id, f] of res.states) states.set(id, shapeOf(proj, f));
  return {
    states,
    others: res.others.map(f => shapeOf(proj, f)),
    borders: res.borders.coordinates.map(c => shapeOf(proj, line(c))),
    coast: res.coast.coordinates.map(c => shapeOf(proj, line(c))),
  };
}

/** Projects a resolution, giving the page back every 10 ms (1:10m is big). */
async function projectSlowly(proj: GeoProjection, res: Res, live: () => boolean): Promise<Projected | null> {
  const out: Projected = { states: new Map(), others: [], borders: [], coast: [] };
  let t = performance.now();
  const breathe = async () => {
    if (performance.now() - t > 10) {
      await new Promise(r => setTimeout(r, 0));
      t = performance.now();
    }
    return live();
  };
  for (const [id, f] of res.states) {
    out.states.set(id, shapeOf(proj, f));
    if (!(await breathe())) return null;
  }
  for (const f of res.others) {
    out.others.push(shapeOf(proj, f));
    if (!(await breathe())) return null;
  }
  for (const c of res.coast.coordinates) {
    out.coast.push(shapeOf(proj, line(c)));
    if (!(await breathe())) return null;
  }
  for (const c of res.borders.coordinates) {
    out.borders.push(shapeOf(proj, line(c)));
    if (!(await breathe())) return null;
  }
  return out;
}

// ------------------------------------------------------------------ regions

const NS = 'http://www.w3.org/2000/svg';
function el<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number> = {}, parent?: Element): SVGElementTagNameMap[K] {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  parent?.append(e);
  return e;
}

const W = 1000;
/** Closest zoom: about this many km across the map. */
const MIN_KM = 140;
/** Switch to 1:10m once the view is this much narrower than the whole map. */
const FINE_AT = 2.5;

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

interface Colours { sea: string; deep: string; land: string; border: string; coast: string; halo: string; ink: string; mute: string; accent: string; hit: string; bad: string; line: string }

const SHADE: Record<string, (c: Colours) => string> = {
  ask: c => c.accent,
  hit: c => c.hit,
  answer: c => c.accent,
  wrong: c => c.bad,
};

const dprOf = () => Math.min(window.devicePixelRatio || 1, 2);

// ------------------------------------------------------------------ the board

export class MapBoard {
  readonly svg: SVGSVGElement;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  proj!: GeoProjection;
  path!: GeoPath;
  H = 500;
  view: View = { x: 0, y: 0, w: W, h: 500 };
  kind: BoardKind = 'borders';
  onPick?: (xy: [number, number], ll: [number, number]) => void;
  private world!: World;
  private fine: Res | null = null;
  private coarseShapes: Projected | null = null;
  private fineShapes: Projected | null = null;
  private sphere: Path2D | null = null;
  private gOver!: SVGGElement;
  private gTop!: SVGGElement;
  private shades: { id: string; cls: string }[] = [];
  private hoverId: string | null = null;
  private labelPts = new Map<string, [number, number]>();
  private labelSize = new Map<string, number>();
  private minW = W / 30;
  private colours!: Colours;
  private raf = 0;
  private anim: { kill(): void } | null = null;
  private generation = 0;
  private textW = new Map<string, number>();

  constructor(private host: HTMLElement, private opts: Options) {
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'mq-canvas';
    this.ctx = this.canvas.getContext('2d')!;
    this.svg = el('svg', { class: 'mq-svg', role: 'img' });
    host.prepend(this.canvas, this.svg);
    if (opts.interactive) this.bindInput();
    new ResizeObserver(() => this.resized()).observe(host);
    new MutationObserver(() => { this.readColours(); this.render(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    this.readColours();
  }

  private readColours() {
    const s = getComputedStyle(this.host);
    const v = (n: string) => s.getPropertyValue(n).trim();
    this.colours = {
      sea: v('--mq-sea'), deep: v('--mq-sea-deep'), land: v('--mq-land'), border: v('--mq-border'), coast: v('--mq-coast'), halo: v('--mq-halo'),
      ink: v('--ink'), mute: v('--mute'), accent: v('--accent'), hit: v('--l0'), bad: v('--bad'), line: v('--line-strong'),
    };
  }

  /** Draws the region's map at this board's level of detail. */
  draw(world: World, reg: Region, kind: BoardKind) {
    const gen = ++this.generation;
    this.world = world;
    this.kind = kind;
    this.shades = [];
    this.hoverId = null;
    this.readColours();
    const proj = projectionFor(reg);
    if (reg.id === 'world') proj.fitWidth(W, { type: 'Sphere' });
    else proj.fitWidth(W, boxOutline(reg));
    const b = geoPath(proj).bounds(reg.id === 'world' ? { type: 'Sphere' } : boxOutline(reg));
    this.H = Math.round(b[1][1] - b[0][1]);
    proj.translate([proj.translate()[0], proj.translate()[1] - b[0][1]]);
    proj.clipExtent([[-W * 0.4, -this.H * 0.4], [W * 1.4, this.H * 1.4]]);
    this.proj = proj;
    this.path = geoPath(proj).digits(3);
    this.sphere = reg.id === 'world' ? new Path2D(this.path({ type: 'Sphere' }) ?? '') : null;
    this.coarseShapes = projectNow(proj, world.coarse);
    this.fineShapes = null;

    // Name positions and sizes (for which names fit at which zoom).
    this.labelPts.clear();
    this.labelSize.clear();
    for (const [id, ll] of this.opts.labelAt) {
      const p = proj(ll);
      if (p) this.labelPts.set(id, [p[0], p[1]]);
      const f = world.coarse.states.get(id);
      this.labelSize.set(id, f ? Math.sqrt(Math.max(0, this.path.area(f))) : 0);
    }

    // The closest zoom: about MIN_KM across, measured at the middle of the region.
    const mid = (proj.invert!([W / 2, this.H / 2]) ?? [0, 0]) as [number, number];
    const a = proj([mid[0] - 0.5, mid[1]]), c = proj([mid[0] + 0.5, mid[1]]);
    const unitsPerKm = a && c ? Math.hypot(c[0] - a[0], c[1] - a[1]) / (111.32 * Math.max(0.2, Math.cos((mid[1] * Math.PI) / 180))) : 0.02;
    this.minW = Math.max(W / 400, MIN_KM * unitsPerKm);

    this.svg.replaceChildren();
    this.gOver = el('g', { class: 'mq-over' }, this.svg);
    this.gTop = el('g', { class: 'mq-top' }, this.svg);
    this.view = this.fullView();
    this.sizeCanvas();
    this.apply();

    // The detailed map, for when the player zooms in.
    if (this.opts.interactive) {
      void loadFine().then(async res => {
        if (gen !== this.generation) return;
        this.fine = res;
        const shapes = await projectSlowly(proj, res, () => gen === this.generation);
        if (!shapes || gen !== this.generation) return;
        this.fineShapes = shapes;
        this.render();
      }).catch(() => { /* the 1:50m map will do */ });
    }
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
    const w = Math.min(full.w, Math.max(this.minW, v.w));
    const h = w * (full.h / full.w);
    let cx = v.x + v.w / 2, cy = v.y + v.h / 2;
    cx = w >= W ? W / 2 : Math.min(W - w * 0.2, Math.max(w * 0.2, cx));
    cy = h >= this.H ? this.H / 2 : Math.min(this.H - h * 0.2, Math.max(h * 0.2, cy));
    return { x: cx - w / 2, y: cy - h / 2, w, h };
  }

  /** Map units per screen pixel. */
  unit() {
    const r = this.host.getBoundingClientRect();
    return r.width ? this.view.w / r.width : 1;
  }

  private sizeCanvas() {
    const r = this.host.getBoundingClientRect();
    const dpr = dprOf();
    const w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
  }

  /** After the view changes: move the SVG marks now, repaint on the next frame. */
  private apply() {
    const v = this.view;
    this.svg.setAttribute('viewBox', `${v.x.toFixed(4)} ${v.y.toFixed(4)} ${v.w.toFixed(4)} ${v.h.toFixed(4)}`);
    const u = this.unit();
    for (const g of this.svg.querySelectorAll<SVGGElement>('[data-at]')) {
      g.setAttribute('transform', `translate(${g.dataset.at!.replace(' ', ',')}) scale(${u})`);
    }
    this.render();
  }

  private render() {
    if (this.raf || !this.coarseShapes) return;
    this.raf = requestAnimationFrame(() => {
      this.raf = 0;
      this.paint();
    });
  }

  private paint() {
    const ctx = this.ctx, c = this.colours, v = this.view;
    if (!this.coarseShapes) return;
    const cw = this.canvas.width, ch = this.canvas.height;
    const dpr = dprOf();
    const s = cw / v.w; // device pixels per map unit
    const px = dpr / s; // map units per CSS pixel
    const shapes = this.fineShapes && v.w < this.fullView().w / FINE_AT ? this.fineShapes : this.coarseShapes;
    const vis = (b: Box) => b[2] >= v.x && b[0] <= v.x + v.w && b[3] >= v.y && b[1] <= v.y + v.h;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = this.sphere ? c.deep : c.sea;
    ctx.fillRect(0, 0, cw, ch);
    ctx.setTransform(s, 0, 0, s, -v.x * s, -v.y * s);
    if (this.sphere) {
      ctx.fillStyle = c.sea;
      ctx.fill(this.sphere);
    }
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // Land.
    ctx.fillStyle = c.land;
    for (const sh of shapes.others) if (vis(sh.box)) ctx.fill(sh.p);
    for (const sh of shapes.states.values()) if (vis(sh.box)) ctx.fill(sh.p);
    // Borders. On the coastline-only map they're drawn in the land's own colour, which
    // hides the hairline seams where neighbouring countries meet.
    ctx.strokeStyle = this.kind === 'bare' ? c.land : c.border;
    ctx.lineWidth = (this.kind === 'bare' ? 1.2 : 0.9) * px;
    for (const sh of shapes.borders) if (vis(sh.box)) ctx.stroke(sh.p);

    // Lit-up countries, and the one under the cursor.
    const asking = this.shades.some(x => x.cls === 'ask');
    const pulse = asking ? 0.72 + 0.28 * Math.cos(performance.now() / 320) : 1;
    for (const { id, cls } of this.shades) {
      const sh = shapes.states.get(id) ?? this.coarseShapes.states.get(id);
      if (!sh) continue;
      ctx.globalAlpha = cls === 'wrong' ? 0.45 : cls === 'ask' ? pulse : 1;
      ctx.fillStyle = SHADE[cls]?.(c) ?? c.accent;
      ctx.fill(sh.p);
      ctx.globalAlpha = 1;
      if (cls !== 'wrong') {
        ctx.strokeStyle = c.ink;
        ctx.lineWidth = 1.4 * px;
        ctx.stroke(sh.p);
      }
    }
    if (this.hoverId) {
      const sh = shapes.states.get(this.hoverId);
      if (sh) {
        ctx.globalAlpha = 0.14;
        ctx.fillStyle = c.ink;
        ctx.fill(sh.p);
        ctx.globalAlpha = 1;
      }
    }

    // Coastlines: a fine line on every map. It shows the shape of the land, never borders.
    ctx.strokeStyle = c.coast;
    ctx.lineWidth = 0.8 * px;
    for (const sh of shapes.coast) if (vis(sh.box)) ctx.stroke(sh.p);
    if (this.sphere) {
      ctx.strokeStyle = c.line;
      ctx.lineWidth = px;
      ctx.stroke(this.sphere);
    }

    // Rings round tiny states, and names: in screen pixels.
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const k = s / dpr; // CSS pixels per map unit
    const toScreen = (p: [number, number]) => [(p[0] - v.x) * k, (p[1] - v.y) * k] as const;
    const sw = cw / dpr, shh = ch / dpr;
    if (this.kind !== 'bare') {
      ctx.strokeStyle = c.border;
      ctx.lineWidth = 1.2;
      for (const id of this.opts.tiny) {
        const p = this.labelPts.get(id);
        if (!p) continue;
        const [x, y] = toScreen(p);
        if (x < -10 || y < -10 || x > sw + 10 || y > shh + 10) continue;
        ctx.beginPath();
        ctx.arc(x, y, 5, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    if (this.kind === 'names') this.paintNames(toScreen, sw, shh, k);
    if (asking) this.render();
  }

  /** Country names, biggest first, as many as fit without overlapping. */
  private paintNames(toScreen: (p: [number, number]) => readonly [number, number], sw: number, sh: number, k: number) {
    const ctx = this.ctx, c = this.colours;
    const placed: Box[] = [];
    const order = [...this.labelSize.entries()].sort((a, b) => b[1] - a[1]);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    for (const [id, size] of order) {
      const scr = Math.max(size, this.opts.tiny.has(id) ? 9 : 0) * k;
      if (scr < 26) continue;
      const p = this.labelPts.get(id);
      if (!p) continue;
      const [x, y] = toScreen(p);
      if (x < -60 || y < -20 || x > sw + 60 || y > sh + 20) continue;
      const name = this.opts.names.get(id) ?? id;
      const big = scr > 120;
      const font = big ? '750 13px Archivo, system-ui, sans-serif' : '650 11.5px Archivo, system-ui, sans-serif';
      ctx.font = font;
      const key = `${font}|${name}`;
      let tw = this.textW.get(key);
      if (tw == null) { tw = ctx.measureText(name).width; this.textW.set(key, tw); }
      const hh = big ? 15 : 13;
      const box: Box = [x - tw / 2 - 3, y - hh / 2, x + tw / 2 + 3, y + hh / 2];
      if (placed.some(b => b[0] < box[2] && box[0] < b[2] && b[1] < box[3] && box[1] < b[3])) continue;
      placed.push(box);
      ctx.lineWidth = 3;
      ctx.strokeStyle = c.halo;
      ctx.strokeText(name, x, y);
      ctx.fillStyle = big ? c.ink : c.mute;
      ctx.globalAlpha = big ? 0.82 : 1;
      ctx.fillText(name, x, y);
      ctx.globalAlpha = 1;
    }
  }

  private stop() {
    this.anim?.kill();
    this.anim = null;
  }

  /** Animates to a view (eased, zooming in log space so it doesn't lurch). */
  setView(v: View, seconds = 0) {
    const to = this.clamp(v);
    this.stop();
    if (!seconds || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.view = to;
      this.apply();
      return;
    }
    const from = { ...this.view };
    const t0 = performance.now();
    const lf = Math.log(from.w), lt = Math.log(to.w);
    let raf = 0;
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / (seconds * 1000));
      const e = 1 - (1 - k) ** 4;
      const w = Math.exp(lf + (lt - lf) * e);
      const h = w * (to.h / to.w);
      const cx = from.x + from.w / 2 + (to.x + to.w / 2 - from.x - from.w / 2) * e;
      const cy = from.y + from.h / 2 + (to.y + to.h / 2 - from.y - from.h / 2) * e;
      this.view = { x: cx - w / 2, y: cy - h / 2, w, h };
      this.apply();
      if (k < 1) raf = requestAnimationFrame(step);
      else this.anim = null;
    };
    raf = requestAnimationFrame(step);
    this.anim = { kill: () => cancelAnimationFrame(raf) };
  }

  reset(seconds = 0.6) {
    this.setView(this.fullView(), seconds);
  }

  /** Zooms by `f` about a map point (the middle by default), keeping that point still. */
  zoomBy(f: number, about?: [number, number], seconds = 0.35) {
    const v = this.view;
    const [ax, ay] = about ?? [v.x + v.w / 2, v.y + v.h / 2];
    this.setView({ x: ax - (ax - v.x) / f, y: ay - (ay - v.y) / f, w: v.w / f, h: v.h / f }, seconds);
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
    this.sizeCanvas();
    const full = this.fullView();
    const k = Math.min(1, this.view.w / full.w || 1);
    const cx = this.view.x + this.view.w / 2, cy = this.view.y + this.view.h / 2;
    this.view = this.clamp({ x: cx - (full.w * k) / 2, y: cy - (full.h * k) / 2, w: full.w * k, h: full.h * k });
    this.apply();
  }

  // ------------------------------------------------------------------ input

  private toMap(clientX: number, clientY: number): [number, number] {
    const r = this.host.getBoundingClientRect();
    const v = this.view;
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
    let trail: { t: number; x: number; y: number }[] = [];
    let lastTap = { t: 0, x: 0, y: 0 };

    // The wheel eases towards where it's heading, so a burst of notches is one smooth zoom.
    let wheelGoal = 0, wheelAt: [number, number] = [0, 0], wheelRaf = 0;
    const wheelStep = () => {
      wheelRaf = 0;
      if (!wheelGoal) return;
      const v = this.view;
      const w = Math.exp(Math.log(v.w) + (Math.log(wheelGoal) - Math.log(v.w)) * 0.3);
      const f = v.w / w;
      const [ax, ay] = wheelAt;
      this.view = this.clamp({ x: ax - (ax - v.x) / f, y: ay - (ay - v.y) / f, w, h: v.h / f });
      this.apply();
      if (Math.abs(Math.log(wheelGoal / this.view.w)) > 0.003) wheelRaf = requestAnimationFrame(wheelStep);
      else wheelGoal = 0;
    };

    svg.addEventListener('pointerdown', e => {
      try { svg.setPointerCapture(e.pointerId); } catch { /* synthetic events */ }
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      this.stop();
      wheelGoal = 0;
      if (pts.size === 1) {
        start = { x: e.clientX, y: e.clientY, view: { ...this.view }, t: performance.now() };
        trail = [{ t: performance.now(), x: e.clientX, y: e.clientY }];
        moved = false;
      } else if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        pinch = { d: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), mid: this.toMap((a.x + b.x) / 2, (a.y + b.y) / 2), view: { ...this.view } };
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
            const id = (ll && this.stateAt(ll as [number, number])) ?? null;
            if (id !== this.hoverId) { this.hoverId = id; this.render(); }
          });
        }
        return;
      }
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 2 && pinch) {
        // Pinch: the map point that started under the fingers stays under them.
        const [a, b] = [...pts.values()];
        const f = Math.hypot(a.x - b.x, a.y - b.y) / pinch.d;
        const v = pinch.view;
        const r = this.host.getBoundingClientRect();
        const w = Math.max(this.minW, Math.min(this.fullView().w, v.w / f));
        const s = r.width / w; // CSS px per map unit at the new zoom
        const mx = (a.x + b.x) / 2 - r.left, my = (a.y + b.y) / 2 - r.top;
        this.view = this.clamp({ x: pinch.mid[0] - mx / s, y: pinch.mid[1] - my / s, w, h: w * (v.h / v.w) });
        this.apply();
        return;
      }
      if (pts.size === 1 && start) {
        const dx = e.clientX - start.x, dy = e.clientY - start.y;
        if (!moved && Math.hypot(dx, dy) < 6) return;
        moved = true;
        svg.classList.add('dragging');
        this.hoverId = null;
        const r = this.host.getBoundingClientRect();
        const s = r.width / start.view.w;
        this.view = this.clamp({ ...start.view, x: start.view.x - dx / s, y: start.view.y - dy / s });
        this.apply();
        trail.push({ t: performance.now(), x: e.clientX, y: e.clientY });
        if (trail.length > 6) trail.shift();
      }
    });
    const end = (e: PointerEvent) => {
      if (!pts.has(e.pointerId)) return;
      pts.delete(e.pointerId);
      if (pts.size < 2) pinch = null;
      if (pts.size === 0) {
        svg.classList.remove('dragging');
        const now = performance.now();
        if (!moved && start && e.type === 'pointerup' && now - start.t < 600) {
          const xy = this.toMap(e.clientX, e.clientY);
          // A second tap on the same spot zooms in there (a mouse has double-click).
          if (e.pointerType !== 'mouse' && now - lastTap.t < 320 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 30) {
            lastTap.t = 0;
            this.zoomBy(2.2, xy);
          } else {
            lastTap = { t: now, x: e.clientX, y: e.clientY };
            const ll = this.proj.invert?.(xy);
            if (ll && Number.isFinite(ll[0])) this.onPick?.(xy, ll as [number, number]);
          }
        } else if (moved && start && trail.length > 1) {
          // A flick carries on and slows down.
          const a = trail[0], b = trail[trail.length - 1];
          const dt = Math.max(1, b.t - a.t);
          let vx = (b.x - a.x) / dt, vy = (b.y - a.y) / dt;
          if (now - b.t < 60 && Math.hypot(vx, vy) > 0.25) {
            let t = now, raf = 0;
            const glide = (n: number) => {
              const step = Math.min(40, n - t);
              t = n;
              const r = this.host.getBoundingClientRect();
              const s = r.width / this.view.w;
              this.view = this.clamp({ ...this.view, x: this.view.x - (vx * step) / s, y: this.view.y - (vy * step) / s });
              this.apply();
              const decay = Math.pow(0.93, step / 16);
              vx *= decay;
              vy *= decay;
              if (Math.hypot(vx, vy) > 0.02) raf = requestAnimationFrame(glide);
              else this.anim = null;
            };
            raf = requestAnimationFrame(glide);
            this.anim = { kill: () => cancelAnimationFrame(raf) };
          }
        }
        start = null;
      } else if (pts.size === 1) {
        // One finger left after a pinch: carry on as a drag from here.
        const [p] = [...pts.values()];
        start = { x: p.x, y: p.y, view: { ...this.view }, t: 0 };
        trail = [];
      }
    };
    svg.addEventListener('pointerup', end);
    svg.addEventListener('pointercancel', end);
    svg.addEventListener('pointerleave', () => { if (!pts.size && this.hoverId) { this.hoverId = null; this.render(); } });
    svg.addEventListener('wheel', e => {
      e.preventDefault();
      this.stop();
      // Trackpad pinches arrive as wheel events with ctrlKey and small deltas.
      const d = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      const f = Math.exp(-d * (e.ctrlKey ? 0.012 : 0.0028));
      wheelAt = this.toMap(e.clientX, e.clientY);
      wheelGoal = Math.max(this.minW, Math.min(this.fullView().w, (wheelGoal || this.view.w) / f));
      if (!wheelRaf) wheelRaf = requestAnimationFrame(wheelStep);
    }, { passive: false });
    svg.addEventListener('dblclick', e => {
      e.preventDefault();
      this.zoomBy(2.2, this.toMap(e.clientX, e.clientY));
    });
  }

  // ------------------------------------------------------------------ geography

  project(ll: [number, number]): [number, number] | null {
    const p = this.proj(ll);
    return p ? [p[0], p[1]] : null;
  }

  /** The most detailed shapes loaded so far. */
  private best(): Res {
    return this.fine ?? this.world.coarse;
  }

  /** The state a longitude/latitude falls in, if any. */
  stateAt(ll: [number, number]): string | undefined {
    const res = this.best();
    for (const [id, [[w, s], [e, n]]] of res.boxes) {
      if (ll[1] < s || ll[1] > n) continue;
      const inLon = w <= e ? ll[0] >= w && ll[0] <= e : ll[0] >= w || ll[0] <= e;
      if (!inLon) continue;
      if (geoContains(res.states.get(id)!, ll)) return id;
    }
    return undefined;
  }

  hasShape(id: string) {
    return this.world.coarse.states.has(id) || !!this.fine?.states.has(id);
  }

  private feature(id: string) {
    return this.best().states.get(id) ?? this.world.coarse.states.get(id);
  }

  private rings(id: string): Position[][] {
    const g = this.feature(id)?.geometry;
    if (!g) return [];
    return g.type === 'Polygon' ? [g.coordinates[0]] : g.type === 'MultiPolygon' ? g.coordinates.map(p => p[0]) : [];
  }

  /** Distance in km from a point to the nearest edge of a state (0 inside it). */
  kmToState(id: string, ll: [number, number], fallback?: [number, number]): number {
    const f = this.feature(id);
    if (!f) return fallback ? geoDistance(ll, fallback) * 6371 : Infinity;
    if (geoContains(f, ll)) return 0;
    let best = Infinity;
    for (const ring of this.rings(id)) {
      const step = Math.max(1, Math.floor(ring.length / 2000));
      for (let i = 0; i < ring.length; i += step) best = Math.min(best, geoDistance(ll, ring[i] as [number, number]));
    }
    return best * 6371;
  }

  /** The nearest point of a state's edge to a point (for the line drawn after a miss). */
  nearestPoint(id: string, ll: [number, number]): [number, number] | undefined {
    let best = Infinity, at: [number, number] | undefined;
    for (const ring of this.rings(id)) {
      for (const p of ring) {
        const d = geoDistance(ll, p as [number, number]);
        if (d < best) { best = d; at = p as [number, number]; }
      }
    }
    return at;
  }

  /** Map-unit box of a state's main landmass (France without French Guiana). */
  stateBox(id: string): [[number, number], [number, number]] | undefined {
    const g = (this.world.coarse.states.get(id) ?? this.fine?.states.get(id))?.geometry;
    if (!g) {
      const p = this.labelPts.get(id);
      return p ? [[p[0] - 4, p[1] - 4], [p[0] + 4, p[1] + 4]] : undefined;
    }
    const polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
    const areas = polys.map(p => geoArea({ type: 'Polygon', coordinates: p } as Polygon));
    const main = polys[areas.indexOf(Math.max(...areas))];
    return this.path.bounds({ type: 'Polygon', coordinates: main } as Polygon) as [[number, number], [number, number]];
  }

  // ------------------------------------------------------------------ marks

  clear() {
    this.gOver.replaceChildren();
    this.gTop.replaceChildren();
    this.shades = [];
    this.hoverId = null;
    this.render();
  }

  /** Fills a state (and rings it if it's tiny, so it can be seen). */
  shade(id: string, cls: string) {
    this.shades = this.shades.filter(x => x.id !== id);
    this.shades.push({ id, cls });
    if (!this.hasShape(id) || this.opts.tiny.has(id)) {
      const p = this.labelPts.get(id);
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
    this.tag(g, text, 0, cls === 'km' ? -8 : 4);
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
}
