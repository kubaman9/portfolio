#!/usr/bin/env python3
"""Block until today's daily Claude run has finished writing the card, so the site is
published once per morning instead of rebuilding all day.

  MONGODB_URI=... python3 tools/bet/wait_for_daily_run.py [--until-et 07:30] [--every 120] [--check]

"Finished" means both of these are true for today (ET):
  - a runs document with kind "scheduled" and status "completed" (the 3am daily run;
    the ~1:40am prep run and the weekly review do not count -- on 2026-12-03 the prep
    run was the first one ever marked "completed" and the site published before the
    real run had started), and
  - dashboard_index/meta.latest_day is today, i.e. today's card is actually in Mongo.
Neither check uses the timestamps the run writes, so made-up times cannot move it.

Exit codes:
  0  today's run has finished
  3  not finished yet (only with --check)
  4  the --until-et deadline passed with no finished run (the caller then publishes
     whatever Mongo holds, once, so a slow or failed run never blocks the morning page)
"""
import argparse
import datetime as dt
import os
import sys
import time
from zoneinfo import ZoneInfo

from pymongo import MongoClient

ET = ZoneInfo("America/New_York")


def finished(db, today):
    run = db.runs.find_one({"date": today, "kind": "scheduled", "status": "completed"},
                           {"run_id": 1})
    if not run:
        return None
    meta = db.dashboard_index.find_one({"_id": "meta"}, {"latest_day": 1}) or {}
    if str(meta.get("latest_day")) != today:
        return None
    return run


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--until-et", default="07:30", help="give up waiting at this ET time (HH:MM)")
    ap.add_argument("--every", type=int, default=120, help="seconds between checks")
    ap.add_argument("--check", action="store_true",
                    help="no waiting: exit 0 if today's run finished, 4 if the deadline passed, else 3")
    a = ap.parse_args()
    uri = (os.environ.get("MONGODB_URI") or "").strip().strip('"').strip("'")
    db = MongoClient(uri, serverSelectionTimeoutMS=20000)["betting_agent"]
    now = dt.datetime.now(ET)
    hh, mm = (int(x) for x in a.until_et.split(":"))
    deadline = now.replace(hour=hh, minute=mm, second=0, microsecond=0)
    today = now.date().isoformat()
    while True:
        run = finished(db, today)
        if run:
            print(f"daily run finished: {run.get('run_id') or run['_id']}, card for {today} is in Mongo")
            return 0
        if dt.datetime.now(ET) >= deadline:
            print(f"::warning::no finished daily run for {today} by {a.until_et} ET; publishing what Mongo holds")
            return 4
        if a.check:
            print(f"{dt.datetime.now(ET):%H:%M} ET: today's daily run has not finished yet")
            return 3
        print(f"{dt.datetime.now(ET):%H:%M} ET: waiting for today's daily run to finish")
        sys.stdout.flush()
        time.sleep(a.every)


if __name__ == "__main__":
    sys.exit(main())
