// to-tvrz.js — Parametric SSOT + Watertight 3D Builder + CAD SVG Blueprints for
// TO — Dělostřelecké tvrze, věže a zvony:
//   1. zvon      — Pancéřový zvon AJ/N (v betonovém límci nebo samostatný ocelový odlitek)
//   2. vez-ro    — Objekt pro otočnou výsuvnou dělostřeleckou věž RO (2× 10cm houfnice, odolnost IV)
//   3. del-srub  — Tvrzový dělostřelecký srub (3× 10cm houfnice vz. 38, odolnost IV, krakorec + příkop)
//   4. vchodovy  — Vchodový objekt dělostřelecké tvrze (typ Bouda K-S 22a Krok, vjezd 3,7 m + překladiště)
// Primary sources: data/to-dims.json, data/to-prehled.json, data/sources/plany/srub-bouda-krok.jpg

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
  addSoldier1938, addTOBunkBed, addTOWCUnit, addTOWashroomUnit, addGenericBottomStamp,
  fmtM, fmtDual, ptsToPath, svgDefs, dimLineH, dimLineV,
} from '../mesh/lo-shared.js?v=LATEST';
import { isSeparateEmbrasuresScaleAllowed, EmbrasurePlateCollector } from '../mesh/separate-embrasures.js?v=LATEST';
import { carveVerticalCutoutsCsg } from '../mesh/csg-manifold.js?v=LATEST';
import {
  extractSafeBlindChains, makeFiringArc, addContourEmbankmentLobe, applyTurfTextureToMesh,
} from '../mesh/mound-engine.js?v=LATEST';
import {
  addArmoredBellOrCupola, addBellConcreteTopology, computeBellRampParams, buildBellRoofCutouts,
  addWallWithMultiOpenings,
  addInteriorWallWithDoors, addTwoFlightStaircase, addFortressShaftVy, renderInteriorWallsSVG,
} from './to-srub.js?v=LATEST';

export const TO_TVRZ_SWITCHERS = [
  {
    key: 'tvrzObject',
    label: 'Objekt dělostřelecké tvrze',
    options: [
      { value: 'vez-ro',   label: 'Dělostřelecká věž RO (odolnost IV)' },
      { value: 'del-srub', label: 'Dělostřelecký srub (3× 10cm houfnice)' },
      { value: 'vchodovy', label: 'Vchodový objekt (K-S 22a Krok)' },
      { value: 'zvon',     label: 'Pancéřový zvon AJ/N (detail)' },
    ],
  },
  {
    key: 'turretPos',
    label: 'Poloha otočné výsuvné věže RO',
    conditional: true,
    showWhen: (st) => st.tvrzObject === 'vez-ro',
    options: [
      { value: 'vysunuta', label: 'Vysunutá (palebná poloha)' },
      { value: 'zasunuta', label: 'Zasunutá (krytá v předpancíři)' },
    ],
  },
  {
    key: 'zvonMount',
    label: 'Osazení pancéřového zvonu',
    conditional: true,
    showWhen: (st) => st.tvrzObject === 'zvon',
    options: [
      { value: 's-betonem',  label: 'V betonovém stropním límci' },
      { value: 'samostatny', label: 'Samostatný ocelový odlitek' },
    ],
  },
];

/**
 * Watertight 10cm Fortress Howitzer vz. 38 (Y) inside a casemate bay aimed strictly along fireDir at zAxisM.
 */
export function addHowitzer10cm(metalMb, woodMb, embrInXY, fireDir, hFloor, zAxisM) {
  const ux = fireDir[0], uy = fireDir[1];
  const tx = -uy, ty = ux;
  const ang = Math.atan2(uy, ux);
  const cx = embrInXY[0] - ux * 1.45, cy = embrInXY[1] - uy * 1.45;

  // Massive traversing pedestal & arc base anchored to casemate floor
  metalMb.addRotatedBox(cx, cy, 1.45, 1.35, ang, hFloor - 0.01, hFloor + 0.42);
  metalMb.addRotatedBox(cx + ux * 0.25, cy + uy * 0.25, 0.95, 0.85, ang, hFloor + 0.40, zAxisM - 0.28);
  // Heavy recoil cradle & breech block
  metalMb.addRotatedBox(cx + ux * 0.15, cy + uy * 0.15, 1.55, 0.48, ang, zAxisM - 0.26, zAxisM + 0.22);
  // Armored spherical-shield front plate
  metalMb.addRotatedBox(embrInXY[0] - ux * 0.22, embrInXY[1] - uy * 0.22, 0.18, 1.28, ang, zAxisM - 0.45, zAxisM + 0.45);
  // 10cm howitzer barrel centered strictly at z = zAxisM
  metalMb.addRotatedBox(embrInXY[0] + ux * 0.45, embrInXY[1] + uy * 0.45, 2.30, 0.20, ang, zAxisM - 0.10, zAxisM + 0.10);
  // Recoil cylinder beneath barrel
  metalMb.addRotatedBox(embrInXY[0] - ux * 0.10, embrInXY[1] - uy * 0.10, 1.35, 0.22, ang, zAxisM - 0.30, zAxisM - 0.12);
  // Side loading tray
  woodMb.addRotatedBox(cx - ux * 0.95 + tx * 0.55, cy - uy * 0.95 + ty * 0.55, 0.72, 0.50, ang, hFloor - 0.01, hFloor + 0.78);
}

/**
 * Shared geometric constants for the retractable/rotating artillery turret RO (bug #13).
 * - Turret cylinder & dome outer radius: 2.40 m (every vertex above the bottom bayonet lugs <= 2.40 m!)
 * - Recessed twin 10cm howitzer ports carved inward into +Y face (barrels NEVER protrude past 2.40 m).
 * - Interior removableArmor mode: 3 symmetric bottom bayonet lugs (rLug = 2.72 m) inserted from BELOW
 *   the roof slab through Channel A (20/140/260 deg), twisting into:
 *     - Upper Shelf B (60/180/300 deg, zShelfHigh = 5.20 m -> vysunuta / firing, barrels aimed +Y)
 *     - Lower Shelf C (340/100/220 deg, zShelfLow = 4.15 m -> zasunuta / stowed, shielded by předpancíř)
 */
const RO_TURRET_R = 2.40;
const RO_DOME_H = 0.78;
const RO_SKIRT_H_INT = 2.68; // keeps turret roof height identical to raised silhouette while extending to bottom shelf
const RO_LUG_R = 2.72;
const RO_LUG_H = 0.28;
const RO_LUG_BEVEL = 0.28;
const RO_LUG_HALF_DEG = 16; // 32° wide lug inside 40° wide channel/shelf (4° rotational play per side)
const RO_LUG_CENTERS_DEG = [60, 180, 300]; // Shelf B (raised) centers -> barrels point +Y (90°)
const RO_SHELF_HIGH_Z = 5.20; // hKorpus=4.00 .. hTotal=7.50
const RO_SHELF_LOW_Z  = 4.15;

/**
 * Watertight fixed concrete apron + cast-steel glacis ring (předpancíř) around the RO turret pit.
 * When `boreR > 0` (removableArmor mode), leaves an open circular through-hole of radius `boreR`
 * right up to z = zRoof + 0.66 m so the turret passes vertically with exact clearance (0.20 mm!).
 */
function addROFixedCollar(metalMb, concreteMb, cx, cy, zRoof, boreR = 0) {
  const segs = 36;
  const mkC = (rad) => {
    const pts = [];
    for (let k = 0; k < segs; k++) {
      const a = (2 * Math.PI * k) / segs;
      pts.push([cx + rad * Math.cos(a), cy + rad * Math.sin(a)]);
    }
    return pts;
  };
  if (boreR <= 0) {
    concreteMb.addFrustum(cx, cy, 4.10, 3.25, zRoof - 0.15, zRoof + 0.38, segs);
    metalMb.addFrustum(cx, cy, 3.22, 2.75, zRoof + 0.24, zRoof + 0.66, segs);
    return;
  }
  // Hollow concrete apron (r = 4.10 -> 3.25 outer, boreR inner wall from zRoof+0.002..zRoof+0.38)
  // Slight +0.002 m vertical offset prevents exact coplanar edge welding with roof top hole ring!
  const zC0 = zRoof + 0.002, zC1 = zRoof + 0.38;
  const cInCW = ensureCW(mkC(boreR + 0.002));
  const cOutBotCCW = ensureCCW(mkC(4.10));
  const cOutTopCCW = ensureCCW(mkC(3.25));
  const rCB = cOutBotCCW.map(p => concreteMb.addVertex(p[0], p[1], zC0));
  const rCT = cOutTopCCW.map(p => concreteMb.addVertex(p[0], p[1], zC1));
  for (let k = 0; k < segs; k++) {
    const kn = (k + 1) % segs;
    concreteMb.addQuadIdx(rCB[k], rCB[kn], rCT[kn], rCT[k]);
  }
  concreteMb.addHorizontalCap(cOutBotCCW, [cInCW], zC0, false);
  concreteMb.addHorizontalCap(cOutTopCCW, [cInCW], zC1, true);
  for (let k = 0; k < segs; k++) concreteMb.addVerticalWall(cInCW[k], cInCW[(k + 1) % segs], zC0, zC1);

  // Hollow cast-steel předpancíř ring (r = 3.11 -> 2.75 outer, boreR+0.004 inner wall from zRoof+0.382..zRoof+0.66)
  const zM0 = zRoof + 0.382, zM1 = zRoof + 0.66;
  const mInCW = ensureCW(mkC(boreR + 0.004));
  const mOutBotCCW = ensureCCW(mkC(3.11));
  const mOutTopCCW = ensureCCW(mkC(2.75));
  const rMB = mOutBotCCW.map(p => metalMb.addVertex(p[0], p[1], zM0));
  const rMT = mOutTopCCW.map(p => metalMb.addVertex(p[0], p[1], zM1));
  for (let k = 0; k < segs; k++) {
    const kn = (k + 1) % segs;
    metalMb.addQuadIdx(rMB[k], rMB[kn], rMT[kn], rMT[k]);
  }
  metalMb.addHorizontalCap(mOutBotCCW, [mInCW], zM0, false);
  metalMb.addHorizontalCap(mOutTopCCW, [mInCW], zM1, true);
  for (let k = 0; k < segs; k++) metalMb.addVerticalWall(mInCW[k], mInCW[(k + 1) % segs], zM0, zM1);
}

/**
 * Watertight 3-fold stepped bayonet bore inside `roofC` (zBot = hKorpus .. zTop = hTotal)
 * for bottom-inserted removable RO turret (bug #13).
 * Sector layout repeated every 120° (72 angular segments, 5° per segment):
 *   - Channel A (0°..40°): vertical keyway full height rChan up to zShelfHigh + 0.32 m, then 45° stop cone to rBore
 *   - Shelf B (40°..80°): solid up to zShelfHigh (5.20 m), flat shelf, rChan pocket, 45° stop cone to rBore (vysunuta!)
 *   - Shelf C (80°..120°): solid up to zShelfLow (4.15 m), flat shelf, rChan pocket, 45° stop cone to rBore (zasunuta!)
 * Returns { bottomHoleCW, topHoleCW, rBore, rChan } so roof caps punch cleanly around the bore.
 */
function buildROBayonetBore(roofC, cx, cy, zBot, zTop, rBore, rChan) {
  const N = 72; // 5° per segment; 24 segments per 120° period
  const dA = (2 * Math.PI) / N;
  const zH0 = RO_SHELF_HIGH_Z;
  const zH1 = zH0 + RO_LUG_H + 0.04; // 5.52 m (4 cm vertical headroom above lug)
  const zH2 = zH1 + (rChan - rBore);  // 45° inward stop taper to rBore (~5.86 m)
  const zL0 = RO_SHELF_LOW_Z;
  const zL1 = zL0 + RO_LUG_H + 0.04; // 4.47 m
  const zL2 = zL1 + (rChan - rBore);  // ~4.81 m

  // Sector type for segment k in [0..71] spanning angles [k*5°, (k+1)*5°]:
  //   0 = Channel A (0..40°), 1 = Shelf B high (40..80°), 2 = Shelf C low (80..120°)
  const sectorOf = (k) => Math.floor(((k % 24) + 24) % 24 / 8);
  const radProfile = (sec, z) => {
    if (sec === 0) {
      if (z < zH1) return rChan;
      if (z < zH2) return rChan - (z - zH1);
      return rBore;
    }
    if (sec === 1) {
      if (z < zH0) return rBore;
      if (z < zH1) return rChan;
      if (z < zH2) return rChan - (z - zH1);
      return rBore;
    }
    // sec === 2 (lower shelf)
    if (z < zL0) return rBore;
    if (z < zL1) return rChan;
    if (z < zL2) return rChan - (z - zL1);
    return rBore;
  };

  // Build watertight 3-fold bayonet bore using exact shared vertex grid (100% 2-manifold, 0 T-junctions!).
  // For each angular sector k in [0..71], the radial wall radius depends on (sec, z):
  //   - Channel A (0..40°): rChan from zBot to zH1, 45° stop taper rChan->rBore to zH2, rBore to zTop
  //   - Shelf B  (40..80°): rBore from zBot to zH0, upward shelf rBore->rChan at zH0, rChan to zH1, taper to zH2, rBore to zTop
  //   - Shelf C (80..120°): rBore from zBot to zL0, upward shelf rBore->rChan at zL0, rChan to zL1, taper to zL2, rBore to zTop
  const zLevels = [zBot, zL0, zL1, zL2, zH0, zH1, zH2, zTop];
  const nZ = zLevels.length;
  const ptAt = (ang, r, z) => [cx + r * Math.cos(ang), cy + r * Math.sin(ang), z];
  const rAt = (sec, zi, side) => {
    // side = 'above' (interval [zi, zi+1]) or 'below' (interval [zi-1, zi])
    const zMid = side === 'above' ? (zLevels[zi] + zLevels[zi + 1]) * 0.5 : (zLevels[zi - 1] + zLevels[zi]) * 0.5;
    if (zMid < zL0) return sec === 0 ? rChan : rBore;
    if (zMid < zL1) return sec === 1 ? rBore : rChan;
    if (zMid < zL2) {
      if (sec === 0) return rChan;
      if (sec === 1) return rBore;
      // sec 2 tapers linearly rChan -> rBore over [zL1..zL2]
      return side === 'above' ? (zi === 2 ? rChan : rBore) : (zi === 3 ? rBore : rChan);
    }
    if (zMid < zH0) return sec === 0 ? rChan : rBore;
    if (zMid < zH1) return sec === 2 ? rBore : rChan;
    if (zMid < zH2) {
      if (sec === 2) return rBore;
      return side === 'above' ? (zi === 5 ? rChan : rBore) : (zi === 6 ? rBore : rChan);
    }
    return rBore;
  };
  const emitInwardQuad = (a0, a1, r0, r1, z0, z1) => {
    roofC.addQuadPts(ptAt(a1, r0, z0), ptAt(a0, r0, z0), ptAt(a0, r1, z1), ptAt(a1, r1, z1));
  };

  for (let k = 0; k < N; k++) {
    const a0 = k * dA;
    const a1 = (k + 1) * dA;
    const sec = sectorOf(k);
    const secNext = sectorOf(k + 1);
    for (let zi = 0; zi < nZ - 1; zi++) {
      const z0 = zLevels[zi], z1 = zLevels[zi + 1];
      const r0 = rAt(sec, zi, 'above');
      const r1 = rAt(sec, zi + 1, 'below');
      emitInwardQuad(a0, a1, r0, r1, z0, z1);

      // Horizontal upward-facing shelf annulus when sec's radius jumps outward/inward at z1
      if (zi + 1 < nZ - 1) {
        const rNext = rAt(sec, zi + 1, 'above');
        if (Math.abs(rNext - r1) > 1e-4) {
          if (rNext > r1) {
            // Upward shelf face (+Z normal) from r1 -> rNext at z1 (shares r1 edge a0->a1 with inward quad above? NO: opposite dir!)
            roofC.addQuadPts(ptAt(a1, r1, z1), ptAt(a0, r1, z1), ptAt(a0, rNext, z1), ptAt(a1, rNext, z1));
          } else {
            roofC.addQuadPts(ptAt(a1, rNext, z1), ptAt(a0, rNext, z1), ptAt(a0, r1, z1), ptAt(a1, r1, z1));
          }
        }
      }

      // Vertical radial wall at sector boundary angle a1 where sec and secNext have different radial profiles!
      // Inward quad of sec traverses a1 upward (z0->z1); inward quad of secNext traverses a1 downward (z1->z0).
      // So radial wall must traverse sec edge DOWNWARD (z1->z0) and secNext edge UPWARD (z0->z1)!
      if (secNext !== sec) {
        const rn0 = rAt(secNext, zi, 'above');
        const rn1 = rAt(secNext, zi + 1, 'below');
        if (Math.abs(r0 - rn0) > 1e-4 || Math.abs(r1 - rn1) > 1e-4) {
          if (Math.abs(r0 - rn0) > 1e-4 && Math.abs(r1 - rn1) > 1e-4) {
            roofC.addQuadPts(ptAt(a1, r0, z0), ptAt(a1, r1, z1), ptAt(a1, rn1, z1), ptAt(a1, rn0, z0));
          } else if (Math.abs(r0 - rn0) > 1e-4) {
            const v0 = roofC.addVertex(...ptAt(a1, r0, z0));
            const v1 = roofC.addVertex(...ptAt(a1, r1, z1));
            const v2 = roofC.addVertex(...ptAt(a1, rn0, z0));
            roofC.addTri(v0, v1, v2);
          } else {
            const v0 = roofC.addVertex(...ptAt(a1, r0, z0));
            const v1 = roofC.addVertex(...ptAt(a1, r1, z1));
            const v2 = roofC.addVertex(...ptAt(a1, rn1, z1));
            roofC.addTri(v0, v1, v2);
          }
        }
      }
    }
  }

  // Exact bottom & top hole rings (CW) matching EVERY radial step vertex of the bore!
  const botPtsCCW = [];
  for (let k = 0; k < N; k++) {
    const a0 = k * dA;
    const rPrev = rAt(sectorOf(k - 1), 0, 'above');
    const rCur = rAt(sectorOf(k), 0, 'above');
    if (Math.abs(rPrev - rCur) > 1e-4) {
      botPtsCCW.push([cx + rPrev * Math.cos(a0), cy + rPrev * Math.sin(a0)]);
    }
    botPtsCCW.push([cx + rCur * Math.cos(a0), cy + rCur * Math.sin(a0)]);
  }
  const topPtsCCW = [];
  for (let k = 0; k < N; k++) {
    const a0 = k * dA;
    topPtsCCW.push([cx + rBore * Math.cos(a0), cy + rBore * Math.sin(a0)]);
  }
  return {
    bottomHoleCW: ensureCW(botPtsCCW),
    topHoleCW: ensureCW(topPtsCCW),
    rBore, rChan,
  };
}

/**
 * Watertight movable RO artillery turret (twin 10cm howitzers recessed strictly inside r <= 2.40 m!).
 * Zero boxes or barrels protrude beyond `rTurret = 2.40 m`, so the turret smoothly retracts into
 * the předpancíř collar AND passes vertically through the circular roof bore (bug #13).
 * Optional `withBayonetLugs = true` adds 3 symmetric bottom retention lugs (r = 2.72 m > rBore)
 * with 45° self-supporting upper bevels.
 */
