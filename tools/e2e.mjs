// Teste do fluxo principal em um navegador. Uso: node tools/e2e.mjs <url> [pasta de capturas]
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { parseRoom, initialState } from '../js/game/state.js';
import { applyTurn, actionKey } from '../js/game/rules.js';
import { chooseOrder } from '../js/ai/search.js';
import { LEVELS } from '../js/ai/difficulty.js';
import { createProfile, observe } from '../js/ai/profile.js';
import { ROOMS } from '../js/rooms/index.js';
import { describeOrder } from '../js/ui/game-screen.js';
import { createSolver } from './solver.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const url = process.argv[2] || 'http://localhost:8765/';
const shots = process.argv[3];
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
const errors = [];
const external = [];
const done = (m) => console.log('ok  ', m);

async function newPage(options) {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('request', (r) => {
    const u = r.url();
    if (!/^(file:|data:|blob:|http:\/\/localhost)/.test(u)) external.push(u);
  });
  await page.goto(url);
  return page;
}
const btn = (page, name) => page.getByRole('button', { name }).first();
const yourTurn = (page) => page.waitForFunction(() => document.querySelector('.status')?.textContent === 'Sua vez.');
const cell = (page, c) => page.locator(`.hit[data-cell="${c}"]`).click();
const shot = (page, name) => shots && page.screenshot({ path: `${shots}/${name}.png` });

// Joga a sala pela interface, acompanhando em paralelo as mesmas decisões fora do navegador.
async function playRoom(page, def, levelId, { keyboard = false, shotAt } = {}) {
  const room = parseRoom(def);
  const solver = createSolver(room);
  const profile = createProfile();
  const lastMoves = [];
  let s = initialState(room), turns = 0, usedEcho = false;
  while (s.status === 'play') {
    await yourTurn(page);
    const plan = chooseOrder(room, s, LEVELS[levelId], profile, { lastMoves });
    assert.ok(plan.prediction && typeof plan.prediction.type === 'string');
    assert.equal(await page.locator('.guess, .ghost, .ghost-label, .route').count(), 0);
    assert.equal(await page.getByText(/Previsão sobre você:/).count(), 0);
    assert.equal(await page.locator('.order-text').textContent(), describeOrder(room, plan.order));
    const a = solver.bestAction(s, plan.order, room.lock - s.lk);
    assert.ok(a, 'solução comprovada disponível');
    if (shotAt === turns) await shot(page, `sala${def.id}`);
    if (keyboard) {
      if (a.type === 'wait') { await page.keyboard.press(' '); await page.keyboard.press('Enter'); }
      else {
        const dx = (a.to % room.w) - (s.p % room.w), dy = ((a.to / room.w) | 0) - ((s.p / room.w) | 0);
        const k = dx > 0 ? 'ArrowRight' : dx < 0 ? 'ArrowLeft' : dy > 0 ? 'ArrowDown' : 'ArrowUp';
        if (a.type === 'echo') {
          await page.keyboard.press('q');
          for (let i = 0; i < Math.abs(dx + dy); i++) await page.keyboard.press(k);
        } else await page.keyboard.press(k);
        await page.keyboard.press('Enter');
      }
    } else if (a.type === 'wait') {
      await btn(page, 'Esperar').click(); await btn(page, 'Confirmar').click();
    } else {
      if (a.type === 'echo') await page.locator('.actions button', { hasText: 'Eco' }).click();
      await cell(page, a.to); await cell(page, a.to);
    }
    if (a.type === 'echo') usedEcho = true;
    observe(profile, room, s, a, actionKey(plan.prediction));
    const r = applyTurn(room, s, a, plan.order);
    if (plan.order.type === 'move' && r.state.status !== 'won' && !r.info.orderFailed) lastMoves[plan.order.unit] = s.u[plan.order.unit];
    s = r.state;
    turns++;
  }
  await page.locator('dialog[open]').waitFor();
  assert.equal(await page.locator('#dialog-title').textContent(), 'Saída alcançada');
  return { turns, usedEcho };
}

const page = await newPage({ viewport: { width: 1280, height: 820 } });
assert.equal(await page.getByRole('button', { name: /^Continuar/ }).count(), 0);
await shot(page, 'menu');
done('menu sem "Continuar" quando não há progresso');

await btn(page, 'Créditos').click();
assert.deepEqual((await page.locator('[data-screen="panel"] > *').allTextContents()),
  ['Créditos', 'Gabriel Lúcio de Araújo', 'github.com/gabrielaraujo-eng', 'Voltar']);
await btn(page, 'Voltar').click();
done('créditos com apenas nome e GitHub');

for (const name of ['Como jogar', 'Configurações', 'Salas']) { await btn(page, name).click(); await shot(page, name.replace(' ', '-')); await btn(page, 'Voltar').click(); }
await btn(page, /^Dificuldade/).click();
await page.locator('input[value="soberana"]').check();
await btn(page, 'Voltar').click();
assert.ok(await btn(page, 'Dificuldade: Soberana').isVisible());
done('telas auxiliares voltam à origem; dificuldade muda');

await btn(page, 'Iniciar').click();
await yourTurn(page);
await page.keyboard.press('ArrowUp');
assert.match(await page.locator('.status').textContent(), /Mover para .*(seguro|CAPTURADO)/i);
assert.equal(await page.locator('.guess, .ghost, .ghost-label, .route').count(), 0);
await page.keyboard.press('Escape');
await yourTurn(page);
done('prévia aparece e pode ser cancelada');

