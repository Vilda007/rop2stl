// qa-separate-embrasures.mjs — Comprehensive watertightness, scale-gating & 3D Manifold CSG clearance QA
// for standalone printable cast-steel embrasures ("Tisknout střílny samostatně", Combo #1 + #2).

import { ENGINE_REGISTRY } from '../web/js/engines/registry.js';
import { isSeparateEmbrasuresScaleAllowed } from '../web/js/mesh/separate-embrasures.js';
import { loadManifold, measureSolidOverlap } from '../web/js/mesh/csg-manifold.js';
import { sliceModelIntoLegoPieces, buildSlicedBomText } from '../web/js/mesh/legalize-slice.js';

const wasm = await loadManifold();

let passed = 0;
let failed = 0;

function check(cond, msg) {
  if (cond) {
    passed++;
  } else {
    failed++;
    console.error(`  FAIL: ${msg}`);
  }
}

console.log('=== QA: Separate Printable Embrasures (Combo #1 + #2: crush ribs + 45° cheek detents + rear stop) ===');

// 1. Scale gate unit checks (strictly <= 1:48)
check(isSeparateEmbrasuresScaleAllowed(48) === true, 'Scale 1:48 allowed');
check(isSeparateEmbrasuresScaleAllowed(35) === true, 'Scale 1:35 allowed');
check(isSeparateEmbrasuresScaleAllowed(24) === true, 'Scale 1:24 allowed');
check(isSeparateEmbrasuresScaleAllowed(49) === false, 'Scale 1:49 blocked');
check(isSeparateEmbrasuresScaleAllowed(72) === false, 'Scale 1:72 blocked');
check(isSeparateEmbrasuresScaleAllowed(87) === false, 'Scale 1:87 blocked');
check(isSeparateEmbrasuresScaleAllowed(0) === false, 'Scale 0 blocked');

// 2. Verify blocked at 1:72 and 1:87 even when details.separateEmbrasures=true
for (const denom of [72, 87]) {
  const eng = ENGINE_REGISTRY['lo37-a'];
  const spec = eng.computeSpec({ scaleDenom: denom, mode: 'interior', details: { separateEmbrasures: true } });
  const { parts } = eng.buildModel(spec, wasm);
  check(!parts.embrasures, `lo37-a 1:${denom} must NOT emit parts.embrasures`);
}

// 3. Verify excluded concrete-only / non-wall-embrasure engines emit NO parts.embrasures
for (const [engId, opts] of [
  ['lo36', { vz36Type: 'A', grade: 'I', scaleDenom: 48, mode: 'interior' }],
  ['lo37-atyp', { atypType: 'C-180', scaleDenom: 48, mode: 'interior' }],
  ['to-tvrz', { tvrzObject: 'zvon', scaleDenom: 48, mode: 'exterior' }],
  ['to-tvrz', { tvrzObject: 'vez-ro', scaleDenom: 48, mode: 'interior' }],
]) {
  const eng = ENGINE_REGISTRY[engId];
  const spec = eng.computeSpec({ ...opts, details: { separateEmbrasures: true } });
  const { parts } = eng.buildModel(spec, wasm);
  check(!parts.embrasures, `${engId} (${JSON.stringify(opts)}) should not emit parts.embrasures`);
}

