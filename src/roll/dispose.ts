import * as THREE from 'three';

/**
 * Free what a removed object holds on the GPU: geometries, materials and their textures.
 * three.js keeps those alive until dispose() is called, so a rebuilt hill would leak every race.
 * Anything marked userData.shared (flag textures, cached country shapes, materials used across races) is left alone.
 */
export function disposeTree(root: THREE.Object3D) {
  root.traverse(o => {
    const m = o as THREE.Mesh;
    if (m.geometry && !m.geometry.userData.shared) m.geometry.dispose();
    const mats = m.material ? (Array.isArray(m.material) ? m.material : [m.material]) : [];
    for (const mat of mats) {
      if (mat.userData.shared) continue;
      for (const v of Object.values(mat)) if (v instanceof THREE.Texture && !v.userData.shared) v.dispose();
      mat.dispose();
    }
  });
}

/** Mark something as used across races, so disposeTree leaves it. */
export function shared<T extends { userData: Record<string, unknown> }>(x: T): T {
  x.userData.shared = true;
  return x;
}
