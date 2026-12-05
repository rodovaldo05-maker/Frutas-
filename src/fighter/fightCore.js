// Combate do jogo de luta: vida, Fúria, Poder, recargas, golpes corpo a corpo, poderes das frutas
// (fruitPowers.js), defesa, esquiva, transformação, oponente controlado pelo jogo e rounds.
//   Poder: enche sozinho e acertando; Especial gasta 25, Golpe Fatal gasta 100.
//   Fúria: enche batendo e apanhando. 50% libera a forma Híbrida (frutas que têm uma; dano +15%,
//   a Fúria vai baixando e ainda enche lutando); 100% libera a Completa (10 s, dano +30%), também
//   direto da Híbrida. Fúria zerada: volta à forma Humana.
// Animações: fightAnims.js (o momento de cada golpe/poder sair vem do `release` do clipe).
// Acabamento: pausa no impacto, lutador piscando, rastro no punho/pé, poeira, câmera no Fatal.

import * as THREE from 'three';
import { fruitById } from './fruits.js';
import { kitOf, runPower, animOf } from './fruitPowers.js';
import { ANIMS, WALK, fatalOf, styledClip } from './fightAnims.js';
import { createStages, hasHybrid } from './formStages.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const ARENA = 5;
const COST_ESPECIAL = 0.25;
const FORM_TIME = 10; // Completa: 100% → 0 em 10 s
const HYBRID_TIME = 14; // Híbrida: baixa 1/14 por segundo
const FORM_DMG = [1, 1.15, 1.3];
const FORM_ESC = [1, 1.12, 1.25];
const COOLDOWN = { ataque: 0, forte: 0.55, especial: 1.8, dash: 0.8, defesa: 1.4, transformar: 0, golpe: 0 };
// golpes: clipe, dano, empurrão, trava (tempo sem agir), osso do rastro
const COMBO = [
  { clip: 'L·Jab', dano: 0.03, empurra: 0.08, busy: 0.24, osso: 'punho_E' },
  { clip: 'L·Direto', dano: 0.03, empurra: 0.12, busy: 0.3, osso: 'punho_D' },
  { clip: 'L·Gancho', dano: 0.045, empurra: 0.32, busy: 0.4, osso: 'punho_D', forte: true },
];
const KICKS = [
  { clip: 'L·Chute circular', dano: 0.055, empurra: 0.42, busy: 0.5, osso: 'apoio_D', forte: true },
  { clip: 'L·Chute lateral', dano: 0.055, empurra: 0.5, busy: 0.46, osso: 'apoio_E', forte: true },
];
const rel = (clip) => ANIMS[clip]?.release ?? 0.2;

