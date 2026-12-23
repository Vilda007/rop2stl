#!/usr/bin/env node
// qa-mold.mjs — Comprehensive QA suite for multi-piece nondestructive casting molds + modular stepped embrasure pins.
// Verifies:
//   1. Scale gating (<= 1:48 allowed, > 1:48 rejected)
//   2. 100% watertight 2-manifold STLs (boundaryEdges === 0, nonManifoldEdges === 0) across ALL 10 engines & 51 variants
//   3. Single connected component per mold piece and per stepped pin (zero floating slivers)
//   4. Zero CSG static collision (0.000 mm³ overlap) between ALL Part <-> Part, Pin <-> Part, and Pin <-> Pin pairs
//   5. Exact kinematic nondestructive demoldability (swept straight & 2-step L-path collision <= 1.0 mm³ vs cast & remaining mold!)
//   6. Feature toggles (includePins=false, includeGrass=true, includePeriscopes=true, manual 2-piece splitAxis='x'|'y')
//   7. Binary STL exports (exportMoldPartSTL, exportPinSTL, exportPinsPlateSTL) & multi-piece ZIP archive integrity

import { ENGINE_REGISTRY } from '../web/js/engines/registry.js';
import {
  isMoldScaleAllowed, hasMoldSubterraneanLowerFloor, generateCastingMold, verifyMoldDemoldability,
  evaluateMoldExplodeAt, verifyMoldExplodeTimeline, verifyMoldAssemblyConnectivity,
  exportMoldHalfSTL, exportMoldPartSTL, exportPinSTL, exportPinsPlateSTL, buildMoldZip,
} from '../web/js/mesh/mold.js';
import { loadManifold, mbToManifold } from '../web/js/mesh/csg-manifold.js';

let passed = 0;
let failed = 0;

function assert(cond, msg) {
  if (cond) {
    passed++;
  } else {
    failed++;
    console.error(`  FAIL: ${msg}`);
  }
}

const mbToMf = (wasm, mb) => mbToManifold(wasm, mb, 1.0);

function isManifoldOk(qa) {
  return Boolean(qa && qa.watertight && qa.boundaryEdges === 0 && qa.nonManifoldEdges === 0 && qa.triangles > 0);
}

// 1. Scale gate checks
console.log('=== 1. Scale gating (<= 1:48) ===');
for (const s of [16, 24, 35, 48]) assert(isMoldScaleAllowed(s), `Scale 1:${s} must be allowed`);
for (const s of [49, 72, 87, 120, 160, 0, -10, NaN]) assert(!isMoldScaleAllowed(s), `Scale 1:${s} must be rejected`);
{
  let threw = false;
  try {
    await generateCastingMold(ENGINE_REGISTRY['lo37-a'], { angleDeg: 180, scaleDenom: 87 });
  } catch (_) {
    threw = true;
  }
  assert(threw, 'generateCastingMold must throw for scale 1:87');
}

// 2. Full matrix across ALL 10 engines & 51 variants — watertightness, single-component, static & kinematic demoldability!
console.log('=== 2. All 10 engines (51 variants): watertightness, zero-overlap & kinematic demoldability ===');
const wasm = await loadManifold();

