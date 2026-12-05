// Lutador montado por RECEITA: físico + cores + uma peça por encaixe + extras.
//   const f = buildFighter({ physique: 'forte', look: { hair: '#b3262f' }, parts: { cabelo: 'cabelo_chamas' } });
//   f.setPart('maos', 'faixas');  f.addExtra('chifres_besta');  f.setPose('guarda');
// A receita é um objeto simples (cabe no salvo e no multijogador). Trocar uma peça refaz só aquele
// encaixe; texturas e geometrias vêm do cache de parts.js.

import * as THREE from 'three';
import { BONES, BONE_IDS, dimsFor, skeletonFor, socketsFor } from './rig.js';
import { SLOTS, getPart, instantiatePart, removePart, faceMaterial } from './parts.js';
import { POSES } from './poses.js';
import { damp } from '../core/math.js';
import { styleOf } from './styles.js';
import './parts/base.js';
import './parts/hair.js';
import './parts/fruits.js';

export const DEFAULT_RECIPE = {
  physique: 'atletico',
  style: 'pixel',
  look: {
    skin: '#e9a76c',
    hair: '#d8c8ee',
    eyes: '#c8601c',
    cloth: '#2a2a35',
    trim: '#d9d3e6',
    outline: true,
    outlineColor: '#1a1424',
    outlineWidth: 0.013,
  },
  parts: {
    cabeca: 'cabeca_base',
    cabelo: 'cabelo_volumoso',
    tronco: 'tronco_definido',
    bracos: 'bracos_base',
    maos: 'punhos',
    quadril: 'short',
    pernas: 'pernas_short',
    pes: 'descalco',
  },
  extras: [],
};

export function normalizeRecipe(r = {}) {
  return {
    physique: r.physique ?? DEFAULT_RECIPE.physique,
    style: r.style ?? DEFAULT_RECIPE.style,
    look: { ...DEFAULT_RECIPE.look, ...(r.look ?? {}) },
    parts: { ...DEFAULT_RECIPE.parts, ...(r.parts ?? {}) },
    extras: [...new Set(r.extras ?? [])],
    ...(r.form ? { form: r.form } : {}),
  };
}

