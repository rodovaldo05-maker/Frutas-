// Pele em pixel art do corpo base do jogo de luta. Cada face de cada bloco recebe uma textura
// pintada aqui (64 pixels por unidade, filtro "nearest"): tom de pele com granulado, borda mais
// escura, músculos, rosto em estilo anime, short e punhos. Tudo é desenhado por código, então
// tom de pele, cabelo, olhos e roupa trocam sem arquivos de imagem.

import { mulberry32 } from '../core/math.js';

export const PX = 64;
const GRAIN = 0.012; // granulado leve: pele lisa como na folha de referência

export function rgb(hex) {
  const n = parseInt(String(hex).replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

// Quadro de pixels com granulado determinístico (mesma semente, mesma textura).
export class Pixels {
  constructor(w, h, seed = 1) {
    this.w = Math.max(1, w);
    this.h = Math.max(1, h);
    this.data = new Uint8ClampedArray(this.w * this.h * 4);
    this.rand = mulberry32(seed >>> 0);
  }
  inside(x, y) {
    return x >= 0 && y >= 0 && x < this.w && y < this.h;
  }
  set(x, y, c, a = 1) {
    x = Math.round(x);
    y = Math.round(y);
    if (!this.inside(x, y)) return;
    const i = (y * this.w + x) * 4;
    const d = this.data;
    d[i] = d[i] * (1 - a) + c[0] * a;
    d[i + 1] = d[i + 1] * (1 - a) + c[1] * a;
    d[i + 2] = d[i + 2] * (1 - a) + c[2] * a;
    d[i + 3] = 255;
  }
  get(x, y) {
    const i = (Math.round(y) * this.w + Math.round(x)) * 4;
    return [this.data[i], this.data[i + 1], this.data[i + 2]];
  }
  fill(c, grain = 0.035) {
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) this.set(x, y, mul(c, 1 + (this.rand() - 0.5) * 2 * grain));
  }
  rect(x, y, w, h, c, grain = 0.02) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.set(i, j, mul(c, 1 + (this.rand() - 0.5) * 2 * grain));
  }
  shade(x, y, k) {
    if (!this.inside(Math.round(x), Math.round(y))) return;
    this.set(x, y, mul(this.get(x, y), k));
  }
  shadeRect(x, y, w, h, k) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.shade(i, j, k);
  }
  // borda de 1 pixel mais escura: dá o recorte de bloco
  rim(k = 0.84) {
    if (this.noRim) return;
    for (let x = 0; x < this.w; x++) {
      this.shade(x, 0, k);
      this.shade(x, this.h - 1, k);
    }
    for (let y = 1; y < this.h - 1; y++) {
      this.shade(0, y, k);
      this.shade(this.w - 1, y, k);
    }
  }
  // gradiente vertical (luz de cima): k0 no topo, k1 embaixo
  gradient(k0, k1) {
    for (let y = 0; y < this.h; y++) {
      const k = k0 + (k1 - k0) * (this.h > 1 ? y / (this.h - 1) : 0);
      for (let x = 0; x < this.w; x++) this.shade(x, y, k);
    }
  }
  toCanvas(doc = globalThis.document) {
    const c = doc.createElement('canvas');
    c.width = this.w;
    c.height = this.h;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(this.w, this.h);
    img.data.set(this.data);
    ctx.putImageData(img, 0, 0);
    return c;
  }
}

// ---------------------------------------------------------------- pintores
// Cada pintor recebe (p: Pixels, k: { skin, hair, eyes, cloth, trim, front, expr }) já preenchido
// com o tom base da peça. `front` diz em que lado da textura fica a frente do corpo (faces laterais).

const SKIN_DARK = 0.8;
const ink = [30, 22, 34];