// 4. Full matrix across ALL 9 cast-steel engines (interior + exterior + special variants)
const cases = [
  // LO vz. 37 A family
  { eng: 'lo37-a', name: 'A-180 N int 1:48', opts: { angleDeg: 180, provedeni: 'N', mode: 'interior', scaleDenom: 48 }, expectCount: 3 },
  { eng: 'lo37-a', name: 'A-180 N ext 1:48', opts: { angleDeg: 180, provedeni: 'N', mode: 'exterior', scaleDenom: 48 }, expectCount: 2 },
  { eng: 'lo37-a', name: 'A-120 Z int 1:35', opts: { angleDeg: 120, provedeni: 'Z', mode: 'interior', scaleDenom: 35 }, expectCount: 3 },
  { eng: 'lo37-a', name: 'A-180 ll int 1:48', opts: { angleDeg: 180, provedeni: 'N', slopeMode: 'lomeny_levy', mode: 'interior', scaleDenom: 48 }, expectCount: 3 },
  { eng: 'lo37-a', name: 'A-180 lp ext 1:48', opts: { angleDeg: 180, provedeni: 'N', slopeMode: 'lomeny_pravy', mode: 'exterior', scaleDenom: 48 }, expectCount: 2 },
  // LO vz. 37 B / C / D / E
  { eng: 'lo37-b', name: 'LO37-B1 int 1:48', opts: { side: 'B1', bAngle: 90, provedeni: 'N', mode: 'interior', scaleDenom: 48 }, expectCount: 2 },
  { eng: 'lo37-b', name: 'LO37-B2 ext 1:48', opts: { side: 'B2', bAngle: 100, provedeni: 'Z', mode: 'exterior', scaleDenom: 48 }, expectCount: 2 },
  { eng: 'lo37-c', name: 'LO37-C1 plech int 1:48', opts: { subVariant: 'C1', roofType: 'plech', mode: 'interior', scaleDenom: 48 }, expectCount: 1 },
  { eng: 'lo37-c', name: 'LO37-C2 beton ext 1:48', opts: { subVariant: 'C2', roofType: 'beton', mode: 'exterior', scaleDenom: 48 }, expectCount: 1 },
  { eng: 'lo37-d', name: 'LO37-D1 int 1:48', opts: { side: 'D1', provedeni: 'N', mode: 'interior', scaleDenom: 48 }, expectCount: 2 },
  { eng: 'lo37-d', name: 'LO37-D2 int 1:48', opts: { side: 'D2', provedeni: 'N', mode: 'interior', scaleDenom: 48 }, expectCount: 2 },
  { eng: 'lo37-d', name: 'LO37-D2 ext 1:48', opts: { side: 'D2', provedeni: 'Z', mode: 'exterior', scaleDenom: 48 }, expectCount: 1 },
  { eng: 'lo37-e', name: 'LO37-EN int 1:48', opts: { provedeni: 'N', mode: 'interior', scaleDenom: 48 }, expectCount: 1 },
  { eng: 'lo37-e', name: 'LO37-EZ ext 1:48', opts: { provedeni: 'Z', mode: 'exterior', scaleDenom: 48 }, expectCount: 1 },
  // LO vz. 37 Atypy
  { eng: 'lo37-atyp', name: 'A-sikmy int 1:48', opts: { atypType: 'A-sikmy', provedeni: 'N', mode: 'interior', scaleDenom: 48 }, expectCount: 3 },
  { eng: 'lo37-atyp', name: 'A-sikmy ext 1:48', opts: { atypType: 'A-sikmy', provedeni: 'N', mode: 'exterior', scaleDenom: 48 }, expectCount: 2 },
  { eng: 'lo37-atyp', name: 'LI/27 A-140Z int 1:48', opts: { atypType: 'A-dvoupatrovy', provedeni: 'Z', mode: 'interior', scaleDenom: 48 }, expectCount: 5 },
  { eng: 'lo37-atyp', name: 'LI/27 A-140Z ext 1:48', opts: { atypType: 'A-dvoupatrovy', provedeni: 'Z', mode: 'exterior', scaleDenom: 48 }, expectCount: 4 },
  { eng: 'lo37-atyp', name: 'A-160X int 1:48', opts: { atypType: 'A-160X', mode: 'interior', scaleDenom: 48 }, expectCount: 2 },
  { eng: 'lo37-atyp', name: 'A-160X ext 1:48', opts: { atypType: 'A-160X', mode: 'exterior', scaleDenom: 48 }, expectCount: 2 },
  { eng: 'lo37-atyp', name: 'K-pozorovatelna int 1:48', opts: { atypType: 'K-pozorovatelna', mode: 'interior', scaleDenom: 48 }, expectCount: 3 },
  { eng: 'lo37-atyp', name: 'Brno-1-31 int 1:48', opts: { atypType: 'Brno-1-31', mode: 'interior', scaleDenom: 48 }, expectCount: 0 },
  { eng: 'lo37-atyp', name: 'H-40-A120-PAO int 1:48', opts: { atypType: 'H-40-A120-PAO', mode: 'interior', scaleDenom: 48 }, expectCount: 3 },
  // TO engines
  { eng: 'to-srub', name: 'TO-Srub II int 1:48', opts: { layout: 'oboustranny', odolnost: 'II', zvony: '2z', podlazi: 'vse', mode: 'interior', scaleDenom: 48 }, expectCount: 5 },
  { eng: 'to-srub', name: 'TO-Srub II ext 1:48', opts: { layout: 'oboustranny', odolnost: 'II', zvony: '2z', podlazi: 'vse', mode: 'exterior', scaleDenom: 48 }, expectCount: 5 },
  { eng: 'to-konkretni', name: 'T-S 20 int 1:48', opts: { toObject: 'ts-20', mode: 'interior', scaleDenom: 48 }, expectCount: 6 },
  { eng: 'to-konkretni', name: 'T-S 20 ext 1:48', opts: { toObject: 'ts-20', mode: 'exterior', scaleDenom: 48 }, expectCount: 6 },
  { eng: 'to-konkretni', name: 'K-S 14 int 1:48 (all steel)', opts: { toObject: 'ks-14', mode: 'interior', scaleDenom: 48 }, expectCount: 8 },
  { eng: 'to-konkretni', name: 'K-S 15 int 1:48 (all steel)', opts: { toObject: 'ks-15', mode: 'interior', scaleDenom: 48 }, expectCount: 8 },
  { eng: 'to-konkretni', name: 'T-S 70 int 1:48 (all steel)', opts: { toObject: 'ts-70', mode: 'interior', scaleDenom: 48 }, expectCount: 4 },
  { eng: 'to-konkretni', name: 'T-S 71 int 1:48 (all steel)', opts: { toObject: 'ts-71', mode: 'interior', scaleDenom: 48 }, expectCount: 2 },
  { eng: 'to-konkretni', name: 'T-S 27 int 1:48 (all steel)', opts: { toObject: 'ts-27', mode: 'interior', scaleDenom: 48 }, expectCount: 5 },
  { eng: 'to-konkretni', name: 'T-S 27 ext 1:48 (all steel)', opts: { toObject: 'ts-27', mode: 'exterior', scaleDenom: 48 }, expectCount: 5 },
  { eng: 'to-konkretni', name: 'T-S 28 int 1:48 (all steel)', opts: { toObject: 'ts-28', mode: 'interior', scaleDenom: 48 }, expectCount: 7 },
  { eng: 'to-konkretni', name: 'T-S 28 ext 1:48 (all steel)', opts: { toObject: 'ts-28', mode: 'exterior', scaleDenom: 48 }, expectCount: 7 },
  { eng: 'to-tvrz', name: 'TO-Tvrz del-srub int 1:48', opts: { tvrzObject: 'del-srub', mode: 'interior', scaleDenom: 48 }, expectCount: 3 },
  { eng: 'to-tvrz', name: 'TO-Tvrz vchodovy int 1:48', opts: { tvrzObject: 'vchodovy', mode: 'interior', scaleDenom: 48 }, expectCount: 2 },
];

