import { expect, test } from '@playwright/test';

const fetchState = (page) => page.evaluate(() => window.__LETO_DEBUG__.snapshot());

async function loadYard(page) {
  await page.goto('http://127.0.0.1:5179/?debug=1');
  await expect(page.locator('#game-shell')).toHaveAttribute('data-ready', 'true');
}

const positionPlayer = (page, x, y) => page.evaluate(([x, y]) => window.__LETO_DEBUG__.positionPlayer(x, y), [x, y]);
const openPosition = (page, fen) => page.evaluate((fen) => window.__LETO_DEBUG__.openChess(fen), fen);
const cell = (dialog, square) => dialog.locator(`[data-square="${square}"]`);

async function expectSpeech(container, speaker, name, phrase) {
  const line = container.locator(`[data-speaker="${speaker}"]`);
  await expect(line.locator('.dialogue-name')).toHaveText(name);
  await expect(line.locator('.dialogue-phrase')).toContainText(phrase);
  await expect.poll(() => line.locator('img').evaluate((img) => img.naturalWidth)).toBe(64);
}

test('the seated chess player breathes and blinks in the yard', async ({ page }) => {
  await loadYard(page);
  await positionPlayer(page, 1491, 450);
  const frames = await page.evaluate(async () => {
    const seen = new Set();
    const until = performance.now() + 4750;
    while (performance.now() < until) {
      await new Promise(requestAnimationFrame);
      seen.add(Number(window.__LETO_DEBUG__.snapshot().chessPlayerFrame));
    }
    return [...seen];
  });
  expect(frames).toEqual(expect.arrayContaining([0, 1]));
  expect(frames.some((frame) => frame >= 2)).toBe(true);
});

test('talks from either side, plays from the south and accepts only legal taps and drags', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await loadYard(page);
  const prompt = page.locator('#interaction');
  const dialog = page.getByRole('dialog', { name: 'Партия в шахматы' });
  const status = dialog.getByRole('status');
  const message = page.locator('#world-message');
  const next = page.locator('#world-dialogue [data-dialogue-next]');
  await positionPlayer(page, 1536, 426);
  await expect(prompt).toBeHidden();
  for (const [x, line] of [[1491, 'Садись напротив'], [1581, 'Белые твои']]) {
    await positionPlayer(page, x, 450);
    await expect(prompt).toHaveText('E · Поговорить');
    await page.keyboard.press('e');
    await expectSpeech(message, 'chess', 'Шахматист', line);
    await expect(next).toHaveText('E · Дальше');
    await page.keyboard.press('e');
    await expectSpeech(message, 'boy', 'Мальчик', 'Спасибо, буду знать!');
    await expect(next).toHaveText('E · Закрыть');
    await page.keyboard.press('e');
    await expect(message).toBeHidden();
    await expect(dialog).toBeHidden();
  }

  await positionPlayer(page, 1536, 515);
  await page.keyboard.down('ArrowUp');
  await expect.poll(async () => (await fetchState(page)).player.y).toBeLessThan(505);
  await page.keyboard.up('ArrowUp');
  await expect(prompt).toHaveText('E · Сыграть в шахматы');
  await page.evaluate(() => { Math.random = () => 0.1; });
  await page.keyboard.press('e');
  await expect(dialog).toBeVisible();
  await expect(status).toHaveText('Ваш ход');
  const paused = await fetchState(page);
  expect(paused.paused).toBe(true);
  await page.keyboard.press('i');
  await page.keyboard.press('ArrowUp');
  expect((await fetchState(page)).player).toEqual(paused.player);
  const footprint = await page.locator('.chess-board').evaluate((board) => {
    const transform = new DOMMatrix(getComputedStyle(board).transform);
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => {
      return transform.transformPoint(new DOMPoint(x * board.offsetWidth / 2, y * board.offsetHeight / 2));
    });
    const twiceArea = corners.reduce((area, point, index) => {
      const next = corners[(index + 1) % corners.length];
      return area + (point.x * next.y - point.y * next.x) / (point.w * next.w);
    }, 0);
    return Math.abs(twiceArea) / (2 * innerWidth * innerHeight);
  });
  expect(footprint).toBeGreaterThan(0.78);
  expect(footprint).toBeLessThan(0.82);

  await cell(dialog, 'e2').click();
  await expect(cell(dialog, 'e4')).toHaveAttribute('data-legal', '');
  await cell(dialog, 'e5').click();
  await expect(status).toHaveText('Этот ход недоступен');
  await expect(cell(dialog, 'e2')).toHaveAccessibleName('e2, пешка (белые)');
  await cell(dialog, 'e4').click();
  await expect(cell(dialog, 'e4')).toHaveAccessibleName('e4, пешка (белые)');
  await expect(status).toContainText('Ваш ход');
  await expect(dialog.locator('[data-last]')).toHaveCount(2);

  const from = await cell(dialog, 'g1').boundingBox();
  const to = await cell(dialog, 'f3').boundingBox();
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 10 });
  await expect(dialog.locator('#chess-drag')).toBeVisible();
  await page.mouse.up();
  await expect(cell(dialog, 'f3')).toHaveAccessibleName('f3, конь (белые)');
  await expect(cell(dialog, 'g1')).toHaveAccessibleName('g1');
  await expectSpeech(dialog.locator('#chess-speech'), 'chess', 'Шахматист', 'Так, посмотрим');
  await expect(dialog.locator('#chess-speech')).toBeHidden({ timeout: 4500 });
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  expect((await fetchState(page)).paused).toBe(false);
  await page.keyboard.press('e');
  await expect(dialog).toBeVisible();
  await expect(cell(dialog, 'g1')).toHaveAccessibleName('g1, конь (белые)');
  await page.waitForTimeout(650);
  await expect(status).toHaveText('Ваш ход');
  await dialog.getByRole('button', { name: 'Выйти' }).click();

  await openPosition(page, '4r2k/8/8/8/8/8/4R3/4K3 w - - 0 1');
  await cell(dialog, 'e2').click();
  await expect(cell(dialog, 'e3')).toHaveAttribute('data-legal', '');
  await cell(dialog, 'd2').click();
  await expect(status).toHaveText('Этот ход недоступен');
  await expect(cell(dialog, 'e2')).toHaveAccessibleName('e2, ладья (белые)');
  expect(errors).toEqual([]);
});