const P = {
  pele(p) {
    p.rim();
  },

  // peitoral: linha central, sombra embaixo de cada peito (curva), clavículas claras
  peitoFrente(p, k) {
    const { w, h } = p;
    const cx = (w - 1) / 2;
    for (let x = 0; x < w; x++) {
      const t = Math.abs(x - cx) / (w / 2);
      const yb = Math.round(h - 4 - 3.2 * t * t);
      if (t < 0.86) {
        p.shade(x, yb, 0.7);
        p.shade(x, yb + 1, 0.82);
        p.shade(x, yb - 1, 1.08);
        p.shade(x, yb - 2, 1.05);
      }
    }
    for (let y = 2; y < h - 3; y++) {
      p.shade(Math.floor(cx), y, 0.8);
      p.shade(Math.ceil(cx), y, 0.88);
    }
    for (let x = 3; x < w - 3; x++) if (Math.abs(x - cx) > 3) p.shade(x, 2 + Math.round(Math.abs(x - cx) / w * 2), 1.1);
    // músculo do peito mais claro no meio de cada lado
    for (const s of [-1, 1]) p.shadeRect(Math.round(cx + s * w * 0.25 - 3), Math.round(h * 0.35), 6, 3, 1.05);
    p.rim();
    p.shadeRect(0, h - 1, w, 1, 0.85);
  },
  peitoCostas(p) {
    const { w, h } = p;
    const cx = Math.floor(w / 2);
    for (let y = 1; y < h - 1; y++) p.shade(cx, y, 0.86);
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) p.shade(cx + s * (5 + i), Math.round(h * 0.45) + i, 0.82);
    p.rim();
  },
  // abdômen: tanquinho 2×3, oblíquos, umbigo
  abdomeFrente(p) {
    const { w, h } = p;
    const cx = (w - 1) / 2;
    const half = Math.round(w * 0.24);
    const rows = [0, Math.round(h * 0.33), Math.round(h * 0.64)];
    for (let y = 0; y < h - 2; y++) {
      p.shade(Math.floor(cx), y, 0.76);
      p.shade(Math.ceil(cx), y, 0.86);
      p.shade(Math.round(cx - half - 1), y, 0.78);
      p.shade(Math.round(cx + half + 1), y, 0.78);
    }
    for (const r of rows) {
      for (let x = Math.round(cx - half); x <= Math.round(cx + half); x++) {
        if (r > 0) p.shade(x, r, 0.76);
        p.shade(x, r + 1, 1.08);
      }
    }
    // destaque em cada gomo
    for (const r of rows) for (const s of [-1, 1]) p.shadeRect(Math.round(cx + s * half * 0.5) - 1, r + 2, 3, 2, 1.06);
    // oblíquos
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) p.shade(Math.round(cx + s * (half + 3 + i * 0.6)), h - 3 - i * 2, 0.84);
    p.shade(Math.round(cx), h - 3, 0.6);
    p.shade(Math.round(cx), h - 2, 0.75);
    p.rim();
  },
  abdomeCostas(p) {
    const cx = Math.floor(p.w / 2);
    for (let y = 0; y < p.h; y++) p.shade(cx, y, 0.86);
    p.rim();
  },
  abdomeLado(p) {
    for (let i = 0; i < p.h; i += 4) for (let x = 2; x < p.w - 2; x++) p.shade(x, i + ((x >> 2) % 2), 0.9);
    p.rim();
  },

  // ---------------------------------------------------------------- cabeça
  rosto(p, k) {
    drawFace(p, k);
  },
  cabecaLado(p, k) {
    const { w, h } = p;
    const hair = rgb(k.hair);
    const skin = rgb(k.skin);
    // cabelo em cima, costeleta na frente
    const frontX = k.front === 'left' ? 0 : w - 1;
    const dir = k.front === 'left' ? 1 : -1;
    for (let x = 0; x < w; x++) {
      const fromFront = (x - frontX) * dir;
      const line = fromFront < 5 ? Math.round(h * 0.56) : Math.round(h * 0.34 + (fromFront > w * 0.6 ? (fromFront - w * 0.6) * 0.9 : 0));
      for (let y = 0; y < line; y++) p.set(x, y, mul(hair, 0.9 + p.rand() * 0.14));
      p.shade(x, line, 0.78);
    }
    // orelha
    const ex = Math.round(w * 0.55);
    const ey = Math.round(h * 0.45);
    p.rect(ex - 2, ey, 5, 7, mul(skin, 0.96));
    for (let j = 0; j < 7; j++) {
      p.shade(ex - 2, ey + j, 0.75);
      p.shade(ex + 2, ey + j, 0.75);
    }
    p.shadeRect(ex - 1, ey + 2, 2, 3, 0.78);
    p.shadeRect(ex - 2, ey + 7, 5, 1, 0.8);
    // mandíbula
    for (let x = 0; x < w; x++) p.shade(x, h - 1, 0.8);
    p.rim(0.86);
  },
  cabelo(p, k) {
    const hair = rgb(k.hair);
    for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
      const streak = ((x * 7 + (y >> 2) * 3) % 5 === 0) ? 0.84 : 1;
      p.set(x, y, mul(hair, (0.9 + p.rand() * 0.15) * streak));
    }
    p.rim(0.8);
  },
  cabeloNuca(p, k) {
    P.cabelo(p, k);
    // a nuca aparece embaixo
    const skin = rgb(k.skin);
    const h0 = Math.round(p.h * 0.78);
    for (let x = 0; x < p.w; x++) {
      const cut = h0 + ((x % 5) < 2 ? 0 : 2);
      for (let y = cut; y < p.h; y++) p.set(x, y, mul(skin, 0.86 + p.rand() * 0.05));
    }
  },

  // ---------------------------------------------------------------- mãos (punho fechado)
  // costas da mão: tendões leves
  maoCostas(p) {
    for (let i = 1; i <= 3; i++) {
      const x = Math.round((p.w * i) / 4);
      for (let y = 2; y < p.h - 3; y++) p.shade(x, y, 0.92);
    }
    p.rim();
  },
  // palma com os dedos dobrados (faixas verticais) e o polegar atravessando
  maoPalma(p) {
    const { w, h } = p;
    const top = Math.round(h * 0.38);
    for (let i = 1; i < 4; i++) {
      const x = Math.round((w * i) / 4);
      for (let y = top; y < h; y++) p.shade(x, y, 0.72);
    }
    for (let x = 1; x < w - 1; x++) p.shade(x, top, 0.74);
    // polegar
    for (let x = 1; x < Math.round(w * 0.62); x++) {
      p.shade(x, top - 3, 0.82);
      p.shade(x, top - 2, 1.08);
    }
    p.shade(Math.round(w * 0.62), top - 2, 0.75);
    p.rim();
  },
  // nós dos dedos (face que acerta o soco)
  maoNos(p) {
    const { w, h } = p;
    for (let i = 0; i < 4; i++) {
      const x0 = Math.round((w * i) / 4);
      const x1 = Math.round((w * (i + 1)) / 4) - 1;
      p.shadeRect(x0 + 1, Math.round(h * 0.25), Math.max(1, x1 - x0 - 1), Math.round(h * 0.5), 1.08);
      for (let y = 0; y < h; y++) p.shade(x1, y, 0.76);
    }
    p.rim();
  },
  maoPolegar(p) {
    const { w, h } = p;
    p.shadeRect(1, Math.round(h * 0.2), w - 2, Math.round(h * 0.35), 1.06);
    for (let x = 1; x < w - 1; x++) p.shade(x, Math.round(h * 0.56), 0.74);
    p.rim();
  },

  // ---------------------------------------------------------------- short
  short(p, k) {
    const cloth = rgb(k.cloth);
    p.fill(cloth, 0.03);
    // cós um pouco mais claro com costura embaixo
    p.rect(0, 0, p.w, 4, mul(cloth, 1.45), 0.02);
    p.shadeRect(0, 4, p.w, 1, 0.6);
    // vincos do tecido
    for (let i = 0; i < 3; i++) {
      const x = Math.round(p.rand() * (p.w - 1));
      for (let y = 6; y < p.h - 1; y += 2) p.shade(x + ((y >> 2) % 2), y, 0.88);
    }
    p.rim(0.8);
  },
  shortFrente(p, k) {
    P.short(p, k);
    const cx = Math.floor(p.w / 2);
    // cordão com laço branco
    const lace = [238, 236, 244];
    const laceDark = [170, 166, 184];
    for (const s of [-1, 1]) {
      p.set(cx + s, 2, lace);
      p.set(cx + s * 2, 1, lace);
      p.set(cx + s * 3, 2, lace);
      p.set(cx + s * 2, 3, laceDark);
      p.set(cx + s, 4, lace);
      p.set(cx + s, 5, lace);
      p.set(cx + s * 2, 6, lace);
      p.set(cx + s * 2, 7, laceDark);
    }
    p.set(cx, 2, laceDark);
    for (let y = 8; y < p.h; y++) p.shade(cx, y, 0.8);
  },
  shortCostas(p, k) {
    P.short(p, k);
    const cx = Math.floor(p.w / 2);
    for (let y = 5; y < p.h; y++) p.shade(cx, y, 0.82);
  },
  // coxa: short até ~70% (com barra clara), pele embaixo
  coxa(p, k) {
    const cloth = rgb(k.cloth);
    const trim = rgb(k.trim);
    const cut = Math.round(p.h * 0.7);
    for (let y = 0; y < cut; y++) for (let x = 0; x < p.w; x++) p.set(x, y, mul(cloth, 1 + (p.rand() - 0.5) * 0.06));
    for (let x = 0; x < p.w; x++) {
      for (let y = cut - 4; y < cut; y++) p.set(x, y, mul(trim, y === cut - 4 ? 1.05 : y === cut - 1 ? 0.78 : 0.95));
      p.shade(x, cut, 0.7);
      p.shade(x, cut + 1, 0.86);
    }
    for (let y = 2; y < cut - 5; y += 2) p.shade(Math.round(p.w * 0.3) + ((y >> 2) % 2), y, 0.88);
    p.shadeRect(Math.round(p.w * 0.3), p.h - 3, Math.round(p.w * 0.4), 1, 0.88);
    p.rim();
  },
  coxaTopo(p, k) {
    p.fill(rgb(k.cloth), 0.03);
    p.rim(0.8);
  },

  // ---------------------------------------------------------------- pernas e pés
  canelaFrente(p) {
    const cx = Math.floor(p.w / 2);
    p.shadeRect(cx - 2, 1, 4, 3, 1.07); // joelho
    for (let y = 4; y < p.h - 3; y++) p.shade(cx + ((y >> 3) % 2), y, 0.9);
    p.rim();
  },
  canelaTras(p) {
    // panturrilha
    p.shadeRect(2, Math.round(p.h * 0.18), p.w - 4, Math.round(p.h * 0.3), 1.06);
    for (let x = 2; x < p.w - 2; x++) p.shade(x, Math.round(p.h * 0.5), 0.84);
    p.rim();
  },
  peFrente(p) {
    const { w, h } = p;
    for (let i = 1; i < 5; i++) {
      const x = Math.round((w * i) / 5);
      for (let y = Math.round(h * 0.25); y < h - 1; y++) p.shade(x, y, 0.74);
    }
    p.shadeRect(0, h - 2, w, 2, 0.82);
    p.rim();
  },
  peTopo(p) {
    p.gradient(1, 0.92);
    p.rim();
  },
  sola(p) {
    p.gradient(0.7, 0.7);
    p.rim(0.85);
  },
};

