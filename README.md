# rop2stl — Katalog objektů lehkého opevnění (ŘOP) s parametrickými modely pro 3D tisk

Parametrické modely československých objektů lehkého opevnění (LO vz. 36, LO vz. 37
typy A–E) s rozměry z dobových pramenů a **všímáním si tvarové pravdy v každé iteraci**,
určené pro 3D tisk v zadaném měřítku.

- **Web katalogu:** https://klepeto.kuzelovi.cz/rop (karta: `objekt.php?id=a-180`, 3D náhled: `preview-a180.html`)
- **Aktuální stav:** LO vz. 37 typ A, varianta **A-180 v11** — nasazeno a validováno (6. 12. 2026, commit `6e8170f`)
- **Dokumentace:** [docs/METODOLOGIE-A-PRAMENY.md](docs/METODOLOGIE-A-PRAMENY.md) ·
  [docs/HISTORIE-MODELU-A-180.md](docs/HISTORIE-MODELU-A-180.md) ·
  [docs/PIPELINE-A-KVALITA.md](docs/PIPELINE-A-KVALITA.md) · [CHANGELOG.md](CHANGELOG.md)

## Struktura

- `data/` — prameny (Denkschrift OKH 1941 scany, KST archiv, typové JSON) + agregované katalogy
- `scad/` — parametrické OpenSCAD skripty (jeden typ = jeden skript) — A-180 (`ropik-a.scad`)
- `renders/` — exportované STL (generované nástroji, číslované verzí) + náhledy
- `web/` — aplikace katalogu (`objekt.php` = karta, `preview-a180.html` = 3D náhled, `meshes-*.js`)
- `specs/` — SDD dokumentace jednotlivých verzí (`a-180-v10`, `a-180-v11`)
- `tools/` — generátory, QA a deploy nástroje
- `docs/` — metodologie, historie modelu, pipeline a kvalita

## Základní filosofie

1. **Tvarová pravda z primárních pramenů** (Denkschrift 1941, KST výkresy), nikdy z komerčních
   STL — tiskovky bývají proporčně deformované (více [METODOLOGIE](docs/METODOLOGIE-A-PRAMENY.md)).
2. **Jeden zdroj čísel** (`tools/gen-profile2.py` — blok PROFILE/POLY): scad, web karta
   i střecha čtou rozměry z jednoho místa; konstanty nikdy neduplikovat.
3. **Konflikty mezi prameny se uvádějí, netají** — každá kóta má provenienční štítek.
4. **Každý build = QA**: watertight/winding, ray-testy otvorů, printcheck. Bez PASS se
   nenasazuje.

## Použití

```bash
# celý build modelu A-180 v11
python3 tools/gen-profile2.py all            # PROFILE bloky do scad + střecha STL (loft)
openscad -o renders/korpus-v11.stl -D 'part="korpus"' scad/ropik-a.scad
python3 tools/qa-v11.py                      # vodotěsnost, winding, ray-testy → PASS/FAIL

# web karta + 3D náhled
python3 tools/build-objekt.php.py && php8.4 -l web/objekt.php
python3 tools/build-meshes-js.py

# ostatní měřítka: SCALE = 1000/87 → 144 (N), 72, 48, 35; provedení sedadel: konst. v gen-profile2
```

## Stav

- [x] Pilot: LO vz. 37 typ A — varianta **A-180 v11** (Denkschrift půdorys, bullnose střecha,
      oddělávací deska, interiér s meziprostorem a střílnovými tunely)
- [x] QA pipeline (qa-v11.py) + deploy pipeline (FTP + curl + push)
- [ ] Docílení tvarového souhlasu ownera (v11.1 — viz docs/HISTORIE "Otevřené body")
- [ ] Typy B, C, D, E; LO vz. 36; atypy; plánované varianty
- [ ] Střílnové šachty, periskopický komínek, vnitřní vybavení
