// Efeitos 2.0 das habilidades: uma camada nova, legível na câmera do jogo, por cima dos
// desenhos do laboratório. Cada fruta tem uma paleta e um elemento; cada formato de habilidade
// tem uma coreografia em quatro tempos:
//   preparação (sigilo no chão, energia convergindo na mão) → liberação (arco de corte, feixe,
//   cúpula, coluna, onda de choque) → impacto (clarão, estilhaços do elemento, marca no chão)
//   → rastro (brasas, neve, folhas, poeira que somem devagar).
// As formas novas com modelo próprio (Besta e Cavalo Demônio) também chamam beast(): bote,
// rugido e ataque saem no quadro certo da animação do modelo.
// Tudo é visual: quem decide dano e alvo continua sendo o sistema de poderes.

import * as THREE from 'three';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const v3 = (p) => V(p.x, p.y, p.z);
const ease = (t) => 1 - (1 - t) ** 3;
const MAX_ITEMS = 70;
// tudo dura um pouco mais que o golpe em si: o olho precisa de ~0,4 s para ler a forma
const LINGER = 1.6;

// elemento e paleta [principal, miolo quente/claro, sombra] de cada fruta
export const ELEMENTS = {
  impacto: { el: 'cinetico', c: ['#7fb8ff', '#ffffff', '#2a4a7a'] },
  brasa: { el: 'fogo', c: ['#ff7a2a', '#ffe08a', '#7a1e08'] },
  geada: { el: 'gelo', c: ['#8ee8ff', '#ffffff', '#2a6a9a'] },
  tormenta: { el: 'raio', c: ['#ffe45a', '#ffffff', '#6a5a1a'] },
  lobo: { el: 'fera', c: ['#c8d0dc', '#ffffff', '#3a3e48'] },
  eclipse: { el: 'sombra', c: ['#9a6cff', '#e8d8ff', '#120a24'] },
  mare: { el: 'agua', c: ['#3ab8e8', '#e8fffb', '#0a3a6a'] },
  cristal: { el: 'cristal', c: ['#ff8ac8', '#fff0f8', '#7a2a5a'] },
  eco: { el: 'som', c: ['#7af0c0', '#ffffff', '#1a5a4a'] },
  falcao: { el: 'vento', c: ['#f0d8a8', '#ffffff', '#6a5030'] },
  duna: { el: 'areia', c: ['#e8b870', '#fff0c8', '#7a5a2a'] },
  ima: { el: 'magneto', c: ['#ff5a6a', '#9ad8ff', '#2a2a3a'] },
  besta: { el: 'fera', c: ['#ff2a40', '#fff4f0', '#5a0a14'] },
  fenix: { el: 'fogo', c: ['#6cf7ff', '#ffdf6b', '#0a4a6a'] },
  oriental: { el: 'raio', c: ['#ffbe33', '#fff4c8', '#7a3a0a'] },
  ocidental: { el: 'fogo', c: ['#ff931e', '#ffe0a0', '#6a1a08'] },
  magma: { el: 'lava', c: ['#ff5a1a', '#ffd070', '#2a1410'] },
  tigre: { el: 'fera', c: ['#ffd56a', '#ffffff', '#1a1418'] },
  lunar: { el: 'lua', c: ['#b89cff', '#f4f0ff', '#1a1440'] },
  yete: { el: 'gelo', c: ['#7ad8ff', '#ffffff', '#2a2a7a'] },
  guardiao: { el: 'natureza', c: ['#5ab43a', '#d8ff9a', '#3a2010'] },
  cavalo: { el: 'abismo', c: ['#2ac8e0', '#c8fbff', '#0e1024'] },
};
const elemOf = (id, color) => ELEMENTS[id] ?? { el: 'cinetico', c: [color ?? '#ffffff', '#ffffff', '#222222'] };

