"""Prices in ILS before VAT. The starting values are an invented estimate, not market data:
the carpenter must replace them in /admin/settings before a real quote goes out."""
import math
from typing import Any

from .design import FINISHES, MATERIALS, Design, Rules, geometry

PRICE_DEFS = [
    ("board_melamine", "לוח מלמין", "למ״ר", 110),
    ("board_mdf", "לוח MDF", "למ״ר", 130),
    ("board_plywood", "לוח סנדוויץ׳", "למ״ר", 210),
    ("processing", "חיתוך וקנטים", "למ״ר לוח", 35),
    ("back", "גב הארון", "למ״ר", 45),
    ("finish_formica", "חזית פורמייקה", "למ״ר חזית", 120),
    ("finish_lacquer", "חזית צבע בתנור", "למ״ר חזית", 380),
    ("door_hinged", "צירים וידית לדלת פתיחה", "לדלת", 70),
    ("door_sliding", "מנגנון דלת הזזה", "לדלת", 380),
    ("drawer", "מגירה עם מסילות", "למגירה", 220),
    ("rod", "מוט תלייה", "ליחידה", 60),
    ("soft", "טריקה שקטה", "לדלת או מגירה", 55),
    ("labor", "שעת עבודה", "לשעה", 180),
    ("delivery", "הובלה", "להזמנה", 450),
    ("floor", "סבלות בלי מעלית", "לקומה", 60),
    ("install", "התקנה", "למטר רוחב", 350),
    ("wastePct", "פחת לוחות", "%", 15),
    ("marginPct", "רווח", "%", 30),
    ("vatPct", "מע״מ", "%", 18),
    ("rangePct", "טווח ללקוח לכל צד", "%", 15),
    ("perM2", "בדיקת סבירות: מחיר מקובל כולל מע״מ", "למ״ר חזית", 2300),
    ("bigTotal", "סכום שממנו זה פרויקט גדול", "₪ כולל מע״מ", 40000),
]
# None means the carpenter has no price for it yet.
Prices = dict[str, float | None]
DEFAULT_PRICES: Prices = {key: value for key, _, _, value in PRICE_DEFS}
Line = dict[str, Any]


def half_up(n: float) -> int:
    """Money rounds .5 up; Python's round() goes to the nearest even number."""
    return math.floor(n + 0.5)


def line_total(line: Line) -> int:
    return half_up(line["qty"] * (line["unitPrice"] or 0))


def calc_lines(d: Design, r: Rules, p: Prices) -> list[Line]:
    g = geometry(d, r)
    drawers, shelves, rods = (sum(getattr(s, k) for s in d.sections) for k in ("drawers", "shelves", "rod"))
    front = g["width"] * g["height"] / 1e6
    boards = (
        (len(d.sections) + 1) * g["height"] * d.depth / 1e6
        + (4 if d.height > r["tall"] else 2) * g["width"] * d.depth / 1e6
        + shelves * g["sectionWidth"] * g["innerDepth"] / 1e6 * (2 if d.thick_shelves else 1)
        + front
    )
    waste = p["wastePct"]
    area = 0 if waste is None else boards * (1 + waste / 100)
    # shortcut: hours are fixed estimates in code; move them to the price list once the carpenter measures real jobs.
    hours = 6 + 2 * len(d.sections) + 0.75 * (g["doorCount"] + drawers) + 0.25 * shelves
    floors = d.floor or 0
    lines = [
        (True, f"לוחות {MATERIALS[d.material]}, כולל פחת", area, None if waste is None else p[f"board_{d.material}"]),
        (True, "חיתוך וקנטים", area, p["processing"]),
        (True, "גב הארון", front, p["back"]),
        (d.finish != "plain", f"חזיתות {FINISHES[d.finish]}", front, p.get(f"finish_{d.finish}")),
        (True, "צירים וידיות" if d.doors == "hinged" else "מנגנוני הזזה", g["doorCount"], p[f"door_{d.doors}"]),
        (drawers > 0, "מגירות", drawers, p["drawer"]),
        (rods > 0, "מוטות תלייה", rods, p["rod"]),
        (d.soft_close, "טריקה שקטה", g["doorCount"] + drawers, p["soft"]),
        (True, "עבודה בנגרייה (שעות)", hours, p["labor"]),
        (True, "הובלה", 1, p["delivery"]),
        (not d.elevator and floors > 0, "סבלות לקומה", floors, p["floor"]),
        (True, "התקנה (מטר)", d.width / 1000, p["install"]),
    ]
    return [{"label": label, "qty": half_up(qty * 100) / 100, "unitPrice": price} for on, label, qty, price in lines if on]


def missing_prices(lines: list[Line]) -> list[str]:
    return [x["label"] for x in lines if x["unitPrice"] is None]


def totals(lines: list[Line], margin_pct: float, vat_pct: float) -> dict[str, int]:
    cost = sum(line_total(x) for x in lines)
    profit = half_up(cost * margin_pct / 100)
    vat = half_up((cost + profit) * vat_pct / 100)
    return {"cost": cost, "profit": profit, "vat": vat, "total": cost + profit + vat}


def price_range(d: Design, r: Rules, p: Prices) -> dict[str, int] | None:
    """What the customer may see before approval, or None when any price is missing."""
    lines = calc_lines(d, r, p)
    margin, vat, spread = p["marginPct"], p["vatPct"], p["rangePct"]
    if missing_prices(lines) or margin is None or vat is None or spread is None:
        return None
    total = totals(lines, margin, vat)["total"]
    low, high = (half_up(total * (1 + s * spread / 100) / 50) * 50 for s in (-1, 1))
    return {"low": low, "high": high}


def sanity_gap(d: Design, r: Rules, p: Prices, total: int) -> int | None:
    """Percent gap from the usual price per square metre, or None when there is nothing to compare with."""
    if not p["perM2"]:
        return None
    g = geometry(d, r)
    return half_up((total / (g["width"] * g["height"] / 1e6) / p["perM2"] - 1) * 100)
