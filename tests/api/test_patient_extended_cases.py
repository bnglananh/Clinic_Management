"""Bổ sung các nhánh UC01–UC08 còn thiếu trong bộ testcase role Bệnh nhân."""
import datetime as dt
import random
import uuid

import pytest

from utils.api_client import ApiClient
from utils.slots import free_slot
from utils.data_factory import build_register_payload, future_date_str, unique_suffix


pytestmark = pytest.mark.api


def _register(anon_client, **overrides):
    payload = build_register_payload(**overrides)
    response = anon_client.post("/api/auth/register", json=payload)
    assert response.status_code == 201, response.text
    data = ApiClient.unwrap(response)
    return payload, data, anon_client.with_token(data["accessToken"])


def _redis_value(db_verifier):
    redis = db_verifier.get_redis()
    assert redis is not None, "Redis phải hoạt động để chạy kiểm thử OTP/slot"
    return redis


@pytest.mark.p1
@pytest.mark.uc01
def test_tc_uc01_003_login_by_identity_card(anon_client):
    """Đăng nhập bằng CCCD theo TC-UC01-003."""
    payload, _, _ = _register(anon_client)
    response = anon_client.post("/api/auth/login", json={
        "username": payload["identityCardNumber"], "password": payload["password"]
    })
    assert response.status_code == 200, response.text
    assert ApiClient.unwrap(response).get("accessToken")


@pytest.mark.p1
@pytest.mark.uc01
def test_tc_uc01_009_duplicate_identity_card_rejected(anon_client):
    """Không tạo được hai hồ sơ có cùng CCCD."""
    payload, _, _ = _register(anon_client)
    duplicate = build_register_payload(cccd=payload["identityCardNumber"])
    response = anon_client.post("/api/auth/register", json=duplicate)
    assert response.status_code in (400, 409)


@pytest.mark.p1
@pytest.mark.uc01
def test_tc_uc01_015_019_020_invalid_registration_fields(anon_client):
    """Định dạng CCCD/email và ngày sinh tương lai phải bị validate phía backend."""
    cases = [
        ("identityCardNumber", "12ABC"),
        ("email", "not-an-email"),
        ("dateOfBirth", (dt.date.today() + dt.timedelta(days=1)).isoformat()),
    ]
    for field, value in cases:
        payload = build_register_payload()
        payload[field] = value
        response = anon_client.post("/api/auth/register", json=payload)
        assert response.status_code == 400, f"{field}={value!r}: {response.status_code} {response.text}"


@pytest.mark.p1
@pytest.mark.uc01
def test_tc_uc01_021_seven_character_password_rejected(anon_client):
    """Mật khẩu 7 ký tự bị từ chối theo testcase boundary."""
    weak = build_register_payload(password="Abc1234")  # 7 ký tự
    response = anon_client.post("/api/auth/register", json=weak)
    assert response.status_code == 400, f"Mật khẩu 7 ký tự được chấp nhận: {response.text}"


@pytest.mark.p1
@pytest.mark.uc01
def test_tc_uc01_017_021_eight_character_password_accepted(anon_client):
    """Mật khẩu đủ 8 ký tự và bốn nhóm ký tự được chấp nhận."""
    valid = build_register_payload(password="Abc@1234")
    response = anon_client.post("/api/auth/register", json=valid)
    assert response.status_code == 201, response.text


@pytest.mark.p1
@pytest.mark.uc01
def test_tc_uc01_017_password_without_all_character_groups_rejected(anon_client):
    """Mật khẩu thiếu ký tự đặc biệt bị từ chối theo quy tắc 4 nhóm ký tự."""
    weak = build_register_payload(password="Abc12345")
    response = anon_client.post("/api/auth/register", json=weak)
    assert response.status_code == 400, f"Mật khẩu thiếu ký tự đặc biệt được chấp nhận: {response.text}"


