# Scripts truy vấn theo chức năng — Smart Clinic EMR

Thư mục này chứa lệnh khởi tạo cụm database, script truy vấn theo nghiệp vụ trên web, cùng hướng dẫn chạy cho MongoDB, Redis, Cassandra và Neo4j. Schema, dữ liệu seed và truy vấn của từng hệ quản trị được đặt chung trong thư mục con tương ứng của `scripts/`.

```text
scripts/
├── setup_databases.ps1        # Khởi tạo 4 container CSDL và kiểm tra healthy
├── run_queries.ps1            # Chạy kiểm chứng toàn bộ truy vấn trên 4 CSDL
├── reset_demo_data.sh         # Nạp lại dữ liệu mẫu sạch cho buổi demo
├── tools/                     # Công cụ hỗ trợ dữ liệu seed
│   ├── expand_seed_data.py    # Mở rộng bộ dữ liệu seed MongoDB + Cassandra
│   └── shift_demo_dates.py    # Dịch ngày dữ liệu mẫu khớp với ngày demo
├── mongodb/                   # init-mongo.js, seed-data.sh, seed/*.json, queries_by_feature.js
├── redis/                     # init-redis.redis, queries_by_feature.redis
├── cassandra/                 # init-schema.cql, seed-data.cql, queries_by_feature.cql
└── neo4j/                     # init-graph.cypher, queries_by_feature.cypher
```

## 1. Khởi tạo từ đầu

Yêu cầu Docker Desktop đang chạy. Tại thư mục gốc dự án:

```powershell
.\scripts\setup_databases.ps1
# hoặc: docker compose up -d

docker compose ps
```

Compose tạo database và schema từ các file sau, sau đó nạp dữ liệu mẫu:

| Database | Lệnh tạo schema / dữ liệu ban đầu |
|---|---|
| MongoDB | `scripts/mongodb/init-mongo.js`, `scripts/mongodb/seed-data.sh`, `scripts/mongodb/seed/*.json` (entrypoint khi volume database rỗng) |
| Redis | `scripts/redis/init-redis.redis` (service `redis-init`) |
| Cassandra | `scripts/cassandra/init-schema.cql`, rồi `scripts/cassandra/seed-data.cql` (`cassandra-init`) |
| Neo4j | `scripts/neo4j/init-graph.cypher` (`neo4j-init`) |

Đợi bốn database ở trạng thái `healthy` và các service `*-init` kết thúc thành công. Dữ liệu được nạp ở lần khởi tạo đầu và lưu trong Docker volumes: lần chạy dự án tiếp theo vẫn có dữ liệu, nhưng không nạp lại seed làm mất thay đổi. MongoDB chỉ chạy init khi volume mới; Redis dùng marker `clinic:init:redis:v1`; Cassandra dùng `IF NOT EXISTS`/upsert; Neo4j dùng `MERGE`. **Muốn tạo lại toàn bộ dữ liệu từ đầu**, dùng `docker compose down -v` rồi chạy setup lại; lệnh này xóa các volume database hiện có.

## 2. Chạy toàn bộ tập truy vấn

Sau khi cụm healthy và đã seed:

```powershell
.\scripts\run_queries.ps1
```

Runner chép từng file vào container rồi thực thi bằng client tương ứng; dừng ngay khi một database báo lỗi. Các file truy vấn dùng mã demo có namespace riêng. MongoDB dọn bản ghi demo ở cuối; Redis xóa các key demo ở cuối. Cassandra có lệnh ghi rồi xóa dòng sinh hiệu demo; batch audit tạo một sự kiện demo và giữ lại để có thể truy vấn. Những phần còn lại của Cassandra chủ yếu đọc. Neo4j là tập truy vấn đọc.

Có thể chạy riêng từng file:

```powershell
docker cp scripts/mongodb/queries_by_feature.js clinic-mongodb:/tmp/clinic-mongodb-queries.js
docker exec clinic-mongodb mongosh clinic_db --file /tmp/clinic-mongodb-queries.js

docker cp scripts/redis/queries_by_feature.redis clinic-redis:/tmp/clinic-redis-queries.redis
docker exec clinic-redis sh -c "grep -v '^[[:space:]]*#' /tmp/clinic-redis-queries.redis | redis-cli"

docker cp scripts/cassandra/queries_by_feature.cql clinic-cassandra:/tmp/clinic-cassandra-queries.cql
docker exec clinic-cassandra cqlsh -f /tmp/clinic-cassandra-queries.cql

docker cp scripts/neo4j/queries_by_feature.cypher clinic-neo4j:/tmp/clinic-neo4j-queries.cypher
docker exec clinic-neo4j cypher-shell -u neo4j -p clinic12345 -f /tmp/clinic-neo4j-queries.cypher
```

## 3. Ánh xạ màn hình / nghiệp vụ web sang database

### MongoDB — `mongodb/queries_by_feature.js`

Nguồn dữ liệu nghiệp vụ chính được lưu dạng document: hồ sơ bệnh nhân và tài khoản nhân viên; lịch khám, ca bác sĩ, phiếu hàng đợi; EMR, ICD-10, chỉ định dịch vụ và đơn thuốc; hóa đơn; danh mục dịch vụ/thuốc và giao dịch kho; thông báo. Các nhóm truy vấn trong script gồm 13 phân hệ (FEATURE 1 – 13): CRUD bệnh nhân, lịch hẹn 15 phút, khách vãng lai & xếp lịch trống gần nhất, hàng đợi ưu tiên, EMR/ICD-10/phụ lục bệnh án, trả kết quả cận lâm sàng, hóa đơn Tiền mặt & VietQR, kho dược & dự báo ngày hết thuốc, nhắc tái khám, danh sách/bộ lọc mọi màn hình web (mục 11), thống kê Dashboard & doanh thu theo khoa (mục 12), và quản trị CRUD tài khoản/thuốc/dịch vụ/lịch trực/outbox/counters (mục 13).

### Redis — `redis/queries_by_feature.redis`

Các thao tác trạng thái ngắn hạn/tốc độ cao: giữ chỗ slot khám có TTL và giải phóng khóa; cấp số thứ tự nguyên tử theo quầy/ngày; OTP và giới hạn lần nhập sai; leaderboard bác sĩ; blacklist JWT; khóa đăng nhập tạm thời; theo dõi jti của người dùng, thu hồi mọi phiên; refresh token dùng một lần bằng `GETDEL`. Backend hiện không lưu metadata thiết bị và không có thao tác thu hồi một phiên riêng.

### Cassandra — `cassandra/queries_by_feature.cql`

Dữ liệu chuỗi thời gian và kiểm toán: ghi/đọc/lọc/thống kê sinh hiệu để vẽ lịch sử sức khỏe; ghi batch audit; tra lịch sử theo hồ sơ/hóa đơn, nhân viên, hành động rủi ro (`LOCK`, `CANCEL`); đối soát thanh toán VietQR/Tiền mặt (`PAY_VIETQR`, `PAY_CASH`) và điều chỉnh kho (`ADJUST_STOCK`); truy vết trả kết quả cận lâm sàng (`CLS_RESULT`), khóa/mở khóa tài khoản (`UPDATE_STATUS`) và tạo hồ sơ (`CREATE`).

### Neo4j — `neo4j/queries_by_feature.cypher`

Tính năng kê đơn an toàn: tương tác thuốc (DDI), chống chỉ định theo ICD-10, dị ứng theo nhóm dược lý, thuốc thay thế an toàn, giải thích đường đi giữa thuốc, bóc tách hoạt chất/nhóm thuốc, phân tích hoạt chất rủi ro, độ phủ điều trị, đồng bộ thuốc mới từ MongoDB sang đồ thị (`MERGE`) và thống kê tổng quan đồ thị dược lý.

Bốn file `queries_by_feature` trong các thư mục con là đầu vào mà `run_queries.ps1` thực thi. Các file `database/*/queries.*` là tài liệu/truy vấn bổ sung, không phải runner input.

### Ma trận đối chiếu chức năng web → truy vấn CSDL

