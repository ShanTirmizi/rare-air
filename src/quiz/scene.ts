// The climb: a full-screen alpine scene that rises with your score. The sky deepens
// from dawn to near-space, the cloud bank and ridges sink below you, stars come out
// near the top, and the altimeter on the left marks real peaks as you pass them.
// Everything is driven by one number, the altitude, tweened with GSAP.
import { gsap } from 'gsap';
import { rng } from './rng.ts';
import type { Terrain } from './terrain.ts';

/** Real summits on the way up, for the altimeter. Heights in metres. */
export const PEAKS = [
  { name: 'Ben Nevis', m: 1345, where: 'Scotland' },
  { name: 'Mount Olympus', m: 2918, where: 'Greece' },
  { name: 'Mount Fuji', m: 3776, where: 'Japan' },
  { name: 'Matterhorn', m: 4478, where: 'Switzerland and Italy' },
  { name: 'Mont Blanc', m: 4806, where: 'France and Italy' },
  { name: 'Kilimanjaro', m: 5895, where: 'Tanzania' },
  { name: 'Denali', m: 6190, where: 'Alaska' },
  { name: 'Aconcagua', m: 6961, where: 'Argentina' },
  { name: 'Everest', m: 8849, where: 'Nepal and China' },
];

type Stop = [number, string, string, string];
/** Sky gradients by altitude: [metres, top, middle, horizon]. */
const SKY: Record<'dark' | 'light', Stop[]> = {
  dark: [
    [0, '#1a2550', '#5a4374', '#ee9a72'],
    [1200, '#1a3366', '#4b5d98', '#e8ac8a'],
    [2600, '#173a7c', '#3866b0', '#a9c7e6'],
    [4200, '#112c68', '#24519e', '#6e9bd4'],
    [5600, '#0c1b4a', '#1a3478', '#3f66a8'],
    [6900, '#070c2b', '#0f1b4f', '#233f7c'],
    [9000, '#02030d', '#060a24', '#0f1d48'],
  ],
  light: [
    [0, '#9ec9ec', '#d7e9f6', '#fde4cf'],
    [2600, '#6eaee4', '#b4d7f2', '#eef5fb'],
    [5000, '#3f86d2', '#86b9e8', '#d9e9f7'],
    [6900, '#2463b4', '#5d97d8', '#bdd6f0'],
    [9000, '#123d84', '#3a6fbd', '#97b9e4'],
  ],
};

