// Efeitos visuais do jogo de luta. Reaproveita a biblioteca de efeitos das frutas do jogo
// principal (src/vfx/fruto-fx.js: fogo, gelo, raios, ondas, cristais, areia, ímã, vórtices,
// marcas míticas) sem mudar nada nela, e soma o que a luta precisa: partículas voxel, projéteis
// que voam até o oponente, meteoros, pilares de pedra, aura da transformação, escudo, tremor
// de câmera e clarão de tela.

import * as THREE from 'three';
import { createFruitFX, FRUTOElements, FRUTOMythFX } from '../vfx/fruto-fx.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const MAX_PARTS = 700;

export class FightFx {
  constructor(scene) {
    this.scene = scene;
    this.time = 0;
    this.jobs = [];
    this.movers = []; // projéteis e quedas com trajetória própria
    this.auras = new Map();
    this.shakeAmt = 0;
    this.shakeTime = 0;
    this.slow = 0;

    // partículas: cubinhos (combina com o corpo voxel)
    this.parts = [];
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshBasicMaterial({ toneMapped: false });
    this.inst = new THREE.InstancedMesh(geo, mat, MAX_PARTS);
    this.inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.inst.setColorAt(0, new THREE.Color());
    this.inst.count = 0;
    this.inst.frustumCulled = false;
    scene.add(this.inst);
    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._e = new THREE.Euler();
    this._s = new THREE.Vector3();
    this._sc = new THREE.Vector3();

    const emit = (pos, c, count, speed, o) => this.emit(pos, c, count, speed, o);
    this.lib = createFruitFX({
      T: THREE, scene, V, mobile: false, soft: false, emit, now: () => this.time,
      shake: (a, d) => this.shake(a * 6, d), calm: () => false, ground: () => 0, level: () => 1,
    });
  }

  // ---------------------------------------------------------------- básico
  later(delay, fn) {
    this.jobs.push({ at: this.time + delay, fn });
  }

  shake(amount = 0.1, dur = 0.25) {
    this.shakeAmt = Math.max(this.shakeAmt, amount);
    this.shakeTime = Math.max(this.shakeTime, dur);
  }

  // câmera lenta curta (golpe fatal)
  slowMo(dur = 0.45) {
    this.slow = Math.max(this.slow, dur);
  }

  emit(pos, color, count = 12, speed = 3, o = {}) {
    const spread = o.spread ?? 0;
    const c = new THREE.Color(color);
    for (let i = 0; i < count && this.parts.length < MAX_PARTS; i++) {
      this.parts.push({
        x: pos.x + (Math.random() - 0.5) * spread, y: pos.y + Math.random() * spread * 0.3, z: pos.z + (Math.random() - 0.5) * spread,
        vx: (Math.random() - 0.5) * speed, vy: Math.random() * speed * (o.up ?? 1), vz: (Math.random() - 0.5) * speed,
        size: (o.size ?? 0.05) * 2.2, life: (o.life ?? 0.6) * (0.7 + Math.random() * 0.5), t: 0,
        g: -(o.gravity ?? 4), color: c, spin: Math.random() * 6,
      });
    }
  }

  sparks(pos, color, count = 12, speed = 3, o = {}) {
    this.emit(pos, color, count, speed, o);
  }

  // f: { id (forma da biblioteca), color }
  myth(fxId, kind, point, dir, index = 0) {
    if (['fenix', 'besta', 'oriental', 'ocidental'].includes(fxId)) FRUTOMythFX.emit(this.lib, fxId, kind, point, dir, 'humana', index);
  }

  spec(id, slot, scale) {
    return FRUTOElements.forMove(id, slot, scale);
  }

  // malha temporária com vida (usa a lista da biblioteca: some sozinha e devolve os materiais)
  add(root, life, update) {
    return this.lib.add(root, life, update);
  }

  mat(color, opacity = 0.9) {
    return this.lib.material(color, opacity);
  }

