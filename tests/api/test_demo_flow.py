"""
Diễn tập toàn bộ luồng nghiệp vụ của buổi demo qua API, theo đúng thứ tự kịch bản:
Bệnh nhân đăng ký -> cập nhật dị ứng -> đặt lịch -> Lễ tân check-in -> Bác sĩ khám, kiểm tra an toàn đơn
(Neo4j), ký khóa bệnh án -> hóa đơn tự sinh -> Thu ngân thu tiền, trừ kho -> Bệnh nhân xem kết quả
-> Audit Log (Cassandra) có vết.
"""
import datetime as dt

import pytest
from utils.api_client import ApiClient
from utils.data_factory import build_register_payload, unique_suffix

ROOM = "Phòng Khám Nội 101"
DOCTOR_ID = "usr-doc-01"
DOCTOR_NAME = "TS.BS Trần Minh Hoàng"


def _free_slots_today(now):
    """Các khung 'HH:mm - HH:mm' bắt đầu sau hiện tại >= 2 giờ (ngoài cửa sổ BR-29), xáo trộn để tránh trùng giữa các lần chạy."""
    import random
    first = now + dt.timedelta(hours=2, minutes=5)
    slots = []
    t = first
    while t.date() == now.date() and (t + dt.timedelta(minutes=10)).date() == now.date():
        slots.append(f"{t:%H:%M} - {t + dt.timedelta(minutes=10):%H:%M}")
        t += dt.timedelta(minutes=1)
    random.shuffle(slots)
    return slots[:40]


def _drug(admin_client, code):
    drugs = ApiClient.unwrap(admin_client.get("/api/admin/pharmacy/drugs"))
    return next(d for d in drugs if d["code"] == code)


