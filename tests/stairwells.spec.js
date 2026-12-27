import { expect, test } from '@playwright/test';
import { stairwellLayout, stairwells, yard } from '../src/world/locations.js';

const snapshot = (page) => page.evaluate(() => window.__LETO_DEBUG__.snapshot());
const position = (page, x, y) => page.evaluate(([px, py]) => window.__LETO_DEBUG__.positionPlayer(px, py), [x, y]);

async function alignAtFlight(page, x) {
  const start = (await snapshot(page)).player.x;
  if (Math.abs(start - x) < 2) return;
  const direction = Math.sign(x - start);
  const key = direction < 0 ? 'ArrowLeft' : 'ArrowRight';
  await page.keyboard.down(key);
  await expect.poll(async () => direction * (x - (await snapshot(page)).player.x), { intervals: [15, 25] }).toBeLessThan(1.5);
  await page.keyboard.up(key);
}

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
      await alignAtFlight(page, up.x);
      if (floor === 0) {
        await page.keyboard.down('ArrowUp');
        await expect.poll(async () => (await snapshot(page)).player.y, { intervals: [20, 30] })
          .toBeLessThan(stairwellLayout.landing.y - 6);
        await page.keyboard.up('ArrowUp');
        await page.keyboard.press('e');
        await expect(stage).toHaveAttribute('data-scene', room.key);
        await expect(prompt).toBeHidden();
      }
      await page.keyboard.down('ArrowUp');
      await expect(stage).toHaveAttribute('data-scene', rooms[floor + 1].key);
      await page.keyboard.down('ArrowUp');
      await page.waitForTimeout(45);
      expect((await snapshot(page)).player).toEqual(up.targetSpawn);
      await page.keyboard.up('ArrowUp');
    }
    await alignAtFlight(page, stairwellLayout.upstairs.x);
    await page.keyboard.down('ArrowUp');
    await expect.poll(async () => (await snapshot(page)).player.y).toBeCloseTo(stairwellLayout.landing.y + 7, 0);
    await page.keyboard.up('ArrowUp');
    await expect(prompt).toBeHidden();

    for (const room of rooms.toReversed()) {
      const down = room.triggers[0];
      await alignAtFlight(page, down.x);
      await page.keyboard.down('ArrowUp');
      if (down.doorway) {
        await page.waitForFunction(() => {
          const state = window.__LETO_DEBUG__.snapshot();
          return state.scene !== 'yard' && !state.playerVisible;
        });
      }
      await expect(stage).toHaveAttribute('data-scene', down.target);
      await page.keyboard.up('ArrowUp');
      expect((await snapshot(page)).player).toEqual(down.targetSpawn);
    }
    expect(errors).toEqual([]);
  });
}
