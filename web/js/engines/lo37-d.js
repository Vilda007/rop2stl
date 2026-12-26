// lo37-d.js — Parametric SSOT + Watertight 3D Builder + CAD SVG Blueprints for LO vz. 37 typ D (D1 / D2 · N / Z).
// Primary sources: ŘOP typové výkresy LO vz. 37 typ D1N / D2N / D1Z / D2Z (ropiky.net — měřítkové plány 0–5 m).
//   - Single-embrasure flanking pillbox ("half of Type A", ~4.6 % of LO vz. 37) for guarding flanks, road/rail embankments & TO intervals.
//   - Characteristic protruding protective concrete EAR ("ucho") on the firing side shielding the 60° R245 flanking embrasure:
//       * D1 (base): flanking embrasure R245 + protective ear on RIGHT (+X), thick blind wall + baffled entrance on LEFT (-X).
//       * D2 (exact X-mirror): flanking embrasure R245 + protective ear on LEFT (-X), thick blind wall + baffled entrance on RIGHT (+X).
//   - Exact ŘOP dimensions (measured from primary scale plans):
//       * N: wEars 5.80 m (body 4.40 + ear 1.40), depth 3.45 m, height 3.10 m, walls 80 (front/blind) / 60 (embrasure) / 50 (rear), roof 60 cm.
//       * Z: wEars 6.35 m (body 5.00 + ear 1.35), depth 4.15 m, height 3.50 m, walls 120 (front/blind) / 80 (embrasure/rear), roof 100 cm.
//       * Interior: 3.00 × 2.15 × 2.00 m, baffled vestibule (R238 + R241A + R239), R244 ventilator, R246 periscope, grenade chute C.

import { MeshBuilder, ensureCCW, ensureCW, addLegoFloorTop } from '../geometry/polygon-ops.js?v=LATEST';
import {
  MATERIAL_COLORS, mergeAll, findSegmentContaining, openingRingOnSegment, centeredRectRing,
  roundPolygonCorners, addSteppedEmbrasureInsert, addAsymmetricSteelEmbrasureInsert, addRoundedRoofLoft,
  addOpenSideCurbedRoofLoft, addRoofGrassCap, addBasinGrassCap, findNearestVertexIdx, svgCurbedSectionPath,
  periscopeCutouts, computeRoofLegoStuds, addKorpusTopRimWithJoints, addRoofBottomWithJoints,
  computeDoorHingeMetrics, addRobustDoorHingeMount, buildGenericArticulatedDoors,
  addPeriscopesGeneric, addGunTableAndMG, addSoldier1938, makeCrewSubmesh, addGenericBottomStamp,
  filterValidCoolingGrooves, makeCoolingGrooveHoleCW, addCoolingGrooveCavity,
  makeCoolingGrooveAlongCCWEdge, svgCoolingGrooves,
  fmtM, fmtDual, ptsToPath, svgDefs, dimLineH, dimLineV,
  buildInteriorPeriscopesForBunker,
} from '../mesh/lo-shared.js?v=LATEST';
import { isSeparateEmbrasuresScaleAllowed, EmbrasurePlateCollector } from '../mesh/separate-embrasures.js?v=LATEST';
import {
  extractContourChain, makeFiringArc, addContourEmbankmentLobe, applyTurfTextureToMesh,
} from '../mesh/mound-engine.js?v=LATEST';

