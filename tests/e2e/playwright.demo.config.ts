import { defineConfig, devices } from '@playwright/test';

/** Cau hinh rieng de quay video demo (demo/quay_video_demo.spec.ts), khong nam trong bo kiem thu. */
export default defineConfig({
  testDir: './demo',
  workers: 1,
  retries: 0,
  outputDir: process.env.DEMO_RAW || '../../BaoCao/video/raw',
  reporter: [['list']],
  use: {
    ...devices['Desktop Chrome'],
    baseURL: process.env.CLINIC_WEB_URL || 'http://localhost:4200',
    viewport: { width: 1920, height: 1080 },
    deviceScaleFactor: 1,
    video: { mode: 'on', size: { width: 1920, height: 1080 } },
    actionTimeout: 15_000,
  },
});
