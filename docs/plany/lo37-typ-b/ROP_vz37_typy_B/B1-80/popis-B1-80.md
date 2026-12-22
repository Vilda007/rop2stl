---
object_type: "B1-80"
full_name: "LO vz. 37 - B1 rovný - 80"
family: "B"
orientation: "B1 (pravostranná boční / levá čelní)"
axis_angle_deg: 80
floor_variant: "rovny (0 cm)"
units_plan: "cm"
units_openscad: "mm"
svg_file: "B1-80.svg"
scad_file: "B1-80.scad"
sources: "Sken 3 (Příloha č. 20 - periskopy a posun pravé střílny +5 cm), Sken 5 (Přehled B 1:100, zrcadlová orientace k B-80)"
---

# Technická specifikace objektu LO vz. 37 — B1 rovný - 80 (`B1-80`)

## 1. Vazba na výkresovou a 3D dokumentaci
* **Vektorový technický výkres:** `B1-80.svg` (ISO A3, vrstvy `<g id="plan">`, `<g id="section-I-I">`, `<g id="section-II-II">`, `<g id="staking-out">`, `<g id="title-block">`; měřítko v `<g>` = `1 px = 1 cm`).
* **Parametrický 3D model:** `B1-80.scad` (OpenSCAD v měřítku `1:1` v mm; klíčové přepínače: `scale_factor`, `include_roof`, `include_leveling_concrete`, `include_firing_sectors`, `include_cutaway_I`).
* **Zdrojové archivní skeny:** Sken 3 (Příloha č. 20 - periskopy a posun pravé střílny +5 cm), Sken 5 (Přehled B 1:100, zrcadlová orientace k B-80).

---

## 2. Jednotný souřadnicový systém (pro AI agenty, SVG i OpenSCAD)
Všechny souřadnice v této dokumentaci jsou v **centimetrech (`cm`)** dle původních plánů ŘOP z roku 1937. V souboru `B1-80.scad` jsou přepočteny do **milimetrů (`mm = cm × 10`)**.

* **`X = 0`:** Podélná osa vchodové chodbičky (`X ∈ [-32,5; +32,5] cm`).
* **`Y = 0`:** Vnější týlový líc zadní (vchodové) stěny; **`+Y`** míří **vpřed k nepříteli (čelo)**.
* **`Z = 0`:** Úroveň čisté vnitřní podlahy hlavní (čelní) střelecké místnosti; **`+Z`** míří **nahoru**.
* **Orientace objektu:** pravostranná boční střílna (ochranné ucho vpravo `+X`), levá čelní střílna (`-X`).
* **Výškové uspořádání:** rovný (jedna výšková úroveň podlahy `Z = 0 cm`).

---

## 3. Hlavní rozměry konstrukce

| Parametr | Hodnota (cm) | Hodnota (mm) | Ověření / poznámka |
| :--- | :---: | :---: | :--- |
| Celková délka včetně ochranného ucha (`L_ear_total`) | **730** | 7300 | Ověřeno z půdorysu |
| Délka tělesa objektu (`L_body`) | **595** | 5950 | 80+200+50+65+50+150 (bez šikmé boční stěny) |
| Celková hloubka včetně ucha (`D_total`) | **325** | 3250 | 60 + 100 + 50 + 65 + 50 (rovné čelo) |
| Hloubka tělesa v ose čelní střílny (`D_body`) | **325** | 3250 | Ověřeno z řezu II–II' |
| Tloušťka čelní stěny (u čelní střílny) | **60** | 600 | Rozšiřuje se k uchu na 80 cm |
| Tloušťka ochranného ucha | **80** | 800 | Zakončení půlkruhem `r = 40 cm` |
| Tloušťka boční stěny (u čelní místnosti) | **80** | 800 | Shodně i zadní šikmá stěna čelní místnosti |
| Tloušťka boční stěny (u boční střílny) | **60** | 600 | Kolmá k boční palebné ose |
| Tloušťka týlové stěny a stěn vchodu | **50** | 500 | Vnější rohy zaobleny `r = 40 cm` |
| Tloušťka krycí příčky proti vchodu | **50** | 500 | Obsahuje `R 244` a `R 241A` |
| Světlá výška místnosti (`H_interior`) | **200** | 2000 | Řez I–I' i II–II' |
| Tloušťka stropní desky (`H_roof`) | **60** | 600 | Horní zkosení hran `40 × 40 cm` |
| Tloušťka základové desky (`H_base`) | **30** | 300 | + vyrovnávací beton `6 cm` |
| Celková výška železobetonu (`H_total`) | **290** | 2900 | 30 + 200 + 60 cm |
| Zastavěná půdorysná plocha | **20.42 m²** | — | Vypočteno z polygonu `outer_poly` |
| Čistá vnitřní podlahová plocha | **8.93 m²** | — | Střelecká místnost + zádveří |

