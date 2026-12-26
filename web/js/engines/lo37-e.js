// lo37-e.js — Parametric SSOT + Watertight 3D Builder + CAD SVG Blueprints for LO vz. 37 typ E (EN / EZ).
// Primary sources: KST typologie LO vz. 37 (EN/EZ) + dobové foto data/sources/plany/lo-vz-37-typ-e.jpg.
//   - Compact symmetric direct-fire frontal pillbox (1x R245 60° frontal embrasure, flush front vent louver,
//     full baffled rear entrance vestibule R238 + R241A + R239, R244 hand ventilator, 1x R246 periscope).
//   - Dimensions: N = 3.80 × 3.45 × 3.10 m (walls 80/60/50, roof 60) | Z = 4.20 × 4.15 × 3.50 m (walls 120/80/80, roof 100).

import { MeshBuilder, ensureCCW, ensureCW, addLegoFloorTop } from '../geometry/polygon-ops.js?v=LATEST';
import {
  MATERIAL_COLORS, mergeAll, findSegmentContaining, openingRingOnSegment, centeredRectRing,
  roundPolygonCorners, addSteppedEmbrasureInsert, addRoundedRoofLoft, addOpenSideCurbedRoofLoft,
  addRoofGrassCap, addBasinGrassCap, findNearestVertexIdx, svgCurbedSectionPath,
  periscopeCutouts, computeRoofLegoStuds, addKorpusTopRimWithJoints, addRoofBottomWithJoints,
  computeDoorHingeMetrics, addRobustDoorHingeMount, buildGenericArticulatedDoors,
  addPeriscopesGeneric, addGunTableAndMG, addSoldier1938, makeCrewSubmesh, addGenericBottomStamp,
  filterValidCoolingGrooves, makeCoolingGrooveHoleCW, addCoolingGrooveCavity,
  svgCoolingGrooves,
  fmtM, fmtDual, ptsToPath, svgDefs, dimLineH, dimLineV,
  buildInteriorPeriscopesForBunker,
} from '../mesh/lo-shared.js?v=LATEST';
import { isSeparateEmbrasuresScaleAllowed, EmbrasurePlateCollector } from '../mesh/separate-embrasures.js?v=LATEST';
import {
  extractContourChain, makeFiringArc, addContourEmbankmentLobe, applyTurfTextureToMesh,
} from '../mesh/mound-engine.js?v=LATEST';

export const LO37_E_SWITCHERS = [
  {
    key: 'provedeni',
    label: 'Odolnostní provedení (EN / EZ)',
    options: [
      { value: 'N', label: 'Normální (EN · 80/60/50 cm · strop 60)' },
      { value: 'Z', label: 'Zesílený (EZ · 120/80 cm · strop 100)' },
    ],
  },
];

