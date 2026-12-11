// A race down a hill, in Rapier 3D. Shared by the browser and the Node scripts.
//
// Frame: x runs downhill along the slope, y is the slope's normal, z runs across
// the lanes. Rather than tilting the ground we tilt gravity by the slope angle,
// which is physically identical and gives one long flat collider with no seams.
// The renderer tilts the whole scene back so it looks like a hill.
import type RAPIER_NS from '@dimforge/rapier3d-compat';
import type { CountryShape } from './types.ts';
import { slabInertia } from './geometry.ts';
import { buildCourse, moverPose, type Course, type CourseId, type Mover } from './course.ts';

type R = typeof RAPIER_NS;

export type Mode = 'upright' | 'free';
/** lanes: everyone in their own lane, no contact. shared: one lane, single file, they hit each other. */
export type Arena = 'lanes' | 'shared';

export interface RaceOptions {
  slopeDeg: number;
  /** Course length along the slope (m). Shapes are ~1.1 m across. */
  length: number;
  /** Slab thickness (m). */
  thickness: number;
  friction: number;
  restitution: number;
  /** upright: the slab can only roll in its own plane (pure rollability). free: full 3D, it can topple. */
  mode: Mode;
  /** Starting speed down the slope (m/s), as rolling, not sliding. */
  push: number;
  /** Seconds before an unfinished race is called. */
  maxTime: number;
  laneSpacing: number;
  dt: number;
  /** Stop simulating a runner once it finishes (headless ranking). */
  freezeFinished: boolean;
  /** Obstacles on the hill. */
  course: CourseId;
  /** Seed for courses with random pieces (cobbles). */
  courseSeed: number;
  /** Blocks for a custom course (see BLOCKS). */
  customSpec: string;
  arena: Arena;
  /** Scale every country by its real size (relative to the others in the race). */
  realSize: boolean;
}

export const DEFAULTS: RaceOptions = {
  slopeDeg: 18,
  length: 40,
  thickness: 0.12,
  friction: 0.8,
  restitution: 0.05,
  mode: 'upright',
  push: 0,
  maxTime: 40,
  laneSpacing: 1.6,
  dt: 1 / 480,
  freezeFinished: false,
  course: 'plain',
  courseSeed: 1,
  customSpec: '',
  arena: 'lanes',
  realSize: false,
};

/**
 * Real-size scale factors: lengths in proportion to √(real area), with the
 * geometric mean of the line-up kept at 1 m². Clamped so a speck like Åland next
 * to Russia is still something you can see and simulate.
 */
export const REAL_MIN = 0.15, REAL_MAX = 6;
export function realScales(shapes: CountryShape[]): number[] {
  if (shapes.length === 0) return [];
  const logMean = shapes.reduce((s, x) => s + Math.log(x.areaKm2), 0) / shapes.length;
  return shapes.map(x => Math.min(REAL_MAX, Math.max(REAL_MIN, Math.sqrt(Math.exp(Math.log(x.areaKm2) - logMean)))));
}

/** Furthest hull point from the centre of mass (m, at scale 1). */
export function hullRadius(shape: CountryShape): number {
  let r = 0;
  for (let i = 0; i < shape.hull.length; i += 2) r = Math.max(r, Math.hypot(shape.hull[i], shape.hull[i + 1]));
  return r;
}

export type RaceEvent =
  | { kind: 'hit'; runner: Runner; strength: number; other: Runner | null }
  | { kind: 'finish'; runner: Runner; place: number }
  | { kind: 'stop'; runner: Runner }
  | { kind: 'topple'; runner: Runner }
  | { kind: 'fall'; runner: Runner };

const DENSITY = 600; // kg/m³, wood-ish. Only ratios matter for the motion.
const G = 9.81;
const STILL_SPEED = 0.02; // m/s
const STILL_SPIN = 0.06; // rad/s
const STILL_TIME = 1.0; // s of stillness before a runner counts as stopped
// A shape sitting on a gently curved part of its outline can sway like a rocking
// chair for ever: rigid-body engines have no rolling resistance to damp it. For a
// race, swaying in place is being stuck: no 20 cm of progress in 8 s = stopped.
const PROGRESS_STEP = 0.2; // m
const PROGRESS_WINDOW = 8; // s

export type Status = 'rolling' | 'stopped' | 'finished' | 'toppled' | 'fell';

export interface Runner {
  shape: CountryShape;
  lane: number;
  body: RAPIER_NS.RigidBody;
  startX: number;
  startAngle: number;
  status: Status;
  /** Progress down the course (m). */
  distance: number;
  /** Furthest progress so far. */
  best: number;
  finishTime: number | null;
  stopTime: number | null;
  speed: number;
  still: number;
  /** Furthest point at the last real progress, and when that was. */
  mark: number;
  markTime: number;
  /** Length scale (1 unless real size). */
  scale: number;
  /** Position across the track. */
  z: number;
  /** Hull radius at this scale. */
  radius: number;
  prevVel: { x: number; y: number; z: number };
  /** Seconds spent in last place, for the commentary. */
  lastFor: number;
}

