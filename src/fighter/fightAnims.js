// Animações próprias do jogo de luta, feitas por poses-chave e "assadas" em clipes do three.js
// (AnimationClip), tocados pelo mesmo mixer dos clipes do arquivo.
//
// Cada pose descreve a intenção, não os ângulos de cada osso:
//   hip  — deslocamento do quadril [x, y, z] (y negativo = agachar)
//   hr/sp/hd — giro do quadril, do tronco e da cabeça [inclinação, giro, tombo]
//   look — 1 = a cabeça procura o oponente (+Z), 0 = segue o tronco
//   aL/aR — alvo do punho (pulso): { t:[x,y,z], s:'b' (preso ao tronco) | 'r' (no espaço do lutador), p: cotovelo }
//   fL/fR — tornozelo no chão: { x, z, y (altura), yaw, pitch (calcanhar/ponta), f (1 = pé acompanha a canela) }
//   kL/kR — empurra o joelho para um lado; spin — giro do corpo inteiro; tr — tremor
// Braços e pernas são resolvidos por cinemática inversa de dois ossos: o soco chega no alvo,
// o pé fica plantado no chão, o joelho aponta para a ponta do pé.
// Espaço: o do modelo (antes da escala 0,66). Chão em y = 0, tornozelo em pé a 0,25; +Z é a frente,
// +X é o lado esquerdo do lutador (o lado da guarda: pé e mão da frente).

import * as THREE from 'three';

const BONES = [
  'cintura', 'tronco', 'cabeca', 'ombro_E', 'braco_E', 'antebraco_E', 'mao_E', 'ombro_D', 'braco_D', 'antebraco_D', 'mao_D',
  'coxa_E', 'canela_E', 'pe_E', 'coxa_D', 'canela_D', 'pe_D',
];
const Z3 = [0, 0, 0];
const ANKLE = 0.25; // altura do tornozelo com o pé no chão

// ---------------------------------------------------------------- guarda (base de todas as poses)
const BASE = {
  hip: [0, -0.24, 0], hr: [0.06, -0.5, 0], sp: [0.14, -0.12, 0], hd: [0.06, 0, 0], look: 1,
  shL: Z3, shR: Z3, spin: 0, tr: 0,
  aL: { t: [0.38, 1.0, 0.82], s: 'b', p: [1.3, -0.5, 0.1], w: Z3 },
  aR: { t: [-0.3, 1.08, 0.62], s: 'b', p: [-1.3, -0.6, 0], w: Z3 },
  fL: { x: 0.3, y: 0, z: 0.56, yaw: -0.2, pitch: 0, f: 0 },
  fR: { x: -0.44, y: 0, z: -0.56, yaw: -0.85, pitch: 0.3, f: 0 },
  kL: Z3, kR: Z3,
};

const DEF = {
  hip: [0, -0.38, -0.05], hr: [0.16, -0.35, 0], sp: [0.32, -0.05, 0], hd: [0.28, 0, 0],
  aL: { t: [0.12, 1.2, 0.86], p: [0.9, -1, 0.4] }, aR: { t: [-0.12, 1.12, 0.82], p: [-0.9, -1, 0.4] },
};
const DIZZY = {
  hip: [0.08, -0.3, -0.05], hr: [0.05, -0.4, 0.06], sp: [0.3, -0.1, 0.1], hd: [0.4, 0.2, 0.2], look: 0.3,
  aL: { t: [0.7, -0.1, 0.45], p: [1, 0, 0] }, aR: { t: [-0.7, -0.15, 0.4], p: [-1, 0, 0] }, fL: { pitch: 0 }, fR: { pitch: 0 },
};

// ---------------------------------------------------------------- andar (pés plantados de verdade)
// velocidade do lutador: WALK unidades do mundo por segundo com timeScale 1 (o combate usa o mesmo valor)
export const WALK = 1.4;
function walkKeys() {
  const T = 0.5;
  const v = WALK / 0.66; // no espaço do modelo
  const plant = 0.32;
  const run = v * plant; // quanto o pé anda para trás enquanto apoiado
  const foot = (z0, t0) => (t) => {
    const k = (((t - t0) % T) + T) % T;
    if (k <= plant) return { z: z0 - run * (k / plant), y: 0 };
    const s = (k - plant) / (T - plant);
    return { z: z0 - run + run * (s * s * (3 - 2 * s)), y: Math.sin(Math.PI * s) * 0.2 };
  };
  const L = foot(0.92, 0);
  const R = foot(-0.2, 0.25);
  const keys = [];
  const n = 20;
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * T;
    const l = L(t);
    const r = R(t);
    const bob = Math.cos((t / T) * Math.PI * 4);
    keys.push({
      t, e: 'lin', hip: [0, -0.24 - 0.035 * bob, 0.04], hr: [0.1, -0.5 + 0.06 * Math.sin((t / T) * Math.PI * 2), 0], sp: [0.18, -0.12, 0],
      fL: { z: l.z, y: l.y, pitch: l.y > 0.02 ? 0.15 : 0 }, fR: { z: r.z, y: r.y, pitch: r.y > 0.02 ? 0.45 : 0.25 },
      aL: { t: [0.38, 1.0 + 0.03 * bob, 0.82] }, aR: { t: [-0.3, 1.08 + 0.03 * bob, 0.62] },
    });
  }
  return keys;
}

function guardKeys() {
  // respiração e balanço de lutador (sobe/desce, transfere o peso)
  const T = 1.2;
  const keys = [];
  const n = 12;
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * T;
    const a = (t / T) * Math.PI * 2;
    keys.push({
      t, e: 'io', hip: [0.03 * Math.sin(a), -0.24 - 0.05 * (0.5 + 0.5 * Math.cos(a * 2)), 0.02 * Math.sin(a)],
      hr: [0.06, -0.5 + 0.04 * Math.sin(a), 0.02 * Math.sin(a)], sp: [0.14 + 0.03 * Math.cos(a * 2), -0.12, -0.02 * Math.sin(a)],
      hd: [0.06 - 0.02 * Math.cos(a * 2), 0, 0],
      aL: { t: [0.38, 1.0 + 0.04 * Math.cos(a * 2), 0.82 + 0.03 * Math.sin(a)] }, aR: { t: [-0.3, 1.08 + 0.04 * Math.cos(a * 2 + 0.6), 0.62] },
    });
  }
  return keys;
}