// --------------------------------------------------------------------- rosto anime
// Grade pensada para 32×32 (cabeça de 0,5 unidade). Expressões: neutro, raiva, grito, dor, piscar.
function drawFace(p, k) {
  const { w, h } = p;
  const sx = w / 32;
  const sy = h / 32;
  const X = (x) => Math.round(x * sx);
  const Y = (y) => Math.round(y * sy);
  const skin = rgb(k.skin);
  const hair = rgb(k.hair);
  const iris = rgb(k.eyes);
  const white = [250, 246, 238];
  const expr = k.expr ?? 'neutro';
  const mirror = (x) => w - 1 - x;
  const both = (fn) => {
    fn((x) => x, -1);
    fn(mirror, 1);
  };

  // sombra leve nas laterais e no queixo
  for (let y = Y(19); y < h; y++) {
    p.shade(0, y, 0.84);
    p.shade(w - 1, y, 0.84);
    if (y > Y(24)) {
      p.shade(1, y, 0.92);
      p.shade(w - 2, y, 0.92);
    }
  }
  p.shadeRect(0, h - 1, w, 1, 0.78);
  p.shadeRect(X(2), h - 2, w - X(4), 1, 0.9);

  // franja com pontas para baixo
  const tips = [
    [0, 9], [2, 7], [4, 9], [6, 6], [8, 8], [10, 5], [12, 7], [14, 9],
    [16, 6], [18, 8], [20, 5], [22, 7], [24, 6], [26, 9], [28, 7], [30, 9], [31, 8],
  ];
  const bottomAt = (x) => {
    const gx = x / sx;
    for (let i = 0; i < tips.length - 1; i++) {
      const [x0, y0] = tips[i];
      const [x1, y1] = tips[i + 1];
      if (gx >= x0 && gx <= x1) {
        // ponta afiada: vale no meio
        const t = (gx - x0) / Math.max(1e-6, x1 - x0);
        const v = Math.min(y0, y1) - 2.4;
        return (t < 0.5 ? y0 + (v - y0) * (t * 2) : v + (y1 - v) * ((t - 0.5) * 2)) * sy;
      }
    }
    return 8 * sy;
  };
  for (let x = 0; x < w; x++) {
    const b = Math.round(bottomAt(x));
    for (let y = 0; y < b; y++) {
      const streak = (x + (y >> 1)) % 6 === 0 ? 0.84 : 1;
      p.set(x, y, mul(hair, (0.88 + p.rand() * 0.16) * streak * (y > b - 3 ? 0.88 : 1)));
    }
    p.shade(x, b, 0.74); // sombra do cabelo na testa
    p.shade(x, b + 1, 0.9);
  }

  const closed = expr === 'piscar' || expr === 'dor';
  const angry = expr === 'raiva' || expr === 'grito' || expr === 'neutro';
  const tilt = expr === 'dor' ? -1.6 : angry ? (expr === 'neutro' ? 1.3 : 2.4) : 0;

  // sobrancelhas grossas, inclinadas para o centro (cara de lutador)
  both((m) => {
    for (let i = 0; i <= 8; i++) {
      const gx = 5 + i;
      const gy = 11 - (expr === 'grito' ? 1 : 0) + (i / 8) * tilt;
      const yy = Y(gy);
      p.set(m(X(gx)), yy, mul(hair, 0.42));
      p.set(m(X(gx)), yy + 1, mul(hair, 0.55));
      if (i > 1 && i < 7) p.set(m(X(gx)), yy - 1, mul(hair, 0.62));
    }
  });

  // olhos grandes de anime: cílio grosso, íris alta com pupila e dois brilhos
  both((m) => {
    if (closed) {
      for (let gx = 6; gx <= 13; gx++) {
        const gy = expr === 'dor' ? 17 - Math.abs(gx - 9.5) * 0.4 : 16.5 + Math.abs(gx - 9.5) * 0.3;
        p.set(m(X(gx)), Y(gy), ink);
        p.set(m(X(gx)), Y(gy) + 1, mul(skin, 0.74));
      }
      return;
    }
    const top = expr === 'grito' ? 14 : 15;
    const bottom = 18;
    for (let gy = top; gy <= bottom; gy++) for (let gx = 6; gx <= 12; gx++) p.set(m(X(gx)), Y(gy), white);
    // íris 4×5 puxada para dentro, escura em cima e clara embaixo
    for (let gy = top; gy <= bottom + 1; gy++) {
      for (let gx = 8; gx <= 11; gx++) {
        const t = (gy - top) / (bottom + 1 - top);
        p.set(m(X(gx)), Y(gy), mul(iris, 0.5 + t * 0.75));
      }
    }
    for (let gy = top + 1; gy <= top + 2; gy++) for (let gx = 9; gx <= 10; gx++) p.set(m(X(gx)), Y(gy), mul(iris, 0.18));
    p.set(m(X(8)), Y(top), [255, 255, 255]);
    p.set(m(X(9)), Y(top), [255, 255, 255]);
    p.set(m(X(11)), Y(bottom), mix(iris, [255, 255, 255], 0.6));
    // cílio de cima grosso com ponta para fora; na raiva o canto de dentro desce
    for (let gx = 5; gx <= 13; gx++) p.set(m(X(gx)), Y(top - 1), ink);
    for (let gx = 6; gx <= 12; gx++) p.set(m(X(gx)), Y(top), mix(ink, white, gx > 7 && gx < 12 ? 0 : 0.15));
    p.set(m(X(4)), Y(top - 2), ink);
    p.set(m(X(5)), Y(top), ink);
    p.set(m(X(5)), Y(top + 1), mul(ink, 1.6));
    if (angry) {
      p.set(m(X(12)), Y(top + 1), ink);
      p.set(m(X(13)), Y(top), ink);
      p.set(m(X(11)), Y(top + 1), mul(iris, 0.35));
    }
    // linha de baixo
    for (let gx = 7; gx <= 12; gx++) p.set(m(X(gx)), Y(bottom + 1), gx >= 8 && gx <= 11 ? mul(iris, 0.45) : mul(skin, 0.62));
    p.set(m(X(6)), Y(bottom + 1), mul(skin, 0.7));
    for (let gx = 8; gx <= 11; gx++) p.set(m(X(gx)), Y(bottom + 2), mul(skin, 0.86));
  });

  // nariz
  p.set(X(15), Y(21), mul(skin, 0.72));
  p.set(X(16), Y(21), mul(skin, 0.8));
  p.set(X(16), Y(20), mul(skin, 1.06));
  p.set(X(15), Y(19), mul(skin, 0.9));

  // boca
  const lip = [120, 40, 46];
  const dark = [64, 18, 28];
  if (expr === 'grito') {
    for (let gy = 24; gy <= 27; gy++) for (let gx = 13; gx <= 18; gx++) {
      if ((gy === 24 || gy === 27) && (gx === 13 || gx === 18)) continue;
      p.set(X(gx), Y(gy), dark);
    }
    for (let gx = 14; gx <= 17; gx++) p.set(X(gx), Y(24), [240, 236, 230]); // dentes
    for (let gx = 14; gx <= 17; gx++) p.set(X(gx), Y(27), [170, 60, 70]); // língua
  } else if (expr === 'dor') {
    for (let gx = 13; gx <= 18; gx++) p.set(X(gx), Y(25 + (gx % 2) * 0.6), dark);
    for (let gx = 14; gx <= 17; gx++) p.set(X(gx), Y(26), [235, 230, 222]);
  } else if (expr === 'raiva') {
    for (let gx = 13; gx <= 18; gx++) p.set(X(gx), Y(25), dark);
    for (let gx = 14; gx <= 17; gx++) p.set(X(gx), Y(26), [235, 230, 222]);
    p.set(X(13), Y(26), dark);
    p.set(X(18), Y(26), dark);
  } else {
    for (let gx = 13; gx <= 18; gx++) p.set(X(gx), Y(25), gx === 13 || gx === 18 ? mul(lip, 0.8) : lip);
    for (let gx = 14; gx <= 17; gx++) p.set(X(gx), Y(26), mul(skin, 0.86));
  }
}