export function buildFighter(input = {}) {
  let recipe = normalizeRecipe(input);
  const root = new THREE.Group();
  root.name = 'Lutador';
  const body = { root, bones: {}, sockets: {}, dims: null, look: recipe.look, state: { pose: 'base', expr: 'neutro', time: 0, blink: 0, blinkIn: 2.5, idle: true } };
  const slots = new Map(); // encaixe → instância
  const extras = new Map(); // id → instância

  // ---------------------------------------------------------------- esqueleto
  function buildBones() {
    for (const b of Object.values(body.bones)) b.parent?.remove(b);
    body.bones = {};
    body.style = styleOf(recipe.style);
    body.dims = dimsFor(recipe.physique, body.style.body);
    const pv = skeletonFor(body.dims);
    for (const [id, parent] of BONES) {
      const g = new THREE.Group();
      g.name = id;
      g.position.fromArray(pv[id]);
      (parent ? body.bones[parent] : root).add(g);
      body.bones[id] = g;
    }
    body.restY = pv.quadril[1];
    body.sockets = {};
    for (const [name, [bone, pos]] of Object.entries(socketsFor(body.dims))) {
      const o = new THREE.Object3D();
      o.name = name;
      o.position.fromArray(pos);
      body.bones[bone].add(o);
      body.sockets[name] = o;
    }
  }

  const hidden = () => new Set([...slots.values(), ...extras.values()].flatMap((i) => i.part.hides ?? []));

  function mountSlot(slot) {
    if (slots.has(slot)) removePart(slots.get(slot));
    slots.delete(slot);
    const id = recipe.parts[slot];
    if (!id || hidden().has(slot)) return;
    const part = getPart(id);
    if (!part) throw new Error(`peça desconhecida: ${id}`);
    if (part.slot !== slot) throw new Error(`peça ${id} é do encaixe ${part.slot}, não ${slot}`);
    slots.set(slot, instantiatePart(part, body));
  }
  function mountExtra(id) {
    const part = getPart(id);
    if (!part) throw new Error(`peça desconhecida: ${id}`);
    extras.set(id, instantiatePart(part, body));
  }
  function mountAll() {
    for (const i of [...slots.values(), ...extras.values()]) removePart(i);
    slots.clear();
    extras.clear();
    body.look = recipe.look;
    // primeiro quem esconde outros encaixes
    const order = [...SLOTS].sort((a, b) => (getPart(recipe.parts[b])?.hides ? 1 : 0) - (getPart(recipe.parts[a])?.hides ? 1 : 0));
    for (const slot of order) mountSlot(slot);
    for (const id of recipe.extras) mountExtra(id);
    applyExpression();
  }

  // ---------------------------------------------------------------- troca de peças e aparência
  function setPart(slot, id) {
    recipe.parts[slot] = id;
    const before = hidden();
    mountSlot(slot);
    const after = hidden();
    // encaixes escondidos/revelados pela troca
    for (const s of SLOTS) if (s !== slot && before.has(s) !== after.has(s)) mountSlot(s);
    applyExpression();
  }
  function addExtra(id) {
    if (recipe.extras.includes(id)) return;
    recipe.extras.push(id);
    mountExtra(id);
  }
  function removeExtra(id) {
    recipe.extras = recipe.extras.filter((e) => e !== id);
    if (extras.has(id)) removePart(extras.get(id));
    extras.delete(id);
  }
  function setLook(changes) {
    recipe.look = { ...recipe.look, ...changes };
    mountAll();
  }
  function setPhysique(name) {
    recipe.physique = name;
    buildBones();
    mountAll();
    applyPose();
  }
  function setRecipe(next) {
    const n = normalizeRecipe(next);
    const physChanged = n.physique !== recipe.physique || n.style !== recipe.style;
    recipe = n;
    if (physChanged) buildBones();
    mountAll();
    applyPose();
  }

  // ---------------------------------------------------------------- expressão (troca a textura do rosto)
  function applyExpression() {
    const st = body.state;
    const expr = st.blink > 0 && st.expr !== 'grito' ? 'piscar' : st.expr;
    for (const inst of slots.values()) for (const f of inst.faces) {
      f.mesh.material[f.index] = faceMaterial('rosto', f.fw, f.fh, recipe.look, { expr, tone: f.tone, front: f.front, style: body.style });
    }
  }
  function setExpression(expr) {
    body.state.expr = expr;
    applyExpression();
  }

  // ---------------------------------------------------------------- poses
  const current = {};
  const target = {};
  for (const id of [...BONE_IDS, 'raiz']) {
    current[id] = [0, 0, 0];
    target[id] = [0, 0, 0];
  }
  function setPose(name, { instant = false } = {}) {
    const pose = typeof name === 'string' ? POSES[name] : name;
    if (!pose) return;
    if (typeof name === 'string') body.state.pose = name;
    for (const id of [...BONE_IDS, 'raiz']) target[id] = [...(pose[id] ?? [0, 0, 0])];
    if (instant) for (const id of [...BONE_IDS, 'raiz']) current[id] = [...target[id]];
    applyPose();
  }
  function applyPose(breath = 0, bob = 0) {
    const B = body.bones;
    for (const id of BONE_IDS) B[id].rotation.set(...current[id]);
    B.peito.rotation.x += breath * 0.02;
    B.braco_D.rotation.z -= breath * 0.03;
    B.braco_E.rotation.z += breath * 0.03;
    B.peito.scale.set(1 + breath * 0.012, 1 + breath * 0.008, 1 + breath * 0.02);
    B.quadril.position.set(current.raiz[0], body.restY + current.raiz[1] + bob, current.raiz[2]);
    // juntas de preenchimento giram metade da dobra
    for (const inst of [...slots.values(), ...extras.values()]) for (const b of inst.bends) {
      const r = B[b.bone].rotation;
      b.holder.rotation.set(-r.x / 2, -r.y / 2, -r.z / 2);
    }
  }
  function update(dt, rate = 14) {
    const st = body.state;
    st.time += dt;
    const k = damp(rate, dt);
    for (const id of [...BONE_IDS, 'raiz']) for (let i = 0; i < 3; i++) current[id][i] += (target[id][i] - current[id][i]) * k;
    st.blinkIn -= dt;
    if (st.blink > 0) {
      st.blink -= dt;
      if (st.blink <= 0) applyExpression();
    } else if (st.blinkIn <= 0) {
      st.blink = 0.12;
      st.blinkIn = 2.2 + ((Math.sin(st.time * 7.3) + 1) / 2) * 2.6;
      applyExpression();
    }
    const breath = st.idle ? Math.sin(st.time * 2.4) : 0;
    const bob = st.idle && st.pose === 'guarda' ? Math.sin(st.time * 4.2) * 0.018 : 0;
    applyPose(breath, bob);
    for (const inst of [...slots.values(), ...extras.values()]) inst.part.update?.(inst, st.time, body);
  }

  // posição de um socket no mundo (para efeitos)
  const tmp = new THREE.Vector3();
  function socketWorld(name, out = new THREE.Vector3()) {
    const s = body.sockets[name];
    if (!s) return null;
    root.updateMatrixWorld(true);
    return out.copy(s.getWorldPosition(tmp));
  }

  function dispose() {
    for (const i of [...slots.values(), ...extras.values()]) removePart(i);
    slots.clear();
    extras.clear();
    root.parent?.remove(root);
  }

  buildBones();
  mountAll();
  setPose('base', { instant: true });

  return Object.assign(body, {
    get recipe() {
      return normalizeRecipe(recipe);
    },
    slots,
    extras,
    setPart,
    addExtra,
    removeExtra,
    setLook,
    setPhysique,
    setRecipe,
    setPose,
    setExpression,
    update,
    socketWorld,
    dispose,
  });
}
