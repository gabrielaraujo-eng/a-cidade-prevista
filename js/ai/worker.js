// A análise roda aqui para não travar a interface.
import { parseRoom } from '../game/state.js';
import { LEVELS } from './difficulty.js';
import { chooseOrder } from './search.js';

const parsed = new Map();

self.onmessage = ({ data }) => {
  const { id, roomDef, state, levelId, profile, lastMoves } = data;
  try {
    let room = parsed.get(roomDef.id);
    if (!room) parsed.set(roomDef.id, (room = parseRoom(roomDef)));
    const result = chooseOrder(room, state, LEVELS[levelId], profile, { lastMoves });
    self.postMessage({ id, result });
  } catch (error) {
    self.postMessage({ id, error: String(error?.message || error) });
  }
};
