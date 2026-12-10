"""Offline tests for the edge board, point-adjusted closes and close retries.
No network: ESPN calls are stubbed.

  pip install pymongo mongomock && python3 tools/ledger/test_edges.py
"""
import os
import sys

import mongomock

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import edges  # noqa: E402
import grade  # noqa: E402
import pipeline  # noqa: E402


def pick(date, xev, tags=(), clv=None, result="WIN", **kw):
    return dict(date=date, xev=xev, clv=clv, tags=list(tags), result=result, sport="NBA", bet_type="Spread", **kw)


# 1. a reason with positive value on enough picks becomes a candidate, then proven forward
back = [pick("2026-11-01", 3.0, ["edge_x"], clv=2) for _ in range(16)]
rows, reg = edges.board(back, [], {}, "2026-11-02")
row = {r["key"]: r for r in rows}["tag:edge_x"]
assert row["status"] == "candidate" and reg["tag:edge_x"]["registered_at"] == "2026-11-02", row
fwd = [pick("2026-11-05", 2.0, ["edge_x"], clv=1) for _ in range(20)]
rows, reg = edges.board(back + fwd, [], reg, "2026-11-30")
row = {r["key"]: r for r in rows}["tag:edge_x"]
assert row["status"] == "proven" and row["fwd"]["n_xev"] == 20, row
# a watch tagged edge_x now matches; one without the tag does not
assert edges.watch_matches({"tags": ["edge_x"], "reason": "floor_fill"}, rows) == ["tag:edge_x"]
assert edges.watch_matches({"tags": ["other"], "reason": "floor_fill"}, rows) == []

# 2. forward test fails -> no_edge
bad = [pick("2026-11-05", -2.0, ["edge_x"], clv=-1, result="WIN") for _ in range(20)]
rows, _ = edges.board(back + bad, [], {"tag:edge_x": {"registered_at": "2026-11-02", "why": "t"}}, "2026-11-30")
assert {r["key"]: r for r in rows}["tag:edge_x"]["status"] == "no_edge"

# 3. a watch winning more never proves anything: only xev counts
wins = [dict(date="2026-11-05", result="WIN", reason="marquee_no_edge", xev=-3.0, clv=-1) for _ in range(40)]
rows, _ = edges.board([], wins, {}, "2026-11-30")
assert {r["key"]: r for r in rows}["watch:marquee_no_edge"]["status"] == "no_edge"

# 4. seeds are always on the board
rows, reg = edges.board([], [], {}, "2026-12-10")
assert {"anchor:A", "grade:good", "tag:price_gap", "market:NBA/Player Prop"} <= {r["key"] for r in rows}

# 5. point-adjusted fair close: a better number than the close lifts the probability
assert grade.point_adjusted_fair(0.5, 2, "NBA", "total") > 0.5
assert grade.point_adjusted_fair(0.5, -2, "NBA", "total") < 0.5
assert grade.point_adjusted_fair(0.5, 1.5, "NHL", "total") is None  # too far
assert grade.point_adjusted_fair(0.5, 1, "Darts", "total") is None   # unknown sport

ODDS = {"provider": {"name": "DraftKings"},
        "close": {"total": {"american": "40.5"}, "under": {"decimal": 1.91, "american": "-110"},
                  "over": {"decimal": 1.91, "american": "-110"}}}
grade.core_odds = lambda sk, lg, ev_id: ODDS
u = grade.closing_for(dict(bet="Under 38.5", bet_type="Total", sport="NFL", price_decimal=1.91), "f", "nfl", "1", [])
assert u["xev_method"] == "point_adjusted" and u["xev"] < 0 and "clv" not in u and u["point_move"] == -2, u
u = grade.closing_for(dict(bet="Under 40.5", bet_type="Total", sport="NFL", price_decimal=1.95), "f", "nfl", "1", [])
assert u["xev_method"] == "close_price" and "clv" in u, u

# 6. step_close retries an old single with no xev, at most CLOSE_MAX_TRIES times
db = mongomock.MongoClient()["betting_agent"]
db.picks.insert_one(dict(date="2026-09-10", sport="NFL", matchup="A @ B", bet="Under 38.5", bet_type="Total",
                         price_decimal=1.91, stake_units=0.5, result="WIN", units=0.45, xev_tried=True))
pipeline.find_event = lambda *a: ("football", "nfl", {"id": "1"})
pipeline.competitors = lambda ev: []
pipeline.closing_for = lambda p, *a: None  # no close found
pipeline.write_back = lambda *a, **k: None
for _ in range(5):
    pipeline.step_close(db)
p = db.picks.find_one()
assert p["close_tries"] == pipeline.CLOSE_MAX_TRIES and p["clv_note"] == "no closing line found", p
pipeline.closing_for = grade.closing_for
db.picks.update_one({}, {"$set": {"close_tries": 0}})
pipeline.step_close(db)
p = db.picks.find_one()
assert p["xev_method"] == "point_adjusted" and isinstance(p["xev"], float), p

# 7. summary carries the edge board and keeps the registry between runs
db.watch_stats.insert_one({"_id": "current", "n": 2, "W": 1, "L": 1, "paper_units": 0.1, "exp_roi": -1.0})
pipeline.quality_check = lambda db: {}
pipeline.step_summary(db)
s = db.ledger_summary.find_one({"_id": "current"})
assert "edges" in s and s["edges"]["gates"]["fwd_min_xev"] == 20 and s["edges"]["tandem"]["watch_n"] == 2
assert "anchor:A" in db.edge_board.find_one({"_id": "current"})["registry"]
print("edges tests passed")
