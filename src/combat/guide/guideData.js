// Guia Mestre de Combate V5.2 (22 frutas, 38 conjuntos de formas, 266 especiais) no jogo das ilhas.
// Os dados vêm do guia (data/guia-combate.json, extraído do TXT): nome, comando, ação, fases em
// ticks de 60 Hz, dano em D, recarga, vigor, eventos de contato, despertar e golpe fatal.
// Aqui ficam: o mapa de comandos (7 especiais por forma), a validação do loader (seção 14), a
// conversão de D para o dano do jogo e o formato de jogo de cada especial. O formato é deduzido do
// texto da ficha (ação + colisão) enquanto a fruta não recebe o lote próprio; o lote de cada fruta
// troca a dedução por OVERRIDES escritos à mão (animação, alcance e efeitos finais).

import GUIDE_DATA from '../../../data/guia-combate.json';

export const TICK_HZ = 60;
export const ticks = (s) => Math.max(1, Math.floor(s * TICK_HZ + 0.5)); // A2 §16
export const SLOTS = ['neutro', 'frente', 'tras', 'cima', 'baixo', 'segurar', 'ar'];
export const SLOT_INFO = {
  neutro: { seta: '●', nome: 'Toque' },
  frente: { seta: '→', nome: 'Frente' },
  tras: { seta: '←', nome: 'Trás' },
  cima: { seta: '↑', nome: 'Cima' },
  baixo: { seta: '↓', nome: 'Baixo' },
  segurar: { seta: '◉', nome: 'Segurar' },
  ar: { seta: '⤓', nome: 'No ar' },
};
// 1 D = 1% da vida padronizada. No jogo das ilhas a vida base é ~100 e os poderes antigos davam
// 20–48; 1 D vira 4,5 de dano antes dos multiplicadores de atributo, maestria e defesa.
export const D_UNIT = 4.5;
export const SPECIAL_CAP_D = 24; // teto de um especial não fatal (inclui resíduo)
export const M = 2.2; // 1 m do guia em unidades do mundo

export const GUIDE = Object.fromEntries(GUIDE_DATA.frutas.map((f) => [f.id, f]));
export const GUIDE_FRUITS = GUIDE_DATA.frutas.map((f) => f.id);
export const DRAGONS = new Set(['oriental', 'ocidental']);

// Formas do jogo das ilhas por fruta. Escolha do jogador: os dragões mantêm a híbrida (o guia diz
// "só completa"); na híbrida eles usam os especiais da forma humana com o corpo híbrido.
export function shapesOf(fruitId) {
  const g = GUIDE[fruitId];
  if (!g) return [];
  const out = [];
  if (g.formas.hibrida || DRAGONS.has(fruitId)) out.push('hibrida');
  if (g.formas.completa) out.push('completa');
  if (g.formas.guardiao) out.push('guardiao');
  return out;
}

// Conjunto de 7 especiais para a forma atual (null = humana)
export function guideSet(fruitId, shape = null) {
  const g = GUIDE[fruitId];
  if (!g) return null;
  if (shape && g.formas[shape]) return g.formas[shape];
  return g.formas.humana;
}

// ===== Loader: validação (seção 14) =====
export function validateGuide() {
  const problems = [];
  const ids = new Set();
  let total = 0;
  for (const f of GUIDE_DATA.frutas) {
    if (!f.despertar) problems.push(`${f.id}: sem despertar`);
    if (!f.fatal) problems.push(`${f.id}: sem golpe fatal`);
    if (!f.formas.humana) problems.push(`${f.id}: sem forma humana`);
    if (f.id === 'yete' && f.formas.hibrida) problems.push('yete: híbrida proibida');
    for (const [form, list] of Object.entries(f.formas)) {
      if (list.length !== 7 || list.some((s, i) => s.slot !== SLOTS[i])) problems.push(`${f.id}/${form}: precisa de 7 slots em ordem`);
      for (const s of list) {
        total += 1;
        if (ids.has(s.id)) problems.push(`${s.id}: repetido`);
        ids.add(s.id);
        if (!(s.dano >= 0) || !(s.recarga >= 0) || !(s.vigor >= 0)) problems.push(`${s.id}: custo/dano inválido`);
        if (!s.fases || s.fases.length !== 3 || s.fases.some((t) => !(t > 0))) problems.push(`${s.id}: fases inválidas`);
        if (s.dano > SPECIAL_CAP_D && !s.rajada) problems.push(`${s.id}: acima do teto de 24 D`);
      }
    }
  }
  if (total !== 266) problems.push(`esperados 266 especiais, há ${total}`);
  return problems;
}

