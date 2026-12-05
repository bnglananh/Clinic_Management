-- =========================================================================
-- SMART CLINIC EMR – Dữ liệu mẫu Cassandra (khớp dữ liệu MongoDB, ngày tham chiếu 05/12/2026)
-- Chạy sau init-schema.cql:  cqlsh -f database/cassandra/seed-data.cql
-- INSERT là upsert theo khóa chính; event_id là timeuuid cố định nên chạy lại không bị nhân đôi.
-- =========================================================================
USE clinic_keyspace;

-- ---------- Sinh hiệu: Phạm Văn An (usr-pat-01) – theo dõi tăng huyết áp ----------
INSERT INTO patient_vital_signs (patient_id, recorded_at, visit_id, record_id, doctor_name, blood_pressure_systolic, blood_pressure_diastolic, heart_rate, temperature, weight_kg, height_cm, bmi, spo2)
VALUES ('usr-pat-01', '2026-01-12 08:30:00+0700', 'VISIT-A-021', 'REC-H01', 'TS.BS Trần Minh Hoàng', 156, 98, 88, 36.7, 77.5, 170, 26.8, 97);
INSERT INTO patient_vital_signs (patient_id, recorded_at, visit_id, record_id, doctor_name, blood_pressure_systolic, blood_pressure_diastolic, heart_rate, temperature, weight_kg, height_cm, bmi, spo2)
VALUES ('usr-pat-01', '2026-03-10 09:00:00+0700', 'VISIT-A-017', 'REC-H02', 'TS.BS Trần Minh Hoàng', 150, 95, 86, 36.6, 76.8, 170, 26.6, 98);
INSERT INTO patient_vital_signs (patient_id, recorded_at, visit_id, record_id, doctor_name, blood_pressure_systolic, blood_pressure_diastolic, heart_rate, temperature, weight_kg, height_cm, bmi, spo2)
VALUES ('usr-pat-01', '2026-05-14 08:45:00+0700', 'VISIT-A-015', 'REC-H03', 'TS.BS Trần Minh Hoàng', 146, 92, 84, 36.8, 76.0, 170, 26.3, 98);
INSERT INTO patient_vital_signs (patient_id, recorded_at, visit_id, record_id, doctor_name, blood_pressure_systolic, blood_pressure_diastolic, heart_rate, temperature, weight_kg, height_cm, bmi, spo2)
VALUES ('usr-pat-01', '2026-07-09 10:15:00+0700', 'VISIT-A-019', 'REC-H04', 'TS.BS Trần Minh Hoàng', 144, 90, 82, 36.5, 75.2, 170, 26.0, 98);
INSERT INTO patient_vital_signs (patient_id, recorded_at, visit_id, record_id, doctor_name, blood_pressure_systolic, blood_pressure_diastolic, heart_rate, temperature, weight_kg, height_cm, bmi, spo2)
VALUES ('usr-pat-01', '2026-09-03 08:20:00+0700', 'VISIT-A-013', 'REC-H05', 'TS.BS Trần Minh Hoàng', 140, 90, 80, 36.6, 74.6, 170, 25.8, 99);
INSERT INTO patient_vital_signs (patient_id, recorded_at, visit_id, record_id, doctor_name, blood_pressure_systolic, blood_pressure_diastolic, heart_rate, temperature, weight_kg, height_cm, bmi, spo2)
VALUES ('usr-pat-01', '2026-11-05 09:10:00+0700', 'VISIT-A-014', 'REC-01', 'TS.BS Trần Minh Hoàng', 138, 88, 80, 36.6, 74.0, 170, 25.6, 98);

-- ---------- Sinh hiệu: Trần Thị Lan Hương (usr-pat-02) ----------
INSERT INTO patient_vital_signs (patient_id, recorded_at, visit_id, record_id, doctor_name, blood_pressure_systolic, blood_pressure_diastolic, heart_rate, temperature, weight_kg, height_cm, bmi, spo2)
VALUES ('usr-pat-02', '2026-06-20 14:00:00+0700', 'VISIT-B-012', 'REC-H11', 'TS.BS Phạm Đức Trí', 110, 70, 90, 38.0, 52.5, 158, 21.0, 98);
INSERT INTO patient_vital_signs (patient_id, recorded_at, visit_id, record_id, doctor_name, blood_pressure_systolic, blood_pressure_diastolic, heart_rate, temperature, weight_kg, height_cm, bmi, spo2)
VALUES ('usr-pat-02', '2026-11-20 10:12:00+0700', 'VISIT-B-015', 'REC-02', 'TS.BS Phạm Đức Trí', 112, 70, 96, 38.4, 52.0, 158, 20.8, 98);

