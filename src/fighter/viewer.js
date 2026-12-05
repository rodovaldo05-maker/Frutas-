// Visualizador do corpo base (corpo.html): o viajante voxel da Edição 18 numa arena simples.
// Vistas: luta 2.5D (dois lutadores), folha (frente, 3/4, lado, costas) e giro.

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createFighter, FIGHT_CLIPS, BUILDS, COLOR_OPTIONS } from './voxelBody.js';
import { createFruitUi } from './fruitSelect.js';
import { createFightHud } from './fightHud.js';
import { FightFx } from './fightFx.js';
import { createFightCore } from './fightCore.js';
import { createForm, FORMS } from './fruitForms.js';
import { describeLab, dressLabHybrid } from './labHybrids.js';
import { loadLooks, saveLooks, lookColors, applyLook } from './customLook.js';
import { createCustomStage } from './customStage.js';
import { createCustomizer } from './customizer.js';

const canvas = document.getElementById('cena');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
const mobile = /Android|iPhone|iPad/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && window.innerWidth < 1100);
renderer.setPixelRatio(Math.min(mobile ? 1.6 : 2, window.devicePixelRatio || 1));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
const sky = (() => {
  const c = document.createElement('canvas');
  c.width = 2;
  c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#2f6fd6');
  grad.addColorStop(0.55, '#7fb8f0');
  grad.addColorStop(1, '#d9ecff');
  g.fillStyle = grad;
  g.fillRect(0, 0, 2, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
})();
scene.background = sky;
scene.fog = new THREE.Fog('#a9cdf2', 18, 48);

scene.add(new THREE.HemisphereLight('#dfeeff', '#5b4a3c', 1.1));
const sun = new THREE.DirectionalLight('#fff3dc', 2.3);
sun.position.set(4, 9, 6);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -6;
sun.shadow.camera.right = 6;
sun.shadow.camera.top = 6;
sun.shadow.camera.bottom = -6;
sun.shadow.bias = -0.0005;
scene.add(sun);
const rimLight = new THREE.DirectionalLight('#9fc4ff', 0.9);
rimLight.position.set(-5, 4, -6);
scene.add(rimLight);

// chão da arena: lajotas de pedra + anel dourado no centro
const arena = new THREE.Group();
scene.add(arena);
(() => {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#8d8a93';
  g.fillRect(0, 0, 128, 128);
  for (let n = 0; n < 900; n++) {
    g.fillStyle = `rgba(0,0,0,${Math.random() * 0.08})`;
    g.fillRect(Math.floor(Math.random() * 128), Math.floor(Math.random() * 128), 2, 2);
  }
  g.fillStyle = 'rgba(30,28,40,0.45)';
  for (let i = 0; i < 128; i += 32) {
    g.fillRect(0, i, 128, 1);
    for (let x = 0; x < 128; x += 32) g.fillRect(x + ((i / 32) % 2) * 16, i, 1, 32);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 10);
  tex.magFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  arena.add(floor);
  const ring = new THREE.Mesh(new THREE.RingGeometry(2.6, 2.8, 64), new THREE.MeshStandardMaterial({ color: '#c9a24a', roughness: 0.6, metalness: 0.3 }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.005;
  arena.add(ring);
  const stone = new THREE.MeshStandardMaterial({ color: '#7b7684', roughness: 0.95 });
  for (let i = -4; i <= 4; i++) {
    const h = 3 + (i % 2 === 0 ? 1.2 : 0);
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.8, h, 0.8), stone);
    col.position.set(i * 3.2, h / 2, -9);
    col.castShadow = col.receiveShadow = true;
    arena.add(col);
  }
  const wall = new THREE.Mesh(new THREE.BoxGeometry(30, 1.1, 0.6), stone);
  wall.position.set(0, 0.55, -8);
  wall.receiveShadow = true;
  arena.add(wall);
})();

const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
// tela de customização: pedestal no porto (escondido fora dela)
const stage = createCustomStage(scene);
let customYaw = 0.25;

// pós-processamento: a cena vai para uma imagem HDR com antisserrilhado; só o que passa de 1
// (efeitos, faíscas, rastros) ganha brilho; depois o tom de cor do filme e o sRGB
const composer = (() => {
  const rt = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, samples: mobile ? 2 : 4 });
  const c = new EffectComposer(renderer, rt);
  c.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.7, 0.45, 0.92);
  c.addPass(bloom);
  c.addPass(new OutputPass());
  c.bloom = bloom;
  return c;
})();

