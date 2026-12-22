import { expect, test } from '@playwright/test';
import { stairwell, VIEW, yard } from '../src/world/locations.js';

const fetchState = (page) => page.evaluate(() => window.__LETO_DEBUG__.snapshot());

test('starts centered in the yard, walks, collides, visits the stairwell and returns', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('http://127.0.0.1:5179/?debug=1');
  const game = page.locator('#game-shell');
  await expect(game).toHaveAttribute('data-ready', 'true');

  const start = await fetchState(page);
  expect(start.scene).toBe('yard');
  expect(start.player).toEqual(yard.spawn);
  expect(start.camera.x).toBeCloseTo(start.player.x - VIEW.width / 2);
  expect(start.camera.y).toBeCloseTo(start.player.y - VIEW.height / 2);
  expect(await page.evaluate(() => document.querySelector('#game canvas').width)).toBe(VIEW.width);

  await page.keyboard.down('ArrowUp');
  await expect.poll(async () => (await fetchState(page)).player.y).toBeLessThan(yard.trigger.y + 10);
  await expect.poll(async () => (await fetchState(page)).player.y).toBeCloseTo(yard.trigger.y + 7, 0);
  await page.keyboard.up('ArrowUp');
  await expect(page.locator('#interaction')).toBeVisible();
  await page.keyboard.press('e');
  await expect(game).toHaveAttribute('data-scene', 'stairwell');
  expect((await fetchState(page)).player).toEqual(yard.trigger.targetSpawn);

  await page.keyboard.down('ArrowDown');
  await expect(page.locator('#interaction')).toBeVisible();
  await page.keyboard.up('ArrowDown');
  await page.evaluate(() => {
    const physicalKey = { key: 'у', code: 'KeyE', bubbles: true };
    document.dispatchEvent(new KeyboardEvent('keydown', physicalKey));
    document.dispatchEvent(new KeyboardEvent('keyup', physicalKey));
  });
  await expect(game).toHaveAttribute('data-scene', 'yard');
  expect((await fetchState(page)).player).toEqual(stairwell.trigger.targetSpawn);
  expect(errors).toEqual([]);
});

test('opens controls and pauses movement until the dialog closes', async ({ page }) => {
  await page.goto('http://127.0.0.1:5179/?debug=1');
  await expect(page.locator('#game-shell')).toHaveAttribute('data-ready', 'true');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect.poll(async () => (await fetchState(page)).paused).toBe(true);

  const before = (await fetchState(page)).player;
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(120);
  await page.keyboard.up('ArrowRight');
  expect((await fetchState(page)).player).toEqual(before);
  await page.getByRole('button', { name: 'Вернуться в игру' }).click();
  await expect.poll(async () => (await fetchState(page)).paused).toBe(false);
  await page.keyboard.down('ArrowRight');
  await expect.poll(async () => (await fetchState(page)).player.x).toBeGreaterThan(before.x);
  await page.keyboard.up('ArrowRight');
});

test('diagonal walking keeps the camera on whole world pixels', async ({ page }) => {
  await page.goto('http://127.0.0.1:5179/?debug=1');
  await expect(page.locator('#game-shell')).toHaveAttribute('data-ready', 'true');
  await page.keyboard.down('ArrowLeft');
  await page.keyboard.down('ArrowDown');
  const frames = await page.evaluate(async () => {
    const states = [];
    for (let i = 0; i < 24; i += 1) {
      await new Promise(requestAnimationFrame);
      states.push(window.__LETO_DEBUG__.snapshot());
    }
    return states;
  });
  await page.keyboard.up('ArrowLeft');
  await page.keyboard.up('ArrowDown');
  expect(frames.at(-1).player.x).toBeLessThan(frames[0].player.x);
  expect(frames.at(-1).player.y).toBeGreaterThan(frames[0].player.y);
  for (const { player, camera } of frames) {
    expect(camera.x).toBe(Math.round(player.x - VIEW.width / 2));
    expect(camera.y).toBe(Math.round(player.y - VIEW.height / 2));
  }
});

test('trees fade while they overlap the player', async ({ page }) => {
  await page.goto('http://127.0.0.1:5179/?debug=1');
  await expect(page.locator('#game-shell')).toHaveAttribute('data-ready', 'true');
  await page.keyboard.down('ArrowLeft');
  await page.waitForTimeout(1800);
  await page.keyboard.up('ArrowLeft');
  await page.keyboard.down('ArrowDown');
  await page.waitForTimeout(1050);
  await page.keyboard.up('ArrowDown');
  await expect.poll(async () => (await fetchState(page)).occludedTrees.length).toBeGreaterThan(0);
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(650);
  await page.keyboard.up('ArrowRight');
  await expect.poll(async () => (await fetchState(page)).occludedTrees.length).toBe(0);
});

