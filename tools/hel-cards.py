#!/usr/bin/env python3
"""Hel: data/hel-opevneni.json → webové karty (catalog.json + data/objects/hel-*.json).

Vzor karty = ÚŽ-6 (cs-uz6): engine null → informační karta; data/objects/{id}.json
nese title/subtitle/desc/tags/specs/links (app-object je vykreslí; 3D sekce vypíše
"se připravuje"). Status 'docs' = nový label (Dokumentováno — 3D v přípravě).

Nomenklatura (viz _meta.nomenklatura v DB): lokalita – éra – pořadové číslo – slug:
  hel-h01 .. hel-h11  = Hel · HISTORICKÉ (polské 1920–1939)
  hel-n01 .. hel-n09  = Hel · NĚMECKÉ (1939–1945)
  hel-v01 .. hel-v04  = Hel · POVOJENNÉ (1945–2001)
Region: pl-hel (Półwysep Helski). Krajiny/typy zůstávají v tagách.

Idempotentní: opakovaný běh aktualizuje (cards vždy přepíše, catalog upsert dle id).
"""
import json
import os
import urllib.parse

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DB = os.path.join(REPO, 'data', 'hel-opevneni.json')
CATALOG = os.path.join(REPO, 'web', 'data', 'catalog.json')
OBJDIR = os.path.join(REPO, 'web', 'data', 'objects')

REGION = {"id": "pl-hel", "name": "Półwysep Helski — Hel (PL)", "flag": "🇵🇱"}

# key → (id, era_label, badge, category_id, [explicit title override / None])
MAP = [
    ('hel|baterie-laskowskiego',      'hel-h01-baterie-laskowskiego',  'Polské meziválečné · 1933–1939', '🇵🇱', 'bat-nadbrezne', None),
    ('hel|schron-sokol',              'hel-h02-schron-sokol',          'Polské meziválečné · 1939 (RU Hel — Ośrodek Jastarnia)', '🇵🇱', 'bunkry-stanoviska', 'Ośrodek Oporu Jastarnia — těžký schron „Sokół“'),
    ('hel|schron-sabala',             'hel-h03-schron-sabala',         'Polské meziválečné · 1939 (RU Hel — Ośrodek Jastarnia)', '🇵🇱', 'bunkry-stanoviska', 'Ośrodek Oporu Jastarnia — těžký schron „Sabała“ (velitelský)'),
    ('hel|schron-saragossa',          'hel-h04-schron-saragossa',      'Polské meziválečné · 1939 (RU Hel — Ośrodek Jastarnia)', '🇵🇱', 'bunkry-stanoviska', 'Ośrodek Oporu Jastarnia — těžký schron „Saragossa“'),
    ('hel|schron-sep',                'hel-h05-schron-sep',            'Polské meziválečné · 1939 (RU Hel — Ośrodek Jastarnia)', '🇵🇱', 'bunkry-stanoviska', 'Ośrodek Oporu Jastarnia — těžký schron „Sęp“ (u moře)'),
    ('hel|jastarnia-lehke-a-ohraničen', 'hel-h06-jastarnia-polni-pozice', 'Polské meziválečné · 1939 (zadní pozice)', '🇵🇱', 'bunkry-stanoviska', None),
    ('hel|baterie-duńska-32',         'hel-h07-baterie-dunska-32',     'Polské meziválečné · 1931–1939', '🇵🇱', 'bat-nadbrezne', None),
    ('hel|baterie-grecka',            'hel-h08-baterie-grecka',        'Polské meziválečné · 1931–1939', '🇵🇱', 'bat-nadbrezne', None),
    ('hel|baterie-plot-212223',       'hel-h09-baterie-plot-21-22-23', 'Polské meziválečné · 1933–1939', '🇵🇱', 'bat-nadbrezne', None),
    ('hel|port-infra',                'hel-h10-port-wojenny-infra',    'Polské meziválečné · 1931–1939 (RU Hel)', '🇵🇱', 'podpurne-infra', None),
    ('hel|torpedownia',               'hel-h11-torpedownie',           'Německá okupace · zkoušení torpéd', '🇵🇱', 'podpurne-infra', None),
    ('hel|batterie-schleswig-holstein', 'hel-n01-batterie-schleswig-holstein', 'Kriegsmarine · 1940–1942 (přehled)', '🇩🇪', 'bat-nadbrezne', None),
    ('hel|schleswig-holstein-b2-bruno', 'hel-n02-stanovisko-b2-bruno',   'Kriegsmarine · 1941 (MOW)', '🇩🇪', 'bunkry-stanoviska', None),
    ('hel|schleswig-holstein-b1-anton', 'hel-n03-stanovisko-b1-anton',   'Kriegsmarine · 1941 (Mus. Helu)', '🇩🇪', 'bunkry-stanoviska', None),
    ('hel|schleswig-holstein-b3-caesar', 'hel-n04-stanovisko-b3-caesar', 'Kriegsmarine · 1941 (MOW)', '🇩🇪', 'bunkry-stanoviska', None),
    ('hel|wko-mysia',                 'hel-n05-wieza-kierowania-ogniem', 'Kriegsmarine · 1941 (MOW)', '🇩🇪', 'podpurne-infra', None),
    ('hel|s-holstein-munice',         'hel-n06-magazyny-amunicyjne',   'Kriegsmarine · 1941 (Muz. koleje)', '🇩🇪', 'podpurne-infra', None),
    ('hel|flak-kriegsmarine',         'hel-n07-flak-105-c32',          'Kriegsmarine · 1940–1945', '🇩🇪', 'bat-nadbrezne', None),
    ('hel|radar-wurzburg',            'hel-n08-radar-wurzburg-riese',  'Kriegsmarine · okupace', '🇩🇪', 'podpurne-infra', None),
    ('hel|festung-hela-1945',         'hel-n09-festung-hela-1945',     'Kriegsmarine · 1945', '🇩🇪', 'podpurne-infra', None),
    ('hel|27bas',                     'hel-v01-27-bas-s1-s4',          'Polské povojenné · 1953–1977', '🇵🇱', 'moderni-systemy', None),
    ('hel|13bas',                     'hel-v02-13-bas',                'Polské povojenné · do 1974', '🇵🇱', 'bat-nadbrezne', None),
    ('hel|bru-2',                     'hel-v03-bru-2-hel',             'Polské povojenné · 1953–1956', '🇵🇱', 'moderni-systemy', None),
    ('hel|sam-2264',                  'hel-v04-sam-22-64',             'Polské povojenné · 1963–2001 (WOPK)', '🇵🇱', 'moderni-systemy', None),
]

