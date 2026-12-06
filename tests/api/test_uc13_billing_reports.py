import pytest
from utils.api_client import ApiClient
from utils.data_factory import unique_suffix


pytestmark = [pytest.mark.api, pytest.mark.uc13]


@pytest.mark.p1
def test_tc_uc13_001_003_billing_list_vnpay_and_cash(receptionist_client):
    """TC-UC13-001, TC-UC13-003, TC-UC13-004: Xem hóa đơn, tạo URL VNPay và thanh toán."""
    res_list = receptionist_client.get("/api/billing", params={"status": "UNPAID"})
    assert res_list.status_code == 200
    bills = ApiClient.unwrap(res_list)
    assert isinstance(bills, list)

    # Tạo 1 hóa đơn test UNPAID chuẩn CreateBillRequest
    res_create = receptionist_client.post(
        "/api/billing",
        json={
            "visitId": f"VISIT-TEST-{unique_suffix()}",
            "patientId": "usr-pat-01",
            "roomName": "Phòng Khám Nội 101",
            "doctorName": "TS.BS Trần Minh Hoàng",
            "items": [
                {
                    "type": "CONSULTATION",
                    "name": "Khám nội tổng quát",
                    "unit": "Lượt",
                    "quantity": 1,
                    "unitPrice": 200000,
                }
            ],
            "discountAmount": 0,
            "notes": "Hóa đơn kiểm thử automation",
        },
    )
    assert res_create.status_code in (200, 201), res_create.text
    bill = ApiClient.unwrap(res_create)
    bill_id = bill["id"]

    # Tạo URL thanh toán VNPay
    res_vnp = receptionist_client.post(f"/api/billing/{bill_id}/vnpay")
    assert res_vnp.status_code == 200
    vnp_data = ApiClient.unwrap(res_vnp)
    assert vnp_data.get("paymentUrl") and vnp_data.get("txnRef")

    # Thanh toán tiền mặt
    res_pay = receptionist_client.post(
        f"/api/billing/{bill_id}/pay-cash",
        json={"paymentMethod": "CASH", "cashReceived": 500000, "cashierName": "Thu Ngân AutoTest"},
    )
    assert res_pay.status_code == 200
    paid_bill = ApiClient.unwrap(res_pay)
    assert paid_bill["paymentStatus"] == "PAID"

    # TC-UC13-009: Không cho thanh toán lại hóa đơn đã PAID
    res_dup = receptionist_client.post(
        f"/api/billing/{bill_id}/pay-cash",
        json={"paymentMethod": "CASH", "cashReceived": 500000, "cashierName": "Thu Ngân AutoTest"},
    )
    assert res_dup.status_code in (400, 409)


@pytest.mark.p1
def test_tc_uc13_008_cash_insufficient_rejected(receptionist_client):
    """TC-UC13-008: Khách đưa tiền mặt nhỏ hơn tổng tiền bị từ chối 400."""
    res_create = receptionist_client.post(
        "/api/billing",
        json={
            "visitId": f"VISIT-TEST-{unique_suffix()}",
            "patientId": "usr-pat-01",
            "items": [
                {
                    "type": "CONSULTATION",
                    "name": "Khám chuyên khoa",
                    "unit": "Lượt",
                    "quantity": 1,
                    "unitPrice": 200000,
                }
            ],
            "discountAmount": 0,
        },
    )
    assert res_create.status_code in (200, 201), res_create.text
    bill_id = ApiClient.unwrap(res_create)["id"]
    res_pay = receptionist_client.post(
        f"/api/billing/{bill_id}/pay-cash",
        json={"paymentMethod": "CASH", "cashReceived": 100000, "cashierName": "Thu Ngân"},
    )
    assert res_pay.status_code == 400


@pytest.mark.p1
def test_tc_uc13_006_billing_summary_and_export_excel(admin_client):
    """TC-UC13-006 & TC-UC24-006: Kiểm tra summary viện phí và xuất báo cáo Excel (.xlsx)."""
    res_sum = admin_client.get("/api/billing/summary")
    assert res_sum.status_code == 200

    res_exp = admin_client.get("/api/reports/export")
    assert res_exp.status_code == 200
    assert len(res_exp.content) > 0


@pytest.mark.p1
def test_tc_uc13_005_vnpay_create_url_and_return_callback(receptionist_client):
    """TC-UC13-005: Tạo URL VNPay và xử lý callback vnpay-return cập nhật PAID."""
    res_create = receptionist_client.post(
        "/api/billing",
        json={
            "visitId": f"VISIT-VNP-{unique_suffix()}",
            "patientId": "usr-pat-01",
            "roomName": "Phòng Khám Nội 101",
            "doctorName": "TS.BS Trần Minh Hoàng",
            "items": [
                {
                    "type": "CONSULTATION",
                    "name": "Khám Tim mạch",
                    "unit": "Lượt",
                    "quantity": 1,
                    "unitPrice": 200000,
                },
                {
                    "type": "SERVICE",
                    "name": "Đo điện tâm đồ",
                    "unit": "Lần",
                    "quantity": 1,
                    "unitPrice": 50000,
                },
            ],
            "discountAmount": 0,
            "notes": "Hóa đơn kiểm thử VNPay callback",
        },
    )
    assert res_create.status_code in (200, 201), res_create.text

    bill = ApiClient.unwrap(res_create)
    bill_id = bill["id"]

    res_vnp = receptionist_client.post(f"/api/billing/{bill_id}/vnpay")
    assert res_vnp.status_code == 200
    vnp_data = ApiClient.unwrap(res_vnp)
    txn_ref = vnp_data.get("txnRef")
    assert txn_ref and vnp_data.get("paymentUrl")

    res_ret = receptionist_client.post(
        "/api/billing/vnpay-return",
        json={
            "vnp_TxnRef": txn_ref,
            "vnp_ResponseCode": "00",
            "vnp_TransactionStatus": "00",
            "vnp_TransactionNo": "VNP999888",
            "vnp_BankCode": "NCB",
            "vnp_Amount": str(int(bill["totalAmount"] * 100)),
        },
    )
    assert res_ret.status_code == 200
    paid = ApiClient.unwrap(res_ret)
    assert paid["paymentStatus"] == "PAID"
    assert paid["paymentMethod"] == "VNPAY"
    assert paid.get("vnpayTransactionNo") == "VNP999888"
    assert paid.get("vnpayBankCode") == "NCB"


@pytest.mark.p1
@pytest.mark.authorize
def test_tc_uc13_018_patient_cannot_collect_cash(patient_a):
    """TC-UC13-018: Bệnh nhân không được quyền gọi API thu tiền mặt (403)."""
    resp = patient_a["client"].post("/api/billing/fake-id/pay-cash", json={"cashReceived": 100000})
    assert resp.status_code == 403
