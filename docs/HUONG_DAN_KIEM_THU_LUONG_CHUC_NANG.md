# HƯỚNG DẪN KIỂM THỬ THỦ CÔNG TOÀN BỘ HỆ THỐNG THEO QUY TRÌNH (UC01 – UC24)

Tài liệu này tổng hợp **quy trình kiểm thử từ đầu đến cuối (End-to-End Workflow)** cho toàn bộ **24 Use Case (UC01 – UC24)** cùng các nghiệp vụ bảo mật và đồng bộ 4 cơ sở dữ liệu (**MongoDB, Redis, Cassandra, Neo4j**) của hệ thống **Smart Clinic EMR**. Bạn có thể lần lượt đi theo từng Chặng (Giai đoạn) và tích vào ô `[ ]` khi kiểm tra xong.

---

## 0. CHUẨN BỊ MÔI TRƯỜNG & TÀI KHOẢN TEST

### 0.1. Khởi động hệ thống
1. **4 CSDL Docker**: Đảm bảo `clinic-mongodb`, `clinic-redis`, `clinic-cassandra`, `clinic-neo4j` đều ở trạng thái `healthy`:
   ```powershell
   docker compose up -d
   docker ps --format "table {{.Names}}\t{{.Status}}"
   ```
2. **Reset dữ liệu mẫu sạch (khuyến nghị trước khi test toàn bộ quy trình)**:
   ```bash
   bash scripts/reset_demo_data.sh
   ```
3. **Backend Spring Boot** (cổng `8080`):
   ```powershell
   $env:JAVA_HOME = 'C:\Users\DELL\.jdk\jdk-25\jdk-25.0.2'
   cd backend
   .\mvnw.cmd spring-boot:run
   ```
4. **Frontend Angular** (cổng `4200`):
   ```powershell
   cd frontend
   npm start
   ```

### 0.2. Danh sách tài khoản mẫu (Mật khẩu chung: `123456`)

| Vai trò | Tên đăng nhập | Họ tên | Ghi chú kiểm thử |
|---|---|---|---|
| **Bệnh nhân** | `benhnhan` (hoặc `0977889900`) | Phạm Văn An (`BN-2024-0001`) | Có tiền sử **Dị ứng Penicillin**, hải sản (dùng test cảnh báo dị ứng Neo4j) |
| **Bệnh nhân** | `lan.huong` (hoặc `0988223344`) | Trần Thị Lan Hương (`BN-2024-0002`) | Chưa ghi nhận dị ứng thuốc |
| **Lễ tân / Thu ngân** | `letan` | Nguyễn Thị Mai | Tiếp nhận, cấp số, hàng đợi, thu ngân VietQR / Tiền mặt |
| **Bác sĩ lâm sàng** | `bacsi` | TS.BS Trần Minh Hoàng | Khoa Tim Mạch — Phòng Khám Nội 101 |
| **Bác sĩ lâm sàng** | `mai.lan` | ThS.BS Nguyễn Thị Mai Lan | Khoa Nội Tổng Quát — Phòng Khám Nội 102 |
| **Bác sĩ cận lâm sàng** | `bs.canlamsang` | BS.CKI Nguyễn Minh Khoa | Khoa Cận Lâm Sàng (Xét nghiệm & CĐHA) — Tiếp nhận & trả kết quả CLS |
| **Quản trị viên** | `admin` | Lê Hoàng Sơn | Quản trị tài khoản, kho thuốc, dịch vụ, lịch trực, báo cáo, audit log |

---

## SƠ ĐỒ TỔNG QUAN LUỒNG TEST END-TO-END

