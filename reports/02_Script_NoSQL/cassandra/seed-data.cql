-- =========================================================================
-- SMART CLINIC EMR – Dữ liệu mẫu Cassandra (khớp dữ liệu MongoDB, ngày tham chiếu 05/12/2026)
-- Chạy sau init-schema.cql:  cqlsh -f scripts/cassandra/seed-data.cql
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
  VALUES ('BILL', 'bill-002', 6c314400-e2fc-11f1-b566-fa22727c311f, 'PAY_VIETQR', 'huong.pham', 'RECEPTIONIST', '2026-11-18 10:02:00+0700', 'Thanh toán VietQR HD-2026-0108: 871.000đ (NCB)', '10.0.0.21');
  INSERT INTO audit_logs_by_actor (actor_id, log_date, event_id, actor_role, entity_type, entity_id, action_type, action_time, summary, client_ip)
  VALUES ('huong.pham', '2026-11-18', 6c314400-e2fc-11f1-b566-fa22727c311f, 'RECEPTIONIST', 'BILL', 'bill-002', 'PAY_VIETQR', '2026-11-18 10:02:00+0700', 'Thanh toán VietQR HD-2026-0108: 871.000đ (NCB)', '10.0.0.21');
  INSERT INTO audit_logs_by_action (action_type, log_date, event_id, actor_id, actor_role, entity_type, entity_id, action_time, summary, client_ip)
  VALUES ('PAY_VIETQR', '2026-11-18', 6c314400-e2fc-11f1-b566-fa22727c311f, 'huong.pham', 'RECEPTIONIST', 'BILL', 'bill-002', '2026-11-18 10:02:00+0700', 'Thanh toán VietQR HD-2026-0108: 871.000đ (NCB)', '10.0.0.21');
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
  VALUES ('BILL', 'bill-003', 9f0e4000-e494-11f1-b698-830b473d0ab8, 'PAY_VIETQR', 'letan', 'RECEPTIONIST', '2026-11-20 10:44:00+0700', 'Thanh toán VietQR HD-2026-0112: 721.000đ (VIETCOMBANK)', '10.0.0.21');
  INSERT INTO audit_logs_by_actor (actor_id, log_date, event_id, actor_role, entity_type, entity_id, action_type, action_time, summary, client_ip)
  VALUES ('letan', '2026-11-20', 9f0e4000-e494-11f1-b698-830b473d0ab8, 'RECEPTIONIST', 'BILL', 'bill-003', 'PAY_VIETQR', '2026-11-20 10:44:00+0700', 'Thanh toán VietQR HD-2026-0112: 721.000đ (VIETCOMBANK)', '10.0.0.21');
  INSERT INTO audit_logs_by_action (action_type, log_date, event_id, actor_id, actor_role, entity_type, entity_id, action_time, summary, client_ip)
  VALUES ('PAY_VIETQR', '2026-11-20', 9f0e4000-e494-11f1-b698-830b473d0ab8, 'letan', 'RECEPTIONIST', 'BILL', 'bill-003', '2026-11-20 10:44:00+0700', 'Thanh toán VietQR HD-2026-0112: 721.000đ (VIETCOMBANK)', '10.0.0.21');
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

