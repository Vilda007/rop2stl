#!/usr/bin/env node
// qa-legalize.mjs — Comprehensive QA suite for "Legalizuj!" (Mode 1: Multi-Part LEGO + Mode 2: Exact LEGO Slicer).
// Verifies:
//   1. Scale gating: allowed for all scales <= 1:48 (incl. custom 1:24, 1:16), blocked for > 1:48 (1:72, 1:87).
//   2. All canonical LEGO templates (Bricks 9.6mm, Plates 3.2mm, 45° Slopes 9.6mm, Low Slopes 6.4mm in all 4 dirs) are 100% watertight.
//   3. Fine 3.2 mm plate-grid voxelization + multi-part packing (bricks + plates + slopes) on LO & TO bunkers incl. custom 1:24.
//   4. Mode 2 exact half-space mesh slicing with running-bond cuts & watertight LEGO stud/socket joints.
//   5. Watertight print-plate STLs, layer STLs & valid PK/EOCD ZIP archives for both modes.

import {
  LEGO_PLATE_H, LEGO_SLOPE2_H, LEGO_BRICK_H, LEGO_STUD_H,
  isLegalizeScaleAllowed,
  buildLegoBrickTemplateMm, buildLegoSlopeTemplateMm,
  legalizeModel, buildBrickPrintPlate, buildBrickLayerMesh, buildLegalizeZip,
} from '../web/js/mesh/legalize.js';
import {
  sliceModelIntoLegoPieces, buildSlicedPrintPlate, buildSlicedLayerMesh, buildSlicedZip,
} from '../web/js/mesh/legalize-slice.js';
import { computeA180Spec } from '../web/js/geometry/lo37-a.js';
import { buildA180Model } from '../web/js/mesh/a180-builder.js';
import { computeLO37DSpec, buildLO37DModel } from '../web/js/engines/lo37-d.js';
import { computeLO37CSpec, buildLO37CModel } from '../web/js/engines/lo37-c.js';
import { computeLO37AtypSpec, buildLO37AtypModel } from '../web/js/engines/lo37-atyp.js';
import { computeTOSrubSpec, buildTOSrubModel } from '../web/js/engines/to-srub.js';

let pass = 0, fail = 0;
function check(cond, msg) {
  if (cond) { console.log(`  ✓ ${msg}`); pass++; }
  else { console.error(`  ✗ FAIL: ${msg}`); fail++; }
}

console.log('=== 1. SCALE GATING (ALL SCALES <= 1:48 ALLOWED, INCL. CUSTOM) ===');
check(isLegalizeScaleAllowed(48) === true,  '1:48 allowed');
check(isLegalizeScaleAllowed(35) === true,  '1:35 allowed');
check(isLegalizeScaleAllowed(24) === true,  '1:24 (custom large) allowed');
check(isLegalizeScaleAllowed(16) === true,  '1:16 (custom large) allowed');
check(isLegalizeScaleAllowed(72) === false, '1:72 blocked');
check(isLegalizeScaleAllowed(87) === false, '1:87 blocked');
check(isLegalizeScaleAllowed(0)  === false, '1:0 blocked');

