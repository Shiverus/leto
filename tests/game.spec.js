import { expect, test } from '@playwright/test';
import { stairwell, VIEW, yard } from '../src/world/locations.js';
import { ARM_SEGMENT, LEG_SEGMENT } from '../src/game/boy-pose.js';

const yardEntrance = yard.triggers.find(({ target }) => target === stairwell.key);
const yardExit = stairwell.triggers[0];

const fetchState = (page) => page.evaluate(() => window.__LETO_DEBUG__.snapshot());
const boySpeech = (page) => page.locator('#world-message [data-speaker="boy"] .dialogue-phrase');

async function leaveStairwell(page) {
  await page.keyboard.down('ArrowDown');
  await expect(page.locator('#game-shell')).toHaveAttribute('data-scene', 'yard');
  await page.keyboard.up('ArrowDown');
}

async function expectFixedPose(page) {
  const joints = await page.evaluate(() => window.__LETO_DEBUG__.poseJoints());
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  expect(distance(joints.hip, joints.shoulder)).toBeCloseTo(7, 5);
  for (let i = 0; i < 2; i += 1) {
    expect(distance(joints.shoulders[i], joints.elbows[i])).toBeCloseTo(ARM_SEGMENT, 5);
    expect(distance(joints.elbows[i], joints.hands[i])).toBeCloseTo(ARM_SEGMENT, 5);
    expect(distance(joints.hips[i], joints.knees[i])).toBeCloseTo(LEG_SEGMENT, 5);
    expect(distance(joints.knees[i], joints.feet[i])).toBeCloseTo(LEG_SEGMENT, 5);
  }
  return joints;
}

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
  await expect.poll(async () => (await fetchState(page)).player.y).toBeLessThan(yardEntrance.y + 10);
  await expect.poll(async () => (await fetchState(page)).player.y).toBeCloseTo(yardEntrance.y + 7, 0);
  await page.keyboard.up('ArrowUp');
  await expect(page.locator('#interaction')).toBeVisible();
  await page.evaluate(() => {
    const physicalKey = { key: 'у', code: 'KeyE', bubbles: true };
    document.dispatchEvent(new KeyboardEvent('keydown', physicalKey));
    document.dispatchEvent(new KeyboardEvent('keyup', physicalKey));
  });
  await expect(game).toHaveAttribute('data-scene', 'stairwell');
  expect((await fetchState(page)).player).toEqual(yardEntrance.targetSpawn);
  await leaveStairwell(page);
  expect((await fetchState(page)).player).toEqual(yardExit.targetSpawn);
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
  await expect(page.locator('#world-notice')).toHaveText('Бутерброд съеден');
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

test('sandwich animation works in all directions with and without the stick', async ({ page }) => {
  test.setTimeout(45000);
  for (const [direction, key] of [['down', 'ArrowDown'], ['up', 'ArrowUp'], ['left', 'ArrowLeft'], ['right', 'ArrowRight']]) {
    for (const equipped of [false, true]) {
      await page.goto('http://127.0.0.1:5179/?debug=1');
      await expect(page.locator('#game-shell')).toHaveAttribute('data-ready', 'true');
      await page.keyboard.down(key);
      await expect.poll(async () => (await fetchState(page)).facing).toBe(direction);
      await page.keyboard.up(key);
      await page.keyboard.press('i');
      if (equipped) await page.keyboard.press('e');
      await page.keyboard.press('d');
      await page.keyboard.press('d');
      await page.keyboard.press('e');
      await expect.poll(async () => (await fetchState(page)).eating).toMatchObject({ direction });
      const start = (await fetchState(page)).player;
      expect((await fetchState(page)).playerTexture).toBe(equipped ? 'hero-walk-stick' : 'hero-walk-empty');
      await page.keyboard.down('ArrowRight');
      await page.waitForTimeout(120);
      await page.keyboard.up('ArrowRight');
      expect((await fetchState(page)).player).toEqual(start);
      await expect(page.locator('#world-notice')).toHaveText('Бутерброд съеден');
      await page.keyboard.press('i');
      await expect(page.getByRole('button', { name: 'Пустая ячейка 3' })).toHaveAttribute('aria-pressed', 'true');
    }
  }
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
  await expect(boySpeech(page)).toHaveText('можно лепить куличики');
  await page.keyboard.press('i');
  await expect(inventory.getByRole('button', { name: 'Детская лопатка' })).toHaveAttribute('aria-pressed', 'true');
});

test('a facing, equipped hero cuts only the nearest nettle with three to six automatic strikes', async ({ page }) => {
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
  await expect.poll(async () => (await fetchState(page)).swinging).toBe(true);
  const frames = await page.evaluate(async () => {
    const states = [];
    const deadline = performance.now() + 4500;
    while (performance.now() < deadline) {
      await new Promise(requestAnimationFrame);
      const state = window.__LETO_DEBUG__.snapshot();
      states.push(state);
      if (!state.swinging) break;
    }
    return states;
  });
  expect(frames.some((state) => state.swinging && state.cutNettles.length === 0)).toBe(true);
  const swingFrames = frames.filter(({ swinging }) => swinging);
  expect(swingFrames.every(({ playerVisible }) => !playerVisible)).toBe(true);
  const shoulders = swingFrames.map(({ nettleCutting }) => nettleCutting.pose.shoulder.x);
  expect(Math.max(...shoulders) - Math.min(...shoulders)).toBeGreaterThan(4);
  expect(swingFrames.every(({ player }) => player.x === swingFrames[0].player.x && player.y === swingFrames[0].player.y)).toBe(true);
  expect(frames.at(-1)).toMatchObject({ playerVisible: true, playerCollision: true, playerTexture: 'hero-walk-stick' });
  const strikes = new Map();
  for (const state of frames) {
    const cut = state.nettleCutting;
    if (cut?.hits && !strikes.has(cut.hits)) strikes.set(cut.hits, { ...cut, bursts: state.leafBursts });
  }
  const impacts = [...strikes.values()];
  expect(impacts.length).toBeGreaterThanOrEqual(3);
  expect(impacts.length).toBeLessThanOrEqual(6);
  expect(impacts.at(-1).required).toBe(impacts.length);
  expect(impacts.every(({ bursts }) => bursts > 0)).toBe(true);
  for (const [index, { stage, width, frame }] of impacts.slice(0, -1).entries()) {
    expect(Number(frame)).toBe(stage - 1);
    if (index > 0) expect(width).toBeLessThan(impacts[index - 1].width);
  }
  await expect.poll(cutNettles).toHaveLength(1);
  expect((await cutNettles())[0]).toMatch(/^power-nettle-/);
  expect((await fetchState(page)).cutNettlePatches).toEqual([]);
  await expect.poll(async () => (await fetchState(page)).leafBursts).toBe(0);
  await expect.poll(async () => (await fetchState(page)).swinging).toBe(false);
});

const ballState = async (page) => (await fetchState(page)).balls[0];
const positionPlayer = (page, x, y) => page.evaluate(([px, py]) => window.__LETO_DEBUG__.positionPlayer(px, py), [x, y]);

