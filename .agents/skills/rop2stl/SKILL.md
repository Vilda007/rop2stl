---
name: rop2stl
description: >-
  Comprehensive engineering guide, geometry invariants, QA procedures, PHP 4.3.8
  hosting rules, and FTP deployment runbook for the ŘOP2STL project (parametric
  3D STL & CAD SVG generator for 1935–1938 Czechoslovak fortifications). Load
  before editing any 3D engine, geometry builder, web UI, statistics endpoint,
  or QA test in this repository.
---

# ŘOP2STL — Engineering Skill & Best Practices

## 1. Architecture & Single Source of Truth (SSOT)

Every bunker type is driven by a **Single Source of Truth (SSOT)** module: one `compute*Spec(opts)` function produces ALL dimensions, coordinates, polygons, embrasures, interior walls, armored elements, and crew positions used simultaneously by:
1. The **3D watertight mesh builder** (`build*Model(spec)`) for Three.js live preview & binary STL export.
2. The **2D CAD SVG blueprint renderers** (`render*PlanSVG`, `render*PlanLowerSVG`, `render*Section1SVG`, `render*Section2SVG`).
3. The **UI metadata / dimensions table** (`web/js/app-object.js`).

### Key Directories & Files
- `web/js/leco-core/` — Shared generic LEČO core synced from `Vilda007/leco-core` (`polygon-ops.js`, `font-arial-black.js`, `bottom-stamp.js`, `cone-logo.js`, `stl-exporter.js`, `csg-manifold.js`, `legalize-core.js`, `legalize-slice-core.js`).
- `web/js/geometry/polygon-ops.js` — Re-export shim from `leco-core/polygon-ops.js` (`MeshBuilder`, earcut triangulation, `ensureCCW`/`ensureCW`, LEČO stud/socket caps, `LEGO_PLATE_MIN_H = 3.2 mm`).
- `web/js/geometry/lo37-a.js` — SSOT for LO vz. 37 Type A family (`A-120..A-220`, `N`/`Z`, `rovny`/`ll`/`lp`, flat/stepped base).
- `web/js/mesh/a180-builder.js` — 3D builder for LO vz. 37 Type A (incl. homeomorphic shear & `sliceShell` for Lečalizuj! Mode 2).
- `web/js/mesh/lo-shared.js` — Shared watertight primitives: rounded roof lofts, perforated grass caps (`addLoftedCapWithHoles`), LEČO joints, roof bell shafts (`buildRoofBellShafts`), robust lift-and-drop door hinges (`computeDoorHingeMetrics`, `addRobustDoorHingeMount`, `buildGenericArticulatedDoors`), gun tables, crew figures, bottom stamps, SVG helpers.
- `web/js/mesh/legalize.js` — **Lečalizuj! Mode 1**: fine `8.0 × 8.0 × 3.2 mm` plate-grid voxelizer & 3D running-bond multi-part LEČO packer (Bricks `9.6 mm`, Smooth Bricks, Plates `3.2 mm`, Tiles, 45° Slopes `9.6 mm` / Smooth, Low Slopes `6.4 mm`, Wedge Slopes `slope1` `3.2 mm`), constrained non-overhanging grass with periscope holes, Z=0 print-plate shelf packer, pure-JS `STORE + CRC32` ZIP archive builder.
- `web/js/mesh/legalize-slice.js` — **Lečalizuj! Mode 2**: exact analytical half-space watertight mesh slicer with topological integer-ID edge chaining (`stitchDirectedLoopsById`), per-component plane capping, union-depth vertical ray casting, signed-area sub-shell classification (`buildPolygonHierarchy`), collinear-preserving cap triangulation (`triangulateCapWatertight` + chord-anchored `collapseCollinearRing`), unified multi-story seam alignment (`korpus → horniPatro → strecha`), 2D/3D stud & anti-stud containment, separate printable periscopes (`R246`) & PAO hatch (`PK01`), and zero-connection sliver merging.
- `web/js/geometry/bottom-stamp.js` — 3-line 0.50 mm debossed Arial Black bottom stamp (`KLEPETO` / object label / `https://klepeto.kuzelovi.cz/rop/`).
- `web/js/engines/` — Modular engines registered in `registry.js`:
  - `lo37-b.js`, `lo37-c.js`, `lo37-d.js`, `lo37-e.js`, `lo36.js`, `lo37-atyp.js` (A-šikmý 10 %, C-180 Vranov, LI/27/A-140Z 2-story, K-pozorovatelna, H-40-A120 1937 open 80/180 portal & H-40-A120-PAO shaft + hinged hatch `parts.poklop`)
  - `to-srub.js` (TO Samostatný pěchotní srub — grades I–III, oboustranný/pravostranný/levostranný, 2z/1z1k/2z1k)
  - `to-konkretni.js` (7 historical TO objects: `T-S 20`, `T-S 73`, `T-S 72`, `T-S 76a`, `T-S 80`, `MJ-S 13a`, `StM-S 33`)
  - `to-tvrz.js` (`vez-ro`, `del-srub`, `vchodovy`, `zvon`)
