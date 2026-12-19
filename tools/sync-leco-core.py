#!/usr/bin/env python3
"""
sync-leco-core.py — Synchronizace sdíleného jádra `leco-core` do `web/js/leco-core/`.

Použití:
  py -3.12 tools/sync-leco-core.py --check          # Ověří shodu s ../leco-core/src
  py -3.12 tools/sync-leco-core.py --pull           # Stáhne ../leco-core/src -> web/js/leco-core/
  py -3.12 tools/sync-leco-core.py --push           # Propíše web/js/leco-core/ -> ../leco-core/src
  LECO_CORE_DIR=/path/to/leco-core py -3.12 tools/sync-leco-core.py --pull
"""
import filecmp
import os
import shutil
import sys

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEST = os.path.join(BASE, 'web', 'js', 'leco-core')
SRC_ROOT = os.environ.get('LECO_CORE_DIR') or os.path.join(os.path.dirname(BASE), 'leco-core')
SRC = os.path.join(SRC_ROOT, 'src')

CORE_FILES = [
    'polygon-ops.js',
    'font-arial-black.js',
    'bottom-stamp.js',
    'cone-logo.js',
    'stl-exporter.js',
    'csg-manifold.js',
    'legalize-core.js',
    'legalize-slice-core.js',
]


def main():
    mode = sys.argv[1] if len(sys.argv) > 1 else '--check'
    if mode not in ('--check', '--pull', '--push'):
        print('Použití: sync-leco-core.py [--check | --pull | --push]')
        sys.exit(2)

    if not os.path.isdir(SRC):
        print(f'CHYBA: Zdrojový adresář leco-core nenalezen: {SRC}')
        print('Nastavte LECO_CORE_DIR nebo naklonujte https://github.com/Vilda007/leco-core vedle tohoto repa.')
        sys.exit(1)

    if mode == '--check':
        diffs = []
        for fn in CORE_FILES:
            a = os.path.join(SRC, fn)
            b = os.path.join(DEST, fn)
            if not os.path.isfile(a) or not os.path.isfile(b) or not filecmp.cmp(a, b, shallow=False):
                diffs.append(fn)
        if diffs:
            print('ROZDÍL oproti leco-core/src:', ', '.join(diffs))
            sys.exit(1)
        print(f'OK: všech {len(CORE_FILES)} souborů v web/js/leco-core/ je shodných s {SRC}')
        return

    src_dir, dst_dir = (SRC, DEST) if mode == '--pull' else (DEST, SRC)
    os.makedirs(dst_dir, exist_ok=True)
    for fn in CORE_FILES:
        shutil.copy2(os.path.join(src_dir, fn), os.path.join(dst_dir, fn))
        print(f'  copied {fn}')
    print(f'Hotovo ({mode}): {src_dir} -> {dst_dir}')


if __name__ == '__main__':
    main()
