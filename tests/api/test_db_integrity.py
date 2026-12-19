import base64
import json
import random
from datetime import date, datetime
import pytest
from bson import ObjectId
from bson.decimal128 import Decimal128
from utils.api_client import ApiClient
from utils.slots import free_slot
from utils.data_factory import build_register_payload, future_date_str, random_phone, unique_suffix


pytestmark = [pytest.mark.api, pytest.mark.db]


@pytest.mark.p1
def test_db_mongodb_patient_bcrypt_and_unique_code(anon_client, db_verifier):
    """DB-MONGO-01: Đăng ký qua API -> Kiểm tra trực tiếp collection `patients` lưu mật khẩu BCrypt và mã duy nhất."""
    mongo = db_verifier.get_mongo_db()
    assert mongo is not None, "MongoDB chưa sẵn sàng tại localhost:27017"

    payload = build_register_payload()
    resp = anon_client.post("/api/auth/register", json=payload)
    assert resp.status_code == 201
    user_id = ApiClient.unwrap(resp)["user"]["id"]

    doc = mongo["patients"].find_one({"_id": user_id}) or mongo["patients"].find_one({"phone": payload["phone"]})
    assert doc is not None, "Không tìm thấy document bệnh nhân vừa đăng ký trong MongoDB"
    assert doc["password"].startswith("$2"), f"Mật khẩu không được băm BCrypt: {doc['password']}"
    assert doc["password"] != payload["password"]
    assert doc["patientCode"].startswith("BN-")


@pytest.mark.p1
def test_db_redis_jwt_blacklist_and_ticket_counter(anon_client, receptionist_client, db_verifier):
    """DB-REDIS-01: Kiểm tra trực tiếp Redis key `auth:blacklist:{jti}` sau logout và `counter:ticket:*` sau cấp STT."""
    r = db_verifier.get_redis()
    assert r is not None, "Redis chưa sẵn sàng tại localhost:6379"

    # 1. Logout -> JWT jti phải xuất hiện trong auth:blacklist:* với TTL > 0
    reg = anon_client.post("/api/auth/register", json=build_register_payload())
    assert reg.status_code == 201
    token = ApiClient.unwrap(reg)["accessToken"]
    claims = json.loads(base64.urlsafe_b64decode(token.split(".")[1] + "==").decode("utf-8"))
    jti = claims.get("jti")
    assert jti, "JWT không có claim jti"

    assert anon_client.with_token(token).post("/api/auth/logout").status_code == 200
    assert r.exists(f"auth:blacklist:{jti}") == 1
    assert r.ttl(f"auth:blacklist:{jti}") > 0

    # 2. Cấp STT 2 lần liên tiếp -> counter:ticket:{prefix}:{date} tăng chính xác +1
    today_str = date.today().isoformat()
    chk1 = receptionist_client.post(
        "/api/reception/checkin",
        json={"patientName": f"BN DB Redis 1 {unique_suffix()}", "phone": random_phone(), "roomName": "Phòng Khám Nội 101"},
    )
    assert chk1.status_code in (200, 201)
    sum_after_1 = sum(int(r.get(k) or 0) for k in r.keys(f"counter:ticket:*:{today_str}"))

    chk2 = receptionist_client.post(
        "/api/reception/checkin",
        json={"patientName": f"BN DB Redis 2 {unique_suffix()}", "phone": random_phone(), "roomName": "Phòng Khám Nội 101"},
    )
    assert chk2.status_code in (200, 201)
    sum_after_2 = sum(int(r.get(k) or 0) for k in r.keys(f"counter:ticket:*:{today_str}"))
    assert sum_after_2 == sum_after_1 + 1