test('inventory equips and unequips the stick, keeps its blue selection and consumes the sandwich', async ({ page }) => {
  await page.goto('http://127.0.0.1:5179/?debug=1');
  await expect(page.locator('#game-shell')).toHaveAttribute('data-ready', 'true');
  const inventory = page.getByRole('dialog', { name: 'Рюкзак' });
  expect((await fetchState(page)).playerTexture).toBe('hero-walk-empty');
  await page.keyboard.press('i');
  await expect(inventory).toBeVisible();
  await expect.poll(async () => (await fetchState(page)).paused).toBe(true);
  const before = (await fetchState(page)).player;
  const stick = inventory.getByRole('button', { name: 'Деревянная палка' });
  await page.keyboard.press('e');
  await expect(inventory).toBeVisible();
  await expect(stick).toHaveAttribute('data-equipped', 'true');
  expect((await fetchState(page)).playerTexture).toBe('hero-walk-stick');
  await page.keyboard.press('ArrowRight');
  await expect(inventory.getByRole('button', { name: 'Детская лопатка' })).toHaveAttribute('aria-pressed', 'true');
  await expect(stick).toHaveAttribute('data-equipped', 'true');
  await expect(stick).toHaveAttribute('aria-pressed', 'false');
  await page.keyboard.press('e');
  await expect(inventory.getByRole('status')).toHaveText('Действие недоступно');
  expect((await fetchState(page)).player).toEqual(before);
  await page.keyboard.press('ArrowRight');
  await expect(inventory.getByRole('heading', { name: 'Бутерброд' })).toBeVisible();
  await page.keyboard.press('e');
  await expect(inventory).toBeHidden();
  await expect(page.locator('#world-message')).toHaveText('Бутерброд съеден');
  await expect.poll(async () => (await fetchState(page)).paused).toBe(false);
  await page.keyboard.press('i');
  await expect(inventory.getByRole('button', { name: 'Пустая ячейка 3' })).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('e');
  await expect(inventory.getByRole('status')).toBeEmpty();
  await expect(page.locator('#inventory-item-name')).toBeEmpty();
  await expect(page.locator('#inventory-item-description')).toBeEmpty();
  await expect(page.locator('#inventory-grid button')).toHaveCount(20);
  await page.keyboard.press('s');
  await page.keyboard.press('d');
  await expect(inventory.getByRole('button', { name: 'Пустая ячейка 8' })).toHaveAttribute('aria-pressed', 'true');
  for (let i = 0; i < 4; i += 1) await page.keyboard.press('s');
  await expect(inventory.getByRole('button', { name: 'Пустая ячейка 20' })).toHaveAttribute('aria-pressed', 'true');
  for (let i = 0; i < 4; i += 1) await page.keyboard.press('w');
  await page.keyboard.press('a');
  await expect(inventory.getByRole('button', { name: 'Пустая ячейка 3' })).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('e');
  await expect(inventory).toBeVisible();
  await expect(stick).toHaveAttribute('data-equipped', 'false');
  expect((await fetchState(page)).playerTexture).toBe('hero-walk-empty');
  await page.keyboard.press('e');
  await page.keyboard.press('Escape');
  await expect(inventory).toBeHidden();
  await page.keyboard.down('ArrowUp');
  await expect(page.locator('#interaction')).toBeVisible();
  await page.keyboard.up('ArrowUp');
  await page.keyboard.press('e');
  await expect(page.locator('#game-shell')).toHaveAttribute('data-scene', 'stairwell');
  expect((await fetchState(page)).playerTexture).toBe('hero-walk-stick');
  await page.keyboard.press('i');
  await expect(stick).toHaveAttribute('data-equipped', 'true');
  await expect(inventory.getByRole('button', { name: 'Пустая ячейка 3' })).toBeVisible();
});

test('the shovel closes inventory and shows the coupled phrase near a sandbox', async ({ page }) => {
  await page.goto('http://127.0.0.1:5179/?debug=1');
  await expect(page.locator('#game-shell')).toHaveAttribute('data-ready', 'true');
  const inventory = page.getByRole('dialog', { name: 'Рюкзак' });
  await page.keyboard.down('ArrowLeft');
  await expect.poll(async () => (await fetchState(page)).player.x, { intervals: [20, 40, 60] }).toBeLessThan(1418);
  await page.keyboard.up('ArrowLeft');
  await page.keyboard.down('ArrowDown');
  await expect.poll(async () => (await fetchState(page)).player.y, { intervals: [20, 40, 60] }).toBeGreaterThan(564);
  await page.keyboard.up('ArrowDown');
  await page.keyboard.press('i');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('e');
  await expect(inventory).toBeHidden();
  await expect(page.locator('#world-message')).toHaveText('можно лепить куличики');
  await page.keyboard.press('i');
  await expect(inventory.getByRole('button', { name: 'Детская лопатка' })).toHaveAttribute('aria-pressed', 'true');
});