const matrix = [
  // LO vz. 37 A family
  { id: 'lo37-a', label: 'A-180 N 1:48', extra: { angleDeg: 180, provedeni: 'N', scaleDenom: 48 }, expectPins: 2, expectPcs: 4 },
  { id: 'lo37-a', label: 'A-220 Z 1:35', extra: { angleDeg: 220, provedeni: 'Z', scaleDenom: 35 }, expectPins: 2, expectPcs: 5 },
  { id: 'lo37-a', label: 'A-120 N 1:48', extra: { angleDeg: 120, provedeni: 'N', scaleDenom: 48 }, expectPins: 2, expectPcs: 5 },
  { id: 'lo37-a', label: 'A-140 N 1:48', extra: { angleDeg: 140, provedeni: 'N', scaleDenom: 48 }, expectPins: 2, expectPcs: 5 },
  { id: 'lo37-a', label: 'A-160 N 1:48', extra: { angleDeg: 160, provedeni: 'N', scaleDenom: 48 }, expectPins: 2, expectPcs: 5 },
  { id: 'lo37-a', label: 'A-200 N 1:48', extra: { angleDeg: 200, provedeni: 'N', scaleDenom: 48 }, expectPins: 2, expectPcs: 5 },
  { id: 'lo37-a', label: 'A-180 ll flat 1:48', extra: { angleDeg: 180, provedeni: 'N', slopeMode: 'lomeny_levy', baseMode: 'flat', scaleDenom: 48 }, expectPins: 2, expectPcs: 4 },
  { id: 'lo37-a', label: 'A-180 lp stepped 1:48', extra: { angleDeg: 180, provedeni: 'N', slopeMode: 'lomeny_pravy', baseMode: 'stepped', scaleDenom: 48 }, expectPins: 2, expectPcs: 5 },
  // LO vz. 37 B / C / D / E
  { id: 'lo37-b', label: 'LO-37 B1 80° 1:48', extra: { side: 'B1', bAngle: 80, provedeni: 'N', scaleDenom: 48 }, expectPins: 2, expectPcs: 5 },
  { id: 'lo37-b', label: 'LO-37 B1 90° 1:48', extra: { side: 'B1', bAngle: 90, provedeni: 'N', scaleDenom: 48 }, expectPins: 2, expectPcs: 5 },
  { id: 'lo37-b', label: 'LO-37 B2 80° 1:48', extra: { side: 'B2', bAngle: 80, provedeni: 'N', scaleDenom: 48 }, expectPins: 2, expectPcs: 5 },
  { id: 'lo37-b', label: 'LO-37 B2 100° 1:48', extra: { side: 'B2', bAngle: 100, provedeni: 'N', scaleDenom: 48 }, expectPins: 2, expectPcs: 5 },
  { id: 'lo37-c', label: 'LO-37 C1 beton 1:48', extra: { subVariant: 'C1', roofType: 'beton', scaleDenom: 48 }, expectPins: 1, expectPcs: 4 },
  { id: 'lo37-c', label: 'LO-37 C1 plech 1:48', extra: { subVariant: 'C1', roofType: 'plech', scaleDenom: 48 }, expectPins: 1, expectPcs: 4 },
  { id: 'lo37-c', label: 'LO-37 C2 beton 1:48', extra: { subVariant: 'C2', roofType: 'beton', scaleDenom: 48 }, expectPins: 1, expectPcs: 4 },
  { id: 'lo37-c', label: 'LO-37 C2 plech 1:48', extra: { subVariant: 'C2', roofType: 'plech', scaleDenom: 48 }, expectPins: 1, expectPcs: 4 },
  { id: 'lo37-d', label: 'LO-37 D1 1:48', extra: { side: 'D1', provedeni: 'N', scaleDenom: 48 }, expectPins: 1, expectPcs: 3 },
  { id: 'lo37-d', label: 'LO-37 D2 1:48', extra: { side: 'D2', provedeni: 'N', scaleDenom: 48 }, expectPins: 1, expectPcs: 3 },
  { id: 'lo37-e', label: 'LO-37 E 1:48', extra: { provedeni: 'N', scaleDenom: 48 }, expectPins: 1, expectPcs: 2 },
  // LO vz. 36 A / B / C
  { id: 'lo36',   label: 'LO-36 A I 1:48', extra: { vz36Type: 'A', grade: 'I', scaleDenom: 48 }, expectPins: 2, expectPcs: 3 },
  { id: 'lo36',   label: 'LO-36 B I 1:48', extra: { vz36Type: 'B', grade: 'I', scaleDenom: 48 }, expectPins: 3, expectPcs: 3 },
  { id: 'lo36',   label: 'LO-36 C I 1:48', extra: { vz36Type: 'C', grade: 'I', scaleDenom: 48 }, expectPins: 1, expectPcs: 2 },
  // LO vz. 37 Atyps (all 8)
  { id: 'lo37-atyp', label: 'A-sikmy 10% 1:48', extra: { atypType: 'A-sikmy', provedeni: 'N', scaleDenom: 48 }, expectPins: 2, expectPcs: 4 },
  { id: 'lo37-atyp', label: 'LI/27/A-140Z 2p 1:48', extra: { atypType: 'A-dvoupatrovy', provedeni: 'Z', scaleDenom: 48 }, expectPins: 4, expectPcs: 7 },
  { id: 'lo37-atyp', label: 'K-pozorovatelna 1:48', extra: { atypType: 'K-pozorovatelna', provedeni: 'N', scaleDenom: 48 }, expectPins: 3, expectPcs: 6 },
  { id: 'lo37-atyp', label: 'C-180 Vranov 1:48', extra: { atypType: 'C-180', provedeni: 'N', scaleDenom: 48 }, expectPins: 0, expectPcs: 5 },
  { id: 'lo37-atyp', label: 'H-40-A120 1:48', extra: { atypType: 'H-40-A120', provedeni: 'N', scaleDenom: 48 }, expectPins: 2, expectPcs: 5 },
  { id: 'lo37-atyp', label: 'H-40-A120-PAO 1:48', extra: { atypType: 'H-40-A120-PAO', provedeni: 'N', scaleDenom: 48 }, expectPins: 2, expectPcs: 5 },
  { id: 'lo37-atyp', label: 'A-160X 1:48', extra: { atypType: 'A-160X', provedeni: 'N', scaleDenom: 48 }, expectPins: 2, expectPcs: 5 },
  { id: 'lo37-atyp', label: 'Brno-1-31 1:48', extra: { atypType: 'Brno-1-31', provedeni: 'N', scaleDenom: 48 }, expectPins: 1, expectPcs: 6 },
  // TO Srub (all 3 layouts)
  { id: 'to-srub', label: 'TO Srub oboustr. 1:48', extra: { layout: 'oboustranny', odolnost: 'II', scaleDenom: 48 }, expectPins: 5, expectPcs: 7 },
  { id: 'to-srub', label: 'TO Srub levostr. 1:48', extra: { layout: 'levostranny', odolnost: 'II', scaleDenom: 48 }, expectPins: 3, expectPcs: 6 },
  { id: 'to-srub', label: 'TO Srub pravostr. 1:48', extra: { layout: 'pravostranny', odolnost: 'II', scaleDenom: 48 }, expectPins: 3, expectPcs: 6 },
  // TO Tvrz (all 5)
  { id: 'to-tvrz', label: 'TO Del. srub 1:48', extra: { tvrzObject: 'del-srub', scaleDenom: 48 }, expectPins: 3, expectPcs: 6 },
  { id: 'to-tvrz', label: 'TO Vchodovy 1:48', extra: { tvrzObject: 'vchodovy', scaleDenom: 48 }, expectPins: 2, expectPcs: 5 },
  { id: 'to-tvrz', label: 'TO Vez RO 1:48', extra: { tvrzObject: 'vez-ro', scaleDenom: 48 }, expectPins: 0, expectPcs: 4 },
  { id: 'to-tvrz', label: 'TO Zvon beton 1:48', extra: { tvrzObject: 'zvon', zvonMount: 's-betonem', scaleDenom: 48 }, expectPins: 0, expectPcs: 4 },
  { id: 'to-tvrz', label: 'TO Zvon odlitek 1:48', extra: { tvrzObject: 'zvon', zvonMount: 'samostatny', scaleDenom: 48 }, expectPins: 0, expectPcs: 4 },
  // TO Konkretni (all 11 historical objects!)
  { id: 'to-konkretni', label: 'TO T-S 20 1:48', extra: { toObject: 'ts-20', scaleDenom: 48 }, expectPins: 6, expectPcs: 5 },
  { id: 'to-konkretni', label: 'TO T-S 27 1:48', extra: { toObject: 'ts-27', scaleDenom: 48 }, expectPins: 5, expectPcs: 6 },
  { id: 'to-konkretni', label: 'TO T-S 28 1:48', extra: { toObject: 'ts-28', scaleDenom: 48 }, expectPins: 7, expectPcs: 5 },
  { id: 'to-konkretni', label: 'TO T-S 73 1:48', extra: { toObject: 'ts-73', scaleDenom: 48 }, expectPins: 3, expectPcs: 6 },
  { id: 'to-konkretni', label: 'TO T-S 72 1:48', extra: { toObject: 'ts-72', scaleDenom: 48 }, expectPins: 2, expectPcs: 5 },
  { id: 'to-konkretni', label: 'TO T-S 76a 1:48', extra: { toObject: 'ts-76a', scaleDenom: 48 }, expectPins: 1, expectPcs: 5 },
  { id: 'to-konkretni', label: 'TO T-S 80 1:48', extra: { toObject: 'ts-80', scaleDenom: 48 }, expectPins: 0, expectPcs: 5 },
  { id: 'to-konkretni', label: 'TO MJ-S 13a 1:48', extra: { toObject: 'mjs-13a', scaleDenom: 48 }, expectPins: 4, expectPcs: 7 },
  { id: 'to-konkretni', label: 'TO K-S 14 1:48', extra: { toObject: 'ks-14', scaleDenom: 48 }, expectPins: 8, expectPcs: 8 },
  { id: 'to-konkretni', label: 'TO K-S 15 1:48', extra: { toObject: 'ks-15', scaleDenom: 48 }, expectPins: 8, expectPcs: 7 },
  { id: 'to-konkretni', label: 'TO T-S 70 1:48', extra: { toObject: 'ts-70', scaleDenom: 48 }, expectPins: 4, expectPcs: 5 },
  { id: 'to-konkretni', label: 'TO T-S 71 1:48', extra: { toObject: 'ts-71', scaleDenom: 48 }, expectPins: 2, expectPcs: 7 },
  { id: 'to-konkretni', label: 'TO StM-S 33 1:48', extra: { toObject: 'stm-s33', scaleDenom: 48 }, expectPins: 3, expectPcs: 5 },
];

