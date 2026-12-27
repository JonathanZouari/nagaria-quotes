import json

import httpx
import pytest
from test_api import start, submitted

from app import db, projects, voice


@pytest.fixture
def openai(monkeypatch):
    """Stands in for OpenAI. Tests never open a real call."""
    calls, timers = [], []
    reply = {"status": 201, "headers": {"location": "/v1/realtime/calls/rtc_1"}}

    def post(url, **x):
        calls.append((url, x))
        return httpx.Response(reply["status"], headers=reply["headers"], text="v=0 answer")

    class Timer:
        def __init__(self, seconds, run, args):
            timers.append((seconds, lambda: run(*args)))

        def start(self):
            pass

    monkeypatch.setenv("OPENAI_API_KEY", "test-key")
    monkeypatch.setattr(voice.httpx, "post", post)
    monkeypatch.setattr(voice.threading, "Timer", Timer)
    post.calls, post.timers, post.reply = calls, timers, reply
    return post


def test_no_key_no_agent(api):
    url = start(api)
    assert api.get(url).json()["voice"] is False
    assert api.post(url + "/voice", json={"sdp": "v=0"}).status_code == 409


def test_a_call_is_opened_saved_and_ended(owner, openai):
    url = start(owner)
    assert owner.get(url).json()["voice"] is True
    r = owner.post(url + "/voice", json={"sdp": "v=0 offer"})
    call = r.json()
    assert call["sdp"] == "v=0 answer" and "test-key" not in r.text + owner.get(url).text
    sent = openai.calls[0][1]["files"]
    assert sent["sdp"][1] == "v=0 offer" and voice.MODEL in sent["session"][1] and "דנה" not in sent["session"][1]
    assert '"width_cm": 240.0' in json.loads(sent["session"][1])["instructions"]

    talk = {"lines": [{"who": "customer", "text": "שניים ארבעים"}], "summary": "ארון ברוחב 240"}
    assert owner.put(f"{url}/voice/{call['id']}", json=talk).status_code == 200
    assert owner.put(f"{start(owner)}/voice/{call['id']}", json=talk).status_code == 409  # another customer's link
    id = next(p["id"] for p in db.query("select id, token from projects") if p["token"] in url)
    seen = owner.get(f"/api/admin/projects/{id}").json()["conversations"]
    assert [(c["lines"], c["summary"]) for c in seen] == [(talk["lines"], talk["summary"])]
    assert "conversations" not in owner.get(url).json()

    seconds, hang_up = openai.timers[0]
    assert seconds > voice.MAX_SECONDS
    hang_up()
    assert openai.calls[-1][0].endswith("/rtc_1/hangup")


@pytest.mark.parametrize("reply", [{"status": 401}, {"headers": {}}])
def test_a_failed_call_is_refused_and_not_counted(api, openai, reply):
    openai.reply.update(reply)
    r = api.post(start(api) + "/voice", json={"sdp": "v=0"})
    assert r.status_code == 409 and "כפתורים" in r.json()["error"]
    assert db.query("select 1 from conversations") == []


def test_calls_are_limited(owner, openai, monkeypatch):
    monkeypatch.setattr(projects, "CALLS_PER_CUSTOMER", 1)
    monkeypatch.setattr(projects, "CALLS_PER_DAY", 2)
    call = lambda url: owner.post(url + "/voice", json={"sdp": "v=0"}).status_code  # noqa: E731
    first = start(owner)
    assert [call(first), call(first), call(start(owner)), call(start(owner))] == [200, 409, 200, 409]
    db.query("truncate conversations")
    assert call(submitted(owner)[0]) == 409  # sent to the carpenter, so the design is locked


def test_every_tool_field_is_a_real_design_field():
    from app.design import Design, Section
    tools = {t["name"]: t["parameters"]["properties"].keys() for t in voice.TOOLS}
    assert {k.removesuffix("_cm") for k in tools["update_wardrobe"]} <= Design().data().keys()
    assert tools["set_section"] - {"number"} <= Section(rod=True, shelves=1, drawers=1).model_dump().keys()
