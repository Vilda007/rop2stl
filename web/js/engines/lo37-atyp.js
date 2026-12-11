// lo37-atyp.js — Parametric SSOT + Watertight 3D Builder + CAD SVG Blueprints for LO vz. 37 Atypy.
// Primary sources:
//   - [KST 30.984/1937] data/kst/37-30984.pdf: A-180 šikmý (max. 10% sklon stropu a podlahy + prodloužená základová zeď)
//   - [ROPIKY.NET] Stavební úsek 5 Vranov nad Dyjí (5/1201/C-180 Oslnovice aj.): půlkruhový atyp C-180 (3 střílny 180°, TK vz. 24)
//   - [ROPIKY.NET / ZVV Brno] Dvoupatrový (podsklepený) atyp A-180 do strmých svahů (horní bojové patro + suterén se vstupem)
//   - [KST / ROPIKY.NET] Atypická velitelská pozorovatelna LO (pětiboký objekt se 3 pozorovacími průzory 180° + 2× R246)

import { MeshBuilder, ensureCCW, ensureCW, addLegoFloorTop } from '../geometry/polygon-ops.js?v=202612111520';
import { computeA180Spec } from '../geometry/lo37-a.js?v=202612110020';
import { buildA180Model } from '../mesh/a180-builder.js?v=202612111730';
import { renderPlanSVG as renderA180PlanSVG, renderSection1SVG as renderA180Sec1SVG, renderSection2SVG as renderA180Sec2SVG } from '../drawings/svg-a180.js?v=202612110020';
import {
  MATERIAL_COLORS, mergeAll, findSegmentContaining, openingRingOnSegment, centeredRectRing,
  insetPolygonCCW, roundPolygonCorners, addSteppedEmbrasureInsert, addRoundedRoofLoft,
  addRoofGrassCap, periscopeCutouts, addPeriscopesGeneric, addGunTableAndMG, addSoldier1938, addGenericBottomStamp,
  fmtM, fmtDual, ptsToPath, svgDefs, dimLineH, dimLineV,
} from '../mesh/lo-shared.js?v=202612111730';

export const LO37_ATYP_SWITCHERS = [
  {
    key: 'atypType',
    label: 'Typ atypického objektu LO vz. 37',
    options: [
      { value: 'A-sikmy',        label: 'A-180 šikmý (10 % · výnos 30.984/37)' },
      { value: 'C-180',          label: 'C-180 půlkruhový (Vranov · 3 střílny)' },
      { value: 'A-dvoupatrovy',  label: 'A-180 dvoupatrový (podsklepený)' },
      { value: 'K-pozorovatelna', label: 'Pozorovatelna LO (3 průzory · 180°)' },
    ],
  },
  {
    key: 'provedeni',
    label: 'Provedení (odolnost)',
    options: [
      { value: 'N', label: 'Normální (N)' },
      { value: 'Z', label: 'Zesílený (Z)' },
    ],
    showWhen: (st) => st.atypType === 'A-sikmy' || st.atypType === 'A-dvoupatrovy',
  },
];

// Volume-preserving 10% affine slope shear along X (for A-sikmy per KST 37-30984.pdf!)
function shearMeshSlopeX(mb, slopeRatio, xMinRef, keepBottomFlat = false) {
  if (!mb || !mb.faces.length) return mb;
  const out = new MeshBuilder(mb.eps || 1e-5);
  const mapV = ([x, y, z]) => {
    const dz = Math.max(0, (x - xMinRef) * slopeRatio);
    // Keep ONLY the flat printing base (Z=0 + bottom stamp <= 0.12 m) flat on the bed;
    // the interior floor (hFloor = 0.40 m) slopes smoothly at 10% WITH walls, tables & crew!
    if (keepBottomFlat && z <= 0.12) return [x, y, z];
    return [x, y, z + dz];
  };
  for (const [a, b, c] of mb.faces) {
    const va = mapV(mb.verts[a]), vb = mapV(mb.verts[b]), vc = mapV(mb.verts[c]);
    out.addTri(out.addVertex(va[0], va[1], va[2]), out.addVertex(vb[0], vb[1], vb[2]), out.addVertex(vc[0], vc[1], vc[2]));
  }
  return out;
}

function liftMeshZ(mb, dz) {
  if (!mb || !mb.faces.length) return mb;
  const out = new MeshBuilder(mb.eps || 1e-5);
  for (const [a, b, c] of mb.faces) {
    const va = mb.verts[a], vb = mb.verts[b], vc = mb.verts[c];
    out.addTri(
      out.addVertex(va[0], va[1], va[2] + dz),
      out.addVertex(vb[0], vb[1], vb[2] + dz),
      out.addVertex(vc[0], vc[1], vc[2] + dz)
    );
  }
  return out;
}

