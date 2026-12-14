# KỊCH BẢN DEMO — HỆ THỐNG QUẢN LÝ PHÒNG KHÁM ĐA KHOA (SMART CLINIC)

> **Nhóm 29 — Đồ án môn NoSQL**
> Hình thức: demo như trình bày với khách hàng (phòng khám), kết hợp "mở nắp" cho giảng viên xem dữ liệu trong 4 CSDL NoSQL.
> Thời lượng gợi ý: **30 phút demo + 10 phút hỏi đáp**.
>
> **Mạch câu chuyện:** đi trọn **một ca khám của một bệnh nhân mới** — từ lúc chị **Ngô Thị Hạnh** tự tạo tài khoản trên web, khai hồ sơ, đặt lịch, đến quầy lấy số, vào khám, thanh toán và xem lại kết quả. Sau đó chuyển sang góc nhìn Quản trị và phần bảo mật.

---

## 0. Thông điệp chính cần truyền tải

1. **Một ca khám trọn vẹn chạy thật trên giao diện:** đăng ký → khai hồ sơ → đặt lịch → tiếp đón, cấp số → bác sĩ khám, kê đơn → thu ngân → bệnh nhân xem kết quả.
2. **Mỗi CSDL NoSQL giải đúng một bài toán (Polyglot Persistence):**

| CSDL | Vai trò trong phòng khám | Điểm sẽ chỉ ra khi demo |
|---|---|---|
| **MongoDB 7.0** | Hồ sơ bệnh nhân, lịch hẹn, bệnh án EMR (document nhúng), hóa đơn, kho thuốc | Bệnh án đọc bằng 1 lần truy vấn; schema linh hoạt có `$jsonSchema` kiểm soát |
| **Redis 7.4** | Giữ chỗ slot, cấp số thứ tự, OTP, bảng xếp hạng bác sĩ, blacklist JWT, đếm đăng nhập sai | `SET NX EX`, `INCR`, `ZSET`, TTL tự hết hạn |
| **Cassandra 4.1** | Sinh hiệu theo thời gian, nhật ký kiểm toán (Audit Log) | Ghi append-only, 3 bảng query-first ghi bằng `LOGGED BATCH` |
| **Neo4j 5.26** | Đồ thị tri thức thuốc: tương tác thuốc, chống chỉ định, thuốc thay thế | Duyệt quan hệ Drug → ActiveIngredient → INTERACTS_WITH |

3. **Hệ thống an toàn và đúng quy tắc nghiệp vụ:** kiểm tra dữ liệu nhập ở cả giao diện lẫn backend, phân quyền theo vai trò, chặn xem dữ liệu người khác (IDOR), khóa tạm khi đăng nhập sai 5 lần, không đặt lịch vào giờ đã qua, không check-in hai lần, bệnh án đã khóa không sửa được, không thu tiền khi kho không đủ thuốc.

---

## 1. Phân vai trong nhóm

| Vai | Việc làm | Màn hình |
|---|---|---|
| **Người dẫn (MC)** | Kể câu chuyện, đọc lời dẫn, trả lời hỏi đáp | — |
| **Người thao tác giao diện** | Thao tác lần lượt các vai trò | 4 cửa sổ trình duyệt riêng (ẩn danh hoặc 4 profile) |
| **Người "mở nắp" CSDL** | Chạy lệnh mongosh / redis-cli / cqlsh / Neo4j Browser ngay sau mỗi cảnh | Terminal + Neo4j Browser |

> Mẹo: mở sẵn 4 cửa sổ trình duyệt riêng cho **Bệnh nhân (chị Hạnh), Lễ tân, Bác sĩ, Quản trị** — JWT lưu theo từng trình duyệt nên không phải đăng xuất/đăng nhập liên tục. Đặt 4 cửa sổ cạnh nhau để giảng viên thấy trạng thái cập nhật chéo giữa các vai.

---

## 2. Chuẩn bị trước buổi demo (làm trước 30–45 phút)

### 2.1. Khởi động hạ tầng

```bash
cd clinic-management
docker compose up -d
docker compose ps          # đợi mongodb, redis, cassandra, neo4j ở trạng thái healthy
```

Cassandra cần 1–2 phút để sẵn sàng; container `clinic-cassandra-init` và `clinic-neo4j-init` chạy xong sẽ tự dừng (bình thường).

### 2.2. Nạp lại toàn bộ dữ liệu mẫu — tự dịch sang ngày demo

Chạy bằng Git Bash tại thư mục gốc dự án (cần Python 3):

```bash
bash scripts/reset_demo_data.sh                # "hôm nay" của dữ liệu = ngày chạy lệnh  (dùng cách này)
bash scripts/reset_demo_data.sh 2026-12-20     # hoặc chỉ định ngày demo cụ thể
```

- Script xóa dữ liệu cũ rồi nạp lại MongoDB (11 collection), Cassandra (16 bản ghi sinh hiệu + 20 sự kiện Audit Log) và Redis (bảng xếp hạng bác sĩ, bộ đếm số thứ tự...). Validator `$jsonSchema` của MongoDB giữ nguyên.
- Dữ liệu mẫu gốc dựng quanh ngày 05/12/2026; `scripts/tools/shift_demo_dates.py` **tự dịch mọi ngày tháng sang ngày demo**, nên 6 phiếu hàng đợi buổi sáng, ca trực, lịch hẹn 10:00 của anh An, doanh thu "hôm nay" luôn khớp với ngày chạy lệnh.
- **Không** chạy kèm `| head` hay `| less` (script sẽ bị ngắt giữa chừng).
- Chạy xong thì **khởi động lại backend** để xóa cache trong bộ nhớ.

### 2.3. Chạy backend (chế độ NoSQL)

IntelliJ: Run cấu hình `BackendApplication` (đã có sẵn VM options). Hoặc dòng lệnh:

```powershell
cd backend
$env:JAVA_HOME="C:\Program Files\Java\jdk-21"
Remove-Item Env:JRE_HOME -ErrorAction SilentlyContinue
.\mvnw.cmd spring-boot:run          # clinic.storage=nosql trong application.properties
```

Kiểm tra: `http://localhost:8080` phản hồi; log khởi động không có lỗi kết nối 4 CSDL. Chỉ chạy **một** backend (cổng 8080).

### 2.4. Chạy frontend

```bash
cd frontend
npm start                  # ng serve → http://localhost:4200
```

### 2.5. Chạy bộ kiểm thử trước giờ G (khuyến nghị — ~3 phút)

Để chắc chắn mọi luồng nghiệp vụ còn chạy đúng trên máy demo:

