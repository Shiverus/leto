import { defineConfig } from '@playwright/test';

const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE;

export default defineConfig({
  testDir: './tests',
  testMatch: '*.spec.js',
  workers: 1,
  timeout: 25_000,
  use: {
    browserName: 'chromium',
    viewport: { width: 1100, height: 760 },
    launchOptions: executablePath ? { executablePath } : {},
    screenshot: 'only-on-failure',
  },
  webServer: [
    {
      command: 'npm run dev -- --host 127.0.0.1 --port 5179',
      url: 'http://127.0.0.1:5179',
      timeout: 15_000,
    },
    {
      command: 'npm run build:yandex && npm run preview:yandex -- --host 127.0.0.1',
      url: 'http://127.0.0.1:4174',
      timeout: 40_000,
    },
  ],
});
