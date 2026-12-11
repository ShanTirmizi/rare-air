// The commentators' voices: Kokoro, a small neural text-to-speech model, run in
// this worker so the race never stutters while a line is being voiced.
import { KokoroTTS } from 'kokoro-js';

const MODEL = 'onnx-community/Kokoro-82M-v1.0-ONNX';
let tts: KokoroTTS | null = null;

type In =
  | { type: 'load'; device: 'webgpu' | 'wasm'; dtype: 'fp32' | 'fp16' | 'q8' | 'q4f16' }
  | { type: 'say'; id: number; text: string; voice: string; speed: number };

self.onmessage = async (e: MessageEvent<In>) => {
  const m = e.data;
  try {
    if (m.type === 'load') {
      const seen = new Map<string, [number, number]>();
      tts = await KokoroTTS.from_pretrained(MODEL, {
        dtype: m.dtype,
        device: m.device,
        progress_callback: (p: { status: string; file?: string; loaded?: number; total?: number }) => {
          if (p.status !== 'progress' || !p.file) return;
          seen.set(p.file, [p.loaded ?? 0, p.total ?? 0]);
          let a = 0, b = 0;
          for (const [l, t] of seen.values()) { a += l; b += t; }
          postMessage({ type: 'progress', loaded: a, total: b });
        },
      });
      // Warm up: the first generation compiles the shaders.
      await tts.generate('Ready.', { voice: 'bm_george' });
      postMessage({ type: 'ready' });
    } else if (m.type === 'say') {
      if (!tts) throw new Error('not loaded');
      const t0 = performance.now();
      const out = await tts.generate(m.text, { voice: m.voice as 'bm_george', speed: m.speed });
      const audio = out.audio as Float32Array;
      postMessage({ type: 'audio', id: m.id, audio, rate: out.sampling_rate, ms: performance.now() - t0 }, { transfer: [audio.buffer] });
    }
  } catch (err) {
    postMessage({ type: 'error', id: m.type === 'say' ? m.id : -1, message: String(err) });
  }
};
