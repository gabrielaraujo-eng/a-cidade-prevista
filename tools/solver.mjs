// Verificador: procura estratégia vencedora contra QUALQUER sequência legal da máquina.
// O jogador vê a ordem antes de agir, então precisa existir uma resposta para cada ordem.
import { applyTurn, machineOrders, playerActions } from '../js/game/rules.js';
import { parseRoom, initialState, stateKey } from '../js/game/state.js';

export function createSolver(room, maxStates = 6_000_000) {
  const win = new Map();  // chave sem Bloqueio -> menor prazo já provado
  const lose = new Map(); // chave sem Bloqueio -> maior prazo já refutado
  let visits = 0;

  function canWin(s, turns) {
    if (turns <= 0) return false;
    if (!room.objectiveMask && room.dist[s.p][room.exit] > turns) return false;
    const key = stateKey({ ...s, lk: 0 });
    if (win.has(key) && win.get(key) <= turns) return true;
    if (lose.has(key) && lose.get(key) >= turns) return false;
    if (++visits > maxStates) throw new Error('limite do verificador');
    for (const order of machineOrders(room, s)) {
      if (!bestAction(s, order, turns)) {
        lose.set(key, Math.max(turns, lose.get(key) ?? 0));
        return false;
      }
    }
    win.set(key, Math.min(turns, win.get(key) ?? Infinity));
    return true;
  }

  // Resposta vencedora do jogador para a ordem, ou null.
  function bestAction(s, order, turns) {
    const actions = playerActions(room, s).sort((a, b) => rank(s, a) - rank(s, b));
    for (const action of actions) {
      const n = applyTurn(room, s, action, order).state;
      if (n.status === 'won') return action;
      if (n.status === 'play' && canWin(n, Math.min(turns - 1, room.lock - n.lk))) return action;
    }
    return null;
  }
  const rank = (s, a) => a.type === 'echo' ? 100
    : room.dist[a.type === 'move' || a.type === 'push' ? a.to : s.p][room.exit];

  return { canWin, bestAction, get visits() { return visits; } };
}

// Menor número de turnos que garante a vitória, ou null.
export function guaranteedTurns(room) {
  const solver = createSolver(room);
  const s = initialState(room);
  if (!solver.canWin(s, room.lock)) return null;
  for (let t = 1; t <= room.lock; t++) if (solver.canWin(s, t)) return t;
  return room.lock;
}

if (process.argv[1]?.endsWith('solver.mjs')) {
  const { ROOMS } = await import('../js/rooms/index.js');
  let ok = true;
  for (const def of ROOMS) {
    const turns = guaranteedTurns(parseRoom(def));
    let line = `Sala ${def.id} ${def.name}: `;
    line += turns === null ? 'SEM garantia de solução' : `vitória garantida em até ${turns} turnos (Bloqueio ${def.lock})`;
    if (turns === null) ok = false;
    if (def.echo) {
      const without = guaranteedTurns(parseRoom({ ...def, echo: 0 }));
      line += without === null ? ' | sem Eco não há vitória garantida' : ` | sem Eco: ${without}`;
    }
    console.log(line);
  }
  process.exit(ok ? 0 : 1);
}
