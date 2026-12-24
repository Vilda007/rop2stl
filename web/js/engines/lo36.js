// lo36.js — Parametric SSOT + Watertight 3D Builder + CAD SVG Blueprints for LO vz. 36 (Typ A / B / C × Stupeň I / II).
// Primary sources: data/typ-vz36.json, data/sources/plany/pudorys-lo-vz-36.svg & lo-vz-36-hostovice.jpg.
//   - First-generation 1936 Czechoslovak light pillbox (864 built): direct frontal fire, wide 3-step concrete embrasures,
//     faceted 45° chamfered roof edge, direct rear entrance (no baffle/ventilator/periscope).
//   - Typ A: 2 angled frontal embrasures (±28°), Typ B: 3 embrasures (1 frontal + 2 angled ±42°), Typ C: 1 frontal embrasure.
//   - Stupeň I (walls 50/40 cm, roof 60 cm) | Stupeň II (walls 60/50 cm, roof 80 cm).

import { MeshBuilder, ensureCCW, ensureCW, addLegoFloorTop, addLegoStudCap } from '../geometry/polygon-ops.js?v=LATEST';
import {
  MATERIAL_COLORS, mergeAll, findSegmentContaining, openingRingOnSegment, centeredRectRing,
  insetPolygonCCW, roundPolygonCorners, addSteppedEmbrasureInsert, addRoofGrassCap,
  computeRoofLegoStuds, addKorpusTopRimWithJoints, addRoofBottomWithJoints,
  addGunTableAndMG, addSoldier1938, addGenericBottomStamp,
  fmtM, fmtDual, ptsToPath, svgDefs, dimLineH, dimLineV,
} from '../mesh/lo-shared.js?v=LATEST';
import {
  extractContourChain, makeFiringArc, addContourEmbankmentLobe, applyTurfTextureToMesh,
} from '../mesh/mound-engine.js?v=LATEST';
import {
  REGIONAL_36_TYPES, computeLO36RegionalSpec, buildLO36RegionalModel, renderLO36RegionalPlanSVG,
} from './lo36-regional.js?v=LATEST';

export const LO36_SWITCHERS = [
  {
    key: 'vz36Type',
    label: 'Typ LO vz. 36 (počet střílen)',
    options: [
      { value: 'A', label: 'Typ A (ZVV Praha · 2 čelní šikmé)' },
      { value: 'B', label: 'Typ B (ZVV Praha · 3 čelní/boční)' },
      { value: 'C', label: 'Typ C (ZVV Praha · 1 čelní)' },
      { value: '36-C1', label: '36-C1 (ZVV Bratislava · 90° čelo + levý bok)' },
      { value: '36-C2', label: '36-C2 (ZVV Bratislava · 135° bok + šikmá)' },
      { value: '36-B', label: '36-B (ZVV Bratislava · 2 čelní + přístavek)' },
      { value: 'Brno-A-90', label: 'ZVV Brno A 90 (2 střílny 170°)' },
      { value: 'Brno-A-110', label: 'ZVV Brno A 110 (2 střílny 110°)' },
      { value: 'Brno-A-110-135', label: 'ZVV Brno A 110-135 (2 střílny 135°)' },
      { value: 'Brno-A-150', label: 'ZVV Brno A 150 (2 střílny 150°)' },
      { value: 'Brno-A-200-220', label: 'ZVV Brno A 200-220 (2 boční 210°)' },
      { value: 'Brno-B-110', label: 'ZVV Brno B 110 (zesílený · 110°)' },
      { value: 'Brno-B-110-135', label: 'ZVV Brno B 110-135 (zesílený · 135° + šachta)' },
      { value: 'Brno-B-150', label: 'ZVV Brno B 150 (zesílený · 150° + šachta)' },
      { value: 'Brno-B-200-220', label: 'ZVV Brno B 200-220 (zesílený · 220°)' },
      { value: 'Brno-B-d', label: 'ZVV Brno B d (Hevlín · 170°)' },
      { value: 'Brno-B-4', label: 'ZVV Brno B 4 (2 boční + 2 průzory)' },
      { value: 'Brno-C-160', label: 'ZVV Brno C 160 (3 střílny · 160°)' },
      { value: 'Brno-C-180-200', label: 'ZVV Brno C 180-200 (3 střílny · 200°)' },
      { value: 'Brno-D', label: 'ZVV Brno D (Břeclav · 120° + zadní schody)' },
    ],
  },
  {
    key: 'grade',
    label: 'Odolnostní stupeň',
    options: [
      { value: 'I', label: 'Stupeň I (stěny 50 · strop 60 cm)' },
      { value: 'II', label: 'Stupeň II (stěny 60 · strop 80 cm)' },
    ],
    showWhen: (st) => ['A', 'B', 'C'].includes(st.vz36Type),
  },
];

