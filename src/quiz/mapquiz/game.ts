// The map quiz screen: choose a map and a level, then ten questions answered by
// dropping a pin, or by typing a name for a country that's lit up on the map.
import './mapquiz.css';
import { gsap } from 'gsap';
import { worldProjection } from '../data/projection.ts';
import { rng } from '../rng.ts';
import type { Matcher } from '../match.ts';
import type { Sound } from '../audio.ts';
import type { Store } from '../pool.ts';
import type { CountryData } from '../types.ts';
import type { Place } from '../data/places-types.ts';
import { MapBoard, loadMapWorld, type World } from './board.ts';
import {
  BOARDS, LEVELS, REGIONS, ROUND, MAX, region, makeRound, pointScore, countryScore, lineScore, kmFromLine, verdict,
  the, type Board, type Level, type RegionId, type Question,
} from './questions.ts';

export interface Deps {
  countries: CountryData[];
  places: Place[];
  matcher: Matcher;
  sound: Sound;
  store: Store;
  /** Shows the map quiz screen (and hides the others). */
  show: () => void;
  home: () => void;
}

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, unknown> = {}, ...kids: (Node | string)[]) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') e.className = String(v);
    else if (k.startsWith('data-') || k === 'role' || k === 'style') e.setAttribute(k, String(v));
    else (e as any)[k] = v;
  }
  e.append(...kids);
  return e;
}
const fmt = (n: number) => Math.round(n).toLocaleString('en-GB');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

interface Prefs { board: Board; level: Level; region: RegionId }
const PREFS = 'rare-air:map-quiz';
const BEST = 'rare-air:map-quiz-best';

interface Result { points: number; detail: string }

let game: Game | null = null;

/** Opens the map quiz (building it the first time). */
export async function openMapQuiz(deps: Deps) {
  game ??= new Game(deps);
  // For debugging and tests: rareAirMapQuiz.qs, .ask(i)…
  (window as any).rareAirMapQuiz = game;
  await game.open();
}

class Game {
  private prefs: Prefs = { board: 'borders', level: 'easy', region: 'world' };
  private world: Promise<World>;
  private preview: MapBoard;
  private board: MapBoard;
  private byId: Map<string, CountryData>;
  private qs: Question[] = [];
  private results: Result[] = [];
  private i = 0;
  private score = 0;
  private phase: 'setup' | 'ask' | 'result' | 'done' = 'setup';
  private pinned: { xy: [number, number]; ll: [number, number] } | null = null;

  constructor(private d: Deps) {
    try { Object.assign(this.prefs, JSON.parse(d.store.get(PREFS) ?? '{}')); } catch { /* defaults */ }
    if (!REGIONS.some(r => r.id === this.prefs.region)) this.prefs.region = 'world';
    this.byId = new Map(d.countries.map(c => [c.id, c]));
    this.world = loadMapWorld();
    const inv = worldProjection();
    const labelAt = new Map(d.countries.map(c => [c.id, inv.invert!(c.xy) as [number, number]]));
    const names = new Map(d.countries.map(c => [c.id, c.name]));
    const tiny = new Set(d.countries.filter(c => c.area < 3000).map(c => c.id));
    this.preview = new MapBoard($('mqPreview'), { interactive: false, labelAt, names, tiny });
    this.board = new MapBoard($('mqStage'), { interactive: true, labelAt, names, tiny });
    this.board.onPick = (xy, ll) => this.pick(xy, ll);
    this.wire();
  }

  async open() {
    this.d.show();
    this.setup();
  }

  // ------------------------------------------------------------------ setup

  private setup() {
    this.phase = 'setup';
    $('mqSetup').hidden = false;
    $('mqPlay').hidden = true;
    $('mqDone').hidden = true;
    this.renderSetup();
    if (!reduced) gsap.fromTo('#mqSetup', { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.5, ease: 'power3.out' });
  }

  private renderSetup() {
    const p = this.prefs;
    seg($('mqBoardSeg'), BOARDS, p.board, v => this.set({ board: v }));
    seg($('mqLevelSeg'), LEVELS, p.level, v => this.set({ level: v }));
    seg($('mqRegionSeg'), REGIONS, p.region, v => this.set({ region: v }));
    $('mqBoardHint').textContent = BOARDS.find(b => b.id === p.board)!.hint;
    const best = this.best();
    $('mqBest').textContent = best != null ? `Your best with these settings: ${fmt(best)} of ${fmt(ROUND * MAX)}` : '';
    $('mqPreview').classList.add('loading');
    void this.world.then(w => {
      this.preview.draw(w, region(p.region), p.board);
      $('mqPreview').classList.remove('loading');
    }).catch(() => { $('mqBest').textContent = "The map didn't load. Check your connection and try again."; });
  }

