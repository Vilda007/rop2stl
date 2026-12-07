# Changelog — rop2stl

Formát: každá tvarová iterace modelu A-180 = jeden záznam. Detaily a důvody viz
`docs/HISTORIE-MODELU-A-180.md`.

## 6. 12. 2026 — v11 (commit 6e8170f, live)
- **Půdorys kompletně přepracován dle Denkschriftu OKH 1941, list typ A
  (`data/denkschrift-lo37-typ-a.jpg`)** — zamítnuto „kotlové" uspořádání v9/v10 (tiskovka
  REF STL byla hloubkově i výškově deformovaná).
- Označení 180 = úhel os střílen (kolineární, vějíř 60° hor. / ±20° vert.); čelo 8,70 m
  (rovná část ~6,00 + rohové ústí; tipy ústí ~0,6 m za čelom), hloubka bloku 3,45 m,
  týlní stěna 7,40 m, meziprostor 0,65 × 0,50 vysunutý za týl, vchod 0,65 × 1,40.
- Výšky dle DENK výkresu: 0,50 + 2,15 + 0,80 = 3,45 m; střílny v bočnicích y=1,95
  (spodek cca 1,00 m nad podlahou [≈]).
- Střecha = **bullnose** (zaoblené napojení, bez ostré hrany): skok 0,34 m, inset do
  0,85 m od stěn — poměr z REF STL (0,27/2,76 ≈ 9,8 %), konsistentní s KST r≈60 cm.
- Nové nástroje: `tools/gen-profile2.py` (jediný zdroj čísel: kotvící body hw(y), loft
  střechy s earcut triangulací), `tools/build-meshes-js.py`, `tools/qa-v11.py`,
  `tools/deploy-ftp.py`; SCAD v11 kompletně přepsán; SDD `specs/a-180-v11/`.
- QA v11: korpus F=896 (bbox 8,70×3,95×2,65 m), střecha F=10236 (bbox 8,70×3,45×0,78 m),
  oba watertight + winding; ray-testy: střílny 0 křížení (průchod oběma stranami), vchod
  PROCHOD, pevná stěna 4; printcheck 3,4/16,1/7,5 mm mosty — OK bez podpor.
- Deploy: FTP backup→STOR→SIZE 6/6 OK; curl live (karta 200/0 err, viewer/meshes/STL 200);
  mirror v `~/.openclaw/workspace/web/klepeto/rop`.

## v10 (commit 0ea4470) — 6. 12. 2026 dopoledne
- Půdorys-kotel generovaný z REF STL (nástroj gen-profile, odchylka 0,02 m), vchod-průchod +
  střílny hole-check OK; web karta v10 (SVG z profilu, dims s proveniencí, historie v1–v10,
  3D viewer, STL downloads); SDD v10. **Později zamítnuto ownerem** (tvar dle tiskovky
  neodpovídal reálnému objektu; v11 → Denkschrift).

## v9 (4835379)
- Půdorys-kotel dle ownerova pohledu zespodu (20:41) — rovné čelo 7,40, zaoblená úší
  střílen, plynule zužující boky; rezová validace + vision OK. (Později zamítnuto.)

## v8.3–v8.5 (0c3ca6e, 1f91f31, e410b33)
- Geometrie dle referenčního STL (makerworld 769524) s řezovou analýzou (odchylka 0,33 m),
  orientace dle ownera 10:59/11:22 (čelo s ušima střílen), zakulacené uši.

## v7 (07bb29d)
- Wide-arrow footprint dle ownerovy fotodokumentace (8 snímků): ploché čelo + šikmá
  ramena, křídla-bloky v předních rozích, rovný týl.

## v5.2 (3e7fa1e)
- KST historická věrnost: topologie z originálního výkresu A160Z (chevron, křídla
  0,80 m výstupek, zakulacený týl R4,32), provenience každé kóty [KST]/[DENK]/[≈],
  konflikt A-160 7,40 vs 6,93 dokumentován, univerzální `ropik-a.scad` s variant param.

## v4–v5.1 (f9e0bef, 0554961)
- Korigovaná geometrie (chevron čelo, střílna křídla s boční palbou, zapuštěný portálek);
  postprocess procesní skript (LO/TO čištění + agregace).

## v1–v3
- Pilotní lichoběžníkový půdorys dle ropiky.cz SVG (schematický výkres — později
  zjištěno, že nejde o rozměrově věrný zdroj).
