// Ponte entre o jogo e os efeitos do Laboratório Voxel (fruto-fx.js; atualização 18).
// O sistema de poderes (powers.js) continua decidindo quem é atingido, quanto dano e quando;
// aqui só se escolhe o efeito do laboratório para cada fruta e formato de golpe, seguindo a
// coreografia do próprio laboratório (releaseSpell/elementalSkill/mythSkill):
//   Impacto: pistão cinético, explosão cinética, faixa de ruptura
//   Brasa: cometa de fogo, rastro de chamas, pilares de fogo com rachaduras
//   Geada: espinhos de gelo em fila, muralha de gelo, anel de espinhos com neve
//   Tormenta: raios em cadeia, nuvem de tempestade com descargas
//   Maré: onda gigante, redemoinho, olho da maré
//   Cristal: lasca de cristal, anel de prismas, geodo
//   Eco: ondas de ressonância; Duna: pedra de areia, furacão; Ímã: linhas magnéticas
//   Eclipse: orbe sombrio, portais, vórtice; Lobo/Falcão: garras e penas
//   Fênix, Besta e Dragões: marcas míticas (FRUTOMythFX) com fogo, raios e pulsos
// Também: carga na mão durante o gesto, aura da fruta (forte no despertar), rastro da
// investida e o contato dos socos com a fruta equipada.

import * as THREE from 'three';
import { createFruitFX, FRUTOElements, FRUTOMythFX } from './fruto-fx.js';
import { BestaFx } from './bestaFx.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const v3 = (p) => V(p.x, p.y, p.z);
// projétil de cada fruta (formas do laboratório)
const PROJECTILE = { impacto: 'impact', brasa: 'fire', cristal: 'crystal', falcao: 'feather', fenix: 'feather', duna: 'sand', eclipse: 'shadow', magma: 'cinder', lunar: 'shadow', cavalo: 'shadow' };
// frutas novas: assinatura visual própria em todos os formatos (nova())
const NOVA = new Set(['magma', 'tigre', 'lunar', 'yete', 'guardiao', 'cavalo']);
const MYTH = new Set(['fenix', 'besta', 'oriental', 'ocidental']);

export class LabFx {
  // glow: efeitos de brilho do jogo (PowerFx) usados como reforço onde o desenho do
  // laboratório fica fino demais na distância da câmera do jogo (raios, pistão, penas)
  constructor({ scene, ground, fruits, emit, glow = null, mobile = true, level = () => 1, calm = () => false, shake = () => {}, shape = () => 'humana' }) {
    this.shape = shape; // forma atual do jogador (as marcas e os efeitos da Besta crescem com o corpo)
    this.glow = glow;
    this.fruits = new Map(fruits.map((f) => [f.id, f]));
    this.scene = scene;
    this.ground = ground;
    this.time = 0;
    this.jobs = [];
    this.zones = [];
    this.shake = shake;
    this.besta = new BestaFx(this); // habilidades da Besta mais fortes (0.27.5)
    this.fx = createFruitFX({ T: THREE, scene, V, mobile, soft: false, emit, now: () => this.time, shake, calm, ground, level });
  }

  fruit(id) {
    return this.fruits.get(id);
  }

  floor(p, off = 0.042) {
    return V(p.x, this.ground(p.x, p.z) + off, p.z);
  }

  later(delay, fn) {
    this.jobs.push({ at: this.time + delay, fn });
  }

  myth(f, event, point, dir, index = 0) {
    if (f && MYTH.has(f.id)) FRUTOMythFX.emit(this.fx, f, event, point, dir, this.shape?.() ?? 'humana', index);
  }

  // zona visual (fogueira, sombra, muralha) com vida e fechamento do laboratório
  zone(pos, r, life, kind, color, yaw = 0) {
    const root = this.fx.createZone(this.floor(pos, 0), r, kind, color);
    if (kind === 'wall') root.rotation.y = yaw;
    this.zones.push({ root, pos: this.floor(pos, 0), r, kind, color, life, age: 0 });
    return root;
  }

