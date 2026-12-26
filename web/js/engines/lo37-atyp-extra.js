// lo37-atyp-extra.js — Parametric SSOT + Watertight 3D Builder + CAD SVG Blueprints
// for missing LO vz. 37 catalog types:
//   - G-kpuv : ŽSV IV/9/GZ (Opava / Malé Hoštice — jediný postavený kanónový objekt typu G, 3,7cm KPÚV)
//   - H-bs2  : ŽS 21/B-S-II/H (Bratislava-Petržalka — jediný postavený úkryt typu H pro polní KPÚV, VÚA 1:25)
//   - Z1-24a : A-1/24a/Z1 (Sazená – Váha, asymetrický 2-střílnový atyp se zděnou přístavbou váhy)
//   - Z2-25a : A-1/25a/Z2 (Sazená – Mlýn, jednostřílnový objekt vestavěný do nároží mlýna)

import {
  MeshBuilder, ensureCCW, ensureCW, addLegoFloorTop,
} from '../geometry/polygon-ops.js?v=LATEST';
import {
  MATERIAL_COLORS, mergeAll, findSegmentContaining, openingRingOnSegment, centeredRectRing,
  roundPolygonCorners, addSteppedEmbrasureInsert, addRoundedRoofLoft,
  addRoofGrassCap, periscopeCutouts, computeRoofLegoStuds, addKorpusTopRimWithJoints, addRoofBottomWithJoints,
  addPeriscopesGeneric, addGunTableAndMG, addSoldier1938, makeCrewSubmesh, addGenericBottomStamp,
  fmtM, fmtDual, ptsToPath, svgDefs, dimLineH, dimLineV,
  buildInteriorPeriscopesForBunker,
} from '../mesh/lo-shared.js?v=LATEST';
import { isSeparateEmbrasuresScaleAllowed, EmbrasurePlateCollector } from '../mesh/separate-embrasures.js?v=LATEST';
import { addInteriorWallWithDoors, addCannonL1, addWallWithMultiOpenings } from './to-srub.js?v=LATEST';

export const EXTRA_ATYP_TYPES = ['G-kpuv', 'H-bs2', 'Z1-24a', 'Z2-25a'];