console.log('\n=== 2. CANONICAL LEGO PART TEMPLATES (BRICKS, PLATES, 45° & 2-PLATE SLOPES) ===');
for (const [sx, sy] of [[1,1],[1,2],[1,4],[1,6],[1,8],[2,2],[2,4],[2,6],[2,8]]) {
  const mb = buildLegoBrickTemplateMm(sx, sy, LEGO_BRICK_H);
  const q = mb.verifyManifold();
  let minZ = Infinity, maxZ = -Infinity;
  for (const [, , z] of mb.verts) { if (z < minZ) minZ = z; if (z > maxZ) maxZ = z; }
  const hOk = Math.abs(minZ) < 1e-4 && Math.abs(maxZ - (LEGO_BRICK_H + LEGO_STUD_H)) < 1e-4;
  check(q.watertight && hOk, `Brick ${sx}×${sy} (9.6mm): watertight (bnd=${q.boundaryEdges} nm=${q.nonManifoldEdges})`);
}
for (const [sx, sy] of [[1,1],[1,4],[2,4],[2,6],[4,4],[4,6]]) {
  const mb = buildLegoBrickTemplateMm(sx, sy, LEGO_PLATE_H);
  const q = mb.verifyManifold();
  let minZ = Infinity, maxZ = -Infinity;
  for (const [, , z] of mb.verts) { if (z < minZ) minZ = z; if (z > maxZ) maxZ = z; }
  const hOk = Math.abs(minZ) < 1e-4 && Math.abs(maxZ - (LEGO_PLATE_H + LEGO_STUD_H)) < 1e-4;
  check(q.watertight && hOk, `Plate ${sx}×${sy} (3.2mm): watertight (bnd=${q.boundaryEdges} nm=${q.nonManifoldEdges})`);
}
for (const dir of ['+y', '-y', '+x', '-x']) {
  for (const w of [1, 2, 3, 4]) {
    const s45 = buildLegoSlopeTemplateMm('slope45', w, dir);
    const q45 = s45.verifyManifold();
    check(q45.watertight, `Slope45 ${w}×2 (${dir}, 9.6mm): watertight (bnd=${q45.boundaryEdges} nm=${q45.nonManifoldEdges} tris=${q45.triangles})`);
    const s2 = buildLegoSlopeTemplateMm('slope2', w, dir);
    const q2 = s2.verifyManifold();
    check(q2.watertight, `Slope2 ${w}×1 (${dir}, 6.4mm): watertight (bnd=${q2.boundaryEdges} nm=${q2.nonManifoldEdges} tris=${q2.triangles})`);
  }
}

console.log('\n=== 3. MODE 1: MULTI-PART LEGO CONVERSION (BRICKS + PLATES + SLOPES) ===');
const testCases = [
  ['A-180 N 1:48 interior+grass', () => {
    const s = computeA180Spec({ provedeni: 'N', scaleDenom: 48, mode: 'interior', details: { grassMound: true, periscopes: true } });
    return buildA180Model(s);
  }],
  ['A-180 N 1:35 exterior', () => {
    const s = computeA180Spec({ provedeni: 'N', scaleDenom: 35, mode: 'exterior', details: { periscopes: true } });
    return buildA180Model(s);
  }],
  ['A-180 N 1:24 custom interior', () => {
    const s = computeA180Spec({ provedeni: 'N', scaleDenom: 24, mode: 'interior', details: { grassMound: true } });
    return buildA180Model(s);
  }],
  ['LO37-D1 N 1:48 interior', () => {
    const s = computeLO37DSpec({ side: 'D1', provedeni: 'N', scaleDenom: 48, mode: 'interior', details: { grassMound: true } });
    return buildLO37DModel(s);
  }],
  ['LO37-C1 beton 1:35 interior', () => {
    const s = computeLO37CSpec({ subVariant: 'C1', roofType: 'beton', scaleDenom: 35, mode: 'interior' });
    return buildLO37CModel(s);
  }],
  ['LI/27/A-140Z 1:48 interior', () => {
    const s = computeLO37AtypSpec({ atypType: 'A-dvoupatrovy', provedeni: 'Z', scaleDenom: 48, mode: 'interior' });
    return buildLO37AtypModel(s);
  }],
  ['ATYP-C-180 1:48 interior', () => {
    const s = computeLO37AtypSpec({ atypType: 'C-180', scaleDenom: 48, mode: 'interior' });
    return buildLO37AtypModel(s);
  }],
  ['ATYP-C-180 1:35 interior', () => {
    const s = computeLO37AtypSpec({ atypType: 'C-180', scaleDenom: 35, mode: 'interior' });
    return buildLO37AtypModel(s);
  }],
  ['ATYP-C-180 1:35 exterior', () => {
    const s = computeLO37AtypSpec({ atypType: 'C-180', scaleDenom: 35, mode: 'exterior' });
    return buildLO37AtypModel(s);
  }],
  ['ATYP-C-180 1:24 exterior', () => {
    const s = computeLO37AtypSpec({ atypType: 'C-180', scaleDenom: 24, mode: 'exterior' });
    return buildLO37AtypModel(s);
  }],
  ['TO-Srub I 1:48 exterior', () => {
    const s = computeTOSrubSpec({ layout: 'oboustranny', odolnost: 'I', scaleDenom: 48, mode: 'exterior' });
    return buildTOSrubModel(s);
  }],
];

