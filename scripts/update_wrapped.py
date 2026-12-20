#!/usr/bin/env python3
"""Prices for the "Case of the Year" card on /wrapped-2026/.

Writes data/wrapped-cases.json with, for each case: the current price and its change
over 7 and 30 days. The page reads that file and fills the card.

Current price: Steam Data API live price (lowest Steam listing, same as the Weekly Drop
calculator), else the csgotrader 24h average.
Change: from Steam Data API price history when the key works (the history itself is not
saved); otherwise from our own daily snapshots of the price we show (kept 400 days in the
same file).

Run from the repository root:  python3 scripts/update_wrapped.py
"""
import json
import os
import statistics
import sys
import time
import urllib.parse
import urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from update_prices import fetch_live, fetch_prices  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "data", "wrapped-cases.json")
CASES = ["Dreams & Nightmares Case", "Operation Riptide Case"]
HIST_URL = "https://steamdataapi.com/api/v1/items/{}/history"
DAY = 86400


def day(ts):
    return time.strftime("%Y-%m-%d", time.gmtime(ts))


def fetch_history(name, now):
    """{YYYY-MM-DD: price in cents or dollars as the API gives it}, or {} on any failure."""
    key = os.environ.get("STEAMDATA_API_KEY", "").strip()
    if not key:
        return {}
    q = urllib.parse.urlencode({"source": "steam", "from": day(now - 372 * DAY), "to": day(now)})
    req = urllib.request.Request(HIST_URL.format(urllib.parse.quote(name, safe="")) + "?" + q, headers={
        "Authorization": f"Bearer {key}", "Accept": "application/json", "User-Agent": "csment-site-price-updater"})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            body = json.loads(r.read())
    except Exception as e:
        print(f"history failed for {name}:", e)
        return {}
    rows = body
    for k in ("data", "history", "prices", "items"):
        if isinstance(rows, dict) and k in rows:
            rows = rows[k]
    if isinstance(rows, dict):
        rows = rows.get("history") or rows.get("points") or []
    out = {}
    for row in rows if isinstance(rows, list) else []:
        if isinstance(row, (list, tuple)) and len(row) >= 2:
            d, p = row[0], row[1]
        elif isinstance(row, dict):
            d = next((row[k] for k in ("date", "day", "d", "time", "timestamp", "t") if k in row), None)
            p = next((row[k] for k in ("median", "price", "avg", "average", "p", "close", "value") if k in row), None)
        else:
            continue
        if d is None or not isinstance(p, (int, float)) or p <= 0:
            continue
        if isinstance(d, (int, float)):
            d = day(d / 1000 if d > 1e11 else d)
        out.setdefault(str(d)[:10], []).append(float(p))
    return {d: statistics.median(v) for d, v in out.items()}


def change(series, now, days, current):
    """% change of current against the price `days` ago (nearest point within 3 days)."""
    for off in (0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5):
        p = series.get(day(now - (days + off) * DAY))
        if p:
            return round((current - p) / p * 100, 1)
    return None


def main():
    now = time.time()
    old = {}
    if os.path.exists(OUT):
        old = json.load(open(OUT, encoding="utf-8")).get("items", {})
    live = fetch_live(CASES)
    try:
        steam = fetch_prices()
    except Exception as e:
        print("csgotrader failed:", e)
        steam = {}
    items = {}
    for name in CASES:
        price = live.get(name) or (steam.get(name) or {}).get("last_24h")
        prev = old.get(name, {})
        if not price:
            items[name] = prev  # keep the last good values
            continue
        log = {d: p for d, p in prev.get("log", []) if d >= day(now - 400 * DAY)}
        log[day(now)] = price
        series = dict(log)
        hist = fetch_history(name, now)
        if hist:
            # the API may give cents: rescale so its latest point is closest to the live price
            last = hist[max(hist)]
            scale = 0.01 if abs(last / 100 - price) < abs(last - price) else 1
            series = {d: p * scale for d, p in hist.items()}
        items[name] = {
            "price": round(price, 2),
            "d30": change(series, now, 30, price),
            "d365": change(series, now, 365, price),
            "log": sorted(log.items()),
        }
        print(name, {k: v for k, v in items[name].items() if k != "log"}, "history points:", len(hist))
    data = {"updatedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(now)), "items": items}
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))


if __name__ == "__main__":
    main()
