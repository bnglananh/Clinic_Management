# KỊCH BẢN DEMO — HỆ THỐNG QUẢN LÝ PHÒNG KHÁM ĐA KHOA (SMART CLINIC)

> **Nhóm 29 — Đồ án môn NoSQL**
> Hình thức: demo như trình bày với khách hàng (phòng khám), kết hợp "mở nắp" cho giảng viên xem dữ liệu trong 4 CSDL NoSQL.
> Thời lượng gợi ý: **25–30 phút demo + 10 phút hỏi đáp**.

---

## 0. Thông điệp chính cần truyền tải

1. **Một ca khám trọn vẹn chạy thật trên giao diện:** đặt lịch → tiếp đón → bác sĩ khám, kê đơn → thu ngân → bệnh nhân xem hóa đơn.
2. **Mỗi CSDL NoSQL giải đúng một bài toán (Polyglot Persistence):**

| CSDL | Vai trò trong phòng khám | Điểm sẽ chỉ ra khi demo |
|---|---|---|
| **MongoDB 7.0** | Hồ sơ bệnh nhân, lịch hẹn, bệnh án EMR (document nhúng), hóa đơn, kho thuốc | Bệnh án đọc bằng 1 lần truy vấn; schema linh hoạt |
| **Redis 7.4** | Giữ chỗ slot, cấp số thứ tự, OTP, bảng xếp hạng bác sĩ, blacklist JWT, đếm đăng nhập sai | `SET NX EX`, `INCR`, `ZSET`, TTL tự hết hạn |
| **Cassandra 4.1** | Sinh hiệu theo thời gian, nhật ký kiểm toán (Audit Log) | Ghi append-only, 3 bảng query-first ghi bằng `LOGGED BATCH` |
| **Neo4j 5.26** | Đồ thị tri thức thuốc: tương tác thuốc, chống chỉ định, thuốc thay thế | Duyệt quan hệ Drug → ActiveIngredient → INTERACTS_WITH |

3. **Hệ thống an toàn:** phân quyền theo vai trò, chặn xem dữ liệu bệnh nhân khác (IDOR), khóa tạm khi đăng nhập sai 5 lần, bệnh án đã khóa không sửa được.

---

## 1. Phân vai trong nhóm

| Vai | Việc làm | Màn hình |
|---|---|---|
| **Người dẫn (MC)** | Kể câu chuyện, giới thiệu từng bước, trả lời hỏi đáp | — |
| **Người thao tác giao diện** | Đăng nhập lần lượt các vai trò trên trình duyệt | Trình duyệt (nên dùng 4 cửa sổ ẩn danh / 4 profile cho 4 vai) |
| **Người "mở nắp" CSDL** | Chạy lệnh mongosh / redis-cli / cqlsh / Neo4j Browser ngay sau mỗi bước | Terminal + Neo4j Browser |

> Mẹo: mở sẵn 4 cửa sổ trình duyệt riêng (ẩn danh hoặc profile khác nhau) cho **Bệnh nhân, Lễ tân, Bác sĩ, Quản trị** để không phải đăng xuất/đăng nhập liên tục — JWT lưu theo từng trình duyệt.

---

## 2. Chuẩn bị trước buổi demo (làm trước 30 phút)

### 2.1. Khởi động hạ tầng

```bash
cd clinic-management
docker compose up -d
docker compose ps          # đợi mongodb, redis, cassandra, neo4j ở trạng thái healthy
```

Cassandra cần khoảng 1–2 phút để sẵn sàng; container `clinic-cassandra-init` và `clinic-neo4j-init` chạy xong sẽ tự dừng (bình thường).

### 2.2. Nạp lại toàn bộ dữ liệu mẫu (MongoDB + Cassandra + Redis)

Volume đã tạo từ trước sẽ **không** tự nạp lại seed. Trước mỗi buổi demo chạy (Git Bash, tại thư mục gốc):

```bash
bash scripts/reset_demo_data.sh
```

Script xóa dữ liệu cũ rồi nạp lại: MongoDB 11 collection (10 nhân sự, 8 bệnh nhân, 12 dịch vụ, 10 thuốc, 8 ca trực, 6 lịch hẹn, 6 phiếu hàng đợi, 6 bệnh án, 5 hóa đơn, 11 phiếu kho, 6 thông báo), Cassandra 16 bản ghi sinh hiệu + 20 sự kiện Audit Log, Redis bảng xếp hạng bác sĩ / khóa giữ chỗ / OTP mẫu. Validator `$jsonSchema` của MongoDB được giữ nguyên.

> ⚠️ Dữ liệu "hôm nay" (6 phiếu hàng đợi, ca trực, lịch hẹn 10:00 của anh An, hóa đơn đã thu) được dựng cho ngày **05/12/2026**. Demo vào ngày khác thì các số liệu "hôm nay" trên Dashboard / Lễ tân / sảnh chờ sẽ bằng 0 — khi đó tạo dữ liệu mới ngay trong buổi demo (Cảnh 1–4).

### 2.3. Chạy backend (chế độ NoSQL)

```powershell
cd backend
$env:JAVA_HOME="C:\Users\DELL\.jdk\jdk-25\jdk-25.0.2"
.\mvnw.cmd spring-boot:run          # clinic.storage=nosql trong application.properties
```

