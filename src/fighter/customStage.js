// Cenário da tela de customização: o lutador num pedestal de pedra com runas acesas e arcos de
// energia vermelha girando, num cais de madeira de um porto (mar, navios, casas, farol, lanternas).

import * as THREE from 'three';

const hdr = (hex, k) => new THREE.Color(hex).multiplyScalar(k);

function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
  }
  t.anisotropy = 4;
  return t;
}

const planks = () => canvasTex(256, 256, (g, w, h) => {
  for (let i = 0; i < 8; i++) {
    const v = 100 + ((i * 37) % 30);
    g.fillStyle = `rgb(${v + 30},${v - 5},${v - 45})`;
    g.fillRect(0, i * 32, w, 32);
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.fillRect(0, i * 32, w, 2);
    g.fillRect(((i * 97) % 200) + 20, i * 32, 2, 32);
    for (let n = 0; n < 40; n++) {
      g.fillStyle = `rgba(${n % 2 ? 0 : 255},${n % 2 ? 0 : 230},${n % 2 ? 0 : 180},0.05)`;
      g.fillRect(Math.random() * w, i * 32 + 4 + Math.random() * 24, 20 + Math.random() * 40, 1);
    }
    g.fillStyle = 'rgba(30,20,10,0.6)';
    g.fillRect(((i * 97) % 200) + 10, i * 32 + 14, 3, 3);
  }
}, [3, 2]);

const water = () => canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#1f6fa8';
  g.fillRect(0, 0, w, h);
  for (let n = 0; n < 260; n++) {
    const y = Math.random() * h;
    g.fillStyle = n % 3 ? 'rgba(160,220,255,0.22)' : 'rgba(10,50,90,0.25)';
    g.fillRect(Math.random() * w, y, 10 + Math.random() * 30, 2);
  }
}, [14, 8]);

// runas do pedestal: círculos, marcas e raios em vermelho/dourado (vão acima de 1 → brilham)
const runes = () => canvasTex(512, 512, (g, w) => {
  const c = w / 2;
  g.fillStyle = '#000';
  g.fillRect(0, 0, w, w);
  g.translate(c, c);
  g.strokeStyle = '#ff3a2a';
  g.lineWidth = 6;
  for (const r of [235, 200, 120]) {
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.stroke();
  }
  g.lineWidth = 3;
  g.strokeStyle = '#ffb040';
  g.beginPath();
  g.arc(0, 0, 165, 0, Math.PI * 2);
  g.stroke();
  for (let i = 0; i < 24; i++) {
    g.save();
    g.rotate((i / 24) * Math.PI * 2);
    g.fillStyle = i % 2 ? '#ff5a2a' : '#ffc060';
    g.fillRect(-6, -228, 12, 22);
    g.fillRect(-2, -190, 4, 18);
    g.restore();
  }
  g.strokeStyle = '#ff3a2a';
  g.lineWidth = 4;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const b = a + (Math.PI * 2) / 3;
    g.beginPath();
    g.moveTo(Math.cos(a) * 200, Math.sin(a) * 200);
    g.lineTo(Math.cos(b) * 200, Math.sin(b) * 200);
    g.stroke();
  }
  const grad = g.createRadialGradient(0, 0, 0, 0, 0, 120);
  grad.addColorStop(0, 'rgba(255,80,40,0.55)');
  grad.addColorStop(1, 'rgba(255,40,20,0)');
  g.fillStyle = grad;
  g.fillRect(-120, -120, 240, 240);
});

const glowSprite = () => canvasTex(64, 64, (g) => {
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.3, 'rgba(255,200,160,0.6)');
  grad.addColorStop(1, 'rgba(255,120,60,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
});

