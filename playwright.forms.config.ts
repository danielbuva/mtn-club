import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  outputDir: 'test-results/forms',
  testDir: './tests/forms',
  workers: 1,
  timeout: 60000,
  use: { baseURL: 'http://127.0.0.1:3140', trace: 'retain-on-failure' },
  projects: [
    { name: 'iphone-webkit', use: { ...devices['iPhone 13'] } },
    {
      name: 'mobile',
      use: { ...devices['iPhone 13'], defaultBrowserType: 'chromium' },
    },
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
  ],
  webServer: {
    command: 'node tests/registration/start-app.mjs',
    url: 'http://127.0.0.1:3140/form-lab',
    reuseExistingServer: false,
    timeout: 120000,
  },
})
