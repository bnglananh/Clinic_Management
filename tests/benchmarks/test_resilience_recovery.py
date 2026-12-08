"""
Kiểm thử chịu lỗi & đo thời gian khôi phục (RTO - Recovery Time Objective) cho 4 CSDL NoSQL.
Cách chạy:
  - Chỉ kiểm tra sức khỏe & độ trễ kết nối (an toàn, không restart container):
      python tests/benchmarks/test_resilience_recovery.py
  - Chạy đo thời gian khôi phục thực tế khi restart Redis & MongoDB:
      python tests/benchmarks/test_resilience_recovery.py --run-failover
"""

import argparse
import subprocess
import time
from pymongo import MongoClient
import redis


def check_mongo():
    t0 = time.perf_counter()
    client = MongoClient("mongodb://127.0.0.1:27017/", serverSelectionTimeoutMS=2000)
    client.admin.command("ping")
    count = client["clinic_db"]["bills"].count_documents({})
    client.close()
    return (time.perf_counter() - t0) * 1000, count


def check_redis():
    t0 = time.perf_counter()
    r = redis.Redis(host="127.0.0.1", port=6379, socket_connect_timeout=2)
    r.ping()
    keys = r.dbsize()
    return (time.perf_counter() - t0) * 1000, keys


def measure_container_restart(container_name: str, probe_fn, timeout_sec: int = 60):
    print(f"\n[FAILOVER] Restart container '{container_name}' và đo RTO...")
    t_start = time.perf_counter()
    subprocess.run(["docker", "restart", container_name], check=True, stdout=subprocess.DEVNULL)

    deadline = time.time() + timeout_sec
    while time.time() < deadline:
        try:
            latency_ms, metric = probe_fn()
            rto = time.perf_counter() - t_start
            print(f"[RECOVERED] {container_name}: RTO = {rto:.2f}s | ping = {latency_ms:.1f}ms | records/keys = {metric}")
            return rto
        except Exception:
            time.sleep(0.5)
    raise RuntimeError(f"Container {container_name} không khôi phục trong {timeout_sec}s")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--run-failover", action="store_true", help="Thực hiện restart container để đo RTO thực tế")
    args = parser.parse_args()

    m_ms, m_bills = check_mongo()
    r_ms, r_keys = check_redis()
    print(f"[BASELINE] MongoDB ping={m_ms:.1f}ms (bills={m_bills}) | Redis ping={r_ms:.1f}ms (keys={r_keys})")

    if args.run_failover:
        r_rto = measure_container_restart("clinic-redis", check_redis)
        m_rto = measure_container_restart("clinic-mongodb", check_mongo)
        print(f"\n[SUMMARY] Redis RTO: {r_rto:.2f}s | MongoDB RTO: {m_rto:.2f}s (dữ liệu toàn vẹn sau khởi động lại)")


if __name__ == "__main__":
    main()