  // ---------------------------------------------------------------- peças próprias da luta
  // bola de energia genérica: núcleo + brilho + cubinhos girando
  orb(color, size = 0.3, accent = '#ffffff') {
    const root = new THREE.Group();
    const core = new THREE.Mesh(this.lib.geo.orb, this.mat(accent, 0.95));
    core.scale.setScalar(size * 0.55);
    const shell = new THREE.Mesh(this.lib.geo.orb, this.mat(color, 0.6));
    shell.scale.setScalar(size);
    root.add(core, shell, this.lib.sprite(color, size * 5, 0.55));
    for (let i = 0; i < 5; i++) {
      const m = new THREE.Mesh(this.lib.geo.cube, this.mat(i % 2 ? color : accent, 0.85));
      m.scale.setScalar(size * 0.28);
      m.userData.orbit = i;
      root.add(m);
    }
    root.userData.spin = (t) => {
      root.children.forEach((m) => {
        if (m.userData.orbit === undefined) return;
        const a = t * 7 + (m.userData.orbit * Math.PI * 2) / 5;
        m.position.set(Math.cos(a) * size * 1.4, Math.sin(a * 1.3) * size * 0.6, Math.sin(a) * size * 1.4);
        m.rotation.set(a, a * 0.7, 0);
      });
    };
    return root;
  }

  // lâmina em meia-lua (Lunar)
  crescent(color, size = 0.8) {
    const root = new THREE.Group();
    const arc = new THREE.Mesh(this.lib.geo.arc, this.mat(color, 0.95));
    arc.scale.setScalar(size);
    const inner = new THREE.Mesh(this.lib.geo.arc, this.mat('#ffffff', 0.8));
    inner.scale.setScalar(size * 0.9);
    root.add(arc, inner, this.lib.sprite(color, size * 3, 0.5));
    root.userData.spin = (t) => (root.rotation.z = t * 14);
    return root;
  }

  // bloco de pedra/ferro/gelo feito de cubos
  rock(color, size = 0.5, accent = null) {
    const root = new THREE.Group();
    for (let i = 0; i < 7; i++) {
      const m = new THREE.Mesh(this.lib.geo.cube, this.lib.material(i % 3 === 0 && accent ? accent : color, 1, true));
      const s = size * (0.5 + Math.random() * 0.45);
      m.scale.set(s, s * (0.8 + Math.random() * 0.4), s);
      m.position.set((Math.random() - 0.5) * size * 0.8, (Math.random() - 0.5) * size * 0.8, (Math.random() - 0.5) * size * 0.8);
      m.rotation.set(Math.random(), Math.random(), Math.random());
      root.add(m);
    }
    root.userData.spin = (t) => root.rotation.set(t * 3, t * 2, 0);
    return root;
  }

  // objeto que voa de A até o alvo (alvo é função → segue o oponente); chega e chama onHit
  fly(obj, from, target, { speed = 10, arc = 0, trail = null, trailColor = '#ffffff', onHit, kind = null } = {}) {
    obj.position.copy(from);
    this.scene.add(obj);
    const vis = kind ? { mesh: obj, kind, visualTimer: 0 } : null;
    this.movers.push({ obj, from: from.clone(), target, speed, arc, trail, trailColor, onHit, vis, t: 0, dist: 0, trailT: 0 });
  }

  // objeto que cai do céu no ponto (meteoro, pedra, lua)
  drop(obj, at, { height = 7, time = 0.55, onHit, trailColor = null, drift = 0 } = {}) {
    const from = at.clone().add(V(drift, height, 0));
    obj.position.copy(from);
    this.scene.add(obj);
    this.movers.push({ obj, from, to: at.clone(), dropTime: time, onHit, trailColor, t: 0, trailT: 0 });
  }

