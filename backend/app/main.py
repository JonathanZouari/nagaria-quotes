import base64
import binascii
import logging
import os
from contextlib import asynccontextmanager
from typing import Annotated, Any
from uuid import UUID

import psycopg
from fastapi import APIRouter, Cookie, Depends, FastAPI, HTTPException, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

from . import agent, auth, db, projects, voice
from .catalog import catalog
from .design import RULE_DEFS, Action, Design, apply_action, find_issues, geometry, missing_fields, parse_design
from .errors import UserError
from .pricing import PRICE_DEFS, line_total, price_range, sanity_gap, totals
from .settings import get_settings, save_settings

log = logging.getLogger("app")
Text = Annotated[str, Field(max_length=1000)]


@asynccontextmanager
async def lifespan(_: FastAPI):
    auth.check_config()
    db.open_pool()
    voice.resume_limits()
    yield
    db.close_pool()


app = FastAPI(lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)


def _error(status: int, message: str) -> JSONResponse:
    return JSONResponse({"error": message}, status)


app.exception_handler(UserError)(lambda _, e: _error(409, str(e)))
app.exception_handler(voice.VoiceError)(lambda _, e: _error(503, voice.BUSY))
# The database refused a value: a NUL character, or a sum too large for its column.
app.exception_handler(psycopg.DataError)(lambda _, e: _error(422, "יש ערך לא תקין."))
app.exception_handler(UnicodeError)(lambda _, e: _error(422, "יש ערך לא תקין."))
app.exception_handler(RequestValidationError)(lambda _, e: _error(422, "יש ערך לא תקין."))
app.exception_handler(HTTPException)(lambda _, e: _error(e.status_code, str(e.detail)))


@app.exception_handler(Exception)
def crashed(_: Request, e: Exception) -> JSONResponse:
    log.error("Request failed", exc_info=e)
    return _error(500, "משהו השתבש. נסו שוב בעוד רגע.")


def limit(name: str, times: int, seconds: int):
    def check(request: Request) -> None:
        # Railway's edge sets X-Real-IP itself, and this service is reachable only through the frontend.
        ip = request.headers.get("x-real-ip") or (request.client.host if request.client else "")
        if not auth.allow(f"{name}:{ip}", times, seconds):
            raise HTTPException(429, "יותר מדי ניסיונות. נסו שוב בעוד כמה דקות.")
    return Depends(check)


def drawing(design: Design) -> dict[str, Any]:
    rules, prices = get_settings()
    return {"design": design.data(), "geometry": geometry(design, rules), "issues": find_issues(design, rules),
            "range": price_range(design, rules, prices), "missing": missing_fields(design)}


def customer_view(p: dict[str, Any]) -> dict[str, Any]:
    """Never cost, profit or price lines."""
    quoted = p["status"] in ("sent", "approved")
    return {"name": p["name"], "status": p["status"], "consent": p["consent_at"] is not None, "callAsked": bool(p["call_reason"]),
            "voice": voice.enabled(),
            "hasPhoto": projects.has_photo(p["id"]), "noa": agent.available(),
            "total": p["total"] if quoted else None, "note": p["owner_note"] if quoted else "",
            **drawing(Design.model_validate(p["design"]))}


def owner_view(p: dict[str, Any]) -> dict[str, Any]:
    design = Design.model_validate(p["design"])
    rules, prices = get_settings()
    lines = p["lines"] and [{**x, "total": line_total(x)} for x in p["lines"]]
    keep = ("id", "token", "name", "phone", "status", "margin_pct", "vat_pct", "total", "owner_note", "customer_note",
            "measure_request", "call_reason", "waiting_since", "created_at", "updated_at")
    return {**{k: p[k] for k in keep}, "hasPhoto": projects.has_photo(p["id"]), **drawing(design), "lines": lines, "talks": voice.talks(p["id"]),
            "sums": lines and totals(lines, p["margin_pct"], p["vat_pct"]),
            "gap": None if p["total"] is None else sanity_gap(design, rules, prices, p["total"])}


class NewProject(BaseModel):
    name: Annotated[str, Field(max_length=200)]
    phone: Annotated[str, Field(max_length=40)]


class NewCustomer(NewProject):
    consent: bool


class Note(BaseModel):
    text: Text = ""


class Offer(BaseModel):
    sdp: Annotated[str, Field(pattern=r"^v=0", max_length=20_000)]


class ToolCall(BaseModel):
    name: Annotated[str, Field(max_length=40)]
    args: dict[str, Any]


