# Pipeline, architektura a kvalita ŘOP2STL

Jak z jediného parametrického zdroje (SSOT) vznikají 100 % vodotěsné 3D modely (STL), stavebnice LEČO a ZIP archivy (*Lečalizuj!*), živé CAD výkresy (SVG), jak probíhá 7 automatických QA sad a bezpečné nasazení na https://klepeto.kuzelovi.cz/rop/.

## Architektura (čistě klientské ES6 moduly)

```text
SSOT motory (web/js/geometry/lo37-a.js + web/js/engines/lo37-{b,c,d,e,atyp}.js, lo36.js, to-{srub,tvrz,konkretni}.js)
        │
        ├──▶ web/js/geometry/polygon-ops.js       (earcut s děrami, MeshBuilder, verifyManifold, LEČO podlahy/spoje)
        ├──▶ web/js/geometry/font-arial-black.js  (vektorové glyphy Arial Black, 103 znaků vč. české diakritiky)
        ├──▶ web/js/geometry/bottom-stamp.js      (3řádkové spodní negativní razítko 0,50 mm: KLEPETO / typ / URL)
        ├──▶ web/js/mesh/lo-shared.js             (sdílené střechy, otvory pro periskopy, panty dveří, šachty zvonů, osádka)
        │        │
        │        ▼
        │    3D Mesh Buildery (a180-builder.js + engines/*.js)
        │        │
        │        ├──▶ Three.js r187 3D scéna (web/js/app-object.js)
        │        ├──▶ web/js/mesh/stl-exporter.js    (binární STL na Z=0, re-export z leco-core)
        │        ├──▶ web/js/mesh/legalize.js        (tenký ŘOP2STL adaptér nad leco-core/legalize-core.js)
        │        └──▶ web/js/mesh/legalize-slice.js  (tenký ŘOP2STL adaptér nad leco-core/legalize-slice-core.js)
        │
        ├──▶ Živé CAD SVG výkresy (svg-a180.js + render*SVG v engines/*.js)
        └──▶ 7 automatických QA sad (tools/qa-*.mjs)
```

Díky čistě klientskému provedení (bez serverového OpenSCADu či Node.js) běží celý generátor na běžném sdíleném **PHP 4.3.8** webhostingu i lokálně bez kompilace.

### Přehled nástrojů v `tools/`

| Nástroj | Účel | Spuštění |
|---|---|---|
| `tools/serve-web.mjs` | Lokální HTTP server pro `web/` (odstraňuje PHP tagy, funguje bez instalace PHP) | `node tools/serve-web.mjs` |
| `tools/qa-a180.mjs` | QA rodiny A-180 (vodotěsnost N/Z, ray-casty `R1–R7` vč. periskopových otvorů v trávě a 0,50 mm razítka, kolize 7členné osádky, násep, SVG) | `node tools/qa-a180.mjs` |
| `tools/qa-lo-all.mjs` | QA všech typů LO (`A-120..220`, lomené `ll/lp`, `B`, `C`, `D`, `E`, `LO vz. 36`, `Atypy` vč. `LI/27/A-140Z`), osy hlavní ve střílnách, tráva+periskopy | `node tools/qa-lo-all.mjs` |
| `tools/qa-to-srub.mjs` | QA těžkých objektů TO (pěchotní sruby `I–III`, tvrze, konkrétní objekty, odnímatelné pancíře, SVG) | `node tools/qa-to-srub.mjs` |
| `tools/qa-lego.mjs` | QA LEČO podlah, spojů korpus/patra/střecha i trávy napříč všemi motory | `node tools/qa-lego.mjs` |
| `tools/qa-bell-reachability.mjs` | 2D BFS test vnitřní dosažitelnosti všech pancéřových zvonů/kopulí/věží z `E`/`Vý` + kontrola 3dílného rozstřelu všech dvoupatrových objektů | `node tools/qa-bell-reachability.mjs` |
| `tools/qa-legalize.mjs` | QA integrace **🧱 Lečalizuj!** v ŘOP2STL (brána měřítek `≤ 1:48`, napojení na `leco-core`, periskopy `R246`, poklop `PK01`, ZIP) | `node tools/qa-legalize.mjs` |
| `tools/qa-leco-core.mjs` | Kouřová QA synchronizovaného jádra `web/js/leco-core/` (samotný vývoj lečalizace probíhá v `Vilda007/leco-core`) | `node tools/qa-leco-core.mjs` |
| `tools/sync-leco-core.py` | Kontrola a stažení sdíleného jádra `web/js/leco-core/` z `Vilda007/leco-core` | `python tools/sync-leco-core.py --check` |
| `tools/qa-h40.mjs` | QA atypu `H-40/16/A-120` — obě varianty: **1937** (průchozí štola 80/180 s rovným otvorem u střílny) i **PAO** (výstupní šachta + pantovaný ocelový poklop `PK01`), palebný vějíř a SVG | `node tools/qa-h40.mjs` |
| `tools/deploy-ftp.py` | Rekurzivní bezpečný FTP deploy celého `web/` na `klepeto.kuzelovi.cz/rop/` (`MDTM` → `RETR` záloha → `STOR` → `SIZE` aserce) | `python tools/deploy-ftp.py [--dry-run]` |

