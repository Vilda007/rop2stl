// to-konkretni.js — Parametric SSOT + Watertight 3D Builder + CAD SVG Blueprints for
// CONCRETE HISTORICAL TO OBJECTS verified directly against archival plans in docs/plany/ & docs/zdroje/:
//   1. ts-20   — T-S 20 „Pláň“ (Zbečník · II. st. · šípové čelo + čelní výběžek Zp + 2 uši Zk/Zlk)
//   2. ts-73   — T-S 73 „Polom“ (Stachelberg · IV. st. · 4-lalokový tvrzový srub: Zlk + K2k + Zp + Zlk)
//   3. ts-72   — T-S 72 „Chlum“ (Stachelberg · IV. st. · tvrzový srub s otočnou kulometnou věží OR + Zp + Zlk)
//   4. ts-76a  — T-S 76a (kóta 673 Baba · III. st. · dvoustupňová dělostřelecká pozorovatelna Zp + Zlk)
//   5. ts-80   — T-S 80 (Stachelberg · IV. st. · minometná kopule G/JA 2× 120 mm B-12 + Zlk)
//   6. mjs-13a — MJ-S 13a „Hrádek“ (Šatov · III. st. · izolovaný děl. srub: 3× Y 10cm pilovitě + L1 + 2× Zlk)
//   7. stm-s33 — StM-S 33 „Lesík“ (Staré Město · arab 2 · jednopatrový 490 m³: 2× M + 1× Zlk)

import { MeshBuilder, ensureCCW, ensureCW, addLegoFloorTop, LEGO_PLATE_MIN_H } from '../geometry/polygon-ops.js?v=202612111800';
import {
  MATERIAL_COLORS, mergeAll, findSegmentContaining, openingRingOnSegment, centeredRectRing,
  roundPolygonCorners, addSteppedEmbrasureInsert, addRoundedRoofLoft,
  addRoofGrassCap, computeRoofLegoStuds, addKorpusTopRimWithJoints, addRoofBottomWithJoints,
  addSoldier1938, addGenericBottomStamp,
  fmtM, fmtDual, ptsToPath, svgDefs, dimLineH, dimLineV,
} from '../mesh/lo-shared.js?v=202612111800';
import {
  addArmoredBellOrCupola, addWallWithMultiOpenings, addCannonL1, addTwinMG,
  addKrakorecOverhang, addDiamondDitch,
} from './to-srub.js?v=202612111830';
import { addHowitzer10cm, addFrontKrakorecY } from './to-tvrz.js?v=202612111830';

export const TO_KONKRETNI_SWITCHERS = [
  {
    key: 'toObject',
    label: 'Konkrétní historický objekt TO',
    options: [
      { value: 'ts-20',   label: 'T-S 20 „Pláň“ (II · 3 zvony)' },
      { value: 'ts-73',   label: 'T-S 73 „Polom“ (IV · 4 prvky)' },
      { value: 'ts-72',   label: 'T-S 72 „Chlum“ (IV · věž OR)' },
      { value: 'ts-76a',  label: 'T-S 76a Pozorovatelna (III)' },
      { value: 'ts-80',   label: 'T-S 80 Minometná G/JA (IV)' },
      { value: 'mjs-13a', label: 'MJ-S 13a „Hrádek“ (III · 3× Y + L1)' },
      { value: 'stm-s33', label: 'StM-S 33 „Lesík“ (arab 2 · 1 patro)' },
    ],
  },
  {
    key: 'turretPos',
    label: 'Poloha kulometné věže OR',
    conditional: true,
    showWhen: (st) => st.toObject === 'ts-72',
    options: [
      { value: 'vysunuta', label: 'Vysunutá (palebná poloha)' },
      { value: 'zasunuta', label: 'Zasunutá (krytá v předpancíři)' },
    ],
  },
];

// ============================================================================
// SPECIALIZED ARMORED ELEMENTS (OR MG Turret & G/JA Twin 120mm Mortar Cupola)
// ============================================================================

/** Watertight rotating/retractable heavy MG turret OR (360° · T-S 72 „Chlum“). */
function addMGTurretOR(metalMb, concreteMb, cx, cy, zRoof, isRaised) {
  const segs = 28;
  // Sloped concrete collar + steel glacis ring (předpancíř Ø 4,8 m)
  concreteMb.addFrustum(cx, cy, 2.55, 2.05, zRoof - 0.14, zRoof + 0.30, segs);
  metalMb.addFrustum(cx, cy, 2.02, 1.72, zRoof + 0.18, zRoof + 0.52, segs);

  const rTurret = 1.48;
  const lift = isRaised ? 0.68 : 0.00;
  const zCylBot = zRoof + 0.35;
  const zCylTop = zRoof + 0.56 + lift;
  const domeH = 0.52;

  const prof = [[rTurret, zCylBot], [rTurret, zCylTop]];
  for (let s = 1; s < 6; s++) {
    const phi = (Math.PI / 2) * (s / 6);
    prof.push([rTurret * Math.cos(phi), zCylTop + domeH * Math.sin(phi)]);
  }
  const rings = prof.map(([rad, z]) => {
    const ring = [];
    for (let k = 0; k < segs; k++) {
      const a = (2 * Math.PI * k) / segs;
      ring.push(metalMb.addVertex(cx + rad * Math.cos(a), cy + rad * Math.sin(a), z));
    }
    return ring;
  });
  const botC = metalMb.addVertex(cx, cy, zCylBot);
  for (let k = 0; k < segs; k++) metalMb.addTri(botC, rings[0][(k + 1) % segs], rings[0][k]);
  for (let j = 0; j < rings.length - 1; j++) {
    const ra = rings[j], rb = rings[j + 1];
    for (let k = 0; k < segs; k++) metalMb.addQuadIdx(ra[k], ra[(k + 1) % segs], rb[(k + 1) % segs], rb[k]);
  }
  const topP = metalMb.addVertex(cx, cy, zCylTop + domeH);
  const rT = rings[rings.length - 1];
  for (let k = 0; k < segs; k++) metalMb.addTri(rT[k], rT[(k + 1) % segs], topP);

  if (isRaised) {
    const zGun = zCylBot + 0.48;
    metalMb.addBox(cx - 0.52, cy + rTurret - 0.22, zGun - 0.18, cx + 0.52, cy + rTurret + 0.18, zGun + 0.18);
    for (const sx of [-0.14, +0.14]) {
      metalMb.addBox(cx + sx - 0.045, cy + rTurret + 0.05, zGun - 0.045, cx + sx + 0.045, cy + rTurret + 0.88, zGun + 0.045);
    }
  }
}

/** Watertight twin 120 mm B-12 mortar cupola G/JA (470 mm steel glacis + rotating crown · T-S 80). */
function addMortarCupolaGJA(metalMb, concreteMb, cx, cy, zRoof) {
  const segs = 32;
  // Sloped concrete collar + massive 154.5t cast-steel glacis (předpancíř)
  concreteMb.addFrustum(cx, cy, 3.45, 2.75, zRoof - 0.14, zRoof + 0.34, segs);
  metalMb.addFrustum(cx, cy, 2.72, 2.24, zRoof + 0.22, zRoof + 0.64, segs);

  // Low ellipsoidal rotating mortar cupola dome (vrchlík)
  const rDome = 2.12;
  const zBase = zRoof + 0.52;
  const domeH = 0.82;
  const prof = [[rDome, zBase], [rDome, zBase + 0.18]];
  for (let s = 1; s < 7; s++) {
    const phi = (Math.PI / 2) * (s / 7);
    prof.push([rDome * Math.cos(phi), zBase + 0.18 + domeH * Math.sin(phi)]);
  }
  const rings = prof.map(([rad, z]) => {
    const ring = [];
    for (let k = 0; k < segs; k++) {
      const a = (2 * Math.PI * k) / segs;
      ring.push(metalMb.addVertex(cx + rad * Math.cos(a), cy + rad * Math.sin(a), z));
    }
    return ring;
  });
  const botC = metalMb.addVertex(cx, cy, zBase);
  for (let k = 0; k < segs; k++) metalMb.addTri(botC, rings[0][(k + 1) % segs], rings[0][k]);
  for (let j = 0; j < rings.length - 1; j++) {
    const ra = rings[j], rb = rings[j + 1];
    for (let k = 0; k < segs; k++) metalMb.addQuadIdx(ra[k], ra[(k + 1) % segs], rb[(k + 1) % segs], rb[k]);
  }
  const topP = metalMb.addVertex(cx, cy, zBase + 0.18 + domeH);
  const rT = rings[rings.length - 1];
  for (let k = 0; k < segs; k++) metalMb.addTri(rT[k], rT[(k + 1) % segs], topP);

  // Armored recessed mortar firing hatch + twin 120 mm B-12 smoothbore muzzle stubs (angled 70°!)
  metalMb.addBox(cx - 0.58, cy + 0.15, zBase + 0.55, cx + 0.58, cy + 0.92, zBase + 1.04);
  for (const sx of [-0.24, +0.24]) {
    metalMb.addLimb([cx + sx, cy + 0.42, zBase + 0.72], [cx + sx, cy + 0.72, zBase + 1.38], 0.10, 0.10, 12);
  }
}