/** Ground collider group 0, runners group 1: runners touch the ground, and each other only in the shared lane. */
const GROUND_GROUPS = (0x0001 << 16) | 0x0002;
const RUNNER_GROUPS = (0x0002 << 16) | 0x0001;
const RUNNER_GROUPS_SHARED = (0x0002 << 16) | 0x0003;

export class Race {
  readonly world: RAPIER_NS.World;
  readonly runners: Runner[] = [];
  readonly opts: RaceOptions;
  time = 0;

  readonly course: Course;
  readonly events: RaceEvent[] = [];
  /** Lowest ground top: below this by a margin, a runner has fallen off. */
  private floor: number;
  private gravity: { x: number; y: number };
  private byCollider = new Map<number, Runner>();
  /** Kinematic bodies for the course's moving parts. */
  private movers: { m: Mover; body: RAPIER_NS.RigidBody }[] = [];
  private zMid = 0;
  /** Track span across the lanes, for drawing. */
  zMin = 0;
  zMax = 0;
  finishedCount = 0;

  constructor(private R: R, shapes: CountryShape[], opts: Partial<RaceOptions> = {}, startAngles?: number[], gridOrder?: number[]) {
    this.opts = { ...DEFAULTS, ...opts };
    const o = this.opts;
    const th = (o.slopeDeg * Math.PI) / 180;
    this.gravity = { x: G * Math.sin(th), y: -G * Math.cos(th) };
    this.world = new R.World({ x: this.gravity.x, y: this.gravity.y, z: 0 });
    this.world.timestep = o.dt;
    this.world.numSolverIterations = 8;

    const scales = o.realSize ? realScales(shapes) : shapes.map(() => 1);
    // Lanes: spaced by size. Shared: everyone at z = 0, single file down the hill.
    const zs: number[] = [];
    const xs: number[] = shapes.map(() => 0);
    if (o.arena === 'shared') {
      shapes.forEach(() => zs.push(0));
      const order = gridOrder ?? shapes.map((_, i) => i);
      let x = 0, prevR = 0;
      order.forEach((i, k) => {
        const r = hullRadius(shapes[i]) * scales[i];
        if (k > 0) x -= prevR + r + 0.08;
        xs[i] = x;
        prevR = r;
      });
    } else {
      let z = 0;
      shapes.forEach((_, i) => {
        if (i > 0) z += o.laneSpacing * Math.max(1, (scales[i - 1] + scales[i]) / 2);
        zs.push(z);
      });
    }
    const zPad = o.laneSpacing / 2 * Math.max(1, ...scales);
    this.zMin = Math.min(0, ...zs) - zPad;
    this.zMax = Math.max(0, ...zs) + zPad;
    const width = this.zMax - this.zMin + 4;
    const zMid = (this.zMin + this.zMax) / 2;

    this.course = buildCourse(o.course, o.length, o.courseSeed, o.customSpec);
    this.zMid = zMid;
    this.floor = Infinity;
    for (const p of this.course.pieces) {
      let desc: RAPIER_NS.ColliderDesc;
      if (p.kind === 'slab') {
        this.floor = Math.min(this.floor, p.top);
        desc = R.ColliderDesc.cuboid((p.x1 - p.x0) / 2, 1, width / 2).setTranslation((p.x0 + p.x1) / 2, p.top - 1, zMid);
      } else {
        const pts = new Float32Array(p.pts.length * 6);
        let j = 0;
        for (const [x, y] of p.pts) { pts[j++] = x; pts[j++] = y; pts[j++] = zMid - width / 2; pts[j++] = x; pts[j++] = y; pts[j++] = zMid + width / 2; }
        desc = R.ColliderDesc.convexHull(pts)!;
      }
      this.world.createCollider(desc.setFriction(o.friction).setRestitution(o.restitution).setCollisionGroups(GROUND_GROUPS));
    }

    for (const m of this.course.movers) this.addMover(m, width);

    shapes.forEach((shape, lane) => this.addRunner(shape, lane, startAngles?.[lane] ?? 0, scales[lane], xs[lane], zs[lane]));
  }

