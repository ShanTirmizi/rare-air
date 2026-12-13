// The Roll Call soundtrack: a procedural, adaptive "sports broadcast package",
// synthesised live with WebAudio (no files).
//
// The piece is in D major. One 8-bar song form is shared by every section:
//
//   A phrase (the theme):  D  | A/C# | Bm7 | Gmaj7     I – V – vi – IV, bass walks down D C# B G
//   B phrase (the answer): D  | C6/9 | G   | Asus4→A   I – bVII – IV – V, the mixolydian turn
//
// The theme tune is the 4-bar MOTIF over the A phrase: a rising fanfare
// (D D F# A…) answered a third higher two bars later (D D F# B…). Each mode is
// a different arrangement of the same material:
//
//   menu    118 BPM  pad, soft plucked arp, light hats, sub bass, theme on a pluck
//   grid    128 BPM  one held sus chord, sixteenth bass pulse on D, filter rising
//   race    128 BPM  four-on-the-floor, brass theme on A phrases, layers by intensity
//   finish  100 BPM  one huge D chord into the reverb, then a mellow outro loop
//   podium   96 BPM  the anthem: brass melody and chords, timpani, march snare
//
// Timing is a lookahead scheduler: a 25 ms timer schedules sixteenth-note
// steps a little ahead on the audio clock. Every note builds its own small
// node graph and tears it down when it ends.

export type MusicMode = 'off' | 'menu' | 'grid' | 'race' | 'finish' | 'podium';
export type MusicSting = 'go' | 'lead' | 'record' | 'win' | 'fail';

type Playing = Exclude<MusicMode, 'off'>;

// ---------------------------------------------------------------- the score

interface Chord {
  /** Four-note pad voicing around middle C, voice-led from its neighbours. */
  pad: number[];
  /** A voicing for the second half of the bar (the sus4 resolving). */
  res?: number[];
  /** Bass root. */
  bass: number;
  /** Two eighth notes that walk the bass into the next bar. */
  walk?: [number, number];
}

const PHRASE_A: Chord[] = [
  { pad: [57, 62, 66, 69], bass: 38 },                 // D
  { pad: [57, 61, 64, 69], bass: 37 },                 // A/C#
  { pad: [57, 62, 66, 71], bass: 35 },                 // Bm7
  { pad: [55, 62, 66, 71], bass: 31, walk: [33, 37] }, // Gmaj7, walking G A C# → D
];
const PHRASE_B: Chord[] = [
  { pad: [57, 62, 66, 69], bass: 38 },                 // D
  { pad: [55, 62, 64, 67], bass: 36 },                 // C6/9 (bVII)
  { pad: [55, 59, 62, 67], bass: 31 },                 // G
  { pad: [57, 62, 64, 69], res: [57, 61, 64, 69], bass: 33, walk: [35, 37] }, // Asus4 → A
];
const SONG: Chord[] = [...PHRASE_A, ...PHRASE_B];

/** The mellow loop after the finish: I – IV – vi – Vsus. */
const OUTRO: Chord[] = [
  { pad: [57, 62, 66, 69], bass: 38 },
  { pad: [55, 62, 66, 71], bass: 31 },
  { pad: [57, 62, 66, 71], bass: 35 },
  { pad: [57, 62, 64, 69], bass: 33 },
];

/** The tension chord on the grid: D with no third (D A D E A). */
const GRID_CHORD = [50, 57, 62, 64, 69];
/** A neutral Dsus2 held under every section change so the join is never bare. */
const BRIDGE_CHORD = [57, 62, 64, 69];

/** [sixteenth step in the bar, MIDI note, length in steps] */
type Note = [number, number, number];

/** The theme tune, one array per bar of the A phrase. */
const MOTIF: Note[][] = [
  [[0, 74, 3], [3, 74, 1], [4, 78, 2], [6, 81, 6], [12, 78, 2], [14, 76, 2]],
  [[0, 76, 6], [6, 73, 2], [8, 76, 4], [12, 69, 4]],
  [[0, 74, 3], [3, 74, 1], [4, 78, 2], [6, 83, 6], [12, 81, 2], [14, 78, 2]],
  [[0, 79, 4], [4, 78, 2], [6, 76, 2], [8, 74, 3], [11, 76, 5]],
];
/** Answers tucked into the theme's long notes (race, intensity > 0.5). */
const COUNTER_A: Note[][] = [
  [[8, 66, 2], [10, 69, 2]],
  [[2, 69, 2], [4, 73, 2]],
  [[8, 66, 2], [10, 71, 2]],
  [[12, 69, 2], [14, 73, 2]],
];
/** The second strain over the B phrase: a 3+3+2 figure stepping down, then up to the dominant. */
const COUNTER_B: Note[][] = [
  [[0, 78, 3], [3, 76, 3], [6, 74, 2], [8, 69, 4], [12, 74, 2], [14, 76, 2]],
  [[0, 76, 3], [3, 74, 3], [6, 72, 2], [8, 67, 4], [12, 72, 2], [14, 74, 2]],
  [[0, 74, 3], [3, 71, 3], [6, 67, 2], [8, 71, 4], [12, 74, 2], [14, 79, 2]],
  [[0, 81, 6], [6, 79, 2], [8, 76, 4], [12, 73, 4]],
];

/** Which chord tone the arp plays on each step. */
const ARP_16 = [0, 1, 2, 3, 2, 1, 2, 3, 0, 1, 2, 3, 2, 3, 1, 2];
const ARP_8 = [0, 2, 1, 3, 2, 1, 3, 2];

const TEMPO: Record<Playing, number> = { menu: 118, grid: 128, race: 128, finish: 100, podium: 96 };
/** Fade-in of a new section, in bars. Race, finish and podium land on a hit. */
const FADE_IN: Record<Playing, number> = { menu: 1, grid: 0.5, race: 0, finish: 0, podium: 0 };
const REVERB: Record<Playing, number> = { menu: 0.34, grid: 0.3, race: 0.2, finish: 0.55, podium: 0.38 };
const CUTOFF: Record<Playing, number> = { menu: 1700, grid: 500, race: 2600, finish: 7000, podium: 9000 };
/**
 * Where a change of section may land, in sixteenths: the bar line, except the
 * two that follow something on screen (lights out, the finish line), which
 * land on the next beat.
 */