const hex = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mix = (a: string, b: string, t: number) => {
  const x = hex(a), y = hex(b);
  return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join(',')})`;
};
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function skyAt(stops: Stop[], m: number): [string, string, string] {
  let i = 0;
  while (i < stops.length - 2 && stops[i + 1][0] <= m) i++;
  const [a, b] = [stops[i], stops[i + 1]];
  const t = Math.min(1, Math.max(0, (m - a[0]) / (b[0] - a[0])));
  return [mix(a[1], b[1], t), mix(a[2], b[2], t), mix(a[3], b[3], t)];
}

/** A ridge line by midpoint displacement: an SVG path across 0…1000 wide. */
function ridge(seed: string, base: number, rough: number, peaks: number): string {
  const r = rng(seed);
  const n = 2 ** 7;
  const y = new Array(n + 1).fill(0).map(() => 0);
  y[0] = base + (r() - 0.5) * rough;
  y[n] = base + (r() - 0.5) * rough;
  for (let step = n, amp = rough; step > 1; step /= 2, amp *= 0.5) {
    for (let i = step / 2; i < n; i += step) y[i] = (y[i - step / 2] + y[i + step / 2]) / 2 + (r() - 0.5) * amp;
  }
  // A few sharper summits so it reads as mountains, not hills.
  for (let k = 0; k < peaks; k++) {
    const c = Math.floor(r() * n);
    const h = rough * (0.35 + r() * 0.45);
    const w = 14 + r() * 18;
    for (let i = 0; i <= n; i++) y[i] -= h * Math.max(0, 1 - Math.abs(i - c) / w) ** 1.15;
  }
  const pts = y.map((v, i) => `${((i / n) * 1000).toFixed(1)},${v.toFixed(1)}`);
  return `M0,400 L${pts.join(' L')} L1000,400 Z`;
}

interface Layer { el: SVGSVGElement; speed: number }

export class Scene {
  /** The altitude being shown, in metres (tweened). */
  private state = { alt: 0 };
  private max = 7000;
  private layers: Layer[] = [];
  private stars: { x: number; y: number; r: number; tw: number }[] = [];
  private sparks: { x: number; y: number; vx: number; vy: number; life: number; max: number; size: number; color: string }[] = [];
  private starCtx: CanvasRenderingContext2D;
  private sparkCtx: CanvasRenderingContext2D;
  private sky: HTMLElement;
  private root: HTMLElement;
  private rail: HTMLElement;
  private marker!: HTMLElement;
  private railReading!: HTMLElement;
  private passed = new Set<string>();
  private reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private raf = 0;
  private t0 = performance.now();
  private pointer = { x: 0, y: 0 };
  private ease = { x: 0 };
  private drift = 0;
  private shooting: { x: number; y: number; t: number } | null = null;
  private terrain: Terrain | null = null;
  private routeOn = true;
  /** Called when the climb passes a real summit. */
  onPeak: (p: (typeof PEAKS)[number]) => void = () => {};

  constructor(root: HTMLElement, rail: HTMLElement) {
    this.root = root;
    this.rail = rail;
    this.sky = root.querySelector('.sky')!;
    this.starCtx = (root.querySelector('.stars') as HTMLCanvasElement).getContext('2d')!;
    this.sparkCtx = (root.querySelector('.sparks') as HTMLCanvasElement).getContext('2d')!;
    this.buildRidges(root.querySelector('.ridges')!);
    this.buildRail();
    this.resize();
    addEventListener('resize', () => this.resize());
    addEventListener('pointermove', e => {
      this.pointer.x = e.clientX / innerWidth - 0.5;
      this.pointer.y = e.clientY / innerHeight - 0.5;
    }, { passive: true });
    this.render();
    this.loop();
  }

  private buildRidges(host: HTMLElement) {
    // Far to near. The far ones move least as you climb (parallax), and haze over.
    const specs = [
      { seed: 'far', base: 230, rough: 90, peaks: 4, speed: 0.012, cls: 'r1' },
      { seed: 'mid', base: 260, rough: 80, peaks: 3, speed: 0.022, cls: 'r2' },
      { seed: 'cloud', base: 0, rough: 0, peaks: 0, speed: 0.034, cls: 'clouds' },
      { seed: 'near', base: 295, rough: 70, peaks: 2, speed: 0.05, cls: 'r3' },
      { seed: 'front', base: 330, rough: 50, peaks: 2, speed: 0.08, cls: 'r4' },
    ];
    for (const s of specs) {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 1000 400');
      svg.setAttribute('preserveAspectRatio', 'none');
      svg.classList.add('ridge', s.cls);
      if (s.cls === 'clouds') {
        // A soft cloud bank: blurred ellipses that the climb rises through.
        const r = rng('clouds');
        svg.innerHTML = `<defs><filter id="cloudBlur" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="14" /></filter></defs>` +
          Array.from({ length: 16 }, () => `<ellipse cx="${(r() * 1100 - 50).toFixed(0)}" cy="${(250 + r() * 70).toFixed(0)}" rx="${(80 + r() * 140).toFixed(0)}" ry="${(18 + r() * 26).toFixed(0)}" />`).join('');
        svg.querySelectorAll('ellipse').forEach(e => e.setAttribute('filter', 'url(#cloudBlur)'));
      } else {
        const id = `g-${s.cls}`;
        svg.innerHTML = `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="top" /><stop offset="0.55" class="bottom" /></linearGradient></defs><path d="${ridge(s.seed, s.base, s.rough, s.peaks)}" fill="url(#${id})" />`;
      }
      host.append(svg);
      this.layers.push({ el: svg, speed: s.speed });
    }
  }

  private buildRail() {
    this.rail.innerHTML = '';
    const track = document.createElement('div');
    track.className = 'rail-track';
    for (let m = 0; m <= this.max; m += 500) {
      const t = document.createElement('i');
      t.className = m % 1000 === 0 ? 'tick major' : 'tick';
      t.style.bottom = `${(m / this.max) * 100}%`;
      if (m % 1000 === 0 && m > 0) t.dataset.m = `${m / 1000}k`;
      track.append(t);
    }
    for (const p of PEAKS.filter(p => p.m <= this.max)) {
      const el = document.createElement('div');
      el.className = 'peak';
      el.dataset.name = p.name;
      el.style.bottom = `${(p.m / this.max) * 100}%`;
      el.innerHTML = `<span>${p.name}</span><small>${p.m.toLocaleString('en-GB')} m</small>`;
      track.append(el);
    }
    this.marker = document.createElement('div');
    this.marker.className = 'climber';
    this.marker.innerHTML = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 19V2l11 4-11 4" /></svg><b></b>';
    this.railReading = this.marker.querySelector('b')!;
    track.append(this.marker);
    this.rail.append(track);
  }

  /** The highest altitude the rail shows (7,000 m for a daily climb; more for a sprint). */
  setMax(m: number) {
    if (m === this.max) return;
    this.max = m;
    this.buildRail();
    this.render();
  }

  get altitude() {
    return this.state.alt;
  }

  /** Climb (or descend) to `m` metres. Resolves when the camera arrives. */
  climbTo(m: number, seconds = 1.6): Promise<void> {
    if (m > this.max) this.setMax(Math.ceil(m / 1000) * 1000 + 1000);
    return new Promise(resolve => {
      gsap.to(this.state, {
        alt: m,
        duration: this.reduced ? 0 : seconds,
        ease: 'power3.inOut',
        onUpdate: () => this.render(),
        onComplete: () => { this.render(); resolve(); },
      });
    });
  }

  /** Back to the valley floor (new run), without peak announcements. */
  reset(m = 0) {
    gsap.killTweensOf(this.state);
    this.passed.clear();
    for (const p of PEAKS) if (p.m <= m) this.passed.add(p.name);
    this.state.alt = m;
    this.setMax(7000);
    this.render();
  }

  private render() {
    const m = this.state.alt;
    const theme = (document.documentElement.dataset.theme === 'light' ? 'light' : 'dark') as 'dark' | 'light';
    const [top, mid, low] = skyAt(SKY[theme], m);
    this.sky.style.background = `linear-gradient(180deg, ${top} 0%, ${mid} 58%, ${low} 100%)`;
    if (this.terrain) {
      this.terrain.setAltitude(m);
      this.terrain.setLook({ horizon: low, dark: theme === 'dark' });
    }
    this.root.style.setProperty('--alt', String(m));
    this.root.style.setProperty('--haze', String(1 - smooth(0, 5000, m)));
    (this.root.querySelector('.stars') as HTMLElement).style.opacity = String(theme === 'dark' ? 0.15 + 0.85 * smooth(3500, 7000, m) : 0);
    this.placeRidges();
    // Altimeter.
    const pct = Math.min(1, m / this.max) * 100;
    this.marker.style.bottom = `${pct}%`;
    this.railReading.textContent = `${Math.round(m).toLocaleString('en-GB')} m`;
    for (const el of this.rail.querySelectorAll<HTMLElement>('.peak')) {
      const p = PEAKS.find(x => x.name === el.dataset.name)!;
      const reached = m >= p.m - 1;
      el.classList.toggle('reached', reached);
      if (reached && !this.passed.has(p.name)) {
        this.passed.add(p.name);
        this.onPeak(p);
      }
    }
  }

  /** Ridges sink as you rise (near ones faster than far ones) and sway with the pointer. */
  private placeRidges() {
    const m = this.state.alt;
    const vh = innerHeight;
    this.ease.x += (this.pointer.x - this.ease.x) * 0.06;
    for (const l of this.layers) {
      const y = m * l.speed * (vh / 900);
      const dx = this.ease.x * -l.speed * 260 + (l.el.classList.contains('clouds') ? this.drift : 0);
      l.el.style.transform = `translate3d(${dx.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
    }
  }

  private resize() {
    const dpr = Math.min(2, devicePixelRatio || 1);
    for (const ctx of [this.starCtx, this.sparkCtx]) {
      ctx.canvas.width = innerWidth * dpr;
      ctx.canvas.height = innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    const r = rng('stars');
    this.stars = Array.from({ length: Math.round((innerWidth * innerHeight) / 5200) }, () => ({ x: r() * innerWidth, y: r() * innerHeight * 0.8, r: r() ** 3 * 1.6 + 0.3, tw: r() * Math.PI * 2 }));
    this.render();
  }

  /** A burst of light at a point on screen, in the colour of the rarity level. */
  burst(x: number, y: number, color: string, count = 40, power = 1) {
    if (this.reduced) return;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = (1.5 + Math.random() * 4.5) * power;
      const max = 50 + Math.random() * 50;
      this.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1.5 * power, life: max, max, size: 1 + Math.random() * 2.4, color });
    }
  }

  /** Gentle snowfall drifting past, for the summit. */
  snow(count = 120) {
    if (this.reduced) return;
    for (let i = 0; i < count; i++) {
      const max = 140 + Math.random() * 120;
      this.sparks.push({ x: Math.random() * innerWidth, y: -10 - Math.random() * innerHeight * 0.5, vx: (Math.random() - 0.5) * 0.6, vy: 0.8 + Math.random() * 1.4, life: max, max, size: 1 + Math.random() * 2, color: '#ffffff' });
    }
  }

  private loop = () => {
    const t = (performance.now() - this.t0) / 1000;
    // Stars twinkle.
    const sc = this.starCtx;
    sc.clearRect(0, 0, innerWidth, innerHeight);
    sc.fillStyle = '#fff';
    for (const s of this.stars) {
      sc.globalAlpha = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 1.3 + s.tw));
      sc.beginPath();
      sc.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      sc.fill();
    }
    sc.globalAlpha = 1;
    // Now and then, a shooting star.
    if (!this.reduced && document.documentElement.dataset.theme !== 'light') {
      if (!this.shooting && Math.random() < 0.0025) {
        this.shooting = { x: Math.random() * innerWidth * 0.7, y: Math.random() * innerHeight * 0.3, t: 0 };
      }
      if (this.shooting) {
        const s = this.shooting;
        s.t += 1 / 50;
        const len = 160, dx = 520 * s.t, dy = 210 * s.t;
        const g = sc.createLinearGradient(s.x + dx - len, s.y + dy - len * 0.4, s.x + dx, s.y + dy);
        g.addColorStop(0, 'rgba(255,255,255,0)');
        g.addColorStop(1, `rgba(255,255,255,${0.9 * Math.sin(Math.PI * Math.min(1, s.t))})`);
        sc.strokeStyle = g;
        sc.lineWidth = 1.6;
        sc.beginPath();
        sc.moveTo(s.x + dx - len, s.y + dy - len * 0.4);
        sc.lineTo(s.x + dx, s.y + dy);
        sc.stroke();
        if (s.t >= 1) this.shooting = null;
      }
    }
    // Sparks and snow.
    const k = this.sparkCtx;
    k.clearRect(0, 0, innerWidth, innerHeight);
    k.globalCompositeOperation = 'lighter';
    this.sparks = this.sparks.filter(p => p.life > 0);
    for (const p of this.sparks) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += p.color === '#ffffff' ? 0 : 0.06;
      p.vx *= 0.985;
      p.life -= 1;
      k.globalAlpha = Math.min(1, p.life / p.max) * 0.95;
      k.fillStyle = p.color;
      k.beginPath();
      k.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      k.fill();
    }
    k.globalAlpha = 1;
    k.globalCompositeOperation = 'source-over';
    if (!this.reduced) this.placeRidges();
    // Clouds drift.
    this.drift = this.reduced ? 0 : Math.sin(t / 9) * 18;
    this.terrain?.render();
    this.raf = requestAnimationFrame(this.loop);
  };

  /**
   * Swap the flat ridges for the 3D range once its code has loaded (WebGL only).
   * The intro plays once, on the home screen.
   */
  async attachTerrain(): Promise<void> {
    if (this.terrain) return;
    try {
      const test = document.createElement('canvas');
      if (!test.getContext('webgl2') && !test.getContext('webgl')) return;
      const { Terrain } = await import('./terrain.ts');
      const overlay = document.createElement('div');
      overlay.className = 'route-overlay';
      this.terrain = new Terrain(this.root, overlay);
      this.root.querySelector('.stars')!.after(this.terrain.canvas);
      this.root.querySelector('.ridges')!.after(overlay);
      this.terrain.showRoute(this.routeOn);
      this.render();
      this.root.classList.add('has-terrain');
      // Hold at the first frame of the intro until introTerrain() plays it.
      if (this.reduced || document.body.dataset.screen !== 'home') this.terrain.skipIntro();
    } catch {
      this.terrain = null; // the flat ridges stay
    }
  }

  /** The camera glides in and the route draws up the peak (home screen, once). */
  introTerrain(): Promise<void> {
    if (!this.terrain || this.reduced) { this.terrain?.skipIntro(); return Promise.resolve(); }
    return this.terrain.playIntro();
  }

  /** The route up the hero peak shows on the home screen only. */
  showRoute(on: boolean) {
    this.routeOn = on;
    this.terrain?.showRoute(on);
  }

  /** Re-colour after a theme switch. */
  refresh() {
    this.render();
  }
}
