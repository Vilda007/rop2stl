#!/usr/bin/env python3
"""
deploy-ftp.py — bezpečný rekurzivní FTP deploy web/ na produkční hosting.

Zásady:
  - vždy NEJDŘÍV backup (MDTM → RETR lokálně), pak STOR, poté SIZE aserce
  - hesla/FTP údaje se čtou z env (FTP_HOST, FTP_USER, FTP_PASS, FTP_PORT)
    nebo z lokálního souboru .env.local (přepsatelné přes ROP_CREDENTIALS),
    nikdy se nezapisují do repozitáře ani do logu
  - automaticky vytváří podadresáře na serveru (data/, data/objects/, js/...)
  - --dry-run pouze vypíše, co by se nahrálo (bez připojení k FTP)

Použití:
  py -3.12 tools/deploy-ftp.py --dry-run
  py -3.12 tools/deploy-ftp.py

v17 (2026-12-17): cache-busting bez rancích timestampů.
  - Source soubory obsahují místo ?v=<timestamp> token ?v=LATEST;
    deploy dosadí ?v=<stamp> (= datum poslední commitu web/, ROP_STAMP override).
  - Upload pořadí: assety první, PHP/HTML napakonc (kill deploy-race issue #3).

Konfigurace (env přepíše defaulty):
  FTP_HOST, FTP_USER, FTP_PASS, FTP_PORT (default 21)
  ROP_CREDENTIALS  = <repo>/.env.local (viz .env.example)
  ROP_REMOTEDIR    = rop
  ROP_LOCALDIR     = <repo>/web
  ROP_BACKUPDIR    = <repo>/../rop-ftp-backups
"""
import ftplib
import html
import io
import json
import os
import re
import subprocess
import sys
from datetime import datetime

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def env(name, default):
    return os.environ.get(name) or default


CREDS = os.path.expanduser(env('ROP_CREDENTIALS', os.path.join(BASE, '.env.local')))
REMOTE = env('ROP_REMOTEDIR', 'rop').strip('/')
LOCALDIR = os.path.expanduser(env('ROP_LOCALDIR', os.path.join(BASE, 'web')))
BACKUPROOT = os.path.expanduser(
    env('ROP_BACKUPDIR', os.path.join(os.path.dirname(BASE), 'rop-ftp-backups'))
)
DRY = '--dry-run' in sys.argv

# Textové formáty, ve kterých se nahrazuje cache-buster ?v=LATEST -> ?v=<stamp>.
# Ve zdrojích NIKDY nejsou rucní timestampy (kvuli merge konfliktum); razítko
# dosazuje až deploy a je deterministické: poslední commit touching web/.
TEXT_EXTS = ('.php', '.js', '.html', '.css')


def deploy_stamp():
    """Deterministický cache-buster: datum posledního commitu dotýkajícího se web/.
    Vypnutelné přepisem přes env ROP_STAMP (např. reprodukce předchozího deploy)."""
    override = os.environ.get('ROP_STAMP')
    if override:
        return override
    try:
        out = subprocess.run(
            ['git', 'log', '-1', '--format=%cd', '--date=format:%Y%m%d%H%M', '--', 'web'],
            cwd=BASE, capture_output=True, text=True, timeout=10,
        ).stdout.strip()
        if len(out) == 12 and out.isdigit():
            return out
    except Exception:
        pass
    return datetime.now().strftime('%Y%m%d%H%M')


GITHUB_REPO_URL = 'https://github.com/Vilda007/rop2stl'
LECO_CORE_REPO_URL = 'https://github.com/Vilda007/leco-core'
LECO_CORE_VERSION_FILE = os.path.join(BASE, 'web', 'js', 'leco-core', 'VERSION.json')
BUILD_INFO_TOKEN = '__ROP_BUILD_INFO__'
BUILD_INFO_PLAIN_TOKEN = '__ROP_BUILD_INFO_PLAIN__'


