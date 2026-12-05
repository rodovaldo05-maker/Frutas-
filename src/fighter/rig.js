// Esqueleto do lutador (contrato V4, seção 03): raiz, pelve (quadril), coluna (abdômen), peito,
// pescoço, cabeça, clavículas, braços, antebraços, mãos, coxas, canelas e pés. As medidas saem do
// FÍSICO; as peças (parts) só se encaixam nos ossos. Sockets de emissão são filhos dos ossos.
// Personagem olha para +z, lado D (direito) em -x, pés em y = 0.

export const BONES = [
  ['quadril', null], ['abdomen', 'quadril'], ['peito', 'abdomen'], ['pescoco', 'peito'], ['cabeca', 'pescoco'],
  ['clavicula_D', 'peito'], ['braco_D', 'clavicula_D'], ['antebraco_D', 'braco_D'], ['mao_D', 'antebraco_D'],
  ['clavicula_E', 'peito'], ['braco_E', 'clavicula_E'], ['antebraco_E', 'braco_E'], ['mao_E', 'antebraco_E'],
  ['coxa_D', 'quadril'], ['canela_D', 'coxa_D'], ['pe_D', 'canela_D'],
  ['coxa_E', 'quadril'], ['canela_E', 'coxa_E'], ['pe_E', 'canela_E'],
];
export const BONE_IDS = BONES.map(([id]) => id);

// Medidas [largura, altura, profundidade] de cada bloco do corpo, em unidades (~1 m).
const BASE = {
  pelvis: [0.62, 0.22, 0.34],
  waist: [0.58, 0.27, 0.32],
  chest: [0.8, 0.38, 0.4],
  neck: [0.22, 0.1, 0.22],
  head: [0.5, 0.5, 0.5],
  shoulder: [0.32, 0.29, 0.36],
  upper: [0.27, 0.36, 0.28],
  fore: [0.29, 0.32, 0.3],
  hand: [0.3, 0.25, 0.3],
  thigh: [0.31, 0.44, 0.34],
  shin: [0.27, 0.41, 0.3],
  foot: [0.27, 0.12, 0.42],
};
const TORSO = ['pelvis', 'waist', 'chest'];
const LIMBS = ['shoulder', 'upper', 'fore', 'hand', 'thigh', 'shin'];

// Os 7 tipos de corpo. torso/limb: largura e profundidade do tronco e dos membros; tall: altura
// do tronco; leg/arm: comprimento de pernas e braços; waist/hip: cintura e quadril; head: cabeça.
export const PHYSIQUES = {
  atletico: { nome: 'Atlético', torso: 1, limb: 1 },
  esguio: { nome: 'Esguio', torso: 0.86, limb: 0.82, tall: 1.03, leg: 1.04, arm: 1.02 },
  forte: { nome: 'Forte', torso: 1.12, limb: 1.16 },
  colosso: { nome: 'Colosso', torso: 1.3, limb: 1.34, tall: 1.1, leg: 1.06, arm: 1.06, head: 1.02 },
  compacto: { nome: 'Compacto', torso: 1.04, limb: 1.06, tall: 0.88, leg: 0.78, arm: 0.88, head: 1.05 },
  longilineo: { nome: 'Longilíneo', torso: 0.92, limb: 0.9, tall: 1.08, leg: 1.16, arm: 1.12 },
  robusto: { nome: 'Robusto', torso: 1.12, limb: 1.1, waist: 1.22, hip: 1.12, leg: 0.92, arm: 0.96 },
};
export const PHYSIQUE_IDS = Object.keys(PHYSIQUES);

