# Metodologie a prameny (v16)

Jak se v katalogu **rop2stl** určuje tvarová pravda modelů. Toto je **závazný postup** — porušení (vzorkování z deformované komerční tiskovky) vedlo k zamítnutým raným verzím v9/v10.

## Provenienční štítky

| Štítek | Význam | Kredibilita tvaru |
|---|---|---|
| `[DENK]` | Denkschrift OKH 1941 (*Denkschrift über die tschecho-slowakische Landesbefestigung*, list typ A) | **primární** |
| `[KST]` | Originální stavební výkresy ŘOP 1937 (`data/kst/`: `A140Z_rezy.pdf`, `A160Z.pdf`, `A120N.pdf`, `A220N.pdf`, `Pril-37-detaily-a.pdf`) | **primární** |
| `[VUA]` | Originální plánová dokumentace ŘOP 1937, digitalizovaná ve VHA Badatelně — fond Ředitelství opevňovacích prací (NAD 960): kartony 571–579 (LO vz. 37 typ A, rozevření A-120..A-220 vč. lomených/zesílených, 76 jednotek) + 584–587 (LO vz. 36 B1/B2/C1/C2/D1/E, 26 jednotek); index s přímými URL `data/vua-plany-lo.json`, stahování `tools/vua-fetch.py` | **primární (originál, nadřazeno kopím [DENK]/[KST])** |
| `[FOTO]` | Ověřená dobová / muzejní fotodokumentace a zaměřené výkresy (`ropiky.net/draws/a-180n.png`, `stachelberg.cz`, `majdalena.estranky.cz`, `bunkry.cz`, `opevneni.eu`, `martinmarek.eu`, `bazos.cz`) | **primární pro detaily a vybavení** |
| `[MOS]` | 3D tištěné modely e-shopu Modely opevnění (modely-opevneni.cz) — kompletní rodina typ A (A-120..A-220 × N/Z + atypické lomené A-120Z vlevo, A-140Z VII/LI/27, A-160Z III/10/3114, A-160Z XXXVI/41); fotografie per měřítko v indexu `data/mos-modely-opevneni.json` | **sekundární — jen tvarová/siluetová reference** (silueta, lomenost, sklon střílny), nikdy zdroj rozměrů |
| `[≈]` | Odvozený / modelářský rozměr (např. tiskové vůle pantů nebo ochrana min. tloušťky stěn) | vždy explicitně označen |

## Zásady projektu

1. **Tvarová pravda výhradně z primárních pramenů** (`[DENK]`, `[KST]`, `[VUA]`, `[FOTO]`). Komerční STL tiskovky se nikdy nepoužívají jako **geometrický** vzor (rozměry/tolerance). `[MOS]` (modely-opevneni.cz, pokyn Vilda 8.12.2026) je výjimka ve smyslu **tvarové** reference: slouží k porovnání siluety, lomenosti a celkového vzhledu — rozměry i detaily z nich nikdy neměříme, to patří výhradně primárním pramenům.
2. **Jediný zdroj pravdy (Single Source of Truth):** všechny rozměry a souřadnice A-180 žijí výhradně v [web/js/geometry/lo37-a.js](../web/js/geometry/lo37-a.js). Z něj živě čte 3D generátor ([a180-builder.js](../web/js/mesh/a180-builder.js)), CAD SVG generátor ([svg-a180.js](../web/js/drawings/svg-a180.js)), tabulka rozměrů na kartě ([app-object.js](../web/js/app-object.js)) i QA ([qa-a180.mjs](../tools/qa-a180.mjs)).
3. **Žádná tichá deformace rozměrů:** případná ochrana minimální tisknutelné tloušťky u malých měřítek (N / TT) je uživatelsky vypínatelná a doprovázená varováním.
4. **Každá změna prochází automatickou QA** (`node tools/qa-a180.mjs`) + vizuální kontrolou vyrenderovaných 3D náhledů před publikací.
5. **Osádka (pravidlo ownera 8.12.2026, standard celého katalogu):** počet figur vždy dle historického stavu objektu (typ A = 7 mužů). Rozmístění v SSOT (`spec.crew`, pozice relativní k `yFrontIn`/`yEmbrAxis`) a kolizně validované `tools/crew-collision-check.mjs`: žádná figura neproniká do korpusu/výdřevy/vybavenství/dveří; výjimkou je rolový toleranční model kovu (ruce/rukáv nad 1,05 m = kontakt ≤ 30 mm — střelec fyzicky drží zbraň, [FOTO]) a kontaktní rozestup figur (bbox clearance ≥ 5 cm, reálně se osádka u zbraně tiskne).