test('yard caches give loot once, including after returning from the stairwell', async ({ page }) => {
  await page.goto('http://127.0.0.1:5179/?debug=1');
  const game = page.locator('#game-shell');
  const prompt = page.locator('#interaction');
  const message = page.locator('#world-message');
  const inventory = page.getByRole('dialog', { name: 'Рюкзак' });
  await expect(game).toHaveAttribute('data-ready', 'true');

  await positionPlayer(page, 1566, 937);
  await expect(prompt).toBeHidden();
  await page.keyboard.press('e');
  await page.keyboard.press('i');
  await expect(inventory.getByRole('button', { name: 'Проволока' })).toHaveCount(0);
  await page.keyboard.press('e');
  await page.keyboard.press('i');

  await positionPlayer(page, 1592, 933);
  await page.keyboard.down('ArrowLeft');
  await expect(prompt).toHaveText('E · Срубить крапиву');
  await page.keyboard.up('ArrowLeft');
  await page.keyboard.press('e');
  await expect.poll(async () => (await fetchState(page)).cutNettles).toEqual(['power-nettle-door']);
  await expect.poll(async () => (await fetchState(page)).swinging).toBe(false);
  await page.keyboard.press('i');
  await page.keyboard.press('e');
  await page.keyboard.press('i');

  const caches = [
    { position: [914, 1054], prompt: 'E · Осмотреть под голубятней', message: 'Под голубятней спрятан рубль.', item: 'Рубль' },
    { position: [1566, 937], prompt: 'E · Осмотреть дверь щитовой', message: 'В нише двери нашлась проволока.', item: 'Проволока' },
  ];
  for (const cache of caches) {
    await positionPlayer(page, ...cache.position);
    await expect(prompt).toHaveText(cache.prompt);
    await page.keyboard.press('e');
    await expect(boySpeech(page)).toHaveText(cache.message);
    await expect(prompt).not.toHaveText(cache.prompt);
    await page.keyboard.press('i');
    await expect(inventory.getByRole('button', { name: cache.item })).toHaveCount(1);
    await page.keyboard.press('i');
  }

  await positionPlayer(page, yardEntrance.x, yardEntrance.y + 13);
  await expect(prompt).toHaveText(yardEntrance.label);
  await page.keyboard.press('e');
  await expect(game).toHaveAttribute('data-scene', 'stairwell');
  await leaveStairwell(page);
  for (const cache of caches) {
    await positionPlayer(page, ...cache.position);
    await page.keyboard.press('e');
    await expect(prompt).not.toHaveText(cache.prompt);
    await expect(message).toBeEmpty();
  }
});

test('the boy hops onto a bench, breathes at rest and hops back to walking', async ({ page }) => {
  await page.goto('http://127.0.0.1:5179/?debug=1');
  await expect(page.locator('#game-shell')).toHaveAttribute('data-ready', 'true');
  const prompt = page.locator('#interaction');
  const benches = yard.props.filter(({ kind }) => kind.startsWith('bench-'));
  for (const bench of benches) {
    const side = bench.kind === 'bench-left' ? 1 : -1;
    await positionPlayer(page, bench.x + side * 23, bench.y - 16);
    await expect(prompt).toHaveText('E · Присесть');
  }

  const bench = benches.at(-1);
  const start = (await fetchState(page)).player;
  await page.keyboard.press('e');
  await expect.poll(async () => (await fetchState(page)).playground?.phase).toBe('jump');
  await expect(prompt).toHaveText('E · Встать');
  await expect.poll(async () => (await fetchState(page)).playground).toMatchObject({ kind: 'bench', id: bench.id, phase: 'rest' });
  await expect.poll(async () => (await fetchState(page)).playground.breath).toBeGreaterThan(0.5);
  expect((await fetchState(page)).playerVisible).toBe(false);
  await page.keyboard.press('i');
  const paused = await fetchState(page);
  expect(paused.paused).toBe(true);
  await page.waitForTimeout(120);
  expect((await fetchState(page)).playground).toEqual(paused.playground);
  await page.keyboard.press('i');
  await page.keyboard.press('e');
  await expect.poll(async () => (await fetchState(page)).playground?.phase).toBe('dismount');
  await expect.poll(async () => (await fetchState(page)).playground).toBeNull();
  expect(await fetchState(page)).toMatchObject({ playerVisible: true, playerCollision: true, player: start });
  await page.keyboard.down('ArrowDown');
  await expect.poll(async () => (await fetchState(page)).player.y).toBeGreaterThan(start.y + 3);
  await page.keyboard.up('ArrowDown');
});

test('manholes react to tools and bins discard the selected item', async ({ page }) => {
  await page.goto('http://127.0.0.1:5179/?debug=1');
  await expect(page.locator('#game-shell')).toHaveAttribute('data-ready', 'true');
  const prompt = page.locator('#interaction');
  const message = page.locator('#world-notice');
  const inventory = page.getByRole('dialog', { name: 'Рюкзак' });
  const hint = inventory.getByRole('status');
  const stick = inventory.getByRole('button', { name: 'Деревянная палка' });
  const spade = inventory.getByRole('button', { name: 'Штыковая лопата' });

  await positionPlayer(page, 1606, 350);
  await page.keyboard.press('i');
  await stick.click();
  await page.keyboard.press('e');
  await expect(stick).toHaveAttribute('data-equipped', 'true');
  await page.keyboard.press('i');

  await positionPlayer(page, ...yard.asphaltDetails.manholes[0]);
  await expect(prompt).toHaveText('E · Осмотреть люк');
  await page.keyboard.press('e');
  await expect(boySpeech(page)).toHaveText('Тяжёлая крышка люка.');
  await page.keyboard.press('i');
  await spade.click();
  await expect(hint).toHaveText('E · Применить к люку');
  await page.keyboard.press('e');
  await expect(inventory).toBeHidden();
  await expect(boySpeech(page)).toHaveText('Крышка сдвинулась и снова легла на место.');

  await positionPlayer(page, 1581, 318);
  await expect(prompt).toHaveText('E · Осмотреть урну');
  await page.keyboard.press('e');
  await expect(boySpeech(page)).toHaveText('Обычная дворовая урна.');
  await page.keyboard.press('i');
  await expect(spade).toBeVisible();
  await stick.click();
  await expect(hint).toHaveText('E · Выбросить в урну');
  await page.keyboard.press('e');
  await expect(inventory).toBeHidden();
  await expect(message).toHaveText('Предмет выброшен в урну.');
  expect((await fetchState(page)).playerTexture).toBe('hero-walk-empty');
  await page.keyboard.press('i');
  await expect(stick).toHaveCount(0);
  await expect(inventory.getByRole('button', { name: 'Пустая ячейка 1', exact: true })).toBeVisible();
});

test('a single remark opens from a point, scales the card and shrinks away on its own', async ({ page }) => {
  await page.goto('http://127.0.0.1:5179/?debug=1');
  await expect(page.locator('#game-shell')).toHaveAttribute('data-ready', 'true');
  await positionPlayer(page, 1581, 318);
  const stage = await page.locator('.stage').boundingBox();
  const prompt = page.locator('#interaction');
  await expect(prompt).toHaveText('E · Осмотреть урну');
  expect((await prompt.boundingBox()).y).toBeLessThan(stage.y + stage.height / 4);
  await page.keyboard.press('e');
  await expect(boySpeech(page)).toHaveText('Обычная дворовая урна.');
  await expect(page.locator('#world-dialogue .dialogue-actions')).toBeHidden();

  const message = page.locator('#world-message');
  const scales = await message.evaluate((box) => box.getAnimations()[0].effect.getKeyframes().map(({ scale }) => scale));
  expect(scales).toEqual(['0', '1']);
  await expect.poll(() => message.evaluate((box) => getComputedStyle(box).scale)).toBe('1');
  const proportions = await message.locator('.dialogue-line').evaluate((card) => {
    const enlarged = card.getBoundingClientRect();
    card.style.zoom = '1';
    const original = card.getBoundingClientRect();
    card.style.removeProperty('zoom');
    return [enlarged.width / original.width, enlarged.height / original.height];
  });
  for (const ratio of proportions) {
    expect(ratio).toBeGreaterThan(1.13);
    expect(ratio).toBeLessThan(1.17);
  }
  await page.keyboard.press('Escape');
  await expect(message).toBeHidden();
  await page.waitForTimeout(3700);
  await page.getByRole('button', { name: 'Вернуться в игру' }).click();
  await expect(boySpeech(page)).toBeVisible();
  await expect(boySpeech(page)).toHaveText('Обычная дворовая урна.');
  await page.waitForFunction(() => document.querySelector('#world-message').getAnimations().some((animation) =>
    animation.effect.getKeyframes().at(-1).scale === '0'), null, { timeout: 4500 });
  await expect(message).toBeHidden();
  await expect(prompt).toBeVisible();
});

