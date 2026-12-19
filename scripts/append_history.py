#!/usr/bin/env python3
"""Add today's average Weekly Drop value to data/history/weekly-drop.json.

Runs daily after update_prices.py. Uses the same model and defaults as the
calculator page (7-day average Steam prices, 2 most valuable of 4, net of fee)
and the exact top-k expectation from build_history.py. One point per day;
running twice on the same day replaces that day's point.
"""
import datetime as dt
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_history import GRAFFITI, OUT, PICK, RARITY_W, SLOTS, WEARS, ev_top_k, net  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PRICES = os.path.join(ROOT, "data", "weekly-drop.json")
POOL = os.path.join(ROOT, "data", "pool.json")


def price(rec):
    if not rec:
        return None
    for k in ("live", "d24", "d7", "d30"):
        if rec.get(k) is not None:
            return rec[k]
    return None


def wear_price(s, wear):
    order = list(WEARS)
    i = order.index(wear)
    for d in range(5):
        for j in ([i] if d == 0 else [i - d, i + d]):
            if 0 <= j < len(order):
                p = price(s["prices"].get(order[j]))
                if p is not None:
                    return p
    return 0


def today_ev(data, pool):
    cv = [net(price(data["containers"].get(c)) or 0) for c in pool["cases"]]
    cp = [1 / len(cv)] * len(cv)
    cols = pool["collections"]
    sv, sp = [], []
    for col in cols:
        cs = [s for s in data["skins"] if s["collection"] == col]
        present = [r for r in RARITY_W if any(s["rarity"] == r for s in cs)]
        rw = sum(RARITY_W[r] for r in present)
        for r in present:
            inr = [s for s in cs if s["rarity"] == r]
            for s in inr:
                span = s["max"] - s["min"]
                for wear, (a, b) in WEARS.items():
                    ov = max(0.0, min(b, s["max"]) - max(a, s["min"]))
                    if ov <= 0:
                        continue
                    sv.append(net(wear_price(s, wear)))
                    sp.append((1 / len(cols)) * (RARITY_W[r] / rw) * (1 / len(inr)) * (ov / span))
    slots = [(cv, cp)] * SLOTS["case"] + [(sv, sp)] * SLOTS["skin"] + [([net(GRAFFITI)], [1.0])] * SLOTS["graffiti"]
    return ev_top_k(slots, PICK)


def main():
    data = json.load(open(PRICES, encoding="utf-8"))
    pool = json.load(open(POOL, encoding="utf-8"))
    ev = round(today_ev(data, pool), 4)
    day = dt.datetime.strptime(data["fetched"], "%d.%m.%Y").date().isoformat()
    hist = {"start": day, "points": []}
    if os.path.exists(OUT):
        hist = json.load(open(OUT, encoding="utf-8"))
    pts = [p for p in hist["points"] if p["d"] != day]
    pts.append({"d": day, "ev": ev})
    pts.sort(key=lambda p: p["d"])
    hist["points"] = pts
    hist["start"] = pts[0]["d"]
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(hist, f, separators=(",", ":"))
    print(f"{day}: ${ev:.4f} ({len(pts)} days in history)")


if __name__ == "__main__":
    main()