// ---------------------------------------------------------------- clipes
// release: momento (s) em que o golpe/poder sai — o combate marca o dano e os efeitos nesse instante
export const ANIMS = {
  'L·Guarda': { loop: true, keys: guardKeys() },
  'L·Andar': { loop: true, keys: walkKeys() },

  'L·Jab': {
    release: 0.11,
    keys: [
      { t: 0, g: 1 },
      { t: 0.05, e: 'in', hip: [0, -0.26, 0.02], hr: [0.06, -0.56, 0] },
      { t: 0.11, e: 'snap', hip: [0, -0.25, 0.18], hr: [0.1, -0.8, 0], sp: [0.16, -0.24, -0.04], aL: { t: [0.2, 2.85, 2.5], s: 'r', p: [1.2, -0.8, 0] }, aR: { t: [-0.28, 1.12, 0.7] }, fL: { z: 0.7 } },
      { t: 0.17 },
      { t: 0.34, e: 'io', g: 1 },
    ],
  },
  'L·Direto': {
    release: 0.16,
    keys: [
      { t: 0, g: 1 },
      { t: 0.07, e: 'in', hip: [0, -0.28, -0.03], hr: [0.06, -0.64, 0], fR: { pitch: 0.42 } },
      { t: 0.16, e: 'snap', hip: [0.02, -0.26, 0.24], hr: [0.14, 0.05, 0], sp: [0.2, 0.22, 0.04], aR: { t: [0.05, 2.8, 2.7], s: 'r', p: [-1.2, -0.8, 0] }, aL: { t: [0.35, 1.08, 0.55], s: 'b' }, fR: { yaw: -0.3, pitch: 0.8, z: -0.45 }, fL: { z: 0.64 } },
      { t: 0.24 },
      { t: 0.44, g: 1 },
    ],
  },
  'L·Gancho': {
    release: 0.22,
    keys: [
      { t: 0, g: 1 },
      { t: 0.1, e: 'io', hip: [-0.05, -0.46, 0], hr: [0.22, -0.78, -0.06], sp: [0.3, -0.2, 0.1], aR: { t: [-0.45, 0.3, 0.75] }, fR: { pitch: 0.5 } },
      { t: 0.22, e: 'snap', hip: [0.02, -0.08, 0.22], hr: [-0.05, 0.28, 0.04], sp: [-0.18, 0.3, -0.08], hd: [-0.15, 0, 0], aR: { t: [-0.05, 3.55, 1.15], s: 'r', p: [-0.6, -0.9, 1.2] }, aL: { t: [0.4, 1.05, 0.5] }, fR: { yaw: -0.3, pitch: 0.9 }, fL: { pitch: 0.3 } },
      { t: 0.32 },
      { t: 0.52, g: 1 },
    ],
  },
  // chute circular com a perna de trás (direita)
  'L·Chute circular': {
    release: 0.22,
    keys: [
      { t: 0, g: 1 },
      { t: 0.1, e: 'io', hip: [0.05, -0.2, 0.1], hr: [-0.05, -0.15, -0.12], sp: [0, -0.2, -0.12], fL: { yaw: 0.9, pitch: 0 }, fR: { x: -0.35, y: 0.85, z: 0.35, pitch: 0.3, f: 0.8 }, kR: [-0.6, 0.6, 0.6], aL: { t: [0.45, 1.1, 0.6] }, aR: { t: [-0.9, 0.3, -0.2], p: [-1.4, 0, 0] } },
      { t: 0.22, e: 'snap', hip: [0.12, -0.12, 0.15], hr: [-0.15, 0.7, -0.42], sp: [-0.05, 0.25, -0.22], fL: { yaw: 1.4 }, fR: { x: 0.25, y: 2.35, z: 2.0, f: 1 }, kR: [-0.8, 0.8, 0], aR: { t: [-1.0, 0.0, -0.5] } },
      { t: 0.32 },
      { t: 0.44, e: 'io', hr: [-0.05, -0.1, -0.12], hip: [0.05, -0.2, 0.05], fR: { x: -0.35, y: 0.8, z: 0.3, f: 0.8 }, sp: [0, -0.2, -0.1] },
      { t: 0.62, g: 1 },
    ],
  },
  // chute lateral com a perna da frente (esquerda)
  'L·Chute lateral': {
    release: 0.2,
    keys: [
      { t: 0, g: 1 },
      { t: 0.1, e: 'io', hip: [-0.05, -0.18, -0.05], hr: [-0.1, -1.15, 0.1], sp: [-0.1, -0.2, 0.12], fR: { yaw: -1.6, pitch: 0, x: -0.4, z: -0.4 }, fL: { x: 0.2, y: 0.95, z: 0.3, pitch: -0.3, f: 0.4 }, kL: [0.3, 0.8, 0.8], aL: { t: [0.5, 1.0, 0.6] }, aR: { t: [-0.5, 1.0, 0.3] } },
      { t: 0.2, e: 'snap', hip: [-0.1, -0.15, -0.12], hr: [-0.25, -1.35, 0.25], sp: [-0.2, -0.1, 0.15], fL: { x: 0.1, y: 1.25, z: 2.15, pitch: -0.5, yaw: -1.5, f: 0.3 }, kL: [0.5, 1, 0] },
      { t: 0.3 },
      { t: 0.4, e: 'io', fL: { x: 0.2, y: 0.9, z: 0.35 }, hr: [-0.1, -1.0, 0.1] },
      { t: 0.56, g: 1 },
    ],
  },
  'L·Avanço': {
    keys: [
      { t: 0, g: 1 },
      { t: 0.06, e: 'out', hip: [0, -0.42, 0.25], hr: [0.35, -0.45, 0], sp: [0.3, -0.1, 0], hd: [-0.2, 0, 0], fL: { z: 1.0, y: 0.15 }, fR: { z: -0.9, pitch: 0.8 }, aL: { t: [0.6, 0.6, 0.9] }, aR: { t: [-0.7, 0.3, -0.3] } },
      { t: 0.2, e: 'io', fL: { z: 0.9, y: 0 }, hip: [0, -0.4, 0.2] },
      { t: 0.4, g: 1 },
    ],
  },
  'L·Recuo': {
    keys: [
      { t: 0, g: 1 },
      { t: 0.07, e: 'out', hip: [0, -0.15, -0.25], hr: [-0.2, -0.6, 0], sp: [-0.15, -0.1, 0], fL: { z: 0.3, y: 0.25 }, fR: { z: -0.8 }, aL: { t: [0.35, 1.1, 0.7] } },
      { t: 0.2, e: 'io', hip: [0, -0.38, -0.1], fL: { z: 0.45, y: 0 } },
      { t: 0.4, g: 1 },
    ],
  },
  'L·Defesa': {
    keys: [
      { t: 0, g: 1 },
      { t: 0.07, e: 'snap', ...DEF },
      { t: 0.75, tr: 0.004 },
      { t: 0.9, g: 1 },
    ],
  },
  'L·Bloqueio': {
    keys: [
      { t: 0, g: 1, ...DEF },
      { t: 0.05, e: 'snap', hip: [0, -0.42, -0.2], sp: [0.18, -0.05, 0], hd: [0.1, 0, 0] },
      { t: 0.32, g: 1, ...DEF },
      { t: 0.45, g: 1 },
    ],
  },
  'L·Dor leve': {
    keys: [
      { t: 0, g: 1 },
      { t: 0.06, e: 'snap', hip: [0, -0.25, -0.12], hr: [-0.12, -0.6, 0.05], sp: [-0.25, -0.25, 0.08], hd: [-0.45, 0.25, 0.15], look: 0.4, aL: { t: [0.55, 0.85, 0.7] }, aR: { t: [-0.5, 0.8, 0.45] } },
      { t: 0.14 },
      { t: 0.36, g: 1 },
    ],
  },
  'L·Dor forte': {
    keys: [
      { t: 0, g: 1 },
      { t: 0.07, e: 'snap', hip: [0, -0.2, -0.35], hr: [-0.3, -0.75, 0.1], sp: [-0.45, -0.3, 0.15], hd: [-0.6, 0.3, 0.2], look: 0.2, aL: { t: [1.2, 0.6, 0.5], p: [1.5, 0, -0.5] }, aR: { t: [-1.2, 0.5, 0.3], p: [-1.5, 0, -0.5] }, fL: { y: 0.3, z: 0.6 } },
      { t: 0.25, e: 'io', hip: [0, -0.42, -0.25], hr: [0.15, -0.6, 0], sp: [0.2, -0.2, 0.05], hd: [0.2, 0, 0], look: 0.7, fL: { y: 0, z: 0.4 } },
      { t: 0.62, g: 1 },
    ],
  },
  'L·Lançado': {
    keys: [
      { t: 0, g: 1 },
      { t: 0.08, e: 'snap', hip: [0, 0, -0.3], hr: [-0.55, -0.6, 0.1], sp: [-0.4, -0.2, 0], hd: [-0.5, 0, 0], look: 0, aL: { t: [1.1, 1.2, 0.2] }, aR: { t: [-1.1, 1.1, 0.1] }, fL: { y: 0.6, z: 0.5, f: 0.8 }, fR: { y: 0.45, z: -0.2, f: 0.8, pitch: 0.6 } },
      { t: 0.42, hip: [0, -0.05, -0.2] },
      { t: 0.55, e: 'in', hip: [0, -0.55, -0.1], hr: [0.25, -0.5, 0], sp: [0.3, -0.1, 0], hd: [0.1, 0, 0], look: 0.8, fL: { y: 0, z: 0.6, f: 0, pitch: 0 }, fR: { y: 0, z: -0.6, f: 0, pitch: 0.3 }, aL: { t: [0.7, 0.4, 0.7] }, aR: { t: [-0.7, 0.4, 0.6] } },
      { t: 0.78, g: 1 },
    ],
  },
  'L·Atordoado': {
    loop: true,
    keys: [
      { t: 0, g: 1, ...DIZZY },
      { t: 0.7, hip: [-0.08, -0.33, 0], hr: [0.05, -0.6, -0.06], sp: [0.3, -0.2, -0.1], hd: [0.35, -0.2, -0.2] },
      { t: 1.4, g: 1, ...DIZZY },
    ],
  },
  'L·Queda': {
    keys: [
      { t: 0, g: 1 },
      { t: 0.08, e: 'snap', hip: [0, -0.15, -0.25], hr: [-0.35, -0.6, 0.1], sp: [-0.45, -0.2, 0.1], hd: [-0.6, 0.2, 0], look: 0, aL: { t: [1.2, 0.9, 0.3], p: [1.5, 0, -0.5] }, aR: { t: [-1.2, 0.8, 0.2], p: [-1.5, 0, -0.5] }, fL: { y: 0.2 } },
      { t: 0.45, e: 'io', hip: [0, -0.8, -0.45], hr: [-0.3, -0.4, 0.15], sp: [0.25, -0.1, 0.1], hd: [0.3, 0, 0], aL: { t: [0.9, -0.1, 0.4] }, aR: { t: [-0.9, -0.2, 0.3] }, fL: { y: 0, z: 0.5, pitch: 0, yaw: 0 }, fR: { z: -0.2, x: -0.4, pitch: 0, yaw: -0.4 } },
      { t: 0.8, e: 'in', hip: [0, -1.3, -1.1], hr: [-1.5, -0.25, 0.05], sp: [-0.1, 0, 0.05], hd: [-0.15, 0.6, 0], aL: { t: [1.4, 0.9, 0.1], p: [1.5, 0, 1] }, aR: { t: [-1.4, 1.0, -0.1], p: [-1.5, 0, 1] }, fL: { x: 0.4, z: 0.5, y: 0, pitch: -1.2, yaw: 0.3 }, fR: { x: -0.5, z: 0.35, y: 0, pitch: -1.2, yaw: -0.4 } },
      { t: 0.92, e: 'out', hip: [0, -1.18, -1.1] },
      { t: 1.05, e: 'in', hip: [0, -1.3, -1.1] },
      { t: 1.7 },
    ],
  },
  'L·Vitória': {
    keys: [
      { t: 0, g: 1 },
      { t: 0.25, e: 'io', hip: [0, -0.45, 0], hr: [0.2, -0.9, 0], sp: [0.3, -0.2, 0], hd: [0.3, 0, 0], look: 0.2, aR: { t: [-0.4, 0.3, 0.6] }, aL: { t: [0.45, 0.4, 0.6] } },
      { t: 0.55, e: 'back', hip: [0, -0.05, 0], hr: [0, -1.1, 0], sp: [-0.15, -0.2, -0.08], hd: [-0.3, -0.4, 0], look: 0, aR: { t: [-0.55, 2.6, 0.25], p: [-1.5, 0, 0] }, aL: { t: [0.75, -0.15, 0.3], p: [1.4, 0, -0.4] }, fL: { z: 0.35, yaw: -0.6, pitch: 0 }, fR: { z: -0.3, yaw: -1.1, pitch: 0 } },
      { t: 0.8, e: 'io', aR: { t: [-0.5, 2.25, 0.25] }, hip: [0, -0.1, 0] },
      { t: 1.05, e: 'out', aR: { t: [-0.55, 2.6, 0.25] }, hip: [0, -0.03, 0] },
      { t: 2.0 },
    ],
  },

  // ------------------------------------------------ poderes (um molde por tipo de poder)
  'L·Disparo': {
    release: 0.34,
    keys: [
      { t: 0, g: 1 },
      { t: 0.22, e: 'io', hip: [0, -0.38, -0.08], hr: [0.1, -1.0, 0], sp: [0.1, -0.3, 0], aL: { t: [-0.15, 0.15, 0.6], p: [0.8, -1, 0] }, aR: { t: [-0.35, 0.05, 0.4], p: [-1, -1, -0.3] }, fR: { pitch: 0.2 }, tr: 0.006 },
      { t: 0.34, e: 'snap', hip: [0, -0.32, 0.25], hr: [0.12, -0.2, 0], sp: [0.12, 0.05, 0], tr: 0, aL: { t: [0.25, 2.75, 2.5], s: 'r', p: [1, -1, 0] }, aR: { t: [-0.05, 2.6, 2.5], s: 'r', p: [-1, -1, 0] }, fL: { z: 0.75 }, fR: { pitch: 0.6, z: -0.65 } },
      { t: 0.52 },
      { t: 0.8, g: 1 },
    ],
  },
  'L·Arremesso': {
    release: 0.3,
    keys: [
      { t: 0, g: 1 },
      { t: 0.18, e: 'io', hip: [0, -0.25, -0.1], hr: [-0.05, -1.1, 0.05], sp: [-0.15, -0.25, 0.15], aR: { t: [-1.05, 1.45, -0.5], p: [-1, -0.3, -1] }, aL: { t: [0.7, 2.95, 1.7], s: 'r' }, fR: { pitch: 0.1 } },
      { t: 0.3, e: 'snap', hip: [0, -0.3, 0.2], hr: [0.25, 0.25, -0.05], sp: [0.35, 0.3, -0.1], aR: { t: [0.2, 2.4, 2.3], s: 'r', p: [-1, -0.5, 0.5] }, aL: { t: [0.5, 0.3, 0.4], s: 'b' }, fL: { z: 0.8 }, fR: { pitch: 0.7, yaw: -0.4 } },
      { t: 0.44, e: 'out', aR: { t: [0.35, -0.05, 0.9], s: 'b' }, sp: [0.45, 0.35, -0.1] },
      { t: 0.72, g: 1 },
    ],
  },
  'L·Golpe no chão': {
    release: 0.42,
    keys: [
      { t: 0, g: 1 },
      { t: 0.26, e: 'io', hip: [0, 0.02, -0.05], hr: [-0.1, -0.35, 0], sp: [-0.3, -0.05, 0], hd: [-0.35, 0, 0], look: 0.5, aL: { t: [0.35, 2.2, 0.35], p: [1.5, 0, 0] }, aR: { t: [-0.35, 2.2, 0.3], p: [-1.5, 0, 0] }, fL: { pitch: 0.35 }, fR: { pitch: 0.45 } },
      { t: 0.42, e: 'in', hip: [0, -0.72, 0.2], hr: [0.5, -0.25, 0], sp: [0.55, 0, 0], hd: [0.1, 0, 0], look: 0.9, aL: { t: [0.25, 0.45, 1.7], s: 'r' }, aR: { t: [-0.2, 0.45, 1.7], s: 'r' }, fL: { x: 0.45, z: 0.7, pitch: 0 }, fR: { x: -0.55, z: -0.65, pitch: 0.2 } },
      { t: 0.6 },
      { t: 0.9, g: 1 },
    ],
  },
  'L·Varredura': {
    release: 0.3,
    keys: [
      { t: 0, g: 1 },
      { t: 0.15, e: 'io', hip: [0, -0.45, -0.05], hr: [0.2, -1.15, 0], sp: [0.2, -0.3, 0.1], aR: { t: [-1.25, 0.5, -0.35], p: [-1, -1, 0] }, aL: { t: [0.5, 1.0, 0.6] } },
      { t: 0.3, e: 'snap', hip: [0, -0.5, 0.15], hr: [0.25, 0.35, 0], sp: [0.25, 0.35, -0.05], aR: { t: [0.6, 1.6, 2.1], s: 'r', p: [-0.5, -1, 0.5] }, aL: { t: [0.9, 0.3, 0.0] }, fL: { z: 0.8, x: 0.5 }, fR: { pitch: 0.5 } },
      { t: 0.5 },
      { t: 0.78, g: 1 },
    ],
  },
  'L·Invocar céu': {
    release: 0.46,
    keys: [
      { t: 0, g: 1 },
      { t: 0.3, e: 'io', hip: [0, 0, -0.05], hr: [-0.1, -0.75, 0], sp: [-0.25, -0.1, 0.05], hd: [-0.55, 0, 0], look: 0.4, aR: { t: [-0.35, 3.4, 0.3], p: [-1.5, 0, 0] }, aL: { t: [0.75, -0.2, 0.35], p: [1.4, 0, 0] }, fL: { pitch: 0.2 }, fR: { pitch: 0.3 }, tr: 0.004 },
      { t: 0.46, e: 'snap', hip: [0, -0.38, 0.2], hr: [0.25, -0.2, 0], sp: [0.3, 0.1, 0], hd: [0.1, 0, 0], look: 1, tr: 0, aR: { t: [0.05, 2.3, 2.5], s: 'r' }, aL: { t: [0.55, 0.2, 0.3] }, fL: { z: 0.75, pitch: 0 }, fR: { pitch: 0.6 } },
      { t: 0.7 },
      { t: 1.0, g: 1 },
    ],
  },
  'L·Garras': {
    release: 0.17,
    keys: [
      { t: 0, g: 1 },
      { t: 0.08, e: 'io', hip: [0, -0.3, 0.05], hr: [0.25, -0.7, 0], sp: [0.25, -0.2, 0], aL: { t: [0.75, 1.55, 0.6], p: [1.3, 0, -0.3] }, aR: { t: [-0.8, 1.6, 0.3], p: [-1.3, 0, -0.3] } },
      { t: 0.17, e: 'snap', hip: [0, -0.35, 0.3], hr: [0.35, -0.25, 0], sp: [0.35, 0.15, 0], aR: { t: [0.35, 1.7, 2.1], s: 'r' }, fL: { z: 0.8 } },
      { t: 0.28, e: 'snap', hr: [0.35, -0.8, 0], sp: [0.35, -0.25, 0], aL: { t: [-0.3, 1.9, 2.1], s: 'r' }, aR: { t: [-0.5, 0.4, 0.7], s: 'b' } },
      { t: 0.4 },
      { t: 0.62, g: 1 },
    ],
  },
  'L·Estocada': {
    release: 0.14,
    keys: [
      { t: 0, g: 1 },
      { t: 0.06, e: 'in', hip: [0, -0.35, -0.05], hr: [0.15, -0.7, 0], aR: { t: [-0.45, 0.6, 0.4] } },
      { t: 0.14, e: 'snap', hip: [0, -0.48, 0.4], hr: [0.35, -0.05, 0], sp: [0.3, 0.15, 0], hd: [-0.1, 0, 0], aR: { t: [0, 2.5, 2.9], s: 'r' }, aL: { t: [0.75, 0.3, -0.2], p: [1.4, 0, 0] }, fL: { z: 1.1 }, fR: { z: -0.85, pitch: 0.8 } },
      { t: 0.34 },
      { t: 0.56, g: 1 },
    ],
  },
  'L·Rugido': {
    release: 0.36,
    keys: [
      { t: 0, g: 1 },
      { t: 0.2, e: 'io', hip: [0, -0.48, -0.05], hr: [0.2, -0.5, 0], sp: [0.45, -0.1, 0], hd: [0.45, 0, 0], look: 0.6, aL: { t: [-0.15, 0.55, 0.75], p: [1, -1, 0] }, aR: { t: [0.15, 0.5, 0.7], p: [-1, -1, 0] }, tr: 0.005 },
      { t: 0.36, e: 'snap', hip: [0, -0.3, 0.05], hr: [-0.1, -0.6, 0], sp: [-0.35, -0.1, 0], hd: [-0.45, 0, 0], look: 0.5, shL: [0, 0, 0.2], shR: [0, 0, -0.2], aL: { t: [1.55, 1.25, -0.35], p: [1, 1, -1] }, aR: { t: [-1.55, 1.25, -0.35], p: [-1, 1, -1] }, tr: 0.012 },
      { t: 0.8, tr: 0.01 },
      { t: 1.05, g: 1 },
    ],
  },
  'L·Ímã': {
    release: 0.24,
    keys: [
      { t: 0, g: 1 },
      { t: 0.14, e: 'out', hip: [0, -0.28, 0.12], hr: [0.1, -0.85, 0], sp: [0.1, -0.3, 0], aL: { t: [0.35, 2.95, 2.4], s: 'r' }, aR: { t: [-0.6, 0.6, 0.1] } },
      { t: 0.26, tr: 0.008 },
      { t: 0.46, e: 'in', tr: 0, hip: [0, -0.3, -0.22], hr: [-0.1, -1.05, 0], sp: [-0.2, -0.4, 0], aL: { t: [0.65, 1.15, 0.25], s: 'b' }, fL: { z: 0.4 }, fR: { pitch: 0.1 } },
      { t: 0.56 },
      { t: 0.82, g: 1 },
    ],
  },
  'L·Mergulho': {
    release: 0.3,
    keys: [
      { t: 0, g: 1 },
      { t: 0.26, e: 'io', hip: [0, -0.6, 0], hr: [0.35, -0.5, 0], sp: [0.3, -0.1, 0], aL: { t: [0.9, 0.2, -0.3] }, aR: { t: [-0.9, 0.2, -0.3] }, fR: { pitch: 0.4 } },
      { t: 0.36, e: 'out', hip: [0, 0.05, 0], hr: [-0.15, -0.5, 0], sp: [-0.2, 0, 0], hd: [-0.3, 0, 0], aL: { t: [1.3, 2.0, 0], p: [1, 0, -1] }, aR: { t: [-1.3, 2.0, 0], p: [-1, 0, -1] }, fL: { y: 0.5, z: 0.2, f: 0.8, pitch: 0.5 }, fR: { y: 0.4, z: -0.5, f: 0.8, pitch: 0.8 } },
      { t: 0.6, e: 'io', hip: [0, 0, 0], hr: [0.4, -0.4, 0], sp: [0.3, 0, 0], hd: [0, 0, 0], fL: { y: 1.0, z: 0.5 }, fR: { y: 0.9, z: 0.2 }, aL: { t: [1.1, 1.4, -0.4] }, aR: { t: [-1.1, 1.4, -0.4] } },
      { t: 0.72, e: 'snap', hr: [0.1, -0.3, 0], sp: [0.1, 0, 0], fL: { y: 0.1, z: 1.1, pitch: 0.3, f: 1 }, fR: { y: 0.9, z: -0.1 }, aL: { t: [1.0, 0.9, -0.8] }, aR: { t: [-1.0, 0.9, -0.8] } },
      { t: 0.84, e: 'in', hip: [0, -0.6, 0.1], hr: [0.4, -0.5, 0], sp: [0.35, -0.1, 0], fL: { y: 0, z: 0.75, pitch: 0, f: 0 }, fR: { y: 0, z: -0.6, pitch: 0.4, f: 0 }, aL: { t: [0.6, 0.2, 0.9] }, aR: { t: [-0.7, 0.3, -0.2] } },
      { t: 0.95 },
      { t: 1.2, g: 1 },
    ],
  },
  'L·Giro': {
    release: 0.3,
    keys: [
      { t: 0, g: 1 },
      { t: 0.22, e: 'io', hip: [0, -0.42, 0], hr: [0.1, -0.9, 0], aL: { t: [0.25, 0.6, 0.7] }, aR: { t: [-0.25, 0.5, 0.7] }, tr: 0.004 },
      { t: 0.3, e: 'in', hip: [0, -0.15, 0], hr: [0, -0.5, 0], spin: 0.8, aL: { t: [1.6, 0.9, 0.1], p: [1, 1, -1] }, aR: { t: [-1.6, 0.9, 0.1], p: [-1, 1, -1] }, fL: { pitch: 0.3 }, fR: { pitch: 0.3 }, tr: 0 },
      { t: 0.85, e: 'lin', spin: Math.PI * 4, hip: [0, -0.1, 0] },
      { t: 0.95, e: 'out', hip: [0, -0.38, 0], fL: { pitch: 0 }, fR: { pitch: 0.3 } },
      { t: 1.15, g: 1, spin: Math.PI * 4 },
    ],
  },
  'L·Transformar': {
    release: 0.62,
    keys: [
      { t: 0, g: 1 },
      { t: 0.28, e: 'io', hip: [0, -0.62, 0], hr: [0.3, -0.4, 0], sp: [0.45, -0.05, 0], hd: [0.5, 0, 0], look: 0.3, aL: { t: [-0.1, 0.45, 0.65], p: [1, -1, 0] }, aR: { t: [0.1, 0.4, 0.6], p: [-1, -1, 0] }, fL: { x: 0.5, z: 0.45, yaw: -0.4, pitch: 0 }, fR: { x: -0.55, z: -0.4, yaw: -0.7, pitch: 0 }, tr: 0.01 },
      { t: 0.55, tr: 0.018, hip: [0, -0.66, 0] },
      { t: 0.64, e: 'snap', tr: 0, hip: [0, -0.02, 0], hr: [-0.12, -0.55, 0], sp: [-0.3, -0.1, 0], hd: [-0.4, 0, 0], look: 0.2, shL: [0, 0, 0.15], shR: [0, 0, -0.15], aL: { t: [1.6, 0.3, 0.25], p: [1, 0, 1] }, aR: { t: [-1.6, 0.3, 0.25], p: [-1, 0, 1] }, fL: { pitch: 0.3 }, fR: { pitch: 0.3 } },
      { t: 0.88, e: 'io', hip: [0, -0.15, 0], fL: { pitch: 0 }, fR: { pitch: 0.2 } },
      { t: 1.15, g: 1 },
    ],
  },
};