// câmera da luta: os dois lutadores ficam entre a HUD de cima e a de baixo e cabem na largura
// entre o analógico e os botões, em qualquer proporção de tela
const FIGHT_BOX = { h: 2.55, w: 5.2 };
const camTmp = new THREE.Vector3();
const camFollow = { x: 0, w: 5.2 };
function fitFightCamera(dt = 0) {
  // acompanha o meio da luta e abre quando os dois se afastam
  if (fighters.length === 2) {
    const a = fighters[0].root.position.x;
    const b = fighters[1].root.position.x;
    const k = dt ? Math.min(1, dt * 4) : 1;
    camFollow.x += ((a + b) / 2 - camFollow.x) * k;
    camFollow.w += (Math.max(FIGHT_BOX.w, Math.abs(a - b) + 2.6) - camFollow.w) * k;
  }
  const w = window.innerWidth;
  const h = window.innerHeight;
  const u = Math.min(h / 100, w * 0.0042);
  const top = (u * 25) / h;
  const bottom = (u * 12) / h;
  const band = 1 - top - bottom;
  const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const dist = Math.max(FIGHT_BOX.h / (2 * t * band * 0.8), camFollow.w / (2 * t * camera.aspect * 0.52));
  const visH = 2 * dist * t;
  const slack = Math.max(0, band - FIGHT_BOX.h / visH);
  const feet = 1 - bottom - slack * 0.45; // fração da tela (de cima) onde ficam os pés
  let y = 1.2;
  for (let k = 0; k < 4; k++) {
    camera.position.set(camFollow.x, y, dist);
    camera.lookAt(camFollow.x, y - 0.32, 0);
    camera.updateMatrixWorld();
    const ndc = camTmp.set(camFollow.x, 0, 0).project(camera).y;
    y += (ndc - (1 - 2 * feet)) * (visH / 2);
  }
  // Golpe Fatal: a câmera fecha no lutador (de frente, um pouco de baixo) e volta
  const cw = fightFx.cineWeight;
  if (cw > 0 && fightFx.cine) {
    const f = fightFx.cine.f.root.position;
    const side = Math.sign(fightFx.cine.f.root.scale.x) || 1;
    const look = camTmp.set(f.x + side * 0.35, f.y + 1.25, 0);
    const pos = new THREE.Vector3(f.x + side * 1.4, f.y + 1.05, 5.4);
    const base = new THREE.Vector3(camFollow.x, y - 0.32, 0);
    camera.position.lerp(pos, cw);
    camera.lookAt(base.lerp(look, cw));
  }
}

// ---------------------------------------------------------------- lutadores
const players = [
  { build: 'atleta', colors: {} },
  { build: 'lutador', colors: { camisa: '#a3222e', cabelo: '#b3262f', pele: '#a66a42', calca: '#2a2a2e' } },
];
let looks = loadLooks(); // penteado, rosto, marcas e cores de cada jogador (tela de customização)
const colorsOf = (i) => lookColors(looks[i], players[i].colors);
let fighters = [];
let sheet = [];
let lineup = [];
let mode = 'luta'; // luta | folha | fisicos | giro | custom
let clipName = 'L·Guarda';
let selected = 0;
let spin = 0.6;
const view = { dist: 6.2, y: 1.12 }; // câmera do modo Girar
const ready = { done: false };