```
[Chặng 1: Công khai & Xác thực]
   Trang chủ (/) -> Bảng gọi số (/lobby-display) -> Đăng ký / Quên MK OTP / Đăng nhập
        │
        ▼
[Chặng 2: Cổng Bệnh nhân — Đặt lịch & Hồ sơ (UC01, UC02, UC03, UC08)]
   Cập nhật hồ sơ & đổi MK -> Đặt lịch 15 phút (khóa slot Redis) -> Dời / Hủy lịch
        │
        ▼
[Chặng 3: Quầy Lễ tân — Tiếp nhận & Điều phối (UC09, UC10, UC11, UC12)]
   Check-in lịch hẹn + Tiếp nhận khách vãng lai (tự tạo tài khoản MK 123456) -> Cấp STT -> Điều phối ưu tiên
        │
        ▼
[Chặng 4: Bác sĩ Khám bệnh & Cận lâm sàng (UC14, UC15, UC16, UC17, UC18)]
   Gọi số -> Đo sinh hiệu (Cassandra) -> Chỉ định CLS -> BS CLS trả kết quả -> Chẩn đoán ICD-10
   -> Kê đơn thuốc (Test cảnh báo DDI & Dị ứng Neo4j) -> Khóa EMR & Phụ lục
        │
        ▼
[Chặng 5: Thu ngân & Bệnh nhân Thanh toán + Tra cứu (UC04, UC05, UC06, UC07, UC13)]
   Lập hóa đơn -> Bệnh nhân xem & quét VietQR -> Lễ tân xác nhận VietQR / Tiền mặt (trừ kho)
   -> Bệnh nhân xem lại bệnh án, đơn thuốc, lịch sử khám & thông báo
        │
        ▼
[Chặng 6: Quản trị viên & Kiểm toán (UC19, UC20, UC21, UC22, UC23, UC24)]
   Quản lý tài khoản & Khóa tài khoản (thu hồi JWT) -> Quản lý thuốc & Kho (cảnh báo <= 10, Days of Supply)
   -> Dịch vụ kỹ thuật -> Lịch trực bác sĩ -> Báo cáo thống kê -> Tra cứu Nhật ký kiểm toán (Cassandra)
```

---

## CHẶNG 1: TRANG CÔNG KHAI & XÁC THỰC HỆ THỐNG

### Luồng 1.1: Kiểm tra trang chủ công khai & bảo vệ phân quyền
- **Đường dẫn**: `http://localhost:4200/`
- **Các bước**:
  1. [ ] Mở trình duyệt ẩn danh (hoặc sau khi đăng xuất), truy cập `http://localhost:4200/`.
  2. [ ] Xác nhận hệ thống hiển thị **Trang chủ phòng khám**, **không** tự động đăng nhập sẵn vào bất kỳ vai trò nào.
  3. [ ] Cuộn xem danh sách dịch vụ/phòng khám công khai (dữ liệu tải từ MongoDB `medical_services`), kiểm tra **không** còn chữ `VNPay` (đã đồng bộ sang **VietQR**).
  4. [ ] Thử gõ trực tiếp URL `/admin`, `/doctor`, `/reception/checkin`, `/patient` trên thanh địa chỉ → Xác nhận bị chặn và điều hướng về `/auth/login`.
  5. [ ] Mở `/lobby-display` → Xác nhận màn hình TV sảnh hiển thị số thứ tự đang gọi theo phòng khám mà không cần đăng nhập.

### Luồng 1.2: Đăng ký tài khoản bệnh nhân mới, Quên mật khẩu (OTP Redis) & Đăng nhập sai
- **Đường dẫn**: `/auth/register`, `/auth/forgot-password`, `/auth/login`
- **Các bước**:
  1. [ ] Vào `/auth/register`, nhập thông tin bệnh nhân mới (CCCD 12 số, SĐT hợp lệ, mật khẩu $\ge 6$ ký tự) → Đăng ký thành công và tự đăng nhập vào `/patient`.
  2. [ ] Đăng xuất, thử đăng ký lại cùng SĐT hoặc CCCD vừa tạo → Xác nhận hệ thống báo lỗi trùng lặp.
  3. [ ] Vào `/auth/login`, nhập sai mật khẩu 5 lần liên tiếp cho 1 tài khoản → Xác nhận hệ thống cảnh báo/khóa tạm theo bộ đếm Redis (`auth:login-fail:*`).
  4. [ ] Vào `/auth/forgot-password`, nhập email/SĐT tài khoản → Kiểm tra luồng gửi OTP (lưu trên Redis TTL 5 phút) và đặt lại mật khẩu.

