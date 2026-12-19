"""
Kiểm thử hồi quy trước buổi demo: các tính năng mới (bảng gọi số sảnh chờ, lịch sử bệnh án bác sĩ,
quản trị tài khoản bệnh nhân, số liệu Dashboard thật), chặn IDOR hồ sơ / thông báo,
và các giá trị biên (đăng ký, đặt lịch, BR-29, BR-30).
"""
import datetime as dt

import pytest
from utils.api_client import ApiClient
from utils.slots import cardio_slot_today, free_slot
from utils.data_factory import build_register_payload, future_date_str, unique_suffix


def _register(anon_client, **kw):
    payload = build_register_payload(**kw)
    resp = anon_client.post("/api/auth/register", json=payload)
    return payload, resp


def _login(anon_client, username, password):
    return anon_client.post("/api/auth/login", json={"username": username, "password": password})


# --------------------------------------------------------------------------------------------
# Bảng gọi số sảnh chờ (công khai) – không lộ thông tin cá nhân
# --------------------------------------------------------------------------------------------
@pytest.mark.p1
@pytest.mark.security
def test_demo_lobby_board_public_and_anonymized(anon_client):
    resp = anon_client.get("/api/queue/board")
    assert resp.status_code == 200
    board = ApiClient.unwrap(resp)
    assert isinstance(board, list)
    raw = resp.text
    for room in board:
        assert {"roomName", "currentTicket", "waiting"} <= room.keys()
        for t in room["waiting"]:
            assert set(t.keys()) == {"ticketNumber", "patientCodeHidden", "estimatedTime", "priority", "status"}
            assert t["patientCodeHidden"].startswith("BN-***")
    # Không có họ tên / SĐT / mã bệnh nhân đầy đủ trong phản hồi công khai
    for forbidden in ("patientName", "phone", "patientId", "\"patientCode\""):
        assert forbidden not in raw


@pytest.mark.p1
@pytest.mark.security
def test_demo_full_queue_still_requires_staff(anon_client, patient_a):
    assert anon_client.get("/api/queue").status_code in (401, 403)
    assert patient_a["client"].get("/api/queue").status_code == 403


# --------------------------------------------------------------------------------------------
# Lịch sử bệnh án của bác sĩ đang đăng nhập
# --------------------------------------------------------------------------------------------
@pytest.mark.p1
def test_demo_doctor_history_only_own_locked_records(doctor_client, anon_client):
    resp = doctor_client.get("/api/records/doctor/me")
    assert resp.status_code == 200
    records = ApiClient.unwrap(resp)
    for r in records:
        assert r["isLocked"] is True
        assert "Trần Minh Hoàng" in (r.get("doctorName") or "")
    dates = [r.get("visitDate") or "" for r in records]
    assert dates == sorted(dates, reverse=True)
    # Bác sĩ khác thấy danh sách khác (không lẫn bệnh án của bacsi)
    other = ApiClient.unwrap(_login(anon_client, "hung.le", "123456"))
    other_records = ApiClient.unwrap(
        anon_client.with_token(other["accessToken"]).get("/api/records/doctor/me"))
    assert all("Trần Minh Hoàng" not in (r.get("doctorName") or "") for r in other_records)


@pytest.mark.p2
@pytest.mark.security
def test_demo_doctor_history_requires_login(anon_client):
    assert anon_client.get("/api/records/doctor/me").status_code in (401, 403)


# --------------------------------------------------------------------------------------------
# Quản trị viên khóa / mở khóa và cấp lại mật khẩu tài khoản bệnh nhân
# --------------------------------------------------------------------------------------------
@pytest.mark.p1
def test_demo_admin_lock_unlock_patient_account(admin_client, anon_client):
    payload, resp = _register(anon_client)
    assert resp.status_code == 201
    pid = ApiClient.unwrap(resp)["user"]["id"]

    r = admin_client.patch(f"/api/admin/patients/{pid}/toggle-status")
    assert r.status_code == 200 and ApiClient.unwrap(r)["status"] == "LOCKED"
    locked_login = _login(anon_client, payload["phone"], payload["password"])
    assert locked_login.status_code == 400
    assert "khóa" in locked_login.text

    r = admin_client.patch(f"/api/admin/patients/{pid}/toggle-status")
    assert ApiClient.unwrap(r)["status"] == "ACTIVE"
    assert _login(anon_client, payload["phone"], payload["password"]).status_code == 200


@pytest.mark.p1
def test_demo_admin_reset_patient_password(admin_client, anon_client):
    payload, resp = _register(anon_client)
    pid = ApiClient.unwrap(resp)["user"]["id"]
    r = admin_client.post(f"/api/admin/patients/{pid}/reset-password")
    assert r.status_code == 200
    temp = ApiClient.unwrap(r)["temporaryPassword"]
    assert temp.startswith("SmartClinic@") and len(temp) == len("SmartClinic@") + 4
    assert _login(anon_client, payload["phone"], payload["password"]).status_code == 400
    assert _login(anon_client, payload["phone"], temp).status_code == 200


