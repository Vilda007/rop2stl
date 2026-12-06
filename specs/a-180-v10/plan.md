# Plan — A-180 v10

Stack: OpenSCAD CLI (parametrický `.scad` = primární zdroj tisku, download pro veřejnost)
+ Python nástroje pro deterministickou validaci (manifold3d/trimesh/numpy) + three.js viewer
(statický HTML na webu) + PHP karta (PHP 4.3.8 hosting — žádný moderní syntax).

Geometrie v10 (jednotný „kotel" dle Vildy 20:41 + REF STL):
- Footprint: rovné čelo 7,40 m; půlkruhová uši R=0,65 m na předních rozích (max šířka 8,70 [DENK]);
  rovné šikmé boky plynule zužující se k plochému týlu 4,0 m; chamfer rohů týlu.
- Odběr hloubky/šířky z REF STL řezové analýzy (tools/section-analysis.py — jediná pravda pro koty,
  provenience [REF]).
- Vchod: průchod (cavity edge → ven), 0,65 m; portálek jako zádržný step v týlní stěně.
- Střílny: otvor ve stěně ZA uchem, přibližně v polovině šířky stěny, kolmo na bok (palba po linii).
- Interiér: offset(-t_wall) na footprintu, podlaha plná (dutina od Z>0), strop otevřený.
- Střecha: offset(+roof_tol_mm) deska, Z=0, tl. dle provedení.

Rozvahy:
- `.scad` přepsat CELÝ od nuly (lekce skillu §2: dílčí replacy rozbíjejí), mrtvý duplikát hull2d zmizí.
- Validace: render → ERROR check → bbox → řezový report vs REF → printcheck (korpus + střecha).
- Viewer: `preview-a180.html` — three.js importmap CDN, model jako STL→JSON (stripped Float32),
  kóty z parametrů (data-v), přepínače korpus/střecha/skládaný.
- Web: objekt.php přepsán celkově (nové pole data + šablona), editace přes python script s assert
  (lekce skillu §5), php -l před deployem. Mirrors: web/ (repo) + web/klepeto/rop/ (deploy).
- Deploy: lftp don.cz (klepeto-web-deploy postup), curl 200 + greps, screenshot prohlídkou.

Konstity: žádná smyšlená koty (jen [REF]/[DENK]/[KST]/[≈]), žádné vision-geometrie, STL/PNG
negenerovatelné out of repo.
