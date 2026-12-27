import { expect, test } from '@playwright/test';
import { stairwellLayout, stairwells, yard } from '../src/world/locations.js';

const snapshot = (page) => page.evaluate(() => window.__LETO_DEBUG__.snapshot());
const position = (page, x, y) => page.evaluate(([px, py]) => window.__LETO_DEBUG__.positionPlayer(px, py), [x, y]);

const entrances = yard.triggers.filter(({ target }) => target.startsWith('stairwell'));
for (const [index, entrance] of entrances.entries()) {
  test(`enters stairwell ${index + 1}, visits all five floors and exits at the same door`, async ({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('http://127.0.0.1:5179/?debug=1');
    const stage = page.locator('#game-shell');
    const prompt = page.locator('#interaction');
    await expect(stage).toHaveAttribute('data-ready', 'true');
    const rooms = stairwells.filter(({ stairwell }) => stairwell.entrance === index + 1);
    await position(page, entrance.x, entrance.y + 13);
    await expect(prompt).toHaveText(entrance.label);
    await page.keyboard.press('e');
    await expect(stage).toHaveAttribute('data-scene', rooms[0].key);
    expect(await snapshot(page)).toMatchObject({ player: entrance.targetSpawn, facing: 'up',
      camera: { x: 0, y: 0, zoomX: 1, zoomY: 1 } });

    const light = (await snapshot(page)).stairwellLight;
    await expect.poll(async () => (await snapshot(page)).stairwellLight).not.toBe(light);
    await page.keyboard.press('Escape');
    await expect.poll(async () => (await snapshot(page)).paused).toBe(true);
    const pausedLight = (await snapshot(page)).stairwellLight;
    await page.waitForTimeout(120);
    expect((await snapshot(page)).stairwellLight).toBe(pausedLight);
    await page.getByRole('button', { name: 'Вернуться в игру' }).click();
    await expect.poll(async () => (await snapshot(page)).paused).toBe(false);

    for (const [floor, room] of rooms.slice(0, -1).entries()) {
      const up = room.triggers[1];
      if (floor === 0) {
        await page.keyboard.down('ArrowLeft');
        await expect.poll(async () => (await snapshot(page)).player.x, { intervals: [20, 30] }).toBeLessThan(up.x + 3);
        await page.keyboard.up('ArrowLeft');
        await page.keyboard.down('ArrowUp');
        await expect(prompt).toHaveText(up.label);
        await page.keyboard.up('ArrowUp');
      } else {
        await position(page, up.x, up.y);
        await expect(prompt).toHaveText(up.label);
      }
      await page.keyboard.press('e');
      await expect(stage).toHaveAttribute('data-scene', rooms[floor + 1].key);
      expect((await snapshot(page)).player).toEqual(up.targetSpawn);
    }
    await position(page, stairwellLayout.upstairs.x, stairwellLayout.landing.y + 8);
    await expect(prompt).toBeHidden();

    for (const room of rooms.toReversed()) {
      const down = room.triggers[0];
      await position(page, down.x, down.y);
      await expect(prompt).toHaveText(down.label);
      await page.keyboard.press('e');
      await expect(stage).toHaveAttribute('data-scene', down.target);
      expect((await snapshot(page)).player).toEqual(down.targetSpawn);
    }
    expect(errors).toEqual([]);
  });
}
