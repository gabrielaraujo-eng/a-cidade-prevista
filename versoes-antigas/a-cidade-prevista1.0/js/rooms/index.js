import room01 from './room01.js';
import room02 from './room02.js';
import room05 from './room05.js';

// Protótipo: salas 1, 2 e 5, liberadas nesta ordem.
export const ROOMS = [room01, room02, room05];

// Planta completa da campanha; as demais entram depois da avaliação do protótipo.
export const SECTORS = [
  'Limiar', 'Rota Gravada', 'Eclusas', 'Linha de Visada', 'Sinal Falso',
  'Malha Sensível', 'Dois Núcleos', 'Hábito Plantado', 'Quadras Móveis', 'Praça Prevista',
];

export const roomById = (id) => ROOMS.find((r) => r.id === id);
