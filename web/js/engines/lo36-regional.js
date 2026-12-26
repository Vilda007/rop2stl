// lo36-regional.js — Parametric SSOT + Watertight 3D Builder + CAD SVG Blueprints
// for LO vz. 36 ZVV Bratislava (36-B, 36-C1, 36-C2) and LO 1936 ZVV Brno (A 90..220, B 110..220, B d, B 4, C 160..200, D).
// Primary sources: scaled floor plans from ropiky.net/draws/ (31.5 px/m for Bratislava 0–2 m, 33.0 px/m for Brno 0–3 m).

import { MeshBuilder, ensureCCW, ensureCW, addLegoFloorTop, addLegoStudCap } from '../geometry/polygon-ops.js?v=LATEST';
import {
  MATERIAL_COLORS, mergeAll, findSegmentContaining, openingRingOnSegment, centeredRectRing,
  insetPolygonCCW, roundPolygonCorners, addSteppedEmbrasureInsert, addRoofGrassCap,
  computeRoofLegoStuds, addKorpusTopRimWithJoints, addRoofBottomWithJoints,
  addGunTableAndMG, addSoldier1938, makeCrewSubmesh, addGenericBottomStamp, addPeriscopesGeneric, periscopeCutouts,
  computeDoorHingeMetrics, addRobustDoorHingeMount, buildGenericArticulatedDoors,
  fmtM, fmtDual, ptsToPath, svgDefs, dimLineH, dimLineV,
  buildInteriorPeriscopesForBunker,
} from '../mesh/lo-shared.js?v=LATEST';
import { addInteriorWallWithDoors, addWallWithMultiOpenings } from './to-srub.js?v=LATEST';

export const BRATISLAVA_36_TYPES = ['36-B', '36-C1', '36-C2'];
export const BRNO_36_TYPES = [
  'Brno-A-90', 'Brno-A-110', 'Brno-A-110-135', 'Brno-A-150', 'Brno-A-200-220',
  'Brno-B-110', 'Brno-B-110-135', 'Brno-B-150', 'Brno-B-200-220', 'Brno-B-d', 'Brno-B-4',
  'Brno-C-160', 'Brno-C-180-200', 'Brno-D',
];
export const REGIONAL_36_TYPES = [...BRATISLAVA_36_TYPES, ...BRNO_36_TYPES];

// Exact parallel inward edge-normal polygon inset (with independent rear wall thickness)
function insetBrnoPoly(outerPts, wallT, rearT, yRear) {
  const n = outerPts.length;
  const lines = [];
  for (let i = 0; i < n; i++) {
    const a = outerPts[i], b = outerPts[(i + 1) % n];
    const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1;
    // Inward normal for CCW polygon is (-dy/len, dx/len)
    const nx = -dy / len, ny = dx / len;
    const isRear = Math.abs(a[1] - yRear) < 0.05 && Math.abs(b[1] - yRear) < 0.05;
    const d = isRear ? rearT : wallT;
    lines.push({ px: a[0] + nx * d, py: a[1] + ny * d, dx: dx / len, dy: dy / len });
  }
  const inner = [];
  for (let i = 0; i < n; i++) {
    const l1 = lines[(i - 1 + n) % n];
    const l2 = lines[i];
    const det = l1.dx * l2.dy - l1.dy * l2.dx;
    if (Math.abs(det) < 1e-6) {
      inner.push([+l2.px.toFixed(3), +l2.py.toFixed(3)]);
    } else {
      const rx = l2.px - l1.px, ry = l2.py - l1.py;
      const t = (rx * l2.dy - ry * l2.dx) / det;
      inner.push([+(l1.px + t * l1.dx).toFixed(3), +(l1.py + t * l1.dy).toFixed(3)]);
    }
  }
  return ensureCCW(inner);
}

// Helper: compute symmetric polygonal ZVV Brno plan from half-widths and embrasure axis angle
function makeBrnoSymPlan({
  wHalf, ySideFront, ySideRear, xFrontHalf, yFrontTip, xRearHalf, yRear,
  wallT, rearT, embrMode, betaDeg, hasFrontEmbr = false, shaft = null, hasSlits = false, straightFront = false,
}) {
  let rawOuter;
  let outerRadii;
  if (hasFrontEmbr || hasSlits) {
    rawOuter = ensureCCW([
      [-xRearHalf, yRear],
      [+xRearHalf, yRear],
      [+wHalf, ySideRear],
      [+wHalf, ySideFront],
      [+xFrontHalf, 0.0],
      [-xFrontHalf, 0.0],
      [-wHalf, ySideFront],
      [-wHalf, ySideRear],
    ]);
    outerRadii = [0.14, 0.14, 0.08, 0.08, 0.12, 0.12, 0.08, 0.08];
  } else if (straightFront) {
    rawOuter = ensureCCW([
      [-xRearHalf, yRear],
      [+xRearHalf, yRear],
      [+wHalf, ySideRear],
      [+wHalf, ySideFront],
      [0, 0.0],
      [-wHalf, ySideFront],
      [-wHalf, ySideRear],
    ]);
    outerRadii = [0.14, 0.14, 0.10, 0.12, 0.16, 0.12, 0.10];
  } else {
    rawOuter = ensureCCW([
      [-xRearHalf, yRear],
      [+xRearHalf, yRear],
      [+wHalf, ySideRear],
      [+wHalf, ySideFront],
      [+xFrontHalf, yFrontTip],
      [0, 0.0],
      [-xFrontHalf, yFrontTip],
      [-wHalf, ySideFront],
      [-wHalf, ySideRear],
    ]);
    outerRadii = [0.14, 0.14, 0.08, 0.08, 0.08, 0.14, 0.08, 0.08, 0.08];
  }

  const roomPolyCCW = insetBrnoPoly(rawOuter, wallT, rearT, yRear);

  // Place embrasure strictly perpendicular to outer facet so inXY = outXY - wallT * fireDir!
  const makeOnSeg = (outA, outB, uFrac = 0.5) => {
    const dx = outB[0] - outA[0], dy = outB[1] - outA[1], len = Math.hypot(dx, dy) || 1;
    // Outward normal of CCW edge outA -> outB is (+dy, -dx)/len
    const fireDir = [dy / len, -dx / len];
    const outXY = [outA[0] + dx * uFrac, outA[1] + dy * uFrac];
    const inXY = [outXY[0] - fireDir[0] * wallT, outXY[1] - fireDir[1] * wallT];
    return { outXY, inXY, fireDir };
  };

  const embrasures = [];
  const slits = [];
  const n = rawOuter.length;
  const idxRS = rawOuter.findIndex(p => Math.abs(p[0] - wHalf) < 0.05 && Math.abs(p[1] - ySideFront) < 0.05);
  const idxLS = rawOuter.findIndex(p => Math.abs(p[0] + wHalf) < 0.05 && Math.abs(p[1] - ySideFront) < 0.05);

  if (embrMode === 'flank') {
    const idxRS2 = (idxRS - 1 + n) % n;
    const idxLS2 = (idxLS + 1) % n;
    embrasures.push(makeOnSeg(rawOuter[idxRS2], rawOuter[idxRS], 0.50));
    embrasures.push(makeOnSeg(rawOuter[idxLS], rawOuter[idxLS2], 0.50));
  } else {
    // Front-angled embrasures: edge going from [wHalf, ySideFront] up-left toward front vertex, and mirrored left
    const idxNextR = (idxRS + 1) % n;
    const idxPrevL = (idxLS - 1 + n) % n;
    embrasures.push(makeOnSeg(rawOuter[idxRS], rawOuter[idxNextR], 0.50));
    embrasures.push(makeOnSeg(rawOuter[idxPrevL], rawOuter[idxLS], 0.50));
  }
  if (hasFrontEmbr) {
    const iFR = rawOuter.findIndex(p => p[0] > 0.2 && Math.abs(p[1]) < 0.05);
    const iFL = rawOuter.findIndex(p => p[0] < -0.2 && Math.abs(p[1]) < 0.05);
    if (iFR >= 0 && iFL >= 0) {
      embrasures.push(makeOnSeg(rawOuter[iFR], rawOuter[iFL], 0.50));
    }
  }
  if (hasSlits) {
    // B-4 has 2 frontal observation slits on the front flat wall
    const iFR = rawOuter.findIndex(p => p[0] > 0.2 && Math.abs(p[1]) < 0.05);
    const iFL = rawOuter.findIndex(p => p[0] < -0.2 && Math.abs(p[1]) < 0.05);
    if (iFR >= 0 && iFL >= 0) {
      const sL = makeOnSeg(rawOuter[iFR], rawOuter[iFL], 0.72);
      const sR = makeOnSeg(rawOuter[iFR], rawOuter[iFL], 0.28);
      slits.push({ outXY: sR.outXY, inXY: sR.inXY, fireDir: sR.fireDir, wallT });
      slits.push({ outXY: sL.outXY, inXY: sL.inXY, fireDir: sL.fireDir, wallT });
    }
  }

  return { rawOuter, outerRadii, roomPolyCCW, embrasures, slits, shaft };
}

