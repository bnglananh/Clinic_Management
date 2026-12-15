import { test, expect } from '@playwright/test';
import { loginViaUi } from '../fixtures/auth.fixture';

test.describe('E2E UC09, UC10, UC11: Phân hệ Lễ tân (Tiếp nhận, Cấp STT & Màn hình LCD)', () => {
  test('TC-UC09-023 & TC-UC11-001: Lễ tân đăng nhập -> Mở màn hình tiếp nhận -> Mở màn hình LCD sảnh chờ', async ({ page }) => {
    await loginViaUi(page, 'letan', '123456');

    // Kiểm tra giao diện Tiếp nhận
    await page.goto('/reception/checkin');
    await page.waitForLoadState('networkidle');
    await expect(page).toHaveURL(/\/reception\/checkin/);

    // Kiểm tra quản lý hàng đợi
    await page.goto('/reception/queue');
    await page.waitForLoadState('networkidle');
    await expect(page.locator('body')).toBeVisible();

    // Kiểm tra màn hình LCD sảnh chờ (Public Queue Board)
    await page.goto('/lobby-display');
    await page.waitForLoadState('networkidle');
    await expect(page).toHaveURL(/\/lobby-display/);
    await expect(page.locator('body')).not.toContainText('404');
  });

  test('Receptionist có thể mở toàn bộ màn hình công việc được phân quyền', async ({ page }) => {
    await loginViaUi(page, 'letan');
    for (const path of ['/reception/checkin', '/reception/queue', '/reception/patients', '/reception/billing']) {
      await page.goto(path);
      await page.waitForLoadState('networkidle');
      await expect(page).toHaveURL(new RegExp(path.replaceAll('/', '\\/')));
      await expect(page.locator('body')).not.toContainText('500 Internal Server Error');
    }
  });
});
