# A-180 v11 — plan (implementace)

## Architektura
- **tools/gen-profile2.py** = jediný pravda-zdroj čísel (zapisuje 3 bloky do `scad/ropik-a.scad`
  mezi značky, celé bloky, ne replacy-edity; lekce §§2/5):
  - `PROFILE-BEGIN/END`: tabulka [x od čela (m), polovina šířky (m)] ~34 stanic — pro SVG karty
    a čtenáře; PLUS `POLY-BEGIN/END`: uzavřený outline polygon (celý, včetně meziprostoru).
  - `LAYERS-BEGIN/END`: vertíky/faces pro `polyhedron()` střechy — vrstvy z 2.655 → 3.45
    (inset 0,85·t²), spodní „lid" na 2.655 (outset −0? spodek = full outline), svačeno na
    1:87 (mm) — SCAD pracuje v mm.
- **scad/ropik-a.scad** v11 (celý přepis):
  - `korpus`: difference( linear_extrude(POLY, 265 mm) [+ meziprostor koridor drží], vchod_box,
    střílna_boxy×2 ) — koridor = MEZI polygon (koridor jako DÍL korpusu: koridor samostatný
    extrude (mez wall) dle plánu; otvory: vchod 0,65×1,40 tílní stěnou (protísek), střílny
    0,30×0,30, spodek 1,00 nad podlahou (podlaha = 0,50 → otvor z 1,50..1,80), y střed 1,95.
  - `strecha`: polyhedron(LAYERS).
- **build**: `openscad -o renders/korpus-v11.stl -D scale=1` … (jako v10); assert watertight/winding.
- **meshes-a180.js**: dřívější generátor z STL (web/meshes gen) → regenerovat z v11 STL.
- **build-objekt.php.py**: čte PROFILE blok z scad → SVG + dims v11.

## Rozhodnutí
- Meziprostor: koridor je díl korpusu (steny koridoru = 0,15 [≈]) — vchod střílna neřešíme (pilot).
- Střílny: průchozí sloty (celá šířka bočnice — jako REF print) — test ray PROCHOD.
- REF (makerworld) = jen tvar střechy/bullnose poměr; půdorys ZDENK. Konflikty na kartě.
- 1:87 jako v9/v10 (REF kalibrace 1:82,9 → na kartě poznámka).
## Rizika
- polyhedron winding: všechna faces CCW venku (assert trimesh po buildu; lekce winding/watertight).
- meziprostor + vchod + střílny = 3 boolean díry v korpusu — hole-check potvrdí.
