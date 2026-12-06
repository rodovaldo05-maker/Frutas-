import { normalizeDailies } from '../progression/dailies.js';
import { normalizeStats, normalizeAchievements, ACHIEVEMENT_IDS } from '../progression/achievements.js';
import { normalizeIslandQuests } from '../quests/islandQuests.js';
import { normalizeIslands } from '../islands/islandRules.js';
import { normalizeOutfit } from '../characters/outfits.js';
import { normalizeWeather } from '../world/weather.js';
import { normalizeWorkout } from '../progression/workout.js';
import { newTraining, normalizeTraining } from '../progression/training.js';
import { newStatus, normalizeStatus, pointsForLevel, STATUS_KEYS } from '../progression/status.js';
import { normalizeDomain } from '../progression/domain.js';
import { normalizeProficiency } from '../progression/proficiency.js';
import { WEAPON_IDS } from '../weapons/weapons.js';
import { normalizeRace } from '../races/races.js';
import { STYLE_IDS } from '../styles/styles.js';
import { normalizeGear } from '../items/items.js';
import { normalizeBoat } from '../ships/boatRules.js';
import { normalizeClock, START_CLOCK } from '../world/clock.js';
import { normalizeStore } from '../economy/fruitStore.js';
import { normalizeQuests } from '../quests/village.js';
import { normalizeMaterials, normalizeTools } from '../crafting/materials.js';
import { normalizeAwaken } from '../fruits/awakening.js';

// Salvamento local (offline): IndexedDB com versão e migração; sem IndexedDB, usa localStorage.
// Salva sozinho a cada 2 minutos, ao pausar e quando o app vai para segundo plano.

export const SAVE_VERSION = 6; // 6: Prompt Mestre (maestria 1–1000, treino, Haki) — atualização 26
const DB = 'fruto-legacy';
const STORE = 'saves';
const FALLBACK = 'fruto-legacy:';

export const DEFAULT_SETTINGS = {
  quality: 'auto',
  sensitivity: 1,
  invertY: false,
  reduceMotion: false,
  showStats: false,
  volume: 0.8,
  layout: 'padrao',
  buttonScale: 1,
  gliderOn: true, // asa-delta: segurar Pular caindo abre a asa
  reduceFx: false, // efeitos reduzidos (molduras, partículas e flashes)
  // atualização 15: gráficos e acessibilidade
  fpsCap: 60, // limite de quadros por segundo (30 economiza bateria)
  resolution: 'auto', // 'auto' (qualidade automática ajusta) ou escala fixa 0,5–1
  textScale: 1, // tamanho do texto das janelas e avisos (90–140%)
  colorblind: 'nenhum', // 'nenhum', 'protan', 'deutan' ou 'tritan'
  damageNumbers: true,
  vibration: true,
  camZoom: 1, // zoom da câmera (pinça com dois dedos ou roda do mouse): 0,5 perto … 1,8 longe
};

// Ajustes salvos com valores fora do lugar voltam ao padrão ou ao limite
export function normalizeSettings(s) {
  const out = { ...DEFAULT_SETTINGS, ...(s && typeof s === 'object' ? s : {}) };
  const num = (k, lo, hi) => {
    const v = Number(out[k]);
    out[k] = Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : DEFAULT_SETTINGS[k];
  };
  num('sensitivity', 0.4, 2);
  num('volume', 0, 1);
  num('buttonScale', 0.75, 1.3);
  num('textScale', 0.9, 1.4);
  num('camZoom', 0.5, 1.8);
  out.fpsCap = Number(out.fpsCap) === 30 ? 30 : 60;
  if (!['auto', 'leve', 'media', 'alta'].includes(out.quality)) out.quality = 'auto';
  if (out.resolution !== 'auto') {
    const r = Number(out.resolution);
    out.resolution = Number.isFinite(r) ? String(Math.min(1, Math.max(0.5, r))) : 'auto';
  }
  if (!['nenhum', 'protan', 'deutan', 'tritan'].includes(out.colorblind)) out.colorblind = 'nenhum';
  if (!['padrao', 'canhoto'].includes(out.layout)) out.layout = 'padrao';
  for (const k of ['invertY', 'reduceMotion', 'showStats', 'gliderOn', 'reduceFx', 'damageNumbers', 'vibration']) out[k] = typeof out[k] === 'boolean' ? out[k] : DEFAULT_SETTINGS[k];
  return out;
}

