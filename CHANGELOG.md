## 24. 12. 2026 — v1.4.0 — Sádrové licí formy, ocelové střílny, nové TO (T-S 27/28, K-S 15, T-S 70/71) a přepracované LO vz. 37
# Changelog — rop2stl

## 31. 12. 2026 — v1.5.0 — T-S 27 „Nad vesnicí" dle STL pramene (traverse, stropnice, interiéry), R246, render A-180 a notarizace DeusProof
- Commit 38 změn od v1.4.0; canonical archiv `rop2stl-1.5.tar.gz` (GitHub Release v1.5.0) — SHA-256 `3652caa4419c14a57311e0eb7388a051a95248d6dd360e9132c47072e2682674`.
- Notarizace **DeusProof** (proof of existence, hash-only — obsah nikdy neodešel z počítače): certifikát [`3ec03d30-1db4-4af4-b90d-1569045a02ac`](https://deusproof.com/verify/3ec03d30-1db4-4af4-b90d-1569045a02ac) (handle Klepeto; Bitcoin anchor usadí v horách hodin).
- Detaily viz GitHub Release [v1.5.0](https://github.com/Vilda007/rop2stl/releases/tag/v1.5.0).

Formát: každá tvarová i architektonická iterace modelu a generátoru = jeden záznam. Podrobnosti viz
[docs/LECALIZUJ.md](docs/LECALIZUJ.md), [docs/PIPELINE-A-KVALITA.md](docs/PIPELINE-A-KVALITA.md),
[docs/HISTORIE-MODELU-A-180.md](docs/HISTORIE-MODELU-A-180.md) a [specs/a-180-v16/spec.md](specs/a-180-v16/spec.md).

## 23. 12. 2026 — v1.4.0 — Nedestruktivní sádrové formy, samostatné ocelové střílny, T-S 27 / T-S 28, kompletní typ B, vany stropnic B/D/E a sjednocené karty
- **Vícedílné nedestruktivně rozebíratelné sádrové licí formy (`Forma`) pro všech 10 enginů (PR #50, #53, #54, #57):**
  - Kompletní generátor licích forem (`web/js/mesh/mold.js`) se sekvenčním bezkolizním rozstřelem krok za krokem a přehráváním v UI, modulárními schodkovými čepy střílen s nastavitelnou vůlí, rybinovými zámky, odnímatelným stropním víkem (`4pc-d`, `3pc-e`) a volitelným 2dílným podzemním nástavcem pro TO.
  - Plné kinematické a 3D CSG QA (`tools/qa-mold.mjs` — 3 418 testů napříč 51 variantami + 19 podzemními nástavci, `0,000 mm³` podřezání/kolizí).
- **Samostatně tisknutelné ocelolitinové střílny (`separateEmbrasures`) & výchozí tmavá ocel u všech TO (PR #57):**
  - Od měřítka `1:48` samostatná tisková podložka střílen (zasunutí zvenku, crush ribs, 45° západky, zadní doraz) vč. podpory v *Lečalizuj!* Režimu 2 (`STxx` dílky v ZIP/BOM) a 3D CSG auditu (`tools/qa-separate-embrasures.mjs` — 424/424, `0,0000 mm³`).
  - Všechny střílny TO převedeny na výchozí tmavou litou ocel (`metal`) s exportem zvlášť; výchozí měřítko `1:48` sjednoceno i pro `T-S 27` a `T-S 28`.
- **Nové konkrétní 3D modely TO a LO + autentická topologie zvonů a stropnic TO (PR #48, #49, #52, #55, #56, #57):**
  - Přidány konkrétní 3D objekty **`T-S 27 Nad vesnicí`** (1:1 dle REV.3 CAD plánu), **`T-S 28 Nad pramenem`** (přestavěno dle 10cm řezů přesného STL modelu), **`K-S 15`**, **`T-S 70`**, **`T-S 71`** a atyp **`Brno/1/31 (Jemnice/30/E)`** (+ volitelné podzemní patro v režimu exteriér pro TO).
  - Realistické zapuštěné pancéřové zvony bez nadměrných výstupků a plynulé betonové nálitky za zvony na stropnicích všech objektů TO se zvony (`to-srub.js`, `to-konkretni.js`, `to-tvrz.js`, ověřeno `tools/qa-ts28-stl.mjs`).
  - Oprava prohozených voleb záhozu stropnice (`grassMound`) a samostatného čelního oblého náspu (`earthMound`) u TO (vč. doplnění čelního náspu pro všechny TO s hluchým čelem a věž `RO` + korekce hlavní houfnic RO uvnitř siluety válce).
- **Jednotná nomenklatura karet (`jeden objekt = jedna karta`, PR #55):**
  - Sloučení duplicitních karet, kanonická ID `to-<označení>` (`to-t-s-28`, `to-mj-s-13a`) a `lo-vz-37-<typ>` / `lo-<atyp>` s automatickým 301 přesměrováním starých ID (`web/data/id-aliases.json|.php`, ověřeno `tools/qa-card-ids.mjs`).
- **Kompletní přepracování LO vz. 37 typ B, autentické stropní vany B/D/E a architektonické detaily LO (PR #20, #25, #28–#36, #39–#47, #57):**
  - Autoritativní půdorys dle PO 11 pro všech 12 variant `B1/B2 × 80/90/100 × N/Z` (plynulý klín čelní stěny, kolmé křídlo, chodbička, výdechy dle roku výstavby `1937/1938`, S-kanál nasávání `R241A`, 4stupňová asymetrická vchodová střílna `R244`, ouško příčky, 45° zkosení pilíře, správné ukončení granátového skluzu).
  - Autentické zapuštěné stropní vany (`-10 cm` vana na zához + `+10 cm` obruba nad exponovanými stěnami, plynulé otevření na zasypaných stranách) u typů **B, D a E** včetně 2D CAD řezů a bezkolizního trávníku (`addOpenSideCurbedRoofLoft`, `addBasinGrassCap`).
  - Přesné mm kóty **`A-120`** z CAD výkresu (PR #36), zapínatelné chladicí drážky podlahy **`R 410`** (A, B, D, E), plná rohová výdřeva u A a B, zasunutá mříž `R238` (vůle `0,35 mm`) a sjednocené pravé panty dveří `R239` napříč LO, rovné podlahy u lomených variant.
- **Tisknutelná knihovna osádky, parita posádek, antikolize & vybavení po dílech (PR #42, #51):**
  - Sdílená 100 % vodotěsná knihovna detailních figurek vojáků bez mezer (`web/js/mesh/crew-library.js`); počet figurek odpovídá historické osádce na každém objektu, nulové kolize a autentické funkce/pozice včetně pozorovatelů u periskopů a odpočinku na palandách v TO (`tools/qa-crew-all.mjs`).
  - Export **„Vybavení zvlášť STL“** po jednotlivých dílech v ZIP archivu (`web/js/mesh/equipment-export.js`).
- **Synchronizace `leco-core` v1.0.0+12 (`8a9ad3e`), CI QA & vylepšení webu (PR #18, #19, #21, #23, #24, #32):**
  - Řezy *Lečalizuj!* striktně na 8mm mřížce mezi study a přeplátování řezů záhozu mimo spoje stropnice; sjednocená CI baterie `tools/qa-all.sh` (4 paralelní GitHub Actions joby + noční full battery, 17 QA sad).
  - Rozšířená hlášení chyb s Markdownem, až 3 přílohami screenshotů, předvyplněným měřítkem, skrytým polem buildu, náhledy 150 zn. v `chyby.php` a novou detailní stránkou `chyba.php` s listováním.

## 19. 12. 2026 — v1.3.0 — Sdílené LEČO jádro (`Vilda007/leco-core` v1.0.0), výchozí měřítko 1:48 a verze jádra v patičce
- **Sdílené jádro `web/js/leco-core/` (`Vilda007/leco-core` v1.0.0 @ `590b0d5`, #17):** vyčleněno 8 generických modulů (`polygon-ops.js`, `font-arial-black.js`, `bottom-stamp.js`, `cone-logo.js`, `stl-exporter.js`, `csg-manifold.js`, `legalize-core.js`, `legalize-slice-core.js`) do samostatného repozitáře [`Vilda007/leco-core`](https://github.com/Vilda007/leco-core) (`CC BY-NC-SA 4.0`).
- **Tenké ŘOP2STL adaptéry:** `web/js/mesh/legalize.js` a `legalize-slice.js` ztenčeny na opevňovací orchestraci (`korpus`/`horniPatro`/`strecha`/`záhóz`, periskopy `R246`, poklop `PK01`, měřítka `≤ 1:48`); původní cesty v `geometry/` a `mesh/` zachovávají re-exporty.
- **Sjednocení se `STL2LEČO`:** `leco-core` nově podporuje `legalizeMesh` (vč. `MeshBuilder`), `legalizeSliceMesh`, `hollowBottoms` (duté spodky s trubičkami/čepy), `treatAsSolid` a `bottomAntistuds` (`exposedBotSocketPts`).
- **Výchozí měřítko 3D modelů `1:48`:** sjednoceno napříč všemi 10 enginy, UI (`objekt.php`, `app-object.js`, `registry.js`) i 12 kartami TO — režimy *Lečalizuj!* a *Forma* jsou tak dostupné okamžitě po otevření karty objektu.
- **Identifikace verze `leco-core` v patičce & nástroje:** přidán manifest `web/js/leco-core/VERSION.json` (automaticky udržovaný `tools/sync-leco-core.py --pull`), zobrazení releasu a commitu `leco-core` v patičce webu přes `tools/deploy-ftp.py` i `tools/serve-web.mjs` a nová samostatná QA sada `tools/qa-leco-core.mjs` (17/17 PASS).

## 19. 12. 2026 — v1.2.0 — Manifold 3D CSG & LEČO akcelerace, Registr TO + GPS, zpřesnění typu C a identifikace verze v patičce
- **Sdílená 3D CSG vrstva `manifold-3d` WASM & přesné metriky tisku (PR #15):**
  - Nový modul `web/js/mesh/csg-manifold.js` (deterministické uvolňování WASM paměti `createCsgScope`, konverze `MeshBuilder <-> Manifold`, přesný CSG objem/povrch a odhad spotřeby FDM PLA filamentu) + refaktor `mold.js` a `pin-sockets.js`.
  - Neblokující přednačítání WASM na pozadí v `app-object.js`, nový štítek `#qa-volume-pill` s přesným objemem (`cm³`) a odhadem hmotnosti PLA (`~g` + detailní tooltip po dílech) i pro režim Forma.
  - Oprava 4 geometrických kolizí (zához řady A/A-šikmý/H-40, výřezy zvonů u `T-S 20`/`T-S 73`, pozice osádky A-180, límec `A-šikmý`) a přechod kolizních QA testů na přesné 3D Manifold CSG (`qa-csg-collisions.mjs`, `qa-turf-collision.mjs`, `crew-collision-check.mjs`).
- **Akcelerace a 3D CSG opravy Lečalizuj! Režimu 2 (PR #16):**
  - Sjednocení WASM singletonu (`globalThis.__rop2stlManifoldState`), předřazené CSG sjednocení podskořepin (`cleanUnionMeshCsg`), `wasm.triangulate` (zrychlení Režimu 2 o **1,7–2,7×**), jednoskořepinová 3D CSG fúze studů na klenutém záhozu, 3D CSG slepé anti-study na vlnitém plechu a CSG svařování osamocených dílků (při zachování pure-JS fallbacku) + odhad hmotnosti PLA v obou LEČO režimech.
- **LO vz. 37 typ C (C1 / C2) — geometrie 3D i 2D CAD výkresy:**
  - Obloukový vlnitý plech s předozadními vlnami a absolutním fázovým rastrem, betonová klenba navazující až do zkoseného rohu, čepy na betonové zdi a přesné CSG sokety s vůlí `0,2 mm`, otevřený vstup bez překladu až do horní hrany zdi.
  - Vějířovité 4stupňové schodiště bez vnějšího oblouku sjednocené přes SSOT (`computeStairwellGeometry`) v 3D modelu i ve všech 2D CAD výkresech (`Půdorys`, `Řez I–I'`, `Řez II–II'`).
- **Registr TO (`registr-to.php`), GPS & formuláře:**
  - Přidán Registr TO (602 objektů těžkého opevnění), sloupec Poloha s 10 486+ GPS odkazy na mapy.com, stránkování/hledání/filtry na `chyby.php` a `navrhy.php`, hlášení chyb na všech kartách vč. typu „GPS poloha“, katalogové stránkování, SEO/OG meta tagy a opravy PHP 4.3.8.
- **Deploy & identifikace verze v patičce (`deploy-ftp.py` v18):**
  - Všechny stránky webu zobrazují v patičce nasazený release, git build (s odkazem na GitHub), cache-buster stamp a datum + čas nasazení; `deploy-ftp.py` automaticky objevuje `data/objects/*.json` a deduplikuje upload seznam.

## 17. 12. 2026 — v1.1.0 — Dokumentační kartová vrstva webu: Hel + TO, Registr ŘOPíků, hlášení chyb a návrhy objektů
- **Karty databáze (1 003 objektů celkem):** 24 kart objektů na Helské kosě (region `pl-hel`; `hel-h01…h11` polské 1920–39, `hel-n01…n09` německé 1939–45, `hel-v01…v04` povojenné — nomenklatura `<lokalita>-<éra><nn>-<slug>`, `_meta` v `data/hel-opevneni.json`) a **953 kart objektů TO** z E-databáze opevneni.cz (`to-<id>`; úsek/podúsek/odolnost/stav/GPS/Zoomify výkresy; 3 objekty s 3D kartou zůstávají kanonické). Informační karty = status `docs` („Dokumentováno — 3D v přípravě“), generátory `tools/hel-cards.py` + `tools/to-cards.py`.
- **Registr ŘOPíků (`ropiky.php`):** 12 695 sledů z ropeiky.net v jednom indexu (`web/data/ropiky-index.json`, generátor `tools/ropiky-index.py`); filtry typ/provedení/sbor/stav + full-text, stránkování; každý řádek → kartu sledu na ropiky.net a **typový 3D model** (A→a-180, B→lo37-b, C→lo37-c, D→lo37-d, E→lo37-e, vz. 36→lo-vz-36, atypika→lo37-atypy).
- **Hlášení chyb + návrhy objektů:** formulář na každé kartě s 3D modelem (`js/hlaseni.js` → `formular-api.php`) a „Odeslat návrh ke schválení“ v modalu Přidat objekt; výpisy `chyby.php` / `navrhy.php` (noindex). Runtime NDJSON DB `data/.ht-*.ndjson` (\x1F, flock), hlášky → **issues repa** při zpracování (stav `issue #N` → `vyřízeno`). Bezpečnost: honeypot + timing + denní token (salt `.ht-*`), rate-limit 4/3 za 24 h, whitelisty, escape na výstupu (docs/KARTY-FORMULARE.md).
- **E-mail notifikace:** každý nový objekt/hlášení → `vilem@kuzelovi.cz` (plaintext SMTP AUTH na mail.don.cz:25 — PHP4-compat; CRLF normalizace DATA kvůli qmail 451 smtplf; tracer `data/.ht-maillog`).
- **Filtr katalogu:** „S 3D modelem / Bez 3D modelu“ (`#filter-model`) vedle regionu a kategorie.
- Dokumentace: [docs/KARTY-FORMULARE.md](docs/KARTY-FORMULARE.md) — nomenklatura, API kontrakt, bezpečnostní matice, zpracovací workflow (issues).


- **Notarizace DeusProof (v1.1.0):** certifikát [`6ef136bd-3782-4969-b937-09ae997c4b3d`](https://deusproof.com/verify/6ef136bd-3782-4969-b937-09ae997c4b3d), SHA-256 assetu `ca298574b82373463513766e54f1809aa092e831c9504654cdc12ea1ef74155e` (anchor pending_btc).

## 16. 12. 2026 — Cross-link STL2LEČO ( reciproční link dle STL2LEČO webu)
- Hlavička (`nav.main-nav`) a patička webu doplněny o odkaz na samostatný projekt **[STL2LEČO](https://github.com/Vilda007/stl2leco)** (`https://klepeto.kuzelovi.cz/leco/`) — zrcadlo linku na ŘOP2STL, který STL2LEČO web nese v hlavičce i patičce (Vilda 16.12.).
- README: řádek `Související projekt` v sekci Licence.

## 15. 12. 2026 — v1.0.0 — první veřejné vydání (git tag + GitHub Release) a notarizace DeusProof
- Git tag **v1.0.0** (commit `2fb0da6`) a GitHub Release s assetem `rop2stl-1.0.0.tar.gz` — SHA-256 `788ac72fdbb10784c24f000a408726ad1ac29497455275de5c7cb8445ea6eafe`.
- Notarizace **DeusProof** (proof of existence, hash-only — obsah nikdy neodešel z počítače): certifikát [`07bf3393-abfe-4114-984f-7810b52ed93c`](https://deusproof.com/verify/07bf3393-abfe-4114-984f-7810b52ed93c) (handle Klepeto; RFC 3161 podpis, Bitcoin anchor usadí v horách hodin).
- STL2LEČO (samostatný projekt z jádra ŘOP2STL) vydává v1.0.0 paralelně, viz [Vilda007/stl2leco](https://github.com/Vilda007/stl2leco).
## 13. 12. 2026 — Stavebnice LEČO & Lečalizuj! (přejmenování + striktní geometrické invarianty) + dvě varianty H-40/16/A-120 (1937 vs. PAO s poklopem)
- **Odstranění ochranných známek (LEČO / Lečalizuj!):** veškeré uživatelské rozhraní, kusovníky (BOM), ZIP archivy, statistiky (`web/statistiky.php`), QA výpisy i dokumentace (`docs/LECALIZUJ.md`) používají výhradně pojmy **stavebnice LEČO / LEČO kostičky / LEČO systém / Lečalizuj!** (při zachování zpětné kompatibility starých URL parametrů `?legalizuj`/`?legmode`/`?legstudy` a názvů JS modulů).
- **Garantované invarianty Lečalizuj! v obou režimech (`legalize.js`, `legalize-slice.js`, `polygon-ops.js`, `a180-builder.js`, `lo37-c.js`, `lo37-atyp.js`):**
  - **Povinné propojení & 1:1 bijekce (`zeroConn = 0, unmatedCovered = 0`):** každý dílek má `≥ 1` spoj stud ↔ anti-stud; každý horní dílek pokrývající spodní stud má vyražený protějšek anti-stud; 2D půdorys všech studů leží uvnitř řezu paty dílku (`outsideStuds = 0`) a 3D objem anti-studů uvnitř tělesa (`exposedSockets = 0`).
  - **Matice 4 stavů `Zához stropu` × `Study na střeše`:** zához stropu je generován i při Lečalizaci, sedí objemově přesně nad stropnicí (bez přesahů za okraje), zachovává otevřené otvory na periskopy a horní study vykreslí pouze při zapnuté volbě **Study na střeše** (jinak hladké horní plochy vč. hladkých dlaždic/kostek v Režimu 1).
  - **Šikmé, lomené a vlnité varianty (`A-180 ll/lp`, `A-sikmy`, `C1/C2-plech`):** Režim 1 nasazuje mírné klínovité dílky `slope1` (`3,2 mm`) + utěsnění šikmých spár; Režim 2 zavádí homeomorfní shear a vodotěsné `sliceShell` s per-component víčkováním, union-depth ray-casty a tětivovým kolapsem `collapseCollinearRing` → **99,2–100,3 %** zachovaného objemu s `0` děr a `0` odpojených dílků.
  - **Samostatné tisknutelné periskopy `R246` v Režimu 2:** stropnice dostane slepou šachtu, periskopy se exportují zvlášť se spodním čepem užším než otvor ve stropnici i v záhozu.
- **Dvě varianty atypu `H-40/16/A-120 (Sušice–Kašperské Hory · štola 80/180)` (`lo37-atyp.js`, `h-40-a120.json`, `h-40-a120-pao.json`):**
  - **1937 původní (`H-40-A120`):** štola `80 × 180 cm` neústí svislou šachtou, ale pokračuje v konstantním průřezu a končí **prostým vodorovným otvorem `80 × 180 cm`** vedle pravé střílny (mimo 60° vějíř).
  - **Poválečná úprava PAO (`H-40-A120-PAO`):** varianta se svislou šachtou `80 × 80 cm`, stupňovitým betonovým osazením (rantlem) a **samostatně tisknutelným ocelovým poklopem na dvou pantech (`parts.poklop`, v Režimu 2 díl `PK01`)** uloženým naplocho na `Z = 0` a otevíratelným v 3D náhledu (`0° / 55° / 115°`).
- **Úvodní stránka & UI (`web/index.php`, `web/objekt.php`, `web/style.css`, `web/js/app-object.js`):**
  - Do úvodního bloku vpravo vedle textu na `index.php` doplněn 3D náhled rozstřeleného řopíku (`web/hero-preview.jpg`, odkaz na kartu `A-180`).
  - Tlačítko **🧱 Lečalizuj!** obaleno `#btn-legalize-wrap` (`pointer-events: none` na `:disabled`), aby spolehlivě zobrazovalo tooltip `"funguje pouze od měřítka 1:48 a výše"` i v neaktivním stavu.

## 13. 12. 2026 — H-40/16/A-120: oprava trasy štoly 80/180 dle dobového půdorysu + svislá šachta u pravé střílny
- **Oprava geometrie štoly 80/180 (`web/js/engines/lo37-atyp.js`):** podle archivního půdorysu H-40/16 z r. 1937
  byla původní přímá chodbička dozadu (`−Y`) nahrazena věrnou **tříúsekovou štolou o světlém průřezu 0,80 × 1,80 m**:
  1. úsek navazuje přímo na týlový vchod `R238` a vede doprava (`+X`) podél týlové stěny (`y = −3,45 m`),
  2. úsek obchází pravé týlové zkosení (`+X, +Y`),
  3. úsek vede rovně podél pravého boku až k **svislé výstupní šachtě `0,80 × 0,80 m` těsně vedle pravé střílny**
  (zcela mimo její `60°` palebný vějíř). Monolitní 2-manifold polygonová skořepina (v režimu `interior` i `exterior`,
  čisté *Lečalizuj!* Režim 1 i Režim 2 s `unsup = 0, unresolved = 0`), svislý žebřík, otevřený poklop, protiatomové dveře a trubka `Ø 0,30 m`.
- **Univerzální oprava pantů a otevírání vnitřních pancéřových dveří R239 napříč všemi ŘOPíky LO vz. 37 (`A-120..A-220`, `B1`/`B2`, `D1`/`D2`, `E`, `Atypy`):**
  při pohledu z venku do chodbičky (směr k nepříteli) leží dveře R239 vpravo (`+X`), mají panty **u týlové stěny (`yRearIn + wallClr`)**
  a otevírají se o 90° dovnitř **směrem k týlové stěně** (`closedAngle = +π/2`, `swingSign = -1`). U typu `B1` bylo odstraněno
  zrcadlení vchodového jádra (odpovídá archivnímu plánu `lo37-typ-b.jpg`), u `D1`/`D2` doplněn rovný úsek zadní stěny pro sklopení
  křídla, u `A-180` výřez výdřevy za dveřmi a sjednoceny půdorysy CAD SVG i nový 15-konfigurační audit `R239` v `tools/qa-lo-all.mjs`.
- **Synchronizované 2D CAD výkresy SVG:** vlastní `renderH40PlanSVG`, `renderH40Section1SVG` a `renderH40Section2SVG`
  zobrazující trasu štoly 80/180, šachtu `80×80` u pravé střílny i 60° palebné vějíře.

## 13. 12. 2026 — NOVÝ OBJEKT H-40/16/A-120 (Sušice–Kašperské Hory) + korekce pantů vnitřních dveří R239
- **Nová karta / engine-varianta lo37-atyp → atypType H-40-A120:** atypický A-120 (dvoustřílnový, 120°, N)
  nad hlavní cestou Sušice–Kašperské Hory; A-120 base SSOT (angleDeg 120 [DENK/KST]) + **přístupová chodbička**
  (L-tvar dle anotovaného plánu ownera: odbočka u pravého roku týlní stěny → 1. úsek ven, 2. úsek podél pravého boku; průchod 0,80×1,80 m [plán H-40/16 „štola 80/180“]; stěny 0,30 [≈FOTO]) +
  **poválečná protiatomová vstupní šachta u pravé střílny** (1,40×1,40×1,85 [≈FOTO], ocelové dveře, poklop, žlutá větrací
  trubka Ø 0,30 [≈FOTO]). Fúzovaný přístavek v jednom watertight korpusu (překrývací disciplina ≥5 cm,
  bez tečných/koplanárních ploch); QA nová sada tools/qa-h40.mjs (17/0 PASS) — pasáž, šachta, trubka,
  vodotěsnost dílu, plán/rezy. Plán 1937 + foto archivovány v docs/plany/h-40/. Karta
  web/data/objects/h-40-a120.json (status ready, defaults atypType=H-40-A120, hideSwitchers).
  [FOTO] owner + plán 13.12.2026.
- **Korekce R239 (Vilda 13.12. 16:43):** vnitřní pancéřové dveře = panty **vpravo při pohledu z venku**
  (x = −(r239RoomX+wallClr)), list ZAVŘENÝ napříč komorou (closedAngle 0), otevřené se sklápějí **dozadu
  k týlové stěně** (swingSign −1 → 90° = list podél týlní stěny). Aplikováno v obou spec-cestách
  (baseline 180° i angled A-120..220); crew-collision PASS, qa-a180 ALL PASS, qa-viewer 25/0.

## 13. 12. 2026 — Lečalizuj!: study na střeše a záhozu (po povrchu, fúzí) + striktní interlock audit
- **Volba „Study na střeše" doplněna o top povrch:** study na stropnici (interiér) i na záhozu. Na sklonném
  povrchu (trávníkový dome, betonové terasy) se kolíky **fusují addLimbem** na bodech globálního 8 mm gridu
  (zapuštění 1,0 mm, výstupek 1,75 mm) s prstencovým testem 9 paprsků (same povrch ±0,3 mm, pevné 2,0 mm pod) —
  vyřadí to svahy i periskopové věže bez jediného dalšího řezu objemu. Zához se teď lečalizuje od 1,6 mm
  (1:87 dřív trávu vynechal úplně). Čísly: 1:87 +10/11, 1:48 +36/36, 1:35 +73/75 top-studů na střeše/trávě;
  vol objemu = jen nové kolíky (věže vcelku).
- **Striktní interlock audit:** každý stud spodního dílku musí mít protější antistud na díle nad sebou
  (`kit.interlockAudit = {repaired, unresolved}`); chybějící se automaticky doružou carvem souběžného spodku,
  nezvládnutelné = ⚠ hláška ve stavovém řádku panelu i v diagu. Stav na všech 6 konfiguracích: `0 neřešených`.
- **Diagnostika kitu (?diag=1):** hláška `lecalizace (slice): dílky=N top-study=M, vrstvy=K, stud ✓/✗, interlock ✓/⚠`
  (v bricks módu počet zelených dílků) — snadné ověření stavu kitu přímo v mobilním 3D.
- **Opravené regrese z tohoto dne:** duplicitní vystavení trávy (submesh partu i samostatný part) — sudá parita
  ray-hitů zahodila voxelfill celého dome (díra uprostřed záhozu); stud kandidáti validovaní proti plášti místo
  dílku + degenerovaný řez v top rovině (study na střeše = vždy 0); zkoumaná varianta syntetického top-řezu
  amputovala periskopové věže (revert, fúze po povrchu). Podrobný rozbor: docs/LECALIZUJ.md.

## 12. 12. 2026 — Lečalizuj!: kompenzace smršťování materiálu (posuvníky stud / anti-stud) + kalibrační sada kostiček
- **Dva posuvníky na panelu „🧱 Lečalizuj! — Stavebnice LEČO“ (`web/objekt.php`, `web/js/app-object.js`):**
  - **Průměr studu (čuplíku):** `4,50–5,00 mm` po `0,05 mm`, výchozí `4,80 mm`.
  - **Průměr anti-studu (dírky):** `4,50–5,00 mm` po `0,05 mm`, výchozí `4,90 mm`.
  - Okamžitý přepočet 3D náhledu i všech exportovaných STL desek, vrstev, dílků, BOM a ZIP v **Režimu 1** (`legalize.js`) i **Režimu 2** (`legalize-slice.js`); zvolené hodnoty se ukládají do `localStorage` (+ tlačítko resetu na `4,80 / 4,90 mm`).
- **Tlačítko „🧪 Kalibrační sada kostiček“ (`buildLegoCalibrationPlateMm` v `web/js/mesh/legalize.js`):** generuje 100 % vodotěsný STL plát (`111,8 × 36,8 × 3,2 mm`, 12 kostiček `2×2` na `Z = 0`):
  - řada 1: 6× kostička `2×2` se study `4,5–5,0 mm` (`1,5 mm` základna + `1,7 mm` stud = `3,2 mm`),
  - řada 2: 6× protikus `2×2` s anti-study `4,5–5,0 mm` tištěnými **dírami nahoru** (`3,2 mm` výška, hloubka děr `2,0 mm`),
  - každá z 12 kostiček je zespodu negativně označena vyraženým nápisem `4,5`..`5,0` (`0,45 mm`).
- **QA (`tools/qa-legalize.mjs`):** přidána sekce 5 ověřující přesné průměry studů/děr, extrémní kombinace posuvníků i všech 12 kostiček + plát kalibrační sady.

## 12. 12. 2026 — Lečalizuj! Režim 2: nulová tolerance převisů ve vzduchu (C-180 & všechny objekty)
- **Skutečná styčná rovina pater (`findShellContactZ`) + vykrajování samic bez ořezu převislého kšiltu (`carveSocketsIntoCoplanarBottom`) v `web/js/mesh/legalize-slice.js`:** správně detekuje kontaktní rovinu `korpus ↔ strecha` i u objektů, jejichž stropnice převisá okapní hranou pod úložnou rovinu stěn (C-180 `1,84 m` vs. `1,90 m`).
- **Invariant fyzické opory každé komponenty (`analyzeMeshComponentsWithJoints` + `adjustInternalZCutForOverhangs`):** každý dílek i každá jeho konstrukční komponenta nad vrstvou 1 musí mít zespodu alespoň 1 LEČO samici (žádné plovoucí dílky nad 180° štěrbinovou střílnou — vykonzolované nadpraží se automaticky sloučí do nosných bloků zakotvených na zadní/bočních stěnách); vnitřní horizontální řezy se vyhýbají odřezávání tenkých převislých okrajů.
- **C-180 betonová střelecká rampa (`web/js/engines/lo37-atyp.js`):** vetknuta `40 mm` do obvodového parapetu (`rIn + 0.04`) namísto 5 mm mezery, takže je s korpusem jednolitě spojena.
- **QA (`tools/qa-legalize.mjs`):** doplněny testy C-180 (`1:48`, `1:35`, `1:24`, interiér i exteriér) a přísný invariant `unsup=0, unsupComp=0` (**188 / 188 PASS**).

## 12. 12. 2026 — Atyp C-180 (Vranov) kompletně přepracován dle výkresů a fotek: plynulá 180° půlkruhová štěrbinová střílna
- **Podklady (`docs/zdroje/c180-tk-vz724/c180-tk-01..07.png` — zaměření V. Pažourek 2007, 5/1201 Oslnovice & Brno/5/1214 Bítov):**
  - Půdorys D-tvar (`3,50 × 3,00 × 2,80 m`, půlkruh `R = 1,75 m`, stěny `0,40 m`, interiér `R = 1,35 m`), přímý zadní vchod `0,70 × 1,42 m` bez krycí zídky a bez dalších otvorů či periskopů.
  - **Plynulá nepřerušovaná 180° půlkruhová štěrbinová střílna** bez sloupků (vnitřní výška `310 mm`, spádované nadpraží s okapní hranou venku `290 mm`, parapet s ozubem `+340 mm` nad prkny).
  - **Vykonzolovaná půlkruhová střelecká rampa (`800 mm`)** se zkoseným spodním náběhem, **18 segmentovými prkny (`50 mm`)** a **TK vz. 7/24 (Schwarzlose)** na polní trojnožce ve střední palebné výšce `450 mm` (`z = 1,70 m`).
  - **2dílný interiér:** `korpus` (`0..1,90 m`) + oddělávací stropnice s vykonzolovaným 180° nadpražím a obrubou střechy (`strecha`, `1,84/1,90..2,80 m`); synchronizované CAD SVG výkresy (*Půdorys*, *Řez I–I'*, *Řez II–II'*).
  - **QA (`tools/qa-lo-all.mjs`):** přidán 5-úhlový 3D ray-cast (`-75°..+75°`) ověřující volnou průstřelnost celé 180° štěrbiny (0 zásahů) + plné nadpraží a parapet.

## 12. 12. 2026 — „🧱 Lečalizuj!“ v2: 2 režimy (vícedílné LEČO + přesný LEČO řezač bez děr), měřítka ≤ 1:48
- **Povoleno pro všechna měřítka `1:48` a větší (`scaleDenom <= 48`):** včetně ručně zadaných velkých měřítek (`1:32`, `1:24`, `1:16`…) přes `isLegalizeScaleAllowed()`.
- **Režim 1 — Pravé LEČO dílky (`web/js/mesh/legalize.js`):** přechod na **3× jemnější destičkovou mřížku (`8,0 × 8,0 × 3,2 mm`)** s kompletní sadou autentických 100 % vodotěsných LEČO dílků:
  - kostky (`9,6 mm`): `1×1..1×8`, `2×2..2×8`,
  - destičky (`3,2 mm`): `1×1..1×8`, `2×2..2×8`, `4×4`, `4×6`,
  - 45° střešní šikminy (`9,6 mm`, hloubka 2 výstupky, horní výstupky na hřebeni): `1×2..4×2` ve všech 4 směrech,
  - nízké šikminy (`6,4 mm`, 2 destičky): `1×1..1×4` ve všech 4 směrech.
- **Režim 2 — Přesný tvar rozřezaný na LEČO dílky (`web/js/mesh/legalize-slice.js`):**
  - Topologický half-space řezač s cache hran `{min(ia,ib), max(ia,ib)}`, řetězením smyček podle celých ID vrcholů (`stitchDirectedLoopsById`), klasifikací vnořených pod-těles podle skutečného znaménka plochy (`buildPolygonHierarchy`) a kolineárně-bezpečnou triangulací vík (`triangulateCapWatertight`) → **0 T-spojů, 0 zahozených dílků, zachování objemu 99,1–99,7 %**.
  - Jednotný stoh pater i stropnice (`korpus → horniPatro → strecha`) s přesnou souosou LEČO spárou pod stropnicí, plošná detekce hlavní výšky střechy (`findMainRoofTopZ`), doplnění konektorů na osu tenkých stěn a automatické slučování okrajových odřezků (`sliceBandGuaranteedConnected`) → **0 odpojených dílků (`noBot=0, noTop=0, floating=0`)**.
- **Exporty a UI (`app-object.js`, `objekt.php`):** přepínač režimů, 3D rozstřel, krokový návod, BOM s počtem samců/samic, tiskové desky STL na `Z=0` i čistě klientský ZIP archiv (`STORE + IEEE CRC32`).
- **QA (`tools/qa-legalize.mjs`):** **140 / 140 PASS** napříč 7 objekty (`A-180 1:48/1:35/1:24`, `LO37-D1`, `LO37-C1`, `LI/27/A-140Z`, `TO-Srub`), CRC32 ověřeno přes Python `zipfile.testzip()`. Dokumentace v [docs/LECALIZUJ.md](docs/LECALIZUJ.md).

## 11. 12. 2026 — Podpora vývoje (QR), typ D s uchem, 3. řádek URL na razítku, 3dílný split dvoupatrových objektů & AI skill
- **Podpora vývoje:** přidán QR kód (`web/podpora-qr.jpg`) a text podpory do `web/objekt.php` a `README.md` (včetně zařazení do `tools/deploy-ftp.py`).
- **LO vz. 37 typ D (`web/js/engines/lo37-d.js`):** přepracován dle měřítkových plánů s autentickým bočním ochranným uchem (`D1` vpravo / `D2` vlevo, `+1,40 m N / +1,35 m Z`).
- **Spodní razítko 3. řádek (`bottom-stamp.js`, `a180-builder.js`, `lo-shared.js`):** doplněn 3. řádek s webovou adresou `https://klepeto.kuzelovi.cz/rop/` na všechny modely; přidán hero náhled `web/og-preview.png` do `README.md`.
- **3dílné vertikální dělení všech dvoupatrových objektů (`to-srub.js`, `to-konkretni.js`, `to-tvrz.js`, `lo37-atyp.js` `LI/27/A-140Z`):** řez na `zSplit = zLowerTop - tSlabLow` na `1. dolní patro`, `2. horní patro (vč. stropu dolního patra)` a `3. stropnici` + vytahovací pancíře (`parts.pancir`) + BFS test dosažitelnosti všech zvonů/kopulí/věží (`tools/qa-bell-reachability.mjs`, 101/101 PASS).
- **Robustní panty dveří a mříže (`R238/R239`) integrované v korpusu**, statistiky stažení s prefixem modelu (`A-180|N|…`), oprava dispozice `LI/27/A-140Z`, kompletní sjednocení cache-busterů a vznik projektového AI skillu [`.agents/skills/rop2stl/SKILL.md`](.agents/skills/rop2stl/SKILL.md) + [`AGENTS.md`](AGENTS.md).

## 11. 12. 2026 — LEČO varianta podlah (studs pro figurky) + statistiky návštěvnosti/stažení (všechny objekty)
- `web/js/geometry/polygon-ops.js`: `LEGO_PITCH=8`, `LEGO_R=2.4`, `LEGO_H=1.7`, `LEGO_MARGIN=4.0` a
  `addLegoFloorTop(mb, outerCCW, holeCWs, z, lego)` — výstupky na 8 mm mřížce, přeskakují se u stěn a otvorů
  (4 mm), kroužky studů vařené jako otvory do horní stěny podlahy (100% watertight).
- Motory (lo36, lo37 B/C/D/E/atyp, to-srub, to-tvrz, a180-builder): podlahový horní korek (studená stěna podlahy) volá
  `addLegoFloorTop(..., spec.opts.lego)`; při `lego=true` se vybavení na podlaze (stoly/bedny/posádka/
  ventilátor/výdřeva) vypne (kolizní); cache-busting `?v=202612111322` na všech konzumentech.
- QA: `tools/qa-lego.mjs` (nové) **70/70** watertight PASS (interior i exterior); regresní
  `tools/qa-lo-all.mjs` **151/151** PASS. UI: checkbox „🧱 LEČO podlahy“ v `objekt.php` (interior-only),
  query param `lego=1`.
- Statistiky: `web/api/stats.php` (`act=v|d|s|t`) + `web/statistiky.php` (TOP karty/díly/konfigurace s CSS
  bary, odkaz v patičce) — počítání anonymní sha1(IP+UA) s proxy-aware reálnou IP (X-Real-IP → XFF →
  REMOTE_ADDR), dedup zobrazení 30 s / stažení 10 s, uložiště `../rop-stats/.ht-stats.pstore` (mimo
  nasazený podstrom, `.ht-` prefix = direktní 403), celé PHP 4.3.8 kompatibilní (hand-built JSON
  jt_json/jt_esc, flock, atomický rename; žádné ??/?:/type hints/json_*/__DIR__ — hosting PHP 4.3.8
  ověřeno produkčním probe).
- TO srub: pokračování regroupu „strop spodního patra se zvedá s bojovým patrem" (dno bojového patra =
  spodek stropu, `slabStairHole`, razítka) — WIP: horní díly zatím NEvodotěsné (QA 370/9), hotová větev
  nese i LEČO podlahy; `tools/qa-to-srub.mjs` opraven broken řádek (missing comma).

## 8. 12. 2026 — Lom čela dle rozevření [KST] implementován v SSOT (parametr angleDeg)
- Sekce „Lom čela / rozevření v plánu [KST]" v docs/ANALYZA-A-typu.md: křídla čela se v půdorysu stáčí o
  `frontWingTilt(R) = (R−180)/2`° zrcadlově (chevron), override `{160: 20}` (měřeno ≈±20°). Ověření: A-200 ±10,4/11,1°,
  A-220 ±20,0°, A-120 ≈±30° (magnitude); A-140 NEZMĚŘENO (vzorec −20°); svislé posuny beze změn dle [DENK]/[KST].
- SSOT `web/js/geometry/lo37-a.js`: nový export `frontWingTiltDeg()` + `FRONT_WING_TILT_OVERRIDES`; shear křídel
  za lomem na ±halfWBody uvnitř `buildOuterRing()` (ΔY = (|x|−halfWBody)·tan(tilt)); `spec.variant.frontWingTiltDeg`.
  **A-180 bit-identická** (baseline hash /tmp/lo37-a-baseline2.json, `tools/check-lo37-a-baseline.mjs`, SHA 09e52c4d…) —
  QA A-180 v16 ALL PASS (38/38). Střední díl čela rovnobězný s osou; interiér beze změn.
- Sanity `tools/render-a-variants.mjs` A-140/160/200/220: ALL PASS 4/4 (tilt dle KST, bbox D ∈ [depth, depth+shear],
  shear < hloubky ucha, 0 NaN, watertight) + STL/SVG regenerovány do `renders/` s lomeným půdorysem.
- Banner na variantních kartách (`web/js/app-object.js`) nahrazen informací „Půdorys dle [KST]: lom čela … implementován".
- Pozn.: A-120 (čelo 5,00 < šířka tělesa 5,86 m) nemá mimo těleso žádná křídla → lom se v půdorysu neprojeví;
  A-120 zůstává pending-verify (job 20.12.2026 20:15).

## 8. 12. 2026 — [KST] A120N: čelo A-120 číslicově potvrzeno (mini-cropy 600 dpi)
- Řetězec čela **236 + 263,5 = 499,5 cm** přečten číslicově ve všech hodnotách (mini-cropy, Lanczos 2–5×) → čelo A-120 = **4,995 m**; rodinná tabulka aktualizována (A-140 6,95 … A-220 8,70 beze změny).
- Svislé kóty **50/50/80 cm** (→ 0,50/0,50/0,80 m) na plánu číslicově potvrzeny; jímka 25/…/45 v souladu; armatura R245 + 1×h7/1×h22 kontext ✓.
- NEPOTVRZENO (NEHÁDÁNO): kóta „?,15“ (první číslice 2/5 neurčitelná — kandidát interiér 2,15), vstupní „0,65“ (čteno jen „66“), hloubka 3,45 na půdorysu nekótována. Detail docs/ANALYZA-A-typu.md.

## 8. 12. 2026 — 3D viewer: robustní fallback, když WebGL nevyjde (mobilní Chrome)
- Na kartě i ve fullscreen `new WebGLRenderer()` háznel neodchycenou výjimku → celá `initObjectPage()`
  umírala a plátno se vůbec nevytvořilo (pozorováno na mobilním Chrome, reprodukováno v headless CDP
  mobilní emulaci: „Could not create a WebGL context… BindToCurrentSequence failed").
- Fix (web/js/app-object.js): 3 kaskádovité pokusy rendereru (antialias+preserve → antialias →
  low-power bez preserve); při úplném selhání se stránka NEZRUTÍ — fallback obsah v #scene-3d
  (vysvětlující hláška + button „Zkusit 3D ve fullscreen"), výkresy/rozměry/STL dál fungují;
  renderer/controls/Resize/loop jsou null-bezpečné; `webglcontextlost` handler přepne na fallback.
- QA A-180 v16: ALL PASS (38/38) — geometrie beze změny.

## 8. 12. 2026 — rodina A-XXX: karty + STL + SVG rovných variant A-140/160/200/220
- Parametrické generování ze SSOT `web/js/geometry/lo37-a.js` (VARIANTY_A, [DENK]): nové `tools/render-a-variants.mjs`
  generuje exterier/korpus/střecha/mříž+dveře STL 1:87 N + SVG (Půdorys, Řez I–I', II–II') pro A-140, A-160, A-200,
  A-220 → `renders/aXX-n-1_87-*.stl|svg` + sanity report `renders/a-variants-sanity.json`.
  - Sanity: bbox = čelo/hloubka dle VARIANTY_A (A-140 6,95 · A-160 7,40 · A-200 8,40 · A-220 8,70 × D 3,45 m),
    watertight 100 %, 0 NaN/undefined v SVG — ALL PASS 4/4 variant.
  - A-180 NEzměněna (pilotní, QA `tools/qa-a180.mjs` ALL PASS). A-120 NEgenerována — čelo 5,00 m čeká na ověření
    ([DENK] pending-verify).
  - Stropní deska rovných nezesílených (N) = **0,60 m**, zesílené (Z) 1,00 m [KST/VUA] — dle provedení v SSOT.
- Karty: `web/data/objects/a-140.json` … `a-220.json` (schéma dle pilotní A-180, čela [DENK]) + záznamy v
  `web/data/catalog.json` + `generator.angleDeg/faceWidthM/depthM` aplikované v `app-object.js` do SSOT state
  (karty `objekt.php?id=a-140` atd.).
- **Osádka bez rozestavení (TODO):** pozice figur v SSOT `spec.crew` jsou kolizně validovány pouze pro A-180;
  umístění střelce závisí na rozevření — pro ostatní varianty NESMYŠLENY, do 3D ani karet se neumisťují
  (`generator.crewPlaced=false`); historický počet 7 mužů platí dál. Rozestavení čeká na ověření pozic.
- Deploy na FTP NEbyl proveden (jen commit+push; deploy zadává Vilda zvlášť po kontrole).

## 8. 12. 2026 — Three.js 0.187 + ochrana kamery (oprava zoom v Chrome)
- 3D prohlížeč: three 0.160.0 → **0.187.0** (importmap v objekt.php i preview-a180.html). r160 OrbitControls měl známou třídu bugů pointer-handlingu (Chromium/Wayland: rotace tažením se může přepnout do pinch/dolly cesty = „rotace = zoom", druhá rotace kamera vleze do modelu = zmizí). r187 má kompletně přepsané zacházení s pointery.
- app-object.js: `controls.minDistance`/`maxDistance` dynamicky z rozměrů objektu (0,45×–4,5× rozpětí) — patologické dolly už nemůže model „ztratit".
- Ověřeno v Chromium: drag = rotace, 17× kolečko přez staré limity = model viditelný, 0 konzolových chyb (lokálně i na živé karte).

## 8. 12. 2026 — v19 — osádka A-180 doplněna na historických 7 mužů
- **Pravidlo ownera (Vilda 8.12.2026): počet osádky vždy dle historického stavu objektu — platí pro VŠECHNY objekty katalogu.**
  - `spec.crew` v SSOT `lo37-a.js`: velitel (periskop vlevo), 2× střelec R245, 2× nabíječ střílny, sluha ventilátoru R244, svědek pravého periskopu R246; pozice výrazů rel. k `yFrontIn`/`yEmbrAxis` → platí ve stejném poměru pro provedení N i Z.
  - Nový deterministický QA nástroj `tools/crew-collision-check.mjs` (Møller tri-tri): kolize figur vs. korpus/kov/výdřeva/nábytek/dveře+mříž (dveře 0°/90°), vzájemné odstupy figur; **kontaktní toleranční model** (PEN_TOL 1,5 mm; kov výš >1,05 m = ruce na lafetě/zbrani povoleny do 30 mm — [FOTO] střelci), FIG_GAP 5 cm bbox.
  - 3 nové figury rozmístěny grid-scanem volného interiéru (1250 kandidátů pod tri-tri kontrolou vs. celé vybavení vč. dveří 90°); wiring do QA (`qa-a180.mjs`: N/Z × dveře 0/90 — ALL PASS).

## 8. 12. 2026 — nový pramen `[MOS]` — Modely opevnění.cz (tvarová reference)
- Pokyn Vilda: uložit jako zdroj informací (fotografií modelů) https://www.modely-opevneni.cz/interaktivni-pruvodce-byberem/ — modely jako reference správného tvaru.
- Strojeově zmapováno: Heureka feed `products.xml` (864 produktů) + mapování `pruvodce.xml` (530 variant) + wizard `lo-wizard.js` → **kompletní rodina typ A: A-120..A-220 × N/Z (10 objektů) + 4 atypické lomené** (A-120Z lomený vlevo, A-140Z VII/LI/27, A-160Z III/10/3114, A-160Z XXXVI/41), měřítka 1/16–1/144, fotografie per měřítko.
- Nový index `data/mos-modely-opevneni.json` (16 objektů, URL + foto per měřítko), `data/typ-a-180.json` rozšířen o `zdroj_reference_tvar [MOS]`, METODOLOGIE: štítek `[MOS]` = **tvarová/siluetová reference, nikdy rozměrový pramen** (sladěno se zásadou o komerčních STL).

## 8. 12. 2026 — zmapována celá archivní série plánů LO (`[VUA]`) + nástroj `vua-fetch.py`
- **Prohledán celý fond ŘOP (NAD 960) ve VHA Badatelně (2 866 jednotek)** — nalezena kompletní
  plánová dokumentace lehkého opevnění: **kartony 571–579 = LO vz. 37 typ A, 76 jednotek**
  (všechna rozevření A-120..A-220 × provedení rovný/lomený/zesílený/lomený zesílený; ~7,2 GB) a
  **kartony 584–587 = LO vz. 36, 26 jednotek** (B1/B2 pro odolnosti 80/90/100 cm; C1; C2; D1; E; E zesílený;
  ~2,6 GB) — soubory titulních indexů, desek souprav, plánů/řezů/armaturních listů.
- **Nový `data/vua-plany-lo.json`:** strojově čitelný index 102 jednotek (unitId, karton, poř. č.,
  soubory s přímými download URL, citační blok). **`data/vua-plany-to.json`:** index 20 jednotek TO
  B-S (kartony 582–583, ~1,2 GB; pro budoucí katalog TO).
- **Nový nástroj `tools/vua-fetch.py`:** `index` (přegenerování indexů z API Badatelny),
  `download [--kartony …]` (resumable download PDF do `data/vua/<karton>/<slug>/`, delay 0,25 s),
  `status`. PDF jen lokálně (`.gitignore`), do repa patří index + nástroj.
- **`data/typ-*.json`:** `typ-vz36` (zdroj_archiv, 26 jednotek k584–587), `typ-b/c/d/e`
  (zdroj_archiv_nalez — designace B1/B2 × 80/90/100, C1/C2, D1, E/Ez; rodina vz. 36/37 potvrdit
  ownerem dle obsahu), `typ-a-180` (zdroj_archiv_fond — série k571–579).
- **A-180 typ E:** chybějící rozměry typ E lze nyní měřit přímo z archivních souprav (k587 poř. 4–5).

## 8. 12. 2026 — nový primární pramen: archivní originál `[VUA]`
- Do metodologie a dat doplněn odkaz na **digitalizovaný originál plánové dokumentace A-180**
  z roku 1937: VHA Badatelna, fond Ředitelství opevňovacích prací (NAD 960), karton 574,
  poř. č. 1 „Plány lehkého opevnění, typ A - 180" (1937) — volně přístupné:
  <https://vuapraha.cz/badatelna/fondy/1/b6303256-7a34-4557-9f0a-5556de819e17>.
- **Nový soubor `data/vua-a180-plany.json`:** strojově čitelný index 27 digitalizovaných PDF
  (signatura 2995–3016 vč. a/b) s přímými download URL (file API ověřeno 8.12.2026, přístup volný) —
  obsahuje titulní index, desky souprav („A-180 Souprava 44", výkresy č. 11–23) a výkresy.
- `data/typ-a-180.json`: nový blok `zdroj_archiv`; nový štítek `[VUA]` v
  [docs/METODOLOGIE-A-PRAMENY.md](docs/METODOLOGIE-A-PRAMENY.md) — primární originál,
  nadřazen `[DENK]`/`[KST]` (užitečné pro rozření sporů a kot bez kopie).

## 8. 12. 2026 — v18 (live na klepeto.kuzelovi.cz/rop/)
- **Spodní negativní razítko na každém modelu (`web/js/geometry/bottom-stamp.js` + `font-arial-black.js`):** každý generovaný model (v režimu *Exteriér* i na *Korpusu* v režimu *Oddělávací střecha*) nese zespodu na ploše `Z = 0` negativní propad **přesně 0,50 mm** (ve výsledném měřítku tisku, automaticky omezeno pod tloušťku podlahové desky) vygenerovaný pravým vektorovým fontem **Arial Black** (103 glyphů vč. české diakritiky):
  - 1. řádek: **`KLEPETO`**
  - 2. řádek: přesný typ objektu (např. **`LO vz. 37 — A-180 - N`** / **`LO vz. 37 — A-180 - Z`**)
- **Znovupoužitelná architektura pro celý katalog:** modul `addBottomCapWithStamp()` automaticky centruje, orientuje pro normální čtení zleva doprava při pohledu zespodu (bez zrcadlení), kontroluje bezpečný odstup od okraje základny a generuje 100 % vodotěsnou topologii včetně vnitřních ostrůvků (`O`, `P`, `A`, `0`, `8`, …).
- **QA v18:** `38/38` vodotěsných STL (`bnd=0, nm=0`), `12/12` kontrol (včetně nového testu `R6` ověřujícího přesnou hloubku propadu `0,50 mm` pro `N` i `Z`), `0 NaN` v SVG.

## 7. 12. 2026 — v17 (live na klepeto.kuzelovi.cz/rop/)
- **Výklenek pro ventilátor R244 a střílnu R241A (`malé zídky`):** po obou stranách centrálního výklenku (`x = ±0,56..±0,825 m`) doplněny boční betonové zídky přesně dle půdorysného schématu A-180 a dobové fotodokumentace ze Stachelbergu (včetně stropní a stěnové výdřevy výklenku).
- **Výklenek ve stěně vstupní chodbičky pro mříž R238:** 6vrcholová vstupní chodbička s 9 cm hlubokou levou kapsou (`vestRecessX = 0,44 m`), do které se otevřená mříž R238 při `90°` zcela zasune bez zúžení průchodu.
- **Vnitřní pancéřové dveře R239 — přesný L-tvar pravého pilíře dle `a-180n.png`:** pravý líc centrálního pilíře a zídky běží rovně v jedné linii (`x = +0,825 m`) až k `yVestFront`, kde odskakuje doleva (`r239RoomX = +0,54 m`) k tenké `18 cm` dveřní příčce — vzniká přesná krátká vnitřní chodbička za dveřmi R239 (panty vlevo z venku, otevírání `0°–90°` dovnitř bez kolizí); synchronizováno i v SVG půdorysu.
- **Jediný horní plech digestoře (lapače zplodin):** odstraněna zdvojená spodní clona — nad každou hlavní střílnou zůstává pouze čistý široký mělký horní lapač s přímou rourou končící uvnitř.
- **Přímé napojení odvodu zplodin u vnějších rohů zadních zkosení:** oba výdechy ventilace posunuty do vnějších rohů zadních zkosených stěn přímo za zadní konec širokých lapačů zplodin a orientovány přesně `0,00°` rovnoběžně a kolmo na stěnu.
- **Zához exteriéru bez artefaktů a s čistou 90° L-linií u obou uší:** zadní hrana předního oválného záhozu leží přesně na čelní rovině `y = 0`, boční hrana stropního drnu běží rovně podél obruby až k `y = 0`.
- **QA v17:** `38/38` vodotěsných STL (`bnd=0, nm=0`), `10/10` ray-castů PASS (včetně ověření obou zídek výklenku a plné průchodnosti obou bočních střílen R245), `0 NaN` v SVG.

## 7. 12. 2026 — v16
- **Zapuštěná otevřená vana (obruba) stropnice (`addRoofShellWithRecessedBasin`):** zaoblení stropu (`r = 40 cm N / 60 cm Z`) plynule dobíhá až do plné výšky `hTotal` — z týlového ani bočního pohledu nic nevystupuje nad strop. Uvnitř je 10 cm zapuštěná vana (okraj 10 cm + sklon 1:3) otevřená směrem k nepříteli pro volný odtok vody.
- **Ruční ventilátor R244 podle reálných fotografií (`bazos.cz`, `stachelberg.cz`, `a-180n.png`):** sací příruba přímo na příčce v ose nasávací mřížky (`x = -0,19 m`, `z = +1,00 m`), buben + čelní hranatá převodovka a **osa kliky orientovaná přímo do spojovací chodbičky (`+Y`, rovnoběžně s osou vchodové střílny R241A)**, kónický komín s horní drátěnou mřížkou do chodbičky.
- **Nezávislé otočné dveře bez kolizí (`grilleOpenDeg`, `doorOpenDeg` 0°–90°):** samostatné posuvníky pro vstupní mříž R238 i pancéřové dveře R239; zadní pravé zkosení upraveno dle `a-180n.png` (`rightBevelInEnd = [1.44, yRearIn]`) a panty přesunuty na vnitřní líc ostění s kotevními konzolami → plný chod `0°–90°` bez kolize se stěnou či vybavením.
- **Postavy vojáků ČS 1938 přesně 175 cm (1:1):** tělo po temeno hlavy `1,750 m` (`1,792 m` s přilbou vz. 32).
- **Vstupní chodbička bez výdřevy:** odstraněna dřevěná výdřeva ze vstupní chodbičky (zůstává jen v bojových místnostech a na stropu).
- **Organický oválný exteriérový zához:** místo hranatého lichoběžníku 14vrstvá zaoblená oválná „hromada hlíny“ plynule splývající s drnovým trávníkem na stropnici při zachování odkrytých betonových uší.
- **Dokumentace & deploy:** aktualizovány `README.md`, `CHANGELOG.md`, `docs/*`, nová SDD specifikace `specs/a-180-v16/spec.md`, rekurzivní `tools/deploy-ftp.py` (podpora celé adresářové struktury `web/`).
- **QA v16:** **38/38 konfigurací** (`N`/`Z`, `1:160`–`1:35`, ext+int+vybavení+nezávislé R238/R239 `0°/85°/90°` + tisková deska `Z=0`) 100 % vodotěsné (`bnd=0, nm=0`), **10/10 ray-castů PASS**, **0 `NaN`** v SVG výkresech.

## 7. 12. 2026 — v15
- **Funkční otočná vstupní mříž R238 + pancéřové dveře R239** dostupné od měřítka `≤ 1:100` (čepy, pantová očka v korpusu, export na plocho `Z=0` pro tisk bez podpor).
- **Skutečně asymetrická vchodová střílna R241A** (`addAsymmetricSteelEmbrasureInsert`: pravá líce rovná, levá výrazně schodkovitě rozevřená do chodbičky).
- **Detailnější postavy ČS vojáků 1938** (bagančata, ovinovačky, kolena, šos blůzy, opasek s přezkou, sumky vz. 24, plynová maska, chlebník, kapsy, nárameníky, límec, kloubové paže, přilba vz. 32) a audit pozic bez kolizí.
- **Výdechy vzduchotechniky lícující s vnější fasádou** (zapuštěné kapsy v obou zadních zkosených stěnách, `addVerticalWallWithCircularOpening` rozšířena o souběžné obdélníkové otvory).
- **Široké mělké obloukové lapače zplodin** téměř ode zdi ke zdi se spodní clonou a odtahovou rourou končící uvnitř dutiny lapače.
- **Odstraněna novodobá oka pod hlavními střílnami R245.**

## 7. 12. 2026 — v14
- **Obruba stropu otevřená směrem k nepříteli** (tvar U po bocích a týlu, bez „vany“ na čele).
- **Opravený terénní zához (tráva):** v režimu oddělávací střechy pouze drn na stropnici (zvedá se se střechou); v exteriéru nižší svah odhalující uši.
- **Ocelolitinové 5-stupňové střílny R245** (tmavě šedé, úzká svislá štěrbina) + tmavě šedá asymetrická R241A + nasávací mřížka ventilátoru ve vchodu.
- **Přesné umístění granátového skluzu C** vedle vchodu (potvrzeno dle `a-180n.png`, `bunkry.cz`, `Pril-37-detaily-a.pdf`).
- **Odvod zplodin s viditelnými venkovními výdechy** na zadních zkoseních + ruční ventilátor R244 s komínkem.

## 7. 12. 2026 — v13
- **Kulatý strmý granátový skluz C** (`Ø 16 cm`, `~52°`) s vnitřní vyčnívající rourou a poklopem.
- **Více stupňů hlavních střílen R245** a schodková vchodová střílna R241A.
- **Snížená podlaha vstupní chodbičky** (v úrovni podlahy objektu) + vnější (`+18 cm`) a vnitřní (`+14 cm`) práh.
- **Výdřeva všech vnitřních stěn i stropu**, **polokulové hříbky periskopů R246**, **hladký podhled stropnice**, **4 zarovnávací čepy** (*samec/samice*, zrušen dorazový límec).
- **Sémantické barvy 3D náhledu** (beton šedá, výdřeva okrová, nábytek/bedny hnědá, zbraně/střílny/vzduchotechnika tmavě šedá, posádka vojenská zelená, tráva světle zelená).

## 7. 12. 2026 — v12
- **Kompletní architektonický přechod na čistě klientské ES moduly (JS + Three.js + SVG + binární STL)** bez závislosti na serverovém OpenSCADu — funguje na běžném PHP hostingu i lokálně přes `node tools/serve-web.mjs`.
- **Jediný zdroj pravdy:** `web/js/geometry/lo37-a.js` + `polygon-ops.js` + `a180-builder.js` + `svg-a180.js` + `stl-exporter.js`.
- **Oprava tvarových chyb v11:** přesný půdorys z Denkschriftu + KST (N: `8,70 × 3,45 × 3,10 m`, Z: `9,50 × 4,15 × 3,50 m`), zakulacené uši, zadní zkosené boky, správný vchodový meziprostor uvnitř týlu (ne vysunutý ven), 3 živé CAD výkresy (*Půdorys*, *Řez I–I'*, *Řez II–II'*), volné měřítko `1:X`, exteriér vs. interiér + oddělávací střecha, rozšiřitelná databáze `web/data/catalog.json`.

## 8. 12. 2026 — v19 parametrizace (SSOT `web/js/geometry/lo37-a.js`)
- Model typ A přijímá `opts.angleDeg` (úhel rozevření os protilehlých střílen, 120–220°), `opts.faceWidthM` (šířka čela) a `opts.depthM` (hloubka); designace A-XXX = úhel ve stupních (A-180 = střílny naproti sobě, owner 16:21, commit c6fb007).
- Nové exporty: `VARIANTY_A` (tabulka A-120…A-220 s čely a proveniencí), `REZ_A_CONSTANTS` (konstanty řezu: interiér 2.15, čelo 0.80, tyl 0.50, vchod 0.65, kříđla 60°), `resolveVariantA()`.
- Geometrie A-180 BIT-IDENTICKÁ s v14/HEAD: baseline hash diff čistý (`/tmp/lo37-a-baseline.json`, 4 konfigurace N/Z × interior/exterior), QA 38/38 ALL PASS.
- Generování karet/STL ostatních variant až v dalším kroku (čeká na ověření čela A-120 = 5.00 m kandidát).

## 6. 12. 2026 — v11 (commit 6e8170f)
- Půdorys přepracován dle Denkschriftu OKH 1941 (`data/denkschrift-lo37-typ-a.jpg`), opuštěno deformované „kotlové“ uspořádání v9/v10.
- Statický build `gen-profile2.py` → OpenSCAD → `meshes-a180.js` (580 kB). Zamítnuto ownerem kvůli bublinaté bullnose střeše, chybějícím detailům a statickým výkresům → nahrazeno parametrickou generací v12–v16.

## v1–v10 (23. 10. – 6. 12. 2026)
- Rané pilotní a experimentální iterace (ropiky.cz SVG, KST chevron pokus, referenční tiskovka REF STL). Historie viz [docs/HISTORIE-MODELU-A-180.md](docs/HISTORIE-MODELU-A-180.md).

## 8. 12. 2026 — [KST] A120N: kalibrace 1:25 pixelově podepřena; čelo ~5,00 m stále ověřeno jen číselně
- 600 dpi pixelové měření generálního půdorysu: předloha „645" vs. ~6050 px (−0,7 %) — měřítko 1:25 ✓; horní vnější řada 8,78 m odpovídá dřívějšímu 8,79 ✓.
- Čelo A-120: pixelově NEČÍSLICOVĚ NEPOTVRZENO (hrana lomená, promítání ~4,05 m — v rozporu s 4,995 m horizontále, bližší šikmé projekci lomeného čela; není jednoznačné). Kandidát 499,5 cm (236+263,5 [KST] digit 16:05) zůstává otevřený; detail v docs/ANALYZA-A-typu.md.
- Kóty 2,15/0,80/0,50/0,65/3,45 na A120N číslicově NEPŘEČTENY (vision nápovědy „50"/„80"/„6,5" — nedůkazné).
## 8. 12. 2026 — poctivý banner: půdorys variant vs. A-180 (Vilda report 21:46)
- Karty A-140/160/200/220 mění zatím jen délku čela + hloubku; půdorys (křídla/lom čela = rozevření)
  zůstává A-180 — úhel `angleDeg` v SSOT zatím ovlivňuje jen názvy. Implementace lomu čela čeká na
  čtení generálních plánů [KST] A140Z/A160Z/A200N_lp/A220N (job 9.12. naplánován). Na karty variant
  přidán viditelný banner nad 3D viewerem (žádné falešné tvary, dle pravidla provenience).
## [8.12.2026 ~23:15] Lom čela / rozevření v plánu [KST]
- ANALYZA-A-typu: nová sekce — Hough měření 600 dpi (A200N/A220N/A160Z/A120N): A-200 ±10,4/11,1°, A-220 ±20,0°, A-160 ≈±20° (NESOUHLAS s hypotézou), A-120 ≈30°; kalibrace délek na listech NEověřena, směr lomu + svislé posuny NEPOTVRZENY.
- Navržen SSOT vzorec frontWingTilt(R) = (R−180)/2 s per-type override pro A-160; NEIMPLEMENTOVÁNO (11:15 job).
## 9. 12. 2026 (07:40) — lom čela VYPNUT (owner: karty ukazují špatně půdorys i osy střílen)
- Implementovaný shear (23:44) otáčel jen čelní hranu křídel — boční stěny uší se střílnami zůstaly
  neotočené → osy střílen stále v jedné ose (180°) i u variant A-120–A-160. Šírem zaměněno za rotaci.
- Hodnota A-140 nemá měření (list A140Z_rezy je řezy); „A-160 ±20°" pochází z A160Z_ll.pdf —
  patrně lomená varianta, identita razítek se ověřuje.
- frontWingTiltDeg() vrací 0 dokud nebude implementována správná transformace: **rotace celého křídla
  o pivotu (±halfWBody,0)** → osa střílny křídla se otáčí stejně → úhel os střílen = rozevření R přesně
  (definice ownera); čelo edge tilt = (180−R)/2 — souhlasí s [KST] A-200/A-220/A-120 měřením.
- Banner variant vracen na „půdorys zatím A-180". A-180 bit-identická (baseline 09e52c4d, QA 38/38).
- Bust v=202612090745 + busting i pro vnitřní import SSOT.