  // pilar que sobe do chão (pedra, magma, cristal de cubos)
  pillar(at, color, { height = 2.4, width = 0.7, life = 1.1, accent = null } = {}) {
    const root = new THREE.Group();
    root.position.copy(at);
    const blocks = [];
    const n = 5;
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(this.lib.geo.cube, this.lib.material(accent && i % 2 ? accent : color, 1, true));
      const w = width * (1 - i * 0.12);
      m.scale.set(w, height / n, w);
      m.rotation.y = i * 0.35;
      root.add(m);
      blocks.push({ m, i });
    }
    this.lib.cracks(at, accent ?? color, width * 1.6, life);
    return this.add(root, life, (o, t) => {
      const up = Math.min(1, t / 0.16) * (t > 0.8 ? 1 - (t - 0.8) / 0.2 : 1);
      blocks.forEach(({ m, i }) => {
        m.position.y = (i + 0.5) * (height / n) * up;
        m.visible = up > 0.02;
      });
    });
  }

  // escudo da defesa
  shield(fighter, color, life = 0.8) {
    const root = new THREE.Group();
    const s = new THREE.Mesh(this.lib.geo.orb, this.mat(color, 0.22));
    s.scale.set(0.95, 1.25, 0.95);
    const ring = new THREE.Mesh(this.lib.geo.band, this.mat('#ffffff', 0.6));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = -1.05;
    root.add(s, ring);
    root.position.copy(fighter.root.position).add(V(0, 1.15, 0));
    return this.add(root, life, (o, t) => {
      o.position.copy(fighter.root.position).add(V(0, 1.15, 0));
      o.scale.setScalar(t < 0.15 ? t / 0.15 : 1);
      s.material.opacity = 0.22 * (1 - Math.max(0, t - 0.7) / 0.3);
    });
  }

  // aura da forma transformada: cubos girando, anel no chão e brilho
  setAura(fighter, color, on, accent = '#ffffff') {
    let a = this.auras.get(fighter);
    if (!on) {
      if (a) {
        a.root.removeFromParent();
        this.auras.delete(fighter);
      }
      return;
    }
    if (a) return;
    const root = new THREE.Group();
    const nodes = [];
    for (let i = 0; i < 12; i++) {
      const m = new THREE.Mesh(this.lib.geo.cube, new THREE.MeshBasicMaterial({ color: i % 3 ? color : accent, transparent: true, opacity: 0.85, depthWrite: false }));
      m.scale.setScalar(0.09 + (i % 3) * 0.03);
      root.add(m);
      nodes.push(m);
    }
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.75, 0.95, 32), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;
    const glow = this.lib.sprite(color, 3.6, 0.28);
    glow.position.y = 1.2;
    root.add(ring, glow);
    this.scene.add(root);
    this.auras.set(fighter, { root, nodes, ring, glow, color });
  }

  // clarão na tela inteira (div por cima do jogo)
  screenFlash(color = '#ffffff', strength = 0.7) {
    let el = document.getElementById('luta-clarao');
    if (!el) {
      el = document.createElement('div');
      el.id = 'luta-clarao';
      el.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:1;opacity:0;transition:opacity .35s ease-out';
      document.body.appendChild(el);
    }
    el.style.transition = 'none';
    el.style.background = `radial-gradient(circle, ${color}, transparent 75%)`;
    el.style.opacity = String(strength);
    void el.offsetWidth;
    el.style.transition = 'opacity .45s ease-out';
    el.style.opacity = '0';
  }

  // ---------------------------------------------------------------- quadro
  update(dt) {
    this.time += dt;
    for (let i = this.jobs.length - 1; i >= 0; i--) {
      if (this.jobs[i].at > this.time) continue;
      const j = this.jobs.splice(i, 1)[0];
      j.fn();
    }
    this.lib.update(dt);
    this.updateMovers(dt);
    this.updateParts(dt);
    for (const [f, a] of this.auras) {
      a.root.position.copy(f.root.position);
      const t = this.time;
      a.nodes.forEach((m, i) => {
        const ang = t * 2.2 + (i * Math.PI * 2) / a.nodes.length;
        const r = 0.7 + 0.12 * Math.sin(t * 3 + i);
        m.position.set(Math.cos(ang) * r, 0.2 + ((i * 0.19 + t * 0.9) % 2.2), Math.sin(ang) * r);
        m.rotation.set(ang, ang * 0.5, 0);
      });
      a.ring.material.opacity = 0.4 + 0.2 * Math.sin(t * 6);
      a.glow.material.opacity = 0.22 + 0.08 * Math.sin(t * 5);
      if (Math.random() < dt * 14) this.emit(f.root.position.clone().add(V((Math.random() - 0.5) * 0.9, 0.2, (Math.random() - 0.5) * 0.6)), a.color, 1, 0.6, { up: 3, gravity: -2, life: 0.7, size: 0.05 });
    }
    if (this.shakeTime > 0) this.shakeTime -= dt;
    else this.shakeAmt = Math.max(0, this.shakeAmt - dt * 2);
    if (this.slow > 0) this.slow -= dt;
  }

  // deslocamento da câmera neste quadro (tremor)
  shakeOffset(out) {
    const a = this.shakeTime > 0 ? this.shakeAmt : 0;
    return out.set((Math.random() - 0.5) * a, (Math.random() - 0.5) * a, 0);
  }

  get timeScale() {
    return this.slow > 0 ? 0.35 : 1;
  }

  updateMovers(dt) {
    for (let i = this.movers.length - 1; i >= 0; i--) {
      const m = this.movers[i];
      m.t += dt;
      m.obj.userData.spin?.(m.t);
      let done = false;
      let pos;
      if (m.dropTime) {
        const k = Math.min(1, m.t / m.dropTime);
        pos = m.from.clone().lerp(m.to, k * k);
        done = k >= 1;
      } else {
        const tgt = m.target();
        const total = m.from.distanceTo(tgt);
        m.dist += m.speed * dt;
        const k = Math.min(1, m.dist / Math.max(0.01, total));
        pos = m.from.clone().lerp(tgt, k);
        pos.y += Math.sin(Math.PI * k) * m.arc;
        const dir = tgt.clone().sub(m.from).normalize();
        if (!m.vis) m.obj.lookAt(pos.clone().add(dir));
        done = k >= 1;
      }
      m.obj.position.copy(pos);
      if (m.vis) this.lib.travel(m.vis, dt);
      m.trailT -= dt;
      if (m.trailT <= 0 && (m.trailColor || m.trail)) {
        m.trailT = 0.03;
        this.emit(pos, m.trailColor ?? '#ffffff', 2, 0.8, { gravity: 0, life: 0.35, size: 0.05 });
      }
      if (done) {
        this.movers.splice(i, 1);
        this.lib.dispose(m.obj);
        m.onHit?.(pos);
      }
    }
  }

  updateParts(dt) {
    const P = this.parts;
    let n = 0;
    for (let i = P.length - 1; i >= 0; i--) {
      const p = P[i];
      p.t += dt;
      if (p.t >= p.life) {
        P[i] = P[P.length - 1];
        P.pop();
        continue;
      }
      p.vy += p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.y < 0.02) {
        p.y = 0.02;
        p.vy *= -0.3;
        p.vx *= 0.7;
        p.vz *= 0.7;
      }
    }
    for (const p of P) {
      const k = 1 - p.t / p.life;
      const s = p.size * (0.35 + 0.65 * k);
      this._e.set(p.spin * p.t, p.spin * 0.7 * p.t, 0);
      this._q.setFromEuler(this._e);
      this._m.compose(this._s.set(p.x, p.y, p.z), this._q, this._sc.set(s, s, s));
      this.inst.setMatrixAt(n, this._m);
      this.inst.setColorAt(n, p.color);
      n++;
    }
    this.inst.count = n;
    this.inst.instanceMatrix.needsUpdate = true;
    if (this.inst.instanceColor) this.inst.instanceColor.needsUpdate = true;
  }

  clear() {
    this.lib.clear();
    for (const m of this.movers) this.lib.dispose(m.obj);
    this.movers.length = 0;
    this.jobs.length = 0;
    this.parts.length = 0;
    for (const f of [...this.auras.keys()]) this.setAura(f, null, false);
  }
}

export { V };
