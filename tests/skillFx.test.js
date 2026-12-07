// Efeitos 2.0: todas as frutas, todos os formatos, sem erro e sem sobrar nada na cena
import { describe, it, expect, beforeAll } from 'vitest';
import * as THREE from 'three';
import { SkillFx, ELEMENTS } from '../src/vfx/skillFx.js';
import { PowerFx } from '../src/vfx/powerFx.js';
import catalog from '../data/fruto-catalog.json';

beforeAll(() => {
  const ctx = new Proxy({}, { get: (t, k) => (k === 'createRadialGradient' || k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : () => {}) });
  globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) };
});

describe('Efeitos 2.0', () => {
  it('as 22 frutas têm elemento e paleta', () => {
    for (const f of catalog.fruits) {
      expect(ELEMENTS[f.id], f.id).toBeTruthy();
      expect(ELEMENTS[f.id].c).toHaveLength(3);
    }
  });

  it('cada formato, investida, projétil, acerto e as feras rodam e somem', () => {
    for (const f of catalog.fruits) {
      const scene = new THREE.Scene();
      const glow = new PowerFx(scene);
      const sk = new SkillFx({ scene, glow });
      const pos = new THREE.Vector3(0, 0, 0);
      const dir = new THREE.Vector3(0, 0, 1);
      const base = { fruit: f.id, color: f.color, slot: 2, params: { range: 7, angle: 75, radius: 4, length: 10, halfWidth: 1.4, pillar: 1.9 } };
      for (const kind of ['golpe', 'contra', 'cone', 'area', 'recuo', 'queda', 'cura', 'teleporte', 'alvo', 'faixa']) {
        sk.windup({ ...base, kind }, { pos, dir, dest: pos.clone().add(dir), release: 0.3 });
        sk.release({ ...base, kind }, { pos, dir });
      }
      sk.pulse(base, pos, 0);
      sk.lane(base, pos, dir, 10, 1.4);
      sk.pillars(base, [pos, pos.clone().add(dir)]);
      sk.trail(base, pos);
      sk.burst(base, pos, 3);
      sk.dash(base, pos, pos.clone().add(dir), dir, 'start');
      sk.dash(base, pos, pos.clone().add(dir), dir, 'trail');
      sk.dash(base, pos, pos.clone().addScaledVector(dir, 6), dir, 'end');
      sk.hit(base, pos, dir);
      for (const ev of ['ataque', 'bote', 'rugido']) sk.beast(f.id, ev, pos, dir, 1);
      for (let i = 0; i < 30; i++) { sk.update(1 / 60); glow.update(1 / 60); }
      expect(sk.items.length, f.id).toBeGreaterThan(0);
      expect(sk.items.length, f.id).toBeLessThanOrEqual(70);
      for (let i = 0; i < 300; i++) { sk.update(1 / 30); glow.update(1 / 30); }
      expect(sk.items.length, f.id).toBe(0);
      expect(sk.jobs.length, f.id).toBe(0);
    }
  });
});
