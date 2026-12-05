#!/usr/bin/env python3
"""Build the public stock dashboard (stocks/index.html) from MongoDB stock_agent.

  MONGODB_URI=... python3 tools/stocks/build_from_mongo.py --out /tmp/stocks/index.html \
      [--existing ../ghpages/stocks/index.html]
  python3 tools/stocks/build_from_mongo.py --json-in raw.json --out x.html   # local test, no Mongo
  ... --dump-json payload.json                                              # write the public payload

THIS PAGE IS PUBLIC. Only allowlisted fields are copied out of Mongo, and every
string is scrubbed for anything that looks like account data (share counts,
balances, cash, cost basis, account numbers, private Notion links, email
addresses). Real share counts and cash are never stored in Mongo in the first
place; they live only in a private Notion page. The paper simulation is shown as
index levels (start = 100) and % returns, never as values, units or weights.

With --existing, nothing is written and "unchanged" is printed when the content
hash matches the page already published, so a frequent cron only commits when
the data changed.
"""
import argparse
import datetime as dt
import hashlib
import json
import math
import os
import re
import shutil
import subprocess
import sys
import tempfile
from zoneinfo import ZoneInfo

HERE = os.path.dirname(os.path.abspath(__file__))
ET = ZoneInfo("America/New_York")
PLACEHOLDER = "/*__STOCK_DATA__*/null"
HIDDEN = "[hidden]"

# ------------------------------------------------------------------ privacy
_REDACT = [
    # balances and account words followed by an amount
    r"(?i)\b(buying power|cash balance|cash available|available cash|settled cash|account value|account balance|"
    r"portfolio value|total value|net worth|cost basis|avg(?:\.|erage)? cost|market value|unrealized (?:p&l|gain|loss)|"
    r"total (?:gain|return)\s*\$)\s*[:=]?\s*\$?\s?[\d,]+(?:\.\d+)?",
    # "23 shares", "2.5 sh", "3 units of"
    r"(?i)\b\d[\d,]*(?:\.\d+)?\s*(?:shares?|sh\b|units? of)",
    # "% of my portfolio/account", "portfolio weight 12%"
    r"(?i)\b\d+(?:\.\d+)?\s*%\s*of\s*(?:my|your|the|his|total)?\s*(?:portfolio|account|holdings|net worth)",
    r"(?i)\b(?:portfolio|account)\s*weight\s*[:=]?\s*\d+(?:\.\d+)?\s*%",
    # account numbers
    r"(?i)\b(?:account|acct)\.?\s*(?:number|no\.?|#)\s*[:#]?\s*[\dX*•-]{3,}",
    r"(?i)\bending in\s*\d{3,4}\b",
    r"(?i)\*{2,}\s?\d{3,4}\b",
    # private links and email addresses
    r"(?i)https?://(?:www\.)?notion\.(?:so|site)/\S*",
    r"(?i)https?://\S*\.notion\.site/\S*",
    r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}",
]
_REDACT_RE = [re.compile(p) for p in _REDACT]
# keys that must never be published, whatever the section
_PRIVATE_KEYS = re.compile(r"(?i)^(shares?|units|qty|quantity|position_size|cash|balance|buying_power|cost|"
                           r"cost_basis|avg_cost|average_cost|market_value|weight|weight_pct|pct_of_portfolio|"
                           r"pnl|pnl_usd|unrealized|realized|account.*|email|sim_units.*)$")


class Scrubber:
    def __init__(self):
        self.count = 0

    def s(self, x, limit=2000):
        if x is None:
            return None
        if not isinstance(x, str):
            x = str(x)
        for rx in _REDACT_RE:
            x, n = rx.subn(HIDDEN, x)
            self.count += n
        x = x.strip()
        return x[:limit] + ("…" if len(x) > limit else "")


def num(x, nd=2):
    if x is None or isinstance(x, bool):
        return None
    try:
        v = float(x)
    except (TypeError, ValueError):
        return None
    if v != v or v in (float("inf"), float("-inf")):
        return None
    return round(v, nd)


