# THRYVEX build status

## Included in this package
- FastAPI web application with landing, signup, login and authenticated console routes.
- Separate cinematic 3D infrastructure scene on the landing page and 3D server-aisle authentication scene.
- Premium responsive landing/auth visual refresh inspired by the supplied reference.
- Database connection registry and connection checks from the existing project.
- Local host resource metrics endpoint, explicitly labelled as metrics for the machine running the web app.
- Production session-secret validation and encrypted connection-string storage.
- Fernet key derivation for Render-generated environment secrets.

## Not yet implemented (do not market as active)
- Windows endpoint agent and live Windows process/service telemetry.
- Remote fleet telemetry ingestion, persistent event pipeline and alert delivery.
- Cloud-provider collectors, Kubernetes/Docker monitoring, MFA/SSO and enterprise multi-tenancy.
- Clean standalone cinematic MP4 footage. The landing page accepts `app/static/media/thryvex-hero.mp4`; until supplied, the designed poster and procedural 3D scene remain visible.

This is a deployable early web foundation, not a finished enterprise endpoint-monitoring product.
