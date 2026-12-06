// The commentator: watches the race, picks lines from the roast bank and paces
// them so you can read (or hear) each one. Lines about the player's pick and
// about failures jump the queue; chatter gets dropped when things are busy.
import type { Race, RaceEvent, Runner } from '../physics/race.ts';
import type { CountryShape } from '../physics/types.ts';
import { COURSES } from '../physics/course.ts';
import * as B from './roasts.ts';

/** Names as a commentator would say them. */
const SPOKEN: Record<string, string> = {
  us: 'the USA', gb: 'the UK', cd: 'DR Congo', cf: 'the Central African Republic', ae: 'the UAE',
  nl: 'the Netherlands', ph: 'the Philippines', ba: 'Bosnia', do: 'the Dominican Republic',
  gq: 'Equatorial Guinea', ss: 'South Sudan', gm: 'the Gambia', bs: 'the Bahamas', va: 'the Vatican',
  ag: 'Antigua', kn: 'St Kitts', vc: 'St Vincent', st: 'São Tomé', tf: 'the French Southern Lands',
  gs: 'South Georgia', hm: 'Heard Island', io: 'Diego Garcia', vg: 'the British Virgin Islands',
  vi: 'the US Virgin Islands', fo: 'the Faroes', fk: 'the Falklands', ky: 'the Caymans',
  tc: 'Turks and Caicos', mp: 'the Northern Marianas', pm: 'St Pierre', sb: 'the Solomons', eh: 'Western Sahara',
};
export function spoken(s: CountryShape): string {
  return SPOKEN[s.id] ?? s.name;
}
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

export interface Line { text: string; tone: 'hype' | 'roast' | 'info' | 'pick' }

interface Vars { n?: Runner; a?: Runner; t?: string }

export class Commentator {
  private queue: (Line & { prio: number; at: number })[] = [];
  private lastSay = -1e9;
  private used = new Set<string>();
  private leader: Runner | null = null;
  private candidate: Runner | null = null;
  private candidateSince = 0;
  private lastLeadLine = -1e9;
  private lastCrash = -1e9;
  private lastFor = new Map<Runner, number>();
  private lastRoasted = new Set<Runner>();
  private clearedGap = new Set<Runner>();
  private saidEarly = false;
  private stuckBurst: Runner[] = [];
  private race: Race | null = null;
  pick: Runner | null = null;
  /** Seconds between lines (scaled by how fast the sim runs, so slow-mo isn't spammy). */
  gap = 2;

  /** Seconds to hold the current line before the next (from `say`: longer when spoken). */
  private hold = 0;

  constructor(private say: (line: Line) => number) {}

  begin(race: Race, pick: Runner | null) {
    this.race = race;
    this.pick = pick;
    this.queue = [];
    this.lastSay = -1e9;
    this.leader = null;
    this.candidate = null;
    this.lastLeadLine = -1e9;
    this.lastCrash = -1e9;
    this.lastFor.clear();
    this.lastRoasted.clear();
    this.clearedGap.clear();
    this.saidEarly = false;
    this.stuckBurst = [];
  }

  /** Pick a line we haven't used lately and fill it in. */
  private fill(bank: string[], v: Vars): string {
    const race = this.race!;
    const fresh = bank.filter(l => !this.used.has(l));
    const pool = fresh.length ? fresh : bank;
    const line = pool[Math.floor(Math.random() * pool.length)];
    this.used.add(line);
    if (this.used.size > 160) this.used.clear();
    const n = v.n, a = v.a;
    const course = COURSES.find(c => c.id === race.opts.course)!;
    return cap(line
      .replace(/\{n\}/g, n ? spoken(n.shape) : '')
      .replace(/\{a\}/g, a ? spoken(a.shape) : '')
      .replace(/\{s\}/g, String(race.opts.slopeDeg))
      .replace(/\{m\}/g, n ? n.shape.mustRollDeg.toFixed(0) : '')
      .replace(/\{d\}/g, n ? Math.max(0, n.best).toFixed(1) : '')
      .replace(/\{r\}/g, n ? Math.round(n.shape.roundness * 100).toString() : '')
      .replace(/\{t\}/g, v.t ?? '')
      .replace(/\{k\}/g, String(race.runners.length))
      .replace(/\{c\}/g, course.name.toLowerCase()))
      .replace(/(^|\. )the /g, (m, p) => `${p}The `);
  }

