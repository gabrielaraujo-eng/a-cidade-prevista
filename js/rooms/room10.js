export default {
  id: 10, name: 'Praça Prevista',
  objective: 'Recolha o núcleo, abra a eclusa e escape da malha prevista.',
  intro: 'Combine as regras já encontradas: núcleo, painel, porta, sensor, sentinela e Eco.',
  hint: 'A saída depende do núcleo e do painel. Use o Eco depois de a ordem ter sido anunciada.',
  lock: 27, echo: 1, sensorLimit: 3, sensorCost: 1, requiresDoorOpen: true,
  map: [
    '...X.H.',
    '.##D##.',
    '..T....',
    '.#V....',
    '.K...S.',
    '.......',
    '...P...',
  ],
  sentryDirections: [0],
  record: 'Planta 10-Z. “A cidade não prevê o caminho. Prevê o que você acredita ser possível.”',
};
