import { expect, test } from '@playwright/test';

const fetchState = (page) => page.evaluate(() => window.__LETO_DEBUG__.snapshot());

test('starts centered in the yard, walks, collides, visits the stairwell and returns', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('http://127.0.0.1:5179/?debug=1');
  const game = page.locator('#game-shell');
  await expect(game).toHaveAttribute('data-ready', 'true');

  const start = await fetchState(page);
  expect(start.scene).toBe('yard');
  expect(start.player).toEqual({ x: 330, y: 186 });
  expect(start.camera.x).toBeCloseTo(start.player.x - 192);
  expect(start.camera.y).toBeCloseTo(start.player.y - 108);
  expect(await page.evaluate(() => document.querySelector('#game canvas').width)).toBe(384);

  await page.keyboard.down('ArrowUp');
  await expect.poll(async () => (await fetchState(page)).player.y).toBeLessThan(155);
  await expect.poll(async () => (await fetchState(page)).player.y).toBeCloseTo(152, 0);
  await page.keyboard.up('ArrowUp');
  await expect(page.locator('#interaction')).toBeVisible();
  await page.keyboard.press('e');
  await expect(game).toHaveAttribute('data-scene', 'stairwell');
  expect((await fetchState(page)).player).toEqual({ x: 191, y: 150 });

  await page.keyboard.down('ArrowDown');
  await expect(page.locator('#interaction')).toBeVisible();
  await page.keyboard.up('ArrowDown');
  await page.evaluate(() => {
    const physicalKey = { key: 'у', code: 'KeyE', bubbles: true };
    document.dispatchEvent(new KeyboardEvent('keydown', physicalKey));
    document.dispatchEvent(new KeyboardEvent('keyup', physicalKey));
  });
  await expect(game).toHaveAttribute('data-scene', 'yard');
  expect((await fetchState(page)).player).toEqual({ x: 330, y: 174 });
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
