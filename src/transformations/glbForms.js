// Formas completas com modelo próprio (arquivos GLB com esqueleto e animações):
// Besta e Cavalo Demônio. O modelo entra no lugar do corpo humano (que continua animando
// escondido, então golpes, colisão e câmera seguem iguais) e escolhe a animação do modelo
// pelo que o personagem está fazendo: parado, andando, correndo, golpe, bote, rugido, dano.
// Enquanto o arquivo carrega, a forma usa o corpo do laboratório (forms.js).

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { showForm } from './forms.js';

const BASE = (typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL) || './';
// height: altura do modelo no jogo (o corpo humano tem ~3,6)
export const GLB_FORMS = {
  'besta/completa': { url: 'models/besta_fera.glb', height: 4.6, flame: '#ff5a2a' },
  'cavalo/completa': { url: 'models/cavalo_fera.glb', height: 4.4, flame: '#2ac8e0' },
};
const cache = new Map(); // key → { status, gltf }

export const hasGlbForm = (fruitId, shape) => !!GLB_FORMS[`${fruitId}/${shape}`];
export const glbReady = (fruitId, shape) => cache.get(`${fruitId}/${shape}`)?.status === 'ok';

// começa a carregar (uma vez); devolve a promessa
export function preloadGlbForm(fruitId, shape = 'completa') {
  const key = `${fruitId}/${shape}`;
  const def = GLB_FORMS[key];
  if (!def) return Promise.resolve(null);
  const c = cache.get(key);
  if (c) return c.promise;
  const entry = { status: 'loading', gltf: null, promise: null };
  entry.promise = new Promise((resolve) => {
    new GLTFLoader().load(
      BASE + def.url,
      (gltf) => {
        entry.status = 'ok';
        entry.gltf = gltf;
        resolve(gltf);
      },
      undefined,
      () => {
        entry.status = 'erro';
        resolve(null);
      },
    );
  });
  cache.set(key, entry);
  return entry.promise;
}

// para os testes e para quem já tem o arquivo carregado
export function registerGlbForm(fruitId, shape, gltf) {
  cache.set(`${fruitId}/${shape}`, { status: 'ok', gltf, promise: Promise.resolve(gltf) });
}

const ONE_SHOT = new Set(['attack', 'pounce', 'roar', 'hit']);
// momento de cada habilidade do modelo (fração do clipe) e o evento que ele dispara:
// garras/cascos acertam, o bote aterrissa, o rugido sai
export const BEAST_EVENTS = { attack: [0.35, 'ataque'], pounce: [0.55, 'bote'], roar: [0.22, 'rugido'] };

