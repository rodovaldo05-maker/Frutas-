// Conjunto de botões e bordas de cada fruta.
// Se existir src/assets/fighter/hud/conjuntos/<fruta>/<peça>.png (gerado no SpriteCook), ele é usado.
// Senão a peça padrão é recolorida na cor da fruta (filtro CSS), então toda fruta tem o seu conjunto.

import { fruitById } from './fruits.js';

const base = import.meta.glob('../assets/fighter/hud/*.png', { eager: true, query: '?url', import: 'default' });
const sets = import.meta.glob('../assets/fighter/hud/conjuntos/*/*.png', { eager: true, query: '?url', import: 'default' });
const golpes = import.meta.glob('../assets/fighter/hud/golpe/*.png', { eager: true, query: '?url', import: 'default' });

export const baseArt = (peca) => base[`../assets/fighter/hud/${peca}.png`];
export const golpeArt = (id) => golpes[`../assets/fighter/hud/golpe/${id}.png`];

// peças que mudam com a fruta (as do jogador inteiro e as só do jogador 1)
export const THEMED = ['moldura_retrato', 'barra_vida', 'placa_info', 'medalhao', 'barra_poder',
  'botao_defesa', 'botao_transformar', 'botao_dash', 'botao_especial', 'botao_forte', 'botao_ataque', 'botao_golpe'];

// filtro que leva a peça dourada/colorida para a cor da fruta (tons claros/cinza viram prata)
const filters = new Map();
export function tintFilter(hex) {
  if (filters.has(hex)) return filters.get(hex);
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  let h = 0;
  if (d) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = (h * 60 + 360) % 360;
  const f = s < 0.3
    ? `grayscale(1) sepia(0.25) hue-rotate(${Math.round(h - 38)}deg) brightness(${(1.05 + (l - 0.5) * 0.5).toFixed(2)}) contrast(1.1)`
    : `sepia(1) saturate(${(1.6 + s * 1.6).toFixed(2)}) hue-rotate(${Math.round(h - 38)}deg) brightness(${(0.95 + (l - 0.5) * 0.35).toFixed(2)}) contrast(1.05)`;
  filters.set(hex, f);
  return f;
}

// { src, filter } da peça para a fruta (sem fruta: peça padrão sem filtro)
export function themedPiece(fruitId, peca) {
  const own = fruitId && sets[`../assets/fighter/hud/conjuntos/${fruitId}/${peca}.png`];
  if (own) return { src: own, filter: '', proprio: true };
  if (peca === 'botao_golpe' && fruitId && golpeArt(fruitId)) return { src: golpeArt(fruitId), filter: '', proprio: true };
  const f = fruitById(fruitId);
  return { src: baseArt(peca), filter: f ? tintFilter(f.cor) : '', proprio: false };
}

// frutas com conjunto gerado (todas as peças próprias)
export const hasOwnSet = (fruitId) => Object.keys(sets).some((k) => k.includes(`/conjuntos/${fruitId}/`));

// encaixe das partes vazadas de cada conjunto gerado (o padrão está no CSS)
const LAYOUTS = {
  dragao_oriental: {
    vida: { '--vida-h': '16.7', '--t-top': '43%', '--t-h': '31%', '--t-l': '9.5%', '--t-r': '13.5%', '--aba-top': '3%', '--aba-l': '25%', '--t2': 'none' },
    placa: { k: 0.6, corte: '0 23%' },
  },
};
export const layoutOf = (fruitId) => (fruitId && hasOwnSet(fruitId) ? LAYOUTS[fruitId] ?? {} : {});
