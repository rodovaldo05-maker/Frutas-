// Visualizador do corpo base (corpo.html): dois lutadores numa arena simples, câmera de lado
// (2.5D) ou girando, troca de pose, expressão, tom de pele, cabelo, olhos e físico.

import * as THREE from 'three';
import { buildFighter, normalizeRecipe } from './fighter.js';
import { PHYSIQUES, PHYSIQUE_IDS } from './rig.js';
import { STYLES, STYLE_IDS } from './styles.js';
import { SLOTS, partsForSlot, cacheStats } from './parts.js';
import { FORM_KITS, applyForm } from './forms.js';
import { POSES, POSE_FACE } from './poses.js';
import { SKIN_TONES, Pixels, rgb } from './pixelSkin.js';

const canvas = document.getElementById('cena');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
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

// chão da arena: lajotas de pedra em pixel art + anel dourado no centro
(() => {
  const p = new Pixels(128, 128, 3);
  p.fill(rgb('#8d8a93'), 0.06);
  for (let i = 0; i < 128; i += 32) for (let x = 0; x < 128; x++) {
    p.shade(x, i, 0.62);
    p.shade(i + ((x >> 5) % 2) * 16, x, 0.62);
  }
  for (let n = 0; n < 220; n++) p.shade(Math.floor(p.rand() * 128), Math.floor(p.rand() * 128), 0.82);
  const tex = new THREE.CanvasTexture(p.toCanvas());
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 10);
  tex.magFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  const ring = new THREE.Mesh(new THREE.RingGeometry(2.6, 2.8, 64), new THREE.MeshStandardMaterial({ color: '#c9a24a', roughness: 0.6, metalness: 0.3 }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.005;
  ring.receiveShadow = true;
  scene.add(ring);
  // colunas ao fundo
  const stone = new THREE.MeshStandardMaterial({ color: '#7b7684', roughness: 0.95 });
  for (let i = -4; i <= 4; i++) {
    const h = 3 + (i % 2 === 0 ? 1.2 : 0);
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.8, h, 0.8), stone);
    col.position.set(i * 3.2, h / 2, -9);
    col.castShadow = col.receiveShadow = true;
    scene.add(col);
  }
  const wall = new THREE.Mesh(new THREE.BoxGeometry(30, 1.1, 0.6), stone);
  wall.position.set(0, 0.55, -8);
  wall.receiveShadow = true;
  scene.add(wall);
})();

const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);

// ---------------------------------------------------------------- lutadores (por receita)
const recipes = [
  normalizeRecipe({}),
  normalizeRecipe({ physique: 'forte', look: { hair: '#b3262f', eyes: '#e2343c', skin: SKIN_TONES[2], cloth: '#3a1f24', trim: '#d0503c' }, parts: { cabelo: 'cabelo_chamas', maos: 'faixas', pernas: 'calca_larga' } }),
];
const fighters = [null, null];
const sheet = []; // vista "folha": 4 cópias
let selected = 0;
let poseName = 'base';
let mode = 'tipos'; // tipos | folha | luta | giro | rosto
let spin = 0.6;
let form = 'humana';

function place() {
  for (let i = 0; i < 2; i++) {
    const f = fighters[i];
    if (!f) continue;
    f.root.visible = mode === 'luta' || ((mode === 'giro' || mode === 'rosto') && i === selected);
    if (mode === 'luta') {
      f.root.rotation.y = i === 0 ? Math.PI / 2 - 0.55 : -Math.PI / 2 + 0.55;
      f.base = [i === 0 ? -1.25 : 1.25, 0];
    } else f.base = [0, 0];
  }
  for (const c of sheet) c.root.visible = mode === 'folha';
  if (mode === 'tipos' && !lineup.length) buildLineup();
  for (const c of lineup) c.root.visible = mode === 'tipos';
}

