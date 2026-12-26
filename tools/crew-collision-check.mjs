#!/usr/bin/env node
// crew-collision-check.mjs — deterministický 3D CSG (manifold-3d WASM) test kolizí osádky
// vs. vybavení/stěny/dveře (standard celého katalogu).
//
// Kontroluje (exact 3D Manifold solid intersection + minGap):
//   1. počet figur == spec.crew.count (historicky správná osádka — pravidlo Vildy 8.12.2026 pro VŠECHNY objekty),
//   2. žádná figurka neproniká do stěn (korpus), vybavení (stolky/lafeta/ventilátor/bedny/výdřeva),
//      ani do listu otevřených dveří R239/mříže R238 (doorOpenDeg/grilleOpenDeg v opts),
//   3. vzájemný odstup figur (bez průniku; min. clearance FIG_GAP).
//
// Použití: node tools/crew-collision-check.mjs [--dump-boxes] [--provedeni N|Z] [--door-deg 90] [--grille-deg 85]
// Modul:   import { runCrewCollisionCheck } from './crew-collision-check.mjs'

import { computeA180Spec } from '../web/js/geometry/lo37-a.js';
import { buildA180Model, buildInteriorEquipmentGroups } from '../web/js/mesh/a180-builder.js';
import { loadManifold, createCsgScope, unionMbToManifold } from '../web/js/mesh/csg-manifold.js';

// Top-level await keeps `runCrewCollisionCheck(...)` 100% synchronous for callers like tools/qa-a180.mjs!
const wasm = await loadManifold();

const PEN_TOL = 0.0015; // m — tolerovaná kontaktní kolize (< 1,5 mm = svařovací hrany/společné plochy)
const FIG_GAP = 0.05;   // m — minimální vzájemný odstup figur; střídavě se postavy dotýkají
const CONTACT_Z = 1.05; // m — rolový toleranční model: nad touto výškou jsou ruce/rukáv v kontaktní zóně
const CONTACT_TOL = 0.03; // m — povolený průnik ruky/rukávu do kovu (ruce na lafetě/zbrani; [FOTO] střelci)
const GROUND_ZMAX = 0.02; // m — trs pod podrážkou (kotvení na podlaze) nekvituje jako kolize do stěn
const SCALE_MM = 1000;    // CSG v reálných milimetrech (1 m = 1000 mm)
const MIN_VOL_MM3 = 1e-2; // < 0.01 mm³ = numerický dotyk ploch bez objemového průniku

export function boxesAndTris(mb) {
  const b = [], t = [];
  for (const [i0, i1, i2] of mb.faces) {
    const A = mb.verts[i0], B = mb.verts[i1], C = mb.verts[i2];
    const box = [Math.min(A[0], B[0], C[0]), Math.max(A[0], B[0], C[0]),
                 Math.min(A[1], B[1], C[1]), Math.max(A[1], B[1], C[1]),
                 Math.min(A[2], B[2], C[2]), Math.max(A[2], B[2], C[2])];
    b.push(box); t.push([A, B, C]);
  }
  return { b, t };
}

/** Measure exact 3D solid penetration depth (shortest intersection bbox span in meters) between two Manifolds. */
function measurePenetrationM(mfA, mfB, scope) {
  if (!mfA || !mfB || mfA.isEmpty() || mfB.isEmpty()) return 0;
  const bbA = mfA.boundingBox();
  const bbB = mfB.boundingBox();
  if (
    bbA.max[0] <= bbB.min[0] || bbA.min[0] >= bbB.max[0] ||
    bbA.max[1] <= bbB.min[1] || bbA.min[1] >= bbB.max[1] ||
    bbA.max[2] <= bbB.min[2] || bbA.min[2] >= bbB.max[2]
  ) {
    return 0;
  }
  const inter = scope.track(mfA.intersect(mfB));
  if (inter.isEmpty() || inter.volume() < MIN_VOL_MM3) return 0;
  const ib = inter.boundingBox();
  const penMm = Math.min(ib.max[0] - ib.min[0], ib.max[1] - ib.min[1], ib.max[2] - ib.min[2]);
  return penMm / SCALE_MM;
}