export function computeLO37AtypExtraSpec(atypType, userOpts = {}) {
  const scaleDenom = Math.max(5, Math.min(1000, Number(userOpts.scaleDenom) || 48));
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
  if (userOpts.lego) for (const k of Object.keys(equipment)) equipment[k] = false;

  // =========================================================================
  // 1. TYP G — ŽSV IV/9/GZ (draws/gz.png, 0–5 m scale bar, Z resistance)
  // =========================================================================
  if (atypType === 'G-kpuv') {
    const tFront = 1.20, tSide = 1.08, tRear = 0.50;
    const hFloor = 0.50, hInt = 2.00, hRoof = 1.00;
    const hKorpus = hFloor + hInt; // 2.50 m
    const hTotal = hKorpus + hRoof; // 3.50 m
    const rRoof = 0.60;
    const wBody = 7.36, dTotal = 6.96;
    const halfW = wBody / 2; // 3.68 m

    const rawOuter = ensureCCW([
      [-3.68, -6.96],
      [-0.60, -6.96],
      [-0.60, -4.60],
      [+3.68, -4.60],
      [+3.68, 0.00],
      [-0.50, 0.00],
      [-3.68, -3.18],
    ]);
    const outerRadii = [0.36, 0.08, 0.08, 0.36, 0.36, 0.28, 0.36];
    const outerRing = roundPolygonCorners(rawOuter, outerRadii, 3);
    const roomPolyCCW = ensureCCW([
      [-2.60, -6.46],
      [-1.70, -6.46],
      [-1.70, -4.10],
      [+2.60, -4.10],
      [+2.60, -1.20],
      [-0.10, -1.20],
      [-2.60, -3.70],
    ]);

    // Frontal 50° stepped embrasure for 3,7 cm KPÚV vz. 36 (centered at x = +1.35 m)
    const embrX = +1.35;
    const embrasures = [
      {
        outXY: [embrX, 0.00],
        inXY: [embrX, -1.20],
        fireDir: [0, 1],
        z: hFloor + 1.15,
        wallT: tFront,
        isMainGun: true,
        outerW: 1.44, outerH: 0.68,
        innerW: 0.92, innerH: 0.50,
        steps: [
          { d: 0.00, w: 1.40, h: 0.64 },
          { d: 0.22, w: 1.16, h: 0.56 },
          { d: 0.44, w: 0.94, h: 0.48 },
          { d: 0.66, w: 0.72, h: 0.40 },
          { d: 0.88, w: 0.52, h: 0.34 },
        ],
      },
    ];

    // Wide entrance door on right wall of rear entrance wing (facing +X into sheltered recess)
    const doors = [
      {
        outXY: [-0.60, -5.75],
        inXY: [-1.70, -5.75],
        wallT: 1.10,
        w: 1.10,
        h: 1.72,
        sillZ: hFloor + 0.02,
      },
    ];
    const periscopes = [{ x: +0.35, y: -1.75 }];
    const pins = {
      r: Math.min(0.11, Math.max(0.08, 0.9 / mmPerM)),
      h: Math.min(0.22, Math.max(0.14, 2.0 / mmPerM)),
      clearR: 0.20 / mmPerM,
      clearH: 0.30 / mmPerM,
      list: [
        { x: +3.14, y: -0.60 },
        { x: +3.14, y: -4.25 },
        { x: -3.14, y: -3.50 },
        { x: -1.15, y: -6.70 },
      ],
    };
    const crew = {
      count: 4,
      positions: [
        { role: 'střelec KPÚV', pose: 'gunner', x: +0.72, y: -2.45, facing: Math.PI / 2 },
        { role: 'nabíječ KPÚV', pose: 'loader', x: +2.05, y: -2.45, facing: Math.PI * 0.72 },
        { role: 'velitel objektu', pose: 'commander', x: -0.85, y: -3.20, facing: Math.PI * 0.38 },
        { role: 'podavač munice', pose: 'loader', x: +0.60, y: -3.55, facing: Math.PI / 2 },
      ],
    };

    return {
      id: 'lo-typ-g',
      engine: 'lo37-atyp',
      atypType,
      name: 'LO vz. 37 — typ G (ŽSV IV/9/GZ · Malé Hoštice)',
      provedeni: 'Z',
      scaleDenom, mmPerM,
      opts: { mode, scaleDenom, provedeni: 'Z', atypType, details, equipment, lego: !!userOpts.lego },
      dimsM: {
        wEars: wBody, wBody, wInt: 5.20, dTotal, dInt: 2.90,
        tFront, tSide, tRear, hFloor, hInt, hRoof, hKorpus, hTotal, rRoof,
        doorOuterW: 1.10, doorOuterH: 1.72, doorOuterSillZ: hFloor + 0.02,
      },
      dimsMm: {
        wEars: +(wBody * mmPerM).toFixed(1), wBody: +(wBody * mmPerM).toFixed(1),
        dTotal: +(dTotal * mmPerM).toFixed(1), hTotal: +(hTotal * mmPerM).toFixed(1),
      },
      coords: { halfW, yFrontOut: 0.00, yFrontIn: -tFront, yRearIn: -4.10, yRearOut: -6.96 },
      rawOuter, outerRadii, outerRing, roomPolyCCW,
      embrasures, doors, periscopes, pins, crew, interiorWalls: [], annex: null,
      warnings: [],
      doorsRecommended: false,
      variant: { id: 'G-kpuv', angleDeg: 50 },
    };
  }

  // =========================================================================
  // 2. TYP H — ŽS 21/B-S-II/H (VÚA 1:25 0296a/0296c/0297, Bratislava-Petržalka)
  // =========================================================================
  if (atypType === 'H-bs2') {
    const tFront = 0.80, tSide = 0.80, tRear = 0.50;
    const hFloor = 0.30, hInt = 1.30, hRoof = 0.60;
    const hKorpus = hFloor + hInt; // 1.60 m (exact 130 cm clear height!)
    const hTotal = hKorpus + hRoof; // 2.20 m
    const rRoof = 0.30;
    const wBody = 7.80, dTotal = 5.20;
    const halfW = wBody / 2; // 3.90 m

    const rawOuter = ensureCCW([
      [-3.90, -5.20],
      [+3.90, -5.20],
      [+3.90, 0.00],
      [-3.90, 0.00],
    ]);
    const outerRadii = [0.45, 0.45, 0.45, 0.45];
    const outerRing = roundPolygonCorners(rawOuter, outerRadii, 3);
    const roomPolyCCW = ensureCCW([
      [-3.10, -4.70],
      [+3.10, -4.70],
      [+3.10, -0.80],
      [-3.10, -0.80],
    ]);

    // 3 interior partition walls forming KPÚV garage (150), Um3 (250), Md3 (120) & rear corridor (80)
    const interiorWalls = [
      // Garage / Um3 partition (x = -1.60..-1.10, y = -0.80..-3.90)
      { x0: -1.35, y0: -0.80, x1: -1.35, y1: -3.90, t: 0.50, doors: [] },
      // Um3 / Md3 partition (x = +1.40..+1.90, y = -0.80..-3.40)
      { x0: +1.65, y0: -0.80, x1: +1.65, y1: -3.40, t: 0.50, doors: [] },
      // Corridor front wall (y = -3.90..-3.40, x = -1.10..+3.10) with Um3 (90 cm) & Md3 (85 cm) doors
      {
        x0: -1.10, y0: -3.65, x1: +3.10, y1: -3.65, t: 0.50,
        doors: [
          { s: 1.25, w: 0.90, h: 1.22, sillZ: 0.02 }, // Um3 center x = +0.15
          { s: 3.425, w: 0.85, h: 1.22, sillZ: 0.02 }, // Md3 center x = +2.325
        ],
      },
    ];

    const embrasures = [];
    const doors = [
      // Wide rear KPÚV exit portal (144 cm clear inside garage 150 cm bay at x = -2.35)
      {
        outXY: [-2.35, -5.20],
        inXY: [-2.35, -4.70],
        wallT: tRear,
        w: 1.44,
        h: 1.24,
        sillZ: hFloor + 0.02,
      },
      // Right corridor exit (74 cm clear inside 80 cm corridor at y = -4.30)
      {
        outXY: [+3.90, -4.30],
        inXY: [+3.10, -4.30],
        wallT: tSide,
        w: 0.74,
        h: 1.22,
        sillZ: hFloor + 0.02,
      },
    ];
    const periscopes = [];
    const pins = {
      r: Math.min(0.11, Math.max(0.08, 0.9 / mmPerM)),
      h: Math.min(0.20, Math.max(0.12, 1.8 / mmPerM)),
      clearR: 0.20 / mmPerM,
      clearH: 0.30 / mmPerM,
      list: [
        { x: -3.50, y: -0.45 },
        { x: +3.50, y: -0.45 },
        { x: -3.50, y: -4.75 },
        { x: +3.50, y: -2.20 },
      ],
    };

    // 4-man KPÚV crew sheltering in Um3 & Md3 (supine/low-profile due to 130 cm ceiling!)
    const crew = {
      count: 4,
      positions: [
        { role: 'velitel družstva (Um3)', pose: 'resting', x: -0.60, y: -2.05, facing: Math.PI / 2 },
        { role: 'střelec KPÚV (Um3)', pose: 'resting', x: +0.05, y: -2.05, facing: Math.PI / 2 },
        { role: 'nabíječ KPÚV (Um3)', pose: 'resting', x: +0.75, y: -2.05, facing: Math.PI / 2 },
        { role: 'obsluha munice (Md3)', pose: 'resting', x: +2.48, y: -2.55, facing: Math.PI / 2 },
      ],
    };

    return {
      id: 'lo-typ-h',
      engine: 'lo37-atyp',
      atypType,
      name: 'LO vz. 37 — typ H (B-S-II · úkryt pro polní KPÚV)',
      provedeni: 'N',
      scaleDenom, mmPerM,
      opts: { mode, scaleDenom, provedeni: 'N', atypType, details, equipment, lego: !!userOpts.lego },
      dimsM: {
        wEars: wBody, wBody, wInt: 6.20, dTotal, dInt: 3.90,
        tFront, tSide, tRear, hFloor, hInt, hRoof, hKorpus, hTotal, rRoof,
        doorOuterW: 1.50, doorOuterH: 1.26, doorOuterSillZ: hFloor,
      },
      dimsMm: {
        wEars: +(wBody * mmPerM).toFixed(1), wBody: +(wBody * mmPerM).toFixed(1),
        dTotal: +(dTotal * mmPerM).toFixed(1), hTotal: +(hTotal * mmPerM).toFixed(1),
      },
      coords: { halfW, yFrontOut: 0.00, yFrontIn: -tFront, yRearIn: -4.70, yRearOut: -5.20 },
      rawOuter, outerRadii, outerRing, roomPolyCCW,
      embrasures, doors, periscopes, pins, crew, interiorWalls, annex: null,
      warnings: [],
      doorsRecommended: false,
      variant: { id: 'H-bs2', angleDeg: 50 },
    };
  }

  // =========================================================================
  // 3. Z1 — A-1/24a/Z1 (Sazená – Váha, draws/1_a-1_24a.png, Z resistance)
  // =========================================================================
  if (atypType === 'Z1-24a') {
    const tFront = 0.80, tSide = 0.70, tRear = 0.50;
    const hFloor = 0.50, hInt = 2.00, hRoof = 1.00;
    const hKorpus = hFloor + hInt; // 2.50 m
    const hTotal = hKorpus + hRoof; // 3.50 m
    const rRoof = 0.50;
    const wBody = 4.16, dTotal = 6.07;
    const halfW = wBody / 2; // 2.08 m (bunker shifted to center at X = 0)

    const rawOuter = ensureCCW([
      [-0.84, -6.07],
      [+2.08, -6.07],
      [+2.08, 0.00],
      [-2.08, 0.00],
      [-2.08, -3.80],
    ]);
    const outerRadii = [0.24, 0.24, 0.30, 0.30, 0.24];
    const outerRing = roundPolygonCorners(rawOuter, outerRadii, 3);
    const roomPolyCCW = ensureCCW([
      [-0.54, -5.57],
      [+1.48, -5.57],
      [+1.48, -0.80],
      [-1.38, -0.80],
      [-1.38, -3.60],
    ]);

    // Baffle inside rear-right entrance corner (x = +0.58..+0.88, y = -4.25..-5.57)
    const interiorWalls = [
      {
        x0: +0.72, y0: -5.57, x1: +0.72, y1: -4.25, t: 0.28,
        doors: [{ s: 0.58, w: 0.65, h: 1.60, sillZ: 0.02 }],
      },
      { x0: +0.72, y0: -4.25, x1: +1.48, y1: -4.25, t: 0.28, doors: [] },
    ];

    const embrasures = [
      // Right-wall forward-angled embrasure (clears adjacent brick weighhouse starting at y = -1.92!)
      {
        outXY: [+2.08, -1.25],
        inXY: [+1.48, -1.60],
        fireDir: [0.866, 0.50],
        z: hFloor + 1.30,
        wallT: 0.60,
        outerW: 0.94, outerH: 0.62, innerW: 0.72, innerH: 0.44,
        steps: [
          { d: 0.00, w: 0.90, h: 0.58 },
          { d: 0.14, w: 0.72, h: 0.48 },
          { d: 0.28, w: 0.56, h: 0.38 },
          { d: 0.42, w: 0.42, h: 0.32 },
        ],
      },
      // Left-rear bevel embrasure
      {
        outXY: [-1.46, -4.935],
        inXY: [-0.96, -4.585],
        fireDir: [-0.866, -0.50],
        z: hFloor + 1.30,
        wallT: 0.62,
        outerW: 0.94, outerH: 0.62, innerW: 0.62, innerH: 0.42,
        steps: [
          { d: 0.00, w: 0.90, h: 0.58 },
          { d: 0.14, w: 0.72, h: 0.48 },
          { d: 0.28, w: 0.54, h: 0.38 },
          { d: 0.42, w: 0.38, h: 0.30 },
        ],
      },
    ];
    const doors = [
      {
        outXY: [+1.12, -6.07],
        inXY: [+1.12, -5.57],
        wallT: tRear,
        w: 0.65,
        h: 1.60,
        sillZ: hFloor + 0.02,
      },
    ];
    const periscopes = [
      { x: +0.60, y: -1.35 },
      { x: -0.90, y: -3.55 },
    ];
    const pins = {
      r: Math.min(0.11, Math.max(0.08, 0.9 / mmPerM)),
      h: Math.min(0.22, Math.max(0.14, 2.0 / mmPerM)),
      clearR: 0.20 / mmPerM,
      clearH: 0.30 / mmPerM,
      list: [
        { x: -1.72, y: -0.42 },
        { x: +1.76, y: -0.42 },
        { x: -1.72, y: -3.55 },
        { x: +1.76, y: -5.80 },
      ],
    };

    // Adjacent brick weighhouse room ("váha") on +X side (separate closed shell, 4 mm gap from concrete!)
    const annex = {
      x0: +2.084, x1: +4.86, y0: -5.26, y1: -1.92,
      wallT: 0.26, h: 2.85, roofH: 0.25,
      doorS: 1.35, doorW: 0.95, doorH: 2.00, // rear door
    };

    const crew = {
      count: 7,
      positions: [
        { role: 'střelec (pravá)', pose: 'gunner', x: +0.62, y: -2.10, facing: 0.52 },
        { role: 'nabíječ (pravá)', pose: 'loader', x: +0.20, y: -2.58, facing: 0.30 },
        { role: 'velitel', pose: 'commander', x: -0.58, y: -1.65, facing: Math.PI / 2 },
        { role: 'periskop', pose: 'periscope', x: -0.82, y: -2.85, facing: Math.PI / 2 },
        { role: 'střelec (levá)', pose: 'gunner', x: -0.10, y: -4.10, facing: -2.62 },
        { role: 'nabíječ (levá)', pose: 'loader', x: +0.20, y: -3.55, facing: -2.40 },
        { role: 'ventilace R244', pose: 'ventilator', x: +0.10, y: -4.95, facing: 0.0 },
      ],
    };

    return {
      id: 'lo-z1-24a',
      engine: 'lo37-atyp',
      atypType,
      name: 'LO vz. 37 — A-1/24a/Z1 (Sazená – Váha)',
      provedeni: 'Z',
      scaleDenom, mmPerM,
      opts: { mode, scaleDenom, provedeni: 'Z', atypType, details, equipment, lego: !!userOpts.lego },
      dimsM: {
        wEars: wBody + 2.78, wBody, wInt: 2.86, dTotal, dInt: 4.77,
        tFront, tSide, tRear, hFloor, hInt, hRoof, hKorpus, hTotal, rRoof,
        doorOuterW: 0.65, doorOuterH: 1.60, doorOuterSillZ: hFloor + 0.02,
      },
      dimsMm: {
        wEars: +((wBody + 2.78) * mmPerM).toFixed(1), wBody: +(wBody * mmPerM).toFixed(1),
        dTotal: +(dTotal * mmPerM).toFixed(1), hTotal: +(hTotal * mmPerM).toFixed(1),
      },
      coords: { halfW, yFrontOut: 0.00, yFrontIn: -tFront, yRearIn: -5.57, yRearOut: -6.07 },
      rawOuter, outerRadii, outerRing, roomPolyCCW,
      embrasures, doors, periscopes, pins, crew, interiorWalls, annex,
      warnings: [],
      doorsRecommended: false,
      variant: { id: 'Z1-24a', angleDeg: 150 },
    };
  }

  // =========================================================================
  // 4. Z2 — A-1/25a/Z2 (Sazená – Mlýn, draws/1_a-1_25a.png, built into mill)
  // =========================================================================
  const tFront = 0.78, tSide = 0.75, tRear = 0.45;
  const hFloor = 0.50, hInt = 2.00, hRoof = 1.00;
  const hKorpus = hFloor + hInt; // 2.50 m
  const hTotal = hKorpus + hRoof; // 3.50 m
  const rRoof = 0.22;
  const wBody = 4.52, dTotal = 4.40;
  const halfW = wBody / 2; // 2.26 m

  const rawOuter = ensureCCW([
    [-1.46, -3.55],
    [+1.50, -3.55],
    [+1.50, -4.40],
    [+2.26, -4.40],
    [+2.26, 0.00],
    [-2.26, 0.00],
    [-2.26, -0.78],
    [-1.46, -0.78],
  ]);
  const outerRadii = [0.12, 0.08, 0.08, 0.12, 0.16, 0.16, 0.10, 0.08];
  const outerRing = roundPolygonCorners(rawOuter, outerRadii, 3);
  const roomPolyCCW = ensureCCW([
    [-1.00, -3.10],
    [+1.50, -3.10],
    [+1.50, -0.78],
    [-1.00, -0.78],
  ]);

  const embrasures = [
    // Right-flank 60° embrasure built through mill corner wall
    {
      outXY: [+2.26, -1.65],
      inXY: [+1.50, -1.65],
      fireDir: [1, 0],
      z: hFloor + 1.30,
      wallT: tSide,
      outerW: 0.94, outerH: 0.62, innerW: 0.62, innerH: 0.42,
      steps: [
        { d: 0.00, w: 0.90, h: 0.58 },
        { d: 0.15, w: 0.72, h: 0.48 },
        { d: 0.30, w: 0.54, h: 0.38 },
        { d: 0.45, w: 0.38, h: 0.30 },
      ],
    },
  ];
  const doors = [
    {
      outXY: [-1.46, -2.15],
      inXY: [-1.00, -2.15],
      wallT: 0.46,
      w: 0.65,
      h: 1.60,
      sillZ: hFloor + 0.02,
    },
  ];
  const periscopes = [{ x: +0.60, y: -1.45 }];
  const pins = {
    r: Math.min(0.11, Math.max(0.08, 0.9 / mmPerM)),
    h: Math.min(0.22, Math.max(0.14, 2.0 / mmPerM)),
    clearR: 0.20 / mmPerM,
    clearH: 0.30 / mmPerM,
    list: [
      { x: -1.80, y: -0.39 },
      { x: +1.88, y: -0.39 },
      { x: +1.88, y: -3.55 },
      { x: -1.22, y: -3.32 },
    ],
  };
  const crew = {
    count: 3,
    positions: [
      { role: 'střelec LK vz. 26', pose: 'gunner', x: +0.54, y: -1.82, facing: 0 },
      { role: 'nabíječ / velitel', pose: 'loader', x: +0.34, y: -2.26, facing: 0.3 },
      { role: 'ventilace R244', pose: 'ventilator', x: -0.55, y: -1.25, facing: -Math.PI / 2 },
    ],
  };

  return {
    id: 'lo-z2-25a',
    engine: 'lo37-atyp',
    atypType: 'Z2-25a',
    name: 'LO vz. 37 — A-1/25a/Z2 (Sazená – Mlýn)',
    provedeni: 'Z',
    scaleDenom, mmPerM,
    opts: { mode, scaleDenom, provedeni: 'Z', atypType: 'Z2-25a', details, equipment, lego: !!userOpts.lego },
    dimsM: {
      wEars: wBody, wBody, wInt: 2.50, dTotal, dInt: 2.32,
      tFront, tSide, tRear, hFloor, hInt, hRoof, hKorpus, hTotal, rRoof,
      doorOuterW: 0.65, doorOuterH: 1.60, doorOuterSillZ: hFloor + 0.02,
    },
    dimsMm: {
      wEars: +(wBody * mmPerM).toFixed(1), wBody: +(wBody * mmPerM).toFixed(1),
      dTotal: +(dTotal * mmPerM).toFixed(1), hTotal: +(hTotal * mmPerM).toFixed(1),
    },
    coords: { halfW, yFrontOut: 0.00, yFrontIn: -tFront, yRearIn: -3.10, yRearOut: -4.40 },
    rawOuter, outerRadii, outerRing, roomPolyCCW,
    embrasures, doors, periscopes, pins, crew, interiorWalls: [], annex: null,
    warnings: [],
    doorsRecommended: false,
    variant: { id: 'Z2-25a', angleDeg: 60 },
  };
}

