# ŘOP2STL — Databáze opevnění a parametrický generátor 3D STL modelů

![ŘOP2STL — Databáze opevnění a parametrický generátor 3D STL modelů](web/og-preview.png)

[![License: CC BY-NC-SA 4.0](https://img.shields.io/badge/License-CC%20BY--NC--SA%204.0-lightgrey.svg)](https://creativecommons.org/licenses/by-nc-sa/4.0/)
[![DEUSPROOF: v1.4.0 notarized](https://deusproof.com/api/verify/15d082c0-d4c5-44c3-954e-524cee6991d0/badge.svg)](https://deusproof.com/verify/15d082c0-d4c5-44c3-954e-524cee6991d0)
[![Skills Directory: Security Grade A](https://www.skillsdirectory.com/api/skills/vilda007-rop2stl/badge)](https://www.skillsdirectory.com/skills/vilda007-rop2stl)

Otevřená databáze pevnostních objektů meziválečného československého opevnění (**LO vz. 37 typy A–E + Atypy**, **LO vz. 36**, **těžké opevnění TO — pěchotní sruby, dělostřelecké tvrze i konkrétní historické objekty**) spojená s **online parametrickým generátorem 100 % vodotěsných 3D STL modelů, stavebnic LEČO a technických CAD výkresů (SVG)** běžícím kompletně v prohlížeči.

- **Živá webová aplikace:** https://klepeto.kuzelovi.cz/rop/
  - Databáze objektů: `https://klepeto.kuzelovi.cz/rop/index.php`
  - Rodina **LO vz. 37 — typ A (A-120 až A-220, N/Z, rovný i lomený)**: `https://klepeto.kuzelovi.cz/rop/objekt.php?id=lo-vz-37-a`
  - Celoobrazovkový 3D prohlížeč: `https://klepeto.kuzelovi.cz/rop/preview-a180.html`
  - Veřejné statistiky stažení a návštěvnosti: `https://klepeto.kuzelovi.cz/rop/statistiky.php`
  - **Registr ŘOPíků** (12 695 sledů z ropeiky.net, vazby na typové 3D modely): `https://klepeto.kuzelovi.cz/rop/ropiky.php`
  - Hlášení chyb a návrhy objektů: `https://klepeto.kuzelovi.cz/rop/chyby.php` / `https://klepeto.kuzelovi.cz/rop/navrhy.php`
- **Dokumentace a pravidla:**
  - [docs/LECALIZUJ.md](docs/LECALIZUJ.md) — technická dokumentace funkce **🧱 Lečalizuj!** (oba režimy, rozměry LEČO dílků, řezač bez děr, samostatné periskopy, ZIP a QA)
  - [docs/PRAVIDLA-GEOMETRIE-OBJEKTU.md](docs/PRAVIDLA-GEOMETRIE-OBJEKTU.md) — obecná geometrická pravidla pro modelování objektů ŘOP
  - [docs/ANALYZA-A-typu.md](docs/ANALYZA-A-typu.md) — rozbor rodiny LO vz. 37 typ A (`A-120..A-220`, rovné i lomené)
  - [docs/ANALYZA-TO-INTERIERU.md](docs/ANALYZA-TO-INTERIERU.md) — rozbor dispozic, pater a pancéřových prvků TO
  - [docs/METODOLOGIE-A-PRAMENY.md](docs/METODOLOGIE-A-PRAMENY.md) — primární archivní prameny (`[VUA]`, `[KST]`, `[DENK]`, `[MOS]`) a provenience kót
  - [docs/PIPELINE-A-KVALITA.md](docs/PIPELINE-A-KVALITA.md) — architektura motorů, 7 automatických QA sad a FTP nasazení
  - [docs/KARTY-FORMULARE.md](docs/KARTY-FORMULARE.md) — kartová vrstva databáze (Hel/TO/Registr ŘOPíků), nomenklatura ID, formuláře hlášení chyb + návrhů (API, bezpečnost, zpracování přes issues)
  - [docs/HISTORIE-MODELU-A-180.md](docs/HISTORIE-MODELU-A-180.md) — vývoj pilotní geometrie A-180 (v1 → v20)
  - [CONTRIBUTING.md](CONTRIBUTING.md) — hlášení chyb, návrhy nových objektů a přispívání
  - [AGENTS.md](AGENTS.md) & [.agents/skills/rop2stl/SKILL.md](.agents/skills/rop2stl/SKILL.md) — inženýrský skill a neporušitelné invarianty pro AI agenty i vývojáře
  - [CHANGELOG.md](CHANGELOG.md) — kompletní přehled změn podle dat a verzí

---

## Co aplikace umí

### 1. Kompletní katalog ČS opevnění (parametrické motory v prohlížeči)
- **LO vz. 37 — typ A (`lo37-a.js` + `a180-builder.js`):** sjednocená karta s přepínači pro **úhel střílen `A-120` až `A-220`**, odolnost **N / Z**, **lomení do svahu (`rovny` / `ll` / `lp`, −1,00 m · 4 schody)** a **jednotný základ `Z=0` / stupňovitý základ** (včetně terénního náspu pod zvýšenou částí).
- **LO vz. 37 — typy B, C, D, E:**
  - **Typ B (`lo37-b.js`):** `B1` / `B2`, úhly `B-80`, `B-90`, `B-100`, `N`/`Z`.
  - **Typ C (`lo37-c.js`):** `C1` / `C2`, autentický vchod a volba střechy **obloukový vlnitý plech** vs. **betonová deska 22 cm**.
  - **Typ D (`lo37-d.js`):** `D1` / `D2` (`N`/`Z`) s autentickým bočním ochranným uchem podle měřítkových plánů.
  - **Typ E (`lo37-e.js`):** čelní objekt `EN` / `EZ`.
- **LO vz. 36 (`lo36.js`):** typy `A`, `B`, `C`, třídy odolnosti `I` / `II`.
- **Atypy LO vz. 37 (`lo37-atyp.js`):** `A-180 šikmý 10 %`, `C-180 Vranov` (TK vz. 7/24), **dvoupatrový `LI/27/A-140Z`** (vstup v horním patře, šachta do dolního patra, 3dílný rozstřel), `K-pozorovatelna`, **`H-40/16/A-120` (Sušice–Kašperské Hory · štola 80/180)** — původní varianta 1937 (průchozí štola končící prostým vodorovným portálem 80 × 180 cm vedle pravé střílny) i **poválečná PAO** (výstupní šachta 80 × 80 cm se zapuštěným sklopným ocelovým poklopem na pantech `parts.poklop`).
- **Těžké opevnění TO (`to-srub.js`, `to-tvrz.js`, `to-konkretni.js`):**
  - **Samostatný pěchotní srub:** oboustranný / pravostranný / levostranný, odolnost `I–III`, kombinace zvonů `AJ/N` a kopulí `JA/M`.
  - **Dělostřelecké tvrze:** dělostřelecká otočná věž `RO`, dělostřelecký srub, vchodový objekt, samostatný zvon.
  - **Konkrétní historické objekty:** `T-S 20 Pláň`, `T-S 73 Polom`, `T-S 72 Chlum`, `T-S 76a Baba`, `T-S 80 G/JA`, `MJ-S 13a Hrádek`, `StM-S 33 Lesík` (+ další karty z Dobrošova a Stachelbergu).

### 2. Libovolné měřítko, 2dílný i 3dílný rozstřel a 100 % vodotěsné STL
- **Měřítka:** předvolby `1:160 (N)`, `1:144`, `1:120 (TT)`, `1:87 (H0)`, `1:72`, `1:48`, `1:35` + **volné měřítko `1:X`** (`1:5` až `1:1000`) s volitelnou ochranou minimální tloušťky stěn.
- **Jednopatrové objekty (2 díly):** `1. korpus` + `2. oddělávací stropnice` (volitelně otočená vzhůru nohama bez podpor) + samostatný exteriér (1 kus).
- **Dvoupatrové objekty — TO a `LI/27/A-140Z` (skutečné 3dílné vertikální dělení):**
  1. **1. dolní patro** (`korpus`) — po odklopení horního patra plně odkrytý interiér spodního patra,
  2. **2. horní bojové patro** (`horniPatro`) — obsahuje strop dolního patra (rovná základna pro tisk bez podpor) + průlez/schodiště,
  3. **3. stropnice** (`strecha`) — s pozorovacími šachtami pod zvony a volitelně **vytahovacími pancéřovými prvky** (`parts.pancir`).
- **Funkční otočná mříž R238 + pancéřové dveře R239 (`≤ 1:100`):** robustní panty integrované přímo v korpusu, nezávislé posuvníky otevření `0°–90°` v 3D náhledu a export tiskové desky dveří naplocho na `Z = 0`.
- **Zához / tráva s otvory na periskopy:** při zapnutých periskopech obsahuje samostatný díl trávy přesné průchozí otvory pro nasazení na periskopy; zadní oblý násep plynule navazuje na čelo a boky bez přesahů.
- **Spodní identifikační razítko (`Z = 0`):** negativní propad **0,50 mm** vektorovým fontem **Arial Black** ve 3 řádcích:
  1. `KLEPETO`
  2. označení objektu (např. `LO vz. 37 — A-180 - N`)
  3. `https://klepeto.kuzelovi.cz/rop/`

### 3. LEČO systém & funkce „🧱 Lečalizuj!“
- **LEČO podlahy a spoje dílů (`opts.lego`):** na všech objektech lze zapnout LEČO výstupky na podlahách, na spáře mezi korpusem/patry a stropnicí i nahoře na záhozu (kompatibilní se systémem LEČO 8,0 mm).
- **🧱 Lečalizuj! (pro všechna měřítka `1:48` a větší, tj. `≤ 1:48` vč. ručně zadaných `1:24`, `1:16`…):** dva přepínatelné režimy přímo ve 3D náhledu s rozstřelem dílků, krokovým návodem po vrstvách, soupiskou (BOM), tiskovými deskami STL (`Z = 0`), kalibračními posuvníky a kompletním **ZIP archivem** (viz podrobně [docs/LECALIZUJ.md](docs/LECALIZUJ.md)):
  - **Režim 1 — Pravé LEČO dílky (`legalize.js`):** jemná destičková mřížka `8,0 × 8,0 × 3,2 mm` kombinující reálné LEČO **kostky (`9,6 mm`, `1×1..2×8`)**, **hladké kostky**, **destičky (`3,2 mm`)**, **hladké dlaždice**, **45° šikminy (`9,6 mm`)**, **nízké šikminy (`6,4 mm`)** i **mírné klíny (`3,2 mm`)**, včetně ne-přečnívajícího záhozu stropu s otvory na periskopy.
  - **Režim 2 — Přesný tvar rozřezaný na LEČO dílky (`legalize-slice.js`):** zachová 95–105 % (typicky 99,2–100,3 %) autentického tvaru objektu včetně lomených, šikmých i vlnitých (`C1/C2-plech`) variant, rozřeže jej na vrstvy a na vazbu (včetně sjednocené spáry korpus/patro/stropnice), vygeneruje **samostatné tisknutelné periskopy `R246`** (a poklop `PK01` u `H-40-PAO`), na spodní stranu každého konstrukčního dílku vyrazí negativní logo **dopravního kuželu** (`0,20 mm`) a v každé spáře garantuje oboustranný spoj stud ↔ anti-stud (`0` děr a `0` odpojených dílků).

### 4. Živé 3D (Three.js r187), CAD výkresy SVG a anonymní statistiky
- **Three.js 3D scéna** s kamerovými předvolbami, 3D kótami, rozstřelem pater/střechy/pancířů i bezpečným WebGL fallbackem pro mobilní zařízení.
- **Synchronizované technické výkresy SVG** (*Půdorys*, *Půdorys dolního patra*, *Řez I–I'*, *Řez II–II'*) ze stejného SSOT modelu.
- **Anonymní statistiky (`web/api/stats.php`, `web/statistiky.php`):** počítadlo zobrazení karet a stažení STL/SVG včetně přesného označení modelu a konfigurace (`A-180|N|vse|1:48|interior`, `LI27-A140Z|Z|…`), 100 % kompatibilní s **PHP 4.3.8**.

---

## Podpořte vývoj

Dobrovolný příspěvek 100 Kč (nebo jiná libovolná částka podle vlastního uvážení) na vývoj ŘOP2STL – stačí naskenovat QR kód ([`web/podpora-qr.jpg`](web/podpora-qr.jpg)), nebo poslat ručně:

Air Bank 3301332010/3030  ·  zpráva pro příjemce: `ROP2STL`

Příspěvky jdou na provoz serveru, tokeny pro AI a kafe pro mě — děkuje Vilém Kužel.

---

## Architektura a struktura repozitáře

Aplikace běží **100 % na straně klienta (čisté ES6 moduly)** — nevyžaduje OpenSCAD ani Node.js na serveru, funguje na běžném PHP 4.3.8+ webhostingu i lokálně.

```text
web/
  index.php                       — katalog objektů s filtry, SEO a přidáváním karet
  objekt.php                      — detail objektu, 3D náhled, generátor STL, Lečalizuj!, SVG výkresy
  statistiky.php                  — veřejný přehled návštěvnosti a stažených konfigurací
  api/stats.php                   — anonymní file-backed endpoint statistik (PHP 4.3.8)
  preview-a180.html               — celoobrazovkový 3D prohlížeč
  style.css                       — tmavý technický CAD vzhled
  og-preview.png, hero-preview.jpg, podpora-qr.jpg — náhledy, favicony, QR podpora
  data/
    catalog.json                  — katalog všech objektů (LO vz. 37, LO vz. 36, Atypy, TO)
    objects/*.json                — detailní karty, prameny, varianty a parametry objektů
  js/
    app-catalog.js                — katalog, filtry a formulář + Přidat objekt
    app-object.js                 — Three.js scéna, přepínače, 3dílný rozstřel, Lečalizuj!, STL/SVG/ZIP export
    leco-core/                    — synchronizovaná kopie jádra z Vilda007/leco-core (samotná lečalizace se vyvíjí tam, zde neupravovat)
      polygon-ops.js, font-arial-black.js, bottom-stamp.js, cone-logo.js, stl-exporter.js, csg-manifold.js, legalize-core.js, legalize-slice-core.js
    geometry/                     — re-exporty z leco-core + ŘOP geometrie
      polygon-ops.js              — 2D triangulace s děrami, MeshBuilder, verifyManifold, LEČO podlahy/spoje
      font-arial-black.js         — vektorové glyphy Arial Black (103 znaků vč. české diakritiky)
      bottom-stamp.js             — 3řádkové spodní negativní razítko 0,50 mm (KLEPETO / typ / URL)
      lo37-a.js                   — SSOT rodiny LO vz. 37 typ A (A-120..A-220, N/Z, rovný/lomený)
    mesh/
      a180-builder.js             — 3D builder rodiny LO vz. 37 typ A
      lo-shared.js                — sdílené 3D a SVG primitivy (střechy, otvory pro periskopy, panty dveří, šachty zvonů)
      stl-exporter.js             — binární STL serializér (re-export z leco-core)
      legalize.js                 — tenký ŘOP2STL adaptér pro Lečalizuj! Režim 1 (nad leco-core/legalize-core.js)
      legalize-slice.js           — tenký ŘOP2STL adaptér pro Lečalizuj! Režim 2 (nad leco-core/legalize-slice-core.js)
    drawings/
      svg-a180.js                 — CAD SVG výkresy rodiny A
    engines/
      registry.js                 — registr parametrických motorů
      lo37-b.js, lo37-c.js, lo37-d.js, lo37-e.js, lo37-atyp.js, lo36.js
      to-srub.js, to-tvrz.js, to-konkretni.js
tools/
  serve-web.mjs                   — lokální dev server pro web/ bez potřeby PHP
  qa-a180.mjs                     — QA rodiny A-180 (vodotěsnost, ray-casty R1–R7, posádka, násep, SVG)
  qa-lo-all.mjs                   — QA všech typů LO (A-120..220, lomené, B, C, D, E, vz. 36, Atypy)
  qa-to-srub.mjs                  — QA těžkých objektů TO (sruby, tvrze, konkrétní TO)
  qa-lego.mjs                     — QA LEČO podlah, spojů pater a záhozu napříč všemi motory
  qa-bell-reachability.mjs        — BFS test dosažitelnosti všech zvonů/kopulí/věží + 3dílný split dvoupatrových objektů
  qa-legalize.mjs                 — QA Lečalizuj! (měřítka ≤1:48, všechny šablony, oba režimy, objem 95–105 %, 1:1 interlock, 0 děr)
  qa-leco-core.mjs                — samostatná QA generického leco-core (legalizeMesh / legalizeSliceMesh bez ŘOP2STL)
  qa-h40.mjs                      — QA atypu H-40/16/A-120 (1937 štola + poválečná PAO šachta se sklopným poklopem)
  sync-leco-core.py               — synchronizace a kontrola web/js/leco-core/ oproti Vilda007/leco-core
  deploy-ftp.py                   — rekurzivní bezpečný FTP deploy (záloha → STOR → SIZE kontrola)
.agents/skills/rop2stl/SKILL.md   — komplexní inženýrský skill pro AI agenty
docs/                             — technická dokumentace, analýzy plánů, metodologie a prameny
```

---

## Lokální spuštění, testování a nasazení

Požadavky: **Node.js 18+** (dev server a QA sady), **Python 3.10+** (FTP deploy).

```bash
# 1. Lokální náhled webu (http://127.0.0.1:8080/index.php)
node tools/serve-web.mjs

# 2. Spuštění všech 7 automatických QA sad (povinné před commitem)
node tools/qa-a180.mjs
node tools/qa-lo-all.mjs
node tools/qa-to-srub.mjs
node tools/qa-lego.mjs
node tools/qa-bell-reachability.mjs
node tools/qa-legalize.mjs
node tools/qa-leco-core.mjs
node tools/qa-h40.mjs

# 3. Synchronizace sdíleného jádra leco-core (volitelně)
python tools/sync-leco-core.py --check

# 3. Kontrola souborů pro FTP nasazení bez nahrání
python tools/deploy-ftp.py --dry-run

# 4. FTP nasazení (přihlašovací údaje v gitignorovaném .env.local dle .env.example)
python tools/deploy-ftp.py
```

---

## Hlášení chyb a zapojení do projektu

Našli jste v 3D modelu, výkresu nebo na webu chybu, anebo chcete přidat další pevnostní objekt?
Přečtěte si [CONTRIBUTING.md](CONTRIBUTING.md) a použijte připravenou šablonu v sekci **Issues**.

Při hlášení chyby prosím vždy uveďte:
1. **URL stránky a/nebo přesný typ objektu**,
2. **měřítko, provedení (`N`/`Z`) a režim**,
3. **detailní popis, co je špatně** (ideálně se screenshotem),
4. **jak by to mělo být správně** (včetně odkazu na dobový výkres nebo fotografii).

---

## Stav a plán rozvoje

- [x] **LO vz. 37 — rodina typ A (`A-120` až `A-220`, `N`/`Z`, rovný i lomený `ll`/`lp`, jednotný/stupňovitý základ)** — sjednocená karta, 3D + STL + SVG + osádka + panty R238/R239 + zához s otvory pro periskopy.
- [x] **LO vz. 37 typy B, C, D, E** a **LO vz. 36 (A, B, C)** — kompletní motory, autentické ucho u typu D, volba střechy u typu C.
- [x] **Atypy LO vz. 37** (`A-180 šikmý 10 %`, `C-180 Vranov`, dvoupatrový `LI/27/A-140Z` s 3dílným rozstřelem, `K-pozorovatelna`, **`H-40/16/A-120` 1937 i poválečná PAO se sklopným poklopem**).
- [x] **Těžké opevnění (TO)** — pěchotní sruby (`I–III`), dělostřelecké tvrze, konkrétní objekty (`T-S 20`, `T-S 73`, `T-S 72`, `T-S 76a`, `T-S 80`, `MJ-S 13a`, `StM-S 33`), 3dílný rozstřel, vytahovací pancíře a BFS test dosažitelnosti zvonů.
- [x] **LEČO systém & „🧱 Lečalizuj!“** — LEČO podlahy/spoje, režim pravých LEČO dílků (kostky, hladké dlaždice, 45°/nízké/klínové šikminy) i režim přesného rozřezání na dílky spojené LEČO spoji (vč. samostatných periskopů, záhozu stropu bez přesahů, šikmých/lomených/vlnitých variant) pro všechna měřítka `≤ 1:48`, čistě JS ZIP export.
- [ ] Další zpřesňování vnitřních dispozic konkrétních objektů TO dle archivních plánů (Stachelberg, Dobrošov, Staré Město) a zahraniční pevnostní linie (Regelbau, Maginotova linie).
## Licence

Obsah repa (parametrické modely, generované výkresy, dokumentace webová aplikace) je licencován pod
**Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International (CC BY-NC-SA 4.0)** —
úplný text viz [LICENSE](LICENSE). Historické plány a fotografie třetích stran zůstávají pod svými licencemi;
každá kota je v katalogu opatřena proveniencí [DENK]/[KST]/[VUA]/[FOTO]/[≈].

Související projekty: **[leco-core](https://github.com/Vilda007/leco-core)** (sdílené LEČO jádro) a **[STL2LEČO](https://github.com/Vilda007/stl2leco)** — online převodník STL/OBJ/3MF na stavebnici LEČO (web <https://klepeto.kuzelovi.cz/leco/>) nad stejným jádrem.
