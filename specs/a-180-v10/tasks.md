# Tasks — A-180 v10

## US1 validace
- [x] T1 spec/plan/tasks (SDD artifacts) — tenhle set
- [x] T2 tools/section-analysis.py (ASCII+binární STL, řezový report, srovnání) — BUGFIX cut=f → origin+f·depth
- [x] T3 research.md (profil f-table, slits/door detekce, KST rezy, orientační rozhodnutí)

## US2 geometrie
- [x] T4 v10 rewrite celý + tools/gen-profile.py (profil generovaný, žádná ruční čísla)
- [x] T5 ERROR=0, watertight, bbox 60,9×100×26,3 mm; ODCHYLKA vs REF 0,02 m (max 0,11) ✓
- [x] T6 printcheck: OK without supports; tools/hole-check.py: vchod PROCHOD, střílny OTEVŘENÉ ✓

## US3 web
- [x] T7 preview-a180.html + meshes-a180.js (root rotace z-up→y-up, kóty ruční skrývání dle pitfallu, URL par ?mode/?koty/?view; live test: korpus šedý + střecha zlatá ✓)
- [x] T8 build-objekt.php.py (generátor: SVG z profilů SCAD, dims v10 s proveniencí, konflikty hloubky všech 3 pramenů, historie v1–v10, downloads scad+stl) — php -l ✓ + render test ✓
- [x] T9 mirror sync + FTP (backup MDTM, STOR, SIZE 6/6 OK) + curl live (objekt 200/0 err/20 markers, preview/meshes/STL/scad v10 200) + live screenshot ✓

## US4 report
- [ ] T10 report Vildovi — IN PROGRESS (push + message)
