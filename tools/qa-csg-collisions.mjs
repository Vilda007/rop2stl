#!/usr/bin/env node
// qa-csg-collisions.mjs — Exact 3D Manifold CSG QA suite for:
//   1. Exact volume, surface area, and FDM filament weight accuracy (verifying CSG union removes
//      overlapping sub-shell double-counting vs naive signed-volume sums).
//   2. Removable armor (`parts.pancir`) vs roof socket (`parts.strecha`) zero-collision & clearance
//      across TO Srub, TO Konkretni, and TO Tvrze.
//   3. Roof alignment pins (`parts.korpus` / `parts.horniPatro`) vs roof pin sockets (`parts.strecha`)
//      zero-collision across LO vz. 37 (incl. C-plech CSG sockets), LO vz. 36, and TO Srub.

import { ENGINE_REGISTRY } from '../web/js/engines/registry.js';
import {
  loadManifold,
  computePrintablePartsMetrics,
  estimateFilamentFromVolumeAndArea,
  measureSolidOverlap,
} from '../web/js/mesh/csg-manifold.js';

const wasm = await loadManifold();

let passed = 0;
let failed = 0;

function check(cond, msg) {
  if (cond) {
    passed++;
    console.log(`  ✓ ${msg}`);
  } else {
    failed++;
    console.error(`  ✗ FAIL: ${msg}`);
  }
}

// ============================================================================
// 1. EXACT VOLUME & FDM FILAMENT WEIGHT ACCURACY
// ============================================================================
console.log('=== 1. Exact CSG volume & FDM PLA filament estimator ===');
{
  // Analytical sanity: thin wall (2 mm) should be mostly solid (~90-100%), thick cube (100 mm) mostly infill (~20-25%)
  const thinWall = estimateFilamentFromVolumeAndArea(20, 200);   // 10×10×0.2 cm plate -> A≈200 cm², V=20 cm³
  const thickBox = estimateFilamentFromVolumeAndArea(1000, 600); // 10×10×10 cm cube -> A=600 cm², V=1000 cm³
  check(thinWall.fdmVolCm3 / thinWall.volumeCm3 > 0.65, `Thin wall mostly shell (${(thinWall.fdmVolCm3 / thinWall.volumeCm3 * 100).toFixed(0)}% of solid)`);
  check(thickBox.fdmVolCm3 / thickBox.volumeCm3 < 0.30, `Thick 10 cm cube mostly infill (${(thickBox.fdmVolCm3 / thickBox.volumeCm3 * 100).toFixed(0)}% of solid)`);
  check(thinWall.plaGrams > 0 && thinWall.plaGrams <= thinWall.solidPlaGrams + 1e-6, 'Thin wall PLA weight within (0, solid]');
  check(thickBox.filamentMeters > 0 && thickBox.plaGrams < thickBox.solidPlaGrams, 'Thick cube filament length & weight valid');
}

const volCases = [
  { label: 'A-180 N ext 1:48',    eng: 'lo37-a',       opts: { angleDeg: 180, provedeni: 'N', mode: 'exterior', scaleDenom: 48 } },
  { label: 'A-180 N int 1:48',    eng: 'lo37-a',       opts: { angleDeg: 180, provedeni: 'N', mode: 'interior', scaleDenom: 48 } },
  { label: 'LO37-C1 plech 1:48',  eng: 'lo37-c',       opts: { subVariant: 'C1', roofType: 'plech', mode: 'interior', scaleDenom: 48, details: { roofPins: true } } },
  { label: 'TO-Srub II 1:160',    eng: 'to-srub',      opts: { layout: 'oboustranny', odolnost: 'II', mode: 'interior', scaleDenom: 160 } },
  { label: 'TO-TS20 1:160',       eng: 'to-konkretni', opts: { toObject: 'ts-20', mode: 'interior', scaleDenom: 160 } },
];

