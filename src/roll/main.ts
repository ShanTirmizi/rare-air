import RAPIER from '@dimforge/rapier3d-compat';
import '@fontsource-variable/archivo/wdth.css';
import '@fontsource-variable/archivo/wdth-italic.css';
import './style.css';
import { Race, DEFAULTS, REAL_MIN, REAL_MAX, type Mode, type Arena, type Runner } from '../physics/race.ts';
import { COURSES, BLOCKS, customLength, buildCourse, type CourseId } from '../physics/course.ts';
import type { CountryShape, RankingFile } from '../physics/types.ts';
import { HillScene, LOOKS, type CameraMode, type Pose, type Look } from './scene.ts';
import { WEATHERS, type Weather } from './environment.ts';
import { flagUrl } from './flags.ts';
import { Commentator, spoken, ordinal, type Line } from './commentary.ts';
import { RollSound, type VoiceKind } from './sound.ts';
import { aiVoiceSupported } from './voice.ts';
import { rollLive, type PickStats } from './live.ts';
import { Broadcast } from './broadcast.ts';
import { ClipRecorder, type ClipCard } from './clip.ts';
import type { MusicMode, MusicSting } from './music.ts';
import { shareCard } from './sharecard.ts';
import { loadStats, saveStats, recordRace, hillKey, preRaceLine, winChances, oddsText, pickPoints, titleFor, TITLES, seasonName, F1 } from './stats.ts';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

const PRESETS: Record<string, string[]> = {
  giants: ['ru', 'ca', 'cn', 'us', 'br', 'au', 'in', 'ar', 'kz', 'dz'],
  g20: ['ar', 'au', 'br', 'ca', 'cn', 'fr', 'de', 'in', 'id', 'it', 'jp', 'kr', 'mx', 'ru', 'sa', 'za', 'tr', 'gb', 'us'],
};
const FOOTBALL = ['br', 'ar', 'fr', 'gb', 'es', 'de', 'pt', 'nl', 'it', 'be', 'hr', 'uy', 'mx', 'us', 'jp', 'ma'];
/** Odd specks and uninhabited territories: fine in free roll, not as daily or cup picks. */
const OBSCURE = new Set(['tf', 'hm', 'gs', 'io', 'nf', 'sh', 'pm', 'mp', 'gu', 'vi', 'vg', 'ky', 'tc', 'ai', 'bm', 'aw', 'cw', 'fo', 'fk', 'je', 'gg', 'im', 'ax', 'mo', 'hk', 'nu', 'pf', 'nc', 'eh', 'ps', 'xk']);

type Game = 'free' | 'daily' | 'cup' | 'ko';

/** Everything one race needs. */
interface Setup {
  lineup: string[];
  slopeDeg: number;
  length: number;
  course: CourseId;
  courseSeed: number;
  arena: Arena;
  realSize: boolean;
  mode: Mode;
  push: number;
  thickness: number;
  friction: number;
  restitution: number;
  angles: number[];
  grid?: number[];
  /** Looks only; free roll folds its grip into friction. */
  weather?: Weather;
  customSpec?: string;
  look?: Look;
}

interface Settings {
  lineup: string[];
  slopeDeg: number;
  length: number;
  start: 'north' | 'random';
  seed: number;
  push: number;
  mode: Mode;
  thickness: number;
  friction: number;
  restitution: number;
  course: CourseId;
  arena: Arena;
  realSize: boolean;
  weather: Weather;
  /** Blocks of a home-made course. */
  customSpec: string;
  look: Look;
}

const state: Settings = {
  lineup: PRESETS.giants,
  slopeDeg: 25,
  length: 40,
  start: 'north',
  seed: 1,
  push: 0,
  mode: 'upright',
  thickness: DEFAULTS.thickness,
  friction: DEFAULTS.friction,
  restitution: DEFAULTS.restitution,
  course: 'plain',
  arena: 'lanes',
  realSize: false,
  weather: 'sun',
  customSpec: 'fbhkWsPj',
  look: 'wood',
};
let game: Game = 'free';

// Shareable: the settings live in the URL hash.
function readHash() {
  const p = new URLSearchParams(location.hash.slice(1));
  if (p.get('c')) state.lineup = p.get('c')!.split(',').filter(Boolean);
  const num = (k: string, f: (v: number) => void) => { const v = parseFloat(p.get(k) ?? ''); if (isFinite(v)) f(v); };
  num('s', v => (state.slopeDeg = v));
  num('l', v => (state.length = v));
  num('p', v => (state.push = v));
  num('t', v => (state.thickness = v));
  num('f', v => (state.friction = v));
  num('b', v => (state.restitution = v));
  num('r', v => { state.start = 'random'; state.seed = v; });
  if (p.get('m') === 'free') state.mode = 'free';
  const k = p.get('k');
  if (k && COURSES.some(c => c.id === k)) state.course = k as CourseId;
  if (p.get('a') === '1') state.arena = 'shared';
  if (p.get('z') === '1') state.realSize = true;
  const w = p.get('w');
  if (w && WEATHERS.some(x => x.id === w)) state.weather = w as Weather;
  const mt = p.get('mt');
  if (mt && LOOKS.some(l => l.id === mt)) state.look = mt as Look;
  const ct = p.get('ct');
  if (ct) state.customSpec = [...ct].filter(c => BLOCKS.some(b => b.code === c)).slice(0, 30).join('');
  const g = p.get('g');
  if (g === 'daily' || g === 'cup' || g === 'ko') game = g;
}
function writeHash() {
  const p = new URLSearchParams();
  if (game !== 'free') {
    p.set('g', game);
    if (game === 'daily') { history.replaceState(null, '', '#' + p.toString()); return; }
  }
  p.set('c', state.lineup.join(','));
  p.set('s', String(state.slopeDeg));
  if (state.length !== 40) p.set('l', String(state.length));
  if (state.push) p.set('p', String(state.push));
  if (state.start === 'random') p.set('r', String(state.seed));
  if (state.mode === 'free') p.set('m', 'free');
  if (state.thickness !== DEFAULTS.thickness) p.set('t', String(state.thickness));
  if (state.friction !== DEFAULTS.friction) p.set('f', String(state.friction));
  if (state.restitution !== DEFAULTS.restitution) p.set('b', String(state.restitution));
  if (state.course !== 'plain') p.set('k', state.course);
  if (state.arena === 'shared') p.set('a', '1');
  if (state.realSize) p.set('z', '1');
  if (state.weather !== 'sun') p.set('w', state.weather);
  if (state.course === 'custom') p.set('ct', state.customSpec);
  if (state.look !== 'wood') p.set('mt', state.look);
  history.replaceState(null, '', '#' + p.toString());
}

function mulberry32(a: number) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hashSeed(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function shuffle<T>(a: T[], rng: () => number): T[] {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
}
function flagEmoji(id: string): string {
  return id.toUpperCase().replace(/./g, c => String.fromCodePoint(0x1f1e6 + c.charCodeAt(0) - 65));
}
/** Line icons for the controls (no emoji: they render differently everywhere). */
const svg = (d: string) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICON = {
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15a1 1 0 0 0 1.5.86l12-7.5a1 1 0 0 0 0-1.72l-12-7.5A1 1 0 0 0 7 4.5Z" fill="currentColor"/></svg>',
  pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="4.5" width="4" height="15" rx="1.2" fill="currentColor"/><rect x="14" y="4.5" width="4" height="15" rx="1.2" fill="currentColor"/></svg>',
  clip: svg('<rect x="3" y="6" width="13" height="12" rx="2"/><path d="m16 10 5-3v10l-5-3"/>'),
  rec: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="6" fill="currentColor"/></svg>',
  sfx: svg('<path d="M11 5 6 9H3v6h3l5 4V5Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>'),
  voice: svg('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>'),
  music: svg('<path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>'),
  boost: svg('<path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z"/>'),
  podium: svg('<path d="M8 21V11H3v10M16 21V14h5v7M8 21h8V7H8"/>'),
  replay: svg('<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>'),
};
const flagImg = (id: string) => { const u = flagUrl(id); return u ? `<img src="${u}" alt="">` : '<i></i>'; };

/** Local calendar date, YYYY-MM-DD (same as Rare Air's daily). */
function today(now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}
function rollNumber(date: string): number {
  const [y, m, d] = date.split('-').map(Number);
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(2026, 11, 6)) / 86400000) + 1;
}

const store = {
  get<T>(k: string, f: T): T { try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : f; } catch { return f; } },
  set(k: string, v: unknown) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } },
};

/** Replays: every runner's pose, 60 times a simulated second. */
class Recorder {
  times: number[] = [];
  frames: Float32Array[] = [];
  reset() { this.times = []; this.frames = []; }
  record(race: Race) {
    const f = new Float32Array(race.runners.length * 7);
    race.runners.forEach((r, i) => {
      const t = r.body.translation(), q = r.body.rotation();
      f.set([t.x, t.y, t.z, q.x, q.y, q.z, q.w], i * 7);
    });
    this.times.push(race.time);
    this.frames.push(f);
  }
  pose(i: number, t: number): Pose | null {
    const T = this.times;
    if (!T.length) return null;
    let lo = 0, hi = T.length - 1;
    if (t <= T[0]) hi = 0;
    else if (t >= T[hi]) lo = hi;
    else while (hi - lo > 1) { const m = (lo + hi) >> 1; if (T[m] <= t) lo = m; else hi = m; }
    const a = this.frames[lo], b = this.frames[hi];
    const k = hi === lo ? 0 : (t - T[lo]) / (T[hi] - T[lo]);
    const o = i * 7;
    const lerp = (j: number) => a[o + j] + (b[o + j] - a[o + j]) * k;
    // nlerp the quaternion, taking the short way round.
    const dot = a[o + 3] * b[o + 3] + a[o + 4] * b[o + 4] + a[o + 5] * b[o + 5] + a[o + 6] * b[o + 6];
    const sgn = dot < 0 ? -1 : 1;
    const q = [3, 4, 5, 6].map(j => a[o + j] + (sgn * b[o + j] - a[o + j]) * k);
    const n = Math.hypot(...q) || 1;
    return { p: [lerp(0), lerp(1), lerp(2)], q: [q[0] / n, q[1] / n, q[2] / n, q[3] / n] };
  }
}