const BRNO36_PLANS = {
  'Brno-A-90': () => ({
    label: 'ZVV Brno 1936 — A 90 (2 střílny 170°)',
    wBody: 4.72, dBody: 3.90, tFront: 0.50, tSide: 0.50, tRear: 0.25,
    hFloor: 0.30, hInt: 1.80, hRoofFront: 0.45, hRoofRear: 0.35, rRoof: 0.16,
    ...makeBrnoSymPlan({ wHalf: 2.36, ySideFront: -1.35, ySideRear: -2.10, xFrontHalf: 1.15, yFrontTip: -0.35, xRearHalf: 1.25, yRear: -3.90, wallT: 0.50, rearT: 0.25, embrMode: 'front', betaDeg: 85 }),
  }),
  'Brno-A-110': () => ({
    label: 'ZVV Brno 1936 — A 110 (2 střílny 110°)',
    wBody: 4.42, dBody: 3.58, tFront: 0.50, tSide: 0.50, tRear: 0.25,
    hFloor: 0.30, hInt: 1.80, hRoofFront: 0.45, hRoofRear: 0.35, rRoof: 0.16,
    ...makeBrnoSymPlan({ wHalf: 2.21, ySideFront: -1.05, ySideRear: -1.75, xRearHalf: 1.35, yRear: -3.58, wallT: 0.50, rearT: 0.25, embrMode: 'front', betaDeg: 55, straightFront: true }),
  }),
  'Brno-A-110-135': () => ({
    label: 'ZVV Brno 1936 — A 110-135 (2 střílny 135°)',
    wBody: 4.52, dBody: 3.88, tFront: 0.50, tSide: 0.50, tRear: 0.25,
    hFloor: 0.30, hInt: 1.80, hRoofFront: 0.45, hRoofRear: 0.35, rRoof: 0.16,
    ...makeBrnoSymPlan({ wHalf: 2.26, ySideFront: -1.35, ySideRear: -1.95, xRearHalf: 1.25, yRear: -3.88, wallT: 0.50, rearT: 0.25, embrMode: 'front', betaDeg: 67.5, straightFront: true }),
  }),
  'Brno-A-150': () => ({
    label: 'ZVV Brno 1936 — A 150 (2 střílny 150°)',
    wBody: 4.30, dBody: 3.90, tFront: 0.50, tSide: 0.50, tRear: 0.25,
    hFloor: 0.30, hInt: 1.80, hRoofFront: 0.45, hRoofRear: 0.35, rRoof: 0.16,
    ...makeBrnoSymPlan({ wHalf: 2.15, ySideFront: -1.42, ySideRear: -2.05, xRearHalf: 1.20, yRear: -3.90, wallT: 0.50, rearT: 0.25, embrMode: 'front', betaDeg: 75, straightFront: true }),
  }),
  'Brno-A-200-220': () => ({
    label: 'ZVV Brno 1936 — A 200-220 (2 boční střílny 210°)',
    wBody: 4.10, dBody: 3.10, tFront: 0.50, tSide: 0.50, tRear: 0.25,
    hFloor: 0.30, hInt: 1.80, hRoofFront: 0.45, hRoofRear: 0.35, rRoof: 0.16,
    ...makeBrnoSymPlan({ wHalf: 2.05, ySideFront: -0.65, ySideRear: -1.90, xFrontHalf: 1.20, yFrontTip: -0.35, xRearHalf: 1.20, yRear: -3.10, wallT: 0.50, rearT: 0.25, embrMode: 'flank', betaDeg: 105 }),
  }),
  'Brno-B-110': () => ({
    label: 'ZVV Brno 1936 — B 110 (zesílený · 110°)',
    wBody: 4.58, dBody: 3.80, tFront: 0.60, tSide: 0.60, tRear: 0.30,
    hFloor: 0.30, hInt: 1.80, hRoofFront: 0.55, hRoofRear: 0.40, rRoof: 0.18,
    ...makeBrnoSymPlan({ wHalf: 2.29, ySideFront: -1.10, ySideRear: -1.85, xRearHalf: 1.45, yRear: -3.80, wallT: 0.60, rearT: 0.30, embrMode: 'front', betaDeg: 55, straightFront: true }),
  }),
  'Brno-B-110-135': () => ({
    label: 'ZVV Brno 1936 — B 110-135 (zesílený · 135° + vstupní šachta)',
    wBody: 4.90, dBody: 3.90, tFront: 0.60, tSide: 0.60, tRear: 0.30,
    hFloor: 0.30, hInt: 1.80, hRoofFront: 0.55, hRoofRear: 0.40, rRoof: 0.18,
    ...makeBrnoSymPlan({
      wHalf: 2.45, ySideFront: -1.40, ySideRear: -2.00, xRearHalf: 1.35, yRear: -3.90,
      wallT: 0.60, rearT: 0.30, embrMode: 'front', betaDeg: 67.5, straightFront: true,
      shaft: { x0: -0.15, x1: +0.98, y0: -4.66, y1: -3.90, wallT: 0.25, hTop: 2.10, doorX: +0.415, doorW: 0.62, isStairwell: false },
    }),
  }),
  'Brno-B-150': () => ({
    label: 'ZVV Brno 1936 — B 150 (zesílený · 150° + vstupní šachta)',
    wBody: 4.52, dBody: 3.90, tFront: 0.60, tSide: 0.60, tRear: 0.30,
    hFloor: 0.30, hInt: 1.80, hRoofFront: 0.55, hRoofRear: 0.40, rRoof: 0.18,
    ...makeBrnoSymPlan({
      wHalf: 2.26, ySideFront: -1.45, ySideRear: -2.10, xRearHalf: 1.30, yRear: -3.90,
      wallT: 0.60, rearT: 0.30, embrMode: 'front', betaDeg: 75, straightFront: true,
      shaft: { x0: -0.15, x1: +0.98, y0: -4.62, y1: -3.90, wallT: 0.25, hTop: 2.10, doorX: +0.415, doorW: 0.62, isStairwell: false },
    }),
  }),
  'Brno-B-200-220': () => ({
    label: 'ZVV Brno 1936 — B 200-220 (zesílený · 220°)',
    wBody: 4.52, dBody: 3.40, tFront: 0.60, tSide: 0.60, tRear: 0.30,
    hFloor: 0.30, hInt: 1.80, hRoofFront: 0.55, hRoofRear: 0.40, rRoof: 0.18,
    ...makeBrnoSymPlan({ wHalf: 2.26, ySideFront: -0.75, ySideRear: -2.10, xFrontHalf: 1.35, yFrontTip: -0.40, xRearHalf: 1.35, yRear: -3.40, wallT: 0.60, rearT: 0.30, embrMode: 'flank', betaDeg: 110 }),
  }),
  'Brno-B-d': () => ({
    label: 'ZVV Brno 1936 — B d (Hevlín · 170°)',
    wBody: 4.90, dBody: 4.10, tFront: 0.60, tSide: 0.60, tRear: 0.30,
    hFloor: 0.30, hInt: 1.80, hRoofFront: 0.55, hRoofRear: 0.40, rRoof: 0.18,
    ...makeBrnoSymPlan({ wHalf: 2.45, ySideFront: -1.65, ySideRear: -2.35, xFrontHalf: 1.30, yFrontTip: -0.45, xRearHalf: 1.40, yRear: -4.10, wallT: 0.60, rearT: 0.30, embrMode: 'front', betaDeg: 85 }),
  }),
  'Brno-B-4': () => ({
    label: 'ZVV Brno 1936 — B 4 (2 boční střílny + 2 čelní průzory)',
    wBody: 4.64, dBody: 3.80, tFront: 0.60, tSide: 0.60, tRear: 0.30,
    hFloor: 0.30, hInt: 1.80, hRoofFront: 0.55, hRoofRear: 0.40, rRoof: 0.18,
    ...makeBrnoSymPlan({ wHalf: 2.32, ySideFront: -0.85, ySideRear: -2.05, xFrontHalf: 1.38, yFrontTip: 0.0, xRearHalf: 1.35, yRear: -3.80, wallT: 0.60, rearT: 0.30, embrMode: 'flank', betaDeg: 90, hasSlits: true }),
  }),
  'Brno-C-160': () => ({
    label: 'ZVV Brno 1936 — C 160 (3 střílny · 160°)',
    wBody: 6.34, dBody: 4.36, tFront: 0.60, tSide: 0.60, tRear: 0.30,
    hFloor: 0.30, hInt: 1.80, hRoofFront: 0.55, hRoofRear: 0.40, rRoof: 0.18,
    ...makeBrnoSymPlan({ wHalf: 3.17, ySideFront: -1.15, ySideRear: -2.35, xFrontHalf: 1.75, yFrontTip: 0.0, xRearHalf: 1.40, yRear: -4.36, wallT: 0.60, rearT: 0.30, embrMode: 'flank', betaDeg: 80, hasFrontEmbr: true }),
  }),
  'Brno-C-180-200': () => ({
    label: 'ZVV Brno 1936 — C 180-200 (3 střílny · 200°)',
    wBody: 6.55, dBody: 4.40, tFront: 0.60, tSide: 0.60, tRear: 0.30,
    hFloor: 0.30, hInt: 1.80, hRoofFront: 0.55, hRoofRear: 0.40, rRoof: 0.18,
    ...makeBrnoSymPlan({ wHalf: 3.27, ySideFront: -1.35, ySideRear: -2.85, xFrontHalf: 1.90, yFrontTip: 0.0, xRearHalf: 1.50, yRear: -4.40, wallT: 0.60, rearT: 0.30, embrMode: 'flank', betaDeg: 100, hasFrontEmbr: true }),
  }),
  'Brno-D': () => ({
    label: 'ZVV Brno 1936 — D (Břeclav 1/2 · 120° + zadní schody)',
    wBody: 4.36, dBody: 3.74, tFront: 0.55, tSide: 0.50, tRear: 0.25,
    hFloor: 0.30, hInt: 1.80, hRoofFront: 0.48, hRoofRear: 0.36, rRoof: 0.16,
    ...makeBrnoSymPlan({
      wHalf: 2.18, ySideFront: -1.25, ySideRear: -2.05, xRearHalf: 1.25, yRear: -3.74,
      wallT: 0.50, rearT: 0.25, embrMode: 'front', betaDeg: 60, straightFront: true,
      shaft: { x0: -0.05, x1: +1.10, y0: -4.84, y1: -3.74, wallT: 0.22, hTop: 1.65, doorX: +0.525, doorW: 0.66, isStairwell: true },
    }),
  }),
};

