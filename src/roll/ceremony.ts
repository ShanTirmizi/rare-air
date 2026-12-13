// The podium ceremony: the top three stand on a podium past the finish, the
// camera circles, confetti in their flags' colours, and fireworks after dark.
import * as THREE from 'three';

/** A number painted on the podium's front. */
function numberTexture(n: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const g = c.getContext('2d')!;
  const grd = g.createLinearGradient(0, 0, 0, 256);
  grd.addColorStop(0, '#fbfbfd'); grd.addColorStop(1, '#dfe3ea');
  g.fillStyle = grd; g.fillRect(0, 0, 256, 256);
  g.fillStyle = n === 1 ? '#c89b1e' : n === 2 ? '#8d96a3' : '#a8673a';
  g.font = '900 170px "Archivo Variable", "Inter Tight", system-ui, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(String(n), 128, 140);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** A few strong colours from a flag, for the confetti. */
export function flagColours(tex: THREE.Texture | null): THREE.Color[] {
  const img = tex?.image as (CanvasImageSource & { width: number; height: number }) | undefined;
  if (!img || !img.width) return [];
  const c = document.createElement('canvas');
  c.width = 12; c.height = 8;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(img, 0, 0, 12, 8);
  const d = g.getImageData(0, 0, 12, 8).data;
  const out: THREE.Color[] = [];
  for (let i = 0; i < d.length; i += 4 * 5) {
    const col = new THREE.Color(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255).convertSRGBToLinear();
    if (!out.some(o => Math.abs(o.r - col.r) + Math.abs(o.g - col.g) + Math.abs(o.b - col.b) < 0.25)) out.push(col);
  }
  return out.slice(0, 4);
}

/** Paper confetti: little tumbling rectangles that flutter down. */
export class Confetti {
  readonly mesh: THREE.InstancedMesh;
  private n: number;
  private p: Float32Array; private v: Float32Array; private r: Float32Array; private w: Float32Array; private life: Float32Array;
  private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(); private s = new THREE.Vector3(1, 1, 1); private t = new THREE.Vector3();
  private next = 0;

  constructor(n = 900) {
    this.n = n;
    const geo = new THREE.PlaneGeometry(0.07, 0.11);
    const mat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.5, metalness: 0.15 });
    this.mesh = new THREE.InstancedMesh(geo, mat, n);
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.p = new Float32Array(n * 3); this.v = new Float32Array(n * 3); this.r = new Float32Array(n * 3);
    this.w = new Float32Array(n * 3); this.life = new Float32Array(n);
    const white = new THREE.Color(1, 1, 1);
    for (let i = 0; i < n; i++) { this.mesh.setColorAt(i, white); this.hide(i); }
    this.mesh.count = n;
  }

  private hide(i: number) {
    this.m.makeScale(0, 0, 0);
    this.mesh.setMatrixAt(i, this.m);
  }

  /** A cannon blast from (x, y, z) in world space, aimed up. */
  blast(x: number, y: number, z: number, colours: THREE.Color[], count = 220, spread = 1) {
    for (let k = 0; k < count; k++) {
      const i = this.next;
      this.next = (this.next + 1) % this.n;
      this.p.set([x + (Math.random() - 0.5) * 0.4, y, z + (Math.random() - 0.5) * 0.4], i * 3);
      const a = Math.random() * Math.PI * 2, sp = (1.5 + Math.random() * 3) * spread;
      this.v.set([Math.cos(a) * sp, 6 + Math.random() * 6, Math.sin(a) * sp], i * 3);
      this.r.set([Math.random() * 6, Math.random() * 6, Math.random() * 6], i * 3);
      this.w.set([(Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14], i * 3);
      this.life[i] = 5 + Math.random() * 3;
      this.mesh.setColorAt(i, colours[Math.floor(Math.random() * colours.length)]);
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  update(dt: number, time: number) {
    let any = false;
    for (let i = 0; i < this.n; i++) {
      if (this.life[i] <= 0) continue;
      any = true;
      this.life[i] -= dt;
      if (this.life[i] <= 0) { this.hide(i); continue; }
      const j = i * 3;
      // Paper: heavy drag, so it floats down and drifts in the breeze.
      const drag = Math.exp(-2.4 * dt);
      this.v[j] = this.v[j] * drag + Math.sin(time * 1.3 + i) * 0.6 * dt;
      this.v[j + 1] = Math.max(-1.1, this.v[j + 1] * drag - 9.8 * dt * 0.6);
      this.v[j + 2] = this.v[j + 2] * drag + Math.cos(time * 1.1 + i * 0.7) * 0.6 * dt;
      for (let a = 0; a < 3; a++) { this.p[j + a] += this.v[j + a] * dt; this.r[j + a] += this.w[j + a] * dt; }
      const fade = Math.min(1, this.life[i] / 0.8);
      this.e.set(this.r[j], this.r[j + 1], this.r[j + 2]);
      this.q.setFromEuler(this.e);
      this.s.setScalar(fade);
      this.t.set(this.p[j], this.p[j + 1], this.p[j + 2]);
      this.m.compose(this.t, this.q, this.s);
      this.mesh.setMatrixAt(i, this.m);
    }
    if (any) this.mesh.instanceMatrix.needsUpdate = true;
  }

  clear() { this.life.fill(0); for (let i = 0; i < this.n; i++) this.hide(i); this.mesh.instanceMatrix.needsUpdate = true; }
}

/** Fireworks: a rocket trail, then a sphere of glowing sparks that droop and fade. */
export class Fireworks {
  readonly points: THREE.Points;
  private n: number;
  private p: Float32Array; private v: Float32Array; private c: Float32Array; private life: Float32Array; private max: Float32Array; private size: Float32Array;
  private geo = new THREE.BufferGeometry();
  private rockets: { p: THREE.Vector3; v: THREE.Vector3; fuse: number; col: THREE.Color }[] = [];
  private next = 0;

  constructor(n = 3000) {
    this.n = n;
    this.p = new Float32Array(n * 3); this.v = new Float32Array(n * 3); this.c = new Float32Array(n * 3);
    this.life = new Float32Array(n); this.max = new Float32Array(n).fill(1); this.size = new Float32Array(n);
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('color', new THREE.BufferAttribute(this.c, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('size', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { scale: { value: 600 } },
      vertexShader: `attribute float size; attribute vec3 color; varying vec3 vC; uniform float scale;
        void main() { vC = color; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = size * scale / -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec3 vC; void main() { vec2 c = gl_PointCoord - 0.5; float r = dot(c, c); if (r > 0.25) discard; gl_FragColor = vec4(vC * (1.0 - r * 4.0), 1.0); }`,
    });
    this.points = new THREE.Points(this.geo, mat);
    this.points.frustumCulled = false;
  }

  set scale(v: number) { (this.points.material as THREE.ShaderMaterial).uniforms.scale.value = v; }

  private spark(p: THREE.Vector3, v: THREE.Vector3, col: THREE.Color, life: number, size: number) {
    const i = this.next;
    this.next = (this.next + 1) % this.n;
    this.p.set([p.x, p.y, p.z], i * 3);
    this.v.set([v.x, v.y, v.z], i * 3);
    this.c.set([col.r, col.g, col.b], i * 3);
    this.life[i] = this.max[i] = life;
    this.size[i] = size;
  }

  launch(from: THREE.Vector3, col: THREE.Color) {
    this.idle = false;
    this.rockets.push({
      p: from.clone(),
      v: new THREE.Vector3((Math.random() - 0.5) * 3, 12 + Math.random() * 4, (Math.random() - 0.5) * 3),
      fuse: 0.8 + Math.random() * 0.4,
      col,
    });
  }

  private idle = false;
  update(dt: number) {
    // Nothing in the air: skip the work and the upload.
    if (this.rockets.length === 0 && this.idle) return;
    const tmp = new THREE.Vector3(), white = new THREE.Color(1, 0.85, 0.6);
    for (const r of this.rockets) {
      r.fuse -= dt;
      r.v.y -= 9.8 * dt;
      r.p.addScaledVector(r.v, dt);
      this.spark(r.p, tmp.set((Math.random() - 0.5) * 0.6, -1, (Math.random() - 0.5) * 0.6), white, 0.35, 0.18);
      if (r.fuse <= 0) {
        // Burst: an even sphere of sparks, bright enough to bloom.
        const hdr = r.col.clone().multiplyScalar(4);
        for (let k = 0; k < 160; k++) {
          const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, rr = Math.sqrt(1 - u * u);
          const sp = 7 + Math.random() * 1.5;
          this.spark(r.p, tmp.set(rr * Math.cos(a) * sp, u * sp, rr * Math.sin(a) * sp), hdr, 1.6 + Math.random() * 0.8, 0.22);
        }
      }
    }
    this.rockets = this.rockets.filter(r => r.fuse > 0);
    for (let i = 0; i < this.n; i++) {
      if (this.life[i] <= 0) { this.size[i] = 0; continue; }
      this.life[i] -= dt;
      const j = i * 3, drag = Math.exp(-1.6 * dt);
      this.v[j] *= drag; this.v[j + 1] = this.v[j + 1] * drag - 3.5 * dt; this.v[j + 2] *= drag;
      for (let a = 0; a < 3; a++) this.p[j + a] += this.v[j + a] * dt;
      const k = Math.max(0, this.life[i] / this.max[i]);
      // Fade, with a little crackle near the end.
      const fl = k < 0.3 ? (Math.random() < 0.5 ? 0.3 : 1) : 1;
      for (let a = 0; a < 3; a++) this.c[j + a] *= 1 - (1 - Math.pow(k, 0.08)) * 0.5 * fl;
      if (k <= 0) this.size[i] = 0;
    }
    for (const n of ['position', 'color', 'size']) (this.geo.getAttribute(n) as THREE.BufferAttribute).needsUpdate = true;
    this.idle = this.rockets.length === 0 && !this.life.some(l => l > 0);
  }

  get busy() { return this.rockets.length > 0 || this.life.some(l => l > 0); }
  clear() { this.rockets = []; this.life.fill(0); this.size.fill(0); (this.geo.getAttribute('size') as THREE.BufferAttribute).needsUpdate = true; this.idle = true; }
}

/** The podium itself, built in world-upright space (the caller places it on the hill). */
export function buildPodium(): { group: THREE.Group; tops: THREE.Vector3[] } {
  const group = new THREE.Group();
  const white = new THREE.MeshPhysicalMaterial({ color: 0xd9dde4, roughness: 0.4, clearcoat: 0.5, clearcoatRoughness: 0.25 });
  const trim = [0xd4a62a, 0xa9b1bc, 0xb8784a];
  // 2nd on the left, 1st in the middle, 3rd on the right (as the camera sees it).
  const spec = [{ n: 2, x: -1.75, h: 0.95 }, { n: 1, x: 0, h: 1.35 }, { n: 3, x: 1.75, h: 0.7 }];
  const tops: THREE.Vector3[] = [];
  for (const { n, x, h } of spec) {
    const depth = 1.5, w = 1.7, under = 3;
    const tex = numberTexture(n);
    const f = h / (h + under);
    tex.repeat.set(1, 1 / f);
    tex.offset.set(0, 1 - 1 / f);
    const front = new THREE.MeshPhysicalMaterial({ map: tex, color: 0xe4e7ec, roughness: 0.4, clearcoat: 0.5 });
    const box = new THREE.Mesh(new THREE.BoxGeometry(w, h + under, depth), [white, white, white, white, front, white]);
    // The number texture is square: squash it onto the front face's visible part.
    box.position.set(x, (h - under) / 2, 0);
    box.castShadow = true;
    box.receiveShadow = true;
    group.add(box);
    const band = new THREE.Mesh(new THREE.BoxGeometry(w + 0.02, 0.07, depth + 0.02), new THREE.MeshStandardMaterial({ color: trim[n - 1], metalness: 0.9, roughness: 0.25 }));
    band.position.set(x, h - 0.035, 0);
    group.add(band);
    tops[n - 1] = new THREE.Vector3(x, h, 0);
  }
  // A dark stage around it.
  const stage = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 10, 48), new THREE.MeshStandardMaterial({ color: 0x1b2230, roughness: 0.6, metalness: 0.2 }));
  stage.position.y = -5 + 0.06;
  stage.receiveShadow = true;
  group.add(stage);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(4.25, 0.035, 8, 96), new THREE.MeshStandardMaterial({ color: 0xffd84a, emissive: 0xffc21a, emissiveIntensity: 2.2 }));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.07;
  group.add(ring);
  return { group, tops };
}