```bash
# 1) Unit/Integration backend (không cần CSDL)
cd backend && ./mvnw clean test                         # kỳ vọng: 163 tests, 0 failures

# 2) API thật trên 4 CSDL (backend đang chạy ở 8080)
cd tests/api && python -m pytest -q                      # kỳ vọng: 80 passed

# 3) E2E giao diện (backend + frontend đang chạy)
cd tests/e2e && npx playwright test --reporter=line     # kỳ vọng: 12 passed
```

> ⚠️ Bộ API và E2E **tạo thêm dữ liệu thật** (bệnh nhân thử, lịch hẹn, phiếu, hóa đơn, trừ kho). Chạy xong **phải chạy lại bước 2.2** để Dashboard và hàng đợi về đúng số liệu mẫu, rồi khởi động lại backend.

### 2.6. Mở sẵn các công cụ "mở nắp"

| Công cụ | Lệnh / địa chỉ |
|---|---|
| MongoDB | `docker exec -it clinic-mongodb mongosh clinic_db` |
| Redis | `docker exec -it clinic-redis redis-cli` |
| Cassandra | `docker exec -it clinic-cassandra cqlsh` → `USE clinic_keyspace;` |
| Neo4j | Trình duyệt `http://localhost:7474` — đăng nhập `neo4j / clinic12345` |
| Script truy vấn | Thư mục `scripts/` (01 → 04 theo từng CSDL, có bản chia theo tính năng) |

### 2.7. Tài khoản & dữ liệu dùng trong buổi demo

**Bệnh nhân mới sẽ tạo trong buổi demo (chuẩn bị sẵn để gõ cho nhanh):**

| Trường | Giá trị |
|---|---|
| Họ và tên | **Ngô Thị Hạnh** |
| Số điện thoại | `0912345678` *(nếu đã dùng ở lần tập trước → đổi 2 số cuối, hoặc chạy lại bước 2.2)* |
| Email | `hanh.ngo@gmail.com` *(đổi tương ứng nếu trùng)* |
| Ngày sinh | `14/03/1972` — Giới tính: Nữ |
| Mật khẩu | `Hanh@2026` |
| CCCD | `001172012345` (12 số) |
| Nhóm máu | O+ |
| Dị ứng | **Penicillin** — nổi mẩn, khó thở |
| Tiền sử | Rung nhĩ, đang dùng Sintrom (Warfarin) theo đơn tuyến trên |

**Tài khoản có sẵn** (bản ghi thật trong MongoDB `staff_accounts` / `patients`, mật khẩu băm BCrypt):

| Vai trò | Username | Mật khẩu | Ghi chú |
|---|---|---|---|
| Lễ tân / Thu ngân | `letan` | `123456` | Nguyễn Thị Mai (usr-rec-01) |
| Bác sĩ | `bacsi` | `123456` | TS.BS Trần Minh Hoàng (usr-doc-01) — Khoa Tim Mạch, Phòng Khám Nội 101 |
| Quản trị viên | `admin` | `123456` | Lê Hoàng Sơn (usr-adm-01) |
| Quản trị viên thứ hai | `quan.do` | `123456` | Đỗ Minh Quân (usr-adm-02) — dùng ở Cảnh 8 |
| Bệnh nhân có sẵn | `benhnhan` | `123456` | Phạm Văn An (usr-pat-01, SĐT 0977889900), có lịch hẹn 10:00 hôm nay — dùng cho phần IDOR và phương án dự phòng |
| Bệnh nhân khác | `lan.huong` | `123456` | Trần Thị Lan Hương (usr-pat-02) — dùng cho khóa / đặt lại mật khẩu |
| Thử khóa tạm (BR-30) | `ngoc.vo` | (gõ sai) | Lễ tân Võ Thị Bích Ngọc (usr-rec-03) |
| Nhân viên đã bị khóa sẵn | `duy.tran` | — | usr-rec-04, trạng thái LOCKED |

### 2.8. Checklist trước giờ G

- [ ] 4 container NoSQL healthy; backend (8080) và frontend (4200) chạy.
- [ ] Đã chạy bộ kiểm thử (2.5) → **chạy lại `reset_demo_data.sh`** → khởi động lại backend.
- [ ] Đăng nhập thử `letan`, `bacsi`, `admin` (rồi để sẵn ở 3 cửa sổ). Cửa sổ thứ 4 mở sẵn `http://localhost:4200/auth/register`.
- [ ] Giờ demo **trước 16:30** (để còn khung giờ khám trong ngày). Muộn hơn → dùng phương án ở mục 5.
- [ ] Tăng cỡ chữ terminal, tắt thông báo máy, cắm sạc.
- [ ] **Không** dùng `letan`, `bacsi`, `admin` cho phần thử đăng nhập sai (tránh tự khóa mình 15 phút).

---

## 3. Phân bổ thời gian

| # | Phần | Thời lượng |
|---|---|---|
| 0 | Mở đầu: bài toán phòng khám & kiến trúc | 2 phút |
| 1 | Cảnh 1 — Chị Hạnh tự tạo tài khoản (kèm kiểm tra dữ liệu nhập) | 3 phút |
| 2 | Cảnh 2 — Khai hồ sơ sức khỏe & dị ứng | 2 phút |
| 3 | Cảnh 3 — Đặt lịch khám online (giữ chỗ Redis) | 3 phút |
| 4 | Cảnh 4 — Lễ tân tiếp đón, cấp số, hàng đợi, màn hình sảnh | 4 phút |
| 5 | Cảnh 5 — Bác sĩ khám, kê đơn, cảnh báo tương tác & dị ứng | 6 phút |
| 6 | Cảnh 6 — Thu ngân thanh toán, trừ kho, xuất sổ Excel | 3 phút |
| 7 | Cảnh 7 — Chị Hạnh xem kết quả, hóa đơn, thông báo | 2 phút |
| 8 | Cảnh 8 — Quản trị: Dashboard, kho, nhân sự, bệnh nhân, Audit Log | 3 phút |
| 9 | Cảnh 9 — Bảo mật & quy tắc nghiệp vụ | 2 phút |
| 10 | Kết quả kiểm thử, tổng kết | 1 phút |
|   | Hỏi đáp | 10 phút |

---

## 4. KỊCH BẢN CHI TIẾT

### Phần mở đầu (2 phút)

**Lời dẫn:**
> "Phòng khám đa khoa hiện gặp 4 vấn đề: giờ cao điểm nhiều người đặt cùng một khung giờ dễ trùng lịch; lấy số thủ công gây lộn xộn; bác sĩ kê đơn khó nhớ hết tương tác thuốc và dị ứng của bệnh nhân; và cần lưu vết mọi thao tác trên bệnh án để kiểm tra khi có khiếu nại. Hôm nay nhóm sẽ đi cùng một bệnh nhân mới — chị Ngô Thị Hạnh — từ lúc chị tạo tài khoản đến lúc khám xong, để thấy Smart Clinic giải quyết 4 vấn đề đó bằng 4 CSDL NoSQL."