function addROTurretBody(metalMb, cx, cy, zBot, zCylTop, yawRad = 0, { withBayonetLugs = false, rTurret = RO_TURRET_R, domeH = RO_DOME_H } = {}) {
  const segs = 48;
  const cY = Math.cos(yawRad), sY = Math.sin(yawRad);
  const wPt = (lx, ly, z) => [cx + lx * cY - ly * sY, cy + lx * sY + ly * cY, z];
  const zGun = zCylTop - 0.34;
  const portHalfAng = (19 * Math.PI) / 180; // twin recessed embrasure arc on local +Y (pi/2)
  const portZ0 = zGun - 0.25;
  const portZ1 = zGun + 0.25;
  const rRecess = rTurret - 0.42; // 1.98 m inner recess back wall — keeps barrels fully inside r <= 2.38 m!

  const zList = [zBot];
  if (zGun - 0.25 > zBot + 0.08) zList.push(portZ0, portZ1);
  zList.push(zCylTop);
  const zSteps = [...new Set(zList)].sort((a, b) => a - b);

  // Build watertight cylinder with recessed twin-howitzer embrasure pocket carved INWARD on +Y!
  const isPortAng = (angLocal) => {
    const d = Math.atan2(Math.sin(angLocal - Math.PI / 2), Math.cos(angLocal - Math.PI / 2));
    return Math.abs(d) < portHalfAng;
  };
  const dA = (2 * Math.PI) / segs;
  // Base bottom cap at zBot (CCW from below -> downward normal)
  const botRing = [];
  for (let k = 0; k < segs; k++) {
    const aL = k * dA;
    botRing.push(metalMb.addVertex(...wPt(rTurret * Math.cos(aL), rTurret * Math.sin(aL), zBot)));
  }
  const botCtr = metalMb.addVertex(cx, cy, zBot);
  for (let k = 0; k < segs; k++) metalMb.addTri(botCtr, botRing[(k + 1) % segs], botRing[k]);

  // Cylindrical side bands with inward pocket on (+Y, [portZ0..portZ1])
  for (let zi = 0; zi < zSteps.length - 1; zi++) {
    const za = zSteps[zi], zb = zSteps[zi + 1];
    const inPortZ = (za >= portZ0 - 1e-4 && zb <= portZ1 + 1e-4);
    for (let k = 0; k < segs; k++) {
      const a0 = k * dA, a1 = (k + 1) * dA;
      const aMid = (a0 + a1) * 0.5;
      const inPortA = isPortAng(aMid);
      const r = (inPortZ && inPortA) ? rRecess : rTurret;
      metalMb.addQuadPts(
        wPt(r * Math.cos(a0), r * Math.sin(a0), za),
        wPt(r * Math.cos(a1), r * Math.sin(a1), za),
        wPt(r * Math.cos(a1), r * Math.sin(a1), zb),
        wPt(r * Math.cos(a0), r * Math.sin(a0), zb)
      );
      if (inPortZ && inPortA) {
        // Horizontal port floor (at za, +Z normal) & ceiling (at zb, -Z normal)
        metalMb.addQuadPts(
          wPt(rRecess * Math.cos(a0), rRecess * Math.sin(a0), za),
          wPt(rTurret * Math.cos(a0), rTurret * Math.sin(a0), za),
          wPt(rTurret * Math.cos(a1), rTurret * Math.sin(a1), za),
          wPt(rRecess * Math.cos(a1), rRecess * Math.sin(a1), za)
        );
        metalMb.addQuadPts(
          wPt(rRecess * Math.cos(a0), rRecess * Math.sin(a0), zb),
          wPt(rRecess * Math.cos(a1), rRecess * Math.sin(a1), zb),
          wPt(rTurret * Math.cos(a1), rTurret * Math.sin(a1), zb),
          wPt(rTurret * Math.cos(a0), rTurret * Math.sin(a0), zb)
        );
        // Side cheek walls at port edges
        if (!isPortAng(aMid - dA)) {
          metalMb.addQuadPts(
            wPt(rTurret * Math.cos(a0), rTurret * Math.sin(a0), za),
            wPt(rRecess * Math.cos(a0), rRecess * Math.sin(a0), za),
            wPt(rRecess * Math.cos(a0), rRecess * Math.sin(a0), zb),
            wPt(rTurret * Math.cos(a0), rTurret * Math.sin(a0), zb)
          );
        }
        if (!isPortAng(aMid + dA)) {
          metalMb.addQuadPts(
            wPt(rRecess * Math.cos(a1), rRecess * Math.sin(a1), za),
            wPt(rTurret * Math.cos(a1), rTurret * Math.sin(a1), za),
            wPt(rTurret * Math.cos(a1), rTurret * Math.sin(a1), zb),
            wPt(rRecess * Math.cos(a1), rRecess * Math.sin(a1), zb)
          );
        }
      }
    }
  }

  // Ellipsoidal dome top (zCylTop .. zCylTop + domeH)
  const domeSteps = 7;
  const domeRings = [];
  for (let s = 0; s < domeSteps; s++) {
    const phi = (Math.PI / 2) * (s / domeSteps);
    const rad = rTurret * Math.cos(phi);
    const z = zCylTop + domeH * Math.sin(phi);
    const ring = [];
    for (let k = 0; k < segs; k++) {
      const aL = k * dA;
      ring.push(metalMb.addVertex(...wPt(rad * Math.cos(aL), rad * Math.sin(aL), z)));
    }
    domeRings.push(ring);
  }
  for (let s = 0; s < domeSteps - 1; s++) {
    const ra = domeRings[s], rb = domeRings[s + 1];
    for (let k = 0; k < segs; k++) {
      const kn = (k + 1) % segs;
      metalMb.addQuadIdx(ra[k], ra[kn], rb[kn], rb[k]);
    }
  }
  const topPole = metalMb.addVertex(cx, cy, zCylTop + domeH);
  const rTopD = domeRings[domeSteps - 1];
  for (let k = 0; k < segs; k++) metalMb.addTri(rTopD[k], rTopD[(k + 1) % segs], topPole);

  // Twin 10cm howitzer barrels & armored ball-mantlets recessed strictly inside the embrasure niche!
  // Monotonic forward taper eliminates rear undercuts on +Y mold pull while staying inside r <= 2.36 m.
  for (const sx of [-0.36, +0.36]) {
    const [mx, my, mz] = wPt(sx, rRecess - 0.03, zGun);
    metalMb.addSphere(mx, my, mz, 0.19, 6, 12);
    metalMb.addLimb(wPt(sx, rRecess - 0.02, zGun), wPt(sx, 2.16, zGun), 0.135, 0.122, 12);
    metalMb.addLimb(wPt(sx, 2.14, zGun), wPt(sx, 2.32, zGun), 0.105, 0.096, 12);
  }
  // Recessed armored sighting periscope hood on dome crown
  const [px, py] = wPt(0, -0.45, zCylTop + domeH);
  metalMb.addCylinder(px, py, 0.22, zCylTop + domeH - 0.14, zCylTop + domeH + 0.22, 14);

  // 3 symmetric bottom bayonet retention lugs (rLug = 2.72 m > rBore) for bottom-inserted roof slot!
  if (withBayonetLugs) {
    const zLTop = zBot + RO_LUG_H;
    const zLBevel = zLTop + RO_LUG_BEVEL;
    const rInOverlap = rTurret - 0.14;
    for (const cDeg of RO_LUG_CENTERS_DEG) {
      const a0 = ((cDeg - RO_LUG_HALF_DEG) * Math.PI) / 180 + yawRad;
      const a1 = ((cDeg + RO_LUG_HALF_DEG) * Math.PI) / 180 + yawRad;
      const lSegs = 6;
      const mkArc = (rad, z) => {
        const arr = [];
        for (let i = 0; i <= lSegs; i++) {
          const a = a0 + ((a1 - a0) * i) / lSegs;
          arr.push([cx + rad * Math.cos(a), cy + rad * Math.sin(a), z]);
        }
        return arr;
      };
      // Outer vertical wall, 45° self-supporting upper slope, bottom cap (-Z), inner overlap wall (-R)
      // Emit each lug as a closed watertight prism with clean winding & slight +0.002 m vertical inset
      // so the lug bottom never coplanar-welds with the turret cylinder's bottom rim!
      const iBot = mkArc(rInOverlap, zBot + 0.002);
      const oBot = mkArc(RO_LUG_R, zBot + 0.002);
      const oTop = mkArc(RO_LUG_R, zLTop);
      const iBev = mkArc(rInOverlap, zLBevel);
      for (let i = 0; i < lSegs; i++) {
        // Consistent outward winding (every shared edge traversed once in each direction!)
        metalMb.addQuadPts(oBot[i], oBot[i + 1], oTop[i + 1], oTop[i]);
        metalMb.addQuadPts(oTop[i], oTop[i + 1], iBev[i + 1], iBev[i]);
        metalMb.addQuadPts(iBev[i], iBev[i + 1], iBot[i + 1], iBot[i]);
        metalMb.addQuadPts(iBot[i], iBot[i + 1], oBot[i + 1], oBot[i]);
      }
      // Radial side end caps (at a0 and a1) matching edge directions above
      const vi0 = metalMb.addVertex(...iBot[0]), vo0 = metalMb.addVertex(...oBot[0]);
      const vt0 = metalMb.addVertex(...oTop[0]), vb0 = metalMb.addVertex(...iBev[0]);
      metalMb.addTri(vi0, vo0, vt0);
      metalMb.addTri(vi0, vt0, vb0);
      const viL = metalMb.addVertex(...iBot[lSegs]), voL = metalMb.addVertex(...oBot[lSegs]);
      const vtL = metalMb.addVertex(...oTop[lSegs]), vbL = metalMb.addVertex(...iBev[lSegs]);
      metalMb.addTri(viL, vbL, vtL);
      metalMb.addTri(viL, vtL, voL);
    }
  }
}

/**
 * Watertight small armored roof ventilation hood (with stepped bottom skirt when removable).
 */
function addROVentHood(metalMb, cx, cy, zRoof, vh, buriedSkirtZ = null) {
  const zBot = buriedSkirtZ != null ? buriedSkirtZ : (zRoof - 0.10);
  metalMb.addCylinder(cx, cy, 0.22, zBot, zRoof + vh, 16);
  metalMb.addFrustum(cx, cy, 0.36, 0.12, zRoof + vh - 0.04, zRoof + vh + 0.14, 16);
}

/**
 * Watertight retractable/rotating armored artillery turret RO (fixed mode convenience wrapper).
 */
function addArtilleryTurretRO(metalMb, concreteMb, cx, cy, zRoof, isRaised) {
  addROFixedCollar(metalMb, concreteMb, cx, cy, zRoof, 0);
  const lift = isRaised ? 1.05 : 0.00;
  addROTurretBody(metalMb, cx, cy, zRoof + 0.45, zRoof + 0.72 + lift, 0, { withBayonetLugs: false });
}

/**
 * Watertight cantilevered concrete overhang (krakorec) along an X-parallel firing wall (facing +Y or -Y)
 * or Y-parallel firing wall (facing +X or -X).
 */
export function addFrontKrakorecY(concreteMb, x1, x2, yWall, sideSignY, zKorpus, zTop, projD) {
  const yIn  = yWall - sideSignY * 0.18;
  const yOut = yWall + sideSignY * projD;
  const zBot = zKorpus + 0.05;
  const zSof = Math.min(zTop - 0.40, zKorpus + Math.min(projD * 0.72, 1.15));
  const zCh  = zTop - 0.28;
  const yTopIn = yOut - sideSignY * 0.28;

  const prof = sideSignY > 0
    ? [
        [yIn,    zBot],
        [yWall,  zBot],
        [yOut,   zSof],
        [yOut,   zCh],
        [yTopIn, zTop],
        [yIn,    zTop],
      ]
    : [
        [yIn,    zTop],
        [yTopIn, zTop],
        [yOut,   zCh],
        [yOut,   zSof],
        [yWall,  zBot],
        [yIn,    zBot],
      ];

  const xMin = Math.min(x1, x2), xMax = Math.max(x1, x2);
  const n = prof.length;
  const ringA = prof.map(([y, z]) => concreteMb.addVertex(xMin, y, z));
  const ringB = prof.map(([y, z]) => concreteMb.addVertex(xMax, y, z));

  // Sweep along +X: right-hand rule check -> for prof CCW in (Y,Z), outward normal along X is (-X for A, +X for B)
  // Wait: if prof is CCW in (Y, Z), (p[i+1]-p[i]) in (Y,Z) x (+X) = (0, dz, -dy) -> outward if we orient ringA->ringB properly!
  // Let's make sure outward normals point OUTWARD:
  // If p0->p1 is +Y, and ringA->ringB is +X: quad(A[i], B[i], B[j], A[j]) has normal (+X) x (+Y) = +Z (inward for bottom edge!).
  // So quad(A[i], A[j], B[j], B[i]) has normal (+Y) x (+X) = -Z (OUTWARD for bottom edge!!).
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    concreteMb.addQuadIdx(ringA[i], ringA[j], ringB[j], ringB[i]);
  }
  for (let i = 1; i < n - 1; i++) {
    concreteMb.addTri(ringA[0], ringA[i + 1], ringA[i]); // xMin cap (-X normal)
    concreteMb.addTri(ringB[0], ringB[i], ringB[i + 1]); // xMax cap (+X normal)
  }
}

