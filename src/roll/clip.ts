// Save the highlights as a video to share: the 3D view is copied into a 2D
// canvas each frame with TV graphics drawn on top (the page's own overlays
// aren't part of the WebGL canvas), and the browser's MediaRecorder encodes it.

export interface ClipCard { title: string; rows: { flag: string | null | undefined; name: string; note: string }[] }

export class ClipRecorder {
  private canvas = document.createElement('canvas');
  private ctx = this.canvas.getContext('2d')!;
  private rec: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private mime = '';
  private flags = new Map<string, HTMLImageElement>();
  active = false;

  static get supported(): boolean {
    return typeof MediaRecorder !== 'undefined' && 'captureStream' in HTMLCanvasElement.prototype &&
      ['video/mp4', 'video/webm'].some(t => MediaRecorder.isTypeSupported(t));
  }

  get ext() { return this.mime.includes('mp4') ? 'mp4' : 'webm'; }

  /** Preload flag images so they can be drawn into the video. */
  preload(urls: (string | null | undefined)[]) {
    for (const u of urls) {
      if (!u || this.flags.has(u)) continue;
      const img = new Image();
      img.src = u;
      this.flags.set(u, img);
    }
  }

  start(src: HTMLCanvasElement) {
    // Same shape as the screen, at most 1280 px on the long side (even numbers for the encoder).
    const k = Math.min(1, 1280 / Math.max(src.width, src.height));
    this.canvas.width = Math.round((src.width * k) / 2) * 2;
    this.canvas.height = Math.round((src.height * k) / 2) * 2;
    this.mime = ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t)) ?? '';
    const stream = this.canvas.captureStream(30);
    this.rec = new MediaRecorder(stream, { mimeType: this.mime, videoBitsPerSecond: 8_000_000 });
    this.chunks = [];
    this.rec.ondataavailable = e => { if (e.data.size) this.chunks.push(e.data); };
    this.rec.start(250);
    this.active = true;
  }

  /** Copy this frame (call straight after rendering) and draw the graphics. */
  frame(src: HTMLCanvasElement, label: string, card: ClipCard | null = null) {
    if (!this.active) return;
    const c = this.ctx, W = this.canvas.width, H = this.canvas.height, u = Math.min(W, H) / 720;
    c.drawImage(src, 0, 0, W, H);
    c.textBaseline = 'middle';
    // Brand, top left.
    c.font = `900 ${34 * u}px "Inter Tight", system-ui, sans-serif`;
    c.fillStyle = 'rgba(0,0,0,0.35)';
    c.fillText('ROLL CALL', 30 * u + 2, 44 * u + 2);
    c.fillStyle = '#ffd84a';
    c.fillText('ROLL CALL', 30 * u, 44 * u);
    if (card) {
      c.fillStyle = 'rgba(10,12,16,0.72)';
      c.fillRect(0, 0, W, H);
      c.textAlign = 'center';
      c.fillStyle = '#ffd84a';
      c.font = `900 ${54 * u}px "Inter Tight", system-ui, sans-serif`;
      c.fillText(card.title, W / 2, H * 0.3);
      card.rows.forEach((r, i) => {
        const y = H * 0.3 + (90 + i * 64) * u;
        const img = r.flag ? this.flags.get(r.flag) : null;
        c.font = `800 ${34 * u}px "Inter Tight", system-ui, sans-serif`;
        const text = `${['🥇', '🥈', '🥉'][i] ?? ''} ${r.name}`;
        const tw = c.measureText(text).width;
        const fw = 54 * u, gap = 14 * u;
        const x0 = W / 2 - (tw + fw + gap) / 2;
        if (img?.complete && img.naturalWidth) c.drawImage(img, x0, y - 18 * u, fw, 36 * u);
        c.textAlign = 'left';
        c.fillStyle = '#fff';
        c.fillText(text, x0 + fw + gap, y);
        c.textAlign = 'center';
        c.fillStyle = '#98a1b0';
        c.font = `700 ${22 * u}px "Inter Tight", system-ui, sans-serif`;
        c.fillText(r.note, W / 2, y + 30 * u);
      });
      c.textAlign = 'left';
      return;
    }
    // Replay lower third.
    if (label) {
      c.font = `800 ${24 * u}px "Inter Tight", system-ui, sans-serif`;
      const tw = c.measureText(label.toUpperCase()).width;
      const x = 30 * u, y = H - 60 * u, h = 44 * u;
      c.fillStyle = '#ff5a4a';
      c.fillRect(x, y - h / 2, 14 * u, h);
      c.fillStyle = 'rgba(12,14,18,0.86)';
      c.fillRect(x + 14 * u, y - h / 2, tw + 32 * u, h);
      c.fillStyle = '#fff';
      c.fillText(label.toUpperCase(), x + 30 * u, y + 1);
    }
  }

  stop(): Promise<Blob | null> {
    const rec = this.rec;
    this.active = false;
    if (!rec) return Promise.resolve(null);
    return new Promise(res => {
      rec.onstop = () => res(this.chunks.length ? new Blob(this.chunks, { type: this.mime.split(';')[0] }) : null);
      rec.stop();
      this.rec = null;
    });
  }
}
