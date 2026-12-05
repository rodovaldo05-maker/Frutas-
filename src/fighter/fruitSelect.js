// Tela de escolha de fruta do jogo de luta + barra de vida com o ícone da fruta de cada jogador.
// Só aparência por enquanto: a escolha fica salva no aparelho e aparece no topo da luta.

import { FRUITS, fruitById } from './fruits.js';

const KEY = 'fruto-luta-frutas';
const load = () => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || 'null');
    return Array.isArray(v) && v.length === 2 ? v.map((id) => (fruitById(id) ? id : null)) : [null, null];
  } catch {
    return [null, null];
  }
};
const save = (picks) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(picks));
  } catch {
    /* sem armazenamento: a escolha vale só nesta sessão */
  }
};

export function createFruitUi({ onChange } = {}) {
  const picks = load();
  let turn = picks[0] ? (picks[1] ? 0 : 1) : 0;

  // ------------------------------------------------------------ barra de vida (topo da luta)
  const hud = document.createElement('div');
  hud.id = 'hud';
  document.body.appendChild(hud);
  const side = (i) => {
    const f = fruitById(picks[i]);
    return `<div class="lado j${i + 1}">
      <div class="emblema" style="--cor:${f?.cor ?? '#555'}">${f ? `<img src="${f.icone}" alt="">` : '?'}</div>
      <div class="info"><div class="nome">Jogador ${i + 1} · <b>${f?.nome ?? 'sem fruta'}</b></div><div class="vida"><i></i></div></div>
    </div>`;
  };
  const drawHud = () => {
    hud.innerHTML = `${side(0)}<div class="tempo">99</div>${side(1)}`;
  };

  // ------------------------------------------------------------ tela de escolha
  const sel = document.createElement('div');
  sel.id = 'escolha';
  sel.hidden = true;
  document.body.appendChild(sel);
  const slot = (i) => {
    const f = fruitById(picks[i]);
    return `<button class="vaga j${i + 1} ${turn === i ? 'vez' : ''}" data-vaga="${i}">
      <span class="foto">${f ? `<img src="${f.icone}" alt="">` : '?'}</span>
      <span><small>Jogador ${i + 1}</small><b>${f?.nome ?? 'Escolha'}</b></span>
    </button>`;
  };
  const drawSel = () => {
    sel.innerHTML = `
      <div class="topo">${slot(0)}<div class="titulo">Escolha sua fruta<small>Vez do Jogador ${turn + 1}</small></div>${slot(1)}</div>
      <div class="grade">${FRUITS.map((f) => {
        const marks = [0, 1].filter((i) => picks[i] === f.id).map((i) => `<em class="m j${i + 1}">J${i + 1}</em>`).join('');
        return `<button class="fruta ${picks.includes(f.id) ? 'tem' : ''}" data-fruta="${f.id}" style="--cor:${f.cor}">
          <img src="${f.icone}" alt="" loading="lazy"><span>${f.nome}</span>${marks}</button>`;
      }).join('')}</div>
      <div class="rodape">
        <button data-acao="aleatoria">Aleatória</button>
        <button data-acao="lutar" class="lutar" ${picks[0] && picks[1] ? '' : 'disabled'}>Lutar!</button>
      </div>`;
  };
  sel.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if (d.vaga) turn = Number(d.vaga);
    else if (d.fruta) {
      picks[turn] = d.fruta;
      if (turn === 0 && !picks[1]) turn = 1;
      else turn = 1 - turn;
    } else if (d.acao === 'aleatoria') {
      picks[turn] = FRUITS[Math.floor(Math.random() * FRUITS.length)].id;
      turn = 1 - turn;
    } else if (d.acao === 'lutar' && picks[0] && picks[1]) return close();
    save(picks);
    drawSel();
    drawHud();
    onChange?.(picks.slice());
  });

  function open() {
    turn = picks[0] && !picks[1] ? 1 : 0;
    drawSel();
    sel.hidden = false;
  }
  function close() {
    sel.hidden = true;
    drawHud();
    onChange?.(picks.slice());
  }

  drawHud();
  return {
    picks,
    open,
    close,
    get isOpen() {
      return !sel.hidden;
    },
    setHudVisible(v) {
      hud.hidden = !v;
    },
    choose(i, id) {
      picks[i] = id;
      save(picks);
      drawSel();
      drawHud();
    },
  };
}