-- ---------- Sinh hiệu: Trần Đại Nghĩa (p-003) – bệnh mạch vành, đái tháo đường ----------
INSERT INTO patient_vital_signs (patient_id, recorded_at, visit_id, record_id, doctor_name, blood_pressure_systolic, blood_pressure_diastolic, heart_rate, temperature, weight_kg, height_cm, bmi, spo2)
VALUES ('p-003', '2026-08-06 07:50:00+0700', 'VISIT-A-011', 'REC-H21', 'TS.BS Trần Minh Hoàng', 138, 84, 76, 36.5, 69.5, 165, 25.5, 97);
INSERT INTO patient_vital_signs (patient_id, recorded_at, visit_id, record_id, doctor_name, blood_pressure_systolic, blood_pressure_diastolic, heart_rate, temperature, weight_kg, height_cm, bmi, spo2)
VALUES ('p-003', '2026-11-04 07:45:00+0700', 'VISIT-A-012', 'REC-H22', 'TS.BS Trần Minh Hoàng', 134, 82, 74, 36.6, 68.6, 165, 25.2, 97);
INSERT INTO patient_vital_signs (patient_id, recorded_at, visit_id, record_id, doctor_name, blood_pressure_systolic, blood_pressure_diastolic, heart_rate, temperature, weight_kg, height_cm, bmi, spo2)
VALUES ('p-003', '2026-12-05 07:45:00+0700', 'VISIT-A-011', 'REC-03', 'TS.BS Trần Minh Hoàng', 132, 80, 72, 36.5, 68.0, 165, 25.0, 97);

-- ---------- Sinh hiệu: Nguyễn Văn Hùng (p-001) ----------
INSERT INTO patient_vital_signs (patient_id, recorded_at, visit_id, record_id, doctor_name, blood_pressure_systolic, blood_pressure_diastolic, heart_rate, temperature, weight_kg, height_cm, bmi, spo2)
VALUES ('p-001', '2026-04-15 15:00:00+0700', 'VISIT-C-014', 'REC-H31', 'BS.CKI Lê Quốc Hưng', 126, 80, 78, 36.6, 73.5, 171, 25.1, 99);
INSERT INTO patient_vital_signs (patient_id, recorded_at, visit_id, record_id, doctor_name, blood_pressure_systolic, blood_pressure_diastolic, heart_rate, temperature, weight_kg, height_cm, bmi, spo2)
VALUES ('p-001', '2026-12-05 08:08:00+0700', 'VISIT-C-011', 'REC-04', 'BS.CKI Lê Quốc Hưng', 124, 78, 76, 36.7, 72.0, 171, 24.6, 99);

-- ---------- Sinh hiệu: Đặng Kim Chi (p-004) ----------
INSERT INTO patient_vital_signs (patient_id, recorded_at, visit_id, record_id, doctor_name, blood_pressure_systolic, blood_pressure_diastolic, heart_rate, temperature, weight_kg, height_cm, bmi, spo2)
VALUES ('p-004', '2026-12-05 08:34:00+0700', 'VISIT-A-012', 'REC-05', 'ThS.BS Nguyễn Thị Mai Lan', 110, 70, 92, 38.1, 55.0, 160, 21.5, 98);

-- ---------- Sinh hiệu: Phạm Thị Mỹ Linh (p-006) ----------
INSERT INTO patient_vital_signs (patient_id, recorded_at, visit_id, record_id, doctor_name, blood_pressure_systolic, blood_pressure_diastolic, heart_rate, temperature, weight_kg, height_cm, bmi, spo2)
VALUES ('p-006', '2026-08-12 09:20:00+0700', 'VISIT-C-012', 'REC-H41', 'BS.CKI Lê Quốc Hưng', 120, 78, 76, 36.6, 58.5, 156, 24.0, 99);
INSERT INTO patient_vital_signs (patient_id, recorded_at, visit_id, record_id, doctor_name, blood_pressure_systolic, blood_pressure_diastolic, heart_rate, temperature, weight_kg, height_cm, bmi, spo2)
VALUES ('p-006', '2026-11-18 09:18:00+0700', 'VISIT-C-013', 'REC-06', 'BS.CKI Lê Quốc Hưng', 118, 76, 74, 36.6, 58.0, 156, 23.8, 99);

-- ---------- Nhật ký kiểm toán: mỗi sự kiện ghi vào 3 bảng trong một LOGGED BATCH ----------
BEGIN BATCH
  INSERT INTO audit_logs_by_entity (entity_type, entity_id, event_id, action_type, actor_id, actor_role, action_time, summary, client_ip)
  VALUES ('QUEUE', 'A-014', 7d6d6000-d8bb-11f1-89b1-d848993955be, 'CHECKIN', 'letan', 'RECEPTIONIST', '2026-11-05 08:52:00+0700', 'Tiếp đón Phạm Văn An theo lịch hẹn, cấp số A-014 - Phòng Khám Nội 101', '10.0.0.21');
  INSERT INTO audit_logs_by_actor (actor_id, log_date, event_id, actor_role, entity_type, entity_id, action_type, action_time, summary, client_ip)
  VALUES ('letan', '2026-11-05', 7d6d6000-d8bb-11f1-89b1-d848993955be, 'RECEPTIONIST', 'QUEUE', 'A-014', 'CHECKIN', '2026-11-05 08:52:00+0700', 'Tiếp đón Phạm Văn An theo lịch hẹn, cấp số A-014 - Phòng Khám Nội 101', '10.0.0.21');
  INSERT INTO audit_logs_by_action (action_type, log_date, event_id, actor_id, actor_role, entity_type, entity_id, action_time, summary, client_ip)
  VALUES ('CHECKIN', '2026-11-05', 7d6d6000-d8bb-11f1-89b1-d848993955be, 'letan', 'RECEPTIONIST', 'QUEUE', 'A-014', '2026-11-05 08:52:00+0700', 'Tiếp đón Phạm Văn An theo lịch hẹn, cấp số A-014 - Phòng Khám Nội 101', '10.0.0.21');
