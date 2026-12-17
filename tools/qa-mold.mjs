#!/usr/bin/env node
// qa-mold.mjs — Comprehensive QA suite for 2-piece silicone casting mold + modular stepped embrasure pins.
// Verifies:
//   1. Scale gating (<= 1:48 allowed, > 1:48 rejected)
//   2. 100% watertight 2-manifold STLs (boundaryEdges === 0, nonManifoldEdges === 0) across ALL 10 engines
//   3. Single connected component per mold half and per stepped pin (zero floating slivers)
//   4. Zero CSG collision (0.000 mm³ overlap) between Half A <-> Half B, Pin <-> Mold, and Pin <-> Pin
//   5. Expected embrasure pin topology (straight, angled V, comb, multi-floor, independent, 0-pin)
//   6. Feature toggles (includePins=false, includeGrass=true, includePeriscopes=true, splitAxis override)
//   7. Binary STL exports (upside-down mold halves, Z=0 print-flat pins) & ZIP archive integrity

import { ENGINE_REGISTRY } from '../web/js/engines/registry.js';
import {
  isMoldScaleAllowed, loadManifold, generateCastingMold,
  exportMoldHalfSTL, exportPinSTL, exportPinsPlateSTL, buildMoldZip,
} from '../web/js/mesh/mold.js';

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

function mbToMf(wasm, mb) {
  const nV = mb.verts.length, nF = mb.faces.length;
  const vp = new Float32Array(nV * 3);
  for (let i = 0; i < nV; i++) {
    vp[i * 3] = mb.verts[i][0];
    vp[i * 3 + 1] = mb.verts[i][1];
    vp[i * 3 + 2] = mb.verts[i][2];
  }
  const tv = new Uint32Array(nF * 3);
  for (let i = 0; i < nF; i++) {
    tv[i * 3] = mb.faces[i][0];
    tv[i * 3 + 1] = mb.faces[i][1];
    tv[i * 3 + 2] = mb.faces[i][2];
  }
  const m = new wasm.Mesh({ numProp: 3, vertProperties: vp, triVerts: tv });
  m.merge();
  return new wasm.Manifold(m);
}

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

// 2. Full matrix across all 10 engines + variants
console.log('=== 2. All 10 engines watertightness, single-component & zero-collision ===');
const wasm = await loadManifold();