  /** A wheel or a wall, moved by the clock: it pushes countries, nothing pushes it. */
  private addMover(m: Mover, width: number) {
    const { R } = this;
    const o = this.opts;
    const p = moverPose(m, 0);
    const body = this.world.createRigidBody(
      R.RigidBodyDesc.kinematicPositionBased().setTranslation(p.x, p.y, this.zMid).setRotation({ x: 0, y: 0, z: Math.sin(p.a / 2), w: Math.cos(p.a / 2) }),
    );
    const mk = (d: RAPIER_NS.ColliderDesc) =>
      this.world.createCollider(d.setFriction(o.friction).setRestitution(m.kind === 'wheel' ? 0.25 : o.restitution).setCollisionGroups(GROUND_GROUPS), body);
    if (m.kind === 'wheel') {
      // Hub along z, and paddles out to the rim.
      const s45 = Math.SQRT1_2;
      mk(R.ColliderDesc.cylinder(width / 2, 0.22).setRotation({ x: s45, y: 0, z: 0, w: s45 }));
      for (let i = 0; i < m.blades; i++) {
        const a = (i / m.blades) * Math.PI * 2;
        mk(R.ColliderDesc.cuboid(m.r / 2, 0.06, width / 2)
          .setTranslation(Math.cos(a) * m.r / 2, Math.sin(a) * m.r / 2, 0)
          .setRotation({ x: 0, y: 0, z: Math.sin(a / 2), w: Math.cos(a / 2) }));
      }
    } else {
      mk(R.ColliderDesc.cuboid(0.15, m.h / 2, width / 2));
    }
    this.movers.push({ m, body });
  }

  private addRunner(shape: CountryShape, lane: number, angle: number, k: number, x0: number, z0: number) {
    const { R } = this;
    const o = this.opts;
    const c = Math.cos(angle), s = Math.sin(angle);
    const hull = shape.hull;
    const thick = o.thickness * k;
    // Rest the lowest hull point 1 mm above the ground at x0 (the COM sits at x0).
    let minY = Infinity;
    for (let i = 0; i < hull.length; i += 2) minY = Math.min(minY, (hull[i] * s + hull[i + 1] * c) * k);
    const y0 = this.course.groundAt(x0) - minY + 0.001;

    const desc = R.RigidBodyDesc.dynamic()
      .setTranslation(x0, y0, z0)
      .setRotation({ x: 0, y: 0, z: Math.sin(angle / 2), w: Math.cos(angle / 2) })
      .setCanSleep(false)
      .setCcdEnabled(true);
    // Upright: only spin about z. (Rapier 0.21 also freezes z spin if you lock
    // z translation as well, so we don't; nothing pushes sideways anyway.)
    if (o.mode === 'upright') desc.enabledRotations(false, false, true);
    if (o.push > 0) {
      // Rolling, not skidding: spin so the contact point is at rest, ω = v / height of COM.
      desc.setLinvel(o.push, 0, 0).setAngvel({ x: 0, y: 0, z: -o.push / Math.max(0.1, y0 - this.course.groundAt(x0)) });
    }
    const body = this.world.createRigidBody(desc);

    const pts = new Float32Array((hull.length / 2) * 6);
    for (let i = 0, j = 0; i < hull.length; i += 2) {
      pts[j++] = hull[i] * k; pts[j++] = hull[i + 1] * k; pts[j++] = -thick / 2;
      pts[j++] = hull[i] * k; pts[j++] = hull[i + 1] * k; pts[j++] = thick / 2;
    }
    // Only the convex hull can touch a flat slope, so a hull collider is exact
    // for contact. Mass, centre of mass and inertia come from the real outline
    // (concave bays, lakes and all), set analytically. Scaling every length by k
    // scales mass by k³ and inertia by k⁵.
    const inertia = slabInertia({ A: 1, cx: 0, cy: 0, ...shape.moments }, o.thickness, DENSITY);
    const fa = inertia.frameAngle / 2;
    const k3 = k * k * k, k5 = k3 * k * k;
    const col = R.ColliderDesc.convexHull(pts)!
      .setFriction(o.friction)
      .setRestitution(o.restitution)
      .setCollisionGroups(o.arena === 'shared' ? RUNNER_GROUPS_SHARED : RUNNER_GROUPS)
      .setMassProperties(
        inertia.mass * k3,
        { x: 0, y: 0, z: 0 },
        { x: inertia.principal[0] * k5, y: inertia.principal[1] * k5, z: inertia.principal[2] * k5 },
        { x: 0, y: 0, z: Math.sin(fa), w: Math.cos(fa) },
      );
    const collider = this.world.createCollider(col, body);

    const startX = o.arena === 'shared' ? 0 : x0;
    const runner: Runner = {
      shape, lane, body, startX, startAngle: angle, status: 'rolling',
      distance: x0 - startX, best: x0 - startX, finishTime: null, stopTime: null, speed: 0, still: 0,
      mark: x0 - startX, markTime: 0, scale: k, z: z0, radius: hullRadius(shape) * k,
      prevVel: { x: 0, y: 0, z: 0 }, lastFor: 0,
    };
    this.byCollider.set(collider.handle, runner);
    this.runners.push(runner);
  }

