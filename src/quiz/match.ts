// Turns what a player typed into a country or capital, as forgivingly as we can
// without letting random words land on answers.
//
//  1. Exact: case, accents, spaces, punctuation, "the", "St/Saint" and "&/and" never
//     matter, and every common alternative name is known (UK, Holland, Burma…).
//  2. Sounds-like: names are also compared by a rough phonetic key, so Columbia,
//     Phillipines, Kazakstan, Isreal, Lichtenstein, Equador and Irak all work.
//  3. Typos: the nearest known name, measured on both spellings and sounds. A clear,
//     close winner is accepted straight away; anything less certain becomes a
//     "Did you mean…?" question with buttons, never a silent guess.
//  4. Beginnings: "Kyrgy" or "Liechten" offer the place they start.
//
// Typos are matched against every place we know (countries, capitals, other big
// cities, territories), not just this prompt's answers, so a near-miss can't be
// nudged onto a right answer, and "banana" offers Panama rather than accepting it.
import type { Kind } from './types.ts';
import { Atlas, KIND_LABEL } from './atlas.ts';

/** Compact comparable form: 'St. Kitts & Nevis' → 'stkittsandnevis'. */
export function norm(s: string): string {
  return s
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/\bsaint\b|\bst\b\.?/g, 'st')
    .replace(/\bmt\b\.?|\bmtn\b\.?/g, 'mount')
    .replace(/\bft\b\.?/g, 'fort')
    .replace(/^\s*the\s+/, '')
    .replace(/ʻ|’|'/g, '')
    .replace(/[^a-z0-9]/g, '');
}

/**
 * A rough "how it sounds" key for English speakers spelling foreign names:
 * doubled letters, ph/f, c/k/q, s/z, i/y/e, o/u, silent h and the like all collapse.
 */
export function sound(n: string): string {
  let s = n
    .replace(/ph/g, 'f')
    .replace(/gh/g, 'g')
    .replace(/kh/g, 'k')
    .replace(/ck/g, 'k')
    .replace(/q(u)?/g, 'k')
    .replace(/c([eiy])/g, 's$1')
    .replace(/c/g, 'k')
    .replace(/x/g, 'ks')
    .replace(/z/g, 's')
    .replace(/dj/g, 'j')
    .replace(/w/g, 'v')
    .replace(/([^sc])h/g, '$1')
    .replace(/^h/, '')
    .replace(/[eiy]+/g, 'i')
    .replace(/[ou]+/g, 'u');
  s = s.replace(/(.)\1+/g, '$1');
  return s;
}

type Ref =
  /** Any answer in the atlas: country, capital, city, river… */
  | { t: 'entity'; kind: Kind; key: string }
  /** A big city from the country data, when the full city list isn't loaded. */
  | { t: 'town'; id: string; name: string }
  | { t: 'notState'; name: string; why: string }
  | { t: 'noCapital'; id: string; name: string };

export interface Option { key: string; label: string }

export type Resolution =
  /** `key` is a country id, or `${id}:${i}` for a capital. */
  | { status: 'match'; key: string; label: string; typo: boolean }
  /** One name, two countries (Congo, Korea): ask which. */
  | { status: 'ambiguous'; options: Option[] }
  /** Not sure what they meant: offer the likeliest places. Pick one with `choose`. */
  | { status: 'suggest'; options: Option[] }
  /** A real place that isn't the right sort of answer. `strike` says whether it counts as a wrong answer. */
  | { status: 'reject'; message: string; strike: boolean; label: string }
  | { status: 'unknown' };

/** Names that mean two countries. Typing one asks which. */
const AMBIGUOUS: Record<string, string[]> = { congo: ['cg', 'cd'], korea: ['kr', 'kp'], guinea: [] };

interface Entry { name: string; n: string; s: string; refs: Ref[] }

/** Allowed edits for a name of this length, for a sure match and for a suggestion. */
const sureEdits = (len: number) => (len <= 4 ? 0 : len <= 7 ? 1 : len <= 11 ? 2 : 3);
const askEdits = (len: number) => (len <= 3 ? 0 : len <= 5 ? 1 : len <= 8 ? 2 : len <= 12 ? 3 : 4);

export class Matcher {
  private byNorm = new Map<string, Entry>();
  private bySound = new Map<string, Entry[]>();
  private entries: Entry[] = [];
  private refByKey = new Map<string, Ref>();
  private prefer: ReadonlySet<string> | null = null;

