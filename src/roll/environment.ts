// Everything around the track that makes it look like a broadcast: sky,
// hillsides, trees, crowds in the stands, ad boards, the finish gantry,
// floodlights, weather, and dust and sparks when things hit the hill.
//
// The hillside and its furniture live in the hill's frame (x downhill, y the
// slope's normal, z across), so they tilt with the slope. The sky and the
// falling rain or snow live in the world frame, around the camera.
import * as THREE from 'three';
import { disposeTree, shared } from './dispose.ts';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createNoise2D } from 'simplex-noise';
import type { Race } from '../physics/race.ts';
import { flagTexture } from './flags.ts';

export type Weather = 'sun' | 'sunset' | 'night' | 'rain' | 'snow';

/** Weather is looks in the Daily and the cups; in free roll it also changes the grip. */
export const WEATHERS: { id: Weather; name: string; grip: number; blurb: string }[] = [
  { id: 'sun', name: 'Sunny', grip: 1, blurb: 'A perfect day for it.' },
  { id: 'sunset', name: 'Sunset', grip: 1, blurb: 'Golden hour. Same hill, better light.' },
  { id: 'night', name: 'Night', grip: 1, blurb: 'Under the floodlights.' },
  { id: 'rain', name: 'Rain', grip: 0.75, blurb: 'Wet hill: a quarter less grip. Skids, not rolls.' },
  { id: 'snow', name: 'Snow', grip: 0.55, blurb: 'Packed snow: about half the grip. Sliding is allowed.' },
];

interface Theme {
  top: number; horizon: number; below: number;
  sun: number; sunI: number; sunDir: [number, number, number];
  hemiSky: number; hemiGround: number; hemiI: number;
  grass: [number, number]; dirt: number;
  track: number; trackRough: number; cliff: number;
  exposure: number; bloom: number; stars: number; lamps: boolean;
  fogNear: number; fogFar: number;
}

const THEMES: Record<Weather, Theme> = {
  sun: {
    top: 0x3f7fd6, horizon: 0xcfe3f5, below: 0x6f8f5a, sun: 0xfff3dc, sunI: 2.6, sunDir: [-0.35, 0.8, 0.45],
    hemiSky: 0xd6e7ff, hemiGround: 0x4f6b3a, hemiI: 1.05, grass: [0x5f9a3c, 0x7fb24a], dirt: 0x8a7350,
    track: 0x4a4f57, trackRough: 0.92, cliff: 0x6b5a45, exposure: 1.0, bloom: 0.22, stars: 0, lamps: false, fogNear: 60, fogFar: 260,
  },
  sunset: {
    top: 0x2c3e78, horizon: 0xf2a66a, below: 0x4a4a3a, sun: 0xffb36b, sunI: 2.4, sunDir: [-0.8, 0.22, 0.35],
    hemiSky: 0xffc8a0, hemiGround: 0x3a3a30, hemiI: 0.8, grass: [0x587a34, 0x7a8a3c], dirt: 0x7a5a40,
    track: 0x45444a, trackRough: 0.9, cliff: 0x5a4636, exposure: 1.0, bloom: 0.45, stars: 0.15, lamps: false, fogNear: 50, fogFar: 220,
  },
  night: {
    top: 0x03060f, horizon: 0x18233d, below: 0x0a0d12, sun: 0xfff0d6, sunI: 2.3, sunDir: [-0.15, 0.95, 0.2],
    hemiSky: 0x3a4a78, hemiGround: 0x101418, hemiI: 0.45, grass: [0x2f5a2a, 0x3d6a30], dirt: 0x4a3c2c,
    track: 0x3a3e46, trackRough: 0.85, cliff: 0x3a3028, exposure: 1.05, bloom: 0.9, stars: 1, lamps: true, fogNear: 50, fogFar: 200,
  },
  rain: {
    top: 0x4c5562, horizon: 0x8e98a4, below: 0x4a5048, sun: 0xdfe6f0, sunI: 1.1, sunDir: [-0.3, 0.85, 0.4],
    hemiSky: 0xb8c4d2, hemiGround: 0x3a4436, hemiI: 1.2, grass: [0x4a7034, 0x587c3a], dirt: 0x5c4c38,
    track: 0x2e3238, trackRough: 0.32, cliff: 0x4a4036, exposure: 1.0, bloom: 0.25, stars: 0, lamps: true, fogNear: 30, fogFar: 140,
  },
  snow: {
    top: 0x8fa9c8, horizon: 0xe4ebf2, below: 0xdfe6ee, sun: 0xffffff, sunI: 1.8, sunDir: [-0.3, 0.75, 0.5],
    hemiSky: 0xe8f0ff, hemiGround: 0xb8c4d0, hemiI: 1.1, grass: [0xeef2f6, 0xdfe7ef], dirt: 0xc8d0d8,
    track: 0xdde4ec, trackRough: 0.6, cliff: 0x9aa4ae, exposure: 0.95, bloom: 0.2, stars: 0, lamps: false, fogNear: 35, fogFar: 170,
  },
};

/** One clock for everything the wind moves (trees, grass, clouds). */
const WIND = { value: 0 };