const HEIGHT = { waist: 'tall', chest: 'tall', upper: 'arm', fore: 'arm', thigh: 'leg', shin: 'leg' };
export function dimsFor(physique = 'atletico', styleBody = {}) {
  const base = PHYSIQUES[physique] ?? PHYSIQUES.atletico;
  const ph = { ...base };
  for (const [k, v] of Object.entries(styleBody)) ph[k] = (ph[k] ?? 1) * v;
  const d = {};
  for (const [k, [w, h, z]] of Object.entries(BASE)) {
    if (k === 'head') {
      const hs = ph.head ?? 1;
      d[k] = [w * hs, h * hs, z * hs];
      continue;
    }
    let f = TORSO.includes(k) ? ph.torso : LIMBS.includes(k) || k === 'foot' ? ph.limb : 1;
    if (k === 'foot') f = 1 + (f - 1) * 0.5;
    const wx = k === 'waist' ? ph.waist ?? 1 : k === 'pelvis' ? ph.hip ?? 1 : k === 'chest' || k === 'shoulder' ? ph.chestW ?? 1 : 1;
    const hf = HEIGHT[k] ? ph[HEIGHT[k]] ?? 1 : 1;
    d[k] = [w * f * wx, h * hf, z * f * (k === 'waist' ? Math.sqrt(wx) : 1)];
  }
  return d;
}

export function skeletonFor(d) {
  const pv = {};
  const legLen = 0.1 + (d.thigh[1] - 0.02) + (d.shin[1] - 0.02) + 0.04 + d.foot[1] / 2;
  pv.quadril = [0, legLen, 0];
  pv.abdomen = [0, 0.06, 0];
  pv.peito = [0, d.waist[1], 0];
  pv.pescoco = [0, d.chest[1], 0];
  pv.cabeca = [0, d.neck[1] - 0.02, 0];
  for (const [s, sx] of [['D', -1], ['E', 1]]) {
    pv[`clavicula_${s}`] = [sx * d.chest[0] / 2, d.chest[1] * 0.78, 0];
    pv[`braco_${s}`] = [sx * d.shoulder[0] * 0.43, -0.06, 0];
    pv[`antebraco_${s}`] = [0, -(d.upper[1] - 0.02), 0];
    pv[`mao_${s}`] = [0, -(d.fore[1] - 0.01), 0];
    pv[`coxa_${s}`] = [sx * d.pelvis[0] * 0.267, -0.1, 0];
    pv[`canela_${s}`] = [0, -(d.thigh[1] - 0.02), 0];
    pv[`pe_${s}`] = [0, -(d.shin[1] - 0.02), 0];
  }
  return pv;
}

// Sockets: [osso, posição local]. Usados por efeitos (emissão) e por peças extras (chifres, cauda, asas).
export function socketsFor(d) {
  const h = d.head[0];
  const s = {
    mouth_emit: ['cabeca', [0, h * 0.2, h / 2 + 0.04]],
    olhos: ['cabeca', [0, h * 0.5, h / 2 + 0.03]],
    topo_cabeca: ['cabeca', [0, h, 0.02]],
    peito_emit: ['peito', [0, d.chest[1] * 0.55, d.chest[2] / 2 + 0.04]],
    costas: ['peito', [0, d.chest[1] * 0.62, -d.chest[2] / 2]],
    cauda: ['quadril', [0, -0.06, -d.pelvis[2] / 2]],
  };
  for (const [side, sx] of [['D', -1], ['E', 1]]) {
    s[`tempora_${side}`] = ['cabeca', [sx * h * 0.36, h * 0.86, 0.06]];
    s[`hand_emit_${side}`] = ['mao', [0, -d.hand[1] * 0.55, 0]];
    s[`punho_${side}`] = ['mao', [0, -d.hand[1] - 0.04, 0]];
    s[`apoio_${side}`] = ['pe', [0, -0.1, 0.06]];
    s[`garra_${side}`] = ['mao', [0, -d.hand[1] - 0.06, 0.06]];
    for (const k of ['hand_emit', 'punho', 'apoio', 'garra']) s[`${k}_${side}`][0] = `${s[`${k}_${side}`][0]}_${side}`;
  }
  return s;
}
