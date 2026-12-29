import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  use: { baseURL: 'http://localhost:4173/Rally2X' },
  webServer: {
    command: 'bun run build:test && bun run preview',
    url: 'http://localhost:4173/Rally2X/',
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
