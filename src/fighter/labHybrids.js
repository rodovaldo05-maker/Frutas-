// Formas híbridas já existentes no jogo (FRUTO Laboratório Voxel, Edição 18: Besta, Fênix, Dragão
// Oriental e Dragão Ocidental — src/characters/fruto-animals.js, só leitura) vestidas no lutador.
// As híbridas do laboratório usam o mesmo corpo voxel (mesmos segmentos e pivôs); a parte humana
// delas é uma "pele" cinza. Aqui:
//   - peça quase toda de fera (braço de pelo, garra, asa) → troca o segmento do lutador por ela,
//     com o cinza pintado da cor da pele do lutador;
//   - peça quase toda humana (cabeça, tronco) → o segmento do lutador fica (rosto, roupa,
//     penteado) e só os triângulos de fera dela entram por cima (chifres, olhos, escamas);
//   - peças a mais (cauda, asas, crina) → presas no osso do lutador mais próximo, balançando.

import * as THREE from 'three';
import DATA from '../../data/fruto-catalog.json';
import { FRUTOModels } from '../characters/fruto-models.js';
import { FRUTOMythBeast, FRUTOMythPhoenix, FRUTOMythEast, FRUTOMythWest } from '../characters/fruto-animals.js';

const MODULES = { besta: FRUTOMythBeast, fenix: FRUTOMythPhoenix, dragao_oriental: FRUTOMythEast, dragao_ocidental: FRUTOMythWest };
export const LAB_HYBRIDS = Object.keys(MODULES);
export const hasLabHybrid = (id) => !!MODULES[id];

const rigs = new Map();
export function labRig(fruitId, shape = 'hibrida') {
  const key = `${fruitId}/${shape}`;
  if (!rigs.has(key)) rigs.set(key, MODULES[fruitId].create(THREE, FRUTOModels, DATA, shape, 0));
  return rigs.get(key);
}

// cinza-esverdeado da pele do laboratório (mesma regra de transformations/forms.js)
const isLabSkin = (r, g, b) => Math.max(r, g, b) - Math.min(r, g, b) < 0.075 && g > b + 0.004 && g >= r;

function greyFraction(geo) {
  const col = geo.attributes.color;
  if (!col) return 0;
  const p = geo.attributes.position;
  const idx = geo.index ? geo.index.array : null;
  const n = idx ? idx.length : p.count;
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  let total = 0;
  let grey = 0;
  for (let i = 0; i < n; i += 3) {
    const i0 = idx ? idx[i] : i;
    const i1 = idx ? idx[i + 1] : i + 1;
    const i2 = idx ? idx[i + 2] : i + 2;
    a.fromBufferAttribute(p, i0);
    b.fromBufferAttribute(p, i1).sub(a);
    c.fromBufferAttribute(p, i2).sub(a);
    const area = b.cross(c).length() / 2;
    total += area;
    if (isLabSkin(col.getX(i0), col.getY(i0), col.getZ(i0))) grey += area;
  }
  return total > 0 ? grey / total : 0;
}

// cópia da geometria com o cinza pintado de `tint` (mantém o claro-escuro), ou só as faces de fera
function adapt(geo, tint, onlyBeast) {
  const src = geo.index ? geo.toNonIndexed() : geo.clone();
  const col = src.attributes.color;
  const keep = [];
  for (let i = 0; i < col.count; i += 3) {
    const skin = isLabSkin(col.getX(i), col.getY(i), col.getZ(i));
    if (onlyBeast && skin) continue;
    keep.push(i);
  }
  const out = new THREE.BufferGeometry();
  for (const name of Object.keys(src.attributes)) {
    const at = src.attributes[name];
    const arr = new Float32Array(keep.length * 3 * at.itemSize);
    keep.forEach((v, k) => {
      for (let j = 0; j < 3; j++) for (let s = 0; s < at.itemSize; s++) arr[(k * 3 + j) * at.itemSize + s] = at.array[(v + j) * at.itemSize + s];
    });
    out.setAttribute(name, new THREE.BufferAttribute(arr, at.itemSize));
  }
  if (!onlyBeast && tint) {
    const c = out.attributes.color;
    for (let i = 0; i < c.count; i++) {
      const r = c.getX(i);
      const g = c.getY(i);
      const b = c.getZ(i);
      if (!isLabSkin(r, g, b)) continue;
      const shade = Math.min(1.25, (r + g + b) / 3 / 0.79);
      c.setXYZ(i, tint.r * shade, tint.g * shade, tint.b * shade);
    }
  }
  src.dispose();
  out.computeBoundingSphere();
  return out;
}