export function computeLO36Spec(userOpts = {}) {
  if (REGIONAL_36_TYPES.includes(userOpts.vz36Type)) {
    return computeLO36RegionalSpec(userOpts.vz36Type, userOpts);
  }
  const vz36Type = ['A', 'B', 'C'].includes(userOpts.vz36Type) ? userOpts.vz36Type : 'A';
  const grade = userOpts.grade === 'II' ? 'II' : 'I';
  const isII = grade === 'II';
  const scaleDenom = Math.max(5, Math.min(1000, Number(userOpts.scaleDenom) || 48));
  const mmPerM = 1000 / scaleDenom;
  const mode = userOpts.mode === 'exterior' ? 'exterior' : 'interior';
  const details = {
    embrasureSteps: true,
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
  if (userOpts.lego) for (const k of Object.keys(equipment)) equipment[k] = false; // LEGO studs: vybavení na podlaze kolizní // LEGO studs: vybavení na podlaze se vypouští (kolizní)

  // Authentic LO vz. 36 wall & roof thicknesses (Stupeň I vs Stupeň II)
  const tFront = isII ? 0.60 : 0.50;
  const tSide  = isII ? 0.60 : 0.50;
  const tRear  = isII ? 0.50 : 0.40;
  const hFloor = 0.40, hInt = 1.90, hRoof = isII ? 0.80 : 0.60;
  const hKorpus = hFloor + hInt; // 2.30 m
  const hTotal = hKorpus + hRoof; // 2.90 m (I) / 3.10 m (II)
  const rRoof = isII ? 0.45 : 0.35; // crisp 45° chamfer roof edge!

  // Plan geometry per typ A (2 angled front), B (3 front/flank), C (1 frontal)
  const wInt = vz36Type === 'B' ? 3.20 : (vz36Type === 'A' ? 2.60 : 1.70);
  const dInt = vz36Type === 'B' ? 1.90 : (vz36Type === 'A' ? 1.70 : 1.50);
  const wBody = wInt + 2 * tSide;       // A: 3.60/3.80, B: 4.20/4.40, C: 2.70/2.90 m
  const dTotal = tFront + dInt + tRear; // A: 2.60/2.80, B: 2.80/3.00, C: 2.40/2.60 m
  const halfW = wBody / 2;
  const halfWInt = wInt / 2;
  const yFrontOut = 0.00;
  const yFrontIn = -tFront;
  const yRearIn = yFrontIn - dInt;
  const yRearOut = yRearIn - tRear;

  let rawOuter, roomPolyCCW, outerRadii;
  if (vz36Type === 'A') {
    // 2 angled frontal facets meeting at a shallow central prow (+Y)
    const ySideF = -0.58;
    rawOuter = ensureCCW([
      [-halfW, yRearOut],
      [+halfW, yRearOut],
      [+halfW, ySideF],
      [0.0, yFrontOut],
      [-halfW, ySideF],
    ]);
    outerRadii = [0.16, 0.16, 0.18, 0.20, 0.18];
    roomPolyCCW = ensureCCW([
      [-halfWInt, yRearIn],
      [+halfWInt, yRearIn],
      [+halfWInt, ySideF - tFront * 0.72],
      [0.0, yFrontIn],
      [-halfWInt, ySideF - tFront * 0.72],
    ]);
  } else if (vz36Type === 'B') {
    // 3 frontal/angled facets (wide straight center + 2 angled wings — exact Hostovice silhouette!)
    const xFlat = 0.92;
    const ySideF = -0.95;
    rawOuter = ensureCCW([
      [-halfW, yRearOut],
      [+halfW, yRearOut],
      [+halfW, ySideF],
      [+xFlat, yFrontOut],
      [-xFlat, yFrontOut],
      [-halfW, ySideF],
    ]);
    outerRadii = [0.16, 0.16, 0.18, 0.16, 0.16, 0.18];
    roomPolyCCW = ensureCCW([
      [-halfWInt, yRearIn],
      [+halfWInt, yRearIn],
      [+halfWInt, ySideF - tFront * 0.50],
      [+xFlat - 0.18, yFrontIn],
      [-xFlat + 0.18, yFrontIn],
      [-halfWInt, ySideF - tFront * 0.50],
    ]);
  } else {
    // Typ C: compact rectangular-chamfered single-embrasure block
    rawOuter = ensureCCW([
      [-halfW, yRearOut],
      [+halfW, yRearOut],
      [+halfW, yFrontOut],
      [-halfW, yFrontOut],
    ]);
    outerRadii = [0.16, 0.16, 0.22, 0.22];
    roomPolyCCW = ensureCCW([
      [-halfWInt, yRearIn],
      [+halfWInt, yRearIn],
      [+halfWInt, yFrontIn],
      [-halfWInt, yFrontIn],
    ]);
  }
  const outerRing = roundPolygonCorners(rawOuter, outerRadii, 3);

  // Characteristic wide 3-step LO vz. 36 concrete embrasures (per lo-vz-36-hostovice.jpg!)
  const zEmbrAxis = hFloor + 1.18;
  const steps3 = [
    { d: 0.00, w: 0.96, h: 0.56 },
    { d: 0.28, w: 0.68, h: 0.42 },
    { d: 0.56, w: 0.36, h: 0.26 },
  ];
  const makeEmbr = (pOutA, pOutB, pInA, pInB) => {
    const outXY = [(pOutA[0] + pOutB[0]) / 2, (pOutA[1] + pOutB[1]) / 2];
    const inXY  = [(pInA[0] + pInB[0]) / 2, (pInA[1] + pInB[1]) / 2];
    const dx = outXY[0] - inXY[0], dy = outXY[1] - inXY[1];
    const wallT = Math.hypot(dx, dy);
    const fireDir = [dx / wallT, dy / wallT];
    return {
      outXY, inXY, fireDir, wallT, z: zEmbrAxis,
      concreteOuterW: 1.04, concreteOuterH: 0.62, innerW: 0.60, innerH: 0.44,
      steps: steps3,
    };
  };

  const embrasures = [];
  if (vz36Type === 'A') {
    // rawOuter edges: [2]->[3] is right-front facet, [3]->[4] is left-front facet
    embrasures.push(makeEmbr(rawOuter[3], rawOuter[4], roomPolyCCW[3], roomPolyCCW[4]));
    embrasures.push(makeEmbr(rawOuter[2], rawOuter[3], roomPolyCCW[2], roomPolyCCW[3]));
  } else if (vz36Type === 'B') {
    embrasures.push(makeEmbr(rawOuter[4], rawOuter[5], roomPolyCCW[4], roomPolyCCW[5])); // left angled
    embrasures.push(makeEmbr(rawOuter[3], rawOuter[4], roomPolyCCW[3], roomPolyCCW[4])); // center frontal
    embrasures.push(makeEmbr(rawOuter[2], rawOuter[3], roomPolyCCW[2], roomPolyCCW[3])); // right angled
  } else {
    embrasures.push(makeEmbr(rawOuter[2], rawOuter[3], roomPolyCCW[2], roomPolyCCW[3])); // center frontal
  }

  // Direct rear doorway (authentic LO vz. 36 — no vestibule baffle!)
  const doorOuterW = 0.68, doorOuterH = 1.46, doorOuterSillZ = hFloor + 0.14;

  const pins = {
    r: Math.min(0.11, Math.max(0.08, 0.9 / mmPerM)),
    h: Math.min(0.22, Math.max(0.14, 2.0 / mmPerM)),
    clearR: 0.20 / mmPerM, clearH: 0.30 / mmPerM, // (Vilda 18.12. 17:02) univerzální pravidlo: radiální vůle ~0,2 mm vytištěno
    list: [
      { x: -halfW + tSide * 0.48, y: yRearOut + tRear * 0.48 },
      { x: +halfW - tSide * 0.48, y: yRearOut + tRear * 0.48 },
      { x: -halfW + tSide * 0.48, y: yRearIn + dInt * 0.55 },
      { x: +halfW - tSide * 0.48, y: yRearIn + dInt * 0.55 },
    ],
  };

  // Historical LO vz. 36 crew: C (1 embrasure) = 2 men, A (2 embrasures) = 4 men, B (3 embrasures) = 6 men
  const crew = {
    count: vz36Type === 'C' ? 2 : (vz36Type === 'A' ? 4 : 6),
    positions: vz36Type === 'C'
      ? [
          { role: 'střelec LK vz. 26', pose: 'gunner', x: 0.0, y: yFrontIn - 0.85, facing: Math.PI / 2 },
          { role: 'pomocník',          pose: 'loader', x: +0.52, y: yRearIn + 0.52, facing: Math.PI * 0.65 },
        ]
      : vz36Type === 'A'
      ? [
          { role: 'levý střelec LK vz. 26',  pose: 'gunner',    x: -0.68, y: yRearIn + 0.72, facing: Math.PI * 0.62 },
          { role: 'pravý střelec LK vz. 26', pose: 'gunner',    x: +0.68, y: yRearIn + 0.72, facing: Math.PI * 0.38 },
          { role: 'nabíječ / pomocník',      pose: 'loader',    x: -0.35, y: yRearIn + 0.42, facing: Math.PI * 0.55 },
          { role: 'velitel objektu',         pose: 'commander', x: +0.35, y: yRearIn + 0.42, facing: Math.PI * 0.45 },
        ]
      : [
          { role: 'levý střelec LK vz. 26',  pose: 'gunner',    x: -0.92, y: yRearIn + 0.75, facing: Math.PI * 0.68 },
          { role: 'čelní střelec LK vz. 26', pose: 'gunner',    x:  0.00, y: yFrontIn - 0.72, facing: Math.PI / 2 },
          { role: 'pravý střelec LK vz. 26', pose: 'gunner',    x: +0.92, y: yRearIn + 0.75, facing: Math.PI * 0.32 },
          { role: 'levý nabíječ',            pose: 'loader',    x: -0.58, y: yRearIn + 0.42, facing: Math.PI * 0.60 },
          { role: 'pravý nabíječ',           pose: 'loader',    x: +0.58, y: yRearIn + 0.42, facing: Math.PI * 0.40 },
          { role: 'velitel objektu',         pose: 'commander', x:  0.00, y: yRearIn + 0.38, facing: Math.PI / 2 },
        ],
  };

  const warnings = [];
  if (tRear * mmPerM < 2.0) warnings.push(`Tenká týlní stěna (${(tRear * mmPerM).toFixed(2)} mm v 1:${scaleDenom}) — doporučeno SLA nebo Exteriér.`);

  return {
    id: `lo36-${vz36Type.toLowerCase()}-${grade.toLowerCase()}`,
    engine: 'lo36',
    name: `LO vz. 36 — typ ${vz36Type} (Stupeň ${grade})`,
    vz36Type, grade, isII, scaleDenom, mmPerM,
    opts: { mode, scaleDenom, provedeni: grade, vz36Type, grade, details, equipment, lego: !!userOpts.lego },
    dimsM: {
      wEars: wBody, wBody, wInt, dTotal, dInt,
      tFront, tSide, tRear, hFloor, hInt, hRoof, hKorpus, hTotal, rRoof,
      doorOuterW, doorOuterH, doorOuterSillZ,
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
    coords: { halfW, halfWInt, yFrontOut, yFrontIn, yRearIn, yRearOut },
    rawOuter, outerRadii, outerRing, roomPolyCCW,
    embrasures, pins, crew, warnings,
    doorsRecommended: false,
    variant: { id: `${vz36Type}-${grade}`, angleDeg: 60 },
  };
}

/**
 * Faceted 45° chamfered roof loft characteristic of LO vz. 36 (lo-vz-36-hostovice.jpg)!
 */
function addChamferedRoofVz36(concreteMb, rawOuter, outerRadii, zWallTop, zTop, rChamf, legoOpts = null) {
  const r0 = roundPolygonCorners(rawOuter, outerRadii, 3);
  const r1 = ensureCCW(roundPolygonCorners(insetPolygonCCW(rawOuter, rChamf), outerRadii.map(r => Math.max(0.04, r - rChamf * 0.3)), 3));
  if (legoOpts && legoOpts.lego && legoOpts.studPts && legoOpts.studPts.length > 0) {
    concreteMb.addLoft([{ z: zWallTop, pts: r0 }, { z: zTop, pts: r1 }], false, false);
    addLegoStudCap(concreteMb, r1, [], zTop, legoOpts.studPts, legoOpts.mmPerM);
  } else {
    concreteMb.addLoft([{ z: zWallTop, pts: r0 }, { z: zTop, pts: r1 }], false, true);
  }
}

function getVz36FiringArcs(spec) {
  const halfAng = spec.vz36Type === 'B' ? 28 : 30;
  return (spec.embrasures || []).map(em => makeFiringArc(em.inXY, em.fireDir, halfAng, em.z - 0.32, 0.14));
}

function addVz36SideMounds(moundMb, spec) {
  // Organic contour-hugging side embankments on BOTH flanks (-X, +X), following the 45° chamfered roof
  // edge of LO vz. 36 and staying strictly behind all 1/2/3 frontal firing cones and clear of the rear door!
  const { hTotal, rRoof } = spec.dimsM;
  const { halfW, yRearOut } = spec.coords;
  const outer = ensureCCW(spec.outerRing);
  const zWallTop = hTotal - rRoof;
  const hasRoofTurf = Boolean(spec.opts.details.grassMound);
  const zTurfSeam = hTotal + 0.125;
  const firingArcs = getVz36FiringArcs(spec);
  const ySideStart = spec.vz36Type === 'B' ? -1.32 : (spec.vz36Type === 'A' ? -0.92 : -0.54);
  const ySideEnd   = yRearOut + 0.46;
  const filPad = Math.max(0.26, rRoof * 0.85);

  const leftChain  = extractContourChain(outer, [-halfW - 0.3, ySideStart], [-halfW - 0.3, ySideEnd]);
  const rightChain = extractContourChain(outer, [+halfW + 0.3, ySideEnd], [+halfW + 0.3, ySideStart]);

  const useTex = Boolean(spec.opts.details.moundTexture && !spec.opts.lego);
  const dst = useTex ? new MeshBuilder(1e-5) : moundMb;
  const seamChains = [];
  for (const ch of [leftChain, rightChain]) {
    if (ch.length < 2) continue;
    const res = addContourEmbankmentLobe(dst, {
      chainPts: ch,
      outerPolyCCW: outer,
      zGround: 0, zWallTop, zDeck: hTotal, rRoof, chamferRoof: true,
      hasRoofTurf, zTurfSeam,
      runM: (hasRoofTurf ? zTurfSeam : hTotal) * 1.30,
      firingArcs,
      maxStepM: 0.22, wallEps: 0.016, hugFillet: true, seamReachM: 0.10,
      filletMaskFn: ([, y]) => (y >= ySideEnd + filPad && y <= ySideStart - filPad) ? 1.0 : 0.0,
    });
    if (res.seamChain.length >= 2) seamChains.push(res.seamChain);
  }
  if (useTex) {
    const texMb = applyTurfTextureToMesh(dst, {
      zLockBottom: 0, ampM: 0.038, noiseScaleM: 0.95, maxEdgeM: 0.28, subdivRounds: 2,
      concretePolyCCW: outer,
      seamChains: hasRoofTurf ? seamChains : null,
      firingArcs, positiveOnly: true,
    });
    moundMb.mergeFrom(texMb, 1.0);
  }
  return seamChains;
}

export function buildLO36Model(spec) {
  if (spec.isRegional36) return buildLO36RegionalModel(spec);
  const { mmPerM } = spec;
  const { hFloor, hKorpus, hTotal, rRoof, tRear, doorOuterW, doorOuterH, doorOuterSillZ } = spec.dimsM;
  const { yRearOut, yRearIn } = spec.coords;
  const { embrasures, details, equipment } = { embrasures: spec.embrasures, details: spec.opts.details, equipment: spec.opts.equipment };
  const outer = ensureCCW(spec.outerRing);
  const parts = {};
  const stampLabel = `LO vz. 36 — ${spec.vz36Type}-${spec.grade}`;

  if (spec.opts.mode === 'exterior') {
    const concrete = new MeshBuilder(1e-5);
    const metal = new MeshBuilder(1e-5);
    const zWallTop = hTotal - rRoof;
    const ops = new Map();
    const pushOp = (seg, op) => { if (!seg) return; if (!ops.has(seg.idx)) ops.set(seg.idx, []); ops.get(seg.idx).push(op); };

    for (const em of embrasures) {
      const seg = findSegmentContaining(outer, em.outXY[0], em.outXY[1], 0.12);
      if (!seg) continue;
      const du = (em.concreteOuterW / 2) / seg.len;
      const op = { u0: seg.u - du, u1: seg.u + du, z0: em.z - em.concreteOuterH / 2, z1: em.z + em.concreteOuterH / 2 };
      pushOp(seg, op);
      const r0 = openingRingOnSegment(seg.a, seg.b, op.u0, op.u1, op.z0, op.z1);
      const dx = seg.b[0] - seg.a[0], dy = seg.b[1] - seg.a[1];
      const dirU = [dx / seg.len, dy / seg.len], normalIn = [-dy / seg.len, dx / seg.len];
      const cXY = [seg.a[0] + seg.u * dx, seg.a[1] + seg.u * dy];
      const r1 = centeredRectRing(cXY, dirU, normalIn, em.wallT * 0.82, em.concreteOuterW - 0.02, em.z, em.concreteOuterH - 0.02);
      concrete.addSteppedTunnel([r0, r1], true);
      const steps = details.embrasureSteps ? em.steps : [em.steps[0], em.steps[em.steps.length - 1]];
      // In LO vz. 36, embrasure steps are raw concrete (placed into concrete mesh for authentic monochrome concrete facade!)
      addSteppedEmbrasureInsert(concrete, cXY, dirU, normalIn, em.z, em.wallT, steps, em.concreteOuterW - 0.01, em.concreteOuterH - 0.01, true);
    }

    const segRear = findSegmentContaining(outer, 0, yRearOut, 0.08);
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

    const roofLegoPts = spec.opts.lego ? computeRoofLegoStuds(spec.rawOuter, spec.outerRadii, rRoof, 0.06, 3, mmPerM, []) : [];
    const roofLegoOpts = spec.opts.lego ? { lego: true, mmPerM, studPts: roofLegoPts } : null;
    addGenericBottomStamp(concrete, outer, stampLabel, mmPerM, { centerX: 0, centerY: yRearOut * 0.55, maxWidthM: spec.dimsM.wBody * 0.65, maxHeightM: 0.95 });
    for (let i = 0; i < outer.length; i++) concrete.addVerticalWallWithOpenings(outer[i], outer[(i + 1) % outer.length], 0, zWallTop, ops.get(i));
    addChamferedRoofVz36(concrete, spec.rawOuter, spec.outerRadii, zWallTop, hTotal, rRoof, roofLegoOpts);

    const printable = mergeAll([concrete, metal]);
    parts.exterior = {
      label: 'Exteriér (1 díl)', mesh: printable, qa: printable.verifyManifold(),
      submeshes: [{ key: 'concrete', color: MATERIAL_COLORS.concrete, positionsMm: concrete.toPositionArray(mmPerM) }],
    };
    let moundSeamChains = null;
    if (details.earthMound) {
      const mound = new MeshBuilder(1e-5);
      moundSeamChains = addVz36SideMounds(mound, spec);
      parts.mound = { label: 'Boční záhozy (samostatný díl)', mesh: mound, qa: mound.verifyManifold(), submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: mound.toPositionArray(mmPerM) }] };
    }
    if (details.grassMound) {
      const grass = new MeshBuilder(1e-5);
      const grassExtra = { moundTexture: Boolean(details.moundTexture), seamChains: moundSeamChains, firingArcs: getVz36FiringArcs(spec) };
      addRoofGrassCap(grass, spec.rawOuter, spec.outerRadii, hTotal, rRoof, 0.06, 0.14, 3, [], roofLegoOpts, grassExtra);
      parts.grass = { label: 'Terénní zához (tráva)', mesh: grass, qa: grass.verifyManifold(), submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: grass.toPositionArray(mmPerM) }] };
    }
  } else {
    const korpC = new MeshBuilder(1e-5);
    const holeRoom = ensureCW(spec.roomPolyCCW);
    const outerOps = new Map(), roomOps = new Map();
    const pushOp = (m, seg, op) => { if (!seg) return; if (!m.has(seg.idx)) m.set(seg.idx, []); m.get(seg.idx).push(op); };

    for (const em of embrasures) {
      const sOut = findSegmentContaining(outer, em.outXY[0], em.outXY[1], 0.12);
      const sIn  = findSegmentContaining(holeRoom, em.inXY[0], em.inXY[1], 0.12);
      if (!sOut || !sIn) continue;
      const opOut = { u0: sOut.u - (em.concreteOuterW / 2) / sOut.len, u1: sOut.u + (em.concreteOuterW / 2) / sOut.len, z0: em.z - em.concreteOuterH / 2, z1: em.z + em.concreteOuterH / 2 };
      const opIn  = { u0: sIn.u - (em.innerW / 2) / sIn.len, u1: sIn.u + (em.innerW / 2) / sIn.len, z0: em.z - em.innerH / 2, z1: em.z + em.innerH / 2 };
      pushOp(outerOps, sOut, opOut); pushOp(roomOps, sIn, opIn);
      const rOut = openingRingOnSegment(sOut.a, sOut.b, opOut.u0, opOut.u1, opOut.z0, opOut.z1);
      const rInRaw = openingRingOnSegment(sIn.a, sIn.b, opIn.u0, opIn.u1, opIn.z0, opIn.z1);
      korpC.addSteppedTunnel([rOut, [rInRaw[1], rInRaw[0], rInRaw[3], rInRaw[2]]], false);
      const dx = sOut.b[0] - sOut.a[0], dy = sOut.b[1] - sOut.a[1];
      const dirU = [dx / sOut.len, dy / sOut.len], normalIn = [-dy / sOut.len, dx / sOut.len];
      const cXY = [sOut.a[0] + sOut.u * dx, sOut.a[1] + sOut.u * dy];
      const steps = details.embrasureSteps ? em.steps : [em.steps[0], em.steps[em.steps.length - 1]];
      addSteppedEmbrasureInsert(korpC, cXY, dirU, normalIn, em.z, em.wallT, steps, em.concreteOuterW - 0.01, em.concreteOuterH - 0.01, false);
    }

    const dOut = findSegmentContaining(outer, 0, yRearOut, 0.08);
    const dIn  = findSegmentContaining(holeRoom, 0, yRearIn, 0.08);
    if (dOut && dIn) {
      const opOut = { u0: dOut.u - (doorOuterW / 2) / dOut.len, u1: dOut.u + (doorOuterW / 2) / dOut.len, z0: doorOuterSillZ, z1: doorOuterSillZ + doorOuterH };
      const opIn  = { u0: dIn.u - (doorOuterW / 2) / dIn.len, u1: dIn.u + (doorOuterW / 2) / dIn.len, z0: doorOuterSillZ, z1: doorOuterSillZ + doorOuterH };
      pushOp(outerOps, dOut, opOut); pushOp(roomOps, dIn, opIn);
      const rOut = openingRingOnSegment(dOut.a, dOut.b, opOut.u0, opOut.u1, opOut.z0, opOut.z1);
      const rInRaw = openingRingOnSegment(dIn.a, dIn.b, opIn.u0, opIn.u1, opIn.z0, opIn.z1);
      korpC.addSteppedTunnel([rOut, [rInRaw[1], rInRaw[0], rInRaw[3], rInRaw[2]]], false);
    }

    addGenericBottomStamp(korpC, outer, stampLabel, mmPerM, { centerX: 0, centerY: yRearOut * 0.55, maxWidthM: spec.dimsM.wBody * 0.65, maxHeightM: 0.95 });
    addLegoFloorTop(korpC, ensureCCW(spec.roomPolyCCW), [], hFloor, spec.opts.lego, spec.mmPerM);
    const rimLegoPts = addKorpusTopRimWithJoints(korpC, outer, [holeRoom], hKorpus, spec.dimsM.hRoof, spec);
    for (let i = 0; i < outer.length; i++) korpC.addVerticalWallWithOpenings(outer[i], outer[(i + 1) % outer.length], 0, hKorpus, outerOps.get(i));
    for (let i = 0; i < holeRoom.length; i++) korpC.addVerticalWallWithOpenings(holeRoom[i], holeRoom[(i + 1) % holeRoom.length], hFloor, hKorpus, roomOps.get(i));

    const eqMetal = new MeshBuilder(1e-5), eqWood = new MeshBuilder(1e-5), eqCrew = new MeshBuilder(1e-5);
    if (equipment.tables) {
      for (const em of embrasures) addGunTableAndMG(eqMetal, eqWood, em.inXY, em.fireDir, hFloor, mmPerM, false, em.z); // hlaveň středem otvoru (Vilda 11.12.2026)
    }
    if (equipment.crates) {
      eqWood.addBox(-spec.coords.halfWInt + 0.08, yRearIn + 0.08, hFloor - 0.005, -spec.coords.halfWInt + 0.48, yRearIn + 0.36, hFloor + 0.30);
    }
    if (equipment.crew) for (const p of spec.crew.positions) addSoldier1938(eqCrew, p.x, p.y, p.facing, hFloor, p.pose);

    const roofLegoPts = spec.opts.lego ? computeRoofLegoStuds(spec.rawOuter, spec.outerRadii, rRoof, 0.06, 3, mmPerM, []) : [];
    const roofLegoOpts = spec.opts.lego ? { lego: true, mmPerM, studPts: roofLegoPts } : null;
    const roofC = new MeshBuilder(1e-5);
    const zFil = hTotal - rRoof;
    for (let i = 0; i < outer.length; i++) roofC.addVerticalWall(outer[i], outer[(i + 1) % outer.length], hKorpus, zFil);
    addChamferedRoofVz36(roofC, spec.rawOuter, spec.outerRadii, zFil, hTotal, rRoof, roofLegoOpts);
    addRoofBottomWithJoints(roofC, outer, hKorpus, spec.dimsM.hRoof, spec, rimLegoPts);

    let mound = null;
    let moundSeamChains = null;
    if (details.earthMound) { mound = new MeshBuilder(1e-5); moundSeamChains = addVz36SideMounds(mound, spec); }
    let roofGrass = null;
    if (details.grassMound) {
      roofGrass = new MeshBuilder(1e-5);
      const grassExtra = { moundTexture: Boolean(details.moundTexture), seamChains: moundSeamChains, firingArcs: getVz36FiringArcs(spec) };
      addRoofGrassCap(roofGrass, spec.rawOuter, spec.outerRadii, hTotal, rRoof, 0.06, 0.14, 3, [], roofLegoOpts, grassExtra);
    }

    const equipOnly  = mergeAll([eqMetal, eqWood, eqCrew]);
    const korpusFull = mergeAll([korpC, eqMetal, eqWood, eqCrew]);

    parts.korpus = {
      label: 'Korpus (interiér)', mesh: korpC, combinedMesh: korpusFull,
      qa: korpC.verifyManifold(), combinedQa: korpusFull.verifyManifold(),
      submeshes: [{ key: 'concrete', color: MATERIAL_COLORS.concrete, positionsMm: korpC.toPositionArray(mmPerM) }],
    };
    const eqSubs = [];
    if (eqWood.faces.length)  eqSubs.push({ key: 'woodFurniture', color: MATERIAL_COLORS.woodFurniture, positionsMm: eqWood.toPositionArray(mmPerM) });
    if (eqMetal.faces.length) eqSubs.push({ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: eqMetal.toPositionArray(mmPerM) });
    if (eqCrew.faces.length)  eqSubs.push({ key: 'crew', color: MATERIAL_COLORS.crew, positionsMm: eqCrew.toPositionArray(mmPerM) });
    if (eqSubs.length) parts.equipment = { label: 'Vnitřní vybavení', mesh: equipOnly, qa: equipOnly.verifyManifold(), submeshes: eqSubs };

    const roofSubs = [{ key: 'concreteRoof', color: MATERIAL_COLORS.concreteRoof, positionsMm: roofC.toPositionArray(mmPerM) }];
    if (roofGrass) roofSubs.push({ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: roofGrass.toPositionArray(mmPerM) });
    parts.strecha = { label: 'Střecha (oddělávací)', mesh: roofC, qa: roofC.verifyManifold(), submeshes: roofSubs };
    if (roofGrass) parts.grass = { label: 'Trávník na stropnici', mesh: roofGrass, qa: roofGrass.verifyManifold(), attachedToRoof: true, submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: roofGrass.toPositionArray(mmPerM) }] };
    if (mound) parts.mound = { label: 'Boční záhozy (samostatný díl)', mesh: mound, qa: mound.verifyManifold(), submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: mound.toPositionArray(mmPerM) }] };
  }
  return { spec, parts };
}