// Desenha uma face pelo nome do pintor. `size` em unidades do mundo → pixels.
export function paintFace(name, wUnits, hUnits, k, seed = 1, base = null, st = {}) {
  const density = st.px ?? PX;
  const p = new Pixels(Math.max(2, Math.round(wUnits * density)), Math.max(2, Math.round(hUnits * density)), seed);
  p.noRim = st.rim === false;
  const fallback = ['short', 'shortFrente', 'shortCostas', 'coxaTopo'].includes(name) ? k.cloth : k.skin;
  if (!['cabelo', 'cabeloNuca'].includes(name)) p.fill(rgb(base ?? fallback), st.grain ?? GRAIN);
  if (name === 'rosto') {
    // o rosto é sempre desenhado na grade 32×32 e ampliado: olhos iguais em qualquer tamanho
    const g = new Pixels(32, 32, seed);
    g.noRim = p.noRim;
    g.fill(rgb(base ?? fallback), st.grain ?? GRAIN);
    P.rosto(g, k);
    for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) p.set(x, y, g.get(Math.min(31, Math.floor((x * 32) / p.w)), Math.min(31, Math.floor((y * 32) / p.h))));
    return p;
  }
  (P[name] ?? P.pele)(p, k);
  if (st.voxel && name !== 'rosto') voxelize(p, st.voxel);
  return p;
}

