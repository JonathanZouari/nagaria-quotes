"""Fills a development database with invented customers, through the same functions the site uses.
Running it again replaces only its own rows. Usage: see README."""
from dataclasses import dataclass, field
from typing import Any

from app import db, projects
from app.design import parse_design

ALLOWED = {"dev"}  # never "prod": the carpenter works there
PHONE = "0500000"  # marks invented customers, so a re-run can find them


@dataclass(frozen=True)
class Customer:
    name: str
    status: str
    hours: float  # since the request was opened
    waited: float  # since its last change
    sections: str  # one word per section: r = rod, then shelves and drawers. "r12" is a rod, 1 shelf, 2 drawers
    design: dict[str, Any] = field(default_factory=dict)
    note: str = ""  # what the customer asked to change, or the owner's note on a sent quote
    call: str = ""
    measure: str = ""
    discount: int = 0


CUSTOMERS = [
    # Still planning
    Customer("נועה ברק", "invited", 5, 5, "r12 50 r10"),
    Customer("איתי שגב", "draft", 1, 0.5, "r12 50", {"width": 1600, "tone": "white"}),
    Customer("מיכל אדרי", "draft", 30, 28, "r10 40 r03", {"width": 2700, "doors": "sliding", "depth": 700}),
    Customer("תומר גולן", "draft", 200, 190, "50", {"width": 800, "height": 2000, "tone": "smoke"}),
    Customer("סיוון לביא", "draft", 50, 26, "r12 50 r10", {"tone": "walnut", "material": "plywood"}, call="לא בטוחים איזה עומק מתאים לחדר"),
    # Waiting for the carpenter
    Customer("יעל כהן", "waiting", 3, 2, "r12 50 r10", {"address": "הרצל 14, רחובות", "floor": 2, "elevator": True}),
    Customer("דניאל מזרחי", "waiting", 9, 7, "r11 r12 40", {"width": 2700, "tone": "walnut", "material": "mdf", "finish": "formica", "address": "ביאליק 30, רמת גן", "floor": 3}, measure="ראשון או שלישי אחרי 17:00"),
    Customer("רונית פרץ", "waiting", 30, 27, "r12 60", {"width": 1700, "tone": "white", "finish": "lacquer", "material": "mdf", "address": "הנשיא 8, חיפה", "floor": 1}),
    Customer("אמיר חדאד", "waiting", 54, 50, "r10 40 40 r12", {"width": 3400, "doors": "sliding", "depth": 700, "address": "שדרות רוטשילד 90, תל אביב", "floor": 5, "elevator": True}, measure="כל יום בבוקר"),
    Customer("משפחת אוחיון", "waiting", 80, 76, "r12 r12 50 50 r10 r10 40", {"width": 5400, "material": "plywood", "finish": "lacquer", "tone": "white", "address": "הגפן 3, מודיעין", "floor": 0}),
    Customer("ליאור נחום", "waiting", 28, 20, "r12 50", {"width": 1500, "height": 2650, "address": "ויצמן 41, כפר סבא", "floor": 4}, call="יש עמוד בקיר, לא ברור אם הארון ייכנס"),
    Customer("שירה אלון", "waiting", 6, 4, "40 r03 40", {"width": 2200, "thickShelves": True, "address": "הזית 12, זכרון יעקב", "floor": 0, "budgetUnknown": True, "budget": None}),
    # Quote sent, waiting for the customer
    Customer("אורי פלד", "sent", 100, 40, "r12 50 r10", {"address": "סוקולוב 77, הרצליה", "floor": 2}, note="ההתקנה כוללת פירוק של הארון הישן."),
    Customer("הילה רוזן", "sent", 150, 70, "r10 50", {"width": 1800, "tone": "smoke", "material": "mdf", "finish": "lacquer", "address": "אחוזה 120, רעננה", "floor": 6, "elevator": True}, discount=500, note="כולל הנחה על הזמנה ראשונה."),
    Customer("גיל שטרן", "sent", 260, 200, "r12 40 40 r12", {"width": 3600, "tone": "walnut", "material": "plywood", "address": "הדקל 5, קיסריה", "floor": 0}),
    Customer("מאיה דיין", "sent", 60, 12, "r11 60", {"width": 1900, "doors": "sliding", "depth": 700, "tone": "white", "address": "ירושלים 22, אשדוד", "floor": 8, "elevator": True}, call="רוצה להבין מה ההבדל בין החומרים"),
    # The customer asked for a change
    Customer("אבי סויסה", "changes", 120, 10, "r12 50 r10", {"tone": "white", "address": "בן גוריון 9, באר שבע", "floor": 1}, note="אפשר להוסיף עוד מגירה בתא הימני?"),
    Customer("קרן וייס", "changes", 170, 52, "r10 40 r12", {"width": 2600, "material": "mdf", "finish": "formica", "address": "הרקפת 18, קריית טבעון", "floor": 0}, note="המחיר קצת גבוה לנו. מה אפשר להוזיל?"),
    # Closed
    Customer("עידו ביטון", "approved", 400, 250, "r12 50 r10", {"tone": "oak", "address": "האלון 4, נס ציונה", "floor": 0}),
    Customer("טלי מור", "approved", 520, 380, "r12 r12 50", {"width": 2900, "material": "plywood", "tone": "walnut", "address": "ארלוזורוב 55, תל אביב", "floor": 3}, note="אספקה תוך שישה שבועות."),
    Customer("יוסי עמר", "approved", 700, 600, "50 50", {"width": 1400, "tone": "white", "address": "העצמאות 31, נתניה", "floor": 2, "elevator": True}, discount=300),
    Customer("דנה שפירא", "approved", 300, 90, "r10 60 r03", {"width": 2500, "doors": "sliding", "depth": 700, "material": "mdf", "address": "הברוש 7, פרדס חנה", "floor": 0}),
    Customer("רועי קפלן", "rejected", 450, 420, "r10", {"width": 900, "address": "יפו 200, ירושלים", "floor": 4}),
    Customer("אסתי גבאי", "rejected", 640, 500, "r12 50", {"width": 1600, "address": "רבי עקיבא 60, בני ברק", "floor": 3}),
]


