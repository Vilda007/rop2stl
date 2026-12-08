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

## Metodika čtení kót (zavedeno 8.12.)

Rozměrové řady se čtou z vykrojených zoomů listů (`pdftoppm -r 110/200` → PIL crop → `view_image`);
celé listy model nečte na úroveň jednotlivých kót. Každá kóta → tabulka níže s [VUA] proveniencí
(karton/jednotka/list).
