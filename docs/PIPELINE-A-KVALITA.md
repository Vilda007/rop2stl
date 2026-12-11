# Pipeline, architektura a kvalita ŘOP2STL

Jak z jediného parametrického zdroje (SSOT) vznikají 100 % vodotěsné 3D modely (STL), LEGO stavebnice a ZIP archivy (*Legalizuj!*), živé CAD výkresy (SVG), jak probíhá 6 automatických QA sad a bezpečné nasazení na https://klepeto.kuzelovi.cz/rop/.

## Architektura (čistě klientské ES6 moduly)

```text
SSOT motory (web/js/geometry/lo37-a.js + web/js/engines/lo37-{b,c,d,e,atyp}.js, lo36.js, to-{srub,tvrz,konkretni}.js)
        │
        ├──▶ web/js/geometry/polygon-ops.js       (earcut s děrami, MeshBuilder, verifyManifold, LEGO podlahy/spoje)
        ├──▶ web/js/geometry/font-arial-black.js  (vektorové glyphy Arial Black, 103 znaků vč. české diakritiky)
        ├──▶ web/js/geometry/bottom-stamp.js      (3řádkové spodní negativní razítko 0,50 mm: KLEPETO / typ / URL)
        ├──▶ web/js/mesh/lo-shared.js             (sdílené střechy, otvory pro periskopy, panty dveří, šachty zvonů, osádka)
        │        │
        │        ▼
        │    3D Mesh Buildery (a180-builder.js + engines/*.js)
        │        │
        │        ├──▶ Three.js r187 3D scéna (web/js/app-object.js)
        │        ├──▶ web/js/mesh/stl-exporter.js    (binární STL na Z=0, volitelné otočení stropnice)
        │        ├──▶ web/js/mesh/legalize.js        (Legalizuj! Režim 1: kostky, destičky, šikminy + ZIP)
        │        └──▶ web/js/mesh/legalize-slice.js  (Legalizuj! Režim 2: přesný řezač s garantovanými LEGO spoji + ZIP)
        │
        ├──▶ Živé CAD SVG výkresy (svg-a180.js + render*SVG v engines/*.js)
        └──▶ 6 automatických QA sad (tools/qa-*.mjs)
```

Díky čistě klientskému provedení (bez serverového OpenSCADu či Node.js) běží celý generátor na běžném sdíleném **PHP 4.3.8** webhostingu i lokálně bez kompilace.

### Přehled nástrojů v `tools/`

| Nástroj | Účel | Spuštění |
|---|---|---|
| `tools/serve-web.mjs` | Lokální HTTP server pro `web/` (odstraňuje PHP tagy, funguje bez instalace PHP) | `node tools/serve-web.mjs` |
| `tools/qa-a180.mjs` | QA rodiny A-180 (vodotěsnost N/Z, ray-casty `R1–R7` vč. periskopových otvorů v trávě a 0,50 mm razítka, kolize 7členné osádky, násep, SVG) | `node tools/qa-a180.mjs` |
| `tools/qa-lo-all.mjs` | QA všech typů LO (`A-120..220`, lomené `ll/lp`, `B`, `C`, `D`, `E`, `LO vz. 36`, `Atypy` vč. `LI/27/A-140Z`), osy hlavní ve střílnách, tráva+periskopy | `node tools/qa-lo-all.mjs` |
| `tools/qa-to-srub.mjs` | QA těžkých objektů TO (pěchotní sruby `I–III`, tvrze, konkrétní objekty, odnímatelné pancíře, SVG) | `node tools/qa-to-srub.mjs` |
| `tools/qa-lego.mjs` | QA LEGO podlah, spojů korpus/patra/střecha i trávy napříč všemi motory | `node tools/qa-lego.mjs` |
| `tools/qa-bell-reachability.mjs` | 2D BFS test vnitřní dosažitelnosti všech pancéřových zvonů/kopulí/věží z `E`/`Vý` + kontrola 3dílného rozstřelu všech dvoupatrových objektů | `node tools/qa-bell-reachability.mjs` |
| `tools/qa-legalize.mjs` | QA funkce **🧱 Legalizuj!** (brána měřítek `≤ 1:48`, vodotěsnost všech šablon kostek/destiček/šikmin, oba režimy na 7 objektech vč. `1:24`, **zachování objemu 95–105 %**, **0 odpojených dílků**, validní ZIP) | `node tools/qa-legalize.mjs` |
| `tools/deploy-ftp.py` | Rekurzivní bezpečný FTP deploy celého `web/` na `klepeto.kuzelovi.cz/rop/` (`MDTM` → `RETR` záloha → `STOR` → `SIZE` aserce) | `python tools/deploy-ftp.py [--dry-run]` |

---

## Povinné kvalitativní brány (před každým commitem)

Každá změna musí projít všemi **6 QA sadami s 0 chybami**:

1. **100 % vodotěsná 2-manifold topologie (`verifyManifold()`):** každý díl (`exterior`, `korpus`, `horniPatro`, `strecha`, `pancir`, `equipment`, `equipmentLower`, `doorsGrille`, `grass`, `mound` i všechny dílky a tiskové desky v *Legalizuj!*) musí mít `watertight === true`, `boundaryEdges === 0` a `nonManifoldEdges === 0`.
2. **Skutečný 3dílný rozstřel dvoupatrových objektů (`TO` + `LI/27/A-140Z`):** řez na `zSplit = zLowerTop - tSlabLow` zajišťuje rovnou spodní plochu 2. patra (strop dolního patra se zvedá spolu s horním patrem).
3. **BFS dosažitelnost pancířů TO:** ke každému zvonu, kopuli či věži musí vést volná průchozí cesta uvnitř objektu od vchodu `E` nebo schodišťové/výtahové šachty `Vý` (`qa-bell-reachability.mjs`: `101/101 PASS`).
4. **Legalizuj! integrita (`qa-legalize.mjs`: `140/140 PASS`):**
   - režim 1 (`legalize.js`): kombinace kostek (`9,6 mm`), destiček (`3,2 mm`) a 45°/nízkých šikmin, podíl vícevýstupkových dílků `≥ 55 %`,
   - režim 2 (`legalize-slice.js`): **zachování objemu 95–105 %** (0 zahozených bloků / 0 děr) a **povinné konektory na každém dílku** (`noBot = 0, noTop = 0, floating = 0`).
5. **PHP 4.3.8 kompatibilita a cache-busting:** všechny `web/*.php` a `web/api/*.php` bez PHP 5+/7+ syntaxe; při každé změně v `web/js/` sjednotit query parametr `?v=YYYYMMDDHHMM` u všech importů (jedna URL na sdílený modul).

---

## Bezpečný FTP deploy na produkční webhosting

Skript [tools/deploy-ftp.py](../tools/deploy-ftp.py) nahrává kompletní klientskou aplikaci (`62` souborů v `DEFAULT_WEB_FILES` včetně všech motorů, dat karet, `legalize.js`, `legalize-slice.js`, `statistiky.php`, `api/stats.php` a `podpora-qr.jpg`):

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
