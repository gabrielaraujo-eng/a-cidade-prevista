// Tabuleiro em SVG: a "planta viva" da sala.
import { dangerCells, applyTurn, isOpaque } from '../game/rules.js';
import { DIRS } from '../game/state.js';

const NS = 'http://www.w3.org/2000/svg';
const S = 100, M = 36;
export const cellName = (room, c) => `${'ABCDEFGH'[c % room.w]}${((c / room.w) | 0) + 1}`;

function svg(tag, attrs = {}, parent) {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  parent?.append(node);
  return node;
}

export function createBoard(room, { onCell, onHover }) {
  const W = room.w * S, H = room.h * S;
  const root = svg('svg', {
    viewBox: `${-M} ${-M} ${W + M + 8} ${H + M + 8}`, class: 'board', role: 'img',
    'aria-label': 'Planta da sala. Use o modo Inspecionar para ler cada casa.',
  });
  const defs = svg('defs', {}, root);
  const hatch = svg('pattern', { id: 'hatch', width: 16, height: 16, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, defs);
  svg('rect', { width: 6, height: 16, class: 'hatch-line' }, hatch);
  const marker = svg('marker', { id: 'arrow', viewBox: '0 0 10 10', refX: 7, refY: 5, markerWidth: 4, markerHeight: 4, orient: 'auto' }, defs);
  svg('path', { d: 'M0 0 10 5 0 10Z', class: 'arrow-head' }, marker);

  const x = (c) => (c % room.w) * S;
  const y = (c) => ((c / room.w) | 0) * S;
  const mid = (c) => [x(c) + S / 2, y(c) + S / 2];
  const ground = svg('g', {}, root);
  for (let c = 0; c < room.size; c++) {
    svg('rect', { x: x(c), y: y(c), width: S, height: S, class: room.walls[c] ? 'lot' : 'street' }, ground);
    if (room.walls[c]) {
      svg('rect', { x: x(c) + 16, y: y(c) + 16, width: S - 22, height: S - 22, class: 'block-shadow' }, ground);
      svg('rect', { x: x(c) + 8, y: y(c) + 8, width: S - 22, height: S - 22, class: 'block' }, ground);
      svg('path', { d: `M${x(c) + 20} ${y(c) + 24}h${S - 46}M${x(c) + 20} ${y(c) + 38}h${(c * 17) % 40 + 14}`, class: 'block-line' }, ground);
    }
  }
  for (let i = 0; i < room.w; i++) svg('text', { x: i * S + S / 2, y: -12, class: 'coord' }, ground).textContent = 'ABCDEFGH'[i];
  for (let j = 0; j < room.h; j++) svg('text', { x: -18, y: j * S + S / 2 + 7, class: 'coord' }, ground).textContent = j + 1;

  const exit = svg('g', { transform: `translate(${x(room.exit)} ${y(room.exit)})`, class: 'exit' }, root);
  svg('rect', { x: 10, y: 10, width: 80, height: 80 }, exit);
  svg('path', { d: 'M30 58 50 36 70 58M30 74 50 52 70 74' }, exit);
  const record = room.record !== undefined && room.recordCell >= 0
    ? svg('g', { transform: `translate(${x(room.recordCell)} ${y(room.recordCell)})`, class: 'record' }, root) : null;
  if (record) {
    svg('path', { d: 'M32 26h26l12 12v36H32Z' }, record);
    svg('path', { d: 'M40 48h22M40 60h22' }, record);
  }

  const doorMarks = room.doorCells.map((c) => {
    const g = svg('g', { transform: `translate(${x(c)} ${y(c)})`, class: 'door' }, root);
    svg('rect', { x: 13, y: 8, width: 74, height: 84, rx: 4 }, g);
    svg('path', { d: 'M25 20v60M38 20v60M51 20v60M64 20v60M77 20v60' }, g);
    return g;
  });
  const switchMarks = room.switchCells.map((c) => {
    const g = svg('g', { transform: `translate(${x(c)} ${y(c)})`, class: 'switch' }, root);
    svg('rect', { x: 18, y: 18, width: 64, height: 64, rx: 8 }, g);
    svg('circle', { cx: 50, cy: 50, r: 14 }, g);
    return g;
  });
  const objectiveMarks = room.objectiveCells.map((c) => {
    const g = svg('g', { transform: `translate(${x(c)} ${y(c)})`, class: 'objective' }, root);
    svg('path', { d: 'M50 10 86 50 50 90 14 50Z' }, g);
    svg('circle', { cx: 50, cy: 50, r: 12 }, g);
    return g;
  });
  const sensorMarks = room.sensorCells.map((c) => {
    const g = svg('g', { transform: `translate(${x(c)} ${y(c)})`, class: 'sensor' }, root);
    svg('path', { d: 'M50 12 88 82H12Z' }, g);
    svg('path', { d: 'M50 37v20M50 68v2' }, g);
    return g;
  });
  const decoyMarks = room.decoyCells.map((c) => {
    const g = svg('g', { transform: `translate(${x(c)} ${y(c)})`, class: 'decoy' }, root);
    svg('circle', { cx: 50, cy: 50, r: 28 }, g);
    svg('path', { d: 'M30 50h40M50 30v40' }, g);
    return g;
  });

  const beamLayer = svg('g', { class: 'beam-layer' }, root);
  const blockMarks = room.blockStarts.map(() => {
    const g = svg('g', { class: 'movable-block' }, root);
    svg('rect', { x: 12, y: 12, width: 76, height: 76 }, g);
    svg('path', { d: 'M24 28h52M24 42h52M24 56h38' }, g);
    return g;
  });
  const sentryMarks = room.sentinelStarts.map(() => {
    const g = svg('g', { class: 'sentry' }, root);
    svg('circle', { cx: 50, cy: 50, r: 31 }, g);
    svg('path', { d: 'M50 22v28l18 13' }, g);
    svg('circle', { cx: 50, cy: 50, r: 6 }, g);
    return g;
  });

  const echoLayer = svg('g', {}, root);
  const dangerLayer = svg('g', {}, root);
  const planLayer = svg('g', {}, root);
  const targetLayer = svg('g', {}, root);
  const units = room.unitStarts.map((_, i) => {
    const g = svg('g', { class: 'unit' }, root);
    svg('path', { d: 'M50 12 86 50 50 88 14 50Z', class: 'unit-body' }, g);
    svg('circle', { cx: 50, cy: 50, r: 14, class: 'unit-eye' }, g);
    svg('circle', { cx: 50, cy: 50, r: 5, class: 'unit-pupil' }, g);
    if (room.unitStarts.length > 1) svg('text', { x: 78, y: 26, class: 'unit-id' }, g).textContent = i + 1;
    return g;
  });
  const player = svg('g', { class: 'player' }, root);
  svg('circle', { cx: 50, cy: 50, r: 28, class: 'player-ring' }, player);
  svg('circle', { cx: 50, cy: 50, r: 13, class: 'player-core' }, player);
  const previewLayer = svg('g', {}, root);
  const hits = svg('g', {}, root);
  for (let c = 0; c < room.size; c++) {
    const r = svg('rect', { x: x(c), y: y(c), width: S, height: S, class: 'hit', 'data-cell': c }, hits);
    r.addEventListener('click', () => onCell(c));
    r.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && onHover(c));
  }
  const place = (g, c) => { g.style.transform = `translate(${x(c)}px, ${y(c)}px)`; };

  function render(view) {
    const { state, plan, selected, cursor, targets, mode, captors, sentries, showRecord } = view;
    state.u.forEach((c, i) => { place(units[i], c); units[i].classList.toggle('captor', !!captors?.includes(i)); });
    state.b.forEach((c, i) => place(blockMarks[i], c));
    room.sentinelStarts.forEach((c, i) => {
      sentryMarks[i].style.transform = `translate(${x(c)}px, ${y(c)}px) rotate(${state.sd[i] * 90}deg)`;
      sentryMarks[i].classList.toggle('captor', !!sentries?.includes(i));
    });
    doorMarks.forEach((g) => g.classList.toggle('open', !!(state.d & 1)));
    objectiveMarks.forEach((g, i) => g.classList.toggle('collected', !!(state.o & (1 << i))));
    sensorMarks.forEach((g, i) => g.classList.toggle('triggered', !!(state.tr & (1 << i))));
    place(player, state.p);
    const exitReady = (state.o & room.objectiveMask) === room.objectiveMask
      && (!room.requiresDoorOpen || !!(state.d & 1))
      && (!room.requiresDecoy || state.fx)
      && (!room.requiresPush || state.pu > 0)
      && (!room.requiresSensor || state.al > 0);
    exit.classList.toggle('locked', !exitReady);
    if (record) record.style.display = showRecord ? '' : 'none';
    for (const layer of [beamLayer, echoLayer, dangerLayer, planLayer, targetLayer, previewLayer]) layer.replaceChildren();

    for (let i = 0; i < room.sentinelStarts.length; i++) {
      const origin = room.sentinelStarts[i], [x1, y1] = mid(origin), [dx, dy] = DIRS[state.sd[i]];
      let cx = origin % room.w, cy = (origin / room.w) | 0, last = origin;
      while (true) {
        cx += dx; cy += dy;
        if (cx < 0 || cy < 0 || cx >= room.w || cy >= room.h) break;
        const c = cy * room.w + cx;
        if (isOpaque(room, state, c)) break;
        last = c;
      }
      const [x2, y2] = mid(last);
      if (last !== origin) svg('line', { x1, y1, x2, y2, class: 'beam' }, beamLayer);
    }

    if (state.el > 0) {
      for (let c = 0; c < room.size; c++) if (!isOpaque(room, state, c)) {
        // Range points are illustrative; exact hearing follows the dynamic maze in the rules.
        if (room.dist[state.ec][c] <= 3) svg('circle', { cx: mid(c)[0], cy: mid(c)[1], r: 5, class: 'echo-reach' }, echoLayer);
      }
      echoMark(echoLayer, state.ec, state.el);
    }
    if (state.fl > 0) echoMark(echoLayer, state.fc, state.fl, true);
    if (plan) {
      for (const c of dangerCells(room, state, plan.order)) svg('rect', { x: x(c) + 3, y: y(c) + 3, width: S - 6, height: S - 6, class: 'danger' }, dangerLayer);
      drawOrder(plan.order, state);
    }
    for (const c of targets || []) svg('rect', { x: x(c) + 12, y: y(c) + 12, width: S - 24, height: S - 24, class: `target target-${mode}` }, targetLayer);
    if (selected && plan) drawPreview(selected, state, plan.order);
    if (cursor >= 0) svg('rect', { x: x(cursor) + 4, y: y(cursor) + 4, width: S - 8, height: S - 8, class: 'cursor' }, previewLayer);
  }

  function echoMark(layer, c, left, falseTrail = false) {
    const [cx, cy] = mid(c);
    for (const r of [14, 26, 38]) svg('circle', { cx, cy, r, class: falseTrail ? 'false-ring' : 'echo-ring' }, layer);
    if (left) svg('text', { x: cx + 34, y: cy - 28, class: 'echo-count' }, layer).textContent = left;
  }
  function drawOrder(order, state) {
    if (order.type === 'hold') {
      for (const c of state.u) svg('circle', { cx: mid(c)[0], cy: mid(c)[1], r: 47, class: 'order-hold' }, planLayer);
      return;
    }
    if (order.type === 'rotate') {
      const [cx, cy] = mid(room.sentinelStarts[order.sentinel]);
      svg('path', { d: `M${cx - 25} ${cy - 25}a36 36 0 1 1 -2 51`, class: 'order-line', 'marker-end': 'url(#arrow)' }, planLayer);
      return;
    }
    const [x1, y1] = mid(state.u[order.unit]), [x2, y2] = mid(order.to);
    const dx = Math.sign(x2 - x1), dy = Math.sign(y2 - y1);
    svg('line', { x1: x1 + dx * 36, y1: y1 + dy * 36, x2: x2 - dx * 34, y2: y2 - dy * 34, class: 'order-line', 'marker-end': 'url(#arrow)' }, planLayer);
  }
  function drawPreview(action, state, order) {
    const { state: next } = applyTurn(room, state, action, order);
    const [cx, cy] = mid(next.p);
    svg('circle', { cx, cy, r: 24, class: `preview ${next.status}` }, previewLayer);
    svg('circle', { cx, cy, r: 8, class: `preview-core ${next.status}` }, previewLayer);
    if (action.type === 'echo') echoMark(previewLayer, action.to);
    if (action.type === 'push') {
      const [bx, by] = mid(action.blockTo);
      svg('rect', { x: bx - 36, y: by - 36, width: 72, height: 72, class: 'preview-unit' }, previewLayer);
    }
    if (next.status !== 'won') next.u.forEach((c, i) => {
      if (c !== state.u[i]) {
        const [ux, uy] = mid(c);
        svg('path', { d: `M${ux} ${uy - 30} ${ux + 30} ${uy} ${ux} ${uy + 30} ${ux - 30} ${uy}Z`, class: 'preview-unit' }, previewLayer);
      }
    });
  }

  return { element: root, render };
}