export function computeLO37AtypSpec(userOpts = {}) {
  const validTypes = ['A-sikmy', 'C-180', 'A-dvoupatrovy', 'K-pozorovatelna'];
  const atypType = validTypes.includes(userOpts.atypType) ? userOpts.atypType : 'A-sikmy';
  const provedeni = userOpts.provedeni === 'Z' ? 'Z' : 'N';
  const scaleDenom = Math.max(5, Math.min(1000, Number(userOpts.scaleDenom) || 87));
  const mmPerM = 1000 / scaleDenom;
  const mode = userOpts.mode === 'exterior' ? 'exterior' : 'interior';
  const details = {
    embrasureSteps: true,
    grenadeChute: true,
    periscopes: true,
    roofCurb: true,
    roofPins: true,
    grassMound: false,
    earthMound: false,
    doorsGrille: false,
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

  // --- Branch 1: A-180 šikmý (10 % sklon dle KST čj. 30.984/1937) ---
  if (atypType === 'A-sikmy') {
    const baseSpec = computeA180Spec({
      angleDeg: 180, provedeni, mode, scaleDenom, slopeMode: 'rovny',
      details, equipment, lego: !!userOpts.lego,
    });
    const slopeRatio = 0.10; // přesně max. 10 % dle výnosu čj. 30.984/1937!
    const slopeRiseM = +(baseSpec.dimsM.wEars * slopeRatio).toFixed(2);
    const hTotalMax = +(baseSpec.dimsM.hTotal + slopeRiseM).toFixed(2);
    return {
      ...baseSpec,
      id: 'lo37-atypy',
      engine: 'lo37-atyp',
      atypType,
      baseSpec,
      slopeRatio,
      slopeRiseM,
      name: `LO vz. 37 — A-180${provedeni} šikmý (sklon 10 %)`,
      opts: { ...baseSpec.opts, atypType },
      dimsM: { ...baseSpec.dimsM, hTotal: hTotalMax, hTotalBase: baseSpec.dimsM.hTotal },
      dimsMm: { ...baseSpec.dimsMm, hTotal: +(hTotalMax * mmPerM).toFixed(1) },
      variant: { id: 'A-sikmy', angleDeg: 180 },
    };
  }

  // --- Branch 2: A-180 dvoupatrový (podsklepený atyp do strmého svahu) ---
  if (atypType === 'A-dvoupatrovy') {
    const baseSpec = computeA180Spec({
      angleDeg: 180, provedeni, mode, scaleDenom, slopeMode: 'rovny',
      details: { ...details, doorsGrille: false },
      equipment, lego: !!userOpts.lego,
    });
    const basementH = 2.20; // spodní suterénní patro (sklad munice + dolní vchod + schodiště)
    const hTotal2 = +(baseSpec.dimsM.hTotal + basementH).toFixed(2);
    return {
      ...baseSpec,
      id: 'lo37-atypy',
      engine: 'lo37-atyp',
      atypType,
      baseSpec,
      basementH,
      name: `LO vz. 37 — A-180${provedeni} dvoupatrový (podsklepený)`,
      opts: { ...baseSpec.opts, atypType },
      dimsM: { ...baseSpec.dimsM, hTotal: hTotal2, hTotalBase: baseSpec.dimsM.hTotal, basementH },
      dimsMm: { ...baseSpec.dimsMm, hTotal: +(hTotal2 * mmPerM).toFixed(1) },
      variant: { id: 'A-dvoupatrovy', angleDeg: 180 },
    };
  }

  // --- Branch 3: C-180 půlkruhový (Vranovská přehrada / III. sbor — 3 střílny 180°, TK vz. 24) ---
  if (atypType === 'C-180') {
    const tFront = 0.70, tSide = 0.65, tRear = 0.50;
    const rOut = 2.20, rIn = rOut - tFront; // 2.20 m / 1.50 m
    const wBody = 2 * rOut; // 4.40 m
    const wInt = 2 * rIn;   // 3.00 m
    const yCenter = -rOut;  // -2.20 (front apex at y = 0.00!)
    const yRearIn = yCenter - 0.55; // -2.75
    const yRearBodyOut = yRearIn - tRear; // -3.25
    const yRearExtOut = yRearBodyOut - 1.05; // -4.30 (0,70 m průchozí zalomený vchod + 0,35 m krycí zeď)
    const dBody = -yRearBodyOut; // 3.25 m
    const dTotal = -yRearExtOut; // 4.30 m
    const dInt = rIn + 0.55;     // 2.05 m
    const hFloor = 0.45, hInt = 2.00, hRoof = 0.55, rRoof = 0.34;
    const hKorpus = hFloor + hInt; // 2.45 m
    const hTotal = hKorpus + hRoof; // 3.00 m

    // 7-facet semicircular front body (flat facets strictly perpendicular to -60°, 0°, +60° firing axes!)
    // Tangent lines at angles a ∈ {-60°, 0°, +60°} from +Y (i.e. polar θ = 90° - a) at distance rOut from (0, yCenter)
    const ptArc = (rad, degFromY) => {
      const th = ((90 - degFromY) * Math.PI) / 180;
      return [rad * Math.cos(th), yCenter + rad * Math.sin(th)];
    };
    const intersectTan = (rad, a1Deg, a2Deg) => {
      const t1 = ((90 - a1Deg) * Math.PI) / 180, t2 = ((90 - a2Deg) * Math.PI) / 180;
      const n1x = Math.cos(t1), n1y = Math.sin(t1), n2x = Math.cos(t2), n2y = Math.sin(t2);
      const det = n1x * n2y - n1y * n2x;
      const x = (rad * n2y - n1y * rad) / det;
      const y = (n1x * rad - rad * n2x) / det;
      return [x, yCenter + y];
    };
    const pFL = intersectTan(rOut, -60, 0);
    const pFR = intersectTan(rOut, 0, +60);
    const pSL = intersectTan(rOut, -90, -60);
    const pSR = intersectTan(rOut, +60, +90);
    const rawBodyOuter = ensureCCW([
      [-rOut, yRearBodyOut],
      [+rOut, yRearBodyOut],
      pSR, pFR, pFL, pSL,
    ]);
    const bodyCornerRadii = [0.22, 0.22, 0.20, 0.20, 0.20, 0.20];
    const bodyOuterRing = roundPolygonCorners(rawBodyOuter, bodyCornerRadii, 3);

    const pFLi = intersectTan(rIn, -60, 0);
    const pFRi = intersectTan(rIn, 0, +60);
    const pSLi = intersectTan(rIn, -90, -60);
    const pSRi = intersectTan(rIn, +60, +90);
    const roomPolyCCW = ensureCCW([
      [-rIn, yRearIn],
      [+rIn, yRearIn],
      pSRi, pFRi, pFLi, pSLi,
    ]);

    const zEmbr = hFloor + 1.25;
    const mkEmbr = (degFromY) => {
      const th = ((90 - degFromY) * Math.PI) / 180;
      const ux = Math.cos(th), uy = Math.sin(th);
      return {
        degFromY,
        outXY: ptArc(rOut, degFromY),
        inXY:  ptArc(rIn, degFromY),
        fireDir: [ux, uy],
        z: zEmbr,
        wallT: tFront,
        concreteOuterW: 0.78,
        concreteOuterH: 0.56,
        innerW: 0.54,
        innerH: 0.42,
        steps: [
          { d: 0.00, w: 0.70, h: 0.48 },
          { d: 0.24, w: 0.52, h: 0.36 },
          { d: 0.48, w: 0.34, h: 0.25 },
          { d: 0.72, w: 0.18, h: 0.15 },
        ],
      };
    };
    const embrasures = [mkEmbr(-60), mkEmbr(0), mkEmbr(+60)];

    const doorOuterW = 0.65, doorOuterH = 1.60, doorOuterSillZ = hFloor + 0.12;
    const entrShieldCCW = ensureCCW([
      [-0.85, yRearExtOut],
      [+0.85, yRearExtOut],
      [+0.85, yRearExtOut + 0.35],
      [-0.50, yRearExtOut + 0.35],
      [-0.50, yRearBodyOut + 0.02],
      [-0.85, yRearBodyOut + 0.02],
    ]);

    const periscopes = [
      { x: 0.0, y: yCenter - 0.10, r: Math.max(0.075, 0.65 / mmPerM) },
    ];
    const pins = {
      r: Math.min(0.11, Math.max(0.08, 0.9 / mmPerM)),
      h: Math.min(0.22, Math.max(0.14, 2.0 / mmPerM)),
      clearR: 0.25 / mmPerM,
      clearH: 0.30 / mmPerM,
      list: [
        { x: -1.35, y: yCenter - 0.65 },
        { x: +1.35, y: yCenter - 0.65 },
        { x: -1.10, y: yCenter + 1.55 },
        { x: +1.10, y: yCenter + 1.55 },
      ],
    };
    const crew = {
      count: 3,
      positions: [
        { role: 'střelec TK vz. 24', pose: 'gunner', x: 0.0, y: yCenter + 0.62, facing: Math.PI / 2 },
        { role: 'nabíječ vlevo', pose: 'loader', x: -0.78, y: yCenter + 0.20, facing: Math.PI / 2 - 0.5 },
        { role: 'velitel objektu', pose: 'commander', x: +0.78, y: yCenter + 0.05, facing: Math.PI / 2 + 0.4 },
      ],
    };

    return {
      id: 'lo37-atypy',
      engine: 'lo37-atyp',
      atypType,
      name: 'LO vz. 37 — půlkruhový atyp C-180 (Vranov)',
      scaleDenom, mmPerM,
      opts: { mode, scaleDenom, provedeni: 'N', atypType, details, equipment, lego: !!userOpts.lego },
      dimsM: {
        wEars: wBody, wBody, wInt, dTotal, dBody, dInt,
        tFront, tSide, tRear, hFloor, hInt, hRoof, hKorpus, hTotal, rRoof,
        doorOuterW, doorOuterH, doorOuterSillZ,
      },
      dimsMm: {
        wEars: +(wBody * mmPerM).toFixed(1), wBody: +(wBody * mmPerM).toFixed(1), wInt: +(wInt * mmPerM).toFixed(1),
        dTotal: +(dTotal * mmPerM).toFixed(1), dInt: +(dInt * mmPerM).toFixed(1),
        tFront: +(tFront * mmPerM).toFixed(1), tSide: +(tSide * mmPerM).toFixed(1), tRear: +(tRear * mmPerM).toFixed(1),
        hFloor: +(hFloor * mmPerM).toFixed(1), hInt: +(hInt * mmPerM).toFixed(1), hRoof: +(hRoof * mmPerM).toFixed(1),
        hKorpus: +(hKorpus * mmPerM).toFixed(1), hTotal: +(hTotal * mmPerM).toFixed(1),
        doorOuterW: +(doorOuterW * mmPerM).toFixed(1), doorOuterH: +(doorOuterH * mmPerM).toFixed(1),
      },
      coords: { rOut, rIn, yCenter, yRearIn, yRearBodyOut, yRearExtOut, yFrontOut: 0, yFrontIn: -tFront },
      rawBodyOuter, bodyCornerRadii, bodyOuterRing, roomPolyCCW, entrShieldCCW,
      embrasures, periscopes, pins, crew, warnings: [], doorsRecommended: false, frontHeroCamera: true,
      variant: { id: 'C-180', angleDeg: 180 },
    };
  }

  // --- Branch 4: K-pozorovatelna (Atypická velitelská pozorovatelna LO — 3 široké průzory 180° + 2× R246) ---
  const tFront = 0.80, tSide = 0.65, tRear = 0.50;
  const halfW = 1.65, wBody = 3.30;
  const halfWIn = halfW - tSide; // 1.00 m -> wInt = 2.00 m
  const yFrontOut = 0.00, yFrontIn = -tFront;
  const ySideBend = -1.10;
  const yRearIn = -2.45;
  const yRearBodyOut = yRearIn - tRear; // -2.95
  const yRearExtOut = yRearBodyOut - 1.02; // -3.97 (0,70 m průchozí zalomený vchod + 0,32 m krycí zeď)
  const dBody = -yRearBodyOut;
  const dTotal = -yRearExtOut;
  const dInt = yFrontIn - yRearIn; // 1.65 m
  const hFloor = 0.45, hInt = 2.00, hRoof = 0.60, rRoof = 0.36;
  const hKorpus = hFloor + hInt; // 2.45 m
  const hTotal = hKorpus + hRoof; // 3.05 m

  const rawBodyOuter = ensureCCW([
    [-halfW, yRearBodyOut],
    [+halfW, yRearBodyOut],
    [+halfW, ySideBend],
    [+0.88, yFrontOut],
    [-0.88, yFrontOut],
    [-halfW, ySideBend],
  ]);
  const bodyCornerRadii = [0.22, 0.22, 0.18, 0.18, 0.18, 0.18];
  const bodyOuterRing = roundPolygonCorners(rawBodyOuter, bodyCornerRadii, 3);
  const roomPolyCCW = insetPolygonCCW(rawBodyOuter, 0.65);

  const zSlit = hFloor + 1.42; // oční výška pozorovatele (1,42 m nad podlahou)
  const makeSlit = (pA, pB, pAi, pBi) => {
    const mx = (pA[0] + pB[0]) / 2, my = (pA[1] + pB[1]) / 2;
    const mxi = (pAi[0] + pBi[0]) / 2, myi = (pAi[1] + pBi[1]) / 2;
    const dx = pB[0] - pA[0], dy = pB[1] - pA[1], len = Math.hypot(dx, dy);
    const nx = dy / len, ny = -dx / len; // outward normal for CCW edge
    return {
      outXY: [mx, my],
      inXY: [mxi, myi],
      fireDir: [nx, ny],
      z: zSlit,
      wallT: Math.hypot(mx - mxi, my - myi),
      concreteOuterW: 0.84,
      concreteOuterH: 0.36,
      innerW: 0.62,
      innerH: 0.28,
      steps: [
        { d: 0.00, w: 0.76, h: 0.30 },
        { d: 0.28, w: 0.56, h: 0.22 },
        { d: 0.56, w: 0.38, h: 0.14 },
        { d: 0.78, w: 0.24, h: 0.10 },
      ],
    };
  };
  // Facets in rawBodyOuter: 2->3 (right bevel), 3->4 (front flat), 4->5 (left bevel)
  const embrasures = [
    makeSlit(rawBodyOuter[2], rawBodyOuter[3], roomPolyCCW[2], roomPolyCCW[3]),
    makeSlit(rawBodyOuter[3], rawBodyOuter[4], roomPolyCCW[3], roomPolyCCW[4]),
    makeSlit(rawBodyOuter[4], rawBodyOuter[5], roomPolyCCW[4], roomPolyCCW[5]),
  ];

  const doorOuterW = 0.65, doorOuterH = 1.60, doorOuterSillZ = hFloor + 0.12;
  const entrShieldCCW = ensureCCW([
    [-0.85, yRearExtOut],
    [+0.85, yRearExtOut],
    [+0.85, yRearExtOut + 0.32],
    [-0.48, yRearExtOut + 0.32],
    [-0.48, yRearBodyOut + 0.02],
    [-0.85, yRearBodyOut + 0.02],
  ]);

  const periscopes = [
    { x: -0.45, y: -1.45, r: Math.max(0.075, 0.65 / mmPerM) },
    { x: +0.45, y: -1.45, r: Math.max(0.075, 0.65 / mmPerM) },
  ];
  const pins = {
    r: Math.min(0.11, Math.max(0.08, 0.9 / mmPerM)),
    h: Math.min(0.22, Math.max(0.14, 2.0 / mmPerM)),
    clearR: 0.25 / mmPerM,
    clearH: 0.30 / mmPerM,
    list: [
      { x: -1.25, y: -2.65 },
      { x: +1.25, y: -2.65 },
      { x: -0.60, y: -0.35 },
      { x: +0.60, y: -0.35 },
    ],
  };
  const crew = {
    count: 2,
    positions: [
      { role: 'velitel pozorovatelny', pose: 'commander', x: -0.22, y: -1.42, facing: Math.PI / 2 },
      { role: 'spojař / radista', pose: 'loader', x: +0.52, y: -1.85, facing: Math.PI / 2 + 0.6 },
    ],
  };

  return {
    id: 'lo37-atypy',
    engine: 'lo37-atyp',
    atypType,
    name: 'LO vz. 37 — atypická velitelská pozorovatelna (3 průzory)',
    scaleDenom, mmPerM,
    opts: { mode, scaleDenom, provedeni: 'N', atypType, details, equipment, lego: !!userOpts.lego },
    dimsM: {
      wEars: wBody, wBody, wInt: 2 * halfWIn, dTotal, dBody, dInt,
      tFront, tSide, tRear, hFloor, hInt, hRoof, hKorpus, hTotal, rRoof,
      doorOuterW, doorOuterH, doorOuterSillZ,
    },
    dimsMm: {
      wEars: +(wBody * mmPerM).toFixed(1), wBody: +(wBody * mmPerM).toFixed(1), wInt: +(2 * halfWIn * mmPerM).toFixed(1),
      dTotal: +(dTotal * mmPerM).toFixed(1), dInt: +(dInt * mmPerM).toFixed(1),
      tFront: +(tFront * mmPerM).toFixed(1), tSide: +(tSide * mmPerM).toFixed(1), tRear: +(tRear * mmPerM).toFixed(1),
      hFloor: +(hFloor * mmPerM).toFixed(1), hInt: +(hInt * mmPerM).toFixed(1), hRoof: +(hRoof * mmPerM).toFixed(1),
      hKorpus: +(hKorpus * mmPerM).toFixed(1), hTotal: +(hTotal * mmPerM).toFixed(1),
      doorOuterW: +(doorOuterW * mmPerM).toFixed(1), doorOuterH: +(doorOuterH * mmPerM).toFixed(1),
    },
    coords: { halfW, yFrontOut, yFrontIn, yRearIn, yRearBodyOut, yRearExtOut },
    rawBodyOuter, bodyCornerRadii, bodyOuterRing, roomPolyCCW, entrShieldCCW,
    embrasures, periscopes, pins, crew, warnings: [], doorsRecommended: false, frontHeroCamera: true,
    variant: { id: 'K-pozorovatelna', angleDeg: 180 },
  };
}

function buildBasementPedestal(baseSpec, basementH, mmPerM) {
  const ped = new MeshBuilder(1e-5);
  const outer = ensureCCW(baseSpec.outerRing);
  const { yRearOut } = baseSpec.coords;
  const { tRear, doorOuterW, doorOuterH } = baseSpec.dimsM;
  const doorW = doorOuterW || 0.65, doorH = 1.62, sillZ = 0.22;

  const ops = new Map();
  const segRear = findSegmentContaining(outer, 0, yRearOut, 0.08);
  if (segRear) {
    const du = (doorW / 2) / segRear.len;
    const op = { u0: segRear.u - du, u1: segRear.u + du, z0: sillZ, z1: sillZ + doorH };
    ops.set(segRear.idx, [op]);
    const r0 = openingRingOnSegment(segRear.a, segRear.b, op.u0, op.u1, op.z0, op.z1);
    const dx = segRear.b[0] - segRear.a[0], dy = segRear.b[1] - segRear.a[1];
    const dirU = [dx / segRear.len, dy / segRear.len];
    const normalIn = [-dy / segRear.len, dx / segRear.len];
    const cXY = [segRear.a[0] + segRear.u * dx, segRear.a[1] + segRear.u * dy];
    const r1 = centeredRectRing(cXY, dirU, normalIn, tRear * 0.85, doorW, (op.z0 + op.z1) / 2, doorH);
    ped.addSteppedTunnel([r0, r1], true);
  }
  addGenericBottomStamp(ped, outer, `LO vz. 37 — A-180 2P`, mmPerM, {
    centerX: 0, centerY: baseSpec.isZ ? -1.80 : -1.48, maxWidthM: 4.10, maxHeightM: 1.35,
  });
  for (let i = 0; i < outer.length; i++) {
    ped.addVerticalWallWithOpenings(outer[i], outer[(i + 1) % outer.length], 0, basementH + 0.02, ops.get(i));
  }
  ped.addHorizontalCap(outer, [], basementH + 0.02, true);
  // Ochranná vstupní zídka u dolního suterénního vchodu + vstupní práh
  ped.addBox(-0.88, yRearOut - 0.82, 0, +0.72, yRearOut - 0.02, sillZ);
  ped.addBox(-0.88, yRearOut - 0.82, sillZ - 0.01, -0.54, yRearOut - 0.03, basementH - 0.12);
  ped.addBox(-0.86, yRearOut - 0.82, sillZ - 0.01, +0.62, yRearOut - 0.52, basementH - 0.14);
  // Uzavření horního (bývalého) vchodu v 1. patře — u dvoupatrového atypu vede vchod jen do spodního suterénu!
  const upSill = basementH + (baseSpec.dimsM.doorOuterSillZ || 0.55);
  const upH    = doorOuterH || 1.60;
  ped.addBox(-(doorW / 2) + 0.008, yRearOut + 0.04, upSill + 0.008, +(doorW / 2) - 0.008, yRearOut + tRear - 0.03, upSill + upH - 0.008);
  return ped;
}

function buildCompactAtypModel(spec) {
  const { mmPerM, atypType } = spec;
  const { hFloor, hKorpus, hTotal, rRoof, tRear, doorOuterW, doorOuterH, doorOuterSillZ } = spec.dimsM;
  const { yRearBodyOut, yRearIn, yRearExtOut } = spec.coords;
  const { embrasures, details, equipment } = { embrasures: spec.embrasures, details: spec.opts.details, equipment: spec.opts.equipment };
  const outer = ensureCCW(spec.bodyOuterRing);
  const parts = {};

  const addRearEntranceShield = (concreteMb) => {
    const shield = insetPolygonCCW(spec.entrShieldCCW, 0.005);
    concreteMb.addExtrudedPoly(shield, [], 0.0, hKorpus - 0.06);
    // Práh/podlaha vchodové chodbičky usazená na Z = 0 (bez mezery pod podstavou!)
    concreteMb.addBox(-0.80, yRearExtOut + 0.04, 0.0, +0.80, yRearBodyOut - 0.006, hFloor);
    // Horní betonový překlad kryjící zalomenou vstupní chodbičku
    concreteMb.addBox(-0.82, yRearExtOut + 0.02, hKorpus - 0.28, +0.82, yRearBodyOut - 0.008, hKorpus - 0.06);
  };

  if (spec.opts.mode === 'exterior') {
    const concrete = new MeshBuilder(1e-5);
    const metal = new MeshBuilder(1e-5);
    const zWallTop = hTotal - rRoof;
    const ops = new Map();
    const pushOp = (seg, op) => { if (!seg) return; if (!ops.has(seg.idx)) ops.set(seg.idx, []); ops.get(seg.idx).push(op); };

    for (const em of embrasures) {
      const seg = findSegmentContaining(outer, em.outXY[0], em.outXY[1], 0.08);
      if (!seg) continue;
      const du = (em.concreteOuterW / 2) / seg.len;
      const op = { u0: seg.u - du, u1: seg.u + du, z0: em.z - em.concreteOuterH / 2, z1: em.z + em.concreteOuterH / 2 };
      pushOp(seg, op);
      const r0 = openingRingOnSegment(seg.a, seg.b, op.u0, op.u1, op.z0, op.z1);
      const dx = seg.b[0] - seg.a[0], dy = seg.b[1] - seg.a[1];
      const dirU = [dx / seg.len, dy / seg.len], normalIn = [-dy / seg.len, dx / seg.len];
      const cXY = [seg.a[0] + seg.u * dx, seg.a[1] + seg.u * dy];
      const r1 = centeredRectRing(cXY, dirU, normalIn, em.wallT * 0.85, em.concreteOuterW - 0.02, em.z, em.concreteOuterH - 0.02);
      concrete.addSteppedTunnel([r0, r1], true);
      const steps = details.embrasureSteps ? em.steps : [em.steps[0], em.steps[em.steps.length - 1]];
      addSteppedEmbrasureInsert(metal, cXY, dirU, normalIn, em.z, em.wallT, steps, em.concreteOuterW - 0.01, em.concreteOuterH - 0.01, true);
    }

    const segRear = findSegmentContaining(outer, 0, yRearBodyOut, 0.08);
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
      // Zapuštěné pancéřové dveře R239 ve vstupním otvoru
      metal.addBox(-doorOuterW / 2 + 0.04, yRearBodyOut + 0.22, doorOuterSillZ + 0.03, +doorOuterW / 2 - 0.04, yRearBodyOut + 0.34, doorOuterSillZ + doorOuterH - 0.03);
    }

    addGenericBottomStamp(concrete, outer, `LO vz. 37 — ${atypType}`, mmPerM, {
      centerX: 0, centerY: atypType === 'C-180' ? -1.85 : -1.65, maxWidthM: 2.60, maxHeightM: 1.05,
    });
    for (let i = 0; i < outer.length; i++) {
      concrete.addVerticalWallWithOpenings(outer[i], outer[(i + 1) % outer.length], 0, zWallTop, ops.get(i));
    }
    addRoundedRoofLoft(concrete, spec.rawBodyOuter, spec.bodyCornerRadii, zWallTop, hTotal, rRoof, 8, 3);
    addRearEntranceShield(concrete);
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
      addRoofGrassCap(grass, spec.rawBodyOuter, spec.bodyCornerRadii, hTotal, rRoof, 0.06, 0.14, 3, periscopeCutouts(spec.periscopes, mmPerM, details.periscopes));
      parts.grass = {
        label: 'Terénní zához (tráva)',
        mesh: grass, qa: grass.verifyManifold(),
        submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: grass.toPositionArray(mmPerM) }],
      };
    }
  } else {
    const korpC = new MeshBuilder(1e-5);
    const korpM = new MeshBuilder(1e-5);
    const holeRoom = ensureCW(spec.roomPolyCCW);
    const outerOps = new Map(), roomOps = new Map();
    const pushOp = (m, seg, op) => { if (!seg) return; if (!m.has(seg.idx)) m.set(seg.idx, []); m.get(seg.idx).push(op); };

    for (const em of embrasures) {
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
      korpC.addSteppedTunnel([rOut, rIn], false);
      const dx = sOut.b[0] - sOut.a[0], dy = sOut.b[1] - sOut.a[1];
      const dirU = [dx / sOut.len, dy / sOut.len], normalIn = [-dy / sOut.len, dx / sOut.len];
      const cXY = [sOut.a[0] + sOut.u * dx, sOut.a[1] + sOut.u * dy];
      const steps = details.embrasureSteps ? em.steps : [em.steps[0], em.steps[em.steps.length - 1]];
      addSteppedEmbrasureInsert(korpM, cXY, dirU, normalIn, em.z, em.wallT, steps, em.concreteOuterW - 0.01, em.concreteOuterH - 0.01, false);
    }

    const dOut = findSegmentContaining(outer, 0, yRearBodyOut, 0.08);
    const dIn  = findSegmentContaining(holeRoom, 0, yRearIn, 0.08);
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

    addGenericBottomStamp(korpC, outer, `LO vz. 37 — ${atypType}`, mmPerM, {
      centerX: 0, centerY: atypType === 'C-180' ? -1.85 : -1.65, maxWidthM: 2.60, maxHeightM: 1.05,
    });
    addLegoFloorTop(korpC, ensureCCW(spec.roomPolyCCW), [], hFloor, spec.opts.lego, spec.mmPerM);
    korpC.addHorizontalCap(outer, [holeRoom], hKorpus, true);
    for (let i = 0; i < outer.length; i++) korpC.addVerticalWallWithOpenings(outer[i], outer[(i + 1) % outer.length], 0, hKorpus, outerOps.get(i));
    for (let i = 0; i < holeRoom.length; i++) korpC.addVerticalWallWithOpenings(holeRoom[i], holeRoom[(i + 1) % holeRoom.length], hFloor, hKorpus, roomOps.get(i));
    addRearEntranceShield(korpC);

    if (details.roofPins) {
      for (const p of spec.pins.list) korpC.addFrustum(p.x, p.y, spec.pins.r, spec.pins.r * 0.84, hKorpus - 0.02, hKorpus + spec.pins.h, 12);
    }

    const eqMetal = new MeshBuilder(1e-5);
    const eqWood = new MeshBuilder(1e-5);
    const eqCrew = new MeshBuilder(1e-5);
    if (equipment.tables) {
      if (atypType === 'C-180') {
        // Semicircular firing table + TK vz. 24 aimed along central 0° embrasure axis!
        const cEm = embrasures[1];
        addGunTableAndMG(eqMetal, eqWood, cEm.inXY, cEm.fireDir, hFloor, mmPerM, true, cEm.z);
        // Side curved bench/table shelves + brass MG pivot mounts for flanking -60° and +60° positions
        for (const em of [embrasures[0], embrasures[2]]) {
          const ux = em.fireDir[0], uy = em.fireDir[1];
          const cx = em.inXY[0] - ux * 0.30, cy = em.inXY[1] - uy * 0.30;
          eqWood.addRotatedBox(cx, cy, 0.45, 0.72, Math.atan2(-uy, -ux), hFloor + 0.84, hFloor + 0.90);
          eqMetal.addCylinder(cx + ux * 0.08, cy + uy * 0.08, 0.055, hFloor + 0.90, hFloor + 1.10, 10);
        }
      } else {
        // Command observation map table + binoculars stand!
        eqWood.addBox(-0.55, -1.25, hFloor + 0.82, +0.55, -0.82, hFloor + 0.88);
        eqWood.addBox(-0.50, -1.20, hFloor - 0.005, -0.42, -1.12, hFloor + 0.83);
        eqWood.addBox(+0.42, -1.20, hFloor - 0.005, +0.50, -1.12, hFloor + 0.83);
        eqMetal.addCylinder(0, -1.02, 0.05, hFloor + 0.88, hFloor + 1.38, 10);
        eqMetal.addBox(-0.14, -1.06, hFloor + 1.36, +0.14, -0.96, hFloor + 1.46);
      }
    }
    if (equipment.crates) {
      eqWood.addBox(-0.88, yRearIn + 0.08, hFloor - 0.005, -0.44, yRearIn + 0.38, hFloor + 0.34);
      eqWood.addBox(+0.44, yRearIn + 0.08, hFloor - 0.005, +0.88, yRearIn + 0.38, hFloor + 0.34);
    }
    if (equipment.crew) {
      if (!spec.opts.lego) for (const p of spec.crew.positions) addSoldier1938(eqCrew, p.x, p.y, p.facing, hFloor, p.pose);
    }

    // Removable roof
    const roofC = new MeshBuilder(1e-5);
    const roofM = new MeshBuilder(1e-5);
    const zFillet = hTotal - rRoof;
    for (let i = 0; i < outer.length; i++) roofC.addVerticalWall(outer[i], outer[(i + 1) % outer.length], hKorpus, zFillet);
    addRoundedRoofLoft(roofC, spec.rawBodyOuter, spec.bodyCornerRadii, zFillet, hTotal, rRoof, 8, 3);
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
      addRoofGrassCap(roofGrass, spec.rawBodyOuter, spec.bodyCornerRadii, hTotal, rRoof, 0.06, 0.14, 3, periscopeCutouts(spec.periscopes, mmPerM, details.periscopes));
    }

    const korpusBare = mergeAll([korpC, korpM]);
    const equipOnly  = mergeAll([eqMetal, eqWood, eqCrew]);
    const korpusFull = mergeAll([korpC, korpM, eqMetal, eqWood, eqCrew]);
    const roofFull   = mergeAll([roofC, roofM]);

    parts.korpus = {
      label: 'Korpus (interiér)',
      mesh: korpusBare, combinedMesh: korpusFull,
      qa: korpusBare.verifyManifold(), combinedQa: korpusFull.verifyManifold(),
      submeshes: [
        { key: 'concrete', color: MATERIAL_COLORS.concrete, positionsMm: korpC.toPositionArray(mmPerM) },
        ...(korpM.faces.length ? [{ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: korpM.toPositionArray(mmPerM) }] : []),
      ],
    };
    const eqSubs = [];
    if (eqWood.faces.length)  eqSubs.push({ key: 'woodFurniture', color: MATERIAL_COLORS.woodFurniture, positionsMm: eqWood.toPositionArray(mmPerM) });
    if (eqMetal.faces.length) eqSubs.push({ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: eqMetal.toPositionArray(mmPerM) });
    if (eqCrew.faces.length)  eqSubs.push({ key: 'crew', color: MATERIAL_COLORS.crew, positionsMm: eqCrew.toPositionArray(mmPerM) });
    if (eqSubs.length) parts.equipment = { label: 'Vnitřní vybavení', mesh: equipOnly, qa: equipOnly.verifyManifold(), submeshes: eqSubs };

    const roofSubs = [{ key: 'concreteRoof', color: MATERIAL_COLORS.concreteRoof, positionsMm: roofC.toPositionArray(mmPerM) }];
    if (roofM.faces.length) roofSubs.push({ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: roofM.toPositionArray(mmPerM) });
    if (roofGrass) roofSubs.push({ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: roofGrass.toPositionArray(mmPerM) });
    parts.strecha = { label: 'Střecha (oddělávací)', mesh: roofFull, qa: roofFull.verifyManifold(), submeshes: roofSubs };
    if (roofGrass) parts.grass = { label: 'Trávník na stropnici', mesh: roofGrass, qa: roofGrass.verifyManifold(), attachedToRoof: true, submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: roofGrass.toPositionArray(mmPerM) }] };
  }

  return { spec, parts };
}

