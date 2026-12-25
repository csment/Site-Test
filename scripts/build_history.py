#!/usr/bin/env python3
"""Turn raw Steam price history into a daily "average Weekly Drop value" series.

Reads data/history/raw/*.json (from fetch_history.py) and data/pool.json, and
writes data/history/weekly-drop.json: one point per day from START to the last
day with data, each the expected value of a care package when the player keeps
the 2 most valuable of 4 offers (1 case, 2 skins, 1 graffiti), net of Steam fee.

Same model and defaults as the calculator page. The expectation is computed
exactly from order statistics, not by simulation, so the line does not jitter.

Prices: daily volume-weighted average sale price per item, carried forward over
days without sales, then a trailing 7-day median to calm down $0.03 items.
Non-USD wallets are converted with NBU daily rates (bank.gov.ua).
"""
import datetime as dt
import glob
import json
import os
import re
import statistics
import sys
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
POOL = os.path.join(ROOT, "data", "pool.json")
RAW = os.path.join(ROOT, "data", "history", "raw")
OUT = os.path.join(ROOT, "data", "history", "weekly-drop.json")
START = dt.date(2026, 3, 11)  # current pool complete: Sealed Dead Hand Terminal added
WEARS = {
    "Factory New": (0, 0.07),
    "Minimal Wear": (0.07, 0.15),
    "Field-Tested": (0.15, 0.38),
    "Well-Worn": (0.38, 0.45),
    "Battle-Scarred": (0.45, 1),
}
RARITY_W = {"Consumer Grade": 80, "Industrial Grade": 16, "Mil-Spec Grade": 3.2, "Restricted": 0.64, "Classified": 0.128, "Covert": 0.0256}
# A package always has 1 case, 1 skin, 1 graffiti and a third item that varies.
# How often the third item is a second skin (estimate from 254 community drop
# screenshots, Apr 2025 - Dec 2026): 1 in 3, and 1 in 4 since chicken items joined the pool.
# The other options (graffiti, Charm Detachments, chicken items) never beat the case or the
# skin, so they are counted as graffiti.
CHICKEN_FROM = "2026-09-23"
PICK = 2
GRAFFITI = 0.03
SMOOTH = 7

NUM = re.compile(r"[-\d.,]+")


# Martyn 2026-12-17: the site shows market prices (what buyers pay), not seller proceeds.
# Set APPLY_FEE = True to go back to values net of the Steam fee.
APPLY_FEE = False


