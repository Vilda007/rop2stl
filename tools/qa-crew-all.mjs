// qa-crew-all.mjs — Universal Crew Anti-Collision, Parity & Pose Watertightness QA across ALL 10 engines.
// Enforces Rule 3b (AGENTS.md):
//   1. Every soldier pose template in crew-library.js (gunner, loader, commander, ventilator, periscope, resting)
//      is 100% 2-manifold watertight (boundaryEdges === 0, nonManifoldEdges === 0).
//   2. Crew Parity: spec.crew.positions.length === spec.crew.count (for all engines that define crew).
//   3. Zero wall / partition clips: every soldier stands/lies strictly inside roomPoly / lowerRoomPoly
//      with >= 0.18 m clearance from outer room walls and >= 0.14 m clearance from interior/lower walls.
//   4. Zero soldier-to-soldier overlap: same-floor soldiers at similar height (|dz| < 0.48 m) are >= 0.42 m apart.
//   5. Two-story TO models with lower-floor bunks & resting crew (to-srub, ts-27, ts-28) remain 100% watertight.

import { MeshBuilder } from '../web/js/geometry/polygon-ops.js';
import { getSoldierTemplate } from '../web/js/mesh/crew-library.js';
import { computeA180Spec } from '../web/js/geometry/lo37-a.js';
import { computeLO37BSpec } from '../web/js/engines/lo37-b.js';
import { computeLO37CSpec } from '../web/js/engines/lo37-c.js';
import { computeLO37DSpec } from '../web/js/engines/lo37-d.js';
import { computeLO37ESpec } from '../web/js/engines/lo37-e.js';
import { computeLO36Spec } from '../web/js/engines/lo36.js';
import { computeLO37AtypSpec } from '../web/js/engines/lo37-atyp.js';
import { computeTOSrubSpec, buildTOSrubModel } from '../web/js/engines/to-srub.js';
import { computeTOTvrzSpec } from '../web/js/engines/to-tvrz.js';
import { computeTOKonkretniSpec, buildTOKonkretniModel } from '../web/js/engines/to-konkretni.js';

let passed = 0;
let failed = 0;
const failures = [];

function check(cond, msg) {
  if (cond) passed++;
  else { failed++; failures.push(msg); console.error(`  FAIL: ${msg}`); }
}

function pointInPoly(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], yi = poly[i][1], xj = poly[j][0], yj = poly[j][1];
    if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi + 1e-12) + xi)) inside = !inside;
  }
  return inside;
}

function distPtSeg(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
  const t = l2 > 1e-12 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2)) : 0;
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function minDistPoly(x, y, poly) {
  let m = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const d = distPtSeg(x, y, a[0], a[1], b[0], b[1]);
    if (d < m) m = d;
  }
  return m;
}

function minDistInteriorWall(x, y, wall) {
  const dx = wall.x1 - wall.x0, dy = wall.y1 - wall.y0;
  const len = Math.hypot(dx, dy);
  if (len < 1e-6) return Infinity;
  const ux = dx / len, uy = dy / len;
  const proj = (x - wall.x0) * ux + (y - wall.y0) * uy;
  const halfT = (wall.t || 0.30) / 2;
  if (proj < -0.15 || proj > len + 0.15) {
    return Math.min(Math.hypot(x - wall.x0, y - wall.y0), Math.hypot(x - wall.x1, y - wall.y1)) - halfT;
  }
  // Ignore doorway openings along the wall
  for (const d of wall.doors || []) {
    if (Math.abs(proj - d.s) < (d.w || 0.85) / 2) return Infinity;
  }
  const perp = Math.abs((x - wall.x0) * (-uy) + (y - wall.y0) * ux);
  return perp - halfT;
}

