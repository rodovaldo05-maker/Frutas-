// Peças de forma das frutas. Cada forma híbrida só soma ou troca peças no corpo base
// (ver forms.js). Exemplos: Besta (chifres + cauda) e Fênix (braços-asas, sem mãos).

import * as THREE from 'three';
import { definePart } from '../parts.js';

const mat = (() => {
  const cache = new Map();
  return (color, emissive = null) => {
    const key = `${color}|${emissive}`;
    if (!cache.has(key)) cache.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.7, flatShading: true, ...(emissive ? { emissive, emissiveIntensity: 0.6 } : {}) }));
    return cache.get(key);
  };
})();
const withOutline = (mesh, outline, w = 0.012) => {
  if (!outline) return mesh;
  const o = new THREE.Mesh(mesh.geometry, outline);
  o.scale.setScalar(1 + w * 6);
  mesh.add(o);
  return mesh;
};

// ---------------------------------------------------------------- Besta: chifres nas têmporas
definePart({
  id: 'chifres_besta',
  slot: 'extra',
  nome: 'Chifres da Besta',
  mesh({ outline }) {
    return ['D', 'E'].map((s) => {
      const sx = s === 'D' ? -1 : 1;
      const g = new THREE.Group();
      let parent = g;
      const segs = [[0.075, 0.16, '#efe6d2'], [0.055, 0.15, '#d9ccb0'], [0.035, 0.13, '#5b4636']];
      segs.forEach(([r, h, c], i) => {
        const piece = new THREE.Group();
        const m = withOutline(new THREE.Mesh(new THREE.CylinderGeometry(r * 0.75, r, h, 4), mat(c)), outline);
        m.position.y = h / 2;
        piece.add(m);
        piece.rotation.z = -sx * (i === 0 ? 0.7 : 0.35);
        piece.rotation.x = i === 0 ? -0.15 : -0.25;
        parent.add(piece);
        const next = new THREE.Group();
        next.position.y = h * 0.92;
        piece.add(next);
        parent = next;
      });
      return { socket: `tempora_${s}`, object: g };
    });
  },
});

// ---------------------------------------------------------------- Besta: cauda com tufo carmesim
definePart({
  id: 'cauda_besta',
  slot: 'extra',
  nome: 'Cauda da Besta',
  mesh({ outline }) {
    const root = new THREE.Group();
    root.name = 'cauda';
    let parent = root;
    const links = [];
    [[0.15, 0.3], [0.12, 0.28], [0.09, 0.26]].forEach(([w, len], i) => {
      const link = new THREE.Group();
      const m = withOutline(new THREE.Mesh(new THREE.BoxGeometry(w, w, len), mat(i === 2 ? '#7a2630' : '#8a5a3c')), outline);
      m.position.z = -len / 2;
      link.add(m);
      link.rotation.x = i === 0 ? 0.55 : -0.12;
      parent.add(link);
      links.push(link);
      const next = new THREE.Group();
      next.position.z = -len * 0.95;
      link.add(next);
      parent = next;
    });
    const tuft = withOutline(new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.2, 4), mat('#c42a3a', '#5a0a12')), outline);
    tuft.rotation.x = -Math.PI / 2;
    tuft.position.z = -0.08;
    parent.add(tuft);
    root.userData.links = links;
    return [{ socket: 'cauda', object: root }];
  },
  update(inst, t) {
    const root = inst.nodes[0]?.object;
    root?.userData.links.forEach((l, i) => (l.rotation.y = Math.sin(t * 2.2 - i * 0.7) * (0.18 + i * 0.1)));
  },
});

// ---------------------------------------------------------------- Fênix: braços viram asas (sem mãos)
definePart({
  id: 'asas_fenix',
  slot: 'bracos',
  nome: 'Braços-asas da Fênix',
  sided: true,
  hides: ['maos'],
  blocks: (d, { s, sx }) => [
    { bone: `clavicula_${s}`, size: d.shoulder, at: [sx * d.shoulder[0] * 0.3, -0.02, 0] },
    { bone: `braco_${s}`, size: [d.upper[0] * 0.9, d.upper[1], d.upper[2] * 0.9], at: [0, -d.upper[1] / 2 + 0.02, 0], tone: '#e8572a', paint: 'pele' },
    { bone: `antebraco_${s}`, size: [d.upper[0] * 0.84, 0.13, d.upper[2] * 0.84], bend: true, tone: '#e8572a' },
    { bone: `antebraco_${s}`, size: [d.fore[0] * 0.85, d.fore[1], d.fore[2] * 0.85], at: [0, -d.fore[1] / 2 + 0.01, 0], tone: '#f08a2c', paint: 'pele' },
  ],
  mesh({ dims, outline, body }) {
    const out = [];
    const colors = ['#ffcf3a', '#ff9a2a', '#ff5a24', '#d8321e'];
    for (const [s, sx] of [['D', -1], ['E', 1]]) {
      for (const [bone, count, len, y0] of [[`braco_${s}`, 4, 0.5, -0.05], [`antebraco_${s}`, 5, 0.62, -0.02]]) {
        for (let i = 0; i < count; i++) {
          const f = new THREE.Mesh(new THREE.BoxGeometry(0.05, len - i * 0.05, 0.16), mat(colors[(i + (bone.startsWith('ante') ? 1 : 0)) % 4], i === 0 ? '#ff6a00' : null));
          f.position.set(sx * 0.04, y0 - i * 0.06 - (len - i * 0.05) / 2, -0.06 - i * 0.02);
          f.rotation.z = sx * (0.25 + i * 0.12);
          withOutline(f, outline);
          out.push({ bone, object: f });
        }
      }
    }
    void dims;
    void body;
    return out;
  },
});
