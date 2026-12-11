# LO vz. 37 typ D (D1/D2) — podklady (ropiky.net + archiv VHA)

Zdroj článku: [ropiky.net „Objekt vz.37 D"](https://www.ropiky.net/clanky_item.php?id=1083678752)
(Tomáš Kamenský, vlożeno 4.5.2004). Text poslal Vilda 11.12.2026 s poznámkou **„Objekt vz.37 D máme špatně“** → podnět k opravě geometrie v `web/js/engines/lo37-d.js`.

## Text článku (vylučený)

> Typ D je v podstatě polovina dvoustřílnového objektu A. Používán byl pro boční palbu jednoho kulometu, ale v mnoha případech byl navržen pro palbu kosou, nebo i čelní. Velice často se vyskytoval ve dvojicích, například pokud linii křížil násep silnice nebo železnice, případně tam, kde nemohl být postaven klasický objekt typu A - například pro velký sklon terénu a podobně.
> Posádka byla tvořena čtyřmi muži a v kalkulacích bylo na výstavbu tohoto typu počítáno s částkou přibližně 30 000,- Kč bez vnitřního vybavení, zbraní a střeliva.
> Stejně jako u objektů B a C byl tento objekt budován ve dvou vzájemně zrcadlově obrácených variantách. Typ D1 měl střílnu vpravo a typ D2 vlevo (při pohledu od týlu k nepříteli).

## Obrázky z článku

| Soubor | Rozměry | Obsah (view_image) |
|---|---|---|
| `imgy/tyd-0*.png` (5) | 286×222 / 436×295 | miniatury z článku (2× půdorys D1/D2 + 2× varianta s násepením + řez) |
| `imgy/img-1083743162.png` | 640×480 | půdorys **D1** (full-size z článku) — měřítko 0–5 m (256 px; **51,2 px/m**), střílna u označena 60° |
| `imgy/img-1083743178.png` | 640×480 | půdorys **D2** (zrcadlo D1) |
| `imgy/img-1083743195.png` | 640×480 | půdorys D1 — varianta (jiné znázornění opláštění/násepu) |
| `imgy/img-1083743213.png` | 640×480 | půdorys D2 — varianta (výměna opláštění/násepu) |
| `imgy/screenshot-ropiky-1083678752.html` + `rozbor-clanku-1083678752.txt` | — | HTML článku + vyvedený text |

## Kalibrované měření plánu D1 (img-1083743162, 51,2 px/m)

- Vnitřní zázna: ~**3,24 m** (šířka, prav.-lev.) × ~**2,70 m** (hloubka, čelo-týl) [≈].
- Střílna s **60°** arci (úhlevozní fanán na plánu), umístěná v **lomně/šikmo** úseku přední stěny (NIE v plné rovné čelné stěně) [≈ — 3× nezávislé čtení].
- Vchod: **šachta se schodištěm** a granátový skluz v zadní části; přední stěna kolem střílny **lomná** (kousky).
- Zrcadelní D2 potvrzen (střílna vlevo) [≈].

## Archivní plány VHA (fond ŘOP NAD 960, karton 587, poř. 3) [VUA]

- Jednotka: `879343f4-60b5-49e9-b420-0cb5871d9a66` — *Plány D1 - půdorys, řezy, armaturní řez, armovací plán, zastávka, ohnutá železa, legenda*; 23 listů (0833–0851, a–d kopie), `data/vua/587/587-03-…/` (PDF necommitují se — .gitignore).
- Řez H-II' (0834): měřítko 1:25; kóty čít. [≈] 112 / 202 (vní. u sekci) + šachty.
- Architektura (0833a–d, kopie čis. 33/61/30): půdorys 1:25 + detail šalování (1:5) + skořepiny (1:10) + alternativa; kóty čít. [≈]: **600 celková délka objektu** / **440 spodní části** / 120 / 180 / 140 / 150–100–80–60–40–20–10 (rozpis detailů) — **[≈] nespolehlivé, vždy brát vztah k celku jako: celková délka ~6,00 m, spodní (vní.) část ~4,40 m?!** — k ověření proti půdorysu ve vyšší rozlišovací schopnosti.
- Řezy (0833d / list A17): 1:25; 1:3 spád; **250 celková výška [≈]**; 440 délka spodní; 80/100/65/…

## Srovnání s aktuálním modelem (lo37-d.js)

Aktuální D1 (díl „Denkschrift lo37-typ-c-d.jpg“):

| Vlastnost | Model | Plán/článek | Rozdíl |
|---|---|---|---|
| Střílna | v **rovné čelné stěně** (x = +0,35, palebná osa čelně +Y) | **v šikmém/horním líci** (ucho — „boční palba“ čl. text; 3× čtení plánů) | **ŠPATNÝ LÍC** |
| Šikmá stěna (bevel) | **vlevo** před čelem (krytí) | u střílny — **vpravo** (ucho = pravé křídlo se střílnou; armovací plán A.14) | **ŠPATNÁ STRANA** |
| D2 | zrcadlo D1 ✓ | zrcadlo D1 ✓ | OK (po opravě D1) |
| vnitřní rozměry | wInt 3,15 × dInt 2,75 [DENK] | ~3,24 × ~2,70 [≈ měření] | v rámci tolerance |
| vchod/schod/skluz | vestibul v týlu ✓, skluz ✓ | šachta + schod + skluz v týlu | shodné |

Zapsáno 11.12.2026, Klepeto. (Kóty z archivních listů [≈] — vždy čtení modelem, požadovaná kalibrace dle PRAVIDLA-GEOMETRIE-OBJEKTU.md!)

## Přímé srovnání (rasterizovaný náš SVG render vs. plán, view_image 21:0x)

| | A = náš výkres | B = původní plán |
|---|---|---|
| Střílna | v **čelní rovné stěně**, palba **vpřed** (5 rohů obrysu, jeden šikmý vlevo; žádné ucho) | v **pravé boční stěně**, palba **vpravo** (sektor 60°), výrazné **ucho** (výstupek) vpravo, které tvoří vnější stěnu střílny |
| Vchod/schod | dolní střed (týl) | dolní LEVÉ (týl) |
| Granátový skluz | (v renderu schrafovaný obrysem) | dolní PRVÉ, u šikmé stěny vchodu |
| Stolek | — | vpravo, přímo před střílnou |
| Poměry | 4,75 × 3,85 (1,23:1) | ~4,5–5 × ~3 (1,5:1) [≈] |

**Závěr (grounding):** Střílna D1 musí být **boční (pravá), osa +90°** dle čl. textu („boční palba jednoho kulometu"), A-180 konvence (dvě „boční střílny R245“ s osami v ose ±X, yAxis −1,75) a plánu B. Aktuální model D1 má střílnu **čelní** = **CHYBNĚ**. D2 = zrcadlo (osa −90°).

Evidence: `imgy/nase-d1-plan-render.png` (rasterizace `renderLO37DPlanSVG`, N-provedení, interiér) vs. `imgy/img-1083743162.png`.
