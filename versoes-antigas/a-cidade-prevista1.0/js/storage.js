// Progresso e ajustes ficam só neste navegador.
import { DEFAULT_LEVEL, LEVELS } from './ai/difficulty.js';
import { ROOMS } from './rooms/index.js';

const KEY = 'a-cidade-prevista:v1';

const reducedByDefault = () =>
  globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches || false;

const defaults = () => ({
  version: 1,
  progress: { started: false, current: ROOMS[0].id, best: {}, records: {} },
  settings: {
    level: DEFAULT_LEVEL, volume: 0.5, muted: false, reduceMotion: reducedByDefault(),
    contrast: false, bigText: false, confirm: true,
  },
});

export let available = true;
export let recovered = false;

export function load() {
  const base = defaults();
  let raw = null;
  try { raw = localStorage.getItem(KEY); } catch { available = false; return base; }
  if (!raw) return base;
  try {
    const data = JSON.parse(raw);
    if (data.version !== 1) throw new Error('versão');
    const out = {
      version: 1,
      progress: { ...base.progress, ...data.progress },
      settings: { ...base.settings, ...data.settings },
    };
    if (!LEVELS[out.settings.level]) out.settings.level = DEFAULT_LEVEL;
    if (!ROOMS.some((r) => r.id === out.progress.current)) out.progress.current = ROOMS[0].id;
    out.progress.best ||= {};
    out.progress.records ||= {};
    return out;
  } catch {
    recovered = true;
    return base;
  }
}

export function save(data) {
  try { localStorage.setItem(KEY, JSON.stringify(data)); available = true; }
  catch { available = false; }
}

export const freshProgress = () => defaults().progress;

export const isDone = (progress, id) => Object.keys(progress.best[id] || {}).length > 0;

export function isUnlocked(progress, id) {
  const i = ROOMS.findIndex((r) => r.id === id);
  return i === 0 || (i > 0 && isDone(progress, ROOMS[i - 1].id));
}
