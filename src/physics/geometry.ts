// Pure 2D geometry for country shapes. No Rapier, no Three: used by the build
// script, the validation script, the ranking script and the browser.

export type Pt = [number, number];

/** Signed area of a ring (positive when counter-clockwise). */
export function ringArea(r: Pt[]): number {
  let s = 0;
  for (let i = 0, n = r.length; i < n; i++) {
    const [x0, y0] = r[i];
    const [x1, y1] = r[(i + 1) % n];
    s += x0 * y1 - x1 * y0;
  }
  return s / 2;
}

export interface Moments {
  /** Area (m²). */
  A: number;
  /** Centroid. */
  cx: number;
  cy: number;
  /** Second moments of area about the centroid: ∫(y-cy)² dA, ∫(x-cx)² dA, ∫(x-cx)(y-cy) dA. */
  Sxx: number;
  Syy: number;
  Sxy: number;
}

/**
 * Exact area, centroid and second moments of a polygon with holes, by Green's
 * theorem. The outer ring is taken counter-clockwise and every hole clockwise,
 * whatever order they come in, so holes subtract.
 */
export function polygonMoments(rings: Pt[][]): Moments {
  let A = 0, Mx = 0, My = 0, Ixx = 0, Iyy = 0, Ixy = 0;
  rings.forEach((ring, k) => {
    const sa = ringArea(ring);
    const want = k === 0 ? 1 : -1;
    const r = Math.sign(sa) === want ? ring : [...ring].reverse();
    for (let i = 0, n = r.length; i < n; i++) {
      const [x0, y0] = r[i];
      const [x1, y1] = r[(i + 1) % n];
      const c = x0 * y1 - x1 * y0;
      A += c / 2;
      Mx += (x0 + x1) * c / 6;
      My += (y0 + y1) * c / 6;
      Ixx += (y0 * y0 + y0 * y1 + y1 * y1) * c / 12; // ∫ y² dA
      Iyy += (x0 * x0 + x0 * x1 + x1 * x1) * c / 12; // ∫ x² dA
      Ixy += (x0 * y1 + 2 * x0 * y0 + 2 * x1 * y1 + x1 * y0) * c / 24; // ∫ xy dA
    }
  });
  const cx = Mx / A, cy = My / A;
  return {
    A, cx, cy,
    Sxx: Ixx - A * cy * cy,
    Syy: Iyy - A * cx * cx,
    Sxy: Ixy - A * cx * cy,
  };
}

/** Convex hull, counter-clockwise, no collinear points (Andrew's monotone chain). */
export function convexHull(points: Pt[]): Pt[] {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const cross = (o: Pt, a: Pt, b: Pt) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: Pt[] = [];
  for (const q of p) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop();
    lower.push(q);
  }
  const upper: Pt[] = [];
  for (let i = p.length - 1; i >= 0; i--) {
    const q = p[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], q) <= 0) upper.pop();
    upper.push(q);
  }
  return lower.slice(0, -1).concat(upper.slice(0, -1));
}

/** Ramer–Douglas–Peucker simplification of a closed ring. */
export function simplifyRing(ring: Pt[], tol: number): Pt[] {
  if (ring.length <= 8) return ring;
  // Split the closed ring at its two most distant points so RDP has fixed ends.
  let a = 0, b = 0, best = -1;
  for (let i = 0; i < ring.length; i++) {
    const d = (ring[i][0] - ring[0][0]) ** 2 + (ring[i][1] - ring[0][1]) ** 2;
    if (d > best) { best = d; b = i; }
  }
  const rdp = (pts: Pt[]): Pt[] => {
    const keep = new Uint8Array(pts.length);
    keep[0] = keep[pts.length - 1] = 1;
    const stack: [number, number][] = [[0, pts.length - 1]];
    while (stack.length) {
      const [s, e] = stack.pop()!;
      const [x0, y0] = pts[s], [x1, y1] = pts[e];
      const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy) || 1e-12;
      let md = -1, mi = -1;
      for (let i = s + 1; i < e; i++) {
        const d = Math.abs(dy * pts[i][0] - dx * pts[i][1] + x1 * y0 - y1 * x0) / len;
        if (d > md) { md = d; mi = i; }
      }
      if (md > tol) { keep[mi] = 1; stack.push([s, mi], [mi, e]); }
    }
    return pts.filter((_, i) => keep[i]);
  };
  const first = rdp(ring.slice(a, b + 1));
  const second = rdp([...ring.slice(b), ring[0]]);
  return first.concat(second.slice(1, -1));
}

export interface EdgeRest {
  /** Hull edge index i (edge from hull[i] to hull[i+1]). */
  edge: number;
  /** Slope range (degrees) on which the shape can sit still on this edge. */
  minDeg: number;
  maxDeg: number;
}