@pytest.mark.p1
@pytest.mark.uc01
def test_tc_uc01_011_022_wrong_otp_three_times_lock_and_delete(anon_client, db_verifier):
    """OTP sai đủ ba lần phải bị xóa/khóa, OTP đúng sau đó không còn dùng được."""
    payload, _, _ = _register(anon_client)
    redis = _redis_value(db_verifier)
    key = f"otp:reset:{payload['email'].lower()}"
    requested = anon_client.post("/api/auth/forgot-password", json={"email": payload["email"]})
    assert requested.status_code == 200, requested.text
    otp = redis.hget(key, "code")
    assert otp and len(otp) == 6

    wrong_codes = [f"{n:06d}" for n in range(10) if f"{n:06d}" != otp][:3]
    first = anon_client.post("/api/auth/verify-otp", json={"email": payload["email"], "otp": wrong_codes[0]})
    second = anon_client.post("/api/auth/verify-otp", json={"email": payload["email"], "otp": wrong_codes[1]})
    third = anon_client.post("/api/auth/verify-otp", json={"email": payload["email"], "otp": wrong_codes[2]})
    assert first.status_code in (400, 401) and second.status_code in (400, 401)
    assert third.status_code in (400, 401)
    was_deleted_after_three = redis.exists(key) == 0
    if not was_deleted_after_three:
        redis.delete(key)
    assert was_deleted_after_three, "OTP vẫn chưa bị khóa/xóa sau 3 lần sai"
    blocked = anon_client.post("/api/auth/verify-otp", json={"email": payload["email"], "otp": otp})
    assert blocked.status_code in (400, 401)


@pytest.mark.p1
@pytest.mark.uc01
def test_tc_uc01_012_otp_expiry(anon_client, db_verifier):
    """OTP đã hết TTL phải bị từ chối."""
    payload, _, _ = _register(anon_client)
    redis = db_verifier.get_redis()
    assert redis is not None
    key = f"otp:reset:{payload['email'].lower()}"
    requested = anon_client.post("/api/auth/forgot-password", json={"email": payload["email"]})
    assert requested.status_code == 200, requested.text
    redis.expire(key, 1)
    import time
    time.sleep(1.2)
    response = anon_client.post("/api/auth/verify-otp", json={"email": payload["email"], "otp": "123456"})
    assert response.status_code in (400, 401)
    assert redis.exists(key) == 0


@pytest.mark.p1
@pytest.mark.uc01
def test_tc_uc01_004_014_042_otp_reset_password_roundtrip(anon_client, db_verifier):
    """OTP đúng đặt lại mật khẩu; mật khẩu cũ và OTP đã dùng đều mất hiệu lực."""
    payload, _, _ = _register(anon_client)
    redis = db_verifier.get_redis()
    assert redis is not None
    requested = anon_client.post("/api/auth/forgot-password", json={"email": payload["email"]})
    assert requested.status_code == 200, requested.text
    otp = redis.hget(f"otp:reset:{payload['email'].lower()}", "code")
    assert otp

    # API reset tự xác minh OTP trong cùng request, nên không cần gọi verify trước.
    response = anon_client.post("/api/auth/reset-password", json={
        "email": payload["email"], "otp": otp,
        "newPassword": "New@Pass123", "confirmPassword": "New@Pass123",
    })
    assert response.status_code == 200, response.text
    old_login = anon_client.post("/api/auth/login", json={"username": payload["phone"], "password": payload["password"]})
    new_login = anon_client.post("/api/auth/login", json={"username": payload["phone"], "password": "New@Pass123"})
    assert old_login.status_code in (400, 401)
    assert new_login.status_code == 200
    reused = anon_client.post("/api/auth/verify-otp", json={"email": payload["email"], "otp": otp})
    assert reused.status_code in (400, 401)


