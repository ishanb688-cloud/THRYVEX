import os, re, time, secrets, hashlib, math
from datetime import datetime, timezone, timedelta
from pathlib import Path
from urllib.parse import quote
from fastapi import FastAPI, Request, Form, HTTPException
from fastapi.responses import HTMLResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from starlette.middleware.sessions import SessionMiddleware
from sqlalchemy import select, delete
from authlib.integrations.starlette_client import OAuth
import psutil
from .database import init_db, SessionLocal, DATA_DIR
from .models import User, Connection, OAuthAccount, Agent, AgentSample
from .security import hash_password, verify_password, SecretBox
from .connectors import SUPPORTED, endpoint_hint, test_connection

SESSION_SECRET = os.getenv("THRYVEX_SESSION_SECRET", "").strip()
IS_PRODUCTION = bool(os.getenv("RENDER")) or os.getenv("THRYVEX_ENV") == "production"
if IS_PRODUCTION and len(SESSION_SECRET) < 32:
    raise RuntimeError("Set THRYVEX_SESSION_SECRET to a random value of at least 32 characters.")
if not SESSION_SECRET:
    SESSION_SECRET = "local-development-only-change-before-deployment"

app = FastAPI(title="THRYVEX Infrastructure Intelligence", version="0.3.0")
from .endpoint_governance import router as governance_router
app.include_router(governance_router)
# OAuth / OpenID Connect configuration
oauth = OAuth()

OAUTH_PROVIDERS = {
    "google": {
        "prefix": "GOOGLE",
        "metadata": "https://accounts.google.com/.well-known/openid-configuration",
        "scope": "openid email profile",
    },
    "microsoft": {
        "prefix": "MICROSOFT",
        "metadata": "https://login.microsoftonline.com/common/v2.0/.well-known/openid-configuration",
        "scope": "openid email profile",
    },
}

THRYVEX_BASE_URL = os.getenv("THRYVEX_BASE_URL", "https://thryvex.onrender.com").strip().rstrip("/")

for provider_name, config in OAUTH_PROVIDERS.items():
    prefix = config["prefix"]
    client_id = os.getenv(f"{prefix}_CLIENT_ID", "").strip()
    client_secret = os.getenv(f"{prefix}_CLIENT_SECRET", "").strip()

    if client_id and client_secret:
        oauth.register(
            name=provider_name,
            client_id=client_id,
            client_secret=client_secret,
            server_metadata_url=config["metadata"],
            client_kwargs={"scope": config["scope"]},
        )
app.add_middleware(
    SessionMiddleware,
    secret_key=SESSION_SECRET,
    same_site="lax",
    https_only=IS_PRODUCTION,
    # Browser-session cookie: closing the browser ends the login session.
    # Do not persist authenticated cookies for 14 days across machine restarts.
    max_age=None,
)
app.mount("/static", StaticFiles(directory=Path(__file__).parent / "static"), name="static")
templates = Jinja2Templates(directory=Path(__file__).parent / "templates")
box = SecretBox(DATA_DIR)
STARTED = time.time()

@app.on_event("startup")
def startup():
    init_db()
    # Explicit demo operators requested for the endpoint-governance demonstration.
    # Change these demo passwords before exposing a production environment.
    demo_operators = [
        ("admin@sentinelproc.local", "Sentinel Administrator", "Admin@2026", "admin"),
        ("analyst@sentinelproc.local", "Security Analyst", "Sentinel@2026", "analyst"),
    ]
    from .endpoint_governance import OPERATORS
    with SessionLocal() as db:
        for email, display_name, password, role in demo_operators:
            user = db.scalar(select(User).where(User.email == email))
            if user is None:
                user = User(
                    email=email,
                    display_name=display_name,
                    password_hash=hash_password(password),
                )
                db.add(user)
            OPERATORS[email] = {"name": display_name, "role": role}
        db.commit()

def current_user(request: Request):
    uid = request.session.get("uid")
    if not uid: return None
    with SessionLocal() as db: return db.get(User, uid)

def page(request, name, **ctx):
    user = current_user(request)
    return templates.TemplateResponse(
        request=request,
        name=name,
        context={"user": user, **ctx},
    )

