// Cavalo Demônio no jogo de luta: as três formas das folhas de referência.
//   Humana — Cavaleiro do Abismo: armadura azul-noite com bordas ciano acesas, rachaduras
//            vermelhas, ombreiras/braçadeiras/grevas com espinhos, gema no peito e fivela com
//            cabeça de cavalo. O rosto, o cabelo e as marcas da customização continuam.
//   Híbrida — a mesma armadura no corpo do demônio: pele azul, chifres, orelhas pontudas,
//            presas, olhos ciano, garras ciano nas mãos e nos pés, chama ciano nas costas e cauda
//            de chama (no padrão das híbridas do laboratório: o corpo do lutador continua).
//   Completa — corcel demoníaco de quatro patas: o corpo da Besta Completa do laboratório
//            (src/characters/fruto-animals.js, só leitura) repintado de azul com patas azul-noite,
//            crina e cauda de fogo ciano, espinhos com rachaduras vermelhas e veias ciano. Anda e
//            golpeia com as animações das feras do laboratório, no tempo dos golpes da luta.

import * as THREE from 'three';
import DATA from '../../data/fruto-catalog.json';
import { FRUTOModels } from '../characters/fruto-models.js';
import { FRUTOMythBeast } from '../characters/fruto-animals.js';
import { FRUTOMotion } from '../animation/fruto-motion.js';
import { Kit, P } from './fruitForms.js';
import { ANIMS } from './fightAnims.js';

const C = {
  armor: '#232842', plate: '#2f375a', dark: '#171a2e', spike: '#1b1d38', edge: '#38d4ff', red: '#b0182c', silver: '#a8b2c6', horse: '#e6ecf6',
  skin: '#3a52c4', skinDark: '#2a3a96', claw: '#5ae8ff', flame: ['#1aa8ff', '#38d2ff', '#0c84e8'],
};

// ---------------------------------------------------------------- forma humana: armadura
// cores da roupa (camisa, colete, calça, botas) por baixo das peças
export const ARMOR_COLORS = { camisa: '#262c4a', colete: '#2f375a', calca: '#1b1f36', botas: '#191c30' };

function spike(K, where, pos, len, rot, color = C.spike) {
  // espinho afinando: três blocos ao longo do eixo Y local
  const g = K.pivot(where, pos, rot);
  const w = Math.max(0.17, len * 0.4);
  K.box(g, [0, len * 0.16, 0], [w, len * 0.36, w], color);
  K.box(g, [0, len * 0.5, 0], [w * 0.68, len * 0.34, w * 0.68], color);
  K.box(g, [0, len * 0.82, 0], [w * 0.34, len * 0.3, w * 0.34], color, { line: false });
}

