import { describe, it, expect, beforeAll } from 'vitest';
import * as THREE from 'three';
import { LabFx } from '../src/vfx/labFx.js';
import { FruitPowers } from '../src/combat/powers.js';
import { powersOf, SHAPE_IDS } from '../src/fruits/powers.js';
import catalog from '../data/fruto-catalog.json';

// o laboratório desenha texturas em canvas: um canvas de mentira basta para os testes
beforeAll(() => {
  const ctx = new Proxy({}, { get: (t, k) => (k === 'createRadialGradient' || k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : () => {}) });
  globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) };
});

const fakeCtl = () => ({ pos: new THREE.Vector3(), yaw: 0, state: 'ground', health: 100, maxHealth: 100, invulnerable: 0, attackLock: 0, action: null, shove() {} });
const dummy = (x, z) => ({ id: `t${x}${z}`, pos: new THREE.Vector3(x, 0, z), alive: true, hostile: true, radius: 0.8, defense: 0, hits: 0, receiveHit(h) { this.hits++; return { result: 'hit', damage: h.damage }; } });

function setup() {
  const scene = new THREE.Scene();
  const emitted = [];
  const lab = new LabFx({ scene, ground: () => 0, fruits: catalog.fruits, emit: (...a) => emitted.push(a), mobile: true });
  const generic = { calls: [] };
  for (const k of ['orb', 'burst', 'ring', 'pillar', 'mark', 'cone', 'lane', 'line', 'bolt', 'vortex', 'wall', 'kill', 'flash', 'spark']) generic[k] = (...a) => { generic.calls.push(k); return { position: new THREE.Vector3() }; };
  return { scene, lab, generic, emitted };
}

describe('efeitos do laboratório nos poderes', () => {
  it('as 16 frutas usam os 3 golpes com os efeitos do laboratório, sem erro, acertando os alvos', () => {
    for (const f of catalog.fruits.filter((x) => SHAPE_IDS.includes(x.id))) {
      const { scene, lab } = setup();
      const p = new FruitPowers({ ctl: fakeCtl(), fx: null, lab, stats: () => ({ fruit: 1, domain: 1 }) });
      p.setFruit(f, powersOf(f), 1000);
      const targets = [dummy(0, 4), dummy(1.5, 6), dummy(-1, 3)];
      let hits = 0;
      for (const slot of [0, 1, 2]) {
        p.energy = 100;
        p.cooldown.fill(0);
        expect(p.cast(slot, targets, true), `${f.id} ${slot}`).toBe(true);
        for (let i = 0; i < 240; i++) {
          p.update(1 / 60, targets, true);
          lab.update(1 / 60);
        }
      }
      for (const t of targets) hits += t.hits;
      expect(hits, f.id).toBeGreaterThan(0);
      // nada de efeito sobrando na cena muito depois
      for (let i = 0; i < 600; i++) lab.update(1 / 30);
      expect(lab.zones.length, f.id).toBe(0);
      expect(scene.children.length, f.id).toBeLessThan(6);
    }
  });

  it('com o laboratório os efeitos genéricos não são chamados nos golpes', () => {
    const { lab, generic } = setup();
    const p = new FruitPowers({ ctl: fakeCtl(), fx: generic, lab, stats: () => ({ fruit: 1, domain: 1 }) });
    const f = catalog.fruits.find((x) => x.id === 'brasa');
    p.setFruit(f, powersOf(f), 1000);
    const targets = [dummy(0, 4)];
    p.cast(0, targets, true);
    for (let i = 0; i < 120; i++) p.update(1 / 60, targets, true);
    const used = new Set(generic.calls ?? []);
    for (const k of ['orb', 'burst', 'ring', 'pillar', 'mark', 'cone']) expect(used.has(k), k).toBe(false);
  });

  it('carga na mão durante o gesto some na liberação; aura liga e desliga', () => {
    const { scene, lab } = setup();
    const p = new FruitPowers({ ctl: fakeCtl(), fx: null, lab, stats: () => ({ fruit: 1, domain: 1 }) });
    const f = catalog.fruits.find((x) => x.id === 'cristal');
    p.setFruit(f, powersOf(f), 1000);
    p.cast(0, [], true);
    expect(p.casting.focus).toBeTruthy();
    for (let i = 0; i < 120; i++) p.update(1 / 60, [], true);
    expect(p.casting?.focus ?? null).toBeNull();
    const body = { root: new THREE.Group() };
    lab.aura('cristal', body, true, 0.016);
    const auraRoot = scene.children.find((o) => o.isGroup && o.visible && o.children.length >= 9);
    expect(auraRoot).toBeTruthy();
    lab.aura(null, body, false, 0.016);
    expect(auraRoot.visible).toBe(false);
  });
});

describe('efeitos próprios das 6 frutas novas', () => {
  it('cada fruta desenha todos os formatos sem erro e a cena fica limpa depois', () => {
    for (const id of ['magma', 'tigre', 'lunar', 'yete', 'guardiao', 'cavalo']) {
      const { scene, lab } = setup();
      const f = lab.fruit(id);
      expect(f, id).toBeTruthy();
      const g = new THREE.Vector3(0, 0, 0);
      const d = new THREE.Vector3(0, 0, 1);
      for (const mode of ['area', 'ponto', 'faixa', 'cone', 'acerto', 'arranque', 'chegada']) {
        expect(lab.nova(f, mode, g, d, 3, 10), `${id} ${mode}`).toBe(true);
      }
      for (let i = 0; i < 120; i++) lab.update(1 / 60);
      expect(scene.children.length, id).toBeGreaterThan(0);
      for (let i = 0; i < 600; i++) lab.update(1 / 30);
      expect(lab.zones.length, id).toBe(0);
      expect(scene.children.length, id).toBeLessThan(6);
    }
    const { lab } = setup();
    expect(lab.nova(lab.fruit('brasa'), 'area', new THREE.Vector3(), new THREE.Vector3(0, 0, 1))).toBe(false);
  });
});

describe('cada fruta com o próprio elemento', () => {
  it('só a Maré usa a onda de água nos golpes em linha e em leque; pilares sem fogo fora da Brasa', () => {
    for (const f of catalog.fruits) {
      const { lab } = setup();
      let waves = 0;
      let fires = 0;
      const wave = lab.fx.wave;
      const fire = lab.fx.fire;
      lab.fx.wave = (...a) => { waves++; return wave(...a); };
      lab.fx.fire = (...a) => { fires++; return fire(...a); };
      const pos = new THREE.Vector3();
      const dir = new THREE.Vector3(0, 0, 1);
      const base = { fruit: f.id, color: f.color, slot: 1, index: 1 };
      lab.faixaPulse({ ...base, kind: 'faixa', params: { length: 10, halfWidth: 1.4 } }, pos, dir);
      lab.release({ ...base, kind: 'cone', params: { range: 7, angle: 75 } }, { pos, dir, targets: [] });
      for (let i = 0; i < 60; i++) lab.update(1 / 60);
      if (f.id !== 'mare') expect(waves, f.id).toBe(0); // a Maré usa a onda gigante e o redemoinho
      fires = 0;
      lab.pilaresStrike({ ...base, kind: 'pilares', params: { pillar: 1.9 } }, [pos]);
      for (let i = 0; i < 10; i++) lab.update(1 / 60);
      if (['tormenta', 'oriental', 'impacto', 'geada', 'lunar', 'yete', 'guardiao', 'tigre'].includes(f.id)) expect(fires, f.id).toBe(0);
    }
  });
});
