import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CSS2DRenderer, CSS2DObject } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';

/** The last touch, after tone mapping: a lens vignette, fine grain and a little fringing at the edges. */
/**
 * The last pass, everything at once: tone mapping, sRGB, edge smoothing (FXAA),
 * a touch of lens fringe at the corners, then the grade (saturation, vignette, grain).
 * One full-screen pass instead of three, and FXAA instead of 4× multisampling,
 * which on a retina screen cost more than everything else in the frame put together.
 */
const FINAL = new THREE.RawShaderMaterial({
  uniforms: {
    tDiffuse: { value: null }, toneMappingExposure: { value: 1 }, texel: { value: new THREE.Vector2(1 / 1024, 1 / 768) },
    fxaa: { value: 1 }, time: { value: 0 }, vig: { value: 0.32 }, grain: { value: 0.035 }, warmth: { value: 0 }, sat: { value: 1.06 },
  },
  vertexShader: `
    precision highp float;
    uniform mat4 modelViewMatrix; uniform mat4 projectionMatrix;
    attribute vec3 position; attribute vec2 uv;
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    precision highp float;
    uniform sampler2D tDiffuse; uniform vec2 texel;
    uniform float fxaa; uniform float time; uniform float vig; uniform float grain; uniform float warmth; uniform float sat;
    #include <tonemapping_pars_fragment>
    #include <colorspace_pars_fragment>
    varying vec2 vUv;
    float rnd(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    vec3 px(vec2 uv) { return sRGBTransferOETF(vec4(ACESFilmicToneMapping(texture2D(tDiffuse, uv).rgb), 1.0)).rgb; }
    float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
    void main() {
      vec3 col = px(vUv);
      if (fxaa > 0.5) {
        float lM = luma(col);
        float lNW = luma(px(vUv + vec2(-1.0, -1.0) * texel));
        float lNE = luma(px(vUv + vec2(1.0, -1.0) * texel));
        float lSW = luma(px(vUv + vec2(-1.0, 1.0) * texel));
        float lSE = luma(px(vUv + vec2(1.0, 1.0) * texel));
        float lMin = min(lM, min(min(lNW, lNE), min(lSW, lSE)));
        float lMax = max(lM, max(max(lNW, lNE), max(lSW, lSE)));
        // Only on edges: flat areas keep their one sample.
        if (lMax - lMin > max(0.0312, lMax * 0.125)) {
          vec2 dir = vec2(-((lNW + lNE) - (lSW + lSE)), (lNW + lSW) - (lNE + lSE));
          float red = max((lNW + lNE + lSW + lSE) * 0.03125, 0.0078125);
          dir = clamp(dir / (min(abs(dir.x), abs(dir.y)) + red), vec2(-8.0), vec2(8.0)) * texel;
          vec3 a = 0.5 * (px(vUv - dir / 6.0) + px(vUv + dir / 6.0));
          vec3 b = a * 0.5 + 0.25 * (px(vUv - dir * 0.5) + px(vUv + dir * 0.5));
          float lB = luma(b);
          col = (lB < lMin || lB > lMax) ? a : b;
        }
      }
      vec2 c = vUv - 0.5;
      float r2 = dot(c, c);
      // Lens fringe, only towards the corners where it shows.
      // (Added as a difference, so the smoothed edge underneath survives.)
      if (r2 > 0.1) { vec2 off = c * r2 * 0.006; vec3 m0 = px(vUv); col.r += px(vUv + off).r - m0.r; col.b += px(vUv - off).b - m0.b; }
      float l = luma(col);
      col = mix(vec3(l), col, sat);
      col *= vec3(1.0 + warmth * 0.06, 1.0, 1.0 - warmth * 0.06);
      col *= 1.0 - vig * smoothstep(0.08, 0.62, r2 * 1.6);
      col += (rnd(vUv * 917.0 + fract(time) * 31.0) - 0.5) * grain;
      gl_FragColor = vec4(col, 1.0);
    }`,
  depthTest: false,
  depthWrite: false,
});
import { Environment, type Weather } from './environment.ts';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { Race, Runner } from '../physics/race.ts';
import type { CountryShape } from '../physics/types.ts';
import { restRanges, type Pt } from '../physics/geometry.ts';
import { flagTexture } from './flags.ts';
import { disposeTree, shared } from './dispose.ts';
import { Confetti, Fireworks, buildPodium, flagColours } from './ceremony.ts';
import { moverPose, type Mover } from '../physics/course.ts';

/**
 * A painted line that stays smooth however thin it gets on screen. Thinner than a pixel,
 * a plain strip is hit or missed by pixels at random and crawls as the camera moves;
 * this one works out how much of each pixel the paint covers and fades instead.
 * The strip is drawn wider than the paint (pad) so there's always a pixel to fade into.
 */
const LINE_PAD = 0.25;
function paintLine(width: number, length: number, color: number, opacity: number, across: 'x' | 'y') {
  const half = width / 2;
  const geo = across === 'x' ? new THREE.PlaneGeometry(width + LINE_PAD * 2, length) : new THREE.PlaneGeometry(length, width + LINE_PAD * 2);
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  mat.onBeforeCompile = sh => {
    sh.uniforms.uHalf = { value: half };
    sh.uniforms.uAxis = { value: across === 'x' ? new THREE.Vector2(1, 0) : new THREE.Vector2(0, 1) };
    sh.vertexShader = sh.vertexShader
      .replace('void main() {', 'uniform vec2 uAxis;\nvarying float vAcross;\nvoid main() {\n  vAcross = dot(position.xy, uAxis);');
    sh.fragmentShader = sh.fragmentShader
      .replace('void main() {', 'uniform float uHalf;\nvarying float vAcross;\nvoid main() {')
      .replace('vec4 diffuseColor = vec4( diffuse, opacity );', `vec4 diffuseColor = vec4( diffuse, opacity );
        float pxw = max(fwidth(vAcross), 1e-5);
        float hw = max(uHalf, pxw * 0.5);
        diffuseColor.a *= (1.0 - smoothstep(hw - pxw * 0.5, hw + pxw * 0.5, abs(vAcross))) * (uHalf / hw);`);
  };
  mat.customProgramCacheKey = () => 'paintLine';
  return new THREE.Mesh(geo, mat);
}