**Thao tác:** mở hình kiến trúc (`docs/POLYGLOT_PERSISTENCE_ARCHITECTURE.md`), chỉ nhanh:
- Frontend Angular 22 + NG-ZORRO → Backend Spring Boot 4 (Java 21) → 4 CSDL.
- JWT HS256, 4 vai trò: Bệnh nhân, Lễ tân, Bác sĩ, Quản trị.

---

### Cảnh 1 — Chị Hạnh tự tạo tài khoản bệnh nhân (3 phút)

**Câu chuyện:** Chị Hạnh, 54 tuổi, hay hồi hộp, tim đập nhanh. Con gái chị tìm thấy website phòng khám và giúp chị đăng ký khám online.

Cửa sổ **Bệnh nhân**:

| Bước | Thao tác | Kết quả trên màn hình | Điều cần nói |
|---|---|---|---|
| 1.1 | Mở `http://localhost:4200/services` (chưa đăng nhập) | Bảng giá dịch vụ: khám Tim mạch 300.000đ, ECG 120.000đ... | Trang công khai, dữ liệu từ MongoDB `medical_services`. |
| 1.2 | Mở `/auth/register` — màn hình **"Đăng Ký Tài Khoản Bệnh Nhân"** | Form: Họ và tên, Số điện thoại, Địa chỉ Email, Ngày tháng năm sinh, Giới tính, Mật khẩu truy cập, Xác nhận mật khẩu | |
| 1.3 | **Cố ý nhập sai** để cho xem kiểm tra dữ liệu: SĐT `12345`; Email `hanh.ngo@`; Ngày sinh: mở lịch, thử chọn **ngày mai**; Mật khẩu `12345` (5 ký tự); Xác nhận mật khẩu khác | Báo lỗi ngay dưới từng ô: SĐT phải 10 số bắt đầu bằng 0; email không hợp lệ; lịch **không cho chọn ngày tương lai**; mật khẩu tối thiểu 6 ký tự; mật khẩu xác nhận không khớp. Nút đăng ký chưa bấm được. | "Kiểm tra 2 lớp: giao diện chặn ngay, và **backend kiểm tra lại** (Bean Validation) — gọi API thẳng bằng Postman với dữ liệu sai vẫn bị trả về 400." |
| 1.4 | *(Tùy chọn, 20 giây)* Nhập SĐT `0977889900` (của anh An, đã có tài khoản) cùng các ô hợp lệ → đăng ký | Báo **"Số điện thoại 0977889900 đã được đăng ký. Vui lòng đăng nhập."** | Không cho một SĐT/email/CCCD tạo hai hồ sơ. |
| 1.5 | Nhập đúng dữ liệu chị Hạnh (bảng 2.7) → bấm **"Đăng Ký Hồ Sơ"** | Đăng nhập luôn, chuyển vào trang tổng quan bệnh nhân `/patient` | Tài khoản bệnh nhân là một document trong `patients`; mật khẩu lưu **băm BCrypt**, không lưu bản rõ. |

**Mở nắp — MongoDB:**

```js
db.patients.find({ fullName: "Ngô Thị Hạnh" }, { password: 1, phone: 1, email: 1, status: 1 }).pretty()
// password là chuỗi băm BCrypt ($2a$...), không phải mật khẩu thật
```

---

### Cảnh 2 — Chị Hạnh khai hồ sơ sức khỏe & dị ứng (2 phút)

| Bước | Thao tác | Kết quả | Điều cần nói |
|---|---|---|---|
| 2.1 | Menu **Hồ sơ cá nhân** (`/patient/profile`) | Khu **"Thông tin hành chính & Liên hệ"** đã điền sẵn họ tên, SĐT, email, ngày sinh từ lúc đăng ký | |
| 2.2 | Ô **"Số CCCD / Định danh cá nhân (12 số)"**: thử nhập `00117201` (8 số) | Báo lỗi CCCD phải 12 số (hoặc CMND cũ 9 số) | Cùng quy tắc ở cả backend. |
| 2.3 | Sửa thành `001172012345`; nhập địa chỉ thường trú | Hợp lệ | |
| 2.4 | Khu **"Hồ sơ sức khỏe & Tiền sử dị ứng"**: Nhóm máu **O+**; **"Tiền sử dị ứng thuốc & Thực phẩm"** = **Penicillin**; Tiền sử bệnh = *Rung nhĩ, đang dùng Sintrom*; người liên hệ khẩn cấp | | "Thông tin dị ứng này lát nữa sẽ **tự động bảo vệ** chị Hạnh khi bác sĩ kê đơn." |
| 2.5 | Bấm **"Lưu hồ sơ y tế & cấp cứu"** | Thông báo lưu thành công | Hồ sơ là document linh hoạt: danh sách dị ứng là mảng nhúng, không cần bảng phụ. |

**Mở nắp — MongoDB:**

```js
db.patients.find({ fullName: "Ngô Thị Hạnh" }, { identityCardNumber: 1, bloodType: 1, allergies: 1, medicalNotes: 1 }).pretty()
```

---

### Cảnh 3 — Chị Hạnh đặt lịch khám online (3 phút)

| Bước | Thao tác | Kết quả | Điều cần nói |
|---|---|---|---|
| 3.1 | Menu **Đặt lịch** (`/patient/booking`) — **Bước 1:** chọn **Khoa Tim Mạch** → **"Tiếp tục: Chọn Bác sĩ →"** | | |
| 3.2 | **Bước 2:** chọn **TS.BS Trần Minh Hoàng** → **"Tiếp tục: Chọn Ngày & Giờ →"** | | |
| 3.3 | **Bước 3:** chọn **hôm nay**. Chỉ cho khán giả thấy các khung giờ **đã qua bị mờ, ghi "Đã qua giờ"** | Không chọn được giờ đã qua | "Backend cũng chặn: gọi API đặt giờ đã qua → *'Khung giờ ... hôm nay đã qua'*. Ngày quá khứ, giờ sai định dạng như `25:00` đều bị từ chối." |
| 3.4 | Chọn một khung giờ **còn trống gần nhất** (Ca Sáng 08:00–11:30 / Ca Chiều 13:30–17:00) | Khung giờ được chọn | Lúc này hệ thống **giữ chỗ 10 phút** trong Redis. |
| 3.5 | **"Tiếp tục: Xác nhận thông tin →"** — **Bước 4:** kiểm tra "Thông Tin Đặt Hẹn", nhập **"Mô tả triệu chứng / Lý do khám bệnh"**: *Hồi hộp, tim đập nhanh, khó thở khi leo cầu thang 2 tuần nay* | | |
| 3.6 | Bấm **"Xác Nhận Đặt Lịch Khám"** | Đặt lịch thành công, có thông báo trong chuông | Lịch hẹn ghi vào MongoDB `appointments`; bác sĩ Hoàng được cộng điểm trên bảng xếp hạng Redis. |
| 3.7 | *(Tùy chọn)* Quay lại Bước 3, chọn **đúng khung giờ vừa đặt** → xác nhận | Bị chặn: khung giờ đã có người đặt | Chống đặt trùng. |

