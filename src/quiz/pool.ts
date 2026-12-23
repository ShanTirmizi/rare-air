// Choosing prompts: no repeats until a pool runs dry, a gentle rise in difficulty
// through a run, a mix of themes, and a daily expedition that is the same for
// everyone because it depends only on the date.
import type { Prompt, Theme, Tier } from './types.ts';
import { rng, type Rng } from './rng.ts';
import { CAMPUS_IDS } from './data/curated-campus.ts';

export const RUN_LENGTH = 7;
/** A theme, everything, or a collection drawn from across themes. */
export type ThemeChoice = Theme | 'all' | 'campus';
export type TierChoice = Tier | 'mixed';

/** The tier of each slot in a mixed run: two easy, three medium, two hard. */
const MIXED: Tier[] = ['easy', 'easy', 'medium', 'medium', 'medium', 'hard', 'hard'];

export function inPool(p: Prompt, theme: ThemeChoice, tier: TierChoice): boolean {
  const inTheme = theme === 'all' || (theme === 'campus' ? CAMPUS_IDS.has(p.id) : p.theme === theme);
  return !p.retired && inTheme && (tier === 'mixed' || p.tier === tier);
}

export interface Draw {
  prompts: Prompt[];
  /** True if the pool ran out of unseen prompts and was started afresh. */
  recycled: boolean;
}

/**
 * Picks a run. `seen` is updated by the caller as prompts are played; here it is only
 * read. If too few unseen prompts are left in a slot's pool, prompts the player has
 * seen are allowed again (oldest-seen order doesn't matter: they're all "done").
 */
export function drawRun(bank: Prompt[], theme: ThemeChoice, tier: TierChoice, seen: ReadonlySet<string>, r: Rng, length = RUN_LENGTH): Draw {
  // A collection of mostly quick-fire prompts has too few hard ones for the usual
  // easy-to-hard slots: draw the whole run from all of it, ordered by difficulty.
  if (theme === 'campus' && tier === 'mixed') return drawFlat(bank, theme, seen, r, length);
  const slots = tier === 'mixed' ? (length === RUN_LENGTH ? MIXED : Array.from({ length }, (_, i) => MIXED[Math.floor((i * MIXED.length) / length)])) : Array<Tier>(length).fill(tier);
  const chosen: Prompt[] = [];
  const themeCount = new Map<Theme, number>();
  let recycled = false;
  for (const slotTier of slots) {
    const base = bank.filter(p => inPool(p, theme, slotTier) && !chosen.includes(p));
    let cands = base.filter(p => !seen.has(p.id));
    if (!cands.length) {
      recycled = true;
      cands = base;
    }
    if (!cands.length) {
      // This theme has nothing at this tier: borrow from the nearest tier.
      cands = bank.filter(p => inPool(p, theme, 'mixed') && !chosen.includes(p));
      const unseen = cands.filter(p => !seen.has(p.id));
      if (unseen.length) cands = unseen;
      cands.sort((a, b) => Math.abs(tierMid(slotTier) - a.d) - Math.abs(tierMid(slotTier) - b.d));
      cands = cands.slice(0, 20);
    }
    if (!cands.length) break;
    // Variety: never two prompts of one family ("a city in X", "the capital of X", ...)
    // in a run, and with all themes, no theme twice in a row and at most twice per run.
    const used = new Set(chosen.map(p => family(p.id)));
    const fresh = cands.filter(p => !used.has(family(p.id)));
    if (fresh.length) cands = fresh;
    if (theme === 'all' || theme === 'campus') {
      const prev = chosen[chosen.length - 1]?.theme;
      const varied = cands.filter(p => p.theme !== prev && (themeCount.get(p.theme) ?? 0) < 2);
      if (varied.length) cands = varied;
    }
    // Weight by family, not by prompt: a family of n prompts gets n^0.3 of the draw, so
    // the 300 generated "a city in X" prompts come up a little more often than a single
    // hand-written prompt, not 300 times as often.
    const size = new Map<string, number>();
    for (const p of cands) size.set(family(p.id), (size.get(family(p.id)) ?? 0) + 1);
    // The hand-written topics (food, sport, film…) are all different questions, so they
    // keep more of their weight (all but food: two dozen "top ten growers").
    const w = cands.map(p => size.get(family(p.id))! ** (p.added && family(p.id) !== 'mc-food' ? -0.25 : -0.7));
    let x = r() * w.reduce((a, b) => a + b, 0);
    let pick = cands[cands.length - 1];
    for (let i = 0; i < cands.length; i++) {
      x -= w[i];
      if (x <= 0) { pick = cands[i]; break; }
    }
    chosen.push(pick);
    themeCount.set(pick.theme, (themeCount.get(pick.theme) ?? 0) + 1);
  }
  // Rise gently within each tier block too.
  const order = (t: Tier) => ['easy', 'medium', 'hard'].indexOf(t);
  chosen.sort((a, b) => order(a.tier) - order(b.tier) || a.d - b.d);
  // Within each tier, order by difficulty, but never put two prompts of one theme
  // next to each other when another order avoids it (blocks are tiny: try them all).
  if (theme === 'all' || theme === 'campus') {
    const out: Prompt[] = [];
    for (const t of ['easy', 'medium', 'hard'] as Tier[]) {
      const block = chosen.filter(p => p.tier === t);
      let best = block, bestScore = Infinity;
      for (const perm of permutations(block)) {
        let score = 0;
        perm.forEach((p, k) => {
          const prev = k ? perm[k - 1] : out[out.length - 1];
          if (prev && prev.theme === p.theme) score += 100;
          for (let j = k + 1; j < perm.length; j++) if (perm[j].d < p.d) score += 1;
        });
        if (score < bestScore) { best = perm; bestScore = score; }
      }
      out.push(...best);
    }
    chosen.splice(0, chosen.length, ...out);
  }
  return { prompts: chosen, recycled };
}