const QUANT: Record<Playing, number> = { menu: 16, grid: 16, race: 4, finish: 4, podium: 16 };

// ---------------------------------------------------------------- scheduler

const TICK_MS = 25;
const LOOKAHEAD = 0.12;
/** Timers fire about once a second in a hidden tab, so look further ahead there. */
const LOOKAHEAD_HIDDEN = 1.6;
/** Voice limits: decoration (arp, hats) gives way first. */
const SOFT_CAP = 34;
const HARD_CAP = 44;

const mtof = (m: number) => 440 * 2 ** ((m - 69) / 12);
const clamp01 = (x: number) => (Number.isFinite(x) ? Math.min(1, Math.max(0, x)) : 0);
/** A humanised velocity: a few percent either side. */
const hv = (v: number, amount = 0.14) => v * (1 - amount / 2 + Math.random() * amount);
/** A few milliseconds of looseness for the plucked and ticked parts. */
const late = () => Math.random() * 0.004;

function holdAt(p: AudioParam, t: number, fallback: number) {
  if (typeof p.cancelAndHoldAtTime === 'function') p.cancelAndHoldAtTime(t);
  else { p.cancelScheduledValues(t); p.setValueAtTime(fallback, t); }
}

/** A hall: 2.2 s of stereo noise, decaying exponentially and darkening as it goes. */
function makeImpulse(ctx: AudioContext, seconds = 2.2): AudioBuffer {
  const len = Math.floor(ctx.sampleRate * seconds);
  const pre = Math.floor(ctx.sampleRate * 0.012);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    let y = 0;
    for (let i = pre; i < len; i++) {
      const x = (i - pre) / (len - pre);
      const k = 0.75 - 0.62 * x; // one-pole lowpass that closes over the tail
      y += (Math.random() * 2 - 1 - y) * k;
      d[i] = y * Math.exp(-6.5 * x) * Math.min(1, (i - pre) / 200);
    }
  }
  return buf;
}

function makeNoise(ctx: AudioContext, seconds = 2): AudioBuffer {
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}

/**
 * One section's mixer. Each change of mode builds a new one and fades the old
 * one out, which is what makes the crossfade.
 *
 *   pad ─┐ (pumped)
 *   lead ┼→ filter ─→ fader ─→ mix          filter ─→ reverb send
 *   arp ─┘                                  arp ────→ delay send
 *   bass (pumped) ──→ fader                 drums ──→ reverb send (a touch)
 *   drums ──────────→ fader
 */
class Section {
  readonly pad: GainNode;
  readonly bass: GainNode;
  readonly arp: GainNode;
  readonly drums: GainNode;
  readonly filter: BiquadFilterNode;
  /** Brass and other leads go straight into the filter. */
  readonly lead: AudioNode;
  cutoff: number;
  private readonly fader: GainNode;
  private readonly rev: GainNode;
  private readonly dly: GainNode;
  private readonly nodes: AudioNode[];
  private readonly faders: [AudioParam, number][];

  constructor(ctx: AudioContext, mix: AudioNode, reverbIn: AudioNode, delayIn: AudioNode, reverb: number, cutoff: number) {
    const gain = (v: number) => { const g = ctx.createGain(); g.gain.value = v; return g; };
    this.fader = gain(0);
    this.rev = gain(0);
    this.dly = gain(0);
    this.filter = ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.Q.value = 0.6;
    this.filter.frequency.value = cutoff;
    this.cutoff = cutoff;
    this.lead = this.filter;
    this.pad = gain(1);
    this.bass = gain(1);
    this.arp = gain(1);
    this.drums = gain(1);
    const drumSend = gain(0.12);

    this.pad.connect(this.filter);
    this.arp.connect(this.filter);
    this.filter.connect(this.fader);
    this.bass.connect(this.fader);
    this.drums.connect(this.fader);
    this.fader.connect(mix);
    this.filter.connect(this.rev);
    this.drums.connect(drumSend).connect(this.rev);
    this.rev.connect(reverbIn);
    this.arp.connect(this.dly);
    this.dly.connect(delayIn);

    this.nodes = [this.fader, this.rev, this.dly, this.filter, this.pad, this.bass, this.arp, this.drums, drumSend];
    this.faders = [[this.fader.gain, 1], [this.rev.gain, reverb], [this.dly.gain, 0.3]];
  }

  fadeIn(t: number, dur: number) {
    for (const [p, level] of this.faders) {
      p.setValueAtTime(0, t);
      p.linearRampToValueAtTime(level, t + Math.max(0.006, dur));
    }
  }

  fadeOut(t: number, dur: number) {
    for (const [p, level] of this.faders) {
      holdAt(p, t, level);
      p.linearRampToValueAtTime(0, t + Math.max(0.02, dur));
    }
  }

  /** Move the section's tone filter, only when it has somewhere new to go. */
  setCutoff(hz: number, t: number, timeConstant = 0.15) {
    if (Math.abs(Math.log2(hz / this.cutoff)) < 0.04) return;
    this.cutoff = hz;
    this.filter.frequency.setTargetAtTime(hz, t, timeConstant);
  }

  /** The kick ducks the pads and bass for a moment, as a sidechain compressor would. */
  pump(t: number, depth: number) {
    for (const [p, floor] of [[this.pad.gain, 1 - depth], [this.bass.gain, 1 - depth * 0.7]] as const) {
      p.setTargetAtTime(floor, t, 0.004);
      p.setTargetAtTime(1, t + 0.03, 0.09);
    }
  }

  dispose() {
    for (const n of this.nodes) n.disconnect();
  }
}

export class Music {
  private readonly ctx: AudioContext;
  private readonly mix: GainNode;
  private readonly comp: DynamicsCompressorNode;
  private readonly ducker: GainNode;
  private readonly volume: GainNode;
  private readonly reverbIn: GainNode;
  private readonly delayIn: GainNode;
  private readonly delays: DelayNode[];
  private readonly stingBus: GainNode;
  private readonly noiseBuf: AudioBuffer;
  /** Every long-lived node, for dispose(). */
  private readonly fixed: AudioNode[] = [];

  private mode: MusicMode = 'off';
  private pending: Playing | null = null;
  private section: Section | null = null;
  private dying: { section: Section; at: number }[] = [];