@pytest.mark.p1
def test_demo_full_business_flow(anon_client, receptionist_client, doctor_client, admin_client):
    now = dt.datetime.now()
    if (now + dt.timedelta(hours=2, minutes=40)).date() != now.date():
        pytest.skip("Quá muộn trong ngày để đặt lịch hẹn hôm nay")

    # 1. Bệnh nhân tự đăng ký tài khoản -> nhận JWT
    payload = build_register_payload(full_name=f"Ngô Văn Demo {unique_suffix()}")
    reg = anon_client.post("/api/auth/register", json=payload)
    assert reg.status_code == 201, reg.text
    auth = ApiClient.unwrap(reg)
    pc = anon_client.with_token(auth["accessToken"])
    uid = auth["user"]["id"]
    assert auth["user"]["role"] == "PATIENT"

    # 2. Cập nhật hồ sơ: dị ứng Penicillin
    prof = ApiClient.unwrap(pc.get("/api/profile"))
    upd = pc.put("/api/profile", json={
        "fullName": prof["fullName"], "phone": prof["phone"], "email": prof["email"],
        "dateOfBirth": "1970-03-12", "gender": "NAM", "address": "12 Lê Lợi, Q.1, TP.HCM",
        "identityCardNumber": payload["identityCardNumber"], "healthInsuranceNumber": "",
        "bloodType": "O+", "allergies": "Penicillin", "medicalNotes": "Rung nhĩ, đang dùng Sintrom",
    })
    assert upd.status_code == 200, upd.text

    # 3. Đặt lịch hôm nay với bác sĩ Tim mạch (giữ chỗ Redis rồi xác nhận)
    today = now.date().isoformat()
    lock = None
    for slot in _free_slots_today(now):
        lock = pc.post("/api/appointments/slot-locks",
                       json={"doctorId": DOCTOR_ID, "appointmentDate": today, "timeSlot": slot, "ownerId": uid})
        if lock.status_code == 200:
            break
    assert lock is not None and lock.status_code == 200, lock.text if lock else "Không còn khung giờ trống"
    apt = pc.post("/api/appointments", json={
        "patientId": uid, "patientName": auth["user"]["fullName"], "phone": payload["phone"],
        "department": "Khoa Tim Mạch", "doctorId": DOCTOR_ID, "doctorName": DOCTOR_NAME,
        "appointmentDate": today, "timeSlot": slot, "reasonForVisit": "Hồi hộp, đánh trống ngực",
    })
    assert apt.status_code in (200, 201), apt.text
    apt_id = ApiClient.unwrap(apt)["id"]
    # Slot đã có lịch -> người khác không đặt trùng
    dup = pc.post("/api/appointments", json={
        "patientId": uid, "patientName": "X", "phone": payload["phone"], "department": "Khoa Tim Mạch",
        "doctorId": DOCTOR_ID, "doctorName": DOCTOR_NAME, "appointmentDate": today, "timeSlot": slot,
        "reasonForVisit": "Đặt trùng"})
    assert dup.status_code == 400

    # 4. Lễ tân check-in theo lịch hẹn -> cấp số
    chk = receptionist_client.post("/api/reception/checkin", json={
        "appointmentId": apt_id, "patientId": uid, "patientName": auth["user"]["fullName"],
        "phone": payload["phone"], "gender": "NAM", "yearOfBirth": 1970, "roomName": ROOM,
        "doctorId": DOCTOR_ID, "doctorName": DOCTOR_NAME, "priority": "NORMAL",
    })
    assert chk.status_code == 201, chk.text
    ticket = ApiClient.unwrap(chk)
    assert ticket["ticketNumber"].startswith("A-") and ticket["status"] == "WAITING"
    apts = ApiClient.unwrap(pc.get(f"/api/appointments/patient/{uid}"))
    assert next(a for a in apts if a["id"] == apt_id)["status"] == "CHECKED_IN"
    # Không check-in lại lịch hẹn đã tiếp nhận (tránh cấp 2 số cho 1 lượt khám)
    again = receptionist_client.post("/api/reception/checkin", json={
        "appointmentId": apt_id, "patientId": uid, "patientName": auth["user"]["fullName"],
        "phone": payload["phone"], "roomName": ROOM, "doctorId": DOCTOR_ID})
    assert again.status_code == 400
    # Bệnh nhân theo dõi được lượt khám của mình
    track = pc.get(f"/api/queue/patient/{uid}/active")
    assert track.status_code == 200 and ApiClient.unwrap(track)["ticketNumber"] == ticket["ticketNumber"]

    # 5. Bác sĩ mời vào khám
    st = doctor_client.patch(f"/api/queue/{ticket['id']}/status", json={"status": "IN_PROGRESS"})
    assert st.status_code == 200, st.text

    # 6. Kiểm tra an toàn đơn thuốc trên Neo4j
    report = ApiClient.unwrap(doctor_client.post("/api/prescriptions/safety-check", json={
        "drugs": ["WAR02", "ASP81"], "patientId": uid, "icdCodes": ["I48"], "allergies": ["Penicillin"]}))
    assert any(i["severity"] == "CRITICAL" for i in report["interactions"])
    allergy = ApiClient.unwrap(doctor_client.post("/api/prescriptions/safety-check", json={
        "drugs": ["AUG1G"], "patientId": uid, "allergies": ["Penicillin"]}))
    assert allergy["allergyAlerts"], "Phải cảnh báo dị ứng Penicillin với Augmentin"

    # 7. Tạo bệnh án, kê Sintrom 10 viên + 1 dịch vụ ECG, ký khóa -> hóa đơn tự sinh
    war = _drug(admin_client, "WAR02")
    stock_before = war["stockQuantity"]
    services = ApiClient.unwrap(anon_client.get("/api/admin/services"))
    ecg = next(s for s in services if "ECG" in s["serviceName"] or "điện tâm đồ" in s["serviceName"].lower())
    rec = doctor_client.post("/api/records", json={
        "visitId": ticket["id"], "patientId": uid, "department": "Khoa Tim Mạch",
        "doctorName": DOCTOR_NAME, "roomName": ROOM,
        "chiefComplaint": "Hồi hộp, đánh trống ngực 3 ngày", "clinicalSymptoms": "Mạch không đều",
        "vitals": {"bloodPressure": "142/88", "heartRate": 104, "temperature": 36.8,
                   "weight": 70.0, "height": 168.0, "spo2": 97.0},
        "diagnoses": [{"code": "I48", "nameVi": "Rung nhĩ", "isPrimary": True}],
        "services": [{"category": ecg["category"], "name": ecg["serviceName"], "price": float(ecg["price"]),
                      "status": "COMPLETED", "result": "Rung nhĩ đáp ứng thất nhanh"}],
        "prescriptions": [{"drugId": war["id"], "code": "WAR02", "name": war["name"], "strength": war.get("strength"),
                           "dosage": "1 viên/ngày buổi tối", "quantity": 10, "unit": war["unit"],
                           "instructions": "Xét nghiệm INR sau 5 ngày"}],
        "doctorAdvice": "Tránh tự ý dùng Aspirin, tái khám sau 10 ngày", "followUpDays": 10,
    })
    assert rec.status_code in (200, 201), rec.text
    record_id = ApiClient.unwrap(rec)["id"]
    locked = doctor_client.patch(f"/api/records/{record_id}/lock")
    assert locked.status_code == 200 and ApiClient.unwrap(locked)["isLocked"] is True

    bills = ApiClient.unwrap(receptionist_client.get("/api/billing", params={"status": "UNPAID"}))
    bill = next(b for b in bills if b.get("recordId") == record_id)
    expected = 300000 + float(ecg["price"]) + 10 * float(war["salePrice"])
    assert abs(bill["totalAmount"] - expected) < 1, (bill["totalAmount"], expected)

    # 8. Thu ngân: thiếu tiền bị chặn, đủ tiền -> PAID, trừ kho đúng 10 viên, không thu 2 lần
    total = bill["totalAmount"]
    short = receptionist_client.post(f"/api/billing/{bill['id']}/pay-cash",
                                     json={"paymentMethod": "CASH", "cashReceived": total - 1000, "cashierName": "Nguyễn Thị Mai"})
    assert short.status_code == 400
    paid = receptionist_client.post(f"/api/billing/{bill['id']}/pay-cash",
                                    json={"paymentMethod": "CASH", "cashReceived": total + 50000, "cashierName": "Nguyễn Thị Mai"})
    assert paid.status_code == 200, paid.text
    pb = ApiClient.unwrap(paid)
    assert pb["paymentStatus"] == "PAID" and pb["stockDeducted"] is True
    assert abs(pb["cashChange"] - 50000) < 1
    assert _drug(admin_client, "WAR02")["stockQuantity"] == stock_before - 10
    assert receptionist_client.post(f"/api/billing/{bill['id']}/pay-cash",
                                    json={"paymentMethod": "CASH", "cashReceived": total, "cashierName": "x"}).status_code in (400, 409)

    # 9. Bệnh nhân xem lại: bệnh án đã khóa, hóa đơn đã thanh toán, sinh hiệu (Cassandra)
    my_records = ApiClient.unwrap(pc.get(f"/api/records/patient/{uid}"))
    assert any(r["id"] == record_id and r["isLocked"] for r in my_records)
    my_bills = ApiClient.unwrap(pc.get(f"/api/billing/patient/{uid}"))
    assert any(b["id"] == bill["id"] and b["paymentStatus"] == "PAID" for b in my_bills)
    vitals = ApiClient.unwrap(pc.get(f"/api/records/patient/{uid}/vitals-history"))
    assert vitals and vitals[0]["vitals"]["bloodPressure"] == "142/88"

    # 10. Audit Log: bệnh án có vết LOCK, hóa đơn có vết thu tiền
    emr_log = ApiClient.unwrap(admin_client.get("/api/admin/audit-logs",
                                                params={"entityType": "EMR", "entityId": record_id}))
    assert any(e["actionType"] == "LOCK" for e in emr_log), emr_log
    bill_log = ApiClient.unwrap(admin_client.get("/api/admin/audit-logs",
                                                 params={"entityType": "BILL", "entityId": bill["id"]}))
    assert any(e["actionType"].startswith("PAY") for e in bill_log), bill_log


