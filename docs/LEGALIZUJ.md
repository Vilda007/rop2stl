# Legalizuj! — LEGO stavebnice a přesný LEGO řezač

Technická a uživatelská dokumentace funkce **🧱 Legalizuj!** v ŘOP2STL, která umožňuje libovolný pevnostní objekt z katalogu (LO vz. 37 A–E, Atypy, LO vz. 36, TO Sruby, Tvrze i konkrétní TO objekty) přeměnit přímo v prohlížeči na **100 % vodotěsnou zacvakávací stavebnici** s 3D rozstřelem, krokovým návodem, soupiskou dílků (BOM), tiskovými deskami STL (`Z = 0`) a kompletním ZIP archivem.

- **Dostupnost:** všechna měřítka **1:48 a větší** (`scaleDenom <= 48`), tj. předvolby `1:48`, `1:35` i libovolné ručně zadané velké měřítko (`1:32`, `1:24`, `1:20`, `1:16`, …) — řízeno funkcí `isLegalizeScaleAllowed(scaleDenom)`.
- **URL parametry:** `objekt.php?id=<id>&scale=48&legalizuj=1&legmode=bricks|slice&explode=0..100&stud=4.80&sock=4.90`
- **Kompenzace smršťování materiálu & kalibrace:** dva posuvníky přímo na panelu (**Průměr studu `4,50–5,00 mm`**, výchozí `4,80 mm`; **Průměr anti-studu `4,50–5,00 mm`**, výchozí `4,90 mm`, krok `0,05 mm`, uložení v `localStorage`) + tlačítko **🧪 Kalibrační sada kostiček** (tiskový plát `111,8 × 36,8 × 3,2 mm` s 6 kostičkami `2×2` study `1,5 + 1,7 mm` a 6 protikusy `2×2` anti-study dírami nahoru `3,2 mm` pro `4,5–5,0 mm`, vše zespodu negativně značené `4,5`..`5,0`).
- **Automatická QA:** `node tools/qa-legalize.mjs` (**214 / 214 PASS**).

---

## Režim 1: Pravé LEGO dílky (kostky, destičky, šikminy)

Implementace: [`web/js/mesh/legalize.js`](../web/js/mesh/legalize.js)

Převádí přesnou 3D geometrii objektu na stavebnici z autentických dílků plně kompatibilních se standardním systémem LEGO (rozteč `8,0 mm`).

### 1.1 Mřížka a rozměrové tolerance (FDM tisk)

| Parametr | Hodnota | Poznámka |
|---|---|---|
| Rozteč výstupků (`LEGO_BRICK_PITCH`) | `8,00 mm` | Přesný standard LEGO |
| Výška 1 destičky (`LEGO_PLATE_H`) | `3,20 mm` | 1/3 výšky kostky (3× jemnější svislé rozlišení) |
| Výška nízké šikminy (`LEGO_SLOPE2_H`) | `6,40 mm` | 2 destičky (2/3 kostky) |
| Výška plné kostky (`LEGO_BRICK_H`) | `9,60 mm` | 3 destičky |
| Vůle po obvodu dílku (`LEGO_BRICK_INSET`) | `0,10 mm / strana` | Celková mezera `0,20 mm` mezi sousedními dílky |
| Horní čep — samec (`LEGO_STUD_R`, `LEGO_STUD_H`) | `Ø 4,80 × 1,75 mm` *(nastavitelně `4,50–5,00 mm` po `0,05 mm`)* | 12-úhelníkový vodotěsný válec |
| Spodní otvor — samice (`LEGO_SOCK_R`, `LEGO_SOCK_H`) | `Ø 4,90 × 2,10 mm` *(nastavitelně `4,50–5,00 mm` po `0,05 mm`)* | Výchozí vůle `+0,10 mm`, svislá `+0,35 mm` pro FDM |
| Spodní otvor u nízké šikminy (`LEGO_SLOPE_SOCK_H`) | `Ø 4,90 × 1,95 mm` *(řízeno stejným posuvníkem)* | Ponechává `≥ 1,17 mm` plné stěny pod šikmým čelem |
| Čelní hrana šikmin (`LEGO_SLOPE_TOE`) | `2,40 mm` | Realistická svislá patka LEGO šikminy |

### 1.2 Katalog podporovaných LEGO dílků

Všechny šablony se generují analyticky přes `MeshBuilder(1e-4)` s kešováním (`partTemplateCache`) a jsou matematicky zaručeně 100 % vodotěsné (`bnd = 0, nm = 0`):

