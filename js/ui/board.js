// Tabuleiro em SVG: a "planta viva" da sala.
import { dangerCells, applyTurn, ECHO_HEARING } from '../game/rules.js';

const NS = 'http://www.w3.org/2000/svg';
const S = 100, M = 36; // casa e margem das coordenadas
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

  // Saída
  const exit = svg('g', { transform: `translate(${x(room.exit)} ${y(room.exit)})`, class: 'exit' }, root);
  svg('rect', { x: 10, y: 10, width: 80, height: 80 }, exit);
  svg('path', { d: 'M30 58 50 36 70 58M30 74 50 52 70 74' }, exit);

  const record = room.record !== undefined && room.recordCell >= 0
    ? svg('g', { transform: `translate(${x(room.recordCell)} ${y(room.recordCell)})`, class: 'record' }, root) : null;
  if (record) {
    svg('path', { d: 'M32 26h26l12 12v36H32Z' }, record);
    svg('path', { d: 'M40 48h22M40 60h22' }, record);
  }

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
    const { state, plan, selected, cursor, targets, mode, captors, showRecord } = view;
    state.u.forEach((c, i) => {
      place(units[i], c);
      units[i].classList.toggle('captor', !!captors?.includes(i));
    });
    place(player, state.p);
    if (record) record.style.display = showRecord ? '' : 'none';
    for (const layer of [echoLayer, dangerLayer, planLayer, targetLayer, previewLayer]) layer.replaceChildren();

    if (state.el > 0) {
      for (let c = 0; c < room.size; c++) {
        if (!room.walls[c] && room.dist[state.ec][c] <= ECHO_HEARING) {
          svg('circle', { cx: mid(c)[0], cy: mid(c)[1], r: 5, class: 'echo-reach' }, echoLayer);
        }
      }
      echoMark(echoLayer, state.ec, state.el);
    }

    if (plan) {
      for (const c of dangerCells(room, state, plan.order)) {
        svg('rect', { x: x(c) + 3, y: y(c) + 3, width: S - 6, height: S - 6, class: 'danger' }, dangerLayer);
      }
      drawOrder(plan.order, state);
      drawPrediction(plan, state);
    }

    for (const c of targets || []) {
      svg('rect', { x: x(c) + 12, y: y(c) + 12, width: S - 24, height: S - 24, class: `target target-${mode}` }, targetLayer);
    }

    if (selected && plan) drawPreview(selected, state, plan.order);
    if (cursor >= 0) svg('rect', { x: x(cursor) + 4, y: y(cursor) + 4, width: S - 8, height: S - 8, class: 'cursor' }, previewLayer);
  }

  function echoMark(layer, c, left) {
    const [cx, cy] = mid(c);
    for (const r of [14, 26, 38]) svg('circle', { cx, cy, r, class: 'echo-ring' }, layer);
    if (left) svg('text', { x: cx + 34, y: cy - 28, class: 'echo-count' }, layer).textContent = left;
  }

  function drawOrder(order, state) {
    if (order.type === 'hold') {
      for (const c of state.u) {
        const [cx, cy] = mid(c);
        svg('circle', { cx, cy, r: 47, class: 'order-hold' }, planLayer);
      }
      return;
    }
    const [x1, y1] = mid(state.u[order.unit]);
    const [x2, y2] = mid(order.to);
    const dx = Math.sign(x2 - x1), dy = Math.sign(y2 - y1);
    svg('line', { x1: x1 + dx * 36, y1: y1 + dy * 36, x2: x2 + dx * 6, y2: y2 + dy * 6, class: 'order-line', 'marker-end': 'url(#arrow)' }, planLayer);
  }

  function drawPrediction(plan, state) {
    if (plan.route?.length) {
      const points = [state.p, ...plan.route].map((c) => mid(c).join(',')).join(' ');
      svg('polyline', { points, class: 'route' }, planLayer);
    }
    const a = plan.prediction;
    const at = a.type === 'move' ? a.to : state.p;
    const [cx, cy] = mid(at);
    svg('circle', { cx, cy, r: 36, class: 'ghost' }, planLayer);
    svg('text', { x: cx - 31, y: cy - 27, class: 'ghost-label' }, planLayer).textContent = a.type === 'echo' ? 'eco?' : '?';
  }

  function drawPreview(action, state, order) {
    const { state: next } = applyTurn(room, state, action, order);
    const [cx, cy] = mid(next.p);
    svg('circle', { cx, cy, r: 24, class: `preview ${next.status}` }, previewLayer);
    svg('circle', { cx, cy, r: 8, class: `preview-core ${next.status}` }, previewLayer);
    if (action.type === 'echo') echoMark(previewLayer, action.to);
    if (next.status !== 'won') {
      next.u.forEach((c, i) => {
        if (c !== state.u[i]) {
          const [ux, uy] = mid(c);
          svg('path', { d: `M${ux} ${uy - 30} ${ux + 30} ${uy} ${ux} ${uy + 30} ${ux - 30} ${uy}Z`, class: 'preview-unit' }, previewLayer);
        }
      });
    }
  }

  return { element: root, render };
}