def url_ok(u):
    if not isinstance(u, str):
        return None
    u = u.strip()
    if not re.match(r"^https://[A-Za-z0-9.-]+(/[^\s\"'<>]*)?$", u):
        return None
    if re.search(r"(?i)notion\.(so|site)|token=|session|sig=|signature=|auth=", u):
        return None
    return u


def ticker_ok(t):
    if not isinstance(t, str):
        return None
    t = t.strip().upper()
    return t if re.fullmatch(r"[A-Z0-9.\-^=]{1,12}", t) else None


def pick(sc, doc, spec):
    """Copy allowlisted keys. spec: {key: 's'|'n'|'n0'|'n4'|'t'|'u'|'b'|'d'|callable}."""
    out = {}
    if not isinstance(doc, dict):
        return out
    for k, kind in spec.items():
        if k not in doc or _PRIVATE_KEYS.match(k):
            continue
        v = doc[k]
        if callable(kind):
            v = kind(v)
        elif kind == "s":
            v = sc.s(v)
        elif kind == "n":
            v = num(v)
        elif kind == "n0":
            v = num(v, 0)
        elif kind == "n4":
            v = num(v, 4)
        elif kind == "t":
            v = ticker_ok(v)
        elif kind == "u":
            v = url_ok(v)
        elif kind == "b":
            v = bool(v)
        elif kind == "d":
            v = str(v)[:25] if v else None
        if v not in (None, "", []):
            out[k] = v
    return out


def slist(sc, xs, limit=12, n=600):
    if isinstance(xs, str):
        xs = [xs]
    if not isinstance(xs, list):
        return []
    return [y for y in (sc.s(x, n) for x in xs[:limit]) if y]


def sources(sc, xs, limit=12):
    out = []
    for x in (xs or [])[:limit]:
        if isinstance(x, dict):
            u = url_ok(x.get("url"))
            t = sc.s(x.get("title") or x.get("name") or u, 160)
            if u or t:
                out.append({"title": t, "url": u})
    return out


def et_date(iso_s):
    try:
        t = dt.datetime.fromisoformat(str(iso_s).replace("Z", "+00:00"))
        if t.tzinfo is None:
            t = t.replace(tzinfo=dt.timezone.utc)
        return t.astimezone(ET).date().isoformat()
    except Exception:
        return None


