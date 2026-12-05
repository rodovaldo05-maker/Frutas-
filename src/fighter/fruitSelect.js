// Tela de escolha de fruta do jogo de luta: cada jogador tem um painel lateral com a fruta escolhida
// e uma prévia do conjunto de botões dela; no meio, a grade das 22 frutas ocupa o espaço que sobrar.
// A escolha fica salva no aparelho; a HUD da luta (fightHud.js) mostra a fruta de cada jogador.

import './fruitSelect.css';
import { FRUITS, fruitById } from './fruits.js';
import { themedPiece } from './fruitThemes.js';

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

const PREVIA = ['botao_golpe', 'botao_ataque', 'botao_especial', 'botao_transformar'];
const piece = (id, peca) => {
  const t = themedPiece(id, peca);
  return `<img src="${t.src}" style="filter:${t.filter || 'none'}" alt="">`;
};

export function createFruitUi({ onChange, onFight } = {}) {
  const picks = load();
  let turn = picks[0] ? (picks[1] ? 0 : 1) : 0;

  const sel = document.createElement('div');
  sel.id = 'escolha';
  sel.hidden = true;
  document.body.appendChild(sel);

  const side = (i) => {
    const f = fruitById(picks[i]);
    return `<button class="lado j${i + 1} ${turn === i ? 'vez' : ''} ${f ? 'pronto' : ''}" data-vaga="${i}" style="--cor:${f?.cor ?? '#4a4f78'}">
      <span class="tag">Jogador ${i + 1}</span>
      <span class="foto">${piece(picks[i], 'moldura_retrato').replace('<img', '<img class="moldura"')}${f ? `<img class="fr" src="${f.icone}" alt="">` : '<b>?</b>'}</span>
      <b class="nome">${f?.nome ?? 'Escolha uma fruta'}</b>
      <span class="conj">${f ? PREVIA.map((p) => piece(f.id, p)).join('') : ''}</span>
      <small class="estado">${turn === i ? 'Escolhendo…' : f ? 'Pronto' : 'Toque para escolher'}</small>
    </button>`;
  };
  const card = (f) => {
    const marks = [0, 1].filter((i) => picks[i] === f.id).map((i) => `<em class="m j${i + 1}">J${i + 1}</em>`).join('');
    const quem = picks[0] === f.id ? 'j1' : picks[1] === f.id ? 'j2' : '';
    return `<button class="fruta ${quem}" data-fruta="${f.id}" style="--cor:${f.cor}">
      <img src="${f.icone}" alt="" loading="lazy"><span>${f.nome}</span>${marks}</button>`;
  };
  const draw = () => {
    sel.innerHTML = `
      ${side(0)}
      <header class="cab">
        <div class="marca">Fruto Perdido</div>
        <h1>Escolha sua fruta</h1>
        <p class="turno j${turn + 1}">Vez do Jogador ${turn + 1}</p>
      </header>
      <div class="area"><div class="grade">${FRUITS.map(card).join('')}</div></div>
      <footer class="rodape">
        <button data-acao="aleatoria" class="sec">Aleatória</button>
        <button data-acao="lutar" class="lutar" ${picks[0] && picks[1] ? '' : 'disabled'}>Lutar!</button>
      </footer>
      ${side(1)}`;
    fit();
  };

  // a grade escolhe quantas colunas deixam as frutas maiores no espaço disponível
  function fit() {
    const area = sel.querySelector('.area');
    if (!area || sel.hidden) return;
    const { width: w, height: h } = area.getBoundingClientRect();
    const gap = Math.max(5, Math.min(10, h * 0.018));
    let best = { cel: 0, cols: 8 };
    for (let cols = 4; cols <= 11; cols++) {
      const rows = Math.ceil(FRUITS.length / cols);
      const cel = Math.min((w - (cols - 1) * gap) / cols, (h - (rows - 1) * gap) / rows / 1.22);
      if (cel > best.cel) best = { cel, cols };
    }
    const grade = sel.querySelector('.grade');
    grade.style.setProperty('--cols', best.cols);
    grade.style.setProperty('--cel', `${Math.floor(Math.min(best.cel, 150))}px`);
    grade.style.setProperty('--gap', `${gap}px`);
  }
  window.addEventListener('resize', fit);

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
      const livres = FRUITS.filter((f) => f.id !== picks[1 - turn]);
      picks[turn] = livres[Math.floor(Math.random() * livres.length)].id;
      turn = 1 - turn;
    } else if (d.acao === 'lutar' && picks[0] && picks[1]) {
      close();
      onFight?.(picks.slice());
      return;
    }
    save(picks);
    draw();
    onChange?.(picks.slice());
  });

  function open() {
    turn = picks[0] && !picks[1] ? 1 : 0;
    sel.hidden = false;
    draw();
  }
  function close() {
    sel.hidden = true;
    onChange?.(picks.slice());
  }

  return {
    picks,
    open,
    close,
    get isOpen() {
      return !sel.hidden;
    },
    choose(i, id) {
      picks[i] = id;
      save(picks);
      if (!sel.hidden) draw();
      onChange?.(picks.slice());
    },
  };
}