export function buildLO37AtypModel(spec) {
  const { atypType, mmPerM } = spec;

  if (atypType === 'A-sikmy') {
    const built = buildA180Model(spec.baseSpec);
    const xMinRef = -spec.baseSpec.coords.halfWEars;
    const slope = spec.slopeRatio;
    const outParts = {};
    for (const [k, part] of Object.entries(built.parts)) {
      const keepBot = (k === 'exterior' || k === 'korpus' || k === 'mound');
      const newMesh = shearMeshSlopeX(part.mesh, slope, xMinRef, keepBot);
      const newComb = part.combinedMesh ? shearMeshSlopeX(part.combinedMesh, slope, xMinRef, keepBot) : null;
      const newSubs = (part.submeshes || []).map(sm => {
        const arr = new Float32Array(sm.positionsMm.length);
        const xMinMm = xMinRef * mmPerM;
        const zCutMm = 0.12 * mmPerM;
        const keepSub = keepBot && (sm.key === 'concrete' || sm.key === 'grass' || sm.key === 'mound' || sm.key === 'earth');
        for (let i = 0; i < sm.positionsMm.length; i += 3) {
          const x = sm.positionsMm[i], y = sm.positionsMm[i + 1], z = sm.positionsMm[i + 2];
          const dz = Math.max(0, (x - xMinMm) * slope);
          arr[i] = x; arr[i + 1] = y; arr[i + 2] = (keepSub && z <= zCutMm) ? z : (z + dz);
        }
        return { ...sm, positionsMm: arr };
      });
      outParts[k] = {
        ...part,
        mesh: newMesh,
        ...(newComb ? { combinedMesh: newComb, combinedQa: newComb.verifyManifold() } : {}),
        qa: newMesh.verifyManifold(),
        submeshes: newSubs,
      };
    }
    return { spec, parts: outParts };
  }

  if (atypType === 'A-dvoupatrovy') {
    const built = buildA180Model(spec.baseSpec);
    const dz = spec.basementH;
    const dzMm = dz * mmPerM;
    const ped = buildBasementPedestal(spec.baseSpec, dz, mmPerM);
    const pedPosMm = ped.toPositionArray(mmPerM);
    const shiftArrZ = (arr) => {
      const out = new Float32Array(arr.length);
      for (let i = 0; i < arr.length; i += 3) { out[i] = arr[i]; out[i + 1] = arr[i + 1]; out[i + 2] = arr[i + 2] + dzMm; }
      return out;
    };
    const outParts = {};
    for (const [k, part] of Object.entries(built.parts)) {
      if (k === 'mound') {
        // Scale earth/stone mound Z vertically from Z=0 so it smoothly reaches the raised 2nd-story roof!
        const zScale = (spec.baseSpec.dimsM.hTotal + dz) / spec.baseSpec.dimsM.hTotal;
        const scaledMound = new MeshBuilder(1e-5);
        for (const f of part.mesh.faces) {
          const v0 = part.mesh.verts[f[0]], v1 = part.mesh.verts[f[1]], v2 = part.mesh.verts[f[2]];
          const i0 = scaledMound.addVertex(v0[0], v0[1], v0[2] * zScale);
          const i1 = scaledMound.addVertex(v1[0], v1[1], v1[2] * zScale);
          const i2 = scaledMound.addVertex(v2[0], v2[1], v2[2] * zScale);
          scaledMound.addTri(i0, i1, i2);
        }
        const scaledSubs = (part.submeshes || []).map(sm => {
          const arr = new Float32Array(sm.positionsMm.length);
          for (let i = 0; i < arr.length; i += 3) { arr[i] = sm.positionsMm[i]; arr[i + 1] = sm.positionsMm[i + 1]; arr[i + 2] = sm.positionsMm[i + 2] * zScale; }
          return { ...sm, positionsMm: arr };
        });
        outParts[k] = { ...part, mesh: scaledMound, qa: scaledMound.verifyManifold(), submeshes: scaledSubs };
        continue;
      }
      const liftedMesh = liftMeshZ(part.mesh, dz);
      const isBasePart = (k === 'exterior' || k === 'korpus');
      const finalMesh = isBasePart ? mergeAll([ped, liftedMesh]) : liftedMesh;
      const finalComb = part.combinedMesh
        ? (isBasePart ? mergeAll([ped, liftMeshZ(part.combinedMesh, dz)]) : liftMeshZ(part.combinedMesh, dz))
        : null;
      const liftedSubs = (part.submeshes || []).map(sm => ({ ...sm, positionsMm: shiftArrZ(sm.positionsMm) }));
      if (isBasePart) {
        liftedSubs.unshift({ key: 'concreteBasement', color: 0x7d858e, positionsMm: pedPosMm });
      }
      outParts[k] = {
        ...part,
        mesh: finalMesh,
        ...(finalComb ? { combinedMesh: finalComb, combinedQa: finalComb.verifyManifold() } : {}),
        qa: finalMesh.verifyManifold(),
        submeshes: liftedSubs,
      };
    }
    return { spec, parts: outParts };
  }

  return buildCompactAtypModel(spec);
}

