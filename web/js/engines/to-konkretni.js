// to-konkretni.js — Parametric SSOT + Watertight 3D Builder + CAD SVG Blueprints for
// CONCRETE HISTORICAL TO OBJECTS verified directly against archival plans in docs/plany/, docs/zdroje/ & docs/ANALYZA-TO-INTERIERU.md:
//   1. ts-20   — T-S 20 „Pláň“ (Zbečník · II. st. · křížová chodba k Zp, 1,0 m nosné zdi, 2-ramenné schodiště N4, 3 zvony)
//   2. ts-73   — T-S 73 „Polom“ (Stachelberg · IV. st. · 2 kasematy S, dutá šachta Vý + SAS, šikmá chodba k Zp, K2k + 2× Zlk)
//   3. ts-72   — T-S 72 „Chlum“ (Stachelberg · IV. st. · věž OR + Sk, dutá šachta Vý II + SAS, pravá kasemata S, Zp + Zlk)
//   4. ts-76a  — T-S 76a (kóta 673 Baba · III. st. · 2-stupňová děl. pozorovatelna, lomený E + SAS + SV/T + Zp + Zlk)
//   5. ts-80   — T-S 80 (Stachelberg · IV. st. · minometná kopule G/JA 2× 120 mm B-12 + šachta Vý + SAS + Zlk)
//   6. mjs-13a — MJ-S 13a „Hrádek“ (Šatov · III. st. · otevřená dělová hala 3× Y + 1,0 m podélná zeď se 3 dveřmi + L1 + schodiště)
//   7. stm-s33 — StM-S 33 „Lesík“ (Staré Město · arab 2 · dvoupatrový s ocelovým žebříkem · 490 m³ · 0,8 m zdi bez chodeb)
//   8. ks-14   — K-S 14 „U cihelny“ (Králíky · III. st. · zalomené pravé křídlo, 2× L1 + 2× M + 4× LK + ZD + ZN, 2 patra)
//   9. ks-15   — K-S 15 „U Lípy“ (Králíky · II. st. · symetrický oboustranný srub, 2× L1 + 2× M + 4× LK + ZN + ZD, 2 patra)
//  10. ts-70   — T-S 70 (Stachelberg · II. st. · levostranný srub, d4-k + 2k + K2k + Zlk + r, 2 patra)
//  11. ts-71   — T-S 71 (Stachelberg · IV. st. · tvrzový srub, Vý-II + 2× K2k + Zp + Zlk + d4-k, 2 patra)

import {
  MeshBuilder, ensureCCW, ensureCW, addLegoFloorTop, LEGO_PLATE_MIN_H,
  computeLegoRimPoints, addLegoStudCap, addLegoSocketCap,
} from '../geometry/polygon-ops.js?v=LATEST';
import {
  MATERIAL_COLORS, mergeAll, findSegmentContaining, openingRingOnSegment, centeredRectRing,
  roundPolygonCorners, addSteppedEmbrasureInsert, addRoundedRoofLoft,
  tryBuildRoofCurbRings,
  addRoofGrassCap, computeRoofLegoStuds, addKorpusTopRimWithJoints, addRoofBottomWithJoints,
  buildRoofBellShafts,
  addSoldier1938, makeCrewSubmesh, addTOBunkBed, addTOWCUnit, addTOWashroomUnit, addGenericBottomStamp,
  fmtM, fmtDual, ptsToPath, svgDefs, dimLineH, dimLineV,
} from '../mesh/lo-shared.js?v=LATEST';
import {
  addArmoredBellOrCupola, addBellConcreteTopology, computeBellRampParams, buildBellRoofCutouts,
  addWallWithMultiOpenings, addCannonL1, addTwinMG,
  addKrakorecOverhang, addDiamondDitch,
  addInteriorWallWithDoors, addTwoFlightStaircase, addFortressShaftVy, renderInteriorWallsSVG,
} from './to-srub.js?v=LATEST';
import { addHowitzer10cm, addFrontKrakorecY } from './to-tvrz.js?v=LATEST';
import { addDebossedWallText } from '../geometry/bottom-stamp.js?v=LATEST';
import { carveVerticalCutoutsCsg } from '../mesh/csg-manifold.js?v=LATEST';
import { isSeparateEmbrasuresScaleAllowed, EmbrasurePlateCollector } from '../mesh/separate-embrasures.js?v=LATEST';
import {
  extractSafeBlindChains, makeFiringArc, addContourEmbankmentLobe, applyTurfTextureToMesh,
} from '../mesh/mound-engine.js?v=LATEST';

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
      { value: 'stm-s33', label: 'StM-S 33 „Lesík“ (arab 2 · žebřík)' },
      { value: 'ks-14',   label: 'K-S 14 „U cihelny“ (III · 2 zvony)' },
      { value: 'ks-15',   label: 'K-S 15 „U Lípy“ (II · 2 zvony)' },
      { value: 'ts-70',   label: 'T-S 70 (II · levostranný · K2k + Zlk)' },
      { value: 'ts-71',   label: 'T-S 71 (IV · tvrzový · 2× K2k + Zp + Zlk)' },
      { value: 'ts-27',   label: 'T-S 27 „Nad vesnicí“ (I · 2 zvony ZN · 24 mužů)' },
      { value: 'ts-28',   label: 'T-S 28 „Nad pramenem“ (I/II · Zp + Z LK · 22 mužů)' },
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