---

## 4. Vnitřní dispozice, vchod a stěny

* **Čelní střelecká místnost:** šířka `200 cm` (osa čelní střílny přesně uprostřed, `100 cm` od vnitřní boční stěny), svislá vnitřní boční stěna `120 cm`, zadní šikmá vnitřní stěna `~180 cm` (tloušťka `80 cm`), vodorovný týlový úsek od vchodu `100 cm` (včetně `50 cm` stěny vchodu).
* **Boční střelecká místnost:** šířka `150 cm`. Boční stěna pootočena o `10°` vpřed (sevření palebných os `80°`), čelní stěna vně rovná (`Y = 325 cm`), zadní vodorovný úsek pod boční místností `75 cm`, vnitřní délka boční stěny `100 cm` nad osou a `50 cm` pod osou.
* **Propojovací průchod před příčkou:** hloubka `100 cm` (`Y ∈ [165; 265] cm`).
* **Vchodová chodbička a zádveří (detail ze Skenu 9):**
  * Světlá šířka chodbičky: **`65 cm`** (`X ∈ [-32,5; +32,5] cm`).
  * Hloubka zádveří za vchodovou stěnou: **`65 cm`** (`Y ∈ [50; 115] cm`).
  * Vchodové schody: vnější odskok `12 cm`, dva stupně po `25 cm` hloubky.
  * Vnější pancéřové/mřížové dveře **`R 238`**: světlý otvor **`60 × 120 cm`**.
  * Vnitřní plynotěsné dřevěné dveře **`R 239`**: světlý otvor **`60 × 150 cm`** ve stěně tl. `50 cm` (`12 + 38 cm`, ostění `2 + 23 + 25 cm`, odskok `6 cm`).
  * Odpadní roura ze zádveří: **`Ø 50 mm`**, vyvedena přímo pod prahem vchodu v týlové stěně.

---

## 5. Vytyčovací náčrt, palebné osy a výzbroj

| Prvek / parametr | Hodnota | Souřadnice `(X, Y, Z)` v cm | Poznámka |
| :--- | :---: | :---: | :--- |
| Úhel mezi palebnými osami (`α`) | **`80°`** | průsečík `(-182.5, 92.3)` | Ověřeno z Přílohy č. 5 |
| Rozteč palebných čepů (ΔX) | **`435 cm`** | — | Konstantní pro B-80, B-90 i B-100 |
| Čep čelní střílny (`R 245`) | osa `90°` (`+Y`) | `(-182.5, 285.0, 130.0)` | `40 cm` od čelního líce `Y = 325 cm` |
| Čep boční střílny (`R 245`) | osa `10°` | `(252.5, 169.0, 130.0)` | `156 cm` od čelní linie `Y = 325 cm` |
| Výškový rozdíl os v půdorysu (ΔY) | **`116 cm`** | — | Vzdálenost průsečíku od čelního čepu: `192.5 cm` |
| Palebný vějíř každé střílny | **`60°`** | `±30°` od osy | Oba kulomety shodně `60°` |
| Periskop `R 246` (u boční střílny) | trubka `Ø 12 cm` | `(185.0, 235.0, strop)` | 35 cm od boční vnitřní stěny × 30 cm od čelní vnitřní stěny (pravá strana) |
| Periskop `R 246` (čelní/střední) | trubka `Ø 12 cm` | `(-100.0, 215.0, strop)` | Dle polírních plánů PO 11 |
| Vchodová střílna `R 244` | v krycí příčce | `(0.0, 140.0, 130.0)` | Kryje vchodový prostor `R 238` |
| Ventilátor / nasávání `R 241A` | `52,5 × 40 cm` | v příčce vedle `R 244` | Rozteče `27,5 + 12,5 + 12,5 cm` (Sken 9) |
| Granátový skluz (`Detail 1:10`) | průřez `15 × 15 cm` | `(130.0, 25.0)` | Sklon `~45°`, vnější ústí `50 cm` za stěnou |