// carga do Golpe Fatal: vem antes do molde do poder
const CHARGE = [
  { t: 0, g: 1 },
  { t: 0.18, e: 'out', hip: [0, -0.5, 0], hr: [0.12, -0.55, 0], sp: [-0.05, -0.15, 0], hd: [0.15, 0, 0], aL: { t: [0.6, -0.15, 0.45], p: [1.4, 0, -0.6] }, aR: { t: [-0.6, -0.15, 0.4], p: [-1.4, 0, -0.6] }, fL: { x: 0.5, z: 0.5, yaw: -0.3, pitch: 0 }, fR: { x: -0.6, z: -0.5, yaw: -0.8, pitch: 0.1 }, tr: 0.01 },
  { t: 0.55, tr: 0.02, hip: [0, -0.55, 0] },
];
export const CHARGE_TIME = 0.55;

// molde de cada poder: nome do clipe pelo tipo do primeiro passo
export const POWER_ANIMS = ['L·Disparo', 'L·Arremesso', 'L·Golpe no chão', 'L·Varredura', 'L·Invocar céu', 'L·Garras', 'L·Estocada', 'L·Rugido', 'L·Ímã', 'L·Mergulho', 'L·Giro'];
for (const name of POWER_ANIMS) {
  const src = ANIMS[name].keys;
  const keys = CHARGE.map((k) => ({ ...k }));
  src.slice(1).forEach((k, i) => keys.push({ ...k, t: k.t + CHARGE_TIME, ...(i === 0 ? { g: 1 } : {}) }));
  ANIMS[`L·Fatal·${name.slice(2)}`] = { release: ANIMS[name].release + CHARGE_TIME, keys };
}
export const fatalOf = (anim) => `L·Fatal·${anim.slice(2)}`;

