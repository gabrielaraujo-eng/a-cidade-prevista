import test from 'node:test';
import assert from 'node:assert/strict';
import { parseRoom, initialState } from '../js/game/state.js';
import { applyTurn, machineOrders, playerActions, orderKey, actionKey } from '../js/game/rules.js';
import { chooseOrder } from '../js/ai/search.js';
import { LEVELS, LEVEL_IDS } from '../js/ai/difficulty.js';
import { analyze, evaluate } from '../js/ai/evaluate.js';
import { createProfile, observe, habitRoute, confidence } from '../js/ai/profile.js';
import { ROOMS } from '../js/rooms/index.js';
import { hasty, reseed, play } from '../tools/bots.mjs';
import { createSolver } from '../tools/solver.mjs';

test('toda ordem escolhida é legal, em todas as salas e níveis', () => {
  for (const def of ROOMS) {
    const room = parseRoom(def);
    for (const level of LEVEL_IDS) {
      reseed(7);
      const trace = [];
      play(room, level, (r, s, o) => hasty(r, s, o, 0.3), createProfile(), trace);
      for (const t of trace) assert.ok(machineOrders(room, t.s).map(orderKey).includes(orderKey(t.order)));
    }
  }
});

test('mesmo estado, perfil e nível geram a mesma decisão', () => {
  for (const def of ROOMS) {
    const room = parseRoom(def);
    for (const level of LEVEL_IDS) {
      const a = chooseOrder(room, initialState(room), LEVELS[level], createProfile());
      const b = chooseOrder(room, initialState(room), LEVELS[level], createProfile());
      assert.deepEqual([a.order, a.reason, a.prediction], [b.order, b.reason, b.prediction]);
      assert.ok(a.prediction && ['move', 'wait', 'echo'].includes(a.prediction.type));
    }
  }
});

test('a avaliação considera saídas seguras e apoio do segundo perseguidor', () => {
  const room = parseRoom({ id: 'coordenação', lock: 20, map: [
    '#########', '#.......#', '#P.....X#', '#..H.H..#', '#.......#', '#########',
  ] });
  const open = initialState(room);
  const closing = { ...open, u: [room.w + 2, 2 * room.w + 4] };
  assert.equal(analyze(room, open).safeMoves, 3);
  assert.equal(analyze(room, closing).safeMoves, 1);
  assert.equal(analyze(room, open).support, 5);
  assert.equal(analyze(room, closing).support, 3);

  const base = { route: 0, chase: 0, slack: 0, space: 0, guard: 0 };
  assert.ok(evaluate(room, closing, { ...base, mobility: 1 }) > evaluate(room, open, { ...base, mobility: 1 }));
  assert.ok(evaluate(room, closing, { ...base, support: 1 }) > evaluate(room, open, { ...base, support: 1 }));
});

test('o cache não muda a decisão', () => {
  for (const def of ROOMS) {
    const room = parseRoom(def);
    const level = { ...LEVELS.preditora, nodes: 1e9 };
    reseed(3);
    const trace = [];
    play(room, 'analista', (r, s, o) => hasty(r, s, o, 0.3), createProfile(), trace);
    for (const t of trace.slice(0, 6)) {
      const a = chooseOrder(room, t.s, level, null, { useCache: true });
      const b = chooseOrder(room, t.s, level, null, { useCache: false });
      assert.equal(orderKey(a.order), orderKey(b.order));
    }
  }
});

test('captura disponível em um turno é aproveitada', () => {
  // Corredor sem saída lateral: avançar encurrala o jogador.
  const room = parseRoom({ id: 't', lock: 20, map: ['P..H.X', '####.#', '####..'] });
  for (const level of LEVEL_IDS) {
    const r = chooseOrder(room, initialState(room), LEVELS[level], null);
    assert.equal(r.order.to, 2, level);
    const escapes = playerActions(room, initialState(room))
      .filter((a) => applyTurn(room, initialState(room), a, r.order).state.status === 'play');
    assert.ok(escapes.length <= 1);
  }
});

test('o perfil reconhece uma rota repetida e perde confiança ao errar', () => {
  const room = parseRoom(ROOMS[1]);
  const profile = createProfile();
  const s0 = initialState(room);
  const first = { type: 'move', to: s0.p - room.w };
  const s1 = { ...s0, p: first.to };
  const second = { type: 'move', to: s1.p - room.w };
  for (let i = 0; i < 3; i++) {
    observe(profile, room, s0, first, actionKey(first));
    observe(profile, room, s1, second, actionKey(second));
  }
  assert.deepEqual(habitRoute(profile, room, s0), [first.to, second.to]);
  const before = confidence(profile, s0);
  for (let i = 0; i < 4; i++) observe(profile, room, s1, { type: 'wait' }, actionKey(second));
  assert.ok(confidence(profile, s0) < before);
});

test('o hábito altera ordens em todos os níveis na sala 2', () => {
  const room = parseRoom(ROOMS[1]);
  for (const level of LEVEL_IDS) {
    let changed = 0;
    for (let g = 0; g < 12 && !changed; g++) {
      reseed(900 + g * 17);
      const trace = [];
      play(room, level, (r, s, o) => hasty(r, s, o, 0.2), createProfile(), trace);
      const profile = createProfile();
      for (let i = 0; i < 3; i++) for (const t of trace) observe(profile, room, t.s, t.action, actionKey(t.action));
      for (const t of trace) {
        const a = chooseOrder(room, t.s, LEVELS[level], createProfile());
        const b = chooseOrder(room, t.s, LEVELS[level], profile);
        if (orderKey(a.order) !== orderKey(b.order)) changed++;
      }
    }
    assert.ok(changed > 0, level);
  }
});

test('a solução comprovada vence os quatro níveis nas três salas', () => {
  for (const def of ROOMS) {
    const room = parseRoom(def);
    const solver = createSolver(room);
    assert.ok(solver.canWin(initialState(room), room.lock), `sala ${def.id}`);
    for (const level of LEVEL_IDS) {
      const r = play(room, level, (rm, s, o) => solver.bestAction(s, o, rm.lock - s.lk));
      assert.equal(r.status, 'won', `sala ${def.id} ${level}`);
    }
  }
});

test('a sala 5 não tem vitória garantida sem o Eco', () => {
  const room = parseRoom({ ...ROOMS[2], echo: 0 });
  assert.equal(createSolver(room).canWin(initialState(room), room.lock), false);
});
