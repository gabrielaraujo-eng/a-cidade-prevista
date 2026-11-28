export default {
  id: 4, name: 'Linha de Visada',
  objective: 'Cruze o corredor sem permanecer no feixe da sentinela.',
  intro: 'A sentinela varre 90° após cada turno. Paredes, portas fechadas e blocos interrompem o feixe.',
  hint: 'A orientação muda depois da ordem. Planeje a casa de chegada, não só o próximo passo.',
  lock: 22, echo: 0,
  map: [
    '...X...',
    '.......',
    '.#...#.',
    '.V.#...',
    '.#...#.',
    '.......',
    '...P...',
  ],
  sentryDirections: [0],
  record: 'Relatório 04-B. “A sentinela não vê através da quadra. O operador sim.”',
};
