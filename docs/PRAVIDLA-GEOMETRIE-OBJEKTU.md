# Obecná pravidla pro geometrii a stavbu 3D modelů pevnostních objektů (ŘOP2STL)

> **Účel dokumentu:** Jednoznačná, deterministická metodika pro vyčítání archivních plánů, extrakci parametrů a stavbu vodotěsných 3D STL modelů a SVG výkresů objektů československého opevnění (primárně **LO vz. 37**, snadno přenositelná i na LO vz. 36 a TO). Pravidla jsou formulována algoritmicky tak, aby podle nich dokázal bezchybně generovat geometrii i méně zdatný LLM.

---

## 1. Neporušitelný souřadnicový systém a orientace

Všechny modely v projektu ŘOP2STL používají **pravotočivou soustavu v reálných metrech (1:1)** (přepočet do měřítka `1:S` provádí až exportér `mmPerM = 1000 / S`):

| Osa | Směr v reálu | Pevná nula (`0.00`) |
|---|---|---|
| **`+X`** | **Vpravo** (při pohledu z týlu směrem k nepříteli) | Osa vstupní chodbičky `R238` (střed objektu) |
| **`+Y`** | **Vpřed k nepříteli (čelo)** | Vnější líc rovného středu čelní stěny (`Y = 0`); celý týl má `Y < 0` |
| **`+Z`** | **Nahoru (výška)** | Spodní líc základové desky (`Z = 0`) |

### Jak NEOMYLNĚ určit orientaci na jakémkoli archivním plánu
1. **Strana `+Y` (nepřítel / čelo):** Je vždy tam, kde je nakreslena **kamenná předloha**, **zemní zához (násep)**, **silná čelní zeď bez střílen** (u typu A) a **ochranná uši**.
2. **Strana `-Y` (týl / vlastní):** Je vždy tam, kde je **vstupní chodbička `R238`**, **granátový skluz `C` s kamennou dlažbou**, **vchodová střílna `R241A`** a **zkosené zadní rohy**.
3. **Pravidlo pravé/levé strany:** Při pohledu na půdorys se čelem NAHOŘE (`+Y`) je levá místnost v `-X` (u rovných typů A obsahuje skluz `C`) a pravá místnost v `+X` (ústí do ní vnitřní pancéřové dveře `R239`).

---

## 2. Slovník pojmů ŘOP — nejčastější omyly LLM a jak se jim vyhnout

| Pojem na plánu | Skutečný význam | Častá chyba LLM (ZAKÁZÁNO!) |
|---|---|---|
| **`A-XXX`** (`A-120`..`A-220`) | **Úhel `XXX` ve stupních**, který svírají osy levé a pravé hlavní střílny `R245` **promítnuté do půdorysu** (měřeno přes stranu nepřítele `+Y`). `A-180` = osy v jedné přímce. | Nezaměňovat s délkou objektu ani s úhlem lomu čela bez otočení boků! |
| **`lomený`** (`ll` = lomený levý, `lp` = lomený pravý) | **Objekt do svahu s VÝŠKOVÝM zalomením!** Jedna střelecká místnost (včetně střílny `R245`, periskopu `R246`, podlahy a stropu) je posunuta o **`-1,00 m`** níže (`-100` vs `±0`), propojena **4 schody `25/25 cm`** v čelní chodbě. | **NIKDY nezaměňovat „lomený“ s půdorysným zahnutím čela!** `A160Z_ll` má v půdorysu stejný úhel `160°` jako rovný `A160Z` — liší se v *Řezu I–I'*! |
| **`N` / `Z`** (Normální / Zesílený) | Odolnost — mění **pouze tloušťky obvodových stěn, stropu a poloměry zaoblení**. Vnitřní bednění (`šalování`) místností zůstává u `N` i `Z` **totožné**. | Neměnit rozměry interiéru mezi `N` a `Z`! |
| **`693` vs `793`** (např. KST `A160Z`) | Na KST plánech jsou nad sebou často dvě kóty: rozteč **středů oblouků uší** (`693`) a **celková šířka přes vnější hrany uší** (`693 + 2×r50 = 793 cm`). | Vždy zkontrolovat, kam míří vynášecí čáry kóty (střed oblouku `r` vs tečna obrysu). |
| **`499,5` / `504,5`** (uvnitř půdorysu KST) | Vzdálenost mezi **uzly (otočnými čepy) levé a pravé střílny `R245`** (uvnitř boční stěny), NIKOLI šířka čela! | Nepoužívat vnitřní kótovací řetězce jako celkovou šířku objektu. |
| **`465 = 150+50+65+50+150`** (pod týlem KST) | Standardizovaný výkopový / rozměrový rastr týlového jádra, shodný napříč rodinou `A-120..A-220`. | Nepovažovat `4,65 m` za vnější šířku budovy. |
| **Čísla `150–164` na armaturních plánech VUA** | Pořadová čísla prutů výztuže / bednic, nikoli rozměry v cm. | Kóty půdorysu brát primárně z **polírních plánů 1:25 (`PO 11`, `PO 12`)** a z **Denkschrift OKH 1941**. |

