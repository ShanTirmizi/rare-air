// Checks the simulation against results we can work out by hand.
// Run: npm run validate
import RAPIER from '@dimforge/rapier3d-compat';
import { Race } from '../src/physics/race.ts';
import { type Pt, polygonMoments, convexHull, mustRollAngle, slabInertia } from '../src/physics/geometry.ts';
import type { CountryShape } from '../src/physics/types.ts';

await RAPIER.init();

let failures = 0;
function check(label: string, got: number, want: number, tolPct: number, unit = '') {
  const err = Math.abs(got - want) / Math.max(1e-9, Math.abs(want)) * 100;
  const ok = err <= tolPct;
  if (!ok) failures++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}: got ${got.toFixed(4)}${unit}, expected ${want.toFixed(4)}${unit} (${err.toFixed(2)}% off, allowed ${tolPct}%)`);
}
function checkTrue(label: string, ok: boolean, detail: string) {
  if (!ok) failures++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}: ${detail}`);
}

/** Make a shape record from any polygon, normalised to area 1 like the real countries. */
function shapeFrom(name: string, ring: Pt[]): CountryShape {
  const m0 = polygonMoments([ring]);
  const k = 1 / Math.sqrt(Math.abs(m0.A));
  const norm = ring.map(([x, y]) => [(x - m0.cx) * k, (y - m0.cy) * k] as Pt);
  const m = polygonMoments([norm]);
  const hull = convexHull(norm);
  return {
    id: name, name, areaKm2: 0, mainShare: 1, hull: hull.flat(), rings: [norm.flat()],
    moments: { Sxx: m.Sxx, Syy: m.Syy, Sxy: m.Sxy }, mustRollDeg: mustRollAngle(hull),
    roundness: 1, comOffset: 0, sourcePoints: ring.length,
  };
}
const regular = (n: number, phase = 0): Pt[] =>
  Array.from({ length: n }, (_, i) => {
    const a = phase + (2 * Math.PI * i) / n;
    return [Math.cos(a), Math.sin(a)] as Pt;
  });

console.log('\n1. Mass properties');
{
  // An L shape: compare the formula against brute-force integration on a fine grid.
  const L: Pt[] = [[0, 0], [3, 0], [3, 1], [1, 1], [1, 2.5], [0, 2.5]];
  const m = polygonMoments([L]);
  let A = 0, Sx = 0, Sy = 0, Sxx = 0, Syy = 0, Sxy = 0;
  const h = 0.002;
  for (let x = h / 2; x < 3; x += h) for (let y = h / 2; y < 2.5; y += h) {
    if (x <= 1 || y <= 1) { A += h * h; Sx += x * h * h; Sy += y * h * h; }
  }
  const cx = Sx / A, cy = Sy / A;
  for (let x = h / 2; x < 3; x += h) for (let y = h / 2; y < 2.5; y += h) {
    if (x <= 1 || y <= 1) { Sxx += (y - cy) ** 2 * h * h; Syy += (x - cx) ** 2 * h * h; Sxy += (x - cx) * (y - cy) * h * h; }
  }
  check('L-shape area', m.A, A, 0.1);
  check('L-shape ∫(y-cy)²', m.Sxx, Sxx, 0.2);
  check('L-shape ∫(x-cx)²', m.Syy, Syy, 0.2);
  check('L-shape ∫(x-cx)(y-cy)', m.Sxy, Sxy, 0.5);

  // Principal axes: rotating the tensor by the reported angle must make it diagonal.
  const t = 0.12, rho = 600;
  const I = slabInertia(m, t, rho);
  const Ixx = rho * t * m.Sxx + I.mass * t * t / 12, Iyy = rho * t * m.Syy + I.mass * t * t / 12, Ixy = -rho * t * m.Sxy;
  const c = Math.cos(I.frameAngle), s = Math.sin(I.frameAngle);
  const i1 = c * c * Ixx + 2 * c * s * Ixy + s * s * Iyy;
  const off = (Iyy - Ixx) * c * s + Ixy * (c * c - s * s);
  check('principal I1 matches rotated tensor', I.principal[0], i1, 0.01);
  checkTrue('off-diagonal vanishes in principal frame', Math.abs(off) < 1e-9 * Math.abs(i1), `|Ixy'| = ${Math.abs(off).toExponential(2)}`);

  // Rapier sees what we set.
  const shape = shapeFrom('L', L);
  const race = new Race(RAPIER, [shape], { mode: 'free' });
  const b = race.runners[0].body;
  const I2 = slabInertia({ A: 1, cx: 0, cy: 0, ...shape.moments }, 0.12, 600);
  check('Rapier body mass', b.mass(), I2.mass, 0.01, ' kg');
  const pi = b.principalInertia();
  check('Rapier principal Izz', pi.z, I2.principal[2], 0.1, ' kg·m²');
  race.free();
}

