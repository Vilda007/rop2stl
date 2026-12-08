# Pipeline, architektura a kvalita (v18)

Jak z jediného parametrického zdroje vznikají 3D modely (STL), živé CAD výkresy (SVG), jak probíhá automatická QA a bezpečné nasazení na https://klepeto.kuzelovi.cz/rop/.

## Architektura v18 (čistě klientské ES moduly)

```text
web/js/geometry/lo37-a.js  (JEDINÝ ZDROJ PRAVDY: N/Z, 1:X, otvory, dveře, ventilace, zához)
        │
        ├──▶ web/js/geometry/polygon-ops.js       (earcut s děrami, konformní stěny, verifyManifold)
        ├──▶ web/js/geometry/font-arial-black.js  (vektorové glyphy Arial Black, 103 znaků)
        ├──▶ web/js/geometry/bottom-stamp.js      (sdílené spodní 0,5 mm negativní razítko KLEPETO)
        │        │
        │        ▼
        │    web/js/mesh/a180-builder.js          (vodotěsný 3D vícebarevný generátor: exteriér / korpus / střecha / vybavení / dveře / zához)
        │        │
        │        ├──▶ Three.js 3D scéna (web/js/app-object.js)
        │        └──▶ web/js/mesh/stl-exporter.js (binární STL na Z=0, volitelné otočení střechy)
        │
        ├──▶ web/js/drawings/svg-a180.js          (živé SVG výkresy: Půdorys, Řez I–I', Řez II–II')
        │
        └──▶ tools/qa-a180.mjs                    (38 STL vodotěsnostních testů + 10 ray-castů + R6 razítko + SVG audit)
```

Díky čistě klientskému provedení (bez serverového OpenSCADu) běží celý generátor na běžném sdíleném PHP hostingu i lokálně bez jakékoliv kompilace.

### Přehled nástrojů v `tools/`

| Nástroj | Účel | Spuštění |
|---|---|---|
| `tools/serve-web.mjs` | Lokální HTTP server pro `web/` (odstraňuje 1. řádek `<?php ... ?>`, funguje bez instalace PHP) | `node tools/serve-web.mjs` |
| `tools/qa-a180.mjs` | Kompletní automatická QA modelu A-180 (vodotěsnost, manifold hrany, tisková deska `Z=0`, 10× Möller-Trumbore ray-cast, SVG `NaN` check, export referenčních STL/SVG) | `node tools/qa-a180.mjs [--out <dir>]` |
| `tools/deploy-ftp.py` | Rekurzivní bezpečný FTP deploy celého `web/` na `klepeto.kuzelovi.cz/rop/` (MDTM → RETR záloha → STOR → SIZE aserce) | `py -3.12 tools/deploy-ftp.py [--dry-run]` |

---

## Automatická QA v16 (`node tools/qa-a180.mjs`)

Každá změna geometrie musí projít bez jediné chyby:

1. **Vodotěsnost & manifold topologie (`verifyManifold()`):**
   - Testuje se **38 kompletních konfigurací**: provedení `N` i `Z`, režim `exterior` i `interior`, měřítka `1:160`, `1:120`, `1:87`, `1:72`, `1:35`, zapnuté všechny detaily, vybavení, oválný zához i nezávisle natočená otočná mříž R238 a pancéřové dveře R239 (`0°/0°`, `85°/0°`, `0°/90°`, `60°/90°`).
   - Kritérium: pro **každý díl** (`exterior`, `korpus`, `korpus+equip`, `strecha`, `equipment`, `grass`, `doorsGrille.printPlate`, `doorsGrille.assembled`) platí `boundaryEdges === 0` a `nonManifoldEdges === 0`.
   - Kontrola tiskové desky dveří: `minZ >= -0,002` (leží naplocho na `Z = 0` bez přesahů pod podložku).
2. **3D ray-cast testy (Möller-Trumbore) pro `N` i `Z` (10 testů celkem):**
   - `R1` — 180° osa hlavních střílen L→R (`z = +1,80 m`): **0 zásahů** (volný průhled oběma střílnami).
   - `R2` — vchod R238 od týlu (`z = +1,30 m`): paprsek projde vchodem až k čelní příčce chodbičky.
   - `R3` — asymetrická vchodová střílna R241A (`x = +0,21 m`): paprsek prostřelí příčku až k vnitřnímu líci čelní stěny (`-0,80 m N` / `-1,20 m Z`).
   - `R4` — vnitřní pancéřové dveře R239 (`+X`): paprsek projde z chodbičky pilířem do pravé místnosti až k zadnímu zkosení (`x = 2,18 m`).
   - `R5` — plná čelní stěna: přesná tloušťka `0,800 m (N)` / `1,200 m (Z)`.
   - `R6` — spodní negativní razítko `KLEPETO` + označení typu objektu: `558` vrcholů v přesné hloubce **`0,50 mm`** (pro `N` i `Z`).
3. **Audit SVG výkresů:** všechny 3 generované SVG výkresy (*Půdorys*, *Řez I–I'*, *Řez II–II'*) musí mít **0 výskytů `NaN` nebo `undefined`**.

### Aktuální výsledek QA v18
- **Vodotěsnost:** `38 / 38` konfigurací (`bnd = 0`, `nm = 0`) ✓
- **Ray-cast & geometrické testy (`R1–R6`):** `12 / 12` PASS ✓
- **SVG audit:** `0` výskytů `NaN`/`undefined` ✓

---

## Bezpečný FTP deploy na produkční webhosting

Skript [tools/deploy-ftp.py](../tools/deploy-ftp.py) nahrává kompletní moderní klientskou aplikaci (`16` souborů, cca `330 kB` celkem):

1. **Dry-run kontrola:**
   ```bash
   python3 tools/deploy-ftp.py --dry-run
   ```
2. **Přihlašovací údaje (nikdy se neukládají do Git repozitáře):**
   - buď v proměnných prostředí `FTP_HOST`, `FTP_USER`, `FTP_PASS` (volitelně `FTP_PORT=21`, `ROP_REMOTEDIR=rop`),
   - nebo v lokálním gitignorovaném souboru `.env.local` (vzor v [.env.example](../.env.example); cestu lze přepsat přes `ROP_CREDENTIALS`).
3. **Nasazení:**
   ```bash
   python3 tools/deploy-ftp.py
   ```
   Skript automaticky vytvoří chybějící podadresáře (`data/objects/`, `js/geometry/`, `js/mesh/`, `js/drawings/`), stáhne lokální zálohu každého přepisovaného souboru (`MDTM` → `RETR`), nahraje novou verzi (`STOR`) a ověří shodu velikosti (`SIZE`).
4. **Post-deploy kontrola:** otevřít produkční URL `index.php` a `objekt.php?id=a-180` a ověřit `HTTP 200`, načtení 3D náhledu, SVG výkresů a stažení STL.