| Màn hình / API | CSDL và nhóm truy vấn |
|---|---|
| Đăng nhập, quên/đổi mật khẩu, OTP, đăng xuất, phiên và refresh | Redis 3, 5–8; tài khoản bệnh nhân/nhân viên trong MongoDB 11.1, 11.13–11.14 |
| Danh sách/chi tiết/tìm kiếm bệnh nhân, hồ sơ cá nhân, lịch sử khám | MongoDB 1, 11.2, 11.12–11.14; Cassandra 1 (lịch sử sinh hiệu) |
| Lịch hẹn, bác sĩ đặt lịch, dời/hủy, slot giữ chỗ, leaderboard | MongoDB 2, 11.3, 11.17; Redis 1–2, 4 |
| Tiếp đón, queue, gọi số, bảng sảnh, theo dõi trạng thái | MongoDB 3, 11.11, 11.16; Redis 2; Cassandra audit theo entity/action |
| EMR, ICD-10, sinh hiệu, chỉ định và trả kết quả cận lâm sàng | MongoDB 4, 11.7–11.9; Cassandra 1; Cassandra audit 2–5 |
| Kê đơn an toàn: tương tác, chống chỉ định, dị ứng/nhóm thuốc, thuốc thay thế | Neo4j 1–8 |
| Hóa đơn, thu ngân, thanh toán, sổ thu, đối soát và lịch sử bệnh nhân | MongoDB 5, 8.2, 11.4, 11.12, 12.1b; Cassandra audit 3–6 |
| Dược, điều chỉnh/trừ kho, tồn thấp/nguy cấp, giao dịch, dự báo | MongoDB 6, 8.1, 11.5; Cassandra audit 5–6; Neo4j đồng bộ danh mục thuốc |
| Quản trị nhân viên, quyền, lịch bác sĩ, danh mục dịch vụ | MongoDB 10, 11.1, 11.6, 11.15, 11.17; vai trò/quyền chuẩn được định nghĩa trong backend |
| Thông báo, unread count, nhắc tái khám | MongoDB 9–10, 11.10; Cassandra audit khi phát sinh sự kiện được đánh dấu audit |
| Dashboard, thống kê khoa, báo cáo điều hành | MongoDB 7 và 12; Redis 4 (leaderboard bác sĩ) |

Ma trận này bao phủ các truy vấn đọc, tổng hợp và các thao tác dữ liệu tiêu biểu của từng miền. Các quy tắc phân quyền HTTP, gửi email, ký callback VNPay/VietQR, phát SSE, tạo token và các biểu mẫu CRUD do service/controller thực hiện; script CSDL minh họa truy vấn/lưu trữ tương ứng, không thay thế các luồng giao thức của API.

## 4. Công cụ dữ liệu mẫu

- `tools/expand_seed_data.py` mở rộng các seed Compose dùng tại `scripts/mongodb/seed/` và `scripts/cassandra/seed-data.cql`. Chạy từ thư mục gốc bằng `python scripts/tools/expand_seed_data.py`; script giữ dữ liệu gốc và chỉ thêm phần mở rộng một lần.
- `tools/shift_demo_dates.py` dịch ngày trong file seed ra stdout, không sửa file nguồn. `reset_demo_data.sh` dùng nó để dựng dữ liệu theo ngày demo.
- `reset_demo_data.sh [YYYY-MM-DD]` nạp lại dữ liệu demo vào các container đang chạy. Lệnh này xóa dữ liệu trong các collection/bảng/key thuộc bộ seed trước khi nạp; chỉ dùng khi muốn đặt lại dữ liệu demo.

## 5. Chạy thủ công với client cài trên máy

```powershell
mongosh mongodb://localhost:27017/clinic_db scripts/mongodb/queries_by_feature.js
grep -v '^[[:space:]]*#' scripts/redis/queries_by_feature.redis | redis-cli -h localhost -p 6379
cqlsh localhost 9042 -f scripts/cassandra/queries_by_feature.cql
cypher-shell -a bolt://localhost:7687 -u neo4j -p clinic12345 -f scripts/neo4j/queries_by_feature.cypher
```

Thông tin kết nối phát sinh từ `docker-compose.yml` và `backend/src/main/resources/application.properties`. Backend dùng các database này khi `clinic.storage=nosql`.

## 6. Thông tin đăng nhập Neo4j (Browser / Bolt / cypher-shell)

- **Neo4j Browser (GUI)**: `http://localhost:7474`
- **Connect URL (Bolt)**: `bolt://localhost:7687`
- **Username**: `neo4j`
- **Password**: `clinic12345`