function place() {
  fighters.forEach((f, i) => {
    f.root.visible = mode === 'luta' || ((mode === 'giro' || mode === 'custom') && i === selected);
    // na luta cada um olha para o outro; o Jogador 2 é espelhado para os dois mostrarem o peito
    // para a câmera (a guarda abre o tronco para o lado de quem assiste)
    f.root.scale.x = mode === 'luta' && i === 1 ? -1 : 1;
    if (mode === 'luta') {
      f.root.rotation.y = i === 0 ? Math.PI / 2 : -Math.PI / 2;
      f.root.position.set(i === 0 ? -1.3 : 1.3, 0, 0);
    } else if (mode === 'custom') {
      f.root.position.set(0, stage.top, 0);
      f.root.rotation.y = customYaw;
    } else f.root.position.set(0, 0, 0);
  });
  arena.visible = mode !== 'custom';
  stage.visible = mode === 'custom';
  document.getElementById('botoes').style.display = mode === 'custom' ? 'none' : '';
  sheet.forEach((c) => (c.root.visible = mode === 'folha'));
  fightHud.setVisible(mode === 'luta');
  core.setPaused(mode !== 'luta' || fruitUi.isOpen);
  if (mode === 'luta' && fighters.length === 2) core.setFighters(fighters);
  if (mode !== 'luta') core.formsOff();
  if (mode === 'custom') fighters[selected]?.play('Guarda em repouso', { loop: true, fade: 0.25 });
  else fightFx.clear();
  portraitAt = performance.now() + 500;
  lineup.forEach((c) => (c.root.visible = mode === 'fisicos'));
}

let building = null;
async function build() {
  if (building) await building;
  building = (async () => {
    for (const f of [...fighters, ...sheet, ...lineup]) f.dispose();
    const P = players[selected];
    fighters = await Promise.all(players.map((p, i) => createFighter({ ...p, colors: colorsOf(i) })));
    fighters.forEach((f, i) => applyLook(f, looks[i]));
    const PL = { ...P, colors: colorsOf(selected) };
    const yaws = [0, 0.6, Math.PI / 2, Math.PI];
    sheet = await Promise.all(yaws.map(() => createFighter(PL)));
    sheet.forEach((c, k) => {
      c.root.rotation.y = yaws[k];
      c.root.position.set((k - 1.5) * 2.1, 0, 0);
    });
    const ids = Object.keys(BUILDS);
    lineup = await Promise.all(ids.map((b) => createFighter({ ...PL, build: b })));
    for (const f of [...sheet, ...lineup]) applyLook(f, looks[selected]);
    lineup.forEach((c, k) => {
      c.root.rotation.y = 0.35;
      c.root.position.set((k - (ids.length - 1) / 2) * 2.2, 0, 0);
    });
    for (const f of [...fighters, ...sheet, ...lineup]) {
      scene.add(f.root);
      f.play(clipName);
    }
    // golpe de uma vez só: ao terminar, volta para a guarda
    fighters.forEach((f, i) => f.mixer.addEventListener('finished', (e) => {
      if (mode === 'luta') core.finished(i, e.action);
      else if (mode !== 'custom') f.play(clipName);
    }));
    place();
    ready.done = true;
    refreshUi();
  })();
  await building;
  building = null;
}

function playAll(name) {
  clipName = name;
  for (const f of [...fighters, ...sheet, ...lineup]) f.play(name, { loop: true });
  refreshUi();
}