  private timer: number | null = null;
  private tempo = TEMPO.menu;
  /** The next sixteenth to schedule: its index in the bar, its bar, and its time. */
  private step = 0;
  private bar = 0;
  private nextTime = 0;
  /** When the current section started (or will start, if that is still ahead). */
  private switchAt = -1;

  private intensityTarget = 0;
  private intensity = 0;
  private lastTick = 0;
  /** Intensity layers, latched at the bar line so they never start mid-phrase. */
  private hot = false;
  private blazing = false;

  private voices = 0;
  /** Set while a sting is being built: stings are rare, short and never dropped or counted. */
  private stinging = false;
  private disposed = false;

  constructor(ctx: AudioContext, out: AudioNode) {
    this.ctx = ctx;
    const keep = <T extends AudioNode>(n: T): T => { this.fixed.push(n); return n; };
    const gain = (v: number) => { const g = keep(ctx.createGain()); g.gain.value = v; return g; };

    // mix → bus compressor → duck → volume → out
    this.mix = gain(0.6);
    this.comp = keep(ctx.createDynamicsCompressor());
    this.comp.threshold.value = -18;
    this.comp.knee.value = 10;
    this.comp.ratio.value = 3;
    this.comp.attack.value = 0.012;
    this.comp.release.value = 0.2;
    this.ducker = gain(1);
    this.volume = gain(0.5);
    this.mix.connect(this.comp).connect(this.ducker).connect(this.volume).connect(out);

    // Shared hall on a send, with the lows kept out of it.
    this.reverbIn = gain(1);
    const revHp = keep(ctx.createBiquadFilter());
    revHp.type = 'highpass';
    revHp.frequency.value = 240;
    const hall = keep(ctx.createConvolver());
    hall.buffer = makeImpulse(ctx);
    const revOut = gain(0.9);
    this.reverbIn.connect(revHp).connect(hall).connect(revOut).connect(this.mix);

    // Ping-pong delay for the arp: dotted eighths bouncing left and right.
    this.delayIn = gain(1);
    const dl = keep(ctx.createDelay(1.5));
    const dr = keep(ctx.createDelay(1.5));
    const damp = keep(ctx.createBiquadFilter());
    damp.type = 'lowpass';
    damp.frequency.value = 2600;
    const fbL = gain(0.45);
    const fbR = gain(0.45);
    const panL = keep(ctx.createStereoPanner());
    const panR = keep(ctx.createStereoPanner());
    panL.pan.value = -0.6;
    panR.pan.value = 0.6;
    const dlyOut = gain(0.55);
    this.delayIn.connect(dl);
    dl.connect(damp).connect(fbL).connect(dr);
    dr.connect(fbR).connect(dl);
    dl.connect(panL).connect(dlyOut);
    dr.connect(panR).connect(dlyOut);
    dlyOut.connect(this.mix);
    this.delays = [dl, dr];
    for (const d of this.delays) d.delayTime.value = this.stepDur() * 3;

    // Stings sit outside the sections so they play over a change, or over silence.
    this.stingBus = gain(1);
    const stingSend = gain(0.3);
    this.stingBus.connect(this.mix);
    this.stingBus.connect(stingSend).connect(this.reverbIn);

    this.noiseBuf = makeNoise(ctx);
    document.addEventListener('visibilitychange', this.tick);
  }

  // ------------------------------------------------------------ public API

  /** Crossfade to a new section on the next bar (or immediately for 'off'). */
  setMode(m: MusicMode): void {
    if (this.disposed) return;
    const now = this.ctx.currentTime;
    if (m === 'off') {
      this.pending = null;
      this.mode = 'off';
      if (this.section) {
        this.section.fadeOut(now, 0.4);
        this.dying.push({ section: this.section, at: now + 0.8 });
        this.section = null;
      }
      return;
    }
    if (this.section && m === this.mode) { this.pending = null; return; }
    this.pending = m;
    if (!this.section) {
      // Starting from silence: begin almost at once.
      this.step = 0;
      this.bar = 0;
      this.nextTime = now + 0.06;
    }
    this.start();
    this.tick();
  }

  /** 0..1: how tense the race is. Smoothed here, so it can be set every frame. */
  setIntensity(x: number): void {
    this.intensityTarget = clamp01(x);
  }

  /** One-shot musical stings, landed on the next beat (or eighth, for the quick ones). */
  sting(kind: MusicSting): void {
    if (this.disposed) return;
    this.stinging = true;
    try {
      this.playSting(kind);
    } finally {
      this.stinging = false;
    }
  }

  private playSting(kind: MusicSting) {
    const out = this.stingBus;
    switch (kind) {
      case 'go': {
        // Race start: a boom, a crash and an open-fifth brass stab.
        const t = this.stingTime(4);
        this.boom(out, t, 0.9);
        this.crash(out, t, 0.5);
        for (const n of [50, 57, 62, 69, 74]) this.brass(out, t, n, 0.5, 0.8, 2);
        break;
      }
      case 'lead': {
        // New leader: a swoosh up to the beat, then a rising fourth.
        const t = this.stingTime(4);
        this.swoosh(out, t, 0.32, 0.3);
        this.brass(out, t, 69, 0.1, 0.8);
        this.brass(out, t + 0.1, 74, 0.34, 0.95);
        this.clap(out, t + 0.1, 0.45);
        this.hat(out, t + 0.1, 0.3, true);
        break;
      }
      case 'record': {
        // A bright run up the D major arpeggio, through the leading note to the top.
        const t = this.stingTime(2);
        const run = [74, 78, 81, 85, 86, 90, 93];
        run.forEach((n, i) => {
          const last = i === run.length - 1;
          this.pluck(out, t + i * 0.075, n, last ? 1.1 : 0.22, 0.55 + i * 0.05, i % 2 ? 0.5 : -0.5, 1.6);
        });
        this.pluck(out, t + run.length * 0.075, 98, 1.2, 0.5, 0, 1.6);
        this.crash(out, t + (run.length - 1) * 0.075, 0.16);
        break;
      }
      case 'win': {
        // Fanfare: a pickup up the D triad, then bVII – IV – I with the tune climbing to the fifth.
        const t = this.stingTime(4);
        const u = 0.115;
        [69, 74, 78].forEach((n, i) => this.brass(out, t + i * u, n, u * 0.85, 0.85));
        const cadence: [number[], number, number][] = [
          [[55, 60, 64], 76, 48],
          [[55, 59, 62], 79, 43],
          [[57, 62, 66, 74], 81, 38],
        ];
        cadence.forEach(([chord, tune, drum], i) => {
          const at = t + 3 * u + i * 0.3;
          const dur = i === 2 ? 1.15 : 0.27;
          for (const n of chord) this.brass(out, at, n, dur, 0.7, 2);
          this.brass(out, at, tune, dur, 0.95);
          this.tom(out, at, drum, 0.55 + i * 0.15, true);
        });
        this.crash(out, t + 3 * u + 0.6, 0.5);
        break;
      }
      case 'fail': {
        // Four muted notes sliding down the chromatic scale, the last one sagging.
        const t = this.stingTime(2);
        [62, 61, 60, 59].forEach((n, i) => {
          const last = i === 3;
          this.wah(out, t + i * 0.3, n, last ? 0.95 : 0.27, 0.7, last);
        });
        break;
      }
    }
  }