test('wind changes plant and laundry frames while the player stays still', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('http://127.0.0.1:5179/?debug=1');
  await expect(page.locator('#game-shell')).toHaveAttribute('data-ready', 'true');
  for (const [point, ids] of [
    [[1530, 350], ['entrance-bed-two-three', 'entry-flowers-3-1']],
    [[1320, 980], ['tree-6', 'lilac-four', 'clothesline', 'flower-garden', 'meadow-flowers']],
    [[1580, 854], ['power-nettle-3']],
  ]) {
    await positionPlayer(page, ...point);
    const frames = await page.evaluate(async (ids) => {
      const frames = ids.map(() => new Set());
      const end = performance.now() + 3200;
      while (performance.now() < end) {
        await new Promise(requestAnimationFrame);
        ids.forEach((id, index) => frames[index].add(window.__LETO_DEBUG__.windFrame(id)));
      }
      return frames.map((values) => values.size);
    }, ids);
    expect(Math.min(...frames), JSON.stringify({ ids, frames })).toBeGreaterThan(1);
    expect((await fetchState(page)).player).toEqual({ x: point[0], y: point[1] });
  }
  expect(errors).toEqual([]);
});

test('rug beating keeps combined cleanliness across tools, reactions and scene changes', async ({ page }) => {
  test.setTimeout(45_000);
  await page.goto('http://127.0.0.1:5179/?debug=1');
  await expect(page.locator('#game-shell')).toHaveAttribute('data-ready', 'true');
  const rug = yard.props.find(({ kind }) => kind === 'rug');
  const inventory = page.getByRole('dialog', { name: 'Рюкзак' });
  const prompt = page.locator('#interaction');
  const message = page.locator('#world-message');
  const useSpade = async () => {
    await page.keyboard.press('i');
    await inventory.getByRole('button', { name: 'Штыковая лопата' }).click();
    await page.keyboard.press('e');
  };

  await useSpade();
  await expect(inventory.getByRole('status')).toHaveText('Действие недоступно');
  await page.keyboard.press('i');
  await positionPlayer(page, rug.x, rug.y + 20);
  await expect(prompt).toHaveText('E · Выбить ковёр · Чистота 0%');
  await page.keyboard.press('e');
  await expect(boySpeech(page)).toHaveText('мне нужно что-то для выбивания пыли');

  await page.keyboard.press('i');
  await inventory.getByRole('button', { name: 'Деревянная палка' }).click();
  await page.keyboard.press('e');
  await page.keyboard.press('i');
  await page.evaluate(() => { Math.random = () => 0.1; });
  await page.keyboard.press('e');
  await expect.poll(async () => (await fetchState(page)).playground).toMatchObject({ kind: 'rug-beating', tool: 'stick' });
  await expect(message).toBeHidden();
  await expect.poll(async () => {
    const dust = (await fetchState(page)).playground?.dust;
    return dust?.alpha === 0.5 && dust.width > 63;
  }, { intervals: [25, 50] }).toBe(true);
  await expect.poll(async () => (await fetchState(page)).playground).toMatchObject({ phase: 'sneeze', hits: 5 });
  await expect(prompt).toHaveText('E · Перестать выбивать · Чистота 5%');
  await page.keyboard.press('e');
  await expect(boySpeech(page)).toHaveText('кажется, он всё ещё пыльный...');
  expect((await fetchState(page)).rug).toMatchObject({ clean: false, cleanliness: 5 });

  await page.evaluate(() => { Math.random = () => 0.8; });
  await useSpade();
  await expect(inventory).toBeHidden();
  await expect.poll(async () => (await fetchState(page)).playground).toMatchObject({ tool: 'spade' });
  await expect.poll(async () => {
    const dust = (await fetchState(page)).playground?.dust;
    return dust?.alpha === 0.8 && dust.width > 63;
  }, { intervals: [25, 50] }).toBe(true);
  await page.keyboard.press('e');
  await expect.poll(async () => (await fetchState(page)).playground).toBeNull();
  expect((await fetchState(page)).rug).toMatchObject({ clean: false, cleanliness: 15 });

  await positionPlayer(page, yardEntrance.x, yardEntrance.y + 13);
  await expect(prompt).toContainText('Войти в подъезд');
  await page.keyboard.press('e');
  await expect.poll(async () => (await fetchState(page)).scene).toBe('stairwell');
  await leaveStairwell(page);
  await positionPlayer(page, rug.x, rug.y + 20);
  await expect(prompt).toHaveText('E · Выбить ковёр · Чистота 15%');

  await useSpade();
  await expect.poll(async () => (await fetchState(page)).playground, { timeout: 6000 }).toMatchObject({ phase: 'cough', hits: 6 });
  await expect.poll(async () => (await fetchState(page)).rug, { intervals: [30, 60] })
    .toMatchObject({ clean: false, cleanliness: 95 });
  await expect(boySpeech(page)).toHaveText('кажется, теперь ковер чистый', { timeout: 15_000 });
  const clean = await fetchState(page);
  expect(clean.playground).toBeNull();
  expect(clean.rug).toMatchObject({ clean: true, cleanliness: 105, texture: 'yard-rug-clean' });
  expect(clean.playerCollision).toBe(true);
  await expect.poll(async () => (await fetchState(page)).rug.shining, { intervals: [25, 60] }).toBe(true);
  await positionPlayer(page, yardEntrance.x, yardEntrance.y + 13);
  await expect(prompt).toContainText('Войти в подъезд');
  await page.keyboard.press('e');
  await expect.poll(async () => (await fetchState(page)).scene).toBe('stairwell');
  await leaveStairwell(page);
  await expect.poll(async () => (await fetchState(page)).rug).toMatchObject({
    clean: true, cleanliness: 105, texture: 'yard-rug-clean',
  });
});

test('garage shrubs block the player at their footprint', async ({ page }) => {
  await page.goto('http://127.0.0.1:5179/?debug=1');
  await expect(page.locator('#game-shell')).toHaveAttribute('data-ready', 'true');
  const shrubs = yard.props.filter(({ id }) => /^garage-hedge-(five|six|seven|eight|nine|ten|eleven|twelve)$/.test(id));
  expect(shrubs).toHaveLength(8);
  for (const shrub of shrubs) {
    // The sleeping cat blocks the center approach to the westernmost shrub.
    await positionPlayer(page, shrub.x + 9, shrub.y + 18);
    await page.keyboard.down('ArrowUp');
    await expect.poll(async () => (await fetchState(page)).player.y, { intervals: [20, 40, 60] }).toBeCloseTo(shrub.y + 7, 0);
    await page.keyboard.up('ArrowUp');
  }
});

test('the secret grove is physically closed until the tangled entrance nettles are cut', async ({ page }) => {
  test.setTimeout(40_000);
  await page.goto('http://127.0.0.1:5179/?debug=1');
  await expect(page.locator('#game-shell')).toHaveAttribute('data-ready', 'true');
  await positionPlayer(page, 785, 659);
  await page.keyboard.down('ArrowLeft');
  await expect.poll(async () => (await fetchState(page)).player.x, { intervals: [20, 40, 60] }).toBeCloseTo(770, 0);
  await page.keyboard.up('ArrowLeft');
  await page.keyboard.press('e');
  expect((await fetchState(page)).cutNettles).toEqual([]);
  await page.keyboard.press('i');
  await page.keyboard.press('e');
  await page.keyboard.press('Escape');
  // Each stance is reachable in the geometry flood test after the preceding cut.
  for (const [id, x, y, key, direction] of [
    ['secret-nettle-six', 759, 635, 'ArrowDown', 'down'],
    ['secret-nettle', 759, 643, 'ArrowLeft', 'left'],
    ['secret-nettle-three', 703, 645, 'ArrowLeft', 'left'],
    ['secret-nettle-two', 687, 645, 'ArrowDown', 'down'],
    ['secret-nettle-five', 651, 655, 'ArrowLeft', 'left'],
    ['secret-nettle-four', 625, 655, 'ArrowDown', 'down'],
    ['secret-nettle-seven', 665, 659, 'ArrowDown', 'down'],
    ['secret-nettle-eight', 761, 711, 'ArrowDown', 'down'],
  ]) {
    await positionPlayer(page, x, y);
    await page.keyboard.down(key);
    await expect.poll(async () => (await fetchState(page)).facing, { intervals: [10, 20, 40] }).toBe(direction);
    await page.keyboard.up(key);
    await expect(page.locator('#interaction')).toContainText('Срубить крапиву');
    await page.keyboard.press('e');
    await expect.poll(async () => (await fetchState(page)).cutNettles).toContain(id);
    await expect.poll(async () => (await fetchState(page)).swinging).toBe(false);
  }
  await positionPlayer(page, 785, 659);
  await page.keyboard.down('ArrowLeft');
  await expect.poll(async () => (await fetchState(page)).player.x, { intervals: [20, 40, 60] }).toBeLessThan(630);
  await page.keyboard.up('ArrowLeft');
});