// jeitos de se mover das formas completas: somados às poses de guarda e de andar
//   fera: curvado, garras baixas para a frente; colosso: pesado, braços abertos, base larga;
//   voo: paira com as pernas soltas; serpente: flutua ereto, braços soltos
export const STYLES = {
  fera: { hip: [0, -0.2, 0.12], hr: [0.22, 0, 0], sp: [0.3, 0, 0], hd: [-0.38, 0, 0], aL: [0.25, -0.45, 0.3], aR: [-0.2, -0.5, 0.3], fL: { x: 0.08, z: 0.12 }, fR: { x: -0.1 } },
  colosso: { hip: [0, -0.1, 0], hr: [0.05, 0, 0], sp: [0.05, 0, 0], hd: [0.05, 0, 0], aL: [0.38, -0.3, 0], aR: [-0.38, -0.35, 0], fL: { x: 0.2 }, fR: { x: -0.2, z: -0.1 } },
  voo: { hip: [0, 0.06, 0], hr: [-0.06, 0, 0], sp: [-0.1, 0, 0], hd: [0.1, 0, 0], aL: [0.35, -0.15, -0.05], aR: [-0.35, -0.15, -0.05], fL: { y: 0.3, pitch: 0.7, f: 0.7, z: -0.15 }, fR: { y: 0.4, pitch: 0.5, f: 0.7, z: 0.2 } },
  serpente: { hip: [0, 0.04, 0], hr: [-0.02, 0, 0], sp: [-0.04, 0, 0.04], hd: [0, 0, 0], aL: [0.25, -0.05, 0.05], aR: [-0.25, -0.1, 0.05], fL: { y: 0.18, pitch: 0.5, f: 0.6 }, fR: { y: 0.24, pitch: 0.6, f: 0.6 } },
};
function styled(key, st) {
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const r = { ...key, hip: add(key.hip, st.hip), hr: add(key.hr, st.hr), sp: add(key.sp, st.sp), hd: add(key.hd, st.hd) };
  for (const [k, d] of [['aL', st.aL], ['aR', st.aR]]) if (key[k].s !== 'r') r[k] = { ...key[k], t: add(key[k].t, d) };
  for (const k of ['fL', 'fR']) {
    const f = { ...key[k] };
    for (const [n, v] of Object.entries(st[k] ?? {})) f[n] = n === 'f' ? Math.max(f[n], v) : f[n] + v;
    r[k] = f;
  }
  return r;
}
export const styledClip = (name, style) => (style && STYLES[style] ? `${name}·${style}` : name);

