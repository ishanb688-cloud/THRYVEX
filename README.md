# THRYVEX — Infrastructure Intelligence

A self-hosted FastAPI foundation for managing infrastructure connections. It includes:
- Local account signup/login with PBKDF2 password hashing and signed sessions.
- Persistent SQLite inventory for registered infrastructure.
- Encrypted-at-rest connection strings using Fernet (key stored under `data/`).
- Real connection tests for PostgreSQL, MySQL/MariaDB, SQLite, MongoDB and Redis (drivers are optional).
- A live local-machine resource endpoint (CPU, RAM, disk, uptime).
- A cinematic, responsive 3D-style interface with landing, login, signup and command-centre screens.

## Run on Windows 11

1. Extract this folder.
2. Open PowerShell in the `THRYVEX` folder.
3. Run:

```powershell
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
Copy-Item .env.example .env
uvicorn app.main:app --env-file .env --host 127.0.0.1 --port 8000
```

Open `http://127.0.0.1:8000`.

If PowerShell blocks activation:
```powershell
Set-ExecutionPolicy -Scope Process Bypass
.\.venv\Scripts\Activate.ps1
```

## First use
- Create an account from **Create account**.
- Open **Infrastructure → Add connection**.
- Choose a database engine and enter its connection URI.
- Use a dedicated database account with read-only privileges.
- Click **Test connection** before saving.

Connection URI examples (use your own host, database and credentials):
- PostgreSQL: `postgresql+psycopg://readonly:password@db.example:5432/appdb`
- MySQL: `mysql+pymysql://readonly:password@db.example:3306/appdb`
- SQLite: `sqlite:///./data/example.db`
- MongoDB: `mongodb://readonly:password@db.example:27017/?authSource=admin`
- Redis: `redis://:password@cache.example:6379/0`
- Elasticsearch: `https://username:password@search.example:9200`
- Cassandra: `cassandra://username:password@cassandra.example:9042/keyspace`
- ClickHouse: `clickhouse://username:password@clickhouse.example:8123/database` (use `clickhouses://` for TLS)\n- Linux SSH: `ssh://readonly:password@server.example:22` (add the server host key to the running user’s `known_hosts` first; unknown host keys are rejected).

## Security notes — read before deployment
- Keep this app bound to localhost until you configure HTTPS, a strong session secret, firewall rules and secure deployment.
- Never expose database ports directly to the public internet. Prefer private networking, VPN or a customer-side agent.
- Use read-only DB accounts. This version performs metadata/ping checks only; it does not execute arbitrary SQL supplied by users.
- Connection strings are encrypted at rest. The encryption key is stored locally in `data/secret.key`; back it up securely. Anyone who can read both the database and key can decrypt saved connection strings.
- This is a single-tenant starter with local accounts, not yet a production multi-tenant SaaS. No MFA, SSO, audit retention policy, distributed workers, alert routing or remote Windows/Linux agent is included yet.
- The local machine metrics endpoint reports the machine running THRYVEX, not every registered remote server. Linux SSH connections currently perform an authenticated read-only reachability/uptime check, not continuous remote telemetry collection.
- The animated hero uses Three.js from a CDN. If offline, the page falls back to the CSS scene.

## Current integration status
**Implemented and testable:** local authentication, inventory CRUD, encrypted credential storage, read-only connectivity checks for PostgreSQL, MySQL, SQLite, MongoDB, Redis, Elasticsearch, Apache Cassandra and ClickHouse when their drivers and endpoints are configured, Linux SSH host-key-verified read-only reachability/uptime check, local host metrics.
**Not yet implemented:** continuous remote OS telemetry agents, continuous remote polling, AWS/Azure/GCP account integrations, Docker/Kubernetes collectors, query-performance analytics, alert delivery, multi-tenant isolation and production hardening. The UI labels these as planned rather than fabricating live readings.
\nSee `BUILD-STATUS.md` for verified scope and outstanding requirements. This milestone deliberately does not claim to contain 90,000 genuine source files.\n

## Public deployment
See `DEPLOY-TO-RENDER.md`. A Render Blueprint is included in `render.yaml`. Production requires stable `THRYVEX_SESSION_SECRET` and `THRYVEX_ENCRYPTION_KEY` values; do not delete or rotate the encryption key without migrating encrypted connection records.


## Visual build notes
The landing page includes a cinematic hero composition and a procedural Three.js infrastructure scene. Add a properly licensed/owned MP4 at `app/static/media/thryvex-hero.mp4` for the full-motion background; see `VIDEO-ASSET-REQUIRED.txt`. Authentication has its own split-screen access experience with a dedicated 3D scene.


## Database architecture decision

THRYVEX keeps PostgreSQL as the primary persistent database when `DATABASE_URL` is configured (as on the hosted deployment). SQLite remains the local-development fallback. Do not add multiple database engines simply because they are available:

- **PostgreSQL:** source of truth for users, OAuth identities and infrastructure inventory.
- **Redis:** optional cache, rate-limit counters and short-lived job coordination.
- **Elasticsearch:** optional full-text search and log/event indexing.
- **ClickHouse:** optional high-volume telemetry and analytical queries.
- **Apache Cassandra:** optional distributed, write-heavy telemetry/event storage where multi-node scale and availability justify the operational cost.

Current database connector support is separate from THRYVEX's own application database. Registering a Redis or MongoDB endpoint in the inventory does not make it the platform's primary storage. New database services should be introduced only with a measured requirement, migration plan and backup strategy.


## Multi-database architecture and rollout

THRYVEX keeps PostgreSQL as its system-of-record database for accounts, OAuth identities and the infrastructure inventory. The four additional engines are supported as **separately registered infrastructure connections** and are not silently provisioned or used as automatic replicas:

- Redis — cache and short-lived coordination.
- Elasticsearch — searchable logs and event documents.
- Apache Cassandra — distributed, write-heavy event storage.
- ClickHouse — analytical queries over high-volume telemetry.

The connection registry encrypts each supplied connection URI and the **Test connection** action performs a limited connectivity check (Redis PING, Elasticsearch ping, Cassandra system-local version read, ClickHouse SELECT 1). These checks do not create schemas, replicate PostgreSQL data, or activate application-level caching/search/analytics pipelines. Those require explicit data models, ingestion workers, retention policies, backups and monitoring.

Do not put these four services on the same free Render instance or assume they are included with the app. Provision managed or self-hosted endpoints separately, use TLS and least-privilege credentials, and register only services that are actually available. Cassandra, Elasticsearch and ClickHouse can be resource-intensive; start with PostgreSQL plus only the service a measured workload needs.