def _leco_core_meta():
    """Načte identifikaci releasu a commitu sdíleného jádra `leco-core` z VERSION.json."""
    meta = {}
    if os.path.isfile(LECO_CORE_VERSION_FILE):
        try:
            with open(LECO_CORE_VERSION_FILE, encoding='utf-8') as fp:
                meta = json.load(fp)
        except Exception:
            meta = {}
    repo = meta.get('repo') or LECO_CORE_REPO_URL
    rel = os.environ.get('ROP_LECO_CORE_RELEASE') or meta.get('release') or ''
    ahead = int(meta.get('ahead') or 0)
    full_sha = meta.get('commit') or ''
    short_sha = meta.get('shortCommit') or (full_sha[:7] if full_sha else '')
    if not rel and not short_sha:
        return '', ''
    if rel and rel != 'dev':
        rel_plain = f'{rel}+{ahead}' if ahead > 0 else rel
        rel_html = (
            f'<a href="{html.escape(repo, True)}/releases/tag/{html.escape(rel, True)}" '
            f'target="_blank" rel="noopener">{html.escape(rel)}</a>'
            + (f'+{ahead}' if ahead > 0 else '')
        )
    else:
        rel_plain = rel or 'dev'
        rel_html = html.escape(rel_plain)
    if short_sha:
        if full_sha:
            sha_html = (
                f' (<a href="{html.escape(repo, True)}/commit/{html.escape(full_sha, True)}" '
                f'target="_blank" rel="noopener"><code>{html.escape(short_sha)}</code></a>)'
            )
        else:
            sha_html = f' (<code>{html.escape(short_sha)}</code>)'
        sha_plain = f' ({short_sha})'
    else:
        sha_html = ''
        sha_plain = ''
    plain = f'leco-core {rel_plain}{sha_plain}'
    rendered = (
        f'<a href="{html.escape(repo, True)}" target="_blank" rel="noopener">leco-core</a> '
        f'{rel_html}{sha_html}'
    )
    return plain, rendered


def _git_out(args):
    try:
        res = subprocess.run(
            ['git'] + args,
            cwd=BASE, capture_output=True, text=True, timeout=10,
        )
        if res.returncode == 0:
            return res.stdout.strip()
    except Exception:
        pass
    return ''


def build_info_meta(stamp):
    """Sestaví identifikaci nasazeného releasu, buildu (git commit + stamp) a data/času nasazení."""
    desc = _git_out(['describe', '--tags', '--long', '--always'])
    short_sha = _git_out(['rev-parse', '--short', 'HEAD']) or 'unknown'
    full_sha = _git_out(['rev-parse', 'HEAD'])
    dirty = bool(_git_out(['status', '--porcelain']))

    tag = ''
    ahead = 0
    m = re.match(r'^(.+)-(\d+)-g([0-9a-f]+)$', desc)
    if m:
        tag = m.group(1)
        ahead = int(m.group(2))
        short_sha = m.group(3)
    elif desc and desc != short_sha:
        tag = desc

    override_rel = os.environ.get('ROP_RELEASE')
    if override_rel:
        tag = override_rel
        ahead = 0

    now = datetime.now()
    deployed_at = os.environ.get('ROP_DEPLOY_TIME') or (
        f'{now.day}. {now.month}. {now.year} {now:%H:%M}'
    )
    dirty_suffix = '-dirty' if dirty else ''

    if tag:
        rel_plain = f'{tag}+{ahead}' if ahead > 0 else tag
        rel_html = (
            f'<a href="{GITHUB_REPO_URL}/releases/tag/{html.escape(tag, True)}" '
            f'target="_blank" rel="noopener">{html.escape(tag)}</a>'
            + (f'+{ahead}' if ahead > 0 else '')
        )
    else:
        rel_plain = 'dev'
        rel_html = 'dev'

    sha_label = short_sha + dirty_suffix
    if full_sha and not dirty:
        sha_html = (
            f'<a href="{GITHUB_REPO_URL}/commit/{html.escape(full_sha, True)}" '
            f'target="_blank" rel="noopener"><code>{html.escape(sha_label)}</code></a>'
        )
    else:
        sha_html = f'<code>{html.escape(sha_label)}</code>'

    leco_plain, leco_html = _leco_core_meta()
    leco_plain_seg = f' · {leco_plain}' if leco_plain else ''
    leco_html_seg = f' · {leco_html}' if leco_html else ''

    plain = f'Release {rel_plain} · build {sha_label} ({stamp}){leco_plain_seg} · nasazeno {deployed_at}'
    rendered = (
        f'Release {rel_html} · build {sha_html} ({html.escape(stamp)})'
        f'{leco_html_seg} · nasazeno {html.escape(deployed_at)}'
    )
    return plain, rendered

