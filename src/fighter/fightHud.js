// HUD da luta no layout da arte de referência (peças geradas no SpriteCook, em src/assets/fighter/hud):
// cada jogador tem retrato + barra de vida + placa de nível/estilo + placa da fruta; no centro o
// emblema; embaixo as barras de Fúria e Poder, o analógico e os botões de ação em arco em volta do
// Golpe Fatal. Só visual e animação por enquanto: os botões tocam golpes no Jogador 1, sem dano.

import '@fontsource/cinzel/latin-900.css';
import '@fontsource/inter/latin-800.css';
import './fightHud.css';
import { fruitById } from './fruits.js';
import { baseArt as A, themedPiece, layoutOf } from './fruitThemes.js';

// botões: [id, rótulo, sub-rótulo, arte]
const BUTTONS = [
  ['transformar', 'Transformar', '', 'botao_transformar'],
  ['defesa', 'Defesa', '', 'botao_defesa'],
  ['dash', 'Dash', '', 'botao_dash'],
  ['forte', 'Forte', '(Chutes)', 'botao_forte'],
  ['especial', 'Especial', '', 'botao_especial'],
  ['ataque', 'Ataque', '(Socos)', 'botao_ataque'],
  ['golpe', 'Golpe Fatal', '', 'botao_golpe'],
];

const VIDA_VARS = ['--t-top', '--t-h', '--t-l', '--t-r', '--aba-top', '--aba-l', '--t2', '--vida-h'];