Kiểm tra: `http://localhost:8080` phản hồi; log khởi động không có lỗi kết nối 4 CSDL.
4 tài khoản vai trò là **bản ghi thật trong MongoDB** (`staff_accounts`, `patients`), mật khẩu `123456` đã băm BCrypt sẵn trong dữ liệu mẫu — backend không tự tạo tài khoản nữa.

### 2.4. Chạy frontend

```bash
cd frontend
npm start                  # ng serve → http://localhost:4200
```

### 2.5. Mở sẵn các công cụ "mở nắp"

| Công cụ | Lệnh / địa chỉ |
|---|---|
| MongoDB | `docker exec -it clinic-mongodb mongosh clinic_db` |
| Redis | `docker exec -it clinic-redis redis-cli` |
| Cassandra | `docker exec -it clinic-cassandra cqlsh` → `USE clinic_keyspace;` |
| Neo4j | Trình duyệt `http://localhost:7474` — đăng nhập `neo4j / clinic12345` |
| Script truy vấn | Thư mục `scripts/` (01 → 04 theo từng CSDL, có bản chia theo tính năng) |

### 2.6. Tài khoản demo

| Vai trò | Username | Mật khẩu | Ghi chú |
|---|---|---|---|
| Bệnh nhân | `benhnhan` | `123456` | Phạm Văn An (usr-pat-01), 58 tuổi, tăng huyết áp I10 — **dị ứng Penicillin**; có lịch hẹn **10:00 hôm nay** với bác sĩ Hoàng |
| Lễ tân / Thu ngân | `letan` | `123456` | Nguyễn Thị Mai (usr-rec-01) |
| Bác sĩ | `bacsi` | `123456` | TS.BS Trần Minh Hoàng (usr-doc-01) — Khoa Tim Mạch, Phòng Khám Nội 101 |
| Quản trị viên | `admin` | `123456` | Lê Hoàng Sơn (usr-adm-01) |
| Quản trị viên thứ hai | `quan.do` | `123456` | Đỗ Minh Quân (usr-adm-02) — dùng cho bước 6.6 |
| Bác sĩ khác | `mai.lan`, `hung.le`, `tri.pham` | `123456` | Nội 102, Tiêu Hóa 202, Tai Mũi Họng 104 |
| Bệnh nhân khác | `lan.huong` | `123456` | Trần Thị Lan Hương (usr-pat-02) |
| Nhân viên dùng thử khóa tạm | `ngoc.vo` | (bất kỳ, gõ sai) | Lễ tân Võ Thị Bích Ngọc (usr-rec-03), chỉ dùng cho phần BR-30 |
| Nhân viên đã bị khóa sẵn | `duy.tran` | — | usr-rec-04, trạng thái LOCKED |

### 2.7. Checklist trước giờ G

- [ ] 4 container NoSQL healthy, backend và frontend chạy.
- [ ] Đăng nhập thử được cả 4 tài khoản demo.
- [ ] Đã chạy `scripts/reset_demo_data.sh` (bước 2.2), ngày máy tính đúng ngày của dữ liệu mẫu.
- [ ] Tăng cỡ chữ terminal, tắt thông báo máy, cắm sạc.
- [ ] Mở sẵn file `scripts/README.md` và báo cáo kiểm thử `tests/BAO_CAO_KET_QUA_KIEM_THU.md` để trích dẫn.
- [ ] **Không** dùng tài khoản `benhnhan`, `letan`, `bacsi`, `admin` cho phần thử đăng nhập sai (tránh tự khóa mình 15 phút).

---

## 3. Phân bổ thời gian

| # | Phần | Thời lượng |
|---|---|---|
| 1 | Mở đầu: bài toán phòng khám & kiến trúc | 3 phút |
| 2 | Cảnh 1 — Bệnh nhân đặt lịch online | 4 phút |
| 3 | Cảnh 2 — Lễ tân tiếp đón, cấp số, hàng đợi | 4 phút |
| 4 | Cảnh 3 — Bác sĩ khám, kê đơn, cảnh báo tương tác thuốc | 6 phút |
| 5 | Cảnh 4 — Thu ngân thanh toán, trừ kho, xuất Excel | 3 phút |
| 6 | Cảnh 5 — Bệnh nhân xem kết quả, hóa đơn, thông báo | 2 phút |
| 7 | Cảnh 6 — Quản trị: kho thuốc, nhân sự, dịch vụ, lịch trực, Audit Log | 4 phút |
| 8 | Cảnh 7 — Bảo mật & quy tắc nghiệp vụ | 3 phút |
| 9 | Kết quả kiểm thử & hiệu năng, tổng kết | 2 phút |
|   | Hỏi đáp | 10 phút |

---

## 4. KỊCH BẢN CHI TIẾT

### Phần mở đầu (3 phút)

**Lời dẫn:**
> "Phòng khám đa khoa hiện gặp 4 vấn đề: giờ cao điểm nhiều người đặt cùng một khung giờ dễ trùng lịch; lấy số thủ công gây lộn xộn; bác sĩ kê đơn khó nhớ hết tương tác thuốc; và cần lưu vết mọi thao tác trên bệnh án để kiểm tra khi có khiếu nại. Smart Clinic giải quyết 4 vấn đề đó bằng 4 CSDL NoSQL, mỗi CSDL dùng đúng thế mạnh của nó."