export function createCustomStage(scene) {
  const root = new THREE.Group();
  root.name = 'customizacao';
  root.visible = false;
  scene.add(root);
  const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...o });
  const add = (geo, mat, pos, rot = [0, 0, 0], parent = root) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(...pos);
    m.rotation.set(...rot);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const anims = [];

  // ------------------------------------------------ cais
  const wood = std('#ffffff', { map: planks(), roughness: 0.9 });
  add(new THREE.BoxGeometry(16, 0.3, 9), wood, [0, -0.15, -1.5]);
  const post = std('#5a3a22');
  for (let x = -7.5; x <= 7.5; x += 2.5) {
    add(new THREE.CylinderGeometry(0.16, 0.18, 2.2, 8), post, [x, -0.6, 3]);
    add(new THREE.CylinderGeometry(0.16, 0.18, 2.6, 8), post, [x, -0.4, -6]);
  }
  const rope = std('#c8a874');
  for (let x = -7.5; x < 7.5; x += 2.5) add(new THREE.CylinderGeometry(0.03, 0.03, 2.5, 5), rope, [x + 1.25, 0.25, 3], [0, 0, Math.PI / 2]);
  // caixas, barris e redes
  const crate = std('#8a5a2a');
  const crateDark = std('#6a4220');
  for (const [x, z, s, r] of [[-4.2, -2.4, 0.9, 0.2], [-4.9, -1.5, 0.7, -0.3], [-4.4, -2.3, 0.6, 0.5], [4.6, -3.4, 1.0, 0.1], [5.4, -2.2, 0.7, -0.2]]) {
    const m = add(new THREE.BoxGeometry(s, s, s), crate, [x, s / 2 + (s === 0.6 ? 0.9 : 0), z], [0, r, 0]);
    add(new THREE.BoxGeometry(s + 0.04, 0.08, s + 0.04), crateDark, [0, s / 2 - 0.08, 0], [0, 0, 0], m);
    add(new THREE.BoxGeometry(s + 0.04, 0.08, s + 0.04), crateDark, [0, -s / 2 + 0.08, 0], [0, 0, 0], m);
  }
  const barrel = std('#7a4a26');
  const hoop = std('#3a3a40', { metalness: 0.6, roughness: 0.4 });
  for (const [x, z] of [[3.6, -2.2], [4.2, -1.4], [-3.3, -3.6]]) {
    const b = add(new THREE.CylinderGeometry(0.36, 0.36, 0.9, 12), barrel, [x, 0.45, z]);
    for (const y of [-0.3, 0.3]) add(new THREE.CylinderGeometry(0.375, 0.375, 0.06, 12), hoop, [0, y, 0], [0, 0, 0], b);
  }
  // lanternas acesas
  const lampMat = new THREE.MeshBasicMaterial({ color: hdr('#ffc070', 3.2) });
  for (const [x, z] of [[-6, -4.5], [6.2, -4.5], [-6.5, 1.5]]) {
    add(new THREE.CylinderGeometry(0.07, 0.09, 2.6, 6), post, [x, 1.3, z]);
    add(new THREE.BoxGeometry(0.34, 0.42, 0.34), std('#2a2228'), [x, 2.7, z]);
    add(new THREE.BoxGeometry(0.24, 0.3, 0.24), lampMat, [x, 2.7, z]);
    const l = new THREE.PointLight('#ffb060', 3, 6, 2);
    l.position.set(x, 2.7, z);
    root.add(l);
  }

  // ------------------------------------------------ mar
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(200, 120), std('#ffffff', { map: water(), roughness: 0.25, metalness: 0.15 }));
  sea.rotation.x = -Math.PI / 2;
  sea.position.set(0, -0.9, -40);
  root.add(sea);
  anims.push((t) => {
    sea.material.map.offset.set(t * 0.01, t * 0.02);
  });

  // ------------------------------------------------ navios
  const hull = std('#5a3420');
  const hullDark = std('#3a2014');
  const sail = std('#f2e8d0', { roughness: 0.95, side: THREE.DoubleSide });
  const flag = std('#c8202a', { side: THREE.DoubleSide });
  function ship(x, z, s, ry) {
    const g = new THREE.Group();
    g.position.set(x, -0.9, z);
    g.rotation.y = ry;
    g.scale.setScalar(s);
    root.add(g);
    add(new THREE.BoxGeometry(6, 1.4, 2), hull, [0, 0.7, 0], [0, 0, 0], g);
    add(new THREE.BoxGeometry(1.6, 1.2, 1.7), hull, [3.6, 0.9, 0], [0, 0, 0.25], g);
    add(new THREE.BoxGeometry(1.8, 1.2, 1.9), hull, [-3.2, 1.3, 0], [0, 0, 0], g);
    add(new THREE.BoxGeometry(6.2, 0.18, 2.1), hullDark, [0, 1.45, 0], [0, 0, 0], g);
    for (const [mx, h] of [[-1.4, 6], [1.4, 7.2]]) {
      add(new THREE.CylinderGeometry(0.1, 0.13, h, 6), hullDark, [mx, 1.4 + h / 2, 0], [0, 0, 0], g);
      for (const [y, w] of [[0.45, 2.8], [0.75, 2.3]]) {
        const sl = add(new THREE.BoxGeometry(0.06, h * 0.26, w), sail, [mx + 0.15, 1.4 + h * y, 0], [0, 0, 0.06], g);
        sl.scale.x = 2.5;
      }
      add(new THREE.PlaneGeometry(0.8, 0.4), flag, [mx + 0.4, 1.6 + h, 0], [0, Math.PI / 2, 0], g);
    }
    add(new THREE.CylinderGeometry(0.06, 0.06, 3.4, 5), hullDark, [4.8, 2.2, 0], [0, 0, -1.1], g);
    anims.push((t) => {
      g.rotation.z = Math.sin(t * 0.7 + x) * 0.025;
      g.position.y = -0.9 + Math.sin(t * 0.9 + z) * 0.08;
    });
  }
  ship(-9, -16, 1.1, 0.25);
  ship(12, -26, 1.3, -0.4);
  ship(-24, -38, 1.5, 0.1);

  // ------------------------------------------------ vila na outra margem, farol, morros
  const walls = ['#f0e6d2', '#e6d4b4', '#f4f0e8', '#d8c8a8'].map((c) => std(c));
  const roofs = ['#c8442a', '#a8321e', '#d8602a'].map((c) => std(c));
  const shore = std('#6a8a4a');
  add(new THREE.BoxGeometry(120, 2, 16), shore, [0, -0.4, -62]);
  for (let i = 0; i < 18; i++) {
    const x = -46 + i * 5.4 + Math.sin(i * 3.1) * 1.2;
    const z = -58 - (i % 3) * 3;
    const h = 2.4 + (i % 4) * 0.9;
    add(new THREE.BoxGeometry(3.2, h, 3), walls[i % walls.length], [x, 0.6 + h / 2, z]);
    const roof = add(new THREE.CylinderGeometry(0.01, 2.4, 1.6, 4), roofs[i % roofs.length], [x, 0.6 + h + 0.8, z], [0, Math.PI / 4, 0]);
    roof.scale.set(1, 1, 0.9);
  }
  add(new THREE.CylinderGeometry(1.0, 1.4, 9, 10), walls[2], [28, 4.6, -56]);
  for (let k = 0; k < 3; k++) add(new THREE.CylinderGeometry(1.06, 1.06, 0.8, 10), roofs[0], [28, 1.8 + k * 2.6, -56]);
  add(new THREE.CylinderGeometry(0.8, 0.8, 1.2, 10), new THREE.MeshBasicMaterial({ color: hdr('#ffe0a0', 2.4) }), [28, 9.7, -56]);
  add(new THREE.ConeGeometry(1.2, 1.2, 10), roofs[1], [28, 10.9, -56]);
  for (const [x, h, r] of [[-40, 18, 16], [-12, 12, 12], [18, 16, 15], [44, 20, 18]]) add(new THREE.ConeGeometry(r, h, 7), std(['#4a6a3a', '#3a5a32'][Math.abs(x) % 2]), [x, h / 2 - 1, -80]);

  // ------------------------------------------------ pedestal com runas
  const base = new THREE.Group();
  root.add(base);
  const stone = std('#3a3644', { roughness: 0.7 });
  add(new THREE.CylinderGeometry(1.45, 1.6, 0.32, 40), stone, [0, 0.16, 0], [0, 0, 0], base);
  add(new THREE.CylinderGeometry(1.25, 1.35, 0.16, 40), std('#2a2632', { roughness: 0.6 }), [0, 0.38, 0], [0, 0, 0], base);
  const gold = std('#c9a24a', { metalness: 0.8, roughness: 0.3 });
  add(new THREE.TorusGeometry(1.47, 0.045, 8, 64), gold, [0, 0.32, 0], [Math.PI / 2, 0, 0], base);
  add(new THREE.TorusGeometry(1.3, 0.03, 8, 64), gold, [0, 0.46, 0], [Math.PI / 2, 0, 0], base);
  const runeMat = new THREE.MeshBasicMaterial({ map: runes(), color: hdr('#ffffff', 2.2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const rune = new THREE.Mesh(new THREE.CircleGeometry(1.22, 48), runeMat);
  rune.rotation.x = -Math.PI / 2;
  rune.position.y = 0.465;
  base.add(rune);
  // luz vermelha de baixo
  const under = new THREE.PointLight('#ff3a2a', 2, 3, 2);
  under.position.set(0, 0.55, 1.2);
  base.add(under);
  // arcos de energia: anéis abertos inclinados girando em volta do lutador
  const arcs = [];
  const arcMat = (k) => new THREE.MeshBasicMaterial({ color: hdr('#ff2a1a', k), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
  for (const [r, y, tilt, arc, sp, k] of [[1.55, 0.6, 0.18, 2.4, 1.1, 3], [1.4, 1.3, -0.25, 1.8, -1.5, 2.6], [1.7, 0.95, 0.35, 1.4, 0.8, 2.2], [1.25, 1.9, 0.12, 2.0, -0.9, 2.4], [1.62, 0.35, -0.08, 3.2, 0.5, 2]]) {
    const g = new THREE.Group();
    g.position.y = y;
    g.rotation.x = tilt;
    base.add(g);
    const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.022, 6, 64, arc), arcMat(k));
    m.rotation.x = Math.PI / 2;
    g.add(m);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(r, 0.07, 6, 64, arc), arcMat(0.5));
    halo.rotation.x = Math.PI / 2;
    g.add(halo);
    arcs.push([g, sp]);
  }
  // fagulhas subindo
  const N = 70;
  const pos = new Float32Array(N * 3);
  const seeds = Array.from({ length: N }, () => [Math.random() * Math.PI * 2, 0.4 + Math.random() * 1.1, Math.random() * 3, 0.4 + Math.random() * 0.8]);
  const sparks = new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)),
    new THREE.PointsMaterial({ map: glowSprite(), color: hdr('#ff5a2a', 3), size: 0.12, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  sparks.frustumCulled = false;
  base.add(sparks);
  anims.push((t) => {
    for (const [g, sp] of arcs) g.rotation.y = t * sp;
    rune.rotation.z = t * 0.25;
    runeMat.color.copy(hdr('#ffffff', 1.9 + Math.sin(t * 3) * 0.4));
    under.intensity = 1.8 + Math.sin(t * 5) * 0.5;
    seeds.forEach(([a, r, o, sp], i) => {
      const k = (t * sp * 0.5 + o) % 3;
      pos[i * 3] = Math.cos(a + t * 0.3) * r;
      pos[i * 3 + 1] = 0.45 + k;
      pos[i * 3 + 2] = Math.sin(a + t * 0.3) * r;
    });
    sparks.geometry.attributes.position.needsUpdate = true;
  });

  let t = 0;
  return {
    root,
    top: 0.46, // altura do pé do lutador em cima do pedestal
    set visible(v) {
      root.visible = v;
    },
    get visible() {
      return root.visible;
    },
    update(dt) {
      if (!root.visible) return;
      t += dt;
      for (const a of anims) a(t);
    },
  };
}
