# A-180 v11 tasks — SDD implementace

- [x] T1 spec.md (prameny [ZDENK]/[ZDENK-px]/[ZKST]/[ZREF], geometrie, konflikty)
- [x] T2 plan.md (architektura generátoru + validace)
- [x] T3 tools/gen-profile2.py — generátor: půdorys polygon (čelo 6,0 + ústí R1,35 + boky → 3,70
      + meziprostor 0,65×0,50), výšky (0,50/2,15/0,80, bullnose 0,34/0,85), PROFILE + LAYERS bloky,
      polyhedron vertiky pro střechu; assert self-check; zapis do scad/ropik-a.scad (celý blok)
- [x] T4 scad/ropik-a.scad — celý přepis (korpus difference, střecha polyhedron, parametry v11)
- [x] T5 build + validace: openscad → renders/korpus-v11.stl + strecha-v11.stl; watertight,
      winding, ERROR=0
- [x] T6 hole-check (vchod/2× střílna PROCHOD, plná stěna 4) + section vs [ZREF]/[ZDENK] report
      + printcheck (bez podpor)
- [x] T7 render + self-check (image-inspect-loop: top/front/bottom/detail); prohlídka
- [x] T8 web: build-objekt.php.py regen (v11 dims + historie v11 + bullnose pozn.),
      meshes-a180.js regen, preview-a180.html update (naráz na v11 STL), php -l
- [x] T9 deploy (mirror sync + FTP + curl live) + push + ls-remote
- [x] T10 report Vildovi — odeslán, čeká na potvrzení (model v11 + karta v11)
- Dodatek (7.12.): denik 6.12. 14:5x uvadel bridge vchod 7,5 mm — spravne: strilna 3,4 / vchod 16,1 / meziprostor 7,5 mm. Reprodukovatelna QA = tools/qa-v11.py (run PASS). Komplexni dokumentace pushnuta v 82e04fc.