**Thao tác:** Mở slide/hình kiến trúc (hoặc `docs/POLYGLOT_PERSISTENCE_ARCHITECTURE.md`), chỉ nhanh:
- Frontend Angular 22 + NG-ZORRO → Backend Spring Boot 4 (Java 25) → 4 CSDL.
- JWT HS256, 4 vai trò: Bệnh nhân, Lễ tân, Bác sĩ, Quản trị.

---

### Cảnh 1 — Bệnh nhân đặt lịch khám online (4 phút)

**Câu chuyện:** Anh Phạm Văn An bị đau ngực, muốn đặt lịch với bác sĩ Tim mạch.

| Bước | Thao tác trên giao diện | Điều cần nói |
|---|---|---|
| 1.1 | Mở `http://localhost:4200/services` (không cần đăng nhập) | Trang công khai: bảng giá 8 dịch vụ cận lâm sàng, lấy từ MongoDB `medical_services`. |
| 1.2 | *(Tùy chọn)* `/auth/register` — giới thiệu form đăng ký | Đăng ký tạo hồ sơ bệnh nhân mới trong `patients`. Không cần đăng ký thật để tiết kiệm thời gian. |
| 1.3 | `/auth/login` → đăng nhập `benhnhan / 123456` → vào `/patient` | Trang tổng quan bệnh nhân. |
| 1.4 | Vào **Đặt lịch** (`/patient/booking`), đi lần lượt **Bước 1 → 4**: chọn chuyên khoa, bác sĩ **TS.BS Trần Minh Hoàng**, chọn **ngày mai**, chọn khung giờ, nhập triệu chứng | Khi chọn khung giờ, hệ thống **giữ chỗ 10 phút** trong Redis để người khác không chọn trùng. |
| 1.5 | Bấm **"Xác Nhận Đặt Lịch Khám"** | Lịch hẹn ghi vào MongoDB `appointments`, bác sĩ được cộng điểm trên bảng xếp hạng. |

**Mở nắp — Redis:**
```redis
KEYS slot:lock:*                 # khóa giữ chỗ vừa tạo
TTL  slot:lock:<key vừa thấy>    # còn ~600 giây, tự hết hạn
ZREVRANGE leaderboard:doctors:2026-12 0 4 WITHSCORES   # bác sĩ được đặt nhiều nhất tháng
```
> "Giữ chỗ dùng `SET NX EX 600`: chỉ một người giữ được slot, quá 10 phút không xác nhận thì Redis tự xóa, không cần job dọn dẹp. Với SQL phải dùng `SELECT ... FOR UPDATE` và tự dọn khóa."

**Mở nắp — MongoDB:**
```js
db.appointments.find({ patientId: "usr-pat-01" }).sort({ _id: -1 }).limit(1).pretty()
```

**Điểm nhấn (tùy chọn, nếu có thời gian):** mở 2 trình duyệt cùng chọn **một** khung giờ → trình duyệt thứ hai bị báo slot đang được giữ. (Kịch bản đa luồng này đã có trong `tests/api/test_concurrency.py`, 3/3 PASSED.)

---

### Cảnh 2 — Lễ tân tiếp đón & hàng đợi (4 phút)

**Câu chuyện:** Anh An đến khám theo lịch hẹn **10:00 hôm nay** (`apt-0001`, đã có sẵn trong dữ liệu); cùng lúc có một cụ bà 80 tuổi đến khám không hẹn trước. Màn hình Lễ tân đã có sẵn 6 lượt khám buổi sáng (2 xong, 2 đang khám/chờ kết quả, 2 đang chờ).

| Bước | Thao tác | Điều cần nói |
|---|---|---|
| 2.1 | Cửa sổ Lễ tân: đăng nhập `letan / 123456` → `/reception` | Màn hình tiếp đón. |
| 2.2 | Tab **Tiếp đón (check-in)** → danh sách lịch hẹn → check-in lịch hẹn 10:00 của anh An | Lịch hẹn chuyển trạng thái **CHECKED_IN**, sinh phiếu **A-014** (Phòng Khám Nội 101; sáng nay đã cấp A-011…A-013). |
| 2.3 | Tab **"Khách Vãng Lai"** → **"Đăng Ký Hồ Sơ Bệnh Nhân Mới"** (nhập nhanh tên, SĐT, năm sinh) → chọn **"Mức độ ưu tiên"** = người cao tuổi → phòng **Phòng Khám Nội 101** | Bệnh nhân vãng lai được tạo hồ sơ ngay tại quầy. |
| 2.4 | Phiếu K80 hiện ra → bấm **"In lại phiếu K80"** | Phiếu nhiệt khổ 80mm; dãy số theo chuyên khoa: A = Nội (101/102), B = Tai Mũi Họng, C = Tiêu Hóa. |
| 2.4b | *(Tùy chọn)* mở tab mới `http://localhost:4200/lobby-display` (không cần đăng nhập) | Màn hình gọi số ở sảnh chờ, đọc hàng đợi thật qua API công khai `/api/queue/board` — chỉ hiện số phiếu và mã bệnh nhân đã che (BN-***xx), không lộ họ tên. Tự làm mới mỗi 10 giây. |
| 2.5 | Tab **Hàng đợi** → với cụ bà, bấm **"ưu tiên lên đầu hàng đợi"** | Ca ưu tiên được đưa lên đầu, đúng quy định ưu tiên người cao tuổi/khẩn cấp. |
| 2.6 | Tab **Bệnh nhân** — tìm kiếm hồ sơ theo tên/SĐT | Hồ sơ đọc từ MongoDB `patients`. |