@app.get("/auth/{provider}/start")
async def oauth_start(request: Request, provider: str):
    if provider not in OAUTH_PROVIDERS:
        raise HTTPException(404, "Identity provider not supported.")

    client = oauth.create_client(provider)
    if client is None:
        return RedirectResponse(f"/login?oauth_error={provider}_not_configured", status_code=303)

    callback_url = f"{THRYVEX_BASE_URL}/auth/{provider}/callback"
    return await client.authorize_redirect(request, callback_url)


@app.get("/auth/{provider}/callback")
async def oauth_callback(request: Request, provider: str):
    if provider not in OAUTH_PROVIDERS:
        raise HTTPException(404, "Identity provider not supported.")

    client = oauth.create_client(provider)
    if client is None:
        return RedirectResponse(f"/login?oauth_error={provider}_not_configured", status_code=303)

    try:
        callback_url = f"{THRYVEX_BASE_URL}/auth/{provider}/callback"
        token = await client.authorize_access_token(request)
        identity = token.get("userinfo")
        if not identity:
            identity = await client.userinfo(token=token)

        provider_user_id = str(identity.get("sub") or "").strip()
        email = str(identity.get("email") or identity.get("preferred_username") or "").strip().lower()
        display_name = str(identity.get("name") or identity.get("given_name") or "").strip()

        if not provider_user_id or not re.fullmatch(r"[^@\s]+@[^\s]+\.[^\s]+", email):
            return RedirectResponse("/login?oauth_error=profile_incomplete", status_code=303)

        # Google explicitly supplies email_verified. Microsoft OIDC identities are
        # accepted by their stable subject; never use a matching email to silently
        # take over an existing password-based account.
        if provider == "google" and identity.get("email_verified") is not True:
            return RedirectResponse("/login?oauth_error=email_unverified", status_code=303)

        with SessionLocal() as db:
            linked = db.scalar(
                select(OAuthAccount).where(
                    OAuthAccount.provider == provider,
                    OAuthAccount.provider_user_id == provider_user_id,
                )
            )

            if linked:
                user = db.get(User, linked.user_id)
                if user is None:
                    return RedirectResponse("/login?oauth_error=account_unavailable", status_code=303)
            else:
                existing_user = db.scalar(select(User).where(User.email == email))
                if existing_user:
                    return RedirectResponse("/login?oauth_error=account_exists", status_code=303)
                if not display_name:
                    display_name = email.split("@", 1)[0][:120]
                request.session["pending_oauth"] = {
                    "provider": provider,
                    "provider_user_id": provider_user_id,
                    "email": email,
                    "display_name": display_name[:120],
                }
                return RedirectResponse(
                    "/signup?email=" + quote(email, safe="") + "&name=" + quote(display_name[:120], safe=""),
                    status_code=303,
                )

            request.session.clear()
            request.session["uid"] = user.id

        return RedirectResponse("/console", status_code=303)

    except Exception:
        # Do not expose provider tokens or internal exception details to the browser.
        return RedirectResponse("/login?oauth_error=authentication_failed", status_code=303)


@app.get("/", response_class=HTMLResponse)
def home(request: Request): return page(request, "landing.html")

@app.get("/signup", response_class=HTMLResponse)
def signup_page(request: Request):
    pending = request.session.get("pending_oauth") or {}
    return page(request, "auth.html", mode="signup", error=None,
                prefill_email=pending.get("email") or request.query_params.get("email", ""),
                prefill_name=pending.get("display_name") or request.query_params.get("name", ""))


