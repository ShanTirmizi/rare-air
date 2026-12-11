// The commentators' AI voices: a neural text-to-speech model (Kokoro) running on
// the graphics card in a worker. A line takes ~1 s to voice, so only the latest
// line matters: if two arrive while one is being made, the older one is dropped.
// A line never cuts off the one being spoken; it waits for it to finish.

export type VoiceState = 'idle' | 'loading' | 'ready' | 'failed';

/** Can this browser run the AI voices at a usable speed? (Needs WebGPU.) */
export const aiVoiceSupported = typeof navigator !== 'undefined' && 'gpu' in navigator;

export class NeuralVoice {
  state: VoiceState = 'idle';
  /** Download progress, 0–1, while loading. */
  progress = 0;
  onState: (() => void) | null = null;

  private worker: Worker | null = null;
  private busy = false;
  /** The newest line waiting to be voiced (older ones are dropped). */
  private waiting: { id: number; text: string; voice: string; speed: number; at: number } | null = null;
  private asked = new Map<number, number>();
  private nextId = 1;
  private latest = 0;
  private playing: AudioBufferSourceNode | null = null;
  private queued: AudioBuffer | null = null;

  constructor(private ctx: () => AudioContext | null, private out: () => AudioNode | null) {}

  load() {
    if (this.worker || !aiVoiceSupported) return;
    this.set('loading');
    this.worker = new Worker(new URL('./voice-worker.ts', import.meta.url), { type: 'module' });
    this.worker.onmessage = e => this.onMessage(e.data);
    this.worker.onerror = () => this.set('failed');
    this.worker.postMessage({ type: 'load', device: 'webgpu', dtype: 'fp16' });
  }

  private set(s: VoiceState) {
    this.state = s;
    this.onState?.();
  }

  say(text: string, voice: string, speed: number) {
    if (this.state !== 'ready') return;
    const id = this.nextId++;
    this.latest = id;
    this.waiting = { id, text, voice, speed, at: performance.now() };
    this.pump();
  }

  private pump() {
    if (this.busy || !this.waiting || !this.worker) return;
    const w = this.waiting;
    this.waiting = null;
    this.busy = true;
    this.asked.set(w.id, w.at);
    this.worker.postMessage({ type: 'say', id: w.id, text: w.text, voice: w.voice, speed: w.speed });
  }

  private onMessage(m: { type: string; id?: number; audio?: Float32Array; rate?: number; loaded?: number; total?: number }) {
    if (m.type === 'progress') {
      this.progress = m.total ? m.loaded! / m.total : 0;
      this.onState?.();
    } else if (m.type === 'ready') {
      this.set('ready');
    } else if (m.type === 'error') {
      this.busy = false;
      if (this.state === 'loading') this.set('failed');
      this.pump();
    } else if (m.type === 'audio') {
      this.busy = false;
      const at = this.asked.get(m.id!) ?? 0;
      this.asked.delete(m.id!);
      // Only the newest line is worth hearing, and only while it's fresh.
      if (m.id === this.latest && performance.now() - at < 5000) this.play(m.audio!, m.rate!);
      this.pump();
    }
  }

  private play(samples: Float32Array, rate: number) {
    const ctx = this.ctx(), out = this.out();
    if (!ctx || !out) return;
    const buf = ctx.createBuffer(1, samples.length, rate);
    buf.copyToChannel(samples as Float32Array<ArrayBuffer>, 0);
    if (this.playing) { this.queued = buf; return; }
    this.start(buf);
  }

  private start(buf: AudioBuffer) {
    const ctx = this.ctx()!, out = this.out()!;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(out);
    src.onended = () => {
      if (this.playing !== src) return;
      this.playing = null;
      const next = this.queued;
      this.queued = null;
      if (next) this.start(next);
    };
    this.playing = src;
    src.start();
  }

  /** Stop talking and forget anything waiting. */
  hush() {
    this.latest = this.nextId++;
    this.waiting = null;
    this.queued = null;
    const p = this.playing;
    this.playing = null;
    try { p?.stop(); } catch { /* already stopped */ }
  }
}