export function newSave() {
  return {
    outfit: { id: 'basica', cor: 0 }, // roupa vestida (guarda-roupa)
    outfits: ['basica', 'lutador'],
    version: SAVE_VERSION,
    savedAt: 0,
    playTime: 0,
    island: 'ilha-de-treino',
    player: null,
    unlocks: { doubleJump: true, airDash: true, wallRun: true, glide: true },
    visited: [],
    level: 1,
    title: 'Aprendiz',
    coins: 200, // jogador novo começa com um giro da roleta (doc 09)
    fragments: 0,
    xp: 0,
    statusPoints: 0, // pontos de nível livres para distribuir (3 por nível)
    freeRespec: true, // redistribuir é grátis uma vez (doc 09)
    status: newStatus(), // pontos distribuídos: Força, Defesa, Fruta, Espada, Vitalidade
    training: newTraining(), // atributos treinados pela prática, não distribuíveis (doc 12)
    race: null, // tipo corporal escolhido no começo (humano, aquatico, ghoul, ceu)
    raceMastery: { level: 1, xp: 0 }, // maestria racial (1 a 100)
    equipped: 'estilo', // item equipado na barra de baixo: fruta, arma ou estilo
    styles: ['basico'], // estilos de luta aprendidos
    style: 'basico', // estilo do slot 3
    vontade: { armadura: false, percepcao: false, soberana: false }, // Vontade aprendida (soberana = Haki do Rei)
    items: [], // armaduras e acessórios { uid, id, dur }
    gear: { cabeca: null, torso: null, pernas: null, botas: null, anel: null, amuleto: null }, // encaixes
    nextItemUid: 1,
    weapons: [], // espadas compradas (ids)
    weapon: null, // espada do slot 2
    proficiency: {}, // proficiência por tipo de arma { espada: { level, xp } }
    boat: null, // bote { x, z, yaw, aboard } (atualização 10)
    clock: START_CLOCK, // hora do jogo em minutos desde o começo (atualização 11)
    store: { day: -1, bought: [] }, // Loja de Frutas: vagas compradas no dia do estoque
    quests: null, // missões da vila (normalizadas no migrate)
    materials: {}, // materiais { id: quantidade } (atualização 12)
    raceSpec: null, // especialização racial (atualização 13)
    raceAwakened: false, // despertar racial (prova na maestria 100)
    awakened: {}, // frutas com o despertar liberado { id: true }
    awakenTrial: null, // Prova do Despertar em andamento { fruit, hits }
    bosses: {}, // chefes derrotados { id: vezes } (atualização 14)
    tools: [], // ferramentas: picareta, vara
    domain: {}, // domínio de cada fruta já usada { id: { level, xp } } (doc 12, seção 14)
    bag: [], // mochila de frutas (doc 09, seção 4)
    keys: 0,
    pity: 0, // giros seguidos sem atingir a garantia da roleta
    history: [], // histórico de obtenção (últimos 200)
    nextUid: 1,
    held: null, // fruta na mão (uid)
    eaten: null, // fruta comida { fruit, rarity }
    consumed: [], // bolsa de frutas consumidas (ids); a ativa é eaten

    missions: {},
  };
}

// Migrações: cada versão sabe subir para a próxima
const MIGRATIONS = {
  0: (s) => ({ ...newSave(), ...s, version: 1, visited: Array.isArray(s.visited) ? s.visited : [] }),
  1: (s) => ({ ...s, version: 2, level: 1, title: 'Aprendiz', coins: 200, fragments: 0, missions: {} }),
  // raridade passa a ser da fruta (catálogo), não da cópia; a garantia recomeça
  2: (s) => ({
    ...s,
    version: 3,
    bag: Array.isArray(s.bag) ? s.bag.map(({ rarity, ...it }) => it) : [],
    eaten: s.eaten ? { fruit: s.eaten.fruit, at: s.eaten.at } : null,
    pity: 0,
    history: [],
  }),
  // entra o treino pela prática (os pontos de status continuam)
  3: (s) => ({ ...s, version: 4, training: newTraining() }),
  // salvos da versão 4 perderam os pontos de status: devolve os pontos do nível para distribuir
  4: (s) => (s.status && typeof s.status === 'object'
    ? { ...s, version: 5 }
    : { ...s, version: 5, status: newStatus(), statusPoints: pointsForLevel(s.level || 1), freeRespec: true }),
  // Prompt Mestre: domínio 1–100 vira maestria 1–1000 (×10, sem perder progresso; feito pelo
  // normalizador), treino com pesos, atributos novos e o Haki do Rei ainda bloqueado
  5: (s) => ({ ...s, version: 6, vontade: { armadura: false, percepcao: false, soberana: false, ...(s.vontade || {}) } }),
};