-- [AUTO-EXPANDED SEED DATA]
INSERT INTO patient_vital_signs (patient_id, recorded_at, visit_id, record_id, doctor_name, blood_pressure_systolic, blood_pressure_diastolic, heart_rate, temperature, weight_kg, height_cm, bmi, spo2) VALUES ('usr-pat-02', '2026-11-29 09:15:00+0700', 'VISIT-H-101', 'REC-H11', 'TS.BS Trần Minh Hoàng', 116, 73, 71, 36.4, 57.0, 161.0, 22.0, 98.0);
INSERT INTO patient_vital_signs (patient_id, recorded_at, visit_id, record_id, doctor_name, blood_pressure_systolic, blood_pressure_diastolic, heart_rate, temperature, weight_kg, height_cm, bmi, spo2) VALUES ('p-003', '2026-11-24 09:15:00+0700', 'VISIT-H-102', 'REC-H12', 'TS.BS Trần Minh Hoàng', 117, 74, 72, 36.5, 58.0, 162.0, 22.1, 98.0);
INSERT INTO patient_vital_signs (patient_id, recorded_at, visit_id, record_id, doctor_name, blood_pressure_systolic, blood_pressure_diastolic, heart_rate, temperature, weight_kg, height_cm, bmi, spo2) VALUES ('usr-pat-02', '2026-11-19 09:15:00+0700', 'VISIT-H-103', 'REC-H13', 'TS.BS Trần Minh Hoàng', 118, 75, 73, 36.6, 59.0, 163.0, 22.2, 98.0);
INSERT INTO patient_vital_signs (patient_id, recorded_at, visit_id, record_id, doctor_name, blood_pressure_systolic, blood_pressure_diastolic, heart_rate, temperature, weight_kg, height_cm, bmi, spo2) VALUES ('p-005', '2026-11-14 09:15:00+0700', 'VISIT-H-104', 'REC-H14', 'TS.BS Trần Minh Hoàng', 119, 76, 74, 36.7, 60.0, 164.0, 22.3, 98.0);
INSERT INTO patient_vital_signs (patient_id, recorded_at, visit_id, record_id, doctor_name, blood_pressure_systolic, blood_pressure_diastolic, heart_rate, temperature, weight_kg, height_cm, bmi, spo2) VALUES ('usr-pat-02', '2026-11-09 09:15:00+0700', 'VISIT-H-105', 'REC-H15', 'TS.BS Trần Minh Hoàng', 120, 77, 75, 36.8, 61.0, 165.0, 22.4, 98.0);
INSERT INTO patient_vital_signs (patient_id, recorded_at, visit_id, record_id, doctor_name, blood_pressure_systolic, blood_pressure_diastolic, heart_rate, temperature, weight_kg, height_cm, bmi, spo2) VALUES ('p-001', '2026-11-04 09:15:00+0700', 'VISIT-H-106', 'REC-H16', 'TS.BS Trần Minh Hoàng', 121, 78, 76, 36.3, 62.0, 166.0, 22.5, 98.0);
INSERT INTO patient_vital_signs (patient_id, recorded_at, visit_id, record_id, doctor_name, blood_pressure_systolic, blood_pressure_diastolic, heart_rate, temperature, weight_kg, height_cm, bmi, spo2) VALUES ('usr-pat-02', '2026-10-30 09:15:00+0700', 'VISIT-H-107', 'REC-H17', 'TS.BS Trần Minh Hoàng', 122, 79, 77, 36.4, 63.0, 167.0, 22.6, 98.0);
INSERT INTO patient_vital_signs (patient_id, recorded_at, visit_id, record_id, doctor_name, blood_pressure_systolic, blood_pressure_diastolic, heart_rate, temperature, weight_kg, height_cm, bmi, spo2) VALUES ('p-003', '2026-10-25 09:15:00+0700', 'VISIT-H-108', 'REC-H18', 'TS.BS Trần Minh Hoàng', 123, 80, 78, 36.5, 64.0, 168.0, 22.7, 98.0);
INSERT INTO patient_vital_signs (patient_id, recorded_at, visit_id, record_id, doctor_name, blood_pressure_systolic, blood_pressure_diastolic, heart_rate, temperature, weight_kg, height_cm, bmi, spo2) VALUES ('usr-pat-02', '2026-10-20 09:15:00+0700', 'VISIT-H-109', 'REC-H19', 'TS.BS Trần Minh Hoàng', 124, 81, 79, 36.6, 65.0, 169.0, 22.8, 98.0);
INSERT INTO patient_vital_signs (patient_id, recorded_at, visit_id, record_id, doctor_name, blood_pressure_systolic, blood_pressure_diastolic, heart_rate, temperature, weight_kg, height_cm, bmi, spo2) VALUES ('p-005', '2026-10-15 09:15:00+0700', 'VISIT-H-110', 'REC-H20', 'TS.BS Trần Minh Hoàng', 125, 82, 80, 36.7, 66.0, 170.0, 22.8, 98.0);
INSERT INTO patient_vital_signs (patient_id, recorded_at, visit_id, record_id, doctor_name, blood_pressure_systolic, blood_pressure_diastolic, heart_rate, temperature, weight_kg, height_cm, bmi, spo2) VALUES ('usr-pat-02', '2026-10-10 09:15:00+0700', 'VISIT-H-111', 'REC-H21', 'TS.BS Trần Minh Hoàng', 126, 83, 81, 36.8, 67.0, 171.0, 22.9, 98.0);
INSERT INTO patient_vital_signs (patient_id, recorded_at, visit_id, record_id, doctor_name, blood_pressure_systolic, blood_pressure_diastolic, heart_rate, temperature, weight_kg, height_cm, bmi, spo2) VALUES ('p-001', '2026-10-05 09:15:00+0700', 'VISIT-H-112', 'REC-H22', 'TS.BS Trần Minh Hoàng', 127, 84, 82, 36.3, 68.0, 172.0, 23.0, 98.0);
INSERT INTO patient_vital_signs (patient_id, recorded_at, visit_id, record_id, doctor_name, blood_pressure_systolic, blood_pressure_diastolic, heart_rate, temperature, weight_kg, height_cm, bmi, spo2) VALUES ('usr-pat-02', '2026-09-30 09:15:00+0700', 'VISIT-H-113', 'REC-H23', 'TS.BS Trần Minh Hoàng', 128, 85, 83, 36.4, 69.0, 173.0, 23.1, 98.0);
INSERT INTO patient_vital_signs (patient_id, recorded_at, visit_id, record_id, doctor_name, blood_pressure_systolic, blood_pressure_diastolic, heart_rate, temperature, weight_kg, height_cm, bmi, spo2) VALUES ('p-003', '2026-09-25 09:15:00+0700', 'VISIT-H-114', 'REC-H24', 'TS.BS Trần Minh Hoàng', 129, 86, 84, 36.5, 70.0, 160.0, 27.3, 98.0);
INSERT INTO patient_vital_signs (patient_id, recorded_at, visit_id, record_id, doctor_name, blood_pressure_systolic, blood_pressure_diastolic, heart_rate, temperature, weight_kg, height_cm, bmi, spo2) VALUES ('usr-pat-02', '2026-09-20 09:15:00+0700', 'VISIT-H-115', 'REC-H25', 'TS.BS Trần Minh Hoàng', 130, 72, 85, 36.6, 71.0, 161.0, 27.4, 98.0);
INSERT INTO patient_vital_signs (patient_id, recorded_at, visit_id, record_id, doctor_name, blood_pressure_systolic, blood_pressure_diastolic, heart_rate, temperature, weight_kg, height_cm, bmi, spo2) VALUES ('p-005', '2026-09-15 09:15:00+0700', 'VISIT-H-116', 'REC-H26', 'TS.BS Trần Minh Hoàng', 131, 73, 86, 36.7, 72.0, 162.0, 27.4, 98.0);
INSERT INTO patient_vital_signs (patient_id, recorded_at, visit_id, record_id, doctor_name, blood_pressure_systolic, blood_pressure_diastolic, heart_rate, temperature, weight_kg, height_cm, bmi, spo2) VALUES ('usr-pat-02', '2026-09-10 09:15:00+0700', 'VISIT-H-117', 'REC-H27', 'TS.BS Trần Minh Hoàng', 132, 74, 87, 36.8, 73.0, 163.0, 27.5, 98.0);
INSERT INTO patient_vital_signs (patient_id, recorded_at, visit_id, record_id, doctor_name, blood_pressure_systolic, blood_pressure_diastolic, heart_rate, temperature, weight_kg, height_cm, bmi, spo2) VALUES ('p-001', '2026-09-05 09:15:00+0700', 'VISIT-H-118', 'REC-H28', 'TS.BS Trần Minh Hoàng', 133, 75, 70, 36.3, 56.0, 164.0, 20.8, 98.0);
INSERT INTO patient_vital_signs (patient_id, recorded_at, visit_id, record_id, doctor_name, blood_pressure_systolic, blood_pressure_diastolic, heart_rate, temperature, weight_kg, height_cm, bmi, spo2) VALUES ('usr-pat-02', '2026-08-31 09:15:00+0700', 'VISIT-H-119', 'REC-H29', 'TS.BS Trần Minh Hoàng', 134, 76, 71, 36.4, 57.0, 165.0, 20.9, 98.0);
INSERT INTO patient_vital_signs (patient_id, recorded_at, visit_id, record_id, doctor_name, blood_pressure_systolic, blood_pressure_diastolic, heart_rate, temperature, weight_kg, height_cm, bmi, spo2) VALUES ('p-003', '2026-08-26 09:15:00+0700', 'VISIT-H-120', 'REC-H30', 'TS.BS Trần Minh Hoàng', 135, 77, 72, 36.5, 58.0, 166.0, 21.0, 98.0);
BEGIN BATCH
  INSERT INTO audit_logs_by_entity (entity_type, entity_id, event_id, action_type, actor_id, actor_role, action_time, summary, client_ip) VALUES ('BILL', 'bill-001', 02bcdf9e-f3a2-11f1-8065-112233445501, 'PAY_VIETQR', 'letan', 'RECEPTIONIST', '2026-12-04 09:11:00+0700', 'Ghi nhận kiểm toán PAY_VIETQR cho BILL bill-001', '10.0.0.21');
  INSERT INTO audit_logs_by_actor (actor_id, log_date, event_id, actor_role, entity_type, entity_id, action_type, action_time, summary, client_ip) VALUES ('letan', '2026-12-04', 02bcdf9e-f3a2-11f1-8065-112233445501, 'RECEPTIONIST', 'BILL', 'bill-001', 'PAY_VIETQR', '2026-12-04 09:11:00+0700', 'Ghi nhận kiểm toán PAY_VIETQR cho BILL bill-001', '10.0.0.21');
  INSERT INTO audit_logs_by_action (action_type, log_date, event_id, actor_id, actor_role, entity_type, entity_id, action_time, summary, client_ip) VALUES ('PAY_VIETQR', '2026-12-04', 02bcdf9e-f3a2-11f1-8065-112233445501, 'letan', 'RECEPTIONIST', 'BILL', 'bill-001', '2026-12-04 09:11:00+0700', 'Ghi nhận kiểm toán PAY_VIETQR cho BILL bill-001', '10.0.0.21');