async function main() {
  const [shapes, rankings] = await Promise.all([
    fetch('/data/shapes.json').then(r => r.json() as Promise<CountryShape[]>),
    fetch('/data/rankings.json').then(r => (r.ok ? (r.json() as Promise<RankingFile>) : null)).catch(() => null),
    RAPIER.init(),
  ]);
  const byId = new Map(shapes.map(s => [s.id, s]));
  const nameOf = (id: string) => spoken(byId.get(id)!);
  const Name = (id: string) => { const n = nameOf(id); return n.charAt(0).toUpperCase() + n.slice(1); };
  if (rankings) {
    PRESETS.best = rankings.rows.slice(0, 10).map(r => r.id);
    PRESETS.worst = rankings.rows.slice(-10).map(r => r.id);
  } else {
    const byRoll = [...shapes].sort((a, b) => a.mustRollDeg - b.mustRollDeg);
    PRESETS.best = byRoll.slice(0, 10).map(s => s.id);
    PRESETS.worst = byRoll.slice(-10).map(s => s.id);
  }
  const POOL = shapes.filter(s => !OBSCURE.has(s.id) && s.areaKm2 >= 20000).map(s => s.id);

  readHash();
  state.lineup = state.lineup.filter(id => byId.has(id));

  const scene = new HillScene($('stage'));
  const sound = new RollSound();
  if (import.meta.env.DEV) (window as any).__roll = { scene, sound, get race() { return race; } };
  const rec = new Recorder();
  let race: Race | null = null;
  let setup: Setup | null = null;
  let running = false;
  let countdown = 0;
  let speed = 1;
  let acc = 0;
  let stepsSinceRec = 0;
  let ended = false;
  /** Who the player backed for this race (a country id), and whether they still can. */
  let pick: string | null = null;
  let pickable = true;
  let onEnd: ((race: Race) => void) | null = null;
  /** A highlights reel: segments played back from the recording, each from its own camera. */
  interface Segment { t0: number; t1: number; rate: number; cam: CameraMode; follow?: Runner; focusZ?: number; label: string }
  let replay: { segs: Segment[]; i: number; t: number; cam: CameraMode; ending?: boolean } | null = null;
  /** The broadcast wipe: a sweep across the screen that hides a cut (into and out of replays). */
  let wiping = false;
  function wipe(then: () => void) {
    const el = $('wipe');
    if (wiping) { then(); return; }
    wiping = true;
    el.classList.remove('go');
    void el.offsetWidth;
    el.classList.add('go');
    sound.swish();
    setTimeout(() => { then(); }, 340);
    setTimeout(() => { el.classList.remove('go'); wiping = false; }, 900);
  }
  const bc = new Broadcast($('tracker'), $('banner'));
  /** The race's big moments, for banners and the highlights. */
  interface Moment { t: number; kind: 'air' | 'crash' | 'fall'; runner: Runner; other?: Runner | null; value: number }
  let mo = freshMoments();
  function freshMoments() {
    return {
      leader: null as Runner | null, cand: null as Runner | null, candSince: 0, lastLeadBanner: -1e9,
      peak: new Map<Runner, { h: number; t: number }>(), shownAir: new Map<Runner, number>(), airBanners: 0,
      list: [] as Moment[],
      /** Photo finish: the two in it, slowed down until it's settled. */
      photo: null as { a: Runner; b: Runner; firstAt: number | null } | null, photoDone: false,
    };
  }
  /** Slow motion factor (photo finishes). */
  let slow = 1;

  // ---------- commentary ----------
  const ticker = $('ticker');
  const commentator = new Commentator((line: Line) => {
    const el = document.createElement('div');
    el.className = `line ${line.tone}`;
    el.innerHTML = `<span class="mic">🎙️</span>${esc(line.text)}`;
    ticker.prepend(el);
    while (ticker.children.length > 2) ticker.lastElementChild!.remove();
    requestAnimationFrame(() => el.classList.add('in'));
    if (line.tone === 'roast' && Math.random() < 0.4) sound.trombone();
    if (line.tone === 'pick' && /stopped|gone|mugged|look at the shape/.test(line.text)) sound.trombone();
    return sound.speak(line.text, line.tone);
  });
  const clearTicker = () => { ticker.innerHTML = ''; sound.hush(); };

  // ---------- race lifecycle ----------
  function setupFromState(): Setup {
    const lineup = state.lineup;
    const rng = mulberry32(state.seed);
    const angles = lineup.map(() => (state.start === 'random' ? rng() * Math.PI * 2 : 0));
    const grid = shuffle(lineup.map((_, i) => i), mulberry32(state.seed * 31 + 7));
    return {
      lineup, slopeDeg: state.slopeDeg, course: state.course, courseSeed: state.seed,
      length: state.course === 'custom' ? customLength(state.customSpec) : state.length,
      customSpec: state.course === 'custom' ? state.customSpec : undefined,
      look: state.look,
      arena: state.arena, realSize: state.realSize, mode: state.mode, push: state.push,
      thickness: state.thickness, restitution: state.restitution, angles, grid,
      // Rain and snow make the hill slippery (free roll only).
      friction: state.friction * WEATHERS.find(w => w.id === state.weather)!.grip,
      weather: state.weather,
    };
  }

  function makeRace(s: Setup, headless = false): Race {
    return new Race(RAPIER, s.lineup.map(id => byId.get(id)!), {
      slopeDeg: s.slopeDeg, length: s.length, thickness: s.thickness, friction: s.friction,
      restitution: s.restitution, mode: s.mode, push: s.push, maxTime: Math.max(60, s.length * 0.4),
      course: s.course, courseSeed: s.courseSeed, arena: s.arena, realSize: s.realSize, customSpec: s.customSpec ?? '',
      freezeFinished: headless,
    }, s.angles, s.grid);
  }

  /** Run a race with no drawing, for checks and simulated matches. */
  function runHeadless(s: Setup): Runner[] {
    const r = makeRace(s, true);
    while (!r.done) { r.step(); r.events.length = 0; }
    const st = r.standings();
    r.free();
    return st;
  }

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  /** A timer that belongs to the current race: dropped if the race changes first. */
  let laterIds: number[] = [];
  function later(f: () => void, ms: number) {
    const r0 = race;
    laterIds.push(window.setTimeout(() => { if (race === r0 && !attract) f(); }, ms));
  }
  function load(s: Setup, opts: { pickable?: boolean; pick?: string | null; onEnd?: (race: Race) => void; count?: boolean } = {}) {
    laterIds.forEach(clearTimeout);
    laterIds = [];
    race?.free();
    endReplay();
    setup = s;
    race = makeRace(s);
    scene.setWeather(s.weather ?? 'sun');
    scene.look = s.look ?? 'wood';
    endCeremony();
    scene.setRace(race);
    running = false;
    countdown = 0;
    scene.intro = 1;
    $('lights').hidden = true;
    if (!attract) music.setMode('menu');
    lastPick = null;
    $('podiumBtn').hidden = true;
    acc = 0;
    stepsSinceRec = 0;
    ended = false;
    rec.reset();
    pick = opts.pick ?? null;
    pickable = opts.pickable ?? true;
    mo = freshMoments();
    slow = 1;
    bc.setRace(race);
    countRace = opts.count ?? true;
    boosted = false;
    chances = new Map();
    const ch = winChances(race.runners.map(r => r.shape), strength);
    race.runners.forEach((r, i) => chances.set(r.shape.id, ch[i]));
    onEnd = opts.onEnd ?? null;
    setCaption('');
    clearTicker();
    $('replayBtn').hidden = true;
    $('clipBtn').hidden = true;
    if (clip.active) { void clip.stop(); $('clipBtn').innerHTML = `${ICON.clip}<span class="lbl">Save clip</span>`; $('clipBtn').classList.remove('rec'); }
    commentator.begin(race, null);
    paintPicks();
    renderBoard(true);
    updatePlay();
    if (game === 'free' && !attract) writeHash();
    const clamped = race.runners.filter(r => r.scale <= REAL_MIN + 1e-6 || r.scale >= REAL_MAX - 1e-6);
    $('sizeHint').textContent = state.realSize
      ? `Sized by real area against the others${clamped.length ? `. ${clamped.map(r => r.shape.name).join(', ')} ${clamped.length > 1 ? 'are' : 'is'} drawn ${clamped[0].scale <= REAL_MIN + 1e-6 ? 'bigger' : 'smaller'} than true scale so it fits` : ''}.`
      : 'Every country is the same area: only the outline counts.';
  }

  function build() {
    load(setupFromState(), { pickable: true });
  }

  function setCaption(html: string) {
    const el = $('caption');
    el.innerHTML = html;
    el.classList.toggle('show', !!html);
  }

  function announce() {
    if (!race) return;
    const s = race.standings();
    const fin = s.filter(r => r.status === 'finished');
    const n = race.runners.length;
    if (n === 0) return;
    if (fin.length === 0) {
      const best = s[0];
      setCaption(`<b>Nobody</b> made it down<small>${esc(best.shape.name)} got furthest: ${best.distance.toFixed(1)} m</small>`);
    } else if (fin.length === 1 && n > 1) {
      setCaption(`<b>Only ${esc(fin[0].shape.name)}</b> made it<small>${fin[0].finishTime!.toFixed(2)} s</small>`);
    } else if (fin.length === n && n > 1) {
      setCaption(`<b>${esc(fin[0].shape.name)}</b> wins<small>Everyone made it down</small>`);
    } else {
      setCaption(`<b>${esc(fin[0].shape.name)}</b> wins<small>${fin.length} of ${n} made it down</small>`);
    }
  }

  // ---------- picks, points and the boost ----------
  const stats = loadStats();
  /** Win chances for this race's line-up (for the odds and the points). */
  let chances = new Map<string, number>();
  const rankScore = new Map((rankings?.rows ?? []).map(r => [r.id, r.score]));
  const strength = (s: CountryShape) => rankScore.get(s.id) ?? Math.max(0, 100 - s.mustRollDeg * 2);
  let countRace = true;
  let lastPick: { id: string; place: number; pts: number } | null = null;
  let boosted = false;
  function paintTips() {
    const p = stats.picks;
    const el = $('tips');
    el.textContent = p.n ? `· ${p.points} pts${p.streak >= 2 ? ` · 🔥${p.streak}` : ''}` : '';
    el.title = p.n ? `${titleFor(p.points)}: ${p.right} of ${p.n} picks right, best streak ${p.best}` : '';
  }
  function paintPicks() {
    if (!race) return;
    for (const r of race.runners) scene.setTag(r, r.shape.id === pick ? `★ ${esc(r.shape.name)}` : esc(r.shape.name));
    const canPick = pickable && race.time === 0 && !running && countdown === 0;
    $('pickHint').hidden = !canPick || !!pick;
    $('board').classList.toggle('picking', canPick);
    paintTips();
    paintBoost();
  }
  function scorePick(race: Race) {
    if (!pick) return;
    const st = race.standings();
    const fin = st.filter(r => r.status === 'finished');
    const place = st.findIndex(r => r.shape.id === pick) + 1;
    // Re-watches (Daily "Watch again") and two-horse races don't pay: no points for a sure thing.
    if (!countRace || st.length < 3) { lastPick = { id: pick, place, pts: 0 }; return; }
    const p = stats.picks;
    const won = place === 1 && fin.length > 0;
    const pts = fin.length && st[place - 1].status === 'finished' ? pickPoints(chances.get(pick) ?? 0.1, place, st.length, boosted) : 0;
    const before = titleFor(p.points);
    p.n++;
    p.points += pts;
    if (won) { p.right++; p.streak++; p.best = Math.max(p.best, p.streak); } else p.streak = 0;
    saveStats(stats);
    paintTips();
    lastPick = { id: pick, place, pts };
    if (pts) bc.show(won ? 'You called it' : 'Your pick', `+${pts} points${won && p.streak >= 2 ? ` · ${p.streak} in a row` : ''}`, pick, 'green');
    const after = titleFor(p.points);
    if (after !== before) later(() => bc.show('Promoted', after, undefined, 'gold'), 2800);
  }
  /** The boost: once a race, a shove for your pick. Free roll and knockouts only; it halves your points. */
  function canBoost() {
    return !!race && running && !!pick && !boosted && (game === 'free' || game === 'ko') && !replay &&
      race.runners.some(r => r.shape.id === pick && r.status === 'rolling');
  }
  function paintBoost() {
    const b = $('boostBtn');
    b.hidden = !(pick && (game === 'free' || game === 'ko') && race && race.time > 0 && !race.done);
    (b as HTMLButtonElement).disabled = !canBoost();
  }
  function boost() {
    if (!canBoost()) return;
    const r = race!.runners.find(x => x.shape.id === pick)!;
    boosted = true;
    const v = r.body.linvel(), w = r.body.angvel();
    const kick = 3;
    const y = r.body.translation().y - race!.course.groundAt(r.body.translation().x);
    r.body.setLinvel({ x: v.x + kick, y: v.y + 0.6, z: v.z }, true);
    r.body.setAngvel({ x: w.x, y: w.y, z: w.z - kick / Math.max(0.2, y) }, true);
    r.mark = r.best; r.markTime = race!.time; r.still = 0;
    scene.impact(r, 6, null);
    sound.whoosh();
    commentator.extra(`${Name(pick!)} hits the boost! Half points, full shame.`, 'roast', performance.now() / 1000, 6);
    paintBoost();
  }

  // ---------- standings ----------
  let lastBoard = 0;
  const rowsEl = $('rows');
  /** One row per country, kept between frames so overtakes slide instead of redrawing. */
  const boardRows = new Map<Runner, { li: HTMLLIElement; at: number; key: string; moved: number }>();
  let boardRace: Race | null = null;
  const ROW_H = 40;
  function renderBoard(force = false) {
    const now = performance.now();
    if (!race || (!force && now - lastBoard < 120)) return;
    lastBoard = now;
    if (boardRace !== race) { boardRows.clear(); rowsEl.innerHTML = ''; boardRace = race; }
    const st = race.standings();
    rowsEl.style.height = `${st.length * ROW_H}px`;
    st.forEach((r, i) => {
      let row = boardRows.get(r);
      if (!row) {
        const li = document.createElement('li');
        li.style.transform = `translateY(${i * ROW_H}px)`;
        li.tabIndex = 0;
        li.setAttribute('role', 'button');
        li.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); li.click(); } };
        li.onclick = () => {
          const canPick = pickable && race!.time === 0 && !running && countdown === 0;
          if (canPick) {
            sound.unlock();
            sound.tick();
            pick = pick === r.shape.id ? null : r.shape.id;
            paintPicks();
            onPickChange?.();
          } else {
            scene.highlight = scene.highlight === r ? null : r;
          }
          renderBoard(true);
        };
        rowsEl.appendChild(li);
        row = { li, at: i, key: '', moved: 0 };
        boardRows.set(r, row);
      }
      const li = row.li;
      li.dataset.status = r.status;
      li.classList.toggle('hi', scene.highlight === r);
      li.classList.toggle('picked', r.shape.id === pick);
      li.classList.toggle('lead', i === 0);
      if (row.at !== i) {
        li.classList.toggle('up', i < row.at);
        li.classList.toggle('down', i > row.at);
        row.moved = now;
        row.at = i;
        li.style.transform = `translateY(${i * ROW_H}px)`;
      } else if (row.moved && now - row.moved > 1600) { li.classList.remove('up', 'down'); row.moved = 0; }
      const metric =
        r.status === 'finished' ? `${r.finishTime!.toFixed(2)} s`
        : `${Math.max(0, r.distance).toFixed(1)} m`;
      const note =
        r.status === 'stopped' ? (race!.opts.arena === 'shared' ? 'towed' : 'stuck') : r.status === 'toppled' ? 'fell over'
        : r.status === 'fell' ? 'in the gap'
        : r.status === 'rolling' && race!.time > 0 ? `${r.speed.toFixed(1)} m/s` : '';
      const odds = pickable && race!.time === 0 && !running && countdown === 0 && chances.has(r.shape.id);
      const html = `<span class="pos">${i + 1}</span>${flagImg(r.shape.id)}<span class="nm">${r.shape.id === pick ? '★ ' : ''}${esc(r.shape.name)}</span>` +
        (odds ? `<span class="metric odds">${oddsText(chances.get(r.shape.id)!)}<em>${pickPoints(chances.get(r.shape.id)!, 1, race!.runners.length, false)} pts</em></span>` : `<span class="metric">${metric}<em>${note}</em></span>`);
      if (html !== row.key) { li.innerHTML = html; row.key = html; }
    });
    $('clock').textContent = `${(replay ? replay.t : race.time).toFixed(2)} s${slow < 1 && !replay ? ' · slow-mo' : ''}`;
    paintBoost();
  }
  let onPickChange: (() => void) | null = null;

  // ---------- replay ----------
  const idxOf = () => new Map(race!.runners.map((r, i) => [r, i]));
  /** Build the highlights: the start from the helicopter, the best moment side-on, then the finish. */
  function highlightSegments(): Segment[] {
    const st = race!.standings();
    const fin = st.filter(r => r.status === 'finished');
    const t1 = fin.length ? fin[0].finishTime! : race!.time;
    const segs: Segment[] = [];
    if (t1 > 6) segs.push({ t0: 0, t1: 2.2, rate: 1, cam: 'heli', label: 'The start' });
    const score = (m: Moment) => (m.kind === 'air' ? m.value * 1.6 : m.kind === 'crash' ? m.value * 0.8 : 3.5);
    const best = [...mo.list].filter(m => m.t > 1 && m.t < t1 - 1.5).sort((a, b) => score(b) - score(a));
    const picked: Moment[] = [];
    for (const m of best) {
      if (picked.length >= 2) break;
      if (picked.every(p => Math.abs(p.t - m.t) > 3)) picked.push(m);
    }
    picked.sort((a, b) => a.t - b.t);
    for (const m of picked) {
      const nm = m.runner.shape.name;
      const label = m.kind === 'air' ? `Big air · ${nm} · ${m.value.toFixed(1)} m` : m.kind === 'crash' ? `Crash · ${nm} and ${m.other?.shape.name ?? ''}` : `Into the hole · ${nm}`;
      segs.push({ t0: Math.max(0, m.t - 1.3), t1: m.t + 1.2, rate: 0.4, cam: 'side', follow: m.runner, label });
    }
    if (fin.length) {
      const focus = fin.length >= 2 && fin[1].finishTime! - fin[0].finishTime! < 0.6 ? [fin[0], fin[1]] : [fin[0]];
      segs.push({ t0: Math.max(0, t1 - 1.6), t1: Math.min(race!.time, t1 + 1.0), rate: 0.3, cam: 'finish', focusZ: focus.reduce((s, r) => s + r.z, 0) / focus.length, label: 'The finish' });
    } else {
      segs.push({ t0: Math.max(0, race!.time - 4), t1: race!.time, rate: 0.6, cam: 'chase', label: 'The end' });
    }
    return segs;
  }
  // ---------- the podium ceremony ----------
  let ceremonyTimer = 0;
  /** Set by the game modes: a cup's early rounds don't get a podium (two countries, many matches). */
  let autoCeremony = true;
  function ceremonyWorthy() {
    if (!race || !race.done || !race.runners.some(r => r.status === 'finished')) return false;
    // Three or more on the hill, or a final: the World Cup's (two finalists, one trophy) or the knockout's last round.
    return race.runners.length >= 3 || (game === 'cup' && !!cup?.done && race.runners.length === 2 && !replay) || (koFinal() && race.runners.length >= 2);
  }
  /** The knockout round that just crowned the last country rolling. */
  function koFinal() { return game === 'ko' && ko?.alive.length === 1 && !replay; }
  function startCeremony() {
    clearTimeout(ceremonyTimer);
    if (!race || !ceremonyWorthy() || replay) return;
    const st = race.standings();
    scene.startCeremony(st.slice(0, 3));
    document.body.classList.add('ceremony');
    music.setMode('podium');
    sound.cheer(true);
    const fin = st.filter(r => r.status === 'finished');
    const win = fin[0];
    const row = (r: Runner, i: number) => {
      const val = r.status === 'finished'
        ? (i === 0 ? `${r.finishTime!.toFixed(2)} s` : `+${(r.finishTime! - win.finishTime!).toFixed(2)} s`)
        : `${Math.max(0, r.best).toFixed(1)} m`;
      return `<li class="p${i + 1}"><b>${i + 1}</b>${flagImg(r.shape.id)}<span>${esc(r.shape.name)}</span><em>${val}</em></li>`;
    };
    const you = lastPick && race.runners.some(r => r.shape.id === lastPick!.id)
      ? `<p class="you">You backed ${esc(byId.get(lastPick.id)!.name)}: ${ordinal(lastPick.place)}${lastPick.pts ? `, +${lastPick.pts} points` : ''}</p>` : '';
    $('podiumCard').innerHTML = `
      <p class="kicker">${esc(raceTitle())}</p>
      <h2>${game === 'cup' && cup?.done ? `${esc(win.shape.name)} win the World Cup` : koFinal() ? `${esc(win.shape.name)} wins the knockout` : `${esc(win.shape.name)} wins`}</h2>
      <ol>${st.slice(0, 3).map(row).join('')}</ol>
      ${you}
      <div class="acts">
        ${rec.times.length > 1 ? '<button class="ghost" data-act="hl">Highlights</button>' : ''}
        ${rec.times.length > 1 && ClipRecorder.supported ? '<button class="ghost" data-act="clip">Save clip</button>' : ''}
        <button class="ghost" data-act="share">Share</button>
        <button class="primary" data-act="done">${game === 'free' ? 'Roll again' : 'Back to the hill'}</button>
      </div>`;
    $('podiumCard').hidden = false;
    const shareInfo = {
      kicker: raceTitle(),
      winner: win.shape.name,
      rows: st.slice(0, 3).map((r, i) => ({
        id: r.shape.id, name: r.shape.name,
        value: r.status === 'finished' ? (i === 0 ? `${r.finishTime!.toFixed(2)} s` : `+${(r.finishTime! - win.finishTime!).toFixed(2)} s`) : `${Math.max(0, r.best).toFixed(1)} m`,
      })),
      you: lastPick ? `I backed ${byId.get(lastPick.id)!.name}: ${ordinal(lastPick.place)}${lastPick.pts ? `, +${lastPick.pts} points` : ''}` : undefined,
    };
    $('podiumCard').querySelectorAll<HTMLButtonElement>('button').forEach(b => {
      b.onclick = async () => {
        const act = b.dataset.act;
        if (act === 'share') {
          b.disabled = true;
          const blob = await shareCard(shareInfo);
          b.disabled = false;
          if (!blob) return;
          const file = new File([blob], `roll-call-${today()}.png`, { type: 'image/png' });
          if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
            navigator.share({ files: [file], title: 'Roll Call' }).catch(() => {});
          } else {
            const a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = file.name;
            a.click();
            setTimeout(() => URL.revokeObjectURL(a.href), 10000);
            b.textContent = 'Saved';
          }
          return;
        }
        endCeremony();
        if (act === 'hl') startReplay();
        else if (act === 'clip') startClip();
        else if (act === 'done' && game === 'free') { build(); go(); }
      };
    });
  }
  function endCeremony() {
    clearTimeout(ceremonyTimer);
    const was = scene.inCeremony || document.body.classList.contains('ceremony');
    if (scene.inCeremony) { scene.endCeremony(); scene.cutNext = true; }
    document.body.classList.remove('ceremony');
    $('podiumCard').hidden = true;
    if (was) music.setMode('finish');
  }
  function raceTitle(): string {
    if (!race) return '';
    const c = COURSES.find(c => c.id === race!.opts.course)?.name ?? 'Hill';
    const w = WEATHERS.find(x => x.id === (setup?.weather ?? 'sun'))!.name;
    const mode = game === 'daily' ? `Daily #${rollNumber(today())}` : game === 'cup' ? 'World Cup' : game === 'ko' ? 'Knockout' : 'Free roll';
    return `${mode}, ${c}, ${race.opts.length} m at ${race.opts.slopeDeg}°, ${w.toLowerCase()}`;
  }
  $('podiumBtn').onclick = startCeremony;
  window.addEventListener('keydown', e => { if (e.key === 'Escape' && scene.inCeremony) endCeremony(); });

  function startReplay() {
    if (!race || !rec.times.length || replay || wiping) return;
    endCeremony();
    const r0 = race, a0 = attract;
    wipe(() => { if (race === r0 && attract === a0 && !replay) beginReplay(); });
  }
  function beginReplay() {
    if (!race || !rec.times.length) return;
    const segs = highlightSegments();
    replay = { segs, i: -1, t: 0, cam: scene.cameraMode };
    const idx = idxOf();
    scene.poseOf = r => rec.pose(idx.get(r)!, replay!.t);
    $('replayBadge').hidden = false;
    setCaption('');
    bc.hideBanner();
    nextSegment();
  }
  function nextSegment() {
    if (!replay) return;
    replay.i++;
    const seg = replay.segs[replay.i];
    if (!seg) {
      replay.i--;
      if (!replay.ending) { replay.ending = true; if (clip.active) endReplay(); else wipe(endReplay); }
      return;
    }
    replay.t = seg.t0;
    scene.finishFocus = seg.focusZ ?? null;
    scene.setCameraMode(seg.cam);
    scene.follow = seg.follow ?? null;
    scene.cutNext = true;
    $('replayBadge').textContent = `● Replay · ${seg.label}`;
  }
  function endReplay() {
    if (!replay) return;
    scene.setCameraMode(replay.cam);
    paintCam();
    replay = null;
    scene.poseOf = null;
    scene.finishFocus = null;
    scene.cutNext = true;
    $('replayBadge').hidden = true;
    onReplayEnd?.();
  }
  let onReplayEnd: (() => void) | null = () => { if (clip.active) clipOutro = performance.now() + 2400; };

  // ---------- clips: record the highlights as a video ----------
  const clip = new ClipRecorder();
  let clipOutro = 0;
  function clipCard(): ClipCard {
    const st = race!.standings();
    const fin = st.filter(r => r.status === 'finished');
    return {
      title: fin.length ? `${fin[0].shape.name} wins!` : 'Nobody made it down',
      rows: st.slice(0, 3).map(r => ({
        flag: flagUrl(r.shape.id), name: r.shape.name,
        note: r.status === 'finished' ? `${r.finishTime!.toFixed(2)} s` : `${Math.max(0, r.best).toFixed(1)} m`,
      })),
    };
  }
  function startClip() {
    if (!race || clip.active || !ClipRecorder.supported) return;
    clip.preload(race.runners.map(r => flagUrl(r.shape.id)));
    endCeremony();
    endReplay();
    beginReplay();
    clip.start(scene.renderer.domElement);
    $('clipBtn').innerHTML = `${ICON.rec}<span class="lbl">Recording…</span>`;
    $('clipBtn').classList.add('rec');
  }
  async function finishClip() {
    clipOutro = 0;
    const blob = await clip.stop();
    $('clipBtn').innerHTML = `${ICON.clip}<span class="lbl">Save clip</span>`;
    $('clipBtn').classList.remove('rec');
    if (!blob) return;
    const name = `roll-call-${today()}.${clip.ext}`;
    const file = new File([blob], name, { type: blob.type });
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
      navigator.share({ files: [file], title: 'Roll Call' }).catch(() => {});
      return;
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }

  // ---------- big moments: banners, slow motion, highlights ----------
  function watchMoments(events: ReturnType<Race['drain']>) {
    const r0 = race!;
    for (const e of events) {
      if (e.kind === 'hit' && e.other && e.strength > 2) {
        const last = mo.list.at(-1);
        if (!(last?.kind === 'crash' && r0.time - last.t < 1)) mo.list.push({ t: r0.time, kind: 'crash', runner: e.runner, other: e.other, value: e.strength });
      } else if (e.kind === 'fall') mo.list.push({ t: r0.time, kind: 'fall', runner: e.runner, value: 0 });
    }
    // Big air: track each runner's height off the hill and call it at the top of the arc.
    for (const r of r0.runners) {
      if (r.status !== 'rolling') continue;
      const p = r.body.translation();
      const lift = p.y - r.radius - r0.course.surfaceAt(p.x);
      const pk = mo.peak.get(r) ?? { h: 0, t: 0 };
      if (lift > pk.h) { mo.peak.set(r, { h: lift, t: r0.time }); continue; }
      if (pk.h > 0.8 && lift < pk.h - 0.3) {
        mo.list.push({ t: pk.t, kind: 'air', runner: r, value: pk.h });
        const shown = mo.shownAir.get(r) ?? 0;
        if (pk.h >= 1.5 && pk.h > shown * 1.5 && mo.airBanners < 4) {
          mo.shownAir.set(r, pk.h);
          mo.airBanners++;
          bc.show('Big air', `${r.shape.name} · ${pk.h.toFixed(1)} m`, r.shape.id, 'blue');
          scene.env.cheer(0.6);
        }
        mo.peak.set(r, { h: 0, t: 0 });
      } else if (lift < 0.05) mo.peak.set(r, { h: 0, t: 0 });
    }
    // New leader (once the race has settled, and not every wobble).
    const st = r0.standings().filter(r => r.status === 'rolling' || r.status === 'finished');
    const lead = st[0];
    if (lead && r0.finishedCount === 0 && r0.runners.length > 1) {
      if (lead !== mo.cand) { mo.cand = lead; mo.candSince = r0.time; }
      const now = performance.now();
      if (lead !== mo.leader && r0.time - mo.candSince > 0.8 && r0.time > 3) {
        const first = mo.leader === null;
        mo.leader = lead;
        if (!first && now - mo.lastLeadBanner > 4000) {
          mo.lastLeadBanner = now;
          bc.show('New leader', lead.shape.name, lead.shape.id, 'gold');
          music.sting('lead');
        }
      }
    }
    // Photo finish: the front two will hit the line within a blink of each other.
    const L = r0.opts.length;
    if (!mo.photo && !mo.photoDone && r0.finishedCount === 0 && r0.runners.length > 1) {
      const rolling = r0.runners.filter(r => r.status === 'rolling').sort((a, b) => b.distance - a.distance);
      const [a, b] = rolling;
      if (a && b) {
        const eta = (L - a.distance) / Math.max(0.5, a.speed);
        const behind = (a.distance - b.distance) / Math.max(0.5, b.speed);
        if (eta < 0.6 && behind < 0.12) {
          mo.photo = { a, b, firstAt: null };
          bc.show('Photo finish', `${a.shape.name} v ${b.shape.name}`, undefined, 'red');
          scene.env.cheer(1);
        }
      }
    }
    if (mo.photo) {
      const { a, b } = mo.photo;
      if (mo.photo.firstAt === null && (a.status !== 'rolling' || b.status !== 'rolling')) mo.photo.firstAt = r0.time;
      const settled = (a.status !== 'rolling' && b.status !== 'rolling') || (mo.photo.firstAt !== null && r0.time - mo.photo.firstAt > 0.5) || r0.done;
      if (settled) { mo.photo = null; mo.photoDone = true; }
    }
    slow = mo.photo ? 0.2 : Math.min(1, slow + 0.05);
  }

  // ---------- loop ----------
  let last = performance.now();
  function frame(nowMs: number) {
    const dt = Math.min(0.25, (nowMs - last) / 1000);
    last = nowMs;
    const now = nowMs / 1000;
    if (countdown > 0) {
      // Start lights: one pair on every half second, all five held for a moment nobody can guess, then out.
      const litAt = (c: number) => Math.max(0, Math.min(5, Math.floor((lightsTotal - c - 0.25) / 0.5) + 1));
      const before = litAt(countdown);
      countdown -= dt;
      scene.intro = Math.min(1, 1 - countdown / lightsTotal);
      const after = litAt(countdown);
      if (countdown <= 0) {
        countdown = 0;
        running = true;
        sound.beep(true);
        music.sting('go');
        scene.env.wave();
        music.setMode('race');
        haptic(60);
        paintLights(0, true);
        commentator.start(now);
        updatePlay();
      } else if (after !== before) {
        sound.beep();
        haptic(12);
        paintLights(after);
      }
    }
    if (replay) {
      const seg = replay.segs[replay.i];
      replay.t += dt * seg.rate;
      if (replay.t >= seg.t1) nextSegment();
    } else if (running && race && !race.done) {
      acc += dt * speed * slow;
      let n = 0;
      while (acc >= race.opts.dt && n < 2000) {
        race.step();
        acc -= race.opts.dt;
        n++;
        if (++stepsSinceRec >= 8) { stepsSinceRec = 0; rec.record(race); }
      }
      const events = race.drain();
      for (const e of events) {
        if (attract) { if (e.kind === 'hit') scene.impact(e.runner, e.strength, e.other); continue; }
        if (e.kind === 'hit') {
          if (e.other && e.strength > 1) { sound.crash(e.strength); if (e.strength > 2.5) { if (!calm.matches) scene.shake(Math.min(0.12, e.strength * 0.018)); haptic(20); } }
          else if (speed <= 1) sound.clack(e.strength, e.runner.scale);
          scene.impact(e.runner, e.strength, e.other);
        } else if (e.kind === 'fall') { sound.whistle(); scene.fall(e.runner); scene.env.cheer(0.5); if (!calm.matches) scene.shake(0.05); }
        else if (e.kind === 'finish') { if (e.place === 1) sound.cheer(true); scene.env.cheer(e.place === 1 ? 1 : 0.6); }
      }
      if (!attract) {
        watchMoments(events);
        commentator.update(events, now);
        // The music follows the race: tighter at the front, hotter near the line.
        const st = race.standings().filter(r => r.status === 'rolling' || r.status === 'finished');
        const gap = st.length > 1 ? Math.abs(st[0].distance - st[1].distance) : 20;
        const near = Math.max(0, Math.min(1, (st[0]?.distance ?? 0) / race.opts.length));
        sound.intensity(Math.min(1, Math.max(0.15, 1 - gap / 8) * 0.7 + near * 0.35));
      } else if (race.time > 45) attractRace();
      if (attract && now * 1000 > attractCut) attractNextCam();
    }
    if (attract && running && race?.done && !ended) {
      ended = true;
      running = false;
      const top = race.standings().slice(0, 3);
      attractT = window.setTimeout(() => {
        if (!attract || !race) return;
        if (top.some(r => r.status === 'finished') && top.length >= 3) scene.startCeremony(top);
        attractT = window.setTimeout(() => { if (attract) attractRace(); }, 8000);
      }, 1800);
    }
    if (running && race?.done && !ended) {
      ended = true;
      running = false;
      rec.record(race);
      updatePlay();
      renderBoard(true);
      announce();
      commentator.end(now);
      scorePick(race);
      if (countRace) {
        const news = recordRace(stats, race, hillKey(race, setup?.weather ?? 'sun'));
        if (news.record && race.runners.length > 1) {
          const { runner: rr, time, prev } = news.record;
          if (prev) {
            later(() => { bc.show('Hill record', `${rr.shape.name} · ${time.toFixed(2)} s`, rr.shape.id, 'green'); music.sting('record'); }, 1200);
            commentator.extra(`And that's a new record on this hill! ${Name(rr.shape.id)}, ${time.toFixed(2)} seconds, beating ${prev.id === rr.shape.id ? 'its own' : nameOf(prev.id) + "'s"} ${prev.time.toFixed(2)}.`, 'hype', now, 9);
          }
        }
        if (news.streak && news.streak.n >= 3) commentator.extra(`That's ${news.streak.n} wins in a row for ${nameOf(news.streak.id)}. Dynasty.`, 'hype', now, 7);
      }
      $('replayBtn').hidden = rec.times.length < 2;
      $('clipBtn').hidden = rec.times.length < 2 || !ClipRecorder.supported;
      onEnd?.(race);
      $('podiumBtn').hidden = !ceremonyWorthy();
      const won = race.runners.some(r => r.status === 'finished');
      music.sting(won ? 'win' : 'fail');
      music.setMode('finish');
      if (ceremonyWorthy() && (autoCeremony || koFinal())) ceremonyTimer = window.setTimeout(startCeremony, 4200);
    }
    if (!attract) commentator.flush(now);
    sound.crowd(attract ? 0.15 : scene.env.excitement + (running ? 0.25 : 0.1));
    scene.moverTime = replay ? replay.t : null;
    scene.sync();
    if (race) {
      const idx = replay ? idxOf() : null;
      bc.update(false, pick, idx ? r => (rec.pose(idx.get(r)!, replay!.t)?.p[0] ?? 0) - r.startX : undefined);
    }
    renderBoard();
    scene.render();
    if (clip.active) {
      if (replay) clip.frame(scene.renderer.domElement, replay.segs[replay.i]?.label ?? '');
      else if (performance.now() < clipOutro && race) clip.frame(scene.renderer.domElement, '', clipCard());
      else void finishClip();
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  function updatePlay() {
    const b = $('play');
    b.innerHTML = running ? ICON.pause : ICON.play;
    b.setAttribute('aria-label', running ? 'Pause' : 'Play');
    $('roll').textContent = race && race.time > 0 ? (race.done ? 'Roll again' : running ? 'Rolling…' : 'Keep rolling') : 'Roll!';
    paintPicks();
    gameRefresh?.();
  }

  /** Start (with a countdown), or carry on after a pause. */
  function go() {
    if (!race || race.runners.length === 0 || countdown > 0) return;
    sound.unlock();
    sound.warmVoice();
    endReplay();
    if (race.done) {
      if (game === 'free') build();
      else return;
    }
    if (race.time === 0 && countdown === 0 && !running) {
      if (game === 'daily' && !pick) { flashPickHint(); return; }
      commentator.begin(race, race.runners.find(r => r.shape.id === pick) ?? null);
      const pre = preRaceLine(stats, race, hillKey(race, setup?.weather ?? 'sun'), nameOf);
      if (pre) commentator.extra(pre, 'info', performance.now() / 1000, 5);
      pickable = false;
      lightsTotal = 0.25 + 2.5 + 0.35 + Math.random() * 0.9;
      scene.intro = 0;
      countdown = lightsTotal;
      music.setMode('grid');
      paintLights(0);
      setCaption('');
      onGo?.();
      paintPicks();
      gameRefresh?.();
      return;
    }
    running = true;
    setCaption('');
    updatePlay();
  }
  let onGo: (() => void) | null = null;
  let lightsTotal = 0;
  let lightsOff = 0;
  /** The start lights, on screen and on the gantry. */
  function paintLights(n: number, out = false) {
    const el = $('lights');
    clearTimeout(lightsOff);
    el.hidden = false;
    el.classList.toggle('out', out);
    el.querySelectorAll('i').forEach((l, i) => l.classList.toggle('on', i < n));
    scene.setStartLights(n);
    if (out) lightsOff = window.setTimeout(() => { el.hidden = true; }, 900);
  }
  function haptic(ms: number) { if (matchMedia('(pointer: coarse)').matches) navigator.vibrate?.(ms); }
  const music = { sting: (k: MusicSting) => { if (!attract) sound.sting(k); }, setMode: (m: MusicMode) => { if (!attract) sound.setMusic(m); } };
  let gameRefresh: (() => void) | null = null;

  function flashPickHint() {
    const h = $('pickHint');
    h.hidden = false;
    h.classList.remove('flash');
    void h.offsetWidth;
    h.classList.add('flash');
    $('panel').classList.remove('open');
  }

  // ---------- free-roll controls ----------
  const chips = $('chips');
  function renderChips() {
    chips.innerHTML = '';
    for (const id of state.lineup) {
      const s = byId.get(id)!;
      const b = document.createElement('button');
      b.className = 'chip';
      b.title = `Remove ${s.name}`;
      b.innerHTML = `${flagImg(id)}${esc(s.name)}<span aria-hidden="true">×</span>`;
      b.onclick = () => { state.lineup = state.lineup.filter(x => x !== id); renderChips(); rebuildForGame(); };
      chips.appendChild(b);
    }
    $('count').textContent = `${state.lineup.length}`;
  }

  const search = $<HTMLInputElement>('search');
  const results = $('results');
  function renderResults() {
    const q = search.value.trim().toLowerCase();
    if (!q) { results.hidden = true; return; }
    const hits = shapes.filter(s => !state.lineup.includes(s.id) && s.name.toLowerCase().includes(q)).slice(0, 8);
    results.innerHTML = '';
    for (const s of hits) {
      const li = document.createElement('li');
      li.innerHTML = `${flagImg(s.id)}${esc(s.name)}`;
      li.onmousedown = e => { e.preventDefault(); add(s.id); };
      results.appendChild(li);
    }
    results.hidden = hits.length === 0;
  }
  function add(id: string) {
    if (state.lineup.length >= 40) return;
    state.lineup = [...state.lineup, id];
    search.value = '';
    results.hidden = true;
    renderChips();
    rebuildForGame();
  }
  search.oninput = renderResults;
  search.onblur = () => setTimeout(() => (results.hidden = true), 100);
  search.onkeydown = e => {
    if (e.key === 'Enter') { const first = results.querySelector('li'); first?.dispatchEvent(new MouseEvent('mousedown')); }
  };

  document.querySelectorAll<HTMLButtonElement>('[data-preset]').forEach(b => {
    b.onclick = () => {
      const p = b.dataset.preset!;
      if (p === 'clear') state.lineup = [];
      else if (p === 'random') {
        const pool = [...shapes];
        state.lineup = Array.from({ length: 8 }, () => pool.splice(Math.floor(Math.random() * pool.length), 1)[0].id);
      } else state.lineup = PRESETS[p];
      renderChips();
      rebuildForGame();
    };
  });

  const slider = (id: string, key: keyof Settings, fmt: (v: number) => string) => {
    const input = $<HTMLInputElement>(id);
    const out = $(`${id}Out`);
    input.value = String(state[key]);
    out.textContent = fmt(state[key] as number);
    input.oninput = () => { out.textContent = fmt(+input.value); };
    input.onchange = () => { (state as unknown as Record<string, number>)[key] = +input.value; rebuildForGame(); };
  };
  slider('slope', 'slopeDeg', v => `${v}°`);
  slider('push', 'push', v => (v ? `${v.toFixed(1)} m/s` : 'none'));
  slider('thick', 'thickness', v => `${Math.round(v * 100)} cm`);
  slider('fric', 'friction', v => v.toFixed(2));
  slider('bounce', 'restitution', v => v.toFixed(2));
  const lookHint = () => { $('lookHint').textContent = LOOKS.find(l => l.id === state.look)!.blurb; };
  lookHint();
  const len = $<HTMLSelectElement>('length');
  len.value = String(state.length);
  len.onchange = () => { state.length = +len.value; rebuildForGame(); };
  const courseSel = $<HTMLSelectElement>('course');
  courseSel.innerHTML = COURSES.map(c => `<option value="${c.id}">${c.name}</option>`).join('');
  courseSel.value = state.course;
  const courseHint = () => { $('courseHint').textContent = COURSES.find(c => c.id === state.course)!.blurb; };
  courseHint();
  courseSel.onchange = () => { state.course = courseSel.value as CourseId; courseHint(); paintBuilder(); build(); };

  // ---------- course builder ----------
  const palette = $('blockPalette'), seqEl = $('blockSeq');
  palette.innerHTML = BLOCKS.map(b => `<button data-code="${b.code}" title="${b.name}, ${b.len} m"><i>${b.icon}</i>${b.name}</button>`).join('');
  palette.querySelectorAll<HTMLButtonElement>('button').forEach(b => {
    b.onclick = () => { if (state.customSpec.length < 30) { state.customSpec += b.dataset.code; paintBuilder(); build(); } };
  });
  $('builderClear').onclick = () => { state.customSpec = 'f'; paintBuilder(); build(); };
  $('builderRandom').onclick = () => {
    const n = 5 + Math.floor(Math.random() * 6);
    state.customSpec = Array.from({ length: n }, () => BLOCKS[1 + Math.floor(Math.random() * (BLOCKS.length - 1))].code).join('');
    paintBuilder(); build();
  };
  function paintBuilder() {
    const on = game === 'free' && state.course === 'custom';
    $('builder').style.display = on ? '' : 'none';
    len.disabled = on;
    if (!on) { [...len.options].filter(o => o.value === 'custom').forEach(o => o.remove()); len.value = String(state.length); return; }
    const L = customLength(state.customSpec);
    if (![...len.options].some(o => o.value === 'custom')) len.add(new Option('', 'custom'));
    len.options[len.options.length - 1].textContent = `${L} m (from your blocks)`;
    len.value = 'custom';
    seqEl.innerHTML = [...state.customSpec].map((c, i) => {
      const b = BLOCKS.find(k => k.code === c)!;
      return `<button data-i="${i}" title="Remove ${b.name}"><i>${b.icon}</i>${b.name}<span>×</span></button>`;
    }).join('') || '<p class="hint">Add some blocks.</p>';
    seqEl.querySelectorAll<HTMLButtonElement>('button').forEach(b => {
      b.onclick = () => { const i = +b.dataset.i!; state.customSpec = state.customSpec.slice(0, i) + state.customSpec.slice(i + 1); paintBuilder(); build(); };
    });
    // The hill's profile, side on.
    const c = buildCourse('custom', L, state.seed, state.customSpec);
    const W = 280, H = 60;
    let lo = 0;
    for (let x = 0; x <= L; x += 0.5) lo = Math.min(lo, c.groundAt(x) > -5 ? c.groundAt(x) : lo);
    const sy = (y: number) => 14 + ((0 - y) / Math.max(1.5, -lo + 0.6)) * (H - 26);
    const sx = (x: number) => (x / L) * W;
    let d = '', pen = false;
    for (let x = 0; x <= L; x += L / 400) {
      const g = c.groundAt(x);
      if (g < -5) { pen = false; continue; }
      let y = g;
      for (const p of c.pieces) if (p.kind === 'profile') {
        const xs = p.pts.map(q => q[0]);
        if (x >= Math.min(...xs) && x <= Math.max(...xs)) y = Math.max(y, ...p.pts.filter(q => Math.abs(q[0] - x) < L / 300 + 0.3).map(q => q[1]));
      }
      d += `${pen ? 'L' : 'M'}${sx(x).toFixed(1)},${sy(y).toFixed(1)}`;
      pen = true;
    }
    const movers = c.movers.map(m => m.kind === 'wheel'
      ? `<circle cx="${sx(m.x)}" cy="${sy(m.y)}" r="5" class="wheel"/>`
      : `<rect x="${sx(m.x) - 1.5}" y="${sy(m.y) - 7}" width="3" height="7" class="wall"/>`).join('');
    $('profileSvg').innerHTML = `<path d="${d}" class="ground"/>${movers}<line x1="${W - 1}" x2="${W - 1}" y1="0" y2="${H}" class="fin"/>`;
  }
  paintBuilder();
  const weatherSel = $<HTMLSelectElement>('weather');
  weatherSel.innerHTML = WEATHERS.map(w => `<option value="${w.id}">${w.name}</option>`).join('');
  weatherSel.value = state.weather;
  const weatherHint = () => { $('weatherHint').textContent = WEATHERS.find(w => w.id === state.weather)!.blurb; };
  weatherHint();
  weatherSel.onchange = () => { state.weather = weatherSel.value as Weather; weatherHint(); build(); };


  const seg = (id: string, attr: string, get: () => string, set: (v: string) => void) => {
    const root = $(id);
    const paint = () => root.querySelectorAll<HTMLButtonElement>('button').forEach(b => b.classList.toggle('on', b.dataset[attr] === get()));
    root.querySelectorAll<HTMLButtonElement>('button').forEach(b => { b.onclick = () => { set(b.dataset[attr]!); paint(); }; });
    paint();
    return paint;
  };
  const hints = () => {
    $('modeHint').textContent = state.mode === 'upright'
      ? 'Each country can only roll in its own plane: pure rollability.'
      : 'Real 3D: a slow country can wobble and fall flat on its face.';
    $('arenaHint').textContent = state.arena === 'lanes'
      ? 'Everyone gets a lane. No contact.'
      : 'One lane, single file, random grid order. They smash into each other, and marshals tow away anyone stuck.';
    $('reroll').hidden = state.start !== 'random';
  };
  seg('startSeg', 'start', () => state.start, v => { state.start = v as Settings['start']; hints(); build(); });
  seg('modeSeg', 'mode', () => state.mode, v => { state.mode = v as Mode; hints(); rebuildForGame(); });
  seg('arenaSeg', 'arena', () => state.arena, v => { state.arena = v as Arena; hints(); build(); });
  seg('sizeSeg', 'size', () => (state.realSize ? 'real' : 'same'), v => { state.realSize = v === 'real'; build(); });
  seg('speedSeg', 'speed', () => String(speed), v => { speed = +v; });
  // Materials: a look, plus the grip and bounce that go with it (still adjustable).
  seg('lookSeg', 'look', () => state.look, v => {
    const l = LOOKS.find(x => x.id === v)!;
    state.look = l.id;
    state.friction = l.friction;
    state.restitution = l.restitution;
    for (const [id, val, fmt] of [['fric', l.friction, (x: number) => x.toFixed(2)], ['bounce', l.restitution, (x: number) => x.toFixed(2)]] as const) {
      $<HTMLInputElement>(id).value = String(val);
      $(`${id}Out`).textContent = fmt(val);
    }
    lookHint();
    rebuildForGame();
  });
  const paintCam = seg('camSeg', 'cam', () => scene.cameraMode, v => { endReplay(); scene.setCameraMode(v as CameraMode); });
  // Graphics: Ultra (adds ambient occlusion), High (glow, crowds, forests, grass) or Lite for slower machines.
  type Gfx = 'ultra' | 'full' | 'lite';
  let gfx = store.get<Gfx>('roll:gfx', store.get<boolean>('roll:lite', matchMedia('(pointer: coarse)').matches) ? 'lite' : 'full');
  const applyGfx = () => { scene.ultra = gfx === 'ultra'; scene.setLite(gfx === 'lite'); };
  applyGfx();
  const GFX_HINT: Record<Gfx, string> = {
    ultra: 'Adds soft contact shadows and sharper edges. For a strong graphics card.',
    full: 'Glow, grass, crowds and forests. The resolution adjusts itself to stay smooth.',
    lite: 'Fewer trees and people, no grass or glow. Smoother on slower machines.',
  };
  const gfxHint = () => { $('gfxHint').textContent = GFX_HINT[gfx]; };
  gfxHint();
  seg('gfxSeg', 'gfx', () => gfx, v => { gfx = v as Gfx; store.set('roll:gfx', gfx); applyGfx(); gfxHint(); });
  hints();
  $('reroll').onclick = () => { state.seed = Math.floor(Math.random() * 1e6); build(); };

  $('roll').onclick = go;
  $('reset').onclick = build;
  $('play').onclick = () => {
    sound.unlock();
    if (running) { running = false; updatePlay(); } else go();
  };
  const toggle = (id: string, get: () => boolean, set: (v: boolean) => void) => {
    const b = $(id);
    const paint = () => b.classList.toggle('on', get());
    b.onclick = () => { set(!get()); paint(); };
    paint();
  };
  toggle('labelsBtn', () => scene.showLabels, v => (scene.showLabels = v));
  toggle('xrayBtn', () => scene.xray, v => { scene.xray = v; $('xrayKey').hidden = !v; });
  toggle('sfxBtn', () => sound.sfx, v => { sound.sfx = v; sound.save(); sound.unlock(); });
  const paintMusicBtn = () => $('musicBtn').classList.toggle('on', sound.musicOn);
  $('musicBtn').onclick = () => { sound.setMusicOn(!sound.musicOn); paintMusicBtn(); };
  paintMusicBtn();
  // Commentary voice: AI voices (downloaded once), the browser's own, or off.
  const paintVoiceBtn = () => $('voiceBtn').classList.toggle('on', sound.voice);
  const paintVoiceHint = () => {
    const n = sound.neural, el = $('voiceHint');
    if (!sound.voice) el.textContent = 'No commentary voice. The lines still show on screen.';
    else if (sound.voiceKind === 'basic') el.textContent = aiVoiceSupported ? "Your browser's built-in voice." : "Your browser's built-in voice. AI voices need a browser with WebGPU, like Chrome, Edge or Safari 26.";
    else if (n.state === 'ready') el.textContent = 'George calls the race, Emma does the roasts. AI voices, running on your computer.';
    else if (n.state === 'loading') el.textContent = `Downloading the AI voices, once: ${Math.round(n.progress * 160)} of 160 MB. The basic voice fills in until then.`;
    else if (n.state === 'failed') el.textContent = "The AI voices didn't load here, so it's the basic voice.";
    else el.textContent = 'The AI voices download (160 MB, once) when you first press Roll.';
  };
  const paintVoiceSeg = seg('voiceSeg', 'voice', () => (sound.voice ? sound.voiceKind : 'off'), v => {
    sound.hush();
    sound.voice = v !== 'off';
    if (v !== 'off') sound.voiceKind = v as VoiceKind;
    sound.save();
    sound.unlock();
    sound.warmVoice();
    paintVoiceBtn();
    paintVoiceHint();
  });
  if (!aiVoiceSupported) ($('voiceSeg').querySelector('[data-voice="ai"]') as HTMLButtonElement).disabled = true;
  sound.neural.onState = paintVoiceHint;
  paintVoiceHint();
  toggle('voiceBtn', () => sound.voice, v => { sound.voice = v; sound.save(); if (!v) sound.hush(); else { sound.unlock(); sound.warmVoice(); } paintVoiceSeg(); paintVoiceHint(); });
  $('replayBtn').onclick = () => (replay ? endReplay() : startReplay());
  $('boostBtn').onclick = boost;
  $('clipBtn').onclick = startClip;
  $('panelBtn').onclick = () => $('panel').classList.toggle('open');
  window.addEventListener('keydown', e => {
    if (attract || e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || e.target instanceof HTMLTextAreaElement) return;
    // Behind an open dialog, keys belong to the dialog.
    if (document.querySelector('dialog[open]') || e.metaKey || e.ctrlKey || e.altKey) return;
    const onControl = e.target instanceof HTMLElement && !!e.target.closest('button, a, summary, [role="button"]');
    if (e.code === 'Space' && !onControl) { e.preventDefault(); $('play').click(); }
    if (e.key === 'r' && game === 'free') build();
    if (e.key === 'x') $('xrayBtn').click();
    if (e.key === 'b') boost();
  });

  // ---------- rankings ----------
  const dialog = $<HTMLDialogElement>('rankDialog');
  $('openRank').onclick = () => { renderRankings(); dialog.showModal(); };
  $('closeRank').onclick = () => dialog.close();
  dialog.onclick = e => { if (e.target === dialog) dialog.close(); };
  const rankSearch = $<HTMLInputElement>('rankSearch');
  rankSearch.oninput = () => renderRankings();
  function renderRankings() {
    const q = rankSearch.value.trim().toLowerCase();
    const tbody = $('rankRows');
    tbody.innerHTML = '';
    const rows = rankings?.rows ?? [...shapes].sort((a, b) => a.mustRollDeg - b.mustRollDeg).map((s, i) => ({
      id: s.id, name: s.name, rank: i + 1, score: NaN, finishRate: NaN, mustRollDeg: s.mustRollDeg,
    }));
    for (const r of rows) {
      if (q && !r.name.toLowerCase().includes(q)) continue;
      const tr = document.createElement('tr');
      const inLineup = state.lineup.includes(r.id);
      tr.innerHTML = `<td>${r.rank}</td><td class="c">${flagImg(r.id)}${esc(r.name)}</td>` +
        `<td>${isFinite(r.score) ? r.score.toFixed(1) : '–'}</td>` +
        `<td>${isFinite(r.finishRate) ? Math.round(r.finishRate * 100) + '%' : '–'}</td>` +
        `<td>${r.mustRollDeg.toFixed(1)}°</td>`;
      tr.title = inLineup ? 'In the line-up' : 'Click to add to the line-up';
      if (inLineup) tr.classList.add('in');
      tr.onclick = () => { if (!state.lineup.includes(r.id) && (game === 'free' || game === 'ko')) { add(r.id); renderRankings(); } };
      tbody.appendChild(tr);
    }
  }
  $('method').innerHTML = methodHtml(rankings);

  // ---------- season, records, rivalries ----------
  const seasonDialog = $<HTMLDialogElement>('seasonDialog');
  let seasonView: 'season' | 'all' = 'season';
  $('openSeason').onclick = () => { renderSeason(); seasonDialog.showModal(); };
  $('closeSeason').onclick = () => seasonDialog.close();
  seasonDialog.onclick = e => { if (e.target === seasonDialog) seasonDialog.close(); };
  function renderSeason() {
    const t = seasonView === 'season' ? stats.season : stats.allTime;
    $('seasonTitle').textContent = seasonView === 'season' ? `${seasonName(stats.season.id)} season` : 'All time';
    const p = stats.picks;
    const next = TITLES.find(([pts]) => pts > p.points);
    const rows = Object.entries(t.table).sort((a, b) => b[1].pts - a[1].pts || b[1].wins - a[1].wins).slice(0, 30);
    const courseName = (id: string) => COURSES.find(c => c.id === id)?.name ?? id;
    const weatherName = (id: string) => WEATHERS.find(w => w.id === id)?.name ?? id;
    const recs = Object.entries(stats.records).sort((a, b) => b[1].at.localeCompare(a[1].at)).slice(0, 20);
    const rivals = Object.entries(stats.h2h).sort((a, b) => b[1][0] + b[1][1] - a[1][0] - a[1][1]).slice(0, 10);
    const nm = (id: string) => esc(byId.get(id)?.name ?? id);
    let html = `<div class="you">
        <div><b>${esc(titleFor(p.points))}</b><span>${p.points} points${next ? ` · ${next[0] - p.points} to ${esc(next[1].toLowerCase())}` : ''}</span></div>
        <div><b>${p.right}/${p.n}</b><span>picks right</span></div>
        <div><b>${p.streak}</b><span>in a row now</span></div>
        <div><b>${p.best}</b><span>best streak</span></div>
      </div>
      <p class="hint">Back a country before the off: long shots pay more, a podium pays a share, the boost halves it.</p>
      <div class="seg" id="seasonSeg"><button data-v="season">This month</button><button data-v="all">All time</button></div>
      <h3>League table <small>${t.races} races · ${F1.slice(0, 3).join(', ')}… points for the finishers, like F1</small></h3>`;
    html += rows.length
      ? `<table class="league"><thead><tr><th>#</th><th>Country</th><th>Pts</th><th>Wins</th><th>Podiums</th><th>Races</th></tr></thead><tbody>${rows.map(([id, r], i) =>
          `<tr><td>${i + 1}</td><td><span class="c">${flagImg(id)}${nm(id)}</span></td><td><b>${r.pts}</b></td><td>${r.wins}</td><td>${r.pods}</td><td>${r.starts}</td></tr>`).join('')}</tbody></table>`
      : `<p class="hint">No races yet. Every race you watch, in any mode, counts.</p>`;
    html += `<h3>Hill records</h3>` + (recs.length
      ? `<ul class="recs">${recs.map(([k, r]) => {
          const [course, len, slope, mode, arena, size, weather] = k.split('|');
          const what = [courseName(course), `${len} m`, `${slope}°`, mode === 'free' ? 'free 3D' : '', arena === 'shared' ? 'bumper lane' : '', size === 'real' ? 'real size' : '', weather && weather !== 'sun' ? weatherName(weather).toLowerCase() : ''].filter(Boolean).join(' · ');
          return `<li>${flagImg(r.id)}<span class="w">${esc(what)}</span><b>${r.time.toFixed(2)} s</b><span class="who">${nm(r.id)}</span></li>`;
        }).join('')}</ul>`
      : `<p class="hint">Finish a race to set the first record on that hill.</p>`);
    html += `<h3>Rivalries</h3>` + (rivals.length
      ? `<ul class="rivals">${rivals.map(([k, [a, b]]) => {
          const [x, y] = k.split('|');
          return `<li>${flagImg(x)}<span>${nm(x)}</span><b>${a}–${b}</b><span>${nm(y)}</span>${flagImg(y)}</li>`;
        }).join('')}</ul>`
      : `<p class="hint">Head-to-head records build up as the same countries meet.</p>`);
    $('seasonBody').innerHTML = html;
    $('seasonBody').querySelectorAll<HTMLButtonElement>('#seasonSeg button').forEach(b => {
      b.classList.toggle('on', b.dataset.v === seasonView);
      b.onclick = () => { seasonView = b.dataset.v as 'season' | 'all'; renderSeason(); };
    });
  }

  // =====================================================================
  // Games
  // =====================================================================

  function switchGame(g: Game) {
    game = g;
    // Knockout rounds come thick and fast: the podium is there on its button instead.
    autoCeremony = g !== 'ko';
    setTimeout(paintBuilder);
    document.querySelectorAll<HTMLElement>('[data-only]').forEach(el => {
      el.hidden = !el.dataset.only!.split(' ').includes(g);
    });
    document.querySelectorAll<HTMLButtonElement>('#games button').forEach(b => b.classList.toggle('on', b.dataset.game === g));
    onPickChange = null;
    onGo = null;
    gameRefresh = null;
    $('panel').scrollTop = 0;
    writeHash();
    if (g === 'free') build();
    else if (g === 'daily') enterDaily();
    else if (g === 'cup') enterCup();
    else enterKo();
  }
  /** After a free-roll control changes: rebuild what this game is showing. */
  function rebuildForGame() {
    if (game === 'free') build();
    else if (game === 'ko' && !ko) enterKo();
  }
  document.querySelectorAll<HTMLButtonElement>('#games button').forEach(b => {
    b.onclick = () => { if (b.dataset.game !== game) switchGame(b.dataset.game as Game); };
  });

  // ---------------------------------------------------------------- daily
  interface DailyRecord { pick: string; winner: string; place: number; sent?: boolean }
  const COURSE_CYCLE: CourseId[] = ['plain', 'bumps', 'hump', 'cobbles', 'stairs', 'jump', 'gauntlet'];

  function dailySetup(date: string): { setup: Setup; standings: string[] } {
    const cacheKey = `roll:dailySetup:v1:${date}`;
    const cached = store.get<{ setup: Setup; standings: string[] } | null>(cacheKey, null);
    if (cached) return cached;
    let chosen: { setup: Setup; standings: string[] } | null = null;
    for (let attempt = 0; attempt < 8 && !chosen; attempt++) {
      const rng = mulberry32(hashSeed(`roll-call/daily/${date}/${attempt}`));
      const lineup = shuffle(POOL, rng).slice(0, 8);
      const course = COURSE_CYCLE[(rollNumber(date) - 1 + attempt) % COURSE_CYCLE.length];
      const s: Setup = {
        lineup, slopeDeg: 20 + Math.round(rng() * 20) / 2, length: 40, course, courseSeed: Math.floor(rng() * 1e6),
        arena: 'lanes', realSize: false, mode: 'upright', push: 0,
        thickness: DEFAULTS.thickness, friction: DEFAULTS.friction, restitution: DEFAULTS.restitution,
        angles: lineup.map(() => rng() * Math.PI * 2),
      };
      const st = runHeadless(s);
      const fin = st.filter(r => r.status === 'finished').length;
      // A good daily: a real winner, and a few who don't make it.
      if ((fin >= 2 && fin <= 6) || attempt === 7) chosen = { setup: s, standings: st.map(r => r.shape.id) };
    }
    store.set(cacheKey, chosen);
    return chosen!;
  }

  function enterDaily() {
    const date = today();
    const num = rollNumber(date);
    const box = $('dailyBox');
    box.innerHTML = `<p class="loading">Setting up today's hill…</p>`;
    // Let the panel paint before the (short) check runs.
    setTimeout(() => {
      if (game !== 'daily') return;
      const { setup: s, standings } = dailySetup(date);
      const winner = standings[0];
      const key = `roll:daily:${date}`;
      let record = store.get<DailyRecord | null>(key, null);
      let stats: PickStats | null = null;
      const course = COURSES.find(c => c.id === s.course)!;

      const paint = () => {
        const played = !!record;
        const done = !!race?.done && race.time > 0;
        const showResult = played && (done || record!.sent);
        let html = `<h2>Roll Call #${num}</h2>
          <div class="daily-card">
            <div class="dc-row"><b>${course.name}</b><span>${s.slopeDeg}° · ${s.length} m · random tilts</span></div>
            <p class="hint">${course.blurb}</p>
            <div class="mini-flags">${s.lineup.map(id => `<span title="${esc(byId.get(id)!.name)}">${flagImg(id)}</span>`).join('')}</div>
          </div>`;
        if (!played) {
          html += pick
            ? `<p class="step">You're backing <b>${esc(Name(pick))}</b>. One pick a day, no take-backs.</p>`
            : `<p class="step"><b>1.</b> Tap a country in the standings to back it to win.<br><b>2.</b> Roll. Everyone gets the same hill today.</p>`;
          html += `<button id="dailyGo" class="primary" ${pick ? '' : 'disabled'}>${pick ? `Roll with ${esc(Name(pick))}` : 'Pick a country first'}</button>`;
        } else if (!showResult) {
          html += `<p class="step">You backed <b>${esc(Name(record!.pick))}</b>. Roll to see how it does.</p>`;
          html += `<button id="dailyGo" class="primary">${race && race.time > 0 && !race.done ? 'Rolling…' : 'Roll!'}</button>`;
        } else {
          const right = record!.pick === winner;
          html += `<div class="verdict ${right ? 'good' : 'bad'}">${right
            ? `<b>You called it.</b> ${esc(Name(winner))} won.`
            : `<b>${esc(Name(winner))}</b> won. You backed ${esc(nameOf(record!.pick))}, who came ${ordinal(record!.place)}.`}</div>`;
          if (stats && stats.total > 0) {
            const top = Object.entries(stats.picks).sort((a, b) => b[1] - a[1]).slice(0, 3);
            html += `<div class="stats"><p><b>${stats.total}</b> ${stats.total === 1 ? 'player has' : 'players have'} rolled today. <b>${Math.round((stats.right / stats.total) * 100)}%</b> called it.</p>
              <ul>${top.map(([id, n]) => `<li>${flagImg(id)}${esc(byId.get(id)?.name ?? id)}<span>${Math.round((n / stats!.total) * 100)}%</span></li>`).join('')}</ul></div>`;
          } else if (rollLive.enabled) html += `<p class="hint">Counting everyone's picks…</p>`;
          html += `<div class="row2"><button id="dailyShare" class="primary">Share</button><button id="dailyAgain" class="ghost">Watch again</button></div>
            <p class="hint">A new hill at midnight.</p>`;
        }
        box.innerHTML = html;
        const goBtn = box.querySelector<HTMLButtonElement>('#dailyGo');
        if (goBtn) goBtn.onclick = go;
        const again = box.querySelector<HTMLButtonElement>('#dailyAgain');
        if (again) again.onclick = () => { loadDaily(); go(); };
        const share = box.querySelector<HTMLButtonElement>('#dailyShare');
        if (share) share.onclick = () => {
          const text = shareText();
          if (navigator.share && matchMedia('(pointer: coarse)').matches) navigator.share({ text }).catch(() => {});
          else navigator.clipboard.writeText(text).then(() => { share.textContent = 'Copied!'; setTimeout(() => (share.textContent = 'Share'), 1500); });
        };
      };

      const shareText = () => {
        const right = record!.pick === winner;
        const podium = standings.slice(0, 3).map((id, i) => ['🥇', '🥈', '🥉'][i] + flagEmoji(id)).join(' ');
        return `Roll Call #${num} 🏔️\nBacked ${flagEmoji(record!.pick)} ${Name(record!.pick)}: ${right ? '✅ called it' : `❌ came ${ordinal(record!.place)}`}\n${podium}\n${location.origin}/roll/#g=daily`;
      };

      const fetchStats = async () => {
        stats = await rollLive.stats(date);
        if (game === 'daily') paint();
      };

      const loadDaily = () => {
        load({ ...s, weather: (['sun', 'sunset', 'night'] as Weather[])[hashSeed(date) % 3] }, {
          pickable: !record,
          count: !record?.sent,
          pick: record?.pick ?? null,
          onEnd: () => {
            if (record && !record.sent) {
              record.sent = true;
              store.set(key, record);
            }
            paint();
            void fetchStats();
          },
        });
      };

      onPickChange = paint;
      gameRefresh = () => { if (game === 'daily') paint(); };
      onGo = () => {
        if (record || !pick) return;
        record = { pick, winner, place: standings.indexOf(pick) + 1 };
        store.set(key, record);
        rollLive.send(date, pick, pick === winner);
      };
      loadDaily();
      paint();
      if (record?.sent) void fetchStats();
    }, 30);
  }

  // ---------------------------------------------------------------- World Cup
  interface Cup { teams: string[]; rounds: string[][]; backed: string | null; done: boolean }
  const ROUND_NAMES = ['Round of 16', 'Quarter-finals', 'Semi-finals', 'Final'];
  const ROUND_COURSES: CourseId[] = ['plain', 'bumps', 'hump', 'gauntlet'];
  let cup: Cup | null = store.get<Cup | null>('roll:cup', null);
  const saveCup = () => store.set('roll:cup', cup);

  /** Teams in round k (0 = R16). */
  const roundTeams = (c: Cup, k: number) => (k === 0 ? c.teams : c.rounds[k - 1]);
  /** The next match to play, or null when the cup is over. */
  function nextMatch(c: Cup): { round: number; index: number; a: string; b: string } | null {
    for (let k = 0; k < 4; k++) {
      const teams = roundTeams(c, k);
      if (!teams || teams.length < 2 ** (4 - k)) return null;
      const played = c.rounds[k]?.length ?? 0;
      if (played < teams.length / 2) return { round: k, index: played, a: teams[played * 2], b: teams[played * 2 + 1] };
    }
    return null;
  }
  function matchSetup(round: number, a: string, b: string): Setup {
    const rng = mulberry32(Math.floor(Math.random() * 1e9));
    return {
      lineup: [a, b], slopeDeg: 25, length: 40, course: ROUND_COURSES[round], courseSeed: Math.floor(rng() * 1e6),
      arena: 'lanes', realSize: false, mode: 'upright', push: 0,
      thickness: DEFAULTS.thickness, friction: DEFAULTS.friction, restitution: DEFAULTS.restitution,
      angles: [rng() * Math.PI * 2, rng() * Math.PI * 2],
      // The final is under the floodlights.
      weather: (['sun', 'sun', 'sunset', 'night'] as Weather[])[round],
    };
  }
  function recordWinner(c: Cup, round: number, id: string) {
    // Never more winners than matches in a round (a stale match finishing after "simulate").
    if ((c.rounds[round]?.length ?? 0) >= roundTeams(c, round).length / 2) return;
    (c.rounds[round] ??= []).push(id);
    if (round === 3) c.done = true;
    saveCup();
  }

  function newCup(kind: 'football' | 'biggest' | 'random' | 'lineup') {
    let teams: string[];
    if (kind === 'football') teams = FOOTBALL;
    else if (kind === 'biggest') teams = [...shapes].filter(s => !OBSCURE.has(s.id)).sort((a, b) => b.areaKm2 - a.areaKm2).slice(0, 16).map(s => s.id);
    else if (kind === 'lineup') {
      teams = state.lineup.slice(0, 16);
      const rest = shuffle(POOL.filter(id => !teams.includes(id)), Math.random);
      while (teams.length < 16) teams.push(rest.pop()!);
    } else teams = shuffle(POOL, Math.random).slice(0, 16);
    cup = { teams: shuffle(teams, Math.random), rounds: [], backed: null, done: false };
    saveCup();
    enterCup();
  }

  function enterCup() {
    const box = $('cupBox');
    if (!cup) {
      // The last cup's repaint would draw the finished bracket straight back over this screen.
      gameRefresh = null;
      box.innerHTML = `<h2>World Cup</h2>
        <p class="step">Sixteen countries, head-to-head races, random tilts so anything can happen. Back a champion and see if you're right.</p>
        <p class="hint">Rounds get harder: plain hill, speed bumps, the hump, then the gauntlet for the final.</p>
        <div class="choices">
          <button data-cup="football" class="primary">Football nations</button>
          <button data-cup="biggest" class="ghost">16 biggest countries</button>
          <button data-cup="random" class="ghost">16 at random</button>
          <button data-cup="lineup" class="ghost">From my free-roll line-up</button>
        </div>`;
      box.querySelectorAll<HTMLButtonElement>('[data-cup]').forEach(b => (b.onclick = () => newCup(b.dataset.cup as 'football')));
      load({ ...matchSetup(0, FOOTBALL[0], FOOTBALL[1]), lineup: [] }, { pickable: false });
      return;
    }
    const c = cup;
    const m = nextMatch(c);
    const paint = () => {
      const m = nextMatch(c);
      const playingNow = !!race && !race.done && (race.time > 0 || running || countdown > 0);
      let html = `<h2>World Cup</h2>`;
      if (!c.backed && !c.rounds.length) {
        html += `<p class="step">Back a champion before kick-off (optional):</p>
          <div class="team-grid">${c.teams.map(id => `<button class="team" data-back="${id}">${flagImg(id)}${esc(byId.get(id)!.name)}</button>`).join('')}</div>`;
      } else if (c.backed) {
        const alive = !c.done ? isAlive(c, c.backed) : c.rounds[3]?.[0] === c.backed;
        html += `<p class="backed ${alive ? '' : 'out'}">Your champion: ${flagImg(c.backed)} <b>${esc(byId.get(c.backed)!.name)}</b> ${alive ? (c.done ? '🏆' : '· still in') : '· knocked out'}</p>`;
      }
      if (c.done) {
        const champ = c.rounds[3][0];
        html += `<div class="verdict good"><b>${esc(Name(champ))}</b> are champions of the hill! ${c.backed ? (c.backed === champ ? 'You called it.' : 'Not who you backed.') : ''}</div>`;
      } else if (m) {
        html += `<div class="match"><span class="rd">${ROUND_NAMES[m.round]} · match ${m.index + 1} of ${roundTeams(c, m.round).length / 2} · ${COURSES.find(x => x.id === ROUND_COURSES[m.round])!.name}</span>
          <div class="vs">${flagImg(m.a)}<b>${esc(byId.get(m.a)!.name)}</b><i>v</i><b>${esc(byId.get(m.b)!.name)}</b>${flagImg(m.b)}</div></div>`;
      }
      html += `<div class="row2">`;
      if (!c.done && race?.done && race.time > 0) html += `<button id="cupNext" class="primary">Next match →</button>`;
      else if (!c.done) html += `<button id="cupPlay" class="primary" ${playingNow ? 'disabled' : ''}>${playingNow ? 'Rolling…' : 'Kick off'}</button>`;
      html += `<button id="cupBracket" class="ghost">Bracket</button></div>`;
      if (!c.done && !playingNow && countdown === 0) html += `<button id="cupSim" class="link">Simulate the rest of the cup →</button>`;
      html += `<button id="cupNew" class="link danger">${c.done ? 'New World Cup' : 'Abandon and start a new cup'}</button>`;
      box.innerHTML = html;
      box.querySelectorAll<HTMLButtonElement>('[data-back]').forEach(b => (b.onclick = () => { c.backed = b.dataset.back!; saveCup(); paint(); }));
      box.querySelector<HTMLButtonElement>('#cupPlay')?.addEventListener('click', go);
      box.querySelector<HTMLButtonElement>('#cupNext')?.addEventListener('click', () => loadMatch());
      box.querySelector<HTMLButtonElement>('#cupBracket')!.onclick = () => openBracket();
      box.querySelector<HTMLButtonElement>('#cupSim')?.addEventListener('click', () => simRest());
      box.querySelector<HTMLButtonElement>('#cupNew')!.onclick = () => { cup = null; saveCup(); enterCup(); };
    };
    const loadMatch = () => {
      const m = nextMatch(c);
      if (!m) { paint(); return; }
      load(matchSetup(m.round, m.a, m.b), {
        pickable: true,
        onEnd: r => {
          // Only if this is still the match the bracket is waiting for.
          const cur = nextMatch(c);
          if (cup !== c || !cur || cur.round !== m.round || cur.index !== m.index) { paint(); return; }
          const st = r.standings();
          const w = st[0].shape.id, l = st[1].shape.id;
          recordWinner(c, m.round, w);
          const now = performance.now() / 1000;
          if (m.round === 3) {
            setCaption(`<b>${esc(byId.get(w)!.name)}</b> win the World Cup!<small>${c.backed ? (c.backed === w ? 'You called it 🏆' : `You backed ${esc(byId.get(c.backed)!.name)}`) : ''}</small>`);
            sound.cheer(true);
            commentator.extra(`${Name(w)} are champions of the world! Or of one hill, anyway.`, 'hype', now);
          } else {
            setCaption(`<b>${esc(byId.get(w)!.name)}</b> go through<small>${esc(byId.get(l)!.name)} go home</small>`);
            commentator.extra(commentator.knockoutLine(st[1]), 'roast', now, 9);
          }
          if (c.backed === l) commentator.extra(`And that's your champion pick gone. ${Name(l)} is out. Unlucky. Well, not unlucky. Bad.`, 'pick', now, 13);
          paint();
        },
      });
      paint();
    };
    const isAlive = (c: Cup, id: string) => {
      let k = 0;
      while (c.rounds[k] && c.rounds[k].length === roundTeams(c, k).length / 2) k++;
      // Still in = in the current round's teams and hasn't lost a match there.
      const teams = roundTeams(c, k);
      if (!teams.includes(id)) return false;
      const i = teams.indexOf(id), match = i >> 1;
      const res = c.rounds[k]?.[match];
      return !res || res === id;
    };
    const simRest = () => {
      if (race && !race.done && (race.time > 0 || running || countdown > 0)) return;
      const btn = $('cupSim');
      btn.textContent = 'Simulating the cup…';
      (btn as HTMLButtonElement).disabled = true;
      setTimeout(simNow, 30);
    };
    const simNow = () => {
      let m2: ReturnType<typeof nextMatch>;
      while ((m2 = nextMatch(c))) {
        const st = runHeadless(matchSetup(m2.round, m2.a, m2.b));
        recordWinner(c, m2.round, st[0].shape.id);
      }
      const champ = c.rounds[3][0];
      // Swap the stale match on the hill for the final's line-up, so it can't be rolled and counted.
      load({ ...matchSetup(3, c.rounds[2][0], c.rounds[2][1]), lineup: [c.rounds[2][0], c.rounds[2][1]] }, { pickable: false, count: false });
      setCaption(`<b>${esc(byId.get(champ)!.name)}</b> win the World Cup!<small>${c.backed ? (c.backed === champ ? 'You called it 🏆' : `You backed ${esc(byId.get(c.backed)!.name)}`) : 'Simulated'}</small>`);
      sound.unlock();
      sound.cheer(true);
      paint();
      openBracket();
    };
    onPickChange = null;
    gameRefresh = () => { if (game === 'cup') paint(); };
    if (m) loadMatch();
    else {
      load({ ...matchSetup(3, c.rounds[2][0], c.rounds[2][1]), lineup: [c.rounds[2][0], c.rounds[2][1]] }, { pickable: false });
      paint();
    }
  }

  function openBracket() {
    const c = cup;
    if (!c) return;
    const d = $<HTMLDialogElement>('cupDialog');
    $('cupTitle').textContent = c.done ? `${byId.get(c.rounds[3][0])!.name} win the World Cup` : 'World Cup';
    let html = '';
    for (let k = 0; k < 4; k++) {
      const teams = roundTeams(c, k) ?? [];
      const n = 2 ** (4 - k);
      html += `<div class="col"><h3>${ROUND_NAMES[k]}</h3><div class="ms">`;
      for (let i = 0; i < n / 2; i++) {
        const a = teams[i * 2], b = teams[i * 2 + 1];
        const w = c.rounds[k]?.[i];
        const team = (id?: string) => id
          ? `<div class="t ${w ? (w === id ? 'w' : 'l') : ''} ${c.backed === id ? 'backed' : ''}">${flagImg(id)}<span>${esc(byId.get(id)!.name)}</span></div>`
          : `<div class="t tbd"><i></i><span>TBD</span></div>`;
        html += `<div class="m">${team(a)}${team(b)}</div>`;
      }
      html += `</div></div>`;
    }
    const champ = c.rounds[3]?.[0];
    html += `<div class="col champ"><h3>Champion</h3><div class="ms">${champ ? `<div class="trophy">🏆${flagImg(champ)}<b>${esc(byId.get(champ)!.name)}</b></div>` : '<div class="trophy tbd">🏆<span>?</span></div>'}</div></div>`;
    $('bracket').innerHTML = html;
    d.showModal();
  }
  $('closeCup').onclick = () => $<HTMLDialogElement>('cupDialog').close();
  $<HTMLDialogElement>('cupDialog').onclick = e => { if (e.target === e.currentTarget) $<HTMLDialogElement>('cupDialog').close(); };

  // ---------------------------------------------------------------- Knockout
  interface Ko { alive: string[]; out: { id: string; round: number }[]; round: number; seed: number }
  let ko: Ko | null = null;
  const KO_COURSES: CourseId[] = ['plain', 'bumps', 'hump', 'cobbles', 'stairs', 'jump', 'gauntlet'];

  function koSetup(k: Ko): Setup {
    const rng = mulberry32(k.seed + k.round * 977);
    const s = setupFromState();
    return {
      ...s, lineup: k.alive, course: KO_COURSES[(k.round - 1) % KO_COURSES.length], courseSeed: Math.floor(rng() * 1e6),
      arena: 'lanes', realSize: false, angles: k.alive.map(() => rng() * Math.PI * 2), grid: undefined,
      friction: state.friction, weather: (['sun', 'sunset', 'night'] as Weather[])[(k.round - 1) % 3],
    };
  }

  function enterKo() {
    const box = $('koBox');
    $('lineupBox').hidden = !!ko;
    const paint = () => {
      $('lineupBox').hidden = !!ko;
      if (!ko) {
        box.innerHTML = `<h2>Knockout</h2>
          <p class="step">Every round, the ones who don't make it down are out: at least the last one, at most half the field. The course changes each round. Last country rolling wins.</p>
          <button id="koStart" class="primary" ${state.lineup.length < 3 ? 'disabled' : ''}>Start with these ${state.lineup.length}</button>
          ${state.lineup.length < 3 ? '<p class="hint">Needs at least 3 countries.</p>' : ''}`;
        box.querySelector<HTMLButtonElement>('#koStart')!.onclick = () => {
          ko = { alive: [...state.lineup], out: [], round: 1, seed: Math.floor(Math.random() * 1e9) };
          loadRound();
        };
        return;
      }
      const k = ko;
      const playingNow = !!race && !race.done && (race.time > 0 || running || countdown > 0);
      const roundOver = race?.done && race.time > 0;
      const champ = k.alive.length === 1 ? k.alive[0] : null;
      let html = `<h2>Knockout · round ${k.round}</h2>`;
      if (!champ) html += `<p class="step"><b>${COURSES.find(x => x.id === KO_COURSES[(k.round - 1) % KO_COURSES.length])!.name}</b> · ${k.alive.length} left</p>`;
      html += `<div class="ko-list">${k.alive.map(id => `<span class="chip still">${flagImg(id)}${esc(byId.get(id)!.name)}</span>`).join('')}
        ${[...k.out].reverse().map(o => `<span class="chip gone" title="Out in round ${o.round}">${flagImg(o.id)}${esc(byId.get(o.id)!.name)}<em>R${o.round}</em></span>`).join('')}</div>`;
      if (champ) html += `<div class="verdict good"><b>${esc(Name(champ))}</b> is the last country rolling!</div><button id="koNew" class="primary">New knockout</button>`;
      else if (roundOver) html += `<button id="koNext" class="primary">Next round →</button>`;
      else html += `<button id="koGo" class="primary" ${playingNow ? 'disabled' : ''}>${playingNow ? 'Rolling…' : `Roll round ${k.round}`}</button>`;
      if (!champ) html += `<button id="koQuit" class="link danger">Stop this knockout</button>`;
      box.innerHTML = html;
      box.querySelector<HTMLButtonElement>('#koGo')?.addEventListener('click', go);
      box.querySelector<HTMLButtonElement>('#koNext')?.addEventListener('click', () => { k.round++; loadRound(); });
      box.querySelector<HTMLButtonElement>('#koNew')?.addEventListener('click', () => { ko = null; enterKo(); });
      box.querySelector<HTMLButtonElement>('#koQuit')?.addEventListener('click', () => { ko = null; enterKo(); });
    };
    const loadRound = () => {
      const k = ko!;
      load(koSetup(k), {
        pickable: true,
        onEnd: r => {
          const st = r.standings();
          const fin = st.filter(x => x.status === 'finished');
          let outCount: number;
          if (fin.length === 0) outCount = Math.max(1, Math.floor(st.length / 2));
          else outCount = Math.max(1, Math.min(st.length - fin.length, Math.ceil(st.length / 2)));
          outCount = Math.min(outCount, st.length - 1);
          const gone = st.slice(st.length - outCount);
          for (const g of gone) k.out.push({ id: g.shape.id, round: k.round });
          k.alive = k.alive.filter(id => !gone.some(g => g.shape.id === id));
          const now = performance.now() / 1000;
          if (gone.length === 1) commentator.extra(commentator.knockoutLine(gone[0]), 'roast', now, 9);
          else commentator.extra(`Out this round: ${gone.map(g => spoken(g.shape)).join(', ')}. Pack your bags, all of you.`, 'roast', now, 9);
          if (k.alive.length === 1) {
            setCaption(`<b>${esc(byId.get(k.alive[0])!.name)}</b> is the last country rolling<small>${k.round} rounds</small>`);
            sound.cheer(true);
            commentator.extra(`${Name(k.alive[0])} wins the knockout! Survived ${k.round} rounds of this nonsense.`, 'hype', now, 12);
          } else {
            setCaption(`<b>${gone.length} out</b><small>${k.alive.length} still rolling</small>`);
          }
          paint();
        },
      });
      paint();
    };
    onPickChange = null;
    gameRefresh = () => { if (game === 'ko') paint(); };
    if (ko) loadRound();
    else { build(); paint(); }
  }

  // ---------- title screen: the menu over a live race ----------
  let attract = false;
  let attractT = 0;
  let attractCut = 0;
  let attractCam = 0;
  let userCam: CameraMode = 'chase';
  const ATTRACT_POOL = [...new Set([...PRESETS.giants, ...PRESETS.g20, 'fr', 'es', 'it', 'jp', 'gb', 'mx', 'eg', 'ng', 'cl', 'no', 'se', 'ua', 'pl', 'tr', 'nz', 'pe'])].filter(id => byId.has(id));
  function attractRace() {
    clearTimeout(attractT);
    const rng = Math.random;
    const pickOne = <T,>(a: T[]) => a[Math.floor(rng() * a.length)];
    const lineup = shuffle([...ATTRACT_POOL], rng).slice(0, 7 + Math.floor(rng() * 4));
    const s: Setup = {
      lineup, slopeDeg: 24 + Math.round(rng() * 16) / 2, length: pickOne([80, 80, 150]),
      course: pickOne<CourseId>(['plain', 'bumps', 'hump', 'jump', 'gauntlet', 'paddles', 'popups', 'stairs']),
      courseSeed: Math.floor(rng() * 1e6), arena: rng() < 0.4 ? 'shared' : 'lanes', realSize: false, mode: 'upright', push: 1.2,
      thickness: DEFAULTS.thickness, friction: DEFAULTS.friction, restitution: DEFAULTS.restitution,
      angles: lineup.map(() => rng() * Math.PI * 2),
      weather: pickOne<Weather>(['sun', 'sunset', 'night', 'sun', 'sunset']),
    };
    load(s, { pickable: false, count: false });
    running = true;
    attractCam = 0;
    scene.setCameraMode('heli');
    scene.cutNext = true;
    attractCut = performance.now() + 5500;
  }
  /** Cut between TV angles, like the coverage between events. */
  function attractNextCam() {
    if (!race) return;
    attractCam++;
    const cams: CameraMode[] = ['heli', 'chase', 'side', 'chase', 'side'];
    const cam = cams[attractCam % cams.length];
    scene.setCameraMode(cam);
    if (cam === 'side') scene.follow = race.standings().find(r => r.status === 'rolling') ?? null;
    if (cam === 'side' && !scene.follow) scene.setCameraMode('chase');
    scene.cutNext = true;
    attractCut = performance.now() + (cam === 'side' ? 3800 : 5200);
  }
  function paintTitle() {
    const date = today();
    const num = rollNumber(date);
    const d = dailySetup(date);
    const course = COURSES.find(c => c.id === d.setup.course)!;
    const rec = store.get<DailyRecord | null>(`roll:daily:${date}`, null);
    const dailyNote = rec
      ? `Played. You backed ${byId.get(rec.pick)?.name ?? rec.pick}: ${ordinal(rec.place)}.`
      : `${d.setup.lineup.length} countries on ${course.name.toLowerCase()}. Pick today's winner.`;
    const nm = cup && !cup.done ? nextMatch(cup) : null;
    const cupNote = nm ? `${ROUND_NAMES[nm.round]} next${cup!.backed ? `, backing ${byId.get(cup!.backed)?.name ?? ''}` : ''}.` : 'Sixteen nations, one bracket, a trophy.';
    const p = stats.picks;
    $('titleModes').innerHTML = `
      <button data-mode="daily" class="m-daily"><span class="m-n">Daily #${num}</span><b>Today's race</b><small>${esc(dailyNote)}</small><kbd>1</kbd></button>
      <button data-mode="cup"><span class="m-n">Tournament</span><b>World Cup</b><small>${esc(cupNote)}</small><kbd>2</kbd></button>
      <button data-mode="ko"><span class="m-n">Survival</span><b>Knockout</b><small>The slowest go out each round. Last one rolling wins.</small><kbd>3</kbd></button>
      <button data-mode="free"><span class="m-n">Sandbox</span><b>Free roll</b><small>Any countries, any hill, any weather. Or build your own course.</small><kbd>4</kbd></button>`;
    $('titleModes').querySelectorAll<HTMLButtonElement>('button').forEach(b => {
      b.onclick = () => leaveTitle(b.dataset.mode as Game);
      b.onmouseenter = () => sound.tick();
    });
    $('titleStats').innerHTML = p.n
      ? `<b>${esc(titleFor(p.points))}</b><span>${p.points} points</span><span>${p.right} of ${p.n} picks right</span>${p.streak > 1 ? `<span>${p.streak} in a row</span>` : ''}`
      : `<b>Hill rookie</b><span>Back a country to start earning points</span>`;
    $('titleSound').textContent = sound.sfx || sound.musicOn ? 'Sound on' : 'Sound off';
  }
  function showTitle() {
    endReplay();
    endCeremony();
    userCam = scene.cameraMode === 'heli' || scene.cameraMode === 'side' ? userCam : scene.cameraMode;
    attract = true;
    document.body.classList.add('title-mode');
    $('panel').classList.remove('open');
    paintTitle();
    $('title').hidden = false;
    sound.hush();
    sound.setMusic('menu');
    attractRace();
  }
  function leaveTitle(g: Game) {
    sound.unlock();
    sound.swish();
    attract = false;
    clearTimeout(attractT);
    scene.endCeremony();
    document.body.classList.remove('title-mode');
    $('title').hidden = true;
    scene.setCameraMode(userCam);
    paintCam();
    sound.setMusic('menu');
    switchGame(g);
  }
  // The title's pill mutes everything (effects, crowd, music, voices) or brings it all back.
  $('titleSound').onclick = () => {
    const on = !(sound.sfx || sound.musicOn);
    sound.sfx = on;
    sound.voice = on;
    if (!on) sound.hush();
    sound.setMusicOn(on);
    sound.save();
    sound.unlock();
    paintTitle(); paintMusicBtn(); paintVoiceBtn(); paintVoiceSeg();
    $('sfxBtn').classList.toggle('on', sound.sfx);
  };
  $('titleSeason').onclick = () => { sound.unlock(); $('openSeason').click(); };
  $('homeBtn').onclick = e => { e.preventDefault(); showTitle(); };
  window.addEventListener('keydown', e => {
    if (!attract || e.target instanceof HTMLInputElement || document.querySelector('dialog[open]')) return;
    if (e.key === 'Enter' && (e.target instanceof HTMLButtonElement || e.target instanceof HTMLAnchorElement)) return;
    const g = ({ '1': 'daily', '2': 'cup', '3': 'ko', '4': 'free', Enter: 'daily' } as Record<string, Game>)[e.key];
    if (g) { e.preventDefault(); leaveTitle(g); }
  });
  // The title's wordmark rolls in letter by letter.
  $('titleWord').innerHTML = [...'Roll Call'].map((c, i) => c === ' ' ? '<span class="sp"> </span>' : `<span style="--i:${i}">${c}</span>`).join('');

  // Icons on the controls.
  $('sfxBtn').innerHTML = ICON.sfx;
  $('voiceBtn').innerHTML = ICON.voice;
  $('musicBtn').innerHTML = ICON.music;
  $('boostBtn').innerHTML = `${ICON.boost}<span class="lbl">Boost</span>`;
  $('podiumBtn').innerHTML = `${ICON.podium}<span class="lbl">Podium</span>`;
  $('replayBtn').innerHTML = `${ICON.replay}<span class="lbl">Highlights</span>`;
  $('clipBtn').innerHTML = `${ICON.clip}<span class="lbl">Save clip</span>`;
  updatePlay();

  renderChips();
  // Shared links go straight to the race they describe; everyone else gets the title.
  if (location.hash.length > 1) switchGame(game);
  else showTitle();
  // A shared link pasted into a tab that's already open only changes the hash: start over from it.
  // (The game's own URL updates use replaceState, which doesn't fire this.)
  window.addEventListener('hashchange', () => location.reload());
  // Audio can be suspended when the tab is hidden or the phone takes a call: wake it on the way back.
  document.addEventListener('visibilitychange', () => { if (!document.hidden && sound.started) sound.unlock(); });
  window.addEventListener('pointerdown', () => { if (sound.started) sound.unlock(); }, { passive: true });
  const bootEl = document.getElementById('boot');
  if (bootEl) {
    requestAnimationFrame(() => bootEl.classList.add('done'));
    setTimeout(() => bootEl.remove(), 1200);
  }
}

function methodHtml(rk: RankingFile | null): string {
  return `
  <h3>How the hill works</h3>
  <p>Each country is its main landmass, drawn with an equal-area projection centred on that country, so
  the shape is true to life (no Mercator-sized Greenland). Every country is scaled to the same area,
  1 m², and cut from the same 12 cm slab, so they all weigh the same. Only the outline differs.
  (Real-size mode is the exception: there each country keeps its true size relative to the others.)</p>
  <p>The physics is <a href="https://rapier.rs" target="_blank" rel="noopener">Rapier</a>, a rigid-body engine,
  stepped 480 times a second. Mass, centre of mass and inertia are worked out exactly from the outline,
  bays, lakes and all.</p>
  <h3>What makes a shape roll</h3>
  <p>On a flat slope only the <b>convex hull</b> touches the ground: imagine a rubber band stretched
  round the country. Bays and fjords never touch. So what matters is how round that band is, and
  whether the weight sits in its middle. Turn on <b>X-ray</b> to see the band, the flat edges a country
  can park on, and its centre of mass.</p>
  <p>Every time a corner of the hull hits the ground the shape loses energy, like the spokes of a
  <i>rimless wheel</i>. Sharp corners lose a lot, gentle ones a little. A long flat edge is a trap:
  the shape can sit on it without moving. The <b>must-roll slope</b> is the steepest slope that still
  has a trap somewhere. Above it, the country can't sit still in any orientation.</p>
  ${rk ? `<h3>How the ranking was made</h3><p>${rk.method}</p>` : ''}
  <h3>Checked against theory</h3>
  <p>Before any country rolled, the engine was tested against hand-worked physics: a disc accelerates at
  ⅔·g·sinθ without skidding; a hexagon, pentagon and square start rolling at exactly 30°, 36° and 45°;
  rolling polygons settle at the speed the rimless-wheel equations predict. All within about 2–3%.</p>`;
}

main();