**Mở nắp — Redis:**

```redis
KEYS slot:lock:*                         # khóa giữ chỗ (nếu chưa hết 10 phút)
TTL  slot:lock:<key vừa thấy>            # còn ~600 giây, tự hết hạn
ZREVRANGE leaderboard:doctors:<yyyy-MM> 0 4 WITHSCORES     # ví dụ leaderboard:doctors:2026-12
```
> "Giữ chỗ dùng `SET NX EX 600`: chỉ một người giữ được slot, quá 10 phút không xác nhận Redis tự xóa, không cần job dọn dẹp. Với SQL phải dùng `SELECT ... FOR UPDATE` và tự dọn khóa. Test đa luồng `tests/api/test_concurrency.py` chứng minh 2 người bấm cùng lúc chỉ 1 người được."

**Mở nắp — MongoDB:**

```js
db.appointments.find({ patientName: "Ngô Thị Hạnh" }).pretty()      // status: "CONFIRMED"
```

---

### Cảnh 4 — Lễ tân tiếp đón, cấp số & hàng đợi (4 phút)

**Câu chuyện:** Chị Hạnh đến phòng khám. Cùng lúc có một cụ ông 82 tuổi đến khám không hẹn trước. Buổi sáng phòng khám đã có 6 lượt khám (dữ liệu mẫu).

Cửa sổ **Lễ tân** (`letan`):

| Bước | Thao tác | Kết quả | Điều cần nói |
|---|---|---|---|
| 4.1 | `/reception` → trang chủ lễ tân | Danh sách **lịch hẹn hôm nay** (chỉ hôm nay, đã bỏ lịch hủy, xếp theo giờ) — thấy lịch của chị Hạnh và anh An 10:00 | |
| 4.2 | Tab **"Check-in & Cấp số"** → **"1. Tìm kiếm bệnh nhân theo CCCD hoặc SĐT"**: nhập `001172012345` | Hiện hồ sơ chị Hạnh (kèm cảnh báo dị ứng) và lịch hẹn hôm nay | Tìm theo CCCD/SĐT, đọc từ MongoDB. |
| 4.3 | **"2. Chọn Phòng Khám & Cấp Số Thứ Tự"**: Phòng Khám Nội 101 (theo lịch hẹn), Mức độ ưu tiên: Thường → cấp số | Phiếu **A-014** hiện ra (sáng nay đã cấp A-011…A-013); lịch hẹn chuyển **CHECKED_IN** | Số thứ tự cấp bằng Redis `INCR`. |
| 4.4 | Bấm cấp số **lần nữa** cho cùng lịch hẹn | Bị chặn: **"Lịch hẹn này đã được tiếp nhận, không cấp thêm số thứ tự."** | Chống cấp trùng số. Lịch hẹn của ngày khác hoặc đã hủy cũng không check-in được. |
| 4.5 | Bấm **"+ Đăng ký bệnh nhân mới"** → form **"Đăng Ký Hồ Sơ Bệnh Nhân Mới"**: cụ ông *Lý Văn Phúc*, CCCD 12 số, ngày sinh 1944, SĐT → chọn **Phòng Khám Nội 102**, **Mức độ ưu tiên = người cao tuổi** → **"Lưu Hồ Sơ & Tiếp Nhận"** | Hồ sơ mới + phiếu **A-015** (Nội 102) | Khách vãng lai không cần tài khoản online. Form cũng kiểm tra CCCD/SĐT/ngày sinh như ở Cảnh 1–2. |
| 4.6 | Phiếu K80 → **"In lại phiếu K80"** | Phiếu nhiệt khổ 80mm | Dãy số theo chuyên khoa: A = Nội (101/102), B = Tai Mũi Họng, C = Tiêu Hóa. |
| 4.7 | Tab **Hàng đợi** → với cụ ông, **ưu tiên lên đầu hàng đợi** | A-015 lên trước A-013 ở phòng Nội 102 | Ưu tiên người cao tuổi/khẩn cấp đúng quy định. |
| 4.8 | Mở tab mới `http://localhost:4200/lobby-display` (không cần đăng nhập) | Màn hình sảnh: Nội 101 đang chờ **A-014**; Nội 102 đang chờ A-015, A-013... | Đọc API công khai `/api/queue/board`: chỉ hiện số phiếu và mã bệnh nhân đã che (BN-***xx), **không lộ họ tên**. Tự làm mới mỗi 10 giây. |
| 4.9 | Cửa sổ **Bệnh nhân** → **Hàng đợi** (`/patient/queue`) | Chị Hạnh thấy số A-014 và số người phía trước | Theo dõi từ điện thoại, không phải ngồi canh. |

**Mở nắp — Redis (cấp số thứ tự):**

```redis
KEYS counter:ticket:*
GET  counter:ticket:A:<ngày hôm nay>      # = 15
TTL  counter:ticket:A:<ngày hôm nay>      # ~36 giờ, sang ngày mới tự đếm lại từ 1
```
> "Cấp số bằng `INCR` — nguyên tử, 2 quầy bấm cùng lúc cũng không trùng số. Benchmark ~0,8 ms một lần cấp."

**Mở nắp — MongoDB:**

```js
db.queue_tickets.find().sort({ _id: -1 }).limit(3).pretty()
db.appointments.find({ patientName: "Ngô Thị Hạnh" }, { status: 1 })   // CHECKED_IN
```

---

### Cảnh 5 — Bác sĩ khám & kê đơn an toàn (6 phút) — *cảnh quan trọng nhất*

**Câu chuyện:** Chị Hạnh bị rung nhĩ, đang uống thuốc chống đông Sintrom (Warfarin) và **dị ứng Penicillin**. Bác sĩ cần kê thêm thuốc — hệ thống phải cảnh báo đúng lúc.

Cửa sổ **Bác sĩ** (`bacsi`):

