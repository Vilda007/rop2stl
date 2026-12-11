# ŘOP2STL — Databáze opevnění a parametrický generátor 3D STL modelů

![ŘOP2STL — Databáze opevnění a parametrický generátor 3D STL modelů](web/og-preview.png)

Otevřená databáze pevnostních objektů meziválečného československého opevnění (LO vz. 36, LO vz. 37 typy A–E, těžké opevnění TO, atypy — s rozšiřitelnou architekturou i pro poválečné a zahraniční pevnostní linie) spojená s **online parametrickým generátorem vodotěsných 3D STL modelů a technických CAD výkresů (SVG)** přímo v prohlížeči.

- **Živá webová aplikace:** https://klepeto.kuzelovi.cz/rop/
  - Databáze objektů: `https://klepeto.kuzelovi.cz/rop/index.php`
  - Pilotní karta **LO vz. 37 — typ A-180**: `https://klepeto.kuzelovi.cz/rop/objekt.php?id=a-180`
  - Celoobrazovkový 3D prohlížeč: `https://klepeto.kuzelovi.cz/rop/preview-a180.html`
- **Rodina A-XXX (v20, 8.12.2026):** SSOT `web/js/geometry/lo37-a.js` je parametrizovaný — `angleDeg` (120–220°), `faceWidthM`, `depthM`; designace A-XXX = úhel rozevření os protilehlých střílen (A-180 = naproti sobě). **Lom čela v půdorysu implementován dle [KST]** (`frontWingTilt = (R−180)/2°` zrcadlově, override A-160=20° — docs/ANALYZA-A-typu.md); A-180 bit-identická (QA 38/38, baseline hash). Tabulka variant `VARIANTY_A` v SSOT; generování ostatních variant: `tools/render-a-variants.mjs`.
- **LEGO varianta (11.12.2026):** u každého objektu checkbox „🧱 LEGO podlahy“ — podlaha dostane mřížku
 výstupků (střed 8 mm, stud ⌀4,8×1,7 mm, odstup 4 mm od stěn a otvorů) pro mini figurky; vybavení na
 podlaze (stoly, bedny, posádka, výdřeva) se v LEGO režimu automaticky vypne (kolizní). Implementace:
 `web/js/geometry/polygon-ops.js` (`addLegoFloorTop`) pro všechny motory — QA `tools/qa-lego.mjs` 70/70
 watertight PASS (interior i exterior); regresní norma bez LEGO: `tools/qa-lo-all.mjs` 151/151 PASS.
- **Statistiky (11.12.2026):** počítadlo zobrazení karty + stažení STL/SVG variant a konfigurací
 (`web/api/stats.php?act=v|d|s|t` — anonymní hash IP+UA s proxy-aware reálnou IP, dedup zobrazení 30 s /
 stažení 10 s, file-backed uložiště mimo nasazený podstrom `../rop-stats/`, celé PHP 4.3.8 kompatibilní:
 hand-built JSON jt_json, flock + atomický rename). Stránka `web/statistiky.php` (souhrn + TOP karty /
 díly / konfigurace s CSS bary), odkaz v patičce katalogu.
- **Aktuální stav:** pilotní objekt **LO vz. 37 — typ A-180 (v18)** — ověřeno **38/38** vodotěsných STL konfigurací (`bnd=0, nm=0`), **12/12** QA testů (včetně 10 ray-castů a kontroly spodního 0,50 mm razítka), **3/3** živé CAD SVG výkresy.
- **Dokumentace a pravidla:**
  - [CONTRIBUTING.md](CONTRIBUTING.md) — jak hlásit chyby (povinná hlavička Issue), navrhovat nové objekty a přispívat
  - [docs/METODOLOGIE-A-PRAMENY.md](docs/METODOLOGIE-A-PRAMENY.md) — primární prameny, provenience kót a ověřené rozměry A-180 (N i Z)
  - [docs/HISTORIE-MODELU-A-180.md](docs/HISTORIE-MODELU-A-180.md) — podrobný vývoj geometrie v1 → v18
  - [docs/PIPELINE-A-KVALITA.md](docs/PIPELINE-A-KVALITA.md) — architektura generátoru, automatická QA a nasazení
  - [specs/a-180-v16/spec.md](specs/a-180-v16/spec.md) — technická specifikace (SDD) geometrie A-180 (v16–v18)
  - [CHANGELOG.md](CHANGELOG.md) — přehled změn podle verzí