- **Kostky (`brick`, `9,6 mm`):** `1×1`, `1×2`, `1×3`, `1×4`, `1×6`, `1×8`, `2×2`, `2×3`, `2×4`, `2×6`, `2×8`
- **Destičky (`plate`, `3,2 mm`):** `1×1`, `1×2`, `1×3`, `1×4`, `1×6`, `1×8`, `2×2`, `2×3`, `2×4`, `2×6`, `2×8`, `4×4`, `4×6`
- **45° střešní šikminy (`slope45`, `9,6 mm`, hloubka 2 výstupky, 1 řada výstupků na hřebeni):** `1×2`, `2×2`, `3×2`, `4×2` ve všech 4 směrech (`+y`, `-y`, `+x`, `-x`)
- **Nízké šikminy (`slope2`, `6,4 mm`, hloubka 1 výstupek, hladký sklon):** `1×1`, `1×2`, `1×3`, `1×4` ve všech 4 směrech (`+y`, `-y`, `+x`, `-x`)

### 1.3 Algoritmus převodu (`legalizeModel`)

1. **Rychlá 2D-hašovaná scanline voxelizace (`8,0 × 8,0 × 3,2 mm`):** pro každý `(ix, iy)` sloupec se vystřelí 5 vertikálních paprsků jen jednou a jejich setříděné Z-průsečíky se znovupoužijí pro všechny destičkové vrstvy (`nzPlates`) se 3 Z-vzorky na vrstvu (15 vzorků/voxel, práh `≥ 6/15`). Rozlišuje materiály **Beton**, **Ocel / pancíř** a **Zához / tráva**.
2. **Odlehčení exteriéru:** v režimu `exterior` se automaticky vydutá hluboko zasypané betonové jádro (`≥ 2` výstupky v XY a `≥ 3` destičky v Z od každého povrchu) — úspora ~50 % filamentu při zachování plné pevnosti stěn.
3. **Vícedílný 3D running-bond packer (`packMultiLegoParts`):**
   - **Průchod 1A (`slope45`):** detekuje vnější 45° úkosy stropnice, náspu a boků a spojuje je podél hřebene až do `4×2`.
   - **Průchod 1B (`slope2`):** vyhlazuje zbývající dvoudestičkové schodky přiléhající k vyšším stěnám (až `4×1`).
   - **Průchod 2 (`brick` + `plate`):** vrstva po vrstvě preferuje plné 3-destičkové kostky (`9,6 mm`) v souvislých stěnách a široké provazovací destičky (`4×6`, `4×4`, `2×6`…) na stropech, podlahách a jemných obrysech; boduje překrytí více dílků spodní vrstvy (*running-bond* vazba), střídání spár a penalizuje osiřelé `1×1` buňky.
4. **Kompaktní stavební kroky:** prázdné destičkové hladiny se v krokovém návodu přeskakují (`b.step`), takže každé kliknutí `▶` přidá skutečné dílky.

---

## Režim 2: Přesný tvar rozřezaný na LEGO dílky

Implementace: [`web/js/mesh/legalize-slice.js`](../web/js/mesh/legalize-slice.js)

Ponechává **100 % autentického realistického tvaru objektu** (zaoblené hrany stropnice, šikmé zdi, odstupňované střílny, uši, vchody i spodní razítko `KLEPETO`), pouze těleso rozřeže vodorovně na vrstvy a svisle na vazbu (násobky `8,0 mm`), a na vodorovných spárách vygeneruje zacvakávací LEGO čepy (`Ø 4,80 × 1,75 mm`) a slepé otvory (`Ø 5,12 × 2,10 mm`).

### 2.1 Klíčové geometrické invarianty

1. **Nulové ztráty objemu / nulové díry (topologický kolineárně-bezpečný clipper):**
   - Každá hrana `{min(ia, ib), max(ia, ib)}` protínající řeznou rovinu vytváří přesně jeden vrchol v `edgeCache` — sousední trojúhelníky sdílejí **identické celé ID vrcholu**.
   - Smyčky řezového víka se řetězí podle celých ID (`stitchDirectedLoopsById`), nikoli float-hashem — eliminuje rozpad smyček na zaokrouhlovacích hranách.
   - Obrysy a díry se klasifikují přímo ze **skutečného znaménka orientované plochy** (`buildPolygonHierarchy(loops, keepPositive)`), nikoli jen paritou hloubky — díky tomu zůstávají 100 % vodotěsné i vnořené pod-tělesa (rámy odstupňovaných střílen, vodicí čepy stropnice, periskopové roury).
   - Triangulátor vík (`triangulateCapWatertight`) před `earcut` dočasně zkolabuje kolineární řetězce na přímých řezných hranách a po triangulaci každý mezi-vrchol vějířovitě vrátí zpět do příslušného trojúhelníku — **0 T-spojů, 99,1–99,7 % zachovaného objemu**.

