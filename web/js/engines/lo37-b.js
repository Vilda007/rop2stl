// lo37-b.js — Parametric SSOT + Watertight 3D Builder + CAD SVG Blueprints for LO vz. 37 typ B (B1/B2 · B-80/90/100 · N/Z).
// Primary source: Denkschrift OKH 1941 (data/sources/plany/lo37-typ-b.jpg).
//   - 1 flanking embrasure (protected by concrete ear) + 1 direct frontal embrasure (angle between axes: 80°, 90°, 100°).
//   - B2 = flanking embrasure & ear on LEFT (-X), direct frontal embrasure on RIGHT (+X).
//   - B1 = exact X-mirror: flanking embrasure & ear on RIGHT (+X), direct frontal embrasure on LEFT (-X).

import { MeshBuilder, ensureCCW, ensureCW, addLegoFloorTop } from '../geometry/polygon-ops.js?v=LATEST';
import {
  MATERIAL_COLORS, mergeAll, findSegmentContaining, openingRingOnSegment, centeredRectRing,
  insetPolygonCCW, roundPolygonCorners, addSteppedEmbrasureInsert, addAsymmetricSteelEmbrasureInsert,
  addRoundedRoofLoft, addOpenSideCurbedRoofLoft, addRoofGrassCap, addBasinGrassCap,
  findNearestVertexIdx, svgCurbedSectionPath,
  periscopeCutouts, computeRoofLegoStuds, addKorpusTopRimWithJoints, addRoofBottomWithJoints,
  computeDoorHingeMetrics, addRobustDoorHingeMount, buildGenericArticulatedDoors,
  addPeriscopesGeneric, addGunTableAndMG, addSoldier1938, makeCrewSubmesh, addGenericBottomStamp,
  filterValidCoolingGrooves, makeCoolingGrooveHoleCW, addCoolingGrooveCavity,
  makeCoolingGrooveAlongCCWEdge, svgCoolingGrooves, computeLiningEdgeSpan,
  fmtM, fmtDual, ptsToPath, svgDefs, dimLineH, dimLineV,
  buildInteriorPeriscopesForBunker,
} from '../mesh/lo-shared.js?v=LATEST';
import { isSeparateEmbrasuresScaleAllowed, EmbrasurePlateCollector } from '../mesh/separate-embrasures.js?v=LATEST';
import {
  extractContourChain, makeFiringArc, addContourEmbankmentLobe, applyTurfTextureToMesh,
} from '../mesh/mound-engine.js?v=LATEST';

export const LO37_B_SWITCHERS = [
  {
    key: 'side',
    label: 'Strana boční střílny',
    options: [
      { value: 'B1', label: 'B1 (boční vpravo · čelní vlevo)' },
      { value: 'B2', label: 'B2 (boční vlevo · čelní vpravo)' },
    ],
  },
  {
    key: 'bAngle',
    label: 'Úhel střílen',
    numeric: true,
    options: [
      { value: 80, label: 'B-80 (80°)' },
      { value: 90, label: 'B-90 (90°)' },
      { value: 100, label: 'B-100 (100°)' },
    ],
  },
  {
    key: 'provedeni',
    label: 'Odolnost',
    options: [
      { value: 'N', label: 'Normální (N)' },
      { value: 'Z', label: 'Zesílený (Z)' },
    ],
  },
  {
    key: 'rokVystavby',
    label: 'Rok výstavby',
    options: [
      { value: '1937', label: '1937 (výdechy výše — 1,76 m)' },
      { value: '1938', label: '1938 (výdechy níže — 1,35 m)' },
    ],
  },
];

// Offset a CCW 2D polygon outward by per-edge distances (exact line-line intersections for Z-resistance thickening)
function offsetPolygonEdgesCCW(pts, edgeDeltas) {
  const n = pts.length;
  const lines = [];
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    const vx = dx / len, vy = dy / len;
    const nx = dy / len, ny = -dx / len; // outward normal for CCW polygon
    const d = edgeDeltas[i] || 0;
    lines.push({ px: a[0] + nx * d, py: a[1] + ny * d, vx, vy });
  }
  const out = [];
  for (let i = 0; i < n; i++) {
    const l1 = lines[(i - 1 + n) % n];
    const l2 = lines[i];
    const det = l1.vx * l2.vy - l1.vy * l2.vx;
    if (Math.abs(det) < 1e-8) {
      out.push([l2.px, l2.py]);
    } else {
      const rx = l2.px - l1.px, ry = l2.py - l1.py;
      const t = (rx * l2.vy - ry * l2.vx) / det;
      out.push([l1.px + t * l1.vx, l1.py + t * l1.vy]);
    }
  }
  return out;
}

// Authoritative 1937 ŘOP PO 11 / Příloha č. 20 floor-plan geometry (docs/plany/lo37-typ-b/)
// Coordinates in meters (SCAD cm / 100): X=0 is vestibule axis, Y=0 is outer rear entrance face (+Y forward)
const TYPE_B_PLANS = {
  'B1-80': {
    dTotalN: 3.25, wBodyN: 5.95, wEarsN: 7.30,
    outerRaw: [[-2.0307, 0.0], [1.7485, 0.0], [3.0483, 1.0258], [2.7972, 2.45], [3.675, 2.45], [3.675, 3.25], [-3.625, 3.25], [-3.625, 1.0097]],
    outerRadii: [0.32, 0.32, 0.36, 0.06, 0.38, 0.38, 0.38, 0.36],
    bodyRaw: [[-2.0307, 0.0], [1.7485, 0.0], [3.0483, 1.0258], [2.6563, 3.25], [-3.625, 3.25], [-3.625, 1.0097]],
    bodyRadii: [0.32, 0.32, 0.36, 0.32, 0.38, 0.36],
    innerRaw: [[-1.325, 0.50], [-0.825, 0.50], [-0.825, 1.35], [-0.525, 1.65], [0.625, 1.65], [0.625, 2.05], [0.825, 2.05], [0.825, 0.50], [1.575, 0.50], [2.4149, 1.1629], [2.1526, 2.65], [-2.825, 2.65], [-2.825, 1.45]],
    flankOutIdx: 2, flankInIdx: 9, directBevelOutIdx: 7, directBevelInIdx: 12, flankBevelOutIdx: 1, flankBevelInIdx: 8,
    earBodyCornerIdx: 3, curb2BodyIdxs: [0, 1, 2],
    chuteOnRear: true, chuteX: 1.30,
    periscopes: [[1.8501, 2.35], [-1.00, 2.15]],
    earPin: [3.22, 2.85],
  },
  'B1-90': {
    dTotalN: 3.45, wBodyN: 6.55, wEarsN: 7.65,
    outerRaw: [[-2.0307, 0.0], [2.925, 0.0], [2.925, 2.65], [4.025, 2.65], [4.025, 3.45], [2.325, 3.45], [-1.20, 3.25], [-3.625, 3.25], [-3.625, 1.0097]],
    outerRadii: [0.32, 0.38, 0.06, 0.38, 0.38, 0.10, 0.10, 0.38, 0.36],
    bodyRaw: [[-2.0307, 0.0], [2.925, 0.0], [2.925, 3.45], [-1.20, 3.25], [-3.625, 3.25], [-3.625, 1.0097]],
    bodyRadii: [0.32, 0.38, 0.32, 0.12, 0.38, 0.36],
    innerRaw: [[-1.325, 0.50], [-0.825, 0.50], [-0.825, 1.35], [-0.525, 1.65], [0.625, 1.65], [0.625, 2.05], [0.825, 2.05], [0.825, 0.50], [2.325, 0.50], [2.325, 2.65], [-2.825, 2.65], [-2.825, 1.45]],
    flankOutIdx: 1, flankInIdx: 8, directBevelOutIdx: 8, directBevelInIdx: 11, flankBevelOutIdx: -1, flankBevelInIdx: -1,
    earBodyCornerIdx: 2, curb2BodyIdxs: [0, 1],
    chuteOnRear: true, chuteX: 1.65, flankEvX: 2.15,
    periscopes: [[1.975, 2.35], [-1.00, 2.15]],
    earPin: [3.48, 3.05],
  },
  'B1-100': {
    dTotalN: 3.25, wBodyN: 5.95, wEarsN: 7.90,
    outerRaw: [[-2.0307, 0.0], [1.5521, 0.0], [2.8180, 0.6879], [3.0370, 1.9302], [4.275, 1.7119], [4.275, 2.5243], [0.1593, 3.25], [-3.625, 3.25], [-3.625, 1.0097]],
    outerRadii: [0.32, 0.32, 0.36, 0.06, 0.38, 0.38, 0.12, 0.38, 0.36],
    bodyRaw: [[-2.0307, 0.0], [1.5521, 0.0], [2.8180, 0.6879], [3.1753, 2.7182], [0.1593, 3.25], [-3.625, 3.25], [-3.625, 1.0097]],
    bodyRadii: [0.32, 0.32, 0.36, 0.32, 0.12, 0.38, 0.36],
    innerRaw: [[-1.325, 0.50], [-0.825, 0.50], [-0.825, 1.35], [-0.525, 1.65], [0.625, 1.65], [0.625, 2.05], [0.825, 2.05], [0.825, 0.50], [1.425, 0.50], [2.2551, 0.9511], [2.4808, 2.2314], [0.1068, 2.65], [-2.825, 2.65], [-2.825, 1.45]],
    flankOutIdx: 2, flankInIdx: 9, directBevelOutIdx: 8, directBevelInIdx: 13, flankBevelOutIdx: 1, flankBevelInIdx: 8,
    earBodyCornerIdx: 3, curb2BodyIdxs: [0, 1, 2],
    chuteOnRear: true, chuteX: 1.20,
    periscopes: [[2.084, 1.9967], [-1.00, 2.15]],
    earPin: [3.65, 2.22],
  },
  'B2-80': {
    dTotalN: 3.25, wBodyN: 5.95, wEarsN: 7.30,
    outerRaw: [[2.0307, 0.0], [3.625, 1.0097], [3.625, 3.25], [-3.675, 3.25], [-3.675, 2.45], [-2.7972, 2.45], [-3.0483, 1.0258], [-1.7485, 0.0]],
    outerRadii: [0.32, 0.36, 0.38, 0.38, 0.38, 0.06, 0.36, 0.32],
    bodyRaw: [[2.0307, 0.0], [3.625, 1.0097], [3.625, 3.25], [-2.6563, 3.25], [-3.0483, 1.0258], [-1.7485, 0.0]],
    bodyRadii: [0.32, 0.36, 0.38, 0.32, 0.36, 0.32],
    innerRaw: [[1.325, 0.50], [2.825, 1.45], [2.825, 2.65], [-2.1526, 2.65], [-2.4149, 1.1629], [-1.575, 0.50], [-0.825, 0.50], [-0.825, 2.05], [-0.625, 2.05], [-0.625, 1.65], [0.525, 1.65], [0.825, 1.35], [0.825, 0.50]],
    flankOutIdx: 5, flankInIdx: 3, directBevelOutIdx: 0, directBevelInIdx: 0, flankBevelOutIdx: 6, flankBevelInIdx: 4,
    earBodyCornerIdx: 3, curb2BodyIdxs: [4, 5, 0],
    chuteOnRear: true, chuteX: -1.30,
    periscopes: [[-1.8501, 2.35], [1.00, 2.15]],
    earPin: [-3.22, 2.85],
  },
  'B2-90': {
    dTotalN: 3.45, wBodyN: 6.55, wEarsN: 7.65,
    outerRaw: [[2.0307, 0.0], [3.625, 1.0097], [3.625, 3.25], [1.20, 3.25], [-2.325, 3.45], [-4.025, 3.45], [-4.025, 2.65], [-2.925, 2.65], [-2.925, 0.9238], [-1.3617, 0.0]],
    outerRadii: [0.32, 0.36, 0.38, 0.10, 0.10, 0.38, 0.38, 0.06, 0.36, 0.32],
    bodyRaw: [[2.0307, 0.0], [3.625, 1.0097], [3.625, 3.25], [1.20, 3.25], [-2.925, 3.45], [-2.925, 0.9238], [-1.3617, 0.0]],
    bodyRadii: [0.32, 0.36, 0.38, 0.12, 0.32, 0.36, 0.32],
    innerRaw: [[1.325, 0.50], [2.825, 1.45], [2.825, 2.65], [-2.325, 2.65], [-2.325, 1.15], [-1.225, 0.50], [-0.825, 0.50], [-0.825, 2.05], [-0.625, 2.05], [-0.625, 1.65], [0.525, 1.65], [0.825, 1.35], [0.825, 0.50]],
    flankOutIdx: 7, flankInIdx: 3, directBevelOutIdx: 0, directBevelInIdx: 0, flankBevelOutIdx: 8, flankBevelInIdx: 4,
    earBodyCornerIdx: 4, curb2BodyIdxs: [5, 6, 0],
    chuteOnRear: false, chuteBevelT: 0.35, evBevelT: 0.72,
    periscopes: [[-2.075, 2.30], [1.00, 2.15]],
    earPin: [-3.48, 3.05],
  },
  'B2-100': {
    dTotalN: 3.25, wBodyN: 5.95, wEarsN: 7.90,
    outerRaw: [[2.0307, 0.0], [3.625, 1.0097], [3.625, 3.25], [-0.1593, 3.25], [-4.275, 2.5243], [-4.275, 1.7119], [-3.0370, 1.9302], [-2.8180, 0.6879], [-1.5521, 0.0]],
    outerRadii: [0.32, 0.36, 0.38, 0.12, 0.38, 0.38, 0.06, 0.36, 0.32],
    bodyRaw: [[2.0307, 0.0], [3.625, 1.0097], [3.625, 3.25], [-0.1593, 3.25], [-3.1753, 2.7182], [-2.8180, 0.6879], [-1.5521, 0.0]],
    bodyRadii: [0.32, 0.36, 0.38, 0.12, 0.32, 0.36, 0.32],
    innerRaw: [[1.325, 0.50], [2.825, 1.45], [2.825, 2.65], [-0.1068, 2.65], [-2.4808, 2.2314], [-2.2551, 0.9511], [-1.425, 0.50], [-0.825, 0.50], [-0.825, 2.05], [-0.625, 2.05], [-0.625, 1.65], [0.525, 1.65], [0.825, 1.35], [0.825, 0.50]],
    flankOutIdx: 6, flankInIdx: 4, directBevelOutIdx: 0, directBevelInIdx: 0, flankBevelOutIdx: 7, flankBevelInIdx: 5,
    earBodyCornerIdx: 4, curb2BodyIdxs: [5, 6, 0],
    chuteOnRear: true, chuteX: -1.20,
    periscopes: [[-2.084, 1.9967], [1.00, 2.15]],
    earPin: [-3.65, 2.22],
  },
};

