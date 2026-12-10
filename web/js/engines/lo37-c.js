// lo37-c.js — Parametric SSOT + Watertight 3D Builder + CAD SVG Blueprints for LO vz. 37 typ C (C1 / C2).
// Primary source: Denkschrift OKH 1941 (data/sources/plany/lo37-typ-c-d.jpg).
//   - Smallest LO vz. 37 single-embrasure frontal pillbox (1x LK vz. 26, 60° cone, crew 2–4).
//   - Main body: 2.60 m wide × 2.30 m deep (interior 1.80 × 1.40 m, front wall 0.50 m, sides/rear 0.40 m).
//   - Front-left beveled corner (0.60 m on C1, 0.50 m on C2).
//   - Rear L-shaped entrance baffle & 3-step entrance shaft (total depth 3.10 m):
//       C1 = left entrance shaft (under bevel), C2 = right entrance shaft.

import { MeshBuilder, ensureCCW, ensureCW } from '../geometry/polygon-ops.js';
import {
  MATERIAL_COLORS, mergeAll, findSegmentContaining, openingRingOnSegment, centeredRectRing,
  insetPolygonCCW, roundPolygonCorners, addSteppedEmbrasureInsert, addRoundedRoofLoft,
  addRoofGrassCap, addPeriscopesGeneric, addGunTableAndMG, addSoldier1938, addGenericBottomStamp,
  fmtM, fmtDual, ptsToPath, svgDefs, dimLineH, dimLineV,
} from '../mesh/lo-shared.js';

export const LO37_C_SWITCHERS = [
  {
    key: 'subVariant',
    label: 'Varianta vchodu (C1 / C2)',
    options: [
      { value: 'C1', label: 'C1 (vchod vlevo · zkosení 60 cm)' },
      { value: 'C2', label: 'C2 (vchod vpravo · zkosení 50 cm)' },
    ],
  },
];

