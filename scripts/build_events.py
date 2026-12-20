#!/usr/bin/env python3
"""Build data/events.json (markers on the Weekly Drop history chart) from data/periods.json.

periods.json is the single source of truth for the pool history. A period gets a chart
marker by listing it under "chart"; the marker's date is the period start unless the entry
gives its own "d" (an event inside the period, e.g. new extras), which must fall inside it.
Run after every change to periods.json:  python3 scripts/build_events.py
"""
import json, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
P = json.load(open(os.path.join(ROOT, "data", "periods.json"), encoding="utf-8"))
events = []
for p in P["periods"]:
    for m in p.get("chart", []):
        e = {"d": m.get("d", p["from"]), **{k: v for k, v in m.items() if k != "d"}}
        if e["d"] < p["from"] or (p["to"] and e["d"] > p["to"]):
            sys.exit(f"marker {e['d']} {e.get('t')} is outside period {p['from']}..{p['to']}")
        events.append(e)
events.sort(key=lambda e: e["d"])
out = {"note": "Згенеровано з data/periods.json скриптом scripts/build_events.py: не редагуйте вручну. "
               "Дати за київським часом. src: valve = патчноти Valve, community = трекери спільноти, mixed = частково підтверджено.",
       "events": events}
json.dump(out, open(os.path.join(ROOT, "data", "events.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(len(events), "markers")
