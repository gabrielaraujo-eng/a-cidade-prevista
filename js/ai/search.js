// Busca alternada: a máquina anuncia uma ordem (maximiza) e o jogador responde (minimiza).
import { applyTurn, machineOrders, playerActions, orderKey } from '../game/rules.js';
import { stateKey } from '../game/state.js';
import { evaluate } from './evaluate.js';
import { createCache, EXACT, LOWER, UPPER } from './cache.js';
import { confidence, predict, habitRoute, createProfile } from './profile.js';
import { explain } from './explain.js';

export const WIN = 100000;
const DECIDED = WIN - 1000;
const CLIP = 200;
const ABORT = Symbol('orçamento esgotado');
const clip = (v) => Math.max(-CLIP, Math.min(CLIP, v));

function createSearcher(room, level, useCache) {
  const cache = useCache ? createCache() : null;
  const ctx = { nodes: 0, limit: Infinity };

  function leaf(state, ply) {
    if (state.status === 'captured' || state.status === 'locked') return WIN - ply;
    if (state.status === 'won') return -WIN + ply;
    return null;
  }

  // Valor de um estado em que a máquina vai anunciar a próxima ordem.
  function value(state, depth, alpha, beta, ply, ext) {
    if (depth <= 0) return evaluate(room, state, level.weights);
    const key = cache ? stateKey(state) : null;
    const hit = cache?.get(key);
    // Valores decididos dependem da distância até a raiz; são guardados relativos ao nó.
    if (hit && hit.depth === depth) {
      const v = hit.v > DECIDED ? hit.v - ply : hit.v < -DECIDED ? hit.v + ply : hit.v;
      if (hit.flag === EXACT || (hit.flag === LOWER && v >= beta) || (hit.flag === UPPER && v <= alpha)) return v;
    }
    const orders = machineOrders(room, state);
    if (hit?.best) {
      const i = orders.findIndex((o) => orderKey(o) === hit.best);
      if (i > 0) orders.unshift(...orders.splice(i, 1));
    } else orderOrders(state, orders);

    let best = -Infinity, bestKey = null, a = alpha;
    for (const order of orders) {
      const v = reply(state, order, depth, a, beta, ply, ext);
      if (v > best) { best = v; bestKey = orderKey(order); }
      if (v > a) a = v;
      if (a >= beta) break;
    }
    if (cache) {
      const stored = best > DECIDED ? best + ply : best < -DECIDED ? best - ply : best;
      cache.set(key, { depth, v: stored, flag: best <= alpha ? UPPER : best >= beta ? LOWER : EXACT, best: bestKey });
    }
    return best;
  }

  // Valor de uma ordem: o jogador escolhe a resposta que mais prejudica a máquina.
  function reply(state, order, depth, alpha, beta, ply, ext) {
    let worst = Infinity, b = beta;
    for (const action of orderActions(state, playerActions(room, state))) {
      const v = after(state, action, order, depth, alpha, b, ply, ext);
      if (v < worst) worst = v;
      if (v < b) b = v;
      if (b <= alpha) break;
    }
    return worst;
  }

  function after(state, action, order, depth, alpha, beta, ply, ext) {
    if (++ctx.nodes > ctx.limit) throw ABORT;
    const next = applyTurn(room, state, action, order).state;
    const end = leaf(next, ply + 1);
    if (end !== null) return end;
    let d = depth - 1;
    // Extensão crítica: se o jogador quase não tem saída, olha um turno além.
    if (level.extend && d === 0 && ext < 2 && isCornered(next)) { d = 1; ext++; }
    return value(next, d, alpha, beta, ply + 1, ext);
  }

  function isCornered(s) {
    const moves = room.neighbors[s.p].filter((n) => !s.u.includes(n));
    let free = 0;
    for (const n of moves) if (s.u.every((q) => room.dist[q][n] > 1)) free++;
    return free <= 1 && s.u.some((q) => room.dist[q][s.p] <= 2);
  }

  // Ordenação: testar primeiro o que tende a ser melhor melhora a poda.
  function orderOrders(s, orders) {
    const d = room.dist[s.p];
    const score = (o) => (o.type === 'hold' ? 0 : d[o.from] - d[o.to]);
    orders.sort((a, b) => score(b) - score(a));
  }
  function orderActions(s, actions) {
    const score = (a) => {
      if (a.type === 'echo') return -50;
      const to = a.type === 'move' || a.type === 'push' ? a.to : s.p;
      let near = 99;
      for (const q of s.u) near = Math.min(near, room.dist[q][to]);
      return Math.min(near, 4) * 3 - room.dist[to][room.exit];
    };
    return actions.sort((a, b) => score(b) - score(a));
  }

  return { ctx, value, reply, after, leaf };
}

