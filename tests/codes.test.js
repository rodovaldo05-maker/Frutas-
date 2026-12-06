import { describe, it, expect } from 'vitest';
import { redeemCode } from '../src/progression/codes.js';
import { MASTERY_MAX } from '../src/progression/mastery.js';

describe('códigos de resgate', () => {
  it('FrutaMax! leva a maestria da fruta equipada ao máximo, sem limite de usos', () => {
    const save = { eaten: { fruit: 'lobo', at: 1 }, domain: {} };
    const r = redeemCode(save, 'FrutaMax!');
    expect(r.ok).toBe(true);
    expect(save.domain.lobo.level).toBe(MASTERY_MAX);
    save.eaten = { fruit: 'brasa', at: 2 };
    expect(redeemCode(save, ' frutamax! ').ok).toBe(true);
    expect(save.domain.brasa.level).toBe(MASTERY_MAX);
    expect(save.codes['FrutaMax!']).toBe(2);
  });
  it('sem fruta, já no máximo ou código errado: não faz nada', () => {
    expect(redeemCode({ eaten: null }, 'FrutaMax!').ok).toBe(false);
    const save = { eaten: { fruit: 'lobo' }, domain: { lobo: { v: 2, level: MASTERY_MAX, xp: 0 } } };
    expect(redeemCode(save, 'FrutaMax!').ok).toBe(false);
    expect(redeemCode(save, 'outro').msg).toBe('Código inválido.');
  });
});