APPLY BATCH;

BEGIN BATCH
  INSERT INTO audit_logs_by_entity (entity_type, entity_id, event_id, action_type, actor_id, actor_role, action_time, summary, client_ip)
  VALUES ('EMR', 'REC-01', 4e57ee00-d8bd-11f1-a42c-ed6082a5f8b3, 'CREATE', 'bacsi', 'DOCTOR', '2026-11-05 09:05:00+0700', 'Tạo bệnh án EMR-2026-1105 cho Phạm Văn An', '10.0.0.21');
  INSERT INTO audit_logs_by_actor (actor_id, log_date, event_id, actor_role, entity_type, entity_id, action_type, action_time, summary, client_ip)
  VALUES ('bacsi', '2026-11-05', 4e57ee00-d8bd-11f1-a42c-ed6082a5f8b3, 'DOCTOR', 'EMR', 'REC-01', 'CREATE', '2026-11-05 09:05:00+0700', 'Tạo bệnh án EMR-2026-1105 cho Phạm Văn An', '10.0.0.21');
  INSERT INTO audit_logs_by_action (action_type, log_date, event_id, actor_id, actor_role, entity_type, entity_id, action_time, summary, client_ip)
  VALUES ('CREATE', '2026-11-05', 4e57ee00-d8bd-11f1-a42c-ed6082a5f8b3, 'bacsi', 'DOCTOR', 'EMR', 'REC-01', '2026-11-05 09:05:00+0700', 'Tạo bệnh án EMR-2026-1105 cho Phạm Văn An', '10.0.0.21');
APPLY BATCH;

BEGIN BATCH
  INSERT INTO audit_logs_by_entity (entity_type, entity_id, event_id, action_type, actor_id, actor_role, action_time, summary, client_ip)
  VALUES ('EMR', 'REC-01', 320a8000-d8c2-11f1-acc9-04c66a5dcf77, 'LOCK', 'bacsi', 'DOCTOR', '2026-11-05 09:40:00+0700', 'Ký và khóa bệnh án EMR-2026-1105; lập hóa đơn HD-2026-0101', '10.0.0.21');
  INSERT INTO audit_logs_by_actor (actor_id, log_date, event_id, actor_role, entity_type, entity_id, action_type, action_time, summary, client_ip)
  VALUES ('bacsi', '2026-11-05', 320a8000-d8c2-11f1-acc9-04c66a5dcf77, 'DOCTOR', 'EMR', 'REC-01', 'LOCK', '2026-11-05 09:40:00+0700', 'Ký và khóa bệnh án EMR-2026-1105; lập hóa đơn HD-2026-0101', '10.0.0.21');
  INSERT INTO audit_logs_by_action (action_type, log_date, event_id, actor_id, actor_role, entity_type, entity_id, action_time, summary, client_ip)
  VALUES ('LOCK', '2026-11-05', 320a8000-d8c2-11f1-acc9-04c66a5dcf77, 'bacsi', 'DOCTOR', 'EMR', 'REC-01', '2026-11-05 09:40:00+0700', 'Ký và khóa bệnh án EMR-2026-1105; lập hóa đơn HD-2026-0101', '10.0.0.21');
APPLY BATCH;

BEGIN BATCH
  INSERT INTO audit_logs_by_entity (entity_type, entity_id, event_id, action_type, actor_id, actor_role, action_time, summary, client_ip)
  VALUES ('BILL', 'bill-001', 5024b000-d8c3-11f1-8435-71d8d8f089c7, 'PAY_CASH', 'letan', 'RECEPTIONIST', '2026-11-05 09:48:00+0700', 'Thu tiền mặt HD-2026-0101: 925.000đ, khách đưa 1.000.000đ', '10.0.0.21');
  INSERT INTO audit_logs_by_actor (actor_id, log_date, event_id, actor_role, entity_type, entity_id, action_type, action_time, summary, client_ip)
  VALUES ('letan', '2026-11-05', 5024b000-d8c3-11f1-8435-71d8d8f089c7, 'RECEPTIONIST', 'BILL', 'bill-001', 'PAY_CASH', '2026-11-05 09:48:00+0700', 'Thu tiền mặt HD-2026-0101: 925.000đ, khách đưa 1.000.000đ', '10.0.0.21');
  INSERT INTO audit_logs_by_action (action_type, log_date, event_id, actor_id, actor_role, entity_type, entity_id, action_time, summary, client_ip)
  VALUES ('PAY_CASH', '2026-11-05', 5024b000-d8c3-11f1-8435-71d8d8f089c7, 'letan', 'RECEPTIONIST', 'BILL', 'bill-001', '2026-11-05 09:48:00+0700', 'Thu tiền mặt HD-2026-0101: 925.000đ, khách đưa 1.000.000đ', '10.0.0.21');
APPLY BATCH;