export function computeLO37BSpec(userOpts = {}) {
  const side = userOpts.side === 'B2' ? 'B2' : 'B1';
  const dirSign = side === 'B1' ? -1 : +1; // B2: flanking -X / direct +X; B1: flanking +X / direct -X (vestibul se NEZRCADLÍ!)
  const mirrored = false;
  const bAngle = [80, 90, 100].includes(Number(userOpts.bAngle)) ? Number(userOpts.bAngle) : 90;
  const isZ = userOpts.provedeni === 'Z';
  const rokVystavby = userOpts.rokVystavby === '1938' ? '1938' : '1937';
  const scaleDenom = Math.max(5, Math.min(1000, Number(userOpts.scaleDenom) || 48));
  const mmPerM = 1000 / scaleDenom;
  const mode = userOpts.mode === 'exterior' ? 'exterior' : 'interior';
  const details = {
    embrasureSteps: true,
    periscopes: true,
    roofCurb: true,
    roofPins: true,
    grenadeChute: true,
    coolingGrooves: false,
    grassMound: false,
    earthMound: false,
    separateEmbrasures: false,
    ...(userOpts.details || {}),
  };
  const equipment = {
    tables: true,
    ventilator: true,
    lining: false,
    crates: false,
    crew: false,
    ...(userOpts.equipment || {}),
  };
  if (userOpts.lego) for (const k of Object.keys(equipment)) equipment[k] = false; // LEGO studs: vybavení na podlaze kolizní

  const plan = TYPE_B_PLANS[`${side}-${bAngle}`];

  // Authoritative 1937 ŘOP PO 11 wall thicknesses (docs/plany/lo37-typ-b/)
  const tFront = isZ ? 1.15 : 0.80;      // ear / flanking side front thickness
  const tFrontDir = isZ ? 0.85 : 0.60;   // thinner front wall at direct-fire embrasure (60 cm N / 85 cm Z)
  const tFlankSide = isZ ? 0.80 : 0.60;  // side wall with flanking embrasure (60 cm N / 80 cm Z)
  const tDirectSide = isZ ? 1.00 : 0.80; // thick side wall & rear bevel of direct-fire room (80 cm N / 100 cm Z)
  const tRear = isZ ? 0.80 : 0.50;       // rear entrance wall (50 cm N / 80 cm Z)
  const dInt = 2.15;                     // 50+65+50+100 -> y_in: 0.50..2.65 m
  const hFloor = 0.50, hInt = 2.00, hRoof = isZ ? 1.00 : 0.60;
  const hKorpus = hFloor + hInt;         // 2.50 m
  const hTotal = hKorpus + hRoof;        // 3.10 / 3.50 m
  const rRoof = isZ ? 0.50 : 0.36;
  const curb = { drop: 0.10, rimW: 0.10, slopeRun: 0.16 };

  // Apply Z-resistance outward edge thickening cleanly if isZ
  const computeEdgeOffsetsZ = (pts) => {
    const n = pts.length;
    const offs = [];
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[(i + 1) % n];
      const dx = b[0] - a[0], dy = b[1] - a[1];
      const len = Math.hypot(dx, dy) || 1;
      const nx = dy / len, ny = -dx / len; // outward normal for CCW
      const midY = (a[1] + b[1]) / 2;
      if (ny < -0.95 && midY < 0.05) offs.push(0.30);          // rear entrance wall: 0.50 -> 0.80
      else if (ny < -0.50 && midY > 1.50) offs.push(0.00);     // ear back edge: keep flush with inner front wall
      else if (ny > 0.95 && Math.abs(midY - 3.25) < 0.02) offs.push(0.25); // direct-fire front wall: 0.60 -> 0.85
      else if (ny > 0.50) offs.push(0.35);                     // ear / thickened front wall: 0.80 -> 1.15
      else offs.push(0.20);                                    // side walls, ear tip & rear bevels: +0.20
    }
    return offs;
  };

  const outerScad = isZ ? offsetPolygonEdgesCCW(plan.outerRaw, computeEdgeOffsetsZ(plan.outerRaw)) : plan.outerRaw;
  const bodyScad  = isZ ? offsetPolygonEdgesCCW(plan.bodyRaw,  computeEdgeOffsetsZ(plan.bodyRaw))  : plan.bodyRaw;
  const innerScad = plan.innerRaw;

  // Center X around bounding box midpoint, and shift Y so maxY = 0.00 (frontmost outer face)
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const [x, y] of outerScad) {
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
  }
  const xMid = (minX + maxX) / 2;
  const yMaxScad = maxY;
  const toModel = ([x, y]) => [x - xMid, y - yMaxScad];

  const rawOuterB2 = outerScad.map(toModel);
  const outerRadii = plan.outerRadii;
  const outerRingB2 = roundPolygonCorners(rawOuterB2, outerRadii, 4);

  const rawBodyGrassB2 = bodyScad.map(toModel);
  const bodyGrassRadii = plan.bodyRadii;
  const roomPolyB2 = ensureCCW(innerScad.map(toModel));

  const wEars = +(maxX - minX).toFixed(3);
  const dTotal = +(maxY - minY).toFixed(3);
  const wBody = +(plan.wBodyN + (isZ ? 0.40 : 0)).toFixed(3);
  const wInt = 5.15;

  const yFrontOut = 0.0;
  const yFrontIn = 2.65 - yMaxScad;
  const yFrontDirOut = (isZ ? 3.50 : 3.25) - yMaxScad;
  const yRearIn = 0.50 - yMaxScad;
  const yRearOut = (isZ ? -0.30 : 0.0) - yMaxScad;
  const yVestFront = 1.15 - yMaxScad;
  const yBaffleFront = 1.65 - yMaxScad;

  // Entrance vestibule (UN-MIRRORED: R238 at X=0, R239 ALWAYS on RIGHT +X pier!)
  const xEntrCenter = 0.0 - xMid;
  const vestHalfW = 0.36; // 0.72 m vestibule width (> 0.65 m doorOuterW -> clean non-degenerate jambs)
  const xVestL = xEntrCenter - vestHalfW;
  const xVestR = xEntrCenter + vestHalfW;
  const xPierL = xEntrCenter - 0.825;
  const xPierR = xEntrCenter + 0.825;
  const xR239 = xPierR;

  const vestPolyB2 = ensureCCW([
    [xVestL, yRearIn],
    [xVestR, yRearIn],
    [xVestR, yVestFront],
    [xVestL, yVestFront],
  ]);

  // Two 5-step main embrasures R245 (exact segment midpoints & normals from authoritative SCAD polygons!)
  const lerp2 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const zEmbrAxis = hFloor + 1.30;
  const fOutA = rawOuterB2[plan.flankOutIdx], fOutB = rawOuterB2[(plan.flankOutIdx + 1) % rawOuterB2.length];
  const fInA  = roomPolyB2[plan.flankInIdx],  fInB  = roomPolyB2[(plan.flankInIdx + 1) % roomPolyB2.length];
  const fDx = fOutB[0] - fOutA[0], fDy = fOutB[1] - fOutA[1], fLen = Math.hypot(fDx, fDy);
  const fNx = fDy / fLen, fNy = -fDx / fLen; // exact outward unit normal of flanking wall!
  const flankInMid = lerp2(fInA, fInB, 0.50);
  // Project flankInMid onto outer flanking wall along outward normal so inner & outer apertures are strictly coaxial!
  const fDot = (fOutA[0] - flankInMid[0]) * fNx + (fOutA[1] - flankInMid[1]) * fNy;
  const flankOutMid = [flankInMid[0] + fNx * fDot, flankInMid[1] + fNy * fDot];

  const xDirectEmbr = (dirSign < 0 ? -1.825 : +1.825) - xMid;
  const steps5 = [
    { d: 0.00, w: 0.66, h: 0.50 },
    { d: 0.16, w: 0.52, h: 0.39 },
    { d: 0.33, w: 0.39, h: 0.30 },
    { d: 0.50, w: 0.27, h: 0.22 },
    { d: 0.66, w: 0.16, h: 0.15 },
  ];
  const embrFlank = {
    name: 'boční',
    outXY: flankOutMid,
    inXY:  flankInMid,
    fireDir: [fNx, fNy],
    wallT: Math.abs(fDot),
    z: zEmbrAxis,
    concreteOuterW: 0.74, concreteOuterH: 0.58, innerW: 0.52, innerH: 0.44,
    steps: steps5,
  };
  const embrDirect = {
    name: 'čelní',
    outXY: [xDirectEmbr, yFrontDirOut],
    inXY:  [xDirectEmbr, yFrontIn],
    fireDir: [0, 1],
    wallT: yFrontDirOut - yFrontIn,
    z: zEmbrAxis,
    concreteOuterW: 0.74, concreteOuterH: 0.58, innerW: 0.52, innerH: 0.44,
    steps: steps5,
  };

  const doorOuterW = 0.65, doorOuterH = 1.56, doorOuterSillZ = hFloor + 0.18;
  const doorInnerW = 0.60, doorInnerH = 1.50, doorInnerSillZ = hFloor + 0.14;

  // Asymmetric stepped defense embrasure (vchodová střílna — LEFT in vestibule, HIGH at +1.45 m):
  //   - Horizontal: flat LEFT cheek (xL = -0.155), 4 anti-ricochet steps on RIGHT cheek (+0.155 -> -0.02)
  //   - Vertical: nearly flat top (+0.18 -> +0.10), 4 rising steps on bottom (-0.19 -> -0.02)
  // + Fresh-air intake grille (RIGHT in vestibule, LOW at +0.64 m, S-shaped duct rising to +0.96 m into R 244 ventilator!)
  const entrEmbr = {
    xVest: xEntrCenter - 0.14,
    xRoom: xEntrCenter - 0.19,
    w: 0.34, h: 0.40, innerW: 0.24, innerH: 0.28,
    z: hFloor + 1.45,
    steps: [
      { d: 0.00, xL: -0.155, xR: +0.155, zB: -0.185, zT: +0.180 },
      { d: 0.22, xL: -0.155, xR: +0.095, zB: -0.130, zT: +0.155 },
      { d: 0.44, xL: -0.155, xR: +0.035, zB: -0.075, zT: +0.130 },
      { d: 0.66, xL: -0.155, xR: -0.025, zB: -0.020, zT: +0.105 },
    ],
  };
  const ventIntake = {
    x: xEntrCenter + 0.17,
    z: hFloor + 0.64,       // lower vestibule intake grille (per PO 11 section II-II')
    zRoom: hFloor + 0.96,   // higher interior exit into R 244 ventilator (S-shaped duct through baffle!)
    w: 0.20,
    h: 0.20,
  };

  // Grenade chute C (skluz R 241 B1/B2 dle PO 11 & docs/plany/lo37-typ-b/)
  let chuteOutXY, chuteInXY;
  if (plan.chuteOnRear) {
    const cx = plan.chuteX - xMid;
    chuteOutXY = [cx, yRearOut];
    chuteInXY  = [cx, yRearIn];
  } else {
    const fbOutA = rawOuterB2[plan.flankBevelOutIdx], fbOutB = rawOuterB2[(plan.flankBevelOutIdx + 1) % rawOuterB2.length];
    const fbInA  = roomPolyB2[plan.flankBevelInIdx],  fbInB  = roomPolyB2[(plan.flankBevelInIdx + 1) % roomPolyB2.length];
    chuteOutXY = lerp2(fbOutA, fbOutB, plan.chuteBevelT);
    chuteInXY  = lerp2(fbInA,  fbInB,  plan.chuteBevelT);
  }
  const grenadeChute = {
    outXY: chuteOutXY,
    inXY:  chuteInXY,
    zOut: hFloor + 0.15,
    zIn:  hFloor + 1.05,
    r: 0.075,
    protrudeIn: 0.22,
  };

  // Exterior exhaust vents (výdechy odvodu spalin) — height per rokVystavby (1937: +1.76 m, 1938: +1.35 m)
  const zExhaust = rokVystavby === '1938' ? (hFloor + 1.35) : (hFloor + 1.76);
  const dbOutA = rawOuterB2[plan.directBevelOutIdx], dbOutB = rawOuterB2[(plan.directBevelOutIdx + 1) % rawOuterB2.length];
  const dbInA  = roomPolyB2[plan.directBevelInIdx],  dbInB  = roomPolyB2[(plan.directBevelInIdx + 1) % roomPolyB2.length];
  let fEvOutXY, fEvInXY;
  if (plan.flankBevelOutIdx < 0) {
    const fx = plan.flankEvX - xMid;
    fEvOutXY = [fx, yRearOut];
    fEvInXY  = [fx, yRearIn];
  } else {
    const fbOutA = rawOuterB2[plan.flankBevelOutIdx], fbOutB = rawOuterB2[(plan.flankBevelOutIdx + 1) % rawOuterB2.length];
    const fbInA  = roomPolyB2[plan.flankBevelInIdx],  fbInB  = roomPolyB2[(plan.flankBevelInIdx + 1) % roomPolyB2.length];
    const tEv = plan.evBevelT != null ? plan.evBevelT : 0.50;
    fEvOutXY = lerp2(fbOutA, fbOutB, tEv);
    fEvInXY  = lerp2(fbInA,  fbInB,  tEv);
  }
  const exhaustVents = [
    { wing: 'flank',  outXY: fEvOutXY, inXY: fEvInXY, z: zExhaust, r: 0.075 },
    { wing: 'direct', outXY: lerp2(dbOutA, dbOutB, 0.50), inXY: lerp2(dbInA, dbInB, 0.50), z: zExhaust, r: 0.075 },
  ];

  // Periscopes R246 (exact coordinates from Příloha č. 20 / docs/plany/lo37-typ-b/)
  const periscopes = plan.periscopes.map(([px, py]) => ({
    x: px - xMid,
    y: py - yMaxScad,
    r: Math.max(0.075, 0.65 / mmPerM),
  }));

  const xDirectSideMid = (dirSign < 0 ? (-3.225 - (isZ ? 0.10 : 0)) : (+3.225 + (isZ ? 0.10 : 0))) - xMid;
  const xRearDirectPin = (dirSign < 0 ? -1.25 : +1.25) - xMid;
  const xFrontDirectPin = (dirSign < 0 ? -2.85 : +2.85) - xMid;
  const pins = {
    r: Math.min(0.13, Math.max(0.09, 1.0 / mmPerM)),
    h: Math.min(0.24, Math.max(0.15, 2.2 / mmPerM)),
    clearR: 0.20 / mmPerM, // (Vilda 18.12. 17:02) univerzální pravidlo: radiální vůle ~0,2 mm vytištěno
    clearH: 0.32 / mmPerM,
    list: [
      { x: plan.earPin[0] - xMid, y: plan.earPin[1] - yMaxScad + (isZ ? 0.16 : 0) },
      { x: xFrontDirectPin, y: (yFrontDirOut + yFrontIn) * 0.5 },
      { x: xDirectSideMid, y: 2.10 - yMaxScad },
      { x: xRearDirectPin, y: yRearOut + tRear * 0.48 },
    ],
  };

  const xIntL = (dirSign < 0 ? +2.325 : -2.325) - xMid;
  const xIntR = (dirSign < 0 ? -2.825 : +2.825) - xMid;
  const xEarTip = (dirSign < 0 ? maxX : minX) - xMid;
  const xDirectOut = (dirSign < 0 ? minX : maxX) - xMid;
  const xFlankOut = flankOutMid[0];
  const yEarTipShift = 0;
  const earBackY = yFrontIn;

  // Full historical crew for LO vz. 37 typ B = 7 men (matching lo37-b.json & data/typ-b.json)
  const dirSignF = dirSign < 0 ? +1 : -1; // +1 in B1 (flanking +X), -1 in B2 (flanking -X)
  const fTx = -fNy, fTy = fNx;
  const crew = {
    count: 7,
    positions: [
      { role: 'střelec boční R245',            pose: 'gunner',     x: flankInMid[0] - fNx * 0.62 - fTx * 0.14 * dirSignF, y: flankInMid[1] - fNy * 0.62 - fTy * 0.14 * dirSignF, facing: Math.atan2(fNy, fNx) },
      { role: 'nabíječ boční R245',            pose: 'loader',     x: flankInMid[0] - fNx * 0.84 - fTx * 0.52 * dirSignF, y: flankInMid[1] - fNy * 0.84 - fTy * 0.52 * dirSignF, facing: Math.atan2(fNy, fNx) },
      { role: 'střelec čelní R245',            pose: 'gunner',     x: xDirectEmbr,                               y: yFrontIn - 0.88,                            facing: Math.PI / 2 },
      { role: 'nabíječ čelní R245',            pose: 'loader',     x: xDirectEmbr + dirSignF * 0.56,             y: yFrontIn - 1.08,                            facing: Math.PI / 2 + dirSignF * 0.35 },
      { role: 'velitel objektu — periskop',    pose: 'periscope',  x: periscopes[1].x + dirSignF * 0.39,         y: periscopes[1].y - 0.14,                      facing: Math.atan2(0.14, -dirSignF * 0.39) },
      { role: 'pozorovatel — boční periskop',  pose: 'periscope',  x: periscopes[0].x - fNx * 0.43,              y: periscopes[0].y - fNy * 0.43,               facing: Math.atan2(fNy, fNx) },
      { role: 'obsluha ventilátoru R244',      pose: 'ventilator', x: ventIntake.x,                              y: yBaffleFront + 0.58,                        facing: -Math.PI / 2 },
    ],
  };

  // Build split-enhanced outer perimeter for authentic PO 11 recessed roof basin (open on blind outer side & banked flanking front!)
  const isB1 = side === 'B1';
  const bodyRim = insetPolygonCCW(rawBodyGrassB2, rRoof + curb.rimW);
  const bodyBasin = insetPolygonCCW(rawBodyGrassB2, rRoof + curb.rimW + curb.slopeRun);
  const earCornerRim = bodyRim[plan.earBodyCornerIdx];
  const xDirRimTarget = xDirectEmbr + (isB1 ? +0.78 : -0.78);
  const xDirInTarget  = xDirRimTarget + (isB1 ? +curb.slopeRun : -curb.slopeRun);
  const xEarRimTarget = earCornerRim[0];
  const xEarInTarget  = xEarRimTarget + (isB1 ? -curb.slopeRun : +curb.slopeRun);
  const yBlindRearCorner = 1.0097 - yMaxScad;
  const yBlindFrontRim = yFrontDirOut - (rRoof + curb.rimW);
  const yBlindFrontIn  = yBlindFrontRim - curb.slopeRun;
  const yBlindRearRim  = yBlindRearCorner + 0.44;
  const yBlindRearIn   = yBlindRearRim + curb.slopeRun;

  // Insert collinear split vertices (r = 0) onto the blind vertical wall and front wall edge(s)
  const rawOuterSplit = [];
  const outerRadiiSplit = [];
  const roofCurbMarkers = {};
  const nRaw = rawOuterB2.length;
  for (let i = 0; i < nRaw; i++) {
    const a = rawOuterB2[i], b = rawOuterB2[(i + 1) % nRaw];
    rawOuterSplit.push(a);
    outerRadiiSplit.push(outerRadii[i]);
    const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
    if (len < 1e-4) continue;
    const nxOut = dy / len, nyOut = -dx / len; // outward normal for CCW
    const nInX = -nxOut, nInY = -nyOut;
    const splits = [];
    // 1) Blind outer vertical wall (x = xDirectOut: -X on B1, +X on B2)
    if (Math.abs(dx) < 0.01 && len > 1.8 && ((isB1 && nxOut < -0.95) || (!isB1 && nxOut > 0.95))) {
      const yMinE = Math.min(a[1], b[1]), yMaxE = Math.max(a[1], b[1]);
      for (const [key, yVal] of [['blindRearRim', yBlindRearRim], ['blindRearIn', yBlindRearIn], ['blindFrontIn', yBlindFrontIn], ['blindFrontRim', yBlindFrontRim]]) {
        if (yVal > yMinE + 0.08 && yVal < yMaxE - 0.08) {
          const t = (yVal - a[1]) / dy;
          const pt = [a[0], yVal];
          splits.push({ t, pt, key, topPt: [pt[0] + nInX * rRoof, pt[1] + nInY * rRoof] });
        }
      }
    }
    // 2) Front wall edges (nyOut > 0.5): insert ear-side and direct-fire curb transition splits!
    if (nyOut > 0.5 && Math.abs(dx) > 0.4) {
      const xLo = Math.min(a[0], b[0]), xHi = Math.max(a[0], b[0]);
      for (const [key, xTopWanted] of [['earRim', xEarRimTarget], ['earIn', xEarInTarget], ['dirIn', xDirInTarget], ['dirRim', xDirRimTarget]]) {
        const xEdge = xTopWanted - nInX * rRoof;
        if (xEdge > xLo + 0.06 && xEdge < xHi - 0.06) {
          const t = (xEdge - a[0]) / dx;
          const pt = [xEdge, a[1] + t * dy];
          splits.push({ t, pt, key, topPt: [pt[0] + nInX * rRoof, pt[1] + nInY * rRoof] });
        }
      }
    }
    splits.sort((p, q) => p.t - q.t);
    for (const sp of splits) {
      rawOuterSplit.push(sp.pt);
      outerRadiiSplit.push(0);
      roofCurbMarkers[sp.key] = sp.topPt;
    }
  }
  const outerRingSplit = roundPolygonCorners(rawOuterSplit, outerRadiiSplit, 4);

  const warnings = [];
  if (tRear * mmPerM < 2.0) warnings.push(`Tenké stěny (${(tRear * mmPerM).toFixed(2)} mm v 1:${scaleDenom}) — doporučeno SLA nebo Exteriér.`);

  return {
    id: `lo37-${side.toLowerCase()}-${bAngle}`,
    engine: 'lo37-b',
    name: `LO vz. 37 — typ ${side}-${bAngle} (${isZ ? 'Z' : 'N'})`,
    side, bAngle, isZ, mirrored, scaleDenom, mmPerM,
    opts: {
      mode, scaleDenom, provedeni: isZ ? 'Z' : 'N', side, bAngle, rokVystavby, details, equipment,
      lego: !!userOpts.lego,
      grilleOpenDeg: Number(userOpts.grilleOpenDeg) || 0,
      doorOpenDeg: Number(userOpts.doorOpenDeg) || 0,
    },
    dimsM: {
      wEars, wBody, wInt, dTotal, dInt,
      tFront, tFrontDir, tSide: tFlankSide, tDirectSide, tRear,
      hFloor, hInt, hRoof, hKorpus, hTotal, rRoof,
      doorOuterW, doorOuterH, doorOuterSillZ, doorInnerW, doorInnerH, doorInnerSillZ,
    },
    dimsMm: {
      wEars: +(wEars * mmPerM).toFixed(1),
      wBody: +(wBody * mmPerM).toFixed(1),
      wInt:  +(wInt * mmPerM).toFixed(1),
      dTotal: +(dTotal * mmPerM).toFixed(1),
      dInt:   +(dInt * mmPerM).toFixed(1),
      tFront: +(tFront * mmPerM).toFixed(1),
      tSide:  +(tFlankSide * mmPerM).toFixed(1),
      tRear:  +(tRear * mmPerM).toFixed(1),
      hFloor: +(hFloor * mmPerM).toFixed(1),
      hInt:   +(hInt * mmPerM).toFixed(1),
      hRoof:  +(hRoof * mmPerM).toFixed(1),
      hKorpus: +(hKorpus * mmPerM).toFixed(1),
      hTotal: +(hTotal * mmPerM).toFixed(1),
      doorOuterW: +(doorOuterW * mmPerM).toFixed(1),
      doorOuterH: +(doorOuterH * mmPerM).toFixed(1),
    },
    coords: {
      dirSign,
      xMid, xEarTip, xFlankOut, xDirectOut,
      xIntL, xIntR, xDirectEmbr, yFrontOut, yFrontDirOut, yFrontIn, yRearIn, yRearOut,
      yVestFront, yBaffleFront, xVestL, xVestR, xPierL, xPierR, xR239, xEntrCenter,
      yEarTipShift, earBackY,
    },
    rawOuterB2: rawOuterSplit, outerRadii: outerRadiiSplit, outerRingB2: outerRingSplit,
    rawBodyGrassB2, bodyGrassRadii, roomPolyB2, vestPolyB2,
    curb, roofCurbData: {
      isB1, markers: roofCurbMarkers,
      curb2RimPts: plan.curb2BodyIdxs.map(idx => bodyRim[idx]),
      curb2BasinPts: plan.curb2BodyIdxs.map(idx => bodyBasin[idx]),
      yFrontDirTop: yFrontDirOut - rRoof,
    },
    embrasures: [embrFlank, embrDirect],
    entrEmbr, ventIntake, grenadeChute, exhaustVents,
    coolingGrooves: (() => {
      const nR = roomPolyB2.length;
      // 1) Direct-fire room groove along its rear beveled wall (plan.directBevelInIdx, len 1.78 m)
      const di = plan.directBevelInIdx;
      const directGroove = makeCoolingGrooveAlongCCWEdge(roomPolyB2[di], roomPolyB2[(di + 1) % nR], 0.21, 0.50);
      // 2) Flanking room groove along the rear angled wall adjacent to the rear vertex of flankInIdx
      const fi = plan.flankInIdx;
      const fj = (fi + 1) % nR;
      const rearCornerIdx = roomPolyB2[fi][1] <= roomPolyB2[fj][1] ? fi : fj;
      const adjIdx = rearCornerIdx === fi ? (fi - 1 + nR) % nR : (fj + 1) % nR;
      const p0 = rearCornerIdx === fi ? roomPolyB2[adjIdx] : roomPolyB2[rearCornerIdx];
      const p1 = rearCornerIdx === fi ? roomPolyB2[rearCornerIdx] : roomPolyB2[adjIdx];
      const flankGroove = makeCoolingGrooveAlongCCWEdge(p0, p1, 0.21, 0.50);
      return [flankGroove, directGroove];
    })(),
    periscopes, pins, crew, warnings,
    doorsRecommended: scaleDenom <= 100,
    doors: (() => {
      const m = computeDoorHingeMetrics(mmPerM);
      const wallClr = Math.max(0.055, m.rIn + 0.015);
      const clrM = 0.35 / mmPerM; // 0.35 mm uniform print clearance on all 4 sides
      return {
        metrics: m,
        pivotR: m.pivotR, socketClearR: m.socketClearR, barR: m.barR,
        // R238 entrance grille: hinged on LEFT (-X) jamb IN THE DOORWAY, recessed >= 10 cm behind outer rear wall face,
        // filling the entire doorway opening with uniform 0.35 mm clearance on all 4 sides (top, bottom, left, right)!
        r238Pivot: {
          x: xEntrCenter - doorOuterW / 2 + wallClr,
          y: yRearOut + Math.max(wallClr, 0.10),
          zBot: doorOuterSillZ + clrM,
          zTop: doorOuterSillZ + doorOuterH - clrM,
          anchorDir: [-1, 0],
          anchorReach: wallClr + 0.08,
          leafStart: -(wallClr - clrM),
          leafW: doorOuterW - 2 * clrM,
          closedAngle: 0,
          swingSign: +1,
        },
        // R239 inner armored door: ALWAYS on RIGHT (+X) side of vestibule, hinges at REAR wall (u týlové stěny), opening inward toward rear wall!
        r239Pivot: {
          x: xR239 + wallClr,
          y: yRearIn + wallClr,
          zBot: doorInnerSillZ + 0.015,
          zTop: doorInnerSillZ + doorInnerH - 0.015,
          anchorDir: [0, -1],
          anchorReach: wallClr + 0.08,
          closedAngle: +Math.PI / 2,
          swingSign: -1,
          handleSide: +1,
        },
      };
    })(),
    variant: { id: `${side}-${bAngle}`, angleDeg: bAngle },
  };
}