- `web/objekt.php`, `web/js/app-object.js` — Interactive 3D configurator & STL/SVG exporter.
- `web/statistiky.php`, `web/api/stats.php` — Anonymous view & download statistics (file-backed outside deploy tree).
- `data/to-interier-parametry.json`, `docs/ANALYZA-TO-INTERIERU.md`, `docs/plany/`, `data/kst/` — Primary archival parameters & plans (never commit raw copyrighted PDFs in `data/vua/`).

---

## 2. Historical & Geometric Rules

1. **Always verify against primary plans first**: Check `docs/plany/`, `data/kst/`, `data/to-interier-parametry.json`, `docs/ANALYZA-TO-INTERIERU.md`, and `ropiky.net` before inventing geometry.
2. **Coordinate convention**:
   - `+Y` = enemy direction (front wall at `y = 0`, body extends into `-Y`).
   - `+X` = right wing, `-X` = left wing.
   - `+Z` = up; every printable part's bottom sits cleanly flat for `Z = 0` STL bed placement (handled by `stl-exporter.js`).
3. **LO vz. 37 Type A (`A-XXX`)**:
   - `XXX` is the horizontal angle between the two main embrasure firing axes (`120°..220°`).
   - `lomený` (`ll` / `lp`) means one casemate is stepped down by `-1,00 m` (4 stairs 25/25 cm); entrance R238/R239 ALWAYS enters the UPPER (`±0,00`) casemate, grenade chute `C` sits in the LOWER (`-1,00`) casemate.
4. **Weapon barrel alignment**:
   - Every gun barrel (`addGunTableAndMG`, `addCannonL1`, `addTwinMG`, `addHowitzer10cm`) MUST pass strictly through the vertical center `zAxisM` of its embrasure opening.
5. **Roof grass & earth mounds**:
   - Whenever periscopes, vents, or armored bells protrude through the roof, the separate grass cap (`parts.grass`) MUST punch clean through-holes (`addLoftedCapWithHoles` / `periscopeCutouts`) with `>= 0.25 mm` print clearance so the grass part can physically slide over them.
   - In exterior mode, rear/side embankments must blend smoothly into concrete walls without unintended protruding corners.
6. **Mandatory Scale-Bar Measurement from Blueprints (Never Eyeball Dimensions)**:
   - Whenever creating or modifying an object from raster drawings/blueprints (`docs/zdroje/`, `docs/plany/`, user-uploaded plans) that carry a graphical scale bar (`0–3 m`, `0–4 m`, `0–10 m`, etc.) without full numeric callouts, **measure pixel coordinates directly** (e.g., via Python `PIL.Image` to get `px/m` from the scale ticks and read outer width, body depth, total depth incl. shaft, wall thicknesses `tFront/tSide/tRear`, interior dimensions, and front/rear heights in meters).
   - Never guess or eyeball wall thicknesses or outer envelope dimensions.
   - Record the measured envelope in `spec.dimsM` AND add/verify an explicit 3D bounding-box check (`maxX - minX`, `maxY - minY`, `maxZ - minZ` in meters) in `tools/qa-lo-all.mjs` (section 12) so later edits cannot silently drift the object's real-world size.

---

## 3. Non-Negotiable 3D Manifold Invariants

Every exported STL part (and every `combinedMesh` / `assembledMesh`) MUST pass:
```js
const q = mesh.verifyManifold();
// REQUIRED: q.watertight === true && q.boundaryEdges === 0 && q.nonManifoldEdges === 0
```

