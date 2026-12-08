# Specifikace LO vz. 37 — typ A-180 (v16–v18)

**Stav:** Schváleno, QA PASS (38/38 vodotěsných STL, 12/12 geometrických a ray-cast testů, 3/3 SVG), publikováno na GitHubu i živě na `klepeto.kuzelovi.cz/rop/`.
**Jediný zdroj pravdy:** [web/js/geometry/lo37-a.js](../../web/js/geometry/lo37-a.js)
**3D generátor:** [web/js/mesh/a180-builder.js](../../web/js/mesh/a180-builder.js)
**Spodní razítko (sdílený standard katalogu):** [web/js/geometry/bottom-stamp.js](../../web/js/geometry/bottom-stamp.js) + [web/js/geometry/font-arial-black.js](../../web/js/geometry/font-arial-black.js)
**CAD výkresy:** [web/js/drawings/svg-a180.js](../../web/js/drawings/svg-a180.js)

---

## 1. Souřadnicový systém (1:1 v metrech, pravotočivý Z-nahoru)

- `+X` = vpravo (osa `0` = osa symetrie objektu a střed vchodu R238)
- `+Y` = směr k nepříteli / čelo (`Y = 0` je vnější líc čelní stěny; týl leží v `Y = -dTotal`)
- `+Z` = výška (`Z = 0` je spodní hrana podkladní desky; podlaha interiéru leží v `Z = +0,50 m`)

## 2. Hlavní geometrie a varianty odolnosti

- **Normální (N):** `tFront = 0,80`, `tSide = 0,60`, `tRear = 0,50`, `hRoof = 0,60`, `rRoof = 0,40` → `8,70 × 3,45 × 3,10 m`.
- **Zesílený (Z):** `tFront = 1,20`, `tSide = 0,80`, `tRear = 0,80`, `hRoof = 1,00`, `rRoof = 0,60` → `9,50 × 4,15 × 3,50 m`.
- **Interiér (shodné bednění pro N i Z):** `4,65 × 2,15 × 2,00 m`, podlaha `0,50 m`, `hKorpus = 2,50 m`.
- **Zadní zkosené stěny interiéru:**
  - vlevo: `[-2,325, yFrontIn - 1,48]` → `[-1,22, yRearIn]`
  - vpravo: `[+2,325, yFrontIn - 1,73]` → `[+1,44, yRearIn]` (rovný zadní úsek `0,615 m` pro plné 90° otevření R239 bez kolize).

## 3. Střecha, zapuštěná vana a usazení stropnice

- **Zapuštěná vana (`addRoofShellWithRecessedBasin`):** čtvrtkruhové zaoblení stropu (`rRoof`) dobíhá po celém obvodu hladce až na `z = hTotal` (nic nevystupuje nad strop z týlového ani bočního pohledu). Uvnitř stropu je `10 cm` okraj na `hTotal` + `1:3` sklon (`30 cm`) klesající o `10 cm` na zapuštěnou odvodňovací plochu (`hTotal - 0,10 m`), která je směrem k nepříteli zcela otevřená.
- **Usazení oddělávací stropnice:** hladký podhled (nebo výdřeva stropu), 4 kónické zarovnávací čepy v obvodových zdech (*samec* na korpusu, zapuštěná *samice* ve stropnici s radiální vůlí `+0,28 mm`), zrušen dorazový límec.
- **Periskopy R246:** 2× ocelová trubice s límcem zakončená polokulovým pancéřovým hříbkem (`x = ±1,55 m`, `y = yFrontIn - 0,38 m`).

## 4. Střílny, vstup, funkční dveře a skluz C

- **Hlavní střílny R245 (2×, 180°):** `y = yFrontIn - 0,95 m`, `z = +1,80 m` (`1,30 m` nad podlahou). Betonová kapsa + 5-stupňová tmavě šedá ocelolitinová vložka s úzkou svislou štěrbinou (`9,5 × 22 cm`). Bez dodatečných ok pod střílnou.
- **Vstupní chodbička a centrální pilíř (`a-180n.png`):**
  - podlaha snížená na úroveň podlahy bunkru (`+0,50 m`), vnější práh R238 `+18 cm`, vnitřní práh R239 `+14 cm`, **bez výdřevy**,
  - levá stěna chodbičky má **výklenek (`vestRecessX = 0,44 m`)** pro zasunutí otevřené mříže R238,
  - centrální příčka má směrem do chodby **dvě malé boční zídky** (`x = ±0,56..±0,825 m`, `yWingFront = yBaffleFront + 0,38 m`) tvořící výklenek pro R244 a R241A,
  - pravý líc pilíře běží rovně v `x = +0,825 m` k `yVestFront` a odskakuje doleva k tenké `18 cm` stěně vnitřních dveří (`r239RoomX = +0,54 m`) → krátká vstupní chodbička za panty R239.