# ------------------------------------------------------------------ sections
def brief_public(sc, b):
    out = pick(sc, b, {"_id": "d", "date": "d", "run": "s", "status": "s", "market_tone": "s", "headline": "s",
                       "holdings_price_label": "s", "backfilled": "b", "created_at": "d", "updated_at": "d"})
    out["takeaways"] = slist(sc, b.get("takeaways"), 5)
    out["risk"] = slist(sc, b.get("risk"), 6)
    out["snapshot"] = [pick(sc, x, {"name": "s", "value": "s", "change_pct": "n", "as_of": "s"})
                       for x in (b.get("snapshot") or [])[:12] if isinstance(x, dict)]
    out["catalysts"] = [pick(sc, x, {"time": "s", "event": "s", "why": "s", "ticker": "t"})
                        for x in (b.get("catalysts") or [])[:12] if isinstance(x, dict)]
    hspec = {"ticker": "t", "name": "s", "price": "n", "day_pct": "n", "premarket_pct": "n", "r5d_pct": "n",
             "r1m_pct": "n", "ytd_pct": "n", "vs50_pct": "n", "vs200_pct": "n", "range52_pos_pct": "n0",
             "next_earnings": "s", "thesis": "s", "thesis_reason": "s", "news": "s", "dividend": "s"}
    out["holdings"] = [pick(sc, x, hspec) for x in (b.get("holdings") or [])[:20] if isinstance(x, dict)]
    news = []
    for x in (b.get("news") or [])[:20]:
        if not isinstance(x, dict):
            continue
        n = pick(sc, x, {"ticker": "t", "headline": "s", "summary": "s", "source": "s", "url": "u",
                         "published": "s"})
        tone = str(x.get("tone") or "").strip().lower()
        if tone in ("good", "bad", "neutral"):
            n["tone"] = tone
        pts = slist(sc, x.get("points"), 3, 220)
        if pts:
            n["points"] = pts
        news.append(n)
    out["news"] = news
    dd = b.get("deep_dive")
    if isinstance(dd, dict):
        d = pick(sc, dd, {"ticker": "t", "title": "s", "verdict": "s", "summary": "s", "what_changes": "s"})
        d["points"] = slist(sc, dd.get("points"), 10)
        d["bull"] = slist(sc, dd.get("bull"), 6)
        d["bear"] = slist(sc, dd.get("bear"), 6)
        d["metrics"] = [pick(sc, m, {"name": "s", "value": "s", "note": "s"})
                        for m in (dd.get("metrics") or [])[:12] if isinstance(m, dict)]
        d["sources"] = sources(sc, dd.get("sources"))
        out["deep_dive"] = d
    idea = b.get("idea")
    if isinstance(idea, dict):
        i = pick(sc, idea, {"ticker": "t", "name": "s", "summary": "s", "overlap": "s", "next_research": "s",
                            "verdict": "s"})
        i["why"] = slist(sc, idea.get("why"), 6)
        i["risks"] = slist(sc, idea.get("risks"), 6)
        out["idea"] = i
    sspec = {"id": "s", "type": "s", "action": "s", "ticker": "t", "reason": "s", "confidence": "s",
             "sim_order_id": "s", "setup_id": "s", "size_pct_of_book": "n", "from_view": "s"}
    out["suggestions"] = [pick(sc, x, sspec) for x in (b.get("suggestions") or [])[:12] if isinstance(x, dict)]
    views = []
    for v in (b.get("views") or [])[:5]:
        if not isinstance(v, dict):
            continue
        x = pick(sc, v, {"book": "s", "name": "s", "stance": "s", "summary": "s"})
        x["points"] = slist(sc, v.get("points"), 3, 220)
        x["suggestions"] = [pick(sc, y, sspec) for y in (v.get("suggestions") or [])[:6] if isinstance(y, dict)]
        views.append({k: val for k, val in x.items() if val not in (None, "", [])})
    out["views"] = views
    j = b.get("judge")
    if isinstance(j, dict):
        jj = pick(sc, j, {"summary": "s", "why": "s", "sided_with": "s", "overruled": "s"})
        pts = slist(sc, j.get("points"), 4, 220)
        if pts:
            jj["points"] = pts
        out["judge"] = jj
    out["sources"] = sources(sc, b.get("sources"), 20)
    out["errors"] = slist(sc, b.get("errors"), 6, 300)
    return {k: v for k, v in out.items() if v not in (None, "", [], {})}


def setup_public(sc, s):
    out = pick(sc, s, {"_id": "s", "date": "d", "ticker": "t", "direction": "s", "entry_type": "s", "entry": "n",
                       "stop": "n", "target": "n", "rr": "n", "sim": "b", "catalyst": "s", "confirm": "s",
                       "invalidation": "s", "status": "s", "triggered_on": "d", "fill_price": "n", "exit_on": "d",
                       "exit_price": "n", "result_r": "n", "sessions": "n0", "note": "s", "sim_note": "s"})
    if "rr" not in out and all(k in out for k in ("entry", "stop", "target")) and out["entry"] != out["stop"]:
        out["rr"] = round(abs(out["target"] - out["entry"]) / abs(out["entry"] - out["stop"]), 2)
    return out


def drawdown(vals):
    peak, worst = None, 0.0
    for v in vals:
        if v is None:
            continue
        peak = v if peak is None or v > peak else peak
        worst = min(worst, v / peak - 1)
    return round(100 * worst, 2)


