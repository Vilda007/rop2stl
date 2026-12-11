// lo37-d.js — Parametric SSOT + Watertight 3D Builder + CAD SVG Blueprints for LO vz. 37 typ D (D1 / D2 · N / Z).
// Primary source: Denkschrift OKH 1941 (data/sources/plany/lo37-typ-c-d.jpg, bottom drawing).
//   - Single-embrasure flanking pillbox for guarding fortress entrances & heavy casemate intervals (~4.6 % of LO vz. 37).
//   - Exact Denkschrift N dims: 4.75 × 3.85 m, interior depth 2.75 m, walls 0.60 (embrasure) / 0.80 (sides+bevel) / 0.50 (rear),
//     full baffled entrance vestibule (0.65 m R238 + R241A + R239), R244 ventilator, R246 periscope.
//   - D1 (shield bevel left) / D2 (exact X-mirror, shield bevel right) × N / Z.

import { MeshBuilder, ensureCCW, ensureCW, addLegoFloorTop } from '../geometry/polygon-ops.js?v=202612111800';
import {
  MATERIAL_COLORS, mergeAll, findSegmentContaining, openingRingOnSegment, centeredRectRing,
  roundPolygonCorners, addSteppedEmbrasureInsert, addRoundedRoofLoft, addRoofGrassCap,
  periscopeCutouts, computeRoofLegoStuds, addKorpusTopRimWithJoints, addRoofBottomWithJoints,
  computeDoorHingeMetrics, addRobustDoorHingeMount, buildGenericArticulatedDoors,
  addPeriscopesGeneric, addGunTableAndMG, addSoldier1938, addGenericBottomStamp,
  fmtM, fmtDual, ptsToPath, svgDefs, dimLineH, dimLineV,
} from '../mesh/lo-shared.js?v=202612112300';

