export default {
  id: 9, name: 'Quadras Móveis',
  objective: 'Empurre uma quadra móvel B e alcance a saída.',
  intro: 'Ao mover-se para uma quadra móvel, você a empurra uma casa. Blocos bloqueiam movimento e feixes.',
  hint: 'Não empurre um bloco contra uma parede. Recuar e escolher outra direção também é uma jogada.',
  lock: 25, echo: 0, requiresPush: true,
  map: [
    '...X...',
    '.##H##.',
    '...B...',
    '.##.##.',
    '.......',
    '..B....',
    '...P...',
  ],
  record: 'Planta 09-F. “O bairro foi deslocado sem mudar o endereço da saída.”',
};