@pytest.mark.p2
@pytest.mark.uc01
def test_tc_uc01_013_unknown_account_forgot_password_response(anon_client):
    """Yêu cầu quên mật khẩu cho định danh lạ không nên tiết lộ tài khoản có tồn tại không."""
    response = anon_client.post("/api/auth/forgot-password", json={"email": f"missing-{unique_suffix()}@test.local"})
    assert response.status_code == 200, f"Endpoint tiết lộ tài khoản không tồn tại: {response.status_code} {response.text}"


@pytest.mark.p1
@pytest.mark.uc02
def test_tc_uc02_002_010_booking_doctors_slots_and_no_schedule(anon_client):
    """TC-UC02-002 & TC-UC02-010: Danh sách bác sĩ/slot hoạt động, bác sĩ không có ca trả danh sách rỗng."""
    doctors_response = anon_client.get("/api/appointments/doctors")
    assert doctors_response.status_code == 200
    doctors = ApiClient.unwrap(doctors_response)
    assert doctors
    doctor_id = doctors[0].get("id") or doctors[0].get("doctorId")
    assert doctor_id

    slots = anon_client.get("/api/appointments/slots", params={
        "doctorId": doctor_id, "date": future_date_str(30),
    })
    assert slots.status_code == 200, slots.text
    assert isinstance(ApiClient.unwrap(slots), list)

    no_schedule = anon_client.get("/api/appointments/slots", params={
        "doctorId": "doctor-id-does-not-exist", "date": future_date_str(30),
    })
    assert no_schedule.status_code in (200, 404)
    if no_schedule.status_code == 200:
        assert ApiClient.unwrap(no_schedule) == []


@pytest.mark.p1
@pytest.mark.uc02
def test_tc_uc02_012_confirm_booking_without_slot_lock_rejected(patient_a):
    """Không thể xác nhận lịch nếu bệnh nhân chưa giữ slot."""
    uid = patient_a["user"]["id"]
    date = future_date_str(random.randint(90, 365))
    slot = free_slot(None, "usr-doc-01", date)  # khung hợp lệ: chỉ thiếu bước giữ chỗ
    response = patient_a["client"].post("/api/appointments", json={
        "patientId": uid, "patientName": patient_a["user"]["fullName"],
        "phone": patient_a["payload"]["phone"], "department": "Khoa Tim Mạch",
        "doctorId": "usr-doc-01", "doctorName": "TS.BS Trần Minh Hoàng",
        "appointmentDate": date, "timeSlot": slot,
        "reasonForVisit": f"Không có slot lock {unique_suffix()}",
    })
    created_id = ApiClient.unwrap(response).get("id") if response.status_code in (200, 201) else None
    if created_id:
        patient_a["client"].put(f"/api/appointments/{created_id}/cancel", json={"reason": "Test cleanup"})
    assert response.status_code in (400, 409), f"Đặt lịch không lock vẫn được chấp nhận: {response.status_code} {response.text}"
    assert "giữ chỗ" in response.text, response.text


@pytest.mark.p1
@pytest.mark.authorize
@pytest.mark.uc03
def test_tc_uc03_015_appointment_list_and_detail_idor(patient_a, patient_b):
    """Không được đọc danh sách/lịch hẹn của bệnh nhân khác bằng patientId hoặc appointmentId."""
    uid_b = patient_b["user"]["id"]
    date = future_date_str(random.randint(40, 250))
    slot = free_slot(None, "usr-doc-01", date)
    lock = {"doctorId": "usr-doc-01", "appointmentDate": date, "timeSlot": slot, "ownerId": uid_b}
    locked = patient_b["client"].post("/api/appointments/slot-locks", json=lock)
    assert locked.status_code == 200, locked.text
    created = patient_b["client"].post("/api/appointments", json={
        "patientId": uid_b, "patientName": patient_b["user"]["fullName"],
        "phone": patient_b["payload"]["phone"], "department": "Khoa Tim Mạch",
        "doctorId": "usr-doc-01", "doctorName": "TS.BS Trần Minh Hoàng",
        "appointmentDate": date, "timeSlot": slot, "reasonForVisit": "Test appointment IDOR",
    })
    patient_b["client"].post("/api/appointments/slot-locks/release", json=lock)
    assert created.status_code in (200, 201), created.text
    appointment = ApiClient.unwrap(created)

    by_patient = patient_a["client"].get("/api/appointments", params={"patientId": uid_b})
    by_id = patient_a["client"].get(f"/api/appointments/{appointment['id']}")
    violations = []
    if by_patient.status_code == 200 and any(x.get("id") == appointment["id"] for x in ApiClient.unwrap(by_patient)):
        violations.append("patientId query trả lịch hẹn của B cho A")
    if by_id.status_code == 200:
        violations.append("appointmentId trả chi tiết lịch hẹn của B cho A")
    patient_b["client"].put(
        f"/api/appointments/{appointment['id']}/cancel", json={"reason": "Test cleanup"}
    )
    assert not violations, "; ".join(violations)


