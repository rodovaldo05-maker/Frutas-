// HUD da luta no layout da arte de referência (peças geradas no SpriteCook, em src/assets/fighter/hud):
// retrato + barra de vida de cada jogador, emblema central, placas de fruta/estilo, barras de
// Fúria e Poder da Fruta, analógico e botões de ação (o Golpe Fatal muda com a fruta).
// Só visual e animação por enquanto: os botões tocam golpes no Jogador 1, sem dano.

import '@fontsource/cinzel/latin-900.css';
import '@fontsource/inter/latin-800.css';
import './fightHud.css';
import { fruitById } from './fruits.js';

const art = import.meta.glob('../assets/fighter/hud/*.png', { eager: true, query: '?url', import: 'default' });
const golpes = import.meta.glob('../assets/fighter/hud/golpe/*.png', { eager: true, query: '?url', import: 'default' });
const A = (n) => art[`../assets/fighter/hud/${n}.png`];
const golpeDe = (id) => golpes[`../assets/fighter/hud/golpe/${id}.png`] ?? A('botao_golpe');

// botões: [id, rótulo, sub-rótulo, arte]
const BUTTONS = [
  ['defesa', 'Defesa', '', 'botao_defesa'],
  ['transformar', 'Transformar', '', 'botao_transformar'],
  ['dash', 'Dash', '', 'botao_dash'],
  ['especial', 'Especial', '', 'botao_especial'],
  ['forte', 'Forte', '(Chutes)', 'botao_forte'],
  ['ataque', 'Ataque', '(Socos)', 'botao_ataque'],
  ['golpe', 'Golpe Fatal', '', 'botao_golpe'],
];

export function createFightHud({ onAction, onMove } = {}) {
  const el = document.createElement('div');
  el.id = 'luta-hud';
  el.innerHTML = `
    ${[0, 1].map((i) => `
    <div class="jog j${i + 1}">
      <div class="retrato"><canvas width="128" height="128"></canvas><img class="moldura" src="${A('moldura_retrato')}" alt=""></div>
      <div class="vida">
        <img class="quadro" src="${A('barra_vida')}" alt="">
        <span class="aba">Jogador ${i + 1}</span>
        <div class="trilho"><i class="cheio"></i><b class="pct">100%</b></div>
        <div class="trilho2"><i></i></div>
      </div>
      <div class="nivel"><img src="${A('placa_info')}" alt=""><span><b>Nv. 100</b> <em class="estilo"></em></span></div>
    </div>`).join('')}
    <div class="centro">
      <div class="logo">Fruto<br>Perdido</div>
      <div class="emblema"><img src="${A('emblema_centro')}" alt=""><span>∞</span></div>
    </div>
    <div class="placas">
      <div class="placa fruta"><img class="fundo" src="${A('placa_info')}" alt=""><span class="med"><img class="aro" src="${A('medalhao')}" alt=""><img class="ico" alt=""></span>
        <span class="txt"><span><b>Fruta:</b> <em class="nome-fruta"></em></span><span><b>Forma:</b> <em class="forma">Humana</em></span></span></div>
      <div class="placa estilo-luta"><img class="fundo" src="${A('placa_info')}" alt=""><span class="med"><img class="aro" src="${A('medalhao')}" alt=""><img class="ico" src="${A('botao_ataque')}" alt=""></span>
        <span class="txt"><span><b>Estilo de Luta:</b></span><span><em class="estilo"></em></span></span></div>
    </div>
    <div class="energias">
      <div class="energia furia"><img src="${A('barra_furia')}" alt=""><span class="rot">Fúria</span><div class="trilho"><i style="width:75%"></i></div><b class="pct">75%</b></div>
      <div class="energia poder"><img src="${A('barra_poder')}" alt=""><span class="rot">Poder da Fruta <small>(Despertar)</small></span><div class="trilho"><i style="width:100%"></i></div><b class="pct">100%</b></div>
    </div>
    <div class="analogico"><img class="base" src="${A('joystick_base')}" alt=""><img class="pino" src="${A('joystick_botao')}" alt=""></div>
    <div class="acoes">${BUTTONS.map(([id, rot, sub, img]) => `
      <button class="acao ${id}" data-acao="${id}"><img src="${A(img)}" alt=""><span>${rot}${sub ? `<small>${sub}</small>` : ''}</span></button>`).join('')}
    </div>`;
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
    moveStick(e);
  });
  stick.addEventListener('pointermove', (e) => e.pointerId === dragId && moveStick(e));
  const release = (e) => {
    if (e.pointerId !== dragId) return;
    dragId = null;
    pin.style.transform = 'translate(-50%, -50%)';
    onMove?.(0, 0);
  };
  stick.addEventListener('pointerup', release);
  stick.addEventListener('pointercancel', release);

  return {
    el,
    setVisible(v) {
      el.hidden = !v;
    },
    // fruta de cada jogador: ícone do Golpe Fatal (J1) e placa "Fruta"
    setFruits(picks) {
      const f1 = fruitById(picks[0]);
      $('.acao.golpe img').src = f1 ? golpeDe(f1.id) : A('botao_golpe');
      $('.placa.fruta .ico').src = f1 ? golpeDe(f1.id) : A('botao_transformar');
      $('.nome-fruta').textContent = f1?.nome ?? '—';
      players.forEach((p, i) => p.style.setProperty('--cor', fruitById(picks[i])?.cor ?? '#c9a24a'));
    },
    setStyles(names) {
      players.forEach((p, i) => (p.querySelector('.estilo').textContent = names[i]));
      $('.estilo-luta .estilo').textContent = names[0];
    },
    setForm(name) {
      $('.forma').textContent = name;
    },
    setHealth(i, v) {
      const p = Math.max(0, Math.min(1, v));
      players[i].querySelector('.cheio').style.width = `${p * 100}%`;
      players[i].querySelector('.pct').textContent = `${Math.round(p * 100)}%`;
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
