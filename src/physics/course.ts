// Obstacle courses. One list of pieces drives both the physics and the drawing,
// so what you see is exactly what the countries hit.
//
// Everything is in the race frame: x runs down the slope, y is the slope's
// normal (the flat ground's top is y = 0), and every piece spans the full width
// of the track. A piece is a 2D profile in x–y, extruded across the lanes.

export type CourseId = 'plain' | 'bumps' | 'cobbles' | 'stairs' | 'jump' | 'hump' | 'gauntlet';

export const COURSES: { id: CourseId; name: string; blurb: string }[] = [
  { id: 'plain', name: 'Plain hill', blurb: 'Just the slope. Pure rollability.' },
  { id: 'bumps', name: 'Speed bumps', blurb: 'A bump every 6 m. Corners hate them.' },
  { id: 'cobbles', name: 'Cobbles', blurb: 'Lumpy all the way down. Big shapes ride over it.' },
  { id: 'stairs', name: 'Stairs', blurb: 'Five drops of 30 cm. Mind the step.' },
  { id: 'jump', name: 'Ramp and gap', blurb: 'A kicker, then a hole. Too slow and you fall in.' },
  { id: 'hump', name: 'The hump', blurb: 'A big rise halfway. You need speed to get over.' },
  { id: 'gauntlet', name: 'Gauntlet', blurb: 'Bumps, stairs and the gap, all in one.' },
];

/** A box spanning the track: x from x0 to x1, top at y. Ground and steps. */
export interface SlabPiece { kind: 'slab'; x0: number; x1: number; top: number }
/** A convex 2D profile (CCW points), extruded across the track. Bumps, ramps. */
export interface ProfilePiece { kind: 'profile'; pts: [number, number][] }
export type Piece = SlabPiece | ProfilePiece;

export interface Course {
  id: CourseId;
  pieces: Piece[];
  /** Ground height under x, for placing labels and drawing. */
  groundAt(x: number): number;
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
  }

  pieces.unshift(...ground);
  const groundAt = (x: number) => {
    for (const g of ground) if (x >= g.x0 && x < g.x1) return g.top;
    return -10;
  };
  return { id, pieces, groundAt, gaps };
}
