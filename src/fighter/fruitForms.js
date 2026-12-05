// Formas completas do jogo de luta: na transformação o corpo do lutador vira o da fruta.
// Cada fruta muda as cores do corpo inteiro (pele, cabelo, roupa, botas, olhos), veste peças
// voxel (cabeça de fera, chifres, juba, asas, cauda, garras, armadura, cristais, folhas, chamas,
// anéis em órbita), cresce e ganha um jeito de se mover (fera, colosso, voo ou serpente).
// Folhas de referência: Guardião da Floresta (Golem), Cavalo Demônio, Tigre Branco, Besta,
// Dragão Oriental, Dragão Ocidental, Fênix e Yeti; as outras seguem o mesmo padrão.
//
// As peças ficam presas nos ossos (seguem todas as animações). Por osso, as caixas viram uma
// malha só (cor por vértice) + uma de brilho (cores acima de 1 → bloom) + o contorno escuro.
// Medidas no espaço do modelo (antes da escala 0,66). Cabeça: x ±0,58, y 0..1,05, z ±0,52
// (rosto em +Z). Tronco: x ±0,68, y −0,06..1,2, z ±0,39. Mão: punho em y −0,31.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildSteed } from './cavaloForms.js';

const col = (hex, k = 1) => new THREE.Color(hex).multiplyScalar(k);
const solidMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.08 });
const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true });
const lineMat = new THREE.MeshBasicMaterial({ color: '#140f1c', side: THREE.BackSide });
const _e = new THREE.Euler(0, 0, 0, 'YXZ');
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();

// ---------------------------------------------------------------- montador de peças
export class Kit {
  constructor(f) {
    this.f = f;
    this.nodes = { ...f.bones };
    this.items = new Map(); // nó → caixas
    this.anims = [];
    this.root = [];
  }
  node(where) {
    return typeof where === 'string' ? this.nodes[where] : where;
  }
  // nó extra (pivô animado) preso a um osso ou a outro pivô
  pivot(parent, pos = [0, 0, 0], rot = [0, 0, 0]) {
    const o = new THREE.Object3D();
    o.position.set(...pos);
    o.rotation.set(rot[0], rot[1], rot[2], 'YXZ');
    o.userData.rest = o.rotation.clone();
    this.node(parent).add(o);
    this.root.push(o);
    return o;
  }
  box(where, pos, size, color, o = {}) {
    const n = this.node(where);
    if (!this.items.has(n)) this.items.set(n, []);
    this.items.get(n).push({ pos, size, color, r: o.r ?? [0, 0, 0], glow: o.glow ?? 0, line: o.line ?? true });
  }
  // o mesmo no lado direito: osso _E → _D, x espelhado
  sym(where, pos, size, color, o = {}) {
    this.box(where, pos, size, color, o);
    const r = o.r ?? [0, 0, 0];
    const w2 = typeof where === 'string' && where.endsWith('_E') ? where.replace(/_E$/, '_D') : where;
    this.box(w2, [-pos[0], pos[1], pos[2]], size, color, { ...o, r: [r[0], -r[1], -r[2]] });
  }
  // lista de pontos [x, y, z, lado] → cubos encadeados (chifre, garra longa)
  chain(where, pts, color, o = {}, mirror = true) {
    for (const [x, y, z, s] of pts) (mirror ? this.sym : this.box).call(this, where, [x, y, z], [s, s * 1.15, s], color, o);
  }
  anim(fn) {
    this.anims.push(fn);
  }
  build() {
    const meshes = [];
    for (const [node, list] of this.items) {
      const groups = { solid: [], glow: [], line: [] };
      for (const b of list) {
        const g = new THREE.BoxGeometry(...b.size);
        _m.compose(new THREE.Vector3(...b.pos), _q.setFromEuler(_e.set(b.r[0], b.r[1], b.r[2], 'YXZ')), new THREE.Vector3(1, 1, 1));
        g.applyMatrix4(_m);
        // brilho acima de 1 → bloom; atenuado para não estourar em branco
        const c = b.glow ? col(b.color, 1 + (b.glow - 1) * 0.55) : col(b.color);
        const n = g.attributes.position.count;
        const arr = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) {
          // sombreado de voxel: topo mais claro, base mais escura
          const ny = g.attributes.normal.getY(i);
          const k = b.glow ? 1 : ny > 0.5 ? 1.12 : ny < -0.5 ? 0.72 : 0.92;
          arr[i * 3] = c.r * k;
          arr[i * 3 + 1] = c.g * k;
          arr[i * 3 + 2] = c.b * k;
        }
        g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
        g.deleteAttribute('uv');
        (b.glow ? groups.glow : groups.solid).push(g);
        if (b.line && !b.glow) {
          const l = new THREE.BoxGeometry(b.size[0] + 0.05, b.size[1] + 0.05, b.size[2] + 0.05);
          l.applyMatrix4(_m);
          l.deleteAttribute('uv');
          l.deleteAttribute('normal');
          groups.line.push(l);
        }
      }
      for (const [k, mat] of [['solid', solidMat], ['glow', glowMat], ['line', lineMat]]) {
        if (!groups[k].length) continue;
        const geo = mergeGeometries(groups[k]);
        groups[k].forEach((g) => g.dispose());
        const m = new THREE.Mesh(geo, mat);
        m.castShadow = k === 'solid';
        m.name = `forma_${k}`;
        node.add(m);
        meshes.push(m);
      }
    }
    return meshes;
  }
}