export function computeLO37CSpec(userOpts = {}) {
  const subVariant = (userOpts.subVariant === 'C2') ? 'C2' : 'C1';
  const scaleDenom = Math.max(5, Math.min(1000, Number(userOpts.scaleDenom) || 87));
  const mmPerM = 1000 / scaleDenom;
  const mode = userOpts.mode === 'exterior' ? 'exterior' : 'interior';
  const details = {
    embrasureSteps: true,
    periscopes: true,
    roofCurb: true,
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

  // Exact Denkschrift 1941 dimensions (m)
  const wInt = 1.80, dInt = 1.40;
  const tFront = 0.50, tSide = 0.40, tRear = 0.40;
  const tBevel = subVariant === 'C1' ? 0.60 : 0.50;
  const wBody = wInt + 2 * tSide;       // 2.60 m
  const halfWBody = wBody / 2;          // 1.30 m
  const halfWInt = wInt / 2;            // 0.90 m
  const dBody = tFront + dInt + tRear;  // 2.30 m
  const dTotal = 3.10;                  // 3.10 m including rear entrance L-wing
  const hFloor = 0.40, hInt = 2.00, hRoof = 0.50;
  const hKorpus = hFloor + hInt;        // 2.40 m
  const hTotal = hKorpus + hRoof;       // 2.90 m
  const rRoof = 0.28;

  const yFrontOut = 0.00;
  const yFrontIn = -tFront;             // -0.50
  const yRearIn = yFrontIn - dInt;      // -1.90
  const yRearBodyOut = yRearIn - tRear; // -2.30
  const yRearExtOut = -dTotal;          // -3.10

  // Front-left bevel (exact 60 cm wall thickness on C1, 50 cm on C2)
  const bevInY = -1.18, bevInX = -0.34;
  // Outward bevel normal from [-0.90, -1.18] -> [-0.34, -0.50]
  const bdx = bevInX - (-halfWInt), bdy = yFrontIn - bevInY;
  const bLen = Math.hypot(bdx, bdy);
  const bnx = -bdy / bLen, bny = bdx / bLen; // outward (-X, +Y)
  // Intersect offset bevel line with x = -halfWBody and y = 0
  const p0x = -halfWInt + bnx * tBevel, p0y = bevInY + bny * tBevel;
  const tToSide = (-halfWBody - p0x) / bdx;
  const bevOutSideY = p0y + tToSide * bdy;
  const tToFront = (0 - p0y) / bdy;
  const bevOutFrontX = p0x + tToFront * bdx;

  // Main body outer ring (CCW) — rounded subtle corners
  const rawBodyOuter = ensureCCW([
    [-halfWBody, yRearBodyOut],
    [+halfWBody, yRearBodyOut],
    [+halfWBody, yFrontOut],
    [bevOutFrontX, yFrontOut],
    [-halfWBody, bevOutSideY],
  ]);
  const bodyCornerRadii = [0.10, 0.14, 0.18, 0.14, 0.14];
  const bodyOuterRing = roundPolygonCorners(rawBodyOuter, bodyCornerRadii, 4);

  // Room interior polygon (CCW)
  const roomPolyCCW = ensureCCW([
    [-halfWInt, yRearIn],
    [+halfWInt, yRearIn],
    [+halfWInt, yFrontIn],
    [bevInX, yFrontIn],
    [-halfWInt, bevInY],
  ]);

  // Frontal embrasure (LK vz. 26, 60° sector, pointing straight +Y!)
  const xEmbr = 0.08;
  const zEmbrAxis = hFloor + 1.30; // 1.70 m
  const embrasure = {
    x: xEmbr,
    outXY: [xEmbr, yFrontOut],
    inXY:  [xEmbr, yFrontIn],
    fireDir: [0, 1],
    z: zEmbrAxis,
    concreteOuterW: 0.72,
    concreteOuterH: 0.56,
    innerW: 0.50,
    innerH: 0.42,
    steps: [
      { d: 0.00, w: 0.64, h: 0.48 },
      { d: 0.22, w: 0.48, h: 0.36 },
      { d: 0.44, w: 0.32, h: 0.25 },
      { d: 0.66, w: 0.17, h: 0.15 },
    ],
  };

  // Rear entrance shaft & L-shaped protective baffle (C1 = left, C2 = right)
  const isLeftEntr = subVariant === 'C1';
  const doorW = 0.65, doorH = 1.56, doorSillZ = hFloor + 0.12;
  const doorCenterX = isLeftEntr ? -0.54 : +0.54;
  const shaftWallT = 0.30;
  // Protective L-wall footprint behind yRearBodyOut (CCW)
  const entrLWallCCW = isLeftEntr
    ? ensureCCW([
        [-halfWBody, yRearExtOut],
        [-0.12, yRearExtOut],
        [-0.12, yRearExtOut + shaftWallT],
        [-halfWBody + tSide, yRearExtOut + shaftWallT],
        [-halfWBody + tSide, yRearBodyOut + 0.02],
        [-halfWBody, yRearBodyOut + 0.02],
      ])
    : ensureCCW([
        [+0.12, yRearExtOut],
        [+halfWBody, yRearExtOut],
        [+halfWBody, yRearBodyOut + 0.02],
        [+halfWBody - tSide, yRearBodyOut + 0.02],
        [+halfWBody - tSide, yRearExtOut + shaftWallT],
        [+0.12, yRearExtOut + shaftWallT],
      ]);

  const periscopes = [
    { x: isLeftEntr ? +0.48 : -0.40, y: -0.95, r: Math.max(0.075, 0.65 / mmPerM) },
  ];

  const pins = {
    r: Math.min(0.11, Math.max(0.08, 0.9 / mmPerM)),
    h: Math.min(0.22, Math.max(0.14, 2.0 / mmPerM)),
    clearR: 0.25 / mmPerM,
    clearH: 0.30 / mmPerM,
    list: [
      { x: +halfWBody - tSide * 0.5, y: -0.60 },
      { x: -halfWBody + tSide * 0.5, y: -1.65 },
      { x: +halfWBody - tSide * 0.5, y: -2.05 },
    ],
  };

  const crew = {
    count: 2,
    positions: [
      { role: 'střelec LK vz. 26', pose: 'gunner', x: xEmbr, y: yFrontIn - 0.88, facing: Math.PI / 2 },
      { role: 'pomocník střelce', pose: 'loader', x: isLeftEntr ? +0.58 : -0.58, y: yFrontIn - 0.92, facing: Math.PI / 2 + (isLeftEntr ? 0.5 : -0.5) },
    ],
  };

  const warnings = [];
  if (tSide * mmPerM < 2.0) {
    warnings.push(`Tenké boční stěny (${(tSide * mmPerM).toFixed(2)} mm v 1:${scaleDenom}) — doporučeno SLA nebo režim Exteriér.`);
  }

  return {
    id: `lo37-c-${subVariant.toLowerCase()}`,
    engine: 'lo37-c',
    name: `LO vz. 37 — typ ${subVariant}`,
    subVariant,
    scaleDenom,
    mmPerM,
    opts: { mode, scaleDenom, provedeni: 'N', subVariant, details, equipment },
    dimsM: {
      wEars: wBody, wBody, wInt, dTotal, dBody, dInt,
      tFront, tSide, tRear, tBevel,
      hFloor, hInt, hRoof, hKorpus, hTotal, rRoof,
      doorOuterW: doorW, doorOuterH: doorH, doorOuterSillZ: doorSillZ,
    },
    dimsMm: {
      wEars: +(wBody * mmPerM).toFixed(1),
      wBody: +(wBody * mmPerM).toFixed(1),
      wInt:  +(wInt * mmPerM).toFixed(1),
      dTotal: +(dTotal * mmPerM).toFixed(1),
      dInt:   +(dInt * mmPerM).toFixed(1),
      tFront: +(tFront * mmPerM).toFixed(1),
      tSide:  +(tSide * mmPerM).toFixed(1),
      tRear:  +(tRear * mmPerM).toFixed(1),
      hFloor: +(hFloor * mmPerM).toFixed(1),
      hInt:   +(hInt * mmPerM).toFixed(1),
      hRoof:  +(hRoof * mmPerM).toFixed(1),
      hKorpus: +(hKorpus * mmPerM).toFixed(1),
      hTotal: +(hTotal * mmPerM).toFixed(1),
      doorOuterW: +(doorW * mmPerM).toFixed(1),
      doorOuterH: +(doorH * mmPerM).toFixed(1),
    },
    coords: {
      halfWBody, halfWInt, yFrontOut, yFrontIn, yRearIn, yRearBodyOut, yRearExtOut,
      bevOutSideY, bevOutFrontX, bevInX, bevInY,
      isLeftEntr, doorCenterX, shaftWallT,
    },
    rawBodyOuter,
    bodyCornerRadii,
    bodyOuterRing,
    roomPolyCCW,
    entrLWallCCW,
    embrasure,
    periscopes,
    pins,
    crew,
    warnings,
    doorsRecommended: false,
    variant: { id: subVariant, angleDeg: 60 },
  };
}

function addEntranceWingAndSteps(concrete, spec, zWallTop) {
  const { hFloor } = spec.dimsM;
  const { halfWBody, yRearBodyOut, yRearExtOut, isLeftEntr, shaftWallT } = spec.coords;
  const eps = 0.003;
  const xMin = isLeftEntr ? -halfWBody + eps : +0.12;
  const xMax = isLeftEntr ? -0.12 : +halfWBody - eps;

  // Monolithic entrance floor slab & L-shaped protective baffle wall up to zWallTop (slightly inset from main shell so zero coplanar seams!)
  concrete.addBox(xMin, yRearExtOut, 0.002, xMax, yRearBodyOut + 0.05, hFloor);
  const lWall = insetPolygonCCW(spec.entrLWallCCW, 0.002);
  concrete.addExtrudedPoly(lWall, [], hFloor - 0.02, zWallTop);

  // 3 entrance steps inside shaft descending from open entrance into chamber!
  const stepX0 = isLeftEntr ? -halfWBody + 0.41 : +0.16;
  const stepX1 = isLeftEntr ? -0.16 : +halfWBody - 0.41;
  const stepY0 = yRearExtOut + shaftWallT + 0.005;
  const stepY1 = yRearBodyOut + 0.04;
  const spanX = stepX1 - stepX0;
  for (let i = 0; i < 3; i++) {
    const f0 = i / 3, f1 = (i + 1) / 3;
    const sx0 = (isLeftEntr ? (stepX1 - f1 * spanX) : (stepX0 + f0 * spanX)) + 0.003;
    const sx1 = (isLeftEntr ? (stepX1 - f0 * spanX) : (stepX0 + f1 * spanX)) - 0.003;
    const zTop = hFloor + (3 - i) * 0.14;
    concrete.addBox(sx0, stepY0, hFloor - 0.02, sx1, stepY1, zTop);
  }
}

function addSideBevelMound(moundMb, spec) {
  // Authentic LO vz. 37 typ C camouflage earth mound hugging the BEVELED FLANK (left side),
  // strictly keeping the frontal 60° embrasure sector (+Y) and rear entrance clear!
  const { hTotal, rRoof } = spec.dimsM;
  const { halfWBody, yRearBodyOut, bevOutSideY, bevOutFrontX } = spec.coords;
  const zMax = hTotal - rRoof;
  const run = zMax * 1.15;
  const layers = 12;
  const rings = [];
  for (let i = 0; i <= layers; i++) {
    const t = i / layers;
    const z = zMax * Math.sin(t * Math.PI * 0.5);
    const spread = 0.14 + run * Math.pow(1 - t, 1.25);
    const xOut = -halfWBody - 0.02 - spread;
    const xIn = -halfWBody - 0.015;
    const yFront = bevOutSideY - 0.05 - 0.12 * t;
    const yRear = yRearBodyOut + 0.18 + 0.32 * t;
    const xBev = bevOutFrontX - 0.18 - spread * 0.35;
    const yBev = -0.10 - 0.18 * t;
    const pts = ensureCCW([
      [xOut, yRear],
      [xIn, yRear],
      [xIn, yFront],
      [bevOutFrontX - 0.14, yBev],
      [xBev, yBev],
      [xOut, yFront - 0.08],
    ]);
    rings.push({ z, pts });
  }
  moundMb.addLoft(rings, true, true);
}

export function buildLO37CModel(spec) {
  const { mmPerM } = spec;
  const { hFloor, hKorpus, hTotal, rRoof, tFront, tRear, doorOuterW, doorOuterH, doorOuterSillZ } = spec.dimsM;
  const { doorCenterX } = spec.coords;
  const { embrasure, details, equipment } = { embrasure: spec.embrasure, details: spec.opts.details, equipment: spec.opts.equipment };
  const outer = ensureCCW(spec.bodyOuterRing);
  const parts = {};

  if (spec.opts.mode === 'exterior') {
    const concrete = new MeshBuilder(1e-5);
    const metal = new MeshBuilder(1e-5);
    const zWallTop = hTotal - rRoof;

    const ops = new Map();
    const pushOp = (seg, op) => { if (!seg) return; if (!ops.has(seg.idx)) ops.set(seg.idx, []); ops.get(seg.idx).push(op); };

    // Frontal embrasure recess
    const segFront = findSegmentContaining(outer, embrasure.outXY[0], embrasure.outXY[1], 0.06);
    if (segFront) {
      const du = (embrasure.concreteOuterW / 2) / segFront.len;
      const op = { u0: segFront.u - du, u1: segFront.u + du, z0: embrasure.z - embrasure.concreteOuterH / 2, z1: embrasure.z + embrasure.concreteOuterH / 2 };
      pushOp(segFront, op);
      const r0 = openingRingOnSegment(segFront.a, segFront.b, op.u0, op.u1, op.z0, op.z1);
      const dx = segFront.b[0] - segFront.a[0], dy = segFront.b[1] - segFront.a[1];
      const dirU = [dx / segFront.len, dy / segFront.len];
      const normalIn = [-dy / segFront.len, dx / segFront.len];
      const cXY = [segFront.a[0] + segFront.u * dx, segFront.a[1] + segFront.u * dy];
      const r1 = centeredRectRing(cXY, dirU, normalIn, tFront * 0.85, embrasure.concreteOuterW - 0.02, embrasure.z, embrasure.concreteOuterH - 0.02);
      concrete.addSteppedTunnel([r0, r1], true);
      const steps = details.embrasureSteps ? embrasure.steps : [embrasure.steps[0], embrasure.steps[embrasure.steps.length - 1]];
      addSteppedEmbrasureInsert(metal, cXY, dirU, normalIn, embrasure.z, tFront, steps, embrasure.concreteOuterW - 0.01, embrasure.concreteOuterH - 0.01, true);
    }

    // Rear recessed doorway
    const segRear = findSegmentContaining(outer, doorCenterX, spec.coords.yRearBodyOut, 0.06);
    if (segRear) {
      const du = (doorOuterW / 2) / segRear.len;
      const op = { u0: segRear.u - du, u1: segRear.u + du, z0: doorOuterSillZ, z1: doorOuterSillZ + doorOuterH };
      pushOp(segRear, op);
      const r0 = openingRingOnSegment(segRear.a, segRear.b, op.u0, op.u1, op.z0, op.z1);
      const dx = segRear.b[0] - segRear.a[0], dy = segRear.b[1] - segRear.a[1];
      const dirU = [dx / segRear.len, dy / segRear.len];
      const normalIn = [-dy / segRear.len, dx / segRear.len];
      const cXY = [segRear.a[0] + segRear.u * dx, segRear.a[1] + segRear.u * dy];
      const r1 = centeredRectRing(cXY, dirU, normalIn, tRear * 0.75, doorOuterW, (op.z0 + op.z1) / 2, doorOuterH);
      concrete.addSteppedTunnel([r0, r1], true);
    }

    addGenericBottomStamp(concrete, outer, `LO vz. 37 — ${spec.subVariant}`, mmPerM, {
      centerX: 0.05, centerY: -1.25, maxWidthM: 1.95, maxHeightM: 0.90,
    });
    for (let i = 0; i < outer.length; i++) {
      concrete.addVerticalWallWithOpenings(outer[i], outer[(i + 1) % outer.length], 0, zWallTop, ops.get(i));
    }
    addRoundedRoofLoft(concrete, spec.rawBodyOuter, spec.bodyCornerRadii, zWallTop, hTotal, rRoof, 8, 4);
    addEntranceWingAndSteps(concrete, spec, hKorpus);

    if (details.periscopes) addPeriscopesGeneric(metal, spec.periscopes, hTotal, details.grassMound);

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

    if (details.grassMound) {
      const grass = new MeshBuilder(1e-5);
      addRoofGrassCap(grass, spec.rawBodyOuter, spec.bodyCornerRadii, hTotal, rRoof, 0.06, 0.14, 4);
      parts.grass = {
        label: 'Terénní zához (tráva)',
        mesh: grass,
        qa: grass.verifyManifold(),
        submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: grass.toPositionArray(mmPerM) }],
      };
    }
    if (details.earthMound) {
      const mound = new MeshBuilder(1e-5);
      addSideBevelMound(mound, spec);
      parts.mound = {
        label: 'Boční zához zkosení (samostatný díl)',
        mesh: mound,
        qa: mound.verifyManifold(),
        submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: mound.toPositionArray(mmPerM) }],
      };
    }
  } else {
    // INTERIOR MODE (korpus + removable roof + equipment)
    const korpC = new MeshBuilder(1e-5);
    const korpM = new MeshBuilder(1e-5);
    const holeRoom = ensureCW(spec.roomPolyCCW);
    const outerOps = new Map(), roomOps = new Map();
    const pushOp = (m, seg, op) => { if (!seg) return; if (!m.has(seg.idx)) m.set(seg.idx, []); m.get(seg.idx).push(op); };

    // Pass-through frontal embrasure
    const sOut = findSegmentContaining(outer, embrasure.outXY[0], embrasure.outXY[1], 0.06);
    const sIn  = findSegmentContaining(holeRoom, embrasure.inXY[0], embrasure.inXY[1], 0.06);
    if (sOut && sIn) {
      const opOut = { u0: sOut.u - (embrasure.concreteOuterW / 2) / sOut.len, u1: sOut.u + (embrasure.concreteOuterW / 2) / sOut.len, z0: embrasure.z - embrasure.concreteOuterH / 2, z1: embrasure.z + embrasure.concreteOuterH / 2 };
      const opIn  = { u0: sIn.u - (embrasure.innerW / 2) / sIn.len, u1: sIn.u + (embrasure.innerW / 2) / sIn.len, z0: embrasure.z - embrasure.innerH / 2, z1: embrasure.z + embrasure.innerH / 2 };
      pushOp(outerOps, sOut, opOut);
      pushOp(roomOps,  sIn,  opIn);
      const rOut = openingRingOnSegment(sOut.a, sOut.b, opOut.u0, opOut.u1, opOut.z0, opOut.z1);
      const rInRaw = openingRingOnSegment(sIn.a, sIn.b, opIn.u0, opIn.u1, opIn.z0, opIn.z1);
      const rIn = [rInRaw[1], rInRaw[0], rInRaw[3], rInRaw[2]];
      korpC.addSteppedTunnel([rOut, rIn], false);
      const dx = sOut.b[0] - sOut.a[0], dy = sOut.b[1] - sOut.a[1];
      const dirU = [dx / sOut.len, dy / sOut.len];
      const normalIn = [-dy / sOut.len, dx / sOut.len];
      const cXY = [sOut.a[0] + sOut.u * dx, sOut.a[1] + sOut.u * dy];
      const steps = details.embrasureSteps ? embrasure.steps : [embrasure.steps[0], embrasure.steps[embrasure.steps.length - 1]];
      addSteppedEmbrasureInsert(korpM, cXY, dirU, normalIn, embrasure.z, tFront, steps, embrasure.concreteOuterW - 0.01, embrasure.concreteOuterH - 0.01, false);
    }

    // Pass-through rear doorway into entrance shaft
    const dOut = findSegmentContaining(outer, doorCenterX, spec.coords.yRearBodyOut, 0.06);
    const dIn  = findSegmentContaining(holeRoom, doorCenterX, spec.coords.yRearIn, 0.06);
    if (dOut && dIn) {
      const opOut = { u0: dOut.u - (doorOuterW / 2) / dOut.len, u1: dOut.u + (doorOuterW / 2) / dOut.len, z0: doorOuterSillZ, z1: doorOuterSillZ + doorOuterH };
      const opIn  = { u0: dIn.u - (doorOuterW / 2) / dIn.len, u1: dIn.u + (doorOuterW / 2) / dIn.len, z0: doorOuterSillZ, z1: doorOuterSillZ + doorOuterH };
      pushOp(outerOps, dOut, opOut);
      pushOp(roomOps,  dIn,  opIn);
      const rOut = openingRingOnSegment(dOut.a, dOut.b, opOut.u0, opOut.u1, opOut.z0, opOut.z1);
      const rInRaw = openingRingOnSegment(dIn.a, dIn.b, opIn.u0, opIn.u1, opIn.z0, opIn.z1);
      const rIn = [rInRaw[1], rInRaw[0], rInRaw[3], rInRaw[2]];
      korpC.addSteppedTunnel([rOut, rIn], false);
    }

    addGenericBottomStamp(korpC, outer, `LO vz. 37 — ${spec.subVariant}`, mmPerM, {
      centerX: 0.05, centerY: -1.25, maxWidthM: 1.95, maxHeightM: 0.90,
    });
    korpC.addHorizontalCap(ensureCCW(spec.roomPolyCCW), [], hFloor, true);
    korpC.addHorizontalCap(outer, [holeRoom], hKorpus, true);
    for (let i = 0; i < outer.length; i++) korpC.addVerticalWallWithOpenings(outer[i], outer[(i + 1) % outer.length], 0, hKorpus, outerOps.get(i));
    for (let i = 0; i < holeRoom.length; i++) korpC.addVerticalWallWithOpenings(holeRoom[i], holeRoom[(i + 1) % holeRoom.length], hFloor, hKorpus, roomOps.get(i));
    addEntranceWingAndSteps(korpC, spec, hKorpus);

    if (details.roofPins) {
      for (const p of spec.pins.list) korpC.addFrustum(p.x, p.y, spec.pins.r, spec.pins.r * 0.84, hKorpus - 0.02, hKorpus + spec.pins.h, 12);
    }

    // Interior equipment
    const eqMetal = new MeshBuilder(1e-5);
    const eqWood = new MeshBuilder(1e-5);
    const eqLining = new MeshBuilder(1e-5);
    const eqCrew = new MeshBuilder(1e-5);
    if (equipment.tables) {
      addGunTableAndMG(eqMetal, eqWood, embrasure.inXY, embrasure.fireDir, hFloor, mmPerM, false);
    }
    if (equipment.crates) {
      const cx = spec.coords.isLeftEntr ? +0.44 : -0.44;
      eqWood.addBox(cx - 0.24, spec.coords.yRearIn + 0.08, hFloor - 0.005, cx + 0.24, spec.coords.yRearIn + 0.38, hFloor + 0.30);
      eqWood.addBox(cx - 0.20, spec.coords.yRearIn + 0.11, hFloor + 0.29, cx + 0.20, spec.coords.yRearIn + 0.35, hFloor + 0.54);
    }
    if (equipment.lining) {
      const room = ensureCCW(spec.roomPolyCCW);
      const plankT = Math.max(0.036, 0.5 / mmPerM);
      for (let i = 0; i < room.length; i++) {
        const a = room[i], b = room[(i + 1) % room.length];
        const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
        if (len < 0.2) continue;
        const ang = Math.atan2(dy, dx), nx = -dy / len, ny = dx / len;
        // Skip front embrasure wall & rear doorway wall simplicity: line full side & bevel walls cleanly
        const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
        if (Math.abs(my - spec.coords.yFrontIn) < 0.02 || Math.abs(my - spec.coords.yRearIn) < 0.02) continue;
        for (let z = hFloor + 0.05; z + 0.10 <= hKorpus - 0.04; z += 0.24) {
          eqLining.addRotatedBox(mx + nx * plankT * 0.55, my + ny * plankT * 0.55, len - 0.08, plankT, ang, z, Math.min(z + 0.21, hKorpus - 0.04));
        }
      }
    }
    if (equipment.crew) {
      for (const p of spec.crew.positions) addSoldier1938(eqCrew, p.x, p.y, p.facing, hFloor, p.pose);
    }

    // Removable roof slab
    const roofC = new MeshBuilder(1e-5);
    const roofM = new MeshBuilder(1e-5);
    const zFillet = hTotal - rRoof;
    for (let i = 0; i < outer.length; i++) roofC.addVerticalWall(outer[i], outer[(i + 1) % outer.length], hKorpus, zFillet);
    addRoundedRoofLoft(roofC, spec.rawBodyOuter, spec.bodyCornerRadii, zFillet, hTotal, rRoof, 8, 4);
    if (details.roofPins) {
      const holeRingsCW = [];
      const rHole = spec.pins.r + spec.pins.clearR;
      const zSock = hKorpus + spec.pins.h + spec.pins.clearH;
      for (const p of spec.pins.list) {
        const rc = [];
        for (let k = 0; k < 12; k++) { const a = (2 * Math.PI * k) / 12; rc.push([p.x + rHole * Math.cos(a), p.y + rHole * Math.sin(a)]); }
        const rcw = ensureCW(rc);
        holeRingsCW.push(rcw);
        for (let k = 0; k < 12; k++) roofC.addVerticalWall(rcw[k], rcw[(k + 1) % 12], hKorpus, zSock);
        roofC.addHorizontalCap(rc, [], zSock, false);
      }
      roofC.addHorizontalCap(outer, holeRingsCW, hKorpus, false);
    } else {
      roofC.addHorizontalCap(outer, [], hKorpus, false);
    }
    if (details.periscopes) addPeriscopesGeneric(roofM, spec.periscopes, hTotal, details.grassMound);

    let roofGrass = null;
    if (details.grassMound) {
      roofGrass = new MeshBuilder(1e-5);
      addRoofGrassCap(roofGrass, spec.rawBodyOuter, spec.bodyCornerRadii, hTotal, rRoof, 0.06, 0.14, 4);
    }
    let mound = null;
    if (details.earthMound) {
      mound = new MeshBuilder(1e-5);
      addSideBevelMound(mound, spec);
    }

    const korpusBare = mergeAll([korpC, korpM]);
    const equipOnly  = mergeAll([eqMetal, eqWood, eqLining, eqCrew]);
    const korpusFull = mergeAll([korpC, korpM, eqMetal, eqWood, eqLining, eqCrew]);
    const roofFull   = mergeAll([roofC, roofM]);

    parts.korpus = {
      label: 'Korpus (interiér)',
      mesh: korpusBare,
      combinedMesh: korpusFull,
      qa: korpusBare.verifyManifold(),
      combinedQa: korpusFull.verifyManifold(),
      submeshes: [
        { key: 'concrete', color: MATERIAL_COLORS.concrete, positionsMm: korpC.toPositionArray(mmPerM) },
        ...(korpM.faces.length ? [{ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: korpM.toPositionArray(mmPerM) }] : []),
      ],
    };
    const eqSubs = [];
    if (eqLining.faces.length) eqSubs.push({ key: 'woodLining', color: MATERIAL_COLORS.woodLining, positionsMm: eqLining.toPositionArray(mmPerM) });
    if (eqWood.faces.length)   eqSubs.push({ key: 'woodFurniture', color: MATERIAL_COLORS.woodFurniture, positionsMm: eqWood.toPositionArray(mmPerM) });
    if (eqMetal.faces.length)  eqSubs.push({ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: eqMetal.toPositionArray(mmPerM) });
    if (eqCrew.faces.length)   eqSubs.push({ key: 'crew', color: MATERIAL_COLORS.crew, positionsMm: eqCrew.toPositionArray(mmPerM) });
    if (eqSubs.length) parts.equipment = { label: 'Vnitřní vybavení', mesh: equipOnly, qa: equipOnly.verifyManifold(), submeshes: eqSubs };

    const roofSubs = [{ key: 'concreteRoof', color: MATERIAL_COLORS.concreteRoof, positionsMm: roofC.toPositionArray(mmPerM) }];
    if (roofM.faces.length) roofSubs.push({ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: roofM.toPositionArray(mmPerM) });
    if (roofGrass) roofSubs.push({ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: roofGrass.toPositionArray(mmPerM) });
    parts.strecha = { label: 'Střecha (oddělávací)', mesh: roofFull, qa: roofFull.verifyManifold(), submeshes: roofSubs };
    if (roofGrass) parts.grass = { label: 'Trávník na stropnici', mesh: roofGrass, qa: roofGrass.verifyManifold(), attachedToRoof: true, submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: roofGrass.toPositionArray(mmPerM) }] };
    if (mound) parts.mound = { label: 'Boční zához zkosení (samostatný díl)', mesh: mound, qa: mound.verifyManifold(), submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: mound.toPositionArray(mmPerM) }] };
  }

  return { spec, parts };
}

