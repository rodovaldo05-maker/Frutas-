// Poderes das 22 frutas do jogo de luta. Cada fruta tem:
//   especial  — poder da fruta (custa Poder), botão Especial
//   forma     — transformação (custa a Fúria cheia): aura, dano maior e efeito maior por um tempo
//   fatal     — Golpe Fatal (custa o Poder cheio): o golpe mais forte, com câmera lenta e tremor
// Um poder é uma lista de passos [tipo, parâmetros]; o tipo diz qual efeito toca e quando o dano
// entra (ao chegar no oponente). Os efeitos vêm de fightFx.js (biblioteca das frutas + peças da luta).
// Dano em fração da vida (1 = vida inteira).

import * as THREE from 'three';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// ---------------------------------------------------------------- kits
// fx: forma da biblioteca de efeitos usada pela fruta (as míticas e as elementais do jogo principal)
export const KITS = {
  besta: {
    fx: 'besta', acento: '#ffd4c4',
    especial: { nome: 'Presa Carmesim', clip: 'Rasgo da Presa', t: 0.2, passos: [['investida', { dano: 0.11, garras: true, presa: true }]] },
    forma: { nome: 'Fera', clip: 'Forma Completa' },
    fatal: { nome: 'Rugido da Besta', clip: 'Despertar · lobo', t: 0.45, passos: [['rugido', { dano: 0.12 }], ['garras', { dano: 0.16, n: 6, at: 0.45 }]] },
  },
  fenix: {
    fx: 'fenix', acento: '#ff7b1c',
    especial: { nome: 'Pluma Ardente', clip: 'Rajada de Penas', t: 0.3, passos: [['projetil', { tipo: 'feather', n: 3, dano: 0.035, cor2: '#6cf7ff' }]] },
    forma: { nome: 'Asas Azuis', clip: 'Forma Híbrida · Falcão' },
    fatal: { nome: 'Renascer em Chamas', clip: 'Despertar · Falcão', t: 0.4, passos: [['mitico', { dano: 0.08 }], ['chuva', { obj: 'chama', n: 6, dano: 0.2, cor: '#6cf7ff', at: 0.2 }], ['cura', { v: 0.15, at: 0.3 }]] },
  },
  dragao_oriental: {
    fx: 'oriental', acento: '#ffbe33',
    especial: { nome: 'Sopro do Rio Celeste', clip: 'Rastro Ardente', t: 0.3, passos: [['onda', { elem: 'fogo', dano: 0.11, cor: '#ff6b4a', mitico: true }]] },
    forma: { nome: 'Dragão Celeste', clip: 'Forma Completa' },
    fatal: { nome: 'Trovão do Imperador', clip: 'Céu Partido', t: 0.4, passos: [['mitico', { dano: 0.06 }], ['raio', { n: 5, dano: 0.22, ceu: true, cor: '#ffbe33', at: 0.15 }]] },
  },
  dragao_ocidental: {
    fx: 'ocidental', acento: '#ffd04d',
    especial: { nome: 'Bola de Fogo Alada', clip: 'Leque de Cinzas', t: 0.3, passos: [['projetil', { tipo: 'fire', n: 1, dano: 0.11, tam: 1.6 }]] },
    forma: { nome: 'Dragão Alado', clip: 'Forma Completa' },
    fatal: { nome: 'Inferno das Asas', clip: 'Despertar · brasa', t: 0.45, passos: [['mitico', { dano: 0.06 }], ['pilares', { elem: 'fogo', n: 5, dano: 0.22, cor: '#ff931e', at: 0.2 }]] },
  },
  cristal: {
    fx: 'cristal', acento: '#ffcbdf',
    especial: { nome: 'Lança de Quartzo', clip: 'Lança de Quartzo', t: 0.3, passos: [['projetil', { tipo: 'crystal', n: 2, dano: 0.055 }]] },
    forma: { nome: 'Corpo Prismático', clip: 'Forma Híbrida' },
    fatal: { nome: 'Geodo de Ruptura', clip: 'Geodo de Ruptura', t: 0.4, passos: [['pilares', { elem: 'cristal', n: 7, dano: 0.24, anel: true }], ['prender', { s: 0.9, at: 0.1 }]] },
  },
  eco: {
    fx: 'eco', acento: '#9ff5c8',
    especial: { nome: 'Nota de Chamada', clip: 'Nota de Chamada', t: 0.3, passos: [['onda', { elem: 'som', dano: 0.1 }]] },
    forma: { nome: 'Ressonante', clip: 'Forma Híbrida' },
    fatal: { nome: 'Última Ressonância', clip: 'Última Ressonância', t: 0.4, passos: [['som', { n: 4, dano: 0.24 }], ['prender', { s: 1.1, at: 0.1 }]] },
  },
  tigre_branco: {
    fx: 'lobo', acento: '#ffffff',
    especial: { nome: 'Garra Relâmpago', clip: 'Garra oblíqua', t: 0.18, passos: [['investida', { dano: 0.11, garras: true, raio: true }]] },
    forma: { nome: 'Tigre Sagrado', clip: 'Forma Completa' },
    fatal: { nome: 'Cem Garras do Tigre', clip: 'Garra da garganta', anim: 'L·Garras', t: 0.3, passos: [['investida', { dano: 0.06 }], ['garras', { dano: 0.22, n: 9, at: 0.2, cor: '#fff3c0' }]] },
  },
  magma: {
    fx: 'brasa', acento: '#3a2420',
    especial: { nome: 'Punho de Erupção', clip: 'Punho de erupção', t: 0.35, passos: [['pilares', { elem: 'magma', n: 1, dano: 0.12 }]] },
    forma: { nome: 'Corpo de Lava', clip: 'Forma Híbrida' },
    fatal: { nome: 'Caldeira Vulcânica', clip: 'Caldeira', t: 0.45, passos: [['chuva', { obj: 'meteoro', n: 7, dano: 0.28 }]] },
  },
  lobo: {
    fx: 'lobo', acento: '#d7dbe8',
    especial: { nome: 'Uivo de Caça', clip: 'Uivo de Caça', t: 0.25, passos: [['investida', { dano: 0.1, garras: true }]] },
    forma: { nome: 'Lobo Alfa', clip: 'Forma Completa' },
    fatal: { nome: 'Caçada Lunar', clip: 'Caçada Lunar', anim: 'L·Rugido', t: 0.35, passos: [['lobisomem', {}], ['investida', { dano: 0.08, at: 0.1 }], ['garras', { dano: 0.18, n: 6, at: 0.35 }]] },
  },
  falcao: {
    fx: 'falcao', acento: '#efd7a4',
    especial: { nome: 'Rajada de Penas', clip: 'Rajada de Penas', t: 0.3, passos: [['projetil', { tipo: 'feather', n: 4, dano: 0.027 }]] },
    forma: { nome: 'Asas do Vento', clip: 'Forma Híbrida · Falcão' },
    fatal: { nome: 'Mergulho do Falcão', clip: 'Despertar · Falcão', t: 0.35, passos: [['mergulho', { dano: 0.27 }]] },
  },
  lunar: {
    fx: 'eclipse', acento: '#e6dcff',
    especial: { nome: 'Foice Crescente', clip: 'Fenda Gêmea', t: 0.3, passos: [['projetil', { tipo: 'lua', n: 2, dano: 0.055 }]] },
    forma: { nome: 'Luar Prateado', clip: 'Forma Híbrida' },
    fatal: { nome: 'Queda da Lua', clip: 'Colapso Orbital', t: 0.45, passos: [['chuva', { obj: 'lua', n: 1, dano: 0.28, alto: 9, tempo: 0.9 }]] },
  },
  ima: {
    fx: 'ima', acento: '#83d2df',
    especial: { nome: 'Tração Polar', clip: 'Tração Polar', t: 0.3, passos: [['ima', { dano: 0.1 }]] },
    forma: { nome: 'Polo Vivo', clip: 'Forma Híbrida' },
    fatal: { nome: 'Órbita de Ferro', clip: 'Órbita de Ferro', t: 0.4, passos: [['ima', { dano: 0.06 }], ['chuva', { obj: 'ferro', n: 6, dano: 0.22, at: 0.35 }]] },
  },
  yeti: {
    fx: 'geada', acento: '#ffffff',
    especial: { nome: 'Bola de Neve Gigante', clip: 'Martelo Sísmico', t: 0.35, passos: [['projetil', { tipo: 'neve', n: 1, dano: 0.11, tam: 1.8, arco: 1.2 }]] },
    forma: { nome: 'Fera das Neves', clip: 'Forma Completa' },
    fatal: { nome: 'Avalanche', clip: 'Inverno Repentino', t: 0.4, passos: [['chuva', { obj: 'gelo', n: 8, dano: 0.24 }], ['prender', { s: 1, at: 0.6 }]] },
  },
  duna: {
    fx: 'duna', acento: '#e9cb86',
    especial: { nome: 'Agulha de Areia', clip: 'Agulha de Areia', t: 0.3, passos: [['projetil', { tipo: 'sand', n: 3, dano: 0.035 }]] },
    forma: { nome: 'Corpo de Areia', clip: 'Forma Híbrida' },
    fatal: { nome: 'Tempestade de Areia', clip: 'Tempestade de Areia', t: 0.35, passos: [['ciclone', { dano: 0.27 }]] },
  },
  mare: {
    fx: 'mare', acento: '#a8f1dd',
    especial: { nome: 'Chicote de Espuma', clip: 'Chicote de Espuma', t: 0.3, passos: [['onda', { elem: 'agua', dano: 0.1, empurra: 0.8 }]] },
    forma: { nome: 'Corpo de Maré', clip: 'Forma Híbrida' },
    fatal: { nome: 'Onda de Arrebentação', clip: 'Onda de Arrebentação', t: 0.35, passos: [['tsunami', { dano: 0.2 }], ['olho', { dano: 0.08, at: 0.6 }]] },
  },
  golem_guardiao: {
    fx: 'impacto', acento: '#8a8070',
    especial: { nome: 'Punho de Pedra', clip: 'Contrachoque', t: 0.3, passos: [['pilares', { elem: 'pedra', n: 1, dano: 0.12 }]] },
    forma: { nome: 'Guardião de Pedra', clip: 'Forma Completa' },
    fatal: { nome: 'Terremoto Ancestral', clip: 'Despertar · impacto', t: 0.4, passos: [['pilares', { elem: 'pedra', n: 5, dano: 0.14 }], ['chuva', { obj: 'pedra', n: 4, dano: 0.12, at: 0.35 }]] },
  },
  impacto: {
    fx: 'impacto', acento: '#f5bb64',
    especial: { nome: 'Ruptura de Pistão', clip: 'Ruptura de Pistão', t: 0.3, passos: [['projetil', { tipo: 'impact', n: 1, dano: 0.11, empurra: 0.6 }]] },
    forma: { nome: 'Motor Cinético', clip: 'Forma Híbrida' },
    fatal: { nome: 'Faixa de Ruptura', clip: 'Despertar · impacto', t: 0.35, passos: [['onda', { elem: 'cinetico', dano: 0.27, empurra: 1.2 }]] },
  },
  brasa: {
    fx: 'brasa', acento: '#ffdd7b',
    especial: { nome: 'Brasa Comprimida', clip: 'Brasa Comprimida', t: 0.3, passos: [['projetil', { tipo: 'fire', n: 1, dano: 0.11 }]] },
    forma: { nome: 'Chama Viva', clip: 'Forma Híbrida' },
    fatal: { nome: 'Forno Ascendente', clip: 'Forno Ascendente', t: 0.4, passos: [['pilares', { elem: 'fogo', n: 3, dano: 0.27 }]] },
  },
  geada: {
    fx: 'geada', acento: '#d4f8ff',
    especial: { nome: 'Estacas de Gelo', clip: 'Estacas de Gelo', t: 0.3, passos: [['onda', { elem: 'gelo', dano: 0.1 }]] },
    forma: { nome: 'Coração Glacial', clip: 'Forma Híbrida' },
    fatal: { nome: 'Inverno Repentino', clip: 'Despertar · geada', t: 0.4, passos: [['pilares', { elem: 'gelo', n: 8, dano: 0.25, anel: true }], ['prender', { s: 1.4, at: 0.1 }]] },
  },
  tormenta: {
    fx: 'tormenta', acento: '#fff6be',
    especial: { nome: 'Arco em Cadeia', clip: 'Arco em Cadeia', t: 0.25, passos: [['raio', { n: 2, dano: 0.1 }]] },
    forma: { nome: 'Corpo Elétrico', clip: 'Forma Híbrida' },
    fatal: { nome: 'Céu Partido', clip: 'Despertar · tormenta', t: 0.35, passos: [['tempestade', { dano: 0.27 }]] },
  },
  cavalo_demonio: {
    fx: 'eclipse', acento: '#d0fbff',
    especial: { nome: 'Galope Fantasma', clip: 'Passo Relâmpago', t: 0.15, passos: [['investida', { dano: 0.1, fantasma: true }]] },
    forma: { nome: 'Cavaleiro do Abismo', clip: 'Forma Completa' },
    fatal: { nome: 'Cavalgada do Abismo', clip: 'Passagem Umbral', t: 0.3, passos: [['portais', { n: 3, dano: 0.27 }]] },
  },
  eclipse: {
    fx: 'eclipse', acento: '#231634',
    especial: { nome: 'Orbe Sombrio', clip: 'Núcleo Sombrio', t: 0.3, passos: [['projetil', { tipo: 'shadow', n: 1, dano: 0.11 }]] },
    forma: { nome: 'Sombra Total', clip: 'Forma Híbrida' },
    fatal: { nome: 'Horizonte Vazio', clip: 'Despertar · eclipse', anim: 'L·Ímã', t: 0.4, passos: [['vortice', { dano: 0.27, n: 5 }]] },
  },
};