function getTypeBFiringArcs(spec) {
  return (spec.embrasures || []).map(em => makeFiringArc(em.inXY, em.fireDir, 30, em.z - 0.32, 0.14));
}

function addTypeBEmbankments(moundMb, spec, zDeck) {
  // Authentic PO 11 (54df25d9 / f7b3402e) Type B embankments:
  //   1. Front embankment along the banked front wall of the flanking chamber (strictly clear of BOTH 60° arcs!)
  //   2. Blind outer flank + rear-outer bevel embankment beside the direct-fire chamber (from clear of direct-fire
  //      60° arc around the blind side wall & rear bevel right up to the entrance wall!)
  const { hTotal, rRoof, doorOuterW } = spec.dimsM;
  const { xEarTip, xDirectOut, xDirectEmbr, xEntrCenter, yFrontDirOut, yRearOut, yEarTipShift } = spec.coords;
  const isB1 = spec.side === 'B1';
  const outer = ensureCCW(spec.outerRingB2);
  const zWallTop = hTotal - rRoof;
  const hasRoofTurf = Boolean(spec.opts.details.grassMound);
  const zTurfSeam = hTotal + 0.125;
  const firingArcs = getTypeBFiringArcs(spec);
  const mk = spec.roofCurbData && spec.roofCurbData.markers;

  // Target points placed slightly OUTSIDE the intended face so extractContourChain always snaps to the right wall!
  // Pull back cleanly from direct-fire embrasure so the 60° firing cone never carves a sharp crease in the front lobe.
  const frontStart = isB1
    ? [xEarTip - 0.45, yEarTipShift + 0.35]
    : [xDirectEmbr - 1.15, yFrontDirOut + 0.35];
  const frontEnd = isB1
    ? [xDirectEmbr + 1.15, yFrontDirOut + 0.35]
    : [xEarTip + 0.45, yEarTipShift + 0.35];
  const frontChain = extractContourChain(outer, frontStart, frontEnd);

  const flankStart = isB1
    ? [xDirectOut - 0.35, yFrontDirOut - 0.55]
    : [xEntrCenter + doorOuterW / 2 + 0.65, yRearOut - 0.35];
  const flankEnd = isB1
    ? [xEntrCenter - doorOuterW / 2 - 0.65, yRearOut - 0.35]
    : [xDirectOut + 0.35, yFrontDirOut - 0.55];
  const flankChain = extractContourChain(outer, flankStart, flankEnd);

  const useTex = Boolean(spec.opts.details.moundTexture && !spec.opts.lego);
  const dst = useTex ? new MeshBuilder(1e-5) : moundMb;
  const seamChains = [];
  const slopeR = (spec.curb && spec.curb.slopeRun) || 0.16;

  if (frontChain.length >= 2) {
    const xEarMark = mk && mk.earIn ? mk.earIn[0] : (isB1 ? xEarTip - 0.85 : xEarTip + 0.85);
    const xDirMark = mk && mk.dirIn ? mk.dirIn[0] : (isB1 ? xDirectEmbr + 0.95 : xDirectEmbr - 0.95);
    const xMinF = Math.min(xEarMark, xDirMark), xMaxF = Math.max(xEarMark, xDirMark);
    const res1 = addContourEmbankmentLobe(dst, {
      chainPts: frontChain,
      outerPolyCCW: outer,
      zGround: 0, zWallTop, zDeck, rRoof, hasRoofTurf, zTurfSeam,
      runM: (hasRoofTurf ? zTurfSeam : zDeck) * 1.65,
      firingArcs,
      endTaperM: isB1 ? [0.55, 1.85] : [1.85, 0.55],
      maxStepM: 0.30, wallEps: 0.026, hugFillet: true,
      filletMaskFn: ([x]) => {
        if (x >= xMinF + 0.08 && x <= xMaxF - 0.08) return 1.0;
        return 0.0;
      },
    });
    if (res1.seamChain.length >= 2) seamChains.push(res1.seamChain);
  }
  if (flankChain.length >= 2) {
    const yFrontM = mk && mk.blindFrontIn ? mk.blindFrontIn[1] : (yFrontDirOut - rRoof - slopeR - 0.15);
    const yRearM  = mk && mk.blindRearIn ? mk.blindRearIn[1] : (yRearOut + 0.85);
    const res2 = addContourEmbankmentLobe(dst, {
      chainPts: flankChain,
      outerPolyCCW: outer,
      zGround: 0, zWallTop, zDeck, rRoof, hasRoofTurf, zTurfSeam,
      runM: (hasRoofTurf ? zTurfSeam : zDeck) * 1.45,
      firingArcs,
      maxStepM: 0.30, wallEps: 0.026, hugFillet: true,
      filletMaskFn: ([x, y]) => {
        const onBlindWall = Math.abs(x - xDirectOut) < 0.12;
        if (!onBlindWall) return 0.0;
        if (y >= yRearM + 0.10 && y <= yFrontM - 0.10) return 1.0;
        return 0.0;
      },
    });
    if (res2.seamChain.length >= 2) seamChains.push(res2.seamChain);
  }

  if (useTex) {
    const texMb = applyTurfTextureToMesh(dst, {
      zLockBottom: 0, ampM: 0.042, noiseScaleM: 1.0, maxEdgeM: 0.32, subdivRounds: 2,
      concretePolyCCW: outer,
      seamChains: hasRoofTurf ? seamChains : null,
      firingArcs, positiveOnly: true,
    });
    moundMb.mergeFrom(texMb, 1.0);
  }
  return seamChains;
}

