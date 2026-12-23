// How rare is an answer? We have no server and no other players' answers, so we
// estimate how many players would give each valid answer from how well known it is,
// then score an answer by the share of players who'd have said something more common.
import type { Prompt, Rarity } from './types.ts';
import type { Atlas } from './atlas.ts';
import surveyData from './data/survey.json';

/**
 * The survey panel's estimates: for each prompt, how many of 100 typical UK players
 * would give each answer (scripts/quiz/merge-survey.ts). Context matters more than
 * fame: North Dakota is obscure in general but the first answer to "borders South
 * Dakota".
 */
const SURVEY = surveyData as Record<string, Record<string, number>>;

/** Rarity levels, named after the bands you pass on the way up a mountain. */
export const LEVELS = [
  { name: 'Foothills', points: 10, blurb: 'The answer most people give.' },
  { name: 'Treeline', points: 25, blurb: 'A popular pick, but not the first.' },
  { name: 'Snowline', points: 50, blurb: 'Off the main path.' },
  { name: 'Death Zone', points: 75, blurb: 'Very few people go this high.' },
  { name: 'Summit', points: 100, blurb: 'Almost nobody else will say it.' },
] as const;

/** Answers that fit only on a technicality: accepted, but a small step up. */
export const DETOUR = { name: 'Detour', points: 15, blurb: 'Right on a technicality.' } as const;

/** Cumulative share of more-common (clearly fitting) answers at which each level starts. */
const CUTS = [0.4, 0.65, 0.82, 0.94];
/** How sharply fame concentrates answers: e^(K·fam). */
const K = 5;
/**
 * Answers that fit only on some readings (France for the Amazon, via French Guiana)
 * are far less likely to be said than their fame suggests.
 */
const LENIENT_WEIGHT = 0.2;


export type FamLookup = (key: string) => number;

/** Familiarity of any answer key. */
export function famLookup(atlas: Atlas): FamLookup {
  return key => atlas.fam(key);
}

/** Every answer to a prompt with its rarity, most common first. */
/**
 * How much the estimates count against real answers: real counts take over as a prompt
 * collects more than about this many answers.
 */
export const PRIOR_PLAYERS = 40;

/**
 * `live`: how many real players gave each answer (from Convex). When present, the
 * estimate is updated with them, like a prior worth PRIOR_PLAYERS players.
 */
export function rarities(p: Prompt, fam: FamLookup, live?: Record<string, number>): Map<string, Rarity> {
  const keys = [...p.valid, ...p.lenient];
  // Fame-based weights: the fallback, and how the leftover share is spread.
  const fw = keys.map((k, i) => Math.exp(K * fam(k)) * (i < p.valid.length ? 1 : LENIENT_WEIGHT));
  const survey = p.share ?? SURVEY[p.id];
  let w: number[];
  if (survey) {
    const listed = keys.map(k => (survey[k] ?? 0) / 100);
    const listedMass = listed.reduce((a, b) => a + b, 0);
    const restKeys = keys.map((k, i) => (survey[k] ? 0 : fw[i]));
    const restTotal = restKeys.reduce((a, b) => a + b, 0) || 1;
    // What the panel didn't list shares what's left (at least a sliver), by fame, and
    // never outranks the least likely answer the panel did list.
    const restMass = Math.max(1 - listedMass, 0.02 * Math.min(10, keys.length - Object.keys(survey).length));
    const floor = Math.min(...listed.filter(x => x > 0), 1);
    w = keys.map((_, i) => listed[i] || Math.min((restKeys[i] / restTotal) * restMass, floor * 0.9));
  } else w = fw;
  if (live) {
    const valid = new Set(p.valid);
    const n = keys.reduce((a, k) => a + (valid.has(k) ? live[k] ?? 0 : 0), 0);
    if (n > 0) {
      const prior = w.reduce((a, b) => a + b, 0) || 1;
      w = keys.map((k, i) => (w[i] / prior) * PRIOR_PLAYERS + (valid.has(k) ? live[k] ?? 0 : 0));
    }
  }
  const total = w.reduce((a, b) => a + b, 0);
  const order = keys.map((k, i) => ({ k, s: w[i] / total })).sort((a, b) => b.s - a.s || a.k.localeCompare(b.k));
  const out = new Map<string, Rarity>();
  let above = 0;
  const lenient = new Set(p.lenient);
  // Levels are measured among the answers that clearly fit, so a long tail of
  // technicalities (same-named towns elsewhere) can't flatten everyone to Foothills.
  const validMass = order.filter(o => !lenient.has(o.k)).reduce((a, o) => a + o.s, 0) || 1;
  for (const { k, s } of order) {
    let level = 0;
    while (level < CUTS.length && above / validMass >= CUTS[level] - 1e-9) level++;
    // An answer that only fits on a technicality is accepted, but can't be a big find.
    if (lenient.has(k)) out.set(k, { level: 0, points: DETOUR.points, share: s, detour: true });
    else out.set(k, { level: level as Rarity['level'], points: LEVELS[level].points, share: s });
    // Only answers that clearly fit push others down the rarity scale: the best-known
    // answer that clearly fits is always Tourist Trail.
    if (!lenient.has(k)) above += s;
  }
  return out;
}

/**
 * Where a score sits among plausible climbs: we simulate many players on the same
 * prompts (each finds an answer with a chance that falls as the prompt gets harder,
 * and picks it in proportion to our share estimates) and return the share of
 * simulated scores below this one. Deterministic for a given set of prompts.
 */
export function percentile(prompts: Prompt[], fam: FamLookup, score: number, runs = 3000): number {
  const dists = prompts.map(p => {
    // Players in this game aim for rare answers, so they pick from a flatter spread
    // than the plain "who'd think of it first" shares.
    const rs = [...rarities(p, fam).values()];
    const w = rs.map(r => r.share ** 0.55);
    const tot = w.reduce((a, b) => a + b, 0);
    const cum: [number, number][] = [];
    let acc = 0;
    rs.forEach((r, i) => { acc += w[i] / tot; cum.push([acc, r.points]); });
    return { ok: Math.min(0.95, Math.max(0.2, 0.95 - 0.8 * p.d)), cum };
  });
  let seed = 12345;
  const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  let below = 0, equal = 0;
  for (let i = 0; i < runs; i++) {
    let total = 0;
    for (const d of dists) {
      if (rand() > d.ok) continue;
      const x = rand();
      total += (d.cum.find(c => c[0] >= x) ?? d.cum[d.cum.length - 1])[1];
    }
    if (total < score) below++;
    else if (total === score) equal++;
  }
  return (below + equal / 2) / runs;
}