@pytest.mark.p1
def test_demo_checkin_rejects_cancelled_and_other_day_appointments(patient_a, receptionist_client):
    """Lễ tân chỉ check-in lịch hẹn hôm nay, chưa hủy."""
    uid = patient_a["user"]["id"]
    import random
    future = (dt.date.today() + dt.timedelta(days=random.randint(20, 300))).isoformat()
    h, m = random.randint(7, 16), random.randint(0, 59)
    date = future
    slot = f"{h:02d}:{m:02d} - {h + 1:02d}:{m:02d}"
    lock = patient_a["client"].post("/api/appointments/slot-locks", json={
        "doctorId": "usr-doc-04", "appointmentDate": date, "timeSlot": slot, "ownerId": uid,
    })
    assert lock.status_code == 200, lock.text
    apt = patient_a["client"].post("/api/appointments", json={
        "patientId": uid, "patientName": patient_a["user"]["fullName"], "phone": patient_a["payload"]["phone"],
        "department": "Khoa Tai Mũi Họng", "doctorId": "usr-doc-04", "doctorName": "TS.BS Phạm Đức Trí",
        "appointmentDate": future, "timeSlot": slot,
        "reasonForVisit": "Ù tai"})
    assert apt.status_code in (200, 201), apt.text
    apt_id = ApiClient.unwrap(apt)["id"]
    body = {"appointmentId": apt_id, "patientId": uid, "patientName": patient_a["user"]["fullName"],
            "phone": patient_a["payload"]["phone"], "roomName": "Phòng Tai Mũi Họng 104", "doctorId": "usr-doc-04"}
    assert receptionist_client.post("/api/reception/checkin", json=body).status_code == 400
    assert patient_a["client"].put(f"/api/appointments/{apt_id}/cancel", json={"reason": "Bận"}).status_code == 200
    assert receptionist_client.post("/api/reception/checkin", json=body).status_code == 400


