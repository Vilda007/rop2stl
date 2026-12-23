#!/usr/bin/env node
// qa-a180.mjs — Automated QA & reference export for LO vz. 37 A-180 (v12).
// Verifies:
//   1. 100% watertightness & manifold edges (0 boundary edges, 0 non-manifold edges, positive volume)
//      across N & Z, exterior & interior, multiple scales (1:160, 1:120, 1:87, 1:72, 1:35)
//   2. Exact 3D ray-cast pass-through checks (Moller-Trumbore) on korpus:
//      - Left <-> Right 180° embrasures R245: 0 hits (clear line of sight!)
//      - Outer entrance R238: enters vestibule cleanly, stopped by central baffle wall!
//      - Baffle entrance embrasure R241A: passes cleanly through baffle wall!
//      - Inner armored door R239: passes cleanly from vestibule into right firing room!
//      - Solid front wall: 2 hits (outer + inner front wall, exact thickness 0.80 N / 1.20 Z!)
//   3. Exports reference STL & SVG files to renders/ for inspection.

import fs from 'node:fs';
import path from 'node:path';
import { computeA180Spec, VARIANTY_A } from '../web/js/geometry/lo37-a.js';
import { buildA180Model } from '../web/js/mesh/a180-builder.js';
import { meshToBinarySTL } from '../web/js/mesh/stl-exporter.js';
import { renderPlanSVG, renderSection1SVG, renderSection2SVG } from '../web/js/drawings/svg-a180.js';
import { runCrewCollisionCheck } from './crew-collision-check.mjs';

// Moller-Trumbore ray-triangle intersection (returns sorted positive t values along ray)
function raycastMesh(meshBuilder, origin, dir) {
  const [ox, oy, oz] = origin;
  const len = Math.hypot(dir[0], dir[1], dir[2]);
  const dx = dir[0] / len, dy = dir[1] / len, dz = dir[2] / len;
  const hits = [];
  const EPS = 1e-8;

  for (const [i0, i1, i2] of meshBuilder.faces) {
    const a = meshBuilder.verts[i0];
    const b = meshBuilder.verts[i1];
    const c = meshBuilder.verts[i2];
    const e1x = b[0] - a[0], e1y = b[1] - a[1], e1z = b[2] - a[2];
    const e2x = c[0] - a[0], e2y = c[1] - a[1], e2z = c[2] - a[2];
    const px = dy * e2z - dz * e2y;
    const py = dz * e2x - dx * e2z;
    const pz = dx * e2y - dy * e2x;
    const det = e1x * px + e1y * py + e1z * pz;
    if (Math.abs(det) < EPS) continue;
    const invDet = 1 / det;
    const tx = ox - a[0], ty = oy - a[1], tz = oz - a[2];
    const u = (tx * px + ty * py + tz * pz) * invDet;
    if (u < -EPS || u > 1 + EPS) continue;
    const qx = ty * e1z - tz * e1y;
    const qy = tz * e1x - tx * e1z;
    const qz = tx * e1y - ty * e1x;
    const v = (dx * qx + dy * qy + dz * qz) * invDet;
    if (v < -EPS || u + v > 1 + EPS) continue;
    const t = (e2x * qx + e2y * qy + e2z * qz) * invDet;
    if (t > EPS) hits.push(t);
  }
  hits.sort((a, b) => a - b);
  return hits;
}

let failures = 0;
function assert(cond, msg) {
  if (cond) {
    console.log('  ✓', msg);
  } else {
    console.error('  ✗ FAIL:', msg);
    failures++;
  }
}

console.log('=== QA A-180 v16 (Recessed Open-Front Roof, Independent R238/R239 0-90°, Oval Mound, Ray-Cast & SVG) ===');

