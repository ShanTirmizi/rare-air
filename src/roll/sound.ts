// Every sound is made here with WebAudio, no files: wooden clacks when a corner
// hits the hill, a countdown, the crowd, a slide whistle into the gap and the
// sad trombone for a good roast. The commentator's voice is the browser's own
// speech synthesis.

export class RollSound {
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private recent: number[] = [];
  sfx = true;
  voice = true;
  private voicePick: SpeechSynthesisVoice | null = null;

  constructor() {
    try {
      this.sfx = localStorage.getItem('roll:sfx') !== '0';
      this.voice = localStorage.getItem('roll:voice') !== '0';
    } catch { /* private mode */ }
    if ('speechSynthesis' in window) {
      const choose = () => {
        const vs = speechSynthesis.getVoices();
        // A British-sounding commentator if we can find one.
        this.voicePick =
          vs.find(v => /Daniel|Arthur|Oliver|George/i.test(v.name) && v.lang.startsWith('en-GB')) ??
          vs.find(v => v.lang === 'en-GB') ??
          vs.find(v => v.lang.startsWith('en')) ?? null;
      };
      choose();
      speechSynthesis.onvoiceschanged = choose;
    }
  }

  save() {
    try {
      localStorage.setItem('roll:sfx', this.sfx ? '1' : '0');
      localStorage.setItem('roll:voice', this.voice ? '1' : '0');
    } catch { /* ignore */ }
  }

  /** Call from a click the first time (autoplay rules). */
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') void this.ctx.resume(); return; }
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.ratio.value = 6;
    const master = this.ctx.createGain();
    master.gain.value = 0.6;
    master.connect(comp).connect(this.ctx.destination);
    this.out = master;
    const len = this.ctx.sampleRate * 2;
    this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }

  private ok() { return this.sfx && this.ctx && this.out; }

  private tone(freq: number, at: number, dur: number, o: { wave?: OscillatorType; gain?: number; to?: number; vib?: number } = {}) {
    const ctx = this.ctx!;
    const t = ctx.currentTime + at;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = o.wave ?? 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + dur);
    if (o.vib) {
      const lfo = ctx.createOscillator();
      const lg = ctx.createGain();
      lfo.frequency.value = 6;
      lg.gain.value = o.vib;
      lfo.connect(lg).connect(osc.frequency);
      lfo.start(t); lfo.stop(t + dur + 0.05);
    }
    const peak = o.gain ?? 0.2;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + 0.015);
    g.gain.setValueAtTime(peak, t + dur * 0.7);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(this.out!);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  private burst(at: number, dur: number, freq: number, q: number, gain: number, type: BiquadFilterType = 'bandpass') {
    const ctx = this.ctx!;
    const t = ctx.currentTime + at;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.out!);
    src.start(t, Math.random());
    src.stop(t + dur + 0.02);
    return { g, t };
  }

  /** A corner hits the hill. Bigger shapes are deeper; harder hits are louder. */
  clack(strength: number, scale = 1) {
    if (!this.ok()) return;
    const now = this.ctx!.currentTime;
    this.recent = this.recent.filter(t => now - t < 0.08);
    if (this.recent.length > 5) return; // a crowd of clacks just turns to mush
    this.recent.push(now);
    const v = Math.min(1, strength / 3);
    const pitch = (900 + Math.random() * 300) / Math.sqrt(scale);
    this.burst(0, 0.05 + v * 0.05, pitch, 6, 0.08 + v * 0.35);
    this.tone(pitch * 0.32, 0, 0.07, { wave: 'triangle', gain: 0.03 + v * 0.12, to: pitch * 0.25 });
  }

  /** Two countries smash into each other. */
  crash(strength: number) {
    if (!this.ok()) return;
    const v = Math.min(1, strength / 4);
    this.burst(0, 0.25, 400, 1.2, 0.25 + v * 0.4);
    this.tone(120, 0, 0.18, { wave: 'square', gain: 0.08 + v * 0.1, to: 60 });
  }

  beep(final = false) {
    if (!this.ok()) return;
    this.tone(final ? 880 : 440, 0, final ? 0.45 : 0.18, { wave: 'square', gain: 0.09 });
  }

  /** wah, wah, wah, waaaah */
  trombone() {
    if (!this.ok()) return;
    const notes = [311, 294, 277, 262];
    notes.forEach((f, i) => this.tone(f, i * 0.38, i === 3 ? 1.1 : 0.34, { wave: 'sawtooth', gain: 0.07, vib: i === 3 ? 9 : 0, to: i === 3 ? 247 : undefined }));
  }

  /** Down into the gap. */
  whistle() {
    if (!this.ok()) return;
    this.tone(1800, 0, 0.9, { wave: 'sine', gain: 0.12, to: 220 });
  }

  /** The crowd goes wild. */
  cheer(big = true) {
    if (!this.ok()) return;
    const ctx = this.ctx!;
    const dur = big ? 2.6 : 1.4;
    const { g, t } = this.burst(0, dur, 1400, 0.6, 0.0001);
    g.gain.cancelScheduledValues(t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(big ? 0.5 : 0.25, t + 0.3);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    if (big) [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.05 + i * 0.11, 0.35, { wave: 'triangle', gain: 0.09 }));
    void ctx;
  }

  /** Ooooh (a near miss, a big fall). */
  groan() {
    if (!this.ok()) return;
    this.tone(220, 0, 0.9, { wave: 'sawtooth', gain: 0.04, to: 150, vib: 4 });
    this.burst(0, 0.9, 500, 0.8, 0.12, 'lowpass');
  }

  /** Read a line out. Only the latest matters: a stale line is cut off. */
  speak(text: string, rate = 1.08) {
    if (!this.voice || !('speechSynthesis' in window)) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text.replace(/°/g, ' degrees').replace(/(\d)–(\d)/g, '$1 to $2'));
    if (this.voicePick) u.voice = this.voicePick;
    u.rate = rate;
    u.pitch = 1;
    speechSynthesis.speak(u);
  }

  hush() {
    if ('speechSynthesis' in window) speechSynthesis.cancel();
  }
}
