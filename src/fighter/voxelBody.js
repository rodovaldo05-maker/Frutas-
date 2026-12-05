// Corpo base do jogo de luta: o "viajante voxel" do FRUTO Laboratório Voxel, Edição 18
// (Corpo_Base_Voxel_Animado.glb, detalhe alto). 17 segmentos rígidos, cada um em seu osso,
// pontos de emissão (palma, punho, apoio, peito, boca, pegada) e ~150 clipes de animação.
// Y vertical, +Z é a frente. Altura original ~3,5 unidades.
//
// Melhorias para a luta (sem mudar o modelo nem as animações):
//   - contorno escuro (casco com normais suavizadas) e brilho de borda na silhueta;
//   - físicos: alargam tronco, ombros, braços, punhos e pernas só em largura/profundidade
//     (as animações giram os ossos; os ombros se afastam junto com o tronco);
//   - cores por região (pele, cabelo, camisa, colete, calça, botas), trocadas por cor exata.
// Por partes: setSegment troca um segmento por outra malha; attach prende peças em ossos/pontos.

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import glbUrl from '../assets/fighter/corpo_base_voxel.glb?url';
import { fightClips, FIGHT_ANIM_LIST } from './fightAnims.js';

export const SEGMENTS = [
  'cintura', 'tronco', 'cabeca',
  'ombro_E', 'braco_E', 'antebraco_E', 'mao_E', 'ombro_D', 'braco_D', 'antebraco_D', 'mao_D',
  'coxa_E', 'canela_E', 'pe_E', 'coxa_D', 'canela_D', 'pe_D',
];
export const SOCKETS = ['palma_D', 'palma_E', 'punho_D', 'punho_E', 'apoio_D', 'apoio_E', 'peito', 'boca', 'pegada'];

// clipes da luta (feitos em fightAnims.js por poses-chave e cinemática inversa)
export const FIGHT_CLIPS = FIGHT_ANIM_LIST;

// ---------------------------------------------------------------- físicos
// fatores de largura/profundidade por grupo de segmentos; `ombros` afasta os ombros do centro
const BUILD_GROUPS = {
  tronco: ['tronco'], cintura: ['cintura'], ombro: ['ombro_E', 'ombro_D'], braco: ['braco_E', 'braco_D'],
  antebraco: ['antebraco_E', 'antebraco_D'], mao: ['mao_E', 'mao_D'], coxa: ['coxa_E', 'coxa_D'], canela: ['canela_E', 'canela_D'],
};
export const BUILDS = {
  viajante: { nome: 'Viajante', f: {} },
  atleta: { nome: 'Atleta', f: { tronco: 1.1, ombro: 1.12, braco: 1.12, antebraco: 1.14, mao: 1.12, coxa: 1.06, canela: 1.04, cintura: 0.98 }, ombros: 1.08 },
  lutador: { nome: 'Lutador', f: { tronco: 1.18, ombro: 1.22, braco: 1.24, antebraco: 1.3, mao: 1.24, coxa: 1.12, canela: 1.08, cintura: 1.02 }, ombros: 1.15 },
  colosso: { nome: 'Colosso', f: { tronco: 1.32, ombro: 1.38, braco: 1.4, antebraco: 1.46, mao: 1.36, coxa: 1.24, canela: 1.18, cintura: 1.16 }, ombros: 1.27 },
  agil: { nome: 'Ágil', f: { tronco: 0.94, ombro: 0.94, braco: 0.92, antebraco: 0.94, mao: 0.98, coxa: 0.94, canela: 0.94, cintura: 0.92 }, ombros: 0.95 },
};

