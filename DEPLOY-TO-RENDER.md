# THRYVEX public deployment

This repository includes a Render Blueprint (`render.yaml`) for a public FastAPI service and PostgreSQL database.

## Before deploying
1. Push this folder to a GitHub repository you control.
2. In Render, choose **New → Blueprint** and connect that repository.
3. Review the Blueprint resources and deploy.
4. Wait for `/api/health` to report `{"status":"ok", ...}`.
5. Open the generated `https://thryvex.onrender.com` URL (the exact subdomain may differ if already taken).

## Important limitations
- The free web service may sleep when idle and take time to wake.
- Free PostgreSQL availability/retention is subject to Render's current free-tier limits. Do not use this for important production data without checking the current plan and backups.
- The current app's metrics endpoint reports the host running THRYVEX. It does not yet monitor remote Windows machines.
- The existing SSH connector is a read-only reachability/uptime check, not a full remote telemetry agent.
- This deployment does not make the app production-grade. CSRF protection, login throttling, email verification, password reset, audit logging, backup strategy and broader tests remain before real customer use.

## Secrets
The Blueprint generates `THRYVEX_SESSION_SECRET` and `THRYVEX_ENCRYPTION_KEY`. Keep both stable across deploys. Losing or changing the encryption key makes previously stored encrypted connection strings unreadable.