2. **100 % garance konektorů na každém dílku (žádné odpojené kusy):**
   - **Jednotný stoh pater i stropnice (`korpus → horniPatro → strecha`):** spára mezi patry a pod stropnicí je přímo řeznou LEGO rovinou s přesně souosými čepy (samci) na spodním patře a otvory (samicemi) zespodu horního patra / stropnice.
   - **Plošná detekce hlavní výšky stropnice (`findMainRoofTopZ`):** měří plošné pokrytí řezu paprsky, takže ignoruje úzké periskopy, větrací komínky i pancéřové zvony a nikdy neodřízne tenkou slupku střechy bez konektorů.
   - **8 mm mřížka + doplnění na osu tenkých stěn (`validateSeamJointPoints`):** každý bod spoje je ověřen 9 paprsky na spojitou plnost materiálu v dolním i horním patře (`rChk = 2,98 mm`, odstup `≥ 3,15 mm` od všech svislých řezů obou sousedních vrstev). Pro tenké stěny, které padnou mezi 8 mm linky (např. týlová stěna `10,4 mm` v `1:48`), doplní průchod 2 (`O(1)` spatial hash, krok `3,0 mm`) přesné souosé spoje přímo na osu zdi.
   - **Přiměřená přítlačná síla:** na rozlehlých plochách (velká měřítka / TO sruby) `thinSeamPointsUniform` rovnoměrně proředí vnitřní čepy při zachování plného obvodu, aby díly šly rukou rozebrat.
   - **Automatické sloučení odřezků (`sliceBandGuaranteedConnected`):** pokud jakýkoli okrajový či rohový blok na spáře nemá alespoň 1 samici dole (`hadBotCut → botSockets ≥ 1`) nebo alespoň 1 samce nahoře (`hadTopCut → topStuds ≥ 1`), automaticky se sloučí se sousedním blokem (bez ztráty geometrie).

---

## 2.2 Stud na střeše a trávníku (volba „Study na střeše", od 13. 12. 2026)

Volba `leg-roof-studs` (URL `&legstudy=1`) doplňuje stud i **nahoře** — na stropnici a na trávníku — nikoli jen
do vnitřních spár. Implementace se v obou režimech liší podle tvaru povrchu:

- **Stropnice bez trávy (slice):** studový kolík se **fusuje** (`addLimb` přes `polygon-ops`) do top dílku na bodech
  globálního 8 mm LEGO gridu — kolík má zapuštění 1,0 mm a vystupuje 1,75 mm. Kandidát musí projet **prstencový test
  9 paprsků** (`rChk = max(studR, sockR) + 0,42`): centrální sloupec i všechny prstencové sousedy musejí mít souvisle
  pevné 2,0 mm pod svým topem a jejich povrchy se smí lišit max. ±0,3 mm — tak se přirozeně vyřadí šikmé svahy a
  úzké trubky (periskopové věže, ventily). **Řezat se tady nesmí:** syntetický rovinný cut (zkoušená varianta
  v = 202612131115) amputuje periskopové věže, které přesahují hlavní rovinu stropnice; fúze na povrch geometrii
  zachová. Ploché terasy stropnice (obruba, zapuštěný vnitřní van, lokální terasy) dostanou stud na svém topu.
- **Trávník (slice i bricks):** trávníkový dome má **sklonný** povrch — carvování v jedné rovině nečte nic; kolíky
  jdou tedy opět po povrchu (`verticalRayHits` zhora = místní top + fúze). Trávník se legalizuje od **1,6 mm**
  tloušťky (práh dřív 3,2 mm vypouštěl jednoplatový trávník na 1:87).
- **Spodní stud (carve) zůstává pod trávou:** poslední betonová vrstva dostává na rovině `trava.minZ − 0,08`
  klasicky odříznuté stud (`clipMeshByPlane`, mode `studs`), na kotvu trávníku se sedí antistudy.

### 2.3 Striktní interlock audit (od 13. 12. 2026)

