# AGENTS.md — ŘOP2STL Repository Instructions

Before modifying any 3D geometry engine, mesh builder, Lečalizuj! LEČO engine/slicer, CAD SVG renderer, web UI, PHP endpoint, or QA test in this repository, **read and follow the comprehensive project skill**:

- **[.agents/skills/rop2stl/SKILL.md](.agents/skills/rop2stl/SKILL.md)**

## Non-Negotiable Quick Rules
1. **100% Watertight 2-Manifold STL**: Every generated mesh part (including every LEČO brick, plate, slope, sliced piece, standalone periscope/hatch, and print plate) MUST pass `verifyManifold()` with `watertight: true`, `boundaryEdges: 0`, `nonManifoldEdges: 0`.
2. **True 3-Part Vertical Split for Two-Story Bunkers**: Split at `zSplit = zLowerTop - tSlabLow` into `korpus` (1. dolní patro), `horniPatro` (2. horní patro with flat slab underside), and `strecha` (3. stropnice).
3. **TO Armored Element Reachability**: Every bell/cupola/turret must be reachable on foot inside the bunker from `E` or `Vý` (verified by `node tools/qa-bell-reachability.mjs`).
4. **Lečalizuj! LEČO Invariants (`legalize.js` & `legalize-slice.js`)**:
   - Enabled for ALL scales `1:48` and larger (`isLegalizeScaleAllowed(scaleDenom)` → `scaleDenom <= 48`, including custom manual scales), using trademark-free **LEČO** / **Lečalizuj!** naming in all UI, BOMs, ZIPs, and docs.
   - Every piece MUST have `>= 1` (pref. `>= 2`) stud/anti-stud connections (`zeroConn === 0`), 1-to-1 upper/lower mating (`unmatedCovered === 0`), 2D/3D stud & anti-stud containment (`outsideStuds === 0`, `exposedSockets === 0`), and adhere to `roofStuds` × `grassMound` rules.
   - Mode 2 exact slicer MUST preserve **95–105% volume (zero holes / zero dropped pieces)** including sloped/stepped/corrugated variants and separate printable periscopes (`R246`) / PAO hatch (`PK01`).
5. **PHP 4.3.8 Compatibility**: All `web/*.php` and `web/api/*.php` files MUST remain strictly PHP 4.3.8 compatible (no `??`, no `[]`, no `json_encode`, no `__DIR__`).
6. **Run All 8 QA Suites Before Commit** (and always run `qa-controls.mjs` on UI/control changes or `leco-core` updates):
   - `node tools/qa-a180.mjs`
   - `node tools/qa-lo-all.mjs`
   - `node tools/qa-to-srub.mjs`
   - `node tools/qa-lego.mjs`
   - `node tools/qa-bell-reachability.mjs`
   - `node tools/qa-legalize.mjs`
   - `node tools/qa-h40.mjs`
   - `node tools/qa-controls.mjs`
7. **Cache-Busters & Deploy**: Bump `?v=YYYYMMDDHHMM` on modified ES modules, keep `tools/deploy-ftp.py` `DEFAULT_WEB_FILES` in sync, deploy via `python tools/deploy-ftp.py`, and verify live HTTP 200.