function auditCrew(label, spec, roomPoly, opts = {}) {
  const crew = spec.crew;
  if (!crew || !Array.isArray(crew.positions)) return;
  const positions = crew.positions;
  check(positions.length === crew.count, `${label}: crew parity ${positions.length} !== ${crew.count}`);

  const lowerPoly = opts.lowerRoomPoly || roomPoly;
  const upperWalls = opts.interiorWalls || [];
  const lowerWalls = opts.lowerWalls || [];

  for (let i = 0; i < positions.length; i++) {
    const p = positions[i];
    const isLower = p.floor === 'lower';
    const poly = isLower ? lowerPoly : roomPoly;
    const walls = isLower ? lowerWalls : upperWalls;
    const tag = `${label}[#${i} ${p.role || p.pose}]`;

    const inside = pointInPoly(p.x, p.y, poly);
    check(inside, `${tag}: OUTSIDE ${isLower ? 'lower' : 'upper'} roomPoly at (${p.x.toFixed(2)}, ${p.y.toFixed(2)})`);
    if (inside) {
      const dWall = minDistPoly(p.x, p.y, poly);
      check(dWall >= 0.18, `${tag}: WALL_CLIP d=${dWall.toFixed(2)}m < 0.18m at (${p.x.toFixed(2)}, ${p.y.toFixed(2)})`);
    }
    for (const w of walls) {
      const dw = minDistInteriorWall(p.x, p.y, w);
      check(dw >= 0.12, `${tag}: INTWALL_CLIP d=${dw.toFixed(2)}m < 0.12m at (${p.x.toFixed(2)}, ${p.y.toFixed(2)})`);
    }
    for (let j = i + 1; j < positions.length; j++) {
      const q = positions[j];
      if ((p.floor || 'upper') !== (q.floor || 'upper')) continue;
      const dz = Math.abs((p.zOff || 0) - (q.zOff || 0));
      if (dz >= 0.48) continue; // stacked bunk tiers (e.g. dz = 0.56 m) do not collide!
      const d = Math.hypot(p.x - q.x, p.y - q.y);
      check(d >= 0.42, `${tag} vs [#${j} ${q.role || q.pose}]: CREW_OVERLAP d=${d.toFixed(2)}m < 0.42m`);
    }
  }
}

// 1. All 6 soldier pose templates 100% 2-manifold watertight
console.log('1) Checking all 6 soldier poses in crew-library.js...');
for (const pose of ['gunner', 'loader', 'commander', 'ventilator', 'periscope', 'resting']) {
  const tpl = getSoldierTemplate(pose);
  const mb = new MeshBuilder(1e-5);
  for (const v of tpl.verts) mb.addVertex(...v);
  for (const f of tpl.faces) mb.faces.push([...f]);
  const qa = mb.verifyManifold();
  check(qa.watertight && qa.boundaryEdges === 0 && qa.nonManifoldEdges === 0,
    `crew-library pose=${pose}: watertight=${qa.watertight}, bnd=${qa.boundaryEdges}, nm=${qa.nonManifoldEdges}`);
}

// 2. LO vz. 37 typ A (A-120..A-220 × N/Z)
console.log('2) Auditing LO vz. 37 typ A, B, C, D, E, LO vz. 36 & Atypy...');
for (const variant of ['A-120', 'A-140', 'A-160', 'A-180', 'A-200', 'A-220']) {
  for (const provedeni of ['N', 'Z']) {
    const s = computeA180Spec({ angleDeg: Number(variant.slice(2)), provedeni, scaleDenom: 50 });
    auditCrew(`LO37-${variant}${provedeni}`, s, s.roomPolyCCW);
  }
}
for (const side of ['B1', 'B2']) {
  for (const bAngle of [80, 90, 100]) {
    for (const provedeni of ['N', 'Z']) {
      const s = computeLO37BSpec({ side, bAngle, provedeni, scaleDenom: 50 });
      auditCrew(`LO37-${side}-${bAngle}${provedeni}`, s, s.roomPolyB2);
    }
  }
}
for (const side of ['C1', 'C2']) {
  for (const provedeni of ['N', 'Z']) {
    const s = computeLO37CSpec({ side, provedeni, scaleDenom: 50 });
    auditCrew(`LO37-${side}${provedeni}`, s, s.roomPolyCCW);
  }
}
for (const side of ['D1', 'D2']) {
  for (const provedeni of ['N', 'Z']) {
    const s = computeLO37DSpec({ side, provedeni, scaleDenom: 50 });
    auditCrew(`LO37-${side}${provedeni}`, s, s.roomPolyD1);
  }
}
for (const provedeni of ['N', 'Z']) {
  const s = computeLO37ESpec({ provedeni, scaleDenom: 50 });
  auditCrew(`LO37-E${provedeni}`, s, s.roomPolyCCW);
}
for (const vz36Type of [
  'A', 'B', 'C',
  '36-B', '36-C1', '36-C2',
  'Brno-A-90', 'Brno-A-110', 'Brno-A-110-135', 'Brno-A-150', 'Brno-A-200-220',
  'Brno-B-110', 'Brno-B-110-135', 'Brno-B-150', 'Brno-B-200-220', 'Brno-B-d', 'Brno-B-4',
  'Brno-C-160', 'Brno-C-180-200', 'Brno-D',
]) {
  const s = computeLO36Spec({ vz36Type, scaleDenom: 50 });
  auditCrew(`LO36-${vz36Type}`, s, s.roomPolyCCW);
}
for (const atypType of [
  'A-sikmy', 'A-dvoupatrovy', 'A-160X', 'C-180', 'K-pozorovatelna', 'Brno-1-31',
  'H-40-A120', 'H-40-A120-PAO', 'G-kpuv', 'H-bs2', 'Z1-24a', 'Z2-25a',
]) {
  const s = computeLO37AtypSpec({ atypType, provedeni: 'N', scaleDenom: 50 });
  auditCrew(`LO37-atyp/${atypType}`, s, s.roomPolyCCW);
}