test('the truck accepts entry only at the right door, animates steering and restores the hero on exit', async ({ page }) => {
  await page.goto('http://127.0.0.1:5179/?debug=1');
  await expect(page.locator('#game-shell')).toHaveAttribute('data-ready', 'true');
  for (const [x, y] of [[650, 914], [751, 850], [780, 914]]) {
    await positionPlayer(page, x, y);
    await expect(page.locator('#interaction')).not.toContainText('Сесть в грузовик');
    await page.keyboard.press('e');
    await page.evaluate(async () => {
      await new Promise(requestAnimationFrame);
      await new Promise(requestAnimationFrame);
    });
    expect((await fetchState(page)).truckRide).toBeNull();
  }
  await positionPlayer(page, 750, 914);
  await expect(page.locator('#interaction')).toContainText('Сесть в грузовик');
  await page.keyboard.press('e');
  await expect(page.locator('#interaction')).toContainText('Выйти из грузовика');
  const seated = await fetchState(page);
  expect(seated.player).toEqual({ x: 715, y: 919 });
  expect(seated.playerVisible).toBe(false);
  expect(seated.playerCollision).toBe(false);
  await expect.poll(async () => (await fetchState(page)).truckRide.angle).toBeGreaterThan(0.5);
  await expect.poll(async () => (await fetchState(page)).truckRide.angle).toBeLessThan(-0.5);
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(140);
  await page.keyboard.up('ArrowRight');
  expect((await fetchState(page)).player).toEqual(seated.player);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Управление' })).toBeVisible();
  const pausedAngle = (await fetchState(page)).truckRide.angle;
  await page.waitForTimeout(130);
  expect((await fetchState(page)).truckRide.angle).toBe(pausedAngle);
  await page.getByRole('button', { name: 'Вернуться в игру' }).click();
  await expect.poll(async () => (await fetchState(page)).paused).toBe(false);
  await page.keyboard.press('e');
  await expect.poll(async () => (await fetchState(page)).truckRide).toBeNull();
  const exited = await fetchState(page);
  expect(exited.player).toEqual({ x: 750, y: 914 });
  expect(exited.playerVisible).toBe(true);
  expect(exited.playerCollision).toBe(true);
});

test('the resting football blocks walking and moves only after the kick pose', async ({ page }) => {
  await page.goto('http://127.0.0.1:5179/?debug=1');
  await expect(page.locator('#game-shell')).toHaveAttribute('data-ready', 'true');
  const start = await ballState(page);
  await positionPlayer(page, start.x - 15, start.y - 2);
  await expect(page.locator('#interaction')).toBeHidden();
  await page.keyboard.press('e');
  expect((await fetchState(page)).kicking).toBeNull();
  expect(await ballState(page)).toEqual(start);
  await positionPlayer(page, start.x - 24, start.y - 2);
  await page.keyboard.down('ArrowRight');
  await expect.poll(async () => (await fetchState(page)).player.x, { intervals: [20, 40, 60] }).toBeCloseTo(start.x - 11, 0);
  await page.waitForTimeout(180);
  await page.keyboard.up('ArrowRight');
  expect(await ballState(page)).toEqual(start);
  await expect(page.locator('#interaction')).toContainText('Пнуть мяч');
  await page.keyboard.press('e');
  const frames = await page.evaluate(async () => {
    const states = [];
    for (let i = 0; i < 44; i += 1) {
      await new Promise(requestAnimationFrame);
      states.push(window.__LETO_DEBUG__.snapshot());
    }
    return states;
  });
  expect(frames.some((state) => state.kicking && !state.balls[0].flying && state.balls[0].x === start.x)).toBe(true);
  expect(frames.some((state) => state.balls[0].flying && state.balls[0].x > start.x)).toBe(true);
  await expect.poll(async () => (await ballState(page)).flying).toBe(false);
  const landed = await ballState(page);
  expect(landed.x).toBeGreaterThan(start.x);
  expect(landed.x - start.x).toBeLessThanOrEqual(42);
  await positionPlayer(page, landed.x - 24, landed.y - 2);
  await page.keyboard.down('ArrowRight');
  await expect.poll(async () => (await fetchState(page)).player.x, { intervals: [20, 40, 60] }).toBeCloseTo(landed.x - 11, 0);
  await page.keyboard.up('ArrowRight');
  expect(await ballState(page)).toEqual(landed);

  await positionPlayer(page, yardEntrance.x, yardEntrance.y + 9);
  await expect(page.locator('#interaction')).toContainText('Войти в подъезд');
  await page.keyboard.press('e');
  await expect(page.locator('#game-shell')).toHaveAttribute('data-scene', 'stairwell');
  await leaveStairwell(page);
  expect(await ballState(page)).toEqual(landed);
});

const KICK_DIRECTIONS = {
  up: { key: 'ArrowUp', opposite: 'down', offset: [0, 12], axis: 'y', sign: -1 },
  down: { key: 'ArrowDown', opposite: 'up', offset: [0, -16], axis: 'y', sign: 1 },
  left: { key: 'ArrowLeft', opposite: 'right', offset: [15, -2], axis: 'x', sign: -1 },
  right: { key: 'ArrowRight', opposite: 'left', offset: [-15, -2], axis: 'x', sign: 1 },
};

for (const [launch, config] of Object.entries(KICK_DIRECTIONS)) {
  test(`football kick ${launch}: forward and heel, with and without stick`, async ({ page }) => {
    test.setTimeout(45000);
    for (const equipped of [false, true]) {
      for (const heel of [false, true]) {
        await page.goto('http://127.0.0.1:5179/?debug=1');
        await expect(page.locator('#game-shell')).toHaveAttribute('data-ready', 'true');
        if (equipped) {
          await page.keyboard.press('i');
          await page.keyboard.press('e');
          await page.keyboard.press('Escape');
        }
        const start = await ballState(page);
        await positionPlayer(page, start.x + config.offset[0], start.y + config.offset[1]);
        const facing = heel ? config.opposite : launch;
        await page.keyboard.down(KICK_DIRECTIONS[facing].key);
        await expect.poll(async () => (await fetchState(page)).facing, { intervals: [10, 20, 40] }).toBe(facing);
        await page.keyboard.up(KICK_DIRECTIONS[facing].key);
        await expect(page.locator('#interaction')).toContainText('Пнуть мяч');
        await page.keyboard.press('e');
        await expect.poll(async () => (await fetchState(page)).kicking, { intervals: [10, 20, 40] }).toMatchObject({ heel, direction: launch });
        expect((await fetchState(page)).kicking?.pose).toContain(equipped ? 'hero-walk-stick' : 'hero-walk-empty');
        await expect.poll(async () => (await ballState(page)).flying, { intervals: [20, 40, 60] }).toBe(true);
        await expect.poll(async () => (await ballState(page)).flying).toBe(false);
        const end = await ballState(page);
        expect((end[config.axis] - start[config.axis]) * config.sign).toBeGreaterThan(0);
        expect(Math.hypot(end.x - start.x, end.y - start.y)).toBeLessThanOrEqual(42);
      }
    }
  });
}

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

  await page.keyboard.down('ArrowDown');
  await page.waitForTimeout(1290);
  await page.keyboard.up('ArrowDown');
  await page.keyboard.down('ArrowLeft');
  await expect(page.locator('#interaction')).toHaveText('E · Сыграть в шахматы');
  await page.keyboard.up('ArrowLeft');
  await page.keyboard.press('e');
  const chess = page.getByRole('dialog', { name: 'Партия в шахматы' });
  await expect(chess).toBeVisible();
  expect(await calls()).toEqual(['ready', 'start', 'stop', 'start']);
  await chess.locator('[data-square="e2"]').click();
  await chess.locator('[data-square="e4"]').click();
  await page.evaluate(() => window.sdkEvents.game_api_pause());
  await expect(chess.getByRole('status')).toHaveText('Пауза');
  await page.waitForTimeout(650);
  await expect(chess.locator('[data-square="e4"]')).toHaveAttribute('data-last', '');
  await page.evaluate(() => window.sdkEvents.game_api_resume());
  await expect(chess.getByRole('status')).toContainText('Ваш ход');
  await expect(chess.locator('[data-square="e4"]')).not.toHaveAttribute('data-last', '');
  await chess.getByRole('button', { name: 'Выйти' }).click();
  await expect(chess).toBeHidden();
  expect(await calls()).toEqual(['ready', 'start', 'stop', 'start', 'stop', 'start']);
});

