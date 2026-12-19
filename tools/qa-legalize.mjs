#!/usr/bin/env node
// qa-legalize.mjs — Comprehensive QA suite for "Lečalizuj!" (Mode 1: Multi-Part LEČO + Mode 2: Exact LEČO Slicer).
// Verifies:
//   1. Scale gating: allowed for all scales <= 1:48 (incl. custom 1:24, 1:16), blocked for > 1:48 (1:72, 1:87).
//   2. All canonical LEČO templates (Bricks 9.6mm, Smooth Bricks, Plates 3.2mm, Tiles, 45° Slopes 9.6mm / Smooth, Low Slopes 6.4mm, Gentle Wedges slope1 3.2mm) are 100% watertight.
//   3. Fine 3.2 mm plate-grid voxelization + multi-part packing, zeroConn=0, unmatedCovered=0, trademark-free BOM/ZIP.
//   4. Mode 2 exact half-space slicing (incl. lomené ll/lp, A-sikmy, C1-plech), 95–105% volume, 1:1 interlock, 2D/3D containment, 4-state grass×roofStuds, and separate periscopes R246.
//   5. Shrinkage-compensation sliders, watertight print-plate STLs, layer STLs & valid PK/EOCD ZIP archives for both modes.

import {
  LEGO_PLATE_H, LEGO_SLOPE2_H, LEGO_BRICK_H, LEGO_STUD_H,
  LEGO_STUD_DIAM_DEFAULT, LEGO_SOCK_DIAM_DEFAULT, LEGO_CALIB_DIAMS,
  isLegalizeScaleAllowed, normalizeLegoFit,
  buildLegoPartTemplateMm, buildLegoBrickTemplateMm, buildLegoSlopeTemplateMm,
  buildLegoCalibrationTileMm, buildLegoCalibrationPlateMm,
  legalizeModel, buildBrickPrintPlate, buildBrickLayerMesh, buildBomText, buildLegalizeZip,
} from '../web/js/mesh/legalize.js';
import {
  sliceModelIntoLegoPieces, buildSlicedPrintPlate, buildSlicedLayerMesh, buildSlicedBomText, buildSlicedZip,
} from '../web/js/mesh/legalize-slice.js';
import { loadManifold, unionMbToManifold, createCsgScope, measureSolidOverlap, countMeshShells } from '../web/js/mesh/csg-manifold.js';
import { meshToBinarySTL } from '../web/js/mesh/stl-exporter.js';
import { computeA180Spec } from '../web/js/geometry/lo37-a.js';
import { buildA180Model } from '../web/js/mesh/a180-builder.js';
import { computeLO37DSpec, buildLO37DModel } from '../web/js/engines/lo37-d.js';
import { computeLO37CSpec, buildLO37CModel } from '../web/js/engines/lo37-c.js';
import { computeLO37AtypSpec, buildLO37AtypModel } from '../web/js/engines/lo37-atyp.js';
import { computeTOSrubSpec, buildTOSrubModel } from '../web/js/engines/to-srub.js';

const wasm = await loadManifold();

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