BEGIN BATCH
  INSERT INTO audit_logs_by_entity (entity_type, entity_id, event_id, action_type, actor_id, actor_role, action_time, summary, client_ip)
  VALUES ('PHARMACY', 'DRUG-04', 5024b000-d8c3-11f1-9cb2-ffad15e4afde, 'DEDUCT_STOCK', 'letan', 'RECEPTIONIST', '2026-11-05 09:48:00+0700', 'Trừ kho 30 viên Amlor 5mg theo HD-2026-0101', '10.0.0.21');
  INSERT INTO audit_logs_by_actor (actor_id, log_date, event_id, actor_role, entity_type, entity_id, action_type, action_time, summary, client_ip)
  VALUES ('letan', '2026-11-05', 5024b000-d8c3-11f1-9cb2-ffad15e4afde, 'RECEPTIONIST', 'PHARMACY', 'DRUG-04', 'DEDUCT_STOCK', '2026-11-05 09:48:00+0700', 'Trừ kho 30 viên Amlor 5mg theo HD-2026-0101', '10.0.0.21');
  INSERT INTO audit_logs_by_action (action_type, log_date, event_id, actor_id, actor_role, entity_type, entity_id, action_time, summary, client_ip)
  VALUES ('DEDUCT_STOCK', '2026-11-05', 5024b000-d8c3-11f1-9cb2-ffad15e4afde, 'letan', 'RECEPTIONIST', 'PHARMACY', 'DRUG-04', '2026-11-05 09:48:00+0700', 'Trừ kho 30 viên Amlor 5mg theo HD-2026-0101', '10.0.0.21');
APPLY BATCH;

BEGIN BATCH
  INSERT INTO audit_logs_by_entity (entity_type, entity_id, event_id, action_type, actor_id, actor_role, action_time, summary, client_ip)
  VALUES ('EMR', 'REC-06', bf09fc00-e2fa-11f1-bfa8-9b97eade4845, 'LOCK', 'hung.le', 'DOCTOR', '2026-11-18 09:50:00+0700', 'Ký và khóa bệnh án EMR-2026-1118 cho Phạm Thị Mỹ Linh', '10.0.0.21');
  INSERT INTO audit_logs_by_actor (actor_id, log_date, event_id, actor_role, entity_type, entity_id, action_type, action_time, summary, client_ip)
  VALUES ('hung.le', '2026-11-18', bf09fc00-e2fa-11f1-bfa8-9b97eade4845, 'DOCTOR', 'EMR', 'REC-06', 'LOCK', '2026-11-18 09:50:00+0700', 'Ký và khóa bệnh án EMR-2026-1118 cho Phạm Thị Mỹ Linh', '10.0.0.21');
  INSERT INTO audit_logs_by_action (action_type, log_date, event_id, actor_id, actor_role, entity_type, entity_id, action_time, summary, client_ip)
  VALUES ('LOCK', '2026-11-18', bf09fc00-e2fa-11f1-bfa8-9b97eade4845, 'hung.le', 'DOCTOR', 'EMR', 'REC-06', '2026-11-18 09:50:00+0700', 'Ký và khóa bệnh án EMR-2026-1118 cho Phạm Thị Mỹ Linh', '10.0.0.21');
APPLY BATCH;

BEGIN BATCH
  INSERT INTO audit_logs_by_entity (entity_type, entity_id, event_id, action_type, actor_id, actor_role, action_time, summary, client_ip)
  VALUES ('BILL', 'bill-002', 6c314400-e2fc-11f1-b566-fa22727c311f, 'PAY_VIETQR', 'huong.pham', 'RECEPTIONIST', '2026-11-18 10:02:00+0700', 'Xác nhận thanh toán VietQR HD-2026-0108: 871.000đ', '10.0.0.21');
  INSERT INTO audit_logs_by_actor (actor_id, log_date, event_id, actor_role, entity_type, entity_id, action_type, action_time, summary, client_ip)
  VALUES ('huong.pham', '2026-11-18', 6c314400-e2fc-11f1-b566-fa22727c311f, 'RECEPTIONIST', 'BILL', 'bill-002', 'PAY_VIETQR', '2026-11-18 10:02:00+0700', 'Xác nhận thanh toán VietQR HD-2026-0108: 871.000đ', '10.0.0.21');
  INSERT INTO audit_logs_by_action (action_type, log_date, event_id, actor_id, actor_role, entity_type, entity_id, action_time, summary, client_ip)
  VALUES ('PAY_VIETQR', '2026-11-18', 6c314400-e2fc-11f1-b566-fa22727c311f, 'huong.pham', 'RECEPTIONIST', 'BILL', 'bill-002', '2026-11-18 10:02:00+0700', 'Xác nhận thanh toán VietQR HD-2026-0108: 871.000đ', '10.0.0.21');
APPLY BATCH;