  /** Master music volume 0..1 (default 0.5). Ramps smoothly. */
  setVolume(v: number): void {
    if (this.disposed) return;
    this.volume.gain.setTargetAtTime(clamp01(v), this.ctx.currentTime, 0.06);
  }

  /**
   * Duck the music under a voice: 0 is untouched, 1 is silent, and the curve is
   * squared so 0.5 is a normal commentary duck (about 12 dB down). Ramps over 150 ms.
   */
  duck(amount: number): void {
    if (this.disposed) return;
    const now = this.ctx.currentTime;
    const p = this.ducker.gain;
    holdAt(p, now, p.value);
    p.linearRampToValueAtTime((1 - clamp01(amount)) ** 2, now + 0.15);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.stop();
    document.removeEventListener('visibilitychange', this.tick);
    this.section?.dispose();
    for (const d of this.dying) d.section.dispose();
    this.section = null;
    this.dying = [];
    this.pending = null;
    this.mode = 'off';
    for (const n of this.fixed) n.disconnect();
  }

  // -------------------------------------------------------------- the clock

  private stepDur(): number {
    return 15 / this.tempo;
  }

  private start() {
    if (this.timer !== null) return;
    this.lastTick = this.ctx.currentTime;
    this.timer = window.setInterval(this.tick, TICK_MS);
  }

  private stop() {
    if (this.timer === null) return;
    window.clearInterval(this.timer);
    this.timer = null;
  }

  private readonly tick = (): void => {
    if (this.disposed) return;
    const now = this.ctx.currentTime;

    // Intensity eases towards its target over about half a second.
    const dt = Math.max(0, now - this.lastTick);
    this.lastTick = now;
    this.intensity += (this.intensityTarget - this.intensity) * (1 - Math.exp(-dt / 0.45));

    // Sections that have finished fading can go.
    if (this.dying.length) {
      this.dying = this.dying.filter(d => {
        if (now < d.at) return true;
        d.section.dispose();
        return false;
      });
    }

    if (!this.section && this.pending === null) {
      if (!this.dying.length) this.stop();
      return;
    }

    // If the clock fell behind (a stalled tab, a sleeping laptop), skip the
    // missed steps and stay on the grid rather than play them all at once.
    if (this.nextTime < now + 0.01) {
      const d = this.stepDur();
      const missed = Math.ceil((now + 0.04 - this.nextTime) / d);
      const total = this.step + missed;
      this.bar += Math.floor(total / 16);
      this.step = total % 16;
      this.nextTime += missed * d;
    }

    const horizon = now + (document.hidden ? LOOKAHEAD_HIDDEN : LOOKAHEAD);
    while (this.nextTime < horizon) {
      this.scheduleStep(this.nextTime);
      this.nextTime += this.stepDur();
      this.step = (this.step + 1) % 16;
      if (this.step === 0) this.bar++;
    }
  };

  /** The time of the next step that falls on a multiple of `every` sixteenths. */
  private nextBoundary(every: number): number {
    return this.nextTime + ((every - (this.step % every)) % every) * this.stepDur();
  }

  private stingTime(every: number): number {
    const now = this.ctx.currentTime;
    if (!this.section && this.pending === null) return now + 0.03;
    // A section change that is scheduled but not yet heard: land on it, so a
    // sting and a setMode made in the same frame hit together in either order.
    if (this.switchAt > now + 0.005) return this.switchAt;
    return Math.max(now + 0.02, this.nextBoundary(every));
  }

  private scheduleStep(t: number) {
    if (this.pending !== null && (!this.section || this.step % QUANT[this.pending] === 0)) {
      this.switchTo(this.pending, t);
    }
    const sec = this.section;
    if (!sec) return;
    switch (this.mode) {
      case 'menu': this.playMenu(sec, t); break;
      case 'grid': this.playGrid(sec, t); break;
      case 'race': this.playRace(sec, t); break;
      case 'finish': this.playFinish(sec, t); break;
      case 'podium': this.playPodium(sec, t); break;
      case 'off': break;
    }
  }

  /** Start a new section at time t and fade the old one out under it. */
  private switchTo(m: Playing, t: number) {
    const old = this.section;
    if (old) {
      // A hit should land cleanly, so the old section clears faster under one.
      const fade = this.stepDur() * (FADE_IN[m] === 0 ? 8 : 16);
      this.pad(old.pad, t, BRIDGE_CHORD, fade * 0.5, 0.5, 1400);
      old.fadeOut(t, fade);
      this.dying.push({ section: old, at: t + fade + 0.3 });
    }
    this.pending = null;
    this.switchAt = t;
    this.mode = m;
    this.tempo = TEMPO[m];
    this.step = 0;
    this.bar = 0;
    this.hot = false;
    this.blazing = false;
    const sec = new Section(this.ctx, this.mix, this.reverbIn, this.delayIn, REVERB[m], CUTOFF[m]);
    sec.fadeIn(t, FADE_IN[m] * this.stepDur() * 16);
    this.section = sec;
    for (const d of this.delays) d.delayTime.setTargetAtTime(this.stepDur() * 3, t, 0.05);
  }

  // ----------------------------------------------------------- arrangements

  private voicing(ch: Chord, s: number): number[] {
    return s >= 8 && ch.res ? ch.res : ch.pad;
  }

