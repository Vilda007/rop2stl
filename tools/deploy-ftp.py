#!/usr/bin/env python3
"""
deploy-ftp.py — bezpečný FTP deploy web/ do klepeto.kuzelovi.cz/rop.

Zásady (lekce z rop-katalog skill, 26.10.2025 a 6.12.2026):
  - vždy NEJDŘÍV backup (MDTM → RETR lokálně), pak STOR, poté SIZE aserce
  - hesla/FTP údaje se čtou z lokálního credentials store, nikdy se nezapisují
    do repa ani do logu
  - --dry-run only vypíše, co by se nahrálo

Použití:
  python3 tools/deploy-ftp.py --dry-run
  python3 tools/deploy-ftp.py

Konfigurace (env přepíše defaulty):
  ROP_CREDENTIALS  = ~/.openclaw/credentials/don/ftp.env  (klíče FTP_HOST/FTP_USER/FTP_PASS/FTP_PORT)
  ROP_REMOTEDIR    = rop
  ROP_LOCALDIR     = ~/.openclaw/workspace/web/klepeto/rop   (mirror)
  ROP_BACKUPDIR    = ~/.openclaw/workspace/backups (podadresář rop-ftp-<datum>)
  ROP_FILES        = čárkami oddělené seznam souborů (default dle A-180)
"""
import ftplib
import os
import sys
from datetime import datetime

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def env(name, default):
    return os.environ.get(name) or default

CREDS = os.path.expanduser(env('ROP_CREDENTIALS', '~/.openclaw/credentials/don/ftp.env'))
REMOTE = env('ROP_REMOTEDIR', 'rop')
LOCALDIR = os.path.expanduser(
    env('ROP_LOCALDIR', '~/.openclaw/workspace/web/klepeto/rop'))
BACKUPROOT = os.path.expanduser(env('ROP_BACKUPDIR', '~/.openclaw/workspace/backups'))
FILES = [f for f in env(
    'ROP_FILES',
    'objekt.php,preview-a180.html,meshes-a180.js,korpus-a180-1_87.stl,'
    'strecha-a180-1_87.stl,ropik-a.scad').split(',') if f]
DRY = '--dry-run' in sys.argv

def creds(path):
    c = {}
    for line in open(path, encoding='utf-8'):
        line = line.strip()
        if '=' in line and not line.startswith('#'):
            k, v = line.split('=', 1)
            c[k.strip()] = v.strip()
    return c

def main():
    bak = os.path.join(BACKUPROOT, 'rop-ftp-' + datetime.now().strftime('%Y%m%d-%H%M'))
    if not DRY:
        os.makedirs(bak, exist_ok=True)
    c = creds(CREDS)
    ftp = ftplib.FTP()
    ftp.connect(c['FTP_HOST'], int(c.get('FTP_PORT', 21)), timeout=40)
    ftp.login(c['FTP_USER'], c['FTP_PASS'])
    ftp.cwd(REMOTE)
    ok = True
    for f in FILES:
        src = os.path.join(LOCALDIR, f)
        if not os.path.isfile(src):
            print(f"  ✗ {f}: chybí v mirroru ({src})"); ok = False; continue
        n = os.path.getsize(src)
        if DRY:
            print(f"  [dry] {f}: {n} B → /{REMOTE}/{f}")
            continue
        try:
            mdtm = ftp.sendcmd('MDTM ' + f)
        except Exception:
            mdtm = 'nový-soubor'
        bakf = os.path.join(bak, f)
        try:
            with open(bakf, 'wb') as fp:
                ftp.retrbinary('RETR ' + f, fp.write)
            bakinfo = f"bak ✓ ({os.path.getsize(bakf)} B)"
        except ftplib.error_perm as e:
            bakinfo = 'bak ✗ ' + str(e)
        with open(src, 'rb') as fp:
            ftp.storbinary('STOR ' + f, fp)
        sz = ftp.size(f)
        good = (sz == n)
        ok &= good
        print(f"  {f}: mdtm={mdtm} | {bakinfo} | STOR {n} vs server {sz} "
              f"{'OK' if good else 'FAIL'}")
    ftp.quit()
    if DRY:
        print('DRY-RUN hotovo (nic se nenahrálo).')
    else:
        print('DEPLOY ' + ('OK' if ok else 'S CHYBOU'))
        sys.exit(0 if ok else 1)

if __name__ == '__main__':
    main()