APPLY BATCH;
BEGIN BATCH
  INSERT INTO audit_logs_by_entity (entity_type, entity_id, event_id, action_type, actor_id, actor_role, action_time, summary, client_ip) VALUES ('BILL', 'bill-002', 02bce0c6-f3a2-11f1-8066-112233445502, 'PAY_CASH', 'admin', 'ADMIN', '2026-12-03 10:12:00+0700', 'Ghi nhận kiểm toán PAY_CASH cho BILL bill-002', '10.0.0.21');
  INSERT INTO audit_logs_by_actor (actor_id, log_date, event_id, actor_role, entity_type, entity_id, action_type, action_time, summary, client_ip) VALUES ('admin', '2026-12-03', 02bce0c6-f3a2-11f1-8066-112233445502, 'ADMIN', 'BILL', 'bill-002', 'PAY_CASH', '2026-12-03 10:12:00+0700', 'Ghi nhận kiểm toán PAY_CASH cho BILL bill-002', '10.0.0.21');
  INSERT INTO audit_logs_by_action (action_type, log_date, event_id, actor_id, actor_role, entity_type, entity_id, action_time, summary, client_ip) VALUES ('PAY_CASH', '2026-12-03', 02bce0c6-f3a2-11f1-8066-112233445502, 'admin', 'ADMIN', 'BILL', 'bill-002', '2026-12-03 10:12:00+0700', 'Ghi nhận kiểm toán PAY_CASH cho BILL bill-002', '10.0.0.21');
