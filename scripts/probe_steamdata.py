#!/usr/bin/env python3
"""One-off probe of Steam Data API (key from STEAMDATA_API_KEY secret).

Writes data/probe/steamdata.json with response STRUCTURE only: status codes,
field names, date range, point counts, origin counts, days without sales and
the ratio of the latest price to the csgotrader price (to learn the units).
No raw price series and never the key: the repo is public.
"""
import gzip, json, os, time, urllib.error, urllib.parse, urllib.request

KEY = os.environ.get("STEAMDATA_API_KEY", "").strip()
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "data", "probe", "steamdata.json")
BASE = "https://steamdataapi.com/api/v1"
UA = "csment-site/1.0 (+https://github.com/csment/Site-Test)"
ITEMS = ["Dreams & Nightmares Case", "Huntsman Weapon Case", "AK-47 | Safari Mesh (Field-Tested)",
         "MP9 | Dizzy (Battle-Scarred)", "Sealed Genesis Terminal"]


def call(url, body=None):
    h = {"Authorization": f"Bearer {KEY}", "User-Agent": UA, "Accept": "application/json"}
    data = None
    if body is not None:
        data = json.dumps(body).encode(); h["Content-Type"] = "application/json"
    req = urllib.request.Request(url, data=data, headers=h, method="POST" if body is not None else "GET")
    try:
        with urllib.request.urlopen(req, timeout=120) as r:
            hdr = {k: v for k, v in r.headers.items() if any(s in k.lower() for s in ("limit", "remaining", "quota"))}
            return r.status, hdr, json.loads(r.read())
    except urllib.error.HTTPError as e:
        try:
            b = json.loads(e.read())
        except Exception:
            b = None
        return e.code, {}, b


def shape(o, depth=0):
    if isinstance(o, dict):
        return {k: shape(v, depth + 1) for k, v in list(o.items())[:12]} if depth < 3 else "dict"
    if isinstance(o, list):
        return [f"list[{len(o)}]", shape(o[0], depth + 1) if o else None]
    return type(o).__name__


def main():
    res = {"key_present": bool(KEY), "at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "single": [], "bulk": None}
    if not KEY:
        return save(res)
    try:
        ct = json.loads(gzip.decompress(urllib.request.urlopen("https://prices.csgotrader.app/latest/steam.json", timeout=120).read()))
    except Exception:
        ct = {}
    for name in ITEMS:
        url = f"{BASE}/items/{urllib.parse.quote(name, safe='')}/history?source=steam&game=cs2&from=2013-01-01&to=2026-12-31"
        st, hdr, b = call(url)
        r = {"item": name, "status": st, "rate_headers": hdr}
        if st == 200 and isinstance(b, dict):
            r["top_keys"] = list(b.keys())
            pts = next((v for v in b.values() if isinstance(v, list)), [])
            r["shape"] = shape(b)
            r["points"] = len(pts)
            if pts and isinstance(pts[0], dict):
                ds = [p.get("date") for p in pts]
                r["first_date"], r["last_date"] = ds[0], ds[-1]
                r["origin_counts"] = {}
                for p in pts:
                    o = str(p.get("origin")); r["origin_counts"][o] = r["origin_counts"].get(o, 0) + 1
                r["zero_sold_days"] = sum(1 for p in pts if not p.get("sold"))
                r["null_price_days"] = sum(1 for p in pts if p.get("price") in (None, 0))
                last = pts[-1].get("price")
                ref = (ct.get(name) or {}).get("last_7d")
                if isinstance(last, (int, float)) and ref:
                    r["latest_vs_csgotrader_ratio"] = round(last / ref, 2)
                r["currency"] = b.get("currency")
        else:
            r["error"] = b if isinstance(b, dict) else None
        res["single"].append(r)
        time.sleep(1)
    st, hdr, b = call(f"{BASE}/items/history", {"names": ITEMS[:3], "days": 7, "game": "cs2"})
    res["bulk"] = {"status": st, "shape": shape(b) if st == 200 else b}
    save(res)


def save(res):
    s = json.dumps(res, ensure_ascii=False, indent=1).replace(KEY, "***") if KEY else json.dumps(res, indent=1)
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    open(OUT, "w", encoding="utf-8").write(s)
    print(s[:4000])


if __name__ == "__main__":
    main()
