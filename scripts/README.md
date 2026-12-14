# Scripts truy vấn theo chức năng — Smart Clinic EMR

Thư mục này chứa lệnh khởi tạo cụm database, script truy vấn theo nghiệp vụ trên web, cùng hướng dẫn chạy cho MongoDB, Redis, Cassandra và Neo4j. Schema, dữ liệu seed và truy vấn của từng hệ quản trị được đặt chung trong thư mục con tương ứng của `scripts/`.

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
docker exec clinic-redis sh -c 'redis-cli < /tmp/clinic-redis-queries.redis'

docker cp scripts/cassandra/queries_by_feature.cql clinic-cassandra:/tmp/clinic-cassandra-queries.cql
docker exec clinic-cassandra cqlsh -f /tmp/clinic-cassandra-queries.cql

docker cp scripts/neo4j/queries_by_feature.cypher clinic-neo4j:/tmp/clinic-neo4j-queries.cypher
docker exec clinic-neo4j cypher-shell -u neo4j -p clinic12345 -f /tmp/clinic-neo4j-queries.cypher
```

## 3. Ánh xạ màn hình / nghiệp vụ web sang database

### MongoDB — `mongodb/queries_by_feature.js`

Nguồn dữ liệu nghiệp vụ chính được lưu dạng document: hồ sơ bệnh nhân và hồ sơ tài khoản; lịch khám, lịch bác sĩ, phiếu hàng đợi; EMR, chẩn đoán ICD-10, chỉ định dịch vụ và đơn thuốc; hóa đơn và thanh toán; danh mục dịch vụ, dược, giao dịch kho; thông báo; báo cáo, dự báo tồn kho và nhắc tái khám. Script bao gồm tạo/tìm/cập nhật hồ sơ, đặt và tra cứu lịch, check-in/cấp số/chuyển trạng thái hàng đợi, lưu và khóa EMR, lập hóa đơn/thu tiền/sổ thu ngân, quản trị kho, tổng hợp dashboard và tạo nhắc tái khám.

### Redis — `redis/queries_by_feature.redis`

Các thao tác trạng thái ngắn hạn/tốc độ cao: giữ chỗ slot khám có TTL và giải phóng khóa; cấp số thứ tự nguyên tử theo quầy/ngày; OTP và giới hạn lần nhập sai; leaderboard bác sĩ; blacklist JWT; khóa đăng nhập tạm thời; quản lý phiên đa thiết bị và thu hồi phiên bằng Lua.

### Cassandra — `cassandra/queries_by_feature.cql`

Dữ liệu chuỗi thời gian và kiểm toán: ghi/đọc/lọc/thống kê sinh hiệu để vẽ lịch sử sức khỏe; ghi batch audit; tra lịch sử theo hồ sơ/hóa đơn, nhân viên, hành động rủi ro; đối soát thanh toán VNPay và điều chỉnh kho theo ngày.

### Neo4j — `neo4j/queries_by_feature.cypher`

Tính năng kê đơn an toàn: tương tác thuốc (DDI), chống chỉ định theo ICD-10, dị ứng theo nhóm dược lý, thuốc thay thế an toàn, giải thích đường đi giữa thuốc, bóc tách hoạt chất/nhóm thuốc, phân tích hoạt chất rủi ro và độ phủ điều trị.

Bốn file truy vấn trong các thư mục con là nguồn duy nhất và được runner sử dụng trực tiếp.

## 4. Chạy thủ công với client cài trên máy

```powershell
mongosh mongodb://localhost:27017/clinic_db scripts/mongodb/queries_by_feature.js
redis-cli -h localhost -p 6379 < scripts/redis/queries_by_feature.redis
cqlsh localhost 9042 -f scripts/cassandra/queries_by_feature.cql
cypher-shell -a bolt://localhost:7687 -u neo4j -p clinic12345 -f scripts/neo4j/queries_by_feature.cypher
```

Thông tin kết nối phát sinh từ `docker-compose.yml` và `backend/src/main/resources/application.properties`. Backend dùng các database này khi `clinic.storage=nosql`.

## 5. Thông tin đăng nhập Neo4j (Browser / Bolt / cypher-shell)

- **Neo4j Browser (GUI)**: `http://localhost:7474`
- **Connect URL (Bolt)**: `bolt://localhost:7687`
- **Username**: `neo4j`
- **Password**: `clinic12345`