---

## Povinné kvalitativní brány (před každým commitem)

Každá změna musí projít všemi **7 QA sadami s 0 chybami**:

1. **100 % vodotěsná 2-manifold topologie (`verifyManifold()`):** každý díl (`exterior`, `korpus`, `horniPatro`, `strecha`, `pancir`, `poklop`, `equipment`, `equipmentLower`, `doorsGrille`, `grass`, `mound` i všechny dílky a tiskové desky v *Lečalizuj!*) musí mít `watertight === true`, `boundaryEdges === 0` a `nonManifoldEdges === 0`.
2. **Skutečný 3dílný rozstřel dvoupatrových objektů (`TO` + `LI/27/A-140Z`):** řez na `zSplit = zLowerTop - tSlabLow` zajišťuje rovnou spodní plochu 2. patra (strop dolního patra se zvedá spolu s horním patrem).
3. **BFS dosažitelnost pancířů TO:** ke každému zvonu, kopuli či věži musí vést volná průchozí cesta uvnitř objektu od vchodu `E` nebo schodišťové/výtahové šachty `Vý` (`qa-bell-reachability.mjs`: `101/101 PASS`).
4. **Lečalizuj! integrita (`qa-legalize.mjs`):**
   - oba režimy (`legalize.js`, `legalize-slice.js`): každý dílek má `≥ 1` aktivní spoj (`zeroConn = 0`), zakryté horní study mají protější anti-stud (`unmatedCovered = 0`), study leží v půdorysu dílku (`outsideStuds = 0`), anti-study uvnitř objemu (`exposedSockets = 0`), zához ctí volbu `Study na střeše` i otvory na periskopy,
   - režim 1 (`legalize.js`): kombinace kostek (`9,6 mm`), destiček (`3,2 mm`), hladkých dílků a šikmin/klínů (`slope45`, `slope2`, `slope1`),
   - režim 2 (`legalize-slice.js`): **zachování objemu 95–105 %** vč. lomených/šikmých/vlnitých variant + samostatné periskopy `R246` a poklop `PK01`.
5. **PHP 4.3.8 kompatibilita a cache-busting:** všechny `web/*.php` a `web/api/*.php` bez PHP 5+/7+ syntaxe; při každé změně v `web/js/` sjednotit query parametr `?v=YYYYMMDDHHMM` u všech importů (jedna URL na sdílený modul).

---

## Bezpečný FTP deploy na produkční webhosting

Skript [tools/deploy-ftp.py](../tools/deploy-ftp.py) nahrává kompletní klientskou aplikaci (včetně všech motorů, dat karet vč. `h-40-a120-pao.json`, `legalize.js`, `legalize-slice.js`, `statistiky.php`, `api/stats.php` a `podpora-qr.jpg`):

1. **Dry-run kontrola:**
   ```bash
   python tools/deploy-ftp.py --dry-run
   ```
2. **Přihlašovací údaje (nikdy v Gitu):** v proměnných prostředí `FTP_HOST`, `FTP_USER`, `FTP_PASS`, nebo v lokálním gitignorovaném `.env.local` (vzor v [.env.example](../.env.example)).
3. **Nasazení:**
   ```bash
   python tools/deploy-ftp.py
   ```
   Automaticky stáhne zálohu každého přepisovaného souboru do `../rop-ftp-backups/`, nahraje nové verze a ověří shodu velikosti (`SIZE`) bajt po bajtu.
4. **Post-deploy kontrola:** ověřit živé `HTTP 200` a vykreslení 3D scény (`three.js r187`) na `index.php`, `objekt.php?id=a-180` (včetně `?scale=48&legalizuj=1&legmode=slice`) a `statistiky.php`.
