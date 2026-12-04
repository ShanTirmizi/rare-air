import RAPIER from '@dimforge/rapier3d-compat';
import './style.css';
import { Race, DEFAULTS, type Mode, type Runner } from '../physics/race.ts';
import type { CountryShape, RankingFile } from '../physics/types.ts';
import { HillScene, type CameraMode } from './scene.ts';
import { flagUrl } from './flags.ts';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

const PRESETS: Record<string, string[]> = {
  giants: ['ru', 'ca', 'cn', 'us', 'br', 'au', 'in', 'ar', 'kz', 'dz'],
  g20: ['ar', 'au', 'br', 'ca', 'cn', 'fr', 'de', 'in', 'id', 'it', 'jp', 'kr', 'mx', 'ru', 'sa', 'za', 'tr', 'gb', 'us'],
};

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
};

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
}
function writeHash() {
  const p = new URLSearchParams();
  p.set('c', state.lineup.join(','));
  p.set('s', String(state.slopeDeg));
  if (state.length !== 40) p.set('l', String(state.length));
  if (state.push) p.set('p', String(state.push));
  if (state.start === 'random') p.set('r', String(state.seed));
  if (state.mode === 'free') p.set('m', 'free');
  if (state.thickness !== DEFAULTS.thickness) p.set('t', String(state.thickness));
  if (state.friction !== DEFAULTS.friction) p.set('f', String(state.friction));
  if (state.restitution !== DEFAULTS.restitution) p.set('b', String(state.restitution));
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

async function main() {
  const [shapes, rankings] = await Promise.all([
    fetch('/data/shapes.json').then(r => r.json() as Promise<CountryShape[]>),
    fetch('/data/rankings.json').then(r => (r.ok ? (r.json() as Promise<RankingFile>) : null)).catch(() => null),
    RAPIER.init(),
  ]);
  const byId = new Map(shapes.map(s => [s.id, s]));
  if (rankings) {
    PRESETS.best = rankings.rows.slice(0, 10).map(r => r.id);
    PRESETS.worst = rankings.rows.slice(-10).map(r => r.id);
  } else {
    const byRoll = [...shapes].sort((a, b) => a.mustRollDeg - b.mustRollDeg);
    PRESETS.best = byRoll.slice(0, 10).map(s => s.id);
    PRESETS.worst = byRoll.slice(-10).map(s => s.id);
  }

  readHash();
  state.lineup = state.lineup.filter(id => byId.has(id));

  const scene = new HillScene($('stage'));
  let race: Race | null = null;
  let running = false;
  let speed = 1;
  let acc = 0;
  let announced = false;

  // ---------- race lifecycle ----------
  function build() {
    race?.free();
    const lineup = state.lineup.map(id => byId.get(id)!);
    const rng = mulberry32(state.seed);
    const angles = lineup.map(() => (state.start === 'random' ? rng() * Math.PI * 2 : 0));
    race = new Race(RAPIER, lineup, {
      slopeDeg: state.slopeDeg,
      length: state.length,
      thickness: state.thickness,
      friction: state.friction,
      restitution: state.restitution,
      mode: state.mode,
      push: state.push,
      maxTime: 60,
    }, angles);
    scene.setRace(race);
    running = false;
    acc = 0;
    announced = false;
    setCaption('');
    renderBoard(true);
    updatePlay();
    writeHash();
  }

  function setCaption(html: string) {
    const el = $('caption');
    el.innerHTML = html;
    el.classList.toggle('show', !!html);
  }

  function announce() {
    if (!race || announced) return;
    announced = true;
    const s = race.standings();
    const fin = s.filter(r => r.status === 'finished');
    const n = race.runners.length;
    if (n === 0) return;
    if (fin.length === 0) {
      const best = s[0];
      setCaption(`<b>Nobody</b> made it down<small>${best.shape.name} got furthest: ${best.distance.toFixed(1)} m</small>`);
    } else if (fin.length === 1 && n > 1) {
      setCaption(`<b>Only ${fin[0].shape.name}</b> made it<small>${fin[0].finishTime!.toFixed(2)} s</small>`);
    } else if (fin.length === n && n > 1) {
      setCaption(`<b>${fin[0].shape.name}</b> wins<small>Everyone made it down</small>`);
    } else {
      setCaption(`<b>${fin[0].shape.name}</b> wins<small>${fin.length} of ${n} made it down</small>`);
    }
  }

  // ---------- standings ----------
  let lastBoard = 0;
  const rowsEl = $('rows');
  function renderBoard(force = false) {
    const now = performance.now();
    if (!race || (!force && now - lastBoard < 120)) return;
    lastBoard = now;
    rowsEl.innerHTML = '';
    race.standings().forEach((r, i) => {
      const li = document.createElement('li');
      li.dataset.status = r.status;
      if (scene.highlight === r) li.classList.add('hi');
      const metric =
        r.status === 'finished' ? `${r.finishTime!.toFixed(2)} s`
        : `${Math.max(0, r.distance).toFixed(1)} m`;
      const note =
        r.status === 'stopped' ? 'stuck' : r.status === 'toppled' ? 'fell over'
        : r.status === 'rolling' && race!.time > 0 ? `${r.speed.toFixed(1)} m/s` : '';
      const url = flagUrl(r.shape.id);
      li.innerHTML = `<span class="pos">${i + 1}</span>${url ? `<img src="${url}" alt="">` : '<i></i>'}<span class="nm">${r.shape.name}</span><span class="metric">${metric}<em>${note}</em></span>`;
      li.onclick = () => { scene.highlight = scene.highlight === r ? null : r; renderBoard(true); };
      rowsEl.appendChild(li);
    });
    $('clock').textContent = `${race.time.toFixed(2)} s`;
  }

  // ---------- loop ----------
  let last = performance.now();
  function frame(now: number) {
    const dt = Math.min(0.25, (now - last) / 1000);
    last = now;
    if (running && race && !race.done) {
      acc += dt * speed;
      let n = 0;
      while (acc >= race.opts.dt && n < 2000) { race.step(); acc -= race.opts.dt; n++; }
    }
    if (running && race?.done) {
      // Keep the physics going a little so finishers roll on past the line.
      running = false;
      updatePlay();
      renderBoard(true);
      announce();
    }
    scene.sync();
    renderBoard();
    scene.render();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  function updatePlay() {
    const b = $('play');
    b.textContent = running ? '❚❚' : '▶';
    b.setAttribute('aria-label', running ? 'Pause' : 'Play');
    $('roll').textContent = race && race.time > 0 ? (race.done ? 'Roll again' : running ? 'Rolling…' : 'Keep rolling') : 'Roll!';
  }

  function go() {
    if (!race || state.lineup.length === 0) return;
    if (race.done) build();
    running = true;
    setCaption('');
    updatePlay();
  }

  // ---------- controls ----------
  const chips = $('chips');
  function renderChips() {
    chips.innerHTML = '';
    for (const id of state.lineup) {
      const s = byId.get(id)!;
      const b = document.createElement('button');
      b.className = 'chip';
      b.title = `Remove ${s.name}`;
      const url = flagUrl(id);
      b.innerHTML = `${url ? `<img src="${url}" alt="">` : ''}${s.name}<span aria-hidden="true">×</span>`;
      b.onclick = () => { state.lineup = state.lineup.filter(x => x !== id); renderChips(); build(); };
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
      const url = flagUrl(s.id);
      li.innerHTML = `${url ? `<img src="${url}" alt="">` : ''}${s.name}`;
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
    build();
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
      build();
    };
  });

  const slider = (id: string, key: keyof Settings, fmt: (v: number) => string) => {
    const input = $<HTMLInputElement>(id);
    const out = $(`${id}Out`);
    input.value = String(state[key]);
    out.textContent = fmt(state[key] as number);
    input.oninput = () => { out.textContent = fmt(+input.value); };
    input.onchange = () => { (state as unknown as Record<string, number>)[key] = +input.value; build(); };
  };
  slider('slope', 'slopeDeg', v => `${v}°`);
  slider('push', 'push', v => (v ? `${v.toFixed(1)} m/s` : 'none'));
  slider('thick', 'thickness', v => `${Math.round(v * 100)} cm`);
  slider('fric', 'friction', v => v.toFixed(2));
  slider('bounce', 'restitution', v => v.toFixed(2));
  const len = $<HTMLSelectElement>('length');
  len.value = String(state.length);
  len.onchange = () => { state.length = +len.value; build(); };

  const seg = (id: string, attr: string, get: () => string, set: (v: string) => void) => {
    const root = $(id);
    const paint = () => root.querySelectorAll<HTMLButtonElement>('button').forEach(b => b.classList.toggle('on', b.dataset[attr] === get()));
    root.querySelectorAll<HTMLButtonElement>('button').forEach(b => { b.onclick = () => { set(b.dataset[attr]!); paint(); }; });
    paint();
  };
  const modeHint = () => {
    $('modeHint').textContent = state.mode === 'upright'
      ? 'Each country can only roll in its own plane: pure rollability.'
      : 'Real 3D: a slow country can wobble and fall flat on its face.';
    $('reroll').hidden = state.start !== 'random';
  };
  seg('startSeg', 'start', () => state.start, v => { state.start = v as Settings['start']; modeHint(); build(); });
  seg('modeSeg', 'mode', () => state.mode, v => { state.mode = v as Mode; modeHint(); build(); });
  seg('speedSeg', 'speed', () => String(speed), v => { speed = +v; });
  seg('camSeg', 'cam', () => scene.cameraMode, v => scene.setCameraMode(v as CameraMode));
  modeHint();
  $('reroll').onclick = () => { state.seed = Math.floor(Math.random() * 1e6); build(); };

  $('roll').onclick = go;
  $('reset').onclick = build;
  $('play').onclick = () => {
    if (running) { running = false; updatePlay(); } else go();
  };
  const labelsBtn = $('labelsBtn');
  const paintLabels = () => labelsBtn.classList.toggle('on', scene.showLabels);
  labelsBtn.onclick = () => { scene.showLabels = !scene.showLabels; paintLabels(); };
  paintLabels();
  $('panelBtn').onclick = () => $('panel').classList.toggle('open');
  window.addEventListener('keydown', e => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
    if (e.code === 'Space') { e.preventDefault(); $('play').click(); }
    if (e.key === 'r') build();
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
      const url = flagUrl(r.id);
      const inLineup = state.lineup.includes(r.id);
      tr.innerHTML = `<td>${r.rank}</td><td class="c">${url ? `<img src="${url}" alt="">` : ''}${r.name}</td>` +
        `<td>${isFinite(r.score) ? r.score.toFixed(1) : '–'}</td>` +
        `<td>${isFinite(r.finishRate) ? Math.round(r.finishRate * 100) + '%' : '–'}</td>` +
        `<td>${r.mustRollDeg.toFixed(1)}°</td>`;
      tr.title = inLineup ? 'In the line-up' : 'Click to add to the line-up';
      if (inLineup) tr.classList.add('in');
      tr.onclick = () => { if (!state.lineup.includes(r.id)) { add(r.id); renderRankings(); } };
      tbody.appendChild(tr);
    }
  }
  $('method').innerHTML = methodHtml(rankings);

  renderChips();
  build();
}

function methodHtml(rk: RankingFile | null): string {
  return `
  <h3>How the hill works</h3>
  <p>Each country is its main landmass, drawn with an equal-area projection centred on that country, so
  the shape is true to life (no Mercator-sized Greenland). Every country is scaled to the same area,
  1 m², and cut from the same 12 cm slab, so they all weigh the same. Only the outline differs.</p>
  <p>The physics is <a href="https://rapier.rs" target="_blank" rel="noopener">Rapier</a>, a rigid-body engine,
  stepped 480 times a second. Mass, centre of mass and inertia are worked out exactly from the outline,
  bays, lakes and all.</p>
  <h3>What makes a shape roll</h3>
  <p>On a flat slope only the <b>convex hull</b> touches the ground: imagine a rubber band stretched
  round the country. Bays and fjords never touch. So what matters is how round that band is, and
  whether the weight sits in its middle.</p>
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