export function renderLO36PlanSVG(spec) {
  if (spec.isRegional36) return renderLO36RegionalPlanSVG(spec);
  const W = 760, H = 470, s = 78, cx = W / 2 - 15, cyFront = 148;
  const map = (x, y) => [cx + x * s, cyFront - y * s];
  const { wBody, dTotal, tFront, tRear, doorOuterW } = spec.dimsM;
  const { halfW, yFrontOut, yRearOut, yRearIn } = spec.coords;
  const el = [];
  el.push(`<rect width="${W}" height="${H}" fill="#12161c"/>`, `<rect width="${W}" height="${H}" fill="url(#grid-plan)"/>`);
  el.push(`<text x="18" y="24" fill="#e8e6e3" font-size="13" font-weight="600" font-family="Inter, sans-serif">PŮDORYS — ${spec.name}</text>`);
  el.push(`<text x="18" y="40" fill="#8f9aa8" font-size="10" font-family="JetBrains Mono, monospace">Měřítko 1:${spec.scaleDenom} · Čelní palba (${spec.embrasures.length}× betonová schodková střílna) · Přímý týlový vchod</text>`);
  el.push(`<text x="${cx}" y="62" text-anchor="middle" fill="#d97762" font-size="10.5" font-weight="600">▲ SMĚR K NEPŘÍTELI (ČELNÍ PALBA) ▲</text>`);
  el.push(`<path d="${ptsToPath(spec.outerRing, map)} ${ptsToPath(spec.roomPolyCCW, map)}" fill="url(#hatch-plan)" fill-rule="evenodd" stroke="#d9a441" stroke-width="1.8"/>`);
  el.push(`<path d="${ptsToPath(spec.roomPolyCCW, map)}" fill="#171c24" fill-opacity="0.78" stroke="#8a95a5" stroke-width="1.1"/>`);

  for (const em of spec.embrasures) {
    const [tx, ty] = map(em.outXY[0], em.outXY[1]);
    const cL = 1.25 * s;
    const ang = Math.atan2(em.fireDir[1], em.fireDir[0]);
    const x1 = tx + cL * Math.cos(ang - Math.PI / 6), y1 = ty - cL * Math.sin(ang - Math.PI / 6);
    const x2 = tx + cL * Math.cos(ang + Math.PI / 6), y2 = ty - cL * Math.sin(ang + Math.PI / 6);
    el.push(`<path d="M ${tx.toFixed(1)},${ty.toFixed(1)} L ${x1.toFixed(1)},${y1.toFixed(1)} A ${cL.toFixed(1)},${cL.toFixed(1)} 0 0,0 ${x2.toFixed(1)},${y2.toFixed(1)} Z" fill="rgba(107,154,196,0.10)" stroke="#6b9ac4" stroke-width="0.95" stroke-dasharray="4,3"/>`);
  }
  const [dL, dTop] = map(-doorOuterW / 2, yRearIn), [dR, dBot] = map(+doorOuterW / 2, yRearOut);
  el.push(`<rect x="${dL.toFixed(1)}" y="${dTop.toFixed(1)}" width="${(dR - dL).toFixed(1)}" height="${(dBot - dTop).toFixed(1)}" fill="#171c24" stroke="#e8e6e3" stroke-width="1.1"/>`);

  const [bL, yTop] = map(-halfW, yFrontOut), [bR, yBot] = map(+halfW, yRearOut);
  el.push(dimLineH(bL, bR, yBot + 28, `šířka ${fmtDual(wBody, spec)}`, yBot));
  el.push(dimLineV(bR + 28, yTop, yBot, fmtDual(dTotal, spec), bR, '#d9a441'));
  el.push(`<text x="18" y="${H - 14}" fill="#8f9aa8" font-size="9.5" font-family="Inter, sans-serif">Stěny: čelo/boky ${fmtM(tFront)} · týl ${fmtM(tRear)} m · strop ${fmtM(spec.dimsM.hRoof)} m · bez filtroventilace</text>`);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Půdorys ${spec.name}">${svgDefs('plan')}${el.join('\n')}</svg>`;
}

