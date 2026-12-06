// Recursos do Guia Mestre V5.2 (seção A3), com os números das fichas V1/V2:
//   Vigor  — a Energia do jogo: 100 (+Vitalidade), recupera 12/s depois de 0,8 s sem gastar.
//   Fúria  — 0 a 100. +3 por golpe físico que acerta, +2 ao apanhar, +4 na aparada;
//            no máximo 12 por segundo. Paga as formas (híbrida 50, completa 100) e o golpe fatal (75).
//            Fora de combate, depois de 10 s, esvazia devagar (mundo aberto).
//   Poder  — 0 a 100. +5 por especial confirmado (uma vez por execução), +2 por combo concluído,
//            +3 na aparada; no máximo 15 por segundo; não sobe durante o despertar.
//   Despertar — a qualquer momento, sem custo; temporário (20 s), +10% de dano dos especiais.
//   Formas — híbrida precisa de 50 de Fúria, completa de 100 (gastos ao ativar); sem tempo
//            limite: só saem ao tocar Transformar de novo. Transição de 39 ticks cancelada se apanhar.

export const VIGOR = { regen: 12, delay: 0.8 };
export const FURY = { max: 100, hit: 3, hurt: 2, parry: 4, cap: 12, calm: 10, drain: 4 };
export const POWER = { max: 100, special: 5, combo: 2, parry: 3, cap: 15 };
export const AWAKEN_GUIDE = { cost: 0, time: 20, damage: 1.1 };
export const FORM_GUIDE = {
  hibrida: { cost: 50, time: 0 }, // time 0 = sem limite
  completa: { cost: 100, time: 0 },
  transition: 39, // ticks
};
export const FATAL = { cost: 75, hp: 0.15 };

export class GuideResources {
  constructor() {
    this.fury = 0;
    this.power = 0;
    // orçamento por segundo (balde que enche no ritmo do teto)
    this.furyBudget = FURY.cap;
    this.powerBudget = POWER.cap;
    this.calm = 99; // segundos sem combate
  }

  addFury(n) {
    const g = Math.max(0, Math.min(n, this.furyBudget, FURY.max - this.fury));
    this.fury += g;
    this.furyBudget -= g;
    this.calm = 0;
    return g;
  }

  // awakened: durante o despertar o Poder não sobe
  addPower(n, awakened = false) {
    if (awakened) return 0;
    const g = Math.max(0, Math.min(n, this.powerBudget, POWER.max - this.power));
    this.power += g;
    this.powerBudget -= g;
    this.calm = 0;
    return g;
  }

  spendFury(n) {
    if (this.fury < n) return false;
    this.fury -= n;
    return true;
  }

  spendPower(n) {
    if (this.power < n) return false;
    this.power -= n;
    return true;
  }

  // eventos de combate
  onPhysicalHit() {
    this.addFury(FURY.hit);
  }

  onHurt() {
    this.addFury(FURY.hurt);
  }

  onParry(awakened) {
    this.addFury(FURY.parry);
    this.addPower(POWER.parry, awakened);
  }

  onSpecialConfirmed(awakened) {
    this.addPower(POWER.special, awakened);
  }

  onComboDone(awakened) {
    this.addPower(POWER.combo, awakened);
  }

  update(dt, inCombat) {
    this.furyBudget = Math.min(FURY.cap, this.furyBudget + FURY.cap * dt);
    this.powerBudget = Math.min(POWER.cap, this.powerBudget + POWER.cap * dt);
    this.calm = inCombat ? 0 : this.calm + dt;
    if (this.calm > FURY.calm) this.fury = Math.max(0, this.fury - FURY.drain * dt);
  }

  reset() {
    this.fury = 0;
    this.power = 0;
  }
}
