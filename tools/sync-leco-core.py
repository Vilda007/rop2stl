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
import json
import os
import re
import shutil
import subprocess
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


VERSION_FILE = os.path.join(DEST, 'VERSION.json')
LECO_CORE_REPO_URL = 'https://github.com/Vilda007/leco-core'


def read_leco_core_git_version(repo_dir):
    def _git(args):
        try:
            r = subprocess.run(['git'] + args, cwd=repo_dir, capture_output=True, text=True, timeout=10)
            if r.returncode == 0:
                return r.stdout.strip()
        except Exception:
            pass
        return ''

    desc = _git(['describe', '--tags', '--long', '--always'])
    full_sha = _git(['rev-parse', 'HEAD'])
    short_sha = _git(['rev-parse', '--short', 'HEAD']) or 'unknown'
    tag = ''
    ahead = 0
    m = re.match(r'^(.+)-(\d+)-g([0-9a-f]+)$', desc)
    if m:
        tag = m.group(1)
        ahead = int(m.group(2))
        short_sha = m.group(3)
    elif desc and desc != short_sha:
        tag = desc
    return {
        'repo': LECO_CORE_REPO_URL,
        'release': tag or 'dev',
        'ahead': ahead,
        'commit': full_sha,
        'shortCommit': short_sha,
    }


def write_version_file(repo_dir):
    meta = read_leco_core_git_version(repo_dir)
    with open(VERSION_FILE, 'w', encoding='utf-8', newline='\n') as fp:
        json.dump(meta, fp, indent=2, ensure_ascii=False)
        fp.write('\n')
    rel = f"{meta['release']}+{meta['ahead']}" if meta['ahead'] > 0 else meta['release']
    print(f"  updated VERSION.json ({rel} @ {meta['shortCommit']})")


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
    if mode == '--pull':
        write_version_file(SRC_ROOT)
    print(f'Hotovo ({mode}): {src_dir} -> {dst_dir}')


if __name__ == '__main__':
    main()