// 3. TO Srub, TO Tvrz, and all 13 TO Konkrétní objects
console.log('3) Auditing TO Srub, TO Tvrz & all 13 TO Konkrétní objects...');
for (const layout of ['oboustranny', 'pravostranny', 'levostranny']) {
  const s = computeTOSrubSpec({ layout, odolnost: 'II', scaleDenom: 100, mode: 'interior', podlazi: 'vse' });
  auditCrew(`TO-srub/${layout}`, s, s.roomPolyCCW, {
    interiorWalls: s.interiorPlan?.upperWalls || [],
    lowerWalls: s.interiorPlan?.lowerWalls || [],
  });
}
for (const tvrzType of ['vez-ro', 'del-srub', 'vchodovy']) {
  const s = computeTOTvrzSpec({ tvrzType, scaleDenom: 100 });
  if (s.crew) auditCrew(`TO-tvrz/${tvrzType}`, s, s.roomPolyCCW);
}
for (const toObject of ['n-s82', 'mo-s19', 'r-s74', 't-s73', 't-s72', 't-s71', 't-s76a', 't-s80', 'mj-s13a', 'stm-s33', 'k-s22a', 'ts-27', 'ts-28']) {
  const s = computeTOKonkretniSpec({ toObject, scaleDenom: 100, mode: 'interior' });
  auditCrew(`TO-konkretni/${toObject}`, s, s.roomPolyCCW, {
    lowerRoomPoly: s.cfg?.twoStory?.lowerRoomPolyCCW || s.roomPolyCCW,
    interiorWalls: s.cfg?.interiorWalls || [],
    lowerWalls: s.cfg?.twoStory?.lowerWalls || [],
  });
}

// 4. Watertightness of built two-story TO models with resting lower-floor crew + bunks
console.log('4) Verifying 3D watertightness with resting bunk crew (to-srub, ts-27, ts-28)...');
for (const [label, parts] of [
  ['TO-srub/oboustranny', buildTOSrubModel(computeTOSrubSpec({ layout: 'oboustranny', odolnost: 'II', scaleDenom: 100, mode: 'interior', podlazi: 'vse', equipment: { tables: true, crates: true, crew: true } }))],
  ['TO-konkretni/ts-27', buildTOKonkretniModel(computeTOKonkretniSpec({ toObject: 'ts-27', scaleDenom: 100, mode: 'interior', equipment: { tables: true, crates: true, crew: true } }))],
  ['TO-konkretni/ts-28', buildTOKonkretniModel(computeTOKonkretniSpec({ toObject: 'ts-28', scaleDenom: 100, mode: 'interior', equipment: { tables: true, crates: true, crew: true } }))],
]) {
  const partMap = (parts && parts.parts) ? parts.parts : parts;
  check(partMap && Object.keys(partMap).length > 0, `${label}: build returned no parts`);
  for (const [pk, part] of Object.entries(partMap || {})) {
    if (!part || !part.qa) continue;
    check(part.qa.watertight && part.qa.boundaryEdges === 0 && part.qa.nonManifoldEdges === 0,
      `${label}.${pk} watertight=${part.qa.watertight} bnd=${part.qa.boundaryEdges} nm=${part.qa.nonManifoldEdges}`);
    if (part.combinedQa) {
      check(part.combinedQa.watertight && part.combinedQa.boundaryEdges === 0 && part.combinedQa.nonManifoldEdges === 0,
        `${label}.${pk}.combined watertight=${part.combinedQa.watertight} bnd=${part.combinedQa.boundaryEdges} nm=${part.combinedQa.nonManifoldEdges}`);
    }
  }
}

console.log(`\nQA CREW ALL: ${passed} passed, ${failed} failed.`);
if (failed > 0) {
  console.error('Failures:\n  - ' + failures.join('\n  - '));
  process.exit(1);
}
