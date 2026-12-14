import * as THREE from 'three';

const urls = import.meta.glob('/node_modules/flag-icons/flags/4x3/*.svg', {
  query: '?url',
  import: 'default',
  eager: true,
}) as Record<string, string>;

const byId = new Map<string, string>();
for (const [path, url] of Object.entries(urls)) byId.set(path.split('/').pop()!.replace('.svg', ''), url);

export function flagUrl(id: string): string | undefined {
  return byId.get(id);
}

const cache = new Map<string, Promise<THREE.Texture>>();

/** The flag as a texture, stretched over the country's bounding box like a cut-out. */
export function flagTexture(id: string): Promise<THREE.Texture> {
  let p = cache.get(id);
  if (p) return p;
  p = new Promise(resolve => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 384;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#d8dde6';
    ctx.fillRect(0, 0, 512, 384);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.userData.shared = true; // cached for the whole session
    const url = flagUrl(id);
    if (!url) return resolve(tex);
    const img = new Image();
    img.onload = () => {
      ctx.drawImage(img, 0, 0, 512, 384);
      tex.needsUpdate = true;
      resolve(tex);
    };
    img.onerror = () => resolve(tex);
    img.src = url;
  });
  cache.set(id, p);
  return p;
}