export function buildArmor(K) {
  // ombreiras: duas camadas inclinadas, borda ciano, três espinhos e rachaduras vermelhas
  for (const [b, s] of [['ombro_E', 1], ['ombro_D', -1]]) {
    K.box(b, [s * 0.1, 0.24, 0], [0.8, 0.3, 0.86], C.armor, { r: [0, 0, -s * 0.22] });
    K.box(b, [s * 0.22, 0.02, 0], [0.72, 0.2, 0.88], C.plate, { r: [0, 0, -s * 0.5] });
    K.box(b, [s * 0.47, -0.12, 0], [0.06, 0.1, 0.9], C.edge, { glow: 1.8, line: false, r: [0, 0, -s * 0.5] });
    K.box(b, [s * 0.1, 0.26, 0.44], [0.74, 0.07, 0.04], C.edge, { glow: 1.8, line: false, r: [0, 0, -s * 0.22] });
    K.box(b, [s * 0.1, 0.26, -0.44], [0.74, 0.07, 0.04], C.edge, { glow: 1.8, line: false, r: [0, 0, -s * 0.22] });
    K.box(b, [s * 0.05, 0.4, 0.15], [0.3, 0.03, 0.04], C.red, { line: false, r: [0, 0, s * 0.5] });
    K.box(b, [s * 0.2, 0.36, -0.1], [0.26, 0.03, 0.04], C.red, { line: false, r: [0, 0.6, -s * 0.4] });
    spike(K, b, [s * -0.05, 0.38, -0.18], 0.6, [0, 0, -s * 0.25]);
    spike(K, b, [s * 0.22, 0.34, 0.08], 0.5, [0.2, 0, -s * 0.7]);
    spike(K, b, [s * 0.4, 0.14, -0.12], 0.42, [-0.2, 0, -s * 1.05]);
  }
  // peitoral: placa, peitos, abdome em gomos, V ciano, gema e rachaduras
  K.box('tronco', [0, 0.6, 0.35], [1.12, 1.0, 0.1], C.armor);
  K.box('tronco', [0, 0.6, -0.35], [1.12, 1.0, 0.1], C.armor);
  for (const s of [1, -1]) {
    K.box('tronco', [s * 0.28, 0.86, 0.42], [0.5, 0.34, 0.08], C.plate, { r: [0, s * 0.12, 0] });
    K.box('tronco', [s * 0.3, 0.8, 0.47], [0.34, 0.03, 0.03], C.red, { line: false, r: [0, 0, s * 0.35] });
    K.box('tronco', [s * 0.4, 0.5, 0.42], [0.24, 0.03, 0.03], C.red, { line: false, r: [0, 0, -s * 0.6] });
    K.box('tronco', [s * 0.16, 0.66, 0.465], [0.04, 0.42, 0.03], C.edge, { glow: 1.6, line: false, r: [0, 0, s * 0.45] });
  }
  for (let i = 0; i < 3; i++) K.box('tronco', [0, 0.5 - i * 0.17, 0.42], [0.58 - i * 0.08, 0.13, 0.07], C.plate);
  K.box('tronco', [0, 0.9, 0.48], [0.2, 0.2, 0.06], C.edge, { glow: 2.4, line: false, r: [0, 0, Math.PI / 4] });
  K.box('tronco', [0, 0.9, 0.46], [0.28, 0.28, 0.04], C.dark, { r: [0, 0, Math.PI / 4] });
  // gola alta
  K.box('tronco', [0, 1.13, 0.28], [0.76, 0.24, 0.12], C.plate, { r: [-0.3, 0, 0] });
  K.box('tronco', [0, 1.15, -0.3], [0.84, 0.3, 0.12], C.plate);
  K.sym('tronco', [0.4, 1.13, 0], [0.12, 0.26, 0.54], C.plate);
  // cinto com fivela de cabeça de cavalo
  K.box('cintura', [0, 0.38, 0], [1.1, 0.17, 0.76], C.plate);
  K.box('cintura', [0, 0.36, 0.39], [0.38, 0.34, 0.04], C.edge, { glow: 1.8, line: false });
  K.box('cintura', [0, 0.36, 0.41], [0.31, 0.27, 0.05], C.silver);
  K.box('cintura', [0, 0.4, 0.45], [0.09, 0.15, 0.04], C.horse, { line: false });
  K.box('cintura', [0.035, 0.32, 0.46], [0.07, 0.07, 0.04], C.horse, { line: false });
  K.box('cintura', [-0.03, 0.48, 0.45], [0.04, 0.07, 0.04], C.horse, { line: false, r: [0, 0, 0.3] });
  // faldas: tabardo da frente pontudo e placas dos lados com borda ciano
  K.box('cintura', [0, 0.02, 0.38], [0.36, 0.62, 0.06], C.armor);
  K.box('cintura', [0, -0.3, 0.38], [0.25, 0.25, 0.06], C.armor, { r: [0, 0, Math.PI / 4] });
  K.sym('cintura', [0.19, 0.02, 0.4], [0.04, 0.62, 0.04], C.edge, { glow: 1.6, line: false });
  K.box('cintura', [0, 0.05, 0.415], [0.03, 0.4, 0.03], C.red, { line: false });
  for (const s of [1, -1]) {
    K.box('cintura', [s * 0.42, 0.12, 0.2], [0.34, 0.46, 0.08], C.plate, { r: [0, s * 0.55, s * 0.12] });
    K.box('cintura', [s * 0.46, 0.0, 0.18], [0.36, 0.3, 0.08], C.armor, { r: [0, s * 0.55, s * 0.16] });
    K.box('cintura', [s * 0.5, -0.15, 0.2], [0.34, 0.05, 0.1], C.edge, { glow: 1.6, line: false, r: [0, s * 0.55, s * 0.16] });
  }
  // braçadeiras com espinhos e luvas
  K.sym('antebraco_E', [0, -0.36, 0], [0.52, 0.46, 0.54], C.armor);
  for (const y of [-0.13, -0.6]) K.sym('antebraco_E', [0, y, 0], [0.57, 0.06, 0.59], C.edge, { glow: 1.6, line: false });
  K.sym('antebraco_E', [0.27, -0.36, 0.12], [0.03, 0.3, 0.04], C.red, { line: false, r: [0, 0, 0.3] });
  for (const [s, b] of [[1, 'antebraco_E'], [-1, 'antebraco_D']]) {
    spike(K, b, [s * 0.24, -0.22, -0.05], 0.34, [0, 0, -s * 1.25]);
    spike(K, b, [s * 0.24, -0.4, 0.04], 0.3, [0, 0, -s * 1.35]);
    spike(K, b, [s * 0.24, -0.56, -0.08], 0.26, [0, 0, -s * 1.45]);
  }
  K.sym('mao_E', [0, -0.04, 0], [0.5, 0.18, 0.5], C.armor);
  // joelheiras com espinho, grevas e tornozeleira ciano
  K.sym('canela_E', [0, 0.0, 0.2], [0.5, 0.42, 0.2], C.plate);
  K.sym('canela_E', [0, -0.2, 0.3], [0.46, 0.05, 0.04], C.edge, { glow: 1.6, line: false });
  for (const [s, b] of [[1, 'canela_E'], [-1, 'canela_D']]) {
    spike(K, b, [0, 0.12, 0.3], 0.36, [0.9, 0, 0]);
    spike(K, b, [s * 0.26, -0.3, -0.02], 0.3, [0, 0, -s * 1.2]);
  }
  K.sym('canela_E', [0, -0.42, 0.02], [0.52, 0.44, 0.54], C.armor);
  K.sym('canela_E', [0.27, -0.42, 0.1], [0.03, 0.3, 0.04], C.red, { line: false, r: [0, 0, -0.3] });
  K.sym('canela_E', [0, -0.66, 0], [0.56, 0.07, 0.58], C.edge, { glow: 1.8, line: false });
  K.sym('coxa_E', [0, -0.35, 0.27], [0.4, 0.45, 0.06], C.plate);
}

