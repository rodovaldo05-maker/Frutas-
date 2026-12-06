// Formas montadas com peças voxel sobre o corpo do personagem (frutas novas no mundo aberto).
// As peças são as mesmas das formas do jogo de luta (fighter/fruitForms.js e cavaloForms.js):
// ficam presas nas juntas do corpo, seguem todas as animações humanas e o corpo ganha as
// cores da forma. Tigre Branco e Cavalo Demônio híbridos, Yete e Guardião completos.
// (Tigre e Cavalo completos são quadrúpedes do laboratório recoloridos: forms.js.)

import * as THREE from 'three';
import { Kit, P, FORMS as FIGHT } from '../fighter/fruitForms.js';
import { buildDemon, DEMON_COLORS } from '../fighter/cavaloForms.js';

// híbrida do Tigre Branco: orelhas, olhos dourados, listras, garras e cauda; o rosto continua
function buildTigerHybrid(K) {
  const c = { body: '#f4f0ea', inner: '#e8a0a8', claw: '#f4eedc', tail: '#f4f0ea', alt: '#1a1418', tip: '#1a1418' };
  P.ears(K, c, 'gato');
  for (const s of [1, -1]) for (let i = 0; i < 3; i++) K.box('cabeca', [s * 0.53, 0.35 + i * 0.22, 0.1 - i * 0.1], [0.04, 0.07, 0.42], '#1a1418', { r: [0.3, 0, 0], line: false });
  K.box('cabeca', [0, 0.92, 0.5], [0.16, 0.16, 0.06], '#ffd56a', { glow: 2.2, r: [0, 0, 0.78], line: false }); // marca dourada na testa
  P.ruff(K, ['#f0dca0', '#f4f0ea'], { n: 12, len: 0.4 });
  P.bands(K, '#1a1418');
  P.claws(K, c, { len: 0.3, glow: 0.8 });
  P.tail(K, c, { n: 8, size: 0.24, curl: 0.28, speed: 2 });
}

// cores por região do corpo (as mesmas chaves das formas da luta)
const REGION = {
  cabeca: 'pele', mao_E: 'pele', mao_D: 'pele', antebraco_E: 'pele', antebraco_D: 'pele',
  tronco: 'camisa', ombro_E: 'camisa', ombro_D: 'camisa', braco_E: 'camisa', braco_D: 'camisa',
  cintura: 'calca', coxa_E: 'calca', coxa_D: 'calca', canela_E: 'calca', canela_D: 'calca',
  pe_E: 'botas', pe_D: 'botas',
};

export const KIT_FORMS = {
  'tigre/hibrida': { nome: 'Tigre Branco Híbrido', size: 1.08, build: buildTigerHybrid, colors: { pele: '#f4f0ea', camisa: '#f4f0ea', calca: '#e8e0d4', botas: '#1a1418' }, hide: 'nada' },
  'cavalo/hibrida': { nome: 'Demônio do Abismo', size: 1.1, build: buildDemon, colors: { ...DEMON_COLORS, camisa: '#232842', calca: '#1b1f36', botas: '#191c30' }, hide: 'rosto' },
  'yete/completa': { nome: FIGHT.yeti.nome, size: FIGHT.yeti.size, build: FIGHT.yeti.build, colors: FIGHT.yeti.colors, hide: 'tudo' },
  'guardiao/completa': { nome: FIGHT.golem_guardiao.nome, size: FIGHT.golem_guardiao.size, build: FIGHT.golem_guardiao.build, colors: FIGHT.golem_guardiao.colors, hide: 'tudo' },
};
// Yete e Guardião só têm a forma completa no guia; a híbrida (se pedida) usa o mesmo corpo
KIT_FORMS['yete/hibrida'] = KIT_FORMS['yete/completa'];
KIT_FORMS['guardiao/hibrida'] = KIT_FORMS['guardiao/completa'];
export const hasKitForm = (fruitId, shape) => !!KIT_FORMS[`${fruitId}/${shape}`];

const paintMats = new Map();
const paintMat = (hex) => {
  if (!paintMats.has(hex)) paintMats.set(hex, new THREE.MeshStandardMaterial({ color: hex, roughness: 0.62, metalness: 0.06 }));
  return paintMats.get(hex);
};

// Monta a forma no corpo (body: { root, joints, meshes }). Devolve o mesmo formato dos traços
// leves da Besta: { light, species, shape, update(ctx), dispose() }.
export function createKitForm(body, fruitId, shape) {
  const def = KIT_FORMS[`${fruitId}/${shape}`];
  if (!def) return null;
  const segs = new Set(Object.values(body.meshes ?? {}));
  // o que já estava preso nas juntas antes das peças (roupa, rosto, cabelo, arma)
  const before = new Map();
  for (const [id, j] of Object.entries(body.joints)) before.set(id, [...j.children]);
  const K = new Kit({ bones: body.joints });
  def.build(K);
  const meshes = K.build();
  // esconde o que a forma cobre
  const hidden = [];
  for (const [id, list] of before) {
    for (const o of list) {
      if (segs.has(o) || !o.visible) continue;
      if (o.isBone || (o.type === 'Object3D' && !o.children.some((c) => c.isMesh))) continue; // juntas filhas
      if (Object.values(body.joints).includes(o)) continue;
      const hide = def.hide === 'tudo' || (def.hide === 'rosto' && id === 'cabeca');
      if (hide) {
        o.visible = false;
        hidden.push(o);
      }
    }
  }
  // pinta o corpo com as cores da forma
  const painted = [];
  for (const [id, m] of Object.entries(body.meshes ?? {})) {
    const hex = def.colors?.[REGION[id]];
    if (!hex || !m?.material) continue;
    painted.push([m, m.material]);
    m.material = paintMat(hex);
  }
  const baseScale = body.root.scale.x;
  let k = 1;
  return {
    light: true,
    kit: true,
    species: fruitId,
    shape,
    nome: def.nome,
    update(ctx) {
      for (const a of K.anims) a(ctx.clock);
      const dt = ctx.dt ?? 1 / 60;
      k += (def.size - k) * Math.min(1, dt * 7);
      body.root.scale.setScalar(baseScale * k);
    },
    dispose() {
      meshes.forEach((m) => {
        m.removeFromParent();
        m.geometry.dispose();
      });
      K.root.forEach((o) => o.removeFromParent());
      for (const o of hidden) o.visible = true;
      for (const [m, mat] of painted) m.material = mat;
      body.root.scale.setScalar(baseScale);
    },
  };
}
