// Leitor de comandos do Guia Mestre V5.2 (seção A2), adaptado ao mundo aberto.
// Roda no passo fixo de 60 Hz. Cada aperto de Especial vira um dos 7 comandos:
//   ar       — no ar (pulando, caindo ou planando)
//   cima     — Pular apertado até 4 ticks antes do Especial (o pulo é cancelado)
//   baixo    — Agachar segurado
//   frente / tras — direcional para o alvo (ou contra ele); sem alvo, relativo à câmera.
//                   Zona morta 0,25 com histerese de 0,05.
//   neutro   — toque sem direção; segurar 27 ticks sem direção = segurar
// O comando fica guardado por 7 ticks (buffer) enquanto o personagem não pode agir.

export const CMD = { DEAD: 0.25, HYST: 0.05, BUFFER: 7, HOLD: 27, UP_WINDOW: 4 };
export const COMMANDS = ['neutro', 'frente', 'tras', 'cima', 'baixo', 'segurar', 'ar'];

// direção do analógico no mundo (mesma conta do controle do personagem)
export function worldMove(inp) {
  const fx = Math.sin(inp.camYaw);
  const fz = Math.cos(inp.camYaw);
  return { x: fx * inp.moveY - fz * inp.moveX, z: fz * inp.moveY + fx * inp.moveX };
}

export class CommandReader {
  constructor() {
    this.tick = 0;
    this.jumpAt = -99;
    this.side = 0; // -1 trás, 0 neutro, 1 frente (com histerese)
    this.hold = null; // { t } segurando Especial sem direção
    this.buffer = null; // { cmd, ttl }
  }

  // eixo frente/trás: ref = direção do alvo (x, z normalizado) ou null (usa a câmera)
  axis(inp, ref) {
    const len = Math.hypot(inp.moveX, inp.moveY);
    if (len < 0.01) return 0;
    if (!ref) return inp.moveY;
    const m = worldMove(inp);
    return m.x * ref.x + m.z * ref.z;
  }

  updateSide(a) {
    const enter = CMD.DEAD;
    const leave = CMD.DEAD - CMD.HYST;
    if (this.side === 0) this.side = a >= enter ? 1 : a <= -enter ? -1 : 0;
    else if (this.side === 1 && a < leave) this.side = a <= -enter ? -1 : 0;
    else if (this.side === -1 && a > -leave) this.side = a >= enter ? 1 : 0;
    return this.side;
  }

  // Um passo. ctx: { ref, airborne }. Devolve { cmd, cancelJump } quando um comando sai.
  step(inp, ctx) {
    this.tick += 1;
    if (inp.jumpPressed) this.jumpAt = this.tick;
    const side = this.updateSide(this.axis(inp, ctx.ref));
    let out = null;
    if (inp.specialPressed) {
      this.hold = null;
      if (this.tick - this.jumpAt <= CMD.UP_WINDOW) out = { cmd: 'cima', cancelJump: true };
      else if (ctx.airborne) out = { cmd: 'ar' };
      else if (inp.crouch) out = { cmd: 'baixo' };
      else if (side > 0) out = { cmd: 'frente' };
      else if (side < 0) out = { cmd: 'tras' };
      else if (inp.specialHeld) this.hold = { t: 0 };
      else out = { cmd: 'neutro' }; // toque mais curto que um passo
    } else if (this.hold) {
      this.hold.t += 1;
      if (!inp.specialHeld) {
        this.hold = null;
        out = { cmd: 'neutro' };
      } else if (this.hold.t >= CMD.HOLD) {
        this.hold = null;
        out = { cmd: 'segurar' };
      }
    }
    if (out) this.buffer = { ...out, ttl: CMD.BUFFER };
    return out;
  }

  // comando guardado ainda válido (o chamador limpa com consumeBuffer quando usar)
  peek() {
    return this.buffer;
  }

  consumeBuffer() {
    this.buffer = null;
  }

  // fim do passo: o buffer envelhece
  age() {
    if (!this.buffer) return;
    this.buffer.ttl -= 1;
    if (this.buffer.ttl <= 0) this.buffer = null;
  }

  get holding() {
    return !!this.hold;
  }

  reset() {
    this.hold = null;
    this.buffer = null;
    this.side = 0;
  }
}

// Leitor do botão Transformar: toque = 'toque' (despertar, ou volta à humana se transformado);
// trás + toque = 'forma'; segurar 27 ticks = 'segurar' (despertar a qualquer momento).
export class TransformReader {
  constructor() {
    this.hold = null;
  }

  // dir: -1 trás, 0/1 resto. Devolve 'toque' | 'forma' | 'segurar' | null
  step(pressed, held, dir) {
    if (pressed) {
      if (dir < 0) {
        this.hold = null;
        return 'forma';
      }
      if (!held) return 'toque';
      this.hold = { t: 0 };
      return null;
    }
    if (!this.hold) return null;
    this.hold.t += 1;
    if (!held) {
      this.hold = null;
      return 'toque';
    }
    if (this.hold.t >= CMD.HOLD) {
      this.hold = null;
      return 'segurar';
    }
    return null;
  }
}
