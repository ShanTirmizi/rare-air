// TV graphics over the race: a position tracker along the top (every country's
// flag at its distance down the hill) and banners for the big moments: a new
// leader, big air, a photo finish, a record.
import type { Race, Runner } from '../physics/race.ts';
import { flagUrl } from './flags.ts';

const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

export type BannerTone = 'gold' | 'red' | 'blue' | 'green';

export class Broadcast {
  private dots = new Map<Runner, HTMLElement>();
  private race: Race | null = null;
  private lastPaint = 0;
  private queue: { kicker: string; title: string; flag?: string; tone: BannerTone }[] = [];
  private showingUntil = 0;
  private timer = 0;

  constructor(private tracker: HTMLElement, private banner: HTMLElement) {}

  setRace(race: Race | null) {
    this.race = race;
    this.dots.clear();
    this.queue = [];
    this.hideBanner();
    const lane = this.tracker.querySelector('.trk-lane')!;
    lane.querySelectorAll('.trk-dot').forEach(d => d.remove());
    this.tracker.hidden = !race || race.runners.length === 0;
    if (!race) return;
    for (const r of race.runners) {
      const d = document.createElement('div');
      d.className = 'trk-dot';
      const u = flagUrl(r.shape.id);
      d.innerHTML = u ? `<img src="${u}" alt="">` : '';
      d.title = r.shape.name;
      lane.appendChild(d);
      this.dots.set(r, d);
    }
    this.update(true);
  }

  /** Move the flags along the tracker (a few times a second is plenty). */
  update(force = false, pick: string | null = null, distOf?: (r: Runner) => number) {
    const race = this.race;
    if (!race) return;
    const now = performance.now();
    if (!force && now - this.lastPaint < 66) return;
    this.lastPaint = now;
    const L = race.opts.length;
    // Leaders on top so their flags aren't hidden under the pack.
    const order = [...race.runners].sort((a, b) => (distOf?.(a) ?? a.distance) - (distOf?.(b) ?? b.distance));
    order.forEach((r, i) => {
      const d = this.dots.get(r);
      if (!d) return;
      const x = Math.min(1, Math.max(0, (distOf?.(r) ?? r.distance) / L));
      d.style.left = `${x * 100}%`;
      d.style.zIndex = String(i + 1);
      d.dataset.status = r.status;
      d.classList.toggle('pick', r.shape.id === pick);
    });
  }

  /** A banner for a big moment. Queues behind the one showing; old news is dropped. */
  show(kicker: string, title: string, flag?: string, tone: BannerTone = 'gold') {
    this.queue.push({ kicker, title, flag, tone });
    if (this.queue.length > 2) this.queue.shift();
    this.pump();
  }

  private pump() {
    if (performance.now() < this.showingUntil || !this.queue.length) return;
    const b = this.queue.shift()!;
    const u = b.flag ? flagUrl(b.flag) : null;
    this.banner.className = `banner ${b.tone}`;
    this.banner.innerHTML = `<span class="k">${esc(b.kicker)}</span>${u ? `<img src="${u}" alt="">` : ''}<b>${esc(b.title)}</b>`;
    this.banner.hidden = false;
    requestAnimationFrame(() => this.banner.classList.add('in'));
    this.showingUntil = performance.now() + 2600;
    clearTimeout(this.timer);
    this.timer = window.setTimeout(() => {
      this.banner.classList.remove('in');
      this.timer = window.setTimeout(() => { this.banner.hidden = true; this.pump(); }, 280);
    }, 2300);
  }

  hideBanner() {
    clearTimeout(this.timer);
    this.showingUntil = 0;
    this.banner.classList.remove('in');
    this.banner.hidden = true;
  }
}