export function computeTOTvrzSpec(rawOpts = {}) {
  const tvrzObject = ['vez-ro', 'del-srub', 'vchodovy', 'zvon'].includes(rawOpts.tvrzObject) ? rawOpts.tvrzObject : 'vez-ro';
  const turretPos  = rawOpts.turretPos === 'zasunuta' ? 'zasunuta' : 'vysunuta';
  const zvonMount  = rawOpts.zvonMount === 'samostatny' ? 'samostatny' : 's-betonem';
  const mode       = rawOpts.mode === 'interior' ? 'interior' : 'exterior';
  const defaultScale = 48;
  const scaleDenom = Math.max(5, Number(rawOpts.scaleDenom) || defaultScale);
  const mmPerM     = 1000 / scaleDenom;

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
  const equipment = {
    tables: true,
    ventilator: true,
    lining: true,
    crates: true,
    crew: true,
    ...(rawOpts.equipment || {}),
  };
  if (rawOpts.lego) for (const k of Object.keys(equipment)) equipment[k] = false; // LEGO studs: vybavení kolizní

  // --- Branch 1: Samostatný pancéřový zvon AJ/N ---
  if (tvrzObject === 'zvon') {
    const isEmbedded = zvonMount === 's-betonem';
    const rOuter = 1.05; // Ø 2.10 m outer steel diameter (30 cm steel wall, Ø 1.50 m inner)
    const rInner = 0.75;
    const wBody = isEmbedded ? 4.40 : 2.50;
    const dTotal = isEmbedded ? 4.40 : 2.50;
    const hFloor = isEmbedded ? 1.50 : 1.35; // Lower skirt / concrete roof slab thickness
    const hExposed = 1.05;
    const hTotal = hFloor + hExposed;

    return {
      id: 'to-tvrze-zvony',
      engine: 'to-tvrz',
      tvrzObject, zvonMount, isEmbedded,
      name: isEmbedded ? 'TO — Pancéřový zvon AJ/N v betonovém límci' : 'TO — Samostatný pancéřový zvon AJ/N (ocelový odlitek)',
      scaleDenom, mmPerM,
      opts: { mode, scaleDenom, tvrzObject, zvonMount, provedeni: 'IV', details, equipment, lego: !!rawOpts.lego },
      dimsM: {
        wEars: wBody, wBody, wInt: rInner * 2, dTotal, dInt: rInner * 2,
        tFront: 0.30, tSide: 0.30, tRear: 0.30, hFloor, hInt: 1.90, hRoof: hExposed, hKorpus: hFloor, hTotal, rRoof: 0.20,
        doorOuterW: 0.70, doorOuterH: 0.70, rOuter, rInner, hExposed,
      },
      dimsMm: {
        wEars: +(wBody * mmPerM).toFixed(1), wBody: +(wBody * mmPerM).toFixed(1), wInt: +(rInner * 2 * mmPerM).toFixed(1),
        dTotal: +(dTotal * mmPerM).toFixed(1), dInt: +(rInner * 2 * mmPerM).toFixed(1),
        tFront: +(0.30 * mmPerM).toFixed(1), tSide: +(0.30 * mmPerM).toFixed(1), tRear: +(0.30 * mmPerM).toFixed(1),
        hFloor: +(hFloor * mmPerM).toFixed(1), hInt: +(1.90 * mmPerM).toFixed(1), hRoof: +(hExposed * mmPerM).toFixed(1),
        hKorpus: +(hFloor * mmPerM).toFixed(1), hTotal: +(hTotal * mmPerM).toFixed(1),
        doorOuterW: +(0.70 * mmPerM).toFixed(1), doorOuterH: +(0.70 * mmPerM).toFixed(1),
      },
      crew: {
        count: 1,
        positions: [
          { role: 'pozorovatel ve zvonu AJ/N', floor: 'upper', pose: 'commander', x: 0.0, y: 0.12, zOff: -0.50, facing: Math.PI / 2 },
        ],
      },
      warnings: [], doorsRecommended: false,
      variant: { id: isEmbedded ? 'Zvon-beton' : 'Zvon-odlitek', angleDeg: 180 },
    };
  }

  // --- Branch 2: Objekt pro otočnou výsuvnou dělostřeleckou věž RO (odolnost IV) ---
  if (tvrzObject === 'vez-ro') {
    const isRaised = turretPos === 'vysunuta';
    const tWall = 3.50, hRoof = 3.50, hFloor = 1.40, hInt = 2.60;
    const hKorpus = hFloor + hInt; // 4.00 m
    const hTotal  = hKorpus + hRoof; // 7.50 m
    const rRoof   = 0.45;
    const halfW = 8.40, yFront = 0.00, yRear = -15.60;
    const wBody = halfW * 2; // 16.80 m
    const dTotal = -yRear;   // 15.60 m
    const ch = 2.40;
    const rawOuter = ensureCCW([
      [-halfW + ch, yRear],
      [+halfW - ch, yRear],
      [+halfW,      yRear + ch],
      [+halfW,      yFront - ch],
      [+halfW - ch, yFront],
      [-halfW + ch, yFront],
      [-halfW,      yFront - ch],
      [-halfW,      yRear + ch],
    ]);
    const cornerRadii = rawOuter.map(() => 0.25);
    const outerRing = roundPolygonCorners(rawOuter, cornerRadii, 2);

    // Interior chamber encompassing turret pit (front/center) + rear fortress shaft Vý + SAS + Zlk access!
    const wellY = -6.80;
    const rWell = 3.60;
    const roomPolyCCW = ensureCCW([
      [-5.10, -12.60],
      [+5.10, -12.60],
      [+5.10, -3.40],
      [-5.10, -3.40],
    ]);
    const interiorWalls = [
      // 1,00 m blast wall separating circular RO turret chamber (front) from Vý shaft + SAS + Zlk access (rear)
      { x0: -5.08, y0: -9.60, x1: +5.08, y1: -9.60, t: 1.00, kind: 'load', doors: [{ s: 5.10, w: 0.95, h: 2.00, armored: true }] },
      // Partition separating SAS (center-rear) from Zlk bell chamber (rear-right)
      { x0: +1.65, y0: -12.58, x1: +1.65, y1: -10.10, t: 0.45, kind: 'secondary', doors: [{ s: 1.25, w: 0.80, h: 1.95 }] },
    ];
    const interiorRooms = [
      { code: 'VĚŽ RO', sub: '2×10cm', x: 0.0, y: wellY, size: 9.5, color: '#f2d28b' },
      { code: 'Vý', sub: 'šachta', x: -3.15, y: -11.35, color: '#d9a441', size: 8.5 },
      { code: 'SAS', x: +0.20, y: -11.35, color: '#e6b85c' },
      { code: 'Zlk·Mk', x: +3.40, y: -11.35 },
    ];
    const vyShaft = { cx: -3.15, cy: -11.30, wX: 2.95, dY: 2.35, doorSide: 'E', dualLift: false };

    const pins = {
      r: Math.min(0.28, Math.max(0.16, 1.4 / mmPerM)),
      h: Math.min(0.45, Math.max(0.28, 2.5 / mmPerM)),
      clearR: 0.30 / mmPerM,
      clearH: 0.35 / mmPerM,
      list: [
        { x: -6.60, y: -2.20 },
        { x: +6.60, y: -2.20 },
        { x: -6.60, y: -13.60 },
        { x: +6.60, y: -13.60 },
      ],
    };

    const roCrew = [
      // Horní bojové patro věže RO (10 mužů): obsluha věže + Zlk + SAS
      { role: 'střelec věže RO (levý)',     floor: 'upper', pose: 'gunner',    x: -4.25, y: -4.15, facing: Math.PI / 2 },
      { role: 'střelec věže RO (pravý)',    floor: 'upper', pose: 'gunner',    x: +4.25, y: -4.15, facing: Math.PI / 2 },
      { role: 'nabíječ věže RO (levý)',     floor: 'upper', pose: 'loader',    x: -4.25, y: -8.35, facing: 0 },
      { role: 'nabíječ věže RO (pravý)',    floor: 'upper', pose: 'loader',    x: +4.25, y: -8.35, facing: Math.PI },
      { role: 'časovač věže RO (levý)',     floor: 'upper', pose: 'loader',    x: -1.14, y: -3.95, facing: -Math.PI / 2 },
      { role: 'velitel věže RO (SV)',       floor: 'upper', pose: 'commander', x: +2.62, y: -3.98, facing: -Math.PI * 0.75 },
      { role: 'pozorovatel zvonu Zlk',      floor: 'upper', pose: 'periscope', x: +3.65, y: -10.55, facing: -Math.PI / 2 },
      { role: 'nosič střeliva (Zlk·Mk)',    floor: 'upper', pose: 'loader',    x: +2.55, y: -11.55, facing: 0 },
      { role: 'strážný SAS',                floor: 'upper', pose: 'gunner',    x: -0.55, y: -11.35, facing: Math.PI / 2 },
      { role: 'spojař (SAS)',               floor: 'upper', pose: 'commander', x: +0.65, y: -11.35, facing: -Math.PI / 2 },
      // Dolní patro (12 mužů): 3x 3-patrová palanda (9) + strojník (1) + WC (1) + umývárna (1)
      { role: 'strojník věže RO',           floor: 'lower', pose: 'ventilator', x: +3.55, y: -7.50, facing: Math.PI },
      { role: 'voják v umývárně',           floor: 'lower', pose: 'washing',    x: +2.00, y: -11.15, facing: -Math.PI / 2 },
      { role: 'voják na WC',                floor: 'lower', pose: 'sitting_wc', x: +4.20, y: -11.35, facing: Math.PI },
    ];
    const roBunks = [
      { cx: -3.55, cy: -4.60, tiers: 3, len: 1.94, w: 0.80, stepZ: 0.56, facing: 0 },
      { cx: -3.55, cy: -6.00, tiers: 3, len: 1.94, w: 0.80, stepZ: 0.56, facing: 0 },
      { cx: +3.55, cy: -4.60, tiers: 3, len: 1.94, w: 0.80, stepZ: 0.56, facing: Math.PI },
    ];
    for (let bi = 0; bi < roBunks.length; bi++) {
      const bk = roBunks[bi];
      for (let l = 0; l < bk.tiers; l++) {
        roCrew.push({ role: `odpočívající voják (palanda #${bi + 1}-${l + 1})`, floor: 'lower', pose: 'resting', x: bk.cx, y: bk.cy, zOff: 0.14 + bk.stepZ * l, facing: bk.facing });
      }
    }

    return {
      id: 'to-tvrze-zvony',
      engine: 'to-tvrz',
      tvrzObject, turretPos, isRaised,
      name: `TO — Dělostřelecká otočná věž RO (${isRaised ? 'vysunutá' : 'zasunutá'} · odolnost IV)`,
      scaleDenom, mmPerM,
      opts: { mode, scaleDenom, tvrzObject, turretPos, provedeni: 'IV', details, equipment, lego: !!rawOpts.lego },
      dimsM: {
        wEars: wBody, wBody, wInt: 10.20, dTotal, dInt: 9.20,
        tFront: tWall, tSide: tWall, tRear: tWall, hFloor, hInt, hRoof, hKorpus, hTotal, rRoof,
        doorOuterW: 1.00, doorOuterH: 1.90,
      },
      dimsMm: {
        wEars: +(wBody * mmPerM).toFixed(1), wBody: +(wBody * mmPerM).toFixed(1), wInt: +(10.20 * mmPerM).toFixed(1),
        dTotal: +(dTotal * mmPerM).toFixed(1), dInt: +(9.20 * mmPerM).toFixed(1),
        tFront: +(tWall * mmPerM).toFixed(1), tSide: +(tWall * mmPerM).toFixed(1), tRear: +(tWall * mmPerM).toFixed(1),
        hFloor: +(hFloor * mmPerM).toFixed(1), hInt: +(hInt * mmPerM).toFixed(1), hRoof: +(hRoof * mmPerM).toFixed(1),
        hKorpus: +(hKorpus * mmPerM).toFixed(1), hTotal: +(hTotal * mmPerM).toFixed(1),
        doorOuterW: +(1.00 * mmPerM).toFixed(1), doorOuterH: +(1.90 * mmPerM).toFixed(1),
      },
      coords: { halfW, yFront, yRear, wellY, rWell, bellPos: { x: +3.65, y: -11.45 } },
      bells: [{ kind: 'Zlk (AJ/N)', x: +3.65, y: -11.45, rOuter: 1.06, rInner: 0.68, hExposed: 1.02 }],
      interiorWalls, interiorRooms, vyShaft,
      crew: { count: roCrew.length, positions: roCrew },
      furnishings: {
        bunks: roBunks,
        wc: [{ cx: +4.20, cy: -11.35, facing: Math.PI }],
        washrooms: [{ cx: +2.00, cy: -11.15, facing: -Math.PI / 2, troughW: 0.90 }],
      },
      rawOuter, cornerRadii, outerRing, roomPolyCCW, pins,
      warnings: [], doorsRecommended: false, frontHeroCamera: true,
      variant: { id: isRaised ? 'RO-vysunuta' : 'RO-zasunuta', angleDeg: 180 },
    };
  }

  // --- Branch 3: Tvrzový dělostřelecký srub (3× 10cm houfnice vz. 38 · pilovitá stěna dle T-S 77 · odolnost IV) ---
  if (tvrzObject === 'del-srub') {
    const tFront = 3.50, tFire = 2.20, tSide = 2.60, tRear = 2.20;
    const hFloor = 1.65, hInt = 2.75, hRoof = 3.50;
    const hKorpus = hFloor + hInt; // 4.40 m
    const hTotal  = hKorpus + hRoof; // 7.90 m
    const rRoof   = 0.36;
    const overhangD = 1.70, ditchD = 2.20;

    // Autentický pilovitý půdorys T-S 77 Stachelberg (44,0 × 14,4 m):
    //   - Levý masivní uzel (-22..-9): šachta Vý-IV (2 výtahy + schodiště), SAS, N3, levý zvon Zlk
    //   - Otevřená pilovitá dělová hala 1.D, 2.D, 3.D s krátkými pilíři/nikami Md10 (NE plné stěny!)
    //   - Pravý zvonový bastion (+15..+22): pravý zvon Zlk + krycí komora lk-10/20
    const xLeft = -22.00, xRight = +22.00;
    const yFire = 0.40, yRear = -14.00;
    const wBody = xRight - xLeft; // 44.0 m (reálný T-S 77 ~47 m!)
    const dTotal = yFire - yRear; // 14.4 m

    const rawOuter = ensureCCW([
      [xLeft + 2.00,  yRear],
      [xRight - 2.00, yRear],
      [xRight,        yRear + 2.00],
      [xRight,        -3.20],
      [+19.20,        -1.60],
      [+13.50,        -1.60],  // začátek 3.D pilovité střílny
      [+9.50,         +0.40],  // konec 3.D
      [+7.00,         -1.60],  // odskok 3.D -> 2.D
      [+3.00,         +0.40],  // konec 2.D
      [+0.50,         -1.60],  // odskok 2.D -> 1.D
      [-3.50,         +0.40],  // konec 1.D
      [-19.50,        +0.40],  // čelní ochranné ucho kryjící šachtu Vý-IV
      [xLeft,         -2.10],
      [xLeft,         yRear + 2.00],
    ]);
    const cornerRadii = rawOuter.map(() => 0.22);
    const outerRing = roundPolygonCorners(rawOuter, cornerRadii, 2);

    const nxF = 2.0 / Math.hypot(4.0, 2.0);
    const nyF = 4.0 / Math.hypot(4.0, 2.0);
    const offIn = (p) => [p[0] - nxF * tFire, p[1] - nyF * tFire];
    const xInL = xLeft + tFront;  // -18.50
    const xInR = xRight - tSide;  // +19.40
    const yInR = yRear + tRear;   // -11.80
    const yInF = -2.80;

    const zEmbr = hFloor + 1.48;
    const baySpecs = [
      { id: '1.D', a: [+0.50, -1.60], b: [-3.50, +0.40] },
      { id: '2.D', a: [+7.00, -1.60], b: [+3.00, +0.40] },
      { id: '3.D', a: [+13.50, -1.60], b: [+9.50, +0.40] },
    ];
    const roomPolyCCW = ensureCCW([
      [xInL,  yInR],
      [xInR,  yInR],
      [xInR,  -4.60],
      offIn([+13.50, -1.60]),
      offIn([+9.50,  +0.40]),
      offIn([+7.00,  -1.60]),
      offIn([+3.00,  +0.40]),
      offIn([+0.50,  -1.60]),
      offIn([-3.50,  +0.40]),
      [xInL,  -2.20],
    ]);

    const embrasures = baySpecs.map((bs) => {
      const mx = (bs.a[0] + bs.b[0]) / 2, my = (bs.a[1] + bs.b[1]) / 2;
      const inPt = offIn([mx, my]);
      return {
        id: bs.id, outXY: [mx, my], inXY: inPt, fireDir: [nxF, nyF],
        z: zEmbr, wallT: tFire, concreteOuterW: 2.25, concreteOuterH: 1.46, innerW: 1.72, innerH: 1.16,
        steps: [
          { d: 0.00, w: 2.12, h: 1.34 },
          { d: 0.45, w: 1.68, h: 1.04 },
          { d: 0.95, w: 1.24, h: 0.76 },
          { d: 1.50, w: 0.84, h: 0.54 },
        ],
      };
    });
    const bayXs = embrasures.map(e => e.inXY[0]);

    // Authentic T-S 77 interior layout: Vý-IV dual-lift shaft + SAS + N3 on left | 1,00 m blast wall |
    // Open continuous 3-bay 10cm howitzer hall with short Md10 ammo piers | 1,00 m wall | right Zlk & lk bay!
    const interiorWalls = [
      // 1,00 m load-bearing blast wall separating left Vý-IV/SAS/N3 node from main 3×10cm artillery hall!
      { x0: -7.80, y0: -11.78, x1: -7.80, y1: -2.22, t: 1.00, kind: 'load', doors: [{ s: 3.10, w: 1.20, h: 2.25, armored: true }] },
      // SAS gas-lock wall between Vý-IV and blast wall doorway
      { x0: -11.60, y0: -6.50, x1: -8.30, y1: -6.50, t: 0.45, kind: 'secondary', doors: [{ s: 1.65, w: 1.00, h: 2.15, armored: true }] },
      // Short structural piers (1,90 m) with Md10 ready-ammo niches between 1.D/2.D and 2.D/3.D (keeping rear of hall continuously open!)
      { x0: +0.60, y0: -6.10, x1: +0.60, y1: -3.95, t: 0.75, kind: 'secondary', doors: [] },
      { x0: +7.10, y0: -6.10, x1: +7.10, y1: -3.95, t: 0.75, kind: 'secondary', doors: [] },
      // Rear service/ammo corridor wall along rear of artillery hall (separating rear SVd/Kanc.d. command bay)
      { x0: -7.30, y0: -9.35, x1: +14.60, y1: -9.35, t: 0.55, kind: 'secondary', doors: [
        { s: 4.50, w: 1.00, h: 2.15 },
        { s: 11.20, w: 1.00, h: 2.15 },
        { s: 17.80, w: 1.00, h: 2.15 },
      ] },
      // 1,00 m load-bearing wall separating right Zlk & rear-right lk-10/20 defense bay
      { x0: +15.10, y0: -11.78, x1: +15.10, y1: -4.62, t: 1.00, kind: 'load', doors: [{ s: 2.40, w: 0.85, h: 2.00 }] },
    ];
    const interiorRooms = [
      { code: 'Vý-IV', sub: '2 výtahy', x: -14.8, y: -8.6, color: '#d9a441', size: 9.5 },
      { code: 'SAS', x: -9.9, y: -8.8, color: '#e6b85c' },
      { code: 'N3·Zlk', x: -13.2, y: -4.2 },
      { code: '1.D (10cm)', sub: 'Md10', x: -2.4, y: -6.2, size: 8.5 },
      { code: '2.D (10cm)', sub: 'Md10', x: +4.0, y: -6.2, size: 8.5 },
      { code: '3.D (10cm)', sub: 'Md10', x: +10.6, y: -6.2, size: 8.5 },
      { code: 'CHODBA · SVd · KANC.D.', x: +3.8, y: -10.6, size: 7.5, color: '#8fb8d8' },
      { code: 'Zlk·lk', x: +17.4, y: -8.2 },
    ];
    const vyShaft = { cx: -14.80, cy: -8.60, wX: 4.80, dY: 4.60, doorSide: 'E', dualLift: true };

    const bells = [
      { kind: 'Zlk (AJ/N)', x: -16.80, y: -4.20, rOuter: 1.08, rInner: 0.68, hExposed: 1.05 },
      { kind: 'Zlk (AJ/N)', x: +17.60, y: -6.20, rOuter: 1.08, rInner: 0.68, hExposed: 1.05 },
    ];

    const pins = {
      r: Math.min(0.28, Math.max(0.16, 1.4 / mmPerM)),
      h: Math.min(0.45, Math.max(0.28, 2.5 / mmPerM)),
      clearR: 0.30 / mmPerM,
      clearH: 0.35 / mmPerM,
      list: [
        { x: -16.0, y: yRear + 1.10 },
        { x: +16.0, y: yRear + 1.10 },
        { x: -15.0, y: -0.90 },
        { x: +16.2, y: -3.20 },
      ],
    };

    const delCrew = [];
    for (let bi = 0; bi < bayXs.length; bi++) {
      const bx = bayXs[bi];
      delCrew.push({ role: `střelec ${bi + 1}.D (10cm)`, floor: 'upper', pose: 'gunner', x: bx - 1.35, y: -6.20, facing: Math.PI / 2 });
      delCrew.push({ role: `nabíječ ${bi + 1}.D (10cm)`, floor: 'upper', pose: 'loader', x: bx + 1.25, y: -6.60, facing: Math.PI / 2 });
      delCrew.push({ role: `velitel děla ${bi + 1}.D`, floor: 'upper', pose: 'commander', x: bx - 0.10, y: -7.90, facing: Math.PI / 2 });
    }
    delCrew.push({ role: 'pozorovatel levého zvonu Zlk', floor: 'upper', pose: 'periscope', x: -15.60, y: -4.20, facing: Math.PI / 2 });
    delCrew.push({ role: 'velitel úseku (N3)', floor: 'upper', pose: 'commander', x: -13.20, y: -4.20, facing: 0 });
    delCrew.push({ role: 'strážný SAS', floor: 'upper', pose: 'gunner', x: -9.90, y: -8.60, facing: Math.PI / 2 });
    delCrew.push({ role: 'velitel srubu (SVd)', floor: 'upper', pose: 'commander', x: -2.00, y: -10.30, facing: Math.PI / 2 });
    delCrew.push({ role: 'dělostřelecký návodčí (KANC.D.)', floor: 'upper', pose: 'loader', x: +4.50, y: -10.30, facing: Math.PI / 2 });
    delCrew.push({ role: 'telefonista (KANC.D.)', floor: 'upper', pose: 'loader', x: +11.00, y: -10.30, facing: Math.PI / 2 });
    delCrew.push({ role: 'pozorovatel pravého zvonu Zlk', floor: 'upper', pose: 'periscope', x: +17.40, y: -6.20, facing: Math.PI / 2 });
    delCrew.push({ role: 'střelec obranného lk', floor: 'upper', pose: 'gunner', x: +17.40, y: -9.20, facing: Math.PI });
    delCrew.push({ role: 'obsluha filtrovny F', floor: 'lower', pose: 'ventilator', x: -10.00, y: -8.60, facing: Math.PI / 2 });
    delCrew.push({ role: 'strojník výtahu Vý-IV', floor: 'lower', pose: 'commander', x: -10.00, y: -4.60, facing: -Math.PI / 2 });
    delCrew.push({ role: 'voják na WC', floor: 'lower', pose: 'sitting_wc', x: +17.40, y: -7.20, facing: Math.PI });
    delCrew.push({ role: 'voják v umývárně', floor: 'lower', pose: 'washing', x: +17.40, y: -10.10, facing: -Math.PI / 2 });
    const delBunks = [
      { cx: -4.00, cy: -5.20, tiers: 3, len: 1.94, w: 0.80, stepZ: 0.56, facing: 0 },
      { cx: -4.00, cy: -7.20, tiers: 3, len: 1.94, w: 0.80, stepZ: 0.56, facing: 0 },
      { cx: +3.00, cy: -5.20, tiers: 3, len: 1.94, w: 0.80, stepZ: 0.56, facing: 0 },
      { cx: +3.00, cy: -7.20, tiers: 3, len: 1.94, w: 0.80, stepZ: 0.56, facing: 0 },
      { cx: +10.00, cy: -5.20, tiers: 3, len: 1.94, w: 0.80, stepZ: 0.56, facing: 0 },
      { cx: +10.00, cy: -7.20, tiers: 2, len: 1.94, w: 0.80, stepZ: 0.62, facing: 0 },
    ];
    for (let bi = 0; bi < delBunks.length; bi++) {
      const bk = delBunks[bi];
      for (let l = 0; l < bk.tiers; l++) {
        delCrew.push({ role: `odpočívající voják (palanda #${bi + 1}-${l + 1})`, floor: 'lower', pose: 'resting', x: bk.cx, y: bk.cy, zOff: 0.14 + bk.stepZ * l, facing: bk.facing });
      }
    }

    return {
      id: 'to-tvrze-zvony',
      engine: 'to-tvrz',
      tvrzObject,
      name: 'TO — Tvrzový dělostřelecký srub (3× 10cm houfnice · T-S 77 · odolnost IV)',
      scaleDenom, mmPerM,
      opts: { mode, scaleDenom, tvrzObject, provedeni: 'IV', details, equipment, lego: !!rawOpts.lego },
      dimsM: {
        wEars: wBody, wBody, wInt: xInR - xInL, dTotal, dInt: yInF - yInR,
        tFront, tSide: tFire, tRear, hFloor, hInt, hRoof, hKorpus, hTotal, rRoof,
        doorOuterW: 1.20, doorOuterH: 2.00, overhangD, ditchD,
      },
      dimsMm: {
        wEars: +(wBody * mmPerM).toFixed(1), wBody: +(wBody * mmPerM).toFixed(1), wInt: +((xInR - xInL) * mmPerM).toFixed(1),
        dTotal: +(dTotal * mmPerM).toFixed(1), dInt: +((yInF - yInR) * mmPerM).toFixed(1),
        tFront: +(tFront * mmPerM).toFixed(1), tSide: +(tFire * mmPerM).toFixed(1), tRear: +(tRear * mmPerM).toFixed(1),
        hFloor: +(hFloor * mmPerM).toFixed(1), hInt: +(hInt * mmPerM).toFixed(1), hRoof: +(hRoof * mmPerM).toFixed(1),
        hKorpus: +(hKorpus * mmPerM).toFixed(1), hTotal: +(hTotal * mmPerM).toFixed(1),
        doorOuterW: +(1.20 * mmPerM).toFixed(1), doorOuterH: +(2.00 * mmPerM).toFixed(1),
      },
      coords: { xLeft, xRight, yFire, yRear, xInL, xInR, yInF, yInR, bayXs },
      interiorWalls, interiorRooms, vyShaft,
      crew: { count: delCrew.length, positions: delCrew },
      furnishings: {
        bunks: delBunks,
        wc: [{ cx: +17.40, cy: -7.20, facing: Math.PI }],
        washrooms: [{ cx: +17.40, cy: -10.10, facing: -Math.PI / 2, troughW: 0.90 }],
      },
      rawOuter, cornerRadii, outerRing, roomPolyCCW, embrasures, bells, pins,
      warnings: [], doorsRecommended: false, frontHeroCamera: true,
      variant: { id: 'Del-srub-IV', angleDeg: 180 },
    };
  }

  // --- Branch 4: Vchodový objekt dělostřelecké tvrze (T-S 80a Stachelberg / K-S 22a Krok Bouda) ---
  // Authentic 45° bent vehicle tunnel with 3 sequential gates (A grille, B armored 1, C sliding armored 2 at bend)
  // + 4-pillar unloading hall (PŘEKLADIŠTĚ) + 600mm rails (KOLEJIŠTĚ) + VENTILÁTORY + separate curved pedestrian SAS + 2× S!
  const tFront = 2.50, tSide = 2.00, tRear = 2.00;
  const hFloor = 0.65, hInt = 3.85, hRoof = 2.80;
  const hKorpus = hFloor + hInt; // 4.50 m
  const hTotal  = hKorpus + hRoof; // 7.30 m
  const rRoof   = 0.38;
  const halfW = 13.20, wBody = halfW * 2; // 26.40 m
  const yPortal = 0.00, yRear = -17.60;
  const dTotal = -yRear; // 17.60 m

  const rawOuter = ensureCCW([
    [-halfW + 1.60, yRear],
    [+halfW - 1.60, yRear],
    [+halfW,        yRear + 1.60],
    [+halfW,        yPortal - 1.20],
    [+halfW - 1.20, yPortal],
    [-halfW + 1.20, yPortal],
    [-halfW,        yPortal - 1.20],
    [-halfW,        yRear + 1.60],
  ]);
  const cornerRadii = rawOuter.map(() => 0.22);
  const outerRing = roundPolygonCorners(rawOuter, cornerRadii, 2);

  const xInL = -halfW + tSide; // -11.20
  const xInR = +halfW - tSide; // +11.20
  const yInF = yPortal - tFront; // -2.50
  const yInR = yRear + tRear;    // -15.60
  const roomPolyCCW = ensureCCW([
    [xInL, yInR],
    [xInR, yInR],
    [xInR, yInF],
    [xInL, yInF],
  ]);

  const portalX = -2.20, portalW = 3.70, portalH = 3.45, portalSillZ = hFloor + 0.04;
  const pedX = +3.20, pedW = 0.96, pedH = 2.05, pedSillZ = hFloor + 0.06;
  const embrasures = [
    {
      id: 'L1-obrana', outXY: [+8.40, yPortal], inXY: [+8.40, yInF], fireDir: [0, +1],
      z: hFloor + 1.55, wallT: tFront, concreteOuterW: 1.48, concreteOuterH: 1.04, innerW: 1.08, innerH: 0.80,
      steps: [
        { d: 0.00, w: 1.38, h: 0.94 },
        { d: 0.45, w: 1.02, h: 0.70 },
        { d: 0.95, w: 0.70, h: 0.50 },
        { d: 1.55, w: 0.42, h: 0.32 },
      ],
    },
    {
      id: 'LK-obrana', outXY: [-8.40, yPortal], inXY: [-8.40, yInF], fireDir: [0, +1],
      z: hFloor + 1.55, wallT: tFront, concreteOuterW: 1.05, concreteOuterH: 0.78, innerW: 0.76, innerH: 0.58,
      steps: [
        { d: 0.00, w: 0.96, h: 0.68 },
        { d: 0.45, w: 0.70, h: 0.50 },
        { d: 0.95, w: 0.48, h: 0.34 },
        { d: 1.55, w: 0.26, h: 0.20 },
      ],
    },
  ];
  const interiorWalls = [
    // Left flanking casemate S (LK-obrana) separated by 1,00 m RC walls from truck tunnel & VENTILÁTORY!
    { x0: -5.40, y0: -7.80, x1: -5.40, y1: yInF - 0.02, t: 1.00, kind: 'load', doors: [{ s: 1.50, w: 0.85, h: 2.00, armored: true }] },
    { x0: xInL + 0.02, y0: -7.80, x1: -4.90, y1: -7.80, t: 1.00, kind: 'load', doors: [] },
    // VENTILÁTORY room (rear-left) separated by 0,50 m wall from KOLEJIŠTĚ/PŘEKLADIŠTĚ
    { x0: -5.40, y0: yInR + 0.02, x1: -5.40, y1: -8.30, t: 0.50, kind: 'secondary', doors: [{ s: 3.40, w: 0.90, h: 2.05 }] },
    // 45° BENT VEHICLE TUNNEL WALLS (west & east RC blast walls deflecting blast wave from portal!)
    { x0: -4.35, y0: -7.20, x1: -4.35, y1: yInF - 0.02, t: 0.70, kind: 'load', doors: [] },
    { x0: -4.35, y0: -7.20, x1: -1.10, y1: -10.45, t: 0.70, kind: 'load', doors: [] }, // 45° west bend wall!
    { x0: +0.35, y0: -5.80, x1: +0.35, y1: yInF - 0.02, t: 1.00, kind: 'load', doors: [] },
    { x0: +0.35, y0: -5.80, x1: +3.80, y1: -9.25, t: 1.00, kind: 'load', doors: [] }, // 45° east bend wall!
    // Separate pedestrian entrance (x=+3.20) → curved SAS → SV & DK!
    { x0: +5.40, y0: -9.50, x1: +5.40, y1: yInF - 0.02, t: 1.00, kind: 'load', doors: [{ s: 1.80, w: 0.85, h: 2.00, armored: true }] },
    { x0: +0.85, y0: -5.40, x1: +4.90, y1: -5.40, t: 0.45, kind: 'secondary', doors: [{ s: 2.25, w: 0.90, h: 2.00, armored: true }] }, // Ped SAS inner door
    // Right flanking casemate S (L1-obrana) separated from rear DK/SV bay!
    { x0: +5.90, y0: -8.40, x1: xInR - 0.02, y1: -8.40, t: 1.00, kind: 'load', doors: [{ s: 1.40, w: 0.85, h: 2.00 }] },
    { x0: +5.40, y0: yInR + 0.02, x1: +5.40, y1: -9.80, t: 0.50, kind: 'secondary', doors: [{ s: 2.80, w: 0.95, h: 2.05, armored: true }] },
  ];
  const interiorRooms = [
    { code: 'S-L', sub: 'LK+Zlk', x: -8.3, y: -5.1, size: 9.0 },
    { code: 'VENTILÁTORY', x: -8.3, y: -11.8, size: 7.5 },
    { code: 'TUNEL 45°', sub: 'vrata A·B·C', x: -1.6, y: -6.4, color: '#e6b85c', size: 8.0 },
    { code: 'KOLEJIŠTĚ · PŘEKLADIŠTĚ', sub: '4 pilíře · 600mm', x: +0.2, y: -13.2, color: '#8fb8d8', size: 8.0 },
    { code: 'SAS', sub: 'pěší', x: +3.1, y: -4.0, color: '#e6b85c' },
    { code: 'SV', x: +3.4, y: -7.1 },
    { code: 'S-P', sub: 'L1+Zlk', x: +8.5, y: -5.4, size: 9.0 },
    { code: 'DK·STRÁŽ', x: +8.5, y: -12.0 },
  ];
  const bells = [
    { kind: 'Zlk (AJ/N)', x: -8.60, y: -5.40, rOuter: 1.06, rInner: 0.68, hExposed: 1.04 },
    { kind: 'Zlk (AJ/N)', x: +8.60, y: -5.40, rOuter: 1.06, rInner: 0.68, hExposed: 1.04 },
  ];
  const pins = {
    r: Math.min(0.28, Math.max(0.16, 1.4 / mmPerM)),
    h: Math.min(0.45, Math.max(0.28, 2.5 / mmPerM)),
    clearR: 0.30 / mmPerM,
    clearH: 0.35 / mmPerM,
    list: [
      { x: -10.20, y: yRear + 1.00 },
      { x: +10.20, y: yRear + 1.00 },
      { x: -10.20, y: yPortal - 1.25 },
      { x: +10.20, y: yPortal - 1.25 },
    ],
  };

  const lowerWallsVch = [
    { x0: -5.40, y0: yInR + 0.02, x1: -5.40, y1: yInF - 0.02, t: 1.00, kind: 'load', doors: [{ s: 4.50, w: 1.00, h: 2.05 }, { s: 10.20, w: 0.90, h: 2.00 }] },
    { x0: +5.40, y0: yInR + 0.02, x1: +5.40, y1: yInF - 0.02, t: 1.00, kind: 'load', doors: [{ s: 4.20, w: 1.00, h: 2.05 }, { s: 10.20, w: 0.90, h: 2.00 }] },
    { x0: xInL + 0.02, y0: -7.80, x1: -5.90, y1: -7.80, t: 0.50, kind: 'secondary', doors: [{ s: 2.60, w: 0.85, h: 2.00 }] },
    { x0: +5.90, y0: -8.40, x1: xInR - 0.02, y1: -8.40, t: 0.50, kind: 'secondary', doors: [{ s: 2.40, w: 0.85, h: 2.00 }] },
  ];
  const vchCrew = [
    { role: 'střelec LK (S-L)',           floor: 'upper', pose: 'gunner',     x: -8.40, y: -4.25, facing: Math.PI / 2 },
    { role: 'nabíječ LK (S-L)',           floor: 'upper', pose: 'loader',     x: -9.75, y: -4.85, facing: Math.PI / 2 },
    { role: 'pozorovatel levého Zlk',     floor: 'upper', pose: 'periscope',  x: -7.10, y: -5.60, facing: Math.PI / 2 },
    { role: 'střelec L1 (S-P)',           floor: 'upper', pose: 'gunner',     x: +8.40, y: -4.45, facing: Math.PI / 2 },
    { role: 'nabíječ L1 (S-P)',           floor: 'upper', pose: 'loader',     x: +9.75, y: -4.95, facing: Math.PI / 2 },
    { role: 'pozorovatel pravého Zlk',    floor: 'upper', pose: 'periscope',  x: +7.10, y: -5.60, facing: Math.PI / 2 },
    { role: 'obsluha ventilátorů',        floor: 'upper', pose: 'ventilator', x: -8.40, y: -11.80, facing: Math.PI },
    { role: 'strážný pěší SAS',           floor: 'upper', pose: 'gunner',     x: +2.30, y: -4.20, facing: Math.PI / 2 },
    { role: 'velitel objektu (SV)',       floor: 'upper', pose: 'commander',  x: +4.10, y: -7.00, facing: Math.PI / 2 },
    { role: 'hlídka DK',                  floor: 'upper', pose: 'gunner',     x: +8.50, y: -11.50, facing: Math.PI / 2 },
    { role: 'velitel překladiště',        floor: 'upper', pose: 'commander',  x: +1.50, y: -12.50, facing: Math.PI },
    { role: 'posunovač kolejiště 600mm',  floor: 'upper', pose: 'loader',     x: -1.60, y: -12.80, facing: 0 },
    { role: 'voják v umývárně',           floor: 'lower', pose: 'washing',    x: -8.55, y: -4.60, facing: Math.PI / 2 },
    { role: 'voják na WC',                floor: 'lower', pose: 'sitting_wc', x: +8.55, y: -4.50, facing: Math.PI / 2 },
  ];
  const vchBunks = [
    { cx: -8.55, cy: -10.20, tiers: 3, len: 1.94, w: 0.80, stepZ: 0.56, facing: 0 },
    { cx: -8.55, cy: -12.80, tiers: 3, len: 1.94, w: 0.80, stepZ: 0.56, facing: 0 },
    { cx: 0.00,  cy: -5.00,  tiers: 3, len: 1.94, w: 0.80, stepZ: 0.56, facing: 0 },
    { cx: 0.00,  cy: -8.00,  tiers: 2, len: 1.94, w: 0.80, stepZ: 0.62, facing: 0 },
  ];
  for (let bi = 0; bi < vchBunks.length; bi++) {
    const bk = vchBunks[bi];
    for (let l = 0; l < bk.tiers; l++) {
      vchCrew.push({ role: `odpočívající voják (palanda #${bi + 1}-${l + 1})`, floor: 'lower', pose: 'resting', x: bk.cx, y: bk.cy, zOff: 0.14 + bk.stepZ * l, facing: bk.facing });
    }
  }

  return {
    id: 'to-tvrze-zvony',
    engine: 'to-tvrz',
    tvrzObject,
    name: 'TO — Vchodový objekt dělostřelecké tvrze (T-S 80a / K-S 22a Krok)',
    scaleDenom, mmPerM,
    opts: { mode, scaleDenom, tvrzObject, provedeni: 'IV', details, equipment, lego: !!rawOpts.lego },
    dimsM: {
      wEars: wBody, wBody, wInt: xInR - xInL, dTotal, dInt: yInF - yInR,
      tFront, tSide, tRear, hFloor, hInt, hRoof, hKorpus, hTotal, rRoof,
      doorOuterW: portalW, doorOuterH: portalH, portalSillZ,
    },
    dimsMm: {
      wEars: +(wBody * mmPerM).toFixed(1), wBody: +(wBody * mmPerM).toFixed(1), wInt: +((xInR - xInL) * mmPerM).toFixed(1),
      dTotal: +(dTotal * mmPerM).toFixed(1), dInt: +((yInF - yInR) * mmPerM).toFixed(1),
      tFront: +(tFront * mmPerM).toFixed(1), tSide: +(tSide * mmPerM).toFixed(1), tRear: +(tRear * mmPerM).toFixed(1),
      hFloor: +(hFloor * mmPerM).toFixed(1), hInt: +(hInt * mmPerM).toFixed(1), hRoof: +(hRoof * mmPerM).toFixed(1),
      hKorpus: +(hKorpus * mmPerM).toFixed(1), hTotal: +(hTotal * mmPerM).toFixed(1),
      doorOuterW: +(portalW * mmPerM).toFixed(1), doorOuterH: +(portalH * mmPerM).toFixed(1),
    },
    coords: { halfW, yPortal, yRear, xInL, xInR, yInF, yInR, portalX, portalW, portalH, portalSillZ, pedX, pedW, pedH, pedSillZ },
    interiorWalls, lowerWalls: lowerWallsVch, interiorRooms,
    crew: { count: vchCrew.length, positions: vchCrew },
    furnishings: {
      bunks: vchBunks,
      wc: [{ cx: +8.55, cy: -4.50, facing: Math.PI / 2 }],
      washrooms: [{ cx: -8.55, cy: -4.60, facing: Math.PI / 2, troughW: 0.90 }],
    },
    rawOuter, cornerRadii, outerRing, roomPolyCCW, embrasures, bells, pins,
    warnings: [], doorsRecommended: false, frontHeroCamera: true,
    variant: { id: 'Vchodovy-IV', angleDeg: 180 },
  };
}

