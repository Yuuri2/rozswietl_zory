import { defineConfig, devices } from '@playwright/test'

/**
 * E2E na działającej aplikacji (bez webServer): najpierw `./scripts/dev.sh` (front :5173 + backend :8080),
 * albo E2E_BASE_URL=http://localhost:18080 dla kontenera z `scripts/verify.sh`.
 * Baza dev jest trwała, więc testy same wybierają wolne heksy i losowe nicki (fixtures/api.ts).
 */
export default defineConfig({
  testDir: '.',
  testMatch: '**/*.spec.ts',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:5173',
    locale: 'pl-PL',
    timezoneId: 'Europe/Warsaw',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Pixel 7'], browserName: 'chromium' } }],
})