/** Bend a material's vertices in the wind: more at the top, a gust that rolls across the valley. */
function sway(mat: THREE.Material, amount: number, from: number) {
  mat.onBeforeCompile = sh => {
    sh.uniforms.uWind = WIND;
    sh.vertexShader = 'uniform float uWind;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      {
        vec4 wp = instanceMatrix[3];
        float hgt = max(0.0, position.y - ${from.toFixed(2)});
        float gust = 0.6 + 0.4 * sin(uWind * 0.7 + wp.x * 0.05);
        float bend = hgt * hgt * ${amount.toFixed(3)} * gust;
        transformed.x += sin(uWind * 1.9 + wp.x * 0.37 + wp.z * 0.23) * bend;
        transformed.z += cos(uWind * 1.5 + wp.x * 0.19) * bend * 0.6;
      }`);
  };
}

function mulberry32(a: number) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------- sky
const SKY_VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww; // always on the far plane
}`;
const SKY_FRAG = /* glsl */ `
uniform vec3 top; uniform vec3 horizon; uniform vec3 below;
uniform vec3 sunDir; uniform vec3 sunColor; uniform float stars;
uniform float time; uniform float cloudAmt; uniform vec3 cloudLit; uniform vec3 cloudShade;
varying vec3 vDir;
float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(h2(i), h2(i + vec2(1, 0)), u.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) { v += a * vnoise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; }
  return v;
}
void main() {
  vec3 d = normalize(vDir);
  float h = d.y;
  vec3 col = h > 0.0 ? mix(horizon, top, pow(clamp(h, 0.0, 1.0), 0.55)) : mix(horizon, below, pow(clamp(-h * 3.0, 0.0, 1.0), 0.6));
  float s = max(dot(d, normalize(sunDir)), 0.0);
  col += sunColor * (pow(s, 900.0) * 14.0 + pow(s, 40.0) * 0.35 + pow(s, 6.0) * 0.12);
  if (stars > 0.0) {
    vec3 q = floor(d * 420.0);
    float st = step(0.9975, hash(q)) * (0.5 + 0.5 * hash(q + 3.1));
    col += vec3(st * stars * 2.2) * smoothstep(0.02, 0.25, h);
  }
  if (cloudAmt > 0.0 && h > 0.0) {
    // A layer of cumulus: project onto a flat sky, drift with the wind, light from the sun side.
    vec2 uv = d.xz / (h + 0.18) * 1.6 + vec2(time * 0.012, time * 0.004);
    float n = fbm(uv);
    float c = smoothstep(0.62 - cloudAmt * 0.32, 0.92, n) * smoothstep(0.0, 0.18, h);
    float lit = clamp(fbm(uv + normalize(sunDir.xz + 1e-4) * 0.08) - n + 0.55, 0.0, 1.0);
    vec3 cc = mix(cloudShade, cloudLit, lit) + sunColor * pow(s, 8.0) * 0.5;
    col = mix(col, cc, c * 0.92);
  }
  gl_FragColor = vec4(col, 1.0);
}`;

// ---------------------------------------------------------------- particles
const PART_VERT = /* glsl */ `
attribute float size; attribute float alpha; attribute vec3 tint;
varying float vAlpha; varying vec3 vTint;
uniform float scale;
void main() {
  vAlpha = alpha; vTint = tint;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = size * scale / -mv.z;
  gl_Position = projectionMatrix * mv;
}`;
const PART_FRAG = /* glsl */ `
varying float vAlpha; varying vec3 vTint;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float r = dot(c, c);
  if (r > 0.25) discard;
  gl_FragColor = vec4(vTint, vAlpha * (1.0 - r * 4.0));
}`;

/** A pool of puffs and sparks in the hill frame. */
class Particles {
  readonly points: THREE.Points;
  private n: number;
  private pos: Float32Array; private vel: Float32Array; private life: Float32Array; private max: Float32Array;
  private size: Float32Array; private alpha: Float32Array; private tint: Float32Array; private grow: Float32Array;
  private drag: Float32Array;
  private next = 0;
  private geo = new THREE.BufferGeometry();
  readonly mat: THREE.ShaderMaterial;
  /** Gravity in the hill frame (it's tilted). */
  g = new THREE.Vector3(0, -9.8, 0);

  constructor(n = 900) {
    this.n = n;
    this.pos = new Float32Array(n * 3); this.vel = new Float32Array(n * 3);
    this.life = new Float32Array(n); this.max = new Float32Array(n).fill(1);
    this.size = new Float32Array(n); this.alpha = new Float32Array(n); this.tint = new Float32Array(n * 3);
    this.grow = new Float32Array(n); this.drag = new Float32Array(n);
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('size', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('alpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('tint', new THREE.BufferAttribute(this.tint, 3).setUsage(THREE.DynamicDrawUsage));
    this.mat = new THREE.ShaderMaterial({
      vertexShader: PART_VERT, fragmentShader: PART_FRAG, transparent: true, depthWrite: false,
      uniforms: { scale: { value: 600 } },
    });
    this.points = new THREE.Points(this.geo, this.mat);
    this.points.frustumCulled = false;
  }

  emit(x: number, y: number, z: number, o: { n: number; speed: number; up: number; size: number; life: number; color: THREE.Color; grow?: number; drag?: number; spread?: number; vx?: number }) {
    for (let k = 0; k < o.n; k++) {
      const i = this.next;
      this.next = (this.next + 1) % this.n;
      const a = Math.random() * Math.PI * 2, s = o.speed * (0.3 + Math.random() * 0.7), sp = o.spread ?? 1;
      this.pos.set([x + (Math.random() - 0.5) * 0.2, y, z + (Math.random() - 0.5) * 0.3], i * 3);
      this.vel.set([(o.vx ?? 0) + Math.cos(a) * s * sp, o.up * (0.4 + Math.random() * 0.8), Math.sin(a) * s * sp], i * 3);
      this.life[i] = this.max[i] = o.life * (0.6 + Math.random() * 0.6);
      this.size[i] = o.size * (0.6 + Math.random() * 0.8);
      this.grow[i] = o.grow ?? 1.2;
      this.drag[i] = o.drag ?? 2.5;
      const c = o.color, j = 0.9 + Math.random() * 0.2;
      this.tint.set([c.r * j, c.g * j, c.b * j], i * 3);
    }
  }

  update(dt: number) {
    for (let i = 0; i < this.n; i++) {
      if (this.life[i] <= 0) { this.alpha[i] = 0; continue; }
      this.life[i] -= dt;
      const k = Math.max(0, this.life[i] / this.max[i]);
      const d = Math.exp(-this.drag[i] * dt);
      for (let a = 0; a < 3; a++) {
        this.vel[i * 3 + a] = this.vel[i * 3 + a] * d + this.g.getComponent(a) * dt * 0.25;
        this.pos[i * 3 + a] += this.vel[i * 3 + a] * dt;
      }
      this.size[i] *= 1 + this.grow[i] * dt;
      this.alpha[i] = Math.min(1, k * 1.6) * 0.75;
    }
    for (const n of ['position', 'size', 'alpha', 'tint']) (this.geo.getAttribute(n) as THREE.BufferAttribute).needsUpdate = true;
  }

  clear() { this.life.fill(0); this.alpha.fill(0); }
}

// ---------------------------------------------------------------- canvas textures
function adTexture(): THREE.CanvasTexture {
  const slogans: [string, string, string][] = [
    ['ROLL CALL', '#ffd84a', '#1b1f27'],
    ['GRAVITY · SINCE FOREVER', '#ffffff', '#c0392b'],
    ['CONVEX HULL SUPPLY CO.', '#1b1f27', '#7ee2a8'],
    ['ROUND IS GOOD', '#ffffff', '#2d6cdf'],
    ['FLAT EDGES: JUST SAY NO', '#1b1f27', '#ffb347'],
    ['RUBBER BAND™', '#ffffff', '#8e44ad'],
  ];
  const c = document.createElement('canvas');
  c.width = 2048; c.height = 96;
  const ctx = c.getContext('2d')!;
  const w = c.width / slogans.length;
  slogans.forEach(([t, fg, bg], i) => {
    ctx.fillStyle = bg; ctx.fillRect(i * w, 0, w, c.height);
    ctx.fillStyle = fg;
    ctx.font = '900 46px "Inter Tight", system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(t, i * w + w / 2, c.height / 2 + 2, w - 24);
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

function bannerTexture(text: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 128;
  const ctx = c.getContext('2d')!;
  // Chequered ends, text in the middle.
  ctx.fillStyle = '#14171c'; ctx.fillRect(0, 0, c.width, c.height);
  for (const x0 of [0, c.width - 128]) for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    ctx.fillStyle = (i + j) % 2 ? '#111' : '#f5f5f5';
    ctx.fillRect(x0 + i * 32, j * 32, 32, 32);
  }
  ctx.fillStyle = '#ffd84a';
  ctx.font = '900 92px "Inter Tight", system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, c.width / 2, c.height / 2 + 4);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ---------------------------------------------------------------- the environment
export class Environment {
  weather: Weather = 'sun';
  /** Fewer trees and people, no glow: for slow machines and phones. */
  lite = false;
  readonly hemi = new THREE.HemisphereLight(0xdfe8ff, 0x2a2622, 1.1);
  private sky: THREE.Mesh;
  private skyMat: THREE.ShaderMaterial;
  /** Built per race in the hill frame. */
  readonly group = new THREE.Group();
  private particles = new Particles();
  private rain: THREE.LineSegments | null = null;
  private snow: THREE.Points | null = null;
  private precip = new Float32Array(0);
  private crowd: { bodies: THREE.InstancedMesh; heads: THREE.InstancedMesh; base: Float32Array; phase: Float32Array } | null = null;
  private flags: THREE.Mesh[] = [];
  private lamps: THREE.Group | null = null;
  private terrainMat = shared(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  private terrain: THREE.Mesh | null = null;
  private terrainShade: Float32Array | null = null;
  private terrainKind: Uint8Array | null = null;
  private trees: THREE.InstancedMesh[] = [];
  private excite = 0;
  private time = 0;
  private dustColor = new THREE.Color(0x9a8566);
  private sparkColor = new THREE.Color(0xffe2a0);

  constructor(private scene: THREE.Scene, private hill: THREE.Group) {
    this.skyMat = new THREE.ShaderMaterial({
      vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false, depthTest: false,
      uniforms: {
        top: { value: new THREE.Color() }, horizon: { value: new THREE.Color() }, below: { value: new THREE.Color() },
        sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunColor: { value: new THREE.Color() }, stars: { value: 0 },
        time: WIND, cloudAmt: { value: 0.5 }, cloudLit: { value: new THREE.Color() }, cloudShade: { value: new THREE.Color() },
      },
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), this.skyMat);
    this.sky.renderOrder = -10;
    this.sky.frustumCulled = false;
    scene.add(this.sky, this.hemi);
    hill.add(this.group);
    hill.add(this.particles.points);
  }

  get theme(): Theme { return THEMES[this.weather]; }

  /** Apply the weather's sky, light and colours. Call after building the race. */
  applyWeather(sun: THREE.DirectionalLight, renderer: THREE.WebGLRenderer, mats: { ground: THREE.MeshStandardMaterial; cliff: THREE.MeshStandardMaterial }) {
    const t = this.theme;
    const u = this.skyMat.uniforms;
    (u.top.value as THREE.Color).set(t.top);
    (u.horizon.value as THREE.Color).set(t.horizon);
    (u.below.value as THREE.Color).set(t.below);
    (u.sunColor.value as THREE.Color).set(this.weather === 'night' ? 0xc8d4ff : t.sun);
    // At night the "sun" in the sky is the moon, low over the hill; the light is the floodlights.
    (u.sunDir.value as THREE.Vector3).set(...(this.weather === 'night' ? [0.5, 0.35, -0.6] as [number, number, number] : t.sunDir));
    u.stars.value = t.stars;
    const clouds: Record<Weather, [number, number, number]> = {
      sun: [0.45, 0xffffff, 0x9fb2c8], sunset: [0.55, 0xffc69a, 0x6a5a78], night: [0.35, 0x2a3450, 0x0c1220],
      rain: [1.0, 0x9aa4b0, 0x4e5864], snow: [0.8, 0xf4f8ff, 0xaab8c8],
    };
    const [ca, cl, cs] = clouds[this.weather];
    u.cloudAmt.value = ca;
    (u.cloudLit.value as THREE.Color).set(cl);
    (u.cloudShade.value as THREE.Color).set(cs);
    if (this.grass) this.grass.visible = this.weather !== 'snow';
    if (this.grassMat) this.grassMat.color.set(this.weather === 'sunset' ? 0xe8d8b0 : this.weather === 'night' ? 0x9aa8c0 : this.weather === 'rain' ? 0xb8c8b0 : 0xffffff);
    const fog = this.scene.fog as THREE.Fog;
    fog.color.set(t.horizon);
    this.scene.background = new THREE.Color(t.horizon);
    this.hemi.color.set(t.hemiSky);
    this.hemi.groundColor.set(t.hemiGround);
    this.hemi.intensity = t.hemiI;
    sun.color.set(t.sun);
    sun.intensity = t.sunI;
    renderer.toneMappingExposure = t.exposure;
    mats.ground.color.set(t.track);
    mats.ground.roughness = t.trackRough;
    mats.ground.metalness = this.weather === 'rain' ? 0.25 : 0;
    mats.cliff.color.set(t.cliff);
    this.dustColor.set(this.weather === 'snow' ? 0xf4f8ff : this.weather === 'rain' ? 0xbfcad6 : 0x9a8566);
    this.paintTerrain();
    if (this.lamps) this.lamps.visible = t.lamps;
    this.setPrecip();
  }

  /** Direction the light comes from, for placing the sun. */
  sunOffset(): THREE.Vector3 {
    const d = this.theme.sunDir;
    return new THREE.Vector3(d[0], d[1], d[2]).normalize().multiplyScalar(40);
  }

  get bloomStrength() { return this.theme.bloom; }
  get fogRange() { return [this.theme.fogNear, this.theme.fogFar] as const; }

  // -------------------------------------------------------------- building
  build(race: Race, W: number, zMid: number) {
    for (const c of [...this.group.children]) {
      this.group.remove(c);
      disposeTree(c);
    }
    this.flags = [];
    this.trees = [];
    this.crowd = null;
    this.lamps = null;
    this.particles.clear();
    const th = (race.opts.slopeDeg * Math.PI) / 180;
    // Gravity in the hill frame: the hill is tilted, so "down" leans downhill.
    this.particles.g.set(9.8 * Math.sin(th), -9.8 * Math.cos(th), 0);

    const L = race.opts.length, course = race.course;
    const rng = mulberry32(Math.floor(race.opts.courseSeed) * 13 + L);
    const noise = createNoise2D(rng);
    const half = W / 2;
    const zA = zMid - half, zB = zMid + half; // track edges
    const X0 = -70, X1 = L + 90;
    const base = (x: number) => course.surfaceAt(Math.min(Math.max(x, -39.9), L + 59.9));
    const inGap = (x: number) => course.gaps.some(([a, b]) => x > a && x < b);
    /** Ground height at (x, z), off the track. */
    const H = (x: number, z: number) => {
      const d = z < zA ? zA - z : z > zB ? z - zB : 0;
      if (d === 0) return base(x) - (inGap(x) ? 6 : 0.3);
      const amp = Math.min(7, d * 0.16);
      return base(x) - 0.08 + d * 0.05 + noise(x * 0.018, z * 0.018) * amp + noise(x * 0.09, z * 0.09) * Math.min(0.6, d * 0.05);
    };

    // ---- terrain: one grid across the whole valley, with extra rows at the holes' edges
    const xs: number[] = [];
    const dx = Math.min(3, Math.max(0.6, (X1 - X0) / (this.lite ? 260 : 480)));
    for (let x = X0; x <= X1; x += dx) xs.push(x);
    for (const [a, b] of course.gaps) xs.push(a - 0.02, a + 0.02, b - 0.02, b + 0.02);
    xs.sort((a, b) => a - b);
    const offs = [0, 0.4, 1.2, 2.5, 4.5, 7, 10.5, 15, 21, 29, 40, 55, 75, 100, 135, 180];
    const zs: number[] = [];
    for (let i = offs.length - 1; i >= 0; i--) zs.push(zA - offs[i]);
    for (let z = zA + 1; z < zB - 0.5; z += Math.max(1, W / 6)) zs.push(z);
    for (const o of offs) zs.push(zB + o);
    const nx = xs.length, nz = zs.length;
    const pos = new Float32Array(nx * nz * 3);
    const shade = new Float32Array(nx * nz);
    const kind = new Uint8Array(nx * nz); // 0 grass, 1 dirt verge, 2 under-track dirt
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const k = i * nz + j, x = xs[i], z = zs[j];
      pos.set([x, H(x, z), z], k * 3);
      const d = z < zA ? zA - z : z > zB ? z - zB : 0;
      kind[k] = d === 0 ? 2 : d < 1.3 ? 1 : 0;
      shade[k] = 0.5 + 0.5 * noise(x * 0.07 + 40, z * 0.07);
    }
    const idx: number[] = [];
    for (let i = 0; i < nx - 1; i++) for (let j = 0; j < nz - 1; j++) {
      const a = i * nz + j, b = (i + 1) * nz + j, c = a + 1, d = b + 1;
      idx.push(a, c, b, b, c, d);
    }
    const tg = new THREE.BufferGeometry();
    tg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    tg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(nx * nz * 3), 3));
    tg.setIndex(idx);
    tg.computeVertexNormals();
    this.terrain = new THREE.Mesh(tg, this.terrainMat);
    this.terrain.receiveShadow = true;
    this.terrainShade = shade;
    this.terrainKind = kind;
    this.group.add(this.terrain);

    // ---- trees: far side from 6 m, the camera's side only well back so they don't block the view
    const nTrees = Math.min(this.lite ? 400 : 1400, Math.floor((X1 - X0) * (this.lite ? 0.6 : 1.4)));
    const trunkGeo = new THREE.CylinderGeometry(0.12, 0.18, 1.4, 6).translate(0, 0.7, 0);
    const leafGeo = mergeGeometries([
      new THREE.ConeGeometry(1.1, 2.4, 7).translate(0, 2.3, 0),
      new THREE.ConeGeometry(0.8, 1.9, 7).translate(0, 3.3, 0),
    ]);
    const trunks = new THREE.InstancedMesh(trunkGeo, new THREE.MeshStandardMaterial({ color: 0x5a4030, roughness: 1 }), nTrees);
    const leaves = new THREE.InstancedMesh(leafGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 }), nTrees);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
    // Trees grow straight up in the world, not along the slope's normal.
    const upright = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), th);
    this.upright.copy(upright);
    const col = new THREE.Color();
    let placed = 0;
    for (let tries = 0; placed < nTrees && tries < nTrees * 4; tries++) {
      const x = X0 + rng() * (X1 - X0);
      const far = rng() < 0.62;
      const d = far ? 6 + rng() * 85 : 24 + rng() * 70;
      const z = far ? zA - d : zB + d;
      // Leave a clearing for the stands at the finish.
      if (far && d < 16 && x > L - 30 && x < L + 16) continue;
      const sc = 0.7 + rng() * 0.9;
      p.set(x, H(x, z) - 0.1, z);
      q.copy(upright).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rng() * 6.28));
      s.set(sc, sc * (0.85 + rng() * 0.4), sc);
      m.compose(p, q, s);
      trunks.setMatrixAt(placed, m);
      leaves.setMatrixAt(placed, m);
      leaves.setColorAt(placed, col.setHSL(0.27 + rng() * 0.08, 0.45 + rng() * 0.2, 0.22 + rng() * 0.1));
      placed++;
    }
    trunks.count = leaves.count = placed;
    for (const t of [trunks, leaves]) { t.castShadow = !this.lite; t.receiveShadow = true; this.group.add(t); this.trees.push(t); }
    this.leafMat = leaves.material as THREE.MeshStandardMaterial;
    sway(this.leafMat, 0.012, 1.4);

    // ---- grass: clumps of blades along both sides of the track, swaying
    this.grass = null;
    if (!this.lite) {
      const blades: THREE.BufferGeometry[] = [];
      for (let b = 0; b < 4; b++) {
        const hgt = 0.14 + (b % 3) * 0.05, w = 0.03;
        const g = new THREE.BufferGeometry();
        // A tapered blade in three segments, leaning a little.
        const v: number[] = [], c: number[] = [];
        for (let k = 0; k <= 3; k++) {
          const f = k / 3, ww = w * (1 - f * 0.92), lean = f * f * 0.06;
          v.push(-ww, f * hgt, lean, ww, f * hgt, lean);
          const sh = 0.7 + f * 0.55;
          c.push(sh, sh, sh, sh, sh, sh);
        }
        const idx: number[] = [];
        for (let k = 0; k < 3; k++) idx.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2);
        g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
        g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
        g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(v.length / 3).fill([0, 1, 0]).flat(), 3));
        g.setIndex(idx);
        g.rotateY((b / 4) * Math.PI + rng() * 0.4);
        g.translate((rng() - 0.5) * 0.12, 0, (rng() - 0.5) * 0.12);
        blades.push(g);
      }
      const clump = mergeGeometries(blades);
      const gx0 = Math.max(X0, -24), gx1 = Math.min(X1, L + 30);
      const band = 13;
      const area = (gx1 - gx0) * band * 2;
      const n = Math.min(70000, Math.floor(area * 7));
      const grassMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide });
      sway(grassMat, 0.9, 0.0);
      const grass = new THREE.InstancedMesh(clump, grassMat, n);
      const g1 = new THREE.Color(), g2 = new THREE.Color();
      let gi = 0;
      for (let tries = 0; gi < n && tries < n * 2; tries++) {
        const x = gx0 + rng() * (gx1 - gx0);
        if (inGap(x)) continue;
        const side = rng() < 0.5;
        const d = 1.2 + Math.pow(rng(), 1.4) * band;
        const z = side ? zA - d : zB + d;
        const sc = 0.7 + rng() * 0.8 + (d > 6 ? 0.4 : 0);
        p.set(x, H(x, z) - 0.02, z);
        q.copy(upright).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rng() * 6.28));
        s.set(sc, sc * (0.7 + rng() * 0.7), sc);
        m.compose(p, q, s);
        grass.setMatrixAt(gi, m);
        const sh = noise(x * 0.07 + 40, z * 0.07);
        grass.setColorAt(gi, g1.setHSL(0.24 + sh * 0.03 + rng() * 0.02, 0.42 + rng() * 0.12, 0.36 + sh * 0.05).lerp(g2.setHSL(0.15, 0.4, 0.48), rng() * 0.3));
        gi++;
      }
      grass.count = gi;
      grass.receiveShadow = true;
      this.group.add(grass);
      this.grass = grass;
      this.grassMat = grassMat;
    }

    // ---- ad boards along both edges (not over the holes)
    const adTex = adTexture();
    const adMat = new THREE.MeshStandardMaterial({ map: adTex, roughness: 0.6 });
    const backMat = new THREE.MeshStandardMaterial({ color: 0x23272e, roughness: 0.9 });
    const boardGeos: THREE.BufferGeometry[] = [];
    for (const piece of course.pieces) {
      if (piece.kind !== 'slab') continue;
      const a = Math.max(piece.x0, -12), b = Math.min(piece.x1, L + 20);
      if (b - a < 0.5) continue;
      for (const [z, flip] of [[zA - 0.25, 1], [zB + 0.25, -1]] as const) {
        const g = new THREE.BoxGeometry(b - a, 0.55, 0.06);
        // Repeat the slogans every 24 m along the board, on the side facing the track.
        const uv = g.getAttribute('uv') as THREE.BufferAttribute;
        for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * ((b - a) / 24) * flip);
        g.translate((a + b) / 2, piece.top + 0.3, z);
        boardGeos.push(g);
      }
    }
    if (boardGeos.length) {
      const boards = new THREE.Mesh(mergeGeometries(boardGeos), [adMat, adMat, backMat, backMat, adMat, adMat]);
      boards.castShadow = !this.lite;
      boards.receiveShadow = true;
      this.group.add(boards);
    }

    // ---- finish gantry and start arch
    const gantry = (x: number, text: string, hgt: number) => {
      const y = base(x);
      const g = new THREE.Group();
      const postMat = new THREE.MeshStandardMaterial({ color: 0xdfe3ea, roughness: 0.4, metalness: 0.4 });
      for (const z of [zA - 0.6, zB + 0.6]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, hgt, 10), postMat);
        post.position.set(x, y + hgt / 2, z);
        post.castShadow = true;
        g.add(post);
      }
      const span = zB - zA + 1.2;
      // The faces looking up and down the hill carry the banner.
      const bannerMat = new THREE.MeshBasicMaterial({ map: bannerTexture(text) });
      const banner = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.9, span), [bannerMat, bannerMat, postMat, postMat, postMat, postMat]);
      banner.position.set(x, y + hgt - 0.45, zMid);
      banner.castShadow = true;
      g.add(banner);
      this.group.add(g);
    };
    // A few metres past the line, so its posts stay out of the photo-finish camera.
    gantry(L + 3.5, 'FINISH', 4.6);

    // ---- stands and crowd on the far side: at the start, the finish, and every so often between
    const stands: [number, number][] = [[-14, 4], [L - 26, L + 14]];
    for (let x = 60; x < L - 40; x += this.lite ? 120 : 60) stands.push([x, x + 10]);
    stands.sort((a, b) => a[0] - b[0]);
    const merged: [number, number][] = [];
    for (const st of stands) {
      const last = merged.at(-1);
      if (last && st[0] <= last[1] + 2) last[1] = Math.max(last[1], st[1]);
      else merged.push([...st]);
    }
    const rows = 5, rowD = 0.75, rowH = 0.42, gap0 = 1.6;
    const people: { x: number; y: number; z: number }[] = [];
    const standGeos: THREE.BufferGeometry[] = [];
    for (const [a, b] of merged) {
      const y0 = Math.max(base(a), base(b)) + 0.05;
      for (let r = 0; r < rows; r++) {
        const z = zA - gap0 - r * rowD;
        const step = new THREE.BoxGeometry(b - a, y0 + (r + 1) * rowH - (base((a + b) / 2) - 2), rowD);
        step.translate((a + b) / 2, (y0 + (r + 1) * rowH + base((a + b) / 2) - 2) / 2, z);
        standGeos.push(step);
        for (let x = a + 0.3; x < b - 0.2; x += 0.5 + rng() * 0.25) {
          if (rng() < 0.12) continue; // empty seats
          people.push({ x, y: y0 + (r + 1) * rowH, z: z + (rng() - 0.5) * 0.2 });
        }
      }
    }
    if (standGeos.length) {
      const stand = new THREE.Mesh(mergeGeometries(standGeos), new THREE.MeshStandardMaterial({ color: 0x8a919c, roughness: 0.85 }));
      stand.receiveShadow = true;
      stand.castShadow = !this.lite;
      this.group.add(stand);
    }
    const max = this.lite ? 700 : 2600;
    const crowd = people.length > max ? people.filter((_, i) => i % Math.ceil(people.length / max) === 0) : people;
    if (crowd.length) {
      const bodyGeo = new THREE.CapsuleGeometry(0.17, 0.42, 3, 6).translate(0, 0.38, 0);
      const headGeo = new THREE.SphereGeometry(0.12, 8, 6).translate(0, 0.86, 0);
      const bodies = new THREE.InstancedMesh(bodyGeo, new THREE.MeshStandardMaterial({ roughness: 0.8 }), crowd.length);
      const heads = new THREE.InstancedMesh(headGeo, new THREE.MeshStandardMaterial({ roughness: 0.7 }), crowd.length);
      const shirts = [0xe74c3c, 0x3498db, 0xf1c40f, 0x2ecc71, 0xffffff, 0x9b59b6, 0xe67e22, 0x1abc9c, 0x34495e, 0xff6fa8];
      const skins = [0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524, 0xffdbac, 0x6b4423];
      const baseArr = new Float32Array(crowd.length * 3), phase = new Float32Array(crowd.length);
      crowd.forEach((pp, i) => {
        baseArr.set([pp.x, pp.y, pp.z], i * 3);
        phase[i] = rng() * 100;
        bodies.setColorAt(i, col.set(shirts[Math.floor(rng() * shirts.length)]));
        heads.setColorAt(i, col.set(skins[Math.floor(rng() * skins.length)]));
      });
      this.crowd = { bodies, heads, base: baseArr, phase };
      this.updateCrowd(0);
      this.group.add(bodies, heads);
    }

    // ---- fans waving the racers' flags in the finish stand
    const fx0 = L - 24, fx1 = L + 12;
    race.runners.forEach((r, i) => {
      for (let k = 0; k < (race.runners.length > 12 ? 1 : 2); k++) {
        const mat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.7 });
        flagTexture(r.shape.id).then(t => { mat.map = t; mat.needsUpdate = true; });
        const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.6).translate(0.45, 0, 0), mat);
        const x = fx0 + ((i * 2 + k + 0.5) / (race.runners.length * 2)) * (fx1 - fx0) + (rng() - 0.5);
        const row = Math.floor(rng() * rows);
        flag.position.set(x, Math.max(base(fx0), base(fx1)) + 0.05 + (row + 1) * rowH + 1.3, zA - gap0 - row * rowD);
        flag.userData.phase = rng() * 10;
        flag.castShadow = !this.lite;
        this.group.add(flag);
        this.flags.push(flag);
      }
    });

    // ---- floodlight towers (lit at night and in the rain)
    const lamps = new THREE.Group();
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x9aa2ad, metalness: 0.5, roughness: 0.5 });
    const lampMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4d8, emissiveIntensity: 6 });
    const poleGeos: THREE.BufferGeometry[] = [], lampGeos: THREE.BufferGeometry[] = [];
    for (let x = -10; x < L + 30; x += Math.max(35, L / 25)) {
      for (const [z, side] of [[zA - 12, -1], [zB + 26, 1]] as const) {
        const y = H(x, z);
        const pole = new THREE.CylinderGeometry(0.15, 0.25, 16, 6);
        pole.rotateZ(th); // straight up in the world
        const top = new THREE.Vector3(0, 8, 0).applyAxisAngle(new THREE.Vector3(0, 0, 1), th);
        pole.translate(x + top.x, y + top.y, z);
        poleGeos.push(pole);
        const head = new THREE.BoxGeometry(1.6, 0.9, 0.3);
        head.rotateX(side * 0.5);
        head.rotateZ(th);
        head.translate(x + top.x * 2, y + top.y * 2, z);
        lampGeos.push(head);
      }
    }
    if (poleGeos.length) {
      lamps.add(new THREE.Mesh(mergeGeometries(poleGeos), poleMat), new THREE.Mesh(mergeGeometries(lampGeos), lampMat));
      lamps.visible = this.theme.lamps;
      this.lamps = lamps;
      this.group.add(lamps);
    }
  }

  private leafMat: THREE.MeshStandardMaterial | null = null;
  private grass: THREE.InstancedMesh | null = null;
  private grassMat: THREE.MeshStandardMaterial | null = null;
  /** Turns the hill frame's "up" into the world's (people and trees stand up straight). */
  private upright = new THREE.Quaternion();

  /** Colour the hillside for the weather (snow turns it white). */
  private paintTerrain() {
    if (!this.terrain || !this.terrainShade || !this.terrainKind) return;
    const t = this.theme;
    const g1 = new THREE.Color(t.grass[0]), g2 = new THREE.Color(t.grass[1]), dirt = new THREE.Color(t.dirt), c = new THREE.Color();
    const attr = this.terrain.geometry.getAttribute('color') as THREE.BufferAttribute;
    for (let i = 0; i < attr.count; i++) {
      const k = this.terrainKind[i];
      c.copy(g1).lerp(g2, this.terrainShade[i]);
      if (k === 1) c.lerp(dirt, 0.6);
      if (k === 2) c.copy(dirt).multiplyScalar(0.8);
      attr.setXYZ(i, c.r, c.g, c.b);
    }
    attr.needsUpdate = true;
    if (this.leafMat) this.leafMat.color.set(this.weather === 'snow' ? 0xdfe8f0 : this.weather === 'sunset' ? 0xd8c8a0 : 0xffffff);
  }

  // -------------------------------------------------------------- weather particles
  private setPrecip() {
    if (this.rain) { this.scene.remove(this.rain); disposeTree(this.rain); this.rain = null; }
    if (this.snow) { this.scene.remove(this.snow); disposeTree(this.snow); this.snow = null; }
    const n = this.weather === 'rain' ? (this.lite ? 1500 : 4000) : this.weather === 'snow' ? (this.lite ? 1200 : 3000) : 0;
    if (!n) return;
    this.precip = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) this.precip.set([(Math.random() - 0.5) * 60, Math.random() * 30, (Math.random() - 0.5) * 60], i * 3);
    if (this.weather === 'rain') {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3).setUsage(THREE.DynamicDrawUsage));
      this.rain = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xc8d4e4, transparent: true, opacity: 0.45, fog: false }));
      this.rain.frustumCulled = false;
      this.scene.add(this.rain);
    } else {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
      this.snow = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 0.12, transparent: true, opacity: 0.9, fog: false }));
      this.snow.frustumCulled = false;
      this.scene.add(this.snow);
    }
  }

  private updatePrecip(dt: number, cam: THREE.Vector3) {
    const p = this.precip, n = p.length / 3;
    if (!n) return;
    const rain = !!this.rain;
    const fall = rain ? 22 : 1.6, wind = rain ? 3 : 0.8;
    for (let i = 0; i < n; i++) {
      p[i * 3] += wind * dt + (rain ? 0 : Math.sin(this.time * 1.3 + i) * 0.4 * dt);
      p[i * 3 + 1] -= fall * dt * (rain ? 1 : 0.6 + (i % 7) * 0.1);
      if (p[i * 3 + 1] < -15) p[i * 3 + 1] += 30;
      if (p[i * 3] > 30) p[i * 3] -= 60;
    }
    // Wrap the box around the camera so it rains wherever we look.
    const wrap = (v: number, c: number) => c + ((((v - c) % 60) + 90) % 60) - 30;
    if (rain) {
      const a = (this.rain!.geometry.getAttribute('position') as THREE.BufferAttribute);
      const arr = a.array as Float32Array;
      for (let i = 0; i < n; i++) {
        const x = wrap(p[i * 3] + cam.x, cam.x), y = p[i * 3 + 1] + cam.y, z = wrap(p[i * 3 + 2] + cam.z, cam.z);
        // Written in place: an array per drop per frame made thousands of tiny garbage objects.
        const k = i * 6;
        arr[k] = x; arr[k + 1] = y; arr[k + 2] = z; arr[k + 3] = x - wind * 0.03; arr[k + 4] = y + 0.55; arr[k + 5] = z;
      }
      a.needsUpdate = true;
    } else {
      const a = (this.snow!.geometry.getAttribute('position') as THREE.BufferAttribute);
      const arr = a.array as Float32Array;
      for (let i = 0; i < n; i++) {
        const k = i * 3;
        arr[k] = wrap(p[k] + cam.x, cam.x); arr[k + 1] = p[k + 1] + cam.y; arr[k + 2] = wrap(p[k + 2] + cam.z, cam.z);
      }
      a.needsUpdate = true;
    }
  }

  // -------------------------------------------------------------- per frame
  /** The crowd jumps when something happens. 0 = idle, 1 = going wild. */
  cheer(level: number) { this.excite = Math.max(this.excite, Math.min(1, level)); }
  get excitement() { return this.excite; }
  /** Where the action is (x along the hill): the crowd there jumps as the countries go past. */
  action: number[] = [];
  private waveAt = -1;
  /** A Mexican wave that runs down the stands. */
  wave() { this.waveAt = this.time; }

  private updateCrowd(dt: number) {
    const c = this.crowd;
    if (!c) return;
    const m = new THREE.Matrix4(), n = c.phase.length, one = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
    const t = this.time;
    for (let i = 0; i < n; i++) {
      const ph = c.phase[i];
      // Everyone fidgets; when excited they jump and some keep jumping.
      const idle = Math.sin(t * 2 + ph) * 0.015;
      const x = c.base[i * 3];
      let near = 0;
      for (const ax of this.action) { const d = (x - ax) / 5; near = Math.max(near, Math.exp(-d * d)); }
      const ex = Math.min(1, this.excite + near * 0.9);
      let jump = ex * Math.max(0, Math.sin(t * (7 + (ph % 3)) + ph)) * 0.32 * (0.5 + (ph % 1));
      if (this.waveAt >= 0) {
        // The wave travels 22 m/s from the start; each person rises as it reaches them.
        const w = (t - this.waveAt) * 22 - (x + 14);
        if (w > -3 && w < 3) jump = Math.max(jump, Math.cos((w / 3) * Math.PI * 0.5) * 0.42);
      }
      m.compose(p.set(c.base[i * 3], c.base[i * 3 + 1] + idle + jump, c.base[i * 3 + 2]), this.upright, one);
      c.bodies.setMatrixAt(i, m);
      c.heads.setMatrixAt(i, m);
    }
    c.bodies.instanceMatrix.needsUpdate = true;
    c.heads.instanceMatrix.needsUpdate = true;
    if (this.waveAt >= 0 && (t - this.waveAt) * 22 > 2000) this.waveAt = -1;
    void dt;
  }

  update(dt: number, camera: THREE.Camera, viewH: number) {
    this.time += dt;
    WIND.value = this.time;
    this.excite = Math.max(0.08, this.excite - dt * 0.18);
    this.sky.position.copy(camera.position);
    this.updateCrowd(dt);
    for (const f of this.flags) f.rotation.y = Math.sin(this.time * 3 + f.userData.phase) * 0.6;
    this.particles.mat.uniforms.scale.value = viewH * 0.9;
    this.particles.update(dt);
    this.updatePrecip(dt, camera.position);
  }

  // -------------------------------------------------------------- effects
  /** Dust where a country hits the hill (x, y at its lowest point). */
  dust(x: number, y: number, z: number, strength: number, vx = 0) {
    const n = Math.min(18, Math.round(3 + strength * 3));
    this.particles.emit(x, y + 0.03, z, { n, speed: 0.6 + strength * 0.4, up: 0.8 + strength * 0.5, size: 0.35, life: 0.9, color: this.dustColor, grow: 1.6, vx: vx * 0.3 });
  }

  /** Sparks when two countries smash together. */
  sparks(x: number, y: number, z: number, strength: number) {
    this.particles.emit(x, y, z, { n: Math.min(30, Math.round(8 + strength * 5)), speed: 3 + strength, up: 2 + strength, size: 0.09, life: 0.45, color: this.sparkColor, grow: -0.5, drag: 1, spread: 1.4 });
  }

  /** A big landing or a fall into the hole. */
  splash(x: number, y: number, z: number) {
    this.particles.emit(x, y + 0.05, z, { n: 26, speed: 2.2, up: 1.4, size: 0.5, life: 1.3, color: this.dustColor, grow: 1.4 });
  }
}