// ============================================================================
// SYNCHRONIZED 2D CAD SVG BLUEPRINTS FOR ALL 4 LO vz. 37 ATYPS
// ============================================================================
export function renderLO37AtypPlanSVG(spec) {
  if (spec.atypType === 'A-sikmy' || spec.atypType === 'A-dvoupatrovy') {
    const baseSvg = renderA180PlanSVG(spec.baseSpec);
    return baseSvg.replace(spec.baseSpec.name, spec.name);
  }
  const W = 760, H = 470, s = 68, cx = W / 2 - 15, cyFront = 110;
  const map = (x, y) => [cx + x * s, cyFront - y * s];
  const { wBody, wInt, dTotal, dBody, tFront, tSide, tRear } = spec.dimsM;
  const { yFrontOut, yRearBodyOut, yRearExtOut } = spec.coords;
  const el = [];
  el.push(`<rect width="${W}" height="${H}" fill="#12161c"/>`, `<rect width="${W}" height="${H}" fill="url(#grid-plan)"/>`);
  el.push(`<text x="18" y="24" fill="#e8e6e3" font-size="13" font-weight="600" font-family="Inter, sans-serif">PŮDORYS — ${spec.name}</text>`);
  el.push(`<text x="18" y="40" fill="#8f9aa8" font-size="10" font-family="JetBrains Mono, monospace">Měřítko 1:${spec.scaleDenom} · 1 m = ${spec.mmPerM.toFixed(2)} mm · 3 střílny/průzory · vějíř 180°</text>`);
  el.push(`<text x="${cx}" y="62" text-anchor="middle" fill="#d97762" font-size="10.5" font-weight="600">▲ SMĚR PALBY / POZOROVÁNÍ (180°) ▲</text>`);

  el.push(`<path d="${ptsToPath(spec.bodyOuterRing, map)} ${ptsToPath(spec.roomPolyCCW, map)}" fill="url(#hatch-plan)" fill-rule="evenodd" stroke="#d9a441" stroke-width="1.8"/>`);
  el.push(`<path d="${ptsToPath(spec.entrShieldCCW, map)}" fill="url(#hatch-plan)" stroke="#d9a441" stroke-width="1.6"/>`);
  el.push(`<path d="${ptsToPath(spec.roomPolyCCW, map)}" fill="#171c24" fill-opacity="0.78" stroke="#8a95a5" stroke-width="1.1"/>`);

  // 3 firing/observation cones (180° combined panorama!)
  for (const em of spec.embrasures) {
    const [ox, oy] = map(em.outXY[0], em.outXY[1]);
    const [ix, iy] = map(em.inXY[0], em.inXY[1]);
    el.push(`<line x1="${ix.toFixed(1)}" y1="${iy.toFixed(1)}" x2="${ox.toFixed(1)}" y2="${oy.toFixed(1)}" stroke="#6b9ac4" stroke-width="5"/>`);
    const ang = Math.atan2(em.fireDir[1], em.fireDir[0]);
    const coneL = 1.05 * s;
    const a1 = ang - Math.PI / 6, a2 = ang + Math.PI / 6;
    const x1 = ox + coneL * Math.cos(a1), y1 = oy - coneL * Math.sin(a1);
    const x2 = ox + coneL * Math.cos(a2), y2 = oy - coneL * Math.sin(a2);
    el.push(`<path d="M ${ox.toFixed(1)},${oy.toFixed(1)} L ${x1.toFixed(1)},${y1.toFixed(1)} A ${coneL.toFixed(1)},${coneL.toFixed(1)} 0 0,0 ${x2.toFixed(1)},${y2.toFixed(1)} Z" fill="rgba(107,154,196,0.09)" stroke="#6b9ac4" stroke-width="0.9" stroke-dasharray="4,3"/>`);
  }

  for (const p of spec.periscopes) {
    const [px, py] = map(p.x, p.y);
    el.push(`<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="5" fill="none" stroke="#d9a441" stroke-width="1.2" stroke-dasharray="2,2"/>`);
    el.push(`<text x="${px.toFixed(1)}" y="${(py - 8).toFixed(1)}" text-anchor="middle" fill="#d9a441" font-size="8" font-family="JetBrains Mono, monospace">R246</text>`);
  }

  const [bL, yTop] = map(-wBody / 2, yFrontOut);
  const [bR, yBotB] = map(+wBody / 2, yRearBodyOut);
  const [, yBotE] = map(0, yRearExtOut);
  el.push(dimLineH(bL, bR, yBotE + 26, `šířka ${fmtDual(wBody, spec)} (interiér ${fmtM(wInt)} m)`, yBotE));
  el.push(dimLineV(bR + 26, yTop, yBotB, `tělo ${fmtM(dBody)} m`, bR, '#6b9ac4'));
  el.push(dimLineV(bR + 58, yTop, yBotE, fmtDual(dTotal, spec), bR, '#d9a441'));
  el.push(`<text x="18" y="${H - 14}" fill="#8f9aa8" font-size="9.5" font-family="Inter, sans-serif">Stěny: čelo ${fmtM(tFront)} · boky ${fmtM(tSide)} · týl ${fmtM(tRear)} m · 3 střílny/průzory · zalomený vchod</text>`);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Půdorys ${spec.name}">${svgDefs('plan')}${el.join('\n')}</svg>`;
}

