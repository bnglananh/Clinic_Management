# DANH SÁCH TOÀN BỘ TÀI KHOẢN ĐĂNG NHẬP HỆ THỐNG

Tài liệu này tổng hợp **tất cả các tài khoản có thể đăng nhập** trong hệ thống **Smart Clinic EMR** (dữ liệu seed chuẩn trong `scripts/mongodb/seed/staff_accounts.json` và `scripts/mongodb/seed/patients.json`), cùng thông tin kết nối 4 cơ sở dữ liệu.

> **Lưu ý khi đăng nhập**: Hệ thống hỗ trợ đăng nhập bằng **Tên đăng nhập (`username`)**, **Số điện thoại (`phone`)** hoặc **Email**.

---

## 1. TÀI KHOẢN QUẢN TRỊ VIÊN (`ADMIN`)

| Tên đăng nhập | Mật khẩu | Họ và tên | Bộ phận | Email | Trạng thái |
|---|---|---|---|---|---|
| `admin` | `123456` | Lê Hoàng Sơn | Ban Giám Đốc & CNTT | `admin@smartclinic.vn` | `ACTIVE` |
| `quan.do` | `123456` | Đỗ Minh Quân | Phòng Công Nghệ Thông Tin | `quan.do@smartclinic.vn` | `ACTIVE` |

---

## 2. TÀI KHOẢN BÁC SĨ (`DOCTOR`)

| Tên đăng nhập | Mật khẩu | Họ và tên | Chuyên khoa | Email | Trạng thái |
|---|---|---|---|---|---|
| `bacsi` | `123456` | TS.BS Trần Minh Hoàng | Khoa Tim Mạch | `bacsi@smartclinic.vn` | `ACTIVE` |
| `mai.lan` | `123456` | ThS.BS Nguyễn Thị Mai Lan | Khoa Nội Tổng Quát | `mailan.nguyen@smartclinic.vn` | `ACTIVE` |
| `hung.le` | `123456` | BS.CKI Lê Quốc Hưng | Khoa Tiêu Hóa | `hung.le@smartclinic.vn` | `ACTIVE` |
| `tri.pham` | `123456` | TS.BS Phạm Đức Trí | Khoa Tai Mũi Họng | `tri.pham@smartclinic.vn` | `ACTIVE` |
| `bs.canlamsang` | `123456` | BS.CKI Nguyễn Minh Khoa | Khoa Cận Lâm Sàng (Xét nghiệm & CĐHA) | `khoa.cls@smartclinic.vn` | `ACTIVE` |

---

## 3. TÀI KHOẢN LỄ TÂN / THU NGÂN (`RECEPTIONIST`)

| Tên đăng nhập | Mật khẩu | Họ và tên | Bộ phận | Email | Trạng thái |
|---|---|---|---|---|---|
| `letan` | `123456` | Nguyễn Thị Mai | Quầy Tiếp Đón & Thu Ngân | `letan@smartclinic.vn` | `ACTIVE` |
| `huong.pham` | `123456` | Phạm Thu Hương | Quầy Tiếp Đón & Thu Ngân | `huong.pham@smartclinic.vn` | `ACTIVE` |
| `ngoc.vo` | `123456` | Võ Thị Bích Ngọc | Quầy Tiếp Đón & Thu Ngân | `ngoc.vo@smartclinic.vn` | `ACTIVE` |
| `duy.tran` | `123456` | Trần Quốc Duy | Quầy Tiếp Đón | `duy.tran@smartclinic.vn` | `LOCKED` *(tài khoản mẫu bị khóa để test)* |

---

## 4. TÀI KHOẢN BỆNH NHÂN (`PATIENT`)

### 4.1. Tài khoản có sẵn trong bộ dữ liệu mẫu
| Mã BN | Tên đăng nhập | SĐT (cũng dùng đăng nhập) | Mật khẩu | Họ và tên | Email | Ghi chú |
|---|---|---|---|---|---|---|
| `BN-2024-0001` | `benhnhan` | `0977889900` | `123456` | Phạm Văn An | `an.pham@gmail.com` | Có tiền sử **Dị ứng Penicillin**, hải sản |
| `BN-2024-0002` | `lan.huong` | `0988223344` | `123456` | Trần Thị Lan Hương | `lanhuong.tran@gmail.com` | Không dị ứng thuốc |

### 4.2. Tài khoản bệnh nhân phát sinh khi sử dụng
- **Khách vãng lai (Lễ tân tạo hồ sơ tại quầy `/reception/checkin`)**: Hệ thống tự động kích hoạt tài khoản với:
  - **Tên đăng nhập**: **Số điện thoại** của bệnh nhân
  - **Mật khẩu mặc định**: `123456`
- **Bệnh nhân tự đăng ký tại `/auth/register`**: Đăng nhập bằng **SĐT** (hoặc `username` / `email`) và mật khẩu đã tạo lúc đăng ký.
- *(Lưu ý: 13 hồ sơ bệnh nhân mẫu còn lại `p-001` .. `p-016` là hồ sơ khám bệnh tại quầy chưa kích hoạt tài khoản đăng nhập).*

---

## 5. TÀI KHOẢN KẾT NỐI 4 CƠ SỞ DỮ LIỆU

| Hệ CSDL | Địa chỉ / Giao diện | Username | Password | Ghi chú |
|---|---|---|---|---|
| **MongoDB** | `mongodb://localhost:27017/clinic_db` | *(Không bật auth local)* | *(Không)* | Dùng MongoDB Compass hoặc `mongosh` |
| **Redis** | `127.0.0.1:6379` (Insight: `http://localhost:5540`) | *(Không bật auth local)* | *(Không)* | Dùng Redis Insight hoặc `redis-cli` |
| **Cassandra** | `127.0.0.1:9042` | *(Không bật auth local)* | *(Không)* | Keyspace: `clinic_keyspace`, dùng `cqlsh` |
| **Neo4j** | `http://localhost:7474` / `bolt://localhost:7687` | `neo4j` | `clinic12345` | Dùng Neo4j Browser hoặc `cypher-shell` |
