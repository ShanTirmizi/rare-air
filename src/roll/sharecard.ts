// A results card to share: a 1080×1350 picture (the shape social apps like)
// with the winner, the podium and the player's pick, drawn on a canvas.
import { flagUrl } from './flags.ts';

export interface ShareInfo {
  kicker: string;
  winner: string;
  rows: { id: string; name: string; value: string }[];
  you?: string;
}

function loadImg(src: string | undefined): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise(res => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = () => res(null);
    i.src = src;
  });
}

export async function shareCard(info: ShareInfo): Promise<Blob | null> {
  await document.fonts.ready;
  const W = 1080, H = 1350;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d')!;
  const font = (w: number, size: number) => `${w} ${size}px "Archivo Variable", "Inter Tight", system-ui, sans-serif`;
  // Background: night-blue with a soft spotlight, and a slanted yellow bar like the TV graphics.
  const bg = g.createRadialGradient(W * 0.7, H * 0.25, 50, W * 0.5, H * 0.5, H * 0.9);
  bg.addColorStop(0, '#22385c'); bg.addColorStop(1, '#0a111d');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  g.save();
  g.translate(0, 300); g.transform(1, -0.12, 0, 1, 0, 0);
  g.fillStyle = 'rgba(255, 216, 74, 0.08)'; g.fillRect(0, 0, W, 360);
  g.restore();
  (g as CanvasRenderingContext2D & { fontStretch: string }).fontStretch = 'expanded';
  g.textBaseline = 'alphabetic';
  g.fillStyle = '#ffd84a';
  g.font = font(900, 64);
  g.fillText('Roll', 80, 130);
  const rw = g.measureText('Roll ').width;
  g.fillStyle = '#ffffff';
  g.fillText('Call', 80 + rw, 130);
  g.fillStyle = '#8ea3bf';
  g.font = font(600, 30);
  g.fillText(info.kicker, 80, 190);
  // The winner, as big as it fits.
  g.fillStyle = '#ffffff';
  let size = 120;
  g.font = font(900, size);
  while (g.measureText(info.winner).width > W - 160 && size > 50) { size -= 4; g.font = font(900, size); }
  g.fillText(info.winner, 80, 400);
  g.fillStyle = '#ffd84a';
  g.font = font(900, 78);
  g.fillText('wins.', 80, 400 + 92);
  // The podium rows.
  const medals = [['#ffe68a', '#d6a520'], ['#f2f5f9', '#a6afbb'], ['#f0c39c', '#a8673a']];
  const flags = await Promise.all(info.rows.map(r => loadImg(flagUrl(r.id))));
  info.rows.slice(0, 3).forEach((r, i) => {
    const y = 640 + i * 150;
    g.fillStyle = i === 0 ? 'rgba(255, 216, 74, 0.12)' : 'rgba(255, 255, 255, 0.05)';
    g.beginPath(); g.roundRect(80, y, W - 160, 124, 28); g.fill();
    const grd = g.createLinearGradient(0, y + 22, 0, y + 102);
    grd.addColorStop(0, medals[i][0]); grd.addColorStop(1, medals[i][1]);
    g.fillStyle = grd;
    g.beginPath(); g.arc(152, y + 62, 40, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#1c1606'; g.font = font(900, 40); g.textAlign = 'center';
    g.fillText(String(i + 1), 152, y + 76);
    g.textAlign = 'left';
    const f = flags[i];
    if (f) { g.save(); g.beginPath(); g.roundRect(220, y + 32, 80, 60, 8); g.clip(); g.drawImage(f, 220, y + 32, 80, 60); g.restore(); }
    g.fillStyle = '#ffffff'; g.font = font(800, 44);
    let nm = r.name;
    while (g.measureText(nm).width > 470 && nm.length > 4) nm = nm.slice(0, -2) + '…';
    g.fillText(nm, 330, y + 78);
    g.textAlign = 'right';
    g.fillStyle = i === 0 ? '#ffd84a' : '#c8d3e3'; g.font = font(800, 42);
    g.fillText(r.value, W - 120, y + 78);
    g.textAlign = 'left';
  });
  if (info.you) {
    g.fillStyle = '#3ddc97'; g.font = font(700, 34);
    g.fillText(info.you, 80, 1150);
  }
  g.fillStyle = '#8ea3bf'; g.font = font(600, 30);
  g.fillText('Which country rolls down a hill best?', 80, 1262);
  g.fillStyle = '#ffffff';
  g.fillText(location.host + '/roll', 80, 1306);
  return new Promise(res => c.toBlob(b => res(b), 'image/png'));
}