console.log('\n2. A disc accelerates at g·sinθ / (1 + k²/R²) ≈ (2/3)·g·sinθ and rolls without slipping');
for (const slope of [6, 18, 30]) {
  const disc = shapeFrom('disc', regular(256));
  const race = new Race(RAPIER, [disc], { slopeDeg: slope, length: 500, friction: 1.0 });
  const r = race.runners[0];
  const k2 = disc.moments.Sxx + disc.moments.Syy; // I/m about the COM (area 1)
  const R = Math.hypot(disc.hull[0], disc.hull[1]);
  const want = (9.81 * Math.sin((slope * Math.PI) / 180)) / (1 + k2 / (R * R));
  // Least-squares slope of v(t) from 0.5 s to 2.5 s: after it has settled off
  // its starting corner, and smoothing the tiny ripple of its 256 corners.
  let n = 0, st = 0, sv = 0, stt = 0, stv = 0, slipSum = 0, slipN = 0;
  while (race.time < 2.5 - 1e-9) {
    race.step();
    if (race.time < 0.5) continue;
    const t = race.time, v = r.body.linvel().x;
    n++; st += t; sv += v; stt += t * t; stv += t * v;
    slipSum += Math.abs(v + r.body.angvel().z * R); slipN++;
  }
  check(`disc acceleration on ${slope}°`, (n * stv - st * sv) / (n * stt - st * st), want, 2.5, ' m/s²');
  const slip = slipSum / slipN;
  checkTrue(`disc on ${slope}° rolls, doesn't skid`, slip < 0.02 * r.body.linvel().x, `mean |v − ωR| = ${slip.toFixed(4)} m/s at v = ${r.body.linvel().x.toFixed(2)} m/s`);
  race.free();
}

console.log('\n3. Tipping point: a resting shape starts rolling exactly at the predicted slope');
for (const n of [6, 5, 4]) {
  // Start each n-gon on a flat edge (first edge horizontal at the bottom).
  const ring = regular(n, -Math.PI / 2 - Math.PI / n);
  const shape = shapeFrom(`${n}-gon`, ring);
  const crit = mustRollAngle(convexHull(ring.map(([x, y]) => [x, y] as Pt)));
  const want = 180 / n;
  check(`${n}-gon tipping angle from geometry`, shape.mustRollDeg, want, 0.01, '°');
  for (const delta of [-1.5, +1.5]) {
    const slope = crit + delta;
    const race = new Race(RAPIER, [shape], { slopeDeg: slope, friction: 1.5, length: 50 });
    while (race.time < 4) race.step();
    const moved = race.runners[0].best;
    const expectRoll = delta > 0;
    checkTrue(`${n}-gon at ${slope.toFixed(1)}°`, (moved > 0.3) === expectRoll,
      `${expectRoll ? 'should roll' : 'should stay'}; moved ${moved.toFixed(3)} m`);
    race.free();
  }
}