export function createFightCore({ fx, hud, project }) {
  const sides = [0, 1].map((i) => ({
    i, f: null, fruit: null, kit: null, hp: 1, poder: 0.5, furia: 0, form: 0, busy: 0, stun: 0, block: 0, invuln: 0,
    cd: {}, combo: 0, kick: 0, move: 0, walking: 0, tweens: [], armor: 0, ko: false, face: i === 0 ? 1 : -1, anim: null, body: null,
  }));
  let ai = 'lutador';
  let aiThink = 1.5;
  let aiMove = 0;
  let round = { over: false, timer: 0 };
  let paused = true;

  const foeOf = (s) => sides[1 - s.i];
  const dirOf = (s) => Math.sign(foeOf(s).f.root.position.x - s.f.root.position.x) || (s.i === 0 ? 1 : -1);
  const chest = (s) => s.f.root.position.clone().add(V(0, 1.2, 0));
  const hand = (s) => {
    const p = V();
    (s.f.sockets.punho_D ?? s.f.bones.mao_D ?? s.f.bones.tronco).getWorldPosition(p);
    return p;
  };
  const fxFruit = (s) => ({ id: s.kit?.fx ?? 'impacto', color: s.fruit?.cor ?? '#ffd75a' });

  function play(s, name, { loop = false, fade = 0.08, speed = 1 } = {}) {
    s.anim = name;
    return s.f.play(name, { loop, fade, speed });
  }
  // estágios do corpo (roupa da fruta, híbrida, completa): refeito ao trocar fruta/lutador
  function bodyOf(s) {
    if (!s.f || !s.fruit) return null;
    if (s.body && (s.body.fruitId !== s.fruit.id || s.body.fighter !== s.f)) {
      s.body.dispose();
      s.body = null;
    }
    s.body ??= createStages(s.f, s.fruit.id);
    return s.body;
  }
  // próximo estágio que a Fúria libera (0 = nenhum)
  function nextStage(s) {
    if (!s.fruit || s.form >= 2) return 0;
    if (s.furia >= 1) return 2;
    if (s.form === 0 && s.furia >= 0.5 && hasHybrid(s.fruit.id)) return 1;
    return 0;
  }
  const formName = (s, st) => (st === 2 ? s.kit.forma.nome : st === 1 ? s.body?.nome(1) ?? 'Híbrida' : 'Humana');
  // jeito de se mover da forma (fera, colosso, voo, serpente) só vale transformado
  const styleOf = (s) => (s.form > 0 ? s.body?.style ?? null : null);
  const guardClip = (s) => (styleOf(s) ? styledClip('L·Guarda', styleOf(s)) : 'L·Guarda');
  // voo e serpente deslizam na guarda; fera e colosso andam
  const walkClip = (s) => {
    const st = styleOf(s);
    if (!st) return 'L·Andar';
    return st === 'voo' || st === 'serpente' ? styledClip('L·Guarda', st) : styledClip('L·Andar', st);
  };
  function guard(s) {
    if (s.ko) return;
    s.walking = 0;
    play(s, guardClip(s), { loop: true, fade: 0.16 });
  }
  function formOff(s) {
    s.form = 0;
    bodyOf(s)?.set(0);
  }

  // ---------------------------------------------------------------- movimento interpolado
  function slide(s, x, dur, onStep) {
    x = Math.max(-ARENA, Math.min(ARENA, x));
    s.tweens.push({ k: 'x', from: s.f.root.position.x, to: x, t: 0, dur: Math.max(0.01, dur), onStep });
  }
  function lift(s, y, dur) {
    s.tweens.push({ k: 'y', from: s.f.root.position.y, to: y, t: 0, dur: Math.max(0.01, dur), land: y === 0 });
  }

  // ---------------------------------------------------------------- dano
  function damage(att, def, amount, o = {}) {
    if (def.ko || round.over) return;
    const at = chest(def);
    if (def.invuln > 0) {
      popup('Esquivou!', at, 'info');
      return;
    }
    let dmg = amount * FORM_DMG[att.form]  * (att.i === 1 && ai === 'lutador' ? 0.9 : 1);
    const away = -dirOf(def);
    if (def.block > 0) {
      dmg *= 0.2;
      fx.impactBurst(at.clone().add(V(-away * 0.35, 0.2, 0.3)), V(away, 0, 0), '#cfe8ff', 0.7);
      fx.hitStop(0.04);
      if (!def.busy || def.anim === 'L·Defesa' || def.anim === 'L·Bloqueio') play(def, 'L·Bloqueio', { fade: 0.04 });
      if (!o.leve) popup('Defendeu', at, 'info');
    } else {
      // peso do golpe: pausa, piscada e tremor proporcionais ao dano
      const heavy = dmg >= 0.06 || (o.empurra ?? 0) >= 0.4 || o.lanca;
      fx.hitStop(Math.min(0.13, 0.045 + dmg * 0.7));
      fx.flashFighter(def.f, att.fruit?.cor ?? '#ffffff', heavy ? 0.2 : 0.13);
      if (heavy) fx.shake(0.06 + Math.min(0.12, dmg), 0.16);
    }
    def.hp = Math.max(0, def.hp - dmg);
    // na Completa a Fúria só baixa (é o tempo da forma)
    if (att.form < 2) att.furia = Math.min(1, att.furia + dmg * 2.6);
    if (def.form < 2) def.furia = Math.min(1, def.furia + dmg * 3.4);
    att.poder = Math.min(1, att.poder + dmg * 1.3);
    popup(`${Math.max(1, Math.round(dmg * 1000))}`, at, dmg > 0.09 ? 'forte' : 'dano');
    hud.setHealth(def.i, def.hp);
    if (o.empurra && def.block <= 0) {
      slide(def, def.f.root.position.x + away * o.empurra, 0.18);
      if (o.empurra >= 0.4) fx.dust(def.f.root.position.clone(), 4, 0.9, V(-away, 0, 0));
    }
    if (o.lanca && def.block <= 0) {
      lift(def, 0.9, 0.18);
      fx.later(0.22, () => lift(def, 0, 0.22));
    }
    if (def.hp <= 0) return knockout(def);
    if (!o.leve && def.block <= 0 && def.armor <= 0 && def.stun <= 0) {
      const heavy = dmg >= 0.06 || (o.empurra ?? 0) >= 0.4;
      const clip = o.lanca ? 'L·Lançado' : heavy ? 'L·Dor forte' : 'L·Dor leve';
      def.busy = Math.max(def.busy, o.lanca ? 0.6 : heavy ? 0.42 : 0.26);
      def.walking = 0;
      play(def, clip, { fade: 0.04 });
    }
  }

  function popup(text, at, kind) {
    const p = project(at);
    if (p) hud.popup(text, p.x, p.y, kind);
  }

  function knockout(def) {
    def.ko = true;
    def.busy = 99;
    def.stun = 0;
    def.f.mixer.timeScale = 1;
    def.tweens.length = 0;
    slide(def, def.f.root.position.x - dirOf(def) * 0.9, 0.5);
    if (def.f.root.position.y > 0) lift(def, 0, 0.3);
    play(def, 'L·Queda', { fade: 0.06 });
    fx.later(0.75, () => {
      fx.dust(def.f.root.position.clone(), 9, 1.4);
      fx.groundRing(def.f.root.position, '#ffffff', 2.2, 0.5);
      fx.shake(0.12, 0.2);
    });
    fx.slowMo(0.9);
    fx.shake(0.25, 0.4);
    fx.screenFlash('#ffffff', 0.5);
    hud.announce('K.O.!', 1600);
    round.over = true;
    round.timer = 3.4;
    round.winner = 1 - def.i;
    const win = sides[round.winner];
    fx.later(1.0, () => {
      if (!round.over || win.ko) return;
      win.busy = 99;
      win.walking = 0;
      win.move = 0;
      play(win, 'L·Vitória', { fade: 0.2 });
    });
  }

  function resetRound() {
    fx.clear();
    sides.forEach((s, i) => {
      Object.assign(s, { hp: 1, poder: 0.5, furia: 0, form: 0, busy: 0, stun: 0, block: 0, invuln: 0, cd: {}, move: 0, walking: 0, tweens: [], armor: 0, ko: false, face: i === 0 ? 1 : -1 });
      if (!s.f) return;
      s.f.root.position.set(i === 0 ? -1.3 : 1.3, 0, 0);
      faceApply(s);
      s.f.mixer.timeScale = 1;
      formOff(s);
      guard(s);
      hud.setHealth(i, 1);
      hud.setForm('Humana', i);
    });
    round = { over: false, timer: 0 };
    aiThink = 1.6;
  }

  // virar para o outro lado: o corpo é espelhado em X (a guarda sempre abre para a câmera)
  function faceApply(s) {
    const f = s.face;
    s.f.root.rotation.y = f >= 0 ? Math.PI / 2 : -Math.PI / 2;
    s.f.root.scale.x = Math.sign(f || 1) * Math.max(0.06, Math.abs(f));
  }

  // ---------------------------------------------------------------- ações
  function ctxFor(s) {
    const foe = foeOf(s);
    const k = s.kit;
    return {
      fx, cor: s.fruit.cor, acento: k.acento ?? '#ffffff', fxId: k.fx, esc: FORM_ESC[s.form], dir: dirOf(s),
      user: s.f, foe: foe.f,
      hand: () => hand(s), chest: () => chest(foe),
      hit: (amount, o) => damage(s, foe, amount, o),
      heal: (v) => {
        s.hp = Math.min(1, s.hp + v);
        hud.setHealth(s.i, s.hp);
        popup(`+${Math.round(v * 1000)}`, chest(s), 'cura');
      },
      stun: (t) => {
        if (foe.ko) return;
        foe.stun = Math.max(foe.stun, t);
        foe.busy = Math.max(foe.busy, t);
        // som (Eco) deixa tonto; gelo e cristal congelam o corpo
        foe.stunKind = k.fx === 'eco' ? 'tonto' : 'preso';
        if (foe.stunKind === 'tonto') play(foe, 'L·Atordoado', { loop: true, fade: 0.1 });
      },
      slide: (fighter, x, dur, onStep) => slide(fighter === s.f ? s : foe, x, dur, onStep),
      lift: (fighter, y, dur) => lift(fighter === s.f ? s : foe, y, dur),
    };
  }

  function canAct(s) {
    return s.f && !s.ko && !round.over && s.busy <= 0 && s.stun <= 0;
  }

  function strike(s, move, kick) {
    const foe = foeOf(s);
    const dir = dirOf(s);
    const dist = Math.abs(foe.f.root.position.x - s.f.root.position.x);
    play(s, move.clip, { fade: 0.05 });
    s.busy = move.busy;
    if (dist > 1.8) slide(s, foe.f.root.position.x - dir * 1.65, 0.12);
    const bone = s.f.sockets[move.osso] ?? s.f.bones.mao_D;
    const r = rel(move.clip);
    fx.later(Math.max(0, r - 0.07), () => !s.ko && fx.trail(bone, s.fruit.cor, { life: 0.12, width: kick ? 0.2 : 0.14 }));
    if (kick) fx.later(0.05, () => fx.dust(s.f.root.position.clone(), 3, 0.7));
    fx.later(r, () => {
      if (s.ko || s.stun > 0) return;
      const d2 = Math.abs(foe.f.root.position.x - s.f.root.position.x);
      if (d2 > 2.15) {
        fx.sparks(bone.getWorldPosition(V()), s.fruit.cor, 4, 1.5, { gravity: 0, life: 0.25, size: 0.03 });
        return;
      }
      const at = chest(foe).add(V(-dir * 0.3, kick ? 0.05 : 0.25, 0.15));
      try {
        fx.lib.basicContact({ point: at, dir: V(dir, 0, 0), fruit: fxFruit(s), form: s.form === 2 ? 'completa' : s.form === 1 ? 'hibrida' : 'humana', strike: kick ? 2 : s.combo % 3 });
      } catch {
        fx.lib.impact(at, s.fruit.cor, 0.5, 0.3);
      }
      fx.myth(s.kit.fx, 'hit', at, V(dir, 0, 0), s.combo);
      fx.impactBurst(at, V(dir, 0, 0), s.fruit.cor, move.forte ? 1.25 : 0.85);
      damage(s, foe, move.dano, { empurra: move.empurra });
    });
  }

  function act(s, id) {
    if (!canAct(s) || !s.kit) return false;
    if ((s.cd[id] ?? 0) > 0) return false;
    const foe = foeOf(s);
    const dir = dirOf(s);
    const dist = Math.abs(foe.f.root.position.x - s.f.root.position.x);
    s.walking = 0;
    if (id === 'ataque') {
      const move = COMBO[s.combo++ % COMBO.length];
      if (s.combo % 3 === 0) s.cd.ataque = 0.35; // pausa curta depois do 3º golpe
      strike(s, move, false);
    } else if (id === 'forte') {
      strike(s, KICKS[s.kick++ % KICKS.length], true);
    } else if (id === 'dash') {
      const fwd = dist > 1.75;
      play(s, fwd ? 'L·Avanço' : 'L·Recuo', { fade: 0.04 });
      s.busy = 0.3;
      s.invuln = 0.3;
      const to = fwd ? Math.min(dist - 1.5, 1.6) : -1.4;
      fx.dust(s.f.root.position.clone(), 5, 1, V(dir * Math.sign(to), 0, 0));
      fx.trail(s.f.bones.tronco, s.fruit.cor, { life: 0.2, width: 0.4 });
      slide(s, s.f.root.position.x + dir * to, 0.2, (p) => fx.sparks(p.clone().add(V(0, 0.4 + Math.random(), 0)), s.fruit.cor, 1, 0.6, { gravity: 0, life: 0.3, size: 0.04, streak: true, dir: V(-dir * Math.sign(to), 0, 0) }));
      fx.later(0.2, () => fx.dust(s.f.root.position.clone(), 3, 0.7));
      fx.myth(s.kit.fx, 'dash', chest(s), V(dir, 0, 0));
    } else if (id === 'defesa') {
      play(s, 'L·Defesa', { fade: 0.04 });
      s.busy = 0.5;
      s.block = 0.9;
      fx.shield(s.f, s.fruit.cor, 0.9);
      slide(s, s.f.root.position.x - dir * 0.3, 0.2);
    } else if (id === 'transformar') {
      const next = nextStage(s);
      if (!next) return false;
      s.form = next;
      s.busy = 0.9;
      s.armor = 1;
      const burst = rel('L·Transformar');
      play(s, 'L·Transformar', { fade: 0.08 });
      const g = s.f.root.position.clone().setY(0.04);
      fx.lib.pulse(g, s.fruit.cor, 1.2, 0.5);
      fx.later(0.1, () => fx.sparks(chest(s), s.fruit.cor, 14, 1.2, { gravity: -3, life: 0.6, size: 0.04, spread: 1.2 }));
      fx.later(burst, () => {
        if (s.ko) return;
        try {
          fx.lib.activation(g, fxFruit(s));
        } catch {
          fx.lib.pulse(g, s.fruit.cor, 2, 0.6);
        }
        fx.myth(s.kit.fx, 'transform', chest(s), V(dir, 0, 0));
        fx.setAura(s.f, s.fruit.cor, true, s.kit.acento);
        bodyOf(s)?.set(next);
        fx.flashFighter(s.f, s.fruit.cor, 0.35);
        fx.screenFlash(s.fruit.cor, 0.35);
        fx.groundRing(g, s.fruit.cor, 2.8, 0.6);
        fx.dust(g, 8, 1.3);
        fx.impactBurst(chest(s), V(0, 1, 0), s.fruit.cor, 1.4);
        fx.shake(0.12, 0.25);
      });
      hud.setForm(formName(s, next), s.i);
      hud.skill(s.i, `Forma: ${formName(s, next)}`);
    } else if (id === 'especial') {
      if (s.poder < COST_ESPECIAL) return false;
      s.poder -= COST_ESPECIAL;
      const pw = s.kit.especial;
      const clip = animOf(pw);
      play(s, clip, { fade: 0.06 });
      const r = rel(clip);
      s.busy = Math.max(r + 0.18, Math.min(0.9, s.f.duration(clip) * 0.72));
      hud.skill(s.i, pw.nome);
      fx.later(Math.max(0, r - 0.12), () => !s.ko && fx.lib.flash(hand(s), s.fruit.cor, 1.4, 0.3));
      fx.later(r, () => !s.ko && s.stun <= 0 && runPower(pw, ctxFor(s)));
      if (foe.i === 1 && ai === 'lutador' && canAct(foe) && Math.random() < 0.35) fx.later(0.1, () => act(foe, 'defesa'));
    } else if (id === 'golpe') {
      if (s.poder < 1) return false;
      s.poder = 0;
      const pw = s.kit.fatal;
      const clip = fatalOf(animOf(pw));
      const r = rel(clip);
      play(s, clip, { fade: 0.06 });
      s.busy = Math.max(1, r + 0.4);
      s.armor = s.busy;
      fx.cinematic(s.f, r + 0.05);
      fx.screenFlash(s.fruit.cor, 0.35);
      fx.shake(0.04, r);
      hud.skill(s.i, pw.nome, true);
      fx.lib.pulse(s.f.root.position.clone().setY(0.04), s.fruit.cor, 2.4, 0.6);
      fx.groundRing(s.f.root.position, s.fruit.cor, 1.8, r);
      for (let k = 0; k < 4; k++) fx.later(k * 0.12, () => fx.sparks(chest(s).add(V(0, -0.6, 0)), s.fruit.cor, 6, 1.1, { gravity: -4, life: 0.5, size: 0.04, spread: 1.4 }));
      fx.later(r, () => {
        if (s.ko) return;
        fx.slowMo(0.5);
        fx.screenFlash(s.fruit.cor, 0.55);
        fx.shake(0.1, 0.3);
        runPower(pw, ctxFor(s));
      });
    }
    s.cd[id] = Math.max(s.cd[id] ?? 0, COOLDOWN[id] ?? 0);
    return true;
  }

  // ---------------------------------------------------------------- oponente
  function think(dt) {
    const s = sides[1];
    const p = sides[0];
    if (ai !== 'lutador' || !canAct(s) || p.ko) {
      s.move = 0;
      return;
    }
    aiMove -= dt;
    if (aiMove <= 0) s.move = 0;
    aiThink -= dt;
    if (aiThink > 0) return;
    aiThink = 0.35 + Math.random() * 0.5;
    const dist = Math.abs(p.f.root.position.x - s.f.root.position.x);
    const toward = dirOf(s);
    const r = Math.random();
    if (s.poder >= 1 && r < 0.5) return act(s, 'golpe');
    const nx = nextStage(s);
    if (nx === 2 || (nx === 1 && r < 0.6)) return act(s, 'transformar');
    if (s.poder >= COST_ESPECIAL + 0.15 && (s.cd.especial ?? 0) <= 0 && r < 0.3) return act(s, 'especial');
    if (dist > 2.1) {
      if (r < 0.2) return act(s, 'dash');
      s.move = toward;
      aiMove = 0.5;
      return;
    }
    if (r < 0.55) act(s, 'ataque');
    else if (r < 0.78) act(s, 'forte');
    else if (r < 0.9) act(s, 'defesa');
    else {
      s.move = -toward;
      aiMove = 0.35;
    }
  }

  // ---------------------------------------------------------------- quadro
  function update(dt) {
    if (paused || !sides[0].f || !sides[1].f) return;
    if (round.over) {
      round.timer -= dt;
      if (round.timer <= 1.6 && !round.told) {
        round.told = true;
        hud.announce(`Jogador ${round.winner + 1} venceu!`, 1500);
      }
      if (round.timer <= 0) {
        resetRound();
        hud.announce('Lute!');
      }
    }
    think(dt);
    for (const s of sides) {
      s.body?.update(dt);
      for (const k of Object.keys(s.cd)) s.cd[k] = Math.max(0, s.cd[k] - dt);
      const wasBusy = s.busy > 0;
      s.busy = Math.max(0, s.busy - dt);
      s.block = Math.max(0, s.block - dt);
      s.invuln = Math.max(0, s.invuln - dt);
      s.armor = Math.max(0, s.armor - dt);
      if (s.stun > 0) {
        s.stun -= dt;
        if (s.stunKind !== 'tonto') s.f.mixer.timeScale = 0.06;
        if (Math.random() < dt * 10) fx.sparks(chest(s).add(V(0, 0.6, 0)), s.i === 0 ? '#9ad8f8' : '#ffe08a', 1, 0.6, { gravity: 0, life: 0.5, size: 0.05 });
        if (s.stun <= 0) {
          s.f.mixer.timeScale = 1;
          if (!s.ko) guard(s);
        }
      }
      if (!round.over) s.poder = Math.min(1, s.poder + dt * 0.045);
      if (s.form > 0 && !round.over) {
        // na Híbrida, Fúria cheia fica esperando a Completa (não escapa enquanto o jogador decide)
        if (s.form === 2 || s.furia < 1) s.furia = Math.max(0, s.furia - dt / (s.form === 2 ? FORM_TIME : HYBRID_TIME));
        if (s.furia <= 0) {
          fx.setAura(s.f, null, false);
          formOff(s);
          fx.sparks(chest(s), s.fruit.cor, 12, 1, { gravity: -2, life: 0.5, size: 0.04, spread: 1 });
          hud.setForm('Humana', s.i);
          if (canAct(s)) guard(s);
        }
      }
      // movimento livre (analógico / oponente): passos de guarda com os pés plantados
      const free = canAct(s);
      const dir = dirOf(s);
      if (free && s.move) {
        const fwd = Math.sign(s.move) === dir ? 1 : -1;
        if (s.walking !== fwd) {
          s.walking = fwd;
          play(s, walkClip(s), { loop: true, fade: 0.14 });
        }
        if (s.f.current) s.f.current.timeScale = fwd * Math.max(0.35, Math.abs(s.move));
        const foeX = foeOf(s).f.root.position.x;
        let x = s.f.root.position.x + s.move * dt * WALK;
        if (dir > 0) x = Math.min(x, foeX - 1.3);
        else x = Math.max(x, foeX + 1.3);
        s.f.root.position.x = Math.max(-ARENA, Math.min(ARENA, x));
      } else if (free && s.walking) guard(s);
      else if (free && wasBusy) guard(s);
      // interpolações
      for (let i = s.tweens.length - 1; i >= 0; i--) {
        const t = s.tweens[i];
        t.t += dt;
        const k = Math.min(1, t.t / t.dur);
        const e = 1 - (1 - k) * (1 - k);
        if (t.k === 'x') s.f.root.position.x = t.from + (t.to - t.from) * e;
        else s.f.root.position.y = t.from + (t.to - t.from) * (t.land ? k * k : e);
        t.onStep?.(s.f.root.position);
        if (k >= 1) {
          s.tweens.splice(i, 1);
          if (t.land && t.from > 0.3) {
            fx.dust(s.f.root.position.clone(), 6, 1.1);
            fx.groundRing(s.f.root.position, '#ffffff', 1.4, 0.35);
          }
        }
      }
      // de frente para o outro: vira espelhando (passa pelo perfil fino, sem estalo)
      if (!s.ko) {
        s.face += (dir - s.face) * Math.min(1, dt * 14);
        if (Math.abs(dir - s.face) < 0.01) s.face = dir;
      }
      faceApply(s);
    }
    // corpos não se atravessam (só quem está em investida/portal passa)
    const [a, b] = sides;
    const gap = b.f.root.position.x - a.f.root.position.x;
    if (Math.abs(gap) < 1.2 && !a.tweens.length && !b.tweens.length && !a.ko && !b.ko) {
      const push = (1.2 - Math.abs(gap)) * 0.5 * Math.min(1, dt * 10) * (Math.sign(gap) || 1);
      a.f.root.position.x = Math.max(-ARENA, a.f.root.position.x - push);
      b.f.root.position.x = Math.min(ARENA, b.f.root.position.x + push);
    }
    const p = sides[0];
    hud.setEnergy('furia', p.furia);
    hud.setEnergy('poder', p.poder);
    hud.setButtons({
      ataque: { ok: canAct(p), cd: (p.cd.ataque ?? 0) / 0.35 },
      forte: { ok: canAct(p), cd: (p.cd.forte ?? 0) / COOLDOWN.forte },
      dash: { ok: canAct(p), cd: (p.cd.dash ?? 0) / COOLDOWN.dash },
      defesa: { ok: canAct(p), cd: (p.cd.defesa ?? 0) / COOLDOWN.defesa },
      especial: { ok: canAct(p) && p.poder >= COST_ESPECIAL, cd: (p.cd.especial ?? 0) / COOLDOWN.especial },
      transformar: { ok: canAct(p) && !!nextStage(p), cd: 0, pronto: !!nextStage(p), ativo: p.form > 0 },
      golpe: { ok: canAct(p) && p.poder >= 1, cd: 0, pronto: p.poder >= 1 },
    });
  }

  return {
    sides,
    setFighters(list) {
      list.forEach((f, i) => {
        if (sides[i].f !== f) {
          sides[i].body?.dispose();
          sides[i].body = null;
        }
        sides[i].f = f;
      });
      resetRound();
    },
    setFruits(picks) {
      picks.forEach((id, i) => {
        const s = sides[i];
        s.fruit = fruitById(id) ?? fruitById('impacto');
        s.kit = kitOf(s.fruit.id);
        // roupa da fruta já na forma humana (o Cavalo Demônio entra de armadura)
        if (s.body && s.body.fruitId !== s.fruit.id) {
          s.body.dispose();
          s.body = null;
          s.form = 0;
        }
        bodyOf(s);
      });
      hud.setFuryMark?.(hasHybrid(sides[0].fruit.id));
    },
    // cores do lutador mudaram (customização): repinta o estágio atual
    repaint(i) {
      if (sides[i].body?.fighter === sides[i].f) sides[i].body.repaint();
    },
    // saindo da luta: todo mundo volta à forma humana na hora
    formsOff() {
      for (const s of sides) {
        if (!s.form || !s.f) continue;
        fx.setAura(s.f, null, false);
        formOff(s);
        s.body?.update(1);
      }
    },
    setAi(mode) {
      ai = mode;
      sides[1].move = 0;
    },
    get ai() {
      return ai;
    },
    setPaused(v) {
      paused = v;
      if (v) sides.forEach((s) => (s.move = 0));
    },
    act: (i, id) => act(sides[i], id),
    move(i, x) {
      sides[i].move = Math.abs(x) > 0.2 ? Math.sign(x) * Math.min(1, Math.abs(x) * 1.3) : 0;
    },
    reset: resetRound,
    // um golpe (clipe de uma vez só) terminou: volta para a guarda (só se for o clipe atual)
    finished(i, action) {
      const s = sides[i];
      if (action && s.f?.current && action !== s.f.current) return;
      if (s.f && !s.ko && s.stun <= 0 && s.busy <= 0 && !round.over) guard(s);
    },
    update,
  };
}