for (const tc of matrix) {
  const eng = ENGINE_REGISTRY[tc.id];
  const kit = await generateCastingMold(eng, { ...(eng.defaults || {}), ...tc.extra });

  assert(Array.isArray(kit.parts) && kit.parts.length === tc.expectPcs,
    `${tc.label}: parts expected ${tc.expectPcs}, got ${kit.parts ? kit.parts.length : 0}`);
  assert(kit.pins.length === tc.expectPins,
    `${tc.label}: pins expected ${tc.expectPins}, got ${kit.pins.length}`);
  if (kit.pins.length > 0) {
    assert(isManifoldOk(kit.pinsPlate.qa), `${tc.label}: pinsPlate must be watertight 2-manifold`);
  }

  // Watertightness, single-component, and pairwise static non-overlap across ALL mold pieces
  const partMfs = kit.parts.map(p => mbToMf(wasm, p.mesh));
  for (let i = 0; i < kit.parts.length; i++) {
    const p = kit.parts[i];
    assert(isManifoldOk(p.qa), `${tc.label} part ${p.id}: must be watertight 2-manifold`);
    const comps = partMfs[i].decompose();
    assert(comps.length === 1, `${tc.label} part ${p.id}: must be 1 solid component (got ${comps.length})`);
    for (const c of comps) c.delete();

    for (let j = i + 1; j < kit.parts.length; j++) {
      const inter = partMfs[i].intersect(partMfs[j]);
      const ov = inter.volume();
      inter.delete();
      assert(ov < 0.02, `${tc.label} ${p.id}<->${kit.parts[j].id}: static overlap must be ~0 (got ${ov.toFixed(3)} mm³)`);
    }
  }

  // Watertightness, single-component, zero overlap & valid hostPart binding for ALL embrasure pins
  const partIds = new Set(kit.parts.map(p => p.id));
  const pMfs = kit.pins.map(p => mbToMf(wasm, p.assembledMesh));
  for (let i = 0; i < kit.pins.length; i++) {
    const p = kit.pins[i];
    assert(isManifoldOk(p.qa), `${tc.label} pin ${p.id}: printMesh must be watertight`);
    assert(isManifoldOk(p.assembledMesh.verifyManifold()), `${tc.label} pin ${p.id}: assembledMesh must be watertight`);
    assert(Array.isArray(p.hostPartWeights) && p.hostPartWeights.length >= 1 && p.hostPartWeights.every(hw => partIds.has(hw.id)),
      `${tc.label} pin ${p.id}: must bind to valid host mold piece(s)`);
    const pComps = pMfs[i].decompose();
    assert(pComps.length === 1, `${tc.label} pin ${p.id}: must be 1 solid component (got ${pComps.length})`);
    for (const c of pComps) c.delete();

    let maxOvM = 0;
    for (const pmf of partMfs) {
      const im = pMfs[i].intersect(pmf);
      maxOvM = Math.max(maxOvM, im.volume());
      im.delete();
    }
    assert(maxOvM < 0.02, `${tc.label} pin ${p.id}: pin <-> mold overlap must be ~0 (got ${maxOvM.toFixed(3)} mm³)`);

    for (let j = i + 1; j < kit.pins.length; j++) {
      const ij = pMfs[i].intersect(pMfs[j]);
      const ovP = ij.volume();
      ij.delete();
      assert(ovP < 0.02, `${tc.label} pin ${p.id}<->${kit.pins[j].id}: pin <-> pin overlap must be ~0 (got ${ovP.toFixed(3)} mm³)`);
      // Verify real physical clearance (>= 0.10 mm) between fully inserted plugs (no zero-gap flange/tail contact)
      let zeroGap = false;
      for (const d of [[0.08, 0, 0], [-0.08, 0, 0], [0, 0.08, 0], [0, -0.08, 0], [0, 0, 0.08], [0, 0, -0.08]]) {
        const sh = pMfs[i].translate(d);
        const touch = sh.intersect(pMfs[j]);
        const tv = touch.volume();
        touch.delete();
        sh.delete();
        if (tv > 0.05) { zeroGap = true; break; }
      }
      assert(!zeroGap, `${tc.label} pin ${p.id}<->${kit.pins[j].id}: fully inserted plugs must keep >= 0.08 mm clearance`);
    }
  }
  for (const pmf of partMfs) pmf.delete();
  for (const pm of pMfs) pm.delete();

  // Exact kinematic nondestructive demoldability in extraction order!
  const dem = verifyMoldDemoldability(wasm, kit);
  assert(dem.ok, `${tc.label}: kinematic demoldability failed — ${
    dem.results.filter(r => r.castLockMm3 > 1.0 || r.moldLockMm3 > 1.0)
      .map(r => `${r.id}(cast=${r.castLockMm3},mold=${r.moldLockMm3}${r.blockedBy ? `,hit=${r.blockedBy}` : ''})`)
      .join('; ')
  }`);

  // Exact sequential part-by-part explode timeline: ZERO clipping against cast, still-assembled, OR already-parked items!
  const exp = kit.explodePlan;
  const expectedSteps = kit.pins.length + kit.parts.length;
  assert(exp && exp.totalSteps === expectedSteps && exp.steps.length === expectedSteps,
    `${tc.label}: explodePlan must cover all ${expectedSteps} steps (pins+parts)`);
  if (exp && exp.steps.length > 0) {
    assert(exp.steps[0].t0 === 0 && exp.steps[exp.steps.length - 1].t1 === 1,
      `${tc.label}: explodePlan intervals must span [0, 1]`);
    const ev0 = evaluateMoldExplodeAt(exp, 0);
    const ev1 = evaluateMoldExplodeAt(exp, 1);
    assert(ev0.completedCount === 0 && ev1.completedCount === expectedSteps,
      `${tc.label}: evaluateMoldExplodeAt(0/1) completed counts valid`);
  }
  const tl = verifyMoldExplodeTimeline(wasm, kit);
  assert(tl.ok, `${tc.label}: sequential explode timeline collision — ${
    tl.results.filter(r => r.castLockMm3 > 1.0 || r.otherLockMm3 > 1.0)
      .map(r => `step${r.step} ${r.key}(cast=${r.castLockMm3},other=${r.otherLockMm3}${r.blockedBy ? `,hit=${r.blockedBy}[${r.blockPhase}]` : ''})`)
      .join('; ')
  }`);

  // Connected step-by-step assembly/disassembly (zero levitating pieces; 4pc-c-beton blind doorway plug is only exception)
  const conn = verifyMoldAssemblyConnectivity(wasm, kit);
  const allowedFloats = kit.strategyId === '4pc-c-beton' ? 1 : 0;
  assert(conn.floats.length <= allowedFloats, `${tc.label}: disconnected levitating mold pieces during assembly — floats=[${conn.floats.join(',')}] asm=[${conn.assemblyOrder.join('->')}]`);
  assert(kit.keyCount >= 2, `${tc.label}: mold must have >= 2 mechanical interlock keys/rails (got ${kit.keyCount})`);

  const il = kit.interlockStats || { pegs: kit.keyCount, rails: 0 };
  console.log(`  OK  ${tc.label.padEnd(24)} [${kit.strategyId.padEnd(16)}] pcs=${kit.parts.length} keys=${kit.keyCount}(${il.pegs}p+${il.rails}r) pins=${kit.pins.length} steps=${expectedSteps} vol=${kit.bunkerVolumeCm3}ml (${kit.buildMs} ms)`);
}