  constructor(private atlas: Atlas) {
    const add = (s: string, r: Ref) => {
      const n = norm(s);
      if (!n) return;
      let e = this.byNorm.get(n);
      if (!e) {
        e = { name: s, n, s: sound(n), refs: [] };
        this.byNorm.set(n, e);
        this.entries.push(e);
        this.bySound.set(e.s, [...(this.bySound.get(e.s) ?? []), e]);
      }
      const k = keyOf(r);
      if (!e.refs.some(x => keyOf(x) === k)) e.refs.push(r);
      if (!this.refByKey.has(k)) this.refByKey.set(k, r);
    };
    let hasCities = false;
    for (const e of atlas.entities.values()) {
      if (e.kind === 'city') hasCities = true;
      for (const s of [e.name, ...e.aliases]) add(s, { t: 'entity', kind: e.kind, key: e.key });
    }
    const data = atlas.data;
    for (const [list, why] of data.notStates) for (const s of list) add(s, { t: 'notState', name: s, why });
    if (!hasCities) for (const [name, id] of data.cities) add(name, { t: 'town', id, name });
    for (const [id, names] of [['il', ['Jerusalem', 'Tel Aviv']], ['ps', ['Ramallah', 'East Jerusalem']]] as const) {
      for (const name of names) add(name, { t: 'noCapital', id, name });
    }
  }

  countryName(id: string): string {
    return this.atlas.name(id);
  }
  capitalName(key: string): string {
    return this.atlas.name(key);
  }
  label(key: string): string {
    const r = this.refByKey.get(key);
    if (r && r.t !== 'entity') return r.name;
    return this.atlas.name(key);
  }

  /** What picking an offered option (from 'suggest' or 'ambiguous') means for this prompt. */
  choose(key: string, kind: Kind): Resolution {
    this.prefer = null;
    const r = this.refByKey.get(key);
    if (!r) return { status: 'unknown' };
    return this.decide([r], kind, true);
  }

  /**
   * `answers`: this prompt's accepted keys. When one name belongs to two places of the
   * same kind (Limburg in Belgium and the Netherlands, Punjab in India and Pakistan),
   * the one that fits the prompt wins.
   */
  resolve(input: string, kind: Kind, answers?: ReadonlySet<string>): Resolution {
    this.prefer = answers ?? null;
    const n = norm(input);
    if (n.length < 2) return { status: 'unknown' };
    if (kind === 'country' && AMBIGUOUS[n]?.length) {
      return { status: 'ambiguous', options: AMBIGUOUS[n].map(id => ({ key: id, label: this.countryName(id) })) };
    }
    // 1. Exact.
    const exact = this.byNorm.get(n);
    if (exact?.refs.some(r => isKind(r, kind))) return this.decide(exact.refs, kind, false);
    // An exact hit on the wrong sort of place ("Columbia", a US city) loses to a place of
    // the right sort that sounds the same ("Colombia").
    const sameSound = (this.bySound.get(sound(n)) ?? []).flatMap(e => e.refs).filter(r => isKind(r, kind));
    if (exact && !new Set(sameSound.map(keyOf)).size) return this.decide(exact.refs, kind, false);

    // 2. Sounds the same as exactly one place.
    const s = sound(n);
    // (Only places of the sort asked for: "hello" sounding like a town is no help.)
    const same = uniqueByPlace((this.bySound.get(s) ?? []).flatMap(e => e.refs).filter(r => isKind(r, kind)), kind);
    const samePref = same.filter(r => this.prefer?.has(keyOf(r)));
    if ((same.length === 1 || samePref.length === 1) && s.length >= 3) return this.decide([samePref[0] ?? same[0]], kind, true);
    if (same.length > 1) return this.offer(same, kind);

    // 3. Nearest names, by spelling or by sound.
    const scored: { ref: Ref; d: number }[] = [];
    const maxAsk = askEdits(n.length);
    if (maxAsk > 0) {
      for (const e of this.entries) {
        if (Math.abs(e.n.length - n.length) > maxAsk + 1) continue;
        const d = Math.min(distance(n, e.n, maxAsk), distance(s, e.s, maxAsk) + 0.5);
        if (d <= maxAsk) for (const ref of e.refs) scored.push({ ref, d });
      }
    }
    // Best distance per place, places of the wanted kind first on ties.
    const best = new Map<string, { ref: Ref; d: number }>();
    for (const x of scored) {
      const k = keyOf(x.ref);
      if (!best.has(k) || best.get(k)!.d > x.d) best.set(k, x);
    }
    const ranked = [...best.values()].sort((a, b) => a.d - b.d || rank(a.ref, kind) - rank(b.ref, kind));
    if (ranked.length) {
      // Accept the nearest place of the sort asked for when nothing else of that sort
      // (or anything at all that's nearer) is as close.
      const first = ranked.find(x => isKind(x.ref, kind));
      if (first) {
        const rival = ranked.find(x => x !== first && (isKind(x.ref, kind) || x.d < first.d));
        const clear = !rival || rival.d - first.d >= 1;
        if (first.d <= sureEdits(n.length) && clear) return this.decide([first.ref], kind, true);
        return this.offer(ranked.filter(x => isKind(x.ref, kind)).slice(0, 3).map(x => x.ref), kind);
      }
      return { status: 'unknown' };
    }

    // 4. The start of a longer name.
    if (n.length >= 4) {
      const starts = this.entries.filter(e => e.n.startsWith(n) || (s.length >= 4 && e.s.startsWith(s)));
      const refs = uniqueByPlace(starts.flatMap(e => e.refs), kind);
      if (refs.length >= 1 && refs.length <= 3) return this.offer(refs, kind);
    }
    return { status: 'unknown' };
  }

