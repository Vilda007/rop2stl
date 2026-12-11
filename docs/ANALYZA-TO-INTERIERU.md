# Analýza rozdělení interiéru československého těžkého opevnění (TO) 1935–1938

> **Účel dokumentu:** Souhrnná technická dokumentace a extrahované parametry vnitřních dispozic objektů těžkého opevnění (TO) získané z primárních archivních plánů ŘOP. Slouží jako autoritativní podklad pro přesnou přestavbu vnitřního členění v 3D enginech [to-srub.js](file:///D:/Vilda/Claude/ROP2STL/web/js/engines/to-srub.js), [to-tvrz.js](file:///D:/Vilda/Claude/ROP2STL/web/js/engines/to-tvrz.js) a [to-konkretni.js](file:///D:/Vilda/Claude/ROP2STL/web/js/engines/to-konkretni.js).
> **Strojově čitelná data (SSOT):** [to-interier-parametry.json](file:///D:/Vilda/Claude/ROP2STL/data/to-interier-parametry.json)

---

## 1. Zpracované primární prameny a archivní plány

| Štítek | Zdroj / archivní signatura | Obsah a rozlišení dat |
|---|---|---|
| `[VUA-BS8]` | **VHA Praha — fond ŘOP (NAD 960), karton 583, poř. č. 03** — **B-S 8 „Hřbitov“** (19. 5. 1936, M 1:100, výkresy č. 6, 7, 8) | **Kompletní originální kótované výkresy ŘOP** obou pater (`horní patro`, `dolní patro`) i obou řezů (`I-I'`, `II-II'`) s přesnými rozměry všech místností, stěn, příček i světlých rozměrů všech dveří v centimetrech! |
| `[VUA-BS7]` | **VHA Praha — fond ŘOP (NAD 960), karton 583, poř. č. 02** — **B-S 7** (1934/1937) | Raný jednopatrový petržalský srub (čelo 80 cm, strop 100 cm, světlá výška 180 cm, chodba 100 cm, ventilační příčka 30 cm). |
| `[DENKSCHRIFT]` | **OKH Berlin 1941 — Denkschrift über die tschecho-slowakische Landesbefestigung** ([pechotni-srub-oboustr.jpg](file:///D:/Vilda/Claude/ROP2STL/data/sources/plany/pechotni-srub-oboustr.jpg), [pechotni-srub-dvoupatr.jpg](file:///D:/Vilda/Claude/ROP2STL/data/sources/plany/pechotni-srub-dvoupatr.jpg)) | Kompletně zakótovaný půdorys i podélný a příčný řez typového dvoupatrového oboustranného pěchotního srubu III. st. odolnosti (severní hranice 1937–38). |
| `[TS20]` | **T-S 20 „Pláň“ (Zbečník, 1938, II. st.)** — [horni-patro.png](file:///D:/Vilda/Claude/ROP2STL/docs/plany/t-s-20/horni-patro.png), [dolni-patro.png](file:///D:/Vilda/Claude/ROP2STL/docs/plany/t-s-20/dolni-patro.png), [rezy.png](file:///D:/Vilda/Claude/ROP2STL/docs/plany/t-s-20/rezy.png) | Plány obou pater a řezů s grafickým měřítkem 0–4 m (`20,0 px/m` horní, `26,57 px/m` dolní) a kompletním značením všech místností ŘOP. |
| `[STACHELBERG]` | **Tvrz Stachelberg (IV. st.)** — 13 plánů v [docs/zdroje/stachelberg/imgy/](file:///D:/Vilda/Claude/ROP2STL/docs/zdroje/stachelberg/imgy/) (`T-S 70, 71, 72, 73, 74, 75, 76a, 77, 80, 80a, 81a, 81b, 82`) | Půdorysy všech tvrzových objektů vč. šachet `Vý II/III/IV`, dělové haly `T-S 77`, věže `OR` (`T-S 72`), vchodového objektu `T-S 80a` (`81a/81b/82` s měřítkem 0–4 m = `21,14 px/m`). |
| `[PRAZSKACARA]` | **MJ-S 13a „Hrádek“ (Šatov, III. st.)** — [horni-patro-prazskacara.jpg](file:///D:/Vilda/Claude/ROP2STL/docs/plany/mj-s-13a/horni-patro-prazskacara.jpg) | Půdorys horního patra izolovaného dělostřeleckého srubu (3× houfnice `Y` + `L1` + masivní podélná chodba). |
| `[STM]` | **Staroměstsko (`opevneni-stm.cz`, NPÚ)** — [stm-s-30](file:///D:/Vilda/Claude/ROP2STL/docs/plany/stm-s-30/README.md) až [stm-s-34](file:///D:/Vilda/Claude/ROP2STL/docs/plany/stm-s-34/README.md) | Dispozice oboustranných, jednostranných, výškově lomených i lehkých srubů (`StM-S 33` arabská 2). |
| `[ROP-SMERNICE]` | [to-dims.json](file:///D:/Vilda/Claude/ROP2STL/data/to-dims.json), [typologie](file:///D:/Vilda/Claude/ROP2STL/data/sources/typologie/), `bunkry.cz`, `core.ac.uk` | Konstrukční pravidla ŘOP, tabulky odolností, pancéřové dveře, výtahové šachty. |

---

## 2. Univerzální konstrukční pravidla ŘOP pro interiéry TO

### 2.1 Pravidlo maximálního rozponu stropu (`≤ 4,00 m`)
Z technických směrnic ŘOP i přímým proměřením originálních výkresů `[VUA-BS8]` a `[DENKSCHRIFT]` vyplývá zásadní statické pravidlo:
> **Žádná místnost pěchotního srubu nesměla mít světlý rozpon stropu větší než ~4,00 m** (v `B-S 8` kasematy `4,05 m`, v `Denkschriftu` kasematy `3,64 / 3,48 m`, čelní `Ma` max `4,20 m`).

Z toho plynou **dvě absolutní geometrická pravidla**, která současné 3D modely porušují:
1. **Nosný skelet ze stěn `1,00 m` (u arabu `0,80 m`) musí procházet svisle OBĚMA PATRY** přesně nad sebou — od základové desky až pod stropnici. Horní a dolní patro tedy **vždy sdílejí stejnou hlavní osnovu nosných polí!**
2. **Interiér NIKDY není jedna velká prázdná hala s tenkými přepážkami.** Je to soustava malých betonových komor (šířka `1,25–4,05 m`) napojených na **centrální podélnou chodbu šířky `0,90 m`** (`1,00–1,20 m` u tvrzových objektů).

### 2.2 Hierarchie tlouštěk vnitřních stěn a příček

| Typ vnitřní stěny | Tloušťka (reálná) | Kde se vyskytuje | Zdroj |
|---|---:|---|---|
| **Hlavní nosná ŽB stěna (říman I–IV)** | **1,00 m** | Příčné dělicí stěny sekcí (kasemata / vstup-SAS / schodiště / `SV` / `T`) a podélná stěna mezi kasematami `S` a chodbou (v `B-S 8` 1,00 m). Prochází skrz obě patra! | `[VUA-BS8]`, `[DENKSCHRIFT]` |
| **Hlavní nosná ŽB stěna (arab 1–2)** | **0,80 m** | Nosné vnitřní dělení u lehkých srubů odolnosti 1 a 2. | `[ROP-SMERNICE]` |
| **Sekundární ŽB stěna** | **0,50 m** | Podélná stěna mezi chodbou a kasematami (`Denkschrift`: 50 cm), přepážka mezi vstupní chodbičkou `E` a `SAS` (`B-S 8`: 50 cm nahoře i dole mezi `Mk` a `P`). | `[VUA-BS8]`, `[DENKSCHRIFT]` |
| **Střední dělící stěna** | **0,30 m** | Stěna mezi chodbou a čelními místnostmi (`Denkschrift`: 30 cm), stěna u schodiště / ventilace (`B-S 7`: 30 cm). | `[DENKSCHRIFT]`, `[VUA-BS7]` |
| **Tenká nenosná příčka (cihlová)** | **0,15 m** | Dělení podružných místností: čelní stěna chodby před `SV`/`T`/`L`/`WC`, příčky mezi `SV`/`T`, `L`/`N`/`WC`/`WC`, stěna kolem schodiště a předsíně (`B-S 8` i `Denkschrift` shodně přesně **15 cm**). | `[VUA-BS8]`, `[DENKSCHRIFT]` |

> **Poznámka pro 3D tisk (měřítko 1:160 vs 1:72):**
> V měřítku **1:160** (`6,25 mm/m`) má nosná `1,00 m` zeď přesně **`6,25 mm`** a `0,50 m` stěna **`3,13 mm`** — rozdíl mezi nosnou ŽB konstrukcí a tenkou příčkou bude v tisku dramaticky zřetelný! U `0,15 m` cihlové příčky (`0,94 mm` v 1:160) použijeme v enginu spodní tiskový limit `max(0.15, 1.2 / mmPerM)` (= `1,2 mm` v 1:160 = 3 perimetry trysky 0,4 mm; ve velkých měřítkách 1:72 přesných `0,15 m` = `2,1 mm`).

### 2.3 Svislé rozměry pater a stropních desek

| Parametr | B-S 8 (1936, II. st.) `[VUA-BS8]` | Typový srub III. st. `[DENKSCHRIFT]` | Tvrzový pěch. IV. st. | Dělostřelecký srub IV. st. | Lehký srub arab 2 `[STM]` |
|---|---:|---:|---:|---:|---:|
| **Stropní ŽB deska** | 2,00 m | 2,55 m (II: 2,00 m) | 3,50 m | 3,50 m | 1,25 m |
| **Světlá výška horního patra** | **2,40 m** | **2,25 m** (kasematy) / **2,40 m** (čelo) | 2,40 m | 2,75–2,90 m | 2,20 m |
| **Mezipatrová ŽB deska** | **0,40 m** | **0,50 m** | 0,50 m | 0,60 m | 0,40 m |
| **Světlá výška dolního patra** | **2,10 m** | **2,40 m** (čelo) / **2,55 m** (`Lü`) | 2,40 m | 2,60 m | 2,10 m |
| **Základová ŽB deska** | 0,50 m | 0,50 m (+0,20 m podklad) | 0,60 m | 0,80 m | 0,45 m |
| **Výškový rozdíl podlah** | **2,50 m** | **2,90 m** | 2,90 m | 3,20 m | 2,50 m |
| **Celková výška betonu** | 7,40 m | 8,55 m | ~9,50 m | ~10,3 m | ~6,40 m |

### 2.4 Chodby, dveře, schodiště a šachty

| Prvek | Ověřený rozměr | Detail / poznámka | Zdroj |
|---|---|---|---|
| **Hlavní podélná chodba** | **0,90 m** (tvrzové **1,00–1,20 m**) | Prochází středem objektu rovnoběžně s čelní stěnou v OBĚMA patry. | `[VUA-BS8]`, `[DENKSCHRIFT]` |
| **Vstupní chodba `E`** | **1,00 m → 90° lom → 0,90 m** | Vždy zalomená do pravého úhlu (ochrana proti střepinám/přímému zásahu); osu vchodu kryje střílna `lk-10/20` nebo pistolová střílna + mřížové dveře. | `[VUA-BS8]`, `[DENKSCHRIFT]`, `[TS20]` |
| **Protiplynová předsíň `SAS`** | **0,90 × 1,80–2,00 m** | Uzavřena dvěma pancéřovými/plynotěsnými dveřmi za sebou (vnější 30 mm ocel ~600 kg + vnitřní 15 mm ~450 kg). | `[VUA-BS8]`, `[ROP-SMERNICE]` |
| **Dveře: vstup `E`, `SAS`, kasematy `S`, strojovna `A`, filtrovna `F`** | **85 × 200 cm** (práh 15 cm) | Širší průchod pro manipulaci se zbraněmi, lafetami a bednami střeliva. | `[VUA-BS8]` |
| **Dveře: velitel `SV`** | **85 × 195 cm** | Kancelář velitele napojená přímo na hlavní chodbu. | `[VUA-BS8]` |
| **Dveře: telefonista `T`** | **65 × 195 cm** | Hned vedle `SV` (odděleno 15 cm příčkou s komunikačním okénkem). | `[VUA-BS8]` |
| **Dveře: sklady `M47`/`Mk`/`G`, `WC`, `Um4`, `Up2`, `P`, `B`** | **65 × 178 cm** (nahoře) / **65 × 200 cm** (dole) | Úzké vnitřní průchody do skladů, ubikací a ke zvonovým šachtám. | `[VUA-BS8]` |
| **Dvouramenné schodiště** | šachta **1,70–2,15 m** (rameno **0,80 m**) | **VŽDY dvouramenné se 180° mezipodestou** (výška stupně ~17 cm), uzavřené mezi nosnou `1,00 m` a `0,15–0,30 m` stěnou — nikdy ne přímý jednoramenný pás uprostřed! | `[VUA-BS8]`, `[DENKSCHRIFT]`, `[TS20]` |
| **Tvrzová výtahová šachta `Vý`** | `Vý-II`: **3,2×4,1 m**, `Vý-III`: **3,65×4,55 m**, `Vý-IV`: **4,6×5,2 m** | 1–2 výtahy uprostřed obklopené obvodovým 0,80 m schodištěm a přetlakovou `SAS`; nahrazuje venkovní vchod u tvrzových srubů! | `[ROP-SMERNICE]`, `[STACHELBERG]` |
| **Šachta pancéřového zvonu** | vnitřní **Ø 1,42–1,46 m**, ocel **30 cm**, žebříková chodbička **0,80 m** | Zvon je uložen v masivních čelních uších / výběžcích; pod ním je vždy malý pohotovostní sklad `Mk` a žebřík `ž`. | `[VUA-BS8]`, `[DENKSCHRIFT]` |
| **Diamantový příkop `O`** | šířka **1,50–1,70 m**, hloubka **2,52–3,20 m** | Přiléhá k úrovni dolního patra pod střílnami (stěna mezi příkopem a dolním patrem `1,25 m`, vnější stěna příkopu `1,00 m`). | `[VUA-BS8]`, `[DENKSCHRIFT]` |

---

## 3. Úplný slovník zkratek místností na plánech ŘOP

| Kód | Význam na československých výkresech ŘOP | Německý ekvivalent (`Denkschrift`) | Patro |
|---|---|---|---|
| **S** | Střelecká místnost (kasemata hlavních zbraní `d4-k`/`47k`, `2k`, `lk`) | `K` (Kasematte) | horní |
| **SV** / **SVd** | Stanoviště a kancelář velitele objektu / dělostřeleckého velitele | `F` (Führerraum) | horní |
| **T** | Telefonní ústředna (telefonista) | `T` (Telefon) | horní |
| **Tz** / **R** (**Ra**) | Zemní telegrafie (`Tz`) + radiostanice (`R`/`Ra`) | — | dolní |
| **E** | Vchod / lomená vstupní chodbička | Eingang | horní |
| **SAS** | Protiplynová přetlaková předsíň | Gasschleuse | horní (u tvrzových u `Vý`) |
| **Md4** (`M47`) | Sklad střeliva pro 4cm kanón vz. 36 (ráže 47 mm) | `Mu` | horní (i dolní) |
| **Md10** | Pohotovostní sklad 10cm střeliva (dělostřelecké sruby) | — | horní |
| **Mk** | Sklad střeliva pro kulomety (často u šachet zvonů) | `Mu` | horní + dolní |
| **Gr** (`G`) | Sklad ručních granátů | — | dolní |
| **A** | Strojovna (dieselagregát `M`, rozvodna) | `Lü` / Maschinenraum | dolní |
| **F** | Filtrovna (kolektivní filtračně-ventilační zařízení) | `Lü` (Lüftungsraum) | dolní |
| **Um** / **Up** | Ubikace mužstva (`Um4`, `Um8`, `Um14`) / poddůstojníků (`Up2`, `Up6`) | `Ma` (Mannschaftsraum) | dolní (výjimečně horní) |
| **Upd** / **Udd** | Ubikace dělostřeleckých poddůstojníků / důstojníka | — | horní/dolní |
| **L** / **WC** | Umývárna (`Lavabo`) a záchody (1–2 kabinky) | `WC` | dolní (v `B-S 8` horní) |
| **B** | Sklad pohonných hmot (nafta, olej pro agregát) | — | dolní |
| **C** | Vrtaná studna (u strojovny `A` nebo filtrovny `F`) | Brunnen | dolní |
| **P** | Sklad potravin (proviantu) | Proviant | dolní |
| **N** (`N2/N3/N4`) | Vodní nádrže / obslužné a schodišťové komory | — | horní + dolní |
| **Y** | Sklad ženijního nářadí (v `T-S 20` dole značení schodiště) | — | dolní |
| **O** | Diamantový příkop / odpadní šachta pod střílnami | Graben | úroveň dolního patra |
| **Vý** (`Vý-II..IV`) | Výtahová a schodišťová šachta do podzemí tvrze | Schacht | obě patra → podzemí |
| **Sk** / **DK** | Pohotovostní munice pod věží `OR` (`T-S 72`) / dekontaminační komora (`T-S 80a`) | — | horní |
| **Zlk / Zk / Zp / K2k** | Pancéřové zvony (LK, TK, pozorovací) a kopule dvojčete TK | Panzerkuppel | stropnice (+ šachta `ž`) |

---

## 4. Schematické dispozice podle jednotlivých archetypů TO

### 4.1 Typový oboustranný dvoupatrový pěchotní srub (`B-S 8` / `Denkschrift` / `T-S 20`)

Všechny tři primární prameny potvrzují **totožnou křížovou / dvouřadou kostru** rozdělenou podélnou `0,90 m` chodbou a `1,00 m` nosnými stěnami procházejícími skrz obě patra:

```text
======================== HORNÍ (BOJOVÉ) PATRO (čelo nahoře = nepřítel) ========================
              [ 2,25–2,75 m ČELNÍ ŽB STĚNA (před ní 4 m kamenná rovnanina) ]
  ┌──────────┬────────────┬──────────█──────────█──────────┬─────────────────┬──────────┐
  │ Zvon Zm  │   M47 /    │Schodiště █   SV     █    T     │  L | 3×N | 2×WC │ Zvon Zm  │
  │  + Mk    │   Md4      │(2 ramena)█ (2,40 m) █ (1,25 m) │ (15 cm příčky)  │  + Mk    │
  └───┬──┬───┴────┬──┬────┴───┬──┬───█───┬──┬───█───┬──┬───┴────┬──┬─────────┴───┬──┬───┘
      │65│        │65│        │  │   [15 cm příčka / 30 cm]     │65│             │65│
  ════╧══╧════════╧══╧════════╧══╧═══════╧══╧═══════╧══╧════════╧══╧═════════════╧══╧════
                  HLAVNÍ PODÉLNÁ CHODBA (šířka 0,90 m, skrz celý objekt)
  ════╤══╤════════════════════█══════╤══╤═══════█════════════════════════════╤══╤════════
      │85│   [1,00 m nosná]   █      │85│ (SAS) █      [1,00 m nosná]        │85│
  ┌───┴──┴────────────────────█──────┴──┴─┬─────█────────────────────────────┴──┴───────┐
  │                           █   SAS     │0,50 █                                       │
  │   LEVÁ KASEMATA  S        █ 0,90×2,00 │zeď  █        PRAVÁ KASEMATA  S              │
  │   (4,05 × 4,60 m)         █────┬──┬───┘     █        (4,05 × 4,60 m)                │
  │   ◄── 47k / 2k / lk       █    │85│  E 1,00 █        47k / 2k / lk ──►              │
  │                           █    └──┴─┐       █                                       │
  └───────────────────────────█─────────┴───────█───────────────────────────────────────┘
       [1,00 m týlová stěna + 90° lomený vchod E se střílnou lk-10/20]

======================== DOLNÍ (TÝLOVÉ) PATRO (přesně pod horním!) ============================
  ┌──────────┬────────────┬──────────█──────────█────────────────────────────┬──────────┐
  │   Gr     │    Um4     │Schodiště █   Up2    █       STROJOVNA  A         │  PHM B   │
  │(granáty) │ (4 lůžka)  │(2 ramena)█ (2,40 m) █    (dieselagregát M)       │ (nafta)  │
  └───┬──┬───┴────┬──┬────┴───┬──┬───█───┬──┬───█──────────┬──┬──────────────┴───┬──┬───┘
  ════╧══╧════════╧══╧════════╧══╧═══════╧══╧══════════════╧══╧══════════════════╧══╧════
                  HLAVNÍ PODÉLNÁ CHODBA DOLNÍHO PATRA (šířka 0,90 m)
  ════╤══╤════════════════════█═════╤══╤═╤══╤═══█════════════════════════════╤══╤════════
  ┌───┴──┴───┬────────────────█─────┴──┴─┼──┴───█───────────────────────┬────┴──┴───────┐
  │ Příkop O │   UBIKACE Um8  █    Mk    │  P   █     FILTROVNA  F      │   Příkop O    │
  │ (1,50 m) │  (4,05×4,60 m) █  (0,90)  │(0,90)█    (4,05×4,60 m)      │   (1,50 m)    │
  │          │  pod levou S   █  pod E   │podSAS█    pod pravou S (+C)  │               │
  └──────────┴────────────────█──────────┴──────█───────────────────────┴───────────────┘
```
*(Poznámka: U severohraničních srubů 1938 typu `T-S 20 Pláň` se `L` a `2×WC` přesunuly do dolního patra pod střední sekci, zatímco horní patro získalo čelní výběžek k pozorovacímu zvonu `Zp` a dělostřelecké ubikace `Upd2`/`SVd`; základní mřížka nosných 1,00m zdí + 0,90m chodby však zůstává shodná!)*

### 4.2 Lehký pěchotní srub odolnosti „arab 2“ (`StM-S 33 „Lesík“`)
- **Zásadní zjištění a oprava:** Na rozdíl od dřívější poznámky v [stm-s-33/README.md](file:///D:/Vilda/Claude/ROP2STL/docs/plany/stm-s-33/README.md) je **StM-S 33 dvoupatrový** (ověřeno `opevneni-stm.cz` a NPÚ), avšak obě patra propojuje pouze **ocelový žebřík připevněný ke stěně** (nemá schodiště!).
- **Dispozice:** Zjednodušený půdorys **bez samostatných podélných chodeb** — osádka prochází přímo skrz střelecké místnosti; nosné stěny `0,80 m`, minimum tenkých cihlových příček, vchod `E` krytý střílnou a polokruhovou stěnou `Zlk`.

### 4.3 Tvrzové pěchotní sruby (`T-S 73 „Polom“`, `T-S 72 „Chlum“`)
- **Nemají venkovní vchod `E`** — centrálním uzlem interiéru je **obdélníková výtahová a schodišťová šachta `Vý` (`Vý-II`/`Vý-III`)** obklopená obvodovým schodištěm a přetlakovou komorou `SAS`, z níž vybíhají `1,00–1,20 m` chodby ke kasematám a zvonům.
- **`T-S 73 „Polom“`** (`t-s-73-pudorys.jpg`): **Dvě oddělené kasematy `S`** (levá `d4-k + lk` střílí vlevo; pravá zadní `d4-k + lk` střílí šikmo vpravo-dozadu!), uprostřed `Vý` + `SAS` + `T` + `Mk` (pod `K2k`), šikmá chodba k čelnímu `Zp`, vpravo `Udd`, `Upd2`, `SV` a `2× Zlk`.
- **`T-S 72 „Chlum“`** (`t-s-72-pudorys.jpg`): Vlevo-vpředu šachta kulometné věže `OR` + pod ní pohotovostní muniční sklad `Sk`; uprostřed `Vý-II` + `SAS` + `Md4` + `SV` + čelní výběžek `Zp`; **vpravo střelecká místnost `S` (`d4-k + 2k + lk`) střílející VPRAVO** směrem k `T-S 71`!

### 4.4 Dělostřelecké sruby (`T-S 77` tvrzový IV. st. a `MJ-S 13a „Hrádek“` izolovaný III. st.)
- **Bojová hala 3× 10cm houfnic:** Všechna tři pilovitě uspořádaná děla (`1.D, 2.D, 3.D` resp. `Y`) stojí v **jedné souvislé otevřené hale**; mezi střílnami jsou pouze krátké pilíře s pohotovostními muničními nikami `Md10` — **NE plné stěny k zadní stěně**!
- **Tvrzový `T-S 77`:** Celková délka ~`47–48 m`; vlevo-vzadu obrovská šachta **`Vý-IV`** (dva výtahy + schodiště) + `SAS` + `N3` + `2× Zlk` v uších + vpravo-vzadu `lk-10/20`.
- **Izolovaný `MJ-S 13a „Hrádek“`:** Za otevřenou 3-dělovou halou probíhá **masivní ~1,00 m podélná nosná zeď se 3 samostatnými dveřními průchody**, která odděluje zadní řadu místností (velitelství, schodiště do dolního muničního patra, sklady a šikmý levý zadní vchod se 2 pancéřovými dveřmi); vlevo je samostatně oddělená kasemata `L1/LK`.

### 4.5 Vchodový objekt dělostřelecké tvrze (`T-S 80a` / `K-S 22a „Krok“`)
```text
 [VJEZDOVÝ PORTÁL]
        │  (brána A: mřížová vrata)
        │  (brána B: 1. pancéřová / padací vrata)
        ▼
         ╲  (45° ZALOMENÍ VJEZDOVÉHO TUNELU — ochrana proti tlakové vlně!)
          ╲ (brána C: 2. posuvná pancéřová vrata v ohybu)
           ▼
   ┌──────────────────────────────────────────────────────────────┐
   │  KOLEJIŠTĚ (600 mm dráha)  |  PŘEKLADIŠTĚ (4 nosné pilíře)   │  ──► do podzemí tvrze
   │                            |  VENTILÁTORY                    │
   └──────────────────────────────────────────────────────────────┘
   + Oddělený zakřivený PĚŠÍ VCHOD → SAS → SV → DK (dekontaminace)
   + 2 samostatné kasematy S (d4-k) + 2× pancéřový zvon Zlk!
```

---

## 5. Audit nesrovnalostí v současných 3D modelech TO

Podrobným porovnáním archivních plánů se zdrojovým kódem enginů byly identifikovány tyto konkrétní chyby:

| ID | Soubor a řádky | Závažnost | Současný stav v 3D modelu | Skutečnost dle archivních plánů |
|---|---|---|---|---|
| **BUG-TO-01** | [to-srub.js](file:///D:/Vilda/Claude/ROP2STL/web/js/engines/to-srub.js#L698-L728) a [L902-L941](file:///D:/Vilda/Claude/ROP2STL/web/js/engines/to-srub.js#L902-L941) | **KRITICKÁ** | Horní patro má jen 2 tenké 0,40m přepážky + rovnou SAS bez zalomení; dolní patro má 4 nesouosé 0,40m příčky; schodiště je jednoramenný přímý pás uprostřed. | Podélná `0,90 m` chodba v OBĚMA patrech, **souosé `1,00 m` nosné ŽB stěny** skrz obě patra (max rozpon `4 m`), 90° lomený vstup `E` + `SAS` (`0,50 m` dělicí zeď), **dvouramenné 180° schodiště** v uzavřené `1,70–2,15 m` šachtě, čelní `15 cm` příčky (`SV`/`T`/`L`/`WC`/`M47`), zvonové šachty `Mk+ž` v uších! |
| **BUG-TO-02** | [to-konkretni.js](file:///D:/Vilda/Claude/ROP2STL/web/js/engines/to-konkretni.js#L225-L528) | **KRITICKÁ** | Všech 7 konkrétních objektů má pouze prázdný obdélník `roomPolyCCW` a 1–3 dekorativní kvádry `partitions` bez chodeb, dveří, SAS a bez dolního patra. | Každý konkrétní objekt má ověřenou, svébytnou dispozici (křížová chodba `T-S 20`, šachty `Vý` + `SAS` u `T-S 72/73/80`, 1 m podélná zeď v `MJ-S 13a`). |
| **BUG-TO-03** | [to-konkretni.js](file:///D:/Vilda/Claude/ROP2STL/web/js/engines/to-konkretni.js#L280-L323) | **VYSOKÁ** | `T-S 73 „Polom“` má `L1-R` mířící kolmo dozadu (`[0,-1]`) a jednoduchý plný blok uprostřed místo šachty `Vý`. | Pravá zadní kasemata `S` střílí šikmo vpravo-dozadu; uprostřed je dutá šachta `Vý` s obvodovým schodištěm + `SAS` + šikmá chodba k `Zp`. |
| **BUG-TO-04** | [to-konkretni.js](file:///D:/Vilda/Claude/ROP2STL/web/js/engines/to-konkretni.js#L484-L528) | **VYSOKÁ** | `StM-S 33 „Lesík“` je veden a modelován jako jednopatrový. | Dle `opevneni-stm.cz` a NPÚ je **dvoupatrový** (arabská 2, 490 m³), patra propojena pouze **ocelovým žebříkem** bez schodiště a bez samostatných chodeb. |
| **BUG-TO-05** | [to-tvrz.js](file:///D:/Vilda/Claude/ROP2STL/web/js/engines/to-tvrz.js#L327-L461) a [L962-L966](file:///D:/Vilda/Claude/ROP2STL/web/js/engines/to-tvrz.js#L962-L966) | **VYSOKÁ** | Dělostřelecký srub (`T-S 77`) má délku 36 m, chybí mu šachta `Vý-IV`, `SAS`, muniční niky `Md10` i dolní muniční patro. | Délka ~47–48 m, otevřená pilovitá dělová hala s krátkými pilíři/nikami `Md10` + vlevo-vzadu velká šachta `Vý-IV` (2 výtahy + schodiště) + `SAS`. |
| **BUG-TO-06** | [to-tvrz.js](file:///D:/Vilda/Claude/ROP2STL/web/js/engines/to-tvrz.js#L463-L564) | **VYSOKÁ** | Vchodový objekt (`T-S 80a` / `K-S 22a`) je rovný prázdný kvádr bez vnitřního členění. | **45° zalomený vjezdový tunel** se 3 sekvenčními vraty (`A`/`B`/`C`), 4 pilíři překladiště + kolejiště 600 mm + ventilátory + oddělený zakřivený pěší vstup se `SAS` a 2 samostatné kasematy `S`. |
| **BUG-TO-07** | [to-konkretni.js](file:///D:/Vilda/Claude/ROP2STL/web/js/engines/to-konkretni.js#L434-L482) | **STŘEDNÍ** | `MJ-S 13a „Hrádek“` má 2 kolmé přepážky mezi houfnicemi `Y` a postrádá zadní chodbu/zeď. | Dělová hala 3× `Y` je souvislá; za ní vede **masivní ~1,00 m podélná zeď se 3 dveřními otvory** oddělující zadní místnosti + oddělená levá kasemata `L1`. |

---

## 6. Doporučená pravidla pro přestavbu 3D interiérů TO (další krok)

1. **Jednotný generátor vnitřních stěn s dveřními otvory a překlady (`addInteriorWallWithDoors`):**
   - Každá vnitřní stěna má explicitní typ (`loadBearing: 1.00 m`, `secondary: 0.50 m`, `partition: max(0.15, 1.2 / mmPerM)`), počáteční a koncový bod `(x0,y0)→(x1,y1)` a seznam dveřních otvorů `{ pos, w, h }` (`0,85×2,00 m` pro `E`/`SAS`/`S`/`A`/`F`, `0,65×1,85 m` pro `T`/`M47`/`WC`/`Um`/`Up`/`P`/`B`).
   - Dveřní otvory vždy obsahují horní překlad (do `hKorpus - 0,04 m`), aby byl z ptačí perspektivy i v řezu jednoznačně zřetelný průchod mezi místnostmi a přitom zůstal zachován vodotěsný manifold!
2. **Svislá souosost obou pater (pravidlo `B-S 8` + `Denkschrift`):**
   - Všechny `1,00 m` nosné stěny (příčné dělení sekcí + podélná stěna podél chodby) definovat v jednom poli `loadBearingWalls` a vykreslovat je na **identických XY souřadnicích v dolním i horním patře**!
3. **Dvouramenné schodiště (v izolovaných srubech) a šachty `Vý` (v tvrzových):**
   - V izolovaných dvoupodlažních srubech nahradit přímé schody skutečným **dvouramenným 180° schodištěm s mezipodestou** v šachtě `1,80–2,10 m` (a odpovídajícím otvorem v mezipatrové desce).
   - V tvrzových objektech (`T-S 73`, `T-S 72`, `T-S 77`, `T-S 80`, `Věž RO`) vykreslit dutou **výtahovou šachtu `Vý`** obklopenou obvodovým schodištěm a přilehlou přetlakovou `SAS`.
4. **Kruhové zvonové šachty v uších:**
   - Do bočních uší / výběžků prodloužit vnitřní šachtu (`Ø 1,46 m` + přístupová chodbička `0,80 m` + komora `Mk`) přesně pod střed každého pancéřového zvonu (`Zk`/`Zlk`/`Zp`), aby zvon nestál „nad plným betonem“.
5. **Přesný 2D půdorys v CAD SVG výkresech:**
   - Ze stejného pole `interiorWalls` generovat jak 3D geometrii, tak SVG půdorysy (s šrafováním 1,00 m nosných zdí odlišeným od 0,15 m příček a se skutečnými kódy ŘOP: `S`, `SV`, `T`, `E`, `SAS`, `M47`, `Mk`, `A`, `F`, `Um`, `Up`, `L`, `WC`, `P`, `B`, `C`, `O`, `Vý`).
