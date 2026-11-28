import room01 from './room01.js';
import room02 from './room02.js';
import room03 from './room03.js';
import room04 from './room04.js';
import room05 from './room05.js';
import room06 from './room06.js';
import room07 from './room07.js';
import room08 from './room08.js';
import room09 from './room09.js';
import room10 from './room10.js';

// A campanha completa: cada sala introduz uma regra e a Praça Prevista combina as anteriores.
export const ROOMS = [room01, room02, room03, room04, room05, room06, room07, room08, room09, room10];

export const SECTORS = [
  'Limiar', 'Rota Gravada', 'Eclusas', 'Linha de Visada', 'Sinal Falso',
  'Malha Sensível', 'Dois Núcleos', 'Hábito Plantado', 'Quadras Móveis', 'Praça Prevista',
];

export const roomById = (id) => ROOMS.find((r) => r.id === id);