  /** "Did you mean…?" with the places of the kind asked for first. */
  private offer(refs: Ref[], kind: Kind): Resolution {
    const sorted = [...refs].sort((a, b) => rank(a, kind) - rank(b, kind));
    const seen = new Set<string>();
    const options: Option[] = [];
    for (const r of sorted) {
      const key = keyOf(r);
      const label = this.optionLabel(r);
      if (seen.has(label)) continue;
      seen.add(label);
      options.push({ key, label });
    }
    return { status: 'suggest', options: options.slice(0, 3) };
  }

  private optionLabel(r: Ref): string {
    return r.t === 'entity' ? this.atlas.name(r.key) : r.name;
  }

  private decide(refs: Ref[], kind: Kind, typo: boolean): Resolution {
    const fits = refs.filter(r => r.t === 'entity' && r.kind === kind);
    const want = fits.find(r => this.prefer?.has(keyOf(r))) ?? fits[0];
    if (want) {
      const key = keyOf(want);
      return { status: 'match', key, label: this.label(key), typo };
    }
    // Disputed capitals (Jerusalem, Ramallah) are left out, never marked wrong.
    const disputed = refs.find(x => x.t === 'noCapital');
    if (kind === 'capital' && disputed && disputed.t === 'noCapital') {
      return { status: 'reject', strike: false, label: disputed.name, message: `We leave this one out: ${this.atlas.data.noCapital[disputed.id]}.` };
    }
    // Asked for a capital, got a city that isn't one: that's a wrong answer, not a slip.
    // (Don't name the real capital: it might be a right answer to this prompt.)
    const town = refs.find(r => (r.t === 'entity' && r.kind === 'city') || r.t === 'town');
    if (kind === 'capital' && town) {
      const name = this.optionLabel(town);
      const cid = town.t === 'town' ? town.id : this.atlas.get((town as { key: string }).key)?.countries[0];
      return { status: 'reject', strike: true, label: name, message: `${name}${cid ? ` (${this.atlas.name(cid)})` : ''} isn't a capital city.` };
    }
    // Our own explanation for well-known non-countries ("part of the United Kingdom")
    // beats a generic one.
    const r = refs.find(x => x.t === 'notState') ?? refs[0];
    const wants = KIND_LABEL[kind].a;
    switch (r.t) {
      case 'entity': {
        const name = this.atlas.name(r.key);
        const e = this.atlas.get(r.key);
        const where = e && r.kind !== 'country' && e.countries.length === 1 ? ` in ${this.atlas.name(e.countries[0])}` : '';
        return { status: 'reject', strike: false, label: name, message: `${name} is ${KIND_LABEL[r.kind].a}${where}. This one wants ${wants}.` };
      }
      case 'town':
        return { status: 'reject', strike: false, label: r.name, message: `${r.name} is a city. This one wants ${wants}.` };
      case 'notState':
        return { status: 'reject', strike: false, label: r.name, message: `${r.name} is ${r.why}.` };
      case 'noCapital':
        return { status: 'reject', strike: false, label: r.name, message: `We leave this one out: ${this.atlas.data.noCapital[r.id]}.` };
    }
  }
}

const isKind = (r: Ref, kind: Kind) => r.t === 'entity' && r.kind === kind;

/** Lower is better: the kind asked for, then other real places. */
function rank(r: Ref, kind: Kind): number {
  if (r.t === 'entity' && r.kind === kind) return 0;
  if (r.t === 'entity') return 1;
  if (r.t === 'notState') return 2;
  return 3;
}

function uniqueByPlace(entries: (Entry | Ref)[], kind: Kind): Ref[] {
  const refs = entries.flatMap(e => ('refs' in e ? e.refs : [e]));
  const m = new Map<string, Ref>();
  for (const r of refs) m.set(keyOf(r), r);
  // Two names for one place ("Burma", "Myanmar") are one option; a city and a country
  // with the same sound are two, but the kind asked for wins if it's alone.
  const all = [...m.values()];
  const wanted = all.filter(r => isKind(r, kind));
  return wanted.length === 1 ? wanted : all;
}

function keyOf(r: Ref): string {
  if (r.t === 'entity') return r.key;
  if (r.t === 'town') return `town:${r.name}`;
  if (r.t === 'notState') return `not:${r.name}`;
  return `nocap:${r.id}:${r.name}`;
}

/** Optimal-string-alignment distance (Levenshtein plus adjacent swaps), stopping early past `cap`. */
export function distance(a: string, b: string, cap = Infinity): number {
  const n = a.length, m = b.length;
  if (Math.abs(n - m) > cap) return cap + 1;
  let prev2 = new Array(m + 1).fill(0);
  let prev = Array.from({ length: m + 1 }, (_, j) => j);
  for (let i = 1; i <= n; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= m; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
      cur.push(v);
      rowMin = Math.min(rowMin, v);
    }
    if (rowMin > cap) return cap + 1;
    prev2 = prev;
    prev = cur;
  }
  return prev[m];
}