export function computeLO37ESpec(userOpts = {}) {
  const isZ = userOpts.provedeni === 'Z';
  const scaleDenom = Math.max(5, Math.min(1000, Number(userOpts.scaleDenom) || 48));
  const mmPerM = 1000 / scaleDenom;
  const mode = userOpts.mode === 'exterior' ? 'exterior' : 'interior';
  const details = {
    embrasureSteps: true,
    periscopes: true,
    roofCurb: true,
    roofPins: true,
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

  const tFront = isZ ? 1.20 : 0.80;
  const tSide  = isZ ? 0.80 : 0.60;
  const tRear  = isZ ? 0.80 : 0.50;
  const wInt = 2.60;
  const dInt = 2.15;
  const wBody = wInt + 2 * tSide;       // 3.80 m (N) / 4.20 m (Z)
  const dTotal = tFront + dInt + tRear; // 3.45 m (N) / 4.15 m (Z)
  const hFloor = 0.50, hInt = 2.00, hRoof = isZ ? 1.00 : 0.60;
  const hKorpus = hFloor + hInt;
  const hTotal = hKorpus + hRoof;
  const rRoof = isZ ? 0.60 : 0.40; // [PO 11 r=40 / r=60]
  const curb = { drop: 0.10, rimW: 0.14, slopeRun: 0.24 };

  const halfW = wBody / 2;
  const halfWInt = wInt / 2;
  const yFrontOut = 0.00;
  const yFrontIn = -tFront;
  const yRearIn = yFrontIn - dInt;
  const yRearOut = yRearIn - tRear;

  // Clean 6-vertex perimeter (used for LEČO flat roof studs & flat grass without side split points)
  const rawOuterPlain = ensureCCW([
    [-halfW + 0.72, yRearOut],
    [+halfW - 0.72, yRearOut],
    [+halfW, yRearIn + 0.45],
    [+halfW, yFrontOut],
    [-halfW, yFrontOut],
    [-halfW, yRearIn + 0.45],
  ]);
  const outerRadiiPlain = [0.24, 0.24, 0.26, 0.42, 0.42, 0.26];

  // Compact symmetric octagonal-rounded silhouette (exact match to lo-vz-37-typ-e.jpg!)
  // Split points on BOTH banked blind side walls (-X and +X) for open-side recessed roof basin (twin front & rear curbs!)
  const ySideRearRim  = yRearIn + 0.72;
  const ySideRearIn   = ySideRearRim + curb.slopeRun;
  const ySideFrontIn  = -(rRoof + curb.rimW + curb.slopeRun);
  const ySideFrontRim = -(rRoof + curb.rimW);
  const rawOuter = ensureCCW([
    [-halfW + 0.72, yRearOut],
    [+halfW - 0.72, yRearOut],
    [+halfW, yRearIn + 0.45],
    [+halfW, ySideRearRim],
    [+halfW, ySideRearIn],
    [+halfW, ySideFrontIn],
    [+halfW, ySideFrontRim],
    [+halfW, yFrontOut],
    [-halfW, yFrontOut],
    [-halfW, ySideFrontRim],
    [-halfW, ySideFrontIn],
    [-halfW, ySideRearIn],
    [-halfW, ySideRearRim],
    [-halfW, yRearIn + 0.45],
  ]);
  const outerRadii = [0.24, 0.24, 0.26, 0, 0, 0, 0, 0.42, 0.42, 0, 0, 0, 0, 0.26];
  const outerRing = roundPolygonCorners(rawOuter, outerRadii, 4);

  // Interior room + baffled rear entrance vestibule on rear-left, door opening right into firing chamber
  const xVestL = -0.82, xVestR = -0.04;
  const yVestFront = yRearIn + 0.70;
  const yBaffleFront = yVestFront + 0.45;
  const xPierR = xVestR + 0.30; // thin R239 doorway wall

  const roomPolyCCW = ensureCCW([
    [xPierR, yRearIn],
    [+halfWInt - 0.25, yRearIn],
    [+halfWInt, yRearIn + 0.45],
    [+halfWInt, yFrontIn],
    [-halfWInt, yFrontIn],
    [-halfWInt, yBaffleFront],
    [xPierR, yBaffleFront],
  ]);

  const vestPolyCCW = ensureCCW([
    [xVestL, yRearIn],
    [xVestR, yRearIn],
    [xVestR, yVestFront],
    [xVestL, yVestFront],
  ]);

  const zEmbrAxis = hFloor + 1.30;
  const embrasure = {
    outXY: [0.00, yFrontOut],
    inXY:  [0.00, yFrontIn],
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
    { x: +0.72, y: yFrontIn - 0.48, r: Math.max(0.075, 0.65 / mmPerM) },
  ];

  const pins = {
    r: Math.min(0.12, Math.max(0.09, 1.0 / mmPerM)),
    h: Math.min(0.24, Math.max(0.15, 2.2 / mmPerM)),
    clearR: 0.20 / mmPerM, clearH: 0.32 / mmPerM, // (Vilda 18.12. 17:02) univerzální pravidlo: radiální vůle ~0,2 mm vytištěno
    list: [
      { x: -halfW + tSide * 0.48, y: -tFront * 0.65 },
      { x: +halfW - tSide * 0.48, y: -tFront * 0.65 },
      { x: +halfW - tSide * 0.48, y: yRearIn + 0.55 },
      { x: -halfW + tSide * 0.52, y: yRearIn + 0.55 },
    ],
  };

  const crew = {
    count: 3,
    positions: [
      { role: 'střelec LK vz. 26',        pose: 'gunner',     x:  0.00, y: yFrontIn - 0.58, facing: Math.PI / 2 },
      { role: 'nabíječ / pomocník',       pose: 'loader',     x: -0.68, y: yFrontIn - 0.58, facing: Math.PI / 2 - 0.3 },
      { role: 'velitel / pozorovatel R246', pose: 'periscope', x: +0.72, y: yFrontIn - 0.91, facing: Math.PI / 2 },
    ],
  };

  const warnings = [];
  if (tRear * mmPerM < 2.0) warnings.push(`Tenká týlní stěna (${(tRear * mmPerM).toFixed(2)} mm v 1:${scaleDenom}) — doporučeno SLA nebo Exteriér.`);

  return {
    id: `lo37-e${isZ ? 'z' : 'n'}`,
    engine: 'lo37-e',
    name: `LO vz. 37 — typ E (${isZ ? 'EZ zesílený' : 'EN normální'})`,
    isZ, scaleDenom, mmPerM,
    opts: {
      mode, scaleDenom, provedeni: isZ ? 'Z' : 'N', details, equipment,
      lego: !!userOpts.lego,
      grilleOpenDeg: Number(userOpts.grilleOpenDeg) || 0,
      doorOpenDeg: Number(userOpts.doorOpenDeg) || 0,
    },
    dimsM: {
      wEars: wBody, wBody, wInt, dTotal, dInt,
      tFront, tSide, tRear, hFloor, hInt, hRoof, hKorpus, hTotal, rRoof,
      doorOuterW, doorOuterH, doorOuterSillZ, doorInnerW, doorInnerH, doorInnerSillZ,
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
      doorOuterW: +(doorOuterW * mmPerM).toFixed(1),
      doorOuterH: +(doorOuterH * mmPerM).toFixed(1),
    },
    coords: {
      halfW, halfWInt, yFrontOut, yFrontIn, yRearIn, yRearOut,
      xVestL, xVestR, yVestFront, yBaffleFront, xPierR, xEntrCenter,
      ySideRearRim, ySideRearIn, ySideFrontIn, ySideFrontRim,
    },
    curb,
    rawOuter, outerRadii, outerRing, rawOuterPlain, outerRadiiPlain, roomPolyCCW, vestPolyCCW,
    embrasure, periscopes, pins, crew, warnings,
    coolingGrooves: [
      { cx: +halfWInt - 0.21, cy: yFrontIn - 0.72, angle: -Math.PI / 2, length: 0.85, width: 0.15 },
    ],
    doorsRecommended: scaleDenom <= 100,
    doors: (() => {
      const m = computeDoorHingeMetrics(mmPerM);
      const wallClr = Math.max(0.055, m.rIn + 0.015);
      const clrM = 0.35 / mmPerM; // 0.35 mm uniform print clearance on all 4 sides
      return {
        metrics: m,
        pivotR: m.pivotR, socketClearR: m.socketClearR, barR: m.barR,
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
        // R239 inner armored door: on RIGHT (+X) side of vestibule, hinges at REAR wall (u týlové stěny, yRearIn + wallClr), opens inward toward rear wall!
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
    variant: { id: isZ ? 'EZ' : 'EN', angleDeg: 60 },
  };
}

function getTypeEFiringArcs(spec) {
  const em = spec.embrasure;
  return [makeFiringArc(em.inXY, em.fireDir, 30, em.z - 0.32, 0.14)];
}

function addTypeESideMounds(moundMb, spec, zDeck) {
  // Symmetric organic side embankments hugging BOTH blind flanks (-X and +X) along the exact outer contour,
  // smoothly meeting the open-side roof basin when grassMound is ON, strictly clear of frontal 60° firing arc & rear entrance!
  const { hTotal, rRoof } = spec.dimsM;
  const { halfW, yRearOut, ySideFrontRim, ySideRearRim } = spec.coords;
  const outer = ensureCCW(spec.outerRing);
  const zWallTop = hTotal - rRoof;
  const hasRoofTurf = Boolean(spec.opts.details.grassMound);
  const zTurfSeam = hTotal + 0.125;
  const firingArcs = getTypeEFiringArcs(spec);

  const leftChain  = extractContourChain(outer, [-halfW - 0.3, -0.35], [-halfW - 0.3, yRearOut + 0.35]);
  const rightChain = extractContourChain(outer, [+halfW + 0.3, yRearOut + 0.35], [+halfW + 0.3, -0.35]);
  const slopeR = (spec.curb && spec.curb.slopeRun) || 0.22;

  const useTex = Boolean(spec.opts.details.moundTexture && !spec.opts.lego);
  const dst = useTex ? new MeshBuilder(1e-5) : moundMb;
  const seamChains = [];
  for (const ch of [leftChain, rightChain]) {
    if (ch.length < 2) continue;
    const res = addContourEmbankmentLobe(dst, {
      chainPts: ch,
      outerPolyCCW: outer,
      zGround: 0, zWallTop, zDeck, rRoof, hasRoofTurf, zTurfSeam,
      runM: (hasRoofTurf ? zTurfSeam : zDeck) * 1.40,
      firingArcs,
      maxStepM: 0.28, wallEps: 0.008, hugFillet: true, seamReachM: 0.10,
      filletMaskFn: ([, y]) => (y >= ySideRearRim + slopeR + 0.12 && y <= ySideFrontRim - slopeR - 0.12) ? 1.0 : 0.0,
    });
    if (res.seamChain.length >= 2) seamChains.push(res.seamChain);
  }
  if (useTex) {
    const texMb = applyTurfTextureToMesh(dst, {
      zLockBottom: 0, ampM: 0.040, noiseScaleM: 1.0, maxEdgeM: 0.30, subdivRounds: 2,
      concretePolyCCW: outer,
      seamChains: hasRoofTurf ? seamChains : null,
      firingArcs, positiveOnly: true,
    });
    moundMb.mergeFrom(texMb, 1.0);
  }
  return seamChains;
}

export function buildLO37EModel(spec) {
  const { mmPerM } = spec;
  const { hFloor, hKorpus, hTotal, rRoof, tFront, tRear, doorOuterW, doorOuterH, doorOuterSillZ, doorInnerW, doorInnerH, doorInnerSillZ } = spec.dimsM;
  const { xEntrCenter, yRearOut, yRearIn, yVestFront, xVestR, xPierR } = spec.coords;
  const { embrasure, details, equipment } = { embrasure: spec.embrasure, details: spec.opts.details, equipment: spec.opts.equipment };
  const outer = ensureCCW(spec.outerRing);
  const parts = {};
  const stampLabel = `LO vz. 37 — ${spec.isZ ? 'EZ' : 'EN'}`;

  // Flush front exhaust louver grille (characteristic detail left of frontal embrasure in lo-vz-37-typ-e.jpg!)
  const addFrontVentLouver = (metalMb) => {
    const vx = -0.95, vz = embrasure.z + 0.04;
    metalMb.addBox(vx - 0.11, -0.05, vz - 0.11, vx + 0.11, 0.01, vz + 0.11);
  };

  const useCurb = Boolean(details.roofCurb && !spec.opts.lego);
  const { curb } = spec;
  const buildTypeECurbZones = (top2D) => {
    const { halfW, yRearOut, ySideRearRim, ySideFrontRim } = spec.coords;
    const xTop = halfW - rRoof;
    const yRearRim = yRearOut + rRoof + curb.rimW;
    const yRearBas = yRearRim + curb.slopeRun;
    return {
      curbs: [
        // 1. Front direct-fire parapet curb (+Y, straight inner bevel)
        {
          iStart: findNearestVertexIdx(top2D, +xTop, ySideFrontRim),
          iEnd:   findNearestVertexIdx(top2D, -xTop, ySideFrontRim),
          rimInnerMidPts: [],
          basinInnerMidPts: [],
        },
        // 2. Rear entrance parapet curb (-Y + rear bevels)
        {
          iStart: findNearestVertexIdx(top2D, -xTop, ySideRearRim),
          iEnd:   findNearestVertexIdx(top2D, +xTop, ySideRearRim),
          rimInnerMidPts: [
            [-xTop + 0.42, yRearRim],
            [+xTop - 0.42, yRearRim],
          ],
          basinInnerMidPts: [
            [-xTop + 0.50, yRearBas],
            [+xTop - 0.50, yRearBas],
          ],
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

    const useSepEmbr = Boolean(details.separateEmbrasures) && isSeparateEmbrasuresScaleAllowed(spec.scaleDenom);
    const embrCol = useSepEmbr ? new EmbrasurePlateCollector(mmPerM) : null;
    const segFront = findSegmentContaining(outer, embrasure.outXY[0], embrasure.outXY[1], 0.08);
    if (segFront) {
      const du = (embrasure.concreteOuterW / 2) / segFront.len;
      const op = { u0: segFront.u - du, u1: segFront.u + du, z0: embrasure.z - embrasure.concreteOuterH / 2, z1: embrasure.z + embrasure.concreteOuterH / 2 };
      pushOp(segFront, op);
      const r0 = openingRingOnSegment(segFront.a, segFront.b, op.u0, op.u1, op.z0, op.z1);
      const dx = segFront.b[0] - segFront.a[0], dy = segFront.b[1] - segFront.a[1];
      const dirU = [dx / segFront.len, dy / segFront.len], normalIn = [-dy / segFront.len, dx / segFront.len];
      const cXY = [segFront.a[0] + segFront.u * dx, segFront.a[1] + segFront.u * dy];
      const steps = details.embrasureSteps ? embrasure.steps : [embrasure.steps[0], embrasure.steps[embrasure.steps.length - 1]];
      if (embrCol) {
        embrCol.addEmbrasure(concrete, {
          rOut: r0, rInner: null, centerXY: cXY, dirU, normalIn, zMid: embrasure.z,
          wallT: tFront, steps, closedBack: true,
          segMarginM: Math.min(op.u0, 1 - op.u1) * segFront.len, label: 'Č',
        });
      } else {
        const r1 = centeredRectRing(cXY, dirU, normalIn, tFront * 0.85, embrasure.concreteOuterW - 0.02, embrasure.z, embrasure.concreteOuterH - 0.02);
        concrete.addSteppedTunnel([r0, r1], true);
        addSteppedEmbrasureInsert(metal, cXY, dirU, normalIn, embrasure.z, tFront, steps, embrasure.concreteOuterW - 0.01, embrasure.concreteOuterH - 0.01, true);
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

    const pCuts = periscopeCutouts(spec.periscopes, mmPerM, details.periscopes);
    const roofLegoPts = spec.opts.lego ? computeRoofLegoStuds(spec.rawOuterPlain, spec.outerRadiiPlain, rRoof, 0.08, 4, mmPerM, pCuts) : [];
    const roofLegoOpts = spec.opts.lego ? { lego: true, mmPerM, studPts: roofLegoPts } : null;
    addGenericBottomStamp(concrete, outer, stampLabel, mmPerM, { centerX: 0, centerY: -1.7, maxWidthM: 2.6, maxHeightM: 1.1 });
    for (let i = 0; i < outer.length; i++) concrete.addVerticalWallWithOpenings(outer[i], outer[(i + 1) % outer.length], 0, zWallTop, ops.get(i));
    let zDeck = hTotal, basinCCW = null;
    if (useCurb) {
      const res = addOpenSideCurbedRoofLoft(concrete, spec.rawOuter, spec.outerRadii, zWallTop, hTotal, rRoof, 8, 4, curb.drop, buildTypeECurbZones);
      zDeck = res.zDeck;
      basinCCW = res.basinFloorCCW;
    } else {
      addRoundedRoofLoft(concrete, spec.rawOuter, spec.outerRadii, zWallTop, hTotal, rRoof, 8, 4, roofLegoOpts);
    }
    addFrontVentLouver(metal);
    if (details.periscopes) addPeriscopesGeneric(metal, spec.periscopes, zDeck, details.grassMound, roofLegoOpts);

    const printable = mergeAll([concrete, metal]);
    parts.exterior = {
      label: 'Exteriér (1 díl)', mesh: printable, qa: printable.verifyManifold(),
      submeshes: [
        { key: 'concrete', color: MATERIAL_COLORS.concrete, positionsMm: concrete.toPositionArray(mmPerM) },
        ...(metal.faces.length ? [{ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: metal.toPositionArray(mmPerM) }] : []),
      ],
    };
    let moundSeamChains = null;
    if (details.earthMound) {
      const mound = new MeshBuilder(1e-5);
      moundSeamChains = addTypeESideMounds(mound, spec, zDeck);
      parts.mound = { label: 'Boční záhozy (samostatný díl)', mesh: mound, qa: mound.verifyManifold(), submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: mound.toPositionArray(mmPerM) }] };
    }
    if (details.grassMound) {
      const grass = new MeshBuilder(1e-5);
      const grassExtra = { moundTexture: Boolean(details.moundTexture), seamChains: moundSeamChains, firingArcs: getTypeEFiringArcs(spec) };
      if (basinCCW) addBasinGrassCap(grass, basinCCW, zDeck, hTotal + 0.14, pCuts, 0.02, 0.07, grassExtra);
      else addRoofGrassCap(grass, spec.rawOuterPlain, spec.outerRadiiPlain, hTotal, rRoof, 0.08, 0.14, 4, pCuts, roofLegoOpts, grassExtra);
      parts.grass = { label: 'Terénní zához (tráva)', mesh: grass, qa: grass.verifyManifold(), submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: grass.toPositionArray(mmPerM) }] };
    }
    if (embrCol) { const ep = embrCol.buildPart(); if (ep) parts.embrasures = ep; }
  } else {
    const korpC = new MeshBuilder(1e-5), korpM = new MeshBuilder(1e-5);
    const holeRoom = ensureCW(spec.roomPolyCCW), holeVest = ensureCW(spec.vestPolyCCW);
    const outerOps = new Map(), roomOps = new Map(), vestOps = new Map();
    const pushOp = (m, seg, op) => { if (!seg) return; if (!m.has(seg.idx)) m.set(seg.idx, []); m.get(seg.idx).push(op); };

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
          wallT: tFront, innerW: embrasure.innerW, innerH: embrasure.innerH, steps, closedBack: false,
          segMarginM: Math.min(opOut.u0, 1 - opOut.u1) * sOut.len, label: 'Č',
        });
      } else {
        korpC.addSteppedTunnel([rOut, rIn], false);
        addSteppedEmbrasureInsert(korpM, cXY, dirU, normalIn, embrasure.z, tFront, steps, embrasure.concreteOuterW - 0.01, embrasure.concreteOuterH - 0.01, false);
      }
    }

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

    const yDoorMid = (yRearIn + yVestFront) / 2;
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

    addGenericBottomStamp(korpC, outer, stampLabel, mmPerM, { centerX: 0, centerY: -1.7, maxWidthM: 2.6, maxHeightM: 1.1 });
    const activeGrooves = details.coolingGrooves
      ? filterValidCoolingGrooves(spec.coolingGrooves, spec.roomPolyCCW) : [];
    addLegoFloorTop(korpC, ensureCCW(spec.roomPolyCCW), activeGrooves.map(g => makeCoolingGrooveHoleCW(g, hFloor)), hFloor, spec.opts.lego, spec.mmPerM);
    for (const g of activeGrooves) addCoolingGrooveCavity(korpC, g, hFloor);
    addLegoFloorTop(korpC, ensureCCW(spec.vestPolyCCW), [], hFloor, spec.opts.lego, spec.mmPerM);
    const rimLegoPts = addKorpusTopRimWithJoints(korpC, outer, [holeRoom, holeVest], hKorpus, spec.dimsM.hRoof, spec);
    for (let i = 0; i < outer.length; i++) korpC.addVerticalWallWithOpenings(outer[i], outer[(i + 1) % outer.length], 0, hKorpus, outerOps.get(i));
    for (let i = 0; i < holeRoom.length; i++) korpC.addVerticalWallWithOpenings(holeRoom[i], holeRoom[(i + 1) % holeRoom.length], hFloor, hKorpus, roomOps.get(i));
    for (let i = 0; i < holeVest.length; i++) korpC.addVerticalWallWithOpenings(holeVest[i], holeVest[(i + 1) % holeVest.length], hFloor, hKorpus, vestOps.get(i));
    addFrontVentLouver(korpM);

    const eqMetal = new MeshBuilder(1e-5), eqWood = new MeshBuilder(1e-5), eqLining = new MeshBuilder(1e-5), eqCrew = new MeshBuilder(1e-5);
    if (equipment.tables) addGunTableAndMG(eqMetal, eqWood, embrasure.inXY, embrasure.fireDir, hFloor, mmPerM, false, embrasure.z, Boolean(details.coolingGrooves));
    if (equipment.ventilator) {
      const yb = spec.coords.yBaffleFront;
      eqMetal.addBox(-0.72, yb + 0.02, hFloor + 0.85, -0.46, yb + 0.22, hFloor + 1.15);
      eqMetal.addCylinder(-0.59, yb + 0.12, 0.085, hFloor + 1.14, hKorpus - 0.06, 12);
    }
    if (equipment.crates) eqWood.addBox(spec.coords.halfWInt - 0.50, yRearIn + 0.54, hFloor - 0.005, spec.coords.halfWInt - 0.10, yRearIn + 0.84, hFloor + 0.34);
    if (equipment.lining) {
      const plankT = Math.max(0.036, 0.5 / mmPerM);
      for (let z = hFloor + 0.05; z + 0.10 <= hKorpus - 0.04; z += 0.24) {
        eqLining.addBox(spec.coords.halfWInt - plankT, yRearIn + 0.48, z, spec.coords.halfWInt - 0.005, spec.coords.yFrontIn - 0.06, Math.min(z + 0.21, hKorpus - 0.04));
      }
    }
    if (equipment.crew) for (const p of spec.crew.positions) addSoldier1938(eqCrew, p.x, p.y, p.facing, hFloor, p.pose);

    const pCuts = periscopeCutouts(spec.periscopes, mmPerM, details.periscopes);
    const roofLegoPts = spec.opts.lego ? computeRoofLegoStuds(spec.rawOuterPlain, spec.outerRadiiPlain, rRoof, 0.08, 4, mmPerM, pCuts) : [];
    const roofLegoOpts = spec.opts.lego ? { lego: true, mmPerM, studPts: roofLegoPts } : null;
    const roofC = new MeshBuilder(1e-5), roofM = new MeshBuilder(1e-5);
    const zFil = hTotal - rRoof;
    for (let i = 0; i < outer.length; i++) roofC.addVerticalWall(outer[i], outer[(i + 1) % outer.length], hKorpus, zFil);
    let zDeck = hTotal, basinCCW = null;
    if (useCurb) {
      const res = addOpenSideCurbedRoofLoft(roofC, spec.rawOuter, spec.outerRadii, zFil, hTotal, rRoof, 8, 4, curb.drop, buildTypeECurbZones);
      zDeck = res.zDeck;
      basinCCW = res.basinFloorCCW;
    } else {
      addRoundedRoofLoft(roofC, spec.rawOuter, spec.outerRadii, zFil, hTotal, rRoof, 8, 4, roofLegoOpts);
    }
    addRoofBottomWithJoints(roofC, outer, hKorpus, spec.dimsM.hRoof, spec, rimLegoPts);
    if (details.periscopes) addPeriscopesGeneric(roofM, spec.periscopes, zDeck, details.grassMound, roofLegoOpts);

    let mound = null;
    let moundSeamChains = null;
    if (details.earthMound) { mound = new MeshBuilder(1e-5); moundSeamChains = addTypeESideMounds(mound, spec, zDeck); }
    let roofGrass = null;
    if (details.grassMound) {
      roofGrass = new MeshBuilder(1e-5);
      const grassExtra = { moundTexture: Boolean(details.moundTexture), seamChains: moundSeamChains, firingArcs: getTypeEFiringArcs(spec) };
      if (basinCCW) addBasinGrassCap(roofGrass, basinCCW, zDeck, hTotal + 0.14, pCuts, 0.02, 0.07, grassExtra);
      else addRoofGrassCap(roofGrass, spec.rawOuterPlain, spec.outerRadiiPlain, hTotal, rRoof, 0.08, 0.14, 4, pCuts, roofLegoOpts, grassExtra);
    }

    if (details.doorsGrille && spec.doorsRecommended && spec.doors) {
      addRobustDoorHingeMount(korpC, spec.doors.r238Pivot, spec.doors.metrics, hFloor, hKorpus);
      addRobustDoorHingeMount(korpC, spec.doors.r239Pivot, spec.doors.metrics, hFloor, hKorpus);
    }

    const periRes = spec.opts.lego ? null : buildInteriorPeriscopesForBunker(spec, {
      roomCentroidXY: [0, (spec.coords.yFrontIn + yRearIn) * 0.5],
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
    if (eqLining.faces.length) eqSubs.push({ key: 'woodLining', color: MATERIAL_COLORS.woodLining, positionsMm: eqLining.toPositionArray(mmPerM) });
    if (eqWood.faces.length)   eqSubs.push({ key: 'woodFurniture', color: MATERIAL_COLORS.woodFurniture, positionsMm: eqWood.toPositionArray(mmPerM) });
    if (eqMetal.faces.length)  eqSubs.push({ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: eqMetal.toPositionArray(mmPerM) });
    if (periRes)               eqSubs.push(periRes.submesh);
    if (eqCrew.faces.length)   eqSubs.push(makeCrewSubmesh(eqCrew, mmPerM, MATERIAL_COLORS.crew));
    if (eqSubs.length) parts.equipment = { label: 'Vnitřní vybavení', mesh: equipOnly, qa: equipOnly.verifyManifold(), submeshes: eqSubs };
    if (periRes) parts.interiorPeriscopes = periRes.part;

    const roofSubs = [{ key: 'concreteRoof', color: MATERIAL_COLORS.concreteRoof, positionsMm: roofC.toPositionArray(mmPerM) }];
    if (roofM.faces.length) roofSubs.push({ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: roofM.toPositionArray(mmPerM) });
    if (roofGrass) roofSubs.push({ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: roofGrass.toPositionArray(mmPerM) });
    parts.strecha = { label: 'Střecha (oddělávací)', mesh: roofFull, qa: roofFull.verifyManifold(), submeshes: roofSubs };
    if (roofGrass) parts.grass = { label: 'Trávník na stropnici', mesh: roofGrass, qa: roofGrass.verifyManifold(), attachedToRoof: true, submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: roofGrass.toPositionArray(mmPerM) }] };
    if (mound) parts.mound = { label: 'Boční záhozy (samostatný díl)', mesh: mound, qa: mound.verifyManifold(), submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: mound.toPositionArray(mmPerM) }] };
    if (details.doorsGrille && spec.doorsRecommended && spec.doors) {
      const dg = buildGenericArticulatedDoors(spec);
      parts.doorsGrille = {
        label: 'Funkční mříž R238 + dveře R239 (vkládací čepy)',
        mesh: dg.printPlate, assembledMesh: dg.assembled,
        qa: dg.printPlate.verifyManifold(), assembledQa: dg.assembled.verifyManifold(),
        submeshes: [{ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: dg.assembled.toPositionArray(mmPerM) }],
      };
    }
    if (embrCol) { const ep = embrCol.buildPart(); if (ep) parts.embrasures = ep; }
  }
  return { spec, parts };
}

