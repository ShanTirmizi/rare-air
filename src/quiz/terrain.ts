// The 3D range behind Rare Air: procedural alpine terrain (ridged noise plus one
// hero peak), snow where it's high and flat enough to hold it, a low dawn sun, and
// haze that fades distant ridges into the sky. The camera glides in on load and
// rises with your altitude as you climb. Loaded lazily: the page works without it.
import * as THREE from 'three';
import { createNoise2D } from 'simplex-noise';
import { rng } from './rng.ts';

export interface Look {
  /** Horizon colour of the sky right now (the haze fades into it). */
  horizon: string;
  dark: boolean;
}

const SIZE = 5200; // world units across
const HERO = new THREE.Vector2(980, -950); // the main peak, x/z
const HERO_H = 620;

export class Terrain {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private sun: THREE.DirectionalLight;
  private hemi: THREE.HemisphereLight;
  private mesh!: THREE.Mesh;
  private route!: THREE.Line;
  private routeLen = 0;
  private summit = new THREE.Vector3();
  private markers: { at: THREE.Vector3; el: HTMLElement }[] = [];
  private alt = 0;
  private intro = { t: 0 };
  private pointer = { x: 0, y: 0, ex: 0, ey: 0 };
  private dirty = true;
  private height!: (x: number, z: number) => number;
  readonly canvas: HTMLCanvasElement;

  constructor(private host: HTMLElement, private overlay: HTMLElement) {
    const small = Math.min(innerWidth, innerHeight) < 700;
    this.renderer = new THREE.WebGLRenderer({ antialias: !small, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.5 : 1.75));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.canvas = this.renderer.domElement;
    this.canvas.className = 'terrain';
    host.append(this.canvas);

    this.camera = new THREE.PerspectiveCamera(38, 1, 1, 9000);
    this.scene.fog = new THREE.Fog(0x8899cc, 900, 4200);
    this.hemi = new THREE.HemisphereLight(0x8fa6e0, 0x1a2240, 0.9);
    this.sun = new THREE.DirectionalLight(0xffb08a, 2.6);
    this.sun.position.set(-1400, 520, -600);
    this.scene.add(this.hemi, this.sun);

    this.build(small ? 150 : 230);
    this.buildRoute();
    this.resize();
    addEventListener('resize', () => this.resize());
    addEventListener('pointermove', e => {
      this.pointer.x = e.clientX / innerWidth - 0.5;
      this.pointer.y = e.clientY / innerHeight - 0.5;
    }, { passive: true });
  }

  // ---------------------------------------------------------------- the land
  private build(seg: number) {
    const r = rng('rare-air/terrain');
    const n1 = createNoise2D(r), n2 = createNoise2D(r), n3 = createNoise2D(r);
    // Broad massifs with crisp crests: a smooth base (fbm), a ridged layer for the
    // arêtes, low frequencies only (so nothing turns into needles at this mesh size),
    // one hero peak, and a valley floor in front of the camera so the range reads as a stage.
    const fbm = (x: number, z: number, oct: number, f0: number) => {
      let sum = 0, amp = 1, f = f0, norm = 0;
      for (let o = 0; o < oct; o++) { sum += amp * n1(x * f, z * f); norm += amp; amp *= 0.5; f *= 2; }
      return sum / norm;
    };
    const ridged = (x: number, z: number) => {
      let sum = 0, amp = 1, f = 1 / 1400, norm = 0;
      for (let o = 0; o < 4; o++) { const v = 1 - Math.abs(n2(x * f, z * f)); sum += amp * v * v; norm += amp; amp *= 0.48; f *= 2.1; }
      return sum / norm;
    };
    this.height = (x: number, z: number) => {
      const d = Math.hypot(x - HERO.x, (z - HERO.y) * 1.15);
      // The hero peak: a pyramid of ridges, not a cone. Ridged detail carves arêtes
      // and gullies into its faces, more towards the base.
      const carve = 0.72 + 0.28 * (1 - Math.abs(n2(x / 260, z / 260))) - 0.12 * Math.abs(n3(x / 120, z / 120));
      const peak = HERO_H * Math.exp(-((d / 560) ** 1.25)) * (1 - (1 - carve) * smooth(40, 420, d));
      const back = smooth(-200, -1800, z); // ranges rise towards the horizon
      const range = (380 * ridged(x, z) ** 1.6 + 120 * (fbm(x, z, 4, 1 / 1800) * 0.5 + 0.5)) * (0.35 + 0.65 * back);
      const floor = smooth(-500, 300, z); // flatten towards the camera
      const ground = 30 * n3(x / 900, z / 900);
      const h = Math.max(peak + range * 0.35, range) * (1 - floor * 0.9) + ground - floor * 20;
      return h;
    };

    const geo = new THREE.PlaneGeometry(SIZE, SIZE, seg, seg);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) pos.setY(i, this.height(pos.getX(i), pos.getZ(i)));
    geo.computeVertexNormals();