for (const tc of cases) {
  const eng = ENGINE_REGISTRY[tc.eng];
  const spec = eng.computeSpec({
    ...(eng.defaults || {}),
    ...tc.opts,
    details: { separateEmbrasures: true, embrasureSteps: true, roofPins: true, periscopes: true },
  });
  const { parts } = eng.buildModel(spec, wasm);
  const ep = parts.embrasures;
  if (tc.expectCount === 0) {
    check(!ep, `${tc.name}: no separate embrasures expected`);
    continue;
  }
  check(Boolean(ep), `${tc.name}: parts.embrasures exists`);
  if (!ep) continue;

  if (tc.expectCount != null) {
    check(ep.count === tc.expectCount, `${tc.name}: count=${ep.count} (expected ${tc.expectCount})`);
  } else if (tc.minCount != null) {
    check(ep.count >= tc.minCount, `${tc.name}: count=${ep.count} >= ${tc.minCount}`);
  }

  // Watertightness of EVERY part in the model
  for (const [pk, part] of Object.entries(parts)) {
    if (!part || !part.qa) continue;
    check(
      part.qa.watertight && part.qa.boundaryEdges === 0 && part.qa.nonManifoldEdges === 0,
      `${tc.name} [${pk}]: watertight=${part.qa.watertight} bnd=${part.qa.boundaryEdges} nm=${part.qa.nonManifoldEdges}`
    );
    if (part.assembledQa) {
      check(
        part.assembledQa.watertight && part.assembledQa.boundaryEdges === 0 && part.assembledQa.nonManifoldEdges === 0,
        `${tc.name} [${pk}.assembled]: watertight=${part.assembledQa.watertight} bnd=${part.assembledQa.boundaryEdges} nm=${part.assembledQa.nonManifoldEdges}`
      );
    }
  }

  // Print plate Z=0 flatness & positive volume matching assembledMesh
  const minZ = Math.min(...ep.mesh.verts.map(v => v[2]));
  check(Math.abs(minZ) < 1e-5, `${tc.name}: print plate minZ=${minZ.toFixed(6)} === 0`);
  check(ep.qa.volume > 0, `${tc.name}: print plate volume > 0 (${ep.qa.volume.toFixed(4)})`);
  const volRelDiff = Math.abs(ep.qa.volume - ep.assembledQa.volume) / Math.max(1e-9, ep.assembledQa.volume);
  check(volRelDiff < 0.01, `${tc.name}: print plate vol matches assembled vol (diff ${(volRelDiff * 100).toFixed(3)}%)`);

  // 3D Manifold CSG zero-collision check against host concrete walls AND interior equipment (gun barrels/mounts!)
  const hostMeshes = [];
  if (parts.exterior?.mesh) hostMeshes.push(['exterior', parts.exterior.mesh]);
  if (parts.korpus?.mesh) hostMeshes.push(['korpus', parts.korpus.mesh]);
  if (parts.horniPatro?.mesh) hostMeshes.push(['horniPatro', parts.horniPatro.mesh]);
  if (parts.equipment?.mesh) hostMeshes.push(['equipment', parts.equipment.mesh]);
  if (parts.equipmentLower?.mesh) hostMeshes.push(['equipmentLower', parts.equipmentLower.mesh]);

  let maxOverlap = 0;
  let worstHost = '';
  for (const [hKey, hMesh] of hostMeshes) {
    const ov = measureSolidOverlap(wasm, hMesh, ep.assembledMesh, spec.mmPerM);
    if (ov.overlapMm3 > maxOverlap) {
      maxOverlap = ov.overlapMm3;
      worstHost = hKey;
    }
  }
  check(
    maxOverlap <= 0.001,
    `${tc.name}: 3D CSG overlap with ${worstHost} = ${maxOverlap.toFixed(4)} mm³ (expected 0.000 mm³)`
  );
  console.log(`  ${maxOverlap <= 0.001 ? '✓' : '✗'} ${tc.name}: ${ep.count} ks | plate=${ep.qa.triangles} tris | overlap=${maxOverlap.toFixed(4)} mm³`);
}

