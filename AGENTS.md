# AGENTS.md — ŘOP2STL Repository Instructions

Before modifying any 3D geometry engine, mesh builder, CAD SVG renderer, web UI, PHP endpoint, or QA test in this repository, **read and follow the comprehensive project skill**:

- **[.agents/skills/rop2stl/SKILL.md](.agents/skills/rop2stl/SKILL.md)**

## Non-Negotiable Quick Rules
1. **100% Watertight 2-Manifold STL**: Every generated mesh part (including every print plate and integrated LEČO output) MUST pass `verifyManifold()` with `watertight: true`, `boundaryEdges: 0`, `nonManifoldEdges: 0`.
2. **True 3-Part Vertical Split for Two-Story Bunkers**: Split at `zSplit = zLowerTop - tSlabLow` into `korpus` (1. dolní patro), `horniPatro` (2. horní patro with flat slab underside), and `strecha` (3. stropnice).
3. **TO Armored Element Reachability**: Every bell/cupola/turret must be reachable on foot inside the bunker from `E` or `Vý` (verified by `node tools/qa-bell-reachability.mjs`).
3b. **Crew Parity, Anti-Collision & Realistic Roles Rule (Osádka = počet, bez kolizí, reálné funkce)**: Across EVERY fortification engine, the number of 3D soldier figures MUST equal the object's documented historical crew size (`spec.crew.positions.length === spec.crew.count`, matching `web/data/objects/*.json`: LO vz. 37 A/B = 7, C = 2, D = 4, E = 3; LO vz. 36 C = 2 / A = 4 / B = 6; Atypy: A-šikmý/H-40/LI27/5-1242 = 7, 2P-A140 = 8, C-180/Brno-1-31 = 2, K-pozorovatelna = 3; TO pěchotní srub = 16 jednostranný / 24 oboustranný; T-S 27 = 24, T-S 28 = 22). Every soldier MUST obey **anti-collision rules** (strictly inside `roomPoly` / `lowerRoomPoly`, zero wall/partition/equipment/door clips, zero soldier-to-soldier overlap) AND hold a **realistic historical function & pose** (`gunner`, `loader`, `commander`, `ventilator`, `periscope` observer at periscopes/bells, `resting` supine on lower-floor bunks in TO barracks `Um`/`Up`), verified by `node tools/qa-crew-all.mjs` + `node tools/crew-collision-check.mjs`.
4. **Lečalizace Moved to `leco-core` (Boundary Rule)**:
   - **Nothing concerning lečalizace development belongs in `rop2stl` anymore.** The entire LEČO / Lečalizuj! engine, slicer, stud/anti-stud logic, and `leco-core` modules live in the separate repository **[`Vilda007/leco-core`](https://github.com/Vilda007/leco-core)**.
   - NEVER implement or edit lečalizace algorithms or `web/js/leco-core/*` directly in `rop2stl`; make changes in `leco-core` and sync via `python tools/sync-leco-core.py --pull`.
   - In `rop2stl`, keep only the thin ŘOP2STL UI/export adapters (`legalize.js` & `legalize-slice.js`), scale gating (`isLegalizeScaleAllowed(scaleDenom)` → `scaleDenom <= 48`), and trademark-free **LEČO** / **Lečalizuj!** naming.
5. **PHP 4.3.8 Compatibility**: All `web/*.php` and `web/api/*.php` files MUST remain strictly PHP 4.3.8 compatible (no `??`, no `[]`, no `json_encode`, no `__DIR__`).
6. **Run All QA Suites Before Commit** (and always run `qa-controls.mjs` on UI/control changes or `leco-core` sync updates):
   - `node tools/qa-a180.mjs`
   - `node tools/qa-lo-all.mjs`
   - `node tools/qa-to-srub.mjs`
   - `node tools/qa-lego.mjs`
   - `node tools/qa-bell-reachability.mjs`
   - `node tools/qa-crew-all.mjs`
   - `node tools/qa-legalize.mjs`
   - `node tools/qa-leco-core.mjs`
   - `node tools/qa-h40.mjs`
   - `node tools/qa-controls.mjs`
7. **Cache-Busters & Deploy**: Bump `?v=YYYYMMDDHHMM` on modified ES modules, keep `tools/deploy-ftp.py` `DEFAULT_WEB_FILES` in sync, deploy via `python tools/deploy-ftp.py`, and verify live HTTP 200.
8. **No Direct Commits to `main` — PR Only**: Every change (humans AND AI agents, even one-line hotfixes) goes through a feature branch + pull request. Merge ONLY after the GitHub Actions `QA` workflow is green (all four jobs), via PR merge (no force pushes, no direct pushes).
