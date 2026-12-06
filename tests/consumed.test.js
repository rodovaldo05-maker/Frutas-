// Bolsa de frutas consumidas: a fruta anterior fica guardada e pode voltar a ser a ativa
import { describe, it, expect } from 'vitest';
import { eat, switchEaten, unequipEaten, ensureConsumed, ensureBag } from '../src/fruits/roulette.js';

describe('bolsa de frutas consumidas', () => {
  it('comer outra fruta guarda a anterior com a maestria', () => {
    const save = { bag: [{ uid: 1, fruit: 'lobo' }, { uid: 2, fruit: 'brasa' }], nextUid: 3, eaten: null, domain: {} };
    ensureBag(save);
    eat(save, 1);
    save.domain.lobo = { level: 300, xp: 5 };
    eat(save, 2);
    expect(save.eaten.fruit).toBe('brasa');
    expect(ensureConsumed(save)).toEqual(['lobo', 'brasa']);
    expect(save.domain.lobo.level).toBe(300);
    const r = switchEaten(save, 'lobo');
    expect(r.eaten.fruit).toBe('lobo');
    expect(save.consumed).toEqual(['lobo', 'brasa']);
    expect(switchEaten(save, 'geada')).toBe(null); // nunca comeu
  });
  it('salvo antigo: a fruta ativa entra na bolsa', () => {
    const save = { eaten: { fruit: 'mare', at: 1 } };
    expect(ensureConsumed(save)).toEqual(['mare']);
  });
  it('desequipar deixa sem fruta e mantém a bolsa; equipar de novo volta', () => {
    const save = { eaten: { fruit: 'lobo', at: 1 }, consumed: ['brasa'] };
    expect(unequipEaten(save).previous.fruit).toBe('lobo');
    expect(save.eaten).toBe(null);
    expect(save.consumed).toEqual(['brasa', 'lobo']);
    expect(unequipEaten(save)).toBe(null);
    expect(switchEaten(save, 'lobo').eaten.fruit).toBe('lobo');
  });
});
