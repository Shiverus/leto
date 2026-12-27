import { expect, test } from '@playwright/test';
import { stairwellLandings, stairwellLayout, stairwells, yard } from '../src/world/locations.js';

const snapshot = (page) => page.evaluate(() => window.__LETO_DEBUG__.snapshot());
const position = (page, x, y) => page.evaluate(([px, py]) => window.__LETO_DEBUG__.positionPlayer(px, py), [x, y]);

async function walkAcross(page, x) {
  const start = (await snapshot(page)).player.x;
  if (Math.abs(start - x) < 2) return;
  const direction = Math.sign(x - start);
  const key = direction < 0 ? 'ArrowLeft' : 'ArrowRight';
  await page.keyboard.down(key);
  await expect.poll(async () => direction * (x - (await snapshot(page)).player.x), { intervals: [15, 25] }).toBeLessThan(1.5);
  await page.keyboard.up(key);
}

async function walkThrough(page, stage, key, exit) {
  await page.keyboard.down(key);
  await expect(stage).toHaveAttribute('data-scene', exit.target);
  await page.keyboard.up(key);
  expect(await snapshot(page)).toMatchObject({ player: exit.targetSpawn, facing: exit.targetFacing,
    camera: { x: 0, y: 0, zoomX: 1, zoomY: 1 } });
}

const entrances = yard.triggers.filter(({ target }) => target.startsWith('stairwell'));
for (const [index, entrance] of entrances.entries()) {
  test(`stairwell ${index + 1} has a south door and two walkable flights between each floor`, async ({ page }) => {
    test.setTimeout(45_000);
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('http://127.0.0.1:5179/?debug=1');
    const stage = page.locator('#game-shell');
    const prompt = page.locator('#interaction');
    await expect(stage).toHaveAttribute('data-ready', 'true');
    const rooms = stairwells.filter(({ stairwell }) => stairwell.entrance === index + 1);
    const landings = stairwellLandings.filter(({ stairwell }) => stairwell.entrance === index + 1);
    await position(page, entrance.x, entrance.y + 13);
    await expect(prompt).toHaveText(entrance.label);
    await page.keyboard.press('e');
    await expect(stage).toHaveAttribute('data-scene', rooms[0].key);
    expect(await snapshot(page)).toMatchObject({ player: entrance.targetSpawn, facing: 'up',
      camera: { x: 0, y: 0, zoomX: 1, zoomY: 1 } });
    await page.keyboard.down('ArrowUp');
    await expect.poll(async () => (await snapshot(page)).player.y).toBeCloseTo(stairwellLayout.floor.y + 7, 0);
    await page.keyboard.up('ArrowUp');
    await expect(stage).toHaveAttribute('data-scene', rooms[0].key);
    await page.keyboard.down('ArrowDown');
    await expect.poll(async () => (await snapshot(page)).player.y, { intervals: [20, 30] })
      .toBeGreaterThan(stairwellLayout.floor.y + 14);
    await page.keyboard.up('ArrowDown');

    for (const [floor, landing] of landings.entries()) {
      const room = rooms[floor];
      const toLanding = room.triggers[1];
      const [, toUpper] = landing.triggers;
      await walkAcross(page, toLanding.x);
      if (floor === 0) {
        await page.keyboard.down('ArrowUp');
        await expect.poll(async () => (await snapshot(page)).player.y, { intervals: [20, 30] })
          .toBeLessThan(stairwellLayout.floor.y - 6);
        await page.keyboard.up('ArrowUp');
        await page.keyboard.press('e');
        await expect(stage).toHaveAttribute('data-scene', room.key);
        await expect(prompt).toBeHidden();
      }
      await walkThrough(page, stage, 'ArrowUp', toLanding);
      if (floor === 0) {
        const light = (await snapshot(page)).stairwellLight;
        expect(light).toBeGreaterThan(0);
        await expect.poll(async () => (await snapshot(page)).stairwellLight).not.toBe(light);
        await page.keyboard.press('Escape');
        await expect.poll(async () => (await snapshot(page)).paused).toBe(true);
        const pausedLight = (await snapshot(page)).stairwellLight;
        await page.waitForTimeout(120);
        expect((await snapshot(page)).stairwellLight).toBe(pausedLight);
        await page.getByRole('button', { name: 'Вернуться в игру' }).click();
        await expect.poll(async () => (await snapshot(page)).paused).toBe(false);

        const center = stairwellLayout.window.x + stairwellLayout.window.width / 2;
        await walkAcross(page, center);
        await page.keyboard.down('ArrowDown');
        const edge = stairwellLayout.landing.y + stairwellLayout.landing.height;
        await expect.poll(async () => (await snapshot(page)).player.y).toBeCloseTo(edge, 0);
        await page.keyboard.up('ArrowDown');
        await expect(stage).toHaveAttribute('data-scene', landing.key);
        await page.keyboard.down('ArrowUp');
        await expect.poll(async () => (await snapshot(page)).player.y, { intervals: [20, 30] }).toBeLessThan(edge - 7);
        await page.keyboard.up('ArrowUp');
      }
      await walkAcross(page, toUpper.x);
      await walkThrough(page, stage, 'ArrowDown', toUpper);
    }
    await walkAcross(page, rooms.at(-2).triggers[1].x);
    await page.keyboard.down('ArrowUp');
    await expect.poll(async () => (await snapshot(page)).player.y).toBeCloseTo(stairwellLayout.floor.y + 7, 0);
    await page.keyboard.up('ArrowUp');
    await expect(prompt).toBeHidden();

    for (let floor = landings.length - 1; floor >= 0; floor -= 1) {
      const toLanding = rooms[floor + 1].triggers[0];
      const [toLower] = landings[floor].triggers;
      await walkAcross(page, toLanding.x);
      await walkThrough(page, stage, 'ArrowUp', toLanding);
      await walkAcross(page, toLower.x);
      await walkThrough(page, stage, 'ArrowDown', toLower);
    }
    const [exit] = rooms[0].triggers;
    await walkAcross(page, exit.x);
    await page.keyboard.down('ArrowDown');
    await page.waitForFunction(() => {
      const state = window.__LETO_DEBUG__.snapshot();
      return state.scene !== 'yard' && !state.playerVisible;
    });
    await expect(stage).toHaveAttribute('data-scene', 'yard');
    await page.keyboard.up('ArrowDown');
    expect((await snapshot(page)).player).toEqual(exit.targetSpawn);
    expect(errors).toEqual([]);
  });
}