export function renderLO37CPlanSVG(spec) {
  const W = 760, H = 470, s = 82, cx = W / 2 - 15, cyFront = 130;
  const map = (x, y) => [cx + x * s, cyFront - y * s];
  const { wBody, wInt, dTotal, dBody, dInt, tFront, tSide, tRear, tBevel, doorOuterW } = spec.dimsM;
  const { halfWBody, yFrontOut, yFrontIn, yRearIn, yRearBodyOut, yRearExtOut, isLeftEntr, doorCenterX, shaftWallT } = spec.coords;
  const { embrasure, periscopes } = spec;
  const el = [];
  el.push(`<rect width="${W}" height="${H}" fill="#12161c"/>`, `<rect width="${W}" height="${H}" fill="url(#grid-plan)"/>`);
  el.push(`<text x="18" y="24" fill="#e8e6e3" font-size="13" font-weight="600" font-family="Inter, sans-serif">PŮDORYS — ${spec.name}</text>`);
  el.push(`<text x="18" y="40" fill="#8f9aa8" font-size="10" font-family="JetBrains Mono, monospace">Měřítko 1:${spec.scaleDenom} · 1 m = ${spec.mmPerM.toFixed(2)} mm · Pramen: [Denkschrift OKH 1941 — C1/C2]</text>`);
  el.push(`<text x="${cx}" y="62" text-anchor="middle" fill="#d97762" font-size="10.5" font-weight="600">▲ SMĚR PALBY (ČELNÍ STŘÍLNA 60°) ▲</text>`);

  // Main concrete body + rear entrance L-wing
  el.push(`<path d="${ptsToPath(spec.bodyOuterRing, map)} ${ptsToPath(spec.roomPolyCCW, map)}" fill="url(#hatch-plan)" fill-rule="evenodd" stroke="#d9a441" stroke-width="1.8"/>`);
  el.push(`<path d="${ptsToPath(spec.entrLWallCCW, map)}" fill="url(#hatch-plan)" stroke="#d9a441" stroke-width="1.6"/>`);
  el.push(`<path d="${ptsToPath(spec.roomPolyCCW, map)}" fill="#171c24" fill-opacity="0.78" stroke="#8a95a5" stroke-width="1.1"/>`);

  // 3 entrance steps
  const stepX0 = isLeftEntr ? -halfWBody + tSide : +0.16;
  const stepX1 = isLeftEntr ? -0.16 : +halfWBody - tSide;
  for (let i = 1; i <= 3; i++) {
    const xSt = stepX0 + ((stepX1 - stepX0) * i) / 3;
    const [sx, sy0] = map(xSt, yRearExtOut + shaftWallT);
    const [, sy1] = map(xSt, yRearBodyOut);
    el.push(`<line x1="${sx.toFixed(1)}" y1="${sy0.toFixed(1)}" x2="${sx.toFixed(1)}" y2="${sy1.toFixed(1)}" stroke="#d9a441" stroke-width="1.1"/>`);
  }

  // Frontal 60° firing cone & stepped embrasure
  const [ex, eyOut] = map(embrasure.x, yFrontOut);
  const [, eyIn] = map(embrasure.x, yFrontIn);
  el.push(`<rect x="${(ex - embrasure.concreteOuterW * s / 2).toFixed(1)}" y="${eyOut.toFixed(1)}" width="${(embrasure.concreteOuterW * s).toFixed(1)}" height="${(eyIn - eyOut).toFixed(1)}" fill="#12161c" stroke="#6b9ac4" stroke-width="1.2"/>`);
  const coneLen = 1.15 * s;
  const x1 = ex - coneLen * Math.sin(Math.PI / 6), y1 = eyOut - coneLen * Math.cos(Math.PI / 6);
  const x2 = ex + coneLen * Math.sin(Math.PI / 6), y2 = y1;
  el.push(`<path d="M ${ex.toFixed(1)},${eyOut.toFixed(1)} L ${x1.toFixed(1)},${y1.toFixed(1)} A ${coneLen.toFixed(1)},${coneLen.toFixed(1)} 0 0,1 ${x2.toFixed(1)},${y2.toFixed(1)} Z" fill="rgba(107,154,196,0.10)" stroke="#6b9ac4" stroke-width="1" stroke-dasharray="4,3"/>`);
  el.push(`<text x="${ex.toFixed(1)}" y="${(y1 - 6).toFixed(1)}" text-anchor="middle" fill="#6b9ac4" font-size="9.5" font-family="JetBrains Mono, monospace">60°</text>`);

  // Rear doorway
  const [dL, dTop] = map(doorCenterX - doorOuterW / 2, yRearIn);
  const [dR, dBot] = map(doorCenterX + doorOuterW / 2, yRearBodyOut);
  el.push(`<rect x="${dL.toFixed(1)}" y="${dTop.toFixed(1)}" width="${(dR - dL).toFixed(1)}" height="${(dBot - dTop).toFixed(1)}" fill="#171c24" stroke="#8a95a5" stroke-width="1"/>`);

  // Periscope
  if (spec.opts.details.periscopes) {
    for (const p of periscopes) {
      const [px, py] = map(p.x, p.y);
      el.push(`<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="5" fill="none" stroke="#d9a441" stroke-width="1.2" stroke-dasharray="2,2"/>`);
      el.push(`<text x="${px.toFixed(1)}" y="${(py - 8).toFixed(1)}" text-anchor="middle" fill="#d9a441" font-size="8" font-family="JetBrains Mono, monospace">R246</text>`);
    }
  }

  // Dimensions
  const [bL, yTop] = map(-halfWBody, yFrontOut);
  const [bR, yBotBody] = map(+halfWBody, yRearBodyOut);
  const [, yBotExt] = map(0, yRearExtOut);
  el.push(dimLineH(bL, bR, yBotExt + 28, `šířka ${fmtDual(wBody, spec)} (interiér ${fmtM(wInt)} m)`, yBotExt));
  el.push(dimLineV(bR + 28, yTop, yBotBody, `tělo ${fmtM(dBody)} m`, bR, '#6b9ac4'));
  el.push(dimLineV(bR + 60, yTop, yBotExt, fmtDual(dTotal, spec), bR, '#d9a441'));
  el.push(`<text x="18" y="${H - 14}" fill="#8f9aa8" font-size="9.5" font-family="Inter, sans-serif">Stěny: čelo ${fmtM(tFront)} · zkosení ${fmtM(tBevel)} · boky/týl ${fmtM(tSide)} m · interiér ${fmtM(wInt)}×${fmtM(dInt)} m · 1× LK vz. 26</text>`);

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Půdorys ${spec.name}">${svgDefs('plan')}${el.join('\n')}</svg>`;
}