export const LO37_D_SWITCHERS = [
  {
    key: 'side',
    label: 'Orientace objektu (D1 / D2)',
    options: [
      { value: 'D1', label: 'D1 (zkosené krytí vlevo)' },
      { value: 'D2', label: 'D2 (zkosené krytí vpravo)' },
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
];

function mirrorRingX(ring) { return ensureCCW(ring.map(p => [-p[0], p[1]])); }
function mirrorMeshX(mb) {
  if (!mb || !mb.faces.length) return mb;
  const out = new MeshBuilder(mb.eps || 1e-5);
  for (const [a, b, c] of mb.faces) {
    const va = mb.verts[a], vb = mb.verts[b], vc = mb.verts[c];
    out.addTri(out.addVertex(-va[0], va[1], va[2]), out.addVertex(-vc[0], vc[1], vc[2]), out.addVertex(-vb[0], vb[1], vb[2]));
  }
  return out;
}

export function computeLO37DSpec(userOpts = {}) {
  const side = userOpts.side === 'D2' ? 'D2' : 'D1';
  const mirrored = side === 'D2';
  const isZ = userOpts.provedeni === 'Z';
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
    ventilator: true,
    lining: false,
    crates: false,
    crew: false,
    ...(userOpts.equipment || {}),
  };
  if (userOpts.lego) for (const k of Object.keys(equipment)) equipment[k] = false; // LEGO studs: vybavení na podlaze kolizní

  // Exact Denkschrift 1941 dimensions (lo37-typ-c-d.jpg bottom drawing)
  const tFront = isZ ? 0.80 : 0.60;   // wall with 60° R245 embrasure
  const tSideL = isZ ? 1.10 : 0.80;   // thick shield wall & bevel on left
  const tSideR = isZ ? 1.00 : 0.80;   // right wall
  const tRear  = isZ ? 0.80 : 0.50;
  const wInt = 3.15;
  const dInt = 2.75;                  // exact 2.75 m on Denkschrift!
  const wBody = wInt + tSideL + tSideR; // 4.75 m (N) / 5.25 m (Z)
  const dTotal = tFront + dInt + tRear; // 3.85 m (N) / 4.35 m (Z)
  const hFloor = 0.50, hInt = 2.00, hRoof = isZ ? 1.00 : 0.60;
  const hKorpus = hFloor + hInt;
  const hTotal = hKorpus + hRoof;
  const rRoof = isZ ? 0.50 : 0.36;

  const halfW = wBody / 2;
  const xIntL = -halfW + tSideL;
  const xIntR = +halfW - tSideR;
  const yFrontOut = 0.00;
  const yFrontIn = -tFront;
  const yRearIn = yFrontIn - dInt;
  const yRearOut = yRearIn - tRear;

  // Pronounced 45° front-left protective bevel (exact silhouette of Denkschrift D!)
  const rawOuterD1 = ensureCCW([
    [-halfW, yRearOut],
    [+halfW, yRearOut],
    [+halfW, yFrontOut],
    [-halfW + 1.45, yFrontOut],
    [-halfW, -1.65],
  ]);
  const outerRadii = [0.22, 0.22, 0.28, 0.24, 0.24];
  const outerRingD1 = roundPolygonCorners(rawOuterD1, outerRadii, 4);

  // Vestibule + inner baffle in lower-center/left (matching Denkschrift D exactly!)
  const xVestL = -0.78, xVestR = +0.02;
  const yVestFront = yRearIn + 0.95;
  const yBaffleFront = yVestFront + 0.45;
  const xPierL = xVestL - 0.32; // thin R239 wall on left of vestibule (door swings LEFT into beveled room!)
  const xPierR = xVestR + 0.42;

  const roomPolyD1 = ensureCCW([
    [xIntL, yRearIn],
    [xPierL, yRearIn],
    [xPierL, yVestFront + 0.04],
    [xPierL - 0.10, yVestFront + 0.04],
    [xPierL - 0.10, yBaffleFront],
    [xPierR, yBaffleFront],
    [xPierR, yRearIn],
    [xIntR, yRearIn],
    [xIntR, yFrontIn],
    [xIntL + 1.08, yFrontIn],
    [xIntL, yFrontIn - 1.25],
  ]);

  const vestPolyD1 = ensureCCW([
    [xVestL, yRearIn],
    [xVestR, yRearIn],
    [xVestR, yVestFront],
    [xVestL, yVestFront],
  ]);

  const xEmbr = +0.35;
  const zEmbrAxis = hFloor + 1.30;
  const embrasure = {
    outXY: [xEmbr, yFrontOut],
    inXY:  [xEmbr, yFrontIn],
    fireDir: [0, 1],
    wallT: tFront,
    z: zEmbrAxis,
    concreteOuterW: 0.74, concreteOuterH: 0.58, innerW: 0.52, innerH: 0.44,
    steps: [
      { d: 0.00, w: 0.66, h: 0.50 },
      { d: 0.16, w: 0.52, h: 0.39 },
      { d: 0.33, w: 0.39, h: 0.30 },
      { d: 0.50, w: 0.27, h: 0.22 },
      { d: 0.66, w: 0.16, h: 0.15 },
    ],
  };

  const doorOuterW = 0.65, doorOuterH = 1.56, doorOuterSillZ = hFloor + 0.18;
  const doorInnerW = 0.60, doorInnerH = 1.50, doorInnerSillZ = hFloor + 0.14;
  const xEntrCenter = (xVestL + xVestR) / 2;

  const periscopes = [
    { x: xEmbr + 0.72, y: yFrontIn - 0.48, r: Math.max(0.075, 0.65 / mmPerM) },
  ];

  const pins = {
    r: Math.min(0.12, Math.max(0.09, 1.0 / mmPerM)),
    h: Math.min(0.24, Math.max(0.15, 2.2 / mmPerM)),
    clearR: 0.26 / mmPerM, clearH: 0.32 / mmPerM,
    list: [
      { x: +halfW - tSideR * 0.48, y: -0.55 },
      { x: +halfW - tSideR * 0.48, y: yRearOut + 0.45 },
      { x: -halfW + tSideL * 0.48, y: yRearOut + 0.45 },
      { x: -halfW + tSideL * 0.48, y: -1.85 },
    ],
  };

  const crew = {
    count: 3,
    positions: [
      { role: 'střelec R245', pose: 'gunner', x: xEmbr, y: yFrontIn - 0.88, facing: Math.PI / 2 },
      { role: 'velitel / pozorovatel', pose: 'commander', x: xEmbr + 0.72, y: yFrontIn - 1.05, facing: Math.PI / 2 },
      { role: 'obsluha ventilátoru', pose: 'loader', x: -0.35, y: yBaffleFront + 0.48, facing: -Math.PI / 2 },
    ],
  };

  const warnings = [];
  if (tRear * mmPerM < 2.0) warnings.push(`Tenká týlní stěna (${(tRear * mmPerM).toFixed(2)} mm v 1:${scaleDenom}) — doporučeno SLA nebo Exteriér.`);

  return {
    id: `lo37-${side.toLowerCase()}`,
    engine: 'lo37-d',
    name: `LO vz. 37 — typ ${side} (${isZ ? 'Z' : 'N'})`,
    side, isZ, mirrored, scaleDenom, mmPerM,
    opts: {
      mode, scaleDenom, provedeni: isZ ? 'Z' : 'N', side, details, equipment,
      lego: !!userOpts.lego,
      grilleOpenDeg: Number(userOpts.grilleOpenDeg) || 0,
      doorOpenDeg: Number(userOpts.doorOpenDeg) || 0,
    },
    dimsM: {
      wEars: wBody, wBody, wInt, dTotal, dInt,
      tFront, tSide: tSideL, tSideR, tRear,
      hFloor, hInt, hRoof, hKorpus, hTotal, rRoof,
      doorOuterW, doorOuterH, doorOuterSillZ, doorInnerW, doorInnerH, doorInnerSillZ,
    },
    dimsMm: {
      wEars: +(wBody * mmPerM).toFixed(1),
      wBody: +(wBody * mmPerM).toFixed(1),
      wInt:  +(wInt * mmPerM).toFixed(1),
      dTotal: +(dTotal * mmPerM).toFixed(1),
      dInt:   +(dInt * mmPerM).toFixed(1),
      tFront: +(tFront * mmPerM).toFixed(1),
      tSide:  +(tSideL * mmPerM).toFixed(1),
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
      halfW, xIntL, xIntR, yFrontOut, yFrontIn, yRearIn, yRearOut,
      xVestL, xVestR, yVestFront, yBaffleFront, xPierL, xPierR, xEntrCenter,
    },
    rawOuterD1, outerRadii, outerRingD1, roomPolyD1, vestPolyD1,
    embrasure, periscopes, pins, crew, warnings,
    doorsRecommended: scaleDenom <= 100,
    doors: (() => {
      const m = computeDoorHingeMetrics(mmPerM);
      const wallClr = Math.max(0.055, m.rIn + 0.015);
      return {
        metrics: m,
        pivotR: m.pivotR, socketClearR: m.socketClearR, barR: m.barR,
        r238Pivot: {
          x: xEntrCenter + doorOuterW / 2 + 0.015,
          y: yRearIn + wallClr,
          zBot: doorOuterSillZ + 0.015,
          zTop: doorOuterSillZ + doorOuterH - 0.015,
          anchorDir: [0, -1],
          anchorReach: wallClr + 0.08,
          closedAngle: Math.PI,
          swingSign: -1,
        },
        r239Pivot: {
          x: xPierL - wallClr,
          y: yVestFront - 0.056,
          zBot: doorInnerSillZ + 0.015,
          zTop: doorInnerSillZ + doorInnerH - 0.015,
          anchorDir: [+1, 0],
          anchorReach: wallClr + 0.08,
          closedAngle: -Math.PI / 2,
          swingSign: -1,
          handleSide: -1,
        },
      };
    })(),
    variant: { id: side, angleDeg: 60 },
  };
}

function addTypeDBevelMound(moundMb, spec) {
  // Protective earth mound hugging the thick left shield wall & 45° bevel (leaving embrasure +Y & rear entrance open!)
  const { hTotal, rRoof } = spec.dimsM;
  const { halfW, yRearOut } = spec.coords;
  const zMax = hTotal - rRoof;
  const run = zMax * 1.45;
  const layers = 12;
  const rings = [];
  for (let i = 0; i <= layers; i++) {
    const t = i / layers;
    const z = zMax * Math.sin(t * Math.PI * 0.5);
    const sp = run * Math.pow(1 - t, 1.2);
    const xOut = -halfW - 0.02 - sp;
    const xIn = -halfW - 0.015;
    const yRear = yRearOut + 0.25 + 0.35 * t;
    const xBev = -halfW + 1.25 - sp * 0.45;
    const yBev = -0.15 - 0.25 * t;
    rings.push({
      z,
      pts: ensureCCW([
        [xOut, yRear],
        [xIn, yRear],
        [xIn, -1.65],
        [-halfW + 1.30, yBev],
        [xBev, yBev],
        [xOut, -1.55],
      ]),
    });
  }
  moundMb.addLoft(rings, true, true);
}

export function buildLO37DModel(spec) {
  const { mmPerM, mirrored } = spec;
  const { hFloor, hKorpus, hTotal, rRoof, tFront, tRear, doorOuterW, doorOuterH, doorOuterSillZ, doorInnerW, doorInnerH, doorInnerSillZ } = spec.dimsM;
  const { xEntrCenter, yRearOut, yRearIn, yVestFront, xVestL, xPierL } = spec.coords;
  const { embrasure, details, equipment } = { embrasure: spec.embrasure, details: spec.opts.details, equipment: spec.opts.equipment };
  const outer = ensureCCW(spec.outerRingD1);
  const maybeMirror = (mb) => (mirrored && mb ? mirrorMeshX(mb) : mb);
  const parts = {};
  const stampLabel = `LO vz. 37 — ${spec.side} - ${spec.isZ ? 'Z' : 'N'}`;

  if (spec.opts.mode === 'exterior') {
    const concrete = new MeshBuilder(1e-5);
    const metal = new MeshBuilder(1e-5);
    const zWallTop = hTotal - rRoof;
    const ops = new Map();
    const pushOp = (seg, op) => { if (!seg) return; if (!ops.has(seg.idx)) ops.set(seg.idx, []); ops.get(seg.idx).push(op); };

    const segFront = findSegmentContaining(outer, embrasure.outXY[0], embrasure.outXY[1], 0.08);
    if (segFront) {
      const du = (embrasure.concreteOuterW / 2) / segFront.len;
      const op = { u0: segFront.u - du, u1: segFront.u + du, z0: embrasure.z - embrasure.concreteOuterH / 2, z1: embrasure.z + embrasure.concreteOuterH / 2 };
      pushOp(segFront, op);
      const r0 = openingRingOnSegment(segFront.a, segFront.b, op.u0, op.u1, op.z0, op.z1);
      const dx = segFront.b[0] - segFront.a[0], dy = segFront.b[1] - segFront.a[1];
      const dirU = [dx / segFront.len, dy / segFront.len], normalIn = [-dy / segFront.len, dx / segFront.len];
      const cXY = [segFront.a[0] + segFront.u * dx, segFront.a[1] + segFront.u * dy];
      const r1 = centeredRectRing(cXY, dirU, normalIn, tFront * 0.85, embrasure.concreteOuterW - 0.02, embrasure.z, embrasure.concreteOuterH - 0.02);
      concrete.addSteppedTunnel([r0, r1], true);
      const steps = details.embrasureSteps ? embrasure.steps : [embrasure.steps[0], embrasure.steps[embrasure.steps.length - 1]];
      addSteppedEmbrasureInsert(metal, cXY, dirU, normalIn, embrasure.z, tFront, steps, embrasure.concreteOuterW - 0.01, embrasure.concreteOuterH - 0.01, true);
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

    const pCuts = periscopeCutouts(spec.periscopes, mmPerM, details.periscopes);
    const roofLegoPts = spec.opts.lego ? computeRoofLegoStuds(spec.rawOuterD1, spec.outerRadii, rRoof, 0.08, 4, mmPerM, pCuts) : [];
    const roofLegoOpts = spec.opts.lego ? { lego: true, mmPerM, studPts: roofLegoPts } : null;
    if (!mirrored) addGenericBottomStamp(concrete, outer, stampLabel, mmPerM, { centerX: 0.25, centerY: -2.0, maxWidthM: 3.1, maxHeightM: 1.2 });
    for (let i = 0; i < outer.length; i++) concrete.addVerticalWallWithOpenings(outer[i], outer[(i + 1) % outer.length], 0, zWallTop, ops.get(i));
    addRoundedRoofLoft(concrete, spec.rawOuterD1, spec.outerRadii, zWallTop, hTotal, rRoof, 8, 4, roofLegoOpts);
    if (details.periscopes) addPeriscopesGeneric(metal, spec.periscopes, hTotal, details.grassMound, roofLegoOpts);

    const fC = maybeMirror(concrete);
    if (mirrored) addGenericBottomStamp(fC, mirrorRingX(outer), stampLabel, mmPerM, { centerX: -0.25, centerY: -2.0, maxWidthM: 3.1, maxHeightM: 1.2 });
    const fM = maybeMirror(metal);
    const printable = mergeAll([fC, fM]);
    parts.exterior = {
      label: 'Exteriér (1 díl)', mesh: printable, qa: printable.verifyManifold(),
      submeshes: [
        { key: 'concrete', color: MATERIAL_COLORS.concrete, positionsMm: fC.toPositionArray(mmPerM) },
        ...(fM.faces.length ? [{ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: fM.toPositionArray(mmPerM) }] : []),
      ],
    };
    if (details.grassMound) {
      const grass = new MeshBuilder(1e-5);
      addRoofGrassCap(grass, spec.rawOuterD1, spec.outerRadii, hTotal, rRoof, 0.08, 0.14, 4, pCuts, roofLegoOpts);
      const fg = maybeMirror(grass);
      parts.grass = { label: 'Terénní zához (tráva)', mesh: fg, qa: fg.verifyManifold(), submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: fg.toPositionArray(mmPerM) }] };
    }
    if (details.earthMound) {
      const mound = new MeshBuilder(1e-5);
      addTypeDBevelMound(mound, spec);
      const fm = maybeMirror(mound);
      parts.mound = { label: 'Boční zához zkosení (samostatný díl)', mesh: fm, qa: fm.verifyManifold(), submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: fm.toPositionArray(mmPerM) }] };
    }
  } else {
    const korpC = new MeshBuilder(1e-5);
    const korpM = new MeshBuilder(1e-5);
    const holeRoom = ensureCW(spec.roomPolyD1);
    const holeVest = ensureCW(spec.vestPolyD1);
    const outerOps = new Map(), roomOps = new Map(), vestOps = new Map();
    const pushOp = (m, seg, op) => { if (!seg) return; if (!m.has(seg.idx)) m.set(seg.idx, []); m.get(seg.idx).push(op); };

    // Main embrasure pass-through
    const sOut = findSegmentContaining(outer, embrasure.outXY[0], embrasure.outXY[1], 0.08);
    const sIn  = findSegmentContaining(holeRoom, embrasure.inXY[0], embrasure.inXY[1], 0.08);
    if (sOut && sIn) {
      const opOut = { u0: sOut.u - (embrasure.concreteOuterW / 2) / sOut.len, u1: sOut.u + (embrasure.concreteOuterW / 2) / sOut.len, z0: embrasure.z - embrasure.concreteOuterH / 2, z1: embrasure.z + embrasure.concreteOuterH / 2 };
      const opIn  = { u0: sIn.u - (embrasure.innerW / 2) / sIn.len, u1: sIn.u + (embrasure.innerW / 2) / sIn.len, z0: embrasure.z - embrasure.innerH / 2, z1: embrasure.z + embrasure.innerH / 2 };
      pushOp(outerOps, sOut, opOut); pushOp(roomOps, sIn, opIn);
      const rOut = openingRingOnSegment(sOut.a, sOut.b, opOut.u0, opOut.u1, opOut.z0, opOut.z1);
      const rInRaw = openingRingOnSegment(sIn.a, sIn.b, opIn.u0, opIn.u1, opIn.z0, opIn.z1);
      korpC.addSteppedTunnel([rOut, [rInRaw[1], rInRaw[0], rInRaw[3], rInRaw[2]]], false);
      const dx = sOut.b[0] - sOut.a[0], dy = sOut.b[1] - sOut.a[1];
      const dirU = [dx / sOut.len, dy / sOut.len], normalIn = [-dy / sOut.len, dx / sOut.len];
      const cXY = [sOut.a[0] + sOut.u * dx, sOut.a[1] + sOut.u * dy];
      const steps = details.embrasureSteps ? embrasure.steps : [embrasure.steps[0], embrasure.steps[embrasure.steps.length - 1]];
      addSteppedEmbrasureInsert(korpM, cXY, dirU, normalIn, embrasure.z, tFront, steps, embrasure.concreteOuterW - 0.01, embrasure.concreteOuterH - 0.01, false);
    }

    // Outer entrance R238
    const dOut = findSegmentContaining(outer, xEntrCenter, yRearOut, 0.08);
    const dVest = findSegmentContaining(holeVest, xEntrCenter, yRearIn, 0.08);
    if (dOut && dVest) {
      const opOut = { u0: dOut.u - (doorOuterW / 2) / dOut.len, u1: dOut.u + (doorOuterW / 2) / dOut.len, z0: doorOuterSillZ, z1: doorOuterSillZ + doorOuterH };
      const opIn  = { u0: dVest.u - (doorOuterW / 2) / dVest.len, u1: dVest.u + (doorOuterW / 2) / dVest.len, z0: doorOuterSillZ, z1: doorOuterSillZ + doorOuterH };
      pushOp(outerOps, dOut, opOut); pushOp(vestOps, dVest, opIn);
      const rOut = openingRingOnSegment(dOut.a, dOut.b, opOut.u0, opOut.u1, opOut.z0, opOut.z1);
      const rInRaw = openingRingOnSegment(dVest.a, dVest.b, opIn.u0, opIn.u1, opIn.z0, opIn.z1);
      korpC.addSteppedTunnel([rOut, [rInRaw[1], rInRaw[0], rInRaw[3], rInRaw[2]]], false);
    }

    // Inner doorway R239 (vestibule LEFT wall -> room!)
    const yDoorMid = (yRearIn + yVestFront) / 2;
    const iVest = findSegmentContaining(holeVest, xVestL, yDoorMid, 0.08);
    const iRoom = findSegmentContaining(holeRoom, xPierL, yDoorMid, 0.08);
    if (iVest && iRoom) {
      const opV = { u0: iVest.u - (doorInnerW / 2) / iVest.len, u1: iVest.u + (doorInnerW / 2) / iVest.len, z0: doorInnerSillZ, z1: doorInnerSillZ + doorInnerH };
      const opR = { u0: iRoom.u - (doorInnerW / 2) / iRoom.len, u1: iRoom.u + (doorInnerW / 2) / iRoom.len, z0: doorInnerSillZ, z1: doorInnerSillZ + doorInnerH };
      pushOp(vestOps, iVest, opV); pushOp(roomOps, iRoom, opR);
      const rV = openingRingOnSegment(iVest.a, iVest.b, opV.u0, opV.u1, opV.z0, opV.z1);
      const rRRaw = openingRingOnSegment(iRoom.a, iRoom.b, opR.u0, opR.u1, opR.z0, opR.z1);
      korpC.addSteppedTunnel([rV, [rRRaw[1], rRRaw[0], rRRaw[3], rRRaw[2]]], false);
    }

    if (!mirrored) addGenericBottomStamp(korpC, outer, stampLabel, mmPerM, { centerX: 0.25, centerY: -2.0, maxWidthM: 3.1, maxHeightM: 1.2 });
    addLegoFloorTop(korpC, ensureCCW(spec.roomPolyD1), [], hFloor, spec.opts.lego, spec.mmPerM);
    addLegoFloorTop(korpC, ensureCCW(spec.vestPolyD1), [], hFloor, spec.opts.lego, spec.mmPerM);
    const rimLegoPts = addKorpusTopRimWithJoints(korpC, outer, [holeRoom, holeVest], hKorpus, spec.dimsM.hRoof, spec);
    for (let i = 0; i < outer.length; i++) korpC.addVerticalWallWithOpenings(outer[i], outer[(i + 1) % outer.length], 0, hKorpus, outerOps.get(i));
    for (let i = 0; i < holeRoom.length; i++) korpC.addVerticalWallWithOpenings(holeRoom[i], holeRoom[(i + 1) % holeRoom.length], hFloor, hKorpus, roomOps.get(i));
    for (let i = 0; i < holeVest.length; i++) korpC.addVerticalWallWithOpenings(holeVest[i], holeVest[(i + 1) % holeVest.length], hFloor, hKorpus, vestOps.get(i));

    const eqMetal = new MeshBuilder(1e-5), eqWood = new MeshBuilder(1e-5), eqLining = new MeshBuilder(1e-5), eqCrew = new MeshBuilder(1e-5);
    if (equipment.tables) addGunTableAndMG(eqMetal, eqWood, embrasure.inXY, embrasure.fireDir, hFloor, mmPerM, true, embrasure.z);
    if (equipment.ventilator) {
      const yb = spec.coords.yBaffleFront;
      eqMetal.addBox(-0.48, yb + 0.02, hFloor + 0.85, -0.22, yb + 0.24, hFloor + 1.15);
      eqMetal.addCylinder(-0.35, yb + 0.14, 0.09, hFloor + 1.14, hKorpus - 0.06, 12);
    }
    if (equipment.crates) {
      eqWood.addBox(spec.coords.xIntR - 0.48, yRearIn + 0.12, hFloor - 0.005, spec.coords.xIntR - 0.08, yRearIn + 0.44, hFloor + 0.34);
    }
    if (equipment.lining) {
      const plankT = Math.max(0.036, 0.5 / mmPerM);
      for (let z = hFloor + 0.05; z + 0.10 <= hKorpus - 0.04; z += 0.24) {
        eqLining.addBox(spec.coords.xIntR - plankT, yRearIn + 0.08, z, spec.coords.xIntR - 0.005, spec.coords.yFrontIn - 0.06, Math.min(z + 0.21, hKorpus - 0.04));
      }
    }
    if (equipment.crew) for (const p of spec.crew.positions) addSoldier1938(eqCrew, p.x, p.y, p.facing, hFloor, p.pose);

    const pCuts = periscopeCutouts(spec.periscopes, mmPerM, details.periscopes);
    const roofLegoPts = spec.opts.lego ? computeRoofLegoStuds(spec.rawOuterD1, spec.outerRadii, rRoof, 0.08, 4, mmPerM, pCuts) : [];
    const roofLegoOpts = spec.opts.lego ? { lego: true, mmPerM, studPts: roofLegoPts } : null;
    const roofC = new MeshBuilder(1e-5), roofM = new MeshBuilder(1e-5);
    const zFil = hTotal - rRoof;
    for (let i = 0; i < outer.length; i++) roofC.addVerticalWall(outer[i], outer[(i + 1) % outer.length], hKorpus, zFil);
    addRoundedRoofLoft(roofC, spec.rawOuterD1, spec.outerRadii, zFil, hTotal, rRoof, 8, 4, roofLegoOpts);
    addRoofBottomWithJoints(roofC, outer, hKorpus, spec.dimsM.hRoof, spec, rimLegoPts);
    if (details.periscopes) addPeriscopesGeneric(roofM, spec.periscopes, hTotal, details.grassMound, roofLegoOpts);

    let roofGrass = null;
    if (details.grassMound) { roofGrass = new MeshBuilder(1e-5); addRoofGrassCap(roofGrass, spec.rawOuterD1, spec.outerRadii, hTotal, rRoof, 0.08, 0.14, 4, pCuts, roofLegoOpts); }
    let mound = null;
    if (details.earthMound) { mound = new MeshBuilder(1e-5); addTypeDBevelMound(mound, spec); }

    if (details.doorsGrille && spec.doorsRecommended && spec.doors) {
      addRobustDoorHingeMount(korpC, spec.doors.r238Pivot, spec.doors.metrics, hFloor, hKorpus);
      addRobustDoorHingeMount(korpC, spec.doors.r239Pivot, spec.doors.metrics, hFloor, hKorpus);
    }

    const fKorpC = maybeMirror(korpC);
    if (mirrored) addGenericBottomStamp(fKorpC, mirrorRingX(outer), stampLabel, mmPerM, { centerX: -0.25, centerY: -2.0, maxWidthM: 3.1, maxHeightM: 1.2 });
    const fKorpM = maybeMirror(korpM), fEqM = maybeMirror(eqMetal), fEqW = maybeMirror(eqWood), fEqL = maybeMirror(eqLining), fEqCr = maybeMirror(eqCrew);
    const fRoofC = maybeMirror(roofC), fRoofM = maybeMirror(roofM), fGrass = maybeMirror(roofGrass), fMound = maybeMirror(mound);
    let doorsObj = null;
    if (details.doorsGrille && spec.doorsRecommended && spec.doors) {
      const dg = buildGenericArticulatedDoors(spec);
      doorsObj = { assembled: maybeMirror(dg.assembled), printPlate: dg.printPlate };
    }

    const korpusBare = mergeAll([fKorpC, fKorpM]);
    const equipOnly  = mergeAll([fEqM, fEqW, fEqL, fEqCr]);
    const korpusFull = mergeAll([fKorpC, fKorpM, fEqM, fEqW, fEqL, fEqCr]);
    const roofFull   = mergeAll([fRoofC, fRoofM]);

    parts.korpus = {
      label: 'Korpus (interiér)', mesh: korpusBare, combinedMesh: korpusFull,
      qa: korpusBare.verifyManifold(), combinedQa: korpusFull.verifyManifold(),
      submeshes: [
        { key: 'concrete', color: MATERIAL_COLORS.concrete, positionsMm: fKorpC.toPositionArray(mmPerM) },
        ...(fKorpM.faces.length ? [{ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: fKorpM.toPositionArray(mmPerM) }] : []),
      ],
    };
    const eqSubs = [];
    if (fEqL.faces.length)  eqSubs.push({ key: 'woodLining', color: MATERIAL_COLORS.woodLining, positionsMm: fEqL.toPositionArray(mmPerM) });
    if (fEqW.faces.length)  eqSubs.push({ key: 'woodFurniture', color: MATERIAL_COLORS.woodFurniture, positionsMm: fEqW.toPositionArray(mmPerM) });
    if (fEqM.faces.length)  eqSubs.push({ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: fEqM.toPositionArray(mmPerM) });
    if (fEqCr.faces.length) eqSubs.push({ key: 'crew', color: MATERIAL_COLORS.crew, positionsMm: fEqCr.toPositionArray(mmPerM) });
    if (eqSubs.length) parts.equipment = { label: 'Vnitřní vybavení', mesh: equipOnly, qa: equipOnly.verifyManifold(), submeshes: eqSubs };

    const roofSubs = [{ key: 'concreteRoof', color: MATERIAL_COLORS.concreteRoof, positionsMm: fRoofC.toPositionArray(mmPerM) }];
    if (fRoofM.faces.length) roofSubs.push({ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: fRoofM.toPositionArray(mmPerM) });
    if (fGrass) roofSubs.push({ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: fGrass.toPositionArray(mmPerM) });
    parts.strecha = { label: 'Střecha (oddělávací)', mesh: roofFull, qa: roofFull.verifyManifold(), submeshes: roofSubs };
    if (fGrass) parts.grass = { label: 'Trávník na stropnici', mesh: fGrass, qa: fGrass.verifyManifold(), attachedToRoof: true, submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: fGrass.toPositionArray(mmPerM) }] };
    if (fMound) parts.mound = { label: 'Boční zához zkosení (samostatný díl)', mesh: fMound, qa: fMound.verifyManifold(), submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: fMound.toPositionArray(mmPerM) }] };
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