function addTypeBExhaustVents(metalMb, spec, outer) {
  const wallT = spec.dimsM.tRear;
  for (const v of spec.exhaustVents) {
    const seg = findSegmentContaining(outer, v.outXY[0], v.outXY[1], 0.08);
    if (!seg) continue;
    const dx = seg.b[0] - seg.a[0], dy = seg.b[1] - seg.a[1];
    const nx = dy / seg.len, ny = -dx / seg.len; // outer is CCW -> outward normal
    const ang = Math.atan2(ny, nx) - Math.PI / 2;
    const sz = Math.min(0.24, Math.max(0.20, v.r * 2.4));
    const frameD = 0.04;
    const cx = v.outXY[0] - nx * (frameD * 0.50);
    const cy = v.outXY[1] - ny * (frameD * 0.50);
    const barT = 0.022;
    metalMb.addRotatedBox(cx, cy, sz, frameD, ang, v.z - sz / 2, v.z - sz / 2 + barT);
    metalMb.addRotatedBox(cx, cy, sz, frameD, ang, v.z + sz / 2 - barT, v.z + sz / 2);
    const tx = -ny, ty = nx;
    const sideOff = sz / 2 - barT / 2;
    metalMb.addRotatedBox(cx - tx * sideOff, cy - ty * sideOff, barT, frameD * 0.92, ang, v.z - sz / 2 + barT + 0.002, v.z + sz / 2 - barT - 0.002);
    metalMb.addRotatedBox(cx + tx * sideOff, cy + ty * sideOff, barT, frameD * 0.92, ang, v.z - sz / 2 + barT + 0.002, v.z + sz / 2 - barT - 0.002);
    const lCx = v.outXY[0] - nx * 0.016, lCy = v.outXY[1] - ny * 0.016;
    for (const dz of [-0.048, 0, +0.048]) {
      metalMb.addRotatedBox(lCx, lCy, sz - barT * 2 - 0.008, 0.020, ang, v.z + dz - 0.010, v.z + dz + 0.010);
    }
    metalMb.addLimb(
      [v.outXY[0] - nx * (wallT - 0.08), v.outXY[1] - ny * (wallT - 0.08), v.z],
      [v.outXY[0] - nx * 0.03, v.outXY[1] - ny * 0.03, v.z],
      v.r * 0.94, v.r * 0.94, 12
    );
  }
}

function addTypeBVestibuleIntake(metalMb, spec) {
  const { yVestFront, yBaffleFront } = spec.coords;
  const vi = spec.ventIntake;
  const vz = vi.z, vzRoom = vi.zRoom != null ? vi.zRoom : vi.z, yFace = yVestFront;
  metalMb.addBox(vi.x - vi.w / 2, yFace - 0.03, vz - vi.h / 2, vi.x + vi.w / 2, yFace + 0.04, vz - vi.h / 2 + 0.028);
  metalMb.addBox(vi.x - vi.w / 2, yFace - 0.03, vz + vi.h / 2 - 0.028, vi.x + vi.w / 2, yFace + 0.04, vz + vi.h / 2);
  metalMb.addBox(vi.x - vi.w / 2, yFace - 0.028, vz - vi.h / 2 + 0.024, vi.x - vi.w / 2 + 0.028, yFace + 0.038, vz + vi.h / 2 - 0.024);
  metalMb.addBox(vi.x + vi.w / 2 - 0.028, yFace - 0.028, vz - vi.h / 2 + 0.024, vi.x + vi.w / 2, yFace + 0.038, vz + vi.h / 2 - 0.024);
  for (const dz of [-0.06, -0.02, 0.02, 0.06]) {
    metalMb.addBox(vi.x - vi.w / 2 + 0.02, yFace - 0.024, vz + dz - 0.008, vi.x + vi.w / 2 - 0.02, yFace - 0.004, vz + dz + 0.008);
  }
  for (const dx of [-0.05, 0, 0.05]) {
    metalMb.addBox(vi.x + dx - 0.008, yFace - 0.016, vz - vi.h / 2 + 0.02, vi.x + dx + 0.008, yFace + 0.006, vz + vi.h / 2 - 0.02);
  }
  // S-shaped intake duct through baffle wall: enters low at vestibule (vz) and rises to R 244 blower height (vzRoom)
  // (slight radius step on diagonal connector guarantees 0 shared end-cap edges -> 100% 2-manifold watertight!)
  const yMid1 = yFace + 0.12, yMid2 = yBaffleFront - 0.10;
  metalMb.addLimb([vi.x, yFace, vz], [vi.x, yMid1 + 0.015, vz], 0.072, 0.072, 12);
  metalMb.addLimb([vi.x, yMid1 - 0.010, vz], [vi.x, yMid2 + 0.010, vzRoom], 0.068, 0.068, 12);
  metalMb.addLimb([vi.x, yMid2 - 0.015, vzRoom], [vi.x, yBaffleFront + 0.14, vzRoom], 0.072, 0.072, 12);
}

function addTypeBChuteTermination(metalMb, spec, includeInterior = true) {
  if (!spec.opts.details.grenadeChute || !includeInterior) return;
  const ch = spec.grenadeChute;
  const dx = ch.inXY[0] - ch.outXY[0], dy = ch.inXY[1] - ch.outXY[1], dz = ch.zIn - ch.zOut;
  const len = Math.hypot(dx, dy, dz);
  const ux = dx / len, uy = dy / len, uz = dz / len;
  const rOuter = ch.r + 0.022;

  // Exterior exit is a clean opening in concrete (NO iron pipe protruding outside facade!)
  // Interior: protruding cast-iron pipe pulled cleanly into fighting room + wall collar flange + hinged lid (poklop) + handle
  const pStart = [ch.inXY[0] - ux * 0.05, ch.inXY[1] - uy * 0.05, ch.zIn - uz * 0.05];
  const pEnd   = [ch.inXY[0] + ux * ch.protrudeIn, ch.inXY[1] + uy * ch.protrudeIn, ch.zIn + uz * ch.protrudeIn];
  metalMb.addLimb(pStart, pEnd, rOuter, rOuter, 14);
  metalMb.addLimb(
    [ch.inXY[0] - ux * 0.01, ch.inXY[1] - uy * 0.01, ch.zIn - uz * 0.01],
    [ch.inXY[0] + ux * 0.05, ch.inXY[1] + uy * 0.05, ch.zIn + uz * 0.05],
    rOuter * 1.35, rOuter * 1.35, 14
  );
  const pLidEnd = [pEnd[0] + ux * 0.036, pEnd[1] + uy * 0.036, pEnd[2] + uz * 0.036];
  metalMb.addLimb(pEnd, pLidEnd, rOuter * 1.20, rOuter * 1.14, 14);
  metalMb.addLimb(pLidEnd, [pLidEnd[0] + ux * 0.045, pLidEnd[1] + uy * 0.045, pLidEnd[2] + 0.055], 0.020, 0.020, 8);
}

function addTypeBVentilationAndHoods(metalMb, spec) {
  const { hFloor, hInt } = spec.dimsM;
  const { dirSign, yBaffleFront, yFrontIn, yRearIn, xIntL } = spec.coords;
  const vi = spec.ventIntake;
  const vx = vi.x, zBlower = vi.zRoom != null ? vi.zRoom : vi.z;
  const yDrum0 = yBaffleFront + 0.03, yDrum1 = yBaffleFront + 0.19, yGear1 = yDrum1 + 0.14;

  // R244 Hand Ventilator aligned directly with vestibule intake pipe!
  metalMb.addBox(vx - 0.13, yBaffleFront - 0.01, zBlower - 0.21, vx + 0.13, yGear1 + 0.03, zBlower - 0.16);
  metalMb.addLimb([vx, yBaffleFront - 0.01, zBlower], [vx, yDrum0 + 0.01, zBlower], 0.115, 0.115, 16);
  metalMb.addLimb([vx, yDrum0, zBlower], [vx, yDrum1, zBlower], 0.155, 0.155, 18);
  metalMb.addBox(vx - 0.11, yDrum1 - 0.01, zBlower - 0.16, vx + 0.11, yGear1, zBlower + 0.12);
  metalMb.addLimb([vx, yGear1 - 0.01, zBlower + 0.01], [vx, yGear1 + 0.05, zBlower + 0.01], 0.045, 0.036, 12);
  const yCrankHub = yGear1 + 0.09;
  metalMb.addLimb([vx, yGear1 + 0.03, zBlower + 0.01], [vx, yCrankHub, zBlower + 0.01], 0.020, 0.020, 10);
  metalMb.addLimb([vx, yCrankHub, zBlower + 0.01], [vx, yCrankHub, zBlower + 0.28], 0.017, 0.017, 10);
  metalMb.addLimb([vx, yCrankHub, zBlower + 0.28], [vx, yCrankHub + 0.21, zBlower + 0.28], 0.021, 0.021, 10);

  const zChBot = zBlower + 0.12, zChTop = hFloor + hInt - 0.03;
  metalMb.addBox(vx - 0.12, yDrum0 - 0.01, zChBot - 0.015, vx + 0.12, yDrum1 + 0.02, zChBot + 0.015);
  metalMb.addLoft([
    { z: zChBot,        pts: ensureCCW([[vx - 0.10, yDrum0],       [vx + 0.10, yDrum0],       [vx + 0.10, yDrum1],        [vx - 0.10, yDrum1]]) },
    { z: zChBot + 0.36, pts: ensureCCW([[vx - 0.105, yDrum0],      [vx + 0.105, yDrum0],      [vx + 0.105, yDrum1 + 0.07],[vx - 0.105, yDrum1 + 0.07]]) },
    { z: zChTop - 0.26, pts: ensureCCW([[vx - 0.115, yDrum0],      [vx + 0.115, yDrum0],      [vx + 0.115, yDrum1 + 0.17],[vx - 0.115, yDrum1 + 0.17]]) },
    { z: zChTop,        pts: ensureCCW([[vx - 0.115, yDrum0 + 0.08],[vx + 0.115, yDrum0 + 0.08],[vx + 0.115, yDrum1 + 0.20],[vx - 0.115, yDrum1 + 0.20]]) },
  ], true, true);

  // Bowed Fume Collector Hoods above BOTH embrasures + pipes to rear-bevel/rear-wall exhaust vents!
  const zHoodTop = hFloor + hInt - 0.02, zHoodBot = hFloor + hInt - 0.25;
  const depth = 0.34, thick = 0.032, segs = 12;
  for (const v of spec.exhaustVents) {
    let midXY, tx, ty, ux, uy, halfSpan, pPipeIn;
    if (v.wing === 'flank') {
      const emF = spec.embrasures[0];
      midXY = emF.inXY;
      ux = emF.fireDir[0]; uy = emF.fireDir[1];
      tx = -uy; ty = ux;
      halfSpan = 0.45;
      pPipeIn = [midXY[0] - ux * 0.14, midXY[1] - uy * 0.14, v.z];
    } else {
      const xEmbr = spec.embrasures[1].inXY[0];
      midXY = [xEmbr, yFrontIn];
      tx = 1; ty = 0;
      ux = 0; uy = 1;
      halfSpan = 0.55;
      pPipeIn = [xEmbr + dirSign * 0.38, yFrontIn - 0.14, v.z];
    }
    const outerArc = [], innerArc = [];
    for (let i = 0; i <= segs; i++) {
      const a = -Math.PI / 2 + (Math.PI * i) / segs;
      const dO = depth * Math.pow(Math.max(0, Math.cos(a)), 0.75);
      const dI = Math.max(0.02, (depth - thick) * Math.pow(Math.max(0, Math.cos(a)), 0.75));
      const sO = halfSpan * Math.sin(a), sI = Math.max(0.1, halfSpan - thick * 1.4) * Math.sin(a);
      outerArc.push([midXY[0] + tx * sO - ux * dO, midXY[1] + ty * sO - uy * dO]);
      innerArc.push([midXY[0] + tx * sI - ux * dI, midXY[1] + ty * sI - uy * dI]);
    }
    metalMb.addExtrudedPoly(ensureCCW([...outerArc, ...innerArc.reverse()]), [], zHoodBot, zHoodTop);
    const pWallIn = [v.inXY[0], v.inXY[1], v.z];
    metalMb.addLimb(pPipeIn, pWallIn, v.r, v.r, 12);
    metalMb.addLimb(
      [pWallIn[0] + (pPipeIn[0] - pWallIn[0]) * 0.12, pWallIn[1] + (pPipeIn[1] - pWallIn[1]) * 0.12, v.z],
      pWallIn,
      v.r * 1.35, v.r * 1.35, 12
    );
  }
}

