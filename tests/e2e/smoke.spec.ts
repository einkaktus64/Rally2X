import { expect, test } from '@playwright/test';

test('smoke: menu loads, free roam renders, keyboard drive, pause', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
  page.on('pageerror', (err) => errors.push(err.message));

  await page.goto('/Rally2X/');
  await expect(page.locator('#menu')).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('#load-error')).toHaveText('');

  await page.click('#btn-free-roam');
  await expect(page.locator('#hud')).toBeVisible();

  await page.waitForFunction(() => (window as unknown as { __game?: unknown }).__game !== undefined, null, { timeout: 15_000 });
  const kind = await page.evaluate(() => (window as unknown as { __game: { rendererKind: () => string } }).__game.rendererKind());
  expect(kind).toBe('webgpu');

  const speedBefore = await page.evaluate(() => (window as unknown as { __game: { speed: () => number } }).__game.speed());
  await page.keyboard.down('ArrowUp');
  await page.waitForTimeout(1200);
  await page.keyboard.up('ArrowUp');
  const speedAfter = await page.evaluate(() => (window as unknown as { __game: { speed: () => number } }).__game.speed());
  expect(speedAfter).toBeGreaterThan(speedBefore);

  await page.click('#btn-pause');
  await expect(page.locator('#pause')).toBeVisible();
  await page.click('#btn-resume');
  await expect(page.locator('#hud')).toBeVisible();

  await page.click('#btn-pause');
  await page.click('#btn-quit');
  await expect(page.locator('#menu')).toBeVisible();

  expect(errors).toEqual([]);
});
