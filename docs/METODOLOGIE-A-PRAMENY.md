# Metodologie a prameny

Jak se určuje tvarová pravda modelů v tomto katalogu. Toto je **závazný postup** — porušení
(např. vzorkování z tiskovky jako z pravdy) vedlo k zamítnutým verzím v9/v10.

## Provenienční štítky

| Štítek | Význam | Kredibilita tvaru |
|---|---|---|
| `[ZDENK]` | číslo/tvar přímo z Denkschriftu OKH 1941 (list typ A) — rozměry jsou napsané na výkresu | **primární** |
| `[ZDENK-px]` | pixlové měření DENK výkresu s kalibrací dle kótovaného rozměru | primární (s úhlem úhlu měření) |
| `[ZKST]` | KST stavební výkresy ŘOP (`data/kst/`) | primární |
| `[ZREF]` | referenční model makerworld 769524 (STL) | **jen poměry**, nikdy rozměry |
| `[≈]` | odhad/obecná literární hodnota, neoznačené prameny | označovat vždy |

## Zásady

1. **Primární prameny → tvar; komerční/referenční modely → jen poměry a detaily.**
   REF STL (makerworld 769524) je hloubkově i výškově deformovaný tiskovka (hloubka
   5,30 m vs skutečných 3,45 m [ZDENK]; výška 2,76 vs 3,45). V9/v10, které z něj
   vzaly celý půdorys, owner zamítl. Slouží výhradně jako poměr bullnose střechy
   (viz níže) a pro kontrolu směru otvorů.
2. **Konstrukční schématické SVG/JSON (ropiky.cz, typové JSON) = sekundární** — nejde
   o rozměrově věrné výkresy; poslouží k typologii a identifikaci prvků, nikdy k rozměrům.
3. **Konflikty mezi prameny se uvádějí na kartě, neselectují se mlčky** — viz tabulka
   níže (sloupec "Konflikt").
4. **Pixlové měření jen s kalibrací** (známý rozměr ↔ pixel vzdálenost) a záznamem
   chyb rohů; interpolace tvaru mezi ukotvenými body (kotvící body v `gen-profile2.py`).
5. **Jediný zdroj čísel** = `tools/gen-profile2.py` (bloky PROFILE/POLY/LAYERS generované
   do `scad/ropik-a.scad` a střecha STL přímo ze struktury). Nikdy neduplikovat rozměry
   do webu/vieweru ručně — web čte PROFILE blok (`build-objekt.php.py`) a STL čtou
   viewer/STL downloads.

## Inventář pramenů v `data/`

| Soubor | Obsah | Použití v11 |
|---|---|---|
| `denkschrift-lo37-typ-a.jpg` (1600×1487) | Denkschrift OKH 1941, list typ A: plán + řezy s rozměry (čelo 8,70 / hloubka 3,45 / stěny 0,80+0,50 / vchod 0,65 / 2,15 / 180° označení střílen, vějíř 60°+±20°) | **primární** půdorys + výšky |
| `kst/a140z-1.png` | KST typový list (plán/řezy), střecha r≈60, interiér 2,15; střílny uvádí 0,20×0,20 [konflikt] | primární kontrola řezů |
| webnode `e49c30ff02…o2.jpg` (1018×724) | fotodokumentace (korrelace 0,999 s vlastními snímky ownera) | potvrzení tvaru střechy + uspořádání |
| `vilda-ropik.stl` | ownerův přiložený STL (tiskovka) | jen poměry bullnose |
| makerworld 769524 | externí STL tiskovka A-180 (deformovaná) | výhradně poměr bullnose 0,27/2,76 ≈ 9,8 % → skok 0,34 / inset 0,85 |
| `typ-a-180.json` … `typ-vz36.json` | agregace ropiky.net/opevneni.cz dle typů | typologie, identifikace prvků |
| `katalog-index.json`, `katalog-agregace.json` | kompletní index objektů LO/TO | web katalog (list) |
| `lo37-a180-crop.png` | výřez z DENK listu (typ A plán) | detailní měření |
| `pudorys-lo-vz-37-typ-a.svg` | schéma ropiky.cz — **schematický**, ne rozměrový! | jen identifikace tvaru |

## Rozměry A-180 v11 (karta = `web/objekt.php`, tabulky generují tyto hodnoty)

| Parametr | Hodnota | Provenience | Konflikt (uváděn na kartě) |
|---|---|---|---|
| Čelo — rovná část | 6,00 m | [ZDENK-vid ≈] mezera mezi rohovými ústími | — |
| Rozsah přes rohová ústí | **8,70 m** | [DENK] kótováno na výkresu; tipy ~0,6 m za čelom [ZDENK-px] | — |
| Hloubka bloku čelo→týl | **3,45 m** | [DENK] | REF má 5,30 (deformace) [ZREF]; ropiky.cz schemat 6,5 |
| Týlní stěna | **7,40 m** | [ZDENK-px ≈] | REF „rovný týl" 3,98 m = tvar tiskovky [ZREF] |
| Výška celkem | **3,45 m** | 0,50+2,15+0,80 [DENK] | REF model 2,76 m [ZREF deformace] |
| Podkladní deska | 0,50 m | [DENK] | KST 0,60 [≈] |
| Výška světla interiéru | 2,15 m | [DENK] | — |
| Stropní deska | 0,80 m | [DENK] — zeslabená 0,60 / normální 0,80 / zesílená 1,20 [DENK] | — |
| Vchod | 0,65 × 1,40 m | [DENK] | — |
| Meziprostor (koridor) | 0,65 šířka × 0,50 vysunutí za týl | [ZDENK-px/DENK-vid] | koridor = otevřený z shora (U-tvar plánu) |
| Střílny | 2× 0,30×0,30, y=1,95 od čela, spodek cca 1,00 nad podlahou | [ZDENK-px≈/≈] | KST 0,20×0,20 [ZKST] — konflikt uváděn |
| Napojení střechy | bullnose: skok 0,34, inset do 0,85 m od stěn | [ZREF poměr 0,27/2,76; KST r≈60] | — |
| Úhel os střílen | **180°** (kolineární), vějíř 60° hor. ±20° vert. | [DENK — označení A-180] | — |

## Otevřené body (čekají na ownerovu confirmaci)

1. **Spodek střílny** — v11 dle ≈ 1,00 m nad podlahou; výkres v řezech ukazuje ~půl výšky
   stěny; možný korekční rozsah 1,00–1,30 m.
2. **Šířka meziprostoru** — v11 = 0,65 m (rozměr DENK plánu); potvrzení dle řezy.
3. **Ownerova zpětná vazba 6.12.2026 21:04** („To je hodně blbě :( ") — dosud beze
   specifikace, co je blbě (tvar/karta/viewer/čísla); asistent navrhuje sebe-adresovanou
   korekci bullnose/kapslovité střechy a měkkých ústí — **čeká se na přesný ukazatel**.
4. Týl 7,40 [ZDENK-px] vs REF 3,98 [ZREF] — v11 zvolilo DENK; REF tvar tiskovky
   (plochý tíl) dokumentován, ale nepoužit.