---

## CHẶNG 2: CỔNG BỆNH NHÂN — HỒ SƠ & ĐẶT LỊCH (UC01, UC02, UC03, UC08)

> Đăng nhập bằng tài khoản Bệnh nhân: `benhnhan` / `123456` (Phạm Văn An).

### Luồng 2.1: UC01 — Quản lý tài khoản & Hồ sơ cá nhân
- **Đường dẫn**: `/patient/profile`
- **Các bước**:
  1. [ ] Kiểm tra thanh header góc phải: chỉ hiển thị tên bệnh nhân (**không** còn nhãn `VIP Vàng`).
  2. [ ] Tab **Thông tin hành chính**: sửa địa chỉ / SĐT liên hệ → bấm **Lưu thay đổi** → Xác nhận lưu thành công (không bị kẹt `Đang lưu thông tin...`).
  3. [ ] Tab **Hồ sơ y tế & Dị ứng**: sửa ghi chú bệnh lý hoặc người liên hệ khẩn cấp (thử để trống 1 vài ô không bắt buộc) → bấm **Lưu thay đổi** → Xác nhận thông báo thành công.
  4. [ ] Tab **Thẻ khám bệnh điện tử**: kiểm tra thẻ hiển thị mã BN, CCCD, nhóm máu và **Tiện ích thẻ khám bệnh điện tử** (không còn hạng Vàng/VIP).
  5. [ ] Tab **Đổi mật khẩu**: nhập sai mật khẩu hiện tại → báo lỗi; nhập đúng mật khẩu hiện tại + mật khẩu mới → đổi thành công (nhớ đổi lại `123456` để tiện test tiếp).

### Luồng 2.2: UC02 — Đặt lịch hẹn trực tuyến (Slot 15 phút & Chống trùng Redis)
- **Đường dẫn**: `/patient/booking`
- **Các bước**:
  1. [ ] Chọn **Chuyên khoa** (vd: Khoa Tim Mạch) → Chọn **Bác sĩ** (TS.BS Trần Minh Hoàng).
  2. [ ] Chọn **Ngày khám** (hôm nay hoặc ngày mai có lịch trực) → Xác nhận các khung giờ chia theo **bước 15 phút** (`08:00 - 08:15`, `08:15 - 08:30`, ...).
  3. [ ] Chọn 1 khung giờ còn trống (vd: `10:30 - 10:45`), nhập lý do khám → Xác nhận đặt lịch.
  4. [ ] **Kiểm tra trừ chỗ (1 bệnh nhân / 1 bác sĩ / 1 slot 15 phút)**: Quay lại `/patient/booking`, chọn lại đúng bác sĩ và ngày đó → Xác nhận khung giờ `10:30 - 10:45` vừa đặt **đã hết chỗ / bị vô hiệu hóa**, không thể đặt trùng.

### Luồng 2.3: UC03 — Quản lý lịch hẹn (Dời lịch / Hủy lịch)
- **Đường dẫn**: `/patient` hoặc danh sách lịch hẹn trên cổng Bệnh nhân
- **Các bước**:
  1. [ ] Xem danh sách lịch hẹn sắp tới → thấy lịch hẹn `10:30 - 10:45` vừa đặt ở trạng thái `PENDING` / `CONFIRMED`.
  2. [ ] Thử bấm **Dời lịch** sang khung giờ khác (vd: `10:45 - 11:00`) → Xác nhận khung cũ `10:30 - 10:45` được mở trống trở lại, khung mới được giữ chỗ.
  3. [ ] Tạo thêm 1 lịch hẹn phụ rồi bấm **Hủy lịch** → Xác nhận trạng thái chuyển `CANCELLED` và khung giờ đó trống trở lại.

