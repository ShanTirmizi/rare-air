// Everything the game remembers between races, in this browser: your picks
// (points, streaks, a title), the monthly season's league table, hill records,
// head-to-head rivalries and win streaks. The commentator reads from it.
import type { Race, Runner } from '../physics/race.ts';
import type { CountryShape } from '../physics/types.ts';

const KEY = 'roll:stats:v1';
/** Points for 1st to 10th among the finishers, like Formula 1. */
export const F1 = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];

interface Row { pts: number; wins: number; pods: number; starts: number }
interface Rec { id: string; time: number; at: string }
export interface Stats {
  season: { id: string; races: number; table: Record<string, Row> };
  allTime: { races: number; table: Record<string, Row> };
  /** "a|b" (sorted ids) → [a beat b, b beat a]. */
  h2h: Record<string, [number, number]>;
  records: Record<string, Rec>;
  /** Wins in a row, per country (any race it entered). */
  streak: Record<string, number>;
  picks: { n: number; right: number; points: number; streak: number; best: number };
}

export const TITLES: [number, string][] = [
  [0, 'Hill rookie'], [100, 'Slope spotter'], [300, 'Roll reader'], [700, 'Gradient guru'],
  [1500, 'Hull whisperer'], [3000, 'Oracle of the hill'],
];
export const titleFor = (pts: number) => [...TITLES].reverse().find(([p]) => pts >= p)![1];

const month = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
export const seasonName = (id: string) => {
  const [y, m] = id.split('-').map(Number);
  return `${new Date(y, m - 1, 1).toLocaleString('en-GB', { month: 'long' })} ${y}`;
};

function blank(): Stats {
  return {
    season: { id: month(), races: 0, table: {} }, allTime: { races: 0, table: {} },
    h2h: {}, records: {}, streak: {}, picks: { n: 0, right: 0, points: 0, streak: 0, best: 0 },
  };
}

export function loadStats(): Stats {
  let s: Stats;
  try { s = { ...blank(), ...(JSON.parse(localStorage.getItem(KEY) ?? 'null') ?? {}) }; } catch { s = blank(); }
  // Carry the old pick tally over.
  if (s.picks.n === 0) {
    try {
      const old = JSON.parse(localStorage.getItem('roll:tips') ?? 'null');
      if (old?.n) s.picks = { ...s.picks, n: old.n, right: old.right };
    } catch { /* ignore */ }
  }
  // A new month is a new season.
  if (s.season.id !== month()) s.season = { id: month(), races: 0, table: {} };
  return s;
}
export function saveStats(s: Stats) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* full or private */ }
}

/** Which hill this is, for records: same course, length, slope and rules. */
export function hillKey(race: Race, weather: string): string {
  const o = race.opts;
  return [o.course, o.length, o.slopeDeg, o.mode, o.arena, o.realSize ? 'real' : 'same', weather].join('|');
}

// ---------------------------------------------------------------- odds
/**
 * Chances to win from how rollable each country is (the ranking score, else its
 * must-roll slope). Softmax, so a field of good rollers is close to even.
 */
export function winChances(shapes: CountryShape[], score: (s: CountryShape) => number): number[] {
  const w = shapes.map(s => Math.exp(score(s) / 18));
  const sum = w.reduce((a, b) => a + b, 0) || 1;
  return w.map(x => x / sum);
}
export function oddsText(p: number): string {
  const x = 1 / Math.max(0.005, p) - 1;
  if (x < 1.15) return 'evens';
  if (x < 2) return `${Math.round(x * 2)}/2`;
  return `${Math.round(x)}/1`;
}
/** Points for a pick: long shots pay more. 2nd and 3rd get a share in a big field. */
export function pickPoints(p: number, place: number, field: number, boosted: boolean): number {
  const win = Math.min(500, Math.round(10 / Math.max(0.02, p)));
  const share = place === 1 ? 1 : place === 2 && field >= 4 ? 0.3 : place === 3 && field >= 6 ? 0.15 : 0;
  return Math.round(win * share * (boosted ? 0.5 : 1));
}