export function migrate(save) {
  if (!save || typeof save !== 'object') return newSave();
  let s = { ...save };
  let v = Number.isInteger(s.version) ? s.version : 0;
  if (v > SAVE_VERSION) return { ...newSave(), ...s }; // salvo de uma versão mais nova: mantém o que der
  while (v < SAVE_VERSION) {
    const step = MIGRATIONS[v];
    s = step ? step(s) : { ...s, version: v + 1 };
    v = s.version;
  }
  const base = newSave();
  const out = { ...base, ...s, unlocks: { ...base.unlocks, ...(s.unlocks || {}) } };
  if (!out.missions || typeof out.missions !== 'object') out.missions = {};
  out.training = normalizeTraining(out.training);
  out.status = normalizeStatus(out.status);
  out.domain = normalizeDomain(out.domain);
  out.proficiency = normalizeProficiency(out.proficiency);
  normalizeRace(out);
  normalizeGear(out);
  out.styles = ['basico', ...(Array.isArray(out.styles) ? out.styles : [])].filter((id, i, a) => STYLE_IDS.includes(id) && a.indexOf(id) === i);
  if (!out.styles.includes(out.style)) out.style = 'basico';
  out.vontade = { armadura: !!out.vontade?.armadura, percepcao: !!out.vontade?.percepcao, soberana: !!out.vontade?.soberana }; // soberana = Haki do Rei (atualização 25)
  out.weapons = Array.isArray(out.weapons) ? out.weapons.filter((id, i, a) => WEAPON_IDS.includes(id) && a.indexOf(id) === i) : [];
  if (!out.weapons.includes(out.weapon)) out.weapon = out.weapons[0] ?? null;
  for (const k of ['coins', 'fragments', 'level', 'statusPoints', 'xp']) if (!Number.isFinite(out[k])) out[k] = base[k];
  // pontos nunca somem: distribuídos + livres não podem ficar abaixo do que o nível dá
  const spent = STATUS_KEYS.reduce((n, k) => n + out.status[k], 0);
  out.statusPoints = Math.max(Math.floor(out.statusPoints), pointsForLevel(out.level) - spent, 0);
  if (!Array.isArray(out.visited)) out.visited = [];
  if (!Array.isArray(out.bag)) out.bag = [];
  for (const k of ['keys', 'pity']) if (!Number.isFinite(out[k])) out[k] = 0;
  if (!Number.isFinite(out.nextUid)) out.nextUid = 1 + out.bag.reduce((m, it) => Math.max(m, it.uid || 0), 0);
  if (out.held !== null && !out.bag.some((it) => it.uid === out.held)) out.held = null;
  out.boat = normalizeBoat(out.boat); // bote do jogador (null = amarrado no cais da Ilha de Treino)
  normalizeOutfit(out); // roupa vestida e roupas compradas (guarda-roupa)
  // clima e bestas marinhas (atualização 19)
  out.weather = normalizeWeather(out.weather);
  out.workout = normalizeWorkout(out.workout); // treino com pesos (atualização 24)
  out.beasts = out.beasts && typeof out.beasts === 'object' && !Array.isArray(out.beasts)
    ? Object.fromEntries(Object.entries(out.beasts).filter(([, v]) => Number.isFinite(v) && v > 0).map(([k, v]) => [k, Math.floor(v)]))
    : {};
  // mares liberados (atualização 17): segundo = já atravessou a tempestade
  // terceiro = já atravessou o Portão do Abismo (atualização 27)
  out.seas = { segundo: out.seas?.segundo === true, terceiro: out.seas?.terceiro === true };
  out.islands = normalizeIslands(out.islands);
  out.islandQuests = normalizeIslandQuests(out.islandQuests);
  // diárias, contadores e conquistas (atualização 30)
  out.dailies = normalizeDailies(out.dailies);
  out.stats = normalizeStats(out.stats);
  out.achievements = normalizeAchievements(out.achievements, ACHIEVEMENT_IDS); // missões dos NPCs das ilhas (atualização 29) // espelhos das Ruínas e chaves da Masmorra (atualização 27)
  // combate naval (atualização 16): casco do bote (null = inteiro) e navios afundados por id
  out.boatHull = Number.isFinite(out.boatHull) && out.boatHull >= 0 ? Math.round(out.boatHull) : null;
  out.ships = out.ships && typeof out.ships === 'object' && !Array.isArray(out.ships)
    ? Object.fromEntries(Object.entries(out.ships).filter(([, v]) => Number.isFinite(v) && v > 0).map(([k, v]) => [k, Math.floor(v)]))
    : {};
  out.clock = normalizeClock(out.clock);
  out.store = normalizeStore(out.store);
  out.quests = normalizeQuests(out.quests);
  out.materials = normalizeMaterials(out.materials);
  out.tools = normalizeTools(out.tools);
  normalizeAwaken(out);
  out.bosses = out.bosses && typeof out.bosses === 'object' ? Object.fromEntries(Object.entries(out.bosses).filter(([, n]) => Number.isInteger(n) && n > 0)) : {};

  return out;
}