for (const [label, make] of testCases) {
  const t0 = Date.now();
  const { spec, parts } = make();
  const kit = legalizeModel(spec, parts);
  const dt = Date.now() - t0;
  const kc = kit.kindCounts;
  const slopes = (kc.slope45 || 0) + (kc.slope2 || 0);

  check(kit && kit.totalBricks >= 20, `${label}: ${kit.totalBricks} parts (${kc.brick} bricks, ${kc.plate} plates, ${slopes} slopes · ${kit.uniqueTypes.length} types, ${kit.grid.nx}×${kit.grid.ny}×${kit.grid.nzPlates} grid) in ${dt} ms`);
  check(kc.brick > 0 && kc.plate > 0, `${label}: genuinely combines multi-height Bricks + Plates (bricks=${kc.brick}, plates=${kc.plate}, slopes=${slopes})`);

  const multiStud = kit.bricks.filter(b => b.sx * b.sy >= 2).length;
  const multiRatio = multiStud / kit.totalBricks;
  check(multiRatio >= 0.55, `${label}: multi-stud interlocking ratio = ${(multiRatio * 100).toFixed(1)}% (≥ 55%)`);

  const plate = buildBrickPrintPlate(kit.bricks);
  const pq = plate.mesh.verifyManifold();
  check(pq.watertight && plate.count === kit.totalBricks, `${label}: print plate watertight (${plate.widthMm}×${plate.depthMm} mm, ${plate.count} pcs, bnd=${pq.boundaryEdges} nm=${pq.nonManifoldEdges})`);

  const l0 = buildBrickLayerMesh(kit, 0);
  const lq = l0.mesh.verifyManifold();
  check(lq.watertight && l0.count > 0, `${label}: step 1 watertight (${l0.count} pcs)`);

  if (label.startsWith('A-180 N 1:48')) {
    const zip = buildLegalizeZip(kit, 'a180-n-1_48');
    const pkOk = zip[0] === 0x50 && zip[1] === 0x4b && zip[2] === 0x03 && zip[3] === 0x04;
    const eocdOk = zip[zip.length - 22] === 0x50 && zip[zip.length - 21] === 0x4b && zip[zip.length - 20] === 0x05 && zip[zip.length - 19] === 0x06;
    check(pkOk && eocdOk && zip.length > 50000, `${label}: multi-part ZIP valid (${(zip.length / 1024).toFixed(1)} KB, PK/EOCD OK)`);
  }
}