const matrix = [
  { id: 'lo37-a', label: 'A-180 N 1:48', extra: { angleDeg: 180, provedeni: 'N', scaleDenom: 48 }, expectPins: 2, expectConn: 2, expectSplit: 'x' },
  { id: 'lo37-a', label: 'A-220 Z 1:35', extra: { angleDeg: 220, provedeni: 'Z', scaleDenom: 35 }, expectPins: 2, expectConn: 2, expectSplit: 'x' },
  { id: 'lo37-a', label: 'A-120 N 1:48', extra: { angleDeg: 120, provedeni: 'N', scaleDenom: 48 }, expectPins: 2, expectConn: 2, expectSplit: 'x' },
  { id: 'lo37-a', label: 'A-180 ll flat 1:48', extra: { angleDeg: 180, provedeni: 'N', slopeMode: 'lomeny_levy', baseMode: 'flat', scaleDenom: 48 }, expectPins: 2, expectConn: 0, expectSplit: 'x' },
  { id: 'lo37-a', label: 'A-180 lp stepped 1:48', extra: { angleDeg: 180, provedeni: 'N', slopeMode: 'lomeny_pravy', baseMode: 'stepped', scaleDenom: 48 }, expectPins: 2, expectConn: 0, expectSplit: 'x' },
  { id: 'lo37-b', label: 'LO-37 B1 90° 1:48', extra: { side: 'B1', bAngle: 90, provedeni: 'N', scaleDenom: 48 }, expectPins: 2, expectConn: 2, expectSplit: 'x' },
  { id: 'lo37-c', label: 'LO-37 C1 beton 1:48', extra: { subVariant: 'C1', roofType: 'beton', scaleDenom: 48 }, expectPins: 1, expectConn: 0, expectSplit: 'y' },
  { id: 'lo37-d', label: 'LO-37 D1 1:48', extra: { side: 'D1', provedeni: 'N', scaleDenom: 48 }, expectPins: 1, expectConn: 0, expectSplit: 'x' },
  { id: 'lo37-e', label: 'LO-37 E 1:48', extra: { provedeni: 'N', scaleDenom: 48 }, expectPins: 1, expectConn: 0, expectSplit: 'y' },
  { id: 'lo36',   label: 'LO-36 A I 1:48', extra: { vz36Type: 'A', grade: 'I', scaleDenom: 48 }, expectPins: 2, expectConn: 2, expectSplit: 'x' },
  { id: 'lo36',   label: 'LO-36 B I 1:48', extra: { vz36Type: 'B', grade: 'I', scaleDenom: 48 }, expectPins: 3, expectConn: 3, expectSplit: 'x' },
  { id: 'lo36',   label: 'LO-36 C I 1:48', extra: { vz36Type: 'C', grade: 'I', scaleDenom: 48 }, expectPins: 1, expectConn: 0, expectSplit: 'y' },
  { id: 'lo37-atyp', label: 'A-sikmy 10% 1:48', extra: { atypType: 'A-sikmy', provedeni: 'N', scaleDenom: 48 }, expectPins: 2, expectConn: 2, expectSplit: 'x' },
  { id: 'lo37-atyp', label: 'LI/27/A-140Z 2p 1:48', extra: { atypType: 'A-dvoupatrovy', provedeni: 'Z', scaleDenom: 48 }, expectPins: 4, expectConn: 4, expectSplit: 'x' },
  { id: 'lo37-atyp', label: 'K-pozorovatelna 1:48', extra: { atypType: 'K-pozorovatelna', provedeni: 'N', scaleDenom: 48 }, expectPins: 3, expectConn: 3, expectSplit: 'x' },
  { id: 'lo37-atyp', label: 'C-180 Vranov 1:48', extra: { atypType: 'C-180', provedeni: 'N', scaleDenom: 48 }, expectPins: 0, expectConn: 0, expectSplit: 'x' },
  { id: 'lo37-atyp', label: 'H-40-A120 1:48', extra: { atypType: 'H-40-A120', provedeni: 'N', scaleDenom: 48 }, expectPins: 2, expectConn: 2, expectSplit: 'x' },
  { id: 'to-srub', label: 'TO Srub oboustr. 1:48', extra: { layout: 'oboustranny', odolnost: 'II', scaleDenom: 48 }, expectPins: 5, expectConn: 5, expectSplit: 'x' },
  { id: 'to-srub', label: 'TO Srub pravostr. 1:48', extra: { layout: 'pravostranny', odolnost: 'II', scaleDenom: 48 }, expectPins: 3, expectConn: 3, expectSplit: 'x' },
  { id: 'to-tvrz', label: 'TO Del. srub 1:48', extra: { tvrzObject: 'del-srub', scaleDenom: 48 }, expectPins: 3, expectConn: 0, expectSplit: 'y' },
  { id: 'to-tvrz', label: 'TO Vchodovy 1:48', extra: { tvrzObject: 'vchodovy', scaleDenom: 48 }, expectPins: 2, expectConn: 0, expectSplit: 'y' },
  { id: 'to-tvrz', label: 'TO Vez RO 1:48', extra: { tvrzObject: 'vez-ro', scaleDenom: 48 }, expectPins: 0, expectConn: 0, expectSplit: 'x' },
  { id: 'to-tvrz', label: 'TO Zvon 1:48', extra: { tvrzObject: 'zvon', scaleDenom: 48 }, expectPins: 0, expectConn: 0, expectSplit: 'x' },
  { id: 'to-konkretni', label: 'TO T-S 20 1:48', extra: { toObject: 'ts-20', scaleDenom: 48 }, expectPins: 6, expectConn: 5, expectSplit: 'x' },
  { id: 'to-konkretni', label: 'TO T-S 73 1:48', extra: { toObject: 'ts-73', scaleDenom: 48 }, expectPins: 3, expectConn: 3, expectSplit: 'x' },
  { id: 'to-konkretni', label: 'TO StM-S 33 1:48', extra: { toObject: 'stm-s33', scaleDenom: 48 }, expectPins: 3, expectConn: 3, expectSplit: 'x' },
];

