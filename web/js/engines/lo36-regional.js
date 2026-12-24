// lo36-regional.js — Parametric SSOT + Watertight 3D Builder + CAD SVG Blueprints
// for LO vz. 36 ZVV Bratislava (36-B, 36-C1, 36-C2) and LO 1936 ZVV Brno (A 90..220, B 110..220, B d, B 4, C 160..200, D).
// Primary sources: scaled floor plans from ropiky.net/draws/ (31.5 px/m for Bratislava 0–2 m, 33.0 px/m for Brno 0–3 m).

import { MeshBuilder, ensureCCW, ensureCW, addLegoFloorTop, addLegoStudCap } from '../geometry/polygon-ops.js?v=LATEST';
import {
  MATERIAL_COLORS, mergeAll, findSegmentContaining, openingRingOnSegment, centeredRectRing,
  insetPolygonCCW, roundPolygonCorners, addSteppedEmbrasureInsert, addRoofGrassCap,
  computeRoofLegoStuds, addKorpusTopRimWithJoints, addRoofBottomWithJoints,
  addGunTableAndMG, addSoldier1938, addGenericBottomStamp, addPeriscopesGeneric, periscopeCutouts,
  fmtM, fmtDual, ptsToPath, svgDefs, dimLineH, dimLineV,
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
    ...(userOpts.details || {}),
  };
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
    if (vz36Type === '36-C1' || vz36Type === '36-C2') {
      const isC2 = vz36Type === '36-C2';
      const tFront = 0.55, tSide = 0.55, tRear = 0.40;
      const hFloor = 0.40, hInt = 1.85, hRoof = 0.55;
      const hKorpus = hFloor + hInt; // 2.25 m
      const hTotal = hKorpus + hRoof; // 2.80 m
      const rRoof = 0.30;
      const wBody = 5.88, dTotal = 4.26;
      const halfW = wBody / 2; // 2.94 m

      const rawOuter = ensureCCW([
        [-2.94, -4.26],
        [+1.82, -4.26],
        [+2.94, -2.50],
        [+2.94, -1.75],
        [+1.35, 0.00],
        [-1.35, 0.00],
        [-2.94, -1.75],
      ]);
      const outerRadii = [0.22, 0.16, 0.22, 0.22, 0.24, 0.24, 0.22];
      const outerRing = roundPolygonCorners(rawOuter, outerRadii, 3);
      const roomPolyCCW = ensureCCW([
        [-2.39, -3.86],
        [+1.52, -3.86],
        [+2.39, -2.42],
        [+2.39, -1.90],
        [+1.12, -0.55],
        [-1.12, -0.55],
        [-2.39, -1.90],
      ]);

      // Baffled rear-right entrance alcove inside roomPolyCCW
      const interiorWalls = [
        {
          x0: -0.52, y0: -3.86, x1: -0.52, y1: -2.42, t: 0.25, doors: [],
        },
        {
          x0: -0.52, y0: -2.42, x1: +0.60, y1: -3.15, t: 0.25,
          doors: [{ s: 0.68, w: 0.72, h: 1.56, sillZ: 0.02 }],
        },
      ];

      const zEmbr = hFloor + 1.15;
      const embrasures = isC2
        ? [
            // Left flank + front-right 45° (135° between axes)
            { outXY: [-2.94, -2.95], inXY: [-2.39, -2.95], fireDir: [-1, 0], z: zEmbr, wallT: tSide, concreteOuterW: 1.02, concreteOuterH: 0.60, innerW: 0.60, innerH: 0.42, steps: steps3 },
            { outXY: [+2.145, -0.875], inXY: [+1.755, -1.225], fireDir: [0.739, 0.674], z: zEmbr, wallT: tFront, concreteOuterW: 1.02, concreteOuterH: 0.60, innerW: 0.60, innerH: 0.42, steps: steps3 },
          ]
        : [
            // Front + left flank (90° between axes)
            { outXY: [0.00, 0.00], inXY: [0.00, -0.55], fireDir: [0, 1], z: zEmbr, wallT: tFront, concreteOuterW: 1.02, concreteOuterH: 0.60, innerW: 0.60, innerH: 0.42, steps: steps3 },
            { outXY: [-2.94, -2.95], inXY: [-2.39, -2.95], fireDir: [-1, 0], z: zEmbr, wallT: tSide, concreteOuterW: 1.02, concreteOuterH: 0.60, innerW: 0.60, innerH: 0.42, steps: steps3 },
          ];

      const slits = isC2
        ? [{ outXY: [0.00, 0.00], inXY: [0.00, -0.55], fireDir: [0, 1], wallT: tFront }]
        : [{ outXY: [-2.145, -0.875], inXY: [-1.755, -1.225], fireDir: [-0.739, 0.674], wallT: tFront }];

      const doors = [
        { outXY: [+0.75, -4.26], inXY: [+0.75, -3.86], wallT: tRear, w: 0.72, h: 1.56, sillZ: hFloor + 0.02 },
      ];
      const periscopes = isC2 ? [{ x: -0.95, y: -1.65 }] : [];
      const pins = {
        r: Math.min(0.11, Math.max(0.08, 0.9 / mmPerM)),
        h: Math.min(0.20, Math.max(0.14, 1.8 / mmPerM)),
        clearR: 0.20 / mmPerM, clearH: 0.30 / mmPerM,
        list: [
          { x: -2.66, y: -1.85 }, { x: +2.66, y: -1.85 },
          { x: -2.66, y: -3.96 }, { x: +1.65, y: -4.02 },
        ],
      };
      const gunPos = (em) => [+(em.inXY[0] - 0.96 * em.fireDir[0]).toFixed(2), +(em.inXY[1] - 0.96 * em.fireDir[1]).toFixed(2), Math.atan2(em.fireDir[1], em.fireDir[0])];
      const g0 = gunPos(embrasures[0]), g1 = gunPos(embrasures[1]);
      const crew = {
        count: 4,
        positions: isC2
          ? [
              { role: 'levý střelec', pose: 'gunner', x: g0[0], y: g0[1], facing: g0[2] },
              { role: 'pravý střelec', pose: 'gunner', x: g1[0], y: g1[1], facing: g1[2] },
              { role: 'nabíječ', pose: 'loader', x: -1.15, y: -1.85, facing: Math.PI * 0.75 },
              { role: 'velitel', pose: 'commander', x: +0.25, y: -1.35, facing: Math.PI / 2 },
            ]
          : [
              { role: 'čelní střelec', pose: 'gunner', x: g0[0], y: g0[1], facing: g0[2] },
              { role: 'boční střelec', pose: 'gunner', x: g1[0], y: g1[1], facing: g1[2] },
              { role: 'nabíječ', pose: 'loader', x: -1.25, y: -1.95, facing: Math.PI * 0.75 },
              { role: 'velitel', pose: 'commander', x: +1.15, y: -1.55, facing: Math.PI / 2 },
            ],
      };

      return {
        id: `lo36-${vz36Type.toLowerCase()}`,
        engine: 'lo36',
        name: `LO vz. 36 (ZVV Bratislava) — typ ${vz36Type}`,
        vz36Type, grade, isII: false, scaleDenom, mmPerM, isRegional36: true,
        opts: { mode, scaleDenom, provedeni: grade, vz36Type, grade, details, equipment, lego: !!userOpts.lego },
        dimsM: {
          wEars: wBody, wBody, wInt: 4.78, dTotal, dInt: 3.31,
          tFront, tSide, tRear, hFloor, hInt, hRoof, hKorpus, hTotal, rRoof,
          hRoofFront: hRoof, hRoofRear: hRoof,
          doorOuterW: 0.72, doorOuterH: 1.56, doorOuterSillZ: hFloor + 0.02,
        },
        dimsMm: {
          wEars: +(wBody * mmPerM).toFixed(1), wBody: +(wBody * mmPerM).toFixed(1),
          dTotal: +(dTotal * mmPerM).toFixed(1), hTotal: +(hTotal * mmPerM).toFixed(1),
        },
        coords: { halfW, yFrontOut: 0.00, yFrontIn: -tFront, yRearIn: -3.86, yRearOut: -4.26 },
        rawOuter, outerRadii, outerRing, roomPolyCCW,
        embrasures, slits, doors, interiorWalls, periscopes, pins, crew, annex: null, shaft: null,
        warnings: [], doorsRecommended: false,
        variant: { id: vz36Type, angleDeg: isC2 ? 135 : 90 },
      };
    }

    // 36-B (concrete casemate + baffled rear brick/concrete annex)
    const tFront = 0.58, tSide = 0.45, tRear = 0.35;
    const hFloor = 0.40, hInt = 1.85, hRoof = 0.50;
    const hKorpus = hFloor + hInt; // 2.25 m
    const hTotal = hKorpus + hRoof; // 2.75 m
    const rRoof = 0.28;
    const wBody = 4.58, dBody = 2.66, dTotal = 4.25;
    const halfW = wBody / 2; // 2.29 m

    const rawOuter = ensureCCW([
      [-2.29, -2.66],
      [+2.29, -2.66],
      [+2.29, -0.86],
      [+0.80, 0.00],
      [-0.80, 0.00],
      [-2.29, -0.86],
    ]);
    const outerRadii = [0.16, 0.16, 0.22, 0.20, 0.20, 0.22];
    const outerRing = roundPolygonCorners(rawOuter, outerRadii, 3);
    const roomPolyCCW = ensureCCW([
      [-1.84, -2.31],
      [+1.84, -2.31],
      [+1.84, -1.10],
      [+0.64, -0.58],
      [-0.64, -0.58],
      [-1.84, -1.10],
    ]);

    const zEmbr = hFloor + 1.15;
    const embrasures = [
      { outXY: [-1.545, -0.43], inXY: [-1.24, -0.84], fireDir: [-0.50, 0.866], z: zEmbr, wallT: tFront, concreteOuterW: 1.02, concreteOuterH: 0.60, innerW: 0.60, innerH: 0.42, steps: steps3 },
      { outXY: [+1.545, -0.43], inXY: [+1.24, -0.84], fireDir: [+0.50, 0.866], z: zEmbr, wallT: tFront, concreteOuterW: 1.02, concreteOuterH: 0.60, innerW: 0.60, innerH: 0.42, steps: steps3 },
    ];
    const doors = [
      { outXY: [0.00, -2.66], inXY: [0.00, -2.31], wallT: tRear, w: 0.72, h: 1.56, sillZ: hFloor + 0.02 },
    ];
    const annex = { x0: -2.29, x1: +0.66, y0: -4.25, y1: -2.664, wallT: 0.26, h: hKorpus, roofH: 0.30, doorY: -3.45, doorW: 0.72, doorH: 1.56, passX: 0.00, passSillZ: hFloor + 0.02 };
    const pins = {
      r: Math.min(0.11, Math.max(0.08, 0.9 / mmPerM)),
      h: Math.min(0.20, Math.max(0.14, 1.8 / mmPerM)),
      clearR: 0.20 / mmPerM, clearH: 0.30 / mmPerM,
      list: [
        { x: -2.06, y: -1.00 }, { x: +2.06, y: -1.00 },
        { x: -2.06, y: -2.48 }, { x: +2.06, y: -2.48 },
      ],
    };
    const gunPos = (em) => [+(em.inXY[0] - 0.96 * em.fireDir[0]).toFixed(2), +(em.inXY[1] - 0.96 * em.fireDir[1]).toFixed(2), Math.atan2(em.fireDir[1], em.fireDir[0])];
    const g0 = gunPos(embrasures[0]), g1 = gunPos(embrasures[1]);
    const crew = {
      count: 4,
      positions: [
        { role: 'levý střelec', pose: 'gunner', x: g0[0], y: g0[1], facing: g0[2] },
        { role: 'pravý střelec', pose: 'gunner', x: g1[0], y: g1[1], facing: g1[2] },
        { role: 'nabíječ', pose: 'loader', x: -0.25, y: -1.55, facing: Math.PI * 0.55 },
        { role: 'velitel', pose: 'commander', x: +0.36, y: -1.95, facing: Math.PI * 0.45 },
      ],
    };

    return {
      id: 'lo36-36-b',
      engine: 'lo36',
      name: 'LO vz. 36 (ZVV Bratislava) — typ 36-B',
      vz36Type, grade, isII: false, scaleDenom, mmPerM, isRegional36: true,
      opts: { mode, scaleDenom, provedeni: grade, vz36Type, grade, details, equipment, lego: !!userOpts.lego },
      dimsM: {
        wEars: wBody, wBody, wInt: 3.68, dTotal, dInt: 1.73,
        tFront, tSide, tRear, hFloor, hInt, hRoof, hKorpus, hTotal, rRoof,
        hRoofFront: hRoof, hRoofRear: hRoof,
        doorOuterW: 0.72, doorOuterH: 1.56, doorOuterSillZ: hFloor + 0.02,
      },
      dimsMm: {
        wEars: +(wBody * mmPerM).toFixed(1), wBody: +(wBody * mmPerM).toFixed(1),
        dTotal: +(dTotal * mmPerM).toFixed(1), hTotal: +(hTotal * mmPerM).toFixed(1),
      },
      coords: { halfW, yFrontOut: 0.00, yFrontIn: -tFront, yRearIn: -2.31, yRearOut: -4.25, yRearBodyOut: -2.66 },
      rawOuter, outerRadii, outerRing, roomPolyCCW,
      embrasures, slits: [], doors, interiorWalls: [], periscopes: [], pins, crew, annex, shaft: null,
      warnings: [], doorsRecommended: false,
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
  const r1 = ensureCCW(roundPolygonCorners(insetPolygonCCW(rawOuter, rChamf), outerRadii.map(r => Math.max(0.03, r - rChamf * 0.3)), 3));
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
  const { x0, x1, y0, y1, wallT, h, roofH, doorY, doorW, doorH, passX, passSillZ } = annex;
  const outer = ensureCCW([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
  const inner = ensureCW([[x0 + wallT, y0 + wallT], [x1 - wallT, y0 + wallT], [x1 - wallT, y1 - wallT], [x0 + wallT, y1 - wallT]]);
  const zTop = isInterior ? hKorpus : h + roofH;

  const opsOut = new Map(), opsIn = new Map();
  const pushOp = (m, seg, op) => { if (!seg) return; if (!m.has(seg.idx)) m.set(seg.idx, []); m.get(seg.idx).push(op); };

  // 1. East outer doorway (draws/36-b.png)
  const sOutE = findSegmentContaining(outer, x1, doorY, 0.25);
  const sInE = findSegmentContaining(inner, x1 - wallT, doorY, 0.25);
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
      const slitW = 0.34, slitH = 0.16, slitZ = hFloor + 1.25;
      const du = (slitW / 2) / seg.len;
      const op = { u0: seg.u - du, u1: seg.u + du, z0: slitZ - slitH / 2, z1: slitZ + slitH / 2 };
      pushOp(seg, op);
      const r0 = openingRingOnSegment(seg.a, seg.b, op.u0, op.u1, op.z0, op.z1);
      const dx = seg.b[0] - seg.a[0], dy = seg.b[1] - seg.a[1];
      const dirU = [dx / seg.len, dy / seg.len], normalIn = [-dy / seg.len, dx / seg.len];
      const cXY = [seg.a[0] + seg.u * dx, seg.a[1] + seg.u * dy];
      const r1 = centeredRectRing(cXY, dirU, normalIn, sl.wallT * 0.78, slitW - 0.04, slitZ, slitH - 0.02);
      concrete.addSteppedTunnel([r0, r1], true);
    }

    for (const d of spec.doors) {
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
      const slitWOut = 0.34, slitWIn = 0.20, slitH = 0.16, slitZ = hFloor + 1.25;
      const opOut = { u0: sOut.u - (slitWOut / 2) / sOut.len, u1: sOut.u + (slitWOut / 2) / sOut.len, z0: slitZ - slitH / 2, z1: slitZ + slitH / 2 };
      const opIn = { u0: sIn.u - (slitWIn / 2) / sIn.len, u1: sIn.u + (slitWIn / 2) / sIn.len, z0: slitZ - slitH / 2, z1: slitZ + slitH / 2 };
      pushOp(outerOps, sOut, opOut); pushOp(roomOps, sIn, opIn);
      const rOut = openingRingOnSegment(sOut.a, sOut.b, opOut.u0, opOut.u1, opOut.z0, opOut.z1);
      const rInRaw = openingRingOnSegment(sIn.a, sIn.b, opIn.u0, opIn.u1, opIn.z0, opIn.z1);
      korpC.addSteppedTunnel([rOut, [rInRaw[1], rInRaw[0], rInRaw[3], rInRaw[2]]], false);
    }

    for (const d of spec.doors) {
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
    if (equipment.crates) eqWood.addBox(-0.35, spec.coords.yRearIn + 0.14, hFloor - 0.005, +0.05, spec.coords.yRearIn + 0.42, hFloor + 0.30);
    if (equipment.crew) for (const p of spec.crew.positions) addSoldier1938(eqCrew, p.x, p.y, p.facing, hFloor, p.pose);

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

    const korpPure = mergeAll([korpC, korpM]);
    const equipOnly = mergeAll([eqMetal, eqWood, eqCrew]);
    const korpusFull = mergeAll([korpC, korpM, eqMetal, eqWood, eqCrew]);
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
    if (eqCrew.faces.length) eqSubs.push({ key: 'crew', color: MATERIAL_COLORS.crew, positionsMm: eqCrew.toPositionArray(mmPerM) });
    if (eqSubs.length) parts.equipment = { label: 'Vnitřní vybavení', mesh: equipOnly, qa: equipOnly.verifyManifold(), submeshes: eqSubs };

    const roofSubs = [{ key: 'concreteRoof', color: MATERIAL_COLORS.concreteRoof, positionsMm: roofC.toPositionArray(mmPerM) }];
    if (roofM.faces.length) roofSubs.push({ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: roofM.toPositionArray(mmPerM) });
    if (roofGrass) roofSubs.push({ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: roofGrass.toPositionArray(mmPerM) });
    parts.strecha = { label: 'Střecha (oddělávací)', mesh: roofFull, qa: roofFull.verifyManifold(), submeshes: roofSubs };
    if (roofGrass) parts.grass = { label: 'Trávník na stropnici', mesh: roofGrass, qa: roofGrass.verifyManifold(), attachedToRoof: true, submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: roofGrass.toPositionArray(mmPerM) }] };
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
    const nx = (-dy / len) * (w.t / 2), ny = (dx / len) * (w.t / 2);
    el.push(`<path d="${ptsToPath([[w.x0 - nx, w.y0 - ny], [w.x1 - nx, w.y1 - ny], [w.x1 + nx, w.y1 + ny], [w.x0 + nx, w.y0 + ny]], map)}" fill="url(#hatch-plan)" stroke="#d9a441" stroke-width="1.1"/>`);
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
  const [bL, yTop] = map(-halfW, 0), [bR, yBot] = map(+halfW, spec.shaft ? spec.shaft.y0 : yRearOut);
  el.push(dimLineH(bL, bR, yBot + 28, `šířka ${fmtDual(wBody, spec)}`, yBot));
  el.push(dimLineV(bR + 28, yTop, yBot, fmtDual(dTotal, spec), bR, '#d9a441'));
  el.push(`<text x="18" y="${H - 14}" fill="#8f9aa8" font-size="9.5" font-family="Inter, sans-serif">Stěny: čelo/boky ${fmtM(tFront)} m · týl ${fmtM(tRear)} m · strop ${fmtM(spec.dimsM.hRoofFront)} m</text>`);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Půdorys ${spec.name}">${svgDefs('plan')}${el.join('\n')}</svg>`;
}
