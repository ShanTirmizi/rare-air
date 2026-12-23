// The climb: runs the 3D mountain (alps/world.ts), the altimeter and the field notes
// from one number, the altitude, tweened with GSAP. Until the mountain has loaded, or
// where WebGL 2 isn't available, a still picture of the same view stands in.
import { gsap } from 'gsap';
import type { World, Lantern, View } from './alps/world.ts';
import { NOTES, type Note } from './facts.ts';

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

/** The score that puts you on top of the mountain. */
export const TOP = 7000;

export class Scene {
  private state = { alt: 0 };
  private max = TOP;
  private sparks: { x: number; y: number; vx: number; vy: number; life: number; max: number; size: number; color: string }[] = [];
  private sparkCtx: CanvasRenderingContext2D;
  private marker!: HTMLElement;
  private railReading!: HTMLElement;
  private peakEls: { el: HTMLElement; m: number; name: string }[] = [];
  private passed = new Set<string>();
  private reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private world: World | null = null;
  private last = performance.now();
  private skipped = 0;
  private view: View = 'home';
  private note: HTMLElement;
  private noteAt = -1;
  private climbing = false;
  private lanterns: Lantern[] = [];
  private stormK = 0;
  private dim = -1;
  private shade: HTMLElement;
  /** Called when the climb passes a real summit. */
  onPeak: (p: (typeof PEAKS)[number]) => void = () => {};
  /** Called on every frame of a climb with the altitude and the storm, for the wind. */
  onAir: (m: number, storm: number, moving: boolean) => void = () => {};

  constructor(private root: HTMLElement, private rail: HTMLElement) {
    this.sparkCtx = (root.querySelector('.sparks') as HTMLCanvasElement).getContext('2d')!;
    this.note = root.querySelector('.fieldnote')!;
    this.shade = root.querySelector('.shade')!;
    this.buildRail();
    this.resize();
    addEventListener('resize', () => this.resize());
    this.render();
    requestAnimationFrame(this.loop);
  }

