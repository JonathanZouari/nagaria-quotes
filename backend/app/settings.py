from typing import Any

from psycopg.types.json import Jsonb

from .db import query
from .design import DEFAULT_RULES, Rules
from .errors import UserError
from .pricing import DEFAULT_PRICES, Prices

# These divide lengths, so zero would break every drawing.
_NOT_ZERO = ("board", "maxSpan", "maxThickSpan", "minSection", "maxHinged", "maxSliding", "drawerSpace")


def get_settings() -> tuple[Rules, Prices]:
    saved = {row["key"]: row["value"] for row in query("select key, value from settings")}
    return {**DEFAULT_RULES, **saved.get("rules", {})}, {**DEFAULT_PRICES, **saved.get("prices", {})}


def _number(value: Any, top: float) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool) and 0 <= value <= top


def save_settings(prices: dict[str, Any], rules: dict[str, Any]) -> None:
    ok = (prices.keys() == DEFAULT_PRICES.keys() and rules.keys() == DEFAULT_RULES.keys()
          and all(v is None or _number(v, 1_000_000) for v in prices.values())
          and all(_number(v, 10_000) and v == int(v) for v in rules.values()))
    if not ok:
        raise UserError("יש ערך לא תקין. צריך מספרים חיוביים בלבד.")
    if prices["vatPct"] is None or prices["marginPct"] is None:
        raise UserError("חייבים למלא אחוז מע״מ ואחוז רווח.")
    if any(rules[k] < 1 for k in _NOT_ZERO):
        raise UserError("עובי, אורך ורוחב בכללי הנגרות חייבים להיות גדולים מאפס.")
    query("""insert into settings (key, value) values ('prices', %(p)s), ('rules', %(r)s)
             on conflict (key) do update set value = excluded.value""",
          {"p": Jsonb(prices), "r": Jsonb({k: int(v) for k, v in rules.items()})})