  private set(change: Partial<Prefs>) {
    this.d.sound.click();
    Object.assign(this.prefs, change);
    this.d.store.set(PREFS, JSON.stringify(this.prefs));
    this.renderSetup();
  }

  private bestKey() {
    return `${this.prefs.board}/${this.prefs.level}/${this.prefs.region}`;
  }
  private best(): number | null {
    try {
      const all = JSON.parse(this.d.store.get(BEST) ?? '{}');
      return typeof all[this.bestKey()] === 'number' ? all[this.bestKey()] : null;
    } catch { return null; }
  }
  private saveBest(score: number) {
    let all: Record<string, number> = {};
    try { all = JSON.parse(this.d.store.get(BEST) ?? '{}'); } catch { /* start afresh */ }
    all[this.bestKey()] = Math.max(score, all[this.bestKey()] ?? 0);
    this.d.store.set(BEST, JSON.stringify(all));
  }

  // ------------------------------------------------------------------ play

  private async start() {
    this.d.sound.unlock();
    this.d.sound.click();
    const w = await this.world;
    const inv = worldProjection();
    this.qs = makeRound(
      { countries: this.d.countries, places: this.d.places, lonLat: xy => inv.invert!(xy) as [number, number] },
      this.prefs.board, this.prefs.level, this.prefs.region, rng(Date.now() ^ Math.floor(Math.random() * 1e9)),
    );
    this.results = [];
    this.score = 0;
    $('mqSetup').hidden = true;
    $('mqDone').hidden = true;
    $('mqPlay').hidden = false;
    $('mqScore').textContent = '0';
    const reg = region(this.prefs.region);
    $('mqKicker').textContent = `${reg.label} · ${BOARDS.find(b => b.id === this.prefs.board)!.label.toLowerCase()} · ${this.prefs.level}`;
    // Draw once the play area has its size, so the map fills it.
    await new Promise(r => requestAnimationFrame(r));
    this.board.draw(w, reg, this.prefs.board);
    window.scrollTo({ top: 0 });
    this.ask(0);
  }

  private ask(i: number) {
    this.i = i;
    this.phase = 'ask';
    this.pinned = null;
    const q = this.qs[i];
    this.board.clear();
    $('mqResult').hidden = true;
    $('mqAct').hidden = false;
    $('mqMeta').textContent = `${i + 1} of ${this.qs.length}`;
    const words = q.text.split(' ');
    $('mqText').replaceChildren(...words.flatMap((w, k) => [h('span', { class: 'w' }, h('span', {}, w)), k < words.length - 1 ? ' ' : '']));
    if (!reduced) gsap.fromTo('#mqText .w > span', { yPercent: 110 }, { yPercent: 0, duration: 0.6, ease: 'expo.out', stagger: 0.03 });
    $('mqSub').textContent = q.sub ?? '';
    $('mqSay').textContent = '';
    $('mqOffers').replaceChildren();
    this.renderPips();

    const typed = q.type === 'name';
    $('mqForm').hidden = !typed;
    $('mqLock').hidden = typed;
    $('mqLock').toggleAttribute('disabled', true);
    $('mqTip').textContent = typed ? '' : matchMedia('(pointer: coarse)').matches ? 'Tap the map to drop a pin. Pinch to zoom.' : 'Click the map to drop a pin. Scroll to zoom, drag to move.';
    if (q.type === 'name') {
      this.board.shade(q.id, 'ask');
      const box = this.board.stateBox(q.id);
      if (box) this.board.fit(box, 0.9, 1.2, 1000 / 5);
      const input = $<HTMLInputElement>('mqInput');
      input.value = '';
      input.disabled = false;
      input.placeholder = q.ask === 'country' ? 'Type the country' : 'Type the capital';
      if (!matchMedia('(pointer: coarse)').matches) setTimeout(() => input.focus({ preventScroll: true }), 50);
    } else {
      this.board.reset(0.7);
    }
  }

  private pick(xy: [number, number], ll: [number, number]) {
    const q = this.qs[this.i];
    if (this.phase !== 'ask' || q.type === 'name') return;
    this.pinned = { xy, ll };
    const g = this.board.pin(xy);
    if (!reduced) gsap.from(g.querySelectorAll('.mq-pin-body, .mq-pin-eye'), { y: -14, duration: 0.35, ease: 'bounce.out' });
    this.d.sound.key();
    $('mqLock').removeAttribute('disabled');
    $('mqTip').textContent = 'Happy with it? Lock it in, or tap somewhere else to move the pin.';
  }

