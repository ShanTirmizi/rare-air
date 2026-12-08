// Obstacle courses. One list of pieces drives both the physics and the drawing,
// so what you see is exactly what the countries hit.
//
// Everything is in the race frame: x runs down the slope, y is the slope's
// normal (the flat ground's top is y = 0), and every piece spans the full width
// of the track. A piece is a 2D profile in x–y, extruded across the lanes.

export type CourseId =
  | 'plain' | 'bumps' | 'cobbles' | 'stairs' | 'jump' | 'hump' | 'gauntlet'
  | 'moguls' | 'rollers' | 'washboard' | 'cliff' | 'skijump' | 'potholes' | 'chaos';

export const COURSES: { id: CourseId; name: string; blurb: string }[] = [
  { id: 'plain', name: 'Plain hill', blurb: 'Just the slope. Pure rollability.' },
  { id: 'bumps', name: 'Speed bumps', blurb: 'A bump every 6 m. Corners hate them.' },
  { id: 'cobbles', name: 'Cobbles', blurb: 'Lumpy all the way down. Big shapes ride over it.' },
  { id: 'stairs', name: 'Stairs', blurb: 'Five drops of 30 cm. Mind the step.' },
  { id: 'jump', name: 'Ramp and gap', blurb: 'A kicker, then a hole. Too slow and you fall in.' },
  { id: 'hump', name: 'The hump', blurb: 'A big rise halfway. You need speed to get over.' },
  { id: 'gauntlet', name: 'Gauntlet', blurb: 'Bumps, stairs and the gap, all in one.' },
  { id: 'moguls', name: 'Moguls', blurb: 'Lumps of every size, no pattern. Corners get bullied.' },
  { id: 'rollers', name: 'Rollers', blurb: 'Long swells every 15 m. Up, over, repeat.' },
  { id: 'washboard', name: 'Washboard', blurb: 'Tight ripples the whole way. Rattles the corners off.' },
  { id: 'cliff', name: 'The cliff', blurb: 'A 2 m drop halfway down. Land it or lie there.' },
  { id: 'skijump', name: 'Ski jump', blurb: 'A big launch ramp over a 5 m hole. Fly or fall.' },
  { id: 'potholes', name: 'Potholes', blurb: 'Holes all the way down. Small countries fit in them.' },
  { id: 'chaos', name: 'Chaos', blurb: 'A random mix of everything. New random tilts deals a new hill.' },
];

/** A box spanning the track: x from x0 to x1, top at y. Ground and steps. */
export interface SlabPiece { kind: 'slab'; x0: number; x1: number; top: number }
/** A convex 2D profile (CCW points), extruded across the track. Bumps, ramps. */
export interface ProfilePiece { kind: 'profile'; pts: [number, number][] }
export type Piece = SlabPiece | ProfilePiece;

export interface Course {
  id: CourseId;
  pieces: Piece[];
  /** Ground height under x (−10 over a hole). */
  groundAt(x: number): number;
  /** Ground height for cameras and labels: bridges holes with the height before them. */
  surfaceAt(x: number): number;
  /** Is there a hole here? (x ranges with no ground.) */
  gaps: [number, number][];
}

function mulberry32(a: number) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A circular-arc bump of half-width w and height h centred at x, on ground at y0. */
function bump(x: number, w: number, h: number, y0 = 0, n = 10): ProfilePiece {
  // Circle through (x-w, y0), (x, y0+h), (x+w, y0): radius R, centre below.
  const R = (w * w + h * h) / (2 * h);
  const cy = y0 + h - R;
  const a = Math.asin(w / R);
  const pts: [number, number][] = [];
  // CCW in x–y with y up: go along the bottom left→right, then over the top right→left.
  pts.push([x - w, y0 - 0.05], [x + w, y0 - 0.05]);
  for (let i = 0; i <= n; i++) {
    const t = a - (2 * a * i) / n;
    pts.push([x + R * Math.sin(t), cy + R * Math.cos(t)]);
  }
  return { kind: 'profile', pts };
}

