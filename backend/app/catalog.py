"""Ready-made wardrobes the customer can browse and compare. Their sizes and prices come from the same rules as any design."""
from typing import Any

from .design import Design, Section, geometry
from .pricing import price_range
from .settings import get_settings

# Each one is checked by the tests to break no rule at the starting values.
MODELS: list[tuple[str, str, str, Design]] = [
    ("classic", "קלאסי לחדר שינה", "שלושה תאים, תלייה משני הצדדים ומדפים באמצע.", Design()),
    ("kids", "חדר ילדים", "ארון לבן ונמוך יותר, עם מגירות בגובה של ילד.", Design(
        width=1600, height=2200, tone="white",
        sections=[Section(rod=True, shelves=1, drawers=0), Section(rod=False, shelves=4, drawers=2)])),
    ("sliding", "דלתות הזזה רחב", "לקיר ארוך, בלי דלתות שנפתחות לתוך החדר.", Design(
        width=3000, depth=700, doors="sliding", material="mdf", finish="formica", tone="walnut",
        sections=[Section(rod=True, shelves=1, drawers=0), Section(rod=False, shelves=5, drawers=0),
                  Section(rod=False, shelves=3, drawers=2), Section(rod=True, shelves=1, drawers=0)])),
    ("lacquer", "חזית צבע בתנור", "סנדוויץ׳ עם חזית צבועה חלקה, ומדפים מחוזקים.", Design(
        width=2800, material="plywood", finish="lacquer", tone="smoke", thick_shelves=True,
        sections=[Section(rod=True, shelves=1, drawers=2), Section(rod=False, shelves=5, drawers=0),
                  Section(rod=False, shelves=5, drawers=0), Section(rod=True, shelves=1, drawers=0)])),
    ("hall", "צר למסדרון", "עומק קטן, מדפים בלבד, למגבות ולמצעים.", Design(
        width=1000, height=2200, depth=450, soft_close=False,
        sections=[Section(rod=False, shelves=5, drawers=0), Section(rod=False, shelves=5, drawers=0)])),
]


def catalog() -> list[dict[str, Any]]:
    """What the customer may see: the design, its shape and a price range. Never cost lines."""
    rules, prices = get_settings()
    return [{"id": key, "name": name, "blurb": blurb, "design": d.data(), "geometry": geometry(d, rules),
             "range": price_range(d, rules, prices)} for key, name, blurb, d in MODELS]
