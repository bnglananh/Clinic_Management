"""
Chọn khung giờ khám hợp lệ cho kiểm thử API.

Backend chỉ nhận khung 15 phút chuẩn ("08:00 - 08:15") nằm trong ca trực CONFIRMED của bác sĩ.
Các test cũ dùng giờ tự do ("10:37") ở ngày xa để tránh trùng giữa các lần chạy; helper này giữ ý tưởng
ngày xa ngẫu nhiên nhưng bảo đảm bác sĩ có ca trực ngày đó (tạo bằng API quản trị nếu chưa có)
rồi lấy một khung còn trống từ chính API /api/appointments/slots.
"""
import datetime as dt
import random
from typing import Iterable, Optional

from utils.api_client import ApiClient

DOCTORS = {
    "usr-doc-01": ("TS.BS Trần Minh Hoàng", "Khoa Tim Mạch", "Phòng Khám Nội 101"),
    "usr-doc-02": ("ThS.BS Nguyễn Thị Mai Lan", "Khoa Nội Tổng Quát", "Phòng Khám Nội 102"),
    "usr-doc-03": ("BS.CKI Lê Quốc Hưng", "Khoa Tiêu Hóa", "Phòng Khám Tiêu Hóa 202"),
    "usr-doc-04": ("TS.BS Phạm Đức Trí", "Khoa Tai Mũi Họng", "Phòng Tai Mũi Họng 104"),
    "usr-doc-05": ("ThS.BS Đặng Quang Huy", "Khoa Tim Mạch", "Phòng Khám Tim Mạch 103"),
    "usr-doc-06": ("BS.CKI Võ Anh Tuấn", "Khoa Tim Mạch", "Phòng Khám Tim Mạch 105"),
}
# Bác sĩ Tim mạch trực sáng / chiều / tối mỗi ngày trong dữ liệu mẫu
CARDIO_BY_SHIFT = [("usr-doc-01", "MORNING"), ("usr-doc-05", "AFTERNOON"), ("usr-doc-06", "EVENING")]
PERIOD_OF_SHIFT = {"MORNING": "SÁNG", "AFTERNOON": "CHIỀU", "EVENING": "TỐI"}

_admin: Optional[ApiClient] = None


def _admin_client() -> ApiClient:
    global _admin
    if _admin is None:
        anon = ApiClient()
        r = anon.post("/api/auth/login", json={"username": "admin", "password": "123456"})
        assert r.status_code == 200, r.text
        _admin = anon.with_token(ApiClient.unwrap(r)["accessToken"])
    return _admin


def ensure_shift(doctor_id: str, date: str, shift: str = "MORNING") -> None:
    """Bảo đảm bác sĩ có ca trực CONFIRMED ngày `date` (tạo mới nếu chưa có)."""
    admin = _admin_client()
    existing = ApiClient.unwrap(admin.get("/api/admin/schedules",
                                          params={"date": date, "doctorId": doctor_id, "shift": shift})) or []
    if any(s.get("status") == "CONFIRMED" for s in existing):
        return
    name, specialty, room = DOCTORS[doctor_id]
    r = admin.post("/api/admin/schedules", json={
        "doctorId": doctor_id, "doctorName": name, "specialty": specialty, "roomName": room,
        "date": date, "shift": shift, "status": "CONFIRMED", "maxPatients": 14,
    })
    assert r.status_code in (200, 201), r.text


def free_slots(client: Optional[ApiClient], doctor_id: str, date: str, shift: str = "MORNING",
               min_start: Optional[dt.datetime] = None) -> list:
    """Các khung 15 phút còn trống của bác sĩ trong ca `shift` ngày `date` (xáo trộn ngẫu nhiên)."""
    ensure_shift(doctor_id, date, shift)
    client = client or _admin_client()
    slots = ApiClient.unwrap(client.get("/api/appointments/slots",
                                        params={"doctorId": doctor_id, "date": date})) or []
    result = []
    for s in slots:
        if s.get("status") != "AVAILABLE" or s.get("period") != PERIOD_OF_SHIFT[shift]:
            continue
        if min_start is not None:
            start = dt.datetime.combine(dt.date.fromisoformat(date),
                                        dt.datetime.strptime(s["time"].split("-")[0].strip(), "%H:%M").time())
            if start < min_start:
                continue
        result.append(s["time"])
    random.shuffle(result)
    return result


def free_slot(client: Optional[ApiClient], doctor_id: str, date: str, shift: str = "MORNING",
              exclude: Iterable[str] = ()) -> str:
    candidates = [s for s in free_slots(client, doctor_id, date, shift) if s not in set(exclude)]
    assert candidates, f"Bác sĩ {doctor_id} không còn khung trống ca {shift} ngày {date}"
    return candidates[0]


def random_far_date(lo: int = 30, hi: int = 180) -> str:
    return (dt.date.today() + dt.timedelta(days=random.randint(lo, hi))).isoformat()


def cardio_slot_today(client: Optional[ApiClient], min_start: dt.datetime,
                      max_start: Optional[dt.datetime] = None):
    """(doctorId, tên, phòng, khung giờ) còn trống hôm nay, bắt đầu trong [min_start, max_start]; None nếu không có."""
    today = dt.date.today().isoformat()
    for doctor_id, shift in CARDIO_BY_SHIFT:
        slots = free_slots(client, doctor_id, today, shift, min_start=min_start)
        if max_start is not None:
            slots = [x for x in slots if dt.datetime.combine(dt.date.today(), dt.datetime.strptime(
                x.split("-")[0].strip(), "%H:%M").time()) <= max_start]
        if slots:
            name, _, room = DOCTORS[doctor_id]
            return doctor_id, name, room, slots[0]
    return None