### Luồng 2.4: UC08 — Nhận thông báo hệ thống
- **Đường dẫn**: Biểu tượng chuông thông báo trên header
- **Các bước**:
  1. [ ] Mở chuông thông báo → Xác nhận có thông báo đặt lịch / dời lịch mới.
  2. [ ] Bấm đọc 1 thông báo và bấm **Đánh dấu đã đọc tất cả** → Xác nhận bộ đếm chưa đọc về `0`.

---

## CHẶNG 3: QUẦY LỄ TÂN — TIẾP NHẬN, KHÁCH VÃNG LAI & ĐIỀU PHỐI (UC09, UC10, UC11, UC12)

> Đăng xuất bệnh nhân, đăng nhập tài khoản Lễ tân: `letan` / `123456`.

### Luồng 3.1: UC09 & UC10 — Tiếp nhận bệnh nhân có lịch hẹn (Check-in) & Quản lý lịch hẹn
- **Đường dẫn**: `/reception/checkin` (Tab **Lịch hẹn hôm nay**)
- **Các bước**:
  1. [ ] Tìm lịch hẹn của **Phạm Văn An** vừa đặt ở Chặng 2 (nếu đặt cho hôm nay) hoặc lịch hẹn mẫu hôm nay.
  2. [ ] Bấm **Tiếp nhận / Check-in** → Chọn phòng khám & xác nhận cấp số thứ tự.
  3. [ ] Xác nhận hiển thị **Phiếu số thứ tự K80** (mã số vd `A-0xx`, tên phòng khám, bác sĩ, giờ dự kiến).
  4. [ ] Xác nhận trạng thái lịch hẹn chuyển sang `CHECKED_IN` và không thể check-in trùng lần 2.

### Luồng 3.2: UC09 & UC12 — Tiếp nhận Khách vãng lai (Chưa có tài khoản & Chưa đặt lịch)
- **Đường dẫn**: `/reception/checkin` (Tab **Tiếp Nhận Vãng Lai (Walk-in)**)
- **Các bước**:
  1. [ ] Nhập SĐT / CCCD chưa tồn tại vào ô tìm kiếm → Không tìm thấy hồ sơ.
  2. [ ] Bấm **Tạo hồ sơ mới**, điền: CCCD 12 số mới, Họ tên (vd: `Nguyễn Văn Khách`), Ngày sinh, Giới tính, SĐT (vd: `0912345678`), Địa chỉ, Tiền sử dị ứng.
  3. [ ] Quan sát ghi chú trên modal: *Hệ thống tự động kích hoạt tài khoản theo SĐT với mật khẩu mặc định `123456`*. Bấm **Lưu Hồ Sơ & Tiếp Nhận**.
  4. [ ] Xác nhận hệ thống tự chọn ngay `Nguyễn Văn Khách` ở tab Walk-in → Chọn **Phòng Khám Nội 101**, mức ưu tiên `Thường` (hoặc `Ưu tiên` — không còn chữ VIP) → Bấm **Cấp số thứ tự**.
  5. [ ] *(Kiểm tra chéo)* Mở 1 tab ẩn danh, vào `/auth/login`, đăng nhập bằng SĐT `0912345678` / mật khẩu `123456` → Xác nhận đăng nhập thành công vào Cổng Bệnh nhân!

### Luồng 3.3: UC12 — Quản lý & cập nhật hồ sơ bệnh nhân tại quầy
- **Đường dẫn**: `/reception/patients`
- **Các bước**:
  1. [ ] Tìm kiếm bệnh nhân theo tên, mã BN, CCCD hoặc SĐT.
  2. [ ] Mở chỉnh sửa hồ sơ 1 bệnh nhân, cập nhật tiền sử dị ứng / địa chỉ → Lưu thành công.
  3. [ ] Thử sửa CCCD trùng với bệnh nhân khác → Xác nhận hệ thống chặn và báo lỗi trùng CCCD.