@pytest.mark.p1
@pytest.mark.authorize
@pytest.mark.uc04
def test_tc_uc04_010_013_patient_cannot_track_other_patient_ticket(patient_a, patient_b, receptionist_client):
    """Ticket của bệnh nhân B không được tra cứu qua token của A."""
    created = receptionist_client.post("/api/reception/checkin", json={
        "patientId": patient_b["user"]["id"],
        "patientName": patient_b["user"]["fullName"],
        "phone": patient_b["payload"]["phone"],
        "roomName": "Phòng Khám Nội 101", "doctorId": "usr-doc-01",
    })
    assert created.status_code in (200, 201), created.text
    ticket = ApiClient.unwrap(created)
    response = patient_a["client"].get(f"/api/queue/patient/{patient_b['user']['id']}/active")
    assert response.status_code in (403, 404)
    if ticket.get("ticketNumber"):
        by_number = patient_a["client"].get(f"/api/queue/ticket/{ticket['ticketNumber']}/track")
        assert by_number.status_code in (403, 404)


@pytest.mark.p1
@pytest.mark.authorize
@pytest.mark.uc06
def test_tc_uc06_010_history_idor_and_limit_validation(
    patient_a, patient_b, receptionist_client, doctor_client
):
    """Chặn đọc sinh hiệu/EMR người khác; limit âm không gây lỗi 500."""
    uid_b = patient_b["user"]["id"]
    ticket_response = receptionist_client.post("/api/reception/checkin", json={
        "patientId": uid_b, "patientName": patient_b["user"]["fullName"],
        "phone": patient_b["payload"]["phone"], "roomName": "Phòng Khám Nội 101",
        "doctorId": "usr-doc-01", "doctorName": "TS.BS Trần Minh Hoàng",
    })
    assert ticket_response.status_code in (200, 201), ticket_response.text
    ticket = ApiClient.unwrap(ticket_response)
    marker = f"177/{random.randint(90, 99)}"
    record_response = doctor_client.post("/api/records", json={
        "visitId": ticket["id"], "patientId": uid_b,
        "department": "Khoa Tim Mạch", "doctorName": "TS.BS Trần Minh Hoàng",
        "roomName": "Phòng Khám Nội 101", "chiefComplaint": "Kiểm thử phân quyền hồ sơ",
        "vitals": {"bloodPressure": marker, "heartRate": 111, "temperature": 36.8,
                   "weight": 70, "height": 170, "spo2": 98},
        "diagnoses": [], "serviceOrders": [], "prescriptions": [],
    })
    assert record_response.status_code in (200, 201), record_response.text
    record = ApiClient.unwrap(record_response)

    own_records = ApiClient.unwrap(patient_b["client"].get(f"/api/records/patient/{uid_b}"))
    assert any(item["id"] == record["id"] for item in own_records)
    own_vitals = ApiClient.unwrap(patient_b["client"].get(
        f"/api/records/patient/{uid_b}/vitals-history", params={"limit": 10}
    ))
    assert any(point.get("vitals", {}).get("bloodPressure") == marker for point in own_vitals)

    idor = patient_a["client"].get(f"/api/records/patient/{uid_b}/vitals-history", params={"limit": 10})
    detail_idor = patient_a["client"].get(f"/api/records/{record['id']}")
    violations = []
    if idor.status_code not in (403, 404):
        exposed = ApiClient.unwrap(idor) if idor.ok else idor.text
        violations.append(f"vitals-history status={idor.status_code}, contains_B_data={marker in str(exposed)}")
    if detail_idor.status_code not in (403, 404):
        violations.append(f"record detail status={detail_idor.status_code}")
    assert not violations, "; ".join(violations)
    own = patient_a["client"].get(
        f"/api/records/patient/{patient_a['user']['id']}/vitals-history", params={"limit": -1}
    )
    assert own.status_code < 500


