// Rare Air: the page. Home, the climb (ask → result), and the summit report.
import './style.css';
import { gsap } from 'gsap';
import { Matcher, type Resolution } from './match.ts';
import { rarities, famLookup, LEVELS, DETOUR, percentile, type FamLookup } from './score.ts';
import { drawRun, drawDaily, inPool, today, dailyNumber, browserStore, Seen, RUN_LENGTH, type ThemeChoice, type TierChoice } from './pool.ts';
import { rng } from './rng.ts';
import { Sound } from './audio.ts';
import { Scene, PEAKS } from './scene.ts';
import { drawMap, loadWorld, type MapMark } from './map.ts';
import { flagUrl } from './flags.ts';
import { KIND_LABEL, type Atlas } from './atlas.ts';
import { introHome, startDemo, stopDemo, resumeDemo, revealOnScroll, scrollTop } from './home.ts';
import { live } from './live.ts';
import { drawPostcard, CARD_W, CARD_H } from './postcard.ts';
import type { Prompt, Rarity, Theme } from './types.ts';

// ------------------------------------------------------------------ setup

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, unknown> = {}, ...kids: (Node | string)[]) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') e.className = String(v);
    else if (k === 'style' || k.startsWith('data-') || k === 'role') e.setAttribute(k, String(v));
    else (e as any)[k] = v;
  }
  e.append(...kids);
  return e;
}

// The prompt bank and the 8,700 places it draws on are big (a few hundred ms to
// parse and build), so they load in their own chunk after the page has drawn and
// the intro has played. Nothing that needs them runs before `dataReady`.
let BANK: Prompt[] = [];
let atlas!: Atlas;
let matcher!: Matcher;
let fam!: FamLookup;
let bankModule!: typeof import('./bank.ts');
let loading: Promise<void> | null = null;
function loadData(): Promise<void> {
  loading ??= import('./bank.ts').then(m => {
    bankModule = m;
    BANK = m.bank();
    atlas = m.atlas;
    matcher = new Matcher(atlas);
    fam = famLookup(atlas);
    document.body.classList.add('ready');
    renderHome();
  });
  return loading;
}
const store = browserStore();
const seen = new Seen(store);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const scene = new Scene($('scene'), $('rail'));

const PACKS: { id: ThemeChoice; label: string; blurb: string }[] = [
  { id: 'all', label: 'Everything', blurb: 'A bit of it all' },
  { id: 'campus', label: 'Campus quiz', blurb: 'Quick-fire, BradyYourTutor style' },
  { id: 'spelling', label: 'Name games', blurb: 'Letters, endings, lengths' },
  { id: 'regions', label: 'Regions', blurb: 'Continents and corners' },
  { id: 'borders', label: 'Neighbours', blurb: 'Who borders whom' },
  { id: 'capitals', label: 'Capitals', blurb: 'Seats of power' },
  { id: 'landmarks', label: 'Landmarks', blurb: 'Towers, ruins, stadiums, wonders' },
  { id: 'cities', label: 'Cities', blurb: 'Big lights, small towns' },
  { id: 'states', label: 'States & provinces', blurb: 'Inside the borders' },
  { id: 'physical', label: 'Rivers, peaks & isles', blurb: 'The lie of the land' },
  { id: 'numbers', label: 'Size & people', blurb: 'Bigger, smaller, busier' },
  { id: 'culture', label: 'Culture', blurb: 'Food, sport, film, language, money' },
  { id: 'flags', label: 'Flags', blurb: 'Stars, stripes, crescents' },
];
const THEME_LABEL = Object.fromEntries(PACKS.map(p => [p.id, p.label])) as Record<Theme, string>;
const TIERS: { id: TierChoice; label: string }[] = [
  { id: 'mixed', label: 'Mixed' },
  { id: 'easy', label: 'Easy' },
  { id: 'medium', label: 'Medium' },
  { id: 'hard', label: 'Hard' },
];

interface Settings { muted: boolean; tier: TierChoice }
const SETTINGS_KEY = 'rare-air:settings';
const settings: Settings = { muted: false, tier: 'mixed' };
try { Object.assign(settings, JSON.parse(store.get(SETTINGS_KEY) ?? '{}')); } catch { /* defaults */ }
const saveSettings = () => store.set(SETTINGS_KEY, JSON.stringify(settings));
const sound = new Sound(settings.muted);

/** Metres climbed per point. A perfect daily (7 × 100) reaches 7,000 m. */
const M_PER_POINT = 10;
const PROMPT_SECONDS = 25;
const MAP_OPEN = 'rare-air:answer-map';
const SPRINT_SECONDS = 60;

// ------------------------------------------------------------------ run state

/** 'past' is an earlier day's climb: the same prompts, kept out of the streak. */
type Mode = 'daily' | 'free' | 'sprint' | 'past';
type Outcome = 'hit' | 'miss' | 'skip' | 'time';
interface Answer { prompt: Prompt; outcome: Outcome; key?: string; rarity?: Rarity; typed?: string; wrong?: string }

const run = {
  mode: 'free' as Mode,
  theme: 'all' as ThemeChoice,
  prompts: [] as Prompt[],
  i: 0,
  answers: [] as Answer[],
  score: 0,
  phase: 'idle' as 'idle' | 'ask' | 'result' | 'done',
  date: '',
  sprintEnd: 0,
  timer: null as gsap.core.Tween | null,
  pending: null as null | { text: string; first: string },
  label: '',
};

// ------------------------------------------------------------------ screens

function show(screen: 'home' | 'play' | 'done' | 'mapq') {
  for (const id of ['home', 'play', 'done', 'mapq']) $(id).hidden = id !== screen;
  document.body.dataset.screen = screen;
  window.scrollTo({ top: 0 });
  scrollTop();
  scene.setView(screen === 'play' ? 'play' : screen === 'done' ? 'done' : 'home');
  sound.place(screen);
  if (!reduced) gsap.fromTo(`#${screen}`, { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.6, ease: 'power3.out' });
}

const fmt = (n: number) => Math.round(n).toLocaleString('en-GB');
const levelOf = (r: Rarity) => (r.detour ? DETOUR : LEVELS[r.level]);
const levelClass = (r?: Rarity) => (!r ? 'miss' : r.detour ? 'detour' : `l${r.level}`);
const levelColor = (r: Rarity) => getComputedStyle(document.documentElement).getPropertyValue(`--${levelClass(r)}`).trim() || '#fff';