@app.post("/signup")
def signup(request: Request, display_name: str = Form(...), email: str = Form(...), password: str = Form(...)):
    display_name = " ".join(display_name.strip().split())
    email = email.strip().lower()
    pending = request.session.get("pending_oauth") or None
    def signup_error(message):
        return page(request, "auth.html", mode="signup", error=message,
                    prefill_email=pending.get("email", "") if pending else email,
                    prefill_name=pending.get("display_name", "") if pending else display_name)
    if not display_name or len(display_name) > 120:
        return signup_error("Enter your name (up to 120 characters).")
    if not re.fullmatch(r"[^@\s]+@[^\s]+\.[^\s]+", email):
        return signup_error("Enter a valid email.")
    if pending and pending.get("email") != email:
        return signup_error("Use the same verified email returned by your identity provider.")
    if len(password) < 12:
        return signup_error("Use at least 12 characters.")
    with SessionLocal() as db:
        if db.scalar(select(User).where(User.email == email)):
            return signup_error("An account with that email already exists. Sign in instead.")
        user = User(display_name=display_name, email=email, password_hash=hash_password(password))
        db.add(user)
        db.flush()
        if pending:
            db.add(OAuthAccount(user_id=user.id, provider=pending["provider"],
                                provider_user_id=pending["provider_user_id"], email=email))
        db.commit()
        db.refresh(user)
        from .endpoint_governance import OPERATORS
        OPERATORS[email] = {"name": display_name, "role": "analyst"}
        request.session.clear()
        request.session["uid"] = user.id
    return RedirectResponse("/console", status_code=303)


@app.get("/login", response_class=HTMLResponse)
def login_page(request: Request):
    return page(request, "auth.html", mode="login", error=None, prefill_email="")


@app.post("/login")
def login(request: Request, email: str = Form(...), password: str = Form(...)):
    email = email.strip().lower()
    with SessionLocal() as db:
        user = db.scalar(select(User).where(User.email == email))
        if user is None and re.fullmatch(r"[^@\s]+@[^\s]+\.[^\s]+", email):
            return RedirectResponse("/signup?email=" + quote(email, safe=""), status_code=303)
        if not user or not verify_password(password, user.password_hash):
            return page(request, "auth.html", mode="login", error="Email or password is incorrect.", prefill_email=email)
        request.session.clear()
        request.session["uid"] = user.id
    return RedirectResponse("/console", status_code=303)


@app.post("/auth/phone/verify")
def phone_otp_verify(request: Request, email: str = Form(...), phone: str = Form(...), otp: str = Form(...)):
    email = email.strip().lower()
    phone = re.sub(r"[\s()-]", "", phone.strip())
    if not re.fullmatch(r"\+?[1-9]\d{7,14}", phone):
        return page(request, "auth.html", mode="login", error="Enter a valid phone number.", prefill_email=email)
    if email not in {"admin@sentinelproc.local", "analyst@sentinelproc.local"}:
        return page(request, "auth.html", mode="login", error="Phone OTP is available only for the seeded demo operators.", prefill_email=email)
    if otp.strip() != "739204":
        return page(request, "auth.html", mode="login", error="The demo OTP is incorrect.", prefill_email=email)
    with SessionLocal() as db:
        user = db.scalar(select(User).where(User.email == email))
        if user is None:
            return RedirectResponse("/signup?email=" + quote(email, safe=""), status_code=303)
        request.session.clear()
        request.session["uid"] = user.id
    return RedirectResponse("/console", status_code=303)


@app.post("/logout")
def logout(request: Request):
    request.session.clear()
    return RedirectResponse("/", status_code=303)

@app.get("/console", response_class=HTMLResponse)
def console(request: Request):
    if current_user(request) is None:
        return RedirectResponse("/login", status_code=303)
    return RedirectResponse("/console/overview", status_code=303)


GOVERNANCE_MODULES = [
    ("overview", "Overview", "◈"),
    ("processes", "Processes", "▤"),
    ("services", "Services & Startup", "⌘"),
    ("rules", "Detection Rules", "⌁"),
    ("governance", "Governance", "◇"),
]


@app.get("/console/{module}", response_class=HTMLResponse)
def governance_page(request: Request, module: str):
    user = current_user(request)
    if user is None:
        return RedirectResponse("/login", status_code=303)
    valid = [item[0] for item in GOVERNANCE_MODULES]
    if module not in valid:
        raise HTTPException(404, "Governance page not found.")
    from .endpoint_governance import OPERATORS, DEMO_ENDPOINTS, CURRENT_ENDPOINT
    email = user.email.lower()
    role = OPERATORS.get(email, {}).get("role", "analyst")
    return page(
        request,
        "governance.html",
        display_name=user.display_name or email.split("@")[0],
        module=module,
        page_title=dict((item[0], item[1]) for item in GOVERNANCE_MODULES)[module],
        page_index=valid.index(module),
        modules=GOVERNANCE_MODULES,
        role=role,
        endpoint=request.session.get("current_endpoint", CURRENT_ENDPOINT),
        endpoints=DEMO_ENDPOINTS,
    )