### Common `MeshBuilder(1e-5)` Pitfalls & Mandatory Defenses
- **Vertex welding at shared edges**: `MeshBuilder` welds vertices within `1e-5 m`. Two separate solid boxes touching on an exact shared edge create `nonManifoldEdges >= 2`!
  - **Rule for interior walls (`addInteriorWallWithDoors`)**: Always apply orientation- and kind-based micro Z-offset (`zOff`) + `endTrim = 0.004 m` so perpendicular walls never share welded edges.
  - **Rule for multi-box assemblies** (stairs, brackets, corbels, plinths): Offset adjacent sub-boxes by `0.002–0.01 m` (slight intentional overlap or micro-gap) rather than exact edge-to-edge touching.
  - **Rule for foundation plinths**: Never use `insetPolygonCCW(raw, -delta)` at `z = 0` flush with `outerRing`; use centroid radial expansion + `z = 0.002..0.36`.
- **Winding rules**:
  - Outer rings MUST be `ensureCCW(...)`; holes MUST be `ensureCW(...)`.
  - `addVerticalWall(a, b, z0, z1)` produces outward normals to the RIGHT of `a → b` (outward for CCW outer rings, inward for CW hole rings).
  - `addHorizontalCap(outerCCW, holesCW, z, up)`: `up = true` for `+Z` top caps, `up = false` for `-Z` bottom caps.
  - `addRoofBottomWithJoints(roofC, outer, hKorpus, hRoof, spec, rimLegoPts, pins, extraHolesCW)` — note **8 arguments** (`pins` is arg 7, `extraHolesCW` is arg 8!).

---

## 4. Vertical Part-Splitting Rules (2-Part vs 3-Part)

- **Single-story bunkers** (`LO vz. 37 A/B/C/D/E`, `LO vz. 36`, single-floor fortress TO blocks `T-S 73/72/76a/80`, `MJ-S 13a`, `vez-ro`, `del-srub`, `vchodovy`):
  - **2 parts** in interior mode: `parts.korpus` + `parts.strecha`.
- **ALL Two-story bunkers** (`to-srub.js`, `T-S 20`, `StM-S 33`, `LI/27/A-140Z`):
  - **TRUE 3-part vertical split** at `zSplit = zLowerTop - tSlabLow` (underside of the inter-floor slab!):
    1. `parts.korpus` — **1. Dolní patro** (`zBaseBot .. zSplit`), open on top with alignment pins or LEČO studs. Contains lower walls, stairs/ladder stopping strictly below `zSplit`, and `parts.equipmentLower`.
    2. `parts.horniPatro` — **2. Horní bojové patro** (`zSplit .. hKorpus`), with a **100% flat print-bed underside at `zSplit`** containing the inter-floor slab (ceiling of lower floor!) pierced by the exact stairwell/hatch opening + bottom pin/LEČO sockets, plus upper walls, embrasures, entrance, and `parts.equipment`.
    3. `parts.strecha` — **3. Stropnice** (`hKorpus .. hTotal`), with roof bell shafts & optional removable armor sockets.
  - Why split at `zSplit` instead of `zLowerTop`? Lifting Part 2 reveals 100% of the lower floor interior AND Part 2 prints 100% flat on the build plate with ZERO overhang supports under the inter-floor slab!
  - `web/js/app-object.js` automatically shows `Horní patro na / Zvednuté horní patro / Bez horního patra / Rozstřel (3 díly)` and 3 separate STL download buttons whenever `parts.horniPatro` is present.

---

## 5. Armored Elements & Interior Reachability Invariant

1. **Roof observer shafts (`buildRoofBellShafts`)**:
   - Every TO roof slab MUST punch cylindrical observer shafts (`Ø 1,30–1,46 m`, `rInner = 0.64–0.74 m`) upward from `hKorpus` into `strecha` beneath every bell/cupola.
   - When `details.removableArmor === true`, `buildRoofBellShafts` punches through-going stepped sockets with an internal concrete seating ledge at `zLedge`, and bells/cupolas are emitted into `parts.pancir` as standalone watertight hollow castings (`buriedSkirtZ = zLedge + 0.015`).
2. **Mandatory 2D BFS Interior Reachability Rule**:
   - Every armored bell, cupola, or turret MUST lie strictly inside `roomPolyCCW` AND be **reachable on foot inside the bunker from the entrance (`E`) or fortress shaft (`Vý`)** through open doorway gaps!
   - Enforced automatically by `node tools/qa-bell-reachability.mjs` — NEVER weaken or bypass this test.