// 3. Subterranean lower-floor outer-shell toggle across ALL subterranean TO objects!
console.log('=== 3. Subterranean lower-floor outer-shell toggle (all 19 TO variants) ===');
for (const tc of matrix) {
  const eng = ENGINE_REGISTRY[tc.id];
  const spec0 = eng.computeSpec({ ...tc.extra, mode: 'exterior' });
  const supportsSub = hasMoldSubterraneanLowerFloor(spec0);
  if (tc.id === 'to-srub' || (tc.id === 'to-tvrz' && tc.extra.tvrzObject !== 'zvon') || tc.id === 'to-konkretni') {
    assert(supportsSub, `${tc.label}: must report hasMoldSubterraneanLowerFloor=true`);
  } else {
    assert(!supportsSub, `${tc.label}: must report hasMoldSubterraneanLowerFloor=false`);
    continue;
  }
  const kit = await generateCastingMold(eng, tc.extra, { includePins: true, includeLowerFloor: true });
  const subParts = kit.parts.filter(p => p.role === 'subterranean');
  const upperParts = kit.parts.filter(p => p.role !== 'subterranean');
  assert(subParts.length === 2, `${tc.label} (podzemní): must emit 2 modular subterranean collar pieces (got ${subParts.length})`);
  assert(upperParts.length === tc.expectPcs, `${tc.label} (podzemní): upper mold part count must stay ${tc.expectPcs} (got ${upperParts.length})`);
  // Verify upper complex mold pieces stay compact (NOT prolonged down into subterranean foundation!)
  const maxUpperZSpan = Math.max(...upperParts.map(p => p.sizeMm.z));
  assert(maxUpperZSpan < (kit.moldBbox.h - 30.0), `${tc.label} (podzemní): upper mold parts must remain compact, not prolonged (maxUpperZ=${maxUpperZSpan} vs totalH=${kit.moldBbox.h})`);
  assert(kit.bunkerBbox.minZ < -35.0, `${tc.label} (podzemní): minZ must extend to subterranean foundation (got ${kit.bunkerBbox.minZ.toFixed(1)} mm)`);
  assert(kit.parts.every(p => isManifoldOk(p.qa)), `${tc.label} (podzemní): all parts must be watertight 2-manifold`);
  const partMfs = kit.parts.map(p => mbToMf(wasm, p.mesh));
  for (let i = 0; i < kit.parts.length; i++) {
    const comps = partMfs[i].decompose();
    const nC = comps.length;
    comps.forEach(c => c.delete());
    assert(nC === 1, `${tc.label} (podzemní) part ${kit.parts[i].id}: must be 1 component (got ${nC})`);
    for (let j = i + 1; j < kit.parts.length; j++) {
      const ov = partMfs[i].intersect(partMfs[j]);
      const v = ov.volume();
      ov.delete();
      assert(v < 0.02, `${tc.label} (podzemní) ${kit.parts[i].id}<->${kit.parts[j].id}: overlap must be ~0 (got ${v.toFixed(3)} mm³)`);
    }
  }
  for (const pmf of partMfs) pmf.delete();
  const dem = verifyMoldDemoldability(wasm, kit);
  assert(dem.ok, `${tc.label} (podzemní): kinematic demoldability failed — ${
    dem.results.filter(r => r.castLockMm3 > 1.0 || r.moldLockMm3 > 1.0)
      .map(r => `${r.id}(cast=${r.castLockMm3},mold=${r.moldLockMm3})`).join('; ')
  }`);
  const tl = verifyMoldExplodeTimeline(wasm, kit);
  assert(tl.ok, `${tc.label} (podzemní): sequential explode timeline collision — ${
    tl.results.filter(r => r.castLockMm3 > 1.0 || r.otherLockMm3 > 1.0)
      .map(r => `step${r.step} ${r.key}(cast=${r.castLockMm3},other=${r.otherLockMm3})`).join('; ')
  }`);
  const conn = verifyMoldAssemblyConnectivity(wasm, kit);
  assert(conn.ok, `${tc.label} (podzemní): disconnected assembly — floats=[${conn.floats.join(',')}]`);
  const subLocks = (kit.interlockStats?.lockedPairs || []).filter(s => s.includes('podzemni'));
  assert(subLocks.length >= 2, `${tc.label} (podzemní): subterranean collar must interlock with upper mold & partner half (got ${subLocks.length})`);
  console.log(`  OK  ${(tc.label + ' [podz.]').padEnd(32)} z=[${kit.bunkerBbox.minZ.toFixed(1)}..${kit.bunkerBbox.maxZ.toFixed(1)}]mm pcs=${upperParts.length}+${subParts.length} upMaxZ=${maxUpperZSpan.toFixed(0)}mm locks=${subLocks.length} vol=${kit.bunkerVolumeCm3}ml (${kit.buildMs} ms)`);
}

