// A race down a hill, in Rapier 3D. Shared by the browser and the Node scripts.
//
// Frame: x runs downhill along the slope, y is the slope's normal, z runs across
// the lanes. Rather than tilting the ground we tilt gravity by the slope angle,
// which is physically identical and gives one long flat collider with no seams.
// The renderer tilts the whole scene back so it looks like a hill.
import type RAPIER_NS from '@dimforge/rapier3d-compat';
import type { CountryShape } from './types.ts';
import { slabInertia } from './geometry.ts';

type R = typeof RAPIER_NS;

export type Mode = 'upright' | 'free';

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
};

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

export type Status = 'rolling' | 'stopped' | 'finished' | 'toppled';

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
}

/** Ground collider group 0, runners group 1: runners touch the ground, never each other. */
const GROUND_GROUPS = (0x0001 << 16) | 0x0002;
const RUNNER_GROUPS = (0x0002 << 16) | 0x0001;

export class Race {
  readonly world: RAPIER_NS.World;
  readonly runners: Runner[] = [];
  readonly opts: RaceOptions;
  time = 0;

  constructor(private R: R, shapes: CountryShape[], opts: Partial<RaceOptions> = {}, startAngles?: number[]) {
    this.opts = { ...DEFAULTS, ...opts };
    const o = this.opts;
    const th = (o.slopeDeg * Math.PI) / 180;
    this.world = new R.World({ x: G * Math.sin(th), y: -G * Math.cos(th), z: 0 });
    this.world.timestep = o.dt;
    this.world.numSolverIterations = 8;

    const width = Math.max(1, shapes.length) * o.laneSpacing + 4;
    const halfLen = (o.length + 60) / 2;
    this.world.createCollider(
      R.ColliderDesc.cuboid(halfLen, 1, width / 2)
        .setTranslation(halfLen - 10, -1, ((shapes.length - 1) * o.laneSpacing) / 2)
        .setFriction(o.friction)
        .setRestitution(o.restitution)
        .setCollisionGroups(GROUND_GROUPS),
    );

    shapes.forEach((shape, lane) => this.addRunner(shape, lane, startAngles?.[lane] ?? 0));
  }

  private addRunner(shape: CountryShape, lane: number, angle: number) {
    const { R } = this;
    const o = this.opts;
    const c = Math.cos(angle), s = Math.sin(angle);
    const hull = shape.hull;
    // Rest the lowest hull point 1 mm above the ground at x = 0 (the COM sits at x = 0).
    let minY = Infinity;
    for (let i = 0; i < hull.length; i += 2) minY = Math.min(minY, hull[i] * s + hull[i + 1] * c);
    const y0 = -minY + 0.001;
    const z0 = lane * o.laneSpacing;

    const desc = R.RigidBodyDesc.dynamic()
      .setTranslation(0, y0, z0)
      .setRotation({ x: 0, y: 0, z: Math.sin(angle / 2), w: Math.cos(angle / 2) })
      .setCanSleep(false)
      .setCcdEnabled(true);
    // Upright: only spin about z. (Rapier 0.21 also freezes z spin if you lock
    // z translation as well, so we don't; nothing pushes sideways anyway.)
    if (o.mode === 'upright') desc.enabledRotations(false, false, true);
    if (o.push > 0) {
      // Rolling, not skidding: spin so the contact point is at rest, ω = v / height of COM.
      desc.setLinvel(o.push, 0, 0).setAngvel({ x: 0, y: 0, z: -o.push / Math.max(0.1, y0) });
    }
    const body = this.world.createRigidBody(desc);

    const pts = new Float32Array((hull.length / 2) * 6);
    for (let i = 0, j = 0; i < hull.length; i += 2) {
      pts[j++] = hull[i]; pts[j++] = hull[i + 1]; pts[j++] = -o.thickness / 2;
      pts[j++] = hull[i]; pts[j++] = hull[i + 1]; pts[j++] = o.thickness / 2;
    }
    // Only the convex hull can touch a flat slope, so a hull collider is exact
    // for contact. Mass, centre of mass and inertia come from the real outline
    // (concave bays, lakes and all), set analytically.
    const inertia = slabInertia({ A: 1, cx: 0, cy: 0, ...shape.moments }, o.thickness, DENSITY);
    const fa = inertia.frameAngle / 2;
    const col = R.ColliderDesc.convexHull(pts)!
      .setFriction(o.friction)
      .setRestitution(o.restitution)
      .setCollisionGroups(RUNNER_GROUPS)
      .setMassProperties(
        inertia.mass,
        { x: 0, y: 0, z: 0 },
        { x: inertia.principal[0], y: inertia.principal[1], z: inertia.principal[2] },
        { x: 0, y: 0, z: Math.sin(fa), w: Math.cos(fa) },
      );
    this.world.createCollider(col, body);

    this.runners.push({
      shape, lane, body, startX: 0, startAngle: angle, status: 'rolling',
      distance: 0, best: 0, finishTime: null, stopTime: null, speed: 0, still: 0, mark: 0, markTime: 0,
    });
  }

  get done(): boolean {
    return this.time >= this.opts.maxTime || this.runners.every(r => r.status !== 'rolling');
  }

  step() {
    const o = this.opts;
    this.world.step();
    this.time += o.dt;
    for (const r of this.runners) {
      if (r.status !== 'rolling') continue;
      const p = r.body.translation();
      const v = r.body.linvel();
      const w = r.body.angvel();
      r.distance = p.x - r.startX;
      r.best = Math.max(r.best, r.distance);
      r.speed = Math.hypot(v.x, v.y, v.z);
      if (r.distance >= o.length) {
        r.status = 'finished';
        r.finishTime = this.time;
        r.distance = o.length;
        if (o.freezeFinished) r.body.setEnabled(false);
        continue;
      }
      const spin = Math.hypot(w.x, w.y, w.z);
      r.still = r.speed < STILL_SPEED && spin < STILL_SPIN ? r.still + o.dt : 0;
      if (r.best > r.mark + PROGRESS_STEP) { r.mark = r.best; r.markTime = this.time; }
      if (r.still >= STILL_TIME || this.time - r.markTime > PROGRESS_WINDOW) {
        r.status = this.isLyingFlat(r) ? 'toppled' : 'stopped';
        r.stopTime = this.time;
        r.body.setLinvel({ x: 0, y: 0, z: 0 }, false);
        r.body.setAngvel({ x: 0, y: 0, z: 0 }, false);
        r.body.sleep();
      }
    }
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