# Výchozí seznam souborů v16 web aplikace (bez zastaralého 580 kB meshes-a180.js z v11)
DEFAULT_WEB_FILES = [
    'index.php',
    'objekt.php',
    'statistiky.php',
    'api/stats.php',
    'preview-a180.html',
    'robots.txt',
    'sitemap.xml',
    'style.css',
    'favicon.svg',
    'favicon.ico',
    'favicon-32x32.png',
    'apple-touch-icon.png',
    'og-preview.png',
    'hero-preview.jpg',
    'podpora-qr.jpg',
    'data/catalog.json',
    'data/objects/lo-vz-37-a-120.json',
    'data/objects/lo-vz-37-a-140.json',
    'data/objects/lo-vz-37-a-160.json',
    'data/objects/lo-vz-37-a.json',
    'data/objects/lo-vz-37-a-200.json',
    'data/objects/lo-vz-37-a-220.json',
    'data/objects/lo-vz-37-b.json',
    'data/objects/lo-vz-37-c.json',
    'data/objects/lo-vz-37-d.json',
    'data/objects/lo-vz-37-e.json',
    'data/objects/lo-vz-37-atypy.json',
    'data/objects/lo-h-40-16-a-120.json',
    'data/objects/lo-h-40-16-a-120-pao.json',
    'data/objects/lo-5-1242-a-160-x.json',
    'data/objects/lo-brno-1-31.json',
    'data/objects/lo-vz-36.json',
    'data/objects/to-pechotni-srub.json',
    'data/objects/to-tvrze-zvony.json',
    'data/objects/to-k-s-14.json',
    'data/objects/to-k-s-15.json',
    'data/objects/to-t-s-70.json',
    'data/objects/to-t-s-71.json',
    'data/objects/to-t-s-20.json',
    'data/objects/to-t-s-73.json',
    'data/objects/to-t-s-72.json',
    'data/objects/to-t-s-77.json',
    'data/objects/to-t-s-75.json',
    'data/objects/to-t-s-80a.json',
    'data/objects/to-t-s-76a.json',
    'data/objects/to-t-s-80.json',
    'data/objects/to-mj-s-13a.json',
    'data/objects/to-stm-s-33.json',
    'data/objects/to-n-s-82.json',
    'data/objects/posadka-1938-strelec.json',
    'data/objects/posadka-1938-nabijec.json',
    'data/objects/posadka-1938-velitel.json',
    'data/objects/posadka-1938-pozorovatel-periskop.json',
    'data/objects/posadka-1938-ventilator.json',
    'data/objects/posadka-1938-odpocivajici.json',
    'data/objects/posadka-1938-wc.json',
    'data/objects/posadka-1938-umyvarna.json',
    'js/app-catalog.js',
    'js/app-object.js',
    'js/leco-core/polygon-ops.js',
    'js/leco-core/font-arial-black.js',
    'js/leco-core/bottom-stamp.js',
    'js/leco-core/cone-logo.js',
    'js/leco-core/stl-exporter.js',
    'js/leco-core/csg-manifold.js',
    'js/leco-core/legalize-core.js',
    'js/leco-core/legalize-slice-core.js',
    'js/leco-core/VERSION.json',
    'js/geometry/polygon-ops.js',
    'js/geometry/font-arial-black.js',
    'js/geometry/bottom-stamp.js',
    'js/geometry/cone-logo.js',
    'js/geometry/lo37-a.js',
    'js/mesh/a180-builder.js',
    'js/mesh/lo-shared.js',
    'js/mesh/mound-engine.js',
    'js/mesh/crew-library.js',
    'js/mesh/equipment-export.js',
    'js/mesh/stl-exporter.js',
    'js/mesh/legalize.js',
    'js/mesh/legalize-slice.js',
    'js/mesh/csg-manifold.js',
    'js/mesh/separate-embrasures.js',
    'js/mesh/mold.js',
    'js/mesh/pin-sockets.js',
    'js/vendor/manifold/manifold.js',
    'js/vendor/manifold/manifold.wasm',
    'js/vendor/manifold/LICENSE',
    'js/drawings/svg-a180.js',
    'js/engines/registry.js',
    'js/engines/lo37-b.js',
    'js/engines/lo37-c.js',
    'js/engines/lo37-d.js',
    'js/engines/lo37-e.js',
    'js/engines/lo37-atyp.js',
    'js/engines/lo37-atyp-extra.js',
    'js/engines/lo36.js',
    'js/engines/lo36-regional.js',
    'js/engines/to-srub.js',
    'js/engines/to-tvrz.js',
    'js/engines/to-konkretni.js',
    'js/engines/cs-posadka.js',

    # (Vilda 19.12. — deploy list zaostal za webem: ručně nasazené soubory z 17.12. chyběly,
    # nové PHP se vůbec nenahrávaly) explicitní doplnění + auto-discovery karet objektů:
    'chyby.php',
    'chyba.php',
    'navrhy.php',
    'ropiky.php',
    'registr-to.php',
    'formular-api.php',
    'js/hlaseni.js',
    'js/ropiky-registry.js',
    'js/to-registry.js',
    'js/drawings/svg-a140.js',
    'js/geometry/a140-geometry.js',
    'data/ropiky-index.json',
    'data/to-index.json',
    'data/id-aliases.json',
    'data/id-aliases.php',
]
FILES = [
    f.strip().replace('\\', '/')
    for f in env('ROP_FILES', ','.join(DEFAULT_WEB_FILES)).split(',')
    if f.strip()
]

