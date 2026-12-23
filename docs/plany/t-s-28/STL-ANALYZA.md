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
| Stropnice | zaoblené horní hrany R ≈ 0,5 m; obvodová obruba pro zához (z = 360 cm, vana 348 cm, schod 12 cm); kuželový skluzový límec kolem zvonů (348 → 378 cm); plynulý ocasní nálitek betonu za každým zvonem |
| Spojovací čepy | 9× Ø 47 cm na korunách zdí, objímky Ø 52 cm (vůle ≈ 0,2 mm v 1:100 = univerzální pravidlo projektu) |

## Topologie stropnice a proporce zvonů (vodorovné řezy po 10 cm, z = 300–468 cm)

Podrobné řezy `T-S28-strecha.stl` po 10 cm a výšková mapa horního povrchu (2 cm rastr, osové a příčné profily)
odhalily čtyři obecné konstrukční zásady platné **pro všechny objekty TO se zvony**:

1. **Vana stropnice a obvodová obruba (`obruba na zához`)**:
   - Vlastní plochá deska stropnice pro zemní zához leží v úrovni **z = 348 cm** (o **12 cm níže** než horní hrana obruby).
   - Obvodová obruba (z = **360 cm**, horní šířka ~20–25 cm za zaoblením `R ≈ 0,5 m`) lemuje boky, týl a uši objektu.
2. **Kuželový betonový skluz kolem zvonu (`skluzový límec`)**:
   - Kolem paty každého zvonu se beton plynule zvedá z desky (`348 cm`) do mírného kužele (sklon ~1:8 až 1:10) až na
     **z = 376–378 cm** (`+18 cm` nad obrubu / `+30 cm` nad vanu) na obvodu zvonu (poloměr ~2,0–2,4 m dle šířky ucha).
3. **Plynulý ocasní nálitek betonu za zvonem (`nálitek betonu / ochranný hřeben`)**:
   - Na kryté vnitřní/týlové straně každého zvonu (`Zp` vlevo směr **308°**, `Z LK` vpravo směr **224°** — šikmo dozadu do
     těžiště stropnice, mimo palebný/pozorovací vějíř) navazuje na plášť zvonu plynulý klenutý betonový nálitek tvaru
     nakloněného polokužele.
   - U pláště zvonu (`r ≈ 80 cm`) dosahuje vrchol nálitku **z = 443 cm** (~76 % vyčnívající výšky zvonu — přesně v místě
     přechodu válce zvonu do kopule) a odtud klesá **čistě lineárně ve sklonu ~1 : 2,1** (`−4,7 cm / 10 cm`) až do
     úrovně desky `348 cm` ve vzdálenosti **r ≈ 280 cm** od středu zvonu (~2,0 m za plášť zvonu).
   - Příčný řez nálitkem je hladký zaoblený oblouk (půlkruh/parabola tečně navazující na válec zvonu, bez jakýchkoli
     převisů — 100 % vyformovatelný směrem `+Z`).
4. **Tvar a proporce pancéřových zvonů (`Zp` Ø 162 cm, `Z LK` Ø 160 cm, vrchol 468–471 cm)**:
   - **Válcový plášť** (`z = 378 → 430 cm`, ~64 % vyčnívající výšky) má jemný slévárenský úkos (~1,3° dovnitř: `r = 81,8 → 80,7 cm`),
     na něj plynule navazuje **elipsoidní kopule** (`z = 430 → 468 cm`, výška ~36 % vyčnívající výšky) bez vyčnívajícího čepu na vrcholu.
   - **Průzory a střílny jsou ZAPUŠTĚNÉ dovnitř stěny zvonu** (šířka ~16–17°, výška ~15–20 cm ve výšce `z ≈ 400–420 cm`,
     hloubka zapuštění ~11–15 cm; na `Z LK` 4 střílny po 60° v azimutech `19°, 79°, 139°, 319°`, žádná nemíří do zadního nálitku).
   - **Žádné velké ven vyčnívající hranaté „stříšky“** nad průzory — vnější obrys zvonu nad betonem nikde nepřesahuje `rOuter`.

Regresi hlídá `node tools/qa-ts28-stl.mjs` (rozměry, výšky, střílny, zvony vč. zapuštěného profilu bez výstupků a betonových nálitků, krakorce, příkopy, osádka, vodotěsnost).