| Bước | Thao tác | Kết quả | Điều cần nói |
|---|---|---|---|
| 5.1 | `/doctor` → **Hàng Đợi Khám** | Chỉ thấy bệnh nhân của **phòng mình** (Nội 101): A-014 chị Hạnh đang chờ. Không thấy A-015 của phòng Nội 102 | Bác sĩ chỉ thấy bệnh nhân được phân cho mình. |
| 5.2 | **"Gọi số tiếp theo"** → **"Mời vào"** | Phiếu A-014 chuyển **IN_PROGRESS**. Màn hình sảnh và màn hình chị Hạnh cập nhật "đang khám" | Mở hồ sơ thấy ngay cảnh báo **dị ứng Penicillin** chị Hạnh khai ở Cảnh 2. |
| 5.3 | Tab **"1. Sinh Hiệu & Triệu Chứng"**: huyết áp 150/95, mạch 112 (không đều), nhiệt độ 36.8, SpO2 96, cân nặng 58, chiều cao 155; Lý do vào khám: *hồi hộp, khó thở khi gắng sức* | | Sinh hiệu là chuỗi thời gian → lưu Cassandra `patient_vital_signs`. Bệnh nhân mới nên biểu đồ chưa có lần đo cũ (so với anh An có 6 lần đo). |
| 5.4 | Tab **"2. Chẩn Đoán ICD-10"**: chọn **I48 – Rung nhĩ**, thêm **I10 – Tăng huyết áp** | | Chuẩn mã bệnh ICD-10. |
| 5.5 | Tab **"3. Cận Lâm Sàng & Dịch Vụ"**: chọn **Điện tâm đồ 12 chuyển đạo (ECG)** — 120.000đ | | Dịch vụ lấy từ danh mục, giá tự vào hóa đơn. |
| 5.6 | Tab **"4. Kê Đơn Thuốc & DDI"**: chọn **Sintrom (Warfarin) WAR02**, liều 1 viên/ngày, 10 ngày → **"+ Thêm vào đơn"** | Danh sách thuốc lấy từ kho MongoDB, thấy cả số tồn | |
| 5.7 | Thêm **Aspirin pH8 ASP81** | Khung **"An toàn tương tác thuốc (Neo4j Checked)"** hiện **cảnh báo CRITICAL** → bấm **"Chi tiết"** | "Aspirin + Warfarin làm tăng nguy cơ xuất huyết nghiêm trọng. Hệ thống duyệt đồ thị: Thuốc → Hoạt chất → INTERACTS_WITH." |
| 5.8 | Thêm **Augmentin 1g AUG1G** (Amoxicillin + Acid clavulanic) | Cảnh báo **dị ứng Penicillin** | "Amoxicillin thuộc nhóm Penicillin — đúng thông tin chị Hạnh tự khai lúc đăng ký. Đây là giá trị của việc bệnh nhân tự cập nhật hồ sơ." |
| 5.9 | **Xóa Augmentin** khỏi đơn (giữ Sintrom + Aspirin để minh họa bước xác nhận) | | |
| 5.10 | Bấm **"Lưu tạm"** | Bệnh án lưu nháp, còn sửa được | |
| 5.11 | Bấm **"Hoàn Tất & Khóa Bệnh Án"** → hộp thoại yêu cầu **xác nhận đã đọc cảnh báo tương tác** → xác nhận | "Đã lưu và khóa bệnh án" | Bác sĩ được quyền kê nhưng phải xác nhận, việc xác nhận được ghi Audit Log. Sau khi khóa: **không sửa được nữa**, **hóa đơn tự động lập** (khám Tim mạch 300.000 + ECG 120.000 + thuốc). |
| 5.12 | **"In Bệnh Án"** | Bản in bệnh án/đơn thuốc | |
| 5.13 | Menu **Lịch sử khám** (`/doctor/history`) | Bệnh án chị Hạnh xuất hiện trong danh sách đã khóa của **chính bác sĩ này** | |

**Mở nắp — Neo4j Browser:**

```cypher
// Đường đi gây ra cảnh báo
MATCH p = (d1:Drug {code:'ASP81'})-[:CONTAINS]->(:ActiveIngredient)
          -[r:INTERACTS_WITH]-(:ActiveIngredient)<-[:CONTAINS]-(d2:Drug {code:'WAR02'})
RETURN p, r.severity;

// Toàn cảnh đồ thị tri thức thuốc
MATCH (n) RETURN n LIMIT 80;
```
> "Bằng SQL phải JOIN nhiều tầng qua bảng trung gian; Neo4j đi thẳng theo con trỏ quan hệ, quét 5 hoạt chất ~6,5 ms."

**Mở nắp — MongoDB (bệnh án dạng document nhúng + hóa đơn tự sinh):**

```js
db.medical_records.find({ patientName: "Ngô Thị Hạnh" }).pretty()
// vitals, diagnosis (ICD-10), services, prescriptions nằm chung 1 document, isLocked: true
db.bills.find({ patientName: "Ngô Thị Hạnh" }).pretty()      // paymentStatus: "UNPAID", totalAmount
```

**Mở nắp — Cassandra:**

```sql
SELECT * FROM patient_vital_signs WHERE patient_id = '<mã bệnh nhân của chị Hạnh>' LIMIT 5;
```

**API gợi ý thuốc thay thế** (chưa có nút trên giao diện, gọi bằng Postman với token bác sĩ):

```
GET  http://localhost:8080/api/prescriptions/alternatives?drug=ASP81&avoid=WAR02&limit=5
POST http://localhost:8080/api/prescriptions/safety-check   { "drugs": ["PLA75","NEX40"] }   → MAJOR
```

---

### Cảnh 6 — Thu ngân thanh toán (3 phút)

Cửa sổ **Lễ tân** → tab **Thu ngân** (`/reception/billing`):

| Bước | Thao tác | Kết quả | Điều cần nói |
|---|---|---|---|
| 6.1 | Lọc **"Chờ thanh toán"** → chọn hóa đơn của chị Hạnh | Chi tiết: khám Tim mạch 300.000 + ECG 120.000 + Sintrom 10 × 4.200 + Aspirin 10 × 600 = **468.000đ** *(nếu kê đúng số lượng như Cảnh 5)* | Hóa đơn sinh tự động khi bác sĩ khóa bệnh án. |
| 6.2 | **"Thu Tiền mặt tại quầy"** → nhập **400.000** → **"Thu tiền"** | **Bị chặn**: số tiền khách đưa chưa đủ | Chống thu thiếu. |
| 6.3 | Bấm **+500k** (hoặc nhập 500.000) → **"Thu tiền"** | Hóa đơn **PAID**, tiền thối **32.000đ**; "Đang xử lý & Trừ kho thuốc..." | **Trừ kho trước, ghi PAID sau**, theo kiểu "tất cả hoặc không" và cờ `stockDeducted` — không bao giờ trừ hai lần. |
| 6.4 | **"In biên lai"** | Biên lai thanh toán | |
| 6.5 | **"Xuất sổ thu ngân"** → **"Tải file Excel (.xlsx)"** → mở file | Sổ thu ngân trong ngày cho kế toán | |
| 6.6 | *(Tùy chọn — điểm nghiệp vụ)* Nói: "Nếu kho không đủ thuốc trong đơn, hệ thống **từ chối thu tiền** và báo *'Hóa đơn ... chưa được thu tiền – cần nhập bổ sung kho hoặc bác sĩ điều chỉnh đơn thuốc'*, hóa đơn giữ nguyên UNPAID." | | Lỗi này nhóm phát hiện khi kiểm tra trước demo (trước đây thu tiền xong mới trừ kho, kho thiếu thì vẫn PAID) và đã sửa; có test tự động `test_demo_payment_rejected_when_stock_insufficient`. |

