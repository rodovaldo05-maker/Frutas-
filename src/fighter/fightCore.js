// Combate do jogo de luta: vida, Fúria, Poder, recargas, golpes corpo a corpo, poderes das frutas
// (fruitPowers.js), defesa, esquiva, transformação, oponente controlado pelo jogo e rounds.
//   Poder: enche sozinho e acertando; Especial gasta 25, Golpe Fatal gasta 100.
//   Fúria: enche batendo e apanhando; cheia libera a transformação (10 s, dano +30%).

import * as THREE from 'three';
import { fruitById } from './fruits.js';
import { kitOf, runPower } from './fruitPowers.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const ARENA = 5;
const COST_ESPECIAL = 0.25;
const FORM_TIME = 10;
const COOLDOWN = { ataque: 0, forte: 0.55, especial: 1.8, dash: 0.8, defesa: 1.4, transformar: 0, golpe: 0 };
const COMBO = ['Jab', 'Direto', 'Gancho'];
const KICKS = ['Talão rasante', 'Meia-lua de areia'];

export function createFightCore({ fx, hud, project }) {
  const sides = [0, 1].map((i) => ({
    i, f: null, fruit: null, kit: null, hp: 1, poder: 0.5, furia: 0, form: 0, busy: 0, stun: 0, block: 0, invuln: 0,
    cd: {}, combo: 0, kick: 0, move: 0, walking: false, tweens: [], armor: 0, ko: false,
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
    (s.f.bones.mao_D ?? s.f.bones.tronco).getWorldPosition(p);
    return p;
  };
  const clipLen = (s, name) => s.f.clips.find((c) => c.name === name)?.duration ?? 0.6;
  const fxFruit = (s) => ({ id: s.kit?.fx ?? 'impacto', color: s.fruit?.cor ?? '#ffd75a' });

  function play(s, name, { loop = false, fade = 0.08, speed = 1 } = {}) {
    s.f.play(name, { loop, fade, speed });
  }
  function guard(s) {
    if (s.ko) return;
    play(s, s.walking ? 'Andar' : 'Guarda em repouso', { loop: true, fade: 0.15 });
  }

  // ---------------------------------------------------------------- movimento interpolado
  function slide(s, x, dur, onStep) {
    x = Math.max(-ARENA, Math.min(ARENA, x));
    s.tweens.push({ k: 'x', from: s.f.root.position.x, to: x, t: 0, dur: Math.max(0.01, dur), onStep });
  }
  function lift(s, y, dur) {
    s.tweens.push({ k: 'y', from: s.f.root.position.y, to: y, t: 0, dur: Math.max(0.01, dur) });
  }

  // ---------------------------------------------------------------- dano
  function damage(att, def, amount, o = {}) {
    if (def.ko || round.over) return;
    const at = chest(def);
    if (def.invuln > 0) {
      popup('Esquivou!', at, 'info');
      return;
    }
    let dmg = amount * (att.form > 0 ? 1.3 : 1) * (att.i === 1 && ai === 'lutador' ? 0.9 : 1);
    if (def.block > 0) {
      dmg *= 0.2;
      fx.sparks(at, '#ffffff', 8, 3, { gravity: 2, size: 0.05 });
      if (!o.leve) popup('Defendeu', at, 'info');
    }
    def.hp = Math.max(0, def.hp - dmg);
    att.furia = Math.min(1, att.furia + dmg * 2.6);
    def.furia = Math.min(1, def.furia + dmg * 3.4);
    att.poder = Math.min(1, att.poder + dmg * 1.3);
    popup(`${Math.max(1, Math.round(dmg * 1000))}`, at, dmg > 0.09 ? 'forte' : 'dano');
    hud.setHealth(def.i, def.hp);
    const away = -dirOf(def);
    if (o.empurra && def.block <= 0) slide(def, def.f.root.position.x + away * o.empurra, 0.18);
    if (o.lanca && def.block <= 0) {
      lift(def, 0.9, 0.18);
      fx.later(0.22, () => lift(def, 0, 0.22));
    }
    if (def.hp <= 0) return knockout(def);
    if (!o.leve && def.block <= 0 && def.armor <= 0) {
      def.busy = Math.max(def.busy, 0.32);
      play(def, 'Esquiva · Trás', { speed: 1.6, fade: 0.05 });
    }
  }

  function popup(text, at, kind) {
    const p = project(at);
    if (p) hud.popup(text, p.x, p.y, kind);
  }

  function knockout(def) {
    def.ko = true;
    def.busy = 99;
    play(def, 'Morte · queda', { fade: 0.1 });
    fx.slowMo(0.8);
    fx.shake(0.25, 0.4);
    hud.announce('K.O.!', 1600);
    round.over = true;
    round.timer = 3.2;
    round.winner = 1 - def.i;
  }

  function resetRound() {
    fx.clear();
    sides.forEach((s, i) => {
      Object.assign(s, { hp: 1, poder: 0.5, furia: 0, form: 0, busy: 0, stun: 0, block: 0, invuln: 0, cd: {}, move: 0, walking: false, tweens: [], armor: 0, ko: false });
      if (!s.f) return;
      s.f.root.position.set(i === 0 ? -1.3 : 1.3, 0, 0);
      s.f.mixer.timeScale = 1;
      guard(s);
      hud.setHealth(i, 1);
      hud.setForm('Humana', i);
    });
    round = { over: false, timer: 0 };
    aiThink = 1.6;
  }

  // ---------------------------------------------------------------- ações
  function ctxFor(s) {
    const foe = foeOf(s);
    const k = s.kit;
    return {
      fx, cor: s.fruit.cor, acento: k.acento ?? '#ffffff', fxId: k.fx, esc: s.form > 0 ? 1.25 : 1, dir: dirOf(s),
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
      },
      slide: (fighter, x, dur, onStep) => slide(fighter === s.f ? s : foe, x, dur, onStep),
      lift: (fighter, y, dur) => lift(fighter === s.f ? s : foe, y, dur),
    };
  }

  function canAct(s) {
    return s.f && !s.ko && !round.over && s.busy <= 0 && s.stun <= 0;
  }

  function act(s, id) {
    if (!canAct(s) || !s.kit) return false;
    if ((s.cd[id] ?? 0) > 0) return false;
    const foe = foeOf(s);
    const dir = dirOf(s);
    const dist = Math.abs(foe.f.root.position.x - s.f.root.position.x);
    s.walking = false;
    if (id === 'ataque' || id === 'forte') {
      const kick = id === 'forte';
      const name = kick ? KICKS[s.kick++ % KICKS.length] : COMBO[s.combo++ % COMBO.length];
      if (!kick && s.combo % 3 === 0) s.cd.ataque = 0.35; // pausa curta depois do 3º soco
      play(s, name, { fade: 0.06, speed: kick ? 1.1 : 1.25 });
      s.busy = kick ? 0.5 : 0.3;
      if (dist > 1.8) slide(s, foe.f.root.position.x - dir * 1.65, 0.12);
      fx.later(kick ? 0.24 : 0.15, () => {
        if (s.ko || s.stun > 0) return;
        const d2 = Math.abs(foe.f.root.position.x - s.f.root.position.x);
        if (d2 > 2.15) return;
        const at = chest(foe).add(V(-dir * 0.25, kick ? -0.2 : 0.1, 0));
        try {
          fx.lib.basicContact({ point: at, dir: V(dir, 0, 0), fruit: fxFruit(s), form: s.form > 0 ? 'hibrida' : 'humana', strike: kick ? 2 : s.combo % 3 });
        } catch {
          fx.lib.impact(at, s.fruit.cor, 0.5, 0.3);
        }
        fx.myth(s.kit.fx, 'hit', at, V(dir, 0, 0), s.combo);
        fx.sparks(at, s.fruit.cor, kick ? 10 : 6, 2.6, { gravity: 3, size: 0.05 });
        damage(s, foe, kick ? 0.055 : s.combo % 3 === 0 ? 0.045 : 0.03, { empurra: kick ? 0.4 : s.combo % 3 === 0 ? 0.3 : 0.06 });
      });
    } else if (id === 'dash') {
      play(s, 'Esquiva · Frente', { fade: 0.05, speed: 1.3 });
      s.busy = 0.28;
      s.invuln = 0.3;
      const to = dist > 1.2 ? Math.min(Math.abs(foe.f.root.position.x - s.f.root.position.x) - 1, 1.6) : -1.4;
      slide(s, s.f.root.position.x + dir * to, 0.2, (p) => fx.sparks(p.clone().add(V(0, 0.4 + Math.random(), 0)), s.fruit.cor, 2, 0.6, { gravity: 0, life: 0.35, size: 0.05 }));
      fx.myth(s.kit.fx, 'dash', chest(s), V(dir, 0, 0));
    } else if (id === 'defesa') {
      play(s, 'Esquiva · Trás', { fade: 0.05, speed: 0.9 });
      s.busy = 0.35;
      s.block = 0.9;
      fx.shield(s.f, s.fruit.cor, 0.9);
      slide(s, s.f.root.position.x - dir * 0.35, 0.2);
    } else if (id === 'transformar') {
      if (s.form > 0 || s.furia < 1) return false;
      s.form = FORM_TIME;
      s.busy = 0.7;
      s.armor = 0.7;
      play(s, s.kit.forma.clip, { fade: 0.1 });
      const g = s.f.root.position.clone().setY(0.04);
      try {
        fx.lib.activation(g, fxFruit(s));
      } catch {
        fx.lib.pulse(g, s.fruit.cor, 2, 0.6);
      }
      fx.myth(s.kit.fx, 'transform', chest(s), V(dir, 0, 0));
      fx.setAura(s.f, s.fruit.cor, true, s.kit.acento);
      fx.screenFlash(s.fruit.cor, 0.35);
      hud.setForm(s.kit.forma.nome, s.i);
      hud.skill(s.i, `Forma: ${s.kit.forma.nome}`);
    } else if (id === 'especial') {
      if (s.poder < COST_ESPECIAL) return false;
      s.poder -= COST_ESPECIAL;
      const pw = s.kit.especial;
      play(s, pw.clip, { fade: 0.08 });
      s.busy = Math.min(0.9, Math.max(0.5, clipLen(s, pw.clip) * 0.7));
      hud.skill(s.i, pw.nome);
      fx.lib.flash(hand(s), s.fruit.cor, 1.4, 0.3);
      fx.later(pw.t, () => !s.ko && s.stun <= 0 && runPower(pw, ctxFor(s)));
      if (foe.i === 1 && ai === 'lutador' && canAct(foe) && Math.random() < 0.35) fx.later(0.1, () => act(foe, 'defesa'));
    } else if (id === 'golpe') {
      if (s.poder < 1) return false;
      s.poder = 0;
      const pw = s.kit.fatal;
      play(s, pw.clip, { fade: 0.08 });
      s.busy = Math.max(1, clipLen(s, pw.clip) * 0.8);
      s.armor = s.busy;
      fx.slowMo(0.5);
      fx.screenFlash(s.fruit.cor, 0.55);
      fx.shake(0.08, 0.3);
      hud.skill(s.i, pw.nome, true);
      fx.lib.pulse(s.f.root.position.clone().setY(0.04), s.fruit.cor, 2.4, 0.6);
      fx.later(pw.t, () => !s.ko && runPower(pw, ctxFor(s)));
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
    const r = Math.random();
    if (s.poder >= 1 && r < 0.5) return act(s, 'golpe');
    if (s.furia >= 1 && s.form <= 0) return act(s, 'transformar');
    if (s.poder >= COST_ESPECIAL + 0.15 && (s.cd.especial ?? 0) <= 0 && r < 0.3) return act(s, 'especial');
    if (dist > 2.1) {
      if (r < 0.2) return act(s, 'dash');
      s.move = -1;
      aiMove = 0.5;
      return;
    }
    if (r < 0.55) act(s, 'ataque');
    else if (r < 0.78) act(s, 'forte');
    else if (r < 0.9) act(s, 'defesa');
    else {
      s.move = 1;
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
      for (const k of Object.keys(s.cd)) s.cd[k] = Math.max(0, s.cd[k] - dt);
      const wasBusy = s.busy > 0;
      s.busy = Math.max(0, s.busy - dt);
      s.block = Math.max(0, s.block - dt);
      s.invuln = Math.max(0, s.invuln - dt);
      s.armor = Math.max(0, s.armor - dt);
      if (s.stun > 0) {
        s.stun -= dt;
        s.f.mixer.timeScale = 0.08;
        if (Math.random() < dt * 10) fx.sparks(chest(s).add(V(0, 0.6, 0)), s.i === 0 ? '#9ad8f8' : '#ffe08a', 1, 0.6, { gravity: 0, life: 0.5, size: 0.05 });
        if (s.stun <= 0) s.f.mixer.timeScale = 1;
      }
      if (!round.over) s.poder = Math.min(1, s.poder + dt * 0.045);
      if (s.form > 0) {
        s.form -= dt;
        s.furia = Math.max(0, s.form / FORM_TIME);
        if (s.form <= 0) {
          s.furia = 0;
          fx.setAura(s.f, null, false);
          hud.setForm('Humana', s.i);
        }
      }
      // movimento livre (analógico / oponente)
      const free = canAct(s);
      if (free && s.move) {
        if (!s.walking) {
          s.walking = true;
          play(s, 'Andar', { loop: true, fade: 0.15 });
        }
        const dir = dirOf(s);
        const foeX = foeOf(s).f.root.position.x;
        let x = s.f.root.position.x + s.move * dt * 1.8 * (s.i === 0 ? 1 : 1);
        if (dir > 0) x = Math.min(x, foeX - 1.3);
        else x = Math.max(x, foeX + 1.3);
        s.f.root.position.x = Math.max(-ARENA, Math.min(ARENA, x));
      } else if (free && s.walking) {
        s.walking = false;
        guard(s);
      } else if (free && wasBusy) guard(s);
      // interpolações
      for (let i = s.tweens.length - 1; i >= 0; i--) {
        const t = s.tweens[i];
        t.t += dt;
        const k = Math.min(1, t.t / t.dur);
        const e = 1 - (1 - k) * (1 - k);
        if (t.k === 'x') s.f.root.position.x = t.from + (t.to - t.from) * e;
        else s.f.root.position.y = t.from + (t.to - t.from) * e;
        t.onStep?.(s.f.root.position);
        if (k >= 1) s.tweens.splice(i, 1);
      }
      // de frente para o outro (vira se passar para o outro lado)
      const want = dirOf(s) > 0 ? Math.PI / 2 - 0.55 : -Math.PI / 2 + 0.55;
      s.f.root.rotation.y += (want - s.f.root.rotation.y) * Math.min(1, dt * 12);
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
      transformar: { ok: canAct(p) && p.furia >= 1 && p.form <= 0, cd: 0, pronto: p.furia >= 1 && p.form <= 0, ativo: p.form > 0 },
      golpe: { ok: canAct(p) && p.poder >= 1, cd: 0, pronto: p.poder >= 1 },
    });
  }

  return {
    sides,
    setFighters(list) {
      list.forEach((f, i) => (sides[i].f = f));
      resetRound();
    },
    setFruits(picks) {
      picks.forEach((id, i) => {
        sides[i].fruit = fruitById(id) ?? fruitById('impacto');
        sides[i].kit = kitOf(sides[i].fruit.id);
      });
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
    // um golpe (clipe de uma vez só) terminou: volta para a guarda
    finished(i) {
      const s = sides[i];
      if (s.f && !s.ko && s.stun <= 0) guard(s);
    },
    update,
  };
}
