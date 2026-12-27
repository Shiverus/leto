import { expect, test } from '@playwright/test';
import { barsik, cellarInterior, cellarLayout, stairwell, VIEW, yard } from '../src/world/locations.js';
import { penaltyArena } from '../src/world/penalty.js';

const yardEntrance = yard.triggers.find(({ target }) => target === stairwell.key);
const cellarEntrance = yard.triggers.find(({ target }) => target === cellarInterior.key);

const fetchState = (page) => page.evaluate(() => window.__LETO_DEBUG__.snapshot());
const positionPlayer = (page, x, y) => page.evaluate(([x, y]) => window.__LETO_DEBUG__.positionPlayer(x, y), [x, y]);

async function pressAt(page, field, min, max) {
  await page.waitForFunction(({ field, min, max }) => {
    const value = window.__LETO_DEBUG__.snapshot().playground?.[field];
    if (typeof value !== 'number' || value < min || value > max) return false;
    for (const type of ['keydown', 'keyup']) {
      document.dispatchEvent(new KeyboardEvent(type, { key: 'e', code: 'KeyE', bubbles: true }));
    }
    return true;
  }, { field, min, max }, { timeout: 4000 });
}

test('the footballer breathes, blinks and scuffs the ground three times', async ({ page }) => {
  await page.goto('http://127.0.0.1:5179/?debug=1');
  await expect(page.locator('#game-shell')).toHaveAttribute('data-ready', 'true');
  await positionPlayer(page, 1354, 902);
  const frames = await page.evaluate(async () => {
    const frames = [];
    const until = performance.now() + 8200;
    while (performance.now() < until) {
      await new Promise(requestAnimationFrame);
      const frame = Number(window.__LETO_DEBUG__.snapshot().footballBoyFrame);
      if (frame !== frames.at(-1)) frames.push(frame);
    }
    return frames;
  });
  expect(frames).toEqual(expect.arrayContaining([0, 1]));
  expect(frames.some((frame) => frame === 2 || frame === 3)).toBe(true);
  expect(frames.filter((frame) => frame === 5)).toHaveLength(3);
});