@pytest.mark.p1
@pytest.mark.authorize
@pytest.mark.uc07
def test_tc_uc07_011_direct_bill_idor(patient_a, patient_b, receptionist_client):
    """Tra cứu trực tiếp theo billId cũng phải chặn bệnh nhân khác."""
    created = receptionist_client.post("/api/billing", json={
        "visitId": f"IDOR-BILL-{unique_suffix()}",
        "patientId": patient_b["user"]["id"],
        "patientName": patient_b["user"]["fullName"],
        "items": [{"type": "CONSULTATION", "name": "Khám kiểm thử IDOR",
                   "unit": "lượt", "quantity": 1, "unitPrice": 1000}],
        "discountAmount": 0,
    })
    assert created.status_code in (200, 201), created.text
    bill = ApiClient.unwrap(created)
    response = patient_a["client"].get(f"/api/billing/{bill['id']}")
    by_code = patient_a["client"].get(f"/api/billing/code/{bill['billCode']}")
    qr = patient_a["client"].post(f"/api/billing/{bill['id']}/vietqr", json={})
    receptionist_client.delete(f"/api/billing/{bill['id']}", params={"reason": "Test cleanup"})
    assert response.status_code in (403, 404)
    assert by_code.status_code in (403, 404)
    assert qr.status_code in (403, 404)


@pytest.mark.p1
@pytest.mark.uc07
def test_tc_uc07_003_007_vietqr_amount_from_bill_and_paid_rejected(patient_a, receptionist_client):
    """QR dùng số tiền hóa đơn phía server và không tạo QR cho hóa đơn đã PAID."""
    created = receptionist_client.post("/api/billing", json={
        "visitId": f"QR-AMOUNT-{unique_suffix()}",
        "patientId": patient_a["user"]["id"],
        "patientName": patient_a["user"]["fullName"],
        "items": [{"type": "CONSULTATION", "name": "Khám kiểm thử QR",
                   "unit": "lượt", "quantity": 1, "unitPrice": 125000}],
        "discountAmount": 0,
    })
    assert created.status_code in (200, 201), created.text
    bill = ApiClient.unwrap(created)
    qr = patient_a["client"].post(f"/api/billing/{bill['id']}/vietqr", json={"amount": 1})
    assert qr.status_code == 200, qr.text
    qr_data = ApiClient.unwrap(qr)
    assert qr_data["amount"] == bill["totalAmount"] == 125000

    paid = receptionist_client.post(f"/api/billing/{bill['id']}/pay-cash", json={
        "paymentMethod": "CASH", "cashReceived": 125000, "cashierName": "Test cashier",
    })
    assert paid.status_code == 200, paid.text
    qr_paid = patient_a["client"].post(f"/api/billing/{bill['id']}/vietqr", json={})
    assert qr_paid.status_code in (400, 409)


