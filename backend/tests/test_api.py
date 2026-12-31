import pytest

from app import db

DETAILS = {"address": "הרצל 1", "floor": 2, "targetDate": "מרץ", "budgetUnknown": True}


def start(api, **p):
    r = api.post("/api/projects", json={"name": "דנה", "phone": "050-1234567", "consent": True, **p})
    assert r.status_code == 200, r.text
    return "/api/p/" + r.json()["token"]


def act(api, url, **action):
    return api.post(url + "/action", json=action)


def submitted(api):
    url = start(api)
    assert act(api, url, type="set", patch=DETAILS).status_code == 200
    assert api.post(url + "/submit", json={"text": "ראשון"}).json()["status"] == "waiting"
    return url, "/api/admin/projects/" + api.get("/api/admin/projects").json()[0]["id"]


def quote(p, **x):
    return {"version": p["updated_at"], "lines": p["lines"], "marginPct": p["margin_pct"], "note": "", **x}


def test_health(api):
    assert api.get("/api/health").json() == {"ok": True}


def test_from_design_to_approval(owner):
    url, admin = submitted(owner)
    p = owner.get(admin).json()
    assert p["phone"] == "0501234567" and p["measure_request"] == "ראשון" and p["sums"]["total"] == p["total"]
    sent = owner.post(admin + "/send", json=quote(p, note="שלום")).json()
    seen = owner.get(url).json()
    assert seen["total"] == sent["total"] == p["total"] and seen["note"] == "שלום"
    assert owner.post(url + "/approve", json={"total": seen["total"]}).json()["status"] == "approved"
    assert owner.post(admin + "/reopen").status_code == owner.post(admin + "/reject").status_code == 409


def test_customer_never_gets_cost_or_an_unsent_price(owner):
    url, admin = submitted(owner)
    owner.put(admin + "/quote", json=quote(owner.get(admin).json(), note="פנימי"))
    seen = owner.get(url)
    assert not {"lines", "sums", "margin_pct", "gap", "phone", "id"} & seen.json().keys()
    assert seen.json()["total"] is None and "פנימי" not in seen.text


def test_a_changed_price_cannot_be_approved(owner):
    url, admin = submitted(owner)
    p = owner.get(admin).json()
    owner.post(admin + "/send", json=quote(p))
    p2 = owner.post(admin + "/reopen").json()
    assert owner.post(admin + "/send", json=quote(p2, marginPct=50)).status_code == 200
    r = owner.post(url + "/approve", json={"total": p["total"]})
    assert r.status_code == 409 and "התעדכנה" in r.json()["error"]


def test_design_is_locked_until_changes_are_asked(owner):
    url, admin = submitted(owner)
    assert act(owner, url, type="set", patch={"width": 2000}).status_code == 409
    owner.post(admin + "/send", json=quote(owner.get(admin).json()))
    assert owner.post(url + "/changes", json={"text": " "}).status_code == 409
    assert owner.post(url + "/changes", json={"text": "עוד מגירה"}).json()["status"] == "changes"
    assert act(owner, url, type="set", patch={"width": 2000}).json()["design"]["width"] == 2000
    assert owner.post(url + "/submit", json={}).json()["status"] == "waiting"


def test_an_old_price_is_never_sent_for_a_new_design(owner):
    url, admin = submitted(owner)
    owner.post(admin + "/send", json=quote(owner.get(admin).json()))
    asked = owner.post(url + "/changes", json={"text": "רחב יותר"})
    stale = owner.get(admin).json()
    assert asked.json()["status"] == stale["status"] == "changes" and stale["lines"]
    act(owner, url, type="set", patch={"width": 5000})
    fresh = owner.get(admin).json()
    assert fresh["lines"] is None and fresh["total"] is None
    for version in (stale["updated_at"], fresh["updated_at"]):
        assert owner.post(admin + "/send", json={**quote(stale), "version": version}).status_code == 409
    owner.post(url + "/submit", json={})
    assert owner.post(admin + "/send", json=quote(stale)).status_code == 409


def test_odd_input_is_refused_without_a_crash(owner):
    assert owner.post("/api/projects", json={"name": "a\x00b", "phone": "0501234567", "consent": True}).status_code == 422
    url, admin = submitted(owner)
    huge = [{"label": "x", "qty": 100_000, "unitPrice": 1_000_000}]
    assert owner.put(admin + "/quote", json=quote(owner.get(admin).json(), lines=huge)).status_code == 422
    owner.cookies.set("owner", "9" * 5000 + ".x")
    assert owner.get("/api/admin/projects").status_code == 401


def test_submit_checks(api):
    url = start(api)
    assert "חסרים פרטים" in api.post(url + "/submit", json={}).json()["error"]
    act(api, url, type="set", patch={**DETAILS, "height": 1000})
    assert "לא נכנסת" in api.post(url + "/submit", json={}).json()["error"]
    assert api.put(url + "/design", json={"width": 10**9}).status_code == 409


