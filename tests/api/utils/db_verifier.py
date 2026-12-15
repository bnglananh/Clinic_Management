import os
import json
import re
import subprocess
from types import SimpleNamespace


class _CqlshSession:
    """Small Cassandra query adapter for Windows/Python versions without asyncore."""

    def __init__(self, container: str, keyspace: str):
        self.container = container
        self.keyspace = keyspace

    @staticmethod
    def _literal(value):
        if isinstance(value, str):
            return "'" + value.replace("'", "''") + "'"
        if value is None:
            return "null"
        return str(value)

    def execute(self, query, parameters=None):
        params = iter(parameters or ())
        statement = re.sub(r"%s", lambda _: self._literal(next(params)), query)
        statement = re.sub(r"(?i)^\s*SELECT\s+(?!JSON\s)(.+?)\s+FROM\s+", r"SELECT JSON \1 FROM ", statement)
        result = subprocess.run(
            ["docker", "exec", self.container, "cqlsh", "--no-color", "-k", self.keyspace, "-e", statement],
            capture_output=True, text=True, encoding="utf-8", timeout=30,
        )
        if result.returncode != 0:
            raise RuntimeError(f"cqlsh failed: {result.stderr.strip() or result.stdout.strip()}")
        rows = []
        for line in result.stdout.splitlines():
            line = line.strip()
            if line.startswith("{"):
                rows.append(SimpleNamespace(**json.loads(line)))
        return rows


class DbVerifier:
    """
    Helper kết nối trực tiếp tới 4 CSDL NoSQL (MongoDB, Redis, Cassandra, Neo4j)
    để xác minh trạng thái dữ liệu tầng DB cho các test case `API+DB` và `DB`.
    """

    def __init__(self):
        self.mongo_uri = os.getenv("MONGO_URI", "mongodb://localhost:27017")
        self.mongo_db_name = os.getenv("MONGO_DB", "clinic_db")
        self.redis_host = os.getenv("REDIS_HOST", "localhost")
        self.redis_port = int(os.getenv("REDIS_PORT", "6379"))
        self.neo4j_uri = os.getenv("NEO4J_URI", "bolt://localhost:7687")
        self.neo4j_user = os.getenv("NEO4J_USER", "neo4j")
        self.neo4j_pass = os.getenv("NEO4J_PASSWORD", "clinic12345")
        self.cassandra_host = os.getenv("CASSANDRA_HOST", "localhost")
        self.cassandra_keyspace = os.getenv("CASSANDRA_KEYSPACE", "clinic_keyspace")

    def get_mongo_db(self):
        try:
            from pymongo import MongoClient
            client = MongoClient(self.mongo_uri, serverSelectionTimeoutMS=1500)
            client.admin.command("ping")
            return client[self.mongo_db_name]
        except Exception:
            return None

    def get_redis(self):
        try:
            import redis
            r = redis.Redis(host=self.redis_host, port=self.redis_port, decode_responses=True, socket_connect_timeout=1.5)
            r.ping()
            return r
        except Exception:
            return None

    def get_neo4j(self):
        try:
            from neo4j import GraphDatabase
            driver = GraphDatabase.driver(self.neo4j_uri, auth=(self.neo4j_user, self.neo4j_pass))
            driver.verify_connectivity()
            return driver
        except Exception:
            return None

    def get_cassandra(self):
        try:
            from cassandra.cluster import Cluster
            from cassandra.io.asyncioreactor import AsyncioConnection
            cluster = Cluster([self.cassandra_host], connection_class=AsyncioConnection, connect_timeout=3)
            return cluster.connect(self.cassandra_keyspace)
        except Exception:
            try:
                result = subprocess.run(
                    ["docker", "exec", "clinic-cassandra", "cqlsh", "--no-color", "-k", self.cassandra_keyspace,
                     "-e", "SELECT keyspace_name FROM system_schema.keyspaces LIMIT 1;"],
                    capture_output=True, text=True, encoding="utf-8", timeout=10,
                )
                return _CqlshSession("clinic-cassandra", self.cassandra_keyspace) if result.returncode == 0 else None
            except Exception:
                return None
