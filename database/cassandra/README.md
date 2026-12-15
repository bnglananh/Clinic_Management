# PHÂN HỆ APACHE CASSANDRA (WIDE-COLUMN STORE)

> **Hệ CSDL**: Apache Cassandra v4.1+  
> **Mô hình**: Wide-Column Family (LSM-Tree storage engine)  
> **Keyspace**: `clinic_keyspace`

---

## 1. VAI TRÒ TRONG HỆ THỐNG
Apache Cassandra được thiết kế để xử lý tải ghi dữ liệu cực lớn (Write-Heavy) với độ trễ thấp (< 10 ms), đảm nhiệm 2 nhiệm vụ cốt lõi:
1. **Dữ liệu chuỗi thời gian 5 chỉ số sinh hiệu (Time-Series Vital Signs)**:
   - Lưu trữ các lần đo huyết áp, mạch, thân nhiệt, cân nặng, chiều cao của bệnh nhân qua từng lần thăm khám.
   - Partition Key: `(patient_id)`, Clustering Key: `recorded_at DESC`. Giúp truy vấn diễn tiến lịch sử sinh tồn của bệnh nhân cực nhanh để hiển thị biểu đồ `VitalTrendChart`.
2. **Nhật ký kiểm toán y tế bất biến (Immutable Medical Audit Trail - BR-28)**:
   - Ghi nhận mọi thay đổi trạng thái khám, khóa bệnh án EMR, thanh toán viện phí và trừ kho thuốc theo cơ chế **Chỉ ghi thêm (Append-Only)**, không cho phép cập nhật hay xóa dữ liệu.

---

## 2. HƯỚNG DẪN KHỞI TẠO
Chạy file script `init-schema.cql` qua công cụ `cqlsh`:

```bash
# Thực thi qua cqlsh:
cqlsh -f init-schema.cql

# Hoặc qua container Docker:
docker exec -i clinic-cassandra cqlsh < init-schema.cql
```

---

## 3. HƯỚNG DẪN TRUY VẤN BẰNG WINDOWS POWERSHELL

### Cách 1: Mở shell tương tác `cqlsh>` trong PowerShell
```powershell
docker exec -it clinic-cassandra cqlsh
```
Sau khi vào dấu nhắc `cqlsh>`, chọn keyspace và chạy các lệnh CQL:
```sql
USE clinic_keyspace;

-- Xem danh sách bảng trong keyspace
DESCRIBE TABLES;

-- Xem 5 lần đo sinh hiệu gần nhất của bệnh nhân Phạm Văn An
SELECT patient_id, recorded_at, heart_rate, systolic_bp, diastolic_bp, temperature
FROM patient_vital_signs
WHERE patient_id = 'usr-pat-01'
LIMIT 5;

-- Truy vết nhật ký kiểm toán thanh toán VietQR
SELECT action_time, actor_id, entity_id, summary
FROM audit_logs_by_action
WHERE action_type = 'PAY_VIETQR' AND log_date = '2026-12-05';
```

### Cách 2: Chạy nhanh 1 lệnh trực tiếp từ PowerShell
```powershell
docker exec clinic-cassandra cqlsh -k clinic_keyspace -e "SELECT patient_id, recorded_at, heart_rate FROM patient_vital_signs WHERE patient_id = 'usr-pat-01' LIMIT 5;"
```

### Cách 3: Chạy toàn bộ file script truy vấn từ PowerShell
```powershell
# Chạy file truy vấn mẫu trong database/cassandra/queries.cql
Get-Content database/cassandra/queries.cql -Raw -Encoding UTF8 | docker exec -i clinic-cassandra cqlsh

# Hoặc chạy bộ truy vấn đầy đủ theo tính năng trong scripts/cassandra/queries_by_feature.cql
Get-Content scripts/cassandra/queries_by_feature.cql -Raw -Encoding UTF8 | docker exec -i clinic-cassandra cqlsh
```