function addMGTurretOR(metalMb, concreteMb, cx, cy, zRoof, isRaised) {
  const segs = 28;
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

function addMortarCupolaGJA(metalMb, concreteMb, cx, cy, zRoof) {
  const segs = 32;
  concreteMb.addFrustum(cx, cy, 3.45, 2.75, zRoof - 0.14, zRoof + 0.34, segs);
  metalMb.addFrustum(cx, cy, 2.72, 2.24, zRoof + 0.22, zRoof + 0.64, segs);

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

  metalMb.addBox(cx - 0.58, cy + 0.15, zBase + 0.55, cx + 0.58, cy + 0.92, zBase + 1.04);
  for (const sx of [-0.24, +0.24]) {
    metalMb.addLimb([cx + sx, cy + 0.42, zBase + 0.72], [cx + sx, cy + 0.72, zBase + 1.38], 0.10, 0.10, 12);
  }
}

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
  const validIds = ['ts-20', 'ts-73', 'ts-72', 'ts-76a', 'ts-80', 'mjs-13a', 'stm-s33', 'ks-14', 'ks-15', 'ts-70', 'ts-71', 'ts-27', 'ts-28'];
  const toObject = validIds.includes(rawOpts.toObject) ? rawOpts.toObject : 'ts-20';
  const turretPos = rawOpts.turretPos === 'zasunuta' ? 'zasunuta' : 'vysunuta';
  const isRaised = turretPos === 'vysunuta';
  const mode = rawOpts.mode === 'interior' ? 'interior' : 'exterior';
  const scaleDenom = Math.max(5, Number(rawOpts.scaleDenom) || 48);
  const mmPerM = 1000 / scaleDenom;

  const details = {
    embrasureSteps: true,
    periscopes: true,
    roofCurb: true,
    roofPins: true,
    grassMound: false,
    earthMound: false,
    removableArmor: false,
    separateEmbrasures: false,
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

  const populateBunkCrew = (bunks, wc, washrooms, dutyCrew) => {
    const res = [...dutyCrew];
    for (let bi = 0; bi < bunks.length; bi++) {
      const bk = bunks[bi];
      const tiers = bk.tiers || 3, stepZ = bk.stepZ || 0.56, facing = bk.facing ?? 0;
      for (let l = 0; l < tiers; l++) {
        res.push({
          role: `odpočívající voják (palanda #${bi + 1}-${l + 1})`,
          floor: 'lower', pose: 'resting',
          x: bk.cx, y: bk.cy, zOff: 0.14 + stepZ * l, facing,
        });
      }
    }
    for (const w of wc || []) {
      res.push({ role: 'voják na WC', floor: 'lower', pose: 'sitting_wc', x: w.cx, y: w.cy, facing: w.facing ?? -Math.PI / 2 });
    }
    for (const ws of washrooms || []) {
      res.push({ role: 'voják v umývárně', floor: 'lower', pose: 'washing', x: ws.cx, y: ws.cy, facing: ws.facing ?? Math.PI / 2 });
    }
    return res;
  };

  let cfg;

  if (toObject === 'ts-20') {
    // T-S 20 „Pláň“ — docs/plany/t-s-20/{horni-patro.png, dolni-patro.png} (odolnost II, 27.6 × 12.6 m, 2 patra, 3 zvony: Zk + Zp + Zlk)
    // Authentic cross/T-corridor (longitudinal 0,90 m + rear E/SAS + forward corridor to prow Zp + ear access to Zk/Zlk!), 1,00 m load-bearing RC walls!
    const hFloor = 0.00, hInt = 2.40, hKorpus = 2.40, hRoof = 2.00, hTotal = 4.40, rRoof = 0.36;
    const tBase = 0.50, hLower = 2.40, tSlabLow = 0.50;
    const zBaseBot = -(tBase + hLower + tSlabLow); // -3,40 m
    const zLowerBot = zBaseBot + tBase;            // -2,90 m
    const rawOuter = ensureCCW([
      [-13.8, -3.2], [-13.8, -6.8], [-9.6, -6.8], [-9.6, -11.4],
      [-7.8, -12.6], [+7.8, -12.6], [+9.6, -11.4], [+9.6, -6.8],
      [+13.8, -6.8], [+13.8, -3.2], [+2.6, -1.0], [+2.2, 0.0],
      [-2.2, 0.0], [-2.6, -1.0],
    ]);
    const cornerRadii = [1.5, 1.5, 0.25, 0.35, 0.45, 0.45, 0.35, 0.25, 1.5, 1.5, 0.4, 1.2, 1.2, 0.4];
    // Extended interior cavity includes left Zk ear, front Zp prow chamber, and right Zlk ear — every bell directly reachable!
    const roomPolyCCW = ensureCCW([
      [-8.4, -11.4], [+8.4, -11.4],
      [+8.4, -5.95], [+12.0, -5.95], [+12.0, -4.35], [+8.4, -4.35],
      [+1.1, -4.4], [+1.1, -1.9], [-1.1, -1.9], [-1.1, -4.4],
      [-8.4, -4.35], [-12.0, -4.35], [-12.0, -5.95], [-8.4, -5.95],
    ]);
    const lowerRoomPolyCCW = ensureCCW([
      [-8.4, -11.4], [+8.4, -11.4], [+8.4, -4.4], [-8.4, -4.4],
    ]);
    const embrasures = [
      makeEmbr('L1-L', 'L1', [-9.6, -8.3], [-8.4, -8.3], [-1, 0], hFloor + 1.28, 1.20),
      makeEmbr('TK-L', 'TK', [-9.6, -10.2], [-8.4, -10.2], [-1, 0], hFloor + 1.28, 1.20),
      makeEmbr('L1-R', 'L1', [+9.6, -8.3], [+8.4, -8.3], [+1, 0], hFloor + 1.28, 1.20),
      makeEmbr('TK-R', 'TK', [+9.6, -10.2], [+8.4, -10.2], [+1, 0], hFloor + 1.28, 1.20),
      makeEmbr('LK-L', 'LK', [-3.0, -12.6], [-3.0, -11.4], [0, -1], hFloor + 1.28, 1.20),
      makeEmbr('LK-R', 'LK', [+3.0, -12.6], [+3.0, -11.4], [0, -1], hFloor + 1.28, 1.20),
    ];
    // Interior walls per docs/plany/t-s-20/horni-patro.png (yCorr = -6.05..-6.95, 1,00 m load walls at x=±4.10 & y=-7.45)
    const interiorWalls = [
      // Coaxial 1,00 m transverse load-bearing walls (corridor doorway at y = -6.50)
      { x0: -4.10, y0: -11.38, x1: -4.10, y1: -4.42, t: 1.00, kind: 'load', doors: [{ s: 4.88, w: 0.90, h: 2.00 }] },
      { x0: +4.10, y0: -11.38, x1: +4.10, y1: -4.42, t: 1.00, kind: 'load', doors: [{ s: 4.88, w: 0.90, h: 2.00 }] },
      // Longitudinal 1,00 m load-bearing walls ahead of left & right S casemates
      { x0: -8.38, y0: -7.45, x1: -4.60, y1: -7.45, t: 1.00, kind: 'load', doors: [{ s: 2.85, w: 0.85, h: 2.00 }] },
      { x0: +4.60, y0: -7.45, x1: +8.38, y1: -7.45, t: 1.00, kind: 'load', doors: [{ s: 0.95, w: 0.85, h: 2.00 }] },
      // Center south corridor wall (0,50 m) — SAS armored exit at x=+0.95, side LK bay doors at x=-2.70 & x=+2.70
      { x0: -3.60, y0: -7.20, x1: +3.60, y1: -7.20, t: 0.50, kind: 'secondary', doors: [
        { s: 0.95, w: 0.70, h: 1.90 },
        { s: 4.55, w: 0.85, h: 2.00, armored: true },
        { s: 6.30, w: 0.70, h: 1.90 },
      ] },
      // 90°-broken Entrance E (x=-0.35) | 0,50 m wall with armored door | SAS (x=+0.95)
      { x0: +0.25, y0: -11.38, x1: +0.25, y1: -7.45, t: 0.50, kind: 'secondary', doors: [{ s: 2.25, w: 0.85, h: 2.00, armored: true }] },
      { x0: -1.15, y0: -11.38, x1: -1.15, y1: -7.45, t: 0.35, kind: 'secondary', doors: [] },
      { x0: +1.70, y0: -11.38, x1: +1.70, y1: -7.45, t: 0.35, kind: 'secondary', doors: [] },
      // Front corridor partitions (0,15 m) with T-branch heading north to Zp prow (x = -0.45..+0.45) & open access to Zk/Zlk ears!
      { x0: -8.38, y0: -5.98, x1: -4.60, y1: -5.98, t: 0.15, kind: 'partition', doors: [{ s: 1.25, w: 0.75, h: 1.95 }, { s: 2.85, w: 0.80, h: 1.95 }] },
      { x0: -6.30, y0: -5.98, x1: -6.30, y1: -4.42, t: 0.15, kind: 'partition', doors: [] }, // T (accesses Zk ear!) | SV
      { x0: -1.80, y0: -5.98, x1: -1.80, y1: -4.42, t: 0.30, kind: 'secondary', doors: [] }, // N4 stair east wall
      { x0: -1.80, y0: -5.98, x1: -0.45, y1: -5.98, t: 0.15, kind: 'partition', doors: [{ s: 0.68, w: 0.65, h: 1.85 }] }, // Md4
      { x0: -0.45, y0: -5.98, x1: -0.45, y1: -4.42, t: 0.25, kind: 'secondary', doors: [] }, // Zp corridor west
      { x0: +0.45, y0: -5.98, x1: +0.45, y1: -4.42, t: 0.25, kind: 'secondary', doors: [] }, // Zp corridor east
      { x0: +0.45, y0: -5.98, x1: +3.60, y1: -5.98, t: 0.15, kind: 'partition', doors: [{ s: 0.80, w: 0.75, h: 1.95 }, { s: 2.35, w: 0.75, h: 1.95 }] }, // Upd2 | SVd
      { x0: +2.05, y0: -5.98, x1: +2.05, y1: -4.42, t: 0.15, kind: 'partition', doors: [] },
      { x0: +4.60, y0: -5.98, x1: +8.38, y1: -5.98, t: 0.15, kind: 'partition', doors: [{ s: 1.60, w: 0.75, h: 1.95 }] }, // N3 + Mk (accesses Zlk ear!)
    ];
    // Authentic lower floor coaxial walls per docs/plany/t-s-20/dolni-patro.png (Gr/A+C | Y | Tz+R | P | Um14 | F | L+2WC+B | Up6)
    const lowerWalls = [
      { x0: -4.10, y0: -11.38, x1: -4.10, y1: -4.42, t: 1.00, kind: 'load', doors: [{ s: 4.88, w: 0.90, h: 2.00 }] },
      { x0: +4.10, y0: -11.38, x1: +4.10, y1: -4.42, t: 1.00, kind: 'load', doors: [{ s: 4.88, w: 0.90, h: 2.00 }] },
      { x0: -8.38, y0: -7.45, x1: -4.60, y1: -7.45, t: 1.00, kind: 'load', doors: [{ s: 2.85, w: 0.85, h: 2.00 }] },
      { x0: +4.60, y0: -7.45, x1: +8.38, y1: -7.45, t: 1.00, kind: 'load', doors: [{ s: 0.95, w: 0.85, h: 2.00 }] },
      { x0: -3.60, y0: -7.20, x1: +3.60, y1: -7.20, t: 0.50, kind: 'secondary', doors: [{ s: 1.80, w: 0.80, h: 1.95 }, { s: 5.40, w: 0.80, h: 1.95 }] },
      { x0: -1.80, y0: -5.98, x1: -1.80, y1: -4.42, t: 0.30, kind: 'secondary', doors: [] },
      { x0: -1.80, y0: -5.98, x1: +3.60, y1: -5.98, t: 0.15, kind: 'partition', doors: [{ s: 1.40, w: 0.75, h: 1.95 }, { s: 4.10, w: 0.75, h: 1.95 }] },
      { x0: +0.00, y0: -11.38, x1: +0.00, y1: -7.45, t: 0.35, kind: 'secondary', doors: [] },
    ];
    const interiorRooms = [
      { code: 'S', sub: 'd4-k+2k', x: -6.5, y: -9.4, size: 9.5 },
      { code: 'S', sub: 'd4-k+2k', x: +6.5, y: -9.4, size: 9.5 },
      { code: 'E', x: -0.45, y: -9.5, color: '#f09579' },
      { code: 'SAS', x: +0.98, y: -9.5, color: '#e6b85c' },
      { code: 'Md4', x: -2.4, y: -9.5 },
      { code: 'Md4', x: +2.7, y: -9.5 },
      { code: 'T·Zk', x: -7.35, y: -5.2 },
      { code: 'SV', x: -5.45, y: -5.2 },
      { code: 'N4', sub: 'sch.', x: -2.70, y: -5.2, color: '#d9a441' },
      { code: 'Zp↑', x: 0.0, y: -5.2, size: 7.5, color: '#8fb8d8' },
      { code: 'Upd2', x: +1.25, y: -5.2 },
      { code: 'SVd', x: +2.85, y: -5.2 },
      { code: 'N3·Zlk', x: +6.5, y: -5.2 },
    ];
    const ts20Bunks = [
      { cx: -6.80, cy: -8.60, tiers: 3, len: 1.94, w: 0.80, stepZ: 0.56, facing: 0 },
      { cx: -6.80, cy: -10.20, tiers: 3, len: 1.94, w: 0.80, stepZ: 0.56, facing: 0 },
      { cx: -6.10, cy: -5.20, tiers: 3, len: 1.84, w: 0.80, stepZ: 0.56, facing: 0 },
      { cx: +6.80, cy: -8.60, tiers: 3, len: 1.94, w: 0.80, stepZ: 0.56, facing: Math.PI },
      { cx: +6.80, cy: -10.20, tiers: 3, len: 1.94, w: 0.80, stepZ: 0.56, facing: Math.PI },
      { cx: +6.10, cy: -5.20, tiers: 3, len: 1.84, w: 0.80, stepZ: 0.56, facing: Math.PI },
      { cx: +2.60, cy: -8.40, tiers: 3, len: 1.75, w: 0.78, stepZ: 0.56, facing: 0 },
      { cx: +2.60, cy: -10.20, tiers: 3, len: 1.75, w: 0.78, stepZ: 0.56, facing: 0 },
      { cx: -2.60, cy: -8.40, tiers: 2, len: 1.75, w: 0.78, stepZ: 0.62, facing: 0 },
    ];
    const ts20Wc = [{ cx: +1.00, cy: -10.40, facing: -Math.PI / 2 }];
    const ts20Wash = [{ cx: -2.60, cy: -10.20, facing: Math.PI / 2, troughW: 0.86 }];
    cfg = {
      id: 'to-ts-20', code: 'T-S 20', shortStamp: 'T-S 20 Plan II',
      name: 'TO — T-S 20 „Pláň“ (Zbečník · 2 patra · odolnost II)',
      odolnost: 'II', tFront: 2.25, tSide: 1.20, tRear: 1.20,
      hFloor, hInt, hKorpus, hRoof, hTotal, rRoof,
      twoStory: {
        kind: 'stairs', tBase, hLower, tSlabLow, zBaseBot, zLowerBot,
        opening: { x0: -3.55, y0: -5.88, x1: -1.96, y1: -4.48 },
        lowerRoomPolyCCW, lowerWalls,
        bunks: ts20Bunks, wc: ts20Wc, washrooms: ts20Wash,
      },
      rawOuter, cornerRadii, roomPolyCCW, embrasures,
      interiorWalls, interiorRooms,
      door: { outXY: [-0.45, -12.6], inXY: [-0.45, -11.4], w: 1.00, h: 1.90, sillZ: hFloor + 0.06, dir: [0, -1] },
      bells: [
        { kind: 'Zk (AJ/N)', isCupola: false, x: -10.5, y: -5.15, rOuter: 1.05, rInner: 0.68, hExposed: 1.02 },
        { kind: 'Zp (pozor.)', isCupola: false, x: 0.0, y: -2.85, rOuter: 1.06, rInner: 0.68, hExposed: 1.04 },
        { kind: 'Zlk (AJ/N)', isCupola: false, x: +10.5, y: -5.15, rOuter: 1.05, rInner: 0.68, hExposed: 1.02 },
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
      pinsList: [{ x: -7.2, y: -3.0 }, { x: +7.2, y: -3.0 }, { x: -6.4, y: -11.9 }, { x: +6.4, y: -11.9 }],
      crew: populateBunkCrew(ts20Bunks, ts20Wc, ts20Wash, [
        { role: 'střelec L1 (vlevo)',      x: -6.20, y: -8.30, facing: Math.PI, pose: 'gunner' },
        { role: 'nabíječ L1 (vlevo)',      x: -5.50, y: -8.90, facing: Math.PI, pose: 'loader' },
        { role: 'střelec TK (vlevo)',      x: -6.40, y: -10.20, facing: Math.PI, pose: 'gunner' },
        { role: 'nabíječ TK (vlevo)',      x: -5.50, y: -10.40, facing: Math.PI, pose: 'loader' },
        { role: 'střelec L1 (vpravo)',     x: +6.20, y: -8.30, facing: 0, pose: 'gunner' },
        { role: 'nabíječ L1 (vpravo)',     x: +5.50, y: -8.90, facing: 0, pose: 'loader' },
        { role: 'střelec TK (vpravo)',     x: +6.40, y: -10.20, facing: 0, pose: 'gunner' },
        { role: 'nabíječ TK (vpravo)',     x: +5.50, y: -10.40, facing: 0, pose: 'loader' },
        { role: 'pozorovatel Zk (vlevo)',  x: -10.50, y: -5.15, facing: Math.PI / 2, pose: 'periscope' },
        { role: 'pozorovatel Zp (čelní)',  x: 0.00, y: -2.85, facing: Math.PI / 2, pose: 'periscope' },
        { role: 'pozorovatel Zlk (vpravo)',x: +10.50, y: -5.15, facing: Math.PI / 2, pose: 'periscope' },
        { role: 'velitel srubu (SV)',      x: -5.40, y: -5.10, facing: Math.PI / 2, pose: 'commander' },
        { role: 'velitel směny (SVd)',     x: +2.85, y: -5.15, facing: Math.PI / 2, pose: 'commander' },
        { role: 'strážný SAS',             x: +0.98, y: -9.50, facing: -Math.PI / 2, pose: 'gunner' },
        { role: 'obsluha filtrovny F',     floor: 'lower', x: +1.00, y: -8.20, facing: Math.PI / 2, pose: 'ventilator' },
      ]),
      stampCenter: [0, -7.2], stampBox: [11.0, 2.4],
    };
  } else if (toObject === 'ts-73') {
    // T-S 73 „Polom“ — docs/zdroje/stachelberg/imgy/t-s-73-pudorys.jpg (IV. st., 2× casemate S + Vý shaft + SAS + K2k + Zp + 2× Zlk!)
    const hFloor = 0.50, hInt = 2.40, hKorpus = 2.90, hRoof = 3.50, hTotal = 6.40, rRoof = 0.42;
    const rawOuter = ensureCCW([
      [-15.5, -1.8], [-15.5, -6.6], [-10.4, -6.6], [-10.4, -12.2],
      [+2.2, -12.6], [+4.2, -13.6], [+11.0, -15.4], [+15.5, -14.2],
      [+15.5, -9.4], [+11.4, -7.2], [+11.0, -1.2], [+3.8, 0.0],
      [-0.8, -1.2], [-6.8, -0.8],
    ]);
    const cornerRadii = [2.2, 2.0, 0.25, 0.45, 0.4, 0.35, 1.2, 2.2, 2.0, 0.5, 2.2, 2.2, 0.6, 1.8];
    // Interior cavity follows left S, angled right-rear S, AND all 4 armored bell/cupola chambers!
    const roomPolyCCW = ensureCCW([
      [-9.0, -11.0], [+2.8, -11.2], [+9.6, -13.0],
      [+13.4, -12.6], [+13.6, -10.2], [+10.0, -8.8],
      [+10.0, -5.2], [+9.0, -2.5], [+5.4, -2.5], [+4.6, -5.0],
      [-1.4, -4.8], [-1.4, -2.6], [-5.2, -2.6], [-5.2, -4.8],
      [-9.0, -4.8], [-9.0, -3.4], [-13.4, -3.4], [-13.4, -5.6], [-9.0, -5.6],
    ]);
    // Right-rear embrasure fires obliquely right-rear perpendicular to [+4.2,-13.6]->[+11.0,-15.4] (dir [-0.256, -0.967] -> outward [+0.256, -0.967])
    const embrasures = [
      makeEmbr('L1-L', 'L1', [-10.4, -8.8], [-9.0, -8.8], [-1, 0], hFloor + 1.32, 1.40),
      makeEmbr('LK-L', 'LK', [-10.4, -10.5], [-9.0, -10.5], [-1, 0], hFloor + 1.32, 1.40),
      makeEmbr('L1-R', 'L1', [+7.6, -14.5], [+7.2, -12.36], [+0.256, -0.967], hFloor + 1.32, 1.50),
    ];
    const interiorWalls = [
      // Left 1,00 m load-bearing wall separating Left S from central Vý + SAS
      { x0: -4.20, y0: -10.98, x1: -4.20, y1: -4.82, t: 1.00, kind: 'load', doors: [{ s: 4.40, w: 0.90, h: 2.00 }] },
      { x0: -8.98, y0: -7.50, x1: -4.70, y1: -7.50, t: 1.00, kind: 'load', doors: [{ s: 3.10, w: 0.85, h: 2.00 }] },
      // Right 1,00 m load-bearing wall separating Right-Rear S casemate & right rooms (Udd/Upd2/SV)
      { x0: +3.10, y0: -11.20, x1: +3.10, y1: -5.22, t: 1.00, kind: 'load', doors: [{ s: 3.90, w: 0.90, h: 2.00 }] },
      { x0: +3.60, y0: -8.55, x1: +9.85, y1: -8.55, t: 1.00, kind: 'load', doors: [{ s: 1.35, w: 0.85, h: 2.00 }] },
      // SAS gas-lock north of Vý shaft (x = -2.2..+1.8, y = -6.6..-5.2) + T & oblique corridor to Zp
      { x0: -3.70, y0: -6.75, x1: +2.60, y1: -6.75, t: 0.45, kind: 'secondary', doors: [{ s: 3.15, w: 0.95, h: 2.00, armored: true }] },
      { x0: -1.60, y0: -6.52, x1: -1.60, y1: -4.82, t: 0.25, kind: 'partition', doors: [{ s: 0.85, w: 0.70, h: 1.95 }] },
      // Right-front rooms (SV | Upd2 | Udd) with 0,15 m partitions
      { x0: +3.60, y0: -7.10, x1: +9.90, y1: -7.10, t: 0.15, kind: 'partition', doors: [{ s: 1.50, w: 0.80, h: 1.95 }, { s: 4.50, w: 0.70, h: 1.95 }] },
      { x0: +6.60, y0: -7.10, x1: +6.60, y1: -5.22, t: 0.15, kind: 'partition', doors: [] },
    ];
    const interiorRooms = [
      { code: 'S', sub: 'd4-k+lk', x: -6.6, y: -9.3, size: 9.5 },
      { code: 'S', sub: 'd4-k šikmo', x: +6.7, y: -10.5, size: 9.0 },
      { code: 'Vý', sub: 'šachta', x: -0.55, y: -9.0, color: '#d9a441', size: 9.5 },
      { code: 'SAS', x: +0.50, y: -5.85, color: '#e6b85c' },
      { code: 'Mk', sub: 'K2k', x: -6.6, y: -6.1 },
      { code: 'T', x: -2.65, y: -5.85 },
      { code: 'SV', x: +5.1, y: -6.1 },
      { code: 'Upd2/Udd', x: +8.2, y: -6.1, size: 7.0 },
    ];
    const tBase = 0.50, hLower = 2.40, tSlabLow = 0.50;
    const zLowerBot = hFloor - tSlabLow - hLower;
    const zBaseBot = zLowerBot - tBase;
    const lowerWalls = [
      { x0: -4.20, y0: -10.98, x1: -4.20, y1: -4.82, t: 1.00, kind: 'load', doors: [{ s: 4.40, w: 0.90, h: 2.00 }] },
      { x0: -8.98, y0: -7.50, x1: -4.70, y1: -7.50, t: 1.00, kind: 'load', doors: [{ s: 3.10, w: 0.85, h: 2.00 }] },
      { x0: +3.10, y0: -11.20, x1: +3.10, y1: -5.22, t: 1.00, kind: 'load', doors: [{ s: 3.90, w: 0.90, h: 2.00 }] },
      { x0: +3.60, y0: -8.55, x1: +9.85, y1: -8.55, t: 1.00, kind: 'load', doors: [{ s: 1.35, w: 0.85, h: 2.00 }] },
      { x0: -3.70, y0: -6.75, x1: +2.60, y1: -6.75, t: 0.45, kind: 'secondary', doors: [{ s: 3.15, w: 0.95, h: 2.00, armored: true }] },
    ];
    const ts73Bunks = [
      { cx: -6.80, cy: -8.60, tiers: 3, len: 1.94, w: 0.80, stepZ: 0.56, facing: 0 },
      { cx: -6.80, cy: -10.10, tiers: 3, len: 1.94, w: 0.80, stepZ: 0.56, facing: 0 },
      { cx: -6.80, cy: -5.60, tiers: 3, len: 1.94, w: 0.80, stepZ: 0.56, facing: 0 },
      { cx: +5.20, cy: -6.00, tiers: 3, len: 1.94, w: 0.80, stepZ: 0.56, facing: Math.PI },
      { cx: +7.80, cy: -6.00, tiers: 3, len: 1.94, w: 0.80, stepZ: 0.56, facing: Math.PI },
      { cx: +5.40, cy: -9.80, tiers: 3, len: 1.94, w: 0.80, stepZ: 0.56, facing: Math.PI },
      { cx: +5.40, cy: -11.10, tiers: 3, len: 1.94, w: 0.80, stepZ: 0.56, facing: Math.PI },
    ];
    const ts73Wc = [{ cx: +11.20, cy: -10.60, facing: -Math.PI / 2 }];
    const ts73Wash = [{ cx: +8.20, cy: -10.40, facing: Math.PI / 2, troughW: 0.88 }];
    cfg = {
      id: 'to-ts-73', code: 'T-S 73', shortStamp: 'T-S 73 Polom IV',
      name: 'TO — T-S 73 „Polom“ (Tvrz Stachelberg · 2 patra · odolnost IV)',
      odolnost: 'IV', tFront: 3.50, tSide: 1.40, tRear: 1.40,
      hFloor, hInt, hKorpus, hRoof, hTotal, rRoof,
      twoStory: {
        kind: 'vy', tBase, hLower, tSlabLow, zBaseBot, zLowerBot,
        opening: { x0: -1.80, y0: -10.15, x1: +0.70, y1: -7.75 },
        lowerRoomPolyCCW: roomPolyCCW, lowerWalls,
        bunks: ts73Bunks, wc: ts73Wc, washrooms: ts73Wash,
      },
      rawOuter, cornerRadii, roomPolyCCW, embrasures,
      interiorWalls, interiorRooms,
      vyShaft: { cx: -0.55, cy: -8.95, wX: 3.40, dY: 3.30, doorSide: 'N', dualLift: false },
      door: null,
      bells: [
        { kind: 'Zlk (vlevo)', isCupola: false, x: -11.8, y: -4.5, rOuter: 1.08, rInner: 0.68, hExposed: 1.04 },
        { kind: 'K2k (kopule TK)', isCupola: true, x: -3.2, y: -3.7, rOuter: 1.24, rInner: 0.74, hExposed: 0.96, fireAngleRad: Math.PI * 0.62 },
        { kind: 'Zp (pozor.)', isCupola: false, x: +7.2, y: -3.7, rOuter: 1.08, rInner: 0.68, hExposed: 1.04 },
        { kind: 'Zlk (vpravo)', isCupola: false, x: +11.8, y: -11.2, rOuter: 1.08, rInner: 0.68, hExposed: 1.04 },
      ],
      vents: [{ x: +2.0, y: -9.8 }],
      overhangsX: [{ xWall: -10.4, side: -1, y1: -11.8, y2: -6.8, proj: 1.40 }],
      ditchesX: [{ xWall: -10.4, side: -1, y1: -12.0, y2: -6.7, w: 1.70 }],
      pinsList: [{ x: -8.2, y: -2.0 }, { x: +2.6, y: -2.2 }, { x: -7.5, y: -11.8 }, { x: +8.2, y: -13.8 }],
      crew: populateBunkCrew(ts73Bunks, ts73Wc, ts73Wash, [
        { role: 'střelec L1 (vlevo)',      x: -6.80, y: -8.80, facing: Math.PI, pose: 'gunner' },
        { role: 'nabíječ L1 (vlevo)',      x: -5.60, y: -8.80, facing: Math.PI, pose: 'loader' },
        { role: 'střelec LK (vlevo)',      x: -6.80, y: -10.40, facing: Math.PI, pose: 'gunner' },
        { role: 'nabíječ LK (vlevo)',      x: -5.50, y: -10.20, facing: Math.PI, pose: 'loader' },
        { role: 'střelec L1 (vpravo)',     x: +6.50, y: -10.60, facing: -1.31, pose: 'gunner' },
        { role: 'nabíječ L1 (vpravo)',     x: +5.30, y: -10.20, facing: -1.31, pose: 'loader' },
        { role: 'pozorovatel Zlk (vlevo)', x: -11.80, y: -4.50, facing: Math.PI / 2, pose: 'periscope' },
        { role: 'střelec kopule K2k',      x: -3.20, y: -3.70, facing: Math.PI / 2, pose: 'periscope' },
        { role: 'pozorovatel Zp (čelní)',  x: +7.20, y: -3.70, facing: Math.PI / 2, pose: 'periscope' },
        { role: 'pozorovatel Zlk (vpravo)',x: +11.80, y: -11.20, facing: Math.PI / 2, pose: 'periscope' },
        { role: 'velitel srubu (SV)',      x: +5.10, y: -6.10, facing: Math.PI / 2, pose: 'commander' },
        { role: 'telefonista (T)',         x: -2.65, y: -5.85, facing: Math.PI / 2, pose: 'loader' },
        { role: 'strážný SAS',             x: +0.50, y: -5.85, facing: Math.PI / 2, pose: 'gunner' },
        { role: 'obsluha filtrovny F',     floor: 'lower', x: +1.80, y: -5.60, facing: -Math.PI / 2, pose: 'ventilator' },
      ]),
      stampCenter: [0.0, -8.2], stampBox: [12.0, 2.5],
    };
  } else if (toObject === 'ts-72') {
    // T-S 72 „Chlum“ — docs/zdroje/stachelberg/imgy/t-s-72-pudorys.jpg (IV. st., OR + Sk vlevo, Vý II + SAS uprostřed, pravá kasemata S!)
    const hFloor = 0.50, hInt = 2.40, hKorpus = 2.90, hRoof = 3.50, hTotal = 6.40, rRoof = 0.42;
    const rawOuter = ensureCCW([
      [-11.2, -3.6], [-11.2, -16.8], [-2.0, -18.0], [+6.2, -16.8],
      [+6.2, -9.6], [+11.4, -9.6], [+11.4, -4.4], [+6.2, -4.2],
      [+6.0, 0.0], [-1.6, 0.0], [-2.4, -3.2],
    ]);
    const cornerRadii = [2.6, 2.6, 1.4, 0.45, 0.25, 2.0, 2.0, 0.35, 2.2, 2.2, 0.5];
    // Extended cavity covers OR+Sk, Vý II, S, front Zp prow, and right Zlk ear!
    const roomPolyCCW = ensureCCW([
      [-8.0, -14.8], [+4.8, -14.8],
      [+4.8, -8.4], [+9.6, -8.4], [+9.6, -5.8], [+4.8, -5.8],
      [+4.2, -5.8], [+4.2, -2.2], [+0.8, -2.2], [+0.8, -5.8],
      [-8.0, -5.8],
    ]);
    const embrasures = [
      makeEmbr('L1-R', 'L1', [+6.2, -11.5], [+4.8, -11.5], [+1, 0], hFloor + 1.32, 1.40),
      makeEmbr('TK-R', 'TK', [+6.2, -13.6], [+4.8, -13.6], [+1, 0], hFloor + 1.32, 1.40),
    ];
    const interiorWalls = [
      // 1,00 m load-bearing wall separating OR+Sk (left) from central Vý-II + SAS
      { x0: -3.70, y0: -14.78, x1: -3.70, y1: -5.82, t: 1.00, kind: 'load', doors: [{ s: 2.30, w: 0.90, h: 2.00 }, { s: 6.40, w: 0.85, h: 2.00 }] },
      // 1,00 m load-bearing wall separating central corridor from Right casemate S (firing right towards T-S 71!)
      { x0: +0.55, y0: -14.78, x1: +0.55, y1: -5.82, t: 1.00, kind: 'load', doors: [{ s: 2.60, w: 0.85, h: 2.00 }, { s: 6.60, w: 0.85, h: 2.00 }] },
      // Longitudinal 1,00 m wall above Right casemate S separating S from T/N2/Mk
      { x0: +1.05, y0: -9.85, x1: +4.78, y1: -9.85, t: 1.00, kind: 'load', doors: [{ s: 1.20, w: 0.85, h: 2.00 }] },
      // Partition separating Sk (ammo under OR) from rear Md4/SV
      { x0: -7.98, y0: -11.80, x1: -4.20, y1: -11.80, t: 0.45, kind: 'secondary', doors: [{ s: 2.20, w: 0.80, h: 1.95 }] },
      // SAS enclosure south of Vý-II
      { x0: -3.20, y0: -12.30, x1: +0.05, y1: -12.30, t: 0.45, kind: 'secondary', doors: [{ s: 1.65, w: 0.90, h: 2.00, armored: true }] },
      // Front T / N2 partition above right casemate
      { x0: +1.05, y0: -7.85, x1: +4.78, y1: -7.85, t: 0.15, kind: 'partition', doors: [{ s: 1.40, w: 0.65, h: 1.90 }] },
    ];
    const interiorRooms = [
      { code: 'OR+Sk', sub: 'věž+mun.', x: -5.9, y: -8.8, size: 9.0, color: '#f2d28b' },
      { code: 'Md4·SV', x: -5.9, y: -13.3 },
      { code: 'Vý II', sub: 'šachta', x: -1.55, y: -9.75, color: '#d9a441', size: 9.0 },
      { code: 'SAS', x: -1.55, y: -13.5, color: '#e6b85c' },
      { code: 'S', sub: 'd4-k+2k →', x: +2.9, y: -12.4, size: 9.5 },
      { code: 'T·N2', x: +2.9, y: -8.8 },
      { code: 'Mk·Zp', x: +2.9, y: -6.8 },
    ];
    const tBase = 0.50, hLower = 2.40, tSlabLow = 0.50;
    const zLowerBot = hFloor - tSlabLow - hLower;
    const zBaseBot = zLowerBot - tBase;
    const lowerWalls = [
      { x0: -3.70, y0: -14.78, x1: -3.70, y1: -5.82, t: 1.00, kind: 'load', doors: [{ s: 2.30, w: 0.90, h: 2.00 }, { s: 6.40, w: 0.85, h: 2.00 }] },
      { x0: +0.55, y0: -14.78, x1: +0.55, y1: -5.82, t: 1.00, kind: 'load', doors: [{ s: 2.60, w: 0.85, h: 2.00 }, { s: 6.60, w: 0.85, h: 2.00 }] },
      { x0: +1.05, y0: -9.85, x1: +4.78, y1: -9.85, t: 1.00, kind: 'load', doors: [{ s: 1.20, w: 0.85, h: 2.00 }] },
      { x0: -7.98, y0: -11.80, x1: -4.20, y1: -11.80, t: 0.45, kind: 'secondary', doors: [{ s: 2.20, w: 0.80, h: 1.95 }] },
    ];
    const ts72Bunks = [
      { cx: -6.00, cy: -13.00, tiers: 3, len: 1.94, w: 0.80, stepZ: 0.56, facing: 0 },
      { cx: -6.00, cy: -14.10, tiers: 3, len: 1.94, w: 0.80, stepZ: 0.56, facing: 0 },
      { cx: -6.00, cy: -6.80, tiers: 3, len: 1.94, w: 0.80, stepZ: 0.56, facing: 0 },
      { cx: -6.00, cy: -10.80, tiers: 3, len: 1.94, w: 0.80, stepZ: 0.56, facing: 0 },
      { cx: +2.90, cy: -11.20, tiers: 3, len: 1.94, w: 0.80, stepZ: 0.56, facing: Math.PI },
      { cx: +2.90, cy: -12.60, tiers: 3, len: 1.94, w: 0.80, stepZ: 0.56, facing: Math.PI },
      { cx: +2.90, cy: -14.00, tiers: 3, len: 1.94, w: 0.80, stepZ: 0.56, facing: Math.PI },
      { cx: +2.90, cy: -8.80, tiers: 2, len: 1.94, w: 0.80, stepZ: 0.62, facing: Math.PI },
    ];
    const ts72Wc = [{ cx: +7.40, cy: -7.10, facing: Math.PI }];
    const ts72Wash = [{ cx: +2.90, cy: -6.80, facing: -Math.PI / 2, troughW: 0.88 }];
    cfg = {
      id: 'to-ts-72', code: 'T-S 72', shortStamp: 'T-S 72 Chlum IV',
      name: `TO — T-S 72 „Chlum“ (věž OR ${isRaised ? 'vysunutá' : 'zasunutá'} · 2 patra · odolnost IV)`,
      odolnost: 'IV', tFront: 3.50, tSide: 1.40, tRear: 1.40,
      hFloor, hInt, hKorpus, hRoof, hTotal, rRoof,
      twoStory: {
        kind: 'vy', tBase, hLower, tSlabLow, zBaseBot, zLowerBot,
        opening: { x0: -2.65, y0: -11.00, x1: -0.45, y1: -8.50 },
        lowerRoomPolyCCW: roomPolyCCW, lowerWalls,
        bunks: ts72Bunks, wc: ts72Wc, washrooms: ts72Wash,
      },
      rawOuter, cornerRadii, roomPolyCCW, embrasures,
      interiorWalls, interiorRooms,
      vyShaft: { cx: -1.55, cy: -9.75, wX: 3.10, dY: 3.40, doorSide: 'S', dualLift: false },
      door: null,
      bells: [
        { kind: 'Zp (pozor.)', isCupola: false, x: +2.5, y: -3.6, rOuter: 1.08, rInner: 0.68, hExposed: 1.04 },
        { kind: 'Zlk (vpravo)', isCupola: false, x: +7.8, y: -7.0, rOuter: 1.08, rInner: 0.68, hExposed: 1.04 },
      ],
      turretOR: { x: -6.2, y: -8.6, isRaised },
      vents: [{ x: -2.0, y: -15.4 }],
      overhangsX: [{ xWall: +6.2, side: +1, y1: -16.4, y2: -9.8, proj: 1.40 }],
      ditchesX: [{ xWall: +6.2, side: +1, y1: -16.6, y2: -9.7, w: 1.70 }],
      pinsList: [{ x: -9.4, y: -15.4 }, { x: +4.6, y: -16.0 }, { x: -9.4, y: -5.4 }, { x: +5.0, y: -1.6 }],
      crew: populateBunkCrew(ts72Bunks, ts72Wc, ts72Wash, [
        { role: 'střelec L1 (vpravo)',    x: +2.70, y: -11.50, facing: 0, pose: 'gunner' },
        { role: 'nabíječ L1 (vpravo)',    x: +1.70, y: -11.50, facing: 0, pose: 'loader' },
        { role: 'střelec TK (vpravo)',    x: +2.70, y: -13.60, facing: 0, pose: 'gunner' },
        { role: 'nabíječ TK (vpravo)',    x: +1.70, y: -13.60, facing: 0, pose: 'loader' },
        { role: 'střelec věže OR',        x: -6.20, y: -10.80, facing: Math.PI / 2, pose: 'gunner' },
        { role: 'nabíječ věže OR',        x: -4.90, y: -10.80, facing: Math.PI / 2, pose: 'loader' },
        { role: 'pozorovatel Zp',         x: +2.50, y: -3.60, facing: Math.PI / 2, pose: 'periscope' },
        { role: 'pozorovatel Zlk',        x: +7.80, y: -7.00, facing: Math.PI / 2, pose: 'periscope' },
        { role: 'velitel srubu (SV)',     x: -5.80, y: -13.20, facing: Math.PI / 2, pose: 'commander' },
        { role: 'nosič střeliva (Md4)',   x: -7.10, y: -13.20, facing: 0, pose: 'loader' },
        { role: 'strážný SAS',            x: -1.55, y: -13.50, facing: -Math.PI / 2, pose: 'gunner' },
        { role: 'telefonista (T·N2)',     x: +2.90, y: -8.80, facing: 0, pose: 'loader' },
      ]),
      stampCenter: [-1.8, -10.5], stampBox: [10.0, 2.4],
    };
  } else if (toObject === 'ts-76a') {
    // T-S 76a — kóta 673 Baba (III. st., 2-stupňová dělostřelecká pozorovatelna Zp + Zlk)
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
      makeEmbr('LK-vchod', 'LK', [+2.2, -12.6], [+2.2, -11.2], [0, -1], hFloor + 1.28, 1.40),
    ];
    const interiorWalls = [
      // 1,00 m longitudinal load-bearing wall separating front SV+T+Zp observation bay from rear E+SAS+LK
      { x0: -4.58, y0: -7.10, x1: +4.58, y1: -7.10, t: 1.00, kind: 'load', doors: [{ s: 4.30, w: 0.85, h: 2.00, armored: true }] },
      // 90°-broken Entrance E (x=-1.8) | 0,50 m wall with armored door | SAS (x=-0.3) | 0,50 m wall | LK-vchod bay (x=+2.4)
      { x0: -0.95, y0: -11.18, x1: -0.95, y1: -7.60, t: 0.50, kind: 'secondary', doors: [{ s: 2.05, w: 0.85, h: 2.00, armored: true }] },
      { x0: +0.55, y0: -11.18, x1: +0.55, y1: -7.60, t: 0.50, kind: 'secondary', doors: [{ s: 2.40, w: 0.70, h: 1.90 }] },
      // Front SVd (commander/artillery observer) | 0,15 m partition | T+R (radio/telephone) + stairs to Zlk peak
      { x0: +0.20, y0: -6.60, x1: +0.20, y1: -3.22, t: 0.15, kind: 'partition', doors: [{ s: 1.15, w: 0.70, h: 1.90 }] },
    ];
    const interiorRooms = [
      { code: 'E', x: -2.8, y: -9.5, color: '#f09579' },
      { code: 'SAS', x: -0.2, y: -9.5, color: '#e6b85c' },
      { code: 'LK·Mk', x: +2.6, y: -9.5 },
      { code: 'SVd·Zp', sub: 'pozor.', x: -2.2, y: -4.9 },
      { code: 'T·Ra', sub: 'Zlk ↑', x: +2.4, y: -4.9 },
    ];
    const tBase = 0.50, hLower = 2.40, tSlabLow = 0.50;
    const zLowerBot = hFloor - tSlabLow - hLower;
    const zBaseBot = zLowerBot - tBase;
    const lowerWalls = [
      { x0: -4.58, y0: -7.10, x1: +4.58, y1: -7.10, t: 1.00, kind: 'load', doors: [{ s: 4.30, w: 0.85, h: 2.00 }] },
      { x0: +0.20, y0: -11.18, x1: +0.20, y1: -7.60, t: 0.30, kind: 'secondary', doors: [{ s: 1.80, w: 0.75, h: 1.90 }] },
      { x0: +0.20, y0: -6.60, x1: +0.20, y1: -3.22, t: 0.20, kind: 'partition', doors: [{ s: 1.15, w: 0.70, h: 1.90 }] },
    ];
    const ts76Bunks = [
      { cx: -2.40, cy: -4.40, tiers: 3, len: 1.94, w: 0.80, stepZ: 0.56, facing: 0 },
      { cx: -2.40, cy: -5.70, tiers: 3, len: 1.94, w: 0.80, stepZ: 0.56, facing: 0 },
      { cx: -2.40, cy: -9.40, tiers: 3, len: 1.94, w: 0.80, stepZ: 0.56, facing: 0 },
    ];
    const ts76Wc = [{ cx: +3.40, cy: -10.20, facing: -Math.PI / 2 }];
    const ts76Wash = [{ cx: +1.60, cy: -9.80, facing: -Math.PI / 2, troughW: 0.86 }];
    cfg = {
      id: 'to-ts-76a', code: 'T-S 76a', shortStamp: 'T-S 76a Baba III',
      name: 'TO — T-S 76a Samostatná dělostřelecká pozorovatelna (kóta 673 Baba · 2 patra · III)',
      odolnost: 'III', tFront: 2.75, tSide: 2.00, tRear: 1.40,
      hFloor, hInt, hKorpus, hRoof, hTotal, rRoof,
      twoStory: {
        kind: 'stairs', tBase, hLower, tSlabLow, zBaseBot, zLowerBot,
        opening: { x0: +1.10, y0: -6.20, x1: +3.20, y1: -3.60 },
        lowerRoomPolyCCW: roomPolyCCW, lowerWalls,
        bunks: ts76Bunks, wc: ts76Wc, washrooms: ts76Wash,
      },
      rawOuter, cornerRadii, roomPolyCCW, embrasures,
      interiorWalls, interiorRooms,
      door: { outXY: [-2.0, -12.6], inXY: [-2.0, -11.2], w: 0.96, h: 1.90, sillZ: hFloor + 0.06, dir: [0, -1] },
      steppedUpperTier: { x0: -5.6, x1: +5.6, y0: -11.8, y1: -5.8, hAdd: 1.45 },
      bells: [
        { kind: 'Zp (nižší pozor.)', isCupola: false, x: -2.4, y: -4.6, rOuter: 1.06, rInner: 0.68, hExposed: 1.02 },
        { kind: 'Zlk (6-střílnový vrchol)', isCupola: false, x: +2.2, y: -8.8, rOuter: 1.08, rInner: 0.68, hExposed: 1.06, zOffset: 1.45 },
      ],
      vents: [{ x: +3.2, y: -3.4 }],
      overhangsX: [], ditchesX: [],
      pinsList: [{ x: -5.8, y: -2.6 }, { x: +5.8, y: -2.6 }, { x: -5.8, y: -11.8 }, { x: +5.8, y: -11.8 }],
      crew: populateBunkCrew(ts76Bunks, ts76Wc, ts76Wash, [
        { role: 'dělostřelecký pozorovatel (Zp)', x: -2.40, y: -4.60, facing: Math.PI / 2, pose: 'periscope' },
        { role: 'velitel pozorovatelny (SVd)',     x: -2.20, y: -5.70, facing: Math.PI / 2, pose: 'commander' },
        { role: 'radista / spojař (T·Ra)',         x: +3.80, y: -5.00, facing: Math.PI / 2, pose: 'loader' },
        { role: 'střelec LK (ochrana vchodu)',     x: +2.20, y: -9.80, facing: -Math.PI / 2, pose: 'gunner' },
        { role: 'strážný SAS',                     x: -0.20, y: -9.50, facing: -Math.PI / 2, pose: 'gunner' },
        { role: 'obsluha filtrovny / vchodu',      x: -2.80, y: -9.50, facing: Math.PI / 2, pose: 'ventilator' },
      ]),
      stampCenter: [0, -7.0], stampBox: [8.0, 2.0],
    };
  } else if (toObject === 'ts-80') {
    // T-S 80 — Minometná kopule G/JA (Stachelberg · IV. st. · 2× 120mm B-12 + dutá šachta Vý + SAS + Zlk)
    const hFloor = 0.50, hInt = 2.40, hKorpus = 2.90, hRoof = 3.50, hTotal = 6.40, rRoof = 0.42;
    const rawOuter = ensureCCW([
      [-10.2, -2.6], [-10.2, -11.8], [-6.8, -14.4], [+6.8, -14.4],
      [+10.2, -11.6], [+10.2, -2.8], [+6.4, 0.0], [-6.4, 0.0],
    ]);
    const cornerRadii = [2.2, 2.2, 2.0, 2.0, 2.2, 2.2, 2.2, 2.2];
    const roomPolyCCW = ensureCCW([
      [-6.4, -3.6], [-6.4, -10.8], [+6.4, -10.8], [+6.4, -3.6],
    ]);
    const interiorWalls = [
      // 1,00 m blast wall separating twin-mortar turret pit (left) from Vý shaft + SAS + Zlk access (right)
      { x0: +0.65, y0: -10.78, x1: +0.65, y1: -3.62, t: 1.00, kind: 'load', doors: [{ s: 4.90, w: 0.95, h: 2.00, armored: true }] },
      // SAS + ammo room Md12 partition north of Vý shaft
      { x0: +1.15, y0: -6.45, x1: +6.38, y1: -6.45, t: 0.45, kind: 'secondary', doors: [{ s: 2.35, w: 0.90, h: 2.00, armored: true }] },
    ];
    const interiorRooms = [
      { code: 'G/JA', sub: '2×120mm', x: -3.2, y: -7.2, size: 9.5, color: '#f2d28b' },
      { code: 'Vý', sub: 'šachta', x: +3.75, y: -8.6, color: '#d9a441', size: 9.0 },
      { code: 'SAS·Md12', sub: 'Zlk', x: +3.75, y: -5.0, color: '#e6b85c' },
    ];
    const tBase = 0.50, hLower = 2.40, tSlabLow = 0.50;
    const zLowerBot = hFloor - tSlabLow - hLower;
    const zBaseBot = zLowerBot - tBase;
    const lowerWalls = [
      { x0: +0.65, y0: -10.78, x1: +0.65, y1: -3.62, t: 1.00, kind: 'load', doors: [{ s: 4.90, w: 0.95, h: 2.00, armored: true }] },
      { x0: +1.15, y0: -6.45, x1: +6.38, y1: -6.45, t: 0.45, kind: 'secondary', doors: [{ s: 2.35, w: 0.90, h: 2.00 }] },
    ];
    const ts80Bunks = [
      { cx: -5.40, cy: -4.70, tiers: 3, len: 1.90, w: 0.78, stepZ: 0.56, facing: Math.PI / 2 },
      { cx: -4.25, cy: -4.70, tiers: 3, len: 1.90, w: 0.78, stepZ: 0.56, facing: Math.PI / 2 },
      { cx: -1.95, cy: -4.70, tiers: 3, len: 1.90, w: 0.78, stepZ: 0.56, facing: Math.PI / 2 },
      { cx: -0.80, cy: -4.70, tiers: 3, len: 1.90, w: 0.78, stepZ: 0.56, facing: Math.PI / 2 },
      { cx: -5.40, cy: -9.70, tiers: 3, len: 1.90, w: 0.78, stepZ: 0.56, facing: Math.PI / 2 },
      { cx: -4.25, cy: -9.70, tiers: 3, len: 1.90, w: 0.78, stepZ: 0.56, facing: Math.PI / 2 },
      { cx: -1.95, cy: -9.70, tiers: 3, len: 1.90, w: 0.78, stepZ: 0.56, facing: Math.PI / 2 },
      { cx: -0.80, cy: -9.70, tiers: 3, len: 1.90, w: 0.78, stepZ: 0.56, facing: Math.PI / 2 },
      { cx: -5.30, cy: -7.20, tiers: 3, len: 1.90, w: 0.78, stepZ: 0.56, facing: Math.PI / 2 },
    ];
    const ts80Wc = [{ cx: +5.40, cy: -5.00, facing: Math.PI }];
    const ts80Wash = [{ cx: +2.60, cy: -4.90, facing: -Math.PI / 2, troughW: 0.88 }];
    cfg = {
      id: 'to-ts-80', code: 'T-S 80', shortStamp: 'T-S 80 G/JA IV',
      name: 'TO — T-S 80 Minometná kopule G/JA (2× 120mm B-12 · 2 patra · odolnost IV)',
      odolnost: 'IV', tFront: 3.50, tSide: 3.50, tRear: 3.50,
      hFloor, hInt, hKorpus, hRoof, hTotal, rRoof,
      twoStory: {
        kind: 'vy', tBase, hLower, tSlabLow, zBaseBot, zLowerBot,
        opening: { x0: +2.60, y0: -9.75, x1: +4.90, y1: -7.55 },
        lowerRoomPolyCCW: roomPolyCCW, lowerWalls,
        bunks: ts80Bunks, wc: ts80Wc, washrooms: ts80Wash,
      },
      rawOuter, cornerRadii, roomPolyCCW, embrasures: [],
      interiorWalls, interiorRooms,
      vyShaft: { cx: +3.75, cy: -8.65, wX: 3.20, dY: 3.10, doorSide: 'N', dualLift: false },
      door: null,
      bells: [
        { kind: 'Zlk (AJ/N)', isCupola: false, x: +4.2, y: -5.0, rOuter: 1.08, rInner: 0.68, hExposed: 1.04 },
      ],
      mortarGJA: { x: -3.1, y: -7.2 },
      vents: [{ x: +4.8, y: -11.2 }],
      overhangsX: [], ditchesX: [],
      pinsList: [{ x: -8.2, y: -3.6 }, { x: +8.2, y: -3.6 }, { x: -7.6, y: -11.8 }, { x: +7.6, y: -11.8 }],
      crew: populateBunkCrew(ts80Bunks, ts80Wc, ts80Wash, [
        { role: 'střelec minometu #1 (G/JA)',  x: -5.20, y: -4.70, facing: -0.78, pose: 'gunner' },
        { role: 'nabíječ minometu #1 (G/JA)',  x: -3.10, y: -4.50, facing: -Math.PI / 2, pose: 'loader' },
        { role: 'střelec minometu #2 (G/JA)',  x: -5.20, y: -9.60, facing: +0.78, pose: 'gunner' },
        { role: 'nabíječ minometu #2 (G/JA)',  x: -3.10, y: -9.90, facing: Math.PI / 2, pose: 'loader' },
        { role: 'časovač minometu #1',         x: -0.80, y: -4.70, facing: -2.35, pose: 'loader' },
        { role: 'časovač minometu #2',         x: -0.80, y: -9.60, facing: +2.35, pose: 'loader' },
        { role: 'pozorovatel zvonu Zlk',       x: +4.20, y: -4.90, facing: Math.PI / 2, pose: 'periscope' },
        { role: 'velitel kopule (SV)',         x: +2.20, y: -4.90, facing: Math.PI, pose: 'commander' },
        { role: 'strážný SAS',                 x: +5.50, y: -5.00, facing: Math.PI, pose: 'gunner' },
        { role: 'obsluha výtahu Vý',           x: +1.80, y: -8.80, facing: 0, pose: 'loader' },
        { role: 'obsluha filtrovny / strojovny', floor: 'lower', x: -0.75, y: -7.20, facing: Math.PI, pose: 'ventilator' },
        { role: 'strojník výtahu (Vý)',         floor: 'lower', x: +1.65, y: -8.65, facing: 0, pose: 'commander' },
      ]),
      stampCenter: [0, -7.2], stampBox: [10.0, 2.4],
    };
  } else if (toObject === 'mjs-13a') {
    // MJ-S 13a „Hrádek“ — docs/plany/mj-s-13a/horni-patro-prazskacara.jpg (Šatov · III. st.)
    // Continuous open 3-howitzer Y hall + separate left L1 casemate + MASSIVE 1,00 m longitudinal corridor wall with 3 doorways!
    const hFloor = 0.50, hInt = 2.90, hKorpus = 3.40, hRoof = 2.50, hTotal = 5.90, rRoof = 0.40;
    const rawOuter = ensureCCW([
      [-17.8, -4.6], [-17.8, -9.2], [-12.2, -11.8], [+12.6, -12.6],
      [+17.8, -9.0], [+17.8, -4.2],
      [+12.0, -2.0], [+8.2, -0.2], [+7.4, -1.8],
      [+2.8, 0.0], [+2.0, -1.6],
      [-2.6, 0.0], [-3.4, -1.6],
      [-8.0, -0.4], [-11.4, -2.6],
    ]);
    const cornerRadii = [2.2, 2.0, 0.8, 0.8, 2.0, 2.2, 0.4, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 0.4, 0.4];
    // Extended cavity opens directly into left & right Zlk wing bell chambers!
    const roomPolyCCW = ensureCCW([
      [-11.0, -10.4], [+11.4, -10.4],
      [+11.4, -8.2], [+15.6, -8.2], [+15.6, -5.6], [+11.4, -5.6],
      [+11.4, -4.0], [-11.0, -4.0],
      [-11.0, -5.2], [-15.6, -5.2], [-15.6, -7.2], [-11.0, -7.2],
    ]);
    const uxS = Math.sin(0.42), uyS = Math.cos(0.42);
    const embrasures = [
      makeEmbr('Y-1', 'Y', [-5.7, -1.0], [-5.7, -4.0], [uxS, uyS], hFloor + 1.50, 2.75),
      makeEmbr('Y-2', 'Y', [-0.3, -0.8], [-0.3, -4.0], [uxS, uyS], hFloor + 1.50, 2.75),
      makeEmbr('Y-3', 'Y', [+5.1, -0.9], [+5.1, -4.0], [uxS, uyS], hFloor + 1.50, 2.75),
      makeEmbr('L1-vchod', 'L1', [-9.7, -1.5], [-9.4, -4.0], [-0.55, 0.83], hFloor + 1.45, 2.40),
    ];
    const interiorWalls = [
      // MASSIVE 1,00 m longitudinal load-bearing wall separating continuous 3×Y artillery hall from rear rooms (3 armored doorways!)
      { x0: -10.98, y0: -7.55, x1: +11.38, y1: -7.55, t: 1.00, kind: 'load', doors: [
        { s: 5.30, w: 0.95, h: 2.10, armored: true },
        { s: 10.70, w: 0.95, h: 2.10, armored: true },
        { s: 16.20, w: 0.95, h: 2.10, armored: true },
      ] },
      // Separate left L1/LK casemate separated by 1,00 m blast wall from 3×Y hall!
      { x0: -8.00, y0: -7.05, x1: -8.00, y1: -4.02, t: 1.00, kind: 'load', doors: [{ s: 1.50, w: 0.85, h: 2.00 }] },
      // Short structural piers (1,15 m long) between howitzers 1.Y / 2.Y / 3.Y (keeping the 3×Y hall continuously open!)
      { x0: -2.95, y0: -5.25, x1: -2.95, y1: -4.02, t: 0.65, kind: 'secondary', doors: [] },
      { x0: +2.45, y0: -5.25, x1: +2.45, y1: -4.02, t: 0.65, kind: 'secondary', doors: [] },
      // Rear row bays (behind 1,00 m wall): E+SAS (left) | Two-flight stairs | SVd+T (center) | Md10 ready ammo (right)
      { x0: -7.60, y0: -10.38, x1: -7.60, y1: -8.05, t: 0.50, kind: 'secondary', doors: [{ s: 1.15, w: 0.90, h: 2.05, armored: true }] },
      { x0: -4.80, y0: -10.38, x1: -4.80, y1: -8.05, t: 0.50, kind: 'secondary', doors: [] },
      { x0: +2.20, y0: -10.38, x1: +2.20, y1: -8.05, t: 0.50, kind: 'secondary', doors: [{ s: 1.15, w: 0.85, h: 2.00 }] },
      { x0: -1.40, y0: -10.38, x1: -1.40, y1: -8.05, t: 0.15, kind: 'partition', doors: [{ s: 1.15, w: 0.70, h: 1.95 }] },
    ];
    const interiorRooms = [
      { code: 'L1·LK', x: -9.6, y: -5.6 },
      { code: '1.Y (10cm)', x: -5.6, y: -5.7, size: 8.5 },
      { code: '2.Y (10cm)', x: -0.3, y: -5.7, size: 8.5 },
      { code: '3.Y (10cm)', x: +5.2, y: -5.7, size: 8.5 },
      { code: 'E+SAS', x: -9.3, y: -9.2, color: '#e6b85c' },
      { code: 'SCH', sub: 'dolů', x: -6.2, y: -9.2, color: '#d9a441' },
      { code: 'SVd', x: -3.1, y: -9.2 },
      { code: 'T·Kanc.', x: +0.4, y: -9.2 },
      { code: 'Md10 · Zlk', x: +6.8, y: -9.2 },
    ];
    const tBase = 0.50, hLower = 2.40, tSlabLow = 0.50;
    const zLowerBot = hFloor - tSlabLow - hLower;
    const zBaseBot = zLowerBot - tBase;
    const lowerWalls = [
      { x0: -10.98, y0: -7.55, x1: +11.38, y1: -7.55, t: 1.00, kind: 'load', doors: [
        { s: 5.30, w: 0.95, h: 2.05 },
        { s: 10.70, w: 0.95, h: 2.05 },
        { s: 16.20, w: 0.95, h: 2.05 },
      ] },
      { x0: -8.00, y0: -7.05, x1: -8.00, y1: -4.02, t: 1.00, kind: 'load', doors: [{ s: 1.50, w: 0.85, h: 2.00 }] },
      { x0: -2.95, y0: -7.05, x1: -2.95, y1: -4.02, t: 0.65, kind: 'secondary', doors: [{ s: 1.50, w: 0.85, h: 2.00 }] },
      { x0: +2.45, y0: -7.05, x1: +2.45, y1: -4.02, t: 0.65, kind: 'secondary', doors: [{ s: 1.50, w: 0.85, h: 2.00 }] },
      { x0: -4.80, y0: -10.38, x1: -4.80, y1: -8.05, t: 0.50, kind: 'secondary', doors: [{ s: 1.15, w: 0.85, h: 2.00 }] },
      { x0: +2.20, y0: -10.38, x1: +2.20, y1: -8.05, t: 0.50, kind: 'secondary', doors: [{ s: 1.15, w: 0.85, h: 2.00 }] },
    ];
    const mjsBunks = [];
    const addMjsRow = (xs, y, tiers = 3) => xs.forEach(x => mjsBunks.push({ cx: x, cy: y, tiers, len: 1.90, w: 0.78, stepZ: 0.56, facing: Math.PI / 2 }));
    addMjsRow([-10.10, -9.05], -5.50);
    addMjsRow([-6.90, -5.85, -4.80, -3.75], -5.50);
    addMjsRow([-2.00, -0.95, +0.10, +1.15], -5.50);
    addMjsRow([+3.50, +4.55, +5.60, +6.65, +7.70, +8.75, +9.80, +10.80], -5.50);
    addMjsRow([-3.95, -2.90, -1.85, -0.80, +0.25, +1.30], -9.20);
    addMjsRow([+3.10, +4.15, +5.20, +6.25, +7.30], -9.20);
    mjsBunks[mjsBunks.length - 1].tiers = 2;
    const mjsWc = [{ cx: +10.50, cy: -9.20, facing: Math.PI }];
    const mjsWash = [{ cx: +9.45, cy: -9.20, facing: -Math.PI / 2, troughW: 0.86 }];
    const mjsDuty = [];
    for (const [bi, hx] of [[-5.7, 0], [-0.3, 1], [+5.1, 2]]) {
      mjsDuty.push({ role: `střelec ${hx + 1}.Y (10cm)`, floor: 'upper', x: bi - 1.25, y: -6.65, facing: Math.PI / 2, pose: 'gunner' });
      mjsDuty.push({ role: `nabíječ ${hx + 1}.Y #1`, floor: 'upper', x: bi - 0.50, y: -6.40, facing: Math.PI / 2, pose: 'loader' });
      mjsDuty.push({ role: `nabíječ ${hx + 1}.Y #2`, floor: 'upper', x: bi + 0.50, y: -6.20, facing: Math.PI / 2, pose: 'loader' });
      mjsDuty.push({ role: `časovač ${hx + 1}.Y`, floor: 'upper', x: bi + 1.35, y: -6.10, facing: Math.PI / 2, pose: 'gunner' });
      mjsDuty.push({ role: `velitel děla ${hx + 1}.Y`, floor: 'upper', x: bi - 0.10, y: -6.95, facing: Math.PI / 2, pose: 'commander' });
      mjsDuty.push({ role: `podavač munice ${hx + 1}.Y`, floor: 'upper', x: bi + 0.65, y: -6.85, facing: Math.PI / 2, pose: 'loader' });
    }
    mjsDuty.push(
      { role: 'střelec L1-vchod', floor: 'upper', x: -9.60, y: -5.90, facing: 2.1, pose: 'gunner' },
      { role: 'nabíječ L1-vchod', floor: 'upper', x: -10.30, y: -6.20, facing: 2.1, pose: 'loader' },
      { role: 'strážný L1·LK', floor: 'upper', x: -8.90, y: -6.50, facing: Math.PI / 2, pose: 'gunner' },
      { role: 'pozorovatel Zlk (vlevo)', floor: 'upper', x: -14.00, y: -6.20, facing: Math.PI / 2, pose: 'periscope' },
      { role: 'podavač Zlk (vlevo)', floor: 'upper', x: -12.60, y: -6.20, facing: Math.PI, pose: 'loader' },
      { role: 'pozorovatel Zlk (vpravo)', floor: 'upper', x: +14.00, y: -6.80, facing: Math.PI / 2, pose: 'periscope' },
      { role: 'podavač Zlk (vpravo)', floor: 'upper', x: +12.60, y: -6.80, facing: 0, pose: 'loader' },
      { role: 'strážný vchodu E+SAS #1', floor: 'upper', x: -9.60, y: -9.00, facing: -Math.PI / 2, pose: 'gunner' },
      { role: 'strážný SAS #2', floor: 'upper', x: -8.50, y: -9.30, facing: Math.PI, pose: 'loader' },
      { role: 'velitel srubu (SVd)', floor: 'upper', x: -3.20, y: -9.20, facing: Math.PI / 2, pose: 'commander' },
      { role: 'zástupce velitele (SVd)', floor: 'upper', x: -2.20, y: -9.20, facing: Math.PI / 2, pose: 'commander' },
      { role: 'dělostřelecký návodčí', floor: 'upper', x: -0.20, y: -9.20, facing: Math.PI / 2, pose: 'loader' },
      { role: 'telefonista (T·Kanc.)', floor: 'upper', x: +0.90, y: -9.20, facing: Math.PI / 2, pose: 'loader' },
      { role: 'náčelník muničního skladiště', floor: 'upper', x: +5.20, y: -9.20, facing: 0, pose: 'commander' },
      { role: 'podavač Md10', floor: 'upper', x: +7.40, y: -9.20, facing: 0, pose: 'loader' },
      { role: 'obsluha filtrovny / strojovny', floor: 'lower', x: -9.40, y: -9.20, facing: Math.PI, pose: 'ventilator' },
    );
    cfg = {
      id: 'to-mjs-13a', code: 'MJ-S 13a', shortStamp: 'MJ-S 13a Hradek III',
      name: 'TO — MJ-S 13a „Hrádek“ (Izolovaný dělostřelecký srub · 2 patra · Šatov · III)',
      odolnost: 'III', tFront: 2.75, tSide: 1.50, tRear: 1.50,
      hFloor, hInt, hKorpus, hRoof, hTotal, rRoof,
      twoStory: {
        kind: 'stairs', tBase, hLower, tSlabLow, zBaseBot, zLowerBot,
        opening: { x0: -7.15, y0: -10.15, x1: -5.25, y1: -8.25 },
        lowerRoomPolyCCW: roomPolyCCW, lowerWalls,
        bunks: mjsBunks, wc: mjsWc, washrooms: mjsWash,
      },
      rawOuter, cornerRadii, roomPolyCCW, embrasures,
      interiorWalls, interiorRooms,
      stair: { x0: -7.25, y0: -10.25, x1: -5.15, y1: -8.15 },
      door: { outXY: [-13.5, -11.2], inXY: [-11.0, -8.8], w: 1.20, h: 2.05, sillZ: hFloor + 0.06, dir: [-0.5, -0.86] },
      bells: [
        { kind: 'Zlk (vlevo)', isCupola: false, x: -14.0, y: -6.2, rOuter: 1.06, rInner: 0.68, hExposed: 1.02 },
        { kind: 'Zlk (vpravo)', isCupola: false, x: +14.0, y: -6.8, rOuter: 1.06, rInner: 0.68, hExposed: 1.02 },
      ],
      vents: [{ x: -4.0, y: -11.0 }, { x: +4.0, y: -11.0 }],
      frontOverhangY: { x1: -11.5, x2: +12.5, yWall: -1.6, sideY: +1, proj: 2.8 },
      frontDitchY: { x0: -10.5, x1: +11.5, y0: -1.5, y1: +2.0 },
      overhangsX: [], ditchesX: [],
      pinsList: [{ x: -10.5, y: -11.2 }, { x: +10.5, y: -11.2 }, { x: -12.6, y: -4.2 }, { x: +12.6, y: -4.2 }],
      crew: populateBunkCrew(mjsBunks, mjsWc, mjsWash, mjsDuty),
      stampCenter: [0, -7.2], stampBox: [13.0, 2.5],
      frontHeroCamera: true,
    };
  } else if (toObject === 'ks-14') {
    // K-S 14 „U cihelny“ — docs/plany/k-s-14/{horni-patro.jpg, dolni-patro.jpg, strecha.jpg} (odolnost III, 28,3 × 15,4 m, 2 patra, 2 zvony: ZD + ZN)
    const hFloor = 0.00, hInt = 2.40, hKorpus = 2.40, hRoof = 2.50, hTotal = 4.90, rRoof = 0.40;
    const tBase = 0.55, hLower = 2.40, tSlabLow = 0.50;
    const zBaseBot = -(tBase + hLower + tSlabLow); // -3,45 m
    const zLowerBot = zBaseBot + tBase;            // -2,90 m
    const arcPts = (cx, cy, r, deg0, deg1, n = 10) => {
      const out = [];
      for (let i = 0; i <= n; i++) {
        const a = ((deg0 + (deg1 - deg0) * (i / n)) * Math.PI) / 180;
        out.push([+(cx + r * Math.cos(a)).toFixed(3), +(cy + r * Math.sin(a)).toFixed(3)]);
      }
      return out;
    };
    const zdArc = arcPts(-10.9, -3.55, 3.25, 92, 236, 10);
    const znArc = arcPts(+10.8, -7.00, 3.25, -92, +62, 10);
    const rawOuter = ensureCCW([
      ...zdArc,
      [-10.6, -5.9], [-8.8, -6.4],
      [-8.8, -7.22], [-8.45, -7.22], [-8.45, -8.78], [-8.8, -8.78], [-8.8, -11.5],
      [-4.2, -13.1], [-3.6, -12.2], [-0.9, -12.2], [-0.1, -13.1], [+2.8, -13.1],
      [+8.4, -8.5], [+9.9, -9.2],
      ...znArc,
      [+4.9, 0.0],
    ]);
    const cornerRadii = [
      ...zdArc.map(() => 0.08),
      0.40, 0.25, 0.08, 0.08, 0.08, 0.08, 0.35,
      0.30, 0.20, 0.20, 0.30, 0.35, 0.25, 0.40,
      ...znArc.map(() => 0.08),
      0.50,
    ];
    const roomPolyCCW = ensureCCW([
      [-7.5, -10.8], [-4.2, -11.7], [-3.6, -11.0], [-0.9, -11.0], [+0.2, -11.7],
      [+2.4, -11.7], [+7.3, -7.9], [+11.4, -7.9], [+11.4, -6.1], [+7.8, -6.1],
      [+4.6, -2.7], [-7.5, -2.7], [-11.5, -2.6], [-11.5, -4.6], [-7.5, -5.6],
    ]);
    const lowerRoomPolyCCW = ensureCCW([
      [-7.5, -10.8], [+2.4, -11.7], [+7.3, -7.9], [+4.6, -2.7], [-7.5, -2.7],
    ]);
    const mkSteelLK = (id, outXY, inXY, fireDir, z) => makeEmbr(id, 'LK', outXY, inXY, fireDir, z, 1.15);
    const embrasures = [
      makeEmbr('L1-L',  'L1', [-8.45, -8.0], [-7.5, -8.0], [-1, 0], hFloor + 1.28, 0.95),
      makeEmbr('M-L',   'TK', [-8.8, -10.2], [-7.5, -10.2], [-1, 0], hFloor + 1.28, 1.30),
      mkSteelLK('LK-L0', [-9.65, -5.96], [-9.20, -5.18], [-0.46, -0.89], hFloor + 1.23),
      mkSteelLK('LK-L',  [-2.75, -12.2], [-2.75, -11.0], [0, -1], hFloor + 1.43),
      mkSteelLK('LK-R',  [-0.50, -12.65], [-0.50, -11.50], [-0.747, -0.664], hFloor + 1.43),
      makeEmbr('M-R',   'TK', [+4.48, -11.72], [+3.66, -10.72], [+0.635, -0.773], hFloor + 1.28, 1.30),
      makeEmbr('L1-R',  'L1', [+6.27, -10.25], [+5.45, -9.25], [+0.635, -0.773], hFloor + 1.28, 1.30),
      mkSteelLK('LK-R0', [+9.15, -8.85], [+9.05, -7.90], [-0.30, -0.95], hFloor + 1.20),
    ];
    const interiorWalls = [
      // Coaxial 1,00 m transverse load-bearing walls (non-orthogonal angled walls per TO fortification standard)
      { x0: -3.80, y0: -12.00, x1: -3.80, y1: -2.75, t: 1.00, kind: 'load', doors: [{ s: 6.05, w: 0.90, h: 2.00 }] },
      { x0: +1.80, y0: -6.55, x1: +1.80, y1: -2.75, t: 1.00, kind: 'load', doors: [{ s: 0.70, w: 0.90, h: 2.00 }] },
      { x0: +0.35, y0: -11.90, x1: +1.80, y1: -6.55, t: 1.00, kind: 'load', doors: [{ s: 4.55, w: 0.90, h: 2.00 }] },
      // Longitudinal corridor walls separating front utility rooms from rear casemates & SAS/Vý
      { x0: -7.45, y0: -6.55, x1: -4.30, y1: -6.55, t: 0.60, kind: 'secondary', doors: [{ s: 1.85, w: 0.85, h: 2.00 }] },
      { x0: -3.30, y0: -6.55, x1: +1.30, y1: -6.55, t: 0.55, kind: 'secondary', doors: [{ s: 2.30, w: 0.90, h: 2.00, armored: true }] },
      { x0: +2.30, y0: -6.55, x1: +7.80, y1: -8.30, t: 0.60, kind: 'secondary', doors: [{ s: 2.80, w: 0.85, h: 2.00 }] },
      // Front corridor partitions (WC/Umývárna/Mk | Sklad proviantu/Schody | T/SV/Md4)
      { x0: -7.45, y0: -5.30, x1: -4.30, y1: -5.30, t: 0.15, kind: 'partition', doors: [{ s: 1.60, w: 0.75, h: 1.95 }] },
      { x0: -3.30, y0: -5.30, x1: -0.70, y1: -5.30, t: 0.15, kind: 'partition', doors: [{ s: 1.30, w: 0.75, h: 1.95 }] },
      { x0: +3.85, y0: -6.80, x1: +4.65, y1: -2.90, t: 0.25, kind: 'partition', doors: [{ s: 1.60, w: 0.80, h: 1.95 }] },
      // Rear SAS & Vý angled divider wall
      { x0: -0.95, y0: -11.80, x1: -0.15, y1: -6.85, t: 0.40, kind: 'secondary', doors: [{ s: 2.80, w: 0.80, h: 1.95 }] },
    ];
    const lowerWalls = [
      { x0: -3.80, y0: -11.80, x1: -3.80, y1: -2.75, t: 1.00, kind: 'load', doors: [{ s: 5.85, w: 0.90, h: 2.00 }] },
      { x0: +1.80, y0: -6.55, x1: +1.80, y1: -2.75, t: 1.00, kind: 'load', doors: [{ s: 0.70, w: 0.90, h: 2.00 }] },
      { x0: +0.35, y0: -11.70, x1: +1.80, y1: -6.55, t: 1.00, kind: 'load', doors: [{ s: 4.35, w: 0.90, h: 2.00 }] },
      { x0: -7.45, y0: -6.55, x1: +1.30, y1: -6.55, t: 0.50, kind: 'secondary', doors: [{ s: 2.10, w: 0.80, h: 1.95 }, { s: 6.20, w: 0.80, h: 1.95 }] },
      { x0: +2.30, y0: -6.55, x1: +7.40, y1: -8.10, t: 0.50, kind: 'secondary', doors: [{ s: 2.60, w: 0.80, h: 1.95 }] },
    ];
    const interiorRooms = [
      { code: 'S', sub: 'L1+M', x: -5.8, y: -9.3, size: 9.5 },
      { code: 'S', sub: 'L1+M', x: +4.4, y: -9.6, size: 9.5 },
      { code: 'SAS·Vý', x: -0.25, y: -9.6, color: '#e6b85c' },
      { code: 'E', x: -9.8, y: -4.2, color: '#f09579' },
      { code: 'WC·Mk', x: -5.8, y: -4.0 },
      { code: 'Prov.', x: -2.0, y: -4.0 },
      { code: 'Schody', x: +0.35, y: -3.9, color: '#d9a441' },
      { code: 'T·SV', x: +4.8, y: -4.8 },
    ];
    const ks14Bunks = [
      { cx: -6.00, cy: -8.20, tiers: 3, len: 1.94, w: 0.80, stepZ: 0.56, facing: 0 },
      { cx: -6.00, cy: -9.60, tiers: 3, len: 1.94, w: 0.80, stepZ: 0.56, facing: 0 },
      { cx: -5.60, cy: -4.00, tiers: 3, len: 1.90, w: 0.80, stepZ: 0.56, facing: 0 },
      { cx: -2.00, cy: -4.00, tiers: 3, len: 1.90, w: 0.80, stepZ: 0.56, facing: 0 },
      { cx: +3.60, cy: -4.40, tiers: 3, len: 1.90, w: 0.80, stepZ: 0.56, facing: Math.PI },
      { cx: +3.60, cy: -5.70, tiers: 3, len: 1.90, w: 0.80, stepZ: 0.56, facing: Math.PI },
      { cx: +3.00, cy: -8.80, tiers: 3, len: 1.88, w: 0.78, stepZ: 0.56, facing: Math.PI },
      { cx: +3.00, cy: -10.10, tiers: 3, len: 1.88, w: 0.78, stepZ: 0.56, facing: Math.PI },
      { cx: -1.80, cy: -8.20, tiers: 2, len: 1.80, w: 0.78, stepZ: 0.62, facing: 0 },
    ];
    const ks14Wc = [{ cx: -5.60, cy: -5.50, facing: -Math.PI / 2 }];
    const ks14Wash = [{ cx: -2.00, cy: -5.50, facing: -Math.PI / 2, troughW: 0.86 }];
    cfg = {
      id: 'to-ks-14', code: 'K-S 14', shortStamp: 'K-S 14 Cihelna III',
      name: 'TO — K-S 14 „U cihelny“ (Králíky · 2 patra · odolnost III)',
      odolnost: 'III', tFront: 2.75, tSide: 1.30, tRear: 1.25,
      hFloor, hInt, hKorpus, hRoof, hTotal, rRoof,
      twoStory: {
        kind: 'stairs', tBase, hLower, tSlabLow, zBaseBot, zLowerBot,
        opening: { x0: -0.60, y0: -4.90, x1: +1.30, y1: -2.85 },
        lowerRoomPolyCCW, lowerWalls,
        bunks: ks14Bunks, wc: ks14Wc, washrooms: ks14Wash,
      },
      rawOuter, cornerRadii, roomPolyCCW, embrasures,
      interiorWalls, interiorRooms,
      door: { outXY: [-1.75, -12.2], inXY: [-1.75, -11.0], w: 1.00, h: 1.90, sillZ: hFloor + 0.06, dir: [0, -1], noWingWall: true, fullPorchApron: [-4.25, -13.15, -0.05, -12.16] },
      grenadeChute: { outXY: [-4.85, -12.87], inXY: [-4.85, -11.45], zOut: hFloor + 0.56, zIn: hFloor + 1.08, r: 0.105 },
      bells: [
        { kind: 'ZD (TK vz.37)', isCupola: false, x: -10.9, y: -3.55, rOuter: 1.08, rInner: 0.68, hExposed: 1.06 },
        { kind: 'ZN (LK vz.26)', isCupola: false, x: +10.8, y: -7.00, rOuter: 1.04, rInner: 0.66, hExposed: 1.00 },
      ],
      vents: [],
      overhangsX: [],
      roofRawOuter: ensureCCW([
        ...zdArc,
        [-11.0, -5.6], [-8.8, -11.5], [-4.2, -13.1],
        [+2.8, -13.1], [+8.9, -9.3],
        ...znArc,
        [+4.9, 0.0],
      ]),
      roofCornerRadii: [
        ...zdArc.map(() => 0.08),
        0.50, 0.35, 0.30, 0.30, 0.50,
        ...znArc.map(() => 0.08),
        0.50,
      ],
      roofWallTexts: [
        { p0: [-4.2, -13.1], p1: [+2.8, -13.1], text: 'BYLI JSME A BUDEM!', maxHeightM: 0.44 },
        { p0: [+2.8, -13.1], p1: [+8.9, -9.3], text: 'VYTRVÁME!', maxHeightM: 0.44 },
      ],
      footingChains: [
        [[-8.8, -6.40], [-8.8, -7.22]],
        [[-8.8, -8.78], [-8.8, -11.5], [-4.2, -13.1], [-3.6, -12.2], [-0.9, -12.2], [-0.1, -13.1], [+2.8, -13.1], [+8.4, -8.5]],
      ],
      lowerThickeningChains: [
        [[-8.8, -6.40], [-8.8, -7.22]],
        [[-8.8, -8.78], [-8.8, -11.5], [-4.2, -13.1], [-3.6, -12.2], [-0.9, -12.2], [-0.1, -13.1], [+2.8, -13.1]],
      ],
      ditchesX: [],
      angledDitches: [
        {
          pRear: [-8.8, -11.5], pFront: [-8.8, -5.7], nOut: [-1, 0], w: 3.50, lipT: 0.95, chamfer: 0.36,
          noFrontLip: true, zRimOverride: hFloor,
          l1Recess: { y0: -8.78, y1: -7.22, xOut: -8.80, xIn: -8.43, zBot: hFloor - 0.35, zTop: hFloor + 1.88 },
        },
        {
          pRear: [+2.8, -13.1], pFront: [+8.4, -8.5], nOut: [0.635, -0.773], w: 3.15, lipT: 0.95, chamfer: 0.36,
          noFrontLip: true, zRimOverride: hFloor, frontWallExtend: 1.45,
          mortarHood: { u0: 2.30, u1: 4.50, proj: 0.72 },
        },
      ],
      pinsList: [{ x: -6.8, y: -1.4 }, { x: +4.0, y: -1.4 }, { x: -7.8, y: -11.3 }, { x: +2.0, y: -12.3 }],
      crew: populateBunkCrew(ks14Bunks, ks14Wc, ks14Wash, [
        { role: 'střelec L1 (vlevo)',      x: -5.40, y: -8.00, facing: Math.PI, pose: 'gunner' },
        { role: 'nabíječ L1 (vlevo)',      x: -4.70, y: -8.50, facing: Math.PI, pose: 'loader' },
        { role: 'střelec M (vlevo)',       x: -5.60, y: -10.20, facing: Math.PI, pose: 'gunner' },
        { role: 'střelec LK-R (týl)',      x: -2.75, y: -9.80, facing: -Math.PI / 2, pose: 'gunner' },
        { role: 'střelec M (vpravo)',      x: +2.50, y: -9.80, facing: -0.88, pose: 'gunner' },
        { role: 'nabíječ M (vpravo)',      x: +2.45, y: -8.90, facing: -0.88, pose: 'loader' },
        { role: 'střelec L1 (vpravo)',     x: +4.10, y: -8.20, facing: -0.88, pose: 'gunner' },
        { role: 'pozorovatel ZD (vlevo)',  x: -10.50, y: -3.55, facing: Math.PI / 2, pose: 'periscope' },
        { role: 'pozorovatel ZN (vpravo)', x: +10.40, y: -7.00, facing: Math.PI / 2, pose: 'periscope' },
        { role: 'velitel srubu (SV)',      x: +5.40, y: -4.80, facing: Math.PI / 2, pose: 'commander' },
        { role: 'telefonista (T)',         x: -6.40, y: -4.00, facing: Math.PI / 2, pose: 'loader' },
        { role: 'zásobovač (Prov.)',       x: -2.00, y: -4.00, facing: Math.PI / 2, pose: 'loader' },
        { role: 'strážný SAS',             x: +0.35, y: -8.20, facing: -Math.PI / 2, pose: 'gunner' },
        { role: 'podavač (Up)',            x: +2.90, y: -4.50, facing: Math.PI / 2, pose: 'loader' },
        { role: 'obsluha filtrovny F',     floor: 'lower', x: -1.80, y: -9.60, facing: -Math.PI / 2, pose: 'ventilator' },
      ]),
      stampCenter: [-0.5, -7.8], stampBox: [11.5, 2.4],
    };
  } else if (toObject === 'ks-15') {
    // K-S 15 „U Lípy“ — docs/plany/k-s-15/horni-patro.jpg (odolnost II, ~29,1 × 12,5 m, 2 patra, 2 zvony: ZN vlevo + ZD vpravo)
    const hFloor = 0.00, hInt = 2.40, hKorpus = 2.40, hRoof = 2.00, hTotal = 4.40, rRoof = 0.36;
    const tBase = 0.50, hLower = 2.40, tSlabLow = 0.50;
    const zBaseBot = -(tBase + hLower + tSlabLow); // -3,40 m
    const zLowerBot = zBaseBot + tBase;            // -2,90 m
    const arcPts = (cx, cy, r, deg0, deg1, n = 10) => {
      const out = [];
      for (let i = 0; i <= n; i++) {
        const a = ((deg0 + (deg1 - deg0) * (i / n)) * Math.PI) / 180;
        out.push([+(cx + r * Math.cos(a)).toFixed(3), +(cy + r * Math.sin(a)).toFixed(3)]);
      }
      return out;
    };
    const znArc = arcPts(-11.6, -4.2, 2.95, 108, 252, 10);
    const zdArc = arcPts(+11.6, -4.2, 2.95, -72, +72, 10);
    const rawOuter = ensureCCW([
      ...znArc,
      [-9.2, -6.5], [-8.2, -6.2],
      [-7.6, -11.4], [-4.4, -12.5], [-2.2, -12.5], [-1.9, -11.4],
      [+1.9, -11.4], [+2.2, -12.5], [+4.4, -12.5], [+7.6, -11.4],
      [+8.2, -6.2], [+9.2, -6.5],
      ...zdArc,
      [+7.6, 0.0], [-7.6, 0.0],
    ]);
    const cornerRadii = [
      ...znArc.map(() => 0.08),
      0.35, 0.25, 0.35, 0.30, 0.20, 0.20,
      0.20, 0.20, 0.30, 0.35, 0.25, 0.35,
      ...zdArc.map(() => 0.08),
      0.50, 0.50,
    ];
    const roomPolyCCW = ensureCCW([
      [-12.6, -3.3], [-12.6, -5.2], [-8.4, -5.6], [-7.1, -6.2],
      [-6.6, -10.4], [-4.1, -11.4], [-2.0, -11.4], [-2.0, -10.4],
      [+2.0, -10.4], [+2.0, -11.4], [+4.1, -11.4], [+6.6, -10.4],
      [+7.1, -6.2], [+8.4, -5.6], [+12.6, -5.2], [+12.6, -3.3],
      [+7.2, -2.3], [-7.2, -2.3],
    ]);
    const lowerRoomPolyCCW = ensureCCW([
      [-7.0, -10.5], [+7.0, -10.5], [+7.0, -2.3], [-7.0, -2.3],
    ]);
    const mkSteelLK = (id, outXY, inXY, fireDir, z) => ({
      ...makeEmbr(id, 'LK', outXY, inXY, fireDir, z, 1.05),
      concreteOuterW: 0.88,
      concreteOuterH: 0.64,
      steps: [
        { d: 0.08, w: 0.86, h: 0.62 },
        { d: 0.16, w: 0.74, h: 0.53 },
        { d: 0.24, w: 0.62, h: 0.44 },
        { d: 0.32, w: 0.50, h: 0.36 },
        { d: 0.40, w: 0.38, h: 0.28 },
        { d: 0.48, w: 0.26, h: 0.20 },
      ],
    });
    const embrasures = [
      makeEmbr('L1-L',  'L1', [-8.02, -7.75], [-6.93, -7.62], [-0.993, -0.115], hFloor + 1.28, 1.10),
      makeEmbr('M-L',   'TK', [-7.78, -9.85], [-6.69, -9.72], [-0.993, -0.115], hFloor + 1.28, 1.10),
      mkSteelLK('LK-L0', [-10.0, -6.70], [-9.6, -5.50], [-0.30, -0.95], hFloor + 1.22),
      mkSteelLK('LK-L',  [-3.30, -12.50], [-3.05, -11.40], [-0.65, -0.76], hFloor + 1.40),
      mkSteelLK('LK-R',  [+3.30, -12.50], [+3.05, -11.40], [+0.65, -0.76], hFloor + 1.40),
      makeEmbr('M-R',   'TK', [+7.78, -9.85], [+6.69, -9.72], [+0.993, -0.115], hFloor + 1.28, 1.10),
      makeEmbr('L1-R',  'L1', [+8.02, -7.75], [+6.93, -7.62], [+0.993, -0.115], hFloor + 1.28, 1.10),
      mkSteelLK('LK-R0', [+10.0, -6.70], [+9.6, -5.50], [+0.30, -0.95], hFloor + 1.22),
    ];
    const interiorWalls = [
      // Transverse 0.90 m load-bearing walls separating casemates from central SAS/R and staircase
      { x0: -2.40, y0: -11.35, x1: -2.40, y1: -6.20, t: 0.90, kind: 'load', doors: [{ s: 4.10, w: 0.90, h: 2.00 }] },
      { x0: +2.40, y0: -11.35, x1: +2.40, y1: -6.20, t: 0.90, kind: 'load', doors: [{ s: 4.10, w: 0.90, h: 2.00 }] },
      { x0: -1.10, y0: -5.10, x1: -1.10, y1: -2.35, t: 0.70, kind: 'load', doors: [] },
      { x0: +1.10, y0: -5.10, x1: +1.10, y1: -2.35, t: 0.70, kind: 'load', doors: [] },
      // Longitudinal corridor walls (front utility rooms vs rear casemates & SAS)
      { x0: -7.15, y0: -5.10, x1: -1.45, y1: -5.10, t: 0.45, kind: 'secondary', doors: [{ s: 1.10, w: 0.80, h: 1.95 }, { s: 3.80, w: 0.85, h: 2.00 }] },
      { x0: +1.45, y0: -5.10, x1: +7.15, y1: -5.10, t: 0.45, kind: 'secondary', doors: [{ s: 1.10, w: 0.85, h: 2.00 }, { s: 3.80, w: 0.80, h: 1.95 }] },
      { x0: -7.05, y0: -6.20, x1: -2.85, y1: -6.20, t: 0.55, kind: 'secondary', doors: [{ s: 2.10, w: 0.90, h: 2.00 }] },
      { x0: +2.85, y0: -6.20, x1: +7.05, y1: -6.20, t: 0.55, kind: 'secondary', doors: [{ s: 2.10, w: 0.90, h: 2.00 }] },
      // SAS / R divider & armored door into main corridor + entrance defense loophole R
      { x0: -1.95, y0: -6.20, x1: +1.95, y1: -6.20, t: 0.55, kind: 'secondary', doors: [{ s: 0.85, w: 0.28, h: 0.36, sillZ: 1.14, loophole: true }, { s: 2.35, w: 0.90, h: 2.00, armored: true }] },
      { x0: -0.20, y0: -10.35, x1: -0.20, y1: -6.48, t: 0.35, kind: 'secondary', doors: [{ s: 2.40, w: 0.80, h: 1.95 }] },
      // Front utility room partitions (WC/Umývárna | Md4 | Sklad proviantu | SV | T)
      { x0: -5.00, y0: -4.85, x1: -5.00, y1: -2.35, t: 0.20, kind: 'partition', doors: [] },
      { x0: +3.40, y0: -4.85, x1: +3.40, y1: -2.35, t: 0.20, kind: 'partition', doors: [] },
      { x0: +5.40, y0: -4.85, x1: +5.40, y1: -2.35, t: 0.15, kind: 'partition', doors: [{ s: 1.20, w: 0.75, h: 1.95 }] },
    ];
    const lowerWalls = [
      { x0: -2.40, y0: -10.45, x1: -2.40, y1: -2.35, t: 0.90, kind: 'load', doors: [{ s: 4.90, w: 0.90, h: 2.00 }] },
      { x0: +2.40, y0: -10.45, x1: +2.40, y1: -2.35, t: 0.90, kind: 'load', doors: [{ s: 4.90, w: 0.90, h: 2.00 }] },
      { x0: -6.95, y0: -5.60, x1: -2.85, y1: -5.60, t: 0.45, kind: 'secondary', doors: [{ s: 2.10, w: 0.85, h: 1.95 }] },
      { x0: +2.85, y0: -5.60, x1: +6.95, y1: -5.60, t: 0.45, kind: 'secondary', doors: [{ s: 2.10, w: 0.85, h: 1.95 }] },
      { x0: -1.95, y0: -5.60, x1: +1.95, y1: -5.60, t: 0.45, kind: 'secondary', doors: [{ s: 1.95, w: 0.85, h: 1.95 }] },
    ];
    const interiorRooms = [
      { code: 'S', sub: 'L1+M', x: -4.6, y: -8.8, size: 9.5 },
      { code: 'S', sub: 'L1+M', x: +4.6, y: -8.8, size: 9.5 },
      { code: 'SAS·E', x: +0.65, y: -8.8, color: '#e6b85c' },
      { code: 'R·Mk', x: -1.1, y: -8.8 },
      { code: 'WC·Um', x: -6.1, y: -3.7 },
      { code: 'Md4', x: -3.0, y: -3.7 },
      { code: 'Schody', x: 0.0, y: -3.7, color: '#d9a441' },
      { code: 'Prov.', x: +2.25, y: -3.7 },
      { code: 'SV·T', x: +5.2, y: -3.7 },
    ];
    const ks15Bunks = [
      { cx: -4.80, cy: -7.40, tiers: 3, len: 1.94, w: 0.80, stepZ: 0.56, facing: 0 },
      { cx: -4.80, cy: -8.90, tiers: 3, len: 1.94, w: 0.80, stepZ: 0.56, facing: 0 },
      { cx: -4.80, cy: -3.80, tiers: 3, len: 1.94, w: 0.80, stepZ: 0.56, facing: 0 },
      { cx: +4.80, cy: -7.40, tiers: 3, len: 1.94, w: 0.80, stepZ: 0.56, facing: Math.PI },
      { cx: +4.80, cy: -8.90, tiers: 3, len: 1.94, w: 0.80, stepZ: 0.56, facing: Math.PI },
      { cx: +4.80, cy: -3.80, tiers: 3, len: 1.94, w: 0.80, stepZ: 0.56, facing: Math.PI },
      { cx: -0.30, cy: -8.80, tiers: 3, len: 1.94, w: 0.80, stepZ: 0.56, facing: 0 },
    ];
    const ks15Wc = [{ cx: +1.10, cy: -7.00, facing: -Math.PI / 2 }];
    const ks15Wash = [{ cx: -1.10, cy: -7.00, facing: Math.PI / 2, troughW: 0.86 }];
    cfg = {
      id: 'to-ks-15', code: 'K-S 15', shortStamp: 'K-S 15 U Lipy II',
      name: 'TO — K-S 15 „U Lípy“ (Králíky · 2 patra · odolnost II)',
      odolnost: 'II', tFront: 2.25, tSide: 1.00, tRear: 1.00,
      hFloor, hInt, hKorpus, hRoof, hTotal, rRoof,
      twoStory: {
        kind: 'stairs', tBase, hLower, tSlabLow, zBaseBot, zLowerBot,
        opening: { x0: -0.95, y0: -4.85, x1: +0.95, y1: -2.65 },
        lowerRoomPolyCCW, lowerWalls,
        bunks: ks15Bunks, wc: ks15Wc, washrooms: ks15Wash,
      },
      rawOuter, cornerRadii, roomPolyCCW, embrasures,
      interiorWalls, interiorRooms,
      door: { outXY: [+0.65, -11.4], inXY: [+0.65, -10.4], w: 1.00, h: 1.90, sillZ: hFloor + 0.06, dir: [0, -1], noWingWall: true, fullPorchApron: [-2.20, -12.50, +2.20, -11.36] },
      grenadeChute: { outXY: [-1.10, -11.40], inXY: [-1.10, -10.40], zOut: hFloor + 0.56, zIn: hFloor + 1.08, r: 0.105 },
      bells: [
        { kind: 'ZN (LK vz.26)', isCupola: false, x: -11.6, y: -4.2, rOuter: 1.04, rInner: 0.66, hExposed: 1.00 },
        { kind: 'ZD (TK vz.37)', isCupola: false, x: +11.6, y: -4.2, rOuter: 1.08, rInner: 0.68, hExposed: 1.06 },
      ],
      vents: [],
      overhangsX: [],
      angledDitches: [
        {
          pRear: [-7.6, -11.4], pFront: [-8.2, -6.2], nOut: [-0.993, -0.115], w: 3.10, lipT: 0.90, chamfer: 0.34,
          noFrontLip: true, zRimOverride: hFloor,
        },
        {
          pRear: [+7.6, -11.4], pFront: [+8.2, -6.2], nOut: [+0.993, -0.115], w: 3.10, lipT: 0.90, chamfer: 0.34,
          noFrontLip: true, zRimOverride: hFloor,
        },
      ],
      roofRawOuter: ensureCCW([
        ...znArc,
        [-9.2, -6.5], [-8.2, -6.2],
        [-7.6, -11.4], [-4.4, -12.5],
        [+4.4, -12.5], [+7.6, -11.4],
        [+8.2, -6.2], [+9.2, -6.5],
        ...zdArc,
        [+7.6, 0.0], [-7.6, 0.0],
      ]),
      roofCornerRadii: [
        ...znArc.map(() => 0.08),
        0.35, 0.25, 0.35, 0.30,
        0.30, 0.35, 0.25, 0.35,
        ...zdArc.map(() => 0.08),
        0.50, 0.50,
      ],
      footingChains: [
        [[-8.2, -6.2], [-7.6, -11.4], [-4.4, -12.5], [-2.2, -12.5], [-1.9, -11.4], [+1.9, -11.4], [+2.2, -12.5], [+4.4, -12.5], [+7.6, -11.4], [+8.2, -6.2]],
      ],
      lowerThickeningChains: [
        [[-8.2, -6.2], [-7.6, -11.4], [-4.4, -12.5], [-2.2, -12.5]],
        [[+2.2, -12.5], [+4.4, -12.5], [+7.6, -11.4], [+8.2, -6.2]],
      ],
      ditchesX: [],
      pinsList: [{ x: -6.8, y: -1.1 }, { x: +6.8, y: -1.1 }, { x: -6.4, y: -11.0 }, { x: +6.4, y: -11.0 }],
      crew: populateBunkCrew(ks15Bunks, ks15Wc, ks15Wash, [
        { role: 'střelec L1 (vlevo)',      x: -4.80, y: -7.60, facing: Math.PI, pose: 'gunner' },
        { role: 'nabíječ L1 (vlevo)',      x: -3.90, y: -8.00, facing: Math.PI, pose: 'loader' },
        { role: 'střelec M (vlevo)',       x: -4.80, y: -9.50, facing: Math.PI, pose: 'gunner' },
        { role: 'střelec L1 (vpravo)',     x: +4.80, y: -7.60, facing: 0, pose: 'gunner' },
        { role: 'nabíječ L1 (vpravo)',     x: +3.90, y: -8.00, facing: 0, pose: 'loader' },
        { role: 'střelec M (vpravo)',      x: +4.80, y: -9.50, facing: 0, pose: 'gunner' },
        { role: 'střelec LK (týl vlevo)',  x: -3.10, y: -10.30, facing: -Math.PI * 0.7, pose: 'gunner' },
        { role: 'střelec LK (týl vpravo)', x: +3.10, y: -10.30, facing: -Math.PI * 0.3, pose: 'gunner' },
        { role: 'pozorovatel ZN (vlevo)',  x: -11.40, y: -4.20, facing: Math.PI / 2, pose: 'periscope' },
        { role: 'pozorovatel ZD (vpravo)', x: +11.40, y: -4.20, facing: Math.PI / 2, pose: 'periscope' },
        { role: 'velitel srubu (SV·T)',    x: +4.40, y: -3.70, facing: Math.PI / 2, pose: 'commander' },
        { role: 'strážný SAS',             x: +0.65, y: -8.80, facing: -Math.PI / 2, pose: 'gunner' },
        { role: 'obsluha filtrovny F',     floor: 'lower', x: +1.45, y: -9.00, facing: Math.PI / 2, pose: 'ventilator' },
      ]),
      stampCenter: [0, -7.2], stampBox: [11.5, 2.4],
    };
  } else if (toObject === 'ts-70') {
    // T-S 70 — docs/zdroje/stachelberg/{t-s-70.md, imgy/t-s-70-pudorys.jpg} (odolnost II, levostranný, K2k + Zlk, 2 patra)
    const hFloor = 0.00, hInt = 2.40, hKorpus = 2.40, hRoof = 2.00, hTotal = 4.40, rRoof = 0.36;
    const tBase = 0.50, hLower = 2.40, tSlabLow = 0.50;
    const zBaseBot = -(tBase + hLower + tSlabLow); // -3,40 m
    const zLowerBot = zBaseBot + tBase;            // -2,90 m
    const arcPts = (cx, cy, r, deg0, deg1, n = 10) => {
      const out = [];
      for (let i = 0; i <= n; i++) {
        const a = ((deg0 + (deg1 - deg0) * (i / n)) * Math.PI) / 180;
        out.push([+(cx + r * Math.cos(a)).toFixed(3), +(cy + r * Math.sin(a)).toFixed(3)]);
      }
      return out;
    };
    const zlkArc = arcPts(-7.0, -3.8, 2.55, 100, 240, 10);
    const k2kArc = arcPts(+5.8, -2.1, 2.65, -20, 150, 10);
    const rawOuter = ensureCCW([
      ...zlkArc,
      [-4.6, -6.2], [-2.8, -6.6], [-2.8, -11.4],
      [+1.4, -11.4], [+1.7, -10.8], [+5.4, -10.8], [+7.8, -9.2],
      ...k2kArc,
      [+3.0, -2.0], [-4.8, -1.6],
    ]);
    const cornerRadii = [
      ...zlkArc.map(() => 0.08),
      0.30, 0.25, 0.30,
      0.25, 0.20, 0.45, 0.80,
      ...k2kArc.map(() => 0.08),
      0.35, 0.35,
    ];
    const roomPolyCCW = ensureCCW([
      [-8.0, -3.0], [-8.0, -4.7], [-4.2, -5.7], [-1.7, -6.0],
      [-1.7, -10.4], [+1.5, -10.4], [+1.7, -9.8], [+5.4, -9.8],
      [+6.8, -8.5], [+6.8, -1.4], [+4.8, -1.4], [+4.8, -3.0],
      [-4.8, -3.0],
    ]);
    const lowerRoomPolyCCW = ensureCCW([
      [-1.7, -10.3], [+6.2, -10.3], [+6.2, -3.1], [-1.7, -3.1],
    ]);
    const mkSteelLK = (id, outXY, inXY, fireDir, z) => ({
      ...makeEmbr(id, 'LK', outXY, inXY, fireDir, z, 1.05),
      concreteOuterW: 0.88,
      concreteOuterH: 0.64,
      steps: [
        { d: 0.08, w: 0.86, h: 0.62 },
        { d: 0.16, w: 0.74, h: 0.53 },
        { d: 0.24, w: 0.62, h: 0.44 },
        { d: 0.32, w: 0.50, h: 0.36 },
        { d: 0.40, w: 0.38, h: 0.28 },
        { d: 0.48, w: 0.26, h: 0.20 },
      ],
    });
    const embrasures = [
      makeEmbr('L1-L', 'L1', [-2.80, -8.00], [-1.70, -8.00], [-1, 0], hFloor + 1.28, 1.10),
      makeEmbr('M-L',  'TK', [-2.80, -9.75], [-1.70, -9.75], [-1, 0], hFloor + 1.28, 1.10),
      makeEmbr('LK-L0', 'LK', [-3.70, -6.40], [-3.20, -5.82], [-0.55, -0.84], hFloor + 1.22, 0.76),
      mkSteelLK('LK-R',  [+0.60, -11.40], [+0.60, -10.40], [+0.60, -0.80], hFloor + 1.38),
    ];
    const interiorWalls = [
      // Transverse 0.90 m load-bearing wall separating casemate S from center/right block
      { x0: +1.50, y0: -10.35, x1: +1.50, y1: -3.05, t: 0.90, kind: 'load', doors: [{ s: 4.80, w: 0.90, h: 2.00 }] },
      // Corridor longitudinal walls
      { x0: -4.20, y0: -4.85, x1: +1.05, y1: -4.85, t: 0.30, kind: 'secondary', doors: [{ s: 1.30, w: 0.80, h: 1.95 }] },
      { x0: +1.95, y0: -4.85, x1: +6.75, y1: -4.85, t: 0.30, kind: 'secondary', doors: [{ s: 1.00, w: 0.85, h: 1.95 }, { s: 3.40, w: 0.85, h: 1.95 }] },
      { x0: -1.65, y0: -6.00, x1: +1.05, y1: -6.00, t: 0.55, kind: 'secondary', doors: [{ s: 1.35, w: 0.90, h: 2.00 }] },
      // E / SAS / T / r walls on right rear
      { x0: +1.95, y0: -8.60, x1: +5.60, y1: -8.60, t: 0.45, kind: 'secondary', doors: [{ s: 0.70, w: 0.28, h: 0.36, sillZ: 1.14, loophole: true }, { s: 2.40, w: 0.85, h: 2.00, armored: true }] },
      { x0: +3.35, y0: -9.75, x1: +3.35, y1: -8.82, t: 0.45, kind: 'secondary', doors: [{ s: 0.46, w: 0.72, h: 1.90, armored: true }] },
      { x0: +3.35, y0: -8.35, x1: +3.35, y1: -6.00, t: 0.20, kind: 'partition', doors: [{ s: 1.15, w: 0.75, h: 1.95 }] },
      // Front utility partitions (Mk/Md4 | N2 | SV | Mk)
      { x0: -2.20, y0: -4.70, x1: -2.20, y1: -3.05, t: 0.20, kind: 'partition', doors: [] },
      { x0: -0.40, y0: -4.70, x1: -0.40, y1: -3.05, t: 0.30, kind: 'secondary', doors: [] },
      { x0: +3.80, y0: -4.70, x1: +3.80, y1: -3.05, t: 0.20, kind: 'partition', doors: [] },
    ];
    const lowerWalls = [
      { x0: +1.50, y0: -10.25, x1: +1.50, y1: -3.15, t: 0.90, kind: 'load', doors: [{ s: 4.50, w: 0.90, h: 2.00 }] },
      { x0: -1.65, y0: -5.50, x1: +1.05, y1: -5.50, t: 0.45, kind: 'secondary', doors: [{ s: 1.35, w: 0.85, h: 1.95 }] },
      { x0: +1.95, y0: -5.50, x1: +6.15, y1: -5.50, t: 0.45, kind: 'secondary', doors: [{ s: 2.10, w: 0.85, h: 1.95 }] },
    ];
    const interiorRooms = [
      { code: 'S', sub: 'd4-k+2k', x: -0.1, y: -8.3, size: 9.5 },
      { code: 'Zlk', x: -7.0, y: -3.8, color: '#8fb8d8' },
      { code: 'Md4', x: -3.3, y: -3.8 },
      { code: 'N2', sub: 'schody', x: -1.3, y: -3.8, color: '#d9a441' },
      { code: 'SV', x: +2.6, y: -3.8 },
      { code: 'Mk', x: +4.8, y: -3.8 },
      { code: 'K2k', x: +5.8, y: -2.1, color: '#d9a441' },
      { code: 'E', x: +2.6, y: -9.3, color: '#f09579' },
      { code: 'SAS', x: +4.4, y: -9.3, color: '#e6b85c' },
      { code: 'r·T', x: +4.4, y: -7.0 },
    ];
    const ts70Bunks = [
      { cx: -0.80, cy: -7.00, tiers: 3, len: 1.88, w: 0.78, stepZ: 0.56, facing: Math.PI / 2 },
      { cx: +0.35, cy: -7.00, tiers: 3, len: 1.88, w: 0.78, stepZ: 0.56, facing: Math.PI / 2 },
      { cx: -0.80, cy: -9.15, tiers: 3, len: 1.88, w: 0.78, stepZ: 0.56, facing: Math.PI / 2 },
      { cx: +3.30, cy: -7.20, tiers: 3, len: 1.80, w: 0.78, stepZ: 0.56, facing: 0 },
      { cx: +3.30, cy: -8.80, tiers: 3, len: 1.80, w: 0.78, stepZ: 0.56, facing: 0 },
      { cx: +0.35, cy: -9.15, tiers: 2, len: 1.88, w: 0.78, stepZ: 0.62, facing: Math.PI / 2 },
    ];
    const ts70Wc = [{ cx: +5.25, cy: -7.20, facing: Math.PI }];
    const ts70Wash = [{ cx: +2.90, cy: -4.15, facing: -Math.PI / 2, troughW: 0.84 }];
    cfg = {
      id: 'to-ts-70', code: 'T-S 70', shortStamp: 'T-S 70 Stach. II',
      name: 'TO — T-S 70 (Stachelberg · levostranný · K2k + Zlk · 2 patra)',
      odolnost: 'II', tFront: 2.25, tSide: 1.10, tRear: 1.00,
      hFloor, hInt, hKorpus, hRoof, hTotal, rRoof,
      twoStory: {
        kind: 'stairs', tBase, hLower, tSlabLow, zBaseBot, zLowerBot,
        opening: { x0: -2.05, y0: -4.65, x1: -0.55, y1: -3.15 },
        lowerRoomPolyCCW, lowerWalls,
        bunks: ts70Bunks, wc: ts70Wc, washrooms: ts70Wash,
      },
      rawOuter, cornerRadii, roomPolyCCW, embrasures,
      interiorWalls, interiorRooms,
      door: { outXY: [+2.55, -10.80], inXY: [+2.55, -9.80], w: 0.96, h: 1.90, sillZ: hFloor + 0.06, dir: [0, -1], noWingWall: true, fullPorchApron: [+1.60, -11.45, +3.60, -10.76] },
      bells: [
        { kind: 'Zlk (LK vz.26)', isCupola: false, x: -7.0, y: -3.8, rOuter: 1.04, rInner: 0.66, hExposed: 1.00 },
        { kind: 'K2k (2× TK)',  isCupola: true,  x: +5.8, y: -2.1, rOuter: 1.22, rInner: 0.76, hExposed: 0.96, fireAngleRad: 2.05 },
      ],
      vents: [],
      overhangsX: [
        { xWall: -2.80, side: -1, y1: -11.30, y2: -6.70, proj: 1.15 },
      ],
      angledDitches: [
        {
          pRear: [-2.80, -11.40], pFront: [-2.80, -6.60], nOut: [-1, 0], w: 2.80, lipT: 0.85, chamfer: 0.34,
          noFrontLip: true, zRimOverride: hFloor,
        },
      ],
      footingChains: [
        [[-2.80, -11.40], [+1.40, -11.40], [+1.70, -10.80], [+5.40, -10.80], [+7.80, -9.20]],
      ],
      lowerThickeningChains: [
        [[-2.80, -11.40], [+1.40, -11.40]],
        [[+3.60, -10.80], [+5.40, -10.80]],
      ],
      ditchesX: [],
      pinsList: [{ x: -3.8, y: -2.2 }, { x: +4.0, y: -2.2 }, { x: -2.2, y: -10.9 }, { x: +4.8, y: -10.3 }],
      crew: populateBunkCrew(ts70Bunks, ts70Wc, ts70Wash, [
        { role: 'střelec L1 (kasemata S)',  x: +0.20, y: -8.00, facing: Math.PI, pose: 'gunner' },
        { role: 'nabíječ L1 (kasemata S)',  x: +0.60, y: -8.70, facing: Math.PI, pose: 'loader' },
        { role: 'střelec M (kasemata S)',   x: +0.35, y: -9.75, facing: Math.PI, pose: 'gunner' },
        { role: 'střelec LK (týl vpravo)',  x: -0.55, y: -9.45, facing: -0.9, pose: 'gunner' },
        { role: 'pozorovatel Zlk (vlevo)',  x: -7.00, y: -3.80, facing: Math.PI / 2, pose: 'periscope' },
        { role: 'střelec kopule K2k',       x: +5.80, y: -2.30, facing: Math.PI / 2, pose: 'periscope' },
        { role: 'velitel srubu (SV)',       x: +2.60, y: -4.00, facing: Math.PI / 2, pose: 'commander' },
        { role: 'strážný SAS',              x: +4.40, y: -9.30, facing: -Math.PI / 2, pose: 'gunner' },
        { role: 'telefonista (r·T)',        x: +4.40, y: -7.00, facing: 0, pose: 'loader' },
      ]),
      stampCenter: [+1.5, -6.8], stampBox: [9.0, 2.2],
    };
  } else if (toObject === 'ts-71') {
    // T-S 71 — docs/zdroje/stachelberg/{t-s-71.md, imgy/t-s-71-pudorys.jpg} (IV. st., tvrzový srub s Vý-II, 2× K2k + Zp + Zlk + d4-k)
    const hFloor = 0.50, hInt = 2.40, hKorpus = 2.90, hRoof = 3.50, hTotal = 6.40, rRoof = 0.42;
    const tBase = 0.50, hLower = 2.40, tSlabLow = 0.50;
    const zLowerBot = hFloor - tSlabLow - hLower;
    const zBaseBot = zLowerBot - tBase;
    const arcPts = (cx, cy, r, deg0, deg1, n = 8) => {
      const out = [];
      for (let i = 0; i <= n; i++) {
        const a = ((deg0 + (deg1 - deg0) * (i / n)) * Math.PI) / 180;
        out.push([+(cx + r * Math.cos(a)).toFixed(3), +(cy + r * Math.sin(a)).toFixed(3)]);
      }
      return out;
    };
    const k2kLArc = arcPts(-8.2, -7.2, 3.0, 95, 240, 8);
    const zlkArc  = arcPts(-0.4, -14.8, 2.5, 195, 345, 8);
    const zpArc   = arcPts(+7.4, -10.8, 2.6, -75, 55, 8);
    const k2kRArc = arcPts(+2.4, -2.6, 2.9, 10, 155, 8);
    const rawOuter = ensureCCW([
      ...k2kLArc,
      [-6.5, -12.6], [-3.2, -12.6], [-2.8, -13.6],
      ...zlkArc,
      [+2.4, -13.6], [+5.4, -13.2],
      ...zpArc,
      [+5.8, -4.5],
      ...k2kRArc,
      [-1.0, -4.0], [-4.5, -4.0],
    ]);
    const cornerRadii = [
      ...k2kLArc.map(() => 0.10),
      0.30, 0.30, 0.30,
      ...zlkArc.map(() => 0.10),
      0.35, 0.40,
      ...zpArc.map(() => 0.10),
      0.40,
      ...k2kRArc.map(() => 0.10),
      0.40, 0.40,
    ];
    const roomPolyCCW = ensureCCW([
      [-9.2, -6.2], [-9.2, -8.2], [-6.2, -8.4], [-6.2, -11.4],
      [-3.5, -11.4], [-2.4, -12.4], [-1.4, -12.4], [-1.4, -15.6],
      [+0.6, -15.6], [+0.6, -12.8], [+4.8, -12.8], [+5.8, -11.8],
      [+8.2, -11.8], [+8.2, -9.8], [+5.8, -9.8], [+5.6, -6.0],
      [+3.4, -5.6], [+3.4, -1.8], [+1.4, -1.8], [+1.4, -5.6],
      [-4.2, -5.6],
    ]);
    const embrasures = [
      makeEmbr('L1-S', 'L1', [-4.8, -12.6], [-4.8, -11.4], [0, -1], hFloor + 1.32, 1.20),
      makeEmbr('LK-S', 'LK', [-3.00, -13.10], [-2.95, -11.90], [-0.78, -0.62], hFloor + 1.28, 1.15),
    ];
    const interiorWalls = [
      // 1,00 m load-bearing walls around central Vý-II & casemate S
      { x0: -2.80, y0: -11.80, x1: -2.80, y1: -5.65, t: 1.00, kind: 'load', doors: [{ s: 3.80, w: 0.90, h: 2.00 }] },
      { x0: -0.20, y0: -12.75, x1: -0.20, y1: -5.65, t: 1.00, kind: 'load', doors: [{ s: 4.50, w: 0.90, h: 2.00 }] },
      { x0: -6.15, y0: -8.50, x1: -0.70, y1: -8.50, t: 0.90, kind: 'load', doors: [{ s: 4.40, w: 0.90, h: 2.00 }] },
      // Corridor & SAS walls around Vý-II
      { x0: +0.30, y0: -7.90, x1: +5.40, y1: -7.90, t: 0.45, kind: 'secondary', doors: [{ s: 1.60, w: 0.85, h: 2.00 }, { s: 3.80, w: 0.85, h: 2.00 }] },
      { x0: +3.80, y0: -12.75, x1: +3.80, y1: -8.15, t: 0.45, kind: 'secondary', doors: [{ s: 1.50, w: 0.85, h: 2.00, armored: true }] },
      // Front SV / N3 / T / Udd partitions
      { x0: -1.40, y0: -7.65, x1: -1.40, y1: -5.65, t: 0.20, kind: 'partition', doors: [] },
      { x0: +3.80, y0: -7.65, x1: +3.80, y1: -5.65, t: 0.20, kind: 'partition', doors: [] },
    ];
    const lowerWalls = [
      { x0: -2.80, y0: -11.80, x1: -2.80, y1: -5.65, t: 1.00, kind: 'load', doors: [{ s: 3.80, w: 0.90, h: 2.00 }] },
      { x0: -0.20, y0: -12.75, x1: -0.20, y1: -5.65, t: 1.00, kind: 'load', doors: [{ s: 4.50, w: 0.90, h: 2.00 }] },
      { x0: -6.15, y0: -8.50, x1: -0.70, y1: -8.50, t: 0.90, kind: 'load', doors: [{ s: 4.40, w: 0.90, h: 2.00 }] },
      { x0: +0.30, y0: -7.90, x1: +5.40, y1: -7.90, t: 0.45, kind: 'secondary', doors: [{ s: 1.60, w: 0.85, h: 2.00 }, { s: 3.80, w: 0.85, h: 2.00 }] },
    ];
    const interiorRooms = [
      { code: 'K2k', sub: '2k+Sk', x: -7.2, y: -7.2, color: '#d9a441' },
      { code: 'S', sub: 'd4-k', x: -4.6, y: -10.0, size: 9.5 },
      { code: 'SV·N3', x: -1.5, y: -6.8 },
      { code: 'Vý II', sub: 'šachta', x: +1.8, y: -10.4, color: '#d9a441', size: 9.0 },
      { code: 'SAS·Upd', x: +4.8, y: -10.4, color: '#e6b85c' },
      { code: 'K2k', sub: '2k+Sk', x: +2.4, y: -3.8, color: '#d9a441' },
      { code: 'Udd', x: +4.6, y: -6.8 },
      { code: 'Zp', sub: 'pozor.', x: +7.4, y: -10.8, color: '#8fb8d8' },
      { code: 'Zlk', x: -0.4, y: -14.8, color: '#8fb8d8' },
    ];
    const ts71Bunks = [
      { cx: -4.60, cy: -9.50, tiers: 3, len: 1.94, w: 0.80, stepZ: 0.56, facing: 0 },
      { cx: -4.60, cy: -10.70, tiers: 3, len: 1.94, w: 0.80, stepZ: 0.56, facing: 0 },
      { cx: -4.60, cy: -6.80, tiers: 3, len: 1.94, w: 0.80, stepZ: 0.56, facing: 0 },
      { cx: -1.50, cy: -9.85, tiers: 3, len: 1.88, w: 0.78, stepZ: 0.56, facing: Math.PI / 2 },
      { cx: +3.60, cy: -6.65, tiers: 3, len: 1.70, w: 0.78, stepZ: 0.56, facing: Math.PI / 2 },
      { cx: +4.60, cy: -9.40, tiers: 3, len: 1.75, w: 0.78, stepZ: 0.56, facing: Math.PI },
      { cx: +4.60, cy: -11.40, tiers: 3, len: 1.70, w: 0.78, stepZ: 0.56, facing: Math.PI },
    ];
    const ts71Wc = [{ cx: +6.80, cy: -10.80, facing: Math.PI }];
    const ts71Wash = [{ cx: +2.00, cy: -6.70, facing: -Math.PI / 2, troughW: 0.86 }];
    cfg = {
      id: 'to-ts-71', code: 'T-S 71', shortStamp: 'T-S 71 Stach. IV',
      name: 'TO — T-S 71 (Tvrz Stachelberg · Vý-II · 2× K2k + Zp + Zlk)',
      odolnost: 'IV', tFront: 3.50, tSide: 1.50, tRear: 1.25,
      hFloor, hInt, hKorpus, hRoof, hTotal, rRoof,
      twoStory: {
        kind: 'vy', tBase, hLower, tSlabLow, zBaseBot, zLowerBot,
        opening: { x0: +0.55, y0: -11.65, x1: +3.05, y1: -9.15 },
        lowerRoomPolyCCW: roomPolyCCW, lowerWalls,
        bunks: ts71Bunks, wc: ts71Wc, washrooms: ts71Wash,
      },
      rawOuter, cornerRadii, roomPolyCCW, embrasures,
      interiorWalls, interiorRooms,
      vyShaft: { cx: +1.80, cy: -10.40, wX: 3.10, dY: 2.90, doorSide: 'N', dualLift: false },
      door: null,
      bells: [
        { kind: 'K2k (vlevo)', isCupola: true,  x: -8.2, y: -7.2, rOuter: 1.24, rInner: 0.74, hExposed: 0.96, fireAngleRad: -2.05 },
        { kind: 'K2k (vpravo)', isCupola: true, x: +2.4, y: -2.6, rOuter: 1.24, rInner: 0.74, hExposed: 0.96, fireAngleRad: 1.25 },
        { kind: 'Zp (pozor.)', isCupola: false, x: +7.4, y: -10.8, rOuter: 1.08, rInner: 0.68, hExposed: 1.04 },
        { kind: 'Zlk (týl)', isCupola: false,   x: -0.4, y: -14.8, rOuter: 1.04, rInner: 0.66, hExposed: 1.00 },
      ],
      vents: [{ x: +0.4, y: -11.2 }],
      overhangsX: [],
      frontOverhangY: { x1: -6.1, x2: -3.4, yWall: -12.6, sideY: -1, proj: 1.15 },
      frontDitchY: { x0: -6.2, y0: -14.4, x1: -3.4, y1: -12.6 },
      ditchesX: [],
      pinsList: [{ x: -3.8, y: -4.6 }, { x: +4.6, y: -4.6 }, { x: -5.2, y: -11.8 }, { x: +5.2, y: -12.4 }],
      crew: populateBunkCrew(ts71Bunks, ts71Wc, ts71Wash, [
        { role: 'střelec L1 (kasemata S)',  x: -4.80, y: -9.35, facing: -Math.PI / 2, pose: 'gunner' },
        { role: 'nabíječ L1 (kasemata S)',  x: -3.85, y: -9.35, facing: -Math.PI / 2, pose: 'loader' },
        { role: 'střelec LK (kasemata S)',  x: -3.90, y: -10.80, facing: -2.2, pose: 'gunner' },
        { role: 'střelec kopule K2k (vlevo)', x: -8.20, y: -7.20, facing: -2.05, pose: 'periscope' },
        { role: 'střelec kopule K2k (vpravo)',x: +2.40, y: -2.60, facing: 1.25, pose: 'periscope' },
        { role: 'pozorovatel Zp',           x: +7.40, y: -10.80, facing: Math.PI / 2, pose: 'periscope' },
        { role: 'pozorovatel Zlk (týl)',    x: -0.40, y: -14.60, facing: -Math.PI / 2, pose: 'periscope' },
        { role: 'velitel objektu (SV·N3)',  x: -1.90, y: -6.80, facing: Math.PI / 2, pose: 'commander' },
        { role: 'telefonista (SV·N3)',      x: +1.80, y: -6.80, facing: Math.PI / 2, pose: 'loader' },
        { role: 'strážný SAS',              x: +4.80, y: -10.40, facing: -Math.PI / 2, pose: 'gunner' },
        { role: 'dělostřelecký návodčí (Udd)', x: +4.60, y: -6.80, facing: Math.PI / 2, pose: 'commander' },
        { role: 'obsluha filtrovny F',      floor: 'lower', x: +4.65, y: -6.90, facing: Math.PI, pose: 'ventilator' },
      ]),
      stampCenter: [-0.2, -9.2], stampBox: [9.5, 2.2],
    };
  } else if (toObject === 'stm-s33') {
    // StM-S 33 „Lesík“ — opevneni-stm.cz & NPÚ (arab 2 · DVOUPATROVÝ s ocelovým žebříkem · 490 m³ · 0,80 m zdi bez chodeb!)
    const hFloor = 0.00, hInt = 2.20, hKorpus = 2.20, hRoof = 1.25, hTotal = 3.45, rRoof = 0.30;
    const tBase = 0.45, hLower = 2.10, tSlabLow = 0.40;
    const zBaseBot = -(tBase + hLower + tSlabLow); // -2,95 m
    const zLowerBot = zBaseBot + tBase;            // -2,50 m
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
    // Simplified arab 2 layout: 0,80 m load-bearing RC walls, NO separate longitudinal corridor (walk-through casemates!),
    // minimal thin partition around broken E + vertical steel ladder connecting the 2 floors!
    const interiorWalls = [
      { x0: -1.60, y0: -7.18, x1: -1.60, y1: -1.62, t: 0.80, kind: 'load', doors: [{ s: 3.30, w: 0.85, h: 1.90 }] },
      { x0: +1.60, y0: -7.18, x1: +1.60, y1: -1.62, t: 0.80, kind: 'load', doors: [{ s: 3.30, w: 0.85, h: 1.90 }] },
      // Broken entry baffle at E (x=+0.8) separating entrance from center
      { x0: +0.05, y0: -7.18, x1: +0.05, y1: -5.35, t: 0.35, kind: 'secondary', doors: [] },
      { x0: +0.05, y0: -5.35, x1: +1.20, y1: -5.35, t: 0.35, kind: 'secondary', doors: [{ s: 0.58, w: 0.78, h: 1.85, armored: true }] },
    ];
    const interiorRooms = [
      { code: 'S-L', sub: 'M (2k)', x: -3.25, y: -4.6, size: 9.0 },
      { code: 'S-P', sub: 'M (2k)', x: +3.25, y: -4.6, size: 9.0 },
      { code: 'Zlk·Ž', sub: 'žebřík ↓', x: 0.0, y: -3.1, color: '#d9a441' },
      { code: 'E', x: +0.75, y: -6.3, color: '#f09579' },
      { code: 'Mk·LK', x: -0.75, y: -6.3 },
    ];
    const stmBunks = [
      { cx: -3.15, cy: -3.20, tiers: 3, len: 1.90, w: 0.78, stepZ: 0.56, facing: 0 },
      { cx: -3.15, cy: -5.60, tiers: 3, len: 1.90, w: 0.78, stepZ: 0.56, facing: 0 },
      { cx: +3.15, cy: -3.20, tiers: 3, len: 1.90, w: 0.78, stepZ: 0.56, facing: Math.PI },
    ];
    const stmWc = [{ cx: +3.60, cy: -6.10, facing: -Math.PI / 2 }];
    const stmWash = [{ cx: 0.00, cy: -5.80, facing: -Math.PI / 2, troughW: 0.86 }];
    cfg = {
      id: 'to-stm-s33', code: 'StM-S 33', shortStamp: 'StM-S 33 Lesik 2',
      name: 'TO — StM-S 33 „Lesík“ (dvoupatrový „arab 2“ s žebříkem · 490 m³)',
      odolnost: '2 (arab)', tFront: 1.50, tSide: 0.90, tRear: 1.00,
      hFloor, hInt, hKorpus, hRoof, hTotal, rRoof,
      twoStory: {
        kind: 'ladder', tBase, hLower, tSlabLow, zBaseBot, zLowerBot,
        opening: { x0: -0.95, y0: -3.25, x1: +0.05, y1: -2.25 },
        lowerRoomPolyCCW: roomPolyCCW,
        lowerWalls: interiorWalls.filter(x => x.kind === 'load'),
        bunks: stmBunks, wc: stmWc, washrooms: stmWash,
      },
      twoStoryLadder: { tBase, hLower, tSlabLow, zBaseBot, zLowerBot, hatch: { x0: -0.95, y0: -3.25, x1: +0.05, y1: -2.25 } },
      rawOuter, cornerRadii, roomPolyCCW, embrasures,
      interiorWalls, interiorRooms,
      door: { outXY: [+0.75, -8.2], inXY: [+0.75, -7.2], w: 0.92, h: 1.85, sillZ: hFloor + 0.06, dir: [0, -1] },
      bells: [
        { kind: 'Zlk (centrální)', isCupola: false, x: 0.0, y: -2.6, rOuter: 0.98, rInner: 0.64, hExposed: 0.96 },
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
      pinsList: [{ x: -4.8, y: -0.9 }, { x: +4.8, y: -0.9 }, { x: -4.2, y: -7.7 }, { x: +4.2, y: -7.7 }],
      crew: populateBunkCrew(stmBunks, stmWc, stmWash, [
        { role: 'střelec TK (vlevo)',    x: -3.00, y: -5.20, facing: Math.PI, pose: 'gunner' },
        { role: 'nabíječ TK (vlevo)',    x: -2.50, y: -3.80, facing: Math.PI, pose: 'loader' },
        { role: 'střelec TK (vpravo)',   x: +3.00, y: -5.20, facing: 0, pose: 'gunner' },
        { role: 'nabíječ TK (vpravo)',   x: +2.50, y: -3.80, facing: 0, pose: 'loader' },
        { role: 'střelec LK (týl)',      x: -0.80, y: -5.90, facing: -Math.PI / 2, pose: 'gunner' },
        { role: 'pozorovatel Zlk',       x: 0.00, y: -2.60, facing: Math.PI / 2, pose: 'periscope' },
        { role: 'velitel objektu (SV)',  x: +0.50, y: -4.20, facing: Math.PI / 2, pose: 'commander' },
      ]),
      stampCenter: [0, -4.4], stampBox: [7.5, 1.8],
    };
  } else if (toObject === 'ts-27') {
    // T-S 27 „Nad vesnicí“ (ŽSV VI. Trutnov, podúsek 4./VI. Odolov · I. st. odolnosti · 24,85 × 11,27 m / 12,86 m s příkopem · 2 patra · 1 036 m³ · 24 mužů)
    // Přesná geometrie 1:1 dle VÚA/VAMO plánů P 5, P 6, P 7, P 8 a REV. 3 CAD podkladů (T-S-27.scad / TS27-horní patro.png).
    // Transformace z REV. 3 (mm): xM = xMm / 1000 - 1.05, yM = (yMm - 8487) / 1000 (rovné čelo y = 0,00 m; pravý týl y = -10,94 m).
    const hFloor = 0.00, hInt = 2.40, hKorpus = 2.40, hRoof = 1.39, hTotal = 3.79, rRoof = 0.39;
    const tBase = 0.50, hLower = 2.40, tSlabLow = 0.50;
    const zLowerBot = hFloor - tSlabLow - hLower; // -2,90 m (604,00 m n. m.)
    const zBaseBot = zLowerBot - tBase;           // -3,40 m (603,50 m n. m.)
    const scad = (xMm, yMm) => [+(xMm / 1000 - 1.05).toFixed(3), +((yMm - 8487) / 1000).toFixed(3)];
    const arcPts = (cx, cy, r, deg0, deg1, n = 12) => {
      const out = [];
      for (let i = 0; i <= n; i++) {
        const a = ((deg0 + (deg1 - deg0) * (i / n)) * Math.PI) / 180;
        out.push([+(cx + r * Math.cos(a)).toFixed(3), +(cy + r * Math.sin(a)).toFixed(3)]);
      }
      return out;
    };
    const bellL = [-9.87, -2.14]; // exact center of left ZN shaft in REV.3 CAD
    const bellR = [+9.97, -7.96]; // exact center of right ZN shaft in REV.3 CAD
    const zLArc = arcPts(bellL[0], bellL[1], 2.46, 62, 240, 14);
    const zRArc = arcPts(bellR[0], bellR[1], 2.46, -92, 49, 14);

    // Exact 1:1 combat-floor outer contour matching REV.3 CAD (blue reference) within +-5 cm
    const rawOuter = ensureCCW([
      ...zLArc,
      [-8.05, -5.10], [-7.00, -5.40], [-6.95, -7.70],
      [-6.63, -8.12], [-4.38, -8.93], [-3.65, -8.63],
      [-2.93, -8.24], [-0.55, -8.24], [-0.55, -7.24],
      [+0.40, -7.24], [+0.40, -9.12], [+1.16, -10.80],
      [+1.60, -10.94], [+3.45, -10.94], [+4.76, -9.55],
      [+5.20, -9.18], [+6.58, -9.18],
      ...zRArc,
      [+4.84, -0.25], [+4.06, 0.00], [-8.71, 0.00],
    ]);
    const cornerRadii = [
      ...zLArc.map(() => 0),
      0.20, 0.14, 0.14,
      0.20, 0.22, 0.14,
      0.10, 0.06, 0.02,
      0.02, 0.18, 0.22,
      0.18, 0.18, 0.14,
      0.12, 0.18,
      ...zRArc.map(() => 0),
      0.32, 0.35, 0.28,
    ];
    const roofRawOuter = ensureCCW([
      ...zLArc,
      [-8.05, -5.10], [-7.95, -5.40], [-7.95, -7.85],
      [-6.63, -8.12], [-4.38, -8.93], [-3.65, -8.63],
      [-2.93, -8.24], [+0.40, -8.24], [+0.40, -9.12],
      [+1.16, -10.80], [+1.60, -10.94], [+3.45, -10.94],
      [+5.10, -10.10], [+6.80, -8.60],
      ...zRArc,
      [+4.84, -0.25], [+4.06, 0.00], [-8.71, 0.00],
    ]);
    const roofCornerRadii = [
      ...zLArc.map(() => 0),
      0.20, 0.18, 0.18,
      0.20, 0.22, 0.14,
      0.14, 0.14, 0.18,
      0.22, 0.18, 0.18,
      0.24, 0.20,
      ...zRArc.map(() => 0),
      0.32, 0.35, 0.28,
    ];
    // Continuous combat-floor interior envelope matching REV.3 concrete inner walls (+ both ZN bell shafts via narrow necks 'e')
    const roomPolyCCW = ensureCCW([
      [-8.55, -1.73],
      [-9.15, -1.39], [-10.65, -1.39], [-10.65, -2.89], [-9.05, -2.89],
      [-8.55, -3.50], [-7.05, -4.45], [-5.97, -5.05], [-5.97, -7.40],
      [-4.40, -7.93], [-3.77, -7.74], [-2.94, -6.94], [-2.44, -7.24],
      [-0.55, -7.24], [-0.55, -6.24], [+0.40, -6.24], [+1.34, -6.45],
      [+1.34, -8.91], [+1.75, -9.93], [+3.19, -9.93], [+4.26, -9.14],
      [+5.30, -8.20], [+6.65, -8.10], [+8.65, -7.75],
      [+9.22, -8.71], [+10.72, -8.71], [+10.72, -7.21], [+9.25, -7.21],
      [+9.35, -6.28], [+3.90, -1.73],
    ]);
    // Lower floor interior envelope (Um8, Schody/Mk, WC/L, P, Tz, F, A + studna c, B)
    const lowerRoomPolyCCW = ensureCCW([
      [-8.55, -1.73], [-8.55, -3.50], [-7.05, -4.45], [-5.97, -5.05],
      [-5.97, -7.40], [-4.40, -7.93], [-3.77, -7.74], [-2.94, -6.94],
      [-2.44, -7.24], [-0.55, -7.24], [-0.55, -6.24], [+0.40, -6.24],
      [+1.34, -6.45], [+1.34, -8.91], [+1.75, -9.93], [+3.19, -9.93],
      [+4.26, -9.14], [+5.30, -8.20], [+6.65, -8.10], [+9.35, -6.28],
      [+3.90, -1.73],
    ]);
    const mkSteelLK = (id, outXY, inXY, fireDir, z) => makeEmbr(id, 'LK', outXY, inXY, fireDir, z, 1.10);
    const embrasures = [
      // Left main M (2K 15/10 — twin TK vz. 37, firing left 180° toward T-S 28)
      makeEmbr('M-L',  'TK', [-6.97, -6.55], [-5.97, -6.55], [-1, 0], hFloor + 1.42, 1.00),
      // Right main L1 (d3-K 12/20 — 4cm cannon + TK, firing right-rear 214°31' toward T-S 26)
      makeEmbr('L1-R', 'L1', [+4.10, -10.25], [+3.72, -9.53], [+0.71, -0.70], hFloor + 1.42, 0.81),
      // Left auxiliary N (LK 10/20, firing rear-left from left casemate S)
      mkSteelLK('LK-L', [-5.50, -8.53], [-5.18, -7.66], [-0.34, -0.94], hFloor + 1.42),
      // Entry-cover N (LK 10/20, firing rear-right across entrance E from left casemate S)
      mkSteelLK('LK-E', [-3.30, -8.44], [-3.35, -7.34], [+0.45, -0.89], hFloor + 1.50),
      // Right auxiliary N (LK 10/20, firing rear-left from right casemate S crossing fire before E)
      mkSteelLK('LK-R', [+2.52, -10.94], [+2.47, -9.93], [-0.12, -0.99], hFloor + 1.42),
    ];
    // Exact interior load-bearing concrete walls + thin partitions matching REV.3 combat_concrete & combat_partitions!
    const interiorWalls = [
      // Main transverse ~1.0 m load-bearing wall (T27_boj_patro STL: roviny x 1354/1452, t 0,99; otvor −6,32…−4,12 jako plnovýškový průchod, dveře nejsou)
      { x0: +0.65, y0: -8.83, x1: +0.65, y1: -1.75, t: 0.99, kind: 'load', doors: [{ s: 3.61, w: 2.20, h: 2.30 }] },
      // Load-bearing wall between left S / SAS and stair shaft (STL: plochy x −2,62/−1,74, t 0,88, y −7,21…−4,90; otvor −4,90…−3,54)
      { x0: -2.18, y0: -7.21, x1: -2.18, y1: -4.90, t: 0.88, kind: 'load', doors: [{ s: 2.99, w: 1.36, h: 2.00 }] },
      // Thick 1.00 m concrete baffle wall separating left casemate S from main corridor (STL: plochy y −5,43/−4,43, x −6,09…−0,72; dveře z0–1,90)
      { x0: -6.09, y0: -4.93, x1: -0.72, y1: -4.93, t: 1.00, kind: 'load', doors: [{ s: 1.05, w: 0.92, h: 1.90, armored: true }] },
      // SAS flank wall x −1,74…−0,71 (STL t 1,03, y −7,21…−4,43): plnovýškový průchod −6,30…−5,31 + pancéřové dveře −5,31…−4,43 (křídlo z0–1,90 v STL)
      { x0: -1.23, y0: -7.21, x1: -1.23, y1: -4.43, t: 1.03, kind: 'load', doors: [{ s: 1.40, w: 0.99, h: 2.30 }, { s: 2.34, w: 0.88, h: 1.90, armored: true }] },
      // Corridor north walls for MK / T / SV & Up4 (STL: plochy y −3,53/−3,23 → t 0,30, střed −3,38)
      { x0: -7.15, y0: -3.38, x1: -2.61, y1: -3.38, t: 0.30, kind: 'secondary', doors: [{ s: 1.05, w: 0.75, h: 1.90 }, { s: 3.05, w: 0.85, h: 1.95 }] },
      { x0: +0.46, y0: -4.29, x1: +3.73, y1: -4.29, t: 0.31, kind: 'secondary', doors: [{ s: 1.84, w: 0.85, h: 1.95 }] },
      // Utility partitions: MK | T | SV (STL plochy −7,38/−7,10 → −7,24 a −5,69, y dle STL)
      { x0: -7.24, y0: -3.36, x1: -7.24, y1: -1.78, t: 0.28, kind: 'partition', doors: [] },
      { x0: -5.69, y0: -3.23, x1: -5.69, y1: -1.78, t: 0.15, kind: 'partition', doors: [] },
      // Right angled flank mass (STL plochy 1536/1628/1718–1728: souvislá hmota n −2,05…−0,10, t 1,95, osa y −5,57…−6,74)
      { x0: +4.08, y0: -5.57, x1: +5.51, y1: -6.74, t: 1.95, kind: 'load', doors: [{ s: 0.29, w: 0.85, h: 1.95 }] },
      // Right angled wing partitions (⊥ 40°39′ front, STL páry faset: stěny + dveřní křídla v STL, P4 s úzkým otvorem 0,43)
      { x0: +3.84, y0: -4.10, x1: +4.94, y1: -2.78, t: 0.20, kind: 'partition', doors: [] },
      { x0: +6.09, y0: -5.83, x1: +7.12, y1: -4.59, t: 0.50, kind: 'secondary', doors: [] },
      { x0: +7.31, y0: -6.94, x1: +8.39, y1: -5.64, t: 0.25, kind: 'partition', doors: [] },
      { x0: +4.44, y0: -7.60, x1: +5.00, y1: -9.30, t: 0.90, kind: 'load', doors: [{ s: 0.97, w: 0.43, h: 2.00 }] },
    ];
    const lowerWalls = [
      { x0: +0.65, y0: -9.71, x1: +0.65, y1: -1.75, t: 0.99, kind: 'load', doors: [{ s: 5.71, w: 0.90, h: 2.00 }] },
      { x0: -2.47, y0: -7.15, x1: -2.47, y1: -1.74, t: 0.45, kind: 'load', doors: [{ s: 3.15, w: 0.90, h: 2.00 }] },
      { x0: -5.95, y0: -4.92, x1: -2.70, y1: -4.92, t: 0.45, kind: 'secondary', doors: [{ s: 1.65, w: 0.85, h: 1.95 }] },
      { x0: -2.20, y0: -4.45, x1: +0.40, y1: -4.45, t: 0.40, kind: 'secondary', doors: [{ s: 1.25, w: 0.80, h: 1.90 }] },
      { x0: +1.35, y0: -5.65, x1: +4.50, y1: -5.65, t: 0.40, kind: 'secondary', doors: [{ s: 1.20, w: 0.85, h: 1.95 }] },
      { x0: +3.10, y0: -5.45, x1: +3.10, y1: -1.74, t: 0.30, kind: 'secondary', doors: [{ s: 1.35, w: 0.85, h: 1.95 }] },
    ];
    const interiorRooms = [
      { code: 'Z LK', x: bellL[0], y: bellL[1], color: '#8fb8d8' },
      { code: 'MK', x: -7.85, y: -2.85 },
      { code: 'T', x: -6.48, y: -2.60 },
      { code: 'SV', x: -4.15, y: -2.60 },
      { code: 'N2', sub: 'schody', x: -0.95, y: -2.65, color: '#d9a441' },
      { code: 'Up4', x: +2.65, y: -2.85 },
      { code: 'Md3', x: +5.65, y: -4.35 },
      { code: 'Mk·MK', x: +7.45, y: -5.85 },
      { code: 'Z LK', x: bellR[0], y: bellR[1], color: '#8fb8d8' },
      { code: 'S', sub: 'M+2N', x: -4.45, y: -6.65, size: 9.5 },
      { code: 'SAS', x: -1.85, y: -5.85, color: '#e6b85c' },
      { code: 'E', x: -0.08, y: -6.65, color: '#f09579' },
      { code: 'S', sub: 'L1+N', x: +2.65, y: -8.65, size: 9.5 },
    ];
    cfg = {
      id: 'to-ts-27', code: 'T-S 27', shortStamp: 'T-S 27 Nad vesnici I',
      name: 'TO — T-S 27 „Nad vesnicí“ (Odolov · 2 patra · odolnost I)',
      odolnost: 'I', tFront: 1.75, tSide: 1.00, tRear: 1.00,
      hFloor, hInt, hKorpus, hRoof, hTotal, rRoof,
      twoStory: {
        kind: 'stairs', tBase, hLower, tSlabLow, zBaseBot, zLowerBot,
        opening: { x0: -2.61, y0: -3.23, x1: -0.26, y1: -1.76 },
        lowerRoomPolyCCW, lowerWalls,
        bunks: [
          { cx: -5.80, cy: -2.55, len: 1.85, w: 0.78, tiers: 3, stepZ: 0.56 },
          { cx: -3.85, cy: -2.55, len: 1.85, w: 0.78, tiers: 3, stepZ: 0.56 },
        ],
        wc: [{ cx: +4.10, cy: -4.40, facing: Math.PI }],
        washrooms: [{ cx: +1.90, cy: -2.70, facing: Math.PI / 2, troughW: 0.82 }],
      },
      rawOuter, cornerRadii, roomPolyCCW, embrasures,
      interiorWalls, interiorRooms,
      door: { outXY: [-0.075, -7.24], inXY: [-0.075, -6.24], w: 0.86, h: 1.94, sillZ: hFloor + 0.06, dir: [0, -1], noWingWall: true },
      bells: [
        { kind: 'ZN (LK vz.26)', isCupola: false, x: bellL[0], y: bellL[1], rOuter: 1.03, rInner: 0.71, hExposed: 1.15 },
        { kind: 'ZN (LK vz.26)', isCupola: false, x: bellR[0], y: bellR[1], rOuter: 1.03, rInner: 0.71, hExposed: 1.15 },
      ],
      vents: [],
      overhangsX: [],
      roofRawOuter,
      roofCornerRadii,
      angledDitches: [
        { pRear: [-6.95, -7.70], pFront: [-7.00, -5.40], nOut: [-1, 0], w: 2.35, lipT: 0.85, chamfer: 0.35, noFrontLip: true, closeFront: true, zRimOverride: hFloor },
        { pRear: [+3.45, -10.94], pFront: [+5.20, -9.18], nOut: [+0.709, -0.705], w: 2.25, lipT: 0.85, chamfer: 0.30, noFrontLip: true, closeFront: true, zRimOverride: hFloor },
      ],
      footingChains: [
        [[-6.95, -7.70], [-6.63, -8.12], [-4.38, -8.93], [-3.65, -8.63], [-2.93, -8.24], [-0.55, -8.24]],
        [[+0.40, -9.12], [+1.16, -10.80], [+1.60, -10.94], [+3.45, -10.94]],
      ],
      lowerThickeningChains: [
        [[-2.93, -8.24], [-0.55, -8.24]],
        [[+0.40, -9.12], [+1.16, -10.80], [+1.60, -10.94]],
      ],
      ditchesX: [],
      pinsList: [
        // T27_strecha STL: 9 kruhových čepových klobouků Ø 50 cm (2,41–2,59), pozice dle STL (Cx 1338/y 1225)
        { x: +0.60, y: -5.88 }, { x: +1.25, y: -10.31 }, { x: +9.97, y: -9.32 }, { x: +10.10, y: -5.98 },
        { x: +3.81, y: -0.66 }, { x: -4.79, y: -0.66 }, { x: -6.43, y: -7.64 }, { x: -10.64, y: -3.35 }, { x: -10.13, y: -0.56 },
      ],
      // Exact historical crew of T-S 27 = 24 men (Crew Parity + Anti-Collision Rule: 15 combat floor + 9 lower floor)
      crew: [
        // Left casemate S (M-L + LK-L + LK-E): 4 men
        { role: 'střelec M-L (dvojče TK)',   x: -4.25, y: -6.55, facing: Math.PI, pose: 'gunner' },
        { role: 'nabíječ M-L',               x: -3.50, y: -6.15, facing: Math.PI, pose: 'loader' },
        { role: 'střelec LK-L',              x: -4.85, y: -7.25, facing: -2.0,    pose: 'gunner' },
        { role: 'střelec LK-E (ochrana E)',  x: -3.75, y: -6.95, facing: -1.2,    pose: 'gunner' },
        // Right casemate S (L1-R + LK-R): 4 men
        { role: 'střelec L1-R (4cm kanón)',  x: +1.95, y: -7.75, facing: -0.78,        pose: 'gunner' },
        { role: 'nabíječ L1-R',              x: +3.25, y: -7.25, facing: -0.78,        pose: 'loader' },
        { role: 'střelec LK-R',              x: +2.25, y: -9.45, facing: -Math.PI / 2, pose: 'gunner' },
        { role: 'nabíječ LK-R',              x: +1.85, y: -8.85, facing: -0.70,        pose: 'loader' },
        // Left & right Z LK bells: 3 men
        { role: 'pozorovatel levého zvonu Z LK',  x: bellL[0], y: bellL[1], facing: Math.PI / 2, pose: 'periscope' },
        { role: 'podavač levého zvonu',           x: -8.55,    y: -2.45,    facing: Math.PI,     pose: 'loader' },
        { role: 'pozorovatel pravého zvonu Z LK', x: bellR[0], y: bellR[1], facing: -0.5,        pose: 'periscope' },
        // Command post SV, telephone T, Up4 & SAS guard: 4 men
        { role: 'velitel srubu (SV)',             x: -4.15, y: -2.55, facing: Math.PI / 2,  pose: 'commander' },
        { role: 'telefonista (T)',                x: -6.45, y: -2.55, facing: Math.PI / 2,  pose: 'loader' },
        { role: 'poddůstojník (Up4)',             x: +2.35, y: -2.65, facing: Math.PI / 2,  pose: 'commander' },
        { role: 'strážný vchodu (SAS)',           x: -1.45, y: -5.65, facing: -Math.PI / 2, pose: 'gunner' },
        // Lower floor: 6 resting on 2x 3-tier bunks + filtrovna F + umývárna + WC = 9 men
        { role: 'odpočívající voják (Um8 palanda 1/1)', floor: 'lower', pose: 'resting', x: -5.80, y: -2.55, zOff: 0.14, facing: 0 },
        { role: 'odpočívající voják (Um8 palanda 1/2)', floor: 'lower', pose: 'resting', x: -5.80, y: -2.55, zOff: 0.70, facing: 0 },
        { role: 'odpočívající voják (Um8 palanda 1/3)', floor: 'lower', pose: 'resting', x: -5.80, y: -2.55, zOff: 1.26, facing: 0 },
        { role: 'odpočívající voják (Um8 palanda 2/1)', floor: 'lower', pose: 'resting', x: -3.85, y: -2.55, zOff: 0.14, facing: Math.PI },
        { role: 'odpočívající voják (Um8 palanda 2/2)', floor: 'lower', pose: 'resting', x: -3.85, y: -2.55, zOff: 0.70, facing: Math.PI },
        { role: 'odpočívající voják (Um8 palanda 2/3)', floor: 'lower', pose: 'resting', x: -3.85, y: -2.55, zOff: 1.26, facing: Math.PI },
        { role: 'obsluha filtrovny (F)',                floor: 'lower', pose: 'ventilator', x: +3.95, y: -3.10, facing: Math.PI / 2 },
        { role: 'voják v umývárně (A/Um)',              floor: 'lower', pose: 'washing',    x: +1.90, y: -2.70, facing: Math.PI / 2 },
        { role: 'voják na WC (L+WC)',                   floor: 'lower', pose: 'sitting_wc', x: +4.10, y: -4.40, facing: Math.PI },
      ],
      stampCenter: [-0.8, -5.2], stampBox: [11.0, 2.4],
    };
  } else if (toObject === 'ts-28') {
    // T-S 28 „Nad pramenem“ (ŽSV VI. Trutnov, podúsek 4./VI. Odolov · 2 patra · 557 m³ · 22 mužů)
    // Geometrie bojového patra a stropnice odměřena z přesného STL modelu (docs: T-S28-boj_patro.stl +
    // T-S28-strecha.stl, Vilda 23.12.2026) — řezy z = 80 cm (dveře otevřené), 200 cm (nad překlady),
    // 120–150 cm (střílny) a 215–460 cm (stropnice, zvony). Model NENÍ kopírován: z řezů jsou odvozeny
    // parametrické obrysy (obálka vnějších zdí, vnitřní zdi jako samostatné stěny s dveřmi, osy střílen).
    // Transformace STL (cm) → model (m): X = (x − 640) / 100 (osa vchodu E = 0), Y = (y − 988,7) / 100 (líc čela = 0).
    const hFloor = 0.00, hInt = 2.10, hKorpus = 2.10, hRoof = 1.50, hTotal = 3.60, rRoof = 0.50;
    const tBase = 0.30, hLower = 2.00, tSlabLow = 0.30;
    const zLowerBot = hFloor - tSlabLow - hLower; // -2,30 m
    const zBaseBot = zLowerBot - tBase;           // -2,60 m
    const bellL = [-5.225, -2.404]; // dělostřelecký pozorovací zvon Zp (Ø 162 cm)
    const bellR = [5.294, -1.97]; // pěchotní zvon Z LK (4 střílny, Ø 160 cm, předsazený vpřed)
    // Obrys bojového patra (vnější líc zdí, z = 2,00 m) včetně oblouků uší kolem zvonů
    const rawOuter = ensureCCW([
      [0.49, -9.537], [0.505, -10.16], [0.585, -10.331], [0.724, -10.461], [0.86, -10.52], [2.502, -10.934],
      [2.809, -10.997], [3.036, -10.944], [5.459, -9.737],
      [5.629, -9.591], [5.691, -9.482], [5.724, -9.356], [5.725, -9.232], [5.693, -9.109], [4.47, -6.667],
      [7.822, -2.777], [7.897, -2.661], [7.962, -2.403], [7.995, -2.066], [7.987, -1.733], [7.94, -1.412],
      [7.855, -1.099], [7.739, -0.809], [7.583, -0.523], [7.396, -0.26], [7.193, -0.034], [6.961, 0.172],
      [6.707, 0.35], [6.44, 0.496], [6.161, 0.61], [5.865, 0.694], [5.558, 0.745], [5.261, 0.76],
      [4.788, 0.717], [4.32, 0.589], [3.882, 0.38], [3.431, 0.061], [3.232, 0.001], [-3.858, 0.0],
      [-3.998, 0.023], [-4.354, 0.17], [-4.675, 0.26], [-5.01, 0.311], [-5.333, 0.32], [-5.773, 0.27],
      [-6.196, 0.152], [-6.6, -0.036], [-6.963, -0.284], [-7.219, -0.518], [-7.447, -0.789], [-7.639, -1.089],
      [-7.791, -1.413], [-7.899, -1.754], [-7.961, -2.102], [-7.977, -2.464], [-7.947, -2.816], [-7.863, -3.007],
      [-5.28, -6.477], [-6.207, -8.073], [-6.255, -8.213], [-6.26, -8.361], [-6.22, -8.507], [-6.139, -8.634],
      [-5.28, -9.487], [-4.888, -10.679], [-4.808, -10.821], [-4.652, -10.95], [-4.462, -11.002], [-2.506, -11.002],
      [-2.334, -10.922], [-0.49, -9.537],
    ]);
    const cornerRadii = rawOuter.map(() => 0);
    // Obrys stropnice: kryje i výklenky hlavních střílen M (krakorce nad oběma M) — z = 2,15 m
    const roofRawOuter = ensureCCW([
      [3.036, -10.944], [5.467, -9.733], [5.694, -9.474], [5.704, -5.235], [7.832, -2.765], [7.962, -2.403],
      [7.99, -1.773], [7.87, -1.146], [7.611, -0.569], [7.227, -0.068], [6.799, 0.291], [6.301, 0.557],
      [5.772, 0.713], [5.198, 0.759], [4.3, 0.581], [3.875, 0.376], [3.421, 0.056], [3.211, 0.0],
      [-3.858, 0.0], [-4.749, 0.275], [-5.512, 0.308], [-6.389, 0.072], [-7.154, -0.453], [-7.561, -0.958],
      [-7.837, -1.541], [-7.968, -2.177], [-7.945, -2.823], [-7.862, -3.008], [-6.569, -4.746], [-6.243, -8.446],
      [-4.779, -10.854], [-4.42, -11.009], [2.507, -10.935], [2.817, -10.997],
    ]);
    const roofCornerRadii = roofRawOuter.map(() => 0);
    // Obálka vnitřního prostoru = vnitřní líce obvodových zdí (vč. šachet obou zvonů a krčků 'e');
    // vnitřní zdi (chodba, E, Upd2, MK) jsou samostatné stěny s dveřmi níže.
    const roomPolyCCW = ensureCCW([
      [5.817, -2.512], [5.947, -2.335], [6.021, -2.138], [6.039, -1.926], [5.998, -1.716], [5.899, -1.523],
      [5.756, -1.369], [5.574, -1.259], [5.363, -1.202], [5.146, -1.207], [4.942, -1.27], [4.764, -1.387],
      [4.62, -1.553], [4.522, -1.782], [4.502, -2.032], [4.566, -2.279], [4.703, -2.488], [4.11, -3.177],
      [3.61, -2.757], [3.61, -1.977], [-3.57, -1.987], [-3.57, -2.757], [-3.9, -3.387], [-3.9, -4.317],
      [-4.55, -4.317], [-4.76, -4.097], [-4.76, -2.995], [-4.598, -2.808], [-4.504, -2.577], [-4.489, -2.327],
      [-4.556, -2.084], [-4.645, -1.938], [-4.764, -1.816], [-4.906, -1.723], [-5.066, -1.664], [-5.237, -1.642],
      [-5.409, -1.658], [-5.569, -1.711], [-5.716, -1.8], [-5.838, -1.917], [-5.933, -2.062], [-5.992, -2.22],
      [-6.015, -2.39], [-6.002, -2.552], [-5.951, -2.713], [-5.87, -2.856], [-5.76, -2.978], [-5.76, -4.347],
      [-4.7, -5.737], [-4.25, -6.547], [-5.25, -8.257], [-4.45, -9.077], [-4.08, -10.117], [-2.72, -10.117],
      [-1.38, -9.077], [0.49, -9.067], [1.42, -9.727], [2.78, -10.047], [4.66, -9.117], [3.36, -6.537],
      [5.35, -4.267], [4.76, -3.747],
    ]);
    // Dolní patro (Um6/Up2, A+F, R/SV2, studna, PHM) — centrální blok pod chodbou a čelními místnostmi
    const lowerRoomPolyCCW = ensureCCW([
      [-4.50, -5.587], [1.30, -5.587], [1.30, -4.887], [3.50, -4.887],
      [3.50, -2.087], [-3.40, -2.087], [-3.40, -2.887], [-4.50, -3.887],
    ]);
    const mkSteelLK = (id, outXY, inXY, fireDir, z) => makeEmbr(id, 'LK', outXY, inXY, fireDir, z, 0.92);
    // Střílny dle STL (řezy z = 95–155 cm): 2× M (dvojče TK) ve vybrání pod krakorci + 5× N (LK vz. 26)
    const embrasures = [
      makeEmbr('M-L', 'TK', [-5.544, -6.931], [-4.746, -7.396], [-0.864, 0.503], hFloor + 1.22, 0.92),
      makeEmbr('M-R', 'TK', [4.712, -7.151], [3.88, -7.569], [0.894, 0.449], hFloor + 1.22, 0.93),
      mkSteelLK('N1-L', [-5.649, -5.982], [-4.928, -5.438], [-0.798, -0.603], hFloor + 1.20),
      mkSteelLK('N2-L', [-5.157, -9.861], [-4.279, -9.559], [-0.946, -0.325], hFloor + 1.20),
      mkSteelLK('N3-E', [-1.067, -9.97], [-1.612, -9.257], [0.607, -0.794], hFloor + 1.20),
      mkSteelLK('N4-E', [1.884, -10.778], [2.1, -9.887], [-0.236, -0.972], hFloor + 1.20),
      mkSteelLK('N5-R', [4.776, -6.312], [4.085, -5.71], [0.754, -0.656], hFloor + 1.20),
    ];
    const interiorWalls = [
      // Jižní stěna chodby (0,81 m) mezi chodbou a levou S / vchodem E — dveře do levé S
      { x0: -4.62, y0: -6.142, x1: +1.42, y1: -6.142, t: 0.81, kind: 'load', doors: [{ s: 1.74, w: 0.98, h: 1.90 }] },
      // Severní stěna chodby (0,35 m) — dveře do Upd2
      { x0: -2.83, y0: -4.582, x1: +1.42, y1: -4.582, t: 0.35, kind: 'secondary', doors: [{ s: 0.83, w: 1.00, h: 1.90 }] },
      // Příčka MK | Upd2 (0,32 m)
      { x0: -2.67, y0: -4.60, x1: -2.67, y1: -1.95, t: 0.32, kind: 'secondary', doors: [] },
      // Nosná stěna Upd2 | N2·Žv (0,93 m)
      { x0: +0.945, y0: -4.60, x1: +0.945, y1: -1.95, t: 0.93, kind: 'load', doors: [] },
      // Nosný blok levá S | vchodová chodba E (0,87 m)
      { x0: -0.945, y0: -9.10, x1: -0.945, y1: -6.40, t: 0.87, kind: 'load', doors: [] },
      // Nosný blok E | pravá S (0,93 m) — pancéřové dveře z E doprava do pravé S
      { x0: +0.955, y0: -9.727, x1: +0.955, y1: -6.40, t: 0.93, kind: 'load', doors: [{ s: 2.70, w: 1.00, h: 1.90, armored: true }] },
    ];
    const lowerWalls = [
      { x0: -0.80, y0: -5.587, x1: -0.80, y1: -2.087, t: 0.30, kind: 'secondary', doors: [{ s: 0.55, w: 0.80, h: 1.85 }] },
    ];
    const interiorRooms = [
      { code: 'Zp', sub: 'pozor.', x: bellL[0], y: bellL[1], color: '#8fb8d8' },
      { code: 'MK', x: -3.20, y: -3.387 },
      { code: 'Upd2', x: -1.02, y: -3.187 },
      { code: 'N2·Žv', x: +2.50, y: -3.387, color: '#d9a441' },
      { code: 'Z LK', sub: '4 stř.', x: bellR[0], y: bellR[1], color: '#8fb8d8' },
      { code: 'Chodba', x: -1.60, y: -5.237 },
      { code: 'S', sub: 'M+3N', x: -3.40, y: -8.387, size: 9.5 },
      { code: 'E', x: 0.00, y: -8.287, color: '#f09579' },
      { code: 'S', sub: 'M+2N', x: +3.00, y: -8.387, size: 9.5 },
    ];
    cfg = {
      id: 'to-ts-28', code: 'T-S 28', shortStamp: 'T-S 28 Nad pramenem',
      name: 'TO — T-S 28 „Nad pramenem“ (Odolov · 2 patra · Zp + Z LK)',
      odolnost: 'I', tFront: 1.98, tSide: 1.00, tRear: 0.90,
      hFloor, hInt, hKorpus, hRoof, hTotal, rRoof,
      twoStory: {
        kind: 'ladder', tBase, hLower, tSlabLow, zBaseBot, zLowerBot,
        opening: { x0: +1.51, y0: -4.656, x1: +2.535, y1: -3.417 },
        lowerRoomPolyCCW, lowerWalls,
        bunks: [
          { cx: -2.75, cy: -4.687, len: 1.85, w: 0.78, tiers: 3, stepZ: 0.56 },
          { cx: -2.35, cy: -2.987, len: 1.75, w: 0.76, tiers: 2, stepZ: 0.62 },
        ],
        wc: [{ cx: +0.20, cy: -4.40, facing: -Math.PI / 2 }],
        washrooms: [{ cx: +0.20, cy: -2.85, facing: Math.PI / 2, troughW: 0.80 }],
      },
      twoStoryLadder: { tBase, hLower, tSlabLow, zBaseBot, zLowerBot, hatch: { x0: +1.51, y0: -4.656, x1: +2.535, y1: -3.417 } },
      rawOuter, cornerRadii, roomPolyCCW, embrasures,
      interiorWalls, interiorRooms,
      // Vchod E: přímá chodbička 0,97 m z týlového výklenku mezi křídly (líc y = 0,35 m STL)
      door: { outXY: [0.0, -9.537], inXY: [0.0, -9.067], w: 0.90, h: 1.94, sillZ: hFloor + 0.06, dir: [0, -1], noWingWall: true },
      // Granátový skluz v týlové stěně levé S (STL řez z = 125 cm, x = 294 cm)
      grenadeChute: { outXY: [-3.46, -11.007], inXY: [-3.46, -10.117], zOut: hFloor + 1.10, zIn: hFloor + 1.30, r: 0.08 },
      bells: [
        {
          kind: 'Zp (pozorovací)', isCupola: false, x: bellL[0], y: bellL[1], rOuter: 0.81, rInner: 0.70, hExposed: 1.08,
          rampAngleRad: (308 * Math.PI) / 180, rampLength: 1.98,
          slitAngles: [96, 156, 216].map(d => (d * Math.PI) / 180),
        },
        {
          kind: 'Z LK (4 střílny)', isCupola: false, x: bellR[0], y: bellR[1], rOuter: 0.80, rInner: 0.70, hExposed: 1.08,
          rampAngleRad: (224 * Math.PI) / 180, rampLength: 1.98,
          slitAngles: [19, 79, 139, 319].map(d => (d * Math.PI) / 180),
        },
      ],
      vents: [],
      overhangsX: [],
      roofRawOuter,
      roofCornerRadii,
      // Diamantové příkopy = jámy v předpolí obou hlavních střílen M (STL z = −7 cm: čtyřúhelík sevřený stěnou M
      // a stěnou N, šířka 1,33 m). Obdélník je prodloužen za kout M|N (+0,57 m do betonu stěny N), aby jáma
      // dosedla až na líc stěny N — jinak by mezi jámou a stěnou N zůstal klen (podsek formy).
      angledDitches: [
        { pRear: [-6.28, -8.197], pFront: [-4.994, -5.984], nOut: [-0.864, 0.503], w: 1.33, lipT: 0.42, chamfer: 0.22, noFrontLip: true, zRimOverride: hFloor },
        { pRear: [5.386, -8.493], pFront: [4.219, -6.166], nOut: [0.894, 0.448], w: 1.33, lipT: 0.42, chamfer: 0.22, noFrontLip: true, zRimOverride: hFloor },
      ],
      // Sokl / rovnanina podél týlových zdí obou křídel
      footingChains: [
        [[-5.28, -9.487], [-4.888, -10.679], [-4.462, -11.002], [-2.506, -11.002], [-0.49, -9.537]],
        [[0.49, -9.537], [0.86, -10.52], [2.502, -10.934], [3.036, -10.944], [5.459, -9.737], [5.693, -9.109]],
      ],
      lowerThickeningChains: [],
      ditchesX: [],
      // Spojovací čepy stropnice — pozice dle STL (válce Ø 47 cm na koruně zdí, objímky Ø 52 cm = vůle 0,2 mm v 1:100)
      pinsList: [
        { x: -7.015, y: -2.686 }, { x: -5.335, y: -0.696 }, { x: -4.705, y: -6.276 }, { x: 5.155, y: -9.296 }, { x: 1.055, y: -9.986 }, { x: -4.375, y: -10.456 }, { x: 3.945, y: -0.697 }, { x: 6.905, y: -2.036 },
      ],
      // Historická osádka T-S 28 = 22 mužů (15 bojové patro + 7 dolní patro), bez kolizí, reálné funkce
      crew: [
        // Levá S (M-L) + N1/N2/N3: 5 mužů
        { role: 'střelec M-L (dvojče TK)',     x: -3.752, y: -7.974, facing: 2.614, pose: 'gunner' },
        { role: 'nabíječ M-L',                 x: -4.054, y: -8.493, facing: 2.614, pose: 'loader' },
        { role: 'střelec N1-L (levé křídlo)',  x: -4.50, y: -5.087, facing: -2.494, pose: 'gunner' },
        { role: 'střelec N2-L (levý týl)',     x: -3.65, y: -9.437, facing: -2.81, pose: 'gunner' },
        { role: 'střelec N3-E (ochrana E)',    x: -2.40, y: -9.137, facing: -0.918, pose: 'gunner' },
        // Pravá S (M-R) + N4/N5: 4 muži
        { role: 'střelec M-R (dvojče TK)',     x: 2.852, y: -8.085, facing: 0.465, pose: 'gunner' },
        { role: 'nabíječ M-R',                 x: 3.121, y: -8.622, facing: 0.465, pose: 'loader' },
        { role: 'střelec N4-E (ochrana E)',    x: 2.25, y: -9.287, facing: -1.809, pose: 'gunner' },
        { role: 'střelec N5-R (pravé křídlo)', x: 3.90, y: -5.037, facing: -0.716, pose: 'gunner' },
        // Zvony Zp + Z LK: 3 muži
        { role: 'dělostřelecký pozorovatel (Zp)', x: bellL[0], y: bellL[1], facing: Math.PI / 2, pose: 'periscope' },
        { role: 'zapisovatel / spojař (Zp)',      x: -5.25, y: -3.787, facing: Math.PI, pose: 'loader' },
        { role: 'pozorovatel / střelec (Z LK)',   x: 5.27, y: -1.90, facing: Math.PI / 2, pose: 'periscope' },
        // Velitel (Upd2) + strážný chodby: 2 muži
        { role: 'velitel srubu (Upd2)',           x: -1.00, y: -3.187, facing: Math.PI / 2, pose: 'commander' },
        { role: 'strážný chodby',                 x: -0.40, y: -5.237, facing: Math.PI, pose: 'gunner' },
        // Dolní patro: 5 odpočívajících na palandách (Um6 / Up2) + A+F + WC + Umývárna = 8 mužů
        { role: 'odpočívající voják (Um6 palanda #1)', floor: 'lower', pose: 'resting', x: -2.75, y: -4.687, zOff: 0.14, facing: 0 },
        { role: 'odpočívající voják (Um6 palanda #2)', floor: 'lower', pose: 'resting', x: -2.75, y: -4.687, zOff: 0.70, facing: 0 },
        { role: 'odpočívající voják (Um6 palanda #3)', floor: 'lower', pose: 'resting', x: -2.75, y: -4.687, zOff: 1.26, facing: 0 },
        { role: 'odpočívající poddůstojník (Up2 #1)',  floor: 'lower', pose: 'resting', x: -2.35, y: -2.987, zOff: 0.14, facing: Math.PI },
        { role: 'odpočívající poddůstojník (Up2 #2)',  floor: 'lower', pose: 'resting', x: -2.35, y: -2.987, zOff: 0.76, facing: Math.PI },
        { role: 'obsluha filtrovny a strojovny (A+F)', floor: 'lower', pose: 'ventilator', x: 2.80, y: -2.687, facing: Math.PI / 2 },
        { role: 'voják na WC',                         floor: 'lower', pose: 'sitting_wc', x: +0.20, y: -4.40, facing: -Math.PI / 2 },
        { role: 'voják v umývárně',                    floor: 'lower', pose: 'washing',    x: +0.20, y: -2.85, facing: Math.PI / 2 },
      ],
      stampCenter: [0.0, -5.6], stampBox: [9.0, 2.2],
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

function getTOKonkretniFiringArcs(spec) {
  return (spec.embrasures || []).map(em => makeFiringArc(em.inXY, em.fireDir, 30, em.z - 0.55, 0.32));
}

function buildTOKonkretniFrontalMound(spec) {
  const { cfg, dimsM, embrasures } = spec;
  const { hFloor, hRoofBase: hTotal, rRoof } = dimsM;
  const { details } = spec.opts;
  const zGround = (cfg.twoStory && hFloor === 0) ? -0.35 : 0;
  const zWallTop = hTotal - rRoof;
  const hasRoofTurf = Boolean(details.grassMound && !cfg.steppedUpperTier);
  const zTurfSeam = hTotal + 0.22;
  const outer = ensureCCW(spec.outerRing);
  const protectOuter = cfg.roofRawOuter
    ? ensureCCW(roundPolygonCorners(cfg.roofRawOuter, cfg.roofCornerRadii || spec.cornerRadii, 2))
    : outer;
  const firingArcs = getTOKonkretniFiringArcs(spec);

  const avoidCircles = [];
  for (const em of embrasures) {
    avoidCircles.push({ x: em.outXY[0], y: em.outXY[1], r: 2.15 });
  }
  if (cfg.door) {
    avoidCircles.push({ x: cfg.door.outXY[0], y: cfg.door.outXY[1], r: 2.60 });
  }
  if (cfg.grenadeChute) {
    avoidCircles.push({ x: cfg.grenadeChute.outXY[0], y: cfg.grenadeChute.outXY[1], r: 1.40 });
  }
  for (const d of (cfg.ditches || [])) {
    const cx = (d.x0 != null && d.x1 != null) ? (d.x0 + d.x1) * 0.5 : d.x;
    const cy = (d.y0 != null && d.y1 != null) ? (d.y0 + d.y1) * 0.5 : d.y;
    if (Number.isFinite(cx) && Number.isFinite(cy)) {
      const rD = (d.x0 != null && d.x1 != null) ? (Math.hypot(d.x1 - d.x0, d.y1 - d.y0) * 0.55 + 0.6) : 2.2;
      avoidCircles.push({ x: cx, y: cy, r: rD });
    }
  }

  const isFrontFiring = spec.toObject === 'mjs-13a';
  const chains = extractSafeBlindChains(outer, {
    firingArcs,
    avoidCircles,
    normalFilter: isFrontFiring
      ? (n) => n[1] < 0.25
      : (n) => n[1] > -0.22,
    minChainLen: 2.4,
    trimEndsM: 0.55,
  });

  const mound = new MeshBuilder(1e-5);
  const useTex = Boolean(details.moundTexture && !spec.opts.lego);
  const dst = useTex ? new MeshBuilder(1e-5) : mound;
  const seamChains = [];
  for (const ch of chains) {
    const res = addContourEmbankmentLobe(dst, {
      chainPts: ch,
      outerPolyCCW: protectOuter,
      zGround, zWallTop, zDeck: hTotal, rRoof, hasRoofTurf, zTurfSeam,
      runM: Math.min(4.2, Math.max(2.6, (hTotal - zGround) * 0.78)),
      firingArcs,
      maxStepM: 0.65,
      wallEps: cfg.roofRawOuter ? 0.040 : 0.025,
      hugFillet: true,
      seamReachM: 0.11,
      // Trávník s násepem má inset 0,04 (effExtraInset v addRoofGrassCap): vrch náspu smí dovnitř jen 0,032,
      // jinak nad střechou prořízne lem trávníku (T-S 27 overlap 1–4 mm³ od commitu c0f0ef2).
      seamReachMaxM: 0.032,
    });
    if (res.seamChain.length >= 2) seamChains.push(res.seamChain);
  }
  if (useTex && dst.faces.length > 0) {
    const texMb = applyTurfTextureToMesh(dst, {
      zLockBottom: zGround, ampM: 0.085, noiseScaleM: 2.0, maxEdgeM: 0.72, subdivRounds: 2,
      concretePolyCCW: protectOuter,
      seamChains: hasRoofTurf ? seamChains : null,
      firingArcs, positiveOnly: true,
    });
    mound.mergeFrom(texMb, 1.0);
  }
  return { mound, seamChains: seamChains.length ? seamChains : null };
}

// ============================================================================
// WATERTIGHT 3D BUILDER FOR ALL 13 CONCRETE HISTORICAL TO OBJECTS
// ============================================================================
export function buildTOKonkretniModel(spec, csg = null) {
  const { mmPerM, cfg, embrasures, bells } = spec;
  const { hFloor, hKorpus, hRoofBase: hTotal, rRoof } = spec.dimsM;
  const { details, equipment } = spec.opts;
  const outer = ensureCCW(spec.outerRing);
  const parts = {};

  const roofPolyBase = cfg.roofRawOuter || spec.rawOuter;
  const bellObstacles = [
    ...(cfg.turretOR ? [{ x: cfg.turretOR.x, y: cfg.turretOR.y, r: 2.55 }] : []),
    ...(cfg.mortarGJA ? [{ x: cfg.mortarGJA.x, y: cfg.mortarGJA.y, r: 3.40 }] : []),
    ...bells.filter(b => !b.zOffset).map(b => ({ x: b.x, y: b.y, r: (b.rOuter || 1.03) + 0.35 })),
  ];
  const roofGrassCutouts = () => {
    const clearM = 0.25 / Math.max(1, mmPerM);
    const { grassCuts, csgCuts, earDiscs } = buildBellRoofCutouts(bells, roofPolyBase, rRoof, mmPerM, bellObstacles, { lego: Boolean(spec.opts.lego) });
    const pushBoth = (c) => { grassCuts.push(c); csgCuts.push(c); };
    if (cfg.turretOR) pushBoth({ x: cfg.turretOR.x, y: cfg.turretOR.y, r: 2.58 + clearM });
    if (cfg.mortarGJA) pushBoth({ x: cfg.mortarGJA.x, y: cfg.mortarGJA.y, r: 3.48 + clearM });
    if (cfg.steppedUpperTier) {
      const t = cfg.steppedUpperTier;
      pushBoth({ x: (t.x0 + t.x1) / 2, y: (t.y0 + t.y1) / 2, r: Math.hypot(t.x1 - t.x0, t.y1 - t.y0) * 0.52 });
    }
    if (details.periscopes && cfg.vents) {
      for (const v of cfg.vents) pushBoth({ x: v.x, y: v.y, r: 0.34 + clearM });
    }
    return { grassCuts, csgCuts, earDiscs };
  };

  const removableArmor = Boolean(details.removableArmor);
  const addWallWithTexts = (mb, a, b, z0, z1) => {
    const segLen = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (segLen > 1.5 && cfg.roofWallTexts) {
      for (const wt of cfg.roofWallTexts) {
        const dx = wt.p1[0] - wt.p0[0], dy = wt.p1[1] - wt.p0[1], l2 = dx * dx + dy * dy;
        const proj = (p) => ((p[0] - wt.p0[0]) * dx + (p[1] - wt.p0[1]) * dy) / l2;
        const dist = (p) => Math.abs((p[0] - wt.p0[0]) * dy - (p[1] - wt.p0[1]) * dx) / Math.sqrt(l2);
        if (dist(a) < 0.05 && dist(b) < 0.05 && proj(a) > -0.05 && proj(b) < 1.05 && proj(b) > proj(a)) {
          addDebossedWallText(mb, a, b, z0, z1, wt.text, {
            depthM: 0.05,
            ...(wt.maxHeightM != null ? { maxHeightM: wt.maxHeightM } : {}),
            ...(wt.maxWidthM != null ? { maxWidthM: wt.maxWidthM } : {}),
          });
          return;
        }
      }
    }
    mb.addVerticalWall(a, b, z0, z1);
  };
  const twoS = cfg.twoStory || null;

  const addRoofSpecialFeatures = (concreteMb, metalMb, pancirMb = null, zLedge = null, zDeck = hTotal) => {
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
    for (const oh of cfg.overhangsX || []) {
      addKrakorecOverhang(concreteMb, oh.xWall, oh.side, oh.y1, oh.y2, hKorpus, hTotal, oh.proj);
    }
    for (const kp of cfg.krakorecPolys || []) {
      const pts = ensureCCW(kp.pts);
      const zBot = hKorpus;
      const zTop = hTotal - rRoof - 0.02;
      concreteMb.addHorizontalCap(pts, [], zBot, false);
      concreteMb.addHorizontalCap(pts, [], zTop, true);
      for (let i = 0; i < pts.length; i++) {
        const q0 = pts[i], q1 = pts[(i + 1) % pts.length];
        if (kp.text && kp.textEdge) {
          const e0 = kp.pts[kp.textEdge[0]], e1 = kp.pts[kp.textEdge[1]];
          const matchFwd = Math.hypot(q0[0] - e0[0], q0[1] - e0[1]) < 1e-3 && Math.hypot(q1[0] - e1[0], q1[1] - e1[1]) < 1e-3;
          const matchRev = Math.hypot(q0[0] - e1[0], q0[1] - e1[1]) < 1e-3 && Math.hypot(q1[0] - e0[0], q1[1] - e0[1]) < 1e-3;
          if (matchFwd || matchRev) {
            addDebossedWallText(concreteMb, q0, q1, zBot, zTop, kp.text, { depthM: 0.05 });
            continue;
          }
        }
        concreteMb.addVerticalWall(q0, q1, zBot, zTop);
      }
    }
    if (cfg.frontOverhangY) {
      const fo = cfg.frontOverhangY;
      addFrontKrakorecY(concreteMb, fo.x1, fo.x2, fo.yWall, fo.sideY, hKorpus, hTotal, fo.proj);
    }
    const clearM = 0.28 / Math.max(1, mmPerM);
    for (const b of bells) {
      const bPoly = (b.zOffset && cfg.steppedUpperTier)
        ? ensureCCW([[cfg.steppedUpperTier.x0, cfg.steppedUpperTier.y1], [cfg.steppedUpperTier.x0, cfg.steppedUpperTier.y0], [cfg.steppedUpperTier.x1, cfg.steppedUpperTier.y0], [cfg.steppedUpperTier.x1, cfg.steppedUpperTier.y1]])
        : roofPolyBase;
      const bRRoof = b.zOffset ? 0.32 : rRoof;
      const rp = computeBellRampParams(b, bPoly, bRRoof, {
        obstacles: b.zOffset ? [] : bellObstacles,
        cornerRadii: b.zOffset ? null : (cfg.roofCornerRadii || spec.cornerRadii),
        avoidBox: b.zOffset ? null : (cfg.steppedUpperTier || null),
      });
      if (pancirMb && zLedge != null && !b.zOffset) {
        addBellConcreteTopology(concreteMb, b.x, b.y, hTotal, {
          ...rp, zDeck, socketHoleR: (b.rOuter || 1.03) + clearM,
          grassPoly: (cfg.roofRawOuter || spec.rawOuter), grassInset: 0.14, grassRise: 0.24,
        });
        addArmoredBellOrCupola(pancirMb, null, b.x, b.y, hTotal, {
          ...rp, fireAngleRad: b.fireAngleRad, slitAngles: b.slitAngles,
          buriedSkirtZ: zLedge + 0.015,
        });
      } else {
        const zB = hTotal + (b.zOffset || 0);
        addArmoredBellOrCupola(metalMb, concreteMb, b.x, b.y, zB, {
          ...rp, zDeck: b.zOffset ? zB : zDeck, fireAngleRad: b.fireAngleRad, slitAngles: b.slitAngles,
        });
      }
    }
    if (cfg.turretOR) addMGTurretOR(metalMb, concreteMb, cfg.turretOR.x, cfg.turretOR.y, hTotal, cfg.turretOR.isRaised);
    if (cfg.mortarGJA) addMortarCupolaGJA(metalMb, concreteMb, cfg.mortarGJA.x, cfg.mortarGJA.y, hTotal);
    if (details.periscopes && cfg.vents) {
      const vh = (spec.opts.lego && details.grassMound) ? Math.max(0.38, (LEGO_PLATE_MIN_H + 1.0) / mmPerM) : 0.38;
      for (const v of cfg.vents) {
        metalMb.addCylinder(v.x, v.y, 0.18, hTotal - 0.24, hTotal + vh, 12);
        metalMb.addFrustum(v.x, v.y, 0.32, 0.11, hTotal + vh - 0.04, hTotal + vh + 0.14, 12);
      }
    }
  };

  const addDitches = (concreteMb, zDitchBot = 0, zRimOverride = null) => {
    const zRim = zRimOverride != null ? zRimOverride : Math.max(zDitchBot + 0.35, hFloor - 0.06);
    for (const d of cfg.ditchesX || []) {
      addDiamondDitch(concreteMb, d.xWall, d.side, d.y1, d.y2, zDitchBot, zRim, d.w);
    }
    for (const ad of cfg.angledDitches || []) {
      const dx = ad.pFront[0] - ad.pRear[0], dy = ad.pFront[1] - ad.pRear[1];
      const len = Math.hypot(dx, dy);
      const dirU = [dx / len, dy / len];
      const nOut = ad.nOut;
      const lipT = ad.lipT || 0.42;
      const ch = ad.chamfer || 0;
      const zRimAd = ad.zRimOverride != null ? ad.zRimOverride : zRim;
      const zFloorD = zDitchBot + 0.30;
      const p = (u, w) => [ad.pRear[0] + dirU[0] * u + nOut[0] * w, ad.pRear[1] + dirU[1] * u + nOut[1] * w];
      const addPrism = (ptsUW, za, zb) => {
        const ring = ensureCCW(ptsUW.map(([u, w]) => p(u, w)));
        concreteMb.addHorizontalCap(ring, [], za, false);
        concreteMb.addHorizontalCap(ring, [], zb, true);
        for (let i = 0; i < ring.length; i++) concreteMb.addVerticalWall(ring[i], ring[(i + 1) % ring.length], za, zb);
      };
      const mkBox = (u0, u1, w0, w1, za, zb) => addPrism([[u0, w0], [u1, w0], [u1, w1], [u0, w1]], za, zb);

      // Ditch floor (with 45° outer rear chamfer if configured)
      const floorUW = ch > 0
        ? [[-0.1, 0.0], [len + 0.1, 0.0], [len + 0.1, ad.w], [-0.1 + ch, ad.w], [-0.1, ad.w - ch]]
        : [[-0.1, 0.0], [len + 0.1, 0.0], [len + 0.1, ad.w], [-0.1, ad.w]];
      addPrism(floorUW, zDitchBot, zFloorD);

      // Single continuous L/U-shaped retaining wall (0.95 m thick inward, 45° chamfer at outer rear corner)
      const extF = ad.frontWallExtend || 0;
      const wallUW = [];
      wallUW.push([-0.1, 0.01]);
      wallUW.push([-0.1 + lipT, 0.01]);
      wallUW.push([-0.1 + lipT, ad.w - lipT]);
      wallUW.push([len + 0.08 + extF, ad.w - lipT]);
      if (ad.closeFront) {
        // Closed diamond: the front closing wall is integrated into the same
        // ring as a notch (gallery stays at u=len+0.08, closing wall sits
        // behind at full width). A separate leg prism would duplicate the
        // faces collinear with the outer wall → non-manifold edges.
        wallUW.push([len + 0.08 + extF, 0.01]);
        wallUW.push([len + 0.08 + extF + lipT, 0.01]);
        wallUW.push([len + 0.08 + extF + lipT, ad.w]);
      } else {
        wallUW.push([len + 0.08 + extF, ad.w]);
      }
      if (ch > 0) {
        wallUW.push([-0.1 + ch, ad.w]);
        wallUW.push([-0.1, ad.w - ch]);
      } else {
        wallUW.push([-0.1, ad.w]);
      }
      addPrism(wallUW, zFloorD - 0.02, zRimAd);

      if (!ad.noFrontLip) {
        mkBox(len + 0.1 - lipT, len + 0.1, 0.01, ad.w - lipT - 0.01, zFloorD - 0.02, zRimAd - 0.006);
      }
      // (closed diamond is now part of the retaining-wall ring above)
      if (ad.mortarHood) {
        const mh = ad.mortarHood;
        const zHoodTop = zRimAd + 0.22;
        const zHoodBot = zRimAd - 0.12;
        mkBox(mh.u0, mh.u1, -0.02, mh.proj, zHoodBot, zHoodTop);
        mkBox(mh.u0, mh.u0 + 0.28, -0.02, mh.proj - 0.01, zFloorD - 0.02, zHoodBot + 0.01);
        mkBox(mh.u1 - 0.28, mh.u1, -0.02, mh.proj - 0.01, zFloorD - 0.02, zHoodBot + 0.01);
      }
      if (ad.l1Recess) {
        const lr = ad.l1Recess;
        // Fill above recess (zTop..hKorpus) and below recess (zDitchBot..zBot) flush with xOut
        if (zDitchBot < lr.zBot - 0.01) {
          concreteMb.addBox(lr.xOut, lr.y0, zDitchBot, lr.xIn, lr.y1, lr.zBot);
        }
        if (zRimOverride == null && (spec.opts.mode === 'exterior' || zDitchBot >= hFloor - 0.55)) {
          concreteMb.addBox(lr.xOut, lr.y0, lr.zTop, lr.xIn, lr.y1, hKorpus);
        }
      }
    }
    const footChains = cfg.footingChains || (cfg.footingChain ? [cfg.footingChain] : []);
    const thickChains = cfg.lowerThickeningChains || (cfg.lowerThickeningChain ? [cfg.lowerThickeningChain] : []);
    const zF0 = Math.max(zDitchBot, hFloor);
    const zF1 = zF0 + 0.40;
    const proj = 0.42;
    for (const ch of footChains) {
      if (!ch || ch.length < 2) continue;
      // Build a single continuous watertight sloped footing ribbon with smooth mitered/rounded corners
      const inPts = [];
      const outPts = [];
      for (let i = 0; i < ch.length; i++) {
        const prev = ch[Math.max(0, i - 1)];
        const curr = ch[i];
        const next = ch[Math.min(ch.length - 1, i + 1)];
        let nx = 0, ny = 0;
        if (i > 0) {
          const dx = curr[0] - prev[0], dy = curr[1] - prev[1], l = Math.hypot(dx, dy) || 1;
          nx += dy / l; ny += -dx / l;
        }
        if (i < ch.length - 1) {
          const dx = next[0] - curr[0], dy = next[1] - curr[1], l = Math.hypot(dx, dy) || 1;
          nx += dy / l; ny += -dx / l;
        }
        const nl = Math.hypot(nx, ny) || 1;
        nx /= nl; ny /= nl;
        inPts.push([curr[0] - nx * 0.02, curr[1] - ny * 0.02]);
        outPts.push([curr[0] + nx * proj, curr[1] + ny * proj]);
      }
      const botPoly = ensureCCW([...inPts, ...outPts.slice().reverse()]);
      concreteMb.addHorizontalCap(botPoly, [], zF0, false);
      for (let i = 0; i < ch.length - 1; i++) {
        const ia0 = concreteMb.addVertex(inPts[i][0], inPts[i][1], zF0);
        const ib0 = concreteMb.addVertex(inPts[i + 1][0], inPts[i + 1][1], zF0);
        const iaO = concreteMb.addVertex(outPts[i][0], outPts[i][1], zF0);
        const ibO = concreteMb.addVertex(outPts[i + 1][0], outPts[i + 1][1], zF0);
        const ia1 = concreteMb.addVertex(inPts[i][0], inPts[i][1], zF1);
        const ib1 = concreteMb.addVertex(inPts[i + 1][0], inPts[i + 1][1], zF1);
        concreteMb.addTri(ia0, ia1, ib1); concreteMb.addTri(ia0, ib1, ib0);
        concreteMb.addTri(iaO, ibO, ib1); concreteMb.addTri(iaO, ib1, ia1);
        if (i === 0) concreteMb.addTri(ia0, iaO, ia1);
        if (i === ch.length - 2) concreteMb.addTri(ib0, ib1, ibO);
      }
    }
    if (zDitchBot < hFloor - 0.05) {
      for (const chL of thickChains) {
        if (!chL || chL.length < 2) continue;
        const inL = [], outL = [];
        for (let i = 0; i < chL.length; i++) {
          const prev = chL[Math.max(0, i - 1)], curr = chL[i], next = chL[Math.min(chL.length - 1, i + 1)];
          let nx = 0, ny = 0;
          if (i > 0) { const dx = curr[0] - prev[0], dy = curr[1] - prev[1], l = Math.hypot(dx, dy) || 1; nx += dy / l; ny += -dx / l; }
          if (i < chL.length - 1) { const dx = next[0] - curr[0], dy = next[1] - curr[1], l = Math.hypot(dx, dy) || 1; nx += dy / l; ny += -dx / l; }
          const nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl;
          inL.push([curr[0] - nx * 0.02, curr[1] - ny * 0.02]);
          outL.push([curr[0] + nx * proj, curr[1] + ny * proj]);
        }
        const thickPoly = ensureCCW([...inL, ...outL.slice().reverse()]);
        concreteMb.addHorizontalCap(thickPoly, [], zDitchBot, false);
        concreteMb.addHorizontalCap(thickPoly, [], hFloor - 0.005, true);
        for (let i = 0; i < thickPoly.length; i++) {
          concreteMb.addVerticalWall(thickPoly[i], thickPoly[(i + 1) % thickPoly.length], zDitchBot, hFloor - 0.005);
        }
      }
    }
    if (cfg.frontDitchY) {
      const fd = cfg.frontDitchY;
      const lipT = 0.42;
      concreteMb.addBox(fd.x0, fd.y0, zDitchBot, fd.x1, fd.y1, zDitchBot + 0.32);
      concreteMb.addBox(fd.x0 + 0.01, fd.y1 - lipT, zDitchBot + 0.28, fd.x1 - 0.01, fd.y1 - 0.005, zRim);
      concreteMb.addBox(fd.x0 + 0.005, fd.y0 + 0.01, zDitchBot + 0.28, fd.x0 + lipT, fd.y1 - 0.012, zRim - 0.006);
      concreteMb.addBox(fd.x1 - lipT, fd.y0 + 0.01, zDitchBot + 0.28, fd.x1 - 0.005, fd.y1 - 0.012, zRim - 0.006);
    }
  };

  const addApron = (concreteMb, zApronBot = 0) => {
    if (cfg.door && cfg.door.dir[1] < -0.5) {
      const dx = cfg.door.outXY[0], dy = cfg.door.outXY[1];
      if (cfg.door.fullPorchApron) {
        const [ax0, ay0, ax1, ay1] = cfg.door.fullPorchApron;
        concreteMb.addBox(ax0, ay0, zApronBot, ax1, ay1, hFloor + 0.04);
      } else {
        concreteMb.addBox(dx - 1.10, dy - 1.15, zApronBot, dx + 1.10, dy + 0.04, hFloor + 0.04);
      }
      if (!cfg.door.noWingWall) {
        concreteMb.addBox(dx + 1.02, dy - 1.12, zApronBot, dx + 1.38, dy + 0.06, cfg.door.sillZ + 1.15);
      }
    }
  };

  if (spec.opts.mode === 'exterior') {
    const concrete = new MeshBuilder(1e-5);
    const metal = new MeshBuilder(1e-5);
    const pancirM = removableArmor ? new MeshBuilder(1e-5) : null;
    const zExtBot = (twoS && details.includeLowerFloor)
      ? twoS.zBaseBot
      : ((twoS && hFloor === 0) ? -0.35 : 0);
    const zWallTop = hTotal - rRoof;
    const ops = new Map();
    const pushOp = (seg, op) => { if (!seg) return; if (!ops.has(seg.idx)) ops.set(seg.idx, []); ops.get(seg.idx).push(op); };

    const useSepEmbr = Boolean(details.separateEmbrasures) && isSeparateEmbrasuresScaleAllowed(spec.scaleDenom);
    const embrCol = useSepEmbr ? new EmbrasurePlateCollector(mmPerM) : null;
    for (let ei = 0; ei < embrasures.length; ei++) {
      const em = embrasures[ei];
      const seg = findSegmentContaining(outer, em.outXY[0], em.outXY[1], 0.22);
      if (!seg) continue;
      const du = (em.concreteOuterW / 2) / seg.len;
      const op = { u0: Math.max(0.03, seg.u - du), u1: Math.min(0.97, seg.u + du), z0: em.z - em.concreteOuterH / 2, z1: em.z + em.concreteOuterH / 2 };
      pushOp(seg, op);
      const r0 = openingRingOnSegment(seg.a, seg.b, op.u0, op.u1, op.z0, op.z1);
      const dx = seg.b[0] - seg.a[0], dy = seg.b[1] - seg.a[1];
      const dirU = [dx / seg.len, dy / seg.len], normalIn = [-dy / seg.len, dx / seg.len];
      const uMid = (op.u0 + op.u1) * 0.5;
      const cXY = [seg.a[0] + uMid * dx, seg.a[1] + uMid * dy];
      const steps = details.embrasureSteps ? em.steps : [em.steps[0], em.steps[em.steps.length - 1]];
      if (embrCol) {
        embrCol.addEmbrasure(concrete, {
          rOut: r0, rInner: null, centerXY: cXY, dirU, normalIn, zMid: em.z,
          wallT: em.wallT, steps, closedBack: true,
          segMarginM: Math.min(op.u0, 1 - op.u1) * seg.len,
          label: em.label || `S${ei + 1}`,
        });
      } else {
        const r1 = centeredRectRing(cXY, dirU, normalIn, em.wallT * 0.80, em.concreteOuterW - 0.02, em.z, em.concreteOuterH - 0.02);
        concrete.addSteppedTunnel([r0, r1], true);
        addSteppedEmbrasureInsert(metal, cXY, dirU, normalIn, em.z, em.wallT, steps, em.concreteOuterW - 0.01, em.concreteOuterH - 0.01, true);
      }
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

    const { grassCuts, csgCuts, earDiscs } = roofGrassCutouts();
    const roofRawOuter = cfg.roofRawOuter || spec.rawOuter;
    const roofCornerRadii = cfg.roofCornerRadii || spec.cornerRadii;
    const roofOuter = cfg.roofRawOuter ? roundPolygonCorners(roofRawOuter, roofCornerRadii, 2) : outer;
    const roofLegoOpts = spec.opts.lego
      ? { lego: true, mmPerM, studPts: computeRoofLegoStuds(roofRawOuter, roofCornerRadii, rRoof, 0.14, 2, mmPerM, csgCuts) }
      : null;

    addGenericBottomStamp(concrete, outer, cfg.shortStamp, mmPerM, {
      centerX: cfg.stampCenter[0], centerY: cfg.stampCenter[1], maxWidthM: cfg.stampBox[0], maxHeightM: cfg.stampBox[1], zBase: zExtBot,
    });
    if (cfg.roofRawOuter) {
      // Lower body up to hKorpus, overlapped by seamless full-krakorec roof slab (hKorpus - 0.02 .. hTotal)
      const gc = cfg.grenadeChute;
      const segChute = gc ? findSegmentContaining(outer, gc.outXY[0], gc.outXY[1], 0.25) : null;
      for (let i = 0; i < outer.length; i++) {
        const a = outer[i], b = outer[(i + 1) % outer.length];
        if (segChute && i === segChute.idx) {
          const ringOut = concrete.addVerticalWallWithCircularOpening(
            a, b, zExtBot, hKorpus, segChute.u, gc.zOut, gc.r / segChute.len, gc.r * 1.18, 12, ops.get(i)
          );
          const dx = b[0] - a[0], dy = b[1] - a[1], nIn = [-dy / segChute.len, dx / segChute.len];
          const ringIn = ringOut.map(([x, y, z]) => [x + nIn[0] * 0.65, y + nIn[1] * 0.65, z + (gc.zIn - gc.zOut)]);
          concrete.addPolyTunnel([ringOut, ringIn], false);
          // Cap inner circular opening of blind chute pocket
          const cIn = ringIn.reduce((acc, p) => [acc[0] + p[0] / ringIn.length, acc[1] + p[1] / ringIn.length, acc[2] + p[2] / ringIn.length], [0, 0, 0]);
          const ic = concrete.addVertex(cIn[0], cIn[1], cIn[2]);
          const ivs = ringIn.map(p => concrete.addVertex(p[0], p[1], p[2]));
          for (let k = 0; k < ivs.length; k++) concrete.addTri(ivs[k], ivs[(k + 1) % ivs.length], ic);
        } else {
          addWallWithMultiOpenings(concrete, a, b, zExtBot, hKorpus, ops.get(i));
        }
      }
      concrete.addHorizontalCap(outer, [], hKorpus, true);
      const zRoofBot = hKorpus - 0.02;
      for (let i = 0; i < roofOuter.length; i++) {
        addWallWithTexts(concrete, roofOuter[i], roofOuter[(i + 1) % roofOuter.length], zRoofBot, zWallTop);
      }
      concrete.addHorizontalCap(roofOuter, [], zRoofBot, false);
    } else {
      for (let i = 0; i < outer.length; i++) {
        addWallWithMultiOpenings(concrete, outer[i], outer[(i + 1) % outer.length], zExtBot, zWallTop, ops.get(i));
      }
    }
    const clearMExt = 0.28 / Math.max(1, mmPerM);
    const extHoleCircles = removableArmor
      ? bells.filter(b => !b.zOffset).map(b => ({ x: b.x, y: b.y, r: (b.rOuter || 1.03) + clearMExt }))
      : [];
    const extCurbRings = (details.roofCurb && !spec.opts.lego && !cfg.steppedUpperTier)
      ? tryBuildRoofCurbRings(roofRawOuter, roofCornerRadii, rRoof, 2, { drop: 0.12, rimW: 0.22, chamferW: 0.06 }, extHoleCircles)
      : null;
    const zExtDeck = extCurbRings ? (hTotal - extCurbRings.drop) : hTotal;
    let extTopHolesCW = [], extZLedge = null;
    if (removableArmor) {
      extZLedge = Math.min(zExtDeck - 0.35, hKorpus + Math.max(0.32, (zExtDeck - hKorpus) * 0.24));
      for (const b of bells) {
        if (b.zOffset) continue;
        const rSock = (b.rOuter || 1.03) + clearMExt;
        const pts = [];
        for (let k = 0; k < 24; k++) { const a = (2 * Math.PI * k) / 24; pts.push([b.x + rSock * Math.cos(a), b.y + rSock * Math.sin(a)]); }
        const rcw = ensureCW(pts);
        extTopHolesCW.push(rcw);
        for (let k = 0; k < 24; k++) concrete.addVerticalWall(rcw[k], rcw[(k + 1) % 24], extZLedge, zExtDeck);
        concrete.addHorizontalCap(ensureCCW(pts), [], extZLedge, true);
      }
    }
    addRoundedRoofLoft(concrete, roofRawOuter, roofCornerRadii, zWallTop, hTotal, rRoof, 6, 2, roofLegoOpts, extTopHolesCW, extCurbRings);
    addDitches(concrete, zExtBot);
    addApron(concrete, zExtBot);
    addRoofSpecialFeatures(concrete, metal, pancirM, extZLedge, zExtDeck);

    const printable = mergeAll([concrete, metal]);
    parts.exterior = {
      label: 'Exteriér (1 díl)',
      mesh: printable, qa: printable.verifyManifold(),
      submeshes: [
        { key: 'concrete', color: MATERIAL_COLORS.concrete, positionsMm: concrete.toPositionArray(mmPerM) },
        { key: 'metal',    color: MATERIAL_COLORS.metal,    positionsMm: metal.toPositionArray(mmPerM) },
      ],
    };
    if (pancirM && pancirM.faces.length) {
      parts.pancir = {
        label: 'Pancéřové prvky — zvony / kopule (vytahovací)',
        mesh: pancirM, qa: pancirM.verifyManifold(), attachedToRoof: true,
        submeshes: [{ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: pancirM.toPositionArray(mmPerM) }],
      };
    }

    let extSeamChains = null;
    if (details.earthMound) {
      const { mound, seamChains } = buildTOKonkretniFrontalMound(spec);
      extSeamChains = seamChains;
      if (mound.faces.length > 0) {
        parts.mound = {
          label: 'Čelní a boční ochranný zához (samostatný díl)',
          mesh: mound, qa: mound.verifyManifold(),
          submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: mound.toPositionArray(mmPerM) }],
        };
      }
    }
    if (details.grassMound && !cfg.steppedUpperTier) {
      const grass = new MeshBuilder(1e-5);
      const grassExtra = {
        moundTexture: Boolean(details.moundTexture),
        seamChains: extSeamChains,
        ampM: 0.080, noiseScaleM: 2.0, maxEdgeM: 0.72,
        firingArcs: getTOKonkretniFiringArcs(spec),
        earDiscs,
      };
      addRoofGrassCap(grass, roofRawOuter, roofCornerRadii, hTotal, rRoof, 0.14, 0.24, 2, grassCuts, roofLegoOpts, grassExtra);
      if (csg && csgCuts.length && !spec.opts.lego) {
        carveVerticalCutoutsCsg(csg, grass, csgCuts, mmPerM, 24);
      }
      parts.grass = {
        label: 'Terénní zához na stropnici (tráva)',
        mesh: grass, qa: grass.verifyManifold(),
        submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: grass.toPositionArray(mmPerM) }],
      };
    }
    if (embrCol) { const ep = embrCol.buildPart(); if (ep) parts.embrasures = ep; }
  } else {
    const useSepEmbr = Boolean(details.separateEmbrasures) && isSeparateEmbrasuresScaleAllowed(spec.scaleDenom);
    const embrCol = useSepEmbr ? new EmbrasurePlateCollector(mmPerM) : null;
    const holeRoom = ensureCW(spec.roomPolyCCW);
    const outerOps = new Map(), roomOps = new Map();
    const pushOp = (m, seg, op) => { if (!seg) return; if (!m.has(seg.idx)) m.set(seg.idx, []); m.get(seg.idx).push(op); };

    const addEmbrasuresAndDoorTo = (cMb, mMb) => {
      for (let ei = 0; ei < embrasures.length; ei++) {
        const em = embrasures[ei];
        const sOut = findSegmentContaining(outer, em.outXY[0], em.outXY[1], 0.22);
        const sIn  = findSegmentContaining(holeRoom, em.inXY[0], em.inXY[1], 0.30);
        if (!sOut || !sIn) continue;
        const opOut = { u0: Math.max(0.03, sOut.u - (em.concreteOuterW / 2) / sOut.len), u1: Math.min(0.97, sOut.u + (em.concreteOuterW / 2) / sOut.len), z0: em.z - em.concreteOuterH / 2, z1: em.z + em.concreteOuterH / 2 };
        const opIn  = { u0: Math.max(0.03, sIn.u - (em.innerW / 2) / sIn.len), u1: Math.min(0.97, sIn.u + (em.innerW / 2) / sIn.len), z0: em.z - em.innerH / 2, z1: em.z + em.innerH / 2 };
        pushOp(outerOps, sOut, opOut);
        pushOp(roomOps,  sIn,  opIn);
        const rOut = openingRingOnSegment(sOut.a, sOut.b, opOut.u0, opOut.u1, opOut.z0, opOut.z1);
        const rInRaw = openingRingOnSegment(sIn.a, sIn.b, opIn.u0, opIn.u1, opIn.z0, opIn.z1);
        const rIn = [rInRaw[1], rInRaw[0], rInRaw[3], rInRaw[2]];
        const dx = sOut.b[0] - sOut.a[0], dy = sOut.b[1] - sOut.a[1];
        const dirU = [dx / sOut.len, dy / sOut.len], normalIn = [-dy / sOut.len, dx / sOut.len];
        const uMid = (opOut.u0 + opOut.u1) * 0.5;
        const cXY = [sOut.a[0] + uMid * dx, sOut.a[1] + uMid * dy];
        const dWallActual = Math.max(0.92, em.wallT, Math.hypot(cXY[0] - em.inXY[0], cXY[1] - em.inXY[1]));
        em._gunInXY = [cXY[0] + normalIn[0] * dWallActual, cXY[1] + normalIn[1] * dWallActual];
        em._gunFireDir = [-normalIn[0], -normalIn[1]];
        const steps = details.embrasureSteps ? em.steps : [em.steps[0], em.steps[em.steps.length - 1]];
        if (embrCol) {
          embrCol.addEmbrasure(cMb, {
            rOut, rInner: rIn, centerXY: cXY, dirU, normalIn, zMid: em.z,
            wallT: em.wallT, innerW: em.innerW, innerH: em.innerH, steps, closedBack: false,
            segMarginM: Math.min(opOut.u0, 1 - opOut.u1) * sOut.len,
            label: em.label || `S${ei + 1}`, attachedToUpper: Boolean(twoS),
          });
        } else {
          cMb.addSteppedTunnel([rOut, rIn], false);
          addSteppedEmbrasureInsert(mMb, cXY, dirU, normalIn, em.z, em.wallT, steps, em.concreteOuterW - 0.01, em.concreteOuterH - 0.01, false);
        }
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
          cMb.addSteppedTunnel([rOut, [rInRaw[1], rInRaw[0], rInRaw[3], rInRaw[2]]], false);
        }
      }
    };

    let rimLegoPts = [];
    if (twoS) {
      // TRUE 3-PART VERTICAL SPLIT FOR ALL 7 TWO-STORY CONCRETE HISTORICAL TO OBJECTS!
      //   1. parts.korpus      = 1. Dolní patro (zBaseBot .. zSplit)
      //   2. parts.horniPatro  = 2. Horní bojové patro vč. stropu dolního patra (zSplit .. hKorpus)
      //   3. parts.strecha     = 3. Stropnice (hKorpus .. hTotal)
      const zSplit = hFloor - twoS.tSlabLow;
      const lowRoomCCW = ensureCCW(twoS.lowerRoomPolyCCW || spec.roomPolyCCW);
      const lowHoleRoom = ensureCW(lowRoomCCW);
      const op = twoS.opening;
      const openCW = ensureCW([[op.x0, op.y0], [op.x1, op.y0], [op.x1, op.y1], [op.x0, op.y1]]);
      const lowerRimLegoPts = spec.opts.lego ? computeLegoRimPoints(outer, [lowHoleRoom], mmPerM) : [];

      // --- PART 1: 1. DOLNÍ PATRO ---
      const lowC = new MeshBuilder(1e-5);
      const lowM = new MeshBuilder(1e-5);
      addGenericBottomStamp(lowC, outer, cfg.shortStamp, mmPerM, {
        centerX: cfg.stampCenter[0], centerY: cfg.stampCenter[1], maxWidthM: cfg.stampBox[0], maxHeightM: cfg.stampBox[1], zBase: twoS.zBaseBot,
      });
      addLegoFloorTop(lowC, lowRoomCCW, [], twoS.zLowerBot, spec.opts.lego, spec.mmPerM);
      for (let i = 0; i < outer.length; i++) lowC.addVerticalWall(outer[i], outer[(i + 1) % outer.length], twoS.zBaseBot, zSplit);
      for (let i = 0; i < lowHoleRoom.length; i++) lowC.addVerticalWall(lowHoleRoom[i], lowHoleRoom[(i + 1) % lowHoleRoom.length], twoS.zLowerBot, zSplit);
      if (lowerRimLegoPts.length > 0) {
        addLegoStudCap(lowC, outer, [lowHoleRoom], zSplit, lowerRimLegoPts, mmPerM);
      } else {
        lowC.addHorizontalCap(outer, [lowHoleRoom], zSplit, true);
        if (details.roofPins && spec.pins && spec.pins.list) {
          for (const pp of spec.pins.list) lowC.addFrustum(pp.x, pp.y, spec.pins.r, spec.pins.r * 0.84, zSplit - 0.02, zSplit + spec.pins.h, 12);
        }
      }
      for (const w of twoS.lowerWalls || []) addInteriorWallWithDoors(lowC, lowM, w, twoS.zLowerBot, zSplit, mmPerM);
      if (cfg.vyShaft) {
        const v = cfg.vyShaft;
        addFortressShaftVy(lowC, lowM, v.cx, v.cy, v.wX, v.dY, twoS.zLowerBot, zSplit, { doorSide: v.doorSide, dualLift: v.dualLift, mmPerM });
      }
      if (twoS.kind === 'stairs') {
        addTwoFlightStaircase(lowC, lowM, op.x0, op.y0, op.x1, op.y1, twoS.zLowerBot, zSplit - 0.02, { stepsPerFlight: 6 });
      } else if (twoS.kind === 'ladder') {
        // Vertical steel wall ladder in lower floor up to zSplit (StM-S 33!)
        const lx0 = (op.x0 + op.x1) / 2 - 0.22, lx1 = (op.x0 + op.x1) / 2 + 0.22, ly = op.y1 - 0.08;
        lowM.addBox(lx0 - 0.03, ly - 0.03, twoS.zLowerBot, lx0 + 0.03, ly + 0.03, zSplit - 0.02);
        lowM.addBox(lx1 - 0.03, ly - 0.03, twoS.zLowerBot, lx1 + 0.03, ly + 0.03, zSplit - 0.02);
        for (let r = 0; r < 6; r++) {
          const rz = twoS.zLowerBot + 0.24 + r * 0.30;
          if (rz < zSplit - 0.08) lowM.addBox(lx0 + 0.032, ly - 0.02, rz - 0.02, lx1 - 0.032, ly + 0.02, rz + 0.02);
        }
      }
      if (cfg.turretOR) {
        // Lower turret hydraulic drive column & recoil pit base directly under OR!
        lowM.addCylinder(cfg.turretOR.x, cfg.turretOR.y, 1.15, twoS.zLowerBot - 0.01, zSplit - 0.06, 18);
      }
      if (cfg.mortarGJA) {
        // Lower 120mm mortar turntable pedestal & ammo hoist under G/JA!
        lowM.addCylinder(cfg.mortarGJA.x, cfg.mortarGJA.y, 1.35, twoS.zLowerBot - 0.01, zSplit - 0.06, 18);
      }
      addDitches(lowC, twoS.zLowerBot, zSplit);

      const lowMetal = new MeshBuilder(1e-5), lowWood = new MeshBuilder(1e-5), lowCrew = new MeshBuilder(1e-5);
      if (equipment.crates || equipment.tables || equipment.crew) {
        for (const bk of twoS.bunks || []) {
          addTOBunkBed(lowWood, bk.cx, bk.cy, twoS.zLowerBot, {
            tiers: bk.tiers || 2, len: bk.len || 1.94, w: bk.w || 0.80, stepZ: bk.stepZ || 0.56, facing: bk.facing ?? 0,
          });
        }
        for (const w of twoS.wc || []) {
          addTOWCUnit(lowWood, lowMetal, w.cx, w.cy, twoS.zLowerBot, w.facing ?? -Math.PI / 2);
        }
        for (const ws of twoS.washrooms || []) {
          addTOWashroomUnit(lowWood, lowMetal, ws.cx, ws.cy, twoS.zLowerBot, ws.facing ?? Math.PI / 2, ws.troughW || 0.90);
        }
      }
      if (equipment.crew) {
        for (const p of cfg.crew) {
          if (p.floor === 'lower') addSoldier1938(lowCrew, p.x, p.y, p.facing, twoS.zLowerBot + (p.zOff || 0), p.pose);
        }
      }

      const lowKindLbl = twoS.kind === 'stairs' ? 'schodiště + zázemí'
        : twoS.kind === 'vy' ? 'šachta Vý + muniční sklady / zázemí'
        : 'ocelový žebřík + zázemí';
      const lowBare = mergeAll([lowC, lowM]);
      const lowEqOnly = mergeAll([lowMetal, lowWood, lowCrew]);
      const lowFull = mergeAll([lowC, lowM, lowMetal, lowWood, lowCrew]);
      parts.korpus = {
        label: `1. Dolní patro (${cfg.code} · ${lowKindLbl})`,
        mesh: lowBare, combinedMesh: lowFull,
        qa: lowBare.verifyManifold(), combinedQa: lowFull.verifyManifold(),
        submeshes: [
          { key: 'concrete', color: MATERIAL_COLORS.concrete, positionsMm: lowC.toPositionArray(mmPerM) },
          ...(lowM.faces.length ? [{ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: lowM.toPositionArray(mmPerM) }] : []),
        ],
      };
      const lowEqSubs = [];
      if (lowWood.faces.length)  lowEqSubs.push({ key: 'woodFurniture', color: MATERIAL_COLORS.woodFurniture, positionsMm: lowWood.toPositionArray(mmPerM) });
      if (lowMetal.faces.length) lowEqSubs.push({ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: lowMetal.toPositionArray(mmPerM) });
      if (lowCrew.faces.length)  lowEqSubs.push(makeCrewSubmesh(lowCrew, mmPerM, MATERIAL_COLORS.crew));
      if (lowEqSubs.length) parts.equipmentLower = { label: 'Vybavení dolního patra (palandy, WC, umývárna + osádka)', mesh: lowEqOnly, qa: lowEqOnly.verifyManifold(), submeshes: lowEqSubs };

      // --- PART 2: 2. HORNÍ PATRO VČ. STROPU DOLNÍHO PATRA (flat base at zSplit!) ---
      const upC = new MeshBuilder(1e-5);
      const upM = new MeshBuilder(1e-5);
      addEmbrasuresAndDoorTo(upC, upM);

      if (lowerRimLegoPts.length > 0) {
        addLegoSocketCap(upC, outer, [openCW], zSplit, lowerRimLegoPts, mmPerM);
      } else if (details.roofPins && spec.pins && spec.pins.list) {
        const zSock = zSplit + spec.pins.h + spec.pins.clearH;
        const socketRingsCW = [];
        for (const pp of spec.pins.list) {
          const rc = [];
          for (let k = 0; k < 12; k++) { const an = (2 * Math.PI * k) / 12; rc.push([pp.x + (spec.pins.r + spec.pins.clearR) * Math.cos(an), pp.y + (spec.pins.r + spec.pins.clearR) * Math.sin(an)]); }
          socketRingsCW.push(ensureCW(rc));
        }
        upC.addHorizontalCap(outer, [openCW, ...socketRingsCW], zSplit, false);
        for (const ring of socketRingsCW) {
          for (let k = 0; k < ring.length; k++) upC.addVerticalWall(ring[k], ring[(k + 1) % ring.length], zSplit, zSock);
          upC.addHorizontalCap(ring, [], zSock, false);
        }
      } else {
        upC.addHorizontalCap(outer, [openCW], zSplit, false);
      }

      const gc = cfg.grenadeChute;
      const segChuteOut = gc ? findSegmentContaining(outer, gc.outXY[0], gc.outXY[1], 0.25) : null;
      const segChuteIn = gc ? findSegmentContaining(holeRoom, gc.inXY[0], gc.inXY[1], 0.35) : null;
      let chuteRingOut = null, chuteRingIn = null;
      for (let i = 0; i < outer.length; i++) {
        const a = outer[i], b = outer[(i + 1) % outer.length];
        if (segChuteOut && segChuteIn && i === segChuteOut.idx) {
          chuteRingOut = upC.addVerticalWallWithCircularOpening(
            a, b, zSplit, hKorpus, segChuteOut.u, gc.zOut, gc.r / segChuteOut.len, gc.r * 1.18, 12, outerOps.get(i)
          );
        } else {
          addWallWithMultiOpenings(upC, a, b, zSplit, hKorpus, outerOps.get(i));
        }
      }
      for (let k = 0; k < openCW.length; k++) upC.addVerticalWall(openCW[k], openCW[(k + 1) % openCW.length], zSplit, hFloor);
      addLegoFloorTop(upC, ensureCCW(spec.roomPolyCCW), [openCW], hFloor, spec.opts.lego, spec.mmPerM);
      for (let i = 0; i < holeRoom.length; i++) {
        const a = holeRoom[i], b = holeRoom[(i + 1) % holeRoom.length];
        if (segChuteOut && segChuteIn && i === segChuteIn.idx) {
          chuteRingIn = upC.addVerticalWallWithCircularOpening(
            a, b, hFloor, hKorpus, segChuteIn.u, gc.zIn, gc.r / segChuteIn.len, gc.r * 1.18, 12, roomOps.get(i)
          );
        } else {
          addWallWithMultiOpenings(upC, a, b, hFloor, hKorpus, roomOps.get(i));
        }
      }
      if (chuteRingOut && chuteRingIn) {
        const N = chuteRingIn.length;
        const matchedIn = [];
        for (let k = 0; k < N; k++) matchedIn.push(chuteRingIn[(N / 2 - k + N) % N]);
        upC.addPolyTunnel([chuteRingOut, matchedIn], false);
      }
      rimLegoPts = addKorpusTopRimWithJoints(upC, outer, [holeRoom], hKorpus, spec.dimsM.hRoof, spec);

      for (const w of cfg.interiorWalls || []) addInteriorWallWithDoors(upC, upM, w, hFloor, hKorpus, mmPerM);
      if (cfg.vyShaft) {
        const v = cfg.vyShaft;
        addFortressShaftVy(upC, upM, v.cx, v.cy, v.wX, v.dY, hFloor, hKorpus, { doorSide: v.doorSide, dualLift: v.dualLift, mmPerM });
      }
      if (twoS.kind === 'ladder') {
        const lx0 = (op.x0 + op.x1) / 2 - 0.22, lx1 = (op.x0 + op.x1) / 2 + 0.22, ly = op.y1 - 0.08;
        upM.addBox(lx0 - 0.03, ly - 0.03, zSplit + 0.02, lx0 + 0.03, ly + 0.03, 0.55);
        upM.addBox(lx1 - 0.03, ly - 0.03, zSplit + 0.02, lx1 + 0.03, ly + 0.03, 0.55);
        upM.addBox(lx0 + 0.032, ly - 0.02, 0.14, lx1 - 0.032, ly + 0.02, 0.18);
      }
      addApron(upC, zSplit);

      const eqMetal = new MeshBuilder(1e-5), eqWood = new MeshBuilder(1e-5), eqCrew = new MeshBuilder(1e-5);
      if (equipment.tables) {
        for (const em of embrasures) {
          const gIn = em._gunInXY || em.inXY;
          const gDir = em._gunFireDir || em.fireDir;
          if (em.kind === 'Y') addHowitzer10cm(eqMetal, eqWood, gIn, gDir, hFloor, em.z);
          else if (em.kind === 'L1') addCannonL1(eqMetal, eqWood, gIn, gDir, hFloor, em.z);
          else if (em.kind === 'TK') addTwinMG(eqMetal, eqWood, gIn, gDir, hFloor, em.z);
        }
      }
      if (equipment.crew) {
        for (const p of cfg.crew) {
          if (p.floor !== 'lower') addSoldier1938(eqCrew, p.x, p.y, p.facing, hFloor + (p.zOff || 0), p.pose);
        }
      }

      const upBare = mergeAll([upC, upM]);
      const equipOnly = mergeAll([eqMetal, eqWood, eqCrew]);
      const upFull = mergeAll([upC, upM, eqMetal, eqWood, eqCrew]);
      parts.horniPatro = {
        label: `2. Horní bojové patro (${cfg.code} · vč. stropu dolního patra)`,
        mesh: upBare, combinedMesh: upFull,
        qa: upBare.verifyManifold(), combinedQa: upFull.verifyManifold(),
        submeshes: [
          { key: 'concrete', color: MATERIAL_COLORS.concrete, positionsMm: upC.toPositionArray(mmPerM) },
          ...(upM.faces.length ? [{ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: upM.toPositionArray(mmPerM) }] : []),
        ],
      };
      const eqSubs = [];
      if (eqWood.faces.length)  eqSubs.push({ key: 'woodFurniture', color: MATERIAL_COLORS.woodFurniture, positionsMm: eqWood.toPositionArray(mmPerM) });
      if (eqMetal.faces.length) eqSubs.push({ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: eqMetal.toPositionArray(mmPerM) });
      if (eqCrew.faces.length)  eqSubs.push(makeCrewSubmesh(eqCrew, mmPerM, MATERIAL_COLORS.crew));
      if (eqSubs.length) parts.equipment = { label: 'Výzbroj bojového patra', mesh: equipOnly, qa: equipOnly.verifyManifold(), submeshes: eqSubs };
    } else {
      // SINGLE-FLOOR FORTRESS BLOCKHOUSE (T-S 73, T-S 72, T-S 76a, T-S 80, MJ-S 13a)
      const korpC = new MeshBuilder(1e-5);
      const korpM = new MeshBuilder(1e-5);
      addEmbrasuresAndDoorTo(korpC, korpM);

      addGenericBottomStamp(korpC, outer, cfg.shortStamp, mmPerM, {
        centerX: cfg.stampCenter[0], centerY: cfg.stampCenter[1], maxWidthM: cfg.stampBox[0], maxHeightM: cfg.stampBox[1], zBase: 0,
      });
      addLegoFloorTop(korpC, ensureCCW(spec.roomPolyCCW), [], hFloor, spec.opts.lego, spec.mmPerM);
      for (let i = 0; i < outer.length; i++) addWallWithMultiOpenings(korpC, outer[i], outer[(i + 1) % outer.length], 0, hKorpus, outerOps.get(i));
      for (let i = 0; i < holeRoom.length; i++) addWallWithMultiOpenings(korpC, holeRoom[i], holeRoom[(i + 1) % holeRoom.length], hFloor, hKorpus, roomOps.get(i));
      rimLegoPts = addKorpusTopRimWithJoints(korpC, outer, [holeRoom], hKorpus, spec.dimsM.hRoof, spec);

      for (const w of cfg.interiorWalls || []) addInteriorWallWithDoors(korpC, korpM, w, hFloor, hKorpus, mmPerM);
      if (cfg.vyShaft) {
        const v = cfg.vyShaft;
        addFortressShaftVy(korpC, korpM, v.cx, v.cy, v.wX, v.dY, hFloor, hKorpus, { doorSide: v.doorSide, dualLift: v.dualLift, mmPerM });
      }
      if (cfg.stair) {
        const st = cfg.stair;
        addTwoFlightStaircase(korpC, korpM, st.x0, st.y0, st.x1, st.y1, hFloor, hFloor + 0.72, { stepsPerFlight: 4 });
      }
      addDitches(korpC, 0);
      addApron(korpC, 0);

      const eqMetal = new MeshBuilder(1e-5), eqWood = new MeshBuilder(1e-5), eqCrew = new MeshBuilder(1e-5);
      if (equipment.tables) {
        for (const em of embrasures) {
          if (em.kind === 'Y') addHowitzer10cm(eqMetal, eqWood, em.inXY, em.fireDir, hFloor, em.z);
          else if (em.kind === 'L1') addCannonL1(eqMetal, eqWood, em.inXY, em.fireDir, hFloor, em.z);
          else if (em.kind === 'TK') addTwinMG(eqMetal, eqWood, em.inXY, em.fireDir, hFloor, em.z);
        }
        if (cfg.turretOR) eqMetal.addCylinder(cfg.turretOR.x, cfg.turretOR.y, 1.05, hFloor - 0.01, hFloor + 1.85, 16);
        if (cfg.mortarGJA) {
          eqMetal.addCylinder(cfg.mortarGJA.x, cfg.mortarGJA.y, 1.45, hFloor - 0.01, hFloor + 0.65, 18);
          for (const sx of [-0.32, +0.32]) {
            eqMetal.addLimb([cfg.mortarGJA.x + sx, cfg.mortarGJA.y - 0.1, hFloor + 0.55], [cfg.mortarGJA.x + sx, cfg.mortarGJA.y + 0.45, hFloor + 1.95], 0.11, 0.11, 12);
          }
        }
      }
      if (equipment.crew) {
        for (const p of cfg.crew) {
          if (p.floor !== 'lower') addSoldier1938(eqCrew, p.x, p.y, p.facing, hFloor + (p.zOff || 0), p.pose);
        }
      }

      const korpusBare = mergeAll([korpC, korpM]);
      const equipOnly  = mergeAll([eqMetal, eqWood, eqCrew]);
      const korpusFull = mergeAll([korpC, korpM, eqMetal, eqWood, eqCrew]);
      parts.korpus = {
        label: `Korpus (${cfg.code} · skutečná dispozice ŘOP)`,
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
      if (eqCrew.faces.length)  eqSubs.push(makeCrewSubmesh(eqCrew, mmPerM, MATERIAL_COLORS.crew));
      if (eqSubs.length) parts.equipment = { label: 'Výzbroj a vybavení', mesh: equipOnly, qa: equipOnly.verifyManifold(), submeshes: eqSubs };
    }

    // --- STROPNICE (3. díl u dvoupatrových / 2. díl u jednopatrových) + válcové šachty zvonů + volitelné vytahovací pancíře ---
    const { grassCuts, csgCuts, earDiscs } = roofGrassCutouts();
    const roofRawOuter = cfg.roofRawOuter || spec.rawOuter;
    const roofCornerRadii = cfg.roofCornerRadii || spec.cornerRadii;
    const roofOuter = cfg.roofRawOuter ? roundPolygonCorners(roofRawOuter, roofCornerRadii, 2) : outer;
    const roofLegoOpts = spec.opts.lego
      ? { lego: true, mmPerM, studPts: computeRoofLegoStuds(roofRawOuter, roofCornerRadii, rRoof, 0.14, 2, mmPerM, csgCuts) }
      : null;
    const roofC = new MeshBuilder(1e-5);
    const roofM = new MeshBuilder(1e-5);
    const pancirM = removableArmor ? new MeshBuilder(1e-5) : null;
    const zFillet = hTotal - rRoof;
    const clearMInt = 0.28 / Math.max(1, mmPerM);
    const intHoleCircles = removableArmor
      ? bells.filter(b => !b.zOffset).map(b => ({ x: b.x, y: b.y, r: (b.rOuter || 1.03) + clearMInt }))
      : [];
    const intCurbRings = (details.roofCurb && !spec.opts.lego && !cfg.steppedUpperTier)
      ? tryBuildRoofCurbRings(roofRawOuter, roofCornerRadii, rRoof, 2, { drop: 0.12, rimW: 0.22, chamferW: 0.06 }, intHoleCircles)
      : null;
    const zIntDeck = intCurbRings ? (hTotal - intCurbRings.drop) : hTotal;
    for (let i = 0; i < roofOuter.length; i++) addWallWithTexts(roofC, roofOuter[i], roofOuter[(i + 1) % roofOuter.length], hKorpus, zFillet);
    const { bottomHolesCW, topHolesCW, zLedge } = buildRoofBellShafts(roofC, bells, hKorpus, zIntDeck, mmPerM, removableArmor);
    addRoundedRoofLoft(roofC, roofRawOuter, roofCornerRadii, zFillet, hTotal, rRoof, 6, 2, roofLegoOpts, topHolesCW, intCurbRings);
    addRoofBottomWithJoints(roofC, roofOuter, hKorpus, spec.dimsM.hRoof, spec, rimLegoPts, spec.pins, bottomHolesCW);
    addRoofSpecialFeatures(roofC, roofM, pancirM, zLedge, zIntDeck);

    let intMound = null;
    let intSeamChains = null;
    if (details.earthMound) {
      const resM = buildTOKonkretniFrontalMound(spec);
      if (resM.mound.faces.length > 0) {
        intMound = resM.mound;
        intSeamChains = resM.seamChains;
      }
    }
    let roofGrass = null;
    if (details.grassMound && !cfg.steppedUpperTier) {
      roofGrass = new MeshBuilder(1e-5);
      const grassExtra = {
        moundTexture: Boolean(details.moundTexture),
        seamChains: intSeamChains,
        ampM: 0.080, noiseScaleM: 2.0, maxEdgeM: 0.72,
        firingArcs: getTOKonkretniFiringArcs(spec),
        earDiscs,
      };
      addRoofGrassCap(roofGrass, roofRawOuter, roofCornerRadii, hTotal, rRoof, 0.14, 0.24, 2, grassCuts, roofLegoOpts, grassExtra);
      if (csg && csgCuts.length && !spec.opts.lego) {
        carveVerticalCutoutsCsg(csg, roofGrass, csgCuts, mmPerM, 24);
      }
    }

    const roofFull = mergeAll([roofC, roofM]);
    const roofSubs = [{ key: 'concreteRoof', color: MATERIAL_COLORS.concreteRoof, positionsMm: roofC.toPositionArray(mmPerM) }];
    if (roofM.faces.length) roofSubs.push({ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: roofM.toPositionArray(mmPerM) });
    if (roofGrass) roofSubs.push({ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: roofGrass.toPositionArray(mmPerM) });
    parts.strecha = {
      label: twoS
        ? (removableArmor ? '3. Stropnice (s osazovacími šachtami pro pancíře)' : '3. Stropnice se zvony (oddělávací)')
        : (removableArmor ? 'Stropnice (s osazovacími šachtami pro pancíře)' : 'Stropnice s pancéřovými prvky (oddělávací)'),
      mesh: roofFull, qa: roofFull.verifyManifold(), submeshes: roofSubs,
    };
    if (pancirM && pancirM.faces.length) {
      parts.pancir = {
        label: 'Pancéřové prvky — zvony / kopule (vytahovací)',
        mesh: pancirM, qa: pancirM.verifyManifold(), attachedToRoof: true,
        submeshes: [{ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: pancirM.toPositionArray(mmPerM) }],
      };
    }
    if (roofGrass) {
      parts.grass = {
        label: 'Trávník na stropnici', mesh: roofGrass, qa: roofGrass.verifyManifold(), attachedToRoof: true,
        submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: roofGrass.toPositionArray(mmPerM) }],
      };
    }
    if (intMound) {
      parts.mound = {
        label: 'Čelní a boční ochranný zához (samostatný díl)',
        mesh: intMound, qa: intMound.verifyManifold(),
        submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: intMound.toPositionArray(mmPerM) }],
      };
    }
    if (embrCol) { const ep = embrCol.buildPart(); if (ep) parts.embrasures = ep; }
  }

  return { spec, parts };
}

