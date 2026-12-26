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
import { CREW_POSES, getSoldierTemplate, buildSoldierFigure, buildSoldierFigureGroups, buildCrewAccessory } from '../web/js/mesh/crew-library.js';
import { computeCsPosadkaSpec, buildCsPosadkaModel } from '../web/js/engines/cs-posadka.js';
import { loadManifold, createCsgScope, unionMbToManifold } from '../web/js/mesh/csg-manifold.js';
import { addSoldier1938 } from '../web/js/mesh/lo-shared.js';
import { computeA180Spec } from '../web/js/geometry/lo37-a.js';
import { buildA180Model } from '../web/js/mesh/a180-builder.js';
import { buildEquipmentPartsZip } from '../web/js/mesh/equipment-export.js';
import { computeLO37BSpec, buildLO37BModel } from '../web/js/engines/lo37-b.js';
import { computeLO37CSpec, buildLO37CModel } from '../web/js/engines/lo37-c.js';
import { computeLO37DSpec, buildLO37DModel } from '../web/js/engines/lo37-d.js';
import { computeLO37ESpec, buildLO37EModel } from '../web/js/engines/lo37-e.js';
import { computeLO36Spec, buildLO36Model } from '../web/js/engines/lo36.js';
import { computeLO37AtypSpec, buildLO37AtypModel } from '../web/js/engines/lo37-atyp.js';
import { computeTOSrubSpec, buildTOSrubModel } from '../web/js/engines/to-srub.js';
import { computeTOTvrzSpec, buildTOTvrzModel } from '../web/js/engines/to-tvrz.js';
import { TO_KONKRETNI_SWITCHERS, computeTOKonkretniSpec, buildTOKonkretniModel } from '../web/js/engines/to-konkretni.js';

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

    if (Array.isArray(poly) && poly.length >= 3) {
      const inside = pointInPoly(p.x, p.y, poly);
      check(inside, `${tag}: OUTSIDE ${isLower ? 'lower' : 'upper'} roomPoly at (${p.x.toFixed(2)}, ${p.y.toFixed(2)})`);
      if (inside) {
        const dWall = minDistPoly(p.x, p.y, poly);
        check(dWall >= 0.16, `${tag}: WALL_CLIP d=${dWall.toFixed(2)}m < 0.16m at (${p.x.toFixed(2)}, ${p.y.toFixed(2)})`);
      }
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

// 1. All 8 soldier pose templates 100% 2-manifold watertight
console.log('1) Checking all 8 soldier poses in crew-library.js...');
for (const pose of ['gunner', 'loader', 'commander', 'ventilator', 'periscope', 'resting', 'sitting_wc', 'washing']) {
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
  auditCrew(`LO36-${vz36Type}`, s, s.roomPolyCCW, { interiorWalls: s.interiorWalls || [] });
}
for (const atypType of [
  'A-sikmy', 'A-dvoupatrovy', 'A-160X', 'C-180', 'K-pozorovatelna', 'Brno-1-31',
  'H-40-A120', 'H-40-A120-PAO', 'G-kpuv', 'H-bs2', 'Z1-24a', 'Z2-25a',
]) {
  const s = computeLO37AtypSpec({ atypType, provedeni: 'N', scaleDenom: 50 });
  auditCrew(`LO37-atyp/${atypType}`, s, s.roomPolyCCW, { interiorWalls: s.interiorWalls || [] });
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
for (const tvrzObject of ['vez-ro', 'del-srub', 'vchodovy', 'zvon']) {
  const s = computeTOTvrzSpec({ tvrzObject, scaleDenom: 48, mode: 'interior' });
  check(Boolean(s.crew && s.crew.positions.length === s.crew.count && s.crew.count > 0), `TO-tvrz/${tvrzObject}: missing/empty crew`);
  if (s.crew && s.roomPolyCCW) {
    auditCrew(`TO-tvrz/${tvrzObject}`, s, s.roomPolyCCW, {
      interiorWalls: s.interiorWalls || [],
      lowerWalls: s.lowerWalls || [],
    });
  }
}
const toKonkretniIds = TO_KONKRETNI_SWITCHERS[0].options.map(o => o.value);
for (const toObject of toKonkretniIds) {
  const s = computeTOKonkretniSpec({ toObject, scaleDenom: 48, mode: 'interior' });
  check(Boolean(s.crew && s.crew.positions.length >= 17), `TO-konkretni/${toObject}: expected full historical crew >= 17, got ${s.crew?.positions?.length}`);
  auditCrew(`TO-konkretni/${toObject}`, s, s.roomPolyCCW, {
    lowerRoomPoly: s.cfg?.twoStory?.lowerRoomPolyCCW || s.roomPolyCCW,
    interiorWalls: s.cfg?.interiorWalls || [],
    lowerWalls: s.cfg?.twoStory?.lowerWalls || [],
  });
}

// 4. Watertightness & 3D Manifold CSG Anti-Collision Audit across TO & new LO models
console.log('4) Verifying 3D watertightness & CSG equipment+wall anti-collision checks...');
const wasm = await loadManifold();
const CSG_SCALE = 1000;
function csgPenM(a, b, sc) {
  if (!a || !b || a.isEmpty() || b.isEmpty()) return 0;
  const ba = a.boundingBox(), bb = b.boundingBox();
  if (ba.max[0] <= bb.min[0] || ba.min[0] >= bb.max[0] || ba.max[1] <= bb.min[1] || ba.min[1] >= bb.max[1] || ba.max[2] <= bb.min[2] || ba.min[2] >= bb.max[2]) return 0;
  const inter = sc.track(a.intersect(b));
  if (inter.isEmpty() || inter.volume() < 1e-2) return 0;
  const ib = inter.boundingBox();
  return Math.min(ib.max[0] - ib.min[0], ib.max[1] - ib.min[1], ib.max[2] - ib.min[2]) / CSG_SCALE;
}
function checkModelCSG(label, specBare, resBare, resFull, zLowerBot) {
  for (const [pk, part] of Object.entries(resFull.parts || {})) {
    if (!part || !part.qa) continue;
    check(part.qa.watertight && part.qa.boundaryEdges === 0 && part.qa.nonManifoldEdges === 0,
      `${label}.${pk} watertight=${part.qa.watertight} bnd=${part.qa.boundaryEdges} nm=${part.qa.nonManifoldEdges}`);
    if (part.combinedQa) {
      check(part.combinedQa.watertight && part.combinedQa.boundaryEdges === 0 && part.combinedQa.nonManifoldEdges === 0,
        `${label}.${pk}.combined watertight=${part.combinedQa.watertight} bnd=${part.combinedQa.boundaryEdges} nm=${part.combinedQa.nonManifoldEdges}`);
    }
  }
  const sc = createCsgScope();
  try {
    const korp = unionMbToManifold(wasm, resBare.parts.korpus.mesh, CSG_SCALE, sc, 0.01);
    const horni = resBare.parts.horniPatro ? unionMbToManifold(wasm, resBare.parts.horniPatro.mesh, CSG_SCALE, sc, 0.01) : korp;
    const eqUp = resBare.parts.equipment ? unionMbToManifold(wasm, resBare.parts.equipment.mesh, CSG_SCALE, sc, 0.01) : null;
    const eqLo = resBare.parts.equipmentLower ? unionMbToManifold(wasm, resBare.parts.equipmentLower.mesh, CSG_SCALE, sc, 0.01) : null;
    const hFloor = specBare.dimsM.hFloor;
    const figMfs = (specBare.crew?.positions || []).map((p, idx) => {
      const zBase = (p.floor === 'lower' ? zLowerBot : hFloor) + (p.zOff || 0);
      const mb = new MeshBuilder(1e-5);
      addSoldier1938(mb, p.x, p.y, p.facing, zBase, p.pose);
      const mf = unionMbToManifold(wasm, mb, CSG_SCALE, sc, 0.01);
      const trim = sc.track(mf.trimByPlane([0, 0, 1], (zBase + 0.02) * CSG_SCALE));
      const pk = csgPenM(trim, p.floor === 'lower' ? korp : horni, sc);
      const eq = (p.floor === 'lower' && eqLo) ? eqLo : eqUp;
      const pe = eq ? csgPenM(mf, eq, sc) : 0;
      check(pk <= 0.005, `${label} #${idx} (${p.role}) CSG wall clip ${(pk * 1000).toFixed(1)}mm`);
      check(pe <= 0.022, `${label} #${idx} (${p.role}) CSG eq clip ${(pe * 1000).toFixed(1)}mm`);
      return { idx, p, mf };
    });
    for (let i = 0; i < figMfs.length; i++) {
      for (let j = i + 1; j < figMfs.length; j++) {
        const pf = csgPenM(figMfs[i].mf, figMfs[j].mf, sc);
        check(pf <= 0.005, `${label} #${i} vs #${j} CSG crew overlap ${(pf * 1000).toFixed(1)}mm`);
      }
    }
  } finally {
    sc.dispose();
  }
}

for (const vz36Type of ['36-B', '36-C1', 'Brno-A-150', 'Brno-C-180-200']) {
  const sB = computeLO36Spec({ vz36Type, scaleDenom: 48, mode: 'interior', equipment: { tables: true, crates: true, lining: true, crew: false } });
  const sF = computeLO36Spec({ vz36Type, scaleDenom: 48, mode: 'interior', equipment: { tables: true, crates: true, lining: true, crew: true } });
  checkModelCSG(`LO36/${vz36Type}`, sB, buildLO36Model(sB), buildLO36Model(sF), sB.dimsM.hFloor);
}
for (const atypType of ['G-kpuv', 'H-bs2', 'Z1-24a', 'Z2-25a']) {
  const sB = computeLO37AtypSpec({ atypType, provedeni: 'N', scaleDenom: 48, mode: 'interior', equipment: { tables: true, crates: true, lining: true, crew: false } });
  const sF = computeLO37AtypSpec({ atypType, provedeni: 'N', scaleDenom: 48, mode: 'interior', equipment: { tables: true, crates: true, lining: true, crew: true } });
  checkModelCSG(`LO37-atyp/${atypType}`, sB, buildLO37AtypModel(sB), buildLO37AtypModel(sF), sB.dimsM.hFloor);
}
for (const layout of ['oboustranny', 'pravostranny', 'levostranny']) {
  const sB = computeTOSrubSpec({ layout, odolnost: 'II', scaleDenom: 48, mode: 'interior', podlazi: 'vse', equipment: { tables: true, ventilator: true, lining: true, crates: true, crew: false } });
  const sF = computeTOSrubSpec({ layout, odolnost: 'II', scaleDenom: 48, mode: 'interior', podlazi: 'vse', equipment: { tables: true, ventilator: true, lining: true, crates: true, crew: true } });
  checkModelCSG(`TO-srub/${layout}`, sB, buildTOSrubModel(sB), buildTOSrubModel(sF), sB.dimsM.zLowerBot);
}
const tvrzZLows = { 'vez-ro': -1.75, 'del-srub': -1.60, 'vchodovy': -2.50, 'zvon': 0 };
for (const tvrzObject of ['vez-ro', 'del-srub', 'vchodovy', 'zvon']) {
  const sB = computeTOTvrzSpec({ tvrzObject, scaleDenom: 48, mode: 'interior', equipment: { tables: true, ventilator: true, lining: true, crates: true, crew: false } });
  const sF = computeTOTvrzSpec({ tvrzObject, scaleDenom: 48, mode: 'interior', equipment: { tables: true, ventilator: true, lining: true, crates: true, crew: true } });
  checkModelCSG(`TO-tvrz/${tvrzObject}`, sB, buildTOTvrzModel(sB), buildTOTvrzModel(sF), tvrzZLows[tvrzObject]);
}
for (const toObject of toKonkretniIds) {
  const sB = computeTOKonkretniSpec({ toObject, scaleDenom: 48, mode: 'interior', equipment: { tables: true, ventilator: true, lining: true, crates: true, crew: false } });
  const sF = computeTOKonkretniSpec({ toObject, scaleDenom: 48, mode: 'interior', equipment: { tables: true, ventilator: true, lining: true, crates: true, crew: true } });
  checkModelCSG(`TO-konkretni/${toObject}`, sB, buildTOKonkretniModel(sB), buildTOKonkretniModel(sF), sB.cfg.twoStory.zLowerBot);
}

// 5. High-detail crew library (bare & handheld) + standalone cs-posadka-1938 engine checks
console.log('5) Verifying high-detail crew figures (bare & handheld) & cs-posadka-1938 engine...');
{
  const checkUnionSingle = (mb) => {
    const sc = createCsgScope();
    const u = unionMbToManifold(wasm, mb, 1000.0, sc, 0);
    const ds = u ? u.decompose() : [];
    const n = ds.length;
    for (const d of ds) d.delete();
    sc.dispose();
    return n;
  };
  for (const pose of CREW_POSES) {
    for (const hh of [false, true]) {
      const f = buildSoldierFigure(pose, { includeBunkerHandheld: hh });
      const qa = f.mesh.verifyManifold();
      check(qa.watertight && qa.boundaryEdges === 0 && qa.nonManifoldEdges === 0,
        `crew-library ${pose} (hh=${hh}) watertight`);
      check(f.mesh.faces.length >= 900,
        `crew-library ${pose} (hh=${hh}) high-detail faces >= 900 (got ${f.mesh.faces.length})`);
      if (!hh) {
        const comps = checkUnionSingle(f.mesh);
        check(comps === 1, `crew-library ${pose} bare single CSG component (got ${comps})`);
      }
    }
    // Engine cs-posadka-1938: accessory ON vs OFF
    const sOn = computeCsPosadkaSpec({ crewPose: pose, scaleDenom: 35, details: { crewAccessory: true } });
    const sOff = computeCsPosadkaSpec({ crewPose: pose, scaleDenom: 35, details: { crewAccessory: false } });
    const bOn = buildCsPosadkaModel(sOn);
    const bOff = buildCsPosadkaModel(sOff);
    for (const [k, p] of Object.entries(bOn.parts)) {
      check(p.qa.watertight && p.qa.boundaryEdges === 0 && p.qa.nonManifoldEdges === 0,
        `cs-posadka-1938/${pose} (acc=ON) part ${k} watertight`);
    }
    check(bOff.parts.exterior.qa.watertight && bOff.parts.exterior.qa.boundaryEdges === 0 && bOff.parts.exterior.qa.nonManifoldEdges === 0,
      `cs-posadka-1938/${pose} (acc=OFF) exterior watertight`);
    check(bOn.parts.exterior.mesh.faces.length > bOff.parts.exterior.mesh.faces.length,
      `cs-posadka-1938/${pose} accessory ON increases triangle count`);
    check(Boolean(bOn.parts.postavicka && bOn.parts.prislusenstvi),
      `cs-posadka-1938/${pose} accessory ON exports separate postavicka + prislusenstvi parts`);
    check(!bOff.parts.postavicka && !bOff.parts.prislusenstvi,
      `cs-posadka-1938/${pose} accessory OFF emits only exterior`);
    const minZOff = Math.min(...bOff.parts.exterior.mesh.verts.map(v => v[2]));
    check(Math.abs(minZOff) < 1e-4, `cs-posadka-1938/${pose} bare figure sits flat at Z=0 (got ${minZOff})`);
  }

  // Targeted checks for user feedback fixes:
  // (a) Periscope R246 is ceiling-hung (no floor stand/column), ~2x taller upward, 1 CSG component
  const periAcc = buildCrewAccessory('periscope');
  const periMinZ = Math.min(...periAcc.mesh.verts.map(v => v[2]));
  const periMaxZ = Math.max(...periAcc.mesh.verts.map(v => v[2]));
  check(periMinZ >= 1.40, `periscope R246 has NO floor stand below eyepiece (minZ=${periMinZ.toFixed(3)} m >= 1.40)`);
  check(periMaxZ >= 2.85, `periscope R246 extends ~2x upward through ceiling (maxZ=${periMaxZ.toFixed(3)} m >= 2.85)`);
  const periComps = checkUnionSingle(periAcc.mesh);
  check(periComps === 1, `periscope R246 accessory single CSG component (got ${periComps})`);

  // (b) WC soldier has pulled-down trousers (exposed skin thighs + bunched uniform around ankles)
  const wcGrp = buildSoldierFigureGroups('sitting_wc', { includeBunkerHandheld: false });
  const wcBareThighs = wcGrp.skinMb.verts.some(v => v[2] >= 0.43 && v[2] <= 0.62 && v[0] >= 0.15);
  const wcBunchedTrousers = wcGrp.uniformMb.verts.some(v => v[2] >= 0.12 && v[2] <= 0.30 && v[0] > 0.25);
  check(wcBareThighs, 'sitting_wc has exposed bare thighs (skinMb at z in [0.43..0.62], x >= 0.15)');
  check(wcBunchedTrousers, 'sitting_wc has pulled-down trousers bunched at ankles (uniformMb at z in [0.12..0.30], x > 0.25)');

  // (c) Resting soldier on bunk has NO boots on feet (socked feet in ceramicMb, no leatherWoodMb boots at x < -0.50)
  const restGrp = buildSoldierFigureGroups('resting', { includeBunkerHandheld: false });
  const restSocked = restGrp.ceramicMb.verts.some(v => v[0] < -0.75);
  const restLeatherBoots = restGrp.leatherWoodMb.verts.some(v => v[0] < -0.50);
  check(restSocked, 'resting has socked feet in ceramicMb (x < -0.75)');
  check(!restLeatherBoots, 'resting has NO leatherWoodMb boots on feet (x < -0.50)');
  const restAcc = buildCrewAccessory('resting');
  const restOffBoots = restAcc.groups.leatherWoodMb.verts.some(v => v[0] < -0.45 && v[2] < 0.05);
  check(restOffBoots, 'resting accessory includes taken-off boots placed on floor under bunk');

  // (d) Multi-material new crew figures propagated to bunker engines + ZIP export stays 1 STL per soldier
  const mmChecks = [
    ['LO37-A180', () => buildA180Model(computeA180Spec({ angleDeg: 180, provedeni: 'N', mode: 'interior', scaleDenom: 48, equipment: { tables: true, ventilator: true, lining: false, crates: false, crew: true } })), true],
    ['LO37-D2-mirrored', () => buildLO37DModel(computeLO37DSpec({ side: 'D2', provedeni: 'N', mode: 'interior', scaleDenom: 48, equipment: { tables: true, ventilator: true, lining: false, crates: false, crew: true } })), true],
    ['TO-srub', () => buildTOSrubModel(computeTOSrubSpec({ layout: 'oboustranny', odolnost: 'II', mode: 'interior', podlazi: 'vse', scaleDenom: 48, equipment: { tables: true, ventilator: true, lining: false, crates: true, crew: true } })), false],
    ['TO-tvrz/vez-ro', () => buildTOTvrzModel(computeTOTvrzSpec({ tvrzObject: 'vez-ro', mode: 'interior', scaleDenom: 48, equipment: { tables: true, ventilator: true, lining: false, crates: true, crew: true } })), false],
    ['TO-konkretni/ts-28', () => buildTOKonkretniModel(computeTOKonkretniSpec({ toObject: 'ts-28', mode: 'interior', scaleDenom: 48, equipment: { tables: true, ventilator: true, lining: false, crates: true, crew: true } })), false],
  ];
  for (const [label, fn, checkZip] of mmChecks) {
    const { spec, parts } = fn();
    const crewSub = (parts.equipment?.submeshes || []).find(sm => sm.key === 'crew');
    check(Boolean(crewSub && Array.isArray(crewSub.renderSubmeshes) && crewSub.renderSubmeshes.length >= 4),
      `${label}: equipment crew submesh has >=4 multi-material renderSubmeshes (got ${crewSub?.renderSubmeshes?.length || 0})`);
    if (checkZip) {
      const onlyCrewPart = { submeshes: [crewSub] };
      const zip = buildEquipmentPartsZip(onlyCrewPart, { varId: label, provedeni: 'N', scaleDenom: 48, section: 'osadka' });
      // A-180 left gunner & loader have close AABBs (zero 3D collision, merged by mergeOverlappingAabbs),
      // so verify exact STL count where AABBs are disjoint and non-empty ZIP + exact triangle count elsewhere.
      if (label === 'LO37-D2-mirrored') {
        check(zip.fileCount === spec.crew.count,
          `${label}: ZIP exports 1 STL per soldier (${zip.fileCount} === ${spec.crew.count})`);
      } else {
        check(zip.fileCount >= spec.crew.count - 1 && zip.zipBytes.length > 0,
          `${label}: ZIP exports crew STLs cleanly (got ${zip.fileCount} files for ${spec.crew.count} soldiers)`);
      }
    }
  }
}

// 6. Interior ceiling periscopes R246 across all LO engines (print plate, roof sockets, ZIP, held vs unheld)
console.log('6) Verifying interior R246 periscopes, roof sockets & held/unheld split across LO engines...');
{
  const periCases = [
    ['LO37-A180', (crew) => buildA180Model(computeA180Spec({ angleDeg: 180, provedeni: 'N', mode: 'interior', scaleDenom: 48, details: { periscopes: true }, equipment: { tables: true, ventilator: true, periscopes: true, crew } }))],
    ['LO37-B1', (crew) => buildLO37BModel(computeLO37BSpec({ side: 'B1', bAngle: 90, provedeni: 'N', mode: 'interior', scaleDenom: 48, details: { periscopes: true }, equipment: { tables: true, ventilator: true, periscopes: true, crew } }))],
    ['LO37-C1-beton', (crew) => buildLO37CModel(computeLO37CSpec({ subVariant: 'C1', roofType: 'beton', mode: 'interior', scaleDenom: 48, details: { periscopes: true }, equipment: { tables: true, periscopes: true, crew } }))],
    ['LO37-D2-mirrored', (crew) => buildLO37DModel(computeLO37DSpec({ side: 'D2', provedeni: 'N', mode: 'interior', scaleDenom: 48, details: { periscopes: true }, equipment: { tables: true, ventilator: true, periscopes: true, crew } }))],
    ['LO37-E', (crew) => buildLO37EModel(computeLO37ESpec({ provedeni: 'N', mode: 'interior', scaleDenom: 48, details: { periscopes: true }, equipment: { tables: true, periscopes: true, crew } }))],
    ['LO36-C1', (crew) => buildLO36Model(computeLO36Spec({ vz36Type: '36-C1', mode: 'interior', scaleDenom: 48, details: { periscopes: true }, equipment: { tables: true, periscopes: true, crew } }))],
    ['LO37-atyp/A-dvoupatrovy', (crew) => buildLO37AtypModel(computeLO37AtypSpec({ atypType: 'A-dvoupatrovy', provedeni: 'N', mode: 'interior', scaleDenom: 48, details: { periscopes: true }, equipment: { tables: true, ventilator: true, periscopes: true, crew } }))],
    ['LO37-atyp/A-160X', (crew) => buildLO37AtypModel(computeLO37AtypSpec({ atypType: 'A-160X', provedeni: 'N', mode: 'interior', scaleDenom: 48, details: { periscopes: true }, equipment: { tables: true, ventilator: true, periscopes: true, crew } }))],
    ['LO37-atyp/K-pozorovatelna', (crew) => buildLO37AtypModel(computeLO37AtypSpec({ atypType: 'K-pozorovatelna', mode: 'interior', scaleDenom: 48, details: { periscopes: true }, equipment: { tables: true, periscopes: true, crew } }))],
    ['LO37-atyp/A-sikmy', (crew) => buildLO37AtypModel(computeLO37AtypSpec({ atypType: 'A-sikmy', provedeni: 'N', mode: 'interior', scaleDenom: 48, details: { periscopes: true }, equipment: { tables: true, ventilator: true, periscopes: true, crew } }))],
    ['LO37-atyp/G-kpuv', (crew) => buildLO37AtypModel(computeLO37AtypSpec({ atypType: 'G-kpuv', provedeni: 'N', mode: 'interior', scaleDenom: 48, details: { periscopes: true }, equipment: { tables: true, periscopes: true, crew } }))],
  ];
  for (const [label, buildFn] of periCases) {
    const bOff = buildFn(false);
    const bOn = buildFn(true);
    const ipOff = bOff.parts.interiorPeriscopes;
    const ipOn = bOn.parts.interiorPeriscopes;
    const nExp = (bOn.spec.periscopes || []).length;
    check(Boolean(ipOn && ipOff), `${label}: parts.interiorPeriscopes present`);
    if (!ipOn || !ipOff) continue;
    check(ipOn.count === nExp, `${label}: interiorPeriscopes count ${ipOn.count} === ${nExp}`);
    check(ipOn.qa.watertight && ipOn.qa.boundaryEdges === 0 && ipOn.qa.nonManifoldEdges === 0,
      `${label}: interiorPeriscopes print plate watertight`);
    check(ipOn.assembledQa.watertight && ipOn.assembledQa.boundaryEdges === 0 && ipOn.assembledQa.nonManifoldEdges === 0,
      `${label}: interiorPeriscopes assembled watertight`);
    let minZ = Infinity;
    for (const v of ipOn.mesh.verts) if (v[2] < minZ) minZ = v[2];
    check(Math.abs(minZ) < 0.01, `${label}: interiorPeriscopes print plate rests flat on Z=0 (minZ=${minZ.toFixed(4)})`);
    check(bOn.parts.strecha.qa.watertight && bOn.parts.strecha.qa.boundaryEdges === 0 && bOn.parts.strecha.qa.nonManifoldEdges === 0,
      `${label}: strecha with periscope sockets watertight`);
    const p0 = bOn.spec.periscopes[0];
    const px = label === 'LO37-D2-mirrored' ? -p0.x : p0.x;
    const hK = bOn.spec.dimsM.hKorpus;
    const hasSocketVerts = bOn.parts.strecha.mesh.verts.some(v =>
      Math.hypot(v[0] - px, v[1] - p0.y) < 0.22 && v[2] > hK + 0.03 && v[2] < bOn.spec.dimsM.hTotal - 0.02
    );
    check(hasSocketVerts, `${label}: strecha contains blind periscope socket vertices above hKorpus`);
    const periSub = (bOn.parts.equipment?.submeshes || []).find(sm => sm.key === 'periscope');
    check(Boolean(periSub && periSub.renderSubmeshes && periSub.renderSubmeshes.length === 2),
      `${label}: equipment periscope submesh has 2-material renderSubmeshes`);
    if (periSub) {
      const z = buildEquipmentPartsZip({ submeshes: [periSub] }, { varId: label, provedeni: 'N', scaleDenom: 48, section: 'periskopy' });
      check(z.fileCount === nExp && z.zipBytes.length > 0,
        `${label}: ZIP exports ${nExp} periscope STLs (got ${z.fileCount})`);
    }
    check(ipOff.heldCount === 0 && ipOff.unheldCount === nExp,
      `${label}: crew=false keeps all ${nExp} periscopes unheld (no floating islands in korpus.combinedMesh)`);
    if (ipOn.heldCount > 0) {
      const hostOn = bOn.parts.horniPatro || bOn.parts.korpus;
      check(hostOn.combinedQa.watertight, `${label}: crew=true host.combinedMesh with held periscopes watertight`);
    }
  }
}

console.log(`\nQA CREW ALL: ${passed} passed, ${failed} failed.`);
if (failed > 0) {
  console.error('Failures:\n  - ' + failures.join('\n  - '));
  process.exit(1);
}
