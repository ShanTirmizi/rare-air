// The mountain behind Rare Air: the real Matterhorn and the Alps around it, from Swiss
// laser survey and aerial photos (scripts/quiz/alps), lit by a physical sky and flown
// through a layer of real volumetric cloud. One number drives it all: how far up you are.
import * as THREE from 'three';
import * as G from './shaders.ts';

interface Level { x: number; z: number; size: number; lo: number; loLo: number; step: number }
export interface Lantern { t: number; color: string }
export type View = 'home' | 'play' | 'done';
export type Tier = 'high' | 'low';

const BASE = '/rare-air/alps/';
/** Zermatt's valley floor and the summit, in metres above sea level. */
export const VALLEY = 1620, SUMMIT = 4477;
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/** Piecewise curve through [t, value] keys, eased between them (monotone, no overshoot). */
function keyed(keys: [number, number][], t: number) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) { const [a, x] = keys[i - 1], [b, y] = keys[i]; return lerp(x, y, (t - a) / (b - a)); }
  return keys[keys.length - 1][1];
}

/** Where the camera stands on the way up: [t, x, y, z, look x, look y, look z, field of view]. */
const PATH: number[][] = [
  [0.00, 7720, 1850, -6250, 0, 3120, 0, 31],
  [0.12, 6000, 2210, -4500, 0, 3480, 0, 34],
  [0.24, 4300, 2560, -3350, 0, 3640, 0, 38],
  [0.36, 3150, 2960, -2650, 0, 3700, 0, 42],
  [0.50, 2350, 3360, -2050, 0, 3800, 0, 44],
  [0.64, 1750, 3720, -1500, 0, 3930, 0, 46],
  [0.78, 1240, 4080, -1120, 0, 4120, 0, 48],
  [0.90, 860, 4400, -840, 0, 4270, 0, 50],
  [1.00, 520, 4620, -560, 0, 4330, 60, 54],
  // Past the top (a long sprint): up and out, until the whole range is below you.
  [1.35, 2300, 6300, -2600, 0, 4900, 0, 54],
  [2.30, 7800, 11200, -8600, 0, 6600, 0, 54],
];
const HOME = [3150, 3330, -3120, 0, 3600, 0, 37];

function pathAt(t: number, out: number[]) {
  // Catmull-Rom on uneven keys, so the flight has no corners.
  const P = PATH; t = clamp(t, 0, 2.3); let i = 0; while (i < P.length - 2 && P[i + 1][0] < t) i++;
  const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)]; const h = c[0] - b[0], u = (t - b[0]) / h, u2 = u * u, u3 = u2 * u;
  for (let k = 1; k < 8; k++) {
    const m1 = ((c[k] - a[k]) / Math.max(1e-6, c[0] - a[0])) * h, m2 = ((d[k] - b[k]) / Math.max(1e-6, d[0] - b[0])) * h;
    out[k - 1] = (2 * u3 - 3 * u2 + 1) * b[k] + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * c[k] + (u3 - u2) * m2;
  }
  return out;
}