// ---------------------------------------------------------------- forma híbrida
// só o demônio: a armadura já está no corpo (buildArmor, roupa da forma humana)
export const DEMON_COLORS = { pele: C.skin, cabelo: '#141a3a', olhos: '#6af0ff' };
export function buildDemon(K) {
  // chifres escuros que saem das têmporas e curvam para trás
  K.chain('cabeca', [[0.46, 0.9, 0.12, 0.17], [0.56, 1.08, 0.04, 0.15], [0.6, 1.28, -0.08, 0.13], [0.56, 1.46, -0.22, 0.1], [0.46, 1.58, -0.36, 0.08], [0.36, 1.62, -0.5, 0.06]], C.dark);
  K.sym('cabeca', [0.5, 1.4, -0.16], [0.04, 0.2, 0.04], C.edge, { glow: 1.4, line: false, r: [0.5, 0, -0.3] });
  // orelhas pontudas para trás
  K.sym('cabeca', [0.62, 0.62, -0.08], [0.08, 0.16, 0.34], C.skin, { r: [0.5, 0.35, 0] });
  K.sym('cabeca', [0.64, 0.7, -0.3], [0.06, 0.1, 0.24], C.skin, { r: [0.7, 0.35, 0] });
  // olhos ciano acesos, sobrancelha pesada, presas e barba azul
  K.sym('cabeca', [0.24, 0.53, 0.575], [0.26, 0.14, 0.04], '#3ae0ff', { glow: 1.6, line: false });
  K.box('cabeca', [0, 0.68, 0.58], [0.9, 0.08, 0.08], C.skinDark, { r: [-0.15, 0, 0] });
  K.sym('cabeca', [0.13, 0.22, 0.575], [0.06, 0.14, 0.05], '#f4f0e8', { line: false });
  K.box('cabeca', [0, 0.1, 0.46], [0.6, 0.16, 0.2], '#22308a');
  K.box('cabeca', [0, 0.0, 0.5], [0.4, 0.16, 0.14], '#22308a', { r: [0.25, 0, 0] });
  K.sym('cabeca', [0.3, 0.2, 0.44], [0.12, 0.3, 0.14], '#22308a');
  // juba de fogo ciano atrás da cabeça e descendo pelas costas
  crest(K, 'cabeca', [[1.0, 0.0, 0.85, 0.15], [1.02, -0.3, 1.05, 0.45], [0.82, -0.5, 1.0, 0.85], [0.52, -0.56, 0.85, 1.15], [0.9, -0.25, 0.8, 0.5, 0.34], [0.9, -0.25, 0.8, 0.5, -0.34], [0.6, -0.45, 0.7, 0.9, 0.36], [0.6, -0.45, 0.7, 0.9, -0.36]]);
  crest(K, 'tronco', [[1.12, -0.4, 0.95, 1.0], [0.88, -0.44, 0.8, 1.2], [0.62, -0.44, 0.62, 1.3], [1.05, -0.38, 0.7, 1.05, 0.34], [1.05, -0.38, 0.7, 1.05, -0.34]]);
  // cauda de chama
  P.tail(K, { tail: '#0a9cff', alt: '#1ec4ff', tip: '#5aeaff' }, { n: 7, size: 0.3, len: 0.38, droop: -1.05, curl: 0.12, glow: 1.4, tuft: true, tipGlow: 1.6, speed: 2.6, amp: 0.2 });
  // mãos de garra (unhas ciano) e pés de pata com garras
  K.sym('mao_E', [0, -0.12, 0.02], [0.46, 0.38, 0.46], C.skin);
  for (const x of [-0.14, 0, 0.14]) K.sym('mao_E', [x, -0.42, 0.12], [0.09, 0.28, 0.1], C.claw, { r: [0.35, 0, 0], glow: 1.6 });
  K.sym('mao_E', [0.22, -0.3, 0.12], [0.08, 0.2, 0.09], C.claw, { r: [0.3, 0, 0.5], glow: 1.6 });
  K.sym('pe_E', [0, -0.1, 0.2], [0.56, 0.28, 0.72], C.skinDark);
  for (const x of [-0.17, 0, 0.17]) K.sym('pe_E', [x, -0.18, 0.62], [0.1, 0.12, 0.22], C.claw, { glow: 1.6 });
  // veias ciano no braço
  K.sym('braco_E', [0.24, -0.3, 0.12], [0.03, 0.34, 0.03], C.claw, { glow: 1.4, line: false, r: [0, 0, 0.25] });
}
// forma híbrida completa (armadura + demônio), para a folha de formas
export function buildHybrid(K) {
  buildArmor(K);
  buildDemon(K);
}

