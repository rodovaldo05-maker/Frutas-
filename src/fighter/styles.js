// Estilos visuais do corpo. Todos usam o mesmo esqueleto e as mesmas peças; o estilo só muda
// proporções, acabamento dos blocos (chanfro, contorno), textura (pixel, lisa, microvoxel) e
// material (fosco, cel/anime, vinil brilhante).
//   body: multiplicadores de proporção (como os físicos)
//   px: pixels por unidade da textura; grain: granulado; rim: borda escura em cada face
//   filter: 'nearest' (pixel) ou 'linear' (liso); voxel: tamanho da célula do microvoxel (0 = não)
//   material: 'fosco' | 'cel' | 'vinil'; chamfer: fração do menor lado; outline: espessura do contorno

export const STYLES = {
  pixel: {
    nome: 'Pixel Voxel',
    body: {},
    px: 64, grain: 0.012, rim: true, filter: 'nearest', voxel: 0,
    material: 'fosco', chamfer: 0.13, outline: 0.013,
  },
  liso: {
    nome: 'Bloco Liso',
    body: { limb: 1.04 },
    px: 128, grain: 0, rim: false, filter: 'linear', voxel: 0,
    material: 'fosco', chamfer: 0.2, outline: 0,
  },
  chibi: {
    nome: 'Chibi',
    body: { head: 1.55, torso: 0.82, limb: 0.9, tall: 0.72, leg: 0.6, arm: 0.7 },
    px: 64, grain: 0.012, rim: true, filter: 'nearest', voxel: 0,
    material: 'fosco', chamfer: 0.16, outline: 0.015,
  },
  anime: {
    nome: 'Anime Cel',
    body: { head: 0.86, torso: 0.92, limb: 0.84, tall: 1.12, leg: 1.24, arm: 1.12 },
    px: 128, grain: 0, rim: false, filter: 'linear', voxel: 0,
    material: 'cel', chamfer: 0.1, outline: 0.022,
  },
  microvoxel: {
    nome: 'Microvoxel',
    body: {},
    px: 64, grain: 0.05, rim: false, filter: 'nearest', voxel: 4,
    material: 'fosco', chamfer: 0, outline: 0.01,
  },
  heroi: {
    nome: 'Herói Arcade',
    body: { head: 0.82, torso: 1.16, chestW: 1.18, waist: 0.84, limb: 1.1, tall: 1.12, leg: 1.22, arm: 1.12 },
    px: 96, grain: 0.006, rim: true, filter: 'nearest', voxel: 0,
    material: 'fosco', chamfer: 0.1, outline: 0.016,
  },
  vinil: {
    nome: 'Vinil Arredondado',
    body: { head: 1.12, torso: 1.06, limb: 1.08, tall: 0.92, leg: 0.84, arm: 0.94 },
    px: 96, grain: 0, rim: false, filter: 'linear', voxel: 0,
    material: 'vinil', chamfer: 0.3, outline: 0,
  },
};
export const STYLE_IDS = Object.keys(STYLES);
export const styleOf = (id) => STYLES[id] ?? STYLES.pixel;
