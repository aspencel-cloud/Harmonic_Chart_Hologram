// src/scene.ts
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { ChartDoc, Placement } from './chart-schema';
import {
  WAVE_RULES,
  DECAN_RULES,
  PLANET_RULES,
  PLANET_GLYPH,
  SIGN_GLYPH,
  PLANET_COLOR,
  WAVE_COLORS,
} from './mappings';

export type SceneCtx = {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  wheel: THREE.Group;
  nodes: Map<string, THREE.Group>;
  particles: THREE.Points | null;
  __waveField?: THREE.Group;
  __sunNode?: THREE.Group;
  __sunTether?: THREE.Line;
};

/* ----------------------------- config ----------------------------- */

// Glow policy: 'none' | 'selected' | 'all'
const GLOW_MODE: 'none' | 'selected' | 'all' = 'selected';
const GLOW_SCALE_FACTOR = 3.0; // smaller than before (was ~5)
const SELECTED_LABEL_SCALE = 0.26;
const DEFAULT_LABEL_SCALE = 0.18;

/* ----------------------------- utilities ----------------------------- */

function makeGlyphSprite(char: string, color = '#ffffff', size = 128): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `${Math.floor(size * 0.7)}px "Segoe UI Symbol","Arial Unicode MS",system-ui,sans-serif`;
  ctx.fillText(char, size / 2, size / 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.minFilter = THREE.LinearFilter;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(DEFAULT_LABEL_SCALE, DEFAULT_LABEL_SCALE, 1);
  sprite.renderOrder = 2;
  return sprite;
}

function makeGlowSprite(hex: string, size = 256, scale = 1): THREE.Sprite {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(size/2, size/2, size*0.15, size/2, size/2, size*0.5);
  g.clearRect(0,0,size,size);
  // softer: ~30% inner, ~10% mid, 0% outer
  const a30 = hex.length === 7 ? hex + '4D' : hex;
  const a10 = hex.length === 7 ? hex + '1A' : hex;
  const a00 = hex.length === 7 ? hex + '00' : hex;
  grad.addColorStop(0.0, a30);
  grad.addColorStop(0.6, a10);
  grad.addColorStop(1.0, a00);
  g.fillStyle = grad;
  g.fillRect(0,0,size,size);

  const tex = new THREE.CanvasTexture(c);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(scale, scale, 1);
  sprite.renderOrder = 1;
  return sprite;
}

