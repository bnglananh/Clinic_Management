
# HỆ THỐNG CƠ SỞ DỮ LIỆU ĐA MÔ HÌNH (POLYGLOT PERSISTENCE)

> **Dự án**: Smart Clinic EMR – Quản Lý Phòng Khám Thông Minh  
> **Kiến trúc**: Polyglot Persistence phân bổ dữ liệu chuyên biệt trên 4 hệ CSDL NoSQL: **MongoDB, Redis, Apache Cassandra, Neo4j**.

---

## 1. TỔNG QUAN PHÂN BỔ DỮ LIỆU

Hệ thống tận dụng tối đa thế mạnh của từng công nghệ NoSQL để giải quyết các bài toán y tế chuyên biệt:

```
                            +-----------------------------+
                            | Spring Boot RESTful Backend |
                            +-----------------------------+
                                /         |         \         \
                               /          |          \         \
                              v           v           v         v
             +------------------+ +-------------+ +-----------+ +------------+
             |     MongoDB      | |    Redis    | | Cassandra | |   Neo4j    |
             | (Document Store) | | (Key-Value) | | (Columnar)| |  (Graph)   |
             +------------------+ +-------------+ +-----------+ +------------+
             | • Bệnh án EMR    | | • Khóa slot | | • Chuỗi   | | • Đồ thị   |
             | • Bệnh nhân      | |   lịch hẹn  | |   thời    | |   tri thức |
             | • Toa thuốc      | | • Hàng đợi  | |   gian    | |   thuốc    |
             | • Hóa đơn viện   | |   realtime  | |   sinh    | | • Tương    |
             |   phí            | | • Blacklist | |   hiệu    | |   tác DDI  |
             | • Danh mục Dược  | |   JWT token | | • Audit   | | • Chống chỉ|
             |   & Dịch vụ      | | • OTP reset | |   Log     | |   định     |
             +------------------+ +-------------+ +-----------+ +------------+
```

---

## 2. BẢNG THÔNG SỐ CỤM 4 DATABASE (DOCKER COMPOSE)

Tất cả 4 cơ sở dữ liệu được cấu hình đồng bộ trong file `docker-compose.yml` ở thư mục gốc của dự án:

| Hệ CSDL NoSQL | Tên Container | Cổng ánh xạ (Host) | Thông số RAM | Tài khoản & Thông tin cấu hình |
|---|---|---|---|---|
| **MongoDB v7.0** | `clinic-mongodb` | `127.0.0.1:27017` | Giới hạn 512MB (WiredTiger 256MB) | Database: `clinic_db`<br>URL: `mongodb://localhost:27017/clinic_db` |
| **Redis v7.4** | `clinic-redis` | `127.0.0.1:6379` | Giới hạn 128MB (maxmemory 64mb) | Host: `localhost:6379`<br>Policy: `volatile-lru` |
| **Apache Cassandra v4.1** | `clinic-cassandra` | `127.0.0.1:9042` | Giới hạn 1GB (Heap 384MB) | Keyspace: `clinic_keyspace`<br>Datacenter: `datacenter1` |
| **Neo4j v5.26** | `clinic-neo4j` | `127.0.0.1:7474` (Web)<br>`127.0.0.1:7687` (Bolt) | Giới hạn 768MB (Heap 384MB) | URI: `bolt://localhost:7687`<br>User: `neo4j` / Password: `clinic12345` |

---

## Vị trí các lệnh schema và dữ liệu mẫu

Toàn bộ lệnh khởi tạo hiện nằm trong `scripts/<database>/` cùng với truy vấn theo tính năng: `scripts/mongodb/`, `scripts/redis/`, `scripts/cassandra/`, `scripts/neo4j/`. Docker Compose mount và chạy trực tiếp các file tại đây. Volume giữ dữ liệu qua các lần dừng và khởi động; seed không ghi đè dữ liệu hiện có. Dùng `docker compose down -v` chỉ khi chủ động muốn xóa dữ liệu rồi khởi tạo lại.

## 3. HƯỚNG DẪN KHỞI CHẠY CỤM DATABASE BẰNG DOCKER COMPOSE

### Bước 1: Đảm bảo Docker Desktop đang chạy
- Khởi động ứng dụng **Docker Desktop** trên Windows.
- Đảm bảo biểu tượng Docker ở góc màn hình hiển thị trạng thái **Docker Engine running**.

### Bước 2: Khởi động 4 CSDL NoSQL
Mở Terminal tại thư mục gốc của dự án (`clinic-management`) và thực thi:

```powershell
docker compose up -d
```

### Bước 3: Cơ chế tự động nạp dữ liệu mẫu (Seed Data Containers)
Khi chạy lệnh trên, Docker Compose sẽ tự động khởi chạy 4 service chính và 3 service `-init` bổ trợ để nạp schema & dữ liệu mẫu:
1. `clinic-mongodb`: Khi volume mới, chạy script `init-mongo.js`, `seed-data.sh` và nạp 12 file JSON dữ liệu mẫu trong thư mục `scripts/mongodb/seed/`.
2. `clinic-redis-init`: Đợi `clinic-redis` healthy $\rightarrow$ nạp key/cấu hình ban đầu từ `scripts/redis/init-redis.redis`.
3. `clinic-cassandra-init`: Đợi `clinic-cassandra` healthy $\rightarrow$ khởi tạo keyspace `clinic_keyspace` từ `init-schema.cql` và nạp dữ liệu sinh hiệu từ `seed-data.cql`.
4. `clinic-neo4j-init`: Đợi `clinic-cassandra` và `clinic-neo4j` healthy $\rightarrow$ nạp toàn bộ mạng lưới đồ thị thuốc và tương tác DDI từ `scripts/neo4j/init-graph.cypher`.

