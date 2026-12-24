import pytest

from app.auth import allow, make_session, password_ok, session_ok
from app.catalog import MODELS
from app.design import DEFAULT_RULES as R
from app.design import Action, Design, apply_action, find_issues, geometry, missing_fields
from app.errors import UserError
from app.pricing import DEFAULT_PRICES as P
from app.pricing import calc_lines, line_total, missing_prices, price_range, sanity_gap, totals
from app.projects import clean_phone

SHELF = {"rod": False, "shelves": 4, "drawers": 0}
D = Design()


def make(**p):
    return Design.model_validate({**D.data(), **p})


def codes(d):
    return [i["code"] for i in find_issues(d, R)]


def fixed(d, code):
    """Every design you get by pressing one of the offered fixes."""
    issue = next(i for i in find_issues(d, R) if i["code"] == code)
    return [apply_action(d, Action(**f["action"])) for f in issue["fixes"]]


def total(**p):
    return totals(calc_lines(make(**p), R, P), P["marginPct"], P["vatPct"])["total"]


def test_section_width_matches_the_prd_example():
    assert geometry(make(width=1276, sections=[SHELF, SHELF]), R)["sectionWidth"] == pytest.approx(591)


def test_door_counts():
    assert geometry(D, R)["doorCount"] == 6
    assert geometry(make(doors="sliding", width=3000), R)["doorCount"] == 3


@pytest.mark.parametrize("rod", [True, False])
@pytest.mark.parametrize("drawers", [0, 2])
@pytest.mark.parametrize("shelves", [1, 2, 3])
def test_shelves_stay_above_drawers_and_below_hanging(rod, drawers, shelves):
    g = geometry(make(sections=[{"rod": rod, "drawers": drawers, "shelves": shelves}]), R)
    at = g["sections"][0]["shelvesAt"]
    top = g["innerHeight"] - (R["rodSpace"] if rod else 0)
    assert len(set(at)) == shelves
    assert all(max(1, drawers * R["drawerSpace"]) <= y <= min(top + 0.001, g["innerHeight"] - 1) for y in at)


def test_issues_and_their_fixes():
    assert codes(D) == []
    long = make(width=1276, sections=[SHELF])
    assert len(fixed(long, "span")) == 2 and all("span" not in codes(x) for x in fixed(long, "span"))
    [deeper] = fixed(make(doors="sliding"), "hang")
    assert deeper.depth == 700 and "hang" not in codes(deeper)
    [fewer] = fixed(make(width=1000, sections=[SHELF] * 5), "narrow")
    assert "narrow" not in codes(fewer)
    [hinged] = fixed(make(width=1000, doors="sliding"), "sliding")
    assert hinged.doors == "hinged"
    assert "tall" in codes(make(height=2600))
    assert "full-0" in codes(make(height=1400, sections=[{"rod": True, "shelves": 0, "drawers": 3}]))
    assert "full-0" in codes(make(height=1000, sections=[{"rod": False, "shelves": 8, "drawers": 0}]))


def test_actions_change_only_what_was_asked():
    before = D.data()
    after = apply_action(D, Action(type="section", index=1, patch={"drawers": 1}))
    assert after.sections[1].drawers == 1 and after.sections[0] == D.sections[0] and D.data() == before


@pytest.mark.parametrize("action, text", [
    ({"type": "set", "patch": {"width": 90000}}, "רוחב"), ({"type": "set", "patch": {"width": "x"}}, "רוחב"),
    ({"type": "sectionCount", "count": 0}, "תאים"), ({"type": "sectionCount", "count": 11}, "תאים"),
    ({"type": "set", "patch": {"doors": "round"}}, "לא תקין")])
def test_bad_values_are_refused_with_a_reason(action, text):
    with pytest.raises(UserError, match=text):
        apply_action(D, Action(**action))


def test_missing_details():
    assert len(missing_fields(D)) == 4
    assert missing_fields(make(address="א", floor=0, targetDate="מרץ", budgetUnknown=True)) == []


def test_totals_and_rounding():
    assert totals([{"label": "a", "qty": 2, "unitPrice": 500}], 30, 18) == {"cost": 1000, "profit": 300, "vat": 234, "total": 1534}
    assert line_total({"qty": 1, "unitPrice": 2.5}) == 3


def test_price_is_the_same_as_in_the_approved_mockup():
    # Numbers taken from the mockup, which ran the earlier TypeScript version of these rules.
    side = {"rod": True, "shelves": 1, "drawers": 2}
    mock = dict(sections=[side, {"rod": False, "shelves": 5, "drawers": 0}, side], floor=2, elevator=True)
    assert price_range(make(**mock), R, P) == {"low": 13350, "high": 18050}
    assert price_range(make(**mock, doors="sliding"), R, P) == {"low": 12700, "high": 17150}
    assert total(**mock, doors="sliding", width=2410) == 14936


def test_price_grows_with_the_wardrobe():
    assert min(total(width=3000), total(finish="lacquer"), total(material="plywood"), total(floor=3)) > total()
    assert total(floor=3, elevator=True) == total()
    assert abs(sanity_gap(D, R, P, total())) < 25


def test_missing_price_hides_the_range():
    assert price_range(D, R, {**P, "rod": None}) is None
    assert missing_prices(calc_lines(D, R, {**P, "rod": None})) == ["מוטות תלייה"]
    assert price_range(D, R, {**P, "wastePct": None}) is None
    assert price_range(D, R, {**P, "board_mdf": None}) is not None


def test_phone():
    assert clean_phone("+972 50-123-4567") == "0501234567"
    assert clean_phone("02-1234567") == "021234567"
    assert clean_phone("123") is None


def test_session():
    s = make_session()
    assert session_ok(s) and not session_ok(s, now=4e9)
    for bad in (None, "", ".", "x.y", "²." + s.split(".")[1], "9999999999." + s.split(".")[1]):
        assert not session_ok(bad)
    assert password_ok("test-password") and not password_ok("סיסמה")


def test_rate_limit_recovers():
    assert [allow("k", 2, 100, t) for t in (1, 2, 3, 500)] == [True, True, False, True]


@pytest.mark.parametrize("key, name, blurb, d", MODELS)
def test_catalog_models_can_be_built_and_priced(key, name, blurb, d):
    assert find_issues(d, R) == [] and price_range(d, R, P) is not None
