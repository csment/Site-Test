#!/usr/bin/env python3
"""Keep the "kept every drop" line of the Weekly Drop earnings block up to date.

data/history/weekly-drop-held-series.json holds, for every pool period, the value of ONE
drop from that period at each week's Steam prices (v[i] is the value on t0 + (o + i) * step
days). The history up to "asof" is built from Steam Data API in the private data repo.
This script runs daily after update_prices.py and appends every grid week after that,
valued at today's Steam prices from prices.csgotrader.app (7-day average).

The two sources differ a little, so each period gets a calibration factor
cal[j] = last history value / csgotrader value, measured once on the first run after a
history refresh, which keeps the line continuous at the junction.

Run from the repository root:  python3 scripts/extend_held.py
"""
import datetime as dt
import json
import os
import sys
import urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_history import GRAFFITI, PICK, RARITY_W, SLOTS, WEARS, ev_top_k, net  # noqa: E402
from update_prices import fetch_prices  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HELD = os.path.join(ROOT, "data", "history", "weekly-drop-held-series.json")
PERIODS = os.path.join(ROOT, "data", "periods.json")
SKINS = "https://raw.githubusercontent.com/ByMykel/CSGO-API/main/public/api/en/skins.json"
CSGO_FROM = "2014-05-01"  # same filter as the history builder
ORDER = list(WEARS)


def load_skins():
    req = urllib.request.Request(SKINS, headers={"User-Agent": "csment-site-held-updater"})
    with urllib.request.urlopen(req, timeout=120) as r:
        data = json.loads(r.read())
    meta = {}
    for s in data:
        for c in s.get("collections") or []:
            meta.setdefault(c["name"], []).append({"name": s["name"], "rarity": s["rarity"]["name"],
                                                   "min": s.get("min_float") or 0, "max": s.get("max_float") or 1})
    return meta


def make_model(steam, meta):
    def price(name):
        r = steam.get(name)
        if not r:
            return None
        for k in ("last_7d", "last_30d", "last_24h", "last_90d"):
            if r.get(k):
                return r[k]
        return None

    def wear_price(name, wear):
        i = ORDER.index(wear)
        for d in range(5):
            for j in ([i] if d == 0 else [i - d, i + d]):
                if 0 <= j < len(ORDER):
                    v = price(f"{name} ({ORDER[j]})")
                    if v is not None:
                        return v
        return 0

    def skin_options(col):
        """(value, probability inside the collection) for every skin and wear."""
        cs = meta.get(col, [])
        present = [r for r in RARITY_W if any(s["rarity"] == r for s in cs)]
        rw = sum(RARITY_W[r] for r in present)
        out = []
        for r in present:
            inr = [s for s in cs if s["rarity"] == r]
            for s in inr:
                span = s["max"] - s["min"]
                for wear, (a, b) in WEARS.items():
                    ov = max(0.0, min(b, s["max"]) - max(a, s["min"]))
                    if ov > 0:
                        out.append((net(wear_price(s["name"], wear)), (RARITY_W[r] / rw) * (1 / len(inr)) * (ov / span)))
        return out

    def ev(p):
        cases = [net(price(c)) for c in p["cases"] if price(c) is not None]
        if p.get("era") == "csgo":  # one item a week: every case and collection equally likely
            vals = cases + [sum(v * q for v, q in skin_options(col)) for col in p["collections"]]
            return sum(vals) / len(vals) if vals else 0
        cols = p["collections"]
        sv, sp = [], []
        for col in cols:
            for v, q in skin_options(col):
                sv.append(v)
                sp.append(q / len(cols))
        cp = [1 / len(cases)] * len(cases)
        slots = [(cases, cp)] * SLOTS["case"] + [(sv, sp)] * SLOTS["skin"] + [([net(GRAFFITI)], [1.0])] * SLOTS["graffiti"]
        return ev_top_k(slots, PICK)

    return ev


def main():
    held = json.load(open(HELD, encoding="utf-8"))
    periods = [p for p in json.load(open(PERIODS, encoding="utf-8"))["periods"]
               if p.get("era") != "csgo" or (p["to"] >= CSGO_FROM and not p.get("collectionsUnknown"))]
    periods.sort(key=lambda p: p["from"])
    hp = held["periods"]
    t0, step, today = dt.date.fromisoformat(held["t0"]), held["step"], dt.date.today()
    day = lambda i: t0 + dt.timedelta(days=i * step)  # noqa: E731
    asof = dt.date.fromisoformat(held["asof"])
    first_new = min((p["o"] + len(p["v"]) for p in hp), default=0)
    if day(first_new) > today and "cal" in held:
        print("nothing to add")
        return
    ev = make_model(fetch_prices(), load_skins())
    # a period that started after the history was built: add it with no calibration
    known = {p["from"] for p in hp}
    for p in periods:
        a = max(dt.date.fromisoformat(p["from"]), t0)
        if a.isoformat() not in known and a > asof:
            o = -(-(a - t0).days // step)
            hp.append({"from": a.isoformat(), "to": p["to"], "o": o, "v": []})
    # keep "to" in sync with periods.json (the current period gets an end date later)
    by_from = {max(dt.date.fromisoformat(p["from"]), t0).isoformat(): p for p in periods}
    for h in hp:
        if h["from"] in by_from:
            h["to"] = by_from[h["from"]]["to"]
    now = {h["from"]: ev(by_from[h["from"]]) for h in hp if h["from"] in by_from}
    cal = held.get("cal")
    if not cal or len(cal) != len(hp):  # first run after a history refresh: measure the junction
        cal = []
        for h in hp:
            c = now.get(h["from"])
            cal.append(round(h["v"][-1] / c, 4) if h["v"] and c else 1.0)
        held["cal"] = cal
        print("calibration:", cal)
    added = 0
    for h, c in zip(hp, cal):
        if h["from"] not in now:
            continue
        while day(h["o"] + len(h["v"])) <= today:
            h["v"].append(round(now[h["from"]] * c, 3))
            added += 1
    held["updated"] = today.isoformat()
    json.dump(held, open(HELD, "w", encoding="utf-8"), separators=(",", ":"))
    print("added", added, "weekly values")


if __name__ == "__main__":
    main()
