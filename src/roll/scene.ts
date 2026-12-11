import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CSS2DRenderer, CSS2DObject } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { Environment, type Weather } from './environment.ts';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { Race, Runner } from '../physics/race.ts';
import type { CountryShape } from '../physics/types.ts';
import { restRanges, type Pt } from '../physics/geometry.ts';
import { flagTexture } from './flags.ts';
import { moverPose, type Mover } from '../physics/course.ts';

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

const SIDE = new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.55 });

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
    envMap = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    pm.dispose();
  }
  switch (look) {
    case 'rubber':
      return { side: new THREE.MeshStandardMaterial({ color: 0x24272c, roughness: 0.95 }), face: () => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }) };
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
      return { side: SIDE, face: () => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 }) };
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
  const geo = new THREE.ExtrudeGeometry(outer, {
    depth: thickness,
    bevelEnabled: false,
    curveSegments: 1,
    UVGenerator: uv as unknown as THREE.UVGenerator,
  });
  geo.translate(0, 0, -thickness / 2);
  geo.computeVertexNormals();
  return geo;
}

const HULL_MAT = new THREE.LineBasicMaterial({ color: 0xffd84a, transparent: true, opacity: 0.95, depthTest: false });
const TRAP_MAT = new THREE.LineBasicMaterial({ color: 0xff4d3d, depthTest: false });
const COM_MAT = new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false });
const COM_RING = new THREE.MeshBasicMaterial({ color: 0x111111, depthTest: false });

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
  private gridBack: number | null = null;
  /** Chase camera state: last target (for following at speed) and smoothed leader height. */
  private lastTarget: THREE.Vector3 | null = null;
  private lastLeader: Runner | null = null;
  private lastCamAt = 0;
  private liftS = 0;
  readonly env: Environment;
  private composer: EffectComposer;
  private bloom: UnrealBloomPass;
  private groundMat = new THREE.MeshStandardMaterial({ color: 0x353b45, roughness: 0.95 });
  private cliffMat = new THREE.MeshStandardMaterial({ color: 0x2a2f37, roughness: 1 });
  private lastFrame = performance.now();
  /** Low graphics: no glow, fewer trees and people, lower resolution. */
  lite = false;
  /** What the countries look like they're made of. */
  look: Look = 'wood';
  /** The course's moving parts, and the clock they run on (replays set it). */
  private moverMeshes: { m: Mover; obj: THREE.Object3D }[] = [];
  moverTime: number | null = null;

  constructor(private host: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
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
    this.scene.add(this.hill);
    // A touch of glow on the bright bits (floodlights, sparks, the sun).
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.25, 0.5, 0.86);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    new ResizeObserver(() => this.resize()).observe(host);
    this.resize();
  }

  resize() {
    const w = this.host.clientWidth, h = this.host.clientHeight;
    this.renderer.setPixelRatio(Math.min(this.lite ? 1 : 2, window.devicePixelRatio));
    this.renderer.setSize(w, h);
    this.composer.setPixelRatio(this.renderer.getPixelRatio());
    this.composer.setSize(w, h);
    this.labels.setSize(w, h);
    this.camera.aspect = w / Math.max(1, h);
    // On wide screens the settings panel covers the left; centre the action in what's left.
    if (w > 820) this.camera.setViewOffset(w, h, -150, 0, w, h);
    else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
  }

  private laneSpan(race: Race) {
    return { zMid: (race.zMin + race.zMax) / 2, width: Math.max(4, race.zMax - race.zMin) };
  }

  private buildTrack(race: Race) {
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
        const box = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 3, W), [cliffMat, cliffMat, groundMat, cliffMat, cliffMat, cliffMat]);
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
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(w, W),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }),
      );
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
          const m = new THREE.Mesh(
            new THREE.PlaneGeometry(x1 - x0, 0.02),
            new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.07, depthWrite: false }),
          );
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
    tex.magFilter = THREE.NearestFilter;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, W / 8);
    const finish = new THREE.Mesh(new THREE.PlaneGeometry(0.8, W), new THREE.MeshBasicMaterial({ map: tex }));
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
        const slot = new THREE.Mesh(new THREE.PlaneGeometry(0.42, W), new THREE.MeshBasicMaterial({ color: 0x0c0d10 }));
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
    for (const p of this.pieces.values()) {
      this.hill.remove(p.mesh);
      this.hill.remove(p.label);
      p.tag.remove();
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
      if (!geo) { geo = countryGeometry(r.shape, race.opts.thickness); this.geoCache.set(key, geo); }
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
    this.focus.set(0, 0, 0);
    this.sync(true);
  }

  private placeMovers(t: number) {
    for (const { m, obj } of this.moverMeshes) {
      const p = moverPose(m, t);
      obj.position.x = p.x;
      obj.position.y = p.y;
      obj.rotation.z = p.a;
    }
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
      pos = target.clone().add(new THREE.Vector3(-0.42 * d, 0.5 * d, 0.78 * d));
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
    const dt = Math.min(0.1, (now - this.lastFrame) / 1000);
    this.lastFrame = now;
    this.env.update(dt, this.camera, this.host.clientHeight);
    if (this.lite) this.renderer.render(this.scene, this.camera);
    else this.composer.render(dt);
    this.labels.render(this.scene, this.camera);
  }
}