// Escolhe a ordem. Determinística: mesmo estado, perfil e nível geram a mesma decisão.
export function chooseOrder(room, state, level, knownHabits, options = {}) {
  const profile = knownHabits || createProfile();
  const { lastMoves = [], useCache = true } = options;
  const search = createSearcher(room, level, useCache);
  const orders = machineOrders(room, state);
  const w = profile ? level.profileCap * confidence(profile, state) : 0;
  // Margem para não podar ordens que o perfil ainda poderia promover.
  const m = Math.min(0.85, w + (level.realism || 0));
  const margin = level.pressure || m ? Infinity : 10;

  let result = null, reached = 0;
  let ranking = orders.map((_, i) => i);
  for (let depth = 1; depth <= level.maxDepth; depth++) {
    search.ctx.limit = depth === 1 ? Infinity : level.nodes;
    try {
      const values = new Array(orders.length).fill(-Infinity);
      let best = -Infinity;
      for (const i of ranking) {
        const alpha = best === -Infinity || margin === Infinity ? -Infinity : best - margin;
        values[i] = search.reply(state, orders[i], depth, alpha, Infinity, 0, 0);
        best = Math.max(best, values[i]);
      }
      result = values;
      reached = depth;
      ranking = orders.map((_, i) => i).sort((a, b) => values[b] - values[a] || a - b);
      if (best > DECIDED) break;
    } catch (e) {
      if (e !== ABORT) throw e;
      break;
    }
  }

  // Leitura curta: mantém a pressão quando a análise profunda, que supõe um jogador
  // perfeito, enxerga várias ordens como equivalentes.
  const blend = reached > 2 ? (level.pressure || 0) : 0;
  const near = orders.map((order) => {
    if (!blend) return 0;
    search.ctx.limit = Infinity;
    return clip(search.reply(state, order, 2, -Infinity, Infinity, 0, 2));
  });

  // Penaliza o vai e volta sem ganho.
  const penalty = orders.map((o) =>
    o.type === 'move' && lastMoves[o.unit] === o.to ? 2.5 : 0);

  // Segunda leitura, rasa, ponderada pelo que o perfil espera do jogador.
  search.ctx.limit = Infinity;
  const prior = level.realism || 0;
  const expected = orders.map((order) => {
    if (!w && !prior) return 0;
    const actions = playerActions(room, state);
    let probs = predict(profile, room, state, order, actions, level.habits);
    if (w) { // quanto mais confiança, mais a leitura se concentra no hábito
      const power = 1 + 2 * Math.min(1, w / level.profileCap);
      const sharp = probs.map((p) => p ** power);
      const sum = sharp.reduce((a, b) => a + b, 0);
      probs = sharp.map((p) => p / sum);
    }
    const d = Math.min(2, reached);
    return actions.reduce((sum, a, k) =>
      sum + probs[k] * clip(search.after(state, a, order, d, -Infinity, Infinity, 0, 2)), 0);
  });

  // Interceptação: aproximar-se de onde a rota repetida vai levar.
  const route = profile && level.habits.repeat ? habitRoute(profile, room, state) : [];
  const target = route.length ? route[route.length - 1] : -1;
  const intercept = orders.map((o) => {
    if (target < 0 || o.type !== 'move') return 0;
    return level.intercept * (room.dist[o.from][target] - room.dist[o.to][target]);
  });

  const pick = (weight) => {
    let bestI = 0, bestScore = -Infinity;
    orders.forEach((_, i) => {
      const v = result[i];
      let score;
      if (v > DECIDED) score = 10 * WIN + v;          // vitória certa sempre prevalece
      else if (v < -DECIDED) score = -10 * WIN + v;   // derrota certa é sempre evitada
      else {
        const deep = (1 - blend) * clip(v) + blend * near[i];
        const mix = Math.min(0.85, prior + weight);
        score = (1 - mix) * deep + mix * expected[i] - penalty[i] + (weight ? intercept[i] : 0);
      }
      if (score > bestScore + 1e-9) { bestScore = score; bestI = i; }
    });
    return bestI;
  };

  const chosen = pick(w);
  const order = orders[chosen];
  const changedByProfile = w > 0 && pick(0) !== chosen;
  const forcedWin = result[chosen] > DECIDED;

  const prediction = predictReply(search, room, state, order, level, profile, w, reached);
  const reason = explain(room, state, order, prediction, { changedByProfile, forcedWin, weights: level.weights });

  return {
    order, reason, prediction,
    route: changedByProfile ? route : [],
    stats: { depth: reached, nodes: search.ctx.nodes, profileWeight: w, changedByProfile },
  };
}

// Onde a máquina acha que o jogador vai estar: mistura a melhor resposta com os hábitos.
function predictReply(search, room, state, order, level, profile, w, reached) {
  const actions = playerActions(room, state);
  const d = Math.max(1, Math.min(2, reached));
  search.ctx.limit = Infinity;
  const values = actions.map((a) => clip(search.after(state, a, order, d, -Infinity, Infinity, 0, 2)));
  const exps = values.map((v) => Math.exp(-v / 6));
  const total = exps.reduce((a, b) => a + b, 0) || 1;
  const habit = w ? predict(profile, room, state, order, actions, level.habits) : null;
  const trust = habit ? Math.min(0.9, (w / level.profileCap)) : 0;
  let best = 0, bestP = -1;
  actions.forEach((a, i) => {
    let p = (1 - trust) * (exps[i] / total) + trust * (habit ? habit[i] : 0);
    if (a.type === 'echo') p *= 0.5;
    if (p > bestP + 1e-12) { bestP = p; best = i; }
  });
  return actions[best];
}

