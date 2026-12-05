// Visual do lutador (tela de customização): penteado, rosto/expressão, marcas/cicatrizes, cor do
// cabelo e cor dos olhos. As peças são caixas voxel presas ao osso da cabeça (seguem as animações)
// e as cores repintam as regiões do arquivo (cabelo, olhos). Fica salvo por jogador no aparelho.
//
// Rosto no espaço da cabeça: olhos em y 0,45..0,61 (x ±0,24), sobrancelha y≈0,68, nariz y≈0,39,
// boca y≈0,28, queixo y≈0,17; frente do rosto em z≈0,53; topo do cabelo do arquivo em y≈1,08.

import { Kit } from './fruitForms.js';

export const HAIR_STYLES = [
  ['original', 'Curto'], ['espetado', 'Espetado'], ['moicano', 'Moicano'], ['coque', 'Coque'],
  ['longo', 'Longo'], ['rabo', 'Rabo'], ['afro', 'Volumoso'], ['raspado', 'Raspado'],
];
export const FACES = [
  ['sereno', 'Sereno'], ['bravo', 'Bravo'], ['confiante', 'Confiante'],
  ['feliz', 'Feliz'], ['focado', 'Focado'], ['furioso', 'Furioso'],
];
export const MARKS = [
  ['nenhuma', 'Nenhuma'], ['olho', 'Cicatriz no olho'], ['bochecha', 'Corte'],
  ['x', 'Cicatriz em X'], ['guerra', 'Pintura de guerra'], ['tribal', 'Marcas tribais'],
];
export const HAIR_COLORS = ['#1a1418', '#4a2c1a', '#8a5a2a', '#e8c870', '#b3262f', '#ff7a1e', '#2a5ad8', '#eef2ff', '#3ccf6a', '#9a4ae0'];
export const EYE_COLORS = ['#5a2e0a', '#2a6ae8', '#3ccf6a', '#ffb020', '#e02a2a', '#9a4ae0', '#6fe0ff', '#c8ccd8'];

export const DEFAULT_LOOK = { cabelo: 'original', rosto: 'sereno', marca: 'nenhuma', corCabelo: '#1a1418', corOlhos: '#5a2e0a' };
const pick = (list) => list[Math.floor(Math.random() * list.length)];
export const randomLook = () => ({
  cabelo: pick(HAIR_STYLES)[0], rosto: pick(FACES)[0], marca: pick(MARKS)[0], corCabelo: pick(HAIR_COLORS), corOlhos: pick(EYE_COLORS),
});

const KEY = 'fruto-luta-visual';
export function loadLooks() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (Array.isArray(v) && v.length === 2) return v.map((l) => ({ ...DEFAULT_LOOK, ...l }));
  } catch {
    /* sem armazenamento */
  }
  return [{ ...DEFAULT_LOOK }, { ...DEFAULT_LOOK, cabelo: 'espetado', rosto: 'bravo', marca: 'olho', corCabelo: '#b3262f', corOlhos: '#e02a2a' }];
}
export function saveLooks(looks) {
  try {
    localStorage.setItem(KEY, JSON.stringify(looks));
  } catch {
    /* a escolha vale só nesta sessão */
  }
}

const hex = (c) => '#' + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const shade = (h, k) => hex(rgb(h).map((v) => v * k));
const SKIN = '#c98a5a';

// cores das regiões do arquivo: o cabelo raspado vira a pele escurecida (sombra da raiz)
export function lookColors(look, colors = {}) {
  const pele = colors.pele ?? SKIN;
  return {
    ...colors,
    cabelo: look.cabelo === 'raspado' || look.cabelo === 'moicano' ? hex(rgb(pele).map((v, i) => v * 0.55 + rgb(look.corCabelo)[i] * 0.25)) : look.corCabelo,
    olhos: look.corOlhos,
  };
}