await page.keyboard.press('i');
await page.keyboard.press('ArrowUp');
assert.match(await page.locator('.info').textContent(), /^[A-H]\d+:/);
await page.keyboard.press('Escape');
done('modo inspecionar descreve casas');

await page.keyboard.press('Escape');
assert.equal(await page.locator('#dialog-title').textContent(), 'Pausa');
await shot(page, 'pausa');
await btn(page, 'Configurações').click();
await page.getByLabel('Alto contraste').check();
await page.getByLabel('Alto contraste').uncheck();
await btn(page, 'Voltar').click();
assert.equal(await page.locator('#dialog-title').textContent(), 'Pausa');
await btn(page, 'Continuar').click();
await yourTurn(page);
done('pausa → configurações → pausa → jogo');

// Derrota: esperar até o fim.
let waited = 0;
while (!(await page.locator('dialog[open]').count())) {
  if (await btn(page, 'Esperar').isEnabled()) { await page.keyboard.press(' '); await page.keyboard.press('Enter'); waited++; }
  await page.waitForTimeout(350);
  assert.ok(waited < 40);
}
assert.match(await page.locator('#dialog-title').textContent(), /Capturado|Sala bloqueada/);
await shot(page, 'derrota');
await btn(page, 'Tentar de novo').click();
await yourTurn(page);
assert.equal(await page.locator('.meters b').first().textContent(), '1');
done('derrota e reinício rápido');

await page.keyboard.press(' '); await page.keyboard.press('Enter'); await yourTurn(page);
await page.keyboard.press('r'); await yourTurn(page);
assert.equal(await page.locator('.meters b').first().textContent(), '1');
done('tecla R reinicia');

// Campanha do protótipo em cada nível (a recarga zera os hábitos, como no espelho do teste).
for (const [levelId, keyboard] of [['soberana', false], ['preditora', true], ['analista', false], ['observadora', true]]) {
  await page.reload();
  await btn(page, /^Dificuldade/).click();
  await page.locator(`input[value="${levelId}"]`).check();
  await btn(page, 'Voltar').click();
  await btn(page, 'Iniciar').click();
  if (await page.getByRole('button', { name: 'Apagar o progresso e iniciar?' }).count()) await btn(page, 'Apagar o progresso e iniciar?').click();
  let echo = false;
  const log = [];
  for (let i = 0; i < ROOMS.length; i++) {
    const r = await playRoom(page, ROOMS[i], levelId, { keyboard, shotAt: levelId === 'soberana' ? (i === 2 ? 4 : 2) : undefined });
    echo ||= r.usedEcho;
    log.push(r.turns);
    if (i === 0 && levelId === 'soberana') await shot(page, 'vitoria');
    await btn(page, i < ROOMS.length - 1 ? /^Próxima sala/ : 'Concluir o protótipo').click();
  }
  assert.ok(echo);
  assert.ok(await page.getByRole('heading', { name: 'Fim do protótipo' }).isVisible());
  done(`campanha completa em ${levelId} por ${keyboard ? 'teclado' : 'clique'}; turnos ${log.join(', ')}`);
}
await shot(page, 'fim');

await page.reload();
assert.equal(await page.getByRole('button', { name: /^Continuar/ }).count(), 1);
await btn(page, 'Salas').click();
assert.equal(await page.locator('.sector.open').count(), 3);
assert.equal(await page.locator('.sector.unbuilt').count(), 7);
await shot(page, 'mapa-concluido');
done('progresso sobrevive à recarga');

await page.evaluate(() => localStorage.setItem('a-cidade-prevista:v1', '{quebrado'));
await page.reload();
assert.ok(await page.getByText('Os dados salvos estavam ilegíveis').isVisible());
done('salvamento corrompido é recuperado');

// Celular, com toque de verdade.
const phone = await newPage({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true });
await shot(phone, 'celular-menu');
await phone.getByRole('button', { name: 'Iniciar' }).tap();
await yourTurn(phone);
const room = parseRoom(ROOMS[0]);
const target = room.neighbors[room.start][0];
await phone.locator(`.hit[data-cell="${target}"]`).tap();
assert.match(await phone.locator('.status').textContent(), /Mover para/);
await shot(phone, 'celular-previa');
const overflow = await phone.evaluate(() => document.documentElement.scrollWidth - innerWidth);
assert.ok(overflow <= 0, `rolagem horizontal de ${overflow}px`);
const size = await phone.locator('.hit').first().boundingBox();
const fits = await phone.evaluate(() => Math.round(document.querySelector('.actions').getBoundingClientRect().bottom));
console.log(`     celular 360x740: casa de ${size.width.toFixed(0)}px; ações terminam em y=${fits}`);
for (const name of ['Esperar', 'Confirmar', 'Cancelar', 'Inspecionar']) {
  const b = await phone.getByRole('button', { name }).boundingBox();
  assert.ok(b.y + b.height <= 740, `${name} fora da tela: ${Math.round(b.y + b.height)}`);
}
await phone.locator(`.hit[data-cell="${target}"]`).tap();
await yourTurn(phone);
assert.equal(await phone.locator('.meters b').first().textContent(), '2');
done('toque: prévia, confirmação e sem rolagem horizontal');

assert.deepEqual(errors, []);
assert.deepEqual(external, []);
done('sem erros no console e sem chamadas externas');
await browser.close();