def net(p):
    """Value used for an item with Steam buyer price p.

    With APPLY_FEE: seller proceeds (5% Steam + 10% CS2 fee, min 1 cent each).
    Without: the market price itself.
    """
    if not APPLY_FEE:
        return p
    c = round(p * 100)
    x = c
    while x > 0 and x + max(1, x * 5 // 100) + max(1, x * 10 // 100) > c:
        x -= 1
    return x / 100


def parse_day(s):
    # "Mar 11 2026 01: +0"
    return dt.datetime.strptime(s[:11], "%b %d %Y").date()


def to_float(v):
    if isinstance(v, (int, float)):
        return float(v)
    m = NUM.search(str(v))
    return float(m.group().replace(",", ".")) if m else None


def nbu_rates(code, start, end):
    url = f"https://bank.gov.ua/NBU_Exchange/exchange_site?start={start:%Y%m%d}&end={end:%Y%m%d}&valcode=usd&sort=exchangedate&order=asc&json"
    with urllib.request.urlopen(url, timeout=60) as r:
        rows = json.loads(r.read())
    usd_uah = {dt.datetime.strptime(x["exchangedate"], "%d.%m.%Y").date(): x["rate"] for x in rows}
    if code == "UAH":
        return usd_uah
    sys.exit(f"Wallet currency {code} is not handled yet; add its conversion here.")


def currency(rec):
    mark = (rec.get("prefix") or "") + (rec.get("suffix") or "")
    if "$" in mark and "A$" not in mark and "C$" not in mark:
        return "USD"
    if "₴" in mark:
        return "UAH"
    return mark or "USD"


def daily_series(rec, days, fx):
    by_day = {}
    for when, price, vol in rec["prices"]:
        d = parse_day(when)
        p, v = to_float(price), to_float(vol) or 0
        if p is None:
            continue
        a = by_day.setdefault(d, [0.0, 0.0])
        a[0] += p * max(v, 1)
        a[1] += max(v, 1)
    cur = currency(rec)
    raw, last = [], None
    for d in days:
        if d in by_day:
            p = by_day[d][0] / by_day[d][1]
            if cur == "UAH":
                r = fx.get(d) or fx[max(k for k in fx if k <= d)]
                p = p / r
            last = p
        raw.append(last)
    out = []
    for i in range(len(raw)):
        window = [x for x in raw[max(0, i - SMOOTH + 1): i + 1] if x is not None]
        out.append(statistics.median(window) if window else None)
    return out


def ev_top_k(slots, k):
    """slots: list of (values, probs). Exact E[sum of k largest] via order statistics."""
    xs = sorted({0.0, *[v for vals, _ in slots for v in vals]})
    total = 0.0
    for i in range(len(xs) - 1):
        x, width = xs[i], xs[i + 1] - xs[i]
        q = [sum(p for v, p in zip(vals, probs) if v > x) for vals, probs in slots]  # P(slot > x)
        # Poisson-binomial: dist of how many slots exceed x
        dist = [1.0]
        for qi in q:
            nd = [0.0] * (len(dist) + 1)
            for j, pj in enumerate(dist):
                nd[j] += pj * (1 - qi)
                nd[j + 1] += pj * qi
            dist = nd
        # P(m-th largest > x) = P(at least m exceed x)
        for m in range(1, k + 1):
            total += width * sum(dist[m:])
    return total


def second_skin_share(day):
    """day: ISO date string (or date) of the package."""
    return 1 / 4 if str(day) >= CHICKEN_FROM else 1 / 3


def csgo_drop(day):
    """(cases, skins) an active CS:GO player got per week, for a pool period that starts on `day`.

    Measured on 1,558 dated case drops and 954 skin drops from four real accounts
    (regular pool only, no operation-pass items): 1.55 cases + 0.88 skins a week
    before December 2015, 1.04 + 0.43 after it.
    """
    return (1.5, 0.9) if day < "2015-12-08" else (1.0, 0.4)


def csgo_ev(case_values, collection_values, day):
    """Average value of one CS:GO week: every case and every collection in the pool is equally likely."""
    if not case_values:
        return 0
    c, s = csgo_drop(day)
    skin = sum(collection_values) / len(collection_values) if collection_values else 0
    return c * sum(case_values) / len(case_values) + s * skin


def package_ev(cv, cp, sv, sp, day):
    """Average value of the PICK most valuable items of one Weekly Care Package."""
    q, g = second_skin_share(day), net(GRAFFITI)
    third = (sv + [g], [p * q for p in sp] + [1 - q])
    return ev_top_k([(cv, cp), (sv, sp), third, ([g], [1.0])], PICK)


def main():
    pool = json.load(open(POOL, encoding="utf-8"))
    recs = {}
    for f in glob.glob(os.path.join(RAW, "*.json")):
        r = json.load(open(f, encoding="utf-8"))
        recs[r["name"]] = r
    if not recs:
        sys.exit("No raw history yet. Run fetch_history.py first.")
    last_day = max(parse_day(p[0]) for r in recs.values() for p in r["prices"])
    days = [START + dt.timedelta(n) for n in range((last_day - START).days + 1)]
    curs = {currency(r) for r in recs.values() if r["prices"]}
    fx = {}
    if curs - {"USD"}:
        if len(curs) > 1:
            sys.exit(f"Mixed wallet currencies in raw data: {curs}")
        fx = nbu_rates(curs.pop(), START - dt.timedelta(10), last_day)
    series = {name: daily_series(r, days, fx) for name, r in recs.items()}

    cases = pool["cases"]
    skins = pool["skins"]
    cols = pool["collections"]
    points = []
    for di, d in enumerate(days):
        cv = [net(series[c][di]) for c in cases if c in series and series[c][di] is not None]
        if not cv:
            continue
        cp = [1 / len(cv)] * len(cv)
        sv, sp = [], []
        for col in cols:
            cs = [s for s in skins if s["collection"] == col]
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
                        name = f"{s['name']} ({wear})"
                        p = series.get(name, [None] * len(days))[di]
                        if p is None:  # nearest wear with a price
                            for alt in WEARS:
                                q = series.get(f"{s['name']} ({alt})", [None] * len(days))[di]
                                if q is not None:
                                    p = q
                                    break
                        sv.append(net(p or 0))
                        sp.append((1 / len(cols)) * (RARITY_W[r] / rw) * (1 / len(inr)) * (ov / span))
        ev = package_ev(cv, cp, sv, sp, d)
        points.append({"d": d.isoformat(), "ev": round(ev, 4)})
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump({"start": START.isoformat(), "points": points}, f, separators=(",", ":"))
    print(f"wrote {len(points)} days to {OUT}; last value ${points[-1]['ev']:.3f}")


if __name__ == "__main__":
    main()
