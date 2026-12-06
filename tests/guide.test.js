// Guia Mestre V5.2: dados validados, leitor de comandos, recursos e especiais no motor de poderes
import { describe, it, expect } from 'vitest';
import { GUIDE, SLOTS, validateGuide, guidePowers, shapesOf, inferShape, GUIDE_UNLOCK, SPECIAL_CAP_D, D_UNIT } from '../src/combat/guide/guideData.js';
import { CommandReader, TransformReader, CMD, COMMANDS } from '../src/combat/guide/commands.js';
import { GuideResources, FURY, POWER, FORM_GUIDE, AWAKEN_GUIDE } from '../src/combat/guide/resources.js';

const KINDS = new Set(['projetil', 'investida', 'area', 'alvo', 'faixa', 'cone', 'parede', 'teleporte', 'cadeia', 'pilares', 'golpe', 'contra', 'recuo', 'queda', 'rajada', 'cura']);
const step = (r, o = {}, ctx = {}) => r.step({ moveX: 0, moveY: 0, camYaw: 0, jumpPressed: false, crouch: false, specialPressed: false, specialHeld: false, ...o }, { ref: null, airborne: false, ...ctx });

describe('guia: dados', () => {
  it('266 especiais válidos, 22 frutas, 7 slots em ordem', () => {
    expect(validateGuide()).toEqual([]);
    expect(Object.keys(GUIDE)).toHaveLength(22);
    expect(SLOTS).toEqual(COMMANDS);
  });
  it('todo especial vira um formato conhecido', () => {
    for (const g of Object.values(GUIDE))
      for (const list of Object.values(g.formas))
        for (const s of list) expect(KINDS.has(inferShape(s, g.id).kind)).toBe(true);
  });
  it('dragões mantêm a híbrida; Yete não tem híbrida', () => {
    expect(shapesOf('oriental')).toContain('hibrida');
    expect(shapesOf('ocidental')).toContain('hibrida');
    expect(shapesOf('yete')).not.toContain('hibrida');
  });
  it('poderes do guia: tempo em ticks, teto de 24 D e liberação por comando', () => {
    const fruit = { id: 'lobo', color: '#888' };
    for (const shape of [null, 'hibrida', 'completa']) {
      const ps = guidePowers(fruit, shape);
      expect(ps).toHaveLength(7);
      ps.forEach((p, i) => {
        expect(p.guide).toBe(true);
        expect(p.cmd).toBe(i);
        expect(p.unlock).toBe(GUIDE_UNLOCK[i]);
        expect(p.ticks.total).toBe(p.ticks.prep + p.ticks.active + p.ticks.rec);
        if (!p.rajada) expect(p.dano).toBeLessThanOrEqual(Math.round(SPECIAL_CAP_D * D_UNIT));
      });
    }
    // dragão híbrido usa o conjunto da humana
    const o = { id: 'oriental', color: '#f00' };
    expect(guidePowers(o, 'hibrida').map((p) => p.id)).toEqual(guidePowers(o, null).map((p) => p.id));
  });
});

