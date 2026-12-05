// Cabelos (encaixe "cabelo"): pontas em pirâmide de 4 lados presas no centro da cabeça.
// Um estilo novo = uma função que devolve a lista de pontas { dir, len, r, at?, flat? }.
// Materiais e geometrias ficam em cache e são divididos entre lutadores.

import * as THREE from 'three';
import { definePart, makeMaterial } from '../parts.js';

const deg = Math.PI / 180;
const dirOf = (az, el) => [Math.sin(az * deg) * Math.cos(el * deg), Math.sin(el * deg), Math.cos(az * deg) * Math.cos(el * deg)];

// azimute 0 = frente (+z), 90 = esquerda do personagem (+x)
function ring(out, { el, n, len, r, from = 0, to = 360, skipFront = 0, jitter = 0, lift = 0, back = 0, flat = 1 }) {
  for (let i = 0; i < n; i++) {
    const az = from + ((to - from) * (i + 0.5)) / n;
    const a = ((az % 360) + 360) % 360;
    if (skipFront && (a < skipFront || a > 360 - skipFront)) continue;
    const j = Math.sin(i * 12.9898 + el) * jitter;
    const d = dirOf(az + j * 10, el + j * 8);
    d[1] += lift;
    d[2] -= back;
    out.push({ dir: d, len: len * (1 + j * 0.22), r, flat });
  }
}

export const HAIR_STYLES = {
  // volumoso (folha "Base Humano Universal"): mechas em lâmina por toda a cabeça, franja na testa
  volumoso() {
    const s = [];
    s.push({ dir: [0, 1, -0.1], len: 0.4, r: 0.2, flat: 0.6 });
    ring(s, { el: 74, n: 7, len: 0.4, r: 0.19, jitter: 1, flat: 0.55, back: 0.15 });
    ring(s, { el: 50, n: 11, len: 0.42, r: 0.18, jitter: 1, lift: 0.25, flat: 0.55, back: 0.1 });
    ring(s, { el: 26, n: 12, len: 0.38, r: 0.17, skipFront: 34, jitter: 1, lift: 0.2, flat: 0.55 });
    ring(s, { el: 0, n: 10, len: 0.34, r: 0.16, from: 70, to: 290, jitter: 1, flat: 0.55 });
    ring(s, { el: -22, n: 8, len: 0.3, r: 0.15, from: 105, to: 255, jitter: 0.7, flat: 0.6 });
    ring(s, { el: -45, n: 5, len: 0.22, r: 0.13, from: 130, to: 230, jitter: 0.5, flat: 0.6 });
    for (const x of [-1, 1]) {
      s.push({ dir: [x, -0.45, 0.2], len: 0.26, r: 0.13, at: [x * 0.24, 0.06, 0.08], flat: 0.5 });
      s.push({ dir: [x, 0.05, -0.35], len: 0.3, r: 0.14, at: [x * 0.24, 0.12, -0.06], flat: 0.5 });
    }
    // franja: mechas caindo para a frente e para baixo
    for (const x of [-0.8, -0.4, 0, 0.4, 0.8]) s.push({ dir: [x * 0.55, -0.8, 1], len: 0.24, r: 0.1, at: [x * 0.21, 0.21, 0.22], flat: 0.5 });
    return s;
  },
  // espetado para todos os lados
  rebelde() {
    const s = [];
    s.push({ dir: [0.05, 1, -0.1], len: 0.44, r: 0.15 });
    ring(s, { el: 66, n: 6, len: 0.44, r: 0.15, jitter: 1 });
    ring(s, { el: 36, n: 9, len: 0.42, r: 0.14, skipFront: 38, jitter: 1, lift: 0.3 });
    ring(s, { el: 6, n: 7, len: 0.36, r: 0.13, from: 100, to: 260, jitter: 1, lift: 0.12 });
    ring(s, { el: -20, n: 5, len: 0.26, r: 0.11, from: 125, to: 235, jitter: 0.6 });
    for (const x of [-1, 1]) s.push({ dir: [x, 0.25, -0.15], len: 0.26, r: 0.11, at: [x * 0.2, 0.12, 0] });
    for (const x of [-0.65, -0.22, 0.22, 0.65]) s.push({ dir: [x * 0.7, -0.6, 1], len: 0.2, r: 0.085, at: [x * 0.22, 0.19, 0.2] });
    return s;
  },
  // varrido para trás e para cima, como labaredas
  chamas() {
    const s = [];
    ring(s, { el: 72, n: 5, len: 0.52, r: 0.15, jitter: 1, back: 0.7, lift: 0.5 });
    ring(s, { el: 45, n: 9, len: 0.54, r: 0.14, skipFront: 25, jitter: 1, back: 0.8, lift: 0.45 });
    ring(s, { el: 15, n: 7, len: 0.44, r: 0.13, from: 95, to: 265, jitter: 1, back: 0.6, lift: 0.35 });
    ring(s, { el: -14, n: 5, len: 0.3, r: 0.11, from: 130, to: 230, jitter: 0.8, back: 0.4 });
    for (const x of [-1, 1]) s.push({ dir: [x * 0.8, 0.6, -0.5], len: 0.3, r: 0.11, at: [x * 0.2, 0.14, 0] });
    for (const x of [-0.55, 0, 0.55]) s.push({ dir: [x * 0.6, 0.7, 1], len: 0.26, r: 0.1, at: [x * 0.22, 0.2, 0.2] });
    return s;
  },
  // curto: quase raspado
  curto() {
    const s = [];
    ring(s, { el: 60, n: 6, len: 0.12, r: 0.1, jitter: 1 });
    ring(s, { el: 30, n: 8, len: 0.1, r: 0.09, skipFront: 45, jitter: 1 });
    s.push({ dir: [0, 1, 0.2], len: 0.13, r: 0.11 });
    return s;
  },
};
export const HAIR_NAMES = { volumoso: 'Volumoso', rebelde: 'Rebelde', chamas: 'Chamas', curto: 'Curto' };

