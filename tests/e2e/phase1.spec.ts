import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

type GameHook = {
  screen: () => string;
  speed: () => number;
  gear: () => number;
  rpm: () => number;
  surface: () => string;
  camera: () => string;
  timer: () => number;
  fps: () => number;
  rendererKind: () => string;
  errors: () => string[];
  pause: () => void;
  resume: () => void;
  restart: () => void;
};

async function callGame<T>(page: Page, fn: keyof GameHook): Promise<T> {
  return page.evaluate((name: string) => (window as unknown as { __game: Record<string, () => unknown> }).__game[name](), fn) as Promise<T>;
}

async function waitHook(page: Page): Promise<void> {
  await page.waitForFunction(() => (window as unknown as { __game?: unknown }).__game !== undefined, null, { timeout: 15_000 });
}

test('phase 1: rest, keyboard drive, brake, camera cycle', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
  page.on('pageerror', (err) => errors.push(err.message));

  await page.goto('/Rally2X/');
  await expect(page.locator('#menu')).toBeVisible({ timeout: 15_000 });
  await page.click('#btn-free-roam');
  await expect(page.locator('#hud')).toBeVisible();
  await waitHook(page);

  expect(await callGame<number>(page, 'speed')).toBeLessThan(1);

  await page.keyboard.down('ArrowUp');
  await page.waitForTimeout(1500);
  const drivingSpeed = await callGame<number>(page, 'speed');
  expect(drivingSpeed).toBeGreaterThan(1);
  expect(await callGame<number>(page, 'rpm')).toBeGreaterThan(0);

  await page.keyboard.up('ArrowUp');
  await page.keyboard.down('ArrowDown');
  await page.waitForTimeout(800);
  expect(await callGame<number>(page, 'speed')).toBeLessThan(drivingSpeed);
  await page.keyboard.up('ArrowDown');

  expect(await callGame<string>(page, 'camera')).toBe('chase');
  await page.keyboard.press('KeyC');
  await page.waitForTimeout(300);
  expect(await callGame<string>(page, 'camera')).toBe('hood');
  await page.keyboard.press('KeyC');
  await page.waitForTimeout(300);
  expect(await callGame<string>(page, 'camera')).toBe('cockpit');
  await page.keyboard.press('KeyC');
  await page.waitForTimeout(300);
  expect(await callGame<string>(page, 'camera')).toBe('chase');

  await page.keyboard.press('Escape');
  await expect(page.locator('#pause')).toBeVisible();
  await page.click('#btn-resume');
  await expect(page.locator('#hud')).toBeVisible();

  expect(errors).toEqual([]);
});

test('phase 1: stubbed gamepad drives the car', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
  page.on('pageerror', (err) => errors.push(err.message));

  await page.addInitScript(() => {
    const buttons = Array(10).fill({ pressed: false });
    buttons[7] = { pressed: true }; // throttle pad button
    Object.defineProperty(navigator, 'getGamepads', {
      value: () => [{ id: 'stub', buttons, axes: [0, 0] }],
      configurable: true,
    });
  });

  await page.goto('/Rally2X/');
  await expect(page.locator('#menu')).toBeVisible({ timeout: 15_000 });
  await page.click('#btn-free-roam');
  await waitHook(page);
  await page.waitForTimeout(1500);
  expect(await callGame<number>(page, 'speed')).toBeGreaterThan(1);
  expect(errors).toEqual([]);
});

test('phase 1: WebGL2 fallback drives the car', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
  page.on('pageerror', (err) => errors.push(err.message));

  await page.goto('/Rally2X/?force-webgl2');
  await expect(page.locator('#menu')).toBeVisible({ timeout: 15_000 });
  await page.click('#btn-free-roam');
  await waitHook(page);
  expect(await callGame<string>(page, 'rendererKind')).toBe('webgl2');
  await page.keyboard.down('ArrowUp');
  await page.waitForTimeout(1500);
  expect(await callGame<number>(page, 'speed')).toBeGreaterThan(1);
  await page.keyboard.up('ArrowUp');
  expect(errors).toEqual([]);
});