/** Asphalt: fine aggregate speckle over soft blotches, near-white so the weather's track colour tints it. */
let asphalt: THREE.CanvasTexture | null = null;
function asphaltTexture(): THREE.CanvasTexture {
  if (asphalt) return asphalt;
  const N = 512;
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d')!;
  const img = g.createImageData(N, N);
  // Value noise for the blotches, tileable by wrapping the lattice.
  const L = 8, lat = Array.from({ length: L * L }, () => Math.random());
  const vn = (x: number, y: number) => {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
    const at = (i: number, j: number) => lat[((j % L) + L) % L * L + ((i % L) + L) % L];
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    return (at(xi, yi) * (1 - sx) + at(xi + 1, yi) * sx) * (1 - sy) + (at(xi, yi + 1) * (1 - sx) + at(xi + 1, yi + 1) * sx) * sy;
  };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const blot = vn((x / N) * L, (y / N) * L) * 0.6 + vn((x / N) * L * 2, (y / N) * L * 2) * 0.4;
    let v = 0.86 + (blot - 0.5) * 0.12;
    const r = Math.random();
    if (r < 0.06) v += 0.12 + Math.random() * 0.12; // light stones
    else if (r < 0.14) v -= 0.1 + Math.random() * 0.08; // dark pits
    else v += (Math.random() - 0.5) * 0.05;
    const k = (y * N + x) * 4, b = Math.max(0, Math.min(255, v * 235));
    img.data[k] = b; img.data[k + 1] = b; img.data[k + 2] = b * 1.01; img.data[k + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  asphalt = shared(new THREE.CanvasTexture(c));
  asphalt.colorSpace = THREE.SRGBColorSpace;
  asphalt.wrapS = asphalt.wrapT = THREE.RepeatWrapping;
  asphalt.anisotropy = 8;
  return asphalt;
}

/** Yellow and black hazard stripes. */
function hazardTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#ffcc1a'; ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#16181c';
  for (let i = -128; i < 256; i += 48) { ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + 24, 0); ctx.lineTo(i + 24 + 128, 128); ctx.lineTo(i + 128, 128); ctx.fill(); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

export type CameraMode = 'chase' | 'overview' | 'orbit' | 'finish' | 'side' | 'heli';

interface Piece {
  mesh: THREE.Mesh;
  label: CSS2DObject;
  tag: HTMLDivElement;
  xray: THREE.Group;
  /** Shared lane: slides off to the verge once the marshals take it. */
  verge: number;
  /** Last puff of dust (ms), so a rattling country doesn't bury itself. */
  dustAt: number;
}

/** A pose from a recording, used for replays. */
export interface Pose { p: [number, number, number]; q: [number, number, number, number] }

const SIDE = shared(new THREE.MeshStandardMaterial({ color: 0xe9dcc4, roughness: 0.62 }));

/** What the countries are cut from: changes the look (the physics comes from grip and bounce). */
export type Look = 'wood' | 'rubber' | 'steel' | 'ice';
export const LOOKS: { id: Look; name: string; friction: number; restitution: number; blurb: string }[] = [
  { id: 'wood', name: 'Wood', friction: 0.8, restitution: 0.05, blurb: 'Plywood cut-outs. The classic.' },
  { id: 'rubber', name: 'Rubber', friction: 1.3, restitution: 0.45, blurb: 'Grippy and bouncy. Corners bounce instead of thud.' },
  { id: 'steel', name: 'Steel', friction: 0.45, restitution: 0.2, blurb: 'Slick plate steel. Slides where wood would grip.' },
  { id: 'ice', name: 'Ice', friction: 0.15, restitution: 0.05, blurb: 'Ice on asphalt. More skating than rolling.' },
];
let envMap: THREE.Texture | null = null;
function lookMaterials(look: Look, renderer: THREE.WebGLRenderer): { side: THREE.MeshStandardMaterial; face: () => THREE.MeshStandardMaterial } {
  if (look === 'steel' && !envMap) {
    // A simple studio reflection so the steel reads as metal.
    const pm = new THREE.PMREMGenerator(renderer);
    envMap = shared(pm.fromScene(new RoomEnvironment(), 0.04).texture);
    pm.dispose();
  }
  switch (look) {
    case 'rubber':
      return { side: new THREE.MeshStandardMaterial({ color: 0x24272c, roughness: 0.95 }), face: () => new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.85, sheen: 0.6, sheenRoughness: 0.6 }) };
    case 'steel':
      return {
        side: new THREE.MeshStandardMaterial({ color: 0x9ba2ac, metalness: 1, roughness: 0.38, envMap, envMapIntensity: 0.45 }),
        face: () => new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.4, roughness: 0.35, envMap, envMapIntensity: 0.35 }),
      };
    case 'ice':
      return {
        side: new THREE.MeshStandardMaterial({ color: 0xcdeeff, roughness: 0.05, transparent: true, opacity: 0.7, emissive: 0x16324a, emissiveIntensity: 0.3 }),
        face: () => new THREE.MeshStandardMaterial({ color: 0xe6f6ff, roughness: 0.06, transparent: true, opacity: 0.82 }),
      };
    default:
      // Painted plywood with a coat of lacquer.
      return { side: SIDE, face: () => new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.55, clearcoat: 0.7, clearcoatRoughness: 0.18 }) };
  }
}

/** Flag on the faces, white cut edges, like a wooden cut-out. */
function countryGeometry(shape: CountryShape, thickness: number): THREE.ExtrudeGeometry {
  const ring = (flat: number[]) => {
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i < flat.length; i += 2) pts.push(new THREE.Vector2(flat[i], flat[i + 1]));
    return pts;
  };
  const outer = new THREE.Shape(ring(shape.rings[0]));
  for (const h of shape.rings.slice(1)) outer.holes.push(new THREE.Path(ring(h)));

  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (let i = 0; i < shape.rings[0].length; i += 2) {
    minX = Math.min(minX, shape.rings[0][i]); maxX = Math.max(maxX, shape.rings[0][i]);
    minY = Math.min(minY, shape.rings[0][i + 1]); maxY = Math.max(maxY, shape.rings[0][i + 1]);
  }
  const w = maxX - minX, h = maxY - minY;
  const uv = {
    generateTopUV(_g: THREE.ExtrudeGeometry, v: number[], a: number, b: number, c: number) {
      return [a, b, c].map(i => new THREE.Vector2((v[i * 3] - minX) / w, (v[i * 3 + 1] - minY) / h));
    },
    generateSideWallUV() {
      return [new THREE.Vector2(0, 0), new THREE.Vector2(1, 0), new THREE.Vector2(1, 1), new THREE.Vector2(0, 1)];
    },
  };
  // A small chamfer catches the light on every edge. It's cut inward, so the
  // outline and thickness match the physics exactly.
  const bv = Math.min(0.012, thickness * 0.15);
  const geo = new THREE.ExtrudeGeometry(outer, {
    depth: thickness - bv * 2,
    bevelEnabled: true,
    bevelThickness: bv,
    bevelSize: bv * 0.8,
    bevelOffset: -bv * 0.8,
    bevelSegments: 2,
    curveSegments: 1,
    UVGenerator: uv as unknown as THREE.UVGenerator,
  });
  geo.translate(0, 0, bv);
  geo.translate(0, 0, -thickness / 2);
  geo.computeVertexNormals();
  return geo;
}

const HULL_MAT = shared(new THREE.LineBasicMaterial({ color: 0xffd84a, transparent: true, opacity: 0.95, depthTest: false }));
const TRAP_MAT = shared(new THREE.LineBasicMaterial({ color: 0xff4d3d, depthTest: false }));
const COM_MAT = shared(new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false }));
const COM_RING = shared(new THREE.MeshBasicMaterial({ color: 0x111111, depthTest: false }));

/**
 * The "why": the rubber band (convex hull) that actually touches the hill, the
 * edges it can park on at this slope in red, and the centre of mass. Drawn on
 * both faces, in the shape's own frame so it rolls with it.
 */