test('only a facing, equipped hero cuts the nearest nettle after a swing and leaves a patch', async ({ page }) => {
  await page.goto('http://127.0.0.1:5179/?debug=1');
  await expect(page.locator('#game-shell')).toHaveAttribute('data-ready', 'true');
  await page.keyboard.down('ArrowRight');
  await expect.poll(async () => (await fetchState(page)).player.x, { intervals: [20, 40, 60] }).toBeGreaterThan(1710);
  await page.keyboard.up('ArrowRight');
  await page.keyboard.down('ArrowDown');
  await expect.poll(async () => (await fetchState(page)).player.y, { timeout: 10000, intervals: [20, 40, 60] }).toBeGreaterThan(910);
  await page.keyboard.up('ArrowDown');
  await page.keyboard.down('ArrowLeft');
  await expect.poll(async () => (await fetchState(page)).player.x, { intervals: [20, 40, 60] }).toBeLessThan(1680);
  await page.keyboard.up('ArrowLeft');
  await expect(page.locator('#interaction')).toBeHidden();
  await page.keyboard.press('e');
  const cutNettles = () => page.evaluate(async () => {
    const { yard, isNettleCut } = await import('/src/world/locations.js');
    return yard.props.filter((prop) => prop.cuttable && isNettleCut(prop.id)).map((prop) => prop.id);
  });
  expect(await cutNettles()).toEqual([]);
  await page.keyboard.press('i');
  await page.keyboard.press('e');
  await page.keyboard.press('Escape');
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(35);
  await page.keyboard.up('ArrowRight');
  await expect(page.locator('#interaction')).toBeHidden();
  await page.keyboard.press('e');
  expect(await cutNettles()).toEqual([]);
  expect((await fetchState(page)).swinging).toBe(false);
  await page.keyboard.down('ArrowLeft');
  await expect(page.locator('#interaction')).toContainText('Срубить крапиву');
  await page.keyboard.up('ArrowLeft');
  await page.keyboard.press('e');
  const frames = await page.evaluate(async () => {
    const states = [];
    for (let i = 0; i < 45; i += 1) {
      await new Promise(requestAnimationFrame);
      states.push(window.__LETO_DEBUG__.snapshot());
    }
    return states;
  });
  expect(frames.some((state) => state.swinging && state.cutNettles.length === 0)).toBe(true);
  expect(frames.some((state) => state.leafBursts > 0)).toBe(true);
  await expect.poll(cutNettles).toHaveLength(1);
  expect((await cutNettles())[0]).toMatch(/^power-nettle-/);
  expect((await fetchState(page)).cutNettlePatches).toEqual(await cutNettles());
  await expect.poll(async () => (await fetchState(page)).swinging).toBe(false);
});

test('Yandex build calls Game Ready after launch and follows SDK pause events', async ({ page }) => {
  await page.route('**/sdk.js', (route) => route.fulfill({
    contentType: 'application/javascript',
    body: `
      window.sdkCalls = [];
      window.sdkEvents = {};
      window.YaGames = {
        init: async () => ({
          features: {
            LoadingAPI: {
              ready: () => window.sdkCalls.push(document.querySelector('#game-shell').dataset.ready === 'true' ? 'ready' : 'early'),
            },
            GameplayAPI: {
              start: () => window.sdkCalls.push('start'),
              stop: () => window.sdkCalls.push('stop'),
            },
          },
          on: (name, listener) => { window.sdkEvents[name] = listener; },
        }),
      };
    `,
  }));
  await page.goto('http://127.0.0.1:4174/');
  const calls = () => page.evaluate(() => window.sdkCalls);
  await expect.poll(calls).toEqual(['ready', 'start']);
  await page.keyboard.press('Escape');
  await expect.poll(calls).toEqual(['ready', 'start', 'stop']);
  await page.evaluate(() => window.sdkEvents.game_api_pause());
  await page.getByRole('button', { name: 'Вернуться в игру' }).click();
  await page.evaluate(() => window.sdkEvents.game_api_resume());
  await expect.poll(calls).toEqual(['ready', 'start', 'stop', 'start']);
  expect(await page.evaluate(() => window.__LETO_DEBUG__)).toBeUndefined();
});