**Mở nắp — Redis (cấp số thứ tự):**
```redis
KEYS counter:ticket:*
GET  counter:ticket:A:<ngày hôm nay>
TTL  counter:ticket:A:<ngày hôm nay>      # ~36 giờ, sang ngày mới tự đếm lại từ 1
```
> "Số thứ tự cấp bằng `INCR` — nguyên tử, 2 quầy bấm cùng lúc cũng không bao giờ trùng số. Benchmark đo được ~0,8 ms một lần cấp."

**Mở nắp — MongoDB:**
```js
db.queue_tickets.find().sort({ _id: -1 }).limit(3).pretty()
```

**Mở nắp — Cassandra (Audit Log):** việc tạo hồ sơ, check-in đều được ghi vết (xem lại ở Cảnh 6).

---

### Cảnh 3 — Bác sĩ khám bệnh & kê đơn an toàn (6 phút) — *cảnh quan trọng nhất*

**Câu chuyện:** Anh An có tiền sử tim mạch, đang dùng thuốc chống đông. Bác sĩ kê thêm Aspirin — hệ thống phải cảnh báo.

| Bước | Thao tác | Điều cần nói |
|---|---|---|
| 3.1 | Cửa sổ Bác sĩ: đăng nhập `bacsi / 123456` → `/doctor` | Màn hình hàng đợi của phòng khám. |
| 3.2 | Bấm **"Gọi số tiếp theo"** → **"Mời vào"** | Bác sĩ chỉ thấy bệnh nhân được phân cho mình (A-011 đã khám xong, A-014 anh An đang chờ). Phiếu chuyển **IN_PROGRESS**; màn hình bệnh nhân / lễ tân / sảnh chờ cập nhật. Biểu đồ sinh hiệu hiện 6 lần đo trước của anh An (01–11/2026, từ Cassandra). |
| 3.3 | Tab **Sinh hiệu**: nhập huyết áp 150/95, mạch 92, nhiệt độ 37, SpO2 97, cân nặng, chiều cao | Sinh hiệu là chuỗi thời gian → lưu Cassandra `patient_vital_signs`. |
| 3.4 | Tab **Chẩn đoán**: nhập triệu chứng, chọn mã **ICD-10** (ví dụ I10 – Tăng huyết áp) | Chẩn đoán chuẩn ICD-10. |
| 3.5 | Tab **"Chỉ Định Dịch Vụ Cận Lâm Sàng"**: chọn Xét nghiệm máu, Điện tim ECG | Dịch vụ lấy từ danh mục, giá sẽ tự vào hóa đơn. |
| 3.6 | Tab **"Kê Đơn Thuốc Điện Tử"**: thêm **Sintrom (Warfarin) WAR02**, rồi thêm **Aspirin pH8 ASP81** | Danh sách thuốc lấy từ kho MongoDB, thấy cả số tồn kho. |
| 3.7 | Khung **"An toàn tương tác thuốc (Neo4j Checked)"** hiện **cảnh báo CRITICAL** → bấm **"Chi tiết"** | "Aspirin + Warfarin làm tăng nguy cơ xuất huyết nghiêm trọng. Hệ thống duyệt đồ thị: Thuốc → Hoạt chất → INTERACTS_WITH." |
| 3.8 | *(Tùy chọn)* thêm **Augmentin 1g AUG1G** (Amoxicillin + Acid clavulanic) → cảnh báo **dị ứng Penicillin** | Bệnh nhân có dị ứng Penicillin trong hồ sơ. Xóa thuốc này khỏi đơn sau khi cho xem. |
| 3.9 | Bấm **Lưu nháp** | Bệnh án lưu ở trạng thái nháp, còn sửa được. |
| 3.10 | Bấm **Hoàn tất** → hệ thống yêu cầu **xác nhận đã đọc cảnh báo tương tác** → xác nhận → thông báo **"Đã lưu và khóa bệnh án"** | Bác sĩ chịu trách nhiệm chuyên môn: được kê nhưng phải xác nhận, việc xác nhận được ghi Audit Log. Sau khi khóa, **bệnh án không sửa được nữa** và **hóa đơn được lập tự động**. |
| 3.11 | Bấm **"In Bệnh Án"** | Bản in bệnh án/đơn thuốc. |

**Mở nắp — Neo4j Browser:**
```cypher
// Đường đi gây ra cảnh báo
MATCH p = (d1:Drug {code:'ASP81'})-[:CONTAINS]->(:ActiveIngredient)
          -[r:INTERACTS_WITH]-(:ActiveIngredient)<-[:CONTAINS]-(d2:Drug {code:'WAR02'})
RETURN p, r.severity;

// Toàn cảnh đồ thị tri thức thuốc
MATCH (n) RETURN n LIMIT 80;
```
> "Nếu làm bằng SQL phải JOIN nhiều tầng qua bảng trung gian; Neo4j đi thẳng theo con trỏ quan hệ, quét 5 hoạt chất mất ~6,5 ms."