- **Vchodová střílna R241A (vpravo v čele chodbičky, `xVest = +0,14 m`, `z = +1,75 m`):** skutečně asymetrická tmavě šedá schodková vložka (pravá líce strmá, levá schodkovitě rozevřená do chodbičky).
- **Nasávací mřížka ventilátoru (vlevo v čele chodbičky, `x = -0,19 m`, `z = +1,50 m`):** ocelový rám s mřížkou a sacím potrubím skrz příčku přímo do ventilátoru R244.
- **Funkční otočná mříž R238 + pancéřové dveře R239 (`scaleDenom <= 100`):**
  - Nezávislé úhly otevření `grilleOpenDeg` (`0°–90°`) a `doorOpenDeg` (`0°–90°`).
  - R238 se zasouvá do levého výklenku chodbičky; R239 má panty vlevo (pohled z venku = horní ostění) a otevírá se dovnitř do pravé místnosti.
  - Ložisková očka s kotevními konzolami v korpusu (`+0,25 mm` vůle) + čepy na obou dveřích; samostatný STL export na plocho (`Z = 0`, tisk bez podpor).
  - Ověřena nulová kolize se stěnou, klikami i vybavením v celém rozsahu `0°–90°`.
- **Granátový skluz C:** kulatý (`Ø 16 cm`), strmý (`~52°`), `chuteT = 0,22` v levém zadním zkosení těsně vedle vchodu + vyčnívající vnitřní litinová roura s poklopem.

## 5. Vzduchotechnika, vybavení, osádka a zához

- **Ruční ventilátor R244:** na čelní straně příčky v ose `x = -0,19 m` (uvnitř centrálního výklenku), buben + čelní hranatá převodovka + **osa kliky orientovaná přímo v `+Y` do spojovací chodbičky** (rovnoběžně s R241A) + kónický komín s horní čtvercovou mřížkou do chodbičky.
- **Lapače zplodin a výdechy:** jediný široký mělký horní obloukový lapač (digestoř) nad každou hlavní střílnou (téměř ode zdi ke zdi), odtahové roury končící **uvnitř dutiny lapačů** a ústící kolmo (`0,00°`) do **lícujících venkovních žaluziových výdechů** u vnějších rohů obou zadních zkosených stěn.
- **Výdřeva:** palubková výdřeva všech vnitřních stěn bojových místností a chodby (s výřezy pro otvory) + stropu; **vstupní chodbička bez výdřevy**.
- **Výzbroj a nábytek:** 2× střelecký stolek + žlábek chlazení + TK vz. 37 na lafetě vz. 37, velitelův stolek, muniční bedny a lavice.
- **Osádka ČS 1938 (4 figury, přesně 175 cm / 179 cm s přilbou vz. 32):** levý střelec (`-1,42; yEmbrAxis`), pravý střelec (`+1,42; yEmbrAxis`), obsluha ventilátoru (`+0,16; yFrontIn - 0,30`), velitel (`-1,28; yFrontIn - 0,36`) — 0 kolizí.
- **Zához (tráva):**
  - režim `interior`: drnový trávník pouze na oddělávací stropnici (zvedá se se střechou),
  - režim `exterior`: plynulý 16vrstvý organický oválný násep („hromada hlíny“) se zadní hranou přesně v rovině `y = 0` a čistou 90° L-linií podél čela obou uší (zakulacené konce uší zůstávají odkryté).

## 6. Spodní negativní razítko (`Z = 0`, standard v18)

- Každý generovaný model (režim `exterior` i `korpus` v režimu `interior`) nese zespodu na ploše `Z = 0` vodotěsný negativní propad **přesně `0,50 mm`** ve výsledném měřítku tisku (`depthM = Math.min(0.32, 0.5 / spec.mmPerM)`).
- Písmo: pravý vektorový **Arial Black** (`font-arial-black.js`, 103 znaků vč. české diakritiky), orientované pro přímé čtení zleva doprava při pohledu zespodu (bez zrcadlení).
- Obsah: 1. řádek `KLEPETO`, 2. řádek `LO vz. 37 — A-180 - N` (resp. `Z`).

## 7. Barevná paleta 3D náhledu

- Beton korpusu: `#8e969f` · Beton stropnice: `#9ba3ad`
- Výdřeva: `#c9964c` · Nábytek a bedny: `#7d5332`
- Kov / střílny / zbraně / dveře / vzduchotechnika / periskopy / poklop: `#434b54`
- Osádka ČS 1938: `#556b45` · Terénní zához (tráva): `#6ea354`
