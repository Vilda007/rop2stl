---
object_type: R410-chladici-drazka
full_name: "Chladicí drážka pod sklápěcí stolek na výměnu hlavně (LO vz. 37)"
family: "ŘOP - Lehké opevnění vz. 37 (stavební detail)"
orientation: "univerzální (umístění dle typu objektu A, B1, B2, D1, D2, E)"
axis_angle_deg: 0
floor_variant: "zapuštěná v základové desce a 2 cm podlahovém potěru"
units_plan: cm
units_openscad: mm
svg_file: R410-chladici-drazka.svg
scad_file: R410-chladici-drazka.scad
sources:
  - "Archivní výkres MNO H. št. ŘOP. II. b., značka R, číslo 410, datum 29. I. 1938 (ŘOPÍKY - Chladicí drážka, M 1:5 / 1:100, Kopie čís. 13, Tajné! Evidenční čís. 18, VAMO)"
---

# Chladicí drážka (výkres R 410, LO vz. 37)

## 1. Vazba na vektorový výkres a 3D CAD model

- **Vektorový technický výkres:** `R410-chladici-drazka.svg` (ISO A3 na šířku, `viewBox="0 0 1680 1188"`, vrstvy `#section-I-I`, `#section-longitudinal`, `#plan`, `#staking-out`, `#title-block`, měřítko detailu `data-scale-px-per-cm="6.8"`).
- **Parametrický 3D model:** `R410-chladici-drazka.scad` (OpenSCAD v `mm`, měřítko `1:1`, sdílené 2D polygony profilu, volitelný řez `I-I'` přepínačem `include_cutaway_I = true`).
- **Zdrojový archivní podklad:** Typový výkres `R 410` (29. I. 1938), příloha k č.j. H. št. ŘOP 1938 (navazující na přílohu č. 34 z r. 1936).

## 2. Definice souřadnicového systému

Souřadnicový systém je totožný pro SVG, OpenSCAD (`mm = cm * 10`) i JSON geometrii níže:

- **`X = 0`:** Příčná osa symetrie chladicí drážky (`osa žlábku`).
  - `+X` doprava (směrem k mělkému konci žlábku a ke sklápěcímu uchu prkna).
  - `-X` doleva (směrem k hluboké vybírací jímce).
- **`Y = 0`:** Vnitřní líc dřevěného `šalování` přilehlé obvodové stěny objektu.
  - `+Y` kolmo od stěny do střelecké místnosti (prostor podlahy a žlábku).
  - `-Y` směrem do konstrukce obvodové stěny (`šalování` a železobeton).
- **`Z = 0`:** Úroveň čisté vnitřní podlahy (`podlaha`).
  - `+Z` nahoru (obvodová stěna a šalování).
  - `-Z` dolů do podlahového potěru a základové desky.

## 3. Tabulka hlavních rozměrů a ověření kót

