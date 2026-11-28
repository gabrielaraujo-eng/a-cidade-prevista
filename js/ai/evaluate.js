// Nota de uma posição do ponto de vista da máquina (maior = melhor para ela).
import { isAdjacent, isCellOpen } from '../game/rules.js';

const scratch = { dist: new Int16Array(128), queue: new Int16Array(128) };

function distances(room, s, start) {
  const { dist, queue } = scratch;
  dist.fill(-1, 0, room.size);
  dist[start] = 0; queue[0] = start;
  let head = 0, tail = 1;
  while (head < tail) {
    const c = queue[head++];
    for (const n of room.neighbors[c]) {
      if (dist[n] >= 0 || !isCellOpen(room, s, n)) continue;
      dist[n] = dist[c] + 1;
      queue[tail++] = n;
    }
  }
  return Array.from(dist.slice(0, room.size));
}

function objectiveRoute(room, s) {
  const missing = room.objectiveCells.filter((_, i) => !(s.o & (1 << i)));
  if (!missing.length) return 0;
  if (missing.length > 8) return 12;
  const cells = [s.p, ...missing];
  const d = cells.map((c) => room.dist[c]);
  const dp = new Map();
  for (let i = 0; i < missing.length; i++) dp.set(`${1 << i}:${i}`, d[0][missing[i]]);
  for (let mask = 1; mask < (1 << missing.length); mask++) {
    for (let last = 0; last < missing.length; last++) {
      const here = dp.get(`${mask}:${last}`);
      if (here === undefined || !(mask & (1 << last))) continue;
      for (let next = 0; next < missing.length; next++) {
        if (mask & (1 << next)) continue;
        const key = `${mask | (1 << next)}:${next}`;
        dp.set(key, Math.min(dp.get(key) ?? Infinity, here + room.dist[missing[last]][missing[next]]));
      }
    }
  }
  let best = Infinity, full = (1 << missing.length) - 1;
  for (let last = 0; last < missing.length; last++) best = Math.min(best, (dp.get(`${full}:${last}`) ?? Infinity) + room.dist[missing[last]][room.exit]);
  return Number.isFinite(best) ? best : 12;
}

function sentryThreat(room, s, cell) {
  let threats = 0;
  for (let i = 0; i < room.sentinelStarts.length; i++) {
    const origin = room.sentinelStarts[i], dir = [[0, -1], [1, 0], [0, 1], [-1, 0]][s.sd[i]];
    let x = origin % room.w, y = (origin / room.w) | 0;
    while (true) {
      x += dir[0]; y += dir[1];
      if (x < 0 || y < 0 || x >= room.w || y >= room.h) break;
      const c = y * room.w + x;
      if (!isCellOpen(room, s, c)) break;
      if (c === cell) { threats++; break; }
    }
  }
  return threats;
}

// Busca por casas alcançáveis, considerando eclusas fechadas e quadras móveis.
export function analyze(room, s) {
  const dist = distances(room, s, s.p);
  let exitDist = dist[room.exit], space = 0;
  for (let c = 0; c < room.size; c++) {
    if (dist[c] <= 0 || c === room.exit) continue;
    let reach = 99;
    for (const q of s.u) reach = Math.min(reach, room.dist[q][c]);
    if (reach <= 1 || reach - 1 < dist[c]) continue;
    space++;
  }
  let nearest = 99;
  for (const q of s.u) nearest = Math.min(nearest, room.dist[s.p][q]);
  let safeMoves = 0;
  for (const n of room.neighbors[s.p]) {
    if (!isCellOpen(room, s, n) || s.u.includes(n) || room.sentinelStarts.includes(n)) continue;
    if (n === room.exit || (s.u.every((q) => room.dist[q][n] > 1) && !sentryThreat(room, s, n))) safeMoves++;
  }
  const pursuerDistances = s.u.map((q) => room.dist[s.p][q]).sort((a, b) => a - b);
  const support = pursuerDistances.length > 1 ? pursuerDistances[1] : 0;
  let guard = 4;
  for (const a of room.neighbors[room.exit]) {
    let cover = 99;
    for (const q of s.u) cover = Math.min(cover, Math.max(0, room.dist[q][a] - 1));
    guard = Math.min(guard, Math.max(-6, room.dist[s.p][a] - cover));
  }
  const objectives = objectiveRoute(room, s);
  const sensorRisk = Math.max(0, (room.sensorLimit || 99) - s.al);
  return { exitDist, space, nearest, safeMoves, support, guard, turnsLeft: room.lock - s.lk, objectives, sensorRisk };
}

export function evaluate(room, s, weights) {
  const f = analyze(room, s);
  const raw = room.dist[s.p][room.exit];
  const route = f.exitDist >= 0 ? f.exitDist : raw + 9;
  const slack = f.turnsLeft - route;
  let score = weights.route * (route + f.objectives) - weights.chase * Math.min(f.nearest, 12);
  if (weights.slack) score -= weights.slack * Math.min(slack - f.objectives, 10) - (slack < f.objectives ? 40 : 0);
  if (weights.space) score -= weights.space * Math.min(f.space, 16) * 0.5;
  if (weights.mobility) score -= weights.mobility * Math.min(f.safeMoves, 8) * 2;
  if (weights.support) score -= weights.support * Math.min(f.support, 12);
  if (weights.guard) score += weights.guard * f.guard;
  if (room.sensorLimit) score += (weights.slack || weights.route) * Math.max(0, s.al + 1 - room.sensorLimit) * 20;
  for (const q of s.u) if (isAdjacent(room, q, s.p)) score += 50;
  score += sentryThreat(room, s, s.p) * 50;
  return score;
}