// ---------------------------------------------------------------- forma completa: corcel
const STEED = { scale: 1.0, tall: 1.12, back: -0.95 }; // tamanho do corcel e recuo (a cabeça fica perto do centro do lutador)
const _hsl = {};
const _c = new THREE.Color();
const lerp = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), Math.min(1, Math.max(0, t)));
// troca as cores da Besta Completa (pelo marfim-lilás, armadura carmesim, chifres de osso) pelas do corcel
function recolorQuad(geo, part) {
  const g = geo.clone();
  const col = g.attributes.color;
  const pos = g.attributes.position;
  const lower = /^(jarrete|pata)_/.test(part);
  const head = part === 'cabeca' || part === 'mandibula';
  for (let i = 0; i < col.count; i++) {
    _c.setRGB(col.getX(i), col.getY(i), col.getZ(i)); // valores crus (lineares), como o laboratório grava
    _c.getHSL(_hsl);
    const { h, s, l } = _hsl;
    let out;
    // o chifre grande da Besta (carmesim, dos lados do alto da cabeça) some: o corcel tem chifres-orelha
    if (part === 'cabeca' && pos.getY(i) > 0.85 && Math.abs(pos.getX(i)) > 0.48 && s > 0.6 && (h > 0.9 || h < 0.03)) {
      pos.setXYZ(i, 0, 0.6, -0.1);
      out = new THREE.Color('#0c0e2c');
    } else if (l < 0.035) out = new THREE.Color('#06081a'); // boca e narinas
    else if (s > 0.6 && (h > 0.9 || h < 0.03)) out = lerp('#0c0e2c', '#3a4690', (l - 0.04) / 0.5); // placas carmesim → azul-noite
    else if (head && s > 0.9 && h > 0.1 && h < 0.17) out = new THREE.Color('#6af0ff').multiplyScalar(2.4); // olhos
    else if (h > 0.02 && h < 0.17 && s > 0.14) {
      // osso: chifres (alto na cabeça) escuros; dentes e garras claros
      out = lerp('#a8b4c8', '#f4f6fa', l);
    } else if (lower) out = lerp('#10143c', '#26357e', (l - 0.4) / 0.6); // patas azul-noite
    else out = lerp('#1f3aa6', '#5c98ee', (l - 0.4) / 0.6); // pelo azul
    col.setXYZ(i, out.r, out.g, out.b);
  }
  col.needsUpdate = true;
  pos.needsUpdate = true;
  g.computeBoundingSphere();
  return g;
}

const quadMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.18 });
// tempo de golpe (release) das ações do laboratório, para casar com o golpe da luta
const LAB_RELEASE = { lobo_j1: 0.14, lobo_j2: 0.175, lobo_j3: 0.225, lobo_dash: 0.09, lobo3: 0.3, lobo4: 0.22, lobo0: 0.23 };
const LAB_DUR = { lobo_j1: 0.41, lobo_j2: 0.48, lobo_j3: 0.6, lobo_dash: 0.52, lobo3: 0.87, lobo4: 0.86, lobo0: 0.79 };
// golpe da luta → ação do corcel
export function steedAction(clip) {
  const base = clip.split('·').slice(0, 2).join('·');
  if (clip.startsWith('L·Fatal')) return 'lobo4';
  if (/Jab|Estocada/.test(base)) return 'lobo_j1';
  if (/Direto|Chute lateral|Garras/.test(base)) return 'lobo_j2';
  if (/Gancho|Chute circular|Varredura/.test(base)) return 'lobo_j3';
  if (/Avanço|Mergulho|Giro/.test(base)) return 'lobo_dash';
  if (/Rugido|Invocar|Transformar|Vitória|Ímã/.test(base)) return 'lobo3';
  if (/Golpe no chão/.test(base)) return 'lobo4';
  if (/Disparo|Arremesso/.test(base)) return 'lobo0';
  if (/Queda/.test(base)) return 'death';
  if (/Andar|Recuo/.test(base)) return 'walk';
  return 'idle';
}

// peças low-poly do corcel (no estilo do corpo da Besta): pirâmides de espinho e línguas de fogo
const coneGeo = new THREE.ConeGeometry(1, 1, 4, 1).translate(0, 0.5, 0); // base na origem, ponta em +Y
const spikeMat = new THREE.MeshStandardMaterial({ color: '#141738', roughness: 0.5, metalness: 0.25, flatShading: true });
// (o pós-processamento aplica ACES em tudo: tons mais baixos mantêm o ciano saturado)
const flameMats = [['#0090ff', 0.62], ['#00c4ff', 0.7], ['#006ce0', 0.62], ['#20e4ff', 1.05]].map(([c, k]) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) }));
function cone(parent, pos, rot, r, h, mat) {
  const m = new THREE.Mesh(coneGeo, mat);
  m.position.set(...pos);
  m.rotation.set(rot[0], rot[1], rot[2], 'YXZ');
  m.scale.set(r, h, r);
  m.castShadow = mat === spikeMat;
  parent.add(m);
  return m;
}
// espinho em pirâmide (aponta para +Y do pivô)
const pyramid = (parent, pos, rot, len, r = len * 0.32) => cone(parent, pos, [rot[0], rot[1] + Math.PI / 4, rot[2]], r, len, spikeMat);
// crina de fogo: línguas [y, z, altura, inclinação para trás, x] presas num osso, tremulando
function crest(K, where, list) {
  const piv = [];
  list.forEach(([y, z, h, tilt, x = 0], i) => {
    const g = K.pivot(where, [x, y, z], [-tilt, 0, (i % 2 ? 1 : -1) * 0.1]);
    cone(g, [0, 0, 0], [0, Math.PI / 4, 0], 0.26 * Math.min(1, h + 0.2), h, flameMats[i % 3]);
    cone(g, [0.1, h * 0.1, 0.04], [0, 0.3, -0.45], 0.14, h * 0.62, flameMats[(i + 1) % 3]);
    cone(g, [-0.1, h * 0.05, -0.04], [0, 0.6, 0.4], 0.13, h * 0.5, flameMats[(i + 2) % 3]);
    cone(g, [0, h * 0.35, 0], [0, 0, 0], 0.1, h * 0.75, flameMats[3]);
    piv.push([g, i]);
  });
  K.anim((t) => piv.forEach(([g, i]) => {
    g.scale.y = 1 + Math.sin(t * 11 + i * 1.7) * 0.12 + Math.sin(t * 19 + i) * 0.05;
    g.rotation.x = g.userData.rest.x + Math.sin(t * 4 + i * 0.9) * 0.08;
  }));
}

