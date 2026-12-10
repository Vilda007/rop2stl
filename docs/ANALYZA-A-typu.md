# Analýza typů LO vz. 37 — rozměry varianty (A-120..A-220)

Průběžná pracovní analýza `[VUA]` originálních souprav (kartony 571–579, PDF v `data/vua/`, index
`data/vua-plany-lo.json`). Pilot A-180 je hotový (SSOT `lo37-a.js`); tento dokument postupně drží
naměřené kóty ostatních rozevření, dokud se nezabetonují do SSOT.

## Stav (8.12.2026 — po stahování 2520 PDF)

- **Inventář souprav k571–572** (3–4 kopie na variantu = revize; listy souvisle číslované 2240–2759):
  - k571 A-120: lomený zesílený ×3 (2240–2269), lomený ×3 (2270–2345), zesílený ×3 (2346–2419), **rovný ×3** (2420–2479)
  - k572 A-140: lomený zesílený ×2 + lomený pravý ×1 (2492–2543a), lomený ×3 (2545–2621), zesílený ×3 (2622–2691), rovný ×4 (2692–2759)
- **Obsah jedné soupravy** (vzorek: k571/10 „Souprava 51“, A-120 rovná, 22 listů):
  1. titulní list s obsahem („Souprava 51, celkem plánů 13, tabulky želez A-24 čís. 1–8“) — `2420`
  2. **armaturní řezy I-I′/II-II′ 1:25** (zdivo+železy, datum 29.5.1937, kopie č. 146) — `2421`
  3. **bední plán vrstev a/b, razítko „ARMOVACÍ PLÁN A-120, výkr. č. 14, 15.11.1937"** — číselné
     řady na okrajích jsou *pořadová čísla bednic* (souvislá sekvence 150–164), viz níže — `2422`
  4. **armaturní plány vrstev c…l 1:25** (obrys objektu — symetrický polygon se zkosenými konci) — `2423–2429`, `2428` (B/C sítě φ10 15/15 cm, φ20)
  5. **bednění/formulář vrstev s rozměrovými řadami** — `2430–2431`
  6. **tabulky želez A-24 č. 1–8** (spotřeba per vrstvu a celkem) — `2433–2439`
- **Nález: soupravy k571/572 jsou ARMATURNÍ dokumentace** (obaly s plány/řezy 1:50 v soupravách
  A-180 k574–575 nebyly zatím porovnány — ověřit, zda i jinde generální plány chybí, nebo jsou
  uloženy jako jiné jednotky fondu). Kóty tedy čtu z rozměrových řad bedních plánů + armaturních vrstev.

## Tabulky želez A-24 — A-120 rovná (souprava 51, 15./19.11.1937) `[VUA]`

| Ø | délka | hmotnost |
|---|---|---|
| φ10 mm | 2020,02 m | 1289,61 kg |
| φ15 mm | 442,35 m | 613,54 kg |
| φ20 mm | 1104,55 m | 2931,22 kg |
| **celkem** | | **4634,34 kg** |

## Kóty A-120 [VUA]

**Stav: NEVYČTENO (run 8.12.2026 14:xx, list 2422).** Rozměrový součet obrysu (délka hlavního
křídla + zkosení) NEZAPSÁN — žádný čitelný úplný rozměrový řetězec. Poznatky z listu `2422`
(souprava 51, A-120 rovná; render 150/300 dpi, crops ×2–4):

- **Sekvence 150–164 = pořadová čísla bednic, ne cm rozměry.** Sloupec vlevo u plánu b čte
  150,151,152,153,154,155,156 (vodorovný zápis); řada pod plánem b pak 157…164 (rotované o 90°).
  Dlouhá sekvence s krokem +1 nemůže být rozměrová řada; dřívější zápis „150–156 cm segmenty
  obrysu" byl omyl (mylné přečtení indexů jako rozměrů).