function makeNebulaTexture(): THREE.Texture {
  const W = 1024, H = 1024;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d')!;
  const rg = x.createRadialGradient(W/2, H/2, 50, W/2, H/2, W*0.6);
  rg.addColorStop(0,   '#0b0c12');
  rg.addColorStop(0.5, '#0c0f18');
  rg.addColorStop(1,   '#090a0f');
  x.fillStyle = rg; x.fillRect(0,0,W,H);
  x.globalAlpha = 0.08;
  for (let i=0;i<90;i++){
    const cx = Math.random()*W, cy = Math.random()*H;
    const r = 80 + Math.random()*220;
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
    const hue = Math.random() < 0.5 ? 270 + Math.random()*40 : 180 + Math.random()*40;
    g.addColorStop(0, `hsla(${hue},55%,55%,0.6)`);
    g.addColorStop(1, `hsla(${hue},55%,55%,0)`);
    x.fillStyle = g;
    x.beginPath(); x.arc(cx, cy, r, 0, Math.PI*2); x.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function addSignGlyphAtDegree(parent: THREE.Group, sign: string, absDeg: number, radius: number) {
  const char = SIGN_GLYPH[sign as keyof typeof SIGN_GLYPH];
  if (!char) return;
  const sprite = makeGlyphSprite(char, '#cfd2ff');
  const a = (absDeg * Math.PI) / 180;
  sprite.position.set(Math.cos(a) * radius, 0.001, Math.sin(a) * radius);
  sprite.rotation.x = -Math.PI / 2;
  sprite.scale.set(0.16, 0.16, 1);
  parent.add(sprite);
}

function waveScores(placements: Placement[]): number[] {
  const scores = Array(11).fill(0);
  for (const p of placements) {
    const w = Math.max(1, Math.min(10, p.wave | 0));
    const weight =
      p.body === 'Sun' || p.body === 'Moon' ? 1.3 :
      (['Mercury','Venus','Mars'].includes(p.body) ? 1.1 :
      (['Jupiter','Saturn','Uranus','Neptune','Pluto'].includes(p.body) ? 0.9 : 0.8));
    scores[w] += weight;
  }
  return scores;
}

function buildDominantWaveField(chart: ChartDoc): THREE.Group {
  const g = new THREE.Group();
  const scores = waveScores(chart.placements);
  const max = Math.max(...scores.slice(1), 0.0001);
  const dominantIdx = scores.map((v,i)=>({v,i})).slice(1).reduce((a,b)=> b.v>a.v?b:a).i;

  const baseR = 1.75; // just outside orbit
  for (let w = 1; w <= 10; w++) {
    const frac = Math.min(1, scores[w] / max);
    if (frac <= 0.02) continue;

    const isDominant = (w === dominantIdx);
    const thickness = isDominant ? 0.030 : 0.012;
    const rInner = baseR + (w - 1) * 0.018;
    const rOuter = rInner + thickness;

    const ring = new THREE.RingGeometry(rInner, rOuter, 256);
    const col = new THREE.Color(WAVE_COLORS[w] ?? '#ffffff');
    const baseOpacity = (isDominant ? 0.18 : 0.08) + (isDominant ? 0.22 : 0.10) * frac;
    const pulse = (isDominant ? 0.40 : 0.18) * frac;

    const mat = new THREE.MeshBasicMaterial({
      color: col,
      transparent: true,
      opacity: baseOpacity,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(ring, mat);
    mesh.rotation.x = -Math.PI / 2;
    (mesh as any).__phase = Math.random() * Math.PI * 2;
    (mesh as any).__pulse = pulse;
    (mesh as any).__baseOpacity = baseOpacity;
    g.add(mesh);
  }
  return g;
}

/** Central Sun anchor with pulsing aura */
function makeGlowingSun(): THREE.Group {
  const g = new THREE.Group();

  const geometry = new THREE.SphereGeometry(0.25, 48, 48);
  const material = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#E6B800'),
    emissive: new THREE.Color('#FFCC33'),
    emissiveIntensity: 1.5,
    roughness: 0.3,
    metalness: 0.2,
  });
  const sphere = new THREE.Mesh(geometry, material);
  g.add(sphere);

  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const gradient = ctx.createRadialGradient(128, 128, 40, 128, 128, 128);
  gradient.addColorStop(0, 'rgba(255, 220, 100, 0.9)');
  gradient.addColorStop(0.6, 'rgba(255, 200, 50, 0.4)');
  gradient.addColorStop(1, 'rgba(255, 180, 0, 0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.5, 1.5, 1.5);
  sprite.userData.isSunAura = true;
  g.add(sprite);

  g.userData.isSun = true;
  return g;
}

/** Create or update the Sun→center tether */
function updateSunTether(ctx: SceneCtx) {
  const sunNode = ctx.__sunNode;
  if (!sunNode) return;

  if (!ctx.__sunTether) {
    const geom = new THREE.BufferGeometry();
    const pos = new Float32Array(6);
    geom.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.LineBasicMaterial({
      color: new THREE.Color('#E6B800'),
      transparent: true,
      opacity: 0.6,
    });
    const line = new THREE.Line(geom, mat);
    line.renderOrder = 1;
    ctx.scene.add(line);
    ctx.__sunTether = line;
  }

  const line = ctx.__sunTether;
  const attr = line.geometry.getAttribute('position') as THREE.BufferAttribute;
  attr.setXYZ(0, 0, 0, 0);
  const wp = new THREE.Vector3();
  sunNode.getWorldPosition(wp);
  attr.setXYZ(1, wp.x, wp.y, wp.z);
  attr.needsUpdate = true;
}

/* ----------------------------- scene setup ----------------------------- */

export function createScene(canvas: HTMLCanvasElement): SceneCtx {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(canvas.clientWidth || window.innerWidth - 320, window.innerHeight);

  const scene = new THREE.Scene();
  scene.background = makeNebulaTexture();

  const camera = new THREE.PerspectiveCamera(
    45,
    (window.innerWidth - 320) / window.innerHeight,
    0.1,
    200
  );
  camera.position.set(0, 2.2, 4.2);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;

  scene.add(new THREE.AmbientLight(0xffffff, 0.55));
  const dir = new THREE.DirectionalLight(0xffffff, 0.7);
  dir.position.set(2, 3, 4);
  scene.add(dir);

  const wheel = new THREE.Group();
  scene.add(wheel);
  buildWheel(wheel);

  const sunAnchor = makeGlowingSun();
  scene.add(sunAnchor);

  const ctx: SceneCtx = { renderer, scene, camera, controls, wheel, nodes: new Map(), particles: null };
  onResize(ctx);
  window.addEventListener('resize', () => onResize(ctx));
  return ctx;
}

function onResize(ctx: SceneCtx) {
  const w = window.innerWidth - 320;
  const h = window.innerHeight;
  ctx.renderer.setSize(w, h);
  ctx.camera.aspect = w / h;
  ctx.camera.updateProjectionMatrix();
}

function buildWheel(group: THREE.Group) {
  const radiusOuter = 1.6, radiusInner = 1.1;

  for (let s = 0; s < 12; s++) {
    const a0 = (s / 12) * Math.PI * 2;
    const a1 = ((s + 1) / 12) * Math.PI * 2;
    const g = new THREE.RingGeometry(radiusInner, radiusOuter, 64, 1, a0, a1 - a0);
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color().setHSL(s / 12, 0.35, 0.25),
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(g, mat);
    ring.rotation.x = -Math.PI / 2;
    group.add(ring);

    const geo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(Math.cos(a0) * radiusOuter, 0, Math.sin(a0) * radiusOuter),
    ]);
    const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0x2a2d34 }));
    line.rotation.x = -Math.PI / 2;
    group.add(line);
  }

  const houseRing = new THREE.RingGeometry(0.45, 0.6, 64);
  const houseMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.08,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const houseMesh = new THREE.Mesh(houseRing, houseMat);
  houseMesh.rotation.x = -Math.PI / 2;
  group.add(houseMesh);
}

