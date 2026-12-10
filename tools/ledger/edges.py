"""Edge board: which reasons behind a pick have shown value at the fair close.

Every pick carries reasons (tags, thesis_quality, anchor_quality, pick_grade, its
sport/bet type) and watch picks carry a watch reason. A reason earns its place by the
fair-close EV (xev) of the bets made for it, not by wins: wins this small are mostly luck.

A reason moves through four states:
  too_few    fewer than MIN_XEV priced picks, nothing to say yet
  candidate  positive mean xev on enough picks (or seeded by hand): now tested forward,
             counting only picks dated after it was registered
  proven     forward test passed (FWD_MIN_XEV priced picks, mean xev at least FWD_MIN_MEAN,
             beat the close at least FWD_MIN_BEAT of the time)
  no_edge    forward test failed, or a large back sample with mean xev at or below zero

Only staked picks decide a staked reason's state. Watch reasons ("watch:floor_fill" ...)
are scored on watch picks, which are 0u paper bets. A watch result never moves a state by
itself; only its value at the close counts.
"""
import math

MIN_XEV = 15          # priced picks before a reason can become a candidate
BACK_NO_EDGE = 30     # priced picks with mean xev <= 0 before calling it no edge without a forward test
FWD_MIN_XEV = 20      # forward priced picks needed to decide a candidate
FWD_MIN_MEAN = 1.0    # forward mean xev, percent of stake, needed to call it proven
FWD_MIN_BEAT = 0.55   # forward share of priced picks that beat the close
GATES = {"min_xev": MIN_XEV, "back_no_edge": BACK_NO_EDGE, "fwd_min_xev": FWD_MIN_XEV,
         "fwd_min_mean_xev": FWD_MIN_MEAN, "fwd_min_beat": FWD_MIN_BEAT}

# Reasons worth testing from the Dec 10 review, registered even below MIN_XEV.
SEEDS = {"anchor:A": "Dec 10 review: sharp-priced anchor, +3.4% on 52",
         "grade:good": "Dec 10 review: +4% on 14",
         "tag:price_gap": "Dec 10 review: +3.2% on 7",
         "market:NBA/Player Prop": "Dec 10 review: NBA props"}
SEED_DATE = "2026-12-10"

ORDER = {"proven": 0, "candidate": 1, "no_edge": 2, "too_few": 3}


def reasons(r, watch=False):
    """Reason keys of one pick or watch pick."""
    out = set()
    for t in r.get("tags") or []:
        t = str(t).strip().lower()
        if t:
            out.add("tag:" + t)
    for field, pre in (("anchor_quality", "anchor"), ("thesis_quality", "thesis"), ("pick_grade", "grade")):
        v = r.get(field)
        if v:
            v = str(v).strip()
            out.add(f"{pre}:{v.upper() if pre == 'anchor' else v.lower()}")
    if not r.get("legs") and r.get("sport") and r.get("bet_type"):
        out.add(f"market:{r['sport']}/{r['bet_type']}")
    if watch and r.get("reason"):
        out.add("watch:" + str(r["reason"]).lower())
    return out


def _stats(items):
    xr = [r for r in items if isinstance(r.get("xev"), (int, float))]
    clv = [r for r in items if isinstance(r.get("clv"), (int, float))]
    xs = [r["xev"] for r in xr]
    mean = sum(xs) / len(xs) if xs else None
    se = None
    if len(xs) >= 2:
        var = sum((x - mean) ** 2 for x in xs) / (len(xs) - 1)
        se = math.sqrt(var / len(xs))
    W = sum(r.get("result") == "WIN" for r in items)
    L = sum(r.get("result") == "LOSS" for r in items)
    # beat the close: CLV > 0 where there is a CLV, else xev > 0 (point-adjusted closes)
    beat_rows = [r for r in items if isinstance(r.get("clv"), (int, float)) or isinstance(r.get("xev"), (int, float))]
    beat = sum((r["clv"] > 0) if isinstance(r.get("clv"), (int, float)) else (r["xev"] > 0) for r in beat_rows)
    return {"n": len(items), "W": W, "L": L, "n_xev": len(xr),
            "mean_xev": round(mean, 2) if mean is not None else None,
            "se": round(se, 2) if se is not None else None,
            "n_beat": len(beat_rows), "beat": beat,
            "estimated": sum(r.get("xev_method") == "point_adjusted" for r in xr),
            "n_clv": len(clv)}


def _status(back, fwd, registered):
    if registered:
        if fwd["n_xev"] >= FWD_MIN_XEV:
            rate = fwd["beat"] / fwd["n_beat"] if fwd["n_beat"] else 0
            if fwd["mean_xev"] >= FWD_MIN_MEAN and rate >= FWD_MIN_BEAT:
                return "proven"
            if fwd["mean_xev"] <= 0:
                return "no_edge"
        return "candidate"
    if back["n_xev"] >= BACK_NO_EDGE and back["mean_xev"] <= 0:
        return "no_edge"
    if back["n_xev"] >= MIN_XEV and back["mean_xev"] > 0:
        return "candidate"
    return "too_few"


def board(picks, watches, registry, today):
    """Score every reason. picks are graded staked rows, watches graded watch rows,
    registry {key: {"registered_at", "why"}} from earlier runs (updated in place).
    Returns (rows, registry)."""
    for k, why in SEEDS.items():
        registry.setdefault(k, {"registered_at": SEED_DATE, "why": why})
    staked, watched = {}, {}
    for r in picks:
        for k in reasons(r):
            staked.setdefault(k, []).append(r)
    for r in watches:
        for k in reasons(r, watch=True):
            watched.setdefault(k, []).append(r)
    rows = []
    for k in sorted(set(staked) | set(watched) | set(registry)):
        own = watched.get(k, []) if k.startswith("watch:") else staked.get(k, [])
        back = _stats(own)
        reg = registry.get(k)
        if not reg and back["n_xev"] >= MIN_XEV and back["mean_xev"] > 0:
            reg = registry[k] = {"registered_at": today, "why": f"mean xev {back['mean_xev']:+}% on {back['n_xev']}"}
        fwd = _stats([r for r in own if reg and (r.get("date") or "") > reg["registered_at"]])
        status = _status(back, fwd, bool(reg))
        if not reg and back["n_xev"] < 5 and status == "too_few":
            continue  # nothing priced yet and not under test: keep the board short
        w = _stats(watched.get(k, [])) if not k.startswith("watch:") else None
        rows.append({"key": k, "status": status, "back": back, "fwd": fwd,
                     "watch": w if w and w["n"] else None,
                     "registered_at": reg["registered_at"] if reg else None, "why": reg["why"] if reg else None})
    rows.sort(key=lambda x: (ORDER[x["status"]], -(x["back"]["mean_xev"] or -99)))
    return rows, registry


def watch_matches(watch, rows):
    """Proven reasons a watch pick shares. A watch may be promoted to a staked pick only
    when this is non-empty (daily.12f); the result of the watch itself never counts."""
    proven = {x["key"] for x in rows if x["status"] == "proven"}
    return sorted(reasons(watch, watch=True) & proven)