function addTypeBWallTimberLining(woodLiningMb, spec) {
  const { hFloor, hKorpus, doorInnerW, doorInnerH, doorInnerSillZ } = spec.dimsM;
  const { yRearIn, yVestFront, yBaffleFront, xR239 } = spec.coords;
  const { embrasures, entrEmbr, ventIntake, grenadeChute, exhaustVents } = spec;

  const plankT = Math.max(0.033, 0.50 / spec.mmPerM); // prkna 33 mm dle PO 11 Detail 1:2/1:5
  const plankH = 0.22;
  const gap = 0.010;
  const margin = 0.006; // od rohu do rohu (bez mezer v rozích, 0 sdílených vrcholů -> 2-manifold)

  const lineWallSegment = (p0, p1, cutouts = [], initSpan = null) => {
    const dx = p1[0] - p0[0], dy = p1[1] - p0[1];
    const len = Math.hypot(dx, dy);
    if (len < 0.12) return;
    const nx = -dy / len, ny = dx / len; // inward normal for CCW room polygon
    const ang = Math.atan2(dy, dx);
    const zStart = hFloor + 0.008;
    const zEnd = hKorpus - 0.008;
    const baseSpan = initSpan || [margin / len, 1 - margin / len];

    for (let z = zStart; z + 0.06 <= zEnd; z += plankH + gap) {
      const z0 = z, z1 = Math.min(z + plankH, zEnd);
      const zMid = (z0 + z1) / 2;
      let spans = [[baseSpan[0], baseSpan[1]]];
      for (const co of cutouts) {
        if (zMid >= co.z0 && zMid <= co.z1) {
          const nextSpans = [];
          for (const [s0, s1] of spans) {
            if (co.u1 <= s0 || co.u0 >= s1) { nextSpans.push([s0, s1]); continue; }
            if (co.u0 > s0 + 0.02) nextSpans.push([s0, co.u0]);
            if (co.u1 < s1 - 0.02) nextSpans.push([co.u1, s1]);
          }
          spans = nextSpans;
        }
      }
      for (const [s0, s1] of spans) {
        const segL = (s1 - s0) * len;
        if (segL < 0.06) continue;
        const uMid = (s0 + s1) / 2;
        const cx = p0[0] + dx * uMid + nx * (plankT * 0.54);
        const cy = p0[1] + dy * uMid + ny * (plankT * 0.54);
        woodLiningMb.addRotatedBox(cx, cy, segL, plankT, ang, z0, z1);
      }
    }
  };

  const room = ensureCCW(spec.roomPolyB2);
  const projectPointOnSeg = (a, b, pt, tol = 0.05) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
    if (len < 1e-6) return null;
    const u = ((pt[0] - a[0]) * dx + (pt[1] - a[1]) * dy) / (len * len);
    if (u < -0.02 || u > 1.02) return null;
    const px = a[0] + u * dx, py = a[1] + u * dy;
    if (Math.hypot(pt[0] - px, pt[1] - py) > tol) return null;
    return { u, len };
  };

  for (let i = 0; i < room.length; i++) {
    const a = room[i], b = room[(i + 1) % room.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < 0.12) continue;
    const cuts = [];

    // Main embrasures R245
    for (const em of embrasures) {
      const hit = projectPointOnSeg(a, b, em.inXY, 0.06);
      if (hit) {
        const du = (em.innerW / 2 + 0.06) / hit.len;
        cuts.push({ u0: hit.u - du, u1: hit.u + du, z0: em.z - em.innerH / 2 - 0.06, z1: em.z + em.innerH / 2 + 0.06 });
      }
    }
    // Baffle front wall: entrance embrasure + R244 intake duct
    if (Math.abs(a[1] - yBaffleFront) < 0.02 && Math.abs(b[1] - yBaffleFront) < 0.02) {
      const uE = (entrEmbr.xRoom - a[0]) / (b[0] - a[0]);
      const duE = (entrEmbr.innerW / 2 + 0.08) / len;
      cuts.push({ u0: uE - duE, u1: uE + duE, z0: entrEmbr.z - entrEmbr.innerH / 2 - 0.06, z1: entrEmbr.z + entrEmbr.innerH / 2 + 0.06 });
      const uV = (ventIntake.x - a[0]) / (b[0] - a[0]);
      const duV = 0.14 / len;
      const zV = ventIntake.zRoom != null ? ventIntake.zRoom : ventIntake.z;
      cuts.push({ u0: uV - duV, u1: uV + duV, z0: zV - 0.16, z1: zV + 0.16 });
    }
    // Inner doorway R239 on right pier (xR239)
    if (Math.abs(a[0] - xR239) < 0.02 && Math.abs(b[0] - xR239) < 0.02) {
      const yDoorMid = (yRearIn + yVestFront) / 2;
      const uD = (yDoorMid - a[1]) / (b[1] - a[1]);
      const duD = (doorInnerW / 2 + 0.06) / len;
      cuts.push({ u0: uD - duD, u1: uD + duD, z0: doorInnerSillZ - 0.05, z1: doorInnerSillZ + doorInnerH + 0.06 });
    }
    // Grenade chute C
    if (spec.opts.details.grenadeChute) {
      const hitC = projectPointOnSeg(a, b, grenadeChute.inXY, 0.06);
      if (hitC) {
        const duC = (grenadeChute.r + 0.10) / hitC.len;
        cuts.push({ u0: hitC.u - duC, u1: hitC.u + duC, z0: grenadeChute.zIn - grenadeChute.r - 0.10, z1: grenadeChute.zIn + grenadeChute.r + 0.10 });
      }
    }
    // Exhaust vents
    for (const ev of exhaustVents) {
      const hitV = projectPointOnSeg(a, b, ev.inXY, 0.06);
      if (hitV) {
        const duV = (ev.r + 0.08) / hitV.len;
        cuts.push({ u0: hitV.u - duV, u1: hitV.u + duV, z0: ev.z - ev.r - 0.08, z1: ev.z + ev.r + 0.08 });
      }
    }
    lineWallSegment(a, b, cuts, computeLiningEdgeSpan(room, i, plankT, margin));
  }
}

