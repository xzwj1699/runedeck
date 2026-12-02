import { defineConfig } from 'playwright/test';

const origin = 'http://127.0.0.1:4187';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  workers: 3,
  retries: 0,
  timeout: 45_000,
  expect: { timeout: 5_000 },
  reporter: 'list',
  use: {
    browserName: 'chromium',
    channel: 'chrome',
    baseURL: origin,
    locale: 'zh-CN',
    timezoneId: 'Asia/Shanghai',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'desktop-chrome', testIgnore:'**/*.macbook.spec.ts', use: { viewport: { width: 1440, height: 900 } } },
    { name: 'mobile-chrome', testIgnore:'**/*.macbook.spec.ts', use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } },
    { name: 'macbook-720', testMatch:['**/*.macbook.spec.ts','**/*.m26.spec.ts','**/*.allviews.spec.ts'], use: { viewport: { width:1280,height:720 } } },
    { name: 'macbook-820', testMatch:['**/*.macbook.spec.ts','**/*.m26.spec.ts','**/*.allviews.spec.ts'], use: { viewport: { width:1440,height:820 } } },
  ],
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port 4187 --strictPort',
    url: origin,
    reuseExistingServer: false,
    timeout: 20_000,
  },
});
