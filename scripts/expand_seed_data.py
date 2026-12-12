"""
Mở rộng dữ liệu mẫu (seed) thực tế, giàu số liệu cho Smart Clinic EMR (MongoDB + Cassandra)
mà vẫn giữ nguyên 100% các bản ghi gốc dùng trong kiểm thử tự động.
Chạy: python scripts/expand_seed_data.py
"""
import json
import uuid
from datetime import datetime, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MONGO_SEED = ROOT / "database" / "mongodb" / "seed"
CASS_SEED = ROOT / "database" / "cassandra" / "seed-data.cql"


def load_json(name: str):
    return json.loads((MONGO_SEED / name).read_text(encoding="utf-8"))


def save_json(name: str, data):
    (MONGO_SEED / name).write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def num(val) -> float:
    if isinstance(val, dict) and "$numberDecimal" in val:
        return float(val["$numberDecimal"])
    return float(val)


def unique_code(prefix: str, number: int, used: set, spare: list) -> str:
    """Mã prefix+number nếu chưa có bản ghi nào dùng; trùng mã của bản ghi gốc thì lấy
    số trống kế tiếp từ spare[0] (đặt sau dải sinh) để không vi phạm unique index."""
    code = f"{prefix}{number}"
    while code in used:
        code = f"{prefix}{spare[0]}"
        spare[0] += 1
    used.add(code)
    return code