def test_undo_puts_a_whole_design_back(api):
    url = start(api)
    before = api.get(url).json()["design"]
    act(api, url, type="sectionCount", count=5)
    assert api.put(url + "/design", json=before).json()["design"] == before


def test_consent_comes_first(owner):
    assert owner.post("/api/projects", json={"name": "דנה", "phone": "0501234567", "consent": False}).status_code == 409
    url = "/api/p/" + owner.post("/api/admin/projects", json={"name": "דנה", "phone": "0501234567"}).json()["token"]
    assert owner.get(url).json()["consent"] is False
    assert act(owner, url, type="set", patch={"width": 2000}).status_code == 409
    owner.post(url + "/consent")
    assert act(owner, url, type="set", patch={"width": 2000}).status_code == 200


def test_big_project_and_call_requests(owner):
    url = start(owner)
    act(owner, url, type="set", patch={**DETAILS, "width": 5400})
    act(owner, url, type="sectionCount", count=7)
    owner.post(url + "/submit", json={})
    assert owner.get("/api/admin/projects").json()[0]["call_reason"] == "פרויקט גדול"
    other = start(owner)
    assert owner.post(other + "/call", json={}).json()["callAsked"]
    row = owner.get("/api/admin/projects").json()[0]
    assert row["waiting_since"]
    done = owner.post(f"/api/admin/projects/{row['id']}/call-done").json()
    assert (done["call_reason"], done["waiting_since"], done["status"]) == ("", None, "draft")


def test_settings_change_prices_and_missing_price_blocks_sending(owner):
    s = owner.get("/api/admin/settings").json()
    prices, rules = ({x["key"]: x["value"] for x in s[k]} for k in ("prices", "rules"))
    save = lambda **x: owner.put("/api/admin/settings", json={"prices": prices, "rules": rules, **x})  # noqa: E731
    assert save(rules={**rules, "maxHinged": 0}).status_code == 409
    assert save(prices={**prices, "rod": -1}).status_code == 409
    assert save(prices={"rod": 1}).status_code == 409
    assert save(prices={**prices, "vatPct": None}).status_code == 409
    assert save(prices={**prices, "rod": None}).status_code == 200
    url, admin = submitted(owner)
    assert owner.get(url).json()["range"] is None
    p = owner.get(admin).json()
    assert p["total"] is None and "חסר מחיר" in owner.post(admin + "/send", json=quote(p)).json()["error"]
    lines = [{**x, "unitPrice": x["unitPrice"] or 60} for x in p["lines"]]
    assert owner.post(admin + "/send", json=quote(p, lines=lines)).json()["status"] == "sent"


@pytest.mark.parametrize("method, path", [("get", "projects"), ("post", "projects"), ("get", "settings"), ("put", "settings"),
                                          ("get", "projects/00000000-0000-0000-0000-000000000000")])
def test_owner_area_needs_login(api, method, path):
    assert getattr(api, method)("/api/admin/" + path).status_code == 401


def test_login_and_limits(api):
    assert [api.post("/api/login", json={"password": "x"}).status_code for _ in range(11)] == [403] * 10 + [429]


def test_unknown_link(owner):
    assert owner.get("/api/p/nope").status_code == 409
    assert owner.get("/api/admin/projects/nope").status_code == 422


def test_listing_says_since_when_a_request_has_its_status(owner):
    _, admin = submitted(owner)
    since = lambda: owner.get("/api/admin/projects").json()[0]["status_since"]
    waiting = since()
    p = owner.put(admin + "/quote", json=quote(owner.get(admin).json(), note="טיוטה")).json()
    assert since() == waiting  # an edit is not a new status
    owner.post(admin + "/send", json=quote(p))
    assert since() > waiting
    assert owner.get("/api/admin/projects").json()[0]["status_since_estimated"] is False
    # Requests from before the column existed: estimated from the last change, and said so.
    db.query("update projects set status_since = null")
    row = owner.get("/api/admin/projects").json()[0]
    assert row["status_since_estimated"] is True and row["status_since"] == owner.get(admin).json()["updated_at"]


def test_catalog_is_priced_by_the_rules_and_shows_no_cost(owner):
    models = owner.get("/api/catalog").json()
    assert len({m["id"] for m in models}) == len(models) >= 3
    assert all(m.keys() == {"id", "name", "blurb", "design", "geometry", "range"} for m in models)
    first = models[0]["range"]
    s = owner.get("/api/admin/settings").json()
    prices, rules = ({x["key"]: x["value"] for x in s[k]} for k in ("prices", "rules"))
    owner.put("/api/admin/settings", json={"prices": {**prices, "labor": prices["labor"] * 2}, "rules": rules})
    assert owner.get("/api/catalog").json()[0]["range"]["low"] > first["low"]
    owner.put("/api/admin/settings", json={"prices": {**prices, "labor": None}, "rules": rules})
    assert all(m["range"] is None for m in owner.get("/api/catalog").json())
