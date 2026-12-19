-- ==============================================================================================
-- DỰ ÁN SMART CLINIC EMR - TẬP LỆNH TRUY VẤN APACHE CASSANDRA THEO TÍNH NĂNG CHUỖI THỜI GIAN & AUDIT
-- Keyspace: clinic_keyspace (Wide-Column Store, Port 9042)
-- Schema gốc: scripts/cassandra/init-schema.cql (tên bảng/cột trong file này khớp 1-1 với schema đó
-- và với câu lệnh backend dùng trong backend/src/main/java/vn/clinic/store/cassandra/CassandraStores.java)
--
-- Cách chạy:
--   1. Chạy với cqlsh:
--      cqlsh -f scripts/cassandra/queries_by_feature.cql
--   2. Chạy qua Docker Container:
--      docker exec -i clinic-cassandra cqlsh < scripts/cassandra/queries_by_feature.cql
--
-- Nguyên tắc thiết kế NoSQL: Query-Driven Modeling.
-- Mọi truy vấn đều chỉ định đủ Partition Key -> đọc trực tiếp 1 partition,
-- KHÔNG bao giờ cần ALLOW FILTERING quét toàn cụm.
-- ==============================================================================================

USE clinic_keyspace;

-- ==============================================================================================
-- TÍNH NĂNG 1: THEO DÕI CHUỖI THỜI GIAN CHỈ SỐ SINH HIỆU (VITAL SIGNS TIME-SERIES - UC-08, BR-08)
-- Bảng: patient_vital_signs
-- Partition Key: patient_id | Clustering Key: recorded_at DESC (mới nhất xếp trên cùng)
-- Backend ghi 1 dòng mỗi khi bác sĩ lưu bệnh án có sinh hiệu (POST /api/records).
-- ==============================================================================================

-- 1.1 Ghi nhận lần đo sinh hiệu mới của bệnh nhân usr-pat-01 (giống câu INSERT của backend).
--     Backend dùng thời điểm hiện tại; script dùng mốc cố định để bước 1.5 xóa đúng dòng demo này.
INSERT INTO patient_vital_signs (
    patient_id, recorded_at, visit_id, record_id, doctor_name,
    blood_pressure_systolic, blood_pressure_diastolic, heart_rate, temperature,
    weight_kg, height_cm, bmi, spo2
) VALUES (
    'usr-pat-01', '2026-10-20 08:00:00+0700', 'VISIT-SCRIPT-DEMO', 'REC-SCRIPT-DEMO', 'TS.BS Trần Minh Hoàng',
    138, 88, 80, 36.7,
    68.5, 172.0, 23.1, 98
);

-- 1.2 Lấy 5 lần đo sinh hiệu gần nhất để vẽ biểu đồ diễn tiến sức khỏe trên UI
-- API tương ứng: GET /api/records/patient/{patientId}/vitals-history?limit=5
SELECT recorded_at,
       blood_pressure_systolic AS sys,
       blood_pressure_diastolic AS dia,
       heart_rate,
       temperature,
       bmi,
       spo2,
       doctor_name,
       record_id
FROM patient_vital_signs
WHERE patient_id = 'usr-pat-01'
LIMIT 5;

-- 1.3 Lọc sinh hiệu trong một khoảng thời gian (range trên clustering key, không cần ALLOW FILTERING)
SELECT recorded_at,
       blood_pressure_systolic,
       blood_pressure_diastolic,
       heart_rate
FROM patient_vital_signs
WHERE patient_id = 'usr-pat-01'
  AND recorded_at >= '2026-04-01'
  AND recorded_at < '2026-11-01';

-- 1.4 Thống kê trong một partition: số lần đo, huyết áp tâm thu trung bình / lớn nhất, nhịp tim thấp nhất
SELECT count(*) AS tong_so_lan_do,
       avg(blood_pressure_systolic) AS huyet_ap_tam_thu_tb,
       max(blood_pressure_systolic) AS huyet_ap_tam_thu_max,
       min(heart_rate) AS nhip_tim_thap_nhat
FROM patient_vital_signs
WHERE patient_id = 'usr-pat-01';

-- 1.5 Dọn dòng demo vừa ghi ở 1.1 (xóa đúng 1 dòng theo khóa chính đầy đủ)
DELETE FROM patient_vital_signs
WHERE patient_id = 'usr-pat-01' AND recorded_at = '2026-10-20 08:00:00+0700';


