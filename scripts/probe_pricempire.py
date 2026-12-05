#!/usr/bin/env python3
"""One-off probe of the Pricempire API with the PRICEMPIRE_API_KEY secret.

Writes data/probe/pricempire.json with HTTP status, rate-limit headers, response
size, item count and a few sample entries per endpoint. The key is never written.
"""
import json, os, time, urllib.error, urllib.request

KEY = os.environ.get("PRICEMPIRE_API_KEY", "").strip()
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data", "probe", "pricempire.json")
TRIES = [
    ("v4 paid bulk", "https://api.pricempire.com/v4/paid/items/prices?app_id=730&sources=steam&currency=USD", "bearer"),
    ("v4 trader bulk", "https://api.pricempire.com/v4/trader/items/prices?app_id=730&sources=steam&currency=USD", "bearer"),
    ("v4 free bulk", "https://api.pricempire.com/v4/free/items/prices?app_id=730&sources=steam&currency=USD", "bearer"),
    ("v3 bulk", "https://api.pricempire.com/v3/items/prices?sources=steam&currency=USD", "query"),
]


def scrub(s):
    return s.replace(KEY, "***") if KEY else s


def main():
    res = {"key_present": bool(KEY), "at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "tries": []}
    for name, url, mode in TRIES:
        if not KEY:
            break
        u, h = url, {"User-Agent": "csment-site/1.0", "Accept": "application/json"}
        if mode == "bearer":
            h["Authorization"] = f"Bearer {KEY}"
        else:
            u += f"&api_key={KEY}"
        r = {"name": name, "url": url}
        try:
            with urllib.request.urlopen(urllib.request.Request(u, headers=h), timeout=120) as resp:
                body = resp.read()
                r["status"] = resp.status
                r["headers"] = {k: v for k, v in resp.headers.items() if "limit" in k.lower() or "remaining" in k.lower() or k.lower() in ("content-type", "content-encoding")}
        except urllib.error.HTTPError as e:
            body = e.read()
            r["status"] = e.code
            r["headers"] = {k: v for k, v in e.headers.items() if "limit" in k.lower() or "remaining" in k.lower()}
        except Exception as e:  # network
            r["error"] = scrub(str(e))
            res["tries"].append(r)
            continue
        r["bytes"] = len(body)
        try:
            data = json.loads(body)
            if isinstance(data, list):
                r["type"], r["count"], r["sample"] = "list", len(data), data[:3]
            elif isinstance(data, dict):
                ks = list(data)
                r["type"], r["count"], r["keys"] = "dict", len(ks), ks[:10]
                r["sample"] = {k: data[k] for k in ks[:3]} if len(ks) > 20 else data
        except Exception:
            r["text"] = scrub(body[:400].decode("utf-8", "replace"))
        r = json.loads(scrub(json.dumps(r)))
        res["tries"].append(r)
        if r.get("status") == 200 and r.get("count", 0) > 1000:
            break
        time.sleep(2)
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    s = json.dumps(res, ensure_ascii=False, indent=1)
    if len(s) > 20000:
        s = s[:20000]
    open(OUT, "w", encoding="utf-8").write(scrub(s))
    print(scrub(s)[:3000])


if __name__ == "__main__":
    main()
