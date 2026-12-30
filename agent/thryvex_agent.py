"""THRYVEX endpoint telemetry agent.

Runs on a managed Windows/Linux endpoint and sends aggregate system metrics only.
It does not collect process command lines, files, credentials, or execute remote commands.
"""
import json
import os
import platform
import time
import urllib.error
import urllib.request

import psutil

BASE_URL = os.environ.get("THRYVEX_URL", "").rstrip("/")
TOKEN = os.environ.get("THRYVEX_AGENT_TOKEN", "")
INTERVAL = max(30, min(300, int(os.environ.get("THRYVEX_INTERVAL_SECONDS", "60"))))


def collect():
    memory = psutil.virtual_memory()
    disk_path = os.path.abspath(os.sep)
    disk = psutil.disk_usage(disk_path)
    return {
        "cpu_percent": psutil.cpu_percent(interval=1),
        "memory_percent": memory.percent,
        "disk_percent": disk.percent,
        "process_count": len(psutil.pids()),
        "hostname": platform.node()[:255],
        "platform": platform.platform()[:120],
    }


def send(sample):
    payload = json.dumps(sample).encode("utf-8")
    request = urllib.request.Request(
        BASE_URL + "/api/agent/heartbeat",
        data=payload,
        headers={
            "Authorization": "Bearer " + TOKEN,
            "Content-Type": "application/json",
            "User-Agent": "THRYVEX-Agent/1.0",
        },
        method="POST",
    )
    with urllib.request.urlopen(request, timeout=15) as response:
        return response.status


def main():
    if not BASE_URL.startswith("https://"):
        raise SystemExit("THRYVEX_URL must be an HTTPS deployment URL.")
    if len(TOKEN) < 32:
        raise SystemExit("Set THRYVEX_AGENT_TOKEN to the one-time token created in THRYVEX.")
    print("THRYVEX endpoint agent started. Press Ctrl+C to stop.")
    while True:
        try:
            status = send(collect())
            print("Telemetry accepted:", status)
        except (urllib.error.URLError, TimeoutError, ValueError) as exc:
            print("Telemetry delivery failed:", type(exc).__name__)
        time.sleep(INTERVAL)


if __name__ == "__main__":
    main()