BEGIN BATCH
  INSERT INTO audit_logs_by_entity (entity_type, entity_id, event_id, action_type, actor_id, actor_role, action_time, summary, client_ip)
  VALUES ('APPOINTMENT', 'apt-0006', 558cec00-e300-11f1-9570-c8bc6f14e6e2, 'CANCEL', 'huong.pham', 'RECEPTIONIST', '2026-11-18 10:30:00+0700', 'Hủy lịch 07/12 của Phạm Thị Mỹ Linh theo yêu cầu qua điện thoại', '10.0.0.21');
  INSERT INTO audit_logs_by_actor (actor_id, log_date, event_id, actor_role, entity_type, entity_id, action_type, action_time, summary, client_ip)
  VALUES ('huong.pham', '2026-11-18', 558cec00-e300-11f1-9570-c8bc6f14e6e2, 'RECEPTIONIST', 'APPOINTMENT', 'apt-0006', 'CANCEL', '2026-11-18 10:30:00+0700', 'Hủy lịch 07/12 của Phạm Thị Mỹ Linh theo yêu cầu qua điện thoại', '10.0.0.21');
  INSERT INTO audit_logs_by_action (action_type, log_date, event_id, actor_id, actor_role, entity_type, entity_id, action_time, summary, client_ip)
  VALUES ('CANCEL', '2026-11-18', 558cec00-e300-11f1-9570-c8bc6f14e6e2, 'huong.pham', 'RECEPTIONIST', 'APPOINTMENT', 'apt-0006', '2026-11-18 10:30:00+0700', 'Hủy lịch 07/12 của Phạm Thị Mỹ Linh theo yêu cầu qua điện thoại', '10.0.0.21');
APPLY BATCH;

BEGIN BATCH
  INSERT INTO audit_logs_by_entity (entity_type, entity_id, event_id, action_type, actor_id, actor_role, action_time, summary, client_ip)
  VALUES ('EMR', 'REC-02', 5d30ca00-e493-11f1-b464-ac818b2b5909, 'LOCK', 'tri.pham', 'DOCTOR', '2026-11-20 10:35:00+0700', 'Ký và khóa bệnh án EMR-2026-1120 cho Trần Thị Lan Hương', '10.0.0.21');
  INSERT INTO audit_logs_by_actor (actor_id, log_date, event_id, actor_role, entity_type, entity_id, action_type, action_time, summary, client_ip)
  VALUES ('tri.pham', '2026-11-20', 5d30ca00-e493-11f1-b464-ac818b2b5909, 'DOCTOR', 'EMR', 'REC-02', 'LOCK', '2026-11-20 10:35:00+0700', 'Ký và khóa bệnh án EMR-2026-1120 cho Trần Thị Lan Hương', '10.0.0.21');
  INSERT INTO audit_logs_by_action (action_type, log_date, event_id, actor_id, actor_role, entity_type, entity_id, action_time, summary, client_ip)
  VALUES ('LOCK', '2026-11-20', 5d30ca00-e493-11f1-b464-ac818b2b5909, 'tri.pham', 'DOCTOR', 'EMR', 'REC-02', '2026-11-20 10:35:00+0700', 'Ký và khóa bệnh án EMR-2026-1120 cho Trần Thị Lan Hương', '10.0.0.21');
APPLY BATCH;

BEGIN BATCH
  INSERT INTO audit_logs_by_entity (entity_type, entity_id, event_id, action_type, actor_id, actor_role, action_time, summary, client_ip)
  VALUES ('BILL', 'bill-003', 9f0e4000-e494-11f1-b698-830b473d0ab8, 'PAY_VIETQR', 'letan', 'RECEPTIONIST', '2026-11-20 10:44:00+0700', 'Xác nhận thanh toán VietQR HD-2026-0112: 721.000đ', '10.0.0.21');
  INSERT INTO audit_logs_by_actor (actor_id, log_date, event_id, actor_role, entity_type, entity_id, action_type, action_time, summary, client_ip)
  VALUES ('letan', '2026-11-20', 9f0e4000-e494-11f1-b698-830b473d0ab8, 'RECEPTIONIST', 'BILL', 'bill-003', 'PAY_VIETQR', '2026-11-20 10:44:00+0700', 'Xác nhận thanh toán VietQR HD-2026-0112: 721.000đ', '10.0.0.21');
  INSERT INTO audit_logs_by_action (action_type, log_date, event_id, actor_id, actor_role, entity_type, entity_id, action_time, summary, client_ip)
  VALUES ('PAY_VIETQR', '2026-11-20', 9f0e4000-e494-11f1-b698-830b473d0ab8, 'letan', 'RECEPTIONIST', 'BILL', 'bill-003', '2026-11-20 10:44:00+0700', 'Xác nhận thanh toán VietQR HD-2026-0112: 721.000đ', '10.0.0.21');
APPLY BATCH;