// Helper for standard stepped embrasures
function makeEmbr(id, kind, outXY, inXY, fireDir, z, wallT) {
  if (kind === 'Y') {
    return {
      id, kind, outXY, inXY, fireDir, z, wallT,
      concreteOuterW: 1.72, concreteOuterH: 1.18, innerW: 1.30, innerH: 0.90,
      steps: [
        { d: 0.00, w: 1.62, h: 1.08 },
        { d: 0.25, w: 1.24, h: 0.84 },
        { d: 0.52, w: 0.88, h: 0.62 },
        { d: 0.78, w: 0.56, h: 0.44 },
      ],
    };
  }
  if (kind === 'L1') {
    return {
      id, kind, outXY, inXY, fireDir, z, wallT,
      concreteOuterW: 1.48, concreteOuterH: 1.04, innerW: 1.08, innerH: 0.78,
      steps: [
        { d: 0.00, w: 1.38, h: 0.94 },
        { d: 0.28, w: 1.04, h: 0.72 },
        { d: 0.58, w: 0.72, h: 0.52 },
        { d: 0.86, w: 0.44, h: 0.34 },
      ],
    };
  }
  if (kind === 'TK') {
    return {
      id, kind, outXY, inXY, fireDir, z, wallT,
      concreteOuterW: 1.18, concreteOuterH: 0.84, innerW: 0.86, innerH: 0.64,
      steps: [
        { d: 0.00, w: 1.10, h: 0.76 },
        { d: 0.30, w: 0.82, h: 0.58 },
        { d: 0.62, w: 0.56, h: 0.40 },
        { d: 0.90, w: 0.34, h: 0.26 },
      ],
    };
  }
  return {
    id, kind: 'LK', outXY, inXY, fireDir, z, wallT,
    concreteOuterW: 0.86, concreteOuterH: 0.64, innerW: 0.60, innerH: 0.46,
    steps: [
      { d: 0.00, w: 0.78, h: 0.56 },
      { d: 0.32, w: 0.54, h: 0.38 },
      { d: 0.65, w: 0.34, h: 0.24 },
      { d: 0.90, w: 0.20, h: 0.16 },
    ],
  };
}

