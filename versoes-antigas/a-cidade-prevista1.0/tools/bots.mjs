// Jogadores automáticos usados para medir a máquina.
import { applyTurn, playerActions, machineOrders, actionKey } from '../js/game/rules.js';
import { initialState } from '../js/game/state.js';
import { LEVELS } from '../js/ai/difficulty.js';
import { chooseOrder } from '../js/ai/search.js';
import { createProfile, observe } from '../js/ai/profile.js';

let seed = 1;
export const reseed = (n) => (seed = n);
const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;

// Apressado: evita captura imediata e anda rumo à saída; desempata ao acaso.
export function hasty(room, s, order, noise = 0.15) {
  const scored = playerActions(room, s).filter((a) => a.type !== 'echo').map((a) => {
    const n = applyTurn(room, s, a, order).state;
    if (n.status === 'won') return { a, v: 1e6 };
    if (n.status !== 'play') return { a, v: -1e6 };
    const near = Math.min(...n.u.map((q) => room.dist[q][n.p]));
    return { a, v: -room.dist[n.p][room.exit] * 3 + Math.min(near, 4) + rnd() * 2 };
  }).sort((x, y) => y.v - x.v);
  return (rnd() < noise && scored[1]?.v > -1e5 ? scored[1] : scored[0]).a;
}

// Cuidadoso: olha à frente com a mesma ideia de busca (2 turnos) e evita voltar a casas.
export function careful(room, s, order, visited) {
  const look = (st, depth) => {
    if (depth === 0) return -room.dist[st.p][room.exit] * 3 + Math.min(4, ...st.u.map((q) => room.dist[q][st.p])) * 2;
    let worst = Infinity;
    for (const o of machineOrders(room, st)) {
      let best = -Infinity;
      for (const a of playerActions(room, st)) {
        const n = applyTurn(room, st, a, o).state;
        const v = n.status === 'won' ? 1000 + depth : n.status !== 'play' ? -1000 : look(n, depth - 1);
        if (v > best) best = v;
        if (best >= worst) break;
      }
      worst = Math.min(worst, best);
    }
    return worst;
  };
  let bestA, bestV = -Infinity;
  for (const a of playerActions(room, s)) {
    const n = applyTurn(room, s, a, order).state;
    const v = (n.status === 'won' ? 1e6 : n.status !== 'play' ? -1e6 : look(n, 2))
      - (visited.get(n.p) || 0) * 4 - (a.type === 'echo' ? 3 : 0) + rnd() * 3;
    if (v > bestV) { bestV = v; bestA = a; }
  }
  return bestA;
}

export function play(room, levelId, bot, profile = createProfile(), trace = []) {
  let s = initialState(room);
  const lastMoves = [];
  const visited = new Map();
  const stats = { maxMs: 0, depths: [], nodes: [], hits: 0, turns: 0, habit: 0 };
  while (s.status === 'play') {
    const t0 = performance.now();
    const r = chooseOrder(room, s, LEVELS[levelId], profile, { lastMoves });
    stats.maxMs = Math.max(stats.maxMs, performance.now() - t0);
    stats.depths.push(r.stats.depth);
    stats.nodes.push(r.stats.nodes);
    if (r.stats.changedByProfile) stats.habit++;
    visited.set(s.p, (visited.get(s.p) || 0) + 1);
    const action = bot(room, s, r.order, visited);
    trace.push({ s, order: r.order, action, reason: r.reason });
    if (actionKey(action) === actionKey(r.prediction)) stats.hits++;
    stats.turns++;
    observe(profile, room, s, action, actionKey(r.prediction));
    const before = s;
    const { state, info } = applyTurn(room, s, action, r.order);
    if (r.order.type === 'move' && !info.orderFailed && state.status !== 'won') lastMoves[r.order.unit] = before.u[r.order.unit];
    s = state;
  }
  return { status: s.status, ...stats };
}