**Mở nắp — MongoDB:**

```js
db.pharmacy_drugs.find({ code: { $in: ["WAR02","ASP81"] } }, { name: 1, stockQuantity: 1 })   // Sintrom 150 → 140, Aspirin 500 → 490
db.stock_transactions.find().sort({ _id: -1 }).limit(2).pretty()                     // phiếu xuất kho theo hóa đơn
db.bills.find({ patientName: "Ngô Thị Hạnh" }, { paymentStatus: 1, totalAmount: 1, stockDeducted: 1, paymentMethod: 1 })
```

---

### Cảnh 7 — Chị Hạnh xem lại kết quả (2 phút)

Cửa sổ **Bệnh nhân**:

| Bước | Thao tác | Kết quả | Điều cần nói |
|---|---|---|---|
| 7.1 | **Hồ sơ sức khỏe** (`/patient/records`) | Bệnh án vừa khóa: I48 + I10, ECG, đơn thuốc, lời dặn | Bệnh nhân chỉ **xem**, không sửa. |
| 7.2 | **Hóa đơn** (`/patient/billing`) | Hóa đơn 468.000đ trạng thái **Đã thanh toán** | |
| 7.3 | Chuông **Thông báo** | Thông báo đặt lịch, thanh toán (MongoDB `notifications`) | |
| 7.4 | *(Tùy chọn)* Giới thiệu thanh toán online: đăng nhập `benhnhan` ở cửa sổ khác hoặc nói qua — với hóa đơn chưa thanh toán bấm **"Thanh Toán Qua VNPay"** → chọn ngân hàng ở trang Simulator → **"Xác nhận thanh toán"** | | Chuyển sang trang mô phỏng cổng VNPay (`/payment/vnpay-simulator`) và callback `/payment/vnpay-return` tự động cập nhật `PAID`. |

---

### Cảnh 8 — Quản trị viên (3 phút)

Cửa sổ **Quản trị** (`admin`):

| Bước | Thao tác | Kết quả | Điều cần nói |
|---|---|---|---|
| 8.1 | **Dashboard** (`/admin`) | Doanh thu hôm nay **1.442.000đ + 468.000đ = 1.910.000đ**; lượt khám **6 → 8**; 4 bác sĩ trực, 9 nhân sự hoạt động; 2 thuốc tồn nguy cấp | Tính trực tiếp từ MongoDB qua `GET /api/reports/dashboard`, khớp với hàng đợi. (Số liệu gốc trước demo: doanh thu hôm nay 1.442.000đ, lũy kế 3.959.000đ, 6 lượt khám.) |
| 8.2 | **Kho thuốc** (`/admin/pharmacy`) → lọc **"Tồn nguy cấp (≤ 10 đơn vị)"** | Augmentin 1g (8), Cozaar 50mg (5) | Cảnh báo thuốc sắp hết. |
| 8.3 | Chọn Cozaar → **"Nhập Kho Bổ Sung Thuốc"** → nhập 200 | Tồn kho tăng, ghi phiếu nhập `stock_transactions` | |
| 8.4 | **"Thêm thuốc mới"** → cố ý nhập **giá bán thấp hơn giá nhập** → lưu | Bị chặn: không cho bán lỗ | |
| 8.5 | **Nhân sự** (`/admin/users`) → khóa `quan.do` → thành công; thử khóa nốt tài khoản quản trị đang đăng nhập → **bị chặn** | | Luôn phải còn ít nhất 1 quản trị viên hoạt động. **Mở khóa lại `quan.do`.** |
| 8.6 | **Bệnh nhân** (`/admin/patients`) → thấy chị **Ngô Thị Hạnh** vừa đăng ký và cụ ông Lý Văn Phúc | | |
| 8.7 | Với `lan.huong`: **"Đặt lại mật khẩu"** | Hiện mật khẩu tạm `SmartClinic@xxxx` **một lần** | Lưu bản băm BCrypt vào MongoDB. |
| 8.8 | **Khóa** `lan.huong` → cửa sổ ẩn danh đăng nhập `lan.huong` → báo **"Tài khoản đang bị tạm khóa"** → **Mở khóa** lại | | `status: "LOCKED"` trong `patients`; thao tác ghi Audit Log. |
| 8.9 | **Dịch vụ** (`/admin/services`), **Lịch trực** (`/admin/schedules`) — lướt nhanh | | |

**Mở nắp — Cassandra Audit Log** (chưa có màn hình riêng, dùng cqlsh hoặc API):

```sql
-- Mọi thao tác trên bệnh án chị Hạnh (lấy mã bệnh án từ Cảnh 5)
SELECT * FROM audit_logs_by_entity WHERE entity_type = 'EMR' AND entity_id = '<mã bệnh án>' LIMIT 20;
-- Mọi thao tác của bác sĩ trong ngày
SELECT * FROM audit_logs_by_actor WHERE actor_id = 'bacsi' AND log_date = '<yyyy-MM-dd hôm nay>' LIMIT 20;
-- Mọi lần KHÓA bệnh án trong ngày
SELECT * FROM audit_logs_by_action WHERE action_type = 'LOCK' AND log_date = '<yyyy-MM-dd hôm nay>' LIMIT 20;
```
Hoặc API (token admin): `GET http://localhost:8080/api/admin/audit-logs?entityType=EMR&entityId=<mã bệnh án>`
> "Cassandra không JOIN được nên thiết kế **query-first**: mỗi kiểu tra cứu một bảng; một sự kiện ghi đồng thời vào 3 bảng bằng `LOGGED BATCH`."

---

### Cảnh 9 — Bảo mật & quy tắc nghiệp vụ (2 phút)

#### 9.1. BR-30 — Khóa tạm sau 5 lần đăng nhập sai

1. Cửa sổ ẩn danh → `/auth/login` → `ngoc.vo` + mật khẩu sai, bấm **4 lần** → mỗi lần báo mật khẩu không chính xác.
2. Lần thứ **5** → báo **tài khoản tạm khóa 15 phút** (gõ đúng mật khẩu cũng không vào được).
3. Redis:
   ```redis
   GET auth:login-fail:usr-rec-03      # = 5
   TTL auth:login-fail:usr-rec-03      # ~900 giây
   ```
4. Quản trị → Nhân sự → **Khóa** rồi **Mở khóa** `ngoc.vo` → bộ đếm bị xóa.

#### 9.2. BR-29 — Chỉ dời/hủy lịch online trước giờ hẹn ít nhất 2 giờ

