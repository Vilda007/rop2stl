#!/usr/bin/env python3
"""Registrační index ŘOPíků: data/ropiky-net-objekty-clean.json → web/data/ropiky-index.json.

- řádky: [id, typ, odolnost, sled, sbor, usek, prostor, nm, stav38, stav_dnes, rodina]
- řazeno dle (sbor, úsek, sled) — sled číslo dle přirozeného řazení
- model map: rodina → 3D karta (A→a-180 apod.) — modelů není 1000+, jen typy!
Idempotentní; vypíše součty.
"""
import json
import os
import re

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(REPO, 'data', 'ropiky-net-objekty-clean.json')
OUT = os.path.join(REPO, 'web', 'data', 'ropiky-index.json')

MODEL_MAP = {
    'A': 'a-180', 'B': 'lo37-b', 'C': 'lo37-c', 'D': 'lo37-d', 'E': 'lo37-e',
    'vz. 36': 'lo-vz-36',
}
MODEL_FALLBACK = 'lo37-atypy'
SBOR_ORDER = ['I.', 'II.', 'III.', 'IV.', 'V.', 'VI.', 'VII.', 'VIII.', 'ZVV']


def sled_key(s):
    m = re.match(r'^(\d+)', (s or '').strip())
    rest = (s or '').strip()
    if m:
        return (0, int(m.group(1)), rest.lower())
    return (1, 0, rest.lower())


def main():
    d = json.load(open(SRC, encoding='utf-8'))
    gps_path = os.path.join(REPO, 'data', 'ropiky-gps.json')
    gps = {}
    if os.path.isfile(gps_path):
        gps = json.load(open(gps_path, encoding='utf-8'))
    rows = []
    fam_counts = {}
    type_fam = {}
    for v in d.values():
        fam = v.get('typ_rodina', '') or '?'
        fam_counts[fam] = fam_counts.get(fam, 0) + 1
        t = v.get('typ', '') or '?'
        if t not in type_fam:
            type_fam[t] = fam
        rows.append([
            int(v.get('id', 0)),
            t,
            v.get('odolnost', '') or '',
            (v.get('sled_cislo', '') or '').strip(),
            v.get('sbor_nazev', '') or '',
            v.get('usek_nazev', '') or '',
            v.get('usek_prostor', '') or '',
            v.get('nm_vyska', '') or '',
            v.get('stav_1938', '') or '',
            v.get('stav_dnes', '') or '',
            fam,
            gps.get(str(v.get('id', 0)), '') if 'gps' in str(v.get('id', 0)) else gps.get(str(v['id']), ''),
        ])
    sbor_rank = {n: i for i, n in enumerate(SBOR_ORDER)}

    def row_key(r):
        return (sbor_rank.get(r[4], 50), r[5].lower(), sled_key(r[3]), r[0])

    rows.sort(key=row_key)
    out = {
        'schemaVersion': 1,
        'updated': '2026-12-17',
        'zdroj': 'https://www.ropiky.net/',
        'zdroj_nazev': 'ropiky.net — databáze ŘOPíků',
        'total': len(rows),
        'rodiny': dict(sorted(fam_counts.items(), key=lambda kv: -kv[1])),
        'type_fam': dict(sorted(type_fam.items())),
        'model_map': MODEL_MAP,
        'model_fallback': MODEL_FALLBACK,
        'rows': rows,
    }
    with open(OUT, 'w', encoding='utf-8') as fp:
        json.dump(out, fp, ensure_ascii=False, separators=(',', ':'))
        fp.write('\n')
    print(f'OK: {len(rows)} řádků → {os.path.basename(OUT)} ({os.path.getsize(OUT)} B)')
    print('rodiny:', dict(sorted(fam_counts.items(), key=lambda kv: -kv[1])))
    print('model_map:', MODEL_MAP, '→', MODEL_FALLBACK)


if __name__ == '__main__':
    main()