// Veste a Besta Completa do laboratório como o corcel (cores, crina e cauda de fogo, espinhos,
// veias). Usada aqui e no mundo aberto (transformations/forms.js). Devolve as peças e animações.
export function dressSteed(rig) {
  for (const p of rig.parts) {
    const m = rig.meshes[p.id];
    m.geometry = recolorQuad(m.geometry, p.id);
    m.material = quadMat;
    m.castShadow = true;
  }
  // peças: crina e cauda de fogo ciano, espinhos azul-noite com rachaduras vermelhas, veias ciano
  const K = new Kit({ bones: rig.joints });
  const J = rig.joints;
  // crina: da testa, descendo pela nuca e pelas costas até a metade (diminuindo)
  crest(K, 'cabeca', [[1.05, -0.2, 1.1, 0.3], [1.1, -0.5, 1.3, 0.5], [0.95, -0.78, 1.15, 0.75], [1.0, -0.4, 0.9, 0.4, 0.3], [1.0, -0.4, 0.9, 0.4, -0.3]]);
  crest(K, 'pescoco', [[1.05, -0.5, 1.25, 0.75], [0.82, -0.6, 1.15, 0.9], [0.58, -0.56, 1.05, 1.0], [0.34, -0.5, 0.95, 1.1]]);
  crest(K, 'peitoral', [[1.18, -0.45, 0.95, 0.95], [1.1, -0.8, 0.85, 1.0]]);
  crest(K, 'dorso', [[1.1, 0.1, 0.8, 1.0], [1.12, -0.25, 0.68, 1.05], [1.06, -0.6, 0.55, 1.1], [0.98, -0.9, 0.42, 1.15]]);
  crest(K, 'cauda_meio', [[0.3, 0, 0.9, -0.2], [0.6, 0.05, 1.0, -0.1]]);
  crest(K, 'cauda_ponta', [[0.5, 0, 1.15, 0], [1.0, 0.05, 1.05, 0.2], [1.4, 0.05, 0.85, 0.4]]);
  // chifres-orelha escuros
  for (const s of [1, -1]) pyramid(J.cabeca, [s * 0.34, 0.9, -0.05], [-0.3, 0, -s * 0.25], 0.8, 0.17);
  // espinhos azul-noite com rachaduras vermelhas: peito, ombros e garupa
  const crack = (where, pos, size, r) => K.box(where, pos, size, C.red, { glow: 1.15, line: false, r });
  for (const s of [1, -1]) {
    for (const [y, z] of [[0.45, 0.66], [0.12, 0.66]]) {
      pyramid(J.peitoral, [s * 0.36, y, z], [1.3, s * 0.5, 0], 0.62);
      crack('peitoral', [s * 0.36, y - 0.1, z + 0.06], [0.34, 0.035, 0.035], [0, 0, s * 0.5]);
    }
    for (const [y, z] of [[0.95, 0.25], [0.7, 0.02], [0.45, -0.22]]) {
      pyramid(J.peitoral, [s * 0.74, y, z], [0.2, 0, -s * 1.45], 0.6);
      crack('peitoral', [s * 0.82, y - 0.05, z - 0.14], [0.035, 0.035, 0.42], [0.35, 0, 0]);
      crack('peitoral', [s * 0.82, y - 0.16, z + 0.06], [0.035, 0.28, 0.035], [0.5, 0, 0]);
    }
    for (const [y, z] of [[0.55, -0.35], [0.25, -0.62]]) {
      pyramid(J.garupa, [s * 0.66, y, z], [-0.2, 0, -s * 1.4], 0.55);
      crack('garupa', [s * 0.74, y - 0.04, z], [0.035, 0.035, 0.46], [0.6, 0, 0]);
      crack('garupa', [s * 0.74, y, z], [0.035, 0.4, 0.035], [0.4, 0, 0]);
    }
  }
  // veias ciano nas patas azul-noite
  for (const id of Object.keys(J)) {
    const m = /^(perna|jarrete|pata)_\w+_(E|D)$/.exec(id);
    if (!m) continue;
    const s = m[2] === 'E' ? 1 : -1;
    if (m[1] === 'pata') {
      K.box(id, [s * 0.3, -0.05, 0.2], [0.03, 0.03, 0.4], C.claw, { glow: 1.5, line: false });
      continue;
    }
    for (const [x, z, h, r] of [[0.31, 0.1, 0.44, 0.2], [0.27, -0.16, 0.32, -0.3]]) {
      K.box(id, [s * x, -0.3, z], [0.035, h, 0.035], C.claw, { glow: 1.5, line: false, r: [r, 0, s * r * 0.5] });
    }
  }
  const extras = K.build();
  return { K, extras };
}

