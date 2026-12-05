// Visualizador do corpo base (corpo.html): o viajante voxel da Edição 18 numa arena simples.
// Vistas: luta 2.5D (dois lutadores), folha (frente, 3/4, lado, costas) e giro.

import * as THREE from 'three';
import { createFighter, FIGHT_CLIPS, PALETTES } from './voxelBody.js';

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

// chão da arena: lajotas de pedra + anel dourado no centro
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
  scene.add(floor);
  const ring = new THREE.Mesh(new THREE.RingGeometry(2.6, 2.8, 64), new THREE.MeshStandardMaterial({ color: '#c9a24a', roughness: 0.6, metalness: 0.3 }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.005;
  scene.add(ring);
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

// ---------------------------------------------------------------- lutadores
const palettes = ['viajante', 'carmesim'];
let fighters = [];
let sheet = [];
let mode = 'luta'; // luta | folha | giro
let clipName = 'Guarda em repouso';
let selected = 0;
let spin = 0.6;
const ready = { done: false };

function place() {
  fighters.forEach((f, i) => {
    f.root.visible = mode === 'luta' || (mode === 'giro' && i === selected);
    if (mode === 'luta') {
      f.root.rotation.y = i === 0 ? Math.PI / 2 - 0.55 : -Math.PI / 2 + 0.55;
      f.root.position.set(i === 0 ? -1.3 : 1.3, 0, 0);
    } else f.root.position.set(0, 0, 0);
  });
  sheet.forEach((c) => (c.root.visible = mode === 'folha'));
}

async function build() {
  for (const f of [...fighters, ...sheet]) f.dispose();
  fighters = await Promise.all(palettes.map((p) => createFighter({ palette: p })));
  sheet = await Promise.all([0, 0.6, Math.PI / 2, Math.PI].map(() => createFighter({ palette: palettes[selected] })));
  sheet.forEach((c, k) => {
    c.root.rotation.y = [0, 0.6, Math.PI / 2, Math.PI][k];
    c.root.position.set((k - 1.5) * 1.9, 0, 0);
  });
  for (const f of [...fighters, ...sheet]) {
    scene.add(f.root);
    f.play(clipName);
  }
  place();
  ready.done = true;
  refreshUi();
}

function playAll(name) {
  clipName = name;
  for (const f of [...fighters, ...sheet]) f.play(name, { loop: true });
  refreshUi();
}

// ---------------------------------------------------------------- interface
const ui = document.getElementById('painel');
const chips = (list, attr, label, cur) => `<div class="row"><span>${label}</span>${list.map(([v, txt]) => `<button class="chip ${cur === v ? 'on' : ''}" data-${attr}="${v}">${txt}</button>`).join('')}</div>`;
function refreshUi() {
  ui.innerHTML = `
    ${chips([['luta', 'Luta 2.5D'], ['folha', 'Folha'], ['giro', 'Girar']], 'mode', 'Vista', mode)}
    ${chips(FIGHT_CLIPS.map((c) => [c, c]), 'clip', 'Movimento', clipName)}
    ${chips([['0', 'Jogador 1'], ['1', 'Jogador 2']], 'sel', 'Editar', String(selected))}
    ${chips(Object.keys(PALETTES).map((p) => [p, p]), 'pal', 'Cores', palettes[selected])}
    <div class="row muted">Modelo: viajante voxel · FRUTO Edição 18 (${fighters[0]?.clips.length ?? 0} clipes)</div>`;
}
ui.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const d = b.dataset;
  if (d.mode) {
    mode = d.mode;
    place();
  } else if (d.clip) return playAll(d.clip);
  else if (d.sel) {
    selected = Number(d.sel);
    build();
  } else if (d.pal) {
    palettes[selected] = d.pal;
    build();
  }
  refreshUi();
});
refreshUi();
build();

// arrastar gira no modo Girar
let drag = null;
canvas.addEventListener('pointerdown', (e) => (drag = e.clientX));
window.addEventListener('pointerup', () => (drag = null));
window.addEventListener('pointermove', (e) => {
  if (drag === null || mode !== 'giro') return;
  fighters[selected] && (fighters[selected].root.rotation.y += (e.clientX - drag) * 0.01);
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
  for (const f of [...fighters, ...sheet]) if (f.root.visible) f.update(dt);
  if (mode === 'folha') {
    camera.position.set(0, 1.4, 10.2);
    camera.lookAt(0, 1.2, 0);
  } else if (mode === 'luta') {
    camera.position.set(0, 1.55, 8.6);
    camera.lookAt(0, 1.05, 0);
  } else {
    const f = fighters[selected];
    if (f) f.root.rotation.y += dt * spin;
    camera.position.set(0, 1.5, 6.2);
    camera.lookAt(0, 1.12, 0);
  }
  renderer.render(scene, camera);
requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ganchos para teste automático
window.__corpo = { get fighters() { return fighters; }, get sheet() { return sheet; }, ready, loop, camera, playAll, setMode: (m) => { mode = m; place(); refreshUi(); }, setSpin: (v) => (spin = v) };