console.log('\n=== 2. CANONICAL LEČO PART TEMPLATES (BRICKS, SMOOTH BRICKS, PLATES, TILES, 45° / LOW / WEDGE SLOPES) ===');
for (const [sx, sy] of [[1,1],[1,2],[1,4],[1,6],[1,8],[2,2],[2,4],[2,6],[2,8]]) {
  const mb = buildLegoPartTemplateMm('brick', sx, sy, '+y');
  const q = mb.verifyManifold();
  let minZ = Infinity, maxZ = -Infinity;
  for (const [, , z] of mb.verts) { if (z < minZ) minZ = z; if (z > maxZ) maxZ = z; }
  const hOk = Math.abs(minZ) < 1e-4 && Math.abs(maxZ - (LEGO_BRICK_H + LEGO_STUD_H)) < 1e-4;
  check(q.watertight && hOk, `Brick ${sx}×${sy} (9.6mm): watertight (bnd=${q.boundaryEdges} nm=${q.nonManifoldEdges})`);

  const ms = buildLegoPartTemplateMm('brick_smooth', sx, sy, '+y');
  const qs = ms.verifyManifold();
  let maxZS = -Infinity;
  for (const [, , z] of ms.verts) { if (z > maxZS) maxZS = z; }
  check(qs.watertight && Math.abs(maxZS - LEGO_BRICK_H) < 1e-4, `BrickSmooth ${sx}×${sy} (9.6mm): watertight smooth top`);
}
for (const [sx, sy] of [[1,1],[1,4],[2,4],[2,6],[4,4],[4,6]]) {
  const mb = buildLegoPartTemplateMm('plate', sx, sy, '+y');
  const q = mb.verifyManifold();
  let minZ = Infinity, maxZ = -Infinity;
  for (const [, , z] of mb.verts) { if (z < minZ) minZ = z; if (z > maxZ) maxZ = z; }
  const hOk = Math.abs(minZ) < 1e-4 && Math.abs(maxZ - (LEGO_PLATE_H + LEGO_STUD_H)) < 1e-4;
  check(q.watertight && hOk, `Plate ${sx}×${sy} (3.2mm): watertight (bnd=${q.boundaryEdges} nm=${q.nonManifoldEdges})`);

  const mt = buildLegoPartTemplateMm('tile', sx, sy, '+y');
  const qt = mt.verifyManifold();
  let maxZT = -Infinity;
  for (const [, , z] of mt.verts) { if (z > maxZT) maxZT = z; }
  check(qt.watertight && Math.abs(maxZT - LEGO_PLATE_H) < 1e-4, `Tile ${sx}×${sy} (3.2mm): watertight smooth top`);
}
for (const dir of ['+y', '-y', '+x', '-x']) {
  for (const w of [1, 2, 3, 4]) {
    for (const kind of ['slope45', 'slope45_smooth', 'slope2', 'slope1']) {
      const sm = buildLegoSlopeTemplateMm(kind, w, dir);
      const qm = sm.verifyManifold();
      check(qm.watertight, `${kind} ${w} (${dir}): watertight (bnd=${qm.boundaryEdges} nm=${qm.nonManifoldEdges} tris=${qm.triangles})`);
    }
  }
}

console.log('\n=== 3. MODE 1: MULTI-PART LEČO CONVERSION (BRICKS + PLATES + SMOOTH + SLOPES/WEDGES) ===');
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
  const slopes = (kc.slope45 || 0) + (kc.slope45_smooth || 0) + (kc.slope2 || 0) + (kc.slope1 || 0);
  const bricksTotal = (kc.brick || 0) + (kc.brick_smooth || 0);
  const platesTotal = (kc.plate || 0) + (kc.tile || 0);

  check(kit && kit.totalBricks >= 20, `${label}: ${kit.totalBricks} parts (${bricksTotal} bricks, ${platesTotal} plates/tiles, ${slopes} slopes · ${kit.uniqueTypes.length} types, ${kit.grid.nx}×${kit.grid.ny}×${kit.grid.nzPlates} grid) in ${dt} ms`);
  check(bricksTotal > 0 && platesTotal > 0, `${label}: genuinely combines multi-height Bricks + Plates (bricks=${bricksTotal}, plates=${platesTotal}, slopes=${slopes})`);
  check(kit.interlockAudit.zeroConn === 0, `${label}: every Mode 1 piece has >=1 interlock connection (zeroConn=${kit.interlockAudit.zeroConn})`);

  const bom1 = buildBomText(kit);
  check(!/lego|legaliz/i.test(bom1) && /LEČO/.test(bom1) && /LEČALIZUJ/i.test(bom1), `${label}: Mode 1 BOM uses LEČO/Lečalizuj (0 trademarks)`);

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

