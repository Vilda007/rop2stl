# Historie modelu A-180 (v1 → v11)

Tvarová iterace řopíku LO vz. 37 typ A, varianta A-180. Každá verze vznikla z konkrétního
podnětu ownera (Vilda) nebo z nalezení nového primárního pramene; učení z chyb je dole.

| Verze | Date | Tvarové uspořádání | Zdroj opravy / podnět | Výsledek |
|---|---|---|---|---|
| v1–v3 | 23.10.2026 | lichoběžníkový půdorys | ropiky.cz SVG (schematický!) | pilot |
| v4 | 24.10.2026 | chevron čelo, střílna křídla s boční palbou, zapuštěný portálek | analýza + diskuse | zamítnuta |
| v5.2 | 24.10.2026 | KST A160Z topologie (chevron, křídla 0,80, zakulacený týl R4,32), provenience kót | KST list | zamítnuta |
| v7 | 24.10.2026 | wide-arrow (ploché čelo + šikmá ramena, křídla v rozích, rovný týl) | ownerova fotodokumentace (8 sn.) | zamítnuta |
| v8.3 | 24.10.2026 | geometrie fit na referenční STL (křídla 75–94 % hloubky) — odchylka 0,33 m | Řezová analýza REF STL | zamítnuta |
| v8.4–v8.5 | 24.10.2026 | čelo s ušima, úzký týl; pak zakulacené uši a střílny za ušima v polovině šířky stěny | owner 10:59 / 11:22 | zamítnuta |
| v9 | 4.11.2026 | **půdorys-kotel**: rovné čelo 7,40, zaoblená polokruhová úší střílen, plynule zužující boky, plochý týl 4,0 + chamfer | owner pohled zespodu (20:41) | zamítnuta |
| v10 | 6.12.2026 dopoledne | **kotel generovaný z REF STL** (tool gen-profile; odchylka 0,02 m), vchod-průchod, střílny hole-check | deterministická měření tiskovky | zamítnuta ownerem 14:22 |
| **v11** | **6.12.2026 14:xx–14:57 (6e8170f, live)** | **Denkschrift půdorys (osy střílen 180°) + bullnose střecha** | **owner: přiložil DENK výkres + KST list; „180 = úhel os střílen", střecha bez ostré hrany** | **nasazeno; validováno** |

## Proč v9/v10 selhaly (metodická lekce)

1. **V9** vzešla z ownerova ústního popisu „pohled zespodu" — bez primárního pramene; tvar
   „kotle" vyplýval z fotografie DOLNÍ strany (tam se kotel jeví jako půdorys).
2. **V10** vzala půdorys přímo z komerční tiskovky (REF STL) — tiskovka je hloubkově
   i výškově deformovaná (hloubka 5,30 vs 3,45 [ZDENK]; výška 2,76 vs 3,45). Vypadala
   „věrně", ale rozměrově lhala → owner zamítl.
3. **Lekce:** tvarová pravda = primární výkresy (DENK/KST). Komerční modely jen pro
   poměry detailů. Vždy zapisovat provenienci kóty a konflikt uvádět, nekrit.
   → [docs/METODOLOGIE-A-PRAMENY.md](METODOLOGIE-A-PRAMENY.md)

## V11 detailně (6.12.2026)

**Podnět:** owner zaslal 2 snímky (půdorys typu A + KST list) + odkaz webnode
(lehké opevneni-vsemily.webnode.cz): „180 v názvu = úhel os střílen 180°; střecha nemá
ostrou hranu, ale je zaoblená."

**Postup:**
1. Čtení DENK listu (`data/denkschrift-lo37-typ-a.jpg`): rozměry přímo na výkresu
   (čelo 8,70 / rovná část 6,00 + rohové ústí, hloubka 3,45, stěny 0,80+0,50, vchod
   0,65×1,40, světla 2,15, 180° osy střílen, vějíř 60° hor. / ±20° vert.). Plán
   zkalibrován na 8,70 = 695 px; pixlové měření: tipy ústí ~0,6 m za čelom, boky
   4,35 → 3,70 (týl 7,40), meziprostor 0,65×0,50.
2. REF STL (tiskovka) prohlédnuta: zjistil jsem, že je deformovaná → slouží pouze pro
   poměr bullnose (0,27/2,76 ≈ 9,8 % → skok 0,34 m na výšce 3,45).
3. `tools/gen-profile2.py` (jediný zdroj čísel): kotvící body hw(y) + meziprostor +
   loft střechy (18 vrstev × 256 ringů, earcut). 8 build-bugů opraveno cestou
   (viz PIPELINE — "Chyby a lekce").
4. `scad/ropik-a.scad` kompletně přepis (korpus = extrude s meziprostorem + void + door
   + tunely střílen; střecha = import loft STL).
5. QA (`tools/qa-v11.py`): korpus F=896, bbox 8,70×3,95×2,65; střecha F=10236, bbox
   8,70×3,45×0,78; watertight + winding ✓; ray-testy otvorů (střílny 0, vchod PROCHOD,
   pevná 4) ✓; printcheck mosty 3,4/16,1/7,5 mm ✓ bez podpor.
6. Web karta v11 (SVG z anchor profilu + meziprostor + kresba os 180°, dims s
   proveniencí a konflikty, historie +v11, viewer kóty v11), `meshes-a180.js` regen
   (568 kB, sit_z 30,7 mm, y-centrované).
7. Deploy: FTP (backup MDTM → RETR → STOR → SIZE) 6/6 OK, curl live, push `6e8170f`.

**Otevřené body:** spodek střílny (1,00 vs ~půl výšky stěny dle řezy), šířka meziprostoru
(0,65 dle plánu) + ownerova nedoladěná zpětná vazba 21:04 — viz
[METODOLOGIE → Otevřené body](METODOLOGIE-A-PRAMENY.md).

## Plán dalších typů

Stejným postupem (SDD → primární pramen → gen-profile → scad → QA → deploy) se vybudují:
LO vz. 37 typ **B**, **C**, **D**, **E**; **LO vz. 36**; atypy a plánované varianty.
Prameny už jsou v `data/` (typové JSON + KST); DENK listy pro B–E jsou v Denkschriftovém
setu (doplnit scany na `denkschrift-lo37-typ-<x>.jpg`).
