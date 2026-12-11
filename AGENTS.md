# AGENTS.md — ŘOP2STL Repository Instructions

Before modifying any 3D geometry engine, mesh builder, CAD SVG renderer, web UI, PHP endpoint, or QA test in this repository, **read and follow the comprehensive project skill**:

- **[.agents/skills/rop2stl/SKILL.md](.agents/skills/rop2stl/SKILL.md)**

## Non-Negotiable Quick Rules
1. **100% Watertight 2-Manifold STL**: Every generated mesh part MUST pass `verifyManifold()` with `watertight: true`, `boundaryEdges: 0`, `nonManifoldEdges: 0`.
2. **True 3-Part Vertical Split for Two-Story Bunkers**: Split at `zSplit = zLowerTop - tSlabLow` into `korpus` (1. dolní patro), `horniPatro` (2. horní patro with flat slab underside), and `strecha` (3. stropnice).
3. **TO Armored Element Reachability**: Every bell/cupola/turret must be reachable on foot inside the bunker from `E` or `Vý` (verified by `node tools/qa-bell-reachability.mjs`).
4. **PHP 4.3.8 Compatibility**: All `web/*.php` and `web/api/*.php` files MUST remain strictly PHP 4.3.8 compatible (no `??`, no `[]`, no `json_encode`, no `__DIR__`).
5. **Run All QA Suites Before Commit**:
   - `node tools/qa-a180.mjs`
   - `node tools/qa-lo-all.mjs`
   - `node tools/qa-to-srub.mjs`
   - `node tools/qa-lego.mjs`
   - `node tools/qa-bell-reachability.mjs`
6. **Cache-Busters & Deploy**: Bump `?v=YYYYMMDDHHMM` on modified ES modules, keep `tools/deploy-ftp.py` `DEFAULT_WEB_FILES` in sync, deploy via `python tools/deploy-ftp.py`, and verify live HTTP 200.
