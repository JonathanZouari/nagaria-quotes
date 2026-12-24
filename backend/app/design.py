"""Wardrobe rules. All lengths are integer millimetres."""
import math
from typing import Annotated, Any, Literal

from pydantic import BaseModel, ConfigDict, Field, ValidationError
from pydantic.alias_generators import to_camel

from .errors import UserError

MATERIALS = {"melamine": "מלמין", "mdf": "MDF", "plywood": "סנדוויץ׳"}
FINISHES = {"plain": "כמו גוף הארון", "formica": "פורמייקה", "lacquer": "צבע בתנור"}


class _Model(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True, frozen=True, strict=True)


class Section(_Model):
    rod: bool
    shelves: Annotated[int, Field(ge=0, le=8)]
    drawers: Annotated[int, Field(ge=0, le=5)]


class Design(_Model):
    width: Annotated[int, Field(ge=600, le=6000)] = 2400
    height: Annotated[int, Field(ge=600, le=3000)] = 2400
    depth: Annotated[int, Field(ge=300, le=900)] = 600
    doors: Literal["hinged", "sliding"] = "hinged"
    material: Literal["melamine", "mdf", "plywood"] = "melamine"
    finish: Literal["plain", "formica", "lacquer"] = "plain"
    tone: Literal["oak", "walnut", "white", "smoke"] = "oak"
    thick_shelves: bool = False
    soft_close: bool = True
    sections: Annotated[list[Section], Field(min_length=1, max_length=10)] = [
        Section(rod=True, shelves=1, drawers=2),
        Section(rod=False, shelves=5, drawers=0),
        Section(rod=True, shelves=1, drawers=0),
    ]
    address: Annotated[str, Field(max_length=200)] = ""
    floor: Annotated[int, Field(ge=-2, le=60)] | None = None
    elevator: bool = False
    target_date: Annotated[str, Field(max_length=80)] = ""
    budget: Annotated[int, Field(ge=0, le=1_000_000)] | None = None
    budget_unknown: bool = False
    notes: Annotated[str, Field(max_length=1000)] = ""

    def data(self) -> dict[str, Any]:
        return self.model_dump(by_alias=True)


RULE_DEFS = [
    ("board", "עובי לוח", 18),
    ("thickBoard", "עובי מדף מחוזק", 36),
    ("maxSpan", "אורך מדף רגיל בלי תמיכה", 900),
    ("maxThickSpan", "אורך מדף מחוזק בלי תמיכה", 1200),
    ("minSection", "רוחב תא מינימלי", 250),
    ("hangDepth", "עומק פנימי לתליית בגדים", 600),
    ("slidingDepth", "עומק שדלתות הזזה תופסות", 100),
    ("maxHinged", "רוחב מרבי לדלת פתיחה", 600),
    ("maxSliding", "רוחב מרבי לדלת הזזה", 1200),
    ("minSlidingWidth", "רוחב ארון מינימלי לדלתות הזזה", 1200),
    ("gap", "רווח התקנה מכל קיר ומהתקרה", 20),
    ("tall", "גובה שמעליו מחלקים לארון עליון", 2400),
    ("rodSpace", "גובה שתלייה תופסת", 1000),
    ("drawerSpace", "גובה מגירה", 200),
    ("minShelfGap", "מרווח מינימלי בין מדפים", 180),
    ("bigWidth", "רוחב שממנו זה פרויקט גדול", 5000),
]
Rules = dict[str, int]
DEFAULT_RULES: Rules = {key: value for key, _, value in RULE_DEFS}

FIELD_ERRORS = {
    "width": "רוחב הארון צריך להיות בין 60 ל־600 ס״מ",
    "height": "גובה הארון צריך להיות בין 60 ל־300 ס״מ",
    "depth": "עומק הארון צריך להיות בין 30 ל־90 ס״מ",
    "sections": "אפשר 1 עד 10 תאים, עד 8 מדפים ועד 5 מגירות בכל תא",
}


def parse_design(value: Any) -> Design:
    try:
        return Design.model_validate(value)
    except ValidationError as e:
        loc = e.errors()[0]["loc"]
        raise UserError(FIELD_ERRORS.get(str(loc[0]) if loc else "", "הערך לא תקין")) from None


class Action(BaseModel):
    """The only way to change a design: the buttons use it now, the voice agent will use it too."""

    type: Literal["set", "sectionCount", "section"]
    patch: dict[str, Any] = {}
    count: int = 0
    index: int = 0


def apply_action(design: Design, action: Action) -> Design:
    data = design.data()
    sections = data["sections"]
    if action.type == "set":
        return parse_design({**data, **action.patch})
    if action.type == "sectionCount":
        count = max(action.count, 0)
        extra = min(max(count - len(sections), 0), 10)
        return parse_design({**data, "sections": sections[:count] + [{"rod": False, "shelves": 4, "drawers": 0}] * extra})
    changed = [{**s, **action.patch} if i == action.index else s for i, s in enumerate(sections)]
    return parse_design({**data, "sections": changed})


