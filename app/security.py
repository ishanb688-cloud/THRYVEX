import base64, hashlib, hmac, os, secrets
from pathlib import Path
from cryptography.fernet import Fernet

def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    rounds = 310_000
    digest = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, rounds)
    return f"pbkdf2_sha256${rounds}${base64.urlsafe_b64encode(salt).decode()}${base64.urlsafe_b64encode(digest).decode()}"

def verify_password(password: str, encoded: str) -> bool:
    try:
        scheme, rounds, salt, expected = encoded.split("$")
        if scheme != "pbkdf2_sha256":
            return False
        actual = hashlib.pbkdf2_hmac("sha256", password.encode(), base64.urlsafe_b64decode(salt), int(rounds))
        return hmac.compare_digest(base64.urlsafe_b64encode(actual).decode(), expected)
    except Exception:
        return False

class SecretBox:
    def __init__(self, data_dir: Path):
        data_dir.mkdir(parents=True, exist_ok=True)
        configured_key = os.getenv("THRYVEX_ENCRYPTION_KEY", "").strip()
        key_path = data_dir / "secret.key"
        if configured_key:
            candidate = configured_key.encode()
            try:
                Fernet(candidate)
                key = candidate
            except (ValueError, TypeError):
                # Render generateValue creates a random string, not a Fernet key.
                # Derive a stable Fernet-compatible key from that secret.
                key = base64.urlsafe_b64encode(hashlib.sha256(candidate).digest())
        elif os.getenv("RENDER") or os.getenv("THRYVEX_ENV") == "production":
            raise RuntimeError("THRYVEX_ENCRYPTION_KEY must be set in production.")
        else:
            if not key_path.exists():
                key_path.write_bytes(Fernet.generate_key())
                try:
                    os.chmod(key_path, 0o600)
                except OSError:
                    pass
            key = key_path.read_bytes()
        # Validate key immediately; fail startup rather than failing on first connection.
        self.fernet = Fernet(key)

    def encrypt(self, value: str) -> str:
        return self.fernet.encrypt(value.encode()).decode()

    def decrypt(self, value: str) -> str:
        return self.fernet.decrypt(value.encode()).decode()