// nomes para o painel de teste
export const FIGHT_ANIM_LIST = Object.keys(ANIMS).filter((n) => !n.startsWith('L·Fatal·'));

// ---------------------------------------------------------------- montagem das poses
const EASE = {
  lin: (k) => k,
  io: (k) => k * k * (3 - 2 * k),
  out: (k) => 1 - Math.pow(1 - k, 3),
  in: (k) => k * k * k,
  snap: (k) => 1 - Math.pow(1 - k, 5),
  back: (k) => {
    const c = 1.7;
    return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2);
  },
};
const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
function merge(base, k) {
  const r = { ...base };
  for (const [key, v] of Object.entries(k)) {
    if (key === 't' || key === 'e' || key === 'g') continue;
    r[key] = isObj(v) && isObj(base[key]) ? { ...base[key], ...v } : v;
  }
  r.t = k.t;
  r.e = k.e ?? 'io';
  return r;
}
function resolveKeys(keys) {
  const out = [];
  let prev = BASE;
  for (const k of keys) {
    const r = merge(k.g ? BASE : prev, k);
    out.push(r);
    prev = r;
  }
  return out;
}

// ---------------------------------------------------------------- esqueleto leve para assar os clipes
const V = () => new THREE.Vector3();
const Q = () => new THREE.Quaternion();
const _e = new THREE.Euler(0, 0, 0, 'YXZ');
const eul = (a, yaw = 0, out = Q()) => out.setFromEuler(_e.set(a[0], a[1] + yaw, a[2], 'YXZ'));
const L = (a, b, w) => a + (b - a) * w;
const LA = (a, b, w) => [L(a[0], b[0], w), L(a[1], b[1], w), L(a[2], b[2], w)];