console.log('\n=== 4. MODE 2: EXACT SLICED LEČO PIECES (ZERO HOLES + 1:1 INTERLOCK + 2D/3D CONTAINMENT) ===');
function refVolMm3(spec, parts) {
  const scope = createCsgScope();
  try {
    const meshes = [];
    if (spec.opts.mode === 'exterior') {
      if (parts.exterior?.mesh) meshes.push(parts.exterior.mesh);
    } else if (parts.sliceShell?.mesh) {
      meshes.push(parts.sliceShell.mesh);
    } else {
      for (const k of ['korpus', 'horniPatro', 'strecha']) {
        if (parts[k]?.mesh) meshes.push(parts[k].mesh);
      }
    }
    if (parts.grass?.mesh) meshes.push(parts.grass.mesh);
    if (parts.mound?.mesh) meshes.push(parts.mound.mesh);
    let v = 0;
    for (const m of meshes) v += unionMbToManifold(wasm, m, spec.mmPerM, scope, 0.01).volume();
    return v;
  } finally {
    scope.dispose();
  }
}

const mode2Cases = [
  ...testCases,
  ['A-180 ll N 1:48 interior+grass', () => {
    const s = computeA180Spec({ provedeni: 'N', scaleDenom: 48, mode: 'interior', slope: { isLomeny: true, side: 'L' }, details: { grassMound: true, periscopes: true } });
    return buildA180Model(s);
  }],
  ['A-sikmy 10% N 1:48 interior+grass', () => {
    const s = computeLO37AtypSpec({ atypType: 'A-sikmy', provedeni: 'N', scaleDenom: 48, mode: 'interior', details: { grassMound: true, periscopes: true } });
    return buildLO37AtypModel(s);
  }],
  ['LO37-C1 plech 1:48 interior+grass', () => {
    const s = computeLO37CSpec({ subVariant: 'C1', roofType: 'plech', scaleDenom: 48, mode: 'interior', details: { grassMound: true, periscopes: true } });
    return buildLO37CModel(s);
  }],
  ['A-180 N 1:35 interior+grass (no thin floor wafer)', () => {
    const s = computeA180Spec({ provedeni: 'N', scaleDenom: 35, mode: 'interior', details: { grassMound: true, periscopes: true } });
    return buildA180Model(s);
  }],
  ['A-180 Z 1:35 interior+grass (no thin floor wafer)', () => {
    const s = computeA180Spec({ provedeni: 'Z', scaleDenom: 35, mode: 'interior', details: { grassMound: true, periscopes: true } });
    return buildA180Model(s);
  }],
];