---

## 6. Functional Articulated Doors & Grilles (`R238` + `R239`)

- Enabled on interior LO vz. 37 bunkers with baffled entrance vestibules (`lo37-a`, `lo37-b`, `lo37-d`, `lo37-e`) at scales `<= 1:100` via `details.doorsGrille`.
- Uses the **Roof-Locked Asymmetric Lift-and-Drop Pintle Hinge** (`computeDoorHingeMetrics`, `addRobustDoorHingeMount`, `buildGenericArticulatedDoors` in `lo-shared.js`):
  - **Lower hinge** = solid floor-pedestal cup (`lowerDepth >= 1.60 mm`, `wallT >= 0.90 mm`, zero overhang).
  - **Upper hinge** = through-bored wall-anchored sleeve right up to `hKorpus - 0.008` with a 3-step `45°` support-free underside corbel.
  - **Pins** = sturdy `Ø 1.40–1.60 mm` (`pivotR >= 0.70 mm`), asymmetric (`botPinLen = 1.35 mm < headroom = 1.85 mm`, `topPinLen >= 3.2 mm`), printed horizontally on the flat `parts.doorsGrille` print plate for maximum shear strength.
  - **Pivot clearance**: Always offset pivot bores by `wallClr = Math.max(0.055, rIn + 0.015)` into the open vestibule/room so bores never clip into concrete walls while the outer sleeve body fuses solidly into the jamb.

---

## 7. LEČO System (`opts.lego`) & „Lečalizuj!“ Engines

### 7.1 In-Model LEČO Option (`opts.lego === true`)
- Floor studs (`addLegoFloorTop`), rim studs/sockets (`addKorpusTopRimWithJoints` / `addRoofBottomWithJoints` + `addLegoStudCap` / `addLegoSocketCap` between 1. and 2. floor), roof studs (`computeRoofLegoStuds`), and 3.2 mm-minimum grass plates (`LEGO_PLATE_MIN_H`) must ALL interlock cleanly.
- Conflicting interior equipment is automatically suppressed when `lego === true`.
- Stud exclusion cutouts (`cuts`) MUST include every periscope, vent, and armored bell/turret radius.

### 7.2 „Lečalizuj!“ (`legalize.js` & `legalize-slice.js`, see `docs/LECALIZUJ.md`)
- **Naming Policy**: Use **LEČO** / **Lečalizuj!** (`stavebnice LEČO`, `LEČO kostičky`) across all user-facing UI, BOMs, ZIPs, and docs; retain legacy JS filenames, internal symbols, and URL query fallbacks (`?legalizuj`/`?legmode`/`?legstudy`/`?lego`).
- **Scale Gating & Tooltip**: Allowed for ALL scales `1:48` and larger via `isLegalizeScaleAllowed(scaleDenom)` (`scaleDenom > 0 && scaleDenom <= 48`, including custom manual scales such as `1:24`, `1:16`). `#btn-legalize` is wrapped in `#btn-legalize-wrap` (`pointer-events: none` on `:disabled`) so the tooltip `"funguje pouze od měřítka 1:48 a výše"` remains visible even when disabled at smaller scales.
- **Strict Interlock & Containment Invariants (Both Modes)**:
  - Every generated piece MUST have `>= 1` (pref. `>= 2`) stud/anti-stud connection (`zeroConn === 0`).
  - Every upper piece covering a lower stud MUST have a matching anti-stud (`unmatedCovered === 0`).
  - Every stud's 2D base footprint MUST lie inside its piece surface (`outsideStuds === 0`), and every anti-stud's 3D cylinder MUST lie inside its piece solid volume (`exposedSockets === 0`).
  - `grassMound` × `roofStuds` 4-state rules: smooth top when `roofStuds=false`; grass fits strictly over concrete without overhanging edges, mates via studs/anti-studs, and preserves open periscope holes.
- **Mode 1 (`legalize.js`)**:
  - Uses `8.0 × 8.0 × 3.2 mm` plate-grid voxelization with Bricks (`9.6 mm`), Smooth Bricks, Plates (`3.2 mm`), Tiles, 45° Roof Slopes (`9.6 mm`) / Smooth, Low Slopes (`6.4 mm`), and Gentle Wedge Slopes (`slope1`, `6.4 → 2.6 mm`, `LEGO_WEDGE_TOE = 2.60 mm`).
  - Every canonical template (`brick`, `brick_smooth`, `plate`, `tile`, `slope45`, `slope45_smooth`, `slope2`, `slope1` in all 4 cardinal directions) MUST be 100% watertight (`bnd=0, nm=0`).
