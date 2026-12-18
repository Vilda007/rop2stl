#!/usr/bin/env python3
"""TO opevneni.cz (957 záznamů) → webové karty (ÚŽ-6 styl) + nomenklatura.

ID = `to-<opevneni.cz id>` (stabilní, provenienční — odkazuje na zdrojové DB).
Objekty, které už mají 3D kartu (K-S 14, T-S 20, MJ-S 13a, StM-S 33, N-S 82,
schrana tvrze Stachelberg apod.), se NEVYTVÁŘÍ (existující karty jsou kanonické).
Status 'docs'; region cs-1935-1938; kategorie 'to'.
"""
import json
import os
import re

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DB = os.path.join(REPO, 'data', 'opevneni-cz-to-clean.json')
CATALOG = os.path.join(REPO, 'web', 'data', 'catalog.json')
OBJDIR = os.path.join(REPO, 'web', 'data', 'objects')

SKIP_NAMES = {'K-S 14', 'T-S 20', 'MJ-S 13a', 'StM-S 33', 'N-S 82'}


def norm(s):
    return re.sub(r'\s+', '', s or '').upper()


def main():
    db = json.load(open(DB, encoding='utf-8'))
    cat = json.load(open(CATALOG, encoding='utf-8'))
    exist_ids = {o['id'] for o in cat['objects']}
    os.makedirs(OBJDIR, exist_ok=True)
    made = skipped = 0
    for k, v in db.items():
        jmeno = v.get('jmeno', '')
        if not (jmeno or '').strip():
            continue  # navigační uzel úseku (bez jména) — není objekt
        if norm(jmeno) in {norm(n) for n in SKIP_NAMES}:
            skipped += 1
            continue
        cid = 'to-' + str(v.get('id', k))
        if cid in exist_ids:
            skipped += 1
            continue
        title = f'{jmeno} — {v.get("typ", "objekt TO")}'
        subtitle = f'{v.get("usek_label") or v.get("sek") or ""} · {v.get("pod_sek","")}'.strip(' ·')
        if not subtitle:
            subtitle = 'ČS těžké opevnění (TO) 1935–1938'
        desc = (f'{v.get("typ","Objekt")} {jmeno} v úseku {v.get("sek","?")}'
                + (f', podúsek {v.get("pod_sek")}' if v.get('pod_sek') else '')
                + (f', stav „{v.get("stav")}“' if v.get('stav') else '')
                + f'. Záznam z E-databáze opevneni.cz (ID {v.get("id")}); 3D generátor se připravuje.')
        vykresy = v.get('vykresy') or []
        specs = []
        for src, lbl in (('sek', 'Úsek'), ('pod_sek', 'Podúsek'), ('typ', 'Typ'),
                         ('odolnost', 'Odolnost'), ('stav', 'Stav'), ('napojen_na', 'Napojeno na'),
                         ('tvrz', 'Tvrz'), ('gps_wpt', 'GPS bod')):
            if v.get(src):
                specs.append({'k': lbl, 'v': str(v[src])})
        if vykresy:
            specs.append({'k': 'Výkresy (opevneni.cz ID)', 'v': ', '.join(str(x.get('id')) for x in vykresy[:6])
                          + (' …' if len(vykresy) > 6 else '')})
        links = [{'label': 'opevneni.cz — E-databáze TO (vyhledat „' + jmeno + '“)',
                  'url': 'https://www.opevneni.cz/', 'desc': 'záznam ID ' + str(v.get('id'))}]
        for x in vykresy[:3]:
            links.append({'label': 'Výkres: ' + str(x.get('nazev', '?')), 'url': 'https://www.opevneni.cz/asp/vykres.asp?id=' + str(x.get('id')),
                          'desc': 'Zoomify viewer opevneni.cz, výkres ID ' + str(x.get('id'))})
        obj = {'id': cid, 'category': 'to', 'engine': None, 'status': 'docs', 'title': title,
               'subtitle': subtitle, 'desc': desc, 'tags': ['TO', v.get('odolnost', ''), v.get('pod_sek', '')],
               'specs': specs, 'links': links}
        with open(os.path.join(OBJDIR, cid + '.json'), 'w', encoding='utf-8') as fp:
            json.dump(obj, fp, ensure_ascii=False, indent=1)
            fp.write('\n')
        entry = {'id': cid, 'region': 'cs-1935-1938', 'category': 'to', 'badge': '',
                 'title': title, 'subtitle': subtitle,
                 'desc': f'{v.get("typ","")} · {v.get("sek","")}' + (f' · {v.get("pod_sek")}' if v.get('pod_sek') else ''),
                 'status': 'docs', 'engine': None,
                 'meta': [(lbl + ': ' + str(v[src]))[:90] for src, lbl in (('sek', 'Úsek'), ('typ', 'Typ'), ('odolnost', 'Odolnost')) if v.get(src)],
                 'links': []}
        cat['objects'].append(entry)
        made += 1
    cat['updated'] = '2026-12-17'
    with open(CATALOG, 'w', encoding='utf-8') as fp:
        json.dump(cat, fp, ensure_ascii=False, indent=2)
        fp.write('\n')
    print(f'OK: {made} karet (skip {skipped}); catalog {len(cat["objects"])} objektů')


if __name__ == '__main__':
    main()