// ------------------------------------------------------------------ home

interface DailyRecord { score: number; levels: (number | null)[]; detours?: boolean[]; keys: (string | null)[]; prompts: string[] }
const dailyKey = (date: string) => `rare-air:daily:${date}`;
// A daily climb in progress, saved after every prompt, so leaving the tab and coming
// back carries on from the next prompt instead of starting the climb again.
interface DailyProgress { score: number; prompts?: string[]; answers: { outcome: Outcome; key?: string; points?: number; level?: number; detour?: boolean; share?: number }[] }
/** Best score on an earlier day's climb played late. */
const pastKey = (date: string) => `rare-air:past:${date}`;
const dayName = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const progressKey = (date: string) => `rare-air:daily-progress:${date}`;
function dailyProgress(date: string): DailyProgress | null {
  try {
    const v = JSON.parse(store.get(progressKey(date)) ?? 'null');
    return v && Array.isArray(v.answers) && typeof v.score === 'number' ? v : null;
  } catch { return null; }
}
function saveProgress() {
  const answers = run.prompts.slice(0, run.i + 1).map((p, i) => {
    const a = run.answers[i];
    return a?.rarity ? { outcome: a.outcome, key: a.key, points: a.rarity.points, level: a.rarity.level, detour: a.rarity.detour, share: a.rarity.share } : { outcome: a?.outcome ?? 'skip' };
  });
  store.set(progressKey(run.date), JSON.stringify({ score: run.score, prompts: run.prompts.map(p => p.id), answers } satisfies DailyProgress));
}
function dailyRecord(date: string): DailyRecord | null {
  try { return JSON.parse(store.get(dailyKey(date)) ?? 'null'); } catch { return null; }
}
function dailyHistory(): DailyRecord[] {
  const out: DailyRecord[] = [];
  const d = new Date(`${today()}T12:00:00`);
  for (let i = 0; i < 400; i++) {
    const r = dailyRecord(today(d));
    if (r) out.push(r);
    d.setDate(d.getDate() - 1);
  }
  return out;
}
function streak(): number {
  let n = 0;
  const d = new Date(`${today()}T12:00:00`);
  if (!dailyRecord(today(d))) d.setDate(d.getDate() - 1); // not played today yet: count to yesterday
  while (dailyRecord(today(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

function renderHome() {
  const date = today();
  const rec = dailyRecord(date);
  $('dailyLabel').textContent = rec ? "See today's climb" : "Start today's climb";
  $('dailyMeta').textContent = rec
    ? `Climb #${dailyNumber(date)}: you reached ${fmt(rec.score * M_PER_POINT)} m. A new climb in ${untilMidnight()}.`
    : `Climb #${dailyNumber(date)}, the same seven prompts for everyone today`;

  segment($('tierSeg'), TIERS, settings.tier, v => { settings.tier = v; saveSettings(); renderHome(); });
  if (!BANK.length) return; // packs and counts appear once the bank has loaded
  $('packs').replaceChildren(...PACKS.filter(p => p.id === 'all' || p.id === 'campus' || BANK.some(b => b.theme === p.id)).map(p => {
    const pool = BANK.filter(b => inPool(b, p.id, p.id === 'campus' ? 'mixed' : settings.tier));
    const done = seen.count(pool);
    if (!pool.length) {
      return h('button', { class: 'pack empty', type: 'button', disabled: true }, h('b', {}, p.label), h('span', {}, `No ${settings.tier} prompts in this pack`), h('small', {}, ''));
    }
    const b = h('button', { class: 'pack', type: 'button' },
      h('b', {}, p.label),
      h('span', {}, p.blurb),
      h('i', { class: 'meter', style: `--f:${pool.length ? done / pool.length : 0}` }),
      h('small', {}, `${fmt(done)} of ${fmt(pool.length)} explored`),
    );
    b.onclick = () => start('free', p.id);
    return b;
  }));

  renderPast();
  const hist = dailyHistory();
  const best = Math.max(0, ...hist.map(r => r.score));
  const avg = hist.length ? hist.reduce((a, r) => a + r.score, 0) / hist.length : 0;
  $('logbook').replaceChildren(
    h('h2', {}, 'Logbook'),
    h('dl', {},
      h('div', {}, h('dt', {}, 'Streak'), h('dd', {}, `${streak()}`)),
      h('div', {}, h('dt', {}, 'Climbs'), h('dd', {}, `${hist.length}`)),
      h('div', {}, h('dt', {}, 'Average'), h('dd', {}, hist.length ? `${fmt(avg * M_PER_POINT)} m` : '–')),
      h('div', {}, h('dt', {}, 'Highest'), h('dd', {}, hist.length ? `${fmt(best * M_PER_POINT)} m` : '–')),
    ),
  );
  const sb = Number(store.get('rare-air:sprint-best') ?? 0);
  $('sprintBest').textContent = sb ? `Your best: ${fmt(sb * M_PER_POINT)} m` : '';
  const t = { easy: 0, medium: 0, hard: 0 };
  const live = BANK.filter(p => !p.retired);
  for (const p of live) t[p.tier]++;
  $('bankNote').textContent = `${fmt(live.length)} prompts (${fmt(t.easy)} easy, ${fmt(t.medium)} medium, ${fmt(t.hard)} hard) and ${fmt(atlas.entities.size)} places we know. You won't see a prompt twice until you've seen its whole pack.`;
}

/** The last fortnight's daily climbs, to play late or look back at. */
function renderPast() {
  const d = new Date(`${today()}T12:00:00`), days: HTMLElement[] = [];
  for (let i = 0; i < 14; i++) {
    d.setDate(d.getDate() - 1);
    const date = today(d), n = dailyNumber(date);
    if (n < 1) break;
    const rec = dailyRecord(date), late = store.get(pastKey(date));
    const score = rec ? rec.score : late === null ? null : Number(late);
    const b = h('button', { class: `day${score === null ? '' : ' done'}`, type: 'button', style: `--f:${(score ?? 0) / 700}` }, h('small', {}, dayName(date)), h('b', {}, `#${n}`), h('span', {}, score === null ? 'Not climbed' : `${fmt(score * M_PER_POINT)} m`));
    b.onclick = () => start('past', 'all', undefined, date);
    days.push(h('li', {}, b));
  }
  $('pastDays').replaceChildren(...days);
  $('past').hidden = !days.length;
}

function untilMidnight() {
  const now = new Date();
  const mid = new Date(now);
  mid.setHours(24, 0, 0, 0);
  const mins = Math.round((mid.getTime() - now.getTime()) / 60000);
  return mins >= 60 ? `${Math.floor(mins / 60)} h ${mins % 60} min` : `${mins} min`;
}

function segment<T extends string>(el: HTMLElement, opts: { id: T; label: string }[], value: T, on: (v: T) => void) {
  el.replaceChildren(...opts.map(o => {
    const b = h('button', { type: 'button' }, o.label);
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(o.id === value));
    b.onclick = () => { sound.click(); on(o.id); };
    return b;
  }));
}

// ------------------------------------------------------------------ starting

async function start(mode: Mode, theme: ThemeChoice = 'all', tierOverride?: TierChoice, date = '') {
  sound.unlock();
  if (!BANK.length) {
    document.body.classList.add('waiting');
    await loadData();
    document.body.classList.remove('waiting');
  }
  stopDemo();
  run.mode = mode;
  run.theme = theme;
  run.answers = [];
  run.score = 0;
  run.i = 0;
  scene.reset(0);
  scene.setLanterns([]);
  document.body.dataset.mode = mode;
  if (mode === 'daily') {
    run.date = today();
    run.prompts = drawDaily(BANK, run.date);
    run.label = `Daily climb #${dailyNumber(run.date)}`;
    const rec = dailyRecord(run.date);
    if (rec) return replayDaily(rec);
    const prog = dailyProgress(run.date);
    if (prog && prog.answers.length) {
      run.prompts = byIds(prog.prompts) ?? run.prompts;
      run.answers = prog.answers.slice(0, run.prompts.length).map((a, i) => {
        const p = run.prompts[i];
        const base = a.outcome === 'hit' && a.key ? rarities(p, fam).get(a.key) : undefined;
        const rarity = base && a.points != null ? { ...base, points: a.points, level: (a.level ?? base.level) as Rarity['level'], detour: a.detour ?? base.detour, share: a.share ?? base.share } : base;
        return rarity ? { prompt: p, outcome: 'hit', key: a.key, rarity } : { prompt: p, outcome: a.outcome === 'hit' ? 'miss' : a.outcome };
      });
      run.score = prog.score;
      if (run.answers.length >= run.prompts.length) { run.i = run.prompts.length - 1; return finish(); }
      show('play');
      setAltitude(run.score * M_PER_POINT, 0);
      lightRoute();
      toast(`Welcome back. Carrying on from prompt ${run.answers.length + 1} of ${run.prompts.length}.`);
      return ask(run.answers.length);
    }
  } else if (mode === 'past') {
    run.date = date;
    run.prompts = drawDaily(BANK, date);
    run.label = `Daily climb #${dailyNumber(date)}, ${dayName(date)}`;
    const rec = dailyRecord(date);
    if (rec) return replayDaily(rec);
  } else {
    const tier = mode === 'sprint' || theme === 'campus' ? 'mixed' : tierOverride ?? settings.tier;
    const r = rng(Date.now() ^ Math.floor(Math.random() * 1e9));
    const length = mode === 'sprint' ? 40 : RUN_LENGTH;
    let draw = drawRun(BANK, theme, tier, seen.set, r, length);
    if (draw.recycled) {
      seen.forget(BANK.filter(p => inPool(p, theme, tier)).map(p => p.id));
      draw = drawRun(BANK, theme, tier, seen.set, r, length);
      toast("You've climbed every prompt in this pack. It starts again in a new order.");
    }
    run.prompts = draw.prompts;
    run.label = mode === 'sprint' ? 'Sprint' : theme === 'campus' ? 'Campus quiz' : theme === 'all' && tierOverride ? 'Random climb' : `${THEME_LABEL[theme as Theme] ?? 'Everything'}, ${TIERS.find(t => t.id === tier)!.label.toLowerCase()}`;
    if (mode === 'sprint') {
      run.sprintEnd = performance.now() + SPRINT_SECONDS * 1000;
      scene.setMax(9000);
    }
  }
  show('play');
  setAltitude(0, 0);
  ask(0);
}

/** The prompts a saved climb was played on, if we still have them all. */
function byIds(ids?: string[]): Prompt[] | null {
  const ps = (ids ?? []).map(id => BANK.find(p => p.id === id)).filter((p): p is Prompt => !!p);
  return ps.length && ps.length === ids!.length ? ps : null;
}

function replayDaily(rec: DailyRecord) {
  run.prompts = byIds(rec.prompts) ?? run.prompts;
  run.answers = run.prompts.map((p, i) => {
    const key = rec.keys[i] ?? undefined;
    const valid = !!key && (p.valid.includes(key) || p.lenient.includes(key));
    return { prompt: p, outcome: valid ? 'hit' : 'miss', key: valid ? key : undefined, rarity: valid ? rarities(p, fam).get(key!) : undefined };
  });
  run.score = rec.score;
  finish(true);
}

// ------------------------------------------------------------------ asking

function renderPips() {
  const pips = $('pips');
  if (run.mode === 'sprint') {
    pips.replaceChildren(h('li', { class: 'sprint-count' }, `${run.answers.filter(a => a?.outcome === 'hit').length} found`));
    return;
  }
  pips.replaceChildren(...run.prompts.map((_, i) => {
    const a = run.answers[i];
    return h('li', { class: a ? levelClass(a.rarity) : i === run.i ? 'now' : '' });
  }));
}

function ask(i: number) {
  run.i = i;
  run.phase = 'ask';
  run.pending = null;
  const p = run.prompts[i];
  $('result').hidden = true;
  $('ask').hidden = false;
  $('askTheme').textContent = run.mode === 'sprint' ? THEME_LABEL[p.theme] : `${i + 1} of ${run.prompts.length} · ${THEME_LABEL[p.theme]}`;
  const tier = $('askTier');
  tier.textContent = p.tier;
  tier.dataset.tier = p.tier;
  // The prompt arrives word by word.
  const words = p.text.split(' ');
  $('prompt').replaceChildren(...words.flatMap((w, k) => [h('span', { class: 'w' }, h('span', {}, w)), k < words.length - 1 ? ' ' : '']));
  if (!reduced) gsap.fromTo('#prompt .w > span', { yPercent: 110, rotate: 3 }, { yPercent: 0, rotate: 0, duration: 0.7, ease: 'expo.out', stagger: 0.035 });
  const input = $<HTMLInputElement>('answer');
  input.value = '';
  input.placeholder = `Type ${KIND_LABEL[p.kind].a}…`;
  input.disabled = false;
  $<HTMLButtonElement>('goBtn').disabled = false;
  say('');
  $('offers').replaceChildren();
  renderPips();
  startClock();
  live.prefetch(p.id);
  if (run.prompts[i + 1]) live.prefetch(run.prompts[i + 1].id);
  input.focus({ preventScroll: true });
}

function startClock() {
  run.timer?.kill();
  const burn = $('clock').querySelector('i') as HTMLElement;
  const secs = $('secs');
  const total = run.mode === 'sprint' ? SPRINT_SECONDS : PROMPT_SECONDS;
  const left = run.mode === 'sprint' ? Math.max(0, (run.sprintEnd - performance.now()) / 1000) : PROMPT_SECONDS;
  const st = { t: left };
  let lastTick = -1;
  $('clock').classList.remove('low');
  scene.storm(0);
  run.timer = gsap.fromTo(st, { t: left }, {
    t: 0, duration: left, ease: 'none',
    onUpdate: () => {
      burn.style.transform = `scaleX(${st.t / total})`;
      const s = Math.ceil(st.t);
      secs.textContent = `${s}`;
      if (run.mode !== 'sprint' && run.phase === 'ask') scene.storm(Math.max(0, Math.min(1, (8 - st.t) / 6)));
      if (st.t < 6) {
        $('clock').classList.add('low');
        if (s !== lastTick && run.phase === 'ask') { lastTick = s; sound.tick(s <= 3); }
      }
    },
    onComplete: () => {
      if (run.mode === 'sprint') return finish();
      if (run.phase === 'ask') close('time');
    },
  });
}

function say(msg: string, kind: '' | 'warn' | 'bad' = '') {
  const el = $('say');
  el.textContent = msg;
  el.dataset.kind = kind;
  if (msg && !reduced) gsap.fromTo(el, { autoAlpha: 0, y: -4 }, { autoAlpha: 1, y: 0, duration: 0.25 });
}

function shake() {
  if (reduced) return;
  gsap.fromTo('#form', { x: 0 }, { duration: 0.4, ease: 'none', keyframes: { x: [0, -10, 9, -6, 4, 0] } });
}

function submit(text: string) {
  if (run.phase !== 'ask') return;
  const p = run.prompts[run.i];
  const t = text.trim();
  if (!t) return;
  // Enter again on a "Did you mean…?" accepts the first suggestion.
  if (run.pending && run.pending.text === t) return handle(matcher.choose(run.pending.first, p.kind), t);
  handle(matcher.resolve(t, p.kind, new Set([...p.valid, ...p.lenient])), t);
}

function handle(r: Resolution, typed: string) {
  const p = run.prompts[run.i];
  if (run.phase !== 'ask') return;
  $('offers').replaceChildren();
  run.pending = null;
  switch (r.status) {
    case 'unknown':
      sound.shrug();
      shake();
      return say(`We don't know "${typed}". Check the spelling, or try another.`, 'warn');
    case 'ambiguous':
    case 'suggest': {
      sound.shrug();
      say(r.status === 'ambiguous' ? 'Which one do you mean?' : 'Did you mean…', 'warn');
      run.pending = { text: typed, first: r.options[0].key };
      $('offers').replaceChildren(...r.options.map((o, k) => {
        const b = h('button', { type: 'button', class: k === 0 ? 'offer first' : 'offer' }, o.label);
        if (k === 0) b.append(h('kbd', {}, 'Enter'));
        b.onclick = () => handle(matcher.choose(o.key, p.kind), typed);
        return b;
      }));
      if (!reduced) gsap.from('#offers .offer', { y: 8, autoAlpha: 0, duration: 0.3, stagger: 0.05, ease: 'power2.out' });
      return;
    }
    case 'reject':
      if (r.strike) return wrong(r.label, r.message, typed);
      sound.shrug();
      shake();
      return say(r.message, 'warn');
    case 'match': {
      if (p.valid.includes(r.key) || p.lenient.includes(r.key)) {
        const rarity = rarities(p, fam, live.counts(p.id)).get(r.key)!;
        run.answers[run.i] = { prompt: p, outcome: 'hit', key: r.key, rarity, typed: r.typo ? typed : undefined };
        run.score += rarity.points;
        sound.submit();
        return close('hit');
      }
      return wrong(r.label, `${r.label} doesn't fit.`, typed);
    }
  }
}

function wrong(label: string, message: string, typed: string) {
  const p = run.prompts[run.i];
  run.answers[run.i] = { prompt: p, outcome: 'miss', wrong: label, typed };
  sound.strike();
  shake();
  say(message, 'bad');
  close('miss');
}

function skip() {
  if (run.phase === 'ask') close('skip');
}

/** The prompt is over. */
function close(outcome: Outcome) {
  const p = run.prompts[run.i];
  run.answers[run.i] ??= { prompt: p, outcome };
  seen.add(p.id);
  {
    const a0 = run.answers[run.i];
    live.record(p.id, a0.outcome === 'hit' ? a0.key! : null, run.mode, run.mode === 'daily' ? run.date : undefined);
  }
  if (run.mode === 'daily') saveProgress();
  $<HTMLInputElement>('answer').disabled = true;
  $<HTMLButtonElement>('goBtn').disabled = true;
  run.phase = 'result';
  const a = run.answers[run.i];
  scene.storm(0);
  if (a.outcome === 'miss') { scene.slip(); sound.rockfall(); }

  if (run.mode === 'sprint') {
    // The sprint clock keeps running between prompts.
    if (a.outcome === 'hit') {
      sound.reveal(a.rarity!.detour ? 0 : a.rarity!.level);
      const lv = levelOf(a.rarity!);
      toast(`${atlas.name(a.key!)} · ${lv.name} · +${fmt(lv.points * M_PER_POINT)} m`, levelClass(a.rarity));
      setAltitude(run.score * M_PER_POINT, 0.9);
      lightRoute();
      scene.surge(a.rarity!.level * 0.5, levelColor(a.rarity!));
      const r = $('form').getBoundingClientRect();
      scene.burst(r.left + r.width / 2, r.top, levelColor(a.rarity!), 26 + a.rarity!.level * 10);
    }
    renderPips();
    if (run.i + 1 >= run.prompts.length) return finish();
    setTimeout(() => { if (run.phase === 'result') ask(run.i + 1); }, a.outcome === 'hit' ? 450 : 700);
    return;
  }
  run.timer?.pause();
  renderPips();
  setTimeout(() => result(a), a.outcome === 'hit' ? 260 : 650);
}

// ------------------------------------------------------------------ the result of one prompt

function chip(key: string, r: Rarity, you = false) {
  const e = atlas.get(key)!;
  const li = h('li', { class: `chip ${levelClass(r)}${you ? ' you' : ''}`, title: `${levelOf(r).name} · about ${Math.max(1, Math.round(r.share * 100))} in 100` });
  const url = flagUrl(e.countries[0]);
  if (url) li.append(h('img', { src: url, alt: '', loading: 'lazy', width: 18, height: 13 }));
  li.append(h('span', {}, e.name));
  return li;
}

function result(a: Answer) {
  const p = a.prompt;
  const counts = live.counts(p.id);
  const rs = rarities(p, fam, counts);
  const players = counts ? p.valid.reduce((n, k) => n + (counts[k] ?? 0), 0) : 0;
  const box = $('result');
  $('ask').hidden = true;
  box.hidden = false;
  if (!reduced) gsap.fromTo(box, { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 0.55, ease: 'power3.out' });

  const stamp = $('stamp');
  if (a.outcome === 'hit') {
    const r = a.rarity!;
    const lv = levelOf(r);
    stamp.className = `stamp ${levelClass(r)}`;
    $('stampName').textContent = lv.name;
    $('stampPts').textContent = `+${fmt(lv.points * M_PER_POINT)} m`;
    const pct = Math.max(1, Math.round(r.share * 100));
    const who = r.share < 0.01 ? 'fewer than 1 in 100 people' : `about ${pct} in 100 people`;
    const said = counts?.[a.key!] ?? 0;
    const line = players >= 20
      ? `. ${said === 1 ? 'You were the only one' : `${fmt(said)} of ${fmt(players)} players`} said that.`
      : `. We reckon ${who} would say that.`;
    $('verdict').replaceChildren(h('b', {}, atlas.long(a.key!)), document.createTextNode(line));
    const notes: string[] = [];
    if (a.typed) notes.push(`You typed "${a.typed}"; we read it as ${atlas.name(a.key!)}.`);
    if (r.detour) notes.push(`${atlas.get(a.key!)?.why ? `It counts: ${atlas.get(a.key!)!.why}. ` : 'It fits on some readings, not all. '}Answers like that are a short Detour.`);
    if (p.note) notes.push(p.note);
    $('aside').textContent = notes.join(' ');
    sound.reveal(r.detour ? 0 : r.level);
    const lift = 2.2 + (r.detour ? 0 : r.level) * 0.3;
    setAltitude(run.score * M_PER_POINT, lift);
    lightRoute();
    sound.climb(r.detour ? 0 : r.level, lift);
    scene.surge(r.detour ? 0 : r.level, levelColor(r));
    if (!reduced) {
      gsap.fromTo(stamp, { scale: 1.9, rotate: -8, autoAlpha: 0, filter: 'blur(8px)' }, { scale: 1, rotate: -2, autoAlpha: 1, filter: 'blur(0px)', duration: 0.6, ease: 'back.out(2.2)', delay: 0.15 });
      setTimeout(() => {
        const b = stamp.getBoundingClientRect();
        const lvl = r.detour ? 0 : r.level;
        scene.burst(b.left + b.width / 2, b.top + b.height / 2, levelColor(r), 30 + lvl * 22, 1 + lvl * 0.2);
      }, 380);
    }
  } else {
    stamp.className = 'stamp miss';
    $('stampName').textContent = a.outcome === 'skip' ? 'Skipped' : a.outcome === 'time' ? 'Out of time' : 'Wrong turn';
    $('stampPts').textContent = '+0 m';
    $('verdict').textContent = a.outcome === 'miss' ? `${a.wrong} doesn't fit, so no climb this time.` : 'No climb this time. Here is where others went.';
    $('aside').textContent = p.note ?? '';
    if (a.outcome !== 'skip') sound.miss();
    if (!reduced) gsap.fromTo(stamp, { scale: 1.3, autoAlpha: 0 }, { scale: 1, rotate: -2, autoAlpha: 1, duration: 0.4, ease: 'power3.out', delay: 0.15 });
  }

  const sorted = [...rs].filter(([k]) => p.valid.includes(k)).sort((x, y) => y[1].share - x[1].share);
  const common = sorted.slice(0, 3);
  const rare = sorted.slice(3).slice(-4).reverse();
  $('common').replaceChildren(...common.map(([k, r]) => chip(k, r, k === a.key)));
  $('rarest').replaceChildren(...rare.map(([k, r]) => chip(k, r, k === a.key)));
  $('rarest').parentElement!.hidden = !rare.length;
  $('fitCount').textContent = `Where all ${fmt(p.valid.length + p.lenient.length)} answers are`;
  // The answer map, open unless the player has closed it: shades play in from the
  // most common answers to the rarest, then your own answer pings.
  const mapbox = $<HTMLDetailsElement>('mapbox');
  mapbox.open = store.get(MAP_OPEN) !== '0';
  const marks = marksFor(p, a.key, counts);
  const levels = [...new Set(marks.map(m => m.level))].sort();
  $('mapKey').replaceChildren(...levels.map(l => h('li', { class: `l${l}` }, h('i'), l === 0 && marks.some(m => m.level === 0 && p.lenient.length) ? `${LEVELS[0].name} / ${DETOUR.name}` : LEVELS[l].name)));
  let drawn = false;
  const draw = (animate: boolean) => {
    drawn = true;
    const svg = $('map') as unknown as SVGSVGElement;
    void drawMap(svg, marks).then(() => {
      if (!animate || reduced) return;
      const hits = [...svg.querySelectorAll<SVGElement>('.m-hit, .m-dot:not(.m-you)')];
      const level = (e: Element) => Number([...e.classList].find(c => /^l\d$/.test(c))?.slice(1) ?? 0);
      hits.sort((x, y) => level(x) - level(y));
      gsap.from(hits, { opacity: 0, duration: 0.35, stagger: { amount: Math.min(1.2, hits.length * 0.05) }, delay: 0.5, ease: 'power1.out' });
      const mine = svg.querySelectorAll('.m-you, .m-ping');
      if (mine.length) gsap.from(mine, { opacity: 0, duration: 0.4, delay: 0.6 + Math.min(1.2, hits.length * 0.05) });
    }).catch(() => { /* the map is optional */ });
  };
  mapbox.ontoggle = () => {
    store.set(MAP_OPEN, mapbox.open ? '1' : '0');
    if (mapbox.open && !drawn) draw(false);
  };
  if (mapbox.open) draw(true);
  if (!reduced) gsap.from('#result .chip', { y: 10, autoAlpha: 0, duration: 0.4, stagger: 0.04, ease: 'power2.out', delay: 0.45 });
  $('nextBtn').firstChild!.textContent = run.i + 1 >= run.prompts.length ? 'See your climb ' : 'Keep climbing ';
  $('nextBtn').focus({ preventScroll: true });
}

function marksFor(p: Prompt, you?: string, counts?: Record<string, number>): MapMark[] {
  const rs = rarities(p, fam, counts);
  return [...rs].map(([key, r]) => {
    const e = atlas.get(key)!;
    return { id: e.shade, xy: e.xy, dot: !e.shade || !!e.small, level: r.detour ? 0 : r.level, you: key === you, noZoom: key !== you && p.lenient.includes(key), label: `${atlas.long(key)} · ${levelOf(r).name}` };
  });
}

function next() {
  if (run.phase !== 'result' || run.mode === 'sprint') return;
  sound.click();
  if (run.i + 1 >= run.prompts.length) return finish();
  ask(run.i + 1);
}

function setAltitude(m: number, seconds: number) {
  const el = $('altNum');
  const from = Number(el.dataset.v ?? 0);
  el.dataset.v = String(m);
  const st = { v: from };
  gsap.to(st, { v: m, duration: reduced ? 0 : seconds, ease: 'power2.inOut', onUpdate: () => { el.textContent = fmt(st.v); } });
  void scene.climbTo(m, seconds);
}

/** A lantern on the ridge at the height each answer reached, in its rarity's colour. */
function lightRoute() {
  let m = 0;
  scene.setLanterns(run.answers.filter(a => a?.rarity).map(a => { m += a.rarity!.points * M_PER_POINT; return { m, color: levelColor(a.rarity!) }; }));
}

// ------------------------------------------------------------------ the summit report

function finish(replay = false) {
  run.phase = 'done';
  run.timer?.kill();
  const played = run.answers.filter(Boolean);
  const alt = run.score * M_PER_POINT;
  if (run.mode === 'daily' && !replay) {
    const rec: DailyRecord = {
      score: run.score,
      levels: run.prompts.map((_, i) => (run.answers[i]?.outcome === 'hit' ? run.answers[i].rarity!.level : null)),
      detours: run.prompts.map((_, i) => !!run.answers[i]?.rarity?.detour),
      keys: run.prompts.map((_, i) => run.answers[i]?.key ?? null),
      prompts: run.prompts.map(p => p.id),
    };
    store.set(dailyKey(run.date), JSON.stringify(rec));
  }
  if (run.mode === 'past' && !replay && run.score > Number(store.get(pastKey(run.date)) ?? -1)) store.set(pastKey(run.date), String(run.score));
  if (run.mode === 'sprint') {
    const best = Number(store.get('rare-air:sprint-best') ?? 0);
    if (run.score > best) store.set('rare-air:sprint-best', String(run.score));
  }

  show('done');
  scene.reset(0);
  lightRoute();
  void scene.climbTo(alt, reduced ? 0 : 3.4);
  $('doneKicker').textContent = run.label;
  const num = $('doneAlt');
  const st = { v: 0 };
  gsap.to(st, { v: alt, duration: reduced ? 0 : 3.4, ease: 'power2.inOut', onUpdate: () => { num.textContent = fmt(st.v); } });
  const topped = [...PEAKS].reverse().find(p => alt >= p.m);
  const nextPeak = PEAKS.find(p => alt < p.m);
  $('doneLine').textContent = topped
    ? `Higher than ${topped.name} (${fmt(topped.m)} m, ${topped.where}).${nextPeak ? ` ${fmt(nextPeak.m - alt)} m short of ${nextPeak.name}.` : ''}`
    : `Still in the foothills: ${fmt((nextPeak ?? PEAKS[0]).m - alt)} m short of ${(nextPeak ?? PEAKS[0]).name}.`;
  if (run.mode !== 'sprint') {
    const pct = percentile(run.prompts, fam, run.score);
    $('donePct').textContent = `Higher than about ${Math.min(99, Math.round(pct * 100))}% of climbs on these prompts (our estimate).`;
    // Today's real climbers, once there are enough of them.
    if (run.mode === 'daily') {
      const score = run.score;
      void live.daily(run.date, replay ? null : score).then(hist => {
        if (!hist) return;
        const all = Object.entries(hist).map(([s, n]) => [Number(s), n] as const);
        const total = all.reduce((a, [, n]) => a + n, 0);
        if (total < 20) return;
        const below = all.reduce((a, [s, n]) => a + (s < score ? n : s === score ? n / 2 : 0), 0);
        $('donePct').textContent = `Higher than ${Math.round((below / total) * 100)}% of today's ${fmt(total)} climbers.`;
      });
    }
  } else {
    $('donePct').textContent = `${played.filter(a => a.outcome === 'hit').length} answers in ${SPRINT_SECONDS} seconds.`;
  }
  drawLog(played);
  $('finds').replaceChildren(...played.map((a, i) => {
    const li = h('li', { class: levelClass(a.rarity) });
    const lv = a.rarity ? levelOf(a.rarity) : null;
    const ans = h('span', { class: 'a' });
    if (a.key) {
      const url = flagUrl(atlas.get(a.key)?.countries[0] ?? '');
      if (url) ans.append(h('img', { src: url, alt: '', width: 18, height: 13 }));
      ans.append(atlas.name(a.key));
    } else ans.append(a.outcome === 'skip' ? 'Skipped' : a.outcome === 'time' ? 'Out of time' : a.wrong ? `${a.wrong} (doesn't fit)` : '–');
    li.append(
      h('span', { class: 'n' }, String(i + 1)),
      h('span', { class: 'q' }, a.prompt.text),
      ans,
      h('span', { class: 'lv' }, lv ? lv.name : ''),
      h('span', { class: 'p' }, lv ? `+${fmt(lv.points * M_PER_POINT)} m` : '0 m'),
    );
    return li;
  }));
  if (!reduced) gsap.from('#finds li', { y: 12, autoAlpha: 0, duration: 0.5, ease: 'power3.out', stagger: 0.06, delay: 0.4 });
  $('againBtn').textContent = run.mode === 'daily' || run.mode === 'past' ? 'Free climb' : 'Climb again';
  $('shareMsg').textContent = '';
  $('nextClimb').textContent = run.mode === 'daily' ? `Next daily climb in ${untilMidnight()}.` : '';
  if (!replay) sound.finale(alt >= 3000);
}

/** The climb, prompt by prompt: a stepped line rising with each find. */
function drawLog(played: Answer[]) {
  const svg = $('log') as unknown as SVGSVGElement;
  const W = 640, H = 180, pad = 24;
  const n = Math.max(1, played.length);
  const max = run.mode === 'sprint' ? Math.max(3000, run.score * M_PER_POINT * 1.1) : RUN_LENGTH * 100 * M_PER_POINT;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const x = (i: number) => pad + (i / n) * (W - pad * 2);
  const y = (m: number) => H - pad - (m / max) * (H - pad * 2);
  let alt = 0;
  let d = `M${x(0)},${y(0)}`;
  const dots: string[] = [];
  played.forEach((a, i) => {
    const gain = a.rarity ? levelOf(a.rarity).points * M_PER_POINT : 0;
    d += ` L${x(i + 0.55)},${y(alt)} L${x(i + 1)},${y(alt + gain)}`;
    alt += gain;
    dots.push(`<circle cx="${x(i + 1)}" cy="${y(alt)}" r="5" class="dot ${levelClass(a.rarity)}" />`);
  });
  svg.innerHTML = `<path class="area" d="${d} L${x(n)},${y(0)} Z" /><path class="line" d="${d}" />${dots.join('')}`;
  if (!reduced) {
    const line = svg.querySelector('.line') as SVGPathElement;
    const len = line.getTotalLength();
    gsap.fromTo(line, { strokeDasharray: len, strokeDashoffset: len }, { strokeDashoffset: 0, duration: 2, ease: 'power2.inOut' });
    gsap.from(svg.querySelectorAll('.dot'), { scale: 0, transformOrigin: '50% 50%', duration: 0.4, stagger: 0.25, ease: 'back.out(3)', delay: 0.3 });
  }
}

function shareText(): string {
  const sq = ['🟩', '🟦', '⬜', '🟪', '🟨'];
  const grid = run.answers.filter(Boolean).map(a => (a.outcome !== 'hit' ? '⬛' : a.rarity!.detour ? '🟫' : sq[a.rarity!.level])).join('');
  const head = run.mode === 'daily' || run.mode === 'past' ? `Rare Air #${dailyNumber(run.date)}` : run.mode === 'sprint' ? 'Rare Air sprint' : `Rare Air, ${run.label}`;
  return `${head}: ${fmt(run.score * M_PER_POINT)} m\n${grid}\n${location.origin}${location.pathname}`;
}

async function share() {
  const text = shareText();
  try {
    if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ text });
    else {
      await navigator.clipboard.writeText(text);
      $('shareMsg').textContent = 'Copied. Paste it anywhere.';
    }
  } catch {
    $('shareMsg').textContent = text;
  }
}

/** Save (or, on a phone, share) a picture of the climb. */
async function postcard() {
  const btn = $<HTMLButtonElement>('cardBtn'), msg = $('shareMsg');
  const view = scene.picture(CARD_W, CARD_H);
  if (!view) { msg.textContent = "The mountain picture isn't available in this browser."; return; }
  btn.disabled = true;
  try {
    const css = getComputedStyle(document.documentElement);
    const blob = await drawPostcard(view, {
      alt: run.score * M_PER_POINT, label: run.label, line: $('doneLine').textContent!.split('. ')[0].replace(/\.$/, ''),
      stops: run.answers.filter(Boolean).slice(0, 20).map(a => (a.rarity ? css.getPropertyValue(`--${levelClass(a.rarity)}`).trim() : 'rgba(238,244,255,0.25)')),
    });
    const name = `rare-air-${Math.round(run.score * M_PER_POINT)}m.jpg`, file = new File([blob], name, { type: blob.type });
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] });
    else {
      const a = h('a', { href: URL.createObjectURL(blob), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      msg.textContent = 'Saved to your downloads.';
    }
  } catch (e) {
    if ((e as Error).name !== 'AbortError') msg.textContent = "The picture didn't save. Try again.";
  } finally { btn.disabled = false; }
}