// Monta a forma sobre o corpo (body: { root }). Devolve null se o modelo ainda não carregou.
export function createGlbForm(body, fruitId, shape) {
  const key = `${fruitId}/${shape}`;
  const def = GLB_FORMS[key];
  const entry = cache.get(key);
  if (!def || entry?.status !== 'ok') return null;
  const gltf = entry.gltf;
  const model = cloneSkinned(gltf.scene);
  const flames = [];
  model.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true;
    o.frustumCulled = false; // a malha anima com o esqueleto: a caixa original não acompanha
    if (o.material?.name === 'flame') {
      o.material = o.material.clone();
      o.material.emissive = new THREE.Color(def.flame);
      flames.push(o.material);
    }
  });
  // escala pela altura do modelo
  const box = new THREE.Box3().setFromObject(gltf.scene);
  const h = Math.max(0.5, box.max.y - box.min.y);
  const root = new THREE.Group();
  root.name = `forma_${fruitId}`;
  root.add(model);
  const parentScale = body.root.scale.y || 1;
  root.scale.setScalar(def.height / h / parentScale);
  showForm(body, { root });
  const mixer = new THREE.AnimationMixer(model);
  const actions = {};
  for (const clip of gltf.animations) {
    const a = mixer.clipAction(clip);
    if (ONE_SHOT.has(clip.name)) {
      a.setLoop(THREE.LoopOnce, 1);
      a.clampWhenFinished = true;
    }
    actions[clip.name] = a;
  }
  let current = null;
  let shot = null; // golpe em andamento { name, left }
  const play = (name, fade = 0.18, speed = 1) => {
    const a = actions[name];
    if (!a) return;
    a.timeScale = speed;
    if (current === name && !ONE_SHOT.has(name)) return;
    const prev = actions[current];
    a.reset().play();
    if (prev && prev !== a) a.crossFadeFrom(prev, fade, false);
    current = name;
  };
  play('idle', 0);
  let lastAction = null;
  let lastCast = null;
  let lastHurt = 0;
  const rig = {
    onEvent: null, // (evento, rig): 'ataque' | 'bote' | 'rugido' — main.js liga aos efeitos
    scale: def.height / 2.4, // tamanho da fera em relação ao modelo original
    light: true,
    glb: true,
    species: fruitId,
    shape,
    root,
    get current() {
      return current;
    },
    // ctx: { dt, clock, speed (0–1+), action ({ clip }), state, cast (formato do especial), hurt (tempo do último dano) }
    update(ctx) {
      const dt = Math.min(0.1, ctx.dt ?? 1 / 60);
      const act = ctx.action;
      // golpe novo: M1 → ataque; investida/queda → bote; especial de área, leque, linha → rugido
      // ctl.action é um objeto novo a cada quadro: golpe novo = clipe diferente ou tempo voltou
      // especial novo (id do lançamento) também dispara, mesmo antes do gesto aparecer
      const newCast = ctx.castId != null && ctx.castId !== lastCast;
      lastCast = ctx.castId ?? lastCast;
      const fresh = newCast || (act && (act.clip !== lastAction?.clip || (act.t ?? 0) + 1e-4 < (lastAction?.t ?? 0)));
      if (fresh && !(shot && !newCast && ctx.cast)) {
        const k = ctx.cast;
        const name = k === 'investida' || k === 'queda' ? 'pounce' : k && k !== 'golpe' && k !== 'contra' ? 'roar' : 'attack';
        const clip = actions[name]?.getClip();
        // o golpe do jogo dura menos que o clipe: acelera para caber
        const want = Math.max(0.35, act?.duration ?? 0.6);
        const speed = clip ? Math.min(2.6, Math.max(1, clip.duration / (want * 1.6))) : 1;
        play(name, 0.08, speed);
        const total = clip ? clip.duration / speed : 0.6;
        shot = { name, left: total, total, fired: false };
      }
      lastAction = act ? { clip: act.clip, t: act.t ?? 0 } : null;
      if (ctx.hurt != null && ctx.hurt > lastHurt + 0.05 && !shot) {
        play('hit', 0.06, 1.3);
        shot = { name: 'hit', left: actions.hit ? actions.hit.getClip().duration / 1.3 : 0.5 };
      }
      if (ctx.hurt != null) lastHurt = ctx.hurt;
      if (shot) {
        shot.left -= dt;
        const ev = BEAST_EVENTS[shot.name];
        if (ev && !shot.fired && 1 - shot.left / shot.total >= ev[0]) {
          shot.fired = true;
          rig.onEvent?.(ev[1], rig);
        }
        if (shot.left <= 0) shot = null;
      }
      if (!shot) {
        const v = ctx.speed ?? 0;
        if (ctx.state === 'air' || ctx.state === 'glide') play('run', 0.2, 0.6);
        else if (v > 0.55) play('run', 0.2, Math.min(1.5, 0.7 + v * 0.5));
        else if (v > 0.06) play('walk', 0.2, Math.min(1.6, 0.6 + v * 1.6));
        else play('idle', 0.25);
      }
      mixer.update(dt);
      const t = ctx.clock ?? 0;
      for (const m of flames) m.emissiveIntensity = 1.1 + Math.sin(t * 11) * 0.25 + Math.sin(t * 23.7) * 0.15;
    },
    dispose() {
      mixer.stopAllAction();
      mixer.uncacheRoot(model);
      root.removeFromParent();
      showForm(body, null);
      for (const m of flames) m.dispose();
    },
  };
  return rig;
}