def sim_public(sc, state, equity, trades, orders):
    if not state:
        return None
    # engine_ran_at is left out on purpose: it changes every run and would force a commit each time
    out = pick(sc, state, {"start_date": "d", "last_date": "d"})
    out["rules"] = slist(sc, state.get("rules"), 20, 400)
    out["notes"] = slist(sc, state.get("notes"), 10, 300)
    names = ["sim", "hold", "voo"] + sorted(k for k in (state.get("books") or {})
                                            if k not in ("sim", "hold", "voo") and re.fullmatch(r"[a-z_]{2,20}", k))
    series = []
    for e in sorted(equity, key=lambda x: x.get("date", "")):
        ix = e.get("index") or {}
        row = {"date": e.get("date")}
        for k in names:
            if num(ix.get(k), 3) is not None:
                row[k] = num(ix.get(k), 3)
        if row["date"] and row.get("sim") is not None:
            series.append(row)
    out["series"] = series
    m = {}
    for k in names:
        vals = [r[k] for r in series if r.get(k) is not None]
        if vals:
            m[k] = {"index": vals[-1], "ret_pct": round(vals[-1] - 100, 2), "max_dd_pct": drawdown(vals)}
            if len(vals) > 1:
                m[k]["day_pct"] = round(100 * (vals[-1] / vals[-2] - 1), 2)
    out["metrics"] = m
    if "sim" in m and "hold" in m:
        out["edge_vs_hold_pts"] = round(m["sim"]["index"] - m["hold"]["index"], 2)
    if "sim" in m and "voo" in m:
        out["edge_vs_voo_pts"] = round(m["sim"]["index"] - m["voo"]["index"], 2)
    out["sessions"] = max(len(series) - 1, 0)

    # positions: ticker, return since bought, and how the sim differs from the real mix. No units/weights.
    books = state.get("books") or {}
    simp = (books.get("sim") or {}).get("positions") or {}
    holdp = (books.get("hold") or {}).get("positions") or {}
    pos = []
    for t, p in sorted(simp.items()):
        u = float(p.get("units") or 0)
        hu = float((holdp.get(t) or {}).get("units") or 0)
        if u <= 1e-9:
            if hu > 1e-9:
                pos.append({"ticker": ticker_ok(t), "status": "sold"})
            continue
        avg = float(p.get("cost") or 0) / u if u else 0
        last = num(p.get("last"), 4)
        ret = round(100 * (last / avg - 1), 2) if avg and last else None
        if hu <= 1e-9:
            status = "new"
        elif u > hu * 1.002:
            status = "added"
        elif u < hu * 0.998:
            status = "trimmed"
        else:
            status = "unchanged"
        pos.append({"ticker": ticker_ok(t), "ret_pct": ret, "last": last, "status": status})
    for t, hp in sorted(holdp.items()):
        if float(hp.get("units") or 0) > 1e-9 and t not in simp:
            pos.append({"ticker": ticker_ok(t), "status": "sold"})
    out["positions"] = [p for p in pos if p.get("ticker")]

    out["trades"] = [pick(sc, t, {"date": "d", "ticker": "t", "side": "s", "price": "n", "pct_of_book": "n",
                                  "source": "s", "reason": "s", "pnl_pct": "n", "r": "n", "ref": "s", "book": "s"})
                     for t in sorted(trades, key=lambda x: (x.get("date", ""), x.get("_id", "")), reverse=True)[:80]]
    ords = []
    for o in sorted(orders, key=lambda x: str(x.get("created_at") or x.get("date") or ""), reverse=True)[:50]:
        r = pick(sc, o, {"_id": "s", "ticker": "t", "action": "s", "reason": "s", "status": "s", "note": "s",
                         "fill_date": "d", "fill_price": "n", "pnl_pct": "n", "filled_pct_of_book": "n",
                         "suggestion": "s", "created_at": "d", "book": "s"})
        r.setdefault("book", "sim")
        sz = o.get("size_pct_of_book")
        r["size"] = "all" if sz == "all" else num(sz)
        r["date"] = o.get("date") or et_date(o.get("created_at"))
        ords.append(r)
    out["orders"] = ords
    for t in out["trades"]:
        t.setdefault("book", "sim")

    # strategy views: each lens book's record against doing nothing
    lenses = []
    for L in state.get("lenses") or []:
        if not isinstance(L, dict) or L.get("key") not in names:
            continue
        k = L["key"]
        x = {"key": k, "name": sc.s(L.get("name") or k.title(), 40), "desc": sc.s(L.get("desc"), 200)}
        x.update(m.get(k) or {})
        if k in m and "hold" in m:
            x["edge_vs_hold_pts"] = round(m[k]["index"] - m["hold"]["index"], 2)
        x["moves"] = sum(1 for t in out["trades"] if t.get("book") == k and t.get("side") in ("buy", "sell"))
        lenses.append(x)
    out["lenses"] = lenses
    return out


