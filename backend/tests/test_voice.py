import httpx
import pytest

from app import db, voice
from app.design import Design
from test_api import DETAILS, act, start

SDP = "v=0\r\no=- 1 1 IN IP4 127.0.0.1\r\n"


@pytest.fixture
def openai(monkeypatch):
    """Stands in for OpenAI and remembers what was sent."""
    sent = []

    def post(url, **k):
        sent.append((url, k))
        hang = url.endswith("/hangup")
        return httpx.Response(200 if hang else 201, text="" if hang else "v=0 answer", headers={} if hang else {"location": "/v1/realtime/calls/rtc_1"})
    monkeypatch.setenv("OPENAI_API_KEY", "test")
    monkeypatch.setattr(voice.httpx, "post", post)
    monkeypatch.setattr(voice, "_later", lambda *_: None)
    return sent


def tool(api, url, name, **args):
    return api.post(url + "/voice/tool", json={"name": name, "args": args})


def test_without_a_key_the_agent_is_hidden(api):
    url = start(api)
    assert api.get(url).json()["voice"] is False
    assert api.post(url + "/voice", json={"sdp": SDP}).status_code == 503


def test_a_call_from_start_to_transcript(owner, openai):
    url = start(owner)
    assert owner.get(url).json()["voice"] is True
    call = owner.post(url + "/voice", json={"sdp": SDP}).json()
    assert call["sdp"] == "v=0 answer" and call["seconds"] == 600 and "rtc_1" not in str(call)
    address, sent = openai[0]
    session = sent["files"]["session"][1]
    assert address == voice.CALLS and "gpt-realtime-2.1" in session and "דנה" not in session and "0501234567" not in session
    said = [{"who": "agent", "text": "שלום"}, {"who": "me", "text": "רוחב שניים ארבעים"}]
    assert owner.post(url + "/voice/end", json={"id": call["id"], "transcript": said}).status_code == 200
    assert openai[-1][0].endswith("/rtc_1/hangup")
    owner.post(url + "/voice/end", json={"id": call["id"], "transcript": [{"who": "me", "text": "אחר"}]})
    admin = "/api/admin/projects/" + owner.get("/api/admin/projects").json()[0]["id"]
    assert [t["transcript"] for t in owner.get(admin).json()["talks"]] == [said]
    assert "talks" not in owner.get(url).json()


def test_only_the_right_link_ends_a_call(api, openai):
    mine, other = start(api), start(api)
    call = api.post(mine + "/voice", json={"sdp": SDP}).json()
    api.post(other + "/voice/end", json={"id": call["id"], "transcript": [{"who": "me", "text": "x"}]})
    assert db.query("select ended_at, transcript from voice_calls") == [{"ended_at": None, "transcript": []}]


def test_a_new_call_closes_the_old_one(api, openai):
    url = start(api)
    for _ in range(2):
        assert api.post(url + "/voice", json={"sdp": SDP}).status_code == 200
    assert [a.endswith("/hangup") for a, _ in openai] == [False, True, False]
    assert db.query("select count(*) as n from voice_calls where ended_at is null")[0]["n"] == 1


def test_monthly_limit(api, openai, monkeypatch):
    monkeypatch.setenv("VOICE_MONTHLY_MINUTES", "15")
    a, b = start(api), start(api)
    assert api.post(a + "/voice", json={"sdp": SDP}).status_code == 200
    assert api.post(b + "/voice", json={"sdp": SDP}).status_code == 503  # the open call holds its 10 minutes
    db.query("update voice_calls set ended_at = started_at + interval '4 minutes'")
    assert api.post(b + "/voice", json={"sdp": SDP}).status_code == 200


def test_openai_failure_leaves_nothing_behind(api, openai, monkeypatch, caplog):
    url = start(api)
    refusal = httpx.Response(401, json={"error": {"code": "invalid_api_key", "message": "Incorrect key: sk-secret"}})
    monkeypatch.setattr(voice.httpx, "post", lambda *a, **k: refusal)
    r = api.post(url + "/voice", json={"sdp": SDP})
    assert r.status_code == 503 and r.json()["error"] == voice.BUSY
    assert db.query("select 1 from voice_calls") == [] and "invalid_api_key" in caplog.text and "sk-secret" not in caplog.text

    def down(*a, **k):
        raise httpx.ConnectTimeout("slow")
    monkeypatch.setattr(voice.httpx, "post", down)
    assert api.post(url + "/voice", json={"sdp": SDP}).status_code == 503


def test_two_starts_at_once_leave_one_call(api, openai, monkeypatch):
    url, post = start(api), voice.httpx.post

    def slow(address, **k):  # a second start arrives while the first still waits for OpenAI
        if address == voice.CALLS:
            db.query("update voice_calls set ended_at = now()")
        return post(address, **k)
    monkeypatch.setattr(voice.httpx, "post", slow)
    r = api.post(url + "/voice", json={"sdp": SDP})
    assert r.status_code == 503 and "sdp" not in r.json() and openai[-1][0].endswith("/rtc_1/hangup")


def test_hanging_up_is_tried_again(api, openai, monkeypatch):
    url, again = start(api), []
    api.post(url + "/voice", json={"sdp": SDP})
    id, answer = db.query("select id from voice_calls")[0]["id"], [500]
    monkeypatch.setattr(voice, "_later", lambda _, left: again.append(left))
    monkeypatch.setattr(voice.httpx, "post", lambda *a, **k: httpx.Response(answer[0], json={}))
    voice._hang_up(id)
    assert again == [30] and db.query("select ended_at from voice_calls")[0]["ended_at"] is None
    answer[0] = 404  # OpenAI no longer knows the call
    voice._hang_up(id)
    assert again == [30] and db.query("select ended_at from voice_calls")[0]["ended_at"]