// ------------------------------------------------------------------ little things

let toastTimer = 0;
function toast(msg: string, cls = '') {
  let t = document.querySelector<HTMLElement>('.toast');
  if (!t) { t = h('div', { class: 'toast', role: 'status' }); document.body.append(t); }
  t.textContent = msg;
  t.className = `toast ${cls}`;
  if (!reduced) gsap.fromTo(t, { y: 20, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.35, ease: 'power3.out' });
  else gsap.set(t, { autoAlpha: 1 });
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => gsap.to(t!, { autoAlpha: 0, y: 10, duration: 0.3 }), 2000);
}

scene.onAir = (m, storm, moving) => sound.air(m / 7000, storm, moving);
scene.onPeak = p => {
  if (document.body.dataset.screen !== 'play') return;
  toast(`Passed ${p.name}, ${fmt(p.m)} m`, 'peak');
};

function renderTools() {
  $('soundBtn').innerHTML = sound.muted
    ? '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4zM17 9l4 6M21 9l-4 6"/></svg>'
    : '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4zM16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>';
  $('soundBtn').setAttribute('aria-pressed', String(!sound.muted));
  const light = document.documentElement.dataset.theme === 'light';
  $('themeBtn').innerHTML = light
    ? '<svg viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>'
    : '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
}
function toggleSound() {
  sound.muted = !sound.muted;
  settings.muted = sound.muted;
  saveSettings();
  sound.unlock();
  sound.click();
  renderTools();
}
function toggleTheme() {
  const next = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
  document.documentElement.dataset.theme = next;
  store.set('rare-air:climb', next);
  scene.refresh();
  renderTools();
}
function goHome() {
  run.timer?.kill();
  run.phase = 'idle';
  delete document.body.dataset.mode;
  scene.reset(0);
  renderHome();
  show('home');
  resumeDemo();
}