// vista "tipos": os 7 corpos lado a lado, mesma aparência
const lineup = [];
function buildLineup() {
  for (const c of lineup.splice(0)) {
    scene.remove(c.root);
    c.dispose();
  }
  STYLE_IDS.forEach((id, k) => {
    const c = buildFighter({ ...recipes[selected], style: id });
    c.setPose(poseName, { instant: true });
    c.root.rotation.y = 0.3;
    c.base = [(k - (STYLE_IDS.length - 1) / 2) * 1.75, 0];
    c.state.blinkIn = 1 + k * 0.7;
    scene.add(c.root);
    lineup.push(c);
  });
}

function currentRecipe(i) {
  return form === 'humana' ? recipes[i] : applyForm(recipes[i], form.split(':')[0], form.split(':')[1]);
}
function rebuild(i) {
  if (fighters[i]) {
    scene.remove(fighters[i].root);
    fighters[i].dispose();
  }
  const f = buildFighter(currentRecipe(i));
  f.setPose(poseName, { instant: true });
  f.setExpression(POSE_FACE[poseName] ?? 'neutro');
  f.base = [0, 0];
  scene.add(f.root);
  fighters[i] = f;
  if (i === selected) rebuildSheet();
  place();
}
function rebuildSheet() {
  for (const c of sheet.splice(0)) {
    scene.remove(c.root);
    c.dispose();
  }
  [0, Math.PI / 2, Math.PI, 0.6].forEach((yaw, k) => {
    const c = buildFighter(currentRecipe(selected));
    c.setPose(poseName, { instant: true });
    c.root.rotation.y = yaw;
    c.base = [(k - 1.5) * 1.75, 0];
    c.state.blinkIn = 1 + k;
    scene.add(c.root);
    sheet.push(c);
  });
  place();
}
rebuild(0);
rebuild(1);

function setPose(name) {
  poseName = name;
  for (const f of [...fighters, ...sheet, ...lineup]) {
    f.setPose(name);
    f.setExpression(POSE_FACE[name] ?? 'neutro');
  }
  refreshUi();
}

// ---------------------------------------------------------------- interface
const ui = document.getElementById('painel');
const swatch = (list, key, label) => `<div class="row"><span>${label}</span>${list.map((c) => `<button class="sw" data-look="${key}" data-v="${c}" style="background:${c}"></button>`).join('')}</div>`;
const chips = (list, attr, label, cur) => `<div class="row"><span>${label}</span>${list.map(([v, txt]) => `<button class="chip ${cur === v ? 'on' : ''}" data-${attr}="${v}">${txt}</button>`).join('')}</div>`;
const FORMS = [['humana', 'Humana'], ...Object.keys(FORM_KITS).map((k) => [k, k.replace(':', ' ')])];

