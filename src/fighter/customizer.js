// Tela de customização de personagem: faixa do título com corrente, botões redondos (Aleatório,
// Redefinir, Salvar), painel com Cabelo, Rosto/Expressão, Marcas/Cicatrizes (miniaturas 3D do
// próprio lutador), Cor do cabelo e Cor dos olhos, setas e pílula "Girar 360°" e o botão Confirmar.
// O lutador fica à esquerda, no pedestal do porto (customStage.js).

import './customizer.css';
import { HAIR_STYLES, FACES, MARKS, HAIR_COLORS, EYE_COLORS, DEFAULT_LOOK, randomLook } from './customLook.js';

const ICON = {
  dado: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="4" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="8" cy="8" r="1.7"/><circle cx="16" cy="8" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="8" cy="16" r="1.7"/><circle cx="16" cy="16" r="1.7"/></svg>',
  volta: '<svg viewBox="0 0 24 24"><path d="M12 4a8 8 0 1 1-7.4 5H2l3.6-4.4L9 9H6.8A6 6 0 1 0 12 6z"/></svg>',
  salvar: '<svg viewBox="0 0 24 24"><path d="M4 3h13l4 4v14H4zM7 5v5h9V5zm5 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z"/></svg>',
  esq: '<svg viewBox="0 0 24 24"><path d="M15 4 7 12l8 8 1.5-1.5L10 12l6.5-6.5z"/></svg>',
  dir: '<svg viewBox="0 0 24 24"><path d="M9 4l8 8-8 8-1.5-1.5L14 12 7.5 5.5z"/></svg>',
  giro: '<svg viewBox="0 0 24 24"><path d="M12 6c5 0 9 1.8 9 4.5 0 2-2.3 3.6-6 4.2v-2c2.5-.5 4-1.3 4-2.2C19 9 16 8 12 8s-7 1-7 2.5c0 1 1.9 1.9 4.6 2.3L8 11l1.4-1.4 4 4-4 4L8 16.2l1.5-1.5C5.8 14.2 3 12.6 3 10.5 3 7.8 7 6 12 6z"/></svg>',
  fechar: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="M5 12.5 10 17l9-10" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
};
const eyeIcon = (c) => `<svg viewBox="0 0 40 24"><path d="M2 12C8 3 32 3 38 12 32 21 8 21 2 12z" fill="#f4ecdc" stroke="#1a1418" stroke-width="2"/><circle cx="20" cy="12" r="7.5" fill="${c}" stroke="#1a1418" stroke-width="1.5"/><circle cx="20" cy="12" r="3.2" fill="#0a0608"/><circle cx="23" cy="9" r="1.8" fill="#fff"/></svg>`;