export function renderLO37EPlanSVG(spec) {
  const W = 760, H = 470, s = 72, cx = W / 2 - 15, cyFront = 130;
  const map = (x, y) => [cx + x * s, cyFront - y * s];
  const { wBody, dTotal, tFront, tSide, tRear, doorOuterW, doorInnerW } = spec.dimsM;
  const { halfW, yFrontOut, yRearOut, yRearIn, yVestFront, xEntrCenter, xVestR, xPierR } = spec.coords;
  const el = [];
  el.push(`<rect width="${W}" height="${H}" fill="#12161c"/>`, `<rect width="${W}" height="${H}" fill="url(#grid-plan)"/>`);
  el.push(`<text x="18" y="24" fill="#e8e6e3" font-size="13" font-weight="600" font-family="Inter, sans-serif">PŮDORYS — ${spec.name}</text>`);
  el.push(`<text x="18" y="40" fill="#8f9aa8" font-size="10" font-family="JetBrains Mono, monospace">Měřítko 1:${spec.scaleDenom} · Přímá čelní střílna R245 (60°) · Zalomený vchod · [KST EN/EZ]</text>`);
  el.push(`<text x="${cx}" y="62" text-anchor="middle" fill="#d97762" font-size="10.5" font-weight="600">▲ SMĚR PŘÍMÉ PALBY (60°) ▲</text>`);
  el.push(`<path d="${ptsToPath(spec.outerRing, map)} ${ptsToPath(spec.roomPolyCCW, map)} ${ptsToPath(spec.vestPolyCCW, map)}" fill="url(#hatch-plan)" fill-rule="evenodd" stroke="#d9a441" stroke-width="1.8"/>`);
  el.push(`<path d="${ptsToPath(spec.roomPolyCCW, map)}" fill="#171c24" fill-opacity="0.78" stroke="#8a95a5" stroke-width="1.1"/>`);
  el.push(`<path d="${ptsToPath(spec.vestPolyCCW, map)}" fill="#171c24" fill-opacity="0.78" stroke="#8a95a5" stroke-width="1.1"/>`);
  if (spec.opts.details.coolingGrooves && spec.coolingGrooves) {
    el.push(svgCoolingGrooves(spec.coolingGrooves, map));
  }

  // Outer entrance R238 & inner armored door R239 (right side of vestibule, hinged at rear wall, opens toward rear wall)
  const [dLx, dBot] = map(xEntrCenter - doorOuterW / 2, yRearOut);
  const [dRx, dTop] = map(xEntrCenter + doorOuterW / 2, yRearIn);
  const rOutPx = doorOuterW * s;
  el.push(`<rect x="${dLx.toFixed(1)}" y="${dTop.toFixed(1)}" width="${(dRx - dLx).toFixed(1)}" height="${(dBot - dTop).toFixed(1)}" fill="#12161c" stroke="#8a95a5" stroke-width="1"/>`);
  el.push(`<line x1="${dLx.toFixed(1)}" y1="${dTop.toFixed(1)}" x2="${dLx.toFixed(1)}" y2="${(dTop - rOutPx).toFixed(1)}" stroke="#e8e6e3" stroke-width="1.3"/>`);
  el.push(`<path d="M ${dRx.toFixed(1)},${dTop.toFixed(1)} A ${rOutPx.toFixed(1)},${rOutPx.toFixed(1)} 0 0,0 ${dLx.toFixed(1)},${(dTop - rOutPx).toFixed(1)}" fill="none" stroke="#e8e6e3" stroke-width="0.8" stroke-dasharray="3,2"/>`);
  const yDoorMid = (yRearIn + yVestFront) / 2;
  const [iLx, iTop] = map(xVestR, yDoorMid + doorInnerW / 2);
  const [iRx, iBot] = map(xPierR, yDoorMid - doorInnerW / 2);
  const rInPx = doorInnerW * s;
  el.push(`<rect x="${iLx.toFixed(1)}" y="${iTop.toFixed(1)}" width="${(iRx - iLx).toFixed(1)}" height="${(iBot - iTop).toFixed(1)}" fill="#171c24" stroke="#8a95a5" stroke-width="1"/>`);
  el.push(`<line x1="${iRx.toFixed(1)}" y1="${iBot.toFixed(1)}" x2="${(iRx + rInPx).toFixed(1)}" y2="${iBot.toFixed(1)}" stroke="#e8e6e3" stroke-width="1.3"/>`);
  el.push(`<path d="M ${iRx.toFixed(1)},${iTop.toFixed(1)} A ${rInPx.toFixed(1)},${rInPx.toFixed(1)} 0 0,1 ${(iRx + rInPx).toFixed(1)},${iBot.toFixed(1)}" fill="none" stroke="#e8e6e3" stroke-width="0.8" stroke-dasharray="3,2"/>`);
  const [ex, ey] = map(0, yFrontOut);
  const cL = 1.2 * s;
  el.push(`<path d="M ${ex.toFixed(1)},${ey.toFixed(1)} L ${(ex - cL * 0.5).toFixed(1)},${(ey - cL * 0.866).toFixed(1)} A ${cL.toFixed(1)},${cL.toFixed(1)} 0 0,1 ${(ex + cL * 0.5).toFixed(1)},${(ey - cL * 0.866).toFixed(1)} Z" fill="rgba(107,154,196,0.10)" stroke="#6b9ac4" stroke-width="1" stroke-dasharray="4,3"/>`);
  const [bL, yTop] = map(-halfW, yFrontOut), [bR, yBot] = map(+halfW, yRearOut);
  el.push(dimLineH(bL, bR, yBot + 28, `šířka ${fmtDual(wBody, spec)}`, yBot));
  el.push(dimLineV(bR + 28, yTop, yBot, fmtDual(dTotal, spec), bR, '#d9a441'));
  el.push(`<text x="18" y="${H - 14}" fill="#8f9aa8" font-size="9.5" font-family="Inter, sans-serif">Stěny: čelo ${fmtM(tFront)} · boky ${fmtM(tSide)} · týl ${fmtM(tRear)} m · 1× LK vz. 26 (60°) · posádka 2–3 muži</text>`);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Půdorys ${spec.name}">${svgDefs('plan')}${el.join('\n')}</svg>`;
}

