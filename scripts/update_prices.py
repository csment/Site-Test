#!/usr/bin/env python3
"""Refresh Steam Market prices for the Weekly Drop calculator.

Reads data/pool.json (which cases and skins are in the drop pool), downloads
Steam Market average sale prices from prices.csgotrader.app (one file for all
items), and writes data/weekly-drop.json that the calculator page loads.

Live prices: when STEAMDATA_API_KEY is set, every item also gets "live", the current lowest
Steam ask from Steam Data API (steamdataapi.com, POST /items/prices). The page uses it by
default; the csgotrader averages stay as the other options and as the fallback.

Run from the repository root:  python3 scripts/update_prices.py
"""
import gzip
import json
import os
import sys
import time
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
POOL = os.path.join(ROOT, "data", "pool.json")
OUT = os.path.join(ROOT, "data", "weekly-drop.json")
SOURCE = "https://prices.csgotrader.app/latest/steam.json"
WEARS = {
    "Factory New": (0, 0.07),
    "Minimal Wear": (0.07, 0.15),
    "Field-Tested": (0.15, 0.38),
    "Well-Worn": (0.38, 0.45),
    "Battle-Scarred": (0.45, 1),
}


def fetch_prices():
    req = urllib.request.Request(SOURCE, headers={"User-Agent": "csment-site-price-updater"})
    with urllib.request.urlopen(req, timeout=120) as r:
        body = r.read()
    if body[:2] == b"\x1f\x8b":  # the server sends gzip even when not asked
        body = gzip.decompress(body)
    return json.loads(body)


LIVE_URL = "https://steamdataapi.com/api/v1/items/prices"
LIVE = {}  # market hash name -> current lowest Steam ask in USD


def fetch_live(names):
    """Current lowest Steam ask for every name (500 per request). Empty on any failure."""
    key = os.environ.get("STEAMDATA_API_KEY", "").strip()
    if not key:
        print("STEAMDATA_API_KEY not set: csgotrader averages only")
        return {}
    out = {}
    try:
        for i in range(0, len(names), 500):
            body = json.dumps({"names": names[i:i + 500], "game": "cs2"}).encode()
            req = urllib.request.Request(LIVE_URL, data=body, method="POST", headers={
                "Authorization": f"Bearer {key}", "Content-Type": "application/json",
                "Accept": "application/json", "User-Agent": "csment-site-price-updater"})
            with urllib.request.urlopen(req, timeout=120) as r:
                for it in json.loads(r.read()).get("data") or []:
                    v = (it.get("prices") or {}).get("latest")
                    if it.get("found", True) and v:
                        out[it["marketHashName"]] = round(v / 100, 2)
    except Exception as e:  # keep the site updating from csgotrader
        print("live prices failed:", e)
        return {}
    print(f"live prices: {len(out)} of {len(names)}")
    return out


def rec(steam, name):
    r = steam.get(name) or {}
    out = {"d24": r.get("last_24h"), "d7": r.get("last_7d"), "d30": r.get("last_30d")}
    if name in LIVE:
        out = {"live": LIVE[name], **out}
    return out if any(v is not None for v in out.values()) else None


def main():
    pool = json.load(open(POOL, encoding="utf-8"))
    steam = fetch_prices()
    names = list(pool["cases"]) + list(pool.get("rareCases", {}))
    for sk in pool["skins"]:
        names += [f"{sk['name']} ({w})" for w, (a, b) in WEARS.items() if sk["min"] < b and sk["max"] > a]
    LIVE.update(fetch_live(names))
    skins, missing = [], []
    for s in pool["skins"]:
        prices = {}
        for wear, (a, b) in WEARS.items():
            if s["min"] < b and s["max"] > a:
                r = rec(steam, f"{s['name']} ({wear})")
                if r:
                    prices[wear] = r
                else:
                    missing.append(f"{s['name']} ({wear})")
        skins.append({**s, "prices": prices})
    containers = {}
    for name in pool["cases"]:
        r = rec(steam, name) or {}
        r["volume"] = pool.get("volumes", {}).get(name, 0)
        containers[name] = r
    # Old cases from the former rare drop pool (switched off 17.12.2025), shown on /tools/rare-pool/
    rare = {name: rec(steam, name) or {} for name in pool.get("rareCases", {})}
    data = {
        "fetched": time.strftime("%d.%m.%Y", time.gmtime()),
        "updatedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "live": bool(LIVE),
        "skins": skins,
        "containers": containers,
        "rare": rare,
        "img": pool.get("img", {}),
    }
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
    print(f"wrote {OUT}: {len(skins)} skins, {len(containers)} cases, {len(missing)} missing prices")
    if len(missing) > len(skins):
        sys.exit("too many missing prices, refusing to publish")


if __name__ == "__main__":
    main()