@pytest.mark.p1
@pytest.mark.uc07
def test_tc_uc07_016_patient_vietqr_confirmed_by_cashier(patient_a, receptionist_client):
    """Bệnh nhân yêu cầu QR; chỉ lễ tân xác nhận, sau đó bệnh nhân thấy hóa đơn PAID."""
    created = receptionist_client.post("/api/billing", json={
        "visitId": f"QR-FLOW-{unique_suffix()}",
        "patientId": patient_a["user"]["id"],
        "patientName": patient_a["user"]["fullName"],
        "items": [{"type": "CONSULTATION", "name": "Khám luồng VietQR",
                   "unit": "lượt", "quantity": 1, "unitPrice": 2500}],
        "discountAmount": 0,
    })
    assert created.status_code in (200, 201), created.text
    bill = ApiClient.unwrap(created)
    qr = patient_a["client"].post(f"/api/billing/{bill['id']}/vietqr", json={})
    assert qr.status_code == 200, qr.text
    qr_data = ApiClient.unwrap(qr)
    assert qr_data["amount"] == 2500 and qr_data.get("qrImageUrl")

    forbidden = patient_a["client"].post(f"/api/billing/{bill['id']}/vietqr/confirm", json={
        "cashierName": "patient-self",
    })
    assert forbidden.status_code == 403
    confirmed = receptionist_client.post(f"/api/billing/{bill['id']}/vietqr/confirm", json={
        "cashierName": "letan-test", "vietQrReference": f"TEST-{unique_suffix()}",
    })
    assert confirmed.status_code == 200, confirmed.text
    paid = ApiClient.unwrap(confirmed)
    assert paid["paymentStatus"] == "PAID" and paid["paymentMethod"] == "VIETQR"
    mine = ApiClient.unwrap(patient_a["client"].get(
        f"/api/billing/patient/{patient_a['user']['id']}"
    ))
    assert next(item for item in mine if item["id"] == bill["id"])["paymentStatus"] == "PAID"


@pytest.mark.p1
@pytest.mark.authorize
@pytest.mark.uc08
def test_tc_uc08_011_notification_idor_and_missing_id(patient_a, patient_b, admin_client):
    """Không xem/đánh dấu thông báo người khác; ID không tồn tại trả 404."""
    created = admin_client.post("/api/notifications", json={
        "userId": patient_b["user"]["id"], "title": "Test IDOR",
        "content": f"notification-{unique_suffix()}", "type": "BILLING",
    })
    assert created.status_code in (200, 201), created.text
    notification = ApiClient.unwrap(created)
    uid_b = patient_b["user"]["id"]
    listed = patient_a["client"].get("/api/notifications", params={"userId": uid_b})
    assert listed.status_code in (403, 404)
    marked = patient_a["client"].patch(
        f"/api/notifications/{notification['id']}/read", params={"userId": uid_b}
    )
    assert marked.status_code in (403, 404)
    missing = patient_a["client"].patch("/api/notifications/no-such-notification/read")
    assert missing.status_code == 404


@pytest.mark.p2
@pytest.mark.uc08
def test_tc_uc08_003_006_mark_one_notification_read_is_idempotent(patient_a, admin_client):
    """Đánh dấu từng thông báo đã đọc hai lần không làm unread count âm/tăng."""
    created = admin_client.post("/api/notifications", json={
        "userId": patient_a["user"]["id"], "title": "Test mark read",
        "content": f"notification-{unique_suffix()}", "type": "QUEUE",
    })
    assert created.status_code in (200, 201), created.text
    notification = ApiClient.unwrap(created)
    params = {"userId": patient_a["user"]["id"]}
    before = ApiClient.unwrap(patient_a["client"].get("/api/notifications/unread-count", params=params))["unreadCount"]
    first = patient_a["client"].patch(f"/api/notifications/{notification['id']}/read", params=params)
    assert first.status_code == 200, first.text
    after_first = ApiClient.unwrap(patient_a["client"].get("/api/notifications/unread-count", params=params))["unreadCount"]
    second = patient_a["client"].patch(f"/api/notifications/{notification['id']}/read", params=params)
    assert second.status_code in (200, 204)
    after_second = ApiClient.unwrap(patient_a["client"].get("/api/notifications/unread-count", params=params))["unreadCount"]
    assert after_first <= before and after_second == after_first