export class SkillFx {
  // glow: PowerFx (faíscas, clarões, cubos); ground(x, z): altura do chão; shake(força)
  constructor({ scene, glow = null, ground = () => 0, shake = () => {}, light = false }) {
    this.scene = scene;
    this.glow = glow;
    this.ground = ground;
    this.shake = shake;
    this.light = light;
    this.items = [];
    this.jobs = [];
    this.time = 0;
    this.geo = {
      ring: new THREE.RingGeometry(0.82, 1, 48),
      thin: new THREE.RingGeometry(0.94, 1, 48),
      disc: new THREE.CircleGeometry(1, 40),
      crescent: new THREE.RingGeometry(0.72, 1, 36, 1, -1.05, 2.1),
      dome: new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2),
      cyl: new THREE.CylinderGeometry(1, 1, 1, 16, 1, true),
      cone: new THREE.ConeGeometry(1, 1, 12, 1, true),
      plane: new THREE.PlaneGeometry(1, 1),
      shard: new THREE.OctahedronGeometry(1, 0),
    };
    this.shared = new Set(Object.values(this.geo));
  }

  // ===== base =====
  mat(color, opacity = 0.85, additive = true) {
    return new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
  }

  add(obj, life, frame) {
    if (this.items.length >= MAX_ITEMS) {
      const old = this.items.shift();
      this.drop(old);
    }
    this.scene.add(obj);
    const it = { obj, life: life * LINGER, t: 0, frame };
    this.items.push(it);
    frame?.(0, obj, 0);
    return obj;
  }

  drop(it) {
    this.scene.remove(it.obj);
    it.obj.traverse((o) => {
      if (o.material) o.material.dispose();
      if (o.geometry && !this.shared.has(o.geometry)) o.geometry.dispose();
    });
  }

  later(delay, fn) {
    if (delay <= 0) fn();
    else this.jobs.push({ at: this.time + delay, fn });
  }

  floor(p, off = 0.06) {
    return V(p.x, this.ground(p.x, p.z) + off, p.z);
  }

  update(dt) {
    this.time += dt;
    for (let i = this.jobs.length - 1; i >= 0; i--) {
      if (this.jobs[i].at > this.time) continue;
      const j = this.jobs.splice(i, 1)[0];
      j.fn();
    }
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.t += dt;
      const u = Math.min(1, it.t / it.life);
      it.frame?.(u, it.obj, dt);
      if (it.t >= it.life) {
        this.drop(it);
        this.items.splice(i, 1);
      }
    }
  }

  clear() {
    for (const it of this.items) this.drop(it);
    this.items.length = 0;
    this.jobs.length = 0;
  }

  // ===== primitivas =====
  // onda de choque: anel duplo que abre no chão (ou de pé, vertical)
  shock(pos, color, radius, life = 0.45, { vertical = false, yaw = 0, hot = '#ffffff' } = {}) {
    const g = new THREE.Group();
    const outer = new THREE.Mesh(this.geo.ring, this.mat(color, 0.95));
    const inner = new THREE.Mesh(this.geo.thin, this.mat(hot, 0.8));
    g.add(outer, inner);
    if (vertical) {
      g.position.copy(pos);
      g.rotation.y = yaw;
    } else {
      g.position.copy(this.floor(pos, 0.09));
      g.rotation.x = -Math.PI / 2;
    }
    return this.add(g, life, (u) => {
      const e = ease(u);
      outer.scale.setScalar(0.25 + radius * e);
      inner.scale.setScalar(0.15 + radius * 0.86 * Math.min(1, e * 1.2));
      outer.material.opacity = 0.95 * (1 - u);
      inner.material.opacity = 0.8 * (1 - u) ** 2;
    });
  }

  // cúpula de energia que infla e some (explosões em área)
  dome(pos, color, radius, life = 0.5) {
    const m = new THREE.Mesh(this.geo.dome, this.mat(color, 0.5));
    m.position.copy(this.floor(pos, 0));
    return this.add(m, life, (u) => {
      const e = ease(Math.min(1, u * 1.4));
      m.scale.set(radius * e, radius * e * 0.75, radius * e);
      m.material.opacity = 0.5 * (1 - u) ** 1.5;
    });
  }

  // arco de corte (garras, lâminas, socos largos) de frente para dir
  slash(pos, dir, color, size = 2, { roll = 0, life = 0.28, hot = '#ffffff', sweep = 1 } = {}) {
    const g = new THREE.Group();
    const a = new THREE.Mesh(this.geo.crescent, this.mat(color, 0.95));
    const b = new THREE.Mesh(this.geo.crescent, this.mat(hot, 0.85));
    b.scale.setScalar(0.92);
    g.add(a, b);
    g.position.copy(pos);
    // o arco fica em pé, virado para a frente; roll inclina (corte diagonal)
    g.rotation.order = 'YXZ';
    g.rotation.y = Math.atan2(dir.x, dir.z) + Math.PI / 2;
    g.rotation.z = roll;
    return this.add(g, life, (u) => {
      const e = ease(u);
      g.scale.setScalar(size * (0.6 + 0.5 * e));
      a.rotation.z = sweep * (-0.9 + 1.8 * e);
      b.rotation.z = a.rotation.z;
      a.material.opacity = 0.95 * (1 - u);
      b.material.opacity = 0.85 * (1 - u) ** 2;
    });
  }

  // feixe reto (laser, linha de força, rastro de investida)
  beam(from, to, color, width = 0.6, life = 0.35, hot = '#ffffff') {
    const d = v3(to).sub(from);
    const len = Math.max(0.1, d.length());
    const g = new THREE.Group();
    const outer = new THREE.Mesh(this.geo.cyl, this.mat(color, 0.7));
    const core = new THREE.Mesh(this.geo.cyl, this.mat(hot, 0.9));
    g.add(outer, core);
    g.position.copy(from).addScaledVector(d, 0.5);
    g.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
    return this.add(g, life, (u) => {
      const w = width * (u < 0.15 ? u / 0.15 : 1 - (u - 0.15) / 0.85 * 0.9);
      outer.scale.set(w, len, w);
      core.scale.set(w * 0.4, len, w * 0.4);
      outer.material.opacity = 0.7 * (1 - u);
      core.material.opacity = 0.9 * (1 - u) ** 2;
    });
  }

  // coluna que desce do céu ou sobe do chão
  column(pos, color, radius, height = 8, life = 0.55, hot = '#ffffff') {
    const base = this.floor(pos, 0);
    const g = new THREE.Group();
    const outer = new THREE.Mesh(this.geo.cyl, this.mat(color, 0.65));
    const core = new THREE.Mesh(this.geo.cyl, this.mat(hot, 0.85));
    g.add(outer, core);
    g.position.copy(base);
    return this.add(g, life, (u) => {
      const h = height * Math.min(1, u * 5);
      const r = radius * (u < 0.2 ? 0.6 + u * 2 : 1 - (u - 0.2) * 0.9);
      outer.scale.set(r, h, r);
      core.scale.set(r * 0.4, h, r * 0.4);
      outer.position.y = core.position.y = h / 2;
      g.rotation.y = u * 4;
      outer.material.opacity = 0.65 * (1 - u);
      core.material.opacity = 0.85 * (1 - u) ** 2;
    });
  }

  // leque (rugido, sopro) no chão à frente
  fan(pos, dir, color, range, angle = 75, life = 0.4) {
    const half = (angle * Math.PI) / 360;
    const geo = new THREE.CircleGeometry(1, 28, Math.PI / 2 - half, half * 2);
    const m = new THREE.Mesh(geo, this.mat(color, 0.55));
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = Math.atan2(dir.x, dir.z);
    m.position.copy(this.floor(pos, 0.12));
    return this.add(m, life, (u) => {
      m.scale.setScalar(range * (0.25 + 0.75 * ease(u)));
      m.material.opacity = 0.55 * (1 - u);
    });
  }

  // marca no chão que escurece e some devagar (queimado, geada, rachado)
  scorch(pos, color, radius, life = 2.2) {
    const m = new THREE.Mesh(this.geo.disc, this.mat(color, 0.55, false));
    m.rotation.x = -Math.PI / 2;
    m.position.copy(this.floor(pos, 0.05));
    m.renderOrder = 1;
    return this.add(m, life, (u) => {
      m.scale.setScalar(radius * (0.7 + 0.3 * ease(Math.min(1, u * 6))));
      m.material.opacity = 0.55 * (1 - u) ** 1.3;
    });
  }

  // sigilo de preparação: dois anéis girando em sentidos opostos e um disco que acende
  sigil(pos, color, radius, life, hot = '#ffffff') {
    const g = new THREE.Group();
    const a = new THREE.Mesh(this.geo.thin, this.mat(color, 0.9));
    const b = new THREE.Mesh(this.geo.thin, this.mat(hot, 0.7));
    const d = new THREE.Mesh(this.geo.disc, this.mat(color, 0.15));
    const ticks = [];
    for (let i = 0; i < 6; i++) {
      const t = new THREE.Mesh(this.geo.plane, this.mat(color, 0.9));
      t.scale.set(0.12, 0.42, 1);
      const ang = (i / 6) * Math.PI * 2;
      t.position.set(Math.cos(ang) * 0.8, Math.sin(ang) * 0.8, 0);
      t.rotation.z = ang + Math.PI / 2;
      ticks.push(t);
    }
    const spin = new THREE.Group();
    spin.add(a, ...ticks);
    g.add(spin, b, d);
    g.rotation.x = -Math.PI / 2;
    g.position.copy(this.floor(pos, 0.08));
    return this.add(g, life, (u, o, dt) => {
      const grow = ease(Math.min(1, u * 3));
      g.scale.setScalar(radius * grow);
      spin.rotation.z += (dt ?? 0) * 3;
      b.rotation.z -= (dt ?? 0) * 5;
      b.scale.setScalar(0.62 + 0.08 * Math.sin(u * 30));
      const fade = u > 0.85 ? (1 - u) / 0.15 : 1;
      a.material.opacity = 0.9 * fade;
      b.material.opacity = 0.7 * fade;
      d.material.opacity = (0.08 + 0.22 * u) * fade;
      for (const t of ticks) t.material.opacity = 0.9 * fade;
    });
  }

  // energia que converge para um ponto (carga na mão)
  converge(pos, color, radius = 1.6, n = 14, life = 0.5) {
    const G = this.glow;
    if (!G?.glow) return;
    const k = this.light ? Math.ceil(n / 2) : n;
    for (let i = 0; i < k && G.glow.length < 270; i++) {
      const a = Math.random() * Math.PI * 2;
      const b = (Math.random() - 0.3) * 1.2;
      const r = radius * (0.6 + Math.random() * 0.4);
      const off = V(Math.cos(a) * r, Math.sin(b) * r, Math.sin(a) * r);
      const t = life * (0.7 + Math.random() * 0.3);
      G.glow.push({ x: pos.x + off.x, y: pos.y + off.y, z: pos.z + off.z, vx: -off.x / t, vy: -off.y / t, vz: -off.z / t, size: 0.5 + Math.random() * 0.4, life: t, t: 0, gravity: 0, color: new THREE.Color(color), grow: -0.5 });
    }
  }

  // estilhaços pontiagudos (gelo, cristal) que voam e caem
  shards(pos, color, n = 6, size = 0.35, speed = 5, life = 0.8) {
    const g = new THREE.Group();
    const parts = [];
    const k = this.light ? Math.ceil(n / 2) : n;
    for (let i = 0; i < k; i++) {
      const m = new THREE.Mesh(this.geo.shard, this.mat(color, 0.9, false));
      const a = Math.random() * Math.PI * 2;
      const v = V(Math.cos(a) * speed * (0.4 + Math.random() * 0.6), speed * (0.6 + Math.random() * 0.7), Math.sin(a) * speed * (0.4 + Math.random() * 0.6));
      m.scale.set(size * 0.5, size * 1.4, size * 0.5);
      g.add(m);
      parts.push({ m, v, p: V(0, 0.3, 0), s: Math.random() * 8 });
    }
    g.position.copy(pos);
    return this.add(g, life, (u, o, dt = 0) => {
      for (const q of parts) {
        q.v.y -= 16 * dt;
        q.p.addScaledVector(q.v, dt);
        if (q.p.y < -pos.y + this.ground(pos.x + q.p.x, pos.z + q.p.z) + 0.1) {
          q.p.y = -pos.y + this.ground(pos.x + q.p.x, pos.z + q.p.z) + 0.1;
          q.v.multiplyScalar(0.3);
        }
        q.m.position.copy(q.p);
        q.m.rotation.x += dt * q.s;
        q.m.rotation.y += dt * q.s * 0.7;
        q.m.material.opacity = 0.9 * (1 - u * u);
      }
    });
  }

  // ===== sabor de cada elemento (partículas próprias no ponto) =====
  flavor(el, pal, at, scale = 1, dir = null) {
    const G = this.glow;
    if (!G) return;
    const [c, hot, dark] = pal;
    const s = scale;
    const up = (y) => V(at.x, at.y + y, at.z);
    switch (el) {
      case 'fogo':
      case 'lava':
        G.spark(up(0.3), c, { count: Math.round(10 * s), speed: 2.5 * s, size: 0.9, up: 5, gravity: 2.5, life: 0.9, spread: s });
        G.spark(up(0.4), hot, { count: Math.round(6 * s), speed: 1.5 * s, size: 0.7, up: 4, gravity: 3, life: 0.7, spread: s * 0.6 });
        if (el === 'lava') G.burst(up(0.3), dark, { count: Math.round(8 * s), speed: 4.5 * s, size: 0.3, up: 6, gravity: -18, life: 0.9 });
        break;
      case 'gelo':
        this.shards(up(0), c, Math.round(5 * s), 0.3 * Math.sqrt(s), 5 * Math.sqrt(s));
        G.spark(up(1.5), '#ffffff', { count: Math.round(10 * s), speed: 1.2, size: 0.5, up: 0.3, gravity: -0.8, life: 1.4, spread: 2 * s });
        break;
      case 'raio':
        for (let i = 0; i < Math.round(2 + s); i++) {
          const a = Math.random() * Math.PI * 2;
          const r = 1.2 + Math.random() * 1.6 * s;
          G.bolt(up(1 + Math.random()), V(at.x + Math.cos(a) * r, at.y + 0.2, at.z + Math.sin(a) * r), i % 2 ? hot : c, 0.22);
        }
        G.spark(up(0.6), hot, { count: Math.round(8 * s), speed: 7, size: 0.5, up: 3, gravity: -10, life: 0.35 });
        break;
      case 'fera':
        G.burst(up(0.8), c, { count: Math.round(8 * s), speed: 5, size: 0.22, up: 3, gravity: -14, life: 0.5 });
        G.spark(up(1), hot, { count: Math.round(6 * s), speed: 6, size: 0.6, up: 2, gravity: -6, life: 0.3 });
        break;
      case 'sombra':
      case 'abismo':
        G.spark(up(0.5), dark, { count: Math.round(8 * s), speed: 1.5, size: 1.4, up: 1.5, gravity: 0.5, life: 1, spread: s });
        G.spark(up(0.8), c, { count: Math.round(8 * s), speed: 2, size: 0.7, up: el === 'abismo' ? 4 : 0.5, gravity: el === 'abismo' ? 2 : -0.5, life: 0.9, spread: s });
        break;
      case 'agua':
        G.burst(up(0.2), c, { count: Math.round(12 * s), speed: 4, size: 0.24, up: 7, gravity: -18, life: 0.8 });
        G.spark(up(0.4), hot, { count: Math.round(8 * s), speed: 3, size: 0.6, up: 4, gravity: -9, life: 0.6 });
        break;
      case 'cristal':
        this.shards(up(0), c, Math.round(6 * s), 0.32 * Math.sqrt(s), 6);
        G.spark(up(1), hot, { count: Math.round(8 * s), speed: 4, size: 0.5, up: 3, gravity: -6, life: 0.5 });
        break;
      case 'som':
        for (let i = 0; i < 3; i++) this.later(i * 0.07, () => this.shock(up(1.2), i % 2 ? hot : c, (1.4 + i * 0.9) * s, 0.4, { vertical: true, yaw: dir ? Math.atan2(dir.x, dir.z) : 0 }));
        break;
      case 'vento':
        for (let i = 0; i < 2; i++) this.later(i * 0.06, () => this.shock(up(0.6 + i * 0.8), i ? hot : c, (1.6 + i * 0.6) * s, 0.45));
        G.spark(up(0.8), hot, { count: Math.round(8 * s), speed: 6, size: 0.4, up: 2, gravity: 0, life: 0.5, spread: s });
        break;
      case 'areia':
        G.burst(up(0.2), c, { count: Math.round(14 * s), speed: 3.5, size: 0.22, up: 3, gravity: -6, life: 1.1, spread: s });
        G.spark(up(0.6), hot, { count: Math.round(6 * s), speed: 2, size: 1.2, up: 1, gravity: 0, life: 1.2, spread: s * 1.5 });
        break;
      case 'magneto':
        for (let i = 0; i < Math.round(2 + s); i++) {
          const a = Math.random() * Math.PI * 2;
          const r = 1.5 * s;
          G.bolt(up(1), V(at.x + Math.cos(a) * r, at.y + 1 + Math.random(), at.z + Math.sin(a) * r), i % 2 ? hot : c, 0.25);
        }
        G.burst(up(0.8), '#c8d0dc', { count: Math.round(6 * s), speed: 4, size: 0.16, up: 2, gravity: -10, life: 0.5 });
        break;
      case 'lua':
        G.spark(up(1), hot, { count: Math.round(10 * s), speed: 1, size: 0.8, up: 1.5, gravity: 0.2, life: 1.3, spread: s * 1.4 });
        G.spark(up(0.6), c, { count: Math.round(6 * s), speed: 2.4, size: 0.7, up: 1, gravity: 0, life: 0.8, spread: s });
        break;
      case 'natureza':
        G.burst(up(0.6), c, { count: Math.round(10 * s), speed: 3, size: 0.2, up: 4, gravity: -3, life: 1.4, spread: s });
        G.burst(up(0.2), dark, { count: Math.round(6 * s), speed: 4, size: 0.3, up: 5, gravity: -16, life: 0.8 });
        G.spark(up(0.8), hot, { count: Math.round(5 * s), speed: 1.5, size: 0.6, up: 2, gravity: 0.3, life: 1 });
        break;
      default: // cinético
        G.burst(up(0.6), c, { count: Math.round(8 * s), speed: 7, size: 0.2, up: 2, gravity: -12, life: 0.4 });
        G.spark(up(0.8), hot, { count: Math.round(8 * s), speed: 8, size: 0.5, up: 2, gravity: -4, life: 0.3 });
    }
  }

  // ===== coreografia por formato =====
  // força visual: leve (0), média (1), forte (2); o despertar e as formas aumentam
  power(p) {
    return 1 + (p.slot ?? 0) * 0.35 + (p.awake ? 0.25 : 0);
  }

  // preparação: sigilo sob o personagem e energia convergindo para a mão
  windup(p, { pos, dir, dest, release }) {
    if (!pos || !dir) return;
    const E = elemOf(p.fruit, p.color);
    const [c, hot] = E.c;
    const t = Math.max(0.15, release ?? 0.3);
    const s = this.power(p);
    this.sigil(pos, c, 1.3 + 0.5 * s, t + 0.12, hot);
    const hand = V(pos.x + dir.x * 0.9, pos.y + 2.3, pos.z + dir.z * 0.9);
    this.converge(hand, c, 1.4 + 0.4 * s, Math.round(10 * s), t);
    this.later(t * 0.5, () => this.converge(hand, hot, 1.1, Math.round(6 * s), t * 0.5));
    // golpes em ponto marcado: sigilo também no destino
    if (dest && (p.kind === 'alvo' || p.kind === 'pilares')) this.sigil(dest, c, (p.params?.radius ?? 3) * 0.9, t + 0.3, hot);
  }

  // liberação (chamada no quadro de contato de cada formato)
  release(p, { pos, dir, yaw }) {
    if (!pos) return;
    dir ??= yaw != null ? { x: Math.sin(yaw), y: 0, z: Math.cos(yaw) } : { x: 0, y: 0, z: 1 };
    const E = elemOf(p.fruit, p.color);
    const [c, hot, dark] = E.c;
    const s = this.power(p);
    const q = p.params ?? {};
    const d = v3(dir).setY(0);
    if (d.lengthSq() < 1e-6) d.set(0, 0, 1);
    d.normalize();
    const g = this.floor(pos, 0);
    const chest = V(pos.x + d.x * 1.2, pos.y + 1.7, pos.z + d.z * 1.2);
    const G = this.glow;
    switch (p.kind) {
      case 'golpe':
      case 'contra': {
        const reach = Math.min(4.4, q.range ?? 3.5);
        const hit = chest.clone().addScaledVector(d, reach * 0.45);
        this.slash(hit, d, c, 2.4 * s, { roll: 0.5, hot });
        if (s > 1.2) this.later(0.06, () => this.slash(hit, d, hot, 1.7 * s, { roll: -0.6, hot: c, sweep: -1 }));
        G?.flash(hit, c, 2.4 * s, 0.25);
        this.shock(hit, c, 1.9 * s, 0.3, { vertical: true, yaw: Math.atan2(d.x, d.z) + Math.PI / 2, hot });
        this.flavor(E.el, E.c, this.floor(hit, 0), 0.8 * s, d);
        break;
      }
      case 'cone': {
        const range = q.range ?? 7;
        this.fan(g, d, c, range, q.angle ?? 75, 0.4);
        this.later(0.05, () => this.fan(g, d, hot, range * 0.8, (q.angle ?? 75) * 0.7, 0.3));
        for (let i = 0; i < 3; i++) this.later(i * 0.06, () => this.shock(chest.clone().addScaledVector(d, 1 + i * 1.6), i % 2 ? hot : c, 1.4 + i * 0.9, 0.38, { vertical: true, yaw: Math.atan2(d.x, d.z) + Math.PI / 2, hot }));
        for (let i = 1; i <= 3; i++) this.later(i * 0.05, () => this.flavor(E.el, E.c, this.floor(g.clone().addScaledVector(d, (range * i) / 3.4)), 0.7 * s, d));
        break;
      }
      case 'area':
      case 'recuo':
      case 'queda':
      case 'cura': {
        const r = q.radius ?? 4;
        const col = p.kind === 'cura' ? '#7aff9a' : c;
        this.dome(g, col, r * 0.9, 0.5);
        this.shock(g, col, r * 1.15, 0.5, { hot });
        this.later(0.1, () => this.shock(g, hot, r * 0.8, 0.4, { hot: col }));
        if (p.kind !== 'cura') this.scorch(g, dark, r * 0.8, 2.4);
        if (p.kind === 'queda') this.column(g, c, 1.2, 6, 0.4, hot);
        G?.flash(V(g.x, g.y + 1, g.z), col, r * 1.4, 0.3);
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          this.later(0.03 * i, () => this.flavor(E.el, E.c, this.floor(V(g.x + Math.sin(a) * r * 0.6, 0, g.z + Math.cos(a) * r * 0.6)), 0.5 * s, d));
        }
        this.flavor(E.el, E.c, g, s, d);
        if (p.slot >= 2) this.shake(0.08);
        break;
      }
      case 'teleporte': {
        this.shock(g, c, 2.2, 0.35, { hot });
        this.column(g, c, 0.9, 4, 0.35, hot);
        this.flavor(E.el, E.c, g, 0.8, d);
        break;
      }
      default:
        break;
    }
  }

  // um pulso de golpe em ponto marcado (raio do céu, gêiser, pilar)
  pulse(p, at0, i = 0) {
    const E = elemOf(p.fruit, p.color);
    const [c, hot, dark] = E.c;
    const r = p.params?.radius ?? 3;
    const at = this.floor(at0, 0);
    const s = this.power(p);
    this.column(at, c, r * 0.35, 9, 0.5, hot);
    this.shock(at, c, r * 1.2, 0.45, { hot });
    if (i === 0) this.scorch(at, dark, r * 0.8, 2.4);
    this.glow?.flash(V(at.x, at.y + 1, at.z), c, r * 1.3, 0.3);
    this.flavor(E.el, E.c, at, 0.9 * s);
  }

  // um pulso de golpe em linha (onda, feixe, rajada)
  lane(p, start0, dir0, len, half) {
    const E = elemOf(p.fruit, p.color);
    const [c, hot] = E.c;
    const d = v3(dir0).setY(0).normalize();
    const start = this.floor(start0, 1.2);
    const end = start.clone().addScaledVector(d, len);
    const s = this.power(p);
    this.beam(start, end, c, Math.max(0.5, half * 0.9), 0.4, hot);
    const n = Math.max(3, Math.round(len / 2.2));
    for (let k = 0; k < n; k++) {
      const at = this.floor(start.clone().addScaledVector(d, ((k + 0.5) * len) / n), 0);
      this.later(k * 0.04, () => {
        this.shock(at, k % 2 ? hot : c, half * 1.4, 0.35, { hot });
        if (k % 2 === 0) this.flavor(E.el, E.c, at, 0.55 * s, d);
      });
    }
  }

  // pilares (vários pontos ao mesmo tempo)
  pillars(p, spots) {
    for (const sp of spots) this.pulse({ ...p, params: { radius: p.params?.pillar ?? 1.9 } }, sp, 1);
  }

  // projétil: brilho e rastro enquanto voa; explosão ao parar
  trail(p, pos) {
    const E = elemOf(p.fruit, p.color);
    this.glow?.spark(pos, E.c[1], { count: 1, speed: 0.4, size: 0.9, up: 0.2, gravity: 0, life: 0.3 });
  }

  burst(p, pos, explode = 0) {
    const E = elemOf(p.fruit, p.color);
    const [c, hot, dark] = E.c;
    const at = v3(pos);
    const r = Math.max(1.6, explode * 1.1);
    this.shock(at, c, r * 1.3, 0.4, { hot });
    this.dome(at, c, r * 0.8, 0.4);
    if (explode) this.scorch(at, dark, r * 0.8, 2);
    this.glow?.flash(at, c, r * 1.5, 0.28);
    this.flavor(E.el, E.c, this.floor(at, 0), explode ? 1.1 : 0.7);
  }

  // investida: onda na saída, faíscas no caminho, feixe e choque na chegada
  dash(p, from, to, dir, phase) {
    const E = elemOf(p.fruit, p.color);
    const [c, hot] = E.c;
    if (phase === 'start') {
      this.shock(from, c, 2.8, 0.35, { hot });
      this.scorch(from, c, 1.4, 0.8);
      this.flavor(E.el, E.c, this.floor(from, 0), 0.6, dir);
      this.dashFrom = v3(from);
    } else if (phase === 'trail') {
      this.glow?.spark(V(to.x, to.y + 1.2, to.z), c, { count: 2, speed: 1, size: 0.8, up: 0.5, gravity: 0, life: 0.35, spread: 0.6 });
    } else if (phase === 'end') {
      const a = this.dashFrom ?? v3(from);
      this.beam(V(a.x, a.y + 1.3, a.z), V(to.x, to.y + 1.3, to.z), c, 0.9, 0.35, hot);
      this.shock(to, c, 3, 0.4, { hot });
      this.flavor(E.el, E.c, this.floor(to, 0), 0.9, dir);
      this.dashFrom = null;
    }
  }

  // acerto num alvo: clarão, mini onda de pé e estilhaços do elemento
  hit(p, at, dir) {
    const E = elemOf(p.fruit, p.color);
    const [c, hot] = E.c;
    const pt = v3(at);
    const d = v3(dir ?? { x: 0, y: 0, z: 1 }).setY(0);
    if (d.lengthSq() < 1e-6) d.set(0, 0, 1);
    d.normalize();
    this.glow?.flash(pt, hot, 1.8, 0.18);
    this.shock(pt, c, 1.2, 0.25, { vertical: true, yaw: Math.atan2(d.x, d.z) + Math.PI / 2, hot });
    this.flavor(E.el, E.c, this.floor(pt, 0), 0.45, d);
  }

  // ===== Feras com modelo próprio (Besta e Cavalo Demônio) =====
  // event: 'ataque' (golpe das garras/cascos), 'bote' (aterrissagem do salto), 'rugido'
  beast(fruitId, event, pos, dir, scale = 1) {
    const E = elemOf(fruitId);
    const [c, hot, dark] = E.c;
    const d = v3(dir).setY(0);
    if (d.lengthSq() < 1e-6) d.set(0, 0, 1);
    d.normalize();
    const g = this.floor(pos, 0);
    const head = V(pos.x + d.x * 2.4 * scale, pos.y + 2.4 * scale, pos.z + d.z * 2.4 * scale);
    const yaw = Math.atan2(d.x, d.z) + Math.PI / 2;
    if (event === 'ataque') {
      const at = head.clone().addScaledVector(d, 0.8).add(V(0, -0.8, 0));
      for (let i = 0; i < 3; i++) {
        const side = V(d.z, 0, -d.x).multiplyScalar((i - 1) * 0.45);
        this.later(i * 0.03, () => this.slash(at.clone().add(side), d, i === 1 ? hot : c, 2.6 * scale, { roll: 1.2, hot, life: 0.3 }));
      }
      this.glow?.flash(at, c, 3.2, 0.25);
      this.flavor(E.el, E.c, this.floor(at, 0), 1, d);
      this.shake(0.05);
    } else if (event === 'bote') {
      const land = g.clone().addScaledVector(d, 1.6 * scale);
      this.shock(land, c, 5.5 * scale, 0.55, { hot });
      this.later(0.08, () => this.shock(land, hot, 3.8 * scale, 0.45, { hot: c }));
      this.dome(land, c, 3.4 * scale, 0.45);
      this.scorch(land, dark, 3 * scale, 2.6);
      this.glow?.burst(V(land.x, land.y + 0.3, land.z), '#6a5a4a', { count: 16, speed: 7, size: 0.3, up: 6, gravity: -18, life: 0.9 });
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        this.later(0.02 * i, () => this.flavor(E.el, E.c, this.floor(V(land.x + Math.sin(a) * 2.6, 0, land.z + Math.cos(a) * 2.6)), 0.7, d));
      }
      this.shake(0.12);
    } else if (event === 'rugido') {
      for (let i = 0; i < 4; i++) {
        this.later(i * 0.09, () => this.shock(head.clone().addScaledVector(d, 0.8 + i * 1.5), i % 2 ? hot : c, 1.6 + i * 1.1, 0.5, { vertical: true, yaw, hot }));
      }
      this.fan(g, d, c, 9 * scale, 80, 0.55);
      this.glow?.flash(head, c, 3, 0.35);
      this.later(0.15, () => this.flavor(E.el, E.c, this.floor(head.clone().addScaledVector(d, 3), 0), 1.2, d));
      this.shake(0.09);
    }
  }
}
