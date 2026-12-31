import base64

import httpx
import openai
import pytest

from app import agent
from app.design import Design
from test_api import start, submitted

JPEG = base64.b64encode(b"\xff\xd8\xff" + b"0" * 100).decode()


def test_photo_is_saved_for_customer_and_owner(owner):
    url = start(owner)
    assert owner.post(url + "/photo", json={"data": JPEG}).json()["hasPhoto"] is True
    assert owner.get(url + "/photo").headers["content-type"] == "image/jpeg"
    pid = owner.get("/api/admin/projects").json()[0]["id"]
    assert owner.get(f"/api/admin/projects/{pid}/photo").content.startswith(b"\xff\xd8\xff")
    owner.cookies.clear()
    assert owner.get(f"/api/admin/projects/{pid}/photo").status_code == 401


@pytest.mark.parametrize("data", ["not base64!", base64.b64encode(b"%PDF-1.4").decode(),
                                  base64.b64encode(b"\xff\xd8\xff" + b"0" * 2_000_001).decode()])
def test_bad_photo_is_refused(api, data):
    assert api.post(start(api) + "/photo", json={"data": data}).status_code in (409, 422)


def test_photo_is_locked_after_sending(owner):
    url, _ = submitted(owner)
    assert owner.post(url + "/photo", json={"data": JPEG}).status_code == 409


# ---------- Noa ----------
def proposal(tone="oak", **over):
    d = Design().data()
    fields = {k: d[k] for k in agent.FIELDS}
    return agent.Proposal(**{**fields, "tone": tone, "reason": "מתאים לחדר", **over})


@pytest.fixture
def model(monkeypatch):
    """Replaces the one call that leaves the server. `replies` are returned in order."""
    monkeypatch.setenv("OPENAI_API_KEY", "test-key")
    calls, replies = [], []

    def ask(system, text, photo, schema):
        calls.append(text)
        reply = replies.pop(0)
        if isinstance(reply, Exception):
            raise reply
        return reply

    monkeypatch.setattr(agent, "ask", ask)
    return type("Model", (), {"calls": calls, "replies": replies})


def with_photo(api):
    url = start(api)
    assert api.post(url + "/photo", json={"data": JPEG}).status_code == 200
    return url


def three(**over):
    return agent.Proposals(wallOk=True, problem="", proposals=[proposal(t, **over) for t in ("walnut", "white", "oak")])


def propose(api, url):
    return api.post(url + "/noa/propose", json={"storage": "תלייה ומגירות"})


BLOCKED = {"width": 600, "sections": [{"rod": False, "shelves": 1, "drawers": 0}] * 10}


def test_three_buildable_priced_proposals(api, model):
    url = with_photo(api)
    before = api.get(url).json()["design"]
    model.replies.append(three())
    got = propose(api, url).json()["proposals"]
    assert [p["patch"]["tone"] for p in got] == ["white", "oak", "walnut"]
    assert all(p["range"] and not [i for i in p["issues"] if i["level"] == "block"] for p in got)
    assert set(got[0]["patch"]) == set(agent.FIELDS)
    assert api.get(url).json()["design"] == before and "תלייה ומגירות" in model.calls[0]


def test_blocked_proposal_is_dropped(api, model):
    model.replies.append(agent.Proposals(wallOk=True, problem="", proposals=[proposal("white", **BLOCKED), proposal("oak")]))
    got = propose(api, with_photo(api)).json()["proposals"]
    assert [p["patch"]["tone"] for p in got] == ["oak"]


def test_one_retry_then_message(api, model):
    model.replies.extend([three(**BLOCKED), three(**BLOCKED)])
    got = propose(api, with_photo(api)).json()
    assert got["proposals"] == [] and got["message"] and len(model.calls) == 2


def test_missing_price_gives_no_proposals(owner, model):
    s = owner.get("/api/admin/settings").json()
    body = {k: {x["key"]: x["value"] for x in s[k]} for k in ("prices", "rules")}
    body["prices"]["processing"] = None
    assert owner.put("/api/admin/settings", json=body).status_code == 200
    model.replies.extend([three(), three()])
    assert propose(owner, with_photo(owner)).json()["proposals"] == []


