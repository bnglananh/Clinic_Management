"""
Phân quyền cho các API thêm ở PR #17, #18 (nhắc tái khám, danh sách chỉ định cận lâm sàng).

Các API này trả họ tên bệnh nhân khác nên chỉ nhân viên được gọi:
- /api/notifications/follow-up-due, /api/notifications/send-follow-up-reminders: chỉ ADMIN
- GET /api/records/clinical-orders: chỉ DOCTOR, ADMIN
"""
import pytest

FOLLOW_UP_DUE = "/api/notifications/follow-up-due"
SEND_REMINDERS = "/api/notifications/send-follow-up-reminders"
CLINICAL_ORDERS = "/api/records/clinical-orders"

pytestmark = [pytest.mark.api, pytest.mark.authorize]


# ---------------- Nhắc tái khám (UC08) ----------------

@pytest.mark.uc08
def test_patient_cannot_list_follow_up_due(patient_a):
    resp = patient_a["client"].get(FOLLOW_UP_DUE)
    assert resp.status_code == 403, resp.text


@pytest.mark.uc08
def test_patient_cannot_trigger_follow_up_reminders(patient_a):
    resp = patient_a["client"].post(SEND_REMINDERS, json={})
    assert resp.status_code == 403, resp.text


@pytest.mark.uc08
def test_receptionist_cannot_list_follow_up_due(receptionist_client):
    resp = receptionist_client.get(FOLLOW_UP_DUE)
    assert resp.status_code == 403, resp.text


@pytest.mark.uc08
def test_admin_can_list_follow_up_due(admin_client):
    resp = admin_client.get(FOLLOW_UP_DUE)
    assert resp.status_code == 200, resp.text
    assert isinstance(resp.json()["data"], list)


# ---------------- Chỉ định cận lâm sàng (UC16, UC17) ----------------

@pytest.mark.uc16
def test_patient_cannot_list_clinical_orders(patient_a):
    resp = patient_a["client"].get(CLINICAL_ORDERS, params={"status": "ALL"})
    assert resp.status_code == 403, resp.text


@pytest.mark.uc16
def test_receptionist_cannot_list_clinical_orders(receptionist_client):
    resp = receptionist_client.get(CLINICAL_ORDERS, params={"status": "ALL"})
    assert resp.status_code == 403, resp.text


@pytest.mark.uc16
def test_doctor_can_list_clinical_orders(doctor_client):
    resp = doctor_client.get(CLINICAL_ORDERS, params={"status": "ALL"})
    assert resp.status_code == 200, resp.text
    assert isinstance(resp.json()["data"], list)


@pytest.mark.uc16
def test_patient_can_still_read_own_records(patient_a):
    """Siết quyền clinical-orders không được chặn bệnh nhân đọc bệnh án của chính mình."""
    pid = patient_a["user"]["id"]
    resp = patient_a["client"].get(f"/api/records/patient/{pid}")
    assert resp.status_code == 200, resp.text
