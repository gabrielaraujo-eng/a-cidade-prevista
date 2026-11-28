// Tela de jogo: informações, ações, prévia, pausa e resultado.
import { el, button } from './dom.js';
import { createBoard, cellName } from './board.js';
import { applyTurn, playerActions, actionKey, dangerCells } from '../game/rules.js';
import { REASONS } from '../ai/explain.js';
import { LEVELS } from '../ai/difficulty.js';
import { ROOMS } from '../rooms/index.js';
import { play } from '../audio.js';

const lowerFirst = (t) => t[0].toLowerCase() + t.slice(1);

export function describeOrder(room, order) {
  if (order.type === 'hold') return 'Manter posição';
  if (order.type === 'rotate') return `Sentinela ${order.sentinel + 1}: girar para ${['norte', 'leste', 'sul', 'oeste'][order.to]}`;
  const who = room.unitStarts.length > 1 ? `Perseguidor ${order.unit + 1}` : 'Perseguidor';
  return `${who}: ${cellName(room, order.from)} → ${cellName(room, order.to)}`;
}

function describeAction(room, a) {
  if (a.type === 'wait') return 'Esperar';
  if (a.type === 'push') return `Empurrar quadra de ${cellName(room, a.to)} para ${cellName(room, a.blockTo)}`;
  return `${a.type === 'move' ? 'Mover para' : 'Eco em'} ${cellName(room, a.to)}`;
}

