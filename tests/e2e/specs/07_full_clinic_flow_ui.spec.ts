import { test, expect, Page } from '@playwright/test';
import { loginViaUi } from '../fixtures/auth.fixture';
import * as fs from 'fs';

/**
 * Luồng nghiệp vụ trọn vẹn qua GIAO DIỆN (không gọi API trực tiếp):
 * Bệnh nhân đăng ký -> đặt lịch 4 bước -> Lễ tân check-in cấp số -> Bác sĩ gọi khám, nhập sinh hiệu,
 * chẩn đoán ICD-10, kê đơn (cảnh báo Neo4j), khóa EMR -> Thu ngân thu tiền mặt -> Bệnh nhân xem bệnh án/hóa đơn.
 * Ảnh chụp từng bước lưu ở FLOW_SHOTS (mặc định test-results/flow) để làm minh chứng.
 */
const SHOTS = process.env.FLOW_SHOTS || 'test-results/flow';
const suffix = Date.now().toString().slice(-7);
const patient = {
  fullName: `Võ Minh Kiểm Thử ${suffix.slice(-3)}`,
  phone: `09${suffix}${Math.floor(Math.random() * 10)}`.slice(0, 10),
  email: `kiemthu.${suffix}@example.com`,
  password: 'KiemThu@2026',
};
let step = 0;
let bookedSlot = '';
let ticketNumber = '';
// Chọn bác sĩ Khoa Tim Mạch đang có ca trực theo giờ chạy test (ca sáng / chiều / tối)
const hour = new Date().getHours() + new Date().getMinutes() / 60;
const doctor = hour < 10.5
  ? { name: 'Trần Minh Hoàng', username: 'bacsi', room: 'Phòng Khám Nội 101' }
  : hour < 16.25
    ? { name: 'Đặng Quang Huy', username: 'tim.huy', room: 'Phòng Khám Tim Mạch 103' }
    : { name: 'Võ Anh Tuấn', username: 'tim.tuan', room: 'Phòng Khám Tim Mạch 105' };

async function dumpButtons(page: Page, tag: string) {
  if (!process.env.FLOW_DEBUG) return;
  const btns = await page.evaluate(() => [...document.querySelectorAll('button')]
    .filter((b) => (b as HTMLElement).offsetParent !== null)
    .map((b) => (b.textContent || '').trim().replace(/\s+/g, ' ')).filter(Boolean));
  console.log(`[${tag}] ${page.url()} :: ${[...new Set(btns)].join(' | ')}`);
}

