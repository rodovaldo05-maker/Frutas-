// Códigos de resgate (menu de pausa → Códigos). Cada código tem um efeito e, se quiser,
// um limite de usos por save (limit: null = sem limite). Os usos ficam em save.codes.
import { domainOf } from './domain.js';
import { MASTERY_MAX } from './mastery.js';

export const CODES = {
  'FrutaMax!': {
    limit: null,
    // maestria da fruta equipada vai direto ao nível máximo
    apply(save) {
      const id = save.eaten?.fruit;
      if (!id) return { ok: false, msg: 'Equipe uma fruta antes de usar este código.' };
      const m = domainOf(save, id);
      if (m.level >= MASTERY_MAX) return { ok: false, msg: `A maestria já está no nível máximo (${MASTERY_MAX}).` };
      const before = m.level;
      m.level = MASTERY_MAX;
      m.xp = 0;
      return { ok: true, fruit: id, before, level: MASTERY_MAX };
    },
  },
};

// Procura sem diferenciar maiúsculas e ignorando espaços nas pontas
const find = (text) => {
  const t = String(text ?? '').trim().toLowerCase();
  return Object.keys(CODES).find((k) => k.toLowerCase() === t) ?? null;
};

export function redeemCode(save, text) {
  const key = find(text);
  if (!key) return { ok: false, msg: 'Código inválido.' };
  const c = CODES[key];
  save.codes = save.codes && typeof save.codes === 'object' ? save.codes : {};
  const used = save.codes[key] | 0;
  if (c.limit != null && used >= c.limit) return { ok: false, msg: 'Este código já foi usado.' };
  const r = c.apply(save);
  if (r.ok) save.codes[key] = used + 1;
  return { ...r, code: key };
}
