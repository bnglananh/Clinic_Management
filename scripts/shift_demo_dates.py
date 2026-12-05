"""
Dịch toàn bộ ngày tháng trong một file dữ liệu mẫu (JSON MongoDB / CQL / lệnh Redis) sang ngày demo.

Dữ liệu mẫu được dựng quanh NGÀY GỐC 05/12/2026 ("hôm nay" của dữ liệu). Script cộng thêm
(ngày demo - ngày gốc) cho mọi ngày dạng yyyy-MM-dd, dd/MM/yyyy, dd/MM và tháng của khóa
leaderboard:doctors:yyyy-MM, rồi in kết quả ra stdout (không sửa file gốc).

    python scripts/shift_demo_dates.py database/mongodb/seed/queue_tickets.json            # dịch sang hôm nay
    python scripts/shift_demo_dates.py database/cassandra/seed-data.cql 2026-12-20         # dịch sang ngày chỉ định
"""
import re
import sys
from datetime import date, timedelta

BASE = date(2026, 12, 5)

ISO = re.compile(r"(?<![\d-])(20\d\d)-(\d\d)-(\d\d)(?!\d)")
VN_FULL = re.compile(r"(?<![\d/])(\d\d)/(\d\d)/(20\d\d)(?!\d)")
VN_SHORT = re.compile(r"(?<![\d/])(\d\d)/(\d\d)(?![\d/])")
LEADERBOARD = re.compile(r"(leaderboard:doctors:)(20\d\d)-(\d\d)(?![\d-])")


def _safe(y, m, d):
    try:
        return date(y, m, d)
    except ValueError:
        return None


def shift_text(text: str, target: date) -> str:
    delta = target - BASE
    if delta.days == 0:
        return text
    months = (target.year - BASE.year) * 12 + (target.month - BASE.month)

    def lb(m):
        idx = int(m.group(2)) * 12 + int(m.group(3)) - 1 + months
        return f"{m.group(1)}{idx // 12}-{idx % 12 + 1:02d}"

    def iso(m):
        d = _safe(int(m.group(1)), int(m.group(2)), int(m.group(3)))
        return (d + delta).isoformat() if d else m.group(0)

    def vn_full(m):
        d = _safe(int(m.group(3)), int(m.group(2)), int(m.group(1)))
        return (d + delta).strftime("%d/%m/%Y") if d else m.group(0)

    def vn_short(m):
        d = _safe(BASE.year, int(m.group(2)), int(m.group(1)))
        if not d:
            return m.group(0)
        # Mẫu dd/MM không có năm: chọn năm gần ngày gốc nhất
        if (d - BASE).days > 180:
            d = d.replace(year=BASE.year - 1)
        return (d + delta).strftime("%d/%m")

    text = LEADERBOARD.sub(lb, text)
    text = ISO.sub(iso, text)
    text = VN_FULL.sub(vn_full, text)
    return VN_SHORT.sub(vn_short, text)


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    target = date.fromisoformat(sys.argv[2]) if len(sys.argv) > 2 else date.today()
    with open(sys.argv[1], encoding="utf-8") as f:
        content = f.read()
    sys.stdout.reconfigure(encoding="utf-8", newline="\n")
    sys.stdout.write(shift_text(content, target))