def _design(c: Customer):
    sections = [{"rod": "r" in s, "shelves": int(s[-2]), "drawers": int(s[-1])} for s in c.sections.split()]
    details = {"targetDate": "בחודשיים הקרובים", "budget": 15000} if c.status not in ("invited", "draft") else {}
    return parse_design({**projects.Design().data(), **details, **c.design, "sections": sections})


def _add(c: Customer, phone: str) -> None:
    row = projects.create(c.name, phone, c.status != "invited")
    token, id = row["token"], row["id"]
    if c.status != "invited":
        projects.save_design(token, _design(c))
    if c.status not in ("invited", "draft"):
        row = projects.submit(token, c.measure)
    if c.status in ("sent", "changes", "approved"):
        lines = row["lines"] + ([{"label": "הנחה", "qty": 1, "unitPrice": -c.discount}] if c.discount else [])
        owner_note = "" if c.status == "changes" else c.note
        row = projects.save_quote(id, projects.QuoteInput(version=row["updated_at"], lines=lines, marginPct=row["margin_pct"], note=owner_note), True)
    if c.status == "approved":
        projects.approve(token, row["total"])
    if c.status == "changes":
        projects.ask_changes(token, c.note)
    if c.status == "rejected":
        projects.reject(id)
    if c.call:
        projects.request_call(token, c.call)
    db.query("""update projects set created_at = created_at - %(h)s * interval '1 hour', consent_at = consent_at - %(h)s * interval '1 hour',
                  updated_at = updated_at - %(w)s * interval '1 hour', waiting_since = waiting_since - %(w)s * interval '1 hour',
                  status_since = status_since - %(w)s * interval '1 hour',
                  sent_at = sent_at - (%(h)s + %(w)s) / 2 * interval '1 hour'
                where id = %(id)s""", {"h": c.hours, "w": c.waited, "id": id})


def seed() -> int:
    schema = db.query("select current_schema() as s")[0]["s"]
    if schema not in ALLOWED:
        raise SystemExit(f"Refused: invented customers do not belong in '{schema}'.")
    db.query("delete from projects where phone like %(p)s", {"p": PHONE + "%"})
    for i, c in enumerate(CUSTOMERS):
        _add(c, f"{PHONE}{i:03}")
    return len(CUSTOMERS)


if __name__ == "__main__":
    db.open_pool()
    try:
        print(f"Added {seed()} invented customers.")
    finally:
        db.close_pool()
