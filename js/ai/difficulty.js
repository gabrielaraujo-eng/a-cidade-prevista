// Os níveis mudam profundidade e prioridades estratégicas. Regras, unidades e cargas são iguais.
export const LEVELS = {
  observadora: {
    id: 'observadora', name: 'Observadora', maxDepth: 1, nodes: 1000, extend: false, profileCap: 0.45, intercept: 5,
    habits: { repeat: true, shortPath: false, threat: false, echo: false },
    weights: { chase: 3, route: 3, slack: 0, space: 0, guard: 0, mobility: 1, support: 0.25 },
    text: 'Olha 1 turno à frente. Já tenta reduzir suas saídas seguras; aprende repetições com pouca influência.',
  },
  analista: {
    id: 'analista', name: 'Analista', maxDepth: 2, nodes: 10000, extend: false, profileCap: 0.5, intercept: 6,
    habits: { repeat: true, shortPath: true, threat: false, echo: false },
    weights: { chase: 2, route: 4, slack: 3, space: 0, guard: 3, mobility: 1.8, support: 0.7 },
    text: 'Olha até 2 turnos. Protege a saída, fecha opções seguras e começa a coordenar os perseguidores.',
  },
  preditora: {
    id: 'preditora', name: 'Preditora', maxDepth: 4, nodes: 60000, extend: false, profileCap: 0.6, intercept: 6,
    habits: { repeat: true, shortPath: true, threat: true, echo: false },
    weights: { chase: 2, route: 4, slack: 3, space: 1, guard: 3, mobility: 2.8, support: 1.2 }, pressure: 0.5,
    text: 'Busca até 4 turnos. Fecha rotas seguras, coordena cercos e observa como você reage a ameaças.',
  },
  soberana: {
    id: 'soberana', name: 'Soberana', maxDepth: 9, nodes: 250000, extend: true, profileCap: 0.7, intercept: 8,
    habits: { repeat: true, shortPath: true, threat: true, echo: true },
    weights: { chase: 2, route: 4, slack: 3, space: 2, guard: 3, mobility: 4, support: 2 }, pressure: 0.5, realism: 0.25,
    text: 'Busca o mais fundo que o orçamento permite. Corta saídas, coordena cercos e usa todo o perfil, inclusive o Eco.',
  },
};
export const LEVEL_IDS = Object.keys(LEVELS);
export const DEFAULT_LEVEL = 'preditora';
