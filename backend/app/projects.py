"""One customer request, from first design to approval.
Every write names the statuses it is allowed from, so a stale screen cannot overwrite newer state."""
import re
import secrets
from datetime import datetime
from typing import Annotated, Any, Literal
from uuid import UUID

from psycopg.types.json import Jsonb
from pydantic import BaseModel, Field, StringConstraints

from .db import query
from .design import Design, find_issues, missing_fields
from .errors import UserError
from .pricing import calc_lines, missing_prices, totals
from .settings import get_settings

Row = dict[str, Any]
CLOSED = "ההצעה כבר נשלחה לנגרייה, ולכן אי אפשר לשנות אותה עכשיו. רעננו את הדף."
CALLS_PER_CUSTOMER, CALLS_PER_DAY = 5, 30
NOT_FOUND = "הקישור לא נמצא."
NOT_EDITABLE = "הפנייה השתנתה מאז שפתחת אותה. צריך לרענן את הדף."


class QuoteLine(BaseModel):
    label: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
    qty: Annotated[float, Field(ge=0, le=100_000, allow_inf_nan=False)]
    unitPrice: Annotated[float, Field(ge=-1_000_000, le=1_000_000, allow_inf_nan=False)] | None


class Line(BaseModel):
    who: Literal["customer", "agent"]
    text: Annotated[str, Field(max_length=1000)]


class QuoteInput(BaseModel):
    version: datetime  # updated_at of the request the owner was looking at
    lines: Annotated[list[QuoteLine], Field(min_length=1, max_length=60)]
    marginPct: Annotated[float, Field(ge=0, le=500, allow_inf_nan=False)]
    note: Annotated[str, StringConstraints(strip_whitespace=True, max_length=1000)] = ""


def clean_phone(raw: str) -> str | None:
    """Israeli number to 05XXXXXXXX form, or None when it is not one."""
    digits = re.sub(r"[\s().-]", "", raw)
    digits = re.sub(r"^00", "0", re.sub(r"^(\+|00)?972", "0", digits))
    return digits if re.fullmatch(r"0(5[0-9]{8}|7[0-9]{8}|[23489][0-9]{7})", digits) else None


def _one(sql: str, params: Row) -> Row | None:
    rows = query(sql, params)
    return rows[0] if rows else None


def _change(sql: str, params: Row, refused: str) -> Row:
    row = _one(sql, params)
    if row is None:
        raise UserError(refused)
    return row


def by_token(token: str) -> Row:
    return _change("select * from projects where token = %(token)s", {"token": token}, NOT_FOUND)


def by_id(id: UUID) -> Row:
    return _change("select * from projects where id = %(id)s", {"id": id}, NOT_FOUND)


def listing() -> list[Row]:
    # shortcut: the newest 500; add paging when the shop passes that.
    return query("""select id, name, status, design, call_reason, waiting_since, created_at
                    from projects order by created_at desc limit 500""")


def create(name: str, phone: str, consent: bool) -> Row:
    name, cleaned = name.strip(), clean_phone(phone)
    if not 2 <= len(name) <= 80:
        raise UserError("צריך למלא שם.")
    if not cleaned:
        raise UserError("מספר הטלפון לא תקין. לדוגמה: 050-1234567")
    return _change(
        """insert into projects (token, name, phone, design, consent_at)
           values (%(token)s, %(name)s, %(phone)s, %(design)s, case when %(consent)s then now() end) returning *""",
        {"token": secrets.token_urlsafe(18), "name": name, "phone": cleaned, "design": Jsonb(Design().data()), "consent": consent},
        "השמירה נכשלה.")


def editable(token: str) -> Row:
    p = by_token(token)
    if p["consent_at"] is None or p["status"] not in ("draft", "changes"):
        raise UserError(CLOSED)
    return p


def save_photo(token: str, data: bytes) -> None:
    query("""insert into photos (project_id, data) values (%(id)s, %(data)s)
             on conflict (project_id) do update set data = excluded.data, created_at = now()""",
          {"id": editable(token)["id"], "data": data})


def photo(id: UUID) -> bytes | None:
    row = _one("select data from photos where project_id = %(id)s", {"id": id})
    return row and bytes(row["data"])


def has_photo(id: UUID) -> bool:
    return _one("select 1 from photos where project_id = %(id)s", {"id": id}) is not None


def give_consent(token: str) -> Row:
    return _change("update projects set consent_at = coalesce(consent_at, now()) where token = %(token)s returning *",
                   {"token": token}, NOT_FOUND)


def save_design(token: str, design: Design) -> Row:
    # The old price belongs to the old design; submitting calculates a new one.
    return _change(
        """update projects set design = %(design)s, lines = null, total = null, updated_at = now()
           where token = %(token)s and consent_at is not null and status in ('draft', 'changes') returning *""",
        {"token": token, "design": Jsonb(design.data())}, CLOSED)