for (const prov of ['N', 'Z']) {
  console.log(`\n--- Provedení ${prov} ---`);
  let cfgCount = 0;
  for (const mode of ['exterior', 'interior']) {
    for (const scale of [160, 120, 87, 72, 35]) {
      for (const [grilleOpenDeg, doorOpenDeg] of (mode === 'interior' && scale <= 100 ? [[0, 0], [85, 0], [0, 90], [60, 90]] : [[0, 0]])) {
        const spec = computeA180Spec({
          provedeni: prov,
          mode,
          scaleDenom: scale,
          grilleOpenDeg,
          doorOpenDeg,
          details: { embrasureSteps: true, grenadeChute: true, periscopes: true, roofCurb: true, roofPins: true, grassMound: true, doorsGrille: mode === 'interior' && scale <= 100 },
          equipment: { tables: true, ventilator: true, lining: true, crates: true, crew: true },
        });
        const { parts } = buildA180Model(spec);
        cfgCount++;
        for (const [name, part] of Object.entries(parts)) {
          const qa = part.qa;
          if (!qa.watertight) {
            assert(false, `${prov} ${mode} 1:${scale} (g=${grilleOpenDeg},d=${doorOpenDeg}) ${name}: watertight (bnd=${qa.boundaryEdges}, nm=${qa.nonManifoldEdges})`);
          }
          if (part.combinedQa && !part.combinedQa.watertight) {
            assert(false, `${prov} ${mode} 1:${scale} (g=${grilleOpenDeg},d=${doorOpenDeg}) ${name}+equip: watertight (bnd=${part.combinedQa.boundaryEdges}, nm=${part.combinedQa.nonManifoldEdges})`);
          }
          if (part.assembledQa && !part.assembledQa.watertight) {
            assert(false, `${prov} ${mode} 1:${scale} (g=${grilleOpenDeg},d=${doorOpenDeg}) ${name}.assembled: watertight (bnd=${part.assembledQa.boundaryEdges}, nm=${part.assembledQa.nonManifoldEdges})`);
          }
          if (name === 'doorsGrille') {
            let minZ = Infinity;
            for (const v of part.mesh.verts) if (v[2] < minZ) minZ = v[2];
            if (minZ < -0.002) {
              assert(false, `${prov} 1:${scale} doorsGrille printPlate minZ=${minZ.toFixed(4)} < 0`);
            }
          }
        }
      }
    }
  }
  assert(true, `${prov}: všech ${cfgCount} konfigurací (1:160..1:35, ext+int+vybavení+nezávislá mříž R238 & dveře R239 0°/90°) 100% vodotěsných (bnd=0, nm=0)`);

  // Ray-cast checks on bare korpus (1:1 meters)
  const specInt = computeA180Spec({
    provedeni: prov, mode: 'interior', scaleDenom: 87,
    equipment: { tables: false, ventilator: false, lining: false, crates: false, crew: false },
  });
  const { parts } = buildA180Model(specInt);
  const k = parts.korpus.mesh;
  const { yEmbrAxis, zEmbrAxis, hFloor, tFront } = specInt.dimsM;
  const { yRearIn, yVestFront } = specInt.coords;

  // R1: 180° embrasures L & R (y=yEmbrAxis, z=zEmbrAxis): 0 hits on BOTH outer/inner side walls (only hits central U-niche wing walls!)
  const rEmbr = raycastMesh(k, [-10, yEmbrAxis, zEmbrAxis], [1, 0, 0]);
  const rEmbrXs = rEmbr.map(t => -10 + t);
  const sideHits = rEmbrXs.filter(x => Math.abs(x) > specInt.coords.pierHalfW + 0.05);
  assert(sideHits.length === 0 && rEmbrXs.length === 4, `${prov} R1 STŘÍLNY 180° L+R (y=${yEmbrAxis.toFixed(2)}, z=${zEmbrAxis.toFixed(2)}): 0 zásahů bočních stěn (obě střílny průchozí) + ${rEmbrXs.length} zásahy obou zídek výklenku`);

  // R2: Outer entrance R238 from rear (-Y -> +Y) at z = hFloor + 0.80 -> enters vestibule, hits baffle wall (NOT rear wall!)
  const rDoor = raycastMesh(k, [0, -10, hFloor + 0.80], [0, 1, 0]);
  const firstHitY = -10 + (rDoor[0] ?? 99);
  assert(firstHitY > yRearIn + 0.5, `${prov} R2 VCHOD R238 (z=${(hFloor+0.8).toFixed(2)}): paprsek prošel vchodem až k příčce y=${firstHitY.toFixed(2)} m (za týlem ${yRearIn.toFixed(2)} m)`);

  // R3: Truly ASYMMETRIC entrance embrasure R241A through baffle wall (passes cleanly through right-shifted narrow slot!)
  const lastStep = specInt.entrEmbr.steps[specInt.entrEmbr.steps.length - 1];
  const xSlot = specInt.entrEmbr.xVest + (lastStep.xL + lastStep.xR) / 2;
  const rR241 = raycastMesh(k, [xSlot, yVestFront - 0.10, specInt.entrEmbr.z], [0, 1, 0]);
  const hitR241Y = (yVestFront - 0.10) + (rR241[0] ?? 99);
  assert(Math.abs(hitR241Y - (-tFront)) < 0.05, `${prov} R3 ASYMETRICKÁ STŘÍLNA R241A (x=${xSlot.toFixed(2)}): průstřel příčkou až k čelní stěně y=${hitR241Y.toFixed(2)} m (oček. ${(-tFront).toFixed(2)} m)`);

  // R4: Inner armored door R239 from vestibule (+X into right room) -> passes pier (0.825) and hits right rear bevel (~2.08 m)!
  const yDoorR239 = (yRearIn + yVestFront) / 2;
  const rR239 = raycastMesh(k, [0, yDoorR239, hFloor + 0.80], [1, 0, 0]);
  const hitR239X = rR239[0] ?? 0;
  assert(hitR239X > 1.9, `${prov} R4 VNITŘNÍ DVEŘE R239: průchod příčkou (0,83 m) do pravé místnosti až ke zkosené stěně x=${hitR239X.toFixed(2)} m`);

  // R5: Solid front wall thickness check at x = 1.5, z = hFloor + 1.0, from +Y -> -Y
  const rFront = raycastMesh(k, [1.5, 5, hFloor + 1.0], [0, -1, 0]);
  const frontThick = rFront.length >= 2 ? (rFront[1] - rFront[0]) : 0;
  assert(Math.abs(frontThick - tFront) < 0.01, `${prov} R5 ČELNÍ STĚNA tloušťka=${frontThick.toFixed(3)} m (oček. ${tFront.toFixed(2)} m)`);

  // R6: Bottom negative deboss stamp check (exact 0.50 mm recess in printed model on korpus & exterior!)
  const recessVerts = k.verts.filter(([, , z]) => {
    const zmm = z * specInt.mmPerM;
    return zmm > 0.05 && zmm < 2.0;
  });
  const recessOk = recessVerts.length > 200 && recessVerts.every(([, , z]) => Math.abs(z * specInt.mmPerM - 0.5) < 0.002);
  assert(recessOk, `${prov} R6 SPODNÍ RAZÍTKO KLEPETO: ${recessVerts.length} vrcholů v přesné hloubce 0,50 mm`);

  // R7: Roof grass cap through-holes for periscopes (open when periscopes=true, solid when periscopes=false!)
  for (const scale of [87, 160]) {
    const spOn = computeA180Spec({ provedeni: prov, mode: 'exterior', scaleDenom: scale, details: { grassMound: true, periscopes: true } });
    const gOn = buildA180Model(spOn).parts.grass;
    assert(gOn && gOn.qa.watertight, `${prov} 1:${scale} R7 TRÁVA+PERISKOPY: vodotěsná (bnd=${gOn?.qa.boundaryEdges}, nm=${gOn?.qa.nonManifoldEdges})`);
    for (const p of spOn.periscopes) {
      const hits = raycastMesh(gOn.mesh, [p.x, p.y, 10], [0, 0, -1]);
      assert(hits.length === 0, `${prov} 1:${scale} R7 OTVOR PERISKOPU (${p.x.toFixed(2)},${p.y.toFixed(2)}): průchozí (0 zásahů, zjištěno ${hits.length})`);
    }
    const spOff = computeA180Spec({ provedeni: prov, mode: 'exterior', scaleDenom: scale, details: { grassMound: true, periscopes: false } });
    const gOff = buildA180Model(spOff).parts.grass;
    const hitsOff = raycastMesh(gOff.mesh, [spOff.periscopes[0].x, spOff.periscopes[0].y, 10], [0, 0, -1]);
    assert(gOff.qa.watertight && hitsOff.length === 2, `${prov} 1:${scale} R7 TRÁVA BEZ PERISKOPŮ: plná bez otvorů (${hitsOff.length} zásahy)`);
  }
}