for (const [label, make] of mode2Cases) {
  const t0 = Date.now();
  const { spec, parts } = make();
  const origVol = refVolMm3(spec, parts);

  const kit = sliceModelIntoLegoPieces(spec, parts);
  const dt = Date.now() - t0;

  // (issue #7) C1 plech: rotovaný oblouk (hřeben v ose střílny) dává kompaktnější LEČO kit — 3 díly / 2 vrstvy / 20 čepů je plnohodnotné
  const minPieces = label.includes('C1 plech') ? 3 : 5;
  check(kit && kit.totalPieces >= minPieces && kit.nLayers >= 2, `${label}: ${kit?.totalPieces} sliced pieces in ${kit?.nLayers} layers (~${kit?.dzMm} mm), ${kit?.totalStuds} LEČO studs (${dt} ms)`);
  check(kit.totalStuds >= 12, `${label}: LEČO interlocking joints present (${kit.totalStuds} stud/socket pairs >= 12)`);

  const badPieces = kit.pieces.filter(p => !p.qa.watertight);
  check(badPieces.length === 0, `${label}: all ${kit.totalPieces} individual sliced pieces 100% watertight (bad=${badPieces.length})`);

  let sliceVol = 0;
  for (const p of kit.pieces) sliceVol += p.qa.volume;
  const volPct = origVol > 0 ? (sliceVol / origVol) * 100 : 0;
  check(volPct >= 95.0 && volPct <= 105.0, `${label}: zero holes — volume conserved = ${volPct.toFixed(1)}% (95..105%)`);

  const a = kit.interlockAudit;
  const structPieces = kit.pieces.filter(p => p.role !== 'periscope' && p.role !== 'hatch');
  const noBot = structPieces.filter(p => p.hadBotCut && p.botSockets < 1);
  const noTop = structPieces.filter(p => p.hadTopCut && p.topStuds < 1);
  const noLogo = structPieces.filter(p => !p.coneLogo);
  const multiBody = structPieces.filter(p => (p.components || []).length !== 1);
  const thinPcs = structPieces.filter(p => Math.min(p.wMm, p.dMm) < 5.7 || Math.max(p.wMm, p.dMm) < 7.5 || p.hMm < 2.8);
  check(
    noBot.length === 0 && noTop.length === 0 && a.zeroConn === 0 && a.unmatedCovered === 0 && a.outsideStuds === 0 && a.exposedSockets === 0,
    `${label}: interlock & containment OK (noBot=${noBot.length}, noTop=${noTop.length}, zero=${a.zeroConn}, unm=${a.unmatedCovered}, outS=${a.outsideStuds}, expS=${a.exposedSockets})`
  );
  check(
    noLogo.length === 0 && kit.coneLogosPlaced === structPieces.length && multiBody.length === 0 && thinPcs.length === 0,
    `${label}: 100% Traffic Cone logos (${kit.coneLogosPlaced}/${structPieces.length}), single-body=${multiBody.length === 0}, min-dims OK (thin=${thinPcs.length})`
  );

  const bom2 = buildSlicedBomText(kit);
  check(!/lego|legaliz/i.test(bom2) && /LEČO/.test(bom2) && /LEČALIZUJ/i.test(bom2), `${label}: Mode 2 BOM uses LEČO/Lečalizuj (0 trademarks)`);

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

console.log('\n=== 5. ROOF STUDS × GRASS MOUND MATRIX + SEPARATE PERISCOPES R246 ===');
{
  for (const grassMound of [false, true]) {
    for (const roofStuds of [false, true]) {
      const s = computeA180Spec({ provedeni: 'N', scaleDenom: 48, mode: 'interior', details: { grassMound, periscopes: true } });
      const { parts } = buildA180Model(s);

      // Mode 1: zeroConn=0, grass present iff grassMound, smooth top kinds when roofStuds=false
      const k1 = legalizeModel(s, parts, { roofStuds });
      const grass1 = k1.bricks.filter(b => b.mat === 'grass');
      const concreteXs = k1.bricks.filter(b => b.mat === 'concrete').map(b => [b.ix, b.ix + b.sx]);
      const cMinIx = Math.min(...concreteXs.map(p => p[0])), cMaxIx = Math.max(...concreteXs.map(p => p[1]));
      const grassNoOverhang = grass1.every(b => b.ix >= cMinIx && (b.ix + b.sx) <= cMaxIx);
      check(
        k1.interlockAudit.zeroConn === 0 && (grassMound ? (grass1.length > 0 && grassNoOverhang) : grass1.length === 0),
        `Mode 1 A-180 grass=${grassMound} roofStuds=${roofStuds}: bricks=${k1.totalBricks}, grass=${grass1.length}, noOverhang=${grassNoOverhang}, zeroConn=${k1.interlockAudit.zeroConn}`
      );

      // Mode 2: 4-state matrix + separate printable periscopes R246 (pegDiamMm < slotDiamMm)
      const k2 = sliceModelIntoLegoPieces(s, parts, { roofStuds });
      const grass2 = k2.pieces.filter(p => p.mat === 'grass');
      const peris = k2.pieces.filter(p => p.role === 'periscope');
      const topGrassStuds = grass2.reduce((sum, p) => sum + (p.topStuds || 0), 0);
      const maxTopConcreteLayer = Math.max(...k2.pieces.filter(p => p.mat === 'concrete' && p.role !== 'periscope').map(p => p.iz));
      const concreteTopPcs = k2.pieces.filter(p => p.mat === 'concrete' && p.role !== 'periscope' && p.iz === maxTopConcreteLayer);
      const perisOk = peris.length === 2 && peris.every(p => p.qa.watertight && p.pegDiamMm > 0 && p.slotDiamMm > p.pegDiamMm);
      const a = k2.interlockAudit;
      const grassMatch = grassMound
        ? (grass2.length > 0 && (roofStuds ? topGrassStuds > 0 : topGrassStuds === 0))
        : (grass2.length === 0 && (roofStuds ? concreteTopPcs.some(p => p.topStuds > 0) : concreteTopPcs.every(p => p.topStuds === 0)));
      check(
        perisOk && grassMatch && a.zeroConn === 0 && a.unmatedCovered === 0 && a.outsideStuds === 0 && a.exposedSockets === 0,
        `Mode 2 A-180 grass=${grassMound} roofStuds=${roofStuds}: grass=${grass2.length} (topS=${topGrassStuds}), peris=${peris.length}, zero=${a.zeroConn}, unm=${a.unmatedCovered}`
      );
    }
  }
}

console.log('\n=== 6. SHRINKAGE COMPENSATION SLIDERS (4.50..5.50 mm) & CALIBRATION PLATE ===');
{
  const defFit = normalizeLegoFit({});
  check(defFit.studDiamMm === 5.00 && defFit.sockDiamMm === 5.20, `default fit = 5.00 / 5.20 mm (got ${defFit.studDiamMm} / ${defFit.sockDiamMm})`);
  const clamped = normalizeLegoFit({ studDiamMm: 4.12, sockDiamMm: 5.72 });
  check(clamped.studDiamMm === 4.50 && clamped.sockDiamMm === 5.50, `clamping [4.50..5.50] OK (${clamped.studDiamMm} / ${clamped.sockDiamMm})`);
  const snapped = normalizeLegoFit({ studDiamMm: 4.73, sockDiamMm: 4.88 });
  check(snapped.studDiamMm === 4.75 && snapped.sockDiamMm === 4.90, `0.05 mm step snapping OK (${snapped.studDiamMm} / ${snapped.sockDiamMm})`);

  // Verify actual stud & socket cylinder radii change on generated bricks & slopes!
  const measureRingDiam = (mb, cx, cy, zTarget) => {
    let maxR = 0;
    for (const v of mb.verts) {
      if (Math.abs(v[2] - zTarget) < 0.02) {
        const r = Math.hypot(v[0] - cx, v[1] - cy);
        if (r > 1.5 && r < 3.0 && r > maxR) maxR = r;
      }
    }
    return +(maxR * 2).toFixed(2);
  };
  for (const [stD, skD] of [[4.50, 4.65], [5.00, 5.20], [5.50, 4.50], [5.50, 5.50]]) {
    const bm = buildLegoBrickTemplateMm(2, 2, LEGO_BRICK_H, { studDiamMm: stD, sockDiamMm: skD });
    const bq = bm.verifyManifold();
    const gotStud = measureRingDiam(bm, 4.0, 4.0, LEGO_BRICK_H + LEGO_STUD_H);
    const gotSock = measureRingDiam(bm, 4.0, 4.0, 2.10);
    check(
      bq.watertight && Math.abs(gotStud - stD) < 0.02 && Math.abs(gotSock - skD) < 0.02,
      `Brick 2×2 fit ${stD.toFixed(2)}/${skD.toFixed(2)} mm: watertight + exact measured Ø ${gotStud}/${gotSock} mm`
    );
    const sm = buildLegoSlopeTemplateMm('slope45', 2, '+y', { studDiamMm: stD, sockDiamMm: skD });
    check(sm.verifyManifold().watertight, `Slope45 2×2 fit ${stD.toFixed(2)}/${skD.toFixed(2)} mm: watertight`);
  }

  // Verify Mode 2 exact slicer honors custom stud/anti-stud diameters and stays 100% watertight & supported!
  const sC180 = computeLO37AtypSpec({ atypType: 'C-180', scaleDenom: 48, mode: 'interior' });
  const bC180 = buildLO37AtypModel(sC180);
  for (const [stD, skD] of [[4.60, 4.95], [5.00, 4.55], [5.30, 5.50]]) {
    const kitC = sliceModelIntoLegoPieces(sC180, bC180.parts, { studDiamMm: stD, sockDiamMm: skD });
    const allWt = kitC.pieces.every(p => p.qa.watertight);
    const allSup = kitC.pieces.every(p => p.iz === 0 || (p.botSockets >= 1 && p.components.every(c => c.botSockets >= 1)));
    const bom = buildSlicedBomText(kitC);
    const hasBomFit = bom.includes(stD.toFixed(2).replace('.', ',')) && bom.includes(skD.toFixed(2).replace('.', ','));
    check(allWt && allSup && hasBomFit, `Mode 2 C-180 custom fit ${stD.toFixed(2)}/${skD.toFixed(2)} mm: watertight, 100% supported, BOM updated`);
  }

  // Verify all calibration tiles (11 stud + 11 anti-stud, 4.5..5.5 mm, height 3.2 mm, bottom negative text z=0.45 mm)
  for (const d of LEGO_CALIB_DIAMS) {
    const mStud = buildLegoCalibrationTileMm('stud', d);
    const qStud = mStud.verifyManifold();
    const gotDStud = measureRingDiam(mStud, 4.0, 4.0, 3.20);
    const hasDebossS = mStud.verts.some(v => Math.abs(v[2] - 0.45) < 0.02);
    const maxZS = Math.max(...mStud.verts.map(v => v[2]));
    check(
      qStud.watertight && Math.abs(gotDStud - d) < 0.02 && Math.abs(maxZS - 3.20) < 0.01 && hasDebossS,
      `Calib stud 2×2 Ø ${d.toFixed(1)} mm: watertight, h=${maxZS.toFixed(2)} mm (1.5+1.7), measured Ø=${gotDStud} mm, bottom stamp OK`
    );

    const mAnti = buildLegoCalibrationTileMm('antistud', d);
    const qAnti = mAnti.verifyManifold();
    const gotDAnti = measureRingDiam(mAnti, 4.0, 4.0, 1.20); // top-opening hole floor at z = 3.20 - 2.00 = 1.20 mm!
    const hasDebossA = mAnti.verts.some(v => Math.abs(v[2] - 0.45) < 0.02);
    const maxZA = Math.max(...mAnti.verts.map(v => v[2]));
    check(
      qAnti.watertight && Math.abs(gotDAnti - d) < 0.02 && Math.abs(maxZA - 3.20) < 0.01 && hasDebossA,
      `Calib anti-stud 2×2 Ø ${d.toFixed(1)} mm: watertight, h=${maxZA.toFixed(2)} mm (holes UP), measured Ø=${gotDAnti} mm, bottom stamp OK`
    );
  }

  const calPlate = buildLegoCalibrationPlateMm();
  const cpq = calPlate.mesh.verifyManifold();
  const calStl = meshToBinarySTL(calPlate.mesh, 1.0);
  check(
    cpq.watertight && calPlate.count === LEGO_CALIB_DIAMS.length * 2 && calPlate.heightMm === 3.2 && calStl.byteLength > 100000,
    `Calibration plate (${LEGO_CALIB_DIAMS.length * 2} pcs, ${calPlate.widthMm}×${calPlate.depthMm}×${calPlate.heightMm} mm): watertight (bnd=0 nm=0) & valid STL (${(calStl.byteLength / 1024).toFixed(1)} KB)`
  );
}

console.log('\n=== 7. 3D MANIFOLD CSG VERIFICATION (ZERO COLLISIONS, SINGLE-SHELL DOME STUDS, JS FALLBACK) ===');
{
  const csgCases = [
    ['A-180 N 1:48 int+grass+roofStuds', () => buildA180Model(computeA180Spec({ provedeni: 'N', scaleDenom: 48, mode: 'interior', details: { grassMound: true, periscopes: true } })), 'grass'],
    ['LO37-C1 plech 1:48 int+grass+roofStuds', () => buildLO37CModel(computeLO37CSpec({ subVariant: 'C1', roofType: 'plech', scaleDenom: 48, mode: 'interior', details: { grassMound: true, periscopes: true } }), wasm), 'all'],
    ['A-sikmy 10% 1:48 int+grass+roofStuds', () => buildLO37AtypModel(computeLO37AtypSpec({ atypType: 'A-sikmy', provedeni: 'N', scaleDenom: 48, mode: 'interior', details: { grassMound: true, periscopes: true } })), 'grass'],
    ['TO-Srub I 1:48 ext (128-shell pre-union)', () => buildTOSrubModel(computeTOSrubSpec({ layout: 'oboustranny', odolnost: 'I', scaleDenom: 48, mode: 'exterior' })), null],
  ];

  for (const [label, make, shellCheck] of csgCases) {
    const { spec, parts } = make();
    const kit = sliceModelIntoLegoPieces(spec, parts, { roofStuds: true });
    const pcs = kit.pieces.filter(p => p.role !== 'periscope' && p.role !== 'hatch');
    let realOverlaps = 0, maxOv = 0;
    for (let i = 0; i < pcs.length; i++) {
      for (let j = i + 1; j < pcs.length; j++) {
        const a = pcs[i].bbox, b = pcs[j].bbox;
        if (a.maxX <= b.minX || b.maxX <= a.minX || a.maxY <= b.minY || b.maxY <= a.minY || a.maxZ <= b.minZ || b.maxZ <= a.minZ) continue;
        const ov = measureSolidOverlap(wasm, pcs[i].mesh, pcs[j].mesh, 1.0);
        const minSpan = Math.min(...ov.overlapSpanMm);
        if (ov.overlapMm3 > 0.05 && minSpan > 0.05) {
          realOverlaps++;
          if (ov.overlapMm3 > maxOv) maxOv = ov.overlapMm3;
        }
      }
    }
    check(
      kit.usedWasm === true && realOverlaps === 0 && kit.interlockAudit.unresolved === 0,
      `${label}: usedWasm=true, 0 real 3D piece collisions (ov=${maxOv.toFixed(2)} mm³), unresolved=${kit.interlockAudit.unresolved}`
    );
    if (shellCheck === 'grass') {
      const grassPcs = pcs.filter(p => p.mat === 'grass');
      const allSingleShell = grassPcs.length > 0 && grassPcs.every(p => countMeshShells(p.mesh) === 1);
      check(allSingleShell, `${label}: all ${grassPcs.length} grass pieces are clean single-shell 2-manifolds (no self-intersecting addLimb studs)`);
    } else if (shellCheck === 'all') {
      const allSingleShell = pcs.length > 0 && pcs.every(p => countMeshShells(p.mesh) === 1);
      check(allSingleShell, `${label}: all ${pcs.length} pieces are clean single-shell 2-manifolds (0 overlapping vault/sheet sub-shells)`);
    }
  }

  // Verify pure-JS fallback (`csg: null`) remains 100% functional when WASM is unavailable
  const sFb = computeA180Spec({ provedeni: 'N', scaleDenom: 48, mode: 'interior', details: { grassMound: true, periscopes: true } });
  const bFb = buildA180Model(sFb);
  const kFb = sliceModelIntoLegoPieces(sFb, bFb.parts, { roofStuds: true, csg: null });
  check(
    kFb.usedWasm === false && kFb.pieces.every(p => p.qa.watertight) && kFb.interlockAudit.unresolved === 0,
    `Pure-JS fallback (csg: null): ${kFb.totalPieces} watertight pieces, unresolved=${kFb.interlockAudit.unresolved}`
  );
}

console.log(`\nQA LEČALIZUJ: PASS=${pass} FAIL=${fail}`);
process.exit(fail ? 1 : 0);