  /** The pad for this bar: one chord, or two when the bar resolves halfway. */
  private padBar(sec: Section, t: number, ch: Chord, s: number, vel: number, cutoff: number) {
    const bar = this.stepDur() * 16;
    if (s === 0) this.pad(sec.pad, t, ch.pad, ch.res ? bar / 2 : bar, vel, cutoff);
    else if (s === 8 && ch.res) this.pad(sec.pad, t, ch.res, bar / 2, vel, cutoff);
  }

  /** Menu: the theme at rest. 16 bars: the song twice, the tune only the first time. */
  private playMenu(sec: Section, t: number) {
    const s = this.step;
    const d = this.stepDur();
    const b = this.bar % 8;
    const ch = SONG[b];

    this.padBar(sec, t, ch, s, 0.75, 1500);

    // Sub bass: the root, then a soft push before beat four.
    if (s === 0) this.bassNote(sec.bass, t, ch.bass, d * 9.5, 0.7, 320);
    if (s === 10) this.bassNote(sec.bass, t, ch.bass, d * (ch.walk ? 2 : 5.5), 0.5, 320);
    if (ch.walk && s >= 12 && s % 2 === 0) this.bassNote(sec.bass, t, ch.walk[(s - 12) / 2], d * 1.8, 0.5, 360);

    if (s % 2 === 0) {
      const notes = this.voicing(ch, s);
      const n = notes[ARP_8[s / 2]] + 12;
      this.pluck(sec.arp, t + late(), n, d * 2.2, hv(s % 4 === 0 ? 0.42 : 0.3), s % 4 === 0 ? -0.35 : 0.35, 0.8);
    }

    if (b < 4 && this.bar % 16 < 8) {
      for (const [at, n, len] of MOTIF[b]) {
        if (at === s) this.pluck(sec.arp, t, n, Math.max(0.3, len * d * 1.3), hv(0.5, 0.08), 0, 1.1);
      }
    }

    if (s % 4 === 2) this.hat(sec.drums, t + late(), hv(0.2), false);
    else if (s === 7 || s === 15) this.hat(sec.drums, t + late(), hv(0.09), false);
  }

  /** Grid: no tune, no harmony moving, just a pulse and a filter opening over four bars. */
  private playGrid(sec: Section, t: number) {
    const s = this.step;
    const d = this.stepDur();
    const rise = Math.min(1, (this.bar + s / 16) / 4);

    if (s === 0) {
      this.pad(sec.pad, t, GRID_CHORD, d * 16, 0.6, 2600);
      this.kick(sec.drums, t, 0.6);
    }
    if (s === 3) this.kick(sec.drums, t, 0.32); // the second half of a heartbeat

    const accent = s % 4 === 0 ? 1 : s % 4 === 2 ? 0.75 : 0.55;
    this.bassNote(sec.bass, t, 38, d * 0.55, hv(accent * (0.6 + 0.35 * rise), 0.08), 280 * 2 ** (rise * 3));

    if (s % 2 === 0) this.hat(sec.drums, t, s % 4 === 0 ? 0.3 : 0.17, false);
    else if (rise > 0.75) this.hat(sec.drums, t, 0.1, false);

    if (s % 4 === 0) sec.setCutoff(500 * 2 ** (rise * 4), t, 0.2);
  }

  /** Race: the full band. A phrases carry the brass theme, B phrases breathe. */
  private playRace(sec: Section, t: number) {
    const s = this.step;
    const d = this.stepDur();
    const b = this.bar % 8;
    const inPhrase = b % 4;
    const ch = SONG[b];
    const theme = b < 4;
    const I = this.intensity;

    if (s === 0) {
      this.hot = I > 0.5;
      this.blazing = I > 0.8;
    }
    const roll = this.hot && inPhrase === 3 && s >= 8;

    // Drums: kick on every beat, clap on two and four, open hat on the offbeat.
    if (s % 4 === 0) {
      this.kick(sec.drums, t, 0.95);
      sec.pump(t, 0.6);
    } else if (s % 4 === 2) {
      this.hat(sec.drums, t, hv(0.28), true);
    } else {
      this.hat(sec.drums, t + late(), hv(0.13, 0.3), false);
    }
    if (s === 4 || s === 12) this.clap(sec.drums, t, hv(0.6, 0.08));
    if (inPhrase === 3 && s === 14 && !roll) this.kick(sec.drums, t, 0.55);
    if (roll) {
      // A snare roll into the next phrase, doubling up at the very end.
      const v = 0.2 + 0.45 * ((s - 8) / 7);
      this.snare(sec.drums, t, v);
      if (s >= 14) this.snare(sec.drums, t + d / 2, v * 0.85);
    }
    if (s === 0 && this.bar > 0) {
      if (this.blazing && b % 2 === 0) this.crash(sec.drums, t, inPhrase === 0 ? 0.42 : 0.28);
      else if (b === 0) this.crash(sec.drums, t, 0.3);
    }

    // Bass: driving eighths on the root, an octave pop before beats three and one.
    if (s % 2 === 0) {
      let n = ch.bass + (s === 6 || s === 14 ? 12 : 0);
      if (ch.walk && s >= 12) n = ch.walk[(s - 12) / 2];
      this.bassNote(sec.bass, t, n, d * 1.5, hv(s % 4 === 0 ? 0.95 : 0.8, 0.1), 550 + 900 * I);
    }

    this.padBar(sec, t, ch, s, 0.7, 1800 + 2600 * I);

    const arpNote = this.voicing(ch, s)[ARP_16[s]] + 12;
    const arpVel = (s % 4 === 0 ? 0.42 : 0.28) * (theme ? 0.75 : 1);
    this.pluck(sec.arp, t + late(), arpNote, d * 1.4, hv(arpVel), s % 2 ? 0.4 : -0.4, 0.9 + 0.5 * I);

    if (theme) {
      for (const [at, n, len] of MOTIF[inPhrase]) {
        if (at === s) this.brass(sec.lead, t, n, len * d * 0.92, hv(0.9, 0.08));
      }
    }
    if (this.hot) {
      for (const [at, n, len] of (theme ? COUNTER_A : COUNTER_B)[inPhrase]) {
        if (at === s) this.pluck(sec.arp, t, n, Math.max(0.25, len * d * 1.2), hv(theme ? 0.45 : 0.55, 0.08), 0.15, 1.4);
      }
    }

    if (s % 4 === 0) sec.setCutoff(this.blazing ? 18000 : 2600 * 2 ** (I * 2), t);
  }