function makeRig(gltf) {
  const src = {};
  gltf.scene.traverse((o) => {
    if (BONES.includes(o.name) && !src[o.name]) src[o.name] = o;
  });
  const space = new THREE.Object3D();
  const rig = {};
  for (const n of BONES) {
    const o = new THREE.Object3D();
    o.name = n;
    o.position.copy(src[n].position);
    o.quaternion.copy(src[n].quaternion);
    rig[n] = o;
  }
  for (const n of BONES) (rig[src[n].parent?.name] ?? space).add(rig[n]);
  const rest = Object.fromEntries(BONES.map((n) => [n, { p: rig[n].position.clone(), q: rig[n].quaternion.clone() }]));
  return { space, rig, rest };
}

const tA = V(), tB = V(), tC = V(), tP = V(), tD = V(), qa = Q(), qb = Q(), qc = Q();
// gira o osso para que o ponto `from` (do filho) vá para `to`
function aim(bone, from, to) {
  bone.getWorldPosition(tP);
  const v1 = tA.copy(from).sub(tP).normalize();
  const v2 = tB.copy(to).sub(tP).normalize();
  qa.setFromUnitVectors(v1, v2);
  bone.getWorldQuaternion(qb);
  bone.parent.getWorldQuaternion(qc);
  bone.quaternion.copy(qc.invert().multiply(qa.multiply(qb)));
  bone.updateWorldMatrix(false, true);
}
// cinemática inversa de dois ossos (a → b → c), com o meio (cotovelo/joelho) puxado para `pole`
function twoBone(a, b, c, target, pole) {
  const A = a.getWorldPosition(V());
  const B = b.getWorldPosition(V());
  const C = c.getWorldPosition(V());
  const l1 = A.distanceTo(B);
  const l2 = B.distanceTo(C);
  const dir = target.clone().sub(A);
  let d = dir.length();
  dir.normalize();
  d = Math.min(l1 + l2 - 1e-3, Math.max(Math.abs(l1 - l2) + 1e-3, d));
  const pv = pole.clone().sub(A);
  pv.addScaledVector(dir, -pv.dot(dir));
  if (pv.lengthSq() < 1e-8) pv.set(0, 0, 1).addScaledVector(dir, -dir.z);
  pv.normalize();
  const cosA = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d);
  const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
  const Bd = A.clone().addScaledVector(dir, cosA * l1).addScaledVector(pv, sinA * l1);
  aim(a, B, Bd);
  c.getWorldPosition(tC);
  aim(b, tC.clone(), tD.copy(A).addScaledVector(dir, d));
}

