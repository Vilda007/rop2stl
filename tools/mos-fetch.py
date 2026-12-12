#!/usr/bin/env python3
"""Stáhne modelové fotky typ A z modely-opevneni.cz do data/mos-modely/ (necommitovat).

Index: data/mos-modely-opevneni.json (aktualizace_20261212). Vzor pro VUA: plány
nejsou v repu, jen index + skript. Autorské fotky eshopu — jen lokální cache pro
studium tvarů, žádná distribuce.
"""
import os
import urllib.request

UA = {'User-Agent': 'Mozilla/5.0 (X11; Linux aarch64) Chrome/120 Safari/537.36'}
BASE = 'https://cdn.myshoptet.com/usr/www.modely-opevneni.cz/user/shop/orig/'
DEST = os.path.join(os.path.dirname(__file__), '..', 'data', 'mos-modely')

FILES = [
    # plány z vrchu — standardní A (77-*)
    '77_a-120n.png', '77-1_a-120z.png', '77-2_a-140n.png', '77-3_a-140z.png',
    '77-4_a-160n.png', '77-5_a-160z.png', '77-6_a-180n.png', '77-7_a-180z.png',
    '77-8_a-200n.png', '77-9_a-200z.png', '77-10_a-220n.png', '77-11_a-220z.png',
    # atyp A — fotky modelů (279-*)
    '279_a-120-z-lomeny.jpg', '279-1_a-120-z-lomeny.jpg', '279-2_a-120-z-lomeny.jpg',
    '279-3_a-160z-xxxvi-41.jpg', '279-4_a-160z-iii-10-3114.jpg',
    '279-5_a-160z-iii-10-3114.jpg', '279-6_a-160z-iii-10-3114.jpg',
    '279-7_a-160z-iii-10-3114.jpg', '279-8_a-140z-vii-li-27.jpg',
    '279-9_a-140z-vii-li-27.jpg', '279-10_a-140z-vii-li-27.jpg',
    '279-11_a-140z-vii-li-27.jpg',
    # fotografie tištěných modelů standard (1:35, 1:72, FB)
    '77-1_1-35.jpg', '77-2_1-35.jpg',
    '77-3_435856869-981989230158701-3621248367635130007-n.jpg',
    '77-4_model-bunkru-lehkeho-opevneni-vz37-typ-a120n-1-72-ropik-149376010.jpg',
    '77-5_model-bunkru-lehkeho-opevneni-vz37-typ-a120z-1-72-ropik-161597352.jpg',
    '77-6_model-bunkru-lehkeho-opevneni-vz37-typ-a120z-1-72-ropik-161597351.jpg',
    '77-7_model-bunkru-lehkeho-opevneni-vz37-typ-a120z-1-72-ropik-161597350--1.jpg',
    '77-8_model-bunkru-lehkeho-opevneni-vz37-typ-a180n-1-72-ropik-162751607.jpg',
    '77-9_model-bunkru-lehkeho-opevneni-vz37-typ-a180n-1-72-ropik-162751606.jpg',
    '77-10_model-bunkru-lehkeho-opevneni-vz37-typ-a180n-1-72-ropik-162751605.jpg',
    '77_1-35.jpg',
    # typ C (270-1_c1 plány z vrchu + fotky modelů)
    '270-1_c1.png', '270_c2.png',
    '270_model-bunkru-lehkeho-opevneni-vz37-typ-c1-1-72-ropik-174041982.jpg',
    '270-1_model-bunkru-lehkeho-opevneni-vz37-typ-c1-1-72-ropik-174041980.jpg',
    '270-2_model-bunkru-lehkeho-opevneni-vz37-typ-c1-1-72-ropik-174041979.jpg',
    # LO vz. 36 (273-*) plány z vrchu + fotky modelů
    '273-3_vz36-typ-a.png', '273-2_vz36-typ-b.png', '273-1_vz36-typ-c.png', '273_vz36-typ-e.png',
    '273_model-bunkru-lehkeho-opevneni-vz36-typ-b-1-72-ropik-162386219--1.jpg',
    '273-1_model-bunkru-lehkeho-opevneni-vz36-typ-e-1-72-ropik-162386635.jpg',
    '273-2_model-bunkru-lehkeho-opevneni-vz36-typ-c-1-72-ropik-162386306.jpg',
    # typ D (86-*) plány z vrchu D1/D2 × N/Z + fotky modelu D1N
    '86-1_lehky-objekt-vzor-37-typ-d--meritko-1-43--odolnost-zesileny--d-d-1.png',
    '86-2_lehky-objekt-vzor-37-typ-d--meritko-1-43--odolnost-normalni--d-d-2.png',
    '86-3_lehky-objekt-vzor-37-typ-d--meritko-1-43--odolnost-normalni--d-d-1.png',
    '86_lehky-objekt-vzor-37-typ-d--meritko-1-43--odolnost-zesileny--d-d-2.png',
    '86-1_model-bunkru-lehkeho-opevneni-vz37-typ-d1n-1-72-ropik-149375446.jpg',
    '86_model-bunkru-lehkeho-opevneni-vz37-typ-d1n-1-72-ropik-149375447.jpg',
    # typ E (89-*) plány z vrchu E1 N/Z + E2 Z + fotky modelu E1N
    '89-1_e1n.png',
    '89-3_lehky-objekt-vzor-37-typ-e--meritko-1-43--odolnost-zesileny--e-e1.png',
    '89-2_lehky-objekt-vzor-37-typ-e--meritko-1-48--odolnost-zesileny--e-e2.png',
    '89_lehky-objekt-vzor-37-typ-e--meritko-1-43--odolnost-zesileny--e-e2.png',
    '89-1_model-bunkru-lehkeho-opevneni-vz37-typ-e1n-1-72-ropik-149376240.jpg',
    '89-2_model-bunkru-lehkeho-opevneni-vz37-typ-e1n-1-72-ropik-149376237.jpg',
    '89_model-bunkru-lehkeho-opevneni-vz37-typ-e1n-1-72-ropik-149376239.jpg',
    # typ B (83-*) plány z vrchu B1/B2 80/90/100 + 2 fotky modelu 1:72
    '83-1_b2-90n.png', '83-2_b2-80n.png', '83-3_b2-80z.png', '83-4_b1-100n.png',
    '83-5_b1-90z.png', '83-6_b1-90n.png', '83-7_b1-80z.png', '83-8_b1-80n.png',
    '83_b2-100n.png',
    '83-1_ropik-model-bunkru-lehkeho-opevneni-vz37-typ-b-normalni-odolnost-1-72-174939981.jpg',
    '83_ropik-model-bunkru-lehkeho-opevneni-vz37-typ-b-normalni-odolnost-1-72-174939985.jpg',
]