test('cellar roof can only be reached and left along the western slope', async ({ page }) => {
  await page.goto('http://127.0.0.1:5179/?debug=1');
  await expect(page.locator('#game-shell')).toHaveAttribute('data-ready', 'true');
  const position = (x, y) => page.evaluate(({ x, y }) => window.__LETO_DEBUG__.positionPlayer(x, y), { x, y });
  await position(1250, 880);
  await page.keyboard.down('ArrowUp');
  await page.waitForTimeout(500);
  await page.keyboard.up('ArrowUp');
  expect((await fetchState(page)).onCellar).toBe(false);
  expect((await fetchState(page)).player.y).toBeGreaterThan(853);
  await position(1148, 830);
  await page.keyboard.down('ArrowRight');
  await expect.poll(async () => (await fetchState(page)).onCellar).toBe(true);
  await expect.poll(async () => (await fetchState(page)).player.x).toBeGreaterThan(1270);
  await page.keyboard.up('ArrowRight');
  expect((await fetchState(page)).player.y).toBeLessThan(793);
  await page.keyboard.down('ArrowDown');
  await page.waitForTimeout(500);
  await page.keyboard.up('ArrowDown');
  expect((await fetchState(page)).onCellar).toBe(true);
  expect((await fetchState(page)).player.y).toBeLessThanOrEqual(792);
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(800);
  await page.keyboard.up('ArrowRight');
  expect((await fetchState(page)).player.x).toBe(1325);
  await page.keyboard.down('ArrowLeft');
  await expect.poll(async () => (await fetchState(page)).onCellar).toBe(false);
  await page.keyboard.up('ArrowLeft');
  expect((await fetchState(page)).playerCollision).toBe(true);
  expect((await fetchState(page)).player.x).toBeLessThan(1167);
});

test('chess table leaves the hero head visible from behind and the south side clear', async ({ page }) => {
  await page.goto('http://127.0.0.1:5179/?debug=1');
  await expect(page.locator('#game-shell')).toHaveAttribute('data-ready', 'true');
  const position = (x, y) => page.evaluate(({ x, y }) => window.__LETO_DEBUG__.positionPlayer(x, y), { x, y });
  await position(1505, 432);
  await page.keyboard.down('ArrowDown');
  await page.waitForTimeout(400);
  await page.keyboard.up('ArrowDown');
  expect((await fetchState(page)).player.y).toBeCloseTo(456, 0);
  await position(1536, 535);
  await page.keyboard.down('ArrowUp');
  await expect.poll(async () => (await fetchState(page)).player.y).toBeLessThan(499);
  await page.keyboard.up('ArrowUp');
});

test('pigeons fly to the inaccessible southwest, wait until the loft is offscreen, and return', async ({ page }) => {
  await page.goto('http://127.0.0.1:5179/?debug=1');
  await expect(page.locator('#game-shell')).toHaveAttribute('data-ready', 'true');
  const position = (x, y) => page.evaluate(({ x, y }) => window.__LETO_DEBUG__.positionPlayer(x, y), { x, y });
  const before = await fetchState(page);
  await expect.poll(async () => (await fetchState(page)).loftFrame).not.toBe(before.loftFrame);
  await expect.poll(async () => (await fetchState(page)).pigeons).not.toEqual(before.pigeons);
  await position(914, 1090);
  await expect.poll(async () => (await fetchState(page)).pigeons.filter((bird) => bird.flying).length).toBe(3);
  await expect.poll(async () => (await fetchState(page)).pigeons.every((bird) => bird.altitude >= 165)).toBe(true);
  await expect.poll(async () => (await fetchState(page)).pigeons.every((bird) => bird.atRefuge && !bird.flying),
    { timeout: 8000 }).toBe(true);
  const landed = (await fetchState(page)).pigeons;
  for (const { x, y, id } of landed) {
    expect(x).toBeLessThan(40);
    expect(y).toBeGreaterThan(1280);
    expect(yard.solids.some((solid) => solid.id !== id && !landed.some((bird) => bird.id === solid.id)
      && x - 6 < solid.x + solid.width && x + 6 > solid.x
      && y - 6 < solid.y + solid.height && y > solid.y)).toBe(false);
  }
  await position(1010, 1090);
  await page.waitForTimeout(700);
  expect((await fetchState(page)).pigeons.every((bird) => bird.atRefuge && !bird.flying)).toBe(true);
  await position(1200, 1000);
  await expect.poll(async () => (await fetchState(page)).pigeons.filter((bird) => bird.flying).length).toBe(3);
  await expect.poll(async () => (await fetchState(page)).pigeons.every((bird) => !bird.atRefuge && !bird.flying),
    { timeout: 8000 }).toBe(true);
  for (const bird of (await fetchState(page)).pigeons) {
    const home = yard.props.find(({ id }) => id === bird.id);
    expect(Math.hypot(bird.x - home.x, bird.y - home.y)).toBeLessThan(15);
  }
});

test('pullups accumulate across bars, get harder, and require rest after six', async ({ page }) => {
  test.setTimeout(40_000);
  await page.goto('http://127.0.0.1:5179/?debug=1');
  await expect(page.locator('#game-shell')).toHaveAttribute('data-ready', 'true');
  const position = (x, y) => page.evaluate(({ x, y }) => window.__LETO_DEBUG__.positionPlayer(x, y), { x, y });
  await page.keyboard.press('i');
  await page.keyboard.press('e');
  await page.keyboard.press('i');
  for (const [section, x, y, facing] of [[0, 884, 790, 'up'], [1, 917, 758, 'down']]) {
    await position(x, y);
    await expect(page.locator('#interaction')).toContainText('Турник');
    await page.keyboard.press('e');
    await expect.poll(async () => (await fetchState(page)).playground).toMatchObject({ kind: 'pullups', section, facing, phase: 'hang' });
    expect((await fetchState(page)).playerTexture).toBe('hero-walk-empty');
    const grip = (await expectFixedPose(page)).hands;
    const hanging = (await fetchState(page)).player.y;
    for (let n = section === 0 ? 1 : 2; n <= (section === 0 ? 1 : 6); n += 1) {
      for (let press = 1; press <= n + 1; press += 1) {
        await page.keyboard.press('q');
        await expect.poll(async () => (await fetchState(page)).playground.targetHeight, { intervals: [30, 50] }).toBeCloseTo(press / (n + 1));
        if (press < n + 1) {
          await expect.poll(async () => (await fetchState(page)).playground.height).toBeCloseTo(press / (n + 1), 2);
          const lifted = await expectFixedPose(page);
          for (const [i, hand] of lifted.hands.entries()) {
            expect(hand.x).toBeCloseTo(grip[i].x, 5);
            expect(hand.y).toBeCloseTo(grip[i].y, 5);
          }
          expect((await fetchState(page)).player.y).toBeLessThan(hanging);
          expect((await fetchState(page)).playground.reps).toBe(n - 1);
        }
      }
      if (n < 6) await expect.poll(async () => (await fetchState(page)).playground.reps).toBe(n);
    }
    if (section === 1) {
      await expect(boySpeech(page)).toHaveText('больше не могу, руки устали');
      await expect.poll(async () => (await fetchState(page)).playground).toBeNull();
      expect((await fetchState(page)).pullupFatigue.reps).toBe(0);
      await expect(page.locator('#interaction')).toContainText('Турник');
      await page.keyboard.press('e');
      await expect(boySpeech(page)).toHaveText('мне надо еще немного отдохнуть...');
      expect((await fetchState(page)).playground).toBeNull();
    } else await page.keyboard.press('e');
    await expect.poll(async () => (await fetchState(page)).playground).toBeNull();
    expect((await fetchState(page)).playerTexture).toBe('hero-walk-stick');
    expect((await fetchState(page)).playerCollision).toBe(true);
  }
  await position(950, 790);
  await expect(page.locator('#interaction')).toContainText('Турник');
  await page.keyboard.press('e');
  await expect.poll(async () => (await fetchState(page)).playground?.phase).toBe('fail');
  await expect(boySpeech(page)).toHaveText('слишком высоко');
  expect((await fetchState(page)).playground).toBeNull();
});

