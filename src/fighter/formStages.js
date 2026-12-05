// Estágios de forma no jogo de luta: 0 Humana, 1 Híbrida, 2 Completa.
//   Humana   — o lutador com a roupa da fruta (o Cavalo Demônio veste a armadura do Cavaleiro do Abismo).
//   Híbrida  — Fúria 50%: Besta, Fênix, Dragão Oriental e Dragão Ocidental usam as híbridas que já
//              existem no laboratório (labHybrids.js); o Cavalo Demônio vira o demônio de armadura.
//   Completa — Fúria 100%: a forma completa da fruta (fruitForms.js; no Cavalo, o corcel de quatro patas).
// Um só dono do tamanho e da pintura do corpo, para as camadas (roupa → híbrida → completa) não brigarem.

import { Kit, createForm } from './fruitForms.js';
import { hasLabHybrid, dressLabHybrid } from './labHybrids.js';
import { ARMOR_COLORS, DEMON_COLORS, buildArmor, buildDemon } from './cavaloForms.js';

// roupa da forma humana (só quem tem uma)
const OUTFITS = {
  cavalo_demonio: { nome: 'Cavaleiro do Abismo', colors: ARMOR_COLORS, build: buildArmor },
};
// híbridas: lab = a do laboratório; build = peças próprias
export const HYBRIDS = {
  besta: { nome: 'Besta Híbrida', size: 1.08, style: 'fera', lab: true },
  fenix: { nome: 'Fênix Híbrida', size: 1.04, style: null, lab: true },
  dragao_oriental: { nome: 'Dragão Oriental Híbrido', size: 1.06, style: null, lab: true },
  dragao_ocidental: { nome: 'Dragão Ocidental Híbrido', size: 1.08, style: null, lab: true },
  cavalo_demonio: { nome: 'Demônio do Abismo', size: 1.08, style: 'fera', build: buildDemon, colors: DEMON_COLORS, hideLook: true },
};
export const hasHybrid = (fruitId) => !!HYBRIDS[fruitId];
export const outfitOf = (fruitId) => OUTFITS[fruitId] ?? null;

// peças Kit escondíveis
function kitLayer(fighter, build) {
  const K = new Kit(fighter);
  build(K);
  const meshes = K.build();
  let on = false;
  const show = (v) => {
    on = v;
    meshes.forEach((m) => (m.visible = v));
    K.root.forEach((o) => (o.visible = v));
  };
  show(false);
  return {
    show,
    get on() {
      return on;
    },
    anim(t) {
      if (on) for (const a of K.anims) a(t);
    },
    dispose() {
      meshes.forEach((m) => {
        m.removeFromParent();
        m.geometry.dispose();
      });
      K.root.forEach((o) => o.removeFromParent());
    },
  };
}

export function createStages(fighter, fruitId) {
  fighter.baseScale ??= fighter.scene.scale.x;
  const baseScale = fighter.baseScale;
  const outfitDef = OUTFITS[fruitId];
  const hybridDef = HYBRIDS[fruitId];
  const outfit = outfitDef ? kitLayer(fighter, outfitDef.build) : null;
  let hybrid = null; // criada na primeira vez
  let full = null;
  let stage = 0;
  let k = 1; // tamanho atual (lerp)
  let t = 0;

  const colorsFor = (st) => {
    const c = { ...fighter.colors, ...(outfitDef?.colors ?? {}) };
    if (st === 1 && hybridDef?.colors) Object.assign(c, hybridDef.colors);
    if (st === 2 && full) Object.assign(c, full.def.colors);
    return c;
  };
  function hybridLayer() {
    if (hybrid || !hybridDef) return hybrid;
    if (hybridDef.lab && hasLabHybrid(fruitId)) {
      const pele = colorsFor(0).pele ?? '#c98a5a';
      const h = dressLabHybrid(fighter, fruitId, pele);
      h.setVisible(false);
      hybrid = { show: (v) => h.setVisible(v), anim: (tt) => h.update(tt), dispose: () => h.dispose() };
    } else if (hybridDef.build) hybrid = kitLayer(fighter, hybridDef.build);
    return hybrid;
  }
  function fullForm() {
    full ??= createForm(fighter, fruitId, { ownScale: false });
    return full;
  }

  function apply() {
    const st = stage;
    if (st === 2) {
      outfit?.show(false);
      hybrid?.show(false);
      fullForm()?.on();
      return;
    }
    if (full?.active) full.off();
    outfit?.show(true);
    hybrid?.show(st === 1);
    if (st === 1) hybridLayer()?.show(true);
    fighter.paint(colorsFor(st));
    fighter.look?.setVisible(!(st === 1 && hybridDef?.hideLook));
  }
  // pré-carrega as formas (a transformação no meio da luta não engasga)
  hybridLayer();
  fullForm();
  apply();

  const sizeOf = (st) => (st === 2 ? full?.def.size ?? 1 : st === 1 ? hybridDef?.size ?? 1 : 1);
  const hoverOf = (st) => (st === 2 ? full?.def.hover ?? 0 : 0);

  return {
    fruitId,
    fighter,
    get stage() {
      return stage;
    },
    get hasHybrid() {
      return !!hybridDef;
    },
    get active() {
      return stage > 0;
    },
    // jeito de se mover do estágio atual (fera, colosso, voo, serpente) ou null
    get style() {
      return stage === 2 ? full?.style ?? null : stage === 1 ? hybridDef?.style ?? null : null;
    },
    nome(st = stage) {
      if (st === 2) return null; // a luta usa o nome do kit da fruta
      if (st === 1) return hybridDef?.nome ?? 'Híbrida';
      return 'Humana';
    },
    set(st) {
      st = Math.max(0, Math.min(2, st | 0));
      if (st === 1 && !hybridDef) st = 0;
      if (st === stage) return;
      stage = st;
      apply();
    },
    // as cores base mudaram (customização): repinta o estágio atual
    repaint() {
      apply();
    },
    update(dt) {
      t += dt;
      const target = sizeOf(stage);
      k += (target - k) * Math.min(1, dt * 7);
      fighter.scene.scale.setScalar(baseScale * k);
      const hv = hoverOf(stage);
      fighter.scene.position.y = hv ? hv + Math.sin(t * 2.2) * 0.06 : 0;
      outfit?.anim(t);
      if (stage === 1) hybrid?.anim(t);
      full?.update(dt);
    },
    dispose() {
      full?.dispose();
      hybrid?.dispose();
      outfit?.dispose();
      fighter.paint(fighter.colors);
      fighter.look?.setVisible(true);
      fighter.scene.scale.setScalar(baseScale);
      fighter.scene.position.y = 0;
    },
  };
}
