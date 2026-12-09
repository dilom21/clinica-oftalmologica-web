import { defineConfig } from '@playwright/test';

// Servidores locales iniciados explícitamente; no reutiliza un servicio remoto.
export default defineConfig({
  testDir: './e2e',
  testMatch: 'lista-espera.spec.ts',
  workers: 1,
  retries: 0,
  timeout: 30000,
  expect: { timeout: 10000 },
  reporter: 'line',
  outputDir: '.angular/cache/lista-espera-e2e',
  use: {
    baseURL: 'http://127.0.0.1:4200',
    channel: 'msedge',
    headless: true,
    viewport: { width: 1440, height: 1000 },
    serviceWorkers: 'block',
    trace: 'off',
  },
});