export function computeLO36RegionalSpec(vz36Type, userOpts = {}) {
  const grade = userOpts.grade === 'II' ? 'II' : 'I';
  const scaleDenom = Math.max(5, Math.min(1000, Number(userOpts.scaleDenom) || 48));
  const mmPerM = 1000 / scaleDenom;
  const mode = userOpts.mode === 'exterior' ? 'exterior' : 'interior';
  const details = {
    embrasureSteps: true,
    periscopes: true,
    roofPins: true,
    grassMound: false,
    earthMound: false,
    doorsGrille: false,
    ...(userOpts.details || {}),
  };
  const doorOpenDeg   = Number(userOpts.doorOpenDeg) || 0;
  const grilleOpenDeg = Number(userOpts.grilleOpenDeg) || 0;
  const equipment = {
    tables: true,
    lining: false,
    crates: false,
    crew: false,
    ...(userOpts.equipment || {}),
  };
  if (userOpts.lego) for (const k of Object.keys(equipment)) equipment[k] = false;

  const steps3 = [
    { d: 0.00, w: 0.96, h: 0.56 },
    { d: 0.24, w: 0.68, h: 0.42 },
    { d: 0.48, w: 0.36, h: 0.26 },
  ];

  // =========================================================================
  // A. ZVV BRATISLAVA 1936 (36-B, 36-C1, 36-C2)
  // =========================================================================
  if (BRATISLAVA_36_TYPES.includes(vz36Type)) {
    if (vz36Type === '36-C1') {
      // Exact pixel-measured blueprint (31.5 px/m from 0-2 m scale bar):
      // Front/left & 45° front chamfers = 0.60 m; rear, east vestibule, SE wing & baffle = 0.29-0.32 m.
      // Outer width = 5.95 m, depth = 4.32 m; re-entrant East entrance vestibule with outer grille R238 & diagonal inner door R239.
      const tFront = 0.60, tSide = 0.60, tRear = 0.32, tVest = 0.29;
      const hFloor = 0.40, hInt = 1.85, hRoof = 0.55;
      const hKorpus = hFloor + hInt; // 2.25 m
      const hTotal = hKorpus + hRoof; // 2.80 m
      const rRoof = 0.28;
      const wBody = 5.95, dTotal = 4.32;
      const halfW = wBody / 2;

      const rawOuter = ensureCCW([
        [-3.05, -4.32], // SW corner (rounded)
        [+1.71, -4.32], // SE vestibule outer bottom corner
        [+1.71, -3.11], // East re-entrant notch above outer entrance
        [+3.02, -1.80], // East wing outer tip (rounded)
        [+1.27,  0.00], // Front-right 45° corner
        [-1.30,  0.00], // Front-left 45° corner
        [-3.05, -1.75], // NW 45° corner
      ]);
      const outerRadii = [0.24, 0.04, 0.04, 0.26, 0.22, 0.22, 0.22];
      const outerRing = roundPolygonCorners(rawOuter, outerRadii, 3);

      // Single continuous interior cavity enclosing combat room + East entrance vestibule + concrete door spur
      const roomPolyCCW = ensureCCW([
        [-2.45, -4.00], // SW inner
        [+1.42, -4.00], // SE vestibule inner bottom
        [+1.42, -3.11], // East vestibule inner top (above outer doorway)
        [+0.68, -3.11], // Vestibule ceiling west end (SE jamb bottom of inner doorway)
        [+0.98, -2.79], // Concrete spur NW beveled jamb corner
        [+1.55, -2.79], // Spur east end meeting SE inner wall
        [+2.38, -1.96], // East wing inner tip
        [+1.02, -0.60], // FR inner corner
        [-1.05, -0.60], // FL inner corner
        [-2.45, -2.00], // NW inner corner
      ]);

      // L-shaped vestibule baffle wall jutting from rear wall (-0.59, -4.00) -> (-0.59, -2.43) -> (+0.16, -2.43),
      // plus the 45° diagonal inner doorway pier + overhead lintel from (+0.16, -2.43) to (+0.86, -3.05).
      const dDx = +0.70, dDy = -0.62, dLen = Math.hypot(dDx, dDy);
      const dUx = dDx / dLen, dUy = dDy / dLen;
      const dNxVest = dUy, dNyVest = -dUx; // inward normal pointing SW into vestibule
      const interiorWalls = [
        // Průzor obrany vchodu: ocelový rám, z 1.25..1.55 (plán Vildy 25.12.2026 — červená značka; s v metrech od paty stěny)
        { x0: -0.59, y0: -4.00, x1: -0.59, y1: -2.43, t: 0.28, kind: 'secondary', doors: [{ s: 0.69, w: 0.18, h: 0.30, sillZ: 0.85, loophole: true }] },
        // Nasák s mříží: otvor v příčce ze vstupní chodbičky, z 1.72..2.02 (zelená značka)
        { x0: -0.59, y0: -2.43, x1: +0.16, y1: -2.43, t: 0.28, kind: 'partition', doors: [{ s: 0.42, w: 0.25, h: 0.30, sillZ: 1.32 }] },
        {
          x0: +0.16, y0: -2.43, x1: +0.86, y1: -3.05, t: 0.26, kind: 'load',
          doors: [{ s: 0.50, w: 0.72, h: 1.56, sillZ: 0.02, armored: true }],
        },
      ];

      const zEmbr = hFloor + 1.15;
      const embrasures = [
        { outXY: [0.00, 0.00], inXY: [0.00, -0.60], fireDir: [0, 1], z: zEmbr, wallT: tFront, concreteOuterW: 1.02, concreteOuterH: 0.60, innerW: 0.60, innerH: 0.42, steps: steps3 },
        { outXY: [-3.05, -3.02], inXY: [-2.45, -3.02], fireDir: [-1, 0], z: zEmbr, wallT: tSide, concreteOuterW: 1.02, concreteOuterH: 0.60, innerW: 0.60, innerH: 0.42, steps: steps3 },
      ];

      // Reverse-flared observation slit on NW 45° chamfer (narrow 0.14 m outside -> wide 0.68 m inside)
      const slits = [
        { outXY: [-2.16, -0.86], inXY: [-1.736, -1.284], fireDir: [-Math.SQRT1_2, Math.SQRT1_2], wallT: tFront, wOut: 0.14, wIn: 0.68 },
      ];

      // ==== Vchodové + ventilační detaily 36-C1 (plán anotovaný Vildou 25.12.2026, archiv VÚA II/71/36-C1 [VUA]; rozměry otvorů [≈] ze skenů) ====
      // Průzor obrany vchodu: v přepážce (baffle x = -0.59) proti mříži R238 — červená značka; ocelový rám (vz. entrance defense loophole).
      // Nasák s mříží: v příčce (y = -2.43) ze vstupní chodbičky — zelená značka (mříž na vestibulové tváři).
      // 2× odvod zplodin s mříží: týlní zeď u SW rohu (modrá) + diagonální stěna nad vestibulem (pravá červená, ~26 % stěny od záložky).
      // Periskop: kroužek v archivním půdorysu u závěru přepážky — pozice (−0.20, −2.00) [≈ čtení skenu ±0.15 m].
      const wallVents = [
        { id: 'vydech-tul', outXY: [-2.17, -4.32], inXY: [-2.17, -4.00], w: 0.45, h: 0.20, z: 1.80, grille: 'outer' },
        { id: 'vydech-diag', outXY: [+2.05, -2.77], inXY: [+1.81, -2.53], w: 0.30, h: 0.30, z: 1.80, grille: 'outer' },
      ];
      const periscopes = [{ x: -0.20, y: -2.00, r: 0.14 }];
      const intakeVent = { s: 0.42, w: 0.25, h: 0.30, sillZ: 1.32 }; // nasák — mříž na vestibulové tváři příčky (s v metrech)

      const doorOuterW = 0.80, doorOuterH = 1.56, doorOuterSillZ = hFloor + 0.02;
      const doorInnerW = 0.72, doorInnerH = 1.56, doorInnerSillZ = hFloor + 0.02;
      const doorOpenings = [
        { outXY: [+1.71, -3.555], inXY: [+1.42, -3.555], wallT: tVest, w: doorOuterW, h: doorOuterH, sillZ: doorOuterSillZ },
      ];

      const doorsRecommended = scaleDenom <= 100;
      const doors = (() => {
        const m = computeDoorHingeMetrics(mmPerM);
        const wallClr = Math.max(0.055, m.rIn + 0.015);
        const clrM = 0.35 / mmPerM;
        // R239 inner door sits flush on the vestibule face (0.13 m half-wall + wallClr offset into vestibule)
        const vestOff239 = 0.13 + Math.max(0.06, wallClr);
        const sStart239 = 0.50 - doorInnerW / 2 + 0.02;
        const p239X = +0.16 + dUx * sStart239 + dNxVest * vestOff239;
        const p239Y = -2.43 + dUy * sStart239 + dNyVest * vestOff239;
        return {
          metrics: m,
          pivotR: m.pivotR, socketClearR: m.socketClearR, barR: m.barR,
          // R238 outer entrance grille: on East wall (x = +1.59 recessed 0.12 m inside outer face), hinged at SOUTH jamb, swings INWARD (-X) into vestibule
          r238Pivot: {
            x: +1.59,
            y: -3.555 - doorOuterW / 2 + wallClr,
            zBot: doorOuterSillZ + clrM,
            zTop: doorOuterSillZ + doorOuterH - clrM,
            anchorDir: [0, -1],
            anchorReach: wallClr + 0.08,
            leafStart: -(wallClr - clrM),
            leafW: doorOuterW - 2 * clrM,
            closedAngle: +Math.PI / 2,
            swingSign: +1,
          },
          // R239 inner armored door: in 45° diagonal opening, hinged at NW jamb, swings SW (-135°) INTO vestibule
          r239Pivot: {
            x: +p239X.toFixed(4),
            y: +p239Y.toFixed(4),
            zBot: doorInnerSillZ + 0.015,
            zTop: doorInnerSillZ + doorInnerH - 0.015,
            anchorDir: [-dNxVest, -dNyVest],
            anchorReach: vestOff239 - 0.02,
            leafStart: 0,
            leafW: doorInnerW - 0.05,
            closedAngle: Math.atan2(dUy, dUx),
            swingSign: -1,
            handleSide: -1,
          },
        };
      })();

      const pins = {
        r: Math.min(0.10, Math.max(0.075, 0.9 / mmPerM)),
        h: Math.min(0.18, Math.max(0.13, 1.6 / mmPerM)),
        clearR: 0.20 / mmPerM, clearH: 0.30 / mmPerM,
        list: [
          { x: -2.75, y: -2.12 }, { x: +1.76, y: -0.92 },
          { x: -2.75, y: -4.08 }, { x: +0.55, y: -4.16 },
        ],
      };

      const gunPos = (em) => [+(em.inXY[0] - 0.96 * em.fireDir[0]).toFixed(2), +(em.inXY[1] - 0.96 * em.fireDir[1]).toFixed(2), Math.atan2(em.fireDir[1], em.fireDir[0])];
      const g0 = gunPos(embrasures[0]), g1 = gunPos(embrasures[1]);
      const crew = {
        count: 4,
        positions: [
          { role: 'čelní střelec', pose: 'gunner', x: g0[0], y: g0[1], facing: g0[2] },
          { role: 'boční střelec', pose: 'gunner', x: g1[0], y: g1[1], facing: g1[2] },
          { role: 'nabíječ / pozorovatel', pose: 'loader', x: -1.30, y: -1.75, facing: Math.PI * 0.75 },
          { role: 'velitel', pose: 'commander', x: +1.55, y: -1.80, facing: Math.PI * 0.65 },
        ],
      };

      return {
        id: 'lo36-36-c1',
        engine: 'lo36',
        name: 'LO vz. 36 (ZVV Bratislava) — typ 36-C1',
        vz36Type, grade, isII: false, scaleDenom, mmPerM, isRegional36: true,
        opts: { mode, scaleDenom, provedeni: grade, vz36Type, grade, details, equipment, lego: !!userOpts.lego, doorOpenDeg, grilleOpenDeg },
        dimsM: {
          wEars: wBody, wBody, wInt: 4.83, dTotal, dInt: 3.40,
          tFront, tSide, tRear, hFloor, hInt, hRoof, hKorpus, hTotal, rRoof,
          hRoofFront: hRoof, hRoofRear: hRoof,
          doorOuterW, doorOuterH, doorOuterSillZ,
          doorInnerW, doorInnerH, doorInnerSillZ,
        },
        dimsMm: {
          wEars: +(wBody * mmPerM).toFixed(1), wBody: +(wBody * mmPerM).toFixed(1),
          dTotal: +(dTotal * mmPerM).toFixed(1), hTotal: +(hTotal * mmPerM).toFixed(1),
        },
        coords: { halfW, yFrontOut: 0.00, yFrontIn: -tFront, yRearIn: -4.00, yRearOut: -4.32 },
        rawOuter, outerRadii, outerRing, roomPolyCCW,
        embrasures, slits, doorOpenings, doors, interiorWalls, wallVents, intakeVent, periscopes, pins, crew, annex: null, shaft: null,
        cratePos: [-2.28, -3.86, -1.88, -3.58],
        warnings: doorsRecommended ? [] : ['Pro měřítka menší než 1:100 jsou panty mříže a dveří pod tiskovým minimem.'],
        doorsRecommended,
        variant: { id: vz36Type, angleDeg: 90 },
      };
    }

    if (vz36Type === '36-C2') {
      // Exact pixel-measured blueprint II/71/36-C2 (28.5 px/m from 0-2 m bar):
      // Front/FR chamfer = 0.65 m; left/FL chamfer = 0.60 m; rear, east vestibule, SE wing & baffle = 0.35 m.
      // Outer width = 6.45 m, depth = 4.80 m; re-entrant East entrance vestibule with R238 grille + R239 diagonal door,
      // baffle defensive loophole, NW roof periscope & reverse-flared front observation slit.
      const tFront = 0.65, tSide = 0.60, tRear = 0.35, tVest = 0.35;
      const hFloor = 0.40, hInt = 1.85, hRoof = 0.55;
      const hKorpus = hFloor + hInt; // 2.25 m
      const hTotal = hKorpus + hRoof; // 2.80 m
      const rRoof = 0.28;
      const wBody = 6.45, dTotal = 4.80;
      const halfW = wBody / 2;

      const rawOuter = ensureCCW([
        [-3.30, -4.80], // SW corner (rounded)
        [+1.96, -4.80], // SE vestibule outer bottom corner
        [+1.96, -3.44], // East re-entrant notch above outer entrance
        [+3.24, -2.16], // East wing outer tip (rounded)
        [+1.08,  0.00], // Front-right 45° corner
        [-1.33,  0.00], // Front-left 45° corner
        [-3.30, -1.97], // NW 45° corner
      ]);
      const outerRadii = [0.24, 0.04, 0.04, 0.26, 0.22, 0.22, 0.22];
      const outerRing = roundPolygonCorners(rawOuter, outerRadii, 3);

      const roomPolyCCW = ensureCCW([
        [-2.70, -4.45], // SW inner
        [+1.61, -4.45], // SE vestibule inner bottom
        [+1.61, -3.44], // East vestibule inner top
        [+0.85, -3.44], // Vestibule north ceiling west end (SE jamb bottom of inner door)
        [+1.20, -3.09], // Concrete spur NW beveled jamb corner
        [+1.81, -3.09], // Spur east end meeting SE_in
        [+2.53, -2.37], // East wing inner tip
        [+0.81, -0.65], // FR inner corner
        [-1.13, -0.65], // FL inner corner
        [-2.70, -2.22], // NW inner corner
      ]);

      // L-shaped baffle with defensive vestibule loophole + diagonal 45° inner doorway
      const dDx = +0.74, dDy = -0.66, dLen = Math.hypot(dDx, dDy);
      const dUx = dDx / dLen, dUy = dDy / dLen;
      const dNxVest = dUy, dNyVest = -dUx;
      const interiorWalls = [
        {
          x0: -0.58, y0: -4.45, x1: -0.58, y1: -2.66, t: 0.30, kind: 'secondary',
          doors: [{ s: 0.52, w: 0.24, h: 0.22, sillZ: 1.05, loophole: true }],
        },
        { x0: -0.58, y0: -2.66, x1: +0.26, y1: -2.66, t: 0.28, kind: 'partition', doors: [{ s: 0.42, w: 0.25, h: 0.30, sillZ: 1.32 }] }, // nasák s mříží (plán Vildy 25.12.)
        {
          x0: +0.26, y0: -2.66, x1: +1.00, y1: -3.32, t: 0.26, kind: 'load',
          doors: [{ s: 0.52, w: 0.74, h: 1.56, sillZ: 0.02, armored: true }],
        },
      ];

      const zEmbr = hFloor + 1.15;
      const embrasures = [
        { outXY: [-3.30, -3.33], inXY: [-2.70, -3.33], fireDir: [-1, 0], z: zEmbr, wallT: tSide, concreteOuterW: 1.02, concreteOuterH: 0.60, innerW: 0.60, innerH: 0.42, steps: steps3 },
        { outXY: [+2.16, -1.08], inXY: [+1.70, -1.54], fireDir: [Math.SQRT1_2, Math.SQRT1_2], z: zEmbr, wallT: tFront, concreteOuterW: 1.02, concreteOuterH: 0.60, innerW: 0.60, innerH: 0.42, steps: steps3 },
      ];

      // Reverse-flared observation slit on horizontal front wall (narrow 0.14 m outside -> wide 0.68 m inside)
      const slits = [
        { outXY: [0.00, 0.00], inXY: [0.00, -0.65], fireDir: [0, 1], wallT: tFront, wOut: 0.14, wIn: 0.68 },
      ];

      const doorOuterW = 0.82, doorOuterH = 1.56, doorOuterSillZ = hFloor + 0.02;
      const doorInnerW = 0.74, doorInnerH = 1.56, doorInnerSillZ = hFloor + 0.02;
      const doorOpenings = [
        { outXY: [+1.96, -3.945], inXY: [+1.61, -3.945], wallT: tVest, w: doorOuterW, h: doorOuterH, sillZ: doorOuterSillZ },
      ];

      const doorsRecommended = scaleDenom <= 100;
      const doors = (() => {
        const m = computeDoorHingeMetrics(mmPerM);
        const wallClr = Math.max(0.055, m.rIn + 0.015);
        const clrM = 0.35 / mmPerM;
        const vestOff239 = 0.13 + Math.max(0.06, wallClr);
        const sStart239 = 0.52 - doorInnerW / 2 + 0.02;
        const p239X = +0.26 + dUx * sStart239 + dNxVest * vestOff239;
        const p239Y = -2.66 + dUy * sStart239 + dNyVest * vestOff239;
        return {
          metrics: m,
          pivotR: m.pivotR, socketClearR: m.socketClearR, barR: m.barR,
          r238Pivot: {
            x: +1.83,
            y: -3.945 - doorOuterW / 2 + wallClr,
            zBot: doorOuterSillZ + clrM,
            zTop: doorOuterSillZ + doorOuterH - clrM,
            anchorDir: [0, -1],
            anchorReach: wallClr + 0.08,
            leafStart: -(wallClr - clrM),
            leafW: doorOuterW - 2 * clrM,
            closedAngle: +Math.PI / 2,
            swingSign: +1,
          },
          r239Pivot: {
            x: +p239X.toFixed(4),
            y: +p239Y.toFixed(4),
            zBot: doorInnerSillZ + 0.015,
            zTop: doorInnerSillZ + doorInnerH - 0.015,
            anchorDir: [-dNxVest, -dNyVest],
            anchorReach: vestOff239 - 0.02,
            leafStart: 0,
            leafW: doorInnerW - 0.05,
            closedAngle: Math.atan2(dUy, dUx),
            swingSign: -1,
            handleSide: -1,
          },
        };
      })();

      const periscopes = [{ x: -0.94, y: -1.47, r: 0.14 }];
      // Ventilační okénka s mřížkou — plán Vildy 25.12. (36-C2 analogie 36-C1):
      // 1× odvod zplodin v týlní zdi u SW rohu + 1× na diagonální východní stěně nad vestibulem,
      // nasák (mříž) na vestibulové tváři příčky.
      const wallVents = [
        { id: 'vydech-tul', outXY: [-2.42, -4.80], inXY: [-2.42, -4.45], w: 0.45, h: 0.20, z: 1.80, grille: 'outer' },
        { id: 'vydech-diag', outXY: [+2.29, -3.11], inXY: [+2.04, -2.86], w: 0.30, h: 0.30, z: 1.80, grille: 'outer' },
      ];
      const intakeVent = { s: 0.42, w: 0.25, h: 0.30, sillZ: 1.32 }; // s v metrech od paty příčky
      const pins = {
        r: Math.min(0.10, Math.max(0.075, 0.9 / mmPerM)),
        h: Math.min(0.18, Math.max(0.13, 1.6 / mmPerM)),
        clearR: 0.20 / mmPerM, clearH: 0.30 / mmPerM,
        list: [
          { x: -3.00, y: -2.28 }, { x: +2.10, y: -1.45 },
          { x: -3.00, y: -4.52 }, { x: +0.75, y: -4.62 },
        ],
      };

      const gunPos = (em) => [+(em.inXY[0] - 0.96 * em.fireDir[0]).toFixed(2), +(em.inXY[1] - 0.96 * em.fireDir[1]).toFixed(2), Math.atan2(em.fireDir[1], em.fireDir[0])];
      const g0 = gunPos(embrasures[0]), g1 = gunPos(embrasures[1]);
      const crew = {
        count: 4,
        positions: [
          { role: 'levý střelec', pose: 'gunner', x: g0[0], y: g0[1], facing: g0[2] },
          { role: 'pravý střelec', pose: 'gunner', x: g1[0], y: g1[1], facing: g1[2] },
          { role: 'nabíječ / periskop', pose: 'periscope', x: -1.05, y: -2.02, facing: Math.PI * 0.65 },
          { role: 'velitel', pose: 'commander', x: +0.25, y: -1.55, facing: Math.PI / 2 },
        ],
      };

      return {
        id: 'lo36-36-c2',
        engine: 'lo36',
        name: 'LO vz. 36 (ZVV Bratislava) — typ 36-C2',
        vz36Type, grade, isII: false, scaleDenom, mmPerM, isRegional36: true,
        opts: { mode, scaleDenom, provedeni: grade, vz36Type, grade, details, equipment, lego: !!userOpts.lego, doorOpenDeg, grilleOpenDeg },
        dimsM: {
          wEars: wBody, wBody, wInt: 5.15, dTotal, dInt: 3.80,
          tFront, tSide, tRear, hFloor, hInt, hRoof, hKorpus, hTotal, rRoof,
          hRoofFront: hRoof, hRoofRear: hRoof,
          doorOuterW, doorOuterH, doorOuterSillZ,
          doorInnerW, doorInnerH, doorInnerSillZ,
        },
        dimsMm: {
          wEars: +(wBody * mmPerM).toFixed(1), wBody: +(wBody * mmPerM).toFixed(1),
          dTotal: +(dTotal * mmPerM).toFixed(1), hTotal: +(hTotal * mmPerM).toFixed(1),
        },
        coords: { halfW, yFrontOut: 0.00, yFrontIn: -tFront, yRearIn: -4.45, yRearOut: -4.80 },
        rawOuter, outerRadii, outerRing, roomPolyCCW,
        embrasures, slits, doorOpenings, doors, interiorWalls, wallVents, intakeVent, periscopes, pins, crew, annex: null, shaft: null,
        cratePos: [-2.52, -4.30, -2.12, -4.02],
        warnings: doorsRecommended ? [] : ['Pro měřítka menší než 1:100 jsou panty mříže a dveří pod tiskovým minimem.'],
        doorsRecommended,
        variant: { id: '36-C2', angleDeg: 135 },
      };
    }

    // 36-B (II/77/36-B, 31.0 px/m: concrete casemate + two-room rear masonry annex with O.V. hand blower, East grille R238 & inward concrete rear door R239)
    const tFront = 0.60, tSide = 0.52, tRear = 0.39;
    const hFloor = 0.40, hInt = 1.85, hRoof = 0.50;
    const hKorpus = hFloor + hInt; // 2.25 m
    const hTotal = hKorpus + hRoof; // 2.75 m
    const rRoof = 0.28;
    const wBody = 4.70, dBody = 2.77, dTotal = 4.35;
    const halfW = wBody / 2; // 2.35 m

    const rawOuter = ensureCCW([
      [-2.35, -2.77],
      [+2.35, -2.77],
      [+2.35, -0.90],
      [+0.82, 0.00],
      [-0.82, 0.00],
      [-2.35, -0.90],
    ]);
    const outerRadii = [0.16, 0.16, 0.22, 0.20, 0.20, 0.22];
    const outerRing = roundPolygonCorners(rawOuter, outerRadii, 3);
    const roomPolyCCW = ensureCCW([
      [-1.83, -2.38],
      [+1.83, -2.38],
      [+1.83, -1.16],
      [+0.66, -0.60],
      [-0.66, -0.60],
      [-1.83, -1.16],
    ]);

    const zEmbr = hFloor + 1.15;
    const embrasures = [
      { outXY: [-1.585, -0.45], inXY: [-1.245, -0.88], fireDir: [-0.50, 0.866], z: zEmbr, wallT: tFront, concreteOuterW: 1.02, concreteOuterH: 0.60, innerW: 0.60, innerH: 0.42, steps: steps3 },
      { outXY: [+1.585, -0.45], inXY: [+1.245, -0.88], fireDir: [+0.50, 0.866], z: zEmbr, wallT: tFront, concreteOuterW: 1.02, concreteOuterH: 0.60, innerW: 0.60, innerH: 0.42, steps: steps3 },
    ];
    const doorOuterW = 0.72, doorOuterH = 1.56, doorOuterSillZ = 0.24;
    const doorInnerW = 0.76, doorInnerH = 1.56, doorInnerSillZ = hFloor + 0.02;
    const doorOpenings = [
      { outXY: [0.00, -2.77], inXY: [0.00, -2.38], wallT: tRear, w: doorInnerW, h: doorInnerH, sillZ: doorInnerSillZ },
    ];
    const annex = {
      x0: -2.35, x1: +0.84, y0: -4.35, y1: -2.774,
      wallT: 0.42, wallTRight: 0.32, dividerX: -0.78, dividerT: 0.38,
      h: hKorpus, roofH: 0.30, doorY: -3.35, doorW: doorOuterW, doorH: doorOuterH,
      passX: 0.00, passSillZ: doorInnerSillZ,
    };

    const doorsRecommended = scaleDenom <= 100;
    const doors = (() => {
      const m = computeDoorHingeMetrics(mmPerM);
      const wallClr = Math.max(0.055, m.rIn + 0.015);
      const clrM = 0.35 / mmPerM;
      return {
        metrics: m,
        pivotR: m.pivotR, socketClearR: m.socketClearR, barR: m.barR,
        // R238 East annex grille: on right masonry wall, hinged at SOUTH jamb, swings inward (-X) into vestibule
        r238Pivot: {
          x: +0.72,
          y: annex.doorY - doorOuterW / 2 + wallClr,
          zBot: doorOuterSillZ + clrM,
          zTop: doorOuterSillZ + doorOuterH - clrM,
          floorZ: 0.22,
          anchorDir: [0, -1],
          anchorReach: wallClr + 0.08,
          leafStart: -(wallClr - clrM),
          leafW: doorOuterW - 2 * clrM,
          closedAngle: +Math.PI / 2,
          swingSign: +1,
        },
        // R239 concrete rear armored door: hinged on RIGHT jamb inside combat room, swings INWARD (+Y)
        r239Pivot: {
          x: +(doorInnerW / 2 - wallClr).toFixed(4),
          y: -2.38 + wallClr,
          zBot: doorInnerSillZ + 0.015,
          zTop: doorInnerSillZ + doorInnerH - 0.015,
          anchorDir: [+1, 0],
          anchorReach: wallClr + 0.08,
          leafStart: -(wallClr - 0.015),
          leafW: doorInnerW - 0.04,
          closedAngle: Math.PI,
          swingSign: -1,
          handleSide: -1,
        },
      };
    })();

    const pins = {
      r: Math.min(0.11, Math.max(0.08, 0.9 / mmPerM)),
      h: Math.min(0.20, Math.max(0.14, 1.8 / mmPerM)),
      clearR: 0.20 / mmPerM, clearH: 0.30 / mmPerM,
      list: [
        { x: -2.12, y: -1.04 }, { x: +2.12, y: -1.04 },
        { x: -2.12, y: -2.58 }, { x: +2.12, y: -2.58 },
      ],
    };
    const gunPos = (em) => [+(em.inXY[0] - 0.96 * em.fireDir[0]).toFixed(2), +(em.inXY[1] - 0.96 * em.fireDir[1]).toFixed(2), Math.atan2(em.fireDir[1], em.fireDir[0])];
    const g0 = gunPos(embrasures[0]), g1 = gunPos(embrasures[1]);
    const crew = {
      count: 4,
      positions: [
        { role: 'levý střelec', pose: 'gunner', x: g0[0], y: g0[1], facing: g0[2] },
        { role: 'pravý střelec', pose: 'gunner', x: g1[0], y: g1[1], facing: g1[2] },
        { role: 'nabíječ', pose: 'loader', x: -0.14, y: -1.58, facing: Math.PI * 0.50 },
        { role: 'velitel', pose: 'commander', x: -1.42, y: -1.95, facing: Math.PI * 0.25 },
      ],
    };

    return {
      id: 'lo36-36-b',
      engine: 'lo36',
      name: 'LO vz. 36 (ZVV Bratislava) — typ 36-B',
      vz36Type, grade, isII: false, scaleDenom, mmPerM, isRegional36: true,
      opts: { mode, scaleDenom, provedeni: grade, vz36Type, grade, details, equipment, lego: !!userOpts.lego, doorOpenDeg, grilleOpenDeg },
      dimsM: {
        wEars: wBody, wBody, wInt: 3.66, dTotal, dInt: 1.78,
        tFront, tSide, tRear, hFloor, hInt, hRoof, hKorpus, hTotal, rRoof,
        hRoofFront: hRoof, hRoofRear: hRoof,
        doorOuterW, doorOuterH, doorOuterSillZ,
        doorInnerW, doorInnerH, doorInnerSillZ,
      },
      dimsMm: {
        wEars: +(wBody * mmPerM).toFixed(1), wBody: +(wBody * mmPerM).toFixed(1),
        dTotal: +(dTotal * mmPerM).toFixed(1), hTotal: +(hTotal * mmPerM).toFixed(1),
      },
      coords: { halfW, yFrontOut: 0.00, yFrontIn: -tFront, yRearIn: -2.38, yRearOut: -4.35, yRearBodyOut: -2.77 },
      rawOuter, outerRadii, outerRing, roomPolyCCW,
      embrasures, slits: [], doorOpenings, doors, interiorWalls: [], periscopes: [], pins, crew, annex, shaft: null,
      cratePos: [+1.15, -2.30, +1.55, -2.02],
      warnings: doorsRecommended ? [] : ['Pro měřítka menší než 1:100 jsou panty mříže a dveří pod tiskovým minimem.'],
      doorsRecommended,
      variant: { id: '36-B', angleDeg: 60 },
    };
  }

  // =========================================================================
  // B. ZVV BRNO 1936 (all 14 variants)
  // =========================================================================
  const planFn = BRNO36_PLANS[vz36Type] || BRNO36_PLANS['Brno-B-110-135'];
  const p = planFn();
  const hKorpus = p.hFloor + p.hInt; // 2.10 m
  const hTotal = hKorpus + p.hRoofFront;
  const outerRing = roundPolygonCorners(p.rawOuter, p.outerRadii, 3);
  const zEmbr = p.hFloor + 1.15;

  const embrasures = p.embrasures.map(em => ({
    ...em,
    z: zEmbr,
    wallT: p.tFront,
    concreteOuterW: 0.96, concreteOuterH: 0.56,
    innerW: 0.58, innerH: 0.38,
    steps: steps3,
  }));

  const yRearBodyOut = Math.min(...p.rawOuter.map(pt => pt[1]));
  const yRearIn = Math.min(...p.roomPolyCCW.map(pt => pt[1]));
  const dTotal = p.shaft ? -p.shaft.y0 : p.dBody;
  const doorX = p.shaft ? p.shaft.doorX : +0.38;
  const doorW = p.shaft ? p.shaft.doorW : 0.68;
  const doors = [
    { outXY: [doorX, yRearBodyOut], inXY: [doorX, yRearIn], wallT: p.tRear, w: doorW, h: 1.50, sillZ: p.hFloor + 0.02 },
  ];
  const halfW = p.wBody / 2;

  const pins = {
    r: Math.min(0.10, Math.max(0.075, 0.85 / mmPerM)),
    h: Math.min(0.20, Math.max(0.13, 1.8 / mmPerM)),
    clearR: 0.20 / mmPerM, clearH: 0.30 / mmPerM,
    list: [
      { x: -halfW + p.tSide * 0.45, y: -1.65 },
      { x: +halfW - p.tSide * 0.45, y: -1.65 },
      { x: -0.95, y: yRearBodyOut + p.tRear * 0.45 },
      { x: +0.95, y: yRearBodyOut + p.tRear * 0.45 },
    ],
  };

  const gunPos = (em) => [+(em.inXY[0] - 0.96 * em.fireDir[0]).toFixed(2), +(em.inXY[1] - 0.96 * em.fireDir[1]).toFixed(2), Math.atan2(em.fireDir[1], em.fireDir[0])];
  const is3Embr = embrasures.length >= 3;
  const crew = is3Embr
    ? (() => {
        const g0 = gunPos(embrasures[0]), g1 = gunPos(embrasures[1]), g2 = gunPos(embrasures[2]);
        return {
          count: 6,
          positions: [
            { role: 'pravý střelec', pose: 'gunner', x: g0[0], y: g0[1], facing: g0[2] },
            { role: 'levý střelec', pose: 'gunner', x: g1[0], y: g1[1], facing: g1[2] },
            { role: 'čelní střelec', pose: 'gunner', x: g2[0], y: g2[1], facing: g2[2] },
            { role: 'levý nabíječ', pose: 'loader', x: -0.78, y: -2.95, facing: Math.PI * 0.65 },
            { role: 'pravý nabíječ', pose: 'loader', x: +0.78, y: -2.95, facing: Math.PI * 0.35 },
            { role: 'velitel', pose: 'commander', x: 0.00, y: -2.35, facing: Math.PI / 2 },
          ],
        };
      })()
    : (() => {
        const gR = gunPos(embrasures[0]), gL = gunPos(embrasures[1]);
        return {
          count: 4,
          positions: [
            { role: 'pravý střelec', pose: 'gunner', x: gR[0], y: gR[1], facing: gR[2] },
            { role: 'levý střelec', pose: 'gunner', x: gL[0], y: gL[1], facing: gL[2] },
            { role: 'nabíječ', pose: 'loader', x: -0.52, y: -2.55, facing: Math.PI * 0.55 },
            { role: 'velitel', pose: 'commander', x: +0.52, y: -2.55, facing: Math.PI * 0.45 },
          ],
        };
      })();

  return {
    id: `lo36-${vz36Type.toLowerCase()}`,
    engine: 'lo36',
    name: p.label,
    vz36Type, grade, isII: false, scaleDenom, mmPerM, isRegional36: true,
    opts: { mode, scaleDenom, provedeni: grade, vz36Type, grade, details, equipment, lego: !!userOpts.lego },
    dimsM: {
      wEars: p.wBody, wBody: p.wBody, wInt: +(p.wBody - 2 * p.tSide).toFixed(2),
      dTotal, dBody: p.dBody, dInt: +(-yRearIn - p.tFront).toFixed(2),
      tFront: p.tFront, tSide: p.tSide, tRear: p.tRear,
      hFloor: p.hFloor, hInt: p.hInt, hRoof: p.hRoofFront, hRoofFront: p.hRoofFront, hRoofRear: p.hRoofRear,
      hKorpus, hTotal, rRoof: p.rRoof,
      doorOuterW: 0.68, doorOuterH: 1.50, doorOuterSillZ: p.hFloor + 0.02,
    },
    dimsMm: {
      wEars: +(p.wBody * mmPerM).toFixed(1), wBody: +(p.wBody * mmPerM).toFixed(1),
      dTotal: +(dTotal * mmPerM).toFixed(1), hTotal: +(hTotal * mmPerM).toFixed(1),
    },
    coords: { halfW, yFrontOut: 0.00, yFrontIn: -p.tFront, yRearIn, yRearOut: yRearBodyOut },
    rawOuter: p.rawOuter, outerRadii: p.outerRadii, outerRing, roomPolyCCW: p.roomPolyCCW,
    embrasures, slits: p.slits || [], doors, interiorWalls: [], periscopes: [], pins, crew, annex: null, shaft: p.shaft,
    warnings: [], doorsRecommended: false,
    variant: { id: vz36Type, angleDeg: 60 },
  };
}