// ------------------------------------------------------------------ wiring

$('dailyBtn').onclick = () => start('daily');
// Seven fresh prompts from every pack, easy to hard, skipping ones you've seen.
$('randomBtn').onclick = () => start('free', 'all', 'mixed');
// Quick-fire questions in the BradyYourTutor style (the Campus quiz pack).
$('campusBtn').onclick = () => start('free', 'campus');
$('sprintBtn').onclick = () => start('sprint');
// The map quiz: its own screen and code, loaded the first time it's opened.
$('mapBtn').onclick = async () => {
  sound.unlock();
  document.body.classList.add('waiting');
  try {
    const [, mq, places] = await Promise.all([loadData(), import('./mapquiz/game.ts'), import('./data/places-all.ts')]);
    stopDemo();
    run.phase = 'idle';
    scene.reset(0);
    await mq.openMapQuiz({
      countries: bankModule.data.countries, places: places.PLACES, matcher, sound, store,
      show: () => show('mapq'), home: goHome,
    });
  } finally {
    document.body.classList.remove('waiting');
  }
};
$('form').onsubmit = e => { e.preventDefault(); submit($<HTMLInputElement>('answer').value); };
$('answer').addEventListener('input', () => { sound.key(); if (run.pending) { run.pending = null; $('offers').replaceChildren(); } });
$('passBtn').onclick = skip;
$('nextBtn').onclick = next;
$('quitBtn').onclick = () => {
  if (run.mode === 'daily' && run.phase !== 'done') {
    if (!confirm("Leave today's climb? It ends here, at the height you've reached.")) return;
    for (let i = 0; i < run.prompts.length; i++) run.answers[i] ??= { prompt: run.prompts[i], outcome: 'skip' };
    return finish();
  }
  goHome();
};
$('homeBtn').onclick = goHome;
$('homeBtn2').onclick = goHome;
$('againBtn').onclick = () => (run.mode === 'daily' || run.mode === 'past' ? start('free', 'all') : start(run.mode, run.theme));
$('shareBtn').onclick = share;
$('cardBtn').onclick = postcard;
$('soundBtn').onclick = toggleSound;
$('themeBtn').onclick = toggleTheme;
$('helpBtn').onclick = () => $<HTMLDialogElement>('help').showModal();
$('bands').replaceChildren(
  ...[...LEVELS].reverse().map((l, i) => h('li', { class: `l${4 - i}` }, h('i'), h('b', {}, l.name), h('span', {}, `+${fmt(l.points * M_PER_POINT)} m. ${l.blurb}`))),
  h('li', { class: 'detour' }, h('i'), h('b', {}, DETOUR.name), h('span', {}, `+${fmt(DETOUR.points * M_PER_POINT)} m. ${DETOUR.blurb}`)),
);

