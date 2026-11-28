import test from 'node:test';
import assert from 'node:assert/strict';
import { parseRoom, initialState, stateKey } from '../js/game/state.js';
import { applyTurn, machineOrders, playerActions, dangerCells } from '../js/game/rules.js';
import { createProfile, observe, habitRoute } from '../js/ai/profile.js';

const roomOf = (map, extra = {}) => parseRoom({ id: 'mecânica', lock: 20, echo: 0, map, ...extra });
const hold = { type: 'hold' };

test('painel alterna a porta e a porta fechada bloqueia movimento', () => {
  const room = roomOf(['X...', '.D..', 'PS.H']);
  const s = initialState(room);
  assert.equal(playerActions(room, s).some((a) => a.to === room.doorCells[0]), false);
  const action = playerActions(room, s).find((a) => a.to === room.switchCells[0]);
  const next = applyTurn(room, s, action, hold).state;
  assert.equal(next.d & 1, 1);
  assert.ok(playerActions(room, next).some((a) => a.to === room.doorCells[0]));
});

test('sentinela gira por ordens anunciadas e linha de visada captura', () => {
  const room = roomOf(['....X', '..V..', '.P...'], { sentryDirections: [1] });
  const s = initialState(room);
  const order = machineOrders(room, s).find((o) => o.type === 'hold');
  assert.ok(order);
  const action = playerActions(room, s).find((a) => a.to === 12);
  const next = applyTurn(room, s, action, order).state;
  assert.equal(next.status, 'captured');
  assert.ok(dangerCells(room, s, order).has(12));
});

test('sensor dispara uma vez, acelera o Bloqueio e respeita o limite', () => {
  const room = roomOf(['X....', 'PT..H'], { sensorLimit: 1, sensorCost: 1 });
  const s = initialState(room);
  const action = playerActions(room, s).find((a) => a.to === room.sensorCells[0]);
  const r = applyTurn(room, s, action, hold);
  assert.equal(r.info.sensorTriggered, true);
  assert.equal(r.state.al, 1);
  assert.equal(r.state.lk, 2);
  assert.equal(r.state.status, 'locked');
});

test('saída exigida por sensor permanece fechada até uma detecção', () => {
  const room = roomOf(['XT.', 'P.H'], { requiresSensor: true, sensorLimit: 3 });
  const s = initialState(room);
  assert.equal(playerActions(room, s).some((a) => a.to === room.exit), false);
  assert.ok(playerActions(room, { ...s, al: 1 }).some((a) => a.to === room.exit));
});

test('saída fica indisponível até coletar todos os núcleos', () => {
  const room = roomOf(['XK.', '...', 'P.H']);
  const s = initialState(room);
  assert.equal(playerActions(room, s).some((a) => a.to === room.exit), false);
  const toMiddle = playerActions(room, s).find((a) => a.to === 3);
  const s1 = applyTurn(room, s, toMiddle, hold).state;
  const s2 = applyTurn(room, s1, playerActions(room, s1).find((a) => a.to === 4), hold).state;
  const next = applyTurn(room, s2, playerActions(room, s2).find((a) => a.to === room.objectiveCells[0]), hold).state;
  assert.equal(next.o, 1);
  assert.ok(playerActions(room, next).some((a) => a.to === room.exit));
});

test('pisar na isca atrai uma unidade por quatro ordens', () => {
  const room = roomOf(['X....', 'P.F.H']);
  const s = { ...initialState(room), p: 6 };
  const decoy = playerActions(room, s).find((a) => a.to === room.decoyCells[0]);
  const next = applyTurn(room, s, decoy, hold).state;
  assert.deepEqual([next.fc, next.fl], [room.decoyCells[0], 4]);
  const orders = machineOrders(room, next);
  assert.ok(orders.length > 0);
  assert.ok(orders.every((o) => o.type === 'move' && room.dist[next.fc][o.to] < room.dist[next.fc][o.from]));
});

test('empurrar bloco move jogador e obstáculo; estado distingue posições', () => {
  const room = roomOf(['X....', 'P.B.H']);
  const s = { ...initialState(room), p: 6 };
  const push = playerActions(room, s).find((a) => a.type === 'push');
  assert.ok(push);
  const next = applyTurn(room, s, push, hold).state;
  assert.equal(next.p, push.to);
  assert.equal(next.b[0], push.blockTo);
  assert.notEqual(stateKey(s), stateKey(next));
});

test('o perfil aprende empurrões como progresso numa rota repetida', () => {
  const room = roomOf(['....X', 'P.B.H']);
  const s = { ...initialState(room), p: 6 };
  const push = playerActions(room, s).find((a) => a.type === 'push');
  const profile = createProfile();
  observe(profile, room, s, push);
  observe(profile, room, s, push);
  assert.deepEqual(habitRoute(profile, room, s), [push.to]);
});
