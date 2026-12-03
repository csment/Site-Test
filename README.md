# CSMENT site

Static site for the CSMENT channel (CS2 skins market). Hosted on GitHub Pages.

- `index.html`: home page with the list of tools.
- `tools/weekly-drop/`: Weekly Drop calculator. Loads `data/weekly-drop.json`.
- `data/pool.json`: which cases and skin collections are in the weekly drop pool. Edit it when Valve rotates the pool.
- `scripts/update_prices.py`: pulls Steam Market prices (via prices.csgotrader.app) and rewrites `data/weekly-drop.json`.
- `.github/workflows/update-prices.yml`: runs the price update every day and commits the result.

Local preview: `python3 -m http.server` in the repo root, then open http://localhost:8000.
