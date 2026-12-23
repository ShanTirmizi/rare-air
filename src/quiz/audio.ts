// Every sound is synthesised here with WebAudio: no audio files. Over a bed of
// mountain air (wind that thins and sharpens with height, cowbells in the valley, a
// slow pad) sit soft tones with an alpine echo, so it suits a game you play every day.

type Wave = OscillatorType;

/** Notes of a D major pentatonic run, rising with rarity. */
const SCALE = [293.66, 329.63, 369.99, 440, 493.88, 587.33, 659.25, 739.99, 880, 987.77, 1174.66];

export class Sound {
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private _muted = false;
  private master: GainNode | null = null;
  private wind: { low: GainNode; lowF: BiquadFilterNode; high: GainNode; highF: BiquadFilterNode } | null = null;
  private bed: GainNode | null = null;
  private at = 'home';
  private nextBell = 0; private nextPad = 0; private chord = 0; private nextBeat = 0;
  get muted() { return this._muted; }
  set muted(v: boolean) {
    this._muted = v;
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(v ? 0 : 0.5, this.ctx.currentTime, 0.08);
  }

  constructor(muted = false) {
    this._muted = muted;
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
    master.gain.value = this._muted ? 0 : 0.5;
    this.master = master;
    // A short feedback echo gives the tones some space.
    const delay = this.ctx.createDelay(1);
    delay.delayTime.value = 0.27;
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
    this.startAir(master);
  }

  /** Two loops of filtered noise make the wind; everything else in the air is scheduled live. */
  private startAir(master: GainNode) {
    const c = this.ctx!, len = c.sampleRate * 5, buf = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = buf.getChannelData(ch); let b = 0; for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; b = (b + 0.035 * w) / 1.035; d[i] = b * 2.4 + w * 0.12; } for (let i = 0; i < 4000; i++) d[i] = d[i] * (i / 4000) + d[len - 4000 + i] * (1 - i / 4000); }
    this.bed = c.createGain(); this.bed.gain.value = 0; this.bed.connect(master);
    this.bed.gain.setTargetAtTime(1.7, c.currentTime, 1.6);
    const layer = (type: BiquadFilterType, f: number, q: number, rate: number) => { const s = c.createBufferSource(); s.buffer = buf; s.loop = true; s.loopEnd = (len - 4000) / c.sampleRate; s.playbackRate.value = rate; const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = c.createGain(); g.gain.value = 0; s.connect(fl).connect(g).connect(this.bed!); s.start(); return [g, fl] as const; };
    const [low, lowF] = layer('lowpass', 320, 0.6, 1), [high, highF] = layer('bandpass', 900, 5, 1.3);
    this.wind = { low, lowF, high, highF };
  }

  place(screen: string) { this.at = screen; }

  /** Called every frame: t is the climb (0 the valley, 1 the summit), storm 0…1. */
  air(t: number, storm: number, moving: boolean) {
    const c = this.ctx, w = this.wind; if (!c || !w || !this.bed || this._muted) return;
    const now = c.currentTime, gust = 0.6 + 0.4 * Math.sin(now * 0.37) * Math.sin(now * 0.23 + 1), hi = Math.min(1, t), quiet = this.at === 'mapq' ? 0.25 : 1, m = moving ? 1 : 0;
    w.low.gain.setTargetAtTime((0.10 + hi * 0.20 + storm * 0.5 + m * 0.34) * gust * quiet, now, 0.25);
    w.lowF.frequency.setTargetAtTime(260 + hi * 420 + storm * 700 + m * 900, now, 0.3);
    w.high.gain.setTargetAtTime((hi * hi * 0.10 + storm * 0.20 + m * 0.05) * gust * quiet, now, 0.4);
    w.highF.frequency.setTargetAtTime(620 + hi * 500 + gust * 260 + storm * 300, now, 0.5);
    // Cowbells drift up from the meadows.
    if (now > this.nextBell) { this.nextBell = now + 0.5 + Math.random() * 3.2; if (t < 0.22 && this.at !== 'mapq') this.bell(0.016 * (1 - t / 0.22)); }
    // A slow pad, four chords round.
    if (now > this.nextPad) { this.nextPad = now + 8; const C = [[146.83, 220, 293.66, 369.99], [123.47, 185, 246.94, 369.99], [98, 196, 293.66, 440], [110, 220, 329.63, 493.88]][this.chord++ % 4]; for (const f of C) this.pad(f * (hi > 0.6 && f > 250 ? 2 : 1), 0.020 * quiet); }
    // Thin air: your own pulse.
    if ((t > 0.78 || storm > 0.35) && this.at === 'play' && now > this.nextBeat) { const fast = storm > 0.35 ? 0.62 : 1.05; this.nextBeat = now + fast; for (const d of [0, 0.17]) this.thump(d, 0.10 + storm * 0.12); }
  }
  private bell(gain: number) {
    const c = this.ctx!, f = 520 + Math.random() * 420, pan = c.createStereoPanner(); pan.pan.value = Math.random() * 1.6 - 0.8; pan.connect(this.out!); const n = 1 + Math.floor(Math.random() * 3);
    for (let k = 0; k < n; k++) for (const [r, g, d] of [[1, 1, 0.5], [2.71, 0.5, 0.28], [4.3, 0.3, 0.16]]) { const o = c.createOscillator(), a = c.createGain(), t = c.currentTime + k * (0.16 + Math.random() * 0.12); o.frequency.value = f * r; a.gain.setValueAtTime(0.0001, t); a.gain.exponentialRampToValueAtTime(gain * g, t + 0.004); a.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(a).connect(pan); o.start(t); o.stop(t + d + 0.05); }
  }
  private pad(freq: number, gain: number) {
    const c = this.ctx!, t = c.currentTime, f = c.createBiquadFilter(), g = c.createGain(); f.type = 'lowpass'; f.frequency.setValueAtTime(300, t); f.frequency.linearRampToValueAtTime(900, t + 4); f.frequency.linearRampToValueAtTime(300, t + 11);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 3.5); g.gain.linearRampToValueAtTime(0, t + 11.5); f.connect(g).connect(this.bed!);
    for (const d of [-4, 5]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = freq; o.detune.value = d; o.connect(f); o.start(t); o.stop(t + 11.6); }
  }
  private thump(at: number, gain: number) { this.tone(62, at, 0.16, { gain, slide: 0.6 }); }

  /** The climb itself: a rush of air and a rising chord, bigger for rarer answers. */
  climb(level: number, seconds: number) {
    this.noise(0, seconds, 0.05 + level * 0.022, 260, 1500 + level * 500);
    const n = 2 + level; for (let i = 0; i < n; i++) this.tone(SCALE[i * 2 % SCALE.length] / 2, 0.15 + i * 0.12, seconds + 0.6, { wave: 'triangle', gain: 0.035 + level * 0.008, attack: seconds * 0.6 });
    if (level >= 3) this.tone(73.4, seconds * 0.8, 1.8, { gain: 0.26, slide: 0.55 });
  }
  /** A slip: loose stone rattling away below. */
  rockfall() {
    for (let i = 0; i < 9; i++) this.noise(0.05 + i * 0.07 + Math.random() * 0.06, 0.09, 0.10 * (1 - i / 11), 500 + Math.random() * 500, 160);
    this.noise(0, 1.1, 0.12, 180, 60);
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