def test_unclear_photo(api, model):
    model.replies.append(agent.Proposals(wallOk=False, problem="לא רואים קיר בתמונה.", proposals=[]))
    got = propose(api, with_photo(api)).json()
    assert got == {"message": "לא רואים קיר בתמונה.", "proposals": []} and len(model.calls) == 1


def test_propose_needs_a_photo(api, model):
    assert propose(api, start(api)).status_code == 409 and not model.calls


def test_price_words_are_removed(api, model):
    model.replies.append(three(reason="רק 3,000 ₪"))
    assert "₪" not in propose(api, with_photo(api)).text


def more_drawers():
    sections = Design().data()["sections"]
    sections[0]["drawers"] += 1
    return agent.Change(reply="הוספתי מגירה.", design=proposal(sections=sections))


def test_chat_more_drawers(api, model):
    url = start(api)
    before = api.get(url).json()["design"]
    model.replies.append(more_drawers())
    got = api.post(url + "/noa/chat", json={"text": "יותר מגירות"}).json()
    assert got["reply"] == "הוספתי מגירה." and got["proposal"]["patch"]["sections"][0]["drawers"] == 3
    assert api.get(url).json()["design"] == before
    applied = api.post(url + "/action", json={"type": "set", "patch": got["proposal"]["patch"]}).json()
    assert applied["design"]["sections"][0]["drawers"] == 3 and applied["total"] is None


def test_chat_keeps_private_fields(api, model):
    url = start(api)
    api.post(url + "/action", json={"type": "set", "patch": {"address": "הרצל 1", "budget": 9000}})
    model.replies.append(more_drawers())
    got = api.post(url + "/noa/chat", json={"text": "יותר מגירות", "patch": {"address": "x", "width": 3000}}).json()
    assert got["proposal"]["design"]["address"] == "הרצל 1" and got["proposal"]["design"]["budget"] == 9000


def test_model_failure_is_friendly(api, model):
    url = with_photo(api)
    model.replies.append(openai.APITimeoutError(request=httpx.Request("POST", "http://x")))
    r = propose(api, url)
    assert r.status_code == 409 and "נועה" in r.json()["error"] and api.get(url).status_code == 200


def test_noa_locked_after_sending(owner, model):
    url, _ = submitted(owner)
    assert propose(owner, url).status_code == 409
    assert owner.post(url + "/noa/chat", json={"text": "x"}).status_code == 409 and not model.calls


def test_model_calls_are_limited(api, model):
    url = start(api)
    model.replies.extend([agent.Change(reply="אין שינוי.", design=None)] * 20)
    for _ in range(20):
        assert api.post(url + "/noa/chat", json={"text": "x"}).status_code == 200
    assert api.post(url + "/noa/chat", json={"text": "x"}).status_code == 429 and len(model.calls) == 20


def test_fake_is_refused_on_railway(monkeypatch):
    monkeypatch.delenv("OPENAI_API_KEY", raising=False)
    monkeypatch.setenv("NOA_FAKE", "1")
    assert agent.available()
    monkeypatch.setenv("RAILWAY_ENVIRONMENT_NAME", "production")
    assert not agent.available()


def test_fake_answers(api, monkeypatch):
    monkeypatch.delenv("OPENAI_API_KEY", raising=False)
    monkeypatch.setenv("NOA_FAKE", "1")
    url = with_photo(api)
    assert len(propose(api, url).json()["proposals"]) == 3
    got = api.post(url + "/noa/chat", json={"text": "יותר מגירות"}).json()
    assert got["proposal"]["patch"]["sections"][0]["drawers"] == 3


def test_busy_model_does_not_queue(api, model):
    url = start(api)
    taken = [agent.SLOTS.acquire(blocking=False) for _ in range(agent.IN_FLIGHT)]
    try:
        r = api.post(url + "/noa/chat", json={"text": "x"})
        assert all(taken) and r.status_code == 409 and "עסוקה" in r.json()["error"] and not model.calls
    finally:
        for _ in taken:
            agent.SLOTS.release()


def test_model_calls_are_limited_per_address(api, model):
    urls = [start(api) for _ in range(3)]
    model.replies.extend([agent.Change(reply="אין שינוי.", design=None)] * 40)
    for url in urls[:2]:
        for _ in range(20):
            assert api.post(url + "/noa/chat", json={"text": "x"}).status_code == 200
    assert api.post(urls[2] + "/noa/chat", json={"text": "x"}).status_code == 429 and len(model.calls) == 40
