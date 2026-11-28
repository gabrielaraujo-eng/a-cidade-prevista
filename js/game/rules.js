// Única fonte das regras: jogo, máquina, verificador e testes usam este módulo.
import { DIRS } from './state.js';

export const ECHO_RANGE = 3;   // alcance do lançamento
export const ECHO_HEARING = 3; // passos até os quais um Perseguidor obedece
export const ECHO_ORDERS = 2;  // ordens afetadas

export const isAdjacent = (room, a, b) => room.neighbors[a].includes(b);

export function echoTargets(room, s) {
  const out = [];
  const x = s.p % room.w, y = (s.p / room.w) | 0;
  for (const [dx, dy] of DIRS) {
    for (let k = 1; k <= ECHO_RANGE; k++) {
      const nx = x + dx * k, ny = y + dy * k;
      if (nx < 0 || ny < 0 || nx >= room.w || ny >= room.h) break;
      const c = ny * room.w + nx;
      if (room.walls[c]) break;
      if (!s.u.includes(c)) out.push(c);
    }
  }
  return out;
}

export function playerActions(room, s) {
  if (s.status !== 'play') return [];
  const out = [];
  for (const n of room.neighbors[s.p]) if (!s.u.includes(n)) out.push({ type: 'move', to: n });
  out.push({ type: 'wait' });
  if (s.ch > 0 && s.el === 0) for (const c of echoTargets(room, s)) out.push({ type: 'echo', to: c });
  return out;
}

// Ordens que a máquina pode anunciar neste estado.
export function machineOrders(room, s) {
  const moves = [];
  const echo = s.el > 0;
  for (let i = 0; i < s.u.length; i++) {
    const from = s.u[i];
    if (echo && from === s.ec) continue; // quem está no sinal mantém posição
    for (const to of room.neighbors[from]) {
      if (to === room.exit || s.u.includes(to)) continue; // a saída nunca é ocupada
      moves.push({ type: 'move', unit: i, from, to });
    }
  }
  if (echo) {
    const d = room.dist[s.ec];
    const forced = moves.filter((m) => d[m.from] <= ECHO_HEARING && d[m.to] < d[m.from]);
    if (forced.length) return forced;
  }
  moves.push({ type: 'hold' });
  return moves;
}

export const actionKey = (a) => (a.type === 'wait' ? 'w' : (a.type === 'move' ? 'm' : 'e') + a.to);
export const orderKey = (o) => (o.type === 'hold' ? 'h' : `u${o.unit}>${o.to}`);
export const sameOrder = (a, b) => orderKey(a) === orderKey(b);

// Resolve um turno: ação do jogador, depois a ordem já anunciada.
export function applyTurn(room, s, action, order) {
  const n = { p: s.p, u: s.u.slice(), ec: s.ec, el: s.el, ch: s.ch, lk: s.lk, status: 'play' };
  const info = { orderFailed: false, captors: [] };

  if (action.type === 'move') n.p = action.to;
  if (n.p === room.exit) { n.status = 'won'; n.lk++; return { state: n, info }; }

  if (order.type === 'move') {
    if (order.to === n.p || n.u.includes(order.to)) info.orderFailed = true; // sem substituição
    else n.u[order.unit] = order.to;
  }

  // A ordem recém-executada consome o Eco que já estava ativo quando ela foi anunciada.
  if (s.el > 0) { n.el = s.el - 1; if (n.el === 0) n.ec = -1; }
  if (action.type === 'echo') { n.ec = action.to; n.el = ECHO_ORDERS; n.ch--; }

  for (let i = 0; i < n.u.length; i++) if (isAdjacent(room, n.u[i], n.p)) info.captors.push(i);
  n.lk++;
  if (info.captors.length) n.status = 'captured';
  else if (n.lk >= room.lock) n.status = 'locked';
  return { state: n, info };
}

// Casas onde terminar este turno significa captura, dada a ordem anunciada.
export function dangerCells(room, s, order) {
  const out = new Set();
  for (let c = 0; c < room.size; c++) {
    if (room.walls[c] || c === room.exit) continue;
    const u = s.u.slice();
    if (order.type === 'move' && order.to !== c && !u.includes(order.to)) u[order.unit] = order.to;
    if (u.some((q) => isAdjacent(room, q, c))) out.add(c);
  }
  return out;
}