export function buildLO37BModel(spec) {
  const { mmPerM } = spec;
  const { hFloor, hKorpus, hTotal, rRoof, tRear, doorOuterW, doorOuterH, doorOuterSillZ, doorInnerW, doorInnerH, doorInnerSillZ } = spec.dimsM;
  const { dirSign, xEntrCenter, yRearOut, yRearIn, yVestFront, xVestR, xR239 } = spec.coords;
  const { embrasures, details, equipment } = { embrasures: spec.embrasures, details: spec.opts.details, equipment: spec.opts.equipment };
  const outer = ensureCCW(spec.outerRingB2);
  const parts = {};
  const stampLabel = `LO vz. 37 — ${spec.side}-${spec.bAngle} - ${spec.isZ ? 'Z' : 'N'}`;
  const useCurb = Boolean(details.roofCurb && !spec.opts.lego);
  const { curb, roofCurbData } = spec;
  const buildTypeBCurbZones = (top2D) => {
    const mk = roofCurbData.markers;
    if (!mk.blindFrontRim || !mk.blindRearRim || !mk.dirRim || !mk.earRim) return null;
    const { isB1, curb2RimPts, curb2BasinPts, yFrontDirTop } = roofCurbData;
    const iBFR = findNearestVertexIdx(top2D, mk.blindFrontRim[0], mk.blindFrontRim[1]);
    const iBRR = findNearestVertexIdx(top2D, mk.blindRearRim[0],  mk.blindRearRim[1]);
    const iDR  = findNearestVertexIdx(top2D, mk.dirRim[0],        mk.dirRim[1]);
    const iER  = findNearestVertexIdx(top2D, mk.earRim[0],        mk.earRim[1]);
    const yDirRimIn = yFrontDirTop - curb.rimW;
    const yDirBasIn = yDirRimIn - curb.slopeRun;
    const qDirCorner = [mk.dirRim[0], yDirRimIn];
    const bDirCorner = [mk.dirIn[0],  yDirBasIn];
    if (isB1) {
      return {
        curbs: [
          // 1. Front direct-fire embrasure parapet (dirRim -> front-left corner -> blindFrontRim)
          { iStart: iDR, iEnd: iBFR, rimInnerMidPts: [qDirCorner], basinInnerMidPts: [bDirCorner] },
          // 2. Rear entrance + flanking embrasure wall + protective ear (blindRearRim -> rear -> flank -> ear -> earRim)
          { iStart: iBRR, iEnd: iER, rimInnerMidPts: curb2RimPts, basinInnerMidPts: curb2BasinPts },
        ],
      };
    }
    return {
      curbs: [
        // 1. Front direct-fire embrasure parapet (blindFrontRim -> front-right corner -> dirRim)
        { iStart: iBFR, iEnd: iDR, rimInnerMidPts: [qDirCorner], basinInnerMidPts: [bDirCorner] },
        // 2. Protective ear + flanking embrasure wall + rear entrance (earRim -> ear -> flank -> rear -> blindRearRim)
        { iStart: iER, iEnd: iBRR, rimInnerMidPts: curb2RimPts, basinInnerMidPts: curb2BasinPts },
      ],
    };
  };

  if (spec.opts.mode === 'exterior') {
    const concrete = new MeshBuilder(1e-5);
    const metal = new MeshBuilder(1e-5);
    const zWallTop = hTotal - rRoof;
    const ops = new Map();
    const pushOp = (seg, op) => { if (!seg) return; if (!ops.has(seg.idx)) ops.set(seg.idx, []); ops.get(seg.idx).push(op); };

    const useSepEmbr = Boolean(details.separateEmbrasures) && isSeparateEmbrasuresScaleAllowed(spec.scaleDenom);
    const embrCol = useSepEmbr ? new EmbrasurePlateCollector(mmPerM) : null;
    for (let ei = 0; ei < embrasures.length; ei++) {
      const em = embrasures[ei];
      const seg = findSegmentContaining(outer, em.outXY[0], em.outXY[1], 0.08);
      if (!seg) continue;
      const du = (em.concreteOuterW / 2) / seg.len;
      const op = { u0: seg.u - du, u1: seg.u + du, z0: em.z - em.concreteOuterH / 2, z1: em.z + em.concreteOuterH / 2 };
      pushOp(seg, op);
      const r0 = openingRingOnSegment(seg.a, seg.b, op.u0, op.u1, op.z0, op.z1);
      const dx = seg.b[0] - seg.a[0], dy = seg.b[1] - seg.a[1];
      const dirU = [dx / seg.len, dy / seg.len], normalIn = [-dy / seg.len, dx / seg.len];
      const cXY = [seg.a[0] + seg.u * dx, seg.a[1] + seg.u * dy];
      const steps = details.embrasureSteps ? em.steps : [em.steps[0], em.steps[em.steps.length - 1]];
      if (embrCol) {
        embrCol.addEmbrasure(concrete, {
          rOut: r0, rInner: null, centerXY: cXY, dirU, normalIn, zMid: em.z,
          wallT: em.wallT, steps, closedBack: true,
          segMarginM: Math.min(op.u0, 1 - op.u1) * seg.len,
          label: em.label || `S${ei + 1}`,
        });
      } else {
        const r1 = centeredRectRing(cXY, dirU, normalIn, em.wallT * 0.85, em.concreteOuterW - 0.02, em.z, em.concreteOuterH - 0.02);
        concrete.addSteppedTunnel([r0, r1], true);
        addSteppedEmbrasureInsert(metal, cXY, dirU, normalIn, em.z, em.wallT, steps, em.concreteOuterW - 0.01, em.concreteOuterH - 0.01, true);
      }
    }

    const segRear = findSegmentContaining(outer, xEntrCenter, yRearOut, 0.08);
    if (segRear) {
      const du = (doorOuterW / 2) / segRear.len;
      const op = { u0: segRear.u - du, u1: segRear.u + du, z0: doorOuterSillZ, z1: doorOuterSillZ + doorOuterH };
      pushOp(segRear, op);
      const r0 = openingRingOnSegment(segRear.a, segRear.b, op.u0, op.u1, op.z0, op.z1);
      const dx = segRear.b[0] - segRear.a[0], dy = segRear.b[1] - segRear.a[1];
      const dirU = [dx / segRear.len, dy / segRear.len], normalIn = [-dy / segRear.len, dx / segRear.len];
      const cXY = [segRear.a[0] + segRear.u * dx, segRear.a[1] + segRear.u * dy];
      const r1 = centeredRectRing(cXY, dirU, normalIn, tRear * 0.78, doorOuterW, (op.z0 + op.z1) / 2, doorOuterH);
      concrete.addSteppedTunnel([r0, r1], true);
    }

    // Flush exterior exhaust vent recesses on rear wall / bevel
    for (const ev of spec.exhaustVents) {
      const segEv = findSegmentContaining(outer, ev.outXY[0], ev.outXY[1], 0.08);
      if (!segEv) continue;
      const sz = Math.min(0.24, Math.max(0.20, ev.r * 2.4)) + 0.008;
      const du = (sz / 2) / segEv.len;
      const op = { u0: segEv.u - du, u1: segEv.u + du, z0: ev.z - sz / 2, z1: ev.z + sz / 2 };
      pushOp(segEv, op);
      const r0 = openingRingOnSegment(segEv.a, segEv.b, op.u0, op.u1, op.z0, op.z1);
      const dx = segEv.b[0] - segEv.a[0], dy = segEv.b[1] - segEv.a[1];
      const dirU = [dx / segEv.len, dy / segEv.len], normalIn = [-dy / segEv.len, dx / segEv.len];
      const cXY = [segEv.a[0] + segEv.u * dx, segEv.a[1] + segEv.u * dy];
      const r1 = centeredRectRing(cXY, dirU, normalIn, 0.08, sz - 0.01, ev.z, sz - 0.01);
      concrete.addSteppedTunnel([r0, r1], true);
    }
    addTypeBExhaustVents(metal, spec, outer);

    const segChute = details.grenadeChute
      ? findSegmentContaining(outer, spec.grenadeChute.outXY[0], spec.grenadeChute.outXY[1], 0.08) : null;

    const pCuts = periscopeCutouts(spec.periscopes, mmPerM, details.periscopes);
    const roofLegoPts = spec.opts.lego ? computeRoofLegoStuds(spec.rawBodyGrassB2, spec.bodyGrassRadii, rRoof, 0.08, 4, mmPerM, pCuts) : [];
    const roofLegoOpts = spec.opts.lego ? { lego: true, mmPerM, studPts: roofLegoPts } : null;
    addGenericBottomStamp(concrete, outer, stampLabel, mmPerM, { centerX: dirSign * 0.45, centerY: -1.65, maxWidthM: 3.4, maxHeightM: 1.25 });
    for (let i = 0; i < outer.length; i++) {
      const a = outer[i], b = outer[(i + 1) % outer.length];
      if (segChute && i === segChute.idx) {
        const ch = spec.grenadeChute;
        const ringOut = concrete.addVerticalWallWithCircularOpening(
          a, b, 0, zWallTop, segChute.u, ch.zOut, ch.r / segChute.len, ch.r * 1.18, 12, ops.get(i)
        );
        const dx = b[0] - a[0], dy = b[1] - a[1];
        const nx = -dy / segChute.len, ny = dx / segChute.len;
        const depth = tRear * 0.60;
        const ringBack = ringOut.map(p => [p[0] + nx * depth, p[1] + ny * depth, p[2] + depth * 1.15]);
        concrete.addPolyTunnel([ringOut, ringBack], true);
      } else {
        concrete.addVerticalWallWithOpenings(a, b, 0, zWallTop, ops.get(i));
      }
    }
    addTypeBChuteTermination(metal, spec, false);
    let zDeck = hTotal, basinCCW = null;
    if (useCurb) {
      const res = addOpenSideCurbedRoofLoft(concrete, spec.rawOuterB2, spec.outerRadii, zWallTop, hTotal, rRoof, 8, 4, curb.drop, buildTypeBCurbZones);
      zDeck = res.zDeck;
      basinCCW = res.basinFloorCCW;
    } else {
      addRoundedRoofLoft(concrete, spec.rawOuterB2, spec.outerRadii, zWallTop, hTotal, rRoof, 8, 4, roofLegoOpts);
    }
    if (details.periscopes) addPeriscopesGeneric(metal, spec.periscopes, zDeck, details.grassMound, roofLegoOpts);

    const printable = mergeAll([concrete, metal]);
    parts.exterior = {
      label: 'Exteriér (1 díl)',
      mesh: printable,
      qa: printable.verifyManifold(),
      submeshes: [
        { key: 'concrete', color: MATERIAL_COLORS.concrete, positionsMm: concrete.toPositionArray(mmPerM) },
        ...(metal.faces.length ? [{ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: metal.toPositionArray(mmPerM) }] : []),
      ],
    };
    let moundSeamChains = null;
    if (details.earthMound) {
      const mound = new MeshBuilder(1e-5);
      moundSeamChains = addTypeBEmbankments(mound, spec, zDeck);
      parts.mound = { label: 'Čelní a boční zához (samostatný díl)', mesh: mound, qa: mound.verifyManifold(), submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: mound.toPositionArray(mmPerM) }] };
    }
    if (details.grassMound) {
      const grass = new MeshBuilder(1e-5);
      const grassExtra = { moundTexture: Boolean(details.moundTexture), seamChains: moundSeamChains, firingArcs: getTypeBFiringArcs(spec) };
      if (basinCCW) addBasinGrassCap(grass, basinCCW, zDeck, hTotal + 0.14, pCuts, 0.015, 0.035, grassExtra);
      else addRoofGrassCap(grass, spec.rawBodyGrassB2, spec.bodyGrassRadii, hTotal, rRoof, 0.08, 0.14, 4, pCuts, roofLegoOpts, grassExtra);
      parts.grass = { label: 'Terénní zához (tráva)', mesh: grass, qa: grass.verifyManifold(), submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: grass.toPositionArray(mmPerM) }] };
    }
    if (embrCol) { const ep = embrCol.buildPart(); if (ep) parts.embrasures = ep; }
  } else {
    const korpC = new MeshBuilder(1e-5);
    const korpM = new MeshBuilder(1e-5);
    const holeRoom = ensureCW(spec.roomPolyB2);
    const holeVest = ensureCW(spec.vestPolyB2);
    const outerOps = new Map(), roomOps = new Map(), vestOps = new Map();
    const pushOp = (m, seg, op) => { if (!seg) return; if (!m.has(seg.idx)) m.set(seg.idx, []); m.get(seg.idx).push(op); };

    const useSepEmbr = Boolean(details.separateEmbrasures) && isSeparateEmbrasuresScaleAllowed(spec.scaleDenom);
    const embrCol = useSepEmbr ? new EmbrasurePlateCollector(mmPerM) : null;
    for (let ei = 0; ei < embrasures.length; ei++) {
      const em = embrasures[ei];
      const sOut = findSegmentContaining(outer, em.outXY[0], em.outXY[1], 0.08);
      const sIn  = findSegmentContaining(holeRoom, em.inXY[0], em.inXY[1], 0.08);
      if (!sOut || !sIn) continue;
      const opOut = { u0: sOut.u - (em.concreteOuterW / 2) / sOut.len, u1: sOut.u + (em.concreteOuterW / 2) / sOut.len, z0: em.z - em.concreteOuterH / 2, z1: em.z + em.concreteOuterH / 2 };
      const opIn  = { u0: sIn.u - (em.innerW / 2) / sIn.len, u1: sIn.u + (em.innerW / 2) / sIn.len, z0: em.z - em.innerH / 2, z1: em.z + em.innerH / 2 };
      pushOp(outerOps, sOut, opOut);
      pushOp(roomOps,  sIn,  opIn);
      const rOut = openingRingOnSegment(sOut.a, sOut.b, opOut.u0, opOut.u1, opOut.z0, opOut.z1);
      const rInRaw = openingRingOnSegment(sIn.a, sIn.b, opIn.u0, opIn.u1, opIn.z0, opIn.z1);
      const rIn = [rInRaw[1], rInRaw[0], rInRaw[3], rInRaw[2]];
      const dx = sOut.b[0] - sOut.a[0], dy = sOut.b[1] - sOut.a[1];
      const dirU = [dx / sOut.len, dy / sOut.len], normalIn = [-dy / sOut.len, dx / sOut.len];
      const cXY = [sOut.a[0] + sOut.u * dx, sOut.a[1] + sOut.u * dy];
      const steps = details.embrasureSteps ? em.steps : [em.steps[0], em.steps[em.steps.length - 1]];
      if (embrCol) {
        embrCol.addEmbrasure(korpC, {
          rOut, rInner: rIn, centerXY: cXY, dirU, normalIn, zMid: em.z,
          wallT: em.wallT, innerW: em.innerW, innerH: em.innerH, steps, closedBack: false,
          segMarginM: Math.min(opOut.u0, 1 - opOut.u1) * sOut.len,
          label: em.label || `S${ei + 1}`,
        });
      } else {
        korpC.addSteppedTunnel([rOut, rIn], false);
        addSteppedEmbrasureInsert(korpM, cXY, dirU, normalIn, em.z, em.wallT, steps, em.concreteOuterW - 0.01, em.concreteOuterH - 0.01, false);
      }
    }

    // Outer entrance doorway R238 (outer -> vestibule)
    const dOut = findSegmentContaining(outer, xEntrCenter, yRearOut, 0.08);
    const dVest = findSegmentContaining(holeVest, xEntrCenter, yRearIn, 0.08);
    if (dOut && dVest) {
      const opOut = { u0: dOut.u - (doorOuterW / 2) / dOut.len, u1: dOut.u + (doorOuterW / 2) / dOut.len, z0: doorOuterSillZ, z1: doorOuterSillZ + doorOuterH };
      const opIn  = { u0: dVest.u - (doorOuterW / 2) / dVest.len, u1: dVest.u + (doorOuterW / 2) / dVest.len, z0: doorOuterSillZ, z1: doorOuterSillZ + doorOuterH };
      pushOp(outerOps, dOut, opOut);
      pushOp(vestOps,  dVest, opIn);
      const rOut = openingRingOnSegment(dOut.a, dOut.b, opOut.u0, opOut.u1, opOut.z0, opOut.z1);
      const rInRaw = openingRingOnSegment(dVest.a, dVest.b, opIn.u0, opIn.u1, opIn.z0, opIn.z1);
      korpC.addSteppedTunnel([rOut, [rInRaw[1], rInRaw[0], rInRaw[3], rInRaw[2]]], false);
    }

    // Inner doorway R239 (vestibule -> room)
    const yDoorMid = (yRearIn + yVestFront) / 2;
    const iVest = findSegmentContaining(holeVest, xVestR, yDoorMid, 0.08);
    const iRoom = findSegmentContaining(holeRoom, xR239, yDoorMid, 0.08);
    if (iVest && iRoom) {
      const opV = { u0: iVest.u - (doorInnerW / 2) / iVest.len, u1: iVest.u + (doorInnerW / 2) / iVest.len, z0: doorInnerSillZ, z1: doorInnerSillZ + doorInnerH };
      const opR = { u0: iRoom.u - (doorInnerW / 2) / iRoom.len, u1: iRoom.u + (doorInnerW / 2) / iRoom.len, z0: doorInnerSillZ, z1: doorInnerSillZ + doorInnerH };
      pushOp(vestOps, iVest, opV);
      pushOp(roomOps, iRoom, opR);
      const rV = openingRingOnSegment(iVest.a, iVest.b, opV.u0, opV.u1, opV.z0, opV.z1);
      const rRRaw = openingRingOnSegment(iRoom.a, iRoom.b, opR.u0, opR.u1, opR.z0, opR.z1);
      korpC.addSteppedTunnel([rV, [rRRaw[1], rRRaw[0], rRRaw[3], rRRaw[2]]], false);
    }

    // Defense embrasure R241A in central baffle (vestibule -> room)
    const { entrEmbr, grenadeChute } = spec;
    const baffleThick = spec.coords.yBaffleFront - yVestFront;
    const segR241Vest = findSegmentContaining(holeVest, entrEmbr.xVest, yVestFront, 0.08);
    const segR241Room = findSegmentContaining(holeRoom, entrEmbr.xRoom, spec.coords.yBaffleFront, 0.08);
    if (segR241Vest && segR241Room) {
      const opV = { u0: segR241Vest.u - (entrEmbr.w / 2) / segR241Vest.len, u1: segR241Vest.u + (entrEmbr.w / 2) / segR241Vest.len, z0: entrEmbr.z - entrEmbr.h / 2, z1: entrEmbr.z + entrEmbr.h / 2 };
      const opR = { u0: segR241Room.u - (entrEmbr.innerW / 2) / segR241Room.len, u1: segR241Room.u + (entrEmbr.innerW / 2) / segR241Room.len, z0: entrEmbr.z - entrEmbr.innerH / 2, z1: entrEmbr.z + entrEmbr.innerH / 2 };
      pushOp(vestOps, segR241Vest, opV);
      pushOp(roomOps, segR241Room, opR);
      const rV = openingRingOnSegment(segR241Vest.a, segR241Vest.b, opV.u0, opV.u1, opV.z0, opV.z1);
      const rRRaw = openingRingOnSegment(segR241Room.a, segR241Room.b, opR.u0, opR.u1, opR.z0, opR.z1);
      korpC.addSteppedTunnel([rV, [rRRaw[1], rRRaw[0], rRRaw[3], rRRaw[2]]], false);
      const stepsR241 = details.embrasureSteps ? entrEmbr.steps : [entrEmbr.steps[0], entrEmbr.steps[entrEmbr.steps.length - 1]];
      addAsymmetricSteelEmbrasureInsert(
        korpM, [entrEmbr.xVest, yVestFront], [1, 0], [0, 1], entrEmbr.z,
        baffleThick, stepsR241, -entrEmbr.w / 2 + 0.004, +entrEmbr.w / 2 - 0.004, entrEmbr.h - 0.008
      );
    }

    // Fresh-air intake grille in vestibule front wall + flush exterior exhaust vents
    addTypeBVestibuleIntake(korpM, spec);
    for (const ev of spec.exhaustVents) {
      const segEv = findSegmentContaining(outer, ev.outXY[0], ev.outXY[1], 0.08);
      if (!segEv) continue;
      const sz = Math.min(0.24, Math.max(0.20, ev.r * 2.4)) + 0.008;
      const du = (sz / 2) / segEv.len;
      const op = { u0: segEv.u - du, u1: segEv.u + du, z0: ev.z - sz / 2, z1: ev.z + sz / 2 };
      pushOp(outerOps, segEv, op);
      const r0 = openingRingOnSegment(segEv.a, segEv.b, op.u0, op.u1, op.z0, op.z1);
      const dx = segEv.b[0] - segEv.a[0], dy = segEv.b[1] - segEv.a[1];
      const dirU = [dx / segEv.len, dy / segEv.len], normalIn = [-dy / segEv.len, dx / segEv.len];
      const cXY = [segEv.a[0] + segEv.u * dx, segEv.a[1] + segEv.u * dy];
      const r1 = centeredRectRing(cXY, dirU, normalIn, 0.08, sz - 0.01, ev.z, sz - 0.01);
      korpC.addSteppedTunnel([r0, r1], true);
    }
    addTypeBExhaustVents(korpM, spec, outer);

    const segChuteOut = details.grenadeChute
      ? findSegmentContaining(outer, grenadeChute.outXY[0], grenadeChute.outXY[1], 0.08) : null;
    const segChuteIn = details.grenadeChute
      ? findSegmentContaining(holeRoom, grenadeChute.inXY[0], grenadeChute.inXY[1], 0.08) : null;

    addGenericBottomStamp(korpC, outer, stampLabel, mmPerM, { centerX: dirSign * 0.45, centerY: -1.65, maxWidthM: 3.4, maxHeightM: 1.25 });
    const activeGrooves = details.coolingGrooves
      ? filterValidCoolingGrooves(spec.coolingGrooves, spec.roomPolyB2) : [];
    addLegoFloorTop(korpC, ensureCCW(spec.roomPolyB2), activeGrooves.map(g => makeCoolingGrooveHoleCW(g, hFloor)), hFloor, spec.opts.lego, spec.mmPerM);
    for (const g of activeGrooves) addCoolingGrooveCavity(korpC, g, hFloor);
    addLegoFloorTop(korpC, ensureCCW(spec.vestPolyB2), [], hFloor, spec.opts.lego, spec.mmPerM);
    const rimLegoPts = addKorpusTopRimWithJoints(korpC, outer, [holeRoom, holeVest], hKorpus, spec.dimsM.hRoof, spec);
    let chuteRingOut = null, chuteRingIn = null;
    for (let i = 0; i < outer.length; i++) {
      const a = outer[i], b = outer[(i + 1) % outer.length];
      if (segChuteOut && segChuteIn && i === segChuteOut.idx) {
        chuteRingOut = korpC.addVerticalWallWithCircularOpening(
          a, b, 0, hKorpus, segChuteOut.u, grenadeChute.zOut,
          grenadeChute.r / segChuteOut.len, grenadeChute.r * 1.18, 12, outerOps.get(i)
        );
      } else {
        korpC.addVerticalWallWithOpenings(a, b, 0, hKorpus, outerOps.get(i));
      }
    }
    for (let i = 0; i < holeRoom.length; i++) {
      const a = holeRoom[i], b = holeRoom[(i + 1) % holeRoom.length];
      if (segChuteOut && segChuteIn && i === segChuteIn.idx) {
        chuteRingIn = korpC.addVerticalWallWithCircularOpening(
          a, b, hFloor, hKorpus, segChuteIn.u, grenadeChute.zIn,
          grenadeChute.r / segChuteIn.len, grenadeChute.r * 1.18, 12, roomOps.get(i)
        );
      } else {
        korpC.addVerticalWallWithOpenings(a, b, hFloor, hKorpus, roomOps.get(i));
      }
    }
    for (let i = 0; i < holeVest.length; i++) korpC.addVerticalWallWithOpenings(holeVest[i], holeVest[(i + 1) % holeVest.length], hFloor, hKorpus, vestOps.get(i));
    if (chuteRingOut && chuteRingIn) {
      const N = chuteRingIn.length;
      const matchedIn = [];
      for (let k = 0; k < N; k++) matchedIn.push(chuteRingIn[(N / 2 - k + N) % N]);
      korpC.addPolyTunnel([chuteRingOut, matchedIn], false);
    }
    addTypeBChuteTermination(korpM, spec, true);

    // Interior equipment
    const eqMetal = new MeshBuilder(1e-5);
    const eqWood = new MeshBuilder(1e-5);
    const eqLining = new MeshBuilder(1e-5);
    const eqCrew = new MeshBuilder(1e-5);
    if (equipment.tables) {
      addGunTableAndMG(eqMetal, eqWood, embrasures[0].inXY, embrasures[0].fireDir, hFloor, mmPerM, true, embrasures[0].z, Boolean(details.coolingGrooves));
      addGunTableAndMG(eqMetal, eqWood, embrasures[1].inXY, embrasures[1].fireDir, hFloor, mmPerM, false, embrasures[1].z, Boolean(details.coolingGrooves));
    }
    if (equipment.ventilator) {
      addTypeBVentilationAndHoods(eqMetal, spec);
    }
    if (equipment.crates) {
      const xC0 = dirSign > 0 ? (spec.coords.xIntR - 0.50) : (spec.coords.xIntR + 0.08);
      const xC1 = dirSign > 0 ? (spec.coords.xIntR - 0.08) : (spec.coords.xIntR + 0.50);
      eqWood.addBox(xC0, yRearIn + 0.14, hFloor - 0.005, xC1, yRearIn + 0.44, hFloor + 0.34);
    }
    if (equipment.lining) {
      addTypeBWallTimberLining(eqLining, spec);
    }
    if (equipment.crew) {
      for (const p of spec.crew.positions) addSoldier1938(eqCrew, p.x, p.y, p.facing, hFloor, p.pose);
    }

    // Removable roof
    const pCuts = periscopeCutouts(spec.periscopes, mmPerM, details.periscopes);
    const roofLegoPts = spec.opts.lego ? computeRoofLegoStuds(spec.rawBodyGrassB2, spec.bodyGrassRadii, rRoof, 0.08, 4, mmPerM, pCuts) : [];
    const roofLegoOpts = spec.opts.lego ? { lego: true, mmPerM, studPts: roofLegoPts } : null;
    const roofC = new MeshBuilder(1e-5);
    const roofM = new MeshBuilder(1e-5);
    const zFil = hTotal - rRoof;
    for (let i = 0; i < outer.length; i++) roofC.addVerticalWall(outer[i], outer[(i + 1) % outer.length], hKorpus, zFil);
    let zDeck = hTotal, basinCCW = null;
    if (useCurb) {
      const res = addOpenSideCurbedRoofLoft(roofC, spec.rawOuterB2, spec.outerRadii, zFil, hTotal, rRoof, 8, 4, curb.drop, buildTypeBCurbZones);
      zDeck = res.zDeck;
      basinCCW = res.basinFloorCCW;
    } else {
      addRoundedRoofLoft(roofC, spec.rawOuterB2, spec.outerRadii, zFil, hTotal, rRoof, 8, 4, roofLegoOpts);
    }
    addRoofBottomWithJoints(roofC, outer, hKorpus, spec.dimsM.hRoof, spec, rimLegoPts);
    if (details.periscopes) addPeriscopesGeneric(roofM, spec.periscopes, zDeck, details.grassMound, roofLegoOpts);

    let mound = null;
    let moundSeamChains = null;
    if (details.earthMound) {
      mound = new MeshBuilder(1e-5);
      moundSeamChains = addTypeBEmbankments(mound, spec, zDeck);
    }
    let roofGrass = null;
    if (details.grassMound) {
      roofGrass = new MeshBuilder(1e-5);
      const grassExtra = { moundTexture: Boolean(details.moundTexture), seamChains: moundSeamChains, firingArcs: getTypeBFiringArcs(spec) };
      if (basinCCW) addBasinGrassCap(roofGrass, basinCCW, zDeck, hTotal + 0.14, pCuts, 0.015, 0.035, grassExtra);
      else addRoofGrassCap(roofGrass, spec.rawBodyGrassB2, spec.bodyGrassRadii, hTotal, rRoof, 0.08, 0.14, 4, pCuts, roofLegoOpts, grassExtra);
    }

    if (details.doorsGrille && spec.doorsRecommended && spec.doors) {
      addRobustDoorHingeMount(korpC, spec.doors.r238Pivot, spec.doors.metrics, hFloor, hKorpus);
      addRobustDoorHingeMount(korpC, spec.doors.r239Pivot, spec.doors.metrics, hFloor, hKorpus);
    }

    let doorsObj = null;
    if (details.doorsGrille && spec.doorsRecommended && spec.doors) {
      doorsObj = buildGenericArticulatedDoors(spec);
    }

    const periRes = spec.opts.lego ? null : buildInteriorPeriscopesForBunker(spec, {
      roomCentroidXY: [spec.coords.xDirectEmbr || 0, (yRearIn + spec.coords.yFrontIn) * 0.5],
    });
    const korpusBare = mergeAll([korpC, korpM]);
    const equipOnly  = mergeAll([eqMetal, eqWood, eqLining, eqCrew, periRes && periRes.allMb]);
    const korpusFull = mergeAll([korpC, korpM, eqMetal, eqWood, eqLining, eqCrew, periRes && periRes.heldMb]);
    const roofFull   = mergeAll([roofC, roofM]);

    parts.korpus = {
      label: 'Korpus (interiér)', mesh: korpusBare, combinedMesh: korpusFull,
      qa: korpusBare.verifyManifold(), combinedQa: korpusFull.verifyManifold(),
      submeshes: [
        { key: 'concrete', color: MATERIAL_COLORS.concrete, positionsMm: korpC.toPositionArray(mmPerM) },
        ...(korpM.faces.length ? [{ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: korpM.toPositionArray(mmPerM) }] : []),
      ],
    };
    const eqSubs = [];
    if (eqLining.faces.length)  eqSubs.push({ key: 'woodLining', color: MATERIAL_COLORS.woodLining, positionsMm: eqLining.toPositionArray(mmPerM) });
    if (eqWood.faces.length)    eqSubs.push({ key: 'woodFurniture', color: MATERIAL_COLORS.woodFurniture, positionsMm: eqWood.toPositionArray(mmPerM) });
    if (eqMetal.faces.length)   eqSubs.push({ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: eqMetal.toPositionArray(mmPerM) });
    if (periRes)                eqSubs.push(periRes.submesh);
    if (eqCrew.faces.length)    eqSubs.push(makeCrewSubmesh(eqCrew, mmPerM, MATERIAL_COLORS.crew));
    if (eqSubs.length) parts.equipment = { label: 'Vnitřní vybavení', mesh: equipOnly, qa: equipOnly.verifyManifold(), submeshes: eqSubs };
    if (periRes) parts.interiorPeriscopes = periRes.part;

    const roofSubs = [{ key: 'concreteRoof', color: MATERIAL_COLORS.concreteRoof, positionsMm: roofC.toPositionArray(mmPerM) }];
    if (roofM.faces.length) roofSubs.push({ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: roofM.toPositionArray(mmPerM) });
    if (roofGrass) roofSubs.push({ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: roofGrass.toPositionArray(mmPerM) });
    parts.strecha = { label: 'Střecha (oddělávací)', mesh: roofFull, qa: roofFull.verifyManifold(), submeshes: roofSubs };
    if (roofGrass) parts.grass = { label: 'Trávník na stropnici', mesh: roofGrass, qa: roofGrass.verifyManifold(), attachedToRoof: true, submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: roofGrass.toPositionArray(mmPerM) }] };
    if (mound) parts.mound = { label: 'Přední zához boční strany (samostatný díl)', mesh: mound, qa: mound.verifyManifold(), submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: mound.toPositionArray(mmPerM) }] };
    if (doorsObj) {
      parts.doorsGrille = {
        label: 'Funkční mříž R238 + dveře R239 (vkládací čepy)',
        mesh: doorsObj.printPlate, assembledMesh: doorsObj.assembled,
        qa: doorsObj.printPlate.verifyManifold(), assembledQa: doorsObj.assembled.verifyManifold(),
        submeshes: [{ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: doorsObj.assembled.toPositionArray(mmPerM) }],
      };
    }
    if (embrCol) { const ep = embrCol.buildPart(); if (ep) parts.embrasures = ep; }
  }

  return { spec, parts };
}