**Mở nắp — API gợi ý thuốc thay thế** (chưa có nút trên giao diện, gọi API trực tiếp bằng Postman hoặc `curl` với token bác sĩ):
```
GET  http://localhost:8080/api/prescriptions/alternatives?drug=ASP81&avoid=WAR02&limit=5
POST http://localhost:8080/api/prescriptions/safety-check
     { "drugs": ["PLA75","NEX40"], "patientId": "usr-pat-01" }     → cảnh báo MAJOR (Plavix + Nexium)
```

**Mở nắp — MongoDB (bệnh án dạng document nhúng):**
```js
db.medical_records.find({ patientId: "usr-pat-01" }).sort({ _id: -1 }).limit(1).pretty()
// Chỉ ra: vitals, diagnosis (ICD-10), services, prescriptions nằm chung 1 document, isLocked: true
db.bills.find().sort({ _id: -1 }).limit(1).pretty()      // hóa đơn vừa sinh tự động, UNPAID
```

**Mở nắp — Cassandra:**
```sql
SELECT * FROM patient_vital_signs WHERE patient_id = 'usr-pat-01' LIMIT 5;
```

---

### Cảnh 4 — Thu ngân thanh toán (3 phút)

| Bước | Thao tác | Điều cần nói |
|---|---|---|
| 4.1 | Cửa sổ Lễ tân → tab **Thu ngân** (`/reception` → billing) | Hóa đơn của anh An đã có sẵn, gồm tiền khám + dịch vụ + thuốc. |
| 4.2 | Thử nhập số tiền **ít hơn** tổng → bấm thu | Hệ thống chặn thu thiếu tiền. |
| 4.3 | Chọn **"Thu Tiền mặt tại quầy"**, nhập đủ tiền → xác nhận | Hóa đơn chuyển **PAID**, tính tiền thối. Đồng thời **trừ tồn kho thuốc** (trừ "tất cả hoặc không", không bao giờ trừ hai lần). |
| 4.4 | *(Hoặc với hóa đơn mẫu `bill-005` – HD-2026-0126 của Nguyễn Văn Hùng, 1.242.000đ, chưa thanh toán)* chọn **"Thu qua VietQR động"** | Mã QR sinh động theo số tiền và mã hóa đơn. |
| 4.5 | Bấm **"In biên lai"** | Biên lai thanh toán. |
| 4.6 | Bấm **"Xuất sổ thu ngân"** → **"Tải file Excel (.xlsx)"** → mở file vừa tải | Sổ thu ngân trong ngày cho kế toán. |

**Mở nắp — MongoDB:**
```js
db.pharmacy_drugs.find({ code: { $in: ["WAR02","ASP81"] } }, { name:1, stock:1 })   // tồn kho đã giảm
db.stock_transactions.find().sort({ _id: -1 }).limit(3).pretty()                      // phiếu xuất kho
db.bills.find({ status: "PAID" }).sort({ _id: -1 }).limit(1).pretty()                // stockDeducted: true
```

---

### Cảnh 5 — Bệnh nhân xem lại (2 phút)

| Bước | Thao tác | Điều cần nói |
|---|---|---|
| 5.1 | Cửa sổ Bệnh nhân → **Hàng đợi** (`/patient/queue`) | Bệnh nhân theo dõi số thứ tự của mình từ điện thoại. |
| 5.2 | **Hóa đơn** (`/patient/billing`) → **"Quét Mã VietQR Thanh Toán Ngay"** → **"Tôi Đã Hoàn Tất Chuyển Khoản"** *(dùng một hóa đơn còn UNPAID)* | Bệnh nhân tự thanh toán online. |
| 5.3 | Chuông **Thông báo** | Thông báo đặt lịch, thanh toán (MongoDB `notifications`). |
| 5.4 | **Hồ sơ cá nhân** (`/patient/profile`) | Bệnh nhân tự cập nhật thông tin. |

| 5.5 | **Bệnh án** (`/patient/records`) | Danh sách bệnh án đã khóa đọc từ MongoDB: lần khám 05/11/2026 (I10 + E78.5, đơn Amlor 5mg) và bệnh án vừa khóa ở Cảnh 3. |

---

### Cảnh 6 — Quản trị viên (4 phút)

Cửa sổ Quản trị: đăng nhập `admin / 123456` → `/admin`.

