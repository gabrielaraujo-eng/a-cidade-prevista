export default {
  id: 3, name: 'Eclusas',
  objective: 'Ative o painel para abrir a passagem e alcance a saída.',
  intro: 'As portas D estão fechadas. Atravesse o painel S: ele alterna a eclusa.',
  hint: 'Pise no painel para abrir a passagem. A ordem anunciada só acontece depois da sua ação.',
  lock: 24, echo: 0, requiresDoorOpen: true,
  map: [
    '...X...',
    '###D###',
    '###.###',
    '#.....#',
    '###.###',
    '#S....#',
    '...P...',
  ],
  record: 'Planta 03-C. “A porta não reconhece intenção. Só reconhece o painel.”',
};