def test_a_call_nobody_could_end_is_refused(api, openai, monkeypatch):
    monkeypatch.setattr(voice.httpx, "post", lambda *a, **k: httpx.Response(201, text="v=0"))
    assert api.post(start(api) + "/voice", json={"sdp": SDP}).status_code == 503


def test_one_day_cannot_use_the_whole_month(api, openai):
    url = start(api)
    row = db.query("select id from projects")[0]
    db.query("insert into voice_calls (project_id, started_at, ended_at) select %(id)s, now() - interval '1 hour', now() from generate_series(1, 6)", row)
    assert api.post(url + "/voice", json={"sdp": SDP}).status_code == 503


def test_open_calls_are_limited_again_after_a_restart(api, openai, monkeypatch):
    url, timers = start(api), []
    api.post(url + "/voice", json={"sdp": SDP})
    monkeypatch.setattr(voice, "_later", lambda id, left: timers.append(left))
    voice.resume_limits()
    assert len(timers) == 1 and 590 < timers[0] <= 600
    voice._hang_up(db.query("select id from voice_calls")[0]["id"])
    assert openai[-1][0].endswith("/rtc_1/hangup")


def test_tools_change_the_wardrobe_by_the_same_rules(api):
    url = start(api)
    r = tool(api, url, "update_wardrobe", width_cm=271.5, doors="sliding", tone="walnut", soft_close=False).json()
    d = r["project"]["design"]
    assert (d["width"], d["doors"], d["tone"], d["softClose"], d["height"]) == (2715, "sliding", "walnut", False, 2400)
    assert r["result"]["width_cm"] == "271.5" and r["result"]["price_range_ils"] and r["result"]["warnings"]
    assert tool(api, url, "set_section_count", count=4).json()["result"]["sections_from_right"][3]["section"] == 4
    d = tool(api, url, "update_section", section=1, hanging_rod=False, shelves=3, drawers=0).json()["project"]["design"]
    assert d["sections"][0] == {"rod": False, "shelves": 3, "drawers": 0}
    d = tool(api, url, "update_details", address="הרצל 1", floor=0, target_date="מרץ", budget=9000).json()
    assert d["result"]["missing_details"] == [] and "הרצל" not in str(d["result"]) and d["project"]["design"]["budget"] == 9000
    d = tool(api, url, "update_details", budget_unknown=True).json()["project"]["design"]
    assert d["budget"] is None and d["budgetUnknown"]
    for secret in ("cost", "profit", "margin", "lines"):
        assert secret not in str(d)
    assert api.get(url).json()["design"] == d


@pytest.mark.parametrize("name, args, words", [
    ("update_wardrobe", {"width_cm": 9000}, "בין 60 ל־600"), ("update_wardrobe", {"width_cm": "רחב"}, "width_cm"),
    ("update_wardrobe", {"width_cm": 1e308}, "width_cm"), ("update_wardrobe", {"price": 1}, "price"), ("update_section", {"section": 9, "shelves": 1}, "אין תא 9"),
    ("update_section", {"section": 0, "shelves": 1}, "אין תא 0"), ("submit", {}, "לא קיימת"), ("approve", {}, "לא קיימת")])
def test_tools_refuse(api, name, args, words):
    url = start(api)
    before = api.get(url).json()["design"]
    r = tool(api, url, name, **args)
    assert r.status_code == 409 and words in r.json()["error"]
    assert api.get(url).json()["design"] == before


def test_handing_over_to_a_person(owner):
    url = start(owner)
    assert tool(owner, url, "request_call", reason="יש עמוד בקיר").json()["project"]["callAsked"]
    assert owner.get("/api/admin/projects").json()[0]["call_reason"] == "יש עמוד בקיר"


def test_no_changes_after_sending(api, openai):
    url = start(api)
    act(api, url, type="set", patch=DETAILS)
    api.post(url + "/submit", json={"text": ""})
    assert tool(api, url, "update_wardrobe", width_cm=200).status_code == 409
    assert api.post(url + "/voice", json={"sdp": SDP}).status_code == 409


def test_she_names_the_parts_that_the_picture_follows():
    prompt = voice.session(Design())["instructions"]
    assert "אני נועה, הסוכנת האוטומטית" in prompt
    assert all(part in prompt for part in ("מגירות", "מדפים", "מוט תלייה", "תא"))  # the words frontend/src/mentions.ts looks for


def test_the_customer_chooses_who_answers(api, openai):
    noa, noam = voice.session(Design()), voice.session(Design(), "noam")
    assert (noa["audio"]["output"]["voice"], noam["audio"]["output"]["voice"]) == ("marin", "cedar") and noa["tools"] == noam["tools"]
    assert "אני נועם, הסוכן האוטומטי" in noam["instructions"] and "אני נועה" not in noam["instructions"]
    for text in (noa["instructions"], noam["instructions"]):
        assert not {"<", ">", "|"} & set(text)  # every choice of words was made
    url = start(api)
    assert api.post(url + "/voice", json={"sdp": SDP, "agent": "noam"}).status_code == 200
    assert '"voice": "cedar"' in str(openai) and api.post(url + "/voice", json={"sdp": SDP, "agent": "bob"}).status_code == 422


def test_tool_list_is_plain_json():
    specs = {t["name"]: t for t in voice.tool_specs()}
    assert specs["update_wardrobe"]["parameters"]["properties"]["width_cm"] == {"type": "number", "minimum": 0, "maximum": 100_000}
    assert specs["update_section"]["parameters"]["required"] == ["section"]
    assert not {"submit", "approve"} & set(specs) and all(t["description"] for t in specs.values())