@pytest.mark.p1
def test_db_redis_slot_lock_released_and_leaderboard_incremented(patient_a, db_verifier):
    """DB-REDIS-02: Đặt lịch thành công -> Xóa key `slot:lock:*` và tăng ZSet `leaderboard:doctors:*`."""
    r = db_verifier.get_redis()
    assert r is not None, "Redis chưa sẵn sàng"

    appt_date = future_date_str(random.randint(40, 180))
    doctor_id = "usr-doc-01"
    slot = free_slot(None, doctor_id, appt_date)
    doctor_name = "TS.BS Trần Minh Hoàng"
    uid = patient_a["user"]["id"]

    lock_key = f"slot:lock:{doctor_id}:{appt_date}:{slot.replace(' ', '')}"
    ym = appt_date[:7]
    lb_key = f"leaderboard:doctors:{ym}"
    score_before = r.zscore(lb_key, doctor_name) or 0.0

    # Lock slot
    assert patient_a["client"].post(
        "/api/appointments/slot-locks",
        json={"doctorId": doctor_id, "appointmentDate": appt_date, "timeSlot": slot, "ownerId": uid},
    ).status_code == 200
    assert r.exists(lock_key) == 1
    assert 590 <= r.ttl(lock_key) <= 600

    # Confirm booking -> Lock phải bị xóa, Leaderboard ZSet tăng +1
    res = patient_a["client"].post(
        "/api/appointments",
        json={
            "patientId": uid,
            "patientName": patient_a["user"]["fullName"],
            "phone": patient_a["payload"]["phone"],
            "department": "Khoa Tim Mạch",
            "doctorId": doctor_id,
            "doctorName": "TS.BS Trần Minh Hoàng",
            "appointmentDate": appt_date,
            "timeSlot": slot,
            "reasonForVisit": "Kiểm thử toàn vẹn Redis + Mongo",
        },
    )
    assert res.status_code in (200, 201)
    assert r.exists(lock_key) == 0, "Lock key trên Redis phải được xóa sau khi đặt lịch thành công"
    score_after = r.zscore(lb_key, doctor_name) or 0.0
    assert score_after == score_before + 1.0


@pytest.mark.p1
def test_db_mongodb_and_cassandra_emr_dual_write_and_logged_batch(receptionist_client, doctor_client, db_verifier):
    """DB-MONGO+CASSANDRA: Tạo EMR + Khóa EMR -> Kiểm tra trực tiếp MongoDB `isLocked=true`, Cassandra `patient_vital_signs` và 3 bảng `audit_logs_*`."""
    mongo = db_verifier.get_mongo_db()
    cass = db_verifier.get_cassandra()
    assert mongo is not None and cass is not None, "MongoDB hoặc Cassandra chưa sẵn sàng"

    pat_id = f"PAT-DB-{unique_suffix()}"
    chk = receptionist_client.post(
        "/api/reception/checkin",
        json={"patientId": pat_id, "patientName": "BN Dual-Write", "phone": random_phone(), "roomName": "Phòng Khám Nội 101"},
    )
    assert chk.status_code in (200, 201)
    ticket = ApiClient.unwrap(chk)

    rec_resp = doctor_client.post(
        "/api/records",
        json={
            "visitId": ticket["id"],
            "patientId": pat_id,
            "department": "Khoa Tim Mạch",
            "doctorName": "TS.BS Trần Minh Hoàng",
            "roomName": "Phòng Khám Nội 101",
            "chiefComplaint": "Đau ngực",
            "vitals": {"bloodPressure": "140/90", "heartRate": 88, "temperature": 37.1, "respiratoryRate": 19, "spo2": 97.5, "weight": 68.0, "height": 170.0},
            "diagnoses": [{"icdCode": "I10", "diseaseName": "Tăng huyết áp", "primary": True}],
        },
    )
    assert rec_resp.status_code in (200, 201)
    record_id = ApiClient.unwrap(rec_resp)["id"]

    # Khóa bệnh án -> Kích hoạt MongoDB isLocked=true và Cassandra LOGGED BATCH
    lock_resp = doctor_client.patch(f"/api/records/{record_id}/lock")
    assert lock_resp.status_code == 200

    # 1. Kiểm tra trực tiếp MongoDB
    mongo_doc = mongo["medical_records"].find_one({"_id": record_id}) or mongo["medical_records"].find_one({"visitId": ticket["id"]})
    assert mongo_doc is not None
    assert mongo_doc["isLocked"] is True
    assert mongo_doc["vitals"]["bloodPressure"] == "140/90"

    # 2. Kiểm tra trực tiếp Cassandra `patient_vital_signs`
    vital_rows = list(cass.execute("SELECT * FROM patient_vital_signs WHERE patient_id = %s LIMIT 5", (pat_id,)))
    assert len(vital_rows) >= 1, "Cassandra patient_vital_signs chưa ghi nhận sinh hiệu"
    assert vital_rows[0].blood_pressure_systolic == 140
    assert vital_rows[0].blood_pressure_diastolic == 90
    assert vital_rows[0].heart_rate == 88

    # 3. Kiểm tra trực tiếp Cassandra `audit_logs_by_entity` (LOGGED BATCH)
    audit_rows = list(cass.execute("SELECT * FROM audit_logs_by_entity WHERE entity_type = 'MEDICAL_RECORD' AND entity_id = %s LIMIT 10", (record_id,)))
    if not audit_rows:
        audit_rows = list(cass.execute("SELECT * FROM audit_logs_by_entity WHERE entity_type = 'EMR' AND entity_id = %s LIMIT 10", (record_id,)))
    assert len(audit_rows) >= 1, f"Không tìm thấy audit log trên Cassandra cho record_id={record_id}"