  private lock() {
    const q = this.qs[this.i];
    if (this.phase !== 'ask' || !this.pinned || q.type === 'name') return;
    const { ll } = this.pinned;
    const b = this.board;
    if (q.type === 'country') {
      const c = this.byId.get(q.id)!;
      const fallback = b.hasShape(q.id) ? undefined : (worldProjection().invert!(c.xy) as [number, number]);
      const km = b.kmToState(q.id, ll, fallback);
      const inside = km === 0;
      const landed = inside ? q.id : b.stateAt(ll);
      const points = countryScore(inside, km, c.area < 3000 || !b.hasShape(q.id), !!landed && landed !== q.id);
      const detail = points === MAX
        ? `That's ${the(c.name)}.`
        : `${landed ? `You found ${the(this.byId.get(landed)?.name ?? 'another country')}. ` : ''}${cap(the(c.name))} was ${fmt(km)} km away.`;
      b.shade(q.id, points === MAX ? 'hit' : 'answer');
      if (landed && landed !== q.id) b.shade(landed, 'wrong');
      b.pin(this.pinned.xy, points === MAX ? 'good' : '');
      if (points < MAX) {
        const near = b.nearestPoint(q.id, ll) ?? fallback;
        if (near) b.route(ll, near);
      }
      const box = b.stateBox(q.id);
      const pinBox = b.boxOf([ll]);
      if (box && pinBox) b.fit([[Math.min(box[0][0], pinBox[0][0]), Math.min(box[0][1], pinBox[0][1])], [Math.max(box[1][0], pinBox[1][0]), Math.max(box[1][1], pinBox[1][1])]], 0.9, 0.3);
      if (points < MAX) b.label(labelPoint(c), c.name, 'answer');
      this.reveal({ points, detail });
    } else if (q.type === 'point') {
      const km = distanceKm(ll, q.at);
      const points = pointScore(km, q.r0);
      b.target(q.at, q.name);
      b.pin(this.pinned.xy, points >= 95 ? 'good' : '');
      if (points < 95) {
        const mid = b.route(ll, q.at);
        b.label(mid, `${fmt(km)} km`, 'km');
      }
      const box = b.boxOf([ll, q.at]);
      if (box) b.fit(box, 0.9, 0.35);
      this.reveal({ points, detail: km < 1 ? 'Right on it.' : `${fmt(km)} km from ${q.name}.` });
    } else {
      const km = kmFromLine(q.line, ll);
      const points = lineScore(km);
      b.drawLine(q.line);
      b.pin(this.pinned.xy, points >= 95 ? 'good' : '');
      const onLine: [number, number] = q.line.lat != null ? [ll[0], q.line.lat] : [q.line.lon!, ll[1]];
      if (points < 95) {
        const mid = b.route(ll, onLine);
        b.label(mid, `${fmt(km)} km`, 'km');
      }
      const box = b.boxOf([ll, onLine]);
      if (box) b.fit(box, 0.9, 0.6, 1000 / 3);
      this.reveal({ points, detail: `${fmt(km)} km from ${q.line.name}.` });
    }
  }

  private typed(text: string) {
    const q = this.qs[this.i];
    if (this.phase !== 'ask' || q.type !== 'name' || !text.trim()) return;
    const kind = q.ask === 'country' ? 'country' : 'capital';
    const c = this.byId.get(q.id)!;
    const answers = new Set(q.ask === 'country' ? [q.id] : c.capitals.map((_, k) => `${q.id}:${k}`));
    this.resolved(this.d.matcher.resolve(text, kind, answers));
  }

  private resolved(res: ReturnType<Matcher['resolve']>) {
    const q = this.qs[this.i];
    if (q.type !== 'name') return;
    const say = (msg: string) => { $('mqSay').textContent = msg; this.d.sound.shrug(); };
    if (res.status === 'match') {
      const right = q.ask === 'country' ? res.key === q.id : res.key.startsWith(`${q.id}:`);
      this.answerName(right, res.label);
    } else if (res.status === 'ambiguous' || res.status === 'suggest') {
      $('mqSay').textContent = res.status === 'ambiguous' ? 'Which one?' : 'Did you mean…';
      const kind = q.ask === 'country' ? 'country' : 'capital';
      $('mqOffers').replaceChildren(...res.options.map((o, k) => {
        const b = h('button', { type: 'button', class: `offer${k === 0 ? ' first' : ''}` }, o.label);
        b.onclick = () => { $('mqOffers').replaceChildren(); this.resolved(this.d.matcher.choose(o.key, kind)); };
        return b;
      }));
    } else if (res.status === 'reject') {
      if (res.strike) this.answerName(false, res.label);
      else say(res.message);
    } else {
      say(`We don't know that ${q.ask === 'country' ? 'country' : 'city'}. Check the spelling, or skip.`);
    }
  }