function refreshUi() {
  const R = recipes[selected];
  const slotRows = SLOTS.map((slot) => {
    const list = partsForSlot(slot);
    if (list.length < 2) return '';
    return `<div class="row"><span>${slot}</span>${list.map((p) => `<button class="chip ${R.parts[slot] === p.id ? 'on' : ''}" data-slot="${slot}" data-v="${p.id}">${p.nome}</button>`).join('')}</div>`;
  }).join('');
  ui.innerHTML = `
    ${chips([['tipos', '7 estilos'], ['folha', 'Folha'], ['luta', 'Luta 2.5D'], ['giro', 'Girar'], ['rosto', 'Rosto']], 'mode', 'Vista', mode)}
    ${chips(Object.keys(POSES).map((p) => [p, p]), 'pose', 'Pose', poseName)}
    ${chips([['0', 'Jogador 1'], ['1', 'Jogador 2']], 'sel', 'Editar', String(selected))}
    ${chips(FORMS, 'form', 'Forma', form)}
    ${chips(STYLE_IDS.map((p) => [p, STYLES[p].nome]), 'style', 'Estilo', R.style)}
    ${chips(PHYSIQUE_IDS.map((p) => [p, PHYSIQUES[p].nome]), 'phys', 'Corpo', R.physique)}
    ${slotRows}
    ${swatch(SKIN_TONES.concat('#e9a76c'), 'skin', 'Pele')}
    ${swatch(['#d8c8ee', '#ecebf2', '#1d1b24', '#b3262f', '#e7b53c', '#3a6be0', '#4fbf7a'], 'hair', 'Cabelo')}
    ${swatch(['#c8601c', '#d3242c', '#2a7bd6', '#e2a21b', '#3fae5a', '#8a46d8'], 'eyes', 'Olhos')}
    ${swatch(['#2a2a35', '#3a1f24', '#e9e6dc', '#1f4a7a', '#2f5a35'], 'cloth', 'Roupa')}
    <div class="row muted">cache: ${JSON.stringify(cacheStats())}</div>`;
}
ui.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const d = b.dataset;
  const R = recipes[selected];
  if (d.mode) {
    mode = d.mode;
    place();
  } else if (d.sel) {
    selected = Number(d.sel);
    rebuildSheet();
  } else if (d.pose) {
    setPose(d.pose);
    return;
  } else if (d.form) {
    form = d.form;
    rebuild(0);
    rebuild(1);
  } else if (d.style) {
    R.style = d.style;
    rebuild(selected);
  } else if (d.phys) {
    R.physique = d.phys;
    rebuild(selected);
  } else if (d.slot) {
    R.parts[d.slot] = d.v;
    // troca barata: só o encaixe muda no lutador já montado
    if (form === 'humana') {
      fighters[selected].setPart(d.slot, d.v);
      for (const c of sheet) c.setPart(d.slot, d.v);
    } else rebuild(selected);
  } else if (d.look) {
    R.look[d.look] = d.v;
    rebuild(selected);
  }
  if (lineup.length && !d.mode) {
    buildLineup();
    place();
  }
  refreshUi();
});
refreshUi();

// arrastar gira no modo Girar
let drag = null;
canvas.addEventListener('pointerdown', (e) => (drag = e.clientX));
window.addEventListener('pointerup', () => (drag = null));
window.addEventListener('pointermove', (e) => {
  if (drag === null || mode !== 'giro') return;
  fighters[selected].root.rotation.y += (e.clientX - drag) * 0.01;
  drag = e.clientX;
  spin = 0;
});

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

const clock = new THREE.Clock();
const loop = { paused: false };
function frame() {
  const dt = loop.paused ? 0 : Math.min(0.05, clock.getDelta());
  for (const f of [...fighters, ...sheet, ...lineup]) {
    if (!f.root.visible) continue;
    f.update(dt);
    f.root.position.set(f.base[0], 0, f.base[1]);
  }
  if (mode === 'tipos') {
    camera.position.set(0, 1.45, 16.5);
    camera.lookAt(0, 1.25, 0);
  } else if (mode === 'folha') {
    camera.position.set(0, 1.35, 9.2);
    camera.lookAt(0, 1.2, 0);
  } else if (mode === 'luta') {
    camera.position.set(0, 1.55, 8.6);
    camera.lookAt(0, 1.05, 0);
  } else if (mode === 'rosto') {
    camera.position.set(0, 2.05, 1.9);
    camera.lookAt(0, 1.98, 0);
  } else {
    const f = fighters[selected];
    f.root.rotation.y += dt * spin;
    camera.position.set(0, 1.5, 6.2);
    camera.lookAt(0, 1.12, 0);
  }
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ganchos para teste automático
window.__corpo = { fighters, sheet, lineup, setMode2: (m) => { mode = m; place(); refreshUi(); }, recipes, setPose, rebuild, rebuildSheet, setForm: (f) => { form = f; rebuild(0); rebuild(1); refreshUi(); }, loop, camera, setMode: (m) => { mode = m; place(); refreshUi(); }, setSpin: (v) => (spin = v), select: (i) => { selected = i; place(); refreshUi(); } };