// ---------------------------------------------------------------- peças
export const P = {
  // cabeça inteira coberta (capacete de fera): cobre o rosto e o cabelo humanos
  head(K, c, o = {}) {
    const w = o.w ?? 1.26;
    K.box('cabeca', [0, 0.56, 0.02], [w, 1.12, 1.16], c.body);
    if (o.top) K.box('cabeca', [0, 1.1, -0.02], [w - 0.18, 0.14, 0.96], o.top);
    if (o.mask) {
      K.box('cabeca', [0, 0.74, 0.6], [w - 0.1, 0.16, 0.1], o.mask, { r: [0.15, 0, 0] });
      K.box('cabeca', [0, 0.92, 0.56], [0.24, 0.3, 0.08], o.mask);
    }
    K.box('cabeca', [0, 0.82, 0.62], [w - 0.06, 0.1, 0.1], c.dark ?? '#1a1418', { r: [-0.2, 0, 0] }); // sobrancelha brava
    K.box('cabeca', [0.25, 0.64, 0.6], [0.24, 0.1, 0.04], c.eye, { glow: 2.6 });
    K.box('cabeca', [-0.25, 0.64, 0.6], [0.24, 0.1, 0.04], c.eye, { glow: 2.6 });
  },
  // focinho com presas (fera, lobo, tigre, dragão, cavalo)
  snout(K, c, o = {}) {
    const L = o.len ?? 0.5;
    const z0 = 0.58;
    K.box('cabeca', [0, 0.42, z0 + L / 2], [o.w ?? 0.72, 0.4, L], c.snout ?? c.body);
    K.box('cabeca', [0, 0.18, z0 + L / 2 - 0.05], [(o.w ?? 0.72) - 0.1, 0.14, L - 0.1], c.jaw ?? c.dark ?? '#3a2228', { r: [0.12, 0, 0] });
    K.box('cabeca', [0, 0.57, z0 + L - 0.02], [0.28, 0.14, 0.1], c.nose ?? '#1a1418');
    if (o.fangs !== false) {
      K.box('cabeca', [0.2, 0.22, z0 + L - 0.08], [0.08, 0.2, 0.08], '#f4eedc');
      K.box('cabeca', [-0.2, 0.22, z0 + L - 0.08], [0.08, 0.2, 0.08], '#f4eedc');
      K.box('cabeca', [0, 0.27, z0 + L - 0.06], [0.36, 0.06, 0.06], '#f4eedc');
    }
    if (o.mouthGlow) K.box('cabeca', [0, 0.3, z0 + L / 2], [0.4, 0.06, L - 0.12], o.mouthGlow, { glow: 2.2 });
  },
  beak(K, c) {
    K.box('cabeca', [0, 0.5, 0.74], [0.36, 0.3, 0.42], c.beak);
    K.box('cabeca', [0, 0.38, 0.98], [0.24, 0.26, 0.16], c.beak, { r: [0.4, 0, 0] });
    K.box('cabeca', [0, 0.24, 1.04], [0.14, 0.14, 0.1], c.beakTip ?? '#3a3a44', { r: [0.6, 0, 0] });
  },
  ears(K, c, kind = 'gato') {
    if (kind === 'cavalo') K.sym('cabeca', [0.36, 1.2, -0.12], [0.18, 0.42, 0.14], c.body, { r: [0, 0, -0.15] });
    else if (kind === 'lobo') K.sym('cabeca', [0.36, 1.22, -0.08], [0.26, 0.42, 0.14], c.body, { r: [-0.15, 0, -0.2] });
    else K.sym('cabeca', [0.44, 1.14, -0.08], [0.26, 0.3, 0.12], c.body, { r: [0, 0, -0.35] });
    if (kind !== 'cavalo') K.sym('cabeca', [0.42, 1.12, -0.01], [0.14, 0.18, 0.04], c.inner ?? '#d88a9a', { r: [0, 0, kind === 'lobo' ? -0.2 : -0.35] });
  },
  // tipos: curvo (Besta), atras (Dragão Ocidental), galho (Dragão Oriental, Guardião), tigre, yeti
  horns(K, c, kind = 'curvo', glow = 0) {
    const H = {
      curvo: [[0.55, 0.95, 0.05, 0.26], [0.76, 1.12, 0.06, 0.23], [0.9, 1.34, 0.12, 0.2], [0.93, 1.56, 0.26, 0.17], [0.85, 1.74, 0.42, 0.14], [0.72, 1.84, 0.56, 0.1]],
      atras: [[0.36, 1.06, -0.1, 0.22], [0.42, 1.28, -0.28, 0.19], [0.46, 1.48, -0.5, 0.16], [0.48, 1.62, -0.74, 0.13], [0.48, 1.7, -0.96, 0.1]],
      galho: [[0.3, 1.06, -0.05, 0.15], [0.38, 1.3, -0.1, 0.14], [0.48, 1.55, -0.12, 0.13], [0.55, 1.8, -0.1, 0.11], [0.6, 2.02, -0.06, 0.09], [0.62, 1.42, 0.04, 0.11], [0.76, 1.5, 0.12, 0.09], [0.62, 1.72, -0.22, 0.1], [0.74, 1.84, -0.3, 0.08]],
      tigre: [[0.32, 1.08, -0.05, 0.17], [0.37, 1.3, -0.15, 0.15], [0.36, 1.5, -0.32, 0.13], [0.28, 1.64, -0.52, 0.11], [0.18, 1.7, -0.7, 0.08]],
      yeti: [[0.6, 0.92, 0, 0.22], [0.84, 1.02, 0, 0.2], [0.98, 1.22, 0.02, 0.18], [1.02, 1.46, 0.06, 0.15], [0.96, 1.66, 0.12, 0.12], [0.86, 1.8, 0.18, 0.09]],
      raio: [[0.32, 1.08, 0, 0.14], [0.46, 1.28, 0, 0.13], [0.34, 1.42, 0, 0.12], [0.5, 1.64, 0, 0.11], [0.4, 1.8, 0, 0.09]],
      curto: [[0.32, 1.08, -0.02, 0.16], [0.4, 1.26, -0.1, 0.13], [0.42, 1.4, -0.22, 0.1]],
    }[kind];
    H.forEach(([x, y, z, s], i) => K.sym('cabeca', [x, y, z], [s, s * 1.2, s], i >= H.length - 2 && c.hornTip ? c.hornTip : c.horn, { glow: glow && i >= 1 ? glow : 0 }));
  },
  // espinhos em volta da cabeça (juba, crina, penas da coroa)
  mane(K, cols, o = {}) {
    const n = o.n ?? 9;
    const rows = o.rows ?? 2;
    for (let r = 0; r < rows; r++) {
      for (let i = 0; i < n; i++) {
        const a = Math.PI * 0.42 + (i / (n - 1)) * Math.PI * 1.16; // de um lado ao outro por trás
        const dir = [Math.sin(a), 0, Math.cos(a)];
        const rad = (o.r ?? 0.62) + r * 0.12;
        const len = (o.len ?? 0.55) * (1 - r * 0.15) * (0.85 + 0.3 * Math.abs(Math.sin(i * 2.1)));
        K.box(o.where ?? 'cabeca', [dir[0] * rad, (o.y ?? 0.35) + r * 0.36, dir[2] * rad], [0.22, 0.2, len], cols[(i + r) % cols.length], { r: [-(o.tilt ?? 0.35) - r * 0.25, a, 0], glow: o.glow ?? 0 });
      }
    }
  },
  // gola de pelo/espinhos em volta do pescoço (no tronco)
  ruff(K, cols, o = {}) {
    const n = o.n ?? 12;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      K.box('tronco', [Math.sin(a) * 0.62, o.y ?? 1.12, Math.cos(a) * 0.4], [0.24, 0.22, o.len ?? 0.45], cols[i % cols.length], { r: [-0.5, a, 0], glow: o.glow ?? 0 });
    }
  },
  pauldron(K, c, o = {}) {
    K.sym('ombro_E', [0.08, 0.24, 0], [0.74, 0.24, 0.74], c.plate);
    K.sym('ombro_E', [0.14, 0.08, 0], [0.7, 0.16, 0.8], c.trim ?? c.plate);
    if (o.spikes) for (let i = 0; i < o.spikes; i++) K.sym('ombro_E', [0.12 + i * 0.12, 0.44 + i * 0.06, -0.12 + i * 0.12], [0.12, 0.34, 0.12], c.spike ?? c.trim, { r: [0, 0, -0.5] });
    if (o.gem) K.sym('ombro_E', [0.14, 0.26, 0.38], [0.2, 0.2, 0.06], o.gem, { glow: 2.4 });
  },
  bracers(K, c, glow = 0) {
    K.sym('antebraco_E', [0, -0.38, 0], [0.5, 0.36, 0.52], c.plate);
    K.sym('antebraco_E', [0, -0.38, 0.27], [0.16, 0.24, 0.04], c.gem ?? c.trim ?? c.plate, { glow: c.gem ? 2.2 : glow });
  },
  claws(K, c, o = {}) {
    for (const x of [-0.13, 0, 0.13]) K.sym('mao_E', [x, -0.44, 0.1], [0.08, o.len ?? 0.28, 0.1], c.claw, { r: [0.3, 0, 0], glow: o.glow ?? 0 });
    if (o.feet !== false) for (const x of [-0.14, 0, 0.14]) K.sym('pe_E', [x, -0.18, 0.6], [0.1, 0.1, 0.2], c.claw, { glow: o.glow ?? 0 });
    if (o.paws) {
      K.sym('mao_E', [0, -0.14, 0.02], [0.5, 0.42, 0.5], o.paws);
      K.sym('pe_E', [0, -0.12, 0.14], [0.56, 0.3, 0.84], o.paws);
    }
  },
  hooves(K, c) {
    K.sym('pe_E', [0, -0.12, 0.1], [0.58, 0.34, 0.72], c.hoof);
    K.sym('pe_E', [0, -0.27, 0.1], [0.6, 0.06, 0.74], c.hoofGlow, { glow: 2.4 });
    K.sym('mao_E', [0, -0.16, 0], [0.48, 0.4, 0.48], c.hoof);
  },
  // espinhos/cristais ao longo das costas
  spine(K, c, o = {}) {
    const n = o.n ?? 5;
    for (let i = 0; i < n; i++) {
      const y = 1.15 - i * (1.2 / n);
      const s = (o.size ?? 0.3) * (1 - i * 0.1);
      K.box('tronco', [0, y, -0.42], [s * 0.6, s * 1.4, s * 1.4], i % 2 && c.alt ? c.alt : c.spike, { r: [-0.6, 0, 0], glow: o.glow ?? 0 });
    }
    if (o.waist) K.box('cintura', [0, 0.25, -0.4], [0.2, 0.4, 0.4], c.spike, { r: [-0.6, 0, 0] });
  },
  // faixas (listras, marcas, veias brilhando) em volta dos membros
  bands(K, color, o = {}) {
    const glow = o.glow ?? 0;
    const t = 0.03;
    const arms = [['braco_E', -0.25, 0.46, 0.54], ['braco_E', -0.48, 0.46, 0.54], ['antebraco_E', -0.18, 0.42, 0.46], ['coxa_E', -0.25, 0.52, 0.6], ['coxa_E', -0.52, 0.52, 0.6], ['canela_E', -0.3, 0.48, 0.54]];
    for (const [b, y, w, d] of arms) {
      K.sym(b, [w / 2, y, 0.06], [t, 0.1, d * 0.7], color, { glow, line: false, r: [0, 0, 0.35] });
      K.sym(b, [0, y - 0.05, d / 2], [w * 0.7, 0.1, t], color, { glow, line: false, r: [0, 0, -0.3] });
    }
    for (const y of o.torso ?? [0.2, 0.55, 0.9]) {
      K.sym('tronco', [0.69, y, 0], [t, 0.12, 0.5], color, { glow, line: false, r: [0.4, 0, 0] });
      K.sym('tronco', [0.38, y + 0.1, 0.4], [0.32, 0.1, t], color, { glow, line: false, r: [0, 0, 0.45] });
    }
  },
  // veias/rachaduras brilhando no peito
  cracks(K, color, glow = 2.4) {
    const L = [[0.1, 0.9, 0.3, 0.4], [-0.15, 0.7, 0.5, -0.5], [0.25, 0.45, 0.4, 0.8], [-0.3, 0.25, 0.35, 0.2], [0.05, 0.15, 0.3, -0.9]];
    for (const [x, y, len, r] of L) K.box('tronco', [x, y, 0.4], [len, 0.06, 0.03], color, { glow, line: false, r: [0, 0, r] });
    for (const b of ['braco_E', 'braco_D', 'coxa_E', 'coxa_D']) K.box(b, [0, -0.35, 0.27], [0.05, 0.4, 0.03], color, { glow, line: false, r: [0, 0, 0.3] });
  },
  // pelo comprido (Yeti): tufos pontudos virados para baixo
  fur(K, cols, where, o = {}) {
    const n = o.n ?? 8;
    const [x0, x1] = o.x ?? [-0.3, 0.3];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const r = o.r ?? 0.32;
      K.box(where, [Math.sin(a) * r + (x0 + x1) / 2 * 0, (o.y ?? -0.3) + (i % 2) * 0.12, Math.cos(a) * r], [0.2, o.len ?? 0.44, 0.2], cols[i % cols.length], { r: [Math.cos(a) * 0.5, 0, -Math.sin(a) * 0.5] });
    }
  },
  furSuit(K, cols, o = {}) {
    P.fur(K, cols, 'ombro_E', { y: 0.05, r: 0.38, len: 0.5, n: 9 });
    P.fur(K, cols, 'ombro_D', { y: 0.05, r: 0.38, len: 0.5, n: 9 });
    for (const b of ['antebraco_E', 'antebraco_D']) P.fur(K, cols, b, { y: -0.2, r: 0.28, len: 0.4, n: 7 });
    for (const b of ['coxa_E', 'coxa_D']) P.fur(K, cols, b, { y: -0.2, r: 0.3, len: 0.46, n: 8 });
    for (const b of ['canela_E', 'canela_D']) P.fur(K, cols, b, { y: -0.45, r: 0.3, len: 0.42, n: 8 });
    if (o.chest !== false) for (let i = 0; i < 7; i++) K.box('tronco', [-0.6 + i * 0.2, 1.05 - (i % 2) * 0.08, 0.3], [0.22, 0.45, 0.24], cols[i % cols.length], { r: [0.35, 0, 0] });
    if (o.back !== false) for (let i = 0; i < 12; i++) K.box('tronco', [-0.55 + (i % 6) * 0.22, 1.05 - Math.floor(i / 6) * 0.45, -0.36], [0.24, 0.5, 0.22], cols[i % cols.length], { r: [-0.25, 0, 0] });
    for (let i = 0; i < 8; i++) K.box('cintura', [-0.5 + i * 0.14, 0.02, (i % 2 ? 0.34 : -0.34)], [0.18, 0.4, 0.18], cols[i % cols.length]);
  },
  // cauda em segmentos que balança. tipos: pelo, dragao, chama, serpente, cavalo
  tail(K, c, o = {}) {
    const n = o.n ?? 6;
    let node = K.pivot('cintura', [0, o.y ?? 0.18, -0.36], [o.droop ?? -0.75, 0, 0]);
    const segs = [node];
    for (let i = 0; i < n; i++) {
      const k = 1 - i / (n + 1);
      const L = o.len ?? 0.36;
      const s = (o.size ?? 0.3) * (0.55 + 0.45 * k);
      const last = i === n - 1;
      const color = last && c.tip ? c.tip : i % 2 && c.alt ? c.alt : c.tail;
      K.box(node, [0, 0, -L / 2], [s, s, L + 0.04], color, { glow: last && o.tipGlow ? o.tipGlow : (o.glow ?? 0) });
      if (o.spikes) K.box(node, [0, s * 0.55, -L / 2], [s * 0.3, s * 0.6, s * 0.6], c.spike, { r: [-0.5, 0, 0], glow: o.spikeGlow ?? 0 });
      if (o.belly) K.box(node, [0, -s * 0.48, -L / 2], [s * 0.75, 0.05, L], o.belly, { line: false });
      if (o.tuft && last) for (let j = 0; j < 5; j++) K.box(node, [Math.sin(j * 1.3) * 0.12, Math.cos(j * 1.7) * 0.12, -L - 0.15], [0.16, 0.16, 0.5], j % 2 ? c.tip ?? c.tail : c.alt ?? c.tail, { r: [Math.sin(j) * 0.4, Math.cos(j) * 0.4, 0], glow: o.tipGlow ?? 0 });
      if (!last) {
        node = K.pivot(node, [0, 0, -L], [o.curl ?? 0.22, 0, 0]);
        segs.push(node);
      }
    }
    const sp = o.speed ?? 2.2;
    const amp = o.amp ?? 0.16;
    K.anim((t) => segs.forEach((g, i) => {
      g.rotation.y = g.userData.rest.y + Math.sin(t * sp - i * 0.55) * amp;
      g.rotation.x = g.userData.rest.x + Math.sin(t * sp * 0.7 - i * 0.4) * amp * 0.35;
    }));
  },
  // asas nas costas: penas (Fênix, Falcão) ou membrana (Dragão Ocidental)
  wings(K, c, o = {}) {
    const span = o.span ?? 1.9;
    const piv = [];
    for (const side of [1, -1]) {
      const root = K.pivot('tronco', [side * 0.32, 0.95, -0.42], [0, side * (o.sweep ?? 0.75), side * -0.25]);
      piv.push([root, side]);
      const segs = 6;
      for (let i = 0; i < segs; i++) {
        const x = side * (0.15 + (i / segs) * span);
        const y = 0.15 + Math.sin((i / segs) * Math.PI * 0.8) * 0.55;
        K.box(root, [x, y, 0], [span / segs + 0.04, 0.16, 0.16], c.bone);
        if (o.type === 'membrana') {
          const len = 0.5 + Math.sin((i / segs) * Math.PI) * 1.0;
          K.box(root, [x, y - len / 2, -0.02], [span / segs + 0.05, len, 0.05], i % 2 ? c.skin : c.skin2 ?? c.skin, { line: false });
          if (i % 2 === 0) K.box(root, [x, y - len / 2, 0.02], [0.07, len, 0.07], c.bone);
          if (i === segs - 1) K.box(root, [x + side * 0.18, y + 0.2, 0], [0.14, 0.4, 0.14], c.claw ?? c.bone, { r: [0, 0, side * -0.5] });
        } else {
          const len = 0.7 + (i / segs) * 0.9;
          const fc = c.feathers;
          for (let j = 0; j < 2; j++) K.box(root, [x + side * j * 0.06, y - len / 2 - j * 0.12, -0.04 - j * 0.04], [0.2, len, 0.06], fc[(i + j) % fc.length], { glow: o.glow ?? 0, line: j === 0 });
          K.box(root, [x, y - 0.12, 0.03], [0.22, 0.36, 0.06], fc[(i + 2) % fc.length], { glow: o.glow ?? 0 });
        }
      }
    }
    const sp = o.flap ?? 2.4;
    K.anim((t) => piv.forEach(([g, side]) => {
      g.rotation.z = g.userData.rest.z + side * Math.sin(t * sp) * 0.22;
      g.rotation.y = g.userData.rest.y + side * Math.sin(t * sp + 0.6) * 0.12;
    }));
  },
  // anel de peças girando em volta do corpo
  orbit(K, colors, o = {}) {
    const g = K.pivot(o.where ?? 'cintura', [0, o.y ?? 0.9, 0], [o.tilt ?? 0.25, 0, 0]);
    const n = o.n ?? 6;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const s = o.size ?? 0.18;
      K.box(g, [Math.cos(a) * (o.r ?? 1.3), Math.sin(a * 3) * 0.08, Math.sin(a) * (o.r ?? 1.3)], [s, s * (o.tall ?? 1), s], colors[i % colors.length], { r: [a, a * 2, 0], glow: o.glow ?? 0 });
    }
    K.anim((t) => (g.rotation.y = t * (o.speed ?? 1.4)));
  },
  // auréola atrás da cabeça (Lunar, Eclipse)
  halo(K, color, o = {}) {
    const g = K.pivot('cabeca', [0, 0.6, -0.75], [0, 0, 0]);
    const n = o.n ?? 16;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      if (o.crescent && Math.cos(a) > 0.55) continue;
      K.box(g, [Math.cos(a) * (o.r ?? 0.95), Math.sin(a) * (o.r ?? 0.95), 0], [0.2, 0.2, 0.08], i % 2 && o.alt ? o.alt : color, { r: [0, 0, a], glow: o.glow ?? 2.2 });
    }
    if (o.core) K.box(g, [0, 0, 0.02], [1.1, 1.1, 0.04], o.core, { line: false });
    K.anim((t) => (g.rotation.z = t * (o.speed ?? 0.6)));
  },
  // chamas que tremulam (crista, ombros, punhos)
  flames(K, where, cols, o = {}) {
    const g = K.pivot(where, o.pos ?? [0, 0, 0], o.rot ?? [0, 0, 0]);
    const n = o.n ?? 5;
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * (o.gap ?? 0.18);
      const h = (o.h ?? 0.6) * (1 - Math.abs(x) * 1.2);
      K.box(g, [x, h / 2, (i % 2) * 0.1 - 0.05], [0.18, h, 0.18], cols[i % cols.length], { glow: o.glow ?? 2.2, r: [0, 0, -x * 0.6] });
    }
    K.anim((t) => {
      g.scale.y = 1 + Math.sin(t * 13 + n) * 0.12 + Math.sin(t * 21) * 0.06;
      g.scale.x = 1 - Math.sin(t * 13 + n) * 0.05;
    });
  },
  crystals(K, where, color, list, glow = 0) {
    for (const [x, y, z, h, rx, rz] of list) K.box(where, [x, y, z], [0.16, h, 0.16], color, { r: [rx, 0, rz], glow });
  },
  leaves(K, where, cols, list) {
    for (const [x, y, z, s, rx, ry] of list) K.box(where, [x, y, z], [s, 0.06, s * 0.7], cols[Math.abs(Math.round(x * 10 + y * 7)) % cols.length], { r: [rx, ry, 0.3], line: false });
  },
  // capa/faixa que pende das costas e balança
  cape(K, c, o = {}) {
    const g = K.pivot('tronco', [0, o.y ?? 1.15, -0.44], [0.12, 0, 0]);
    const L = o.len ?? 1.9;
    for (let i = 0; i < 4; i++) K.box(g, [0, -(i + 0.5) * (L / 4), -i * 0.03], [(o.w ?? 1.2) - i * 0.08, L / 4 + 0.02, 0.06], i % 2 ? c.alt ?? c.cape : c.cape, { line: i === 0 });
    if (o.trim) K.box(g, [0, -L + 0.04, -0.1], [(o.w ?? 1.2) - 0.3, 0.08, 0.08], o.trim, { glow: o.trimGlow ?? 0 });
    K.anim((t) => (g.rotation.x = g.userData.rest.x + 0.08 + Math.sin(t * 2.2) * 0.07));
  },
  eyes(K, color) {
    K.box('cabeca', [0.24, 0.53, 0.57], [0.26, 0.15, 0.04], color, { glow: 2.6, line: false });
    K.box('cabeca', [-0.24, 0.53, 0.57], [0.26, 0.15, 0.04], color, { glow: 2.6, line: false });
  },
  gauntlets(K, c) {
    K.sym('mao_E', [0, -0.12, 0.02], [0.56, 0.5, 0.56], c.plate);
    K.sym('mao_E', [0, -0.12, 0.3], [0.36, 0.18, 0.05], c.glow, { glow: 2.4, line: false });
    K.sym('antebraco_E', [0, -0.36, 0], [0.58, 0.5, 0.6], c.plate2 ?? c.plate);
    K.sym('antebraco_E', [0.32, -0.36, -0.12], [0.1, 0.4, 0.1], c.glow, { glow: 2.2 });
    K.sym('antebraco_E', [0, -0.08, -0.32], [0.16, 0.5, 0.16], c.pipe ?? c.plate, { r: [0.4, 0, 0] });
  },
};