export function renderLO36Section1SVG(spec) {
  const W = 760, H = 390, s = 68, cx = W / 2 - 15, yGround = 304;
  const map = (x, z) => [cx + x * s, yGround - z * s];
  const { wBody, wInt, hFloor, hKorpus, hTotal, rRoof } = spec.dimsM;
  const el = [];
  el.push(`<rect width="${W}" height="${H}" fill="#12161c"/>`, `<rect width="${W}" height="${H}" fill="url(#grid-sec1)"/>`);
  el.push(`<text x="18" y="24" fill="#e8e6e3" font-size="13" font-weight="600" font-family="Inter, sans-serif">PODÉLNÝ ŘEZ I–I' — ${spec.name}</text>`);
  el.push(`<line x1="20" y1="${yGround}" x2="${W - 20}" y2="${yGround}" stroke="#4e5968" stroke-width="1" stroke-dasharray="6,3"/>`);
  const poly = [[-wBody / 2, 0], [-wBody / 2, hTotal - rRoof], [-wBody / 2 + rRoof, hTotal], [wBody / 2 - rRoof, hTotal], [wBody / 2, hTotal - rRoof], [wBody / 2, 0]];
  el.push(`<path d="${ptsToPath(poly, map)}" fill="url(#hatch-sec1)" stroke="#d9a441" stroke-width="1.8"/>`);
  const [iL, yCeil] = map(-wInt / 2, hKorpus), [iR, yFl] = map(+wInt / 2, hFloor);
  el.push(`<rect x="${iL.toFixed(1)}" y="${yCeil.toFixed(1)}" width="${(iR - iL).toFixed(1)}" height="${(yFl - yCeil).toFixed(1)}" fill="#141920" stroke="#8a95a5" stroke-width="1.1"/>`);
  const [bL, yTop] = map(-wBody / 2, hTotal), [bR] = map(+wBody / 2, 0);
  el.push(dimLineV(bR + 28, yTop, yGround, fmtDual(hTotal, spec), bR, '#d9a441'));
  el.push(dimLineH(bL, bR, yGround + 28, `šířka ${fmtDual(wBody, spec)}`, yGround));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Řez I-I' ${spec.name}">${svgDefs('sec1')}${el.join('\n')}</svg>`;
}