function openDB() {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in globalThis)) return reject(new Error('sem IndexedDB'));
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export class SaveSystem {
  constructor() {
    this.db = null;
    this.ready = openDB().then((db) => (this.db = db)).catch(() => (this.db = null));
  }

  async read(key) {
    await this.ready;
    if (this.db) {
      try {
        return await new Promise((resolve, reject) => {
          const req = this.db.transaction(STORE, 'readonly').objectStore(STORE).get(key);
          req.onsuccess = () => resolve(req.result ?? null);
          req.onerror = () => reject(req.error);
        });
      } catch { /* cai no localStorage */ }
    }
    try {
      const raw = localStorage.getItem(FALLBACK + key);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  async write(key, value) {
    await this.ready;
    const copy = JSON.parse(JSON.stringify(value));
    if (this.db) {
      try {
        await new Promise((resolve, reject) => {
          const tx = this.db.transaction(STORE, 'readwrite');
          tx.objectStore(STORE).put(copy, key);
          tx.oncomplete = resolve;
          tx.onerror = () => reject(tx.error);
        });
        return true;
      } catch { /* tenta o localStorage */ }
    }
    try {
      localStorage.setItem(FALLBACK + key, JSON.stringify(copy));
      return true;
    } catch {
      return false;
    }
  }

  // Carrega o salvo. Antes de migrar uma versão antiga guarda uma cópia intacta
  // (slot1-backup-vN, migração reversível); a cada carga boa guarda slot1-anterior, usado se o
  // principal estiver corrompido.
  async loadGame() {
    let raw = await this.read('slot1');
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      const prev = await this.read('slot1-anterior');
      if (prev && typeof prev === 'object') raw = prev;
    }
    if (raw && Number.isInteger(raw.version) && raw.version < SAVE_VERSION) await this.write(`slot1-backup-v${raw.version}`, raw);
    const save = migrate(raw);
    if (raw) await this.write('slot1-anterior', save);
    return save;
  }

  // Volta para a cópia guardada antes da migração (se existir)
  async restoreBackup(version) {
    const b = await this.read(`slot1-backup-v${version}`);
    if (!b) return null;
    await this.write('slot1', b);
    return b;
  }

  async saveGame(save) {
    save.savedAt = Date.now();
    save.version = SAVE_VERSION;
    return this.write('slot1', save);
  }

  async loadSettings() {
    const s = await this.read('settings');
    return normalizeSettings(s);
  }

  saveSettings(settings) {
    return this.write('settings', settings);
  }
}
