import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import type { Race, Runner } from '../physics/race.ts';
import type { CountryShape } from '../physics/types.ts';
import { flagTexture } from './flags.ts';

export type CameraMode = 'chase' | 'overview' | 'orbit';

interface Piece {
  mesh: THREE.Mesh;
  label: CSS2DObject;
  tag: HTMLDivElement;
}

const SIDE = new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.55 });

/** Flag on the faces, white cut edges, like a wooden cut-out. */
function countryGeometry(shape: CountryShape, thickness: number): THREE.ExtrudeGeometry {
  const ring = (flat: number[]) => {
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i < flat.length; i += 2) pts.push(new THREE.Vector2(flat[i], flat[i + 1]));
    return pts;
  };
  const outer = new THREE.Shape(ring(shape.rings[0]));
  for (const h of shape.rings.slice(1)) outer.holes.push(new THREE.Path(ring(h)));

  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (let i = 0; i < shape.rings[0].length; i += 2) {
    minX = Math.min(minX, shape.rings[0][i]); maxX = Math.max(maxX, shape.rings[0][i]);
    minY = Math.min(minY, shape.rings[0][i + 1]); maxY = Math.max(maxY, shape.rings[0][i + 1]);
  }
  const w = maxX - minX, h = maxY - minY;
  const uv = {
    generateTopUV(_g: THREE.ExtrudeGeometry, v: number[], a: number, b: number, c: number) {
      return [a, b, c].map(i => new THREE.Vector2((v[i * 3] - minX) / w, (v[i * 3 + 1] - minY) / h));
    },
    generateSideWallUV() {
      return [new THREE.Vector2(0, 0), new THREE.Vector2(1, 0), new THREE.Vector2(1, 1), new THREE.Vector2(0, 1)];
    },
  };
  const geo = new THREE.ExtrudeGeometry(outer, {
    depth: thickness,
    bevelEnabled: false,
    curveSegments: 1,
    UVGenerator: uv as unknown as THREE.UVGenerator,
  });
  geo.translate(0, 0, -thickness / 2);
  geo.computeVertexNormals();
  return geo;
}

