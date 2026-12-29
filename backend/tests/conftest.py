import os

import pytest

os.environ.update(DATABASE_URL=os.environ.get("TEST_DATABASE_URL", "postgresql://postgres:postgres@127.0.0.1:55422/postgres?options=-crole%3Dnagaria_dev%20-csearch_path%3Ddev"),
                  OWNER_PASSWORD="test-password", SESSION_SECRET="test-secret", INSECURE_COOKIE="1", OPENAI_API_KEY="")

from fastapi.testclient import TestClient  # noqa: E402

from app import auth, db  # noqa: E402
from app.main import app  # noqa: E402

assert "supabase" not in os.environ["DATABASE_URL"], "tests empty the tables"


@pytest.fixture(scope="session")
def server():
    with TestClient(app, raise_server_exceptions=False) as c:
        yield c


@pytest.fixture
def api(server):
    db.query("truncate projects, settings, conversations cascade")
    auth._hits.clear()
    server.cookies.clear()
    return server


@pytest.fixture
def owner(api):
    assert api.post("/api/login", json={"password": "test-password"}).status_code == 200
    return api
