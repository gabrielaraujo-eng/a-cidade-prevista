// Telas fora da sala.
import { el, button } from './dom.js';
import { LEVELS, LEVEL_IDS } from '../ai/difficulty.js';
import { ROOMS, SECTORS, roomById } from '../rooms/index.js';
import { isDone, isUnlocked } from '../storage.js';
import * as storage from '../storage.js';
import { play } from '../audio.js';

const page = (section, className, title, ...content) => {
  section.className = `panel ${className}`;
  section.replaceChildren(el('h1', {}, title), ...content.flat().filter(Boolean));
};

// Confirmação em dois toques, sem janelas do navegador.
function twoStep(label, confirmLabel, action, attrs = {}) {
  let armed = false;
  const b = button(label, () => {
    if (!armed) { armed = true; b.textContent = confirmLabel; b.classList.add('armed'); return; }
    armed = false;
    action(b);
  }, attrs);
  b.addEventListener('blur', () => { armed = false; b.textContent = label; b.classList.remove('armed'); });
  return b;
}

export function createScreens(app) {
  const back = () => button('Voltar', () => app.router.back(), { class: 'back' });
  const levelName = () => LEVELS[app.data.settings.level].name;

  function levelPicker() {
    return el('fieldset', { class: 'levels' },
      el('legend', {}, 'Dificuldade'),
      LEVEL_IDS.map((id) => {
        const input = el('input', { type: 'radio', name: 'level', value: id, onchange: () => app.setLevel(id) });
        input.checked = app.data.settings.level === id;
        return el('label', { class: 'level' }, input,
          el('span', {}, el('b', {}, LEVELS[id].name), el('small', {}, LEVELS[id].text)));
      }),
      el('p', { class: 'small' }, 'As regras, as unidades, o Bloqueio e as cargas são iguais em todos os níveis. Trocar de nível reinicia a sala em andamento.'));
  }

  return {
    menu(section) {
      const { progress } = app.data;
      const canContinue = progress.started;
      const start = () => { app.newCampaign(); app.startRoom(ROOMS[0].id); };
      page(section, 'menu', 'A Cidade Prevista',
        el('p', { class: 'lead' }, 'Puzzle tático em turnos. A cidade anuncia o que fará e tenta adivinhar o que você fará.'),
        el('nav', { class: 'stack' },
          canContinue && button(`Continuar: ${roomById(progress.current).name}`,
            () => app.startRoom(progress.current), { class: 'primary', 'data-autofocus': true }),
          canContinue
            ? twoStep('Iniciar', 'Apagar o progresso e iniciar?', start)
            : button('Iniciar', start, { class: 'primary', 'data-autofocus': true }),
          button('Salas', () => app.router.go('map')),
          button(`Dificuldade: ${levelName()}`, () => app.router.go('difficulty')),
          button('Como jogar', () => app.router.go('howto')),
          button('Configurações', () => app.router.go('settings')),
          button('Créditos', () => app.router.go('credits'))),
        el('p', { class: 'small' }, 'Campanha completa: 10 salas, cada uma com uma regra própria.'),
        !storage.available && el('p', { class: 'warning' }, 'Este navegador bloqueou o armazenamento. O jogo funciona, mas o progresso não será salvo.'),
        storage.recovered && el('p', { class: 'warning' }, 'Os dados salvos estavam ilegíveis e foram reiniciados.'));
    },

    difficulty(section) {
      page(section, 'difficulty', 'Dificuldade', levelPicker(), back());
    },

    map(section) {
      const { progress } = app.data;
      const tiles = SECTORS.map((name, i) => {
        const id = i + 1;
        const def = roomById(id);
        const number = el('span', { class: 'stamp' }, `Setor ${String(id).padStart(2, '0')}`);
        if (!def) {
          return el('li', { class: 'sector unbuilt' }, number, el('b', {}, name), el('small', {}, 'Em obra'));
        }
        if (!isUnlocked(progress, id)) {
          return el('li', { class: 'sector locked' }, number, el('b', {}, name), el('small', {}, 'Bloqueado: vença a sala anterior'));
        }
        const best = Object.entries(progress.best[id] || {});
        return el('li', { class: `sector open ${isDone(progress, id) ? 'done' : ''}` },
          el('button', { type: 'button', onclick: () => app.startRoom(id), 'data-autofocus': id === progress.current },
            number, el('b', {}, name),
            el('small', {}, best.length ? best.map(([l, t]) => `${LEVELS[l]?.name}: ${t} turnos`).join(' · ') : 'Liberado')),
          progress.records[id] && el('details', {}, el('summary', {}, 'Registro'), el('p', {}, def.record)));
      });
      page(section, 'map', 'Salas', el('ol', { class: 'sectors' }, tiles), back());
    },

    howto(section) {
      const item = (cls, title, text) => el('li', {}, el('span', { class: `swatch ${cls}`, 'aria-hidden': 'true' }), el('span', {}, el('b', {}, title), ' ', text));
      page(section, 'howto', 'Como jogar',
        el('h2', {}, 'Cada turno'),
        el('ol', { class: 'plain' },
          el('li', {}, 'A máquina anuncia a ordem que executará após sua ação. Ela pode aprender seus hábitos, mas não mostra onde acha que você vai se mover.'),
          el('li', {}, 'Você faz uma ação: mover, esperar ou lançar o Eco.'),
          el('li', {}, 'Se chegou à saída, venceu na hora.'),
          el('li', {}, 'A ordem anunciada é executada. Se ficou impossível, falha sem substituição.'),
          el('li', {}, 'Quem termina o turno ao lado de um Perseguidor (cima, baixo, esquerda ou direita) é capturado.'),
          el('li', {}, 'O Bloqueio avança 1. Se encher, a sala fecha.')),
        el('h2', {}, 'Eco'),
        el('p', {}, 'Lance em linha reta, a até 3 casas, sem atravessar quadras. A ordem já anunciada não muda. Nas duas ordens seguintes, se algum Perseguidor a até 3 passos do sinal puder se aproximar, a máquina é obrigada a fazer um desses movimentos. Quem já está no sinal não sai dele enquanto durar.'),
        el('h2', {}, 'Mecânicas das salas'),
        el('p', {}, 'Painéis abrem eclusas. Sentinelas varrem 90° por turno, depois da ação da máquina; seus feixes não atravessam paredes, portas fechadas ou blocos. Sensores aceleram o Bloqueio e algumas salas exigem uma detecção controlada; núcleos podem ser objetivos obrigatórios; marcas falsas atraem perseguidores por quatro ordens; quadras móveis podem ser empurradas.'),
        el('h2', {}, 'Símbolos'),
        el('ul', { class: 'symbols' },
          item('s-player', 'Você:', 'círculo com anel.'),
          item('s-unit', 'Perseguidor:', 'losango com olho.'),
          item('s-order', 'Ordem:', 'seta cheia. Não muda depois de anunciada.'),
          item('s-danger', 'Captura:', 'hachura onde não se pode terminar este turno.'),
          item('s-echo', 'Eco:', 'anéis; os pontos mostram até onde ele é ouvido.'),
          item('s-exit', 'Saída:', 'quadro com setas. Unidades não a ocupam; pode exigir núcleos.')),
        el('h2', {}, 'Controles'),
        el('p', {}, 'Teclado: setas ou WASD movem; Espaço espera; Q usa o Eco (setas escolhem a casa); I inspeciona; Enter confirma; Esc cancela ou pausa; R reinicia.'),
        el('p', {}, 'Toque ou mouse: toque numa casa vizinha para mover e em você para esperar. Com a confirmação ligada, o primeiro toque mostra o resultado exato e o segundo confirma.'),
        el('h2', {}, 'O que a máquina sabe'),
        el('p', {}, 'Ela conhece o tabuleiro, sua posição e o histórico das suas ações dentro do jogo. Nunca recebe a ação que você ainda não confirmou. Os hábitos valem entre tentativas da mesma sala e nível, enquanto a página estiver aberta.'),
        back());
    },

    settings(section) {
      const s = app.data.settings;
      const toggle = (key, label) => {
        const input = el('input', { type: 'checkbox', onchange: (e) => app.setSetting(key, e.target.checked) });
        input.checked = !!s[key];
        return el('label', { class: 'toggle' }, input, label);
      };
      const volume = el('input', { type: 'range', min: 0, max: 1, step: 0.05, value: s.volume, oninput: (e) => app.setSetting('volume', +e.target.value), onchange: () => play('select') });
      page(section, 'settings', 'Configurações',
        levelPicker(),
        el('h2', {}, 'Som'),
        el('label', { class: 'slider' }, 'Volume', volume),
        toggle('muted', 'Sem som'),
        el('h2', {}, 'Acessibilidade e controles'),
        toggle('confirm', 'Confirmar cada ação (mostra a prévia antes)'),
        toggle('reduceMotion', 'Reduzir movimento'),
        toggle('contrast', 'Alto contraste'),
        toggle('bigText', 'Texto maior'),
        el('p', { class: 'small' }, 'As teclas estão listadas em Como jogar.'),
        el('h2', {}, 'Dados'),
        el('div', { class: 'stack' },
          button('Apagar o que a máquina aprendeu', (e) => { app.clearProfile(); e.target.textContent = 'Hábitos apagados'; }),
          twoStep('Apagar progresso', 'Confirmar: apagar progresso?', (b) => { app.eraseProgress(); b.textContent = 'Progresso apagado'; b.classList.remove('armed'); })),
        back());
    },

    credits(section) {
      page(section, 'credits', 'Créditos',
        el('p', { class: 'author' }, 'Gabriel Lúcio de Araújo'),
        el('p', {}, el('a', { href: 'https://github.com/gabrielaraujo-eng', target: '_blank', rel: 'noopener' }, 'github.com/gabrielaraujo-eng')),
        back());
    },

    ending(section) {
      const rows = ROOMS.map((r) => {
        const best = Object.entries(app.data.progress.best[r.id] || {});
        return el('li', {}, `${r.name}: ${best.map(([l, t]) => `${LEVELS[l]?.name}, ${t} turnos`).join(' · ')}`);
      });
      page(section, 'ending', 'Fim da campanha',
        el('div', { class: 'unmapped', 'aria-hidden': 'true' }, Array.from({ length: 25 }, (_, i) => el('i', { style: `--n:${i}` }))),
        el('p', {}, 'Dez setores deixaram de obedecer à planta.'),
        el('ul', { class: 'plain' }, rows),
        el('div', { class: 'stack' },
          button('Mapa', () => app.router.go('map'), { class: 'primary', 'data-autofocus': true }),
          button('Menu', () => app.router.reset('menu'))));
    },
  };
}