### Luồng 3.4: UC11 — Điều phối hàng đợi phòng khám
- **Đường dẫn**: `/reception/queue`
- **Các bước**:
  1. [ ] Xem danh sách phiếu đang chờ (`WAITING`) theo từng phòng khám.
  2. [ ] Chọn 1 phiếu và bấm **Đưa lên ưu tiên / Đổi vị trí** (hoặc chuyển sang `SKIPPED` / gọi lại) → Xác nhận thứ tự `sortOrder` cập nhật và đồng bộ với màn hình `/lobby-display`.

---

## CHẶNG 4: BÁC SĨ KHÁM BỆNH, CẬN LÂM SÀNG & KÊ ĐƠN AN TOÀN (UC14, UC15, UC16, UC17, UC18)

> Đăng nhập tài khoản Bác sĩ lâm sàng: `bacsi` / `123456` (TS.BS Trần Minh Hoàng — Phòng Khám Nội 101).

### Luồng 4.1: UC14 — Gọi số & Khám bệnh (Sinh hiệu Cassandra + Chẩn đoán ICD-10 MongoDB)
- **Đường dẫn**: `/doctor/queue` → `/doctor/workspace`
- **Các bước**:
  1. [ ] Tại `/doctor/queue`, thấy danh sách bệnh nhân đang chờ tại Phòng Khám Nội 101 (gồm **Phạm Văn An** vừa check-in).
  2. [ ] Bấm **Gọi khám** → Trạng thái phiếu chuyển từ `WAITING` sang `IN_PROGRESS` (đồng thời gửi thông báo cho bệnh nhân và hiển thị trên `/lobby-display`).
  3. [ ] Hệ thống mở `/doctor/workspace` cho bệnh nhân đang khám:
     - Nhập **Sinh hiệu**: Mạch (`82`), Huyết áp (`130/85`), Nhiệt độ (`36.8`), SpO2 (`98`), Cân nặng, Chiều cao → Lưu (ghi chuỗi thời gian vào **Cassandra `patient_vital_signs`**).
     - Nhập **Lý do khám** và **Triệu chứng lâm sàng**.
     - Tìm và chọn **Mã bệnh ICD-10** (vd: gõ `I10` - Tăng huyết áp hoặc `J00` - Viêm mũi họng cấp; dữ liệu tải từ MongoDB `icd10_codes`).

### Luồng 4.2: UC16 & UC17 — Chỉ định Cận lâm sàng & Luồng chuyển phòng CLS
- **Đường dẫn**: `/doctor/workspace` → (chuyển tài khoản `bs.canlamsang`) → `/doctor/clinical-room` → quay lại `bacsi`
- **Các bước**:
  1. [ ] Trong `/doctor/workspace`, thêm **2 chỉ định cận lâm sàng** ở 2 nhóm/phòng khác nhau (vd: `Điện tâm đồ 12 chuyển đạo (ECG)` và `Tổng phân tích tế bào máu (CBC)`).
  2. [ ] Bấm **Lưu & Chuyển thực hiện Cận lâm sàng** → Xác nhận trạng thái phiếu khám chuyển sang `WAITING_RESULTS`.
  3. [ ] Đăng nhập tài khoản **Bác sĩ Cận lâm sàng**: `bs.canlamsang` / `123456`, vào `/doctor/clinical-room`:
     - Xác nhận thấy danh sách bệnh nhân chờ thực hiện CLS (gồm cả bệnh nhân vừa đẩy sang và ca mẫu `A-012` Đặng Kim Chi).
     - Nhập kết quả cho dịch vụ thứ 1 → Lưu kết quả (phiếu vẫn giữ `WAITING_RESULTS` vì còn dịch vụ thứ 2 chưa xong).
     - Nhập kết quả cho dịch vụ thứ 2 → Lưu kết quả → Xác nhận hệ thống tự động chuyển phiếu khám sang trạng thái **`RESULTS_READY`** và gửi thông báo cho bệnh nhân/bác sĩ!
  4. [ ] Đăng nhập lại `bacsi` / `123456`, mở lại ca khám của bệnh nhân từ `/doctor/queue` → Xác nhận thấy đủ kết quả CLS đã trả về trên `/doctor/workspace`.