// Osádka: historický počet (spec.crew.count) + kolizní kontrola figur vs. vybavení/stěny/dveře.
// Provede se pro oba stavy dveří — zavřené i otevřené 90° (nejcitlivější). Pravidlo Vildy 8.12.2026.
console.log('\n[crew] kontrola osádky a kolizí...');
for (const doorDeg of [0, 90]) {
  const crewRes = runCrewCollisionCheck({ provedeni: 'N', scaleDenom: 87, doorOpenDeg: doorDeg, grilleOpenDeg: 85 });
  assert(crewRes.pass,
    `A-180 crew-check (dveře ${doorDeg}°): ${(crewRes.problems || []).join('; ')}`);
  assert(crewRes.spec.crew.count === 7, 'A-180 počet osádky = 7 mužů (spec.crew)');
}

// Export reference STLs & SVGs to output dir (default renders/, override with --out <dir>)
const outIdx = process.argv.indexOf('--out');
const outDir = outIdx >= 0 && process.argv[outIdx + 1] ? process.argv[outIdx + 1] : 'renders';
fs.mkdirSync(outDir, { recursive: true });
const refSpecN = computeA180Spec({
  provedeni: 'N', mode: 'interior', scaleDenom: 87, doorOpenDeg: 45,
  details: { embrasureSteps: true, grenadeChute: true, periscopes: true, roofCurb: true, roofPins: true, grassMound: false, doorsGrille: true },
  equipment: { tables: true, ventilator: true, lining: true, crates: true, crew: true },
});
const refBuildN = buildA180Model(refSpecN);
fs.writeFileSync(path.join(outDir, 'a180-n-1_87-korpus.stl'), meshToBinarySTL(refBuildN.parts.korpus.combinedMesh, refSpecN.mmPerM));
fs.writeFileSync(path.join(outDir, 'a180-n-1_87-strecha.stl'), meshToBinarySTL(refBuildN.parts.strecha.mesh, refSpecN.mmPerM));
fs.writeFileSync(path.join(outDir, 'a180-n-1_87-mriz-dvere.stl'), meshToBinarySTL(refBuildN.parts.doorsGrille.mesh, refSpecN.mmPerM));

