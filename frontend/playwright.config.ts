import { defineConfig } from '@playwright/test';

/* BASE_URL and OWNER_PASSWORD choose the site. The test adds a customer request, so never point it at production. */
export default defineConfig({
  testDir: 'e2e', timeout: 60_000, workers: 1, // two 3D pages at once can crash a browser without a graphics card
 
  use: { baseURL: process.env.BASE_URL ?? 'http://localhost:8080', channel: 'chrome', locale: 'he-IL', viewport: { width: 1440, height: 860 },
    launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } },
});
