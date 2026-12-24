import pytest

import seed
from app import db, projects


def test_seed_covers_every_status_and_keeps_real_customers(owner):
    projects.create("לקוח אמיתי", "052-1234567", True)
    seed.seed()
    assert seed.seed() == len(seed.CUSTOMERS)  # a second run replaces, it does not duplicate
    rows = db.query("select * from projects")
    assert len(rows) == len(seed.CUSTOMERS) + 1
    assert {r["status"] for r in rows} == {"draft", "waiting", "sent", "changes", "approved", "rejected"}
    assert any(r["call_reason"] == "פרויקט גדול" for r in rows)
    for r in rows:
        assert r["created_at"] <= (r["sent_at"] or r["updated_at"]) <= r["updated_at"]
        assert (r["total"] or 0) > 0 or r["status"] == "draft"
        assert owner.get(f"/api/admin/projects/{r['id']}").status_code == 200
        assert owner.get(f"/api/p/{r['token']}").status_code == 200


def test_seed_refuses_production(api, monkeypatch):
    monkeypatch.setattr(seed, "ALLOWED", {"another area"})
    with pytest.raises(SystemExit):
        seed.seed()
    assert db.query("select 1 from projects") == []