function textSprite(text: string, color = '#ffffff', size = 64): THREE.Sprite {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.font = `800 ${size}px "Inter Tight", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(text, 128, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  s.scale.set(2, 1, 1);
  return s;
}

export class HillScene {
  readonly renderer: THREE.WebGLRenderer;
  readonly labels: CSS2DRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly controls: OrbitControls;
  /** Everything in the physics frame (x downhill, y slope normal), tilted to look like a hill. */
  readonly hill = new THREE.Group();
  private track = new THREE.Group();
  private sun: THREE.DirectionalLight;
  private pieces = new Map<Runner, Piece>();
  private race: Race | null = null;
  private focus = new THREE.Vector3();
  private camPos = new THREE.Vector3();
  private geoCache = new Map<string, THREE.ExtrudeGeometry>();
  cameraMode: CameraMode = 'chase';
  showLabels = true;
  highlight: Runner | null = null;

  constructor(private host: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    host.appendChild(this.renderer.domElement);

    this.labels = new CSS2DRenderer();
    this.labels.domElement.className = 'labels';
    host.appendChild(this.labels.domElement);

    this.scene.background = new THREE.Color(0x1d2026);
    this.scene.fog = new THREE.Fog(0x1d2026, 40, 110);
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 400);
    this.controls = new OrbitControls(this.camera, this.labels.domElement);
    this.controls.enableDamping = true;
    this.controls.enabled = false;

    this.scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x2a2622, 1.1));
    this.sun = new THREE.DirectionalLight(0xffffff, 2.2);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const sc = this.sun.shadow.camera;
    sc.left = -22; sc.right = 22; sc.top = 22; sc.bottom = -22; sc.near = 1; sc.far = 80;
    this.sun.shadow.bias = -0.0004;
    this.scene.add(this.sun, this.sun.target);

    this.hill.add(this.track);
    this.scene.add(this.hill);
    new ResizeObserver(() => this.resize()).observe(host);
    this.resize();
  }

  resize() {
    const w = this.host.clientWidth, h = this.host.clientHeight;
    this.renderer.setSize(w, h);
    this.labels.setSize(w, h);
    this.camera.aspect = w / Math.max(1, h);
    // On wide screens the settings panel covers the left; centre the action in what's left.
    if (w > 820) this.camera.setViewOffset(w, h, -150, 0, w, h);
    else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
  }

  private laneSpan(race: Race) {
    const n = race.runners.length;
    return { zMid: ((n - 1) * race.opts.laneSpacing) / 2, width: Math.max(4, n * race.opts.laneSpacing) };
  }

  private buildTrack(race: Race) {
    this.track.clear();
    const { length, laneSpacing } = race.opts;
    const { zMid, width } = this.laneSpan(race);
    const W = width + 6, L0 = -12, L1 = length + 48;

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(L1 - L0, W),
      new THREE.MeshStandardMaterial({ color: 0x353b45, roughness: 0.95 }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.set((L0 + L1) / 2, 0, zMid);
    ground.receiveShadow = true;
    this.track.add(ground);

    const stripe = (x: number, w: number, color: number, opacity: number) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(w, W),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }),
      );
      m.rotation.x = -Math.PI / 2;
      m.position.set(x, 0.002, zMid);
      this.track.add(m);
    };
    for (let x = 0; x <= length + 40; x += 2) {
      const major = x % 10 === 0;
      stripe(x, major ? 0.08 : 0.035, 0xffffff, x > length ? 0.08 : major ? 0.55 : 0.22);
      if (major && x > 0 && x < length) {
        const t = textSprite(`${x} m`, '#cfd6e2', 52);
        t.position.set(x, 0.05, zMid - width / 2 - 1.4);
        t.material.rotation = 0;
        this.track.add(t);
      }
    }
    // Lane dividers, faint.
    for (let i = 0; i <= race.runners.length; i++) {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(length, 0.02),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.07, depthWrite: false }),
      );
      m.rotation.x = -Math.PI / 2;
      m.position.set(length / 2, 0.002, (i - 0.5) * laneSpacing);
      this.track.add(m);
    }
    // Finish line: a checkered band.
    const c = document.createElement('canvas');
    c.width = 16; c.height = 256;
    const ctx = c.getContext('2d')!;
    for (let i = 0; i < 2; i++) for (let j = 0; j < 32; j++) {
      ctx.fillStyle = (i + j) % 2 ? '#111' : '#f5f5f5';
      ctx.fillRect(i * 8, j * 8, 8, 8);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.magFilter = THREE.NearestFilter;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, W / 8);
    const finish = new THREE.Mesh(new THREE.PlaneGeometry(0.8, W), new THREE.MeshBasicMaterial({ map: tex }));
    finish.rotation.x = -Math.PI / 2;
    finish.position.set(length, 0.003, zMid);
    this.track.add(finish);
    const fl = textSprite('FINISH', '#ffd84a', 60);
    fl.scale.set(4, 2, 1);
    fl.position.set(length, 1.6, zMid - width / 2 - 1.8);
    this.track.add(fl);
  }

  setRace(race: Race) {
    for (const p of this.pieces.values()) {
      this.hill.remove(p.mesh);
      this.hill.remove(p.label);
      p.tag.remove();
    }
    this.pieces.clear();
    this.race = race;
    this.hill.rotation.z = (-race.opts.slopeDeg * Math.PI) / 180;
    this.buildTrack(race);

    for (const r of race.runners) {
      const key = `${r.shape.id}:${race.opts.thickness}`;
      let geo = this.geoCache.get(key);
      if (!geo) { geo = countryGeometry(r.shape, race.opts.thickness); this.geoCache.set(key, geo); }
      const face = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 });
      flagTexture(r.shape.id).then(t => { face.map = t; face.needsUpdate = true; });
      const mesh = new THREE.Mesh(geo, [face, SIDE]);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.hill.add(mesh);

      const tag = document.createElement('div');
      tag.className = 'tag';
      tag.textContent = r.shape.name;
      const label = new CSS2DObject(tag);
      this.hill.add(label);
      this.pieces.set(r, { mesh, label, tag });
    }
    this.focus.set(0, 0, 0);
    this.sync(true);
  }

  /** Copy body poses onto meshes and move the camera. */
  sync(snap = false) {
    const race = this.race;
    if (!race) return;
    let lead = -Infinity;
    for (const [r, p] of this.pieces) {
      const t = r.body.translation(), q = r.body.rotation();
      p.mesh.position.set(t.x, t.y, t.z);
      p.mesh.quaternion.set(q.x, q.y, q.z, q.w);
      const fell = t.y < -3;
      p.mesh.visible = !fell;
      p.label.visible = this.showLabels && !fell;
      p.label.position.set(t.x, Math.max(t.y, 0) + 1.05, t.z);
      p.tag.dataset.status = r.status;
      p.tag.classList.toggle('hi', this.highlight === r);
      if (!fell) lead = Math.max(lead, Math.min(t.x, race.opts.length + 6));
    }
    if (!isFinite(lead)) lead = 0;
    this.updateCamera(lead, snap);
  }

  private updateCamera(lead: number, snap: boolean) {
    const race = this.race!;
    const { zMid, width } = this.laneSpan(race);
    const L = race.opts.length;
    // Aim in the hill's frame, but place the camera in the world frame so the
    // slope reads as a slope on screen.
    let fx: number, d: number;
    if (this.cameraMode === 'overview') { fx = L * 0.42; d = Math.max(L * 1.05, width * 1.4); }
    else { fx = lead + 1; d = Math.max(11, width * 1.05); }
    d *= Math.min(1.9, Math.max(1, 1.2 / this.camera.aspect)); // portrait screens need to stand further back
    this.hill.updateMatrixWorld();
    const target = this.hill.localToWorld(new THREE.Vector3(fx, 0.3, zMid));
    const pos = target.clone().add(new THREE.Vector3(-0.42 * d, 0.5 * d, 0.78 * d));
    if (this.cameraMode !== 'orbit') {
      const k = snap ? 1 : 0.07;
      this.focus.lerp(target, k);
      this.camPos.lerp(pos, k);
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.focus);
      this.controls.target.copy(this.focus);
    }
    // Keep the shadow box on the action.
    const lf = this.hill.localToWorld(new THREE.Vector3(this.cameraMode === 'overview' ? lead : fx, 0, zMid));
    this.sun.target.position.copy(lf);
    this.sun.position.copy(lf).add(new THREE.Vector3(-14, 30, 18));
  }

  setCameraMode(mode: CameraMode) {
    this.cameraMode = mode;
    this.controls.enabled = mode === 'orbit';
    this.labels.domElement.style.pointerEvents = mode === 'orbit' ? 'auto' : 'none';
  }

  render() {
    if (this.cameraMode === 'orbit') this.controls.update();
    this.renderer.render(this.scene, this.camera);
    this.labels.render(this.scene, this.camera);
  }
}
