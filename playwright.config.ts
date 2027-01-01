import { defineConfig, devices } from '@playwright/test'

import { assertLocalUrl, E2E_SUPABASE_URL } from './e2e/stack.mjs'

const APP_URL = 'http://localhost:3100'

assertLocalUrl(process.env.VITE_SUPABASE_URL)
if (process.env.VITE_SUPABASE_URL !== E2E_SUPABASE_URL) {
  throw new Error('E2E 시험은 pnpm test:e2e로 실행하세요.')
}

export default defineConfig({
  testDir: 'e2e',
  testMatch: '*.spec.ts',
  forbidOnly: Boolean(process.env.CI),
  fullyParallel: true,
  workers: 1,
  retries: 0,
  reporter: 'list',
  timeout: 60_000,
  globalTimeout: 480_000,
  expect: { timeout: 10_000 },
  use: {
    ...devices['Pixel 7'],
    baseURL: APP_URL,
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'pnpm --filter @durein/web dev --port 3100 --strictPort --config ../../e2e/vite.config.ts',
    url: `${APP_URL}/login`,
    reuseExistingServer: false,
    stdout: 'pipe',
    timeout: 120_000,
    env: { NODE_ENV: 'production' },
  },
})
