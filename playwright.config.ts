import { defineConfig, devices } from '@playwright/test'

const subpath = '/resnet-interactive-lab/'
const url = 'http://127.0.0.1:4173' + subpath

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 60_000,
  expect: { timeout: 12_000 },
  workers: 1,
  reporter: 'list',
  use: {
    ...devices['Desktop Chrome'],
    baseURL: url,
    trace: 'retain-on-failure',
    launchOptions: { args: ['--enable-unsafe-swiftshader'] },
  },
  webServer: {
    command: 'npm run build -- --base=' + subpath + ' && npm run preview -- --base=' + subpath + ' --host 127.0.0.1 --port 4173 --strictPort',
    url,
    timeout: 60_000,
    reuseExistingServer: false,
    stdout: 'pipe',
    stderr: 'pipe',
  },
})