export function renderLO37BPlanSVG(spec) {
  const W = 760, H = 470, s = 54, cx = W / 2 - 10, cyFront = 126;
  const map = (x, y) => [cx + x * s, cyFront - y * s];
  const { wEars, dTotal, tFront, tFrontDir, tSide, tRear, doorOuterW, doorInnerW } = spec.dimsM;
  const { xEarTip, xDirectOut, yFrontOut, yRearOut, yRearIn, yVestFront, xEntrCenter, xVestR, xR239 } = spec.coords;
  const el = [];
  el.push(`<rect width="${W}" height="${H}" fill="#12161c"/>`, `<rect width="${W}" height="${H}" fill="url(#grid-plan)"/>`);
  el.push(`<text x="18" y="24" fill="#e8e6e3" font-size="13" font-weight="600" font-family="Inter, sans-serif">PŮDORYS — ${spec.name}</text>`);
  el.push(`<text x="18" y="40" fill="#8f9aa8" font-size="10" font-family="JetBrains Mono, monospace">Měřítko 1:${spec.scaleDenom} · 1 boční + 1 přímá čelní střílna (${spec.bAngle}°) · [Denkschrift 1941 — typ B]</text>`);
  el.push(`<text x="${cx}" y="62" text-anchor="middle" fill="#d97762" font-size="10.5" font-weight="600">▲ SMĚR K NEPŘÍTELI (ČELO + PŘÍMÁ STŘÍLNA) ▲</text>`);

  el.push(`<path d="${ptsToPath(spec.outerRingB2, map)} ${ptsToPath(spec.roomPolyB2, map)} ${ptsToPath(spec.vestPolyB2, map)}" fill="url(#hatch-plan)" fill-rule="evenodd" stroke="#d9a441" stroke-width="1.8"/>`);
  el.push(`<path d="${ptsToPath(spec.roomPolyB2, map)}" fill="#171c24" fill-opacity="0.78" stroke="#8a95a5" stroke-width="1.1"/>`);
  el.push(`<path d="${ptsToPath(spec.vestPolyB2, map)}" fill="#171c24" fill-opacity="0.78" stroke="#8a95a5" stroke-width="1.1"/>`);

  // Outer entrance R238 (hinged left) & inner armored door R239 (right side of vestibule, hinged at rear wall, opens toward rear wall)
  const [dLx, dBot] = map(xEntrCenter - doorOuterW / 2, yRearOut);
  const [dRx, dTop] = map(xEntrCenter + doorOuterW / 2, yRearIn);
  el.push(`<rect x="${dLx.toFixed(1)}" y="${dTop.toFixed(1)}" width="${(dRx - dLx).toFixed(1)}" height="${(dBot - dTop).toFixed(1)}" fill="#12161c" stroke="#8a95a5" stroke-width="1"/>`);
  const rOutPx = doorOuterW * s;
  el.push(`<line x1="${dLx.toFixed(1)}" y1="${dTop.toFixed(1)}" x2="${dLx.toFixed(1)}" y2="${(dTop - rOutPx).toFixed(1)}" stroke="#e8e6e3" stroke-width="1.3"/>`);
  el.push(`<path d="M ${dRx.toFixed(1)},${dTop.toFixed(1)} A ${rOutPx.toFixed(1)},${rOutPx.toFixed(1)} 0 0,0 ${dLx.toFixed(1)},${(dTop - rOutPx).toFixed(1)}" fill="none" stroke="#e8e6e3" stroke-width="0.8" stroke-dasharray="3,2"/>`);
  const yDoorMid = (yRearIn + yVestFront) / 2;
  const [iLx, iTop] = map(xVestR, yDoorMid + doorInnerW / 2);
  const [iRx, iBot] = map(xR239, yDoorMid - doorInnerW / 2);
  el.push(`<rect x="${iLx.toFixed(1)}" y="${iTop.toFixed(1)}" width="${(iRx - iLx).toFixed(1)}" height="${(iBot - iTop).toFixed(1)}" fill="#171c24" stroke="#8a95a5" stroke-width="1"/>`);
  const rInPx = doorInnerW * s;
  el.push(`<line x1="${iRx.toFixed(1)}" y1="${iBot.toFixed(1)}" x2="${(iRx + rInPx).toFixed(1)}" y2="${iBot.toFixed(1)}" stroke="#e8e6e3" stroke-width="1.3"/>`);
  el.push(`<path d="M ${iRx.toFixed(1)},${iTop.toFixed(1)} A ${rInPx.toFixed(1)},${rInPx.toFixed(1)} 0 0,1 ${(iRx + rInPx).toFixed(1)},${iBot.toFixed(1)}" fill="none" stroke="#e8e6e3" stroke-width="0.8" stroke-dasharray="3,2"/>`);

  // Firing cones (60° each)
  for (const em of spec.embrasures) {
    const [tx, ty] = map(em.outXY[0], em.outXY[1]);
    const coneLen = 1.65 * s;
    const ang = Math.atan2(em.fireDir[1], em.fireDir[0]);
    const x1 = tx + coneLen * Math.cos(ang - Math.PI / 6), y1 = ty - coneLen * Math.sin(ang - Math.PI / 6);
    const x2 = tx + coneLen * Math.cos(ang + Math.PI / 6), y2 = ty - coneLen * Math.sin(ang + Math.PI / 6);
    el.push(`<path d="M ${tx.toFixed(1)},${ty.toFixed(1)} L ${x1.toFixed(1)},${y1.toFixed(1)} A ${coneLen.toFixed(1)},${coneLen.toFixed(1)} 0 0,0 ${x2.toFixed(1)},${y2.toFixed(1)} Z" fill="rgba(107,154,196,0.10)" stroke="#6b9ac4" stroke-width="0.95" stroke-dasharray="4,3"/>`);
  }

  if (spec.opts.details.coolingGrooves && spec.coolingGrooves) {
    el.push(svgCoolingGrooves(spec.coolingGrooves, map));
  }
  for (const p of spec.periscopes) {
    const [px, py] = map(p.x, p.y);
    el.push(`<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="4.5" fill="none" stroke="#d9a441" stroke-width="1.2" stroke-dasharray="2,2"/>`);
  }

  // R241A defense embrasure & fresh-air intake grille in vestibule front wall
  const { yBaffleFront } = spec.coords;
  const [eVx0, eVy0] = map(spec.entrEmbr.xVest - spec.entrEmbr.w / 2, yVestFront);
  const [eVx1, eVy1] = map(spec.entrEmbr.xVest + spec.entrEmbr.w / 2, yVestFront);
  const [eRx0, eRy0] = map(spec.entrEmbr.xRoom - spec.entrEmbr.innerW / 2, yBaffleFront);
  const [eRx1] = map(spec.entrEmbr.xRoom + spec.entrEmbr.innerW / 2, yBaffleFront);
  el.push(`<polygon points="${eVx0.toFixed(1)},${eVy0.toFixed(1)} ${eVx1.toFixed(1)},${eVy1.toFixed(1)} ${eRx1.toFixed(1)},${eRy0.toFixed(1)} ${eRx0.toFixed(1)},${eRy0.toFixed(1)}" fill="#171c24" stroke="#8a95a5" stroke-width="0.9"/>`);
  const [viX0, viY0] = map(spec.ventIntake.x - spec.ventIntake.w / 2, yVestFront);
  const [viX1, viY1] = map(spec.ventIntake.x + spec.ventIntake.w / 2, yBaffleFront);
  el.push(`<line x1="${((viX0 + viX1) / 2).toFixed(1)}" y1="${viY0.toFixed(1)}" x2="${((viX0 + viX1) / 2).toFixed(1)}" y2="${viY1.toFixed(1)}" stroke="#6b9ac4" stroke-width="2" stroke-dasharray="2,2"/>`);
  el.push(`<rect x="${viX0.toFixed(1)}" y="${(viY0 - 3).toFixed(1)}" width="${(viX1 - viX0).toFixed(1)}" height="3" fill="#6b9ac4"/>`);

  // Grenade chute C
  if (spec.opts.details.grenadeChute !== false) {
    const [cx0, cy0] = map(spec.grenadeChute.inXY[0], spec.grenadeChute.inXY[1]);
    const [cx1, cy1] = map(spec.grenadeChute.outXY[0], spec.grenadeChute.outXY[1]);
    el.push(`<line x1="${cx0.toFixed(1)}" y1="${cy0.toFixed(1)}" x2="${cx1.toFixed(1)}" y2="${cy1.toFixed(1)}" stroke="#d97762" stroke-width="2.4" stroke-dasharray="3,2"/>`);
    el.push(`<circle cx="${cx0.toFixed(1)}" cy="${cy0.toFixed(1)}" r="3.2" fill="#d97762"/>`);
  }

  // Exhaust vents (height per rokVystavby)
  for (const ev of spec.exhaustVents) {
    const [ex0, ey0] = map(ev.inXY[0], ev.inXY[1]);
    const [ex1, ey1] = map(ev.outXY[0], ev.outXY[1]);
    el.push(`<line x1="${ex0.toFixed(1)}" y1="${ey0.toFixed(1)}" x2="${ex1.toFixed(1)}" y2="${ey1.toFixed(1)}" stroke="#6b9ac4" stroke-width="1.6" stroke-dasharray="2,2"/>`);
  }

  const [lRaw, yTop] = map(xEarTip, yFrontOut), [rRaw, yBot] = map(xDirectOut, yRearOut);
  const xL = Math.min(lRaw, rRaw), xR = Math.max(lRaw, rRaw);
  el.push(dimLineH(xL, xR, yBot + 32, `celková šířka ${fmtDual(wEars, spec)}`, yBot));
  el.push(dimLineV(xR + 28, yTop, yBot, fmtDual(dTotal, spec), xR, '#d9a441'));
  el.push(`<text x="18" y="${H - 14}" fill="#8f9aa8" font-size="9.5" font-family="Inter, sans-serif">Stěny: čelo ${fmtM(tFront)} / ${fmtM(tFrontDir)} · boční ${fmtM(tSide)} · týl ${fmtM(tRear)} m · úhel ${spec.bAngle}° · rok ${spec.opts.rokVystavby} · posádka 7 mužů</text>`);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Půdorys ${spec.name}">${svgDefs('plan')}${el.join('\n')}</svg>`;
}

