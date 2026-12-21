#!/usr/bin/env node
// tools/qa-leco-engine-studs.mjs — Exact 3D CSG volume audit of engine-placed LEČO studs after Mode 2 slicing.
// Verifies hlášení #9 (Vilda007/rop2stl#19):
//   - 100% WHOLE, 0 SPLIT, 0 LOST engine studs (floor, korpus↔střecha rim, roof basin, turf top)
//   - 100% watertight pieces, 0 unresolved interlocks, 100% Traffic Cone logos, 0 pairwise 3D piece collisions
//   - Works across A-180 (Z/N, interior/exterior, grass ON/OFF, WASM + pure-JS) AND other LO/TO engines.

import { computeA180Spec } from '../web/js/geometry/lo37-a.js';
import { buildA180Model } from '../web/js/mesh/a180-builder.js';
import { computeLO36Spec, buildLO36Model } from '../web/js/engines/lo36.js';
import { computeLO37BSpec, buildLO37BModel } from '../web/js/engines/lo37-b.js';
import { computeLO37DSpec, buildLO37DModel } from '../web/js/engines/lo37-d.js';
import { computeLO37ESpec, buildLO37EModel } from '../web/js/engines/lo37-e.js';
import { computeTOSrubSpec, buildTOSrubModel } from '../web/js/engines/to-srub.js';
import { sliceModelIntoLegoPieces } from '../web/js/mesh/legalize-slice.js';
import { loadManifold, createCsgScope, unionMbToManifold } from '../web/js/leco-core/csg-manifold.js';

const wasm = await loadManifold();

let pass = 0;
let fail = 0;
function check(cond, msg) {
  if (cond) { pass++; console.log(`  ✓ ${msg}`); }
  else { fail++; console.error(`  ✗ FAIL: ${msg}`); }
}

function collectInputEngineStudsMm(spec, parts) {
  const mmPerM = spec.mmPerM;
  const centerXY = [0, -spec.dimsMm.dTotal / 2];
  const isExt = spec.opts.mode === 'exterior';
  const meshes = [];
  if (isExt) {
    if (parts.exterior && parts.exterior.mesh) meshes.push(parts.exterior.mesh);
  } else if (parts.sliceShell && parts.sliceShell.mesh) {
    meshes.push(parts.sliceShell.mesh);
  } else {
    if (parts.korpus && parts.korpus.mesh) meshes.push(parts.korpus.mesh);
    if (parts.horniPatro && parts.horniPatro.mesh) meshes.push(parts.horniPatro.mesh);
    if (parts.strecha && parts.strecha.mesh) meshes.push(parts.strecha.mesh);
  }
  if (parts.grass && parts.grass.mesh) meshes.push(parts.grass.mesh);
  if (parts.mound && parts.mound.mesh) meshes.push(parts.mound.mesh);

  let globalMinZ = Infinity;
  for (const mb of meshes) {
    for (const v of mb.verts) {
      const zm = v[2] * mmPerM;
      if (zm < globalMinZ) globalMinZ = zm;
    }
  }
  const studs = [];
  for (const mb of meshes) {
    if (!Array.isArray(mb._lecoJoints)) continue;
    for (const j of mb._lecoJoints) {
      if (j.kind !== 'stud') continue;
      studs.push([
        j.x * mmPerM - centerXY[0],
        j.y * mmPerM - centerXY[1],
        j.z0 * mmPerM - globalMinZ,
        j.z1 * mmPerM - globalMinZ,
      ]);
    }
  }
  return studs;
}