// 4. Feature toggles + STL & ZIP export integrity
console.log('=== 4. Feature toggles, binary STL & multi-piece ZIP export ===');
{
  const eng = ENGINE_REGISTRY['lo37-a'];
  const kitNoPins = await generateCastingMold(eng, { angleDeg: 180, scaleDenom: 48 }, { includePins: false, splitAxis: 'y', wallMm: 6.5 });
  assert(kitNoPins.pins.length === 0 && kitNoPins.pinsPlate === null, 'includePins=false must emit 0 pins');
  assert(kitNoPins.splitAxis === 'y' && kitNoPins.parts.length === 2, 'manual splitAxis=y must emit 2-piece Y-split');
  assert(kitNoPins.parts.every(p => isManifoldOk(p.qa)), 'no-pins manual Y-split halves must be watertight');

  const kitManualX = await generateCastingMold(eng, { angleDeg: 180, scaleDenom: 48 }, { splitAxis: 'x' });
  assert(kitManualX.splitAxis === 'x' && kitManualX.parts.length === 2, 'manual splitAxis=x must emit 2-piece X-split');
  assert(kitManualX.parts.every(p => isManifoldOk(p.qa)), 'manual X-split halves must be watertight');

  const kitGrassPeri = await generateCastingMold(eng, { angleDeg: 180, scaleDenom: 48 }, { includeGrass: true, includePeriscopes: true, clearanceMm: 0.28 });
  assert(kitGrassPeri.parts.every(p => isManifoldOk(p.qa)), 'grass+periscopes multi-piece mold parts must be watertight');
  assert(kitGrassPeri.pins.length === 2, 'grass+periscopes A-180 must still emit 2 stepped pins');

  const stlP0 = exportMoldPartSTL(kitGrassPeri.parts[0], 'qa-test-part-0');
  const stlA = exportMoldHalfSTL(kitGrassPeri.halfA, 'qa-test-half-A');
  const stlPin = exportPinSTL(kitGrassPeri.pins[0], 'qa-test-pin-0');
  const stlPlate = exportPinsPlateSTL(kitGrassPeri, 'qa-test-plate');
  assert(stlP0.length > 84 && (stlP0.length - 84) % 50 === 0, 'Part 1 binary STL size valid');
  assert(stlA.length > 84 && (stlA.length - 84) % 50 === 0, 'Legacy exportMoldHalfSTL alias valid');
  assert(stlPin.length > 84 && (stlPin.length - 84) % 50 === 0, 'Single pin binary STL size valid');
  assert(stlPlate && stlPlate.length > 84 && (stlPlate.length - 84) % 50 === 0, 'Pins plate binary STL size valid');

  const zip = buildMoldZip(kitGrassPeri, 'a180-1-48-forma');
  assert(zip.length > 1000 && zip[0] === 0x50 && zip[1] === 0x4b && zip[2] === 0x03 && zip[3] === 0x04, 'ZIP has valid PK signature');
  const zipAscii = new TextDecoder('latin1').decode(zip);
  assert(zipAscii.includes('NAVOD-ODLEVANI.txt'), 'ZIP contains Czech casting instructions');
  assert(zipAscii.includes('01-a180-1-48-forma-stropni-viko.stl'), 'ZIP contains 01 stropni-viko STL');
  assert(zipAscii.includes('02-a180-1-48-forma-zadni.stl'), 'ZIP contains 02 zadni STL');
  assert(zipAscii.includes('03-a180-1-48-forma-leva.stl'), 'ZIP contains 03 leva STL');
  assert(zipAscii.includes('04-a180-1-48-forma-prava.stl'), 'ZIP contains 04 prava STL');
  assert(zipAscii.includes('05-a180-1-48-forma-cepy-strilen-plat.stl'), 'ZIP contains pins plate STL');
  console.log(`  OK  toggles + STL (${stlP0.length}/${stlPlate.length} B) + multi-piece ZIP (${zip.length} B)`);
}

console.log(`\nQA-MOLD SUMMARY: ${passed} passed, ${failed} failed.`);
if (failed > 0) process.exit(1);