def scorecard_public(sc, d):
    if not d:
        return None
    out = pick(sc, d, {"since": "d", "graded": "n0", "wins": "n0", "losses": "n0", "scratches": "n0",
                       "not_triggered": "n0", "void": "n0", "open": "n0", "pending": "n0", "total_r": "n",
                       "avg_r": "n", "win_rate": "n", "profit_factor": "n", "best": "n", "worst": "n",
                       "updated_at": "d", "rules": "s"})
    lg = d.get("legacy")
    if isinstance(lg, dict):
        out["legacy"] = pick(sc, lg, {"through": "d", "setups": "n0", "wins": "n0", "losses": "n0",
                                      "scratches": "n0", "not_triggered": "n0", "note": "s"})
    return out


def research_public(sc, r):
    out = pick(sc, r, {"_id": "s", "date": "d", "kind": "s", "title": "s", "summary": "s", "created_at": "d"})
    items = []
    for it in (r.get("items") or [])[:20]:
        if not isinstance(it, dict):
            continue
        x = pick(sc, it, {"topic": "s", "ticker": "t", "body": "s"})
        x["points"] = slist(sc, it.get("points"), 12)
        x["sources"] = sources(sc, it.get("sources"))
        items.append({k: v for k, v in x.items() if v not in (None, "", [])})
    out["items"] = items
    return out


def _r(x, nd=2):
    return round(x, nd) if isinstance(x, (int, float)) and math.isfinite(x) else None


def market_public(history, names):
    """Per-ticker stats from public daily closes (engine collection `history`)."""
    out = {}
    for h in history or []:
        t = ticker_ok(h.get("ticker") or h.get("_id"))
        rows = [r for r in (h.get("closes") or []) if isinstance(r, (list, tuple)) and len(r) == 2
                and isinstance(r[1], (int, float)) and re.fullmatch(r"\d{4}-\d{2}-\d{2}", str(r[0]))]
        if not t or len(rows) < 2:
            continue
        rows.sort(key=lambda r: r[0])
        dates = [r[0] for r in rows]
        closes = [float(r[1]) for r in rows]
        last, prev, asof, live = closes[-1], closes[-2], dates[-1], False
        lv = h.get("live") or {}
        if isinstance(lv.get("price"), (int, float)) and str(lv.get("time", ""))[:10] >= asof:
            prev, last, live = closes[-1], float(lv["price"]), True
        series = closes + ([last] if live else [])

        def back(n):
            return series[-1 - n] if len(series) > n else None

        def chg(a):
            return _r(100 * (last / a - 1)) if a else None

        year = (live and str(lv["time"])[:4]) or asof[:4]
        prior = [c for d, c in zip(dates, closes) if d[:4] < year]
        win = closes[-252:] + ([last] if live else [])
        lo, hi = min(win), max(win)
        sma = lambda n: (sum(series[-n:]) / n) if len(series) >= n else None
        s50, s200 = sma(50), sma(200)
        out[t] = {
            "name": names.get(t), "last": _r(last), "asof": asof, "live": live,
            "live_time": str(lv.get("time")) if live else None,
            "day_pct": chg(prev), "r5d_pct": chg(back(5)), "r1m_pct": chg(back(21)), "r3m_pct": chg(back(63)),
            "ytd_pct": chg(prior[-1]) if prior else None,
            "vs50_pct": chg(s50), "vs200_pct": chg(s200),
            "lo52": _r(lo), "hi52": _r(hi), "range52_pos_pct": _r(100 * (last - lo) / (hi - lo), 0) if hi > lo else None,
            "spark": [_r(c) for c in series[-64:]], "spark_from": dates[-64:][0],
        }
    return out