export function renderLO37ESection1SVG(spec) {
  const W = 760, H = 390, s = 64, cx = W / 2 - 15, yGround = 304;
  const map = (x, z) => [cx + x * s, yGround - z * s];
  const { wBody, wInt, hFloor, hKorpus, hTotal, rRoof } = spec.dimsM;
  const el = [];
  el.push(`<rect width="${W}" height="${H}" fill="#12161c"/>`, `<rect width="${W}" height="${H}" fill="url(#grid-sec1)"/>`);
  el.push(`<text x="18" y="24" fill="#e8e6e3" font-size="13" font-weight="600" font-family="Inter, sans-serif">PODÉLNÝ ŘEZ I–I' — ${spec.name}</text>`);
  el.push(`<line x1="20" y1="${yGround}" x2="${W - 20}" y2="${yGround}" stroke="#4e5968" stroke-width="1" stroke-dasharray="6,3"/>`);
  const [bL, yTop] = map(-wBody / 2, hTotal), [bR] = map(+wBody / 2, 0), [iL, yCeil] = map(-wInt / 2, hKorpus), [iR, yFl] = map(+wInt / 2, hFloor);
  // Longitudinal cut I-I' cuts across BOTH banked side walls (-X and +X): open flush at zDeck (hTotal - 10 cm) on both sides!
  const dropPx = (spec.opts.details.roofCurb ? spec.curb.drop : 0) * s;
  const shellPath = svgCurbedSectionPath(bL, bR, yGround, yTop, rRoof * s, false, false, dropPx, spec.curb.rimW * s, spec.curb.slopeRun * s);
  el.push(`<path d="${shellPath}" fill="url(#hatch-sec1)" stroke="#d9a441" stroke-width="1.8"/>`);
  if (spec.opts.details.roofCurb) {
    el.push(`<line x1="${(bL + rRoof * s).toFixed(1)}" y1="${yTop.toFixed(1)}" x2="${(bR - rRoof * s).toFixed(1)}" y2="${yTop.toFixed(1)}" stroke="#d9a441" stroke-width="1" stroke-dasharray="4,3"/>`);
  }
  el.push(`<rect x="${iL.toFixed(1)}" y="${yCeil.toFixed(1)}" width="${(iR - iL).toFixed(1)}" height="${(yFl - yCeil).toFixed(1)}" fill="#141920" stroke="#8a95a5" stroke-width="1.1"/>`);
  el.push(dimLineV(bR + 28, yTop, yGround, fmtDual(hTotal, spec), bR, '#d9a441'));
  el.push(dimLineH(bL, bR, yGround + 28, `šířka ${fmtDual(wBody, spec)}`, yGround));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Řez I-I' ${spec.name}">${svgDefs('sec1')}${el.join('\n')}</svg>`;
}