// ---------------------------------------------------------------- cores por região
// cores originais do arquivo (lineares) agrupadas por região; a troca preserva os tons relativos
const REGIONS = {
  pele: [[0.62, 0.28, 0.15], [0.7, 0.33, 0.16]],
  cabelo: [[0.03, 0.02, 0.04], [0.02, 0.02, 0.04]],
  camisa: [[0.02, 0.18, 0.18], [0.09, 0.37, 0.32], [0.02, 0.06, 0.09]],
  colete: [[0.88, 0.75, 0.5]],
  calca: [[0.04, 0.07, 0.1]],
  botas: [[0.09, 0.05, 0.04]],
  olhos: [[0.45, 0.18, 0.03]],
};
export const COLOR_OPTIONS = {
  pele: ['#c98a5a', '#f0c49a', '#e0a878', '#a66a42', '#6e4228'],
  cabelo: ['#241c26', '#e8e6f0', '#b3262f', '#e7b53c', '#3a6be0', '#d8c8ee'],
  camisa: ['#1f6e66', '#a3222e', '#26285a', '#c98a1a', '#3d7a2c', '#5a2a7a'],
  calca: ['#1a2633', '#2a2a2e', '#5a4632', '#e6e0d0', '#3a1a1a'],
};
// cor do arquivo usada como referência de cada região (a mais clara do grupo)
const REF = { pele: [0.7, 0.33, 0.16], cabelo: [0.03, 0.02, 0.04], camisa: [0.09, 0.37, 0.32], colete: [0.88, 0.75, 0.5], calca: [0.04, 0.07, 0.1], botas: [0.09, 0.05, 0.04], olhos: [0.45, 0.18, 0.03] };

let loading = null;
export function loadBase() {
  if (!loading) loading = new GLTFLoader().loadAsync(glbUrl);
  return loading;
}

const near = (a, b) => Math.abs(a[0] - b[0]) < 0.012 && Math.abs(a[1] - b[1]) < 0.012 && Math.abs(a[2] - b[2]) < 0.012;
// regiões que só valem em certos segmentos (o preto do cabelo também aparece nas solas)
const REGION_SEGMENTS = { cabelo: ['cabeca'], olhos: ['cabeca'] };
function regionOf(c, seg) {
  for (const [name, list] of Object.entries(REGIONS)) {
    if (REGION_SEGMENTS[name] && !REGION_SEGMENTS[name].includes(seg)) continue;
    if (list.some((r) => near(c, r))) return name;
  }
  return null;
}
// recolore as cores de vértice das regiões pedidas ({ pele: '#hex', ... })
function recolor(mesh, colors, seg) {
  const src = mesh.userData.geoFile ?? mesh.geometry;
  mesh.userData.geoFile = src;
  const col = src.attributes.color;
  if (!col || !Object.keys(colors).length) {
    if (mesh.geometry !== src) mesh.geometry.dispose();
    mesh.geometry = src;
    return;
  }
  const g = src.clone();
  const c = g.attributes.color;
  const target = {};
  for (const [k, hex] of Object.entries(colors)) target[k] = new THREE.Color(hex); // já em linear
  const v = [0, 0, 0];
  for (let i = 0; i < c.count; i++) {
    v[0] = c.getX(i);
    v[1] = c.getY(i);
    v[2] = c.getZ(i);
    const reg = regionOf(v, seg);
    if (!reg || !target[reg]) continue;
    const ref = REF[reg];
    const lum = (v[0] + v[1] + v[2] + 0.02) / (ref[0] + ref[1] + ref[2] + 0.02);
    const t = target[reg];
    c.setXYZ(i, Math.min(1, t.r * lum), Math.min(1, t.g * lum), Math.min(1, t.b * lum));
  }
  c.needsUpdate = true;
  if (mesh.geometry !== src) mesh.geometry.dispose();
  mesh.geometry = g;
}

// ---------------------------------------------------------------- contorno e brilho de borda
const hullCache = new WeakMap();
function hullGeometry(geo) {
  if (hullCache.has(geo)) return hullCache.get(geo);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', geo.attributes.position.clone());
  if (geo.index) g.setIndex(geo.index.clone());
  const merged = mergeVertices(g, 1e-4);
  merged.computeVertexNormals();
  hullCache.set(geo, merged);
  return merged;
}
const outlineMats = new Map();
function outlineMaterial(color, width) {
  const key = `${color}|${width}`;
  if (outlineMats.has(key)) return outlineMats.get(key);
  const m = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position + normal * ${width.toFixed(4)};`);
  };
  m.customProgramCacheKey = () => `contorno${width}`;
  outlineMats.set(key, m);
  return m;
}
function addRim(material, color = '#bcd6ff', power = 2.8, strength = 0.28) {
  material.onBeforeCompile = (sh) => {
    sh.uniforms.uRim = { value: new THREE.Color(color).multiplyScalar(strength) };
    sh.fragmentShader = sh.fragmentShader
      .replace('void main() {', 'uniform vec3 uRim;\nvoid main() {')
      .replace('#include <opaque_fragment>', `outgoingLight += uRim * pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), ${power.toFixed(2)});\n#include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => `borda${color}${power}${strength}`;
}