export function renderLO37AtypSection1SVG(spec) {
  if (spec.atypType === 'A-sikmy') {
    const W = 760, H = 390, s = 52, cx = W / 2 - 14, yGround = 314;
    const map = (x, z) => [cx + x * s, yGround - z * s];
    const { wEars, wBody, wInt, hFloor, hInt, hRoof, hTotalBase } = spec.dimsM;
    const rise = spec.slopeRiseM;
    const hMax = hTotalBase + rise;
    const halfE = wEars / 2, halfB = wBody / 2, halfI = wInt / 2;
    const dzAt = (x) => (x + halfE) * spec.slopeRatio;
    const el = [];
    el.push(`<rect width="${W}" height="${H}" fill="#12161c"/>`, `<rect width="${W}" height="${H}" fill="url(#grid-sec1)"/>`);
    el.push(`<text x="18" y="24" fill="#e8e6e3" font-size="13" font-weight="600" font-family="Inter, sans-serif">PODÉLNÝ ŘEZ I–I' — ${spec.name}</text>`);
    el.push(`<text x="18" y="40" fill="#8f9aa8" font-size="10" font-family="JetBrains Mono, monospace">Plynulý sklon podlahy a stropu 10 % (Δ +${fmtM(rise)} m) · Prodloužená základová stěna · [KST čj. 30.984/1937]</text>`);
    el.push(`<line x1="20" y1="${yGround}" x2="${W - 20}" y2="${yGround}" stroke="#4e5968" stroke-width="1" stroke-dasharray="6,3"/>`);

    const bodyPts = [
      [-halfB, 0], [-halfB, hTotalBase + dzAt(-halfB)],
      [+halfB, hTotalBase + dzAt(+halfB)], [+halfB, 0],
    ];
    const earPts = [
      [-halfE, 0], [-halfE, hTotalBase + dzAt(-halfE)],
      [+halfE, hTotalBase + dzAt(+halfE)], [+halfE, 0],
    ];
    const roomPts = [
      [-halfI, hFloor + dzAt(-halfI)], [-halfI, hFloor + hInt + dzAt(-halfI)],
      [+halfI, hFloor + hInt + dzAt(+halfI)], [+halfI, hFloor + dzAt(+halfI)],
    ];
    el.push(`<path d="${ptsToPath(earPts, map)}" fill="#1a2029" stroke="#536070" stroke-width="1.2" stroke-dasharray="5,3"/>`);
    el.push(`<path d="${ptsToPath(bodyPts, map)}" fill="url(#hatch-sec1)" stroke="#d9a441" stroke-width="1.8"/>`);
    el.push(`<path d="${ptsToPath(roomPts, map)}" fill="#141920" stroke="#8a95a5" stroke-width="1.1"/>`);

    const [eL, yMax] = map(-halfE, hMax), [eR] = map(+halfE, 0);
    const [, yLow] = map(-halfE, hTotalBase);
    el.push(dimLineV(eL - 22, yLow, yGround, fmtM(hTotalBase) + ' m', eL, '#6b9ac4'));
    el.push(dimLineV(eR + 24, yMax, yGround, fmtDual(hMax, spec), eR, '#d9a441'));
    el.push(dimLineH(eL, eR, yGround + 30, `šířka ${fmtDual(wEars, spec)} · sklon 10 %`, yGround));
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Řez I-I' ${spec.name}">${svgDefs('sec1')}${el.join('\n')}</svg>`;
  }

  if (spec.atypType === 'A-dvoupatrovy') {
    const W = 760, H = 410, s = 42, cx = W / 2 - 14, yGround = 340;
    const map = (x, z) => [cx + x * s, yGround - z * s];
    const { wEars, wBody, wInt, hFloor, hInt, hTotalBase, basementH } = spec.dimsM;
    const hMax = hTotalBase + basementH;
    const halfE = wEars / 2, halfB = wBody / 2, halfI = wInt / 2;
    const el = [];
    el.push(`<rect width="${W}" height="${H}" fill="#12161c"/>`, `<rect width="${W}" height="${H}" fill="url(#grid-sec1)"/>`);
    el.push(`<text x="18" y="24" fill="#e8e6e3" font-size="13" font-weight="600" font-family="Inter, sans-serif">PODÉLNÝ ŘEZ I–I' — ${spec.name}</text>`);
    el.push(`<text x="18" y="40" fill="#8f9aa8" font-size="10" font-family="JetBrains Mono, monospace">Dvoupatrový atyp: horní bojové patro (+${fmtM(basementH)} m) + spodní suterén se vstupem</text>`);
    el.push(`<line x1="20" y1="${yGround}" x2="${W - 20}" y2="${yGround}" stroke="#4e5968" stroke-width="1" stroke-dasharray="6,3"/>`);

    const [eL, yTop] = map(-halfE, hMax), [eR] = map(+halfE, 0);
    const [bL, ySplit] = map(-halfB, basementH), [bR] = map(+halfB, 0);
    el.push(`<rect x="${eL.toFixed(1)}" y="${yTop.toFixed(1)}" width="${(eR - eL).toFixed(1)}" height="${(yGround - yTop).toFixed(1)}" fill="#1a2029" stroke="#536070" stroke-width="1.2" stroke-dasharray="5,3"/>`);
    el.push(`<rect x="${bL.toFixed(1)}" y="${yTop.toFixed(1)}" width="${(bR - bL).toFixed(1)}" height="${(yGround - yTop).toFixed(1)}" fill="url(#hatch-sec1)" stroke="#d9a441" stroke-width="1.8"/>`);
    // Upper combat room + lower basement chamber
    const [iL, yU1] = map(-halfI, basementH + hFloor + hInt), [iR, yU0] = map(+halfI, basementH + hFloor);
    const [, yB1] = map(0, basementH - 0.15), [, yB0] = map(0, 0.35);
    el.push(`<rect x="${iL.toFixed(1)}" y="${yU1.toFixed(1)}" width="${(iR - iL).toFixed(1)}" height="${(yU0 - yU1).toFixed(1)}" fill="#141920" stroke="#8a95a5" stroke-width="1.1"/>`);
    el.push(`<rect x="${(iL + 22).toFixed(1)}" y="${yB1.toFixed(1)}" width="${(iR - iL - 44).toFixed(1)}" height="${(yB0 - yB1).toFixed(1)}" fill="#141920" stroke="#8a95a5" stroke-width="1.1" stroke-dasharray="4,2"/>`);
    el.push(`<line x1="${(eL - 8).toFixed(1)}" y1="${ySplit.toFixed(1)}" x2="${(eR + 8).toFixed(1)}" y2="${ySplit.toFixed(1)}" stroke="#6b9ac4" stroke-width="1" stroke-dasharray="6,3"/>`);
    el.push(dimLineV(eR + 22, ySplit, yGround, `suterén ${fmtM(basementH)} m`, bR, '#6b9ac4'));
    el.push(dimLineV(eR + 54, yTop, yGround, fmtDual(hMax, spec), bR, '#d9a441'));
    el.push(dimLineH(eL, eR, yGround + 28, `šířka ${fmtDual(wEars, spec)}`, yGround));
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Řez I-I' ${spec.name}">${svgDefs('sec1')}${el.join('\n')}</svg>`;
  }

  const W = 760, H = 390, s = 62, cx = W / 2 - 15, yGround = 304;
  const map = (x, z) => [cx + x * s, yGround - z * s];
  const { wBody, wInt, hFloor, hInt, hRoof, hKorpus, hTotal, rRoof } = spec.dimsM;
  const el = [];
  el.push(`<rect width="${W}" height="${H}" fill="#12161c"/>`, `<rect width="${W}" height="${H}" fill="url(#grid-sec1)"/>`);
  el.push(`<text x="18" y="24" fill="#e8e6e3" font-size="13" font-weight="600" font-family="Inter, sans-serif">PODÉLNÝ ŘEZ I–I' — ${spec.name}</text>`);
  el.push(`<line x1="20" y1="${yGround}" x2="${W - 20}" y2="${yGround}" stroke="#4e5968" stroke-width="1" stroke-dasharray="6,3"/>`);
  const [bL, yTop] = map(-wBody / 2, hTotal), [bR, yBot] = map(+wBody / 2, 0), [, yFil] = map(0, hTotal - rRoof);
  const rPx = rRoof * s;
  el.push(`<path d="M ${bL.toFixed(1)},${yBot.toFixed(1)} L ${bL.toFixed(1)},${yFil.toFixed(1)} A ${rPx.toFixed(1)},${rPx.toFixed(1)} 0 0,1 ${(bL + rPx).toFixed(1)},${yTop.toFixed(1)} L ${(bR - rPx).toFixed(1)},${yTop.toFixed(1)} A ${rPx.toFixed(1)},${rPx.toFixed(1)} 0 0,1 ${bR.toFixed(1)},${yFil.toFixed(1)} L ${bR.toFixed(1)},${yBot.toFixed(1)} Z" fill="url(#hatch-sec1)" stroke="#d9a441" stroke-width="1.8"/>`);
  const [iL, yCeil] = map(-wInt / 2, hKorpus), [iR, yFl] = map(+wInt / 2, hFloor);
  el.push(`<rect x="${iL.toFixed(1)}" y="${yCeil.toFixed(1)}" width="${(iR - iL).toFixed(1)}" height="${(yFl - yCeil).toFixed(1)}" fill="#141920" stroke="#8a95a5" stroke-width="1.1"/>`);
  el.push(dimLineV(bR + 24, yFl, yBot, fmtM(hFloor), bR, '#9aa5b4'));
  el.push(dimLineV(bR + 24, yCeil, yFl, fmtM(hInt), bR, '#9aa5b4'));
  el.push(dimLineV(bR + 24, yTop, yCeil, fmtM(hRoof), bR, '#9aa5b4'));
  el.push(dimLineV(bR + 58, yTop, yBot, fmtDual(hTotal, spec), bR, '#d9a441'));
  el.push(dimLineH(bL, bR, yGround + 28, `šířka ${fmtDual(wBody, spec)}`, yGround));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Řez I-I' ${spec.name}">${svgDefs('sec1')}${el.join('\n')}</svg>`;
}

