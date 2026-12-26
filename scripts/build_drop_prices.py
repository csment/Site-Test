#!/usr/bin/env python3
"""Build data/drop-prices.json: today's price of everything that could ever drop.

Usage: build_drop_prices.py <csgotrader steam.json> <ByMykel skins.json>

Used only by tools/my-drops/. Each item is [price, type, rarity] where type is
"c" (case) or "s" (skin) and rarity is an index into "rarities" (skins only).
Price is the 7-day Steam average, then 30 and 90 days when nothing was sold,
null when there were no Steam sales at all.
"""
import datetime
import json
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
RARITIES = ["Consumer Grade", "Industrial Grade", "Mil-Spec Grade", "Restricted",
            "Classified", "Covert", "Contraband"]
# Dropped only to operation pass holders, so they are not in periods.json.
PASS_COLLECTIONS = ["The Cobblestone Collection", "The Cache Collection", "The Overpass Collection",
                    "The Gods and Monsters Collection", "The Rising Sun Collection",
                    "The Chop Shop Collection", "The Baggage Collection", "The Alpha Collection"]


def price(row):
    for key in ("last_7d", "last_30d", "last_90d", "last_24h"):
        if row.get(key):
            return round(float(row[key]), 2)
    return None


def main(prices_path, skins_path):
    prices = json.loads(pathlib.Path(prices_path).read_text())
    skins = json.loads(pathlib.Path(skins_path).read_text())
    periods = json.loads((ROOT / "data/periods.json").read_text())["periods"]
    pool = json.loads((ROOT / "data/pool.json").read_text())

    cases = set(pool["rareCases"])
    collections = set(PASS_COLLECTIONS)
    for p in periods:
        cases.update(p["cases"])
        collections.update(p.get("collections") or [])

    items, missing = {}, []
    for name in sorted(cases):
        value = price(prices.get(name, {}))
        if value is None:
            missing.append(name)
        else:
            items[name] = [value, "c"]
    found = set()
    for skin in skins:
        own = {c["name"] for c in skin.get("collections") or []} & collections
        if not own:
            continue
        found |= own
        for wear in skin.get("wears") or []:
            name = f"{skin['name']} ({wear['name']})"
            value = price(prices.get(name, {}))
            if value is None:  # e.g. AWP | Dragon Lore: above the Steam Market price limit
                missing.append(name)
            items[name] = [value, "s", RARITIES.index(skin["rarity"]["name"])]
    if collections - found:
        raise SystemExit(f"collections without skins: {sorted(collections - found)}")

    out = {"updated": datetime.date.today().isoformat(), "rarities": RARITIES, "items": items}
    (ROOT / "data/drop-prices.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")) + "\n")
    print(f"{len(items)} items, {len(missing)} without a price: {missing[:10]}")


if __name__ == "__main__":
    main(*sys.argv[1:3])