// ---------------------------------------------------------------- as 22 formas
// colors: regiões do corpo (pele, cabelo, camisa, colete, calça, botas, olhos)
// size: escala do corpo; style: jeito de se mover (fightAnims.STYLES); hover: altura do voo
export const FORMS = {
  besta: {
    nome: 'Fera Carmesim', size: 1.24, style: 'fera',
    colors: { pele: '#efeaf0', cabelo: '#e6e2ea', camisa: '#f4f0f4', colete: '#c8202a', calca: '#ebe6ee', botas: '#c8202a', olhos: '#ff2a2a' },
    build(K) {
      const c = { body: '#f2eef2', snout: '#f6f2f6', dark: '#c8202a', jaw: '#5a1218', eye: '#ff3030', horn: '#c8202a', hornTip: '#8a0e18', claw: '#f4eedc', plate: '#c8202a', trim: '#f4f0f4', spike: '#e8323a', tail: '#efeaf0', tip: '#e8323a', alt: '#dcd6de' };
      P.head(K, c, { mask: '#c8202a' });
      P.snout(K, c, { len: 0.5, mouthGlow: '#ff3a2a' });
      P.horns(K, c, 'curvo');
      P.mane(K, ['#f4f0f4', '#e3dde6', '#e8323a'], { n: 11, rows: 3, len: 0.62, r: 0.6 });
      P.ruff(K, ['#f4f0f4', '#e8323a', '#e3dde6'], { n: 14, len: 0.55 });
      P.pauldron(K, c, { spikes: 2 });
      P.bracers(K, { plate: '#c8202a', trim: '#f4f0f4' });
      P.claws(K, c, { len: 0.34 });
      P.spine(K, c, { n: 5 });
      P.tail(K, c, { n: 6, size: 0.34, tuft: true, tipGlow: 1.6 });
    },
  },
  fenix: {
    nome: 'Fênix da Aurora', size: 1.14, style: 'voo', hover: 0.55,
    colors: { pele: '#2a5ad8', cabelo: '#ffb020', camisa: '#3aa8f0', colete: '#f0a020', calca: '#6a3ad8', botas: '#2a5ad8', olhos: '#ffb020' },
    build(K) {
      const feathers = ['#3ab8ff', '#2a6ae8', '#7a3ae0', '#ff8a1e', '#ffc83a'];
      const c = { body: '#2a6ae8', dark: '#1a2a8a', eye: '#ffb020', beak: '#c8ccd8', beakTip: '#5a5a6a', claw: '#ffc02a' };
      P.head(K, c, { top: '#3ab8ff' });
      P.beak(K, c);
      P.flames(K, 'cabeca', ['#ffb020', '#ff7a1e', '#ffe060'], { pos: [0, 1.05, -0.1], n: 5, h: 0.8, glow: 2.4 });
      P.horns(K, { horn: '#ffb020', hornTip: '#ff7a1e' }, 'galho', 2.2);
      P.wings(K, { bone: '#2a6ae8', feathers }, { span: 2.3, glow: 0, flap: 3 });
      P.ruff(K, ['#3ab8ff', '#ffc83a', '#ff8a1e'], { n: 12, len: 0.5 });
      P.claws(K, c, { len: 0.3, glow: 1.4 });
      // saia de penas compridas (a cauda da ave)
      for (let i = 0; i < 9; i++) K.box('cintura', [-0.5 + i * 0.125, -0.45, -0.3 + Math.abs(i - 4) * 0.05], [0.16, 1.1 - Math.abs(i - 4) * 0.08, 0.08], feathers[i % feathers.length], { r: [-0.25, 0, (i - 4) * 0.06] });
      P.tail(K, { tail: '#3ab8ff', alt: '#7a3ae0', tip: '#ffc83a' }, { n: 5, size: 0.26, len: 0.4, droop: -1.1, curl: 0.05, tuft: true, tipGlow: 1.8 });
    },
  },
  dragao_oriental: {
    nome: 'Dragão Celeste', size: 1.2, style: 'serpente', hover: 0.4,
    colors: { pele: '#c8202a', cabelo: '#ffbe33', camisa: '#e9d8b8', colete: '#ffbe33', calca: '#8a1420', botas: '#2a2228', olhos: '#ffd040' },
    build(K) {
      const c = { body: '#c8202a', snout: '#d8302a', dark: '#6a0e18', jaw: '#e9d8b8', eye: '#ffd040', horn: '#ffbe33', hornTip: '#ff9a1e', claw: '#f4eedc', spike: '#ffbe33', alt: '#ff9a1e' };
      P.head(K, c, { top: '#8a1420' });
      P.snout(K, c, { len: 0.62, w: 0.64 });
      K.sym('cabeca', [0.3, 0.45, 1.05], [0.06, 0.06, 0.7], '#ffbe33', { r: [0.3, 0.5, 0] }); // bigodes
      P.horns(K, c, 'galho');
      P.mane(K, ['#8a1420', '#ffbe33', '#c8202a'], { n: 11, rows: 2, len: 0.7 });
      P.ruff(K, ['#ffbe33', '#8a1420'], { n: 12, len: 0.5 });
      P.spine(K, c, { n: 6, size: 0.34 });
      P.claws(K, { claw: '#2a2228' }, { len: 0.3 });
      P.bands(K, '#ffbe33', { torso: [0.3, 0.75] });
      K.box('tronco', [0, 0.55, 0.4], [0.7, 1.1, 0.05], '#e9d8b8', { line: false }); // barriga creme
      P.tail(K, { tail: '#c8202a', alt: '#a01820', tip: '#ffbe33', spike: '#ffbe33' }, { n: 11, size: 0.36, len: 0.34, droop: -1.0, curl: 0.18, spikes: true, belly: '#e9d8b8', speed: 1.6, amp: 0.2 });
    },
  },
  dragao_ocidental: {
    nome: 'Dragão Alado', size: 1.28, style: 'colosso',
    colors: { pele: '#2c2434', cabelo: '#f0a820', camisa: '#f0a820', colete: '#3a3040', calca: '#2c2434', botas: '#f0a820', olhos: '#ffb030' },
    build(K) {
      const c = { body: '#2c2434', snout: '#3a3040', dark: '#f0a820', jaw: '#f0a820', eye: '#ffb030', horn: '#f0a820', hornTip: '#ffd060', claw: '#f0a820', spike: '#f0a820', plate: '#3a3040', trim: '#f0a820' };
      P.head(K, c);
      P.snout(K, c, { len: 0.55, mouthGlow: '#ff8a1e' });
      P.horns(K, c, 'atras');
      P.horns(K, c, 'curto');
      P.wings(K, { bone: '#2c2434', skin: '#f0a820', skin2: '#d88a10', claw: '#f0a820' }, { type: 'membrana', span: 2.4, flap: 1.8, sweep: 0.85 });
      P.pauldron(K, c, { spikes: 3 });
      for (let i = 0; i < 4; i++) K.box('tronco', [0, 0.95 - i * 0.24, 0.41], [0.7 - i * 0.12, 0.08, 0.05], '#f0a820', { r: [0, 0, 0], line: false }); // escamas do peito
      P.claws(K, c, { len: 0.34 });
      P.spine(K, c, { n: 5 });
      P.tail(K, { tail: '#2c2434', alt: '#3a3040', tip: '#f0a820', spike: '#f0a820' }, { n: 8, size: 0.38, spikes: true, curl: 0.3 });
    },
  },
  cristal: {
    nome: 'Corpo Prismático', size: 1.12, style: null,
    colors: { pele: '#f6c8dc', cabelo: '#ff7ac8', camisa: '#b83a8a', colete: '#ffd0ea', calca: '#5a2250', botas: '#e85bb4', olhos: '#ff9ad8' },
    build(K) {
      P.eyes(K, '#ffb0e0');
      P.crystals(K, 'cabeca', '#ff8ad0', [[0, 1.2, -0.05, 0.6, 0, 0], [0.32, 1.12, -0.05, 0.45, 0, -0.4], [-0.32, 1.12, -0.05, 0.45, 0, 0.4], [0.55, 0.95, 0, 0.3, 0, -0.9], [-0.55, 0.95, 0, 0.3, 0, 0.9]], 1.6);
      for (const s of [1, -1]) P.crystals(K, s > 0 ? 'ombro_E' : 'ombro_D', '#ff6ac0', [[s * 0.15, 0.4, 0, 0.7, 0, -s * 0.3], [s * 0.35, 0.3, 0.12, 0.5, 0.3, -s * 0.7], [s * 0.1, 0.3, -0.2, 0.45, -0.4, -s * 0.2]], 1.5);
      P.crystals(K, 'tronco', '#ffb0e0', [[0, 1.0, -0.5, 0.9, -0.5, 0], [0.3, 0.7, -0.5, 0.7, -0.6, -0.3], [-0.3, 0.7, -0.5, 0.7, -0.6, 0.3], [0, 0.4, -0.45, 0.5, -0.7, 0]], 1.4);
      P.gauntlets(K, { plate: '#ff8ad0', plate2: '#b83a8a', glow: '#ffe0f4', pipe: '#ff6ac0' });
      P.orbit(K, ['#ff6ac0', '#ffd0ea', '#c040ff'], { n: 7, r: 1.35, size: 0.16, tall: 2.4, glow: 1.8 });
    },
  },
  eco: {
    nome: 'Ressonante', size: 1.1, style: null,
    colors: { pele: '#7ae0a0', cabelo: '#0a3a2a', camisa: '#0e5a3a', colete: '#9ff5c8', calca: '#0a2a20', botas: '#3ccf6a', olhos: '#9ff5c8' },
    build(K) {
      P.eyes(K, '#c0ffe0');
      for (const s of [1, -1]) {
        K.box('cabeca', [s * 0.66, 0.55, 0], [0.12, 0.5, 0.5], '#0e5a3a');
        K.box('cabeca', [s * 0.73, 0.55, 0], [0.04, 0.34, 0.34], '#9ff5c8', { glow: 2.4, line: false });
        K.box('cabeca', [s * 0.62, 1.05, 0], [0.1, 0.4, 0.1], '#0e5a3a', { r: [0, 0, s * -0.3] });
      }
      K.box('cabeca', [0, 1.2, 0], [1.3, 0.1, 0.14], '#0e5a3a');
      for (let i = 0; i < 3; i++) K.box('tronco', [0, 0.85 - i * 0.28, 0.41], [0.5 - i * 0.1, 0.06, 0.04], '#9ff5c8', { glow: 2.2, line: false });
      for (const s of [1, -1]) K.box('tronco', [s * 0.3, 0.8, -0.55], [0.12, 1.1, 0.12], '#3ccf6a', { r: [-0.3, 0, s * 0.25] });
      P.pauldron(K, { plate: '#0e5a3a', trim: '#3ccf6a' }, { gem: '#9ff5c8' });
      for (let k = 0; k < 2; k++) P.orbit(K, ['#9ff5c8', '#3ccf6a'], { n: 14, r: 1.1 + k * 0.35, y: 0.6 + k * 0.5, size: 0.1, glow: 2, speed: k ? -1.1 : 1.5, tilt: 0.1 });
    },
  },
  tigre_branco: {
    nome: 'Tigre Sagrado', size: 1.22, style: 'fera',
    colors: { pele: '#f4f0ea', cabelo: '#f0dca0', camisa: '#f4f0ea', colete: '#1a1418', calca: '#f4f0ea', botas: '#f4f0ea', olhos: '#ffc030' },
    build(K) {
      const c = { body: '#f4f0ea', snout: '#faf6f0', dark: '#1a1418', jaw: '#e8e0d4', eye: '#ffc030', horn: '#1a1418', hornTip: '#e0b040', claw: '#f4eedc', inner: '#e8a0a8', tail: '#f4f0ea', alt: '#1a1418', tip: '#1a1418' };
      P.head(K, c, { mask: '#1a1418' });
      for (const s of [1, -1]) for (let i = 0; i < 3; i++) K.box('cabeca', [s * 0.63, 0.35 + i * 0.25, 0.1 - i * 0.1], [0.04, 0.08, 0.5], '#1a1418', { r: [0.3, 0, 0], line: false });
      P.snout(K, c, { len: 0.42, mouthGlow: '#ff6a4a' });
      P.ears(K, c, 'gato');
      P.horns(K, c, 'tigre');
      P.mane(K, ['#f0dca0', '#f4f0ea', '#e0c070'], { n: 11, rows: 2, len: 0.55 });
      P.ruff(K, ['#f0dca0', '#f4f0ea'], { n: 14, len: 0.5 });
      P.bands(K, '#1a1418');
      P.claws(K, c, { len: 0.34, paws: '#f4f0ea' });
      P.tail(K, c, { n: 8, size: 0.26, curl: 0.28, speed: 2 });
    },
  },
  magma: {
    nome: 'Corpo de Lava', size: 1.24, style: 'colosso',
    colors: { pele: '#3a2420', cabelo: '#ff7a1e', camisa: '#2a1a18', colete: '#5a3020', calca: '#2a1a18', botas: '#3a2420', olhos: '#ffb040' },
    build(K) {
      P.eyes(K, '#ffd060');
      P.cracks(K, '#ff7a1e', 2.6);
      P.flames(K, 'cabeca', ['#ff7a1e', '#ffb040', '#ff4a1e'], { pos: [0, 1.0, -0.05], n: 6, h: 0.85 });
      P.pauldron(K, { plate: '#3a2420', trim: '#5a3020', spike: '#2a1a18' }, { spikes: 3, gem: '#ff7a1e' });
      for (const s of ['ombro_E', 'ombro_D']) P.flames(K, s, ['#ff7a1e', '#ffb040'], { pos: [0, 0.4, 0], n: 3, h: 0.45 });
      P.gauntlets(K, { plate: '#3a2420', plate2: '#2a1a18', glow: '#ff7a1e' });
      P.spine(K, { spike: '#2a1a18', alt: '#ff7a1e' }, { n: 5, size: 0.32 });
    },
  },
  lobo: {
    nome: 'Lobo Alfa', size: 1.2, style: 'fera',
    colors: { pele: '#718099', cabelo: '#c6cfcf', camisa: '#46536a', colete: '#93a1af', calca: '#46536a', botas: '#303849', olhos: '#ffba58' },
    build(K) {
      const c = { body: '#718099', snout: '#c6cfcf', dark: '#303849', jaw: '#e8e3d4', eye: '#ffba58', claw: '#eed6ac', tail: '#718099', alt: '#93a1af', tip: '#e8e3d4', inner: '#674755' };
      P.head(K, c);
      P.snout(K, c, { len: 0.62, w: 0.6 });
      P.ears(K, c, 'lobo');
      P.mane(K, ['#93a1af', '#c6cfcf', '#718099'], { n: 9, rows: 2, len: 0.45 });
      P.ruff(K, ['#c6cfcf', '#93a1af', '#e8e3d4'], { n: 14, len: 0.55 });
      P.claws(K, c, { len: 0.32, paws: '#718099' });
      P.tail(K, c, { n: 5, size: 0.42, len: 0.4, droop: -1.0, curl: 0.2, tuft: true });
    },
  },
  falcao: {
    nome: 'Asas do Vento', size: 1.12, style: 'voo', hover: 0.5,
    colors: { pele: '#8a6a3a', cabelo: '#efd7a4', camisa: '#6a4a2a', colete: '#e0b43a', calca: '#5a3a20', botas: '#e0b43a', olhos: '#ffd040' },
    build(K) {
      const feathers = ['#6a4a2a', '#8a6a3a', '#efd7a4', '#4a321c'];
      const c = { body: '#6a4a2a', dark: '#2a1a10', eye: '#ffd040', beak: '#f0c030', beakTip: '#3a2a1a', claw: '#f0c030' };
      P.head(K, c, { mask: '#efd7a4' });
      P.beak(K, c);
      P.mane(K, ['#6a4a2a', '#efd7a4'], { n: 7, rows: 1, len: 0.5, y: 0.6, tilt: 0.1 });
      P.wings(K, { bone: '#6a4a2a', feathers }, { span: 2.1, flap: 3.4 });
      P.ruff(K, ['#efd7a4', '#8a6a3a'], { n: 12, len: 0.45 });
      P.claws(K, c, { len: 0.3 });
      P.tail(K, { tail: '#6a4a2a', alt: '#efd7a4', tip: '#4a321c' }, { n: 3, size: 0.3, len: 0.45, droop: -1.2, curl: 0, tuft: true });
    },
  },
  lunar: {
    nome: 'Luar Prateado', size: 1.12, style: 'serpente', hover: 0.35,
    colors: { pele: '#e6dcff', cabelo: '#c0b0ff', camisa: '#3a2a6a', colete: '#e6dcff', calca: '#2a1a4a', botas: '#9a6ae0', olhos: '#e6dcff' },
    build(K) {
      P.eyes(K, '#f0e8ff');
      P.halo(K, '#e6dcff', { crescent: true, r: 1.0, alt: '#9a6ae0' });
      for (const s of [1, -1]) for (let i = 0; i < 5; i++) {
        const a = -0.9 + i * 0.45;
        K.box(s > 0 ? 'ombro_E' : 'ombro_D', [s * (0.2 + Math.cos(a) * 0.45), 0.35 + Math.sin(a) * 0.45, -0.05], [0.16, 0.22, 0.16], '#e6dcff', { glow: 1.6, r: [0, 0, a] });
      }
      P.cape(K, { cape: '#2a1a4a', alt: '#3a2a6a' }, { trim: '#e6dcff', trimGlow: 1.8 });
      P.orbit(K, ['#e6dcff', '#9a6ae0'], { n: 4, r: 1.4, size: 0.3, glow: 1.6, speed: 0.8 });
      K.box('tronco', [0, 0.8, 0.41], [0.36, 0.36, 0.05], '#e6dcff', { glow: 2, r: [0, 0, 0.78], line: false });
    },
  },
  ima: {
    nome: 'Polo Vivo', size: 1.18, style: 'colosso',
    colors: { pele: '#a8acb8', cabelo: '#83d2df', camisa: '#5b6478', colete: '#d8584a', calca: '#2a2a30', botas: '#5b6478', olhos: '#83d2df' },
    build(K) {
      P.eyes(K, '#a0f0ff');
      for (const [b, s, tip] of [['ombro_E', 1, '#d8584a'], ['ombro_D', -1, '#3a6ae0']]) {
        K.box(b, [s * 0.1, 0.3, -0.25], [0.26, 0.5, 0.26], '#5b6478');
        K.box(b, [s * 0.1, 0.3, 0.25], [0.26, 0.5, 0.26], '#5b6478');
        K.box(b, [s * 0.1, 0.62, 0], [0.26, 0.2, 0.76], '#5b6478');
        K.box(b, [s * 0.1, 0.06, -0.25], [0.28, 0.14, 0.28], tip, { glow: 1.8 });
        K.box(b, [s * 0.1, 0.06, 0.25], [0.28, 0.14, 0.28], tip, { glow: 1.8 });
      }
      P.gauntlets(K, { plate: '#5b6478', plate2: '#3a3f4c', glow: '#83d2df' });
      K.box('mao_E', [0, -0.42, 0], [0.3, 0.1, 0.3], '#d8584a', { glow: 2.4 });
      K.box('mao_D', [0, -0.42, 0], [0.3, 0.1, 0.3], '#3a6ae0', { glow: 2.4 });
      P.orbit(K, ['#5b6478', '#3a3f4c', '#83d2df'], { n: 8, r: 1.4, size: 0.26, glow: 0, speed: 1.8 });
      K.box('tronco', [0, 0.7, 0.42], [0.8, 0.5, 0.06], '#3a3f4c');
    },
  },
  yeti: {
    nome: 'Fera das Neves', size: 1.32, style: 'colosso',
    colors: { pele: '#2a2a7a', cabelo: '#eef2ff', camisa: '#2a2a7a', colete: '#eef2ff', calca: '#eef2ff', botas: '#eef2ff', olhos: '#6ae0ff' },
    build(K) {
      const fur = ['#eef2ff', '#d8def4', '#ffffff', '#c8d0ec'];
      const c = { body: '#eef2ff', dark: '#2a2a7a', eye: '#6ae0ff', horn: '#3a8aff', hornTip: '#9af0ff', claw: '#6ae0ff' };
      P.head(K, c);
      K.box('cabeca', [0, 0.45, 0.62], [0.8, 0.5, 0.14], '#2a2a7a');
      K.box('cabeca', [0, 0.25, 0.7], [0.4, 0.06, 0.04], '#9af0ff', { glow: 2, line: false });
      P.horns(K, c, 'yeti', 1.6);
      P.mane(K, fur, { n: 11, rows: 3, len: 0.6, y: 0.3 });
      P.furSuit(K, fur, { chest: false });
      P.cracks(K, '#5ad0ff', 2.4);
      P.claws(K, c, { len: 0.42, glow: 1.8, paws: '#2a2a7a' });
    },
  },
  duna: {
    nome: 'Corpo de Areia', size: 1.12, style: null,
    colors: { pele: '#d8b878', cabelo: '#e9cb86', camisa: '#b88a3a', colete: '#7a5a2a', calca: '#c89a4a', botas: '#7a5a2a', olhos: '#ffe0a0' },
    build(K) {
      P.eyes(K, '#ffe8b0');
      K.box('cabeca', [0, 0.9, -0.05], [1.3, 0.4, 1.2], '#e9cb86'); // capuz
      K.box('cabeca', [0, 0.6, -0.62], [1.3, 0.9, 0.14], '#e9cb86');
      K.box('cabeca', [0, 0.3, 0.6], [1.26, 0.36, 0.12], '#b88a3a'); // lenço no rosto
      P.cape(K, { cape: '#e9cb86', alt: '#d8b070' }, { len: 1.6, w: 1.0, trim: '#7a5a2a' });
      P.bracers(K, { plate: '#b88a3a', trim: '#7a5a2a' });
      for (let k = 0; k < 2; k++) P.orbit(K, ['#e4bb84', '#d8a23a', '#f0d8a0'], { n: 18, r: 1.15 + k * 0.3, y: 0.3 + k * 0.6, size: 0.09, glow: 1.2, speed: k ? -2.2 : 2.6, tilt: 0.15 });
      K.box('cintura', [0, 0.25, 0.4], [1.1, 0.16, 0.05], '#7a5a2a', { line: false });
    },
  },
  mare: {
    nome: 'Corpo de Maré', size: 1.14, style: 'serpente', hover: 0.3,
    colors: { pele: '#4ab0e0', cabelo: '#a8f1dd', camisa: '#1a5a9a', colete: '#a8f1dd', calca: '#0e3a6a', botas: '#2a8ae0', olhos: '#c8fff0' },
    build(K) {
      P.eyes(K, '#d0fff4');
      K.box('cabeca', [0, 1.15, -0.1], [0.14, 0.5, 0.9], '#a8f1dd', { glow: 1.3, r: [-0.3, 0, 0] });
      for (const s of [1, -1]) K.box('cabeca', [s * 0.66, 0.6, -0.15], [0.06, 0.5, 0.5], '#a8f1dd', { glow: 1.3, r: [0, s * 0.4, 0] });
      for (const b of ['antebraco_E', 'antebraco_D']) K.box(b, [0, -0.35, -0.3], [0.06, 0.6, 0.4], '#a8f1dd', { glow: 1.3 });
      P.pauldron(K, { plate: '#e8d8c8', trim: '#f08a7a' }, { gem: '#a8f1dd' });
      P.tail(K, { tail: '#2a8ae0', alt: '#4ab0e0', tip: '#a8f1dd' }, { n: 6, size: 0.3, droop: -1.1, curl: 0.15, tuft: true, tipGlow: 1.5, speed: 1.8 });
      for (let k = 0; k < 2; k++) P.orbit(K, ['#a8f1dd', '#2a8ae0', '#ffffff'], { n: 16, r: 1.2 + k * 0.2, y: 0.4 + k * 0.7, size: 0.12, glow: 1.6, speed: k ? -1.4 : 1.7, tilt: 0.35 });
    },
  },
  golem_guardiao: {
    nome: 'Guardião da Floresta', size: 1.34, style: 'colosso',
    colors: { pele: '#7a4a22', cabelo: '#5ab43a', camisa: '#6a3e1c', colete: '#e0b030', calca: '#5a3418', botas: '#4a2a12', olhos: '#7aff5a' },
    build(K) {
      const leaf = ['#5ab43a', '#7ad84a', '#3a8a2a', '#9ae85a'];
      const c = { body: '#6a3e1c', dark: '#3a2010', eye: '#7aff5a', horn: '#6a3e1c', hornTip: '#e0b030', plate: '#e0b030', trim: '#8a5a24', claw: '#e8d8b0' };
      P.head(K, c, { mask: '#e0b030' });
      K.box('cabeca', [0, 0.95, 0.6], [0.2, 0.2, 0.06], '#3aff8a', { glow: 2.4, r: [0, 0, 0.78] });
      P.horns(K, c, 'galho');
      P.leaves(K, 'cabeca', leaf, [[0.4, 1.2, 0.1, 0.4, 0.4, 0.3], [-0.4, 1.25, 0, 0.42, 0.5, -0.4], [0.1, 1.3, -0.3, 0.46, -0.3, 0.9], [-0.2, 1.18, 0.3, 0.36, 0.6, 0.2], [0.6, 1.0, -0.3, 0.4, 0.2, 1.2], [-0.6, 1.02, -0.25, 0.4, 0.2, -1.2]]);
      P.pauldron(K, c, { spikes: 3, gem: '#3aff8a' });
      for (const s of ['ombro_E', 'ombro_D']) P.leaves(K, s, leaf, [[0, 0.45, 0, 0.5, 0.3, 0.2], [0.2, 0.5, -0.2, 0.44, -0.4, 1], [-0.2, 0.42, 0.2, 0.4, 0.6, -0.6]]);
      P.leaves(K, 'tronco', leaf, [[0, 1.1, -0.5, 0.6, -0.6, 0], [0.35, 0.95, -0.5, 0.5, -0.8, 0.6], [-0.35, 0.95, -0.5, 0.5, -0.8, -0.6], [0, 0.6, -0.48, 0.56, -1, 0.3], [0.3, 0.4, -0.45, 0.44, -1.1, 1], [-0.3, 0.4, -0.45, 0.44, -1.1, -1]]);
      K.box('tronco', [0, 0.7, 0.42], [0.34, 0.34, 0.06], '#3aff8a', { glow: 2.6, r: [0, 0, 0.78], line: false });
      P.cracks(K, '#5aff6a', 1.8);
      P.bracers(K, { plate: '#e0b030', gem: '#3aff8a' });
      P.claws(K, c, { len: 0.38, paws: '#5a3418' });
      for (const b of ['braco_E', 'braco_D', 'coxa_E', 'coxa_D']) K.box(b, [0, -0.35, 0.28], [0.08, 0.6, 0.06], '#3a8a2a', { r: [0, 0, 0.5], line: false }); // vinhas
    },
  },
  impacto: {
    nome: 'Motor Cinético', size: 1.2, style: 'colosso',
    colors: { pele: '#d8a070', cabelo: '#f5bb64', camisa: '#1a2a6a', colete: '#3a6ae0', calca: '#141a3a', botas: '#3a6ae0', olhos: '#6ab0ff' },
    build(K) {
      K.box('cabeca', [0, 0.62, 0.55], [1.2, 0.18, 0.1], '#6ab0ff', { glow: 2.4 }); // visor
      K.box('cabeca', [0, 0.95, 0], [1.24, 0.24, 1.1], '#1a2a6a');
      P.gauntlets(K, { plate: '#3a6ae0', plate2: '#1a2a6a', glow: '#6ab0ff', pipe: '#f5bb64' });
      P.pauldron(K, { plate: '#1a2a6a', trim: '#f5bb64' }, { gem: '#6ab0ff' });
      for (const s of [1, -1]) {
        K.box('tronco', [s * 0.32, 1.1, -0.55], [0.2, 0.8, 0.2], '#3a3f4c', { r: [-0.3, 0, 0] });
        K.box('tronco', [s * 0.32, 1.5, -0.68], [0.14, 0.1, 0.14], '#6ab0ff', { glow: 2.4 });
      }
      K.box('tronco', [0, 0.7, 0.42], [0.5, 0.5, 0.06], '#f5bb64');
      K.box('tronco', [0, 0.7, 0.46], [0.26, 0.26, 0.04], '#6ab0ff', { glow: 2.6, line: false });
    },
  },
  brasa: {
    nome: 'Chama Viva', size: 1.12, style: null,
    colors: { pele: '#ff9a5a', cabelo: '#ffdd7b', camisa: '#a01a0a', colete: '#ffdd7b', calca: '#5a0a0a', botas: '#f0501e', olhos: '#fff0a0' },
    build(K) {
      P.eyes(K, '#fff4c0');
      P.flames(K, 'cabeca', ['#ffdd7b', '#ff8a1e', '#ff501e'], { pos: [0, 0.85, -0.1], n: 7, h: 1.1, gap: 0.17 });
      for (const s of ['ombro_E', 'ombro_D']) P.flames(K, s, ['#ff8a1e', '#ffdd7b'], { pos: [0, 0.3, 0], n: 3, h: 0.6 });
      for (const s of ['mao_E', 'mao_D']) P.flames(K, s, ['#ffdd7b', '#ff501e'], { pos: [0, -0.1, 0], rot: [Math.PI, 0, 0], n: 3, h: 0.5 });
      P.orbit(K, ['#ff8a1e', '#ffdd7b', '#ff501e'], { n: 10, r: 1.2, size: 0.12, glow: 2.2, speed: 2 });
      P.cracks(K, '#ffdd7b', 2);
    },
  },
  geada: {
    nome: 'Coração Glacial', size: 1.15, style: null,
    colors: { pele: '#cfefff', cabelo: '#ffffff', camisa: '#3a8ac8', colete: '#d4f8ff', calca: '#1a4a7a', botas: '#9ad8f8', olhos: '#9af0ff' },
    build(K) {
      P.eyes(K, '#c0faff');
      P.crystals(K, 'cabeca', '#bff2ff', [[0, 1.2, 0, 0.55, 0, 0], [0.3, 1.14, 0, 0.42, 0, -0.35], [-0.3, 1.14, 0, 0.42, 0, 0.35], [0.5, 1.0, 0, 0.3, 0, -0.8], [-0.5, 1.0, 0, 0.3, 0, 0.8]], 1.3);
      for (const s of [1, -1]) P.crystals(K, s > 0 ? 'ombro_E' : 'ombro_D', '#d4f8ff', [[s * 0.15, 0.38, 0, 0.6, 0, -s * 0.3], [s * 0.32, 0.3, -0.15, 0.45, -0.3, -s * 0.7]], 1.2);
      P.crystals(K, 'tronco', '#bff2ff', [[0.25, 0.9, -0.5, 0.7, -0.6, -0.3], [-0.25, 0.9, -0.5, 0.7, -0.6, 0.3], [0, 0.5, -0.45, 0.5, -0.7, 0]], 1.2);
      P.gauntlets(K, { plate: '#9ad8f8', plate2: '#3a8ac8', glow: '#ffffff', pipe: '#bff2ff' });
      P.orbit(K, ['#ffffff', '#bff2ff'], { n: 9, r: 1.3, size: 0.12, tall: 1, glow: 2, speed: 1.2 });
    },
  },
  tormenta: {
    nome: 'Corpo Elétrico', size: 1.15, style: 'serpente', hover: 0.4,
    colors: { pele: '#4a4a6a', cabelo: '#fff6be', camisa: '#2a2a4a', colete: '#f0d02a', calca: '#1a1a2a', botas: '#f0d02a', olhos: '#fff6be' },
    build(K) {
      P.eyes(K, '#fffbe0');
      P.horns(K, { horn: '#f0d02a', hornTip: '#fff6be' }, 'raio', 2.2);
      for (const s of ['ombro_E', 'ombro_D']) {
        K.box(s, [0, 0.35, 0], [0.8, 0.4, 0.7], '#5a5a7a');
        K.box(s, [0.15, 0.55, 0.1], [0.5, 0.3, 0.5], '#6a6a8a');
      }
      for (const [x, y, r] of [[0.2, 0.9, 0.6], [0.05, 0.6, -0.6], [0.2, 0.3, 0.6]]) K.box('tronco', [x - 0.1, y, 0.41], [0.36, 0.08, 0.04], '#fff6be', { glow: 2.6, r: [0, 0, r], line: false });
      for (const b of ['antebraco_E', 'antebraco_D']) for (let i = 0; i < 3; i++) K.box(b, [0, -0.2 - i * 0.16, 0], [0.48, 0.06, 0.5], '#f0d02a', { glow: 2, line: false });
      P.orbit(K, ['#fff6be', '#f0d02a'], { n: 6, r: 1.2, size: 0.1, tall: 3, glow: 2.6, speed: 3 });
    },
  },
  // corcel de quatro patas (cavaloForms.js): o corpo humano some e o corcel aparece no lugar
  cavalo_demonio: {
    nome: 'Corcel do Abismo', size: 1, style: 'fera',
    colors: { pele: '#3a52c4', cabelo: '#3ad8ff', camisa: '#232842', colete: '#2f375a', calca: '#1b1f36', botas: '#191c30', olhos: '#6af0ff' },
    quad: buildSteed,
  },
  eclipse: {
    nome: 'Sombra Total', size: 1.15, style: 'serpente', hover: 0.35,
    colors: { pele: '#3a2a4a', cabelo: '#231634', camisa: '#140a20', colete: '#a03ae0', calca: '#140a20', botas: '#a03ae0', olhos: '#d08aff' },
    build(K) {
      P.eyes(K, '#e0a0ff');
      P.halo(K, '#a03ae0', { r: 1.05, alt: '#ffb0ff', core: '#06020c', n: 20, glow: 2.4 });
      P.horns(K, { horn: '#140a20', hornTip: '#a03ae0' }, 'curto');
      P.cape(K, { cape: '#140a20', alt: '#231634' }, { trim: '#a03ae0', trimGlow: 2, len: 2.1, w: 1.3 });
      P.cracks(K, '#c060ff', 2.2);
      P.orbit(K, ['#06020c', '#231634'], { n: 5, r: 1.35, size: 0.32, speed: 1 });
      P.orbit(K, ['#c060ff'], { n: 10, r: 1.0, size: 0.08, glow: 2.4, speed: -2, y: 1.4 });
    },
  },
};