export const LO37_D_SWITCHERS = [
  {
    key: 'side',
    label: 'Orientace objektu (D1 / D2)',
    options: [
      { value: 'D1', label: 'D1 (střílna a ucho vpravo)' },
      { value: 'D2', label: 'D2 (střílna a ucho vlevo)' },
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
  if (Array.isArray(mb._lecoJoints) && mb._lecoJoints.length) {
    out._lecoJoints = mb._lecoJoints.map(j => ({ ...j, x: -j.x }));
  }
  if (mb._crewMatMbs) {
    out._crewMatMbs = {};
    for (const [mk, mmb] of Object.entries(mb._crewMatMbs)) {
      if (mmb && mmb.faces.length) out._crewMatMbs[mk] = mirrorMeshX(mmb);
    }
  }
  return out;
}

export function computeLO37DSpec(userOpts = {}) {
  const side = userOpts.side === 'D2' ? 'D2' : 'D1';
  const mirrored = side === 'D2'; // Base geometry = D1 (flanking embrasure + ear on RIGHT +X), mirrored for D2!
  const isZ = userOpts.provedeni === 'Z';
  const scaleDenom = Math.max(5, Math.min(1000, Number(userOpts.scaleDenom) || 48));
  const mmPerM = 1000 / scaleDenom;
  const mode = userOpts.mode === 'exterior' ? 'exterior' : 'interior';
  const details = {
    embrasureSteps: true,
    grenadeChute: true,
    coolingGrooves: false,
    periscopes: true,
    roofCurb: true,
    roofPins: true,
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

  // Exact ŘOP LO vz. 37 typ D dimensions (verified against D1N / D1Z measured scale plans)
  const tFront     = isZ ? 1.20 : 0.80; // solid front wall facing enemy & ear thickness
  const tSideBlind = isZ ? 1.20 : 0.80; // thick blind side wall (left in D1) wrapped by embankment
  const tSideEmbr  = isZ ? 0.80 : 0.60; // flanking embrasure side wall (right in D1)
  const tRear      = isZ ? 0.80 : 0.50; // rear entrance wall
  const wInt = 3.00;
  const dInt = 2.15;
  const wBody = tSideBlind + wInt + tSideEmbr; // 4.40 m (N) / 5.00 m (Z)
  const earProj = isZ ? 1.35 : 1.40;           // protective concrete ear projecting past embrasure wall!
  const wEars = wBody + earProj;               // 5.80 m (N) / 6.35 m (Z)
  const dTotal = tFront + dInt + tRear;        // 3.45 m (N) / 4.15 m (Z)
  const hFloor = 0.50, hInt = 2.00, hRoof = isZ ? 1.00 : 0.60;
  const hKorpus = hFloor + hInt;               // 2.50 m
  const hTotal = hKorpus + hRoof;              // 3.10 m (N) / 3.50 m (Z)
  const rRoof = isZ ? 0.60 : 0.40; // [PO 11 r=40 / r=60]
  const curb = { drop: 0.10, rimW: 0.14, slopeRun: 0.24 };

  // Center whole bunker (including ear) symmetrically around X = 0 for build plate
  const xMid = wEars / 2;
  const sx = (u) => u - xMid;

  const xBlindOut = 0.00;
  const xIntL     = tSideBlind;                // 0.80 N / 1.20 Z
  const xIntR     = xIntL + wInt;              // 3.80 N / 4.20 Z
  const xEmbrOut  = xIntR + tSideEmbr;         // 4.40 N / 5.00 Z
  const xEarTip   = xEmbrOut + earProj;        // 5.80 N / 6.35 Z

  const yFrontOut = 0.00;
  const yFrontIn  = -tFront;                   // -0.80 N / -1.20 Z
  const earBackY  = yFrontIn - 0.08;           // -0.88 N / -1.28 Z (clean 8 cm roof fillet margin on ear!)
  const yRearIn   = yFrontIn - dInt;           // -2.95 N / -3.35 Z
  const yRearOut  = yRearIn - tRear;           // -3.45 N / -4.15 Z

  const rearSlopeRise = 0.42;                  // characteristic angled rear wall beneath flanking embrasure
  const xRearLeftTap  = isZ ? 0.65 : 0.48;
  const xRearFlatEnd  = isZ ? 2.85 : 2.40;
  const yBlindTapStart = yFrontIn - (isZ ? 1.45 : 1.35);

  // Outer perimeter polygon (base D1: blind rounded corner on LEFT -X, protruding semicircular EAR on RIGHT +X!)
  // Split points on banked front wall (+Y) and blind left side wall (-X) for open-side L-curb roof basin!
  const xFrontCurbRim = sx(xEmbrOut) - rRoof - curb.rimW;
  const xFrontCurbIn  = xFrontCurbRim - curb.slopeRun;
  const yLeftCurbRim  = yBlindTapStart + 0.30;
  const yLeftCurbIn   = yLeftCurbRim + curb.slopeRun;
  const rawOuterD1 = ensureCCW([
    [sx(xRearLeftTap), yRearOut],
    [sx(xRearFlatEnd), yRearOut],
    [sx(xEmbrOut), yRearOut + rearSlopeRise],
    [sx(xEmbrOut), earBackY],
    [sx(xEarTip), earBackY],
    [sx(xEarTip), yFrontOut],
    [xFrontCurbRim, yFrontOut],
    [xFrontCurbIn, yFrontOut],
    [sx(xBlindOut), yFrontOut],
    [sx(xBlindOut), yLeftCurbIn],
    [sx(xBlindOut), yLeftCurbRim],
    [sx(xBlindOut), yBlindTapStart],
  ]);
  const earTipR = isZ ? 0.56 : 0.38;
  const outerRadii = [0.24, 0.20, 0.30, 0.06, earTipR, earTipR, 0, 0, isZ ? 0.62 : 0.46, 0, 0, 0.24];
  const outerRingD1 = roundPolygonCorners(rawOuterD1, outerRadii, 4);

  // Main body roof polygon (excluding exposed concrete ear — roof grass & LEGO roof studs sit on main body!)
  const rawBodyGrassD1 = ensureCCW([
    [sx(xRearLeftTap), yRearOut],
    [sx(xRearFlatEnd), yRearOut],
    [sx(xEmbrOut), yRearOut + rearSlopeRise],
    [sx(xEmbrOut), yFrontOut],
    [sx(xBlindOut), yFrontOut],
    [sx(xBlindOut), yBlindTapStart],
  ]);
  const bodyGrassRadii = [0.24, 0.20, 0.30, 0.28, isZ ? 0.62 : 0.46, 0.24];

  // Baffled rear-left entrance vestibule + inner armored door R239 opening RIGHT (+X) into firing chamber
  const xVestL = sx(xIntL + 0.14);
  const xVestR = sx(xIntL + 0.92);             // vestibule width = 0.78 m
  const yVestFront = yRearIn + 0.85;           // vestibule depth = 0.85 m
  const yBaffleFront = yVestFront + 0.40;      // 40 cm concrete baffle wall carrying R241A + ventilator intake
  const xPierR = sx(xIntL + 1.24);             // 32 cm R239 doorway wall on RIGHT side of vestibule
  const xBaffleR = sx(xIntL + 1.54);           // protective concrete baffle cheek in front of R239

  const roomPolyD1 = ensureCCW([
    [xPierR, yRearIn],
    [xPierR + 0.68, yRearIn],
    [sx(xIntR), yRearIn + 0.34],
    [sx(xIntR), yFrontIn],
    [sx(xIntL), yFrontIn],
    [sx(xIntL), yBaffleFront],
    [xBaffleR, yBaffleFront],
    [xBaffleR, yVestFront + 0.06],
    [xPierR, yVestFront + 0.06],
  ]);

  const vestPolyD1 = ensureCCW([
    [xVestL, yRearIn],
    [xVestR, yRearIn],
    [xVestR, yVestFront],
    [xVestL, yVestFront],
  ]);

  // Main flanking 60° embrasure R245 in RIGHT (+X) wall, protected by the concrete ear!
  const zEmbrAxis = hFloor + 1.30;
  const yEmbr = yFrontIn - 1.00;               // -1.80 N / -2.20 Z (well clear of ear notch & rear corner)
  const embrasure = {
    outXY: [sx(xEmbrOut), yEmbr],
    inXY:  [sx(xIntR), yEmbr],
    fireDir: [1, 0],                           // flanking fire RIGHT (+X) in D1 (LEFT -X in D2)
    wallT: tSideEmbr,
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

  // Asymmetric stepped entrance loophole R241A directly opposite entrance through baffle wall (vestibule <-> room)
  const xR241 = xVestR - 0.22;
  const entrEmbr = {
    xVest: xR241,
    xRoom: xR241 - 0.04,
    z: hFloor + 1.35,
    outerW: 0.30, outerH: 0.34,
    innerW: 0.22, innerH: 0.24,
    steps: [
      { d: 0.00, w: 0.28, h: 0.32, xL: -0.135, xR: +0.135, zB: -0.155, zT: +0.150 },
      { d: 0.24, w: 0.20, h: 0.24, xL: -0.135, xR: +0.080, zB: -0.105, zT: +0.130 },
      { d: 0.48, w: 0.14, h: 0.18, xL: -0.135, xR: +0.025, zB: -0.055, zT: +0.110 },
      { d: 0.70, w: 0.10, h: 0.12, xL: -0.135, xR: -0.020, zB: -0.010, zT: +0.090 },
    ],
  };

  const doorOuterW = 0.65, doorOuterH = 1.56, doorOuterSillZ = hFloor + 0.18;
  const doorInnerW = 0.60, doorInnerH = 1.50, doorInnerSillZ = hFloor + 0.14;
  const xEntrCenter = (xVestL + xVestR) / 2;

  // Periscope R246 near front wall of main chamber (matches crosshair on ropiky.net plan)
  const periscopes = [
    { x: sx(xIntL + 1.65), y: yFrontIn - 0.42, r: Math.max(0.075, 0.65 / mmPerM) },
  ];

  // Grenade chute C on angled rear-right wall beneath the embrasure
  const chutePos = {
    x: sx(xIntR - 0.18),
    yOut: yRearOut + rearSlopeRise * ((xIntR - 0.18 - xRearFlatEnd) / (xEmbrOut - xRearFlatEnd)),
    z: hFloor + 0.62,
  };

  const pins = {
    r: Math.min(0.12, Math.max(0.09, 1.0 / mmPerM)),
    h: Math.min(0.24, Math.max(0.15, 2.2 / mmPerM)),
    clearR: 0.20 / mmPerM, clearH: 0.32 / mmPerM, // (Vilda 18.12. 17:02) univerzální pravidlo: radiální vůle ~0,2 mm vytištěno
    list: [
      { x: sx(xIntL * 0.48), y: -tFront * 0.48 },
      { x: sx(xEmbrOut - tSideEmbr * 0.48), y: -tFront * 0.48 },
      { x: sx(xEmbrOut - tSideEmbr * 0.48), y: yRearOut + rearSlopeRise + 0.32 },
      { x: sx(xBlindOut + tSideBlind * 0.48), y: yRearIn + 0.72 },
    ],
  };

  const crew = {
    count: 4,
    positions: [
      { role: 'střelec R245', pose: 'gunner', x: sx(xIntR - 0.78), y: yEmbr, facing: 0 },
      { role: 'velitel / pozorovatel R246', pose: 'periscope', x: sx(xIntL + 1.65 + 0.43), y: yFrontIn - 0.42, facing: Math.PI },
      { role: 'nabíječ', pose: 'loader', x: sx(xIntR - 1.15), y: yEmbr - 0.45, facing: 0.25 },
      { role: 'obsluha ventilátoru R244', pose: 'ventilator', x: sx(xIntL + 0.65), y: yBaffleFront + 0.45, facing: Math.PI },
    ],
  };

  const warnings = [];
  if (tRear * mmPerM < 2.0) warnings.push(`Tenká týlní stěna (${(tRear * mmPerM).toFixed(2)} mm v 1:${scaleDenom}) — doporučeno SLA nebo Exteriér.`);

  const yDoorMid = (yRearIn + yVestFront) / 2;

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
      wEars, wBody, earProj, wInt, dTotal, dInt,
      tFront, tSide: tSideEmbr, tSideBlind, tSideEmbr, tRear,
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
      tSide:  +(tSideEmbr * mmPerM).toFixed(1),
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
      xMid, xBlindOut: sx(xBlindOut), xIntL: sx(xIntL), xIntR: sx(xIntR),
      xEmbrOut: sx(xEmbrOut), xEarTip: sx(xEarTip),
      yFrontOut, yFrontIn, earBackY, yRearIn, yRearOut, rearSlopeRise,
      xVestL, xVestR, yVestFront, yBaffleFront, xPierR, xBaffleR, xEntrCenter,
      yDoorMid, yEmbr,
      xFrontCurbRim, xFrontCurbIn, yLeftCurbRim, yLeftCurbIn,
      xRearLeftTap: sx(xRearLeftTap), xRearFlatEnd: sx(xRearFlatEnd),
    },
    curb,
    rawOuterD1, outerRadii, outerRingD1, rawBodyGrassD1, bodyGrassRadii,
    roomPolyD1, vestPolyD1,
    embrasure, entrEmbr, chutePos,
    coolingGrooves: [
      makeCoolingGrooveAlongCCWEdge([xPierR + 0.68, yRearIn], [sx(xIntR), yRearIn + 0.34], 0.21, 0.50),
    ],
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
        // filling the entire doorway opening with uniform 0.35 mm clearance on all 4 sides!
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
        // R239 inner armored door: on RIGHT (+X) vestibule wall in D1, hinges at REAR wall (u týlové stěny, yRearIn + wallClr), opens inward toward rear wall!
        r239Pivot: {
          x: xPierR + wallClr,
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
    variant: { id: side, angleDeg: 60 },
  };
}

function getTypeDFiringArcs(spec) {
  const em = spec.embrasure;
  return [makeFiringArc(em.inXY, em.fireDir, 30, em.z - 0.32, 0.14)];
}

function addTypeDMound(moundMb, spec, zDeck) {
  // Authentic PO 11 Type D wrap-around L-embankment (img-1083743162.png):
  // Continuous organic hill hugging the ENTIRE blind front wall (+Y) + rounded front-blind corner +
  // full blind side wall (-X in D1 / mirrored for D2) + rear-blind bevel right up to the entrance edge,
  // strictly clear of the right flanking 60° firing arc!
  const { hTotal, rRoof, doorOuterW } = spec.dimsM;
  const { xBlindOut, xEarTip, xEntrCenter, yRearOut, xFrontCurbIn, yLeftCurbRim } = spec.coords;
  const slopeR = (spec.curb && spec.curb.slopeRun) || 0.22;
  const outer = ensureCCW(spec.outerRingD1);
  const zWallTop = hTotal - rRoof;
  const hasRoofTurf = Boolean(spec.opts.details.grassMound);
  const zTurfSeam = hTotal + 0.125;
  const firingArcs = getTypeDFiringArcs(spec);

  const lChain = extractContourChain(
    outer,
    [xEarTip - 0.40, 0.35],
    [xEntrCenter - doorOuterW / 2 - 0.35, yRearOut - 0.35]
  );
  const useTex = Boolean(spec.opts.details.moundTexture && !spec.opts.lego);
  const dst = useTex ? new MeshBuilder(1e-5) : moundMb;
  const { seamChain } = addContourEmbankmentLobe(dst, {
    chainPts: lChain,
    outerPolyCCW: outer,
    zGround: 0, zWallTop, zDeck, rRoof, hasRoofTurf, zTurfSeam,
    runM: (hasRoofTurf ? zTurfSeam : zDeck) * 1.65,
    firingArcs,
    maxStepM: 0.30, wallEps: 0.008, hugFillet: true,
    filletMaskFn: ([x, y]) => {
      const xLim = (xFrontCurbIn != null ? xFrontCurbIn : 1.0) - 0.10;
      const yLim = yLeftCurbRim + slopeR + 0.10;
      const onFront = y > -0.20;
      const onBlindSide = x < xBlindOut + 0.30;
      if (onFront && x <= xLim) return 1.0;
      if (onBlindSide && y >= yLim) return 1.0;
      return 0.0;
    },
  });
  if (useTex) {
    const texMb = applyTurfTextureToMesh(dst, {
      zLockBottom: 0, ampM: 0.042, noiseScaleM: 1.0, maxEdgeM: 0.32, subdivRounds: 2,
      concretePolyCCW: outer,
      seamChains: hasRoofTurf ? [seamChain] : null,
      firingArcs, positiveOnly: true,
    });
    moundMb.mergeFrom(texMb, 1.0);
  }
  return seamChain.length >= 2 ? [seamChain] : null;
}

export function buildLO37DModel(spec) {
  const { mmPerM, mirrored } = spec;
  const { hFloor, hKorpus, hTotal, rRoof, tSideEmbr, tRear, doorOuterW, doorOuterH, doorOuterSillZ, doorInnerW, doorInnerH, doorInnerSillZ } = spec.dimsM;
  const { xEntrCenter, yRearOut, yRearIn, yVestFront, yBaffleFront, xVestR, xPierR, yDoorMid, xIntL } = spec.coords;
  const { embrasure, entrEmbr, details, equipment } = {
    embrasure: spec.embrasure, entrEmbr: spec.entrEmbr,
    details: spec.opts.details, equipment: spec.opts.equipment,
  };
  const outer = ensureCCW(spec.outerRingD1);
  const maybeMirror = (mb) => (mirrored && mb ? mirrorMeshX(mb) : mb);
  const parts = {};
  const stampLabel = `LO vz. 37 — ${spec.side} - ${spec.isZ ? 'Z' : 'N'}`;
  const stampCx = (spec.coords.xBlindOut + spec.coords.xEmbrOut) / 2;
  const stampCy = (spec.coords.yFrontOut + spec.coords.yRearOut) / 2;

  const useCurb = Boolean(details.roofCurb && !spec.opts.lego);
  const { curb } = spec;
  const buildTypeDCurbZones = (top2D) => {
    const { xBlindOut, xFrontCurbRim, xFrontCurbIn, yLeftCurbRim, yRearOut, rearSlopeRise, xRearLeftTap, xRearFlatEnd } = spec.coords;
    const xLeftTop = xBlindOut + rRoof;
    const yRearRim = yRearOut + rRoof + curb.rimW;
    const yRearBas = yRearRim + curb.slopeRun;
    const q0 = [Math.max(xLeftTop + 0.16, xRearLeftTap + rRoof + 0.12), yRearRim];
    const q1 = [xRearFlatEnd - 0.10, yRearRim];
    const q2 = [xFrontCurbRim, yRearOut + rearSlopeRise + rRoof + curb.rimW + 0.06];
    const b0 = [q0[0] + 0.08, yRearBas];
    const b1 = [q1[0] - 0.08, yRearBas];
    const b2 = [xFrontCurbIn, q2[1] + curb.slopeRun];
    return {
      curbs: [
        // Single continuous L-curb along rear entrance + rear-right slope + flanking wall + protective ear
        // (OPEN flush along BOTH banked blind front wall +Y and banked blind left side wall -X!)
        {
          iStart: findNearestVertexIdx(top2D, xLeftTop, yLeftCurbRim),
          iEnd:   findNearestVertexIdx(top2D, xFrontCurbRim, -rRoof),
          rimInnerMidPts: [q0, q1, q2],
          basinInnerMidPts: [b0, b1, b2],
        },
      ],
    };
  };

  if (spec.opts.mode === 'exterior') {
    const concrete = new MeshBuilder(1e-5);
    const metal = new MeshBuilder(1e-5);
    const zWallTop = hTotal - rRoof;
    const ops = new Map();
    const pushOp = (seg, op) => { if (!seg) return; if (!ops.has(seg.idx)) ops.set(seg.idx, []); ops.get(seg.idx).push(op); };

    // Main flanking embrasure R245 in right (+X) wall
    const useSepEmbr = Boolean(details.separateEmbrasures) && isSeparateEmbrasuresScaleAllowed(spec.scaleDenom);
    const embrCol = useSepEmbr ? new EmbrasurePlateCollector(mmPerM) : null;
    const segEmbr = findSegmentContaining(outer, embrasure.outXY[0], embrasure.outXY[1], 0.08);
    if (segEmbr) {
      const du = (embrasure.concreteOuterW / 2) / segEmbr.len;
      const op = { u0: segEmbr.u - du, u1: segEmbr.u + du, z0: embrasure.z - embrasure.concreteOuterH / 2, z1: embrasure.z + embrasure.concreteOuterH / 2 };
      pushOp(segEmbr, op);
      const r0 = openingRingOnSegment(segEmbr.a, segEmbr.b, op.u0, op.u1, op.z0, op.z1);
      const dx = segEmbr.b[0] - segEmbr.a[0], dy = segEmbr.b[1] - segEmbr.a[1];
      const dirU = [dx / segEmbr.len, dy / segEmbr.len], normalIn = [-dy / segEmbr.len, dx / segEmbr.len];
      const cXY = [segEmbr.a[0] + segEmbr.u * dx, segEmbr.a[1] + segEmbr.u * dy];
      const steps = details.embrasureSteps ? embrasure.steps : [embrasure.steps[0], embrasure.steps[embrasure.steps.length - 1]];
      if (embrCol) {
        embrCol.addEmbrasure(concrete, {
          rOut: r0, rInner: null, centerXY: cXY, dirU, normalIn, zMid: embrasure.z,
          wallT: tSideEmbr, steps, closedBack: true,
          segMarginM: Math.min(op.u0, 1 - op.u1) * segEmbr.len, label: mirrored ? 'L' : 'P',
        });
      } else {
        const r1 = centeredRectRing(cXY, dirU, normalIn, tSideEmbr * 0.85, embrasure.concreteOuterW - 0.02, embrasure.z, embrasure.concreteOuterH - 0.02);
        concrete.addSteppedTunnel([r0, r1], true);
        addSteppedEmbrasureInsert(metal, cXY, dirU, normalIn, embrasure.z, tSideEmbr, steps, embrasure.concreteOuterW - 0.01, embrasure.concreteOuterH - 0.01, true);
      }
    }

    // Rear entrance recess R238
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

    // Grenade chute C exterior aperture on rear sloped wall
    if (details.grenadeChute) {
      const cp = spec.chutePos;
      metal.addBox(cp.x - 0.07, cp.yOut - 0.03, cp.z - 0.07, cp.x + 0.07, cp.yOut + 0.06, cp.z + 0.07);
    }

    const pCuts = periscopeCutouts(spec.periscopes, mmPerM, details.periscopes);
    const roofLegoPts = spec.opts.lego ? computeRoofLegoStuds(spec.rawBodyGrassD1, spec.bodyGrassRadii, rRoof, 0.08, 4, mmPerM, pCuts) : [];
    const roofLegoOpts = spec.opts.lego ? { lego: true, mmPerM, studPts: roofLegoPts } : null;
    if (!mirrored) addGenericBottomStamp(concrete, outer, stampLabel, mmPerM, { centerX: stampCx, centerY: stampCy, maxWidthM: 3.1, maxHeightM: 1.15 });
    for (let i = 0; i < outer.length; i++) concrete.addVerticalWallWithOpenings(outer[i], outer[(i + 1) % outer.length], 0, zWallTop, ops.get(i));
    let zDeck = hTotal, basinCCW = null;
    if (useCurb) {
      const res = addOpenSideCurbedRoofLoft(concrete, spec.rawOuterD1, spec.outerRadii, zWallTop, hTotal, rRoof, 8, 4, curb.drop, buildTypeDCurbZones);
      zDeck = res.zDeck;
      basinCCW = res.basinFloorCCW;
    } else {
      addRoundedRoofLoft(concrete, spec.rawOuterD1, spec.outerRadii, zWallTop, hTotal, rRoof, 8, 4, roofLegoOpts);
    }
    if (details.periscopes) addPeriscopesGeneric(metal, spec.periscopes, zDeck, details.grassMound, roofLegoOpts);

    const fC = maybeMirror(concrete);
    if (mirrored) addGenericBottomStamp(fC, mirrorRingX(outer), stampLabel, mmPerM, { centerX: -stampCx, centerY: stampCy, maxWidthM: 3.1, maxHeightM: 1.15 });
    const fM = maybeMirror(metal);
    const printable = mergeAll([fC, fM]);
    parts.exterior = {
      label: 'Exteriér (1 díl)', mesh: printable, qa: printable.verifyManifold(),
      submeshes: [
        { key: 'concrete', color: MATERIAL_COLORS.concrete, positionsMm: fC.toPositionArray(mmPerM) },
        ...(fM.faces.length ? [{ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: fM.toPositionArray(mmPerM) }] : []),
      ],
    };
    let moundSeamChains = null;
    if (details.earthMound) {
      const mound = new MeshBuilder(1e-5);
      moundSeamChains = addTypeDMound(mound, spec, zDeck);
      const fm = maybeMirror(mound);
      parts.mound = { label: 'Čelní a boční zához (samostatný díl)', mesh: fm, qa: fm.verifyManifold(), submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: fm.toPositionArray(mmPerM) }] };
    }
    if (details.grassMound) {
      const grass = new MeshBuilder(1e-5);
      const grassExtra = { moundTexture: Boolean(details.moundTexture), seamChains: moundSeamChains, firingArcs: getTypeDFiringArcs(spec) };
      if (basinCCW) addBasinGrassCap(grass, basinCCW, zDeck, hTotal + 0.14, pCuts, 0.02, 0.07, grassExtra);
      else addRoofGrassCap(grass, spec.rawBodyGrassD1, spec.bodyGrassRadii, hTotal, rRoof, 0.08, 0.14, 4, pCuts, roofLegoOpts, grassExtra);
      const fg = maybeMirror(grass);
      parts.grass = { label: 'Terénní zához (tráva)', mesh: fg, qa: fg.verifyManifold(), submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: fg.toPositionArray(mmPerM) }] };
    }
    if (embrCol) {
      if (mirrored) embrCol.mirrorX(maybeMirror);
      const ep = embrCol.buildPart();
      if (ep) parts.embrasures = ep;
    }
  } else {
    const korpC = new MeshBuilder(1e-5);
    const korpM = new MeshBuilder(1e-5);
    const holeRoom = ensureCW(spec.roomPolyD1);
    const holeVest = ensureCW(spec.vestPolyD1);
    const outerOps = new Map(), roomOps = new Map(), vestOps = new Map();
    const pushOp = (m, seg, op) => { if (!seg) return; if (!m.has(seg.idx)) m.set(seg.idx, []); m.get(seg.idx).push(op); };

    // 1. Main flanking embrasure R245 pass-through (RIGHT wall in D1)
    const useSepEmbr = Boolean(details.separateEmbrasures) && isSeparateEmbrasuresScaleAllowed(spec.scaleDenom);
    const embrCol = useSepEmbr ? new EmbrasurePlateCollector(mmPerM) : null;
    const sOut = findSegmentContaining(outer, embrasure.outXY[0], embrasure.outXY[1], 0.08);
    const sIn  = findSegmentContaining(holeRoom, embrasure.inXY[0], embrasure.inXY[1], 0.08);
    if (sOut && sIn) {
      const opOut = { u0: sOut.u - (embrasure.concreteOuterW / 2) / sOut.len, u1: sOut.u + (embrasure.concreteOuterW / 2) / sOut.len, z0: embrasure.z - embrasure.concreteOuterH / 2, z1: embrasure.z + embrasure.concreteOuterH / 2 };
      const opIn  = { u0: sIn.u - (embrasure.innerW / 2) / sIn.len, u1: sIn.u + (embrasure.innerW / 2) / sIn.len, z0: embrasure.z - embrasure.innerH / 2, z1: embrasure.z + embrasure.innerH / 2 };
      pushOp(outerOps, sOut, opOut); pushOp(roomOps, sIn, opIn);
      const rOut = openingRingOnSegment(sOut.a, sOut.b, opOut.u0, opOut.u1, opOut.z0, opOut.z1);
      const rInRaw = openingRingOnSegment(sIn.a, sIn.b, opIn.u0, opIn.u1, opIn.z0, opIn.z1);
      const rIn = [rInRaw[1], rInRaw[0], rInRaw[3], rInRaw[2]];
      const dx = sOut.b[0] - sOut.a[0], dy = sOut.b[1] - sOut.a[1];
      const dirU = [dx / sOut.len, dy / sOut.len], normalIn = [-dy / sOut.len, dx / sOut.len];
      const cXY = [sOut.a[0] + sOut.u * dx, sOut.a[1] + sOut.u * dy];
      const steps = details.embrasureSteps ? embrasure.steps : [embrasure.steps[0], embrasure.steps[embrasure.steps.length - 1]];
      if (embrCol) {
        embrCol.addEmbrasure(korpC, {
          rOut, rInner: rIn, centerXY: cXY, dirU, normalIn, zMid: embrasure.z,
          wallT: tSideEmbr, innerW: embrasure.innerW, innerH: embrasure.innerH, steps, closedBack: false,
          segMarginM: Math.min(opOut.u0, 1 - opOut.u1) * sOut.len, label: mirrored ? 'L' : 'P',
        });
      } else {
        korpC.addSteppedTunnel([rOut, rIn], false);
        addSteppedEmbrasureInsert(korpM, cXY, dirU, normalIn, embrasure.z, tSideEmbr, steps, embrasure.concreteOuterW - 0.01, embrasure.concreteOuterH - 0.01, false);
      }
    }

    // 2. Outer entrance doorway R238 (rear wall -> vestibule)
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

    // 3. Inner doorway R239 (vestibule RIGHT wall -> firing chamber!)
    const iVest = findSegmentContaining(holeVest, xVestR, yDoorMid, 0.08);
    const iRoom = findSegmentContaining(holeRoom, xPierR, yDoorMid, 0.08);
    if (iVest && iRoom) {
      const opV = { u0: iVest.u - (doorInnerW / 2) / iVest.len, u1: iVest.u + (doorInnerW / 2) / iVest.len, z0: doorInnerSillZ, z1: doorInnerSillZ + doorInnerH };
      const opR = { u0: iRoom.u - (doorInnerW / 2) / iRoom.len, u1: iRoom.u + (doorInnerW / 2) / iRoom.len, z0: doorInnerSillZ, z1: doorInnerSillZ + doorInnerH };
      pushOp(vestOps, iVest, opV); pushOp(roomOps, iRoom, opR);
      const rV = openingRingOnSegment(iVest.a, iVest.b, opV.u0, opV.u1, opV.z0, opV.z1);
      const rRRaw = openingRingOnSegment(iRoom.a, iRoom.b, opR.u0, opR.u1, opR.z0, opR.z1);
      korpC.addSteppedTunnel([rV, [rRRaw[1], rRRaw[0], rRRaw[3], rRRaw[2]]], false);
    }

    // 4. Entrance loophole R241A directly opposite entrance through baffle wall
    const eVest = findSegmentContaining(holeVest, entrEmbr.xVest, yVestFront, 0.08);
    const eRoom = findSegmentContaining(holeRoom, entrEmbr.xRoom, yBaffleFront, 0.08);
    if (eVest && eRoom) {
      const opV = { u0: eVest.u - (entrEmbr.outerW / 2) / eVest.len, u1: eVest.u + (entrEmbr.outerW / 2) / eVest.len, z0: entrEmbr.z - entrEmbr.outerH / 2, z1: entrEmbr.z + entrEmbr.outerH / 2 };
      const opR = { u0: eRoom.u - (entrEmbr.innerW / 2) / eRoom.len, u1: eRoom.u + (entrEmbr.innerW / 2) / eRoom.len, z0: entrEmbr.z - entrEmbr.innerH / 2, z1: entrEmbr.z + entrEmbr.innerH / 2 };
      pushOp(vestOps, eVest, opV); pushOp(roomOps, eRoom, opR);
      const rV = openingRingOnSegment(eVest.a, eVest.b, opV.u0, opV.u1, opV.z0, opV.z1);
      const rRRaw = openingRingOnSegment(eRoom.a, eRoom.b, opR.u0, opR.u1, opR.z0, opR.z1);
      const rR = [rRRaw[1], rRRaw[0], rRRaw[3], rRRaw[2]];
      const steps241 = details.embrasureSteps ? entrEmbr.steps : [entrEmbr.steps[0], entrEmbr.steps[entrEmbr.steps.length - 1]];
      if (embrCol) {
        const dx = eVest.b[0] - eVest.a[0], dy = eVest.b[1] - eVest.a[1];
        const dirU = [dx / eVest.len, dy / eVest.len], normalIn = [-dy / eVest.len, dx / eVest.len];
        const cXY = [eVest.a[0] + eVest.u * dx, eVest.a[1] + eVest.u * dy];
        embrCol.addEmbrasure(korpC, {
          rOut: rV, rInner: rR, centerXY: cXY, dirU, normalIn, zMid: entrEmbr.z,
          wallT: yBaffleFront - yVestFront, innerW: entrEmbr.innerW, innerH: entrEmbr.innerH,
          steps: steps241, closedBack: false,
          segMarginM: Math.min(opV.u0, 1 - opV.u1) * eVest.len, label: 'V',
        });
      } else {
        korpC.addSteppedTunnel([rV, rR], false);
        addAsymmetricSteelEmbrasureInsert(
          korpM, [entrEmbr.xVest, yVestFront], [1, 0], [0, 1], entrEmbr.z,
          yBaffleFront - yVestFront, steps241, -entrEmbr.outerW / 2 + 0.004, +entrEmbr.outerW / 2 - 0.004, entrEmbr.outerH - 0.008
        );
      }
    }

    if (details.grenadeChute) {
      const cp = spec.chutePos;
      korpM.addBox(cp.x - 0.07, cp.yOut - 0.03, cp.z - 0.07, cp.x + 0.07, cp.yOut + 0.06, cp.z + 0.07);
    }

    if (!mirrored) addGenericBottomStamp(korpC, outer, stampLabel, mmPerM, { centerX: stampCx, centerY: stampCy, maxWidthM: 3.1, maxHeightM: 1.15 });
    const activeGrooves = details.coolingGrooves
      ? filterValidCoolingGrooves(spec.coolingGrooves, spec.roomPolyD1) : [];
    addLegoFloorTop(korpC, ensureCCW(spec.roomPolyD1), activeGrooves.map(g => makeCoolingGrooveHoleCW(g, hFloor)), hFloor, spec.opts.lego, spec.mmPerM);
    for (const g of activeGrooves) addCoolingGrooveCavity(korpC, g, hFloor);
    addLegoFloorTop(korpC, ensureCCW(spec.vestPolyD1), [], hFloor, spec.opts.lego, spec.mmPerM);
    const rimLegoPts = addKorpusTopRimWithJoints(korpC, outer, [holeRoom, holeVest], hKorpus, spec.dimsM.hRoof, spec);
    for (let i = 0; i < outer.length; i++) korpC.addVerticalWallWithOpenings(outer[i], outer[(i + 1) % outer.length], 0, hKorpus, outerOps.get(i));
    for (let i = 0; i < holeRoom.length; i++) korpC.addVerticalWallWithOpenings(holeRoom[i], holeRoom[(i + 1) % holeRoom.length], hFloor, hKorpus, roomOps.get(i));
    for (let i = 0; i < holeVest.length; i++) korpC.addVerticalWallWithOpenings(holeVest[i], holeVest[(i + 1) % holeVest.length], hFloor, hKorpus, vestOps.get(i));

    const eqMetal = new MeshBuilder(1e-5), eqWood = new MeshBuilder(1e-5), eqLining = new MeshBuilder(1e-5), eqCrew = new MeshBuilder(1e-5);
    if (equipment.tables) addGunTableAndMG(eqMetal, eqWood, embrasure.inXY, embrasure.fireDir, hFloor, mmPerM, true, embrasure.z, Boolean(details.coolingGrooves));
    if (equipment.ventilator) {
      // Hand ventilator R244 mounted on left corner in front of vestibule baffle (exact blueprint location!)
      eqMetal.addBox(xIntL + 0.08, yBaffleFront + 0.04, hFloor + 0.85, xIntL + 0.38, yBaffleFront + 0.28, hFloor + 1.16);
      eqMetal.addCylinder(xIntL + 0.23, yBaffleFront + 0.16, 0.085, hFloor + 1.15, hKorpus - 0.06, 12);
    }
    if (equipment.crates) {
      eqWood.addBox(xIntL + 0.12, spec.coords.yFrontIn - 0.42, hFloor - 0.005, xIntL + 0.62, spec.coords.yFrontIn - 0.08, hFloor + 0.34);
    }
    if (equipment.lining) {
      const plankT = Math.max(0.036, 0.5 / mmPerM);
      for (let z = hFloor + 0.05; z + 0.10 <= hKorpus - 0.04; z += 0.24) {
        eqLining.addBox(xIntL + 0.05, spec.coords.yFrontIn - plankT, z, spec.coords.xIntR - 0.05, spec.coords.yFrontIn - 0.005, Math.min(z + 0.21, hKorpus - 0.04));
      }
    }
    if (equipment.crew) for (const p of spec.crew.positions) addSoldier1938(eqCrew, p.x, p.y, p.facing, hFloor, p.pose);

    const pCuts = periscopeCutouts(spec.periscopes, mmPerM, details.periscopes);
    const roofLegoPts = spec.opts.lego ? computeRoofLegoStuds(spec.rawBodyGrassD1, spec.bodyGrassRadii, rRoof, 0.08, 4, mmPerM, pCuts) : [];
    const roofLegoOpts = spec.opts.lego ? { lego: true, mmPerM, studPts: roofLegoPts } : null;
    const roofC = new MeshBuilder(1e-5), roofM = new MeshBuilder(1e-5);
    const zFil = hTotal - rRoof;
    for (let i = 0; i < outer.length; i++) roofC.addVerticalWall(outer[i], outer[(i + 1) % outer.length], hKorpus, zFil);
    let zDeck = hTotal, basinCCW = null;
    if (useCurb) {
      const res = addOpenSideCurbedRoofLoft(roofC, spec.rawOuterD1, spec.outerRadii, zFil, hTotal, rRoof, 8, 4, curb.drop, buildTypeDCurbZones);
      zDeck = res.zDeck;
      basinCCW = res.basinFloorCCW;
    } else {
      addRoundedRoofLoft(roofC, spec.rawOuterD1, spec.outerRadii, zFil, hTotal, rRoof, 8, 4, roofLegoOpts);
    }
    addRoofBottomWithJoints(roofC, outer, hKorpus, spec.dimsM.hRoof, spec, rimLegoPts);
    if (details.periscopes) addPeriscopesGeneric(roofM, spec.periscopes, zDeck, details.grassMound, roofLegoOpts);

    let mound = null;
    let moundSeamChains = null;
    if (details.earthMound) { mound = new MeshBuilder(1e-5); moundSeamChains = addTypeDMound(mound, spec, zDeck); }
    let roofGrass = null;
    if (details.grassMound) {
      roofGrass = new MeshBuilder(1e-5);
      const grassExtra = { moundTexture: Boolean(details.moundTexture), seamChains: moundSeamChains, firingArcs: getTypeDFiringArcs(spec) };
      if (basinCCW) addBasinGrassCap(roofGrass, basinCCW, zDeck, hTotal + 0.14, pCuts, 0.02, 0.07, grassExtra);
      else addRoofGrassCap(roofGrass, spec.rawBodyGrassD1, spec.bodyGrassRadii, hTotal, rRoof, 0.08, 0.14, 4, pCuts, roofLegoOpts, grassExtra);
    }

    if (details.doorsGrille && spec.doorsRecommended && spec.doors) {
      addRobustDoorHingeMount(korpC, spec.doors.r238Pivot, spec.doors.metrics, hFloor, hKorpus);
      addRobustDoorHingeMount(korpC, spec.doors.r239Pivot, spec.doors.metrics, hFloor, hKorpus);
    }

    const fKorpC = maybeMirror(korpC);
    if (mirrored) addGenericBottomStamp(fKorpC, mirrorRingX(outer), stampLabel, mmPerM, { centerX: -stampCx, centerY: stampCy, maxWidthM: 3.1, maxHeightM: 1.15 });
    const periRes = spec.opts.lego ? null : buildInteriorPeriscopesForBunker(spec, {
      roomCentroidXY: [(xIntL + spec.coords.xIntR) * 0.5, (spec.coords.yFrontIn + yRearIn) * 0.5],
    });
    const fKorpM = maybeMirror(korpM), fEqM = maybeMirror(eqMetal), fEqW = maybeMirror(eqWood), fEqL = maybeMirror(eqLining), fEqCr = maybeMirror(eqCrew);
    const fPeriAll = periRes ? maybeMirror(periRes.allMb) : null;
    const fPeriMetal = periRes ? maybeMirror(periRes.allMetal) : null;
    const fPeriGrip = periRes ? maybeMirror(periRes.allGrip) : null;
    const fPeriHeld = periRes ? maybeMirror(periRes.heldMb) : null;
    const fRoofC = maybeMirror(roofC), fRoofM = maybeMirror(roofM), fGrass = maybeMirror(roofGrass), fMound = maybeMirror(mound);
    let doorsObj = null;
    if (details.doorsGrille && spec.doorsRecommended && spec.doors) {
      const dg = buildGenericArticulatedDoors(spec);
      doorsObj = { assembled: maybeMirror(dg.assembled), printPlate: dg.printPlate };
    }

    const korpusBare = mergeAll([fKorpC, fKorpM]);
    const equipOnly  = mergeAll([fEqM, fEqW, fEqL, fEqCr, fPeriAll]);
    const korpusFull = mergeAll([fKorpC, fKorpM, fEqM, fEqW, fEqL, fEqCr, fPeriHeld]);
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
    if (fPeriAll && fPeriAll.faces.length) {
      eqSubs.push({
        key: 'periscope',
        color: MATERIAL_COLORS.metal,
        positionsMm: fPeriAll.toPositionArray(mmPerM),
        renderSubmeshes: [
          ...(fPeriMetal && fPeriMetal.faces.length ? [{ key: 'periscope_metal', color: MATERIAL_COLORS.metal, positionsMm: fPeriMetal.toPositionArray(mmPerM) }] : []),
          ...(fPeriGrip && fPeriGrip.faces.length ? [{ key: 'periscope_grip', color: 0x5c3e26, positionsMm: fPeriGrip.toPositionArray(mmPerM) }] : []),
        ],
      });
    }
    if (fEqCr.faces.length) eqSubs.push(makeCrewSubmesh(fEqCr, mmPerM, MATERIAL_COLORS.crew));
    if (eqSubs.length) parts.equipment = { label: 'Vnitřní vybavení', mesh: equipOnly, qa: equipOnly.verifyManifold(), submeshes: eqSubs };
    if (periRes) {
      parts.interiorPeriscopes = {
        ...periRes.part,
        assembledMesh: fPeriAll,
        assembledQa: fPeriAll.verifyManifold(),
      };
    }

    const roofSubs = [{ key: 'concreteRoof', color: MATERIAL_COLORS.concreteRoof, positionsMm: fRoofC.toPositionArray(mmPerM) }];
    if (fRoofM.faces.length) roofSubs.push({ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: fRoofM.toPositionArray(mmPerM) });
    if (fGrass) roofSubs.push({ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: fGrass.toPositionArray(mmPerM) });
    parts.strecha = { label: 'Střecha (oddělávací)', mesh: roofFull, qa: roofFull.verifyManifold(), submeshes: roofSubs };
    if (fGrass) parts.grass = { label: 'Trávník na stropnici', mesh: fGrass, qa: fGrass.verifyManifold(), attachedToRoof: true, submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: fGrass.toPositionArray(mmPerM) }] };
    if (fMound) parts.mound = { label: 'Čelní a boční zához (samostatný díl)', mesh: fMound, qa: fMound.verifyManifold(), submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: fMound.toPositionArray(mmPerM) }] };
    if (doorsObj) {
      parts.doorsGrille = {
        label: 'Funkční mříž R238 + dveře R239 (vkládací čepy)',
        mesh: doorsObj.printPlate, assembledMesh: doorsObj.assembled,
        qa: doorsObj.printPlate.verifyManifold(), assembledQa: doorsObj.assembled.verifyManifold(),
        submeshes: [{ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: doorsObj.assembled.toPositionArray(mmPerM) }],
      };
    }
    if (embrCol) {
      if (mirrored) embrCol.mirrorX(maybeMirror);
      const ep = embrCol.buildPart();
      if (ep) parts.embrasures = ep;
    }
  }

  return { spec, parts };
}