---

## Inventář ověřených pramenů pro A-180 (v16)

| Pramen | Obsah | Použití ve v16 |
|---|---|---|
| `data/denkschrift-lo37-typ-a.jpg` | Plán A-180 N: čelo `8,70 m`, hloubka `3,45 m`, stěny `0,80/0,60/0,50 m`, interiér `2,15 m`, vchod `0,65 m`, osy střílen `180°`, vějíře `60°` | půdorys N, základní vnější rozměry |
| `data/kst/A140Z_rezy.pdf` | Řezy I–I' a II–II' (identické bednění pro A-120..A-220): interiér `4,65 × 2,15 × 2,00 m`, podlaha `0,50 m`, strop `0,60 N / 1,00 Z`, osa střílen `1,30 m`, snížená chodbička + prahy | všechny výšky, vnitřní dispozice, provedení Z |
| `data/kst/Pril-37-detaily-a.pdf` | Zaoblení stropu `r = 40 cm (N) / 60 cm (Z)`, zapuštěná obruba stropu (`10 cm` okraj + `1:3` sklon), tabulka granátového skluzu C | střešní profil, zapuštěná vana, skluz C |
| `ropiky.net/draws/a-180n.png` | Přesný půdorys A-180 N se zařízením: vchodová mříž R238, pancéřové dveře R239 (rovný zadní úsek pro plné otevření 90°), asymetrická R241A vpravo, nasávání vlevo, R244 s klikou do chodby, poloha skluzu C a obou výdechů | detailní dispozice vchodu, R244, R239, výdechů a skluzu C |
| `bunkry.cz` (`c192-9.jpg`, str. 134–135) | Kamenná předloha, zemní zához `1:3` s plynulým zaoblením a odkrytými betonovými ušima | organický oválný exteriérový zához + drn na stropnici |
| `stachelberg.cz` (`367_106.jpg`) & `bazos.cz` (`226457005.jpg`) | Reálný ruční ventilátor R244: sací příruba vzadu, spirální buben, hranatá převodovka vpředu, **klika v ose `+Y` do chodby**, kónický výfukový komín s čtvercovou mřížkou | kompletní geometrie a orientace R244 |
| `majdalena.estranky.cz` (`snimek-004.jpg`, `snimek-009.jpg`) | Široký mělký obloukový lapač zplodin nad střílnou + odtahová roura uvnitř lapače + lícující vnější výdech | lapače zplodin + lícující výdechy |
| `opevneni.eu`, `martinmarek.eu`, `ropiky.cz` | Ocelolitinové 5-stupňové hlavní střílny R245 s úzkou svislou štěrbinou (bez dodatečných spodních ok) | vložky střílen R245 a R241A |
| [VHA Badatelna — fond ŘOP NAD 960](https://vuapraha.cz/badatelna/fondy/1/b6303256-7a34-4557-9f0a-5556de819e17) | **Kompletní archivní plány LO** (8.12.2026 zmapováno): kartony 571–579 = LO vz. 37 typ A **76 jednotek** (A-120/140/160/180/200/220 × rovný/lomený/zesílený/lomený zesílený, k574–575 celá rodina A-180), kartony 584–587 = **LO vz. 36 B1/B2 (RO 80/90/100) + C1/C2/D1/E/Ez 26 jednotek**; k582–583 TO B-S (20 jednotek, index). Struktura: soupravy = titulní index + desky + plány/řezy/armaturní listy | Originál `[VUA]` — rozličení sporů, měření chybějících kót (typ E!), armatury detailů; strojově čitelný index `data/vua-plany-lo.json`, PDF stahuje `tools/vua-fetch.py` do `data/vua/` (lokově, v repu jen index) |
| [Modely opevnění — interaktivní průvodce](https://www.modely-opevneni.cz/interaktivni-pruvodce-byberem/) | 3D tištěné modely LO vz. 37 typ A ve měřítcích 1/16–1/144: **všechna rozevření A-120..A-220 × N/Z (10 objektů) + 4 atypické lomené** (A-120Z lomený vlevo, A-140Z VII/LI/27, A-160Z III/10/3114, A-160Z XXXVI/41); fotky per měřítko, data z Heureka feedu + `pruvodce.xml` (wizard `lo-wizard.js`) | `[MOS]` tvarová/siluetová reference (lomenost, sklon střílny, celkový vzhled) — **nikdy rozměrový pramen**; index `data/mos-modely-opevneni.json` (pokyn Vilda 8.12.2026) |

---

## Ověřené rozměry A-180 (1:1 v metrech — N vs. Z)

| Parametr | Normální (N) | Zesílený (Z) | Provenience |
|---|---|---|---|
| Celková šířka přes uši (`wEars`) | **8,70 m** | **9,50 m** | `[DENK 8,70]` / `[KST Z]` |
| Šířka hlavního těla (`wBody`) | **5,85 m** | **6,25 m** | `[KST: 4,65 + 2×tSide]` |
| Vnitřní šířka bojových místností (`wInt`) | **4,65 m** | **4,65 m** | `[KST: 1,50+0,50+0,65+0,50+1,50]` |
| Celková hloubka čelo → týl (`dTotal`) | **3,45 m** | **4,15 m** | `[DENK 3,45]` / `[KST A140Z 4,15]` |
| Vnitřní hloubka (`dInt`) | **2,15 m** | **2,15 m** | `[DENK & KST 2,15]` |
| Tloušťka čelní stěny (`tFront`) | **0,80 m** | **1,20 m** | `[DENK N]` / `[KST Z]` |
| Tloušťka bočních stěn (`tSide`) | **0,60 m** | **0,80 m** | `[KST]` |
| Tloušťka týlní stěny (`tRear`) | **0,50 m** | **0,80 m** | `[DENK N]` / `[KST Z]` |
| Podkladní deska (`hFloor`) | **0,50 m** | **0,50 m** | `[KST]` |
| Světlá výška interiéru (`hInt`) | **2,00 m** | **2,00 m** | `[KST A140Z 2,00]` |
| Stropní deska (`hRoof`) | **0,60 m** | **1,00 m** | `[KST]` |
| Celková výška bez periskopů (`hTotal`) | **3,10 m** | **3,50 m** | `[KST: hFloor+hInt+hRoof]` |
| Zaoblení stropu (`rRoof`) | **0,40 m** | **0,60 m** | `[KST Pril-37-detaily-a]` |
| Zapuštěná vana stropu (okraj / hloubka / sklon) | **0,10 m / 0,10 m / 1:3** | **0,10 m / 0,10 m / 1:3** | `[KST]` — otevřená k nepříteli |
| Osa hlavních střílen R245 | **180°**, `z = +1,30 m` nad podlahou | **180°**, `z = +1,30 m` | `[DENK & KST]` |
- **Designace A-XXX** (typ A): XXX = úhel ve stupních, který svírají **osy protilehlých střílen**.
  A-180 = osy bezprostředně protilehlé (střílny naproti sobe); A-120..A-220 = rozevření od 120° do 220°.
  Zadání ownera 8.12.2026; potvrzeno buňkami [DENK] (160°/220° čitelné na řezech).
| Vchod R238 / práh ven | `0,65 × 1,56 m` / `+0,18 m` | `0,65 × 1,56 m` / `+0,18 m` | `[DENK & KST]` |
| Vnitřní pancéřové dveře R239 / práh dovnitř | `0,60 × 1,50 m` / `+0,14 m` | `0,60 × 1,50 m` / `+0,14 m` | `[KST & a-180n.png]` |
| Granátový skluz C | `Ø 0,16 m`, sklon `~52°`, vlevo od vchodu | `Ø 0,16 m`, sklon `~52°` | `[KST & a-180n.png]` |
| Výška figur osádky ČS 1938 | **1,75 m** (1,79 m s přilbou vz. 32) | **1,75 m** (1,79 m s přilbou) | zadání ownera |