// ===== Formato de jogo de cada especial =====
const norm = (t) => (t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const has = (t, re) => re.test(t);
// fichas finais de cada lote: { 'FP-01-H-01': { kind, params, clip } }
export const OVERRIDES = {};

function effectsOf(fruitId, t, slot) {
  const e = {};
  if (fruitId === 'geada' && has(t, /congel|gelo|cristal|frio|geada/)) e.freeze = 0.7; // congelamento 0,7 s
  if (['brasa', 'ocidental', 'cavalo', 'fenix'].includes(fruitId) && has(t, /chama|fogo|queima|brasa|incandesc/) && fruitId !== 'fenix') e.burn = 2;
  if (['tormenta', 'oriental'].includes(fruitId) && has(t, /raio|eletric|voltaic|trov|descarga/)) e.shock = 0.25; // paralisia 0,25 s
  if (has(t, /desaceler|lentid|reduz mobilidade|movedica|areia/) && slot !== 'neutro') e.slow = 0.25;
  if (slot === 'cima' || has(t, /ergue|eleva o|lancador|lanca o alvo|lanca o advers|ascendente/)) e.launch = 0.8;
  if (has(t, /empurra|repele|recuo do alvo|afasta|carrega o alvo/)) e.push = 5;
  if (has(t, /puxa|atrai|arrasta|para o centro/)) e.pull = true;
  if (has(t, /cura|regenera|restaura|renova/)) e.heal = fruitId === 'guardiao' ? 0.02 : 0.04;
  return e;
}

// Deduz o formato a partir do texto da ficha. Devolve { kind, params }.
export function inferShape(skill, fruitId) {
  const o = OVERRIDES[skill.id];
  if (o) return o;
  // negações ("sem teleporte", "não atravessa") não contam como palavra-chave
  const t = norm(`${skill.acao} ${skill.colisao}`).replace(/\b(sem|nao|nunca|nem)\s+\S+/g, ' ');
  const slot = skill.slot;
  const e = effectsOf(fruitId, t, slot);
  const P = (kind, params) => ({ kind, params: { ...params, ...e } });
  if (skill.rajada) {
    const west = fruitId === 'ocidental';
    return P('rajada', { length: (west ? 12 : 14) * M, halfWidth: ((west ? 2.5 : 1.8) / 2) * M, pulses: skill.pulsos ?? 20, range: 14 * M });
  }
  if (slot === 'ar') return P('queda', { radius: has(t, /area|circulo|radial|onda|explos/) ? 4.4 : 3.4 });
  const dash = /avanca|arranca|investida|avanco|rasante|galope|bote|arranque|propulsao|passagem|passo a frente|investe/;
  if (slot === 'frente' && has(t, dash)) return P('investida', { distance: 8, push: e.push ?? 3 });
  // posturas de aparada e contragolpe (a ação diz o que o lutador faz; a colisão só se abrir janela de reação)
  const a = norm(skill.acao).replace(/\b(sem|nao|nunca|nem)\s+\S+/g, ' ');
  if (slot !== 'neutro' && (has(a, /se aparar|apara|aparada|contra-ataque|contragolpe|contra golpe|se atacado|janela de contra|absorve|devolve|responde|protege|escudo|placa frontal|se o inimigo avancar|se houver abertura/) || has(t, /janela de reacao/)))
    return P('contra', { range: 4.2 });
  // canalizar cura
  if (has(t, /canaliz/) && e.heal) return P('cura', { radius: 4.5 });
  if (slot === 'tras' && has(t, /recua|para tras|esquiva recuada|salta para tras|recuo/)) return P('recuo', { distance: 5.5, radius: 3.2 });
  if (has(t, /teleport|surge atras|reaparece atras/)) return P('teleporte', { range: 14 });
  if (has(t, /tres marcas|raios escalonados|tres raios|marcas no chao/)) return P('pilares', { radius: 10, pillar: 1.9, delay: 0.35 });
  if (has(t, /raio vertical|apos aviso|sob o alvo|em posicao marcada|area marcada|alvo marcado|alvo sinalizado|ao redor do alvo|pilar|coluna/))
    return P('alvo', { range: 12, radius: 3.2, delay: 0.25 });
  if (has(t, /tornado|onda larga|ondas percorrem|percorre|faixa|linha|trilho|frente de pressao|feixe|rajada|lamina de vento|onda/) && slot !== 'neutro')
    return P('faixa', { length: slot === 'segurar' ? 13 : 10, halfWidth: slot === 'segurar' ? 2 : 1.4, travel: has(t, /tornado|ondas percorrem|percorre|movel|onda/) });
  if (has(t, /leque|cone|sopro|rugido|uivo|lamina larga/)) return P('cone', { range: slot === 'segurar' ? 9 : 7, angle: 75 });
  if (has(t, /dispara|projetil|arremessa|lanca uma|lanca um|esfera|bala|dardo|estaca/) && !has(t, /agarra|levanta o alvo|ergue o alvo/) && slot !== 'baixo' && slot !== 'cima') return P('projetil', { speed: 22, range: 15, explode: slot === 'segurar' ? 3 : 0 });
  if (slot === 'frente' || has(t, dash))
    return P('investida', { distance: slot === 'frente' ? 8 : 6, push: e.push ?? 3 });
  if (slot === 'baixo' || has(t, /area|circulo|redemoinho|depressao|disco|ninho|vortice|radial|ao redor|anel|varre|rasteira|giro baixo|varredura|piso|solo|chao/))
    return P('area', { radius: slot === 'segurar' ? 5.5 : 4.2 });
  return P('golpe', { range: 4.4, angle: 95 });
}

// Clipe do laboratório que anima o gesto (as frutas sem gesto próprio usam um de reserva)
const OWN = new Set(['impacto', 'brasa', 'geada', 'tormenta', 'lobo', 'eclipse', 'mare', 'cristal', 'eco', 'falcao', 'duna', 'ima']);
const BESTA = { neutro: 'besta_presa', frente: 'besta_presa', tras: 'besta_rugido', cima: 'besta_presa', baixo: 'besta_pisao', segurar: 'besta_rugido', ar: 'besta_pisao' };
const OWN_INDEX = { neutro: '_j3', frente: '1', tras: '4', cima: '3', baixo: '2', segurar: '2', ar: '_j2' };
export const FALLBACK_CLIP = {
  projetil: 'brasa0', investida: 'tormenta1', area: 'cristal1', alvo: 'geada2', faixa: 'impacto2', cone: 'mare0', parede: 'geada1',
  teleporte: 'eclipse1', cadeia: 'tormenta0', pilares: 'brasa2', golpe: 'impacto_j3', contra: 'geada1', recuo: 'eclipse1',
  queda: 'impacto4', rajada: 'mare0', cura: 'cristal1',
};
const GESTURE = { magma: 'brasa', tigre: 'lobo', lunar: 'eclipse', yete: 'geada', guardiao: 'impacto', cavalo: 'besta' };
export function clipFor(fruitId, skill, kind, has = () => true) {
  if (OVERRIDES[skill.id]?.clip) return OVERRIDES[skill.id].clip;
  const src = GESTURE[fruitId] ?? fruitId; // frutas novas: gestos de uma fruta parecida
  if (src === 'besta') return BESTA[skill.slot];
  if (OWN.has(src)) {
    const own = `${src}${kind === 'golpe' ? '_j3' : OWN_INDEX[skill.slot]}`;
    if (has(own)) return own;
  }
  return FALLBACK_CLIP[kind] ?? 'impacto0';
}

// Maestria da fruta que libera cada comando (neutro, frente, trás, cima, baixo, segurar, ar)
export const GUIDE_UNLOCK = [1, 21, 41, 81, 121, 161, 221];

// Poder no formato do motor de poderes (FruitPowers), na ordem dos slots de comando
export function guidePowers(fruit, shape = null, { unlock = [], has } = {}) {
  const set = guideSet(fruit?.id, shape);
  if (!set) return [];
  return set.map((s, i) => {
    const { kind, params } = inferShape(s, fruit.id);
    const [prep, active, rec] = s.fases;
    const events = s.eventos?.length ? s.eventos.map(([tk, part]) => [tk, part]) : null;
    return {
      slot: [0, 1, 1, 1, 1, 2, 1][i], // intensidade visual (0 leve, 1 média, 2 forte)
      cmd: i, cmdSlot: s.slot, id: s.id, index: i, kind, params, clip: clipFor(fruit.id, s, kind, has), fruit: fruit.id, color: fruit.color,
      nome: s.nome, curto: s.nome, detalhe: s.acao, comando: s.comando,
      custo: s.vigor, recarga: s.recarga, dano: Math.round(Math.min(s.dano, s.rajada ? Infinity : SPECIAL_CAP_D) * D_UNIT), danoD: s.dano, unlock: unlock[i] ?? GUIDE_UNLOCK[i],
      ticks: { prep, active, rec, total: prep + active + rec, release: events ? events[0][0] : prep },
      events, rajada: !!s.rajada, guide: true,
    };
  });
}