export function renderLO37DPlanSVG(spec) {
  const W = 760, H = 470, s = 66, cx = W / 2, cyFront = 124;
  const mxSign = spec.mirrored ? -1 : 1;
  const map = (x, y) => [cx + (mxSign * x) * s, cyFront - y * s];
  const { wEars, wBody, earProj, dTotal, tFront, tSideBlind, tSideEmbr, tRear, doorOuterW, doorInnerW } = spec.dimsM;
  const { xBlindOut, xEmbrOut, xEarTip, yFrontOut, yRearOut, yRearIn, yVestFront, xEntrCenter, xVestR, xPierR } = spec.coords;
  const el = [];
  el.push(`<rect width="${W}" height="${H}" fill="#12161c"/>`, `<rect width="${W}" height="${H}" fill="url(#grid-plan)"/>`);
  el.push(`<text x="18" y="24" fill="#e8e6e3" font-size="13" font-weight="600" font-family="Inter, sans-serif">PŮDORYS — ${spec.name}</text>`);
  el.push(`<text x="18" y="40" fill="#8f9aa8" font-size="10" font-family="JetBrains Mono, monospace">Měřítko 1:${spec.scaleDenom} · Jednostranný boční řopík s ochranným uchem (${spec.side === 'D1' ? 'vpravo' : 'vlevo'}) · [ŘOP / ropiky.net]</text>`);
  el.push(`<text x="${cx}" y="66" text-anchor="middle" fill="#d97762" font-size="10.5" font-weight="600">▲ ČELO K NEPŘÍTELI (ZÁHOZ + KAMENNÁ ROVNANINA) ▲</text>`);
  el.push(`<path d="${ptsToPath(spec.outerRingD1, map)} ${ptsToPath(spec.roomPolyD1, map)} ${ptsToPath(spec.vestPolyD1, map)}" fill="url(#hatch-plan)" fill-rule="evenodd" stroke="#d9a441" stroke-width="1.8"/>`);
  el.push(`<path d="${ptsToPath(spec.roomPolyD1, map)}" fill="#171c24" fill-opacity="0.78" stroke="#8a95a5" stroke-width="1.1"/>`);
  el.push(`<path d="${ptsToPath(spec.vestPolyD1, map)}" fill="#171c24" fill-opacity="0.78" stroke="#8a95a5" stroke-width="1.1"/>`);

  // Outer entrance R238 & inner armored door R239 (hinged at rear wall, opens inward toward rear wall)
  const [dRawL, dBot] = map(xEntrCenter - doorOuterW / 2, yRearOut);
  const [dRawR, dTop] = map(xEntrCenter + doorOuterW / 2, yRearIn);
  const rOutPx = doorOuterW * s;
  el.push(`<rect x="${Math.min(dRawL, dRawR).toFixed(1)}" y="${dTop.toFixed(1)}" width="${Math.abs(dRawR - dRawL).toFixed(1)}" height="${(dBot - dTop).toFixed(1)}" fill="#12161c" stroke="#8a95a5" stroke-width="1"/>`);
  el.push(`<line x1="${dRawL.toFixed(1)}" y1="${dTop.toFixed(1)}" x2="${dRawL.toFixed(1)}" y2="${(dTop - rOutPx).toFixed(1)}" stroke="#e8e6e3" stroke-width="1.3"/>`);
  el.push(`<path d="M ${dRawR.toFixed(1)},${dTop.toFixed(1)} A ${rOutPx.toFixed(1)},${rOutPx.toFixed(1)} 0 0,${spec.mirrored ? 1 : 0} ${dRawL.toFixed(1)},${(dTop - rOutPx).toFixed(1)}" fill="none" stroke="#e8e6e3" stroke-width="0.8" stroke-dasharray="3,2"/>`);
  const yDoorMid = (yRearIn + yVestFront) / 2;
  const [iRawL, iTop] = map(xVestR, yDoorMid + doorInnerW / 2);
  const [iRawR, iBot] = map(xPierR, yDoorMid - doorInnerW / 2);
  const rInPx = doorInnerW * s;
  el.push(`<rect x="${Math.min(iRawL, iRawR).toFixed(1)}" y="${iTop.toFixed(1)}" width="${Math.abs(iRawR - iRawL).toFixed(1)}" height="${(iBot - iTop).toFixed(1)}" fill="#171c24" stroke="#8a95a5" stroke-width="1"/>`);
  el.push(`<line x1="${iRawR.toFixed(1)}" y1="${iBot.toFixed(1)}" x2="${(iRawR + mxSign * rInPx).toFixed(1)}" y2="${iBot.toFixed(1)}" stroke="#e8e6e3" stroke-width="1.3"/>`);
  el.push(`<path d="M ${iRawR.toFixed(1)},${iTop.toFixed(1)} A ${rInPx.toFixed(1)},${rInPx.toFixed(1)} 0 0,${spec.mirrored ? 0 : 1} ${(iRawR + mxSign * rInPx).toFixed(1)},${iBot.toFixed(1)}" fill="none" stroke="#e8e6e3" stroke-width="0.8" stroke-dasharray="3,2"/>`);

  // Flanking 60° firing cone (+X in D1, -X in D2)
  const [ex, ey] = map(spec.embrasure.outXY[0], spec.embrasure.outXY[1]);
  const cL = 1.45 * s;
  const fx = mxSign; // +1 right for D1, -1 left for D2
  const x1 = ex + fx * cL * 0.866, y1 = ey - cL * 0.5;
  const x2 = ex + fx * cL * 0.866, y2 = ey + cL * 0.5;
  const sweep = fx > 0 ? 1 : 0;
  el.push(`<path d="M ${ex.toFixed(1)},${ey.toFixed(1)} L ${x1.toFixed(1)},${y1.toFixed(1)} A ${cL.toFixed(1)},${cL.toFixed(1)} 0 0,${sweep} ${x2.toFixed(1)},${y2.toFixed(1)} Z" fill="rgba(107,154,196,0.12)" stroke="#6b9ac4" stroke-width="1.1" stroke-dasharray="4,3"/>`);
  el.push(`<text x="${(ex + fx * cL * 0.62).toFixed(1)}" y="${(ey + 3).toFixed(1)}" text-anchor="middle" fill="#6b9ac4" font-size="9.5" font-weight="600">R245 (60°)</text>`);

  // Ear label
  const [eux, euy] = map((xEmbrOut + xEarTip) / 2, -tFront / 2);
  el.push(`<text x="${eux.toFixed(1)}" y="${(euy + 3).toFixed(1)}" text-anchor="middle" fill="#d9a441" font-size="9" font-weight="600">UCHO</text>`);

  if (spec.opts.details.coolingGrooves && spec.coolingGrooves) {
    el.push(svgCoolingGrooves(spec.coolingGrooves, map));
  }
  // Periscope crosshair
  for (const p of spec.periscopes) {
    const [px, py] = map(p.x, p.y);
    el.push(`<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="4.5" fill="none" stroke="#6b9ac4" stroke-width="1.2"/>`);
    el.push(`<line x1="${(px - 8).toFixed(1)}" y1="${py.toFixed(1)}" x2="${(px + 8).toFixed(1)}" y2="${py.toFixed(1)}" stroke="#6b9ac4" stroke-width="0.9"/>`);
    el.push(`<line x1="${px.toFixed(1)}" y1="${(py - 8).toFixed(1)}" x2="${px.toFixed(1)}" y2="${(py + 8).toFixed(1)}" stroke="#6b9ac4" stroke-width="0.9"/>`);
  }

  const [bRaw, yTop] = map(xBlindOut, yFrontOut);
  const [eRaw, yBot] = map(xEarTip, yRearOut);
  const [mRaw] = map(xEmbrOut, yRearOut);
  const xL = Math.min(bRaw, eRaw), xR = Math.max(bRaw, eRaw);
  const xBL = Math.min(bRaw, mRaw), xBR = Math.max(bRaw, mRaw);
  el.push(dimLineH(xBL, xBR, yBot + 24, `tělo ${fmtDual(wBody, spec)}`, yBot));
  el.push(dimLineH(xL, xR, yBot + 48, `celková šířka vč. ucha ${fmtDual(wEars, spec)} (ucho ${fmtM(earProj)} m)`, yBot));
  el.push(dimLineV(xL - 30, yTop, yBot, fmtDual(dTotal, spec), xL, '#d9a441'));
  el.push(`<text x="18" y="${H - 12}" fill="#8f9aa8" font-size="9.5" font-family="Inter, sans-serif">Stěny: čelo/slepý bok ${fmtM(tFront)}/${fmtM(tSideBlind)} · střílnová ${fmtM(tSideEmbr)} · týl ${fmtM(tRear)} m · vchod 0,65 m (R238 + R241A + R239)</text>`);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Půdorys ${spec.name}">${svgDefs('plan')}${el.join('\n')}</svg>`;
}

