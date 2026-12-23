#!/usr/bin/env python3
"""migrate-card-ids.py — jednotná nomenklatura ID karet + sloučení duplicit (Vilda 23.12.2026).

Pravidlo nomenklatury (viz SKILL.md §Nomenklatura karet):
  * TO objekt  → `to-<slug označení>`      např. T-S 28 → `to-t-s-28`, MJ-S 13a → `to-mj-s-13a`,
                                             T-St-S 79 → `to-t-st-s-79`, R-S 90/I → `to-r-s-90-i`
  * LO typ     → `lo-vz-37-<typ>`          např. A → `lo-vz-37-a`, A-120 → `lo-vz-37-a-120`, B → `lo-vz-37-b`
  * LO atyp    → `lo-<slug označení>`      např. H-40/16/A-120 → `lo-h-40-16-a-120`
  * Obecné typové karty (to-pechotni-srub, to-tvrze-zvony, lo-vz-36) zůstávají.
  * Nejednoznačná generická označení (S 1, DS, OP-S …) dostanou příponu lokality z podtitulu.

Duplicity (dvě karty pro jeden fyzický objekt) se slučují do jedné: 3D (engine) karta je základ,
z druhé karty se doplní chybějící specs / tags / links / meta. Všechna stará ID se zapíší do
`web/data/id-aliases.json` (klient) a `web/data/id-aliases.php` (PHP 4.3.8 301 redirect v objekt.php),
takže staré odkazy (sitemap, Google, chyby.php, statistiky) dál fungují.

Skript je idempotentní: ID, která už nomenklatuře odpovídají, nemění; existující aliasy zachová.
"""
import json
import os
import re
import sys
import unicodedata

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CAT = os.path.join(REPO, 'web', 'data', 'catalog.json')
OBJDIR = os.path.join(REPO, 'web', 'data', 'objects')
TOIDX = os.path.join(REPO, 'web', 'data', 'to-index.json')
ALIAS_JSON = os.path.join(REPO, 'web', 'data', 'id-aliases.json')
ALIAS_PHP = os.path.join(REPO, 'web', 'data', 'id-aliases.php')

# Pevná mapa LO / atypy / variantních karet A (nejsou odvoditelné z titulku)
FIXED = {
    'a-180': 'lo-vz-37-a',
    'a-120': 'lo-vz-37-a-120', 'a-140': 'lo-vz-37-a-140', 'a-160': 'lo-vz-37-a-160',
    'a-200': 'lo-vz-37-a-200', 'a-220': 'lo-vz-37-a-220',
    'lo37-b': 'lo-vz-37-b', 'lo37-c': 'lo-vz-37-c', 'lo37-d': 'lo-vz-37-d', 'lo37-e': 'lo-vz-37-e',
    'lo37-atypy': 'lo-vz-37-atypy',
    'h-40-a120': 'lo-h-40-16-a-120',
    'h-40-a120-pao': 'lo-h-40-16-a-120-pao',
    '5-1242-a160x': 'lo-5-1242-a-160-x',
    'brno-1-31': 'lo-brno-1-31',
}
KEEP = {'to-pechotni-srub', 'to-tvrze-zvony', 'lo-vz-36'}
# Historické aliasy, které už objekt.php/app-object.js znaly
LEGACY = {'lo37-a': 'lo-vz-37-a', 'a-variants': 'lo-vz-37-a'}

# Duplicitní dvojice: (ponechat, sloučit-a-zrušit). Kanonické ID = z ponechané (3D) karty.
DUPLICATES = [
    ('to-ts-28', 'to-482'),   # T-S 28 „Nad pramenem“ (dvě 3D karty)
    ('to-ts-27', 'to-481'),   # T-S 27 „Nad vesnicí“ (dvě 3D karty)
    ('to-ks-15', 'to-266'),   # K-S 15 „U Lípy“ (3D + registrová)
    ('to-ts-71', 'to-529'),   # T-S 71 = T-St-S 71 (tvrz Stachelberg)
    ('to-ts-72', 'to-530'),   # T-S 72 „Chlum“ = T-St-S 72
    ('to-ts-73', 'to-531'),   # T-S 73 „Polom“ = T-St-S 73
    ('to-ts-75', 'to-533'),   # T-S 75 věž RO = T-St-S 75
    ('to-ts-76a', 'to-535'),  # T-S 76a pozorovatelna Baba = T-St-S 76a
    ('to-ts-77', 'to-536'),   # T-S 77 dělostřelecký srub = T-St-S 77
]


