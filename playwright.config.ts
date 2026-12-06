import { defineConfig } from '@playwright/test'

const development = process.env.E2E_SERVER_MODE === 'dev'

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  workers: 1,
  timeout: 45_000,
  expect: { timeout: 12_000 },
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:4173',
    headless: true,
    screenshot: 'only-on-failure',
    launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined },
  },
  projects: [
    { name: 'compact-desktop', use: { viewport: { width: 1366, height: 768 } } },
    { name: 'wide-desktop', use: { viewport: { width: 1920, height: 1080 } } },
  ],
  webServer: { command: development ? 'npm run dev -- --port 4173 --strictPort' : 'npm run preview -- --port 4173 --strictPort', url: 'http://127.0.0.1:4173', reuseExistingServer: !development && !process.env.CI },
})