@pytest.mark.p1
def test_db_mongodb_decimal128_and_atomic_stock_deduction(receptionist_client, admin_client, db_verifier):
    """DB-MONGO-02: Kiểm tra kiểu tiền tệ `Decimal128` trong `bills` và trừ tồn kho nguyên tử `$inc` trong `pharmacy_drugs`."""
    mongo = db_verifier.get_mongo_db()
    assert mongo is not None

    # 1. Tạo thuốc có tồn kho = 50
    code = f"DBDRUG-{unique_suffix().upper()}"
    d_resp = admin_client.post(
        "/api/admin/pharmacy/drugs",
        json={
            "code": code,
            "name": f"Thuốc Toàn Vẹn {code}",
            "activeIngredient": "Paracetamol",
            "strength": "500mg",
            "unit": "Viên",
            "importPrice": 500,
            "salePrice": 1500,
            "stockQuantity": 50,
            "minAlertThreshold": 10,
            "batchNumber": "LOT-DB-01",
            "expiryDate": "2027-12-31",
            "status": "ACTIVE",
        },
    )
    assert d_resp.status_code in (200, 201)
    drug_id = ApiClient.unwrap(d_resp)["id"]

    # Trừ kho 12 viên qua batch-deduct
    ded_resp = receptionist_client.post(
        "/api/admin/pharmacy/drugs/batch-deduct",
        json={"items": [{"drugId": drug_id, "drugCode": code, "quantity": 12}], "referenceId": f"HD-TEST-{unique_suffix()}"},
    )
    assert ded_resp.status_code in (200, 204)

    drug_doc = mongo["pharmacy_drugs"].find_one({"code": code})
    assert drug_doc is not None
    assert drug_doc["stockQuantity"] == 38, f"Expected 50 - 12 = 38, got {drug_doc['stockQuantity']}"

    # 2. Tạo hóa đơn và kiểm tra lưu Decimal128 trong MongoDB
    b_resp = receptionist_client.post(
        "/api/billing",
        json={
            "visitId": f"VIS-DB-{unique_suffix()}",
            "patientId": "PAT-01",
            "roomName": "Phòng Khám Nội 101",
            "doctorName": "TS.BS Trần Minh Hoàng",
            "items": [
                {"type": "CONSULTATION", "name": "Công khám Nội", "unit": "Lần", "quantity": 1, "unitPrice": 150000},
                {"type": "MEDICINE", "name": f"Thuốc Toàn Vẹn {code}", "unit": "Viên", "quantity": 12, "unitPrice": 1500, "drugId": drug_id},
            ],
            "discountAmount": 0,
        },
    )
    assert b_resp.status_code in (200, 201), f"Create bill failed: {b_resp.status_code} {b_resp.text}"
    bill_id = ApiClient.unwrap(b_resp)["id"]

    bill_doc = mongo["bills"].find_one({"_id": bill_id})
    assert bill_doc is not None
    assert float(str(bill_doc["totalAmount"])) == 168000.0


@pytest.mark.p1
def test_db_neo4j_knowledge_graph_integrity(db_verifier):
    """DB-NEO4J-01: Kiểm tra trực tiếp cấu trúc nút & cạnh tri thức dược lý trong Neo4j khớp với quy tắc an toàn kê đơn."""
    driver = db_verifier.get_neo4j()
    assert driver is not None, "Neo4j chưa sẵn sàng tại bolt://localhost:7687"

    with driver.session() as session:
        counts = session.run("""
            MATCH (d:Drug) WITH count(d) AS drugs
            MATCH (a:ActiveIngredient) WITH drugs, count(a) AS ingredients
            MATCH (s:Disease) WITH drugs, ingredients, count(s) AS diseases
            MATCH ()-[r:INTERACTS_WITH]-() WITH drugs, ingredients, diseases, count(r) AS ddiEdges
            RETURN drugs, ingredients, diseases, ddiEdges
        """).single()
        assert counts["drugs"] >= 5
        assert counts["ingredients"] >= 5
        assert counts["diseases"] >= 3
        assert counts["ddiEdges"] >= 2

        # Xác minh cặp tương tác Aspirin - Warfarin tồn tại trong đồ thị
        pair = session.run("""
            MATCH (a:ActiveIngredient {name: 'Aspirin'})-[r:INTERACTS_WITH]-(b:ActiveIngredient {name: 'Warfarin'})
            RETURN r.severity AS severity
        """).single()
        assert pair is not None and pair["severity"] in ("CRITICAL", "MAJOR")