| Bước | Thao tác | Kết quả |
|---|---|---|
| a | Chị Hạnh đặt thêm một lịch **hôm nay**, khung giờ bắt đầu **trong vòng 2 giờ tới** | Đặt thành công |
| b | Vào lịch hẹn → **Hủy lịch** | Bị chặn: *"Chỉ được dời hoặc hủy lịch hẹn trực tuyến trước giờ hẹn tối thiểu 2 giờ..."* |
| c | Đặt một lịch **ngày mai** → hủy | Hủy thành công |

> "Dời lịch sang ngày/giờ đã qua cũng bị chặn. Lễ tân hủy/dời tại quầy thì không bị giới hạn 2 giờ."

#### 9.3. Chống IDOR & phân quyền

- Token của chị Hạnh gọi API xem hồ sơ / thông báo / bệnh án của anh An (`usr-pat-01`) → **403 Forbidden**.
- Đang đăng nhập bệnh nhân, gõ `http://localhost:4200/admin` → bị chuyển hướng; gọi `/api/admin/...` → **403**.
- Hàng đợi đầy đủ `/api/queue` cần tài khoản nhân viên; chỉ `/api/queue/board` (đã ẩn danh) là công khai.

#### 9.4. Đăng xuất vô hiệu hóa token & tài khoản bị khóa

- Đăng xuất → dùng lại token cũ → **401** (`KEYS auth:blacklist:*` thấy `jti` của token).
- Đăng nhập `duy.tran` → bị từ chối vì tài khoản đã bị khóa.

---

### Phần kết — Kết quả kiểm thử (1 phút)

| Bộ kiểm thử | Công cụ | Kết quả |
|---|---|---|
| Unit/Integration backend | JUnit 5 | **163/163 PASSED** |
| API trên 4 CSDL thật: nghiệp vụ, bảo mật RBAC/IDOR, biên, đa luồng, **luồng demo trọn vẹn** | Pytest (`tests/api/`) | **80/80 PASSED** (ổn định 3 lần chạy liên tiếp) |
| E2E giao diện | Playwright (`tests/e2e/`) | **12/12 PASSED** |
| Test case thủ công | `tests/SmartClinic_TestCases.xlsx`, Postman Collection | — |

**Luồng demo được tự động hóa** trong `tests/api/test_demo_flow.py`: đăng ký → khai dị ứng → giữ chỗ + đặt lịch → chặn đặt trùng → check-in → chặn check-in lần 2 → bác sĩ khám → cảnh báo CRITICAL + dị ứng → khóa bệnh án → hóa đơn tự sinh đúng tổng tiền → chặn thu thiếu → thu tiền, trừ kho đúng số lượng → bệnh nhân xem kết quả → Audit Log có đủ sự kiện.

**Lỗi phát hiện và đã sửa trong đợt kiểm tra trước demo** (nói chủ động — cho thấy quy trình kiểm thử có giá trị):

| # | Lỗi | Đã sửa |
|---|---|---|
| 1 | Thu tiền xong mới trừ kho; kho không đủ thì hóa đơn vẫn PAID mà không trừ thuốc | Trừ kho trước, thiếu thuốc thì từ chối thu, hóa đơn giữ UNPAID |
| 2 | Một lịch hẹn check-in được nhiều lần (cấp nhiều số) | Chặn lịch đã CHECKED_IN |
| 3 | Check-in được lịch hẹn của ngày khác | Chỉ tiếp nhận lịch hẹn hôm nay; màn hình lễ tân chỉ hiện lịch hôm nay |
| 4 | Dời lịch sang ngày quá khứ được; đặt được khung giờ đã qua trong ngày | Chặn ở backend; giao diện làm mờ giờ đã qua |
| 5 | Khung giờ sai định dạng (`15:70`, `25:00`) vẫn lưu được | Kiểm tra định dạng HH:mm |
| 6 | Ngày sinh tương lai / trước 1900, CCCD sai độ dài vẫn lưu được | Kiểm tra ở cả giao diện và backend (`@BirthDate`, CCCD 9/12 số) |
| 7 | Form đăng ký chấp nhận SĐT sai định dạng | Bắt buộc 10 số, bắt đầu bằng 0 |
| 8 | Lỗi 500 không ghi log nguyên nhân | Ghi log đầy đủ để truy vết |
| 9 | Dữ liệu mẫu cố định ngày 05/12/2026 | `reset_demo_data.sh [ngày]` tự dịch dữ liệu sang ngày demo |

**Benchmark trên 4 CSDL** (trích `tests/BAO_CAO_KET_QUA_KIEM_THU.md`):

| CSDL | Tác vụ | Kết quả |
|---|---|---|
| Redis | `INCR` cấp số / `SET NX EX` giữ chỗ | 0,789 ms / 1,058 ms (p95 < 2,5 ms) |
| MongoDB | Đọc 1 bệnh án nhúng đầy đủ | 1,366 ms (p95 2,194 ms) |
| Cassandra | Ghi sinh hiệu / ghi Audit Log 3 bảng `LOGGED BATCH` | 2,493 ms/dòng / 3,235 ms |
| Neo4j | Quét DDI 5 hoạt chất / chống chỉ định / gợi ý thay thế | 6,549 ms / 5,517 ms / 13,729 ms |

**Lời kết:**
> "Chị Hạnh đi trọn một ca khám mà không phải xếp hàng lấy số, bác sĩ được cảnh báo cả tương tác thuốc lẫn dị ứng mà chị tự khai, thu ngân không thể thu sai, và mọi thao tác trên bệnh án đều để lại dấu vết. Mỗi CSDL được chọn vì đúng bài toán: Redis cho tốc độ và tranh chấp đồng thời, MongoDB cho hồ sơ linh hoạt, Cassandra cho dữ liệu ghi liên tục và nhật ký không sửa được, Neo4j cho tri thức thuốc dạng quan hệ."

---

## 5. Phương án dự phòng khi gặp sự cố

