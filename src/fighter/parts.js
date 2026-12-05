// Catálogo de PEÇAS do corpo. Uma peça ocupa um ENCAIXE (slot) e descreve blocos presos aos ossos.
// Trocar cabelo, roupa, mãos ou pôr chifres de fruta = escolher outra peça para o encaixe; nada
// do resto do corpo é refeito. Texturas, materiais e geometrias ficam em cache e são divididos
// entre todos os lutadores com a mesma aparência (custo baixo ao adicionar coisas).
//
// definePart({
//   id, slot, nome,
//   sided: true,                   // blocos(d, lado) é chamado para D (sx=-1) e E (sx=+1)
//   blocks(d, { s, sx }) => [{ bone, size, at, paint, tone, bend, outline, chamfer }],
//   mesh(ctx) => [{ bone | socket, object }],   // peças livres (cabelo, chifres, asas)
//   update(nodes, time, body),     // animação própria (cauda balançando)
//   hides: ['maos'],               // encaixes que esta peça esconde (asas no lugar dos braços)
// })
// paint: nome do pintor para todas as faces, ou { all, px, nx, py, ny, pz, nz }
// tone: 'skin' | 'cloth' | 'trim' | 'hair' | '#hex' (cor de fundo da textura)
// bend: bloco de junta que gira metade da dobra do osso (cobre cotovelo e joelho)

import * as THREE from 'three';
import { paintFace } from './pixelSkin.js';

export const SLOTS = ['cabeca', 'cabelo', 'tronco', 'bracos', 'maos', 'quadril', 'pernas', 'pes'];
const PARTS = new Map();

export function definePart(def) {
  if (!def?.id || !def.slot) throw new Error('peça sem id ou encaixe');
  if (!def.blocks && !def.mesh) throw new Error(`peça ${def.id} sem blocos nem malha`);
  PARTS.set(def.id, { nome: def.id, ...def });
  return def;
}
export const getPart = (id) => PARTS.get(id) ?? null;
export const partsForSlot = (slot) => [...PARTS.values()].filter((p) => p.slot === slot);
export const allParts = () => [...PARTS.values()];

// ---------------------------------------------------------------- geometria chanfrada (com cache)
const geoCache = new Map();
export function chamferBox(w, h, d, r) {
  const key = `${w.toFixed(4)}|${h.toFixed(4)}|${d.toFixed(4)}|${r.toFixed(4)}`;
  if (geoCache.has(key)) return geoCache.get(key);
  let g;
  if (r <= 0) g = new THREE.BoxGeometry(w, h, d);
  else {
    g = new THREE.BoxGeometry(w, h, d, 3, 3, 3);
    const half = [w / 2, h / 2, d / 2];
    const pos = g.attributes.position;
    const uv = g.attributes.uv;
    const eps = 1e-5;
    // linhas internas da grade passam para perto da borda; UV acompanha
    for (let i = 0; i < pos.count; i++) {
      const p = [pos.getX(i), pos.getY(i), pos.getZ(i)];
      let extremes = 0;
      for (let a = 0; a < 3; a++) {
        if (Math.abs(Math.abs(p[a]) - half[a]) < eps) extremes++;
        else if (Math.abs(p[a]) > eps) p[a] = Math.sign(p[a]) * (half[a] - r);
      }
      if (extremes >= 2) for (let a = 0; a < 3; a++) if (Math.abs(Math.abs(p[a]) - half[a]) < eps) p[a] = Math.sign(p[a]) * (half[a] - r / 2);
      pos.setXYZ(i, p[0], p[1], p[2]);
    }
    // UV: 1/3 e 2/3 viram r/tamanho e 1 - r/tamanho (eixo u e v de cada face)
    const faceAxes = [[2, 1], [2, 1], [0, 2], [0, 2], [0, 1], [0, 1]];
    const size = [w, h, d];
    for (const [gi, grp] of g.groups.entries()) {
      const [ua, va] = faceAxes[gi];
      const idx = g.index.array;
      const seen = new Set();
      for (let k = grp.start; k < grp.start + grp.count; k++) {
        const i = idx[k];
        if (seen.has(i)) continue;
        seen.add(i);
        const fix = (v, s) => (Math.abs(v - 1 / 3) < 1e-4 ? r / s : Math.abs(v - 2 / 3) < 1e-4 ? 1 - r / s : v);
        uv.setXY(i, fix(uv.getX(i), size[ua]), fix(uv.getY(i), size[va]));
      }
    }
    g.computeVertexNormals();
  }
  g.computeBoundingSphere();
  geoCache.set(key, g);
  return g;
}

