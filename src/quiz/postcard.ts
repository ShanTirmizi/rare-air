// A picture of the climb to keep or send: the mountain as you left it, your lanterns
// on the ridge, and how high you got.
export interface Card { alt: number; label: string; line: string; stops: string[] }

export const CARD_W = 1200, CARD_H = 1500;

export async function drawPostcard(view: HTMLCanvasElement, c: Card): Promise<Blob> {
  await document.fonts.ready;
  const cv = document.createElement('canvas'); cv.width = CARD_W; cv.height = CARD_H;
  const k = cv.getContext('2d')!;
  k.drawImage(view, 0, 0, CARD_W, CARD_H);
  const shade = (y0: number, y1: number, a0: number, a1: number) => { const g = k.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, `rgba(5,10,28,${a0})`); g.addColorStop(1, `rgba(5,10,28,${a1})`); k.fillStyle = g; k.fillRect(0, Math.min(y0, y1), CARD_W, Math.abs(y1 - y0)); };
  shade(0, 520, 0.55, 0); shade(CARD_H - 420, CARD_H, 0, 0.72);
  const type = (weight: number, size: number, stretch: string) => { k.font = `${weight} ${size}px Archivo, sans-serif`; (k as unknown as { fontStretch: string }).fontStretch = stretch; };
  k.fillStyle = '#eef4ff'; k.textBaseline = 'alphabetic';
  type(800, 40, 'expanded'); k.fillText('Rare Air', 72, 108);
  type(600, 30, 'normal'); k.textAlign = 'right'; k.globalAlpha = 0.85; k.fillText(c.label, CARD_W - 72, 106); k.globalAlpha = 1; k.textAlign = 'left';
  const big = `${Math.round(c.alt).toLocaleString('en-GB')} m`;
  let size = 210; do { type(900, size, 'expanded'); size -= 6; } while (k.measureText(big).width > CARD_W - 144 && size > 90);
  k.fillText(big, 64, 310);
  // One square per prompt, in the colour of the band it reached.
  const n = c.stops.length, gap = 12, w = Math.min(120, (CARD_W - 144 - gap * (n - 1)) / Math.max(1, n));
  c.stops.forEach((col, i) => { k.fillStyle = col; k.beginPath(); k.roundRect(72 + i * (w + gap), CARD_H - 210, w, 18, 9); k.fill(); });
  k.fillStyle = '#eef4ff'; type(650, 34, 'normal'); k.fillText(c.line, 72, CARD_H - 136, CARD_W - 144);
  type(500, 25, 'normal'); k.globalAlpha = 0.75; k.fillText('rareair.shantirmizi.com', 72, CARD_H - 76);
  k.textAlign = 'right'; type(500, 18, 'normal'); k.globalAlpha = 0.55; k.fillText('Terrain © swisstopo, EOxCloudless', CARD_W - 72, CARD_H - 76);
  return new Promise((ok, no) => cv.toBlob(b => (b ? ok(b) : no(new Error('no image'))), 'image/jpeg', 0.92));
}