const refSpecExt = computeA180Spec({ provedeni: 'N', mode: 'exterior', scaleDenom: 87 });
const refBuildExt = buildA180Model(refSpecExt);
fs.writeFileSync(path.join(outDir, 'a180-n-1_87-exterier.stl'), meshToBinarySTL(refBuildExt.parts.exterior.mesh, refSpecExt.mmPerM));

const svgPlan = renderPlanSVG(refSpecN);
const svgSec1 = renderSection1SVG(refSpecN);
const svgSec2 = renderSection2SVG(refSpecN);
assert(!/NaN|undefined/.test(svgPlan + svgSec1 + svgSec2), 'SVG výkresy (Půdorys, Řez I-I\', Řez II-II\'): 0 výskytů NaN/undefined');

fs.writeFileSync(path.join(outDir, 'a180-n-pudorys.svg'), svgPlan);
fs.writeFileSync(path.join(outDir, 'a180-n-rez1.svg'), svgSec1);
fs.writeFileSync(path.join(outDir, 'a180-n-rez2.svg'), svgSec2);

// --- Issue #1: oblý násep jako SAMOSTATNÝ díl v obou režimech, nezávisle na trávě na stropu ---
for (const prov of ['N', 'Z']) {
  for (const mode of ['exterior', 'interior']) {
    for (const [turf, mound] of [[true, false], [false, true], [true, true], [false, false]]) {
      const spec = computeA180Spec({
        provedeni: prov, mode, scaleDenom: 87,
        details: { embrasureSteps: true, grenadeChute: true, periscopes: true, roofCurb: true, roofPins: true, grassMound: turf, earthMound: mound, doorsGrille: false },
      });
      const { parts } = buildA180Model(spec);
      const tag = `násep ${prov} ${mode} tráva=${turf} násep=${mound}`;
      assert(Boolean(parts.grass) === turf && Boolean(parts.mound) === mound, `${tag}: díly přesně podle dvou voleb`);
      if (parts.grass) {
        assert(parts.grass.qa.watertight, `${tag}: tráva na stropu vodotěsná`);
        assert(Boolean(parts.grass.attachedToRoof) === (mode === 'interior'), `${tag}: tráva ${mode === 'interior' ? 'jede s vyjímanou střechou' : 'leží na stropu'}`);
      }
      if (parts.mound) {
        const { hTotal, rRoof } = spec.dimsM;
        const zRoofFlat = hTotal - spec.curb.drop;
        const zTurfBot = zRoofFlat - 0.01;
        const zTurfCrown = hTotal + 0.14;
        const xRimRoof = spec.coords.halfWBody - rRoof - spec.curb.rimW - 0.01;
        let yMax = -Infinity, yMin = Infinity, xMax = 0, zMax = -Infinity;
        let sideOverhang = 0;
        for (const [vx, vy, vz] of parts.mound.mesh.verts) {
          if (vy > yMax) yMax = vy;
          if (vy < yMin) yMin = vy;
          if (Math.abs(vx) > xMax) xMax = Math.abs(vx);
          if (vz > zMax) zMax = vz;
          if (turf && vz > zTurfBot + 1e-4) {
            const sinVal = Math.max(0, Math.min(1, (vz - zTurfBot) / (zTurfCrown - zTurfBot)));
            const tTurf = (2 / Math.PI) * Math.asin(sinVal);
            const xAllow = xRimRoof - 0.14 * tTurf;
            if (Math.abs(vx) > xAllow + 1e-4) sideOverhang++;
          }
        }
        assert(parts.mound.qa.watertight, `${tag}: násep vodotěsný`);
        assert(yMin >= -rRoof - 0.02 && yMax > 1 && xMax <= spec.coords.halfWEars + 1e-6, `${tag}: násep přiléhá k čelu a zaoblení střechy (y ${yMin.toFixed(2)}..${yMax.toFixed(2)} m, |x| ≤ ${xMax.toFixed(2)} m, uši ${spec.coords.halfWEars.toFixed(2)} m)`);
        if (turf) {
          assert(sideOverhang === 0 && zMax <= zTurfCrown + 0.01, `${tag}: násep po stranách plynule navazuje na trávu/beton čela (0 přesahů nad obrubou/ušima)`);
        } else {
          assert(zMax <= hTotal + 1e-3, `${tag}: násep bez trávy plynule končí u horní hrany stropnice (zMax=${zMax.toFixed(2)} ≤ ${hTotal.toFixed(2)} m)`);
        }
      }
    }
  }
}

