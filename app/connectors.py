from urllib.parse import urlparse
from sqlalchemy import create_engine, text
from sqlalchemy.exc import SQLAlchemyError

SUPPORTED = {"postgresql", "mysql", "sqlite", "mongodb", "redis", "elasticsearch", "cassandra", "clickhouse", "linux_ssh"}

def endpoint_hint(uri: str) -> str:
    p = urlparse(uri)
    host = p.hostname or ("local file" if p.scheme.startswith("sqlite") else "not specified")
    port = f":{p.port}" if p.port else ""
    return f"{p.scheme}://{host}{port}"

def test_connection(kind: str, uri: str) -> dict:
    kind = kind.lower()
    if kind not in SUPPORTED:
        raise ValueError("Unsupported engine. Choose PostgreSQL, MySQL, SQLite, MongoDB, Redis, Elasticsearch, Cassandra, ClickHouse or Linux SSH.")
    if kind in {"postgresql", "mysql", "sqlite"}:
        try:
            eng = None
            try:
                eng = create_engine(
                    uri,
                    pool_pre_ping=True,
                    connect_args={"connect_timeout": 5} if kind != "sqlite" else {},
                )
                with eng.connect() as connection:
                    connection.execute(text("SELECT 1"))
                return {"ok": True, "message": "Database responded to a read-only connectivity check.", "check": "SELECT 1"}
            finally:
                if eng is not None:
                    eng.dispose()
        except Exception as exc:
            # Do not echo driver messages: they may include credentials or private hosts.
            raise RuntimeError(f"Database connection failed ({type(exc).__name__}). Verify the URI, network access and TLS configuration.")
    if kind == "linux_ssh":
        try:
            import paramiko
        except ImportError:
            raise RuntimeError("SSH driver missing. Run: pip install paramiko")
        try:
            parsed = urlparse(uri)
            if parsed.scheme != "ssh" or not parsed.hostname or not parsed.username:
                raise ValueError("Use ssh://username:password@host:22")
            client = paramiko.SSHClient()
            client.load_system_host_keys()
            client.set_missing_host_key_policy(paramiko.RejectPolicy())
            client.connect(hostname=parsed.hostname, port=parsed.port or 22,
                           username=parsed.username, password=parsed.password,
                           timeout=6, banner_timeout=6, auth_timeout=6,
                           look_for_keys=False, allow_agent=False)
            stdin, stdout, stderr = client.exec_command("uname -s && uptime", timeout=6)
            output = stdout.read().decode(errors="replace")[:300]
            code = stdout.channel.recv_exit_status()
            client.close()
            if code != 0: raise RuntimeError("Remote read-only health command failed.")
            return {"ok": True, "message": "SSH host authenticated and responded to read-only health check.", "check": output.strip()}
        except Exception as exc:
            raise RuntimeError(f"Linux SSH check failed: {type(exc).__name__}: {str(exc)[:220]}")
    if kind == "mongodb":
        try:
            from pymongo import MongoClient
        except ImportError:
            raise RuntimeError("MongoDB driver missing. Run: pip install pymongo")
        try:
            client = MongoClient(uri, serverSelectionTimeoutMS=5000, connectTimeoutMS=5000)
            info = client.admin.command("ping")
            client.close()
            return {"ok": True, "message": "MongoDB ping succeeded.", "check": "admin ping"}
        except Exception as exc:
            raise RuntimeError(f"MongoDB connection failed: {type(exc).__name__}: {str(exc)[:240]}")
    if kind == "elasticsearch":
        try:
            from elasticsearch import Elasticsearch
        except ImportError:
            raise RuntimeError("Elasticsearch driver missing. Install the elasticsearch package.")
        try:
            client = Elasticsearch(uri, request_timeout=5)
            ok = client.ping()
            client.close()
            if not ok:
                raise RuntimeError("Elasticsearch did not respond to ping.")
            return {"ok": True, "message": "Elasticsearch ping succeeded.", "check": "ping"}
        except Exception as exc:
            raise RuntimeError(f"Elasticsearch connection failed: {type(exc).__name__}: {str(exc)[:220]}")
    if kind == "cassandra":
        try:
            from cassandra.cluster import Cluster
            from cassandra.auth import PlainTextAuthProvider
        except ImportError:
            raise RuntimeError("Cassandra driver missing. Install cassandra-driver.")
        try:
            parsed = urlparse(uri)
            if parsed.scheme != "cassandra" or not parsed.hostname:
                raise ValueError("Use cassandra://[username:password@]host:9042/keyspace (TLS must be configured separately)")
            auth = None
            if parsed.username:
                from urllib.parse import unquote
                auth = PlainTextAuthProvider(username=unquote(parsed.username), password=unquote(parsed.password or ""))
            cluster = Cluster(
                contact_points=[parsed.hostname],
                port=parsed.port or 9042,
                auth_provider=auth,
                connect_timeout=5,
            )
            session = cluster.connect()
            row = session.execute("SELECT release_version FROM system.local").one()
            cluster.shutdown()
            return {"ok": True, "message": "Cassandra cluster responded.", "check": f"release {row.release_version}"}
        except Exception as exc:
            raise RuntimeError(f"Cassandra connection failed: {type(exc).__name__}: {str(exc)[:220]}")
    if kind == "clickhouse":
        try:
            import clickhouse_connect
        except ImportError:
            raise RuntimeError("ClickHouse driver missing. Install clickhouse-connect.")
        try:
            parsed = urlparse(uri)
            if parsed.scheme not in {"clickhouse", "clickhouses"} or not parsed.hostname:
                raise ValueError("Use clickhouse://username:password@host:8123/database or clickhouses://...")
            from urllib.parse import unquote
            client = clickhouse_connect.get_client(
                host=parsed.hostname,
                port=parsed.port or (8443 if parsed.scheme == "clickhouses" else 8123),
                username=unquote(parsed.username or "default"),
                password=unquote(parsed.password or ""),
                database=parsed.path.lstrip("/") or "default",
                secure=parsed.scheme == "clickhouses",
                connect_timeout=5,
                send_receive_timeout=5,
            )
            result = client.query("SELECT 1")
            client.close()
            return {"ok": True, "message": "ClickHouse query succeeded.", "check": str(result.result_rows[0][0])}
        except Exception as exc:
            raise RuntimeError(f"ClickHouse connection failed: {type(exc).__name__}: {str(exc)[:220]}")
    if kind == "redis":
        try:
            import redis
        except ImportError:
            raise RuntimeError("Redis driver missing. Run: pip install redis")
        try:
            client = redis.Redis.from_url(uri, socket_connect_timeout=5, socket_timeout=5)
            client.ping()
            client.close()
            return {"ok": True, "message": "Redis PING succeeded.", "check": "PING"}
        except Exception as exc:
            raise RuntimeError(f"Redis connection failed: {type(exc).__name__}: {str(exc)[:240]}")