def main():
    os.makedirs(DEST, exist_ok=True)
    ok = 0
    # 1) explicitní list LO rodiny (historická část, jen ověření existence)
    for name in FILES:
        path = os.path.join(DEST, name)
        if os.path.exists(path) and os.path.getsize(path) > 10_000:
            ok += 1
            continue
        url = BASE + name + '?6b0096d0'
        try:
            req = urllib.request.Request(url, headers=UA)
            data = urllib.request.urlopen(req, timeout=30).read()
            with open(path, 'wb') as f:
                f.write(data)
            ok += 1
        except Exception as e:  # noqa: BLE001
            print(f'FAIL {name}: {e}')

    # 2) registry-driven: vše z data/mos-modely-opevneni.json (photos[] každého itemu)
    import json as _json
    db_path = os.path.join(os.path.dirname(__file__), '..', 'data', 'mos-modely-opevneni.json')
    with open(db_path, encoding='utf-8') as f:
        db = _json.load(f)
    urls = set()
    for it in db['items']:
        for ph in it.get('photos', []):
            u = ph.get('url') or ph.get('img')
            if u:
                urls.add((u.replace('&amp;', '&'), ph['file']))
    for u, rel in sorted(urls):
        dest = os.path.join(os.path.dirname(__file__), '..', 'data', rel)
        os.makedirs(os.path.dirname(dest), exist_ok=True)
        if os.path.exists(dest) and os.path.getsize(dest) > 10_000:
            ok += 1
            continue
        try:
            req = urllib.request.Request(u, headers=UA)
            data = urllib.request.urlopen(req, timeout=45).read()
            with open(dest, 'wb') as f:
                f.write(data)
            ok += 1
        except Exception as e:  # noqa: BLE001
            print(f'FAIL {rel}: {e}')
    print(f'done {ok} souborů (explicitní + registry) -> {os.path.abspath(DEST)}')


if __name__ == '__main__':
    main()