// ---------------------------------------------------------------- aplicar no lutador
// cria o corpo da forma (escondido) e devolve { on(), off(), update(dt) }.
// ownScale=false: quem chama cuida do tamanho e do voo (formStages.js, entre híbrida e completa).
export function createForm(fighter, fruitId, { ownScale = true } = {}) {
  const def = FORMS[fruitId];
  if (!def) return null;
  const K = new Kit(fighter);
  def.build?.(K);
  const meshes = K.build();
  // corpo de quatro patas: troca o humanoide inteiro (que continua animando escondido)
  const quad = def.quad ? def.quad(fighter) : null;
  const human = fighter.bones.cintura;
  // escala original do lutador (guardada uma vez: formas trocadas não acumulam tamanho)
  fighter.baseScale ??= fighter.scene.scale.x;
  const baseScale = fighter.baseScale;
  const st = { on: false, k: 0, t: 0 };
  const show = (v) => {
    meshes.forEach((m) => (m.visible = v));
    K.root.forEach((o) => (o.visible = v));
    if (quad) {
      quad.visible = v;
      human.visible = !v;
    }
  };
  show(false);
  return {
    def,
    quad,
    style: def.style,
    get active() {
      return st.on;
    },
    on() {
      st.on = true;
      fighter.look?.setVisible(false); // penteado, expressão e marcas somem dentro da forma
      fighter.paint({ ...fighter.colors, ...def.colors });
      show(true);
    },
    off() {
      st.on = false;
      fighter.paint(fighter.colors);
      fighter.look?.setVisible(true);
      show(false);
    },
    // cresce/encolhe suave, paira (voo/serpente), anima cauda, asas, chamas e órbitas
    update(dt) {
      st.t += dt;
      st.k += ((st.on ? 1 : 0) - st.k) * Math.min(1, dt * 7);
      if (ownScale) {
        fighter.scene.scale.setScalar(baseScale * (1 + (def.size - 1) * st.k));
        const hover = (def.hover ?? 0) * st.k;
        fighter.scene.position.y = hover ? hover + Math.sin(st.t * 2.2) * 0.06 * st.k : 0;
      }
      if (st.on) for (const a of K.anims) a(st.t);
      if (st.on) quad?.update(dt);
    },
    dispose() {
      if (st.on) fighter.paint(fighter.colors);
      fighter.look?.setVisible(true);
      human.visible = true;
      if (ownScale) {
        fighter.scene.scale.setScalar(baseScale);
        fighter.scene.position.y = 0;
      }
      meshes.forEach((m) => {
        m.removeFromParent();
        m.geometry.dispose();
      });
      K.root.forEach((o) => o.removeFromParent());
      quad?.dispose();
    },
  };
}
