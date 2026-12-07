# Pipeline a kvalita

Jak se z pramenů vyrobí, zvaliduje a nasadí model (příklad: A-180 v11).

## Architektura nástrojů

```
tools/gen-profile2.py      ──( PROFILE/POLY/LAYERS bloky )──▶  scad/ropik-a.scad
        │                                                      │
        └── renders/strecha-v11.stl (loft earcut)              ▼ openscad -D 'part="korpus"'
                                             renders/korpus-v11.stl
        ▼
tools/qa-v11.py        vodotěsnost, winding, ray-testy otvorů, printcheck → PASS/FAIL
        ▼
tools/build-objekt.php.py  (čte PROFILE blok + SVG plán + dims) → web/objekt.php  → php8.4 -l
tools/build-meshes-js.py   (STL → web/meshes-a180.js: y-centrování, sit_z, colors)
        ▼
tools/deploy-ftp.py    (mirror → FTP: backup MDTM→RETR → STOR → SIZE assert) → curl live
        ▼
bash push.sh           git commit+push; verifikace ls-remote
```

**Pravidlo:** `gen-profile2.py` = jediný zdroj rozměrů; vše ostatní (scad, web karta,
viewer, meshes) se generuje. Nikdy ručně neduplikovat hodnoty.

| Nástroj | Úloha |
|---|---|
| `gen-profile2.py` | kotvící body hw(y), půdorys + void, loft střechy (bullnose), emit PROFILE bloků, self-check |
| `hole-check.py` | ray-testovací pomůcka (jednodenní, výchozí argumenty = v10; u v11 použít `qa-v11.py`) |
| `qa-v11.py` | **komplexní QA v11** (viz výstup níže), exit 1 při selhání |
| `build-objekt.php.py` | generátor karty `web/objekt.php` (SVG plán z profilu, dims s proveniencí, historie) |
| `build-meshes-js.py` | regenerace `web/meshes-a180.js` z STL (y-centrování, sit_z = sedák střechy) |
| `deploy-ftp.py` | FTP deploy (vždy backup + SIZE aserce, `--dry-run`) |
| `make-private.py` | přepnutí repa na private (+ přesun web downloadů na vlastní hosting) |
| `push.sh` | push na origin + kontrola |

## QA výstup A-180 v11 (aktuální, generováno `python3 tools/qa-v11.py`)

```
[korpus]  watertight=✓ winding=✓ tris=896    bbox_m=[8.7, 3.95, 2.65]
[strecha] watertight=✓ winding=✓ tris=10236  bbox_m=[8.7, 3.45, 0.78]
[rays] R1 VCHOD (x=0,z=1,2; −y):           2 průchodů  → PROCHOD (první zásah y=0,80 m)
[rays] R2 STŘÍLNA L→R (y=1,95,z=1,65; +x): 0 průchodů  ✓ (průchod skrz obě střílny)
[rays] R3 STŘÍLNA R→L (y=1,95,z=1,65; −x): 0 průchodů  ✓
[rays] R4 PEVNÁ (x=2,0,z=2,3; +y):         4 průchodů  ✓ (čelní 0,80 + týlní 0,51 stěny)
[rays] R5 KORIDOR (y=3,7,z=1,0; +x):       4 průchodů  (info: stěny koridoru 0,40 m)
[rays] R6 SHORA nad meziprostorem (−z):    2 průchodů  (info: koridor otevřený z shora, podlaha 0,50)
[printcheck korpus]  stropní plochy (>45°): 37 cm²
[printcheck strecha] stropní plochy (>45°): 42 cm²
```

Sémantika ray-testů: **0 průchodů = otvor je pruchodný** (paprsek proslétá), 2 = tenká
stěna (průchod + východ), 4 = dvě stěny. Stav v11: **PASS** ✓ (spuštěno naposledy
6.12.2026; model z buildu 14:xx).

## Výstupní geometrie

| Soubor | Rozměry | Tris | Kvalita |
|---|---|---|---|
| `renders/korpus-v11.stl` | 8,70 × 3,95 × 2,65 m | 896 | watertight, winding ✓ |
| `renders/strecha-v11.stl` | 8,70 × 3,45 × 0,78 (sedák 2,67–3,45) | 10236 | watertight, winding ✓; loft 18×256 ringů, triangulace mapbox_earcut |