BEGIN BATCH
  INSERT INTO audit_logs_by_entity (entity_type, entity_id, event_id, action_type, actor_id, actor_role, action_time, summary, client_ip)
  VALUES ('PHARMACY', 'DRUG-08', 636ae000-e8b1-11f1-9cd2-c93ef568863b, 'UPDATE_STATUS', 'admin', 'ADMIN', '2026-11-25 16:20:00+0700', 'Ngừng kinh doanh Zocor 10mg, xuất hủy 12 viên cận hạn', '10.0.0.21');
  INSERT INTO audit_logs_by_actor (actor_id, log_date, event_id, actor_role, entity_type, entity_id, action_type, action_time, summary, client_ip)
  VALUES ('admin', '2026-11-25', 636ae000-e8b1-11f1-9cd2-c93ef568863b, 'ADMIN', 'PHARMACY', 'DRUG-08', 'UPDATE_STATUS', '2026-11-25 16:20:00+0700', 'Ngừng kinh doanh Zocor 10mg, xuất hủy 12 viên cận hạn', '10.0.0.21');
  INSERT INTO audit_logs_by_action (action_type, log_date, event_id, actor_id, actor_role, entity_type, entity_id, action_time, summary, client_ip)
  VALUES ('UPDATE_STATUS', '2026-11-25', 636ae000-e8b1-11f1-9cd2-c93ef568863b, 'admin', 'ADMIN', 'PHARMACY', 'DRUG-08', '2026-11-25 16:20:00+0700', 'Ngừng kinh doanh Zocor 10mg, xuất hủy 12 viên cận hạn', '10.0.0.21');
APPLY BATCH;

BEGIN BATCH
  INSERT INTO audit_logs_by_entity (entity_type, entity_id, event_id, action_type, actor_id, actor_role, action_time, summary, client_ip)
  VALUES ('SCHEDULE', 'SCH-08', ea451000-ed2a-11f1-bc49-4e9dc0983b6d, 'UPDATE', 'admin', 'ADMIN', '2026-12-01 09:00:00+0700', 'Duyệt nghỉ phép ca chiều 07/12 của BS.CKI Lê Quốc Hưng', '10.0.0.21');
  INSERT INTO audit_logs_by_actor (actor_id, log_date, event_id, actor_role, entity_type, entity_id, action_type, action_time, summary, client_ip)
  VALUES ('admin', '2026-12-01', ea451000-ed2a-11f1-bc49-4e9dc0983b6d, 'ADMIN', 'SCHEDULE', 'SCH-08', 'UPDATE', '2026-12-01 09:00:00+0700', 'Duyệt nghỉ phép ca chiều 07/12 của BS.CKI Lê Quốc Hưng', '10.0.0.21');
  INSERT INTO audit_logs_by_action (action_type, log_date, event_id, actor_id, actor_role, entity_type, entity_id, action_time, summary, client_ip)
  VALUES ('UPDATE', '2026-12-01', ea451000-ed2a-11f1-bc49-4e9dc0983b6d, 'admin', 'ADMIN', 'SCHEDULE', 'SCH-08', '2026-12-01 09:00:00+0700', 'Duyệt nghỉ phép ca chiều 07/12 của BS.CKI Lê Quốc Hưng', '10.0.0.21');
APPLY BATCH;

BEGIN BATCH
  INSERT INTO audit_logs_by_entity (entity_type, entity_id, event_id, action_type, actor_id, actor_role, action_time, summary, client_ip)
  VALUES ('QUEUE', 'A-011', 4e751600-f042-11f1-a6f1-d22a65b49589, 'CHECKIN', 'letan', 'RECEPTIONIST', '2026-12-05 07:25:00+0700', 'Tiếp đón Trần Đại Nghĩa theo lịch hẹn LH-2026-1198, cấp số A-011', '10.0.0.21');
  INSERT INTO audit_logs_by_actor (actor_id, log_date, event_id, actor_role, entity_type, entity_id, action_type, action_time, summary, client_ip)
  VALUES ('letan', '2026-12-05', 4e751600-f042-11f1-a6f1-d22a65b49589, 'RECEPTIONIST', 'QUEUE', 'A-011', 'CHECKIN', '2026-12-05 07:25:00+0700', 'Tiếp đón Trần Đại Nghĩa theo lịch hẹn LH-2026-1198, cấp số A-011', '10.0.0.21');
  INSERT INTO audit_logs_by_action (action_type, log_date, event_id, actor_id, actor_role, entity_type, entity_id, action_time, summary, client_ip)
  VALUES ('CHECKIN', '2026-12-05', 4e751600-f042-11f1-a6f1-d22a65b49589, 'letan', 'RECEPTIONIST', 'QUEUE', 'A-011', '2026-12-05 07:25:00+0700', 'Tiếp đón Trần Đại Nghĩa theo lịch hẹn LH-2026-1198, cấp số A-011', '10.0.0.21');
APPLY BATCH;

BEGIN BATCH
  INSERT INTO audit_logs_by_entity (entity_type, entity_id, event_id, action_type, actor_id, actor_role, action_time, summary, client_ip)
  VALUES ('EMR', 'REC-03', ae6cbc00-f044-11f1-8cbc-239cdb8271a3, 'CREATE', 'bacsi', 'DOCTOR', '2026-12-05 07:42:00+0700', 'Tạo bệnh án EMR-2026-1205 cho Trần Đại Nghĩa', '10.0.0.21');
  INSERT INTO audit_logs_by_actor (actor_id, log_date, event_id, actor_role, entity_type, entity_id, action_type, action_time, summary, client_ip)
  VALUES ('bacsi', '2026-12-05', ae6cbc00-f044-11f1-8cbc-239cdb8271a3, 'DOCTOR', 'EMR', 'REC-03', 'CREATE', '2026-12-05 07:42:00+0700', 'Tạo bệnh án EMR-2026-1205 cho Trần Đại Nghĩa', '10.0.0.21');
  INSERT INTO audit_logs_by_action (action_type, log_date, event_id, actor_id, actor_role, entity_type, entity_id, action_time, summary, client_ip)
  VALUES ('CREATE', '2026-12-05', ae6cbc00-f044-11f1-8cbc-239cdb8271a3, 'bacsi', 'DOCTOR', 'EMR', 'REC-03', '2026-12-05 07:42:00+0700', 'Tạo bệnh án EMR-2026-1205 cho Trần Đại Nghĩa', '10.0.0.21');