def geometry(d: Design, r: Rules) -> dict[str, Any]:
    """Heights inside a section are measured from its inner floor."""
    width, height = d.width - 2 * r["gap"], d.height - r["gap"]
    inner_height = height - 2 * r["board"]
    n = len(d.sections)
    section_width = (width - r["board"] * (n + 1)) / n
    if d.doors == "hinged":
        doors = n * max(1, math.ceil(section_width / r["maxHinged"]))
    else:
        doors = max(2, math.ceil(width / r["maxSliding"]))

    def layout(s: Section) -> dict[str, Any]:
        bottom = s.drawers * r["drawerSpace"]
        top = inner_height - (r["rodSpace"] if s.rod else 0)
        # A shelf closes the drawer block and the hanging space, so shelves split what is left between them.
        step = (top - bottom) / max(1, s.shelves + 1 - (s.drawers > 0) - s.rod)
        first = 0 if s.drawers else 1
        fits = top >= bottom if s.shelves == 0 else step >= r["minShelfGap"] or (top >= bottom and s.shelves == 1)
        return {
            "rodAt": inner_height - 60 if s.rod else None,
            "shelvesAt": [bottom + step * (i + first) for i in range(s.shelves)],
            "drawersAt": [i * r["drawerSpace"] for i in range(s.drawers)],
            "fits": fits,
        }

    sliding = r["slidingDepth"] if d.doors == "sliding" else 0
    return {
        "width": width, "height": height, "depth": d.depth, "innerHeight": inner_height, "innerDepth": d.depth - sliding,
        "sectionWidth": section_width, "doorCount": doors, "doorWidth": width / doors,
        "board": r["board"], "shelfBoard": r["thickBoard" if d.thick_shelves else "board"],
        "drawerSpace": r["drawerSpace"], "slidingDepth": sliding, "sections": [layout(s) for s in d.sections],
    }


def cm(mm: float) -> str:
    return f"{math.floor(mm + 0.5) / 10:g}"


def find_issues(d: Design, r: Rules) -> list[dict[str, Any]]:
    g = geometry(d, r)
    width = g["sectionWidth"]
    span = r["maxThickSpan" if d.thick_shelves else "maxSpan"]
    issues: list[dict[str, Any]] = []

    def add(code: str, level: str, message: str, *fixes: tuple[str, dict[str, Any]]) -> None:
        issues.append({"code": code, "level": level, "message": message, "fixes": [{"label": a, "action": b} for a, b in fixes]})

    if width < r["minSection"]:
        count = max(1, (g["width"] - r["board"]) // (r["minSection"] + r["board"]))
        add("narrow", "block", f"כל תא יוצא ברוחב {cm(width)} ס״מ, צר מדי לשימוש.",
            (f"חלוקה ל־{count} תאים", {"type": "sectionCount", "count": count}))
    for i, s in enumerate(g["sections"]):
        if not s["fits"]:
            add(f"full-{i}", "block", f"התכולה של תא {i + 1} לא נכנסת לגובה הארון. צריך להוריד מדף, מגירה או תלייה.")
    if width > span and any(s.shelves for s in d.sections):
        count = math.ceil((g["width"] - r["board"]) / (span + r["board"]))
        fixes = []
        if count <= 10:
            each = (g["width"] - r["board"] * (count + 1)) / count
            fixes.append((f"{count} תאים של {cm(each)} ס״מ", {"type": "sectionCount", "count": count}))
        if not d.thick_shelves and width <= r["maxThickSpan"]:
            fixes.append(("מדפים מחוזקים", {"type": "set", "patch": {"thickShelves": True}}))
        add("span", "warn", f"מדף באורך {cm(width)} ס״מ עלול לשקוע עם הזמן.", *fixes)
    if any(s.rod for s in d.sections) and g["innerDepth"] < r["hangDepth"]:
        depth = r["hangDepth"] + g["slidingDepth"]
        add("hang", "warn", f"העומק הפנימי הוא {cm(g['innerDepth'])} ס״מ, ובגדים על קולב צריכים {cm(r['hangDepth'])}.",
            *([(f"עומק {cm(depth)} ס״מ", {"type": "set", "patch": {"depth": depth}})] if depth <= 900 else []))
    if d.doors == "sliding" and d.width < r["minSlidingWidth"]:
        add("sliding", "warn", f"בארון צר מ־{cm(r['minSlidingWidth'])} ס״מ, דלתות הזזה משאירות פתח קטן.",
            ("דלתות פתיחה", {"type": "set", "patch": {"doors": "hinged"}}))
    if d.height > r["tall"]:
        add("tall", "warn", f"מעל {cm(r['tall'])} ס״מ הארון נבנה בשני חלקים, עם ארון עליון.")
    return issues


def missing_fields(d: Design) -> list[str]:
    return [label for label, absent in (
        ("כתובת", not d.address.strip()),
        ("קומה", d.floor is None),
        ("מועד רצוי", not d.target_date.strip()),
        ("תקציב", d.budget is None and not d.budget_unknown),
    ) if absent]