test('penalties restore the yard and unlock the cellar where Barsik can be rescued', async ({ page }) => {
  test.setTimeout(55_000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('http://127.0.0.1:5179/?debug=1');
  await expect(page.locator('#game-shell')).toHaveAttribute('data-ready', 'true');
  const prompt = page.locator('#interaction');
  const invite = page.getByRole('dialog', { name: 'Сыграть в пенальти' });
  const hud = page.locator('#penalty-hud');
  const next = page.locator('#world-dialogue [data-dialogue-next]');
  const rival = yard.props.find(({ id }) => id === 'football-boy');
  const ball = yard.props.find(({ id }) => id === 'cellar-ball');

  await positionPlayer(page, cellarEntrance.x, cellarEntrance.y);
  await expect(prompt).toBeHidden();
  await page.keyboard.press('e');
  await page.evaluate(async () => {
    for (let frame = 0; frame < 2; frame += 1) await new Promise(requestAnimationFrame);
  });
  expect(await fetchState(page)).toMatchObject({ scene: 'yard', cellarDoor: { phase: 'locked' } });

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
  const card = invite.locator('#world-message');
  expect(await card.evaluate((box) => box.getAnimations()[0].effect.getKeyframes().map(({ scale }) => scale))).toEqual(['0', '1']);
  const stageBounds = await page.locator('.stage').boundingBox();
  expect((await invite.getByRole('button', { name: 'Сыграть', exact: true }).boundingBox()).y)
    .toBeLessThan(stageBounds.y + stageBounds.height / 4);
  await page.waitForTimeout(3700);
  await expect(invite.locator('.dialogue-phrase')).toContainText('по три удара');
  await invite.getByRole('button', { name: 'Отказаться' }).click();
  await expect(page.locator('#world-message [data-speaker="boy"] .dialogue-phrase')).toHaveText('Может, в другой раз.');
  await expect(next).toHaveText('E · Закрыть');
  await page.keyboard.press('e');
  await expect(invite).toBeHidden();
  await expect(next).toBeHidden();
  expect(await fetchState(page)).toMatchObject({ paused: false, playground: null, player: before.player, camera: before.camera });

  await page.evaluate(() => { Math.random = () => 0.95; });
  await page.keyboard.press('e');
  await expect(invite).toBeVisible();
  await page.keyboard.press('e');
  await expect.poll(async () => (await fetchState(page)).playground, { intervals: [30, 60] })
    .toMatchObject({ kind: 'penalty', side: 'rival', phase: 'opponent', playersHidden: true });
  const during = await fetchState(page);
  expect(during.camera.zoomX).toBeCloseTo(during.camera.zoomY, 5);
  const arena = penaltyArena(yard.props.find(({ id }) => id === 'cellar'), VIEW);
  expect(during.camera.x + VIEW.width / 2).toBe(arena.camera.x);
  const centerY = during.camera.y + VIEW.height / 2;
  expect(Math.abs(centerY - arena.camera.y)).toBeLessThanOrEqual(0.5);
  expect(during.camera.zoomY * 41 / VIEW.height).toBeCloseTo(0.45, 2);
  const ballHeight = 0.5 + (during.playground.ball.y - centerY) * during.camera.zoomY / VIEW.height;
  expect(ballHeight).toBeGreaterThan(0.94);
  expect(ballHeight).toBeLessThan(0.97);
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
    if (attempt === 3) await pressAt(page, 'aim', 0.654, 0.689);
    else await pressAt(page, 'aim', -0.14, 0.14);
    await expect(hud.getByRole('meter', { name: 'Сила удара' })).toBeVisible();
    if (attempt === 1) await pressAt(page, 'power', 0.5, 0.6);
    if (attempt === 2) {
      await pressAt(page, 'power', 0.975, 1);
      await expect.poll(async () => (await fetchState(page)).playground.shot?.overflight).toBe(true);
      await expect.poll(async () => (await fetchState(page)).camera.zoomX).toBeLessThan(1.5);
      const flying = await fetchState(page);
      expect(flying.camera.zoomX).toBeCloseTo(flying.camera.zoomY);
      await expect(hud.locator('#penalty-turn')).toContainText('Перелёт');
    }
    if (attempt === 3) {
      await pressAt(page, 'power', 0.421, 0.463);
      await expect.poll(async () => (await fetchState(page)).cellarDoor.phase).toBe('falling');
      const startY = (await fetchState(page)).cellarDoor.lock.y;
      await expect.poll(async () => (await fetchState(page)).cellarDoor.lock.y).toBeGreaterThan(startY + 2);
      await expect.poll(async () => (await fetchState(page)).cellarDoor).toMatchObject({ phase: 'ajar', frame: 3, lock: { frame: 1 } });
    }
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
  await expect(next).toHaveText('E · Дальше');
  await expect(page.locator('#world-message .dialogue-line')).toHaveCount(1);
  await page.keyboard.press('e');
  await expect(page.locator('#world-message [data-speaker="boy"] .dialogue-phrase')).toHaveText('Договорились!');
  await page.keyboard.press('e');
  await expect(page.locator('#world-message')).toBeHidden();

  await positionPlayer(page, yardEntrance.x, yardEntrance.y + 13);
  await expect(prompt).toHaveText(yardEntrance.label);
  await page.keyboard.press('e');
  await expect(page.locator('#game-shell')).toHaveAttribute('data-scene', 'stairwell');
  await page.keyboard.down('ArrowDown');
  await expect(page.locator('#game-shell')).toHaveAttribute('data-scene', 'yard');
  await page.keyboard.up('ArrowDown');
  expect((await fetchState(page)).cellarDoor).toMatchObject({ phase: 'ajar', frame: 3 });

  await positionPlayer(page, cellarEntrance.x, cellarEntrance.y);
  await expect(prompt).toHaveText('E · Спуститься в погреб');
  await page.keyboard.press('e');
  await expect(page.locator('#game-shell')).toHaveAttribute('data-scene', cellarInterior.key);
  const downstairs = await fetchState(page);
  expect(downstairs.player).toEqual(cellarEntrance.targetSpawn);
  expect(downstairs.cats.map(({ id }) => id)).toEqual([barsik.id]);
  expect(downstairs.camera).toMatchObject({ x: 0, y: 0, zoomX: 1, zoomY: 1, rotation: 0 });
  await page.keyboard.down('ArrowUp');
  await expect.poll(async () => (await fetchState(page)).player.y).toBeCloseTo(cellarLayout.y + 7, 0);
  await page.keyboard.up('ArrowUp');
  await expect(prompt).toBeHidden();
  await page.keyboard.down('ArrowDown');
  await expect.poll(async () => (await fetchState(page)).player.y, { intervals: [20, 30] }).toBeGreaterThan(barsik.y - 2);
  await page.keyboard.up('ArrowDown');
  await page.keyboard.down('ArrowRight');
  await expect.poll(async () => (await fetchState(page)).player.x).toBeGreaterThan(cellarLayout.x + cellarLayout.length / 2);
  const walking = await fetchState(page);
  expect(walking.camera.x).toBe(Math.round(walking.player.x) - VIEW.width / 2);
  expect(walking.camera).toMatchObject({ y: 0, zoomX: 1, zoomY: 1, rotation: 0 });
  await expect(prompt).toHaveText('E · Забрать Барсика', { timeout: 8000 });
  await page.keyboard.up('ArrowRight');
  await page.keyboard.press('e');
  await expect(page.locator('#world-message [data-speaker="boy"] .dialogue-phrase')).toHaveText('Наконец-то я нашел тебя!');
  expect(await fetchState(page)).toMatchObject({ barsikRescued: true, cats: [], playground: null });
  await page.keyboard.down('ArrowRight');
  await expect.poll(async () => (await fetchState(page)).player.x).toBeGreaterThan(barsik.x);
  await page.keyboard.up('ArrowRight');

  const up = cellarInterior.triggers[0];
  await page.keyboard.down('ArrowLeft');
  await expect.poll(async () => (await fetchState(page)).player.x, { intervals: [20, 30], timeout: 9000 })
    .toBeLessThan(up.x + 16);
  await page.keyboard.up('ArrowLeft');
  await expect(prompt).toBeHidden();
  await page.keyboard.press('e');
  expect(await fetchState(page)).toMatchObject({ scene: cellarInterior.key, playerVisible: true });
  await page.keyboard.down('ArrowLeft');
  await page.waitForFunction((key) => {
    const state = window.__LETO_DEBUG__.snapshot();
    return state.scene === key && !state.playerVisible;
  }, cellarInterior.key);
  await expect(page.locator('#game-shell')).toHaveAttribute('data-scene', 'yard');
  await page.keyboard.up('ArrowLeft');
  expect(await fetchState(page)).toMatchObject({ player: up.targetSpawn, facing: 'down', playerVisible: true });
  await expect(prompt).toHaveText(cellarEntrance.label);
  await page.keyboard.press('e');
  await expect(page.locator('#game-shell')).toHaveAttribute('data-scene', cellarInterior.key);
  expect(await fetchState(page)).toMatchObject({ barsikRescued: true, cats: [] });
  expect(errors).toEqual([]);
});