@pytest.mark.p1
@pytest.mark.authorize
def test_demo_patient_account_admin_api_rbac(receptionist_client, doctor_client, patient_a, anon_client):
    pid = patient_a["user"]["id"]
    for c in (receptionist_client, doctor_client, patient_a["client"]):
        assert c.patch(f"/api/admin/patients/{pid}/toggle-status").status_code == 403
        assert c.post(f"/api/admin/patients/{pid}/reset-password").status_code == 403
    assert anon_client.patch(f"/api/admin/patients/{pid}/toggle-status").status_code in (401, 403)


@pytest.mark.p2
def test_demo_admin_patient_unknown_id(admin_client):
    assert admin_client.patch("/api/admin/patients/khong-ton-tai/toggle-status").status_code == 404


# --------------------------------------------------------------------------------------------
# IDOR hồ sơ cá nhân & thông báo
# --------------------------------------------------------------------------------------------
@pytest.mark.p1
@pytest.mark.security
def test_demo_profile_idor_blocked(patient_a):
    c = patient_a["client"]
    own = c.get("/api/profile")
    assert own.status_code == 200
    assert ApiClient.unwrap(own)["id"] == patient_a["user"]["id"]
    assert c.get("/api/profile", params={"userId": "usr-pat-01"}).status_code == 403
    assert c.get("/api/profile/usr-pat-01").status_code == 403


@pytest.mark.p1
@pytest.mark.security
def test_demo_notifications_idor_blocked(patient_a):
    c = patient_a["client"]
    assert c.get("/api/notifications", params={"userId": patient_a["user"]["id"]}).status_code == 200
    assert c.get("/api/notifications", params={"userId": "usr-pat-01"}).status_code == 403


# --------------------------------------------------------------------------------------------
# Dashboard quản trị tính từ dữ liệu thật
# --------------------------------------------------------------------------------------------
@pytest.mark.p1
def test_demo_dashboard_matches_queue_today(admin_client, receptionist_client):
    stats = ApiClient.unwrap(admin_client.get("/api/reports/dashboard"))
    today = dt.date.today().isoformat()
    tickets = ApiClient.unwrap(receptionist_client.get("/api/queue", params={"date": today}))
    assert stats["visitsToday"] == len(tickets)
    assert stats["visitsWaiting"] == sum(t["status"] == "WAITING" for t in tickets)
    assert stats["visitsCompleted"] == sum(t["status"] == "COMPLETED" for t in tickets)
    assert stats["revenueToday"] <= stats["revenueTotal"]
    assert stats["criticalStockCount"] <= stats["lowStockCount"]
    depts = stats["departments"]
    if any(d["revenue"] > 0 for d in depts):
        assert abs(sum(d["percentage"] for d in depts) - 100) < 0.5
    assert receptionist_client.get("/api/reports/dashboard").status_code == 403


# --------------------------------------------------------------------------------------------
# Giá trị biên khi đăng ký tài khoản bệnh nhân
# --------------------------------------------------------------------------------------------
@pytest.mark.p1
@pytest.mark.parametrize("password,expected", [("12345", 400), ("123456", 400), ("Abc@1234", 201)])
def test_demo_register_password_min_length_boundary(anon_client, password, expected):
    _, resp = _register(anon_client, password=password)
    assert resp.status_code == expected


@pytest.mark.p1
@pytest.mark.parametrize("phone", ["091234567", "09123456789", "1912345678", "09123abcde"])
def test_demo_register_phone_boundary_rejected(anon_client, phone):
    _, resp = _register(anon_client, phone=phone)
    assert resp.status_code == 400


@pytest.mark.p2
def test_demo_register_invalid_email_rejected(anon_client):
    _, resp = _register(anon_client, email="khong-phai-email")
    assert resp.status_code == 400


@pytest.mark.p2
def test_demo_register_future_birth_date_rejected(anon_client):
    payload = build_register_payload()
    payload["dateOfBirth"] = future_date_str(30)
    assert anon_client.post("/api/auth/register", json=payload).status_code == 400


@pytest.mark.p2
@pytest.mark.parametrize("cccd", ["12345678901", "1234567890123", "0790950abcde"])
def test_demo_register_cccd_format_rejected(anon_client, cccd):
    _, resp = _register(anon_client, cccd=cccd)
    assert resp.status_code == 400


# --------------------------------------------------------------------------------------------
# BR-30: khóa tạm sau 5 lần đăng nhập sai
# --------------------------------------------------------------------------------------------
@pytest.mark.p1
@pytest.mark.security
def test_demo_br30_lock_after_five_failures(anon_client, admin_client):
    payload, resp = _register(anon_client)
    pid = ApiClient.unwrap(resp)["user"]["id"]
    for _ in range(4):
        r = _login(anon_client, payload["phone"], "SaiMatKhau!")
        assert r.status_code == 400 and "15 phút" not in r.text
    fifth = _login(anon_client, payload["phone"], "SaiMatKhau!")
    assert "15 phút" in fifth.text
    # Mật khẩu đúng vẫn bị từ chối khi đang khóa tạm
    assert _login(anon_client, payload["phone"], payload["password"]).status_code == 400
    # Quản trị khóa rồi mở khóa -> xóa bộ đếm, đăng nhập lại được
    admin_client.patch(f"/api/admin/patients/{pid}/toggle-status")
    admin_client.patch(f"/api/admin/patients/{pid}/toggle-status")
    assert _login(anon_client, payload["phone"], payload["password"]).status_code == 200