test('shows the chess result and advances the yard dialogue only once per E press', async ({ page }) => {
  await loadYard(page);
  await positionPlayer(page, 1536, 502);
  const dialog = page.getByRole('dialog', { name: 'Партия в шахматы' });
  const banner = dialog.getByRole('alert');
  const message = page.locator('#world-message');
  const next = page.locator('#world-dialogue [data-dialogue-next]');
  const prompt = page.locator('#interaction');

  await openPosition(page, '7k/5Q2/6K1/8/8/8/8/8 w - - 0 1');
  await cell(dialog, 'f7').click();
  await cell(dialog, 'g7').click();
  await expect(banner).toHaveText('ВЫ ВЫИГРАЛИ');
  await page.waitForTimeout(1000);
  await expect(banner).toBeVisible();
  await expect(dialog).toBeHidden({ timeout: 1700 });
  await expectSpeech(message, 'chess', 'Шахматист', 'Ловко ты меня обыграл');
  await expect(message.locator('.dialogue-line')).toHaveCount(1);
  await expect(next).toHaveText('E · Дальше');
  await expect(prompt).toBeHidden();
  await page.waitForTimeout(3700);
  await expectSpeech(message, 'chess', 'Шахматист', 'Ловко ты меня обыграл');
  await page.keyboard.press('Escape');
  await expect(message).toBeHidden();
  await expect(next).toBeHidden();
  await page.getByRole('button', { name: 'Вернуться в игру' }).click();
  await expect(next).toBeVisible();
  await expectSpeech(message, 'chess', 'Шахматист', 'Ловко ты меня обыграл');

  await page.keyboard.down('e');
  await expectSpeech(message, 'boy', 'Мальчик', 'Спасибо за партию');
  await expect(next).toHaveText('E · Закрыть');
  await page.keyboard.down('e');
  await expectSpeech(message, 'boy', 'Мальчик', 'Спасибо за партию');
  await page.keyboard.up('e');
  await page.keyboard.press('e');
  await expect(message).toBeHidden();
  await expect(prompt).toHaveText('E · Сыграть в шахматы');
  await expect(dialog).toBeHidden();
  expect((await fetchState(page)).paused).toBe(false);

  await openPosition(page, '8/8/8/8/8/6k1/5q2/7K b - - 0 1');
  await expect(banner).toHaveText('ВЫ ПРОИГРАЛИ');
  await page.waitForTimeout(1000);
  await expect(banner).toBeVisible();
  await expect(dialog).toBeHidden({ timeout: 1700 });
  await expectSpeech(message, 'chess', 'Шахматист', 'в другой раз отыграешься');
  await next.click();
  await expectSpeech(message, 'boy', 'Мальчик', 'Спасибо за партию');
  await next.click();
  await expect(message).toBeHidden();
  expect((await fetchState(page)).paused).toBe(false);
});

test.describe('touch board', () => {
  test.use({ viewport: { width: 390, height: 720 }, hasTouch: true, isMobile: true });

  test('taps a promotion and chooses a piece', async ({ page }) => {
    await loadYard(page);
    await openPosition(page, '8/P7/6k1/8/8/8/8/7K w - - 0 1');
    const dialog = page.getByRole('dialog', { name: 'Партия в шахматы' });
    await cell(dialog, 'a7').tap();
    await cell(dialog, 'a8').tap();
    await dialog.getByRole('button', { name: 'Ладья' }).tap();
    await expect(cell(dialog, 'a8')).toHaveAccessibleName('a8, ладья (белые)');
    await dialog.getByRole('button', { name: 'Выйти' }).tap();
    await expect(dialog).toBeHidden();
  });
});