  private answerName(right: boolean, said: string) {
    const q = this.qs[this.i];
    if (q.type !== 'name') return;
    const c = this.byId.get(q.id)!;
    $<HTMLInputElement>('mqInput').disabled = true;
    const truth = q.ask === 'country' ? c.name : c.capitals[0].name;
    this.board.clear();
    this.board.shade(q.id, right ? 'hit' : 'answer');
    if (q.ask === 'capital' && c.capitals[0]) this.board.target(worldProjection().invert!(c.capitals[0].xy) as [number, number], c.capitals[0].name);
    else this.board.label(labelPoint(c), c.name, 'answer');
    this.reveal({ points: right ? MAX : 0, detail: right ? `${cap(q.ask === 'country' ? the(truth) : truth)}, yes.` : `You said ${said}. It's ${q.ask === 'country' ? the(truth) : truth}.` });
  }

  private skip() {
    if (this.phase !== 'ask') return;
    const q = this.qs[this.i];
    const b = this.board;
    b.clear();
    if (q.type === 'country' || q.type === 'name') {
      const c = this.byId.get(q.id)!;
      b.shade(q.id, 'answer');
      b.label(labelPoint(c), c.name, 'answer');
      const box = b.stateBox(q.id);
      if (box) b.fit(box, 0.9, 1);
      if (q.type === 'name' && q.ask === 'capital' && c.capitals[0]) b.target(worldProjection().invert!(c.capitals[0].xy) as [number, number], c.capitals[0].name);
    } else if (q.type === 'point') {
      b.target(q.at, q.name);
      const box = b.boxOf([q.at]);
      if (box) b.fit(box, 0.9, 0.35, 1000 / 4);
    } else {
      b.drawLine(q.line);
      b.reset(0.8);
    }
    this.reveal({ points: 0, detail: 'Skipped. Here it is.' }, true);
  }

  private reveal(r: Result, skipped = false) {
    const q = this.qs[this.i];
    this.phase = 'result';
    this.results[this.i] = r;
    this.score += r.points;
    $('mqAct').hidden = true;
    $('mqForm').hidden = true;
    $('mqResult').hidden = false;
    const cls = band(r.points);
    $('mqResult').className = `mq-result ${cls}`;
    $('mqVerdict').textContent = skipped ? 'Skipped' : q.type === 'name' ? (r.points ? 'Right' : 'Not quite') : verdict(r.points);
    $('mqPts').textContent = `+${r.points}`;
    $('mqDetail').textContent = r.detail;
    $('mqNote').textContent = q.note;
    $('mqNextBtn').firstChild!.textContent = this.i + 1 >= this.qs.length ? 'See your score ' : 'Next question ';
    const el = $('mqScore');
    const st = { v: this.score - r.points };
    gsap.to(st, { v: this.score, duration: reduced ? 0 : 0.8, ease: 'power2.out', onUpdate: () => { el.textContent = fmt(st.v); } });
    if (!skipped) {
      if (r.points >= 60) this.d.sound.reveal(r.points >= 95 ? 3 : 1);
      else this.d.sound.miss();
    }
    this.renderPips();
    if (!reduced) gsap.fromTo('#mqResult', { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: 0.45, ease: 'power3.out' });
    $('mqNextBtn').focus({ preventScroll: true });
  }

  private next() {
    if (this.phase !== 'result') return;
    this.d.sound.click();
    if (this.i + 1 >= this.qs.length) return this.finish();
    this.ask(this.i + 1);
  }

  private renderPips() {
    $('mqPips').replaceChildren(...this.qs.map((_, k) => {
      const r = this.results[k];
      return h('li', { class: r ? band(r.points) : k === this.i ? 'now' : '' });
    }));
  }

  // ------------------------------------------------------------------ the end