// ============================================================================
// SYNCHRONIZED CAD SVG BLUEPRINTS (Půdorys s vnitřním členěním ŘOP, Řez I-I', Řez II-II')
// ============================================================================
export function renderTOKonkretniPlanSVG(spec) {
  const { minX, maxX, minY, maxY } = spec.bbox;
  const W = 820, H = 500;
  const padX = 115, padY = 95;
  const s = Math.min((W - 2 * padX) / Math.max(1, maxX - minX), (H - 2 * padY) / Math.max(1, maxY - minY));
  const cx = W / 2 - ((minX + maxX) / 2) * s;
  const cy = H / 2 + ((minY + maxY) / 2) * s + 12;
  const tx = x => cx + x * s;
  const ty = y => cy - y * s;
  const mapPt = (x, y) => [tx(x), ty(y)];

  const outerPath = ptsToPath(spec.outerRing, mapPt);
  const roomPath  = ptsToPath(spec.roomPolyCCW, mapPt);

  // Fortress shaft Vý rectangle in SVG
  const vySvg = spec.cfg.vyShaft ? (() => {
    const v = spec.cfg.vyShaft;
    const [ax, ay] = mapPt(v.cx - v.wX / 2, v.cy + v.dY / 2);
    const [bx, by] = mapPt(v.cx + v.wX / 2, v.cy - v.dY / 2);
    return `<rect x="${ax.toFixed(1)}" y="${ay.toFixed(1)}" width="${(bx - ax).toFixed(1)}" height="${(by - ay).toFixed(1)}" fill="#222b37" stroke="#d9a441" stroke-width="1.5" stroke-dasharray="4,2"/>`;
  })() : '';

  const bellsSvg = spec.bells.map(b =>
    `<circle cx="${tx(b.x).toFixed(1)}" cy="${ty(b.y).toFixed(1)}" r="${(b.rOuter * s).toFixed(1)}" fill="rgba(160,180,205,0.22)" stroke="#c7d5e5" stroke-width="1.4"/>` +
    `<text x="${tx(b.x).toFixed(1)}" y="${(ty(b.y) + 3).toFixed(1)}" text-anchor="middle" font-size="8" font-weight="700" fill="#e5eef8">${b.kind.split(' ')[0]}</text>`
  ).join('');
  const extraTurret = spec.cfg.turretOR
    ? `<circle cx="${tx(spec.cfg.turretOR.x).toFixed(1)}" cy="${ty(spec.cfg.turretOR.y).toFixed(1)}" r="${(2.05 * s).toFixed(1)}" fill="rgba(160,180,205,0.20)" stroke="#e6b85c" stroke-width="1.7"/>`
    : (spec.cfg.mortarGJA
      ? `<circle cx="${tx(spec.cfg.mortarGJA.x).toFixed(1)}" cy="${ty(spec.cfg.mortarGJA.y).toFixed(1)}" r="${(2.55 * s).toFixed(1)}" fill="rgba(160,180,205,0.20)" stroke="#e6b85c" stroke-width="1.7"/>`
      : '');
  const embrSvg = spec.embrasures.map(em => {
    const x0 = tx(em.outXY[0]), y0 = ty(em.outXY[1]);
    const x1 = x0 + em.fireDir[0] * 44, y1 = y0 - em.fireDir[1] * 44;
    return `<line x1="${x0.toFixed(1)}" y1="${y0.toFixed(1)}" x2="${x1.toFixed(1)}" y2="${y1.toFixed(1)}" stroke="#e06c6c" stroke-width="1.5" stroke-dasharray="5,3"/>` +
           `<circle cx="${x0.toFixed(1)}" cy="${y0.toFixed(1)}" r="3.2" fill="#e06c6c"/>`;
  }).join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" class="cad-svg">
    ${svgDefs('tok-p')}
    <rect width="${W}" height="${H}" fill="#13171d"/>
    <rect width="${W}" height="${H}" fill="url(#grid-tok-p)"/>
    <text x="${W / 2}" y="24" text-anchor="middle" font-size="13.5" font-weight="700" fill="#e6edf5">PŮDORYS — ${spec.name} (1:${spec.scaleDenom})</text>
    <text x="${W / 2}" y="40" text-anchor="middle" font-size="10" fill="#92a0b0">Skutečná dispozice ŘOP dle archivních plánů (1,00 m nosné zdi · chodby · SAS · šachty Vý / schodiště)</text>
    <path d="${outerPath}" fill="url(#hatch-tok-p)" stroke="#c7d5e5" stroke-width="1.8"/>
    <path d="${roomPath}" fill="#171d26" stroke="#8ea4be" stroke-width="1.3"/>
    ${vySvg}
    ${renderInteriorWallsSVG(spec.cfg.interiorWalls, spec.cfg.interiorRooms, mapPt, s)}
    ${bellsSvg}${extraTurret}${embrSvg}
    ${dimLineH(tx(minX), tx(maxX), ty(maxY) - 24, `Šířka ${fmtDual(spec.dimsM.wBody, spec)}`, ty(maxY))}
    ${dimLineV(tx(maxX) + 30, ty(maxY), ty(minY), `Hloubka ${fmtDual(spec.dimsM.dTotal, spec)}`, tx(maxX))}
  </svg>`;
}

export function renderTOKonkretniSection1SVG(spec) {
  const W = 760, H = 360;
  const twoL = spec.cfg.twoStory || spec.cfg.twoStoryLadder;
  const wM = spec.dimsM.wBody;
  const hM = spec.dimsM.hTotal + (twoL ? Math.abs(twoL.zBaseBot) : 0) + 1.2;
  const s = Math.min(520 / wM, 195 / hM);
  const cx = W / 2, yBase = twoL ? 215 : 285;
  const x0 = cx - (wM * s) / 2, x1 = cx + (wM * s) / 2;
  const yTop = yBase - spec.dimsM.hRoofBase * s;
  const yKorp = yBase - spec.dimsM.hKorpus * s;
  const yFl = yBase - spec.dimsM.hFloor * s;
  const yBotAll = twoL ? (yBase - twoL.zBaseBot * s) : yBase;
  const xIn0 = cx - (spec.dimsM.wInt * s) / 2, xIn1 = cx + (spec.dimsM.wInt * s) / 2;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" class="cad-svg">
    ${svgDefs('tok-s1')}
    <rect width="${W}" height="${H}" fill="#13171d"/>
    <rect width="${W}" height="${H}" fill="url(#grid-tok-s1)"/>
    <text x="${W / 2}" y="26" text-anchor="middle" font-size="13.5" font-weight="700" fill="#e6edf5">PODÉLNÝ ŘEZ I–I' — ${spec.code} (odolnost ${spec.odolnost} · 1:${spec.scaleDenom})</text>
    <rect x="${x0.toFixed(1)}" y="${yTop.toFixed(1)}" width="${(x1 - x0).toFixed(1)}" height="${(yBotAll - yTop).toFixed(1)}" fill="url(#hatch-tok-s1)" stroke="#c7d5e5" stroke-width="1.8"/>
    <rect x="${xIn0.toFixed(1)}" y="${yKorp.toFixed(1)}" width="${(xIn1 - xIn0).toFixed(1)}" height="${(yFl - yKorp).toFixed(1)}" fill="#171d26" stroke="#8ea4be" stroke-width="1.3"/>
    ${twoL ? `<rect x="${xIn0.toFixed(1)}" y="${(yBase + twoL.tSlabLow * s).toFixed(1)}" width="${(xIn1 - xIn0).toFixed(1)}" height="${(twoL.hLower * s).toFixed(1)}" fill="#171d26" stroke="#8ea4be" stroke-width="1.2"/>
      <line x1="${cx.toFixed(1)}" y1="${(yBase - 0.5 * s).toFixed(1)}" x2="${cx.toFixed(1)}" y2="${(yBase - twoL.zLowerBot * s).toFixed(1)}" stroke="#d9a441" stroke-width="2" stroke-dasharray="4,2"/>` : ''}
    <line x1="${(x0 - 35).toFixed(1)}" y1="${yBase}" x2="${(x1 + 35).toFixed(1)}" y2="${yBase}" stroke="#5f7f52" stroke-width="2"/>
    ${dimLineH(x0, x1, yBotAll + 26, `Celková šířka ${fmtDual(wM, spec)}`, yBotAll)}
    ${dimLineV(x1 + 30, yTop, yBotAll, `Výška ${fmtDual(spec.dimsM.hRoofBase + (twoL ? Math.abs(twoL.zBaseBot) : 0), spec)}`, x1)}
  </svg>`;
}