  /** Finish: everything stops on one big D chord, then a quiet loop on the outro changes. */
  private playFinish(sec: Section, t: number) {
    const s = this.step;
    const d = this.stepDur();
    const bar = d * 16;

    if (this.bar < 2) {
      if (this.bar === 0 && s === 0) {
        this.pad(sec.pad, t, [50, 57, 62, 66, 69, 76], bar * 2, 0.95, 5000);
        for (const n of [62, 69, 74, 78]) this.brass(sec.lead, t, n, bar * 1.3, 0.75, 2);
        this.bassNote(sec.bass, t, 38, bar * 1.7, 0.8, 400);
        this.kick(sec.drums, t, 0.9);
        this.tom(sec.drums, t, 38, 0.8, true);
        this.crash(sec.drums, t, 0.55);
      }
      return;
    }

    const ob = (this.bar - 2) % 4;
    const ch = OUTRO[ob];
    if (s === 0) {
      sec.setCutoff(2200, t, 1.2);
      this.pad(sec.pad, t, ch.pad, bar, 0.7, 1300);
      this.bassNote(sec.bass, t, ch.bass, d * 14, 0.55, 300);
    }
    if (s % 2 === 0) {
      const n = ch.pad[ARP_8[s / 2]] + 12;
      this.pluck(sec.arp, t + late(), n, d * 2.5, hv(s % 4 === 0 ? 0.3 : 0.22), s % 4 === 0 ? -0.4 : 0.4, 0.7);
    }
    // The two halves of the theme come back as an echo over the chords they belong to.
    if (ob === 0 || ob === 2) {
      for (const [at, n, len] of MOTIF[ob]) {
        if (at === s) this.pluck(sec.arp, t, n, Math.max(0.35, len * d * 1.3), 0.38, 0, 1);
      }
    }
  }

  /** Podium: the anthem. Theme in brass over the A phrase, second strain over the B. */
  private playPodium(sec: Section, t: number) {
    const s = this.step;
    const d = this.stepDur();
    const b = this.bar % 8;
    const inPhrase = b % 4;
    const ch = SONG[b];

    this.padBar(sec, t, ch, s, 0.6, 3000);

    // Brass section: block chords in half notes under the tune.
    if (s === 0 || s === 8) {
      for (const n of this.voicing(ch, s).slice(0, 3)) this.brass(sec.lead, t, n, d * 7, s === 0 ? 0.6 : 0.5, 2);
    }
    for (const [at, n, len] of (b < 4 ? MOTIF : COUNTER_B)[inPhrase]) {
      if (at === s) this.brass(sec.lead, t, n, len * d * 0.94, hv(b < 4 ? 0.95 : 0.85, 0.06));
    }

    if (s === 0) this.bassNote(sec.bass, t, ch.bass, d * 7, 0.85, 500);
    if (s === 8) this.bassNote(sec.bass, t, ch.bass, d * (ch.walk ? 3.6 : 7), 0.75, 500);
    if (ch.walk && s >= 12 && s % 2 === 0) this.bassNote(sec.bass, t, ch.walk[(s - 12) / 2], d * 1.8, 0.75, 560);

    if (s % 2 === 0) {
      const n = this.voicing(ch, s)[ARP_8[s / 2]] + 12;
      this.pluck(sec.arp, t + late(), n, d * 2, hv(0.2), s % 4 === 0 ? -0.4 : 0.4, 0.9);
    }

    // Timpani on the chord root, with a roll into each new phrase.
    const drum = ch.bass < 36 ? ch.bass + 12 : ch.bass;
    if (s === 0) this.tom(sec.drums, t, drum, 0.85, true);
    else if (inPhrase === 3 && s >= 12) {
      const v = 0.3 + 0.12 * (s - 12);
      this.tom(sec.drums, t, drum, v, true);
      this.tom(sec.drums, t + d / 2, drum, v * 0.8, true);
    } else if (s === 8 && b % 2 === 1) this.tom(sec.drums, t, drum, 0.5, true);
    else if (s === 14) this.tom(sec.drums, t, drum, 0.4, true);

    if (s === 0 || s === 8) this.kick(sec.drums, t, s === 0 ? 0.85 : 0.65);
    if (s === 4 || s === 12) this.snare(sec.drums, t, hv(0.38, 0.1));
    if (s === 15) this.snare(sec.drums, t, 0.14);
    if (s === 0 && inPhrase === 0) this.crash(sec.drums, t, b === 0 ? 0.5 : 0.36);
  }

  // ------------------------------------------------------------ instruments

  /** Count a voice and unhook its last node when its source stops. */
  private tidy(src: AudioScheduledSourceNode, tail: AudioNode, counted = true) {
    if (this.stinging) counted = false;
    if (counted) this.voices++;
    src.onended = () => {
      tail.disconnect();
      if (counted) this.voices--;
    };
  }

  private full(cap: number): boolean {
    return !this.stinging && this.voices >= cap;
  }

  private noise(t: number, dur: number): AudioBufferSourceNode {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.start(t, Math.random() * Math.max(0, this.noiseBuf.duration - dur - 0.01), dur);
    return src;
  }