async function inflate(url: string): Promise<Uint8Array> {
  const r = await fetch(url); if (!r.ok) throw new Error(url);
  let buf = new Uint8Array(await r.arrayBuffer());
  if (buf[0] === 0x1f && buf[1] === 0x8b) buf = new Uint8Array(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  return buf;
}
async function bitmap(url: string) {
  const r = await fetch(url); if (!r.ok) throw new Error(url);
  return createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
}

export class World {
  readonly canvas: HTMLCanvasElement;
  readonly renderer: THREE.WebGLRenderer;
  readonly camera = new THREE.PerspectiveCamera(40, 1, 6, 260000);
  ready = false;
  /** Climb position being shown: 0 the valley, 1 the summit, a little beyond in a sprint. */
  t = 0;
  day = false;
  view: View = 'home';
  storm = 0;
  private viewMix = { home: 1, done: 0 };
  private speed = 0; private lastT = 0; private shakeAmt = 0; private flash = 0; private flashCol = new THREE.Color('#fff'); private slipAmt = 0; private stormEase = 0;
  private intro = 1; private introT0 = -1; private introDone: (() => void) | null = null;
  private scene = new THREE.Scene(); private fsScene = new THREE.Scene(); private fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); private quad: THREE.Mesh;
  private U: Record<string, THREE.IUniform> = {};
  private levels: Level[] = []; private heights: Float32Array[] = []; private hN = 0;
  private route: THREE.Vector3[] = [];
  private mats: Record<string, THREE.ShaderMaterial> = {};
  private terrain!: THREE.Mesh; private patches!: THREE.InstancedBufferAttribute; private grid: number; private splitK: number; private bounds = new Map<string, [number, number]>();
  private trees?: THREE.Mesh; private houses?: THREE.Mesh; private birds?: THREE.Mesh; private snow!: THREE.Points; private glow!: THREE.Points;
  private lanterns: Lantern[] = [];
  private rt: Record<string, THREE.WebGLRenderTarget> = {}; private down: THREE.WebGLRenderTarget[] = []; private cloudFlip = 0; private frameN = 0;
  private shadowRT!: THREE.WebGLArrayRenderTarget; private shadowSun = V3(); private shadowQueue: number[] = [];
  private time = 0; private pointer = { x: 0, y: 0, ex: 0, ey: 0 }; private wind = V3(); private prevVP = new THREE.Matrix4(); private hasPrev = false;
  private W = 0; private H = 0; private scale = 1; private slow = 0; private fast = 0; private scaleHold = 0; private fade = 0;
  private pose = new Array(7).fill(0); private look = V3(); private frustum = new THREE.Frustum(); private box = new THREE.Box3(); private m4 = new THREE.Matrix4();
  private wantHi: boolean; private disposed = false;

  constructor(private host: HTMLElement, readonly tier: Tier, private still: boolean) {
    this.renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace; this.renderer.toneMapping = THREE.NoToneMapping; this.renderer.autoClear = false;
    this.renderer.info.autoReset = true;
    this.canvas = this.renderer.domElement; this.canvas.className = 'terrain';
    this.grid = tier === 'high' ? 48 : 32; this.splitK = tier === 'high' ? 2.3 : 1.9; this.wantHi = tier === 'high';
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.fsScene.add(this.quad);
    addEventListener('pointermove', e => { this.pointer.x = e.clientX / innerWidth - 0.5; this.pointer.y = e.clientY / innerHeight - 0.5; }, { passive: true });
  }

  // ------------------------------------------------------------ loading

  async load(): Promise<void> {
    this.makeShared();
    const json = async (f: string) => { const r = await fetch(BASE + f); if (!r.ok) throw new Error(f); return r.json(); };
    const [levels, route] = await Promise.all([json('levels.json'), json('route.json')]);
    this.levels = levels; this.route = route.map((p: number[]) => V3(p[0], p[1], p[2]));
    this.U.uLv.value = this.levels.map(l => V3(l.x, l.z, l.size));
    await this.loadSet('lo');
    this.makeScene(); this.resize(); this.ready = true;
    void this.loadProps().catch(() => { /* the valley is quieter without them */ });
  }
  /** The sharper maps, once the page has settled (computers only). */
  async sharpen() { if (this.wantHi && !this.disposed) { this.wantHi = false; await this.loadSet('hi').catch(() => { /* the light set stays */ }); } }

  private async loadSet(tag: 'lo' | 'hi') {
    const n = this.levels.length, P = tag === 'hi' ? 2048 : 1024, M = tag === 'hi' ? 1024 : 512;
    const files = await Promise.all(this.levels.map((_, i) => Promise.all([inflate(`${BASE}${tag}-h${i}.bin`), fetch(`${BASE}${tag}-c${i}.webp`).then(r => r.blob()), fetch(`${BASE}${tag}-n${i}.webp`).then(r => r.blob())])));
    if (this.disposed) return;
    const all = new Float32Array(M * M * n), hs: Float32Array[] = [];
    this.levels.forEach((L, i) => {
      const raw = files[i][0], q = new Int32Array(M * M), h = all.subarray(i * M * M, (i + 1) * M * M), lo = tag === 'hi' ? L.lo : L.loLo;
      for (let y = 0, k = 0; y < M; y++) for (let x = 0; x < M; x++, k++) {
        const z = raw[k] | (raw[k + M * M] << 8), d = z & 1 ? -((z + 1) >> 1) : z >> 1;
        q[k] = d + (y ? (x ? q[k - M] + q[k - 1] - q[k - M - 1] : q[k - M]) : x ? q[k - 1] : 0); h[k] = lo + q[k] * L.step;
      }
      hs.push(h);
    });
    const ht = new THREE.DataArrayTexture(all, M, M, n); ht.format = THREE.RedFormat; ht.type = THREE.FloatType; ht.internalFormat = 'R32F'; ht.minFilter = ht.magFilter = THREE.NearestFilter; ht.needsUpdate = true;
    const arr = () => { const t = new THREE.WebGLArrayRenderTarget(P, P, n, { depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); t.texture.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy()); return t; };
    const col = arr(), nrm = arr();
    const copy = this.fs(`in vec2 vUv; out vec4 o; uniform sampler2D a,b; void main(){ o=vec4(texture(a,vUv).rgb,1.); }`, { a: { value: null } });
    const pack = this.fs(`in vec2 vUv; out vec4 o; uniform sampler2D a; void main(){ vec2 u=vec2(vUv.x,vUv.y/3.); float e=.5/float(textureSize(a,0).y); u.y=clamp(u.y,e,1./3.-e); o=vec4(texture(a,u).r,texture(a,u+vec2(0.,1./3.)).r,texture(a,u+vec2(0.,2./3.)).r,1.); }`, { a: { value: null } });
    for (let i = 0; i < n; i++) {
      for (const [k, target, mat] of [[1, col, copy], [2, nrm, pack]] as const) {
        const bmp = await createImageBitmap(files[i][k] as Blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
        const t = new THREE.Texture(bmp); t.flipY = false; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true;
        mat.uniforms.a.value = t; target.texture.generateMipmaps = i === n - 1; this.pass(mat, target, i); t.dispose(); bmp.close();
        if (tag === 'hi') await new Promise(r => requestAnimationFrame(r)); // spread the uploads over frames
      }
    }
    copy.dispose(); pack.dispose();
    const old = [this.U.tHgt.value, this.colRT, this.nrmRT];
    this.heights = hs; this.hN = M; this.bounds.clear(); this.colRT = col; this.nrmRT = nrm;
    this.U.tHgt.value = ht; this.U.uHn.value = M; this.U.tCol.value = col.texture; this.U.tNrm.value = nrm.texture;
    old.forEach(o => o?.dispose());
    const S = tag === 'hi' ? 1024 : 512; this.shadowRT?.dispose();
    this.shadowRT = new THREE.WebGLArrayRenderTarget(S, S, n, { depthBuffer: false, format: THREE.RedFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.U.tShd.value = this.shadowRT.texture; this.shadowQueue = [0, 1, 2, 3, 4]; this.shadowSun.set(0, 0, 0);
    if (this.ready) { this.light(); this.flushShadows(5); }
  }
  private colRT: THREE.WebGLArrayRenderTarget | null = null; private nrmRT: THREE.WebGLArrayRenderTarget | null = null;

  private fs(frag: string, extra: Record<string, THREE.IUniform> = {}) {
    return new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: G.QUAD_VS, fragmentShader: frag, uniforms: { ...this.U, ...extra }, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
  }
  private pass(mat: THREE.ShaderMaterial, target: THREE.WebGLRenderTarget | null, layer = 0) {
    this.quad.material = mat; this.renderer.setRenderTarget(target, layer); this.renderer.render(this.fsScene, this.fsCam);
  }

  private makeShared() {
    const u = (v: unknown) => ({ value: v });
    Object.assign(this.U, {
      tSky: u(null), uSun: u(V3(0, 1, 0)), uSunCol: u(V3(1, 1, 1)), uHaze: u(1), uMist: u(1), uMistTop: u(1700), uLv: u([]), tHgt: u(null), uHn: u(512),
      uCam: u(V3()), uGrid: u(this.grid), tCol: u(null), tNrm: u(null), tShd: u(null), tNoise: u(null), tN3: u(null), uSnow: u(2650), uTime: u(0), uNight: u(1), uDetail: u(1),
      uTown: u(V3(6900, 1640, -4900)), uLamp: u(new THREE.Vector4(0, 0, 0, 0)), uPxH: u(900), uAir: u(new THREE.Color()), uLight: u(V3(1, 1, 1)),
    });
    const n2 = new THREE.WebGLRenderTarget(512, 512, { depthBuffer: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 4 });
    this.pass(this.fs(G.NOISE2_FS), n2); this.U.tNoise.value = n2.texture;
    const N = this.tier === 'high' ? 96 : 64; const n3 = new THREE.WebGL3DRenderTarget(N, N, N, { depthBuffer: false });
    Object.assign(n3.texture, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, wrapR: THREE.RepeatWrapping, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    const m3 = this.fs(G.NOISE3_FS, { uZ: u(0) }); for (let i = 0; i < N; i++) { m3.uniforms.uZ.value = (i + 0.5) / N; this.pass(m3, n3, i); }
    this.U.tN3.value = n3.texture;
    this.rt.sky = new THREE.WebGLRenderTarget(128, 96, { type: THREE.HalfFloatType, depthBuffer: false }); this.U.tSky.value = this.rt.sky.texture;
    this.mats.lut = this.fs(G.SKYLUT_FS, { uObs: u(2000) });
    this.mats.shadow = this.fs(G.SHADOW_FS, { uLayer: u(0) });
    this.mats.sky = this.fs(G.SKY_FS, { uInv: u(new THREE.Matrix4()), uStars: u(1), uAurora: u(0), uSpin: u(new THREE.Matrix3()) });
    const cl = { tScene: u(null), tHist: u(null), tHistD: u(null), uInv: this.mats.sky.uniforms.uInv, uPrev: u(new THREE.Matrix4()), uCover: u(0.5), uBase: u(2500), uTop: u(3100), uFrame: u(0), uBlend: u(0), uPlume: u(1), uStorm: u(0), uClear: u(1), uAim: u(V3()), uRes: u(new THREE.Vector2()), uSteps: u(this.tier === 'high' ? 40 : 24) };
    this.mats.cloud = this.fs(G.CLOUD_FS, cl);
    this.mats.comp = this.fs(G.COMP_FS, { tScene: u(null), tCloud: u(null), tCloudD: u(null), uCRes: u(new THREE.Vector2()) });
    this.mats.down = this.fs(G.DOWN_FS, { t: u(null), uPx: u(new THREE.Vector2()), uFirst: u(0) });
    this.mats.up = this.fs(G.UP_FS, { t: u(null), tB: u(null), uPx: u(new THREE.Vector2()), uK: u(1) });
    this.mats.final = this.fs(G.FINAL_FS, { t: u(null), tBloom: u(null), uExp: u(1), uRush: u(0), uFrost: u(0), uFlash: u(0), uFlashCol: u(V3(1, 1, 1)), uDesat: u(0), uFade: u(0), uRes: u(new THREE.Vector2()), uFocus: u(new THREE.Vector2(0.5, 0.5)) });
    this.mats.fxaa = this.fs(G.FXAA_FS, { t: u(null), uPx: u(new THREE.Vector2()) });
  }

  private mat(vs: string, fs: string, opt: THREE.ShaderMaterialParameters = {}, extra: Record<string, THREE.IUniform> = {}) {
    return new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vs, fragmentShader: fs, uniforms: { ...this.U, ...extra }, ...opt });
  }
  /** Light added on top; the distance kept in alpha is left alone. */
  private static ADD: THREE.ShaderMaterialParameters = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };

  private makeScene() {
    const n = this.grid, pos: number[] = [], idx: number[] = [];
    for (let z = 0; z <= n; z++) for (let x = 0; x <= n; x++) pos.push(x, 0, z);
    for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) { const a = z * (n + 1) + x; idx.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); }
    const edge = (at: (i: number) => [number, number]) => { for (let i = 0; i < n; i++) { const b = pos.length / 3, [x0, z0] = at(i), [x1, z1] = at(i + 1); pos.push(x0, 0, z0, x1, 0, z1, x0, 1, z0, x1, 1, z1); idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2, b, b + 2, b + 1, b + 1, b + 2, b + 3); } };
    edge(i => [i, 0]); edge(i => [i, n]); edge(i => [0, i]); edge(i => [n, i]);
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    this.patches = new THREE.InstancedBufferAttribute(new Float32Array(4 * 900), 4); this.patches.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aP', this.patches);
    this.terrain = new THREE.Mesh(g, this.mat(G.TERRAIN_VS, G.TERRAIN_FS)); this.terrain.frustumCulled = false; this.scene.add(this.terrain);

    const sn = this.tier === 'high' ? 5200 : 2200, sp = new Float32Array(sn * 3); for (let i = 0; i < sp.length; i++) sp[i] = Math.random();
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('aAt', new THREE.BufferAttribute(sp, 3));
    this.snow = new THREE.Points(sg, this.mat(G.SNOW_VS, G.SNOW_FS, { ...World.ADD, blendDst: THREE.OneMinusSrcAlphaFactor }, { uWind: { value: this.wind }, uAmt: { value: 0 } })); this.snow.frustumCulled = false; this.snow.renderOrder = 5; this.scene.add(this.snow);

    const gg = new THREE.BufferGeometry(), GM = 200;
    gg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(GM * 3), 3)); gg.setAttribute('aAt', new THREE.BufferAttribute(new Float32Array(GM * 3), 3)); gg.setAttribute('aCol', new THREE.BufferAttribute(new Float32Array(GM * 4), 4)); gg.setAttribute('aSize', new THREE.BufferAttribute(new Float32Array(GM), 1));
    this.glow = new THREE.Points(gg, this.mat(G.GLOW_VS, G.GLOW_FS, { ...World.ADD, depthTest: false })); this.glow.frustumCulled = false; this.glow.renderOrder = 4; this.scene.add(this.glow);

    // Alpine choughs, wheeling on the updraught.
    const bg = new THREE.InstancedBufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, .45, -.55, 0, .1, -.12, 0, -.15, 0, 0, .45, .12, 0, -.15, .55, 0, .1, -.55, 0, .1, -1.25, 0, -.12, -.12, 0, -.15, .55, 0, .1, .12, 0, -.15, 1.25, 0, -.12, -.1, 0, -.1, .1, 0, -.1, 0, 0, -.62], 3));
    const bs = new Float32Array(17 * 4); for (let i = 0; i < bs.length; i++) bs[i] = Math.random(); bg.setAttribute('aB', new THREE.InstancedBufferAttribute(bs, 4)); bg.instanceCount = 17;
    this.birds = new THREE.Mesh(bg, this.mat(G.BIRD_VS, G.BIRD_FS, { side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, transparent: true }, { uFlock: { value: V3() } })); this.birds.frustumCulled = false; this.birds.renderOrder = 3; this.scene.add(this.birds);
  }

  private async loadProps() {
    const f = async (n: string) => { const r = await fetch(BASE + n); if (!r.ok) throw new Error(n); return new Float32Array(await r.arrayBuffer()); };
    const [tr, ho] = await Promise.all([f('trees.bin'), f('houses.bin')]); if (this.disposed) return;
    const inst = (geo: THREE.BufferGeometry, count: number, at: Float32Array, s: Float32Array, c: Float32Array) => { const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; for (const k of ['position', 'normal', 'color']) if (geo.getAttribute(k)) g.setAttribute(k, geo.getAttribute(k)); g.setAttribute('aAt', new THREE.InstancedBufferAttribute(at, 3)); g.setAttribute('aS', new THREE.InstancedBufferAttribute(s, 4)); g.setAttribute('aC', new THREE.InstancedBufferAttribute(c, 3)); g.instanceCount = count; return g; };
    // A spruce: four ragged skirts, unit height.
    const tp: number[] = [], tn: number[] = [], tc: number[] = [];
    const tiers = this.tier === 'high' ? 5 : 3, sides = this.tier === 'high' ? 7 : 5;
    for (let k = 0; k < tiers; k++) {
      const y0 = 0.08 + (k / tiers) * 0.72, y1 = Math.min(1, y0 + 0.42 - k * 0.03), r = 0.21 * (1 - k / tiers) + 0.045;
      for (let i = 0; i < sides; i++) { const j = (q: number) => (((q % sides) * 7 + k * 5) % 4) / 4, a = ((i + k * 0.4) / sides) * 6.2832, b = ((i + 1 + k * 0.4) / sides) * 6.2832, ra = r * (0.8 + j(i) * 0.4), rb = r * (0.8 + j(i + 1) * 0.4); tp.push(Math.cos(b) * rb, y0 - j(i + 1) * 0.04, Math.sin(b) * rb, Math.cos(a) * ra, y0 - j(i) * 0.04, Math.sin(a) * ra, 0, y1, 0); for (const q of [b, a, (a + b) / 2]) tn.push(Math.cos(q) * 0.8, 0.6, Math.sin(q) * 0.8); tc.push(0, 0, 0, 0, 0, 0, 0, 0, 0); }
    }
    const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(tp, 3)); tg.setAttribute('normal', new THREE.Float32BufferAttribute(tn, 3)); tg.setAttribute('color', new THREE.Float32BufferAttribute(tc, 3));
    const nt = Math.min(tr.length / 3, this.tier === 'high' ? 46000 : 9000), ts = new Float32Array(nt * 4), tcol = new Float32Array(nt * 3), at = tr.slice(0, nt * 3);
    const rnd = (i: number) => { const x = Math.sin(i * 127.1) * 43758.5453; return x - Math.floor(x); };
    for (let i = 0; i < nt; i++) { const h = 11 + rnd(i) * 15; ts.set([h * (0.85 + rnd(i + .3) * .5), h, h * (0.85 + rnd(i + .6) * .5), rnd(i + .8) * 6.28], i * 4); const larch = rnd(i + .11) > .8; tcol.set(larch ? [.105, .075, .022] : [.018 + rnd(i + .2) * .014, .040 + rnd(i + .2) * .02, .017], i * 3); at[i * 3 + 1] -= .8; }
    this.trees = new THREE.Mesh(inst(tg, nt, at, ts, tcol), this.mat(G.PROP_VS, G.PROP_FS, { defines: { TREE: 1 }, side: THREE.DoubleSide, vertexColors: true }, { uNear: { value: 0 }, uFar: { value: 9000 } })); this.trees.frustumCulled = false; this.scene.add(this.trees);
    // A chalet: walls and an overhanging gabled roof with snow on it. color.r marks the roof.
    const hp: number[] = [], hn: number[] = [], hc: number[] = [];
    const tri = (roof: number, ...v: number[][]) => { const a = V3(...(v[0] as [number, number, number])), b = V3(...(v[1] as [number, number, number])), c = V3(...(v[2] as [number, number, number])); const nn = b.clone().sub(a).cross(c.clone().sub(a)).normalize(); for (const p of v) { hp.push(...p); hn.push(nn.x, nn.y, nn.z); hc.push(roof, 0, 0); } };
    const qd = (roof: number, a: number[], b: number[], c: number[], d: number[]) => { tri(roof, a, b, c); tri(roof, a, c, d); };
    const e = .5, y = .68, B0 = -.35;
    qd(0, [-e, B0, e], [e, B0, e], [e, y, e], [-e, y, e]); qd(0, [e, B0, -e], [-e, B0, -e], [-e, y, -e], [e, y, -e]); qd(0, [e, B0, e], [e, B0, -e], [e, y, -e], [e, y, e]); qd(0, [-e, B0, -e], [-e, B0, e], [-e, y, e], [-e, y, -e]);
    tri(0, [e, y, e], [e, y, -e], [e, 1.02, 0]); tri(0, [-e, y, -e], [-e, y, e], [-e, 1.02, 0]);
    const o = .58; qd(1, [-o, y - .05, o], [o, y - .05, o], [o, 1.09, 0], [-o, 1.09, 0]); qd(1, [o, y - .05, -o], [-o, y - .05, -o], [-o, 1.09, 0], [o, 1.09, 0]);
    const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(hp, 3)); hg.setAttribute('normal', new THREE.Float32BufferAttribute(hn, 3)); hg.setAttribute('color', new THREE.Float32BufferAttribute(hc, 3));
    const nh = ho.length / 7, ha = new Float32Array(nh * 3), hs = new Float32Array(nh * 4), hcol = new Float32Array(nh * 3);
    for (let i = 0; i < nh; i++) { const [x, yy, z, w, d, hh, a] = ho.subarray(i * 7, i * 7 + 7); ha.set([x, yy, z], i * 3); hs.set([w, hh * 1.25, d, a], i * 4); const k = rnd(i + .7); hcol.set(k > .72 ? [.42, .38, .33] : [.12 + k * .08, .062 + k * .045, .032 + k * .02], i * 3); }
    this.houses = new THREE.Mesh(inst(hg, nh, ha, hs, hcol), this.mat(G.PROP_VS, G.PROP_FS, { side: THREE.DoubleSide, vertexColors: true }, { uNear: { value: 0 }, uFar: { value: 1 } })); this.houses.frustumCulled = false; this.scene.add(this.houses);
    this.townLights = Array.from({ length: 170 }, (_, k) => { const i = Math.floor(rnd(k + 5) * nh) * 7; return V3(ho[i], ho[i + 1] + 7, ho[i + 2]); });
  }
  private townLights: THREE.Vector3[] = [];

  // ------------------------------------------------------------ the land, on the CPU side

  height(x: number, z: number): number {
    for (let l = 0; l < this.levels.length; l++) {
      const L = this.levels[l], M = this.hN, u = ((x - L.x) / L.size + 0.5) * M - 0.5, v = ((z - L.z) / L.size + 0.5) * M - 0.5; if (u < 0 || v < 0 || u >= M - 1 || v >= M - 1) continue;
      const i = u | 0, j = v | 0, f = u - i, g = v - j, h = this.heights[l], k = j * M + i; return lerp(lerp(h[k], h[k + 1], f), lerp(h[k + M], h[k + M + 1], f), g);
    }
    return 0;
  }
  /** The spot on the route at climb position t (0 the valley, 1 the summit). */
  routeAt(t: number): THREE.Vector3 {
    const y = lerp(VALLEY, SUMMIT, clamp(t)); const R = this.route; for (let i = 1; i < R.length; i++) if (R[i].y >= y) { const a = R[i - 1], b = R[i]; return a.clone().lerp(b, clamp((y - a.y) / Math.max(.01, b.y - a.y))); }
    return R[R.length - 1].clone();
  }
  /** Where a height on the climb sits on the peak itself: the lights go up the ridge you're facing, from its foot at 0 m to the top at 7,000 m. */
  private lightAt(t: number) { return this.routeAt(.56 + .44 * clamp(t)); }
  private nodeBounds(x: number, z: number, s: number): [number, number] {
    const k = `${x},${z},${s}`; let b = this.bounds.get(k);
    if (!b) { let lo = 9e9, hi = -9e9; for (let j = 0; j <= 6; j++) for (let i = 0; i <= 6; i++) { const h = this.height(x + (s * i) / 6, z + (s * j) / 6); if (h < lo) lo = h; if (h > hi) hi = h; } const p = Math.min(500, s * 0.22); b = [lo - p - s * .06, hi + p]; this.bounds.set(k, b); }
    return b;
  }
  private select() {
    const c = this.camera.position, A = this.patches.array as Float32Array; let n = 0; const K = this.splitK, leaf = 160;
    const go = (x: number, z: number, s: number) => {
      const [lo, hi] = this.nodeBounds(x, z, s); const dx = Math.max(x - c.x, 0, c.x - x - s), dz = Math.max(z - c.z, 0, c.z - z - s), dy = Math.max(lo - c.y, 0, c.y - hi), d = Math.hypot(dx, dy, dz);
      const far = Math.hypot(dx + s, dz + s); this.box.min.set(x, lo - far * far * 7.8e-8, z); this.box.max.set(x + s, hi, z + s); if (!this.frustum.intersectsBox(this.box)) return;
      if (s > leaf && d < s * K) { const q = s / 2; go(x, z, q); go(x + q, z, q); go(x, z + q, q); go(x + q, z + q, q); return; }
      if (n < 900) { A[n * 4] = x; A[n * 4 + 1] = z; A[n * 4 + 2] = s; A[n * 4 + 3] = 2 * s * K; n++; }
    };
    const L = this.levels[4], R = L.size / 2; go(L.x - R, L.z - R, L.size);
    this.patches.needsUpdate = true; (this.terrain.geometry as THREE.InstancedBufferGeometry).instanceCount = n;
  }

  // ------------------------------------------------------------ light

  private sunT(h: number, s: THREE.Vector3): [number, number, number] {
    const RG = 6360e3, r = RG + h, b = r * s.y, D = b * b - r * r + 6460e3 ** 2, L = -b + Math.sqrt(D), q = [0, 0, 0]; const N = 24;
    for (let i = 0; i < N; i++) { const t = (L * (i + .5)) / N, y = Math.hypot(r + s.y * t, Math.hypot(s.x, s.z) * t) - RG; q[0] += (Math.exp(-y / 8e3) * L) / N; q[1] += (Math.exp(-y / 1.2e3) * L) / N; q[2] += (Math.max(0, 1 - Math.abs(y - 25e3) / 15e3) * L) / N; }
    return [5.802, 13.558, 33.1].map((c, i) => Math.exp(-(c * q[0] + 4.44 * q[1] + [.65, 1.881, .085][i] * q[2]) * 1e-6)) as [number, number, number];
  }
  private light() {
    // Dawn climb: headlamps in the valley, first light on the summit, full morning on top.
    // Day climb: clear, high sun all the way.
    const home = this.viewMix.home, t = lerp(this.t, .1, home * (1 - .0)); const D = this.day;
    const el = D ? keyed([[0, 34], [1, 46]], t) : keyed([[0, .7], [.12, 1.5], [.3, 5], [.5, 11], [.75, 19], [1, 27], [1.35, 32]], t), az = D ? keyed([[0, 118], [1, 150]], t) : keyed([[0, 96], [.3, 101], [.6, 112], [1, 138]], t);
    const e = el * Math.PI / 180, a = az * Math.PI / 180, S = this.U.uSun.value as THREE.Vector3; S.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e));
    const T = this.sunT(3600, S), k = 20 / Math.PI * 1.15; (this.U.uSunCol.value as THREE.Vector3).set(T[0] * k, T[1] * k, T[2] * k * 1.02).multiplyScalar(1 - this.stormEase * .75);
    this.mats.lut.uniforms.uObs.value = keyed([[0, 1500], [.4, 3200], [.7, 7500], [1, 13500], [1.35, 24000]], this.t * (1 - home) + home * .1);
    const night = D ? 0 : keyed([[0, 1], [.15, .8], [.4, .15], [.6, 0]], t); this.U.uNight.value = night;
    this.mats.sky.uniforms.uStars.value = D ? keyed([[.8, 0], [1, .35], [1.35, 1]], t) : keyed([[0, 1], [.25, .5], [.45, .12], [.7, .3], [1, .8], [1.35, 1.2]], t);
    this.mats.sky.uniforms.uAurora.value = 0;
    this.U.uHaze.value = keyed([[0, 1.15], [.5, .85], [1, .6]], t) + this.stormEase * 2; this.U.uMist.value = (D ? .45 : 1.3) * keyed([[0, 1], [.3, 1.2]], t) + this.stormEase * 3; this.U.uMistTop.value = 1660 + this.stormEase * 1500;
    this.exposure = D ? keyed([[0, .30], [.5, .27], [1, .25]], t) : keyed([[0, 1.75], [.12, 1.02], [.3, .50], [.5, .36], [.75, .29], [1, .26]], t);
    const cu = this.mats.cloud.uniforms; cu.uCover.value = (D ? keyed([[0, .47], [.4, .55], [1, .6]], t) : keyed([[0, .49], [.2, .56], [.34, .65], [.5, .67], [1, .69]], this.t) + (.655 - keyed([[0, .49], [.2, .56], [.34, .65], [.5, .67], [1, .69]], this.t)) * home) + this.stormEase * .22;
    const drop = Math.max(home, smooth(.17, .34, this.t)); cu.uBase.value = lerp(2720, 2060, drop); cu.uTop.value = cu.uBase.value + lerp(720, 860, drop) + this.stormEase * 500; cu.uClear.value = clamp(1 - this.speed * 4) * (1 - this.stormEase * .8) * lerp(1 - smooth(.55, .8, this.t), .7, home); cu.uPlume.value = (this.tier === 'high' ? 1 : 0) * keyed([[0, .8], [.6, 1], [.9, .6], [1, .15]], t); cu.uStorm.value = this.stormEase;
    (this.U.uLight.value as THREE.Vector3).set(T[0], T[1], T[2]).multiplyScalar(.55 / this.exposure * .5).addScalar(.10 / this.exposure * .5);
    if (S.angleTo(this.shadowSun) > .0035) { this.shadowSun.copy(S); for (const l of [0, 1, 2, 3, 4]) if (!this.shadowQueue.includes(l)) this.shadowQueue.push(l); }
  }
  private exposure = 1;
  private flushShadows(max: number) { while (max-- > 0 && this.shadowQueue.length) { const l = this.shadowQueue.shift()!; this.mats.shadow.uniforms.uLayer.value = l; this.pass(this.mats.shadow, this.shadowRT, l); } }

  // ------------------------------------------------------------ outside calls

  setView(v: View) { this.view = v; }
  setLanterns(l: Lantern[]) { this.lanterns = l; }
  /** A good answer: light spills across the scene, stronger the rarer it was. */
  surge(level: number, color: string) { this.flashCol.set(color); this.flash = .25 + level * .28; this.shakeAmt = Math.max(this.shakeAmt, .1 + level * .12); }
  /** A wrong answer: the footing goes. */
  slip() { this.slipAmt = 1; this.shakeAmt = 1; }
  playIntro(): Promise<void> { this.intro = 0; this.introT0 = -1; return new Promise(r => { this.introDone = r; }); }
  skipIntro() { this.intro = 1; }
  /** Where a point on the route lands on the page, in CSS pixels. */
  project(p: THREE.Vector3) { const v = p.clone().project(this.camera); return { x: (v.x + 1) / 2 * this.W, y: (1 - v.y) / 2 * this.H, ok: v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1 }; }

  /** A still of this view at any size (for the postcard). */
  capture(w: number, h: number): HTMLCanvasElement {
    const f = this.fade, s = this.shakeAmt; this.shakeAmt = this.flash = 0; this.fade = 1; this.resize(w, h); for (let i = 0; i < 16; i++) this.render(.016);
    const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d')!.drawImage(this.canvas, 0, 0, w, h); this.fade = f; this.shakeAmt = s; this.resize(); this.render(.016); return c;
  }

  resize(fw = 0, fh = 0) {
    const w = fw || this.host.clientWidth || innerWidth, h = fh || this.host.clientHeight || innerHeight; this.W = w; this.H = h;
    const cap = this.tier === 'high' ? 2.6e6 : 0.95e6; const dpr = fw ? 1 : Math.min(devicePixelRatio || 1, this.tier === 'high' ? 1.6 : 1.5, Math.sqrt(cap / (w * h))) * this.scale; const W = Math.max(2, Math.round(w * dpr)), H = Math.max(2, Math.round(h * dpr));
    this.renderer.setPixelRatio(1); this.renderer.setSize(W, H, false);
    const mk = (W: number, H: number, o: THREE.RenderTargetOptions = {}) => new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o });
    for (const k of ['hdr', 'comp', 'ldr', 'cl0', 'cl1']) this.rt[k]?.dispose(); this.down.forEach(d => d.dispose());
    const depth = new THREE.DepthTexture(W, H); depth.type = THREE.FloatType;
    this.rt.hdr = mk(W, H, { depthBuffer: true, depthTexture: depth }); this.rt.comp = mk(W, H); this.rt.ldr = mk(W, H, { type: THREE.UnsignedByteType });
    const q = this.tier === 'high' ? .5 : .4, cw = Math.round(W * q), ch = Math.round(H * q); for (const k of ['cl0', 'cl1']) this.rt[k] = mk(cw, ch, { count: 2 });
    this.down = []; for (let i = 0, a = W, b = H; i < 6; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.down.push(mk(a, b)); }
    this.mats.cloud.uniforms.uRes.value.set(cw, ch); this.mats.comp.uniforms.uCRes.value.set(cw, ch); this.mats.final.uniforms.uRes.value.set(W, H); this.mats.fxaa.uniforms.uPx.value.set(1 / W, 1 / H); this.U.uPxH.value = H; this.hasPrev = false;
  }

  /** Lower the resolution when frames run late, and raise it again when there's room. */
  private adapt(dt: number) {
    if (dt > .2 || this.time < 3) return; this.scaleHold -= dt; this.slow = lerp(this.slow, dt > .0215 ? 1 : 0, .05); this.fast = lerp(this.fast, dt < .0185 ? 1 : 0, .02);
    if (this.scaleHold > 0) return;
    if (this.slow > .55 && this.scale > .62) { this.scale = Math.max(.62, this.scale * .84); this.scaleHold = 2; this.slow = 0; this.climbCost++; this.resize(); }
    else if (this.fast > .97 && this.scale < 1 && this.climbCost < 4) { this.scale = Math.min(1, this.scale * 1.12); this.scaleHold = 8; this.fast = 0; this.resize(); }
  }
  private climbCost = 0;

  // ------------------------------------------------------------ one frame

  render(dt: number) {
    if (!this.ready) return;
    this.adapt(dt); dt = Math.min(dt, .05); const R = this.renderer, s = this.still ? 0 : 1; this.time += dt * s; this.frameN++;
    if (this.introT0 < 0) this.introT0 = this.time; if (this.intro < 1) { this.intro = clamp(this.intro + dt / 4.2); if (this.intro >= 1) { this.introDone?.(); this.introDone = null; } }
    this.fade = clamp(this.fade + dt * 1.2 + (this.still ? 1 : 0));
    const ez = 1 - Math.exp(-dt * 1.9); this.viewMix.home = this.still ? +(this.view === 'home') : lerp(this.viewMix.home, +(this.view === 'home'), ez); this.viewMix.done = this.still ? +(this.view === 'done') : lerp(this.viewMix.done, +(this.view === 'done'), ez);
    this.stormEase = lerp(this.stormEase, this.storm, 1 - Math.exp(-dt * (this.storm > this.stormEase ? .55 : 2.4)));
    const v = Math.abs(this.t - this.lastT) / Math.max(dt, .001); this.lastT = this.t; this.speed = lerp(this.speed, clamp(v * 5.5), 1 - Math.exp(-dt * 9));
    this.shakeAmt *= Math.exp(-dt * 2.6); this.flash *= Math.exp(-dt * 2.1); this.slipAmt *= Math.exp(-dt * 1.7);

    this.placeCamera(dt); const cam = this.camera, c = cam.position; (this.U.uCam.value as THREE.Vector3).copy(c); this.U.uTime.value = this.time; (this.mats.cloud.uniforms.uAim.value as THREE.Vector3).set(0, 4050, 0).sub(c).normalize();
    this.light(); R.setRenderTarget(null); this.pass(this.mats.lut, this.rt.sky); this.flushShadows(this.frameN < 3 ? 5 : 1);
    cam.updateMatrixWorld(); const vp = this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).clone(); this.frustum.setFromProjectionMatrix(vp); this.select();
    const ic = this.mats.sky.uniforms.uInv.value as THREE.Matrix4; ic.copy(vp).invert();
    (this.mats.sky.uniforms.uSpin.value as THREE.Matrix3).setFromMatrix4(new THREE.Matrix4().makeRotationAxis(V3(0, .72, -.69).normalize(), this.time * .0025 + 1.2));

    // What's worth drawing from here.
    const low = c.y < 3300; if (this.trees) this.trees.visible = low; if (this.houses) this.houses.visible = c.y < 3600;
    const wind = keyed([[0, 1.5], [.4, 5], [.8, 13], [1, 9]], this.t) + this.stormEase * 26 + this.speed * 20; this.wind.x += wind * dt * s; this.wind.z += wind * .35 * dt * s; this.wind.y -= (1.2 + this.speed * 26) * dt * s;
    const snowAmt = clamp(keyed([[0, .0], [.2, .05], [.4, .35], [.8, .6], [1, .22], [1.2, 0]], this.t * (1 - this.viewMix.home) + this.viewMix.home * .22) + this.stormEase + this.speed * .3); (this.snow.material as THREE.ShaderMaterial).uniforms.uAmt.value = snowAmt; this.snow.visible = snowAmt > .01;
    const br = keyed([[0, 0], [.1, 1], [.72, 1], [.8, 0]], this.t); if (this.birds) { this.birds.visible = br > .5 && this.stormEase < .5; const f = V3().subVectors(this.look, c).normalize(); ((this.birds.material as THREE.ShaderMaterial).uniforms.uFlock.value as THREE.Vector3).lerp(c.clone().addScaledVector(f, 620).add(V3(0, 40, 0)), this.frameN < 5 ? 1 : .01); }
    this.placeGlows();

    // Land and sky, then cloud, then glow, then the grade.
    R.setRenderTarget(this.rt.hdr); R.clear(true, true, false); this.quad.material = this.mats.sky; R.render(this.fsScene, this.fsCam); R.render(this.scene, cam);
    const cu = this.mats.cloud.uniforms, A = this.rt[`cl${this.cloudFlip}`], B = this.rt[`cl${1 - this.cloudFlip}`]; this.cloudFlip = 1 - this.cloudFlip;
    cu.tScene.value = this.rt.hdr.texture; cu.tHist.value = A.textures[0]; cu.tHistD.value = A.textures[1]; cu.uPrev.value.copy(this.prevVP); cu.uFrame.value = this.frameN % 64; cu.uBlend.value = this.hasPrev ? (this.speed > .3 ? .78 : .9) : 0; this.pass(this.mats.cloud, B); this.prevVP.copy(vp); this.hasPrev = true;
    const co = this.mats.comp.uniforms; co.tScene.value = this.rt.hdr.texture; co.tCloud.value = B.textures[0]; co.tCloudD.value = B.textures[1]; this.pass(this.mats.comp, this.rt.comp);
    const d = this.mats.down.uniforms; let src: THREE.WebGLRenderTarget = this.rt.comp; this.down.forEach((t, i) => { d.t.value = src.texture; d.uPx.value.set(1 / src.width, 1 / src.height); d.uFirst.value = i ? 0 : 1.1 / this.exposure; this.pass(this.mats.down, t); src = t; });
    // Coming back up needs somewhere to write: each size has the one below it added in.
    const u = this.mats.up; for (let i = this.down.length - 1; i > 0; i--) { u.uniforms.t.value = this.down[i].texture; u.uniforms.uPx.value.set(1 / this.down[i].width, 1 / this.down[i].height); u.blending = THREE.CustomBlending; u.blendSrc = THREE.OneFactor; u.blendDst = THREE.OneFactor; u.uniforms.tB.value = this.black; u.uniforms.uK.value = .9; this.pass(u, this.down[i - 1]); }
    const f = this.mats.final.uniforms; f.t.value = this.rt.comp.texture; f.tBloom.value = this.down[0].texture; f.uExp.value = this.exposure * (1 + this.flash * .25); f.uRush.value = this.still ? 0 : this.speed; const alt = this.t * (1 - this.viewMix.home); f.uFrost.value = clamp(smooth(.68, 1, alt) * .30 * (1 - smooth(1, 1.15, alt)) + this.stormEase * .75 + this.slipAmt * .35); f.uFlash.value = this.flash / this.exposure * .8; f.uFlashCol.value.set(this.flashCol.r, this.flashCol.g, this.flashCol.b); f.uDesat.value = this.stormEase * .45 + this.slipAmt * .35; f.uFade.value = smooth(0, 1, this.fade);
    const fo = this.project(this.look.clone()); f.uFocus.value.set(clamp(fo.x / this.W), clamp(1 - fo.y / this.H)); this.pass(this.mats.final, this.rt.ldr);
    this.mats.fxaa.uniforms.t.value = this.rt.ldr.texture; this.pass(this.mats.fxaa, null);
  }
  private black = (() => { const t = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); t.needsUpdate = true; return t; })();

  private placeCamera(dt: number) {
    const p = pathAt(this.t, this.pose), h = this.viewMix.home, d = this.viewMix.done, cam = this.camera, port = this.W / this.H < .85;
    for (let i = 0; i < 7; i++) p[i] = lerp(p[i], HOME[i], h);
    // Reading the summit report: drift back to take in the climb.
    if (d > .001) { const far = lerp(1, 1.5, d * (1 - smooth(.95, 1.2, this.t))); p[0] *= far; p[2] *= far; p[1] = lerp(p[1], p[1] + 160, d); }
    const q = 1 - (1 - this.intro) ** 3; if (this.intro < 1 || h > .01) { p[0] += (1 - q) * 2100 * h; p[2] -= (1 - q) * 900 * h; p[1] -= (1 - q) * 420 * h; }
    const e = this.pointer; e.ex = lerp(e.ex, e.x, 1 - Math.exp(-dt * 2.4)); e.ey = lerp(e.ey, e.y, 1 - Math.exp(-dt * 2.4));
    const dist = Math.hypot(p[0], p[2]), amp = this.still ? 0 : clamp(dist / 4000, .12, 1), T = this.time;
    const a = Math.sin(T * .043) * .035 + e.ex * .05, ca = Math.cos(a), sa = Math.sin(a); const x = p[0] * ca - p[2] * sa, z = p[0] * sa + p[2] * ca;
    cam.position.set(x, p[1] + Math.sin(T * .061) * 26 * amp - e.ey * 70 * amp - this.slipAmt * 34 * amp, z);
    cam.position.y = Math.max(cam.position.y, this.height(x, z) + 70);
    this.look.set(p[3], p[4], p[5]); cam.up.set(Math.sin(this.speed * .04 + this.slipAmt * .07 * Math.sin(T * 9)), 1, 0); cam.lookAt(this.look);
    const k = this.still ? 0 : (this.shakeAmt * .006 + this.speed * .0022 + this.stormEase * .0016); cam.rotateX(Math.sin(T * 23) * k + Math.sin(T * 37) * k * .5); cam.rotateY(Math.sin(T * 19 + 2) * k);
    cam.fov = (p[6] + this.speed * 7) * (port ? 1.28 : 1); cam.aspect = this.W / this.H;
    // Shift the picture so the mountain sits clear of the words.
    const sx = port ? 0 : lerp(lerp(.24, .20, h), .27, d), sy = port ? lerp(lerp(-.15, .16, h), -.02, d) : lerp(-.02, .03, h); cam.setViewOffset(this.W, this.H, -sx * this.W, sy * this.H, this.W, this.H); cam.updateProjectionMatrix();
  }

  private placeGlows() {
    const g = this.glow.geometry, at = g.getAttribute('aAt') as THREE.BufferAttribute, col = g.getAttribute('aCol') as THREE.BufferAttribute, sz = g.getAttribute('aSize') as THREE.BufferAttribute; let n = 0; const c = new THREE.Color(), E = .8 / this.exposure;
    const put = (p: THREE.Vector3, r: number, gg: number, b: number, a: number, s: number) => { if (n >= 199) return; at.setXYZ(n, p.x, p.y, p.z); col.setXYZW(n, r, gg, b, a); sz.setX(n, s); n++; };
    const home = this.viewMix.home, T = this.time;
    // On the title screen a string of headlamps works its way up the ridge.
    if (home > .02 && !this.day) for (let i = 0; i < 26; i++) { const t = .30 + ((i / 26 + T * .0011) % 1) * .70, p = this.routeAt(t); p.y += 4; put(p, 1, .74, .42, E * home * .55 * smooth(0, .06, t - .3) * smooth(.12 + i / 40, .3 + i / 40, this.intro) * (.75 + .25 * Math.sin(T * 1.7 + i * 5)), 66); }
    if (this.U.uNight.value > .02) for (const p of this.townLights) put(p, 1, .56, .22, E * 1.5 * this.U.uNight.value, 46);
    if (home < .98) {
      const near = clamp(this.camera.position.distanceTo(this.lightAt(this.t)) / 2600, .22, 1);
      for (const l of this.lanterns) { c.set(l.color); const p = this.lightAt(l.t); p.y += 7; const m = Math.max(c.r, c.g, c.b, .01); put(p, (c.r / m) ** 1.7, (c.g / m) ** 1.7, (c.b / m) ** 1.7, E * 1.5 * (1 - home), Math.max(78 * near, this.camera.position.distanceTo(p) * .046)); }
      const me = this.lightAt(this.t); me.y += 6; const pl = .8 + .2 * Math.sin(T * 3.2); put(me, 1, .80, .55, E * 2.2 * (1 - home) * pl, Math.max(105 * near, this.camera.position.distanceTo(me) * .05)); (this.U.uLamp.value as THREE.Vector4).set(me.x, me.y, me.z, 1.6 * this.U.uNight.value * (1 - home) * .8 / 1);
    } else (this.U.uLamp.value as THREE.Vector4).w = 0;
    for (const k of [at, col, sz]) k.needsUpdate = true; g.setDrawRange(0, n);
  }

  dispose() { this.disposed = true; this.renderer.dispose(); }
}
