#!/usr/bin/env python3
"""Harvest GPS (WGS-84) z detailových karet ropeiky.net — resume-able, vstřícný crawl.

- state: data/ropiky-gps.json  {id: "N,E"}
- checkpoint každých 100 úspěchů; přeskočí id už ve stateu
- vstřícnost: 0.35 s sleep + timeout 30 s; po 5 po sobě jdoucích chybách 60 s pauza
- run: python3 tools/ropiky-gps-fetch.py [limit]
"""
import json
import os
import re
import subprocess
import sys
import time

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(REPO, 'data', 'ropiky-net-objekty-clean.json')
STATE = os.path.join(REPO, 'data', 'ropiky-gps.json')
UA = 'Mozilla/5.0 (X11; Linux x86_64) Firefox/133.0 (rop-katalog GPS harvest, kontakt: klepeto@kuzelovi.cz)'
DELAY = 0.35

WGS_RE = re.compile(r'Sou&#345;adnice WGS-84|Souřadnice WGS-84', re.I)
NUM_RE = re.compile(r'\b((?:4[89]|5[01]),\d{3,6}|1[2-9],\d{3,6})\b')


def fetch(id_str):
    import urllib.request
    req = urllib.request.Request('https://www.ropiky.net/dbase_objekt.php?id=' + id_str, headers={'User-Agent': UA})
    raw = urllib.request.urlopen(req, timeout=30).read()
    for enc in ('cp1250', 'latin2', 'utf-8'):
        try:
            return raw.decode(enc)
        except Exception:
            continue
    return raw.decode('utf-8', errors='replace')


def extract_gps(html):
    # tabulka WGS-84: vezmi blok table za captionem Souřadnice WGS-84
    m = re.search(r'(Souřadnice WGS-84|Sou&#345;adnice WGS-84)', html)
    if not m:
        return None
    block = html[m.start():m.start() + 2500]
    nums = NUM_RE.findall(block)
    if not nums:
        return None
    lat = next((x.replace(',', '.') for x in nums if 48.5 <= float(x.replace(',', '.')) <= 51.2), None)
    lon = next((x.replace(',', '.') for x in nums if 12.0 <= float(x.replace(',', '.')) <= 19.0), None)
    if lat is None or lon is None:
        return None
    return lat + ',' + lon


def main():
    limit = int(sys.argv[1]) if len(sys.argv) > 1 else 0
    db = json.load(open(SRC, encoding='utf-8'))
    ids = [str(v['id']) for v in db.values()]
    state = {}
    if os.path.isfile(STATE):
        state = json.load(open(STATE, encoding='utf-8'))
    todo = [i for i in ids if i not in state]
    if limit:
        todo = todo[:limit]
    print(f'total {len(ids)}, done {len(ids) - len(todo)}, todo {len(todo)}', flush=True)
    done = 0
    errors = 0
    err_streak = 0
    for i in todo:
        for attempt in (1, 2):
            try:
                html = fetch(i)
                gps = extract_gps(html)
                if gps:
                    state[i] = gps
                else:
                    state[i] = '-'
                err_streak = 0
                break
            except Exception as e:
                errors += 1
                err_streak += 1
                if attempt == 2:
                    state[i] = 'ERR'
                    if err_streak >= 5:
                        time.sleep(60)
        done += 1
        if done % 100 == 0:
            json.dump(state, open(STATE, 'w', encoding='utf-8'))
            have = sum(1 for v in state.values() if v not in ('-', 'ERR'))
            print(f'progress {done}/{len(todo)} ok={len(state)} gps={have} errors={errors}', flush=True)
            if limit and done >= limit:
                break
            time.sleep(2)
        time.sleep(DELAY)
    json.dump(state, open(STATE, 'w', encoding='utf-8'))
    have = sum(1 for v in state.values() if v not in ('-', 'ERR'))
    print(f'DONE have_gps={have} missing={sum(1 for v in state.values() if v == "-")} err={sum(1 for v in state.values() if v == "ERR")}', flush=True)


if __name__ == '__main__':
    main()