function populateTvrzLowerAndCrew(spec, zLowerBot, bufs) {
  const { dimsM: { hFloor }, opts: { equipment } } = spec;
  const { eqM, eqW, eqCrew, lowEqM, lowEqW, lowEqCrew } = bufs;
  if (equipment.tables || equipment.crates || equipment.crew) {
    const f = spec.furnishings || {};
    for (const b of f.bunks || []) {
      addTOBunkBed(lowEqW, b.cx, b.cy, zLowerBot, b);
    }
    for (const w of f.wc || []) {
      addTOWCUnit(lowEqW, lowEqM, w.cx, w.cy, zLowerBot, w.facing);
    }
    for (const ws of f.washrooms || []) {
      addTOWashroomUnit(lowEqW, lowEqM, ws.cx, ws.cy, zLowerBot, ws.facing, ws.troughW || 0.90);
    }
  }
  if (equipment.crew) {
    for (const p of (spec.crew && spec.crew.positions) || []) {
      const isLow = p.floor === 'lower';
      const target = isLow ? lowEqCrew : eqCrew;
      const zBase = (isLow ? zLowerBot : hFloor) + (p.zOff || 0);
      addSoldier1938(target, p.x, p.y, p.facing, zBase, p.pose);
    }
  }
}

// ============================================================================
// BUILDER 1: Standalone / Concrete-Embedded Armored Bell AJ/N
// ============================================================================
function buildZvonModel(spec) {
  const { mmPerM, isEmbedded } = spec;
  const { hFloor, hTotal, rOuter, rInner, hExposed, wBody } = spec.dimsM;
  const { details, equipment } = spec.opts;
  const parts = {};

  const buildBase = (concreteMb, metalMb, isHollow) => {
    if (isEmbedded) {
      const half = wBody / 2;
      const rawSlab = ensureCCW([[-half, -half], [+half, -half], [+half, +half], [-half, +half]]);
      const slabRing = roundPolygonCorners(rawSlab, [0.35, 0.35, 0.35, 0.35], 3);
      addGenericBottomStamp(concreteMb, slabRing, `TO Zvon AJ/N`, mmPerM, {
        centerX: 0, centerY: 0, maxWidthM: 2.60, maxHeightM: 0.90,
      });
      if (isHollow) {
        const hole = [];
        for (let k = 0; k < 24; k++) { const a = (2 * Math.PI * k) / 24; hole.push([rInner * Math.cos(a), rInner * Math.sin(a)]); }
        const holeCW = ensureCW(hole);
        concreteMb.addHorizontalCap(ensureCCW(hole), [], 0.25, true);
        concreteMb.addHorizontalCap(slabRing, [holeCW], hFloor, true);
        for (let i = 0; i < slabRing.length; i++) concreteMb.addVerticalWall(slabRing[i], slabRing[(i + 1) % slabRing.length], 0, hFloor);
        for (let i = 0; i < holeCW.length; i++) concreteMb.addVerticalWall(holeCW[i], holeCW[(i + 1) % holeCW.length], 0.25, hFloor);
      } else {
        for (let i = 0; i < slabRing.length; i++) concreteMb.addVerticalWall(slabRing[i], slabRing[(i + 1) % slabRing.length], 0, hFloor - 0.14);
        addRoundedRoofLoft(concreteMb, rawSlab, [0.35, 0.35, 0.35, 0.35], hFloor - 0.14, hFloor, 0.14, 4, 3);
      }
    } else {
      // Standalone cast-steel bell lower buried skirt + mounting anchor flange!
      metalMb.addFrustum(0, 0, rOuter + 0.18, rOuter + 0.16, 0, 0.22, 32);
      if (isHollow) {
        // Thick hollow cylindrical steel skirt (outer rOuter, inner rInner)
        const outR = [], inR = [];
        for (let k = 0; k < 28; k++) {
          const a = (2 * Math.PI * k) / 28;
          outR.push([rOuter * Math.cos(a), rOuter * Math.sin(a)]);
          inR.push([rInner * Math.cos(a), rInner * Math.sin(a)]);
        }
        const outCCW = ensureCCW(outR), inCW = ensureCW(inR);
        metalMb.addHorizontalCap(outCCW, [], 0.20, false);
        metalMb.addHorizontalCap(ensureCCW(inR), [], 0.32, true);
        metalMb.addHorizontalCap(outCCW, [inCW], hFloor, true);
        for (let i = 0; i < outCCW.length; i++) metalMb.addVerticalWall(outCCW[i], outCCW[(i + 1) % outCCW.length], 0.20, hFloor);
        for (let i = 0; i < inCW.length; i++) metalMb.addVerticalWall(inCW[i], inCW[(i + 1) % inCW.length], 0.32, hFloor);
      } else {
        metalMb.addCylinder(0, 0, rOuter, 0.18, hFloor + 0.06, 32);
      }
    }
  };

  if (spec.opts.mode === 'exterior') {
    const concrete = new MeshBuilder(1e-5);
    const metal = new MeshBuilder(1e-5);
    buildBase(concrete, metal, false);
    addArmoredBellOrCupola(metal, isEmbedded ? concrete : null, 0, 0, hFloor, {
      isCupola: false, rOuter, hExposed, collarH: isEmbedded ? 0.24 : 0.0, noConcreteRamp: true, segs: 64,
    });
    const printable = mergeAll([concrete, metal]);
    parts.exterior = {
      label: 'Exteriér (1 díl)',
      mesh: printable, qa: printable.verifyManifold(),
      submeshes: [
        ...(concrete.faces.length ? [{ key: 'concrete', color: MATERIAL_COLORS.concrete, positionsMm: concrete.toPositionArray(mmPerM) }] : []),
        { key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: metal.toPositionArray(mmPerM) },
      ],
    };
  } else {
    const korpC = new MeshBuilder(1e-5);
    const korpM = new MeshBuilder(1e-5);
    buildBase(korpC, korpM, true);

    const eqM = new MeshBuilder(1e-5);
    const eqW = new MeshBuilder(1e-5);
    const eqCrew = new MeshBuilder(1e-5);
    if (equipment.tables) {
      // Internal steel observer grating platform & access ladder rungs inside bell shaft!
      eqM.addCylinder(0, 0, rInner - 0.04, hFloor - 0.58, hFloor - 0.50, 20);
      for (let r = 0; r < 5; r++) {
        eqM.addBox(-0.22, -rInner + 0.06, 0.40 + r * 0.24, +0.22, -rInner + 0.14, 0.45 + r * 0.24);
      }
    }
    if (equipment.crew) {
      addSoldier1938(eqCrew, 0.0, 0.12, Math.PI / 2, hFloor - 0.50, 'commander');
    }

    // Removable armored bell dome (strecha)
    const roofC = new MeshBuilder(1e-5);
    const roofM = new MeshBuilder(1e-5);
    addArmoredBellOrCupola(roofM, isEmbedded ? roofC : null, 0, 0, hFloor, {
      isCupola: false, rOuter, hExposed, collarH: isEmbedded ? 0.22 : 0.0, noConcreteRamp: true, segs: 64,
    });

    const korpusBare = mergeAll([korpC, korpM]);
    const equipOnly  = mergeAll([eqM, eqW, eqCrew]);
    const korpusFull = mergeAll([korpC, korpM, eqM, eqW, eqCrew]);
    const roofFull   = mergeAll([roofC, roofM]);

    parts.korpus = {
      label: isEmbedded ? 'Betonová šachta zvonu' : 'Spodní tělo zvonu',
      mesh: korpusBare, combinedMesh: korpusFull,
      qa: korpusBare.verifyManifold(), combinedQa: korpusFull.verifyManifold(),
      submeshes: [
        ...(korpC.faces.length ? [{ key: 'concrete', color: MATERIAL_COLORS.concrete, positionsMm: korpC.toPositionArray(mmPerM) }] : []),
        ...(korpM.faces.length ? [{ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: korpM.toPositionArray(mmPerM) }] : []),
      ],
    };
    const eqSubs = [];
    if (eqM.faces.length)    eqSubs.push({ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: eqM.toPositionArray(mmPerM) });
    if (eqCrew.faces.length) eqSubs.push({ key: 'crew', color: MATERIAL_COLORS.crew, positionsMm: eqCrew.toPositionArray(mmPerM) });
    if (eqSubs.length) parts.equipment = { label: 'Vnitřní plošina a pozorovatel', mesh: equipOnly, qa: equipOnly.verifyManifold(), submeshes: eqSubs };

    const roofSubs = [];
    if (roofC.faces.length) roofSubs.push({ key: 'concreteRoof', color: MATERIAL_COLORS.concreteRoof, positionsMm: roofC.toPositionArray(mmPerM) });
    roofSubs.push({ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: roofM.toPositionArray(mmPerM) });
    parts.strecha = { label: 'Pancéřový zvon AJ/N (oddělávací)', mesh: roofFull, qa: roofFull.verifyManifold(), submeshes: roofSubs };
  }

  return { spec, parts };
}

// ============================================================================
// SHARED 3-PART VERTICAL SPLIT SHELL HELPER FOR 2-STORY FORTRESS TO OBJECTS
//   1. lowC/lowM (parts.korpus)     = 1. Dolní patro (zBaseBot .. zSplit)
//   2. upC/upM   (parts.horniPatro) = 2. Horní patro vč. stropu dolního patra (zSplit .. hKorpus)
// ============================================================================
function buildTvrzLowerAndUpperShell(spec, outer, holeRoom, outerOps, roomOps, cfg) {
  const { mmPerM } = spec;
  const { details } = spec.opts;
  const { hFloor, hKorpus } = spec.dimsM;
  const { zBaseBot, zLowerBot, zSplit, opening, stampLabel, stampOpts } = cfg;
  const roomCCW = ensureCCW(spec.roomPolyCCW);
  const openCW = ensureCW([
    [opening.x0, opening.y0],
    [opening.x1, opening.y0],
    [opening.x1, opening.y1],
    [opening.x0, opening.y1],
  ]);
  const lowerRimLegoPts = spec.opts.lego ? computeLegoRimPoints(outer, [holeRoom], mmPerM) : [];

  // PART 1: 1. Dolní patro (flat base zBaseBot, open top at zSplit with pins/LEGO)
  const lowC = new MeshBuilder(1e-5);
  const lowM = new MeshBuilder(1e-5);
  addGenericBottomStamp(lowC, outer, stampLabel, mmPerM, { ...stampOpts, zBase: zBaseBot });
  addLegoFloorTop(lowC, roomCCW, [], zLowerBot, spec.opts.lego, mmPerM);
  for (let i = 0; i < outer.length; i++) lowC.addVerticalWall(outer[i], outer[(i + 1) % outer.length], zBaseBot, zSplit);
  for (let i = 0; i < holeRoom.length; i++) lowC.addVerticalWall(holeRoom[i], holeRoom[(i + 1) % holeRoom.length], zLowerBot, zSplit);
  if (lowerRimLegoPts.length > 0) {
    addLegoStudCap(lowC, outer, [holeRoom], zSplit, lowerRimLegoPts, mmPerM);
  } else {
    lowC.addHorizontalCap(outer, [holeRoom], zSplit, true);
    if (details.roofPins && spec.pins && spec.pins.list) {
      for (const pp of spec.pins.list) lowC.addFrustum(pp.x, pp.y, spec.pins.r, spec.pins.r * 0.84, zSplit - 0.02, zSplit + spec.pins.h, 12);
    }
  }

  // PART 2: 2. Horní patro vč. stropu dolního patra (100% flat base at zSplit with sockets + inter-floor opening!)
  const upC = new MeshBuilder(1e-5);
  const upM = new MeshBuilder(1e-5);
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

  for (let i = 0; i < outer.length; i++) addWallWithMultiOpenings(upC, outer[i], outer[(i + 1) % outer.length], zSplit, hKorpus, outerOps ? outerOps.get(i) : null);
  for (let k = 0; k < openCW.length; k++) upC.addVerticalWall(openCW[k], openCW[(k + 1) % openCW.length], zSplit, hFloor);
  addLegoFloorTop(upC, roomCCW, [openCW], hFloor, spec.opts.lego, mmPerM);
  for (let i = 0; i < holeRoom.length; i++) addWallWithMultiOpenings(upC, holeRoom[i], holeRoom[(i + 1) % holeRoom.length], hFloor, hKorpus, roomOps ? roomOps.get(i) : null);
  const rimLegoPts = addKorpusTopRimWithJoints(upC, outer, [holeRoom], hKorpus, spec.dimsM.hRoof, spec);

  return { lowC, lowM, upC, upM, rimLegoPts };
}

