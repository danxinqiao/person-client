import { defineConfig, devices } from '@playwright/test'

/**
 * Playwright 配置。
 *
 * ★ 双视口：1440×900 与 375×812 都要跑同一批用例（plan_client.md §4.1）。
 * ★ E2E 一律用 mock server，不连真实后端（plan_client.md §6.3）。
 */
export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  // ★ 不加 maxFailures——测试纪律要求跑完再报（team-test-discipline §2）
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',

  use: {
    baseURL: 'http://127.0.0.1:4173',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },

  projects: [
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
    {
      name: 'mobile',
      use: { ...devices['Pixel 5'], viewport: { width: 375, height: 812 } },
    },
  ],

  // 初始化阶段无用例，不启动 webServer——否则 `pnpm e2e` 会一直等端口。
  // 第一个真需求的 E2E 落地时，改回下面这段：
  //
  //   webServer: {
  //     command: 'pnpm preview --port 4173 --strictPort',
  //     url: 'http://127.0.0.1:4173',
  //     reuseExistingServer: !process.env.CI,
  //     timeout: 120_000,
  //   },
})