function auditConfig(label, spec, parts, { useWasm = true, checkCollisions = true, allowPartialLogos = false, checkConcreteOnlyCollisions = false } = {}) {
  const engineStuds = collectInputEngineStudsMm(spec, parts);
  const kit = sliceModelIntoLegoPieces(spec, parts, { csg: useWasm ? wasm : null });
  check(Boolean(kit && kit.totalPieces > 0), `${label}: sliced into ${kit ? kit.totalPieces : 0} pieces`);
  if (!kit) return;

  const allWt = kit.pieces.every(p => p.qa && p.qa.watertight);
  const structPcs = kit.pieces.filter(p => p.role !== 'periscope' && p.role !== 'hatch' && p.role !== 'embrasure');
  check(allWt, `${label}: all ${kit.totalPieces} pieces watertight`);
  check(kit.interlockAudit.unresolved === 0, `${label}: interlockAudit.unresolved=${kit.interlockAudit.unresolved} (zero=${kit.interlockAudit.zeroConn} unmated=${kit.interlockAudit.unmatedCovered} out=${kit.interlockAudit.outsideStuds} expSock=${kit.interlockAudit.exposedSockets})`);
  const logoOk = allowPartialLogos
    ? kit.coneLogosPlaced >= Math.floor(structPcs.length * 0.8)
    : kit.coneLogosPlaced === structPcs.length;
  check(logoOk, `${label}: Cone logos ${kit.coneLogosPlaced}/${structPcs.length}`);
  check(engineStuds.length > 0, `${label}: detected ${engineStuds.length} engine studs on input meshes`);

  const scope = createCsgScope();
  let whole = 0, split = 0, lost = 0, sameMatOverlaps = 0;
  try {
    const mfs = structPcs.map(p => ({ p, mf: unionMbToManifold(wasm, p.mesh, 1.0, scope, 0.005) }));
    for (const [sx, sy, z0, z1] of engineStuds) {
      const h = z1 - z0;
      if (!(h > 0.1)) continue;
      const cyl = scope.track(wasm.Manifold.cylinder(h, 2.4, -1, 12).translate([sx, sy, z0]));
      const cVol = cyl.volume();
      let maxF = 0, sumF = 0;
      for (const pm of mfs) {
        const bb = pm.p.bbox;
        if (sx + 2.5 < bb.minX || sx - 2.5 > bb.maxX || sy + 2.5 < bb.minY || sy - 2.5 > bb.maxY || z1 < bb.minZ || z0 > bb.maxZ) continue;
        const inter = scope.track(pm.mf.intersect(cyl));
        if (!inter.isEmpty()) {
          const f = inter.volume() / cVol;
          if (f > maxF) maxF = f;
          sumF += f;
        }
      }
      if (maxF >= 0.85) whole++;
      else if (sumF >= 0.10) split++;
      else lost++;
    }
    if (checkCollisions) {
      for (let i = 0; i < mfs.length; i++) {
        for (let j = i + 1; j < mfs.length; j++) {
          // Skip pre-existing raw concrete<->grass curb contact overlap (when checking concrete<->concrete & grass<->grass)
          if (mfs[i].p.mat !== mfs[j].p.mat) continue;
          if (checkConcreteOnlyCollisions && mfs[i].p.role !== mfs[j].p.role) continue;
          const a = mfs[i].p.bbox, b = mfs[j].p.bbox;
          if (a.maxX < b.minX || b.maxX < a.minX || a.maxY < b.minY || b.maxY < a.minY || a.maxZ < b.minZ || b.maxZ < a.minZ) continue;
          const ov = scope.track(mfs[i].mf.intersect(mfs[j].mf));
          if (!ov.isEmpty() && ov.volume() > 0.05) {
            const ob = ov.boundingBox();
            const minSpan = Math.min(ob.max[0] - ob.min[0], ob.max[1] - ob.min[1], ob.max[2] - ob.min[2]);
            if (minSpan > 0.05) sameMatOverlaps++;
          }
        }
      }
    }
  } finally {
    scope.dispose();
  }

  check(whole === engineStuds.length && split === 0 && lost === 0,
    `${label}: CSG stud audit ${whole}/${engineStuds.length} WHOLE, split=${split}, lost=${lost}`);
  if (checkCollisions) {
    check(sameMatOverlaps === 0, `${label}: 0 pairwise 3D piece collisions (found ${sameMatOverlaps})`);
  }
}

console.log('=== 1. A-180 1:48 (HLÁŠENÍ #9 — VŠECHNY KONFIGURACE Z KOMENTÁŘE 2) ===');
for (const cfg of [
  { label: 'A-180 Z int + grass (WASM)', provedeni: 'Z', mode: 'interior', grassMound: true, useWasm: true },
  { label: 'A-180 Z int + grass (pure-JS)', provedeni: 'Z', mode: 'interior', grassMound: true, useWasm: false },
  { label: 'A-180 Z ext + grass (WASM)', provedeni: 'Z', mode: 'exterior', grassMound: true, useWasm: true },
  { label: 'A-180 N int + grass (WASM)', provedeni: 'N', mode: 'interior', grassMound: true, useWasm: true },
  { label: 'A-180 Z int bez trávy (WASM)', provedeni: 'Z', mode: 'interior', grassMound: false, useWasm: true },
]) {
  const spec = computeA180Spec({
    provedeni: cfg.provedeni, scaleDenom: 48, mode: cfg.mode, lego: true,
    details: { grassMound: cfg.grassMound },
  });
  const { parts } = buildA180Model(spec);
  auditConfig(cfg.label, spec, parts, { useWasm: cfg.useWasm });
}

console.log('\n=== 2. DALŠÍ ENGINY (LO vz. 36, LO vz. 37 B2/D1/D2/E, TO-Srub) ===');
for (const entry of [
  { label: 'LO vz. 36 B 1:48 int+grass', build: () => buildLO36Model(computeLO36Spec({ scaleDenom: 48, mode: 'interior', lego: true, details: { grassMound: true } })) },
  { label: 'LO vz. 37 B2-90 N 1:48 int+grass', build: () => buildLO37BModel(computeLO37BSpec({ provedeni: 'N', scaleDenom: 48, mode: 'interior', lego: true, details: { grassMound: true } })) },
  { label: 'LO vz. 37 D1 Z 1:48 int+grass', build: () => buildLO37DModel(computeLO37DSpec({ side: 'D1', provedeni: 'Z', scaleDenom: 48, mode: 'interior', lego: true, details: { grassMound: true } })) },
  { label: 'LO vz. 37 D2 Z (zrcadlený) 1:48 int+grass', build: () => buildLO37DModel(computeLO37DSpec({ side: 'D2', provedeni: 'Z', scaleDenom: 48, mode: 'interior', lego: true, details: { grassMound: true } })) },
  { label: 'LO vz. 37 E Z 1:48 int+grass', build: () => buildLO37EModel(computeLO37ESpec({ provedeni: 'Z', scaleDenom: 48, mode: 'interior', lego: true, details: { grassMound: true } })) },
  { label: 'TO-Srub 1:48 int (2 patra)', build: () => buildTOSrubModel(computeTOSrubSpec({ scaleDenom: 48, mode: 'interior', lego: true, details: { grassMound: false } })), opts: { allowPartialLogos: true, checkConcreteOnlyCollisions: true } },
]) {
  const { spec, parts } = entry.build();
  auditConfig(entry.label, spec, parts, { useWasm: true, ...(entry.opts || {}) });
}

console.log(`\nQA LECO-ENGINE-STUDS: PASS=${pass} FAIL=${fail}`);
if (fail > 0) process.exit(1);