export function renderLO37AtypSection2SVG(spec) {
  if (spec.atypType === 'A-sikmy' || spec.atypType === 'A-dvoupatrovy') {
    const baseSvg = renderA180Sec2SVG(spec.baseSpec);
    return baseSvg.replace(spec.baseSpec.name, spec.name);
  }
  const W = 760, H = 390, s = 62, xFront = 200, yGround = 304;
  const map = (yM, z) => [xFront + (-yM) * s, yGround - z * s];
  const { dTotal, dBody, hFloor, hKorpus, hTotal, rRoof } = spec.dimsM;
  const { yFrontIn, yRearIn, yRearBodyOut, yRearExtOut } = spec.coords;
  const el = [];
  el.push(`<rect width="${W}" height="${H}" fill="#12161c"/>`, `<rect width="${W}" height="${H}" fill="url(#grid-sec2)"/>`);
  el.push(`<text x="18" y="24" fill="#e8e6e3" font-size="13" font-weight="600" font-family="Inter, sans-serif">PŘÍČNÝ ŘEZ II–II' — ${spec.name}</text>`);
  el.push(`<line x1="20" y1="${yGround}" x2="${W - 20}" y2="${yGround}" stroke="#4e5968" stroke-width="1" stroke-dasharray="6,3"/>`);
  const [xRearB, yTop] = map(yRearBodyOut, hTotal), [, yFil] = map(0, hTotal - rRoof);
  const [xRearE] = map(yRearExtOut, 0);
  const rPx = rRoof * s;
  el.push(`<path d="M ${xFront.toFixed(1)},${yGround.toFixed(1)} L ${xFront.toFixed(1)},${yFil.toFixed(1)} A ${rPx.toFixed(1)},${rPx.toFixed(1)} 0 0,1 ${(xFront + rPx).toFixed(1)},${yTop.toFixed(1)} L ${(xRearB - rPx).toFixed(1)},${yTop.toFixed(1)} A ${rPx.toFixed(1)},${rPx.toFixed(1)} 0 0,1 ${xRearB.toFixed(1)},${yFil.toFixed(1)} L ${xRearB.toFixed(1)},${yGround.toFixed(1)} Z" fill="url(#hatch-sec2)" stroke="#d9a441" stroke-width="1.8"/>`);
  const [, yKorp] = map(0, hKorpus), [, yFl] = map(0, hFloor);
  el.push(`<rect x="${xRearB.toFixed(1)}" y="${(yKorp + 6).toFixed(1)}" width="${(xRearE - xRearB).toFixed(1)}" height="${(yGround - yKorp - 6).toFixed(1)}" fill="rgba(45,54,67,0.45)" stroke="#8a95a5" stroke-width="1.1"/>`);
  const [xFIn] = map(yFrontIn, 0), [xRIn] = map(yRearIn, 0);
  el.push(`<rect x="${xFIn.toFixed(1)}" y="${yKorp.toFixed(1)}" width="${(xRIn - xFIn).toFixed(1)}" height="${(yFl - yKorp).toFixed(1)}" fill="#141920" stroke="#8a95a5" stroke-width="1.1"/>`);
  el.push(dimLineH(xFront, xRearB, yGround + 24, `tělo ${fmtM(dBody)} m`, yGround, '#6b9ac4'));
  el.push(dimLineH(xFront, xRearE, yGround + 52, `celková hloubka ${fmtDual(dTotal, spec)}`, yGround, '#d9a441'));
  el.push(dimLineV(xRearE + 26, yTop, yGround, fmtDual(hTotal, spec), xRearB, '#d9a441'));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Řez II-II' ${spec.name}">${svgDefs('sec2')}${el.join('\n')}</svg>`;
}
