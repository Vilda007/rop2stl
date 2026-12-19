// qa-leco-core.mjs — Standalone QA test for generic `leco-core` (zero ŘOP2STL dependencies).
// Verifies `legalizeMesh` (Mode 1), `legalizeSliceMesh` (Mode 2, WASM & pure-JS), BOM, and ZIPs.

import { MeshBuilder } from '../web/js/leco-core/polygon-ops.js';
import { loadManifold } from '../web/js/leco-core/csg-manifold.js';
import { legalizeMesh, buildBomText, buildLegalizeZip } from '../web/js/leco-core/legalize-core.js';
import { legalizeSliceMesh, buildSlicedBomText, buildSlicedZip } from '../web/js/leco-core/legalize-slice-core.js';

let pass = 0, fail = 0;
function check(cond, msg) {
  if (cond) { pass++; console.log(`  ✓ ${msg}`); }
  else { fail++; console.error(`  ✗ FAIL: ${msg}`); }
}

// Build a generic 40 × 40 × 24 mm watertight box in mm
const box = new MeshBuilder(1e-4);
box.addBox(-20, -20, 0, 20, 20, 24);
check(box.verifyManifold().watertight, 'Generic 40×40×24 mm test box is watertight');

// Build Float32Array positionsMm for Mode 1
const posArr = new Float32Array(box.faces.length * 9);
let off = 0;
for (const [a, b, c] of box.faces) {
  const va = box.verts[a], vb = box.verts[b], vc = box.verts[c];
  posArr[off++] = va[0]; posArr[off++] = va[1]; posArr[off++] = va[2];
  posArr[off++] = vb[0]; posArr[off++] = vb[1]; posArr[off++] = vb[2];
  posArr[off++] = vc[0]; posArr[off++] = vc[1]; posArr[off++] = vc[2];
}

console.log('=== 1. MODE 1: GENERIC legalizeMesh() ===');
const kit1 = legalizeMesh(posArr, { roofStuds: true, treatAsSolid: true });
check(kit1 && kit1.totalBricks > 0, `Mode 1 produced ${kit1?.totalBricks} pieces`);
check(kit1.interlockAudit.zeroConn === 0, `Mode 1 zeroConn=0 (got ${kit1.interlockAudit.zeroConn})`);
const bom1 = buildBomText(kit1);
check(!/lego|legaliz/i.test(bom1) && /LEČO/.test(bom1), 'Mode 1 generic BOM uses LEČO (0 trademarks)');
const zip1 = buildLegalizeZip(kit1, 'test-box-leco');
check(zip1 instanceof Uint8Array && zip1.length > 100 && zip1[0] === 0x50 && zip1[1] === 0x4b, 'Mode 1 ZIP valid');

console.log('=== 2. MODE 2: GENERIC legalizeSliceMesh() (WASM + pure-JS) ===');
const csg = await loadManifold();
for (const [label, csgArg] of [['WASM', csg], ['pure-JS', null]]) {
  const kit2 = legalizeSliceMesh(box, { csg: csgArg, roofStuds: true });
  check(kit2 && kit2.totalPieces > 0, `Mode 2 (${label}) produced ${kit2?.totalPieces} pieces`);
  const allWt = kit2.pieces.every(p => p.qa.watertight);
  check(allWt, `Mode 2 (${label}) all pieces 100% watertight`);
  check(kit2.interlockAudit.unresolved === 0, `Mode 2 (${label}) unresolved=0 (got ${kit2.interlockAudit.unresolved})`);
  check(kit2.coneLogosPlaced === kit2.totalPieces, `Mode 2 (${label}) 100% Cone logos (${kit2.coneLogosPlaced}/${kit2.totalPieces})`);
  const bom2 = buildSlicedBomText(kit2);
  check(!/lego|legaliz/i.test(bom2) && /LEČO/.test(bom2), `Mode 2 (${label}) generic BOM uses LEČO (0 trademarks)`);
  const zip2 = buildSlicedZip(kit2, 'test-box-rez');
  check(zip2 instanceof Uint8Array && zip2.length > 100 && zip2[0] === 0x50 && zip2[1] === 0x4b, `Mode 2 (${label}) ZIP valid`);
}

console.log(`\nQA LECO-CORE: PASS=${pass} FAIL=${fail}`);
if (fail > 0) process.exit(1);