Po sestavení kitu proběhne automatický **audit stud↔antistud napříč všemi spárami**: každý stud spodního dílku musí
mít protější antistud na dílku nad sebou (stejná rovina spáry, `|z| ≤ 0,3 mm`, kolize v XY ≤ 0,4 mm). Chybějící
antistudy se opraví carvem souběžných spodků (`carveSocketsIntoCoplanarBottom`) přímo v kitu; nezvládnutelné
(nerovný spodek) se zveřejní: `kit.interlockAudit = {repaired, unresolved}` → červená hláška **⚠ interlock: N studů
bez antistudu** ve stavovém řádku panelu a položka `interlock …` v diagnostice `?diag=1`. Na všech šesti
konfiguracích (módy × 1:87/48/35, s trávou i bez) je výchozí stav `repaired = 0, unresolved = 0` (spáry se řežou z
shodných bodů `seamJoints`, takže souosost je inherentní; audit je pojistkou proti budoucím regresím).

### 2.4 Diagnostika kitu (od 13. 12. 2026)

S `?diag=1` vypíše diag po sestavení kitu:
`legalizace (slice): dílky=26 top-study=213, vrstvy=4, stud ✓, interlock ✓` — dílků, součet top-studů, počet vrstev,
stav volby „Study na střeše“ a výsledek interlock auditu; v režimu bricks hlásí počet dílků a počet zelených
(záhožkových) dílků. Odkopíruje se tlačítkem **Kopírovat**.

Zážitky z ladení (pro budoucí ladení podobných věcí):

- **Parita ray-hitů:** geometrie vystavená **dvakrát** (mesh přítomný jako submesh partu *i* jako samostatný part)
  rozdvojí každý hit vertikálního paprsku → `isInsideSortedHits` (toggle po sudém počtu) vždy skončí „venku“ →
  voxelfill zahodí celé těleso (na 1:48 interiér: trávníkový dome úplně mimo). Lék: dedup ve sběrači
  (`addPart(parts.strecha, parts.grass != null)` — trávu brát jen jednou).
- **Řez přesně v top rovině dílu je degenerovaní:** kolineární víko bez prstenčových ploch nevygeneruje žádný
  stud; cut musí projít **skutečným profilem** (i 0,06 mm níže) nebo — na skloně — být nahrazen fúzí na povrch.
- **Kandidáti spojů validovat proti dílku, ne proti plášti:** díl = řez pláště; body ověřené jen proti plášti
  padají za křížem řezy dílku a margin-filtr `clipMeshByPlane` je zahodí.

---

## Exporty (STL a čistě JS ZIP archiv)

Oba režimy nabízejí v panelu `#legalize-panel` jednotné ovládání a exporty:
- **Kompletní stavebnice ZIP** (generováno čistě v prohlížeči bez externích knihoven, metoda `STORE` + `IEEE CRC32`):
  - `soupiska-a-navod-BOM.txt` — souhrn dílků podle barev, krokový návod, u režimu 2 i přesný počet konektorů každého dílku (`[dole: X× samice, nahoře: Y× samec]`),
  - `desky/*.stl` — automaticky naskládané tiskové desky na `Z = 0` dělené do rozměru `≤ 205 × 205 mm` (vše pohromadě i rozděleně podle barev/materiálů),
  - `vrstvy/*.stl` — každá vrstva / stavební krok samostatně na `Z = 0`,
  - `dily/*.stl` — v režimu 1 každý unikátní typ dílku jednou (s počtem ks v názvu), v režimu 2 každý jednotlivý číslovaný dílek (`V01-01_concrete.stl`, …).
- **Přímé stažení STL:** kompletní tisková deska, barevné desky a aktuálně vybraná vrstva.

---

## Automatické ověření (`tools/qa-legalize.mjs`)

Spuštění:
```bash
node tools/qa-legalize.mjs
```

Ověřuje **140 kontrol** napříč 7 objekty (`A-180 N 1:48 int+tráva`, `A-180 N 1:35 ext`, `A-180 N 1:24 vlastní int`, `LO37-D1 N 1:48 int`, `LO37-C1 1:35 int`, `LI/27/A-140Z 1:48 int`, `TO-Srub I 1:48 ext`):
1. Brána měřítek (`1:48`, `1:35`, `1:24`, `1:16` povoleno; `1:72`, `1:87`, `1:0` zakázáno).
2. 100 % vodotěsnost všech šablon dílků (kostky, destičky, `slope45` i `slope2` ve všech 4 směrech).
3. Režim 1: kombinace kostek, destiček a šikmin, podíl vícevýstupkových dílků `≥ 55 %`, vodotěsné desky i kroky, validní ZIP (`PK`/`EOCD`).
4. Režim 2: 100 % vodotěsnost každého dílku, **zachování objemu `95–105 %` (0 děr)**, **povinné konektory na každém dílku (`noBot = 0, noTop = 0, floating = 0`)**, vodotěsné desky, vrstvy i validní ZIP.
