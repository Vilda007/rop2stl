#!/usr/bin/env python3
"""Stáhne dokumentační fotky/nákresy k indexu data/hel-opevneni.json do data/hel/ (necommitovat).

Registry-driven: vše z photos[] indexu (stejný vzor jako tools/mos-fetch.py).
Autorské fotky webů — jen lokální cache pro studium, žádná distribuce. Commons soubory
přes Special:FilePath (redirect na plnou velikost).
"""
import json
import os
import time
import urllib.request

UA = {'User-Agent': 'Mozilla/5.0 (X11; Linux aarch64) Chrome/120 Safari/537.36'}
BASE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(BASE)
DEST = os.path.join(REPO, 'data', 'hel')
INDEX = os.path.join(REPO, 'data', 'hel-opevneni.json')


def fetch(url, dest):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=60) as r:
        data = r.read()
    with open(dest, 'wb') as fp:
        fp.write(data)
    return len(data)


def main():
    idx = json.load(open(INDEX, encoding='utf-8'))
    os.makedirs(DEST, exist_ok=True)
    ok = skip = err = 0
    for item in idx.get('items', []):
        for ph in item.get('photos', []):
            rel = ph.get('file', '')
            if not rel:
                continue
            dest = os.path.join(REPO, 'data', rel.replace('hel/', 'hel/', 1))
            if os.path.isfile(dest) and os.path.getsize(dest) > 0:
                skip += 1
                continue
            os.makedirs(os.path.dirname(dest) or DEST, exist_ok=True)
            url = ph['url']
            try:
                n = fetch(url, dest)
                ok += 1
                print(f'ok   {os.path.basename(dest):44s} {n:8d} B  <- {url[:90]}')
                time.sleep(0.25)
            except Exception as e:
                err += 1
                print(f'ERR  {os.path.basename(dest):44s} {e}  <- {url[:90]}')
    print(f'done: ok={ok} skip={skip} err={err} -> {os.path.abspath(DEST)}')


if __name__ == '__main__':
    main()