for (const tc of matrix) {
  const eng = ENGINE_REGISTRY[tc.id];
  const kit = await generateCastingMold(eng, { ...(eng.defaults || {}), ...tc.extra });

  assert(isManifoldOk(kit.halfA.qa), `${tc.label}: halfA must be watertight 2-manifold`);
  assert(isManifoldOk(kit.halfB.qa), `${tc.label}: halfB must be watertight 2-manifold`);
  assert(kit.splitAxis === tc.expectSplit, `${tc.label}: splitAxis expected ${tc.expectSplit}, got ${kit.splitAxis}`);
  assert(kit.pins.length === tc.expectPins, `${tc.label}: pins expected ${tc.expectPins}, got ${kit.pins.length}`);
  assert(kit.connectedPinCount === tc.expectConn, `${tc.label}: connected pins expected ${tc.expectConn}, got ${kit.connectedPinCount}`);
  assert(kit.keyCount >= 4, `${tc.label}: parting alignment keys expected >=4, got ${kit.keyCount}`);
  if (kit.pins.length > 0) {
    assert(isManifoldOk(kit.pinsPlate.qa), `${tc.label}: pinsPlate must be watertight 2-manifold`);
  }

  const mA = mbToMf(wasm, kit.halfA.mesh);
  const mB = mbToMf(wasm, kit.halfB.mesh);
  const cA = mA.decompose();
  const cB = mB.decompose();
  const abInter = mA.intersect(mB);
  const abOv = abInter.volume();
  abInter.delete();
  assert(cA.length === 1, `${tc.label}: halfA must be 1 solid component (got ${cA.length})`);
  assert(cB.length === 1, `${tc.label}: halfB must be 1 solid component (got ${cB.length})`);
  assert(abOv < 0.01, `${tc.label}: halfA <-> halfB overlap must be ~0 (got ${abOv.toFixed(3)} mm³)`);
  for (const c of cA) c.delete();
  for (const c of cB) c.delete();

  const pMfs = kit.pins.map(p => mbToMf(wasm, p.assembledMesh));
  for (let i = 0; i < kit.pins.length; i++) {
    const p = kit.pins[i];
    assert(isManifoldOk(p.qa), `${tc.label} pin ${p.id}: printMesh must be watertight`);
    assert(isManifoldOk(p.assembledMesh.verifyManifold()), `${tc.label} pin ${p.id}: assembledMesh must be watertight`);
    const pComps = pMfs[i].decompose();
    assert(pComps.length === 1, `${tc.label} pin ${p.id}: must be 1 solid component (got ${pComps.length})`);
    for (const c of pComps) c.delete();

    const ia = pMfs[i].intersect(mA);
    const ib = pMfs[i].intersect(mB);
    const ovM = Math.max(ia.volume(), ib.volume());
    ia.delete(); ib.delete();
    assert(ovM < 0.01, `${tc.label} pin ${p.id}: pin <-> mold overlap must be ~0 (got ${ovM.toFixed(3)} mm³)`);

    for (let j = i + 1; j < kit.pins.length; j++) {
      const ij = pMfs[i].intersect(pMfs[j]);
      const ovP = ij.volume();
      ij.delete();
      assert(ovP < 0.01, `${tc.label} pin ${p.id}<->${kit.pins[j].id}: pin <-> pin overlap must be ~0 (got ${ovP.toFixed(3)} mm³)`);
    }
  }
  mA.delete();
  mB.delete();
  for (const pm of pMfs) pm.delete();

  console.log(`  OK  ${tc.label.padEnd(26)} split=${kit.splitAxis} keys=${kit.keyCount} pins=${kit.pins.length} (conn=${kit.connectedPinCount}) vol=${kit.bunkerVolumeCm3}ml (${kit.buildMs} ms)`);
}