// ============================================================================
// BUILDER 2: Artillery Turret Block RO (odolnost IV)
// ============================================================================
function buildVezROModel(spec, csg = null) {
  const { mmPerM, isRaised, pins } = spec;
  const { hFloor, hKorpus, hTotal, rRoof } = spec.dimsM;
  const { wellY, rWell, bellPos } = spec.coords;
  const { details, equipment } = spec.opts;
  const outer = ensureCCW(spec.outerRing);
  const parts = {};

  if (spec.opts.mode === 'exterior') {
    const concrete = new MeshBuilder(1e-5);
    const metal = new MeshBuilder(1e-5);
    const zExtBot = details.includeLowerFloor ? (hFloor - 0.55 - 2.60 - 0.55) : 0; // -2.30 m when including subterranean floor
    const zWallTop = hTotal - rRoof;

    addGenericBottomStamp(concrete, outer, `TO Vez RO IV`, mmPerM, {
      centerX: 0, centerY: wellY, maxWidthM: 6.5, maxHeightM: 2.2, zBase: zExtBot,
    });
    for (let i = 0; i < outer.length; i++) concrete.addVerticalWall(outer[i], outer[(i + 1) % outer.length], zExtBot, zWallTop);
    const clearM = 0.25 / Math.max(1, mmPerM);
    const clearArmorM = 0.20 / Math.max(1, mmPerM); // exact 0.20 mm radial clearance for all 3 removable armor elements (bug #13)
    const removableArmor = Boolean(details.removableArmor);
    const roObs = [{ x: 0, y: wellY, r: 4.12 }];
    const bellObj = { x: bellPos.x, y: bellPos.y, isCupola: false, rOuter: 1.06, rInner: 0.68, hExposed: 1.02 };
    const rpBell = computeBellRampParams(bellObj, spec.rawOuter, rRoof, { clearM, obstacles: roObs, cornerRadii: spec.cornerRadii });
    const { grassCuts: bellGrassCuts, csgCuts: bellCsgCuts, earDiscs: bellEarDiscs } = buildBellRoofCutouts([bellObj], spec.rawOuter, rRoof, mmPerM, roObs, { lego: Boolean(spec.opts.lego) });
    const grassCuts = [
      { x: 0, y: wellY, r: 4.12 + clearM },
      ...bellGrassCuts,
      ...(details.periscopes ? [{ x: -4.80, y: -12.20, r: 0.38 + clearM }] : []),
    ];
    const studCuts = [
      { x: 0, y: wellY, r: 4.12 + clearM },
      ...bellCsgCuts,
      ...(details.periscopes ? [{ x: -4.80, y: -12.20, r: 0.38 + clearM }] : []),
    ];
    const roofLegoOpts = spec.opts.lego
      ? { lego: true, mmPerM, studPts: computeRoofLegoStuds(spec.rawOuter, spec.cornerRadii, rRoof, 0.16, 2, mmPerM, studCuts) }
      : null;
    const vh = (spec.opts.lego && details.grassMound) ? Math.max(0.42, (LEGO_PLATE_MIN_H + 1.0) / mmPerM) : 0.42;

    let extTopHolesCW = [];
    const pancirAsm = removableArmor ? new MeshBuilder(1e-5) : null;
    const pancirPlate = removableArmor ? new MeshBuilder(1e-5) : null;
    if (removableArmor) {
      const mkHoleCW = (hx, hy, hr, n = 24) => {
        const pts = [];
        for (let k = 0; k < n; k++) { const a = (2 * Math.PI * k) / n; pts.push([hx + hr * Math.cos(a), hy + hr * Math.sin(a)]); }
        return ensureCW(pts);
      };
      const mkHoleCCW = (hx, hy, hr, n = 24) => ensureCCW(mkHoleCW(hx, hy, hr, n).slice().reverse());
      // 1. RO turret top-entry bore (exterior 1-piece block)
      const rBore = RO_TURRET_R + clearArmorM;
      const zTurLedge = hTotal - 0.55;
      const tHoleCW = mkHoleCW(0, wellY, rBore, 36);
      extTopHolesCW.push(tHoleCW);
      for (let k = 0; k < 36; k++) concrete.addVerticalWall(tHoleCW[k], tHoleCW[(k + 1) % 36], zTurLedge, hTotal);
      concrete.addHorizontalCap(mkHoleCCW(0, wellY, rBore, 36), [], zTurLedge, true);
      addROFixedCollar(metal, concrete, 0, wellY, hTotal, rBore);
      const tZBot = zTurLedge + 0.015;
      const tZCylTop = hTotal + 0.72 + (isRaised ? 1.05 : 0.00);
      addROTurretBody(pancirAsm, 0, wellY, tZBot, tZCylTop, 0, { withBayonetLugs: false });
      addROTurretBody(pancirPlate, 0, 0, 0, tZCylTop - tZBot, 0, { withBayonetLugs: false });

      // 2. Zlk observation bell socket
      const rBellSock = 1.06 + clearArmorM;
      const zBellLedge = hTotal - 0.55;
      const bHoleCW = mkHoleCW(bellPos.x, bellPos.y, rBellSock, 24);
      extTopHolesCW.push(bHoleCW);
      for (let k = 0; k < 24; k++) concrete.addVerticalWall(bHoleCW[k], bHoleCW[(k + 1) % 24], zBellLedge, hTotal);
      concrete.addHorizontalCap(mkHoleCCW(bellPos.x, bellPos.y, rBellSock, 24), [], zBellLedge, true);
      addBellConcreteTopology(concrete, bellPos.x, bellPos.y, hTotal, { ...rpBell, socketHoleR: rBellSock, grassPoly: spec.rawOuter, grassInset: 0.16, grassRise: 0.26 });
      addArmoredBellOrCupola(pancirAsm, null, bellPos.x, bellPos.y, hTotal, { ...rpBell, buriedSkirtZ: zBellLedge + 0.015 });
      addArmoredBellOrCupola(pancirPlate, null, 3.95, 0, hTotal - (zBellLedge + 0.015), { ...rpBell, buriedSkirtZ: 0 });

      // 3. Small armored vent hood socket (when periscopes enabled)
      if (details.periscopes) {
        const rVentSock = 0.22 + clearArmorM;
        const zVentLedge = hTotal - 0.45;
        const vHoleCW = mkHoleCW(-4.80, -12.20, rVentSock, 18);
        extTopHolesCW.push(vHoleCW);
        for (let k = 0; k < 18; k++) concrete.addVerticalWall(vHoleCW[k], vHoleCW[(k + 1) % 18], zVentLedge, hTotal);
        concrete.addHorizontalCap(mkHoleCCW(-4.80, -12.20, rVentSock, 18), [], zVentLedge, true);
        addROVentHood(pancirAsm, -4.80, -12.20, hTotal, vh, zVentLedge + 0.015);
        addROVentHood(pancirPlate, 5.75, 0, hTotal - (zVentLedge + 0.015), vh, 0);
      }
      addRoundedRoofLoft(concrete, spec.rawOuter, spec.cornerRadii, zWallTop, hTotal, rRoof, 6, 2, roofLegoOpts, extTopHolesCW);
    } else {
      addRoundedRoofLoft(concrete, spec.rawOuter, spec.cornerRadii, zWallTop, hTotal, rRoof, 6, 2, roofLegoOpts);
      addArtilleryTurretRO(metal, concrete, 0, wellY, hTotal, isRaised);
      addArmoredBellOrCupola(metal, concrete, bellPos.x, bellPos.y, hTotal, rpBell);
      if (details.periscopes) addROVentHood(metal, -4.80, -12.20, hTotal, vh, null);
    }

    const printable = mergeAll([concrete, metal]);
    parts.exterior = {
      label: 'Exteriér (1 díl)',
      mesh: printable, qa: printable.verifyManifold(),
      submeshes: [
        { key: 'concrete', color: MATERIAL_COLORS.concrete, positionsMm: concrete.toPositionArray(mmPerM) },
        { key: 'metal',    color: MATERIAL_COLORS.metal,    positionsMm: metal.toPositionArray(mmPerM) },
      ],
    };
    if (pancirPlate && pancirPlate.faces.length) {
      parts.pancir = {
        label: 'Pancéřové prvky (věž RO + zvon Zlk + hlavice, na Z=0)',
        mesh: pancirPlate, assembledMesh: pancirAsm,
        qa: pancirPlate.verifyManifold(), assembledQa: pancirAsm.verifyManifold(),
        attachedToRoof: true,
        submeshes: [{ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: pancirAsm.toPositionArray(mmPerM) }],
      };
    }
    if (details.grassMound) {
      const grass = new MeshBuilder(1e-5);
      addRoofGrassCap(grass, spec.rawOuter, spec.cornerRadii, hTotal, rRoof, 0.16, 0.26, 2, grassCuts, roofLegoOpts, { earDiscs: bellEarDiscs });
      if (csg && studCuts.length && !spec.opts.lego) {
        carveVerticalCutoutsCsg(csg, grass, studCuts, mmPerM, 24);
      }
      parts.grass = { label: 'Trávník na stropnici', mesh: grass, qa: grass.verifyManifold(), submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: grass.toPositionArray(mmPerM) }] };
    }
  } else {
    // TRUE 3-PART VERTICAL SPLIT: 1. Dolní patro (strojovna věže + Vý) · 2. Horní patro (šachta RO + SAS) · 3. Stropnice!
    const holeRoom = ensureCW(spec.roomPolyCCW);
    const tSlabLow = 0.55, hLower = 2.60, tBase = 0.55;
    const zSplit = hFloor - tSlabLow;       // 0.85 m
    const zLowerBot = zSplit - hLower;      // -1.75 m
    const zBaseBot = zLowerBot - tBase;     // -2.30 m
    const opening = { x0: -4.20, y0: -12.10, x1: -2.10, y1: -10.50 };
    const { lowC, lowM, upC, upM, rimLegoPts } = buildTvrzLowerAndUpperShell(spec, outer, holeRoom, null, null, {
      zBaseBot, zLowerBot, zSplit, opening,
      stampLabel: `TO Vez RO IV`,
      stampOpts: { centerX: 0, centerY: wellY, maxWidthM: 6.5, maxHeightM: 2.2 },
    });

    // Lower floor interior: coaxial 1,00 m blast wall + lower Vý shaft + lower hydraulic counterweight column under RO!
    for (const w of (spec.interiorWalls || []).filter(w => w.kind === 'load')) addInteriorWallWithDoors(lowC, lowM, w, zLowerBot, zSplit, mmPerM);
    if (spec.vyShaft) {
      const v = spec.vyShaft;
      addFortressShaftVy(lowC, lowM, v.cx, v.cy, v.wX, v.dY, zLowerBot, zSplit, { doorSide: v.doorSide, dualLift: v.dualLift, mmPerM });
    }
    lowM.addCylinder(0, wellY, 1.45, zLowerBot - 0.01, zSplit - 0.06, 20);

    // Upper floor interior: 1,00 m blast wall + Vý shaft + SAS + Zlk chamber!
    for (const w of spec.interiorWalls || []) addInteriorWallWithDoors(upC, upM, w, hFloor, hKorpus, mmPerM);
    if (spec.vyShaft) {
      const v = spec.vyShaft;
      addFortressShaftVy(upC, upM, v.cx, v.cy, v.wX, v.dY, hFloor, hKorpus, { doorSide: v.doorSide, dualLift: v.dualLift, mmPerM });
    }

    const eqM = new MeshBuilder(1e-5);
    const eqW = new MeshBuilder(1e-5);
    const eqCrew = new MeshBuilder(1e-5);
    const lowEqM = new MeshBuilder(1e-5);
    const lowEqW = new MeshBuilder(1e-5);
    const lowEqCrew = new MeshBuilder(1e-5);
    if (equipment.tables) {
      // Central rotating turret hydraulic lift column + counterweight & twin 10cm breech carriage!
      eqM.addCylinder(0, wellY, 1.45, hFloor - 0.02, hFloor + 1.85, 20);
      eqM.addCylinder(0, wellY, 2.25, hFloor + 1.75, hFloor + 2.05, 24);
      for (const sx of [-0.42, +0.42]) {
        eqM.addBox(sx - 0.18, wellY - 0.90, hFloor + 2.02, sx + 0.18, wellY + 1.25, hFloor + 2.42);
      }
    }
    if (equipment.crates) {
      // Ring of ready-use 10cm artillery shell racks around turret well
      for (let k = 0; k < 6; k++) {
        const a = (2 * Math.PI * k) / 6 + 0.3;
        eqW.addRotatedBox(Math.cos(a) * 3.35, wellY + Math.sin(a) * 3.35, 0.72, 1.25, a, hFloor - 0.01, hFloor + 0.95);
      }
    }
    populateTvrzLowerAndCrew(spec, zLowerBot, { eqM, eqW, eqCrew, lowEqM, lowEqW, lowEqCrew });

    const clearM = 0.25 / Math.max(1, mmPerM);
    const clearArmorM = 0.20 / Math.max(1, mmPerM); // exact 0.20 mm radial clearance for all 3 removable armor elements (bug #13)
    const roObs = [{ x: 0, y: wellY, r: 4.12 }];
    const bellObj = { x: bellPos.x, y: bellPos.y, isCupola: false, rOuter: 1.06, rInner: 0.68, hExposed: 1.02 };
    const rpBell = computeBellRampParams(bellObj, spec.rawOuter, rRoof, { clearM, obstacles: roObs, cornerRadii: spec.cornerRadii });
    const { grassCuts: bellGrassCuts, csgCuts: bellCsgCuts, earDiscs: bellEarDiscs } = buildBellRoofCutouts([bellObj], spec.rawOuter, rRoof, mmPerM, roObs, { lego: Boolean(spec.opts.lego) });
    const grassCuts = [
      { x: 0, y: wellY, r: 4.12 + clearM },
      ...bellGrassCuts,
      ...(details.periscopes ? [{ x: -4.80, y: -12.20, r: 0.38 + clearM }] : []),
    ];
    const studCuts = [
      { x: 0, y: wellY, r: 4.12 + clearM },
      ...bellCsgCuts,
      ...(details.periscopes ? [{ x: -4.80, y: -12.20, r: 0.38 + clearM }] : []),
    ];
    const roofLegoOpts = spec.opts.lego
      ? { lego: true, mmPerM, studPts: computeRoofLegoStuds(spec.rawOuter, spec.cornerRadii, rRoof, 0.16, 2, mmPerM, studCuts) }
      : null;
    const removableArmor = Boolean(details.removableArmor);
    const roofC = new MeshBuilder(1e-5);
    const roofM = new MeshBuilder(1e-5);
    const pancirAsm = removableArmor ? new MeshBuilder(1e-5) : null;
    const pancirPlate = removableArmor ? new MeshBuilder(1e-5) : null;
    const zFillet = hTotal - rRoof;
    const vh = (spec.opts.lego && details.grassMound) ? Math.max(0.42, (LEGO_PLATE_MIN_H + 1.0) / mmPerM) : 0.42;

    for (let i = 0; i < outer.length; i++) roofC.addVerticalWall(outer[i], outer[(i + 1) % outer.length], hKorpus, zFillet);
    const { bottomHolesCW, topHolesCW, zLedge } = buildRoofBellShafts(roofC, spec.bells, hKorpus, hTotal, mmPerM, removableArmor, { clearMm: 0.20 });

    if (removableArmor) {
      // 1. RO turret bottom-inserted 2-position bayonet slot inside roof slab (cannot be pulled out upward!)
      const rBore = RO_TURRET_R + clearArmorM;
      const rChan = RO_LUG_R + clearArmorM;
      const roBore = buildROBayonetBore(roofC, 0, wellY, hKorpus, hTotal, rBore, rChan);
      bottomHolesCW.push(roBore.bottomHoleCW);
      topHolesCW.push(roBore.topHoleCW);
      addROFixedCollar(roofM, roofC, 0, wellY, hTotal, rBore);

      // Seat movable RO turret lugs on Shelf B (vysunuta, yaw=0 -> barrels +Y) or Shelf C (zasunuta, yaw=-80° -> shielded!)
      const lugClearZ = Math.min(0.025, 0.15 / Math.max(1, mmPerM));
      const tZBot = (isRaised ? RO_SHELF_HIGH_Z : RO_SHELF_LOW_Z) + lugClearZ;
      const tYaw  = isRaised ? 0 : ((-80 * Math.PI) / 180);
      const tHToCylTop = RO_SKIRT_H_INT + 0.34; // puts dome top at hTotal+1.77+0.78 when raised, +0.72+0.78 when lowered!
      addROTurretBody(pancirAsm, 0, wellY, tZBot, tZBot + tHToCylTop, tYaw, { withBayonetLugs: true });
      addROTurretBody(pancirPlate, 0, 0, 0, tHToCylTop, 0, { withBayonetLugs: true });

      // 2. Zlk observation bell (exact 0.20 mm clearance)
      addBellConcreteTopology(roofC, bellPos.x, bellPos.y, hTotal, { ...rpBell, socketHoleR: 1.06 + clearArmorM, grassPoly: spec.rawOuter, grassInset: 0.16, grassRise: 0.26 });
      addArmoredBellOrCupola(pancirAsm, null, bellPos.x, bellPos.y, hTotal, { ...rpBell, buriedSkirtZ: zLedge + 0.015 });
      addArmoredBellOrCupola(pancirPlate, null, 4.35, 0, hTotal - (zLedge + 0.015), { ...rpBell, buriedSkirtZ: 0 });

      // 3. Small armored vent hood (exact 0.20 mm clearance stepped socket)
      if (details.periscopes) {
        const vx = -4.80, vy = -12.20;
        const rVIn = 0.14, rVSock = 0.22 + clearArmorM;
        const zVLedge = hTotal - 0.45;
        const mkRing = (r, n = 18) => Array.from({ length: n }, (_, k) => { const a = (2 * Math.PI * k) / n; return [vx + r * Math.cos(a), vy + r * Math.sin(a)]; });
        const vBotCCW = ensureCCW(mkRing(rVIn)), vBotCW = ensureCW(vBotCCW);
        const vTopCCW = ensureCCW(mkRing(rVSock)), vTopCW = ensureCW(vTopCCW);
        bottomHolesCW.push(vBotCW);
        topHolesCW.push(vTopCW);
        for (let k = 0; k < 18; k++) roofC.addVerticalWall(vBotCW[k], vBotCW[(k + 1) % 18], hKorpus, zVLedge);
        roofC.addHorizontalCap(vTopCCW, [vBotCW], zVLedge, true);
        for (let k = 0; k < 18; k++) roofC.addVerticalWall(vTopCW[k], vTopCW[(k + 1) % 18], zVLedge, hTotal);
        addROVentHood(pancirAsm, vx, vy, hTotal, vh, zVLedge + 0.015);
        addROVentHood(pancirPlate, 6.20, 0, hTotal - (zVLedge + 0.015), vh, 0);
      }

      addRoundedRoofLoft(roofC, spec.rawOuter, spec.cornerRadii, zFillet, hTotal, rRoof, 6, 2, roofLegoOpts, topHolesCW);
      addRoofBottomWithJoints(roofC, outer, hKorpus, spec.dimsM.hRoof, spec, rimLegoPts, spec.pins, bottomHolesCW);
    } else {
      addRoundedRoofLoft(roofC, spec.rawOuter, spec.cornerRadii, zFillet, hTotal, rRoof, 6, 2, roofLegoOpts, topHolesCW);
      addRoofBottomWithJoints(roofC, outer, hKorpus, spec.dimsM.hRoof, spec, rimLegoPts, spec.pins, bottomHolesCW);
      addArtilleryTurretRO(roofM, roofC, 0, wellY, hTotal, isRaised);
      addArmoredBellOrCupola(roofM, roofC, bellPos.x, bellPos.y, hTotal, rpBell);
      if (details.periscopes) addROVentHood(roofM, -4.80, -12.20, hTotal, vh, null);
    }

    let roofGrass = null;
    if (details.grassMound) {
      roofGrass = new MeshBuilder(1e-5);
      addRoofGrassCap(roofGrass, spec.rawOuter, spec.cornerRadii, hTotal, rRoof, 0.16, 0.26, 2, grassCuts, roofLegoOpts, { earDiscs: bellEarDiscs });
      if (csg && studCuts.length && !spec.opts.lego) {
        carveVerticalCutoutsCsg(csg, roofGrass, studCuts, mmPerM, 24);
      }
    }

    const lowBare  = mergeAll([lowC, lowM]);
    const lowFull  = mergeAll([lowC, lowM, lowEqM, lowEqW, lowEqCrew]);
    const upBare   = mergeAll([upC, upM]);
    const allEqW   = mergeAll([eqW, lowEqW]);
    const allEqM   = mergeAll([eqM, lowEqM]);
    const allEqC   = mergeAll([eqCrew, lowEqCrew]);
    const equipOnly = mergeAll([allEqM, allEqW, allEqC]);
    const upFull   = mergeAll([upC, upM, eqM, eqW, eqCrew]);
    const roofFull = mergeAll([roofC, roofM]);

    parts.korpus = {
      label: '1. Dolní patro (strojovna věže RO + šachta Vý + ubikace)',
      mesh: lowBare, combinedMesh: lowFull,
      qa: lowBare.verifyManifold(), combinedQa: lowFull.verifyManifold(),
      submeshes: [
        { key: 'concrete', color: MATERIAL_COLORS.concrete, positionsMm: lowC.toPositionArray(mmPerM) },
        ...(lowM.faces.length ? [{ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: lowM.toPositionArray(mmPerM) }] : []),
      ],
    };
    parts.horniPatro = {
      label: '2. Horní bojové patro (šachta věže RO + SAS + strop dolního patra)',
      mesh: upBare, combinedMesh: upFull,
      qa: upBare.verifyManifold(), combinedQa: upFull.verifyManifold(),
      submeshes: [
        { key: 'concrete', color: MATERIAL_COLORS.concrete, positionsMm: upC.toPositionArray(mmPerM) },
        ...(upM.faces.length ? [{ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: upM.toPositionArray(mmPerM) }] : []),
      ],
    };
    const eqSubs = [];
    if (allEqW.faces.length) eqSubs.push({ key: 'woodFurniture', color: MATERIAL_COLORS.woodFurniture, positionsMm: allEqW.toPositionArray(mmPerM) });
    if (allEqM.faces.length) eqSubs.push({ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: allEqM.toPositionArray(mmPerM) });
    if (allEqC.faces.length) eqSubs.push({ key: 'crew', color: MATERIAL_COLORS.crew, positionsMm: allEqC.toPositionArray(mmPerM) });
    if (eqSubs.length) parts.equipment = { label: 'Mechanismus věže RO, vybavení a osádka', mesh: equipOnly, qa: equipOnly.verifyManifold(), submeshes: eqSubs };

    const roofSubs = [
      { key: 'concreteRoof', color: MATERIAL_COLORS.concreteRoof, positionsMm: roofC.toPositionArray(mmPerM) },
      { key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: roofM.toPositionArray(mmPerM) },
    ];
    if (roofGrass) roofSubs.push({ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: roofGrass.toPositionArray(mmPerM) });
    parts.strecha = { label: '3. Stropnice s věží RO (oddělávací)', mesh: roofFull, qa: roofFull.verifyManifold(), submeshes: roofSubs };
    if (pancirPlate && pancirPlate.faces.length) {
      parts.pancir = {
        label: 'Pancéřové prvky — věž RO (bajonet zespodu) + zvon Zlk + hlavice',
        mesh: pancirPlate, assembledMesh: pancirAsm,
        qa: pancirPlate.verifyManifold(), assembledQa: pancirAsm.verifyManifold(),
        attachedToRoof: true,
        submeshes: [{ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: pancirAsm.toPositionArray(mmPerM) }],
      };
    }
    if (roofGrass) parts.grass = { label: 'Trávník na stropnici', mesh: roofGrass, qa: roofGrass.verifyManifold(), attachedToRoof: true, submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: roofGrass.toPositionArray(mmPerM) }] };
  }

  return { spec, parts };
}