def assemble(raw):
    """raw: dict of plain Mongo docs (see load_from_mongo). Returns the public payload."""
    sc = Scrubber()
    cfg = raw.get("config") or {}
    holdings = []
    for h in cfg.get("holdings") or []:
        if isinstance(h, dict):
            x = pick(sc, h, {"ticker": "t", "name": "s", "kind": "s"})
        else:
            x = {"ticker": ticker_ok(h)}
        if x.get("ticker"):
            holdings.append(x)
    watch = [ticker_ok(w if isinstance(w, str) else (w or {}).get("ticker")) for w in cfg.get("watchlist") or []]
    names = {x["ticker"]: x.get("name") for x in holdings}
    for w in cfg.get("watchlist") or []:
        if isinstance(w, dict) and ticker_ok(w.get("ticker")):
            names[ticker_ok(w.get("ticker"))] = sc.s(w.get("name"), 80) if w.get("name") else None
    wanted = {x["ticker"] for x in holdings} | {w for w in watch if w}
    briefs = sorted(raw.get("briefs") or [], key=lambda b: b.get("date") or b.get("_id") or "", reverse=True)[:45]
    setups = sorted(raw.get("setups") or [], key=lambda s: (s.get("date") or "", s.get("_id") or ""), reverse=True)[:120]
    research = sorted(raw.get("research") or [], key=lambda r: (r.get("date") or "", r.get("created_at") or ""),
                      reverse=True)[:14]
    runs = sorted(raw.get("runs") or [], key=lambda r: str(r.get("started_at") or ""), reverse=True)[:12]
    payload = {
        "title": "Kubaman Desk",
        "holdings": holdings,
        "watchlist": [w for w in watch if w],
        "briefs": [brief_public(sc, b) for b in briefs],
        "setups": [setup_public(sc, s) for s in setups],
        "scorecard": scorecard_public(sc, raw.get("scorecard")),
        "sim": sim_public(sc, raw.get("sim_state"), raw.get("sim_equity") or [], raw.get("sim_trades") or [],
                          raw.get("sim_orders") or []),
        "market": market_public([h for h in raw.get("history") or []
                                 if ticker_ok(h.get("ticker") or h.get("_id")) in wanted], names),
        "research": [research_public(sc, r) for r in research],
        "runs": [pick(sc, r, {"started_at": "d", "finished_at": "d", "kind": "s", "status": "s", "summary": "s"})
                 for r in runs],
    }
    payload["privacy"] = {"redactions": sc.count}
    return payload


# ------------------------------------------------------------------ io
def _plain(x):
    """Mongo types -> JSON-safe plain values."""
    if isinstance(x, dict):
        return {str(k): _plain(v) for k, v in x.items()}
    if isinstance(x, (list, tuple)):
        return [_plain(v) for v in x]
    if isinstance(x, (dt.datetime, dt.date)):
        return x.isoformat()
    if isinstance(x, (str, int, float, bool)) or x is None:
        return x
    return str(x)


def load_from_mongo(uri):
    from pymongo import MongoClient
    return load_from_db(MongoClient(uri, serverSelectionTimeoutMS=20000)["stock_agent"])