@pytest.mark.p2
@pytest.mark.parametrize("slot", ["15:70 - 15:59", "24:00", "9:00 - 9:30", "sáng mai"])
def test_demo_invalid_time_slot_rejected(patient_a, slot):
    uid = patient_a["user"]["id"]
    r = patient_a["client"].post("/api/appointments", json={
        "patientId": uid, "patientName": patient_a["user"]["fullName"], "phone": patient_a["payload"]["phone"],
        "department": "Khoa Tim Mạch", "doctorId": DOCTOR_ID, "doctorName": DOCTOR_NAME,
        "appointmentDate": (dt.date.today() + dt.timedelta(days=40)).isoformat(), "timeSlot": slot,
        "reasonForVisit": "Kiểm tra khung giờ sai định dạng"})
    assert r.status_code == 400


@pytest.mark.p1
def test_demo_payment_rejected_when_stock_insufficient(admin_client, receptionist_client):
    """Thiếu thuốc trong kho -> không thu tiền, hóa đơn vẫn UNPAID, tồn kho không đổi."""
    los = _drug(admin_client, "LOS50")  # Cozaar: tồn kho rất thấp trong dữ liệu mẫu
    qty = los["stockQuantity"] + 5
    created = receptionist_client.post("/api/billing", json={
        "visitId": f"VISIT-TEST-{unique_suffix()}", "patientId": "p-001",
        "patientName": f"Kiểm thử thiếu kho {unique_suffix()}",
        "items": [{"type": "MEDICINE", "drugId": los["id"], "name": los["name"], "unit": los["unit"],
                   "quantity": qty, "unitPrice": float(los["salePrice"])}],
        "notes": "Kiểm thử thiếu tồn kho"})
    assert created.status_code in (200, 201), created.text
    bill = ApiClient.unwrap(created)
    r = receptionist_client.post(f"/api/billing/{bill['id']}/pay-cash", json={
        "paymentMethod": "CASH", "cashReceived": bill["totalAmount"] + 1000, "cashierName": "Nguyễn Thị Mai"})
    assert r.status_code == 400 and "Không đủ" in r.text, r.text
    after = ApiClient.unwrap(receptionist_client.get(f"/api/billing/{bill['id']}"))
    assert after["paymentStatus"] == "UNPAID" and after["stockDeducted"] is False
    assert _drug(admin_client, "LOS50")["stockQuantity"] == los["stockQuantity"]
    receptionist_client.delete(f"/api/billing/{bill['id']}")