// ============================================================================
// SSOT SPEC COMPUTATION FOR ALL 7 CONCRETE HISTORICAL TO OBJECTS
// ============================================================================
export function computeTOKonkretniSpec(rawOpts = {}) {
  const validIds = ['ts-20', 'ts-73', 'ts-72', 'ts-76a', 'ts-80', 'mjs-13a', 'stm-s33'];
  const toObject = validIds.includes(rawOpts.toObject) ? rawOpts.toObject : 'ts-20';
  const turretPos = rawOpts.turretPos === 'zasunuta' ? 'zasunuta' : 'vysunuta';
  const isRaised = turretPos === 'vysunuta';
  const mode = rawOpts.mode === 'interior' ? 'interior' : 'exterior';
  const scaleDenom = Math.max(5, Number(rawOpts.scaleDenom) || 160);
  const mmPerM = 1000 / scaleDenom;

  const details = {
    embrasureSteps: true,
    periscopes: true,
    roofCurb: true,
    roofPins: true,
    grassMound: false,
    earthMound: false,
    ...(rawOpts.details || {}),
  };
  const equipment = rawOpts.lego
    ? {}
    : {
        tables: true,
        ventilator: true,
        lining: false,
        crates: true,
        crew: true,
        ...(rawOpts.equipment || {}),
      };

  let cfg;

  if (toObject === 'ts-20') {
    // T-S 20 „Pláň“ — docs/plany/t-s-20/horni-patro.png (odolnost II, 27.6 × 12.6 m, 3 zvony: Zk + Zp + Zlk)
    const hFloor = 0.50, hInt = 2.40, hKorpus = 2.90, hRoof = 2.00, hTotal = 4.90, rRoof = 0.36;
    const rawOuter = ensureCCW([
      [-13.8, -3.2], [-13.8, -6.8], [-9.6, -6.8], [-9.6, -11.4],
      [-7.8, -12.6], [+7.8, -12.6], [+9.6, -11.4], [+9.6, -6.8],
      [+13.8, -6.8], [+13.8, -3.2], [+2.6, -1.0], [+2.2, 0.0],
      [-2.2, 0.0], [-2.6, -1.0],
    ]);
    const cornerRadii = [1.5, 1.5, 0.25, 0.35, 0.45, 0.45, 0.35, 0.25, 1.5, 1.5, 0.4, 1.2, 1.2, 0.4];
    const roomPolyCCW = ensureCCW([
      [-8.4, -4.6], [-8.4, -11.4], [+8.4, -11.4], [+8.4, -4.6],
    ]);
    const embrasures = [
      makeEmbr('L1-L', 'L1', [-9.6, -8.2], [-8.4, -8.2], [-1, 0], hFloor + 1.28, 1.20),
      makeEmbr('TK-L', 'TK', [-9.6, -10.1], [-8.4, -10.1], [-1, 0], hFloor + 1.28, 1.20),
      makeEmbr('L1-R', 'L1', [+9.6, -8.2], [+8.4, -8.2], [+1, 0], hFloor + 1.28, 1.20),
      makeEmbr('TK-R', 'TK', [+9.6, -10.1], [+8.4, -10.1], [+1, 0], hFloor + 1.28, 1.20),
      makeEmbr('LK-L', 'LK', [-4.2, -12.6], [-4.2, -11.4], [0, -1], hFloor + 1.28, 1.20),
      makeEmbr('LK-R', 'LK', [+4.2, -12.6], [+4.2, -11.4], [0, -1], hFloor + 1.28, 1.20),
    ];
    cfg = {
      id: 'to-ts-20', code: 'T-S 20', shortStamp: 'T-S 20 Plan II',
      name: 'TO — T-S 20 „Pláň“ (Zbečník · odolnost II)',
      odolnost: 'II', tFront: 2.25, tSide: 1.20, tRear: 1.20,
      hFloor, hInt, hKorpus, hRoof, hTotal, rRoof,
      rawOuter, cornerRadii, roomPolyCCW, embrasures,
      door: { outXY: [0, -12.6], inXY: [0, -11.4], w: 1.00, h: 1.90, sillZ: hFloor + 0.06, dir: [0, -1] },
      bells: [
        { kind: 'Zk (AJ/N)', isCupola: false, x: -10.9, y: -5.0, rOuter: 1.05, hExposed: 1.02 },
        { kind: 'Zp (pozor.)', isCupola: false, x: 0.0, y: -2.4, rOuter: 1.06, hExposed: 1.04 },
        { kind: 'Zlk (AJ/N)', isCupola: false, x: +10.9, y: -5.0, rOuter: 1.05, hExposed: 1.02 },
      ],
      vents: [{ x: -3.0, y: -10.2 }, { x: +3.0, y: -10.2 }],
      overhangsX: [
        { xWall: -9.6, side: -1, y1: -11.2, y2: -7.0, proj: 1.25 },
        { xWall: +9.6, side: +1, y1: -11.2, y2: -7.0, proj: 1.25 },
      ],
      ditchesX: [
        { xWall: -9.6, side: -1, y1: -11.3, y2: -6.9, w: 1.55 },
        { xWall: +9.6, side: +1, y1: -11.3, y2: -6.9, w: 1.55 },
      ],
      partitions: [
        [-4.2, -9.8, -3.8, -4.6], [+3.8, -9.8, +4.2, -4.6], // boční kasematy S
        [-1.3, -9.4, +1.3, -9.0], // zadní přepážka u schodiště & SAS
      ],
      pinsList: [{ x: -7.2, y: -3.2 }, { x: +7.2, y: -3.2 }, { x: -6.4, y: -11.9 }, { x: +6.4, y: -11.9 }],
      crew: [
        { x: -6.6, y: -8.2, facing: Math.PI, pose: 'gunner' },
        { x: +6.6, y: -8.2, facing: 0, pose: 'gunner' },
        { x: 0.0, y: -6.8, facing: Math.PI / 2, pose: 'commander' },
      ],
      stampCenter: [0, -7.2], stampBox: [11.0, 2.4],
    };
  } else if (toObject === 'ts-73') {
    // T-S 73 „Polom“ — docs/zdroje/stachelberg/imgy/t-s-73-pudorys.jpg (odolnost IV, 31.0 × 15.4 m, 4 pancéřové prvky!)
    const hFloor = 0.50, hInt = 2.40, hKorpus = 2.90, hRoof = 3.50, hTotal = 6.40, rRoof = 0.42;
    const rawOuter = ensureCCW([
      [-15.5, -1.8], [-15.5, -6.6], [-10.4, -6.6], [-10.4, -12.2],
      [+2.2, -12.6], [+4.2, -13.6], [+11.0, -15.4], [+15.5, -14.2],
      [+15.5, -9.4], [+11.4, -7.2], [+11.0, -1.2], [+3.8, 0.0],
      [-0.8, -1.2], [-6.8, -0.8],
    ]);
    const cornerRadii = [2.2, 2.0, 0.25, 0.45, 0.4, 0.35, 1.2, 2.2, 2.0, 0.5, 2.2, 2.2, 0.6, 1.8];
    const roomPolyCCW = ensureCCW([
      [-9.0, -4.8], [-9.0, -11.2], [+9.4, -11.4], [+9.4, -5.2],
    ]);
    const embrasures = [
      makeEmbr('L1-L', 'L1', [-10.4, -9.2], [-9.0, -9.2], [-1, 0], hFloor + 1.32, 1.40),
      makeEmbr('LK-L', 'LK', [-10.4, -11.0], [-9.0, -11.0], [-1, 0], hFloor + 1.32, 1.40),
      makeEmbr('L1-R', 'L1', [-2.2, -12.43], [-2.2, -11.28], [0, -1], hFloor + 1.32, 1.25),
    ];
    cfg = {
      id: 'to-ts-73', code: 'T-S 73', shortStamp: 'T-S 73 Polom IV',
      name: 'TO — T-S 73 „Polom“ (Tvrz Stachelberg · odolnost IV)',
      odolnost: 'IV', tFront: 3.50, tSide: 1.40, tRear: 1.40,
      hFloor, hInt, hKorpus, hRoof, hTotal, rRoof,
      rawOuter, cornerRadii, roomPolyCCW, embrasures,
      door: null, // Tvrzový srub — přístup výtahovou šachtou Vý z podzemí tvrze!
      bells: [
        { kind: 'Zlk (vlevo)', isCupola: false, x: -12.4, y: -4.2, rOuter: 1.08, hExposed: 1.04 },
        { kind: 'K2k (kopule TK)', isCupola: true, x: -3.2, y: -3.6, rOuter: 1.24, hExposed: 0.96, fireAngleRad: Math.PI * 0.62 },
        { kind: 'Zp (pozor.)', isCupola: false, x: +7.2, y: -3.5, rOuter: 1.08, hExposed: 1.04 },
        { kind: 'Zlk (vpravo)', isCupola: false, x: +12.6, y: -11.4, rOuter: 1.08, hExposed: 1.04 },
      ],
      vents: [{ x: +2.0, y: -9.8 }],
      overhangsX: [{ xWall: -10.4, side: -1, y1: -11.8, y2: -6.8, proj: 1.40 }],
      ditchesX: [{ xWall: -10.4, side: -1, y1: -12.0, y2: -6.7, w: 1.70 }],
      partitions: [
        [-4.4, -10.2, -4.0, -5.0], [+4.0, -10.2, +4.4, -5.2], // boční kasematy
        [-1.8, -9.8, +1.8, -6.8], // šachta výtahu a schodiště Vý do podzemí tvrze
      ],
      pinsList: [{ x: -8.2, y: -2.8 }, { x: +2.6, y: -2.8 }, { x: -7.5, y: -11.8 }, { x: +8.2, y: -12.8 }],
      crew: [
        { x: -7.2, y: -9.2, facing: Math.PI, pose: 'gunner' },
        { x: +6.5, y: -8.5, facing: 0, pose: 'commander' },
      ],
      stampCenter: [0.0, -8.0], stampBox: [12.0, 2.5],
    };
  } else if (toObject === 'ts-72') {
    // T-S 72 „Chlum“ — docs/zdroje/stachelberg/imgy/t-s-72-pudorys.jpg (odolnost IV, 22.6 × 18.0 m, otočná věž OR + Zp + Zlk)
    const hFloor = 0.50, hInt = 2.40, hKorpus = 2.90, hRoof = 3.50, hTotal = 6.40, rRoof = 0.42;
    const rawOuter = ensureCCW([
      [-11.2, -3.6], [-11.2, -16.8], [-2.0, -18.0], [+6.2, -16.8],
      [+6.2, -9.6], [+11.4, -9.6], [+11.4, -4.4], [+6.2, -4.2],
      [+6.0, 0.0], [-1.6, 0.0], [-2.4, -3.2],
    ]);
    const cornerRadii = [2.6, 2.6, 1.4, 0.45, 0.25, 2.0, 2.0, 0.35, 2.2, 2.2, 0.5];
    const roomPolyCCW = ensureCCW([
      [-8.0, -5.8], [-8.0, -14.8], [+4.8, -14.8], [+4.8, -5.8],
    ]);
    const embrasures = [
      makeEmbr('L1-R', 'L1', [+6.2, -11.6], [+4.8, -11.6], [+1, 0], hFloor + 1.32, 1.40),
      makeEmbr('TK-R', 'TK', [+6.2, -13.8], [+4.8, -13.8], [+1, 0], hFloor + 1.32, 1.40),
    ];
    cfg = {
      id: 'to-ts-72', code: 'T-S 72', shortStamp: 'T-S 72 Chlum IV',
      name: `TO — T-S 72 „Chlum“ (věž OR ${isRaised ? 'vysunutá' : 'zasunutá'} · odolnost IV)`,
      odolnost: 'IV', tFront: 3.50, tSide: 1.40, tRear: 1.40,
      hFloor, hInt, hKorpus, hRoof, hTotal, rRoof,
      rawOuter, cornerRadii, roomPolyCCW, embrasures,
      door: null,
      bells: [
        { kind: 'Zp (pozor.)', isCupola: false, x: +2.2, y: -3.2, rOuter: 1.08, hExposed: 1.04 },
        { kind: 'Zlk (vpravo)', isCupola: false, x: +8.4, y: -7.0, rOuter: 1.08, hExposed: 1.04 },
      ],
      turretOR: { x: -6.4, y: -8.6, isRaised },
      vents: [{ x: -2.0, y: -15.4 }],
      overhangsX: [{ xWall: +6.2, side: +1, y1: -16.4, y2: -9.8, proj: 1.40 }],
      ditchesX: [{ xWall: +6.2, side: +1, y1: -16.6, y2: -9.7, w: 1.70 }],
      partitions: [
        [+0.6, -14.6, +1.0, -8.0], // příčka pravé střelecké místnosti S
        [-2.8, -11.4, -0.2, -8.4], // šachta Vý II
      ],
      pinsList: [{ x: -9.4, y: -15.4 }, { x: +4.6, y: -16.0 }, { x: -9.4, y: -5.4 }, { x: +4.2, y: -1.8 }],
      crew: [
        { x: +3.0, y: -11.6, facing: 0, pose: 'gunner' },
        { x: -3.5, y: -13.0, facing: Math.PI / 2, pose: 'commander' },
      ],
      stampCenter: [-1.8, -10.5], stampBox: [10.0, 2.4],
    };
  } else if (toObject === 'ts-76a') {
    // T-S 76a — docs/zdroje/stachelberg/imgy/t-s-76a-pudorys.jpg (kóta 673 Baba · III. st. · 2-stupňová děl. pozorovatelna)
    const hFloor = 0.50, hInt = 2.40, hKorpus = 2.90, hRoof = 2.50, hTotal = 5.40, rRoof = 0.38;
    const rawOuter = ensureCCW([
      [-7.2, -1.8], [-7.2, -12.6], [+7.2, -12.6], [+7.2, -1.8],
      [+4.4, 0.0], [-4.4, 0.0],
    ]);
    const cornerRadii = [1.8, 0.8, 0.8, 1.8, 1.8, 1.8];
    const roomPolyCCW = ensureCCW([
      [-4.6, -3.2], [-4.6, -11.2], [+4.6, -11.2], [+4.6, -3.2],
    ]);
    const embrasures = [
      makeEmbr('LK-vchod', 'LK', [+2.0, -12.6], [+2.0, -11.2], [0, -1], hFloor + 1.28, 1.40),
    ];
    cfg = {
      id: 'to-ts-76a', code: 'T-S 76a', shortStamp: 'T-S 76a Baba III',
      name: 'TO — T-S 76a Samostatná dělostřelecká pozorovatelna (kóta 673 Baba · III)',
      odolnost: 'III', tFront: 2.75, tSide: 2.00, tRear: 1.40,
      hFloor, hInt, hKorpus, hRoof, hTotal, rRoof,
      rawOuter, cornerRadii, roomPolyCCW, embrasures,
      door: { outXY: [-1.8, -12.6], inXY: [-1.8, -11.2], w: 0.96, h: 1.90, sillZ: hFloor + 0.06, dir: [0, -1] },
      steppedUpperTier: { x0: -5.6, x1: +5.6, y0: -11.8, y1: -5.8, hAdd: 1.45 },
      bells: [
        { kind: 'Zp (nižší pozor.)', isCupola: false, x: -2.4, y: -3.2, rOuter: 1.06, hExposed: 1.02 },
        { kind: 'Zlk (6-střílnový vrchol)', isCupola: false, x: +1.6, y: -8.8, rOuter: 1.08, hExposed: 1.06, zOffset: 1.45 },
      ],
      vents: [{ x: +3.2, y: -3.4 }],
      overhangsX: [], ditchesX: [],
      partitions: [[-0.4, -11.0, +0.0, -6.8]],
      pinsList: [{ x: -5.8, y: -2.6 }, { x: +5.8, y: -2.6 }, { x: -5.8, y: -11.8 }, { x: +5.8, y: -11.8 }],
      crew: [
        { x: -1.8, y: -6.2, facing: Math.PI / 2, pose: 'commander' },
        { x: +2.0, y: -9.8, facing: -Math.PI / 2, pose: 'gunner' },
      ],
      stampCenter: [0, -7.0], stampBox: [8.0, 2.0],
    };
  } else if (toObject === 'ts-80') {
    // T-S 80 — docs/zdroje/stachelberg/imgy/t-s-80-pudorys.jpg & data/to-dims.json (minometná kopule G/JA · IV. st.)
    const hFloor = 0.50, hInt = 2.40, hKorpus = 2.90, hRoof = 3.50, hTotal = 6.40, rRoof = 0.42;
    const rawOuter = ensureCCW([
      [-10.2, -2.6], [-10.2, -11.8], [-6.8, -14.4], [+6.8, -14.4],
      [+10.2, -11.6], [+10.2, -2.8], [+6.4, 0.0], [-6.4, 0.0],
    ]);
    const cornerRadii = [2.2, 2.2, 2.0, 2.0, 2.2, 2.2, 2.2, 2.2];
    const roomPolyCCW = ensureCCW([
      [-6.4, -3.6], [-6.4, -10.8], [+6.4, -10.8], [+6.4, -3.6],
    ]);
    cfg = {
      id: 'to-ts-80', code: 'T-S 80', shortStamp: 'T-S 80 G/JA IV',
      name: 'TO — T-S 80 Minometná kopule G/JA (2× 120mm B-12 · odolnost IV)',
      odolnost: 'IV', tFront: 3.50, tSide: 3.50, tRear: 3.50,
      hFloor, hInt, hKorpus, hRoof, hTotal, rRoof,
      rawOuter, cornerRadii, roomPolyCCW, embrasures: [],
      door: null,
      bells: [
        { kind: 'Zlk (AJ/N)', isCupola: false, x: +5.8, y: -6.2, rOuter: 1.08, hExposed: 1.04 },
      ],
      mortarGJA: { x: -3.2, y: -7.2 },
      vents: [{ x: +4.8, y: -11.2 }],
      overhangsX: [], ditchesX: [],
      partitions: [[+1.8, -10.6, +2.2, -5.8]],
      pinsList: [{ x: -8.2, y: -3.6 }, { x: +8.2, y: -3.6 }, { x: -7.6, y: -11.8 }, { x: +7.6, y: -11.8 }],
      crew: [
        { x: -3.2, y: -8.8, facing: Math.PI / 2, pose: 'loader' },
        { x: +3.8, y: -7.2, facing: Math.PI, pose: 'commander' },
      ],
      stampCenter: [0, -7.2], stampBox: [10.0, 2.4],
    };
  } else if (toObject === 'mjs-13a') {
    // MJ-S 13a „Hrádek“ — docs/plany/mj-s-13a/horni-patro-prazskacara.jpg (Šatov · III. st. · 3× Y 10cm + L1 + 2× Zlk!)
    const hFloor = 0.50, hInt = 2.90, hKorpus = 3.40, hRoof = 2.50, hTotal = 5.90, rRoof = 0.40;
    const rawOuter = ensureCCW([
      // Pilovité jižní (+Y = směr střelby houfnic Y!) čelo: 3× Y 10cm + levá šikmá střílna L1 + 2 uši Zlk!
      [-17.8, -4.6], [-17.8, -9.2], [-12.2, -11.8], [+12.6, -12.6],
      [+17.8, -9.0], [+17.8, -4.2],
      // Pilovitá střelecká stěna zprava doleva (3 stupně 1.Y, 2.Y, 3.Y + levé křídlo L1)
      [+12.0, -2.0], [+8.2, -0.2], [+7.4, -1.8],
      [+2.8, 0.0], [+2.0, -1.6],
      [-2.6, 0.0], [-3.4, -1.6],
      [-8.0, -0.4], [-11.4, -2.6],
    ]);
    const cornerRadii = [2.2, 2.0, 0.8, 0.8, 2.0, 2.2, 0.4, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 0.4, 0.4];
    const roomPolyCCW = ensureCCW([
      [-11.0, -4.0], [-11.0, -10.2], [+11.4, -10.2], [+11.4, -4.0],
    ]);
    const uxS = Math.sin(0.42), uyS = Math.cos(0.42);
    const embrasures = [
      makeEmbr('Y-1', 'Y', [-5.7, -1.0], [-5.7, -4.0], [uxS, uyS], hFloor + 1.50, 2.75),
      makeEmbr('Y-2', 'Y', [-0.3, -0.8], [-0.3, -4.0], [uxS, uyS], hFloor + 1.50, 2.75),
      makeEmbr('Y-3', 'Y', [+5.1, -0.9], [+5.1, -4.0], [uxS, uyS], hFloor + 1.50, 2.75),
      makeEmbr('L1-vchod', 'L1', [-9.7, -1.5], [-9.4, -4.0], [-0.55, 0.83], hFloor + 1.45, 2.40),
    ];
    cfg = {
      id: 'to-mjs-13a', code: 'MJ-S 13a', shortStamp: 'MJ-S 13a Hradek III',
      name: 'TO — MJ-S 13a „Hrádek“ (Izolovaný dělostřelecký srub · Šatov · III)',
      odolnost: 'III', tFront: 2.75, tSide: 1.50, tRear: 1.50,
      hFloor, hInt, hKorpus, hRoof, hTotal, rRoof,
      rawOuter, cornerRadii, roomPolyCCW, embrasures,
      door: { outXY: [-13.5, -11.2], inXY: [-11.0, -8.5], w: 1.20, h: 2.05, sillZ: hFloor + 0.06, dir: [-0.5, -0.86] },
      bells: [
        { kind: 'Zlk (vlevo)', isCupola: false, x: -14.8, y: -6.8, rOuter: 1.06, hExposed: 1.02 },
        { kind: 'Zlk (vpravo)', isCupola: false, x: +14.8, y: -6.6, rOuter: 1.06, hExposed: 1.02 },
      ],
      vents: [{ x: -4.0, y: -10.8 }, { x: +4.0, y: -10.8 }],
      frontOverhangY: { x1: -11.5, x2: +12.5, yWall: -1.6, sideY: +1, proj: 2.8 },
      frontDitchY: { x0: -10.5, x1: +11.5, y0: -1.5, y1: +2.0 },
      overhangsX: [], ditchesX: [],
      partitions: [[-3.0, -8.6, -2.5, -4.2], [+2.4, -8.6, +2.9, -4.2]],
      pinsList: [{ x: -10.5, y: -11.0 }, { x: +10.5, y: -11.2 }, { x: -12.6, y: -4.2 }, { x: +12.6, y: -4.2 }],
      crew: [
        { x: -5.7, y: -6.8, facing: Math.PI / 2, pose: 'gunner' },
        { x: -0.3, y: -6.8, facing: Math.PI / 2, pose: 'gunner' },
        { x: +5.1, y: -6.8, facing: Math.PI / 2, pose: 'loader' },
      ],
      stampCenter: [0, -7.2], stampBox: [13.0, 2.5],
      frontHeroCamera: true,
    };
  } else {
    // StM-S 33 „Lesík“ — docs/plany/stm-s-33/README.md (arab 2 · jednopatrový · 490 m³ · 14.8 × 8.2 m · 2× M + 1× Zlk)
    const hFloor = 0.45, hInt = 2.30, hKorpus = 2.75, hRoof = 1.25, hTotal = 4.00, rRoof = 0.30;
    const rawOuter = ensureCCW([
      [-7.4, -1.2], [-7.4, -3.4], [-5.4, -3.4], [-5.4, -7.2],
      [-4.2, -8.2], [+4.2, -8.2], [+5.4, -7.2], [+5.4, -3.4],
      [+7.4, -3.4], [+7.4, -1.2], [+5.6, 0.0], [-5.6, 0.0],
    ]);
    const cornerRadii = [0.9, 0.8, 0.15, 0.25, 0.35, 0.35, 0.25, 0.15, 0.8, 0.9, 0.6, 0.6];
    const roomPolyCCW = ensureCCW([
      [-4.5, -1.6], [-4.5, -7.2], [+4.5, -7.2], [+4.5, -1.6],
    ]);
    const embrasures = [
      makeEmbr('TK-L', 'TK', [-5.4, -5.2], [-4.5, -5.2], [-1, 0], hFloor + 1.24, 0.90),
      makeEmbr('TK-R', 'TK', [+5.4, -5.2], [+4.5, -5.2], [+1, 0], hFloor + 1.24, 0.90),
      makeEmbr('LK-rear', 'LK', [-2.2, -8.2], [-2.2, -7.2], [0, -1], hFloor + 1.24, 1.00),
    ];
    cfg = {
      id: 'to-stm-s33', code: 'StM-S 33', shortStamp: 'StM-S 33 Lesik 2',
      name: 'TO — StM-S 33 „Lesík“ (jednopatrový „arab 2“ · 490 m³ · Staré Město)',
      odolnost: '2 (arab)', tFront: 1.50, tSide: 0.90, tRear: 1.00,
      hFloor, hInt, hKorpus, hRoof, hTotal, rRoof,
      rawOuter, cornerRadii, roomPolyCCW, embrasures,
      door: { outXY: [+0.8, -8.2], inXY: [+0.8, -7.2], w: 0.92, h: 1.85, sillZ: hFloor + 0.06, dir: [0, -1] },
      bells: [
        { kind: 'Zlk (centrální)', isCupola: false, x: 0.0, y: -2.6, rOuter: 0.98, hExposed: 0.96 },
      ],
      vents: [{ x: +2.6, y: -6.2 }],
      overhangsX: [
        { xWall: -5.4, side: -1, y1: -7.0, y2: -3.6, proj: 0.85 },
        { xWall: +5.4, side: +1, y1: -7.0, y2: -3.6, proj: 0.85 },
      ],
      ditchesX: [
        { xWall: -5.4, side: -1, y1: -7.1, y2: -3.5, w: 1.10 },
        { xWall: +5.4, side: +1, y1: -7.1, y2: -3.5, w: 1.10 },
      ],
      partitions: [[-1.6, -6.2, -1.3, -1.6], [+1.3, -6.2, +1.6, -1.6]],
      pinsList: [{ x: -4.8, y: -1.0 }, { x: +4.8, y: -1.0 }, { x: -4.2, y: -7.7 }, { x: +4.2, y: -7.7 }],
      crew: [
        { x: -3.2, y: -5.2, facing: Math.PI, pose: 'gunner' },
        { x: +3.2, y: -5.2, facing: 0, pose: 'gunner' },
        { x: 0.0, y: -4.2, facing: Math.PI / 2, pose: 'commander' },
      ],
      stampCenter: [0, -4.4], stampBox: [7.5, 1.8],
    };
  }

  const outerRing = roundPolygonCorners(cfg.rawOuter, cfg.cornerRadii, 2);
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const [x, y] of outerRing) {
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
  }
  let rMinX = Infinity, rMaxX = -Infinity, rMinY = Infinity, rMaxY = -Infinity;
  for (const [x, y] of cfg.roomPolyCCW) {
    if (x < rMinX) rMinX = x; if (x > rMaxX) rMaxX = x;
    if (y < rMinY) rMinY = y; if (y > rMaxY) rMaxY = y;
  }
  const wBody = maxX - minX;
  const dTotal = maxY - minY;
  const wInt = rMaxX - rMinX;
  const dInt = rMaxY - rMinY;
  const pins = {
    r: Math.min(0.26, Math.max(0.14, 1.3 / mmPerM)),
    h: Math.min(0.42, Math.max(0.24, 2.4 / mmPerM)),
    clearR: 0.28 / mmPerM,
    clearH: 0.32 / mmPerM,
    list: cfg.pinsList,
  };
  const hTotalMax = cfg.steppedUpperTier ? (cfg.hTotal + cfg.steppedUpperTier.hAdd) : cfg.hTotal;

  return {
    id: cfg.id,
    engine: 'to-konkretni',
    toObject,
    code: cfg.code,
    name: cfg.name,
    odolnost: cfg.odolnost,
    isRaised,
    scaleDenom,
    mmPerM,
    opts: { mode, scaleDenom, toObject, turretPos, provedeni: cfg.odolnost, details, equipment, lego: !!rawOpts.lego },
    dimsM: {
      wEars: wBody, wBody, wInt, dTotal, dInt,
      tFront: cfg.tFront, tSide: cfg.tSide, tRear: cfg.tRear,
      hFloor: cfg.hFloor, hInt: cfg.hInt, hRoof: cfg.hRoof, hKorpus: cfg.hKorpus, hTotal: hTotalMax,
      hRoofBase: cfg.hTotal, rRoof: cfg.rRoof,
      doorOuterW: cfg.door ? cfg.door.w : 0,
      doorOuterH: cfg.door ? cfg.door.h : 0,
    },
    dimsMm: {
      wEars: +(wBody * mmPerM).toFixed(1),
      wBody: +(wBody * mmPerM).toFixed(1),
      wInt:  +(wInt * mmPerM).toFixed(1),
      dTotal: +(dTotal * mmPerM).toFixed(1),
      dInt:   +(dInt * mmPerM).toFixed(1),
      tFront: +(cfg.tFront * mmPerM).toFixed(1),
      tSide:  +(cfg.tSide * mmPerM).toFixed(1),
      tRear:  +(cfg.tRear * mmPerM).toFixed(1),
      hFloor: +(cfg.hFloor * mmPerM).toFixed(1),
      hInt:   +(cfg.hInt * mmPerM).toFixed(1),
      hRoof:  +(cfg.hRoof * mmPerM).toFixed(1),
      hKorpus: +(cfg.hKorpus * mmPerM).toFixed(1),
      hTotal: +(hTotalMax * mmPerM).toFixed(1),
    },
    bbox: { minX, maxX, minY, maxY, rMinX, rMaxX, rMinY, rMaxY },
    cfg,
    rawOuter: cfg.rawOuter,
    cornerRadii: cfg.cornerRadii,
    outerRing,
    roomPolyCCW: cfg.roomPolyCCW,
    embrasures: cfg.embrasures,
    bells: cfg.bells,
    pins,
    crew: { count: cfg.crew.length, positions: cfg.crew },
    warnings: [],
    doorsRecommended: false,
    frontHeroCamera: Boolean(cfg.frontHeroCamera),
    variant: { id: cfg.code, angleDeg: 180 },
  };
}