// Sloped/chamfered roof loft for LO 1936 regional bunkers (level bottom at zWallTop, gently sloped top toward rear)
function addSlopedChamferRoof(concreteMb, rawOuter, outerRadii, zWallTop, zTopFront, zTopRear, yRearMin, rChamf, legoOpts = null) {
  const r0 = roundPolygonCorners(rawOuter, outerRadii, 3);
  const r1 = ensureCCW(roundPolygonCorners(insetPolygonCCW(rawOuter, rChamf), outerRadii.map(r => (r <= 1e-4 ? 0 : Math.max(0.02, r - rChamf * 0.3))), 3));
  const zAt = (y) => {
    const t = Math.max(0, Math.min(1, (-y) / Math.max(0.5, -yRearMin)));
    return zTopFront + (zTopRear - zTopFront) * t;
  };
  const r1Slope = r1.map(([x, y]) => [x, y, zAt(y)]);
  const r0Flat = r0.map(([x, y]) => [x, y, zWallTop]);

  // Build side wall faces between r0Flat and r1Slope (same vertex count!)
  const n = r0Flat.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const a = concreteMb.addVertex(...r0Flat[i]), b = concreteMb.addVertex(...r0Flat[j]);
    const c = concreteMb.addVertex(...r1Slope[j]), d = concreteMb.addVertex(...r1Slope[i]);
    concreteMb.addTri(a, b, c);
    concreteMb.addTri(a, c, d);
  }

  // Top sloped cap (or flat LEGO cap when legoOpts enabled)
  if (legoOpts && legoOpts.lego && legoOpts.studPts && legoOpts.studPts.length > 0) {
    // Flatten top for LEGO compatibility when lego=true
    addLegoStudCap(concreteMb, r1, [], zTopFront, legoOpts.studPts, legoOpts.mmPerM);
  } else {
    // Planar/bilinear triangulation on r1Slope (uses same 2D earcut!)
    const capMb = new MeshBuilder(1e-5);
    capMb.addHorizontalCap(r1, [], zTopFront, true);
    for (const [a, b, c] of capMb.faces) {
      const va = capMb.verts[a], vb = capMb.verts[b], vc = capMb.verts[c];
      concreteMb.addTri(
        concreteMb.addVertex(va[0], va[1], zAt(va[1])),
        concreteMb.addVertex(vb[0], vb[1], zAt(vb[1])),
        concreteMb.addVertex(vc[0], vc[1], zAt(vc[1]))
      );
    }
  }
}