---

## 3. Konstanty odolnosti a svislého řezu (LO vz. 37 typ A)

Dle originálního výkresu **KST `A140Z_rezy.pdf` (`PO 12`, 1937)** jsou svislé řezy `I–I'` a `II–II'` **zcela totožné pro všechny rovné varianty `A-120` až `A-220`**:

| Parametr | Symbol | Normální (`N`) | Zesílený (`Z`) | Pramen |
|---|---|---|---|---|
| Tloušťka čelní stěny | `tFront` | **`0,80 m`** | **`1,20 m`** | DENK / KST PO 11, 12 |
| Tloušťka boční (střílnové) stěny | `tSide` | **`0,60 m`** | **`0,80 m`** | KST A120N / A140Z |
| Tloušťka týlové stěny a zadních zkosení | `tRear` | **`0,50 m`** | **`0,80 m`** | DENK / KST A140Z |
| Tloušťka podlahové desky | `hFloor` | **`0,50 m`** | **`0,50 m`** | KST PO 12 |
| Světlá výška interiéru | `hInt` | **`2,00 m`** | **`2,00 m`** | KST PO 12 |
| Výška korpusu (spodek stropnice) | `hKorpus` | **`2,50 m`** | **`2,50 m`** | `hFloor + hInt` |
| Tloušťka stropní desky | `hRoof` | **`0,60 m`** | **`1,00 m`** | KST Pril-37-detaily-a |
| Celková výška objektu | `hTotal` | **`3,10 m`** | **`3,50 m`** | `hFloor + hInt + hRoof` |
| Poloměr zaoblení hrany stropu | `rRoof` | **`0,40 m`** | **`0,60 m`** | KST Pril-37-detaily-a |
| Poloměr zakončení ochranného ucha | `rEar` | **`0,40 m`** | **`0,50 m`** | KST A120N/Z, A160Z, A220N/Z |
| Poloměr zadních vnějších rohů | `rRearCorner` | **`0,40 m`** | **`0,60 m`** | KST PO 11 |
| Hloubka interiéru ve středu (`II–II'`) | `dInt` | **`2,15 m`** | **`2,15 m`** | `1,00 chodba + 0,50 příčka + 0,65 chodbička` |
| Celková středová hloubka (`II–II'`) | `dTotal` | **`3,45 m`** | **`4,15 m`** | `tFront + dInt + tRear` |
| Osa hlavní střílny nad podlahou | `zEmbrAxis` | **`hFloor + 1,30 m`** | **`hFloor + 1,30 m`** | KST PO 12 (`1,80 m` nad `Z=0`) |
| Vchod `R238` (šířka × výška, práh) | `doorOuter` | `0,65 × 1,56 m` (`+0,18 m`) | `0,65 × 1,56 m` (`+0,18 m`) | KST PO 11, 12 |
| Vnitřní dveře `R239` (šířka × výška, práh) | `doorInner` | `0,60 × 1,50 m` (`+0,14 m`) | `0,60 × 1,50 m` (`+0,14 m`) | KST PO 11, 12 |
| Zapuštěná obruba záhozu stropu | `curb` | lem `0,10 m`, sklon `1:3` (`0,30 m`), hloubka `0,10 m`, **vpředu otevřená** | totožná | KST Pril-37-detaily-a |

---

## 4. Pět univerzálních zákonů půdorysné geometrie (rodina A-120 až A-220)

Každý objekt rodiny `A-XXX` je jednoznačně určen **jedním úhlem `A` (`120°..220°`)** a 5 deterministickými zákony:

### Zákon 1 — Vektory os palby (`u`) a sklon `β`
Nechť $A \in [120^\circ, 220^\circ]$ je typové označení objektu. Sklon každé střílnové osy od bočního směru $\pm X$ je:
$$\beta = \frac{180^\circ - A}{2}$$
- **Pravá osa palby (jednotkový vektor ven):** $\vec{u}_R = (\cos\beta,\; \sin\beta)$
- **Levá osa palby (jednotkový vektor ven):** $\vec{u}_L = (-\cos\beta,\; \sin\beta)$
- Kladné $\beta > 0$ (`A-120`, `A-140`, `A-160`) = střílny míří **do stran a VPŘED k nepříteli (`+Y`)**.
- Nulové $\beta = 0$ (`A-180`) = střílny míří přesně **proti sobě (`±X`)**.
- Záporné $\beta < 0$ (`A-200`, `A-220`) = střílny míří **do stran a VZAD k týlu (`-Y`)**.

### Zákon 2 — Boční (střílnová) stěna je VŽDY kolmá na svou osu palby
Vnitřní i vnější líc boční stěny musí svírat se střílnovou osou přesně **$90^\circ$**:
- **Tečna pravé boční stěny směrem dozadu (od předního rohu k týlu):** $\vec{w}_R = (\sin\beta,\; -\cos\beta)$
- **Tečna levé boční stěny směrem dozadu:** $\vec{w}_L = (-\sin\beta,\; -\cos\beta)$
- **Vnější líc boční stěny** vznikne prostým posunem vnitřního líce o tloušťku `tSide` ve směru $\vec{u}$:
  $$P_{\text{vnější}} = P_{\text{vnitřní}} + t_{\text{Side}} \cdot \vec{u}$$
- **Střílna `R245`** se prořezává kolmo skrz tuto stěnu v ose $\vec{u}$ ve vzdálenosti `sEmbr ≈ 0,68–0,95 m` po stěně od vnitřního předního rohu (kvůli prostoru pro sklápěcí stolek a pohyb lafety vz. 37 v rozsahu `60°`).
- **ZÁKAZ „SHEARU“:** Pouhé zkosení čela bez otočení bočních stěn a os střílen (jak se stalo ve starší verzi) porušuje Zákon 2 a je vždy chybnou geometrií!

### Zákon 3 — Tři geometrické režimy čelní stěny a ochranných uší
Tvar čelní stěny a uší je důsledkem **pravidla volného palebného vějíře `60°` (`±30°` od osy $\vec{u}$)** — ochranné ucho kryje střílnu proti čelní palbě nepřítele, ale **nesmí zasahovat do předního okraje palebného vějíře ($\beta + 30^\circ$)**:

1. **Režim `ears_forward` (`A-120`, `A-140`, tj. $\beta \ge +20^\circ$):**
   - Vnitřní líc čelní stěny je **rovný vodorovný** (`y = -tFront`).
   - Střední část vnějšího líce čela je **rovná vodorovná** (`y = 0`).
   - Ochranná **uši se zalamují VPŘED (`+Y`) pod úhlem $+\beta$** — jejich osa je **rovnoběžná se střílnovou osou $\vec{u}$** (kolmá na boční stěnu!) a tloušťka ucha zůstává `tFront` (`0,80 m` N / `1,20 m` Z).
2. **Režim `straight` (`A-160`, `A-180`, tj. $0^\circ \le \beta \le +10^\circ$):**
   - Vnitřní i vnější líc celé čelní stěny je **rovný vodorovný** (`y = 0`, `y = -tFront`).
   - U `A-180` jsou uši rovné a dlouhé (`W = 8,70 / 9,50 m`); u `A-160` jsou uši **kratší** (`W = 7,40 / 7,93 m`), aby přední paprsek vějíře (`+40°`) prošel tečně kolem zaoblené špičky ucha, a zadní hrana ucha mírně stoupá pod úhlem `+10°` rovnoběžně s $\vec{u}$.
3. **Režim `wings_back` (`A-200`, `A-220`, tj. $\beta < 0^\circ$):**
   - Čelní stěna má **rovný střed** (`wCenterIn ≈ 2,30–2,50 m` uvnitř) a **obě čelní křídla včetně uší se zalamují VZAD (`-Y`) pod úhlem $-|\beta|$** (šípovitý tvar), opět **rovnoběžně se střílnovou osou $\vec{u}$** a kolmo na boční stěnu, se stálou tloušťkou `tFront`.

