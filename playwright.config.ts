import { defineConfig, devices } from '@playwright/test'

const baseURL = 'http://127.0.0.1:4184/'

// Ejecutar npm run build antes de las pruebas. El worker solo existe en dist.
export default defineConfig({
  testDir: './e2e',
  workers: 2,
  timeout: 60000,
  expect: { timeout: 10000 },
  use: { baseURL, locale: 'es-BO', trace: 'retain-on-failure' },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'webkit', use: { ...devices['iPhone 13'], viewport: { width: 390, height: 844 } } },
  ],
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port 4184 --strictPort --bypass-lock',
    url: baseURL,
    reuseExistingServer: true,
  },
})