// 3. Feature toggles + STL & ZIP export integrity
console.log('=== 3. Feature toggles, binary STL & ZIP export ===');
{
  const eng = ENGINE_REGISTRY['lo37-a'];
  const kitNoPins = await generateCastingMold(eng, { angleDeg: 180, scaleDenom: 48 }, { includePins: false, splitAxis: 'y', wallMm: 6.5 });
  assert(kitNoPins.pins.length === 0 && kitNoPins.pinsPlate === null, 'includePins=false must emit 0 pins');
  assert(kitNoPins.splitAxis === 'y', 'manual splitAxis=y must be honored');
  assert(isManifoldOk(kitNoPins.halfA.qa) && isManifoldOk(kitNoPins.halfB.qa), 'no-pins Y-split halves must be watertight');

  const kitGrassPeri = await generateCastingMold(eng, { angleDeg: 180, scaleDenom: 48 }, { includeGrass: true, includePeriscopes: true, clearanceMm: 0.28 });
  assert(isManifoldOk(kitGrassPeri.halfA.qa) && isManifoldOk(kitGrassPeri.halfB.qa), 'grass+periscopes mold halves must be watertight');
  assert(kitGrassPeri.pins.length === 2, 'grass+periscopes A-180 must still emit 2 stepped pins');

  const stlA = exportMoldHalfSTL(kitGrassPeri.halfA, 'qa-test-half-A');
  const stlB = exportMoldHalfSTL(kitGrassPeri.halfB, 'qa-test-half-B');
  const stlPin = exportPinSTL(kitGrassPeri.pins[0], 'qa-test-pin-0');
  const stlPlate = exportPinsPlateSTL(kitGrassPeri, 'qa-test-plate');
  assert(stlA.length > 84 && (stlA.length - 84) % 50 === 0, 'Half A binary STL size valid');
  assert(stlB.length > 84 && (stlB.length - 84) % 50 === 0, 'Half B binary STL size valid');
  assert(stlPin.length > 84 && (stlPin.length - 84) % 50 === 0, 'Single pin binary STL size valid');
  assert(stlPlate && stlPlate.length > 84 && (stlPlate.length - 84) % 50 === 0, 'Pins plate binary STL size valid');

  const zip = buildMoldZip(kitGrassPeri, 'a180-1-48-forma');
  assert(zip.length > 1000 && zip[0] === 0x50 && zip[1] === 0x4b && zip[2] === 0x03 && zip[3] === 0x04, 'ZIP has valid PK signature');
  const zipAscii = new TextDecoder('latin1').decode(zip);
  assert(zipAscii.includes('NAVOD-ODLEVANI.txt'), 'ZIP contains Czech casting instructions');
  assert(zipAscii.includes('01-a180-1-48-forma-dil-A.stl'), 'ZIP contains dil-A STL');
  assert(zipAscii.includes('02-a180-1-48-forma-dil-B.stl'), 'ZIP contains dil-B STL');
  assert(zipAscii.includes('03-a180-1-48-forma-cepy-strilen-plat.stl'), 'ZIP contains pins plate STL');
  console.log(`  OK  toggles + STL (${stlA.length}/${stlB.length}/${stlPlate.length} B) + ZIP (${zip.length} B)`);
}

console.log(`\nQA-MOLD SUMMARY: ${passed} passed, ${failed} failed.`);
if (failed > 0) process.exit(1);