console.log('\n4. Rimless-wheel steady state: a rolling polygon settles at a fixed spin speed');
// Each corner strike is a plastic impact: angular momentum about the new corner
// is conserved, so spin drops by ρ = (k² + r²·cos(2π/n)) / (k² + r²). Each step
// down the slope adds m·g·s·sinθ. They balance when the spin just before a
// strike is ω*² = 2·g·s·sinθ / ((k² + r²)(1 − ρ²))   (McGeer 1990; Coleman et al. 2002)
for (const [n, slope] of [[6, 12], [8, 10], [12, 5]] as const) {
  const shape = shapeFrom(`${n}-gon`, regular(n, -Math.PI / 2 - Math.PI / n));
  const k2 = shape.moments.Sxx + shape.moments.Syy;
  const r2 = shape.hull[0] ** 2 + shape.hull[1] ** 2;
  const s = Math.hypot(shape.hull[2] - shape.hull[0], shape.hull[3] - shape.hull[1]);
  const rho = (k2 + r2 * Math.cos((2 * Math.PI) / n)) / (k2 + r2);
  const wStar = Math.sqrt((2 * 9.81 * s * Math.sin((slope * Math.PI) / 180)) / ((k2 + r2) * (1 - rho * rho)));
  const race = new Race(RAPIER, [shape], {
    slopeDeg: slope, friction: 1.5, restitution: 0, push: wStar * Math.sqrt(r2) * 1.1, length: 1000, maxTime: 12,
  });
  const r = race.runners[0];
  // A strike shows as a sudden drop in spin; the spin just before it is the peak.
  const peaks: number[] = [];
  let prev = 0;
  while (race.time < 12 && r.status === 'rolling') {
    race.step();
    const w = Math.abs(r.body.angvel().z);
    if (race.time > 4 && w < prev * (1 + rho) / 2) peaks.push(prev);
    prev = w;
  }
  peaks.sort((a, b) => a - b);
  const med = peaks[Math.floor(peaks.length / 2)] ?? 0;
  if (r.status !== 'rolling') console.log(`      (${n}-gon ${r.status} at ${r.distance.toFixed(2)} m)`);
  check(`${n}-gon on ${slope}°: spin before each strike (ρ = ${rho.toFixed(3)}, ${peaks.length} strikes)`, med, wStar, 3, ' rad/s');
  race.free();
}

{
  // A square keeps only ρ² = 6% of its energy per strike. On 20° that is too
  // little to lift its centre of mass over the next corner, so no steady roll
  // exists: pushed hard, it must still stop.
  const sq = shapeFrom('square', regular(4, -Math.PI / 4 - Math.PI / 4));
  const race = new Race(RAPIER, [sq], { slopeDeg: 20, friction: 1.5, restitution: 0, push: 2.5, length: 1000, maxTime: 20 });
  while (!race.done) race.step();
  checkTrue('a square pushed at 2.5 m/s down 20° still stops', race.runners[0].status === 'stopped', `${race.runners[0].status} after ${race.runners[0].distance.toFixed(2)} m`);
  race.free();
}

console.log('\n5. Free 3D mode: a rolling coin stays up while fast, falls when slow');
{
  const disc = shapeFrom('disc', regular(128));
  const fast = new Race(RAPIER, [disc], { mode: 'free', slopeDeg: 6, push: 4, length: 200, thickness: 0.08 });
  const r = fast.runners[0];
  r.body.setAngvel({ x: 0.05, y: 0, z: r.body.angvel().z }, true); // tiny wobble
  while (fast.time < 2.5 && r.status === 'rolling') fast.step();
  checkTrue('fast coin (4 m/s) still upright after 2.5 s', !fast.isLyingFlat(r), `distance ${r.distance.toFixed(1)} m`);
  fast.free();
  const slow = new Race(RAPIER, [disc], { mode: 'free', slopeDeg: 0, push: 0.0, length: 200, thickness: 0.08 });
  const s = slow.runners[0];
  // Tip it about its contact edge: spin about x, and move the COM to match.
  s.body.setAngvel({ x: 0.6, y: 0, z: 0 }, true);
  s.body.setLinvel({ x: 0, y: 0, z: 0.6 * s.body.translation().y }, true);
  while (slow.time < 8) slow.step();
  checkTrue('a coin standing still topples from a small nudge', slow.isLyingFlat(s), `lying flat after 8 s: ${slow.isLyingFlat(s)}`);
  slow.free();
}

console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed');
process.exit(failures ? 1 : 0);
