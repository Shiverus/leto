import { expect, test } from '@playwright/test';

const fetchState = (page) => page.evaluate(() => window.__LETO_DEBUG__.snapshot());

async function loadYard(page) {
  await page.goto('http://127.0.0.1:5179/?debug=1');
  await expect(page.locator('#game-shell')).toHaveAttribute('data-ready', 'true');
}

const positionPlayer = (page, x, y) => page.evaluate(([x, y]) => window.__LETO_DEBUG__.positionPlayer(x, y), [x, y]);
const openPosition = (page, fen) => page.evaluate((fen) => window.__LETO_DEBUG__.openChess(fen), fen);
const cell = (dialog, square) => dialog.locator(`[data-square="${square}"]`);

test('talks from either side, plays from the south and accepts only legal taps and drags', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await loadYard(page);
  const prompt = page.locator('#interaction');
  const dialog = page.getByRole('dialog', { name: 'Партия в шахматы' });
  const status = dialog.getByRole('status');
  await positionPlayer(page, 1536, 426);
  await expect(prompt).toBeHidden();
  for (const [x, line] of [[1491, 'Садись напротив'], [1581, 'Белые твои']]) {
    await positionPlayer(page, x, 450);
    await expect(prompt).toHaveText('E · Поговорить');
    await page.keyboard.press('e');
    await expect(page.locator('#world-message')).toContainText(line);
    await expect(dialog).toBeHidden();
  }

  await positionPlayer(page, 1536, 515);
  await page.keyboard.down('ArrowUp');
  await expect.poll(async () => (await fetchState(page)).player.y).toBeLessThan(505);
  await page.keyboard.up('ArrowUp');
  await expect(prompt).toHaveText('E · Сыграть в шахматы');
  await page.keyboard.press('e');
  await expect(dialog).toBeVisible();
  await expect(status).toHaveText('Ваш ход');
  const paused = await fetchState(page);
  expect(paused.paused).toBe(true);
  await page.keyboard.press('i');
  await page.keyboard.press('ArrowUp');
  expect((await fetchState(page)).player).toEqual(paused.player);
  const footprint = await page.locator('.chess-board').evaluate((board) => {
    const { width, height } = board.getBoundingClientRect();
    return width * height / (innerWidth * innerHeight);
  });
  expect(footprint).toBeGreaterThan(0.85);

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

test('shows a win and a loss for two seconds, then resumes the yard with a dialogue', async ({ page }) => {
  await loadYard(page);
  await positionPlayer(page, 1536, 502);
  const dialog = page.getByRole('dialog', { name: 'Партия в шахматы' });
  const banner = dialog.getByRole('alert');
  const message = page.locator('#world-message');

  await openPosition(page, '7k/5Q2/6K1/8/8/8/8/8 w - - 0 1');
  await cell(dialog, 'f7').click();
  await cell(dialog, 'g7').click();
  await expect(banner).toHaveText('ВЫ ВЫИГРАЛИ');
  await page.waitForTimeout(1000);
  await expect(banner).toBeVisible();
  await expect(dialog).toBeHidden({ timeout: 1700 });
  await expect(message).toContainText('Ловко ты меня обыграл');
  expect((await fetchState(page)).paused).toBe(false);

  await openPosition(page, '8/8/8/8/8/6k1/5q2/7K b - - 0 1');
  await expect(banner).toHaveText('ВЫ ПРОИГРАЛИ');
  await page.waitForTimeout(1000);
  await expect(banner).toBeVisible();
  await expect(dialog).toBeHidden({ timeout: 1700 });
  await expect(message).toContainText('в другой раз отыграешься');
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