export function createFightHud({ onAction, onMove } = {}) {
  const el = document.createElement('div');
  el.id = 'luta-hud';
  el.innerHTML = `
    ${[0, 1].map((i) => `
    <div class="jog j${i + 1}">
      <div class="retrato"><canvas width="128" height="128"></canvas><img class="moldura" data-peca="moldura_retrato" data-j="${i}" src="${A('moldura_retrato')}" alt=""></div>
      <div class="vida">
        <img class="quadro" data-peca="barra_vida" data-j="${i}" src="${A('barra_vida')}" alt="">
        <span class="aba">Jogador ${i + 1}</span>
        <div class="trilho"><i class="perda"></i><i class="cheio"></i><b class="pct">100%</b></div>
        <div class="trilho2"><i></i></div>
      </div>
      <div class="nivel"><div class="fundo" data-peca="placa_info" data-j="${i}"></div><span><b>Nv. 100</b><em class="estilo"></em></span></div>
      <div class="placa fruta"><div class="fundo" data-peca="placa_info" data-j="${i}"></div>
        <span class="med"><img class="aro" data-peca="medalhao" data-j="${i}" src="${A('medalhao')}" alt=""><img class="ico" alt=""></span>
        <span class="txt"><b class="nome-fruta">—</b><em>Forma <span class="forma">Humana</span></em></span></div>
    </div>`).join('')}
    <div class="centro">
      <div class="logo">Fruto<br>Perdido</div>
      <div class="emblema"><img src="${A('emblema_centro')}" alt=""><span>∞</span></div>
    </div>
    <div class="energias">
      <div class="energia furia"><img src="${A('barra_furia')}" alt=""><span class="rot">Fúria</span><div class="trilho"><i style="width:0%"></i></div><b class="pct">0%</b></div>
      <div class="energia poder"><img data-peca="barra_poder" data-j="0" src="${A('barra_poder')}" alt=""><span class="rot">Poder da Fruta <small>(Despertar)</small></span><div class="trilho"><i style="width:50%"></i></div><b class="pct">50%</b></div>
    </div>
    <div class="analogico"><img class="base" src="${A('joystick_base')}" alt=""><img class="pino" src="${A('joystick_botao')}" alt=""></div>
    <div class="acoes">${BUTTONS.map(([id, rot, sub, img]) => `
      <button class="acao ${id}" data-acao="${id}" aria-label="${rot}"><i class="recarga"></i><img data-peca="${img}" data-j="0" src="${A(img)}" alt=""><span>${rot}${sub ? `<small>${sub}</small>` : ''}</span></button>`).join('')}
    </div>
    <div class="aviso" hidden></div>
    <div class="numeros"></div>
    <div class="poder-nome j1" hidden></div><div class="poder-nome j2" hidden></div>`;
  document.body.appendChild(el);

  const $ = (s) => el.querySelector(s);
  const players = [el.querySelector('.j1'), el.querySelector('.j2')];

  // botões de ação
  el.querySelectorAll('.acao').forEach((b) => {
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      b.classList.add('apertado');
      onAction?.(b.dataset.acao);
    });
    const solta = () => b.classList.remove('apertado');
    b.addEventListener('pointerup', solta);
    b.addEventListener('pointerleave', solta);
    b.addEventListener('pointercancel', solta);
  });

  // analógico: o pino segue o dedo dentro da base; devolve direção -1..1
  const stick = $('.analogico');
  const pin = $('.pino');
  let dragId = null;
  const moveStick = (e) => {
    const r = stick.getBoundingClientRect();
    const R = r.width * 0.32;
    let dx = e.clientX - (r.left + r.width / 2);
    let dy = e.clientY - (r.top + r.height / 2);
    const d = Math.hypot(dx, dy);
    if (d > R) {
      dx *= R / d;
      dy *= R / d;
    }
    pin.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    onMove?.(dx / R, dy / R);
  };
  stick.addEventListener('pointerdown', (e) => {
    dragId = e.pointerId;
    stick.setPointerCapture(e.pointerId);
    stick.classList.add('ativo');
    moveStick(e);
  });
  stick.addEventListener('pointermove', (e) => e.pointerId === dragId && moveStick(e));
  const release = (e) => {
    if (e.pointerId !== dragId) return;
    dragId = null;
    stick.classList.remove('ativo');
    pin.style.transform = 'translate(-50%, -50%)';
    onMove?.(0, 0);
  };
  stick.addEventListener('pointerup', release);
  stick.addEventListener('pointercancel', release);

  // aviso grande no meio da tela ("Lute!")
  const aviso = $('.aviso');
  let avisoTimer = 0;

  const energy = {};
  const btnState = {};
  const nums = $('.numeros');
  const skillTimers = [0, 0];

  return {
    el,
    // barras de Fúria e Poder do Jogador 1 (0..1)
    setEnergy(kind, v) {
      const pct = Math.round(Math.max(0, Math.min(1, v)) * 100);
      if (energy[kind] === pct) return;
      energy[kind] = pct;
      const box = $(`.energia.${kind}`);
      box.querySelector('.trilho i').style.width = `${pct}%`;
      box.querySelector('.pct').textContent = `${pct}%`;
      box.classList.toggle('cheia', pct >= 100);
    },
    // estado dos botões: ok (pode usar), cd (recarga 0..1), pronto (brilha), ativo
    setButtons(map) {
      for (const [id, st] of Object.entries(map)) {
        const key = `${st.ok ? 1 : 0}${st.pronto ? 1 : 0}${st.ativo ? 1 : 0}${Math.ceil((st.cd ?? 0) * 20)}`;
        if (btnState[id] === key) continue;
        btnState[id] = key;
        const b = $(`.acao.${id}`);
        b.classList.toggle('bloq', !st.ok);
        b.classList.toggle('pronto', !!st.pronto);
        b.classList.toggle('ativo', !!st.ativo);
        b.style.setProperty('--cd', Math.max(0, Math.min(1, st.cd ?? 0)));
      }
    },
    // número de dano/cura que sobe e some (posição em pixels da tela)
    popup(text, x, y, kind = 'dano') {
      const n = document.createElement('b');
      n.className = `num ${kind}`;
      n.textContent = text;
      n.style.left = `${x + (Math.random() - 0.5) * 30}px`;
      n.style.top = `${y}px`;
      nums.appendChild(n);
      setTimeout(() => n.remove(), 900);
    },
    // nome do poder usado, no lado do jogador
    skill(i, name, fatal = false) {
      const b = $(`.poder-nome.j${i + 1}`);
      b.textContent = name;
      b.hidden = false;
      b.classList.toggle('fatal', fatal);
      b.classList.remove('anima');
      void b.offsetWidth;
      b.classList.add('anima');
      clearTimeout(skillTimers[i]);
      skillTimers[i] = setTimeout(() => (b.hidden = true), 1600);
    },
    setVisible(v) {
      el.hidden = !v;
    },
    // cada fruta tem seu conjunto: bordas/placas do lado de cada jogador e botões/poder do J1
    setFruits(picks) {
      el.querySelectorAll('[data-peca]').forEach((node) => {
        const t = themedPiece(picks[Number(node.dataset.j)], node.dataset.peca);
        if (node.tagName === 'IMG') node.src = t.src;
        else node.style.borderImageSource = `url("${t.src}")`;
        node.style.filter = t.filter;
        node.classList.toggle('proprio', t.proprio);
      });
      players.forEach((p, i) => {
        const L = layoutOf(picks[i]);
        for (const k of VIDA_VARS) p.style.removeProperty(k);
        for (const [k, v] of Object.entries(L.vida ?? {})) p.style.setProperty(k, v);
        p.style.setProperty('--placa-k', L.placa?.k ?? 0.88);
        p.style.setProperty('--placa-corte', L.placa?.corte ?? '0 14%');
        const f = fruitById(picks[i]);
        p.style.setProperty('--cor', f?.cor ?? '#c9a24a');
        const ico = p.querySelector('.fruta .ico');
        ico.hidden = !f;
        if (f) ico.src = f.icone;
        p.querySelector('.nome-fruta').textContent = f?.nome ?? 'Sem fruta';
      });
      el.style.setProperty('--cor-botao', fruitById(picks[0])?.cor ?? '#ffd75a');
    },
    setStyles(names) {
      players.forEach((p, i) => (p.querySelector('.estilo').textContent = names[i]));
    },
    // marca de 50% na barra de Fúria (a fruta do jogador tem forma Híbrida)
    setFuryMark(on) {
      el.querySelector('.energia.furia').classList.toggle('marca', !!on);
    },
    setForm(name, i = 0) {
      players[i].querySelector('.forma').textContent = name;
      players[i].classList.toggle('transformado', name !== 'Humana');
    },
    setHealth(i, v) {
      const p = Math.max(0, Math.min(1, v));
      const bar = players[i];
      bar.querySelector('.cheio').style.width = `${p * 100}%`;
      bar.querySelector('.perda').style.width = `${p * 100}%`;
      bar.querySelector('.pct').textContent = `${Math.round(p * 100)}%`;
      bar.classList.toggle('critico', p <= 0.25);
    },
    announce(text, ms = 1300) {
      aviso.textContent = text;
      aviso.hidden = false;
      aviso.classList.remove('anima');
      void aviso.offsetWidth;
      aviso.classList.add('anima');
      clearTimeout(avisoTimer);
      avisoTimer = setTimeout(() => (aviso.hidden = true), ms);
    },
    // retrato desenhado a partir do lutador 3D (canvas de origem já com a imagem)
    setPortrait(i, source, sx, sy, sw, sh) {
      const c = players[i].querySelector('canvas');
      const g = c.getContext('2d');
      g.clearRect(0, 0, c.width, c.height);
      g.drawImage(source, sx, sy, sw, sh, 0, 0, c.width, c.height);
    },
  };
}
