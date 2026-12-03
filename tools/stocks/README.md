# Stock dashboard (Kubaman Desk)

Public page: https://kubaman9.github.io/portfolio/stocks/ (noindex). It is the main place
the daily stock runs report to: the brief, holdings, news, catalysts, suggestions,
setups, research notes and a paper simulation that tests the suggestions.

## How it fits together

```
Evening prep run (Claude)  ─┐
Morning brief run (Claude) ─┼─> MongoDB stock_agent ──> GitHub Action build-stocks.yml
                            │                              1. sim_engine.py   (paper fills, marks to close)
Screenshots from Jakub ─────┘                              2. build_from_mongo.py (public page)
                                                           3. gh-pages/stocks/ + public/stocks/
```

The runs only write Mongo. The Action does the arithmetic, so the simulation is
deterministic and never depends on a model doing sums.

## Collections (database `stock_agent`)

| Collection | Written by | What |
|---|---|---|
| `config/current` | Claude (from screenshots) | holdings tickers and names, watchlist, deep-dive rotation. No share counts or cash. |
| `briefs/<date>` | morning run | the day's brief: tone, headline, takeaways, snapshot, catalysts, holdings rows, news, deep dive, idea, views, judge, suggestions, risk, sources |
| `research/<date>-prep` | evening run | prep notes for the next session |
| `setups/<date>-<TICKER>` | morning run | short-term setups: entry, stop, target, `sim` flag, `book` |
| `sim_orders/<id>` | morning run | long-term paper moves: `book`, ticker, action, `size_pct_of_book` |
| `prices/<TICKER>|<date>` | runs and the engine | daily bars (open/high/low/close, dividend on the ex-date) |
| `sim/state`, `sim_equity`, `sim_trades` | engine | paper books, daily index levels, fills |
| `scorecard/current` | engine | R-based setup record |
| `runs` | runs | one line per run |

## Paper books

All start at 100 at the Dec 2, 2026 close.

- `sim`: copies the real mix, follows the judge's final calls.
- `income`, `momentum`, `macro`: copy the real mix, each follows only its own view's orders.
- `hold`: the real mix, never traded. `voo`: all VOO.

Rules are in `sim/state.rules` and on the page: next-open fills, 0.05% slippage,
long only, no margin, setups risk 0.5% of the book, long-term moves at most 10% of
the book and 2 a week per book, setups expire after 5 sessions.

## Privacy

The page is public. `build_from_mongo.py` copies only allowlisted fields and scrubs
strings for share counts, balances, cash, cost basis, account numbers, private
Notion links and email addresses. Real share counts and cash live only in the
private Notion page Profile & Rules. The simulation is published as index levels
and % returns, never values, units or weights.

## Local test

```
python3 tools/stocks/build_from_mongo.py --json-in raw.json --out /tmp/x.html --dump-json /tmp/payload.json
```
