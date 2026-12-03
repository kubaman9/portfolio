#!/usr/bin/env python3
"""Paper-trading engine for the stock dashboard (MongoDB database stock_agent).

PAPER ONLY. This never talks to a broker. It replays the daily brief's suggestions
against real daily price bars so the dashboard can show whether they actually help.

Books start from the same day (sim.state.start_date, at that day's close):
  sim   - starts as a copy of the real portfolio's mix and follows the brief's
          final suggestions (long setups it marks sim:true, and long-term orders).
  hold  - the same starting mix, never traded ("what if you did nothing").
  voo   - 100% VOO ("what if you just owned the index").
  lens books (sim.state.lenses, e.g. income, momentum, macro) - the same starting
          mix, each following only the orders its strategy view wrote
          (sim_orders.book = the lens name). The "sim" book follows the judge.

Each book is a notional 10,000-unit portfolio. Nothing here is the real account:
the real share counts and cash live only in a private Notion page, and
build_from_mongo.py publishes index levels and % returns, never units or values.

Inputs (written by the daily Claude runs):
  setups      _id "YYYY-MM-DD-TICKER[-n]": ticker, direction long|short,
              entry_type breakout|pullback, entry, stop, target, sim (bool),
              created_at (UTC ISO), status "pending"
  sim_orders  _id any: ticker, action buy|sell, size_pct_of_book (number, or "all"
              for a sell), reason, created_at (UTC ISO), status "pending",
              book (optional: "sim" by default, or a lens name)
  prices      _id "TICKER|YYYY-MM-DD": open, high, low, close, volume, dividend
              (cash amount on its ex-date, optional), source
Outputs:
  sim/state, sim_equity (one doc per session), sim_trades, setups status fields,
  sim_orders status fields, scorecard/current.

Rules (also shown on the dashboard):
  - Fills: market orders fill at the next session's open after they were written
    (same day if written before 9:30 ET). Setups fill only when the day's range
    trades through the entry; a gap past the entry fills at the open.
  - 0.05% slippage on every fill, no commissions.
  - Long only, no margin, no shorting in the books. Short setups are graded in the
    scorecard but never traded.
  - A long setup risks 0.5% of the book at its stop, capped at 10% of the book and
    at available cash. Long-term orders are capped at 10% of the book each and at
    2 per week.
  - If the stop and target both fall inside one day's range, it counts as a loss.
  - Setups expire after 5 sessions: untriggered -> not_triggered; still open ->
    closed at that session's close and graded by R (>= +0.5R win, <= -0.5R loss,
    otherwise scratch).
  - Dividends are credited as cash on the ex-date in every book.

Usage:  MONGODB_URI=... python3 tools/stocks/sim_engine.py [--no-fetch]
"""
import argparse
import datetime as dt
import json
import os
import sys
import time
import urllib.error
import urllib.request
from zoneinfo import ZoneInfo

ET = ZoneInfo("America/New_York")
SLIP = 0.0005
RISK_PER_SETUP = 0.005
MAX_SETUP_POS = 0.10
MAX_LT_ORDER = 0.10
MAX_LT_PER_WEEK = 2
SETUP_SESSIONS = 5
LT_ORDER_SESSIONS = 3
WIN_R, LOSS_R = 0.5, -0.5
OPEN_T = dt.time(9, 30)
CLOSE_DONE_T = dt.time(16, 30)
BASE_BOOKS = ("sim", "hold", "voo")
PASSIVE = ("hold", "voo")


def now_utc():
    return dt.datetime.now(dt.timezone.utc)


def iso(t=None):
    return (t or now_utc()).strftime("%Y-%m-%dT%H:%M:%SZ")


def parse_iso(s):
    if not s:
        return None
    s = str(s).replace("Z", "+00:00")
    try:
        t = dt.datetime.fromisoformat(s)
    except ValueError:
        return None
    if t.tzinfo is None:
        t = t.replace(tzinfo=dt.timezone.utc)
    return t


def eligible_on(created_at, fallback_date, d):
    """True when an order/setup written at created_at may act in session d."""
    t = parse_iso(created_at)
    if t is None:
        # no timestamp: assume it was written before the open on its own date
        return d >= fallback_date
    et = t.astimezone(ET)
    if d > et.date().isoformat():
        return True
    return d == et.date().isoformat() and et.time() < OPEN_T