---

## Co aplikace umí

### 1. Libovolné modelářské měřítko a odolnostní provedení
- **Předvolby měřítek:** `1:160 (N)`, `1:144`, `1:120 (TT)`, `1:87 (H0)`, `1:72`, `1:48`, `1:35` + **volné měřítko `1:X`** (`1:5` až `1:1000`).
- **Ochrana minimální tloušťky stěn:** volitelná automatická ochrana jemných detailů pro malá měřítka (`N`/`TT`) s varováním při tisku.
- **Odolnostní provedení:** **Normální (N)** (`80/60/50 cm`, strop `60 cm`, zaoblení `r=40 cm`) i **Zesílený (Z)** (`120/80/80 cm`, strop `100 cm`, `r=60 cm`) při zachování přesného vnitřního bednění KST (`4,65 × 2,15 × 2,00 m`).

### 2. Dva režimy 3D tisku (100 % vodotěsné STL na podložce `Z = 0`)
- **Pouze exteriér (1 kus):** plný vodotěsný odlitek připravený rovnou pro FDM i SLA tisk.
- **Oddělávací střecha + interiér (2 díly):**
  - korpus se **4 zarovnávacími čepy** (*samec*) v obvodových stěnách,
  - oddělávací stropnice s hladkým podhledem (nebo stropní výdřevou) a **4 protikusy** (*samice*), bez dorazového límce, s možností exportu **vzhůru nohama** pro tisk bez podpor,
  - možnost exportovat vnitřní vybavení sloučené do korpusu nebo jako samostatný STL soubor.
- **Spodní identifikační razítko na každém modelu (`Z = 0`):**
  - negativní propad **přesně 0,50 mm** (ve finálním měřítku tisku) pravým vektorovým fontem **Arial Black**, čitelný zleva doprava při pohledu zespodu: 1. řádek `KLEPETO`, 2. řádek typ objektu (např. `LO vz. 37 — A-180 - N` / `Z`), 3. řádek `https://klepeto.kuzelovi.cz/rop/`.

### 3. Historicky věrné detaily pilotního objektu A-180
- **Zapuštěná vana (obruba) stropu:** čtvrtkruhové zaoblení stropu `r=40/60 cm` plynule dobíhá do `hTotal` (z týlu ani boků nic nevystupuje), uvnitř je `10 cm` zapuštěná vana se sklonem `1:3` po bocích a týlu, **vpředu otevřená k nepříteli** pro odtok vody.
- **Hlavní střílny R245 (180°):** tmavě šedé ocelolitinové 5-stupňové vložky s úzkou svislou štěrbinou (bez novodobých dodatečných ok).
- **Vstupní chodbička a centrální pilíř (`a-180n.png`):**
  - snížená podlaha v úrovni podlahy objektu s vyvýšeným vnějším (`+18 cm`) a vnitřním (`+14 cm`) prahem, **bez výdřevy**,
  - **výklenek v levé stěně chodbičky** pro zasunutí otevřené mříže R238,
  - **asymetrická schodková vchodová střílna R241A** (vpravo) + **nasávací mřížka ventilátoru** (vlevo),
  - **malé boční zídky (výklenek)** v chodbě po stranách ventilátoru R244 a střílny R241A,
  - **rovný pravý líc pilíře s odskokem** do krátké vnitřní chodbičky za panty dveří R239.
- **Funkční otočná mříž R238 + pancéřové dveře R239 (od měřítka `≤ 1:100`):**
  - dva **nezávislé posuvníky otevření (`0°–90°`)** v 3D prohlížeči bez kolize se stěnou či vybavením,
  - pantová očka s vůlí `+0,25 mm` v korpusu + čepy na obou dveřích,
  - samostatný export **tiskové desky na plocho (`Z = 0`)** pro snadný tisk bez podpor.