// ---------------------------------------------------------------- lutador
export async function createFighter({ build = 'viajante', colors = {}, scale = 0.66, outline = true, rim = true } = {}) {
  const gltf = await loadBase();
  const scene = gltf.scene.clone(true);
  const root = new THREE.Group();
  root.name = 'Lutador';
  scene.scale.setScalar(scale);
  root.add(scene);

  const bones = {};
  const segments = {};
  const sockets = {};
  scene.traverse((o) => {
    if (SEGMENTS.includes(o.name)) bones[o.name] = o;
    if (o.name.endsWith('_bloco') && o.isMesh) segments[o.name.replace('_bloco', '')] = o;
    if (SOCKETS.includes(o.name)) sockets[o.name] = o;
  });
  for (const [id, m] of Object.entries(segments)) {
    m.castShadow = true;
    m.receiveShadow = true;
    m.material = m.material.clone();
    if (rim) addRim(m.material);
    recolor(m, colors, id);
  }

  // físico: largura/profundidade dos segmentos e afastamento dos ombros
  const B = BUILDS[build] ?? BUILDS.viajante;
  for (const [group, ids] of Object.entries(BUILD_GROUPS)) {
    const f = B.f[group] ?? 1;
    for (const id of ids) segments[id]?.scale.set(f, group === 'mao' ? f : 1, f);
  }
  for (const id of ['ombro_E', 'ombro_D']) bones[id].position.x *= B.ombros ?? 1;

  // contorno: filho de cada segmento (acompanha escala e animação)
  if (outline) {
    for (const m of Object.values(segments)) {
      const o = new THREE.Mesh(hullGeometry(m.geometry), outlineMaterial('#140f1c', 0.028));
      o.name = 'contorno';
      m.add(o);
    }
  }

  // animação
  const mixer = new THREE.AnimationMixer(scene);
  const clips = new Map(gltf.animations.map((c) => [c.name, c]));
  for (const c of fightClips(gltf)) clips.set(c.name, c);
  let current = null;
  function play(name, { loop = true, fade = 0.18, speed = 1 } = {}) {
    const clip = clips.get(name);
    if (!clip) return null;
    const action = mixer.clipAction(clip);
    action.reset();
    action.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity);
    action.clampWhenFinished = !loop;
    action.timeScale = speed;
    if (current && current !== action) current.crossFadeTo(action, fade, false);
    action.play();
    current = action;
    return action;
  }

  // troca um segmento por outra malha (peça nova) mantendo osso e animação
  function setSegment(id, mesh) {
    const old = segments[id];
    if (!old) throw new Error(`segmento desconhecido: ${id}`);
    old.visible = !mesh;
    if (old.userData.replacement) old.parent.remove(old.userData.replacement);
    old.userData.replacement = mesh ?? null;
    if (mesh) {
      mesh.position.copy(old.position);
      mesh.quaternion.copy(old.quaternion);
      old.parent.add(mesh);
    }
  }
  // prende uma peça extra num osso ou ponto de emissão (chifres, cauda, aura…)
  function attach(where, object) {
    const parent = sockets[where] ?? bones[where];
    if (!parent) throw new Error(`osso ou ponto desconhecido: ${where}`);
    parent.add(object);
    return object;
  }

  return {
    root,
    scene,
    bones,
    segments,
    sockets,
    build,
    clips: [...clips.keys()],
    duration: (name) => clips.get(name)?.duration ?? 0,
    get current() {
      return current;
    },
    colors: { ...colors },
    // pinta o corpo de novo a partir das cores do arquivo (customização + cores da forma)
    paint(next) {
      for (const [id, m] of Object.entries(segments)) recolor(m, next ?? {}, id);
    },
    mixer,
    play,
    setSegment,
    attach,
    update: (dt) => mixer.update(dt),
    dispose() {
      mixer.stopAllAction();
      root.parent?.remove(root);
    },
  };
}