> ⏳ **Lưu ý**: Cassandra và Neo4j chạy máy ảo Java JVM nên cần từ **30 - 60 giây** để hoàn tất nạp schema và chuyển sang trạng thái `healthy`.

Các volume giữ dữ liệu qua lần dừng/chạy lại. MongoDB chỉ chạy entrypoint khi volume mới; Redis có marker seed; Cassandra dùng schema `IF NOT EXISTS` và upsert theo khóa; Neo4j dùng `MERGE`. Vì vậy `docker compose up -d` ở những lần sau không xóa dữ liệu đang có. Dùng `docker compose down -v` nếu chủ động muốn xóa volume và nạp lại từ đầu.

### Bước 4: Kiểm tra trạng thái hoạt động của cụm
```powershell
docker compose ps
```
*Kết quả mong đợi*: Cả 4 container `clinic-mongodb`, `clinic-redis`, `clinic-cassandra`, `clinic-neo4j` đều ở trạng thái `Up (healthy)`. Các container `*-init` có trạng thái `Exited (0)` là hoàn thành bình thường.

### Lệnh dừng cụm database:
- **Dừng tạm thời (giữ nguyên dữ liệu)**:
  ```powershell
  docker compose down
  ```
- **Xóa sạch dữ liệu để nạp lại từ đầu**:
  ```powershell
  docker compose down -v
  ```

---

## 4. HƯỚNG DẪN KIỂM TRA & TRUY VẤN TRỰC TIẾP TRÊN TỪNG CSDL

### 4.1. Neo4j Graph Database
- **Giao diện Neo4j Browser**: Truy cập [http://localhost:7474](http://localhost:7474)
- **Đăng nhập**: User `neo4j` | Password `clinic12345`
- **Câu lệnh Cypher truy vấn mạng lưới tương tác thuốc đối kháng (DDI)**:
  ```cypher
  MATCH (d:Drug)-[:CONTAINS]->(a:ActiveIngredient)-[r:INTERACTS_WITH]-(b:ActiveIngredient)
  RETURN d, a, r, b LIMIT 25;
  ```
- **Tra cứu chống chỉ định theo bệnh (ICD-10)**:
  ```cypher
  MATCH (a:ActiveIngredient)-[r:CONTRAINDICATED_IN]->(s:Disease)
  RETURN a.name AS HoatChat, s.icdCode AS MaBenh, s.name AS TenBenh, r.reason AS LyDo;
  ```

### 4.2. MongoDB Document Store (**MongoDB Compass**)
- **Công cụ:** Mở **MongoDB Compass** → kết nối bằng Connection String `mongodb://127.0.0.1:27017/clinic_db` (không cần tài khoản/mật khẩu).
- Chọn database `clinic_db` → mở các collection (`patients`, `appointments`, `medical_records`, `bills`, `icd10_codes`...) dùng tab **Filter** / **Aggregations**, hoặc mở tab **MONGOSH** ở góc dưới để chạy truy vấn:
  ```javascript
  db.patients.find().limit(2)
  db.bills.find({}, {billCode: 1, patientName: 1, totalAmount: 1, paymentStatus: 1}).limit(5)
  ```

### 4.3. Redis Key-Value Store (**Redis Insight**)
- **Công cụ:** Mở **Redis Insight** → bấm **+ Connect existing database** (hoặc chọn kết nối có sẵn) với Host `127.0.0.1`, Port `6379` (không đặt mật khẩu).
- Tab **Browser** để xem cây key (`slot:lock:*`, `counter:ticket:*`, `otp:reset:*`, `leaderboard:doctors:*`, `auth:*`) và TTL; tab **Workbench** để chạy lệnh:
  ```redis
  PING
  SCAN 0 MATCH slot:lock:* COUNT 20
  ZREVRANGE leaderboard:doctors:2026-12 0 4 WITHSCORES
  ```

### 4.4. Apache Cassandra Columnar Store (**`cqlsh` qua Windows PowerShell**)
Mở Windows PowerShell và chạy shell `cqlsh` trực tiếp trong container:
```powershell
docker exec -it clinic-cassandra cqlsh
```
Sau khi vào dấu nhắc `cqlsh>`, chọn keyspace và thực hiện truy vấn:
```sql
USE clinic_keyspace;

SELECT patient_id, recorded_at, heart_rate
FROM patient_vital_signs
WHERE patient_id = 'usr-pat-01'
LIMIT 5;

SELECT toTimestamp(event_id), action_type, actor_id, summary
FROM audit_logs_by_entity
WHERE entity_type = 'EMR' AND entity_id = 'REC-01'
LIMIT 5;
```

---

## 5. TÍCH HỢP TRONG BACKEND SPRING BOOT

Tầng dịch vụ Backend sử dụng thuộc tính `clinic.storage` trong file `backend/src/main/resources/application.properties`:

- **Chế độ NoSQL (Mặc định)**:
  ```properties
  clinic.storage=nosql
  ```
  Backend tự động kết nối đầy đủ cả 4 hệ CSDL: MongoDB (`spring.mongodb.uri`), Redis (`spring.data.redis.*`), Cassandra (`spring.cassandra.*`), Neo4j (`spring.neo4j.*`).
- **Chế độ In-Memory (Fallback khi máy yếu/không có Docker)**:
  ```properties
  clinic.storage=memory
  ```
  Khởi chạy độc lập bằng RAM không cần cài đặt database:
  ```powershell
  .\mvnw.cmd spring-boot:run -Dspring-boot.run.profiles=memory
  ```