| Bước | Thao tác | Điều cần nói |
|---|---|---|
| 6.1 | **Kho thuốc** (`/admin/pharmacy`) → lọc **"Tồn nguy cấp (≤ 10 đơn vị)"** | Cảnh báo thuốc sắp hết. |
| 6.2 | Chọn một thuốc → **"Nhập Kho Bổ Sung Thuốc"** → nhập số lượng | Ghi phiếu nhập vào `stock_transactions`, tồn kho tăng. |
| 6.3 | **"Thêm thuốc mới"** → cố ý nhập **giá bán thấp hơn giá nhập** → lưu | Bị chặn: không cho bán lỗ. Sửa lại giá đúng → lưu thành công. |
| 6.4 | Một thuốc → **"Ngừng kinh doanh"** | Thuốc ẩn khỏi danh sách kê đơn của bác sĩ. |
| 6.5 | **Nhân sự** (`/admin/users`) → **"Thêm nhân viên mới"** | Tạo tài khoản bác sĩ/lễ tân mới. |
| 6.6 | Khóa tài khoản `quan.do` (quản trị viên thứ hai) → thành công. Tiếp tục thử khóa nốt tài khoản quản trị đang đăng nhập → **bị chặn** | Quy tắc: luôn phải còn ít nhất 1 quản trị viên hoạt động. Mở khóa lại `quan.do` sau khi demo. |
| 6.7 | **Dịch vụ** (`/admin/services`) | Quản lý danh mục và giá dịch vụ cận lâm sàng. |
| 6.8 | **Lịch trực** (`/admin/schedules`) | Phân lịch làm việc cho bác sĩ. |
| 6.9 | **Bệnh nhân** (`/admin/patients`) → xem chi tiết, **"Đặt lại mật khẩu"** với `lan.huong` | Backend sinh mật khẩu tạm `SmartClinic@xxxx`, lưu bản băm BCrypt vào MongoDB, hiện một lần cho quản trị viên. Đăng nhập thử `lan.huong` bằng mật khẩu tạm → thành công. |
| 6.10 | **Khóa** tài khoản `lan.huong` → đăng nhập thử → báo "Tài khoản đang bị tạm khóa" → **Mở khóa** lại | Trạng thái `status: "LOCKED"` lưu trong MongoDB `patients`; thao tác được ghi Audit Log (ACCOUNT / UPDATE_STATUS). |

> Dashboard (`/admin`) tính trực tiếp từ MongoDB qua `GET /api/reports/dashboard`. Với dữ liệu mẫu (trước khi demo Cảnh 1–4): doanh thu hôm nay **1.442.000đ** (HD-2026-0125), lũy kế **3.959.000đ**; **6** lượt khám hôm nay (2 hoàn tất, 2 đang khám/chờ CLS, 2 đang chờ); **4** bác sĩ trực / **9** nhân sự hoạt động; **2** thuốc tồn nguy cấp (Augmentin 8 viên, Cozaar 5 viên). Sau Cảnh 4 các số này tăng theo — có thể chỉ cho giảng viên thấy.

**Mở nắp — Cassandra Audit Log** (chưa có màn hình riêng, dùng cqlsh hoặc API):
```sql
-- Mọi thao tác trên bệnh án vừa khóa ở Cảnh 3
SELECT * FROM audit_logs_by_entity WHERE entity_type = 'EMR' AND entity_id = '<mã bệnh án>' LIMIT 20;
-- Mọi thao tác của bác sĩ trong ngày
SELECT * FROM audit_logs_by_actor WHERE actor_id = 'bacsi' AND log_date = '2026-12-05' LIMIT 20;
-- Mọi lần KHÓA bệnh án trong ngày
SELECT * FROM audit_logs_by_action WHERE action_type = 'LOCK' AND log_date = '2026-12-05' LIMIT 20;
```

Hoặc qua API (token admin):
```
GET http://localhost:8080/api/admin/audit-logs?entityType=EMR&entityId=<mã bệnh án>
GET http://localhost:8080/api/admin/audit-logs?actorId=bacsi&date=2026-12-05
GET http://localhost:8080/api/admin/audit-logs?action=LOCK&date=2026-12-05
```
> "Cassandra không JOIN được nên ta thiết kế **query-first**: mỗi kiểu tra cứu có một bảng riêng; một sự kiện ghi đồng thời vào 3 bảng bằng `LOGGED BATCH` để không bảng nào thiếu."

---

### Cảnh 7 — Bảo mật & quy tắc nghiệp vụ (3 phút)

#### 7.1. BR-30 — Khóa tạm sau 5 lần đăng nhập sai

1. Mở cửa sổ ẩn danh mới → `/auth/login` → `ngoc.vo` + mật khẩu sai, bấm **4 lần** → mỗi lần báo "mật khẩu không chính xác".
2. Lần thứ **5** → báo **tài khoản tạm khóa 15 phút**.
3. Mở Redis cho xem bộ đếm:
   ```redis
   KEYS auth:login-fail:*
   GET  auth:login-fail:usr-rec-03      # = 5
   TTL  auth:login-fail:usr-rec-03      # ~900 giây
   ```
4. Cửa sổ Quản trị → Nhân sự → **Khóa** rồi **Mở khóa** `ngoc.vo` → mở khóa sẽ xóa bộ đếm, `GET auth:login-fail:usr-rec-03` trả về `(nil)`.

> "Bộ đếm dùng `INCR` + TTL 15 phút: không cần bảng lưu, tự hết hạn. Chống dò mật khẩu."

#### 7.2. BR-29 — Chỉ được dời/hủy lịch trước giờ hẹn ít nhất 2 giờ