  update(dt) {
    this.time += dt;
    for (let i = this.jobs.length - 1; i >= 0; i--) {
      if (this.jobs[i].at > this.time) continue;
      const j = this.jobs.splice(i, 1)[0];
      j.fn();
    }
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i];
      z.age += dt;
      z.root.userData.animate?.(Math.min(1, z.age / z.life), dt);
      if (z.age >= z.life) {
        this.fx.closeZone(z.pos, z.r, z.kind, z.color);
        this.fx.dispose(z.root);
        this.zones.splice(i, 1);
      }
    }
    this.fx.update(dt);
  }

  clear() {
    this.fx.clear();
    for (const z of this.zones) this.fx.dispose(z.root);
    this.zones.length = 0;
    this.jobs.length = 0;
  }

  // ===== Gesto =====
  // carga na mão durante o gesto (some na liberação)
  focus(fruitId, slot, hand) {
    const f = this.fruit(fruitId);
    return f ? this.fx.focus(f, slot, v3(hand)) : null;
  }

  // avisos antes do golpe (marca no chão, faixa cinética, nuvem da tempestade)
  cast(p, { pos, dir, dest, release }) {
    const f = this.fruit(p.fruit);
    if (!f) return;
    const q = p.params;
    const color = p.color;
    const at = this.floor(dest);
    if (f.id === 'besta') this.besta.cast(p.slot, pos, dir);
    if (p.kind === 'alvo') {
      const total = release + (q.delay ?? 0) + (q.pulses ?? 1) * (q.interval ?? 0) + 0.4;
      if (f.id === 'tormenta') {
        const spec = { ...(FRUTOElements.forMove('tormenta', 2, q.radius / 3.65) ?? { radius: q.radius, height: 6.1 }), life: total };
        spec.strikes = Array.from({ length: q.pulses ?? 1 }, (_, i) => ({ point: at.clone(), radius: q.radius, at: release + (q.delay ?? 0) + i * (q.interval ?? 0) }));
        this.fx.stormCanopy(at, spec);
      } else this.fx.groundMark(at, color, q.radius, release + (q.delay ?? 0) + 0.1);
    }
    if (p.kind === 'faixa' && f.id === 'impacto') this.fx.kineticLane(this.floor(pos), v3(dir), q.length, q.halfWidth, release, true);
  }

  // ===== Liberação por formato (só visual) =====
  release(p, ctx) {
    const f = this.fruit(p.fruit);
    if (!f) return false;
    const fn = this[`k_${p.kind}`];
    if (!fn) return false;
    fn.call(this, f, p, ctx);
    if (f.id !== 'besta') this.juice(f, p, ctx);
    return true;
  }

  // reforço para todas as frutas (0.27.5): clarão, faíscas e anel na cor da fruta no instante
  // do golpe, e um tremor leve na habilidade mais forte (slot 3)
  juice(f, p, { pos, dir }) {
    if (!this.glow || !pos) return;
    const q = p.params;
    const reach = q.range ?? q.length ?? q.distance ?? q.radius ?? 3;
    const g = this.floor(pos);
    const d = dir ? v3(dir).setY(0) : V(0, 0, 1);
    if (d.lengthSq() < 1e-6) d.set(0, 0, 1);
    d.normalize();
    const at = p.kind === 'area' ? g : g.clone().addScaledVector(d, Math.min(4, reach * 0.4));
    this.glow.flash(at.clone().add(V(0, 1.2, 0)), f.color, 2.6 + p.slot * 0.8, 0.26);
    this.glow.burst(at.clone().add(V(0, 0.8, 0)), f.color, { count: 10 + p.slot * 6, speed: 5 + p.slot, up: 4, size: 0.24, life: 0.55, gravity: -8 });
    if (p.kind === 'area' || p.slot === 2) this.glow.ring(at, f.color, Math.min(6, (q.radius ?? 3) * 1.1), 0.45);
    if (p.slot === 2) this.shake?.(0.06);
    // segunda onda de choque e faíscas estiradas: o golpe médio e o forte ganham peso
    if (p.slot >= 1) {
      this.later(0.07, () => this.glow.ring(at, f.color, Math.min(7.5, (q.radius ?? q.range ?? 3) * 1.45), 0.5));
      this.glow.burst(at.clone().add(V(0, 1, 0)), '#ffffff', { count: 4 + p.slot * 4, speed: 7, up: 2, size: 0.14, life: 0.3, gravity: 0 });
    }
  }

  // projétil: devolve o visual que o sistema de poderes move
  projectile(p, hand, dir) {
    const f = this.fruit(p.fruit);
    const kind = PROJECTILE[f?.id];
    if (!f || !kind) return null;
    const h = v3(hand);
    const d = v3(dir).normalize();
    if (f.id === 'brasa') this.fx.flash(h, '#ffd08a', 0.95, 0.23);
    if (f.id === 'impacto') this.fx.kineticBurst(h, d, 0.68, 0.21, false);
    if (f.id === 'fenix') {
      this.fx.pulse(h, '#6cf7ff', 1.35, 0.28);
      this.fx.sparks(h, '#ffdf6b', 8, 2.8, { life: 0.34, size: 0.055, gravity: -0.5 });
    }
    this.myth(f, 'skill', h, d, p.index);
    // como no laboratório (launch): o projétil fica na cena fora da lista de efeitos
    const root = this.fx.projectile(h, d, p.color, kind);
    this.scene.add(root);
    return { root, kind, color: p.color, dir: d, mesh: root, visualTimer: 0 };
  }

  travel(vis, pos, dt) {
    vis.root.position.set(pos.x, pos.y, pos.z);
    this.fx.travel(vis, dt);
    // reforço: halo e rastro brilhante (o projétil do laboratório é pequeno de longe)
    vis.glowT = (vis.glowT ?? 0) - dt;
    if (this.glow && vis.glowT <= 0) {
      vis.glowT = 0.05;
      this.glow.flash(pos, vis.color, 1.5, 0.16);
      this.glow.spark(pos, vis.color, { count: 1, speed: 0.6, size: 0.5, up: 0.4, life: 0.35, gravity: 0 });
    }
  }

  projectileEnd(vis, pos, explode = 0) {
    const at = v3(pos);
    this.fx.hit(at, vis.color, vis.kind, vis.dir);
    this.glow?.flash(at, vis.color, 2.6 + explode * 0.5, 0.28);
    if (explode) this.fx.pulse(this.floor(at), vis.color, explode, 0.4);
    this.fx.dispose(vis.root);
  }

  // investida: início, rastro a cada passo e fim
  dash(p, from, to, dir, phase) {
    const f = this.fruit(p.fruit);
    if (!f) return;
    const a = v3(from);
    const b = v3(to);
    const d = v3(dir).normalize();
    if (phase === 'start') {
      const g = this.floor(a);
      if (f.id === 'impacto') this.fx.kineticBurst(g, d, 1.05, 0.28);
      if (f.id === 'brasa') {
        this.fx.fire(g, 0.47, 1.2, 0.43);
        this.zone(g, 1.25, 2.4, 'fire', f.color);
      }
      if (f.id === 'duna') this.fx.sand(g, 0.85, 0.4);
      if (f.id === 'tormenta') this.fx.lightning(a.clone().add(V(0, 1.4, 0)), b.clone().add(V(0, 1.4, 0)), f.color, 0.29);
      if (f.id === 'lobo') this.fx.talons(a.clone().add(V(0, 1.6, 0)), a.clone().add(V(0, 1.6, 0)).addScaledVector(d, 1.6), 1, false);
      this.myth(f, 'dash', a.clone().add(V(0, 1.6, 0)), d);
      this.nova(f, 'arranque', g, d, 1.2);
    } else if (phase === 'end') this.nova(f, 'chegada', this.floor(b), d, 1.6);
    this.fx.dashFX(f, a, b, d, phase, 'humana');
  }

  // ===== Frutas novas (Magma, Tigre Branco, Lunar, Yete, Guardião, Cavalo Demônio) =====
  // um desenho próprio por fruta e por formato: area (em volta), ponto (golpe marcado; i = pulso),
  // faixa (linha à frente; r = meia largura, len = comprimento), cone (leque), arranque/chegada
  // da investida e acerto no alvo. Devolve false para as outras frutas (efeito padrão).
  nova(f, mode, g0, d0, r = 2, len = 0, i = 0) {
    if (!f || !NOVA.has(f.id)) return false;
    const fx = this.fx;
    const g = g0.clone();
    const d = (d0 ? d0.clone().setY(0) : V(0, 0, 1));
    if (d.lengthSq() < 1e-6) d.set(0, 0, 1);
    d.normalize();
    const side = V(d.z, 0, -d.x);
    const up = (p, y) => p.clone().add(V(0, y, 0));
    const along = (t, s = 0) => this.floor(g.clone().addScaledVector(d, t).addScaledVector(side, s));
    const ringAt = (n, rr, fn, step = 0.03) => {
      for (let k = 0; k < n; k++) {
        const a = (k * 2 * Math.PI) / n;
        this.later(k * step, () => fn(this.floor(V(g.x + Math.sin(a) * rr, 0, g.z + Math.cos(a) * rr)), a, k));
      }
    };
    const lane = (fn, gap = 1.4, step = 0.05) => {
      const n = Math.max(2, Math.round(len / gap));
      for (let k = 0; k < n; k++) this.later(k * step, () => fn(along(((k + 0.6) * len) / n, (k % 2 ? 1 : -1) * r * 0.35), k));
    };
    const fan = (fn, n = 3) => {
      for (let k = 0; k < n; k++) {
        const s = n === 1 ? 0 : (k / (n - 1) - 0.5) * 2;
        this.later(k * 0.04, () => fn(along(len * 0.6, s * r * 0.6), s, k));
      }
    };
    switch (f.id) {
      case 'magma': { // rocha viva: chão racha, lava sobe, pedras voam
        const lava = '#ff5a1a';
        const rock = (p, n = 8) => fx.sparks(up(p, 0.3), '#3a2622', n, 4.2, { gravity: 9, life: 0.7, size: 0.11 });
        const ember = (p, n = 10) => fx.sparks(up(p, 0.4), '#ffb040', n, 3, { gravity: -0.6, life: 0.8, size: 0.05 });
        if (mode === 'area') {
          fx.cracks(g, lava, r * 1.05, 1.6);
          fx.fire(g, r * 0.32, 1.6, 0.9, '#ff6a1e');
          fx.pulse(g, '#ff8a2a', r, 0.55);
          ringAt(6, r * 0.7, (p) => { fx.fire(p, 0.45, 1.3, 0.7, lava); rock(p, 5); });
          ember(g, 18);
          this.glow?.flash(up(g, 0.8), lava, r * 1.4, 0.32);
          this.shake?.(0.05);
        } else if (mode === 'ponto') {
          fx.cracks(g, lava, r, 1.2);
          fx.fire(g, r * 0.4, 3.4, 1.0, lava); // gêiser de lava
          rock(g, 12);
          ember(g, 14);
          if (i === 0) fx.pulse(g, '#ff8a2a', r, 0.5);
        } else if (mode === 'faixa') {
          lane((p) => { fx.cracks(p, lava, r * 1.1, 1.3); fx.fire(p, r * 0.5, 1.2, 0.8, lava); rock(p, 4); }, 1.6);
        } else if (mode === 'cone') {
          fan((p) => { fx.fire(p, 0.5, 1.5, 0.7, lava); rock(p, 5); ember(p, 6); });
        } else if (mode === 'acerto') {
          rock(g, 6);
          ember(g, 6);
        } else if (mode === 'arranque' || mode === 'chegada') {
          fx.cracks(g, lava, r, 1.1);
          fx.fire(g, 0.4, 1, 0.6, lava);
          rock(g, mode === 'chegada' ? 10 : 4);
        }
        return true;
      }
      case 'tigre': { // garras douradas e brilho sagrado
        const gold = '#ffd56a';
        const claw = (p, s = 1, k = 1) => fx.talons(up(p, 1.5).addScaledVector(side, -0.7 * k), up(p, 0.5).addScaledVector(side, 0.7 * k).addScaledVector(d, 0.3), s, false);
        if (mode === 'area') {
          ringAt(4, r * 0.55, (p, a, k) => claw(p, k % 2 ? 1 : -1), 0.045);
          fx.pulse(g, gold, r, 0.5);
          fx.sparks(up(g, 1), '#fff4c8', 16, 4, { gravity: 3, life: 0.5, stretch: 2 });
          this.glow?.flash(up(g, 1), gold, r * 1.2, 0.28);
        } else if (mode === 'ponto') {
          claw(g, 1, 1);
          this.later(0.07, () => claw(g, -1, -1));
          fx.pulse(g, gold, r, 0.4);
        } else if (mode === 'faixa') {
          lane((p, k) => claw(p, k % 2 ? 1 : -1), 1.8, 0.06);
        } else if (mode === 'cone') {
          fan((p, s, k) => claw(p, k % 2 ? 1 : -1));
          fx.sparks(up(g, 1.4).addScaledVector(d, 1), gold, 10, 3.6, { gravity: 2, life: 0.4, stretch: 2.4 });
        } else if (mode === 'acerto') {
          claw(g.clone().add(V(0, -1, 0)), 1, 0.6);
          fx.sparks(g, '#fff4c8', 6, 3, { gravity: 3, life: 0.3, stretch: 2 });
        } else {
          fx.sparks(up(g, 0.4), gold, 8, 2.4, { gravity: 4, life: 0.4, stretch: 2 });
          if (mode === 'chegada') claw(g, 1, 1);
        }
        return true;
      }
      case 'lunar': { // luas em órbita, luz prateada e gravidade
        const lilac = '#b89cff';
        const silver = '#eee8ff';
        if (mode === 'area') {
          fx.vortex(g, r * 0.6, 1.1, lilac);
          fx.pulse(g, silver, r, 0.6);
          this.later(0.12, () => fx.pulse(g, lilac, r * 0.7, 0.5));
          ringAt(8, r * 0.75, (p) => fx.sparks(up(p, 1.2), silver, 3, 0.8, { gravity: 0, life: 0.7, size: 0.07 }), 0.02);
          this.glow?.flash(up(g, 1.2), lilac, r * 1.3, 0.34);
        } else if (mode === 'ponto') {
          fx.lightning(up(g, 9), up(g, 0.2), silver, 0.34); // raio de luar
          this.glow?.bolt(up(g, 9), up(g, 0.2), silver, 0.3);
          fx.pulse(g, lilac, r, 0.5);
          fx.sparks(up(g, 0.5), silver, 12, 2.4, { gravity: -0.4, life: 0.8, size: 0.06 });
        } else if (mode === 'faixa') {
          lane((p) => { fx.pulse(p, lilac, r * 1.2, 0.45); fx.sparks(up(p, 0.3), lilac, 3, 1.4, { gravity: 0, life: 0.5 }); }, 1.6, 0.04);
          lane((p) => fx.sparks(up(p, 0.8), silver, 5, 1.2, { gravity: -0.3, life: 0.8, size: 0.06 }), 1.5, 0.04);
        } else if (mode === 'cone') {
          fan((p) => { fx.pulse(up(p, 1.2), lilac, 0.9, 0.4, true); fx.sparks(up(p, 1.2), silver, 5, 1.6, { gravity: 0, life: 0.5 }); });
        } else if (mode === 'acerto') {
          fx.pulse(g, silver, 0.7, 0.32, true);
        } else {
          fx.pulse(g, lilac, r, 0.4);
          fx.sparks(up(g, 0.6), silver, 8, 1.4, { gravity: -0.3, life: 0.6 });
        }
        return true;
      }
      case 'yete': { // neve, avalanche e gelo azul
        const ice = '#7ad8ff';
        if (mode === 'area') {
          fx.cracks(g, '#a3e5f4', r, 1.2);
          fx.pulse(g, '#ffffff', r, 0.55);
          fx.snow(g, r, 30);
          ringAt(6, r * 0.7, (p) => fx.ice(p, 1.2, 1.1, 0.4, 2), 0.035);
          fx.sparks(up(g, 0.3), '#ffffff', 16, 4, { gravity: 6, life: 0.6, size: 0.1, spread: r * 0.3 });
          this.shake?.(0.05);
        } else if (mode === 'ponto') {
          fx.ice(g, 2.2, 1.2, 0.6, 3);
          fx.snow(g, r, 18);
          fx.pulse(g, ice, r, 0.45);
        } else if (mode === 'faixa') {
          lane((p, k) => { fx.ice(p, 0.9 + (k % 3) * 0.3, 1, 0.4, 2); fx.snow(p, r, 6); }, 1.2, 0.055);
        } else if (mode === 'cone') {
          fx.snow(along(len * 0.5), r * 1.2, 26);
          fan((p) => fx.sparks(up(p, 1), '#ffffff', 8, 3, { gravity: 5, life: 0.5, size: 0.09 }));
        } else if (mode === 'acerto') {
          fx.snow(g, 0.8, 8);
          fx.sparks(g, '#ffffff', 5, 2.4, { gravity: 6, life: 0.4, size: 0.08 });
        } else {
          fx.snow(g, 1.2, 10);
          if (mode === 'chegada') fx.pulse(g, '#ffffff', r, 0.4);
        }
        return true;
      }
      case 'guardiao': { // raízes, casca e folhas
        const bark = '#6a3e1c';
        const leaf = (p, n = 10) => fx.sparks(up(p, 0.6), n % 2 ? '#7ad84a' : '#5ab43a', n, 2.4, { gravity: 1.2, life: 1.1, size: 0.08 });
        if (mode === 'area') {
          fx.cracks(g, bark, r * 1.05, 1.6);
          this.later(0.05, () => fx.cracks(g, '#3aff8a', r * 0.7, 1.2));
          fx.pulse(g, '#5ab43a', r, 0.6);
          ringAt(6, r * 0.65, (p) => { fx.sparks(up(p, 0.2), bark, 5, 3, { gravity: 8, life: 0.5, size: 0.12 }); leaf(p, 5); });
          leaf(g, 16);
        } else if (mode === 'ponto') {
          fx.cracks(g, bark, r, 1.3);
          fx.pulse(up(g, 1.2), '#3aff8a', r * 0.5, 0.5, true);
          fx.sparks(up(g, 0.2), bark, 10, 4.5, { gravity: 9, life: 0.6, size: 0.13 });
          leaf(g, 12);
        } else if (mode === 'faixa') {
          lane((p) => { fx.cracks(p, bark, r * 1.2, 1.3); leaf(p, 5); }, 1.5);
        } else if (mode === 'cone') {
          fan((p) => leaf(p, 9), 4);
        } else if (mode === 'acerto') {
          leaf(g, 6);
        } else {
          leaf(g, 8);
          if (mode === 'chegada') fx.cracks(g, bark, r, 0.9);
        }
        return true;
      }
      case 'cavalo': { // chamas azuis do abismo e cascos que racham o chão
        const blue = '#2ac8e0';
        const deep = '#1b1f36';
        if (mode === 'area') {
          fx.cracks(g, blue, r, 1.4);
          fx.pulse(g, deep, r * 1.1, 0.6);
          this.later(0.06, () => fx.pulse(g, blue, r, 0.5));
          ringAt(6, r * 0.7, (p) => fx.fire(p, 0.42, 1.5, 0.75, blue), 0.03);
          this.glow?.flash(up(g, 0.8), blue, r * 1.3, 0.3);
          this.shake?.(0.06);
        } else if (mode === 'ponto') {
          fx.fire(g, r * 0.4, 3, 0.9, blue);
          fx.cracks(g, blue, r, 1);
          fx.pulse(g, deep, r, 0.45);
        } else if (mode === 'faixa') {
          lane((p) => { fx.fire(p, r * 0.55, 1.4, 0.7, blue); fx.cracks(p, blue, r, 0.9); }, 1.6, 0.045);
        } else if (mode === 'cone') {
          fan((p) => fx.fire(p, 0.5, 1.6, 0.65, blue), 4);
          fx.flash(up(g, 1.4).addScaledVector(d, 1), blue, 2, 0.25);
        } else if (mode === 'acerto') {
          fx.sparks(g, blue, 8, 3, { gravity: -0.5, life: 0.45 });
        } else {
          fx.fire(g, 0.38, 1, 0.5, blue);
          fx.cracks(g, blue, r, 0.8);
          if (mode === 'chegada') fx.pulse(g, blue, r * 1.3, 0.4);
        }
        return true;
      }
    }
    return false;
  }

  k_projetil() {} // o visual vem de projectile()/travel()/projectileEnd()
  k_investida() {} // o visual vem de dash()

  k_area(f, p, { pos, dir, targets = [] }) {
    const q = p.params;
    const g = this.floor(pos);
    const r = q.radius;
    const d = v3(dir);
    switch (f.id) {
      case 'geada':
        this.fx.groundMark(g, f.color, r, 1.15);
        this.fx.pulse(g, f.color, r, 0.52);
        this.fx.cracks(g, '#a3e5f4', r * 0.87, 1.05);
        this.fx.snow(g, r, 24);
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4;
          this.later(i * 0.035, () => this.fx.ice(this.floor(V(g.x + Math.sin(a) * r * 0.68, 0, g.z + Math.cos(a) * r * 0.68)), 1.43, 1.15, 0.32, 1));
        }
        break;
      case 'cristal': {
        const n = 10;
        for (let i = 0; i < n; i++) {
          const a = (i * 2 * Math.PI) / n;
          this.later(i * 0.019, () => this.fx.prism(this.floor(V(g.x + Math.sin(a) * r * 0.73, 0, g.z + Math.cos(a) * r * 0.73)), 1.1 + (i % 3) * 0.32, 0.69));
        }
        this.fx.pulse(g, f.color, r, 0.32);
        break;
      }
      case 'eco':
        this.fx.resonance(g, r, 0.58);
        break;
      case 'ima': {
        this.fx.pulse(g, f.color, r, 0.42);
        const hand = g.clone().add(V(0, 1.6, 0));
        for (const t of targets) this.fx.magnet(hand, V(t.x, t.y + 1.5, t.z), 0.3, true);
        break;
      }
      case 'falcao':
        this.fx.feathers(g.clone().add(V(0, 1.2, 0)), d, 1.4);
        this.fx.pulse(g, f.color, r, 0.4);
        break;
      case 'fenix':
      case 'ocidental':
        this.myth(f, 'skill', g, d, p.index);
        this.fx.pulse(g, f.color, r, 0.5);
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI) / 3;
          this.later(i * 0.05, () => this.fx.fire(this.floor(V(g.x + Math.sin(a) * r * 0.6, 0, g.z + Math.cos(a) * r * 0.6)), 0.55, 1.8, 0.7, f.color));
        }
        break;
      case 'besta':
        this.besta.pisao(f, p, g, d);
        break;
      default:
        if (this.nova(f, 'area', g, d, r)) break;
        this.fx.pulse(g, f.color, r, 0.5);
        this.fx.impact(g, f.color, r * 0.6, 0.5);
    }
  }

  // um pulso do golpe em ponto marcado (first: primeiro pulso; total: duração de todos)
  alvoPulse(p, at0, i, total, dir) {
    const f = this.fruit(p.fruit);
    if (!f) return;
    const q = p.params;
    const at = this.floor(at0);
    if (f.id !== 'tormenta') this.glow?.flash(at.clone().add(V(0, 0.6, 0)), f.color, q.radius * 1.1, 0.26);
    const d = v3(dir);
    const r = q.radius;
    const first = i === 0;
    switch (f.id) {
      case 'mare':
        if (first) this.fx.tidalEye(at, { ...FRUTOElements.forMove('mare', 2, r / 4.2), life: total + 0.3 });
        break;
      case 'duna':
        if (first) this.fx.sandCyclone(at, { ...FRUTOElements.forMove('duna', 2, r / 4.45), life: total + 0.3 });
        break;
      case 'tormenta':
        this.fx.stormStrike(at, r, 6.1, i);
        this.glow?.bolt(at.clone().add(V(0, 6.1, 0)), at.clone().add(V(0, 0.2, 0)), '#fff4b0', 0.25);
        this.glow?.flash(at.clone().add(V(0, 0.6, 0)), '#ffe45a', r * 1.4, 0.3);
        break;
      case 'eclipse':
        if (first) this.zone(at, r, total + 0.6, 'shadow', f.color);
        this.fx.pulse(at, f.color, r, 0.5);
        break;
      case 'cristal':
        this.fx.prism(at, 2.4, 0.82);
        this.later(0.05, () => {
          this.fx.cracks(at, '#e7a9d1', r, 0.5);
          this.fx.pulse(at, f.color, r, 0.36);
          this.fx.sparks(at.clone().add(V(0, 0.9, 0)), '#ffe0ed', 16, 4, { gravity: 4 });
        });
        break;
      case 'ima': {
        const rr = r * (0.55 + 0.25 * i);
        this.fx.pulse(at, f.color, rr, 0.35);
        const hub = at.clone().add(V(0, 1, 0));
        for (let j = 0; j < 3; j++) {
          const th = (j * 2 * Math.PI) / 3 + i * 0.81;
          this.fx.magnet(hub, hub.clone().add(V(Math.sin(th) * rr, 0.28 * Math.sin(th), Math.cos(th) * rr)), 0.28, i >= 2);
        }
        break;
      }
      case 'oriental':
        this.myth(f, 'skill', at, d, p.index);
        this.fx.lightning(at.clone().add(V(0, 9, 0)), at.clone().add(V(0, 0.2, 0)), '#ffbe33', 0.3);
        this.glow?.bolt(at.clone().add(V(0, 9, 0)), at.clone().add(V(0, 0.2, 0)), '#ffe08a', 0.3);
        this.fx.pulse(at, f.color, r, 0.45);
        break;
      case 'ocidental':
        this.myth(f, 'skill', at, d, p.index);
        this.fx.fire(at, r * 0.45, 2.6, 0.9, '#ff931e');
        this.fx.pulse(at, f.color, r, 0.45);
        break;
      default:
        if (this.nova(f, 'ponto', at, d, r, 0, i)) break;
        this.fx.impact(at, f.color, r, 0.6);
        this.fx.pulse(at, f.color, r, 0.5);
    }
  }

  faixaPulse(p, start0, dir0) {
    const f = this.fruit(p.fruit);
    if (!f) return;
    const q = p.params;
    const start = this.floor(start0);
    const dir = v3(dir0).normalize();
    const along = (t) => this.floor(start.clone().addScaledVector(dir, t));
    switch (f.id) {
      case 'mare': {
        const base = FRUTOElements.forMove('mare', 0, 1);
        this.fx.grandWave(start, dir, { ...base, range: q.length, width: q.halfWidth * 2 });
        break;
      }
      case 'impacto':
        this.fx.kineticLane(start, dir, q.length, q.halfWidth, 0.71, false);
        for (let i = 0; i < 5; i++) this.later(i * 0.05, () => this.glow?.flash(along((q.length * (i + 0.5)) / 5).add(V(0, 0.5, 0)), '#9fd0ff', q.halfWidth * 2.2, 0.22));
        break;
      case 'geada':
        for (let i = 0; i * 0.8 < q.length; i++) this.later(i * 0.065, () => this.fx.ice(along(0.78 + i * 0.8), 1.15 + (i % 3) * 0.34, 1.18, 0.42, 2));
        break;
      case 'eco':
        this.fx.resonance(start, q.length, 0.5, dir, q.halfWidth * 2);
        break;
      case 'falcao':
        for (let i = 1; i <= 3; i++) this.later(i * 0.08, () => this.fx.feathers(along((q.length * i) / 3.2).add(V(0, 1.2, 0)), dir, 1.1));
        break;
      case 'oriental':
        this.myth(f, 'skill', start.clone().add(V(0, 1.4, 0)), dir, p.index);
        for (let i = 1; i <= 4; i++) this.later(i * 0.06, () => this.fx.fire(along((q.length * i) / 4.4), 0.5, 1.7, 0.6, '#ff6b4a'));
        break;
      default:
        if (this.nova(f, 'faixa', start, dir, q.halfWidth, q.length)) break;
        this.line(f, start, dir, q.length, q.halfWidth, p.index);
    }
  }

  k_alvo() {} // por pulso: alvoPulse()
  k_faixa() {} // por pulso: faixaPulse()

  k_cone(f, p, { pos, dir, targets = [] }) {
    const q = p.params;
    const g = this.floor(pos);
    const d = v3(dir).normalize();
    const hand = g.clone().add(V(0, 1.6, 0)).addScaledVector(d, 0.6);
    switch (f.id) {
      case 'lobo':
        this.fx.talons(hand, hand.clone().addScaledVector(d, q.range * 0.6), 1, false);
        this.later(0.12, () => this.fx.talons(hand, hand.clone().addScaledVector(d, q.range * 0.6), -1, false));
        break;
      case 'mare':
        this.fx.whirlpool(this.floor(g.clone().addScaledVector(d, q.range * 0.45)), q.range * 0.45, 1.2);
        break;
      case 'eco':
        this.fx.resonance(g, q.range, 0.4, d, Math.max(1, Math.tan((q.angle * Math.PI) / 360) * q.range));
        break;
      case 'ima':
        if (targets.length) for (const t of targets) this.fx.magnet(hand, V(t.x, t.y + 1.5, t.z), 0.42, false);
        else this.fx.magnet(hand, hand.clone().addScaledVector(d, 3.3), 0.33, false);
        break;
      case 'besta':
        if (p.slot === 1) this.besta.rugido(f, p, g, d);
        else this.besta.presa(f, p, g, d);
        break;
      case 'fenix':
      case 'ocidental':
        this.myth(f, 'skill', hand, d, p.index);
        for (let i = 1; i <= 4; i++) this.later(i * 0.05, () => this.fx.fire(this.floor(g.clone().addScaledVector(d, (q.range * i) / 4.5)), 0.35 + i * 0.12, 1.4, 0.55, f.id === 'fenix' ? '#6cf7ff' : '#ff931e'));
        break;
      default:
        if (this.nova(f, 'cone', g, d, Math.max(1.5, Math.tan((q.angle * Math.PI) / 360) * q.range), q.range)) break;
        this.line(f, g, d, q.range, Math.max(1.2, Math.tan((q.angle * Math.PI) / 360) * q.range), p.index, true);
    }
  }

  k_parede(f, p, { pos, dir, yaw }) {
    const at = this.floor(V(pos.x + dir.x * 2.4, 0, pos.z + dir.z * 2.4), 0);
    this.zone(at, 1.7, p.params.duration, 'wall', f.color, yaw);
    this.fx.snow(at, 1.7, 9);
  }

  k_teleporte(f, p, { pos, to, yaw }) {
    this.fx.portal(this.floor(pos), f.color, 1.18, 0.67, yaw);
    if (to) this.later(0.05, () => this.fx.portal(this.floor(to), f.color, 1.18, 0.67, yaw));
  }

  k_cadeia() {} // por salto: chainJump()

  chainJump(p, from, to) {
    const f = this.fruit(p.fruit);
    this.fx.lightning(v3(from), v3(to), f?.color ?? p.color, 0.29);
    this.glow?.bolt(from, to, '#fff4b0', 0.22);
  }

  k_pilares() {} // pilaresMark() e pilaresStrike()

  pilaresMark(p, spots, delay) {
    const f = this.fruit(p.fruit);
    const ink = { brasa: '#ff9b48', tormenta: '#ffe45a', oriental: '#ffbe33' }[f?.id] ?? f?.color ?? p.color;
    for (const s of spots) {
      const at = this.floor(s);
      this.fx.groundMark(at, f?.color ?? p.color, p.params.pillar, delay + 0.18);
      this.fx.cracks(at, ink, p.params.pillar * 0.86, 0.72);
    }
  }

  // pilares: fogo da Brasa; raios da Tormenta e do Dragão Oriental; outras frutas, o próprio elemento
  pilaresStrike(p, spots) {
    const f = this.fruit(p.fruit);
    for (const s of spots) {
      const at = this.floor(s, 0);
      if (!f || f.id === 'brasa') {
        this.fx.fire(at, 1.1, 3.5, 1.12);
        this.fx.impact(at, '#ffb65a', p.params.pillar, 0.54);
      } else if (f.id === 'tormenta' || f.id === 'oriental') {
        const c = f.id === 'tormenta' ? '#fff4b0' : '#ffe08a';
        const top = at.clone().add(V(0, 9, 0));
        this.fx.lightning(top, at.clone().add(V(0, 0.2, 0)), f.id === 'tormenta' ? '#ffe45a' : '#ffbe33', 0.32);
        this.glow?.bolt(top, at.clone().add(V(0, 0.2, 0)), c, 0.28);
        this.glow?.flash(at.clone().add(V(0, 0.6, 0)), c, p.params.pillar * 1.6, 0.3);
        this.fx.pulse(at, f.color, p.params.pillar, 0.45);
        this.fx.sparks(at.clone().add(V(0, 0.4, 0)), c, 10, 3.6, { gravity: 2, life: 0.35, stretch: 2.2 });
        if (f.id === 'oriental') this.myth(f, 'skill', at, V(0, 0, 1), p.index);
      } else if (!this.nova(f, 'ponto', at, V(0, 0, 1), p.params.pillar)) {
        this.fx.impact(at, f.color, p.params.pillar, 0.54);
        this.fx.pulse(at, f.color, p.params.pillar, 0.45);
      }
    }
  }

  // Golpe em linha ou em leque das frutas sem desenho próprio para esse formato: cada uma usa o
  // próprio elemento (antes todas caíam na onda de água da Maré)
  line(f, g0, d0, len, half, index = 0, cone = false) {
    const fx = this.fx;
    const g = this.floor(g0);
    const d = v3(d0).setY(0);
    if (d.lengthSq() < 1e-6) d.set(0, 0, 1);
    d.normalize();
    const side = V(d.z, 0, -d.x);
    const n = Math.max(3, Math.round(len / 1.6));
    const at = (k, s = 0) => this.floor(g.clone().addScaledVector(d, ((k + 0.6) * len) / n).addScaledVector(side, s * half * (cone ? (k + 1) / n : 0.4)));
    const each = (fn, step = 0.045) => {
      for (let k = 0; k < n; k++) this.later(k * step, () => fn(at(k, k % 2 ? 1 : -1), k));
    };
    const hand = g.clone().add(V(0, 1.4, 0));
    switch (f.id) {
      case 'impacto':
        fx.kineticLane(g, d, len, half, 0.6, false);
        fx.kineticBurst(hand.clone().addScaledVector(d, 0.8), d, 0.9, 0.35, false);
        break;
      case 'brasa':
        each((p) => fx.fire(p, 0.45 + half * 0.15, 1.4, 0.6));
        fx.flash(hand.clone().addScaledVector(d, 1), '#ffd08a', 1.6, 0.25);
        break;
      case 'geada':
        each((p, k) => fx.ice(p, 0.9 + (k % 3) * 0.3, 1.0, 0.35, 2), 0.06);
        fx.snow(g.clone().addScaledVector(d, len * 0.5), half * 1.5, 14);
        break;
      case 'tormenta': {
        const end = g.clone().addScaledVector(d, len).add(V(0, 1.2, 0));
        fx.lightning(hand, end, '#ffe45a', 0.3);
        this.glow?.bolt(hand, end, '#fff4b0', 0.24);
        if (cone) for (const s of [-1, 1]) fx.lightning(hand, end.clone().addScaledVector(side, s * half), '#ffe45a', 0.26);
        each((p) => fx.sparks(p.clone().add(V(0, 0.5, 0)), '#fff1a0', 5, 3, { gravity: 1, life: 0.25, stretch: 2.2 }), 0.02);
        break;
      }
      case 'lobo':
        each((p, k) => fx.talons(p.clone().add(V(0, 1.6, 0)).addScaledVector(side, -0.6), p.clone().add(V(0, 0.5, 0)).addScaledVector(side, 0.6), k % 2 ? 1 : -1, false), 0.06);
        break;
      case 'eclipse':
        each((p) => { fx.pulse(p, f.color, half * 1.1, 0.45); fx.sparks(p.clone().add(V(0, 0.6, 0)), '#3a2a5a', 6, 1.6, { gravity: -0.4, life: 0.5, size: 0.06 }); });
        fx.vortex(at(n - 1), Math.min(1.6, half), 0.8, f.color);
        break;
      case 'mare':
        fx.wave(g, d, len, half * 2, 0.52);
        break;
      case 'cristal':
        each((p, k) => fx.prism(p, 0.9 + (k % 3) * 0.3, 0.6), 0.03);
        break;
      case 'eco':
        fx.resonance(g, len, 0.5, d, half * 2);
        break;
      case 'falcao':
        for (let k = 1; k <= 3; k++) this.later(k * 0.07, () => fx.feathers(at(Math.min(n - 1, k)).add(V(0, 1.2, 0)), d, 1.1));
        break;
      case 'duna':
        each((p) => fx.sand(p, 0.7 + half * 0.3, 0.6));
        break;
      case 'ima':
        fx.magnet(hand, at(n - 1).add(V(0, 1.2, 0)), 0.4, false);
        if (cone) for (const s of [-1, 1]) fx.magnet(hand, at(n - 1, s).add(V(0, 1.2, 0)), 0.36, true);
        break;
      case 'besta':
        each((p, k) => { fx.talons(p.clone().add(V(0, 1.6, 0)).addScaledVector(side, -0.7), p.clone().add(V(0, 0.4, 0)).addScaledVector(side, 0.7), k % 2 ? 1 : -1, false); fx.cracks(p, '#ffd27a', half, 0.8); }, 0.06);
        break;
      case 'fenix':
      case 'ocidental':
      case 'oriental': {
        const c = f.id === 'fenix' ? '#6cf7ff' : f.id === 'ocidental' ? '#ff931e' : '#ff6b4a';
        this.myth(f, 'skill', hand, d, index);
        each((p, k) => fx.fire(p, 0.35 + half * 0.12 + (cone ? k * 0.08 : 0), 1.6, 0.6, c), 0.05);
        break;
      }
      default:
        if (this.nova(f, cone ? 'cone' : 'faixa', g, d, half, len)) break;
        each((p) => { fx.pulse(p, f.color, half, 0.45); fx.sparks(p.clone().add(V(0, 0.5, 0)), f.color, 5, 2.4, { gravity: 2, life: 0.35 }); });
    }
  }

  // acerto num alvo (complementa o clarão do sistema de poderes)
  hitTarget(p, at, dir) {
    const f = this.fruit(p.fruit);
    if (!f) return;
    const pt = v3(at);
    if (f.id === 'impacto') this.fx.kineticBurst(pt, v3(dir).normalize(), 0.85, 0.33, false);
    else if (f.id === 'geada') this.fx.snow(pt, 1, 9);
    else if (f.id === 'brasa') this.fx.sparks(pt, '#ffa549', 4, 1.3, { gravity: -0.65 });
    else if (f.id === 'eco') this.fx.echoAnswer(pt, v3(dir), 0.67);
    else if (f.id === 'besta') this.besta.hit(p.slot, pt, v3(dir));
    else this.nova(f, 'acerto', pt, v3(dir).setY(0).normalize(), 0.8);
    this.myth(f, 'hit', pt, v3(dir), p.slot);
  }

  // socos com a fruta equipada (combo da fruta): contato no ponto do golpe
  punch(fruitId, at, dir, strike = 0) {
    const f = this.fruit(fruitId);
    if (!f) return;
    this.fx.basicContact({ point: v3(at), dir: v3(dir).normalize(), fruit: f, form: 'humana', strike });
    this.myth(f, 'hit', v3(at), v3(dir), strike);
  }

  // Efeito do M1 (atualização 20; Prompt Mestre, seção 4): sai do evento de impacto da
  // animação, uma vez por golpe. Contato básico do laboratório (força pelo passo 1–4) mais o
  // detalhe próprio do golpe, curto e dentro do alcance básico (sem projétil gratuito).
  m1(fruitId, attack, at, dir, shape = null) {
    const f = this.fruit(fruitId);
    if (!f) return;
    const fx = this.fx;
    const P = v3(at);
    const D = v3(dir).setY(0);
    if (D.lengthSq() < 1e-6) D.set(0, 0, 1);
    D.normalize();
    const side = V(D.z, 0, -D.x);
    const step = attack.m1 ?? 1;
    const tier = step === 4 ? 2 : step === 3 ? 1 : 0;
    const floor = this.floor(P, 0.05);
    const ahead = (k, y = 0) => P.clone().addScaledVector(D, k).add(V(0, y, 0));
    try {
      const form = shape ?? 'humana';
      fx.basicContact({ point: P, dir: D, fruit: f, form, strike: tier });
      switch (attack.vfx) {
        // Impacto: refração do ar, linhas de pressão e onda curta
        case 'onda': fx.pulse(P, '#cfe0ff', 0.7, 0.32, true); break;
        case 'pulso': fx.kineticBurst(P, D, 0.7, 0.36, false); break;
        case 'choque': fx.kineticBurst(P, V(0, 1, 0).add(D).normalize(), 0.8, 0.4, false); fx.sparks(P, '#dfe8ff', 6, 3, { gravity: 4, life: 0.3 }); break;
        case 'anel': fx.pulse(floor, '#9fc0ff', 2.1, 0.5); fx.sparks(floor, '#c8b89a', 10, 2.6, { gravity: 6, life: 0.45, size: 0.06 }); break;
        // Brasa: chama aderida, explosão térmica compacta, arco de brasas, clarão frontal
        case 'chama': fx.fire(P, 0.22, 0.45, 0.3); break;
        case 'explosao': fx.fire(P, 0.35, 0.55, 0.35); fx.sparks(P, '#ffb040', 10, 3.2, { gravity: 3, life: 0.4 }); break;
        case 'arco_fogo': for (let k = -2; k <= 2; k++) fx.sparks(P.clone().addScaledVector(side, k * 0.3).add(V(0, -k * k * 0.05, 0)), '#ff9a2b', 3, 1.6, { gravity: 5, life: 0.45 }); fx.fire(P, 0.25, 0.4, 0.28); break;
        case 'clarao': fx.flash(ahead(0.4), '#ffd27a', 2.2, 0.28); fx.fire(ahead(0.5), 0.45, 0.8, 0.4); break;
        // Geada: cristais na mão, gelo na junta, rastro de geada, estilhaços
        case 'cristais': fx.sparks(P, '#d7fbff', 8, 1.6, { gravity: 0.6, life: 0.5, size: 0.05 }); break;
        case 'gelo': fx.ice(P.clone().add(V(0, -0.3, 0)), 0.55, 0.5, 0.25, 1); break;
        case 'geada': fx.snow(floor, 1.2, 10); fx.pulse(floor, '#b6efff', 1.4, 0.45); break;
        case 'estilhacos': fx.ice(floor, 0.9, 0.6, 0.6, 3); fx.sparks(P, '#eaffff', 12, 3.5, { gravity: 5, life: 0.4 }); break;
        // Tormenta: microfaíscas, rastro elétrico, descarga no pé, arco intenso e breve
        case 'faiscas': fx.sparks(P, '#ffe45a', 8, 3.2, { gravity: 1, life: 0.22, stretch: 2.3 }); break;
        case 'rastro': fx.lightning(ahead(-2.2, -1.2), P, '#ffe49c', 0.24); break;
        case 'descarga': fx.lightning(P.clone().addScaledVector(side, 0.7), P.clone().addScaledVector(side, -0.7), '#fff1a0', 0.22); break;
        case 'arco': fx.lightning(ahead(-0.4, 0.6), ahead(0.8, -0.4), '#ffffff', 0.26); fx.lightning(ahead(-0.2, -0.3), ahead(0.9, 0.3), '#ffe45a', 0.22); fx.flash(P, '#fff4a0', 1.6, 0.18); break;
        // Lobo: rastros de garras, mordida curta, poeira do bote
        case 'garras': fx.talons(P.clone().addScaledVector(side, -0.45).add(V(0, 0.4, 0)), P.clone().addScaledVector(side, 0.55).add(V(0, -0.35, 0)), step === 2 ? -1 : 1, false); break;
        case 'garras_duplas':
          fx.talons(P.clone().addScaledVector(side, -0.6).add(V(0, 0.45, 0)), P.clone().addScaledVector(side, 0.1).add(V(0, -0.4, 0)), 1, false);
          fx.talons(P.clone().addScaledVector(side, 0.6).add(V(0, 0.45, 0)), P.clone().addScaledVector(side, -0.1).add(V(0, -0.4, 0)), -1, false);
          fx.sparks(floor, '#b8a88a', 10, 2.2, { gravity: 6, life: 0.4, size: 0.06 });
          break;
        case 'mordida': fx.talons(P.clone().add(V(0, 0.35, 0)), P.clone().add(V(0, -0.35, 0)), 1, true); break;
        // Eclipse: refração, sombra, partículas geométricas, impacto espacial pontual
        case 'distorcao': fx.pulse(P, '#bba2ed', 0.6, 0.3, true); break;
        case 'sombra': fx.sparks(P, '#3a2a5a', 8, 1.8, { gravity: -0.4, life: 0.45, size: 0.06 }); fx.pulse(P, '#bba2ed', 0.5, 0.28, true); break;
        case 'ruptura': fx.flash(P, '#2a1a4a', 1.8, 0.3); fx.pulse(P, '#d8c8ff', 1.1, 0.4, true); fx.sparks(P, '#bba2ed', 12, 3, { gravity: 0, life: 0.4 }); break;
        // Maré: fita de água, crista no cotovelo, água rente ao chão, onda curta ascendente
        case 'fita': fx.sparks(P, '#9ff0ea', 8, 2, { gravity: 4, life: 0.4, size: 0.05 }); break;
        case 'crista': fx.sparks(P.clone().add(V(0, 0.2, 0)), '#e8fffb', 10, 2.4, { gravity: 5, life: 0.45, size: 0.05 }); break;
        case 'agua': fx.wave(floor.clone().addScaledVector(D, -0.6), D, 2.2, 1.4, 0.4); break;
        case 'onda_mare': fx.wave(floor.clone().addScaledVector(D, -0.4), D, 2.8, 1.8, 0.5); fx.sparks(P, '#e8fffb', 12, 3, { gravity: 5, life: 0.5 }); break;
        // Cristal: revestimento prismático, cristais no antebraço, escudo, coluna curta
        case 'prisma': case 'cristais_rosa': fx.sparks(P, '#ffd0ea', 8, 2.2, { gravity: 3, life: 0.35, size: 0.05 }); break;
        case 'escudo': fx.pulse(P, '#efa8cd', 0.9, 0.35, true); fx.sparks(P, '#fff0f8', 10, 2.6, { gravity: 3, life: 0.35 }); break;
        case 'coluna': fx.prism(floor.clone().addScaledVector(D, 0.6), 1.1, 0.7); fx.cracks(floor, '#efa8cd', 1.2, 0.7); break;
        // Eco: pulso circular pequeno, onda curta, linhas de vibração, anéis concêntricos
        case 'som': fx.resonance(P, 0.9, 0.36, D, 0.25); break;
        case 'vibracao': fx.resonance(P, 1.1, 0.4, null, 0.2); break;
        case 'aneis': fx.resonance(ahead(0.2), 1.8, 0.5, D, 0.35); fx.resonance(ahead(0.5), 1.2, 0.45, D, 0.3); break;
        // Falcão: linhas de vento, penas discretas, turbulência
        case 'vento': fx.feathers(P, D, 0.55); break;
        case 'garras_ar': fx.talons(P.clone().add(V(0, 0.5, 0)), P.clone().add(V(0, -0.45, 0)).addScaledVector(D, 0.3), 1, false); fx.feathers(P, D, 0.8); fx.pulse(floor, '#f0d8a8', 1.4, 0.4); break;
        // Duna: grãos compactados, faixa de areia, ocultação dos pés, anel curto
        case 'areia': fx.sparks(P, '#e7bd75', 10, 2, { gravity: 6, life: 0.45, size: 0.06 }); break;
        case 'faixa_areia': fx.sand(floor, 0.8, 0.5); break;
        case 'anel_areia': fx.sand(floor, 1.6, 0.6); break;
        // Ímã: pulso de repulsão, atração, placas metálicas, sucata agregada
        case 'repulsao': fx.magnet(P.clone().addScaledVector(D, -0.4), ahead(0.9), 0.3, true); break;
        case 'atracao': fx.magnet(ahead(1.4), P, 0.32, false); break;
        case 'placas': fx.sparks(P, '#c8d8e8', 8, 2.4, { gravity: 4, life: 0.3, size: 0.07 }); break;
        case 'sucata': fx.sparks(P, '#a0a8b0', 14, 3.2, { gravity: 7, life: 0.45, size: 0.08 }); fx.cracks(floor, '#8bc2e7', 1, 0.6); break;
        // Besta: poeira, riscos, choque de massa (sem magia genérica)
        case 'poeira': case 'cauda': case 'chifres': case 'massa': this.besta.m1(attack.vfx, P, D, step, form); break;
        // Fênix: penas luminosas e fogo azul com partículas limitadas
        case 'penas': fx.feathers(P, D, 0.6); break;
        case 'fogo_azul': fx.fire(P, 0.25, 0.45, 0.3, '#53d9ff'); break;
        case 'penas_giro': fx.feathers(P, side, 0.7); fx.feathers(P, side.clone().negate(), 0.7); break;
        case 'explosao_azul': fx.fire(P, 0.5, 0.9, 0.4, '#53d9ff'); fx.flash(P, '#9fe8ff', 2, 0.25); break;
        // Dragão Oriental: nuvens leves, eletricidade e fogo curto
        case 'nuvem': fx.sparks(floor.clone().add(V(0, 0.2, 0)), '#f0f4ff', 10, 1.4, { gravity: -0.3, life: 0.6, size: 0.09 }); break;
        case 'cauda_raio': fx.lightning(P.clone().addScaledVector(side, 0.8), P.clone().addScaledVector(side, -0.8), '#ffe49c', 0.2); break;
        case 'rugido': fx.resonance(ahead(0.2), 1.6, 0.45, D, 0.4); fx.lightning(ahead(0.1, 0.4), ahead(1.2, -0.2), '#fff1a0', 0.24); break;
        // Dragão Ocidental: poeira, faíscas, rachaduras temporárias, fogo residual discreto
        case 'mordida_fogo': fx.talons(P.clone().add(V(0, 0.4, 0)), P.clone().add(V(0, -0.4, 0)), 1, true); fx.fire(P, 0.2, 0.35, 0.25); break;
        case 'esmagamento': fx.cracks(floor, '#edb34c', 1.6, 0.8); fx.pulse(floor, '#ffd27a', 2, 0.45); fx.sparks(floor, '#b89a78', 16, 3.4, { gravity: 6, life: 0.5, size: 0.08 }); break;
        // Magma: rocha que racha e magma laranja viscoso (sem chamas)
        case 'rocha': fx.sparks(P, '#5a3324', 8, 2.4, { gravity: 7, life: 0.4, size: 0.08 }); fx.sparks(P, '#ff8a2a', 5, 1.6, { gravity: 5, life: 0.5, size: 0.05 }); break;
        case 'lava': fx.sparks(P, '#ff7a1e', 10, 2.2, { gravity: 6, life: 0.55, size: 0.07 }); fx.pulse(P, '#ffb060', 0.6, 0.3, true); break;
        case 'respingo': fx.sparks(P.clone().add(V(0, 0.3, 0)), '#ffa040', 12, 3, { gravity: 7, life: 0.6, size: 0.07 }); fx.flash(P, '#ff8a2a', 1.4, 0.2); break;
        case 'fissura_magma': fx.cracks(floor, '#ff7a1e', 1.7, 0.9); fx.pulse(floor, '#ffb060', 1.8, 0.45); fx.sparks(floor, '#5a3324', 14, 3.2, { gravity: 7, life: 0.5, size: 0.09 }); fx.sparks(floor, '#ff9a3a', 10, 2.6, { gravity: 6, life: 0.6, size: 0.06 }); break;
        // Tigre Branco: garras metálicas espirituais e lâminas que brotam do chão
        case 'garras_ouro': fx.talons(P.clone().addScaledVector(side, -0.5).add(V(0, 0.45, 0)), P.clone().addScaledVector(side, 0.55).add(V(0, -0.4, 0)), step === 2 ? -1 : 1, false); fx.sparks(P, '#ffe6a0', 8, 2.8, { gravity: 2, life: 0.3, stretch: 2 }); break;
        case 'laminas':
          for (let k = 0; k < 3; k++) {
            const b = floor.clone().addScaledVector(D, 0.5 + k * 0.6);
            fx.talons(b.clone().addScaledVector(side, -0.2), b.clone().add(V(0, 0.8 + k * 0.15, 0)).addScaledVector(side, 0.2), k % 2 ? -1 : 1, false);
          }
          fx.cracks(floor, '#ffd56a', 1.3, 0.6);
          fx.flash(ahead(0.8), '#ffd56a', 1.8, 0.22);
          break;
        // Lunar: órbitas, crescentes e gravidade
        case 'orbita': fx.resonance(P, 0.9, 0.4, null, 0.2); fx.sparks(P, '#e6dcff', 8, 1.6, { gravity: 0, life: 0.5, size: 0.05 }); break;
        case 'crescente': fx.talons(P.clone().addScaledVector(side, -0.6).add(V(0, 0.3, 0)), P.clone().addScaledVector(side, 0.6).add(V(0, 0.1, 0)), 1, false); fx.flash(P, '#d8c8ff', 1.2, 0.2); break;
        case 'repulsao_lunar': fx.magnet(P.clone().addScaledVector(D, -0.4), ahead(1), 0.32, true); fx.pulse(P, '#b89cff', 0.8, 0.3, true); break;
        case 'gravidade': fx.pulse(floor, '#b89cff', 2, 0.5); fx.cracks(floor, '#e6dcff', 1.2, 0.6); fx.sparks(floor.clone().add(V(0, 0.2, 0)), '#ffd56a', 10, 1.2, { gravity: -2, life: 0.6, size: 0.05 }); break;
        // Yete: neve pesada e avalanche
        case 'neve': fx.sparks(P, '#ffffff', 12, 2.4, { gravity: 5, life: 0.5, size: 0.08 }); break;
        case 'neve_chao': fx.snow(floor, 1.4, 14); fx.pulse(floor, '#c8f0ff', 1.5, 0.45); break;
        case 'avalanche': fx.snow(floor, 2.2, 22); fx.ice(floor.clone().addScaledVector(D, 0.6), 1, 0.7, 0.6, 3); fx.pulse(floor, '#ffffff', 2.4, 0.5); fx.sparks(floor, '#eaffff', 16, 3.6, { gravity: 6, life: 0.6, size: 0.09 }); break;
        // Guardião: lascas de madeira, folhas e raízes
        case 'folhas': fx.sparks(P, '#7ad84a', 8, 1.8, { gravity: 1.2, life: 0.6, size: 0.07 }); break;
        case 'lascas': fx.sparks(P, '#8a5a24', 10, 2.6, { gravity: 6, life: 0.45, size: 0.07 }); fx.sparks(P, '#5ab43a', 4, 1.4, { gravity: 1, life: 0.5, size: 0.06 }); break;
        case 'raizes': fx.cracks(floor, '#6a3e1c', 1.4, 0.7); fx.sparks(floor, '#5ab43a', 10, 1.8, { gravity: 2, life: 0.6, size: 0.07 }); break;
        case 'troncos': fx.cracks(floor, '#3aff8a', 1.3, 0.7); fx.sparks(floor.clone().addScaledVector(D, 0.6), '#7a4a22', 14, 3, { gravity: 5, life: 0.55, size: 0.1 }); fx.sparks(floor, '#7ad84a', 12, 2.6, { gravity: 2, life: 0.7, size: 0.07 }); fx.pulse(floor, '#5ab43a', 1.6, 0.45); break;
        // Cavalo Demônio: chamas azuis do abismo, coice e pisão
        case 'chama_abismo': fx.fire(P, 0.25, 0.5, 0.3, '#2ac8e0'); break;
        case 'coice': fx.fire(P, 0.35, 0.6, 0.35, '#2ac8e0'); fx.flash(P, '#6af0ff', 1.6, 0.22); fx.sparks(P, '#9af0ff', 10, 3.2, { gravity: 3, life: 0.4 }); break;
        case 'pisao_abismo': fx.cracks(floor, '#2ac8e0', 1.8, 0.8); fx.fire(floor, 0.6, 1, 0.45, '#2ac8e0'); fx.pulse(floor, '#6af0ff', 2.2, 0.45); break;
        default:
      }
      if (f && MYTH.has(f.id)) FRUTOMythFX.emit(this.fx, f, 'hit', P, D, form, tier);
    } catch (e) {
      // efeito nunca derruba o combate (avisa uma vez)
      if (!this.m1Warned) {
        this.m1Warned = true;
        console.warn('efeito do M1 falhou:', attack.vfx, e);
      }
    }
  }

  // aura da fruta em volta do corpo (forte no despertar)
  aura(fruitId, body, awakened, dt, shape = null) {
    this.fx.aura(fruitId ? this.fruit(fruitId) : null, body, awakened, dt, shape ?? 'humana');
  }
}