APPLY BATCH;
BEGIN BATCH
  INSERT INTO audit_logs_by_entity (entity_type, entity_id, event_id, action_type, actor_id, actor_role, action_time, summary, client_ip) VALUES ('PHARMACY', 'DRUG-04', 02bce188-f3a2-11f1-8067-112233445503, 'DEDUCT_STOCK', 'bacsi', 'DOCTOR', '2026-12-02 11:13:00+0700', 'Ghi nhận kiểm toán DEDUCT_STOCK cho PHARMACY DRUG-04', '10.0.0.21');
  INSERT INTO audit_logs_by_actor (actor_id, log_date, event_id, actor_role, entity_type, entity_id, action_type, action_time, summary, client_ip) VALUES ('bacsi', '2026-12-02', 02bce188-f3a2-11f1-8067-112233445503, 'DOCTOR', 'PHARMACY', 'DRUG-04', 'DEDUCT_STOCK', '2026-12-02 11:13:00+0700', 'Ghi nhận kiểm toán DEDUCT_STOCK cho PHARMACY DRUG-04', '10.0.0.21');
  INSERT INTO audit_logs_by_action (action_type, log_date, event_id, actor_id, actor_role, entity_type, entity_id, action_time, summary, client_ip) VALUES ('DEDUCT_STOCK', '2026-12-02', 02bce188-f3a2-11f1-8067-112233445503, 'bacsi', 'DOCTOR', 'PHARMACY', 'DRUG-04', '2026-12-02 11:13:00+0700', 'Ghi nhận kiểm toán DEDUCT_STOCK cho PHARMACY DRUG-04', '10.0.0.21');
APPLY BATCH;
BEGIN BATCH
  INSERT INTO audit_logs_by_entity (entity_type, entity_id, event_id, action_type, actor_id, actor_role, action_time, summary, client_ip) VALUES ('PHARMACY', 'DRUG-05', 02bce220-f3a2-11f1-8068-112233445504, 'ADJUST_STOCK', 'letan', 'RECEPTIONIST', '2026-12-05 12:14:00+0700', 'Ghi nhận kiểm toán ADJUST_STOCK cho PHARMACY DRUG-05', '10.0.0.21');
  INSERT INTO audit_logs_by_actor (actor_id, log_date, event_id, actor_role, entity_type, entity_id, action_type, action_time, summary, client_ip) VALUES ('letan', '2026-12-05', 02bce220-f3a2-11f1-8068-112233445504, 'RECEPTIONIST', 'PHARMACY', 'DRUG-05', 'ADJUST_STOCK', '2026-12-05 12:14:00+0700', 'Ghi nhận kiểm toán ADJUST_STOCK cho PHARMACY DRUG-05', '10.0.0.21');
  INSERT INTO audit_logs_by_action (action_type, log_date, event_id, actor_id, actor_role, entity_type, entity_id, action_time, summary, client_ip) VALUES ('ADJUST_STOCK', '2026-12-05', 02bce220-f3a2-11f1-8068-112233445504, 'letan', 'RECEPTIONIST', 'PHARMACY', 'DRUG-05', '2026-12-05 12:14:00+0700', 'Ghi nhận kiểm toán ADJUST_STOCK cho PHARMACY DRUG-05', '10.0.0.21');
APPLY BATCH;
BEGIN BATCH
  INSERT INTO audit_logs_by_entity (entity_type, entity_id, event_id, action_type, actor_id, actor_role, action_time, summary, client_ip) VALUES ('EMR', 'REC-05', 02bce2cd-f3a2-11f1-8069-112233445505, 'LOCK', 'admin', 'ADMIN', '2026-12-04 13:15:00+0700', 'Ghi nhận kiểm toán LOCK cho EMR REC-05', '10.0.0.21');
  INSERT INTO audit_logs_by_actor (actor_id, log_date, event_id, actor_role, entity_type, entity_id, action_type, action_time, summary, client_ip) VALUES ('admin', '2026-12-04', 02bce2cd-f3a2-11f1-8069-112233445505, 'ADMIN', 'EMR', 'REC-05', 'LOCK', '2026-12-04 13:15:00+0700', 'Ghi nhận kiểm toán LOCK cho EMR REC-05', '10.0.0.21');
  INSERT INTO audit_logs_by_action (action_type, log_date, event_id, actor_id, actor_role, entity_type, entity_id, action_time, summary, client_ip) VALUES ('LOCK', '2026-12-04', 02bce2cd-f3a2-11f1-8069-112233445505, 'admin', 'ADMIN', 'EMR', 'REC-05', '2026-12-04 13:15:00+0700', 'Ghi nhận kiểm toán LOCK cho EMR REC-05', '10.0.0.21');
APPLY BATCH;
BEGIN BATCH
  INSERT INTO audit_logs_by_entity (entity_type, entity_id, event_id, action_type, actor_id, actor_role, action_time, summary, client_ip) VALUES ('BILL', 'bill-006', 02bce372-f3a2-11f1-806a-112233445506, 'PAY_VIETQR', 'bacsi', 'DOCTOR', '2026-12-03 14:16:00+0700', 'Ghi nhận kiểm toán PAY_VIETQR cho BILL bill-006', '10.0.0.21');
  INSERT INTO audit_logs_by_actor (actor_id, log_date, event_id, actor_role, entity_type, entity_id, action_type, action_time, summary, client_ip) VALUES ('bacsi', '2026-12-03', 02bce372-f3a2-11f1-806a-112233445506, 'DOCTOR', 'BILL', 'bill-006', 'PAY_VIETQR', '2026-12-03 14:16:00+0700', 'Ghi nhận kiểm toán PAY_VIETQR cho BILL bill-006', '10.0.0.21');
  INSERT INTO audit_logs_by_action (action_type, log_date, event_id, actor_id, actor_role, entity_type, entity_id, action_time, summary, client_ip) VALUES ('PAY_VIETQR', '2026-12-03', 02bce372-f3a2-11f1-806a-112233445506, 'bacsi', 'DOCTOR', 'BILL', 'bill-006', '2026-12-03 14:16:00+0700', 'Ghi nhận kiểm toán PAY_VIETQR cho BILL bill-006', '10.0.0.21');
