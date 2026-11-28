// Tabela de posições já analisadas, com tamanho limitado.
export const EXACT = 0, LOWER = 1, UPPER = 2;

export function createCache(limit = 120000) {
  const map = new Map();
  return {
    get: (k) => map.get(k),
    set(k, v) {
      if (map.size >= limit) map.clear();
      map.set(k, v);
    },
    get size() { return map.size; },
  };
}