# ---------------------------------------------------------------- price data
def yahoo_symbol(t):
    return t.replace(".", "-").upper()


def yahoo_chart(ticker, since):
    """Raw result of Yahoo's chart API (daily bars from ~10 days before `since`)."""
    start = dt.datetime.combine(dt.date.fromisoformat(since) - dt.timedelta(days=10), dt.time(), ET)
    p1, p2 = int(start.timestamp()), int(time.time()) + 86400
    url = ("https://query1.finance.yahoo.com/v8/finance/chart/%s?period1=%d&period2=%d"
           "&interval=1d&events=div%%2Csplit&includeAdjustedClose=true" % (yahoo_symbol(ticker), p1, p2))
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) stock-dashboard/1.0"})
    with urllib.request.urlopen(req, timeout=25) as r:
        data = json.load(r)
    return data["chart"]["result"][0]


def fetch_yahoo(ticker, since):
    """Daily bars from Yahoo's chart API. Returns {date: bar} or raises."""
    res = yahoo_chart(ticker, since)
    tz = ZoneInfo(res.get("meta", {}).get("exchangeTimezoneName") or "America/New_York")
    q = res["indicators"]["quote"][0]
    bars = {}
    for i, ts in enumerate(res.get("timestamp") or []):
        o, h, l, c = q["open"][i], q["high"][i], q["low"][i], q["close"][i]
        if None in (o, h, l, c):
            continue
        d = dt.datetime.fromtimestamp(ts, tz).date().isoformat()
        bars[d] = {"open": round(o, 4), "high": round(h, 4), "low": round(l, 4), "close": round(c, 4),
                   "volume": q.get("volume", [None] * (i + 1))[i]}
    for ev in (res.get("events") or {}).get("dividends", {}).values():
        d = dt.datetime.fromtimestamp(ev["date"], tz).date().isoformat()
        if d in bars:
            bars[d]["dividend"] = round(float(ev["amount"]), 6)
    return bars


def update_history(db, log=print):
    """One document per holding/watchlist ticker with ~13 months of daily closes.

    Public market data only (prices, no positions): the dashboard uses it for the
    holdings cards (day, 1M, YTD, 50/200-day, 52-week range, sparkline).
    """
    cfg = db.config.find_one({"_id": "current"}) or {}
    tickers = []
    for x in (cfg.get("holdings") or []) + (cfg.get("watchlist") or []):
        t = x if isinstance(x, str) else (x or {}).get("ticker")
        if t and t.upper() not in tickers:
            tickers.append(t.upper())
    since = (now_utc().astimezone(ET).date() - dt.timedelta(days=400)).isoformat()
    ok = 0
    for t in tickers:
        try:
            res = yahoo_chart(t, since)
        except Exception as e:
            log(f"history: {t} not fetched ({type(e).__name__})")
            continue
        tz = ZoneInfo(res.get("meta", {}).get("exchangeTimezoneName") or "America/New_York")
        q = res["indicators"]["quote"][0]
        closes = []
        for i, ts in enumerate(res.get("timestamp") or []):
            c = q["close"][i]
            if c is None:
                continue
            d = dt.datetime.fromtimestamp(ts, tz).date().isoformat()
            if session_complete(d):
                closes.append([d, round(float(c), 4)])
        if len(closes) < 2:
            continue
        meta = res.get("meta") or {}
        doc = {"ticker": t, "closes": closes[-300:], "fetched_at": iso(), "source": "yahoo-direct",
               "currency": meta.get("currency"), "exchange": meta.get("exchangeName")}
        px, ts = meta.get("regularMarketPrice"), meta.get("regularMarketTime")
        if isinstance(px, (int, float)) and ts:
            lt = dt.datetime.fromtimestamp(ts, dt.timezone.utc)
            if lt.astimezone(ET).date().isoformat() > closes[-1][0]:
                doc["live"] = {"price": round(float(px), 4), "time": iso(lt)}
        db.history.replace_one({"_id": t}, dict(doc, _id=t), upsert=True)
        ok += 1
    log(f"history: {ok}/{len(tickers)} tickers updated")
    return ok


def session_complete(d):
    now_et = now_utc().astimezone(ET)
    today = now_et.date().isoformat()
    return d < today or (d == today and now_et.time() >= CLOSE_DONE_T)