### Luồng 4.3: UC18 — Kê đơn thuốc & Cảnh báo tương tác DDI / Dị ứng (Neo4j)
- **Đường dẫn**: `/doctor/workspace` (phần Đơn thuốc)
- **Các bước**:
  1. [ ] **Test cảnh báo Dị ứng thuốc (Neo4j)**: Với bệnh nhân **Phạm Văn An** (có tiền sử dị ứng `Penicillin`), thử kê thuốc chứa nhóm Penicillin (vd: `Augmentin` / `Amoxicillin`) → Xác nhận hệ thống bật **Cảnh báo dị ứng đỏ** từ đồ thị Neo4j.
  2. [ ] **Test cảnh báo Tương tác thuốc DDI (Neo4j)**: Thử kê cặp thuốc có tương tác nặng (vd: `Warfarin` + `Aspirin` hoặc `Clopidogrel` + `Omeprazole`) → Xác nhận hiển thị cảnh báo mức độ tương tác (`MAJOR`/`CONTRAINDICATED`) và nút **Gợi ý thuốc thay thế an toàn**.
  3. [ ] Chọn thuốc thay thế an toàn (vd: thay thuốc không xung đột), nhập số lượng, liều dùng, số ngày tái khám (`followUpDays`, vd: `14` ngày) và lời dặn bác sĩ.

### Luồng 4.4: UC15 — Hoàn tất khám, Khóa hồ sơ EMR & Phụ lục bệnh án
- **Đường dẫn**: `/doctor/workspace` → `/doctor/history`
- **Các bước**:
  1. [ ] Bấm **Hoàn tất khám & Khóa bệnh án EMR** → Xác nhận:
     - Phiếu hàng đợi chuyển sang `COMPLETED`.
     - Bệnh án bị khóa (`isLocked = true`), **không** cho phép sửa trực tiếp chẩn đoán/đơn thuốc cũ.
     - Tự động tạo **Hóa đơn viện phí** ở trạng thái `UNPAID` chuyển sang quầy Thu ngân.
  2. [ ] Vào `/doctor/history`, mở lại bệnh án vừa khóa → Thử bổ sung **Phụ lục bệnh án (Addendum)** → Xác nhận phụ lục được gắn thêm mà không ghi đè nội dung gốc đã khóa.

---

## CHẶNG 5: THU NGÂN & BỆNH NHÂN THANH TOÁN VIETQR + TRA CỨU (UC04, UC05, UC06, UC07, UC13)

### Luồng 5.1: UC07 — Bệnh nhân xem hóa đơn & tạo mã VietQR
- **Đường dẫn**: Đăng nhập `benhnhan` / `123456` → `/patient/billing`
- **Các bước**:
  1. [ ] Kiểm tra danh sách hóa đơn → Thấy hóa đơn mới ở trạng thái `UNPAID` với đầy đủ chi tiết: tiền khám, dịch vụ CLS, tiền thuốc.
  2. [ ] Bấm nút **Thanh Toán Qua VietQR** → Xác nhận mở modal hiển thị **Ảnh mã QR VietQR**, tên ngân hàng, số tài khoản, số tiền chính xác và nội dung chuyển khoản (không bị lỗi 403).

### Luồng 5.2: UC13 — Lễ tân Thu ngân xác nhận thanh toán VietQR / Tiền mặt & Trừ kho tự động
- **Đường dẫn**: Đăng nhập `letan` / `123456` → `/reception/billing`
- **Các bước**:
  1. [ ] Kiểm tra màn hình Thu ngân: tiêu đề, thẻ KPI (`Thanh toán qua VietQR`), nhãn phương thức đều đồng bộ **VietQR** và **Tiền mặt**.
  2. [ ] Chọn hóa đơn `UNPAID` vừa tạo → Mở bảng thanh toán:
     - **Cách A (VietQR)**: Bấm tạo mã VietQR → Bấm **Xác nhận đã nhận tiền VietQR**.
     - **Cách B (Tiền mặt)**: Chọn 1 hóa đơn chưa thu khác → Bấm **Thu tiền mặt**.
  3. [ ] Xác nhận sau khi thu tiền thành công:
     - Trạng thái hóa đơn chuyển sang `PAID`, phương thức ghi `VIETQR` (hoặc `CASH`).
     - Tồn kho thuốc trong đơn được **trừ tự động** trong MongoDB (`pharmacy_drugs` + phát sinh bản ghi xuất kho `stock_transactions`).
     - Phát sinh bản ghi kiểm toán `PAY_VIETQR` (hoặc `PAY_CASH`) trong Cassandra.