@app.get("/api/health")
def health():
    return {"status":"ok","service":"THRYVEX","version":app.version,"uptime_seconds":round(time.time()-STARTED)}

@app.get("/api/metrics/local")
def local_metrics(request: Request):
    if not current_user(request): raise HTTPException(401, "Sign in required")
    vm = psutil.virtual_memory(); disk = psutil.disk_usage(str(DATA_DIR.anchor or "/"))
    return {"source":"local_thryvex_host","cpu_percent":psutil.cpu_percent(interval=0.25),"memory_percent":vm.percent,
            "memory_used_gb":round(vm.used/1024**3,2),"memory_total_gb":round(vm.total/1024**3,2),
            "disk_percent":disk.percent,"uptime_seconds":round(time.time()-psutil.boot_time()),
            "sampled_at":datetime.now(timezone.utc).isoformat()}

def owned_connection(db, uid, cid):
    item = db.get(Connection, cid)
    if not item or item.owner_id != uid: raise HTTPException(404, "Connection not found")
    return item

@app.get("/api/connections")
def list_connections(request: Request):
    user = current_user(request)
    if not user: raise HTTPException(401, "Sign in required")
    with SessionLocal() as db:
        rows = db.scalars(select(Connection).where(Connection.owner_id == user.id).order_by(Connection.id.desc())).all()
        return [{"id":x.id,"name":x.name,"kind":x.kind,"purpose":x.purpose,"endpoint":x.endpoint_hint,"status":x.status,
                 "last_checked":x.last_checked.isoformat() if x.last_checked else None} for x in rows]

@app.post("/api/connections")
async def add_connection(request: Request):
    user = current_user(request)
    if not user: raise HTTPException(401, "Sign in required")
    data = await request.json()
    name, kind, uri = str(data.get("name","")).strip(), str(data.get("kind","")).lower(), str(data.get("uri","")).strip()
    purpose = str(data.get("purpose", "general")).strip().lower()
    allowed_purposes = {"core", "cache", "search", "event_store", "analytics", "general"}
    if not name or len(name)>120: raise HTTPException(400,"Connection name is required (max 120 characters).")
    if kind not in SUPPORTED: raise HTTPException(400,"Unsupported database type.")
    if purpose not in allowed_purposes: raise HTTPException(400,"Unsupported database purpose.")
    purpose_engines = {
        "core": {"postgresql"},
        "cache": {"redis"},
        "search": {"elasticsearch"},
        "event_store": {"cassandra"},
        "analytics": {"clickhouse"},
    }
    required_engines = purpose_engines.get(purpose)
    if required_engines and kind not in required_engines:
        expected = next(iter(required_engines))
        raise HTTPException(400, f"The {purpose.replace('_', ' ')} role requires {expected}.")
    if not uri or len(uri)>2048: raise HTTPException(400,"A valid connection URI is required.")
    with SessionLocal() as db:
        row = Connection(owner_id=user.id,name=name,kind=kind,purpose=purpose,endpoint_hint=endpoint_hint(uri),secret_ciphertext=box.encrypt(uri))
        db.add(row); db.commit(); db.refresh(row)
        return {"id":row.id,"name":row.name,"kind":row.kind,"purpose":row.purpose,"endpoint":row.endpoint_hint,"status":row.status}

@app.post("/api/connections/{cid}/test")
def check_connection(cid: int, request: Request):
    user = current_user(request)
    if not user: raise HTTPException(401,"Sign in required")
    with SessionLocal() as db:
        row = owned_connection(db,user.id,cid)
        try:
            result = test_connection(row.kind, box.decrypt(row.secret_ciphertext))
            row.status = "connected"
        except Exception as exc:
            # Driver exceptions can contain connection URLs or usernames. Keep details
            # server-side and return a credential-safe message to the browser.
            print(f"THRYVEX connection check failed for connection {row.id}: {type(exc).__name__}")
            result = {
                "ok": False,
                "message": f"Connection failed ({type(exc).__name__}). Check the engine, endpoint, credentials, network access and TLS settings.",
            }
            row.status = "error"
        row.last_checked = datetime.now(timezone.utc); db.commit()
        return {**result,"status":row.status,"checked_at":row.last_checked}