def main():
    # 1. Patients (8 -> 30)
    patients = load_json("patients.json")
    existing_pids = {p["_id"] for p in patients}
    sample_names = [
        ("Nguyễn Minh Tuấn", "NAM", "1982-03-14", "A+", "Không"),
        ("Trần Ngọc Ánh", "NU", "1991-07-22", "O+", "Sulfa"),
        ("Lê Hoàng Phúc", "NAM", "1975-11-08", "B+", "Penicillin"),
        ("Phạm Thanh Trúc", "NU", "1996-02-19", "AB+", "Không"),
        ("Võ Quốc Bảo", "NAM", "1964-09-30", "O+", "Aspirin"),
        ("Đỗ Thị Hương Giang", "NU", "1988-12-05", "A-", "Hải sản"),
        ("Bùi Đức Mạnh", "NAM", "1993-04-17", "B+", "Không"),
        ("Hoàng Mai Phương", "NU", "2001-08-11", "O+", "Không"),
        ("Phan Văn Khải", "NAM", "1959-01-25", "A+", "NSAIDs"),
        ("Dương Thúy Vy", "NU", "1994-06-03", "B-", "Không"),
        ("Ngô Gia Huy", "NAM", "2004-10-12", "O+", "Không"),
        ("Đinh Thị Bích Ngọc", "NU", "1979-05-28", "A+", "Cephalosporin"),
        ("Trịnh Công Sơn", "NAM", "1970-03-09", "AB+", "Không"),
        ("Lý Hải Yến", "NU", "1985-11-16", "O-", "Không"),
        ("Huỳnh Tấn Tài", "NAM", "1990-07-04", "B+", "Không"),
        ("Cao Mỹ Duyên", "NU", "1998-09-21", "A+", "Phấn hoa"),
        ("Tạ Quang Thắng", "NAM", "1967-12-14", "O+", "Không"),
        ("Mai Thị Kim Liên", "NU", "1973-04-02", "B+", "Aspirin"),
        ("Lương Thế Vinh", "NAM", "1986-08-27", "A+", "Không"),
        ("Đoàn Minh Thư", "NU", "1999-01-30", "O+", "Không"),
        ("Châu Thanh Tùng", "NAM", "1981-06-15", "B+", "Không"),
        ("Vương Bảo Ngọc", "NU", "1992-10-08", "A+", "Ibuprofen"),
    ]
    for i, (name, gender, dob, blood, allergy) in enumerate(sample_names, start=10):
        pid = f"p-{i:03d}"
        if pid in existing_pids:
            continue
        patients.append({
            "_id": pid,
            "patientCode": f"BN-2026-{900 + i:04d}",
            "fullName": name,
            "dateOfBirth": dob,
            "gender": gender,
            "phone": f"09{10000000 + i * 123456:08d}"[:10],
            "email": f"patient{i:02d}@smartclinic.vn",
            "address": f"{10 + i * 3} Lê Văn Sỹ, Q. Tân Bình, TP.HCM",
            "identityCardNumber": f"0790{80000000 + i * 1111:08d}",
            "bloodType": blood,
            "allergies": allergy,
            "emergencyContactName": "Người thân bệnh nhân",
            "emergencyContactPhone": f"098{2000000 + i * 1111:07d}"[:10],
            "totalVisits": (i % 5) + 1,
            "createdAt": "2026-10-01",
            "updatedAt": "2026-12-01",
            "_class": "vn.clinic.model.PatientProfile",
        })
    save_json("patients.json", patients)

    # 2. Pharmacy Drugs (10 -> 24)
    drugs = load_json("pharmacy_drugs.json")
    existing_dids = {d["_id"] for d in drugs}
    extra_drugs = [
        ("DRUG-11", "PAN40", "Pantoprazole 40mg", "Pantoprazole", "40mg", "Viên", 12000, 18000, 120, 25, "Domesco", "ACTIVE"),
        ("DRUG-12", "CLA500", "Klacid 500mg", "Clarithromycin", "500mg", "Viên", 18000, 26000, 8, 15, "Abbott", "ACTIVE"),
        ("DRUG-13", "SPI25", "Aldactone 25mg", "Spironolactone", "25mg", "Viên", 4500, 7500, 95, 20, "Pfizer", "ACTIVE"),
        ("DRUG-14", "PRO40", "Inderal 40mg", "Propranolol", "40mg", "Viên", 2500, 4500, 70, 20, "AstraZeneca", "ACTIVE"),
        ("DRUG-15", "RAB20", "Pariet 20mg", "Rabeprazole", "20mg", "Viên", 9000, 14000, 160, 30, "Eisai", "ACTIVE"),
        ("DRUG-16", "ATOR20", "Lipitor 20mg", "Atorvastatin", "20mg", "Viên", 14000, 21000, 9, 20, "Pfizer", "ACTIVE"),
        ("DRUG-17", "CET10", "Zyrtec 10mg", "Cetirizine", "10mg", "Viên", 3000, 5500, 220, 40, "UCB", "ACTIVE"),
        ("DRUG-18", "SAL100", "Ventolin Inhaler", "Salbutamol", "100mcg", "Bình xịt", 95000, 130000, 18, 10, "GSK", "ACTIVE"),
        ("DRUG-19", "AZI500", "Zithromax 500mg", "Azithromycin", "500mg", "Viên", 22000, 32000, 65, 15, "Pfizer", "ACTIVE"),
        ("DRUG-20", "DOM10", "Motilium-M 10mg", "Domperidone", "10mg", "Viên", 2800, 4800, 180, 30, "Janssen", "ACTIVE"),
        ("DRUG-21", "ORS01", "Oresol 245", "Glucose + Điện giải", "Gói", "Gói", 1500, 3000, 300, 50, "DHG Pharma", "ACTIVE"),
        ("DRUG-22", "MET500", "Glucophage 500mg", "Metformin", "500mg", "Viên", 3200, 5200, 7, 25, "Merck", "ACTIVE"),
        ("DRUG-23", "MON10", "Singulair 10mg", "Montelukast", "10mg", "Viên", 11000, 16500, 85, 20, "MSD", "ACTIVE"),
        ("DRUG-24", "VITC500", "Vitamin C Stella 500mg", "Ascorbic acid", "500mg", "Viên", 1000, 2000, 400, 60, "Stella", "ACTIVE"),
    ]
    for did, code, name, ing, strg, unit, imp, sale, stock, alert, mfg, st in extra_drugs:
        if did in existing_dids:
            continue
        drugs.append({
            "_id": did,
            "code": code,
            "name": name,
            "activeIngredient": ing,
            "strength": strg,
            "unit": unit,
            "importPrice": imp,
            "salePrice": sale,
            "stockQuantity": stock,
            "minAlertThreshold": alert,
            "batchNumber": f"LOT-2026-{did[-2:]}",
            "expiryDate": "2028-06-30",
            "manufacturer": mfg,
            "status": st,
            "createdAt": "2026-01-15T08:00:00",
            "updatedAt": "2026-12-05T08:00:00",
            "_class": "vn.clinic.model.PharmacyDrug",
        })
    save_json("pharmacy_drugs.json", drugs)

    # 3. Medical Services (12 -> 22)
    services = load_json("medical_services.json")
    existing_sids = {s["_id"] for s in services}
    extra_services = [
        ("SVC-13", "XN-GAN", "Xét nghiệm chức năng gan (AST, ALT, GGT)", "XÉT NGHIỆM", 140000.0, "Phòng Xét Nghiệm"),
        ("SVC-14", "XN-URIC", "Định lượng Acid Uric máu", "XÉT NGHIỆM", 65000.0, "Phòng Xét Nghiệm"),
        ("SVC-15", "XN-THYROID", "Bộ xét nghiệm tuyến giáp (TSH, FT4)", "XÉT NGHIỆM", 280000.0, "Phòng Xét Nghiệm"),
        ("SVC-16", "XN-URINE", "Tổng phân tích nước tiểu 10 thông số", "XÉT NGHIỆM", 70000.0, "Phòng Xét Nghiệm"),
        ("SVC-17", "SA-TUYENGIAP", "Siêu âm tuyến giáp", "CHẨN ĐOÁN HÌNH ẢNH", 220000.0, "Phòng Chẩn Đoán Hình Ảnh"),
        ("SVC-18", "XQ-NGUC", "Chụp X-Quang tim phổi thẳng", "CHẨN ĐOÁN HÌNH ẢNH", 180000.0, "Phòng Chẩn Đoán Hình Ảnh"),
        ("SVC-19", "XQ-COTSONG", "Chụp X-Quang cột sống thắt lưng", "CHẨN ĐOÁN HÌNH ẢNH", 200000.0, "Phòng Chẩn Đoán Hình Ảnh"),
        ("SVC-20", "NS-DADAY", "Nội soi thực quản - dạ dày - tá tràng", "CHẨN ĐOÁN HÌNH ẢNH", 650000.0, "Phòng Chẩn Đoán Hình Ảnh"),
        ("SVC-21", "TDCN-HOHAP", "Đo chức năng hô hấp (Hô hấp ký)", "CẬN LÂM SÀNG", 210000.0, "Phòng Thăm Dò Chức Năng"),
        ("SVC-22", "KB-NOITONGQUAT", "Khám Nội tổng quát", "KHÁM BỆNH", 180000.0, "Phòng Khám Nội 102"),
    ]
    for sid, code, name, cat, price, room in extra_services:
        if sid in existing_sids:
            continue
        services.append({
            "_id": sid,
            "serviceCode": code,
            "serviceName": name,
            "category": cat,
            "price": price,
            "roomName": room,
            "unit": "Lần",
            "estimatedDurationMinutes": 20,
            "active": True,
            "createdAt": "2026-01-10T08:00:00",
            "updatedAt": "2026-12-01T08:00:00",
            "_class": "vn.clinic.model.MedicalService",
        })
    save_json("medical_services.json", services)

    # 4. Doctor Schedules (8 -> 26)
    schedules = load_json("doctor_schedules.json")
    existing_sch = {s["_id"] for s in schedules}
    docs = [
        ("usr-doc-01", "TS.BS Trần Minh Hoàng", "Khoa Tim Mạch", "Phòng Khám Nội 101"),
        ("usr-doc-02", "ThS.BS Nguyễn Thị Mai Lan", "Khoa Nội Tổng Quát", "Phòng Khám Nội 102"),
        ("usr-doc-03", "BS.CKI Lê Quốc Hưng", "Khoa Tiêu Hóa", "Phòng Khám Tiêu Hóa 202"),
        ("usr-doc-04", "TS.BS Phạm Đức Trí", "Khoa Tai Mũi Họng", "Phòng Tai Mũi Họng 104"),
        ("usr-doc-cls", "BS.CKI Nguyễn Minh Khoa", "Khoa Cận Lâm Sàng (Xét nghiệm & CĐHA)", "Phòng Xét Nghiệm"),
    ]
    shifts = ["MORNING", "AFTERNOON"]
    sch_idx = 9
    for day_offset in range(1, 7):
        d_str = (datetime(2026, 12, 5) + timedelta(days=day_offset)).strftime("%Y-%m-%d")
        for doc_id, doc_name, dept, room in docs[:3]:
            sid = f"SCH-{sch_idx:02d}"
            sch_idx += 1
            if sid in existing_sch:
                continue
            schedules.append({
                "_id": sid,
                "doctorId": doc_id,
                "doctorName": doc_name,
                "department": dept,
                "roomName": room,
                "date": d_str,
                "shift": shifts[(day_offset + sch_idx) % 2],
                "maxPatients": 20,
                "bookedCount": (sch_idx % 8) + 2,
                "status": "CONFIRMED",
                "createdAt": "2026-11-25T08:00:00",
                "updatedAt": "2026-12-01T08:00:00",
                "_class": "vn.clinic.model.DoctorSchedule",
            })
    save_json("doctor_schedules.json", schedules)

    # 5. Appointments (6 -> 24)
    apts = load_json("appointments.json")
    existing_apts = {a["_id"] for a in apts}
    slots = ["08:00 - 08:30", "08:30 - 09:00", "09:00 - 09:30", "09:30 - 10:00", "10:30 - 11:00", "14:00 - 14:30", "14:30 - 15:00"]
    statuses = ["CONFIRMED", "CHECKED_IN", "CHECKED_IN", "CANCELLED", "PENDING"]  # AppointmentStatus không có COMPLETED
    used_apt_codes = {a["appointmentCode"] for a in apts}
    spare_apt = [1200 + 25]
    for i in range(7, 25):
        aid = f"apt-{i:04d}"
        if aid in existing_apts:
            continue
        apt_code = unique_code("LH-2026-", 1200 + i, used_apt_codes, spare_apt)
        p = patients[i % len(patients)]
        doc_id, doc_name, dept, room = docs[i % 4]
        d_str = (datetime(2026, 12, 5) + timedelta(days=(i % 5) - 2)).strftime("%Y-%m-%d")
        apts.append({
            "_id": aid,
            "appointmentCode": apt_code,
            "patientId": p["_id"],
            "patientCode": p["patientCode"],
            "patientName": p["fullName"],
            "phone": p["phone"],
            "doctorId": doc_id,
            "doctorName": doc_name,
            "department": dept,
            "roomName": room,
            "appointmentDate": d_str,
            "timeSlot": slots[i % len(slots)],
            "reasonForVisit": "Khám và tư vấn định kỳ chuyên khoa",
            "status": statuses[i % len(statuses)],
            "createdAt": "2026-12-01T08:00:00",
            "updatedAt": "2026-12-05T08:00:00",
            "_class": "vn.clinic.model.Appointment",
        })
    save_json("appointments.json", apts)

    # 6. Queue Tickets (6 -> 18)
    tickets = load_json("queue_tickets.json")
    existing_qs = {q["_id"] for q in tickets}
    q_statuses = ["WAITING", "IN_PROGRESS", "COMPLETED", "WAITING", "COMPLETED"]
    for i in range(7, 19):
        qid = f"q-{i:05d}"
        if qid in existing_qs:
            continue
        p = patients[(i + 3) % len(patients)]
        doc_id, doc_name, _, room = docs[i % 4]
        prefix = "A" if "Nội" in room else ("B" if "Tai" in room else "C")
        tickets.append({
            "_id": qid,
            "ticketNumber": f"{prefix}-{10 + i:03d}",
            "patientId": p["_id"],
            "patientCode": p["patientCode"],
            "patientName": p["fullName"],
            "gender": p["gender"],
            "yearOfBirth": int(p["dateOfBirth"][:4]),
            "phone": p["phone"],
            "status": q_statuses[i % len(q_statuses)],
            "priority": "PRIORITY" if i % 5 == 0 else "NORMAL",
            "roomName": room,
            "doctorId": doc_id,
            "doctorName": doc_name,
            "estimatedTime": f"{8 + (i % 4):02d}:{(i * 10) % 60:02d}",
            "checkinTime": f"2026-12-05T{8 + (i % 3):02d}:{10 + i:02d}:00",
            "notes": "Tiếp nhận khám ngoại trú",
            "sortOrder": float(i),
            "_class": "vn.clinic.model.QueueTicket",
        })
    save_json("queue_tickets.json", tickets)

    # 7. Medical Records (7 -> 22) + Bills (5 -> 20) + Stock Transactions (11 -> 45)
    records = load_json("medical_records.json")
    bills = load_json("bills.json")
    txs = load_json("stock_transactions.json")
    existing_recs = {r["_id"] for r in records}
    existing_bills = {b["_id"] for b in bills}
    existing_txs = {t["_id"] for t in txs}

    icd_samples = [
        ("I10", "Tăng huyết áp vô căn (nguyên phát)"),
        ("E11.9", "Đái tháo đường type 2 không có biến chứng"),
        ("K21.0", "Bệnh trào ngược dạ dày - thực quản có viêm thực quản"),
        ("J06.9", "Nhiễm trùng đường hô hấp trên cấp tính"),
        ("E78.5", "Rối loạn lipid máu, không đặc hiệu"),
        ("M54.5", "Đau vùng lưng dưới (Đau thắt lưng)"),
    ]
    banks = ["NCB", "VIETCOMBANK", "VIETINBANK", "BIDV", "MBBANK"]
    tx_counter = 12
    rec_by_id = {r["_id"]: r for r in records}
    used_visit_codes = {r["visitCode"] for r in records}
    spare_visit = [1200 + 23]
    for i in range(8, 23):
        rid = f"REC-{i:02d}"
        bid = f"bill-{i:03d}"
        if rid in rec_by_id:
            visit_code = rec_by_id[rid]["visitCode"]
        else:
            visit_code = unique_code("EMR-2026-", 1200 + i, used_visit_codes, spare_visit)
        p = patients[(i + 5) % len(patients)]
        doc_id, doc_name, dept, room = docs[i % 4]
        v_date = (datetime(2026, 12, 5) - timedelta(days=(i % 12))).strftime("%Y-%m-%d")
        icd_code, icd_name = icd_samples[i % len(icd_samples)]
        drug = drugs[i % len(drugs)]
        svc = services[(i + 2) % len(services)]
        qty = 14 + (i % 16)
        unit_sale = num(drug["salePrice"])
        med_fee = unit_sale * qty
        svc_fee = num(svc["price"])
        cons_fee = 250000.0
        total = cons_fee + svc_fee + med_fee

        if rid not in existing_recs:
            records.append({
                "_id": rid,
                "visitCode": visit_code,
                "visitId": f"VISIT-D-{i:03d}",
                "patientId": p["_id"],
                "patientCode": p["patientCode"],
                "patientName": p["fullName"],
                "patientGender": p["gender"],
                "patientDob": p["dateOfBirth"],
                "department": dept,
                "doctorName": doc_name.replace("TS.BS ", "").replace("ThS.BS ", "").replace("BS.CKI ", ""),
                "doctorTitle": "BS",
                "roomName": room,
                "visitDate": v_date,
                "chiefComplaint": f"Khám định kỳ theo dõi {icd_name.lower()}.",
                "clinicalSymptoms": "Tỉnh, tiếp xúc tốt, dấu hiệu sinh tồn ổn định.",
                "allergies": [] if p["allergies"] == "Không" else [p["allergies"]],
                "vitals": {
                    "bloodPressure": f"{118 + (i % 24)}/{74 + (i % 14)} mmHg",
                    "heartRate": 72 + (i % 16),
                    "temperature": round(36.4 + (i % 6) * 0.1, 1),
                    "weight": 54.0 + (i % 20),
                    "height": 158.0 + (i % 18),
                    "spo2": 98.0,
                    "bmi": 22.4,
                },
                "diagnoses": [{"code": icd_code, "nameVi": icd_name, "isPrimary": True}],
                "services": [{
                    "category": svc["category"],
                    "name": svc["serviceName"],
                    "roomName": svc["roomName"],
                    "result": "Kết quả trong giới hạn bình thường.",
                    "price": svc_fee,
                    "status": "COMPLETED",
                }],
                "prescriptions": [{
                    "drugId": drug["_id"],
                    "code": drug["code"],
                    "name": drug["name"],
                    "strength": drug["strength"],
                    "dosage": "1 viên x 2 lần/ngày sau ăn",
                    "quantity": qty,
                    "unit": drug["unit"],
                    "instructions": "Uống đủ liều và tái khám đúng hẹn",
                }],
                "doctorAdvice": "Tuân thủ chế độ ăn uống, vận động và uống thuốc đều đặn.",
                "followUpDays": 14 + (i % 3) * 7,
                "isLocked": True,
                "version": 1,
                "createdAt": f"{v_date}T08:30:00",
                "updatedAt": f"{v_date}T09:05:00",
                "_class": "vn.clinic.model.MedicalRecord",
            })

        if bid not in existing_bills:
            is_vnpay = (i % 2 == 0)
            is_paid = (i % 5 != 0)
            bills.append({
                "_id": bid,
                "billCode": f"HD-2026-{130 + i:04d}",
                "visitId": f"VISIT-D-{i:03d}",
                "recordId": rid,
                "ticketNumber": f"A-{20 + i:03d}",
                "patientId": p["_id"],
                "patientCode": p["patientCode"],
                "patientName": p["fullName"],
                "phone": p["phone"],
                "roomName": room,
                "doctorName": doc_name,
                "items": [
                    {"_id": "bi-1", "type": "CONSULTATION", "name": f"Khám {dept}", "unit": "Lượt", "quantity": 1, "unitPrice": cons_fee, "amount": cons_fee},
                    {"_id": "bi-2", "type": "SERVICE", "name": svc["serviceName"], "unit": "Lần", "quantity": 1, "unitPrice": svc_fee, "amount": svc_fee},
                    {"_id": "bi-3", "type": "MEDICINE", "name": drug["name"], "unit": drug["unit"], "quantity": qty, "unitPrice": unit_sale, "amount": med_fee, "drugId": drug["_id"]},
                ],
                "consultationFee": cons_fee,
                "serviceFee": svc_fee,
                "medicineFee": med_fee,
                "discountAmount": 0.0,
                "totalAmount": total,
                "paymentStatus": "PAID" if is_paid else "UNPAID",
                "paymentMethod": ("VNPAY" if is_vnpay else "CASH") if is_paid else None,
                "vnpayTransactionNo": f"VNP2026{1000 + i}" if (is_paid and is_vnpay) else None,
                "vnpayBankCode": banks[i % len(banks)] if (is_paid and is_vnpay) else None,
                "cashReceived": total if (is_paid and not is_vnpay) else None,
                "cashChange": 0.0 if (is_paid and not is_vnpay) else None,
                "paidAt": f"{v_date}T09:15:00" if is_paid else None,
                "cashierName": "Nguyễn Thị Mai" if is_paid else None,
                "notes": f"Lập tự động từ bệnh án {visit_code}",
                "stockDeducted": is_paid,
                "createdAt": f"{v_date}T09:05:00",
                "updatedAt": f"{v_date}T09:15:00",
                "_class": "vn.clinic.model.Bill",
            })

        # Add 2 stock export transactions per record for realistic Days-of-Supply forecasting
        for step in range(2):
            tid = f"TX-{tx_counter:03d}"
            tx_counter += 1
            if tid not in existing_txs:
                tx_drug = drugs[(i + step * 3) % len(drugs)]
                q_out = 10 + ((i + step) % 20)
                tx_date = (datetime(2026, 12, 5) - timedelta(days=((i + step * 4) % 20))).strftime("%Y-%m-%dT10:15:00")
                txs.append({
                    "_id": tid,
                    "drugId": tx_drug["_id"],
                    "drugName": tx_drug["name"],
                    "type": "EXPORT",
                    "quantityChange": -q_out,
                    "balanceAfter": max(5, int(tx_drug["stockQuantity"]) - q_out),
                    "reason": f"Xuất bán theo hóa đơn HD-2026-{130 + i:04d}",
                    "batchNumber": tx_drug["batchNumber"],
                    "performedBy": "Nguyễn Thị Mai",
                    "timestamp": tx_date,
                    "_class": "vn.clinic.model.StockTransaction",
                })

    save_json("medical_records.json", records)
    save_json("bills.json", bills)
    save_json("stock_transactions.json", txs)

    # 8. Notifications (6 -> 18)
    notifs = load_json("notifications.json")
    existing_notifs = {n["_id"] for n in notifs}
    for i in range(7, 19):
        nid = f"NOTIF-{i:02d}"
        if nid in existing_notifs:
            continue
        notifs.append({
            "_id": nid,
            "userId": "usr-pat-01" if i % 2 == 0 else "usr-pat-02",
            "title": "Thông báo kết quả & thanh toán" if i % 2 == 0 else "Nhắc lịch tái khám định kỳ",
            "content": "Hệ thống Smart Clinic EMR đã cập nhật trạng thái hồ sơ khám và hóa đơn viện phí của bạn.",
            "type": "BILLING" if i % 2 == 0 else "APPOINTMENT",
            "referenceId": f"bill-{i:03d}",
            "channel": "IN_APP",
            "isRead": i % 3 == 0,
            "readAt": "2026-12-05 11:00" if i % 3 == 0 else None,
            "createdAt": f"2026-12-0{1 + (i % 5)} 09:{10 + i:02d}",
            "_class": "vn.clinic.model.Notification",
        })
    save_json("notifications.json", notifs)

    # 9. Cassandra seed-data.cql expansion (vital signs & audit logs)
    cql_text = CASS_SEED.read_text(encoding="utf-8")
    marker = "-- [AUTO-EXPANDED SEED DATA]"
    if marker not in cql_text:
        extra_cql = ["\n" + marker]
        for i in range(1, 21):
            pid = f"p-{(i % 6) + 1:03d}" if i % 2 == 0 else "usr-pat-02"
            dt = (datetime(2026, 12, 4) - timedelta(days=i * 5)).strftime("%Y-%m-%d 09:15:00+0700")
            sys_bp = 115 + (i % 25)
            dia_bp = 72 + (i % 15)
            hr = 70 + (i % 18)
            temp = round(36.3 + (i % 6) * 0.1, 1)
            w = 56.0 + (i % 18)
            h = 160.0 + (i % 14)
            bmi = round(w / ((h / 100) ** 2), 1)
            extra_cql.append(
                f"INSERT INTO patient_vital_signs (patient_id, recorded_at, visit_id, record_id, doctor_name, "
                f"blood_pressure_systolic, blood_pressure_diastolic, heart_rate, temperature, weight_kg, height_cm, bmi, spo2) "
                f"VALUES ('{pid}', '{dt}', 'VISIT-H-{100 + i}', 'REC-H{10 + i}', 'TS.BS Trần Minh Hoàng', "
                f"{sys_bp}, {dia_bp}, {hr}, {temp}, {w}, {h}, {bmi}, 98.0);"
            )

        actions = ["LOCK", "PAY_VNPAY", "PAY_CASH", "DEDUCT_STOCK", "ADJUST_STOCK"]
        actors = [("bacsi", "DOCTOR"), ("letan", "RECEPTIONIST"), ("admin", "ADMIN")]
        for i in range(1, 21):
            # Deterministic timeuuid-compatible UUID v1 layout
            ev_uuid = uuid.uuid1(node=0x112233445500 + i, clock_seq=100 + i)
            act = actions[i % len(actions)]
            actor_id, actor_role = actors[i % len(actors)]
            d_obj = datetime(2026, 12, 5) - timedelta(days=(i % 4))
            log_date = d_obj.strftime("%Y-%m-%d")
            act_time = d_obj.strftime(f"%Y-%m-%d {8 + (i % 8):02d}:{10 + i:02d}:00+0700")
            ent_type = "BILL" if "PAY" in act else ("PHARMACY" if "STOCK" in act else "EMR")
            ent_id = f"bill-{i:03d}" if ent_type == "BILL" else (f"DRUG-{(i % 10) + 1:02d}" if ent_type == "PHARMACY" else f"REC-{i:02d}")
            summary = f"Ghi nhận kiểm toán {act} cho {ent_type} {ent_id}"
            extra_cql.append(
                f"BEGIN BATCH\n"
                f"  INSERT INTO audit_logs_by_entity (entity_type, entity_id, event_id, action_type, actor_id, actor_role, action_time, summary, client_ip) "
                f"VALUES ('{ent_type}', '{ent_id}', {ev_uuid}, '{act}', '{actor_id}', '{actor_role}', '{act_time}', '{summary}', '10.0.0.21');\n"
                f"  INSERT INTO audit_logs_by_actor (actor_id, log_date, event_id, actor_role, entity_type, entity_id, action_type, action_time, summary, client_ip) "
                f"VALUES ('{actor_id}', '{log_date}', {ev_uuid}, '{actor_role}', '{ent_type}', '{ent_id}', '{act}', '{act_time}', '{summary}', '10.0.0.21');\n"
                f"  INSERT INTO audit_logs_by_action (action_type, log_date, event_id, actor_id, actor_role, entity_type, entity_id, action_time, summary, client_ip) "
                f"VALUES ('{act}', '{log_date}', {ev_uuid}, '{actor_id}', '{actor_role}', '{ent_type}', '{ent_id}', '{act_time}', '{summary}', '10.0.0.21');\n"
                f"APPLY BATCH;"
            )
        CASS_SEED.write_text(cql_text.rstrip() + "\n" + "\n".join(extra_cql) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