// ---------------------------------------------------------------- peças
const HAIR = {
  original() {},
  raspado() {},
  espetado(K, c) {
    const S = [[0, 1.16, 0.25, 0.3, -0.6, 0], [0.28, 1.12, 0.18, 0.26, -0.5, -0.5], [-0.28, 1.12, 0.18, 0.26, -0.5, 0.5], [0.14, 1.2, -0.12, 0.3, 0.1, -0.3],
      [-0.14, 1.2, -0.12, 0.3, 0.1, 0.3], [0.42, 1.05, -0.2, 0.24, 0.3, -0.9], [-0.42, 1.05, -0.2, 0.24, 0.3, 0.9], [0, 1.12, -0.42, 0.26, 0.7, 0]];
    for (const [x, y, z, h, rx, rz] of S) {
      K.box('cabeca', [x, y + h * 0.35, z], [0.2, h + 0.12, 0.2], c.hair, { r: [rx, 0, rz] });
      K.box('cabeca', [x, y + h * 0.75, z], [0.12, 0.16, 0.12], c.light, { r: [rx, 0, rz], line: false });
    }
  },
  moicano(K, c) {
    for (let i = 0; i < 7; i++) {
      const z = 0.42 - i * 0.15;
      const h = 0.2 + Math.sin((i / 6) * Math.PI) * 0.26;
      K.box('cabeca', [0, 1.08 + h / 2, z], [0.22, h, 0.17], i % 2 ? c.hair : c.light, { r: [-0.25, 0, 0] });
    }
    K.box('cabeca', [0, 0.92, -0.58], [0.22, 0.4, 0.12], c.hair);
  },
  coque(K, c) {
    // cabelo puxado para trás, preso num coque alto com fita vermelha
    for (const x of [-0.3, -0.1, 0.1, 0.3]) K.box('cabeca', [x, 1.09, 0.02], [0.18, 0.07, 0.9], x % 0.2 ? c.hair : c.light, { line: false, r: [0.08, 0, 0] });
    K.box('cabeca', [0, 1.2, -0.3], [0.24, 0.16, 0.24], c.hair);
    K.box('cabeca', [0, 1.29, -0.3], [0.27, 0.06, 0.27], '#c8202a', { line: false });
    K.box('cabeca', [0, 1.45, -0.32], [0.44, 0.3, 0.4], c.hair, { r: [-0.2, 0, 0] });
    K.box('cabeca', [0.06, 1.55, -0.28], [0.22, 0.14, 0.22], c.light, { r: [-0.2, 0.4, 0], line: false });
    K.box('cabeca', [0, 1.4, -0.58], [0.2, 0.34, 0.12], c.hair, { r: [0.5, 0, 0] });
  },
  longo(K, c) {
    K.box('cabeca', [0, 0.46, -0.58], [1.16, 1.0, 0.16], c.hair);
    K.box('cabeca', [0, -0.02, -0.56], [0.9, 0.2, 0.14], c.light, { r: [0.15, 0, 0] });
    K.sym('cabeca', [0.6, 0.42, -0.12], [0.14, 0.86, 0.6], c.hair);
    K.sym('cabeca', [0.62, 0.0, -0.1], [0.12, 0.2, 0.36], c.light);
    K.box('cabeca', [0, 1.1, 0.0], [1.08, 0.1, 1.04], c.hair, { line: false });
  },
  rabo(K, c) {
    let node = K.pivot('cabeca', [0, 0.82, -0.56], [-0.5, 0, 0]);
    K.box(node, [0, 0, 0], [0.24, 0.24, 0.12], '#c8202a');
    const segs = [node];
    for (let i = 0; i < 4; i++) {
      const s = 0.26 - i * 0.04;
      K.box(node, [0, -0.17, -0.05], [s, 0.36, s], i % 2 ? c.light : c.hair);
      if (i < 3) {
        node = K.pivot(node, [0, -0.34, -0.04], [0.15, 0, 0]);
        segs.push(node);
      }
    }
    K.anim((t) => segs.forEach((g, i) => (g.rotation.z = g.userData.rest.z + Math.sin(t * 3 - i * 0.6) * 0.12)));
  },
  afro(K, c) {
    // cachos: blocos numa casca arredondada em volta do topo e da nuca (a testa fica livre)
    let n = 0;
    for (let a = 0; a < 6; a++) {
      const el = (a / 5) * 1.35; // do alto da cabeça até a lateral
      const ring = a === 0 ? 1 : 4 + a * 2;
      for (let k = 0; k < ring; k++) {
        const az = (k / ring) * Math.PI * 2;
        const x = Math.sin(el) * Math.sin(az) * 0.72;
        const z = Math.sin(el) * Math.cos(az) * 0.66 - 0.06;
        const y = 0.86 + Math.cos(el) * 0.52;
        if (z > 0.28 && y < 1.1) continue;
        K.box('cabeca', [x, y, z], [0.34, 0.3, 0.34], n++ % 3 ? c.hair : c.light, { r: [el * Math.cos(az), az, 0], line: n % 2 === 0 });
      }
    }
  },
};

