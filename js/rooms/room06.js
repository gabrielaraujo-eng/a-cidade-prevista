export default {
  id: 6, name: 'Malha Sensível',
  objective: 'Acione um sensor para calibrar a saída; evite o terceiro disparo.',
  intro: 'A saída exige um registro da malha. Cada sensor T dispara uma vez e acelera o Bloqueio; no terceiro, a sala sela.',
  hint: 'A rota central cruza um sensor; observe o Bloqueio extra e não atravesse a malha duas vezes.',
  lock: 24, echo: 0, sensorLimit: 3, sensorCost: 1, requiresSensor: true,
  map: [
    '...X...',
    '.T...T.',
    '.#...#.',
    '.......',
    '.#...#.',
    'H..T...',
    '...P...',
  ],
  record: 'Registro 06-D. “Um toque fica registrado. O próximo já era esperado.”',
};
