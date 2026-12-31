from app.endpoint_governance import (
    PROCESS_ROWS,
    RULE_ROWS,
    SERVICE_ROWS,
    STARTUP_ROWS,
    _posture,
    _threat_count,
)


def test_seeded_endpoint_contains_expected_anomalies():
    assert any(p["parent"] == "winword.exe" and p["name"] == "powershell.exe" and p["rule"] == "R-01" for p in PROCESS_ROWS)
    assert any(p["parent"] == "services.exe" and p["name"] == "UnknownServiceXYZ.exe" and p["rule"] == "R-03" for p in PROCESS_ROWS)
    assert any(s["flagged"] for s in SERVICE_ROWS)
    assert any(s["status"] == "temp_persistence" for s in STARTUP_ROWS)


def test_anomaly_count_and_posture_follow_enabled_rules():
    previous = {rule["id"]: rule["enabled"] for rule in RULE_ROWS}
    try:
        for rule in RULE_ROWS:
            rule["enabled"] = True
        assert _threat_count() == 4
        assert _posture() == 64

        for rule in RULE_ROWS:
            if rule["id"] == "R-01":
                rule["enabled"] = False
        assert _threat_count() == 3

        for rule in RULE_ROWS:
            if rule["id"] in {"R-02", "R-03", "R-04"}:
                rule["enabled"] = False
        assert _threat_count() == 0
        assert _posture() == 100
    finally:
        for rule in RULE_ROWS:
            rule["enabled"] = previous[rule["id"]]