@app.delete("/api/connections/{cid}")
def delete_connection(cid: int, request: Request):
    user = current_user(request)
    if not user: raise HTTPException(401,"Sign in required")
    with SessionLocal() as db:
        row=owned_connection(db,user.id,cid); db.delete(row); db.commit()
    return {"deleted":True}

@app.get("/api/overview")
def overview(request: Request):
    user = current_user(request)
    if not user: raise HTTPException(401,"Sign in required")
    with SessionLocal() as db:
        rows=db.scalars(select(Connection).where(Connection.owner_id==user.id)).all()
    return {"connections":len(rows),"connected":sum(x.status=="connected" for x in rows),
            "errors":sum(x.status=="error" for x in rows),"planned_integrations":["Windows remote agent","Linux remote agent","AWS","Azure","Google Cloud","Docker","Kubernetes"]}


@app.get("/api/agents")
def _utc_aware(value):
    if value is None:
        return None
    # SQLite returns naive datetimes even when timezone=True; treat stored UTC
    # values as UTC so agent status works consistently on SQLite and PostgreSQL.
    return value.replace(tzinfo=timezone.utc) if value.tzinfo is None else value.astimezone(timezone.utc)


def _agent_is_online(last_seen, now_utc=None):
    seen = _utc_aware(last_seen)
    now_value = _utc_aware(now_utc) or datetime.now(timezone.utc)
    return bool(seen and 0 <= (now_value - seen).total_seconds() <= 180)


@app.get("/api/agents")
def list_agents(request: Request):
    user = current_user(request)
    if not user: raise HTTPException(401, "Sign in required")
    with SessionLocal() as db:
        rows = db.scalars(select(Agent).where(Agent.owner_id == user.id).order_by(Agent.id.desc())).all()
        result = []
        for a in rows:
            result.append({
                "id": a.id, "name": a.name,
                "status": "online" if _agent_is_online(a.last_seen) else "offline",
                "last_seen": _utc_aware(a.last_seen).isoformat() if a.last_seen else None,
                "created_at": _utc_aware(a.created_at).isoformat() if a.created_at else None,
            })
        return result


@app.post("/api/agents")
async def create_agent(request: Request):
    user = current_user(request)
    if not user: raise HTTPException(401, "Sign in required")
    data = await request.json()
    name = " ".join(str(data.get("name", "")).split())
    if not name or len(name) > 120:
        raise HTTPException(400, "Agent name is required (max 120 characters).")
    token = secrets.token_urlsafe(32)
    token_hash = hashlib.sha256(token.encode()).hexdigest()
    with SessionLocal() as db:
        agent = Agent(owner_id=user.id, name=name, token_hash=token_hash)
        db.add(agent); db.commit(); db.refresh(agent)
        return {
            "id": agent.id, "name": agent.name, "status": agent.status,
            "token": token,
            "warning": "Copy this token now. It is shown only once and cannot be recovered.",
        }


@app.delete("/api/agents/{agent_id}")
def revoke_agent(agent_id: int, request: Request):
    user = current_user(request)
    if not user: raise HTTPException(401, "Sign in required")
    with SessionLocal() as db:
        agent = db.scalar(select(Agent).where(Agent.id == agent_id, Agent.owner_id == user.id))
        if agent is None: raise HTTPException(404, "Agent not found.")
        db.execute(delete(AgentSample).where(AgentSample.agent_id == agent.id))
        db.delete(agent)
        db.commit()
    return {"revoked": True}