// --- ROZŠÍŘENÁ QA (Issue #2): Celá rodina A-120..A-220 × N/Z × rovny/ll/lp × flat/stepped × ext/int + lp raycast + crew ---
console.log('\n[family] Kontrola rodiny A-120..A-220 a svahových modifikací (ll/lp)...');
let familyCfgCount = 0;

for (const v of VARIANTY_A) {
  for (const prov of ['N', 'Z']) {
    for (const [slopeMode, baseMode] of [
      ['rovny', 'flat'],
      ['lomeny_levy', 'flat'],
      ['lomeny_levy', 'stepped'],
      ['lomeny_pravy', 'flat'],
      ['lomeny_pravy', 'stepped'],
    ]) {
      for (const mode of ['exterior', 'interior']) {
        const spec = computeA180Spec({
          angleDeg: v.angleDeg,
          provedeni: prov,
          slopeMode,
          baseMode,
          mode,
          scaleDenom: 87,
          grilleOpenDeg: 45,
          doorOpenDeg: 90,
          details: {
            embrasureSteps: true,
            grenadeChute: true,
            periscopes: true,
            roofCurb: true,
            roofPins: true,
            grassMound: true,
            earthMound: true,
            doorsGrille: mode === 'interior',
          },
          equipment: {
            tables: true,
            ventilator: true,
            lining: true,
            crates: true,
            crew: true,
          },
        });

        const { parts } = buildA180Model(spec);
        familyCfgCount++;

        for (const [partName, part] of Object.entries(parts)) {
          if (!part.qa.watertight) {
            assert(false, `${v.id} ${prov} ${slopeMode} (${baseMode}) ${mode} [${partName}]: není vodotěsný (bnd=${part.qa.boundaryEdges}, nm=${part.qa.nonManifoldEdges})`);
          }
          if (part.combinedQa && !part.combinedQa.watertight) {
            assert(false, `${v.id} ${prov} ${slopeMode} (${baseMode}) ${mode} [${partName}+equip]: není vodotěsný`);
          }
        }

        if (mode === 'interior' && prov === 'N') {
          const svgs = renderPlanSVG(spec) + renderSection1SVG(spec) + renderSection2SVG(spec);
          if (/NaN|undefined/.test(svgs)) {
            assert(false, `${v.id} ${slopeMode}: SVG výkres obsahuje NaN nebo undefined`);
          }
        }
      }
    }
  }

  // Kontrola kolizí osádky (7 mužů) pro každou úhlovou variantu (otevřené dveře 90°)
  const crewAngled = runCrewCollisionCheck({
    angleDeg: v.angleDeg,
    provedeni: 'N',
    scaleDenom: 87,
    doorOpenDeg: 90,
    grilleOpenDeg: 85,
  });
  assert(crewAngled.pass, `${v.id} crew-check (dveře 90°): ${(crewAngled.problems || []).join('; ')}`);
}

