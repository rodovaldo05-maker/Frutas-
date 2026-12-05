// Peças do Base Humano Universal: cabeça, pescoço, tronco (peito + abdômen), braços (ombro, braço,
// antebraço, cotovelo), mãos, quadril (short), pernas (coxa, joelho, panturrilha) e pés.
// Cada peça cabe em poucas linhas porque as medidas vêm do físico (d) e as texturas dos pintores.

import { definePart } from '../parts.js';
import { definePainter, rgb } from '../pixelSkin.js';

// ---------------------------------------------------------------- cabeça
definePart({
  id: 'cabeca_base',
  slot: 'cabeca',
  nome: 'Cabeça e pescoço',
  blocks: (d) => [
    { bone: 'pescoco', size: d.neck, at: [0, d.neck[1] / 2 - 0.01, 0] },
    { bone: 'cabeca', size: d.head, at: [0, d.head[1] / 2, 0.02], paint: { pz: 'rosto', px: 'cabecaLado', nx: 'cabecaLado', py: 'cabelo', nz: 'cabeloNuca' } },
  ],
});

// ---------------------------------------------------------------- tronco
definePart({
  id: 'tronco_definido',
  slot: 'tronco',
  nome: 'Tronco definido',
  blocks: (d) => [
    { bone: 'abdomen', size: d.waist, at: [0, d.waist[1] / 2, 0], paint: { pz: 'abdomeFrente', nz: 'abdomeCostas', px: 'abdomeLado', nx: 'abdomeLado' } },
    { bone: 'peito', size: d.chest, at: [0, d.chest[1] / 2, 0.01], paint: { pz: 'peitoFrente', nz: 'peitoCostas' } },
  ],
});

// ---------------------------------------------------------------- braços (ombro, braço, antebraço, cotovelo)
definePart({
  id: 'bracos_base',
  slot: 'bracos',
  nome: 'Braços',
  sided: true,
  blocks: (d, { s, sx }) => [
    { bone: `clavicula_${s}`, size: d.shoulder, at: [sx * d.shoulder[0] * 0.3, -0.02, 0] },
    { bone: `braco_${s}`, size: d.upper, at: [0, -d.upper[1] / 2 + 0.02, 0] },
    { bone: `antebraco_${s}`, size: [d.upper[0] * 0.94, 0.14, d.upper[2] * 0.94], bend: true },
    { bone: `antebraco_${s}`, size: d.fore, at: [0, -d.fore[1] / 2 + 0.01, 0] },
  ],
});

// ---------------------------------------------------------------- mãos
const fist = (paint, tone) => (d, { s, sx }) => [
  { bone: `mao_${s}`, size: d.hand, at: [0, -d.hand[1] / 2 + 0.005, 0], tone, paint: paint(sx) },
];
definePart({
  id: 'punhos',
  slot: 'maos',
  nome: 'Punhos fechados',
  sided: true,
  blocks: fist((sx) => ({ pz: 'maoCostas', nz: 'maoPalma', ny: 'maoNos', [sx < 0 ? 'px' : 'nx']: 'maoPolegar' })),
});
// exemplo de variação barata: mesma forma, outro pintor e outra cor
definePainter('faixa', (p) => {
  for (let y = 1; y < p.h; y += 4) for (let x = 0; x < p.w; x++) p.shade(x, y + ((x >> 2) % 2), 0.82);
  p.rim(0.78);
});
definePart({
  id: 'faixas',
  slot: 'maos',
  nome: 'Faixas de luta',
  sided: true,
  blocks: fist(() => 'faixa', '#ece6d6'),
});

// ---------------------------------------------------------------- quadril
definePart({
  id: 'short',
  slot: 'quadril',
  nome: 'Short com cordão',
  blocks: (d) => [
    { bone: 'quadril', size: d.pelvis, at: [0, -0.05, 0], tone: 'cloth', paint: { all: 'short', pz: 'shortFrente', nz: 'shortCostas', py: 'coxaTopo', ny: 'coxaTopo' } },
  ],
});

// ---------------------------------------------------------------- pernas (coxa, joelho, panturrilha)
const legs = (thighPaint, shinPaint, shinTone) => (d, { s }) => [
  { bone: `coxa_${s}`, size: d.thigh, at: [0, -d.thigh[1] / 2 + 0.02, 0], paint: thighPaint },
  { bone: `canela_${s}`, size: [d.thigh[0] * 0.9, 0.14, d.thigh[2] * 0.9], bend: true, tone: shinTone },
  { bone: `canela_${s}`, size: d.shin, at: [0, -d.shin[1] / 2 + 0.02, 0], paint: shinPaint, tone: shinTone },
];
definePart({
  id: 'pernas_short',
  slot: 'pernas',
  nome: 'Pernas (short)',
  sided: true,
  blocks: legs({ all: 'coxa', py: 'coxaTopo', ny: 'pele' }, { pz: 'canelaFrente', nz: 'canelaTras' }),
});
definePainter('calca', (p, k) => {
  const c = rgb(k.cloth);
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) p.set(x, y, c.map((v) => v * (1 + (p.rand() - 0.5) * 0.06)));
  for (let y = 2; y < p.h - 2; y += 2) p.shade(Math.round(p.w * 0.35) + ((y >> 2) % 2), y, 0.86);
  p.rim(0.78);
});
definePainter('calcaBarra', (p, k) => {
  const t = rgb(k.trim);
  for (let y = p.h - 4; y < p.h; y++) for (let x = 0; x < p.w; x++) p.set(x, y, t.map((v) => v * (y === p.h - 1 ? 0.8 : 1)));
  p.shadeRect(0, p.h - 5, p.w, 1, 0.7);
  p.rim(0.78);
});
definePart({
  id: 'calca_larga',
  slot: 'pernas',
  nome: 'Calça larga',
  sided: true,
  blocks: (d, { s }) => [
    { bone: `coxa_${s}`, size: [d.thigh[0] * 1.08, d.thigh[1], d.thigh[2] * 1.08], at: [0, -d.thigh[1] / 2 + 0.02, 0], tone: 'cloth', paint: 'calca' },
    { bone: `canela_${s}`, size: [d.thigh[0] * 0.98, 0.15, d.thigh[2] * 0.98], bend: true, tone: 'cloth', paint: 'calca' },
    { bone: `canela_${s}`, size: [d.shin[0] * 1.12, d.shin[1], d.shin[2] * 1.12], at: [0, -d.shin[1] / 2 + 0.02, 0], tone: 'cloth', paint: { all: 'calcaBarra', py: 'calca' } },
  ],
});

// ---------------------------------------------------------------- pés
definePart({
  id: 'descalco',
  slot: 'pes',
  nome: 'Descalço',
  sided: true,
  blocks: (d, { s }) => [{ bone: `pe_${s}`, size: d.foot, at: [0, -0.04, 0.06], paint: { pz: 'peFrente', py: 'peTopo', ny: 'sola' } }],
});