APPLY BATCH;
BEGIN BATCH
  INSERT INTO audit_logs_by_entity (entity_type, entity_id, event_id, action_type, actor_id, actor_role, action_time, summary, client_ip) VALUES ('BILL', 'bill-007', 02bce3ed-f3a2-11f1-806b-112233445507, 'PAY_CASH', 'letan', 'RECEPTIONIST', '2026-12-02 15:17:00+0700', 'Ghi nhận kiểm toán PAY_CASH cho BILL bill-007', '10.0.0.21');
  INSERT INTO audit_logs_by_actor (actor_id, log_date, event_id, actor_role, entity_type, entity_id, action_type, action_time, summary, client_ip) VALUES ('letan', '2026-12-02', 02bce3ed-f3a2-11f1-806b-112233445507, 'RECEPTIONIST', 'BILL', 'bill-007', 'PAY_CASH', '2026-12-02 15:17:00+0700', 'Ghi nhận kiểm toán PAY_CASH cho BILL bill-007', '10.0.0.21');
  INSERT INTO audit_logs_by_action (action_type, log_date, event_id, actor_id, actor_role, entity_type, entity_id, action_time, summary, client_ip) VALUES ('PAY_CASH', '2026-12-02', 02bce3ed-f3a2-11f1-806b-112233445507, 'letan', 'RECEPTIONIST', 'BILL', 'bill-007', '2026-12-02 15:17:00+0700', 'Ghi nhận kiểm toán PAY_CASH cho BILL bill-007', '10.0.0.21');
APPLY BATCH;
BEGIN BATCH
  INSERT INTO audit_logs_by_entity (entity_type, entity_id, event_id, action_type, actor_id, actor_role, action_time, summary, client_ip) VALUES ('PHARMACY', 'DRUG-09', 02bce48f-f3a2-11f1-806c-112233445508, 'DEDUCT_STOCK', 'admin', 'ADMIN', '2026-12-05 08:18:00+0700', 'Ghi nhận kiểm toán DEDUCT_STOCK cho PHARMACY DRUG-09', '10.0.0.21');
  INSERT INTO audit_logs_by_actor (actor_id, log_date, event_id, actor_role, entity_type, entity_id, action_type, action_time, summary, client_ip) VALUES ('admin', '2026-12-05', 02bce48f-f3a2-11f1-806c-112233445508, 'ADMIN', 'PHARMACY', 'DRUG-09', 'DEDUCT_STOCK', '2026-12-05 08:18:00+0700', 'Ghi nhận kiểm toán DEDUCT_STOCK cho PHARMACY DRUG-09', '10.0.0.21');
  INSERT INTO audit_logs_by_action (action_type, log_date, event_id, actor_id, actor_role, entity_type, entity_id, action_time, summary, client_ip) VALUES ('DEDUCT_STOCK', '2026-12-05', 02bce48f-f3a2-11f1-806c-112233445508, 'admin', 'ADMIN', 'PHARMACY', 'DRUG-09', '2026-12-05 08:18:00+0700', 'Ghi nhận kiểm toán DEDUCT_STOCK cho PHARMACY DRUG-09', '10.0.0.21');
APPLY BATCH;
BEGIN BATCH
  INSERT INTO audit_logs_by_entity (entity_type, entity_id, event_id, action_type, actor_id, actor_role, action_time, summary, client_ip) VALUES ('PHARMACY', 'DRUG-10', 02bce507-f3a2-11f1-806d-112233445509, 'ADJUST_STOCK', 'bacsi', 'DOCTOR', '2026-12-04 09:19:00+0700', 'Ghi nhận kiểm toán ADJUST_STOCK cho PHARMACY DRUG-10', '10.0.0.21');
  INSERT INTO audit_logs_by_actor (actor_id, log_date, event_id, actor_role, entity_type, entity_id, action_type, action_time, summary, client_ip) VALUES ('bacsi', '2026-12-04', 02bce507-f3a2-11f1-806d-112233445509, 'DOCTOR', 'PHARMACY', 'DRUG-10', 'ADJUST_STOCK', '2026-12-04 09:19:00+0700', 'Ghi nhận kiểm toán ADJUST_STOCK cho PHARMACY DRUG-10', '10.0.0.21');
  INSERT INTO audit_logs_by_action (action_type, log_date, event_id, actor_id, actor_role, entity_type, entity_id, action_time, summary, client_ip) VALUES ('ADJUST_STOCK', '2026-12-04', 02bce507-f3a2-11f1-806d-112233445509, 'bacsi', 'DOCTOR', 'PHARMACY', 'DRUG-10', '2026-12-04 09:19:00+0700', 'Ghi nhận kiểm toán ADJUST_STOCK cho PHARMACY DRUG-10', '10.0.0.21');