export function renderLO37DPlanSVG(spec) {
  const W = 760, H = 470, s = 68, cx = W / 2 - 15, cyFront = 128;
  const mxSign = spec.mirrored ? -1 : 1;
  const map = (x, y) => [cx + (mxSign * x) * s, cyFront - y * s];
  const { wBody, dTotal, tFront, tSide, tRear } = spec.dimsM;
  const { halfW, yFrontOut, yRearOut } = spec.coords;
  const el = [];
  el.push(`<rect width="${W}" height="${H}" fill="#12161c"/>`, `<rect width="${W}" height="${H}" fill="url(#grid-plan)"/>`);
  el.push(`<text x="18" y="24" fill="#e8e6e3" font-size="13" font-weight="600" font-family="Inter, sans-serif">PŮDORYS — ${spec.name}</text>`);
  el.push(`<text x="18" y="40" fill="#8f9aa8" font-size="10" font-family="JetBrains Mono, monospace">Měřítko 1:${spec.scaleDenom} · Jednostranný boční řopík (60°) · [Denkschrift 1941 — typ D]</text>`);
  el.push(`<text x="${cx}" y="62" text-anchor="middle" fill="#d97762" font-size="10.5" font-weight="600">▲ SMĚR PALBY STŘÍLNY R245 (60°) ▲</text>`);
  el.push(`<path d="${ptsToPath(spec.outerRingD1, map)} ${ptsToPath(spec.roomPolyD1, map)} ${ptsToPath(spec.vestPolyD1, map)}" fill="url(#hatch-plan)" fill-rule="evenodd" stroke="#d9a441" stroke-width="1.8"/>`);
  el.push(`<path d="${ptsToPath(spec.roomPolyD1, map)}" fill="#171c24" fill-opacity="0.78" stroke="#8a95a5" stroke-width="1.1"/>`);
  el.push(`<path d="${ptsToPath(spec.vestPolyD1, map)}" fill="#171c24" fill-opacity="0.78" stroke="#8a95a5" stroke-width="1.1"/>`);
  const [ex, ey] = map(spec.embrasure.outXY[0], spec.embrasure.outXY[1]);
  const cL = 1.25 * s;
  el.push(`<path d="M ${ex.toFixed(1)},${ey.toFixed(1)} L ${(ex - cL * 0.5).toFixed(1)},${(ey - cL * 0.866).toFixed(1)} A ${cL.toFixed(1)},${cL.toFixed(1)} 0 0,1 ${(ex + cL * 0.5).toFixed(1)},${(ey - cL * 0.866).toFixed(1)} Z" fill="rgba(107,154,196,0.10)" stroke="#6b9ac4" stroke-width="1" stroke-dasharray="4,3"/>`);
  const [lRaw, yTop] = map(-halfW, yFrontOut), [rRaw, yBot] = map(+halfW, yRearOut);
  const xL = Math.min(lRaw, rRaw), xR = Math.max(lRaw, rRaw);
  el.push(dimLineH(xL, xR, yBot + 28, `šířka ${fmtDual(wBody, spec)}`, yBot));
  el.push(dimLineV(xR + 28, yTop, yBot, fmtDual(dTotal, spec), xR, '#d9a441'));
  el.push(`<text x="18" y="${H - 14}" fill="#8f9aa8" font-size="9.5" font-family="Inter, sans-serif">Stěny: střílnová ${fmtM(tFront)} · boční/zkosení ${fmtM(tSide)} · týl ${fmtM(tRear)} m · vchod 0,65 m se zálomem</text>`);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Půdorys ${spec.name}">${svgDefs('plan')}${el.join('\n')}</svg>`;
}

