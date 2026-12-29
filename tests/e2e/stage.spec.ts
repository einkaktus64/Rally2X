import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

async function callGame<T>(page: Page, fn: string): Promise<T> {
  return page.evaluate((name: string) => (window as unknown as { __game: Record<string, () => unknown> }).__game[name]() as unknown, fn) as Promise<T>;
}
async function waitHook(page: Page): Promise<void> {
  await page.waitForFunction(() => (window as unknown as { __game?: unknown }).__game !== undefined, null, { timeout: 15_000 });
}

test('stage: countdown, drive, checkpoints to results', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
  page.on('pageerror', (err) => errors.push(err.message));

  await page.goto('/Rally2X/');
  await expect(page.locator('#menu')).toBeVisible({ timeout: 15_000 });
  await page.click('#btn-stage');
  await expect(page.locator('#hud')).toBeVisible();
  await waitHook(page);
  expect(await callGame<string>(page, 'stage')).toBe('stage');
  expect(await callGame<string>(page, 'stagePhase')).toBe('countdown');

  // Countdown ends, then drive with keyboard.
  await page.waitForFunction(() => (window as unknown as { __game: { stagePhase: () => string } }).__game.stagePhase() === 'running', null, { timeout: 10_000 });
  await page.keyboard.down('ArrowUp');
  await page.waitForTimeout(1200);
  expect(await callGame<number>(page, 'speed')).toBeGreaterThan(1);
  await page.keyboard.up('ArrowUp');

  // Teleport through each checkpoint; the last one finishes the stage.
  for (let i = 0; i < 7; i++) {
    await callGame<void>(page, 'teleportNextCheckpoint');
    await page.waitForTimeout(400);
  }
  await expect(page.locator('#results')).toBeVisible({ timeout: 10_000 });
  expect(await callGame<string>(page, 'stagePhase')).toBe('finished');
  expect(await callGame<number>(page, 'finalTime')).toBeGreaterThan(0);

  // Restart from results.
  await page.click('#btn-results-restart');
  await expect(page.locator('#hud')).toBeVisible();
  expect(await callGame<string>(page, 'stage')).toBe('stage');

  expect(errors).toEqual([]);
});

test('stage: best time and ghost persist after reload', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
  page.on('pageerror', (err) => errors.push(err.message));

  await page.goto('/Rally2X/');
  await expect(page.locator('#menu')).toBeVisible({ timeout: 15_000 });
  await page.click('#btn-stage');
  await waitHook(page);
  await page.waitForFunction(() => (window as unknown as { __game: { stagePhase: () => string } }).__game.stagePhase() === 'running', null, { timeout: 10_000 });
  for (let i = 0; i < 7; i++) {
    await callGame<void>(page, 'teleportNextCheckpoint');
    await page.waitForTimeout(400);
  }
  await expect(page.locator('#results')).toBeVisible({ timeout: 10_000 });
  await page.waitForTimeout(1000); // let the IndexedDB save complete

  await page.goto('/Rally2X/');
  await expect(page.locator('#menu')).toBeVisible({ timeout: 15_000 });
  await page.click('#btn-stage');
  await waitHook(page);
  expect(await callGame<number>(page, 'ghostCount')).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});