document.addEventListener('keydown', e => {
  if ($<HTMLDialogElement>('help').open) return;
  const typing = (e.target as HTMLElement).tagName === 'INPUT';
  if (e.key === 'Escape' && run.phase === 'ask') { e.preventDefault(); return skip(); }
  if (e.key === 'Enter' && run.phase === 'result' && !typing) { e.preventDefault(); return next(); }
  if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === 'm' || e.key === 'M') toggleSound();
  else if (e.key === 't' || e.key === 'T') toggleTheme();
  else if (e.key === '?') $<HTMLDialogElement>('help').showModal();
});

renderTools();
renderHome();
document.body.dataset.screen = 'home';
// First paint: wait for the typeface (briefly) so nothing reflows mid-animation,
// play the intro, then load the heavy data in the quiet moment after it.
// First paint is just the sky. Then, once the typeface and the 3D range are ready
// (or after 1.6 s, whichever is first), everything moves together: the title rises,
// the camera glides in, the route draws up the peak. The heavy prompt data loads in
// the quiet moment after.
void (async () => {
  const timeout = (ms: number) => new Promise(r => setTimeout(r, ms));
  const terrain = scene.attachTerrain();
  await Promise.race([Promise.all([document.fonts.ready, terrain]), timeout(1200)]);
  document.documentElement.classList.add('booted');
  terrain.then(() => scene.introTerrain());
  await introHome(reduced);
  startDemo();
  const idle = (cb: () => void) => ('requestIdleCallback' in window ? (window as any).requestIdleCallback(cb, { timeout: 1200 }) : setTimeout(cb, 200));
  idle(() => {
    void loadData().then(() => revealOnScroll(reduced));
    void loadWorld().catch(() => { /* the map is optional */ });
    setTimeout(() => scene.sharpen(), 1500);
  });
})();
// For tests, debugging and recording demos: rareAir.play(['nbr-de', …]) starts a free climb on those prompts.
Object.assign(window as any, {
  rareAir: {
    sound, get bank() { return BANK; }, get matcher() { return matcher; }, get atlas() { return atlas; }, run, scene,
    async play(ids: string[]) {
      await start('free');
      run.prompts = ids.map(id => BANK.find(p => p.id === id)).filter((p): p is Prompt => !!p);
      run.answers = [];
      ask(0);
    },
    /** Answer the current prompt with a key from the bank (null passes). */
    answer(key: string | null) { run.pending = null; if (key) handle(matcher.choose(key, run.prompts[run.i].kind), key); else close('miss'); },
  },
});