/** A prompt's family: prompts built from one template ("cap-fr", "cap-de", ...) share one. */
export function family(id: string): string {
  const t = id.split('-');
  if (t[0] === 'mc' || t[0] === 'mp') return `${t[0]}-${t[1]}`; // by topic: food, sport, animals…
  return t[0] === 'place' ? `${t[0]}-${t[1]}` : t[0];
}

function drawFlat(bank: Prompt[], theme: ThemeChoice, seen: ReadonlySet<string>, r: Rng, length: number): Draw {
  const base = bank.filter(p => inPool(p, theme, 'mixed'));
  let cands = base.filter(p => !seen.has(p.id));
  const recycled = cands.length < length;
  if (recycled) cands = base;
  const chosen: Prompt[] = [];
  while (chosen.length < length && cands.length) {
    const used = new Set(chosen.map(p => family(p.id)));
    const prev = chosen[chosen.length - 1]?.theme;
    let pool = cands.filter(p => !used.has(family(p.id)));
    if (!pool.length) pool = cands;
    const varied = pool.filter(p => p.theme !== prev);
    if (varied.length) pool = varied;
    const pick = pool[Math.floor(r() * pool.length)];
    chosen.push(pick);
    cands = cands.filter(p => p !== pick);
  }
  chosen.sort((a, b) => a.d - b.d);
  return { prompts: chosen, recycled };
}

const tierMid = (t: Tier) => (t === 'easy' ? 0.15 : t === 'medium' ? 0.38 : 0.6);

/** Local calendar date, YYYY-MM-DD. The daily changes at the player's midnight. */
export function today(now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

/** Expedition number: 1 on launch day. */
export function dailyNumber(date: string): number {
  const [y, m, d] = date.split('-').map(Number);
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(2026, 11, 1)) / 86400000) + 1;
}

/** The first daily climb drawn from the revised bank. */
export const NEW_BANK_FROM = '2026-12-24';

/** The same seven prompts for everyone on a given date (independent of what they've seen). */
export function drawDaily(bank: Prompt[], date: string): Prompt[] {
  // Climbs from before the bank was revised keep the prompts people played that day.
  if (date < NEW_BANK_FROM) bank = bank.filter(p => !p.added).map(p => ({ ...p, retired: false, text: p.was ?? p.text }));
  if (date < NEW_BANK_FROM) return drawRun(bank, 'all', 'mixed', new Set(), rng(`rare-air/daily/${date}`)).prompts;
  // From then on days are drawn in blocks, each day leaving out what the block has already
  // used, so a prompt can't come round again the same week.
  const day = Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${NEW_BANK_FROM}T00:00:00Z`)) / 86400000);
  const used = new Set<string>();
  let prompts: Prompt[] = [];
  for (let d = day - (day % DAILY_BLOCK); d <= day; d++) {
    const on = new Date(Date.parse(`${NEW_BANK_FROM}T00:00:00Z`) + d * 86400000).toISOString().slice(0, 10);
    prompts = drawRun(bank, 'all', 'mixed', used, rng(`rare-air/daily/${on}`)).prompts;
    for (const p of prompts) used.add(p.id);
  }
  return prompts;
}
/** Days that share one "already used" list. Kept short: each draw replays the block so far. */
const DAILY_BLOCK = 60;

// ------------------------------------------------------------------ memory

const SEEN_KEY = 'rare-air:seen';

export interface Store {
  get(key: string): string | null;
  set(key: string, value: string): void;
}

/** localStorage when it works (private modes can throw), else memory. */
export function browserStore(): Store {
  const mem = new Map<string, string>();
  try {
    const t = '__ra_test__';
    localStorage.setItem(t, '1');
    localStorage.removeItem(t);
    return { get: k => localStorage.getItem(k), set: (k, v) => localStorage.setItem(k, v) };
  } catch {
    return { get: k => mem.get(k) ?? null, set: (k, v) => void mem.set(k, v) };
  }
}

export class Seen {
  private ids: Set<string>;
  constructor(private store: Store) {
    let list: string[] = [];
    try { list = JSON.parse(store.get(SEEN_KEY) ?? '[]'); } catch { /* start afresh */ }
    this.ids = new Set(Array.isArray(list) ? list : []);
  }
  get set(): ReadonlySet<string> {
    return this.ids;
  }
  has(id: string) {
    return this.ids.has(id);
  }
  add(id: string) {
    this.ids.add(id);
    this.save();
  }
  /** Forget a pool's prompts once it's used up, so it can start again. */
  forget(ids: Iterable<string>) {
    for (const id of ids) this.ids.delete(id);
    this.save();
  }
  count(pool: Prompt[]) {
    return pool.filter(p => this.ids.has(p.id)).length;
  }
  private save() {
    this.store.set(SEEN_KEY, JSON.stringify([...this.ids]));
  }
}

function permutations<T>(xs: T[]): T[][] {
  if (xs.length <= 1) return [xs.slice()];
  if (xs.length > 6) return [xs.slice()];
  return xs.flatMap((x, i) => permutations([...xs.slice(0, i), ...xs.slice(i + 1)]).map(rest => [x, ...rest]));
}