function addClosedAnnex36B(concreteMb, annex, isInterior, hKorpus) {
  if (!annex) return;
  const { x0, x1, y0, y1, wallT, wallTRight = wallT, dividerX = null, dividerT = 0.36, h, roofH, doorY, doorW, doorH, passX, passSillZ } = annex;
  const outer = ensureCCW([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
  const inner = ensureCW([[x0 + wallT, y0 + wallT], [x1 - wallTRight, y0 + wallT], [x1 - wallTRight, y1 - wallT], [x0 + wallT, y1 - wallT]]);
  const zTop = isInterior ? hKorpus : h + roofH;

  const opsOut = new Map(), opsIn = new Map();
  const pushOp = (m, seg, op) => { if (!seg) return; if (!m.has(seg.idx)) m.set(seg.idx, []); m.get(seg.idx).push(op); };

  // 1. East outer doorway (II/77/36-B)
  const sOutE = findSegmentContaining(outer, x1, doorY, 0.25);
  const sInE = findSegmentContaining(inner, x1 - wallTRight, doorY, 0.25);
  if (sOutE && sInE) {
    const zTopE = Math.min(zTop - 0.14, 0.24 + doorH);
    const opOut = { u0: sOutE.u - (doorW / 2) / sOutE.len, u1: sOutE.u + (doorW / 2) / sOutE.len, z0: 0.24, z1: zTopE };
    const opIn = { u0: sInE.u - (doorW / 2) / sInE.len, u1: sInE.u + (doorW / 2) / sInE.len, z0: 0.24, z1: zTopE };
    pushOp(opsOut, sOutE, opOut);
    pushOp(opsIn, sInE, opIn);
    const rOut = openingRingOnSegment(sOutE.a, sOutE.b, opOut.u0, opOut.u1, opOut.z0, opOut.z1);
    if (isInterior) {
      const rInRaw = openingRingOnSegment(sInE.a, sInE.b, opIn.u0, opIn.u1, opIn.z0, opIn.z1);
      concreteMb.addSteppedTunnel([rOut, [rInRaw[1], rInRaw[0], rInRaw[3], rInRaw[2]]], false);
    } else {
      const dx = sOutE.b[0] - sOutE.a[0], dy = sOutE.b[1] - sOutE.a[1];
      const dirU = [dx / sOutE.len, dy / sOutE.len], normalIn = [-dy / sOutE.len, dx / sOutE.len];
      const cXY = [sOutE.a[0] + sOutE.u * dx, sOutE.a[1] + sOutE.u * dy];
      const rIn = centeredRectRing(cXY, dirU, normalIn, 0.20, doorW, (opOut.z0 + opOut.z1) / 2, opOut.z1 - opOut.z0);
      concreteMb.addSteppedTunnel([rOut, rIn], true);
    }
  }

  // 2. North passage doorway from annex vestibule straight into bunker rear doorway (doors[0])
  if (isInterior) {
    const sOutN = findSegmentContaining(outer, passX, y1, 0.25);
    const sInN = findSegmentContaining(inner, passX, y1 - wallT, 0.25);
    if (sOutN && sInN) {
      const z0N = passSillZ, z1N = Math.min(zTop - 0.14, passSillZ + doorH);
      const opOutN = { u0: sOutN.u - (doorW / 2) / sOutN.len, u1: sOutN.u + (doorW / 2) / sOutN.len, z0: z0N, z1: z1N };
      const opInN = { u0: sInN.u - (doorW / 2) / sInN.len, u1: sInN.u + (doorW / 2) / sInN.len, z0: z0N, z1: z1N };
      pushOp(opsOut, sOutN, opOutN);
      pushOp(opsIn, sInN, opInN);
      const rOutN = openingRingOnSegment(sOutN.a, sOutN.b, opOutN.u0, opOutN.u1, opOutN.z0, opOutN.z1);
      const rInRawN = openingRingOnSegment(sInN.a, sInN.b, opInN.u0, opInN.u1, opInN.z0, opInN.z1);
      concreteMb.addSteppedTunnel([rOutN, [rInRawN[1], rInRawN[0], rInRawN[3], rInRawN[2]]], false);
    }
  }

  concreteMb.addHorizontalCap(outer, [], 0, false);
  if (isInterior) {
    concreteMb.addHorizontalCap(inner.slice().reverse(), [], 0.22, true);
    for (let i = 0; i < 4; i++) {
      concreteMb.addVerticalWallWithOpenings(outer[i], outer[(i + 1) % 4], 0, zTop, opsOut.get(i));
      concreteMb.addVerticalWallWithOpenings(inner[i], inner[(i + 1) % 4], 0.22, zTop, opsIn.get(i));
    }
    concreteMb.addHorizontalCap(outer, [inner], zTop, true);
    // Vertical masonry divider separating left ventilator room from right vestibule (with vent duct opening at y = -3.14)
    if (dividerX != null) {
      const dx0 = dividerX - dividerT / 2, dx1 = dividerX + dividerT / 2;
      const dy0 = y0 + wallT + 0.004, dy1 = y1 - wallT - 0.004;
      const zBotD = 0.222, zTopD = zTop - 0.015;
      concreteMb.addBox(dx0, dy0, zBotD, dx1, -3.26, zTopD);
      concreteMb.addBox(dx0, -3.02, zBotD, dx1, dy1, zTopD);
      concreteMb.addBox(dx0, -3.26 + 0.002, zBotD, dx1, -3.02 - 0.002, 1.04);
      concreteMb.addBox(dx0, -3.26 + 0.002, 1.24, dx1, -3.02 - 0.002, zTopD);
    }
  } else {
    for (let i = 0; i < 4; i++) concreteMb.addVerticalWallWithOpenings(outer[i], outer[(i + 1) % 4], 0, zTop, opsOut.get(i));
    concreteMb.addHorizontalCap(outer, [], zTop, true);
  }
}

function addRearShaftBrno(concreteMb, shaft, hFloor) {
  if (!shaft) return;
  const { x0, x1, y0, y1, wallT, hTop, doorX, doorW, isStairwell } = shaft;
  const gap = 0.002;
  const sillZ = hFloor + 0.02;
  const doorH = 1.50;

  if (isStairwell) {
    // Brno-D: open-rear, open-top concrete stairwell descending straight into bunker doorway
    concreteMb.addBox(x0, y0, 0, x1, y1 - gap, hFloor);
    concreteMb.addBox(x0, y0, hFloor + 0.001, x0 + wallT, y1 - gap, hTop);
    concreteMb.addBox(x1 - wallT, y0, hFloor + 0.001, x1, y1 - gap, hTop);
    const inW = (x1 - wallT) - (x0 + wallT);
    const nSteps = 4;
    const stairY0 = y0 + 0.05;
    const stairY1 = y1 - gap - 0.12;
    const stepD = (stairY1 - stairY0) / nSteps;
    for (let k = 0; k < nSteps; k++) {
      const sy0 = stairY0 + k * stepD;
      const sy1 = sy0 + stepD - 0.002;
      const sz1 = hFloor + 0.22 * (nSteps - k);
      concreteMb.addBox(x0 + wallT + 0.002, sy0, hFloor + 0.001, x1 - wallT - 0.002, sy1, sz1);
    }
    return;
  }

  // Brno B 110-135 & B 150: vertical entry well with doorway through north shaft wall into bunker
  const outer = ensureCCW([[x0, y0], [x1, y0], [x1, y1 - gap], [x0, y1 - gap]]);
  const inner = ensureCW([[x0 + wallT, y0 + wallT], [x1 - wallT, y0 + wallT], [x1 - wallT, y1 - gap - wallT], [x0 + wallT, y1 - gap - wallT]]);
  const opsOut = new Map(), opsIn = new Map();
  const sOutN = findSegmentContaining(outer, doorX, y1 - gap, 0.25);
  const sInN = findSegmentContaining(inner, doorX, y1 - gap - wallT, 0.25);
  if (sOutN && sInN) {
    const effW = Math.min(doorW, (x1 - wallT) - (x0 + wallT) - 0.04);
    const opOut = { u0: sOutN.u - (effW / 2) / sOutN.len, u1: sOutN.u + (effW / 2) / sOutN.len, z0: sillZ, z1: Math.min(hTop - 0.12, sillZ + doorH) };
    const opIn = { u0: sInN.u - (effW / 2) / sInN.len, u1: sInN.u + (effW / 2) / sInN.len, z0: sillZ, z1: Math.min(hTop - 0.12, sillZ + doorH) };
    opsOut.set(sOutN.idx, [opOut]);
    opsIn.set(sInN.idx, [opIn]);
    const rOut = openingRingOnSegment(sOutN.a, sOutN.b, opOut.u0, opOut.u1, opOut.z0, opOut.z1);
    const rInRaw = openingRingOnSegment(sInN.a, sInN.b, opIn.u0, opIn.u1, opIn.z0, opIn.z1);
    concreteMb.addSteppedTunnel([rOut, [rInRaw[1], rInRaw[0], rInRaw[3], rInRaw[2]]], false);
  }
  concreteMb.addHorizontalCap(outer, [], 0, false);
  concreteMb.addHorizontalCap(inner.slice().reverse(), [], hFloor, true);
  for (let i = 0; i < 4; i++) {
    concreteMb.addVerticalWallWithOpenings(outer[i], outer[(i + 1) % 4], 0, hTop, opsOut.get(i));
    concreteMb.addVerticalWallWithOpenings(inner[i], inner[(i + 1) % 4], hFloor, hTop, opsIn.get(i));
  }
  concreteMb.addHorizontalCap(outer, [inner], hTop, true);
}

/**
 * Mříž ventilačního okénka: vodorovné kovové pásy zapuštěné za tvář otvoru
 * (plán Vildy 25.12.2026 — "mřížkou kryté"; archiv VÚA II/71/36-C1 [VUA]).
 * Pásy zakotví >25 mm do bočních klenáků otvoru; při malých měřítcích (< 2 pásy) se nekreslí.
 */
function addVentGrilleBars(metalMb, cXY, dirU, normalIn, openW, zBot, zTop, mmPerM, depthM = 0.025, lego = false) {
  if (lego || mmPerM < 20) return;
  const barT = Math.max(0.016, 0.9 / mmPerM); // tloušťka pásu (z); ~0.9 mm tisk
  const gap = Math.max(barT * 1.4, 0.035);
  const z1 = zTop - 0.015, z0 = zBot + 0.015;
  const span = z1 - z0;
  if (span < barT * 3) return;
  const nBars = Math.max(0, Math.floor((span + gap) / (barT + gap)));
  if (nBars < 2) return;
  const step = (span - barT) / (nBars - 1);
  const embed = Math.min(0.030, openW * 0.12);
  const len = openW + 2 * embed;
  const cx = cXY[0] + normalIn[0] * depthM, cy = cXY[1] + normalIn[1] * depthM;
  const ang = Math.atan2(dirU[1], dirU[0]);
  for (let i = 0; i < nBars; i++) {
    const z = z0 + i * step;
    metalMb.addRotatedBox(cx, cy, len, Math.max(0.026, 0.6 / mmPerM), ang, z, z + barT);
  }
}

export function buildLO36RegionalModel(spec) {
  const { mmPerM } = spec;
  const { hFloor, hKorpus, hTotal, rRoof, hRoofFront, hRoofRear } = spec.dimsM;
  const { yRearOut } = spec.coords;
  const { details, equipment } = spec.opts;
  const outer = ensureCCW(spec.outerRing);
  const parts = {};
  const stampLabel = `LO 36 — ${spec.vz36Type}`;
  const cuts = periscopeCutouts(spec.periscopes, mmPerM, details.periscopes);
  const isSloped = !spec.opts.lego && Math.abs(hRoofFront - hRoofRear) > 0.01;
  const zTopFront = hKorpus + hRoofFront;
  const zTopRear = hKorpus + (isSloped ? hRoofRear : hRoofFront);

  if (spec.opts.mode === 'exterior') {
    const concrete = new MeshBuilder(1e-5);
    const metal = new MeshBuilder(1e-5);
    const zWallTop = hTotal - rRoof;
    const ops = new Map();
    const pushOp = (seg, op) => { if (!seg) return; if (!ops.has(seg.idx)) ops.set(seg.idx, []); ops.get(seg.idx).push(op); };

    for (const em of spec.embrasures) {
      const seg = findSegmentContaining(outer, em.outXY[0], em.outXY[1], 0.14);
      if (!seg) continue;
      const effW = Math.min(em.concreteOuterW, seg.len - 0.08);
      const du = (effW / 2) / seg.len;
      const op = { u0: seg.u - du, u1: seg.u + du, z0: em.z - em.concreteOuterH / 2, z1: em.z + em.concreteOuterH / 2 };
      pushOp(seg, op);
      const r0 = openingRingOnSegment(seg.a, seg.b, op.u0, op.u1, op.z0, op.z1);
      const dx = seg.b[0] - seg.a[0], dy = seg.b[1] - seg.a[1];
      const dirU = [dx / seg.len, dy / seg.len], normalIn = [-dy / seg.len, dx / seg.len];
      const cXY = [seg.a[0] + seg.u * dx, seg.a[1] + seg.u * dy];
      const r1 = centeredRectRing(cXY, dirU, normalIn, em.wallT * 0.82, effW - 0.02, em.z, em.concreteOuterH - 0.02);
      concrete.addSteppedTunnel([r0, r1], true);
      const steps = details.embrasureSteps ? em.steps : [em.steps[0], em.steps[em.steps.length - 1]];
      addSteppedEmbrasureInsert(concrete, cXY, dirU, normalIn, em.z, em.wallT, steps, effW - 0.01, em.concreteOuterH - 0.01, true);
    }

    for (const sl of spec.slits || []) {
      const seg = findSegmentContaining(outer, sl.outXY[0], sl.outXY[1], 0.14);
      if (!seg) continue;
      const slitW = sl.wOut ?? 0.34, slitH = 0.16, slitZ = hFloor + 1.25;
      const du = (slitW / 2) / seg.len;
      const op = { u0: seg.u - du, u1: seg.u + du, z0: slitZ - slitH / 2, z1: slitZ + slitH / 2 };
      pushOp(seg, op);
      const r0 = openingRingOnSegment(seg.a, seg.b, op.u0, op.u1, op.z0, op.z1);
      const dx = seg.b[0] - seg.a[0], dy = seg.b[1] - seg.a[1];
      const dirU = [dx / seg.len, dy / seg.len], normalIn = [-dy / seg.len, dx / seg.len];
      const cXY = [seg.a[0] + seg.u * dx, seg.a[1] + seg.u * dy];
      const r1 = centeredRectRing(cXY, dirU, normalIn, sl.wallT * 0.78, Math.max(0.08, slitW - 0.03), slitZ, slitH - 0.02);
      concrete.addSteppedTunnel([r0, r1], true);
    }

    const extDoorOps = Array.isArray(spec.doors) ? spec.doors : (spec.doorOpenings || []);
    for (const d of extDoorOps) {
      const seg = findSegmentContaining(outer, d.outXY[0], d.outXY[1], 0.14);
      if (!seg) continue;
      const du = (d.w / 2) / seg.len;
      const op = { u0: d.outXY[0] === 0 && d.outXY[1] === -2.66 ? 0 : seg.u - du, u1: seg.u + du, z0: d.sillZ, z1: d.sillZ + d.h };
      if (spec.annex) continue; // 36-B exterior doorway is on the annex east wall
      pushOp(seg, op);
      const r0 = openingRingOnSegment(seg.a, seg.b, op.u0, op.u1, op.z0, op.z1);
      const dx = seg.b[0] - seg.a[0], dy = seg.b[1] - seg.a[1];
      const dirU = [dx / seg.len, dy / seg.len], normalIn = [-dy / seg.len, dx / seg.len];
      const cXY = [seg.a[0] + seg.u * dx, seg.a[1] + seg.u * dy];
      const r1 = centeredRectRing(cXY, dirU, normalIn, d.wallT * 0.78, d.w, (op.z0 + op.z1) / 2, d.h);
      concrete.addSteppedTunnel([r0, r1], true);
    }

    // Ventilační okénka s mřížkou (2× odvod zplodin) — plán Vildy 25.12.2026
    for (const vt of spec.wallVents || []) {
      const seg = findSegmentContaining(outer, vt.outXY[0], vt.outXY[1], 0.15);
      if (!seg) continue;
      const du = (vt.w / 2) / seg.len;
      const op = { u0: seg.u - du, u1: seg.u + du, z0: vt.z - vt.h / 2, z1: vt.z + vt.h / 2 };
      pushOp(seg, op);
      const r0 = openingRingOnSegment(seg.a, seg.b, op.u0, op.u1, op.z0, op.z1);
      const dx = seg.b[0] - seg.a[0], dy = seg.b[1] - seg.a[1];
      const dirU = [dx / seg.len, dy / seg.len], normalIn = [-dy / seg.len, dx / seg.len];
      const cXY = [seg.a[0] + seg.u * dx, seg.a[1] + seg.u * dy];
      const depth = Math.hypot(vt.inXY[0] - vt.outXY[0], vt.inXY[1] - vt.outXY[1]) * 0.82;
      const r1 = centeredRectRing(cXY, dirU, normalIn, depth, vt.w - 0.03, vt.z, vt.h - 0.03);
      concrete.addSteppedTunnel([r0, r1], true);
      addVentGrilleBars(metal, cXY, dirU, normalIn, vt.w, op.z0, op.z1, mmPerM, depth + 0.02, spec.opts.lego);
    }

    const roofLegoPts = spec.opts.lego ? computeRoofLegoStuds(spec.rawOuter, spec.outerRadii, rRoof, 0.06, 3, mmPerM, cuts) : [];
    const roofLegoOpts = spec.opts.lego ? { lego: true, mmPerM, studPts: roofLegoPts } : null;
    addGenericBottomStamp(concrete, outer, stampLabel, mmPerM, { centerX: 0, centerY: yRearOut * 0.50, maxWidthM: spec.dimsM.wBody * 0.60, maxHeightM: 0.90 });
    for (let i = 0; i < outer.length; i++) addWallWithMultiOpenings(concrete, outer[i], outer[(i + 1) % outer.length], 0, zWallTop, ops.get(i));
    addSlopedChamferRoof(concrete, spec.rawOuter, spec.outerRadii, zWallTop, zTopFront, zTopRear, spec.coords.yRearBodyOut || yRearOut, rRoof, roofLegoOpts);
    if (spec.annex) addClosedAnnex36B(concrete, spec.annex, false, hKorpus);
    if (spec.shaft) addRearShaftBrno(concrete, spec.shaft, hFloor);
    if (details.periscopes && spec.periscopes.length) addPeriscopesGeneric(metal, spec.periscopes, hTotal, details.grassMound, roofLegoOpts);

    const printable = mergeAll([concrete, metal]);
    const subs = [{ key: 'concrete', color: MATERIAL_COLORS.concrete, positionsMm: concrete.toPositionArray(mmPerM) }];
    if (metal.faces.length) subs.push({ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: metal.toPositionArray(mmPerM) });
    parts.exterior = { label: 'Exteriér (1 díl)', mesh: printable, qa: printable.verifyManifold(), submeshes: subs };

    if (details.grassMound) {
      const grass = new MeshBuilder(1e-5);
      addRoofGrassCap(grass, spec.rawOuter, spec.outerRadii, hTotal, rRoof, 0.06, 0.14, 3, cuts, roofLegoOpts);
      parts.grass = { label: 'Terénní zához (tráva)', mesh: grass, qa: grass.verifyManifold(), submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: grass.toPositionArray(mmPerM) }] };
    }
  } else {
    const korpC = new MeshBuilder(1e-5);
    const korpM = new MeshBuilder(1e-5);
    const holeRoom = ensureCW(spec.roomPolyCCW);
    const outerOps = new Map(), roomOps = new Map();
    const pushOp = (m, seg, op) => { if (!seg) return; if (!m.has(seg.idx)) m.set(seg.idx, []); m.get(seg.idx).push(op); };

    for (const em of spec.embrasures) {
      const sOut = findSegmentContaining(outer, em.outXY[0], em.outXY[1], 0.14);
      const sIn = findSegmentContaining(holeRoom, em.inXY[0], em.inXY[1], 0.14);
      if (!sOut || !sIn) continue;
      const effOuterW = Math.min(em.concreteOuterW, sOut.len - 0.08);
      const effInnerW = Math.min(em.innerW, sIn.len - 0.08);
      const opOut = { u0: sOut.u - (effOuterW / 2) / sOut.len, u1: sOut.u + (effOuterW / 2) / sOut.len, z0: em.z - em.concreteOuterH / 2, z1: em.z + em.concreteOuterH / 2 };
      const opIn = { u0: sIn.u - (effInnerW / 2) / sIn.len, u1: sIn.u + (effInnerW / 2) / sIn.len, z0: em.z - em.innerH / 2, z1: em.z + em.innerH / 2 };
      pushOp(outerOps, sOut, opOut); pushOp(roomOps, sIn, opIn);
      const rOut = openingRingOnSegment(sOut.a, sOut.b, opOut.u0, opOut.u1, opOut.z0, opOut.z1);
      const rInRaw = openingRingOnSegment(sIn.a, sIn.b, opIn.u0, opIn.u1, opIn.z0, opIn.z1);
      korpC.addSteppedTunnel([rOut, [rInRaw[1], rInRaw[0], rInRaw[3], rInRaw[2]]], false);
      const dx = sOut.b[0] - sOut.a[0], dy = sOut.b[1] - sOut.a[1];
      const dirU = [dx / sOut.len, dy / sOut.len], normalIn = [-dy / sOut.len, dx / sOut.len];
      const cXY = [sOut.a[0] + sOut.u * dx, sOut.a[1] + sOut.u * dy];
      const steps = details.embrasureSteps ? em.steps : [em.steps[0], em.steps[em.steps.length - 1]];
      addSteppedEmbrasureInsert(korpC, cXY, dirU, normalIn, em.z, em.wallT, steps, effOuterW - 0.01, em.concreteOuterH - 0.01, false);
    }

    for (const sl of spec.slits || []) {
      const sOut = findSegmentContaining(outer, sl.outXY[0], sl.outXY[1], 0.14);
      const sIn = findSegmentContaining(holeRoom, sl.inXY[0], sl.inXY[1], 0.14);
      if (!sOut || !sIn) continue;
      const slitWOut = sl.wOut ?? 0.34, slitWIn = sl.wIn ?? 0.20, slitH = 0.16, slitZ = hFloor + 1.25;
      const opOut = { u0: sOut.u - (slitWOut / 2) / sOut.len, u1: sOut.u + (slitWOut / 2) / sOut.len, z0: slitZ - slitH / 2, z1: slitZ + slitH / 2 };
      const opIn = { u0: sIn.u - (slitWIn / 2) / sIn.len, u1: sIn.u + (slitWIn / 2) / sIn.len, z0: slitZ - slitH / 2, z1: slitZ + slitH / 2 };
      pushOp(outerOps, sOut, opOut); pushOp(roomOps, sIn, opIn);
      const rOut = openingRingOnSegment(sOut.a, sOut.b, opOut.u0, opOut.u1, opOut.z0, opOut.z1);
      const rInRaw = openingRingOnSegment(sIn.a, sIn.b, opIn.u0, opIn.u1, opIn.z0, opIn.z1);
      korpC.addSteppedTunnel([rOut, [rInRaw[1], rInRaw[0], rInRaw[3], rInRaw[2]]], false);
    }

    const intDoorOps = Array.isArray(spec.doors) ? spec.doors : (spec.doorOpenings || []);
    for (const d of intDoorOps) {
      const dOut = findSegmentContaining(outer, d.outXY[0], d.outXY[1], 0.14);
      const dIn = findSegmentContaining(holeRoom, d.inXY[0], d.inXY[1], 0.14);
      if (!dOut || !dIn) continue;
      const opOut = { u0: dOut.u - (d.w / 2) / dOut.len, u1: dOut.u + (d.w / 2) / dOut.len, z0: d.sillZ, z1: d.sillZ + d.h };
      const opIn = { u0: dIn.u - (d.w / 2) / dIn.len, u1: dIn.u + (d.w / 2) / dIn.len, z0: d.sillZ, z1: d.sillZ + d.h };
      pushOp(outerOps, dOut, opOut); pushOp(roomOps, dIn, opIn);
      const rOut = openingRingOnSegment(dOut.a, dOut.b, opOut.u0, opOut.u1, opOut.z0, opOut.z1);
      const rInRaw = openingRingOnSegment(dIn.a, dIn.b, opIn.u0, opIn.u1, opIn.z0, opIn.z1);
      korpC.addSteppedTunnel([rOut, [rInRaw[1], rInRaw[0], rInRaw[3], rInRaw[2]]], false);
    }

    // Ventilační okénka s mřížkou (2× odvod zplodin) — plán Vildy 25.12.2026
    for (const vt of spec.wallVents || []) {
      const sOut = findSegmentContaining(outer, vt.outXY[0], vt.outXY[1], 0.15);
      const sIn = findSegmentContaining(holeRoom, vt.inXY[0], vt.inXY[1], 0.15);
      if (!sOut || !sIn) continue;
      const opOut = { u0: sOut.u - (vt.w / 2) / sOut.len, u1: sOut.u + (vt.w / 2) / sOut.len, z0: vt.z - vt.h / 2, z1: vt.z + vt.h / 2 };
      const opIn = { u0: sIn.u - (vt.w / 2) / sIn.len, u1: sIn.u + (vt.w / 2) / sIn.len, z0: vt.z - vt.h / 2, z1: vt.z + vt.h / 2 };
      pushOp(outerOps, sOut, opOut); pushOp(roomOps, sIn, opIn);
      const rOut = openingRingOnSegment(sOut.a, sOut.b, opOut.u0, opOut.u1, opOut.z0, opOut.z1);
      const rInRaw = openingRingOnSegment(sIn.a, sIn.b, opIn.u0, opIn.u1, opIn.z0, opIn.z1);
      korpC.addSteppedTunnel([rOut, [rInRaw[1], rInRaw[0], rInRaw[3], rInRaw[2]]], false);
      const dx = sOut.b[0] - sOut.a[0], dy = sOut.b[1] - sOut.a[1];
      const dirU = [dx / sOut.len, dy / sOut.len], normalIn = [-dy / sOut.len, dx / sOut.len];
      const cXY = [sOut.a[0] + sOut.u * dx, sOut.a[1] + sOut.u * dy];
      addVentGrilleBars(korpM, cXY, dirU, normalIn, vt.w, opOut.z0, opOut.z1, mmPerM, 0.025, spec.opts.lego);
    }

    // Nasák: mřížové pásy u vestibulové tváře příčky (wall y = -2.43, tvář -2.57); pás v rovině stěny
    if (spec.intakeVent) {
      const iv = spec.intakeVent; // { s, w, h, sillZ } v metrech od paty partirovací stěny
      const part = (spec.interiorWalls || []).find(w => w.kind === 'partition') ||
        { x0: -0.59, y0: -2.43, x1: +0.16, y1: -2.43 };
      const pLen = Math.hypot(part.x1 - part.x0, part.y1 - part.y0) || 0.75;
      const x0p = part.x0;
      const sx0 = x0p + (iv.s - iv.w / 2), sx1 = x0p + (iv.s + iv.w / 2);
      const zB = iv.sillZ + hFloor, zT = zB + iv.h;
      const yFace = part.y1 - part.t / 2 + 0.008; // vestibulová tvář příčky (C1: −2.57, C2: −2.80)
      const barT = Math.max(0.016, 0.9 / mmPerM);
      if (!spec.opts.lego && mmPerM >= 20 && zT - zB > barT * 3) {
        const gap = Math.max(barT * 1.4, 0.035);
        const z1b = zT - 0.015, z0b = zB + 0.015;
        const nBars = Math.max(0, Math.floor(((z1b - z0b) + gap) / (barT + gap)));
        if (nBars >= 2) {
          const step = ((z1b - z0b) - barT) / (nBars - 1);
          const embed = Math.min(0.030, iv.w * 0.12);
          const len = (sx1 - sx0) + 2 * embed;
          const cx = (sx0 + sx1) / 2;
          for (let i = 0; i < nBars; i++) {
            const z = z0b + i * step;
            korpM.addRotatedBox(cx, yFace, len, Math.max(0.026, 0.6 / mmPerM), 0, z, z + barT);
          }
        }
      }
    }

    addGenericBottomStamp(korpC, outer, stampLabel, mmPerM, { centerX: 0, centerY: yRearOut * 0.50, maxWidthM: spec.dimsM.wBody * 0.60, maxHeightM: 0.90 });
    addLegoFloorTop(korpC, ensureCCW(spec.roomPolyCCW), [], hFloor, spec.opts.lego, mmPerM);
    const rimLegoPts = addKorpusTopRimWithJoints(korpC, outer, [holeRoom], hKorpus, hRoofFront, spec);
    for (let i = 0; i < outer.length; i++) addWallWithMultiOpenings(korpC, outer[i], outer[(i + 1) % outer.length], 0, hKorpus, outerOps.get(i));
    for (let i = 0; i < holeRoom.length; i++) addWallWithMultiOpenings(korpC, holeRoom[i], holeRoom[(i + 1) % holeRoom.length], hFloor, hKorpus, roomOps.get(i));
    for (const w of spec.interiorWalls || []) addInteriorWallWithDoors(korpC, korpM, w, hFloor, hKorpus - 0.004, mmPerM);
    if (spec.annex) addClosedAnnex36B(korpC, spec.annex, true, hKorpus);
    if (spec.shaft) addRearShaftBrno(korpC, spec.shaft, hFloor);

    const eqMetal = new MeshBuilder(1e-5), eqWood = new MeshBuilder(1e-5), eqCrew = new MeshBuilder(1e-5);
    if (equipment.tables) {
      for (const em of spec.embrasures) addGunTableAndMG(eqMetal, eqWood, em.inXY, em.fireDir, hFloor, mmPerM, false, em.z);
    }
    if (equipment.crates) {
      const [cx0, cy0, cx1, cy1] = spec.cratePos || [-0.35, spec.coords.yRearIn + 0.14, +0.05, spec.coords.yRearIn + 0.42];
      eqWood.addBox(cx0, cy0, hFloor - 0.005, cx1, cy1, hFloor + 0.30);
    }
    if (spec.annex && spec.annex.dividerX != null && equipment.crates) {
      // Hand-cranked LO vz. 37 pressure blower (O.V.) + feed duct in left ventilator chamber of 36-B annex
      const bx = -1.16, by = -3.32;
      eqMetal.addBox(bx - 0.18, by - 0.14, 0.96, bx + 0.14, by + 0.14, 1.32);
      eqMetal.addCylinder(bx + 0.14, by + 0.06, 0.05, 1.12, 1.16, 10);
      eqMetal.addBox(bx - 0.24, by - 0.03, 1.11, bx - 0.16, by + 0.03, 1.17);
      eqMetal.addBox(bx - 0.28, by - 0.20, 1.10, bx - 0.22, by + 0.01, 1.16);
    }
    if (equipment.crew) for (const p of spec.crew.positions) addSoldier1938(eqCrew, p.x, p.y, p.facing, hFloor, p.pose);

    if (details.doorsGrille && spec.doorsRecommended && spec.doors?.r238Pivot) {
      addRobustDoorHingeMount(korpC, spec.doors.r238Pivot, spec.doors.metrics, spec.doors.r238Pivot.floorZ ?? hFloor, hKorpus);
      addRobustDoorHingeMount(korpC, spec.doors.r239Pivot, spec.doors.metrics, spec.doors.r239Pivot.floorZ ?? hFloor, hKorpus);
    }
    let doorsObj = null;
    if (details.doorsGrille && spec.doorsRecommended && spec.doors?.r238Pivot) {
      doorsObj = buildGenericArticulatedDoors(spec);
    }

    const roofLegoPts = spec.opts.lego ? computeRoofLegoStuds(spec.rawOuter, spec.outerRadii, rRoof, 0.06, 3, mmPerM, cuts) : [];
    const roofLegoOpts = spec.opts.lego ? { lego: true, mmPerM, studPts: roofLegoPts } : null;
    const roofC = new MeshBuilder(1e-5);
    const roofM = new MeshBuilder(1e-5);
    const zFil = hTotal - rRoof;
    for (let i = 0; i < outer.length; i++) roofC.addVerticalWall(outer[i], outer[(i + 1) % outer.length], hKorpus, zFil);
    addSlopedChamferRoof(roofC, spec.rawOuter, spec.outerRadii, zFil, zTopFront, zTopRear, spec.coords.yRearBodyOut || yRearOut, rRoof, roofLegoOpts);
    addRoofBottomWithJoints(roofC, outer, hKorpus, hRoofFront, spec, rimLegoPts, spec.pins);
    if (details.periscopes && spec.periscopes.length) addPeriscopesGeneric(roofM, spec.periscopes, hTotal, details.grassMound, roofLegoOpts);

    let roofGrass = null;
    if (details.grassMound) {
      roofGrass = new MeshBuilder(1e-5);
      addRoofGrassCap(roofGrass, spec.rawOuter, spec.outerRadii, hTotal, rRoof, 0.06, 0.14, 3, cuts, roofLegoOpts);
    }

    const periRes = spec.opts.lego ? null : buildInteriorPeriscopesForBunker(spec, {
      hRoofSafe: Math.max(0.18, hRoofFront),
      roomCentroidXY: [0, (spec.coords.yFrontIn + spec.coords.yRearIn) * 0.5],
    });
    const korpPure = mergeAll([korpC, korpM]);
    const equipOnly = mergeAll([eqMetal, eqWood, eqCrew, periRes && periRes.allMb]);
    const korpusFull = mergeAll([korpC, korpM, eqMetal, eqWood, eqCrew, periRes && periRes.heldMb]);
    const roofFull = mergeAll([roofC, roofM]);

    const korpSubs = [{ key: 'concrete', color: MATERIAL_COLORS.concrete, positionsMm: korpC.toPositionArray(mmPerM) }];
    if (korpM.faces.length) korpSubs.push({ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: korpM.toPositionArray(mmPerM) });
    parts.korpus = {
      label: 'Korpus (interiér)', mesh: korpPure, combinedMesh: korpusFull,
      qa: korpPure.verifyManifold(), combinedQa: korpusFull.verifyManifold(), submeshes: korpSubs,
    };

    const eqSubs = [];
    if (eqWood.faces.length) eqSubs.push({ key: 'woodFurniture', color: MATERIAL_COLORS.woodFurniture, positionsMm: eqWood.toPositionArray(mmPerM) });
    if (eqMetal.faces.length) eqSubs.push({ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: eqMetal.toPositionArray(mmPerM) });
    if (periRes) eqSubs.push(periRes.submesh);
    if (eqCrew.faces.length) eqSubs.push(makeCrewSubmesh(eqCrew, mmPerM, MATERIAL_COLORS.crew));
    if (eqSubs.length) parts.equipment = { label: 'Vnitřní vybavení', mesh: equipOnly, qa: equipOnly.verifyManifold(), submeshes: eqSubs };
    if (periRes) parts.interiorPeriscopes = periRes.part;

    const roofSubs = [{ key: 'concreteRoof', color: MATERIAL_COLORS.concreteRoof, positionsMm: roofC.toPositionArray(mmPerM) }];
    if (roofM.faces.length) roofSubs.push({ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: roofM.toPositionArray(mmPerM) });
    if (roofGrass) roofSubs.push({ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: roofGrass.toPositionArray(mmPerM) });
    parts.strecha = { label: 'Střecha (oddělávací)', mesh: roofFull, qa: roofFull.verifyManifold(), submeshes: roofSubs };
    if (roofGrass) parts.grass = { label: 'Trávník na stropnici', mesh: roofGrass, qa: roofGrass.verifyManifold(), attachedToRoof: true, submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: roofGrass.toPositionArray(mmPerM) }] };
    if (doorsObj) {
      parts.doorsGrille = {
        label: 'Funkční mříž R238 + dveře R239 (vkládací čepy)',
        mesh: doorsObj.printPlate, assembledMesh: doorsObj.assembled,
        qa: doorsObj.printPlate.verifyManifold(), assembledQa: doorsObj.assembled.verifyManifold(),
        submeshes: [{ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: doorsObj.assembled.toPositionArray(mmPerM) }],
      };
    }
  }
  return { spec, parts };
}