export function renderLO37DSection1SVG(spec) {
  const W = 760, H = 390, s = 62, cx = W / 2 - 15, yGround = 304;
  const map = (x, z) => [cx + x * s, yGround - z * s];
  const { wBody, wInt, hFloor, hInt, hRoof, hKorpus, hTotal, rRoof } = spec.dimsM;
  const el = [];
  el.push(`<rect width="${W}" height="${H}" fill="#12161c"/>`, `<rect width="${W}" height="${H}" fill="url(#grid-sec1)"/>`);
  el.push(`<text x="18" y="24" fill="#e8e6e3" font-size="13" font-weight="600" font-family="Inter, sans-serif">PODÉLNÝ ŘEZ I–I' — ${spec.name}</text>`);
  el.push(`<line x1="20" y1="${yGround}" x2="${W - 20}" y2="${yGround}" stroke="#4e5968" stroke-width="1" stroke-dasharray="6,3"/>`);
  const [bL, yTop] = map(-wBody / 2, hTotal), [bR] = map(+wBody / 2, 0), [iL, yCeil] = map(-wInt / 2, hKorpus), [iR, yFl] = map(+wInt / 2, hFloor);
  el.push(`<rect x="${bL.toFixed(1)}" y="${yTop.toFixed(1)}" width="${(bR - bL).toFixed(1)}" height="${(yGround - yTop).toFixed(1)}" rx="${(rRoof * s * 0.7).toFixed(1)}" fill="url(#hatch-sec1)" stroke="#d9a441" stroke-width="1.8"/>`);
  el.push(`<rect x="${iL.toFixed(1)}" y="${yCeil.toFixed(1)}" width="${(iR - iL).toFixed(1)}" height="${(yFl - yCeil).toFixed(1)}" fill="#141920" stroke="#8a95a5" stroke-width="1.1"/>`);
  el.push(dimLineV(bR + 28, yTop, yGround, fmtDual(hTotal, spec), bR, '#d9a441'));
  el.push(dimLineH(bL, bR, yGround + 28, `šířka ${fmtDual(wBody, spec)}`, yGround));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Řez I-I' ${spec.name}">${svgDefs('sec1')}${el.join('\n')}</svg>`;
}

