// Fonte única das regras: jogo, IA, solver e testes usam este módulo.
import { DIRS } from './state.js';

export const ECHO_RANGE = 3;
export const ECHO_HEARING = 3;
export const ECHO_ORDERS = 2;
export const DECOY_ORDERS = 4;

export const isAdjacent = (room, a, b) => room.neighbors[a].includes(b);
const bitOn = (mask, i) => !!(mask & (1 << i));

export function isOpaque(room, s, c) {
  return !!room.walls[c] || (room.doorSet.has(c) && !(s.d & 1)) || s.b.includes(c);
}

export function isCellOpen(room, s, c) {
  return c >= 0 && c < room.size && !isOpaque(room, s, c);
}

function dynamicDistance(room, s, from, to, limit = 255) {
  if (from === to) return 0;
  const d = new Int16Array(room.size).fill(-1), queue = [from];
  d[from] = 0;
  for (let i = 0; i < queue.length; i++) {
    const c = queue[i];
    if (d[c] >= limit) continue;
    for (const n of room.neighbors[c]) {
      if (d[n] >= 0 || !isCellOpen(room, s, n)) continue;
      d[n] = d[c] + 1;
      if (n === to) return d[n];
      queue.push(n);
    }
  }
  return 255;
}

export function echoTargets(room, s) {
  const out = [];
  const x = s.p % room.w, y = (s.p / room.w) | 0;
  for (const [dx, dy] of DIRS) {
    for (let k = 1; k <= ECHO_RANGE; k++) {
      const nx = x + dx * k, ny = y + dy * k;
      if (nx < 0 || ny < 0 || nx >= room.w || ny >= room.h) break;
      const c = ny * room.w + nx;
      if (isOpaque(room, s, c)) break;
      if (!s.u.includes(c) && !room.sentinelStarts.includes(c)) out.push(c);
    }
  }
  return out;
}

function playerObjectivesComplete(room, s) {
  return (s.o & room.objectiveMask) === room.objectiveMask
    && (!room.requiresDoorOpen || !!(s.d & 1))
    && (!room.requiresDecoy || s.fx)
    && (!room.requiresPush || s.pu > 0)
    && (!room.requiresSensor || s.al > 0);
}

export function playerActions(room, s) {
  if (s.status !== 'play') return [];
  const out = [];
  for (const n of room.neighbors[s.p]) {
    if (room.doorSet.has(n) && !(s.d & 1)) continue;
    if (room.sentinelStarts.includes(n)) continue;
    const blockIndex = s.b.indexOf(n);
    if (blockIndex >= 0) {
      const x = n % room.w, y = (n / room.w) | 0;
      const dx = Math.sign(x - s.p % room.w), dy = Math.sign(y - ((s.p / room.w) | 0));
      const bx = x + dx, by = y + dy;
      if (bx < 0 || by < 0 || bx >= room.w || by >= room.h) continue;
      const blockTo = by * room.w + bx;
      if (!isCellOpen(room, s, blockTo) || s.u.includes(blockTo) || blockTo === room.exit || room.sentinelStarts.includes(blockTo)) continue;
      out.push({ type: 'push', to: n, block: blockIndex, blockTo });
      continue;
    }
    if (s.u.includes(n)) continue;
    if (n === room.exit && !playerObjectivesComplete(room, s)) continue;
    out.push({ type: 'move', to: n });
  }
  out.push({ type: 'wait' });
  if (s.ch > 0 && s.el === 0) for (const c of echoTargets(room, s)) out.push({ type: 'echo', to: c });
  return out;
}

function unitMoves(room, s) {
  const moves = [];
  for (let i = 0; i < s.u.length; i++) {
    const from = s.u[i];
    if (s.el > 0 && from === s.ec) continue;
    if (s.fl > 0 && from === s.fc) continue;
    for (const to of room.neighbors[from]) {
      if (to === room.exit || to === s.p || s.u.includes(to) || room.sentinelStarts.includes(to) || !isCellOpen(room, s, to)) continue;
      moves.push({ type: 'move', unit: i, from, to });
    }
  }
  return moves;
}

export function machineOrders(room, s) {
  const moves = unitMoves(room, s);
  const forcedAt = s.el > 0 ? s.ec : s.fl > 0 ? s.fc : -1;
  if (forcedAt >= 0) {
    const forced = moves.filter((m) => {
      const before = dynamicDistance(room, s, forcedAt, m.from, ECHO_HEARING);
      const after = dynamicDistance(room, s, forcedAt, m.to, ECHO_HEARING);
      return before <= ECHO_HEARING && after < before;
    });
    if (forced.length) return forced;
  }

  const orders = [...moves, { type: 'hold' }];
  return orders;
}

export const actionKey = (a) => a.type === 'wait' ? 'w'
  : a.type === 'echo' ? `e${a.to}`
  : a.type === 'push' ? `p${a.to}>${a.blockTo}`
  : `m${a.to}`;
