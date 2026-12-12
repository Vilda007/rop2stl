#!/usr/bin/env python3
"""IndexNow ping for klepeto.kuzelovi.cz (Bing + Seznam + Yandex + partners, bez loginu).

Key file: https://klepeto.kuzelovi.cz/<KEY>.txt (FTP root, klepeto account / don/ftp.env).
URL zdroj: https://klepeto.kuzelovi.cz/rop/sitemap.xml (nebo --url pro 1 URL).
Použití: python3 tools/indexnow-ping.py [--url https://klepeto.kuzelovi.cz/rop/objekt.php?id=...]
"""
import json, os, ssl, sys, urllib.request

HOST = "klepeto.kuzelovi.cz"
KEY = "9239f50ba709d4cd5f5f1b0c912dda98"
SITEMAP = f"https://{HOST}/rop/sitemap.xml"
ENDPOINT = "https://api.indexnow.org/indexnow"  # shared -> Bing/Yandex/Seznam/partners

def urls():
    if "--url" in sys.argv:
        return [sys.argv[sys.argv.index("--url") + 1]]
    xml = urllib.request.urlopen(SITEMAP, timeout=30).read().decode()
    return [u.strip() for u in __import__("re").findall(r"<loc>(https://[^<]+)</loc>", xml)] or [f"https://{HOST}/rop/"]

body = json.dumps({
    "host": HOST, "key": KEY,
    "keyLocation": f"https://{HOST}/{KEY}.txt",
    "urlList": urls(),
}).encode()
req = urllib.request.Request(ENDPOINT, data=body, headers={"Content-Type": "application/json; charset=utf-8"})
try:
    r = urllib.request.urlopen(req, timeout=30)
    print(f"IndexNow: {r.status} — submitted {len(urls())} URL")
except Exception as e:
    print("FAIL:", e); sys.exit(1)
