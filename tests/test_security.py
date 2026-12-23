from app.security import hash_password, verify_password

def test_password_hash_roundtrip():
    encoded = hash_password("A-long-test-password-2026!")
    assert encoded != "A-long-test-password-2026!"
    assert verify_password("A-long-test-password-2026!", encoded)
    assert not verify_password("wrong-password", encoded)