| Parametr / Prvek | Hodnota (cm) | Hodnota (mm) | Ověření a poznámka |
|---|---:|---:|---|
| Světlá délka chladicí drážky | 85,0 | 850 | Ověřeno: `42,5 + 42,5 = 85,0 cm` (Půdorys + Podélný řez) |
| Světlá šířka chladicí drážky | 15,0 | 150 | Ověřeno (Řez I–I' + Půdorys) |
| Šířka obvodové polodrážky pro prkno | 2,0 | 20 | Ověřeno na všech 4 stranách (Půdorys) |
| Celková délka polodrážky / krycího prkna | 89,0 | 890 | Ověřeno: `2 + 42,5 + 42,5 + 2 = 89,0 cm` |
| Celková šířka polodrážky / krycího prkna | 19,0 | 190 | Ověřeno: `2 + 15 + 2 = 19,0 cm` |
| Tloušťka podlahového potěru (`2 cm sil. potěr`) | 2,0 | 20 | Ověřeno (Řez I–I') |
| Tloušťka krycího prkna (`3/4" sil. prkno`) | 1,9 | 19 | Ověřeno (`3/4"` = 19,05 mm; lícuje v 2 cm polodrážce s `Z = 0`) |
| Odstup od vnitřního líce šalování k okraji polodrážky | 8,0 | 80 | Ověřeno (Půdorys) |
| Odstup od vnitřního líce šalování k vnitřní stěně žlábku | 10,0 | 100 | Ověřeno: `8 + 2 = 10,0 cm` (přímý soulad Půdorysu a Řezu I–I') |
| Tloušťka vnitřního dřevěného šalování | ~3,5 | ~35 | Střední čitelnost (drobná číslice pod `šalování` v Půdorysu; std. 3–3,5 cm) |
| Tloušťka vodotěsné cementové pálené omítky | 1,0 | 10 | Ověřeno (`1 cm sil. cem. pálená omítka s nepropust. přísadou`) |
| Hrubý betonový výřez (délka × šířka) | 87,0 × 17,0 | 870 × 170 | Dopočteno: `(85 + 2×1) × (15 + 2×1) cm` |
| Hloubka mělkého konce pod prknem (v `X = +42,5`) | 10,0 | 100 | Ověřeno (`10 cm + spád` v Řezu I–I', uzavření v Podélném řezu) |
| Spád hlavního dna žlábku (doleva k jímce) | 1,0 | 10 | Ověřeno (`1 cm spádu`, délka 60 cm → sklon `1,67 %` / `0,955°`) |
| Hloubka konce spádované části pod prknem (v `X = -17,5`) | 11,0 | 110 | Ověřeno: `10 + 1 = 11,0 cm` |
| Výška stupně do hluboké jímky | 5,0 | 50 | Ověřeno (Podélný řez; 45° náběh → vodorovný průmět `5,0 cm`) |
| Hloubka hluboké jímky pod prknem (`X ∈ [-42,5; -22,5]`) | 16,0 | 160 | Ověřeno: `10 + 1 + 5 = 16,0 cm` (uzavření řetězce bez chyby) |
| Délka rovného dna hluboké jímky | 20,0 | 200 | Ověřeno (Podélný řez) |
| Délka spádované části dna | 60,0 | 600 | Dopočteno z uzavření: `85 - 20 - 5 = 60,0 cm` |
| Hloubka čistého dna v řezu `I–I'` (`X = 0`) pod prknem | 10,71 | 107,1 | Dopočteno lineární interpolací spádu (`Z = -12,71 cm`) |
| Celková hloubka dna jímky od čisté podlahy (`Z = 0`) | 18,0 | 180 | Dopočteno: `2 + 16 = 18,0 cm` (hrubý beton `Z = -19,0 cm`) |

## 4. Konstrukční skladba, vrstvy a výškové úrovně

1. **Výškové úrovně (`Z`):**
   - `Z = 0,0 cm`: Čistá podlaha (`podlaha`) a horní líc dřevěného krycího prkna (`3/4" sil. prkno`).
   - `Z = -1,9 cm`: Spodní líc krycího prkna (osazeno v polodrážce v `2 cm` potěru).
   - `Z = -2,0 cm`: Spodní líc podlahového potěru (`2 cm sil. potěr`) a horní líc železobetonové základové desky.
   - `Z = -12,0 cm`: Čisté dno mělkého konce žlábku (`X = +42,5 cm`).
   - `Z = -12,71 cm`: Čisté dno v rovině řezu `I–I'` (`X = 0,0 cm`).
   - `Z = -13,0 cm`: Čisté dno na levém konci spádované části (`X = -17,5 cm`).
   - `Z = -18,0 cm`: Čisté dno hluboké vybírací jímky (`X ∈ [-42,5; -22,5] cm`).
   - `Z = -19,0 cm`: Dno hrubého betonového výřezu pod 1 cm vodotěsnou omítkou v prostoru jímky.
2. **Hydroizolace a povrchová úprava:**
   - Celý vnitřní obvod a dno žlábku pod úrovní polodrážky jsou opatřeny vrstvou `1 cm sil. cem. pálená omítka s nepropust. přísadou`.
3. **Zakrytí a obsluha:**
   - Žlábek je v rovině podlahy zakryt vyjímatelným prknem tl. `3/4"` (`~19 mm`) o rozměrech `89 × 19 cm` (s montážní vůlí), uloženým na `2 cm` široké polodrážce v potěru.
   - Pro vyjímání prkna je v pravé části zapuštěno kovové `sklápěcí ucho`.
4. **Zásah do výztuže základové desky (předpis z výkresu):**
   - > „Pruty základové desky se přeruší, neb sehnou.“

## 5. Umístění chladicích drážek v objektech LO vz. 37 (M 1:100)

Dle technického předpisu na výkresu R 410:
> „Chladicí drážka provede se u všech nově budovaných objektů pod každým skláp. stolkem na výměnu hlavně.“

Vzájemná poloha `osy žlábku` a `osy stolku` není pevně fixní (na Půdorysu poznámka `osa žlábku /mění se/`), neboť se přizpůsobuje geometrii rohu střelecké místnosti. Přehled dle schémat `1:100`:

| Typ objektu LO vz. 37 | Počet drážek | Poloha v objektu | Orientační kóta na 1:100 |
|---|---:|---|---|
| **A** | 2 | Pod skl. stolky u levé i pravé boční střílny | `~70 cm` |
| **B1** | 2 | Pod skl. stolky u pravé boční a levé čelní střílny | `~70 cm` |
| **B2** | 2 | Zrcadlově k B1 (levá boční + pravá čelní střílna) | `~70 cm` |
| **D1** | 1 | Pod skl. stolkem u pravé boční střílny (u čelní stěny) | `~70 cm` |
| **D2** | 1 | Pod skl. stolkem u levé boční střílny (u čelní stěny) | `~70 cm` |
| **E** | 1 | Pod skl. stolkem u pravé vnitřní boční stěny | neokótováno |

## 6. Strojově čitelná geometrie polygonů (JSON, cm, CCW)

```json
{
  "plan_groove_clear_xy": {
    "plane": "X-Y",
    "units": "cm",
    "orientation": "CCW",
    "area_cm2": 1275.0,
    "vertices": [
      [
        -42.5,
        10.0
      ],
      [
        42.5,
        10.0
      ],
      [
        42.5,
        25.0
      ],
      [
        -42.5,
        25.0
      ]
    ]
  },
  "plan_sump_flat_xy": {
    "plane": "X-Y",
    "units": "cm",
    "orientation": "CCW",
    "area_cm2": 300.0,
    "vertices": [
      [
        -42.5,
        10.0
      ],
      [
        -22.5,
        10.0
      ],
      [
        -22.5,
        25.0
      ],
      [
        -42.5,
        25.0
      ]
    ]
  },
  "plan_bevel_45_xy": {
    "plane": "X-Y",
    "units": "cm",
    "orientation": "CCW",
    "area_cm2": 75.0,
    "vertices": [
      [
        -22.5,
        10.0
      ],
      [
        -17.5,
        10.0
      ],
      [
        -17.5,
        25.0
      ],
      [
        -22.5,
        25.0
      ]
    ]
  },
  "plan_sloped_channel_xy": {
    "plane": "X-Y",
    "units": "cm",
    "orientation": "CCW",
    "area_cm2": 900.0,
    "vertices": [
      [
        -17.5,
        10.0
      ],
      [
        42.5,
        10.0
      ],
      [
        42.5,
        25.0
      ],
      [
        -17.5,
        25.0
      ]
    ]
  },
  "plan_rough_concrete_cutout_xy": {
    "plane": "X-Y",
    "units": "cm",
    "orientation": "CCW",
    "area_cm2": 1479.0,
    "vertices": [
      [
        -43.5,
        9.0
      ],
      [
        43.5,
        9.0
      ],
      [
        43.5,
        26.0
      ],
      [
        -43.5,
        26.0
      ]
    ]
  },
  "plan_rabbet_cover_xy": {
    "plane": "X-Y",
    "units": "cm",
    "orientation": "CCW",
    "area_cm2": 1691.0,
    "vertices": [
      [
        -44.5,
        8.0
      ],
      [
        44.5,
        8.0
      ],
      [
        44.5,
        27.0
      ],
      [
        -44.5,
        27.0
      ]
    ]
  },
  "plan_shuttering_xy": {
    "plane": "X-Y",
    "units": "cm",
    "orientation": "CCW",
    "area_cm2": 406.0,
    "vertices": [
      [
        -58.0,
        -3.5
      ],
      [
        58.0,
        -3.5
      ],
      [
        58.0,
        0.0
      ],
      [
        -58.0,
        0.0
      ]
    ]
  },
  "plan_concrete_wall_xy": {
    "plane": "X-Y",
    "units": "cm",
    "orientation": "CCW",
    "area_cm2": 3480.0,
    "vertices": [
      [
        -58.0,
        -33.5
      ],
      [
        58.0,
        -33.5
      ],
      [
        58.0,
        -3.5
      ],
      [
        -58.0,
        -3.5
      ]
    ]
  },
  "section_long_groove_clear_xz": {
    "plane": "X-Z",
    "units": "cm",
    "orientation": "CCW",
    "area_cm2": 1017.5,
    "vertices": [
      [
        -42.5,
        -18.0
      ],
      [
        -22.5,
        -18.0
      ],
      [
        -17.5,
        -13.0
      ],
      [
        42.5,
        -12.0
      ],
      [
        42.5,
        -2.0
      ],
      [
        -42.5,
        -2.0
      ]
    ]
  },
  "section_long_rough_cutout_xz": {
    "plane": "X-Z",
    "units": "cm",
    "orientation": "CCW",
    "area_cm2": 1132.554,
    "vertices": [
      [
        -43.5,
        -19.0
      ],
      [
        -22.086,
        -19.0
      ],
      [
        -17.079,
        -13.993
      ],
      [
        43.5,
        -12.983
      ],
      [
        43.5,
        -2.0
      ],
      [
        -43.5,
        -2.0
      ]
    ]
  },
  "section_long_cover_plank_xz": {
    "plane": "X-Z",
    "units": "cm",
    "orientation": "CCW",
    "area_cm2": 169.1,
    "vertices": [
      [
        -44.5,
        -1.9
      ],
      [
        44.5,
        -1.9
      ],
      [
        44.5,
        0.0
      ],
      [
        -44.5,
        0.0
      ]
    ]
  },
  "section_I_groove_clear_yz": {
    "plane": "Y-Z",
    "units": "cm",
    "orientation": "CCW",
    "area_cm2": 160.62,
    "vertices": [
      [
        10.0,
        -12.708
      ],
      [
        25.0,
        -12.708
      ],
      [
        25.0,
        -2.0
      ],
      [
        10.0,
        -2.0
      ]
    ]
  },
  "section_I_rough_cutout_yz": {
    "plane": "Y-Z",
    "units": "cm",
    "orientation": "CCW",
    "area_cm2": 199.036,
    "vertices": [
      [
        9.0,
        -13.708
      ],
      [
        26.0,
        -13.708
      ],
      [
        26.0,
        -2.0
      ],
      [
        9.0,
        -2.0
      ]
    ]
  },
  "section_I_cover_plank_yz": {
    "plane": "Y-Z",
    "units": "cm",
    "orientation": "CCW",
    "area_cm2": 36.1,
    "vertices": [
      [
        8.0,
        -1.9
      ],
      [
        27.0,
        -1.9
      ],
      [
        27.0,
        0.0
      ],
      [
        8.0,
        0.0
      ]
    ]
  }
}
```

## 7. Transparence zdrojů a audit čitelnosti kót

- **Celková čitelnost skenu (detail 1:5):** **Vysoká** — všechny hlavní rozměry chladicí drážky (`85`, `42,5`, `15`, `2`, `8`, `10`, `16`, `5`, `1`, `20`, `10 + spád`, `2 cm potěr`, `3/4" prkno`, `1 cm omítka`) jsou zřetelně čitelné a jejich řetězce se matematicky uzavírají s nulovou odchylkou.
- **Ověřeno 100 % přímo ze skenu:**
  - Světlý půdorys žlábku `85 × 15 cm` (`42,5 + 42,5 cm`), obvodová polodrážka `2 cm` (`89 × 19 cm`).
  - Odstup od šalování `8 cm` k polodrážce / `10 cm` k vnitřní stěně žlábku.
  - Podélný profil dna: jímka `20 cm` v hloubce `16 cm` pod prknem, stupeň `5 cm`, spád `1 cm` v hlavní části, mělký konec `10 cm` pod prknem.
  - Skladba: `2 cm sil. potěr`, `3/4" sil. prkno`, `1 cm sil. cem. pálená omítka s nepropust. přísadou`, `sklápěcí ucho`.
  - Doslovné znění obou technických poznámek a identifikace razítka (`R 410`, `29. I. 1938`, `Kopie čís. 13`, `Evid. čís. 18`).
- **Dopočteno z uzavření kót a geometrie:**
  - Vodorovný průmět 45° přechodu jímky `5,0 cm` a délka spádované části dna `60,0 cm` (`85 - 20 - 5`), sklon `1,67 %`.
  - Přesné kolmé odsazení `1,0 cm` omítky na 45° šikmině a spádovaném dně v JSON a OpenSCAD.
  - Hloubka dna v řezu `I–I'` (`X = 0`): `10,71 cm` pod prknem (`Z = -12,71 cm`).
- **Střední / nízká čitelnost nebo neokótováno (transparentně zjednodušeno):**
  - **Tloušťka `šalování`:** Drobná svislá číslice na dolním okraji Půdorysu (částečně pod vodoznakem VAMO) odpovídá `3,5 cm` (standardní prkna 3–3,5 cm); použito `3,5 cm`.
  - **Přesné rozměry `žel. skláp. stolku` a poloha `sklápěcího ucha`:** Na výkresu R 410 nejsou okótovány (pouze schematicky zakresleny). V SVG i OpenSCAD jsou modelovány orientačně a jasně označeny jako schematické.
  - **Orientační kóty na přehledu `1:100`:** Velmi drobné číslice (částečně přes vodoznak) u typů A, B1, B2, D1, D2 udávají orientační polohu cca `~70 cm`; v SVG jsou vykresleny jako schematické umístění, nikoli jako vytyčovací výkresy celých objektů.
  - **Číslo jednací v pravém horním rohu a plocha snímku v razítku:** Částečně hůře čitelné rozlišením skenu; neovlivňují geometrii detailu.
