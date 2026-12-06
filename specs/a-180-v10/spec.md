# Spec — A-180 v10 (doladění pilotního modelu + karty)

Kontext: pilot A-180 (LO vz. 37, typ A) dosáhl v9 „půdorys-kotel" (Vilda 24.10. 20:41, pohled
zespodu). Vilda 6.12.2026: minulé výsledky neuspokojivé → vyladit model i kartu k plné spokojenosti
Vildy; teprve po jeho potvrzení aplikovat na ostatní typy. Aplikují se nové skilly:
3d-print-design, 3d-preview, image-inspect-loop, SDD disciplína (tento artifact set), mesh-clone-modify
(čtení REF STL).

## User stories

US1 (P1) — Geometrie v10 deterministicky validovaná
  Řezová analýza (x-plane Y-extrém, f=0,05…0,95) modelu vs REF STL (data/vilda-ropik.stl):
  průměrná odchylka < 0,5 m, klíčové koty: čelo 7,40 m, max šířka přes uši 8,70 m [DENK],
  týl 4,0 m s chamferem, hloubka dle REF. Žádný závazný tvar nesmí vzniknout z vision čtení —
  jen z čísel (pravidla skillu rop-katalog §3).
  Given: v10 SCAD → Given: STL export → When: Řezové srovnání vs REF → Then: report čísel ✓
  Akceptace: script `tools/section-analysis.py` vypíše tabulku + average; výsledek v tasks.md.

US2 (P1) — Funkční model: vchod-průchod, střílny, střecha
  a) Vchod 0,65 m je PROCHOD (interiér ↔ vnější stěna; v9 portálek neotevřel dutinu).
  b) Střílnové otvory prostříznuty ve stěně za ušima (boční palba), minimální otvor dle pramenů.
  c) Oddělávací střecha díl zvlášť, tolerance na čelech (bbox rozdíl ~0,25 mm @1:87), deska
     leží v Z=0 (tisk z plochy).
  d) Interiér: plná podlaha, stěny dle provedení (0,60/0,80/1,00+strop), bez coplanar union artifactů.
  Akceptace: printcheck `RESULT: OK without supports` pro korpus i střechu @1:87; bbox testy.

US3 (P1) — Karta objektu A-180 „k světu"
  Redesign detailní karty: SVG půdorys v10 programově z geometrie (kóty, označení čelo/týl/
  střílny/vchod), rozměry s proveniencí [REF]/[DENK]/[KST]/[≈], interaktivní 3D náhled (three.js,
  střecha on/off, řezy, kóty), tisk panel (SCAD+STL download, příkazy), varianty, spec-grid.
  Design konvence dle skillu rop-katalog §5 (dark, beton-zlatá).
  Akceptace: php -l ✓, curl 200, render-check greps ✓, screenshot + image-inspect-loop self-check ✓.

US4 (P2) — Report Vildovi a brána k aplikaci
  Po odevzdání Vilda potvrzuje (model i kartu); teprve poté fáze 2: aplikace na typy B, C, D, vz.36.

## Nejasnosti
- [NEEDS CLARIFICATION → řešeno měřením z REF] Hloubka A-180: REF bbox hloubka vs v9 X_tyl=5,30 vs karta ~5,7 — v10 vezme číslo z REF (přesný řez) a uvede provenienci.
- 3MF projekt (Bambu) je nadstavba; v10 dodává SCAD+STL+viewer; 3MF až potvrdí Vilda (a dotiskne tiskárnu).