// ============================================================================
// WATERTIGHT 3D BUILDER FOR ALL 7 CONCRETE HISTORICAL TO OBJECTS
// ============================================================================
export function buildTOKonkretniModel(spec) {
  const { mmPerM, cfg, embrasures, bells } = spec;
  const { hFloor, hKorpus, hRoofBase: hTotal, rRoof } = spec.dimsM;
  const { details, equipment } = spec.opts;
  const outer = ensureCCW(spec.outerRing);
  const parts = {};

  const roofGrassCutouts = () => {
    const clearM = 0.25 / Math.max(1, mmPerM);
    const cuts = [];
    for (const b of bells) {
      if (!b.zOffset) cuts.push({ x: b.x, y: b.y, r: b.rOuter + 0.44 + clearM });
    }
    if (cfg.turretOR) cuts.push({ x: cfg.turretOR.x, y: cfg.turretOR.y, r: 2.58 + clearM });
    if (cfg.mortarGJA) cuts.push({ x: cfg.mortarGJA.x, y: cfg.mortarGJA.y, r: 3.48 + clearM });
    if (cfg.steppedUpperTier) {
      // Exclude the stepped upper concrete mass from the lower grass cap
      const t = cfg.steppedUpperTier;
      cuts.push({ x: (t.x0 + t.x1) / 2, y: (t.y0 + t.y1) / 2, r: Math.hypot(t.x1 - t.x0, t.y1 - t.y0) * 0.52 });
    }
    if (details.periscopes && cfg.vents) {
      for (const v of cfg.vents) cuts.push({ x: v.x, y: v.y, r: 0.34 + clearM });
    }
    return cuts;
  };

  const addRoofSpecialFeatures = (concreteMb, metalMb) => {
    // Stepped upper hilltop tier (T-S 76a)
    if (cfg.steppedUpperTier) {
      const t = cfg.steppedUpperTier;
      const tierPoly = ensureCCW([[t.x0, t.y1], [t.x0, t.y0], [t.x1, t.y0], [t.x1, t.y1]]);
      const tierRadii = [1.2, 0.8, 0.8, 1.2];
      const tierRing = roundPolygonCorners(tierPoly, tierRadii, 2);
      const zBot = hTotal - 0.15;
      const zTop = hTotal + t.hAdd;
      for (let i = 0; i < tierRing.length; i++) concreteMb.addVerticalWall(tierRing[i], tierRing[(i + 1) % tierRing.length], zBot, zTop - 0.32);
      concreteMb.addHorizontalCap(tierRing, [], zBot, false);
      addRoundedRoofLoft(concreteMb, tierPoly, tierRadii, zTop - 0.32, zTop, 0.32, 4, 2);
    }
    // Overhangs (krakorci)
    for (const oh of cfg.overhangsX || []) {
      addKrakorecOverhang(concreteMb, oh.xWall, oh.side, oh.y1, oh.y2, hKorpus, hTotal, oh.proj);
    }
    if (cfg.frontOverhangY) {
      const fo = cfg.frontOverhangY;
      addFrontKrakorecY(concreteMb, fo.x1, fo.x2, fo.yWall, fo.sideY, hKorpus, hTotal, fo.proj);
    }
    // Armored bells, cupolas, OR turret, G/JA mortar cupola
    for (const b of bells) {
      addArmoredBellOrCupola(metalMb, concreteMb, b.x, b.y, hTotal + (b.zOffset || 0), {
        isCupola: b.isCupola, rOuter: b.rOuter, hExposed: b.hExposed, fireAngleRad: b.fireAngleRad,
      });
    }
    if (cfg.turretOR) {
      addMGTurretOR(metalMb, concreteMb, cfg.turretOR.x, cfg.turretOR.y, hTotal, cfg.turretOR.isRaised);
    }
    if (cfg.mortarGJA) {
      addMortarCupolaGJA(metalMb, concreteMb, cfg.mortarGJA.x, cfg.mortarGJA.y, hTotal);
    }
    if (details.periscopes && cfg.vents) {
      const vh = (spec.opts.lego && details.earthMound) ? Math.max(0.38, (LEGO_PLATE_MIN_H + 1.0) / mmPerM) : 0.38;
      for (const v of cfg.vents) {
        metalMb.addCylinder(v.x, v.y, 0.18, hTotal - 0.08, hTotal + vh, 12);
        metalMb.addFrustum(v.x, v.y, 0.32, 0.11, hTotal + vh - 0.04, hTotal + vh + 0.14, 12);
      }
    }
  };

  const addDitchesAndApron = (concreteMb) => {
    for (const d of cfg.ditchesX || []) {
      addDiamondDitch(concreteMb, d.xWall, d.side, d.y1, d.y2, 0, hFloor - 0.06, d.w);
    }
    if (cfg.frontDitchY) {
      const fd = cfg.frontDitchY;
      const lipT = 0.42, hLip = hFloor - 0.10;
      concreteMb.addBox(fd.x0, fd.y0, 0, fd.x1, fd.y1, 0.30);
      concreteMb.addBox(fd.x0 + 0.01, fd.y1 - lipT, 0.26, fd.x1 - 0.01, fd.y1 - 0.005, hLip);
      concreteMb.addBox(fd.x0 + 0.005, fd.y0 + 0.01, 0.26, fd.x0 + lipT, fd.y1 - 0.012, hLip - 0.006);
      concreteMb.addBox(fd.x1 - lipT, fd.y0 + 0.01, 0.26, fd.x1 - 0.005, fd.y1 - 0.012, hLip - 0.006);
    }
    if (cfg.door && cfg.door.dir[1] < -0.5) {
      const dx = cfg.door.outXY[0], dy = cfg.door.outXY[1];
      concreteMb.addBox(dx - 1.10, dy - 1.15, 0, dx + 1.10, dy + 0.05, hFloor * 0.72);
      concreteMb.addBox(dx + 1.02, dy - 1.12, 0, dx + 1.38, dy + 0.06, cfg.door.sillZ + 1.15);
    }
  };

  if (spec.opts.mode === 'exterior') {
    const concrete = new MeshBuilder(1e-5);
    const metal = new MeshBuilder(1e-5);
    const zWallTop = hTotal - rRoof;
    const ops = new Map();
    const pushOp = (seg, op) => { if (!seg) return; if (!ops.has(seg.idx)) ops.set(seg.idx, []); ops.get(seg.idx).push(op); };

    for (const em of embrasures) {
      const seg = findSegmentContaining(outer, em.outXY[0], em.outXY[1], 0.22);
      if (!seg) continue;
      const du = (em.concreteOuterW / 2) / seg.len;
      const op = { u0: Math.max(0.03, seg.u - du), u1: Math.min(0.97, seg.u + du), z0: em.z - em.concreteOuterH / 2, z1: em.z + em.concreteOuterH / 2 };
      pushOp(seg, op);
      const r0 = openingRingOnSegment(seg.a, seg.b, op.u0, op.u1, op.z0, op.z1);
      const dx = seg.b[0] - seg.a[0], dy = seg.b[1] - seg.a[1];
      const dirU = [dx / seg.len, dy / seg.len], normalIn = [-dy / seg.len, dx / seg.len];
      const cXY = [seg.a[0] + seg.u * dx, seg.a[1] + seg.u * dy];
      const r1 = centeredRectRing(cXY, dirU, normalIn, em.wallT * 0.80, em.concreteOuterW - 0.02, em.z, em.concreteOuterH - 0.02);
      concrete.addSteppedTunnel([r0, r1], true);
      const steps = details.embrasureSteps ? em.steps : [em.steps[0], em.steps[em.steps.length - 1]];
      addSteppedEmbrasureInsert(metal, cXY, dirU, normalIn, em.z, em.wallT, steps, em.concreteOuterW - 0.01, em.concreteOuterH - 0.01, true);
    }

    if (cfg.door) {
      const segD = findSegmentContaining(outer, cfg.door.outXY[0], cfg.door.outXY[1], 0.25);
      if (segD) {
        const du = (cfg.door.w / 2) / segD.len;
        const op = { u0: Math.max(0.03, segD.u - du), u1: Math.min(0.97, segD.u + du), z0: cfg.door.sillZ, z1: cfg.door.sillZ + cfg.door.h };
        pushOp(segD, op);
        const r0 = openingRingOnSegment(segD.a, segD.b, op.u0, op.u1, op.z0, op.z1);
        const dx = segD.b[0] - segD.a[0], dy = segD.b[1] - segD.a[1];
        const dirU = [dx / segD.len, dy / segD.len], normalIn = [-dy / segD.len, dx / segD.len];
        const cXY = [segD.a[0] + segD.u * dx, segD.a[1] + segD.u * dy];
        const r1 = centeredRectRing(cXY, dirU, normalIn, cfg.tRear * 0.72, cfg.door.w, (op.z0 + op.z1) / 2, cfg.door.h);
        concrete.addSteppedTunnel([r0, r1], true);
        const angD = Math.atan2(dirU[1], dirU[0]);
        metal.addRotatedBox(cXY[0] + normalIn[0] * 0.42, cXY[1] + normalIn[1] * 0.42, cfg.door.w - 0.08, 0.14, angD, op.z0 + 0.03, op.z1 - 0.03);
      }
    }

    const cuts = roofGrassCutouts();
    const roofLegoOpts = spec.opts.lego
      ? { lego: true, mmPerM, studPts: computeRoofLegoStuds(spec.rawOuter, spec.cornerRadii, rRoof, 0.14, 2, mmPerM, cuts) }
      : null;

    addGenericBottomStamp(concrete, outer, cfg.shortStamp, mmPerM, {
      centerX: cfg.stampCenter[0], centerY: cfg.stampCenter[1], maxWidthM: cfg.stampBox[0], maxHeightM: cfg.stampBox[1],
    });
    for (let i = 0; i < outer.length; i++) {
      addWallWithMultiOpenings(concrete, outer[i], outer[(i + 1) % outer.length], 0, zWallTop, ops.get(i));
    }
    addRoundedRoofLoft(concrete, spec.rawOuter, spec.cornerRadii, zWallTop, hTotal, rRoof, 6, 2, roofLegoOpts);
    addDitchesAndApron(concrete);
    addRoofSpecialFeatures(concrete, metal);

    const printable = mergeAll([concrete, metal]);
    parts.exterior = {
      label: 'Exteriér (1 díl)',
      mesh: printable,
      qa: printable.verifyManifold(),
      submeshes: [
        { key: 'concrete', color: MATERIAL_COLORS.concrete, positionsMm: concrete.toPositionArray(mmPerM) },
        { key: 'metal',    color: MATERIAL_COLORS.metal,    positionsMm: metal.toPositionArray(mmPerM) },
      ],
    };

    if (details.earthMound && !cfg.steppedUpperTier) {
      const grass = new MeshBuilder(1e-5);
      addRoofGrassCap(grass, spec.rawOuter, spec.cornerRadii, hTotal, rRoof, 0.14, 0.24, 2, cuts, roofLegoOpts);
      parts.grass = {
        label: 'Terénní zához na stropnici (tráva)',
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
      const sOut = findSegmentContaining(outer, em.outXY[0], em.outXY[1], 0.22);
      const sIn  = findSegmentContaining(holeRoom, em.inXY[0], em.inXY[1], 0.25);
      if (!sOut || !sIn) continue;
      const opOut = { u0: Math.max(0.03, sOut.u - (em.concreteOuterW / 2) / sOut.len), u1: Math.min(0.97, sOut.u + (em.concreteOuterW / 2) / sOut.len), z0: em.z - em.concreteOuterH / 2, z1: em.z + em.concreteOuterH / 2 };
      const opIn  = { u0: Math.max(0.03, sIn.u - (em.innerW / 2) / sIn.len), u1: Math.min(0.97, sIn.u + (em.innerW / 2) / sIn.len), z0: em.z - em.innerH / 2, z1: em.z + em.innerH / 2 };
      pushOp(outerOps, sOut, opOut);
      pushOp(roomOps,  sIn,  opIn);
      const rOut = openingRingOnSegment(sOut.a, sOut.b, opOut.u0, opOut.u1, opOut.z0, opOut.z1);
      const rInRaw = openingRingOnSegment(sIn.a, sIn.b, opIn.u0, opIn.u1, opIn.z0, opIn.z1);
      korpC.addSteppedTunnel([rOut, [rInRaw[1], rInRaw[0], rInRaw[3], rInRaw[2]]], false);
      const dx = sOut.b[0] - sOut.a[0], dy = sOut.b[1] - sOut.a[1];
      const dirU = [dx / sOut.len, dy / sOut.len], normalIn = [-dy / sOut.len, dx / sOut.len];
      const cXY = [sOut.a[0] + sOut.u * dx, sOut.a[1] + sOut.u * dy];
      const steps = details.embrasureSteps ? em.steps : [em.steps[0], em.steps[em.steps.length - 1]];
      addSteppedEmbrasureInsert(korpM, cXY, dirU, normalIn, em.z, em.wallT, steps, em.concreteOuterW - 0.01, em.concreteOuterH - 0.01, false);
    }

    if (cfg.door) {
      const dOut = findSegmentContaining(outer, cfg.door.outXY[0], cfg.door.outXY[1], 0.25);
      const dIn  = findSegmentContaining(holeRoom, cfg.door.inXY[0], cfg.door.inXY[1], 0.35);
      if (dOut && dIn) {
        const opOut = { u0: Math.max(0.03, dOut.u - (cfg.door.w / 2) / dOut.len), u1: Math.min(0.97, dOut.u + (cfg.door.w / 2) / dOut.len), z0: cfg.door.sillZ, z1: cfg.door.sillZ + cfg.door.h };
        const opIn  = { u0: Math.max(0.03, dIn.u - (cfg.door.w / 2) / dIn.len), u1: Math.min(0.97, dIn.u + (cfg.door.w / 2) / dIn.len), z0: cfg.door.sillZ, z1: cfg.door.sillZ + cfg.door.h };
        pushOp(outerOps, dOut, opOut);
        pushOp(roomOps,  dIn,  opIn);
        const rOut = openingRingOnSegment(dOut.a, dOut.b, opOut.u0, opOut.u1, opOut.z0, opOut.z1);
        const rInRaw = openingRingOnSegment(dIn.a, dIn.b, opIn.u0, opIn.u1, opIn.z0, opIn.z1);
        korpC.addSteppedTunnel([rOut, [rInRaw[1], rInRaw[0], rInRaw[3], rInRaw[2]]], false);
      }
    }

    addGenericBottomStamp(korpC, outer, cfg.shortStamp, mmPerM, {
      centerX: cfg.stampCenter[0], centerY: cfg.stampCenter[1], maxWidthM: cfg.stampBox[0], maxHeightM: cfg.stampBox[1],
    });
    addLegoFloorTop(korpC, ensureCCW(spec.roomPolyCCW), [], hFloor, spec.opts.lego, spec.mmPerM);
    const rimLegoPts = addKorpusTopRimWithJoints(korpC, outer, [holeRoom], hKorpus, spec.dimsM.hRoof, spec);
    for (let i = 0; i < outer.length; i++) addWallWithMultiOpenings(korpC, outer[i], outer[(i + 1) % outer.length], 0, hKorpus, outerOps.get(i));
    for (let i = 0; i < holeRoom.length; i++) addWallWithMultiOpenings(korpC, holeRoom[i], holeRoom[(i + 1) % holeRoom.length], hFloor, hKorpus, roomOps.get(i));
    for (const [x0, y0, x1, y1] of cfg.partitions || []) {
      korpC.addBox(x0, y0, hFloor - 0.02, x1, y1, hKorpus - 0.04);
    }
    addDitchesAndApron(korpC);

    const eqMetal = new MeshBuilder(1e-5);
    const eqWood  = new MeshBuilder(1e-5);
    const eqCrew  = new MeshBuilder(1e-5);
    if (equipment.tables) {
      for (const em of embrasures) {
        if (em.kind === 'Y') addHowitzer10cm(eqMetal, eqWood, em.inXY, em.fireDir, hFloor, em.z);
        else if (em.kind === 'L1') addCannonL1(eqMetal, eqWood, em.inXY, em.fireDir, hFloor, em.z);
        else if (em.kind === 'TK') addTwinMG(eqMetal, eqWood, em.inXY, em.fireDir, hFloor, em.z);
      }
      if (cfg.turretOR) {
        eqMetal.addCylinder(cfg.turretOR.x, cfg.turretOR.y, 1.05, hFloor - 0.01, hFloor + 1.85, 16);
      }
      if (cfg.mortarGJA) {
        eqMetal.addCylinder(cfg.mortarGJA.x, cfg.mortarGJA.y, 1.45, hFloor - 0.01, hFloor + 0.65, 18);
        for (const sx of [-0.32, +0.32]) {
          eqMetal.addLimb([cfg.mortarGJA.x + sx, cfg.mortarGJA.y - 0.1, hFloor + 0.55], [cfg.mortarGJA.x + sx, cfg.mortarGJA.y + 0.45, hFloor + 1.95], 0.11, 0.11, 12);
        }
      }
    }
    if (equipment.crates) {
      const { rMinX, rMaxX, rMinY } = spec.bbox;
      const cx = (rMinX + rMaxX) / 2;
      eqWood.addBox(cx - 0.85, rMinY + 0.25, hFloor - 0.01, cx + 0.85, rMinY + 0.95, hFloor + 0.72);
    }
    if (equipment.crew) {
      for (const p of cfg.crew) addSoldier1938(eqCrew, p.x, p.y, p.facing, hFloor, p.pose);
    }

    const cuts = roofGrassCutouts();
    const roofLegoOpts = spec.opts.lego
      ? { lego: true, mmPerM, studPts: computeRoofLegoStuds(spec.rawOuter, spec.cornerRadii, rRoof, 0.14, 2, mmPerM, cuts) }
      : null;
    const roofC = new MeshBuilder(1e-5);
    const roofM = new MeshBuilder(1e-5);
    const zFillet = hTotal - rRoof;
    for (let i = 0; i < outer.length; i++) roofC.addVerticalWall(outer[i], outer[(i + 1) % outer.length], hKorpus, zFillet);
    addRoundedRoofLoft(roofC, spec.rawOuter, spec.cornerRadii, zFillet, hTotal, rRoof, 6, 2, roofLegoOpts);
    addRoofBottomWithJoints(roofC, outer, hKorpus, spec.dimsM.hRoof, spec, rimLegoPts);
    addRoofSpecialFeatures(roofC, roofM);

    let roofGrass = null;
    if (details.earthMound && !cfg.steppedUpperTier) {
      roofGrass = new MeshBuilder(1e-5);
      addRoofGrassCap(roofGrass, spec.rawOuter, spec.cornerRadii, hTotal, rRoof, 0.14, 0.24, 2, cuts, roofLegoOpts);
    }

    const korpusBare = mergeAll([korpC, korpM]);
    const equipOnly  = mergeAll([eqMetal, eqWood, eqCrew]);
    const korpusFull = mergeAll([korpC, korpM, eqMetal, eqWood, eqCrew]);
    const roofFull   = mergeAll([roofC, roofM]);

    parts.korpus = {
      label: `Korpus (${cfg.code})`,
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
    if (eqSubs.length) parts.equipment = { label: 'Výzbroj a vybavení', mesh: equipOnly, qa: equipOnly.verifyManifold(), submeshes: eqSubs };

    const roofSubs = [
      { key: 'concreteRoof', color: MATERIAL_COLORS.concreteRoof, positionsMm: roofC.toPositionArray(mmPerM) },
      { key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: roofM.toPositionArray(mmPerM) },
    ];
    if (roofGrass) roofSubs.push({ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: roofGrass.toPositionArray(mmPerM) });
    parts.strecha = { label: 'Stropnice s pancéřovými prvky (oddělávací)', mesh: roofFull, qa: roofFull.verifyManifold(), submeshes: roofSubs };
    if (roofGrass) {
      parts.grass = {
        label: 'Trávník na stropnici', mesh: roofGrass, qa: roofGrass.verifyManifold(), attachedToRoof: true,
        submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: roofGrass.toPositionArray(mmPerM) }],
      };
    }
  }

  return { spec, parts };
}