const FACE = {
  sereno() {},
  bravo(K, c) {
    K.sym('cabeca', [0.22, 0.66, 0.565], [0.3, 0.07, 0.04], c.brow, { r: [0, 0, 0.32], line: false });
  },
  confiante(K, c) {
    K.box('cabeca', [0.22, 0.7, 0.565], [0.3, 0.06, 0.04], c.brow, { r: [0, 0, -0.18], line: false });
    K.box('cabeca', [-0.22, 0.665, 0.565], [0.3, 0.06, 0.04], c.brow, { r: [0, 0, 0.12], line: false });
    K.box('cabeca', [0, 0.28, 0.545], [0.3, 0.09, 0.03], c.skin, { line: false });
    K.box('cabeca', [0.02, 0.28, 0.56], [0.22, 0.04, 0.03], c.lip, { r: [0, 0, 0.18], line: false });
  },
  feliz(K, c) {
    K.box('cabeca', [0, 0.28, 0.545], [0.3, 0.09, 0.03], c.skin, { line: false });
    K.box('cabeca', [0, 0.26, 0.56], [0.2, 0.06, 0.03], c.mouth, { line: false });
    K.box('cabeca', [0, 0.275, 0.565], [0.16, 0.025, 0.03], '#f4eedc', { line: false });
    K.sym('cabeca', [0.12, 0.3, 0.56], [0.06, 0.04, 0.03], c.lip, { r: [0, 0, 0.5], line: false });
  },
  focado(K, c) {
    K.sym('cabeca', [0.24, 0.585, 0.57], [0.3, 0.07, 0.04], c.skin, { line: false }); // pálpebras baixas
    K.sym('cabeca', [0.23, 0.64, 0.575], [0.3, 0.06, 0.04], c.brow, { r: [0, 0, 0.08], line: false });
    K.box('cabeca', [0, 0.28, 0.545], [0.3, 0.09, 0.03], c.skin, { line: false });
    K.box('cabeca', [0, 0.28, 0.56], [0.18, 0.03, 0.03], c.lip, { line: false });
  },
  furioso(K, c) {
    K.sym('cabeca', [0.22, 0.655, 0.57], [0.32, 0.08, 0.04], c.brow, { r: [0, 0, 0.42], line: false });
    K.sym('cabeca', [0.24, 0.6, 0.565], [0.28, 0.04, 0.04], c.skin, { r: [0, 0, 0.3], line: false });
    K.box('cabeca', [0, 0.26, 0.55], [0.3, 0.13, 0.03], c.mouth, { line: false });
    K.box('cabeca', [0, 0.3, 0.56], [0.26, 0.035, 0.03], '#f4eedc', { line: false });
    K.box('cabeca', [0, 0.22, 0.56], [0.22, 0.03, 0.03], '#f4eedc', { line: false });
  },
};

