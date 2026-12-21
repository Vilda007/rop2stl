# Lečalizuj! — Integrace jádra `leco-core` v ŘOP2STL

> **Důležité architektonické pravidlo:** Veškerý vývoj, algoritmy, opravy a testování samotné **lečalizace** (Režim 1 voxelizér, Režim 2 přesný řezač, šablony dílků, interlock stud ↔ anti-stud, značení kuželem `cone-logo`) se přesunuly do samostatného projektu **[`Vilda007/leco-core`](https://github.com/Vilda007/leco-core)**. Nic, co se týká vývoje jádra lečalizace, už do repa `rop2stl` nepatří.
> V `rop2stl` zůstává pouze **synchronizovaná kopie jádra** (`web/js/leco-core/`), **tenké adaptéry** (`legalize.js`, `legalize-slice.js`) pro napojení ŘOP objektů (vč. samostatných periskopů `R246` a poklopu `PK01`) a **uživatelské rozhraní** (pro měřítka `≤ 1:48`).

Funkce **🧱 Lečalizuj!** převádí libovolný parametrický objekt ŘOP2STL ve všech měřítcích **`1:48` a větších (`≤ 1:48`, včetně vlastních ručních měřítek jako `1:35`, `1:24`, `1:16`)** na tisknutelnou stavebnici kompatibilní se systémem **LEČO** (bez použití ochranných známek v uživatelském rozhraní, výstupech ani dokumentaci).

> **Poznámka ke zpětné kompatibilitě kódu a URL:** uživatelské rozhraní, popisky, kusovníky (BOM), názvy stažených souborů, statistiky i dokumentace používají výhradně pojmy **stavebnice LEČO / LEČO kostičky / LEČO systém / Lečalizuj! / lečalizace**. Interní názvy JS modulů (`legalize.js`, `legalize-slice.js`), interních konstant (`LEGO_*`, `opts.lego`) a záložní URL parametry (`?legalizuj=1&legmode=slice&legstudy=1`) zůstávají zachovány kvůli zpětné kompatibilitě existujících odkazů.

---

## 1. Kalibrace a rozměry systému LEČO

Společné metrické konstanty jsou definovány v `web/js/geometry/polygon-ops.js` a `web/js/mesh/legalize.js`:

| Parametr | Výchozí hodnota | Popis |
|---|---|---|
| Rozteč sítě XY (`LEGO_PITCH` / `LEGO_BRICK_PITCH`) | `8,00 mm` | Základní rastr 1×1 jednotky LEČO |
| Výška destičky (`LEGO_PLATE_H` / `LEGO_PLATE_MIN_H`) | `3,20 mm` | Výška 1 destičky (tile / plate) |
| Výška kostky (`LEGO_BRICK_H`) | `9,60 mm` | `3 × 3,20 mm` |
| Průměr studu (`LEGO_STUD_DIAM_DEFAULT`) | `5,00 mm` | Horní zacvakávací čep (posuvník `4,50–5,50 mm`, krok `0,05 mm`) |
| Výška studu (`LEGO_STUD_H`) | `1,75 mm` | Výška válcového výstupku (nad podstavou) |
| Průměr anti-studu (`LEGO_SOCK_DIAM_DEFAULT`) | `5,20 mm` | Spodní slepá dutina (posuvník `4,50–5,50 mm`, krok `0,05 mm`, vůle `+0,20 mm`) |
| Hloubka anti-studu (`LEGO_SOCK_H` / `LEGO_SLOPE_SOCK_H`) | `2,10 mm` / `1,95 mm` | Vnitřní slepá dutina (`2,10 mm` u kostek `9,6 mm`, `1,95 mm` u destiček/dlaždic/šikmin s plným stropem) |
| Boční vůle dílků (`LEGO_BRICK_INSET`) | `0,10 mm` | Celková šířka 1×1 dílku = `7,80 mm` |
| Náběžná patka šikmin (`LEGO_SLOPE_TOE` / `LEGO_WEDGE_TOE`) | `2,40 mm` / `2,60 mm` | Svislá náběžná patka (`2,40 mm` u `slope45`/`slope2`, `2,60 mm` u klínu `slope1`) |

Panel **Lečalizuj!** obsahuje **kalibrační posuvníky** pro průměr studu i anti-studu (ukládané do `localStorage`) a tlačítko **🧪 Kalibrační sada LEČO (deska)** (`buildLegoCalibrationPlateMm` — `207,8 × 36,8 × 3,2 mm`, `22` zkušebních kostiček `2×2` pro `4,5–5,5 mm` na `Z = 0`), na kterém lze před tiskem objektu rychle ověřit sevření spojů na konkrétním filamentu/tiskárně. Tlačítko **🧱 Lečalizuj!** je obalené prvkem `#btn-legalize-wrap` (`pointer-events: none` na `:disabled`), aby se i v menších měřítcích spolehlivě zobrazoval tooltip `"funguje pouze od měřítka 1:48 a výše"`.

---

## 2. Neporušitelné geometrické a propojovací invarianty (oba režimy)

Každý vygenerovaný model v Režimu 1 (`legalizeModel`) i Režimu 2 (`sliceModelIntoLegoPieces`) musí splňovat následující pravidla ověřovaná automatickou QA sadou `tools/qa-legalize.mjs`:

1. **100 % vodotěsný 2-manifold (`verifyManifold()`):** každý jednotlivý dílek i každá tisková deska musí mít `watertight === true`, `boundaryEdges === 0` a `nonManifoldEdges === 0`.
2. **Povinné propojení každého dílku (`zeroConn === 0`):** každý dílek musí mít **alespoň 1** (preferenčně **2 a více**) aktivní spoj `"stud → anti-stud"` nebo `"anti-stud → stud"` na jiný dílek. Jednotlivé odnímatelné funkční prvky (samostatně tisknutelné periskopy `R246` zasouvané do šachty a sklopný poválečný ocelový poklop `PK01` usazený do pantů) se exportují samostatně s vlastní tolerovanou vazbou.
3. **Bijekce stud ↔ anti-stud (`unmatedCovered === 0`):** pokud nad dílkem A leží dílek B a pokrývá půdorys horního studu dílku A, musí mít horní dílek B na přesně téže XY pozici vyražený odpovídající spodní anti-stud.
4. **2D obsah studů v půdorysu dílku (`outsideStuds === 0`):** kruhový půdorys každého vygenerovaného studu musí celý ležet uvnitř horní plochy patky studu daného dílku (study nesmí přečnívat za hranu betonu ani záhozu).
5. **3D obsah anti-studů v tělese dílku (`exposedSockets === 0`):** celý 3D válec každého anti-studu musí ležet uvnitř plného objemu dílku — anti-stud nesmí prorazit bok ani horní šikmou stěnu dílku (díra existuje výhradně ve spodní podstavě dílku).

---

## 3. Matice chování: `Zához stropu` × `Study na střeše`

Oba režimy důsledně rozlišují 4 kombinace voleb **Zához stropu** (`details.grassMound`) a **Study na střeše** (`roofStuds`):

| Zához stropu (`grass`) | Study na střeše (`roofStuds`) | Výsledná horní plocha & vazba |
|---|---|---|
| Vypnuto (`false`) | Vypnuto (`false`) | Horní plocha stropnice je **hladká** (Režim 1 používá hladké dílky `tile`, `brick_smooth`, `slope45_smooth`; Režim 2 ponechává horní plochu betonu bez studů). |
| Vypnuto (`false`) | Zapnuto (`true`) | Na vodorovných horních plochách stropnice se vygenerují **LEČO study**. |
| Zapnuto (`true`) | Vypnuto (`false`) | Zához stropu se vygeneruje nad stropnicí, sedí **přesně na půdorysu betonu (nepřečnívá okraje)**, má otevřené **otvory na periskopy**, připojuje se k betonu pomocí párů stud ↔ anti-stud a jeho **horní plocha zůstává hladká** (0 vrchních studů na záhozu). |
| Zapnuto (`true`) | Zapnuto (`true`) | Zához stropu se spojí se stropnicí přes study ↔ anti-study, zachová otevřené **otvory na periskopy** a nese **LEČO study i na horní ploše záhozu**. |

---

## 4. Režim 1: Pravé LEČO dílky (`web/js/mesh/legalize.js`)

Voxelizace do `8,0 × 8,0 × 3,2 mm` LEČO sítě s rozlišením materiálů (`concrete`, `metal`, `grass`) a vícevýstupkovým 3D *running-bond* balením:

- **Katalog šablon (`buildLegoPartTemplateMm` / `buildLegoSlopeTemplateMm`):**
  - **Kostky se study (`brick`):** výška `9,6 mm` (`3` destičky), rozměry `1×1` až `2×8`.
  - **Hladké kostky (`brick_smooth`):** výška `9,6 mm`, spodní anti-study bez horních studů (pro horní hrany při vypnutých `roofStuds`).
  - **Destičky se study (`plate`):** výška `3,2 mm`, `1×1` až `4×6`.
  - **Hladké dlaždice (`tile`):** výška `3,2 mm`, spodní anti-study bez horních studů.
  - **Šikminy 45° (`slope45` / `slope45_smooth`)** (`9,6 mm`, `1×2..4×2`), **nízké šikminy (`slope2`)** (`6,4 mm`, `1×1..4×1`) a **mírné klíny (`slope1`)** (`6,4 → 2,6 mm`, hloubka `2` výstupky, `1×2..4×2`) pro věrné navázání šikmých a lomených objektů bez děr v šikmých částech.
- **Zához stropu a periskopy:** při `grassMound=true` je zához omezován na horní půdorys betonu (bez přesahů za okraje střechy), vyřezává průchozí otvory pro periskopy (`R246`), utěsňuje šikmé spáry střechy a předsazuje horní study betonu tak, aby měl zához spolehlivý interlock.
- **Oprava osamocených dílků:** automatická fáze kontroly spojů opraví nebo spojí dílky bez kontaktu tak, aby každý výsledek měl `zeroConn === 0` a `unmatedCovered === 0`.

---

## 5. Režim 2: Přesný tvar rozřezaný na LEČO dílky (`web/js/mesh/legalize-slice.js`)

Zachovává **95–105 % autentického objemu objektu** (typicky **99,2–100,3 %** bez ztracených částí a děr), rozřezává těleso po vrstvách a na vazbu násobků `8,0 mm` a do všech řezných rovin vyřezává přesně lícované čepy a slepé otvory:

1. **Topologicky přesné řezání půlprostory (`clipMeshByPlane` + `carvePlanarSurfaceJoints`):**
   - Řezné vrcholy se kešují přes kanonické ID neorientované hrany `{min(ia,ib), max(ia,ib)}` (žádné zaokrouhlování souřadnic) a smyčky se skládají přes přesné celočíselné ID (`stitchDirectedLoopsById`).
   - Vícekomponentní řez (`extractTriangleComponents`) víčkuje jednotlivá dílčí podtělesa samostatně a klasifikuje smyčky podle skutečné znaménkové orientace plochy (`signedArea2D`), takže se vzájemně překrývající podsítě (odlévaná vložka střílny, pancéřové prvky, štítové náběhy) nikdy navzájem nevymažou.
   - Kolineární vrcholy hranice jsou před triangulací (`collapseCollinearRing` s kotevní tětivou `epsDist = 1e-5`) kolapsovány a po triangulaci vějířovitě obnoveny (`triangulateCapWatertight`), aby nevznikaly T-spojky ani díry v šikmých plochách.
2. **Šikmé, lomené a vlnité varianty (`A-180 ll/lp`, `A-sikmy`, `C1/C2-plech`):**
   - Motory exportují uzavřené `sliceShell` skořepiny s homeomorfní geometrií, takže Režim 2 řeže bez děr i **lomené (`ll`/`lp`)**, **šikmé (`10 %`)** a **plechové vlnité (`C1/C2-plech`)** objekty a drží **99,2–100,3 %** objemu s plným interlockem (`zeroConn = 0`).
3. **Samostatné periskopy `R246` v Režimu 2 (`extractActivePeriscopesMm` + `buildStandalonePeriscopeMm`):**
   - Periskopy se v Režimu 2 odříznou ze stropnice (`stripPeriscopesFromShell`), ve stropnici vznikne slepá zasouvací šachta a každý periskop (`R246`) se vygeneruje jako samostatný vodotěsný díl se spodním čepem (`pegDiam < slotDiam < grassHoleDiam`), takže po tisku projde otvorem v záhozu a zasune se do stropnice.
4. **Negativní značení dopravním kuželem (`web/js/geometry/cone-logo.js`):**
   - Každý konstrukční dílek v Režimu 2 dostane na svou spodní rovnou podstavu negativně vytlačené malé logo dopravního kuželu (`0,20 mm` do hloubky, jednotná velikost `3,60 × 4,80 mm`, nejužší prvek i mezera `≥ 0,42 mm`). Umístění je automaticky vyhledáno tak, aby se vešlo mezi `8,0mm` anti-study a nenarušilo 100% vodotěsnost dílku.
4. **H-40/16/A-120 poválečná PAO — samostatný poklop (`PK01`):**
   - V režimu `H-40-A120-PAO` se sklopný ocelový poklop `parts.poklop` přibalí do dílků jako samostatný dílek `PK01` (na tiskové desce kovů na `Z = 0`), připravený k nasazení na panty v šachtě.
5. **Kontrola 2D/3D uložení a 2-cestná synchronizace spár:**
   - Každý stud je prověřen 2D i 3D testem (`isStudContained2DAnd3D`), každý anti-stud 3D testem (`isSocketContained3D`). Každý zakrytý stud na betonu i záhozu dostane odpovídající anti-stud v horním dílku (`unmatedCovered === 0`), a každý úzký okrajový proužek bez kontaktu je sloučen se sousedním dílkem (`zeroConn === 0`).

---

## 6. Ovládání, exporty a automatické ověření

V panelu `#legalize-panel` na `objekt.php` i `preview-a180.html` jsou dostupné:
- přepínač **Režim 1 (LEČO kostičky)** / **Režim 2 (Přesný tvar na dílky)**,
- přepínač **Study na střeše** (`roofStuds`),
- posuvník **Výstavba po vrstvách** (`1..K`) a **Rozstřel dílků**,
- **kalibrační posuvníky** (průměr studu / anti-studu) + tlačítko kalibrační desky,
- kusovník (**BOM**), stažení **tiskových desek STL po materiálech (`Z = 0`)** a **kompletního ZIP archivu** (`desky/*.stl`, `dilky/*.stl`, `soupiska-leco.txt` v kódování čistě klientského `STORE + CRC32`).

Všechny invarianty ověřuje sada:

```bash
node tools/qa-legalize.mjs
node tools/qa-leco-core.mjs
```

---

## 7. Architektura sdíleného jádra `leco-core`

Od 19. 12. 2026 je generický LEČO engine přesunut do samostatného repozitáře **[`Vilda007/leco-core`](https://github.com/Vilda007/leco-core)** (sdíleného mezi **ŘOP2STL** a **[STL2LEČO](https://github.com/Vilda007/stl2leco)**):

- **`web/js/leco-core/`** (8 generických modulů bez závislosti na ŘOPících): `polygon-ops.js`, `font-arial-black.js`, `bottom-stamp.js`, `cone-logo.js`, `stl-exporter.js`, `csg-manifold.js`, `legalize-core.js` (`legalizeVoxelGroups`, `legalizeMesh`) a `legalize-slice-core.js` (`sliceShellsIntoLegoPieces`, `legalizeSliceMesh`). **Tyto soubory se v `rop2stl` přímo neupravují** — změny se dělají výhradně v `leco-core`.
- **`web/js/mesh/legalize.js` & `legalize-slice.js`**: tenké opevňovací adaptéry pro ŘOP2STL (`korpus` / `horniPatro` / `strecha` / `záhóz`, samostatné periskopy `R246`, poklop `PK01`, měřítka `≤ 1:48`).
- **Synchronizace:** `python tools/sync-leco-core.py --pull` stáhne novou verzi z `leco-core/src/` a aktualizuje `VERSION.json`; `python tools/sync-leco-core.py --check` (i v CI `leco-core-sync`) ověřuje 100% shodu.