export function buildCourse(id: CourseId, length: number, seed = 1): Course {
  const pieces: Piece[] = [];
  const gaps: [number, number][] = [];
  const START = -40; // ground runs well behind the start (grids in the shared lane start back there)
  const END = length + 60;

  // Ground is a run of slabs; stairs lower it, the jump cuts a hole in it.
  const ground: SlabPiece[] = [];
  const addGround = (x0: number, x1: number, top: number) => ground.push({ kind: 'slab', x0, x1, top });

  const stairs = (from: number, to: number, n: number, drop: number) => {
    const step = (to - from) / n;
    addGround(START, from, 0);
    for (let i = 0; i < n; i++) addGround(from + i * step, from + (i + 1) * step, -(i + 1) * drop);
    return -n * drop;
  };

  const rng = mulberry32(seed * 7919 + 13);
  // A hole from a to b in ground at height y (ground before a is the caller's job).
  const hole = (a: number, b: number) => gaps.push([a, b]);
  const wedge = (x0: number, x1: number, y: number, h: number) =>
    pieces.push({ kind: 'profile', pts: [[x0, y], [x1, y], [x1, y + h]] });
  switch (id) {
    case 'plain':
      addGround(START, END, 0);
      break;
    case 'bumps':
      addGround(START, END, 0);
      for (let x = 6; x < length - 2; x += 6) pieces.push(bump(x, 0.45, 0.16));
      break;
    case 'cobbles':
      addGround(START, END, 0);
      for (let x = 2.5; x < length - 1; x += 0.7 + rng() * 0.9) pieces.push(bump(x, 0.18 + rng() * 0.12, 0.05 + rng() * 0.06, 0, 6));
      break;
    case 'stairs': {
      const base = stairs(length * 0.2, length * 0.2 + 15, 5, 0.3);
      addGround(length * 0.2 + 15, END, base);
      break;
    }
    case 'hump': {
      addGround(START, END, 0);
      pieces.push(bump(length * 0.5, 4, 0.7, 0, 16));
      break;
    }
    case 'jump': {
      const kick = length * 0.45;
      const gap0 = kick + 2.2, gap1 = gap0 + 2.6;
      addGround(START, gap0, 0);
      addGround(gap1, END, 0);
      gaps.push([gap0, gap1]);
      // A wedge kicker ending at the lip of the gap.
      pieces.push({ kind: 'profile', pts: [[kick, 0], [gap0, 0], [gap0, 0.45]] });
      break;
    }
    case 'gauntlet': {
      // Bumps, then stairs, then the gap, scaled to the course.
      const a = length * 0.12, b = length * 0.32, c = length * 0.6;
      for (let x = a; x < b - 2; x += 4) pieces.push(bump(x, 0.4, 0.14));
      const base = stairs(b, b + 6, 3, 0.25);
      const kick = c, gap0 = kick + 2, gap1 = gap0 + 2.2;
      addGround(b + 6, gap0, base);
      addGround(gap1, END, base);
      gaps.push([gap0, gap1]);
      pieces.push({ kind: 'profile', pts: [[kick, base], [gap0, base], [gap0, base + 0.4]] });
      break;
    }
    case 'moguls':
      addGround(START, END, 0);
      for (let x = 4; x < length - 2; x += 2.5 + rng() * 6) {
        const w = 0.5 + rng() * 1.6;
        pieces.push(bump(x, w, Math.min(w * 0.45, 0.12 + rng() * 0.5), 0, 12));
      }
      break;
    case 'rollers':
      addGround(START, END, 0);
      for (let x = 8; x < length - 4; x += 15) pieces.push(bump(x, 3.2, 0.55, 0, 16));
      break;
    case 'washboard':
      addGround(START, END, 0);
      for (let x = 2; x < length - 0.5; x += 0.6) pieces.push(bump(x, 0.26, 0.045, 0, 4));
      break;
    case 'cliff': {
      const c = Math.max(8, length * 0.5);
      addGround(START, c, 0);
      addGround(c, END, -2);
      break;
    }
    case 'skijump': {
      const kick = Math.max(8, length * 0.45), lip = kick + 5, land = lip + 5;
      addGround(START, lip, 0);
      wedge(kick, lip, 0, 0.9);
      hole(lip, land);
      addGround(land, END, -1.2);
      break;
    }
    case 'potholes': {
      let x0 = START;
      for (let x = 6; x < length - 3; x += 7 + rng() * 12) {
        const w = 0.7 + rng() * 1.1;
        addGround(x0, x, 0);
        hole(x, x + w);
        x0 = x + w;
      }
      addGround(x0, END, 0);
      break;
    }
    case 'chaos': {
      // Segments of 15–30 m, each a random feature, on a ground that only ever steps down.
      let x = 6, y = 0, x0 = START;
      const flush = (to: number) => { addGround(x0, to, y); x0 = to; };
      while (x < length - 10) {
        const seg = Math.min(15 + rng() * 15, length - x);
        const a = x + 3, b = x + seg - 3;
        switch (Math.floor(rng() * 7)) {
          case 0: for (let u = a; u < b; u += 3 + rng() * 2) pieces.push(bump(u, 0.4, 0.15, y)); break;
          case 1: for (let u = a; u < b; u += 0.7 + rng() * 0.9) pieces.push(bump(u, 0.2 + rng() * 0.1, 0.05 + rng() * 0.06, y, 6)); break;
          case 2: { // a couple of steps down
            const n = 2 + Math.floor(rng() * 2), step = Math.min(3, (b - a) / n);
            for (let i = 0; i < n; i++) { flush(a + i * step); y -= 0.3; }
            break;
          }
          case 3: { // kicker and gap
            const lip = a + 2.2, w = 1.6 + rng() * 1.2;
            wedge(a, lip, y, 0.4);
            flush(lip); hole(lip, lip + w); x0 = lip + w;
            break;
          }
          case 4: pieces.push(bump((a + b) / 2, Math.min(4, (b - a) / 2), 0.6, y, 16)); break;
          case 5: { // a pothole
            const p = a + rng() * Math.max(0, b - a - 2), w = 0.8 + rng() * 0.8;
            flush(p); hole(p, p + w); x0 = p + w;
            break;
          }
          default: break; // a breather
        }
        x += seg;
      }
      flush(END);
      break;
    }
  }

  pieces.unshift(...ground);
  const groundAt = (x: number) => {
    for (const g of ground) if (x >= g.x0 && x < g.x1) return g.top;
    return -10;
  };
  const surfaceAt = (x: number) => {
    for (const [a, b] of gaps) if (x >= a && x < b) return groundAt(a - 0.01);
    const y = groundAt(x);
    return y > -5 ? y : groundAt(Math.max(START, Math.min(x, END - 0.01)));
  };
  return { id, pieces, groundAt, surfaceAt, gaps };
}
