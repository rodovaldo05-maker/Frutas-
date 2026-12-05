// Corpo base do jogo de luta: o "viajante voxel" do FRUTO Laboratório Voxel, Edição 18
// (Corpo_Base_Voxel_Animado.glb, versão celular). 17 segmentos rígidos, cada um em seu osso,
// pontos de emissão (palma, punho, apoio, peito, boca, pegada) e ~150 clipes de animação.
// Y vertical, +Z é a frente. Altura original ~3,5 unidades.
//
// Por partes: cada segmento (cabeca, tronco, cintura, ombro/braco/antebraco/mao, coxa/canela/pe
// de cada lado) pode ser trocado por outra malha (setSegment) e peças extras podem ser presas nos
// ossos ou nos pontos de emissão (attach). As cores trocam por paleta sem refazer o modelo.

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import glbUrl from '../assets/fighter/corpo_base_voxel.glb?url';

export const SEGMENTS = [
  'cintura', 'tronco', 'cabeca',
  'ombro_E', 'braco_E', 'antebraco_E', 'mao_E', 'ombro_D', 'braco_D', 'antebraco_D', 'mao_D',
  'coxa_E', 'canela_E', 'pe_E', 'coxa_D', 'canela_D', 'pe_D',
];
export const SOCKETS = ['palma_D', 'palma_E', 'punho_D', 'punho_E', 'apoio_D', 'apoio_E', 'peito', 'boca', 'pegada'];

// clipes úteis para a luta (os nomes vêm do arquivo)
export const FIGHT_CLIPS = [
  'Guarda em repouso', 'Andar', 'Correr', 'Salto', 'Jab', 'Direto', 'Gancho',
  'Pistão curto', 'Pistão cruzado', 'Martelo de pistão', 'Esquiva · Frente', 'Esquiva · Trás',
  'Esquiva · Deslize horizontal', 'Comer a fruta', 'Forma Híbrida', 'Morte · queda',
];

// Paletas: troca as cores do traje (cor original → cor nova). Cores originais lidas do arquivo.
export const PALETTES = {
  viajante: null,
  carmesim: { hue: [[0.42, 0.56, 0.99]], sat: 1.05 }, // verde-azulado do traje → vermelho
  noturno: { hue: [[0.42, 0.56, 0.72]], sat: 0.9 },
  dourado: { hue: [[0.42, 0.56, 0.12]], sat: 1.1 },
};

let loading = null;
export function loadBase() {
  if (!loading) loading = new GLTFLoader().loadAsync(glbUrl);
  return loading;
}

const tmpColor = new THREE.Color();
// recolore as cores de vértice cuja matiz cai nas faixas da paleta
function recolor(mesh, palette) {
  const g = mesh.geometry.clone();
  const col = g.attributes.color;
  if (!col) return;
  const hsl = { h: 0, s: 0, l: 0 };
  for (let i = 0; i < col.count; i++) {
    tmpColor.setRGB(col.getX(i), col.getY(i), col.getZ(i));
    tmpColor.getHSL(hsl);
    for (const [from, to, target] of palette.hue) {
      if (hsl.s > 0.12 && hsl.h >= from && hsl.h <= to) {
        tmpColor.setHSL(target, Math.min(1, hsl.s * (palette.sat ?? 1)), hsl.l);
        col.setXYZ(i, tmpColor.r, tmpColor.g, tmpColor.b);
      }
    }
  }
  col.needsUpdate = true;
  mesh.geometry = g;
}

export async function createFighter({ palette = 'viajante', scale = 0.66 } = {}) {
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
    if (o.name.endsWith('_bloco') && o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
      o.material = o.material.clone();
      segments[o.name.replace('_bloco', '')] = o;
    }
    if (SOCKETS.includes(o.name)) sockets[o.name] = o;
  });
  const pal = PALETTES[palette];
  if (pal) for (const m of Object.values(segments)) recolor(m, pal);

  // animação
  const mixer = new THREE.AnimationMixer(scene);
  const clips = new Map(gltf.animations.map((c) => [c.name, c]));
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
    clips: [...clips.keys()],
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
