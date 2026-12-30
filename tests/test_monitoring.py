from datetime import datetime, timedelta, timezone

from app.main import _agent_is_online, _utc_aware


def test_sqlite_naive_timestamp_is_treated_as_utc():
    value = datetime(2026, 12, 30, 10, 0, 0)
    normalized = _utc_aware(value)
    assert normalized.tzinfo == timezone.utc
    assert normalized.hour == 10


def test_recent_agent_is_online_for_naive_and_aware_timestamps():
    now = datetime.now(timezone.utc)
    assert _agent_is_online(now.replace(tzinfo=None), now)
    assert _agent_is_online(now - timedelta(seconds=90), now)


def test_stale_or_future_agent_is_offline():
    now = datetime.now(timezone.utc)
    assert not _agent_is_online(now - timedelta(seconds=181), now)
    assert not _agent_is_online(now + timedelta(seconds=5), now)
