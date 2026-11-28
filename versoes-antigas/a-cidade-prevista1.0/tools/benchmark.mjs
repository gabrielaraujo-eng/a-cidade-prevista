// Compara os níveis contra jogadores automáticos e mede o tempo de decisão.
import { parseRoom } from '../js/game/state.js';
import { LEVEL_IDS } from '../js/ai/difficulty.js';
import { ROOMS } from '../js/rooms/index.js';
import { play, hasty, careful, reseed } from './bots.mjs';

const GAMES = Number(process.argv[2]) || 40;
const bots = { apressado: (r, s, o) => hasty(r, s, o), cuidadoso: careful };

for (const level of LEVEL_IDS) {
  let wins = 0, total = 0, maxMs = 0, maxNodes = 0;
  const parts = [], depths = [];
  for (const def of ROOMS) {
    const room = parseRoom(def);
    for (const [name, bot] of Object.entries(bots)) {
      let w = 0;
      for (let i = 0; i < GAMES; i++) {
        reseed(5000 + i * 131);
        const r = play(room, level, bot);
        if (r.status === 'won') w++;
        maxMs = Math.max(maxMs, r.maxMs);
        maxNodes = Math.max(maxNodes, ...r.nodes);
        depths.push(...r.depths);
      }
      parts.push(`sala ${def.id} ${name} ${w}/${GAMES}`);
      wins += w; total += GAMES;
    }
  }
  depths.sort((a, b) => a - b);
  console.log(`${level}: jogador venceu ${wins}/${total}; profundidade mediana ${depths[depths.length >> 1]}; maior decisão ${maxMs.toFixed(0)} ms; pico de posições ${maxNodes}`);
  console.log(`  ${parts.join(' | ')}`);
}
