// Every sound is made here with WebAudio, no files: wooden clacks when a corner
// hits the hill, a countdown, the crowd, a slide whistle into the gap and the
// sad trombone for a good roast. The commentators are AI voices (voice.ts) when
// the browser can run them, else the browser's own speech synthesis.
import { NeuralVoice, aiVoiceSupported } from './voice.ts';
import { Music, type MusicMode, type MusicSting } from './music.ts';

export type VoiceKind = 'ai' | 'basic';
type Tone = 'hype' | 'roast' | 'info' | 'pick';

/** Two commentators: George calls the race, Emma does the roasts. */
const AI_VOICE: Record<Tone, { voice: string; speed: number }> = {
  hype: { voice: 'bm_george', speed: 1.12 },
  info: { voice: 'bm_george', speed: 1.05 },
  roast: { voice: 'bf_emma', speed: 1.05 },
  pick: { voice: 'bf_emma', speed: 1.05 },
};

/** Say numbers and symbols the way a commentator would. */
function speakable(text: string): string {
  return text
    .replace(/°/g, ' degrees')
    .replace(/(\d)–(\d)/g, '$1 to $2')
    .replace(/(\d) ?m\/s\b/g, '$1 metres a second')
    .replace(/(\d) ?km\/h\b/g, '$1 kilometres an hour')
    .replace(/(\d) ?m\b/g, '$1 metres')
    .replace(/(\d) ?s\b/g, '$1 seconds');
}

export class RollSound {
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private recent: number[] = [];
  sfx = true;
  voice = true;
  /** The soundtrack (music.ts), made on the first click. */
  private music: Music | null = null;
  musicOn = true;
  private musicMode: MusicMode = 'menu';
  private duckT = 0;
  private crowdGain: GainNode | null = null;
  private crowdLevel = 0;
  /** AI voices or the browser's own. AI is the default where it runs well (desktop, WebGPU). */
  voiceKind: VoiceKind = aiVoiceSupported && !matchMedia('(pointer: coarse)').matches ? 'ai' : 'basic';
  readonly neural: NeuralVoice;
  private voiceOut: AudioNode | null = null;
  private voicePick: SpeechSynthesisVoice | null = null;
  private voicePick2: SpeechSynthesisVoice | null = null;

  constructor() {
    try {
      this.sfx = localStorage.getItem('roll:sfx') !== '0';
      this.voice = localStorage.getItem('roll:voice') !== '0';
      this.musicOn = localStorage.getItem('roll:music') !== '0';
      const k = localStorage.getItem('roll:voiceKind');
      if (k === 'ai' || k === 'basic') this.voiceKind = k;
    } catch { /* private mode */ }
    if (!aiVoiceSupported) this.voiceKind = 'basic';
    this.neural = new NeuralVoice(() => this.ctx, () => this.voiceOut);
    if ('speechSynthesis' in window) {
      const choose = () => {
        const vs = speechSynthesis.getVoices().filter(v => v.lang.startsWith('en'));
        // The best-sounding English voices first (the "premium", "enhanced" and
        // "natural" ones are neural), British if we can, and a second, different
        // voice for the roasts.
        const score = (v: SpeechSynthesisVoice) =>
          (/premium|natural|neural/i.test(v.name) ? 40 : /enhanced/i.test(v.name) ? 30 : /google/i.test(v.name) ? 20 : 0) +
          (v.lang === 'en-GB' ? 10 : 0) + (v.localService ? 0 : 2);
        const ranked = [...vs].sort((a, b) => score(b) - score(a));
        this.voicePick = ranked[0] ?? null;
        this.voicePick2 = ranked.find(v => v !== this.voicePick && v.lang === this.voicePick?.lang) ?? this.voicePick;
      };
      choose();
      speechSynthesis.onvoiceschanged = choose;
    }
  }

  save() {
    try {
      localStorage.setItem('roll:sfx', this.sfx ? '1' : '0');
      localStorage.setItem('roll:voice', this.voice ? '1' : '0');
      localStorage.setItem('roll:music', this.musicOn ? '1' : '0');
      localStorage.setItem('roll:voiceKind', this.voiceKind);
    } catch { /* ignore */ }
  }

