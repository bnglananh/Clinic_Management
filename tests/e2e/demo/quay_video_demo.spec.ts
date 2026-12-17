import { test, expect, Page, Locator } from '@playwright/test';
import { execFileSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';

/**
 * Quay video demo 5-7 phut: mot trang duy nhat (mot tep video), moi canh dung it nhat bang
 * do dai giong doc cua canh do (BaoCao/video/durations.json). Thoi diem bat dau tung canh ghi vao
 * timeline.json de ghep giong doc dung cho. Chay: npx playwright test -c playwright.demo.config.ts
 */
const VIDEO_DIR = process.env.DEMO_DIR || path.resolve(__dirname, '../../../BaoCao/video');
const HINH = path.resolve(VIDEO_DIR, '../v3/hinh');
const durs: Record<string, number> = JSON.parse(fs.readFileSync(process.env.DEMO_DURS || path.join(VIDEO_DIR, 'durations.json'), 'utf8'));
const API = 'http://localhost:8080';

const suffix = Date.now().toString().slice(-7);
const patient = {
  fullName: 'Trần Văn Bình',
  phone: `09${suffix}${Math.floor(Math.random() * 10)}`.slice(0, 10),
  email: `binh.${suffix}@example.com`,
  password: 'Clinic@2026',
};
const hour = new Date().getHours() + new Date().getMinutes() / 60;
const doctor = hour < 10.5
  ? { name: 'Trần Minh Hoàng', username: 'bacsi', id: 'usr-doc-01', room: 'Phòng Khám Nội 101' }
  : hour < 16.25
    ? { name: 'Đặng Quang Huy', username: 'tim.huy', id: 'usr-doc-05', room: 'Phòng Khám Tim Mạch 103' }
    : { name: 'Võ Anh Tuấn', username: 'tim.tuan', id: 'usr-doc-06', room: 'Phòng Khám Tim Mạch 105' };
const today = new Date().toLocaleDateString('sv-SE');           // yyyy-MM-dd theo gio may
const month = today.slice(0, 7);

let t0 = 0;
const timeline: { id: string; start: number }[] = [];

function sh(args: string[]): string {
  try {
    return execFileSync('docker', args, { encoding: 'utf8', timeout: 60_000 }).trim();
  } catch (e: any) {
    return String(e.stdout || e.message).trim();
  }
}
const redis = (...a: string[]) => sh(['exec', 'clinic-redis', 'redis-cli', ...a]);
/** Chuoi JS an toan khi truyen qua docker exec (ky tu ngoai ASCII -> \\uXXXX). */
const js = (v: string) => '"' + v.replace(/[\\"]/g, (c) => '\\' + c).replace(/[^\x20-\x7e]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')) + '"';
const mongo = (js: string) => sh(['exec', 'clinic-mongodb', 'mongosh', 'clinic_db', '--quiet', '--eval', js]);
const cql = (q: string) => sh(['exec', 'clinic-cassandra', 'cqlsh', '-e', q]);
const cypher = (q: string) => sh(['exec', 'clinic-neo4j', 'cypher-shell', '-u', 'neo4j', '-p', 'clinic12345', '--format', 'plain', q]);

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const img64 = (f: string) => 'data:image/png;base64,' + fs.readFileSync(path.join(HINH, f)).toString('base64');

/** Khung "terminal" mo nap CSDL, de len trang hien tai (khong mat trang thai ung dung). */
async function term(page: Page, title: string, blocks: { cmd: string; out: string }[], pos: 'bottom' | 'right' = 'bottom') {
  const body = blocks.map((b) => `<div style="color:#7dd3fc">$ ${esc(b.cmd)}</div><pre style="margin:2px 0 10px;white-space:pre-wrap;color:#e5e7eb">${esc(b.out.split('\n').slice(0, 14).join('\n'))}</pre>`).join('');
  const box = pos === 'bottom'
    ? 'left:40px;right:40px;bottom:30px;max-height:440px'
    : 'top:110px;right:30px;width:860px;max-height:860px';
  await page.evaluate(([html, box]) => {
    document.getElementById('demo-term')?.remove();
    const d = document.createElement('div');
    d.id = 'demo-term';
    d.setAttribute('style', `position:fixed;${box};overflow:hidden;z-index:2147483647;background:rgba(15,23,42,.96);border:2px solid #38bdf8;border-radius:14px;padding:16px 22px;font:17px/1.45 Consolas,monospace;box-shadow:0 20px 60px rgba(0,0,0,.5)`);
    d.innerHTML = html;
    document.body.appendChild(d);
  }, [`<div style="font:600 19px Segoe UI,sans-serif;color:#fbbf24;margin-bottom:8px">${esc(title)}</div>${body}`, box]);
}
const clearTerm = (page: Page) => page.evaluate(() => document.getElementById('demo-term')?.remove());

/** The thong tin toan man hinh (mo dau, kien truc, ket qua, han che). */
async function card(page: Page, html: string) {
  await page.evaluate((h) => {
    document.getElementById('demo-card')?.remove();
    const d = document.createElement('div');
    d.id = 'demo-card';
    d.setAttribute('style', 'position:fixed;inset:0;z-index:2147483646;background:linear-gradient(135deg,#0f3d3e,#14532d);color:#f8fafc;display:flex;flex-direction:column;align-items:center;justify-content:center;font-family:Segoe UI,sans-serif;text-align:center');
    d.innerHTML = h;
    document.body.appendChild(d);
  }, html);
}
const clearCard = (page: Page) => page.evaluate(() => document.getElementById('demo-card')?.remove());

/** Nhan vai tro o goc tren, gan lai sau moi lan tai trang. */
async function badge(page: Page, text: string) {
  await page.evaluate((t) => {
    document.getElementById('demo-badge')?.remove();
    const d = document.createElement('div');
    d.id = 'demo-badge';
    d.setAttribute('style', 'position:fixed;left:50%;transform:translateX(-50%);bottom:18px;z-index:2147483645;background:#b45309;color:#fff;padding:8px 22px;border-radius:999px;font:600 20px Segoe UI,sans-serif;box-shadow:0 6px 20px rgba(0,0,0,.3)');
    d.textContent = t;
    document.body.appendChild(d);
  }, text);
}

async function hl(page: Page, loc: Locator) {
  await loc.scrollIntoViewIfNeeded().catch(() => {});
  await loc.evaluate((el) => {
    const e = el as HTMLElement;
    const old = e.style.outline;
    e.style.outline = '4px solid #f59e0b';
    e.style.outlineOffset = '2px';
    setTimeout(() => { e.style.outline = old; }, 900);
  }).catch(() => {});
  await page.waitForTimeout(450);
}
async function click(page: Page, loc: Locator) {
  await hl(page, loc);
  await loc.click();
}
async function type(page: Page, loc: Locator, text: string) {
  await hl(page, loc);
  await loc.fill('');
  await loc.pressSequentially(text, { delay: 28 });
}

async function loginAs(page: Page, user: string, role: string, password = '123456') {
  // Trang dang nhap tu dien lai tai khoan da "ghi nho": xoa sach phien cu, doi form on dinh roi moi go.
  await page.context().clearCookies();
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
  await page.goto('/auth/login');
  await page.waitForTimeout(1200);
  const u = page.locator('input[formcontrolname="username"], input[name="username"], input[type="text"]').first();
  const p = page.locator('input[formcontrolname="password"], input[type="password"]').first();
  await badge(page, role);
  for (let i = 0; i < 3; i++) {
    await type(page, u, user);
    await p.fill(password);
    await page.waitForTimeout(300);
    if ((await u.inputValue()) === user) break;
  }
  await click(page, page.locator('button[type="submit"]').first());
  await page.waitForURL((url) => !url.pathname.startsWith('/auth'), { timeout: 15_000 });
  await page.waitForTimeout(800);
  await badge(page, role);
}
async function go(page: Page, url: string, role: string) {
  await page.goto(url);
  await page.waitForTimeout(1200);
  await badge(page, role);
}

async function scene(page: Page, id: string, fn: () => Promise<void>) {
  const start = (Date.now() - t0) / 1000;
  timeline.push({ id, start });
  await fn();
  const need = (durs[id] ?? 3) + 2.0;   // nghi 2 s sau loi doc moi canh
  const el = (Date.now() - t0) / 1000 - start;
  if (el < need) await page.waitForTimeout((need - el) * 1000);
  console.log(`[canh] ${id} bat dau ${start.toFixed(1)}s, dai ${Math.max(el, need).toFixed(1)}s (giong ${durs[id]}s)`);
}

test('Quay video demo Smart Clinic EMR', async ({ page }) => {
  test.setTimeout(20 * 60_000);
  t0 = Date.now();
  // Don phieu cu cung ten tu cac lan quay truoc, tranh bac si bam nham nguoi
  mongo(`db.queue_tickets.updateMany({patientName:${js(patient.fullName)},status:{$in:["WAITING","CALLED","IN_PROGRESS"]}},{$set:{status:"SKIPPED"}})`);
  await page.goto('/');
  // Man chay truoc 2,5 s (khong co moc dong bo) de video chac chan da ghi truoc canh mo dau; ghep_video.py cat bo doan nay
  await card(page, '');
  await page.waitForTimeout(2500);

  await scene(page, 's01_mo_dau', async () => {
    // o 8x8 mau hong sen o goc: moc dong bo hinh-tieng (ghep_video.py do vi tri nay)
    await card(page, `<div style="position:fixed;left:0;top:0;width:16px;height:16px;background:#ff00ff"></div>
      <div style="font-size:26px;letter-spacing:4px;color:#fcd34d">ĐỒ ÁN CUỐI KỲ HỌC PHẦN DỮ LIỆU NOSQL</div>
      <div style="font:700 78px Cambria,'Times New Roman',serif;margin:26px 0 8px">Smart Clinic EMR</div>
      <div style="font-size:32px;color:#d1fae5">Web quản lý phòng khám ngoại trú dùng 4 CSDL NoSQL</div>
      <div style="display:flex;gap:28px;margin:44px 0;font:600 30px Segoe UI">
        <span style="background:#166534;padding:10px 24px;border-radius:12px">MongoDB</span>
        <span style="background:#991b1b;padding:10px 24px;border-radius:12px">Redis</span>
        <span style="background:#1e3a8a;padding:10px 24px;border-radius:12px">Cassandra</span>
        <span style="background:#0e7490;padding:10px 24px;border-radius:12px">Neo4j</span></div>
      <div style="font-size:26px;line-height:1.6">Nhóm 29: Bùi Ngọc Lan Anh · Nguyễn Hoài Phong · Nguyễn Đức Tâm<br/>GVHD: ThS. Ngô Minh Anh Thư</div>`);
  });

  await scene(page, 's02_kien_truc', async () => {
    await card(page, `
      <div style="font:700 44px Cambria,'Times New Roman',serif;margin-bottom:24px">Kiến trúc đa CSDL (polyglot persistence)</div>
      <div style="display:flex;gap:30px;align-items:center">
        <img src="${img64('kien_truc.png')}" style="max-height:780px;max-width:880px;background:#fff;border-radius:12px;padding:10px"/>
        <img src="${img64('polyglot.png')}" style="max-height:780px;max-width:880px;background:#fff;border-radius:12px;padding:10px"/></div>`);
  });

  // ---------------- Benh nhan dang ky + dat lich
  await scene(page, 's03_dang_ky', async () => {
    await clearCard(page);
    await go(page, '/auth/register', 'Bệnh nhân – Đăng ký');
    await type(page, page.locator('input[formcontrolname="fullName"]'), patient.fullName);
    await type(page, page.locator('input[formcontrolname="phone"]'), patient.phone);
    await type(page, page.locator('input[formcontrolname="email"]'), patient.email);
    await page.locator('input[formcontrolname="dateOfBirth"]').fill('1980-03-12');
    await click(page, page.getByRole('button', { name: 'Nam', exact: true }));
    await type(page, page.locator('input[formcontrolname="password"]'), patient.password);
    await type(page, page.locator('input[formcontrolname="confirmPassword"]'), patient.password);
    await click(page, page.getByRole('button', { name: /Hoàn Tất Đăng Ký/ }));
    await page.waitForURL(/\/patient/, { timeout: 15_000 });
    await badge(page, 'Bệnh nhân');
  });

  let slot = '';
let ticket = '';
  await scene(page, 's04_dat_lich', async () => {
    await go(page, '/patient/booking', 'Bệnh nhân – Đặt lịch');
    await click(page, page.getByText('Khoa Tim Mạch', { exact: true }).first());
    await click(page, page.getByRole('button', { name: /Tiếp tục: Chọn Bác sĩ/ }));
    await page.waitForTimeout(900);
    await click(page, page.getByText(doctor.name).first());
    await click(page, page.getByRole('button', { name: /Tiếp tục/ }).last());
    await page.waitForTimeout(1500);
    const free = page.locator('button.slot-btn:not([disabled])');
    await expect(free.first()).toBeVisible({ timeout: 10_000 });
    slot = (await free.first().locator('.slot-time').innerText()).trim();
    await page.waitForTimeout(1500);
    await click(page, free.first());
  });

  await scene(page, 's05_redis_khoa', async () => {
    await page.waitForTimeout(500);
    const key = redis('--scan', '--pattern', `slot:lock:${doctor.id}:*`).split('\n').filter(Boolean)
      .find((k) => k.includes(slot.replace(/\s/g, ''))) || `slot:lock:${doctor.id}:${today}:${slot.replace(/\s/g, '')}`;
    await term(page, 'Redis – khóa giữ chỗ (SET NX EX 600)', [
      { cmd: `GET ${key}`, out: redis('GET', key) },
      { cmd: `TTL ${key}`, out: redis('TTL', key) + '   (giây còn lại)' },
    ]);
  });

  await scene(page, 's06_xac_nhan', async () => {
    await clearTerm(page);
    await click(page, page.getByRole('button', { name: /Tiếp tục: Xác nhận/ }));
    await page.waitForTimeout(700);
    const reason = page.locator('textarea').first();
    if (await reason.isVisible().catch(() => false)) await type(page, reason, 'Hồi hộp, đánh trống ngực khi leo cầu thang');
    await click(page, page.getByRole('button', { name: /Xác Nhận Đặt Lịch Khám/ }));
    await expect(page.getByText('Lịch Khám Đã Được Xác Nhận')).toBeVisible({ timeout: 10_000 });
  });

  // ---------------- Le tan
  await scene(page, 's07_le_tan', async () => {
    await loginAs(page, 'letan', 'Lễ tân');
    await go(page, '/reception/checkin', 'Lễ tân – Tiếp đón');
    await type(page, page.getByPlaceholder('Tìm theo tên bệnh nhân, SĐT hoặc mã lịch hẹn...'), patient.phone);
    await page.waitForTimeout(900);
    const row = page.locator('tr', { hasText: patient.fullName });
    await click(page, row.getByRole('button', { name: /Check-in/ }));
    await page.waitForTimeout(1200);
    await expect(page.getByText(doctor.room).first()).toBeVisible();
    ticket = (await page.locator('text=/^[ABC]-\\d{3}$/').first().innerText()).trim();
  });

  await scene(page, 's08_redis_so', async () => {
    const keys = redis('--scan', '--pattern', `counter:ticket:*${today}*`).split('\n').filter(Boolean).slice(0, 3);
    await term(page, 'Redis INCR cấp số  ·  MongoDB queue_tickets', [
      ...keys.map((k) => ({ cmd: `GET ${k}`, out: redis('GET', k) })),
      { cmd: `db.queue_tickets.find({phone:"${patient.phone}"})`,
        out: mongo(`db.queue_tickets.find({phone:"${patient.phone}"},{_id:0,ticketNumber:1,status:1,roomName:1,doctorName:1}).forEach(d=>print(JSON.stringify(d)))`) },
    ], 'right');
  });

  await scene(page, 's08b_sanh_cho', async () => {
    await clearTerm(page);
    await go(page, '/lobby-display', 'Màn hình sảnh chờ');
    await page.waitForTimeout(1500);
  });

  // ---------------- Bac si
  await scene(page, 's09_bac_si_goi', async () => {
    await clearTerm(page);
    await loginAs(page, doctor.username, `Bác sĩ – ${doctor.name}`);
    await go(page, '/doctor/queue', `Bác sĩ – ${doctor.room}`);
    const card = page.locator('tr, .patient-card, .queue-item, li, .ticket-card', { hasText: patient.fullName })
      .filter({ hasText: ticket }).last();
    await expect(card).toBeVisible({ timeout: 10_000 });
    await page.waitForTimeout(1200);
    await click(page, card.getByRole('button', { name: /Gọi vào khám|Khám bệnh/ }).first());
    await expect(page).toHaveURL(/\/doctor\/workspace/);
    await page.waitForTimeout(1200);
    await badge(page, `Bác sĩ – Khám bệnh`);
  });

  await scene(page, 's10_sinh_hieu', async () => {
    await type(page, page.getByPlaceholder('120', { exact: true }), '146');
    await type(page, page.getByPlaceholder('80', { exact: true }), '90');
    await type(page, page.getByPlaceholder('bpm'), '108');
    await type(page, page.getByPlaceholder('Ví dụ: Đau đầu dữ dội, hồi hộp đánh trống ngực...'), 'Hồi hộp, đánh trống ngực 3 ngày');
    await type(page, page.locator('textarea').first(), 'Mạch nhanh không đều, không phù chân.');
    await click(page, page.getByText('2. Chẩn Đoán ICD-10'));
    await type(page, page.getByPlaceholder(/Tìm kiếm mã ICD-10/), 'I48');
    await page.waitForTimeout(800);
    await click(page, page.locator('li.suggestion-item').first());
  });

  await scene(page, 's11_ke_don', async () => {
    await click(page, page.getByText('4. Kê Đơn Thuốc & DDI'));
    const drugSelect = page.locator('.drug-select select');
    for (const name of ['Sintrom (Warfarin)', 'Aspirin pH8']) {
      const value = await drugSelect.locator('option', { hasText: name }).first().getAttribute('value');
      await hl(page, drugSelect);
      await drugSelect.selectOption(value!);
      await page.locator('.rx-field input[type="number"]').last().fill('10');
      await click(page, page.getByRole('button', { name: '+ Thêm vào đơn' }));
      await page.waitForTimeout(1400);
    }
    await expect(page.getByText('NGUY HIỂM TÍNH MẠNG')).toBeVisible();
  });

  await scene(page, 's12_neo4j', async () => {
    const q = "MATCH (d1:Drug)-[:CONTAINS]->(a1:ActiveIngredient)-[r:INTERACTS_WITH]-(a2:ActiveIngredient)<-[:CONTAINS]-(d2:Drug) "
      + "WHERE d1.code = 'WAR02' AND d2.code = 'ASP81' RETURN d1.name AS thuoc_A, d2.name AS thuoc_B, r.severity AS muc_do, r.title AS canh_bao";
    await term(page, 'Neo4j – duyệt đồ thị Biệt dược → Hoạt chất → INTERACTS_WITH', [
      { cmd: "MATCH (d1:Drug)-[:CONTAINS]->(a1)-[r:INTERACTS_WITH]-(a2)<-[:CONTAINS]-(d2:Drug)\n  WHERE d1.code='WAR02' AND d2.code='ASP81' RETURN ...", out: cypher(q) },
    ]);
  });

  await scene(page, 's12b_thay_the', async () => {
    await clearTerm(page);
    await click(page, page.locator('.btn-suggest-alt').first());
    await page.waitForTimeout(2500);
    await page.locator('.alt-results').first().scrollIntoViewIfNeeded().catch(() => {});
  });

  await scene(page, 's13_khoa', async () => {
    await clearTerm(page);
    await click(page, page.getByText('Tôi xác nhận đã xem xét đầy đủ'));
    await click(page, page.getByRole('button', { name: /Chấp nhận rủi ro & Tiếp tục lưu/ }));
    await page.waitForTimeout(800);
    await type(page, page.getByPlaceholder(/Chế độ ăn uống, tập luyện/), 'Theo dõi INR sau 5 ngày, không tự dùng thêm thuốc giảm đau.');
    await click(page, page.getByRole('button', { name: /Hoàn Tất & Khóa Bệnh Án/ }));
    await page.waitForTimeout(1500);
    if (await page.locator('.ant-modal-confirm, .ant-modal').first().isVisible().catch(() => false)) {
      await click(page, page.getByRole('button', { name: /Xác nhận|Đồng ý|Khóa|OK/ }).last());
      await page.waitForTimeout(1500);
    }
  });

  await scene(page, 's14_cassandra_sinh_hieu', async () => {
    const rec = mongo(`const r=db.medical_records.find({patientName:${js(patient.fullName)}}).sort({createdAt:-1}).limit(1).toArray()[0]; print(JSON.stringify({visitCode:r.visitCode,patientId:r.patientId,isLocked:r.isLocked,diagnoses:r.diagnoses.map(d=>d.code),prescriptions:r.prescriptions.map(p=>p.name)}))`);
    let pid = '';
    try { pid = JSON.parse(rec.split('\n').pop()!).patientId; } catch { /* hien nguyen van */ }
    await term(page, 'MongoDB medical_records  ·  Cassandra patient_vital_signs', [
      { cmd: `db.medical_records.findOne({patientName:"${patient.fullName}"})`, out: rec },
      { cmd: `SELECT recorded_at, blood_pressure_systolic, blood_pressure_diastolic, heart_rate FROM patient_vital_signs WHERE patient_id='${pid}'`,
        out: cql(`SELECT recorded_at, blood_pressure_systolic, blood_pressure_diastolic, heart_rate FROM clinic_keyspace.patient_vital_signs WHERE patient_id='${pid}' LIMIT 3`) },
    ]);
  });

  // ---------------- Thu ngan
  await scene(page, 's15_thu_ngan', async () => {
    await clearTerm(page);
    await loginAs(page, 'letan', 'Thu ngân');
    await go(page, '/reception/billing', 'Thu ngân');
    const row = page.locator('tr', { hasText: patient.fullName }).first();
    await expect(row).toBeVisible({ timeout: 10_000 });
    await page.waitForTimeout(1000);
    await click(page, row.getByRole('button', { name: /Thu tiền/ }));
    await page.waitForTimeout(1000);
    const cashBtn = page.locator('.payment-modal-card button', { hasText: 'Tiền mặt' }).first();
    if (await cashBtn.isVisible().catch(() => false)) await click(page, cashBtn);
    await click(page, page.locator('.payment-modal-card .quick-pill').first());
    await page.waitForTimeout(800);
    await click(page, page.getByRole('button', { name: /Xác nhận đã thu đủ tiền mặt/ }));
    await page.waitForTimeout(1500);
  });

  await scene(page, 's16_mongo_hoa_don', async () => {
    await term(page, 'MongoDB bills (Decimal128)  ·  stock_transactions', [
      { cmd: `db.bills.findOne({phone:"${patient.phone}"})`,
        out: mongo(`const b=db.bills.find({patientName:${js(patient.fullName)}}).sort({createdAt:-1}).limit(1).toArray()[0]; print(JSON.stringify({billCode:b.billCode,totalAmount:b.totalAmount.toString(),paymentStatus:b.paymentStatus,paymentMethod:b.paymentMethod,stockDeducted:b.stockDeducted}))`) },
      { cmd: 'db.stock_transactions.find().sort({timestamp:-1}).limit(2)',
        out: mongo('db.stock_transactions.find({},{_id:0,drugName:1,type:1,quantityChange:1,balanceAfter:1}).sort({timestamp:-1}).limit(2).forEach(d=>print(JSON.stringify(d)))') },
    ]);
  });

  // ---------------- Benh nhan xem lai
  await scene(page, 's17_benh_nhan_xem', async () => {
    await clearTerm(page);
    await loginAs(page, patient.phone, 'Bệnh nhân', patient.password);
    await go(page, '/patient/records', 'Bệnh nhân – Hồ sơ sức khỏe');
    await expect(page.getByText('I48').first()).toBeVisible({ timeout: 10_000 });
    await page.waitForTimeout(4000);
    await go(page, '/patient/billing', 'Bệnh nhân – Hóa đơn');
  });

  // ---------------- Quan tri
  await scene(page, 's18_quan_tri', async () => {
    await loginAs(page, 'admin', 'Quản trị viên');
    await go(page, '/admin/dashboard', 'Quản trị viên – Bảng điều khiển');
    await page.waitForTimeout(1500);
    await term(page, 'Redis – xếp hạng bác sĩ (sorted set)', [
      { cmd: `ZREVRANGE leaderboard:doctors:${month} 0 4 WITHSCORES`, out: redis('ZREVRANGE', `leaderboard:doctors:${month}`, '0', '4', 'WITHSCORES') },
    ], 'right');
  });

  await scene(page, 's19_nhat_ky', async () => {
    await clearTerm(page);
    await go(page, '/admin/audit-logs', 'Quản trị viên – Nhật ký kiểm toán');
    await click(page, page.locator('.audit-search-btn'));
    await page.waitForTimeout(1500);
    await term(page, 'Cassandra – audit_logs_by_action (phân vùng theo hành động + ngày)', [
      { cmd: `SELECT action_time, actor_id, entity_id, summary FROM audit_logs_by_action WHERE action_type='LOCK' AND log_date='${today}'`,
        out: cql(`SELECT action_time, actor_id, entity_id, summary FROM clinic_keyspace.audit_logs_by_action WHERE action_type='LOCK' AND log_date='${today}' LIMIT 3`) },
    ]);
  });

  // ---------------- Bao mat
  await scene(page, 's20_bao_mat', async () => {
    await clearTerm(page);
    const login = await (await fetch(`${API}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'benhnhan', password: '123456' }) })).json();
    const token = login?.data?.accessToken || '';
    const auth = { Authorization: `Bearer ${token}` };
    const before = (await fetch(`${API}/api/notifications`, { headers: auth })).status;
    const out = (await fetch(`${API}/api/auth/logout`, { method: 'POST', headers: auth })).status;
    const after = (await fetch(`${API}/api/notifications`, { headers: auth })).status;
    await loginAs(page, 'benhnhan', 'Bệnh nhân thử vào trang quản trị');
    await page.goto('/admin/dashboard');
    await page.waitForTimeout(1500);
    await badge(page, 'Bệnh nhân thử vào /admin → bị chặn');
    await term(page, 'JWT thu hồi theo phiên (Redis blacklist)', [
      { cmd: 'GET /api/notifications   (token của benhnhan)', out: `HTTP ${before}` },
      { cmd: 'POST /api/auth/logout', out: `HTTP ${out}` },
      { cmd: 'GET /api/notifications   (dùng lại token cũ)', out: `HTTP ${after}  ← bị từ chối` },
      { cmd: 'Trình duyệt: bệnh nhân mở /admin/dashboard', out: `Bị chuyển về: ${new URL(page.url()).pathname}` },
    ], 'right');
  });

  await scene(page, 's21_kiem_thu', async () => {
    await clearTerm(page);
    await card(page, `
      <div style="font:700 48px Cambria,'Times New Roman',serif;margin-bottom:36px">Kết quả kiểm thử (17/12/2026)</div>
      <div style="display:flex;gap:36px;font-family:Segoe UI">
        ${[['169/169', 'JUnit – đơn vị, tích hợp'], ['118/118', 'API trên 4 CSDL thật'], ['25/25', 'E2E giao diện (Playwright)'], ['28', 'lỗi phát hiện và đã sửa']]
          .map(([n, t]) => `<div style="background:rgba(255,255,255,.1);border-radius:18px;padding:30px 40px;min-width:300px"><div style="font:700 72px Segoe UI;color:#fcd34d">${n}</div><div style="font-size:26px;margin-top:8px">${t}</div></div>`).join('')}
      </div>
      <div style="font-size:26px;margin-top:40px;color:#d1fae5">Cài mới từ đầu · luồng toàn trình 7 bước chỉ bằng giao diện · truy vấn 4 CSDL không lỗi</div>`);
  });

  await scene(page, 's22_han_che', async () => {
    await card(page, `
      <div style="font:700 48px Cambria,'Times New Roman',serif;margin-bottom:30px">Hạn chế và hướng phát triển</div>
      <div style="display:flex;gap:40px;text-align:left;font:26px/1.7 Segoe UI">
        <div style="background:rgba(255,255,255,.1);border-radius:18px;padding:28px 40px;width:700px"><div style="color:#fca5a5;font-weight:700;margin-bottom:10px">Hạn chế</div>
          • Mỗi CSDL chạy một nút, chưa có cụm<br/>• Chưa có sao lưu tự động<br/>• Mã hồ sơ còn sinh theo số bản ghi<br/>• Chưa tích hợp BHYT, chưa có app di động</div>
        <div style="background:rgba(255,255,255,.1);border-radius:18px;padding:28px 40px;width:700px"><div style="color:#86efac;font-weight:700;margin-bottom:10px">Hướng phát triển</div>
          • Replica set MongoDB, cụm Cassandra 3 nút<br/>• Redis Sentinel, Neo4j cluster<br/>• Mã hồ sơ dùng bộ đếm Redis INCR<br/>• Tích hợp bảo hiểm y tế</div></div>
      <div style="font:600 34px Cambria,'Times New Roman',serif;margin-top:50px;color:#fcd34d">Cảm ơn thầy cô đã theo dõi!</div>`);
  });

  fs.writeFileSync(path.join(VIDEO_DIR, 'timeline.json'), JSON.stringify({ patient: patient.fullName, phone: patient.phone, doctor: doctor.name, timeline }, null, 1));
});
