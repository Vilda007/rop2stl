# Pravidla přispívání a hlášení chyb (Contributing)

Děkujeme, že pomáháte vylepšovat **ŘOP2STL** — otevřenou databázi pevnostních objektů a parametrický generátor 3D STL modelů a technických výkresů.

Každý příspěvek (hlášení nepřesnosti v 3D modelu, návrh nového objektu, oprava kódu nebo doplnění historických pramenů) je vítán. Aby se daly podněty rychle a přesně zpracovat, dodržujte prosím níže uvedená pravidla.

---

## 1. Hlášení chyby nebo tvarové nepřesnosti (GitHub Issue)

Pro nahlášení chyby na webu, ve výkresech nebo v 3D modelu otevřete nové **Issue** pomocí připravené šablony **„Hlášení chyby v 3D modelu, výkresu nebo na webu“** (`.github/ISSUE_TEMPLATE/chyba-modelu-nebo-webu.yml`).

### Povinná minimální hlavička každého Issue

Každé hlášení **musí obsahovat** následující údaje (hlášení bez nich nelze spolehlivě vyřešit):

1. **URL stránky a/nebo přesný typ objektu**
   - např. `https://klepeto.kuzelovi.cz/rop/objekt.php?id=a-180` nebo `LO vz. 37 — typ A-180 (Zesílený Z)`
2. **Konfigurace generátoru** *(u chyb 3D modelu / STL / SVG)*
   - měřítko (např. `1:87 H0`, `1:72`, `1:160 N`), provedení (`N` / `Z`), režim (`Exteriér` / `Interiér + oddělávací střecha`) a zapnuté volby detailů / vybavení
3. **Detailní popis, co je špatně**
   - co konkrétně nesedí (tvar stěny, poloha prvku, kolize dílů, chyba tisku/sliceru, chyba výkresu SVG nebo chyba UI)
   - ideálně doplňte **screenshot** se zvýrazněným problematickým místem
4. **Jak by to mělo být správně**
   - konkrétní popis požadovaného stavu, rozměrů nebo tvaru
   - **odkaz na pramen / dobový výkres / fotografii** (např. KST výkres, Denkschrift 1941, muzejní fotografie, `ropiky.net`, `bunkry.cz`, `stachelberg.cz` apod.)

> **Příklad dobrého hlášení:**
> - **URL / objekt:** `https://klepeto.kuzelovi.cz/rop/objekt.php?id=a-180` · `LO vz. 37 A-180 (N)`
> - **Konfigurace:** `1:72`, Interiér, zapnuté vybavení + otočné dveře (`R239 = 90°`)
> - **Co je špatně:** Při otevření vnitřních pancéřových dveří R239 na 90° koliduje hrana dveří se zkosenou zadní stěnou (viz přiložený screenshot).
> - **Jak má být správně:** Panty dveří R239 jsou při pohledu ze vstupní chodbičky vlevo (horní ostění) a za dveřmi je krátké odsazení pravého pilíře dle výkresu `ropiky.net/draws/a-180n.png`.

---

## 2. Návrh na přidání nového pevnostního objektu

Databáze je otevřená pro:
- **meziválečné československé opevnění** (LO vz. 36, LO vz. 37 typy A–E, těžké opevnění TO, atypy),
- **poválečné objekty** (ČSLA / železná opona) i **zahraniční pevnostní linie** (Maginotova linie, Atlantický val, Alpský val aj.).

Pro návrh nového objektu použijte šablonu **„Návrh nového objektu do databáze“** (`.github/ISSUE_TEMPLATE/novy-objekt.yml`) a doplňte název, oblast/období, kategorii, základní rozměry a odkazy na primární prameny či výkresy.

Případně můžete novou kartu vyzkoušet přímo na webu tlačítkem **„+ Přidat objekt“** a vyexportovaný JSON přiložit k Issue nebo Pull Requestu.

---

## 3. Zásady úprav kódu a geometrie (Pull Request)

1. **Tvarová pravda z primárních pramenů:** geometrii modelů odvozujeme výhradně z dobových výkresů (`Denkschrift 1941`, `KST ŘOP 1937`) a ověřené fotodokumentace — nikdy nekopírujeme proporčně deformované komerční STL tiskovky (viz [docs/METODOLOGIE-A-PRAMENY.md](docs/METODOLOGIE-A-PRAMENY.md)).
2. **Jediný zdroj pravdy (Single Source of Truth):** rozměry objektu žijí v jednom geometrickém modulu (např. `web/js/geometry/lo37-a.js`), ze kterého čte 3D generátor, SVG výkresy i tabulka rozměrů na kartě. Konstanty neduplikujte.
3. **100 % vodotěsné STL (manifold):** každý generovaný STL díl musí mít `0` hraničních hran (`boundaryEdges === 0`), `0` nemanifoldních hran (`nonManifoldEdges === 0`) a ležet připravený na tiskové podložce `Z = 0`.
4. **Povinná QA před Pull Requestem:** před odesláním PR vždy spusťte automatickou QA a ověřte `ALL PASS`:
   ```bash
   node tools/qa-a180.mjs
   ```
5. **Žádné přihlašovací údaje v repozitáři:** nikdy necommitujte hesla, tokeny, `.env.local` ani cesty k soukromým souborům. Pro lokální FTP nasazení slouží gitignorovaný soubor `.env.local` (vzor v `.env.example`).
6. **Jazyk a styl:** komunikace v Issues, dokumentaci i uživatelském rozhraní probíhá přednostně **česky**; kód a komentáře udržujte čitelné a dobře strukturované.