export function renderLO37DSection2SVG(spec) {
  const W = 760, H = 390, s = 64, xFront = 220, yGround = 304;
  const map = (yModel, z) => [xFront + (-yModel) * s, yGround - z * s];
  const { dTotal, hFloor, hKorpus, hTotal, rRoof } = spec.dimsM;
  const { yFrontIn, yRearIn, yRearOut } = spec.coords;
  const el = [];
  el.push(`<rect width="${W}" height="${H}" fill="#12161c"/>`, `<rect width="${W}" height="${H}" fill="url(#grid-sec2)"/>`);
  el.push(`<text x="18" y="24" fill="#e8e6e3" font-size="13" font-weight="600" font-family="Inter, sans-serif">PŘÍČNÝ ŘEZ II–II' — ${spec.name}</text>`);
  el.push(`<line x1="20" y1="${yGround}" x2="${W - 20}" y2="${yGround}" stroke="#4e5968" stroke-width="1" stroke-dasharray="6,3"/>`);
  const [xRear, yTop] = map(yRearOut, hTotal), [xFIn, yCeil] = map(yFrontIn, hKorpus), [xRIn, yFl] = map(yRearIn, hFloor);
  el.push(`<rect x="${xFront.toFixed(1)}" y="${yTop.toFixed(1)}" width="${(xRear - xFront).toFixed(1)}" height="${(yGround - yTop).toFixed(1)}" rx="${(rRoof * s * 0.7).toFixed(1)}" fill="url(#hatch-sec2)" stroke="#d9a441" stroke-width="1.8"/>`);
  el.push(`<rect x="${xFIn.toFixed(1)}" y="${yCeil.toFixed(1)}" width="${(xRIn - xFIn).toFixed(1)}" height="${(yFl - yCeil).toFixed(1)}" fill="#141920" stroke="#8a95a5" stroke-width="1.1"/>`);
  el.push(dimLineH(xFront, xRear, yGround + 28, `hloubka ${fmtDual(dTotal, spec)}`, yGround));
  el.push(dimLineV(xRear + 28, yTop, yGround, fmtDual(hTotal, spec), xRear, '#d9a441'));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Řez II-II' ${spec.name}">${svgDefs('sec2')}${el.join('\n')}</svg>`;
}