async function shot(page: Page, name: string) {
  fs.mkdirSync(SHOTS, { recursive: true });
  step += 1;
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${SHOTS}/${String(step).padStart(2, '0')}_${name}.png`, fullPage: false });
}

test.describe.serial('E2E UI toàn trình: đăng ký -> đặt lịch -> tiếp nhận -> khám -> thu ngân', () => {
  test.setTimeout(180_000);

  test('1. Bệnh nhân đăng ký tài khoản qua form', async ({ page }) => {
    await page.goto('/auth/register');
    await page.locator('input[formcontrolname="fullName"]').fill(patient.fullName);
    await page.locator('input[formcontrolname="phone"]').fill(patient.phone);
    await page.locator('input[formcontrolname="email"]').fill(patient.email);
    await page.locator('input[formcontrolname="dateOfBirth"]').fill('1985-06-15');
    await page.getByRole('button', { name: 'Nam', exact: true }).click();
    await page.locator('input[formcontrolname="password"]').fill(patient.password);
    await page.locator('input[formcontrolname="confirmPassword"]').fill(patient.password);
    await shot(page, 'dang_ky_form');
    await page.getByRole('button', { name: /Hoàn Tất Đăng Ký/ }).click();
    await page.waitForURL(/\/patient/, { timeout: 15_000 });
    await shot(page, 'dang_ky_thanh_cong');
    await expect(page.getByText(patient.fullName).first()).toBeVisible();
  });

  test('2. Đăng nhập lại bằng SĐT và đặt lịch khám 4 bước', async ({ page }) => {
    await loginViaUi(page, patient.phone, patient.password);
    await expect(page).toHaveURL(/\/patient/);
    await page.goto('/patient/booking');
    await page.getByText('Khoa Tim Mạch', { exact: true }).first().click();
    await page.getByRole('button', { name: /Tiếp tục: Chọn Bác sĩ/ }).click();
    await page.waitForTimeout(800);
    await shot(page, 'dat_lich_buoc2_bac_si');
    await page.getByText(doctor.name).first().click();
    await page.getByRole('button', { name: /Tiếp tục/ }).last().click();
    await page.waitForTimeout(1200);
    const free = page.locator('button.slot-btn:not([disabled])');
    await expect(free.first()).toBeVisible({ timeout: 10_000 });
    bookedSlot = (await free.first().locator('.slot-time').innerText()).trim();
    await free.first().click();
    await shot(page, 'dat_lich_buoc3_ngay_gio');
    await page.getByRole('button', { name: /Tiếp tục: Xác nhận/ }).click();
    await page.waitForTimeout(800);
    const reason = page.locator('textarea').first();
    if (await reason.isVisible().catch(() => false)) await reason.fill('Hồi hộp, đánh trống ngực khi gắng sức');
    await shot(page, 'dat_lich_buoc4_xac_nhan');
    await page.getByRole('button', { name: /Xác Nhận Đặt Lịch Khám/ }).click();
    await page.waitForTimeout(2000);
    await shot(page, 'dat_lich_thanh_cong');
    await expect(page.getByText('Lịch Khám Đã Được Xác Nhận')).toBeVisible();
    await expect(page.getByText(doctor.room).first()).toBeVisible();
    await expect(page.getByText(bookedSlot).first()).toBeVisible();
  });

  test('3. Lễ tân check-in lịch hẹn và cấp số thứ tự', async ({ page }) => {
    await loginViaUi(page, 'letan');
    await page.goto('/reception/checkin');
    await page.getByPlaceholder('Tìm theo tên bệnh nhân, SĐT hoặc mã lịch hẹn...').fill(patient.phone);
    await page.waitForTimeout(800);
    const row = page.locator('tr', { hasText: patient.fullName });
    await expect(row).toBeVisible();
    await shot(page, 'le_tan_tim_lich_hen');
    await row.getByRole('button', { name: /Check-in/ }).click();
    await page.waitForTimeout(1000);
    await shot(page, 'le_tan_phieu_so_thu_tu');
    await expect(page.getByText(doctor.room).first()).toBeVisible();
    ticketNumber = (await page.locator('text=/^[ABC]-\\d{3}$/').first().innerText()).trim();
    await page.getByRole('button', { name: /Đóng/ }).click();
  });

  test('4. Bác sĩ gọi bệnh nhân vào khám', async ({ page }) => {
    await loginViaUi(page, doctor.username);
    await page.goto('/doctor/queue');
    await page.waitForTimeout(1200);
    const card = page.locator('tr, .patient-card, .queue-item, li, .ticket-card', { hasText: patient.fullName }).last();
    await expect(card).toBeVisible();
    await shot(page, 'bac_si_hang_doi');
    await card.getByRole('button', { name: /Gọi vào khám|Khám bệnh/ }).first().click();
    await page.waitForTimeout(1500);
    await expect(page).toHaveURL(/\/doctor\/workspace/);
    await expect(page.locator('h2, h3, .patient-name', { hasText: patient.fullName }).first()).toBeVisible();
    await expect(page.getByText(doctor.room.replace(/^Phòng\s+(Khám\s+)?/i, 'Phòng ').toUpperCase()).first()).toBeVisible();
    await expect(page.getByText('Chưa có lượt khám nào trước đây.')).toBeVisible();
    await shot(page, 'bac_si_workspace');
  });

  test('5. Bác sĩ nhập sinh hiệu, chẩn đoán ICD-10, kê đơn (cảnh báo Neo4j) và khóa bệnh án', async ({ page }) => {
    await loginViaUi(page, doctor.username);
    await page.goto('/doctor/queue');
    await page.waitForTimeout(1200);
    await page.locator('tr, .patient-card, .queue-item, li, .ticket-card', { hasText: patient.fullName }).last()
      .getByRole('button', { name: /Khám bệnh|Gọi vào khám/ }).first().click();
    await expect(page).toHaveURL(/\/doctor\/workspace/);
    await page.waitForTimeout(1500);
    await expect(page.getByText(patient.fullName).first()).toBeVisible();
    await expect(page.getByText(/Nam • Sinh: 1985-06-15/)).toBeVisible();
    // Tab 1: sinh hiệu + lý do khám
    await page.getByPlaceholder('120', { exact: true }).fill('142');
    await page.getByPlaceholder('80', { exact: true }).fill('88');
    await page.getByPlaceholder('bpm').fill('104');
    await page.getByPlaceholder('Ví dụ: Đau đầu dữ dội, hồi hộp đánh trống ngực...').fill('Hồi hộp, đánh trống ngực 3 ngày');
    await page.locator('textarea').first().fill('Mạch nhanh không đều, không phù.');
    await shot(page, 'bac_si_sinh_hieu');
    // Tab 2: ICD-10 (danh mục MongoDB icd10_codes, gợi ý khi gõ)
    await page.getByText('2. Chẩn Đoán ICD-10').click();
    await page.getByPlaceholder(/Tìm kiếm mã ICD-10/).fill('I48');
    await page.locator('li.suggestion-item').first().click();
    await shot(page, 'bac_si_chan_doan_icd10');
    // Tab 4: kê đơn Sintrom (Warfarin) + Aspirin -> Neo4j cảnh báo tương tác nghiêm trọng
    await page.getByText('4. Kê Đơn Thuốc & DDI').click();
    const drugSelect = page.locator('.drug-select select');
    for (const name of ['Sintrom (Warfarin)', 'Aspirin pH8']) {
      const value = await drugSelect.locator('option', { hasText: name }).first().getAttribute('value');
      await drugSelect.selectOption(value!);
      await page.locator('.rx-field input[type="number"]').last().fill('10');
      await page.getByRole('button', { name: '+ Thêm vào đơn' }).click();
      await page.waitForTimeout(1200);
    }
    await expect(page.getByText('CẢNH BÁO TƯƠNG TÁC THUỐC (DDI)')).toBeVisible();
    await expect(page.getByText('NGUY HIỂM TÍNH MẠNG')).toBeVisible();
    await shot(page, 'bac_si_canh_bao_ddi_neo4j');
    // Bác sĩ xác nhận đã xem xét rủi ro rồi lưu đơn, nhập lời dặn và khóa bệnh án
    await page.getByText('Tôi xác nhận đã xem xét đầy đủ').click();
    await page.getByRole('button', { name: /Chấp nhận rủi ro & Tiếp tục lưu/ }).click();
    await page.waitForTimeout(800);
    await page.getByPlaceholder(/Chế độ ăn uống, tập luyện/).fill('Theo dõi INR sau 5 ngày, tránh tự ý dùng thêm thuốc giảm đau.');
    await page.getByRole('button', { name: /Hoàn Tất & Khóa Bệnh Án/ }).click();
    await page.waitForTimeout(1500);
    await dumpButtons(page, 'after_lock_click');
    const confirm = page.getByRole('button', { name: /Xác nhận|Đồng ý|Khóa|OK/ }).last();
    if (await page.locator('.ant-modal-confirm, .ant-modal').first().isVisible().catch(() => false)) {
      await confirm.click();
      await page.waitForTimeout(1500);
    }
    await shot(page, 'bac_si_khoa_benh_an');
    await dumpButtons(page, 'after_lock');
  });

  test('6. Thu ngân lập/thu tiền mặt hóa đơn tự sinh sau khi khóa EMR', async ({ page }) => {
    await loginViaUi(page, 'letan');
    await page.goto('/reception/billing');
    await page.waitForTimeout(1500);
    const row = page.locator('tr, .bill-card, .bill-item', { hasText: patient.fullName }).first();
    await expect(row).toBeVisible();
    await shot(page, 'thu_ngan_hoa_don_cho_thu');
    await dumpButtons(page, 'billing');
    await row.getByRole('button', { name: /Thu tiền/ }).click();
    await page.waitForTimeout(800);
    await shot(page, 'thu_ngan_bang_thanh_toan');
    await dumpButtons(page, 'payment_panel');
    // Chọn tiền mặt, nhập đúng số tiền (pill "đủ tiền"), xác nhận đã thu.
    const cashBtn = page.locator('.payment-modal-card button', { hasText: 'Tiền mặt' }).first();
    if (await cashBtn.isVisible().catch(() => false)) await cashBtn.click();
    await page.locator('.payment-modal-card .quick-pill').first().click();
    await page.getByRole('button', { name: /Xác nhận đã thu đủ tiền mặt/ }).click();
    await page.waitForTimeout(1500);
    await shot(page, 'thu_ngan_da_thu_tien');
    const paidRow = page.locator('tr', { hasText: patient.fullName }).first();
    await expect(paidRow.getByRole('button', { name: /Thu tiền/ })).toHaveCount(0);
  });

  test('7. Bệnh nhân xem bệnh án đã khóa và hóa đơn đã thanh toán', async ({ page }) => {
    await loginViaUi(page, patient.phone, patient.password);
    await page.goto('/patient/records');
    await page.waitForTimeout(1500);
    await expect(page.getByText('I48').first()).toBeVisible({ timeout: 10_000 });
    await shot(page, 'benh_nhan_xem_benh_an');
    await page.goto('/patient/billing');
    await page.waitForTimeout(1500);
    await shot(page, 'benh_nhan_xem_hoa_don');
    await expect(page.getByText(/Đã thanh toán/).first()).toBeVisible({ timeout: 10_000 });
  });
});
