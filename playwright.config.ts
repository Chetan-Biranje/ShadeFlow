import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  use: {
    baseURL: 'http://127.0.0.1:3100',
    launchOptions: {
      executablePath: process.env.SHADEFLOW_CHROMIUM_PATH,
      args: process.env.SHADEFLOW_CHROMIUM_SINGLE_PROCESS === '1'
        ? ['--single-process', '--no-zygote']
        : [],
    },
  },
  webServer: { command: 'npm run start -- --port 3100', url: 'http://127.0.0.1:3100', timeout: 30_000 },
});