  /** Has audio been started (by a click)? */
  get started() { return !!this.ctx; }
  /** Call from a click the first time (autoplay rules). */
  unlock() {
    // Anything but running (suspended, or iOS's 'interrupted' after a call) gets a resume.
    if (this.ctx) { if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => {}); return; }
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
    // The crowd: a bed of murmur that swells when something happens.
    const bed = this.ctx.createBufferSource();
    const len2 = this.ctx.sampleRate * 3;
    const nb = this.ctx.createBuffer(2, len2, this.ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = nb.getChannelData(ch);
      let b0 = 0, b1 = 0;
      for (let i = 0; i < len2; i++) {
        // Pinkish noise with a slow wobble, so it sounds like many voices, not hiss.
        const w = Math.random() * 2 - 1;
        b0 = 0.99 * b0 + w * 0.06; b1 = 0.96 * b1 + w * 0.1;
        d[i] = (b0 + b1 + w * 0.05) * (0.8 + 0.2 * Math.sin(i / this.ctx.sampleRate * 2.1 + ch));
      }
    }
    bed.buffer = nb;
    bed.loop = true;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 700; bp.Q.value = 0.6;
    this.crowdGain = this.ctx.createGain();
    this.crowdGain.gain.value = 0;
    bed.connect(bp).connect(this.crowdGain).connect(master);
    bed.start();
    this.music = new Music(this.ctx, master);
    this.music.setVolume(0.42);
    this.music.setMode(this.musicOn ? this.musicMode : 'off');
    const len = this.ctx.sampleRate * 2;
    this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    // The voices get a broadcast-mic treatment: rumble cut, a little presence, levelled.
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass'; hp.frequency.value = 110;
    const pres = this.ctx.createBiquadFilter();
    pres.type = 'peaking'; pres.frequency.value = 3200; pres.Q.value = 0.9; pres.gain.value = 3;
    const vc = this.ctx.createDynamicsCompressor();
    vc.threshold.value = -20; vc.ratio.value = 3;
    const vg = this.ctx.createGain();
    vg.gain.value = 1.5;
    hp.connect(pres).connect(vc).connect(vg).connect(this.ctx.destination);
    this.voiceOut = hp;
  }

  /** Start fetching the AI voices (once, when the first race starts: it's 160 MB). */
  warmVoice() {
    if (this.voice && this.voiceKind === 'ai' && this.ctx) this.neural.load();
  }

  /** Is the AI voice the one that will speak right now? */
  get aiSpeaking(): boolean {
    return this.voice && this.voiceKind === 'ai' && this.neural.state === 'ready' && !!this.ctx;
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

  /** UI: a soft, glassy tick for taps and picks. */
  tick() {
    if (!this.ok()) return;
    this.tone(2400, 0, 0.05, { wave: 'sine', gain: 0.05, to: 1800 });
    this.tone(1200, 0, 0.04, { wave: 'triangle', gain: 0.025 });
  }

  /** UI: a rising swish for opening a game or a big moment. */
  swish(up = true) {
    if (!this.ok()) return;
    const g = this.burst(0, 0.35, up ? 900 : 2400, 0.8, 0.12);
    void g;
    this.tone(up ? 330 : 660, 0, 0.3, { wave: 'sine', gain: 0.05, to: up ? 660 : 330 });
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

  /** The boost: a rising rush of air. */
  whoosh() {
    if (!this.ok()) return;
    const { g, t } = this.burst(0, 0.7, 900, 0.7, 0.0001, 'bandpass');
    g.gain.cancelScheduledValues(t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.45, t + 0.15);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
    this.tone(220, 0, 0.5, { wave: 'sawtooth', gain: 0.06, to: 880 });
  }

  /** Ooooh (a near miss, a big fall). */
  groan() {
    if (!this.ok()) return;
    this.tone(220, 0, 0.9, { wave: 'sawtooth', gain: 0.04, to: 150, vib: 4 });
    this.burst(0, 0.9, 500, 0.8, 0.12, 'lowpass');
  }

  /**
   * Read a line out, in the voice for its tone. Only the latest matters. Returns
   * roughly how long it takes to say (s), so the next line waits for it.
   */
  /** How loud the crowd is, 0..1 (smoothed). */
  crowd(level: number) {
    if (!this.crowdGain || !this.ctx) return;
    const target = this.sfx ? Math.min(1, Math.max(0, level)) : 0;
    this.crowdLevel += (target - this.crowdLevel) * 0.04;
    this.crowdGain.gain.setTargetAtTime(this.crowdLevel * 0.22, this.ctx.currentTime, 0.1);
  }

  // ---------------------------------------------------------------- music
  /** Which part of the soundtrack to play (remembered until the first click makes the music). */
  setMusic(mode: MusicMode) {
    this.musicMode = mode;
    if (this.music && this.musicOn) this.music.setMode(mode);
  }
  sting(kind: MusicSting) { if (this.music && this.musicOn) this.music.sting(kind); }
  intensity(x: number) { this.music?.setIntensity(x); }
  setMusicOn(on: boolean) {
    this.musicOn = on;
    this.save();
    this.unlock();
    this.music?.setMode(on ? this.musicMode : 'off');
  }

  speak(text: string, tone: Tone = 'hype'): number {
    const words = text.split(/\s+/).length;
    if (!this.voice) return Math.max(2, words * 0.17);
    // Duck the music under the commentators while they talk.
    const hold = this.aiSpeaking ? 1.3 + words * 0.42 : 0.4 + words * 0.31;
    this.music?.duck(0.55);
    clearTimeout(this.duckT);
    this.duckT = window.setTimeout(() => this.music?.duck(0), hold * 1000);
    const said = speakable(text);
    if (this.aiSpeaking) {
      const v = AI_VOICE[tone];
      this.neural.say(said, v.voice, v.speed);
      return 1.3 + words * 0.42; // ~1.5 s to voice it, then the line itself
    }
    if (!('speechSynthesis' in window)) return Math.max(2, words * 0.17);
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(said);
    const roast = tone === 'roast' || tone === 'pick';
    const v = roast ? this.voicePick2 : this.voicePick;
    if (v) u.voice = v;
    // A bit of life: the race call is quicker and brighter, the roasts drier.
    u.rate = tone === 'hype' ? 1.14 : 1.04;
    u.pitch = tone === 'hype' ? 1.08 : roast ? 0.94 : 1;
    speechSynthesis.speak(u);
    return 0.4 + words * 0.31;
  }

  hush() {
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    this.neural.hush();
  }
}
