import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: 'tests',
  use: { launchOptions: {
    executablePath: process.env.CHROMIUM_PATH || undefined,
    args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] } },
});
