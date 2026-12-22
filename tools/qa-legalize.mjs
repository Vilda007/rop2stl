#!/usr/bin/env node
// qa-legalize.mjs — Fortification integration QA suite for "Lečalizuj!" (Mode 1 + Mode 2) in ŘOP2STL.
// Note: Generic `leco-core` unit tests (scale gating, canonical brick/plate/tile/slope templates,
//       shrinkage-compensation diameters, 22 calibration tiles & plate STL) live in `Vilda007/leco-core/test/qa-leco-core.mjs`.
// Verifies ŘOP2STL bunker integration:
//   1. Mode 1 multi-part LEČO conversion across LO vz. 37 (A-180, D1, C1, A-dvoupatrovy, C-180) & TO-Srub.
//   2. Mode 2 exact half-space slicing (incl. lomené ll/lp, A-sikmy, C1-plech), 95–105% volume, 1:1 interlock, 2D/3D containment.
//   3. 4-state grass × roofStuds matrix & separate printable R246 periscopes on A-180.
//   4. Custom shrinkage-compensation diameters on a real bunker (C-180 cantilevered visor).
//   5. 3D Manifold CSG collision checks, single-shell dome/vault checks & pure-JS fallback on real bunkers.

import {
  legalizeModel, buildBrickPrintPlate, buildBrickLayerMesh, buildBomText, buildLegalizeZip,
} from '../web/js/mesh/legalize.js';
import {
  sliceModelIntoLegoPieces, buildSlicedPrintPlate, buildSlicedLayerMesh, buildSlicedBomText, buildSlicedZip,
} from '../web/js/mesh/legalize-slice.js';
import { loadManifold, unionMbToManifold, createCsgScope, measureSolidOverlap, countMeshShells } from '../web/js/mesh/csg-manifold.js';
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

console.log('=== 1. MODE 1: MULTI-PART LEČO CONVERSION (BRICKS + PLATES + SMOOTH + SLOPES/WEDGES) ===');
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

console.log('\n=== 2. MODE 2: EXACT SLICED LEČO PIECES (ZERO HOLES + 1:1 INTERLOCK + 2D/3D CONTAINMENT) ===');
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

console.log('\n=== 3. ROOF STUDS × GRASS MOUND MATRIX + SEPARATE PERISCOPES R246 ===');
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

console.log('\n=== 4. CUSTOM SHRINKAGE FIT ON BUNKER (MODE 2 C-180) ===');
{
  // Generic normalizeLegoFit, Brick/Slope measured diameters & 22-tile calibration plate are verified in leco-core/test/qa-leco-core.mjs.
  // Verify Mode 2 exact slicer honors custom stud/anti-stud diameters on a real bunker with cantilevered visor (C-180)!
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
}

console.log('\n=== 5. 3D MANIFOLD CSG VERIFICATION (ZERO COLLISIONS, SINGLE-SHELL DOME STUDS, JS FALLBACK) ===');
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