- **Vzduchotechnika:** ruční ventilátor **R244** (klika v ose `+Y` do spojovací chodbičky, kónický komín s drátěnou mřížkou), **jediný široký mělký horní lapač zplodin** (digestoř) nad každou hlavní střílnou s odtahovou rourou končící uvnitř lapače a **lícujícími venkovními výdechy** přesně rovnoběžnými se stěnou.
- **Granátový skluz C:** kulatý (`Ø 16 cm`), strmý (`~52°`) v levém zadním zkosení těsně vedle vchodu s vnitřní rourou a poklopem.
- **Volitelné vnitřní vybavení:** střelecké stolky + žlábky chlazení + **TK vz. 37** na lafetě, palubková **výdřeva** stěn a stropu (mimo vstupní chodbičku), muniční bedny + lavice, detailní postavy **ČS vojáků 1938 (výška 175 cm**, přilba vz. 32, sumky vz. 24, plynová maska, chlebník) bez kolizí.
- **Volitelný zához (tráva):** v režimu interiéru pouze trávník na oddělávací stropnici; v režimu exteriéru navazující organická oválná hromada hlíny s 90° L-linií podél čela uší (zakulacené konce uší zůstávají odkryté).

### 4. Živé 3D & technické CAD výkresy (SVG)
- **Vícebarevný Three.js 3D náhled:** beton (šedá), výdřeva (okrová), nábytek/bedny (hnědá), ocelové prvky/zbraně/střílny/vzduchotechnika (tmavě šedá), osádka (vojenská zelená), zához (světle zelená), zvedání/skrývání střechy, 3D kóty.
- **Synchronizované SVG výkresy:** *Půdorys*, *Podélný řez I–I'*, *Příčný řez II–II'* generované živě ze stejných dat jako 3D model, včetně stažení SVG.
- **Rozšiřitelná databáze:** filtry podle oblasti/období a kategorie + formulář **+ Přidat objekt** (lokální uložení i export do JSON).

---

## Podpořte vývoj

Projekt je nekomerční, běží na dobrovolnictví. Pokud ti generátor nebo databáze pomáhají, můžeš vývoj podpořit dobrovolným příspěvkem **100 Kč** — QR platbou (`web/podpora-qr.jpg`) nebo převodem na **Air Bank 3301332010/3030** (zpráva pro příjemce `ROP2STL`). Příspěvky pokrývají provoz serveru, pořizování plánových podkladů a další vývoj. Děkuje Vilém Kužel.

## Architektura a struktura repozitáře

Aplikace běží **100 % na straně klienta (čisté ES6 moduly)** — nevyžaduje OpenSCAD ani Node.js na serveru, takže funguje na běžném sdíleném webhostingu i lokálně.