test('arch climber keeps both arm lengths fixed, traverses rungs three to six and tires after twenty gameplay seconds', async ({ page }) => {
  test.setTimeout(40_000);
  await page.goto('http://127.0.0.1:5179/?debug=1');
  await expect(page.locator('#game-shell')).toHaveAttribute('data-ready', 'true');
  await page.evaluate(() => window.__LETO_DEBUG__.positionPlayer(1059, 776));
  await expect(page.locator('#interaction')).toContainText('Рукоход');
  await page.keyboard.press('e');
  await expect.poll(async () => (await fetchState(page)).playground).toMatchObject({ kind: 'arch', phase: 'hang', rung: 3 });
  await page.keyboard.down('ArrowLeft');
  await page.waitForTimeout(600);
  await page.keyboard.up('ArrowLeft');
  expect((await fetchState(page)).playground.rung).toBe(3);
  await page.keyboard.down('ArrowRight');
  await expect.poll(async () => (await fetchState(page)).playground.phase).toBe('move');
  const frames = await page.evaluate(async () => {
    const states = [];
    for (let i = 0; i < 35; i += 1) {
      await new Promise(requestAnimationFrame);
      states.push(window.__LETO_DEBUG__.snapshot());
    }
    return states;
  });
  for (const state of frames) {
    for (const arm of state.playground.arms) {
      expect(arm.upper).toBeCloseTo(ARM_SEGMENT, 5);
      expect(arm.lower).toBeCloseTo(ARM_SEGMENT, 5);
    }
  }
  expect(new Set(frames.map((state) => state.player.y)).size).toBeGreaterThan(4);
  await expect.poll(async () => (await fetchState(page)).playground.rung).toBe(6);
  await page.waitForTimeout(650);
  await page.keyboard.up('ArrowRight');
  expect((await fetchState(page)).playground.rung).toBe(6);
  await page.keyboard.down('ArrowLeft');
  await expect.poll(async () => (await fetchState(page)).playground.rung).toBe(3);
  await page.keyboard.up('ArrowLeft');
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await fetchState(page)).paused).toBe(true);
  const paused = (await fetchState(page)).playground.hangTime;
  await page.waitForTimeout(500);
  expect((await fetchState(page)).playground.hangTime).toBe(paused);
  await page.getByRole('button', {name: 'Вернуться в игру'}).click();
  await expect(boySpeech(page)).toHaveText('руки устали', { timeout: 25_000 });
  expect((await fetchState(page)).playground).toBeNull();
  expect((await fetchState(page)).playerCollision).toBe(true);
});

test('both slides support ladder, platform, seated descent and the three-step failed climb', async ({ page }) => {
  await page.goto('http://127.0.0.1:5179/?debug=1');
  await expect(page.locator('#game-shell')).toHaveAttribute('data-ready', 'true');
  const position = (x, y) => page.evaluate(({ x, y }) => window.__LETO_DEBUG__.positionPlayer(x, y), { x, y });
  for (const prop of yard.props.filter(({ kind }) => kind === 'slide')) {
    await position(prop.x - 33, prop.y + 11);
    await expect(page.locator('#interaction')).toContainText('Скатиться');
    await page.keyboard.press('e');
    for (const phase of ['climb', 'platform', 'seat', 'slide']) {
      await expect.poll(async () => (await fetchState(page)).playground?.phase, { intervals: [30, 50] }).toBe(phase);
      await expectFixedPose(page);
    }
    await expect.poll(async () => (await fetchState(page)).playground).toBeNull();
    expect((await fetchState(page)).player.x).toBe(prop.x + 38);
    await expect(page.locator('#interaction')).toContainText('Забежать');
    await page.keyboard.press('e');
    await expect.poll(async () => (await fetchState(page)).playground?.phase).toBe('attempt');
    await expect.poll(async () => (await fetchState(page)).playground).toMatchObject({ phase: 'slip', steps: 3 });
    await expect.poll(async () => (await fetchState(page)).playground).toBeNull();
    expect((await fetchState(page)).playerCollision).toBe(true);
  }
});

test('swing requires pumping, rotates in an oblique plane, and causes dizziness after five rotations', async ({ page }) => {
  test.setTimeout(70_000);
  await page.goto('http://127.0.0.1:5179/?debug=1');
  await expect(page.locator('#game-shell')).toHaveAttribute('data-ready', 'true');
  const position = (x, y) => page.evaluate(({ x, y }) => window.__LETO_DEBUG__.positionPlayer(x, y), { x, y });
  await position(956, 496);
  await expect(page.locator('#interaction')).toContainText('качели');
  await page.keyboard.press('e');
  await expect.poll(async () => (await fetchState(page)).playground).toMatchObject({ kind: 'swing', seat: 0, phase: 'ride' });
  await page.waitForTimeout(500);
  expect((await fetchState(page)).playground.angle).toBe(0);
  const restX = (await fetchState(page)).playground.seatPosition.x;
  let key = 'ArrowDown';
  await page.keyboard.down(key);
  await page.waitForTimeout(150);
  const deadline = Date.now() + 45_000;
  let maxAngle = 0;
  let minX = restX;
  let maxX = restX;
  let maxRotation = 0;
  let turns = 0;
  while (Date.now() < deadline && turns < 5) {
    const state = (await fetchState(page)).playground;
    if (!state) break;
    maxAngle = Math.max(maxAngle, Math.abs(state.angle));
    minX = Math.min(minX, state.seatPosition.x);
    maxX = Math.max(maxX, state.seatPosition.x);
    maxRotation = Math.max(maxRotation, Math.abs(state.poseRotation));
    turns = state.turns;
    const desired = state.velocity >= 0 ? 'ArrowDown' : 'ArrowUp';
    if (desired !== key) {
      await page.keyboard.up(key);
      await page.keyboard.down(desired);
      key = desired;
    }
    await page.waitForTimeout(45);
  }
  await page.keyboard.up(key);
  expect(maxAngle).toBeGreaterThan(2 * Math.PI);
  expect(maxX).toBeGreaterThan(restX + 15);
  expect(minX).toBeLessThan(restX - 15);
  expect(maxRotation).toBeGreaterThan(2.9);
  expect(turns).toBe(5);
  await expect(page.locator('#interaction')).toBeHidden();
  await expect.poll(async () => (await fetchState(page)).playground, { timeout: 12_000 }).toBeNull();
  expect((await fetchState(page)).playerCollision).toBe(true);
  await expect(boySpeech(page)).toHaveText('что-то меня укачало');
  expect((await fetchState(page)).dizzyRemaining).toBeGreaterThan(14_000);
  await position(1000, 350);
  await page.keyboard.down('ArrowRight');
  const swaying = await page.evaluate(async () => {
    const frames = [];
    const end = performance.now() + 1700;
    while (performance.now() < end) {
      await new Promise(requestAnimationFrame);
      const { camera, player } = window.__LETO_DEBUG__.snapshot();
      frames.push({ rotation: camera.rotation, y: player.y });
    }
    return frames;
  });
  await page.keyboard.up('ArrowRight');
  expect(Math.max(...swaying.map(({ y }) => y)) - Math.min(...swaying.map(({ y }) => y))).toBeGreaterThan(10);
  expect(Math.max(...swaying.map(({ rotation }) => rotation))).toBeGreaterThan(0.045);
  expect(Math.min(...swaying.map(({ rotation }) => rotation))).toBeLessThan(-0.045);
  await position(981, 496);
  await expect(page.locator('#interaction')).toContainText('качели');
  await page.keyboard.press('e');
  await expect.poll(async () => (await fetchState(page)).playground).toMatchObject({ seat: 1, phase: 'ride' });
  await page.keyboard.press('e');
  await expect.poll(async () => (await fetchState(page)).playground).toBeNull();
  await expect.poll(async () => (await fetchState(page)).dizzyRemaining, { timeout: 16_000 }).toBe(0);
  expect((await fetchState(page)).camera.rotation).toBe(0);
});