/** Hlavní kontrola — volatelné synchronně z QA (např. tools/qa-a180.mjs). */
export function runCrewCollisionCheck({ provedeni = 'N', scaleDenom = 87, doorOpenDeg = 0, grilleOpenDeg = 0, dumpBoxes = false } = {}) {
  const spec = computeA180Spec({
    provedeni, mode: 'interior', scaleDenom, doorOpenDeg, grilleOpenDeg,
    equipment: { tables: true, ventilator: true, lining: true, crates: true, crew: true },
  });
  const model = buildA180Model(spec);
  const eq = buildInteriorEquipmentGroups(spec);
  const problems = [];

  if (eq.crewParts.length !== spec.crew.count) {
    problems.push(`POČET FIGUR: ${eq.crewParts.length} != spec.crew.count=${spec.crew.count}`);
  }

  const hFloor = spec.dimsM.hFloor;
  const metalAll = (eq.periscopes && eq.periscopes.allMb && eq.periscopes.allMb.faces.length)
    ? (() => {
        const m = new (eq.metal.constructor)(1e-5);
        m.mergeFrom(eq.metal, 1.0);
        m.mergeFrom(eq.periscopes.allMb, 1.0);
        return m;
      })()
    : eq.metal;
  const rawTargets = [
    ['korpus (stěny)', model.parts.korpus.mesh],
    ['kov (zbraně/ventilátor/periskopy)', metalAll],
    ['nábytek+bedny', eq.woodFurniture],
    ['výdřeva', eq.woodLining],
  ];
  if (model.parts.doorsGrille) {
    rawTargets.push([
      `mříž+dveře (${spec.opts.grilleOpenDeg}/${spec.opts.doorOpenDeg}°)`,
      model.parts.doorsGrille.assembledMesh || model.parts.doorsGrille.mesh,
    ]);
  }

  const figStats = [];
  const contactNotes = [];
  const scope = createCsgScope();

  try {
    // Convert target environments once into Manifold solids (real mm)
    const targetMfs = [];
    for (const [tName, tMb] of rawTargets) {
      if (!tMb || !tMb.faces.length) continue;
      const mf = unionMbToManifold(wasm, tMb, SCALE_MM, scope, 0.01);
      if (tName.startsWith('kov')) {
        const [above, below] = mf.splitByPlane([0, 0, 1], CONTACT_Z * SCALE_MM);
        scope.track(above);
        scope.track(below);
        targetMfs.push({ name: tName, mf, above, below, isMetal: true, isKorpus: false });
      } else {
        targetMfs.push({ name: tName, mf, isMetal: false, isKorpus: tName.startsWith('korpus') });
      }
    }

    // Convert every crew figure into a Manifold solid + floor-trimmed & upper-contact slices
    const figMfs = eq.crewParts.map((cp) => {
      const mf = unionMbToManifold(wasm, cp.mb, SCALE_MM, scope, 0.01);
      const aboveFloor = scope.track(mf.trimByPlane([0, 0, 1], (hFloor + GROUND_ZMAX) * SCALE_MM));
      const aboveContact = scope.track(mf.trimByPlane([0, 0, 1], CONTACT_Z * SCALE_MM));
      return { cp, mf, aboveFloor, aboveContact };
    });

    for (const f of figMfs) {
      const { cp } = f;
      let worst = { pen: 0, target: '' };
      for (const t of targetMfs) {
        let pen = 0;
        if (t.isMetal) {
          // Rolový toleranční model kovu: pod CONTACT_Z přísně; nad CONTACT_Z ruce/rukáv smí kontaktovat zbraň do CONTACT_TOL.
          const penBelow = measurePenetrationM(f.mf, t.below, scope);
          const penAbove = Math.max(0, measurePenetrationM(f.aboveContact, t.above, scope) - CONTACT_TOL);
          pen = Math.max(penBelow, penAbove);
        } else if (t.isKorpus) {
          // Podrážky kotvené na podlaze (z <= hFloor + GROUND_ZMAX) se nevyhodnocují jako kolize se stěnou.
          pen = measurePenetrationM(f.aboveFloor, t.mf, scope);
        } else {
          pen = measurePenetrationM(f.mf, t.mf, scope);
        }
        if (pen > worst.pen) worst = { pen, target: t.name };
      }
      figStats.push({ role: cp.role, x: cp.x, y: cp.y, worst });
      if (worst.pen > PEN_TOL) {
        problems.push(`FIGURKA "${cp.role}" @ (${cp.x.toFixed(2)}, ${cp.y.toFixed(2)}): kolize ${worst.pen.toFixed(4)} m s "${worst.target}"`);
      } else if (worst.pen > 0) {
        contactNotes.push(`kontakt ${worst.pen.toFixed(4)} m "${cp.role}" ~ "${worst.target}" (≤ PEN_TOL ${PEN_TOL} m — povolen)`);
      }
    }

    // Figure-to-figure penetration + exact surface-to-surface minGap check
    const figGapMm = FIG_GAP * SCALE_MM;
    for (let i = 0; i < figMfs.length; i++) {
      for (let j = i + 1; j < figMfs.length; j++) {
        const fi = figMfs[i], fj = figMfs[j];
        const figPen = measurePenetrationM(fi.mf, fj.mf, scope);
        if (figPen > PEN_TOL) {
          problems.push(`FIGURY "${fi.cp.role}" × "${fj.cp.role}": průnik ${figPen.toFixed(4)} m`);
        } else if (figPen === 0 && typeof fi.mf.minGap === 'function') {
          const gapMm = fi.mf.minGap(fj.mf, figGapMm + 10);
          if (gapMm > 0 && gapMm < figGapMm) {
            // Match prior AABB-separation rule: only flag if their bounding boxes are separated by < FIG_GAP
            const ra = fi.mf.boundingBox(), rb = fj.mf.boundingBox();
            const aabbGapM = Math.max(
              Math.max(ra.min[0], rb.min[0]) - Math.min(ra.max[0], rb.max[0]),
              Math.max(ra.min[1], rb.min[1]) - Math.min(ra.max[1], rb.max[1]),
              Math.max(ra.min[2], rb.min[2]) - Math.min(ra.max[2], rb.max[2]),
            ) / SCALE_MM;
            if (aabbGapM > 0 && aabbGapM < FIG_GAP) {
              problems.push(`FIGURY "${fi.cp.role}"–"${fj.cp.role}": clearance jen ${(gapMm / SCALE_MM).toFixed(3)} m`);
            }
          }
        }
      }
    }

    if (dumpBoxes) {
      for (const t of targetMfs) {
        const b = t.mf.boundingBox();
        const vals = [b.min[0], b.max[0], b.min[1], b.max[1], b.min[2], b.max[2]].map(v => (v / SCALE_MM).toFixed(2));
        console.log(`  BOX ${t.name}:`, vals.join(' .. '));
      }
      for (const f of figMfs) {
        const b = f.mf.boundingBox();
        const vals = [b.min[0], b.max[0], b.min[1], b.max[1], b.min[2], b.max[2]].map(v => (v / SCALE_MM).toFixed(2));
        console.log(`  BOX FIG:${f.cp.role}:`, vals.join(' .. '));
      }
    }
  } finally {
    scope.dispose();
  }

  return { pass: problems.length === 0, problems, contactNotes, spec, figStats };
}

// --- CLI ---
if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) {
  const args = process.argv.slice(2);
  const val = (flag) => { const i = args.indexOf(flag); return i >= 0 ? args[i + 1] : undefined; };
  const res = runCrewCollisionCheck({
    provedeni: val('--provedeni') || 'N',
    doorOpenDeg: Number(val('--door-deg') ?? 0),
    grilleOpenDeg: Number(val('--grille-deg') ?? 0),
    dumpBoxes: args.includes('--dump-boxes'),
  });
  console.log(`figurky: ${res.figStats.length} (spec.crew.count=${res.spec.crew.count})`);
  for (const f of res.figStats) {
    console.log(`  ${f.worst.target ? '✗' : '✓'} ${f.role} @(${f.x}, ${f.y})`, f.worst.target ? `kolize ${f.worst.pen.toFixed(4)} m s ${f.worst.target}` : 'bez kolizí');
  }
  console.log(res.pass ? '=== CREW COLLISION CHECK: PASS ✓ ===' : `\n=== CREW CHECK FAILED (${res.problems.length}): ===\n${res.problems.join('\n')}`);
  process.exit(res.pass ? 0 : 1);
}
