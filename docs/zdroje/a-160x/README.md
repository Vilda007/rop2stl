# A-160X — objekt 5/1242/A-160X (zeslabená A-160, atyp)

Zdroje: ropiky.net karta https://www.ropiky.net/dbase_objekt.php?id=1075726535
(vytěřeno 11.12.2026; uložená HTML kopie karty je jen lokální, v repozitáři nesdílena) + nákres zaslaný Vildou.

## Soubory
- `imgy/nakres-a-160x.png` — nákres zaslaný Vildou (849×627): půdorys bojového patra, Řez B-B',
  Částečný řez A-A' (vstupní šachta), Pohled „P“ (exteriér).
- `imgy/plan-a-160x.png` — miniatura půdorysu z ropiky.net (320×240, pův. soubor `draws/a-160x.png`).
- `imgy/plany/1548010833.jpg` — dobový plán objektu (pln_images, autor **Ivo Vondrovský**, 20.1.2019).
- `imgy/fotky/` — **47 fotografií plného rozlišení** (`dbf_images/<id>.jpg`, staženo 16.12.2026): Miloš Doležal ×14, Vladimír Sýkora ×14, Tomáš Svoboda ×9, Jiří Hrabák ×6, Libor Martinů ×3. Fotografie © jejich autoři (výjimka v LICENSE).
- `imgy/fotokatalog.json` — strojový přehled fotokomentace (id, datum/výslílek, autor, soubor, zdrojový URL).
- `imgy/vydech-kominku-stropnice.jpg` — fotografie vyústění komínku sání vzduchu nad stropnicí (nástavba ~25 cm nad stropnicí, nahoře zaslepená, otevřená do týla se svislou mříží).
- Nákres re-poslán 16.12.2026 — obsahově totožný s uloženým (RMS ~2,6/255, WhatsApp re-encode); uložený soubor zůstává kanonický.

## Identifikace
- Sbor: III. sbor · **stavební úsek 5 = Vranov [nad Dyjí]** (okraj I. zóny NP Podyjí, pod Vranovským zámkem, prudký svah — Jallitsch)
- ŘOP číslo: **1242** · ŘOP staré: 27 · Německé evidenční: **C 83** · VEČ: 314
- Souřadnice WGS-84: 48.89223 N, 15.80915 E (průměr, přesnost ±1,1–2,9 m)
- Datum betonáže: 1937 · odolnost: **zeslabená (X)**

## Technie (z karty ropiky.net, výběr)
- typ **A-160** (X = zeslabená provedení)
- lafeta 38: ano (obě střílny: levá/pravá, tabulkové „zeslabené/normální/depresní“ u obou: ?)
- vchodová střílna: atypické řešení — Hrabák: **nedisponuje vchodovou střílnou**
- ventilace: **sání ventilátoru atypicky umístěno na stropici** (Hrabák 26.4.2018)
- zárubní dveře: R-239 / R-444a (na kartě v tabulce; jednoznačné přiřazení nevyčteno)
- kabelový vstup: Ne (?); chlazení hlav: Ne; inundační šachta: Ne; PAO: Ne
- Stav dne: **dochován**; související údaje (čelní záhozy, úplné/částečné) na kartě označeny „?“

## Katalog sousedů (úsek 5)
1238/E, 1239/E, 1240/A-120, 1241/A-220, **1242/A-160 (tento)**, 1243/C1, 1244/C2, 2057/A-140, 2059/A-120

## Komentáře ropiky.net (doslovně, jak je čitelné z HTML)
- **Jiří Hrabák (26.4.2018)**: „Objekt se nachází na okraji I. zóny NP Podyjí, kde nelze chodit jinde, než po vyznačených cestách. K objektu vede pěšina odbočující ze žluté turistické, avšak neznačená. Takže prohlídka je možné pouze na vlastní nebezpečí. Objekt má saně ventilátoru atypicky umístěny na stropnici, nedisponuje vchodovou střílnou a mmj. má jímku v obou střeleckých místnostech.“
- **Víťa Vítík (13.2.2011)**: „Místo kde má být granátový skluz je zazděno – zasádrováno.“
- **Ota Jallitsch (2.12.2006)**: „Německé evidenční čislo C 83, pod Vranovským zámkem v prudkém svahu.“
- **Petr Bartoš (21.10.2006)**: „Vevnití zachována původní věnčeva.“ (diakritika v HTML je částečně rozbitá — doslovný přepis, pravděpodobně: „Vevnitř zachována původní věnčeva“ — interpretace: původní zařízení/výdřeva — NEROZHODNUTO)
- **Zdeněk Hanáček (17.2.2020)**: souřadnice ±1,1 m

## Azimuty střílen
levá/pravá: 111 / 271 (Špinar 7.12.2015) · 120 / 280 (Hanáček 18.12.2008, odhad)

## Co je na obraze (Vilda 11.12.2026)
- Půdorys bojového patra: stěnová tl., vnitřní rozměry, dvě boční střelecké místnosti (s jímkami dle Hrabáka).
- Řez B-B': hloubka/úrovně vnitř. Částečný řez A-A': vstupní šachta, vrstvy. Pohled „P“: exteriér od vchodu.
- Přesné číselné rozměry z bitmapy NEVYČTENY — dle konvence A-140: žádné nové geometrie bez lepších podkladů
  (vektorové plány / ruční vyčtení).

## TODO / Stav realizace (17. 12. 2026)
- **HOTOVO** — stažena plná fotodokumentace 16. 12. 2026 (`imgy/fotky/` 47 fotek + `imgy/plany/` dobový plán + `imgy/fotokatalog.json`).
- **HOTOVO** — stažen původní výkres zaměření `data/kst/LO-III-5-1242.pdf` (Ludvík & Špinar 1991 / Janoušek).
- **HOTOVO** — implementován v `web/js/engines/lo37-atyp.js` (`atypType: 'A-160X'`), samostatná karta `web/data/objects/5-1242-a160x.json` a záznam v `web/data/catalog.json`:
  - Zeslabené A-160 (7,15 × 3,20 × 4,79 m; čelo 0,50 m, boky 0,55 m, týl 0,40 m, strop 0,40 m).
  - Pravý 3dílný rozstřel (`korpus` dolní patro 1,90 m + `horniPatro` vč. 19 cm mezipatrové desky a 2,00 m horního patra + `strecha` 0,40 m).
  - Dolní patro: přímá kvádrová chodbička 65 cm od levého vstupu pod střílnou do šachty (127 × 65 cm u čelní zdi), otočná vstupní mříž + pancéřové dveře před šachtou s 15 cm prahem a překladem (`attachedToLower: true`), kramle na čelní zdi do 40 % výšky horního patra + kramle v dolním patře naproti vstupu.
  - Horní patro: 2× střílna 160° pro lafetu 38, 2× R246, 2× jímka, 7členná osádka, oba zadní výdechy ventilace a lapače zplodin, široký dutý komínek sání vzduchu (103 × 20 cm) procházející svisle skrz stropnici do nástavby nad stropnicí (cca 25 cm vysoká, nahoře zaslepená, otevřená směrem do týla se svislou mříží).