def slug(s):
    s = unicodedata.normalize('NFKD', s or '').encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', '-', s).strip('-')


def designation(o):
    """Označení objektu = část titulku před ' — ' (bez prefixu 'TO — ') / před ' („…“ / (…)."""
    t = (o.get('title') or '').strip()
    t = re.sub(r'^TO\s+—\s+', '', t)
    d = t.split(' — ')[0]
    d = re.split(r'\s+[„(]', d)[0]
    return d.strip()


def locality(o):
    sub = o.get('subtitle') or ''
    parts = [p.strip() for p in sub.split('·') if p.strip()]
    return parts[-1] if parts else ''


def load_json(p):
    with open(p, encoding='utf-8') as fp:
        return json.load(fp)


def dump_json(p, data, indent=2):
    with open(p, 'w', encoding='utf-8', newline='\n') as fp:
        json.dump(data, fp, ensure_ascii=False, indent=indent)
        fp.write('\n')


def merge_card(keep, drop):
    """Doplní do keep (dict karty) chybějící specs/tags/links/meta z drop."""
    def uniq_list(a, b, key):
        seen = {key(x) for x in a}
        for x in b:
            if key(x) not in seen:
                a.append(x)
                seen.add(key(x))
        return a
    if isinstance(drop.get('specs'), list):
        keep.setdefault('specs', [])
        uniq_list(keep['specs'], drop['specs'], lambda s: (s.get('k') or '').strip().lower())
    if isinstance(drop.get('tags'), list):
        keep.setdefault('tags', [])
        uniq_list(keep['tags'], [t for t in drop['tags'] if t], lambda t: str(t).strip().lower())
    if isinstance(drop.get('links'), list):
        keep.setdefault('links', [])
        uniq_list(keep['links'], drop['links'], lambda l: (l.get('url') or '') + '|' + (l.get('label') or ''))
    if isinstance(drop.get('meta'), list):
        keep.setdefault('meta', [])
        uniq_list(keep['meta'], drop['meta'], lambda m: str(m).split(':')[0].strip().lower())
    return keep