// ---------------------------------------------------------------- interface
const ui = document.getElementById('painel');
document.getElementById('recolher').addEventListener('click', () => ui.classList.toggle('fechado'));
ui.classList.add('fechado'); // o painel de teste começa recolhido (botão Painel abre)
// combate: os botões e o analógico controlam o Jogador 1; o Jogador 2 luta sozinho (ou fica parado)
const fightFx = new FightFx(scene);
fightFx.camera = camera;
const fightHud = createFightHud({
  onAction(id) {
    if (mode === 'luta') core.act(0, id);
  },
  onMove(x) {
    core.move(0, x);
  },
});
const projV = new THREE.Vector3();
const core = createFightCore({
  fx: fightFx,
  hud: fightHud,
  project(p) {
    projV.copy(p).project(camera);
    if (projV.z > 1) return null;
    return { x: (projV.x * 0.5 + 0.5) * window.innerWidth, y: (-projV.y * 0.5 + 0.5) * window.innerHeight };
  },
});
fightHud.setStyles(['Guerreiro Absoluto', 'Pernas Tempestuosas']);
const fruitUi = createFruitUi({
  onChange(p) {
    fightHud.setFruits(p);
    core.setFruits(p.map((id, i) => id ?? (i ? 'magma' : 'impacto')));
    core.setPaused(mode !== 'luta' || fruitUi.isOpen);
  },
  onFight() {
    if (mode !== 'luta') return;
    core.reset();
    fightHud.announce('Lute!');
  },
});
fightHud.setFruits(fruitUi.picks);
core.setFruits(fruitUi.picks.map((id, i) => id ?? (i ? 'magma' : 'impacto')));
document.getElementById('trocarFruta').addEventListener('click', () => fruitUi.open());
if (!fruitUi.picks[0] || !fruitUi.picks[1]) fruitUi.open();
const chips = (list, attr, label, cur) => `<div class="row"><span>${label}</span>${list.map(([v, txt]) => `<button class="chip ${cur === v ? 'on' : ''}" data-${attr}="${v}">${txt}</button>`).join('')}</div>`;
const swatches = (region, label) => `<div class="row"><span>${label}</span>${COLOR_OPTIONS[region].map((c) => `<button class="sw" data-region="${region}" data-v="${c}" style="background:${c}"></button>`).join('')}<button class="chip" data-region="${region}" data-v="">original</button></div>`;
function refreshUi() {
  const P = players[selected];
  ui.innerHTML = `
    <div class="cabp"><b>Painel de teste</b><button data-fechar aria-label="Fechar">✕</button></div>
    ${chips([['luta', 'Luta 2.5D'], ['folha', 'Folha'], ['fisicos', 'Físicos'], ['giro', 'Girar']], 'mode', 'Vista', mode)}
    ${chips(FIGHT_CLIPS.map((c) => [c, c]), 'clip', 'Movimento', clipName)}
    ${chips([['lutador', 'Luta de volta'], ['boneco', 'Boneco parado']], 'ai', 'Oponente', core.ai)}
    ${chips([['0', 'Jogador 1'], ['1', 'Jogador 2']], 'sel', 'Editar', String(selected))}
    ${chips(Object.entries(BUILDS).map(([k, b]) => [k, b.nome]), 'build', 'Físico', P.build)}
    ${swatches('pele', 'Pele')}
    ${swatches('cabelo', 'Cabelo')}
    ${swatches('camisa', 'Camisa')}
    ${swatches('calca', 'Calça')}
    <div class="row muted">Modelo: viajante voxel · FRUTO Edição 18 (${fighters[0]?.clips.length ?? 0} clipes)</div>`;
}
ui.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const d = b.dataset;
  const P = players[selected];
  if ('fechar' in d) return ui.classList.add('fechado');
  if (d.ai) core.setAi(d.ai);
  else if (d.mode) {
    mode = d.mode;
    place();
  } else if (d.clip) return playAll(d.clip);
  else if (d.sel) {
    selected = Number(d.sel);
    build();
  } else if (d.build) {
    P.build = d.build;
    build();
  } else if (d.region) {
    if (d.v) P.colors[d.region] = d.v;
    else delete P.colors[d.region];
    build();
  }
  refreshUi();
});
refreshUi();
build();