// microvoxel: média em células quadradas, com leve variação e aresta escura em cada cubinho
function voxelize(p, cell) {
  for (let cy = 0; cy < p.h; cy += cell) for (let cx = 0; cx < p.w; cx += cell) {
    let r = 0, g = 0, b = 0, n = 0;
    for (let y = cy; y < Math.min(p.h, cy + cell); y++) for (let x = cx; x < Math.min(p.w, cx + cell); x++) {
      const c = p.get(x, y);
      r += c[0]; g += c[1]; b += c[2]; n++;
    }
    const k = 0.94 + p.rand() * 0.12;
    const c = [(r / n) * k, (g / n) * k, (b / n) * k];
    for (let y = cy; y < Math.min(p.h, cy + cell); y++) for (let x = cx; x < Math.min(p.w, cx + cell); x++) {
      const edge = x === cx + cell - 1 || y === cy + cell - 1;
      const top = x === cx || y === cy;
      p.set(x, y, edge ? mul(c, 0.8) : top ? mul(c, 1.08) : c);
    }
  }
}

// registra pintores novos (roupas, marcas de fruta) sem mexer neste arquivo
export function definePainter(name, fn) {
  P[name] = fn;
}

export const PAINTERS = Object.keys(P);
export const SKIN_TONES = ['#f3cfac', '#e6b48c', '#c98d5c', '#9a6440', '#64402a'];
export { SKIN_DARK };