// ============================================================================
// BUILDER 3: Fortress Artillery Casemate (3× 10cm Howitzers, odolnost IV)
// ============================================================================
function buildDelSrubModel(spec, csg = null) {
  const { mmPerM, embrasures, bells, pins } = spec;
  const { hFloor, hKorpus, hTotal, rRoof, overhangD, ditchD } = spec.dimsM;
  const { xLeft, xRight, yFire, yInF, yInR, bayXs } = spec.coords;
  const { details, equipment } = spec.opts;
  const outer = ensureCCW(spec.outerRing);
  const parts = {};

  const addContinuousDiamondDitch = (concreteMb, zDitchBot = 0, zRimOverride = null) => {
    // Souvislý diamantový příkop přímo pod všemi 3 pilovitými střílnami 1.D–3.D (dle T-S 77)
    const x0 = -4.20, x1 = +14.60;
    const y0 = -1.70, y1 = yFire + ditchD;
    const lipT = 0.44, hLip = zRimOverride != null ? zRimOverride : (hFloor - 0.16);
    concreteMb.addBox(x0, y0, zDitchBot, x1, y1, zDitchBot + 0.36);
    concreteMb.addBox(x0 + 0.01, y1 - lipT, zDitchBot + 0.32, x1 - 0.01, y1 - 0.005, hLip);
    concreteMb.addBox(x0 + 0.005, y0 + 0.01, zDitchBot + 0.32, x0 + lipT, y1 - 0.012, hLip - 0.006);
    concreteMb.addBox(x1 - lipT, y0 + 0.01, zDitchBot + 0.32, x1 - 0.005, y1 - 0.012, hLip - 0.006);
  };

  const addRoofOverhangAndBells = (concreteMb, metalMb, pancirMb = null, zLedge = null, zDeck = hTotal) => {
    // Souvislý mohutný železobetonový krakorec kryjící všechny 3 pilovité střílny shora
    addFrontKrakorecY(concreteMb, -18.80, +18.80, yFire - 1.55, +1, hKorpus, hTotal, overhangD + 1.55);
    const clearSock = 0.28 / Math.max(1, mmPerM);
    for (const b of bells) {
      const rp = computeBellRampParams(b, spec.rawOuter, rRoof);
      if (pancirMb && zLedge != null) {
        addBellConcreteTopology(concreteMb, b.x, b.y, hTotal, { ...rp, zDeck, socketHoleR: (b.rOuter || 1.08) + clearSock, grassPoly: spec.rawOuter, grassInset: 0.16, grassRise: 0.26 });
        addArmoredBellOrCupola(pancirMb, null, b.x, b.y, hTotal, { ...rp, buriedSkirtZ: zLedge + 0.015 });
      } else {
        addArmoredBellOrCupola(metalMb, concreteMb, b.x, b.y, hTotal, { ...rp, zDeck });
      }
    }
    if (details.periscopes) {
      const vh = (spec.opts.lego && details.grassMound) ? Math.max(0.40, (LEGO_PLATE_MIN_H + 1.0) / mmPerM) : 0.40;
      for (const vx of [-4.0, +4.0]) {
        metalMb.addCylinder(vx, -10.50, 0.20, hTotal - 0.10, hTotal + vh, 12);
        metalMb.addFrustum(vx, -10.50, 0.35, 0.12, hTotal + vh - 0.04, hTotal + vh + 0.14, 12);
      }
    }
  };
  const delCuts = () => {
    const clearM = 0.25 / Math.max(1, mmPerM);
    const { grassCuts, csgCuts, earDiscs: bellEarDiscs } = buildBellRoofCutouts(bells, spec.rawOuter, rRoof, mmPerM, [], { lego: Boolean(spec.opts.lego) });
    if (details.periscopes) {
      for (const vx of [-4.0, +4.0]) {
        const vc = { x: vx, y: -10.50, r: 0.37 + clearM };
        grassCuts.push(vc); csgCuts.push(vc);
      }
    }
    return { grassCuts, csgCuts, earDiscs: bellEarDiscs };
  };

  if (spec.opts.mode === 'exterior') {
    const concrete = new MeshBuilder(1e-5);
    const metal = new MeshBuilder(1e-5);
    const zWallTop = hTotal - rRoof;
    const ops = new Map();
    const pushOp = (seg, op) => { if (!seg) return; if (!ops.has(seg.idx)) ops.set(seg.idx, []); ops.get(seg.idx).push(op); };

    const useSepEmbr = Boolean(details.separateEmbrasures) && isSeparateEmbrasuresScaleAllowed(spec.scaleDenom);
    const embrCol = useSepEmbr ? new EmbrasurePlateCollector(mmPerM) : null;
    for (let ei = 0; ei < embrasures.length; ei++) {
      const em = embrasures[ei];
      const seg = findSegmentContaining(outer, em.outXY[0], em.outXY[1], 0.12);
      if (!seg) continue;
      const du = (em.concreteOuterW / 2) / seg.len;
      const op = { u0: seg.u - du, u1: seg.u + du, z0: em.z - em.concreteOuterH / 2, z1: em.z + em.concreteOuterH / 2 };
      pushOp(seg, op);
      const r0 = openingRingOnSegment(seg.a, seg.b, op.u0, op.u1, op.z0, op.z1);
      const dx = seg.b[0] - seg.a[0], dy = seg.b[1] - seg.a[1];
      const dirU = [dx / seg.len, dy / seg.len], normalIn = [-dy / seg.len, dx / seg.len];
      const cXY = [seg.a[0] + seg.u * dx, seg.a[1] + seg.u * dy];
      const steps = details.embrasureSteps ? em.steps : [em.steps[0], em.steps[em.steps.length - 1]];
      if (embrCol) {
        embrCol.addEmbrasure(concrete, {
          rOut: r0, rInner: null, centerXY: cXY, dirU, normalIn, zMid: em.z,
          wallT: em.wallT, steps, closedBack: true,
          segMarginM: Math.min(op.u0, 1 - op.u1) * seg.len, label: `Y${ei + 1}`,
        });
      } else {
        const r1 = centeredRectRing(cXY, dirU, normalIn, em.wallT * 0.86, em.concreteOuterW - 0.02, em.z, em.concreteOuterH - 0.02);
        concrete.addSteppedTunnel([r0, r1], true);
        addSteppedEmbrasureInsert(metal, cXY, dirU, normalIn, em.z, em.wallT, steps, em.concreteOuterW - 0.01, em.concreteOuterH - 0.01, true);
      }
    }

    const zExtBot = details.includeLowerFloor ? (hFloor - 0.55 - 2.70 - 0.55) : 0; // -2.15 m when including subterranean floor
    addGenericBottomStamp(concrete, outer, `TO Del. srub IV`, mmPerM, {
      centerX: 0, centerY: -6.60, maxWidthM: 12.0, maxHeightM: 2.5, zBase: zExtBot,
    });
    const { grassCuts, csgCuts, earDiscs: bellEarDiscs } = delCuts();
    const roofLegoOpts = spec.opts.lego
      ? { lego: true, mmPerM, studPts: computeRoofLegoStuds(spec.rawOuter, spec.cornerRadii, rRoof, 0.16, 2, mmPerM, csgCuts) }
      : null;
    for (let i = 0; i < outer.length; i++) addWallWithMultiOpenings(concrete, outer[i], outer[(i + 1) % outer.length], zExtBot, zWallTop, ops.get(i));
    addRoundedRoofLoft(concrete, spec.rawOuter, spec.cornerRadii, zWallTop, hTotal, rRoof, 6, 2, roofLegoOpts);
    addContinuousDiamondDitch(concrete, zExtBot);
    addRoofOverhangAndBells(concrete, metal);

    const printable = mergeAll([concrete, metal]);
    parts.exterior = {
      label: 'Exteriér (1 díl)',
      mesh: printable, qa: printable.verifyManifold(),
      submeshes: [
        { key: 'concrete', color: MATERIAL_COLORS.concrete, positionsMm: concrete.toPositionArray(mmPerM) },
        { key: 'metal',    color: MATERIAL_COLORS.metal,    positionsMm: metal.toPositionArray(mmPerM) },
      ],
    };
    if (details.grassMound) {
      const grass = new MeshBuilder(1e-5);
      addRoofGrassCap(grass, spec.rawOuter, spec.cornerRadii, hTotal, rRoof, 0.16, 0.26, 2, grassCuts, roofLegoOpts, { earDiscs: bellEarDiscs });
      if (csg && csgCuts.length && !spec.opts.lego) {
        carveVerticalCutoutsCsg(csg, grass, csgCuts, mmPerM, 24);
      }
      parts.grass = { label: 'Trávník na stropnici', mesh: grass, qa: grass.verifyManifold(), submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: grass.toPositionArray(mmPerM) }] };
    }
    if (embrCol) { const ep = embrCol.buildPart(); if (ep) parts.embrasures = ep; }
  } else {
    // TRUE 3-PART VERTICAL SPLIT: 1. Dolní patro (muniční sklady M100 + Vý-IV + příkop) · 2. Horní patro (3× Y) · 3. Stropnice!
    const holeRoom = ensureCW(spec.roomPolyCCW);
    const outerOps = new Map(), roomOps = new Map();
    const pushOp = (m, seg, op) => { if (!seg) return; if (!m.has(seg.idx)) m.set(seg.idx, []); m.get(seg.idx).push(op); };
    const embrTunnels = [];

    for (const em of embrasures) {
      const sOut = findSegmentContaining(outer, em.outXY[0], em.outXY[1], 0.12);
      const sIn  = findSegmentContaining(holeRoom, em.inXY[0], em.inXY[1], 0.12);
      if (!sOut || !sIn) continue;
      const opOut = { u0: sOut.u - (em.concreteOuterW / 2) / sOut.len, u1: sOut.u + (em.concreteOuterW / 2) / sOut.len, z0: em.z - em.concreteOuterH / 2, z1: em.z + em.concreteOuterH / 2 };
      const opIn  = { u0: sIn.u - (em.innerW / 2) / sIn.len, u1: sIn.u + (em.innerW / 2) / sIn.len, z0: em.z - em.innerH / 2, z1: em.z + em.innerH / 2 };
      pushOp(outerOps, sOut, opOut);
      pushOp(roomOps,  sIn,  opIn);
      embrTunnels.push({ em, sOut, sIn, opOut, opIn });
    }

    const tSlabLow = 0.55, hLower = 2.70, tBase = 0.55;
    const zSplit = hFloor - tSlabLow;       // 1.10 m
    const zLowerBot = zSplit - hLower;      // -1.60 m
    const zBaseBot = zLowerBot - tBase;     // -2.15 m
    const opening = { x0: -16.75, y0: -10.45, x1: -12.85, y1: -6.75 };
    const { lowC, lowM, upC, upM, rimLegoPts } = buildTvrzLowerAndUpperShell(spec, outer, holeRoom, outerOps, roomOps, {
      zBaseBot, zLowerBot, zSplit, opening,
      stampLabel: `TO Del. srub IV`,
      stampOpts: { centerX: 0, centerY: -6.60, maxWidthM: 12.0, maxHeightM: 2.5 },
    });

    const useSepEmbr = Boolean(details.separateEmbrasures) && isSeparateEmbrasuresScaleAllowed(spec.scaleDenom);
    const embrCol = useSepEmbr ? new EmbrasurePlateCollector(mmPerM) : null;
    for (let ei = 0; ei < embrTunnels.length; ei++) {
      const { em, sOut, sIn, opOut, opIn } = embrTunnels[ei];
      const rOut = openingRingOnSegment(sOut.a, sOut.b, opOut.u0, opOut.u1, opOut.z0, opOut.z1);
      const rInRaw = openingRingOnSegment(sIn.a, sIn.b, opIn.u0, opIn.u1, opIn.z0, opIn.z1);
      const rIn = [rInRaw[1], rInRaw[0], rInRaw[3], rInRaw[2]];
      const dx = sOut.b[0] - sOut.a[0], dy = sOut.b[1] - sOut.a[1];
      const dirU = [dx / sOut.len, dy / sOut.len], normalIn = [-dy / sOut.len, dx / sOut.len];
      const cXY = [sOut.a[0] + sOut.u * dx, sOut.a[1] + sOut.u * dy];
      const steps = details.embrasureSteps ? em.steps : [em.steps[0], em.steps[em.steps.length - 1]];
      if (embrCol) {
        embrCol.addEmbrasure(upC, {
          rOut, rInner: rIn, centerXY: cXY, dirU, normalIn, zMid: em.z,
          wallT: em.wallT, innerW: em.innerW, innerH: em.innerH, steps, closedBack: false,
          segMarginM: Math.min(opOut.u0, 1 - opOut.u1) * sOut.len,
          label: `Y${ei + 1}`, attachedToUpper: true,
        });
      } else {
        upC.addSteppedTunnel([rOut, rIn], false);
        addSteppedEmbrasureInsert(upM, cXY, dirU, normalIn, em.z, em.wallT, steps, em.concreteOuterW - 0.01, em.concreteOuterH - 0.01, false);
      }
    }

    // Lower floor: coaxial 1,00 m blast walls + ammo corridor + dual-lift Vý-IV shaft + continuous front diamond ditch!
    for (const w of (spec.interiorWalls || []).filter(w => w.kind === 'load' || w.y0 === -9.35)) {
      addInteriorWallWithDoors(lowC, lowM, w, zLowerBot, zSplit, mmPerM);
    }
    if (spec.vyShaft) {
      const v = spec.vyShaft;
      addFortressShaftVy(lowC, lowM, v.cx, v.cy, v.wX, v.dY, zLowerBot, zSplit, { doorSide: v.doorSide, dualLift: v.dualLift, mmPerM });
    }
    addContinuousDiamondDitch(lowC, zLowerBot, zSplit);

    // Upper floor: authentic T-S 77 interior walls (1,00 m blast walls, short Md10 piers, rear corridor) + dual-lift Vý-IV shaft!
    for (const w of spec.interiorWalls || []) addInteriorWallWithDoors(upC, upM, w, hFloor, hKorpus, mmPerM);
    if (spec.vyShaft) {
      const v = spec.vyShaft;
      addFortressShaftVy(upC, upM, v.cx, v.cy, v.wX, v.dY, hFloor, hKorpus, { doorSide: v.doorSide, dualLift: v.dualLift, mmPerM });
    }

    const eqM = new MeshBuilder(1e-5);
    const eqW = new MeshBuilder(1e-5);
    const eqCrew = new MeshBuilder(1e-5);
    const lowEqM = new MeshBuilder(1e-5);
    const lowEqW = new MeshBuilder(1e-5);
    const lowEqCrew = new MeshBuilder(1e-5);
    if (equipment.tables) {
      for (const em of embrasures) addHowitzer10cm(eqM, eqW, em.inXY, em.fireDir, hFloor, em.z);
    }
    if (equipment.crates) {
      for (const bx of bayXs) {
        eqW.addBox(bx - 1.25, yInR + 0.14, hFloor - 0.01, bx + 1.25, yInR + 0.68, hFloor + 0.95);
      }
    }
    populateTvrzLowerAndCrew(spec, zLowerBot, { eqM, eqW, eqCrew, lowEqM, lowEqW, lowEqCrew });

    const { grassCuts, csgCuts, earDiscs: bellEarDiscs } = delCuts();
    const roofLegoOpts = spec.opts.lego
      ? { lego: true, mmPerM, studPts: computeRoofLegoStuds(spec.rawOuter, spec.cornerRadii, rRoof, 0.16, 2, mmPerM, csgCuts) }
      : null;
    const removableArmor = Boolean(details.removableArmor);
    const roofC = new MeshBuilder(1e-5);
    const roofM = new MeshBuilder(1e-5);
    const pancirM = removableArmor ? new MeshBuilder(1e-5) : null;
    const zFillet = hTotal - rRoof;
    for (let i = 0; i < outer.length; i++) roofC.addVerticalWall(outer[i], outer[(i + 1) % outer.length], hKorpus, zFillet);
    const { bottomHolesCW, topHolesCW, zLedge } = buildRoofBellShafts(roofC, bells, hKorpus, hTotal, mmPerM, removableArmor);
    addRoundedRoofLoft(roofC, spec.rawOuter, spec.cornerRadii, zFillet, hTotal, rRoof, 6, 2, roofLegoOpts, topHolesCW);
    addRoofBottomWithJoints(roofC, outer, hKorpus, spec.dimsM.hRoof, spec, rimLegoPts, spec.pins, bottomHolesCW);
    addRoofOverhangAndBells(roofC, roofM, pancirM, zLedge);

    let roofGrass = null;
    if (details.grassMound) {
      roofGrass = new MeshBuilder(1e-5);
      addRoofGrassCap(roofGrass, spec.rawOuter, spec.cornerRadii, hTotal, rRoof, 0.16, 0.26, 2, grassCuts, roofLegoOpts, { earDiscs: bellEarDiscs });
      if (csg && csgCuts.length && !spec.opts.lego) {
        carveVerticalCutoutsCsg(csg, roofGrass, csgCuts, mmPerM, 24);
      }
    }

    const lowBare  = mergeAll([lowC, lowM]);
    const lowFull  = mergeAll([lowC, lowM, lowEqM, lowEqW, lowEqCrew]);
    const upBare   = mergeAll([upC, upM]);
    const allEqW   = mergeAll([eqW, lowEqW]);
    const allEqM   = mergeAll([eqM, lowEqM]);
    const allEqC   = mergeAll([eqCrew, lowEqCrew]);
    const equipOnly = mergeAll([allEqM, allEqW, allEqC]);
    const upFull   = mergeAll([upC, upM, eqM, eqW, eqCrew]);
    const roofFull = mergeAll([roofC, roofM]);

    parts.korpus = {
      label: '1. Dolní patro (ubikace, muniční sklady M100, šachta Vý-IV + příkop)',
      mesh: lowBare, combinedMesh: lowFull,
      qa: lowBare.verifyManifold(), combinedQa: lowFull.verifyManifold(),
      submeshes: [
        { key: 'concrete', color: MATERIAL_COLORS.concrete, positionsMm: lowC.toPositionArray(mmPerM) },
        ...(lowM.faces.length ? [{ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: lowM.toPositionArray(mmPerM) }] : []),
      ],
    };
    parts.horniPatro = {
      label: '2. Horní bojové patro (3× dělová kasemata Y + strop dolního patra)',
      mesh: upBare, combinedMesh: upFull,
      qa: upBare.verifyManifold(), combinedQa: upFull.verifyManifold(),
      submeshes: [
        { key: 'concrete', color: MATERIAL_COLORS.concrete, positionsMm: upC.toPositionArray(mmPerM) },
        ...(upM.faces.length ? [{ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: upM.toPositionArray(mmPerM) }] : []),
      ],
    };
    const eqSubs = [];
    if (allEqW.faces.length) eqSubs.push({ key: 'woodFurniture', color: MATERIAL_COLORS.woodFurniture, positionsMm: allEqW.toPositionArray(mmPerM) });
    if (allEqM.faces.length) eqSubs.push({ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: allEqM.toPositionArray(mmPerM) });
    if (allEqC.faces.length) eqSubs.push({ key: 'crew', color: MATERIAL_COLORS.crew, positionsMm: allEqC.toPositionArray(mmPerM) });
    if (eqSubs.length) parts.equipment = { label: '3× 10cm houfnice vz. 38, vybavení a osádka', mesh: equipOnly, qa: equipOnly.verifyManifold(), submeshes: eqSubs };

    const roofSubs = [{ key: 'concreteRoof', color: MATERIAL_COLORS.concreteRoof, positionsMm: roofC.toPositionArray(mmPerM) }];
    if (roofM.faces.length) roofSubs.push({ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: roofM.toPositionArray(mmPerM) });
    if (roofGrass) roofSubs.push({ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: roofGrass.toPositionArray(mmPerM) });
    parts.strecha = { label: '3. Stropnice s krakorcem a zvony (oddělávací)', mesh: roofFull, qa: roofFull.verifyManifold(), submeshes: roofSubs };
    if (pancirM && pancirM.faces.length) parts.pancir = { label: 'Pancéřové zvony Zlk (vytahovací)', mesh: pancirM, qa: pancirM.verifyManifold(), attachedToRoof: true, submeshes: [{ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: pancirM.toPositionArray(mmPerM) }] };
    if (roofGrass) parts.grass = { label: 'Trávník na stropnici', mesh: roofGrass, qa: roofGrass.verifyManifold(), attachedToRoof: true, submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: roofGrass.toPositionArray(mmPerM) }] };
    if (embrCol) { const ep = embrCol.buildPart(); if (ep) parts.embrasures = ep; }
  }

  return { spec, parts };
}

