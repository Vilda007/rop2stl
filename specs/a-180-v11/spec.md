# A-180 v11 — spec (korekce dle Vildy 6.12.2026 14:22)

## Výchozí situace
v10 = „kotel" fitovaný na REF STL (makerworld 769524). Vilda: **půdorys vidí jinak** (katalogové číslo
180 = úhel os střílen 180°) a **střecha nemá ostrou hranu** (napojení na stěny je zaoblené).
Přikládá výkres (Denkschrift 1941 list typ A, = data/denkschrift-lo37-typ-a.jpg) + list s řezy
(webnode lehke-opevneni-vsemily, 1018×724). Na DENK listu jsou rozměry přímo na výkresu.

## Prameny a čísla (provenience)
[ZDENK] Denkschrift A-180 plán (na výkresu zapsáno):
- čelní šířka (čelo, přes rohy) **8,70 m**
- hloubka bloku (čelo → týlní stěna) **3,45 m**
- tloušťka čelní stěny **0,80 m**; boční/týlní **0,50 m**; vchodový otvor **0,65 m**; **2,15** vnitřní výška; **180°** úhel mezi osami střílen (označeno u plánu); kužely palby 60° (30+30), vertikálně ±20°
- vztah sekcí: 0,50 (podkladní deska) + 2,15 (interiér) + 0,80 (stropní deska) = **3,45 m** výška celkem
[ZDENK-px] pixelové měření plánu (kalibrace 8,70 = 695 px; 294 px = 3,68 incl. meziprostor):
- rovná část čela ≈ 6,0 m; rohové zaoblená ústí R ≈ 1,0–1,35 m (R = 1,35 drží 3,0+2×1,35 = 8,70)
- boční stěny mírně dovnitř: šířka 8,70 @ čelo → **7,45 ± 0,1 @ y 1,3–2,6** → ~7,4 u týlu
- střílny v bočnicích na hloubce **y ≈ 1,88–1,93 m od čela** (≈ 1,5 od týlu), otvor v plánu ~0,2–0,3 m,
  osa ⊥ stěně ven; 60° vějíř; osy obou střílen = **180°** (kolmé na opačné stěny = kolineární)
- meziprostor: koridor šířky **0,65 m** (x −0,14..+0,48 v px, ≈0,65), vysunut za týlní stěnu **≈ 0,50 m**
  [ZDENK-vid: „0,50" u koridoru; scan oříznut, délka ≥0,28 — 0,50 bereme]
[ZKST] a140z-1.png: střecha = deska **0,80**, okraje zaoblené (r=60 cm [≈]), světla mírně sklápěná,
  dveře 0,65×1,40, interiér 2,15, podkladní deska 0,5–0,6
[ZREF] makerworld STL (deformovaný pramen! hloubka 5,30 vs skutečné 3,45): tvar střechy —
  zaoblené napojení: z_max vs vzdálenost od boční hrany: 2,49 @ hrana → 2,76 @ 0,7 m
  (poměrný skok 0,27/2,76 = 9,8 %, polovina šířky kužele ~0,7 m); čelo i týl níž (~2,4–2,5),
  plató uprostřed. REF slouží jen pro tvar střechy + poměry, ne pro půdorys (deformace).

## v11 geometrie (model tiskového bloku — vnější tvar + otvory, interiér nenavrtán)
Půdorys (od čela y=0, symetrie kolem osy x=0):
1. čelo: rovnostřed úsek ±3,00 m (čelní stěna 0,80 m tl.)
2. rohové kruhové ústí R=1,35: z (±3,00, 0) do (±4,35, 1,35); šířka přes ústí = 8,70 ✓
3. boční stěny: lineární z ±4,35 @ y1,35 do ±3,70 @ y3,45 (tílní stěna ≈7,40 [ZDENK-px])
4. meziprostor: koridor ±0,325 m × 0,50 m vysunut za týlní stěnu (y 3,45–3,95), v něm vchod
Výšky:
- podkl. deska 0,50; korpus do 2,65 (0,50+2,15); stropní deska 0,80 → plató 3,45 [ZDENK]
- zaoblení hrany střechy (bullnose): čtyřsvislý profil — od hrany: skok 0,34 m (=9,8 % výšky [ZREF]),
  polovina šířky 0,85 m [ZREF], parabolický (tečna vodorovná na plató); čelo i týl stejné zaoblení.
- stěny: svislé, korpus vrcholí 2,65; střecha sedí na 2,655 (tolerance 0,25 mm na modelu 1:87) 
Otvory (prostřez celou tloušťku, dle REF/zdenk):
- vchod 0,65×1,40 od podlahy 0,50 (střed meziprostoru, protísek tílní stěnou)
- 2× střílna 0,30 (v y) × 0,30 (z) [≈; ZKST 0,20×0,20, REF ~0,3], spodek 1,00 m nad podlahou
  [≈; ZREF ray 1,43 OTEVŘENÁ], osy ⊥ bočnice = 180°; y střed 1,95
Scale: **1:87 (H0)**: čelo 8,70 → 100 mm; výška 3,45 → 39,7 mm; hloubka+meziprostor 3,95 → 45,4 mm
(REF kalibrace 8,70 = 105 mm = 1:82,9 — v11 čistý 1:87 jako v9/v10.)

## Konstrukce
- korpus: polygon (půdorys) extrudovaný 0 → 2,65, minus meziprostorový koridor, minus vchod, minus 2 střílny
- střecha: polyhedron loft (gen-profile2 → LAYERS data; SCAD polyhedron()): vrstvy z 2.655 → 3.45,
  inset = 0,85·t² (t = (z−2,655)/0,795), plus spodní rovina na 2,655 — vodotěsná
- výstup: renders/korpus-v11.stl + renders/strecha-v11.stl; 1:87; watertight+windíng assert

## Validace
1. watertight/winding (trimesh) obou částí
2. hole-check (ray crossing): vchod PROCHOD, 2× střílna PROCHOD, plná stěna 4/4
3. printcheck (overhang/bridge, 3d-print-design)
4. render + self-check dle image-inspect-loop (top/front/bottom/detail)
5. vs [ZREF]: poměrné rovinné srovnání střechy (normalize hloubky; pozn. o deformaci REF)

## Konflikty pramenů (uvádět na kartě, nevylučovat!)
- hloubka: 3,45 [ZDENK] vs 5,30 [ZREF: deformovaný tisk] vs 6,5 [ropiky.cz schemat]
- výška celkem: 3,45 [ZDENK 0,50+2,15+0,80] vs 2,76 [ZREF: zploštělá tisková podoba]
- týlní stěna: ≈7,40 [ZDENK-px] vs 3,98 [ZREF "rovný týl" — tvar kotel tiskovky]
- střílna: 0,30×0,30 [≈] vs 0,20×0,20 [ZKST] vs 0,30×0,28 [v10]
- spodek střílny: 1,00 [≈] (v10) / 1,35–1,5 [ZREF ray] — čeká KST doplnění
