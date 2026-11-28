// Leitura de salas, geometria da grade e estado inicial.
export const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // cima, direita, baixo, esquerda

// Legenda do mapa: . piso  # parede  P início  X saída  H Perseguidor  r registro
export function parseRoom(def) {
  const h = def.map.length;
  const w = def.map[0].length;
  const size = w * h;
  const walls = new Uint8Array(size);
  const units = [];
  let start = -1, exit = -1, record = -1;

  def.map.forEach((row, y) => {
    if (row.length !== w) throw new Error(`Sala ${def.id}: linhas com larguras diferentes`);
    [...row].forEach((ch, x) => {
      const c = y * w + x;
      if (ch === '#') walls[c] = 1;
      else if (ch === 'P') start = c;
      else if (ch === 'X') exit = c;
      else if (ch === 'H') units.push(c);
      else if (ch === 'r') record = c;
      else if (ch !== '.') throw new Error(`Sala ${def.id}: símbolo desconhecido ${ch}`);
    });
  });
  if (start < 0 || exit < 0) throw new Error(`Sala ${def.id}: falta início ou saída`);

  const neighbors = [];
  for (let c = 0; c < size; c++) {
    const x = c % w, y = (c / w) | 0;
    const list = [];
    if (!walls[c]) {
      for (const [dx, dy] of DIRS) {
        const nx = x + dx, ny = y + dy;
        if (nx >= 0 && ny >= 0 && nx < w && ny < h && !walls[ny * w + nx]) list.push(ny * w + nx);
      }
    }
    neighbors.push(list);
  }

  // Distâncias entre todas as casas (só paredes bloqueiam), calculadas uma vez.
  const dist = [];
  for (let from = 0; from < size; from++) {
    const d = new Uint8Array(size).fill(255);
    if (!walls[from]) {
      d[from] = 0;
      const queue = [from];
      for (let i = 0; i < queue.length; i++) {
        for (const n of neighbors[queue[i]]) {
          if (d[n] === 255) { d[n] = d[queue[i]] + 1; queue.push(n); }
        }
      }
    }
    dist.push(d);
  }

  return { ...def, w, h, size, walls, neighbors, dist, start, exit, recordCell: record, unitStarts: units };
}

export function initialState(room) {
  return {
    p: room.start,
    u: room.unitStarts.slice(),
    ec: -1,               // casa do Eco ativo
    el: 0,                // ordens que ainda obedecem ao Eco
    ch: room.echo || 0,   // cargas restantes
    lk: 0,                // medidor de Bloqueio
    status: 'play',       // play | won | captured | locked
  };
}

export const stateKey = (s) => `${s.p},${s.u.join('.')},${s.ec},${s.el},${s.ch},${s.lk}`;
