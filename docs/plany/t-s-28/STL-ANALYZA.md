# T-S 28 „Nad pramenem“ — analýza přesného STL modelu (12/2026)

**Zdroj:** `D:\Vilda\Dokumenty\ŘOP\TO\T-S 28\T-S28-boj_patro.stl` (bojové patro, 338 255 trojúhelníků)
a `T-S28-strecha.stl` (stropnice se zvony, 1 182 596 trojúhelníků). Jednotky **cm**, Z = 0 podlaha bojového patra.
STL **není** součástí repozitáře a **není kopírován** — z vodorovných řezů byly odměřeny parametry, ze kterých
generátor (`web/js/engines/to-konkretni.js`, větev `ts-28`) staví vlastní parametrickou geometrii.

> [!IMPORTANT]
> STL je pro T-S 28 **autoritativní** (Vilda 23.12.2026: „přesný a ve správných proporcích“). Starší CAD
> rekonstrukce (14,50 × 10,75 m) půdorys podhodnocovala; správně je **15,97 × 11,77 m** vč. uší a zvonů.

## Metodika (opakovatelná pro další objekty)
1. Binární STL načíst v Node (bez numpy), spočítat bbox a histogram vodorovných ploch (úrovně podlah/stropů).
2. Vodorovné řezy: **z = 80 cm** (dveře otevřené → propojení místností), **z = 200 cm** (nad překlady → uzavřené
   místnosti, ostrůvky = překlady dveří), **z = 95–155 cm** (střílny), **z = 215–460 cm** (stropnice, zvony, čepy).
3. Segmenty řezu spojit do smyček, zjednodušit Douglas–Peucker (1,5 cm zdi; **≥ 4 cm obrys stropnice**), vykreslit
   even-odd výplní (beton vs. dutina) a překrýt generovaným modelem (vizuální 1:1 kontrola).
4. Střílny najít jako rozdíl řezu ve výšce střílen vůči řezu z = 80 cm (shluky „prořezů“ zdí).
5. Transformace do modelu: `X = (x − 640)/100` (osa vchodu E), `Y = (y − 988,7)/100` (líc rovného čela = 0).

## Odměřené parametry
| Prvek | Hodnota (STL) |
|---|---|
| Obálka | 15,97 × 11,77 m (x −157,7…1439,5 · y −112…1064,7 cm) |
| Výšky | podlaha 0 · strop 210 · deska stropnice 210→348 · obruba záhozu 360 · zvony do ~468 cm |
| Čelní zeď | rovný líc y = 988,7, vnitřní líc y = 791 → **~1,98 m** |
| Zvony | Zp (vlevo) střed (117,5; 748,3) Ø 162 · Z LK (vpravo) střed (1169,4; 791,7) Ø 160 · šachty Ø ~152 přes krčky „e“ |
| Střílny M (2× dvojče TK) | ve vybraných šikmých zdech pod krakorci; prořez z ≈ 100–140 cm, tl. zdi ~0,92 m |
| Střílny N (5× LK vz. 26) | N1 levé křídlo, N2 levý týl, N3-E a N4-E kříží palbu před vchodem, N5 pravé křídlo; prořez z ≈ 90–150 cm |
| Vchodová střílna | ze stěny chodby přímo do osy chodbičky E (x 629–669, z ≈ 105–155 cm) |
| Vchod E | přímá chodbička 0,97 m z týlového výklenku mezi křídly; pancéřové dveře 1,00 m doprava do pravé S |
| Chodba | světlost 0,98 m; jižní zeď 0,81 m (dveře 0,98 do levé S), severní 0,35 m (dveře 1,00 do Upd2) |
| Vnitřní bloky | levá S ǀ E 0,87 m · E ǀ pravá S 0,93 m · Upd2 ǀ N2 0,93 m · MK ǀ Upd2 0,32 m |
| Průlez do dolního patra | otvor 1,02 × 1,24 m v místnosti N2·Žv (žebřík) |
| Granátový skluz | týlová zeď levé S, x = 294 cm, z ≈ 1,10 (vně) → 1,30 m (uvnitř) |
| Krakorce | obrys stropnice kryje oba výklenky M (levý okraj x ≈ −17…16, pravý x ≈ 1210 cm) |
| Diamantové příkopy | obdélníkové jámy v soklu přímo před M: podél zdi ~2,0 m, do předpolí ~1,3 m |
| Stropnice | zaoblené horní hrany R ≈ 0,5 m; obvodová obruba pro zához; výseče zorných polí kolem zvonů |
| Spojovací čepy | 9× Ø 47 cm na korunách zdí, objímky Ø 52 cm (vůle ≈ 0,2 mm v 1:100 = univerzální pravidlo projektu) |

Regresi hlídá `node tools/qa-ts28-stl.mjs` (rozměry, výšky, střílny, zvony, krakorce, příkopy, osádka, vodotěsnost).