const MARK = {
  nenhuma() {},
  olho(K, c) {
    for (const [y, h] of [[0.72, 0.14], [0.4, 0.14], [0.3, 0.08]]) K.box('cabeca', [0.3, y, 0.575], [0.05, h, 0.03], c.scar, { r: [0, 0, -0.12], line: false });
  },
  bochecha(K, c) {
    K.box('cabeca', [-0.33, 0.36, 0.555], [0.26, 0.045, 0.03], c.scar, { r: [0, 0, 0.6], line: false });
    for (const x of [-0.38, -0.29]) K.box('cabeca', [x, 0.36 + (x + 0.33) * 0.7, 0.56], [0.025, 0.08, 0.03], c.scar, { r: [0, 0, 0.6], line: false });
  },
  x(K, c) {
    K.box('cabeca', [0.33, 0.33, 0.555], [0.24, 0.045, 0.03], c.scar, { r: [0, 0, 0.7], line: false });
    K.box('cabeca', [0.33, 0.33, 0.556], [0.24, 0.045, 0.03], c.scar, { r: [0, 0, -0.7], line: false });
  },
  guerra(K) {
    for (const y of [0.41, 0.35]) K.sym('cabeca', [0.27, y, 0.555], [0.22, 0.035, 0.03], '#c8202a', { line: false });
    K.box('cabeca', [0, 0.72, 0.545], [0.06, 0.16, 0.03], '#c8202a', { line: false });
  },
  tribal(K) {
    K.sym('cabeca', [0.5, 0.55, 0.42], [0.03, 0.34, 0.06], '#2a6ae8', { line: false });
    K.sym('cabeca', [0.45, 0.4, 0.5], [0.12, 0.035, 0.03], '#2a6ae8', { r: [0, 0, -0.4], line: false });
    K.sym('cabeca', [0.45, 0.7, 0.5], [0.12, 0.035, 0.03], '#2a6ae8', { r: [0, 0, 0.4], line: false });
    K.box('cabeca', [0, 0.8, 0.545], [0.14, 0.035, 0.03], '#2a6ae8', { line: false });
    K.box('cabeca', [0, 0.85, 0.545], [0.035, 0.08, 0.03], '#2a6ae8', { line: false });
  },
};

// veste o visual no lutador (troca o anterior) e devolve { setVisible, update, dispose }
export function applyLook(fighter, look) {
  fighter.look?.dispose();
  const L = { ...DEFAULT_LOOK, ...look };
  const skin = fighter.colors?.pele ?? SKIN;
  const c = {
    hair: L.cabelo === 'raspado' ? shade(skin, 0.6) : L.corCabelo,
    light: shade(L.corCabelo, 1.35),
    brow: shade(L.corCabelo === '#eef2ff' ? '#8a8aa0' : L.corCabelo, 0.8),
    skin: shade(skin, 0.97),
    lip: shade(skin, 0.55),
    mouth: '#3a1418',
    scar: shade(skin, 0.6),
  };
  const K = new Kit(fighter);
  HAIR[L.cabelo]?.(K, c);
  FACE[L.rosto]?.(K, c);
  MARK[L.marca]?.(K, c);
  const meshes = K.build();
  let t = 0;
  let visible = true;
  const api = {
    look: L,
    setVisible(v) {
      visible = v;
      meshes.forEach((m) => (m.visible = v));
      K.root.forEach((o) => (o.visible = v));
    },
    update(dt) {
      t += dt;
      if (visible) for (const a of K.anims) a(t);
    },
    dispose() {
      meshes.forEach((m) => {
        m.removeFromParent();
        m.geometry.dispose();
      });
      K.root.forEach((o) => o.removeFromParent());
      if (fighter.look === api) fighter.look = null;
    },
  };
  fighter.look = api;
  return api;
}
