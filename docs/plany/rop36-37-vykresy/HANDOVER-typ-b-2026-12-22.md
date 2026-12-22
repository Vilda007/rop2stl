# HANDOVER — lov vz. 37 typ B (lo37-b.js) + pipeline stav — 22.12.2026 17:50

Předává: Klepeto (main session, webchat). Přebírá: jiný agent. Všechno níže je ověřený stav (ne domněnky).

## 1) REPO & LIVE STAV

- Repo: `github.com/Vilda007/rop2stl`, checkout `/home/vildadmin/.openclaw/workspace/projects/rop-katalog`.
- Repo clone (jádro): `github.com/Vilda007/leco-core`, checkout `/home/vildadmin/.openclaw/workspace/projects/leco-core`.
- `main` na `66c5d94` (PR #35). **Live web: klepeto.kuzelovi.cz/rop/ — core 8a9ad3e, deploy z main 17:08 ✓.**
- Leco-core `main` = `23ff4ac` (PR #4 merged), vendored `web/js/leco-core/` v rop2stl = shodný (VERSION.json + sync-check OK).
- CI: 4 joby (QA Core / QA Geometry / QA CSG / shoda-s leco-core) — vše zelené; **noční full battery 03:30 UTC** (schedule).
- Dnešní merged PR: #22 (bot-skill), #24/#25/#28 (Vilda: chyby-MD, a-160 panty, rop36-37 výkresy), #29 (chamfer), #31 (klín+oblouk), #32 (qa-all.sh), #33 (chamfer pozice + R238), **#34 (B1 stěny)**, **#35 (chodba kosý segment)**.
- Dnešní issues: #26 otevřen (4 položky; 1 ✓, komentář 7947298298), #30 closed (vysvětleno v komentáři).

## 2) CO JE HOTOVÉ (typ B, vše live)

Souřadný systém: y − = čelo (front), y + = týl; mx() zrcadlí B1↔B2; **vestibule entrance je nemirrovaný v obou variantách** (dle archivu).

1. **Klín čelní stěny [A]**: skok `xFrontStep` NENÍ — plynulé zesílení: vnitřní líc 21,5°/běh 1,15 m/zešení 0,45 m; venkovní líc běh 1,05 m (model 0,60→0,80 N = 10,8°; Z 0,85→1,15 = 16°); recess prodloužen: šikmé čelo +0,40 m od osy, `xFrontStep` lokálně −1,15.
2. **Oblouk křídla [C]**: `roundPolygonCorners` radii u špičky křídla 0,34→**0,50 m** (měření ~48 cm).
3. **Chamfer [B] (korekce Vildy 13:30)**: 40×40 cm 45° na sloupku **OPAČNÉ straně od vchodu** (ušní side; B2: −X, B1: +X), implementováno nemirrovanými výrazy v obou větvích (mx() zrcadlí). Dveřní sloupek zůstává hranatý.
4. **R238 mříž (korekce 13:59)**: pivot zasunut **10 cm za líc týlu** (`max(wallClr,0,10)`), převšech vrcholy v tunelu 12/12 variant; velikost výklop 0,65→**0,70 × 1,56→1,58 m** (jamby 3 cm; tisková vůle 0,315 mm/strana).
5. **B1 stěny dle skutečného půdorysu (PR #34)**: křídlo = **kolmá stěna 0,80 N / 0,95 Z** (earProj nub ZRUŠEN; `xEarTip = xDirectOut − wEars`, `xFlankOut = xEarTip`); bojovna do ucha **≈6,0 m** (`xIntL = xEarTip + tFlankSide`); **dInt B-100 = 2,15** (hloubka 345 i pro B-100); týlní roh přímé stěny má kosý úhlopříčku (−3,74;−2,56)→(−2,74;−3,08) — shodné s plánem ±10 cm (netknuto).
6. **Chodbička (PR #35)**: kosá stěna západní chodbičky horní konec posunut −2,95→**−2,01** (B1 zrcadleno), běh 1,84 m @ 27,5°, kryje zelenou zónu; střešní čep u přímé stěny přesunut do `[mx(xDirectOut−2,60), yRearOut+tRear·0,48]` (jinak puncturoval).
7. **Kóta 655 vyjasněna**: plán = **B-100 (770×345)**, kalibrace **0,656 px/cm**; 655 = týlový pod-řetězec 80+200+60+85+50+60 (ne celková šířka).
8. QA: `tools/qa-all.sh` [core|geometry|csg|all] — jediný pramen pravdy, CI volá skupiny; lokálně před pushem: `qa-lo-all` (224), `qa-a180`, `qa-legged`/`qa-lego` (B1-interior 6/6 watertight), `qa-separate-embrasures` (B1: 2 díly), sonda lo37-b 24/24 + R238 12/12.

## 3) ROZDĚLANÉ — OPEN ITEMS (přesný seznam co DĚLAT dál)

### 3a) Vstupní otvor B — ČEKÁ NA VILDU (nebo kvalitnější scan)
- Na archivním plánu stojí vstupní štěrbina v týlní stěně na mirrored **−0,10..+0,59 m** (šířka 0,69 m = dveře), náš model má vchod **−1,00..−0,30 m**.
- V plánu jsou navíc **2 úzké svislé sloty oddělené pilířem** (z-úkryt vstupu) — není jasné, co je vlastní vchod.
- **Pozor naslepo-guard**: poloha vchodu určuje orientaci chamferu [B] (Vilda 13:30: chamfer na sloupku opačné straně od vchodu) → NEZMĚŇovat vchod, dokud Vilda nepotvrdí anebo nepřinese kvalitnější scan. Pak drobný PR (posun `xEntrCenter` + possibly chamfer mirror + re-seat střešních čepů u posunutých zdí!).

### 3b) Issue #26 — zbylé 2 položky (web-report #10)
1. **Výdechy + výška dle roku výstavby**: rešerše v repo `docs/plany/rop36-37-vykresy/91cd044c-*.jpg` = „Umístění periskopů A, B₁, B₂, D₁, D₂, E" (Příloha č. 20; kóty 25–30 cm od čelní stěny, 35 cm od boku; posun osy pravé střílny 5–10 cm) + VUA plány (`data/typ-b.json` → `data/vua-plany-lo.json` index, kartony 584–586: „Plány B1/B2 rovný/lomený/lomený zesílený/rovný zesílený − 80/90/100", armaturní řezy, stěny, strop). Chybí výdechy (vent outlets) per rok stavby — datový model `data/typ-b.json` + engine + parametr „rok výstavby".
2. **Ukončení granátového skluzu**: dle výkresů PO 11 (0a5894a9, 54df25d9, ea58cde6, f7b3402e, 62838743); skluz = vnitřní trubka od bojovny; „ukončení" = terminace (kolektor/zasábník) — najít na plánech 1:25, implementovat (objekt + optional kapsa).

### 3c) Release v1.3.1
- ~11 commitů od v1.3.0 (celý typ-B blok + qa-all.sh). Značky: tag `v1.1.x`/`v1.3.0` schéma, asset + CHANGELOG + **notarizace** (DeusProof; automation „Release notarizace" f27b5e23, denně 10:20, runbook `scripts/release-notarize-runbook.md` — GitHub token přes `git credential fill`, NIKDY netisknout).
- Po releasu: asset obsahuje i změny; notarizační job sám sežene.

### 3d) Infra/automations (stojí, dál běží)
- Automations na WA reporty k repa-akcím (Vilda 22.12): triage 9:30 (97043810), GitHub monitor 10:15 (9029877c), notarizace 10:20 (f27b5e23) — **timeout 2700 s**, WA report s EXPLICITNÍM `channel=whatsapp, target=+420603768235`; final `NO_REPLY`.
- Duplicitní/mrtvé joby: 668bb12e smazán; nesahat na Vildovy ruční úkoly (krom: hláš VILDA-INPUT).

## 4) VILDAŮM PŘEDANÉ / ZÁVĚZNÉ PRÁVIDLA (z AGENTS.md + SKILL.md + lekce 21.–22.12.)

- **Git Flow**: vše přes branch → PR → CI (4 joby) → merge; **po merge branch smazat** (red run 51038092109 = experimentální push na smazanou branch).
- **Jeden klon = jeden zapisovatel**; paralelní boty si musí dát samostatné checkouuty (leco-core sync chaos z 21.12.).
- **web/js/leco-core/ = jen čtení** (sync artifact): změny jádra VÝHRADNĚ přes leco-core repo + `LECO_CORE_DIR=... python3 tools/sync-leco-core.py --pull`; VERSION.json bump součást syncu.
- **Měření only z výkresů**: PIL color-masky (STRICT — loose maska = 74k falešných px), `view_image` s `model:"ollama/gemma4:cloud"` (session model NEVIDÍ), kalibrace přes kótové řetězce (B-100: 770×345, 0,656 px/cm). Ne od oka.
- **Postav stěnu/dal posun zdí → re-seat střešních čepů** (QA controls chytí boundary).
- **Deploy dělá parent session** (`python3 tools/deploy-ftp.py`), PR/CI/merge může bot.
- **Vilda může psát přímo na main** (jeho tooling) — před vlastní prací vždy `git fetch; git log origin/main`.
- Kredity: flash modely (`ollama/glm-5.3-flash:cloud` default), view_image na `ollama/gemma4:cloud`.

## 5) SOUBORY ZÁSOBNY

- Archivní skeny B (v repu!): `docs/plany/rop36-37-vykresy/` (12 jpg + README.md mapování; klíčové: `54df25d9`=B₂ rovný 90, `96a9010c`=B₁-90 1:50 (lep sken pro kalibraci), `0a5894a9`=B₁ lomený, `ea58cde6`=B₁ rovný 90, `f7b3402e`=B₁ Z, `62838743`=B₁ rovný 100, `91cd044c`=periskopy, `0522c78c`+`f4b72b05`=přehledy B/B₁).
- **Anotované Vildovy plány (NOVÉ, v tomto PR)**: `docs/plany/rop36-37-vykresy/annotated/b1-100-pudorys-vilda-annotated.png` (skutečný půdorys, zelené stěny; 686×393, kalibrace 0,656 px/cm), `our-b1-100-vilda-annotated.png` (náš render, zeleným kudy zeď nemá být).
- Dnešní měřicí artefakty v `/tmp/btype/` (EPHEMERAL — po rebootu pryč; důležité už v repu).
- Dnešní deník: workspace `memory/2026-12-22.md` (podrobný log celého dne).

## 6) NE-VYREŠENÉ POZOROVÁNÍ (nižší priorita)

- `feat/a120-authoritative-dims` branch (80a586e): ne-merged work z dřívějška (A-120 CAD rozměry wFrontIn 4038/sSideLen 1215/čelní zarážka 1200). NEVYHAZOVAŤ — zeptat Vildu, zda dokončit.
- `data/chyby-issue-map.json`, `data/to-junk-ids.json` (untracked v checkoutu) — pracovní data triage jobu, nech být.