APPLY BATCH;
BEGIN BATCH
  INSERT INTO audit_logs_by_entity (entity_type, entity_id, event_id, action_type, actor_id, actor_role, action_time, summary, client_ip) VALUES ('EMR', 'REC-10', 02bce578-f3a2-11f1-806e-11223344550a, 'LOCK', 'letan', 'RECEPTIONIST', '2026-12-03 10:20:00+0700', 'Ghi nhận kiểm toán LOCK cho EMR REC-10', '10.0.0.21');
  INSERT INTO audit_logs_by_actor (actor_id, log_date, event_id, actor_role, entity_type, entity_id, action_type, action_time, summary, client_ip) VALUES ('letan', '2026-12-03', 02bce578-f3a2-11f1-806e-11223344550a, 'RECEPTIONIST', 'EMR', 'REC-10', 'LOCK', '2026-12-03 10:20:00+0700', 'Ghi nhận kiểm toán LOCK cho EMR REC-10', '10.0.0.21');
  INSERT INTO audit_logs_by_action (action_type, log_date, event_id, actor_id, actor_role, entity_type, entity_id, action_time, summary, client_ip) VALUES ('LOCK', '2026-12-03', 02bce578-f3a2-11f1-806e-11223344550a, 'letan', 'RECEPTIONIST', 'EMR', 'REC-10', '2026-12-03 10:20:00+0700', 'Ghi nhận kiểm toán LOCK cho EMR REC-10', '10.0.0.21');
APPLY BATCH;
BEGIN BATCH
  INSERT INTO audit_logs_by_entity (entity_type, entity_id, event_id, action_type, actor_id, actor_role, action_time, summary, client_ip) VALUES ('BILL', 'bill-011', 02bce5e9-f3a2-11f1-806f-11223344550b, 'PAY_VIETQR', 'admin', 'ADMIN', '2026-12-02 11:21:00+0700', 'Ghi nhận kiểm toán PAY_VIETQR cho BILL bill-011', '10.0.0.21');
  INSERT INTO audit_logs_by_actor (actor_id, log_date, event_id, actor_role, entity_type, entity_id, action_type, action_time, summary, client_ip) VALUES ('admin', '2026-12-02', 02bce5e9-f3a2-11f1-806f-11223344550b, 'ADMIN', 'BILL', 'bill-011', 'PAY_VIETQR', '2026-12-02 11:21:00+0700', 'Ghi nhận kiểm toán PAY_VIETQR cho BILL bill-011', '10.0.0.21');
  INSERT INTO audit_logs_by_action (action_type, log_date, event_id, actor_id, actor_role, entity_type, entity_id, action_time, summary, client_ip) VALUES ('PAY_VIETQR', '2026-12-02', 02bce5e9-f3a2-11f1-806f-11223344550b, 'admin', 'ADMIN', 'BILL', 'bill-011', '2026-12-02 11:21:00+0700', 'Ghi nhận kiểm toán PAY_VIETQR cho BILL bill-011', '10.0.0.21');
APPLY BATCH;
BEGIN BATCH
  INSERT INTO audit_logs_by_entity (entity_type, entity_id, event_id, action_type, actor_id, actor_role, action_time, summary, client_ip) VALUES ('BILL', 'bill-012', 02bce658-f3a2-11f1-8070-11223344550c, 'PAY_CASH', 'bacsi', 'DOCTOR', '2026-12-05 12:22:00+0700', 'Ghi nhận kiểm toán PAY_CASH cho BILL bill-012', '10.0.0.21');
  INSERT INTO audit_logs_by_actor (actor_id, log_date, event_id, actor_role, entity_type, entity_id, action_type, action_time, summary, client_ip) VALUES ('bacsi', '2026-12-05', 02bce658-f3a2-11f1-8070-11223344550c, 'DOCTOR', 'BILL', 'bill-012', 'PAY_CASH', '2026-12-05 12:22:00+0700', 'Ghi nhận kiểm toán PAY_CASH cho BILL bill-012', '10.0.0.21');
  INSERT INTO audit_logs_by_action (action_type, log_date, event_id, actor_id, actor_role, entity_type, entity_id, action_time, summary, client_ip) VALUES ('PAY_CASH', '2026-12-05', 02bce658-f3a2-11f1-8070-11223344550c, 'bacsi', 'DOCTOR', 'BILL', 'bill-012', '2026-12-05 12:22:00+0700', 'Ghi nhận kiểm toán PAY_CASH cho BILL bill-012', '10.0.0.21');
APPLY BATCH;
BEGIN BATCH
  INSERT INTO audit_logs_by_entity (entity_type, entity_id, event_id, action_type, actor_id, actor_role, action_time, summary, client_ip) VALUES ('PHARMACY', 'DRUG-04', 02bce6cc-f3a2-11f1-8071-11223344550d, 'DEDUCT_STOCK', 'letan', 'RECEPTIONIST', '2026-12-04 13:23:00+0700', 'Ghi nhận kiểm toán DEDUCT_STOCK cho PHARMACY DRUG-04', '10.0.0.21');
  INSERT INTO audit_logs_by_actor (actor_id, log_date, event_id, actor_role, entity_type, entity_id, action_type, action_time, summary, client_ip) VALUES ('letan', '2026-12-04', 02bce6cc-f3a2-11f1-8071-11223344550d, 'RECEPTIONIST', 'PHARMACY', 'DRUG-04', 'DEDUCT_STOCK', '2026-12-04 13:23:00+0700', 'Ghi nhận kiểm toán DEDUCT_STOCK cho PHARMACY DRUG-04', '10.0.0.21');
  INSERT INTO audit_logs_by_action (action_type, log_date, event_id, actor_id, actor_role, entity_type, entity_id, action_time, summary, client_ip) VALUES ('DEDUCT_STOCK', '2026-12-04', 02bce6cc-f3a2-11f1-8071-11223344550d, 'letan', 'RECEPTIONIST', 'PHARMACY', 'DRUG-04', '2026-12-04 13:23:00+0700', 'Ghi nhận kiểm toán DEDUCT_STOCK cho PHARMACY DRUG-04', '10.0.0.21');
