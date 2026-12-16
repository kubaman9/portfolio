import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_from_mongo as b  # noqa: E402


def test_dec15_shape_dedupes():
    sgp = {"bet": "SGP: A Over 1.5 + B Under 2.5", "stake_units": 0, "tags": ["sgp", "watch"], "legs_detail": [{}]}
    days = {"2026-12-15": {"slips": [dict(sgp)], "watch": [dict(sgp), {"bet": "Under 170.5", "stake_units": 0}]}}
    assert b.split_watch_slips(days) == 1
    d = days["2026-12-15"]
    assert d["slips"] == []
    assert [w["bet"] for w in d["watch"]].count(sgp["bet"]) == 1


def test_slip_only_moves_with_grade():
    sgp = {"bet": "SGP: Steelers +6.5 + Under 37.5", "stake_units": 0, "tags": ["companion"], "result": "OPEN"}
    grades = {("2026-12-14", b._bet_key(sgp["bet"])): {"result": "LOSS", "paper_units": -1}}
    days = {"2026-12-14": {"slips": [sgp], "watch": []}}
    b.split_watch_slips(days, grades)
    w = days["2026-12-14"]["watch"][0]
    assert w["result"] == "LOSS" and w["paper_units"] == -1 and days["2026-12-14"]["slips"] == []


def test_staked_slip_stays():
    real = {"bet": "Parlay: X + Y", "stake_units": 0.1, "tags": ["sgp"]}
    days = {"2026-12-09": {"slips": [real], "watch": []}}
    assert b.split_watch_slips(days) == 0
    assert days["2026-12-09"]["slips"] == [real]


def test_old_shape_uses_legs():
    old = {"legs": "Steelers ML + Under 37.5", "shape": "watch", "stake_units": 0, "result": "OPEN"}
    days = {"2026-11-27": {"slips": [old], "watch": [{"bet": "Steelers ML + Under 37.5"}]}}
    b.split_watch_slips(days)
    assert days["2026-11-27"]["slips"] == [] and len(days["2026-11-27"]["watch"]) == 1


if __name__ == "__main__":
    for n, f in list(globals().items()):
        if n.startswith("test_"):
            f()
    print("ok")