* **Poznámka k posunu osy pravé střílny (Příloha č. 20):** Dle Přílohy č. 20 (č.j. 17.700/taj. hl. št. ŘOP 1937): u typu B1-80 je osa pravé střílny posunuta o 5 cm doprava.
* **Ponechané šalování (Detail 1:2 / 1:5):** Prkna tl. **`33 mm`**, kotvy drát `Ø 5 mm`, délka cca `40 cm`, rozteč cca `80 cm`.
* **Alternativa pro vysokou spodní vodu (Detail skořápky 1:10, Sken 2 & 10):** Odpadá vyústění odvodnění předsíně a vyrovnávací beton `6 cm`; přistupuje skořápka tl. `8 cm`, lepenková izolace do výšky terénu, hrubý cementový potěr `2 cm` a vnitřní jímka `15 × 15 cm`, hloubka `10 cm` (v místnosti jímka `25 × 25 cm`, hl. `15 cm`).

---

## 6. Strojově čitelná geometrie polygonů (pro AI agenta, jednotky: `cm`, CCW)

### Vnější hrubý obrys před zaoblením (`outer_raw`, rohy a ucho zaobleny `r = 40 cm`)
```json
[[-203.07, -0.0], [174.85, -0.0], [304.83, 102.58], [279.72, 245.0], [367.5, 245.0], [367.5, 325.0], [-362.5, 325.0], [-362.5, 100.97]]
```

### Vnitřní obrys střelecké místnosti (`inner_hall`)
```json
[[-132.5, 50.0], [-82.5, 50.0], [-82.5, 165.0], [82.5, 165.0], [82.5, 50.0], [157.5, 50.0], [241.49, 116.29], [215.26, 265.0], [-282.5, 265.0], [-282.5, 145.0]]
```

### Zádveří, dveře a příčka
```json
{
  "vestibule": [
    [
      -32.5,
      0.0
    ],
    [
      32.5,
      0.0
    ],
    [
      32.5,
      115.0
    ],
    [
      -32.5,
      115.0
    ]
  ],
  "door_r239": [
    [
      -82.5,
      55.0
    ],
    [
      -32.5,
      55.0
    ],
    [
      -32.5,
      115.0
    ],
    [
      -82.5,
      115.0
    ]
  ],
  "r244_rect": [
    [
      -12.5,
      115.0
    ],
    [
      12.5,
      115.0
    ],
    [
      12.5,
      165.0
    ],
    [
      -12.5,
      165.0
    ]
  ],
  "r241a_rect": [
    [
      15.0,
      115.0
    ],
    [
      67.5,
      115.0
    ],
    [
      67.5,
      155.0
    ],
    [
      15.0,
      155.0
    ]
  ]
}
```

---

## 7. Transparence zdrojů a ověření kót
* **100 % přímo odečtené a trigonometricky ověřené kóty:** obvodové rozměry (`730`, `595`, `325`, `325`), tloušťky stěn (`80`, `60`, `50`, `30` cm), světlá výška (`200 cm`), výška osy střílen (`130 cm`), vytyčovací souřadnice (`435`, `40`, `156`, `116`, `192.5`), umístění periskopu (`35×30 cm`), rozměry vchodu (`R 238 60/120`, `R 239 60/150`, chodbička `65×65`, `R 241A 27,5+12,5+12,5`, odpad `Ø 50 mm`).
* **Geometricky dopočtené / zjednodušené detaily:** protiodrazové schůdkování a vnitřní ocelová armatura střílen `R 245` jsou v 3D modelu `B1-80.scad` reprezentovány přesným trychtýřem `60°` (drobné kóty armatur `Va/Vb` na skenech 1:25 jsou pod vodoznakem a nebyly uměle domýšleny).