class CallEnd(BaseModel):
    id: UUID
    transcript: Annotated[list[voice.Said], Field(max_length=400)]


class Approval(BaseModel):
    total: int


class Login(BaseModel):
    password: Annotated[str, Field(max_length=200)]


class Photo(BaseModel):
    data: Annotated[str, Field(max_length=2_800_000)]


def jpeg(data: bytes | None) -> Response:
    if data is None:
        raise HTTPException(404, "אין תמונה.")
    return Response(data, media_type="image/jpeg", headers={"Cache-Control": "no-store"})


class Storage(BaseModel):
    storage: Text = ""


class Message(BaseModel):
    text: Annotated[str, Field(min_length=1, max_length=1000)]
    patch: dict[str, Any] | None = None


def noa_project(token: str) -> dict[str, Any]:
    """Every call to the model costs money: only for an editable request, and only so many."""
    p = projects.editable(token)
    if not agent.available():
        raise UserError("נועה לא זמינה כרגע.")
    if not (auth.allow(f"noa:{token}", 20, 3600) and auth.allow("noa:all", 300, 86400)):
        raise HTTPException(429, "נועה קיבלה הרבה בקשות. נסו שוב מאוחר יותר.")
    return p


def suggestion(design: Design, reason: str) -> dict[str, Any]:
    data = design.data()
    return {"reason": reason, "patch": {k: data[k] for k in agent.FIELDS}, **drawing(design)}


class SettingsInput(BaseModel):
    prices: dict[str, Any]
    rules: dict[str, Any]


@app.get("/api/health")
def health() -> dict[str, bool]:
    db.query("select 1")
    return {"ok": True}


@app.get("/api/catalog", dependencies=[limit("catalog", 120, 300)])
def models() -> list[dict[str, Any]]:
    return catalog()


# ---------- customer: whoever holds the link ----------
@app.post("/api/projects", dependencies=[limit("create", 10, 3600)])
def start(body: NewCustomer) -> dict[str, str]:
    if not body.consent:
        raise UserError("צריך לאשר את תנאי הפרטיות.")
    return {"token": projects.create(body.name, body.phone, True)["token"]}


customer = APIRouter(prefix="/api/p/{token}", dependencies=[limit("customer", 600, 300)])


@customer.get("")
def read(token: str) -> dict[str, Any]:
    return customer_view(projects.by_token(token))


@customer.post("/photo")
def upload_photo(token: str, body: Photo) -> dict[str, Any]:
    projects.editable(token)
    if not auth.allow(f"photo:{token}", 5, 3600):
        raise HTTPException(429, "יותר מדי תמונות. נסו שוב מאוחר יותר.")
    try:
        data = base64.b64decode(body.data, validate=True)
    except binascii.Error:
        data = b""
    if not data.startswith(b"\xff\xd8\xff") or len(data) > 2_000_000:
        raise UserError("אפשר להעלות רק תמונת JPEG עד 2MB.")
    projects.save_photo(token, data)
    return customer_view(projects.by_token(token))


@customer.get("/photo")
def read_photo(token: str) -> Response:
    return jpeg(projects.photo(projects.by_token(token)["id"]))


@customer.post("/noa/propose", dependencies=[limit("noa", 40, 3600)])
def noa_propose(token: str, body: Storage) -> dict[str, Any]:
    p = projects.editable(token)
    photo = projects.photo(p["id"])
    if photo is None:
        raise UserError("צריך להעלות תמונה של הקיר.")
    noa_project(token)
    message, found = agent.propose(Design.model_validate(p["design"]), photo, body.storage)
    return {"message": message, "proposals": [suggestion(*x) for x in found]}


@customer.post("/noa/chat", dependencies=[limit("noa", 40, 3600)])
def noa_chat(token: str, body: Message) -> dict[str, Any]:
    p = noa_project(token)
    base = Design.model_validate(p["design"])
    if body.patch:
        # The suggestion on the screen, which is not saved yet. Only the fields Noa may change.
        base = apply_action(base, Action(type="set", patch={k: v for k, v in body.patch.items() if k in agent.FIELDS}))
    reply, design = agent.change(base, projects.photo(p["id"]), body.text)
    return {"reply": reply, "proposal": design and suggestion(design, reply)}


@customer.post("/consent")
def consent(token: str) -> dict[str, Any]:
    return customer_view(projects.give_consent(token))


@customer.post("/action")
def act(token: str, action: Action) -> dict[str, Any]:
    design = apply_action(Design.model_validate(projects.by_token(token)["design"]), action)
    return customer_view(projects.save_design(token, design))


