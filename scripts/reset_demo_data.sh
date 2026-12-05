#!/bin/bash
# =============================================================================
# Nạp lại TOÀN BỘ dữ liệu mẫu cho buổi demo (MongoDB + Cassandra + Redis).
# Chạy từ thư mục gốc dự án (Git Bash / Linux / macOS), khi 4 container đang chạy:
#     bash scripts/reset_demo_data.sh
#
# - MongoDB : xóa sạch document của từng collection có file seed (giữ nguyên validator $jsonSchema),
#             rồi mongoimport lại từ database/mongodb/seed/*.json.
# - Cassandra: TRUNCATE 4 bảng sinh hiệu / nhật ký kiểm toán rồi nạp lại database/cassandra/seed-data.cql.
# - Redis   : xóa bảng xếp hạng, bộ đếm số thứ tự, khóa giữ chỗ, bộ đếm đăng nhập sai, OTP
#             rồi nạp lại database/redis/init-redis.redis.
# - Neo4j   : dữ liệu đồ thị thuốc là danh mục tĩnh, không cần nạp lại.
#
# Dữ liệu mẫu được dựng quanh ngày 05/12/2026 (phiếu hàng đợi, ca trực, lịch hẹn "hôm nay").
# =============================================================================
export MSYS_NO_PATHCONV=1
cd "$(dirname "$0")/.." || exit 1

echo "==> MongoDB"
for f in database/mongodb/seed/*.json; do
  c="$(basename "$f" .json)"
  docker exec clinic-mongodb mongosh clinic_db --quiet --eval "db.getCollection('$c').deleteMany({})" > /dev/null
  docker exec clinic-mongodb mongoimport --quiet --uri mongodb://localhost:27017/clinic_db \
    --collection "$c" --file "/seed/$c.json" --jsonArray
  echo "    $c: $(docker exec clinic-mongodb mongosh clinic_db --quiet --eval "db.getCollection('$c').countDocuments()")"
done

echo "==> Cassandra"
for t in patient_vital_signs audit_logs_by_entity audit_logs_by_actor audit_logs_by_action; do
  docker exec clinic-cassandra cqlsh -e "TRUNCATE clinic_keyspace.$t;"
done
docker exec -i clinic-cassandra cqlsh < database/cassandra/seed-data.cql
docker exec clinic-cassandra cqlsh -e "SELECT COUNT(*) FROM clinic_keyspace.audit_logs_by_entity;" | sed -n 4p | sed 's/^/    audit_logs_by_entity: /'

echo "==> Redis"
for p in 'leaderboard:*' 'counter:ticket:*' 'slot:lock:*' 'auth:login-fail:*' 'otp:*'; do
  keys=$(docker exec clinic-redis redis-cli --scan --pattern "$p")
  [ -n "$keys" ] && echo "$keys" | xargs docker exec clinic-redis redis-cli DEL > /dev/null
done
docker exec -i clinic-redis redis-cli < database/redis/init-redis.redis > /dev/null
echo "    leaderboard:doctors:2026-12 -> $(docker exec clinic-redis redis-cli ZCARD leaderboard:doctors:2026-12) bác sĩ"

echo "==> Xong. Khởi động lại backend nếu đang chạy để xóa cache trong bộ nhớ."