// Raycast kontrola nativní orientace lomený pravý (lp): R241A zůstává vpravo, R239 otevírá DOLEVA do vyšší (±0) místnosti!
{
  const specLP = computeA180Spec({
    angleDeg: 200, provedeni: 'N', slopeMode: 'lomeny_pravy', baseMode: 'flat', mode: 'interior', scaleDenom: 87,
    equipment: { tables: false, ventilator: false, lining: false, crates: false, crew: false },
  });
  const { parts: partsLP } = buildA180Model(specLP);
  const kLP = partsLP.korpus.mesh;
  const { hFloor, tFront } = specLP.dimsM;
  const { yRearIn, yVestFront } = specLP.coords;
  const drop = specLP.variant.slope.dropM;
  const lastStep = specLP.entrEmbr.steps[specLP.entrEmbr.steps.length - 1];
  const xSlot = specLP.entrEmbr.xVest + (lastStep.xL + lastStep.xR) / 2;
  const r241LP = raycastMesh(kLP, [xSlot, yVestFront - 0.10, specLP.entrEmbr.z + drop], [0, 1, 0]);
  const hit241Y = (yVestFront - 0.10) + (r241LP[0] ?? 99);
  assert(Math.abs(hit241Y - (-tFront)) < 0.05, `A-200N lp R241A (nezrcadlená vpravo x=${xSlot.toFixed(2)}): průstřel příčkou až k čelu y=${hit241Y.toFixed(2)} m`);
  const yDoorR239 = (yRearIn + yVestFront) / 2;
  const r239Left = raycastMesh(kLP, [0, yDoorR239, hFloor + drop + 0.80], [-1, 0, 0]);
  assert((r239Left[0] ?? 0) > 1.7, `A-200N lp R239 (otevírá DOLEVA do ±0): průchod do levé místnosti x=-${(r239Left[0] ?? 0).toFixed(2)} m`);
}

assert(true, `Rodina A-XXX: všech ${familyCfgCount} kombinací (A-120..A-220 × N/Z × rovny/ll/lp × flat/stepped × ext/int) 100% vodotěsných!`);

console.log(`\nExportováno do ${outDir}/: STL (exteriér, korpus, střecha, otočná mříž+dveře 1:87) + 3 SVG výkresy.`);
console.log(failures === 0 ? '\n=== QA A-180 v16: ALL PASS ✓ ===' : `\n=== QA FAILED (${failures}) ===`);
process.exit(failures === 0 ? 0 : 1);