export function renderTOKonkretniSection2SVG(spec) {
  const W = 760, H = 360;
  const twoL = spec.cfg.twoStory || spec.cfg.twoStoryLadder;
  const dM = spec.dimsM.dTotal;
  const hM = spec.dimsM.hTotal + (twoL ? Math.abs(twoL.zBaseBot) : 0) + 1.2;
  const s = Math.min(480 / dM, 195 / hM);
  const cx = W / 2, yBase = twoL ? 215 : 285;
  const x0 = cx - (dM * s) / 2, x1 = cx + (dM * s) / 2;
  const yTop = yBase - spec.dimsM.hTotal * s;
  const yKorp = yBase - spec.dimsM.hKorpus * s;
  const yFl = yBase - spec.dimsM.hFloor * s;
  const yBotAll = twoL ? (yBase - twoL.zBaseBot * s) : yBase;
  const xIn0 = x0 + spec.dimsM.tFront * s, xIn1 = x1 - spec.dimsM.tRear * s;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" class="cad-svg">
    ${svgDefs('tok-s2')}
    <rect width="${W}" height="${H}" fill="#13171d"/>
    <rect width="${W}" height="${H}" fill="url(#grid-tok-s2)"/>
    <text x="${W / 2}" y="26" text-anchor="middle" font-size="13.5" font-weight="700" fill="#e6edf5">PŘÍČNÝ ŘEZ II–II' — ${spec.code} (čelo ${fmtM(spec.dimsM.tFront)} m · strop ${fmtM(spec.dimsM.hRoof)} m)</text>
    <rect x="${x0.toFixed(1)}" y="${yTop.toFixed(1)}" width="${(x1 - x0).toFixed(1)}" height="${(yBotAll - yTop).toFixed(1)}" fill="url(#hatch-tok-s2)" stroke="#c7d5e5" stroke-width="1.8"/>
    <rect x="${xIn0.toFixed(1)}" y="${yKorp.toFixed(1)}" width="${Math.max(12, xIn1 - xIn0).toFixed(1)}" height="${(yFl - yKorp).toFixed(1)}" fill="#171d26" stroke="#8ea4be" stroke-width="1.3"/>
    ${twoL ? `<rect x="${xIn0.toFixed(1)}" y="${(yBase + twoL.tSlabLow * s).toFixed(1)}" width="${Math.max(12, xIn1 - xIn0).toFixed(1)}" height="${(twoL.hLower * s).toFixed(1)}" fill="#171d26" stroke="#8ea4be" stroke-width="1.2"/>` : ''}
    <line x1="${(x0 - 35).toFixed(1)}" y1="${yBase}" x2="${(x1 + 35).toFixed(1)}" y2="${yBase}" stroke="#5f7f52" stroke-width="2"/>
    ${dimLineH(x0, x1, yBotAll + 26, `Hloubka ${fmtDual(dM, spec)}`, yBotAll)}
    ${dimLineV(x1 + 30, yTop, yBotAll, `Výška ${fmtDual(spec.dimsM.hTotal + (twoL ? Math.abs(twoL.zBaseBot) : 0), spec)}`, x1)}
  </svg>`;
}