# ---------------------------------------------------------------- engine
class Engine:
    def __init__(self, db, log=print):
        self.db = db
        self.log = log
        self.bars = {}          # ticker -> {date: bar}
        self.notes = []
        self.trade_seq = 0

    # -- data
    def load_bars(self, tickers, since):
        for t in tickers:
            for doc in self.db.prices.find({"ticker": t, "date": {"$gte": since}}):
                self.bars.setdefault(t, {})[doc["date"]] = doc

    def refresh_from_yahoo(self, tickers, since):
        for t in sorted(tickers):
            try:
                got = fetch_yahoo(t, since)
            except Exception as e:  # network or format problem: fall back to Mongo bars
                self.notes.append(f"price feed: {t} not fetched ({type(e).__name__})")
                continue
            for d, b in got.items():
                if d < since or not session_complete(d):
                    continue
                doc = dict(b, ticker=t, date=d, source="yahoo-direct", fetched_at=iso())
                self.db.prices.update_one({"_id": f"{t}|{d}"}, {"$set": doc}, upsert=True)

    def bar(self, t, d):
        return self.bars.get(t, {}).get(d)

    # -- books
    @staticmethod
    def units(book, t):
        p = book["positions"].get(t)
        return p["units"] if p else 0.0

    def value(self, book, d, strict=True):
        v = book["cash"]
        for t, p in book["positions"].items():
            if p["units"] <= 0:
                continue
            b = self.bar(t, d)
            if b is None:
                if strict:
                    return None
                b = {"close": p.get("last", 0)}
            v += p["units"] * b["close"]
        return v

    def buy(self, book, t, units, price):
        cost = units * price
        book["cash"] -= cost
        p = book["positions"].setdefault(t, {"units": 0.0, "cost": 0.0})
        p["units"] += units
        p["cost"] += cost

    def sell(self, book, t, units, price):
        p = book["positions"][t]
        units = min(units, p["units"])
        if p["units"] > 0:
            p["cost"] *= (p["units"] - units) / p["units"]
        p["units"] -= units
        book["cash"] += units * price
        if p["units"] <= 1e-9:
            p["units"], p["cost"] = 0.0, 0.0
        return units

    def record_trade(self, d, book="sim", **kw):
        self.trade_seq += 1
        doc = dict(kw, date=d, book=book, recorded_at=iso())
        doc["_id"] = f"{d}|{book}|{self.trade_seq:03d}|{kw.get('ticker')}|{kw.get('side')}"
        self.db.sim_trades.update_one({"_id": doc["_id"]}, {"$set": doc}, upsert=True)

    @staticmethod
    def book_names(st):
        extra = [b for b in st["books"] if b not in BASE_BOOKS]
        return list(BASE_BOOKS) + sorted(extra)

    # -- main
    def run(self, fetch=True):
        st = self.db.sim.find_one({"_id": "state"})
        if not st:
            self.log("sim: no sim/state document yet; nothing to do")
            return False
        last = st["last_date"]
        names = self.book_names(st)
        setups = list(self.db.setups.find({"status": {"$in": ["pending", "open"]}}))
        orders = list(self.db.sim_orders.find({"status": "pending"}))
        tickers = {"VOO"}
        for b in names:
            tickers |= {t for t, p in st["books"][b]["positions"].items() if p["units"] > 0}
        tickers |= {s["ticker"] for s in setups} | {o["ticker"] for o in orders}
        tickers = {t.upper() for t in tickers if t}
        if fetch:
            self.refresh_from_yahoo(tickers, last)
        self.load_bars(tickers, last)
        dates = sorted(d for d in self.bars.get("VOO", {}) if d > last and session_complete(d))
        processed = 0
        for d in dates:
            missing = [t for b in names for t, p in st["books"][b]["positions"].items()
                       if p["units"] > 0 and self.bar(t, d) is None]
            if missing:
                self.notes.append(f"waiting for {', '.join(sorted(set(missing)))} prices for {d}")
                break
            self.trade_seq = self.db.sim_trades.count_documents({"date": d})
            self.process_day(st, d, setups, orders)
            processed += 1
        # cash share of each trading book, for the daily run to size buys (never published)
        for b in names:
            if b in PASSIVE:
                continue
            v = self.value(st["books"][b], st["last_date"], strict=False)
            st["books"][b]["cash_pct"] = round(100 * st["books"][b]["cash"] / v, 2) if v else None
        st["notes"] = self.notes[-10:]
        st["engine_ran_at"] = iso()
        self.db.sim.replace_one({"_id": "state"}, st)
        self.rebuild_scorecard()
        self.log(f"sim: processed {processed} session(s); last_date={st['last_date']}"
                 + (f"; notes: {'; '.join(self.notes)}" if self.notes else ""))
        return True

    def process_day(self, st, d, setups, orders):
        books = st["books"]
        names = self.book_names(st)
        prev = {b: (st.get("last_values", {}).get(b) or self.value(books[b], st["last_date"], strict=False))
                for b in names}

        # 1. dividends (ex-date): credited as cash before the open, in every book
        for name in names:
            bk = books[name]
            for t, p in bk["positions"].items():
                b = self.bar(t, d)
                if p["units"] > 0 and b and b.get("dividend"):
                    amt = p["units"] * float(b["dividend"])
                    bk["cash"] += amt
                    if name not in PASSIVE:
                        self.record_trade(d, book=name, ticker=t, side="dividend", price=float(b["dividend"]),
                                          pct_of_book=round(100 * amt / prev[name], 3), source="dividend",
                                          reason="Dividend credited on the ex-date")

        # 2. long-term orders at the open (sells first), per book, 2 a week per book
        week = dt.date.fromisoformat(d).isocalendar()[:2]
        filled = {}
        for o in self.db.sim_orders.find({"status": "filled"}):
            fd = o.get("fill_date")
            if fd and dt.date.fromisoformat(fd).isocalendar()[:2] == week:
                k = o.get("book") or "sim"
                filled[k] = filled.get(k, 0) + 1
        todays = [o for o in orders if o["status"] == "pending" and eligible_on(o.get("created_at"), o.get("date", d), d)]
        todays.sort(key=lambda o: (0 if o.get("action") == "sell" else 1, str(o.get("created_at"))))
        for o in todays:
            bname = o.get("book") or "sim"
            if bname not in books or bname in PASSIVE:
                o["status"], o["note"] = "rejected", f"Unknown paper book {bname!r}"
            else:
                self.fill_order(o, d, books[bname], prev[bname], filled.get(bname, 0), bname)
                if o["status"] == "filled":
                    filled[bname] = filled.get(bname, 0) + 1
                elif o["status"] == "pending":
                    o["sessions_waited"] = o.get("sessions_waited", 0) + 1
                    if o["sessions_waited"] >= LT_ORDER_SESSIONS:
                        o["status"], o["note"] = "expired", "No price data to fill it"
            self.db.sim_orders.update_one({"_id": o["_id"]}, {"$set": {k: o[k] for k in o if k != "_id"}})

        # 3. setups (traded in their book when marked sim:true; every setup is graded)
        for s in setups:
            if s["status"] not in ("pending", "open"):
                continue
            if not eligible_on(s.get("created_at"), s.get("date", d), d):
                continue
            bname = s.get("book") or "sim"
            if bname not in books or bname in PASSIVE:
                bname = "sim"
            self.step_setup(s, d, books[bname], prev[bname], bname)
            self.db.setups.update_one({"_id": s["_id"]}, {"$set": {k: s[k] for k in s if k != "_id"}})

        # 4. mark to market
        vals = {}
        for name in names:
            v = self.value(books[name], d)
            vals[name] = round(v, 4)
            for t, p in books[name]["positions"].items():
                b = self.bar(t, d)
                if b:
                    p["last"] = b["close"]
        sv = st["start_value"]
        eq = {"_id": d, "date": d, "values": vals,
              "index": {k: round(100 * v / sv, 4) for k, v in vals.items()}, "recorded_at": iso()}
        self.db.sim_equity.replace_one({"_id": d}, eq, upsert=True)
        st["last_values"] = vals
        st["last_date"] = d

    def fill_order(self, o, d, sim, book_val, filled_this_week, bname="sim"):
        t = o["ticker"].upper()
        b = self.bar(t, d)
        if b is None:
            return  # stays pending; expires after a few sessions without data
        if filled_this_week >= MAX_LT_PER_WEEK:
            o["status"], o["note"] = "rejected", "Weekly limit of 2 long-term moves reached for this book"
            return
        act = o.get("action")
        size = o.get("size_pct_of_book")
        if act == "buy":
            pct = min(float(size or 0), MAX_LT_ORDER * 100) / 100
            px = b["open"] * (1 + SLIP)
            spend = min(pct * book_val, sim["cash"])
            if spend < 0.25 * pct * book_val or spend <= 0:
                o["status"], o["note"] = "rejected", "Not enough sim cash (sell something first)"
                return
            units = spend / px
            self.buy(sim, t, units, px)
            note = "Partly filled: limited by sim cash" if spend < pct * book_val * 0.999 else None
        elif act == "sell":
            held = self.units(sim, t)
            if held <= 0:
                o["status"], o["note"] = "rejected", "The sim does not hold this ticker"
                return
            px = b["open"] * (1 - SLIP)
            if size == "all":
                units = held
            else:
                pct = min(float(size or 0), MAX_LT_ORDER * 100) / 100
                units = min(held, pct * book_val / px)
            cost_per = sim["positions"][t]["cost"] / held
            units = self.sell(sim, t, units, px)
            spend = units * px
            note = None
            o["pnl_pct"] = round(100 * (px / cost_per - 1), 2) if cost_per else None
        else:
            o["status"], o["note"] = "rejected", f"Unknown action {act!r}"
            return
        o.update(status="filled", fill_date=d, fill_price=round(px, 4), note=note,
                 filled_pct_of_book=round(100 * spend / book_val, 2))
        self.record_trade(d, book=bname, ticker=t, side=act, price=round(px, 4), pct_of_book=round(100 * spend / book_val, 2),
                          source="long_term", ref=str(o["_id"]), reason=o.get("reason"), pnl_pct=o.get("pnl_pct"))

    def step_setup(self, s, d, sim, book_val, bname="sim"):
        b = self.bar(s["ticker"].upper(), d)
        s["sessions"] = s.get("sessions", 0) + 1
        long_ = s.get("direction", "long") == "long"
        entry, stop, target = float(s["entry"]), float(s["stop"]), float(s["target"])
        risk = abs(entry - stop)
        if risk <= 0:
            s["status"], s["note"] = "void", "Entry and stop are the same price"
            return
        s.setdefault("rr", round(abs(target - entry) / risk, 2))
        if b is None:
            if s["sessions"] >= SETUP_SESSIONS:
                s["status"], s["note"] = ("void", "No price data") if s["status"] == "pending" else (s["status"], s.get("note"))
            return
        o, h, l, c = b["open"], b["high"], b["low"], b["close"]
        etype = s.get("entry_type") or ("breakout" if long_ else "breakdown")
        just_filled = False
        if s["status"] == "pending":
            # does the day's range trade through the entry?
            if long_ and etype == "pullback":
                hit, fill = l <= entry, min(o, entry)
            elif long_:
                hit, fill = h >= entry, max(o, entry)
            elif etype == "bounce":
                hit, fill = h >= entry, max(o, entry)
            else:
                hit, fill = l <= entry, min(o, entry)
            if hit:
                s.update(status="open", triggered_on=d, fill_price=round(fill, 4))
                just_filled = True
                if long_ and s.get("sim"):
                    self.open_sim_lot(s, d, sim, book_val, fill, risk, bname)
        if s["status"] == "open":
            fill = s["fill_price"]
            if long_:
                gap_stop, gap_tgt = (o <= stop, o >= target) if not just_filled else (fill <= stop, False)
                hit_stop, hit_tgt = l <= stop, h >= target
            else:
                gap_stop, gap_tgt = (o >= stop, o <= target) if not just_filled else (fill >= stop, False)
                hit_stop, hit_tgt = h >= stop, l <= target
            exit_px = outcome = None
            if gap_stop:
                exit_px, outcome = (o if not just_filled else fill), "loss"
            elif gap_tgt:
                exit_px, outcome = o, "win"
            elif hit_stop:
                exit_px, outcome = stop, "loss"
            elif hit_tgt:
                exit_px, outcome = target, "win"
            elif s["sessions"] >= SETUP_SESSIONS:
                exit_px = c
            if exit_px is not None:
                r = ((exit_px - fill) if long_ else (fill - exit_px)) / risk
                if outcome is None:
                    outcome = "win" if r >= WIN_R else "loss" if r <= LOSS_R else "scratch"
                    s["note"] = "Closed at the close when it expired"
                s.update(status=outcome, exit_on=d, exit_price=round(exit_px, 4), result_r=round(r, 2))
                if s.get("sim_units"):
                    self.close_sim_lot(s, d, sim, book_val, exit_px, bname)
        elif s["status"] == "pending" and s["sessions"] >= SETUP_SESSIONS:
            s["status"], s["note"] = "not_triggered", "Entry never traded within 5 sessions"

    def open_sim_lot(self, s, d, sim, book_val, fill, risk, bname="sim"):
        px = fill * (1 + SLIP)
        units = min(RISK_PER_SETUP * book_val / risk, MAX_SETUP_POS * book_val / px, max(sim["cash"], 0) / px)
        if units * px < 0.005 * book_val:
            s["sim_note"] = "Not taken in the sim: not enough sim cash"
            return
        self.buy(sim, s["ticker"].upper(), units, px)
        s["sim_units"], s["sim_fill"], s["sim_book"] = units, round(px, 4), bname
        self.record_trade(d, book=bname, ticker=s["ticker"].upper(), side="buy", price=round(px, 4),
                          pct_of_book=round(100 * units * px / book_val, 2), source="setup", ref=str(s["_id"]),
                          reason=s.get("catalyst") or "Short-term setup triggered")

    def close_sim_lot(self, s, d, sim, book_val, exit_px, bname="sim"):
        px = exit_px * (1 - SLIP)
        units = self.sell(sim, s["ticker"].upper(), s["sim_units"], px)
        s["sim_units_closed"] = units
        self.record_trade(d, book=bname, ticker=s["ticker"].upper(), side="sell", price=round(px, 4),
                          pct_of_book=round(100 * units * px / book_val, 2), source="setup", ref=str(s["_id"]),
                          reason=f"Setup closed ({s['status']})", r=s.get("result_r"),
                          pnl_pct=round(100 * (px / s["sim_fill"] - 1), 2))

    def rebuild_scorecard(self):
        sc = self.db.scorecard.find_one({"_id": "current"}) or {"_id": "current"}
        since = sc.get("since", "2026-12-03")
        rows = list(self.db.setups.find({"date": {"$gte": since}}))
        done = [r for r in rows if r.get("status") in ("win", "loss", "scratch")]
        rs = [float(r["result_r"]) for r in done if r.get("result_r") is not None]
        wins = sum(1 for r in done if r["status"] == "win")
        losses = sum(1 for r in done if r["status"] == "loss")
        scratches = sum(1 for r in done if r["status"] == "scratch")
        pos, neg = sum(x for x in rs if x > 0), -sum(x for x in rs if x < 0)
        sc.update(
            graded=len(done), wins=wins, losses=losses, scratches=scratches,
            not_triggered=sum(1 for r in rows if r.get("status") == "not_triggered"),
            void=sum(1 for r in rows if r.get("status") == "void"),
            open=sum(1 for r in rows if r.get("status") == "open"),
            pending=sum(1 for r in rows if r.get("status") == "pending"),
            total_r=round(sum(rs), 2),
            avg_r=round(sum(rs) / len(rs), 2) if rs else None,
            win_rate=round(100 * wins / len(done), 1) if done else None,
            profit_factor=round(pos / neg, 2) if neg > 0 else None,
            best=max(rs) if rs else None, worst=min(rs) if rs else None,
            updated_at=iso(), graded_by="engine")
        self.db.scorecard.replace_one({"_id": "current"}, sc, upsert=True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--no-fetch", action="store_true", help="use only bars already in Mongo")
    args = ap.parse_args()
    uri = (os.environ.get("MONGODB_URI") or "").strip().strip('"').strip("'")
    if not uri.startswith(("mongodb+srv://", "mongodb://")):
        print("sim: MONGODB_URI is not set to a connection string; skipping", file=sys.stderr)
        return 0
    from pymongo import MongoClient
    try:
        db = MongoClient(uri, serverSelectionTimeoutMS=20000)["stock_agent"]
        db.command("ping")
    except Exception as e:
        print(f"sim: could not reach Mongo ({type(e).__name__})", file=sys.stderr)
        return 1
    Engine(db).run(fetch=not args.no_fetch)
    if not args.no_fetch:
        update_history(db)
    return 0


if __name__ == "__main__":
    sys.exit(main())