for (const tc of volCases) {
  const eng = ENGINE_REGISTRY[tc.eng];
  const spec = eng.computeSpec({ ...(eng.defaults || {}), ...tc.opts });
  const { parts } = eng.buildModel(spec, wasm);
  const entries = [];
  if (spec.opts.mode === 'exterior') {
    if (parts.exterior?.mesh) entries.push({ key: 'exterior', label: 'Exteriér', mesh: parts.exterior.mesh });
  } else {
    const km = parts.korpus?.combinedMesh || parts.korpus?.mesh;
    if (km) entries.push({ key: 'korpus', label: 'Korpus', mesh: km });
    if (parts.horniPatro?.combinedMesh || parts.horniPatro?.mesh) {
      entries.push({ key: 'horniPatro', label: 'Horní patro', mesh: parts.horniPatro.combinedMesh || parts.horniPatro.mesh });
    }
    if (parts.strecha?.mesh) entries.push({ key: 'strecha', label: 'Střecha', mesh: parts.strecha.mesh });
  }
  const exactM = computePrintablePartsMetrics(wasm, entries, spec.mmPerM);
  const approxM = computePrintablePartsMetrics(null, entries, spec.mmPerM);
  const overPct = exactM.volumeCm3 > 0 ? ((approxM.volumeCm3 - exactM.volumeCm3) / exactM.volumeCm3) * 100 : 0;
  check(
    exactM.exact && exactM.volumeCm3 > 0 && exactM.volumeCm3 <= approxM.volumeCm3 + 0.05 && exactM.plaGrams > 0,
    `${tc.label.padEnd(20)} exact=${exactM.volumeCm3.toFixed(1)} cm³ (approx=${approxM.volumeCm3.toFixed(1)}, overcount=${overPct.toFixed(1)}%) · PLA ~${exactM.plaGrams.toFixed(1)} g (${exactM.filamentMeters.toFixed(1)} m)`
  );
}

// ============================================================================
// 2. REMOVABLE ARMOR (parts.pancir) vs ROOF SOCKETS (parts.strecha)
// ============================================================================
console.log('\n=== 2. Removable armor (parts.pancir) vs roof sockets (parts.strecha) ===');
const armorCases = [
  { label: 'TO-Srub II 2z 1:160',    eng: 'to-srub',      opts: { layout: 'oboustranny', odolnost: 'II', zvony: '2z', mode: 'interior', scaleDenom: 160, details: { removableArmor: true } } },
  { label: 'TO-Srub II 1z1k 1:160',  eng: 'to-srub',      opts: { layout: 'oboustranny', odolnost: 'II', zvony: '1z1k', mode: 'interior', scaleDenom: 160, details: { removableArmor: true } } },
  { label: 'TO-TS20 1:160',          eng: 'to-konkretni', opts: { toObject: 'ts-20', mode: 'interior', scaleDenom: 160, details: { removableArmor: true } } },
  { label: 'TO-TS73 1:160',          eng: 'to-konkretni', opts: { toObject: 'ts-73', mode: 'interior', scaleDenom: 160, details: { removableArmor: true } } },
  { label: 'TO-TS72 1:160',          eng: 'to-konkretni', opts: { toObject: 'ts-72', mode: 'interior', scaleDenom: 160, details: { removableArmor: true } } },
  { label: 'TO-StM-S33 1:160',       eng: 'to-konkretni', opts: { toObject: 'stm-s33', mode: 'interior', scaleDenom: 160, details: { removableArmor: true } } },
  { label: 'TO-DelSrub 1:160',       eng: 'to-tvrz',      opts: { tvrzObject: 'del-srub', mode: 'interior', scaleDenom: 160, details: { removableArmor: true } } },
  { label: 'TO-Vchodovy 1:160',      eng: 'to-tvrz',      opts: { tvrzObject: 'vchodovy', mode: 'interior', scaleDenom: 160, details: { removableArmor: true } } },
];

