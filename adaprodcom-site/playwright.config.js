import { defineConfig } from '@playwright/test';
export default defineConfig({ testDir: 'tests', fullyParallel: true, use: { launchOptions: { executablePath: process.env.CHROMIUM_PATH || undefined } } });