// resumo das peças (teste)
export function describeLab(fruitId) {
  const rig = labRig(fruitId);
  return rig.parts.map((p) => ({ id: p.id, parent: p.parent, pivot: p.pivot.map((v) => +v.toFixed(2)), grey: +greyFraction(rig.meshes[p.id].geometry).toFixed(2), tris: (rig.meshes[p.id].geometry.index?.count ?? rig.meshes[p.id].geometry.attributes.position.count) / 3 }));
}

const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.18 });

// veste a híbrida no lutador; devolve { meshes, anims, setVisible, dispose }
export function dressLabHybrid(fighter, fruitId, skinHex) {
  const rig = labRig(fruitId);
  const tint = new THREE.Color(skinHex ?? '#c98a5a');
  const added = [];
  const hidden = [];
  const pivots = [];
  const anims = [];
  const made = {}; // id da junta do laboratório → nó no lutador
  const segIds = new Set(Object.keys(fighter.segments));
  for (const p of rig.parts) {
    const mesh = rig.meshes[p.id];
    const geo = mesh.geometry;
    if (fighter.bones[p.id] && segIds.has(p.id)) {
      const seg = fighter.segments[p.id];
      const frac = greyFraction(geo);
      const replace = frac < 0.35;
      const g = adapt(geo, tint, !replace);
      if (!g.attributes.position.count) {
        g.dispose();
        continue;
      }
      const m = new THREE.Mesh(g, material);
      m.castShadow = true;
      m.name = `hibrida_${p.id}`;
      m.position.copy(mesh.position);
      m.quaternion.copy(mesh.quaternion);
      m.scale.copy(seg.scale);
      fighter.bones[p.id].add(m);
      added.push(m);
      if (replace) {
        hidden.push(seg);
        seg.visible = false;
      }
      made[p.id] = fighter.bones[p.id];
    } else {
      // peça a mais: junta nova presa à junta-mãe (que já existe no lutador ou já foi criada)
      const parentNode = made[p.parent] ?? fighter.bones[p.parent];
      if (!parentNode) continue;
      const j = new THREE.Object3D();
      j.name = `hibrida_junta_${p.id}`;
      j.position.copy(rig.joints[p.id].position);
      j.quaternion.copy(rig.joints[p.id].quaternion);
      j.userData.rest = j.rotation.clone();
      parentNode.add(j);
      pivots.push(j);
      made[p.id] = j;
      const m = new THREE.Mesh(adapt(geo, tint, false), material);
      m.castShadow = true;
      m.position.copy(mesh.position);
      m.quaternion.copy(mesh.quaternion);
      j.add(m);
      added.push(m);
      // cauda balança; asas e penas batem devagar
      const id = p.id;
      const k = pivots.length;
      if (id.startsWith('cauda')) anims.push((t) => (j.rotation.y = j.userData.rest.y + Math.sin(t * 2.2 - k * 0.6) * 0.16));
      else if (/asa|pena|crina|juba/.test(id)) anims.push((t) => (j.rotation.z = j.userData.rest.z + Math.sin(t * 2.6) * 0.08 * (p.pivot[0] >= 0 ? 1 : -1)));
    }
  }
  let visible = true;
  return {
    rig,
    setVisible(v) {
      visible = v;
      added.forEach((m) => (m.visible = v));
      pivots.forEach((o) => (o.visible = v));
      hidden.forEach((s) => (s.visible = !v));
    },
    update(t) {
      if (visible) for (const a of anims) a(t);
    },
    dispose() {
      hidden.forEach((s) => (s.visible = true));
      added.forEach((m) => {
        m.removeFromParent();
        m.geometry.dispose();
      });
      pivots.forEach((o) => o.removeFromParent());
    },
  };
}