for (const tc of armorCases) {
  const eng = ENGINE_REGISTRY[tc.eng];
  const spec = eng.computeSpec({
    ...(eng.defaults || {}),
    ...tc.opts,
    details: { ...((eng.defaults && eng.defaults.details) || {}), ...(tc.opts.details || {}) },
  });
  const { parts } = eng.buildModel(spec, wasm);
  if (!parts.pancir?.mesh || !parts.strecha?.mesh) {
    check(false, `${tc.label}: missing parts.pancir or parts.strecha`);
    continue;
  }
  const ov = measureSolidOverlap(wasm, parts.pancir.mesh, parts.strecha.mesh, spec.mmPerM, { searchGapMm: 5.0 });
  check(
    ov.overlapMm3 < 0.05,
    `${tc.label.padEnd(24)} pancir<->strecha overlap=${ov.overlapMm3.toFixed(3)} mm³ minGap=${ov.minGapMm.toFixed(3)} mm`
  );
}

// ============================================================================
// 3. ROOF ALIGNMENT PINS vs ROOF SOCKETS (INCL. C-PLECH CSG SOCKETS)
// ============================================================================
console.log('\n=== 3. Roof alignment pins vs roof sockets (zero collision) ===');
const pinCases = [
  { label: 'LO37-A180-N 1:87',       eng: 'lo37-a',       opts: { angleDeg: 180, provedeni: 'N', mode: 'interior', scaleDenom: 87, details: { roofPins: true } } },
  { label: 'LO37-B1-90-N 1:87',      eng: 'lo37-b',       opts: { side: 'B1', bAngle: 90, provedeni: 'N', mode: 'interior', scaleDenom: 87, details: { roofPins: true } } },
  { label: 'LO37-C1-beton 1:87',     eng: 'lo37-c',       opts: { subVariant: 'C1', roofType: 'beton', mode: 'interior', scaleDenom: 87, details: { roofPins: true } } },
  { label: 'LO37-C1-plech CSG 1:87', eng: 'lo37-c',       opts: { subVariant: 'C1', roofType: 'plech', mode: 'interior', scaleDenom: 87, details: { roofPins: true } } },
  { label: 'LO37-C2-plech CSG 1:48', eng: 'lo37-c',       opts: { subVariant: 'C2', roofType: 'plech', mode: 'interior', scaleDenom: 48, details: { roofPins: true } } },
  { label: 'LO37-D1-N 1:87',         eng: 'lo37-d',       opts: { side: 'D1', provedeni: 'N', mode: 'interior', scaleDenom: 87, details: { roofPins: true } } },
  { label: 'LO37-E-N 1:87',          eng: 'lo37-e',       opts: { provedeni: 'N', mode: 'interior', scaleDenom: 87, details: { roofPins: true } } },
  { label: 'LO36-A-I 1:87',          eng: 'lo36',         opts: { vz36Type: 'A', grade: 'I', mode: 'interior', scaleDenom: 87, details: { roofPins: true } } },
  { label: 'TO-Srub-II 1:160',       eng: 'to-srub',      opts: { layout: 'oboustranny', odolnost: 'II', mode: 'interior', scaleDenom: 160, details: { roofPins: true } } },
];

for (const tc of pinCases) {
  const eng = ENGINE_REGISTRY[tc.eng];
  const spec = eng.computeSpec({
    ...(eng.defaults || {}),
    ...tc.opts,
    details: { ...((eng.defaults && eng.defaults.details) || {}), ...(tc.opts.details || {}) },
  });
  const { parts } = eng.buildModel(spec, wasm);
  const lowerPart = parts.horniPatro?.mesh || parts.korpus?.mesh;
  const roofPart = parts.strecha?.mesh;
  if (!lowerPart || !roofPart) {
    check(false, `${tc.label}: missing lower or roof part`);
    continue;
  }
  const ov = measureSolidOverlap(wasm, lowerPart, roofPart, spec.mmPerM, { searchGapMm: 5.0 });
  check(
    ov.overlapMm3 < 0.05,
    `${tc.label.padEnd(24)} pins<->strecha overlap=${ov.overlapMm3.toFixed(3)} mm³`
  );
}

console.log(`\nQA-CSG-COLLISIONS SUMMARY: ${passed} passed, ${failed} failed.`);
if (failed > 0) process.exit(1);