export function renderLO37CSection1SVG(spec) {
  const W = 760, H = 390, s = 68, cx = W / 2 - 15, yGround = 304;
  const map = (x, z) => [cx + x * s, yGround - z * s];
  const { wBody, wInt, hFloor, hInt, hRoof, hKorpus, hTotal, rRoof } = spec.dimsM;
  const halfW = wBody / 2, halfWIn = wInt / 2;
  const el = [];
  el.push(`<rect width="${W}" height="${H}" fill="#12161c"/>`, `<rect width="${W}" height="${H}" fill="url(#grid-sec1)"/>`);
  el.push(`<text x="18" y="24" fill="#e8e6e3" font-size="13" font-weight="600" font-family="Inter, sans-serif">PODÉLNÝ ŘEZ I–I' — ${spec.name}</text>`);
  el.push(`<text x="18" y="40" fill="#8f9aa8" font-size="10" font-family="JetBrains Mono, monospace">Světlá výška ${fmtM(hInt)} m · Podlaha ${fmtM(hFloor)} m · Strop ${fmtM(hRoof)} m (r=${Math.round(rRoof * 100)} cm)</text>`);
  el.push(`<line x1="20" y1="${yGround}" x2="${W - 20}" y2="${yGround}" stroke="#4e5968" stroke-width="1" stroke-dasharray="6,3"/>`);

  const [bL, yTop] = map(-halfW, hTotal), [bR, yBot] = map(+halfW, 0), [, yFil] = map(0, hTotal - rRoof);
  const rPx = rRoof * s;
  const bodyPath = `M ${bL.toFixed(1)},${yBot.toFixed(1)} L ${bL.toFixed(1)},${yFil.toFixed(1)} A ${rPx.toFixed(1)},${rPx.toFixed(1)} 0 0,1 ${(bL + rPx).toFixed(1)},${yTop.toFixed(1)} L ${(bR - rPx).toFixed(1)},${yTop.toFixed(1)} A ${rPx.toFixed(1)},${rPx.toFixed(1)} 0 0,1 ${bR.toFixed(1)},${yFil.toFixed(1)} L ${bR.toFixed(1)},${yBot.toFixed(1)} Z`;
  el.push(`<path d="${bodyPath}" fill="url(#hatch-sec1)" stroke="#d9a441" stroke-width="1.8"/>`);
  const [iL, yCeil] = map(-halfWIn, hKorpus), [iR, yFl] = map(+halfWIn, hFloor);
  el.push(`<rect x="${iL.toFixed(1)}" y="${yCeil.toFixed(1)}" width="${(iR - iL).toFixed(1)}" height="${(yFl - yCeil).toFixed(1)}" fill="#141920" stroke="#8a95a5" stroke-width="1.1"/>`);
  if (spec.opts.mode === 'interior') el.push(`<line x1="${(bL - 10).toFixed(1)}" y1="${yCeil.toFixed(1)}" x2="${(bR + 10).toFixed(1)}" y2="${yCeil.toFixed(1)}" stroke="#e07a5f" stroke-width="1.2" stroke-dasharray="6,3"/>`);
  el.push(dimLineV(bR + 24, yFl, yBot, fmtM(hFloor), bR, '#9aa5b4'));
  el.push(dimLineV(bR + 24, yCeil, yFl, fmtM(hInt), bR, '#9aa5b4'));
  el.push(dimLineV(bR + 24, yTop, yCeil, fmtM(hRoof), bR, '#9aa5b4'));
  el.push(dimLineV(bR + 58, yTop, yBot, fmtDual(hTotal, spec), bR, '#d9a441'));
  el.push(dimLineH(bL, bR, yGround + 28, `šířka těla ${fmtDual(wBody, spec)}`, yGround));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Řez I-I' ${spec.name}">${svgDefs('sec1')}${el.join('\n')}</svg>`;
}