### Luồng 5.3: UC04, UC05, UC06 — Bệnh nhân theo dõi lượt khám & tra cứu hồ sơ, lịch sử
- **Đường dẫn**: Đăng nhập `benhnhan` / `123456` → `/patient/queue`, `/patient/records`, `/patient/billing`
- **Các bước**:
  1. [ ] Vào `/patient/queue` (**UC04**): kiểm tra trạng thái lượt khám trong ngày (`WAITING` / `IN_PROGRESS` / `WAITING_RESULTS` / `RESULTS_READY` / `COMPLETED`).
  2. [ ] Vào `/patient/records` (**UC05 & UC06**):
     - Lọc lịch sử khám theo chuyên khoa / bác sĩ / thời gian.
     - Mở chi tiết lần khám vừa hoàn tất → Xác nhận hiển thị đầy đủ sinh hiệu, chẩn đoán ICD-10, kết quả CLS, đơn thuốc, lời dặn và lịch tái khám.
  3. [ ] Vào `/patient/billing` (**UC07**): xác nhận hóa đơn vừa thanh toán đã chuyển sang trạng thái `PAID` (Đã thanh toán).

---

## CHẶNG 6: QUẢN TRỊ VIÊN & KIỂM TOÁN HỆ THỐNG (UC19 – UC24)

> Đăng nhập tài khoản Quản trị viên: `admin` / `123456`.

### Luồng 6.1: UC19 — Quản lý tài khoản nhân viên, bệnh nhân & Khóa tài khoản thu hồi JWT
- **Đường dẫn**: `/admin/users` và `/admin/patients`
- **Các bước**:
  1. [ ] Tại `/admin/users`: Tạo mới 1 tài khoản nhân viên (vd: Lễ tân hoặc Bác sĩ), phân quyền RBAC → Lưu thành công.
  2. [ ] Tại `/admin/patients`: Kiểm tra bảng danh sách tài khoản bệnh nhân (**không** còn cột/bộ lọc/thẻ KPI hạng Vàng/Bạc/VIP).
  3. [ ] **Test bảo mật thu hồi phiên ngay lập tức**:
     - Mở tab ẩn danh đăng nhập tài khoản bệnh nhân `lan.huong` / `123456`.
     - Tại tab Admin (`/admin/patients`), bấm **Khóa tài khoản** của `lan.huong`.
     - Quay lại tab ẩn danh của `lan.huong` bấm tải lại trang hoặc gọi API bất kỳ → Xác nhận token bị thu hồi ngay (Redis blacklist) và buộc đăng xuất!
     - Mở khóa lại tài khoản `lan.huong` sau khi test xong.

### Luồng 6.2: UC20 & UC21 — Quản lý danh mục thuốc, Tồn kho & Dự báo ngày hết thuốc
- **Đường dẫn**: `/admin/pharmacy`
- **Các bước**:
  1. [ ] Thêm 1 thuốc mới vào danh mục (**UC20**) → Kiểm tra thuốc xuất hiện trong danh sách (và tự đồng bộ node thuốc sang đồ thị Neo4j).
  2. [ ] Thực hiện **Nhập kho (+)** và **Điều chỉnh xuất/hủy (-)** (**UC21**) → Xác nhận tồn kho cập nhật và có lịch sử biến động kho.
  3. [ ] Kiểm tra cảnh báo tồn kho thấp (`stockQuantity <= 10`) và chỉ số **Dự báo số ngày hết thuốc (Days of Supply)** hiển thị rõ cho các thuốc tiêu thụ nhanh.

