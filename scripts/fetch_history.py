#!/usr/bin/env python3
"""One-time backfill of Steam Market price history for every item in the drop pool.

Uses Steam's own market/pricehistory endpoint (the data behind the price graph on
each item page). It needs a logged-in Steam session, passed as the value of the
steamLoginSecure cookie in the STEAM_LOGIN_SECURE environment variable. The cookie
is only sent to steamcommunity.com and is never written to disk.

Steam returns prices in the wallet currency of that account. The script stores
them as they come, with the currency marker, and build_history.py converts them.

Resumable: items already saved in data/history/raw/ are skipped, so you can stop
it and run it again. Steam rate-limits hard; on HTTP 429 it waits and retries.

Usage (from the repo root): save the cookie value into ~/.csment_steam_cookie
(a file in your home folder, never committed), then
    python3 scripts/fetch_history.py
"""
import hashlib
import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
POOL = os.path.join(ROOT, "data", "pool.json")
RAW = os.path.join(ROOT, "data", "history", "raw")
WEARS = {
    "Factory New": (0, 0.07),
    "Minimal Wear": (0.07, 0.15),
    "Field-Tested": (0.15, 0.38),
    "Well-Worn": (0.38, 0.45),
    "Battle-Scarred": (0.45, 1),
}
PAUSE = 4.0  # seconds between requests
URL = "https://steamcommunity.com/market/pricehistory/?appid=730&market_hash_name="


def items(pool):
    out = list(pool["cases"])
    for s in pool["skins"]:
        for wear, (a, b) in WEARS.items():
            if s["min"] < b and s["max"] > a:
                out.append(f"{s['name']} ({wear})")
    return out


def slug(name):
    return hashlib.md5(name.encode()).hexdigest()[:12]


def fetch(name, cookie):
    req = urllib.request.Request(
        URL + urllib.parse.quote(name),
        headers={"Cookie": f"steamLoginSecure={cookie}", "User-Agent": "Mozilla/5.0"},
    )
    for attempt in range(30):
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                return json.loads(r.read())
        except urllib.error.HTTPError as e:
            if e.code == 429:
                print("  Steam rate limit, waiting 90s", flush=True)
                time.sleep(90)
                continue
            if e.code in (400, 403):
                sys.exit(f"HTTP {e.code}: the Steam cookie is missing or expired. Log in again and copy a fresh steamLoginSecure.")
            if e.code == 500:
                return {"success": False}
            time.sleep(15)
        except Exception as e:  # network hiccup
            print("  error:", e, flush=True)
            time.sleep(15)
    return None


def main():
    cookie = os.environ.get("STEAM_LOGIN_SECURE", "").strip()
    cookie_file = os.path.expanduser("~/.csment_steam_cookie")
    if not cookie and os.path.isdir(cookie_file):
        # cookie saved as a file inside a folder of that name (Windows folder sharing)
        files = sorted(f for f in os.listdir(cookie_file) if os.path.isfile(os.path.join(cookie_file, f)))
        if files:
            cookie_file = os.path.join(cookie_file, files[0])
    if not cookie and os.path.isfile(cookie_file):
        cookie = open(cookie_file, encoding="utf-8-sig").read().strip()
    if not cookie:
        sys.exit("Put the value of your steamLoginSecure cookie into ~/.csment_steam_cookie (or STEAM_LOGIN_SECURE).")
    os.makedirs(RAW, exist_ok=True)
    pool = json.load(open(POOL, encoding="utf-8"))
    todo = [n for n in items(pool) if not os.path.exists(os.path.join(RAW, slug(n) + ".json"))]
    print(f"{len(todo)} items to fetch", flush=True)
    for i, name in enumerate(todo, 1):
        d = fetch(name, cookie)
        if d is None:
            print(f"[{i}/{len(todo)}] gave up on {name}", flush=True)
            continue
        if d.get("success") and d.get("prices") is not None:
            rec = {"name": name, "prefix": d.get("price_prefix", ""), "suffix": d.get("price_suffix", ""), "prices": d["prices"]}
        else:
            rec = {"name": name, "prefix": "", "suffix": "", "prices": []}
        with open(os.path.join(RAW, slug(name) + ".json"), "w", encoding="utf-8") as f:
            json.dump(rec, f, ensure_ascii=False, separators=(",", ":"))
        print(f"[{i}/{len(todo)}] {name}: {len(rec['prices'])} points", flush=True)
        time.sleep(PAUSE)
    print("done")


if __name__ == "__main__":
    main()
