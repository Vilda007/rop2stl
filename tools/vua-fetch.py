#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
vua-fetch.py — ŘOP plány z VHA Badatelny (vuapraha.cz, fond Ředitelství opevňovacích prací, NAD 960)

Index digitalizovaných archivních plánů + resumable download PDF do data/vua/.
Štítek provenience v repu: [VUA] (viz docs/METODOLOGIE-A-PRAMENY.md).

Použití:
  python3 tools/vua-fetch.py index                 # načte seznam jednotek + soubory, zapíše data/vua-plany-lo.json a data/vua-plany-to.json
  python3 tools/vua-fetch.py download              # stáhne všechny LO jednotky (vz. 37 A + vz. 36) dle indexu
  python3 tools/vua-fetch.py download --karty 584 587   # jen vybrané kartony
  python3 tools/vua-fetch.py status                # souhrn: co je staženo / chybí

Stahování: jednotlivé PDF (skany jednotlivých listů), delay 0,25 s, resume dle velikosti,
log progressu do data/vua/.dl-log. PDF se necommitují (.gitignore) — do repa patří index + tento nástroj.
"""
import argparse
import json
import re
import ssl
import sys
import time
import unicodedata
import urllib.request
from pathlib import Path

FOND_ID = "f87319cc-c7f2-446b-b879-b79608de6415"  # Ředitelství opevňovacích prací (NAD 960)
VUA_URL = "https://vuapraha.cz"
API_UNIT = f"{VUA_URL}/badatelna/api/archival-unit/public/"
API_LIST = f"{VUA_URL}/badatelna/api/archival-unit/public/list"
API_FILE = f"{VUA_URL}/badatelna/api/file/"

REPO = Path(__file__).resolve().parent.parent
DATA = REPO / "data"
OUT_LO = DATA / "vua-plany-lo.json"   # LO vz. 37 (typ A) + LO vz. 36 (B1/B2/C1/C2/D1/E)
OUT_TO = DATA / "vua-plany-to.json"   # těžké objekty (TO) — zatím jen index
DL_DELAY = 0.25

# TLS pozn.: vuapraha.cz posílá neúplný CA chain; skeny jsou veřejné (viewLimit nolimit),
# proto přímé stahování provádíme vypnutou verifikací. Nic soukromého skript nepřistupuje.
_CTX = ssl.create_default_context()
_CTX.check_hostname = False
_CTX.verify_mode = ssl.CERT_NONE


def _post(url, body):
    req = urllib.request.Request(url, data=json.dumps(body).encode(),
                                headers={"Content-Type": "application/json"}, method="POST")
    with urllib.request.urlopen(req, timeout=120, context=_CTX) as r:
        return json.loads(r.read())


def list_fond():
    items, after = [], None
    while True:
        body = {"filters": [{"field": "archivalCollection.id", "operation": "EQ", "value": FOND_ID}],
                "size": 500, "sort": [{"field": "documentTitle", "order": "ASC"}]}
        if after:
            body["searchAfter"] = after
        d = _post(API_LIST, body)
        items += d.get("items", [])
        after = d.get("searchAfter")
        if not after or not d.get("items"):
            break
    return items


def slugify(title, karton, por):
    t = unicodedata.normalize("NFKD", title).encode("ascii", "ignore").decode()
    t = re.sub(r"^Por\.?\s*[Cc]\.?:\s*\d+\s*,\s*", "", t.strip())  # "Por. c.: 01, " odhod
    t = re.sub(r"[^A-Za-z0-9]+", "-", t).strip("-").lower()
    return f"{karton}-{int(por):02d}-" + t[:52]


def fetch_detail(unit_id):
    with urllib.request.urlopen(f"{API_UNIT}{unit_id}", timeout=120, context=_CTX) as r:
        return json.loads(r.read())


# k582/583 = TO B-S (zatím index bez stahování); k571–579 = LO vz. 37 typ A; k584–587 = LO vz. 36
KART_LO = set(range(571, 580)) | {584, 585, 586, 587}
KART_TO = {582, 583}

LO_RE = re.compile(r"Plány lehkého opevnění", re.I)
VZ36_RE = re.compile(r"Plány\s+(B1|B2|C1|C2|D1|E[\b\s])", re.I)  # k584–587 tituly jsou „…, Plány B1 - …" (ne začátek)
TO_RE = re.compile(r"Plány (B - S|B- S|B-S) ", re.I)
POR_RE = re.compile(r"po[řr]\.?\s*č[č]?\.?:?\s*(\d+)", re.I)


def classify(items):
    lo, to = [], []
    for it in items:
        title = str(it.get("documentTitle", ""))
        try:
            karton = int(it.get("storageNumber"))
        except (TypeError, ValueError):
            continue
        if LO_RE.search(title) and karton in KART_LO:
            lo.append(it)
        elif (karton in {584, 585, 586, 587}) and VZ36_RE.search(title):
            lo.append(it)  # LO vz. 36 (B1/B2/C1/C2/D1/E)
        elif TO_RE.search(title) and karton in KART_TO:
            to.append(it)
    return lo, to


def build_unit(it, detail):
    title = str(it.get("documentTitle", ""))
    m = POR_RE.search(title)
    por = int(m.group(1)) if m else 0
    karton = it.get("storageNumber")
    slug = slugify(title, karton, por)
    files = []
    for pc in detail.get("publicContents", []):
        f = pc.get("file", {})
        if not f.get("id"):
            continue
        files.append({
            "nazev": f.get("name"),
            "fileId": f["id"],
            "velikost": f.get("size"),
            "stran": pc.get("pagesCount"),
            "url": f"{API_FILE}{f['id']}",
            "lokalni": str(Path("data") / "vua" / str(karton) / slug / str(f.get("name"))),
        })
    return {
        "slug": slug,
        "unitId": it["id"],
        "url": f"{VUA_URL}/badatelna/fondy/1/{it['id']}",
        "title": title,
        "karton": karton,
        "por": por,
        "velikost_meritka": (it.get("size") or 0) / 1e6,
        "citace": {
            "instituce": "Vojenský historický archiv (VHA) — badatelna vuapraha.cz",
            "fond": "Ředitelství opevňovacích prací (NAD 960)",
            "karton": str(karton),
            "jednotka": title,
        },
        "files": files,
    }


def cmd_index(kar_filter=None):
    items = list_fond()
    lo, to = classify(items)
    if kar_filter:
        lo = [u for u in lo if int(u.get("storageNumber")) in kar_filter]
    units_lo, units_to = [], []
    for i, it in enumerate(lo):
        detail = fetch_detail(it["id"])
        units_lo.append(build_unit(it, detail))
        time.sleep(DL_DELAY)
        if (i + 1) % 20 == 0:
            print(f"  detail LO {i+1}/{len(lo)}", flush=True)
    for it in to:
        detail = fetch_detail(it["id"])   # TO: souborový index taky (levé, 20 jednotek)
        units_to.append(build_unit(it, detail))
        time.sleep(DL_DELAY)

    meta = {
        "popis": "Index digitalizovaných archivních plánů ŘOP z VHA Badatelny (vuapraha.cz) — "
                 "fond Ředitelství opevňovacích prací (NAD 960). Štítek [VUA]; stahování: tools/vua-fetch.py.",
        "pristup": "volný (viewLimit nolimit); PDF scany bez textové vrstvy (pdftoppm -> view_image)",
        "api_soubor": API_FILE,
        "overeno": "2026-12-08",
    }
    for path, units, family in ((OUT_LO, units_lo, "LO"), (OUT_TO, units_to, "TO")):
        if family == "LO":
            meta.update({
                "rodina": "lehké opevnění — LO vz. 37 (typ A, rozevření A-120..A-220; kartony 571–579) "
                          "+ LO vz. 36 (typy B1/B2 RO-80/90/100; C1/C2; D1; E/zesílený; kartony 584–587)",
                "pocet_jednotek": len(units_lo),
            })
        else:
            meta.update({
                "rodina": "těžké opevnění (TO) — kartony 582–583 (objekty B-S 1..II; plány k budoucímu katalogu TO; "
                          "nejlehuště jednotky mají jen ~11–26 MB, těžší 75–136 MB)",
                "pocet_jednotek": len(units_to),
            })
        doc = dict(meta)
        doc["jednotky"] = list(units)
        path.write_text(json.dumps(doc, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"{path.name}: {len(units)} jednotek, "
              f"{sum(u['velikost_meritka'] for u in units):.0f} MB celkem")


def _download_file(url, dest: Path, expected_size):
    if dest.exists() and expected_size and dest.stat().st_size == expected_size:
        return "skip"
    dest.parent.mkdir(parents=True, exist_ok=True)
    tmp = dest.with_suffix(dest.suffix + ".part")
    with urllib.request.urlopen(url, timeout=300, context=_CTX) as r, open(tmp, "wb") as f:
        while True:
            chunk = r.read(1 << 16)
            if not chunk:
                break
            f.write(chunk)
    if expected_size and tmp.stat().st_size != expected_size:
        tmp.unlink(missing_ok=True)
        raise RuntimeError(f"size mismatch {dest.name}: {tmp} vs {expected_size}")
    tmp.replace(dest)
    time.sleep(DL_DELAY)
    return "ok"


def select_units(kar):
    units = json.loads(OUT_LO.read_text(encoding="utf-8"))["jednotky"]
    if kar:
        units = [u for u in units if int(u["karton"]) in kar]
    return units


def cmd_download(kar=None, families="lo"):
    units = select_units(kar) if "lo" in families else []
    log = DATA / "vua" / ".dl-log"
    log.parent.mkdir(parents=True, exist_ok=True)
    todo_files = [(u, f) for u in units for f in u["files"]]
    total = sum(f["velikost"] or 0 for _, f in todo_files) / 1e6
    print(f"units={len(units)} files={len(todo_files)} size={total:.0f} MB", flush=True)
    done_bytes = skipped = failed = 0
    for n, (u, f) in enumerate(todo_files, 1):
        dest = DATA / "vua" / str(u["karton"]) / u["slug"] / str(f["nazev"])
        try:
            st = _download_file(f["url"], dest, f["velikost"])
            if st == "ok":
                done_bytes += (f["velikost"] or 0)
            else:
                skipped += 1
        except Exception as e:  # noqa: BLE001 — pokračovat dál, chyby hlásit
            failed += 1
            print(f"FAIL {u['slug']}/{f['nazev']}: {e}", flush=True)
        if n % 25 == 0:
            mb = (done_bytes / 1e6)
            msg = f"progress {n}/{len(todo_files)} (+{mb:.0f} MB, skip={skipped}, fail={failed})"
            print(msg, flush=True)
            log.parent.mkdir(parents=True, exist_ok=True)
            log.write_text(f"{time.strftime('%H:%M:%S')} {msg}\n", encoding="utf-8")
    print(f"DONE files={len(todo_files)} new={sum(1 for _ in ()) } skipped={skipped} failed={failed}", flush=True)


def cmd_status():
    doc = json.loads(OUT_LO.read_text(encoding="utf-8"))
    have = miss = 0
    miss_size = 0
    for u in doc["jednotky"]:
        for f in u["files"]:
            p = DATA / "vua" / str(u["karton"]) / u["slug"] / str(f["nazev"])
            if p.exists() and (not f["velikost"] or p.stat().st_size == f["velikost"]):
                have += 1
            else:
                miss += 1
                miss_size += (f["velikost"] or 0) / 1e6
    print(f"LO: {have}/{have+miss} souborů na disku, chybí {miss} ({miss_size:.0f} MB)")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("cmd", choices=["index", "download", "status"])
    ap.add_argument("--kartony", nargs="*", type=int, default=None, help="filtr na kartony (download)")
    ap.add_argument("--families", default="lo", help="co stahovat: lo | lo,to | to (default lo)")
    a = ap.parse_args()
    kf = set(a.kartony) if a.kartony else None
    if a.cmd == "index":
        cmd_index()
    elif a.cmd == "download":
        cmd_download(kf, a.families)
    elif a.cmd == "status":
        cmd_status()


if __name__ == "__main__":
    main()