// ---------------------------------------------------------------- texturas e materiais (com cache)
const FACES = [['px', 'left'], ['nx', 'right'], ['py', null], ['ny', null], ['pz', null], ['nz', null]];
const faceDims = (key, [w, h, d]) => (key === 'px' || key === 'nx' ? [d, h] : key === 'py' || key === 'ny' ? [w, d] : [w, h]);
const texCache = new Map();
const matCache = new Map();
let textured = true;
export const setTextured = (on) => (textured = on);

const hash = (s) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};
export function toneColor(tone, look) {
  if (!tone || tone === 'skin') return look.skin;
  if (tone === 'cloth' || tone === 'trim' || tone === 'hair' || tone === 'eyes') return look[tone];
  return tone;
}
function lookKey(look) {
  return `${look.skin}|${look.hair}|${look.eyes}|${look.cloth}|${look.trim}`;
}

export function makeMaterial(kind, opts) {
  if (kind === 'cel') {
    const { flatShading, ...rest } = opts;
    void flatShading;
    return new THREE.MeshToonMaterial({ ...rest, gradientMap: celRamp() });
  }
  if (kind === 'vinil') return new THREE.MeshPhysicalMaterial({ ...opts, roughness: 0.38, clearcoat: 0.7, clearcoatRoughness: 0.25 });
  return new THREE.MeshStandardMaterial({ roughness: 0.88, ...opts });
}
let ramp = null;
function celRamp() {
  if (ramp) return ramp;
  ramp = new THREE.DataTexture(new Uint8Array([90, 90, 90, 255, 175, 175, 175, 255, 255, 255, 255, 255]), 3, 1);
  ramp.minFilter = ramp.magFilter = THREE.NearestFilter;
  ramp.needsUpdate = true;
  return ramp;
}

export function faceMaterial(painter, w, h, look, { front = null, tone = 'skin', expr = 'neutro', style = {} } = {}) {
  const sk = `${style.px}|${style.grain}|${style.rim}|${style.filter}|${style.voxel}|${style.material}`;
  const key = `${painter}|${w.toFixed(3)}x${h.toFixed(3)}|${lookKey(look)}|${front}|${tone}|${painter === 'rosto' ? expr : ''}|${sk}`;
  if (matCache.has(key)) return matCache.get(key);
  let mat;
  if (!textured || typeof document === 'undefined') {
    mat = makeMaterial(style.material, { color: toneColor(tone, look) });
  } else {
    if (!texCache.has(key)) {
      const px = paintFace(painter, w, h, { ...look, front, expr }, hash(key), toneColor(tone, look), style);
      const tex = new THREE.CanvasTexture(px.toCanvas());
      const smooth = style.filter === 'linear';
      tex.magFilter = smooth ? THREE.LinearFilter : THREE.NearestFilter;
      tex.minFilter = smooth ? THREE.LinearFilter : THREE.NearestFilter;
      tex.generateMipmaps = false;
      tex.colorSpace = THREE.SRGBColorSpace;
      texCache.set(key, tex);
    }
    mat = makeMaterial(style.material, { map: texCache.get(key) });
  }
  mat.userData.painter = painter;
  mat.userData.key = key;
  matCache.set(key, mat);
  return mat;
}