-- ==============================================================================================
-- TÍNH NĂNG 2: GHI ĐỒNG THỜI NHẬT KÝ KIỂM TOÁN VÀO 3 BẢNG (LOGGED BATCH - BR-27)
-- Backend (CassandraAuditLogStore.append) ghi CÙNG MỘT event_id (timeuuid) vào 3 bảng denormalized
-- trong một LOGGED BATCH: hoặc ghi đủ cả 3, hoặc không bảng nào.
-- cqlsh không có biến nên dùng một timeuuid cố định (ứng với 2026-10-05 09:30 giờ VN) thay cho now(),
-- để 3 dòng có chung event_id giống backend. Chạy lại script chỉ ghi đè (upsert), không nhân đôi.
-- actor_id là tên đăng nhập (bacsi, letan, admin) – đúng giá trị backend lấy từ JWT.
-- ==============================================================================================
BEGIN BATCH
  INSERT INTO audit_logs_by_entity (
      entity_type, entity_id, event_id, action_type, actor_id, actor_role, action_time, summary, client_ip
  ) VALUES (
      'EMR', 'REC-01', a99b8400-c064-11f1-8001-0242ac110002, 'LOCK', 'bacsi', 'DOCTOR',
      '2026-10-05 09:30:00+0700', 'Khóa bệnh án (không cho sửa)', '192.168.1.10'
  );

  INSERT INTO audit_logs_by_actor (
      actor_id, log_date, event_id, actor_role, entity_type, entity_id, action_type, action_time, summary, client_ip
  ) VALUES (
      'bacsi', '2026-10-05', a99b8400-c064-11f1-8001-0242ac110002, 'DOCTOR', 'EMR', 'REC-01', 'LOCK',
      '2026-10-05 09:30:00+0700', 'Khóa bệnh án (không cho sửa)', '192.168.1.10'
  );

  INSERT INTO audit_logs_by_action (
      action_type, log_date, event_id, actor_id, actor_role, entity_type, entity_id, action_time, summary, client_ip
  ) VALUES (
      'LOCK', '2026-10-05', a99b8400-c064-11f1-8001-0242ac110002, 'bacsi', 'DOCTOR', 'EMR', 'REC-01',
      '2026-10-05 09:30:00+0700', 'Khóa bệnh án (không cho sửa)', '192.168.1.10'
  );
APPLY BATCH;


-- ==============================================================================================
-- TÍNH NĂNG 3: TRUY VẾT NHẬT KÝ KIỂM TOÁN THEO BẢN GHI (AUDIT TRAIL BY ENTITY - UC-10, BR-27)
-- Bảng: audit_logs_by_entity | Partition Key: (entity_type, entity_id) | Clustering Key: event_id DESC
-- API tương ứng: GET /api/admin/audit-logs?entityType=EMR&entityId=REC-01
-- ==============================================================================================

-- 3.1 Toàn bộ lịch sử thao tác trên bệnh án REC-01 (mới nhất trước)
SELECT toTimestamp(event_id) AS thoi_gian_ghi,
       action_type,
       actor_id,
       actor_role,
       client_ip,
       summary
FROM audit_logs_by_entity
WHERE entity_type = 'EMR' AND entity_id = 'REC-01';

-- 3.2 Lịch sử thao tác trên hóa đơn bill-001 (CREATE, PAY_CASH, PAY_VIETQR, CANCEL)
SELECT toTimestamp(event_id) AS thoi_gian_ghi,
       action_type,
       actor_id,
       actor_role,
       summary
FROM audit_logs_by_entity
WHERE entity_type = 'BILL' AND entity_id = 'bill-001';


-- ==============================================================================================
-- TÍNH NĂNG 4: GIÁM SÁT HOẠT ĐỘNG CỦA NHÂN VIÊN Y TẾ (AUDIT TRAIL BY ACTOR - UC-23, BR-27)
-- Bảng: audit_logs_by_actor | Partition Key: (actor_id, log_date) | Clustering Key: event_id DESC
-- ==============================================================================================

-- 4.1 Tất cả thao tác của bác sĩ (tài khoản bacsi) trong ngày 2026-12-05
-- API tương ứng: GET /api/admin/audit-logs?actorId=bacsi&date=2026-12-05
SELECT action_time,
       entity_type,
       entity_id,
       action_type,
       summary
FROM audit_logs_by_actor
WHERE actor_id = 'bacsi' AND log_date = '2026-12-05';

-- 4.2 Hoạt động của lễ tân qua nhiều ngày: IN trên thành phần partition key (mỗi ngày là 1 partition)
SELECT log_date,
       action_time,
       action_type,
       entity_type,
       entity_id,
       summary