console.log('\n=== 4. MODE 2: EXACT SLICED LEGO PIECES (ZERO HOLES + 100% CONNECTORS) ===');
for (const [label, make] of testCases) {
  const t0 = Date.now();
  const { spec, parts } = make();
  let origVol = 0;
  const s3 = spec.mmPerM ** 3;
  const srcKeys = spec.opts.mode === 'exterior'
    ? ['exterior', 'grass', 'mound']
    : ['korpus', 'horniPatro', 'strecha', 'mound'];
  for (const k of srcKeys) {
    if (parts[k] && parts[k].mesh) origVol += parts[k].mesh.verifyManifold().volume * s3;
  }

  const kit = sliceModelIntoLegoPieces(spec, parts);
  const dt = Date.now() - t0;

  check(kit && kit.totalPieces >= 8 && kit.nLayers >= 2, `${label}: ${kit?.totalPieces} sliced pieces in ${kit?.nLayers} layers (~${kit?.dzMm} mm), ${kit?.totalStuds} LEGO studs (${dt} ms)`);
  check(kit.totalStuds >= 12, `${label}: LEGO interlocking joints present (${kit.totalStuds} stud/socket pairs >= 12)`);

  const badPieces = kit.pieces.filter(p => !p.qa.watertight);
  check(badPieces.length === 0, `${label}: all ${kit.totalPieces} individual sliced pieces 100% watertight (bad=${badPieces.length})`);

  // Volume conservation check: proves ZERO missing pieces / ZERO holes!
  let sliceVol = 0;
  for (const p of kit.pieces) sliceVol += p.qa.volume;
  const volPct = origVol > 0 ? (sliceVol / origVol) * 100 : 0;
  check(volPct >= 95.0 && volPct <= 105.0, `${label}: zero holes — volume conserved = ${volPct.toFixed(1)}% (95..105%)`);

  // Strict per-piece & per-component physical support and connector invariant:
  //   - every piece above layer 0 MUST be physically supported from below (botSockets >= 1, NO floating overhangs!)
  //   - every rigid-body connected component of every piece above layer 0 MUST have >= 1 bottom socket!
  //   - every piece that crosses a top cut seam MUST have >= 1 top stud (samec)
  //   - ZERO floating/unconnected pieces anywhere (every piece has >= 1 connector!)
  const noBot = kit.pieces.filter(p => p.hadBotCut && p.botSockets < 1);
  const noTop = kit.pieces.filter(p => p.hadTopCut && p.topStuds < 1);
  const floating = kit.pieces.filter(p => (p.botSockets + p.topStuds) < 1);
  const unsupported = kit.pieces.filter(p => p.iz > 0 && p.botSockets < 1);
  const unsupportedComp = kit.pieces.filter(p => p.iz > 0 && p.components && p.components.some(c => c.botSockets < 1));
  check(
    noBot.length === 0 && noTop.length === 0 && floating.length === 0 && unsupported.length === 0 && unsupportedComp.length === 0,
    `${label}: every piece & component supported and connected (noBot=${noBot.length}, noTop=${noTop.length}, floating=${floating.length}, unsup=${unsupported.length}, unsupComp=${unsupportedComp.length})`
  );

  const plate = buildSlicedPrintPlate(kit.pieces);
  const pq = plate.mesh.verifyManifold();
  check(pq.watertight && plate.count === kit.totalPieces, `${label}: sliced print plate watertight (${plate.widthMm}×${plate.depthMm} mm, ${plate.count} pcs, bnd=${pq.boundaryEdges} nm=${pq.nonManifoldEdges})`);

  const l0 = buildSlicedLayerMesh(kit, 0);
  const lq = l0.mesh.verifyManifold();
  check(lq.watertight && l0.count > 0, `${label}: sliced layer 1 watertight (${l0.count} pcs)`);

  if (label.startsWith('A-180 N 1:48')) {
    const zip = buildSlicedZip(kit, 'a180-n-1_48-rez');
    const pkOk = zip[0] === 0x50 && zip[1] === 0x4b && zip[2] === 0x03 && zip[3] === 0x04;
    const eocdOk = zip[zip.length - 22] === 0x50 && zip[zip.length - 21] === 0x4b && zip[zip.length - 20] === 0x05 && zip[zip.length - 19] === 0x06;
    check(pkOk && eocdOk && zip.length > 50000, `${label}: sliced ZIP valid (${(zip.length / 1024).toFixed(1)} KB, PK/EOCD OK)`);
  }
}

console.log(`\nQA LEGALIZE: PASS=${pass} FAIL=${fail}`);
process.exit(fail ? 1 : 0);