// ---------------------------------------------------------------- tela de customização
let backMode = 'luta';
// o lutador fica na esquerda (painel na direita); em pé, fica em cima (painel embaixo)
function customCamera() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const tall = h > w;
  const y = stage.top;
  camera.position.set(0, y + 1.75, tall ? 12.5 : 8.6);
  camera.lookAt(0, y + 1.2, 0);
  camera.setViewOffset(w, h, tall ? 0 : w * 0.22, tall ? h * 0.22 : 0, w, h);
}
// veste o visual (cores das regiões + peças); só repinta o corpo se as cores mudaram
function dressFighter(i, look, f = fighters[i]) {
  if (!f) return;
  const colors = lookColors(look, players[i].colors);
  const key = JSON.stringify(colors);
  if (f.paintKey !== key) {
    f.paint(colors);
    f.colors = colors;
    f.paintKey = key;
    if (f === fighters[i]) core.repaint(i); // roupa/forma da fruta por cima das cores novas
  }
  applyLook(f, look);
}
// miniatura 3D: o rosto do próprio lutador com a opção vestida, num fundo escuro
const thumbCam = new THREE.PerspectiveCamera(30, 1, 0.05, 30);
const thumbBg = new THREE.Color('#1c1c3a');
const thumbV = new THREE.Vector3();
const thumbCanvas = document.createElement('canvas');
function thumb(i, look) {
  const f = fighters[i];
  if (!f || mode !== 'custom') return null;
  dressFighter(i, look);
  const S = 128;
  const pr = renderer.getPixelRatio();
  f.root.updateMatrixWorld(true);
  const head = f.bones.cabeca;
  const tall = !['original', 'raspado'].includes(look.cabelo);
  thumbCam.position.copy(head.localToWorld(thumbV.set(0.6, tall ? 0.95 : 0.75, tall ? 3.4 : 2.8)));
  thumbCam.lookAt(head.localToWorld(thumbV.set(0, tall ? 0.78 : 0.58, 0)));
  const bg = scene.background;
  const fog = scene.fog;
  scene.background = thumbBg;
  scene.fog = null;
  stage.visible = false;
  renderer.setViewport(0, 0, S, S);
  renderer.setScissor(0, 0, S, S);
  renderer.setScissorTest(true);
  renderer.render(scene, thumbCam);
  renderer.setScissorTest(false);
  renderer.setViewport(0, 0, window.innerWidth, window.innerHeight);
  scene.background = bg;
  scene.fog = fog;
  stage.visible = true;
  const px = Math.round(S * pr);
  thumbCanvas.width = thumbCanvas.height = px;
  const c = renderer.domElement;
  thumbCanvas.getContext('2d').drawImage(c, 0, c.height - px, px, px, 0, 0, px, px);
  return thumbCanvas.toDataURL('image/jpeg', 0.86);
}
const customizer = createCustomizer({
  looks,
  preview(i, look) {
    looks[i] = { ...look };
    dressFighter(i, look);
  },
  thumb,
  rotate(da) {
    customYaw += da;
    if (fighters[selected]) fighters[selected].root.rotation.y = customYaw;
  },
  player(i) {
    selected = i;
    place();
  },
  save(list) {
    looks = list.map((l) => ({ ...l }));
    saveLooks(looks);
  },
  close(result) {
    if (result) {
      looks = result.map((l) => ({ ...l }));
      saveLooks(looks);
    } else looks = loadLooks();
    mode = backMode;
    build();
    refreshUi();
  },
});
function openCustom() {
  if (customizer.isOpen || !ready.done) return;
  backMode = mode === 'custom' ? 'luta' : mode;
  if (fruitUi.isOpen) fruitUi.close();
  core.reset();
  mode = 'custom';
  customYaw = 0.25;
  place();
  customizer.open(selected);
}
document.getElementById('personagem').addEventListener('click', openCustom);

// arrastar gira no modo Girar (e na customização)
let drag = null;
canvas.addEventListener('pointerdown', (e) => (drag = e.clientX));
window.addEventListener('pointerup', () => (drag = null));
window.addEventListener('pointermove', (e) => {
  if (drag === null || (mode !== 'giro' && mode !== 'custom')) return;
  if (fighters[selected]) fighters[selected].root.rotation.y += (e.clientX - drag) * 0.01;
  if (mode === 'custom') customYaw = fighters[selected]?.root.rotation.y ?? customYaw;
  drag = e.clientX;
  spin = 0;
});

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h, false);
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(w, h);
  // o brilho roda em meia resolução (barato no celular)
  composer.bloom.resolution.set(w / 2, h / 2);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