export function renderLO36RegionalPlanSVG(spec) {
  const W = 760, H = 470, s = 56, cx = W / 2 - 15, cyFront = 118;
  const map = (x, y) => [cx + x * s, cyFront - y * s];
  const { wBody, dTotal, tFront, tRear } = spec.dimsM;
  const { halfW, yRearOut } = spec.coords;
  const el = [
    `<rect width="${W}" height="${H}" fill="#12161c"/>`,
    `<rect width="${W}" height="${H}" fill="url(#grid-plan)"/>`,
    `<text x="18" y="24" fill="#e8e6e3" font-size="13" font-weight="600" font-family="Inter, sans-serif">PŮDORYS — ${spec.name}</text>`,
    `<text x="18" y="40" fill="#8f9aa8" font-size="10" font-family="JetBrains Mono, monospace">Měřítko 1:${spec.scaleDenom} · ${spec.embrasures.length}× schodková střílna · Rozměry ${fmtM(wBody)} × ${fmtM(dTotal)} m</text>`,
    `<path d="${ptsToPath(spec.outerRing, map)} ${ptsToPath(spec.roomPolyCCW, map)}" fill="url(#hatch-plan)" fill-rule="evenodd" stroke="#d9a441" stroke-width="1.8"/>`,
    `<path d="${ptsToPath(spec.roomPolyCCW, map)}" fill="#171c24" fill-opacity="0.78" stroke="#8a95a5" stroke-width="1.1"/>`,
  ];
  for (const w of spec.interiorWalls || []) {
    const dx = w.x1 - w.x0, dy = w.y1 - w.y0, len = Math.hypot(dx, dy) || 1;
    const ux = dx / len, uy = dy / len;
    const nx = -uy * (w.t / 2), ny = ux * (w.t / 2);
    const d0 = w.doors && w.doors[0];
    if (d0) {
      const sA = Math.max(0, d0.s - d0.w / 2), sB = Math.min(len, d0.s + d0.w / 2);
      if (sA > 0.02) el.push(`<path d="${ptsToPath([[w.x0 - nx, w.y0 - ny], [w.x0 + ux * sA - nx, w.y0 + uy * sA - ny], [w.x0 + ux * sA + nx, w.y0 + uy * sA + ny], [w.x0 - nx, w.y0 - ny]], map)}" fill="url(#hatch-plan)" stroke="#d9a441" stroke-width="1.1"/>`);
      if (len - sB > 0.02) el.push(`<path d="${ptsToPath([[w.x0 + ux * sB - nx, w.y0 + uy * sB - ny], [w.x1 - nx, w.y1 - ny], [w.x1 + nx, w.y1 + ny], [w.x0 + ux * sB + nx, w.y0 + uy * sB + ny]], map)}" fill="url(#hatch-plan)" stroke="#d9a441" stroke-width="1.1"/>`);
    } else {
      el.push(`<path d="${ptsToPath([[w.x0 - nx, w.y0 - ny], [w.x1 - nx, w.y1 - ny], [w.x1 + nx, w.y1 + ny], [w.x0 + nx, w.y0 + ny]], map)}" fill="url(#hatch-plan)" stroke="#d9a441" stroke-width="1.1"/>`);
    }
  }
  const svgDoorOps = Array.isArray(spec.doors) ? spec.doors : (spec.doorOpenings || []);
  for (const d of svgDoorOps) {
    const dx = d.inXY[0] - d.outXY[0], dy = d.inXY[1] - d.outXY[1], L = Math.hypot(dx, dy) || 1;
    const tx = (-dy / L) * (d.w / 2), ty = (dx / L) * (d.w / 2);
    el.push(`<path d="${ptsToPath([[d.outXY[0] - tx, d.outXY[1] - ty], [d.outXY[0] + tx, d.outXY[1] + ty], [d.inXY[0] + tx, d.inXY[1] + ty], [d.inXY[0] - tx, d.inXY[1] - ty]], map)}" fill="#12161c" stroke="#8a95a5" stroke-width="0.9"/>`);
  }
  if (spec.doors && spec.doors.r238Pivot) {
    const drawDoorSwing = (p, leafLen, isGrille) => {
      const [hx, hy] = map(p.x, p.y);
      const aClosed = p.closedAngle, aOpen = p.closedAngle + (p.swingSign || 1) * (Math.PI / 2);
      const rPx = leafLen * s;
      const cx1 = hx + rPx * Math.cos(aClosed), cy1 = hy - rPx * Math.sin(aClosed);
      const ox1 = hx + rPx * Math.cos(aOpen),   oy1 = hy - rPx * Math.sin(aOpen);
      const sweep = (p.swingSign || 1) > 0 ? 0 : 1;
      el.push(`<line x1="${hx.toFixed(1)}" y1="${hy.toFixed(1)}" x2="${cx1.toFixed(1)}" y2="${cy1.toFixed(1)}" stroke="${isGrille ? '#6b9ac4' : '#e8e6e3'}" stroke-width="1.5" ${isGrille ? 'stroke-dasharray="2,2"' : ''}/>`);
      el.push(`<line x1="${hx.toFixed(1)}" y1="${hy.toFixed(1)}" x2="${ox1.toFixed(1)}" y2="${oy1.toFixed(1)}" stroke="#e8e6e3" stroke-width="1.0"/>`);
      el.push(`<path d="M ${cx1.toFixed(1)},${cy1.toFixed(1)} A ${rPx.toFixed(1)},${rPx.toFixed(1)} 0 0,${sweep} ${ox1.toFixed(1)},${oy1.toFixed(1)}" fill="none" stroke="#8f9aa8" stroke-width="0.85" stroke-dasharray="3,2"/>`);
    };
    drawDoorSwing(spec.doors.r238Pivot, spec.dimsM.doorOuterW - 0.04, true);
    drawDoorSwing(spec.doors.r239Pivot, spec.dimsM.doorInnerW - 0.04, false);
  }
  if (spec.annex) {
    const a = spec.annex;
    const [ax0, ay0] = map(a.x0, a.y1), [ax1, ay1] = map(a.x1, a.y0);
    el.push(`<rect x="${ax0.toFixed(1)}" y="${ay0.toFixed(1)}" width="${(ax1 - ax0).toFixed(1)}" height="${(ay1 - ay0).toFixed(1)}" fill="rgba(165,112,72,0.18)" stroke="#c9964c" stroke-width="1.3"/>`);
  }
  if (spec.shaft) {
    const sh = spec.shaft;
    const [sx0, sy0] = map(sh.x0, sh.y1), [sx1, sy1] = map(sh.x1, sh.y0);
    el.push(`<rect x="${sx0.toFixed(1)}" y="${sy0.toFixed(1)}" width="${(sx1 - sx0).toFixed(1)}" height="${(sy1 - sy0).toFixed(1)}" fill="rgba(107,154,196,0.16)" stroke="#6b9ac4" stroke-width="1.3"/>`);
  }
  for (const em of spec.embrasures) {
    const [tx, ty] = map(em.outXY[0], em.outXY[1]);
    const cL = 1.25 * s, ang = Math.atan2(em.fireDir[1], em.fireDir[0]);
    const x1 = tx + cL * Math.cos(ang - Math.PI / 6), y1 = ty - cL * Math.sin(ang - Math.PI / 6);
    const x2 = tx + cL * Math.cos(ang + Math.PI / 6), y2 = ty - cL * Math.sin(ang + Math.PI / 6);
    el.push(`<path d="M ${tx.toFixed(1)},${ty.toFixed(1)} L ${x1.toFixed(1)},${y1.toFixed(1)} A ${cL.toFixed(1)},${cL.toFixed(1)} 0 0,0 ${x2.toFixed(1)},${y2.toFixed(1)} Z" fill="rgba(107,154,196,0.10)" stroke="#6b9ac4" stroke-width="0.95" stroke-dasharray="4,3"/>`);
  }
  for (const sl of spec.slits || []) {
    const [tx, ty] = map(sl.outXY[0], sl.outXY[1]);
    const ang = Math.atan2(sl.fireDir[1], sl.fireDir[0]);
    el.push(`<line x1="${tx.toFixed(1)}" y1="${ty.toFixed(1)}" x2="${(tx + 0.9 * s * Math.cos(ang)).toFixed(1)}" y2="${(ty - 0.9 * s * Math.sin(ang)).toFixed(1)}" stroke="#8ea3b5" stroke-width="1" stroke-dasharray="3,2"/>`);
  }
  // Vchodové + ventilační detaily (plán Vildy 25.12.2026): průzor obrany vchodu, nasák, 2× odvod zplodin, periskop
  const detailMarks = [];
  for (const w of spec.interiorWalls || []) {
    const dxw = w.x1 - w.x0, dyw = w.y1 - w.y0, lw = Math.hypot(dxw, dyw) || 1;
    const uxw = dxw / lw, uyw = dyw / lw;
    for (const d of (w.doors || []).filter(dd => dd.loophole || dd.armored !== true)) {
      const mx = w.x0 + uxw * d.s, my = w.y0 + uyw * d.s;
      const label = d.loophole ? 'průzor' : 'nasák';
      detailMarks.push({ x: mx, y: my, w: d.w, hh: d.h, label });
    }
  }
  for (const vt of spec.wallVents || []) {
    detailMarks.push({ x: vt.outXY[0], y: vt.outXY[1], w: vt.w, hh: vt.h, label: 'odvod', along: 0 });
  }
  for (const mk of detailMarks) {
    const [mx, my] = map(mk.x, mk.y);
    const px = mk.w * s, pz = mk.hh * s;
    el.push(`<rect x="${(mx - px / 2).toFixed(1)}" y="${(my - pz / 2).toFixed(1)}" width="${px.toFixed(1)}" height="${pz.toFixed(1)}" fill="none" stroke="#7fc47f" stroke-width="1.2" stroke-dasharray="3,2"/>`);
  }
  for (const pc of spec.periscopes || []) {
    const [pxc, pyc] = map(pc.x, pc.y);
    const pr = Math.max(5, pc.r * s * 1.8);
    el.push(`<circle cx="${pxc.toFixed(1)}" cy="${pyc.toFixed(1)}" r="${pr.toFixed(1)}" fill="none" stroke="#e8e6e3" stroke-width="1.1" stroke-dasharray="3,2"/>`);
    el.push(`<text x="${(pxc + pr + 4).toFixed(1)}" y="${(pyc + 3.5).toFixed(1)}" fill="#8f9aa8" font-size="9" font-family="Inter, sans-serif">periskop</text>`);
  }
  const [bL, yTop] = map(-halfW, 0), [bR, yBot] = map(+halfW, spec.shaft ? spec.shaft.y0 : yRearOut);
  el.push(dimLineH(bL, bR, yBot + 28, `šířka ${fmtDual(wBody, spec)}`, yBot));
  el.push(dimLineV(bR + 28, yTop, yBot, fmtDual(dTotal, spec), bR, '#d9a441'));
  const ventNote = (spec.wallVents && spec.wallVents.length)
    ? ` · mřížkou kryté větrání (nasák + ${spec.wallVents.length}× odvod zplodin) · průzor obrany vchodu` + (spec.periscopes && spec.periscopes.length ? ' · periskop' : '')
    : (spec.periscopes && spec.periscopes.length ? ' · periskop' : '');
  el.push(`<text x="18" y="${H - 14}" fill="#8f9aa8" font-size="9.5" font-family="Inter, sans-serif">Stěny: čelo/boky ${fmtM(tFront)} m · týl ${fmtM(tRear)} m · strop ${fmtM(spec.dimsM.hRoofFront)} m${ventNote}</text>`);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Půdorys ${spec.name}">${svgDefs('plan')}${el.join('\n')}</svg>`;
}