export function renderLO37DSection1SVG(spec) {
  const W = 760, H = 390, s = 58, cx = W / 2, yGround = 304;
  const mxSign = spec.mirrored ? -1 : 1;
  const map = (x, z) => [cx + (mxSign * x) * s, yGround - z * s];
  const { wEars, hFloor, hKorpus, hTotal, rRoof } = spec.dimsM;
  const { xBlindOut, xIntL, xIntR, xEmbrOut, xEarTip } = spec.coords;
  const el = [];
  el.push(`<rect width="${W}" height="${H}" fill="#12161c"/>`, `<rect width="${W}" height="${H}" fill="url(#grid-sec1)"/>`);
  el.push(`<text x="18" y="24" fill="#e8e6e3" font-size="13" font-weight="600" font-family="Inter, sans-serif">PODÉLNÝ ŘEZ I–I' — ${spec.name}</text>`);
  el.push(`<line x1="20" y1="${yGround}" x2="${W - 20}" y2="${yGround}" stroke="#4e5968" stroke-width="1" stroke-dasharray="6,3"/>`);
  const [bL0, yTop] = map(xBlindOut, hTotal), [bR0] = map(xEarTip, 0);
  const bL = Math.min(bL0, bR0), bR = Math.max(bL0, bR0);
  const [iL0, yCeil] = map(xIntL, hKorpus), [iR0, yFl] = map(xIntR, hFloor);
  const iL = Math.min(iL0, iR0), iR = Math.max(iL0, iR0);
  const [eLine] = map(xEmbrOut, 0);
  // Longitudinal cut I-I': banked blind side open flush (hTotal - 10 cm), flanking embrasure + ear curbed (+10 cm)!
  const hasCurb = Boolean(spec.opts.details.roofCurb);
  const curbL = hasCurb && spec.mirrored;
  const curbR = hasCurb && !spec.mirrored;
  const shellPath = svgCurbedSectionPath(bL, bR, yGround, yTop, rRoof * s, curbL, curbR, spec.curb.drop * s, spec.curb.rimW * s, spec.curb.slopeRun * s);
  el.push(`<path d="${shellPath}" fill="url(#hatch-sec1)" stroke="#d9a441" stroke-width="1.8"/>`);
  el.push(`<line x1="${eLine.toFixed(1)}" y1="${yTop.toFixed(1)}" x2="${eLine.toFixed(1)}" y2="${yGround}" stroke="#d9a441" stroke-width="1" stroke-dasharray="4,3"/>`);
  el.push(`<rect x="${iL.toFixed(1)}" y="${yCeil.toFixed(1)}" width="${(iR - iL).toFixed(1)}" height="${(yFl - yCeil).toFixed(1)}" fill="#141920" stroke="#8a95a5" stroke-width="1.1"/>`);
  el.push(dimLineV(bR + 28, yTop, yGround, fmtDual(hTotal, spec), bR, '#d9a441'));
  el.push(dimLineH(bL, bR, yGround + 28, `celková šířka vč. ucha ${fmtDual(wEars, spec)}`, yGround));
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
  // Transverse cut II-II': banked front (+Y, left) open flush (hTotal - 10 cm), rear entrance (-Y, right) curbed (+10 cm)!
  const hasCurb = Boolean(spec.opts.details.roofCurb);
  const shellPath = svgCurbedSectionPath(xFront, xRear, yGround, yTop, rRoof * s, false, hasCurb, spec.curb.drop * s, spec.curb.rimW * s, spec.curb.slopeRun * s);
  el.push(`<path d="${shellPath}" fill="url(#hatch-sec2)" stroke="#d9a441" stroke-width="1.8"/>`);
  el.push(`<rect x="${xFIn.toFixed(1)}" y="${yCeil.toFixed(1)}" width="${(xRIn - xFIn).toFixed(1)}" height="${(yFl - yCeil).toFixed(1)}" fill="#141920" stroke="#8a95a5" stroke-width="1.1"/>`);
  el.push(dimLineH(xFront, xRear, yGround + 28, `hloubka ${fmtDual(dTotal, spec)}`, yGround));
  el.push(dimLineV(xRear + 28, yTop, yGround, fmtDual(hTotal, spec), xRear, '#d9a441'));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Řez II-II' ${spec.name}">${svgDefs('sec2')}${el.join('\n')}</svg>`;
}
