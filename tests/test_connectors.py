from app.connectors import endpoint_hint

def test_endpoint_hint_hides_credentials():
    hint = endpoint_hint("postgresql://secret:password@db.example:5432/app")
    assert hint == "postgresql://db.example:5432"
    assert "secret" not in hint and "password" not in hint