NEW_CATS = [
    {"id": "bat-nadbrezne", "name": "Baterie nadbrzeżné (cizí)"},
    {"id": "bunkry-stanoviska", "name": "Bunkry a bojová stanoviště (cizí)"},
    {"id": "podpurne-infra", "name": "Velitelské stanoviště, skladu, infra (cizí)"},
    {"id": "moderni-systemy", "name": "Moderní systémy 1945+ (cizí)"},
]

FLAG_FOR_DB = {'🇵🇱': 'pl', '🇩🇪': 'de'}


def flatten_rozmery(rm, out):
    if not isinstance(rm, dict):
        return
    for k, v in rm.items():
        if k == 'zdroj_poznamka':
            continue
        if isinstance(v, dict):
            flatten_rozmery(v, out)
        else:
            out.append({'k': k.replace('_', ' ').capitalize(), 'v': str(v)})


def specs_for(item):
    out = []
    if item.get('lokalita'):
        out.append({'k': 'Lokalita', 'v': item['lokalita']})
    if item.get('obdobi'):
        out.append({'k': 'Období (stavba/vývoj)', 'v': item['obdobi']})
    if item.get('vyzbroj'):
        out.append({'k': 'Výzbroj', 'v': item['vyzbroj']})
    if item.get('osada'):
        out.append({'k': 'Osádka/velitelství', 'v': item['osada']})
    flatten_rozmery(item.get('rozmery'), out)
    if item.get('pouziti'):
        out.append({'k': 'Použití', 'v': item['pouziti']})
    if item.get('stav'):
        out.append({'k': 'Stav dnes', 'v': item['stav']})
    return out