  /** Synth brass: detuned saws (three adds an octave below) through a lowpass that snaps open. */
  private brass(dest: AudioNode, t: number, midi: number, dur: number, vel: number, saws: 2 | 3 = 3) {
    if (this.full(HARD_CAP)) return;
    const ctx = this.ctx;
    const f = mtof(midi);
    const end = t + dur;
    const stopAt = end + 0.3;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 1.3;
    const peak = Math.min(10000, f * (3 + 5 * vel));
    lp.frequency.setValueAtTime(f * 1.2, t);
    lp.frequency.exponentialRampToValueAtTime(peak, t + 0.035);
    lp.frequency.setTargetAtTime(Math.min(peak, f * 2.2 + 300), t + 0.035, 0.16);

    const level = (vel * 0.17) / Math.sqrt(saws);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(level, t + 0.016);
    amp.gain.setTargetAtTime(level * 0.78, t + 0.016, 0.12);
    amp.gain.setTargetAtTime(0, end, 0.04);
    lp.connect(amp).connect(dest);

    // Held notes get a little vibrato once they have settled.
    let wobble: GainNode | null = null;
    if (dur > 0.5) {
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 5.3;
      wobble = ctx.createGain();
      wobble.gain.value = 0;
      wobble.gain.setValueAtTime(0, t + 0.22);
      wobble.gain.linearRampToValueAtTime(7, t + 0.5);
      lfo.connect(wobble);
      lfo.start(t);
      lfo.stop(stopAt);
    }

    const tunings: [number, number][] = saws === 3 ? [[1, -8], [1, 7], [0.5, 3]] : [[1, -7], [1, 7]];
    tunings.forEach(([ratio, cents], i) => {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f * ratio;
      // A quick scoop up into the note, the way a brass player tongues it.
      o.detune.setValueAtTime(cents - 35, t);
      o.detune.linearRampToValueAtTime(cents, t + 0.045);
      wobble?.connect(o.detune);
      o.connect(lp);
      o.start(t);
      o.stop(stopAt);
      if (i === 0) this.tidy(o, amp);
    });
  }

  /** Pluck: a square and a saw through a bandpass that falls as the note decays. */
  private pluck(dest: AudioNode, t: number, midi: number, dur: number, vel: number, pan = 0, bright = 1) {
    if (this.full(SOFT_CAP)) return;
    const ctx = this.ctx;
    const f = mtof(midi);
    const decay = Math.min(1.4, Math.max(0.1, dur));
    const stopAt = t + decay * 1.5 + 0.05;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 0.8;
    bp.frequency.setValueAtTime(Math.min(9000, f * 5 * bright), t);
    bp.frequency.exponentialRampToValueAtTime(Math.min(6000, f * 1.5), t + decay);

    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(vel * 0.24, t + 0.004);
    amp.gain.setTargetAtTime(0, t + 0.004, decay / 3);

    const panner = ctx.createStereoPanner();
    panner.pan.value = pan;
    bp.connect(amp).connect(panner).connect(dest);

    const sq = ctx.createOscillator();
    sq.type = 'square';
    sq.frequency.value = f;
    const saw = ctx.createOscillator();
    saw.type = 'sawtooth';
    saw.frequency.value = f;
    saw.detune.value = 9;
    for (const o of [sq, saw]) {
      o.connect(bp);
      o.start(t);
      o.stop(stopAt);
    }
    this.tidy(sq, panner);
  }

  /** Pad: a saw and a triangle per note, detuned apart and spread wide, slow in and slow out. */
  private pad(dest: AudioNode, t: number, notes: number[], dur: number, vel: number, cutoff: number) {
    if (this.full(HARD_CAP)) return;
    const ctx = this.ctx;
    const attack = Math.min(0.4, dur * 0.35);
    const end = t + dur;
    const stopAt = end + 1.5;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 0.4;
    lp.frequency.setValueAtTime(cutoff * 0.6, t);
    lp.frequency.linearRampToValueAtTime(cutoff, t + attack);

    const level = vel * 0.055;
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(level, t + attack);
    amp.gain.setTargetAtTime(0, end, 0.28);
    lp.connect(amp).connect(dest);

    const left = ctx.createStereoPanner();
    const right = ctx.createStereoPanner();
    left.pan.value = -0.5;
    right.pan.value = 0.5;
    left.connect(lp);
    right.connect(lp);

    notes.forEach((n, i) => {
      const f = mtof(n);
      const saw = ctx.createOscillator();
      saw.type = 'sawtooth';
      saw.frequency.value = f;
      saw.detune.value = -7;
      const tri = ctx.createOscillator();
      tri.type = 'triangle';
      tri.frequency.value = f;
      tri.detune.value = 6;
      saw.connect(i % 2 ? left : right);
      tri.connect(i % 2 ? right : left);
      for (const o of [saw, tri]) {
        o.start(t);
        o.stop(stopAt);
      }
      if (i === 0) this.tidy(saw, amp);
    });
  }

  /** Bass: a sine for the weight and a little saw so small speakers can hear it. */
  private bassNote(dest: AudioNode, t: number, midi: number, dur: number, vel: number, cutoff: number) {
    if (this.full(HARD_CAP)) return;
    const ctx = this.ctx;
    const f = mtof(midi);
    const end = t + dur;
    const stopAt = end + 0.15;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 0.9;
    lp.frequency.setValueAtTime(cutoff * 2.2, t);
    lp.frequency.setTargetAtTime(cutoff, t, 0.06);

    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(vel * 0.34, t + 0.006);
    amp.gain.setTargetAtTime(0, end, 0.025);
    lp.connect(amp).connect(dest);

    const sine = ctx.createOscillator();
    sine.frequency.value = f;
    const saw = ctx.createOscillator();
    saw.type = 'sawtooth';
    saw.frequency.value = f;
    const sawLevel = ctx.createGain();
    sawLevel.gain.value = 0.38;
    sine.connect(lp);
    saw.connect(sawLevel).connect(lp);
    for (const o of [sine, saw]) {
      o.start(t);
      o.stop(stopAt);
    }
    this.tidy(sine, amp);
  }

  /** Kick: a sine swept 150 → 45 Hz with a short click on the front. */
  private kick(dest: AudioNode, t: number, vel: number) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(45, t + 0.1);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(vel * 0.85, t + 0.002);
    amp.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    o.connect(amp).connect(dest);
    o.start(t);
    o.stop(t + 0.32);
    this.tidy(o, amp);