test('carousel follows the nearest seat and causes dizziness only after reaching motion lines', async ({ page }) => {
  test.setTimeout(40_000);
  await page.goto('http://127.0.0.1:5179/?debug=1');
  await expect(page.locator('#game-shell')).toHaveAttribute('data-ready', 'true');
  await page.evaluate(() => window.__LETO_DEBUG__.positionPlayer(933, 634));
  await expect(page.locator('#interaction')).toContainText('карусель');
  await page.keyboard.press('e');
  await expect.poll(async () => (await fetchState(page)).playground).toMatchObject({ kind: 'carousel', id: 'carousel-one', seat: 0, phase: 'ride' });
  const stationary = (await fetchState(page)).player;
  await page.keyboard.down('q');
  await page.waitForTimeout(400);
  await page.keyboard.up('q');
  const moving = await fetchState(page);
  expect(moving.playground.presses).toBe(1);
  expect(moving.player).not.toEqual(stationary);
  expect(moving.player).toEqual(moving.playground.seatPosition);
  let passedOldThreshold = false;
  for (let i = 0; i < 100; i += 1) {
    await page.keyboard.press('q');
    await page.waitForTimeout(40);
    const state = (await fetchState(page)).playground;
    if (state.speed >= 4.2 && state.speed < 8.4) {
      expect(state.motionLines).toBe(false);
      passedOldThreshold = true;
    }
    if (state.motionLines) break;
  }
  expect(passedOldThreshold).toBe(true);
  const fast = await fetchState(page);
  expect(fast.playground.motionLines).toBe(true);
  expect(fast.playground.speed).toBeGreaterThanOrEqual(8.4);
  expect(fast.player).toEqual(fast.playground.seatPosition);
  await page.waitForTimeout(5000);
  expect((await fetchState(page)).playground.motionLines).toBe(false);
  expect((await fetchState(page)).playground.speed).toBeGreaterThan(0);
  await page.keyboard.press('e');
  await expect(page.locator('#interaction')).toBeHidden();
  await expect.poll(async () => (await fetchState(page)).playground, {timeout: 10_000}).toBeNull();
  expect((await fetchState(page)).playerCollision).toBe(true);
  await expect(boySpeech(page)).toHaveText('что-то меня укачало');
  expect((await fetchState(page)).dizzyRemaining).toBeGreaterThan(14_000);
  await expect.poll(async () => Math.abs((await fetchState(page)).camera.rotation)).toBeGreaterThan(0.02);
  await page.evaluate(() => window.__LETO_DEBUG__.positionPlayer(1599, 1085));
  await expect(page.locator('#interaction')).toContainText('карусель');
  await page.keyboard.press('e');
  await expect.poll(async () => (await fetchState(page)).playground).toMatchObject({ id: 'carousel-two', phase: 'ride' });
  expect((await fetchState(page)).player).toEqual((await fetchState(page)).playground.seatPosition);
  const beforeSlowExit = (await fetchState(page)).dizzyRemaining;
  await page.keyboard.press('e');
  await expect.poll(async () => (await fetchState(page)).playground).toBeNull();
  expect((await fetchState(page)).dizzyRemaining).toBeLessThan(beforeSlowExit);
});

test('the globe can be climbed around either side to its top with constant arm lengths', async ({ page }) => {
  await page.goto('http://127.0.0.1:5179/?debug=1');
  await expect(page.locator('#game-shell')).toHaveAttribute('data-ready', 'true');
  await page.keyboard.press('i');
  await page.keyboard.press('e');
  await page.keyboard.press('i');
  for (const side of [-1, 1]) {
    const start = { x: 1430 + side * 22, y: 771 };
    await positionPlayer(page, start.x, start.y);
    await expect(page.locator('#interaction')).toContainText('Лазалка-шар');
    await page.keyboard.press('e');
    await expect.poll(async () => (await fetchState(page)).playground).toMatchObject({ kind: 'globe', phase: 'climb', side });
    const bottom = (await fetchState(page)).player;
    await page.keyboard.down('ArrowUp');
    await expect.poll(async () => (await fetchState(page)).playground.progress, { intervals: [30, 50] }).toBeGreaterThan(0.3);
    const middle = await fetchState(page);
    expect(Math.abs(middle.player.x - 1430)).toBeGreaterThan(Math.abs(bottom.x - 1430));
    for (const arm of middle.playground.arms) {
      expect(arm.upper).toBeCloseTo(ARM_SEGMENT);
      expect(arm.lower).toBeCloseTo(ARM_SEGMENT);
    }
    await expect.poll(async () => (await fetchState(page)).playground.progress).toBe(1);
    await page.keyboard.up('ArrowUp');
    const top = await fetchState(page);
    expect(top.player.x).toBeCloseTo(1430);
    expect(top.player.y).toBeCloseTo(682);
    expect(top.playerTexture).toBe('hero-walk-empty');
    await page.keyboard.press('e');
    await expect.poll(async () => (await fetchState(page)).playground, { timeout: 6000 }).toBeNull();
    expect((await fetchState(page)).player).toEqual(start);
    expect((await fetchState(page)).playerTexture).toBe('hero-walk-stick');
  }
});

test('ladder climber accepts front entry, traverses the bar, slides down the poles and animates the rings', async ({ page }) => {
  await page.goto('http://127.0.0.1:5179/?debug=1');
  await expect(page.locator('#game-shell')).toHaveAttribute('data-ready', 'true');
  await page.keyboard.press('i');
  await page.keyboard.press('e');
  await page.keyboard.press('i');
  await positionPlayer(page, 1193, 610);
  await expect(page.locator('#interaction')).toBeHidden();
  await page.keyboard.press('e');
  await page.waitForTimeout(150);
  expect((await fetchState(page)).playground).toBeNull();
  await positionPlayer(page, 1193, 642);
  await expect(page.locator('#interaction')).toContainText('Лестница');
  await page.keyboard.press('e');
  await expect.poll(async () => (await fetchState(page)).playground?.phase).toBe('ladder');
  await expectFixedPose(page);
  await page.keyboard.down('w');
  await expect.poll(async () => (await fetchState(page)).playground?.phase).toBe('bar');
  await page.keyboard.up('w');
  await page.keyboard.down('d');
  await expect.poll(async () => (await fetchState(page)).playground?.phase, { intervals: [30, 50] }).toBe('slide');
  await page.keyboard.up('d');
  await expect.poll(async () => (await fetchState(page)).playground).toBeNull();
  expect((await fetchState(page)).player).toEqual({ x: 1254, y: 641 });
  expect((await fetchState(page)).playerTexture).toBe('hero-walk-stick');
  await positionPlayer(page, 1225, 642);
  await expect(page.locator('#interaction')).toContainText('кольцам');
  await page.keyboard.press('e');
  await expect.poll(async () => (await fetchState(page)).playground?.phase).toBe('rings');
  await expectFixedPose(page);
  const start = (await fetchState(page)).player;
  await expect.poll(async () => (await fetchState(page)).player).not.toEqual(start);
  expect((await fetchState(page)).playerTexture).toBe('hero-walk-empty');
  await page.keyboard.press('e');
  await expect.poll(async () => (await fetchState(page)).playground).toBeNull();
  expect((await fetchState(page)).player).toEqual({ x: 1225, y: 642 });
  expect((await fetchState(page)).playerTexture).toBe('hero-walk-stick');
});