// ============================================================================
// BUILDER 4: Fortress Entrance Block (Vchodový objekt K-S 22a Krok)
// ============================================================================
function buildVchodovyModel(spec, csg = null) {
  const { mmPerM, embrasures, bells, pins } = spec;
  const { hFloor, hKorpus, hTotal, rRoof, tFront } = spec.dimsM;
  const { halfW, yPortal, yInF, yInR, xInL, xInR, portalX, portalW, portalH, portalSillZ, pedX, pedW, pedH, pedSillZ } = spec.coords;
  const { details, equipment } = spec.opts;
  const outer = ensureCCW(spec.outerRing);
  const parts = {};

  const addPortalWingsAndApron = (concreteMb, metalMb, isExterior, zApronBot = 0) => {
    // Concrete road approach apron + stepped hillside retaining wing walls flanking entrance!
    concreteMb.addBox(-halfW + 0.80, yPortal - 0.10, zApronBot, +halfW - 0.80, yPortal + 3.80, hFloor);
    // Left & right angled/stepped concrete retaining wing walls (křídlové zdi, like K-S 22a Krok)
    concreteMb.addBox(-halfW + 0.82, yPortal - 0.08, hFloor - 0.02, -halfW + 1.85, yPortal + 3.65, hKorpus * 0.85);
    concreteMb.addBox(+halfW - 1.85, yPortal - 0.08, hFloor - 0.02, +halfW - 0.82, yPortal + 3.65, hKorpus * 0.85);
    // Heavy portal lintel eyebrow hood over truck gate
    concreteMb.addBox(portalX - portalW / 2 - 0.65, yPortal - 0.10, portalSillZ + portalH + 0.05, portalX + portalW / 2 + 0.65, yPortal + 0.55, hKorpus + 0.35);

    // Iron bar gate (mřížová vrata) + recessed 4t sliding armored door inside portal!
    if (isExterior) {
      metalMb.addBox(portalX - portalW / 2 + 0.08, yPortal - 1.55, portalSillZ + 0.04, portalX + portalW / 2 - 0.08, yPortal - 1.32, portalSillZ + portalH - 0.04);
      for (let b = -3; b <= 3; b++) {
        metalMb.addBox(portalX + b * 0.48 - 0.05, yPortal - 0.45, portalSillZ + 0.04, portalX + b * 0.48 + 0.05, yPortal - 0.35, portalSillZ + portalH - 0.06);
      }
      metalMb.addBox(portalX - portalW / 2 + 0.06, yPortal - 0.46, portalSillZ + portalH * 0.50 - 0.06, portalX + portalW / 2 - 0.06, yPortal - 0.34, portalSillZ + portalH * 0.50 + 0.06);
    }
  };

  if (spec.opts.mode === 'exterior') {
    const concrete = new MeshBuilder(1e-5);
    const metal = new MeshBuilder(1e-5);
    const zWallTop = hTotal - rRoof;
    const ops = new Map();
    const pushOp = (seg, op) => { if (!seg) return; if (!ops.has(seg.idx)) ops.set(seg.idx, []); ops.get(seg.idx).push(op); };

    // Truck portal opening + recessed infantry side entrance (pěší vchod dle K-S 22a Krok / T-S 80a)
    for (const [ox, ow, oh, osill] of [[portalX, portalW, portalH, portalSillZ], [pedX, pedW, pedH, pedSillZ]]) {
      const segP = findSegmentContaining(outer, ox, yPortal, 0.12);
      if (!segP) continue;
      const du = (ow / 2) / segP.len;
      const op = { u0: segP.u - du, u1: segP.u + du, z0: osill, z1: osill + oh };
      pushOp(segP, op);
      const r0 = openingRingOnSegment(segP.a, segP.b, op.u0, op.u1, op.z0, op.z1);
      const dx = segP.b[0] - segP.a[0], dy = segP.b[1] - segP.a[1];
      const dirU = [dx / segP.len, dy / segP.len], normalIn = [-dy / segP.len, dx / segP.len];
      const cXY = [segP.a[0] + segP.u * dx, segP.a[1] + segP.u * dy];
      const r1 = centeredRectRing(cXY, dirU, normalIn, tFront * 0.82, ow, (op.z0 + op.z1) / 2, oh);
      concrete.addSteppedTunnel([r0, r1], true);
    }
    // Armored pedestrian door leaf inside side entrance
    metal.addBox(pedX - pedW / 2 + 0.05, yPortal - 0.85, pedSillZ + 0.04, pedX + pedW / 2 - 0.05, yPortal - 0.65, pedSillZ + pedH - 0.04);

    const useSepEmbr = Boolean(details.separateEmbrasures) && isSeparateEmbrasuresScaleAllowed(spec.scaleDenom);
    const embrCol = useSepEmbr ? new EmbrasurePlateCollector(mmPerM) : null;
    for (let ei = 0; ei < embrasures.length; ei++) {
      const em = embrasures[ei];
      const seg = findSegmentContaining(outer, em.outXY[0], em.outXY[1], 0.12);
      if (!seg) continue;
      const du = (em.concreteOuterW / 2) / seg.len;
      const op = { u0: seg.u - du, u1: seg.u + du, z0: em.z - em.concreteOuterH / 2, z1: em.z + em.concreteOuterH / 2 };
      pushOp(seg, op);
      const r0 = openingRingOnSegment(seg.a, seg.b, op.u0, op.u1, op.z0, op.z1);
      const dx = seg.b[0] - seg.a[0], dy = seg.b[1] - seg.a[1];
      const dirU = [dx / seg.len, dy / seg.len], normalIn = [-dy / seg.len, dx / seg.len];
      const cXY = [seg.a[0] + seg.u * dx, seg.a[1] + seg.u * dy];
      const steps = details.embrasureSteps ? em.steps : [em.steps[0], em.steps[em.steps.length - 1]];
      if (embrCol) {
        embrCol.addEmbrasure(concrete, {
          rOut: r0, rInner: null, centerXY: cXY, dirU, normalIn, zMid: em.z,
          wallT: em.wallT, steps, closedBack: true,
          segMarginM: Math.min(op.u0, 1 - op.u1) * seg.len, label: `S${ei + 1}`,
        });
      } else {
        const r1 = centeredRectRing(cXY, dirU, normalIn, em.wallT * 0.85, em.concreteOuterW - 0.02, em.z, em.concreteOuterH - 0.02);
        concrete.addSteppedTunnel([r0, r1], true);
        addSteppedEmbrasureInsert(metal, cXY, dirU, normalIn, em.z, em.wallT, steps, em.concreteOuterW - 0.01, em.concreteOuterH - 0.01, true);
      }
    }

    const { grassCuts, csgCuts, earDiscs: bellEarDiscs } = buildBellRoofCutouts(bells, spec.rawOuter, rRoof, mmPerM, [], { lego: Boolean(spec.opts.lego) });
    const roofLegoOpts = spec.opts.lego
      ? { lego: true, mmPerM, studPts: computeRoofLegoStuds(spec.rawOuter, spec.cornerRadii, rRoof, 0.16, 2, mmPerM, csgCuts) }
      : null;
    const zExtBot = details.includeLowerFloor ? (hFloor - 0.55 - 2.60 - 0.55) : 0; // -3.05 m when including subterranean floor
    addGenericBottomStamp(concrete, outer, `TO Vchodovy IV`, mmPerM, {
      centerX: 0, centerY: -6.80, maxWidthM: 9.0, maxHeightM: 2.2, zBase: zExtBot,
    });
    for (let i = 0; i < outer.length; i++) addWallWithMultiOpenings(concrete, outer[i], outer[(i + 1) % outer.length], zExtBot, zWallTop, ops.get(i));
    addRoundedRoofLoft(concrete, spec.rawOuter, spec.cornerRadii, zWallTop, hTotal, rRoof, 6, 2, roofLegoOpts);
    addPortalWingsAndApron(concrete, metal, true, zExtBot);
    for (const b of bells) {
      const rp = computeBellRampParams(b, spec.rawOuter, rRoof);
      addArmoredBellOrCupola(metal, concrete, b.x, b.y, hTotal, rp);
    }

    const printable = mergeAll([concrete, metal]);
    parts.exterior = {
      label: 'Exteriér (1 díl)',
      mesh: printable, qa: printable.verifyManifold(),
      submeshes: [
        { key: 'concrete', color: MATERIAL_COLORS.concrete, positionsMm: concrete.toPositionArray(mmPerM) },
        { key: 'metal',    color: MATERIAL_COLORS.metal,    positionsMm: metal.toPositionArray(mmPerM) },
      ],
    };
    if (details.grassMound) {
      const grass = new MeshBuilder(1e-5);
      addRoofGrassCap(grass, spec.rawOuter, spec.cornerRadii, hTotal, rRoof, 0.16, 0.26, 2, grassCuts, roofLegoOpts, { earDiscs: bellEarDiscs });
      if (csg && csgCuts.length && !spec.opts.lego) {
        carveVerticalCutoutsCsg(csg, grass, csgCuts, mmPerM, 24);
      }
      parts.grass = { label: 'Trávník na stropnici', mesh: grass, qa: grass.verifyManifold(), submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: grass.toPositionArray(mmPerM) }] };
    }
    if (embrCol) { const ep = embrCol.buildPart(); if (ep) parts.embrasures = ep; }
  } else {
    // TRUE 3-PART VERTICAL SPLIT: 1. Dolní patro (filtrovna F + strojovna + stráž + schodiště) · 2. Horní vjezdové patro · 3. Stropnice!
    const holeRoom = ensureCW(spec.roomPolyCCW);
    const outerOps = new Map(), roomOps = new Map();
    const pushOp = (m, seg, op) => { if (!seg) return; if (!m.has(seg.idx)) m.set(seg.idx, []); m.get(seg.idx).push(op); };
    const portalTunnels = [];
    const embrTunnels = [];

    // Truck portal + infantry side doorway through front wall
    for (const [ox, ow, oh, osill] of [[portalX, portalW, portalH, portalSillZ], [pedX, pedW, pedH, pedSillZ]]) {
      const pOut = findSegmentContaining(outer, ox, yPortal, 0.12);
      const pIn  = findSegmentContaining(holeRoom, ox, yInF, 0.12);
      if (!pOut || !pIn) continue;
      const opOut = { u0: pOut.u - (ow / 2) / pOut.len, u1: pOut.u + (ow / 2) / pOut.len, z0: osill, z1: osill + oh };
      const opIn  = { u0: pIn.u - (ow / 2) / pIn.len, u1: pIn.u + (ow / 2) / pIn.len, z0: osill, z1: osill + oh };
      pushOp(outerOps, pOut, opOut);
      pushOp(roomOps,  pIn,  opIn);
      portalTunnels.push({ pOut, pIn, opOut, opIn });
    }

    for (const em of embrasures) {
      const sOut = findSegmentContaining(outer, em.outXY[0], em.outXY[1], 0.12);
      const sIn  = findSegmentContaining(holeRoom, em.inXY[0], em.inXY[1], 0.12);
      if (!sOut || !sIn) continue;
      const opOut = { u0: sOut.u - (em.concreteOuterW / 2) / sOut.len, u1: sOut.u + (em.concreteOuterW / 2) / sOut.len, z0: em.z - em.concreteOuterH / 2, z1: em.z + em.concreteOuterH / 2 };
      const opIn  = { u0: sIn.u - (em.innerW / 2) / sIn.len, u1: sIn.u + (em.innerW / 2) / sIn.len, z0: em.z - em.innerH / 2, z1: em.z + em.innerH / 2 };
      pushOp(outerOps, sOut, opOut);
      pushOp(roomOps,  sIn,  opIn);
      embrTunnels.push({ em, sOut, sIn, opOut, opIn });
    }

    const tSlabLow = 0.55, hLower = 2.60, tBase = 0.55;
    const zSplit = hFloor - tSlabLow;       // 0.10 m
    const zLowerBot = zSplit - hLower;      // -2.50 m
    const zBaseBot = zLowerBot - tBase;     // -3.05 m
    const opening = { x0: +7.40, y0: -14.80, x1: +9.70, y1: -12.00 };
    const { lowC, lowM, upC, upM, rimLegoPts } = buildTvrzLowerAndUpperShell(spec, outer, holeRoom, outerOps, roomOps, {
      zBaseBot, zLowerBot, zSplit, opening,
      stampLabel: `TO Vchodovy IV`,
      stampOpts: { centerX: 0, centerY: -6.80, maxWidthM: 9.0, maxHeightM: 2.2 },
    });

    for (const { pOut, pIn, opOut, opIn } of portalTunnels) {
      const rOut = openingRingOnSegment(pOut.a, pOut.b, opOut.u0, opOut.u1, opOut.z0, opOut.z1);
      const rInRaw = openingRingOnSegment(pIn.a, pIn.b, opIn.u0, opIn.u1, opIn.z0, opIn.z1);
      upC.addSteppedTunnel([rOut, [rInRaw[1], rInRaw[0], rInRaw[3], rInRaw[2]]], false);
    }
    const useSepEmbr = Boolean(details.separateEmbrasures) && isSeparateEmbrasuresScaleAllowed(spec.scaleDenom);
    const embrCol = useSepEmbr ? new EmbrasurePlateCollector(mmPerM) : null;
    for (let ei = 0; ei < embrTunnels.length; ei++) {
      const { em, sOut, sIn, opOut, opIn } = embrTunnels[ei];
      const rOut = openingRingOnSegment(sOut.a, sOut.b, opOut.u0, opOut.u1, opOut.z0, opOut.z1);
      const rInRaw = openingRingOnSegment(sIn.a, sIn.b, opIn.u0, opIn.u1, opIn.z0, opIn.z1);
      const rIn = [rInRaw[1], rInRaw[0], rInRaw[3], rInRaw[2]];
      const dx = sOut.b[0] - sOut.a[0], dy = sOut.b[1] - sOut.a[1];
      const dirU = [dx / sOut.len, dy / sOut.len], normalIn = [-dy / sOut.len, dx / sOut.len];
      const cXY = [sOut.a[0] + sOut.u * dx, sOut.a[1] + sOut.u * dy];
      const steps = details.embrasureSteps ? em.steps : [em.steps[0], em.steps[em.steps.length - 1]];
      if (embrCol) {
        embrCol.addEmbrasure(upC, {
          rOut, rInner: rIn, centerXY: cXY, dirU, normalIn, zMid: em.z,
          wallT: em.wallT, innerW: em.innerW, innerH: em.innerH, steps, closedBack: false,
          segMarginM: Math.min(opOut.u0, 1 - opOut.u1) * sOut.len,
          label: `S${ei + 1}`, attachedToUpper: true,
        });
      } else {
        upC.addSteppedTunnel([rOut, rIn], false);
        addSteppedEmbrasureInsert(upM, cXY, dirU, normalIn, em.z, em.wallT, steps, em.concreteOuterW - 0.01, em.concreteOuterH - 0.01, false);
      }
    }

    // Lower floor interior: coaxial 1,00 m RC walls (filter room F, engine room St, guard quarters Um) + 2-flight staircase!
    for (const w of spec.lowerWalls || []) addInteriorWallWithDoors(lowC, lowM, w, zLowerBot, zSplit, mmPerM);
    addTwoFlightStaircase(lowC, lowM, opening.x0, opening.y0, opening.x1, opening.y1, zLowerBot, zSplit - 0.02, { stepsPerFlight: 6 });

    // Authentic T-S 80a / K-S 22a upper interior: 45° bent vehicle tunnel (gates A/B/C), 4-pillar PŘEKLADIŠTĚ,
    // separate pedestrian SAS + SV + DK, VENTILÁTORY, and 2 separate casemates S!
    for (const w of spec.interiorWalls || []) addInteriorWallWithDoors(upC, upM, w, hFloor, hKorpus, mmPerM);
    for (const [px, py] of [[-3.10, -11.40], [-3.10, -13.90], [+3.10, -11.40], [+3.10, -13.90]]) {
      upC.addBox(px - 0.42, py - 0.42, hFloor - 0.01, px + 0.42, py + 0.42, hKorpus - 0.03);
    }
    upC.addBox(-4.95, yInR + 0.06, hFloor - 0.01, -3.65, -9.80, hFloor + 1.02);
    upM.addBox(portalX + portalW / 2 - 0.05, yInF - 0.70, hFloor, portalX + portalW / 2 + 0.25, yInF - 0.30, hFloor + 3.30);
    upM.addRotatedBox(+1.55, -7.85, 2.35, 0.20, -Math.PI / 4, hFloor, hFloor + 3.25);
    addPortalWingsAndApron(upC, upM, false, zSplit);

    const eqM = new MeshBuilder(1e-5);
    const eqW = new MeshBuilder(1e-5);
    const eqCrew = new MeshBuilder(1e-5);
    const lowEqM = new MeshBuilder(1e-5);
    const lowEqW = new MeshBuilder(1e-5);
    const lowEqCrew = new MeshBuilder(1e-5);
    if (equipment.tables) {
      for (const off of [-0.30, +0.30]) {
        eqM.addBox(portalX + off - 0.04, -6.80, hFloor - 0.01, portalX + off + 0.04, yPortal + 3.20, hFloor + 0.11);
        eqM.addBox(0.0 + off - 0.04, yInR + 0.35, hFloor - 0.01, 0.0 + off + 0.04, -10.50, hFloor + 0.11);
      }
      eqM.addRotatedBox(-1.10, -8.65, 4.40, 0.09, -Math.PI * 0.34, hFloor - 0.01, hFloor + 0.11);
      eqM.addRotatedBox(-0.55, -8.95, 4.40, 0.09, -Math.PI * 0.34, hFloor - 0.01, hFloor + 0.11);
    }
    if (equipment.crates) {
      eqW.addBox(-4.85, -14.80, hFloor + 1.02, -3.75, -13.10, hFloor + 1.88);
      eqW.addBox(-4.85, -12.40, hFloor + 1.02, -3.75, -10.80, hFloor + 1.82);
    }
    populateTvrzLowerAndCrew(spec, zLowerBot, { eqM, eqW, eqCrew, lowEqM, lowEqW, lowEqCrew });

    const { grassCuts, csgCuts, earDiscs: bellEarDiscs } = buildBellRoofCutouts(bells, spec.rawOuter, rRoof, mmPerM, [], { lego: Boolean(spec.opts.lego) });
    const roofLegoOpts = spec.opts.lego
      ? { lego: true, mmPerM, studPts: computeRoofLegoStuds(spec.rawOuter, spec.cornerRadii, rRoof, 0.16, 2, mmPerM, csgCuts) }
      : null;
    const removableArmor = Boolean(details.removableArmor);
    const roofC = new MeshBuilder(1e-5);
    const roofM = new MeshBuilder(1e-5);
    const pancirM = removableArmor ? new MeshBuilder(1e-5) : null;
    const zFillet = hTotal - rRoof;
    for (let i = 0; i < outer.length; i++) roofC.addVerticalWall(outer[i], outer[(i + 1) % outer.length], hKorpus, zFillet);
    const { bottomHolesCW, topHolesCW, zLedge } = buildRoofBellShafts(roofC, bells, hKorpus, hTotal, mmPerM, removableArmor);
    addRoundedRoofLoft(roofC, spec.rawOuter, spec.cornerRadii, zFillet, hTotal, rRoof, 6, 2, roofLegoOpts, topHolesCW);
    addRoofBottomWithJoints(roofC, outer, hKorpus, spec.dimsM.hRoof, spec, rimLegoPts, spec.pins, bottomHolesCW);
    const clearSock = 0.28 / Math.max(1, mmPerM);
    for (const b of bells) {
      const rp = computeBellRampParams(b, spec.rawOuter, rRoof);
      if (pancirM) {
        addBellConcreteTopology(roofC, b.x, b.y, hTotal, { ...rp, socketHoleR: (b.rOuter || 1.06) + clearSock, grassPoly: spec.rawOuter, grassInset: 0.16, grassRise: 0.26 });
        addArmoredBellOrCupola(pancirM, null, b.x, b.y, hTotal, { ...rp, buriedSkirtZ: zLedge + 0.015 });
      } else {
        addArmoredBellOrCupola(roofM, roofC, b.x, b.y, hTotal, rp);
      }
    }

    let roofGrass = null;
    if (details.grassMound) {
      roofGrass = new MeshBuilder(1e-5);
      addRoofGrassCap(roofGrass, spec.rawOuter, spec.cornerRadii, hTotal, rRoof, 0.16, 0.26, 2, grassCuts, roofLegoOpts, { earDiscs: bellEarDiscs });
      if (csg && csgCuts.length && !spec.opts.lego) {
        carveVerticalCutoutsCsg(csg, roofGrass, csgCuts, mmPerM, 24);
      }
    }

    const lowBare  = mergeAll([lowC, lowM]);
    const lowFull  = mergeAll([lowC, lowM, lowEqM, lowEqW, lowEqCrew]);
    const upBare   = mergeAll([upC, upM]);
    const allEqW   = mergeAll([eqW, lowEqW]);
    const allEqM   = mergeAll([eqM, lowEqM]);
    const allEqC   = mergeAll([eqCrew, lowEqCrew]);
    const equipOnly = mergeAll([allEqM, allEqW, allEqC]);
    const upFull   = mergeAll([upC, upM, eqM, eqW, eqCrew]);
    const roofFull = mergeAll([roofC, roofM]);

    parts.korpus = {
      label: '1. Dolní patro (filtrovna F + strojovna + ubikace stráže + schodiště)',
      mesh: lowBare, combinedMesh: lowFull,
      qa: lowBare.verifyManifold(), combinedQa: lowFull.verifyManifold(),
      submeshes: [
        { key: 'concrete', color: MATERIAL_COLORS.concrete, positionsMm: lowC.toPositionArray(mmPerM) },
        ...(lowM.faces.length ? [{ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: lowM.toPositionArray(mmPerM) }] : []),
      ],
    };
    parts.horniPatro = {
      label: '2. Horní vjezdové patro (tunel 45° + překladiště + strop dolního patra)',
      mesh: upBare, combinedMesh: upFull,
      qa: upBare.verifyManifold(), combinedQa: upFull.verifyManifold(),
      submeshes: [
        { key: 'concrete', color: MATERIAL_COLORS.concrete, positionsMm: upC.toPositionArray(mmPerM) },
        ...(upM.faces.length ? [{ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: upM.toPositionArray(mmPerM) }] : []),
      ],
    };
    const eqSubs = [];
    if (allEqW.faces.length) eqSubs.push({ key: 'woodFurniture', color: MATERIAL_COLORS.woodFurniture, positionsMm: allEqW.toPositionArray(mmPerM) });
    if (allEqM.faces.length) eqSubs.push({ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: allEqM.toPositionArray(mmPerM) });
    if (allEqC.faces.length) eqSubs.push({ key: 'crew', color: MATERIAL_COLORS.crew, positionsMm: allEqC.toPositionArray(mmPerM) });
    if (eqSubs.length) parts.equipment = { label: 'Kolejiště 600 mm, ubikace a stráž', mesh: equipOnly, qa: equipOnly.verifyManifold(), submeshes: eqSubs };

    const roofSubs = [{ key: 'concreteRoof', color: MATERIAL_COLORS.concreteRoof, positionsMm: roofC.toPositionArray(mmPerM) }];
    if (roofM.faces.length) roofSubs.push({ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: roofM.toPositionArray(mmPerM) });
    if (roofGrass) roofSubs.push({ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: roofGrass.toPositionArray(mmPerM) });
    parts.strecha = { label: '3. Stropnice se zvony Zlk (oddělávací)', mesh: roofFull, qa: roofFull.verifyManifold(), submeshes: roofSubs };
    if (pancirM && pancirM.faces.length) parts.pancir = { label: 'Pancéřové zvony Zlk (vytahovací)', mesh: pancirM, qa: pancirM.verifyManifold(), attachedToRoof: true, submeshes: [{ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: pancirM.toPositionArray(mmPerM) }] };
    if (roofGrass) parts.grass = { label: 'Trávník na stropnici', mesh: roofGrass, qa: roofGrass.verifyManifold(), attachedToRoof: true, submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: roofGrass.toPositionArray(mmPerM) }] };
    if (embrCol) { const ep = embrCol.buildPart(); if (ep) parts.embrasures = ep; }
  }

  return { spec, parts };
}

