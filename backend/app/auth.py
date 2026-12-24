import hashlib
import hmac
import os
import time

COOKIE = "owner"
MAX_AGE = 30 * 86400


def _env(name: str) -> str:
    value = os.environ.get(name)
    if not value:
        raise RuntimeError(f"{name} is not configured")
    return value


def check_config() -> None:
    for name in ("OWNER_PASSWORD", "SESSION_SECRET"):
        _env(name)


def _sign(exp: str) -> str:
    # The password is part of the key, so changing it signs everyone out.
    key = (_env("SESSION_SECRET") + _env("OWNER_PASSWORD")).encode()
    return hmac.new(key, exp.encode(), hashlib.sha256).hexdigest()


def password_ok(given: str) -> bool:
    return hmac.compare_digest(given.encode(), _env("OWNER_PASSWORD").encode())


def make_session(now: float | None = None) -> str:
    exp = str(int((now or time.time()) + MAX_AGE))
    return f"{exp}.{_sign(exp)}"


def session_ok(value: str | None, now: float | None = None) -> bool:
    exp, _, mac = (value or "").partition(".")
    if len(exp) > 12 or not (exp.isascii() and exp.isdigit()) or int(exp) <= (now or time.time()):
        return False
    return hmac.compare_digest(mac.encode(), _sign(exp).encode())


_hits: dict[str, list[float]] = {}


def allow(key: str, limit: int, window: float, now: float | None = None) -> bool:
    # shortcut: counts in one process's memory; move to the database when there is more than one server.
    now = time.time() if now is None else now
    if len(_hits) > 5000:
        _hits.clear()
    recent = [t for t in _hits.get(key, []) if now - t < window]
    _hits[key] = [*recent, now][-limit - 1:]
    return len(recent) < limit