function xrayGroup(shape: CountryShape, thickness: number, slopeDeg: number): THREE.Group {
  const g = new THREE.Group();
  const hull: Pt[] = [];
  for (let i = 0; i < shape.hull.length; i += 2) hull.push([shape.hull[i], shape.hull[i + 1]]);
  const traps = new Set(restRanges(hull).filter(r => slopeDeg >= r.minDeg && slopeDeg <= r.maxDeg).map(r => r.edge));
  for (const side of [-1, 1]) {
    const z = side * (thickness / 2 + 0.004);
    const loop = hull.map(([x, y]) => new THREE.Vector3(x, y, z));
    const line = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(loop), HULL_MAT);
    line.renderOrder = 5;
    g.add(line);
    for (const e of traps) {
      const a = hull[e], b = hull[(e + 1) % hull.length];
      // A fat red bar: a thin box along the edge, so it reads at any zoom.
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(len, 0.035, 0.01), new THREE.MeshBasicMaterial({ color: 0xff4d3d, depthTest: false }));
      bar.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z);
      bar.rotation.z = Math.atan2(b[1] - a[1], b[0] - a[0]);
      bar.renderOrder = 6;
      g.add(bar);
      const edge = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(a[0], a[1], z), new THREE.Vector3(b[0], b[1], z)]), TRAP_MAT);
      edge.renderOrder = 6;
      g.add(edge);
    }
    const ring = new THREE.Mesh(new THREE.CircleGeometry(0.055, 20), COM_RING);
    ring.position.z = z + side * 0.001;
    if (side < 0) ring.rotation.y = Math.PI;
    ring.renderOrder = 7;
    const dot = new THREE.Mesh(new THREE.CircleGeometry(0.035, 20), COM_MAT);
    dot.position.z = z + side * 0.002;
    if (side < 0) dot.rotation.y = Math.PI;
    dot.renderOrder = 8;
    g.add(ring, dot);
  }
  return g;
}