/**
 * Where can the shape sit still on a slope, if it rolls toward +x?
 *
 * Only the convex hull touches a flat slope, so a shape can rest on a hull edge
 * when the vertical line through its centre of mass lands inside that edge.
 * For hull edge p_i → p_{i+1} (counter-clockwise, so it runs downhill when it is
 * the bottom edge), with s = how far along the edge the COM sits and h = its
 * height above the edge, the shape stays put on slope θ exactly when
 *   0 ≤ s + h·tanθ ≤ L
 * which gives the slope range below. `com` is in the same frame as `hull`.
 */
export function restRanges(hull: Pt[], com: Pt = [0, 0]): EdgeRest[] {
  const out: EdgeRest[] = [];
  const n = hull.length;
  for (let i = 0; i < n; i++) {
    const p = hull[i], q = hull[(i + 1) % n];
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (L < 1e-9) continue;
    const ux = (q[0] - p[0]) / L, uy = (q[1] - p[1]) / L;
    const nx = -uy, ny = ux; // inward normal for a CCW hull
    const s = (com[0] - p[0]) * ux + (com[1] - p[1]) * uy;
    const h = (com[0] - p[0]) * nx + (com[1] - p[1]) * ny;
    const hi = Math.atan2(L - s, h) * 180 / Math.PI;
    const lo = Math.max(0, Math.atan2(-s, h) * 180 / Math.PI);
    if (hi > lo) out.push({ edge: i, minDeg: lo, maxDeg: hi });
  }
  return out;
}

/**
 * The slope above which the shape cannot sit still in any orientation: from rest
 * it always starts rolling. A circle scores 0°, a regular n-gon 180°/n, a
 * square 45°. Lower is more rollable.
 */
export function mustRollAngle(hull: Pt[], com: Pt = [0, 0]): number {
  return restRanges(hull, com).reduce((m, r) => Math.max(m, r.maxDeg), 0);
}

/** Fraction of hull perimeter that is a resting spot on slope θ (rough "trap" measure). */
export function trapShare(hull: Pt[], slopeDeg: number, com: Pt = [0, 0]): number {
  const n = hull.length;
  let per = 0, trap = 0;
  const ranges = new Map(restRanges(hull, com).map(r => [r.edge, r]));
  for (let i = 0; i < n; i++) {
    const p = hull[i], q = hull[(i + 1) % n];
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
    per += L;
    const r = ranges.get(i);
    if (r && slopeDeg >= r.minDeg && slopeDeg <= r.maxDeg) trap += L;
  }
  return trap / per;
}

/** Isoperimetric roundness of the hull: 4πA/P², 1 for a circle. */
export function hullRoundness(hull: Pt[]): number {
  let P = 0;
  for (let i = 0; i < hull.length; i++) {
    const p = hull[i], q = hull[(i + 1) % hull.length];
    P += Math.hypot(q[0] - p[0], q[1] - p[1]);
  }
  return (4 * Math.PI * ringArea(hull)) / (P * P);
}

/** How far the centre of mass sits from the centre of the hull's area, relative to its size. */
export function comOffset(hull: Pt[], com: Pt = [0, 0]): number {
  const m = polygonMoments([hull]);
  return Math.hypot(m.cx - com[0], m.cy - com[1]) / Math.sqrt(m.A);
}

export interface Inertia3D {
  mass: number;
  /** Principal moments (kg·m²) in the frame given by `frameAngle`. */
  principal: [number, number, number];
  /** Rotation about local z (radians) from the shape frame to the principal frame. */
  frameAngle: number;
}

/**
 * Inertia of the shape cut from a slab of thickness t and density rho, lying in
 * the local x–y plane with its centroid at the origin and extruded ±t/2 in z.
 *   Ixx = ρt·∫y² + m t²/12,  Iyy = ρt·∫x² + m t²/12,  Izz = ρt·(∫x² + ∫y²),
 *   Ixy = −ρt·∫xy
 * The x–y block is rotated to its principal axes; z is already principal.
 */
export function slabInertia(m: Moments, t: number, rho: number): Inertia3D {
  const mass = rho * t * m.A;
  const Ixx = rho * t * m.Sxx + mass * t * t / 12;
  const Iyy = rho * t * m.Syy + mass * t * t / 12;
  const Ixy = -rho * t * m.Sxy;
  const Izz = rho * t * (m.Sxx + m.Syy);
  const mean = (Ixx + Iyy) / 2;
  const rad = Math.hypot((Ixx - Iyy) / 2, Ixy);
  const frameAngle = 0.5 * Math.atan2(2 * Ixy, Ixx - Iyy);
  return { mass, principal: [mean + rad, mean - rad, Izz], frameAngle };
}