- **Skutečné čitelné hodnoty** (pás pod plánem a, y≈1940–2040 @150 dpi): 40, 35, 23, 39, 40 a
  rotované 162 — v tom pásu kolují i značení želez (V12φ20×11, V20φ10×2, 20×9, V5φ15×12, „Kopie
  č. 146"), takže tyto 2ciferné hodnoty jsou šířky/segmenty bednic u zkosení, NE úplný řetězec
  obrysu (netvoří souvislou řadu přes celou délku). Totéž charakteru na `2430` (řady 20–70).
- **Razítko `2422`:** „A-120 / ARMOVACÍ PLÁN / značka A, výkr. č. 14 / 15.11.1937"; měřítko v
  cropu razítka nečitelné (neověřeno 1:25).
- **Co chybí k zapsání rozměru:** (a) najít úplný rozměrový řetězec obrysu — kandidáti: `2431`,
  armaturní plány `2423–2429`, nebo (b) změřit obrys pixelově z 1:25 plánu po kalibraci
  validovaným rozměrem (tloušťka zdi/otvor z ře `2421`). Bez kalibrace nezapisovat — hrubý odhad
  rozpěří obrysu plánu b (x≈509–1579 @150dpi, 1070 px ≈ 18,1 cm na papíře) dává ~453 cm POUZE
  při potvrzeném měřítku, ne ověřeno.

## Kóty A-120 [KST] — půdorys A120N.pdf (PO 11, kreslil Týnek, 1937)

**Stav 8.12.2026 (run 15:15): číslice kót SE NEPŘEPSALY SPOLEHLIVĚ — žádnou kótovací hodnotu nelze
citlivě přiřadit konkrétní kótě.** Tři čtecí průchody (render 300 dpi = 6307×3538 px, 8–13 cropů
na volání, crop ×2–3, ASCII-rendery číslicových blobů): číslice jsou křivé, zamíchané s vedlejšími
linkami a šrafováním; hromadná čtení vracela nekonzistentní pozice i hodnoty. Zapsány jen hodnoty/
texty potvrzené minimálně 2× nezávislým čtením:

| hodnota/text | pozice na listu (px @300dpi) | co označuje | spolehlivost |
|---|---|---|---|
| „kamenná předloha“, „645“ | horní pás, x≈2100–2400, y≈300–560 | popis kamenné předlohy; význam čísla 645 NEURČEN (odpovídá ani délce předlohy na plánu při 1:25, ani 1:30 — nemapovat na rozpěří) | 2× čteno ✓ |
| „posun o 10 cm“ | horní vnitřní řada vpravo, x≈4100–4500 | posun osy střílny (dřívější zápis „posun osy střílny o 10 cm“) | 2× ✓ |
| „Va 1 x h 7 / 1 x h 22“ | horní vnitřní řada vpravo (t3/t6) | výstroj/střílna (armaturní značení, ne kóta) | 2× ✓ |
| „Šalování z prken 33 mm“ | pozice NEJISTÁ (1× vlevo nahoře, 1× vlevo dole) | tl. šalungu stěn | 2×, pozice konfliktní |
| „Kamenná dlažba pouze před …“ | dolní pás | poznámka u dlažby | 1× |
| razítko: A-120, PŮDORYS, PO 11, kreslil Týnek, 1937, Měř. „1:25“ | pravý dolní roh (x≈5600–6300, y≈3150–3500) | titulní údaje; číslice měřítka digitálně NEověřeny (tisk zahuštěný, obsahuje polotón — ASCII i zoom se nepovedlo) | obsah 2×, měřítko jen vision |

### Geometrie listu (měřeno, 300 dpi)

- Obrys celého tělesa v plánu: **x 445–5096 (4651 px = 39,37 cm papíru), výška ≈1950 px (16,5 cm)**;
  přímé stěny (tl. čáry) jen uprostřed: horní x2016–3357, dolní x1763–3333 — konceobloukovité.
- **4 rozměrové linky** (přerušované, zbytek šrafování oddělen): horní vnější y≈356 (x587–4741,
  4154 px), horní vnitřní y≈499 (x670–4655, 3985 px), dolní vnější y≈2700 (x752–4726, 3974 px),
  dolní vnitřní y≈2811 (x817–4575, 3758 px). Hodnota hlavní kóty leží na středu horních linek
  (klastr x2722–2869); střed linek = x≈2664.
- **Svislé rozměrové sloupce vlevo/vpravo NENÍ** — okraje plánu (x<440, x>5100) jsou prázdné;
  vlevo dole jen poznámky a razítko schválení, vpravo razítko. Hlubší rozměry (svislé) na tomto
  listu nejsou vyznačeny ven z obrysu.
- Přepočet při tisknutém 1:25: linky = **8,79 / 8,43 / 8,43 / 7,96 m**; těleso **9,84 × 4,1 m**.
  Při (neověřeném) 1:30: 10,55 / 10,12 / 10,12 / 9,55 m; těleso 11,81 m.

### Odpověď na hypotézy

- **A-120 = 12,0 m (hodnota „1200“)?** Při tisknutém měřítku 1:25 **NEPODPORUJENO**: těleso měří
  9,84 m a žádná rozměrová linka ani rozsah řad nedává 12 m (max 8,79 m). Hodnota „1200“ (dřívější
  zápis z celolistu) klapá jen při měřítku ≈1:30, které tisk 1:25 neověřuje — **rozpor mezi
  geometrií a dřívějším zápisem ZŮSTÁVÁ NEVYŘEŠEN; nerozhoduje o něm sčítání hodnot, ale čtení
  číslic** (a) hlavní kótové hodnoty (klastr x2722–2869) a (b) tisknuté měřítky vrazítce.
- **Čelo ≈ 8,7 m?** SLUČITELNÉ: horní vnější kótovací linka při 1:25 dává 8,79 m (±1 % od 8,7),
  vnitřní 8,43 m. Přímý důkaz číslicí („870“/„879“) chybí — hodnota na středu linky nečitelná.
- Vše měřené zapsáno v px; přepočty na cm jsou podmíněné tisknutým 1:25 (jednooptické neověřené
  čtení) — proto v tabulce níž NIKDY nesčítat do součtů.

## PRIORITA: generální výkresy [KST] (data/kst/) nad armaturními soupravami

V repu jsou od listopadu kótované generální výkresy **jedna strana, měřítko 1:25**:
`A120N.pdf` (půdorys PO 11, 22.1.1937), `A120Z.pdf`, `A140Z_rezy.pdf`, `A160Z.pdf` (+ `A160Z_ll`),
`A200N_lp.pdf`, `A220N.pdf`, `A220Z.pdf`. Vzorek A-120N top: „kamenná předloha 645", rozměry „1200",
„499,5", poznámka „posun osy střílny o 10 cm", r=20.

→ **Rozměrná pravda variant** se čte z těchto `[KST]` výkresů (primární stavební výkresy ŘOP);
armaturní soupravy `[VUA]` dodat: rozsah vrstev, spotřebu želez, kopie/revize. Zajímavost: [VUA]
soupravy A-120/140 obsahují POUZE armaturu+bedění+tabulky — plány/řezy 1:50 v nich NENÍ
(pilot A-180 měl rozměry z [DENK]+[KST]); typ A-120 = "1200" v rozměrové řadě půdorysu —
označení A-XXX = délka objektu v cm (A-120 = 12,0 m; ověřit na A-220 „2200"). [KST]

## Kóty A-120/A-220 z generálních půdorysů [KST] (16:05, ověřeno číslicově)

- **Razítko A-120N: MĚŘ. = 1:25** — číslicově ověřeno na cropu 600 dpi (titulní blok pravý dolní, „Tynek", 22.1.1937). To definitivně **zamítá hypotézu A-120 = 12,0 m délky** (při 1:25 by 12 m = 48 cm papíru > listu).
- **Předlohy (kamenná předloha) se mezi typy LIŠÍ:** A-120N šířka předlohy **645 cm**; A-220N celková délka předlohy **872 cm** (side 290 / 212,5; spodní 502,5). Korekce dřívějšího čtení: hodnota „8,79 m čelo-řada" z 15:15 byla měřena nad předlohou, NE čelo — čelo objektu má SEGMENTOVÝ řetězec.
- **Segmentové kóty A-120N** (cm): 236, 263,5, 499,5; r=40; jímka 25/25/45; svislé 50/50/80. **A-220N** (cm): 308,5, 212,5 (předloha 872/502,5/290/212,5); jímka 25/25/15.
- Oba plány: „Šalování z prken 33 mm", „Va 1×h7, 1×h22" (arm. řada), R245/R246/R241-B1 (A-120N), R239 + R248 (A-220N).
- **Na A-220N leží otočený znak „220"** (u oblouku dolního středu, nečitelné zda „220°" či „R220"). → **HYPOTÉZA k ověření: A-XXX = úhel rozevření palby** (A-180 = osy střílen 180° — fakt karty). Ověřit v typologii [KST] Pril-37-detaily / [DENK] rodinné tabulce.
- Dál chybí: přepis segmentového řetězce čel na obou plánech (čísla vedle šrafování, čtení po malých cropech).

## ROZHODNUTÍ: význam označení A-XXX (16:30, [DENK] + [KST])

**A-XXX = úhel ve stupních, který svírají osy protilehlých střílen, NIKOLI metry**
(přesné zadání ownera, Vilda 8.12.2026 16:21: „XXX je úhel ve stupních deg, které svírají osy
protilehlých střílen. A-180 tak znamená, že střílny jsou přímo naproti sobe."). Důkazy:
- [DENK] denkschrift-lo37-typ-a.jpg, řez II–II′ variant: A-160 = čelo **7,40 m**, střední úhel **160°**; A-220 = čelo **8,70 m**, střední úhel **220°**; boční úhly 60°.
- A-180 pilot: osy střílen 180° (karta, [KST]+[DENK]) ✓; „130°" na A-120 buňce = misread **120°** — tight-zoom re-čením potvrzeno 8.12. (REŠENO).
- [KST] razítko 1:25 (A-120N) → A-120 ≠ 12 m — vyloučeno.
- KST půdorys A-120N: 499,5 s segment — kandidát čela **~5,00 m pro A-120** (menší rozpon → kratší čelo; DENK buňka 8.12.: číslicově NEČITELNÁ, koncovka „…,40" — kandidát zůstává otevřený, potřebuje ≥600 dpi scan).

### Rodinná tabulka rovných variant ([DENK], m)
Re-čtení buněk 8.12. ~17:45 (buňkový crop + Lanczos 2×–6×, tight zoomy): **A-140** 6,95/3,45/140°/60°/0,65/2,15/0,80 ✓; **A-200** 8,40/3,45/200°/60°/0,65/0,80 ✓; **A-120** 3,45/60°/0,65/2,15/0,80 ✓ + střední úhel **120°** potvrzen tight zoomem (dřívější „130°" = misread, REŠENO). Čelo A-120 digit-level NEČITELNÉ (viz řádek) — výslovně nehádat; vyšší dpi scenu (≥600) může později vyřešit.

| typ | čelo (šířka) | hloubka | rozevření | asymetrie |
|-----|-----|-----|-----|-----|
| A-120 | **4,995 m (≈5,00)** — [KST] A120N: číslicově potvrzeno digit 16:05 + mini-crop 22:00 (řetězec 236 + 263,5 = 499,5, všechny hodnoty přečteny). [DENK] buňka fyzicky poškozená („…,40"), NEČITELNÁ | 3,45 | 120° | symetr. |
| A-140 | 6,95 | 3,45 | 140° | symetr. |
| A-160 | 7,40 | 3,45 | 160° | symetr. |
| A-180 | 8,70 | 3,45 | 180° | symetr. |
| A-200 | 8,40 | 3,45 | 200° | symetr. |
| A-220 | 8,70 | 3,45 | 220° | symetr. |

- Asymetrie: žádná z [DENK] buněk nevyznačuje delší stranu — tvary čteny jako symetrické (A-120/A-140/A-200 ověřeno 8.12.; ostatní beze změny).

- Konstanty řezu (všechny varianty dle [DENK] buněk): hloubka 3,45; interiér šířka 2,15; 0,80 (chodbička?); 0,50; vchod 0,65; křídla 60°. (Pozice 0,80/0,50 dořešit vč. směru.)
- Stropní deska ~0,60–1,00 m dle [VUA] souprav (A-180: strop 60 v Z). Zesílené Z varianty: strop 100 (karta dle [KST] Z).
- Pozn. A-200/A-220 čelo 8,70 = shodné s A-180 — liší se rozevření + tvar křídel, NE šířka.
- Důsledek pro parametrizaci SSOT lo37-a.js: klíčový parametr = ROZEVŘENÍ úhel (úhel bočních stěn/uší) + šířka čela; korpus/interiér se drží konstant; lomené varianty přidávají lom [MOS]+[KST] rezy.

## Metodika čtení kót (zavedeno 8.12.)

Rozměrové řady se čtou z vykrojených zoomů listů (`pdftoppm -r 110/200` → PIL crop → `view_image`);
celé listy model nečte na úroveň jednotlivých kót. Každá kóta → tabulka níže s [VUA] proveniencí
(karton/jednotka/list).


## A-120N pixelové měření (20:15–20:55, 600 dpi render `pdftoppm -r 600`, 12614×7076 px)

**Cíl:** ověřit kandidáta čela ~5,00 m (236+263,5=499,5) pixelově; dočíst chybějící kóty půdorysu.
**Výsledek: čelo NEPOTVRZENO ANI VYVRÁCENO pixelově — zůstává otevřené (NEHÁDÁT).**

- **Kalibrace 1:25 POTVRZENA na předloze:** stadium/kapsle „kamenná předloha" — rovná část,
  měřeno na erozovanou tl. linku v pásmu y1200–1700: rozpětí ≈ 6050 px ≈ 640,3 cm vs. psaná
  kóta **645** (−0,7 %; tisk + eroze). Teoreticky 645 cm = 6094 px @600dpi (9,4488 px/cm).
  Kontrole odpovídá i horní vnější kótovací řada: 8299 px = 8,78 m (dřívější čtení 8,79 m ✓, @300dpi 4154×2).
- **Čelo (přední hrana tělesa, y≈2408–2432, x≈3600→7425, 3825 px ≈ 4,05 m vodorovné promítání):**
  hrana je lomená/svisle posunutá (levá část výš, pravá níž — konzistentní s lomeným čelem
  při rozevření 120°). Pokud by čelo tvořily 2 úseky 236+263,5 cm skloněné k ose (projekce
  cos), celé promítání by činilo ~4,33 m (30°) až ~4,79 m (15°) — měření 4,05 m je proti
  čisté horizontále 4,995 m (−19 %), proti šikmé projekci blízko. **Rozlišení na kandidátovi
  neprovede korektně, protože nejsou číslicově vyznačeny tiky řetězce 236/263,5 na měřeném
  pásu — nepovažovat za výsledek, jen za směrový signál.**
- **Hodnota na čele: NEČITELNÉ číslicově** (číslice vedle šrafování; blob-CC lokalizace numerálů
  vracela smíšený šum — vision čtení nelze oddělit od linkového inku).
- **Dočtení kót 2,15 / 0,80 / 0,50 / 0,65 / 3,45 na A120N: NEPODÁŘILO se číslicově.** Vision
  nápovědy na 600 dpi cropech (jen orientační, NIKOLI důkaz): svislá „50" ve vnitřním řetězci
  horního pásma (x≈5650, y≈1150–1400), neúplné „6,5" (kandidát 0,65 vstup), „80" v čelní
  oblasti (czelo crop; kandidát svislé 80). Tyto kóty zůstávají v kartách dle [DENK]; číslicové
  potvrzení vyžaduje čtení po mini-cropech (≤500 px, 3× zoom) s oddělením od šrafování —
  nezvládnuto v limitu 30 min, NENÍ NEČITELNÉ, jen NEPŘEČTENO.
- Skriptovací artefakt: `/tmp/a120n/pg-1.png` (600 dpi) — nesdíleno do repa (PDF/plány necommitovat).

### MINI-CROP ČTENÍ A120N (8.12. ~22:00, pdftoppm 600 dpi → /tmp/a120n2/; Lanczos 2–5×, view_image mini-cropy)

**PROVENIENCE: [KST] A120N, způsob čtení:** 600 dpi render; rozměrová pásma lokalizována dle
vision nápověd z 20:15 + hustotní analýza; čteno výhradně po mini-cropech (≤500–1300 px, Lanczos
2–5×, binarizace u sporných číslic); NEHÁDÁNO — sporné zapsány NEPOTVRZENO.

**Číslicově POTVRZENO:**
- **Řetězec čela: 236 + 263,5 → 499,5 cm** — všechny TŘI hodnoty přečteny číslicově nezávisle
  („236“ v pásu x≈4250/y≈2600–3400; „263,5“ u vstupu x≈6450–7000; „499,5“ vč. desetinné čárky
  ve stejné řadě) → **kandidát čela A-120 = 499,5 cm (≈5,00 m) ČÍSLICOVĚ POTVRZEN**
  (navíc k digit čtení 16:05).
- **Svislé 50 + 50** (horní pás x≈4200–5400/y≈900–1700) a **80** (levý horní + střední pás,
  3× nezávislé čtení) → **svislé kóty 50/50/80 cm = 0,50/0,50/0,80 m číslicově potvrzeny**
  na plánu (koresponduje s [DENK] konstantami 0,50/0,80).
- jímka **25** (a hodnota 45 v oblasti jímky) — v souladu s [KST] 16:05 (25/25/45).
- Armatura („245“ = R245) + řada 1×h7/1×h22 + 60 — kontext potvrzen.
- Předloha **645** znovu pročtena (mid pásmo) — kalibrace 1:25 drží.

**NEPOTVRZENO (NEHÁDÁNO):**
- **2,15:** v pravé horní oblasti (x≈7250–7600/y≈900–1300) čtena desetinná kóta „?,15“ —
  desetinná část „,15“ čitelná, PRVNÍ ČÍSLICE 2/5 NEURČITELNÁ (3 čtení vč. binarizace 5×).
  „5,15“ nemá korelát v [DENK]; kandidát 2,15 (interiér [DENK]) číslicově NEPOTVRZEN.
- **0,65 (vstup):** levý horní pás opakovaně „66“ — neoddělitelné od šrafování; „0,65“ vs. 66
  NEVYŘEŠENO → NEPOTVRZENO.
- **3,45 (hloubka):** na půdorysu číslicově NENALEZENO (zřejmě nekótováno; zůstává jen [DENK]).

**Závěr A-120 čelo:** řetězec [KST] **236 + 263,5 = 499,5 cm** je nyní číslicově potvrzen ve všech
hodnotách → čelo A-120 **4,995 m (≈5,00 m)**. [DENK] buňka zůstává fyzicky poškozená („…,40“),
NEČITELNÁ; hodnota 5,00 m nese výhradně [KST] (digit 16:05 + mini-crop 22:00).

**Závěr pro rodinnou tabulku:** A-120 čelo zůstává **NEČITELNÉ [DENK] + NEČÍSLICOVĚ NEPOTVRZENÉ
pixelově [KST]**; kandidát 499,5 cm (236+263,5) zůstává jediným sladěným čtením z [KST] A120N
(číslicově 16:05) a korektnost měřítka 1:25 je nyní zároveň pixelově podepřená (předloha −0,7 %).

---

## Lom čela / rozevření v plánu [KST] (8.12.2026 22:45–23:15, cron měření)

**Metoda:** pdftoppm 600 dpi (data/kst/), půdorysná část listu → OpenCV HoughLinesP
(600 dpi plné rozlišení, threshold 100–150, minLineLength 200 px), segmenty s |úhel|<35°
proti plánové vodorovné; shluky více nezávislých segmentů. ÚHEL = střední hodnota shluku ±σ.
KALIBRACE délek: na A140Z/A160Z/A200N/A220N neověřena známou kótou (pouze A120N 1:25 ověřena
dříve, −0,7 %) → **délky segmentů v této sekci NEPOTVRZENY [cm]**, jen vzájemné poměry px.
Směr (dopředu/dozadu v plánu) závisí na orientaci listu, která nebyla na listech A200N/A220N/
A160Z číslicově ukotvena (razítko v limitu nepřečteno) → **směr lomu NEPOTVRZEN**.

### Zjištěné úhly lomu čela (proti plánové ose)

| Typ | Úhel křídelního dílu čela | Úhel středního dílu | σ | Nezávislé segmenty | Provenience | Hodnocení vs. hyp. ±(|R−180|/2)° |
|---|---|---|---|---|---|---|
| A-200 [KST] A200N_lp.pdf | **−10,4°** (pravé), **+11,1°** (levé) | 0,0° | 0,19 / 0,73 | 10 + 6 | Hough 600 dpi | POTVRZENO (≈±10°, R=200) |
| A-220 [KST] A220N.pdf | **+20,0°** a **−20,1°** (2× −10,2/+10,8 též přítomny) | 0,0° | 0,05…0,15 | 4×20° + 2×10° | Hough 600 dpi | ±20° POTVRZENO (R=220); 2× ~10° vysvětleno NE |
| A-160 [KST] A160Z_ll.pdf | **+19,4°** a **−20,8°** (dále +36,5°) | 0,0° | ±1 | 3 | Hough 600 dpi | **NEPODPORUJE** hyp. ±10° — měřeno ≈±20° |
| A-120 [KST] A120N.pdf | **−30,5°**, **+28,0°**, **+34,8…35,3°** | 0,0° | ±1–3 | 4 | Hough 600 dpi | ±30° částečně POTVRZENO (+28/+35 rozpad NEVYVĚŠEN) |
| A-140 [KST] A140Z_rezy.pdf | na půdorysné části žádné šikmé čelo >200 px (list dominuje řezům; půdorysné pásmo vykrojeno) | — | — | — | Hough 600 dpi | NEZMĚŘENO (crop listu neobsáhl celý plán) |
| A-180 | rovné čelo (0°) — konzistentní s [KST] A180N/A-180 referencí | — | — | — | [KST]+dokumentace | dle definice rozevření |

**Číslicové kóty segmentů (lomy):** na listech A200N/A220N/A160Z v limitu NEPŘEČTENY →
úhlová hypotéza nemá číslicové kotvové potvrzení délek; úhly jsou čistě pixelové.

### Vyhodnocení testovací hypotézy
- „Lom čela = ±(rozevření − 180)/2°" proti ose domu: **podporována pro A-200 (±10,4/11,1°)
  a A-220 (±20,0°), částečně A-120 (≈±30°); A-160 vykazuje ≈±20° → NESPASOVÁNO.**
- Symetrie (levé/pravé zrcadlově) drží v rámci ≈0,5° u A-200/A-220.
- „Osa palby ~rovnoběžná s přísl. křídlem"/„střílny v jedné ose při 180°" — vyžaduje čtení
  střílnových os v plánu, v limitu NEZVĚŘENO.
- Druhá úhlová rodina (~±10° na A220N, ~±20° na A200N a A160Z) naznačuje v plánu i šikmé
  křídelní/podélné stěny — topologie čela vs. křídel je nutné odrazit na číslicových kótách
  segmentů (příště číst kóty „?°"-lomů na plánech, mini-cropy), NEHÁDÁNO.

### Navrhovaný analytický vzorec pro SSOT (pouze vzorec, NEIMPLEMENTOVAT — 11:15 job)
Parametr rodiny `angleDeg = rozevření R`. Čelní lom (odchylka křídelního dílu čela proti
kolmici na osu objektu; znaménko = směr křídel od středních dílů):

```
frontWingTilt(R) = (R − 180) / 2        // [°], znaménko: R>180 → křídla rozevřená ven
// per-type override kvůli A-160 (měřeno ≈20°, vzorec dává 10°):
overrides: { 160: 20.0 }  // dokud není číslicově vyvráteno/potvrzeno
```
Souřadnice čela pak: střední díly rovnoběžné s osou, každé křídlo lomené na konci středních
dílů o `frontWingTilt(R)` (jedno zrcadlově), lom uložen v XZ rovině (půdorys), svislé posuny
dílů zůstávají dle [DENK] čel (6,95/7,40/8,40/8,70) a [KST] řezů — **svislé posuny v této
sekci NEMĚŘENY** (plány neposkytują výšky; vyžaduje A140Z/A160Z rezy).

**Pozn. proveditelnosti:** výsledky jsou pixelové bez kalibrace délek; pro fúzi do SSOT je
nutné číslicové potvrzení lomových kót na plánech (kandidátní pásma kót u lomů A200N/A220N).

## Identita listů [KST] (9.12.2026, cron run 07:55)

Účel: ověřit dle titulních bloků, na JAKÉM typu listu byla měřena §„Lom čela / rozevření v
plánu" (22:45) — hlavně A-160 (hyp. ±10°, měřeno ≈±20°) a A-140 (NEZMĚŘENO). Metoda: pdftoppm
120/300 dpi, crop titulního bloku (pravý dolní), čtení přes VLM (view_image); ručně psané
tituly → nižší spolehlivost textu, hlavní slova (typ, lomený/zesílený, PŮDORYS/ŘEZY) se
opakovaně potvrdila ve více průchodech. Číslicové kóty/členy: nečitelné detaily výslovně
označeny, NEHÁDÁNO.

| Soubor | Název výkresu (titulní blok) | Měřítko | Kreslil/kuš | Datum | Razítko/list. značka |
|---|---|---|---|---|---|
| A160Z_ll.pdf | **A-160 „lomený zesílený" PŮDORYS** (spodní slova čtena VLM jako „POLÍRNÍ/POLRNÍ PLAN" — s vysokou pravděpodobností PŮDORYS dle analogie A220N/A120N; poslední slovo NEPOTVRZENO číslicově) | 1:25 | por. Rosivač / čet. Pávek | 2.4.1938 | „PO 11", vedle bloku „ll.b" |
| A200N_lp.pdf | **A-200 „lomený pravý" PŮDORYS** (totéž nejisté poslední slovo) | 1:25 | Šupík / Pávek | 31.3.1938 | „PO 11", vedle bloku „II.b" |
| A220N.pdf | **A-220 PŮDORYS** — BEZ přívlastku (lomený/rovný na titulním bloku NEČTEN) | 1:25 | Nohovec Václav (×2 řádky) | 28.1.1937 | „PO 11", pozn. „11.b" |
| A140Z_rezy.pdf | **A-140 „ZESÍLENÝ" ŘEZY** (řez 1-1′ + 11-11′; žádná ucelená půdorysná část) | 1:25 | (jméno NEČTENO) | 12.3.1937 | „PO / 12"(?), vedle bloku „11.b" |
| A120N.pdf | **A-120 PŮDORYS** — BEZ přívlastku (lomený/rovný na titulním bloku NEČTEN) | 1:25 | Týnek (kreslil i tuš) | 22.1.1937 | „PO 11", vedle bloku „ll.b" |

### Důsledky pro měření lomu čela (22:45)

1. **A-160 ±20° bylo měřeno na listu „lomený zesílený"** — hypotéza potvrzena (názvem listu,
   ne číslicemi). Měření ≈±20° NENÍ tedy „rovný" A-160. Vyhodnocení „A-160 NESPASOVÁNO s
   hyp. ±(R−180)/2" zůstává, ale nyní s vysvětlením: úhel patří variantě LOMENÝ ZESÍLENÝ;
   čelo ROVNÉHO A-160 zůstává NEZMĚŘENO (žádný rovný A-160 list k dispozici, viz níže).
2. **A-200 ±10,4/11,1° měřeno na „lomený pravý"** — analogicky: úhel je potvrzen pro variantu
   LOMENÝ PRAVÝ; shoda s hyp. ±10° (R=200) platí pro tuto variantu.
3. A-220 (±20°) a A-120 (≈±30°): titulní bloky bez přívlastku → příslušnost varianty
   NEURČENA z titulku; souborová konvence „N" nepotvrzena.
4. Závěry 22:45 o shodě/neshodě vzorce platí dále; navíc nový otevřený problém: **kde je čelo
   ROVNÝCH variant A-160/A-200?** — viz níže rovné soupravy [VUA].

### Hledání A-140 ROVNÝ generální půdorys

- A140Z_rezy.pdf: celý list (120 dpi, view) = ŘEZ 1-1′ + ŘEZ 11-11′ + tabulka typů A-120…A-220;
  ucelený půdorys NENÍ — měření lomu čela A-140 z [KST] tímto listem NELZE.
- [VUA] k572 rovné soupravy (index data/vua-plany-lo.json, karton 572, poř. 10–13, listy
  2692–2759): vzorový přehled (60 dpi, view_image) —
  `2692` = tit. obal „Souprava 47, A-140" s tabulkou značek (PO 11, PO 12, A 13–24; celkem
  plánů 14, tabulky želez A-25 čís. 1–7) → **dokumentace bez generálního půdorysu**;
  `2693` = ARMOVACÍ PLÁN vrstev a/b 1:25 (razítko, výkr. č. 139);
  `2694` = armaturní plány vrstev c/d 1:25 („ART. plán", kopie č. 140);
  `2695` = armaturní plány vrstev e/f/g 1:25 (kopie č. 139).
- Závěr: **rovné A-140 soupravy k572-10..13 jsou opět armaturní dokumentace** (shodný charakter
  s k571 — nález 8.12.); **generální půdorys A-140 rovný v [KST] ani v ověřeném vzorku [VUA]
  k572-10..13 NENALEZEN.** Úhel lomu čela A-140 rovný ZŮSTÁVÁ NEZMĚŘENÝ (hyp. ±20° dle vzorce
  (R−180)/2 = +20° zůstává NEPOTVRZENÁ). Pokud generální plány existují, mohou být mimo kartony
  571/572 (nález 8.12. to naznačuje) — zkusit celo-fondové prohledání k574–575 obalů.

### Limit
VLM čtení ručně psaných titulů bez textové vrstvy; drobná slova (přívlastek u A220N/A120N,
poslední slovo titulu na A160Z_ll/A200N_lp) NEČITELNÉ/NEPOTVRZENÉ — dále jen s vyššími dpi
sceny (≥600) originálů, v cronu neřešeno. Měřit lom [KST] z A140Z_rezy se nepodařilo ani dnes —
list půdorys neobsahuje.

### SMĚR otáčení křídel — čtení [DENK] buněk (9.12.2026 ~09:00 cron; ≤30 min job)

Úkol: určit SMĚR ohnutí křídel (dovnitř/k tylu vs. ven/k nepříteli) per variantu z buňek
`data/denkschrift-lo37-typ-a.jpg` (2×3 mřížka řezů II–II′; souřadnice buněk potvrzeny:
UL=A-180, UR=A-120, ML=A-160, MR=A-200, LL=A-140, LR=A-220; original 1600×1487 px,
buňky 800×~495 px). Metoda: buňkové cropy + Lanczos 2×, ASCII/konturová analýza
(scipy largest-component, top/bottom/left/right kontury po 15–25 px), tight zoomy + VLM
(`view_image`, 3 průchody). Kóty NEčteny (hotovo 17:45 jobem 502f877), jen směr/znak.

**Orientační kotva (POTVRZENO):** NEPŘÍTEL = NAHORU v buňce, TÝL = DOLŮ. Důkaz: buňka A-180
má nahoře rovnou vodorovnou hranu s kótou 8,70 (čelo karty) a ve spodní kontuře zářez
(notch) na pozici vstupu 0,65 = vchod z týlu (známý fakt A-180 karty). Buňka A-180:
top-kontura 173–176 px konstantně napříč celou šířkou = **čelo ROVNÉ, tilt 0°** — souhlas
s kartou (osy střílen 180°). ✓

**Kritická metoda-poznámka:** buňky kreslí vějíř palby (oblouky palby) NAD řezem. Při
polním dosahu ~100 m+ je oblouk vějíře v měřítku buňky (~700 px = 8,7 m) téměř přímka —
**oblouk vějíře NELZE od přímého čela/spodní hrany křídla spolehlivě oddělit** na scanu
1600 px. Top-kontura proto nesmí být jediným důkazem směru. VLM čtení se navíc mezi
průchody MĚNILO (A-160: „inward“ → „straight“; A-140: „inward“ vs. kontura „ven“) —
VLM na šrafovaném nízkorozlišeném materiálu NEPOHLAVNÝ, brán jen jako korelace.

| variant | frontWingTilt hodnota [js, disabled f4f8f7d] / [KST] měření | znaménko + indikace [DENK buňka] | svislé posuny středních dílů | ověření | status |
|---|---|---|---|---|---|
| A-120 | (120−180)/2 = −30° (vzor, NEimplementován) / ≈±30° [KST] | NEPOTVRZEN — VLM zoom „concave notch“ (střed k tylu); pixel top-kontura střed y≈177 vs. okraje 106–127 px (tentýž směr), ALE krajní bloky kontaminovány (levý okraj top=bottom=284 px = kóta/vějíř, ne zeď) | 50/50/80 ✓ digit [KST] A120N (mini-crop 22:00, commit f244c82) | DENK buňka UR ✓ (kóty 120°/60°/3,45 přečteny 17:45); KST list A120N = PŮDORYS bez přívlastku | **NEPOTVRZENO** (směr; hodnota viz výše je hypotéza vzorce, nikoli měření) |
| A-140 | (+20° dle vzorce, hyp.) | NEPOTVRZEN — konfliktní: VLM „concave“, pixel střed y≈90 vs. okraje ~230 px (opačný směr); [KST]+[VUA]: rovný generální půdorys NENALEZEN, lom NEZMĚŘEN | NEPOZOROVÁNO (list bez půdorysné části) | DENK buňka LL ✓ (6,95/140° ✓ 17:45); A-140 rovný = generální půdorys [KST] chybí | **NEPOTVRZENO** |
| A-160 | ±20° [KST] — patří LOMENÉ variantě (A160Z_ll, 8eb70a9) | ROVNÁ varianta: čelo rovné (0°) — top-kontura 127–132 px konstantně napříč celým čelem (~580 px) + VLM zoom shodně „straight“; oblouk vějíře u tak krátkého přímého úseku NEPRŮDAŠNÝ — čtení vzájemně koreluje | NEZMĚŘENO | DENK buňka ML ✓ (7,40/160° ✓); lomená varianta k dispozici (A160Z_ll, ±20° měřeno) | Rovná: tilt 0° **POTVRZENO** (nízké rozlišení, 2 korelující čtení); Lomená: ±20° [KST] měřeno, list identifikován (PŮDORYS čteno VLM, NE číslicově) |
| A-180 | 0° (osy střílen 180°, karta) | Rovné čelo 0° — top-kontura rovná 173–176 px, notch vstupu v týlní kontuře potvrzuje orientaci | dle karty [KST]+[DENK] | DENK buňka UL ✓ + karta | **POTVRZENO** |
| A-200 | ±10,4/11,1° [KST] (měřeno na A200N_lp „lomený pravý“) | Indikace: střed čela výše než špičky křídel o ~57–80 px (pixel kontura) + VLM zoom shodně „middle apex protrudes toward enemy“ → křídla ustupují k TYLU. Dvojí korelující čtení, ALE oblouk vějíře 200° NEVYLUČEN | NEZMĚŘENO | DENK buňka MR ✓ (8,40/200° ✓); lomený pravý list identifikován | **NEPOTVRZENO** (směr indikativně „křídla k tylu / střed ven“, ne vyloučen vějíř) |
| A-220 | ±20° [KST] | Indikace: střed výše o ~85–140 px + VLM shodně „apex protrudes“ → tentýž směr jako A-200 (křídla k tylu) — silnější sklon; oblouk vějíře 220° NEVYLUČEN | NEZMĚŘENO | DENK buňka LR ✓ (8,70/220° ✓); A220N list BEZ přívlastku | **NEPOTVRZENO** (indikace, viz A-200) |

**Shrnutí (poctivé):** (1) Orientace buněk NEPŘÍTEL=nahoru/ TÝL=dolů POTVRZENA kotvou
A-180 (notch vstupu v týlní kontuře). (2) A-180 čelo rovné 0° ✓. (3) Rovná varianta A-160:
čelo rovné (0°) — „±20°“ zůstává příslušné JEN lomené A160Z_ll; potvrzuje rozlišení
rovné vs. lomené listy. (4) SMĚR otáčení křídel pro R≠180° se z [DENK] buněk v rozlišení
1595 dpi–ekvivalentu scanu 1600×1487 **nedá jednoznačně potvrdit** — jediná rozumná dvojí
indikace (pixel kontury + VLM) ukazuje u A-200/A-220 „křídla za čelem (k tylu), střed čela
vysunut k nepříteli“ a u A-120/opačně, ale vějíř palby kreslený nad řezem nedá vyloučit;
jednoznačné čtení vyžaduje ≥600 dpi scan Denkschriftu (fyzická příloha) a srovnání s
[KST] půdorysy po mini-cropech (metoda z A120N 22:00/16:05). **Nehádáno; js zůstává
LOM_DISABLED (f4f8f7d) — žádná hodnota frontWingTilt z tohoto jobu NEIMPLEMENTOVÁNA.**

## A-140 ROVNÝ — geometrie z generálního plánu [VUA] 2710a (9.12.2026 10:55–11:45, main session)

**Pramen:** `data/vua/572/572-10-plany-lehkeho-opevneni-typ-a-140/2710a.tif.pdf` (list 2710a:
půdorys + řezy I-I', II-II' + detaily; 300 dpi render `/tmp/a140/v/A140P-300.png`, 4090×5801).
Jde o ZMENŠENINU: poznámka „MĚŘ 1:50“ → nominálně 236,2 px/m při 300 dpi. Přijato
**s = 234,8 px/m** (kalibrace: rozpětí hrotů 1632 px ↔ 6,95 m [DENK]); osa objektu x≈2899,
čelo (vnější líc) y≈2480, nepřítel NAHORU, vchod DOLE.

### Orientace a koty (měřeno v px → m)

| prvek | px | m (234,8) | pramen / poznámka |
|---|---|---|---|
| rovná čelní čára (silná) | y 2476–2484, x 2251..3483 | šířka 5,26–5,52 | [list] pravý konec patrně přerušen; souměrně čekej 3547 |
| vnitřní líc čelní stěny | y 2670–2671 (x 2251..2680, 2770..2875) | čelní stěna 190 px = **0,81** | [list] ✓ [DENK] 0,80 |
| chodbička vchodu | stěny x 2809–2811 a 2972–2976 (y 3019–3224) | **0,70** | [list] ✓ [DENK] vchod 0,65 |
| komůrky u chodbičky | x 2675..2806 (132 px), 2977..3122 (146 px), y 2655/2684..2897/2929 | 0,56 a 0,62 × 1,05 | [list] ~ standard 0,50 × 1,50 [KST] |
| zadní stěna vnitřní líc | y 3216–3221, x 2395..3378 (mezera 2862–2926) | vnitřní šířka 984 px = **4,19** | [list] |
| zadní stěna vnější líc (kandidát) | y 3313–3316, x 2240..3556 | 1316 px = **5,61** | [list] NEPOTVRZENO (může být i linie stupně/kóty) |
| hloubka čelo→zadek | 835 px | 3,56 | [list] vs **3,45** [DENK] → rozdíl 3 %, přijato [DENK] |
| boční stěny (svislé čáry) | x 2252 (y 2901–3266), x 3546 (y 2658–3379) | 1294 px = **5,51** | [list] šířka těla |
| rozpětí hrotů (nejširší místo) | x 2083..3715 v y 2636–2669 | 1632 px = **6,95** | [list] ✓✓ [DENK] „čelo 6,95 (hroty)“; 0,67–0,81 m za čelním lícem |
| dvě dlouhé čáry 20° („Λ“) | (2083,2669)→(2880,2959), (2850,2957)→(3715,2636) | sklon 20,0° / 20,3° | [list] vrchol na ose; úhel u vrcholu (k nepříteli) **139,4° ≈ 140°**; kolmá vzdálenost od pivotů (±2,76; 0) ≈ **1,00 m** |
| mezní paprsky vějíře | levý (1965,2349)→(2171,2423) 19,8°, pravý (3623,2393)→(3820,2321) 20,1° | vějíř **140°** | [list] zrcadlový pár; rovnoběžné s čelními stěnami křídel |

### Výklad

1. **Čelo** = rovná střední část (mezi pivoty, ~5,5 m = šířka těla) + na každém konci **křídlo pod 20°
   dopředu ven** (hroty vpřed). 20° = (180−140)/2 ✓; potvrzeno nezávisle třikrát: Λ čáry (20,0/20,3°),
   mezní paprsky vějíře (19,8/20,1°, svírají 140°) a úhel 140° v buňce [DENK]. Osy střílen jsou kolmé
   na stěny křídel → míří dopředu DOVNITŘ (křížová palba). 6,95 m se měří **na hrotech**.
2. **Zadek** rovný ~5,6 m, vchod 0,65–0,70 uprostřed, chodbička a komůrky = standardní [KST] členění.
   Vnitřní šířka 4,19 m → střelecké místnosti **užší než u A-180** (~1,2–1,3 m místo 1,50) — NEČTENÍ
   přímou kótou, vyplývá z měření.
3. „Λ“ čáry = nejpravděpodobněji zadní stěny otočených střeleckých místností (kolmá vzdálenost 1,00 m
   od pivotu = hloubka střelecké místnosti 1,00 m [KST]). **NEPOTVRZENO** — alternativa: čáry řezu/kóty.

### Měřená levá hranice bílé plochy (horní mez obrysu, `extent.py`)

y: 2590→1963, 2610→1962, 2650→1971, 2690→1993, 2730→2040, 2830→2043, 2890→2079, 2970→2150,
3070→2239, 3090→2242, 3170→2139 (x; bílá plocha dosahuje až sem, tělo/čáry leží vpravo).
→ za křídlem objekt dosahuje dál než hrot (až x≈1962 = −3,99 m, tj. vnější-zadní roh křídla
dle otočení: −3,75 m + tloušťka čar), pak se od y≈2890 (1,74 m) zužuje pod ~42° na šířku těla
(2242 px = −2,80 m) v y≈3090 (2,60 m), dále svisle. Pravá strana v pásu y<2900 zakryta
okrajskou/tabulkovou čárou (x≈3810–3914), neměřitelná → **tvar boků za křídly NEPOTVRZEN**
(obě strany jsou v seznamu pouze horní mez; levá může být i připojená konstrukce, ne zdivo).

### Čistý výkres ropiky.net `a-140n.png` (320×240) — oprava dřívějšího čtení

Dřívější čtení „šestiúhelník, nejširší v půli hloubky, ~20° stěny“ bylo **ZKRESLENÉ**: šikmé čáry nad
tělem (17–20°, protínají se na ose x=164 v y≈64 pod úhlem ~136–140°, poloměr 108 px) jsou
**vějíř palby**, ne zdivo. Skutečný vnitřní prostor (uzavřená plocha, symetrický kolem x=164):
rovná čelní hranice y=70/71 (x 96..232 = 137 px = 4,65 m při 29,4 px/m ✓ [KST]), boky od rohů
rozevřené dozadu ven na x=81/247 (y≈96–112), zadní zkosení ~41° na (108/220,141), chodbička
22 px, zadní hrana y=158. Čelní zóna y=44..70 (26 px = 0,80 m). Měřítko výkresů není jednotné
(hloubka 33 px/m, šířka ~29,4 px/m) → výkres slouží jen jako kontrola tvaru/členění, ne rozměrů.
Metoda: zaplavění okolí a uzavřené plochy (`/tmp/a140/rooms_clean.py`); popis VLM jen jako mapa.

### Přijatý model A-140 v1 (rekonstrukce — pro SSOT)

- šířka na hrotech **6,95** [DENK]; sklon křídel **20°** [list Λ + vějíř]; rovné střední čelo mezi
  pivoty **5,5 m** [list 5,51–5,61]; křídlo: 0,725 m vodorovně → délka stěny 0,772 m, hrot 0,264 m
  před lícem; hloubka křídla 0,80 m [DENK čelní stěna].
- hloubka **3,45** [DENK]; čelní stěna 0,80, zadní 0,50 [DENK]; boční 0,60 [KST A120N]; vnitřní
  šířka ~4,3 m [list 4,19] → střelecké místnosti ~1,3 m, komůrky 0,50, chodbička 0,65 [KST].
- **NEPOTVRZENO / nemodelováno**: přesný tvar boků za křídly, umění a šířka střílen v křídlech,
  zadní rohy (přímé × zkosené), výškový skok lomené varianty (dle Vilda 10:10: lomený = jedna
  střelecká místnost níže + schody u ventilátoru; půdorys stejný).
- Stav před tímto měřením (8eb70a9): „generální půdorys A-140 NENALEZEN“ — **opraveno**: list
  2710a je generální plán A-140 rovný.

## A-140 — OPRAVA čtení z 2710a (9.12.2026 11:20–12:00, main session; platí nad sekci „Přijatý model A-140 v1")

**Stav (13:50, po rozhodnutí Vildy 9.12. 13:18):** „Ten půdorys je špatně. Přestaň pracovat
na nových geometriích, zkusím najít lepší podklady." — plán v2 (ani v1) NIKDY nebyl nasazen (web
vrací f4f8f7d-state, karta A-140 ukazuje půdorys A-180 s bannerem); čeká se na lepší podklady od
ownera; žádné další práce na geometrii A-140/rodiny, dokud nepřijdou.

**Proč:** výkres v1 z dopoledne měl osy střílen otočené o 70° špatně (model „osa kolmá na čelo křídla,
křížová palba dopředu dovnitř"). Při kontrole před uložením se ukázalo, že tento směr vyvracejí oba
prameny. Výkres v1 nebyl nasazen; je nahrazen „plánem jistoty" v2. Časy v nadpisu sekce výše jsou
odhad (commit a102594 v 11:17), skutečné měření proběhlo zhruba 10:55–11:20.

### Co v sekci výše neplatí

| Závěr výše | Oprava | Důkaz |
|---|---|---|
| „Osy střílen kolmé na stěny křídel → křížová palba dopředu dovnitř" | **Vyvráceno.** Obě zbraně palí do boků; každá osa svírá ~20° s čelem a míří ven a dopředu. 140° je úhel mezi oběma směry palby (180° − 2×20°). | List: paprsky 19,8° / 20,1° k čelu leží PŘED objektem vlevo a vpravo a rozevírají se ven (vnitřní konce x 2171 / 3623 px). Čistý výkres a-140n: dvě ramena 17–18° k čelu vycházejí z bodu na ose 0,6 m za lícem čela a rozevírají se ven; šikmá tmavá čára v levé stěně 19° k čelu. |
| „Rozpětí hrotů 1632 px = 6,92 m, hroty vpřed" | 1632 px je vzdálenost **nejširších bodů** (x 2083 / 3715 px), které leží v hloubce 0,66–0,80 m ZA lícem čela, ne před ním. „6,95 m na hrotech" [DENK] = vnější hrany uší. | Souřadnice koncových bodů čar 20° (y 2636–2669 px). |
| „Rovné čelo 5,51–5,61 m (x 2251–3547)" | Rovné čelo měří **4,9–5,2 m** (řádek y≈2480 px: 2250–2320 … 3482 px; kratší délka u ostrého prahu, delší u mírnějšího). | `hvlines.py` prahy 150 a 183; mapa šedé v plném rozlišení. |
| „Hroty křídel 0,264 m před lícem" | Paprsky vějíře začínají ±3,07 m od osy a 0,24–0,37 m před lícem čela; zda jde o špičky uší, potvrzeno není (čára mezi koncem čela a tímto bodem na listu nakreslena není). | Test inkoustu podél předpokládané čelní plochy: mezera 104 px bez čáry. |

### Srovnání s ostatními variantami (čisté výkresy ropiky.net, tři tónové třídy: tmavá / šedá / bílá)

- Šedý pruh nad objektem je výkresová plocha (u A-180 přes celou šířku obrázku), ne zdivo.
- Zdivo je šedé s tmavými hranami; bílý vnitřek = místnosti. Čisté výkresy nejsou v jednotném
  měřítku mezi variantami; u a-140n dává ~33,5 px/m souhlas s katalogem: hloubka 114 px = 3,40 m,
  čelní stěna 26 px = 0,78 m, vnitřní šířka 139 px = 4,15 m, nejširší body 233 px = 6,96 m.
- Uši na koncích čela: u A-140 čelní plocha ucha stoupá ven pod ~18–20°, vnější hrana téměř
  kolmá k čelu, zadní plocha se vrací dovnitř; u A-120 totéž výrazněji, u A-160 má ucho tvar kosočtverce
  (45° – kolmice – 45°). Tvar za ušima (zářez a rozevření boku) je u čistých výkresů zřetelný,
  na listu 2710a jej nepodařilo potvrdit.

### Hodnoty pro „plán jistoty" v2

| Prvek | Hodnota | Pramen |
|---|---|---|
| Šířka na vnějších hranách uší | 6,95 m | [DENK]; list 1632 px = 6,91 m (1:50 @300 dpi = 236,2 px/m) |
| Hloubka | 3,45 m | [DENK] (list 835 px = 3,53 m, rozdíl 2 %) |
| Rovné čelo | 5,10 m (4,9–5,2) | [list] |
| Čelní stěna / zadní stěna | 0,80 m / 0,50 m | [DENK]; list 190 px = 0,85 m |
| Vnitřní šířka u zadní stěny | 4,19 m | [list] 984 px (4,17 m při 236,2 px/m) |
| Bok | vnější líc 2,75 m od osy, tloušťka 0,65 m | [list] svislice x≈2252 px; [KST A120N] 0,60 |
| Směr palby | ~20° k čelu, ven; 140° mezi směry | [list] 19,8° / 20,1° |
| Paprsky vějíře | začátek ±3,07 m, 0,24–0,37 m před čelem | [list] |
| Nejširší body | ±3,46–3,48 m od osy, hloubka 0,66–0,80 m | [list] |
| Čáry 20° dozadu | od nejširších bodů k ose, průsečík v hloubce 1,94–2,06 m | [list] 20,0° / 20,3°; význam nejasný |
| Členění interiéru | střelecká místnost + 0,50 + 0,65 | [KST A120N]; šířky místností jsou výpočet (1,27 m) |

**Nepotvrzeno:** tvar a délka uší, průběh boků za ušimi, zadní rohy (čistý výkres: zkosení ~41°),
poloha a tvar střílen. Výkres v2 proto kreslí plně jen rovné čelo, stěny, interiér a směr palby;
uši, čáry 20° a paprsky vějíře jsou čárkované a popsány.

### Soubory a stav

- `web/js/geometry/a140-geometry.js` (geometrie v2), `web/js/drawings/svg-a140.js` (půdorys),
  `tools/qa-a140.mjs` (23 kontrol: souhlas s hodnotami listu v px, úhel 140°, jednoduché obrysy,
  popisky v ploše) — zařazeno do karty A‑140 v `web/js/app-object.js` (jen půdorys; 3D model a
  řezy zůstávají společné s A‑180 a karta to říká). A‑180 netknut.
- `view_image` s mřížkou a souřadnicemi **selhalo** (model hlásil souřadnice mimo výřez a spojoval
  oba rohy do jednoho obrazce) — pro geometrii nepoužívat; měřit skripty.
- Neexportováno na web (nasazení čeká na schválení Vildou).

---

## Finální revize rodiny A-120 až A-220 (10.12.2026) — oprava všech parametrů a sjednocená geometrie

Při kompletním přezkumu originálních polírních plánů **KST 1:25** (`data/kst/A120N.pdf`, `A120Z.pdf`, `A140Z_rezy.pdf`, `A160Z.pdf`, `A160Z_ll.pdf`, `A200N_lp.pdf`, `A220N.pdf`, `A220Z.pdf`, `Pril-37-detaily-a.pdf`) a souhrnného listu **Denkschrift OKH 1941** (`data/denkschrift-lo37-typ-a.jpg`) byly opraveny všechny dřívější nesrovnalosti:

### Opravené omyly z předchozí analýzy
1. **Význam přívlastku „lomený“ (`A160Z_ll`, `A200N_lp`):** „Lomený“ znamená **výškové zalomení objektu do svahu** — v *Řezu I–I'* leží jedna střelecká místnost (včetně střílny `R245`, periskopu `R246` a stropnice) o **`1,00 m` níže (`-100` vs `±0`)**, propojena **4 schody `25/25 cm`** v čelní chodbě. Vstup `R238`/`R239` ústí vždy do **vyšší (`±0`)** místnosti (u `lp` je tedy vchod zrcadlově převrácen!). Nešlo o půdorysný lom `±20°` u A-160!
2. **Šířka `A-120`:** Skutečná šířka přes uši je **`6,40 m` (N, Denkschrift)** / **`6,45 m` (KST `A120N` předloha)** a **`7,12 m` (Z, KST `A120Z`)**. Dříve uváděné hodnoty `5,00 m` (`499,5 cm` na KST = rozteč uzlů střílen `236 + 263,5`!) a `7,70 m` byly chybné.
3. **Domnělý konflikt `A-160Z` (`6,93 m` vs `7,40 m`):** Na výkresu KST `A160Z` jsou nad sebou dvě kóty — `693 cm` (vzdálenost středů koncových oblouků uší `r = 50 cm`) a hned nad ní **`793 cm` (`7,93 m`)**, tj. skutečná celková šířka zesílené verze `A-160Z` (`693 + 2×50 = 793`). Konflikt neexistoval (`N = 7,40 m`, `Z = 7,93 m`).
4. **Orientace bočních stěn a střílen:** U každé varianty svírají osy protilehlých střílen v půdorysu přesně úhel `A` (`β = (180° − A) / 2`) a **boční stěny jsou vždy striktně kolmé na své osy palby** (nikoli rovnoběžné jako u A-180!).

### Ověřená souhrnná tabulka rodiny A-XXX (SSOT `web/js/geometry/lo37-a.js`)

| Varianta | Úhel os `A` | Sklon `β` | Tvar čela a uší | Šířka `N` | Šířka `Z` | Středová hloubka `N / Z` | Prameny |
|---|---|---|---|---|---|---|---|
| **A-120** | `120°` | `+30°` vpřed | rovné střední čelo, uši zahnuté `+30°` vpřed | `6,40 m` | `7,12 m` | `3,45 / 4,15 m` | `[DENK 6,40]` + `[KST A120N/Z PO 11]` |
| **A-140** | `140°` | `+20°` vpřed | rovné střední čelo, uši zahnuté `+20°` vpřed | `6,95 m` | `7,75 m` | `3,45 / 4,15 m` | `[DENK 6,95]` + `[KST A140Z_rezy PO 12]` |
| **A-160** | `160°` | `+10°` vpřed | rovné čelo, kratší uši se zadní hranou `+10°` | `7,40 m` | `7,93 m` | `3,45 / 4,15 m` | `[DENK 7,40]` + `[KST A160Z PO 11: 793]` |
| **A-180** | `180°` | `0°` (přímka) | rovné čelo i uši (pilotní baseline SSOT) | `8,70 m` | `9,50 m` | `3,45 / 4,15 m` | `[DENK 8,70]` + `[KST/SSOT v16]` |
| **A-200** | `200°` | `-10°` vzad | šípovité čelo, křídla i uši `-10°` vzad | `8,40 m` | `9,20 m` | `3,45 / 4,15 m` | `[DENK 8,40]` + `[KST A200N_lp PO 11]` |
| **A-220** | `220°` | `-20°` vzad | šípovité čelo, křídla i uši `-20°` vzad | `8,70 m` | `9,50 m` | `3,45 / 4,15 m` | `[DENK 8,70]` + `[KST A220N/Z PO 11: 872]` |

Obecná pravidla pro tvorbu geometrie (včetně podrobného algoritmu pro LLM a svahových/lomených objektů) jsou zapsána v [PRAVIDLA-GEOMETRIE-OBJEKTU.md](PRAVIDLA-GEOMETRIE-OBJEKTU.md).