// ============================================================================
// SYNCHRONIZED CAD SVG BLUEPRINTS (Půdorys, Řez I-I', Řez II-II')
// ============================================================================
export function renderTOKonkretniPlanSVG(spec) {
  const { minX, maxX, minY, maxY } = spec.bbox;
  const W = 820, H = 500;
  const padX = 115, padY = 95;
  const s = Math.min((W - 2 * padX) / Math.max(1, maxX - minX), (H - 2 * padY) / Math.max(1, maxY - minY));
  const cx = W / 2 - ((minX + maxX) / 2) * s;
  const cy = H / 2 + ((minY + maxY) / 2) * s + 10;
  const tx = x => cx + x * s;
  const ty = y => cy - y * s;
  const mapPt = (x, y) => [tx(x), ty(y)];

  const outerPath = ptsToPath(spec.outerRing, mapPt);
  const roomPath  = ptsToPath(spec.roomPolyCCW, mapPt);
  const bellsSvg = spec.bells.map(b =>
    `<circle cx="${tx(b.x).toFixed(1)}" cy="${ty(b.y).toFixed(1)}" r="${(b.rOuter * s).toFixed(1)}" fill="rgba(160,180,205,0.22)" stroke="#c7d5e5" stroke-width="1.5"/>` +
    `<text x="${tx(b.x).toFixed(1)}" y="${(ty(b.y) + 3).toFixed(1)}" text-anchor="middle" font-size="8.5" font-weight="700" fill="#e5eef8">${b.kind.split(' ')[0]}</text>`
  ).join('');
  const extraTurret = spec.cfg.turretOR
    ? `<circle cx="${tx(spec.cfg.turretOR.x).toFixed(1)}" cy="${ty(spec.cfg.turretOR.y).toFixed(1)}" r="${(2.05 * s).toFixed(1)}" fill="rgba(160,180,205,0.22)" stroke="#e6b85c" stroke-width="1.8"/><text x="${tx(spec.cfg.turretOR.x).toFixed(1)}" y="${(ty(spec.cfg.turretOR.y) + 3).toFixed(1)}" text-anchor="middle" font-size="9" font-weight="700" fill="#f2d28b">OR</text>`
    : (spec.cfg.mortarGJA
      ? `<circle cx="${tx(spec.cfg.mortarGJA.x).toFixed(1)}" cy="${ty(spec.cfg.mortarGJA.y).toFixed(1)}" r="${(2.7 * s).toFixed(1)}" fill="rgba(160,180,205,0.22)" stroke="#e6b85c" stroke-width="1.8"/><text x="${tx(spec.cfg.mortarGJA.x).toFixed(1)}" y="${(ty(spec.cfg.mortarGJA.y) + 3).toFixed(1)}" text-anchor="middle" font-size="9" font-weight="700" fill="#f2d28b">G/JA</text>`
      : '');
  const embrSvg = spec.embrasures.map(em => {
    const x0 = tx(em.outXY[0]), y0 = ty(em.outXY[1]);
    const x1 = x0 + em.fireDir[0] * 46, y1 = y0 - em.fireDir[1] * 46;
    return `<line x1="${x0.toFixed(1)}" y1="${y0.toFixed(1)}" x2="${x1.toFixed(1)}" y2="${y1.toFixed(1)}" stroke="#e06c6c" stroke-width="1.5" stroke-dasharray="5,3"/>` +
           `<circle cx="${x0.toFixed(1)}" cy="${y0.toFixed(1)}" r="3.2" fill="#e06c6c"/>`;
  }).join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" class="cad-svg">
    ${svgDefs('tok-p')}
    <rect width="${W}" height="${H}" fill="#13171d"/>
    <rect width="${W}" height="${H}" fill="url(#grid-tok-p)"/>
    <text x="${W / 2}" y="26" text-anchor="middle" font-size="13.5" font-weight="700" fill="#e6edf5">PŮDORYS — ${spec.name} (1:${spec.scaleDenom})</text>
    <path d="${outerPath}" fill="url(#hatch-tok-p)" stroke="#c7d5e5" stroke-width="1.8"/>
    <path d="${roomPath}" fill="#171d26" stroke="#8ea4be" stroke-width="1.3"/>
    ${bellsSvg}${extraTurret}${embrSvg}
    ${dimLineH(tx(minX), tx(maxX), ty(maxY) - 24, `Šířka ${fmtDual(spec.dimsM.wBody, spec)}`, ty(maxY))}
    ${dimLineV(tx(maxX) + 30, ty(maxY), ty(minY), `Hloubka ${fmtDual(spec.dimsM.dTotal, spec)}`, tx(maxX))}
  </svg>`;
}

export function renderTOKonkretniSection1SVG(spec) {
  const W = 760, H = 360;
  const wM = spec.dimsM.wBody, hM = spec.dimsM.hTotal + 1.2;
  const s = Math.min(520 / wM, 195 / hM);
  const cx = W / 2, yBase = 285;
  const x0 = cx - (wM * s) / 2, x1 = cx + (wM * s) / 2;
  const yTop = yBase - spec.dimsM.hRoofBase * s;
  const yKorp = yBase - spec.dimsM.hKorpus * s;
  const yFl = yBase - spec.dimsM.hFloor * s;
  const xIn0 = cx - (spec.dimsM.wInt * s) / 2, xIn1 = cx + (spec.dimsM.wInt * s) / 2;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" class="cad-svg">
    ${svgDefs('tok-s1')}
    <rect width="${W}" height="${H}" fill="#13171d"/>
    <rect width="${W}" height="${H}" fill="url(#grid-tok-s1)"/>
    <text x="${W / 2}" y="26" text-anchor="middle" font-size="13.5" font-weight="700" fill="#e6edf5">PODÉLNÝ ŘEZ I–I' — ${spec.code} (odolnost ${spec.odolnost} · 1:${spec.scaleDenom})</text>
    <rect x="${x0.toFixed(1)}" y="${yTop.toFixed(1)}" width="${(x1 - x0).toFixed(1)}" height="${(yBase - yTop).toFixed(1)}" fill="url(#hatch-tok-s1)" stroke="#c7d5e5" stroke-width="1.8"/>
    <rect x="${xIn0.toFixed(1)}" y="${yKorp.toFixed(1)}" width="${(xIn1 - xIn0).toFixed(1)}" height="${(yFl - yKorp).toFixed(1)}" fill="#171d26" stroke="#8ea4be" stroke-width="1.3"/>
    <line x1="${(x0 - 35).toFixed(1)}" y1="${yBase}" x2="${(x1 + 35).toFixed(1)}" y2="${yBase}" stroke="#5f7f52" stroke-width="2"/>
    ${dimLineH(x0, x1, yBase + 34, `Celková šířka ${fmtDual(wM, spec)}`, yBase)}
    ${dimLineV(x1 + 30, yTop, yBase, `Výška ${fmtDual(spec.dimsM.hRoofBase, spec)}`, x1)}
  </svg>`;
}