Tisk 1:87 (SCALE = 1000/87): korpus 100 × 45,4 × 30,5 mm; střecha 100 × 39,65 × 8,95 mm,
sedák 30,7 mm. Nastavená měřítka v konstantě `SCALE`; jiné měřítko = přepočet `SCALE`.
**Printcheck mostů** (z build-time měření 6.12.: střílna 3,4 mm / vchod 16,1 mm /
meziprostor 7,5 mm → **OK bez podpor**; bullnose přetahy ≤ 38,7°).

## Deploy na https://klepeto.kuzelovi.cz/rop

1. Lokální mirror: `~/.openclaw/workspace/web/klepeto/rop` (`cp web/*.php web/*.html
   web/*.js renders/*.stl scad/*.scad` → cílová jména `korpus-a180-1_87.stl` apod.)
2. `python3 tools/deploy-ftp.py [--dry-run]` — pro každý soubor: **backup** (MDTM → RETR
   do `~/.openclaw/workspace/backups/<adresář>-<datum>/`) → **STOR** → **SIZE aserce**
   (velikost serveru == lokální). Hesla/údaje se čtou z lokálního credentials store
   (`~/.openclaw/credentials/don/ftp.env`), **nikdy se nezapisují do repa**.
3. `curl` live kontrola: karta HTTP 200 bez Fatal/Warning, klíčové tokeny verze,
   viewer/meshes/STL HTTP 200 + velikost.
4. `bash push.sh` + `git ls-remote origin main` (hash shodný).
5. Screenshoty live webu (chromium headless) — vizuální self-check.

Historie nasazovacích incidentů: backupy v `~/.openclaw/workspace/backups/rop-ftp-*`
(prázdné soubory se po deploy mazají — 26.10. lekce).

## Chyby a lekce z v11 buildu (nepřestávající checklist)

1. **Int aritmika v ring samplování** (`n_ring*j/n_ring` → vždy `j/n_ring`) — frakční
   pozice; chyba generovala mesh se 20 vertexty.
2. **Jednotky zbot střechy** — zapomenuté `×SCALE` (mm↔m) dvakrát; každý loft ring
   asertovat na expected mm rozsah.
3. `clip_by_rect` produkuje garbage → `intersection` s box polygon.
4. **Interpolace tvaru**: používat kotvený hw(y) profil (ukotvené body z měření), nikdy
   „starou lineární stranu" nebo volnou interpolaci.
5. **Kopírování korekcí na správnou stranu**: tunely střílen/koridor — cube rostl jen
   +x (`sx>0 ? XIN : −XOUT`); translate-only-x bug.
6. **Parse PROFILE regexu** nesmí chytat POLY (mm) bloky — parse podle klíčového slova.
7. **Earcut API** (`triangulate_float64(coords, ring_idx)`, `ring_idx=[len(coords)]`,
   výsledek `reshape(-1,3)`) + `writeable` copy mřížky (trimesh.asarray = read-only!).
8. **Tri_fan na nekonvexním** outline → vždy earcut, ne fan.
9. Viewer: `sit_z` (sedák střechy) konzistentní v mm; model v js = y-centrovaný
   (hloubka ±(HL+MZ)/2) — kóty vieweru čtou parametry z MODEL.params.
10. Deploy vždy: **backup PŘED STOR**, SIZE aserce PO, jinak nevědět, co se nasadilo.

## Známé pomyslné (vizuální) slabiny v11 — korespondence ownera 21:04 „To je hodně blbě :("

- střecha typu „kapsle": bullnose inset 0,85 na čele i ocase → na modelu vypadá příliš
  bublinatě; možný korekční směr: anizotropní inset (čelo ~0,85, týl ~0,45).
- čelní pláň bez profilace (plná stěna dle výkresu — ověřit, zda owner čekal úsťové
  detaily).
- karta: SVG texty husté; viewer: meshes 568 kB (pomalejší první načtení).
→ **čeká se na přesný ukazatel od ownera** — nesazovat naslepo.
