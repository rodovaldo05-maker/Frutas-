// Sistema de poderes das frutas (atualização 3): energia, recargas, gesto do laboratório,
// liberação no quadro de contato do clipe e o efeito de cada formato (projétil, investida,
// área, ponto marcado, faixa, cone, muralha, teleporte, raio em cadeia, pilares).
// Dano = dano da habilidade × (1 + 3% por ponto de Fruta) × bônus de domínio × defesa do alvo.
// Guia Mestre V5.2 (poderes com guide: true): tempo em ticks de 60 Hz (preparação, execução,
// recuperação), dano repartido nos eventos de contato, recarga contada depois da recuperação,
// Poder +5 uma vez por execução confirmada e os formatos golpe, contra, recuo, queda, rajada e cura.

import * as THREE from 'three';
import { clipTiming, computeDamage } from './rules.js';
import { wrapAngle } from '../core/math.js';
import { AWAKEN } from '../fruits/awakening.js';

export const ENERGY = { base: 100, perVitality: 4, regen: 12, delay: 0.8 }; // Vigor do guia: 12/s depois de 0,8 s

const TICK = 1 / 60;
// formatos novos usam o efeito visual de um formato que o laboratório já desenha
const VIS = { golpe: 'cone', contra: 'area', recuo: 'area', queda: 'area', rajada: 'faixa', cura: 'area' };
// formatos que repetem o contato em cada evento de dano da ficha
const MULTI = new Set(['golpe', 'cone', 'area', 'cura', 'recuo']);
const visual = (p) => (VIS[p.kind] ? { ...p, kind: VIS[p.kind], baseKind: p.kind } : p); // baseKind: formato real (Efeitos 2.0)

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export class FruitPowers {
  // stats(): { fruit, domain }   onEvent(name, data)
  constructor({ ctl, fx = null, lab = null, stats, onEvent = () => {} }) {
    this.ctl = ctl;
    this.fx = fx;
    this.lab = lab; // efeitos do Laboratório Voxel por fruta (atualização 18); null = efeitos genéricos
    this.stats = stats;
    this.onEvent = onEvent;
    this.powers = [];
    this.fruit = null;
    this.energyMax = ENERGY.base;
    this.energy = ENERGY.base;
    this.idle = 9;
    this.cooldown = [0, 0, 0];
    this.casting = null;
    this.timers = []; // golpes agendados { at, fn }
    this.shots = []; // projéteis
    this.dashes = []; // investidas
    this.wallUntil = 0;
    this.marks = new Map(); // alvo -> tempo da marca (Eco)
    this.time = 0;
    this.domainLevel = 1;
    this.awakened = false; // despertar ligado (atualização 13; só nas frutas)
    this.dmgMult = 1; // forma híbrida e outros multiplicadores de fora
    this.cdMult = 1; // recarga (especialização Essência Pura)
    this.castSeq = 0;
    this.counterWin = null; // janela de contragolpe aberta { k, until }
    this.slam = null; // queda em andamento { k, t }
    this.awakenLeft = null; // despertar com tempo (guia): segundos restantes
    this.lastTargets = [];
  }

  // Despertar do guia: dura um tempo fixo (pago com Poder por quem chama)
  startAwaken(seconds) {
    this.awakened = true;
    this.awakenLeft = seconds;
    this.awakenTotal = seconds;
    this.idle = 0;
    this.onEvent('awaken', { on: true, timed: true });
  }

  // Liga/desliga o despertar; exige energia para começar
  toggleAwaken() {
    if (this.awakened) {
      this.awakened = false;
      this.awakenLeft = null;
      this.onEvent('awaken', { on: false });
      return true;
    }
    if (!this.fruit) return false;
    if (this.energy < AWAKEN.minEnergy) {
      this.onEvent('denied', { message: `Despertar: precisa de ${AWAKEN.minEnergy} de energia.` });
      return false;
    }
    this.energy -= AWAKEN.start;
    this.idle = 0;
    this.awakened = true;
    this.onEvent('awaken', { on: true });
    return true;
  }

  // Atualiza fruta/espada/estilo. Recargas e golpe em andamento só zeram quando o item muda
  // de verdade (atualizar o equipamento ou subir de nível não pode zerar recarga nem cancelar)
  setFruit(fruit, powers, domainLevel = 1) {
    const changed = (fruit?.id ?? null) !== (this.fruit?.id ?? null);
    this.fruit = fruit;
    this.powers = powers;
    this.domainLevel = domainLevel;
    if (changed) {
      this.cooldown = powers.map(() => 0);
      this.endFocus();
      this.casting = null;
      this.counterWin = null;
      this.slam = null;
      if (this.awakened) {
        this.awakened = false;
        this.awakenLeft = null;
        this.onEvent('awaken', { on: false });
      }
    }
    while (this.cooldown.length < Math.max(3, powers.length)) this.cooldown.push(0);
  }

  setEnergyMax(max) {
    const ratio = this.energyMax > 0 ? this.energy / this.energyMax : 1;
    this.energyMax = max;
    this.energy = Math.min(max, ratio * max);
  }

  unlocked(slot) {
    const p = this.powers[slot];
    return !!p && this.domainLevel >= p.unlock;
  }

  // Motivo de não poder usar agora (ou null)
  blocked(slot, canAct) {
    const p = this.powers[slot];
    if (!this.fruit || !p) return 'Coma uma fruta para liberar os poderes.';
    if (!this.unlocked(slot)) return p.weapon ? `${p.nome}: libera na proficiência ${p.unlock} com espadas.` : `${p.nome}: libera na maestria ${p.unlock} da fruta.`;
    if (!canAct) return 'agora não';
    if (this.casting) return 'agora não';
    if (this.cooldown[slot] > 0) return 'recarga';
    if (this.energy < p.custo * (this.costMult ?? 1)) return 'Energia insuficiente. Espere recuperar.';
    return null;
  }

  cast(slot, targets, canAct) {
    const why = this.blocked(slot, canAct);
    if (why) {
      if (why !== 'agora não' && why !== 'recarga') this.onEvent('denied', { message: why });
      return false;
    }
    const p = this.powers[slot];
    const c = this.ctl;
    this.energy -= p.custo * (this.costMult ?? 1); // afinidade: gasta menos no ambiente favorável
    this.idle = 0;
    if (!p.guide) this.cooldown[slot] = p.recarga * (this.cdMult ?? 1); // guia: conta depois da recuperação
    // mira: alvo vivo mais perto à frente (ou para onde o personagem olha)
    const target = this.aim(targets, Math.max(p.params.range ?? 14, p.guide ? 9 : 0));
    if (target) c.yaw = Math.atan2(target.pos.x - c.pos.x, target.pos.z - c.pos.z);
    const dir = new THREE.Vector3(Math.sin(c.yaw), 0, Math.cos(c.yaw));
    const clipTm = clipTiming(p.clip);
    const tm = p.guide ? { release: p.ticks.release * TICK, duration: p.ticks.total * TICK, clip: clipTm } : clipTm;
    // eventos de contato da ficha (golpes com vários contatos repartem o dano)
    const last = p.guide ? (p.ticks.total - 1) * TICK : tm.duration;
    const events = p.guide && MULTI.has(p.kind) && p.events?.length > 1
      ? p.events.map(([tk, part]) => ({ at: Math.min(last, tk * TICK), part }))
      : [{ at: tm.release, part: 1 }];
    this.casting = { p, slot, t: 0, tm, dir, target, released: false, id: ++this.castSeq, events, next: 0, part: 1 };
    // golpe corpo a corpo do guia: avança até o alvo (sem passar dele)
    if (p.guide && (p.kind === 'golpe' || p.kind === 'contra') && target) {
      const room = Math.max(0, Math.min(4, flat(target.pos, c.pos) - 2.6));
      if (room > 0.2) c.shove(dir.x * (room / 0.18), dir.z * (room / 0.18), 0.18);
    }
    // aviso no chão para golpes em ponto marcado e faixas
    const dest = this.destination(p, target, dir);
    this.casting.dest = dest;
    if (this.lab) {
      // laboratório: carga na mão durante o gesto, marca/nuvem/faixa cinética antes do golpe
      this.casting.focus = this.lab.focus(p.fruit, p.slot, this.handPos(dir));
      this.lab.cast(visual(p), { pos: c.pos, dir, dest, release: tm.release });
      if (p.kind === 'faixa' && !p.params.travel && p.fruit !== 'impacto') this.fx?.lane(c.pos, dir, p.params.length, p.params.halfWidth, p.color, tm.release + 0.1);
    } else {
      if (p.kind === 'alvo') this.fx?.mark(dest, p.color, p.params.radius, tm.release + (p.params.delay ?? 0) + (p.params.pulses ?? 1) * (p.params.interval ?? 0));
      if (p.kind === 'faixa' && !p.params.travel) this.fx?.lane(c.pos, dir, p.params.length, p.params.halfWidth, p.color, tm.release + 0.1);
    }
    this.onEvent('cast', { power: p });
    return true;
  }

  handPos(dir) {
    const c = this.ctl.pos;
    return new THREE.Vector3(c.x + dir.x * 0.9, c.y + 2.4, c.z + dir.z * 0.9);
  }

  endFocus() {
    this.casting?.focus?.remove?.();
    if (this.casting) this.casting.focus = null;
  }

  aim(targets, range) {
    const c = this.ctl;
    let best = null;
    let bd = range;
    for (const t of targets) {
      if (!t.alive) continue;
      const d = flat(t.pos, c.pos);
      if (d > bd || Math.abs(t.pos.y - c.pos.y) > 4) continue;
      const ahead = Math.abs(wrapAngle(Math.atan2(t.pos.x - c.pos.x, t.pos.z - c.pos.z) - c.yaw));
      if (ahead > 1.4 && d > 4) continue;
      bd = d;
      best = t;
    }
    return best;
  }

  destination(p, target, dir) {
    const c = this.ctl.pos;
    const max = p.params.range ?? 10;
    if (target && flat(target.pos, c) <= max) return new THREE.Vector3(target.pos.x, target.pos.y, target.pos.z);
    const d = Math.min(max, 6);
    return new THREE.Vector3(c.x + dir.x * d, c.y, c.z + dir.z * d);
  }

  // ===== Passo =====
  update(dt, targets, canAct) {
    this.time += dt;
    const c = this.ctl;
    this.lastTargets = targets;
    const cdk = this.awakened ? this.awakenCd ?? AWAKEN.cdSpeed : 1;
    for (let i = 0; i < this.cooldown.length; i++) this.cooldown[i] = Math.max(0, (this.cooldown[i] || 0) - dt * cdk); // todos os slots (estilos têm 4)
    // despertar: gasta energia por segundo e desliga sozinho sem energia
    if (this.awakened && this.awakenLeft != null) {
      this.awakenLeft -= dt;
      if (this.awakenLeft <= 0) {
        this.awakened = false;
        this.awakenLeft = null;
        this.onEvent('awaken', { on: false, timeout: true });
      }
    } else if (this.awakened) {
      this.energy -= AWAKEN.drain * dt * (this.awakenDrain ?? 1); // maestria 851+: gasta menos
      this.idle = 0;
      if (this.energy <= 0) {
        this.energy = 0;
        this.awakened = false;
        this.onEvent('awaken', { on: false, empty: true });
      }
    }
    this.idle += dt;
    if (this.idle >= ENERGY.delay) this.energy = Math.min(this.energyMax, this.energy + ENERGY.regen * (this.regenMult ?? 1) * dt);

    const k = this.casting;
    if (k) {
      if (!canAct && c.state !== 'ground') this.endCast(k);
      else {
        k.t += dt;
        k.focus?.seek?.(this.handPos(k.dir), Math.min(1, k.t / Math.max(0.01, k.tm.release)));
        c.attackLock = Math.max(c.attackLock, 0.05);
        c.action = { clip: k.p.clip, t: this.clipTime(k) };
        if (k.p.guide) {
          while (k.next < k.events.length && k.t >= k.events[k.next].at) {
            const ev = k.events[k.next++];
            k.part = ev.part;
            if (!k.released) {
              k.released = true;
              this.endFocus();
              this.release(k, targets);
            } else this.restrike(k, targets);
          }
          if (k.raj) this.rajadaStep(k, targets, dt);
        } else if (!k.released && k.t >= k.tm.release) {
          k.released = true;
          this.endFocus();
          this.release(k, targets);
        }
        if (k.t >= k.tm.duration) {
          this.endCast(k);
          c.action = null;
        }
      }
    }
    // queda: desce rápido e bate ao tocar o chão (sem dano de queda)
    if (this.slam) {
      const s = this.slam;
      s.t += dt;
      c.peakY = c.pos.y;
      if (c.state === 'ground' || c.state === 'swim' || c.state === 'dive' || s.t > 1.6) {
        this.slam = null;
        this.slamImpact(s.k, targets);
      } else c.vel.y = Math.min(c.vel.y, -28);
    }
    if (this.counterWin && this.time > this.counterWin.until) this.counterWin = null;

    // golpes agendados (pulsos, raios em sequência, geodo)
    for (let i = this.timers.length - 1; i >= 0; i--) {
      const tm = this.timers[i];
      tm.at -= dt;
      if (tm.at <= 0) {
        this.timers.splice(i, 1);
        tm.fn();
      }
    }
    this.updateShots(dt, targets);
    this.updateDashes(dt, targets);
    for (const [t, until] of this.marks) if (until < this.time || !t.alive) this.marks.delete(t);
  }

  // ===== Acerto =====
  hit(target, p, { mult = 1, origin = this.ctl.pos, effect = {}, k = null } = {}) {
    if (!target.alive) return null;
    const s = this.stats();
    const base = p.dano * mult;
    if (base <= 0 && !Object.keys(effect).length) return null;
    const wake = this.awakened ? (this.awakenMult ?? AWAKEN.damage) * (this.awakenDamage ?? 1) : 1;
    // clima (atualização 19): chuva e tempestade enfraquecem as frutas de fogo
    const weather = this.weatherMult?.(p.fruit) ?? 1;
    const damage = base > 0 ? computeDamage(base, { mult: s.fruit * s.domain * wake * (this.dmgMult ?? 1) * weather, defense: target.defense ?? 0 }) : 0;
    const c = this.ctl;
    const attack = {
      id: `poder:${p.fruit}:${p.slot}`, nome: p.nome, posture: 14, knock: effect.push ?? 1.2, reaction: p.slot === 2 ? 'media' : 'leve',
      hitstop: 0.05, heavy: p.slot === 2, fruit: p.fruit,
    };
    const eff = { ...effect };
    if (eff.pull && !(eff.pull instanceof THREE.Vector3)) eff.pull = new THREE.Vector3(origin.x, origin.y, origin.z);
    const r = target.receiveHit({ attacker: { x: origin.x, y: origin.y, z: origin.z, yaw: c.yaw }, attack, damage, effect: eff });
    if (r) {
      // clarão e faíscas no corpo de quem apanhou (revisão visual dos efeitos)
      const at = { x: target.pos.x, y: target.pos.y + 1.6, z: target.pos.z };
      this.fx?.flash?.(at, p.color, p.slot === 2 ? 4.2 : 3, 0.26);
      this.lab?.hitTarget(p, at, { x: target.pos.x - origin.x, y: 0, z: target.pos.z - origin.z });
      this.fx?.spark?.(at, p.color, { count: p.slot === 2 ? 10 : 6, speed: 5.5, size: 0.8, up: 3.5, life: 0.42 });
      this.onEvent('hit', { target, power: p, damage: r.damage, result: r.result, castId: k?.id });
      // Poder: especial confirmado (uma vez por execução; defendido não conta)
      if (k && p.guide && !k.confirmed && r.result !== 'block' && target.hostile !== false) {
        k.confirmed = true;
        this.onEvent('confirm', { power: p, target });
      }
    }
    return r;
  }

  effects(p) {
    const q = p.params;
    const e = {};
    if (q.freeze) e.freeze = q.freeze;
    if (q.burn) e.burn = q.burn;
    if (q.launch) e.launch = q.launch;
    if (q.push) e.push = q.push;
    if (q.slow) e.slow = q.slow;
    if (q.shock) e.shock = q.shock;
    return e;
  }

  inRadius(targets, center, radius) {
    return targets.filter((t) => t.alive && flat(t.pos, center) <= radius + (t.radius ?? 0.8) && Math.abs(t.pos.y - center.y) < 5);
  }

  // ===== Liberação por formato =====
  release(k, targets) {
    const { p, dir } = k;
    const q = p.params;
    const c = this.ctl;
    const hand = new THREE.Vector3(c.pos.x + dir.x * 0.9, c.pos.y + 2.4, c.pos.z + dir.z * 0.9);
    const L = this.lab;
    const fx = L ? null : this.fx; // com o laboratório, os efeitos genéricos ficam de fora
    const color = p.color;
    const near = (list) => list.map((t) => ({ x: t.pos.x, y: t.pos.y, z: t.pos.z }));
    // acerto desta execução: parte do dano do evento (guia) e Poder uma vez por execução
    const H = (t, o = {}) => this.hit(t, p, { ...o, mult: (o.mult ?? 1) * (k.part ?? 1), k });
    const vp = visual(p);
    this.onEvent('release', { power: p });
    // guia: cura junto com o golpe (fração da vida máxima, uma vez por execução)
    if (p.guide && q.heal && p.kind !== 'cura') this.healSelf(Math.round(c.maxHealth * q.heal));
    switch (p.kind) {
      case 'projetil': {
        const vis = L?.projectile(p, hand, dir) ?? null;
        this.shots.push({ p, k, pos: hand.clone(), dir: dir.clone(), speed: q.speed, left: q.range, vis, obj: vis ? null : this.fx?.orb(color, 0.5) });
        if (!vis) this.fx?.burst(hand, color, { count: 8, speed: 3, up: 1.5 });
        break;
      }
      case 'investida': {
        const speed = q.distance / 0.3;
        c.shove(dir.x * speed, dir.z * speed, 0.3);
        c.invulnerable = Math.max(c.invulnerable, 0.32);
        this.dashes.push({ p, k, t: 0, hit: new Set(), last: c.pos.clone(), dir: dir.clone() });
        L?.dash(p, c.pos, c.pos.clone().addScaledVector(dir, 1), dir, 'start');
        fx?.burst(c.pos, color, { count: 12, speed: 4, up: 2 });
        break;
      }
      case 'area': {
        L?.release(p, { pos: c.pos, dir, targets: near(this.inRadius(targets, c.pos, q.radius)) });
        fx?.ring(c.pos, color, q.radius, 0.5);
        fx?.burst({ x: c.pos.x, y: c.pos.y + 0.5, z: c.pos.z }, color, { count: 26, speed: q.radius * 1.6, up: 4 });
        if (q.heal && !p.guide) this.healSelf(q.heal);
        const eff = this.effects(p);
        if (q.push) eff.push = q.push;
        for (const t of this.inRadius(targets, c.pos, q.radius)) {
          const bonus = q.markBonus && this.marks.has(t) ? 1.5 : 1;
          if (bonus > 1) this.marks.delete(t);
          H(t, { mult: bonus, effect: eff });
        }
        break;
      }
      case 'alvo': {
        const pulses = q.pulses ?? 1;
        const at = k.dest.clone();
        const total = (q.delay ?? 0) + pulses * (q.interval ?? 0);
        for (let i = 0; i < pulses; i++) {
          const last = i === pulses - 1;
          this.timers.push({
            at: (q.delay ?? 0) + i * (q.interval ?? 0),
            fn: () => {
              const r = q.radius * (last && pulses > 1 ? 1.15 : 1);
              L?.alvoPulse(p, at, i, total, dir);
              if (q.pull) fx?.vortex(at, color, r, 0.5);
              else fx?.pillar(at, color, r * 0.8, 9, 0.5);
              fx?.ring(at, color, r, 0.4);
              fx?.burst(at, color, { count: 16, speed: r * 1.5, up: 5 });
              const eff = this.effects(p);
              if (q.pull) eff.pull = at;
              if (last && q.launchLast) eff.launch = q.launchLast;
              for (const t of this.inRadius(targets, at, r)) H(t, { mult: 1 / Math.sqrt(pulses), origin: at, effect: eff });
              this.onEvent('impact', { power: p, at });
            },
          });
        }
        break;
      }
      case 'faixa': {
        const start = c.pos.clone();
        const pulses = q.pulses ?? 1;
        const hitOnce = new Set();
        for (let i = 0; i < pulses; i++) {
          this.timers.push({
            at: i * (q.interval ?? 0),
            fn: () => {
              L?.faixaPulse(p, start, dir);
              fx?.lane(start, dir, q.length, q.halfWidth, color, 0.45);
              const end = start.clone().addScaledVector(dir, q.length);
              fx?.line({ x: start.x, y: start.y + 0.6, z: start.z }, { x: end.x, y: end.y + 0.6, z: end.z }, color, { count: 18, up: 4, speed: 2 });
              for (const t of targets) {
                if (!t.alive || (pulses === 1 && hitOnce.has(t))) continue;
                const rx = t.pos.x - start.x;
                const rz = t.pos.z - start.z;
                const along = rx * dir.x + rz * dir.z;
                const side = Math.abs(rx * dir.z - rz * dir.x);
                if (along < -0.5 || along > q.length || side > q.halfWidth + (t.radius ?? 0.8)) continue;
                hitOnce.add(t);
                const bonus = this.marks.has(t) ? 1.5 : 1;
                H(t, { mult: bonus / Math.sqrt(pulses), origin: start, effect: this.effects(p) });
              }
            },
          });
        }
        break;
      }
      case 'cone': {
        fx?.cone(c.pos, c.yaw, color, q.range, q.angle, 0.4);
        const half = (q.angle * Math.PI) / 360;
        const eff = this.effects(p);
        if (q.pull) eff.pull = c.pos.clone();
        const inCone = [];
        for (const t of targets) {
          if (!t.alive) continue;
          const d = flat(t.pos, c.pos);
          if (d > q.range + (t.radius ?? 0.8) || Math.abs(t.pos.y - c.pos.y) > 4) continue;
          const off = Math.abs(wrapAngle(Math.atan2(t.pos.x - c.pos.x, t.pos.z - c.pos.z) - c.yaw));
          if (off > half && d > 1.5) continue;
          inCone.push(t);
        }
        L?.release(p, { pos: c.pos, dir, targets: near(inCone) });
        for (const t of inCone) {
          H(t, { effect: eff });
          if (q.mark) this.marks.set(t, this.time + q.mark);
        }
        break;
      }
      case 'parede': {
        const at = c.pos.clone().addScaledVector(dir, 2.4);
        this.wallUntil = this.time + q.duration;
        this.wallYaw = c.yaw;
        L?.release(p, { pos: c.pos, dir, yaw: c.yaw });
        fx?.wall(at, c.yaw, color, q.duration);
        fx?.burst(at, color, { count: 18, speed: 3, up: 4 });
        break;
      }
      case 'teleporte': {
        const t = k.target ?? this.aim(targets, q.range);
        if (!t) {
          L?.release(p, { pos: c.pos, yaw: c.yaw });
          fx?.burst(c.pos, color, { count: 14, speed: 3, up: 3 });
          break;
        }
        const back = Math.atan2(t.pos.x - c.pos.x, t.pos.z - c.pos.z);
        const bx = t.pos.x + Math.sin(back) * 2.2;
        const bz = t.pos.z + Math.cos(back) * 2.2;
        L?.release(p, { pos: c.pos.clone(), to: { x: bx, y: t.pos.y, z: bz }, yaw: back + Math.PI });
        fx?.burst(c.pos, color, { count: 18, speed: 3, up: 3 });
        this.onEvent('teleport', { x: bx, z: bz, yaw: back + Math.PI });
        fx?.burst({ x: bx, y: t.pos.y, z: bz }, color, { count: 18, speed: 3, up: 3 });
        H(t, { origin: { x: bx, y: t.pos.y, z: bz } });
        break;
      }
      case 'cadeia': {
        let from = hand.clone();
        let cur = k.target ?? this.aim(targets, q.range);
        const done = new Set();
        for (let n = 0; n < q.jumps && cur; n++) {
          const to = new THREE.Vector3(cur.pos.x, cur.pos.y + 2.2, cur.pos.z);
          L?.chainJump(p, from, to);
          fx?.bolt(from, to, color, 0.3);
          fx?.burst(to, color, { count: 8, speed: 3, up: 2 });
          H(cur, { mult: n === 0 ? 1 : 0.7, origin: from });
          done.add(cur);
          from = to;
          let next = null;
          let nd = q.jumpRange;
          for (const t of targets) {
            if (!t.alive || done.has(t)) continue;
            const d = flat(t.pos, cur.pos);
            if (d < nd) {
              nd = d;
              next = t;
            }
          }
          cur = next;
        }
        if (!done.size) {
          L?.chainJump(p, hand, hand.clone().addScaledVector(dir, 3.2));
          fx?.bolt(hand, hand.clone().addScaledVector(dir, 8), color, 0.25);
        }
        break;
      }
      case 'pilares': {
        const near = this.inRadius(targets, c.pos, q.radius);
        const spots = near.length ? near.map((t) => t.pos.clone()) : [c.pos.clone().addScaledVector(dir, 4)];
        for (const at of spots) fx?.mark(at, color, q.pillar, q.delay);
        L?.pilaresMark(p, spots, q.delay);
        this.timers.push({
          at: q.delay,
          fn: () => {
            L?.pilaresStrike(p, spots);
            for (const at of spots) {
              fx?.pillar(at, color, q.pillar, 10, 0.7);
              fx?.burst(at, color, { count: 14, speed: 3, up: 8 });
            }
            for (const t of near) H(t, { origin: t.pos, effect: this.effects(p) });
          },
        });
        break;
      }
      case 'golpe': {
        const reach = q.range * (this.reach?.() ?? 1);
        const list = this.inArc(targets, c.pos, c.yaw, reach, q.angle);
        L?.release(vp, { pos: c.pos, dir, targets: near(list) });
        this.fx?.cone(c.pos, c.yaw, color, reach, q.angle, 0.22);
        const eff = this.effects(p);
        if (q.pull) eff.pull = c.pos.clone();
        for (const t of list) H(t, { effect: eff });
        break;
      }
      case 'contra': {
        // postura: a janela fica aberta até o fim da execução; sem gatilho, só recupera
        const until = (k.p.ticks.prep + k.p.ticks.active) * TICK;
        this.counterWin = { k, until: this.time + Math.max(0.1, until - k.t) };
        this.fx?.ring(c.pos, color, 1.6, Math.max(0.2, until - k.t));
        this.fx?.flash?.({ x: c.pos.x, y: c.pos.y + 1.6, z: c.pos.z }, color, 2, 0.2);
        break;
      }
      case 'recuo': {
        const origin = c.pos.clone();
        const sp = q.distance / 0.25;
        c.shove(-dir.x * sp, -dir.z * sp, 0.25);
        c.invulnerable = Math.max(c.invulnerable, 0.28);
        const list = this.inRadius(targets, origin, q.radius);
        L?.release(vp, { pos: origin, dir, targets: near(list) });
        fx?.ring(origin, color, q.radius, 0.4);
        for (const t of list) H(t, { origin, effect: this.effects(p) });
        break;
      }
      case 'queda': {
        if (c.state === 'ground' || c.state === 'swim') {
          this.slamImpact(k, targets);
          break;
        }
        if (c.state === 'glide') c.setState?.('air');
        c.vel.y = Math.min(c.vel.y, -28);
        c.peakY = c.pos.y;
        this.slam = { k, t: 0 };
        fx?.burst(c.pos, color, { count: 10, speed: 3, up: -2 });
        break;
      }
      case 'rajada': {
        // sopro canalizado: pulsos durante a execução, mira girando devagar para o alvo
        k.raj = { t: 0, n: 0, every: (p.ticks.active * TICK) / (p.rajada ? q.pulses : 1) };
        this.rajadaPulse(k, targets);
        break;
      }
      case 'cura': {
        const amount = Math.round(c.maxHealth * (q.heal ?? 0.04) * 3 * (k.part ?? 1));
        this.healSelf(amount);
        const list = this.inRadius(targets, c.pos, q.radius);
        L?.release(vp, { pos: c.pos, dir, targets: near(list) });
        this.fx?.ring(c.pos, color, q.radius, 0.6);
        if (p.dano > 0) for (const t of list) H(t, { effect: this.effects(p) });
        break;
      }
      default:
    }
  }

  // ===== Guia: formatos novos =====
  healSelf(amount) {
    const c = this.ctl;
    if (!(amount > 0) || c.health >= c.maxHealth) return;
    c.health = Math.min(c.maxHealth, c.health + amount);
    this.onEvent('heal', { amount });
  }

  inArc(targets, center, yaw, range, angle) {
    const half = (angle * Math.PI) / 360;
    return targets.filter((t) => {
      if (!t.alive) return false;
      const d = flat(t.pos, center);
      if (d > range + (t.radius ?? 0.8) || Math.abs(t.pos.y - center.y) > 4) return false;
      const off = Math.abs(wrapAngle(Math.atan2(t.pos.x - center.x, t.pos.z - center.z) - yaw));
      return off <= half || d < 1.5;
    });
  }

  // contatos seguintes do mesmo golpe (eventos da ficha): mesma área, parte do dano
  restrike(k, targets) {
    const { p } = k;
    const q = p.params;
    const c = this.ctl;
    const H = (t, o = {}) => this.hit(t, p, { ...o, mult: k.part ?? 1, k });
    let list = [];
    if (p.kind === 'golpe' || p.kind === 'cone') list = this.inArc(targets, c.pos, c.yaw, q.range * (p.kind === 'golpe' ? this.reach?.() ?? 1 : 1), q.angle);
    else if (p.kind === 'cura') {
      this.healSelf(Math.round(c.maxHealth * (q.heal ?? 0.04) * 3 * (k.part ?? 1)));
      if (p.dano > 0) list = this.inRadius(targets, c.pos, q.radius);
    } else list = this.inRadius(targets, c.pos, q.radius ?? 3.5);
    this.fx?.flash?.({ x: c.pos.x + k.dir.x * 1.6, y: c.pos.y + 1.6, z: c.pos.z + k.dir.z * 1.6 }, p.color, 2.2, 0.18);
    const eff = this.effects(p);
    for (const t of list) H(t, { effect: eff });
  }

  slamImpact(k, targets) {
    const { p } = k;
    const q = p.params;
    const c = this.ctl;
    const list = this.inRadius(targets, c.pos, q.radius);
    this.lab?.release(visual(p), { pos: c.pos, dir: k.dir, targets: list.map((t) => ({ x: t.pos.x, y: t.pos.y, z: t.pos.z })) });
    this.fx?.ring(c.pos, p.color, q.radius, 0.45);
    this.fx?.burst(c.pos, p.color, { count: 20, speed: q.radius * 1.5, up: 4 });
    this.onEvent('impact', { power: p, at: c.pos.clone() });
    const eff = this.effects(p);
    for (const t of list) this.hit(t, p, { effect: eff, k });
  }

  rajadaStep(k, targets, dt) {
    const c = this.ctl;
    const end = (k.p.ticks.prep + k.p.ticks.active) * TICK;
    if (k.t > end) return;
    // mira limitada: gira até 1 rad/s na direção do alvo
    const t = k.target?.alive ? k.target : this.aim(targets, k.p.params.range ?? 30);
    if (t) {
      const want = Math.atan2(t.pos.x - c.pos.x, t.pos.z - c.pos.z);
      const cur = Math.atan2(k.dir.x, k.dir.z);
      const d = wrapAngle(want - cur);
      const yaw = cur + Math.max(-dt, Math.min(dt, d));
      k.dir.set(Math.sin(yaw), 0, Math.cos(yaw));
      c.yaw = yaw;
    }
    k.raj.t += dt;
    while (k.raj.n < k.p.params.pulses && k.raj.t >= k.raj.n * k.raj.every) this.rajadaPulse(k, targets);
  }

  rajadaPulse(k, targets) {
    const { p, dir } = k;
    const q = p.params;
    const c = this.ctl;
    k.raj.n += 1;
    const start = c.pos.clone();
    if (k.raj.n % 4 === 1) this.lab?.faixaPulse(visual(p), start, dir);
    this.fx?.lane(start, dir, q.length, q.halfWidth, p.color, 0.22);
    for (const t of targets) {
      if (!t.alive) continue;
      const rx = t.pos.x - start.x;
      const rz = t.pos.z - start.z;
      const along = rx * dir.x + rz * dir.z;
      const side = Math.abs(rx * dir.z - rz * dir.x);
      if (along < -0.5 || along > q.length || side > q.halfWidth + (t.radius ?? 0.8)) continue;
      this.hit(t, p, { mult: 1 / q.pulses, origin: start, effect: this.effects(p), k });
    }
  }

  // contragolpe: chamado quando o jogador ia apanhar; devolve true se a postura segurou
  tryCounter(attacker) {
    const w = this.counterWin;
    if (!w || this.time > w.until) return false;
    this.counterWin = null;
    const { k } = w;
    const { p } = k;
    const c = this.ctl;
    c.yaw = Math.atan2(attacker.x - c.pos.x, attacker.z - c.pos.z);
    const dir = new THREE.Vector3(Math.sin(c.yaw), 0, Math.cos(c.yaw));
    let foe = null;
    let fd = 3.5;
    for (const t of this.lastTargets) {
      if (!t.alive) continue;
      const d = Math.hypot(t.pos.x - attacker.x, t.pos.z - attacker.z);
      if (d < fd && flat(t.pos, c.pos) <= p.params.range + 2) {
        fd = d;
        foe = t;
      }
    }
    this.lab?.release(visual(p), { pos: c.pos, dir, targets: foe ? [{ x: foe.pos.x, y: foe.pos.y, z: foe.pos.z }] : [] });
    this.fx?.flash?.({ x: c.pos.x + dir.x * 1.4, y: c.pos.y + 1.8, z: c.pos.z + dir.z * 1.4 }, p.color, 3.4, 0.24);
    c.invulnerable = Math.max(c.invulnerable, 0.3);
    if (foe) this.hit(foe, p, { origin: c.pos, effect: this.effects(p), k });
    this.onEvent('counter', { power: p, target: foe });
    return true;
  }

  // tempo do clipe do gesto acompanhando as fases da ficha (liberação no quadro de contato)
  clipTime(k) {
    if (!k.p.guide) return k.t;
    const cl = k.tm.clip;
    const rel = k.tm.release;
    if (k.t <= rel) return rel > 0 ? (k.t / rel) * cl.release : cl.release;
    const after = k.tm.duration - rel;
    return cl.release + (after > 0 ? ((k.t - rel) / after) * (cl.duration - cl.release) : 0);
  }

  endCast(k) {
    this.endFocus();
    if (k.p.guide && k.slot != null) this.cooldown[k.slot] = k.p.recarga * (this.cdMult ?? 1);
    if (this.counterWin?.k === k) this.counterWin = null;
    if (this.casting === k) this.casting = null;
  }

  updateShots(dt, targets) {
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i];
      const step = s.speed * dt;
      s.pos.addScaledVector(s.dir, step);
      s.left -= step;
      if (s.obj) s.obj.position.copy(s.pos);
      if (s.vis) this.lab.travel(s.vis, s.pos, dt);
      let hitT = null;
      for (const t of targets) {
        if (!t.alive) continue;
        if (flat(t.pos, s.pos) < (t.radius ?? 0.8) + 0.7 && s.pos.y > t.pos.y - 0.5 && s.pos.y < t.pos.y + 4.5) {
          hitT = t;
          break;
        }
      }
      if (hitT || s.left <= 0) {
        const q = s.p.params;
        if (s.obj) this.fx?.kill(s.obj);
        if (s.vis) this.lab.projectileEnd(s.vis, s.pos, q.explode ?? 0);
        else this.fx?.burst(s.pos, s.p.color, { count: 16, speed: 5, up: 3 });
        if (q.explode) {
          if (!s.vis) this.fx?.ring(s.pos, s.p.color, q.explode, 0.4);
          const eff = this.effects(s.p);
          if (q.pull) eff.pull = s.pos.clone();
          for (const t of this.inRadius(targets, s.pos, q.explode)) this.hit(t, s.p, { mult: t === hitT ? 1 : 0.6, origin: s.pos, effect: eff, k: s.k });
        } else if (hitT) this.hit(hitT, s.p, { origin: s.pos, effect: this.effects(s.p), k: s.k });
        this.shots.splice(i, 1);
      }
    }
  }

  updateDashes(dt, targets) {
    const c = this.ctl;
    for (let i = this.dashes.length - 1; i >= 0; i--) {
      const d = this.dashes[i];
      d.t += dt;
      if (this.lab) this.lab.dash(d.p, d.last, c.pos, d.dir, d.t > 0.36 ? 'end' : 'trail');
      else this.fx?.line({ x: d.last.x, y: d.last.y + 0.8, z: d.last.z }, { x: c.pos.x, y: c.pos.y + 0.8, z: c.pos.z }, d.p.color, { count: 2, up: 1.5 });
      d.last.copy(c.pos);
      for (const t of targets) {
        if (!t.alive || d.hit.has(t)) continue;
        if (flat(t.pos, c.pos) < (t.radius ?? 0.8) + 1.6) {
          d.hit.add(t);
          this.hit(t, d.p, { effect: { ...this.effects(d.p), push: d.p.params.push ?? 2.5 }, k: d.k });
        }
      }
      if (d.t > 0.36) this.dashes.splice(i, 1);
    }
  }

  // Muralha ativa bloqueia golpes vindos da frente dela
  wallBlocks(attacker) {
    if (this.time > this.wallUntil) return false;
    const c = this.ctl;
    const ang = Math.abs(wrapAngle(Math.atan2(attacker.x - c.pos.x, attacker.z - c.pos.z) - this.wallYaw));
    return ang < 1.2;
  }

  get busy() {
    return !!this.casting;
  }
}