  private push(text: string, tone: Line['tone'], prio: number, now: number) {
    this.queue.push({ text, tone, prio, at: now });
  }

  /** A country-specific burn when there is one, else a generic one for how it failed. */
  private roastFor(r: Runner, how: 'stop' | 'topple' | 'fall' | 'last' | 'marshal'): string {
    const own = B.COUNTRY[r.shape.id]?.fail;
    const long = r.shape.roundness < 0.62;
    if (how === 'fall') return this.fill(B.FALL, { n: r });
    if (how === 'topple') return this.fill(Math.random() < 0.5 && own ? own : B.TOPPLE, { n: r });
    if (how === 'marshal') return this.fill(B.MARSHAL, { n: r });
    if (how === 'last') return this.fill(Math.random() < 0.4 && own ? own : B.LAST, { n: r });
    if (own && !this.lastRoasted.has(r) && Math.random() < 0.8) return this.fill(own, { n: r });
    if (long && Math.random() < 0.5) return this.fill(B.LONG, { n: r });
    return this.fill(B.STUCK, { n: r });
  }

  start(now: number) {
    this.push(this.fill(B.START, {}), 'hype', 3, now);
  }

  /** Feed the race's events and the clock; returns nothing, speaks through `say`. */
  update(events: RaceEvent[], now: number) {
    const race = this.race;
    if (!race) return;
    const shared = race.opts.arena === 'shared';

    for (const e of events) {
      const r = e.runner;
      if (e.kind === 'stop' || e.kind === 'topple') {
        if (r === this.pick) {
          this.push(this.fill(B.PICK_FAIL, { n: r }), 'pick', 9, now);
        } else {
          this.stuckBurst.push(r);
        }
        if (shared) this.push(this.roastFor(r, 'marshal'), 'roast', 2, now);
      } else if (e.kind === 'fall') {
        this.push(r === this.pick ? this.fill(B.PICK_FAIL, { n: r }) : this.roastFor(r, 'fall'), r === this.pick ? 'pick' : 'roast', 8, now);
        this.lastRoasted.add(r);
      } else if (e.kind === 'finish' && e.place === 1) {
        const own = B.COUNTRY[r.shape.id]?.win;
        const line = own && Math.random() < 0.85 ? this.fill(own, { n: r }) : this.fill(B.WIN, { n: r, t: r.finishTime!.toFixed(2) });
        this.push(line, 'hype', 10, now);
      } else if (e.kind === 'hit' && e.other && e.strength > 1.2 && now - this.lastCrash > 4) {
        // Whoever is behind did the hitting.
        const [hitter, victim] = e.runner.body.translation().x < e.other.body.translation().x ? [e.runner, e.other] : [e.other, e.runner];
        this.lastCrash = now;
        this.push(this.fill(B.CRASH, { n: hitter, a: victim }), 'hype', 4, now);
      }
    }

    // Several stuck at once: one line that names them, then a roast for the worst.
    if (this.stuckBurst.length && (this.stuckBurst.length >= 4 || race.time - (this.stuckBurst[0].stopTime ?? 0) > 0.8)) {
      const b = this.stuckBurst.splice(0);
      if (b.length >= 2) {
        const names = b.map(r => spoken(r.shape));
        const pile = b.length === 2
          ? `${cap(names[0])} and ${names[1]} have both stopped. Two countries, zero wheels.`
          : `${cap(names.slice(0, -1).join(', '))} and ${names.at(-1)} have all stopped. A proud day for flat edges.`;
        this.push(pile, 'roast', 6, now);
        const worst = b.reduce((w, r) => (r.best < w.best ? r : w));
        this.push(this.roastFor(worst, 'stop'), 'roast', 6, now);
        b.forEach(r => this.lastRoasted.add(r));
      } else {
        for (const r of b) {
          this.push(this.roastFor(r, r.status === 'toppled' ? 'topple' : 'stop'), 'roast', 7, now);
          this.lastRoasted.add(r);
        }
      }
    }

    // Leader: early line, then changes that stick for a moment.
    const st = race.standings().filter(r => r.status === 'rolling' || r.status === 'finished');
    const lead = st[0] ?? null;
    if (lead && race.finishedCount === 0) {
      if (lead !== this.candidate) { this.candidate = lead; this.candidateSince = race.time; }
      if (!this.saidEarly && race.time > 2.5) {
        this.saidEarly = true;
        this.leader = lead;
        this.lastLeadLine = now;
        this.push(this.fill(B.EARLY_LEAD, { n: lead }), 'hype', 3, now);
      } else if (this.saidEarly && lead !== this.leader && race.time - this.candidateSince > 0.7 && now - this.lastLeadLine > 3.5) {
        const prev = this.leader;
        this.leader = lead;
        this.lastLeadLine = now;
        this.push(this.fill(prev && prev.status === 'rolling' ? B.LEAD_CHANGE : B.EARLY_LEAD, { n: lead, a: prev ?? undefined }), 'hype', 4, now);
      }
    }

    // Clearing the gap.
    for (const [, g1] of race.course.gaps) {
      for (const r of race.runners) {
        if (r.status !== 'fell' && !this.clearedGap.has(r) && r.body.translation().x - r.radius > g1 + 0.3) {
          this.clearedGap.add(r);
          if (this.clearedGap.size <= 2) this.push(this.fill(B.CLEAR_GAP, { n: r }), 'hype', 3, now);
        }
      }
    }

    // Long-time last place gets a roast (once each).
    const rolling = race.runners.filter(r => r.status === 'rolling');
    if (rolling.length >= 3 && race.time > 5) {
      const last = rolling.reduce((w, r) => (r.distance < w.distance ? r : w));
      const since = this.lastFor.get(last) ?? race.time;
      this.lastFor.set(last, since);
      for (const k of this.lastFor.keys()) if (k !== last) this.lastFor.delete(k);
      if (race.time - since > 5 && !this.lastRoasted.has(last)) {
        this.lastRoasted.add(last);
        this.push(this.roastFor(last, 'last'), 'roast', 4, now);
      }
    }

    this.flush(now);
  }