APPLY BATCH;

BEGIN BATCH
  INSERT INTO audit_logs_by_entity (entity_type, entity_id, event_id, action_type, actor_id, actor_role, action_time, summary, client_ip)
  VALUES ('QUEUE', 'C-011', 140d7800-f046-11f1-a14c-5736b045f6dd, 'CHECKIN', 'huong.pham', 'RECEPTIONIST', '2026-12-05 07:52:00+0700', 'Tiếp đón Nguyễn Văn Hùng theo lịch hẹn LH-2026-1199, cấp số C-011', '10.0.0.21');
  INSERT INTO audit_logs_by_actor (actor_id, log_date, event_id, actor_role, entity_type, entity_id, action_type, action_time, summary, client_ip)
  VALUES ('huong.pham', '2026-12-05', 140d7800-f046-11f1-a14c-5736b045f6dd, 'RECEPTIONIST', 'QUEUE', 'C-011', 'CHECKIN', '2026-12-05 07:52:00+0700', 'Tiếp đón Nguyễn Văn Hùng theo lịch hẹn LH-2026-1199, cấp số C-011', '10.0.0.21');
  INSERT INTO audit_logs_by_action (action_type, log_date, event_id, actor_id, actor_role, entity_type, entity_id, action_time, summary, client_ip)
  VALUES ('CHECKIN', '2026-12-05', 140d7800-f046-11f1-a14c-5736b045f6dd, 'huong.pham', 'RECEPTIONIST', 'QUEUE', 'C-011', '2026-12-05 07:52:00+0700', 'Tiếp đón Nguyễn Văn Hùng theo lịch hẹn LH-2026-1199, cấp số C-011', '10.0.0.21');
APPLY BATCH;

BEGIN BATCH
  INSERT INTO audit_logs_by_entity (entity_type, entity_id, event_id, action_type, actor_id, actor_role, action_time, summary, client_ip)
  VALUES ('EMR', 'REC-03', fd692000-f049-11f1-88cb-6a4329cee26c, 'LOCK', 'bacsi', 'DOCTOR', '2026-12-05 08:20:00+0700', 'Ký và khóa bệnh án EMR-2026-1205; lập hóa đơn HD-2026-0125', '10.0.0.21');
  INSERT INTO audit_logs_by_actor (actor_id, log_date, event_id, actor_role, entity_type, entity_id, action_type, action_time, summary, client_ip)
  VALUES ('bacsi', '2026-12-05', fd692000-f049-11f1-88cb-6a4329cee26c, 'DOCTOR', 'EMR', 'REC-03', 'LOCK', '2026-12-05 08:20:00+0700', 'Ký và khóa bệnh án EMR-2026-1205; lập hóa đơn HD-2026-0125', '10.0.0.21');
  INSERT INTO audit_logs_by_action (action_type, log_date, event_id, actor_id, actor_role, entity_type, entity_id, action_time, summary, client_ip)
  VALUES ('LOCK', '2026-12-05', fd692000-f049-11f1-88cb-6a4329cee26c, 'bacsi', 'DOCTOR', 'EMR', 'REC-03', '2026-12-05 08:20:00+0700', 'Ký và khóa bệnh án EMR-2026-1205; lập hóa đơn HD-2026-0125', '10.0.0.21');
APPLY BATCH;

BEGIN BATCH
  INSERT INTO audit_logs_by_entity (entity_type, entity_id, event_id, action_type, actor_id, actor_role, action_time, summary, client_ip)
  VALUES ('BILL', 'bill-004', 86cd2200-f04b-11f1-b6ee-ef6e48014941, 'PAY_CASH', 'letan', 'RECEPTIONIST', '2026-12-05 08:31:00+0700', 'Thu tiền mặt HD-2026-0125: 1.442.000đ, khách đưa 1.500.000đ', '10.0.0.21');
  INSERT INTO audit_logs_by_actor (actor_id, log_date, event_id, actor_role, entity_type, entity_id, action_type, action_time, summary, client_ip)
  VALUES ('letan', '2026-12-05', 86cd2200-f04b-11f1-b6ee-ef6e48014941, 'RECEPTIONIST', 'BILL', 'bill-004', 'PAY_CASH', '2026-12-05 08:31:00+0700', 'Thu tiền mặt HD-2026-0125: 1.442.000đ, khách đưa 1.500.000đ', '10.0.0.21');
  INSERT INTO audit_logs_by_action (action_type, log_date, event_id, actor_id, actor_role, entity_type, entity_id, action_time, summary, client_ip)
  VALUES ('PAY_CASH', '2026-12-05', 86cd2200-f04b-11f1-b6ee-ef6e48014941, 'letan', 'RECEPTIONIST', 'BILL', 'bill-004', '2026-12-05 08:31:00+0700', 'Thu tiền mặt HD-2026-0125: 1.442.000đ, khách đưa 1.500.000đ', '10.0.0.21');
