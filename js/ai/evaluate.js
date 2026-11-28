// Nota de uma posição do ponto de vista da máquina (maior = melhor para ela).
import { isAdjacent } from '../game/rules.js';

const scratch = { dist: new Int16Array(128), queue: new Int16Array(128) };

// Busca em largura a partir do jogador, evitando casas que ele não alcança antes de um Perseguidor.
export function analyze(room, s) {
  const { dist, queue } = scratch;
  dist.fill(-1, 0, room.size);
  dist[s.p] = 0;
  queue[0] = s.p;
  let head = 0, tail = 1, exitDist = -1, space = 0;
  while (head < tail) {
    const c = queue[head++];
    for (const n of room.neighbors[c]) {
      if (dist[n] >= 0) continue;
      const d = dist[c] + 1;
      if (n !== room.exit) {
        let reach = 99;
        for (const q of s.u) if (room.dist[q][n] < reach) reach = room.dist[q][n];
        if (reach <= 1 || reach - 1 < d) continue; // a zona chega antes
        space++;
      } else if (exitDist < 0) exitDist = d;
      dist[n] = d;
      queue[tail++] = n;
    }
  }
  let nearest = 99;
  for (const q of s.u) nearest = Math.min(nearest, room.dist[s.p][q]);

  // Opções adjacentes que não colocam o jogador imediatamente ao lado de uma unidade.
  let safeMoves = 0;
  for (const n of room.neighbors[s.p]) {
    if (s.u.includes(n)) continue;
    if (n === room.exit || s.u.every((q) => room.dist[q][n] > 1)) safeMoves++;
  }
  const pursuerDistances = s.u.map((q) => room.dist[s.p][q]).sort((a, b) => a - b);
  const support = pursuerDistances.length > 1 ? pursuerDistances[1] : 0;

  // Folga na entrada mais frágil: positiva se a zona de captura chega antes do jogador.
  let guard = 4;
  for (const a of room.neighbors[room.exit]) {
    let cover = 99;
    for (const q of s.u) cover = Math.min(cover, Math.max(0, room.dist[q][a] - 1));
    guard = Math.min(guard, Math.max(-6, room.dist[s.p][a] - cover));
  }
  return { exitDist, space, nearest, safeMoves, support, guard, turnsLeft: room.lock - s.lk };
}

export function evaluate(room, s, weights) {
  const f = analyze(room, s);
  const raw = room.dist[s.p][room.exit];
  // Sem rota segura agora: vale como um desvio longo.
  const route = f.exitDist >= 0 ? f.exitDist : raw + 9;
  const slack = f.turnsLeft - route;
  let score = weights.route * route - weights.chase * Math.min(f.nearest, 12);
  if (weights.slack) score -= weights.slack * Math.min(slack, 10) - (slack < 0 ? 40 : 0);
  if (weights.space) score -= weights.space * Math.min(f.space, 16) * 0.5;
  if (weights.mobility) score -= weights.mobility * Math.min(f.safeMoves, 8) * 2;
  if (weights.support) score -= weights.support * Math.min(f.support, 12);
  if (weights.guard) score += weights.guard * f.guard;
  for (const q of s.u) if (isAdjacent(room, q, s.p)) score += 50;
  return score;
}