  private buildRail() {
    this.rail.innerHTML = '';
    const track = document.createElement('div');
    track.className = 'rail-track';
    for (let m = 0; m <= this.max; m += 500) {
      const t = document.createElement('i');
      t.className = m % 1000 === 0 ? 'tick major' : 'tick';
      t.style.bottom = `${(m / this.max) * 100}%`;
      track.append(t);
    }
    let named = -1;
    this.peakEls = PEAKS.filter(p => p.m <= this.max).map(p => {
      const el = document.createElement('div');
      // On a tall climb some summits sit too close together to name them all.
      const crowded = named >= 0 && (p.m - named) / this.max < 0.036;
      if (!crowded) named = p.m;
      el.className = crowded ? 'peak crowded' : 'peak';
      el.style.bottom = `${(p.m / this.max) * 100}%`;
      el.innerHTML = `<span>${p.name}</span><small>${p.m.toLocaleString('en-GB')} m</small>`;
      track.append(el);
      return { el, m: p.m, name: p.name };
    });
    const fill = document.createElement('div');
    fill.className = 'rail-fill';
    track.append(fill);
    this.marker = document.createElement('div');
    this.marker.className = 'climber';
    this.marker.innerHTML = '<i></i><b></b>';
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

  get altitude() { return this.state.alt; }

  /** Climb (or descend) to `m` metres. Resolves when the camera arrives. */
  climbTo(m: number, seconds = 1.6): Promise<void> {
    if (m > this.max) this.setMax(Math.ceil(m / 1000) * 1000 + 1000);
    gsap.killTweensOf(this.state);
    if (Math.abs(m - this.state.alt) < 1) { this.render(); return Promise.resolve(); }
    const from = this.state.alt;
    this.hideNote();
    return new Promise(resolve => {
      this.climbing = true;
      gsap.to(this.state, {
        alt: m,
        duration: this.reduced ? 0 : seconds,
        ease: 'power2.inOut',
        onUpdate: () => this.render(),
        onComplete: () => { this.climbing = false; this.render(); if (this.view === 'play') this.showNote(from, m); resolve(); },
      });
    });
  }

  /** Back to the valley floor (new run), without peak announcements. */
  reset(m = 0) {
    gsap.killTweensOf(this.state);
    this.climbing = false;
    this.passed.clear();
    for (const p of PEAKS) if (p.m <= m) this.passed.add(p.name);
    this.state.alt = m;
    this.storm(0);
    this.hideNote();
    this.setMax(TOP);
    this.render();
  }

  private render() {
    const m = this.state.alt;
    if (this.world) this.world.t = m / TOP;
    this.root.classList.toggle('bright', m > 5200); // snow and cloud below: more shade behind the words
    const pct = Math.min(1, m / this.max) * 100;
    this.marker.style.bottom = `${pct}%`;
    this.rail.style.setProperty('--at', `${pct}%`);
    this.railReading.textContent = `${Math.round(m).toLocaleString('en-GB')} m`;
    for (const { el, m: pm, name } of this.peakEls) {
      const reached = m >= pm - 1;
      el.classList.toggle('reached', reached);
      // The moving label takes the place of any name it would sit on.
      el.classList.toggle('under', Math.abs(pm - m) / this.max < 0.034);
      if (reached && !this.passed.has(name)) {
        this.passed.add(name);
        this.onPeak(PEAKS.find(p => p.name === name)!);
      }
    }
  }

  // ------------------------------------------------------------------ field notes

  /** The best note for the stretch just climbed: the highest one passed on the way. */
  private showNote(from: number, to: number) {
    const n = NOTES.filter(x => x.m > from && x.m <= to + 60).pop();
    if (!n || n.m === this.noteAt) return;
    this.noteAt = n.m;
    this.writeNote(n);
  }
  private writeNote(n: Note) {
    this.note.innerHTML = '<b></b><span></span>';
    this.note.querySelector('b')!.textContent = `${n.m.toLocaleString('en-GB')} m`;
    this.note.querySelector('span')!.textContent = n.text;
    this.note.classList.add('on');
  }
  private hideNote() { this.note.classList.remove('on'); }

  // ------------------------------------------------------------------ moments

  private resize() {
    const dpr = Math.min(2, devicePixelRatio || 1);
    const k = this.sparkCtx;
    k.canvas.width = innerWidth * dpr;
    k.canvas.height = innerHeight * dpr;
    k.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.world?.resize();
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
  /** A right answer lights up the mountain; the rarer, the brighter. */
  surge(level: number, color: string) { if (!this.reduced) this.world?.surge(level, color); }
  /** A wrong answer: a slip on the ice. */
  slip() { if (!this.reduced) this.world?.slip(); }
  /** The weather closes in as time runs out (0 clear, 1 whiteout). */
  storm(k: number) { this.stormK = k; if (this.world) this.world.storm = this.reduced ? 0 : k; }
  /** Leave a light on the ridge at each height reached. */
  setLanterns(l: { m: number; color: string }[]) {
    this.lanterns = l.map(x => ({ t: x.m / TOP, color: x.color }));
    this.world?.setLanterns(this.lanterns);
  }
  setView(v: View) { this.view = v; if (v !== 'play') this.hideNote(); this.world?.setView(v); }

  private loop = (now: number) => {
    requestAnimationFrame(this.loop);
    const dt = (now - this.last) / 1000;
    // Nothing to see behind the packs or the map quiz: draw a frame now and then.
    const screen = document.body.dataset.screen;
    const hidden = screen === 'mapq' || (screen === 'home' && scrollY > innerHeight * 0.9);
    if (hidden && ++this.skipped % 8) return;
    this.last = now;
    // Reading down the home page: the mountain steps back behind the words.
    const dim = screen === 'home' ? Math.min(1, scrollY / (innerHeight * 0.55)) : 0;
    if (dim !== this.dim) { this.dim = dim; this.shade.style.opacity = String(dim); document.body.classList.toggle('scrolled', scrollY > 40); }
    if (this.sparks.length) this.drawSparks();
    this.world?.render(hidden ? 0.016 : dt);
    this.onAir(this.state.alt, this.stormK, this.climbing);
  };

  private drawSparks() {
    const k = this.sparkCtx;
    k.clearRect(0, 0, innerWidth, innerHeight);
    k.globalCompositeOperation = 'lighter';
    this.sparks = this.sparks.filter(p => p.life > 0);
    for (const p of this.sparks) {
      p.x += p.vx; p.y += p.vy; p.vy += 0.06; p.vx *= 0.985; p.life -= 1;
      k.globalAlpha = Math.max(0, Math.min(1, p.life / p.max)) * 0.95;
      k.fillStyle = p.color;
      k.beginPath(); k.arc(p.x, p.y, p.size, 0, Math.PI * 2); k.fill();
    }
    k.globalAlpha = 1;
    k.globalCompositeOperation = 'source-over';
  }

  // ------------------------------------------------------------------ the mountain

  /** Load the mountain and fade it in over the still picture. */
  async attachTerrain(): Promise<void> {
    if (this.world) return;
    try {
      if (!document.createElement('canvas').getContext('webgl2')) return;
      const { World } = await import('./alps/world.ts');
      const mem = (navigator as { deviceMemory?: number }).deviceMemory ?? 8;
      const small = matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 600 || mem <= 4;
      const w = new World(this.root, small ? 'low' : 'high', this.reduced);
      this.root.querySelector('.poster')!.after(w.canvas);
      await w.load();
      // A lost graphics context (a sleeping laptop, a busy phone) falls back to the picture.
      w.canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.root.classList.remove('has-terrain'); this.world = null; w.dispose(); w.canvas.remove(); });
      this.world = w;
      w.setView(this.view); w.setLanterns(this.lanterns); w.day = this.day();
      this.render();
      if (this.reduced || document.body.dataset.screen !== 'home') w.skipIntro();
      this.root.classList.add('has-terrain');
    } catch (e) {
      console.warn('Rare Air: the 3D mountain could not start', e);
      this.world = null; // the picture stays
      this.root.querySelector('canvas.terrain')?.remove();
    }
  }
  /** Swap in the sharper maps when the page is quiet. */
  sharpen() { void this.world?.sharpen(); }

  /** The camera glides in on the peak (home screen, once). */
  introTerrain(): Promise<void> {
    if (!this.world || this.reduced) { this.world?.skipIntro(); return Promise.resolve(); }
    return this.world.playIntro();
  }

  private day() { return document.documentElement.dataset.theme === 'light'; }
  /** After switching between the dawn and the day climb. */
  refresh() { if (this.world) this.world.day = this.day(); this.render(); }

  /** A picture of the climb with its lights, for the postcard. */
  picture(w: number, h: number): HTMLCanvasElement | null { return this.world?.capture(w, h) ?? null; }
}