@customer.put("/design")
def replace(token: str, design: dict[str, Any]) -> dict[str, Any]:
    return customer_view(projects.save_design(token, parse_design(design)))


@customer.post("/submit")
def submit(token: str, body: Note) -> dict[str, Any]:
    return customer_view(projects.submit(token, body.text))


@customer.post("/call")
def call(token: str, body: Note) -> dict[str, Any]:
    return customer_view(projects.request_call(token, body.text))


@customer.post("/approve")
def approve(token: str, body: Approval) -> dict[str, Any]:
    return customer_view(projects.approve(token, body.total))


@customer.post("/changes")
def changes(token: str, body: Note) -> dict[str, Any]:
    return customer_view(projects.ask_changes(token, body.text))


@customer.post("/voice", dependencies=[limit("voice", 6, 3600)])
def start_voice(token: str, body: Offer) -> dict[str, Any]:
    return voice.start(token, body.sdp)


@customer.post("/voice/tool")
def voice_tool(token: str, body: ToolCall) -> dict[str, Any]:
    row, result = voice.run_tool(token, body.name, body.args)
    return {"project": customer_view(row), "result": result}


@customer.post("/voice/end")
def end_voice(token: str, body: CallEnd) -> dict[str, bool]:
    voice.end(token, body.id, body.transcript)
    return {"ok": True}


# ---------- owner ----------
@app.post("/api/login", dependencies=[limit("login", 10, 900)])
def login(body: Login, response: Response) -> dict[str, bool]:
    if not auth.password_ok(body.password):
        raise HTTPException(403, "הסיסמה לא נכונה.")
    response.set_cookie(auth.COOKIE, auth.make_session(), max_age=auth.MAX_AGE, httponly=True, samesite="strict",
                        secure=not os.environ.get("INSECURE_COOKIE"))
    return {"ok": True}


@app.post("/api/logout")
def logout(response: Response) -> dict[str, bool]:
    response.delete_cookie(auth.COOKIE)
    return {"ok": True}


def require_owner(owner: Annotated[str | None, Cookie()] = None) -> None:
    if not auth.session_ok(owner):
        raise HTTPException(401, "צריך להתחבר.")


admin = APIRouter(prefix="/api/admin", dependencies=[Depends(require_owner)])


@admin.get("/projects")
def queue() -> list[dict[str, Any]]:
    return [{**{k: p[k] for k in ("id", "name", "status", "call_reason", "waiting_since", "created_at",
                                   "status_since", "status_since_estimated")}, "width": p["design"]["width"]}
            for p in projects.listing()]


@admin.post("/projects")
def invite(body: NewProject) -> dict[str, Any]:
    return owner_view(projects.create(body.name, body.phone, False))


@admin.get("/projects/{id}")
def open_project(id: UUID) -> dict[str, Any]:
    return owner_view(projects.by_id(id))


@admin.get("/projects/{id}/photo")
def open_photo(id: UUID) -> Response:
    return jpeg(projects.photo(id))


@admin.put("/projects/{id}/quote")
def save_quote(id: UUID, body: projects.QuoteInput) -> dict[str, Any]:
    return owner_view(projects.save_quote(id, body, False))


@admin.post("/projects/{id}/send")
def send_quote(id: UUID, body: projects.QuoteInput) -> dict[str, Any]:
    return owner_view(projects.save_quote(id, body, True))


@admin.post("/projects/{id}/reopen")
def reopen(id: UUID) -> dict[str, Any]:
    return owner_view(projects.reopen(id))


@admin.post("/projects/{id}/reject")
def reject(id: UUID) -> dict[str, Any]:
    return owner_view(projects.reject(id))


@admin.post("/projects/{id}/call-done")
def call_done(id: UUID) -> dict[str, Any]:
    return owner_view(projects.call_done(id))


@admin.get("/settings")
def read_settings() -> dict[str, Any]:
    rules, prices = get_settings()
    return {"prices": [{"key": k, "label": label, "unit": unit, "value": prices[k]} for k, label, unit, _ in PRICE_DEFS],
            "rules": [{"key": k, "label": label, "unit": "מ״מ", "value": rules[k]} for k, label, _ in RULE_DEFS]}


@admin.put("/settings")
def write_settings(body: SettingsInput) -> dict[str, Any]:
    save_settings(body.prices, body.rules)
    return read_settings()


app.include_router(customer)
app.include_router(admin)