APPLY BATCH;

BEGIN BATCH
  INSERT INTO audit_logs_by_entity (entity_type, entity_id, event_id, action_type, actor_id, actor_role, action_time, summary, client_ip)
  VALUES ('QUEUE', 'A-013', 15da3a00-f04c-11f1-93a4-dff9bed7ca14, 'PROMOTE', 'letan', 'RECEPTIONIST', '2026-12-05 08:35:00+0700', 'Đưa Phạm Thị Mỹ Linh lên ưu tiên do đau bụng, mệt nhiều', '10.0.0.21');
  INSERT INTO audit_logs_by_actor (actor_id, log_date, event_id, actor_role, entity_type, entity_id, action_type, action_time, summary, client_ip)
  VALUES ('letan', '2026-12-05', 15da3a00-f04c-11f1-93a4-dff9bed7ca14, 'RECEPTIONIST', 'QUEUE', 'A-013', 'PROMOTE', '2026-12-05 08:35:00+0700', 'Đưa Phạm Thị Mỹ Linh lên ưu tiên do đau bụng, mệt nhiều', '10.0.0.21');
  INSERT INTO audit_logs_by_action (action_type, log_date, event_id, actor_id, actor_role, entity_type, entity_id, action_time, summary, client_ip)
  VALUES ('PROMOTE', '2026-12-05', 15da3a00-f04c-11f1-93a4-dff9bed7ca14, 'letan', 'RECEPTIONIST', 'QUEUE', 'A-013', '2026-12-05 08:35:00+0700', 'Đưa Phạm Thị Mỹ Linh lên ưu tiên do đau bụng, mệt nhiều', '10.0.0.21');
APPLY BATCH;

BEGIN BATCH
  INSERT INTO audit_logs_by_entity (entity_type, entity_id, event_id, action_type, actor_id, actor_role, action_time, summary, client_ip)
  VALUES ('PATIENT', 'p-005', 10312400-f04d-11f1-9a8e-f8e903e527ea, 'CREATE', 'huong.pham', 'RECEPTIONIST', '2026-12-05 08:42:00+0700', 'Đăng ký hồ sơ khách vãng lai Vũ Đức Thịnh', '10.0.0.21');
  INSERT INTO audit_logs_by_actor (actor_id, log_date, event_id, actor_role, entity_type, entity_id, action_type, action_time, summary, client_ip)
  VALUES ('huong.pham', '2026-12-05', 10312400-f04d-11f1-9a8e-f8e903e527ea, 'RECEPTIONIST', 'PATIENT', 'p-005', 'CREATE', '2026-12-05 08:42:00+0700', 'Đăng ký hồ sơ khách vãng lai Vũ Đức Thịnh', '10.0.0.21');
  INSERT INTO audit_logs_by_action (action_type, log_date, event_id, actor_id, actor_role, entity_type, entity_id, action_time, summary, client_ip)
  VALUES ('CREATE', '2026-12-05', 10312400-f04d-11f1-9a8e-f8e903e527ea, 'huong.pham', 'RECEPTIONIST', 'PATIENT', 'p-005', '2026-12-05 08:42:00+0700', 'Đăng ký hồ sơ khách vãng lai Vũ Đức Thịnh', '10.0.0.21');
APPLY BATCH;

BEGIN BATCH
  INSERT INTO audit_logs_by_entity (entity_type, entity_id, event_id, action_type, actor_id, actor_role, action_time, summary, client_ip)
  VALUES ('EMR', 'REC-04', 2e4b5400-f04e-11f1-82cc-6a12ec7b3eb6, 'LOCK', 'hung.le', 'DOCTOR', '2026-12-05 08:50:00+0700', 'Ký và khóa bệnh án EMR-2026-1206; lập hóa đơn HD-2026-0126', '10.0.0.21');
  INSERT INTO audit_logs_by_actor (actor_id, log_date, event_id, actor_role, entity_type, entity_id, action_type, action_time, summary, client_ip)
  VALUES ('hung.le', '2026-12-05', 2e4b5400-f04e-11f1-82cc-6a12ec7b3eb6, 'DOCTOR', 'EMR', 'REC-04', 'LOCK', '2026-12-05 08:50:00+0700', 'Ký và khóa bệnh án EMR-2026-1206; lập hóa đơn HD-2026-0126', '10.0.0.21');
  INSERT INTO audit_logs_by_action (action_type, log_date, event_id, actor_id, actor_role, entity_type, entity_id, action_time, summary, client_ip)
  VALUES ('LOCK', '2026-12-05', 2e4b5400-f04e-11f1-82cc-6a12ec7b3eb6, 'hung.le', 'DOCTOR', 'EMR', 'REC-04', '2026-12-05 08:50:00+0700', 'Ký và khóa bệnh án EMR-2026-1206; lập hóa đơn HD-2026-0126', '10.0.0.21');
APPLY BATCH;