    // Colour: dark rock, lighter scree, snow on high ground that's flat enough to hold it.
    const nrm = geo.attributes.normal as THREE.BufferAttribute;
    const col = new Float32Array(pos.count * 3);
    const low = new THREE.Color('#2c3656'), rock = new THREE.Color('#56628a'), snow = new THREE.Color('#f2f6ff'), c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i), up = nrm.getY(i);
      const jitter = n3(pos.getX(i) / 160, pos.getZ(i) / 160) * 40;
      const snowLine = 230 + jitter;
      const s = smooth(snowLine - 40, snowLine + 60, y) * smooth(0.45, 0.72, up);
      c.copy(low).lerp(rock, smooth(0, 260, y)).lerp(snow, s);
      col.set([c.r, c.g, c.b], i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, flatShading: false });
    this.mesh = new THREE.Mesh(geo, mat);
    this.scene.add(this.mesh);
  }

  // ---------------------------------------------------------------- the route up the hero peak
  private buildRoute() {
    const pts: THREE.Vector3[] = [];
    const start = new THREE.Vector2(HERO.x - 420, HERO.y + 520);
    const steps = 140;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      // Switchbacks that tighten as the route nears the top.
      const sway = Math.sin(t * Math.PI * 6) * 110 * (1 - t) ** 1.3;
      const x = start.x + (HERO.x - start.x) * t + sway;
      const z = start.y + (HERO.y - start.y) * t;
      pts.push(new THREE.Vector3(x, this.height(x, z) + 8, z));
    }
    pts[pts.length - 1].set(HERO.x, this.height(HERO.x, HERO.y) + 4, HERO.y);
    this.summit.copy(pts[pts.length - 1]);
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    this.routeLen = pts.length;
    geo.setDrawRange(0, 0);
    const mat = new THREE.LineBasicMaterial({ color: 0xffb08a, transparent: true, opacity: 0.95, fog: false });
    this.route = new THREE.Line(geo, mat);
    this.scene.add(this.route);

    // Labels for real peaks along the way, placed by height fraction (summit = 7,000 m).
    const labels: [string, number][] = [['Ben Nevis 1,345 m', 0.22], ['Mont Blanc 4,806 m', 0.64]];
    for (const [text, f] of labels) {
      const i = Math.round(f * (pts.length - 1));
      const el = document.createElement('div');
      el.className = 'route-mark';
      el.innerHTML = `<i></i><span>${text}</span>`;
      this.overlay.append(el);
      this.markers.push({ at: pts[i].clone(), el });
    }
    const flag = document.createElement('div');
    flag.className = 'route-flag';
    flag.innerHTML = '<svg viewBox="0 0 24 30" aria-hidden="true"><path d="M3 29V2" /><path class="cloth" d="M3 3h17l-4 5 4 5H3z" /></svg><span>Aconcagua 6,961 m</span>';
    this.overlay.append(flag);
    this.markers.push({ at: this.summit.clone(), el: flag });
  }

  // ---------------------------------------------------------------- per frame
  resize() {
    const w = this.host.clientWidth || innerWidth, h = this.host.clientHeight || innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // Keep the hero peak framed on narrow screens.
    this.camera.fov = w / h < 0.8 ? 58 : 42;
    this.camera.updateProjectionMatrix();
    this.dirty = true;
  }

  setAltitude(m: number) {
    if (m !== this.alt) { this.alt = m; this.dirty = true; }
  }

  setLook(look: Look) {
    const fog = this.scene.fog as THREE.Fog;
    fog.color.set(look.horizon);
    if (look.dark) {
      this.sun.color.set(0xffc2a0); this.sun.intensity = 2.1;
      this.hemi.color.set(0x9fb6f0); this.hemi.groundColor.set(0x141c3a); this.hemi.intensity = 1.0;
      this.renderer.toneMappingExposure = 1.0;
    } else {
      this.sun.color.set(0xfff1df); this.sun.intensity = 3.1;
      this.hemi.color.set(0xcfe3ff); this.hemi.groundColor.set(0x6b7fa6); this.hemi.intensity = 1.25;
      this.renderer.toneMappingExposure = 1.15;
    }
    this.dirty = true;
  }

  /** Show the route and its labels (home screen) or hide them (playing). */
  showRoute(on: boolean) {
    this.route.visible = on;
    this.overlay.classList.toggle('on', on);
    this.dirty = true;
  }

  /** The opening move: the camera glides in and the route draws itself up the peak. */
  playIntro(seconds = 3.2): Promise<void> {
    return new Promise(resolve => {
      const t0 = performance.now();
      const step = () => {
        const k = Math.min(1, (performance.now() - t0) / (seconds * 1000));
        this.intro.t = k;
        this.dirty = true;
        if (k < 1) requestAnimationFrame(step);
        else resolve();
      };
      requestAnimationFrame(step);
    });
  }

  skipIntro() {
    this.intro.t = 1;
    this.dirty = true;
  }

  render() {
    // Ease the pointer so the camera drifts rather than twitches.
    const p = this.pointer;
    p.ex += (p.x - p.ex) * 0.04;
    p.ey += (p.y - p.ey) * 0.04;
    const moving = Math.abs(p.x - p.ex) + Math.abs(p.y - p.ey) > 0.0005 || this.intro.t < 1;
    if (!moving && !this.dirty) return;
    this.dirty = false;

    const ease = 1 - (1 - this.intro.t) ** 3;
    // Altitude 0…7,000 m (and beyond in a sprint) lifts the camera above the range.
    const a = Math.min(1.3, this.alt / 7000);
    // Start low in the valley; settle at a viewpoint with the range below the horizon.
    // In play (no route), look up so the range sits low and sinks as you climb.
    const play = !this.route.visible;
    const camY = 190 + a * (play ? 980 : 720) - (1 - ease) * 120;
    const camZ = 1500 - a * 260 + (1 - ease) * 700;
    this.camera.position.set(-60 + p.ex * 140, camY - p.ey * 40, camZ);
    // Portrait screens look straight at the peak; wide ones leave room for the title.
    const portrait = this.camera.aspect < 0.9;
    const lookY = play ? 560 + a * 520 : (portrait ? 560 : 300) - a * 160;
    this.camera.lookAt(HERO.x * (portrait ? 0.78 : 0.3), lookY + (1 - ease) * 40, HERO.y * 0.6);

    // The route draws over the second half of the intro.
    const drawn = Math.floor(this.routeLen * smooth(0.25, 0.95, this.intro.t));
    this.route.geometry.setDrawRange(0, drawn);

    this.renderer.render(this.scene, this.camera);

    // Pin the HTML labels to their points on the mountain.
    if (this.overlay.classList.contains('on')) {
      const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
      const v = new THREE.Vector3();
      this.markers.forEach(({ at, el }, i) => {
        v.copy(at).project(this.camera);
        const shown = i === this.markers.length - 1 ? drawn >= this.routeLen - 1 : drawn / this.routeLen > [0.22, 0.64][i];
        el.style.transform = `translate3d(${((v.x + 1) / 2) * w}px, ${((1 - v.y) / 2) * h}px, 0)`;
        el.classList.toggle('shown', shown && v.z < 1);
      });
    }
  }
}

function smooth(a: number, b: number, x: number) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
