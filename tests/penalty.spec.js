import { expect, test } from '@playwright/test';
import { VIEW, yard } from '../src/world/locations.js';

const fetchState = (page) => page.evaluate(() => window.__LETO_DEBUG__.snapshot());
const positionPlayer = (page, x, y) => page.evaluate(([x, y]) => window.__LETO_DEBUG__.positionPlayer(x, y), [x, y]);

test('penalties start only after accepting the footballer’s invitation and finish with the yard restored', async ({ page }) => {
  test.setTimeout(40_000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('http://127.0.0.1:5179/?debug=1');
  await expect(page.locator('#game-shell')).toHaveAttribute('data-ready', 'true');
  const prompt = page.locator('#interaction');
  const invite = page.getByRole('dialog', { name: 'Сыграть в пенальти' });
  const hud = page.locator('#penalty-hud');
  const rival = yard.props.find(({ id }) => id === 'football-boy');
  const ball = yard.props.find(({ id }) => id === 'cellar-ball');

  await positionPlayer(page, ball.x, ball.y + 15);
  await expect(prompt).toHaveText('E · Пнуть мяч');
  await page.keyboard.press('e');
  await expect.poll(async () => (await fetchState(page)).kicking).not.toBeNull();
  await expect(invite).toBeHidden();
  await expect.poll(async () => {
    const [current] = (await fetchState(page)).balls;
    return current.x !== ball.x || current.y !== ball.y;
  }).toBe(true);
  await expect.poll(async () => (await fetchState(page)).balls[0].flying).toBe(false);

  await positionPlayer(page, rival.x, rival.y + 15);
  await expect(prompt).toHaveText('E · Поговорить с футболистом');
  const before = await fetchState(page);
  await page.keyboard.press('e');
  await expect(invite).toBeVisible();
  await expect(invite.locator('.dialogue-name')).toHaveText('Футболист');
  await expect(invite.locator('.dialogue-phrase')).toContainText('по три удара');
  await expect.poll(() => invite.locator('img').evaluate((image) => image.naturalWidth)).toBe(64);
  await invite.getByRole('button', { name: 'Отказаться' }).click();
  await expect(invite).toBeHidden();
  await expect(page.locator('#world-message [data-speaker="boy"] .dialogue-phrase')).toHaveText('Может, в другой раз.');
  expect(await fetchState(page)).toMatchObject({ paused: false, playground: null, player: before.player, camera: before.camera });

  await page.evaluate(() => { Math.random = () => 0.95; });
  await page.keyboard.press('e');
  await invite.getByRole('button', { name: 'Сыграть', exact: true }).click();
  await expect.poll(async () => (await fetchState(page)).playground).toMatchObject({ kind: 'penalty', side: 'rival', phase: 'opponent', playersHidden: true });
  const during = await fetchState(page);
  expect(during.camera.zoomX * 171 / VIEW.width).toBeCloseTo(0.8, 3);
  expect(during.camera.zoomY).toBeLessThan(1);
  expect(during.playerVisible).toBe(false);
  await expect(hud.locator('#penalty-turn')).toContainText('Удар соперника 1/3');

  for (let attempt = 1; attempt <= 3; attempt += 1) {
    await expect.poll(async () => (await fetchState(page)).playground).toMatchObject({ phase: 'aim', side: 'hero', attempt });
    const ready = (await fetchState(page)).playground;
    expect(ready.shots.map(({ side }) => side)).toEqual(['rival', 'hero', 'rival', 'hero', 'rival'].slice(0, attempt * 2 - 1));
    if (attempt === 1) {
      await page.keyboard.press('i');
      const paused = await fetchState(page);
      expect(paused.paused).toBe(true);
      await expect(hud).toBeHidden();
      await page.waitForTimeout(160);
      expect((await fetchState(page)).playground).toEqual(paused.playground);
      await page.keyboard.press('i');
    }
    await expect.poll(async () => Math.abs((await fetchState(page)).playground.aim), { intervals: [15, 25, 40] }).toBeLessThan(0.17);
    await page.keyboard.press('e');
    await expect(hud.getByRole('meter', { name: 'Сила удара' })).toBeVisible();
    await expect.poll(async () => {
      const { power } = (await fetchState(page)).playground;
      return power > 0.49 && power < 0.61;
    }, { intervals: [15, 25, 40] }).toBe(true);
    await page.keyboard.press('e');
    await expect.poll(async () => (await fetchState(page)).playground.shots).toHaveLength(2 * attempt);
  }
  const match = (await fetchState(page)).playground;
  expect(match.score.hero).toBeGreaterThan(0);
  expect(match.score.rival).toBe(0);
  await expect(hud.getByRole('alert')).toHaveText(`Счёт ${match.score.hero} - 0, ты победил!`);
  await expect.poll(async () => (await fetchState(page)).playground).toBeNull();
  await expect(hud).toBeHidden();
  await expect(page.locator('#world-message [data-speaker="football"] .dialogue-phrase')).toContainText('Вот это удары');
  expect(await fetchState(page)).toMatchObject({ player: before.player, playerVisible: true, playerCollision: true, camera: before.camera, balls: before.balls });
  expect(errors).toEqual([]);
});