const matCache = new Map();
const hairMats = (color, kind = 'fosco') => {
  const key = `${color}|${kind}`;
  if (!matCache.has(key)) {
    matCache.set(key, [1, 0.84, 1.1].map((k) => {
      const c = new THREE.Color(color);
      c.setRGB(Math.min(1, c.r * k), Math.min(1, c.g * k), Math.min(1, c.b * k));
      return makeMaterial(kind, { color: c, flatShading: kind !== 'vinil' });
    }));
  }
  return matCache.get(key);
};
const coneCache = new Map();
const cone = (r, len) => {
  const key = `${r.toFixed(3)}/${len.toFixed(3)}`;
  if (!coneCache.has(key)) {
    const g = new THREE.ConeGeometry(r, len, 4, 1);
    g.rotateY(Math.PI / 4);
    coneCache.set(key, g);
  }
  return coneCache.get(key);
};

const boxCache = new Map();
const shellBox = (w, h, d) => {
  const key = `${w}|${h}|${d}`;
  if (!boxCache.has(key)) boxCache.set(key, new THREE.BoxGeometry(w, h, d));
  return boxCache.get(key);
};

// grupo do cabelo, com origem no centro da cabeça (cabeça de 0,5)
export function buildHair(style, color, { outline = null, outlineWidth = 0.013, material = 'fosco' } = {}) {
  const group = new THREE.Group();
  group.name = 'Cabelo';
  const mats = hairMats(color, material);
  const spikes = (HAIR_STYLES[style] ?? HAIR_STYLES.volumoso)();
  const up = new THREE.Vector3(0, 1, 0);
  // massa de cabelo por cima, atrás e dos lados (o rosto fica livre)
  const meshes = [];
  const shellMat = mats[1];
  const shells = style === 'curto'
    ? [[[0.52, 0.08, 0.5], [0, 0.27, -0.01]]]
    : [
      [[0.58, 0.2, 0.56], [0, 0.24, -0.01]],
      [[0.58, 0.38, 0.16], [0, 0.05, -0.215]],
      [[0.07, 0.2, 0.4], [-0.275, 0.1, -0.06]],
      [[0.07, 0.2, 0.4], [0.275, 0.1, -0.06]],
    ];
  for (const [size, at] of shells) {
    const m = new THREE.Mesh(shellBox(...size), shellMat);
    m.position.fromArray(at);
    group.add(m);
    meshes.push({ m, sp: null });
  }
  spikes.forEach((sp, i) => {
    const dir = new THREE.Vector3(...sp.dir).normalize();
    const m = new THREE.Mesh(cone(sp.r, sp.len), mats[i % 3]);
    const base = sp.at ? new THREE.Vector3(...sp.at) : dir.clone().multiplyScalar(style === "volumoso" ? 0.25 : 0.17);
    m.quaternion.setFromUnitVectors(up, dir);
    // achata a ponta em lâmina, girando a lâmina de frente para fora da cabeça
    const flat = sp.flat ?? 1;
    if (flat !== 1) {
      m.scale.set(1.35, 1, flat);
      const twist = new THREE.Quaternion().setFromAxisAngle(up, Math.atan2(sp.dir[0], sp.dir[2] || 1e-6));
      m.quaternion.multiply(twist);
    }
    m.position.copy(base).addScaledVector(dir, sp.len * 0.42);
    group.add(m);
    meshes.push({ m, sp });
  });
  for (const { m, sp } of meshes) {
    m.castShadow = true;
    if (!outline) continue;
    const o = new THREE.Mesh(m.geometry, outline);
    o.position.copy(m.position);
    o.quaternion.copy(m.quaternion);
    if (sp) {
      const k = 1 + (2 * outlineWidth) / (sp.r * 1.2);
      o.scale.set(m.scale.x * k, m.scale.y * (1 + (2 * outlineWidth) / sp.len), m.scale.z * k);
    } else {
      const p = m.geometry.parameters;
      o.scale.set(1 + (2 * outlineWidth) / p.width, 1 + (2 * outlineWidth) / p.height, 1 + (2 * outlineWidth) / p.depth);
    }
    o.name = 'contorno';
    group.add(o);
  }
  group.userData.count = spikes.length;
  return group;
}

// cada estilo vira uma peça do encaixe "cabelo"
for (const style of Object.keys(HAIR_STYLES)) {
  definePart({
    id: `cabelo_${style}`,
    slot: 'cabelo',
    nome: HAIR_NAMES[style] ?? style,
    mesh({ dims, look, outline, outlineWidth, style: st }) {
      const g = buildHair(style, look.hair, { outline, outlineWidth, material: st?.material });
      g.position.set(0, dims.head[1] / 2, 0.02);
      g.scale.setScalar(dims.head[0] / 0.5);
      return [{ bone: 'cabeca', object: g }];
    },
  });
}