const clock = new THREE.Clock();
const shakeV = new THREE.Vector3();
const loop = { paused: false };
function frame() {
  const raw = loop.paused ? 0 : Math.min(0.05, clock.getDelta());
  let dt = raw * (mode === 'luta' ? fightFx.timeScale : 1);
  // pausa no impacto: tudo congela por alguns centésimos (o tremor continua)
  if (fightFx.stopT > 0) {
    fightFx.stopT -= raw;
    dt = 0;
  }
  if (mode === 'luta') core.update(dt);
  fightFx.update(dt);
  for (const f of [...fighters, ...sheet, ...lineup]) {
    if (!f.root.visible) continue;
    f.update(dt);
    f.look?.update(dt);
  }
  stage.update(raw);
  if (mode === 'fisicos') {
    camera.position.set(0, 1.45, 13.2);
    camera.lookAt(0, 1.2, 0);
  } else if (mode === 'folha') {
    camera.position.set(0, 1.4, 10.6);
    camera.lookAt(0, 1.2, 0);
  } else if (mode === 'custom') {
    customCamera();
  } else if (mode === 'luta') {
    fitFightCamera(dt);
    camera.position.add(fightFx.shakeOffset(shakeV));
  } else {
    const f = fighters[selected];
    if (f) f.root.rotation.y += dt * spin;
    camera.position.set(0, view.y + 0.38, view.dist);
    camera.lookAt(0, view.y, 0);
  }
  if (mode === 'luta' && portraitAt && performance.now() > portraitAt && fighters.length === 2) {
    portraitAt = 0;
    portraits();
  }
  if (mode !== 'custom' && camera.view?.enabled) {
    camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }
  composer.render();
  requestAnimationFrame(frame);
}

// retratos da HUD: o rosto de cada lutador renderizado num canto do quadro e copiado para a moldura
const pcam = new THREE.PerspectiveCamera(30, 1, 0.1, 30);
const tmpV = new THREE.Vector3();
let portraitAt = 0;
function portraits() {
  const S = 160;
  const pr = renderer.getPixelRatio();
  fighters.forEach((f, i) => {
    const other = fighters[1 - i];
    other.root.visible = false;
    f.root.updateMatrixWorld(true);
    f.bones.cabeca.getWorldPosition(tmpV);
    tmpV.y += 0.32;
    const yaw = f.root.rotation.y + (i === 0 ? -0.35 : 0.35);
    pcam.position.set(tmpV.x + Math.sin(yaw) * 1.9, tmpV.y + 0.05, tmpV.z + Math.cos(yaw) * 1.9);
    pcam.lookAt(tmpV);
    renderer.setViewport(0, 0, S, S);
    renderer.setScissor(0, 0, S, S);
    renderer.setScissorTest(true);
    renderer.render(scene, pcam);
    const c = renderer.domElement;
    fightHud.setPortrait(i, c, 0, c.height - S * pr, S * pr, S * pr);
    other.root.visible = true;
  });
  renderer.setScissorTest(false);
  renderer.setViewport(0, 0, window.innerWidth, window.innerHeight);
}
requestAnimationFrame(frame);

// ganchos para teste automático
window.__corpo = { get fighters() { return fighters; }, get sheet() { return sheet; }, get lineup() { return lineup; }, ready, loop, camera, playAll, fruitUi, fightHud, core, fightFx, setMode: (m) => { mode = m; place(); refreshUi(); }, setSpin: (v) => (spin = v), forms: { createForm, FORMS }, THREE, view, customizer, openCustom, stage, lab: { describeLab, dressLabHybrid } };