export function renderLO37ESection2SVG(spec) {
  const W = 760, H = 390, s = 64, xFront = 220, yGround = 304;
  const map = (yModel, z) => [xFront + (-yModel) * s, yGround - z * s];
  const { dTotal, hFloor, hKorpus, hTotal, rRoof } = spec.dimsM;
  const { yFrontIn, yRearIn, yRearOut } = spec.coords;
  const el = [];
  el.push(`<rect width="${W}" height="${H}" fill="#12161c"/>`, `<rect width="${W}" height="${H}" fill="url(#grid-sec2)"/>`);
  el.push(`<text x="18" y="24" fill="#e8e6e3" font-size="13" font-weight="600" font-family="Inter, sans-serif">PŘÍČNÝ ŘEZ II–II' — ${spec.name}</text>`);
  el.push(`<line x1="20" y1="${yGround}" x2="${W - 20}" y2="${yGround}" stroke="#4e5968" stroke-width="1" stroke-dasharray="6,3"/>`);
  const [xRear, yTop] = map(yRearOut, hTotal), [xFIn, yCeil] = map(yFrontIn, hKorpus), [xRIn, yFl] = map(yRearIn, hFloor);
  // Transverse cut II-II' cuts front embrasure (+Y, left) & rear entrance (-Y, right): BOTH have +10 cm raised concrete curb!
  const hasCurb = Boolean(spec.opts.details.roofCurb);
  const shellPath = svgCurbedSectionPath(xFront, xRear, yGround, yTop, rRoof * s, hasCurb, hasCurb, spec.curb.drop * s, spec.curb.rimW * s, spec.curb.slopeRun * s);
  el.push(`<path d="${shellPath}" fill="url(#hatch-sec2)" stroke="#d9a441" stroke-width="1.8"/>`);
  el.push(`<rect x="${xFIn.toFixed(1)}" y="${yCeil.toFixed(1)}" width="${(xRIn - xFIn).toFixed(1)}" height="${(yFl - yCeil).toFixed(1)}" fill="#141920" stroke="#8a95a5" stroke-width="1.1"/>`);
  el.push(dimLineH(xFront, xRear, yGround + 28, `hloubka ${fmtDual(dTotal, spec)}`, yGround));
  el.push(dimLineV(xRear + 28, yTop, yGround, fmtDual(hTotal, spec), xRear, '#d9a441'));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Řez II-II' ${spec.name}">${svgDefs('sec2')}${el.join('\n')}</svg>`;
}
