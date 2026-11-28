import test from 'node:test';
import assert from 'node:assert/strict';
import { parseRoom, initialState } from '../js/game/state.js';
import { applyTurn, playerActions, machineOrders, dangerCells, echoTargets } from '../js/game/rules.js';

const make = (map, extra = {}) => parseRoom({ id: 't', map, lock: 20, echo: 0, ...extra });
const hold = { type: 'hold' };
const wait = { type: 'wait' };
const at = (room, x, y) => y * room.w + x;

test('movimento é ortogonal e não atravessa parede nem unidade', () => {
  const room = make(['X..', '.#.', 'PH.']);
  const moves = playerActions(room, initialState(room)).filter((a) => a.type === 'move');
  assert.deepEqual(moves.map((a) => a.to), [at(room, 0, 1)]);
});

test('chegar à saída vence antes de a ordem ser executada', () => {
  const room = make(['PXH', '...']);
  const order = { type: 'move', unit: 0, from: at(room, 2, 0), to: at(room, 2, 1) };
  const r = applyTurn(room, initialState(room), { type: 'move', to: room.exit }, order);
  assert.equal(r.state.status, 'won');
  assert.equal(r.state.u[0], at(room, 2, 0));
});

test('a captura é verificada depois do movimento da unidade', () => {
  const room = make(['P.H.X']);
  const s = initialState(room);
  const approach = { type: 'move', unit: 0, from: 2, to: 1 };
  assert.equal(applyTurn(room, s, wait, approach).state.status, 'captured');
  const retreat = { type: 'move', unit: 0, from: 2, to: 3 };
  assert.equal(applyTurn(room, s, { type: 'move', to: 1 }, retreat).state.status, 'play');
});

test('ordem impossível falha sem substituição', () => {
  const room = make(['P.H', '...', '..X']);
  const order = { type: 'move', unit: 0, from: 2, to: 1 };
  const r = applyTurn(room, initialState(room), { type: 'move', to: 1 }, order);
  assert.equal(r.info.orderFailed, true);
  assert.equal(r.state.u[0], 2);
});

test('unidades nunca recebem ordem para ocupar a saída', () => {
  const room = make(['HX.', '...', 'P..']);
  assert.ok(machineOrders(room, initialState(room)).every((o) => o.to !== room.exit));
});

test('o Bloqueio cheio encerra a sala', () => {
  const room = make(['P....H', '.....X'], { lock: 1 });
  assert.equal(applyTurn(room, initialState(room), wait, hold).state.status, 'locked');
});

test('Eco respeita alcance e paredes', () => {
  const room = make(['P..#.X', '......', '......', '......', '.....H']);
  const t = echoTargets(room, initialState(room));
  assert.ok(t.includes(2) && !t.includes(3) && !t.includes(4));
  assert.ok(t.includes(at(room, 0, 3)) && !t.includes(at(room, 0, 4)));
});

test('Eco obriga as duas ordens seguintes e depois acaba', () => {
  const room = make(['P.....H', '.......', 'X......'], { echo: 1 });
  let s = initialState(room);
  s = applyTurn(room, s, { type: 'echo', to: 3 }, hold).state; // a ordem já anunciada não muda
  assert.deepEqual([s.el, s.ch], [2, 0]);
  for (let i = 0; i < 2; i++) {
    const orders = machineOrders(room, s);
    assert.ok(orders.length > 0);
    assert.ok(orders.every((o) => o.type === 'move' && room.dist[3][o.to] < room.dist[3][o.from]));
    assert.ok(!playerActions(room, s).some((a) => a.type === 'echo'));
    s = applyTurn(room, s, wait, orders[0]).state;
  }
  assert.deepEqual([s.el, s.ec], [0, -1]);
  assert.ok(machineOrders(room, s).some((o) => o.type === 'hold'));
});

test('quem está sobre o sinal mantém posição', () => {
  const room = make(['P..H...', '.......', 'X......']);
  const s = { ...initialState(room), ec: 3, el: 2 };
  assert.deepEqual(machineOrders(room, s), [{ type: 'hold' }]);
});

test('quem está longe demais não é obrigado', () => {
  const room = make(['P.....H', 'X......']);
  const s = { ...initialState(room), ec: 1, el: 2 };
  assert.ok(machineOrders(room, s).some((o) => o.type === 'hold'));
});

test('casas hachuradas coincidem com o resultado real do turno', () => {
  const room = make(['..X..', '.#.#.', '..H..', '.....', 'P....']);
  const s = initialState(room);
  for (const order of machineOrders(room, s)) {
    const danger = dangerCells(room, s, order);
    for (const a of playerActions(room, s)) {
      const r = applyTurn(room, s, a, order).state;
      if (r.status !== 'won') assert.equal(r.status === 'captured', danger.has(r.p));
    }
  }
});
