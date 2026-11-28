// Hábitos do jogador: contagens e pesos, obtidos só de ações feitas dentro do jogo.
import { actionKey, applyTurn } from '../game/rules.js';

const DECAY = 0.8;

export function createProfile() {
  return {
    cells: {},                                   // casa -> { ação: peso }
    short: { yes: 0, no: 0 },                    // usa o caminho mais curto?
    threat: { retreat: 0, hold: 0, advance: 0 }, // reação com ameaça perto
    echo: { cells: {}, after: { exit: 0, other: 0 } },
    hits: 0, misses: 0, turns: 0,
  };
}

const nearest = (room, s, cell) => Math.min(99, ...s.u.map((q) => room.dist[cell][q]));

function reaction(room, s, a) {
  if (a.type !== 'move' && a.type !== 'push') return 'hold';
  return nearest(room, s, a.to) > nearest(room, s, s.p) ? 'retreat' : 'advance';
}
const towardExit = (room, s, a) =>
  (a.type === 'move' || a.type === 'push') && room.dist[a.to][room.exit] < room.dist[s.p][room.exit];

export function observe(profile, room, s, action, predictedKey) {
  const key = actionKey(action);
  const table = (profile.cells[s.p] ||= {});
  for (const k in table) table[k] *= DECAY;
  table[key] = (table[key] || 0) + 1;

  if (room.neighbors[s.p].length > 1) {
    for (const k in profile.short) profile.short[k] *= 0.95;
    profile.short[towardExit(room, s, action) ? 'yes' : 'no']++;
  }
  if (nearest(room, s, s.p) <= 3) {
    for (const k in profile.threat) profile.threat[k] *= 0.9;
    profile.threat[reaction(room, s, action)]++;
  }
  if (action.type === 'echo') profile.echo.cells[s.p] = (profile.echo.cells[s.p] || 0) + 1;
  if (s.el > 0 && action.type === 'move') profile.echo.after[towardExit(room, s, action) ? 'exit' : 'other']++;

  if (predictedKey) {
    profile.hits *= 0.85;
    profile.misses *= 0.85;
    profile[predictedKey === key ? 'hits' : 'misses']++;
  }
  profile.turns++;
}

// Confiança de 0 a 1 para a casa atual. Cresce com repetição e cai com erros.
export function confidence(profile, s) {
  const table = profile.cells[s.p];
  let repeat = 0;
  if (table) {
    const values = Object.values(table);
    const total = values.reduce((a, b) => a + b, 0);
    if (total > 0) repeat = (total / (total + 0.8)) * (Math.max(...values) / total);
  }
  const accuracy = (profile.hits + 1) / (profile.hits + profile.misses + 2);
  const general = (profile.turns / (profile.turns + 12)) * 0.4;
  return Math.min(1, Math.max(repeat, general) * (0.5 + accuracy));
}

// Probabilidade estimada de cada ação, dada a ordem já anunciada.
export function predict(profile, room, s, order, actions, habits) {
  const table = profile.cells[s.p] || {};
  const total = Object.values(table).reduce((a, b) => a + b, 0);
  const shortN = profile.short.yes + profile.short.no;
  const shortRate = shortN ? profile.short.yes / shortN : 0.5;
  const t = profile.threat, threatN = t.retreat + t.hold + t.advance;
  const threatened = nearest(room, s, s.p) <= 3;

  const weights = actions.map((a) => {
    const next = applyTurn(room, s, a, order).state;
    if (next.status === 'won') return 8;
    let v = a.type === 'echo' ? 0.12 : a.type === 'wait' ? 0.6 : 1;
    if (towardExit(room, s, a)) v *= 1.4;
    if (habits.repeat && total) v *= 1 + 8 * ((table[actionKey(a)] || 0) / total);
    if (habits.shortPath && shortN > 2 && towardExit(room, s, a)) v *= 1 + 2 * Math.max(0, shortRate - 0.5);
    if (habits.threat && threatened && threatN > 2) v *= 0.6 + 1.5 * (t[reaction(room, s, a)] / threatN);
    if (habits.echo) {
      if (a.type === 'echo' && profile.echo.cells[s.p]) v *= 1 + 6 * profile.echo.cells[s.p];
      const e = profile.echo.after;
      if (s.el > 0 && e.exit > e.other && towardExit(room, s, a)) v *= 1.6;
    }
    return next.status === 'captured' ? v * 0.02 : v;
  });
  const sum = weights.reduce((a, b) => a + b, 0);
  return weights.map((v) => v / sum);
}

// Rota provável: segue, a partir da casa atual, o movimento que você mais repetiu em cada ponto.
export function habitRoute(profile, room, s, steps = 3) {
  const route = [];
  let cell = s.p;
  for (let i = 0; i < steps; i++) {
    const entries = Object.entries(profile.cells[cell] || {});
    const total = entries.reduce((a, [, v]) => a + v, 0);
    if (total < 1.5) break; // uma única passagem não é hábito
    const [key, v] = entries.sort((a, b) => b[1] - a[1])[0];
    if (v / total < 0.55 || !['m', 'p'].includes(key[0])) break;
    const to = +(key[0] === 'p' ? key.slice(1).split('>')[0] : key.slice(1));
    if (!room.neighbors[cell].includes(to) || route.includes(to) || to === s.p) break;
    route.push(to);
    cell = to;
  }
  return route;
}
