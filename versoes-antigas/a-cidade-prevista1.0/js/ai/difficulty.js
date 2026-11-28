// Os níveis mudam só a força da análise. Regras, unidades, Bloqueio e cargas são iguais.
export const LEVELS = {
  observadora: {
    id: 'observadora', name: 'Observadora', maxDepth: 1, nodes: 1000, extend: false, profileCap: 0.45, intercept: 5,
    habits: { repeat: true, shortPath: false, threat: false, echo: false },
    weights: { chase: 3, route: 3, slack: 0, space: 0, guard: 0 },
    text: 'Olha 1 turno à frente. Persegue e mede distâncias. Aprende apenas repetições, com pouca influência.',
  },
  analista: {
    id: 'analista', name: 'Analista', maxDepth: 2, nodes: 10000, extend: false, profileCap: 0.5, intercept: 6,
    habits: { repeat: true, shortPath: true, threat: false, echo: false },
    weights: { chase: 2, route: 4, slack: 3, space: 0, guard: 3 },
    text: 'Olha até 2 turnos. Avalia rotas e a saída. Percebe se você prefere o caminho curto.',
  },
  preditora: {
    id: 'preditora', name: 'Preditora', maxDepth: 4, nodes: 60000, extend: false, profileCap: 0.6, intercept: 6,
    habits: { repeat: true, shortPath: true, threat: true, echo: false },
    weights: { chase: 2, route: 4, slack: 3, space: 1, guard: 3 }, pressure: 0.5,
    text: 'Busca até 4 turnos. Avalia espaço livre e passagens. Observa como você reage a ameaças.',
  },
  soberana: {
    id: 'soberana', name: 'Soberana', maxDepth: 9, nodes: 250000, extend: true, profileCap: 0.7, intercept: 8,
    habits: { repeat: true, shortPath: true, threat: true, echo: true },
    weights: { chase: 2, route: 4, slack: 3, space: 2, guard: 3 }, pressure: 0.5, realism: 0.25,
    text: 'Busca o mais fundo que o orçamento permite e estende cercos. Usa todo o perfil, inclusive o Eco.',
  },
};
export const LEVEL_IDS = Object.keys(LEVELS);
export const DEFAULT_LEVEL = 'preditora';