FROM audit_logs_by_actor
WHERE actor_id = 'letan' AND log_date IN ('2026-11-05', '2026-12-05');


-- ==============================================================================================
-- TÍNH NĂNG 5: GIÁM SÁT THAO TÁC RỦI RO CAO (AUDIT TRAIL BY ACTION - UC-23, BR-27)
-- Bảng: audit_logs_by_action | Partition Key: (action_type, log_date) | Clustering Key: event_id DESC
-- Mã hành động là giá trị action của @Audited trong backend (LOCK, CANCEL, PAY_CASH, DEDUCT_STOCK...)
-- ==============================================================================================

-- 5.1 Các lần KHÓA BỆNH ÁN (LOCK) trong ngày 2026-12-05
-- API tương ứng: GET /api/admin/audit-logs?action=LOCK&date=2026-12-05
SELECT action_time,
       actor_id,
       entity_type,
       entity_id,
       summary
FROM audit_logs_by_action
WHERE action_type = 'LOCK' AND log_date = '2026-12-05';

-- 5.2 Các lần HỦY (CANCEL: hủy hóa đơn hoặc hủy lịch hẹn) trong ngày 2026-11-18
SELECT action_time,
       actor_id,
       entity_type,
       entity_id,
       summary
FROM audit_logs_by_action
WHERE action_type = 'CANCEL' AND log_date = '2026-11-18';


-- ==============================================================================================
-- TÍNH NĂNG 6 (NÂNG CAO - UC21 & UC24): ĐỐI SOÁT KIỂM TOÁN THANH TOÁN VIETQR & ĐIỀU CHỈNH KHO
-- Phục vụ Admin đối chiếu giao dịch VietQR/Tiền mặt và phát hiện điều chỉnh kho bất thường (BR-22, BR-28)
-- ==============================================================================================

-- 6.1 Đối soát tất cả giao dịch thanh toán VietQR trong ngày (so khớp với collection bills trên MongoDB)
SELECT action_time,
       actor_id,
       actor_role,
       entity_id AS bill_id,
       client_ip,
       summary
FROM audit_logs_by_action
WHERE action_type = 'PAY_VIETQR' AND log_date = '2026-12-05';

-- 6.1b Đối soát các giao dịch thanh toán Tiền mặt trong ngày
SELECT action_time,
       actor_id,
       actor_role,
       entity_id AS bill_id,
       client_ip,
       summary
FROM audit_logs_by_action
WHERE action_type = 'PAY_CASH' AND log_date = '2026-12-05';

-- 6.2 Giám sát các thao tác điều chỉnh tồn kho thủ công (ADJUST_STOCK) theo ngày
SELECT action_time,
       actor_id,
       entity_id AS drug_id,
       client_ip,
       summary
FROM audit_logs_by_action
WHERE action_type = 'ADJUST_STOCK' AND log_date = '2026-12-05';

-- 6.3 Truy vết toàn bộ lịch sử biến động/chỉnh sửa của một thuốc cụ thể (bất biến theo entity)
SELECT toTimestamp(event_id) AS thoi_gian_ghi,
       action_type,
       actor_id,
       actor_role,
       client_ip,
       summary
FROM audit_logs_by_entity
WHERE entity_type = 'PHARMACY' AND entity_id = 'DRUG-04';


-- ==============================================================================================
-- TÍNH NĂNG 7: TRUY VẾT CẬN LÂM SÀNG (CLS_RESULT), KHÓA TÀI KHOẢN (UPDATE_STATUS) & TẠO HỒ SƠ (CREATE)
-- ==============================================================================================

-- 7.1 Tra cứu các lượt trả kết quả cận lâm sàng tại phòng chức năng (UC17)
SELECT action_time,
       actor_id,
       entity_type,
       entity_id AS record_id,
       summary
FROM audit_logs_by_action
WHERE action_type = 'CLS_RESULT' AND log_date = '2026-12-05';

-- 7.2 Tra cứu các thao tác khóa / mở khóa tài khoản nhân viên & bệnh nhân (UC19)
SELECT action_time,
       actor_id,
       entity_type,
       entity_id AS account_id,
       summary
FROM audit_logs_by_action
WHERE action_type = 'UPDATE_STATUS' AND log_date = '2026-12-05';

-- 7.3 Tra cứu các thao tác tạo mới hồ sơ bệnh nhân / lịch hẹn trong ngày (UC09, UC12)
SELECT action_time,
       actor_id,
       entity_type,
       entity_id,
       summary
FROM audit_logs_by_action
WHERE action_type = 'CREATE' AND log_date = '2026-12-05';
