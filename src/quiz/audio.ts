// Every sound is synthesised here with WebAudio: no audio files. A soft, airy
// palette (sine and triangle tones through a small echo) so it suits a game you
// play every day.

type Wave = OscillatorType;

/** Notes of a D major pentatonic run, rising with rarity. */
const SCALE = [293.66, 329.63, 369.99, 440, 493.88, 587.33, 659.25, 739.99, 880, 987.77, 1174.66];

export class Sound {
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  muted: boolean;

  constructor(muted = false) {
    this.muted = muted;
  }

  /** Must be called from a user gesture the first time (browser autoplay rules). */
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const AC = window.AudioContext ?? (window as any).webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const master = this.ctx.createGain();
    master.gain.value = 0.5;
    // A short feedback echo gives the tones some space.
    const delay = this.ctx.createDelay(1);
    delay.delayTime.value = 0.19;
    const fb = this.ctx.createGain();
    fb.gain.value = 0.22;
    const wet = this.ctx.createGain();
    wet.gain.value = 0.28;
    delay.connect(fb).connect(delay);
    delay.connect(wet).connect(master);
    const bus = this.ctx.createGain();
    bus.connect(master);
    bus.connect(delay);
    master.connect(this.ctx.destination);
    this.out = bus;
  }

  private tone(freq: number, at: number, dur: number, opts: { wave?: Wave; gain?: number; slide?: number; attack?: number } = {}) {
    if (this.muted || !this.ctx || !this.out) return;
    const t = this.ctx.currentTime + at;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = opts.wave ?? 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (opts.slide) o.frequency.exponentialRampToValueAtTime(freq * opts.slide, t + dur);
    const peak = opts.gain ?? 0.25;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + (opts.attack ?? 0.008));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.out);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  private noise(at: number, dur: number, gain: number, from: number, to: number) {
    if (this.muted || !this.ctx || !this.out) return;
    const t = this.ctx.currentTime + at;
    const len = Math.ceil(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 1.2;
    f.frequency.setValueAtTime(from, t);
    f.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + dur * 0.3);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.out);
    src.start(t);
  }

  /** A keypress: a tiny wooden tick. */
  key() {
    this.tone(1800 + Math.random() * 300, 0, 0.03, { wave: 'triangle', gain: 0.03 });
  }
  /** Sending an answer: a soft whoosh. */
  submit() {
    this.noise(0, 0.22, 0.12, 600, 2600);
  }
  /** Not recognised / wrong sort of place: two muted low notes, no blame. */
  shrug() {
    this.tone(330, 0, 0.12, { wave: 'triangle', gain: 0.12 });
    this.tone(294, 0.1, 0.16, { wave: 'triangle', gain: 0.1 });
  }
  /** A real place that doesn't fit: a dull downward knock. */
  strike() {
    this.tone(196, 0, 0.32, { wave: 'triangle', gain: 0.28, slide: 0.7 });
    this.noise(0, 0.12, 0.08, 300, 120);
  }
  /** Out of tries, or time: a falling minor third. */
  miss() {
    this.tone(293.66, 0, 0.35, { wave: 'sine', gain: 0.2 });
    this.tone(246.94, 0.22, 0.6, { wave: 'sine', gain: 0.18 });
  }
  /** An accepted answer: more notes, higher, the rarer it is. */
  reveal(level: number) {
    const n = 2 + level;
    for (let i = 0; i < n; i++) {
      const note = SCALE[Math.min(level + i * 2, SCALE.length - 1)];
      this.tone(note, i * 0.085, 0.5, { wave: i === n - 1 ? 'sine' : 'triangle', gain: 0.16 });
    }
    if (level >= 3) this.tone(SCALE[SCALE.length - 1] * (level === 4 ? 1.5 : 1), n * 0.085, 1.1, { gain: 0.09, attack: 0.05 });
    if (level === 4) this.noise(n * 0.085, 0.9, 0.05, 4000, 9000);
  }
  /** The last five seconds. */
  tick(urgent: boolean) {
    this.tone(urgent ? 1046.5 : 880, 0, 0.05, { wave: 'square', gain: 0.025 });
  }
  /** End of a run: a little rising arpeggio and a held chord. */
  finale(good: boolean) {
    const notes = good ? [0, 2, 4, 6, 8] : [0, 2, 3];
    notes.forEach((s, i) => this.tone(SCALE[s], i * 0.11, 0.9, { wave: 'triangle', gain: 0.14 }));
    const at = notes.length * 0.11;
    for (const s of good ? [4, 6, 8] : [0, 3]) this.tone(SCALE[s], at, 1.6, { gain: 0.08, attack: 0.08 });
  }
  /** A button press. */
  click() {
    this.tone(660, 0, 0.06, { wave: 'triangle', gain: 0.06 });
  }
}