  /** Is the race still worth watching? (Everyone done, or out of time.) */
  get done(): boolean {
    return this.time >= this.opts.maxTime || this.runners.every(r => r.status !== 'rolling');
  }

  step() {
    const o = this.opts;
    for (const { m, body } of this.movers) {
      const p = moverPose(m, this.time + o.dt);
      body.setNextKinematicTranslation({ x: p.x, y: p.y, z: this.zMid });
      body.setNextKinematicRotation({ x: 0, y: 0, z: Math.sin(p.a / 2), w: Math.cos(p.a / 2) });
    }
    this.world.step();
    this.time += o.dt;
    const shared = o.arena === 'shared';
    for (const r of this.runners) {
      if (r.status !== 'rolling') continue;
      const p = r.body.translation();
      const v = r.body.linvel();
      const w = r.body.angvel();
      // A sudden change of velocity beyond what gravity gives = something hit something.
      const dvx = v.x - r.prevVel.x - this.gravity.x * o.dt;
      const dvy = v.y - r.prevVel.y - this.gravity.y * o.dt;
      const dvz = v.z - r.prevVel.z;
      const jolt = Math.hypot(dvx, dvy, dvz);
      r.prevVel = { x: v.x, y: v.y, z: v.z };
      if (jolt > 0.25 && this.time > 0.05 && this.events.length < 4000) this.events.push({ kind: 'hit', runner: r, strength: jolt, other: shared ? this.touching(r) : null });

      r.distance = p.x - r.startX;
      r.best = Math.max(r.best, r.distance);
      r.speed = Math.hypot(v.x, v.y, v.z);
      if (p.y < this.floor - 1.2) {
        r.status = 'fell';
        r.stopTime = this.time;
        r.body.setEnabled(false);
        this.events.push({ kind: 'fall', runner: r });
        continue;
      }
      if (r.distance >= o.length) {
        r.status = 'finished';
        r.finishTime = this.time;
        r.distance = o.length;
        this.finishedCount++;
        this.events.push({ kind: 'finish', runner: r, place: this.finishedCount });
        if (o.freezeFinished) r.body.setEnabled(false);
        continue;
      }
      const spin = Math.hypot(w.x, w.y, w.z);
      r.still = r.speed < STILL_SPEED && spin < STILL_SPIN ? r.still + o.dt : 0;
      if (r.best > r.mark + PROGRESS_STEP) { r.mark = r.best; r.markTime = this.time; }
      // Queued up behind someone who is still in the race isn't stuck: it's waiting.
      if (shared && (r.still > 0 || this.time - r.markTime > PROGRESS_WINDOW / 2)) {
        const t = this.touching(r, true);
        if (t && t.status === 'rolling') { r.still = 0; r.markTime = Math.max(r.markTime, this.time - PROGRESS_WINDOW / 2); }
      }
      // Waiting at a wall for it to drop isn't stuck: give moving courses longer.
      if (r.still >= (this.movers.length ? 3.5 : STILL_TIME) || this.time - r.markTime > PROGRESS_WINDOW) {
        r.status = this.isLyingFlat(r) ? 'toppled' : 'stopped';
        r.stopTime = this.time;
        r.body.setLinvel({ x: 0, y: 0, z: 0 }, false);
        r.body.setAngvel({ x: 0, y: 0, z: 0 }, false);
        r.body.sleep();
        // In the shared lane a stuck country would block everyone behind it, so
        // the marshals drag it off the track (it no longer collides).
        if (shared) r.body.setEnabled(false);
        this.events.push({ kind: r.status === 'toppled' ? 'topple' : 'stop', runner: r });
      }
    }
  }

  /** In the shared lane: which other runner is this one touching, if any? */
  private touching(r: Runner, aheadOnly = false): Runner | null {
    let hit: Runner | null = null;
    const col = r.body.collider(0);
    const x = r.body.translation().x;
    this.world.contactPairsWith(col, other => {
      const o = this.byCollider.get(other.handle);
      if (o && o !== r && (!aheadOnly || o.body.translation().x > x)) hit = o;
    });
    return hit;
  }

  /** Take the events since the last call. */
  drain(): RaceEvent[] {
    return this.events.splice(0);
  }

  /** In free mode: is the slab lying on its face rather than standing on its edge? */
  isLyingFlat(r: Runner): boolean {
    const q = r.body.rotation();
    // y component of the body's local z axis in world space.
    const zy = 2 * (q.y * q.z + q.w * q.x);
    return Math.abs(zy) > 0.7;
  }

  /** Finishers by time, then the rest by distance. */
  standings(): Runner[] {
    return [...this.runners].sort((a, b) => {
      if (a.finishTime !== null && b.finishTime !== null) return a.finishTime - b.finishTime;
      if (a.finishTime !== null) return -1;
      if (b.finishTime !== null) return 1;
      return b.distance - a.distance;
    });
  }

  free() {
    this.world.free();
  }
}