APPLY BATCH;
BEGIN BATCH
  INSERT INTO audit_logs_by_entity (entity_type, entity_id, event_id, action_type, actor_id, actor_role, action_time, summary, client_ip) VALUES ('PHARMACY', 'DRUG-05', 02bce73c-f3a2-11f1-8072-11223344550e, 'ADJUST_STOCK', 'admin', 'ADMIN', '2026-12-03 14:24:00+0700', 'Ghi nhận kiểm toán ADJUST_STOCK cho PHARMACY DRUG-05', '10.0.0.21');
  INSERT INTO audit_logs_by_actor (actor_id, log_date, event_id, actor_role, entity_type, entity_id, action_type, action_time, summary, client_ip) VALUES ('admin', '2026-12-03', 02bce73c-f3a2-11f1-8072-11223344550e, 'ADMIN', 'PHARMACY', 'DRUG-05', 'ADJUST_STOCK', '2026-12-03 14:24:00+0700', 'Ghi nhận kiểm toán ADJUST_STOCK cho PHARMACY DRUG-05', '10.0.0.21');
  INSERT INTO audit_logs_by_action (action_type, log_date, event_id, actor_id, actor_role, entity_type, entity_id, action_time, summary, client_ip) VALUES ('ADJUST_STOCK', '2026-12-03', 02bce73c-f3a2-11f1-8072-11223344550e, 'admin', 'ADMIN', 'PHARMACY', 'DRUG-05', '2026-12-03 14:24:00+0700', 'Ghi nhận kiểm toán ADJUST_STOCK cho PHARMACY DRUG-05', '10.0.0.21');
APPLY BATCH;
BEGIN BATCH
  INSERT INTO audit_logs_by_entity (entity_type, entity_id, event_id, action_type, actor_id, actor_role, action_time, summary, client_ip) VALUES ('EMR', 'REC-15', 02bce7aa-f3a2-11f1-8073-11223344550f, 'LOCK', 'bacsi', 'DOCTOR', '2026-12-02 15:25:00+0700', 'Ghi nhận kiểm toán LOCK cho EMR REC-15', '10.0.0.21');
  INSERT INTO audit_logs_by_actor (actor_id, log_date, event_id, actor_role, entity_type, entity_id, action_type, action_time, summary, client_ip) VALUES ('bacsi', '2026-12-02', 02bce7aa-f3a2-11f1-8073-11223344550f, 'DOCTOR', 'EMR', 'REC-15', 'LOCK', '2026-12-02 15:25:00+0700', 'Ghi nhận kiểm toán LOCK cho EMR REC-15', '10.0.0.21');
  INSERT INTO audit_logs_by_action (action_type, log_date, event_id, actor_id, actor_role, entity_type, entity_id, action_time, summary, client_ip) VALUES ('LOCK', '2026-12-02', 02bce7aa-f3a2-11f1-8073-11223344550f, 'bacsi', 'DOCTOR', 'EMR', 'REC-15', '2026-12-02 15:25:00+0700', 'Ghi nhận kiểm toán LOCK cho EMR REC-15', '10.0.0.21');
APPLY BATCH;
BEGIN BATCH
  INSERT INTO audit_logs_by_entity (entity_type, entity_id, event_id, action_type, actor_id, actor_role, action_time, summary, client_ip) VALUES ('BILL', 'bill-016', 02bce822-f3a2-11f1-8074-112233445510, 'PAY_VIETQR', 'letan', 'RECEPTIONIST', '2026-12-05 08:26:00+0700', 'Ghi nhận kiểm toán PAY_VIETQR cho BILL bill-016', '10.0.0.21');
  INSERT INTO audit_logs_by_actor (actor_id, log_date, event_id, actor_role, entity_type, entity_id, action_type, action_time, summary, client_ip) VALUES ('letan', '2026-12-05', 02bce822-f3a2-11f1-8074-112233445510, 'RECEPTIONIST', 'BILL', 'bill-016', 'PAY_VIETQR', '2026-12-05 08:26:00+0700', 'Ghi nhận kiểm toán PAY_VIETQR cho BILL bill-016', '10.0.0.21');
  INSERT INTO audit_logs_by_action (action_type, log_date, event_id, actor_id, actor_role, entity_type, entity_id, action_time, summary, client_ip) VALUES ('PAY_VIETQR', '2026-12-05', 02bce822-f3a2-11f1-8074-112233445510, 'letan', 'RECEPTIONIST', 'BILL', 'bill-016', '2026-12-05 08:26:00+0700', 'Ghi nhận kiểm toán PAY_VIETQR cho BILL bill-016', '10.0.0.21');