export function renderLO37CSection2SVG(spec) {
  const W = 760, H = 390, s = 68, xFront = 220, yGround = 304;
  const map = (yModel, z) => [xFront + (-yModel) * s, yGround - z * s];
  const { dTotal, dBody, tFront, tRear, hFloor, hInt, hRoof, hKorpus, hTotal, rRoof, doorOuterH, doorOuterSillZ } = spec.dimsM;
  const { yFrontIn, yRearIn, yRearBodyOut, yRearExtOut } = spec.coords;
  const el = [];
  el.push(`<rect width="${W}" height="${H}" fill="#12161c"/>`, `<rect width="${W}" height="${H}" fill="url(#grid-sec2)"/>`);
  el.push(`<text x="18" y="24" fill="#e8e6e3" font-size="13" font-weight="600" font-family="Inter, sans-serif">PŘÍČNÝ ŘEZ II–II' — ${spec.name}</text>`);
  el.push(`<text x="18" y="40" fill="#8f9aa8" font-size="10" font-family="JetBrains Mono, monospace">Čelní střílna LK vz. 26 → střelecká místnost → vchod se 3 schody</text>`);
  el.push(`<line x1="20" y1="${yGround}" x2="${W - 20}" y2="${yGround}" stroke="#4e5968" stroke-width="1" stroke-dasharray="6,3"/>`);

  const [xRearBody, yTop] = map(yRearBodyOut, hTotal), [, yFil] = map(0, hTotal - rRoof);
  const [xRearExt] = map(yRearExtOut, 0);
  const rPx = rRoof * s;
  const bodyPath = `M ${xFront.toFixed(1)},${yGround.toFixed(1)} L ${xFront.toFixed(1)},${yFil.toFixed(1)} A ${rPx.toFixed(1)},${rPx.toFixed(1)} 0 0,1 ${(xFront + rPx).toFixed(1)},${yTop.toFixed(1)} L ${(xRearBody - rPx).toFixed(1)},${yTop.toFixed(1)} A ${rPx.toFixed(1)},${rPx.toFixed(1)} 0 0,1 ${xRearBody.toFixed(1)},${yFil.toFixed(1)} L ${xRearBody.toFixed(1)},${yGround.toFixed(1)} Z`;
  el.push(`<path d="${bodyPath}" fill="url(#hatch-sec2)" stroke="#d9a441" stroke-width="1.8"/>`);
  // Rear entrance L-wing silhouette
  const [, yKorp] = map(0, hKorpus), [, yFl] = map(0, hFloor);
  el.push(`<rect x="${xRearBody.toFixed(1)}" y="${yKorp.toFixed(1)}" width="${(xRearExt - xRearBody).toFixed(1)}" height="${(yGround - yKorp).toFixed(1)}" fill="rgba(45,54,67,0.45)" stroke="#8a95a5" stroke-width="1.1" stroke-dasharray="4,2"/>`);

  const [xFIn] = map(yFrontIn, 0), [xRIn] = map(yRearIn, 0);
  el.push(`<rect x="${xFIn.toFixed(1)}" y="${yKorp.toFixed(1)}" width="${(xRIn - xFIn).toFixed(1)}" height="${(yFl - yKorp).toFixed(1)}" fill="#141920" stroke="#8a95a5" stroke-width="1.1"/>`);
  // Embrasure cutout in front wall
  const [, yE1] = map(0, spec.embrasure.z + spec.embrasure.concreteOuterH / 2);
  const [, yE2] = map(0, spec.embrasure.z - spec.embrasure.concreteOuterH / 2);
  el.push(`<rect x="${xFront.toFixed(1)}" y="${yE1.toFixed(1)}" width="${(xFIn - xFront).toFixed(1)}" height="${(yE2 - yE1).toFixed(1)}" fill="#141920" stroke="#6b9ac4" stroke-width="1.2"/>`);
  // Doorway cutout
  const [, yD1] = map(0, doorOuterSillZ + doorOuterH), [, yD2] = map(0, doorOuterSillZ);
  el.push(`<rect x="${xRIn.toFixed(1)}" y="${yD1.toFixed(1)}" width="${(xRearBody - xRIn).toFixed(1)}" height="${(yD2 - yD1).toFixed(1)}" fill="#141920" stroke="#e8e6e3" stroke-width="1.1"/>`);

  el.push(dimLineH(xFront, xRearBody, yGround + 24, `tělo ${fmtM(dBody)} m`, yGround, '#6b9ac4'));
  el.push(dimLineH(xFront, xRearExt, yGround + 52, `celková hloubka ${fmtDual(dTotal, spec)}`, yGround, '#d9a441'));
  el.push(dimLineV(xRearExt + 28, yTop, yGround, fmtDual(hTotal, spec), xRearBody, '#d9a441'));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Řez II-II' ${spec.name}">${svgDefs('sec2')}${el.join('\n')}</svg>`;
}