export const orderKey = (o) => o.type === 'hold' ? 'h'
  : o.type === 'rotate' ? `s${o.sentinel}:${o.to}`
  : `u${o.unit}>${o.to}`;
export const sameOrder = (a, b) => orderKey(a) === orderKey(b);

function enterCell(room, s, previousCell, info) {
  if (previousCell === s.p) return;
  if (room.switchSet.has(s.p)) { s.d ^= 1; info.doorToggled = true; }
  const objectiveBit = room.objectiveBits.get(s.p);
  if (objectiveBit && !bitOn(s.o, Math.log2(objectiveBit))) {
    s.o |= objectiveBit;
    info.objectiveCollected = true;
  }
  const sensorBit = room.sensorBits.get(s.p);
  if (sensorBit && !(s.tr & sensorBit)) {
    s.tr |= sensorBit;
    s.al++;
    info.sensorTriggered = true;
  }
  if (room.decoyCells.includes(s.p)) {
    s.fc = s.p;
    s.fl = DECOY_ORDERS;
    s.fx = true;
    info.decoyTriggered = true;
  }
}

function sentinelSees(room, s, index, cell) {
  const origin = room.sentinelStarts[index], direction = DIRS[s.sd[index]];
  let x = origin % room.w, y = (origin / room.w) | 0;
  while (true) {
    x += direction[0]; y += direction[1];
    if (x < 0 || y < 0 || x >= room.w || y >= room.h) return false;
    const c = y * room.w + x;
    if (isOpaque(room, s, c)) return false;
    if (c === cell) return true;
  }
}

function captures(room, s, info) {
  for (let i = 0; i < s.u.length; i++) if (isAdjacent(room, s.u[i], s.p)) info.captors.push(i);
  for (let i = 0; i < s.sd.length; i++) {
    if (sentinelSees(room, s, i, s.p)) info.sentries.push(i);
  }
  return info.captors.length > 0 || info.sentries.length > 0;
}

// Resolve um turno: ação do jogador, depois a ordem anunciada, depois detecção.
export function applyTurn(room, s, action, order) {
  const n = {
    p: s.p, u: s.u.slice(), ec: s.ec, el: s.el, ch: s.ch, lk: s.lk,
    d: s.d, o: s.o, b: s.b.slice(), al: s.al, tr: s.tr, sd: s.sd.slice(), fx: s.fx, pu: s.pu,
    fc: s.fc, fl: s.fl, status: 'play',
  };
  const info = { orderFailed: false, captors: [], sentries: [], sensorTriggered: false, objectiveCollected: false, doorToggled: false, decoyTriggered: false };
  const previousCell = n.p;

  if (action.type === 'move' || action.type === 'push') {
    n.p = action.to;
    if (action.type === 'push') { n.b[action.block] = action.blockTo; n.pu++; }
    enterCell(room, n, previousCell, info);
  }
  if (n.p === room.exit && playerObjectivesComplete(room, n)) {
    n.status = 'won'; n.lk++; return { state: n, info };
  }

  if (order.type === 'move') {
    if (order.to === n.p || n.u.includes(order.to) || !isCellOpen(room, n, order.to) || room.sentinelStarts.includes(order.to)) info.orderFailed = true;
    else n.u[order.unit] = order.to;
  } else if (order.type === 'rotate') {
    if (order.sentinel < 0 || order.sentinel >= n.sd.length) info.orderFailed = true;
    else n.sd[order.sentinel] = order.to;
  }

  if (s.el > 0) { n.el = s.el - 1; if (n.el === 0) n.ec = -1; }
  if (s.fl > 0) { n.fl = s.fl - 1; if (n.fl === 0) n.fc = -1; }
  if (action.type === 'echo') { n.ec = action.to; n.el = ECHO_ORDERS; n.ch--; }
  if (info.decoyTriggered) { n.fc = n.p; n.fl = DECOY_ORDERS; }

  // A ronda varre a próxima direção após a ação anunciada; a previsão da ordem não a altera.
  n.sd = n.sd.map((direction) => (direction + 1) % 4);

  n.lk += 1 + (info.sensorTriggered ? (room.sensorCost ?? 1) : 0);
  const caught = captures(room, n, info);
  if (caught) n.status = 'captured';
  else if (n.lk >= room.lock || (room.sensorLimit && n.al >= room.sensorLimit)) n.status = 'locked';
  return { state: n, info };
}

// Casas finais que correspondem a uma captura real sob a ordem anunciada.
export function dangerCells(room, s, order) {
  const out = new Set();
  for (const action of playerActions(room, s)) {
    const result = applyTurn(room, s, action, order).state;
    if (result.status === 'captured') out.add(result.p);
  }
  return out;
}