@app.post("/api/agent/heartbeat")
async def agent_heartbeat(request: Request):
    auth = request.headers.get("authorization", "")
    if not auth.startswith("Bearer "):
        raise HTTPException(401, "Agent token required.")
    token = auth[7:].strip()
    if len(token) < 32 or len(token) > 200:
        raise HTTPException(401, "Invalid agent token.")
    token_hash = hashlib.sha256(token.encode()).hexdigest()
    try:
        data = await request.json()
    except Exception:
        raise HTTPException(400, "Invalid JSON payload.")
    try:
        cpu = float(data.get("cpu_percent"))
        memory = float(data.get("memory_percent"))
        disk = float(data.get("disk_percent"))
        processes = int(data.get("process_count"))
    except (TypeError, ValueError):
        raise HTTPException(400, "Metrics must contain numeric CPU, memory, disk and process values.")
    if not all(math.isfinite(v) and 0 <= v <= 100 for v in (cpu, memory, disk)):
        raise HTTPException(400, "CPU, memory and disk percentages must be between 0 and 100.")
    if not 0 <= processes <= 2_000_000:
        raise HTTPException(400, "Invalid process count.")
    hostname = str(data.get("hostname", ""))[:255]
    platform_name = str(data.get("platform", ""))[:120]
    with SessionLocal() as db:
        agent = db.scalar(select(Agent).where(Agent.token_hash == token_hash))
        if agent is None:
            raise HTTPException(401, "Invalid agent token.")
        now_utc = datetime.now(timezone.utc)
        agent.status = "online"
        agent.last_seen = now_utc
        db.add(AgentSample(
            agent_id=agent.id, cpu_percent=cpu, memory_percent=memory,
            disk_percent=disk, process_count=processes,
            hostname=hostname, platform=platform_name, sampled_at=now_utc,
        ))
        # Keep a bounded 30-day history instead of allowing unbounded growth.
        db.execute(delete(AgentSample).where(
            AgentSample.agent_id == agent.id,
            AgentSample.sampled_at < now_utc - timedelta(days=30),
        ))
        db.commit()
        return {"accepted": True, "agent_id": agent.id, "received_at": now_utc.isoformat()}


@app.get("/api/agents/{agent_id}/history")
def agent_history(agent_id: int, request: Request, limit: int = 50):
    user = current_user(request)
    if not user: raise HTTPException(401, "Sign in required")
    if limit < 1 or limit > 200:
        raise HTTPException(400, "History limit must be between 1 and 200.")
    with SessionLocal() as db:
        agent = db.scalar(select(Agent).where(Agent.id == agent_id, Agent.owner_id == user.id))
        if agent is None: raise HTTPException(404, "Agent not found.")
        samples = db.scalars(
            select(AgentSample)
            .where(AgentSample.agent_id == agent.id)
            .order_by(AgentSample.sampled_at.desc())
            .limit(limit)
        ).all()
        return {
            "agent": agent.name,
            "count": len(samples),
            "samples": [{
                "cpu_percent": row.cpu_percent,
                "memory_percent": row.memory_percent,
                "disk_percent": row.disk_percent,
                "process_count": row.process_count,
                "hostname": row.hostname,
                "platform": row.platform,
                "sampled_at": _utc_aware(row.sampled_at).isoformat(),
            } for row in samples],
        }


@app.get("/api/agents/{agent_id}/latest")
def latest_agent_sample(agent_id: int, request: Request):
    user = current_user(request)
    if not user: raise HTTPException(401, "Sign in required")
    with SessionLocal() as db:
        agent = db.scalar(select(Agent).where(Agent.id == agent_id, Agent.owner_id == user.id))
        if agent is None: raise HTTPException(404, "Agent not found.")
        sample = db.scalar(select(AgentSample).where(AgentSample.agent_id == agent.id).order_by(AgentSample.sampled_at.desc()).limit(1))
        if sample is None: return {"agent": agent.name, "status": agent.status, "sample": None}
        return {
            "agent": agent.name,
            "status": "online" if _agent_is_online(agent.last_seen) else "offline",
            "last_seen": _utc_aware(agent.last_seen).isoformat() if agent.last_seen else None,
            "sample": {
                "cpu_percent": sample.cpu_percent, "memory_percent": sample.memory_percent,
                "disk_percent": sample.disk_percent, "process_count": sample.process_count,
                "hostname": sample.hostname, "platform": sample.platform,
                "sampled_at": sample.sampled_at.isoformat(),
            },
        }