function attachTvrzMoundAndTexture(spec, parts) {
  const { tvrzObject, mmPerM } = spec;
  const { details } = spec.opts;
  const isLego = Boolean(spec.opts.lego);
  const useTex = Boolean(details.moundTexture && !isLego);
  if (tvrzObject === 'zvon') return;
  const outer = ensureCCW(spec.outerRing || []);
  if (!outer.length) return;

  const hTotal = spec.dimsM.hTotal;
  const rRoof = spec.dimsM.rRoof || 0.40;
  const zWallTop = hTotal - rRoof;
  const hasRoofTurf = Boolean(details.grassMound && parts.grass);
  const firingArcs = (spec.embrasures || []).map(em => makeFiringArc(em.inXY, em.fireDir, 30, em.z - 0.55, 0.35));

  let seamChains = null;
  if (details.earthMound && !parts.mound) {
    const avoidCircles = [];
    for (const em of (spec.embrasures || [])) avoidCircles.push({ x: em.outXY[0], y: em.outXY[1], r: 2.8 });
    if (tvrzObject === 'vchodovy') {
      // Avoid front (+Y) truck portal & pedestrian entrance
      avoidCircles.push({ x: 0, y: 0, r: 6.0 });
    }
    const normalFilter = (tvrzObject === 'del-srub' || tvrzObject === 'vchodovy')
      ? (n) => n[1] < 0.25   // del-srub fires +Y/+X; vchodovy portal opens +Y -> bank rear/blind hillside (-Y, ±X)!
      : (n) => n[1] > -0.25; // vez-ro: bank enemy-facing front (+Y) & both blind flanks (±X)!

    const chains = extractSafeBlindChains(outer, {
      firingArcs, avoidCircles, normalFilter, minChainLen: 3.0, trimEndsM: 0.70,
    });
    const rawMound = new MeshBuilder(1e-5);
    const collected = [];
    for (const ch of chains) {
      const res = addContourEmbankmentLobe(rawMound, {
        chainPts: ch, outerPolyCCW: outer,
        zGround: 0, zWallTop, zDeck: hTotal, rRoof, hasRoofTurf,
        zTurfSeam: hTotal + 0.24,
        runM: 4.5,
        firingArcs, maxStepM: 0.75, wallEps: 0.030, hugFillet: true, seamReachM: 0.17,
      });
      if (res.seamChain.length >= 2) collected.push(res.seamChain);
    }
    if (rawMound.faces.length > 0) {
      seamChains = collected.length ? collected : null;
      const finalMound = useTex
        ? applyTurfTextureToMesh(rawMound, {
            zLockBottom: 0, ampM: 0.090, noiseScaleM: 2.2, maxEdgeM: 0.80, subdivRounds: 2,
            concretePolyCCW: outer, seamChains: hasRoofTurf ? seamChains : null,
            firingArcs, positiveOnly: true,
          })
        : rawMound;
      parts.mound = {
        label: 'Ochranný zához svahu / glacis (samostatný díl)',
        mesh: finalMound, qa: finalMound.verifyManifold(),
        submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: finalMound.toPositionArray(mmPerM) }],
      };
    }
  }

  if (useTex && parts.grass && parts.grass.mesh) {
    const gMesh = parts.grass.mesh;
    let zMinG = Infinity;
    for (const v of gMesh.verts) if (v[2] < zMinG) zMinG = v[2];
    const texGrass = applyTurfTextureToMesh(gMesh, {
      zLockBottom: Number.isFinite(zMinG) ? zMinG : hTotal,
      ampM: 0.085, noiseScaleM: 2.2, maxEdgeM: 0.80, subdivRounds: 2,
      seamChains, firingArcs, positiveOnly: true,
    });
    parts.grass = {
      ...parts.grass, mesh: texGrass, qa: texGrass.verifyManifold(),
      submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: texGrass.toPositionArray(mmPerM) }],
    };
    if (parts.strecha && Array.isArray(parts.strecha.submeshes)) {
      parts.strecha.submeshes = parts.strecha.submeshes.map(sm =>
        sm.key === 'grass' ? { ...sm, positionsMm: texGrass.toPositionArray(mmPerM) } : sm
      );
    }
  }
}

export function buildTOTvrzModel(spec, csg = null) {
  let res;
  if (spec.tvrzObject === 'zvon')     res = buildZvonModel(spec);
  else if (spec.tvrzObject === 'vez-ro')   res = buildVezROModel(spec, csg);
  else if (spec.tvrzObject === 'del-srub') res = buildDelSrubModel(spec, csg);
  else res = buildVchodovyModel(spec, csg);
  attachTvrzMoundAndTexture(spec, res.parts);
  return res;
}

// ============================================================================
// SYNCHRONIZED 2D CAD SVG BLUEPRINTS — TO DĚLOSTŘELECKÉ TVRZE, VĚŽE A ZVONY
// ============================================================================
export function renderTOTvrzPlanSVG(spec) {
  const W = 780, H = 480;
  if (spec.tvrzObject === 'zvon') {
    const s = 68, cx = W / 2, cy = H / 2 + 12;
    const { rOuter, rInner, wBody } = spec.dimsM;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" class="cad-svg">
      ${svgDefs('tvrz-zp')}
      <rect width="${W}" height="${H}" fill="#13171d"/><rect width="${W}" height="${H}" fill="url(#grid-tvrz-zp)"/>
      <text x="16" y="24" font-size="13.5" font-weight="700" fill="#e6ecf2">PŮDORYS — ${spec.name}</text>
      <text x="16" y="40" font-size="10.5" fill="#92a0b0">Měřítko 1:${spec.scaleDenom} · Vnější Ø ${fmtM(rOuter * 2)} m · Vnitřní Ø ${fmtM(rInner * 2)} m · Stěna legované oceli 30 cm</text>
      ${spec.isEmbedded ? `<rect x="${(cx - wBody / 2 * s).toFixed(1)}" y="${(cy - wBody / 2 * s).toFixed(1)}" width="${(wBody * s).toFixed(1)}" height="${(wBody * s).toFixed(1)}" rx="18" fill="url(#hatch-tvrz-zp)" stroke="#c5d0dc" stroke-width="1.6"/>` : ''}
      <circle cx="${cx}" cy="${cy}" r="${((rOuter + 0.35) * s).toFixed(1)}" fill="none" stroke="#8ea0b5" stroke-dasharray="4,3" stroke-width="1"/>
      <circle cx="${cx}" cy="${cy}" r="${(rOuter * s).toFixed(1)}" fill="#4b5868" stroke="#e6ecf2" stroke-width="2"/>
      <circle cx="${cx}" cy="${cy}" r="${(rInner * s).toFixed(1)}" fill="#181e27" stroke="#9aa8b8" stroke-width="1.3"/>
      ${[0.45, Math.PI - 0.45, -0.75, -Math.PI + 0.75].map(a => `<line x1="${(cx + Math.cos(a) * rInner * s).toFixed(1)}" y1="${(cy - Math.sin(a) * rInner * s).toFixed(1)}" x2="${(cx + Math.cos(a) * (rOuter + 0.75) * s).toFixed(1)}" y2="${(cy - Math.sin(a) * (rOuter + 0.75) * s).toFixed(1)}" stroke="#e06b50" stroke-width="1.4" stroke-dasharray="5,3"/>`).join('')}
      ${dimLineH(cx - rOuter * s, cx + rOuter * s, 72, `Ø zvonu ${fmtDual(rOuter * 2, spec)}`, cy, '#d9a441')}
      ${dimLineV(W - 60, cy - (wBody / 2) * s, cy + (wBody / 2) * s, `základna ${fmtDual(wBody, spec)}`, cx + (wBody / 2) * s, '#6b9ac4')}
    </svg>`;
  }

  const s = Math.min(20, 560 / spec.dimsM.wBody, 290 / spec.dimsM.dTotal);
  const cx = W / 2, cyFront = 110;
  const map = (x, y) => [cx + x * s, cyFront - y * s];
  const outerPath = ptsToPath(spec.outerRing, map);
  const roomPath  = ptsToPath(spec.roomPolyCCW, map);

  let extras = '';
  if (spec.tvrzObject === 'vez-ro') {
    const [tx, ty] = map(0, spec.coords.wellY);
    const [bx, by] = map(spec.coords.bellPos.x, spec.coords.bellPos.y);
    extras = `
      <circle cx="${tx.toFixed(1)}" cy="${ty.toFixed(1)}" r="${(3.22 * s).toFixed(1)}" fill="#333e4b" stroke="#c8d4e0" stroke-width="1.5"/>
      <circle cx="${tx.toFixed(1)}" cy="${ty.toFixed(1)}" r="${(2.40 * s).toFixed(1)}" fill="#4f5c6b" stroke="#e6ecf2" stroke-width="1.8"/>
      ${spec.isRaised ? `<line x1="${(tx - 0.36 * s).toFixed(1)}" y1="${ty.toFixed(1)}" x2="${(tx - 0.36 * s).toFixed(1)}" y2="${(ty - 4.75 * s).toFixed(1)}" stroke="#e06b50" stroke-width="2.4"/><line x1="${(tx + 0.36 * s).toFixed(1)}" y1="${ty.toFixed(1)}" x2="${(tx + 0.36 * s).toFixed(1)}" y2="${(ty - 4.75 * s).toFixed(1)}" stroke="#e06b50" stroke-width="2.4"/>` : ''}
      <text x="${tx.toFixed(1)}" y="${(ty + 4).toFixed(1)}" text-anchor="middle" font-size="10" font-weight="700" fill="#fff">VĚŽ RO</text>
      <circle cx="${bx.toFixed(1)}" cy="${by.toFixed(1)}" r="${(1.06 * s).toFixed(1)}" fill="#4f5c6b" stroke="#dbe4ee" stroke-width="1.4"/>`;
  } else if (spec.tvrzObject === 'del-srub') {
    extras = spec.embrasures.map(em => {
      const [ox, oy] = map(em.outXY[0], em.outXY[1]);
      const [ix, iy] = map(em.inXY[0], em.inXY[1]);
      const [fx, fy] = map(em.outXY[0] + em.fireDir[0] * 4.5, em.outXY[1] + em.fireDir[1] * 4.5);
      return `<line x1="${ix.toFixed(1)}" y1="${iy.toFixed(1)}" x2="${fx.toFixed(1)}" y2="${fy.toFixed(1)}" stroke="#e06b50" stroke-width="1.6" stroke-dasharray="6,3"/>
        <circle cx="${ox.toFixed(1)}" cy="${oy.toFixed(1)}" r="4.5" fill="#d9a441"/>
        <text x="${(fx + 4).toFixed(1)}" y="${(fy - 4).toFixed(1)}" text-anchor="middle" font-size="9" font-weight="700" fill="#f09579">${em.id} (10 cm)</text>`;
    }).join('') + spec.bells.map(b => {
      const [bx, by] = map(b.x, b.y);
      return `<circle cx="${bx.toFixed(1)}" cy="${by.toFixed(1)}" r="${(b.rOuter * s).toFixed(1)}" fill="#4f5c6b" stroke="#dbe4ee" stroke-width="1.4"/>
        <text x="${bx.toFixed(1)}" y="${(by + 3).toFixed(1)}" text-anchor="middle" font-size="7.5" font-weight="700" fill="#e6ecf2">Zlk</text>`;
    }).join('');
  } else {
    const [px0, py0] = map(spec.coords.portalX - spec.coords.portalW / 2, 0);
    const [px1, py1] = map(spec.coords.portalX + spec.coords.portalW / 2, spec.coords.yInF);
    const [dx0, dy0] = map(spec.coords.pedX - spec.coords.pedW / 2, 0);
    const [dx1, dy1] = map(spec.coords.pedX + spec.coords.pedW / 2, spec.coords.yInF);
    extras = `
      <rect x="${px0.toFixed(1)}" y="${py0.toFixed(1)}" width="${(px1 - px0).toFixed(1)}" height="${(py1 - py0).toFixed(1)}" fill="#181e27" stroke="#d9a441" stroke-width="1.4"/>
      <text x="${((px0 + px1) / 2).toFixed(1)}" y="${(py0 - 10).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="700" fill="#d9a441">VJEZD 3,70 m</text>
      <rect x="${dx0.toFixed(1)}" y="${dy0.toFixed(1)}" width="${(dx1 - dx0).toFixed(1)}" height="${(dy1 - dy0).toFixed(1)}" fill="#181e27" stroke="#8fb8d8" stroke-width="1.1"/>
      <text x="${((dx0 + dx1) / 2).toFixed(1)}" y="${(dy0 - 8).toFixed(1)}" text-anchor="middle" font-size="8" font-weight="700" fill="#8fb8d8">PĚŠÍ</text>` +
      spec.embrasures.map(em => {
        const [ox, oy] = map(em.outXY[0], em.outXY[1]);
        const [fx, fy] = map(em.outXY[0] + em.fireDir[0] * 3.0, em.outXY[1] + em.fireDir[1] * 3.0);
        return `<line x1="${ox.toFixed(1)}" y1="${oy.toFixed(1)}" x2="${fx.toFixed(1)}" y2="${fy.toFixed(1)}" stroke="#e06b50" stroke-width="1.4" stroke-dasharray="5,3"/>`;
      }).join('') +
      spec.bells.map(b => {
        const [bx, by] = map(b.x, b.y);
        return `<circle cx="${bx.toFixed(1)}" cy="${by.toFixed(1)}" r="${(b.rOuter * s).toFixed(1)}" fill="#4f5c6b" stroke="#dbe4ee" stroke-width="1.4"/>
          <text x="${bx.toFixed(1)}" y="${(by + 3).toFixed(1)}" text-anchor="middle" font-size="7.5" font-weight="700" fill="#e6ecf2">Zlk</text>`;
      }).join('');
  }

  const vySvg = spec.vyShaft ? (() => {
    const v = spec.vyShaft;
    const [ax, ay] = map(v.cx - v.wX / 2, v.cy + v.dY / 2);
    const [bx, by] = map(v.cx + v.wX / 2, v.cy - v.dY / 2);
    return `<rect x="${ax.toFixed(1)}" y="${ay.toFixed(1)}" width="${(bx - ax).toFixed(1)}" height="${(by - ay).toFixed(1)}" fill="#222b37" stroke="#d9a441" stroke-width="1.5" stroke-dasharray="4,2"/>`;
  })() : '';
  const interiorSvg = renderInteriorWallsSVG(spec.interiorWalls, spec.interiorRooms, map, s);

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" class="cad-svg">
    ${svgDefs('tvrz-p')}
    <rect width="${W}" height="${H}" fill="#13171d"/><rect width="${W}" height="${H}" fill="url(#grid-tvrz-p)"/>
    <text x="16" y="24" font-size="13.5" font-weight="700" fill="#e6ecf2">PŮDORYS — ${spec.name}</text>
    <text x="16" y="40" font-size="10.5" fill="#92a0b0">Měřítko 1:${spec.scaleDenom} · Odolnost IV (stěny ${fmtM(spec.dimsM.tFront)} m · strop ${fmtM(spec.dimsM.hRoof)} m · skutečná tvrzová dispozice ŘOP)</text>
    <path d="${outerPath} ${roomPath}" fill="url(#hatch-tvrz-p)" fill-rule="evenodd" stroke="#c5d0dc" stroke-width="1.6"/>
    <path d="${roomPath}" fill="#181e27" stroke="#9aa8b8" stroke-width="1.2"/>
    ${vySvg}
    ${interiorSvg}
    ${extras}
    ${dimLineH(cx - (spec.dimsM.wBody / 2) * s, cx + (spec.dimsM.wBody / 2) * s, 68, `šířka ${fmtDual(spec.dimsM.wBody, spec)}`, cyFront, '#d9a441')}
    ${dimLineV(W - 50, cyFront, cyFront + spec.dimsM.dTotal * s, `hloubka ${fmtDual(spec.dimsM.dTotal, spec)}`, cx + (spec.dimsM.wBody / 2) * s, '#6b9ac4')}
  </svg>`;
}

export function renderTOTvrzSection1SVG(spec) {
  const W = 780, H = 370;
  const s = Math.min(28, 540 / (spec.dimsM.wBody + 2), 185 / (spec.dimsM.hTotal + 2.5));
  const cx = W / 2, z0 = 295;
  const sx = x => cx + x * s;
  const sz = z => z0 - z * s;
  const { wBody, wInt, hFloor, hInt, hRoof, hKorpus, hTotal } = spec.dimsM;

  let topFeature = '';
  if (spec.tvrzObject === 'zvon') {
    const r = spec.dimsM.rOuter * s;
    topFeature = `<path d="M ${(cx - r).toFixed(1)},${sz(hFloor).toFixed(1)} L ${(cx - r).toFixed(1)},${sz(hFloor + 0.58).toFixed(1)} A ${r.toFixed(1)},${(0.47 * s).toFixed(1)} 0 0 1 ${(cx + r).toFixed(1)},${sz(hFloor + 0.58).toFixed(1)} L ${(cx + r).toFixed(1)},${sz(hFloor).toFixed(1)} Z" fill="#4f5c6b" stroke="#e6ecf2" stroke-width="1.8"/>`;
  } else if (spec.tvrzObject === 'vez-ro') {
    const lift = spec.isRaised ? 1.05 : 0;
    const r = 2.40 * s;
    topFeature = `
      <rect x="${(cx - 3.22 * s).toFixed(1)}" y="${sz(hTotal + 0.66).toFixed(1)}" width="${(6.44 * s).toFixed(1)}" height="${(0.66 * s).toFixed(1)}" fill="#3e4b59" stroke="#c8d4e0" stroke-width="1.3"/>
      <path d="M ${(cx - r).toFixed(1)},${sz(hTotal + 0.45).toFixed(1)} L ${(cx - r).toFixed(1)},${sz(hTotal + 0.72 + lift).toFixed(1)} A ${r.toFixed(1)},${(0.78 * s).toFixed(1)} 0 0 1 ${(cx + r).toFixed(1)},${sz(hTotal + 0.72 + lift).toFixed(1)} L ${(cx + r).toFixed(1)},${sz(hTotal + 0.45).toFixed(1)} Z" fill="#5b6a7a" stroke="#e6ecf2" stroke-width="1.8"/>`;
  } else if (spec.bells) {
    topFeature = spec.bells.map(b => {
      const bx = sx(b.x), r = b.rOuter * s;
      return `<path d="M ${(bx - r).toFixed(1)},${sz(hTotal).toFixed(1)} L ${(bx - r).toFixed(1)},${sz(hTotal + 0.58).toFixed(1)} A ${r.toFixed(1)},${(0.47 * s).toFixed(1)} 0 0 1 ${(bx + r).toFixed(1)},${sz(hTotal + 0.58).toFixed(1)} L ${(bx + r).toFixed(1)},${sz(hTotal).toFixed(1)} Z" fill="#4f5c6b" stroke="#e6ecf2" stroke-width="1.5"/>`;
    }).join('');
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" class="cad-svg">
    ${svgDefs('tvrz-s1')}
    <rect width="${W}" height="${H}" fill="#13171d"/><rect width="${W}" height="${H}" fill="url(#grid-tvrz-s1)"/>
    <text x="16" y="24" font-size="13.5" font-weight="700" fill="#e6ecf2">PODÉLNÝ ŘEZ I–I' — ${spec.name}</text>
    <text x="16" y="40" font-size="10.5" fill="#92a0b0">Šířka ${fmtM(wBody)} m · Výška betonu ${fmtM(hTotal)} m · Stropnice ${fmtM(hRoof)} m</text>
    <line x1="20" y1="${z0}" x2="${W - 20}" y2="${z0}" stroke="#6ea354" stroke-width="1.4"/>
    <rect x="${sx(-wBody / 2).toFixed(1)}" y="${sz(spec.tvrzObject === 'zvon' ? hFloor : hTotal).toFixed(1)}" width="${(wBody * s).toFixed(1)}" height="${((spec.tvrzObject === 'zvon' ? hFloor : hTotal) * s).toFixed(1)}" fill="url(#hatch-tvrz-s1)" stroke="#c5d0dc" stroke-width="1.6"/>
    ${spec.tvrzObject !== 'zvon' ? `<rect x="${sx(-wInt / 2).toFixed(1)}" y="${sz(hKorpus).toFixed(1)}" width="${(wInt * s).toFixed(1)}" height="${(hInt * s).toFixed(1)}" fill="#181e27" stroke="#9aa8b8" stroke-width="1.2"/>` : ''}
    ${topFeature}
    ${dimLineV(W - 56, sz(hTotal), z0, `výška ${fmtDual(hTotal, spec)}`, sx(wBody / 2), '#6b9ac4')}
    ${dimLineH(sx(-wBody / 2), sx(+wBody / 2), 328, `šířka ${fmtDual(wBody, spec)}`, z0, '#d9a441')}
  </svg>`;
}

export function renderTOTvrzSection2SVG(spec) {
  const W = 780, H = 370;
  const s = Math.min(28, 480 / (spec.dimsM.dTotal + 3), 185 / (spec.dimsM.hTotal + 2.5));
  const cyFront = 220, z0 = 295;
  const sy = y => cyFront - y * s;
  const sz = z => z0 - z * s;
  const { dTotal, dInt, tFront, hFloor, hInt, hRoof, hKorpus, hTotal } = spec.dimsM;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" class="cad-svg">
    ${svgDefs('tvrz-s2')}
    <rect width="${W}" height="${H}" fill="#13171d"/><rect width="${W}" height="${H}" fill="url(#grid-tvrz-s2)"/>
    <text x="16" y="24" font-size="13.5" font-weight="700" fill="#e6ecf2">PŘÍČNÝ ŘEZ II–II' — ${spec.name}</text>
    <text x="16" y="40" font-size="10.5" fill="#92a0b0">Hloubka ${fmtM(dTotal)} m · Čelní/obvodová stěna ${fmtM(tFront)} m · Strop ${fmtM(hRoof)} m</text>
    <line x1="20" y1="${z0}" x2="${W - 20}" y2="${z0}" stroke="#6ea354" stroke-width="1.4"/>
    <rect x="${sy(0).toFixed(1)}" y="${sz(spec.tvrzObject === 'zvon' ? hFloor : hTotal).toFixed(1)}" width="${(dTotal * s).toFixed(1)}" height="${((spec.tvrzObject === 'zvon' ? hFloor : hTotal) * s).toFixed(1)}" fill="url(#hatch-tvrz-s2)" stroke="#c5d0dc" stroke-width="1.6"/>
    ${spec.tvrzObject !== 'zvon' ? `<rect x="${sy(-tFront).toFixed(1)}" y="${sz(hKorpus).toFixed(1)}" width="${(dInt * s).toFixed(1)}" height="${(hInt * s).toFixed(1)}" fill="#181e27" stroke="#9aa8b8" stroke-width="1.2"/>` : ''}
    ${dimLineH(sy(0), sy(-dTotal), 328, `hloubka ${fmtDual(dTotal, spec)}`, z0, '#d9a441')}
    ${dimLineV(W - 56, sz(hTotal), z0, `výška ${fmtDual(hTotal, spec)}`, sy(-dTotal), '#6b9ac4')}
  </svg>`;
}