### Luồng 6.3: UC22 — Quản lý danh mục dịch vụ kỹ thuật & bảng giá
- **Đường dẫn**: `/admin/services`
- **Các bước**:
  1. [ ] Tạo mới 1 dịch vụ kỹ thuật (chọn loại `KHÁM BỆNH` / `XÉT NGHIỆM` / `CẬN LÂM SÀNG`, phòng thực hiện, giá tiền).
  2. [ ] Sửa giá hoặc bật/tắt trạng thái hoạt động (`active`) của 1 dịch vụ → Kiểm tra thay đổi phản ánh ngay trên trang chủ công khai và màn hình chỉ định của Bác sĩ.

### Luồng 6.4: UC23 — Quản lý phân ca & Lịch trực bác sĩ
- **Đường dẫn**: `/admin/schedules`
- **Các bước**:
  1. [ ] Tạo mới 1 ca trực cho bác sĩ (chọn Bác sĩ, Ngày, Ca `MORNING` / `AFTERNOON` / `EVENING`, Phòng khám).
  2. [ ] Thử tạo trùng cùng bác sĩ + ngày + ca hoặc trùng phòng khám + ngày + ca → Xác nhận hệ thống kiểm tra xung đột và báo lỗi.
  3. [ ] Xác nhận ca trực vừa tạo xuất hiện trên màn hình đặt lịch `/patient/booking`.

### Luồng 6.5: UC24 — Báo cáo thống kê & Tra cứu Nhật ký kiểm toán (Cassandra)
- **Đường dẫn**: `/admin/dashboard` và `/admin/audit-logs`
- **Các bước**:
  1. [ ] Vào `/admin/dashboard` (**UC24**):
     - Kiểm tra KPI doanh thu, tổng lượt khám, biểu đồ doanh thu theo phương thức (Tiền mặt vs VietQR), bảng xếp hạng bác sĩ trong tháng (lấy từ Redis Sorted Set `leaderboard:doctors:*`), danh sách nhắc lịch tái khám.
  2. [ ] Vào `/admin/audit-logs`:
     - Lọc theo thao tác **`PAY_VIETQR (Thanh toán VietQR)`** → Xác nhận hiển thị đầy đủ các bản ghi thanh toán VietQR (cả dữ liệu mẫu và hóa đơn vừa thu ở Chặng 5).
     - Lọc theo đối tượng (`BILL`, `EMR`, `PATIENT`) hoặc theo nhân viên (`letan`, `bacsi`, `admin`) → Xác nhận nhật ký ghi nhận đầy đủ mọi thao tác bạn vừa thực hiện trong suốt quy trình test.

---

## PHỤ LỤC: CHECKLIST ĐỐI CHIẾU NHANH 4 CSDL SAU KHI TEST

Nếu muốn kiểm chứng trực tiếp dữ liệu thật đã ghi vào 4 CSDL sau khi test xong:
- **MongoDB Compass** (`mongodb://localhost:27017/clinic_db`): kiểm tra document mới trong `patients`, `appointments`, `queue_tickets`, `medical_records`, `bills`, `stock_transactions`.
- **Redis Insight** (`127.0.0.1:6379`): kiểm tra các key `slot:lock:*`, `counter:ticket:*`, `leaderboard:doctors:*`, `auth:sessions:*`, `auth:blacklist:*`.
- **Cassandra (`docker exec -it clinic-cassandra cqlsh`)**:
  ```sql
  USE clinic_keyspace;
  SELECT patient_id, recorded_at, heart_rate, systolic_bp FROM patient_vital_signs LIMIT 10;
  SELECT action, event_date, actor, entity_type, summary FROM audit_logs_by_action WHERE action = 'PAY_VIETQR' LIMIT 10;
  ```
- **Neo4j Browser** (`http://localhost:7474`, user `neo4j` / pass `clinic12345`):
  ```cypher
  MATCH (d:Drug)-[r:CONTAINS_INGREDIENT]->(ai:ActiveIngredient) RETURN d, r, ai LIMIT 25;
  ```
