// Leitura das salas, geometria e estado completo das mecânicas da campanha.
export const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // cima, direita, baixo, esquerda

const TOKENS = new Set(['#', '.', 'P', 'X', 'H', 'r', 'D', 'S', 'K', 'T', 'B', 'V', 'F']);

export function parseRoom(def) {
  const h = def.map.length;
  const w = def.map[0].length;
  const size = w * h;
  const walls = new Uint8Array(size);
  const units = [], doors = [], switches = [], objectives = [], sensors = [], blocks = [], sentinels = [], decoys = [];
  let start = -1, exit = -1, record = -1;

  def.map.forEach((row, y) => {
    if (row.length !== w) throw new Error(`Sala ${def.id}: linhas com larguras diferentes`);
    [...row].forEach((ch, x) => {
      const c = y * w + x;
      if (!TOKENS.has(ch)) throw new Error(`Sala ${def.id}: símbolo desconhecido ${ch}`);
      if (ch === '#') walls[c] = 1;
      else if (ch === 'P') start = c;
      else if (ch === 'X') exit = c;
      else if (ch === 'H') units.push(c);
      else if (ch === 'r') record = c;
      else if (ch === 'D') doors.push(c);
      else if (ch === 'S') switches.push(c);
      else if (ch === 'K') objectives.push(c);
      else if (ch === 'T') sensors.push(c);
      else if (ch === 'B') blocks.push(c);
      else if (ch === 'V') sentinels.push(c);
      else if (ch === 'F') decoys.push(c);
    });
  });
  if (start < 0 || exit < 0) throw new Error(`Sala ${def.id}: falta início ou saída`);
  if (objectives.length > 30 || sensors.length > 30) throw new Error(`Sala ${def.id}: quantidade de marcadores excede o limite`);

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

  // Distâncias topológicas estáticas: usadas como heurística admissível da IA.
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

  const objectiveBits = new Map(objectives.map((c, i) => [c, 1 << i]));
  const sensorBits = new Map(sensors.map((c, i) => [c, 1 << i]));
  const doorSet = new Set(doors), switchSet = new Set(switches);
  const sentinelDirs = sentinels.map((_, i) => def.sentryDirections?.[i] ?? 1);
  if (sentinelDirs.some((d) => !Number.isInteger(d) || d < 0 || d > 3)) throw new Error(`Sala ${def.id}: orientação de sentinela inválida`);

  return {
    ...def, w, h, size, walls, neighbors, dist, start, exit, recordCell: record, unitStarts: units,
    doorCells: doors, doorSet, switchCells: switches, switchSet,
    objectiveCells: objectives, objectiveBits, objectiveMask: (1 << objectives.length) - 1,
    sensorCells: sensors, sensorBits, blockStarts: blocks, sentinelStarts: sentinels,
    sentinelDirs, decoyCells: decoys,
  };
}

export function initialState(room) {
  return {
    p: room.start,
    u: room.unitStarts.slice(),
    ec: -1,                // célula do Eco
    el: 0,                 // ordens restantes do Eco
    ch: room.echo || 0,    // cargas restantes
    lk: 0,                 // turnos de Bloqueio consumidos
    d: room.doorsInitiallyOpen ? 1 : 0,
    o: 0,                  // objetivos coletados (bitmask)
    b: room.blockStarts.slice(),
    al: 0,                 // ativações de sensores
    tr: 0,                 // sensores já disparados
    sd: room.sentinelDirs.slice(),
    fc: -1,                // trilha falsa ativa
    fl: 0,                 // ordens restantes da isca
    fx: false,             // isca já plantada nesta tentativa
    pu: 0,                 // empurrões realizados
    status: 'play',
  };
}

export const stateKey = (s) => [
  s.p, s.u.join('.'), s.ec, s.el, s.ch, s.lk, s.d, s.o, s.b.join('.'), s.al,
  s.tr, s.sd.join('.'), s.fc, s.fl, Number(s.fx), s.pu,
].join(',');
