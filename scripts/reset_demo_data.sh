#!/bin/bash
# =============================================================================
# Nạp lại TOÀN BỘ dữ liệu mẫu cho buổi demo (MongoDB + Cassandra + Redis).
# Chạy từ thư mục gốc dự án (Git Bash / Linux / macOS), khi 4 container đang chạy:
#     bash scripts/reset_demo_data.sh               # "hôm nay" của dữ liệu = ngày chạy lệnh
#     bash scripts/reset_demo_data.sh 2026-12-20    # "hôm nay" của dữ liệu = ngày chỉ định
#
# Dữ liệu mẫu gốc dựng quanh ngày 05/12/2026; scripts/shift_demo_dates.py dịch mọi ngày tháng
# sang ngày demo, nên phiếu hàng đợi, lịch hẹn 10:00 của anh An, ca trực, doanh thu luôn là "hôm nay".
#
# - MongoDB : xóa sạch document của từng collection có file seed (giữ nguyên validator $jsonSchema),
#             rồi mongoimport lại từ database/mongodb/seed/*.json (đã dịch ngày).
# - Cassandra: TRUNCATE 4 bảng sinh hiệu / nhật ký kiểm toán rồi nạp lại database/cassandra/seed-data.cql.
# - Redis   : xóa bảng xếp hạng, bộ đếm số thứ tự, khóa giữ chỗ, bộ đếm đăng nhập sai, OTP
#             rồi nạp lại database/redis/init-redis.redis.
# - Neo4j   : dữ liệu đồ thị thuốc là danh mục tĩnh, không cần nạp lại.
#
# Cần Python 3 (lệnh python3 hoặc python).
# =============================================================================
export MSYS_NO_PATHCONV=1
cd "$(dirname "$0")/.." || exit 1

DEMO_DATE="${1:-$(date +%F)}"
PY=""
for cand in python3 python; do
  if command -v "$cand" > /dev/null && "$cand" -c "import sys; sys.exit(0 if sys.version_info >= (3, 7) else 1)" 2> /dev/null; then
    PY="$cand"; break
  fi
done
[ -z "$PY" ] && { echo "Không tìm thấy Python 3"; exit 1; }
shift_file() { PYTHONIOENCODING=utf-8 "$PY" scripts/shift_demo_dates.py "$1" "$DEMO_DATE"; }

echo "==> Ngày demo (\"hôm nay\" của dữ liệu mẫu): $DEMO_DATE"

echo "==> MongoDB"
for f in database/mongodb/seed/*.json; do
  c="$(basename "$f" .json)"
  docker exec clinic-mongodb mongosh clinic_db --quiet --eval "db.getCollection('$c').deleteMany({})" > /dev/null
  shift_file "$f" | docker exec -i clinic-mongodb mongoimport --quiet \
    --uri mongodb://localhost:27017/clinic_db --collection "$c" --jsonArray
  echo "    $c: $(docker exec clinic-mongodb mongosh clinic_db --quiet --eval "db.getCollection('$c').countDocuments()")"
done

echo "==> Cassandra"
for t in patient_vital_signs audit_logs_by_entity audit_logs_by_actor audit_logs_by_action; do
  docker exec clinic-cassandra cqlsh -e "TRUNCATE clinic_keyspace.$t;"
done
shift_file database/cassandra/seed-data.cql | docker exec -i clinic-cassandra cqlsh
docker exec clinic-cassandra cqlsh -e "SELECT COUNT(*) FROM clinic_keyspace.audit_logs_by_entity;" | sed -n 4p | sed 's/^/    audit_logs_by_entity: /'

echo "==> Redis"
for p in 'leaderboard:*' 'counter:ticket:*' 'slot:lock:*' 'auth:login-fail:*' 'otp:*'; do
  keys=$(docker exec clinic-redis redis-cli --scan --pattern "$p")
  [ -n "$keys" ] && echo "$keys" | xargs docker exec clinic-redis redis-cli DEL > /dev/null
done
shift_file database/redis/init-redis.redis | docker exec -i clinic-redis redis-cli > /dev/null
MONTH="${DEMO_DATE:0:7}"
echo "    leaderboard:doctors:$MONTH -> $(docker exec clinic-redis redis-cli ZCARD "leaderboard:doctors:$MONTH") bác sĩ"

echo "==> Xong. Khởi động lại backend nếu đang chạy để xóa cache trong bộ nhớ."
