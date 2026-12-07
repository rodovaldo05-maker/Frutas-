// Formas completas com modelo próprio (Besta e Cavalo Demônio, arquivos GLB)
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { createGlbForm, registerGlbForm, hasGlbForm, glbReady } from '../src/transformations/glbForms.js';

// modelo de mentira com as 8 animações dos arquivos
function fakeGltf() {
  const scene = new THREE.Group();
  const bone = new THREE.Bone();
  bone.name = 'root';
  scene.add(bone);
  const flame = new THREE.Mesh(new THREE.BoxGeometry(1, 2.4, 1), new THREE.MeshStandardMaterial({ name: 'flame' }));
  flame.position.y = 1.2;
  scene.add(flame);
  const track = (len) => new THREE.NumberKeyframeTrack('root.position[y]', [0, len], [0, 0.1]);
  const names = { idle: 4, walk: 1.3, run: 0.55, attack: 1.6, pounce: 2.2, roar: 2.6, hit: 0.8, death: 3 };
  const animations = Object.entries(names).map(([n, d]) => new THREE.AnimationClip(n, d, [track(d)]));
  return { scene, animations };
}
const makeBody = () => {
  const root = new THREE.Group();
  const human = new THREE.Group();
  root.add(human);
  return { root, human };
};

describe('formas completas com modelo próprio', () => {
  it('só Besta e Cavalo completos; sem o arquivo carregado não monta', () => {
    expect(hasGlbForm('besta', 'completa')).toBe(true);
    expect(hasGlbForm('cavalo', 'completa')).toBe(true);
    expect(hasGlbForm('besta', 'hibrida')).toBe(false);
    expect(hasGlbForm('lobo', 'completa')).toBe(false);
    expect(createGlbForm(makeBody(), 'lobo', 'completa')).toBeNull();
  });

  it('esconde o humano, escolhe a animação pelo que o personagem faz e devolve tudo ao sair', () => {
    registerGlbForm('besta', 'completa', fakeGltf());
    expect(glbReady('besta', 'completa')).toBe(true);
    const body = makeBody();
    const rig = createGlbForm(body, 'besta', 'completa');
    expect(rig.light && rig.glb).toBe(true);
    expect(body.human.visible).toBe(false);
    expect(rig.root.parent).toBe(body.root);
    const step = (ctx, n = 1) => { for (let i = 0; i < n; i++) rig.update({ dt: 1 / 60, clock: i / 60, ...ctx }); };
    step({ speed: 0 });
    expect(rig.current).toBe('idle');
    step({ speed: 0.3 }, 20);
    expect(rig.current).toBe('walk');
    step({ speed: 1 }, 20);
    expect(rig.current).toBe('run');
    step({ speed: 0, action: { clip: 'besta_m1_1', t: 0 } });
    expect(rig.current).toBe('attack');
    step({ speed: 0 }, 200);
    expect(rig.current).toBe('idle');
    step({ speed: 0, cast: 'investida', castId: 5, action: { clip: 'x', t: 0 } });
    expect(rig.current).toBe('pounce');
    step({ speed: 0 }, 300);
    const events = [];
    rig.onEvent = (ev) => events.push(ev);
    step({ speed: 0, cast: 'investida', castId: 7 });
    step({ speed: 0 }, 300);
    step({ speed: 0, action: { clip: 'besta_m1_2', t: 0 } });
    step({ speed: 0 }, 300);
    expect(events).toEqual(['bote', 'ataque']);
    step({ speed: 0, cast: 'area', castId: 6 });
    expect(rig.current).toBe('roar');
    step({ speed: 0 }, 400);
    step({ speed: 0, hurt: 10 });
    expect(rig.current).toBe('hit');
    rig.dispose();
    expect(body.human.visible).toBe(true);
    expect(body.root.children).toEqual([body.human]);
  });
});