test('both tyre rows accept entry at their ends and support balancing with or without the stick', async ({ page }) => {
  await page.goto('http://127.0.0.1:5179/?debug=1');
  await expect(page.locator('#game-shell')).toHaveAttribute('data-ready', 'true');
  await positionPlayer(page, 1057, 431);
  await expect(page.locator('#interaction')).toBeHidden();
  for (const [id, x, y, side, key, stick] of [['tyres-one', 1057, 420, -1, 'd', false], ['tyres-two', 1277, 935, 1, 'ArrowLeft', true]]) {
    if (stick) {
      await page.keyboard.press('i');
      await page.keyboard.press('e');
      await page.keyboard.press('i');
    }
    await positionPlayer(page, x + side * 48, y + 8);
    await expect(page.locator('#interaction')).toContainText('шины');
    await page.keyboard.press('e');
    await expect.poll(async () => (await fetchState(page)).playground).toMatchObject({ kind: 'tyres', id, phase: 'walk', stick });
    await page.keyboard.down(key);
    await expect.poll(async () => Math.abs((await fetchState(page)).playground?.x ?? 32)).toBeLessThan(15);
    for (const arm of (await fetchState(page)).playground.arms) {
      expect(arm.upper).toBeCloseTo(ARM_SEGMENT);
      expect(arm.lower).toBeCloseTo(ARM_SEGMENT);
    }
    await expectFixedPose(page);
    await expect.poll(async () => (await fetchState(page)).playground).toBeNull();
    await page.keyboard.up(key);
    expect((await fetchState(page)).player).toEqual({ x: x - side * 48, y: y + 8 });
    expect((await fetchState(page)).playerTexture).toBe(stick ? 'hero-walk-stick' : 'hero-walk-empty');
  }
});

test('both sandboxes allow digging and making sand pies near the scoop, then return to the approach', async ({ page }) => {
  await page.goto('http://127.0.0.1:5179/?debug=1');
  await expect(page.locator('#game-shell')).toHaveAttribute('data-ready', 'true');
  expect(yard.props.filter((prop) => prop.kind === 'sandbox').map((prop) => prop.texture)).toEqual(['sand', 'sand']);
  for (const [id, x, y] of [['sandbox-one', 1109, 625], ['sandbox-two', 1434, 630]]) {
    await positionPlayer(page, x, y);
    await expect(page.locator('#interaction')).toContainText('песочнице');
    await page.keyboard.press('e');
    await expect.poll(async () => (await fetchState(page)).playground).toMatchObject({ kind: 'sandbox', id, phase: 'play' });
    await expectFixedPose(page);
    await page.keyboard.down('ArrowRight');
    await expect.poll(async () => (await fetchState(page)).playground.patties).toBeGreaterThan(0);
    await page.keyboard.up('ArrowRight');
    expect((await fetchState(page)).playground.phase).toBe('play');
    await page.keyboard.press('e');
    await expect.poll(async () => (await fetchState(page)).playground).toBeNull();
    expect((await fetchState(page)).player).toEqual({ x, y });
    expect((await fetchState(page)).playerCollision).toBe(true);
  }
});

test('hopscotch completes every landing, turns on ten, ignores movement and exit input, and retains the stick', async ({ page }) => {
  await page.goto('http://127.0.0.1:5179/?debug=1');
  await expect(page.locator('#game-shell')).toHaveAttribute('data-ready', 'true');
  const { x, y } = yard.asphaltDetails.chalk;
  for (const stick of [false, true]) {
    if (stick) {
      await page.keyboard.press('i');
      await page.keyboard.press('e');
      await page.keyboard.press('i');
    }
    await positionPlayer(page, x, y + 18);
    await expect(page.locator('#interaction')).toHaveText('E · Классики');
    await page.keyboard.press('e');
    await expect.poll(async () => (await fetchState(page)).playground?.kind).toBe('hopscotch');
    const landings = page.evaluate(async () => {
      const seen = new Map();
      while (true) {
        const state = window.__LETO_DEBUG__.snapshot().playground;
        if (!state) return [...seen.values()];
        if (state.landed) seen.set(state.jump, { numbers: state.numbers, facing: state.facing, support: state.support, stick: state.stick });
        await new Promise(requestAnimationFrame);
      }
    });
    await page.keyboard.press('e');
    await page.keyboard.down('ArrowLeft');
    await page.waitForTimeout(500);
    await page.keyboard.up('ArrowLeft');
    const frames = await landings;
    expect(frames.map((frame) => frame.numbers)).toEqual([[1], [2, 3], [4], [5, 6], [7], [8, 9], [10], [10], [8, 9], [7], [5, 6], [4], [2, 3], [1], []]);
    expect(frames.map((frame) => frame.support)).toEqual(['right', 'both', 'left', 'both', 'right', 'both', 'left', 'right', 'both', 'left', 'both', 'right', 'both', 'right', 'both']);
    expect(frames.slice(0, 7).every((frame) => frame.facing === 'up' && frame.stick === stick)).toBe(true);
    expect(frames.slice(7).every((frame) => frame.facing === 'down' && frame.stick === stick)).toBe(true);
    expect((await fetchState(page)).player).toEqual({ x, y: y + 18 });
    expect((await fetchState(page)).playerTexture).toBe(stick ? 'hero-walk-stick' : 'hero-walk-empty');
  }
});

test('five yard cats have different animated poses and each accepts three strokes before restoring the hero', async ({ page }) => {
  test.setTimeout(45_000);
  await page.goto('http://127.0.0.1:5179/?debug=1');
  await expect(page.locator('#game-shell')).toHaveAttribute('data-ready', 'true');
  const cats = (await fetchState(page)).cats;
  expect(cats).toHaveLength(5);
  expect(new Set(cats.map(({ coat }) => coat)).size).toBe(5);
  expect(new Set(cats.map(({ pose }) => pose)).size).toBe(5);
  await expect.poll(async () => (await fetchState(page)).cats.every((cat, i) => cat.frame !== cats[i].frame)).toBe(true);
  await page.keyboard.press('i');
  await page.keyboard.press('e');
  await page.keyboard.press('i');
  for (const cat of cats) {
    const start = { x: cat.x, y: cat.y + 16 };
    await positionPlayer(page, start.x, start.y);
    await expect(page.locator('#interaction')).toHaveText('E · Погладить котика');
    await page.keyboard.press('e');
    await expect.poll(async () => (await fetchState(page)).playground).toMatchObject({ kind: 'cat-pet', id: cat.id, phase: 'pet', strokes: 0 });
    await expectFixedPose(page);
    const petting = await fetchState(page);
    expect(petting.cats.filter(({ petting }) => petting).map(({ id }) => id)).toEqual([cat.id]);
    expect(petting.playerTexture).toBe('hero-walk-empty');
    await page.keyboard.press('e');
    for (const strokes of [1, 2, 3]) {
      await expect.poll(async () => (await fetchState(page)).playground?.strokes, { intervals: [30, 50] }).toBe(strokes);
    }
    await expect.poll(async () => (await fetchState(page)).playground).toBeNull();
    const done = await fetchState(page);
    expect(done.player).toEqual(start);
    expect(done.playerTexture).toBe('hero-walk-stick');
    expect(done.playerCollision).toBe(true);
    expect(done.cats.every(({ petting }) => !petting)).toBe(true);
    expect(done.cats.map(({ id, x, y, pose, coat }) => ({ id, x, y, pose, coat }))).toEqual(cats.map(({ id, x, y, pose, coat }) => ({ id, x, y, pose, coat })));
  }
});
