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


## Google and Microsoft sign-in

The login page supports Google and Microsoft OpenID Connect sign-in. Register both as **Web** applications and configure this exact production redirect URI in each provider console:

`https://thryvex.onrender.com/auth/google/callback` (Google)

`https://thryvex.onrender.com/auth/microsoft/callback` (Microsoft)

If the Render service uses a different hostname or a custom domain, set `THRYVEX_BASE_URL` to that exact HTTPS origin and register callback URLs using that origin instead.

### Google
1. Open the [Google Cloud Console](https://console.cloud.google.com/).
2. Create/select a project and configure the OAuth consent screen / Google Auth Platform branding and audience.
3. Create an OAuth client ID with application type **Web application**.
4. Add the callback above under **Authorized redirect URIs**.
5. Copy the client ID and client secret into Render as `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.

### Microsoft
1. Open [Microsoft Entra admin center](https://entra.microsoft.com/).
2. Go to **App registrations → New registration**.
3. Choose the account types you want to allow. The current app uses the `common` endpoint, intended for work/school and personal Microsoft accounts when the app registration supports both.
4. Under **Authentication**, add a **Web** platform and the Microsoft callback above as its redirect URI.
5. Under **Certificates & secrets**, create a client secret and copy its value immediately.
6. Add the Application (client) ID as `MICROSOFT_CLIENT_ID` and the secret value as `MICROSOFT_CLIENT_SECRET` in Render.

### Render environment variables
In the THRYVEX Web Service, open **Environment** and add these four values. Do not commit secrets to GitHub or paste them into chat:
- `GOOGLE_CLIENT_ID`
- `GOOGLE_CLIENT_SECRET`
- `MICROSOFT_CLIENT_ID`
- `MICROSOFT_CLIENT_SECRET`

Keep `THRYVEX_SESSION_SECRET` unchanged between deploys. After saving the variables, trigger a deploy/redeploy. Verify each provider by completing a real sign-in and confirming the browser reaches `/console`.

### Account matching safety
OAuth identities are stored by provider and stable provider subject. If a password-based THRYVEX account already uses the same email address, the app deliberately refuses to silently link it. Sign in with the existing password account first; automatic email-based account takeover is not allowed.
