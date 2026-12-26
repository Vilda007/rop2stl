#!/usr/bin/env bash
# qa-all.sh — jediný pramen pravdy pro kompletní QA baterii ŘOP2STL (CI = volá skupiny tétoh skriptu).
# Volání: bash tools/qa-all.sh [all|core|geometry|csg]  (default all)
# Skupiny odpovídají 3 paralelním CI jobům v .github/workflows/qa.yml.
set -euo pipefail
cd "$(dirname "$0")/.."

GROUP="${1:-all}"

run() { echo "== $1"; node "tools/$1"; }

case "$GROUP" in
  core)
    run qa-leco-core.mjs
    run qa-a180.mjs
    run qa-a-family.mjs
    run qa-a140.mjs
    run qa-h40.mjs
    run qa-bell-reachability.mjs
    run qa-crew-all.mjs
    run qa-card-ids.mjs
    run qa-ts28-stl.mjs
    run qa-controls.mjs
    run qa-separate-embrasures.mjs
    node tools/qa-viewer.mjs --no-browser
    node --check web/js/app-object.js
    node --check web/js/app-catalog.js
    python3 tools/deploy-ftp.py --dry-run
    ;;
  geometry)
    run qa-lo-all.mjs
    run qa-to-srub.mjs
    run qa-lego.mjs
    ;;
  csg)
    run qa-legalize.mjs
    run qa-leco-engine-studs.mjs
    run qa-mold.mjs
    run qa-turf-collision.mjs
    run qa-mound-geometry.mjs
    run qa-csg-collisions.mjs
    node tools/crew-collision-check.mjs
    ;;
  all)
    # Noční/kompletní baterie: každou sadu včetně viewer QA (tiskový prohlížený)
    run qa-leco-core.mjs
    run qa-a180.mjs
    run qa-a-family.mjs
    run qa-a140.mjs
    run qa-h40.mjs
    run qa-bell-reachability.mjs
    run qa-crew-all.mjs
    run qa-card-ids.mjs
    run qa-ts28-stl.mjs
    run qa-controls.mjs
    run qa-separate-embrasures.mjs
    run qa-lo-all.mjs
    run qa-to-srub.mjs
    run qa-lego.mjs
    run qa-legalize.mjs
    run qa-leco-engine-studs.mjs
    run qa-mold.mjs
    run qa-turf-collision.mjs
    run qa-mound-geometry.mjs
    run qa-csg-collisions.mjs
    node tools/crew-collision-check.mjs
    if [ -n "${CI:-}" ]; then
      node tools/qa-viewer.mjs --ci-sample
    else
      run qa-viewer.mjs
    fi
    node --check web/js/app-object.js
    node --check web/js/app-catalog.js
    python3 tools/deploy-ftp.py --dry-run
    echo "QA BATTERY ALL GROUPS: PASS"
    ;;
  *)
    echo "Unknown group: $GROUP (use all|core|geometry|csg)" >&2
    exit 2
    ;;
esac
