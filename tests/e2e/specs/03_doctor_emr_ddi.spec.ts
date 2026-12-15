import { test, expect } from '@playwright/test';
import { loginViaUi } from '../fixtures/auth.fixture';

test.describe('E2E UC14-UC18: Phân hệ Bác sĩ (Khám bệnh, EMR, Cận lâm sàng & An toàn kê đơn Neo4j)', () => {
  test('TC-UC14-018 & TC-UC15-025: Bác sĩ đăng nhập -> Mở buồng khám và giao diện bệnh án EMR', async ({ page }) => {
    await loginViaUi(page, 'bacsi', '123456');

    await page.goto('/doctor/queue');
    await page.waitForLoadState('networkidle');
    await expect(page).toHaveURL(/\/doctor\/queue/);

    await page.goto('/doctor/workspace');
    await page.waitForLoadState('networkidle');
    await expect(page).toHaveURL(/\/doctor\/workspace/);
    await expect(page.locator('body')).not.toContainText('500 Internal Server Error');
  });

  test('Doctor có thể mở hàng đợi, workspace, CLS và hồ sơ đã khóa', async ({ page }) => {
    await loginViaUi(page, 'bacsi');
    for (const path of ['/doctor/queue', '/doctor/workspace', '/doctor/clinical-room', '/doctor/history']) {
      await page.goto(path);
      await page.waitForLoadState('networkidle');
      await expect(page).toHaveURL(new RegExp(path.replaceAll('/', '\\/')));
      await expect(page.locator('body')).not.toContainText('500 Internal Server Error');
    }
  });
});
