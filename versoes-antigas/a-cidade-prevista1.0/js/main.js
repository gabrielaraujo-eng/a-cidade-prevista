import { parseRoom } from './game/state.js';
import { createSession } from './game/session.js';
import { createEngine } from './ai/client.js';
import { createProfile } from './ai/profile.js';
import { roomById, ROOMS } from './rooms/index.js';
import { createRouter } from './router.js';
import { createScreens } from './ui/screens.js';
import { createGameScreen } from './ui/game-screen.js';
import { bindKeyboard } from './input/controls.js';
import { configureAudio } from './audio.js';
import * as storage from './storage.js';

const root = document.getElementById('app');
const engine = createEngine();

const app = {
  data: storage.load(),
  persist() { storage.save(app.data); },
};

let session = null;
let memory = { key: null, profile: null }; // hábitos: só em memória
const lossCount = new Map();

function profileFor(roomId, levelId) {
  const key = `${roomId}:${levelId}`;
  if (memory.key !== key) memory = { key, profile: createProfile() };
  return memory.profile;
}

function applySettings() {
  const s = app.data.settings;
  const c = document.documentElement.classList;
  c.toggle('reduce-motion', s.reduceMotion);
  c.toggle('contrast', s.contrast);
  c.toggle('big-text', s.bigText);
  configureAudio(s);
}

let mountedRoom = null; // sala pedida, a montar quando a tela de jogo aparecer
let game = null;

app.startRoom = (id) => {
  app.leaveGame();
  mountedRoom = id;
  app.data.progress.current = id;
  app.data.progress.started = true;
  app.persist();
  app.router.reset('game');
};

app.leaveGame = () => { session?.stop(); session = null; };

function buildSession(id) {
  const roomDef = roomById(id);
  const levelId = app.data.settings.level;
  const created = createSession({
    room: parseRoom(roomDef), roomDef, levelId, engine,
    profile: profileFor(id, levelId),
    onChange: (s) => { if (s === session && app.router.current === 'game') game.update(); },
  });
  return created;
}

const gameRoute = (section) => {
  game ||= createGameScreen(section, app);
  if (mountedRoom !== null) {
    session = buildSession(mountedRoom);
    mountedRoom = null;
    game.mount(session);
    return;
  }
  if (!session) return;
  // Voltando de uma tela auxiliar aberta pela pausa.
  if (session.levelId !== app.data.settings.level) {
    const id = session.roomDef.id;
    session.stop();
    session = buildSession(id);
    game.mount(session);
    return;
  }
  game.update();
  game.openPause();
};

app.setLevel = (id) => { app.data.settings.level = id; app.persist(); };
app.setSetting = (key, value) => { app.data.settings[key] = value; applySettings(); app.persist(); };
app.clearProfile = () => {
  // Mantém o mesmo objeto para que a tentativa em andamento também esqueça.
  if (memory.profile) Object.assign(memory.profile, createProfile());
};
app.newCampaign = () => { app.data.progress = storage.freshProgress(); lossCount.clear(); app.clearProfile(); app.persist(); };
app.eraseProgress = () => { app.leaveGame(); app.newCampaign(); app.router.reset('menu'); };
app.recordWin = (id, level, turns) => {
  const best = (app.data.progress.best[id] ||= {});
  best[level] = Math.min(turns, best[level] ?? Infinity);
  lossCount.delete(id);
  // "Continuar" passa a apontar para a sala seguinte.
  const next = ROOMS[ROOMS.findIndex((r) => r.id === id) + 1]?.id;
  if (next) app.data.progress.current = next;
  app.persist();
};
app.recordLoss = (id) => lossCount.set(id, (lossCount.get(id) || 0) + 1);
app.losses = (id) => lossCount.get(id) || 0;

app.router = createRouter({ ...createScreens(app), game: gameRoute }, root);
applySettings();
bindKeyboard(app.router, {
  direction: (...a) => game.direction(...a), wait: () => game.wait(), commit: () => game.commit(),
  cancel: () => game.cancel(), toggleMode: (m) => game.toggleMode(m), restart: () => game.restart(),
  openPause: () => game.openPause(),
  get dialogOpen() { return !!game?.dialogOpen; },
  get hasSelection() { return !!game?.hasSelection; },
});
app.router.reset('menu');