function armPoint(R, arm, spin) {
  const v = new THREE.Vector3(...arm.t);
  if (arm.s === 'r') return v.applyAxisAngle(UP, spin);
  return R.rig.tronco.localToWorld(v);
}
const UP = new THREE.Vector3(0, 1, 0);

// pivô do pé: calcanhar levantado gira na ponta, ponta levantada gira no calcanhar
function pivotLift(p) {
  if (p > 0) return 0.25 * Math.cos(p) + 0.45 * Math.sin(p) - 0.25;
  const q = -p;
  return 0.25 * Math.cos(q) + 0.24 * Math.sin(q) - 0.25;
}

function applyPose(R, a, b, w, time) {
  const { rig, rest, space } = R;
  const spin = L(a.spin, b.spin, w);
  const tr = L(a.tr, b.tr, w);
  const n1 = tr ? Math.sin(time * 71) * tr : 0;
  const n2 = tr ? Math.sin(time * 53 + 1) * tr : 0;
  for (const n of BONES) {
    rig[n].position.copy(rest[n].p);
    rig[n].quaternion.copy(rest[n].q);
  }
  const hip = LA(a.hip, b.hip, w);
  rig.cintura.position.x += hip[0] + n1 * 0.6;
  rig.cintura.position.y += hip[1] + n2 * 0.4;
  rig.cintura.position.z += hip[2];
  rig.cintura.quaternion.multiply(eul(LA(a.hr, b.hr, w), spin));
  const sp = LA(a.sp, b.sp, w);
  sp[0] += n2 * 0.8;
  sp[2] += n1 * 0.8;
  rig.tronco.quaternion.multiply(eul(sp));
  rig.ombro_E.quaternion.multiply(eul(LA(a.shL, b.shL, w)));
  rig.ombro_D.quaternion.multiply(eul(LA(a.shR, b.shR, w)));
  space.updateMatrixWorld(true);

  // cabeça: mistura entre seguir o tronco e olhar para a frente (o oponente)
  const hd = LA(a.hd, b.hd, w);
  const look = L(a.look, b.look, w);
  const fk = rest.cabeca.q.clone().multiply(eul(hd));
  const parentQ = rig.tronco.getWorldQuaternion(Q());
  const lookQ = parentQ.invert().multiply(eul(hd, spin));
  rig.cabeca.quaternion.copy(fk).slerp(lookQ, look);

  // braços
  for (const [side, S] of [['L', 'E'], ['R', 'D']]) {
    const A = a['a' + side];
    const B = b['a' + side];
    const target = armPoint(R, A, spin).lerp(armPoint(R, B, spin), w);
    const pole = rig.tronco.localToWorld(new THREE.Vector3(...LA(A.p, B.p, w)));
    twoBone(rig['braco_' + S], rig['antebraco_' + S], rig['mao_' + S], target, pole);
    rig['mao_' + S].quaternion.multiply(eul(LA(A.w ?? Z3, B.w ?? Z3, w)));
  }

  // pernas
  for (const [side, S] of [['L', 'E'], ['R', 'D']]) {
    const A = a['f' + side];
    const B = b['f' + side];
    const f = {};
    for (const k of ['x', 'y', 'z', 'yaw', 'pitch', 'f']) f[k] = L(A[k], B[k], w);
    const ang = f.yaw + spin;
    const lift = f.y + pivotLift(f.pitch) * (1 - f.f);
    const target = new THREE.Vector3(f.x, ANKLE + lift, f.z).applyAxisAngle(UP, spin);
    const hipJ = rig['coxa_' + S].getWorldPosition(V());
    const kOff = new THREE.Vector3(...LA(a['k' + side], b['k' + side], w)).applyAxisAngle(UP, spin);
    const pole = hipJ.clone().add(target).multiplyScalar(0.5).add(new THREE.Vector3(Math.sin(ang), 0, Math.cos(ang)).multiplyScalar(1.5)).add(kOff);
    twoBone(rig['coxa_' + S], rig['canela_' + S], rig['pe_' + S], target, pole);
    const canQ = rig['canela_' + S].getWorldQuaternion(Q());
    const planted = Q().setFromEuler(_e.set(f.pitch, ang, 0, 'YXZ'));
    const follow = canQ.clone().multiply(rest['pe_' + S].q).multiply(eul([f.pitch * f.f, 0, 0]));
    planted.slerp(follow, f.f);
    rig['pe_' + S].quaternion.copy(canQ.invert().multiply(planted));
  }
}