```text
web/
  index.php                   — katalog objektů s filtry a přidáváním karet
  objekt.php                  — karta objektu + 3D náhled + generátor STL + živé SVG výkresy
  preview-a180.html           — celoobrazovkový 3D prohlížeč a konfigurátor A-180
  style.css                   — styl aplikace (tmavý technický CAD vzhled)
  data/
    catalog.json              — seznam objektů (LO vz. 37, LO vz. 36, TO, atypy, zahraniční)
    objects/a-180.json        — detailní karta, parametry, varianty a prameny A-180
    objects/a-140.json …      — karty rovných variant A-140/160/200/220 (+ objekt.generator:
                                angleDeg/faceWidthM/depthM pro SSOT generátor; osádka bez rozestavení — TODO)
  js/
    geometry/
      polygon-ops.js          — přesná 2D triangulace s děrami (earcut), konformní MeshBuilder, kontrola vodotěsnosti
      font-arial-black.js     — vektorové obrysy písma Arial Black (103 znaků vč. české diakritiky)
      bottom-stamp.js         — sdílený generátor spodního negativního razítka (propad 0,5 mm: KLEPETO + typ objektu)
      lo37-a.js               — JEDINÝ ZDROJ PRAVDY rozměrů a geometrie A-180 (N i Z)
    mesh/
      a180-builder.js         — analytický 100% vodotěsný vícebarevný 3D generátor dílů A-180
      stl-exporter.js         — binární STL export (automatické usazení na Z=0, volitelné otočení střechy)
    drawings/
      svg-a180.js             — živý CAD SVG generátor (Půdorys, Řez I–I', Řez II–II')
    app-catalog.js            — logika katalogu, filtrů a formuláře + Přidat objekt
    app-object.js             — Three.js scéna, ovládání, živé STL/SVG exporty a QA stav
tools/
  serve-web.mjs               — lokální Node.js dev server pro testování web/ bez PHP
  qa-a180.mjs                 — automatická QA (38 vodotěsných STL, 10 ray-castů, kontrola SVG)
  render-a-variants.mjs       — generování STL + SVG rovných variant A-140/160/200/220 z SSOT VARIANTY_A
                                (výstup renders/aXX-n-1_87-*.stl|svg + renders/a-variants-sanity.json)
  deploy-ftp.py               — rekurzivní bezpečný FTP deploy (záloha → STOR → SIZE aserce)
scad/
  ropik-a.scad                — parametrický OpenSCAD zdroj pro lokální CLI export
data/                         — primární prameny (Denkschrift OKH 1941, KST výkresy ŘOP 1937, typové JSON)
docs/                         — metodologie, historie modelu v1–v17, pipeline a kvalita
specs/                        — SDD specifikace verzí (`a-180-v10`, `a-180-v11`, `a-180-v16`)
.github/ISSUE_TEMPLATE/       — strukturované české šablony pro hlášení chyb a návrhy objektů
CONTRIBUTING.md               — pravidla přispívání a povinná hlavička pro hlášení Issues
```

---

## Lokální spuštění, testování a nasazení

Požadavky pro lokální vývoj: **Node.js 18+** (pro dev server a QA), volitelně **Python 3.10+** (pro FTP deploy).

```bash
# 1. Spuštění lokálního náhledu webu (otevře http://127.0.0.1:8080/index.php)
node tools/serve-web.mjs

# 2. Spuštění automatické QA (38 vodotěsných STL + 10 3D ray-castů + SVG audit)
node tools/qa-a180.mjs

# 3. Kontrola souborů pro FTP nasazení bez nahrání
python3 tools/deploy-ftp.py --dry-run

# 4. FTP nasazení (přihlašovací údaje v gitignorovaném .env.local dle .env.example nebo v env)
python3 tools/deploy-ftp.py
```

---

## Hlášení chyb a zapojení do projektu

Našli jste v 3D modelu, výkresu nebo na webu chybu, anebo chcete přidat další typ pevnostního objektu?
Přečtěte si prosím [CONTRIBUTING.md](CONTRIBUTING.md) a použijte připravenou šablonu v sekci **Issues**.

Při hlášení chyby prosím vždy uveďte povinnou hlavičku:
1. **URL stránky a/nebo přesný typ objektu**,
2. **měřítko, provedení (`N`/`Z`) a režim**,
3. **detailní popis, co je špatně** (ideálně se screenshotem),
4. **jak by to mělo být správně** (včetně odkazu na dobový výkres nebo fotografii).

---

## Plán dalšího rozvoje

- [x] **Pilot LO vz. 37 — typ A-180 (v18):** kompletní parametrický generátor STL + SVG + 3D prohlížeč, spodní 0,5 mm razítko `KLEPETO`, QA 38/38 + 12/12 PASS, živé nasazení.
- [ ] Ostatní rozevření **LO vz. 37 typ A** (`A-120`, `A-140`, `A-160`, `A-200`, `A-220`).
- [ ] **LO vz. 37 typy B, C, D, E** a **LO vz. 36**.
- [ ] **Těžké opevnění (TO)** — pěchotní sruby, atypy a vybrané zahraniční objekty.
