# CSMENT site

Static site for the CSMENT channel (CS2 skins market). Hosted on GitHub Pages.

- `index.html`: home page with the list of tools.
- `tools/weekly-drop/`: Weekly Drop calculator. Loads `data/weekly-drop.json`.
- `data/pool.json`: which cases and skin collections are in the weekly drop pool. Edit it when Valve rotates the pool.
- `scripts/update_prices.py`: hourly; pulls the current lowest Steam listing for every pool item from Steam Data API (secret `STEAMDATA_API_KEY`) plus 24h/7d/30d averages from prices.csgotrader.app (fallback), and rewrites `data/weekly-drop.json`.
- `scripts/extend_held.py`: appends weekly values to `data/history/weekly-drop-held-series.json` (the "kept every drop" line) at current prices.
- `.github/workflows/update-prices.yml`: runs the price update every day and commits the result.

Local preview: `python3 -m http.server` in the repo root, then open http://localhost:8000.