- **Mode 2 (`legalize-slice.js`)**:
  - **NEVER** hash cut-plane loop endpoints with float rounding (`Math.round(x/eps)`) — ALWAYS cache cut vertices by canonical undirected edge `{min(ia,ib), max(ia,ib)}` and chain loops by exact integer vertex ID (`stitchDirectedLoopsById`).
  - **ALWAYS** cap per-component in `clipMeshByPlane` (`extractTriangleComponents`), classify loops by signed area (`keepPositive ? area < 0 : area > 0`), and use union-depth `verticalRayHits` so overlapping sub-shells never cancel out.
  - **ALWAYS** use chord-anchored `collapseCollinearRing` (`epsDist = 1e-5`) & `triangulateCapWatertight`, plus `sliceShell` on sloped/stepped/corrugated variants (`A-180 ll/lp`, `A-sikmy`, `C1/C2-plech`) so multi-plane cuts preserve **95–105% volume** (zero holes!).
  - **ALWAYS** export separate printable periscopes (`R246`, blind slot in roof concrete + peg `pegDiam < slotDiam < grassHoleDiam`) and PAO hatch (`PK01`), align horizontal cuts to story/roof seams (`korpus → horniPatro → strecha`), and merge any zero-connection sliver.

---

## 8. Web Hosting, PHP 4.3.8 & Statistics Rules

- **Production server (`https://klepeto.kuzelovi.cz/rop/`) runs PHP 4.3.8!**
  - **FORBIDDEN in all `.php` files**: `??`, `?:`, short arrays `[]`, type hints, return types, `json_encode`/`json_decode`, `__DIR__`, `str_starts_with`/`str_contains`, anonymous functions.
  - **REQUIRED**: `array()`, `dirname(__FILE__)`, `isset(...) ? ... : ...`, hand-built JSON helpers (`jt_json` in `web/api/stats.php`).
- **ES Module Cache-Busting**:
  - Whenever modifying any file in `web/js/`, bump the `?v=YYYYMMDDHHMM` query string in all importers (`web/objekt.php`, `web/js/app-object.js`, `web/js/engines/registry.js`, and cross-imported engine/mesh files) so browsers never mix stale cached modules!
- **Download Statistics (`statParams` in `app-object.js`, `api/stats.php`, `statistiky.php`)**:
  - `cfg` MUST ALWAYS begin with the concrete model/variant code (e.g., `A-180|N|vse|1:48|interior`, `LI27-A140Z|Z|vse|1:87|interior`, `T-S-20|II|vse|1:160|interior`).
  - `api/stats.php` `clampKey` for `cfg` MUST allow `[A-Za-z0-9|=\-._:]`.
  - Keep `statistiky.php` backward-compatible with older stored entries that lacked the model prefix (`cfg_with_model`).

---

## 9. Mandatory QA & Deployment Checklist

Before EVERY commit and deployment, run ALL 7 QA suites and require **0 failures**:
```bash
node tools/qa-a180.mjs
node tools/qa-lo-all.mjs
node tools/qa-to-srub.mjs
node tools/qa-lego.mjs
node tools/qa-bell-reachability.mjs
node tools/qa-legalize.mjs
node tools/qa-leco-core.mjs
node tools/qa-h40.mjs
```

### Git & FTP Deployment
1. Never commit `.env.local`, temporary scratch/HTML files, or `data/vua/` PDFs.
2. Verify any new web file is listed in `DEFAULT_WEB_FILES` in `tools/deploy-ftp.py` (including `js/mesh/legalize.js`, `js/mesh/legalize-slice.js`, `data/objects/h-40-a120-pao.json`, `hero-preview.jpg`, `podpora-qr.jpg`).
3. Deploy via `python tools/deploy-ftp.py` (automatically creates remote backup in `../rop-ftp-backups/` and verifies uploaded `SIZE` byte-for-byte).
4. Verify live HTTP 200 and live 3D rendering on updated pages (`index.php`, `objekt.php?id=...`, `statistiky.php`).