| Sự cố | Cách xử lý nhanh |
|---|---|
| Demo **sau ~16:30**, không còn khung giờ trong ngày | Cảnh 3: đặt lịch cho **ngày mai** (vẫn demo được giữ chỗ Redis, giờ đã qua). Cảnh 4: check-in chị Hạnh theo kiểu **khách vãng lai** — tìm theo CCCD ở "Check-in & Cấp số", chọn Phòng Khám Nội 101 và cấp số (không cần lịch hẹn). Giải thích: lịch hẹn ngày mai không check-in hôm nay được — đó chính là quy tắc vừa bổ sung. |
| SĐT/email chị Hạnh "đã được đăng ký" (do lần tập trước) | Đổi 2 số cuối SĐT và email, hoặc chạy lại `reset_demo_data.sh`. |
| Dữ liệu "hôm nay" trống (Dashboard = 0, sảnh trống) | Chưa chạy `reset_demo_data.sh` hôm nay → chạy lại rồi khởi động lại backend. |
| Cassandra khởi động chậm / lỗi | Đợi thêm 1–2 phút; `docker compose restart cassandra`. |
| Một CSDL không kết nối được | Chạy backend chế độ bộ nhớ `clinic.storage=memory` → demo được toàn bộ luồng giao diện (chế độ dự phòng có sẵn). |
| Không có cảnh báo Sintrom | Kiểm tra đã chạy 2.2 (Sintrom tồn 150); dùng cặp **PLA75 + NEX40** (MAJOR) hoặc gọi API `safety-check` với `["ASP81","WAR02"]`. |
| Thu tiền báo kho không đủ thuốc | Đúng quy tắc mới — vào Quản trị → Kho thuốc → **Nhập Kho Bổ Sung** rồi thu lại (biến sự cố thành điểm demo). |
| Lỡ tự khóa tài khoản demo khi đăng nhập sai | `redis-cli DEL auth:login-fail:<mã tài khoản>` (ví dụ `usr-doc-01` cho `bacsi`). |
| Slot giờ đã bị giữ | Chọn khung giờ khác hoặc `redis-cli DEL slot:lock:<key>`. |
| Cổng 8080 bị chiếm | Còn backend cũ đang chạy → tắt hết tiến trình Java của backend rồi chạy lại một bản. |
| Mất mạng / máy lỗi | Video quay màn hình toàn bộ kịch bản (quay trước 1 bản). |

---

## 6. Những điểm cần nói thẳng (giới hạn hiện tại)

- **Chưa có màn hình** Audit Log và gợi ý thuốc thay thế — đã có API, demo qua API/cqlsh.
- **JWT chưa có refresh token** — hết 8 giờ phải đăng nhập lại.
- **Cổng VNPay mặc định chạy ở chế độ `simulator`** (`/payment/vnpay-simulator`), sẵn sàng chuyển sang `sandbox` khi cấu hình `vnp_TmnCode` và `vnp_HashSecret` trong `application.properties`.
- Đăng ký chưa xác minh SĐT/email bằng OTP (OTP mới dùng cho quên mật khẩu).
- Hệ thống chạy một nút cho mỗi CSDL (Docker trên 1 máy), chưa triển khai cụm/replica.

---

## 7. Câu hỏi giảng viên có thể đặt & gợi ý trả lời

**H1. Tại sao không dùng một CSDL quan hệ cho tất cả?**
> Mỗi bài toán có đặc thù khác nhau: tranh chấp slot cần tốc độ RAM và khóa nguyên tử (Redis); bệnh án mỗi chuyên khoa một cấu trúc (MongoDB); sinh hiệu và nhật ký ghi liên tục, chỉ thêm không sửa (Cassandra); tương tác thuốc là quan hệ nhiều-nhiều nhiều tầng (Neo4j).

**H2. Nếu Redis mất dữ liệu thì sao?**
> Redis chỉ giữ dữ liệu tạm có TTL (giữ chỗ, bộ đếm, OTP, blacklist) và bật AOF. Dữ liệu chính (lịch hẹn, phiếu, bệnh án) luôn ở MongoDB.

**H3. Làm sao đảm bảo nhất quán giữa các CSDL (không có transaction chung)?**
> Dữ liệu nghiệp vụ chính có một nguồn sự thật là MongoDB. Trừ kho làm theo kiểu "tất cả hoặc không", **làm trước khi ghi PAID**, có cờ `stockDeducted` để không trừ hai lần; Audit Log ghi 3 bảng trong cùng một `LOGGED BATCH`.

**H4. Tại sao Audit Log phải có 3 bảng?**
> Cassandra chỉ truy vấn hiệu quả theo partition key. 3 câu hỏi khác nhau (theo đối tượng, theo người làm, theo hành động/ngày) cần 3 khóa phân vùng — mô hình query-first.

**H5. Bệnh án đã khóa có sửa được không?**
> Không. Sau khi khóa (`isLocked: true`) mọi yêu cầu sửa bị từ chối và được ghi Audit Log — yêu cầu pháp lý về bệnh án điện tử.

**H6. Cảnh báo tương tác thuốc có chặn bác sĩ kê đơn không?**
> Cảnh báo CRITICAL buộc bác sĩ xác nhận đã đọc trước khi khóa bệnh án nhưng không cấm hẳn — quyết định chuyên môn thuộc về bác sĩ; việc xác nhận được ghi lại để truy vết.

**H7. Hai lễ tân cấp số cùng lúc có trùng không? Hai người đặt cùng slot thì sao?**
> Không trùng: `INCR` nguyên tử; giữ chỗ bằng `SET NX` chỉ một người thành công. Có test đa luồng chứng minh.

**H8. Dữ liệu nhập được kiểm tra ở đâu?**
> Hai lớp: giao diện (Angular Validators dùng chung trong `shared/validators`) để báo lỗi ngay, và backend (Bean Validation + annotation tự viết `@BirthDate`, kiểm tra quy tắc nghiệp vụ trong service) để không ai gọi API thẳng mà lách được. Có test biên: mật khẩu 5/6 ký tự, SĐT, email, ngày sinh tương lai, CCCD, khung giờ sai định dạng.

**H9. Bảo mật JWT thế nào?**
> HS256, sống 8 giờ; đăng xuất đưa `jti` vào blacklist Redis; đã test token giả chữ ký, `alg=none`, NoSQL Injection ở form đăng nhập; khóa tạm sau 5 lần sai; chặn IDOR trên hồ sơ, bệnh án, hóa đơn, thông báo.

**H10. Nhóm đã kiểm thử những gì?**
> 163 test JUnit, 80 test API Pytest trên 4 CSDL thật (nghiệp vụ, bảo mật, biên, đa luồng, cả luồng demo trọn vẹn), 12 test E2E Playwright, bộ test case Excel và Postman Collection, benchmark trên cả 4 CSDL. Đợt kiểm tra trước demo phát hiện và sửa 9 lỗi (bảng ở phần kết).

**H11. Dữ liệu Neo4j lấy từ đâu, cập nhật thế nào?**
> Khởi tạo từ `scripts/neo4j/init-graph.cypher`. Thêm tương tác mới chỉ cần tạo thêm quan hệ `INTERACTS_WITH`, không sửa code.

---

## 8. Dọn dẹp sau demo

```bash
# Đưa toàn bộ dữ liệu về trạng thái ban đầu (xóa chị Hạnh, cụ ông, hóa đơn mới; mở khóa mọi tài khoản đã thử)
bash scripts/reset_demo_data.sh
# Dừng hệ thống (giữ dữ liệu)
docker compose stop
```
Nếu không reset: nhớ **mở khóa `quan.do`, `lan.huong`, `ngoc.vo`** trong màn hình Quản trị.