    const click = this.noise(t, 0.012);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1800;
    const clickAmp = ctx.createGain();
    clickAmp.gain.setValueAtTime(vel * 0.22, t);
    clickAmp.gain.exponentialRampToValueAtTime(0.001, t + 0.012);
    click.connect(hp).connect(clickAmp).connect(dest);
    this.tidy(click, clickAmp, false);
  }

  /** The low boom under the race start: a longer, deeper kick. */
  private boom(dest: AudioNode, t: number, vel: number) {
    const o = this.ctx.createOscillator();
    o.frequency.setValueAtTime(110, t);
    o.frequency.exponentialRampToValueAtTime(34, t + 0.35);
    const amp = this.ctx.createGain();
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(vel * 0.8, t + 0.004);
    amp.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
    o.connect(amp).connect(dest);
    o.start(t);
    o.stop(t + 0.92);
    this.tidy(o, amp);
  }

  /** Clap: three quick bursts of band-passed noise, then a tail. */
  private clap(dest: AudioNode, t: number, vel: number) {
    const ctx = this.ctx;
    const src = this.noise(t, 0.26);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1350;
    bp.Q.value = 0.8;
    const amp = ctx.createGain();
    const v = vel * 0.6;
    amp.gain.setValueAtTime(0, t);
    for (let i = 0; i < 3; i++) {
      amp.gain.setValueAtTime(v, t + i * 0.011);
      amp.gain.exponentialRampToValueAtTime(v * 0.2, t + i * 0.011 + 0.009);
    }
    amp.gain.setValueAtTime(v, t + 0.033);
    amp.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    src.connect(bp).connect(amp).connect(dest);
    this.tidy(src, amp);
  }

  /** Snare: high-passed noise over a short falling tone. */
  private snare(dest: AudioNode, t: number, vel: number) {
    const ctx = this.ctx;
    const src = this.noise(t, 0.16);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1100;
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(vel * 0.5, t);
    amp.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    src.connect(hp).connect(amp).connect(dest);
    this.tidy(src, amp);

    const body = ctx.createOscillator();
    body.type = 'triangle';
    body.frequency.setValueAtTime(215, t);
    body.frequency.exponentialRampToValueAtTime(165, t + 0.07);
    const bodyAmp = ctx.createGain();
    bodyAmp.gain.setValueAtTime(vel * 0.3, t);
    bodyAmp.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    body.connect(bodyAmp).connect(dest);
    body.start(t);
    body.stop(t + 0.1);
    this.tidy(body, bodyAmp, false);
  }

  /** Hi-hat: high-passed noise, a tick when closed and a short wash when open. */
  private hat(dest: AudioNode, t: number, vel: number, open: boolean) {
    if (this.full(SOFT_CAP)) return;
    const ctx = this.ctx;
    const len = open ? 0.2 : 0.045;
    const src = this.noise(t, len + 0.01);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = open ? 6500 : 8200;
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(vel * 0.5, t);
    amp.gain.exponentialRampToValueAtTime(0.001, t + len);
    src.connect(hp).connect(amp).connect(dest);
    this.tidy(src, amp);
  }

  /** Crash cymbal: a long wash of bright noise. */
  private crash(dest: AudioNode, t: number, vel: number) {
    if (this.full(HARD_CAP)) return;
    const ctx = this.ctx;
    const src = this.noise(t, 1.7);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 3800;
    hp.Q.value = 0.9;
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(vel * 0.45, t + 0.004);
    amp.gain.exponentialRampToValueAtTime(0.001, t + 1.6);
    src.connect(hp).connect(amp).connect(dest);
    this.tidy(src, amp);
  }

  /** Tom: a sine that drops onto its note. As timpani it rings longer, with a fifth above it. */
  private tom(dest: AudioNode, t: number, midi: number, vel: number, timpani = false) {
    if (this.full(HARD_CAP)) return;
    const ctx = this.ctx;
    const f = mtof(midi);
    const len = timpani ? 0.9 : 0.42;
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(vel * 0.6, t + 0.003);
    amp.gain.exponentialRampToValueAtTime(0.001, t + len);
    amp.connect(dest);

    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(f * 1.6, t);
    o.frequency.exponentialRampToValueAtTime(f, t + 0.06);
    o.connect(amp);
    o.start(t);
    o.stop(t + len + 0.02);
    this.tidy(o, amp);

    if (timpani) {
      const fifth = ctx.createOscillator();
      fifth.frequency.value = f * 1.5;
      const fifthLevel = ctx.createGain();
      fifthLevel.gain.value = 0.25;
      fifth.connect(fifthLevel).connect(amp);
      fifth.start(t);
      fifth.stop(t + len + 0.02);

      // The mallet: a soft thump of low noise.
      const thump = this.noise(t, 0.05);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 500;
      const thumpAmp = ctx.createGain();
      thumpAmp.gain.setValueAtTime(vel * 0.4, t);
      thumpAmp.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
      thump.connect(lp).connect(thumpAmp).connect(dest);
      this.tidy(thump, thumpAmp, false);
    }
  }

  /** Swoosh: noise through a bandpass sweeping upwards, peaking at time `peak`. */
  private swoosh(dest: AudioNode, peak: number, dur: number, vel: number) {
    const ctx = this.ctx;
    const t = Math.max(ctx.currentTime + 0.005, peak - dur);
    const len = Math.max(0.05, peak - t);
    const src = this.noise(t, len + 0.06);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 1.8;
    bp.frequency.setValueAtTime(350, t);
    bp.frequency.exponentialRampToValueAtTime(7000, t + len);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.0001, t);
    amp.gain.exponentialRampToValueAtTime(vel, t + len);
    amp.gain.setTargetAtTime(0, t + len, 0.012);
    src.connect(bp).connect(amp).connect(dest);
    this.tidy(src, amp);
  }

  /** A muted-trumpet "wah": a saw through a resonant bandpass that opens and shuts. */
  private wah(dest: AudioNode, t: number, midi: number, dur: number, vel: number, sag: boolean) {
    const ctx = this.ctx;
    const f = mtof(midi);
    const end = t + dur;
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(f, t);
    if (sag) {
      // The last note gives up: a wide wobble, then it slides off the bottom.
      o.frequency.setValueAtTime(f, t + dur * 0.45);
      o.frequency.exponentialRampToValueAtTime(f * 0.84, end);
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 6;
      const depth = ctx.createGain();
      depth.gain.setValueAtTime(0, t);
      depth.gain.linearRampToValueAtTime(28, t + dur * 0.4);
      lfo.connect(depth).connect(o.detune);
      lfo.start(t);
      lfo.stop(end + 0.2);
    }
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 4;
    bp.frequency.setValueAtTime(420, t);
    bp.frequency.exponentialRampToValueAtTime(1500, t + Math.min(0.12, dur * 0.35));
    bp.frequency.exponentialRampToValueAtTime(380, end);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(vel * 0.55, t + 0.02);
    amp.gain.setTargetAtTime(0, end - 0.03, 0.03);
    o.connect(bp).connect(amp).connect(dest);
    o.start(t);
    o.stop(end + 0.2);
    this.tidy(o, amp);
  }
}