  /** The race is over: winner already called, now the verdicts. */
  end(now: number) {
    const race = this.race;
    if (!race) return;
    const st = race.standings();
    const fin = st.filter(r => r.status === 'finished');
    if (fin.length === 0) this.push(this.fill(B.NOBODY, {}), 'roast', 10, now);
    else if (fin.length >= 2 && fin[1].finishTime! - fin[0].finishTime! < 0.25) {
      this.push(this.fill(B.PHOTO, { n: fin[0], a: fin[1], t: (fin[1].finishTime! - fin[0].finishTime!).toFixed(2) }), 'hype', 9, now);
    }
    if (st.length >= 3) {
      const worst = st.at(-1)!;
      this.push(this.fill(B.SPOON, { n: worst }), 'roast', 8, now);
    }
    if (this.pick) {
      if (st[0] === this.pick && fin.length) this.push(this.fill(B.PICK_WIN, { n: this.pick }), 'pick', 11, now);
      else if (this.pick.status === 'finished') this.push(`Your pick, ${spoken(this.pick.shape)}, came ${ordinal(st.indexOf(this.pick) + 1)}. Close, but no trophy.`, 'pick', 11, now);
    }
    this.flush(now);
  }

  /** Say the next line if it's time. Call every frame (now = wall seconds). */
  flush(now: number) {
    if (!this.queue.length || now - this.lastSay < Math.max(this.gap, this.hold)) return;
    // Stale chatter is dropped; roasts and picks keep for longer.
    this.queue = this.queue.filter(q => now - q.at < (q.prio >= 6 ? 12 : 5));
    if (!this.queue.length) return;
    this.queue.sort((a, b) => b.prio - a.prio || a.at - b.at);
    const next = this.queue.shift()!;
    this.lastSay = now;
    this.hold = this.say(next);
  }

  /** Lines still waiting? (The end screen waits for the last roast.) */
  get busy(): boolean {
    return this.queue.length > 0;
  }

  /** A one-off line, e.g. from a game mode. */
  extra(text: string, tone: Line['tone'], now: number, prio = 12) {
    this.push(text, tone, prio, now);
    this.flush(now);
  }

  knockoutLine(r: Runner) {
    return this.fill(B.KNOCKOUT_OUT, { n: r });
  }
}

export function ordinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd'], v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}