APPLY BATCH;
BEGIN BATCH
  INSERT INTO audit_logs_by_entity (entity_type, entity_id, event_id, action_type, actor_id, actor_role, action_time, summary, client_ip) VALUES ('BILL', 'bill-017', 02bce895-f3a2-11f1-8075-112233445511, 'PAY_CASH', 'admin', 'ADMIN', '2026-12-04 09:27:00+0700', 'Ghi nhận kiểm toán PAY_CASH cho BILL bill-017', '10.0.0.21');
  INSERT INTO audit_logs_by_actor (actor_id, log_date, event_id, actor_role, entity_type, entity_id, action_type, action_time, summary, client_ip) VALUES ('admin', '2026-12-04', 02bce895-f3a2-11f1-8075-112233445511, 'ADMIN', 'BILL', 'bill-017', 'PAY_CASH', '2026-12-04 09:27:00+0700', 'Ghi nhận kiểm toán PAY_CASH cho BILL bill-017', '10.0.0.21');
  INSERT INTO audit_logs_by_action (action_type, log_date, event_id, actor_id, actor_role, entity_type, entity_id, action_time, summary, client_ip) VALUES ('PAY_CASH', '2026-12-04', 02bce895-f3a2-11f1-8075-112233445511, 'admin', 'ADMIN', 'BILL', 'bill-017', '2026-12-04 09:27:00+0700', 'Ghi nhận kiểm toán PAY_CASH cho BILL bill-017', '10.0.0.21');
APPLY BATCH;
BEGIN BATCH
  INSERT INTO audit_logs_by_entity (entity_type, entity_id, event_id, action_type, actor_id, actor_role, action_time, summary, client_ip) VALUES ('PHARMACY', 'DRUG-09', 02bce907-f3a2-11f1-8076-112233445512, 'DEDUCT_STOCK', 'bacsi', 'DOCTOR', '2026-12-03 10:28:00+0700', 'Ghi nhận kiểm toán DEDUCT_STOCK cho PHARMACY DRUG-09', '10.0.0.21');
  INSERT INTO audit_logs_by_actor (actor_id, log_date, event_id, actor_role, entity_type, entity_id, action_type, action_time, summary, client_ip) VALUES ('bacsi', '2026-12-03', 02bce907-f3a2-11f1-8076-112233445512, 'DOCTOR', 'PHARMACY', 'DRUG-09', 'DEDUCT_STOCK', '2026-12-03 10:28:00+0700', 'Ghi nhận kiểm toán DEDUCT_STOCK cho PHARMACY DRUG-09', '10.0.0.21');
  INSERT INTO audit_logs_by_action (action_type, log_date, event_id, actor_id, actor_role, entity_type, entity_id, action_time, summary, client_ip) VALUES ('DEDUCT_STOCK', '2026-12-03', 02bce907-f3a2-11f1-8076-112233445512, 'bacsi', 'DOCTOR', 'PHARMACY', 'DRUG-09', '2026-12-03 10:28:00+0700', 'Ghi nhận kiểm toán DEDUCT_STOCK cho PHARMACY DRUG-09', '10.0.0.21');
APPLY BATCH;
BEGIN BATCH
  INSERT INTO audit_logs_by_entity (entity_type, entity_id, event_id, action_type, actor_id, actor_role, action_time, summary, client_ip) VALUES ('PHARMACY', 'DRUG-10', 02bce977-f3a2-11f1-8077-112233445513, 'ADJUST_STOCK', 'letan', 'RECEPTIONIST', '2026-12-02 11:29:00+0700', 'Ghi nhận kiểm toán ADJUST_STOCK cho PHARMACY DRUG-10', '10.0.0.21');
  INSERT INTO audit_logs_by_actor (actor_id, log_date, event_id, actor_role, entity_type, entity_id, action_type, action_time, summary, client_ip) VALUES ('letan', '2026-12-02', 02bce977-f3a2-11f1-8077-112233445513, 'RECEPTIONIST', 'PHARMACY', 'DRUG-10', 'ADJUST_STOCK', '2026-12-02 11:29:00+0700', 'Ghi nhận kiểm toán ADJUST_STOCK cho PHARMACY DRUG-10', '10.0.0.21');
  INSERT INTO audit_logs_by_action (action_type, log_date, event_id, actor_id, actor_role, entity_type, entity_id, action_time, summary, client_ip) VALUES ('ADJUST_STOCK', '2026-12-02', 02bce977-f3a2-11f1-8077-112233445513, 'letan', 'RECEPTIONIST', 'PHARMACY', 'DRUG-10', '2026-12-02 11:29:00+0700', 'Ghi nhận kiểm toán ADJUST_STOCK cho PHARMACY DRUG-10', '10.0.0.21');
APPLY BATCH;
BEGIN BATCH
  INSERT INTO audit_logs_by_entity (entity_type, entity_id, event_id, action_type, actor_id, actor_role, action_time, summary, client_ip) VALUES ('EMR', 'REC-20', 02bce9e7-f3a2-11f1-8078-112233445514, 'LOCK', 'admin', 'ADMIN', '2026-12-05 12:30:00+0700', 'Ghi nhận kiểm toán LOCK cho EMR REC-20', '10.0.0.21');
  INSERT INTO audit_logs_by_actor (actor_id, log_date, event_id, actor_role, entity_type, entity_id, action_type, action_time, summary, client_ip) VALUES ('admin', '2026-12-05', 02bce9e7-f3a2-11f1-8078-112233445514, 'ADMIN', 'EMR', 'REC-20', 'LOCK', '2026-12-05 12:30:00+0700', 'Ghi nhận kiểm toán LOCK cho EMR REC-20', '10.0.0.21');
  INSERT INTO audit_logs_by_action (action_type, log_date, event_id, actor_id, actor_role, entity_type, entity_id, action_time, summary, client_ip) VALUES ('LOCK', '2026-12-05', 02bce9e7-f3a2-11f1-8078-112233445514, 'admin', 'ADMIN', 'EMR', 'REC-20', '2026-12-05 12:30:00+0700', 'Ghi nhận kiểm toán LOCK cho EMR REC-20', '10.0.0.21');
APPLY BATCH;