// 3. Mode 2 (Lečalizuj! Přesný řez na díly) + separateEmbrasures
console.log('\n=== Mode 2 (Lečalizuj! Přesný řez) + separateEmbrasures ===');
for (const tc of [
  { eng: 'lo37-a', name: 'A-180 N int 1:48 + LEČO slice', opts: { angleDeg: 180, provedeni: 'N', mode: 'interior', scaleDenom: 48 }, expectCount: 3, maxZeroConn: 0 },
  { eng: 'lo37-b', name: 'LO37-B1 int 1:48 + LEČO slice', opts: { side: 'B1', bAngle: 90, provedeni: 'N', mode: 'interior', scaleDenom: 48 }, expectCount: 2, maxZeroConn: 0 },
  { eng: 'to-srub', name: 'TO-Srub II int 1:48 + LEČO slice', opts: { layout: 'oboustranny', odolnost: 'II', zvony: '2z', podlazi: 'vse', mode: 'interior', scaleDenom: 48 }, expectCount: 5, maxZeroConn: 4 },
]) {
  const eng = ENGINE_REGISTRY[tc.eng];
  const spec = eng.computeSpec({
    ...(eng.defaults || {}),
    ...tc.opts,
    details: { separateEmbrasures: true, embrasureSteps: true, roofPins: true, periscopes: true, grassMound: false },
  });
  const { parts } = eng.buildModel(spec, wasm);
  const kit = sliceModelIntoLegoPieces(spec, parts, { csg: wasm });
  const emPieces = kit.pieces.filter(p => p.role === 'embrasure');
  check(emPieces.length === tc.expectCount, `${tc.name}: embrasure pieces=${emPieces.length} (expected ${tc.expectCount})`);
  check(emPieces.every(p => p.qa?.watertight && p.qa.boundaryEdges === 0 && p.qa.nonManifoldEdges === 0), `${tc.name}: all embrasure pieces watertight`);
  check(emPieces.every((p, i) => p.code === `ST${String(i + 1).padStart(2, '0')}`), `${tc.name}: codes ST01..`);
  check(kit.interlockAudit.zeroConn <= tc.maxZeroConn && kit.interlockAudit.unmatedCovered === 0, `${tc.name}: zeroConn=${kit.interlockAudit.zeroConn} (max ${tc.maxZeroConn}) unmatedCovered=${kit.interlockAudit.unmatedCovered}`);
  const bom = buildSlicedBomText(kit);
  check(bom.includes('ST01') && bom.includes('samostatná ocelolitinová střílna'), `${tc.name}: BOM lists ST01 embrasure`);
  console.log(`  ✓ ${tc.name}: ${emPieces.length}× STxx | total=${kit.totalPieces} pcs | zeroConn=${kit.interlockAudit.zeroConn}`);
}

console.log(`\nQA Separate Embrasures: ${passed} passed, ${failed} failed.`);
process.exit(failed > 0 ? 1 : 0);