# --------------------------------------------------------------------------------------------
# BR-29: bệnh nhân không tự hủy / dời lịch khi còn dưới 2 giờ
# --------------------------------------------------------------------------------------------
@pytest.mark.p1
def test_demo_br29_cancel_within_two_hours_rejected(patient_a, receptionist_client):
    now = dt.datetime.now()
    uid = patient_a["user"]["id"]
    # Khung giờ hôm nay bắt đầu trong vòng 2 giờ tới (trong ca trực thật của bác sĩ Tim mạch)
    picked = cardio_slot_today(patient_a["client"], now + dt.timedelta(minutes=5), now + dt.timedelta(minutes=110))
    if picked is None:
        pytest.skip("Không có khung giờ trống nào bắt đầu trong 2 giờ tới (ngoài giờ trực)")
    doctor_id, doctor_name, _, slot = picked
    lock = patient_a["client"].post("/api/appointments/slot-locks", json={
        "doctorId": doctor_id, "appointmentDate": now.date().isoformat(), "timeSlot": slot, "ownerId": uid,
    })
    assert lock.status_code == 200, lock.text
    res = patient_a["client"].post("/api/appointments", json={
        "patientId": uid,
        "patientName": patient_a["user"]["fullName"],
        "phone": patient_a["payload"]["phone"],
        "department": "Khoa Tim Mạch",
        "doctorId": doctor_id,
        "doctorName": doctor_name,
        "appointmentDate": now.date().isoformat(),
        "timeSlot": slot,
        "reasonForVisit": f"Ho khan kéo dài {unique_suffix()}",
    })
    assert res.status_code in (200, 201), res.text
    appt_id = ApiClient.unwrap(res)["id"]
    r = patient_a["client"].put(f"/api/appointments/{appt_id}/cancel", json={"reason": "Bận"})
    assert r.status_code == 400
    r = patient_a["client"].put(f"/api/appointments/{appt_id}/reschedule",
                                json={"newAppointmentDate": future_date_str(5), "newTimeSlot": "09:00 - 09:30"})
    assert r.status_code == 400
    # Lễ tân không bị giới hạn 2 giờ
    r = receptionist_client.put(f"/api/appointments/{appt_id}/cancel", json={"reason": "Bệnh nhân gọi điện hủy"})
    assert r.status_code == 200


# --------------------------------------------------------------------------------------------
# Không đặt / dời lịch vào khung giờ đã qua
# --------------------------------------------------------------------------------------------
@pytest.mark.p1
def test_demo_booking_past_time_today_rejected(patient_a):
    now = dt.datetime.now()
    past = now - dt.timedelta(minutes=30)
    if past.date() != now.date():
        pytest.skip("Vừa qua nửa đêm")
    uid = patient_a["user"]["id"]
    r = patient_a["client"].post("/api/appointments", json={
        "patientId": uid, "patientName": patient_a["user"]["fullName"], "phone": patient_a["payload"]["phone"],
        "department": "Khoa Tim Mạch", "doctorId": "usr-doc-01", "doctorName": "TS.BS Trần Minh Hoàng",
        "appointmentDate": now.date().isoformat(),
        "timeSlot": f"{past:%H:%M} - {past + dt.timedelta(minutes=20):%H:%M}",
        "reasonForVisit": "Đặt vào giờ đã qua"})
    assert r.status_code == 400 and "đã qua" in r.text


@pytest.mark.p1
def test_demo_reschedule_to_past_date_rejected(patient_a):
    import random
    uid = patient_a["user"]["id"]
    appt_date = future_date_str(random.randint(20, 300))
    slot = free_slot(None, "usr-doc-03", appt_date)
    lock = patient_a["client"].post("/api/appointments/slot-locks", json={
        "doctorId": "usr-doc-03", "appointmentDate": appt_date, "timeSlot": slot, "ownerId": uid,
    })
    assert lock.status_code == 200, lock.text
    r = patient_a["client"].post("/api/appointments", json={
        "patientId": uid, "patientName": patient_a["user"]["fullName"], "phone": patient_a["payload"]["phone"],
        "department": "Khoa Tiêu Hóa", "doctorId": "usr-doc-03", "doctorName": "BS.CKI Lê Quốc Hưng",
        "appointmentDate": appt_date, "timeSlot": slot,
        "reasonForVisit": "Đau thượng vị"})
    assert r.status_code in (200, 201), r.text
    appt_id = ApiClient.unwrap(r)["id"]
    past_day = (dt.date.today() - dt.timedelta(days=3)).isoformat()
    rr = patient_a["client"].put(f"/api/appointments/{appt_id}/reschedule",
                                 json={"newAppointmentDate": past_day, "newTimeSlot": "09:00 - 09:30"})
    assert rr.status_code == 400
    patient_a["client"].put(f"/api/appointments/{appt_id}/cancel", json={"reason": "Dọn dữ liệu kiểm thử"})