function bake(name, def, R, style = null) {
  let keys = resolveKeys(def.keys);
  if (style) keys = keys.map((k) => styled(k, STYLES[style]));
  const dur = keys[keys.length - 1].t;
  const fps = dur <= 1.3 ? 60 : 30;
  const n = Math.max(2, Math.round(dur * fps) + 1);
  const times = [];
  const tracks = Object.fromEntries(BONES.map((b) => [b, []]));
  const hipPos = [];
  const prev = {};
  for (let i = 0; i < n; i++) {
    const t = (i / (n - 1)) * dur;
    let j = 1;
    while (j < keys.length - 1 && keys[j].t < t) j++;
    const k0 = keys[j - 1];
    const k1 = keys[j];
    const span = Math.max(1e-6, k1.t - k0.t);
    const w = EASE[k1.e]?.(Math.min(1, Math.max(0, (t - k0.t) / span))) ?? 0;
    applyPose(R, k0, k1, w, t);
    times.push(t);
    for (const b of BONES) {
      const q = R.rig[b].quaternion;
      if (prev[b] && prev[b].dot(q) < 0) q.set(-q.x, -q.y, -q.z, -q.w);
      prev[b] = q.clone();
      tracks[b].push(q.x, q.y, q.z, q.w);
    }
    hipPos.push(R.rig.cintura.position.x, R.rig.cintura.position.y, R.rig.cintura.position.z);
  }
  const list = BONES.map((b) => new THREE.QuaternionKeyframeTrack(`${b}.quaternion`, times, tracks[b]));
  list.push(new THREE.VectorKeyframeTrack('cintura.position', times, hipPos));
  return new THREE.AnimationClip(name, dur, list);
}

const cache = new WeakMap();
// todos os clipes da luta para o modelo carregado (assados uma vez e compartilhados)
export function fightClips(gltf) {
  if (cache.has(gltf)) return cache.get(gltf);
  const R = makeRig(gltf);
  const out = Object.entries(ANIMS).map(([name, def]) => bake(name, def, R));
  for (const st of Object.keys(STYLES)) for (const name of ['L·Guarda', 'L·Andar']) out.push(bake(styledClip(name, st), ANIMS[name], R, st));
  cache.set(gltf, out);
  return out;
}