def main():
    db = json.load(open(DB, encoding='utf-8'))
    items = {i['key']: i for i in db['items']}
    cat = json.load(open(CATALOG, encoding='utf-8'))

    # 1) region + kategorie (upsert)
    if not any(r['id'] == REGION['id'] for r in cat['regions']):
        cat['regions'].append(REGION)
    for c in NEW_CATS:
        if not any(x['id'] == c['id'] for x in cat['categories']):
            cat['categories'].append(c)

    nomenklatura = {
        "zapis": "<lokalita>-<éra><nn>-<slug>; éra: H=polské 1920–39, N=německé 1939–45, V=povojenné 1945+; nn=dvouciferné pořadí v rámci éry; lokalita dle místa (hel=Helská kosa) — do budoucna např. gd-g01, ww-n01 (Westwall), mg-n01 (Maginot)",
        "regiony": "geografie (pl-hel; stávající cs-1935-1938/cs-povalecne/zahranicni zůstávají)",
        "kategorie": "typ objektu: bat-nadbrezne / bunkry-stanoviska / podpurne-infra / moderni-systemy (pouze cizí objekty; české zůstávají ve stávajících)",
        "statusy": "docs = Dokumentováno — 3D v přípravě (new), planned/soon/data/ready beze změny",
    }
    db.setdefault('_meta', {})['nomenklatura'] = nomenklatura

    cards = []
    os.makedirs(OBJDIR, exist_ok=True)
    ok = 0
    for key, cid, subtitle, badge, category, title_override in MAP:
        it = items.get(key)
        if not it:
            print('MISS', key)
            continue
        title = title_override or it['objekt']
        desc_core = ' '.join(it.get('popis', [])[:6])
        pouziti = it.get('pouziti', '')
        desc = f'{pouziti} {desc_core}'.strip()
        if len(desc) > 700:
            desc = desc[:697].rsplit(' ', 1)[0] + '…'
        tags = [FLAG_FOR_DB[badge]]
        arm = it.get('vizbroj') or it.get('vyzbroj')
        if arm:
            tags.append(str(arm)[:60])
        tags.append(str(it.get('typ', category))[:60])
        obj = {
            'id': cid,
            'category': category,
            'engine': None,
            'status': 'docs',
            'title': title,
            'subtitle': subtitle + ' · ' + (it.get('typ', '') or ''),
            'desc': desc,
            'tags': tags[:5],
            'specs': specs_for(it),
            'links': [{'label': s.get('nazev', s.get('url', '')), 'url': s.get('url', ''),
                       'desc': urllib.parse.urlparse(s.get('url', '')).netloc} for s in it.get('sources', [])],
        }
        with open(os.path.join(OBJDIR, cid + '.json'), 'w', encoding='utf-8') as fp:
            json.dump(obj, fp, ensure_ascii=False, indent=1)
            fp.write('\n')
        catalog_desc = (it.get('pouziti') or desc)[:230]
        if len((it.get('pouziti') or desc)) > 230:
            catalog_desc = catalog_desc.rsplit(' ', 1)[0] + '…'
        entry = {
            'id': cid,
            'region': REGION['id'],
            'category': category,
            'badge': badge,
            'title': title,
            'subtitle': subtitle,
            'desc': catalog_desc,
            'status': 'docs',
            'engine': None,
            'meta': [(str(s['k']) + ': ' + str(s['v']))[:90] for s in specs_for(it)[:3]],
            'links': [],
        }
        # upsert do catalog.objects
        idx = next((n for n, o in enumerate(cat['objects']) if o.get('id') == cid), None)
        if idx is None:
            cat['objects'].append(entry)
        else:
            cat['objects'][idx] = entry
        it['card_id'] = cid
        it['karta'] = 'web/data/objects/' + cid + '.json'
        cards.append(cid)
        ok += 1

    cat['updated'] = '2026-12-17'
    with open(CATALOG, 'w', encoding='utf-8') as fp:
        json.dump(cat, fp, ensure_ascii=False, indent=2)
        fp.write('\n')
    db['_meta']['aktualizace_20261217'] = 'první plný import: 24 objektů + 24 referencí fotek/nákresů (tools/hel-fetch.py stahuje do gitignored data/hel/); 24 webových karet (tools/hel-cards.py, status docs, ÚŽ-6 styl)'
    db['_meta']['karty'] = len(cards)
    with open(DB, 'w', encoding='utf-8') as fp:
        json.dump(db, fp, ensure_ascii=False, indent=1)
        fp.write('\n')
    print(f'OK: {ok} karet → web/data/objects/hel-*.json + catalog.json ({len(cat["objects"])} objektů celkem)')


if __name__ == '__main__':
    main()