export function buildSteed(fighter) {
  const rig = FRUTOMythBeast.create(THREE, FRUTOModels, DATA, 'completa', 0);
  rig.root.scale.set(STEED.scale, STEED.scale * STEED.tall, STEED.scale); // um pouco mais alto que a Besta: pernas de cavalo
  const holder = new THREE.Group();
  holder.name = 'corcel';
  holder.position.z = STEED.back;
  holder.add(rig.root);
  holder.visible = false;
  fighter.scene.add(holder);
  const { K, extras } = dressSteed(rig);
  const J = rig.joints;
  let phase = 0;
  let clock = 0;
  return {
    rig,
    set visible(v) {
      holder.visible = v;
    },
    get visible() {
      return holder.visible;
    },
    // anima o corcel pelo golpe que o lutador (escondido) está fazendo agora
    update(dt) {
      if (!holder.visible) return;
      clock += dt;
      for (const a of K.anims) a(clock);
      const act = fighter.current;
      const clip = act?.getClip()?.name ?? 'L·Guarda';
      const id = steedAction(clip);
      let t = clock;
      let gait = 0;
      if (id === 'walk') {
        const dir = Math.sign(act?.timeScale ?? 1) || 1;
        gait = 0.5;
        phase += dt * FRUTOMythBeast.strideRate('completa', gait) * dir;
      } else if (id === 'death') t = Math.min(1.5, act?.time ?? 0);
      else if (LAB_RELEASE[id]) {
        const key = clip.startsWith('L·Fatal') ? clip.split('·').slice(0, 3).join('·') : clip.split('·').slice(0, 2).join('·');
        const rel = ANIMS[key]?.release ?? 0.2;
        t = Math.min(LAB_DUR[id] * 0.98, (act?.time ?? 0) * (LAB_RELEASE[id] / rel));
      }
      FRUTOMythBeast.animate(THREE, FRUTOMotion, DATA, rig, {
        id, t, clock, phase, gait, drive: gait, runBlend: 0, flying: false, grounded: true, air: 0, landing: 0, glideMix: 0,
      });
      // pescoço mais erguido, de cavalo (a cabeça volta a olhar para a frente)
      if (id !== 'death') {
        J.pescoco.rotation.x -= 0.32;
        J.cabeca.rotation.x += 0.22;
      }
    },
    dispose() {
      holder.removeFromParent();
      for (const p of rig.parts) rig.meshes[p.id].geometry.dispose();
      extras.forEach((m) => m.geometry.dispose());
    },
  };
}