/* ----------------------------- nodes & animation ----------------------------- */

export function placeNodes(ctx: SceneCtx, chart: ChartDoc) {
  ctx.nodes.forEach((g) => ctx.scene.remove(g));
  ctx.nodes.clear();
  ctx.wheel.children = ctx.wheel.children.filter((c) => !(c as any).isSprite);

  const radius = 1.35;
  ctx.__sunNode = undefined;

  for (const p of chart.placements) {
    const g = new THREE.Group();
    const wave = WAVE_RULES[p.wave] ?? WAVE_RULES[1];
    const planet = PLANET_RULES[p.body] ?? { radius: 0.14, glow: 0.7, behavior: [] as any[] };

    const pcol = new THREE.Color(PLANET_COLOR[p.body] ?? '#cccccc');
    const wcol = new THREE.Color(WAVE_COLORS[p.wave] ?? '#ffffff');

    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(planet.radius, 24, 18),
      new THREE.MeshStandardMaterial({
        color: pcol,
        roughness: 0.45,           // slightly duller
        metalness: 0.15,
        emissive: pcol.clone().multiplyScalar(planet.glow * 0.12), // dimmer
      })
    );
    g.add(mesh);

    // glow aura (mode-gated)
    let glow: THREE.Sprite | null = null;
    if (GLOW_MODE !== 'none') {
      const glowScale = planet.radius * GLOW_SCALE_FACTOR;
      glow = makeGlowSprite(PLANET_COLOR[p.body] ?? '#cccccc', 256, glowScale);
      glow.position.set(0, 0, 0);
      glow.visible = (GLOW_MODE === 'all'); // 'selected' starts hidden
      g.add(glow);
    }

    const a = (p.deg * Math.PI) / 180;
    const pos = new THREE.Vector3(Math.cos(a) * radius, 0, Math.sin(a) * radius);
    g.position.copy(pos);

    const orbit = new THREE.RingGeometry(radius - 0.002, radius + 0.002, 256, 1);
    const orbitMat = new THREE.MeshBasicMaterial({
      color: wcol.clone().multiplyScalar(0.9),
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const orbitMesh = new THREE.Mesh(orbit, orbitMat);
    orbitMesh.rotation.x = -Math.PI / 2;
    ctx.wheel.add(orbitMesh);

    const jitter = new THREE.Object3D();
    mesh.add(jitter);

    const glyphChar = PLANET_GLYPH[p.body] ?? '';
    let label: THREE.Sprite | null = null;
    if (glyphChar) {
      label = makeGlyphSprite(glyphChar, wcol.getStyle());
      label.position.set(0, planet.radius * 1.5, 0);
      g.add(label);
    }

    addSignGlyphAtDegree(ctx.wheel, p.sign, p.deg, radius);

    ctx.scene.add(g);
    ctx.nodes.set(p.body, g);
    (g as any).__meta = { p, wave, planet, jitter, label, glow };

    if (p.body === 'Sun') ctx.__sunNode = g;
  }

  updateSunTether(ctx);
}

export function updateAnimation(ctx: SceneCtx, t: number, waveAmp = 1, mirror = false) {
  const k = t * 0.001;
  ctx.nodes.forEach((g) => {
    const { p, wave, jitter } = (g as any).__meta as {
      p: Placement;
      wave: any;
      jitter: THREE.Object3D;
    };
    const tempo = DECAN_RULES[p.decan]?.tempo ?? 1.0;

    g.rotation.y = Math.sin(k * 0.2 * tempo + p.deg) * 0.02;

    const amp = 0.02 * waveAmp;
    switch (wave.motion) {
      case 'pulse':
        jitter.position.set(0, Math.sin(k * 2.4 * tempo + p.deg) * amp, 0);
        break;
      case 'swirl':
        jitter.rotation.y = Math.sin(k * 1.6 * tempo + p.deg) * 0.8 * amp;
        break;
      case 'spiral':
        jitter.position.set(
          Math.sin(k * 1.1 * tempo + p.deg) * amp,
          Math.cos(k * 1.1 * tempo + p.deg) * amp,
          0
        );
        break;
      case 'edgeflip':
        jitter.rotation.x = Math.sign(Math.sin(k * 1.2 * tempo + p.deg)) * 0.6 * amp;
        break;
      case 'breath':
        jitter.scale.setScalar(1 + Math.sin(k * 1.4 * tempo + p.deg) * amp);
        break;
    }

    if (mirror && typeof p.mirror === 'number') {
      const radius = 1.35;
      const a = (p.mirror * Math.PI) / 180;
      g.position.set(Math.cos(a) * radius, 0, Math.sin(a) * radius);
    }
  });

  // wave-field shimmer + breathing (dominant stands out)
  if (ctx.__waveField) {
    ctx.__waveField.traverse((obj: THREE.Object3D) => {
      const any = obj as any;
      if (any.__phase !== undefined) {
        const m = obj as THREE.Mesh;
        m.position.y = Math.sin(t * 0.0008 + any.__phase) * 0.01;
        const base = any.__baseOpacity ?? 0.12;
        const amp  = any.__pulse ?? 0.15;
        const rate = 0.3 + amp;
        const mat = m.material as THREE.MeshBasicMaterial;
        mat.opacity = base + Math.sin(t * 0.0015 * rate + any.__phase) * amp * 0.35;
        mat.needsUpdate = true;
      }
    });
  }

  // pulse the central Sun aura
  const sun = ctx.scene.children.find((obj) => (obj as any).userData?.isSun) as THREE.Group | undefined;
  if (sun) {
    const aura = sun.children.find((c) => (c as any).userData?.isSunAura) as THREE.Sprite | undefined;
    if (aura) {
      const s = 1.4 + Math.sin(t * 0.0015) * 0.15;
      aura.scale.set(s, s, s);
    }
  }

  updateSunTether(ctx);
}

export function rebuildParticles(ctx: SceneCtx, count: number) {
  if (ctx.particles) {
    ctx.scene.remove(ctx.particles);
    ctx.particles.geometry.dispose();
    (ctx.particles.material as any).dispose?.();
    ctx.particles = null;
  }
  if (count <= 0) return;
  const geom = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const r = 2.4 * Math.random();
    const th = Math.random() * Math.PI * 2;
    const y = (Math.random() * 2 - 1) * 0.4;
    pos[i * 3 + 0] = Math.cos(th) * r;
    pos[i * 3 + 1] = y;
    pos[i * 3 + 2] = Math.sin(th) * r;
  }
  geom.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({ size: 0.01, transparent: true, opacity: 0.35 });
  const pts = new THREE.Points(geom, mat);
  ctx.scene.add(pts);
  ctx.particles = pts;
}