export function renderLO37BSection1SVG(spec) {
  const W = 760, H = 390, s = 54, cx = W / 2 - 15, yGround = 308;
  const map = (x, z) => [cx + x * s, yGround - z * s];
  const { wEars, hFloor, hInt, hRoof, hKorpus, hTotal, rRoof } = spec.dimsM;
  const { xEarTip, xFlankOut, xDirectOut, xIntL, xIntR } = spec.coords;
  const el = [];
  el.push(`<rect width="${W}" height="${H}" fill="#12161c"/>`, `<rect width="${W}" height="${H}" fill="url(#grid-sec1)"/>`);
  el.push(`<text x="18" y="24" fill="#e8e6e3" font-size="13" font-weight="600" font-family="Inter, sans-serif">PODÉLNÝ ŘEZ I–I' — ${spec.name}</text>`);
  el.push(`<text x="18" y="40" fill="#8f9aa8" font-size="10" font-family="JetBrains Mono, monospace">Ochranné ucho na boční straně + přímá střílna · Světlá výška ${fmtM(hInt)} m · Strop ${fmtM(hRoof)} m</text>`);
  el.push(`<line x1="20" y1="${yGround}" x2="${W - 20}" y2="${yGround}" stroke="#4e5968" stroke-width="1" stroke-dasharray="6,3"/>`);

  const [e1, yTop] = map(xEarTip, hTotal), [e2] = map(xDirectOut, 0);
  const [b1] = map(xFlankOut, 0), [b2] = map(xDirectOut, 0);
  const [, yCeil] = map(0, hKorpus), [, yFl] = map(0, hFloor);
  const eL = Math.min(e1, e2), eR = Math.max(e1, e2), bL = Math.min(b1, b2), bR = Math.max(b1, b2);
  // Longitudinal cut I-I' (per PO 11): blind direct-fire side OPEN flush (hTotal - 10 cm), flanking embrasure side CURBED (+10 cm)!
  const hasCurb = Boolean(spec.opts.details.roofCurb);
  const curbL = hasCurb && spec.side === 'B2';
  const curbR = hasCurb && spec.side === 'B1';
  el.push(`<rect x="${eL.toFixed(1)}" y="${yTop.toFixed(1)}" width="${(eR - eL).toFixed(1)}" height="${(yGround - yTop).toFixed(1)}" rx="${(rRoof * s * 0.7).toFixed(1)}" fill="#1a2029" stroke="#536070" stroke-width="1.2" stroke-dasharray="5,3"/>`);
  const shellPath1 = svgCurbedSectionPath(bL, bR, yGround, yTop, rRoof * s, curbL, curbR, spec.curb.drop * s, spec.curb.rimW * s, spec.curb.slopeRun * s);
  el.push(`<path d="${shellPath1}" fill="url(#hatch-sec1)" stroke="#d9a441" stroke-width="1.8"/>`);
  const [i1] = map(xIntL, 0), [i2] = map(xIntR, 0);
  el.push(`<rect x="${Math.min(i1, i2).toFixed(1)}" y="${yCeil.toFixed(1)}" width="${Math.abs(i2 - i1).toFixed(1)}" height="${(yFl - yCeil).toFixed(1)}" fill="#141920" stroke="#8a95a5" stroke-width="1.1"/>`);
  el.push(dimLineV(eR + 24, yTop, yGround, fmtDual(hTotal, spec), eR, '#d9a441'));
  el.push(dimLineH(eL, eR, yGround + 30, `celková šířka přes ucho ${fmtDual(wEars, spec)}`, yGround));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Řez I-I' ${spec.name}">${svgDefs('sec1')}${el.join('\n')}</svg>`;
}

export function renderLO37BSection2SVG(spec) {
  const W = 760, H = 390, s = 66, xFront = 220, yGround = 302;
  const map = (yModel, z) => [xFront + (-yModel) * s, yGround - z * s];
  const { dTotal, hFloor, hInt, hRoof, hKorpus, hTotal, rRoof } = spec.dimsM;
  const { yFrontIn, yRearIn, yRearOut } = spec.coords;
  const el = [];
  el.push(`<rect width="${W}" height="${H}" fill="#12161c"/>`, `<rect width="${W}" height="${H}" fill="url(#grid-sec2)"/>`);
  el.push(`<text x="18" y="24" fill="#e8e6e3" font-size="13" font-weight="600" font-family="Inter, sans-serif">PŘÍČNÝ ŘEZ II–II' — ${spec.name}</text>`);
  el.push(`<text x="18" y="40" fill="#8f9aa8" font-size="10" font-family="JetBrains Mono, monospace">Přímá střílna → střelecká místnost → týlní stěna (${fmtM(dTotal)} m)</text>`);
  el.push(`<line x1="20" y1="${yGround}" x2="${W - 20}" y2="${yGround}" stroke="#4e5968" stroke-width="1" stroke-dasharray="6,3"/>`);
  const [xRear, yTop] = map(yRearOut, hTotal), [xFIn, yCeil] = map(yFrontIn, hKorpus), [xRIn, yFl] = map(yRearIn, hFloor);
  // Transverse cut II-II' through direct-fire embrasure & entrance (per PO 11): BOTH front and rear have +10 cm raised curb!
  const hasCurb = Boolean(spec.opts.details.roofCurb);
  const shellPath2 = svgCurbedSectionPath(xFront, xRear, yGround, yTop, rRoof * s, hasCurb, hasCurb, spec.curb.drop * s, spec.curb.rimW * s, spec.curb.slopeRun * s);
  el.push(`<path d="${shellPath2}" fill="url(#hatch-sec2)" stroke="#d9a441" stroke-width="1.8"/>`);
  el.push(`<rect x="${xFIn.toFixed(1)}" y="${yCeil.toFixed(1)}" width="${(xRIn - xFIn).toFixed(1)}" height="${(yFl - yCeil).toFixed(1)}" fill="#141920" stroke="#8a95a5" stroke-width="1.1"/>`);
  el.push(dimLineH(xFront, xRear, yGround + 30, `hloubka ${fmtDual(dTotal, spec)}`, yGround));
  el.push(dimLineV(xRear + 28, yTop, yGround, fmtDual(hTotal, spec), xRear, '#d9a441'));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Řez II-II' ${spec.name}">${svgDefs('sec2')}${el.join('\n')}</svg>`;
}