def submit(token: str, measure: str) -> Row:
    design = Design.model_validate(by_token(token)["design"])
    missing = missing_fields(design)
    if missing:
        raise UserError(f"חסרים פרטים: {', '.join(missing)}.")
    rules, prices = get_settings()
    blocked = next((i for i in find_issues(design, rules) if i["level"] == "block"), None)
    if blocked:
        raise UserError(blocked["message"])
    lines = calc_lines(design, rules, prices)
    margin, vat, big_total = prices["marginPct"] or 0, prices["vatPct"] or 0, prices["bigTotal"]
    total = None if missing_prices(lines) else totals(lines, margin, vat)["total"]
    big = design.width >= rules["bigWidth"] or (total is not None and big_total is not None and total >= big_total)
    # The design is matched too: a change saved while this ran must not be submitted with the old price.
    return _change(
        """update projects set lines = %(lines)s, margin_pct = %(margin)s, vat_pct = %(vat)s, total = %(total)s,
             measure_request = %(measure)s, status = 'waiting', waiting_since = now(), updated_at = now(),
             call_reason = case when %(big)s and call_reason = '' then 'פרויקט גדול' else call_reason end
           where token = %(token)s and design = %(design)s and consent_at is not null
             and status in ('draft', 'changes') returning *""",
        {"token": token, "design": Jsonb(design.data()), "lines": Jsonb(lines), "margin": margin, "vat": vat, "total": total,
         "measure": measure, "big": big}, CLOSED)


def request_call(token: str, reason: str) -> Row:
    return _change(
        """update projects set call_reason = %(reason)s, waiting_since = coalesce(waiting_since, now()), updated_at = now()
           where token = %(token)s and consent_at is not null returning *""",
        {"token": token, "reason": reason.strip() or "הלקוח ביקש שיחה"}, NOT_FOUND)


def start_conversation(token: str) -> Row:
    # Every call costs money, so there is a limit for one customer and one for the whole site.
    return _change(
        """insert into conversations (project_id)
           select p.id from projects p
           where p.token = %(token)s and p.consent_at is not null and p.status in ('draft', 'changes')
             and (select count(*) from conversations c where c.project_id = p.id and c.started_at > now() - interval '1 day') < %(mine)s
             and (select count(*) from conversations c where c.started_at > now() - interval '1 day') < %(all)s
           returning *""",
        {"token": token, "mine": CALLS_PER_CUSTOMER, "all": CALLS_PER_DAY},
        "אי אפשר לפתוח עכשיו שיחה נוספת עם הסוכן. אפשר להמשיך בכפתורים, או לבקש שנתקשר.")


def drop_conversation(id: UUID) -> None:
    query("delete from conversations where id = %(id)s", {"id": id})


def save_conversation(token: str, id: UUID, lines: list[Line], summary: str) -> Row:
    return _change(
        """update conversations c set lines = %(lines)s, summary = %(summary)s from projects p
           where c.id = %(id)s and p.id = c.project_id and p.token = %(token)s and c.started_at > now() - interval '1 hour'
           returning c.*""",
        {"id": id, "token": token, "lines": Jsonb([x.model_dump() for x in lines]), "summary": summary}, NOT_FOUND)


def conversations(id: UUID) -> list[Row]:
    return query("""select started_at, lines, summary from conversations
                    where project_id = %(id)s and lines <> '[]' order by started_at desc limit 20""", {"id": id})


def approve(token: str, total: int) -> Row:
    """`total` is the price the customer saw, so nobody can approve a price that has changed since."""
    return _change(
        """update projects set status = 'approved', updated_at = now()
           where token = %(token)s and status = 'sent' and total = %(total)s returning *""",
        {"token": token, "total": total}, "ההצעה התעדכנה מאז שפתחתם אותה. רעננו את הדף כדי לראות את הגרסה החדשה.")


def ask_changes(token: str, note: str) -> Row:
    if not note.strip():
        raise UserError("כתבו מה תרצו לשנות.")
    return _change(
        """update projects set status = 'changes', customer_note = %(note)s, waiting_since = now(), updated_at = now()
           where token = %(token)s and status = 'sent' returning *""",
        {"token": token, "note": note.strip()}, "ההצעה התעדכנה. רעננו את הדף.")


def save_quote(id: UUID, quote: QuoteInput, send: bool) -> Row:
    lines = [line.model_dump() for line in quote.lines]
    missing = missing_prices(lines)
    if send and missing:
        raise UserError(f"חסר מחיר: {', '.join(missing)}.")
    vat = by_id(id)["vat_pct"]
    if vat is None:
        raise UserError(NOT_EDITABLE)
    total = totals(lines, quote.marginPct, vat)["total"]
    if send and total <= 0:
        raise UserError("סכום ההצעה חייב להיות גדול מאפס.")
    return _change(
        """update projects set lines = %(lines)s, margin_pct = %(margin)s, total = %(total)s, owner_note = %(note)s,
             updated_at = now(),
             status = case when %(send)s then 'sent' else status end,
             sent_at = case when %(send)s then now() else sent_at end,
             waiting_since = case when %(send)s and call_reason = '' then null else waiting_since end
           where id = %(id)s and status in ('waiting', 'changes') and lines is not null and updated_at = %(version)s
           returning *""",
        {"id": id, "version": quote.version, "lines": Jsonb(lines), "margin": quote.marginPct, "total": None if missing else total,
         "note": quote.note, "send": send}, NOT_EDITABLE)


def reopen(id: UUID) -> Row:
    return _change("""update projects set status = 'waiting', waiting_since = now(), updated_at = now()
                      where id = %(id)s and status in ('sent', 'rejected') and lines is not null returning *""", {"id": id}, NOT_EDITABLE)


def reject(id: UUID) -> Row:
    return _change("""update projects set status = 'rejected', waiting_since = null, call_reason = '', updated_at = now()
                      where id = %(id)s and status <> 'approved' returning *""", {"id": id}, NOT_EDITABLE)


def call_done(id: UUID) -> Row:
    return _change("""update projects set call_reason = '', updated_at = now(),
                        waiting_since = case when status in ('waiting', 'changes') then waiting_since end
                      where id = %(id)s returning *""", {"id": id}, NOT_FOUND)