# (Vilda 19.12.) Karty objektů auto-discovery — nové .json v data/objects se nahrají bez
# nutnosti upravovat seznam. NIKDY data/.ht-* (produkční data formulářů)!
if os.path.isdir('web/data/objects'):
    FILES = FILES + ['data/objects/' + f for f in sorted(os.listdir('web/data/objects')) if f.endswith('.json')]
FILES = list(dict.fromkeys(FILES))


def load_creds():
    if os.environ.get('FTP_HOST') and os.environ.get('FTP_USER') and os.environ.get('FTP_PASS'):
        return {
            'FTP_HOST': os.environ['FTP_HOST'],
            'FTP_USER': os.environ['FTP_USER'],
            'FTP_PASS': os.environ['FTP_PASS'],
            'FTP_PORT': os.environ.get('FTP_PORT', '21'),
        }
    if os.path.isfile(CREDS):
        c = {}
        with open(CREDS, encoding='utf-8') as fp:
            for line in fp:
                line = line.strip()
                if '=' in line and not line.startswith('#'):
                    k, v = line.split('=', 1)
                    c[k.strip()] = v.strip().strip('"').strip("'")
        return c
    return None


def ensure_remote_dirs(ftp, home_dir, base_remote, rel_dir):
    """Ensure nested remote directories exist starting from the FTP login home directory."""
    ftp.cwd(home_dir)
    full_rel = '/'.join(p for p in [base_remote, rel_dir] if p and p != '.')
    for part in full_rel.split('/'):
        if not part:
            continue
        try:
            ftp.cwd(part)
        except ftplib.error_perm:
            ftp.mkd(part)
            ftp.cwd(part)