export function renderLO36Section2SVG(spec) {
  const W = 760, H = 390, s = 68, xFront = 220, yGround = 304;
  const map = (yModel, z) => [xFront + (-yModel) * s, yGround - z * s];
  const { dTotal, hFloor, hKorpus, hTotal, rRoof } = spec.dimsM;
  const { yFrontIn, yRearIn, yRearOut } = spec.coords;
  const el = [];
  el.push(`<rect width="${W}" height="${H}" fill="#12161c"/>`, `<rect width="${W}" height="${H}" fill="url(#grid-sec2)"/>`);
  el.push(`<text x="18" y="24" fill="#e8e6e3" font-size="13" font-weight="600" font-family="Inter, sans-serif">PŘÍČNÝ ŘEZ II–II' — ${spec.name}</text>`);
  el.push(`<line x1="20" y1="${yGround}" x2="${W - 20}" y2="${yGround}" stroke="#4e5968" stroke-width="1" stroke-dasharray="6,3"/>`);
  const poly = [[0, 0], [0, hTotal - rRoof], [-rRoof, hTotal], [yRearOut + rRoof, hTotal], [yRearOut, hTotal - rRoof], [yRearOut, 0]];
  el.push(`<path d="${ptsToPath(poly, map)}" fill="url(#hatch-sec2)" stroke="#d9a441" stroke-width="1.8"/>`);
  const [xFIn, yCeil] = map(yFrontIn, hKorpus), [xRIn, yFl] = map(yRearIn, hFloor), [xRear, yTop] = map(yRearOut, hTotal);
  el.push(`<rect x="${xFIn.toFixed(1)}" y="${yCeil.toFixed(1)}" width="${(xRIn - xFIn).toFixed(1)}" height="${(yFl - yCeil).toFixed(1)}" fill="#141920" stroke="#8a95a5" stroke-width="1.1"/>`);
  el.push(dimLineH(xFront, xRear, yGround + 28, `hloubka ${fmtDual(dTotal, spec)}`, yGround));
  el.push(dimLineV(xRear + 28, yTop, yGround, fmtDual(hTotal, spec), xRear, '#d9a441'));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Řez II-II' ${spec.name}">${svgDefs('sec2')}${el.join('\n')}</svg>`;
}