export function renderTOKonkretniSection2SVG(spec) {
  const W = 760, H = 360;
  const dM = spec.dimsM.dTotal, hM = spec.dimsM.hTotal + 1.2;
  const s = Math.min(480 / dM, 195 / hM);
  const cx = W / 2, yBase = 285;
  const x0 = cx - (dM * s) / 2, x1 = cx + (dM * s) / 2;
  const yTop = yBase - spec.dimsM.hTotal * s;
  const yKorp = yBase - spec.dimsM.hKorpus * s;
  const yFl = yBase - spec.dimsM.hFloor * s;
  const xIn0 = x0 + spec.dimsM.tFront * s, xIn1 = x1 - spec.dimsM.tRear * s;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" class="cad-svg">
    ${svgDefs('tok-s2')}
    <rect width="${W}" height="${H}" fill="#13171d"/>
    <rect width="${W}" height="${H}" fill="url(#grid-tok-s2)"/>
    <text x="${W / 2}" y="26" text-anchor="middle" font-size="13.5" font-weight="700" fill="#e6edf5">PŘÍČNÝ ŘEZ II–II' — ${spec.code} (čelo ${fmtM(spec.dimsM.tFront)} m · strop ${fmtM(spec.dimsM.hRoof)} m)</text>
    <rect x="${x0.toFixed(1)}" y="${yTop.toFixed(1)}" width="${(x1 - x0).toFixed(1)}" height="${(yBase - yTop).toFixed(1)}" fill="url(#hatch-tok-s2)" stroke="#c7d5e5" stroke-width="1.8"/>
    <rect x="${xIn0.toFixed(1)}" y="${yKorp.toFixed(1)}" width="${Math.max(12, xIn1 - xIn0).toFixed(1)}" height="${(yFl - yKorp).toFixed(1)}" fill="#171d26" stroke="#8ea4be" stroke-width="1.3"/>
    <line x1="${(x0 - 35).toFixed(1)}" y1="${yBase}" x2="${(x1 + 35).toFixed(1)}" y2="${yBase}" stroke="#5f7f52" stroke-width="2"/>
    ${dimLineH(x0, x1, yBase + 34, `Hloubka ${fmtDual(dM, spec)}`, yBase)}
    ${dimLineV(x1 + 30, yTop, yBase, `Výška ${fmtDual(spec.dimsM.hTotal, spec)}`, x1)}
  </svg>`;
}