// ---------------------------------------------------------------- after a race
export interface RaceNews {
  record: { runner: Runner; time: number; prev: Rec | null } | null;
  /** Countries now on a winning run of 2+. */
  streak: { id: string; n: number } | null;
}

export function recordRace(s: Stats, race: Race, key: string): RaceNews {
  const st = race.standings();
  const fin = st.filter(r => r.status === 'finished');
  const news: RaceNews = { record: null, streak: null };
  if (st.length < 2) return news;
  for (const t of [s.season, s.allTime]) {
    t.races++;
    st.forEach((r, i) => {
      const row = (t.table[r.shape.id] ??= { pts: 0, wins: 0, pods: 0, starts: 0 });
      row.starts++;
      if (r.status === 'finished') {
        row.pts += F1[i] ?? 0;
        if (i === 0) row.wins++;
        if (i < 3) row.pods++;
      }
    });
  }
  // Head to head: everyone ahead beat everyone behind.
  for (let i = 0; i < st.length; i++) for (let j = i + 1; j < st.length; j++) {
    const a = st[i].shape.id, b = st[j].shape.id;
    const k = a < b ? `${a}|${b}` : `${b}|${a}`;
    const rec = (s.h2h[k] ??= [0, 0]);
    rec[a < b ? 0 : 1]++;
  }
  // Win streaks.
  for (const r of st) s.streak[r.shape.id] = r === st[0] && fin.length ? (s.streak[r.shape.id] ?? 0) + 1 : 0;
  if (fin.length && s.streak[st[0].shape.id] >= 2) news.streak = { id: st[0].shape.id, n: s.streak[st[0].shape.id] };
  // Hill record.
  if (fin.length) {
    const prev = s.records[key] ?? null;
    const t = fin[0].finishTime!;
    if (!prev || t < prev.time - 1e-6) {
      s.records[key] = { id: fin[0].shape.id, time: t, at: new Date().toISOString().slice(0, 10) };
      news.record = { runner: fin[0], time: t, prev };
    }
  }
  saveStats(s);
  return news;
}

/** Something worth saying before the off: a streak, a rivalry, a record holder. */
export function preRaceLine(s: Stats, race: Race, key: string, nm: (id: string) => string): string | null {
  const ids = race.runners.map(r => r.shape.id);
  const name = (id: string) => nm(id);
  const Name = (id: string) => { const n = nm(id); return n.charAt(0).toUpperCase() + n.slice(1); };
  const lines: string[] = [];
  for (const id of ids) {
    const n = s.streak[id] ?? 0;
    if (n >= 2) lines.push(`${Name(id)} has won its last ${n} races. Somebody stop it.`);
  }
  const rec = s.records[key];
  if (rec && ids.includes(rec.id)) lines.push(`${Name(rec.id)} holds the record on this hill, ${rec.time.toFixed(2)} seconds. Can anyone beat it?`);
  else if (rec) lines.push(`The record on this hill is ${rec.time.toFixed(2)} seconds, by ${name(rec.id)}, who isn't even here.`);
  let best: { a: string; b: string; wa: number; wb: number } | null = null;
  for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
    const [a, b] = ids[i] < ids[j] ? [ids[i], ids[j]] : [ids[j], ids[i]];
    const h = s.h2h[`${a}|${b}`];
    if (!h || h[0] + h[1] < 3) continue;
    const lop = Math.abs(h[0] - h[1]) + (h[0] + h[1]) * 0.2;
    if (!best || lop > Math.abs(best.wa - best.wb) + (best.wa + best.wb) * 0.2) best = { a, b, wa: h[0], wb: h[1] };
  }
  if (best) {
    const [w, l, x, y] = best.wa >= best.wb ? [best.a, best.b, best.wa, best.wb] : [best.b, best.a, best.wb, best.wa];
    lines.push(x === y
      ? `${Name(w)} and ${name(l)}: ${x} wins each against each other. This one settles it.`
      : `The rivalry: ${name(w)} has beaten ${name(l)} ${x} times out of ${x + y}. ${Name(l)} would like a word.`);
  }
  return lines.length ? lines[Math.floor(Math.random() * lines.length)] : null;
}