describe('guia: leitor de comandos', () => {
  it('toque neutro sai ao soltar; segurar 27 ticks = segurar', () => {
    const r = new CommandReader();
    expect(step(r, { specialPressed: true, specialHeld: true })).toBe(null);
    expect(step(r, { specialHeld: false })?.cmd).toBe('neutro');
    const h = new CommandReader();
    step(h, { specialPressed: true, specialHeld: true });
    let out = null;
    for (let i = 0; i < CMD.HOLD && !out; i++) out = step(h, { specialHeld: true });
    expect(out?.cmd).toBe('segurar');
  });
  it('frente/trás com zona morta e histerese; ar, baixo e cima', () => {
    const r = new CommandReader();
    expect(step(r, { moveY: 0.2, specialPressed: true })?.cmd).toBe('neutro'); // dentro da zona morta
    expect(step(r, { moveY: 0.3, specialPressed: true })?.cmd).toBe('frente');
    expect(step(r, { moveY: 0.22, specialPressed: true })?.cmd).toBe('frente'); // histerese segura
    expect(step(r, { moveY: 0.19, specialPressed: true })?.cmd).toBe('neutro');
    expect(step(r, { moveY: -0.5, specialPressed: true })?.cmd).toBe('tras');
    expect(step(r, { specialPressed: true }, { airborne: true })?.cmd).toBe('ar');
    expect(step(r, { crouch: true, specialPressed: true })?.cmd).toBe('baixo');
    step(r, { jumpPressed: true });
    for (let i = 0; i < 3; i++) step(r);
    const up = step(r, { specialPressed: true }, { airborne: true });
    expect(up?.cmd).toBe('cima');
    expect(up?.cancelJump).toBe(true);
  });
  it('frente/trás relativo ao alvo', () => {
    const r = new CommandReader();
    // alvo à direita (x+); analógico para a direita com a câmera olhando para z+
    expect(step(r, { moveX: 1, specialPressed: true }, { ref: { x: -1, z: 0 } })?.cmd).toBe('frente');
    r.side = 0;
    expect(step(r, { moveX: 1, specialPressed: true }, { ref: { x: 1, z: 0 } })?.cmd).toBe('tras');
  });
  it('buffer de 7 ticks', () => {
    const r = new CommandReader();
    step(r, { moveY: 1, specialPressed: true });
    for (let i = 0; i < CMD.BUFFER - 1; i++) {
      expect(r.peek()?.cmd).toBe('frente');
      r.age();
    }
    r.age();
    expect(r.peek()).toBe(null);
  });
  it('Transformar: toque, trás + toque = forma, segurar = despertar', () => {
    const t = new TransformReader();
    expect(t.step(true, false, 0)).toBe('toque');
    expect(t.step(true, true, -1)).toBe('forma');
    expect(t.step(true, true, 0)).toBe(null);
    let out = null;
    for (let i = 0; i < CMD.HOLD && !out; i++) out = t.step(false, true, 0);
    expect(out).toBe('segurar');
    t.step(true, true, 0);
    expect(t.step(false, false, 0)).toBe('toque');
  });
  it('formas sem tempo limite; despertar sem custo', () => {
    expect(FORM_GUIDE.hibrida).toEqual({ cost: 50, time: 0 });
    expect(FORM_GUIDE.completa).toEqual({ cost: 100, time: 0 });
    expect(AWAKEN_GUIDE.cost).toBe(0);
    expect(AWAKEN_GUIDE.time).toBeGreaterThan(0);
  });
});

describe('guia: Fúria e Poder', () => {
  it('ganhos com teto por segundo', () => {
    const g = new GuideResources();
    for (let i = 0; i < 10; i++) g.onPhysicalHit();
    expect(g.fury).toBe(FURY.cap);
    g.update(1, true);
    g.onPhysicalHit();
    expect(g.fury).toBe(FURY.cap + FURY.hit);
    for (let i = 0; i < 10; i++) g.onSpecialConfirmed(false);
    expect(g.power).toBe(POWER.cap);
  });
  it('Poder não sobe no despertar; gastar exige saldo', () => {
    const g = new GuideResources();
    g.onSpecialConfirmed(true);
    expect(g.power).toBe(0);
    expect(g.spendFury(50)).toBe(false);
    g.fury = 60;
    expect(g.spendFury(50)).toBe(true);
    expect(g.fury).toBe(10);
  });
  it('fora de combate a Fúria esvazia devagar', () => {
    const g = new GuideResources();
    g.fury = 50;
    g.calm = 0;
    for (let i = 0; i < 12; i++) g.update(1, false);
    expect(g.fury).toBeLessThan(50);
    expect(g.fury).toBeGreaterThan(30);
  });
});