export function createGameScreen(section, app) {
  let session, board, selected, mode, cursor, ui, lastPhase, lastLogged, newRecord;

  const confirmNeeded = () => app.data.settings.confirm;

  function mount(next) {
    session = next;
    const { room, roomDef } = session;
    selected = null; mode = 'move'; cursor = -1; lastPhase = null; lastLogged = null; newRecord = null;
    board = createBoard(room, { onCell, onHover });

    ui = {
      turn: el('b'), lockText: el('b'), milestone: el('p', { class: 'milestone' }), lockBar: el('div', { class: 'lock-bar', 'aria-hidden': 'true' }),
      order: el('p', { class: 'order-text' }), reason: el('p', { class: 'reason' }),
      status: el('p', { class: 'status', role: 'status', 'aria-live': 'polite' }),
      note: el('p', { class: 'note' }), log: el('ol', { class: 'log' }),
      info: el('p', { class: 'info', 'aria-live': 'polite' }),
      retry: button('Tentar a análise de novo', () => session.retry(), { class: 'primary', hidden: true }),
      wait: button('Esperar', () => choose({ type: 'wait' }), { 'data-key': 'Espaço' }),
      echo: button('Eco', () => toggleMode('echo'), { 'data-key': 'Q' }),
      inspect: button('Inspecionar', () => toggleMode('inspect'), { 'data-key': 'I' }),
      confirm: button('Confirmar', () => commit(), { class: 'primary', 'data-key': 'Enter' }),
      cancel: button('Cancelar', () => cancel(), { 'data-key': 'Esc' }),
      dialog: el('dialog', { class: 'sheet', 'aria-labelledby': 'dialog-title' }),
    };
    ui.dialog.addEventListener('cancel', (e) => {
      e.preventDefault();
      if (ui.dialog.dataset.kind === 'pause') resume();
    });
    ui.echo.hidden = !roomDef.echo;

    section.replaceChildren(
      el('header', { class: 'hud' },
        el('div', { class: 'hud-title' },
          el('span', { class: 'stamp' }, `Setor ${String(roomDef.id).padStart(2, '0')}`),
          el('h1', {}, roomDef.name),
          el('p', {}, roomDef.objective)),
        el('div', { class: 'hud-buttons' },
          button('Reiniciar', () => restart(), { 'data-key': 'R' }),
          button('Pausa', () => openPause(), { 'data-key': 'Esc' }))),
      el('div', { class: 'play' },
        el('div', { class: 'board-wrap' }, board.element),
        el('aside', { class: 'side' },
          el('div', { class: 'meters' },
            el('p', {}, 'Turno ', ui.turn),
            el('p', {}, 'Bloqueio ', ui.lockText),
            ui.milestone,
            ui.lockBar),
          el('div', { class: 'machine' },
            el('h2', {}, 'Ordem após sua ação'), ui.order, ui.reason),
          ui.status, ui.retry,
          el('div', { class: 'actions' }, ui.wait, ui.echo, ui.inspect, ui.confirm, ui.cancel),
          ui.info, ui.note,
          el('details', { class: 'history' }, el('summary', {}, 'Últimos turnos'), ui.log),
          el('p', { class: 'legend' },
            el('span', { class: 'key key-order' }, 'ordem'),
            el('span', { class: 'key key-danger' }, 'captura'),
            el('span', { class: 'key key-exit' }, 'saída')))),
      ui.dialog,
    );
    session.start();
  }

  function update() {
    if (!session || !ui) return;
    const { room, roomDef, state, plan, phase } = session;
    const progress = app.data.progress;

    if (session.last && session.last !== lastLogged) {
      lastLogged = session.last;
      const { info, order, guessed, action } = session.last;
      play(action.type === 'echo' ? 'echo' : order.type === 'move' && !info.orderFailed ? 'order' : 'step');
      const events = [
        info.objectiveCollected && 'Núcleo recolhido.',
        info.doorToggled && `Eclusa ${session.state.d & 1 ? 'aberta' : 'fechada'}.`,
        info.sensorTriggered && 'Sensor disparado: o Bloqueio avançou mais.',
        info.decoyTriggered && 'Trilha falsa ativada: o perseguidor vai segui-la.',
      ].filter(Boolean).join(' ');
      ui.outcome = `${info.orderFailed ? 'A ordem falhou: o caminho estava ocupado.'
        : guessed ? 'A máquina previu sua ação.' : 'Você fugiu da previsão.'}${events ? ` ${events}` : ''}`;
    }
    if (!session.last) ui.outcome = roomDef.intro;

    if (state.p === room.recordCell && !progress.records[roomDef.id]) {
      progress.records[roomDef.id] = true;
      newRecord = roomDef.record;
      app.persist();
    }

    ui.turn.textContent = session.turn;
    const ratio = state.lk / room.lock;
    const alert = ratio >= 0.8 ? 'Crítico' : ratio >= 0.5 ? 'Atento' : 'Calmo';
    ui.lockText.textContent = `${state.lk}/${room.lock} · ${alert}`;
    ui.lockBar.dataset.level = alert;
    ui.lockBar.replaceChildren(...Array.from({ length: room.lock }, (_, i) => el('i', { class: i < state.lk ? 'on' : '' })));
    const goals = [];
    if (room.objectiveCells.length) goals.push(`Núcleos ${room.objectiveCells.filter((_, i) => state.o & (1 << i)).length}/${room.objectiveCells.length}`);
    if (room.requiresDoorOpen) goals.push(`Eclusa ${state.d & 1 ? 'aberta' : 'fechada'}`);
    if (room.requiresDecoy) goals.push(`Isca ${state.fx ? 'plantada' : 'pendente'}`);
    if (room.requiresPush) goals.push(`Empurrões ${state.pu}`);
    if (room.sensorLimit) goals.push(`Alarme ${state.al}/${room.sensorLimit}${room.requiresSensor && state.al === 0 ? ' · registre 1' : ''}`);
    ui.milestone.hidden = !goals.length;
    ui.milestone.textContent = goals.join(' · ');

    ui.order.textContent = plan ? describeOrder(room, plan.order) : phase === 'thinking' ? 'Analisando…' : '—';
    ui.reason.textContent = plan ? REASONS[plan.reason] : '';

    ui.note.textContent = newRecord ? `Registro encontrado. ${newRecord}` : ui.outcome;
    ui.note.classList.toggle('record-found', !!newRecord);

    ui.retry.hidden = phase !== 'error';
    const ready = phase === 'ready';
    ui.wait.disabled = !ready;
    ui.echo.disabled = !ready || state.ch === 0 || state.el > 0;
    ui.echo.textContent = `Eco (${state.ch})`;
    ui.inspect.disabled = !ready;
    ui.echo.setAttribute('aria-pressed', mode === 'echo');
    ui.inspect.setAttribute('aria-pressed', mode === 'inspect');
    ui.confirm.hidden = !selected;
    ui.cancel.hidden = !selected && mode === 'move';

    ui.status.textContent = phase === 'error'
      ? `A análise falhou (${session.error}). A máquina não foi enfraquecida; tente de novo.`
      : phase === 'thinking' ? 'A máquina está analisando.'
      : selected ? previewText()
      : mode === 'echo' ? 'Escolha onde lançar o Eco.'
      : mode === 'inspect' ? 'Inspecionando: toque numa casa ou use as setas.'
      : ready ? 'Sua vez.' : '';
    ui.status.dataset.tone = selected && ready ? applyTurn(room, state, selected, plan.order).state.status : '';

    ui.log.replaceChildren(...session.log.slice(0, 6).map((t) =>
      el('li', {}, `Turno ${t.turn}: você, ${lowerFirst(describeAction(room, t.action))}; máquina, ${lowerFirst(describeOrder(room, t.order))}${t.info.orderFailed ? ' (falhou)' : ''}.`)));

    const targets = !ready ? [] : playerActions(room, state)
      .filter((a) => (mode === 'echo' ? a.type === 'echo' : mode === 'move' && (a.type === 'move' || a.type === 'push')))
      .map((a) => a.to);
    board.render({
      state, plan: ready ? plan : null, selected: ready ? selected : null, cursor, targets, mode,
      captors: state.status === 'captured' ? session.last.info.captors : null,
      sentries: state.status === 'captured' ? session.last.info.sentries : null,
      showRecord: !progress.records[roomDef.id],
    });

    if (phase === 'over' && lastPhase !== 'over') finish();
    lastPhase = phase;
  }

  function previewText() {
    const { room, state, plan } = session;
    const { state: next, info } = applyTurn(room, state, selected, plan.order);
    const result = {
      won: 'você alcança a saída.', captured: info.sentries.length ? 'o feixe da sentinela alcança você.' : 'você será CAPTURADO.', locked: 'o Bloqueio fecha: derrota.',
      play: info.orderFailed ? 'seguro, e a ordem vai falhar.' : 'seguro neste turno.',
    }[next.status];
    return `${describeAction(room, selected)}: ${result}${confirmNeeded() ? ' Repita ou confirme.' : ''}`;
  }

  function findAction(a) {
    return playerActions(session.room, session.state).find((b) => actionKey(a) === actionKey(b)
      || ((a.type === 'move' || a.type === 'push') && (b.type === 'move' || b.type === 'push') && a.to === b.to));
  }

  function choose(action) {
    if (session.phase !== 'ready') return;
    const legal = findAction(action);
    if (!legal) return;
    const same = selected && actionKey(selected) === actionKey(legal);
    if (!confirmNeeded() || same) { selected = legal; commit(); return; }
    selected = legal;
    play('select');
    update();
  }

  function commit() {
    if (!selected) return;
    const action = selected;
    selected = null; mode = 'move'; cursor = -1; newRecord = null; ui.info.textContent = '';
    session.act(action);
  }

  function cancel() {
    selected = null; mode = 'move'; cursor = -1; ui.info.textContent = '';
    update();
  }

  function toggleMode(next) {
    if (session.phase !== 'ready') return;
    const on = mode !== next;
    cancel();
    if (!on || (next === 'echo' && ui.echo.disabled)) return;
    mode = next;
    if (mode === 'inspect') { cursor = session.state.p; ui.info.textContent = inspectText(cursor); }
    update();
  }

  function inspectText(c) {
    const { room, state, plan } = session;
    const parts = [];
    if (room.walls[c]) parts.push('quadra: intransponível');
    else parts.push('rua');
    if (c === state.p) parts.push('você está aqui');
    if (state.u.includes(c)) parts.push('Perseguidor: captura quem terminar o turno em casa vizinha');
    if (room.doorSet.has(c)) parts.push(state.d & 1 ? 'eclusa aberta' : 'eclusa fechada; acione um painel');
    if (room.switchSet.has(c)) parts.push('painel: ao entrar, alterna o estado das portas');
    if (room.objectiveBits.has(c)) parts.push(state.o & room.objectiveBits.get(c) ? 'núcleo já recolhido' : 'núcleo necessário para liberar a saída');
    if (room.sensorBits.has(c)) parts.push(state.tr & room.sensorBits.get(c) ? 'sensor já disparado nesta tentativa' : 'sensor: dispara e acelera o Bloqueio');
    if (state.b.includes(c)) parts.push('quadra móvel: pode ser empurrada se houver espaço atrás');
    if (room.sentinelStarts.includes(c)) parts.push(`sentinela voltada para ${['norte', 'leste', 'sul', 'oeste'][state.sd[room.sentinelStarts.indexOf(c)]]}; seu feixe para em paredes, eclusas fechadas e blocos`);
    if (room.decoyCells.includes(c)) parts.push('marca falsa: ao pisar, desvia o perseguidor por quatro ordens');
    if (c === room.exit) parts.push(`saída; unidades não podem ocupá-la${room.requiresSensor && state.al === 0 ? ' e exige que um sensor seja acionado' : ''}`);
    if (state.el > 0 && c === state.ec) parts.push(`Eco ativo por ${state.el} ordem(ns)`);
    if (plan && !room.walls[c] && dangerCells(room, state, plan.order).has(c)) parts.push('terminar este turno aqui é captura');
    return `${cellName(room, c)}: ${parts.join('; ')}.`;
  }

  function onCell(c) {
    if (session.phase !== 'ready') return;
    if (mode === 'inspect') { cursor = c; ui.info.textContent = inspectText(c); update(); return; }
    if (mode === 'echo') { choose({ type: 'echo', to: c }); return; }
    if (c === session.state.p) choose({ type: 'wait' });
    else {
      const action = playerActions(session.room, session.state).find((a) => (a.type === 'move' || a.type === 'push') && a.to === c);
      if (action) choose(action);
    }
  }

  function onHover(c) {
    if (mode === 'inspect' && session.phase === 'ready') ui.info.textContent = inspectText(c);
  }

  function direction(dx, dy) {
    if (session.phase !== 'ready') return;
    const { room, state } = session;
    const step = (c) => {
      const x = (c % room.w) + dx, y = ((c / room.w) | 0) + dy;
      return x < 0 || y < 0 || x >= room.w || y >= room.h ? -1 : y * room.w + x;
    };
    if (mode === 'inspect') {
      const n = step(cursor);
      if (n >= 0) { cursor = n; ui.info.textContent = inspectText(n); update(); }
    } else if (mode === 'echo') {
      // Cada toque na mesma direção avança o alvo; depois do último volta ao primeiro.
      const line = [];
      for (let c = step(state.p), k = 0; c >= 0 && k < 3 && !room.walls[c]; c = step(c), k++) {
        if (findAction({ type: 'echo', to: c })) line.push(c);
      }
      if (!line.length) return;
      const i = selected ? line.indexOf(selected.to) : -1;
      selected = { type: 'echo', to: line[(i + 1) % line.length] };
      update();
    } else {
      const n = step(state.p);
      if (n >= 0) {
        const action = playerActions(room, state).find((a) => (a.type === 'move' || a.type === 'push') && a.to === n);
        if (action) choose(action);
      }
    }
  }

  function restart() {
    if (ui.dialog.open) ui.dialog.close();
    selected = null; mode = 'move'; cursor = -1; lastLogged = null; lastPhase = null; newRecord = null;
    ui.info.textContent = '';
    session.start();
  }

  function openDialog(kind, title, ...content) {
    ui.dialog.dataset.kind = kind;
    ui.dialog.replaceChildren(el('h2', { id: 'dialog-title' }, title), ...content.filter(Boolean));
    if (!ui.dialog.open) ui.dialog.showModal();
    ui.dialog.querySelector('[data-autofocus]')?.focus();
  }

  function openPause() {
    if (ui.dialog.open || session.phase === 'over') return;
    openDialog('pause', 'Pausa',
      el('div', { class: 'stack' },
        button('Continuar', resume, { class: 'primary', 'data-autofocus': true }),
        button('Reiniciar a sala', restart),
        button('Como jogar', () => leaveFor('howto')),
        button('Configurações', () => leaveFor('settings')),
        button('Sair para o menu', () => { close(); app.leaveGame(); app.router.reset('menu'); })));
  }

  function resume() { ui.dialog.close(); }
  function close() { if (ui.dialog.open) ui.dialog.close(); }
  function leaveFor(screen) { close(); app.router.go(screen); }

  function finish() {
    const { room, roomDef, state, levelId, turn, last } = session;
    const won = state.status === 'won';
    play(won ? 'win' : 'lose');
    const attempt = session;
    if (won) app.recordWin(roomDef.id, levelId, turn);
    else app.recordLoss(roomDef.id);

    const next = ROOMS[ROOMS.findIndex((r) => r.id === roomDef.id) + 1];
    const cause = state.status === 'captured'
      ? `Você terminou o turno em ${cellName(room, state.p)}, na zona de captura destacada no tabuleiro.`
      : 'O medidor de Bloqueio encheu e a sala foi selada.';
    const buttons = won
      ? [next
          ? button(`Próxima sala: ${next.name}`, () => { close(); app.startRoom(next.id); }, { class: 'primary', 'data-autofocus': true })
          : button('Concluir a campanha', () => { close(); app.leaveGame(); app.router.reset('ending'); }, { class: 'primary', 'data-autofocus': true }),
         button('Repetir', restart)]
      : [button('Tentar de novo', restart, { class: 'primary', 'data-autofocus': true })];
    buttons.push(button('Mapa', () => { close(); app.leaveGame(); app.router.reset('menu'); app.router.go('map'); }));

    const show = () => {
      if (attempt !== session || session.phase !== 'over') return;
      openDialog('result', won ? 'Saída alcançada' : state.status === 'captured' ? 'Capturado' : 'Sala bloqueada',
        el('p', {}, won ? `Nível ${LEVELS[levelId].name}. ${turn} turnos, Bloqueio ${state.lk}/${room.lock}.` : cause),
        !won && el('p', { class: 'last-order' }, `Última ordem: ${describeOrder(room, last.order)}.`),
        !won && app.losses(roomDef.id) >= 3 && el('details', {}, el('summary', {}, 'Ver uma dica'), el('p', {}, roomDef.hint)),
        el('div', { class: 'stack' }, buttons));
    };
    // A derrota fica visível no tabuleiro antes de o resultado aparecer.
    setTimeout(show, won ? 350 : 900);
  }

  return {
    mount, update, direction, cancel, commit, toggleMode, restart, openPause,
    wait: () => choose({ type: 'wait' }),
    get hasSelection() { return !!selected || mode !== 'move'; },
    get dialogOpen() { return !!ui?.dialog.open; },
    get phase() { return session?.phase; },
  };
}
