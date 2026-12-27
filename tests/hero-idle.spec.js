import { expect, test } from '@playwright/test';

const snapshot = (page) => page.evaluate(() => window.__LETO_DEBUG__.snapshot());

test('the boy breathes, blinks and plays one idle action while keeping his feet anchored', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('http://127.0.0.1:5179/?debug=1');
  await expect(page.locator('#game-shell')).toHaveAttribute('data-ready', 'true');
  const start = await snapshot(page);
  const frames = await page.evaluate(async () => {
    const seen = new Set();
    while (window.__LETO_DEBUG__.snapshot().heroIdle.elapsed < 8900) {
      seen.add(window.__LETO_DEBUG__.snapshot().playerFrame);
      await new Promise(requestAnimationFrame);
    }
    return [...seen];
  });
  expect(frames).toEqual(expect.arrayContaining([0, 16, 17, 18]));
  expect((await snapshot(page)).player).toEqual(start.player);

  await page.waitForFunction(() => window.__LETO_DEBUG__.snapshot().heroIdle.poseVisible, null, { timeout: 85_000 });
  const acting = await snapshot(page);
  expect(acting.heroIdle.elapsed).toBeGreaterThanOrEqual(60_000);
  expect(acting.player).toEqual(start.player);
  expect(acting.playerCollision).toBe(true);

  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeVisible();
  const paused = await snapshot(page);
  expect(paused.paused).toBe(true);
  await page.waitForTimeout(180);
  expect((await snapshot(page)).heroIdle).toEqual(paused.heroIdle);
  await page.getByRole('button', { name: 'Вернуться в игру' }).click();
  await expect.poll(async () => (await snapshot(page)).heroIdle.elapsed).toBeGreaterThan(paused.heroIdle.elapsed);

  await page.keyboard.down('ArrowRight');
  await expect.poll(async () => (await snapshot(page)).player.x).toBeGreaterThan(start.player.x);
  expect((await snapshot(page)).heroIdle).toEqual({ elapsed: 0, action: null, poseVisible: false });
  await page.keyboard.up('ArrowRight');
});