| Bước | Thao tác | Kết quả mong đợi |
|---|---|---|
| a | Bệnh nhân đặt một lịch **hôm nay**, khung giờ bắt đầu **trong vòng 2 giờ tới** | Đặt thành công. |
| b | Vào **Hàng đợi / Lịch hẹn** → **Hủy lịch** | Báo lỗi: *"Chỉ được dời hoặc hủy lịch hẹn trực tuyến trước giờ hẹn tối thiểu 2 giờ. Vui lòng liên hệ quầy lễ tân..."* |
| c | Hủy lịch **ngày mai** đã đặt ở Cảnh 1 *(nếu chưa check-in)* | Hủy thành công → so sánh để thấy quy tắc. |

> "Lễ tân hủy/dời tại quầy thì không bị giới hạn này."

#### 7.3. Chống IDOR — bệnh nhân không xem được dữ liệu người khác

Dùng Postman với token của `benhnhan`, gọi API xem bệnh án/hóa đơn của một bệnh nhân khác → **403 Forbidden**.
(Đã có test tự động trong `tests/api/test_uc04_08_patient_portal.py`.)

#### 7.4. Phân quyền theo vai trò

Đang đăng nhập `benhnhan`, gõ thẳng URL `http://localhost:4200/admin` → bị chặn/chuyển hướng. Gọi API `/api/admin/...` bằng token bệnh nhân → **403**.

#### 7.5. Đăng xuất vô hiệu hóa token

Đăng xuất một tài khoản → dùng lại token cũ gọi API → **401**.
```redis
KEYS auth:blacklist:*        # jti của token đã đăng xuất, TTL = thời gian sống còn lại của token
```

#### 7.6. Tài khoản bị khóa

Đăng nhập `duy.tran` → bị từ chối vì tài khoản đã bị khóa.

---

### Phần kết — Kết quả kiểm thử & hiệu năng (2 phút)

**Kiểm thử tự động:**

| Bộ kiểm thử | Công cụ | Kết quả |
|---|---|---|
| Unit/Integration backend | JUnit 5 (27 lớp test) | **155/155 PASSED** (~4,3 giây) |
| API, bảo mật RBAC, IDOR, đa luồng | Pytest (`tests/api/`) | **47/47 PASSED** (4,74 giây) |
| E2E giao diện | `tests/e2e/` | Theo báo cáo kiểm thử |
| Bộ test case thủ công | `tests/SmartClinic_TestCases.xlsx`, Postman Collection | — |

**Benchmark trên 4 CSDL** (trích `tests/BAO_CAO_KET_QUA_KIEM_THU.md`):

| CSDL | Tác vụ | Kết quả |
|---|---|---|
| Redis | `INCR` cấp số / `SET NX EX` giữ chỗ | 0,789 ms / 1,058 ms (p95 < 2,5 ms) |
| MongoDB | Đọc 1 bệnh án nhúng đầy đủ | 1,366 ms (p95 2,194 ms) |
| Cassandra | Ghi sinh hiệu / ghi Audit Log 3 bảng `LOGGED BATCH` | 2,493 ms/dòng / 3,235 ms |
| Neo4j | Quét DDI 5 hoạt chất / chống chỉ định / gợi ý thay thế | 6,549 ms / 5,517 ms / 13,729 ms |

**Script truy vấn** để giảng viên tự kiểm tra: thư mục `scripts/` có 4 file cho 4 CSDL (`01_mongodb_queries.js`, `02_redis_queries.redis`, `03_cassandra_queries.cql`, `04_neo4j_queries.cypher`) và bản chia theo tính năng trong các thư mục con.

**Lời kết:**
> "Smart Clinic số hóa trọn vẹn một ca khám, mỗi CSDL NoSQL được chọn vì đúng bài toán của nó chứ không phải vì công nghệ: Redis cho tốc độ và tranh chấp đồng thời, MongoDB cho hồ sơ linh hoạt, Cassandra cho dữ liệu ghi liên tục và nhật ký không thể sửa, Neo4j cho tri thức thuốc dạng quan hệ."

---

## 5. Phương án dự phòng khi gặp sự cố

| Sự cố | Cách xử lý nhanh |
|---|---|
| Cassandra khởi động chậm / lỗi | Đợi thêm 1–2 phút; `docker compose restart cassandra`. Trong lúc chờ, demo các cảnh không cần sinh hiệu. |
| Một CSDL không kết nối được | Chạy backend chế độ bộ nhớ: đổi `clinic.storage=memory` → demo được toàn bộ luồng giao diện (giải thích đây là chế độ dự phòng có sẵn trong thiết kế). |
| Không có cảnh báo Sintrom | Kiểm tra đã chạy bước 2.2 (WAR02 tồn 150 viên); nếu vẫn thiếu, dùng cặp **PLA75 + NEX40** (cảnh báo MAJOR) hoặc gọi API `safety-check` với `["ASP81","WAR02"]`. |
| Lỡ tự khóa tài khoản demo khi đăng nhập sai | `redis-cli DEL auth:login-fail:<mã tài khoản>` (ví dụ `usr-doc-01` cho `bacsi`). |
| Slot giờ đã bị giữ | Chọn khung giờ khác hoặc `redis-cli DEL slot:lock:<key>`. |
| Không gửi được email OTP quên mật khẩu | Không có SMTP thì mã OTP được ghi ra **log backend** — mở log để lấy mã (hoặc bật `clinic.auth.expose-dev-otp=true` để trang quên mật khẩu hiện mã). |
| Mất mạng / máy lỗi | Có sẵn video quay màn hình toàn bộ kịch bản (quay trước 1 bản). |

