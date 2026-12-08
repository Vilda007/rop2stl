# Historie modelu A-180 (v1 → v18)

Tvarová i technologická iterace řopíku **LO vz. 37 typ A, varianta A-180**. Každá verze vznikla z konkrétního
podnětu ownera (Vilda) nebo z ověření proti dobovým primárním pramenům a fotodokumentaci.

| Verze | Datum | Klíčová změna | Zdroj / podnět | Výsledek |
|---|---|---|---|---|
| v1–v3 | 23.10.2026 | lichoběžníkový půdorys | ropiky.cz SVG (schematický) | pilot |
| v4–v8.5 | 24.10.2026 | chevron / wide-arrow / fit na komerční STL | fotodokumentace + REF STL | zamítnuto |
| v9–v10 | 4.11.–6.12.2026 | „půdorys-kotel“ z komerční tiskovky REF STL | deformovaná tiskovka (hloubka 5,30 vs 3,45 m) | zamítnuto |
| v11 | 6.12.2026 | Denkschrift půdorys (osy 180°) + statický bullnose loft | DENK + KST (`6e8170f`) | překonáno (bublinatá střecha, statický STL) |
| v12 | 7.12.2026 | **Klientský parametrický generátor ES6 (JS + Three.js + SVG + STL)**, N & Z, libovolné měřítko `1:X`, ext/int, 3 CAD řezy, databáze | požadavek na univerzální generátor a opravu chyb v11 | základ nové architektury |
| v13 | 7.12.2026 | Kulatý strmý skluz C + poklop, vícestupňové střílny, snížená chodbička s prahy, výdřeva, polokoule R246, 4 čepy stropnice, barvy 3D | 1. kolo detailního ladění ownerem | 50/50 STL PASS |
| v14 | 7.12.2026 | Otevřená obruba stropu vpředu, zához (jen strop v interiéru / odkryté uši v ext.), tmavé ocelolitinové R245 + R241A, nasávací mřížka, R244 + výdechy, potvrzená pozice skluzu C | 2. kolo ladění + dobové fotografie (`bunkry.cz`, `stachelberg.cz`, `majdalena`, `a-180n.png`) | 50/50 STL PASS |
| v15 | 7.12.2026 | **Otočná mříž R238 + dveře R239** (`≤ 1:100`, tisk na plocho `Z=0`), skutečně asymetrická R241A, detailní 1938 vojáci, lícující vnější výdechy, široké mělké lapače s rourou dovnitř, bez ok pod R245 | 3. kolo ladění ownerem | 26/26 STL PASS |
| v16 | 7.12.2026 | Zapuštěná otevřená vana stropnice, R244 s klikou do chodbičky (`+Y`), 175 cm vojáci, bez výdřevy v chodbičce, nezávislé R238/R239 `0°–90°`, oválný oblý exteriérový zához | 4. kolo ladění + foto R244 (`bazos.cz`) | 38/38 STL PASS · publikováno |
| v17 | 8.12.2026 | Přesný L-tvar pravého pilíře za R239 (`a-180n.png`), panty R239 vlevo (z venku), výklenek pro mříž R238, boční zídky výklenku R244/R241A, jediný horní plech digestoře, kolmé lícující výdechy v rozích zkosení, 90° L-linie záhozu u uší | 5. kolo ladění + výkresy a-180n.png & řezy | 38/38 STL PASS · public repo |
| **v18** | **8.12.2026** | **Spodní negativní razítko (propad 0,50 mm, pravý font Arial Black) na každém modelu (`bottom-stamp.js` + `font-arial-black.js`): `KLEPETO` / `LO vz. 37 — A-180 - N/Z`, sdílený standard pro celý katalog** | **Požadavek na jednotné značení všech modelů** | **38/38 STL PASS · 12/12 QA (vč. R6) · live na klepeto.kuzelovi.cz/rop/** |

---

## Vyřešení všech otevřených bodů z v11 (stav ve v16)

1. **Výška a poloha střílen R245:** dle KST `A140Z_rezy.pdf` přesně osa `1,30 m` nad podlahou, 5-stupňová tmavě šedá ocelolitinová vložka s úzkou svislou štěrbinou (`~9,5 × 22 cm`), bez dodatečných ok pod střílnou.
2. **Střecha a „vana“ (obruba záhozu):** zrušena bublinatá „kapsle“ v11; nahrazena přesným čtvrtkruhovým zaoblením `r = 40 cm (N) / 60 cm (Z)` dobíhajícím plynule do `hTotal` + 10 cm **zapuštěnou** vanou se sklonem `1:3` na bocích a týlu, **zcela otevřenou vpředu k nepříteli** pro odtok vody.
3. **Vstupní chodbička a prahy:** meziprostor je uvnitř obrysu týlní stěny (ne vysunutý ven), podlaha chodbičky leží v úrovni podlahy objektu (`+0,50 m`) s vnějším (`+18 cm`) a vnitřním (`+14 cm`) prahem a **bez výdřevy**.
4. **Vchodová střílna R241A, mřížka nasávání a ventilátor R244:** vpravo v chodbičce skutečně asymetrická R241A, vlevo nasávací mřížka v přímé ose s ručním ventilátorem R244 (klika orientovaná v `+Y` do spojovací chodbičky, horní výfukový komín s mřížkou).
5. **Odtah zplodin:** široké mělké obloukové lapače nad oběma hlavními střílnami (téměř ode zdi ke zdi), odtahové roury končí až uvnitř dutiny lapačů a ústí do **lícujících venkovních výdechů** na obou zadních zkosených stěnách.
6. **Granátový skluz C:** kulatý (`Ø 16 cm`), strmý (`~52°`), potvrzeně umístěný v levém zadním zkosení těsně vedle vchodu s vnitřní vyčnívající rourou a poklopem.
7. **Funkční vstupní mříž R238 a pancéřové dveře R239:** od měřítka `1:100` výše samostatně otočné (`0°–90°`), bez kolize se stěnou i vybavením, s exportem tiskové desky na plocho (`Z = 0`).
8. **Terénní zához (tráva):** v režimu oddělávací střechy pouze trávník na stropnici; v režimu exteriéru hladká oválná „hromada hlíny“ s velmi zaoblenými klesajícími hranami a odkrytými betonovými ušima.

---

## Další kroky (plán rozšiřování databáze)

Na stejném klientském parametrickém jádru (`polygon-ops.js` + `bottom-stamp.js` + `font-arial-black.js` + `stl-exporter.js`) lze postupně doplnit generátory pro:
- ostatní rozevření **LO vz. 37 typ A** (`A-120`, `A-140`, `A-160`, `A-200`, `A-220`),
- **LO vz. 37 typy B, C, D, E**,
- **LO vz. 36**,
- **těžké opevnění (TO)** a atypické / zahraniční pevnostní objekty.

> **Archivní originál (8.12.2026):** plánová složka A-180 z 1937 je digitalizovaná a volně dostupná ve VHA Badatelně — fond ŘOP (NAD 960), karton 574, poř. č. 1 „Plány lehkého opevnění, typ A - 180": <https://vuapraha.cz/badatelna/fondy/1/b6303256-7a34-4557-9f0a-5556de819e17> (27× PDF, index s přímými URL v `data/vua-a180-plany.json`, štítek `[VUA]`). Slouží jako poslední instance pro rozpoznání všech kót.

> **Standard pro všechny budoucí modely:** každá nová 3D základna na `Z = 0` (exteriér i korpus) musí použít sdílenou funkci `addBottomCapWithStamp()` s propadem `0,50 mm`, 1. řádkem `KLEPETO` a 2. řádkem přesného označení typu objektu.