// cfg: { looks, preview(i, look), thumb(i, look) → dataURL|null, rotate(da), close(looks|null), player(i) }
export function createCustomizer(cfg) {
  const looks = cfg.looks.map((l) => ({ ...l }));
  let saved = looks.map((l) => ({ ...l }));
  let who = 0;
  const el = document.createElement('div');
  el.id = 'custom';
  el.hidden = true;
  document.body.appendChild(el);

  const thumbs = new Map(); // chave → imagem
  const keyOf = (kind, v, L) => `${who}|${kind}|${v}|${kind === 'cabelo' ? L.corCabelo : `${L.cabelo}|${L.corCabelo}|${L.corOlhos}|${kind === 'rosto' ? L.marca : L.rosto}`}`;
  const variant = (kind, v) => ({ ...looks[who], [kind]: v });

  const cell = (kind, [v, nome]) => {
    const L = looks[who];
    const src = thumbs.get(keyOf(kind, v, L));
    return `<button class="op ${L[kind] === v ? 'on' : ''}" data-k="${kind}" data-v="${v}" title="${nome}" aria-label="${nome}">
      ${src ? `<img src="${src}" alt="">` : '<i class="carrega"></i>'}<em>${nome}</em>${L[kind] === v ? `<b class="ok">${ICON.check}</b>` : ''}</button>`;
  };
  const section = (title, body, cls = '') => `<section class="sec ${cls}"><h3><span>${title}</span></h3>${body}</section>`;

  function draw() {
    const L = looks[who];
    el.innerHTML = `
      <header class="titulo"><div class="faixa"><i class="corrente"></i><h1>Customização de Personagem</h1><i class="corrente d"></i></div>
        <nav class="jog">${[0, 1].map((i) => `<button data-jog="${i}" class="${who === i ? 'on' : ''}">Jogador ${i + 1}</button>`).join('')}</nav></header>
      <button class="voltar" data-a="voltar" aria-label="Voltar">${ICON.fechar}</button>
      <div class="redondos">
        <button data-a="aleatorio"><span class="bola">${ICON.dado}</span><em>Aleatório</em></button>
        <button data-a="redefinir"><span class="bola">${ICON.volta}</span><em>Redefinir</em></button>
        <button data-a="salvar"><span class="bola">${ICON.salvar}</span><em>Salvar</em></button>
      </div>
      <aside class="painel">
        ${section('Cabelo', `<div class="grade g4">${HAIR_STYLES.map((o) => cell('cabelo', o)).join('')}</div>`)}
        ${section('Rosto / Expressão', `<div class="grade g6">${FACES.map((o) => cell('rosto', o)).join('')}</div>`)}
        ${section('Marcas / Cicatrizes', `<div class="grade g6">${MARKS.map((o) => cell('marca', o)).join('')}</div>`)}
        <div class="cores">
          ${section('Cor do Cabelo', `<div class="sws">${HAIR_COLORS.map((c) => `<button class="sw ${L.corCabelo === c ? 'on' : ''}" data-cor="corCabelo" data-v="${c}" style="--c:${c}" aria-label="${c}"></button>`).join('')}</div>`)}
          ${section('Cor dos Olhos', `<div class="olhos">${EYE_COLORS.map((c) => `<button class="olho ${L.corOlhos === c ? 'on' : ''}" data-cor="corOlhos" data-v="${c}" aria-label="${c}">${eyeIcon(c)}</button>`).join('')}</div>`)}
        </div>
      </aside>
      <div class="girar">
        <button class="seta" data-giro="-1" aria-label="Girar para a esquerda">${ICON.esq}</button>
        <span class="pilula">${ICON.giro}Girar 360°</span>
        <button class="seta" data-giro="1" aria-label="Girar para a direita">${ICON.dir}</button>
      </div>
      <button class="confirmar" data-a="confirmar"><span><b>Confirmar</b></span></button>
      <div class="aviso" hidden></div>`;
    queueThumbs();
  }

  // miniaturas: renderiza poucas por quadro (o celular não engasga)
  let queue = [];
  let raf = 0;
  function queueThumbs() {
    const L = looks[who];
    queue = [];
    for (const [kind, list] of [['cabelo', HAIR_STYLES], ['rosto', FACES], ['marca', MARKS]])
      for (const [v] of list) if (!thumbs.has(keyOf(kind, v, L))) queue.push([kind, v, keyOf(kind, v, L)]);
    if (queue.length && !raf) raf = requestAnimationFrame(pump);
  }
  function pump() {
    raf = 0;
    if (el.hidden) return;
    const t0 = performance.now();
    let any = false;
    while (queue.length && performance.now() - t0 < 24) {
      const [kind, v, key] = queue.shift();
      const src = cfg.thumb(who, variant(kind, v));
      if (src) {
        thumbs.set(key, src);
        any = true;
        const b = el.querySelector(`.op[data-k="${kind}"][data-v="${v}"]`);
        if (b) b.querySelector('img, .carrega').outerHTML = `<img src="${src}" alt="">`;
      }
    }
    if (thumbs.size > 400) thumbs.clear();
    if (queue.length) raf = requestAnimationFrame(pump);
    else if (any) cfg.preview(who, looks[who]); // devolve o visual escolhido ao lutador
  }

  function toast(text) {
    const a = el.querySelector('.aviso');
    a.textContent = text;
    a.hidden = false;
    a.classList.remove('vai');
    void a.offsetWidth;
    a.classList.add('vai');
  }

  function set(changes) {
    Object.assign(looks[who], changes);
    cfg.preview(who, looks[who]);
    draw();
  }

  el.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if (d.k) set({ [d.k]: d.v });
    else if (d.cor) set({ [d.cor]: d.v });
    else if (d.jog) {
      who = Number(d.jog);
      cfg.player(who);
      draw();
    } else if (d.a === 'aleatorio') set(randomLook());
    else if (d.a === 'redefinir') set({ ...DEFAULT_LOOK });
    else if (d.a === 'salvar') {
      saved = looks.map((l) => ({ ...l }));
      cfg.save(saved);
      toast('Visual salvo!');
    } else if (d.a === 'confirmar') {
      saved = looks.map((l) => ({ ...l }));
      close(saved);
    } else if (d.a === 'voltar') {
      looks.forEach((l, i) => Object.assign(l, saved[i]));
      close(null);
    }
  });
  // segurar as setas gira sem parar
  let hold = 0;
  let holdDir = 0;
  const spin = () => {
    cfg.rotate(holdDir * 0.06);
    hold = requestAnimationFrame(spin);
  };
  el.addEventListener('pointerdown', (e) => {
    const b = e.target.closest('[data-giro]');
    if (!b) return;
    holdDir = Number(b.dataset.giro);
    cancelAnimationFrame(hold);
    spin();
  });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(ev, () => cancelAnimationFrame(hold));

  function open(i = who) {
    who = i;
    el.hidden = false;
    cfg.player(who);
    draw();
  }
  function close(result) {
    el.hidden = true;
    cancelAnimationFrame(hold);
    cfg.close(result);
  }
  return {
    open,
    get isOpen() {
      return !el.hidden;
    },
    get looks() {
      return looks;
    },
    get who() {
      return who;
    },
  };
}