---

## 6. Những điểm cần nói thẳng (giới hạn hiện tại)

Nói chủ động sẽ được đánh giá cao hơn là để giảng viên tự phát hiện:

- **Chưa có màn hình** Audit Log và gợi ý thuốc thay thế — đã có API, demo qua API/cqlsh.
- **JWT chưa có refresh token** — hết 8 giờ phải đăng nhập lại.
- **VietQR là mô phỏng**, chưa nối cổng thanh toán ngân hàng thật; thanh toán được xác nhận thủ công.
- **Dữ liệu mẫu có ngày cố định** (xoay quanh 05/12/2026); demo vào ngày khác thì phần "hôm nay" trống và cần tạo dữ liệu mới trong buổi demo.
- Hệ thống chạy một nút cho mỗi CSDL (Docker trên 1 máy), chưa triển khai cụm/replica.

---

## 7. Câu hỏi giảng viên có thể đặt & gợi ý trả lời

**H1. Tại sao không dùng một CSDL quan hệ cho tất cả?**
> Mỗi bài toán có đặc thù khác nhau: tranh chấp slot cần tốc độ RAM và khóa nguyên tử (Redis); bệnh án mỗi chuyên khoa một cấu trúc (MongoDB); sinh hiệu và nhật ký ghi liên tục, chỉ thêm không sửa (Cassandra); tương tác thuốc là quan hệ nhiều-nhiều nhiều tầng (Neo4j). Bảng benchmark ở phần kết so sánh với cách làm bằng SQL.

**H2. Nếu Redis mất dữ liệu thì sao?**
> Redis chỉ giữ dữ liệu tạm có TTL (giữ chỗ, bộ đếm, OTP, blacklist). Redis bật AOF (`--appendonly yes`). Dữ liệu chính (lịch hẹn, phiếu, bệnh án) luôn nằm ở MongoDB.

**H3. Làm sao đảm bảo nhất quán giữa các CSDL (không có transaction chung)?**
> Dữ liệu nghiệp vụ chính có một nguồn sự thật là MongoDB. Thao tác quan trọng như trừ kho làm theo kiểu "tất cả hoặc không" và có cờ `stockDeducted` để không trừ hai lần; Audit Log ghi 3 bảng trong cùng một `LOGGED BATCH`.

**H4. Tại sao Audit Log phải có 3 bảng?**
> Cassandra chỉ truy vấn hiệu quả theo partition key. 3 câu hỏi khác nhau (theo đối tượng, theo người làm, theo hành động/ngày) nên cần 3 bảng với 3 khóa phân vùng — mô hình query-first.

**H5. Bệnh án đã khóa có sửa được không?**
> Không. Sau khi bác sĩ khóa (`isLocked: true`), mọi yêu cầu sửa bị từ chối; mọi thao tác được ghi Audit Log. Đây là yêu cầu pháp lý về bệnh án điện tử.

**H6. Cảnh báo tương tác thuốc có chặn bác sĩ kê đơn không?**
> Cảnh báo CRITICAL buộc bác sĩ phải xác nhận đã đọc trước khi lưu, nhưng không cấm hẳn — quyết định chuyên môn thuộc về bác sĩ; việc xác nhận được ghi lại để truy vết.

**H7. Hai lễ tân cấp số cùng lúc có trùng không?**
> Không, vì `INCR` của Redis là nguyên tử (Redis xử lý lệnh tuần tự trên một luồng). Đã có test đa luồng chứng minh.

**H8. Bảo mật JWT thế nào?**
> HS256, sống 8 giờ; đăng xuất đưa `jti` vào blacklist Redis; đã test chặn token giả chữ ký, token `alg=none`, NoSQL Injection ở form đăng nhập; khóa tạm sau 5 lần sai.

**H9. Dữ liệu Neo4j lấy từ đâu, cập nhật thế nào?**
> Khởi tạo từ `database/neo4j/init-graph.cypher` (thuốc, hoạt chất, nhóm thuốc, bệnh, quan hệ tương tác/chống chỉ định). Thêm tương tác mới chỉ cần tạo thêm quan hệ `INTERACTS_WITH`, không phải sửa code.

**H10. Nhóm đã kiểm thử những gì?**
> 160 test JUnit, 47 test API Pytest (gồm bảo mật và đa luồng), test E2E, bộ test case Excel và Postman Collection, benchmark trên cả 4 CSDL — chi tiết trong `tests/BAO_CAO_KET_QUA_KIEM_THU.md`.

---

## 8. Dọn dẹp sau demo

```bash
# Mở khóa các tài khoản đã thử
docker exec clinic-redis redis-cli --scan --pattern 'auth:login-fail:*' | xargs -r docker exec -i clinic-redis redis-cli DEL
# Dừng hệ thống (giữ dữ liệu)
docker compose stop
```
Mở khóa lại tài khoản `quan.do` nếu đã khóa ở Cảnh 6, hoặc chạy lại `bash scripts/reset_demo_data.sh` để đưa toàn bộ dữ liệu về trạng thái ban đầu.