def load_from_db(db):
    one = lambda c, i: _plain(db[c].find_one({"_id": i}))
    many = lambda c, q=None, sort=None, n=0: [_plain(d) for d in db[c].find(q or {}, sort=sort, limit=n)]
    return {
        "config": one("config", "current"),
        "briefs": many("briefs", sort=[("date", -1)], n=45),
        "setups": many("setups", sort=[("date", -1)], n=120),
        "scorecard": one("scorecard", "current"),
        "sim_state": one("sim", "state"),
        "sim_equity": many("sim_equity", sort=[("date", 1)]),
        "sim_trades": many("sim_trades", sort=[("date", -1)], n=80),
        "sim_orders": many("sim_orders", sort=[("created_at", -1)], n=50),
        "research": many("research", sort=[("date", -1)], n=14),
        "runs": many("runs", sort=[("started_at", -1)], n=12),
        "history": many("history"),
    }


def src_hash_of(path):
    try:
        m = re.search(r'<meta name="stocks-src" content="([0-9a-f]+)">', open(path, encoding="utf-8").read())
        return m.group(1) if m else None
    except FileNotFoundError:
        return None


def check_js(html):
    node = shutil.which("node")
    if not node:
        return None
    scripts = re.findall(r"<script(?![^>]*\bsrc=)[^>]*>(.*?)</script>", html, flags=re.S)
    for i, js in enumerate(scripts):
        with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False) as f:
            f.write(js)
            p = f.name
        try:
            r = subprocess.run([node, "--check", p], capture_output=True, text=True, timeout=60)
        finally:
            os.unlink(p)
        if r.returncode != 0:
            return f"script {i}: {r.stderr.strip()[:600]}"
    return None


def render(template, payload, src):
    data = json.dumps(payload, ensure_ascii=False, separators=(",", ":"), sort_keys=True)
    data = data.replace("</", "<\\/").replace("\u2028", "\\u2028").replace("\u2029", "\\u2029").replace("<!--", "<\\!--")
    if template.count(PLACEHOLDER) != 1:
        raise SystemExit("template must contain the data placeholder exactly once")
    build = dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    head = f'<meta name="stocks-src" content="{src}">\n<meta name="stocks-build" content="{build}">'
    html = template.replace(PLACEHOLDER, data).replace("<!--__STOCK_META__-->", head)
    return html


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True)
    ap.add_argument("--existing")
    ap.add_argument("--template-file", default=os.path.join(HERE, "template.html"))
    ap.add_argument("--json-in", help="raw docs as JSON (testing without Mongo)")
    ap.add_argument("--dump-json", help="also write the public payload here")
    args = ap.parse_args()

    if args.json_in:
        raw = json.load(open(args.json_in, encoding="utf-8"))
    else:
        uri = (os.environ.get("MONGODB_URI") or "").strip().strip('"').strip("'")
        if not uri.startswith(("mongodb+srv://", "mongodb://")):
            print("build: MONGODB_URI is not set to a connection string", file=sys.stderr)
            return 1
        raw = load_from_mongo(uri)
    payload = assemble(raw)
    template = open(args.template_file, encoding="utf-8").read()
    src = hashlib.sha256((json.dumps(payload, sort_keys=True) + template).encode("utf-8")).hexdigest()[:24]
    if args.dump_json:
        json.dump(payload, open(args.dump_json, "w", encoding="utf-8"), indent=1, ensure_ascii=False)
    if args.existing and src_hash_of(args.existing) == src:
        print(f"redactions={payload['privacy']['redactions']}")
        print("unchanged")
        return 0
    html = render(template, payload, src)
    err = check_js(html)
    if err:
        print(f"build: page script does not parse: {err}", file=sys.stderr)
        return 2
    os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
    with open(args.out, "w", encoding="utf-8") as f:
        f.write(html)
    print(f"briefs={len(payload['briefs'])} setups={len(payload['setups'])} "
          f"sim_sessions={(payload.get('sim') or {}).get('sessions')} redactions={payload['privacy']['redactions']}")
    print(f"built {args.out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