const outlineCache = new Map();
export function outlineMaterial(color) {
  if (!outlineCache.has(color)) outlineCache.set(color, new THREE.MeshBasicMaterial({ color, side: THREE.BackSide }));
  return outlineCache.get(color);
}

export function clearPartCache() {
  for (const t of texCache.values()) t.dispose();
  for (const m of matCache.values()) m.dispose();
  for (const g of geoCache.values()) g.dispose();
  texCache.clear();
  matCache.clear();
  geoCache.clear();
}
export const cacheStats = () => ({ texturas: texCache.size, materiais: matCache.size, geometrias: geoCache.size });

// ---------------------------------------------------------------- montar uma peça
// Devolve { nodes: [{ parent, object }], bends: [{ bone, holder }], faces: [material de rosto] }
export function instantiatePart(part, body) {
  const { dims, look, bones, sockets } = body;
  const style = body.style ?? {};
  const out = { part, nodes: [], bends: [], faces: [] };
  const OUT = style.outline ?? look.outlineWidth ?? 0.013;
  const outline = look.outline && OUT > 0 ? outlineMaterial(look.outlineColor) : null;
  const sides = part.sided ? [['D', -1], ['E', 1]] : [[null, 0]];
  for (const [s, sx] of sides) {
    const list = part.blocks ? part.blocks(dims, { s, sx, look }) : [];
    for (const b of list) {
      const bone = bones[b.bone];
      if (!bone) throw new Error(`peça ${part.id}: osso ${b.bone} não existe`);
      const cf = style.chamfer ?? 0.13;
      const r = b.chamfer ?? Math.min(cf > 0.3 ? 0.12 : 0.034 * (cf / 0.13), Math.min(...b.size) * cf);
      const geo = chamferBox(...b.size, r);
      const paint = typeof b.paint === 'string' ? { all: b.paint } : b.paint ?? {};
      const mats = FACES.map(([k, front]) => {
        const painter = paint[k] ?? paint.all ?? 'pele';
        const [fw, fh] = faceDims(k, b.size);
        const m = faceMaterial(painter, fw, fh, look, { front, tone: b.tone, expr: body.state?.expr, style });
        if (painter === 'rosto') out.faces.push({ mesh: null, index: FACES.findIndex((f) => f[0] === k), fw, fh, tone: b.tone, front });
        return m;
      });
      const mesh = new THREE.Mesh(geo, mats);
      mesh.name = `${part.id}:${b.bone}`;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      for (const f of out.faces) if (!f.mesh) f.mesh = mesh;
      let holder = mesh;
      if (b.bend) {
        holder = new THREE.Group();
        holder.add(mesh);
        out.bends.push({ bone: b.bone, holder });
      }
      mesh.position.fromArray(b.at ?? [0, 0, 0]);
      if (b.rot) mesh.rotation.set(...b.rot);
      if (outline && b.outline !== false) {
        const o = new THREE.Mesh(geo, outline);
        o.name = 'contorno';
        o.position.copy(mesh.position);
        o.rotation.copy(mesh.rotation);
        o.scale.set(1 + (2 * OUT) / b.size[0], 1 + (2 * OUT) / b.size[1], 1 + (2 * OUT) / b.size[2]);
        holder === mesh ? bone.add(o) : holder.add(o);
        out.nodes.push({ parent: holder === mesh ? bone : holder, object: o });
      }
      bone.add(holder);
      out.nodes.push({ parent: bone, object: holder });
    }
  }
  if (part.mesh) {
    for (const item of part.mesh({ dims, look, outline, outlineWidth: OUT, body, style })) {
      const parent = item.socket ? sockets[item.socket] : bones[item.bone];
      if (!parent) throw new Error(`peça ${part.id}: ${item.socket ? 'socket' : 'osso'} ${item.socket ?? item.bone} não existe`);
      parent.add(item.object);
      out.nodes.push({ parent, object: item.object });
    }
  }
  return out;
}

export function removePart(inst) {
  for (const n of inst.nodes) n.parent.remove(n.object);
}