  private finish() {
    this.phase = 'done';
    const prev = this.best();
    this.saveBest(this.score);
    $('mqPlay').hidden = true;
    $('mqDone').hidden = false;
    window.scrollTo({ top: 0 });
    const reg = region(this.prefs.region);
    $('mqDoneKicker').textContent = `Map quiz · ${reg.label} · ${BOARDS.find(b => b.id === this.prefs.board)!.label} · ${LEVELS.find(l => l.id === this.prefs.level)!.label}`;
    const num = $('mqDoneScore');
    const st = { v: 0 };
    gsap.to(st, { v: this.score, duration: reduced ? 0 : 1.6, ease: 'power3.out', onUpdate: () => { num.textContent = fmt(st.v); } });
    const spot = this.results.filter(r => r.points >= 95).length;
    $('mqDoneLine').textContent = prev == null
      ? `${spot} of ${this.qs.length} spot on. That's your first score with these settings.`
      : this.score > prev
        ? `${spot} of ${this.qs.length} spot on, and a new best: up from ${fmt(prev)}.`
        : `${spot} of ${this.qs.length} spot on. Your best here is ${fmt(prev)}.`;
    $('mqList').replaceChildren(...this.qs.map((q, k) => {
      const r = this.results[k];
      return h('li', { class: band(r?.points ?? 0) },
        h('span', { class: 'n' }, String(k + 1)),
        h('span', { class: 'q' }, q.text),
        h('span', { class: 'd' }, r?.detail ?? ''),
        h('span', { class: 'p' }, `+${r?.points ?? 0}`),
      );
    }));
    this.d.sound.finale(this.score >= 600);
    if (!reduced) gsap.from('#mqList li', { y: 10, autoAlpha: 0, duration: 0.4, stagger: 0.04, delay: 0.3, ease: 'power2.out' });
  }

  // ------------------------------------------------------------------ wiring

  private wire() {
    $('mqStartBtn').onclick = () => void this.start();
    $('mqLock').onclick = () => this.lock();
    $('mqSkip').onclick = () => this.skip();
    $('mqNextBtn').onclick = () => this.next();
    $('mqLeave').onclick = () => { this.d.sound.click(); this.setup(); };
    $('mqAgain').onclick = () => void this.start();
    $('mqChange').onclick = () => this.setup();
    $('mqHome').onclick = () => this.d.home();
    $('mqZoomIn').onclick = () => this.board.zoomBy(1.8);
    $('mqZoomOut').onclick = () => this.board.zoomBy(1 / 1.8);
    $('mqZoomReset').onclick = () => this.board.reset(0.5);
    $('mqForm').onsubmit = e => { e.preventDefault(); this.typed($<HTMLInputElement>('mqInput').value); };
    $('mqInput').addEventListener('input', () => { this.d.sound.key(); $('mqOffers').replaceChildren(); $('mqSay').textContent = ''; });
    document.addEventListener('keydown', e => {
      if (document.body.dataset.screen !== 'mapq' || e.metaKey || e.ctrlKey || e.altKey) return;
      const typing = (e.target as HTMLElement).tagName === 'INPUT';
      if (e.key === 'Enter' && !typing) {
        if (this.phase === 'ask' && this.pinned) { e.preventDefault(); this.lock(); }
        else if (this.phase === 'result') { e.preventDefault(); this.next(); }
      } else if (e.key === 'Escape' && this.phase === 'ask') {
        e.preventDefault();
        this.skip();
      } else if (!typing && (this.phase === 'ask' || this.phase === 'result')) {
        if (e.key === '+' || e.key === '=') this.board.zoomBy(1.8);
        else if (e.key === '-' || e.key === '_') this.board.zoomBy(1 / 1.8);
        else if (e.key === '0') this.board.reset(0.5);
      }
    });
  }
}

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

function labelPoint(c: CountryData): [number, number] {
  return worldProjection().invert!(c.xy) as [number, number];
}

function distanceKm(a: [number, number], b: [number, number]) {
  const R = 6371, rad = Math.PI / 180;
  const dLat = (b[1] - a[1]) * rad, dLon = (b[0] - a[0]) * rad;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * rad) * Math.cos(b[1] * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
}

/** A colour band for a score, borrowing the climb's rarity colours. */
function band(points: number) {
  return points >= 95 ? 'l4' : points >= 60 ? 'l1' : points >= 25 ? 'l0' : points > 0 ? 'detour' : 'miss';
}

function seg<T extends string>(el: HTMLElement, opts: { id: T; label: string }[], value: T, on: (v: T) => void) {
  el.replaceChildren(...opts.map(o => {
    const b = h('button', { type: 'button' }, o.label);
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(o.id === value));
    b.onclick = () => { if (o.id !== value) on(o.id); };
    return b;
  }));
}