def main():
    cat = load_json(CAT)
    objs = cat['objects']
    by_id = {o['id']: o for o in objs}
    aliases = load_json(ALIAS_JSON).get('aliases', {}) if os.path.isfile(ALIAS_JSON) else {}

    # --- 1) sloučení duplicit (catalog + soubory karet) ---
    merged = 0
    for keep_id, drop_id in DUPLICATES:
        if drop_id not in by_id or keep_id not in by_id:
            continue
        kc, dc = by_id[keep_id], by_id[drop_id]
        merge_card(kc, dc)
        kp, dp = os.path.join(OBJDIR, keep_id + '.json'), os.path.join(OBJDIR, drop_id + '.json')
        if os.path.isfile(kp) and os.path.isfile(dp):
            kj, dj = load_json(kp), load_json(dp)
            merge_card(kj, dj)
            # registrové označení (např. T-St-S 71) ponecháme dohledatelné ve specs
            dd = designation(dj)
            kd = designation(kj)
            if dd and slug(dd) != slug(kd):
                kj.setdefault('specs', []).append({'k': 'Označení (registr TO)', 'v': dd})
                if dd not in kj.get('tags', []):
                    kj.setdefault('tags', []).append(dd)
            dump_json(kp, kj)
        if os.path.isfile(dp):
            os.remove(dp)
        objs.remove(dc)
        del by_id[drop_id]
        aliases[drop_id] = keep_id  # dočasně na staré keep id, přemapuje se níže
        merged += 1

    # --- 2) výpočet nových ID ---
    newid = {}
    for o in objs:
        oid = o['id']
        cat_ = o.get('category')
        if oid in KEEP:
            newid[oid] = oid
        elif oid in FIXED:
            newid[oid] = FIXED[oid]
        elif cat_ == 'to':
            d = designation(o)
            s = slug(d)
            newid[oid] = ('to-' + s) if s else oid
        else:
            newid[oid] = oid  # ostatní kategorie (Hel, poválečné …) beze změny
    # variantní karty A (soubory mimo catalog)
    for oid, nid in FIXED.items():
        if os.path.isfile(os.path.join(OBJDIR, oid + '.json')) and oid not in newid:
            newid[oid] = nid

    # rozlišení kolizí (různé objekty se stejným generickým označením)
    from collections import defaultdict
    groups = defaultdict(list)
    for oid, nid in newid.items():
        groups[nid].append(oid)
    taken = {nid for nid, olds in groups.items() if len(olds) == 1}
    for nid, olds in sorted(groups.items()):
        if len(olds) < 2:
            continue
        for oid in sorted(olds):
            loc = slug(locality(by_id.get(oid, {})))
            cand = nid + ('-' + loc if loc else '')
            if cand in taken or cand == nid:
                cand = nid + '-' + re.sub(r'^(to|lo)-', '', oid)
            taken.add(cand)
            newid[oid] = cand
    assert len(set(newid.values())) == len(newid), 'kolize ID po rozlišení!'

    # --- 3) přejmenování (catalog + soubory) ---
    renamed = 0
    for oid, nid in newid.items():
        if oid == nid:
            continue
        p_old, p_new = os.path.join(OBJDIR, oid + '.json'), os.path.join(OBJDIR, nid + '.json')
        if os.path.isfile(p_old):
            j = load_json(p_old)
            j['id'] = nid
            dump_json(p_new, j)
            os.remove(p_old)
        if oid in by_id:
            by_id[oid]['id'] = nid
        aliases[oid] = nid
        renamed += 1

    # --- 4) aliasy: zploštit řetězce (to-482 → to-ts-28 → to-t-s-28) ---
    aliases.update({k: v for k, v in LEGACY.items()})
    final_ids = {o['id'] for o in objs} | {newid[k] for k in newid}
    def resolve(x, depth=0):
        while x in aliases and depth < 10:
            x = aliases[x]
            depth += 1
        return x
    aliases = {k: resolve(k) for k in aliases if resolve(k) != k}
    bad = [k for k, v in aliases.items() if v not in final_ids]
    assert not bad, f'aliasy míří na neexistující karty: {bad[:5]}'

    # --- 5) to-index.json (registr TO): karta_id + příznak 3D ---
    if os.path.isfile(TOIDX):
        idx = load_json(TOIDX)
        eng = {o['id']: bool(o.get('engine')) for o in objs}
        for r in idx.get('rows', []):
            r[10] = aliases.get(r[10], r[10])
            r[11] = 1 if eng.get(r[10]) else 0
        with open(TOIDX, 'w', encoding='utf-8', newline='\n') as fp:
            json.dump(idx, fp, ensure_ascii=False, separators=(',', ':'))
            fp.write('\n')

    cat['updated'] = '2026-12-23'
    dump_json(CAT, cat)

    # --- 6) zápis aliasů (JSON pro klienta + PHP 4.3.8 pole pro redirect) ---
    aliases = dict(sorted(aliases.items()))
    dump_json(ALIAS_JSON, {
        'schemaVersion': 1,
        'note': 'Staré ID karty → kanonické ID (nomenklatura to-<označení> / lo-vz-37-<typ>). Generuje tools/migrate-card-ids.py.',
        'aliases': aliases,
    })
    with open(ALIAS_PHP, 'w', encoding='utf-8', newline='\n') as fp:
        fp.write('<?php\n// Generuje tools/migrate-card-ids.py — staré ID karty => kanonické ID (PHP 4.3.8 kompatibilní)\n')
        fp.write('$ROP_ID_ALIASES = array(\n')
        for k, v in aliases.items():
            fp.write("  '%s' => '%s',\n" % (k, v))
        fp.write(');\n?>\n')
    print(f'OK: sloučeno {merged} duplicit, přejmenováno {renamed} karet, aliasů {len(aliases)}, '
          f'catalog {len(objs)} objektů')


if __name__ == '__main__':
    sys.exit(main())