export const kitOf = (fruitId) => KITS[fruitId] ?? null;

// animação (fightAnims.js) que acompanha cada poder: escolhida pelo tipo do primeiro passo;
// `anim` no poder troca a escolha
const ANIM_BY_STEP = {
  raio: (p) => (p.ceu ? 'L·Invocar céu' : 'L·Disparo'),
  projetil: (p) => (['feather', 'lua', 'neve', 'sand', 'crystal'].includes(p.tipo) ? 'L·Arremesso' : 'L·Disparo'),
  pilares: () => 'L·Golpe no chão',
  onda: () => 'L·Varredura',
  tsunami: () => 'L·Varredura',
  investida: (p) => (p.garras ? 'L·Garras' : 'L·Estocada'),
  portais: () => 'L·Estocada',
  garras: () => 'L·Garras',
  chuva: () => 'L·Invocar céu',
  tempestade: () => 'L·Invocar céu',
  ima: () => 'L·Ímã',
  mitico: () => 'L·Rugido',
  rugido: () => 'L·Rugido',
  lobisomem: () => 'L·Rugido',
  som: () => 'L·Rugido',
  mergulho: () => 'L·Mergulho',
  ciclone: () => 'L·Giro',
  vortice: () => 'L·Giro',
};
export function animOf(power) {
  if (power.anim) return power.anim;
  const [tipo, p] = power.passos[0];
  return ANIM_BY_STEP[tipo]?.(p) ?? 'L·Disparo';
}