### Zákon 4 — Pravidlo čistého `60°` vějíře pro délku ucha
Z uzlu střílny (`0,20 m` uvnitř boční stěny od vnitřního líce) vychází přední hraniční paprsek palby pod úhlem $\alpha_{\text{fwd}} = \beta + 30^\circ$. Zaoblený konec ucha (poloměr `rEar`) musí ležet na nepřátelské straně tohoto paprsku (tečně s rezervou `0,02–0,18 m`). Jakmile je rezerva záporná, ucho je moc dlouhé a zbraň by si prostřelila vlastní beton!

### Zákon 5 — Invariantní týlové a vchodové jádro + zadní zkosení
- Středový blok vchodu (`x ∈ [-0,825, +0,825]`, vstupní chodbička `R238`, příčka `0,45 m` s asymetrickou střílnou `R241A` a nasáváním ventilátoru `R244`, U-výklenek se dvěma zídkami a vnitřní pancéřové dveře `R239`) je **totožný u všech variant `A-120..A-220`**.
- Zadní rohy vznikají spojením zadního konce boční stěny (`sSideLen` za předním rohem) s rovným zadním lícem (`x = ±xRearFlatIn, y = yRearIn`), posunutým ven o `tRear` se zaoblením `rRearCorner` (`0,40 N / 0,60 Z`).

---

## 5. Ověřená tabulka parametrů celé rodiny A-120 až A-220

| Varianta | Úhel `A` | Sklon `β` | Režim čela | Šířka `N` | Šířka `Z` | Hloubka střed `N / Z` | Vnitřní čelo / střed | `sEmbr` | Primární pramen |
|---|---|---|---|---|---|---|---|---|---|
| **`A-120`** | `120°` | `+30°` | `ears_forward` | **`6,40 m`** | **`7,12 m`** | `3,45 / 4,15 m` | rovné `4,03 m` | `0,68 m` | DENK (`6,40`) + KST `A120N/Z` (`PO 11`) |
| **`A-140`** | `140°` | `+20°` | `ears_forward` | **`6,95 m`** | **`7,75 m`** | `3,45 / 4,15 m` | rovné `4,18 m` | `0,80 m` | DENK (`6,95`) + KST `A140Z_rezy` (`PO 12`) |
| **`A-160`** | `160°` | `+10°` | `straight` | **`7,40 m`** | **`7,93 m`** | `3,45 / 4,15 m` | rovné `4,32 m` | `0,92 m` | DENK (`7,40`) + KST `A160Z` (`PO 11`: `793`) |
| **`A-180`** | `180°` | `0°` | `straight` | **`8,70 m`** | **`9,50 m`** | `3,45 / 4,15 m` | rovné `4,65 m` | `0,95 m` | DENK (`8,70`) + KST/SSOT pilot |
| **`A-200`** | `200°` | `-10°` | `wings_back` | **`8,40 m`** | **`9,20 m`** | `3,45 / 4,15 m` | střed `2,30` + křídla `1,18 m` | `0,88 m` | DENK (`8,40`) + KST `A200N_lp` (`PO 11`) |
| **`A-220`** | `220°` | `-20°` | `wings_back` | **`8,70 m`** | **`9,50 m`** | `3,45 / 4,15 m` | střed `2,50` + křídla `1,25 m` | `0,80 m` | DENK (`8,70`) + KST `A220N/Z` (`PO 11`: `872`) |

---

## 6. Pravidla pro „lomené“ (svahové) objekty

Ověřeno přímo na výkresech **KST `A160Z_ll.pdf` (A-160 lomený levý zesílený, 2.4.1938)** a **KST `A200N_lp.pdf` (A-200 lomený pravý normální, 31.3.1938)**:

1. **Výškový skok:** Spodní střelecká místnost (včetně své střílny `R245`, periskopu `R246`, podlahy a stropu) leží přesně o **`1,00 m` níže (`-100 cm`)** než horní (`±0`) místnost.
2. **Schodiště v čelní chodbě:** Propojení mezi horní a dolní úrovní zajišťují **4 betonové schody `25 × 25 cm`** (celková půdorysná délka `1,00 m`, výškový rozdíl `1,00 m`).
3. **Orientace vchodu (POVINNÉ PRAVIDLO!):** Vstupní chodbička `R238` a pancéřové dveře `R239` **VŽDY ústí do VYŠŠÍ (`±0`) střelecké místnosti!**
   - **Lomený levý (`ll`, snížena levá strana `-X`):** Vchod je standardní — `R239` se otevírá vpravo (`+X`, úroveň `±0`), granátový skluz `C` je vlevo (`-X`, úroveň `-100`).
   - **Lomený pravý (`lp`, snížena pravá strana `+X`):** Celé vchodové jádro (`R238`, `R239`, `R241A`, `R244`) je **zrcadlově převráceno podél osy `X = 0`** — `R239` se otevírá vlevo (`-X`, úroveň `±0`) a granátový skluz `C` je vpravo (`+X`, úroveň `-100`)!
4. **Přechod stropnice a základů:** Strop klesá z horní na dolní polovinu plynulým šikmým náběhem (~35–40°, plynulé zaoblení `rRoof = 0,40 N / 0,60 Z`); pod spodní částí se zakládá o `1,00 m` hlouběji (pro 3D tisk lze spodní základ položit na `Z = 0` a horní polovinu podepřít plným betonovým soklem až na `Z = 0`, aby byl model tisknutelný bez podpor).

---

## 7. Algoritmus stavby 3D modelu krok za krokem (návod pro libovolný LLM)

Při přidávání nové varianty nebo nového typu objektu (např. typ B, C, D, E, LO vz. 36) postupuj **přesně v tomto pořadí**:

1. **Extrakce z primárního plánu (1:25 `PO 11`/`PO 12` nebo Denkschrift):**
   - Urči orientaci (`+Y` nepřítel, `-Y` týl).
   - Vyčti: úhel střílen, tloušťky stěn (`N`/`Z`), vnitřní světlé rozměry, polohu vchodu a celkovou šířku/hloubku.
   - Zkontroluj, zda výkres není `lomený` (podívej se do razítka a do *Řezu I–I'* na kóty `±0` / `-100`).
2. **Definuj lokální souřadné soustavy pro každou střílnovou stěnu:**
   - Pro každou střílnu ulož `{ embrInXY, embrOutXY, u, w, tWall }`, kde `u` je jednotková osa palby ven a `w` je tečna stěny (`u · w = 0`).
3. **Sestav `roomPolyCCW` (vnitřní půdorys) a `vestibulePolyCCW`:**
   - Všechny vnitřní polygony musí být **jednoduché** (bez křížení hran) a v přesné orientaci **CCW** (pro díry při extruzi `ensureCW`).
4. **Sestav parametrický `buildOuterRing(inset, segsEar, segsCorner)`:**
   - **Kritické pravidlo pro loft střechy:** Pro libovolné `inset ∈ [0, rRoof]` musí `buildOuterRing` vracet **přesně stejný počet vrcholů**!
   - Na uších omez zasunutí zadní hrany na `Math.min(ins, tFront / 2 - 0.08)`, aby tloušťka ucha nikdy neklesla na `0` (jinak vzniknou degenerované plochy).
   - Poslední 4 body na rovné čelní hraně vyhraď pro otevřenou zapuštěnou obrubu střechy (`[+xRim, yF], [+xIn, yF], [-xIn, yF], [-xRim, yF]`), přísně uvnitř rovné části čela s rezervou min. `0,08 m` od rohů/lomů čela!
   - Všechny zaoblené rohy (`filletCorner`) musí ponechat dostatečnou rovnou délku stěny pro střílny, výdechy a granátový skluz (min. `0,15 m` rezervy od začátku zaoblení).
5. **Vkládej průrazy a vybavení genericky podle lokálního rámce stěny:**
   - Průrazy střílen, dveří, výdechů a skluzu vyhledávej na reálném polygonu funkcí `findSegmentContaining(ring, x, y)`.
   - Střelecký stolek, lafetu, zbraň (TK vz. 37 / LK vz. 26), lapač zplodin i postavu střelce umisťuj v lokálním rámci `(embrInXY, u, w)` — automaticky budou kolmé na stěnu při jakémkoli úhlu!
   - Stropní výdřevu ořezávej obecným scanline ořezem proti `roomPolyCCW`, nikdy ne napevno zadanými souřadnicemi `±halfWInt`.
   - Spodní razítko (`addBottomCapWithStamp`) vždy používá samo-verifikaci hran triangulace děr (ochrana proti degeneraci vodorovného paprsku earcutu).
6. **Synchronizovaný technický výkres SVG (`svg-*.js`):**
   - Čte výhradně z téhož SSOT `spec` objektu (žádné duplicitní konstanty!).
   - Vykresluje střílny pod skutečným úhlem `u`, palebné vějíře `±30°` kolem `u` a skutečný úhel os střílen.
7. **Automatická QA brána (POVINNÁ před každým commitem a nasazením!):**

### Povinný QA checklist (všech 7 bodů musí projít na 100 %)
1. **Vodotěsnost a manifoldnost:** Pro každou variantu (`N` i `Z`, `exterior` i `interior`, všechna měřítka a volby trávy/náspu/dveří): `boundaryEdges === 0`, `nonManifoldEdges === 0`, `volume > 0`.
2. **3D ray-cast průstřel (Möller–Trumbore):** Paprsek vystřelený ze středu každé střelecké místnosti ve směru `u` v ose `zEmbrAxis` musí projít skrz 5-stupňovou střílnu `R245` s **0 zásahy betonu**! Totéž pro vchod `R238`, vchodovou střílnu `R241A` a dveře `R239`.
3. **Kontrola rozměrů proti primárním pramenům:** Bounding box `W`, `D`, `H` musí souhlasit s ověřenou tabulkou s tolerancí `≤ 0,03 m`.
4. **Kontrola volného `60°` vějíře:** Přední paprsek `β + 30°` nesmí protínat ochranné ucho (`signedClear >= 0`).
5. **Kolizní kontrola interiéru a osádky:** Žádný kus vybavení ani voják nesmí vyčnívat ze stěn ani kolidovat s otevřenými dveřmi `R239`.
6. **Validita SVG:** 0 výskytů `NaN` nebo `undefined` ve všech 3 výkresech (`Půdorys`, `Řez I–I'`, `Řez II–II'`).
7. **Vizuální kontrola renderů:** Vyrenderovat půdorys (cutaway bez střechy) i 3/4 pohled exteriéru a vizuálně porovnat s originálním plánem (`KST` / `Denkschrift`).

---

## 8. Přenos pravidel na další typy opevnění (B, C, D, E, LO vz. 36)

- **LO vz. 37 typ B (`B1`/`B2`, `B-80`/`B-90`/`B-100`):** Stejné vchodové jádro a svislý řez jako typ A; jedna stěna je boční střílna s uchem (`u1`), druhá je **čelní střílna** mířící šikmo/přímo vpřed (`u2`) bez předního ucha — platí Zákon 2 (stěna kolmá na `u`) i Zákon 4 (`60°` vějíř).
- **LO vz. 37 typ D (`D1`/`D2`):** Polovina typu A (jedna boční střílna s jedním uchem + zkrácený týl s vchodem).
- **LO vz. 37 typ E:** Jedna čelní střílna přímo vpřed (`u = (0, +1)`), bez bočních uší, lomený vchod z týlu.
- **LO vz. 37 typ C:** Jednoduchý objekt se 2 čelními střílnami bez lomeného vchodu a bez záhozu stropu (`Pril-37-detaily-a`: „neplatí pro typ C“).
- **LO vz. 37 — Atyp `H-40/16/A-120` (Sušice–Kašperské Hory · štola 80/180):**
  - **Původní varianta 1937 (`H-40-A120`):** od vstupu vede doprava (`+X`) podél týlové stěny, obejde pravé týlové zkosení a podél pravého boku pokračuje stále v průřezu `80 × 180 cm`, kde ústí **prostým vodorovným otvorem** vedle pravé střílny (`y = −1,330 m`, mimo `60°` vějíř) — bez šachty, žebříku a poklopu.
  - **Poválečná úprava PAO (`H-40-A120-PAO`):** u pravé střílny ústí svislou výstupní šachtou `80 × 80 cm` se stupňovitým osazením, žebříkem, trubkou a samostatným sklopným ocelovým **poklopem na dvou pantech (`parts.poklop`, v Režimu 2 `PK01`)**, který se ukládá na `Z = 0` pro tisk bez podpor a v 3D prohlížeči jej lze plynule otevírat (`0° / 55° / 115°`).
- **LO vz. 36 (`A`, `B`, `C`):** Bez ochranných uší a bez lomeného vchodu (přímý vstup v týlu), jednodušší lichoběžníkový půdorys se 2–3 čelními střílnami — stejný postup kroků 1–7.
