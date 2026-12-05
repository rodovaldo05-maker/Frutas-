// As 22 frutas do jogo de luta (ícones de src/assets/fighter/frutas, na ordem dos arquivos).
// Nome, ícone e cor de destaque; os poderes de cada uma estão em fruitPowers.js.

const icons = import.meta.glob('../assets/fighter/frutas/*.png', { eager: true, query: '?url', import: 'default' });

const LIST = [
  ['besta', 'Besta', '#d23a3a'],
  ['fenix', 'Fênix', '#3aa8f0'],
  ['dragao_oriental', 'Dragão Oriental', '#e0402a'],
  ['dragao_ocidental', 'Dragão Ocidental', '#e0a21e'],
  ['cristal', 'Cristal', '#e85bb4'],
  ['eco', 'Eco', '#3ccf6a'],
  ['tigre_branco', 'Tigre Branco', '#e8c45a'],
  ['magma', 'Magma', '#f07a1e'],
  ['lobo', 'Lobo', '#8a90a8'],
  ['falcao', 'Falcão', '#e0b43a'],
  ['lunar', 'Lunar', '#9a6ae0'],
  ['ima', 'Ímã', '#d8584a'],
  ['yeti', 'Yeti', '#7ac8f0'],
  ['duna', 'Duna', '#d8a23a'],
  ['mare', 'Maré', '#2a8ae0'],
  ['golem_guardiao', 'Golem Guardião', '#5ab43a'],
  ['impacto', 'Impacto', '#3a6ae0'],
  ['brasa', 'Brasa', '#f0501e'],
  ['geada', 'Geada', '#9ad8f8'],
  ['tormenta', 'Tormenta', '#f0d02a'],
  ['cavalo_demonio', 'Cavalo Demônio', '#2ac8e0'],
  ['eclipse', 'Eclipse', '#a03ae0'],
];

export const FRUITS = LIST.map(([id, nome, cor], i) => {
  const file = `${String(i + 1).padStart(2, '0')}_${id}.png`;
  return { id, nome, cor, icone: icons[`../assets/fighter/frutas/${file}`] };
});

export const fruitById = (id) => FRUITS.find((f) => f.id === id) ?? null;