def main():
    stamp = deploy_stamp()
    build_plain, build_html = build_info_meta(stamp)
    build_plain_attr = html.escape(build_plain, True)
    # Nahraj nejdřív assety (JS/WASM/data), PHP/HTML až AŽ NAPAKONCI — prohlížeč
    # nikdy nesmí zobrazit nové HTML s původními JS (deploy race z issue #3).
    ordered = sorted(FILES, key=lambda r: (r.endswith('.php') or r.endswith('.html'),))
    print(f'=== deploy-ftp.py (v18) | stamp ?v={stamp} | source={LOCALDIR} -> /{REMOTE}/ ===')
    print(f'=== {build_plain} ===')
    missing = False
    total_bytes = 0
    for rel in ordered:
        src = os.path.join(LOCALDIR, *rel.split('/'))
        if not os.path.isfile(src):
            print(f'  ✗ {rel}: chybí lokálně ({src})')
            missing = True
            continue
        n = os.path.getsize(src)
        total_bytes += n
        if DRY:
            print(f'  [dry] {rel:34s} {n:8d} B  ->  /{REMOTE}/{rel}')

    if missing:
        print('CHYBA: Některé soubory chybí lokálně.')
        sys.exit(1)

    if DRY:
        print(f'DRY-RUN OK: {len(ordered)} souborů ({total_bytes / 1024:.1f} kB celkem). Nic se nenahrálo.')
        return

    c = load_creds()
    if not c:
        print(
            'CHYBA: Nenalezeny FTP přihlašovací údaje.\n'
            'Nastav proměnné prostředí FTP_HOST, FTP_USER, FTP_PASS (volitelně FTP_PORT)\n'
            f'nebo vytvoř soubor {CREDS}.'
        )
        sys.exit(2)

    bak = os.path.join(BACKUPROOT, 'rop-ftp-' + datetime.now().strftime('%Y%m%d-%H%M%S'))
    os.makedirs(bak, exist_ok=True)

    ftp = ftplib.FTP()
    ftp.connect(c['FTP_HOST'], int(c.get('FTP_PORT', 21)), timeout=40)
    ftp.login(c['FTP_USER'], c['FTP_PASS'])
    home_dir = ftp.pwd()

    ok = True
    total_busted = 0
    total_build_meta = 0
    for rel in ordered:
        src = os.path.join(LOCALDIR, *rel.split('/'))
        n_raw = os.path.getsize(src)
        rel_dir, fname = os.path.split(rel)
        ensure_remote_dirs(ftp, home_dir, REMOTE, rel_dir)

        # Přepiš cache-buster tokeny a identifikaci buildu, ať se razítko nikdy neztrácí v git historii.
        data = None
        if rel.endswith(TEXT_EXTS):
            with open(src, encoding='utf-8') as fp:
                text = fp.read()
            nrefs = text.count('?v=LATEST')
            nbld = text.count(BUILD_INFO_TOKEN)
            nbldp = text.count(BUILD_INFO_PLAIN_TOKEN)
            if nrefs or nbld or nbldp:
                if nrefs:
                    text = text.replace('?v=LATEST', '?v=' + stamp)
                    total_busted += nrefs
                if nbldp:
                    text = text.replace(BUILD_INFO_PLAIN_TOKEN, build_plain_attr)
                    total_build_meta += nbldp
                if nbld:
                    text = text.replace(BUILD_INFO_TOKEN, build_html)
                    total_build_meta += nbld
                data = text.encode('utf-8')
        n = len(data) if data is not None else n_raw

        try:
            mdtm = ftp.sendcmd('MDTM ' + fname)
        except Exception:
            mdtm = 'nový-soubor'

        bak_path = os.path.join(bak, *rel.split('/'))
        os.makedirs(os.path.dirname(bak_path), exist_ok=True)
        try:
            with open(bak_path, 'wb') as fp:
                ftp.retrbinary('RETR ' + fname, fp.write)
            bakinfo = f'bak ✓ ({os.path.getsize(bak_path)} B)'
        except ftplib.error_perm:
            if os.path.exists(bak_path) and os.path.getsize(bak_path) == 0:
                os.remove(bak_path)
            bakinfo = 'bak — (nový soubor)'

        if data is not None:
            ftp.storbinary('STOR ' + fname, io.BytesIO(data))
        else:
            with open(src, 'rb') as fp:
                ftp.storbinary('STOR ' + fname, fp)

        sz = ftp.size(fname)
        good = (sz == n)
        ok &= good
        print(f'  {rel:34s} | {mdtm:18s} | {bakinfo:22s} | {n} vs {sz} {"OK" if good else "FAIL"}')

    ftp.quit()
    print(f'\nCache-buster: ?v={stamp} (přepsáno {total_busted} refů ?v=LATEST)')
    print(f'Build patička: {build_plain} (přepsáno {total_build_meta} výskytů {BUILD_INFO_TOKEN})')
    print(f'Backup uložen do: {bak}')
    print('DEPLOY ' + ('OK ✓' if ok else 'S CHYBOU ✗'))
    sys.exit(0 if ok else 1)


if __name__ == '__main__':
    main()