function addWeighhouseAnnex(concreteMb, metalMb, annex, isInterior, hKorpus) {
  if (!annex) return;
  const { x0, x1, y0, y1, wallT, h, roofH, doorS, doorW, doorH } = annex;
  const outer = ensureCCW([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
  const inner = ensureCW([[x0 + wallT, y0 + wallT], [x1 - wallT, y0 + wallT], [x1 - wallT, y1 - wallT], [x0 + wallT, y1 - wallT]]);
  const zTop = isInterior ? hKorpus : h + roofH;

  if (isInterior) {
    // Open-top weighhouse room in interior mode (matching korpus cut height)
    const opsOut = new Map(), opsIn = new Map();
    const sOut = findSegmentContaining(outer, x0 + doorS, y0, 0.25);
    const sIn = findSegmentContaining(inner, x0 + doorS, y0 + wallT, 0.25);
    if (sOut && sIn) {
      const opOut = { u0: sOut.u - (doorW / 2) / sOut.len, u1: sOut.u + (doorW / 2) / sOut.len, z0: 0.24, z1: Math.min(zTop - 0.15, doorH) };
      const opIn = { u0: sIn.u - (doorW / 2) / sIn.len, u1: sIn.u + (doorW / 2) / sIn.len, z0: 0.24, z1: Math.min(zTop - 0.15, doorH) };
      opsOut.set(sOut.idx, [opOut]);
      opsIn.set(sIn.idx, [opIn]);
      const rOut = openingRingOnSegment(sOut.a, sOut.b, opOut.u0, opOut.u1, opOut.z0, opOut.z1);
      const rInRaw = openingRingOnSegment(sIn.a, sIn.b, opIn.u0, opIn.u1, opIn.z0, opIn.z1);
      concreteMb.addSteppedTunnel([rOut, [rInRaw[1], rInRaw[0], rInRaw[3], rInRaw[2]]], false);
    }
    concreteMb.addHorizontalCap(outer, [], 0, false);
    concreteMb.addHorizontalCap(inner.slice().reverse().map(p => p), [], 0.22, true); // floor slab top
    for (let i = 0; i < 4; i++) {
      concreteMb.addVerticalWallWithOpenings(outer[i], outer[(i + 1) % 4], 0, zTop, opsOut.get(i));
      concreteMb.addVerticalWallWithOpenings(inner[i], inner[(i + 1) % 4], 0.22, zTop, opsIn.get(i));
    }
    concreteMb.addHorizontalCap(outer, [inner], zTop, true);
  } else {
    // Closed watertight exterior weighhouse annex
    const opsOut = new Map();
    const sOut = findSegmentContaining(outer, x0 + doorS, y0, 0.25);
    if (sOut) {
      const opOut = { u0: sOut.u - (doorW / 2) / sOut.len, u1: sOut.u + (doorW / 2) / sOut.len, z0: 0.04, z1: Math.min(h - 0.15, doorH) };
      opsOut.set(sOut.idx, [opOut]);
      const rOut = openingRingOnSegment(sOut.a, sOut.b, opOut.u0, opOut.u1, opOut.z0, opOut.z1);
      const dx = sOut.b[0] - sOut.a[0], dy = sOut.b[1] - sOut.a[1];
      const dirU = [dx / sOut.len, dy / sOut.len], normalIn = [-dy / sOut.len, dx / sOut.len];
      const cXY = [sOut.a[0] + sOut.u * dx, sOut.a[1] + sOut.u * dy];
      const rIn = centeredRectRing(cXY, dirU, normalIn, 0.22, doorW, (opOut.z0 + opOut.z1) / 2, opOut.z1 - opOut.z0);
      concreteMb.addSteppedTunnel([rOut, rIn], true);
    }
    concreteMb.addHorizontalCap(outer, [], 0, false);
    for (let i = 0; i < 4; i++) {
      concreteMb.addVerticalWallWithOpenings(outer[i], outer[(i + 1) % 4], 0, h, opsOut.get(i));
    }
    // Gentle gable/hip roof cap for weighhouse
    const ridgeIn = ensureCCW([
      [x0 + 0.45, y0 + 0.45],
      [x1 - 0.45, y0 + 0.45],
      [x1 - 0.45, y1 - 0.45],
      [x0 + 0.45, y1 - 0.45],
    ]);
    concreteMb.addLoft([{ z: h, pts: outer }, { z: h + roofH, pts: ridgeIn }], false, true);
  }
}

export function buildLO37AtypExtraModel(spec) {
  const { mmPerM, atypType } = spec;
  const { hFloor, hKorpus, hTotal, rRoof } = spec.dimsM;
  const { details, equipment } = spec.opts;
  const outer = ensureCCW(spec.outerRing);
  const parts = {};
  const stampLabel = spec.variant.id;
  const cuts = periscopeCutouts(spec.periscopes, mmPerM, details.periscopes);
  const sepEmbr = isSeparateEmbrasuresScaleAllowed(spec.scaleDenom) && Boolean(details.separateEmbrasures);
  const embrCollector = sepEmbr ? new EmbrasurePlateCollector(mmPerM) : null;

  if (spec.opts.mode === 'exterior') {
    const concrete = new MeshBuilder(1e-5);
    const metal = new MeshBuilder(1e-5);
    const zWallTop = hTotal - rRoof;
    const ops = new Map();
    const pushOp = (seg, op) => {
      if (!seg) return;
      if (!ops.has(seg.idx)) ops.set(seg.idx, []);
      ops.get(seg.idx).push(op);
    };

    for (const em of spec.embrasures) {
      const seg = findSegmentContaining(outer, em.outXY[0], em.outXY[1], 0.14);
      if (!seg) continue;
      const du = (em.outerW / 2) / seg.len;
      const op = { u0: seg.u - du, u1: seg.u + du, z0: em.z - em.outerH / 2, z1: em.z + em.outerH / 2 };
      pushOp(seg, op);
      const r0 = openingRingOnSegment(seg.a, seg.b, op.u0, op.u1, op.z0, op.z1);
      const dx = seg.b[0] - seg.a[0], dy = seg.b[1] - seg.a[1];
      const dirU = [dx / seg.len, dy / seg.len], normalIn = [-dy / seg.len, dx / seg.len];
      const cXY = [seg.a[0] + seg.u * dx, seg.a[1] + seg.u * dy];
      const fireIn = em.fireDir ? [-em.fireDir[0], -em.fireDir[1]] : normalIn;
      const fireU = [-fireIn[1], fireIn[0]];
      const cosObl = Math.max(0.6, fireIn[0] * normalIn[0] + fireIn[1] * normalIn[1]);
      const effDepth = em.wallT * 0.92;
      const effSteps = em.steps.map(st => ({ ...st, d: st.d * 0.92 }));
      const r1 = centeredRectRing(cXY, fireU, fireIn, effDepth * 0.85, em.outerW - 0.04, em.z, em.outerH - 0.02);
      concrete.addSteppedTunnel([r0, r1], true);
      if (details.embrasureSteps) {
        if (embrCollector) {
          embrCollector.addStepped(cXY, fireU, fireIn, em.z, effDepth, effSteps, (em.outerW - 0.04) * cosObl, em.outerH - 0.01, true);
        } else {
          addSteppedEmbrasureInsert(metal, cXY, fireU, fireIn, em.z, effDepth, effSteps, (em.outerW - 0.04) * cosObl, em.outerH - 0.01, true);
        }
      }
    }

    for (const d of spec.doors) {
      const seg = findSegmentContaining(outer, d.outXY[0], d.outXY[1], 0.14);
      if (!seg) continue;
      const du = (d.w / 2) / seg.len;
      const op = { u0: seg.u - du, u1: seg.u + du, z0: d.sillZ, z1: d.sillZ + d.h };
      pushOp(seg, op);
      const r0 = openingRingOnSegment(seg.a, seg.b, op.u0, op.u1, op.z0, op.z1);
      const dx = seg.b[0] - seg.a[0], dy = seg.b[1] - seg.a[1];
      const dirU = [dx / seg.len, dy / seg.len], normalIn = [-dy / seg.len, dx / seg.len];
      const cXY = [seg.a[0] + seg.u * dx, seg.a[1] + seg.u * dy];
      const r1 = centeredRectRing(cXY, dirU, normalIn, d.wallT * 0.78, d.w, (op.z0 + op.z1) / 2, d.h);
      concrete.addSteppedTunnel([r0, r1], true);
    }

    const grassRaw = spec.atypType === 'Z2-25a' ? ensureCCW([[-1.46, -3.55], [+2.26, -3.55], [+2.26, 0.00], [-1.46, 0.00]]) : spec.rawOuter;
    const grassRadii = spec.atypType === 'Z2-25a' ? [0.16, 0.16, 0.16, 0.16] : spec.outerRadii;
    const roofLegoPts = spec.opts.lego ? computeRoofLegoStuds(grassRaw, grassRadii, rRoof, 0.08, 3, mmPerM, cuts) : [];
    const roofLegoOpts = spec.opts.lego ? { lego: true, mmPerM, studPts: roofLegoPts } : null;
    addGenericBottomStamp(concrete, outer, stampLabel, mmPerM, { centerX: 0, centerY: -2.2, maxWidthM: 2.8, maxHeightM: 0.90 });
    for (let i = 0; i < outer.length; i++) {
      addWallWithMultiOpenings(concrete, outer[i], outer[(i + 1) % outer.length], 0, zWallTop, ops.get(i));
    }
    addRoundedRoofLoft(concrete, spec.rawOuter, spec.outerRadii, zWallTop, hTotal, rRoof, 7, 3, roofLegoOpts);
    if (spec.annex) addWeighhouseAnnex(concrete, metal, spec.annex, false, hKorpus);
    if (details.periscopes && spec.periscopes.length) addPeriscopesGeneric(metal, spec.periscopes, hTotal, details.grassMound, roofLegoOpts);

    const printable = mergeAll([concrete, metal]);
    const subs = [{ key: 'concrete', color: MATERIAL_COLORS.concrete, positionsMm: concrete.toPositionArray(mmPerM) }];
    if (metal.faces.length) subs.push({ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: metal.toPositionArray(mmPerM) });
    parts.exterior = { label: 'Exteriér (1 díl)', mesh: printable, qa: printable.verifyManifold(), submeshes: subs };

    if (details.grassMound) {
      const grass = new MeshBuilder(1e-5);
      addRoofGrassCap(grass, grassRaw, grassRadii, hTotal, rRoof, 0.08, 0.14, 3, cuts, roofLegoOpts);
      parts.grass = { label: 'Terénní zához (tráva)', mesh: grass, qa: grass.verifyManifold(), submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: grass.toPositionArray(mmPerM) }] };
    }
  } else {
    const korpC = new MeshBuilder(1e-5);
    const korpM = new MeshBuilder(1e-5);
    const holeRoom = ensureCW(spec.roomPolyCCW);
    const outerOps = new Map(), roomOps = new Map();
    const pushOp = (m, seg, op) => {
      if (!seg) return;
      if (!m.has(seg.idx)) m.set(seg.idx, []);
      m.get(seg.idx).push(op);
    };

    for (const em of spec.embrasures) {
      const sOut = findSegmentContaining(outer, em.outXY[0], em.outXY[1], 0.14);
      const sIn = findSegmentContaining(holeRoom, em.inXY[0], em.inXY[1], 0.14);
      if (!sOut || !sIn) continue;
      const opOut = { u0: sOut.u - (em.outerW / 2) / sOut.len, u1: sOut.u + (em.outerW / 2) / sOut.len, z0: em.z - em.outerH / 2, z1: em.z + em.outerH / 2 };
      const opIn = { u0: sIn.u - (em.innerW / 2) / sIn.len, u1: sIn.u + (em.innerW / 2) / sIn.len, z0: em.z - em.innerH / 2, z1: em.z + em.innerH / 2 };
      pushOp(outerOps, sOut, opOut);
      pushOp(roomOps, sIn, opIn);
      const rOut = openingRingOnSegment(sOut.a, sOut.b, opOut.u0, opOut.u1, opOut.z0, opOut.z1);
      const rInRaw = openingRingOnSegment(sIn.a, sIn.b, opIn.u0, opIn.u1, opIn.z0, opIn.z1);
      korpC.addSteppedTunnel([rOut, [rInRaw[1], rInRaw[0], rInRaw[3], rInRaw[2]]], false);
      if (details.embrasureSteps) {
        const dx = sOut.b[0] - sOut.a[0], dy = sOut.b[1] - sOut.a[1];
        const normalIn = [-dy / sOut.len, dx / sOut.len];
        const cXY = [sOut.a[0] + sOut.u * dx, sOut.a[1] + sOut.u * dy];
        const fireIn = em.fireDir ? [-em.fireDir[0], -em.fireDir[1]] : normalIn;
        const fireU = [-fireIn[1], fireIn[0]];
        const cosObl = Math.max(0.6, fireIn[0] * normalIn[0] + fireIn[1] * normalIn[1]);
        const effDepth = em.wallT * 0.92;
        const effSteps = em.steps.map(st => ({ ...st, d: st.d * 0.92 }));
        if (embrCollector) {
          embrCollector.addStepped(cXY, fireU, fireIn, em.z, effDepth, effSteps, (em.outerW - 0.04) * cosObl, em.outerH - 0.01, false);
        } else {
          addSteppedEmbrasureInsert(korpM, cXY, fireU, fireIn, em.z, effDepth, effSteps, (em.outerW - 0.04) * cosObl, em.outerH - 0.01, false);
        }
      }
    }

    for (const d of spec.doors) {
      const dOut = findSegmentContaining(outer, d.outXY[0], d.outXY[1], 0.14);
      const dIn = findSegmentContaining(holeRoom, d.inXY[0], d.inXY[1], 0.14);
      if (!dOut || !dIn) continue;
      const opOut = { u0: dOut.u - (d.w / 2) / dOut.len, u1: dOut.u + (d.w / 2) / dOut.len, z0: d.sillZ, z1: d.sillZ + d.h };
      const opIn = { u0: dIn.u - (d.w / 2) / dIn.len, u1: dIn.u + (d.w / 2) / dIn.len, z0: d.sillZ, z1: d.sillZ + d.h };
      pushOp(outerOps, dOut, opOut);
      pushOp(roomOps, dIn, opIn);
      const rOut = openingRingOnSegment(dOut.a, dOut.b, opOut.u0, opOut.u1, opOut.z0, opOut.z1);
      const rInRaw = openingRingOnSegment(dIn.a, dIn.b, opIn.u0, opIn.u1, opIn.z0, opIn.z1);
      korpC.addSteppedTunnel([rOut, [rInRaw[1], rInRaw[0], rInRaw[3], rInRaw[2]]], false);
    }

    addGenericBottomStamp(korpC, outer, stampLabel, mmPerM, { centerX: 0, centerY: -2.2, maxWidthM: 2.8, maxHeightM: 0.90 });
    addLegoFloorTop(korpC, ensureCCW(spec.roomPolyCCW), [], hFloor, spec.opts.lego, mmPerM);
    const rimLegoPts = addKorpusTopRimWithJoints(korpC, outer, [holeRoom], hKorpus, spec.dimsM.hRoof, spec);
    for (let i = 0; i < outer.length; i++) {
      addWallWithMultiOpenings(korpC, outer[i], outer[(i + 1) % outer.length], 0, hKorpus, outerOps.get(i));
    }
    for (let i = 0; i < holeRoom.length; i++) {
      addWallWithMultiOpenings(korpC, holeRoom[i], holeRoom[(i + 1) % holeRoom.length], hFloor, hKorpus, roomOps.get(i));
    }
    for (const w of spec.interiorWalls || []) {
      addInteriorWallWithDoors(korpC, korpM, w, hFloor, hKorpus - 0.004, mmPerM);
    }
    if (spec.annex) addWeighhouseAnnex(korpC, korpM, spec.annex, true, hKorpus);

    const eqMetal = new MeshBuilder(1e-5), eqWood = new MeshBuilder(1e-5), eqCrew = new MeshBuilder(1e-5);
    if (equipment.tables) {
      if (atypType === 'H-bs2') {
        // Parked 3,7cm KPÚV antitank gun inside left garage facing rear exit (-Y)
        addCannonL1(eqMetal, eqWood, [-2.35, -3.55], [0, -1], hFloor, hFloor + 0.65);
      } else {
        for (const em of spec.embrasures) {
          if (em.isMainGun) addCannonL1(eqMetal, eqWood, em.inXY, em.fireDir, hFloor, em.z);
          else addGunTableAndMG(eqMetal, eqWood, em.inXY, em.fireDir, hFloor, mmPerM, false, em.z);
        }
      }
    }
    if (equipment.crates) {
      if (atypType === 'H-bs2') {
        eqWood.addBox(+2.15, -1.60, hFloor - 0.005, +2.85, -0.95, hFloor + 0.62); // ammo crates in north Md3
      } else {
        eqWood.addBox(-0.40, -2.80, hFloor - 0.005, +0.10, -2.40, hFloor + 0.36);
      }
    }
    if (equipment.crew) {
      for (const p of spec.crew.positions) addSoldier1938(eqCrew, p.x, p.y, p.facing, hFloor, p.pose);
    }

    const grassRaw = spec.atypType === 'Z2-25a' ? ensureCCW([[-1.46, -3.55], [+2.26, -3.55], [+2.26, 0.00], [-1.46, 0.00]]) : spec.rawOuter;
    const grassRadii = spec.atypType === 'Z2-25a' ? [0.16, 0.16, 0.16, 0.16] : spec.outerRadii;
    const roofLegoPts = spec.opts.lego ? computeRoofLegoStuds(grassRaw, grassRadii, rRoof, 0.08, 3, mmPerM, cuts) : [];
    const roofLegoOpts = spec.opts.lego ? { lego: true, mmPerM, studPts: roofLegoPts } : null;
    const roofC = new MeshBuilder(1e-5);
    const roofM = new MeshBuilder(1e-5);
    const zFil = hTotal - rRoof;
    for (let i = 0; i < outer.length; i++) roofC.addVerticalWall(outer[i], outer[(i + 1) % outer.length], hKorpus, zFil);
    addRoundedRoofLoft(roofC, spec.rawOuter, spec.outerRadii, zFil, hTotal, rRoof, 7, 3, roofLegoOpts);
    addRoofBottomWithJoints(roofC, outer, hKorpus, spec.dimsM.hRoof, spec, rimLegoPts, spec.pins);
    if (details.periscopes && spec.periscopes.length) addPeriscopesGeneric(roofM, spec.periscopes, hTotal, details.grassMound, roofLegoOpts);

    let roofGrass = null;
    if (details.grassMound) {
      roofGrass = new MeshBuilder(1e-5);
      addRoofGrassCap(roofGrass, grassRaw, grassRadii, hTotal, rRoof, 0.08, 0.14, 3, cuts, roofLegoOpts);
    }

    const periRes = spec.opts.lego ? null : buildInteriorPeriscopesForBunker(spec, {
      roomCentroidXY: [0, -2.0],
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
  }

  if (embrCollector && !embrCollector.isEmpty()) {
    const embMesh = embrCollector.buildPlate();
    parts.embrasures = {
      label: 'Samostatné střílny (tisk zvlášť)',
      mesh: embMesh, qa: embMesh.verifyManifold(),
      submeshes: [{ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: embMesh.toPositionArray(mmPerM) }],
    };
  }
  return { spec, parts };
}

export function renderLO37AtypExtraPlanSVG(spec) {
  const W = 780, H = 500, s = 46, cx = W / 2 - 20, cyFront = 115;
  const map = (x, y) => [cx + x * s, cyFront - y * s];
  const { wBody, dTotal, tFront, tRear } = spec.dimsM;
  const { yRearOut } = spec.coords;
  const el = [
    `<rect width="${W}" height="${H}" fill="#12161c"/>`,
    `<rect width="${W}" height="${H}" fill="url(#grid-plan)"/>`,
    `<text x="18" y="24" fill="#e8e6e3" font-size="13" font-weight="600" font-family="Inter, sans-serif">PŮDORYS — ${spec.name}</text>`,
    `<text x="18" y="40" fill="#8f9aa8" font-size="10" font-family="JetBrains Mono, monospace">Měřítko 1:${spec.scaleDenom} · Rozměry ${fmtM(wBody)} × ${fmtM(dTotal)} m · Výška ${fmtM(spec.dimsM.hTotal)} m</text>`,
    `<path d="${ptsToPath(spec.outerRing, map)} ${ptsToPath(spec.roomPolyCCW, map)}" fill="url(#hatch-plan)" fill-rule="evenodd" stroke="#d9a441" stroke-width="1.8"/>`,
    `<path d="${ptsToPath(spec.roomPolyCCW, map)}" fill="#171c24" fill-opacity="0.78" stroke="#8a95a5" stroke-width="1.1"/>`,
  ];
  for (const w of spec.interiorWalls || []) {
    const dx = w.x1 - w.x0, dy = w.y1 - w.y0, len = Math.hypot(dx, dy) || 1;
    const nx = (-dy / len) * (w.t / 2), ny = (dx / len) * (w.t / 2);
    const pts = [[w.x0 - nx, w.y0 - ny], [w.x1 - nx, w.y1 - ny], [w.x1 + nx, w.y1 + ny], [w.x0 + nx, w.y0 + ny]];
    el.push(`<path d="${ptsToPath(pts, map)}" fill="url(#hatch-plan)" stroke="#d9a441" stroke-width="1.2"/>`);
  }
  if (spec.annex) {
    const a = spec.annex;
    const [ax0, ay0] = map(a.x0, a.y1), [ax1, ay1] = map(a.x1, a.y0);
    el.push(`<rect x="${ax0.toFixed(1)}" y="${ay0.toFixed(1)}" width="${(ax1 - ax0).toFixed(1)}" height="${(ay1 - ay0).toFixed(1)}" fill="rgba(165,112,72,0.18)" stroke="#c9964c" stroke-width="1.5"/>`);
  }
  for (const em of spec.embrasures) {
    const [tx, ty] = map(em.outXY[0], em.outXY[1]);
    const cL = 1.45 * s, ang = Math.atan2(em.fireDir[1], em.fireDir[0]);
    const half = (em.isMainGun ? 25 : 30) * Math.PI / 180;
    const x1 = tx + cL * Math.cos(ang - half), y1 = ty - cL * Math.sin(ang - half);
    const x2 = tx + cL * Math.cos(ang + half), y2 = ty - cL * Math.sin(ang + half);
    el.push(`<path d="M ${tx.toFixed(1)},${ty.toFixed(1)} L ${x1.toFixed(1)},${y1.toFixed(1)} A ${cL.toFixed(1)},${cL.toFixed(1)} 0 0,0 ${x2.toFixed(1)},${y2.toFixed(1)} Z" fill="rgba(107,154,196,0.10)" stroke="#6b9ac4" stroke-width="1.0" stroke-dasharray="4,3"/>`);
  }
  for (const p of spec.periscopes) {
    const [px, py] = map(p.x, p.y);
    el.push(`<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="4.5" fill="none" stroke="#d9a441" stroke-width="1.2"/>`);
  }
  const [bL, yTop] = map(-spec.coords.halfW, 0), [bR, yBot] = map(+spec.coords.halfW, yRearOut);
  el.push(dimLineH(bL, bR, yBot + 28, `šířka ${fmtDual(wBody, spec)}`, yBot));
  el.push(dimLineV(bR + 28, yTop, yBot, fmtDual(dTotal, spec), bR, '#d9a441'));
  el.push(`<text x="18" y="${H - 14}" fill="#8f9aa8" font-size="9.5" font-family="Inter, sans-serif">Čelo ${fmtM(tFront)} m · Týl ${fmtM(tRear)} m · Světlá výška ${fmtM(spec.dimsM.hInt)} m · Strop ${fmtM(spec.dimsM.hRoof)} m</text>`);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Půdorys ${spec.name}">${svgDefs('plan')}${el.join('\n')}</svg>`;
}

export function renderLO37AtypExtraSection1SVG(spec) {
  const W = 760, H = 390, s = 54, cx = W / 2 - 20, yGround = 304;
  const map = (x, z) => [cx + x * s, yGround - z * s];
  const { wBody, wInt, hFloor, hKorpus, hTotal, rRoof } = spec.dimsM;
  const poly = [[-wBody / 2, 0], [-wBody / 2, hTotal - rRoof], [-wBody / 2 + rRoof, hTotal], [wBody / 2 - rRoof, hTotal], [wBody / 2, hTotal - rRoof], [wBody / 2, 0]];
  const [iL, yCeil] = map(-wInt / 2, hKorpus), [iR, yFl] = map(+wInt / 2, hFloor);
  const [bL, yTop] = map(-wBody / 2, hTotal), [bR] = map(+wBody / 2, 0);
  const el = [
    `<rect width="${W}" height="${H}" fill="#12161c"/>`,
    `<rect width="${W}" height="${H}" fill="url(#grid-sec1)"/>`,
    `<text x="18" y="24" fill="#e8e6e3" font-size="13" font-weight="600" font-family="Inter, sans-serif">PODÉLNÝ ŘEZ I–I' — ${spec.name}</text>`,
    `<line x1="20" y1="${yGround}" x2="${W - 20}" y2="${yGround}" stroke="#4e5968" stroke-width="1" stroke-dasharray="6,3"/>`,
    `<path d="${ptsToPath(poly, map)}" fill="url(#hatch-sec1)" stroke="#d9a441" stroke-width="1.8"/>`,
    `<rect x="${iL.toFixed(1)}" y="${yCeil.toFixed(1)}" width="${(iR - iL).toFixed(1)}" height="${(yFl - yCeil).toFixed(1)}" fill="#141920" stroke="#8a95a5" stroke-width="1.1"/>`,
    dimLineV(bR + 28, yTop, yGround, fmtDual(hTotal, spec), bR, '#d9a441'),
    dimLineH(bL, bR, yGround + 28, `šířka ${fmtDual(wBody, spec)}`, yGround),
  ];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Řez I-I' ${spec.name}">${svgDefs('sec1')}${el.join('\n')}</svg>`;
}

export function renderLO37AtypExtraSection2SVG(spec) {
  const W = 760, H = 390, s = 54, xFront = 180, yGround = 304;
  const map = (yModel, z) => [xFront + (-yModel) * s, yGround - z * s];
  const { dTotal, hFloor, hKorpus, hTotal, rRoof } = spec.dimsM;
  const { yFrontIn, yRearIn, yRearOut } = spec.coords;
  const poly = [[0, 0], [0, hTotal - rRoof], [-rRoof, hTotal], [yRearOut + rRoof, hTotal], [yRearOut, hTotal - rRoof], [yRearOut, 0]];
  const [xFIn, yCeil] = map(yFrontIn, hKorpus), [xRIn, yFl] = map(yRearIn, hFloor), [xRear, yTop] = map(yRearOut, hTotal);
  const el = [
    `<rect width="${W}" height="${H}" fill="#12161c"/>`,
    `<rect width="${W}" height="${H}" fill="url(#grid-sec2)"/>`,
    `<text x="18" y="24" fill="#e8e6e3" font-size="13" font-weight="600" font-family="Inter, sans-serif">PŘÍČNÝ ŘEZ II–II' — ${spec.name}</text>`,
    `<line x1="20" y1="${yGround}" x2="${W - 20}" y2="${yGround}" stroke="#4e5968" stroke-width="1" stroke-dasharray="6,3"/>`,
    `<path d="${ptsToPath(poly, map)}" fill="url(#hatch-sec2)" stroke="#d9a441" stroke-width="1.8"/>`,
    `<rect x="${xFIn.toFixed(1)}" y="${yCeil.toFixed(1)}" width="${(xRIn - xFIn).toFixed(1)}" height="${(yFl - yCeil).toFixed(1)}" fill="#141920" stroke="#8a95a5" stroke-width="1.1"/>`,
    dimLineH(xFront, xRear, yGround + 28, `hloubka ${fmtDual(dTotal, spec)}`, yGround),
    dimLineV(xRear + 28, yTop, yGround, fmtDual(hTotal, spec), xRear, '#d9a441'),
  ];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Řez II-II' ${spec.name}">${svgDefs('sec2')}${el.join('\n')}</svg>`;
}
