// Fluxo de uma tentativa: pedir ordem, receber ação, resolver o turno.
import { initialState } from './state.js';
import { applyTurn, playerActions, actionKey } from './rules.js';
import { observe } from '../ai/profile.js';

const MIN_THINK = 220;

export function createSession({ room, roomDef, levelId, profile, engine, onChange }) {
  const session = {
    room, roomDef, levelId, profile,
    state: initialState(room),
    phase: 'thinking', // thinking | ready | over | error
    plan: null,        // { order, reason, prediction, route, stats }
    turn: 1,
    log: [],
    last: null,        // resultado do último turno
  };
  let generation = 0;
  let lastMoves = [];

  async function think() {
    const mine = ++generation;
    session.phase = 'thinking';
    session.plan = null;
    onChange(session);
    const started = Date.now();
    try {
      const plan = await engine.request({
        roomDef, state: session.state, levelId, profile, lastMoves,
      });
      const wait = MIN_THINK - (Date.now() - started);
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      if (mine !== generation) return;
      session.plan = plan;
      session.phase = 'ready';
    } catch (error) {
      if (mine !== generation) return;
      session.phase = 'error';
      session.error = error.message;
    }
    onChange(session);
  }

  session.start = () => {
    generation++;
    engine.cancel();
    session.state = initialState(room);
    session.turn = 1;
    session.log = [];
    session.last = null;
    lastMoves = [];
    return think();
  };

  session.retry = think;

  session.stop = () => { generation++; engine.cancel(); };

  session.act = (action) => {
    if (session.phase !== 'ready') return false;
    const key = actionKey(action);
    if (!playerActions(room, session.state).some((a) => actionKey(a) === key)) return false;
    const before = session.state;
    const { order, prediction, reason } = session.plan;
    observe(profile, room, before, action, actionKey(prediction));
    const { state, info } = applyTurn(room, before, action, order);
    if (order.type === 'move' && state.status !== 'won' && !info.orderFailed) {
      lastMoves[order.unit] = before.u[order.unit];
    }
    session.state = state;
    session.last = { before, action, order, reason, info, guessed: actionKey(prediction) === key };
    session.log.unshift({ turn: session.turn, ...session.last });
    if (state.status === 'play') {
      session.turn++;
      think();
    } else {
      session.phase = 'over';
      onChange(session);
    }
    return true;
  };

  return session;
}
