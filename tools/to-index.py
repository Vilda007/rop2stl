#!/usr/bin/env python3
"""Registr TO: data/opevneni-cz-to.json → web/data/to-index.json.

- řádky: [id, jmeno, typ, odolnost, zsv(úsek), podusek, stav_c(canonical), napojeno, tvrz, vykresy_n, karta_id]
- karta_id: to-<rawid> (953 info/ready karet); 4 objekty s vlastními 3D kartami → mapování na ty
- stav canonical: Nezad n→Nezadáno, Zru en→Zrušeno, Zni en→Zničeno, 'Deska / V ko…'→Deska / Výkop, V ko…→Výkop
- řazeno dle (ŽSV, podúsek, jmeno) přirozeně
"""
import json
import os
import re

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(REPO, 'data', 'opevneni-cz-to.json')
CAT = os.path.join(REPO, 'web', 'data', 'catalog.json')
OUT = os.path.join(REPO, 'web', 'data', 'to-index.json')

SKIP_MAP = {'265': 'to-k-s-14', '472': 'to-t-s-20', '659': 'to-mj-s-13a', '215': 'to-stm-s-33'}

STAV_MAP = {
    'Nezad n': 'Nezadáno',
    'Zru en': 'Zrušeno',
    'Zni en': 'Zničeno',
    'Deska / V kop': 'Deska / Výkop',
    'V kop': 'Výkop',
}


def stav_canonical(v):
    v = (v or '').strip()
    if not v:
        return '—'
    return STAV_MAP.get(v, v)


def jmeno_key(s):
    m = re.match(r'^(\d+)', s or '')
    rest = (s or '').strip()
    if m:
        return (0, int(m.group(1)), rest.lower())
    return (1, 0, rest.lower())


def main():
    raw = json.load(open(SRC, encoding='utf-8'))
    cat = json.load(open(CAT, encoding='utf-8'))
    gps_path = os.path.join(REPO, 'data', 'opevneni-gps.json')
    gps = {}
    if os.path.isfile(gps_path):
        gps = json.load(open(gps_path, encoding='utf-8'))
    engine_by_id = {o['id']: bool(o.get('engine')) for o in cat.get('objects', [])}
    rows = []
    for k, v in raw.items():
        rid = str(v.get('id', k))
        if not (v.get('jmeno') or '').strip():
            continue  # navigační uzel úseku (bez jména) — ne objekt
        zsv = (v.get('Úsek') or v.get('sek') or '').strip()
        podusek = (v.get('Podúsek') or v.get('pod_sek') or '').strip()
        stav = stav_canonical(v.get('Stav') or v.get('stav'))
        jmeno = (v.get('jmeno') or '').strip()
        typ = (v.get('typ') or '').strip()
        odolnost = (v.get('odolnost') or '').strip()
        napojeno = (v.get('napojen_na') or '').strip()
        tvrz = (v.get('tvrz') or '').strip()
        vys = v.get('vykresy') or []
        karta = SKIP_MAP.get(rid, 'to-' + rid)
        has_engine = engine_by_id.get(karta, False)
        vys_ids = [str(x.get('id')) for x in vys if x.get('id')]
        rows.append([
            rid, jmeno, typ, odolnost, zsv, podusek, stav, napojeno, tvrz, len(vys), karta,
            1 if has_engine else 0,
            vys_ids[0] if vys_ids else '',
            gps.get(rid, ''),
        ])
    rows.sort(key=lambda r: (r[4].lower(), r[5].lower(), jmeno_key(r[1]), r[0]))
    zsv_counts = {}
    for r in rows:
        zsv_counts[r[4] or '—'] = zsv_counts.get(r[4] or '—', 0) + 1
    out = {
        'schemaVersion': 1,
        'updated': '2026-12-18',
        'zdroj': 'https://www.opevneni.cz/',
        'zdroj_nazev': 'opevneni.cz — E-databáze TO',
        'total': len(rows),
        'seks': dict(sorted(zsv_counts.items(), key=lambda kv: -kv[1])),
        'rows': rows,
    }
    json.dump(out, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    open(OUT, 'a', encoding='utf-8').write('\n')
    print(f'OK: {len(rows)} → {OUT} ({os.path.getsize(OUT)} B)')
    ready = sum(1 for r in rows if r[11])
    print('s 3D modelem:', ready)


if __name__ == '__main__':
    main()
