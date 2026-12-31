#!/usr/bin/env python3
"""Year-end snapshot for /recap-2026/.

Copies the data files the recap reads into data/recap-2026/, cut at the end of 2026.
The recap page reads only that folder, so the hourly price updates never change it.

Run from the repository root:  python3 scripts/freeze_recap.py
"""
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "data", "recap-2026")
LAST = "2026-12-31"
CS2 = "2023-09-28"


def load(p):
    with open(os.path.join(ROOT, "data", p), encoding="utf-8") as f:
        return json.load(f)


def save(name, d):
    with open(os.path.join(OUT, name), "w", encoding="utf-8") as f:
        json.dump(d, f, ensure_ascii=False, separators=(",", ":"))


def main():
    os.makedirs(OUT, exist_ok=True)
    wd = load("history/weekly-drop.json")
    wd["points"] = [p for p in wd["points"] if CS2 <= p["d"] <= LAST]
    save("weekly-drop.json", wd)
    cases = load("recap-cases.json")
    if cases["updatedAt"][:10] <= LAST or not os.path.exists(os.path.join(OUT, "recap-cases.json")):
        save("recap-cases.json", cases)
    mc = load("history/market-cap.json")
    mc["v"] = mc["v"][:365]
    save("market-cap.json", mc)
    for n in ("armory-index.json", "departed-teams.json"):
        save(n, load("history/" + n))
    print("weekly drop to", wd["points"][-1]["d"], "| market cap days:", len(mc["v"]), "| cases:", cases["updatedAt"])


if __name__ == "__main__":
    main()