/* ----------------------------- helpers for UI ----------------------------- */

export function highlightPlacement(ctx: SceneCtx, body?: string) {
  ctx.nodes.forEach((g) => {
    const meta = (g as any).__meta as { p: Placement; label?: THREE.Sprite; glow?: THREE.Sprite };
    if (meta.label) {
      meta.label.visible = true;
      if (body && meta.p.body === body) {
        meta.label.scale.set(SELECTED_LABEL_SCALE, SELECTED_LABEL_SCALE, 1);
        meta.label.renderOrder = 3;
      } else {
        meta.label.scale.set(DEFAULT_LABEL_SCALE, DEFAULT_LABEL_SCALE, 1);
        meta.label.renderOrder = 2;
      }
    }
    if (meta.glow) {
      if (GLOW_MODE === 'all') {
        meta.glow.visible = true;
      } else if (GLOW_MODE === 'selected') {
        meta.glow.visible = !!body && meta.p.body === body;
      } else {
        meta.glow.visible = false;
      }
    }
  });
}

export function attachWaveField(ctx: SceneCtx, chart: ChartDoc) {
  if (ctx.__waveField) {
    ctx.scene.remove(ctx.__waveField);
    ctx.__waveField.traverse((obj: THREE.Object3D) => {
      const anyObj = obj as any;
      anyObj.geometry?.dispose?.();
      anyObj.material?.dispose?.();
    });
    ctx.__waveField = undefined;
  }
  const field = buildDominantWaveField(chart);
  ctx.scene.add(field);
  ctx.__waveField = field;
}