// ---------------------------------------------------------------- execução
// ctx (montado pelo combate): fx, cor, acento, fxId, mult (dano), esc (tamanho), dir (1/-1),
// user/foe (lutadores), hand(), chest(foe?), hit(dano, opções), heal(v), slide(quem, x, dur)
export function runPower(power, ctx) {
  for (const [tipo, p] of power.passos) {
    const go = () => STEP[tipo]?.(ctx, p);
    if (p.at) ctx.fx.later(p.at, go);
    else go();
  }
}

const floorAt = (p) => V(p.x, 0.04, p.z);
const ahead = (ctx, d) => V(ctx.dir * d, 0, 0);

function strikeFx(ctx, at, big = 1) {
  const { fx, cor } = ctx;
  fx.impactBurst(at, V(ctx.dir, 0, 0), cor, 0.8 + big * 0.45);
  fx.sparks(at, cor, Math.round(10 * big), 3.2, { gravity: 3, life: 0.5, size: 0.055 });
}

const STEP = {
  // objetos que voam até o oponente
  projetil(ctx, p) {
    const { fx, cor } = ctx;
    const n = p.n ?? 1;
    for (let i = 0; i < n; i++) {
      fx.later(i * 0.13, () => {
        const from = ctx.hand();
        const dir = V(ctx.dir, 0, 0);
        const off = V(0, (i - (n - 1) / 2) * 0.22, (i - (n - 1) / 2) * 0.12);
        let obj;
        let kind = null;
        const tam = (p.tam ?? 1) * ctx.esc;
        if (['fire', 'crystal', 'feather', 'sand', 'shadow', 'impact'].includes(p.tipo)) {
          obj = fx.lib.projectile(from, dir, p.cor2 ?? cor, p.tipo);
          obj.scale.setScalar(1.6 * tam);
          kind = p.tipo;
          if (p.cor2) obj.add(fx.lib.sprite(p.cor2, 1.4, 0.6));
        } else if (p.tipo === 'lua') obj = fx.crescent(cor, 0.55 * tam);
        else if (p.tipo === 'neve') obj = fx.orb('#e8fbff', 0.32 * tam, cor);
        else obj = fx.orb(cor, 0.3 * tam, ctx.acento);
        fx.myth(ctx.fxId, 'skill', from, dir, 1);
        fx.lib.flash(from, cor, 1.2, 0.2);
        fx.fly(obj, from.clone().add(off), () => ctx.chest().add(off.clone().multiplyScalar(0.4)), {
          speed: 11, arc: p.arco ?? 0, kind, trailColor: kind ? null : cor,
          onHit: (pos) => {
            if (kind) fx.lib.hit(pos, cor, kind, dir);
            else if (p.tipo === 'neve') {
              fx.lib.ice(floorAt(pos), 0.9, 0.9, 0.5, 3);
              fx.lib.snow(pos, 1.2, 16);
            } else fx.lib.impact(pos, cor, 0.9, 0.4);
            strikeFx(ctx, pos, tam * 0.8);
            ctx.hit(p.dano, { empurra: p.empurra ?? 0.25 });
          },
        });
      });
    }
  },

  // raios: da mão até o oponente, ou do céu
  raio(ctx, p) {
    const { fx, cor } = ctx;
    for (let i = 0; i < (p.n ?? 1); i++) {
      fx.later(i * 0.16, () => {
        const to = ctx.chest();
        const from = p.ceu ? to.clone().add(V((Math.random() - 0.5) * 1.5, 7, 0)) : ctx.hand();
        fx.lib.lightning(from, to, cor, 0.32);
        fx.lib.lightning(from, to.clone().add(V(0, -0.3, 0.1)), '#ffffff', 0.22);
        fx.lib.pulse(floorAt(to), cor, 1.2, 0.35);
        strikeFx(ctx, to, 0.9);
        fx.shake(0.06, 0.12);
        ctx.hit(p.dano / (p.n ?? 1), { empurra: 0.1, leve: i < (p.n ?? 1) - 1 });
      });
    }
  },

  // pilares que saem do chão embaixo/em volta do oponente
  pilares(ctx, p) {
    const { fx, cor } = ctx;
    const base = floorAt(ctx.chest());
    const n = p.n ?? 1;
    const spots = [];
    for (let i = 0; i < n; i++) {
      if (p.anel && n > 1) {
        const a = (i / n) * Math.PI * 2;
        spots.push(base.clone().add(V(Math.cos(a) * 1.1, 0, Math.sin(a) * 0.8)));
      } else spots.push(base.clone().add(V((i - (n - 1) / 2) * 1.0 * ctx.dir, 0, (i % 2 ? -0.5 : 0.3) * (n > 1))));
    }
    for (const s of spots) fx.lib.groundMark(s, cor, 0.7, 0.4);
    fx.later(0.28, () => {
      spots.forEach((s, i) => {
        fx.later(i * 0.05, () => {
          if (p.elem === 'fogo') fx.lib.fire(s, 0.8 * ctx.esc, 3 * ctx.esc, 1, p.cor ?? cor);
          else if (p.elem === 'gelo') fx.lib.ice(s, 1.9 * ctx.esc, 1.3, 0.45, 3);
          else if (p.elem === 'cristal') fx.lib.prism(s, 2.1 * ctx.esc, 0.9);
          else if (p.elem === 'pedra') fx.pillar(s, '#857b6c', { height: 2.6 * ctx.esc, width: 0.75, accent: '#5f7a45' });
          else if (p.elem === 'magma') {
            fx.pillar(s, '#3a2420', { height: 2.8 * ctx.esc, width: 0.85, accent: '#ff7a1e' });
            fx.lib.fire(s, 0.7, 2.6 * ctx.esc, 0.9, '#ff7a1e');
          }
          fx.lib.impact(s, cor, 1, 0.45);
          fx.sparks(s.clone().add(V(0, 0.4, 0)), cor, 10, 4, { gravity: 6, size: 0.06 });
        });
      });
      fx.shake(0.1, 0.2);
      fx.groundRing(base, cor, 2.2, 0.5);
      fx.dust(base, 7, 1.3);
      strikeFx(ctx, ctx.chest(), 1.2);
      ctx.hit(p.dano, { empurra: 0.15, lanca: 1 });
    });
  },

  // onda pelo chão até o oponente
  onda(ctx, p) {
    const { fx, cor } = ctx;
    const start = floorAt(ctx.user.root.position).add(ahead(ctx, 0.5));
    const dir = V(ctx.dir, 0, 0);
    const len = Math.abs(ctx.foe.root.position.x - start.x) + 0.6;
    const along = (t) => start.clone().addScaledVector(dir, t);
    const steps = Math.max(3, Math.round(len / 0.7));
    if (p.mitico) fx.myth(ctx.fxId, 'skill', start.clone().add(V(0, 1.4, 0)), dir, 3);
    if (p.elem === 'agua') fx.lib.wave(start, dir, len, 2.2, 0.7);
    else if (p.elem === 'som') fx.lib.resonance(start, len, 0.55, dir, 1.4);
    else if (p.elem === 'cinetico') fx.lib.kineticLane(start, dir, len, 0.7, 0.8, false);
    for (let i = 1; i <= steps; i++) {
      fx.later(i * 0.06, () => {
        const at = along((len * i) / steps);
        if (p.elem === 'gelo') fx.lib.ice(at, 0.9 + (i % 3) * 0.35, 1.1, 0.4, 2);
        else if (p.elem === 'fogo') fx.lib.fire(at, 0.45, 1.7, 0.6, p.cor ?? cor);
        else if (p.elem === 'cinetico') fx.lib.kineticBurst(at.clone().add(V(0, 0.5, 0)), dir, 0.6, 0.3, false);
        else fx.sparks(at.clone().add(V(0, 0.3, 0)), cor, 4, 2, { gravity: 3, size: 0.05 });
      });
    }
    fx.later(steps * 0.06, () => {
      strikeFx(ctx, ctx.chest(), 1);
      ctx.hit(p.dano, { empurra: p.empurra ?? 0.35 });
    });
  },

  // avança até o oponente e acerta
  investida(ctx, p) {
    const { fx, cor } = ctx;
    const from = ctx.user.root.position.clone();
    const toX = ctx.foe.root.position.x - ctx.dir * 1.35;
    const dir = V(ctx.dir, 0, 0);
    fx.myth(ctx.fxId, 'dash', from.clone().add(V(0, 1.3, 0)), dir);
    if (p.fantasma) fx.lib.portal(floorAt(from), cor, 1, 0.5, Math.PI / 2);
    fx.dust(floorAt(from), 5, 1, dir);
    fx.trail(ctx.user.sockets.punho_D ?? ctx.user.bones.mao_D, cor, { life: 0.3, width: 0.2 });
    ctx.slide(ctx.user, toX, 0.16, (pos) => {
      fx.sparks(pos.clone().add(V(0, 0.9 + Math.random() * 0.6, 0)), p.fantasma ? cor : ctx.acento, 3, 0.8, { gravity: 0, life: 0.4, size: 0.06 });
      if (p.raio) fx.sparks(pos.clone().add(V(0, 1.2, 0)), '#fff6be', 2, 2, { gravity: 0, life: 0.25, size: 0.04 });
    });
    if (p.raio) fx.lib.lightning(from.clone().add(V(0, 1.2, 0)), V(toX, 1.2, 0), '#fff6be', 0.25);
    fx.later(0.17, () => {
      const at = ctx.chest();
      if (p.garras) {
        const hand = at.clone().add(V(-ctx.dir * 0.6, 0.3, 0));
        fx.lib.talons(hand, at.clone().add(V(ctx.dir * 0.6, -0.4, 0)), 1, !!p.presa);
        fx.later(0.08, () => fx.lib.talons(hand.clone().add(V(0, -0.4, 0)), at.clone().add(V(ctx.dir * 0.6, 0.3, 0)), -1, !!p.presa));
      }
      if (p.fantasma) fx.lib.portal(floorAt(at), cor, 1, 0.5, Math.PI / 2);
      fx.myth(ctx.fxId, 'hit', at, dir, 1);
      strikeFx(ctx, at, 1.1);
      fx.shake(0.07, 0.14);
      ctx.hit(p.dano, { empurra: 0.45 });
    });
  },

  // rajada de garras no oponente
  garras(ctx, p) {
    const { fx } = ctx;
    const n = p.n ?? 5;
    for (let i = 0; i < n; i++) {
      fx.later(i * 0.08, () => {
        const at = ctx.chest();
        const a = Math.random() * Math.PI * 2;
        const off = V(Math.cos(a) * 0.7, Math.sin(a) * 0.7, 0.2);
        fx.lib.talons(at.clone().add(off), at.clone().sub(off), i % 2 ? 1 : -1, ctx.fxId === 'besta');
        fx.sparks(at, p.cor ?? ctx.cor, 6, 3, { gravity: 2, size: 0.05 });
        if (i === n - 1) {
          strikeFx(ctx, at, 1.4);
          fx.shake(0.12, 0.2);
        }
        ctx.hit(p.dano / n, { empurra: i === n - 1 ? 0.6 : 0.04, leve: i < n - 1 });
      });
    }
  },

  // objetos caindo do céu em volta do oponente
  chuva(ctx, p) {
    const { fx, cor } = ctx;
    const n = p.n ?? 5;
    for (let i = 0; i < n; i++) {
      fx.later(i * (p.n === 1 ? 0 : 0.12), () => {
        const center = floorAt(ctx.chest());
        const at = n === 1 ? center : center.clone().add(V((Math.random() - 0.5) * 2.2, 0, (Math.random() - 0.5) * 1.2));
        let obj;
        let trail = cor;
        if (p.obj === 'meteoro') obj = fx.rock('#3a2420', 0.55, '#ff7a1e');
        else if (p.obj === 'gelo') {
          obj = fx.rock('#bff2ff', 0.55, '#ffffff');
          trail = '#e8fbff';
        } else if (p.obj === 'pedra') obj = fx.rock('#857b6c', 0.7, '#5f7a45');
        else if (p.obj === 'ferro') {
          obj = fx.rock('#5b6478', 0.45, '#83d2df');
          trail = '#83d2df';
        } else if (p.obj === 'lua') obj = fx.orb('#e6dcff', 1.3, '#ffffff');
        else obj = fx.orb(p.cor ?? cor, 0.35, '#ffffff');
        if (p.obj === 'chama') trail = p.cor ?? cor;
        fx.drop(obj, at.clone().add(V(0, p.obj === 'lua' ? 1.2 : 0.3, 0)), {
          height: p.alto ?? 7, time: p.tempo ?? 0.5, drift: -ctx.dir * 1.5, trailColor: trail,
          onHit: (pos) => {
            const g = floorAt(pos);
            if (p.obj === 'meteoro') {
              fx.lib.fire(g, 0.6, 1.8, 0.8, '#ff7a1e');
              fx.lib.cracks(g, '#ff9b48', 1, 0.9);
            } else if (p.obj === 'gelo') fx.lib.ice(g, 1.2, 1, 0.5, 3);
            else if (p.obj === 'chama') fx.lib.fire(g, 0.6, 2, 0.8, p.cor ?? cor);
            else if (p.obj === 'lua') {
              fx.lib.vortex(g, 2.2, 1.1, cor);
              fx.lib.pulse(g, cor, 3.2, 0.7);
              fx.screenFlash('#e6dcff', 0.65);
              fx.shake(0.3, 0.45);
            } else fx.lib.cracks(g, cor, 1, 0.8);
            fx.lib.impact(g, cor, p.obj === 'lua' ? 2.5 : 1, 0.5);
            fx.sparks(g.clone().add(V(0, 0.3, 0)), trail, 12, 4, { gravity: 6, size: 0.06 });
            fx.shake(0.08, 0.12);
            const near = Math.abs(g.x - ctx.foe.root.position.x) < (p.obj === 'lua' ? 2.5 : 1.3);
            if (near) ctx.hit(p.dano / n, { empurra: 0.1, leve: i < n - 1, lanca: i === n - 1 ? 1 : 0 });
          },
        });
      });
    }
  },

  // puxa o oponente com linhas magnéticas e acerta
  ima(ctx, p) {
    const { fx, cor } = ctx;
    const hand = ctx.hand();
    const to = ctx.chest();
    fx.lib.magnet(hand, to, 0.45, false);
    fx.lib.magnet(hand.clone().add(V(0, -0.3, 0)), to.clone().add(V(0, 0.3, 0)), 0.45, false);
    fx.lib.pulse(floorAt(to), cor, 1.2, 0.4);
    ctx.slide(ctx.foe, ctx.user.root.position.x + ctx.dir * 1.1, 0.3);
    fx.later(0.3, () => {
      strikeFx(ctx, ctx.chest(), 1);
      ctx.hit(p.dano, { empurra: 0.5 });
    });
  },

  // marca mítica grande (Fênix, Besta, Dragões)
  mitico(ctx, p) {
    const { fx, cor } = ctx;
    const at = ctx.chest();
    fx.myth(ctx.fxId, 'skill', ctx.user.root.position.clone().add(V(0, 1.3, 0)), V(ctx.dir, 0, 0), 4);
    fx.myth(ctx.fxId, 'awake', at, V(ctx.dir, 0, 0));
    fx.lib.pulse(floorAt(at), cor, 2.4, 0.6);
    strikeFx(ctx, at, 1.4);
    ctx.hit(p.dano, { empurra: 0.2 });
  },

  rugido(ctx, p) {
    const { fx, cor } = ctx;
    const from = ctx.user.root.position.clone().add(V(ctx.dir * 0.5, 1.5, 0));
    fx.myth('besta', 'transform', from, V(ctx.dir, 0, 0));
    for (let i = 0; i < 3; i++) fx.later(i * 0.1, () => fx.lib.pulse(from.clone().add(V(ctx.dir * (0.6 + i * 0.7), 0, 0)), cor, 0.8 + i * 0.5, 0.45, true));
    fx.shake(0.2, 0.5);
    fx.later(0.25, () => {
      strikeFx(ctx, ctx.chest(), 1.2);
      ctx.hit(p.dano, { empurra: 0.6 });
    });
  },

  lobisomem(ctx) {
    ctx.fx.lib.wolfChange(floorAt(ctx.user.root.position), 2.8);
  },

  // ondas de som em sequência (Eco)
  som(ctx, p) {
    const { fx } = ctx;
    const n = p.n ?? 3;
    for (let i = 0; i < n; i++) {
      fx.later(i * 0.18, () => {
        const at = floorAt(ctx.chest());
        fx.lib.resonance(at, 1.2 + i * 0.5, 0.5);
        fx.lib.echoAnswer(ctx.chest(), V(-ctx.dir, 0, 0), 0.8 + i * 0.2);
        fx.shake(0.05, 0.1);
        ctx.hit(p.dano / n, { leve: i < n - 1, empurra: 0.1 });
      });
    }
  },

  // sobe e cai em cima do oponente (Falcão)
  mergulho(ctx, p) {
    const { fx, cor } = ctx;
    const u = ctx.user.root.position;
    fx.lib.feathers(u.clone().add(V(0, 1.2, 0)), V(0, 1, 0), 1.4);
    ctx.lift(ctx.user, 3.2, 0.3);
    fx.later(0.35, () => {
      ctx.slide(ctx.user, ctx.foe.root.position.x - ctx.dir * 0.7, 0.18);
      ctx.lift(ctx.user, 0, 0.18);
      fx.later(0.18, () => {
        const at = ctx.chest();
        fx.dust(floorAt(at), 8, 1.4);
        fx.groundRing(floorAt(at), cor, 2.4, 0.5);
        fx.lib.feathers(at, V(ctx.dir, 0.6, 0), 1.6);
        fx.lib.impact(floorAt(at), cor, 2, 0.6);
        fx.lib.pulse(floorAt(at), cor, 2.4, 0.5);
        strikeFx(ctx, at, 1.6);
        fx.shake(0.22, 0.3);
        ctx.hit(p.dano, { empurra: 0.8, lanca: 1 });
      });
    });
  },

  // furacão de areia no oponente
  ciclone(ctx, p) {
    const { fx } = ctx;
    const at = floorAt(ctx.chest());
    const spec = fx.spec('duna', 2, 0.42);
    if (spec) fx.lib.sandCyclone(at, { ...spec, life: 1.8 });
    fx.lib.sand(at, 1.6, 1.2);
    for (let i = 0; i < 5; i++) {
      fx.later(0.2 + i * 0.25, () => {
        fx.sparks(ctx.chest(), '#e4bb84', 8, 3, { gravity: 1, size: 0.05 });
        ctx.hit(p.dano / 5, { leve: i < 4, empurra: i === 4 ? 0.7 : 0, lanca: i === 4 ? 1 : 0 });
      });
    }
    ctx.lift(ctx.foe, 1.2, 0.5);
    fx.later(1.3, () => ctx.lift(ctx.foe, 0, 0.25));
  },

  // nuvem de tempestade e raios
  tempestade(ctx, p) {
    const { fx, cor } = ctx;
    const at = floorAt(ctx.chest());
    const spec = fx.spec('tormenta', 2, 0.5);
    if (spec) fx.lib.stormCanopy(at, { ...spec, life: 1.9, strikes: [0, 1, 2].map((i) => ({ point: at.clone(), radius: 1.6, at: 0.5 + i * 0.35 })) });
    for (let i = 0; i < 3; i++) {
      fx.later(0.5 + i * 0.35, () => {
        const to = ctx.chest();
        fx.lib.lightning(to.clone().add(V(0, 6, 0)), to, cor, 0.35);
        fx.lib.lightning(to.clone().add(V(0.4, 6, 0)), to.clone().add(V(0, -0.8, 0)), '#ffffff', 0.25);
        fx.screenFlash('#fff6be', 0.4);
        strikeFx(ctx, to, 1.2);
        fx.shake(0.14, 0.18);
        ctx.hit(p.dano / 3, { leve: i < 2, empurra: 0.2 });
      });
    }
  },

  // onda gigante (Maré)
  tsunami(ctx, p) {
    const { fx } = ctx;
    const start = floorAt(ctx.user.root.position).add(ahead(ctx, -0.6));
    const dir = V(ctx.dir, 0, 0);
    const base = fx.spec('mare', 0, 0.6);
    const len = Math.abs(ctx.foe.root.position.x - start.x) + 1.4;
    if (base) fx.lib.grandWave(start, dir, { ...base, range: len, width: 3 });
    else fx.lib.wave(start, dir, len, 3, 0.9);
    fx.later(0.45, () => {
      strikeFx(ctx, ctx.chest(), 1.4);
      fx.shake(0.18, 0.3);
      ctx.hit(p.dano, { empurra: 1.1, lanca: 1 });
    });
  },

  olho(ctx, p) {
    const { fx } = ctx;
    const at = floorAt(ctx.chest());
    const spec = fx.spec('mare', 2, 0.4);
    if (spec) fx.lib.tidalEye(at, { ...spec, life: 1.4 });
    else fx.lib.whirlpool(at, 1.6, 1.4);
    fx.later(0.5, () => ctx.hit(p.dano, { empurra: 0.2 }));
  },

  // vórtice que puxa e acerta várias vezes (Eclipse)
  vortice(ctx, p) {
    const { fx, cor } = ctx;
    const at = floorAt(ctx.chest());
    fx.lib.vortex(at, 1.8, 1.8, cor);
    fx.lib.portal(at, cor, 1.4, 1.6, Math.PI / 2);
    fx.screenFlash('#1a0a2a', 0.55);
    const n = p.n ?? 4;
    for (let i = 0; i < n; i++) {
      fx.later(0.25 + i * 0.25, () => {
        fx.sparks(ctx.chest(), cor, 10, 2.5, { gravity: 0, size: 0.06 });
        fx.lib.pulse(at, cor, 1.4 + i * 0.3, 0.35);
        fx.shake(0.06, 0.1);
        ctx.hit(p.dano / n, { leve: i < n - 1, empurra: i === n - 1 ? 0.8 : 0 });
      });
    }
  },

  // atravessa o oponente várias vezes por portais (Cavalo Demônio)
  portais(ctx, p) {
    const { fx, cor } = ctx;
    const n = p.n ?? 3;
    const startX = ctx.user.root.position.x;
    for (let i = 0; i < n; i++) {
      fx.later(i * 0.3, () => {
        const fx0 = ctx.foe.root.position.x;
        const side = i % 2 === 0 ? 1 : -1;
        const toX = fx0 + ctx.dir * side * 1.1;
        fx.lib.portal(floorAt(ctx.user.root.position), cor, 1.1, 0.5, Math.PI / 2);
        ctx.slide(ctx.user, toX, 0.14, (pos) => fx.sparks(pos.clone().add(V(0, 1, 0)), cor, 3, 1, { gravity: 0, life: 0.4, size: 0.07 }));
        fx.later(0.08, () => {
          strikeFx(ctx, ctx.chest(), 1.1);
          ctx.hit(p.dano / n, { leve: i < n - 1, empurra: i === n - 1 ? 0.6 : 0 });
        });
      });
    }
    fx.later(n * 0.3 + 0.1, () => {
      fx.lib.portal(floorAt(ctx.user.root.position), cor, 1.1, 0.5, Math.PI / 2);
      ctx.slide(ctx.user, startX, 0.2);
    });
  },

  // prende o oponente (gelo, cristal, som): não age por um tempo
  prender(ctx, p) {
    ctx.stun(p.s ?? 1);
  },

  cura(ctx, p) {
    const { fx, cor } = ctx;
    const at = ctx.user.root.position.clone();
    fx.lib.fire(floorAt(at), 0.6, 2.4, 1, cor);
    fx.sparks(at.clone().add(V(0, 1, 0)), '#fff8bd', 24, 2.5, { gravity: -2, life: 1, size: 0.06 });
    ctx.heal(p.v ?? 0.1);
  },
};
