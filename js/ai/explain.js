// Motivo curto da ordem, tirado dos fatores que de fato pesaram.
import { applyTurn } from '../game/rules.js';
import { analyze } from './evaluate.js';

export const REASONS = {
  echo: 'Respondendo ao Eco',
  trap: 'Cerco fechando',
  habit: 'Hábito detectado',
  route: 'Cortando sua rota',
  guard: 'Protegendo a saída',
  space: 'Reduzindo seu espaço',
  mobility: 'Fechando opções seguras',
  support: 'Coordenando perseguidores',
  chase: 'Aproximando',
  hold: 'Mantendo posição',
  adjust: 'Reposicionando',
};

export function explain(room, s, order, reply, ctx) {
  if (s.el > 0) return 'echo';
  if (ctx.forcedWin) return 'trap';
  if (ctx.changedByProfile) return 'habit';
  if (order.type === 'hold') return 'hold';
  // Compara o turno com a ordem e sem ela, para a mesma resposta prevista.
  const a = analyze(room, applyTurn(room, s, reply, order).state);
  const b = analyze(room, applyTurn(room, s, reply, { type: 'hold' }).state);
  const far = (d) => (d < 0 ? 99 : d);
  if (ctx.weights.guard && a.guard > b.guard) return 'guard';
  if (ctx.weights.mobility && a.safeMoves < b.safeMoves) return 'mobility';
  if (ctx.weights.support && a.support < b.support) return 'support';
  if (far(a.exitDist) > far(b.exitDist)) return 'route';
  if (ctx.weights.space && a.space < b.space) return 'space';
  if (a.nearest < b.nearest) return 'chase';
  return 'adjust';
}