function textSprite(text: string, color = '#ffffff', size = 64): THREE.Sprite {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.font = `800 ${size}px "Inter Tight", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(text, 128, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  s.scale.set(2, 1, 1);
  return s;
}

export class HillScene {
  readonly renderer: THREE.WebGLRenderer;
  readonly labels: CSS2DRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly controls: OrbitControls;
  /** Everything in the physics frame (x downhill, y slope normal), tilted to look like a hill. */
  readonly hill = new THREE.Group();
  private track = new THREE.Group();
  private sun: THREE.DirectionalLight;
  private pieces = new Map<Runner, Piece>();
  private race: Race | null = null;
  private focus = new THREE.Vector3();
  private camPos = new THREE.Vector3();
  private geoCache = new Map<string, THREE.ExtrudeGeometry>();
  cameraMode: CameraMode = 'chase';
  /** 0..1 while the start lights come on: the chase camera cranes down onto the grid. */
  intro = 1;
  private shakeAmt = 0;
  /** A jolt of camera shake (metres), for crashes. */
  shake(a: number) { this.shakeAmt = Math.max(this.shakeAmt, a); }
  showLabels = true;
  highlight: Runner | null = null;
  /** X-ray: hull, parking edges and centre of mass on every country. */
  xray = false;
  /** When set (replays), poses come from here instead of the physics. */
  poseOf: ((r: Runner) => Pose | null) | null = null;
  /** Finish-cam target across the lanes (replays focus on the runners that matter). */
  finishFocus: number | null = null;
  /** Side-on camera: the runner it tracks (replay highlights). */
  follow: Runner | null = null;
  /** Cut (no easing) on the next frame: replays switch angles like TV. */
  cutNext = false;
  private podiumCut = false;
  private gridBack: number | null = null;
  /** Chase camera state: last target (for following at speed) and smoothed leader height. */
  private lastTarget: THREE.Vector3 | null = null;
  private lastLeader: Runner | null = null;
  private lastCamAt = 0;
  private liftS = 0;
  readonly env: Environment;
  private composer: EffectComposer;
  private bloom: UnrealBloomPass;
  private ao: GTAOPass;
  private grade: ShaderPass;
  private groundMat = shared(new THREE.MeshStandardMaterial({ color: 0x353b45, roughness: 0.95, map: asphaltTexture(), bumpMap: asphaltTexture(), bumpScale: 0.6 }));
  private cliffMat = shared(new THREE.MeshStandardMaterial({ color: 0x2a2f37, roughness: 1 }));
  private lastFrame = performance.now();
  /** Low graphics: no glow, fewer trees and people, lower resolution. */
  lite = false;
  /** Ultra graphics: adds ambient occlusion. */
  get ultra() { return this.ao.enabled; }
  set ultra(v: boolean) {
    if (this.ao.enabled === v) return;
    this.ao.enabled = v;
    this.resetScale();
    // Ultra also gets true multisampling instead of FXAA.
    for (const rt of [this.composer.renderTarget1, this.composer.renderTarget2]) { rt.samples = v ? 4 : 0; rt.dispose(); }
    this.grade.uniforms.fxaa.value = v ? 0 : 1;
    this.applyScale();
  }
  /** What the countries look like they're made of. */
  look: Look = 'wood';
  /** The course's moving parts, and the clock they run on (replays set it). */
  private moverMeshes: { m: Mover; obj: THREE.Object3D }[] = [];
  moverTime: number | null = null;
  /** The start gantry's red lights (five pairs, F1 style). */
  private lamps: THREE.MeshStandardMaterial[] = [];
  /** The podium ceremony, while it's on. */
  private podium: { group: THREE.Group; centre: THREE.Vector3; t: number; winners: THREE.Mesh[]; spot: THREE.SpotLight; colours: THREE.Color[]; nextBlast: number; nextRocket: number } | null = null;
  private podSpot = new THREE.SpotLight(0xfff1dc, 0, 30, 0.5, 0.7, 1);
  readonly confetti = new Confetti();
  readonly fireworks = new Fireworks();

  constructor(private host: HTMLElement) {
    // No multisampled canvas: everything goes through the composer, which smooths edges itself.
    this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    host.appendChild(this.renderer.domElement);

    this.labels = new CSS2DRenderer();
    this.labels.domElement.className = 'labels';
    host.appendChild(this.labels.domElement);

    this.scene.background = new THREE.Color(0x1d2026);
    this.scene.fog = new THREE.Fog(0x1d2026, 40, 110);
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 400);
    this.controls = new OrbitControls(this.camera, this.labels.domElement);
    this.controls.enableDamping = true;
    this.controls.enabled = false;

    this.env = new Environment(this.scene, this.hill);
    this.sun = new THREE.DirectionalLight(0xffffff, 2.2);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const sc = this.sun.shadow.camera;
    sc.left = -22; sc.right = 22; sc.top = 22; sc.bottom = -22; sc.near = 1; sc.far = 80;
    this.sun.shadow.bias = -0.0004;
    this.scene.add(this.sun, this.sun.target);

    this.hill.add(this.track);
    this.scene.add(this.hill, this.confetti.mesh, this.fireworks.points, this.podSpot, this.podSpot.target);
    // A touch of glow on the bright bits (floodlights, sparks, the sun).
    // Half-float, so the bright bits have room to bloom. Multisampled only on Ultra (FXAA otherwise).
    const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
    this.composer = new EffectComposer(this.renderer, rt);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    // Contact shadows where the countries touch the hill, and in the crowd and trees.
    this.ao = new GTAOPass(this.scene, this.camera, 256, 256);
    this.ao.updateGtaoMaterial({ radius: 0.6, distanceExponent: 1.5, thickness: 1, scale: 1.2, samples: 12 });
    this.ao.blendIntensity = 0.85;
    this.ao.enabled = false;
    // Half resolution is plenty for soft contact shadows, and costs a quarter.
    const aoSize = this.ao.setSize.bind(this.ao);
    this.ao.setSize = (w: number, h: number) => aoSize(Math.ceil(w / 2), Math.ceil(h / 2));
    this.composer.addPass(this.ao);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.25, 0.5, 1.6);
    // Glow is soft by nature: a quarter-resolution blur looks the same and costs a quarter.
    const bloomSize = this.bloom.setSize.bind(this.bloom);
    this.bloom.setSize = (w: number, h: number) => bloomSize(Math.ceil(w / 2), Math.ceil(h / 2));
    this.composer.addPass(this.bloom);
    this.grade = new ShaderPass(FINAL);
    this.composer.addPass(this.grade);
    // Soft studio reflections for lacquer, steel and the wet track.
    const pm = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.22;
    pm.dispose();
    new ResizeObserver(() => this.resize()).observe(host);
    // Dragging the window to a screen with a different pixel density doesn't resize it: watch for that too.
    const watchDpr = () => matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`)
      .addEventListener('change', () => { this.resetScale(); this.resize(); watchDpr(); }, { once: true });
    watchDpr();
    this.resize();
  }

  resize() {
    const w = this.host.clientWidth, h = this.host.clientHeight;
    // A pixel budget: retina sharpness on a laptop, but a 5K screen doesn't render 15 million pixels a frame.
    const budget = this.lite ? 1.6e6 : 4.6e6;
    this.basePr = Math.max(0.75, Math.min(this.lite ? 1 : 2, window.devicePixelRatio, Math.sqrt(budget / Math.max(1, w * h))));
    // The floor for automatic scaling: never below 1 pixel per CSS pixel on a retina screen.
    this.minScale = Math.min(1, Math.max(0.6, 1 / this.basePr));
    this.dynScale = Math.max(this.minScale, Math.min(1, this.dynScale));
    this.applyScale(w, h);
    this.labels.setSize(w, h);
    this.camera.aspect = w / Math.max(1, h);
    // On wide screens the settings panel covers the left; centre the action in what's left.
    if (w > 960 && h > 500) this.camera.setViewOffset(w, h, -150, 0, w, h);
    else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
  }

  /** Resolution the screen allows, before automatic scaling. */
  private basePr = 1;
  private minScale = 0.6;
  /** Automatic resolution scaling: drops when frames are late, creeps back up when there's room. */
  private dynScale = 1;
  private intervals: number[] = [];
  private adaptAt = 0;
  private vsync = 1000 / 60;
  private goodWindows = 0;
  private ceilingUntil = 0;
  /** How often a climb back up has failed: each time, wait longer before trying again. */
  private fails = 0;
  private climbed = false;
  private lastGood = 1;
  private slowAtFloor = 0;
  get renderScale() { return this.dynScale; }
  /** Start over at full resolution (a new graphics setting deserves a fresh try). */
  resetScale() {
    this.dynScale = 1; this.ceilingUntil = 0; this.goodWindows = 0; this.intervals = []; this.fails = 0; this.climbed = false; this.lastGood = 1; this.slowAtFloor = 0; this.adaptAt = 0;
    this.vsync = 1000 / 60;
  }
  get pixelRatio() { return this.renderer.getPixelRatio(); }

  private applyScale(w = this.host.clientWidth, h = this.host.clientHeight) {
    const pr = this.basePr * this.dynScale;
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(w, h);
    this.composer.setPixelRatio(pr);
    this.composer.setSize(w, h);
    const size = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    this.grade.uniforms.texel.value.set(1 / Math.max(1, size.x), 1 / Math.max(1, size.y));
  }

  /** Called once a frame with the time since the last one. */
  private adapt(ms: number, now: number) {
    // Stalls (a hidden tab, a shader compiling, a garbage collection) say nothing about steady speed.
    if (ms > 100 || ms < 2) return;
    this.intervals.push(ms);
    if (now < this.adaptAt) return;
    this.adaptAt = now + 1000;
    const v = this.intervals.sort((a, b) => a - b);
    this.intervals = [];
    if (v.length < 20) return;
    const p10 = v[Math.floor(v.length * 0.1)];
    // The display's refresh: the fastest tenth of frames run at it. Only real rates count
    // (frames come from requestAnimationFrame, which never beats the display).
    const hz = [165, 144, 120, 100, 90, 75, 60, 50, 48, 30].find(h => Math.abs(1000 / h - p10) < 1000 / h * 0.06);
    if (hz) {
      const r = 1000 / hz;
      if (r < this.vsync * 0.95) { this.vsync = r; this.slowAtFloor = 0; }
      else if (r > this.vsync * 1.1) {
        // Slower than we thought. A slow graphics card at full resolution looks the same as a slow screen,
        // so only believe it once the lowest resolution can't beat it either (a 60 Hz monitor after a
        // 120 Hz one, Low Power Mode, a 30 fps cap). Then start again from there.
        if (this.dynScale <= this.minScale + 1e-3 && ++this.slowAtFloor >= 5) { this.vsync = r; this.slowAtFloor = 0; this.ceilingUntil = 0; this.fails = 0; }
      } else this.slowAtFloor = 0;
    }
    // A frame that misses a refresh shows as a stutter: what matters is how many do.
    const late = v.filter(x => x > this.vsync * 1.2).length / v.length;
    const prev = this.dynScale;
    if (late > 0.1) {
      // Late frames: drop resolution, and don't go back up past here for a while.
      this.goodWindows = 0;
      // A failed climb goes straight back to the last level that held; otherwise step down.
      if (this.climbed && this.lastGood < prev) { this.fails++; this.dynScale = this.lastGood; }
      else this.dynScale = Math.max(this.minScale, this.dynScale * 0.85);
      this.climbed = false;
      this.ceilingUntil = now + 20000 * 2 ** Math.min(4, this.fails);
    } else if (late < 0.02) {
      this.lastGood = this.dynScale;
      if (++this.goodWindows >= 3 && this.dynScale < 1) {
        const up = Math.min(1, this.dynScale * 1.08);
        // After a drop, sit tight for a while: probing straight back up is what makes it see-saw.
        if (now > this.ceilingUntil) { this.climbed = true; this.dynScale = up; }
        this.goodWindows = 0;
      }
    } else this.goodWindows = 0;
    if (Math.abs(this.dynScale - prev) > 0.001) this.applyScale();
  }

  private laneSpan(race: Race) {
    return { zMid: (race.zMin + race.zMax) / 2, width: Math.max(4, race.zMax - race.zMin) };
  }

  private buildTrack(race: Race) {
    for (const c of [...this.track.children]) disposeTree(c);
    this.track.clear();
    const { length } = race.opts;
    const { zMid, width } = this.laneSpan(race);
    const W = width + 6;
    const course = race.course;
    const inGap = (x: number) => course.gaps.some(([a, b]) => x > a - 0.05 && x < b + 0.05);

    const groundMat = this.groundMat, cliffMat = this.cliffMat;
    const bumpMat = new THREE.MeshStandardMaterial({ color: 0x8a6a3c, roughness: 0.8 });
    const rampMat = new THREE.MeshStandardMaterial({ color: 0xd9822b, roughness: 0.6 });
    // Bumps and ramps merge into one mesh per material: a 1000 m washboard is ~1700 pieces.
    const bumpGeos: THREE.BufferGeometry[] = [], rampGeos: THREE.BufferGeometry[] = [];
    for (const p of course.pieces) {
      if (p.kind === 'slab') {
        const x0 = Math.max(p.x0, -14), x1 = Math.min(p.x1, length + 48);
        if (x1 <= x0) continue;
        const bg = new THREE.BoxGeometry(x1 - x0, 3, W);
        // Texture in metres (one tile per 3 m), whatever the slab's size.
        const uv = bg.getAttribute('uv') as THREE.BufferAttribute;
        for (let i = 8; i < 12; i++) uv.setXY(i, (uv.getX(i) * (x1 - x0) + x0) / 3, (uv.getY(i) * W) / 3);
        const box = new THREE.Mesh(bg, [cliffMat, cliffMat, groundMat, cliffMat, cliffMat, cliffMat]);
        box.position.set((x0 + x1) / 2, p.top - 1.5, zMid);
        box.receiveShadow = true;
        this.track.add(box);
      } else {
        const shape = new THREE.Shape(p.pts.map(([x, y]) => new THREE.Vector2(x, y)));
        const geo = new THREE.ExtrudeGeometry(shape, { depth: W, bevelEnabled: false, curveSegments: 1 });
        geo.translate(0, 0, zMid - W / 2);
        geo.computeVertexNormals();
        (p.pts.length === 3 ? rampGeos : bumpGeos).push(geo);
      }
    }
    for (const [geos, mat] of [[bumpGeos, bumpMat], [rampGeos, rampMat]] as const) {
      if (!geos.length) continue;
      const m = new THREE.Mesh(mergeGeometries(geos), mat);
      m.castShadow = true;
      m.receiveShadow = true;
      this.track.add(m);
    }

    const stripe = (x: number, w: number, color: number, opacity: number) => {
      if (inGap(x)) return;
      const m = paintLine(w, W, color, opacity, 'x');
      m.rotation.x = -Math.PI / 2;
      m.position.set(x, course.surfaceAt(x) + 0.002, zMid);
      this.track.add(m);
    };
    // Long hills get sparser stripes and labels so they don't turn into a barcode.
    const long = length > 150, minor = long ? 10 : 2, every = length > 500 ? 100 : long ? 50 : 10;
    for (let x = 0; x <= length + 40; x += minor) {
      const major = x % every === 0;
      stripe(x, major ? 0.08 : 0.035, 0xffffff, x > length ? 0.08 : major ? 0.55 : 0.22);
      if (major && x > 0 && x < length) {
        const t = textSprite(`${x} m`, '#cfd6e2', 52);
        t.position.set(x, course.surfaceAt(x) + 0.05, zMid - width / 2 - 1.4);
        t.material.rotation = 0;
        this.track.add(t);
      }
    }
    // Lane dividers, faint (own lanes only).
    if (race.opts.arena === 'lanes') {
      const zs = race.runners.map(r => r.z);
      for (let i = 0; i <= zs.length; i++) {
        const z = i === 0 ? race.zMin : i === zs.length ? race.zMax : (zs[i - 1] + zs[i]) / 2;
        for (const p of course.pieces) {
          if (p.kind !== 'slab') continue;
          const x0 = Math.max(0, p.x0), x1 = Math.min(length, p.x1);
          if (x1 <= x0) continue;
          const m = paintLine(0.02, x1 - x0, 0xffffff, 0.07, 'y');
          m.rotation.x = -Math.PI / 2;
          m.position.set((x0 + x1) / 2, p.top + 0.002, z);
          this.track.add(m);
        }
      }
    }
    // Finish line: a checkered band.
    const c = document.createElement('canvas');
    c.width = 16; c.height = 256;
    const ctx = c.getContext('2d')!;
    for (let i = 0; i < 2; i++) for (let j = 0; j < 32; j++) {
      ctx.fillStyle = (i + j) % 2 ? '#111' : '#f5f5f5';
      ctx.fillRect(i * 8, j * 8, 8, 8);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.NearestFilter;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, W / 8);
    // Painted on the road: pulled towards the camera in depth so it never flickers through the asphalt far away.
    const finish = new THREE.Mesh(new THREE.PlaneGeometry(0.8, W), new THREE.MeshBasicMaterial({ map: tex, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
    finish.rotation.x = -Math.PI / 2;
    finish.position.set(length, course.surfaceAt(length) + 0.003, zMid);
    this.track.add(finish);
    // Moving parts: paddle wheels and pop-up walls.
    this.moverMeshes = [];
    const hz = hazardTexture();
    for (const m of course.movers) {
      const g = new THREE.Group();
      if (m.kind === 'wheel') {
        const hubMat = new THREE.MeshStandardMaterial({ color: 0x5c636e, metalness: 0.6, roughness: 0.4 });
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, W, 16), hubMat);
        hub.rotation.x = Math.PI / 2;
        g.add(hub);
        const bladeMat = new THREE.MeshStandardMaterial({ color: 0xffb21a, roughness: 0.55 });
        for (let i = 0; i < m.blades; i++) {
          const a = (i / m.blades) * Math.PI * 2;
          const b = new THREE.Mesh(new THREE.BoxGeometry(m.r, 0.12, W), bladeMat);
          b.position.set(Math.cos(a) * m.r / 2, Math.sin(a) * m.r / 2, 0);
          b.rotation.z = a;
          b.castShadow = true;
          g.add(b);
        }
        // Posts holding the axle, either side of the track.
        const postMat = new THREE.MeshStandardMaterial({ color: 0x3a3f47, roughness: 0.7 });
        for (const z of [-W / 2 - 0.3, W / 2 + 0.3]) {
          const gy = course.surfaceAt(m.x);
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.3, m.y + 0.15 - gy, 0.3), postMat);
          post.position.set(m.x, (m.y + 0.15 + gy) / 2, zMid + z);
          post.castShadow = true;
          this.track.add(post);
        }
      } else {
        const t = hz.clone(); t.repeat.set(W / 1.5, 0.6); t.needsUpdate = true;
        const wall = new THREE.Mesh(new THREE.BoxGeometry(0.3, m.h, W), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }));
        wall.castShadow = true;
        wall.receiveShadow = true;
        g.add(wall);
        // The slot it rises out of.
        const slot = new THREE.Mesh(new THREE.PlaneGeometry(0.42, W), new THREE.MeshBasicMaterial({ color: 0x0c0d10, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
        slot.rotation.x = -Math.PI / 2;
        slot.position.set(m.x, m.y + 0.004, zMid);
        this.track.add(slot);
      }
      g.position.z = zMid;
      this.track.add(g);
      this.moverMeshes.push({ m, obj: g });
    }
    this.placeMovers(0);

    this.env.lite = this.lite;
    this.env.build(race, W, zMid);
    this.applyWeather();
  }

  private applyWeather() {
    this.env.applyWeather(this.sun, this.renderer, { ground: this.groundMat, cliff: this.cliffMat });
    this.groundMat.color.multiplyScalar(1.6); // the asphalt texture is darker than flat paint
    this.bloom.strength = this.env.bloomStrength;
  }

  setWeather(w: Weather) {
    if (this.env.weather === w) return;
    this.env.weather = w;
    this.applyWeather();
  }

  setLite(lite: boolean) {
    if (this.lite === lite) return;
    this.lite = lite;
    this.resetScale();
    this.resize();
    if (this.race) this.setRace(this.race);
  }

  /** A country hits the hill (or another country): dust, and sparks for a crash. */
  impact(r: Runner, strength: number, other: Runner | null) {
    const p = this.pieces.get(r);
    if (!p || !p.mesh.visible || strength < 0.8) return;
    const now = performance.now();
    if (now - p.dustAt < (other ? 60 : 110)) return;
    p.dustAt = now;
    const t = p.mesh.position;
    if (other) {
      const o = this.pieces.get(other)?.mesh.position ?? t;
      this.env.sparks((t.x + o.x) / 2, (t.y + o.y) / 2, (t.z + o.z) / 2, strength);
      return;
    }
    const v = r.body.linvel();
    this.env.dust(t.x, this.race!.course.surfaceAt(t.x), t.z, strength, v.x);
    if (strength > 4) this.env.splash(t.x, this.race!.course.surfaceAt(t.x), t.z);
  }

  /** Into the hole: a puff where it went in. */
  fall(r: Runner) {
    const p = this.pieces.get(r);
    if (!p) return;
    this.env.splash(p.mesh.position.x, this.race!.course.surfaceAt(p.mesh.position.x) - 0.3, p.mesh.position.z);
  }

  setRace(race: Race) {
    this.endCeremony();
    for (const p of this.pieces.values()) {
      this.hill.remove(p.mesh);
      this.hill.remove(p.label);
      p.tag.remove();
      disposeTree(p.mesh);
    }
    this.pieces.clear();
    this.race = race;
    this.gridBack = null;
    this.lastTarget = null;
    this.liftS = 0;
    this.hill.rotation.z = (-race.opts.slopeDeg * Math.PI) / 180;
    this.buildTrack(race);

    const mats = lookMaterials(this.look, this.renderer);
    for (const r of race.runners) {
      const key = `${r.shape.id}:${race.opts.thickness}`;
      let geo = this.geoCache.get(key);
      if (!geo) {
        // Each thickness makes new shapes: keep the cache from growing without end.
        if (this.geoCache.size > 300) { for (const g of this.geoCache.values()) g.dispose(); this.geoCache.clear(); }
        geo = shared(countryGeometry(r.shape, race.opts.thickness));
        this.geoCache.set(key, geo);
      }
      const face = mats.face();
      flagTexture(r.shape.id).then(t => { face.map = t; face.needsUpdate = true; });
      const mesh = new THREE.Mesh(geo, [face, mats.side]);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.scale.setScalar(r.scale);
      const xray = xrayGroup(r.shape, race.opts.thickness, race.opts.slopeDeg);
      xray.visible = this.xray;
      mesh.add(xray);
      this.hill.add(mesh);

      const tag = document.createElement('div');
      tag.className = 'tag';
      tag.textContent = r.shape.name;
      const label = new CSS2DObject(tag);
      this.hill.add(label);
      this.pieces.set(r, { mesh, label, tag, xray, verge: 0, dustAt: 0 });
    }
    this.buildStartLights(race);
    this.focus.set(0, 0, 0);
    this.sync(true);
  }

  /** A gantry just past the grid with five pairs of red lights. */
  private buildStartLights(race: Race) {
    this.lamps = [];
    const { zMid, width } = this.laneSpan(race);
    const W = width + 6;
    const front = Math.max(0, ...race.runners.map(r => r.body.translation().x + r.radius));
    const x = front + 1.4, y = race.course.surfaceAt(x), hgt = 3.6 + Math.min(3, Math.max(0, ...race.runners.map(r => r.radius)) * 1.2);
    const g = new THREE.Group();
    const metal = new THREE.MeshStandardMaterial({ color: 0x9aa3af, metalness: 0.7, roughness: 0.35 });
    const podMat = new THREE.MeshStandardMaterial({ color: 0x15181d, metalness: 0.3, roughness: 0.5 });
    const upright = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), (race.opts.slopeDeg * Math.PI) / 180);
    for (const z of [zMid - W / 2 - 0.4, zMid + W / 2 + 0.4]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, hgt + 0.4, 0.18), metal);
      post.position.set(x, y + (hgt + 0.4) / 2 - 0.2, z);
      post.quaternion.copy(upright);
      post.castShadow = true;
      g.add(post);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, W + 0.8), metal);
    beam.position.set(x, y + hgt, zMid);
    beam.castShadow = true;
    g.add(beam);
    // The light pods hang under the beam, facing up the hill at the grid.
    const podGeo = new THREE.BoxGeometry(0.16, 0.86, 0.36);
    const lampGeo = new THREE.SphereGeometry(0.12, 16, 12);
    const span = Math.min(W - 1, 3.6);
    for (let i = 0; i < 5; i++) {
      const z = zMid - span / 2 + (span * (i + 0.5)) / 5;
      const pod = new THREE.Mesh(podGeo, podMat);
      pod.position.set(x, y + hgt - 0.55, z);
      g.add(pod);
      const mat = new THREE.MeshStandardMaterial({ color: 0x3a0d0d, emissive: 0xff1a12, emissiveIntensity: 0, roughness: 0.3 });
      for (const dy of [0.18, -0.18]) {
        const lamp = new THREE.Mesh(lampGeo, dy < 0 ? mat : new THREE.MeshStandardMaterial({ color: 0x15171b, roughness: 0.3 }));
        lamp.position.set(x - 0.1, y + hgt - 0.55 + dy, z);
        g.add(lamp);
      }
      this.lamps.push(mat);
    }
    this.track.add(g);
  }

  /** How many of the start lights are on (0 = lights out). */
  setStartLights(n: number) {
    this.lamps.forEach((m, i) => { m.emissiveIntensity = i < n ? 9 : 0; m.color.set(i < n ? 0xff3a2a : 0x3a0d0d); });
  }

  private placeMovers(t: number) {
    for (const { m, obj } of this.moverMeshes) {
      const p = moverPose(m, t);
      obj.position.x = p.x;
      obj.position.y = p.y;
      obj.rotation.z = p.a;
    }
  }

  // ---------------------------------------------------------------- the podium
  get inCeremony() { return !!this.podium; }

  /** Put the top three on a podium past the finish and start the show. */
  startCeremony(top: Runner[]) {
    const race = this.race;
    if (!race || !top.length) return;
    this.endCeremony();
    const { zMid } = this.laneSpan(race);
    const L = race.opts.length;
    const x = L + 13;
    const th = (race.opts.slopeDeg * Math.PI) / 180;
    const { group, tops } = buildPodium();
    // Stand level in the world on the run-out, facing the camera's side.
    group.quaternion.setFromAxisAngle(new THREE.Vector3(0, 0, 1), th);
    // Level on a sloping hill: raise it so the uphill side of the stage clears the ground.
    group.position.set(x, race.course.surfaceAt(x) + 4.4 * Math.sin(th) + 0.04, zMid);
    this.hill.add(group);
    group.updateMatrixWorld(true);
    const winners: THREE.Mesh[] = [];
    const colours: THREE.Color[] = [new THREE.Color(0xffd84a), new THREE.Color(0xffffff)];
    top.slice(0, 3).forEach((r, i) => {
      const src = this.pieces.get(r)?.mesh;
      if (!src) return;
      const m = new THREE.Mesh(src.geometry, src.material);
      m.castShadow = true;
      // Each one the same size on the podium, standing on its block.
      src.geometry.computeBoundingBox();
      const bb = src.geometry.boundingBox!;
      const size = Math.max(bb.max.x - bb.min.x, bb.max.y - bb.min.y);
      const k = (i === 0 ? 1.55 : 1.3) / size;
      m.scale.setScalar(k);
      m.position.set(tops[i].x - ((bb.min.x + bb.max.x) / 2) * k, tops[i].y - bb.min.y * k + 0.02, 0.1);
      m.userData.base = m.position.clone();
      m.userData.phase = i * 1.7;
      group.add(m);
      winners.push(m);
      const face = (Array.isArray(src.material) ? src.material[0] : src.material) as THREE.MeshStandardMaterial;
      colours.push(...flagColours(face.map));
    });
    // The spotlight lives in the scene all the time (dark until now): adding a light would recompile every shader.
    const spot = this.podSpot;
    group.updateMatrixWorld(true);
    spot.intensity = this.env.weather === 'night' ? 9 : 4;
    spot.position.copy(group.localToWorld(new THREE.Vector3(-3, 9, 7)));
    spot.target.position.copy(group.localToWorld(new THREE.Vector3(0, 1, 0)));
    spot.target.updateMatrixWorld();
    const centre = group.localToWorld(new THREE.Vector3(0, 1.3, 0));
    this.podium = { group, centre, t: 0, winners, spot, colours, nextBlast: 0.6, nextRocket: 1.2 };
    for (const p of this.pieces.values()) p.label.visible = false;
    this.podiumCut = true;
  }

  endCeremony() {
    if (!this.podium) return;
    this.hill.remove(this.podium.group);
    this.podium.group.traverse(o => {
      const m = o as THREE.Mesh;
      if (!m.geometry || this.podium!.winners.includes(m)) return;
      m.geometry.dispose();
      for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
        if (!mat) continue;
        (mat as THREE.MeshStandardMaterial).map?.dispose();
        (mat as THREE.MeshStandardMaterial).emissiveMap?.dispose();
        mat.dispose();
      }
    });
    this.podium = null;
    this.podSpot.intensity = 0;
    this.confetti.clear();
    this.fireworks.clear();
  }

  private updateCeremony(dt: number) {
    const pd = this.podium!;
    pd.t += dt;
    const t = pd.t;
    // The winners turn a little to the crowd, and the winner bounces now and then.
    pd.winners.forEach((m, i) => {
      m.rotation.y = Math.sin(t * 0.8 + m.userData.phase) * 0.35;
      const hop = i === 0 ? Math.max(0, Math.sin(t * 3.2)) * 0.12 * (Math.sin(t * 0.7) > 0.3 ? 1 : 0) : 0;
      m.position.y = m.userData.base.y + hop;
    });
    // Confetti cannons either side, in bursts.
    if (t > pd.nextBlast) {
      pd.nextBlast = t + 1.8 + Math.random() * 1.6;
      for (const side of [-1, 1]) {
        const at = pd.group.localToWorld(new THREE.Vector3(side * 3.6, 0.2, 1.2));
        this.confetti.blast(at.x, at.y, at.z, pd.colours, t < 1 ? 260 : 120, 0.7);
      }
    }
    // Fireworks after dark (and at sunset).
    const w = this.env.weather;
    if ((w === 'night' || w === 'sunset') && t > pd.nextRocket) {
      pd.nextRocket = t + 0.5 + Math.random() * 1.1;
      const at = pd.group.localToWorld(new THREE.Vector3((Math.random() - 0.5) * 14, 0, -6 - Math.random() * 8));
      this.fireworks.launch(at, pd.colours[2 + Math.floor(Math.random() * Math.max(1, pd.colours.length - 2))] ?? pd.colours[0]);
    }
    // A slow crane move around the podium.
    const a = Math.sin(t * 0.13) * 0.42;
    const R = (11 - Math.min(1.5, t * 0.08)) * Math.min(1.7, Math.max(1, 1.15 / this.camera.aspect));
    const hgt = 1.4 + Math.sin(t * 0.21) * 0.4;
    const pos = pd.centre.clone().add(new THREE.Vector3(Math.sin(a) * R, hgt, Math.cos(a) * R));
    const look = pd.centre.clone().add(new THREE.Vector3(0, 0.2, 0));
    if (this.podiumCut) { this.camPos.copy(pos); this.focus.copy(look); this.podiumCut = false; }
    const k = 1 - Math.exp(-dt * 5);
    this.camPos.lerp(pos, k);
    this.focus.lerp(look, k);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.focus);
    const fog = this.scene.fog as THREE.Fog;
    const [fn, ff] = this.env.fogRange;
    fog.near = fn; fog.far = ff;
    const lf = this.hill.worldToLocal(pd.centre.clone());
    this.sun.target.position.copy(this.hill.localToWorld(lf));
    this.sun.position.copy(this.sun.target.position).add(this.env.sunOffset());
  }

  /** Copy body poses onto meshes and move the camera. */
  sync(snap = false) {
    const race = this.race;
    if (!race) return;
    if (this.moverMeshes.length) this.placeMovers(this.moverTime ?? race.time);
    if (this.cutNext) { snap = true; this.cutNext = false; }
    // Chase the front of the race that's still racing; once the winner is home the
    // rest may be hundreds of metres back. Fall back to anyone (finished, replays).
    const best = { rolling: { x: -Infinity, lift: 0, r: null as Runner | null }, any: { x: -Infinity, lift: 0, r: null as Runner | null } };
    const shared = race.opts.arena === 'shared';
    for (const [r, p] of this.pieces) {
      let t: { x: number; y: number; z: number }, q: { x: number; y: number; z: number; w: number };
      const rec = this.poseOf?.(r);
      if (rec) {
        t = { x: rec.p[0], y: rec.p[1], z: rec.p[2] };
        q = { x: rec.q[0], y: rec.q[1], z: rec.q[2], w: rec.q[3] };
      } else {
        t = r.body.translation(); q = r.body.rotation();
      }
      // Marshals: in the shared lane a stuck country slides off to the verge.
      const off = shared && !rec && (r.status === 'stopped' || r.status === 'toppled');
      p.verge += ((off ? race.zMin - 0.6 - r.radius * 0.2 : 0) - p.verge) * (snap ? 1 : 0.06);
      p.mesh.position.set(t.x, t.y, t.z + p.verge);
      p.mesh.quaternion.set(q.x, q.y, q.z, q.w);
      const fell = t.y < -4 - (race.course.gaps.length ? 0 : 2);
      p.mesh.visible = !fell;
      p.xray.visible = this.xray;
      p.label.visible = this.showLabels && !fell;
      p.label.position.set(t.x, Math.max(t.y, race.course.surfaceAt(t.x)) + 0.55 + r.radius * 0.6, t.z + p.verge);
      p.tag.dataset.status = r.status;
      p.tag.classList.toggle('hi', this.highlight === r);
      if (!fell && r.status !== 'fell') {
        const x = Math.min(t.x, race.opts.length + 6);
        const lift = Math.min(80, Math.max(0, t.y - race.course.surfaceAt(t.x) - r.radius));
        for (const b of r.status === 'rolling' && !rec ? [best.rolling, best.any] : [best.any]) {
          if (x > b.x) { b.x = x; b.lift = lift; b.r = r; }
        }
      }
    }
    // The crowd watches the leaders go past.
    const xs: number[] = [];
    for (const [r, p] of this.pieces) if (r.status === 'rolling' && p.mesh.visible) xs.push(p.mesh.position.x);
    xs.sort((a, b) => b - a);
    this.env.action = xs.slice(0, 3);
    if (this.podium) { for (const p of this.pieces.values()) p.label.visible = false; return; }
    const front = best.rolling.r ? best.rolling : best.any;
    const f = this.follow && this.cameraMode === 'side' ? this.pieces.get(this.follow) : null;
    if (f) {
      const p = f.mesh.position;
      this.updateCamera(p.x, snap, Math.max(0, p.y - race.course.surfaceAt(p.x) - this.follow!.radius), this.follow, p);
    } else this.updateCamera(isFinite(front.x) ? front.x : 0, snap, front.lift, front.r);
  }

  /** Tag text, e.g. a little marker for the player's pick. */
  setTag(r: Runner, html: string) {
    const p = this.pieces.get(r);
    if (p) p.tag.innerHTML = html;
  }

  private updateCamera(lead: number, snap: boolean, lift = 0, leader: Runner | null = null, at: THREE.Vector3 | null = null) {
    const race = this.race!;
    const { zMid, width } = this.laneSpan(race);
    const L = race.opts.length;
    // Smoothing is tuned per 60 Hz frame; scale it so slow or fast screens follow the same.
    const now = performance.now();
    const frames = Math.min(30, Math.max(0.25, (now - (this.lastCamAt || now - 16.7)) / 16.7));
    this.lastCamAt = now;
    const ease = (k: number) => 1 - Math.pow(1 - k, frames);
    // Aim in the hill's frame, but place the camera in the world frame so the
    // slope reads as a slope on screen.
    let fx: number, d: number;
    if (this.cameraMode === 'overview') {
      // Take in the starting grid too (the shared lane starts behind the line).
      this.gridBack ??= Math.min(0, ...race.runners.map(r => r.body.translation().x - r.radius));
      const back = this.gridBack;
      fx = back + (L - back) * 0.45; d = Math.max((L - back) * 1.05, width * 1.4);
    }
    else {
      // Leaders on long, steep hills get launched tens of metres up: rise and pull back with them.
      this.liftS = snap ? lift : this.liftS + (lift - this.liftS) * ease(lift > this.liftS ? 0.3 : 0.06);
      fx = lead + 1; d = Math.max(11, width * 1.05) + (this.cameraMode === 'chase' ? this.liftS * 0.7 : 0);
    }
    d *= Math.min(1.9, Math.max(1, 1.2 / this.camera.aspect)); // portrait screens need to stand further back
    this.hill.updateMatrixWorld();
    const gy = race.course.surfaceAt(L);
    let target: THREE.Vector3, pos: THREE.Vector3;
    if (this.cameraMode === 'side' && at) {
      // Low and side-on, tracking one country, like a trackside camera on a dolly.
      const dd = (7 + Math.min(20, lift) * 0.6) * Math.min(1.8, Math.max(1, 1.1 / this.camera.aspect));
      target = this.hill.localToWorld(new THREE.Vector3(at.x, Math.max(at.y, race.course.surfaceAt(at.x) + 0.4), at.z));
      pos = target.clone().add(new THREE.Vector3(-0.25 * dd, 0.32 * dd, 0.92 * dd));
    } else if (this.cameraMode === 'heli') {
      // High and wide, like the helicopter shot.
      const dd = Math.max(18, width * 1.7) * Math.min(1.9, Math.max(1, 1.2 / this.camera.aspect)) + this.liftS;
      target = this.hill.localToWorld(new THREE.Vector3(fx + 2, race.course.surfaceAt(fx) + 0.3, zMid));
      pos = target.clone().add(new THREE.Vector3(-0.75 * dd, 1.0 * dd, 0.45 * dd));
    } else if (this.cameraMode === 'finish') {
      // Side-on at the line, low, like a photo-finish camera.
      const fz = this.finishFocus ?? zMid;
      const dd = Math.max(5, Math.min(width, 14) * 0.9) * Math.min(1.8, Math.max(1, 1.1 / this.camera.aspect));
      target = this.hill.localToWorld(new THREE.Vector3(L, gy + 0.5, fz));
      pos = this.hill.localToWorld(new THREE.Vector3(L + 0.4, gy + 1.1, fz + dd));
    } else {
      // Follow the leader up when a fast hill launches it into the air.
      const up = this.cameraMode === 'chase' ? this.liftS * 0.75 : 0;
      target = this.hill.localToWorld(new THREE.Vector3(fx, race.course.surfaceAt(fx) + 0.3 + up, zMid));
      // During the lights: start high and wide, ease down and round to the racing angle.
      const k = this.cameraMode === 'chase' ? 1 - this.intro : 0;
      const e = k * k * (3 - 2 * k);
      const dd = d * (1 + e * 0.9);
      pos = target.clone().add(new THREE.Vector3((-0.42 - e * 0.35) * dd, (0.5 + e * 0.35) * dd, (0.78 - e * 0.25) * dd));
    }
    if (this.cameraMode !== 'orbit') {
      // Ease in, but catch up quicker when the action runs away (long, steep hills hit 30 m/s).
      // Carry the camera along with the target first, so a leader doing 70 m/s doesn't
      // leave it behind; when the lead changes hands the jump is eased instead.
      if (!snap && this.lastTarget && leader === this.lastLeader) {
        const step = target.clone().sub(this.lastTarget);
        this.focus.add(step); this.camPos.add(step);
      }
      this.lastTarget = target.clone();
      this.lastLeader = leader;
      const gap = this.focus.distanceTo(target);
      const k = snap ? 1 : ease(Math.min(0.5, 0.07 * Math.max(1, gap / 2.5)));
      this.focus.lerp(target, k);
      this.camPos.lerp(pos, k);
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.focus);
      this.controls.target.copy(this.focus);
    }
    // Long hills: push the fog and far plane back so the far end of the
    // course doesn't vanish when the camera stands well back.
    const dist = this.camera.position.distanceTo(this.controls.target);
    const fog = this.scene.fog as THREE.Fog;
    const [fn, ff] = this.env.fogRange;
    fog.near = Math.max(fn, dist * 0.7);
    fog.far = Math.max(ff, dist * 2.2);
    const far = Math.max(400, dist * 3);
    if (this.camera.far !== far) { this.camera.far = far; this.camera.updateProjectionMatrix(); }
    // Keep the shadow box on the action.
    const lf = this.hill.localToWorld(new THREE.Vector3(this.cameraMode === 'overview' ? lead : fx, 0, zMid));
    this.sun.target.position.copy(lf);
    this.sun.position.copy(lf).add(this.env.sunOffset());
  }

  setCameraMode(mode: CameraMode) {
    this.cameraMode = mode;
    this.lastTarget = null;
    if (mode !== 'side') this.follow = null;
    this.controls.enabled = mode === 'orbit';
    this.labels.domElement.style.pointerEvents = mode === 'orbit' ? 'auto' : 'none';
  }

  render() {
    if (this.cameraMode === 'orbit') this.controls.update();
    const now = performance.now();
    this.adapt(now - this.lastFrame, now);
    const dt = Math.min(0.1, (now - this.lastFrame) / 1000);
    this.lastFrame = now;
    this.grade.uniforms.toneMappingExposure.value = this.renderer.toneMappingExposure;
    // Point sizes are in drawing-buffer pixels, so they follow the pixel ratio.
    const viewPx = this.host.clientHeight * this.renderer.getPixelRatio();
    this.env.update(dt, this.camera, viewPx);
    this.grade.uniforms.time.value = now / 1000;
    if (this.podium) this.updateCeremony(dt);
    let shook: THREE.Vector3 | null = null;
    if (this.shakeAmt > 0.002 && this.cameraMode !== 'orbit') {
      const a = this.shakeAmt;
      shook = new THREE.Vector3(Math.sin(now * 0.09) * a, Math.sin(now * 0.113 + 1) * a, Math.sin(now * 0.071 + 2) * a * 0.5);
      this.camera.position.add(shook);
      this.shakeAmt *= Math.exp(-dt * 9);
    }
    this.confetti.update(dt, now / 1000);
    this.fireworks.scale = viewPx * 0.9;
    this.fireworks.update(dt);
    // Lite skips the glow and grass, but keeps the grade and the edge smoothing.
    this.bloom.enabled = !this.lite;
    this.composer.render(dt);
    this.labels.render(this.scene, this.camera);
    if (shook) this.camera.position.sub(shook);
  }
}
