// lo37-atyp.js — Parametric SSOT + Watertight 3D Builder + CAD SVG Blueprints for LO vz. 37 Atypy.
// Primary sources:
//   - [KST 30.984/1937] data/kst/37-30984.pdf: A-180 šikmý (max. 10% sklon stropu a podlahy + prodloužená základová zeď)
//   - [ROPIKY.NET / V. PAŽOUREK 2007] docs/zdroje/c180-tk-vz724/: C-180 (5/1201 Oslnovice, Brno/5/1214 Bítov, úsek 5 Vranov):
//     půlkruhový (D-tvar) objekt 3,50 × 3,00 × 2,80 m s plynulou 180° půlkruhovou štěrbinovou střílnou ("funkcionalistický okenní pás"),
//     spádovaným nadpražím (okapní hrana, vnit. výška štěrbiny 310 mm / vněj. 290 mm), parapetem s ozubem (+340 mm nad stolkem),
//     vykonzolovanou půlkruhovou střeleckou rampou hloubky 800 mm se segmentovými prkny (50 mm), TK vz. 7/24 (pal. výška 450 mm)
//     a přímým zadním vchodem bez dalších otvorů ve stěnách.
//   - [ROPIKY.NET / VII/LI/27] LI/27/A-140Z (přechody řeky Moravy, žel. most Devínská Nová Ves – Marchegg, 3. 8. 1938):
//     docs/plany/li-27-a140z/plan-ropiky.jpg (zaměřil T. Svoboda 04/1992) — 2 bojová patra (4× střílna K: -80 a +130 cm),
//     čelo 520 cm bez uší, stěny 80 cm, dolní patro 185 cm bez vchodu, mezipatrová deska 25 cm s průlezem 65×80 cm a žebříkem
//     v levé střelecké místnosti, horní patro 200 cm se vstupem přes inundační šachtu 130×135 cm (mříž R238 panty vlevo dovnitř,
//     proti vchodu vchodová střílna R241A + nasávání ventilátoru R244, vpravo pancéřové dveře R239 panty vpravo dovnitř), strop 106 cm (5,66 m).
//   - [KST / ROPIKY.NET] Atypická velitelská pozorovatelna LO (pětiboký objekt se 3 pozorovacími průzory 180° + 2× R246)

import {
  MeshBuilder, ensureCCW, ensureCW, triangulatePolygon, addLegoFloorTop,
  computeLegoRimPoints, addLegoStudCap, addLegoSocketCap,
} from '../geometry/polygon-ops.js?v=LATEST';
import { computeA180Spec } from '../geometry/lo37-a.js?v=LATEST';
import { buildA180Model, buildKorpusGroups, splitMeshAtZPlanes } from '../mesh/a180-builder.js?v=LATEST';
import { renderPlanSVG as renderA180PlanSVG, renderSection1SVG as renderA180Sec1SVG, renderSection2SVG as renderA180Sec2SVG } from '../drawings/svg-a180.js?v=LATEST';
import {
  MATERIAL_COLORS, mergeAll, findSegmentContaining, openingRingOnSegment, centeredRectRing,
  insetPolygonCCW, roundPolygonCorners, addSteppedEmbrasureInsert, addRoundedRoofLoft,
  addRoofGrassCap, periscopeCutouts, computeRoofLegoStuds, addKorpusTopRimWithJoints, addRoofBottomWithJoints,
  addPeriscopesGeneric, addGunTableAndMG, addSoldier1938, makeCrewSubmesh, addGenericBottomStamp,
  computeDoorHingeMetrics, addRobustDoorHingeMount, buildGenericArticulatedDoors,
  fmtM, fmtDual, ptsToPath, svgDefs, dimLineH, dimLineV,
  buildInteriorPeriscopesForBunker,
} from '../mesh/lo-shared.js?v=LATEST';
import { isSeparateEmbrasuresScaleAllowed, EmbrasurePlateCollector } from '../mesh/separate-embrasures.js?v=LATEST';
import { addWallWithMultiOpenings } from './to-srub.js?v=LATEST';
import {
  EXTRA_ATYP_TYPES, computeLO37AtypExtraSpec, buildLO37AtypExtraModel,
  renderLO37AtypExtraPlanSVG, renderLO37AtypExtraSection1SVG, renderLO37AtypExtraSection2SVG,
} from './lo37-atyp-extra.js?v=LATEST';
import {
  extractContourChain, makeFiringArc, addContourEmbankmentLobe, applyTurfTextureToMesh,
} from '../mesh/mound-engine.js?v=LATEST';

export const LO37_ATYP_SWITCHERS = [
  {
    key: 'atypType',
    label: 'Typ atypického objektu LO vz. 37',
    options: [
      { value: 'A-sikmy',        label: 'A-180 šikmý (10 % · výnos 30.984/37)' },
      { value: 'C-180',          label: 'C-180 půlkruhový (Vranov · 180° štěrbinová střílna)' },
      { value: 'A-dvoupatrovy',  label: 'LI/27/A-140Z dvoupatrový (inundační · 4 střílny)' },
      { value: 'K-pozorovatelna', label: 'Pozorovatelna LO (3 průzory · 180°)' },
      { value: 'H-40-A120',      label: 'H-40/16/A-120 (Sušice–Kašperské Hory · štola 80/180)' },
      { value: 'H-40-A120-PAO',  label: 'H-40/16/A-120 (Sušice–Kašperské Hory · štola 80/180) poválečná PAO' },
      { value: 'A-160X',         label: '5/1242/A-160X (Vranov · zeslabená 2P · vstup pod střílnou)' },
      { value: 'Brno-1-31',      label: 'Brno/1/31 AKA Jemnice/30/E (ZVV Brno 1936 · jednostřílnový atyp)' },
      { value: 'G-kpuv',         label: 'Typ G (ŽSV IV/9/GZ · Opava · 3,7cm KPÚV čelní)' },
      { value: 'H-bs2',          label: 'Typ H (B-S-II · Petržalka · podzemní úkryt KPÚV)' },
      { value: 'Z1-24a',         label: 'A-1/24a/Z1 (Sazená – Váha · maskovaný s přístavbou)' },
      { value: 'Z2-25a',         label: 'A-1/25a/Z2 (Sazená – Mlýn · vestavěný v nároží)' },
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
  {
    key: 'hatchOpenDeg',
    label: 'Poklop šachty PAO (otočný na 2 pantech)',
    numeric: true,
    options: [
      { value: 0, label: 'Zavřený v osazení (0°)' },
      { value: 55, label: 'Pootevřený (55°)' },
      { value: 115, label: 'Otevřený (115°)' },
    ],
    showWhen: (st) => st.atypType === 'H-40-A120-PAO',
  },
];

// Volume-preserving 10% affine slope shear along X (for A-sikmy per KST 37-30984.pdf!)
function shearMeshSlopeX(mb, slopeRatio, xMinRef, keepBottomFlat = false) {
  if (!mb || !mb.faces.length) return mb;
  const work = keepBottomFlat ? splitMeshAtZPlanes(mb, [0.045, 0.32]) : mb;
  const out = new MeshBuilder(mb.eps || 1e-5);
  const mapV = ([x, y, z]) => {
    const dz = Math.max(0, (x - xMinRef) * slopeRatio);
    // Keep ONLY the flat printing base (Z=0 + bottom stamp <= 0.045 m) flat on the bed,
    // ramping continuously across [0.045 .. 0.32] (strictly below floor 0.50 m) to prevent wall fold-overs!
    if (keepBottomFlat) {
      if (z <= 0.045) return [x, y, z];
      if (z < 0.32) return [x, y, z + dz * ((z - 0.045) / (0.32 - 0.045))];
    }
    return [x, y, z + dz];
  };
  for (const [a, b, c] of work.faces) {
    const va = mapV(work.verts[a]), vb = mapV(work.verts[b]), vc = mapV(work.verts[c]);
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
  if (EXTRA_ATYP_TYPES.includes(userOpts.atypType)) {
    return computeLO37AtypExtraSpec(userOpts.atypType, userOpts);
  }
  const validTypes = ['A-sikmy', 'C-180', 'A-dvoupatrovy', 'K-pozorovatelna', 'H-40-A120', 'H-40-A120-PAO', 'A-160X', 'Brno-1-31'];
  const atypType = validTypes.includes(userOpts.atypType) ? userOpts.atypType : 'A-sikmy';
  const provedeni = userOpts.provedeni === 'Z' ? 'Z' : 'N';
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
  if (userOpts.lego) for (const k of Object.keys(equipment)) equipment[k] = false; // LEGO studs: vybavení na podlaze kolizní

  // --- Branch 1: A-180 šikmý (10 % sklon dle KST čj. 30.984/1937) ---
  if (atypType === 'A-sikmy') {
    const baseSpec = computeA180Spec({
      angleDeg: 180, provedeni, mode, scaleDenom, slopeMode: 'rovny',
      details, equipment, lego: !!userOpts.lego,
      doorOpenDeg: userOpts.doorOpenDeg, grilleOpenDeg: userOpts.grilleOpenDeg,
    });
    const slopeRatio = 0.10; // přesně max. 10 % dle výnosu čj. 30.984/1937!
    baseSpec.opts._slopeX = slopeRatio;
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

  // --- Branch 5: H-40/16/A-120 — dvě varianty téhož atypu (původní 1937 s otevřeným portálem / poválečná PAO se šachtou a poklopem) ---
  // Primární zdroj: archivní půdorys H-40/16 z r. 1937 (červeně štola 80/180, modře A-120N, zeleně ústí/šachta):
  //   - Varianta H-40-A120 (1937): štola 0,80 × 1,80 m pokračuje plynule v celém průřezu až k prostému otvoru vedle pravé střílny.
  //   - Varianta H-40-A120-PAO (poválečná PAO): končí svislou šachtou 80 × 80 cm zakrytou vodorovným ocelovým poklopem v osazení na 2 pantech.
  if (atypType === 'H-40-A120' || atypType === 'H-40-A120-PAO') {
    const isPao = atypType === 'H-40-A120-PAO';
    const hatchOpenDeg = isPao ? Math.max(0, Math.min(130, Number(userOpts.hatchOpenDeg) || 0)) : 0;
    const baseSpec = computeA180Spec({
      angleDeg: 120, provedeni: 'N', mode, scaleDenom,
      details, equipment, lego: !!userOpts.lego,
      doorOpenDeg: userOpts.doorOpenDeg, grilleOpenDeg: userOpts.grilleOpenDeg,
    });
    const outer = baseSpec.outerRing;
    const yRearOut = baseSpec.coords.yRearOut;
    const gap = 0.0015;
    const voidW = 0.80;
    const voidH = 1.80;
    const wallT = 0.24;
    const zFloor = 0.54;
    const zCeil = +(zFloor + voidH).toFixed(2); // 2.34 m (180 cm světlá výška; R238 0,68..2,24 m i pravý výdech 2,26 m volné)
    const zRoof = 2.48;                         // 14 cm strop štoly přísně pod hKorpus = 2,50 m
    const zShaftTop = 3.00;
    const yRear = yRearOut - gap;

    let idxRearRight = -1;
    for (let i = 0; i < outer.length; i++) {
      if (outer[i][0] > 0 && Math.abs(outer[i][1] - yRearOut) < 1e-6) {
        if (idxRearRight < 0 || outer[i][0] > outer[idxRearRight][0]) idxRearRight = i;
      }
    }
    const bevelPts = [];
    let xMaxFlank = -Infinity;
    for (const p of outer) {
      if (p[1] < -0.80 && p[0] > xMaxFlank) xMaxFlank = p[0];
    }
    for (let i = idxRearRight + 1; i < outer.length; i++) {
      const p = outer[i];
      if (p[1] > -1.75 || p[0] < outer[i - 1][0] - 0.005) break;
      bevelPts.push(p);
    }

    const xStartIn = -0.40;
    const xStartOut = +(xStartIn - wallT).toFixed(3); // -0.640
    const xCollarW = +(xMaxFlank + 0.005).toFixed(4); // 3.1918
    const xS3In = +(xMaxFlank + 0.213).toFixed(3);    // 3.400
    const wR = baseSpec.variant.wings.right;
    const yThroat = wR.embrOutXY[1] - wR.u[1] * baseSpec.dimsM.tSide * baseSpec.embrasure.dThroat;
    const yNorthOut = +(yThroat - 0.001).toFixed(3);  // -1.330 (strictly south of right embrasure 60deg firing fan)
    const yShaftN = +(yNorthOut - 0.22).toFixed(3);   // -1.550
    const yShaftS = +(yShaftN - voidW).toFixed(3);    // -2.350
    const yCollarS = +(yShaftS - wallT).toFixed(3);   // -2.590

    const contactPts = [[xStartOut, yRear]];
    const C1 = [outer[idxRearRight][0], yRear];
    contactPts.push(C1);
    const I1 = [+(outer[idxRearRight][0] + 0.22).toFixed(4), yRear];
    for (const p of bevelPts) {
      const cdx = p[0], cdy = p[1] - (-1.80), cL = Math.hypot(cdx, cdy) || 1;
      contactPts.push([p[0] + (cdx / cL) * gap * 1.6, p[1] + (cdy / cL) * gap * 1.6]);
    }
    contactPts.push([xCollarW, -1.75], [xCollarW, yNorthOut]);

    const I2 = [xS3In, yShaftS];
    const I3 = [xS3In, yShaftN];
    const dx2 = I2[0] - I1[0], dy2 = I2[1] - I1[1], len2 = Math.hypot(dx2, dy2) || 1;
    const nx2 = dy2 / len2, ny2 = -dx2 / len2;
    const miter12 = (d) => {
      const y = yRear - d;
      return [I1[0] + (d - (y - I1[1]) * ny2) / nx2, y];
    };
    const miter23 = (d) => {
      const x = xS3In + d;
      return [x, I1[1] + (d - (x - I1[0]) * nx2) / ny2];
    };

    const V1 = miter12(voidW);
    const V2 = miter23(voidW);
    const V_shS = [xS3In + voidW, yShaftS];
    const V3 = [xS3In + voidW, yShaftN];
    const O1 = miter12(voidW + wallT);
    const O2 = miter23(voidW + wallT);
    const xOuterE = +(xS3In + voidW + wallT).toFixed(3); // 4.440
    const E_colS = [xOuterE, yCollarS];
    const O3 = [xOuterE, yNorthOut];
    const portalNW = [xS3In, yNorthOut];
    const portalNE = [xS3In + voidW, yNorthOut];

    // Original 1937 open north portal polygons (constant 80×180 cross-section continuing straight out at yNorthOut!)
    const outerOpenCCW = ensureCCW([
      [xStartOut, yRear],
      [xStartOut, yRear - voidW - wallT],
      O1, O2, E_colS, O3,
      portalNE, portalNW,
      ...contactPts.slice(1).reverse(),
      [xStartIn, yRear],
    ]);
    const voidOpenCCW = ensureCCW([
      [xStartIn, yRear],
      [xStartIn, yRear - voidW],
      V1, V2, portalNE, portalNW,
      I2, I1, C1,
    ]);
    const outerWallOpenCCW = ensureCCW([
      [xStartOut, yRear],
      [xStartOut, yRear - voidW - wallT],
      O1, O2, E_colS, O3,
      portalNE, V2, V1,
      [xStartIn, yRear - voidW],
      [xStartIn, yRear],
    ]);
    const innerWallOpenCCW = ensureCCW([
      ...contactPts.slice(1),
      portalNW,
      I2,
      I1,
    ]);

    // Postwar PAO vertical shaft polygons (with concrete rebate step + 2 east hinge pockets!)
    const outerCCW = ensureCCW([
      [xStartOut, yRear],
      [xStartOut, yRear - voidW - wallT],
      O1, O2, E_colS, O3,
      ...contactPts.slice(1).reverse(),
      [xStartIn, yRear],
    ]);
    const voidFullCCW = ensureCCW([
      [xStartIn, yRear],
      [xStartIn, yRear - voidW],
      V1, V2, V_shS, V3,
      I3, I2, I1, C1,
    ]);
    const tunnelVoidCCW = ensureCCW([
      [xStartIn, yRear],
      [xStartIn, yRear - voidW],
      V1, V2, V_shS,
      I2, I1, C1,
    ]);
    const shaftHoleCCW = ensureCCW([I2, V_shS, V3, I3]);
    const wallsCCW = ensureCCW([
      [xStartOut, yRear],
      [xStartOut, yRear - voidW - wallT],
      O1, O2, E_colS, O3,
      ...contactPts.slice(1).reverse(),
      I1, I2, I3, V3, V_shS, V2, V1,
      [xStartIn, yRear - voidW],
      [xStartIn, yRear],
    ]);
    const collarOuterCCW = ensureCCW([
      [xCollarW, yCollarS],
      E_colS,
      O3,
      [xCollarW, yNorthOut],
      [xCollarW, -1.75],
    ]);
    const mainRoofTopCCW = ensureCCW([
      [xStartOut, yRear],
      [xStartOut, yRear - voidW - wallT],
      O1, O2, E_colS,
      [xCollarW, yCollarS],
      [xCollarW, -1.75],
      ...contactPts.slice(1, -2).reverse(),
      [xStartIn, yRear],
    ]);

    // PAO recessed seat (rantl osazení) & 2 printable east hinges (stays strictly inside collarOuterCCW!)
    const hatchThick = +Math.max(0.060, Math.min(0.088, 1.45 / mmPerM)).toFixed(4);
    const rebateW = +Math.max(0.055, Math.min(0.075, 1.45 / mmPerM)).toFixed(4);
    const zRebateSeat = +(zShaftTop - hatchThick).toFixed(4);
    const pinR = +Math.max(0.022, Math.min(0.032, 0.45 / mmPerM)).toFixed(4);
    const clearR = +Math.max(0.007, Math.min(0.014, 0.20 / mmPerM)).toFixed(4);
    const clearXY = +Math.max(0.008, 0.28 / mmPerM).toFixed(4);
    const boreR = +(pinR + clearR).toFixed(4);
    const rx0 = +(xS3In - rebateW).toFixed(4);
    const rx1 = +(xS3In + voidW + rebateW).toFixed(4);
    const ry0 = +(yShaftS - rebateW).toFixed(4);
    const ry1 = +(yShaftN + rebateW).toFixed(4);
    const xHinge = +(rx1 + boreR * 1.25).toFixed(4);
    const zHinge = +(zRebateSeat + hatchThick * 0.56).toFixed(4);
    const pocketD = +Math.min(0.118, Math.max(0.078, boreR * 2.55)).toFixed(4);
    const pHalfY = +Math.max(0.068, Math.min(0.088, 1.45 / mmPerM)).toFixed(4);
    const hingeYs = [-2.14, -1.76];
    const rebatePocketCCW = ensureCCW([
      [rx0, ry0],
      [rx1, ry0],
      [rx1, hingeYs[0] - pHalfY], [rx1 + pocketD, hingeYs[0] - pHalfY],
      [rx1 + pocketD, hingeYs[0] + pHalfY], [rx1, hingeYs[0] + pHalfY],
      [rx1, hingeYs[1] - pHalfY], [rx1 + pocketD, hingeYs[1] - pHalfY],
      [rx1 + pocketD, hingeYs[1] + pHalfY], [rx1, hingeYs[1] + pHalfY],
      [rx1, ry1],
      [rx0, ry1],
    ]);

    const stola = {
      isPao, hatchOpenDeg,
      gap, voidW, voidH, wallT,
      zFloor, zCeil, zRoof, zShaftTop,
      yRear, yRearOuter: +(yRear - voidW - wallT).toFixed(4),
      xStartIn, xStartOut, xCollarW, xS3In, xOuterE,
      yShaftS, yShaftN, yCollarS, yNorthOut,
      I0: [xStartIn, yRear], I1, I2, I3,
      V1, V2, V_shS, V3,
      O1, O2, E_colS, O3,
      portalNW, portalNE,
      outerOpenCCW, voidOpenCCW, outerWallOpenCCW, innerWallOpenCCW,
      outerCCW, voidFullCCW, tunnelVoidCCW, shaftHoleCCW,
      wallsCCW, collarOuterCCW, mainRoofTopCCW,
      rebate: { rx0, rx1, ry0, ry1, rebateW, hatchThick, zRebateSeat, pinR, clearR, clearXY, xHinge, zHinge, pocketD, pHalfY, hingeYs, rebatePocketCCW },
      ventPipe: {
        x: +(xOuterE - 0.18).toFixed(3),
        y: +(yCollarS + 0.12).toFixed(3),
        r: 0.14,
        z0: zShaftTop + 0.002,
        z1: +(zShaftTop + 0.92).toFixed(3),
      },
      door: {
        x0: +(xS3In + voidW - 0.075).toFixed(3),
        x1: +(xS3In + voidW - 0.020).toFixed(3),
        y0: +(yShaftS - 0.76).toFixed(3),
        y1: +(yShaftS - 0.04).toFixed(3),
        z0: zFloor + 0.002,
        z1: +(zFloor + 1.352).toFixed(3),
      },
      centerline: isPao ? [
        [0, yRear + 0.10],
        [0, yRear - voidW / 2],
        [(I1[0] + V1[0]) / 2, yRear - voidW / 2],
        [xS3In + voidW / 2, (I2[1] + V2[1]) / 2],
        [xS3In + voidW / 2, (yShaftS + yShaftN) / 2],
      ] : [
        [0, yRear + 0.10],
        [0, yRear - voidW / 2],
        [(I1[0] + V1[0]) / 2, yRear - voidW / 2],
        [xS3In + voidW / 2, (I2[1] + V2[1]) / 2],
        [xS3In + voidW / 2, yNorthOut + 0.15],
      ],
    };
    return {
      ...baseSpec,
      id: isPao ? 'h-40-a120-pao' : 'h-40-a120',
      engine: 'lo37-atyp',
      atypType,
      baseSpec,
      stola,
      name: isPao
        ? `H-40/16/A-120 (Sušice–Kašperské Hory · štola 80/180) poválečná PAO`
        : `H-40/16/A-120 (Sušice–Kašperské Hory · štola 80/180)`,
      opts: { ...baseSpec.opts, atypType, hatchOpenDeg },
      variant: { id: isPao ? 'H-40/16/A-120 PAO' : 'H-40/16/A-120', angleDeg: 120 },
    };
  }

  // --- Branch 2: LI/27/A-140Z dvoupatrový inundační atyp (most přes Moravu · 4× střílna K · bez uší) ---
  // Přesné rozměry dle zaměření T. Svobody (docs/plany/li-27-a140z/plan-ropiky.jpg):
  //   - čelo 5,20 m bez ochranných uší, úhel střílen 140° (±70° od +Y), stěny 0,80 m (Z) / 0,65 m (N)
  //   - základová deska 0,50 m (-260..-210) + dolní bojové patro 1,85 m (-210..-25, 2× střílna K na -80 = z 1,80 m, BEZ vchodu!)
  //   - mezipatrová deska 0,25 m (-25..0) s průlezem 65×80 cm a ocelovým žebříkem v LEVÉ střelecké místnosti
  //   - horní bojové patro 2,00 m (0..+200, 2× střílna K na +130 = z 3,90 m) se vstupem POUZE nahoře přes inundační šachtu 130×135 cm:
  //     mříž R238 (panty vlevo, dovnitř), chodbička s R241A + nasáváním ventilátoru proti vchodu, vpravo dveře R239 (panty vpravo, dovnitř)!
  //   - stropnice 1,06 m (Z, celkem 5,66 m = 260+306 cm) / 0,70 m (N, celkem 5,30 m)
  if (atypType === 'A-dvoupatrovy') {
    const isZ = provedeni === 'Z';
    const tWall = isZ ? 0.80 : 0.65;
    const tFront = tWall, tSide = tWall, tRear = tWall;
    const hBase = 0.50;
    const hLower = 1.85;
    const tMidSlab = 0.25;
    const hUpper = 2.00;
    const hRoof = isZ ? 1.06 : 0.70;
    const rRoof = 0.34;
    const zLowerFloor = hBase;                          // 0.50 m (-210 cm)
    const zLowerCeil  = zLowerFloor + hLower;           // 2.35 m (-25 cm)
    const zUpperFloor = zLowerCeil + tMidSlab;          // 2.60 m (±0 cm)
    const hKorpus     = zUpperFloor + hUpper;           // 4.60 m (+200 cm)
    const hTotal      = +(hKorpus + hRoof).toFixed(2);  // 5.66 m (Z) / 5.30 m (N)
    const zEmbrLower  = zLowerFloor + 1.30;             // 1.80 m (-80 cm)
    const zEmbrUpper  = zUpperFloor + 1.30;             // 3.90 m (+130 cm)

    // Exact A-140 earless 6-facet outer polygon (front wall 5.20 m, flank walls perpendicular to ±70° firing axes!)
    const ang70 = (70 * Math.PI) / 180;
    const s70 = Math.sin(ang70), c70 = Math.cos(ang70); // 0.93969, 0.34202
    const frontHalf = 2.60; // 5.20 m straight front wall facing railway bridge pier!
    const flankLen = 2.08;
    const xFlankEnd = +(frontHalf + c70 * flankLen).toFixed(3); // 3.311 m -> wBody = 6.62 m
    const yFlankEnd = +(-s70 * flankLen).toFixed(3);            // -1.955 m
    const yRearBodyOut = -(tFront + 2.25 + tRear);              // -3.85 m (Z) / -3.55 m (N)
    const rearHalf = 1.92;
    const shaftW = 1.30, shaftD = 1.35, shaftWall = 0.25;       // Velká inundační šachta 130×135 cm!
    const yRearExtOut = +(yRearBodyOut - shaftD).toFixed(3);    // -5.20 m (Z)

    const rawBodyOuter = ensureCCW([
      [-rearHalf,  yRearBodyOut],
      [+rearHalf,  yRearBodyOut],
      [+xFlankEnd, yFlankEnd],
      [+frontHalf, 0.00],
      [-frontHalf, 0.00],
      [-xFlankEnd, yFlankEnd],
    ]);
    const bodyCornerRadii = [0.24, 0.24, 0.26, 0.22, 0.22, 0.26];
    const bodyOuterRing = roundPolygonCorners(rawBodyOuter, bodyCornerRadii, 3);
    const roomPolyCCW = insetPolygonCCW(rawBodyOuter, tWall);

    // 4× Stepped embrasures K (2 in lower combat floor at z=1.80 m, 2 in upper combat floor at z=3.90 m!)
    const midFlankL = [-(frontHalf + xFlankEnd) / 2, yFlankEnd / 2];
    const midFlankR = [+(frontHalf + xFlankEnd) / 2, yFlankEnd / 2];
    const mkEmbr2P = (id, side, zAxis, level) => {
      const sgn = side === 'L' ? -1 : +1;
      const fireDir = [sgn * s70, c70];
      const outXY = side === 'L' ? midFlankL : midFlankR;
      const inXY = [outXY[0] - fireDir[0] * tWall, outXY[1] - fireDir[1] * tWall];
      return {
        id, side, level, outXY, inXY, fireDir, z: zAxis, wallT: tWall,
        concreteOuterW: 0.80, concreteOuterH: 0.56, innerW: 0.54, innerH: 0.42,
        steps: [
          { d: 0.00, w: 0.72, h: 0.48 },
          { d: 0.26, w: 0.52, h: 0.36 },
          { d: 0.54, w: 0.34, h: 0.25 },
          { d: 0.80, w: 0.18, h: 0.15 },
        ],
      };
    };
    const embrasures = [
      mkEmbr2P('K-L-horni', 'L', zEmbrUpper, 'upper'),
      mkEmbr2P('K-R-horni', 'R', zEmbrUpper, 'upper'),
      mkEmbr2P('K-L-dolni', 'L', zEmbrLower, 'lower'),
      mkEmbr2P('K-R-dolni', 'R', zEmbrLower, 'lower'),
    ];

    const yFrontIn = -tFront;
    const yRearIn  = yRearBodyOut + tRear;
    const ySpN     = yFrontIn - 1.00; // 1,00 m front corridor between front wall & splinter wall
    const ySpS     = ySpN - 0.50;     // 0,50 m central splinter wall (vestibule depth = 0,75 m!)
    const yUwing   = ySpN + 0.25;     // short U-niche wing cheeks flanking R244 + R241A
    const xBafL    = -0.74;           // left outer face of solid left return wall & central baffle
    const xVestL   = -0.42;           // left inner wall of vestibule (recessed for left-hinged R238!)
    const xVestR   = +0.36;           // right inner wall of vestibule (R239 inner doorway!)
    const xR239Room = +0.58;          // right outer face of R239 doorway wall (0,22 m thick)
    const doorX = 0.00;               // centered rear entrance opening & inundation shaft
    const doorOuterW = 0.65, doorOuterH = 1.52, doorOuterSillZ = zUpperFloor + 0.10; // Vstup POUZE v horním patře!
    const doorInnerW = 0.60, doorInnerH = 1.48, doorInnerSillZ = zUpperFloor + 0.10; // Pancéřové dveře R239 vpravo!

    // Monolithic concrete room & vestibule polygons matching docs/plany/li-27-a140z/plan-ropiky.jpg:
    //  - UPPER FLOOR: upperRoomPolyCCW + upperVestPolyCCW (solid left return wall, R241A+intake straight ahead, R239 right!)
    //  - LOWER FLOOR: lowerRoomPolyCCW (coaxial central splinter wall + solid left return wall, open right rear alcove, NO entrance!)
    const baseRoom = roomPolyCCW;
    const upperRoomPolyCCW = ensureCCW([
      baseRoom[0],
      [xBafL,     yRearIn],
      [xBafL,     yUwing],
      [-0.44,     yUwing],
      [-0.44,     ySpN],
      [+0.36,     ySpN],
      [+0.36,     yUwing],
      [xR239Room, yUwing],
      [xR239Room, yRearIn],
      baseRoom[1],
      baseRoom[2],
      baseRoom[3],
      baseRoom[4],
      baseRoom[5],
    ]);
    const upperVestPolyCCW = ensureCCW([
      [xVestL, yRearIn],
      [xVestR, yRearIn],
      [xVestR, ySpS],
      [xVestL, ySpS],
    ]);
    const lowerRoomPolyCCW = ensureCCW([
      baseRoom[0],
      [xBafL,     yRearIn],
      [xBafL,     yUwing],
      [-0.44,     yUwing],
      [-0.44,     ySpN],
      [+0.36,     ySpN],
      [+0.36,     yUwing],
      [xR239Room, yUwing],
      [xR239Room, ySpS],
      [xVestL,    ySpS],
      [xVestL,    yRearIn],
      baseRoom[1],
      baseRoom[2],
      baseRoom[3],
      baseRoom[4],
      baseRoom[5],
    ]);

    // Entrance loophole R241A (opposite entrance on right half of splinter wall) + ventilator fresh-air intake (left half)
    const entrEmbr = {
      xVest: +0.13, xRoom: +0.16, z: zUpperFloor + 1.25,
      outerW: 0.32, outerH: 0.34, innerW: 0.24, innerH: 0.28,
      steps: [
        { d: 0.00, w: 0.30, h: 0.32 },
        { d: 0.32, w: 0.22, h: 0.25 },
        { d: 0.64, w: 0.14, h: 0.20 },
        { d: 0.86, w: 0.09, h: 0.16 },
      ],
    };
    const ventIntake = {
      x: -0.22, z: zUpperFloor + 1.00,
      outerW: 0.22, outerH: 0.22, innerW: 0.20, innerH: 0.20,
    };

    // Rectangular floor hatch 65×80 cm in the LEFT (-X) casemate rear corner (per HORNÍ PATRO & ŘEZ A-A'!)
    const hatch = { x0: -1.43, y0: yRearIn + 0.10, x1: -0.78, y1: yRearIn + 0.90 };
    // Rear-positioned periscopes R246 (per T. Svoboda field note!)
    const periscopes = [
      { x: -1.45, y: yFrontIn - 1.10, r: Math.max(0.075, 0.65 / mmPerM) },
      { x: +1.45, y: yFrontIn - 1.10, r: Math.max(0.075, 0.65 / mmPerM) },
    ];
    const pins = {
      r: Math.min(0.11, Math.max(0.08, 0.9 / mmPerM)),
      h: Math.min(0.22, Math.max(0.14, 2.0 / mmPerM)),
      clearR: 0.20 / mmPerM, // (Vilda 18.12. 17:02) univerzální pravidlo: radiální vůle ~0,2 mm vytištěno
      clearH: 0.30 / mmPerM,
      list: [
        { x: -1.85, y: -tFront * 0.50 },
        { x: +1.85, y: -tFront * 0.50 },
        { x: -1.35, y: yRearBodyOut + tRear * 0.50 },
        { x: +1.35, y: yRearBodyOut + tRear * 0.50 },
      ],
    };
    const wBody = +(2 * xFlankEnd).toFixed(2);
    const wInt  = +(wBody - 2 * tWall).toFixed(2);
    const dBody = +(-yRearBodyOut).toFixed(2);
    const dTotal = +(-yRearExtOut).toFixed(2);
    const dInt = +(yFrontIn - yRearIn).toFixed(2);
    const crew = {
      count: 8,
      positions: [
        { role: 'střelec horní vlevo',     pose: 'gunner',     x: -1.62, y: -1.38, z: zUpperFloor, facing: Math.PI - 0.35 },
        { role: 'střelec horní vpravo',    pose: 'gunner',     x: +1.62, y: -1.38, z: zUpperFloor, facing: 0.35 },
        { role: 'velitel — horní patro',   pose: 'commander',  x: -0.75, y: -1.15, z: zUpperFloor, facing: Math.PI / 2 },
        { role: 'sluha ventilátoru R244',  pose: 'ventilator', x: +0.75, y: -1.15, z: zUpperFloor, facing: -Math.PI / 2 },
        { role: 'střelec dolní vlevo',     pose: 'gunner',     x: -1.62, y: -1.38, z: zLowerFloor, floor: 'lower', facing: Math.PI - 0.35 },
        { role: 'střelec dolní vpravo',    pose: 'gunner',     x: +1.62, y: -1.38, z: zLowerFloor, floor: 'lower', facing: 0.35 },
        { role: 'nabíječ dolní vlevo',     pose: 'loader',     x: -0.95, y: -1.45, z: zLowerFloor, floor: 'lower', facing: Math.PI - 0.2 },
        { role: 'nabíječ dolní vpravo',    pose: 'loader',     x: +0.95, y: -1.45, z: zLowerFloor, floor: 'lower', facing: 0.2 },
      ],
    };

    const doorsRecommended = scaleDenom <= 100;
    const doorMetrics = computeDoorHingeMetrics(mmPerM);
    const wallClr = Math.max(0.055, doorMetrics.rIn + 0.015);
    const doors = {
      metrics: doorMetrics,
      pivotR: doorMetrics.pivotR,
      socketClearR: doorMetrics.socketClearR,
      barR: doorMetrics.barR,
      // R238 entry lattice grille: hinges on LEFT (-X) jamb in doorway, recessed ≥ 10 cm behind outer rear wall face, opens INWARD (+Y)!
      r238Pivot: {
        x: doorX - doorOuterW / 2 - 0.015,
        y: yRearBodyOut + Math.max(wallClr, 0.10),
        zBot: doorOuterSillZ + 0.015,
        zTop: doorOuterSillZ + doorOuterH - 0.015,
        leafW: doorOuterW - 0.05,
        anchorDir: [-1, 0],
        anchorReach: Math.max(doorMetrics.rOut + 0.05, 0.16),
        closedAngle: 0,
        swingSign: +1,
      },
      // R239 armored door on RIGHT side of vestibule: hinges on RIGHT (yRearIn rear wall) jamb, opens INWARD (+X)!
      r239Pivot: {
        x: xR239Room + wallClr,
        y: yRearIn + wallClr,
        zBot: doorInnerSillZ + 0.015,
        zTop: doorInnerSillZ + doorInnerH - 0.015,
        leafW: doorInnerW - 0.04,
        anchorDir: [0, -1],
        anchorReach: wallClr + 0.08,
        closedAngle: +Math.PI / 2,
        swingSign: -1,
        handleSide: +1,
      },
    };
    const grilleOpenDeg = Math.max(0, Math.min(90, Number(userOpts.grilleOpenDeg) || 0));
    const doorOpenDeg   = Math.max(0, Math.min(90, Number(userOpts.doorOpenDeg)   || 0));

    return {
      id: 'lo37-atypy',
      engine: 'lo37-atyp',
      atypType,
      name: `LO vz. 37 — LI/27/A-140${provedeni} dvoupatrový (inundační · 4 střílny)`,
      scaleDenom, mmPerM,
      opts: { mode, scaleDenom, provedeni, atypType, details, equipment, lego: !!userOpts.lego, grilleOpenDeg, doorOpenDeg },
      dimsM: {
        wEars: wBody, wBody, wInt, dTotal, dBody, dInt,
        tFront, tSide, tRear, hFloor: zUpperFloor, hBase, hLower, tMidSlab, hInt: hUpper, hRoof, hKorpus, hTotal, rRoof,
        zLowerFloor, zLowerCeil, zUpperFloor, zEmbrLower, zEmbrUpper,
        doorOuterW, doorOuterH, doorOuterSillZ, doorInnerW, doorInnerH, doorInnerSillZ, shaftW, shaftD, shaftWall,
      },
      dimsMm: {
        wEars: +(wBody * mmPerM).toFixed(1), wBody: +(wBody * mmPerM).toFixed(1), wInt: +(wInt * mmPerM).toFixed(1),
        dTotal: +(dTotal * mmPerM).toFixed(1), dInt: +(dInt * mmPerM).toFixed(1),
        tFront: +(tFront * mmPerM).toFixed(1), tSide: +(tSide * mmPerM).toFixed(1), tRear: +(tRear * mmPerM).toFixed(1),
        hFloor: +(zUpperFloor * mmPerM).toFixed(1), hInt: +(hUpper * mmPerM).toFixed(1), hRoof: +(hRoof * mmPerM).toFixed(1),
        hKorpus: +(hKorpus * mmPerM).toFixed(1), hTotal: +(hTotal * mmPerM).toFixed(1),
        doorOuterW: +(doorOuterW * mmPerM).toFixed(1), doorOuterH: +(doorOuterH * mmPerM).toFixed(1),
      },
      coords: {
        frontHalf, xFlankEnd, yFlankEnd, yFrontOut: 0, yFrontIn, yRearIn, yRearBodyOut, yRearExtOut, rearHalf, doorX,
        ySpN, ySpS, yUwing, xBafL, xVestL, xVestR, xR239Room,
      },
      hatch, rawBodyOuter, bodyCornerRadii, bodyOuterRing, roomPolyCCW,
      upperRoomPolyCCW, upperVestPolyCCW, lowerRoomPolyCCW,
      entrEmbr, ventIntake, embrasures, periscopes, pins, crew, doors,
      warnings: [], doorsRecommended,
      variant: { id: 'A-dvoupatrovy', angleDeg: 140 },
    };
  }

  // --- Branch 2b: 5/1242/A-160 X (Vranov nad Dyjí · zeslabená 2P · vstup pod levou střílnou · sání na stropnici) ---
  // Primární zdroj: data/kst/LO-III-5-1242.pdf (Ludvík & Špinar 1991 / Janoušek) + docs/zdroje/a-160x/README.md:
  //   - A-160 půdorys (osy střílen 160° / +10° vpřed, rovné čelo šířky 7,15 m, hloubka 3,20 m)
  //   - Zeslabené stěny (X / Y): čelo 0,50 m, boky 0,55 m, týl 0,40 m, stropnice 0,40 m
  //   - Dolní patro (1,90 m): vstup zleva pod levou střílnou, středová schodišťová šachta (127×60 cm), zadní komora "K"
  //   - Mezipatrová deska 0,19 m, horní bojové patro (2,00 m): 2× střílna pro lafetu 38, 2× R246, 2× jímka,
  //     ohrazení schodiště (stěny 0,19 m), BEZ vchodové střílny a BEZ granátového skluzu
  //   - Stropnice 0,40 m s atypickým nasáváním vzduchu na stropnici
  if (atypType === 'A-160X') {
    const tFront = 0.50, tSide = 0.55, tRear = 0.40;
    const hBase = 0.30;
    const hLower = 1.90;
    const tMidSlab = 0.19;
    const hUpper = 2.00;
    const hRoof = 0.40;
    const rRoof = 0.18;
    const zLowerFloor = hBase;                  // 0.30 m
    const zLowerCeil  = zLowerFloor + hLower;   // 2.20 m (= zSplit)
    const zUpperFloor = zLowerCeil + tMidSlab;  // 2.39 m
    const hKorpus     = zUpperFloor + hUpper;   // 4.39 m
    const hTotal      = +(hKorpus + hRoof).toFixed(2); // 4.79 m
    const zEmbrUpper  = zUpperFloor + 1.30;     // 3.69 m

    const betaRad = (10 * Math.PI) / 180;
    const cb = Math.cos(betaRad), sb = Math.sin(betaRad);
    const uR = [cb, sb], wR = [sb, -cb];
    const uL = [-cb, sb], wL = [-sb, -cb];

    const wEars = 7.15;
    const halfWEars = wEars / 2; // 3.575 m
    const dInt = 2.30;
    const dTotal = +(tFront + dInt + tRear).toFixed(2); // 3.20 m
    const yFrontOut = 0.00;
    const yFrontIn  = -tFront; // -0.50 m
    const yRearIn   = -(tFront + dInt); // -2.80 m
    const yRearOut  = -dTotal; // -3.20 m

    const halfFrontIn = 2.16;
    const sSideLen = 1.50;
    const xRearFlatIn = 1.32;
    const pFrontInR = [+halfFrontIn, yFrontIn];
    const pSideRearInR = [+(halfFrontIn + sSideLen * sb).toFixed(3), +(yFrontIn - sSideLen * cb).toFixed(3)];
    const pRearInR = [xRearFlatIn, yRearIn];
    const pRearInL = [-xRearFlatIn, yRearIn];
    const pSideRearInL = [-pSideRearInR[0], pSideRearInR[1]];
    const pFrontInL = [-halfFrontIn, yFrontIn];

    const roomPolyCCW = ensureCCW([
      pRearInL, pRearInR, pSideRearInR, pFrontInR, pFrontInL, pSideRearInL,
    ]);
    const upperRoomPolyCCW = roomPolyCCW;

    // Outer side wall line (offset outward by tSide along uR)
    const sideOutPtR = [pFrontInR[0] + tSide * uR[0], pFrontInR[1] + tSide * uR[1]];
    const tEarRearR = (yFrontIn - sideOutPtR[1]) / wR[1];
    const earRootRearR = [+(sideOutPtR[0] + tEarRearR * wR[0]).toFixed(3), yFrontIn];
    // Outer rear bevel line (offset outward by tRear from [pSideRearInR, pRearInR])
    const bdx = pRearInR[0] - pSideRearInR[0], bdy = pRearInR[1] - pSideRearInR[1];
    const bLen = Math.hypot(bdx, bdy);
    const bOutN = [-bdy / bLen, bdx / bLen]; // outward normal of right rear bevel
    const bevOut0 = [pSideRearInR[0] + tRear * bOutN[0], pSideRearInR[1] + tRear * bOutN[1]];
    const bevOut1 = [pRearInR[0]     + tRear * bOutN[0], pRearInR[1]     + tRear * bOutN[1]];
    const intersectLines2D = (a0, a1, b0, b1) => {
      const den = (a0[0] - a1[0]) * (b0[1] - b1[1]) - (a0[1] - a1[1]) * (b0[0] - b1[0]);
      const t = ((a0[0] - b0[0]) * (b0[1] - b1[1]) - (a0[1] - b0[1]) * (b0[0] - b1[0])) / den;
      return [+(a0[0] + t * (a1[0] - a0[0])).toFixed(3), +(a0[1] + t * (a1[1] - a0[1])).toFixed(3)];
    };
    const sideOutEndPtR = [sideOutPtR[0] + 3 * wR[0], sideOutPtR[1] + 3 * wR[1]];
    const sideOutRearR = intersectLines2D(sideOutPtR, sideOutEndPtR, bevOut0, bevOut1);
    const rearCornerOutR = intersectLines2D([-10, yRearOut], [10, yRearOut], bevOut0, bevOut1);
    const earTipFrontR = [halfWEars, yFrontOut];
    const earTipRearR = [halfWEars, yFrontIn];

    const rawBodyOuter = ensureCCW([
      [-rearCornerOutR[0], rearCornerOutR[1]],
      rearCornerOutR,
      sideOutRearR,
      earRootRearR,
      earTipRearR,
      earTipFrontR,
      [-earTipFrontR[0], earTipFrontR[1]],
      [-earTipRearR[0],  earTipRearR[1]],
      [-earRootRearR[0], earRootRearR[1]],
      [-sideOutRearR[0], sideOutRearR[1]],
    ]);
    const bodyCornerRadii = [0.22, 0.22, 0.22, 0.10, 0.20, 0.20, 0.20, 0.20, 0.10, 0.22];
    const rawGrassOuter = ensureCCW([
      [-rearCornerOutR[0], rearCornerOutR[1]],
      rearCornerOutR,
      sideOutRearR,
      [earRootRearR[0], yFrontOut],
      [-earRootRearR[0], yFrontOut],
      [-sideOutRearR[0], sideOutRearR[1]],
    ]);
    const grassCornerRadii = [0.22, 0.22, 0.22, 0.22, 0.22, 0.22];
    const bodyOuterRing = roundPolygonCorners(rawBodyOuter, bodyCornerRadii, 3);
    const wBody = +(2 * sideOutRearR[0]).toFixed(2);
    const wInt = +(2 * pSideRearInR[0]).toFixed(2);

    // 2× main stepped embrasures (left & right casemate, upper combat floor at z = 3.69 m)
    const sEmbr = 0.75;
    const mkEmbr160 = (id, side) => {
      const sgn = side === 'L' ? -1 : +1;
      const pIn0 = side === 'L' ? pFrontInL : pFrontInR;
      const wDir = side === 'L' ? wL : wR;
      const uDir = side === 'L' ? uL : uR;
      const inXY = [+(pIn0[0] + sEmbr * wDir[0]).toFixed(3), +(pIn0[1] + sEmbr * wDir[1]).toFixed(3)];
      const outXY = [+(inXY[0] + tSide * uDir[0]).toFixed(3), +(inXY[1] + tSide * uDir[1]).toFixed(3)];
      return {
        id, side, level: 'upper', outXY, inXY, fireDir: uDir, z: zEmbrUpper, wallT: tSide,
        concreteOuterW: 0.76, concreteOuterH: 0.54, innerW: 0.50, innerH: 0.40,
        steps: [
          { d: 0.00, w: 0.68, h: 0.46 },
          { d: 0.18, w: 0.48, h: 0.34 },
          { d: 0.36, w: 0.30, h: 0.23 },
          { d: 0.55, w: 0.16, h: 0.14 },
        ],
      };
    };
    const embrasures = [mkEmbr160('K-L', 'L'), mkEmbr160('K-R', 'R')];

    // Lower entrance extends the 65 cm corridor straight out along -X through the left side wall!
    const yDoorC = -1.04;
    const sDoorIn = (-yDoorC + yFrontIn) / cb;
    const doorInXY = [+(pFrontInL[0] + sDoorIn * wL[0]).toFixed(3), yDoorC];
    const sDoorOut = (-yDoorC + yFrontIn) / cb;
    const doorOutXY = [+(-earRootRearR[0] + sDoorOut * wL[0]).toFixed(3), yDoorC];
    const doorOuterW = 0.62, doorOuterH = 1.60, doorOuterSillZ = zLowerFloor + 0.10;
    const doorInnerW = 0.60, doorInnerH = 1.50, doorInnerSillZ = zLowerFloor + 0.15;
    const lowerDoor = {
      outXY: doorOutXY,
      inXY: doorInXY,
      dirOut: uL,
      w: doorOuterW,
      h: doorOuterH,
      sillZ: doorOuterSillZ,
    };

    // Green shaft (127 × 65 cm) RIGHT AGAINST the front inner wall (y = -1.15 .. -0.50 m)!
    const hatch = { x0: -0.60, y0: -1.15, x1: 0.67, y1: -0.502 };
    // Thick wide hollow central chimney (40 cm toward rear wall, wide flue 103 × 20 cm) + Π-arms + ventilator moved right
    const stairWalls = {
      xL0: -0.60, xL1: -0.41,
      xR0: +0.74, xR1: +0.93,
      yFront: -1.15, yChimRear: -1.55, yArmRear: -1.90,
      ventX: +0.48,
      chimneyOuterCCW: ensureCCW([[-0.60, -1.55], [+0.93, -1.55], [+0.93, -1.15], [-0.60, -1.15]]),
      flueHoleCW: ensureCW([[-0.35, -1.45], [+0.68, -1.45], [+0.68, -1.25], [-0.35, -1.25]]),
    };
    // Lower room polygon: ONLY the straight 65 cm box-shaped corridor from left entrance directly into the shaft
    const sLow0 = 0.02, sLow1 = 0.80;
    const pLowIn0 = [+(pFrontInL[0] + sLow0 * wL[0]).toFixed(3), +(pFrontInL[1] + sLow0 * wL[1]).toFixed(3)];
    const pLowIn1 = [+(pFrontInL[0] + sLow1 * wL[0]).toFixed(3), +(pFrontInL[1] + sLow1 * wL[1]).toFixed(3)];
    const lowerRoomPolyCCW = ensureCCW([
      pLowIn1,
      [-0.60, -1.15],
      [+0.67, -1.15],
      [+0.67, -0.502],
      pLowIn0,
    ]);

    // Exhaust vents (výdechy ventilace) on both rear bevels + fume collector hoods (lapače zplodin) above both MG embrasures
    const mkExhaust = (side) => {
      const sgn = side < 0 ? -1 : +1;
      const p0 = side < 0 ? pSideRearInL : pSideRearInR;
      const p1 = side < 0 ? pRearInL : pRearInR;
      const dx = p1[0] - p0[0], dy = p1[1] - p0[1], len = Math.hypot(dx, dy);
      const nx = side < 0 ? -dy / len : dy / len;
      const ny = side < 0 ? dx / len : -dx / len;
      const t = 0.28;
      const ix = +(p0[0] + t * dx).toFixed(3), iy = +(p0[1] + t * dy).toFixed(3);
      return {
        side,
        inXY: [ix, iy],
        outXY: [+(ix + nx * tRear).toFixed(3), +(iy + ny * tRear).toFixed(3)],
        nx, ny,
        z: zUpperFloor + 1.55,
        r: 0.08,
      };
    };
    const exhaustVents = [mkExhaust(-1), mkExhaust(+1)];

    const periscopes = [
      { id: 'R246-L', x: -1.55, y: -1.05, r: 0.09 },
      { id: 'R246-R', x: +1.55, y: -1.05, r: 0.09 },
    ];
    const ventHood = { x: +0.16, y: -1.35, w: 0.52, d: 0.42, hConcrete: 0.0, hPipe: 0.0, rPipe: 0.08 };
    const jimky = [
      { x0: -1.75, y0: -1.55, x1: -1.35, y1: -1.25 },
      { x0: +1.35, y0: -1.55, x1: +1.75, y1: -1.25 },
    ];
    const pins = {
      r: 0.13, h: 0.14, clearR: 0.025, clearH: 0.03,
      list: [
        { x: -2.40, y: -0.25 },
        { x: +2.40, y: -0.25 },
        { x: -1.00, y: -3.00 },
        { x: +1.00, y: -3.00 },
      ],
    };
    const crew = {
      count: 7,
      source: 'osádka LO vz. 37 typ A-160 = 7 mužů (horní bojové patro)',
      positions: [
        { x: -1.58, y: -1.32, facing: Math.atan2(uL[1], uL[0]), z: zUpperFloor, pose: 'gunner',     role: 'střelec levé střílny' },
        { x: +1.58, y: -1.32, facing: Math.atan2(uR[1], uR[0]), z: zUpperFloor, pose: 'gunner',     role: 'střelec pravé střílny' },
        { x: -1.25, y: -1.82, facing: Math.atan2(uL[1], uL[0]), z: zUpperFloor, pose: 'loader',     role: 'nabíječ levé střílny' },
        { x: +1.25, y: -1.82, facing: Math.atan2(uR[1], uR[0]), z: zUpperFloor, pose: 'loader',     role: 'nabíječ pravé střílny' },
        { x: -1.25, y: -0.92, facing: Math.PI / 2,              z: zUpperFloor, pose: 'commander',  role: 'velitel — periskop vlevo' },
        { x: +1.25, y: -0.92, facing: Math.PI / 2,              z: zUpperFloor, pose: 'commander',  role: 'pozorovatel — periskop vpravo' },
        { x: +0.25, y: -1.85, facing: Math.PI / 2,              z: zUpperFloor, pose: 'ventilator', role: 'sluha ventilátoru' },
      ],
    };

    const doorsRecommended = scaleDenom <= 100;
    const doorMetrics = computeDoorHingeMetrics(mmPerM);
    const grilleOpenDeg = userOpts.grilleOpenDeg != null ? Math.max(0, Math.min(90, Number(userOpts.grilleOpenDeg) || 0)) : 28;
    const doorOpenDeg   = userOpts.doorOpenDeg   != null ? Math.max(0, Math.min(90, Number(userOpts.doorOpenDeg)   || 0)) : 25;
    const doors = {
      metrics: doorMetrics,
      r238Pivot: {
        x: +(doorOutXY[0] - uL[0] * 0.20).toFixed(3),
        y: +(yDoorC + doorOuterW / 2 - 0.06).toFixed(3),
        zBot: doorOuterSillZ,
        zTop: zLowerCeil - 0.02,
        leafW: doorOuterW - 0.06,
        closedAngle: -Math.PI / 2,
        swingSign: +1,
        anchorDir: [0, +1],
      },
      r239Pivot: {
        x: -0.63,
        y: -1.08,
        zBot: doorInnerSillZ,
        zTop: zLowerCeil - 0.16,
        leafW: 0.56,
        closedAngle: +Math.PI / 2,
        swingSign: -1,
        anchorDir: [0, -1],
      },
    };

    return {
      id: 'lo37-atypy',
      engine: 'lo37-atyp',
      atypType,
      name: `LO vz. 37 — 5/1242/A-160 X (Vranov · 2 patra · vstup pod střílnou)`,
      scaleDenom, mmPerM,
      opts: { mode, scaleDenom, provedeni: 'X', atypType, details, equipment, lego: !!userOpts.lego, grilleOpenDeg, doorOpenDeg },
      dimsM: {
        wEars, wBody, wInt, dTotal, dBody: dTotal, dInt,
        tFront, tSide, tRear, hFloor: zUpperFloor, hBase, hLower, tMidSlab, hInt: hUpper, hRoof, hKorpus, hTotal, rRoof,
        zLowerFloor, zLowerCeil, zUpperFloor, zEmbrUpper,
        doorOuterW, doorOuterH, doorOuterSillZ, doorInnerW, doorInnerH, doorInnerSillZ,
      },
      dimsMm: {
        wEars: +(wEars * mmPerM).toFixed(1), wBody: +(wBody * mmPerM).toFixed(1), wInt: +(wInt * mmPerM).toFixed(1),
        dTotal: +(dTotal * mmPerM).toFixed(1), dInt: +(dInt * mmPerM).toFixed(1),
        tFront: +(tFront * mmPerM).toFixed(1), tSide: +(tSide * mmPerM).toFixed(1), tRear: +(tRear * mmPerM).toFixed(1),
        hFloor: +(zUpperFloor * mmPerM).toFixed(1), hInt: +(hUpper * mmPerM).toFixed(1), hRoof: +(hRoof * mmPerM).toFixed(1),
        hKorpus: +(hKorpus * mmPerM).toFixed(1), hTotal: +(hTotal * mmPerM).toFixed(1),
        doorOuterW: +(doorOuterW * mmPerM).toFixed(1), doorOuterH: +(doorOuterH * mmPerM).toFixed(1),
      },
      coords: {
        halfWEars, yFrontOut, yFrontIn, yRearIn, yRearOut, yRearBodyOut: yRearOut, yRearExtOut: yRearOut,
        pFrontInR, pSideRearInR, pRearInR, pRearInL, pSideRearInL, pFrontInL,
      },
      hatch, stairWalls, lowerDoor, ventHood, jimky, exhaustVents,
      rawBodyOuter, bodyCornerRadii, bodyOuterRing, rawGrassOuter, grassCornerRadii, roomPolyCCW,
      upperRoomPolyCCW, lowerRoomPolyCCW,
      embrasures, periscopes, pins, crew, doors,
      warnings: [], doorsRecommended,
      variant: { id: 'A-160X', angleDeg: 160 },
    };
  }

  // --- Branch 3: C-180 půlkruhový (Vranovská přehrada / III. sbor — 180° půlkruhová štěrbinová střílna, TK vz. 7/24) ---
  // Přesné rozměry dle zaměření V. Pažourka (5/1201 Oslnovice, docs/zdroje/c180-tk-vz724/c180-tk-01..07.png):
  //   - Půdorys D-tvar (půlkruh R=1,75 m + obdélníkový týl 1,25 m): 3,50 × 3,00 m, stěny 0,40 m (interiér R=1,35 m / 2,70 × 2,20 m)
  //   - Plynulá nepřerušovaná 180° půlkruhová štěrbinová střílna (vnitřní výška 310 mm, nadpraží ve spádu s okapní hranou venku 290 mm)
  //   - Parapet s ozubem (+340 mm nad prkny stolku), vykonzolovaný půlkruhový střelecký stůl hloubky 800 mm (rWell=0,55..rIn=1,35 m)
  //     pokrytý segmentovými prkny (50 mm), TK vz. 7/24 na polní lafetě ve střední poloze (pal. výška 450 mm -> osa 1,70 m)
  //   - Přímý zadní vchod (0,70 × 1,42 m), bez periskopů a bez dalších otvorů ve stěnách!
  if (atypType === 'C-180') {
    const N_ARC = 24;
    const tWall = 0.40;
    const tFront = tWall, tSide = tWall, tRear = tWall;
    const rOut = 1.75, rIn = rOut - tWall; // 1.75 m / 1.35 m
    const rMid = (rIn + rOut) / 2;         // 1.55 m (parapet ozub step line)
    const rWell = 0.55;                    // 0.80 m radial shooting table depth (rIn - rWell = 0.80 m!)
    const wBody = 2 * rOut;                // 3.50 m
    const wInt = 2 * rIn;                  // 2.70 m
    const yCenter = -rOut;                 // -1.75 m (front apex at y = 0.00!)
    const dRear = 1.25;
    const yRearBodyOut = yCenter - dRear;  // -3.00 m
    const yRearIn = yRearBodyOut + tRear;  // -2.60 m
    const yRearExtOut = yRearBodyOut;      // -3.00 m (přímý zadní vchod bez krycí zídky dle c180-tk-03/04/06!)
    const dBody = -yRearBodyOut;           // 3.00 m
    const dTotal = dBody;                  // 3.00 m
    const dInt = rIn + (dRear - tRear);    // 2.20 m

    const hFloor = 0.35;
    const zTableBot = hFloor + 0.68;       // 1.03 m (cantilevered table underside)
    const zTableConc = hFloor + 0.85;      // 1.20 m (concrete table top)
    const zTableTop = hFloor + 0.90;       // 1.25 m (+50 mm segmental wooden planking!)
    const zSill = zTableTop + 0.34;        // 1.59 m (+340 mm exact parapet height above table!)
    const zSillOut = zSill - 0.04;         // 1.55 m (40 mm parapet ozub step on outer half)
    const zFireAxis = zTableTop + 0.45;    // 1.70 m (+450 mm exact TK vz. 7/24 medium firing height!)
    const zSlitTopIn = zSill + 0.31;       // 1.90 m (+310 mm exact inner slit height!)
    const zSlitTopOut = zSlitTopIn - 0.06; // 1.84 m (sloped lintel soffit -> outer drip lip / okapní hrana!)
    const hKorpus = zSlitTopIn;            // 1.90 m (split between korpus & cantilevered visor roof!)
    const zCeil = hFloor + 1.95;           // 2.30 m (0.40 m concrete visor above slit inside)
    const hInt = zCeil - hFloor;           // 1.95 m
    const hRoof = 0.50;                    // 2.30 -> 2.80 m roof slab
    const rRoof = 0.24;
    const hTotal = +(zCeil + hRoof).toFixed(2); // 2.80 m

    const outArc = [], midArc = [], inArc = [], wellArc = [];
    for (let k = 0; k <= N_ARC; k++) {
      const th = (Math.PI * k) / N_ARC; // 0 (+X) -> pi/2 (+Y front apex) -> pi (-X)
      const c = Math.cos(th), s = Math.sin(th);
      outArc.push([+(rOut * c).toFixed(4), +(yCenter + rOut * s).toFixed(4)]);
      midArc.push([+(rMid * c).toFixed(4), +(yCenter + rMid * s).toFixed(4)]);
      inArc.push([+(rIn * c).toFixed(4), +(yCenter + rIn * s).toFixed(4)]);
      wellArc.push([+(rWell * c).toFixed(4), +(yCenter + rWell * s).toFixed(4)]);
    }
    const oRL = [-rOut, yRearBodyOut], oRR = [+rOut, yRearBodyOut];
    const iRL = [-rIn, yRearIn],       iRR = [+rIn, yRearIn];

    const bodyOuterRing = ensureCCW([oRL, oRR, ...outArc]);
    const roomPolyCCW   = ensureCCW([iRL, iRR, ...inArc]);
    const rearUCCW      = ensureCCW([oRL, oRR, outArc[0], midArc[0], inArc[0], iRR, iRL, inArc[N_ARC], midArc[N_ARC], outArc[N_ARC]]);
    const rawBodyOuter  = bodyOuterRing;
    const bodyCornerRadii = bodyOuterRing.map(() => 0);

    // Representative central firing axis for barrel-alignment QA & SVG reference (panoramic 180° slit!)
    const embrasures = [{
      id: 'slit-180',
      degFromY: 0,
      outXY: [0, 0],
      inXY: [0, -tWall],
      fireDir: [0, 1],
      z: zFireAxis,
      wallT: tWall,
      concreteOuterW: wBody,
      concreteOuterH: +(zSlitTopOut - zSillOut).toFixed(2),
      innerW: wInt,
      innerH: +(zSlitTopIn - zSill).toFixed(2),
      isPanoramicSlit: true,
    }];

    const doorOuterW = 0.70, doorOuterH = 1.42, doorOuterSillZ = hFloor + 0.05; // 0.40 .. 1.82 m (pod hKorpus 1.90 m!)
    const periscopes = []; // Dle c180-tk-03.png: "Ve stěnách nejsou žádné další otvory, není instalováno žádné zařízení."
    const pins = {
      r: Math.min(0.085, Math.max(0.065, 0.85 / mmPerM)),
      h: Math.min(0.20, Math.max(0.13, 1.9 / mmPerM)),
      clearR: 0.20 / mmPerM, // (Vilda 18.12. 17:02) univerzální pravidlo: radiální vůle ~0,2 mm vytištěno
      clearH: 0.30 / mmPerM,
      list: [
        { x: -1.55, y: yCenter - 0.25 },
        { x: +1.55, y: yCenter - 0.25 },
        { x: -1.15, y: yRearBodyOut + tRear * 0.5 },
        { x: +1.15, y: yRearBodyOut + tRear * 0.5 },
      ],
    };
    const crew = {
      count: 2,
      positions: [
        { role: 'střelec TK vz. 7/24', pose: 'gunner', x: 0.0, y: yCenter - 0.10, facing: Math.PI / 2 },
        { role: 'pomocník / nabíječ',  pose: 'loader', x: +0.76, y: yCenter - 0.42, facing: Math.PI / 2 + 0.55 },
      ],
    };

    return {
      id: 'lo37-atypy',
      engine: 'lo37-atyp',
      atypType,
      name: 'LO vz. 37 — půlkruhový atyp C-180 (180° štěrbinová střílna)',
      scaleDenom, mmPerM,
      opts: { mode, scaleDenom, provedeni: 'N', atypType, details, equipment, lego: !!userOpts.lego },
      dimsM: {
        wEars: wBody, wBody, wInt, dTotal, dBody, dInt,
        tFront, tSide, tRear, hFloor, hInt, hRoof, hKorpus, hTotal, rRoof,
        zTableBot, zTableConc, zTableTop, zSill, zSillOut, zFireAxis, zSlitTopIn, zSlitTopOut, zCeil,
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
      coords: { rOut, rIn, rMid, rWell, N_ARC, yCenter, yRearIn, yRearBodyOut, yRearExtOut, yFrontOut: 0, yFrontIn: -tFront },
      c180Arcs: { outArc, midArc, inArc, wellArc, oRL, oRR, iRL, iRR, rearUCCW },
      rawBodyOuter, bodyCornerRadii, bodyOuterRing, roomPolyCCW,
      embrasures, periscopes, pins, crew, warnings: [], doorsRecommended: false, frontHeroCamera: true,
      variant: { id: 'C-180', angleDeg: 180 },
    };
  }

  if (atypType === 'Brno-1-31') {
    // --- Branch 8: Brno/1/31 (1936 ZVV Brno · jednostřílnový atyp svislou šachtou, Podyjí/Vranov) ---
    const tFront = 0.55, tSide = 0.25, tRear = 0.25;
    const halfW = 1.225, wBody = 2.45;
    const halfWIn = halfW - tSide; // 0.975 m -> wInt = 1.95 m
    const yFrontOut = 0.00, yFrontIn = -tFront;
    const ySideBend = -1.40;
    const yRearIn = -2.45;
    const yRearBodyOut = yRearIn - tRear; // -2.70 m
    // Enclosed 3-sided vertical entrance shaft on rear-right (+X) side (front wall = bunker rear wall)
    const shaft = { x0: -0.025, x1: +1.225, y0: -3.80, y1: yRearBodyOut, wallT: 0.25, hTop: 2.50 };
    const yRearExtOut = shaft.y0; // -3.80 m
    const dBody = -yRearBodyOut; // 2.70 m
    const dTotal = -yRearExtOut; // 3.80 m
    const dInt = yFrontIn - yRearIn; // 1.90 m
    const hFloor = 0.30, hInt = 1.80, hKorpus = hFloor + hInt; // 2.10 m
    const hTotalFront = 2.85, hTotalRear = 2.50, rRoof = 0.15;
    const hTotal = hTotalFront;

    const rawBodyOuter = ensureCCW([
      [-halfW, yRearBodyOut],
      [+halfW, yRearBodyOut],
      [+halfW, ySideBend],
      [+0.55, yFrontOut],
      [-0.55, yFrontOut],
      [-halfW, ySideBend],
    ]);
    // Sharp corners (minimal 0.04 m rounding)
    const bodyCornerRadii = [0.04, 0.04, 0.04, 0.04, 0.04, 0.04];
    const bodyOuterRing = roundPolygonCorners(rawBodyOuter, bodyCornerRadii, 2);
    const roomPolyCCW = ensureCCW([
      [-halfWIn, yRearIn],
      [+halfWIn, yRearIn],
      [+halfWIn, -1.50],
      [+0.36, yFrontIn],
      [-0.36, yFrontIn],
      [-halfWIn, -1.50],
    ]);

    const embrasures = [
      {
        outXY: [0, yFrontOut],
        inXY: [0, yFrontIn],
        fireDir: [0, 1],
        z: hFloor + 1.18,
        wallT: tFront,
        concreteOnly: true,
        concreteOuterW: 0.96,
        concreteOuterH: 0.52,
        innerW: 0.58,
        innerH: 0.32,
        steps: [
          { d: 0.00, w: 0.96, h: 0.52 },
          { d: 0.22, w: 0.68, h: 0.36 },
          { d: 0.50, w: 0.58, h: 0.32 },
        ],
      },
    ];

    const doorOuterW = 0.65, doorOuterH = 1.65, doorOuterSillZ = hFloor + 0.02;
    const periscopes = [];
    const pins = {
      r: Math.min(0.11, Math.max(0.08, 0.9 / mmPerM)),
      h: Math.min(0.22, Math.max(0.14, 2.0 / mmPerM)),
      clearR: 0.20 / mmPerM,
      clearH: 0.30 / mmPerM,
      list: [
        { x: -1.08, y: -2.55 },
        { x: +1.08, y: -2.55 },
        { x: -1.08, y: -1.48 },
        { x: +1.08, y: -1.48 },
      ],
    };
    const crew = {
      count: 2,
      positions: [
        { role: 'střelec (čelo)', pose: 'gunner', x: 0.0, y: -1.35, facing: Math.PI / 2 },
        { role: 'nabíječ', pose: 'loader', x: -0.52, y: -1.80, facing: Math.PI / 2 - 0.3 },
      ],
    };

    return {
      id: 'brno-1-31',
      engine: 'lo37-atyp',
      atypType,
      name: 'LO 1936 — Brno/1/31 AKA Jemnice/30/E (jednostřílnový atyp se šachtou)',
      scaleDenom, mmPerM,
      opts: { mode, scaleDenom, provedeni: 'N', atypType, details, equipment, lego: !!userOpts.lego },
      dimsM: {
        wEars: wBody, wBody, wInt: 2 * halfWIn, dTotal, dBody, dInt,
        tFront, tSide, tRear, hFloor, hInt, hRoof: hTotalFront - hKorpus, hKorpus, hTotal,
        hTotalFront, hTotalRear, rRoof,
        doorOuterW, doorOuterH, doorOuterSillZ,
      },
      dimsMm: {
        wEars: +(wBody * mmPerM).toFixed(1), wBody: +(wBody * mmPerM).toFixed(1), wInt: +(2 * halfWIn * mmPerM).toFixed(1),
        dTotal: +(dTotal * mmPerM).toFixed(1), dInt: +(dInt * mmPerM).toFixed(1),
        tFront: +(tFront * mmPerM).toFixed(1), tSide: +(tSide * mmPerM).toFixed(1), tRear: +(tRear * mmPerM).toFixed(1),
        hFloor: +(hFloor * mmPerM).toFixed(1), hInt: +(hInt * mmPerM).toFixed(1), hRoof: +((hTotalFront - hKorpus) * mmPerM).toFixed(1),
        hKorpus: +(hKorpus * mmPerM).toFixed(1), hTotal: +(hTotal * mmPerM).toFixed(1),
        doorOuterW: +(doorOuterW * mmPerM).toFixed(1), doorOuterH: +(doorOuterH * mmPerM).toFixed(1),
      },
      coords: { halfW, halfWIn, yFrontOut, yFrontIn, yRearIn, yRearBodyOut, yRearExtOut },
      shaft,
      gutter: { x0: -0.92, x1: +0.92, y0: -2.42, y1: -2.20, depth: 0.08 },
      rawBodyOuter, bodyCornerRadii, bodyOuterRing, roomPolyCCW,
      embrasures, periscopes, pins, crew, warnings: [], doorsRecommended: false, frontHeroCamera: true,
      variant: { id: 'Brno-1-31', angleDeg: 180 },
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
    clearR: 0.20 / mmPerM, // (Vilda 18.12. 17:02) univerzální pravidlo: radiální vůle ~0,2 mm vytištěno
    clearH: 0.30 / mmPerM,
    list: [
      { x: -1.25, y: -2.65 },
      { x: +1.25, y: -2.65 },
      { x: -0.60, y: -0.35 },
      { x: +0.60, y: -0.35 },
    ],
  };
  const crew = {
    count: 3,
    positions: [
      { role: 'velitel pozorovatelny', pose: 'commander', x: -0.22, y: -1.42, facing: Math.PI / 2 },
      { role: 'pozorovatel (průzory)', pose: 'gunner',    x: +0.32, y: -1.06, facing: Math.PI / 2 - 0.2 },
      { role: 'spojař / radista',      pose: 'loader',    x: +0.52, y: -1.85, facing: Math.PI / 2 + 0.6 },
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

/**
 * Authentic LI/27/A-140Z two-story inundation bunker builder (4× embrasures K, upper-only entrance
 * via cantilevered rear inundation shaft 130×135 cm: R238 lattice grille hinged left opening inward,
 * R241A entrance loophole + ventilator intake opposite entrance, R239 armored door on right hinged right
 * opening inward; 25 cm inter-floor slab with 65×80 cm floor hatch + vertical steel ladder in LEFT casemate).
 */
/**
 * H-40/16/A-120 (Sušice–Kašperské Hory / Annín): A-120N + tříúseková přístupová štola 80/180 cm
 * vedená od týlového vchodu R238 doprava podél týlu a pravého zkosení až ke svislé výstupní šachtě
 * (0,80 × 0,80 m) vedle pravé střílny + poválečné ocelové prvky (otevřený poklop, žebřík, dveře, větrací trubka).
 *
 * Topologická čistota:
 *  - Monolitní betonová skořepina z jednoho polygonového rozkladu bez vnitřních překryvů,
 *    s mikroodstupem gap = 1,5 mm od vnějšího pláště A-120 (0 sloučených non-manifold hran, čisté Legalizuj!).
 *  - Ocelové prvky s odstupem ≥ 2 mm od betonu i mezi sebou (100% 2-manifold).
 */
function buildH40PaoHatch(stola, mmPerM) {
  const { rx0, rx1, ry0, ry1, hatchThick, zRebateSeat, pinR, clearR, clearXY, xHinge, zHinge, hingeYs } = stola.rebate;
  const xPlateW = rx0 + clearXY;
  const xPlateE = rx1 - clearXY * 0.6;
  const yPlateS = ry0 + clearXY;
  const yPlateN = ry1 - clearXY;
  const zTopPlate = zRebateSeat + hatchThick;
  const zBotPlate = zRebateSeat + Math.max(0.006, clearR * 0.8);
  const armHalfY = +Math.max(0.018, pinR * 0.85).toFixed(4);
  const pinHalfY = +Math.max(armHalfY + 0.022, pinR * 1.9).toFixed(4);
  const handleLen = +(0.24).toFixed(3);
  const handleBarR = +Math.max(0.012, 0.35 / mmPerM).toFixed(4);
  const handleRise = +Math.max(0.036, handleBarR * 2.6).toFixed(4);

  const emitHatchGeometry = (mb, xform) => {
    const emitBox = (ax0, ay0, az0, ax1, ay1, az1) => {
      const corners = [
        xform(ax0, ay0, az0), xform(ax1, ay0, az0), xform(ax1, ay1, az0), xform(ax0, ay1, az0),
        xform(ax0, ay0, az1), xform(ax1, ay0, az1), xform(ax1, ay1, az1), xform(ax0, ay1, az1),
      ].map(p => mb.addVertex(p[0], p[1], p[2]));
      mb.addQuadIdx(corners[0], corners[3], corners[2], corners[1]);
      mb.addQuadIdx(corners[4], corners[5], corners[6], corners[7]);
      mb.addQuadIdx(corners[0], corners[1], corners[5], corners[4]);
      mb.addQuadIdx(corners[1], corners[2], corners[6], corners[5]);
      mb.addQuadIdx(corners[2], corners[3], corners[7], corners[6]);
      mb.addQuadIdx(corners[3], corners[0], corners[4], corners[7]);
    };

    // Main cover plate sitting flush in the concrete rebate seat
    emitBox(xPlateW, yPlateS, zBotPlate, xPlateE, yPlateN, zTopPlate);

    // 2 hinge arms + horizontal trunnion pins centered at (xHinge, zHinge)
    const armZ0 = Math.max(zBotPlate, zHinge - pinR * 0.82);
    const armZ1 = Math.min(zTopPlate, zHinge + pinR * 0.82);
    const pinSegs = 12;
    for (const hy of hingeYs) {
      emitBox(xPlateE - 0.015, hy - armHalfY, armZ0, xHinge + pinR * 0.25, hy + armHalfY, armZ1);
      // Horizontal cylindrical trunnion along Y from hy - pinHalfY .. hy + pinHalfY
      const yA = hy - pinHalfY, yB = hy + pinHalfY;
      const rA = [], rB = [];
      for (let k = 0; k < pinSegs; k++) {
        const ang = (2 * Math.PI * k) / pinSegs;
        const px = xHinge + pinR * Math.cos(ang);
        const pz = zHinge + pinR * Math.sin(ang);
        const pa = xform(px, yA, pz), pb = xform(px, yB, pz);
        rA.push(mb.addVertex(pa[0], pa[1], pa[2]));
        rB.push(mb.addVertex(pb[0], pb[1], pb[2]));
      }
      for (let k = 0; k < pinSegs; k++) {
        const kn = (k + 1) % pinSegs;
        mb.addQuadIdx(rA[k], rB[k], rB[kn], rA[kn]);
      }
      for (let k = 1; k < pinSegs - 1; k++) {
        mb.addTri(rA[0], rA[k], rA[k + 1]);
        mb.addTri(rB[0], rB[k + 1], rB[k]);
      }
    }

    // Top grab handle (madlo) on the western edge opposite the hinges
    const hx0 = xPlateW + 0.045, hx1 = hx0 + handleBarR * 2;
    const hYm = (yPlateS + yPlateN) / 2;
    const hyS = hYm - handleLen / 2, hyN = hYm + handleLen / 2;
    emitBox(hx0, hyS, zTopPlate - 0.005, hx1, hyS + handleBarR * 2, zTopPlate + handleRise);
    emitBox(hx0, hyN - handleBarR * 2, zTopPlate - 0.005, hx1, hyN, zTopPlate + handleRise);
    emitBox(hx0, hyS + handleBarR * 2 - 0.002, zTopPlate + handleRise - handleBarR * 2, hx1, hyN - handleBarR * 2 + 0.002, zTopPlate + handleRise);
  };

  // Flat printable orientation: plate bottom sits 100% flush on Z = 0, centered at (0, 0)
  const flatMb = new MeshBuilder(1e-5);
  const cxF = (xPlateW + xPlateE) / 2, cyF = (yPlateS + yPlateN) / 2;
  emitHatchGeometry(flatMb, (x, y, z) => [x - cxF, y - cyF, Math.max(0, z - zBotPlate)]);

  // Assembled world orientation rotated by hatchOpenDeg around east hinge axis (xHinge, zHinge)
  const assembledMb = new MeshBuilder(1e-5);
  const rad = (stola.hatchOpenDeg * Math.PI) / 180;
  const ca = Math.cos(rad), sa = Math.sin(rad);
  emitHatchGeometry(assembledMb, (x, y, z) => {
    const dx = x - xHinge, dz = z - zHinge;
    // Rotate so -X plate swings UP (+Z) toward +X as rad increases from 0 -> 115 deg!
    return [xHinge + dx * ca + dz * sa, y, zHinge - dx * sa + dz * ca];
  });

  return { flatMb, assembledMb };
}

function buildH40ChodbičkaModel(spec) {
  const { baseSpec, stola, mmPerM } = spec;
  const built = buildA180Model(baseSpec);
  const isExt = spec.opts.mode === 'exterior';
  const basePartKey = isExt ? 'exterior' : 'korpus';
  const basePart = built.parts[basePartKey];
  if (!basePart) return built;

  const S = mmPerM;
  const concrete = new MeshBuilder(1e-5);
  const metal = new MeshBuilder(1e-5);
  let poklopPart = null;

  if (!stola.isPao) {
    // Varianta 1 (1937): prostý průchozí otvor 80 × 180 cm vedle pravé střílny (bez svislé šachty a bez prvků PAO)
    const { zFloor, zCeil, zRoof, outerOpenCCW, voidOpenCCW, outerWallOpenCCW, innerWallOpenCCW } = stola;
    concrete.addHorizontalCap(outerOpenCCW, [], 0, false);
    for (let i = 0; i < outerOpenCCW.length; i++) {
      concrete.addVerticalWall(outerOpenCCW[i], outerOpenCCW[(i + 1) % outerOpenCCW.length], 0, zFloor);
    }
    concrete.addHorizontalCap(voidOpenCCW, [], zFloor, true);

    for (let i = 0; i < outerWallOpenCCW.length; i++) {
      concrete.addVerticalWall(outerWallOpenCCW[i], outerWallOpenCCW[(i + 1) % outerWallOpenCCW.length], zFloor, zCeil);
    }
    for (let i = 0; i < innerWallOpenCCW.length; i++) {
      concrete.addVerticalWall(innerWallOpenCCW[i], innerWallOpenCCW[(i + 1) % innerWallOpenCCW.length], zFloor, zCeil);
    }

    concrete.addHorizontalCap(voidOpenCCW, [], zCeil, false);
    for (let i = 0; i < outerOpenCCW.length; i++) {
      concrete.addVerticalWall(outerOpenCCW[i], outerOpenCCW[(i + 1) % outerOpenCCW.length], zCeil, zRoof);
    }
    concrete.addHorizontalCap(outerOpenCCW, [], zRoof, true);
  } else {
    // Varianta 2 (poválečná PAO): svislá šachta 80×80 cm se zapuštěným osazením + 2 lůžka pantů + samostatný otočný poklop!
    const {
      zFloor, zCeil, zRoof, zShaftTop,
      xS3In, voidW, yShaftN,
      outerCCW, voidFullCCW, tunnelVoidCCW, shaftHoleCCW,
      wallsCCW, collarOuterCCW, mainRoofTopCCW,
      rebate, ventPipe, door,
    } = stola;
    const { rx1, hatchThick, zRebateSeat, pinR, clearR, xHinge, zHinge, pocketD, pHalfY, hingeYs, rebatePocketCCW } = rebate;
    const shaftCW = ensureCW(shaftHoleCCW);
    const rebateCW = ensureCW(rebatePocketCCW);

    concrete.addHorizontalCap(outerCCW, [], 0, false);
    for (let i = 0; i < outerCCW.length; i++) {
      concrete.addVerticalWall(outerCCW[i], outerCCW[(i + 1) % outerCCW.length], 0, zFloor);
    }
    concrete.addHorizontalCap(voidFullCCW, [], zFloor, true);

    for (let i = 0; i < wallsCCW.length; i++) {
      concrete.addVerticalWall(wallsCCW[i], wallsCCW[(i + 1) % wallsCCW.length], zFloor, zCeil);
    }
    concrete.addHorizontalCap(tunnelVoidCCW, [], zCeil, false);

    for (let i = 0; i < outerCCW.length; i++) {
      concrete.addVerticalWall(outerCCW[i], outerCCW[(i + 1) % outerCCW.length], zCeil, zRoof);
    }
    for (let i = 0; i < shaftCW.length; i++) {
      concrete.addVerticalWall(shaftCW[i], shaftCW[(i + 1) % shaftCW.length], zCeil, zRoof);
    }
    concrete.addHorizontalCap(mainRoofTopCCW, [], zRoof, true);

    // Spodní část krku šachty (zRoof .. zRebateSeat) + horní rantl osazení (zRebateSeat .. zShaftTop)
    for (let i = 0; i < collarOuterCCW.length; i++) {
      concrete.addVerticalWall(collarOuterCCW[i], collarOuterCCW[(i + 1) % collarOuterCCW.length], zRoof, zShaftTop);
    }
    for (let i = 0; i < shaftCW.length; i++) {
      concrete.addVerticalWall(shaftCW[i], shaftCW[(i + 1) % shaftCW.length], zRoof, zRebateSeat);
    }
    concrete.addHorizontalCap(rebatePocketCCW, [shaftCW], zRebateSeat, true);
    for (let i = 0; i < rebateCW.length; i++) {
      concrete.addVerticalWall(rebateCW[i], rebateCW[(i + 1) % rebateCW.length], zRebateSeat, zShaftTop);
    }
    concrete.addHorizontalCap(collarOuterCCW, [rebateCW], zShaftTop, true);

    // Ocelové prvky PAO (žebřík, dveře, větrací trubka + 2× C-lůžko pantu v východní stěně osazení)
    const ladX0 = xS3In + 0.16, ladX1 = xS3In + voidW - 0.16;
    const ladY0 = yShaftN - 0.08, ladY1 = yShaftN - 0.045;
    metal.addBox(ladX0, ladY0, zFloor + 0.002, ladX0 + 0.035, ladY1, zRebateSeat - 0.04);
    metal.addBox(ladX1 - 0.035, ladY0, zFloor + 0.002, ladX1, ladY1, zRebateSeat - 0.04);
    for (let rz = 0.85; rz <= zRebateSeat - 0.25; rz += 0.30) {
      metal.addBox(ladX0 + 0.037, ladY0 + 0.004, rz, ladX1 - 0.037, ladY1 - 0.004, rz + 0.028);
    }
    metal.addBox(door.x0, door.y0, door.z0, door.x1, door.y1, door.z1);
    metal.addLimb([ventPipe.x, ventPipe.y, ventPipe.z0], [ventPipe.x, ventPipe.y, ventPipe.z1], ventPipe.r, ventPipe.r, 12);

    // 2× C-lůžko pantu usazené v betonových kapsách východní stěny osazení (každé z 2 bočních čelistí kolem ramene)
    const boreR = pinR + clearR;
    const jMinX = Math.max(rx1 + 0.003, xHinge - boreR * 1.20);
    const jMaxX = Math.min(rx1 + pocketD - 0.003, xHinge + boreR * 1.18);
    const jMinZ = zRebateSeat + 0.004;
    const jMaxZ = zShaftTop - 0.004;
    const armHalfY = Math.max(0.018, pinR * 0.85);
    const gapY = Math.max(0.008, clearR * 1.1);
    const outerJHalfY = pHalfY - 0.004;
    const innerCheekStart = armHalfY + gapY;
    // Closed CCW cross-section in (x, z) wrapping lower & east side of (xHinge, zHinge), open at top-west [-X..+Z]
    const arcPts = [];
    const arcSteps = 10;
    const aStart = (35 * Math.PI) / 180;
    const aEnd = (-160 * Math.PI) / 180;
    for (let s = 0; s <= arcSteps; s++) {
      const a = aStart + (s / arcSteps) * (aEnd - aStart);
      arcPts.push([xHinge + boreR * Math.cos(a), zHinge + boreR * Math.sin(a)]);
    }
    const cProfXZ = ensureCCW([
      [jMinX, jMinZ],
      [jMaxX, jMinZ],
      [jMaxX, jMaxZ],
      [Math.min(jMaxX - 0.004, xHinge + boreR * 0.82), jMaxZ],
      ...arcPts,
      [jMinX, Math.max(jMinZ + 0.008, zHinge - boreR * 0.35)],
    ]);

    for (const hy of hingeYs) {
      for (const [cy0, cy1] of [[hy - outerJHalfY, hy - innerCheekStart], [hy + innerCheekStart, hy + outerJHalfY]]) {
        if (cy1 - cy0 < 0.005) continue;
        const idxA = cProfXZ.map(([x, z]) => metal.addVertex(x, cy0, z));
        const idxB = cProfXZ.map(([x, z]) => metal.addVertex(x, cy1, z));
        for (let k = 0; k < cProfXZ.length; k++) {
          const kn = (k + 1) % cProfXZ.length;
          metal.addQuadIdx(idxA[k], idxA[kn], idxB[kn], idxB[k]);
        }
        const { triangles } = triangulatePolygon(cProfXZ, []);
        for (const [t0, t1, t2] of triangles) {
          metal.addTri(idxA[t0], idxA[t2], idxA[t1]);
          metal.addTri(idxB[t0], idxB[t1], idxB[t2]);
        }
      }
    }

    const { flatMb, assembledMb } = buildH40PaoHatch(stola, mmPerM);
    poklopPart = {
      label: 'Ocelový poklop šachty PAO (otočný na 2 pantech, tisk na plocho)',
      mesh: flatMb,
      qa: flatMb.verifyManifold(),
      assembledMesh: assembledMb,
      assembledQa: assembledMb.verifyManifold(),
      submeshes: [{ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: assembledMb.toPositionArray(S) }],
    };
  }

  const qaC = concrete.verifyManifold();
  const concretePositions = concrete.toPositionArray(S);
  const metalPositions = metal.toPositionArray(S);
  const combined = metal.faces.length ? mergeAll([concrete, metal]) : concrete;
  const combinedQa = combined.verifyManifold();

  const mergedMesh = metal.faces.length ? mergeAll([basePart.mesh, concrete, metal]) : mergeAll([basePart.mesh, concrete]);
  const mergedQa = mergedMesh.verifyManifold();
  const mergedCombined = basePart.combinedMesh
    ? (metal.faces.length ? mergeAll([basePart.combinedMesh, concrete, metal]) : mergeAll([basePart.combinedMesh, concrete]))
    : null;
  const mergedCombinedQa = mergedCombined ? mergedCombined.verifyManifold() : null;

  let hasMetalSub = false;
  const updatedSubs = basePart.submeshes.map(sm => {
    if (sm.key === 'concrete') {
      const prev = sm.positionsMm || new Float32Array(0);
      const out = new Float32Array(prev.length + concretePositions.length);
      out.set(prev, 0);
      out.set(concretePositions, prev.length);
      return { ...sm, positionsMm: out };
    }
    if (sm.key === 'metal' && metalPositions.length > 0) {
      hasMetalSub = true;
      const prev = sm.positionsMm || new Float32Array(0);
      const out = new Float32Array(prev.length + metalPositions.length);
      out.set(prev, 0);
      out.set(metalPositions, prev.length);
      return { ...sm, positionsMm: out };
    }
    return sm;
  });
  if (!hasMetalSub && metalPositions.length > 0) {
    updatedSubs.push({ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: metalPositions });
  }

  const label = stola.isPao
    ? 'Štola 80/180 + šachta s osazením a 2 panty (poválečná PAO)'
    : 'Štola 80/180 s vyústěním vedle pravé střílny (plán 1937)';
  const outParts = {
    ...built.parts,
    [basePartKey]: {
      ...basePart,
      mesh: mergedMesh,
      qa: mergedQa,
      ...(mergedCombined ? { combinedMesh: mergedCombined, combinedQa: mergedCombinedQa } : {}),
      submeshes: updatedSubs,
    },
    chodbi: {
      label,
      mesh: concrete,
      qa: qaC,
      combinedMesh: combined,
      combinedQa,
      submeshes: [
        { key: 'concrete', color: MATERIAL_COLORS.concrete, positionsMm: concretePositions },
        ...(metalPositions.length ? [{ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: metalPositions }] : []),
      ],
    },
    ...(poklopPart ? { poklop: poklopPart } : {}),
  };
  if (!isExt) {
    const sliceG = buildKorpusGroups(baseSpec, { unifiedRoof: true });
    const sliceShell = metal.faces.length
      ? mergeAll([sliceG.concrete, sliceG.metal, concrete, metal])
      : mergeAll([sliceG.concrete, sliceG.metal, concrete]);
    Object.defineProperty(outParts, 'sliceShell', {
      value: { label: 'Monolitický plášť pro řezání', mesh: sliceShell, qa: sliceShell.verifyManifold() },
      enumerable: false,
      configurable: true,
    });
  }
  return {
    spec,
    parts: outParts,
  };
}


function buildLI27TwoStoryModel(spec) {
  const { mmPerM, embrasures, hatch, entrEmbr, ventIntake } = spec;
  const {
    hBase, zLowerFloor, zLowerCeil, zUpperFloor, hKorpus, hTotal, rRoof, tRear,
    doorOuterW, doorOuterH, doorOuterSillZ, doorInnerW, doorInnerH, doorInnerSillZ, shaftW, shaftD, shaftWall,
  } = spec.dimsM;
  const { yFrontIn, yRearIn, yRearBodyOut, yRearExtOut, doorX, ySpN, ySpS, xVestR, xR239Room } = spec.coords;
  const { details, equipment } = spec.opts;
  const outer = ensureCCW(spec.bodyOuterRing);
  const parts = {};

  // Cantilevered rear inundation shaft (130 × 135 cm, walls 25 cm, open top + internal entry steps + optional 45° corbel!)
  const addInundationShaft = (concreteMb, metalMb, flatBaseZ = null) => {
    const sx0 = doorX - shaftW / 2, sx1 = doorX + shaftW / 2;
    const sy0 = yRearExtOut, sy1 = yRearBodyOut + 0.04;
    const zBot = flatBaseZ != null ? flatBaseZ : (zUpperFloor - 0.16);
    const zTop = hKorpus - 0.06;
    const zStepBase = zUpperFloor + 0.06;
    if (flatBaseZ == null) {
      // 1. Support-free 45° sloped concrete corbel bracket under shaft (exterior 1-piece mode)
      const zCorbelBot = Math.max(0.18, zBot - shaftD * 0.92);
      const prof = [
        [sy1, zCorbelBot],
        [sy1, zBot],
        [sy0, zBot],
        [sy0, zBot - 0.12],
      ];
      const rA = prof.map(([y, z]) => concreteMb.addVertex(sx0, y, z));
      const rB = prof.map(([y, z]) => concreteMb.addVertex(sx1, y, z));
      for (let i = 0; i < prof.length; i++) {
        const j = (i + 1) % prof.length;
        concreteMb.addQuadIdx(rA[i], rA[j], rB[j], rB[i]);
      }
      for (let i = 1; i < prof.length - 1; i++) {
        concreteMb.addTri(rA[0], rA[i + 1], rA[i]);
        concreteMb.addTri(rB[0], rB[i], rB[i + 1]);
      }
    }
    // 2. U-shaped inundation shaft walls (left, right, rear flood lip) + floor slab
    const zSlabBoxBot = flatBaseZ != null ? flatBaseZ : (zBot - 0.01);
    concreteMb.addBox(sx0, sy0, zSlabBoxBot, sx1, sy1 - 0.02, zStepBase);
    concreteMb.addBox(sx0, sy0 + 0.004, zStepBase - 0.01, sx0 + shaftWall, sy1 - 0.024, zTop);
    concreteMb.addBox(sx1 - shaftWall, sy0 + 0.004, zStepBase - 0.01, sx1, sy1 - 0.024, zTop);
    concreteMb.addBox(sx0 + shaftWall - 0.006, sy0, zStepBase - 0.01, sx1 - shaftWall + 0.006, sy0 + shaftWall, zTop - 0.02);
    // 3. Internal stepped descent inside the shaft (3 steps from rear lip down toward upper doorway!)
    const inX0 = sx0 + shaftWall + 0.01, inX1 = sx1 - shaftWall - 0.01;
    for (let st = 0; st < 3; st++) {
      const stY0 = sy0 + shaftWall + st * 0.24;
      const stY1 = stY0 + 0.23;
      const stH  = zStepBase + (3 - st) * 0.22;
      concreteMb.addBox(inX0, stY0, zStepBase - 0.01 + st * 0.001, inX1, stY1, stH);
    }
    // 4. Recessed steel entrance grille / armored door bars inside upper doorway
    if (metalMb) {
      metalMb.addBox(doorX - doorOuterW / 2 + 0.05, yRearBodyOut + 0.26, doorOuterSillZ + 0.03, doorX + doorOuterW / 2 - 0.05, yRearBodyOut + 0.36, doorOuterSillZ + doorOuterH - 0.03);
    }
  };

  // Perimeter foundation plinth (+0,10 m outward footing step at bottom, visible in ŘEZ A-A'!)
  const addFoundationPlinth = (concreteMb) => {
    const cyP = yRearBodyOut * 0.50;
    const expandPoly = (pts, delta) => pts.map(([x, y]) => {
      const dx = x, dy = y - cyP, d = Math.hypot(dx, dy) || 1;
      return [x + (dx / d) * delta, y + (dy / d) * delta];
    });
    const outerPlinth = roundPolygonCorners(ensureCCW(expandPoly(spec.rawBodyOuter, +0.12)), spec.bodyCornerRadii, 2);
    const innerPlinth = ensureCW(insetPolygonCCW(spec.rawBodyOuter, 0.16));
    concreteMb.addExtrudedPoly(outerPlinth, [innerPlinth], 0.002, 0.36);
  };

  const roofLegoPts = spec.opts.lego ? computeRoofLegoStuds(spec.rawBodyOuter, spec.bodyCornerRadii, rRoof, 0.14, 2, mmPerM, []) : [];
  const roofLegoOpts = spec.opts.lego ? { lego: true, mmPerM, studPts: roofLegoPts } : null;

  if (spec.opts.mode === 'exterior') {
    const concrete = new MeshBuilder(1e-5);
    const metal = new MeshBuilder(1e-5);
    const zWallTop = hTotal - rRoof;
    const ops = new Map();
    const pushOp = (seg, op) => { if (!seg) return; if (!ops.has(seg.idx)) ops.set(seg.idx, []); ops.get(seg.idx).push(op); };

    // Punch ALL 4 embrasures (2 lower + 2 upper!) cleanly through outer walls!
    const useSepEmbr = Boolean(details.separateEmbrasures) && isSeparateEmbrasuresScaleAllowed(spec.scaleDenom);
    const embrCol = useSepEmbr ? new EmbrasurePlateCollector(mmPerM) : null;
    for (let ei = 0; ei < embrasures.length; ei++) {
      const em = embrasures[ei];
      const seg = findSegmentContaining(outer, em.outXY[0], em.outXY[1], 0.10);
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
          segMarginM: Math.min(op.u0, 1 - op.u1) * seg.len,
          label: em.label || `S${ei + 1}`,
        });
      } else {
        const r1 = centeredRectRing(cXY, dirU, normalIn, em.wallT * 0.84, em.concreteOuterW - 0.02, em.z, em.concreteOuterH - 0.02);
        concrete.addSteppedTunnel([r0, r1], true);
        addSteppedEmbrasureInsert(metal, cXY, dirU, normalIn, em.z, em.wallT, steps, em.concreteOuterW - 0.01, em.concreteOuterH - 0.01, true);
      }
    }

    // Punch UPPER-FLOOR ONLY entrance doorway into rear inundation shaft!
    const segRear = findSegmentContaining(outer, doorX, yRearBodyOut, 0.10);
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
    const roofLegoPts = spec.opts.lego ? computeRoofLegoStuds(spec.rawBodyOuter, spec.bodyCornerRadii, rRoof, 0.06, 3, mmPerM, pCuts) : [];
    const roofLegoOpts = spec.opts.lego ? { lego: true, mmPerM, studPts: roofLegoPts } : null;

    addGenericBottomStamp(concrete, outer, `LI/27 A-140Z 2P`, mmPerM, {
      centerX: 0, centerY: yRearBodyOut * 0.48, maxWidthM: 3.60, maxHeightM: 1.10,
    });
    for (let i = 0; i < outer.length; i++) {
      addWallWithMultiOpenings(concrete, outer[i], outer[(i + 1) % outer.length], 0, zWallTop, ops.get(i));
    }
    addRoundedRoofLoft(concrete, spec.rawBodyOuter, spec.bodyCornerRadii, zWallTop, hTotal, rRoof, 8, 3, roofLegoOpts);
    addFoundationPlinth(concrete);
    addInundationShaft(concrete, metal);
    if (details.periscopes) addPeriscopesGeneric(metal, spec.periscopes, hTotal, details.grassMound, roofLegoOpts);

    const printable = mergeAll([concrete, metal]);
    parts.exterior = {
      label: 'Exteriér (1 díl · 2 patra · 4 střílny)',
      mesh: printable, qa: printable.verifyManifold(),
      submeshes: [
        { key: 'concrete', color: MATERIAL_COLORS.concrete, positionsMm: concrete.toPositionArray(mmPerM) },
        ...(metal.faces.length ? [{ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: metal.toPositionArray(mmPerM) }] : []),
      ],
    };
    if (details.grassMound) {
      const grass = new MeshBuilder(1e-5);
      addRoofGrassCap(grass, spec.rawGrassOuter || spec.rawBodyOuter, spec.grassCornerRadii || spec.bodyCornerRadii, hTotal, rRoof, 0.04, 0.14, 3, pCuts, roofLegoOpts);
      parts.grass = {
        label: 'Terénní zához (tráva)',
        mesh: grass, qa: grass.verifyManifold(),
        submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: grass.toPositionArray(mmPerM) }],
      };
    }
    if (embrCol) { const ep = embrCol.buildPart(); if (ep) parts.embrasures = ep; }
  } else {
    // INTERIOR MODE: TRUE 3-PART VERTICAL SPLIT FOR LI/27/A-140Z!
    //   1. parts.korpus      = 1. Dolní bojové patro (0.00 .. zLowerCeil = 2.35 m, 2× dolní střílna K, bez vchodu, žebřík vlevo)
    //   2. parts.horniPatro  = 2. Horní bojové patro (2.35 .. 4.60 m, vč. 25 cm mezipatrové desky s průlezem 65×80 cm vlevo,
    //                          inundační šachtou, mříží R238 vlevo, R241A + nasáváním ventilátoru proti vchodu, dveřmi R239 vpravo!)
    //   3. parts.strecha     = 3. Stropnice 1,06 m s 2× R246 (4.60 .. 5.66 m)
    const useSepEmbr = Boolean(details.separateEmbrasures) && isSeparateEmbrasuresScaleAllowed(spec.scaleDenom);
    const embrCol = useSepEmbr ? new EmbrasurePlateCollector(mmPerM) : null;
    const holeLowerRoom = ensureCW(spec.lowerRoomPolyCCW);
    const holeUpperRoom = ensureCW(spec.upperRoomPolyCCW);
    const holeUpperVest = ensureCW(spec.upperVestPolyCCW);
    const zSplit = zLowerCeil; // 2,35 m
    const hatchCW = ensureCW([[hatch.x0, hatch.y0], [hatch.x1, hatch.y0], [hatch.x1, hatch.y1], [hatch.x0, hatch.y1]]);
    const lowerRimLegoPts = spec.opts.lego ? computeLegoRimPoints(outer, [holeLowerRoom], mmPerM) : [];
    const pushOp = (m, seg, op) => { if (!seg) return; if (!m.has(seg.idx)) m.set(seg.idx, []); m.get(seg.idx).push(op); };

    // --- PART 1: 1. DOLNÍ BOJOVÉ PATRO (0.00 .. 2.35 m) ---
    const lowC = new MeshBuilder(1e-5);
    const lowM = new MeshBuilder(1e-5);
    const lowOuterOps = new Map(), lowRoomOps = new Map();
    for (const em of embrasures.filter(e => e.level === 'lower')) {
      const sOut = findSegmentContaining(outer, em.outXY[0], em.outXY[1], 0.10);
      const sIn  = findSegmentContaining(holeLowerRoom, em.inXY[0], em.inXY[1], 0.12);
      if (!sOut || !sIn) continue;
      const opOut = { u0: sOut.u - (em.concreteOuterW / 2) / sOut.len, u1: sOut.u + (em.concreteOuterW / 2) / sOut.len, z0: em.z - em.concreteOuterH / 2, z1: em.z + em.concreteOuterH / 2 };
      const opIn  = { u0: sIn.u - (em.innerW / 2) / sIn.len, u1: sIn.u + (em.innerW / 2) / sIn.len, z0: em.z - em.innerH / 2, z1: em.z + em.innerH / 2 };
      pushOp(lowOuterOps, sOut, opOut);
      pushOp(lowRoomOps,  sIn,  opIn);
      const rOut = openingRingOnSegment(sOut.a, sOut.b, opOut.u0, opOut.u1, opOut.z0, opOut.z1);
      const rInRaw = openingRingOnSegment(sIn.a, sIn.b, opIn.u0, opIn.u1, opIn.z0, opIn.z1);
      const rIn = [rInRaw[1], rInRaw[0], rInRaw[3], rInRaw[2]];
      const dx = sOut.b[0] - sOut.a[0], dy = sOut.b[1] - sOut.a[1];
      const dirU = [dx / sOut.len, dy / sOut.len], normalIn = [-dy / sOut.len, dx / sOut.len];
      const cXY = [sOut.a[0] + sOut.u * dx, sOut.a[1] + sOut.u * dy];
      const steps = details.embrasureSteps ? em.steps : [em.steps[0], em.steps[em.steps.length - 1]];
      if (embrCol) {
        embrCol.addEmbrasure(lowC, {
          rOut, rInner: rIn, centerXY: cXY, dirU, normalIn, zMid: em.z,
          wallT: em.wallT, innerW: em.innerW, innerH: em.innerH, steps, closedBack: false,
          segMarginM: Math.min(opOut.u0, 1 - opOut.u1) * sOut.len,
          label: em.label || 'D', attachedToUpper: false,
        });
      } else {
        lowC.addSteppedTunnel([rOut, rIn], false);
        addSteppedEmbrasureInsert(lowM, cXY, dirU, normalIn, em.z, em.wallT, steps, em.concreteOuterW - 0.01, em.concreteOuterH - 0.01, false);
      }
    }

    addGenericBottomStamp(lowC, outer, `LI/27 A-140Z 2P`, mmPerM, {
      centerX: 0, centerY: yRearBodyOut * 0.48, maxWidthM: 3.60, maxHeightM: 1.10,
    });
    addLegoFloorTop(lowC, ensureCCW(spec.lowerRoomPolyCCW), [], zLowerFloor, spec.opts.lego, spec.mmPerM);
    for (let i = 0; i < outer.length; i++) addWallWithMultiOpenings(lowC, outer[i], outer[(i + 1) % outer.length], 0, zSplit, lowOuterOps.get(i));
    for (let i = 0; i < holeLowerRoom.length; i++) addWallWithMultiOpenings(lowC, holeLowerRoom[i], holeLowerRoom[(i + 1) % holeLowerRoom.length], zLowerFloor, zSplit, lowRoomOps.get(i));
    if (lowerRimLegoPts.length > 0) {
      addLegoStudCap(lowC, outer, [holeLowerRoom], zSplit, lowerRimLegoPts, mmPerM);
    } else {
      lowC.addHorizontalCap(outer, [holeLowerRoom], zSplit, true);
      if (details.roofPins && spec.pins && spec.pins.list) {
        for (const pp of spec.pins.list) lowC.addFrustum(pp.x, pp.y, spec.pins.r, spec.pins.r * 0.84, zSplit - 0.02, zSplit + spec.pins.h, 12);
      }
    }
    // Lower segment of vertical steel wall ladder mounted on left return wall inside LEFT (-X) hatch bay (0.50 .. 2.33 m!)
    const lx = hatch.x1 - 0.07, ly0 = hatch.y0 + 0.16, ly1 = hatch.y1 - 0.16;
    lowM.addBox(lx - 0.025, ly0 - 0.025, zLowerFloor, lx + 0.025, ly0 + 0.025, zSplit - 0.02);
    lowM.addBox(lx - 0.025, ly1 - 0.025, zLowerFloor, lx + 0.025, ly1 + 0.025, zSplit - 0.02);
    for (let r = 0; r < 6; r++) {
      const rz = zLowerFloor + 0.25 + r * 0.30;
      if (rz < zSplit - 0.06) lowM.addBox(lx - 0.02, ly0 + 0.025, rz - 0.018, lx + 0.02, ly1 - 0.025, rz + 0.018);
    }
    addFoundationPlinth(lowC);

    const eqLowM = new MeshBuilder(1e-5), eqLowW = new MeshBuilder(1e-5), eqLowCrew = new MeshBuilder(1e-5);
    if (equipment.tables) {
      for (const em of embrasures.filter(e => e.level === 'lower')) {
        addGunTableAndMG(eqLowM, eqLowW, em.inXY, em.fireDir, zLowerFloor, mmPerM, true, em.z);
      }
    }
    if (equipment.crew && !spec.opts.lego) {
      for (const p of spec.crew.positions.filter(c => c.z < zSplit)) addSoldier1938(eqLowCrew, p.x, p.y, p.facing, p.z, p.pose);
    }

    // --- PART 2: 2. HORNÍ BOJOVÉ PATRO VČ. MEZIPATROVÉ DESKY 25 cm + INUNDAČNÍ ŠACHTY (2.35 .. 4.60 m) ---
    const upC = new MeshBuilder(1e-5);
    const upM = new MeshBuilder(1e-5);
    const upOuterOps = new Map(), upRoomOps = new Map(), upVestOps = new Map();
    for (const em of embrasures.filter(e => e.level === 'upper')) {
      const sOut = findSegmentContaining(outer, em.outXY[0], em.outXY[1], 0.10);
      const sIn  = findSegmentContaining(holeUpperRoom, em.inXY[0], em.inXY[1], 0.12);
      if (!sOut || !sIn) continue;
      const opOut = { u0: sOut.u - (em.concreteOuterW / 2) / sOut.len, u1: sOut.u + (em.concreteOuterW / 2) / sOut.len, z0: em.z - em.concreteOuterH / 2, z1: em.z + em.concreteOuterH / 2 };
      const opIn  = { u0: sIn.u - (em.innerW / 2) / sIn.len, u1: sIn.u + (em.innerW / 2) / sIn.len, z0: em.z - em.innerH / 2, z1: em.z + em.innerH / 2 };
      pushOp(upOuterOps, sOut, opOut);
      pushOp(upRoomOps,  sIn,  opIn);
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
          label: em.label || 'H', attachedToUpper: true,
        });
      } else {
        upC.addSteppedTunnel([rOut, rIn], false);
        addSteppedEmbrasureInsert(upM, cXY, dirU, normalIn, em.z, em.wallT, steps, em.concreteOuterW - 0.01, em.concreteOuterH - 0.01, false);
      }
    }

    // 1) Outer entrance doorway R238 (outer rear wall -> upper vestibule)
    const dOut = findSegmentContaining(outer, doorX, yRearBodyOut, 0.10);
    const dVest = findSegmentContaining(holeUpperVest, doorX, yRearIn, 0.10);
    if (dOut && dVest) {
      const opOut = { u0: dOut.u - (doorOuterW / 2) / dOut.len, u1: dOut.u + (doorOuterW / 2) / dOut.len, z0: doorOuterSillZ, z1: doorOuterSillZ + doorOuterH };
      const opIn  = { u0: dVest.u - (doorOuterW / 2) / dVest.len, u1: dVest.u + (doorOuterW / 2) / dVest.len, z0: doorOuterSillZ, z1: doorOuterSillZ + doorOuterH };
      pushOp(upOuterOps, dOut, opOut);
      pushOp(upVestOps,  dVest, opIn);
      const rOut = openingRingOnSegment(dOut.a, dOut.b, opOut.u0, opOut.u1, opOut.z0, opOut.z1);
      const rInRaw = openingRingOnSegment(dVest.a, dVest.b, opIn.u0, opIn.u1, opIn.z0, opIn.z1);
      upC.addSteppedTunnel([rOut, [rInRaw[1], rInRaw[0], rInRaw[3], rInRaw[2]]], false);
    }

    // 2) Inner armored doorway R239 on RIGHT (+X) side of vestibule (vestibule -> right casemate!)
    const yDoorMid = (yRearIn + ySpS) / 2;
    const iVest = findSegmentContaining(holeUpperVest, xVestR, yDoorMid, 0.08);
    const iRoom = findSegmentContaining(holeUpperRoom, xR239Room, yDoorMid, 0.08);
    if (iVest && iRoom) {
      const opV = { u0: iVest.u - (doorInnerW / 2) / iVest.len, u1: iVest.u + (doorInnerW / 2) / iVest.len, z0: doorInnerSillZ, z1: doorInnerSillZ + doorInnerH };
      const opR = { u0: iRoom.u - (doorInnerW / 2) / iRoom.len, u1: iRoom.u + (doorInnerW / 2) / iRoom.len, z0: doorInnerSillZ, z1: doorInnerSillZ + doorInnerH };
      pushOp(upVestOps, iVest, opV);
      pushOp(upRoomOps, iRoom, opR);
      const rV = openingRingOnSegment(iVest.a, iVest.b, opV.u0, opV.u1, opV.z0, opV.z1);
      const rRRaw = openingRingOnSegment(iRoom.a, iRoom.b, opR.u0, opR.u1, opR.z0, opR.z1);
      upC.addSteppedTunnel([rV, [rRRaw[1], rRRaw[0], rRRaw[3], rRRaw[2]]], false);
    }

    // 3) Entrance loophole R241A directly opposite entrance on right half of central splinter wall!
    const eVest = findSegmentContaining(holeUpperVest, entrEmbr.xVest, ySpS, 0.08);
    const eRoom = findSegmentContaining(holeUpperRoom, entrEmbr.xRoom, ySpN, 0.08);
    if (eVest && eRoom) {
      const opV = { u0: eVest.u - (entrEmbr.outerW / 2) / eVest.len, u1: eVest.u + (entrEmbr.outerW / 2) / eVest.len, z0: entrEmbr.z - entrEmbr.outerH / 2, z1: entrEmbr.z + entrEmbr.outerH / 2 };
      const opR = { u0: eRoom.u - (entrEmbr.innerW / 2) / eRoom.len, u1: eRoom.u + (entrEmbr.innerW / 2) / eRoom.len, z0: entrEmbr.z - entrEmbr.innerH / 2, z1: entrEmbr.z + entrEmbr.innerH / 2 };
      pushOp(upVestOps, eVest, opV);
      pushOp(upRoomOps, eRoom, opR);
      const rV = openingRingOnSegment(eVest.a, eVest.b, opV.u0, opV.u1, opV.z0, opV.z1);
      const rRRaw = openingRingOnSegment(eRoom.a, eRoom.b, opR.u0, opR.u1, opR.z0, opR.z1);
      const rR = [rRRaw[1], rRRaw[0], rRRaw[3], rRRaw[2]];
      const steps241 = details.embrasureSteps ? entrEmbr.steps : [entrEmbr.steps[0], entrEmbr.steps[entrEmbr.steps.length - 1]];
      if (embrCol) {
        const dx = eVest.b[0] - eVest.a[0], dy = eVest.b[1] - eVest.a[1];
        const dirU = [dx / eVest.len, dy / eVest.len], normalIn = [-dy / eVest.len, dx / eVest.len];
        const cXY = [eVest.a[0] + eVest.u * dx, eVest.a[1] + eVest.u * dy];
        embrCol.addEmbrasure(upC, {
          rOut: rV, rInner: rR, centerXY: cXY, dirU, normalIn, zMid: entrEmbr.z,
          wallT: ySpN - ySpS, innerW: entrEmbr.innerW, innerH: entrEmbr.innerH,
          steps: steps241, closedBack: false,
          segMarginM: Math.min(opV.u0, 1 - opV.u1) * eVest.len, label: 'V', attachedToUpper: true,
        });
      } else {
        upC.addSteppedTunnel([rV, rR], false);
        addSteppedEmbrasureInsert(upM, [entrEmbr.xVest, ySpS], [1, 0], [0, 1], entrEmbr.z, ySpN - ySpS, steps241, entrEmbr.outerW - 0.01, entrEmbr.outerH - 0.01, false);
      }
    }

    // 4) Ventilator fresh-air intake duct & slatted protective grille directly opposite entrance on left half of splinter wall!
    const vVest = findSegmentContaining(holeUpperVest, ventIntake.x, ySpS, 0.08);
    const vRoom = findSegmentContaining(holeUpperRoom, ventIntake.x, ySpN, 0.08);
    if (vVest && vRoom) {
      const opV = { u0: vVest.u - (ventIntake.outerW / 2) / vVest.len, u1: vVest.u + (ventIntake.outerW / 2) / vVest.len, z0: ventIntake.z - ventIntake.outerH / 2, z1: ventIntake.z + ventIntake.outerH / 2 };
      const opR = { u0: vRoom.u - (ventIntake.innerW / 2) / vRoom.len, u1: vRoom.u + (ventIntake.innerW / 2) / vRoom.len, z0: ventIntake.z - ventIntake.innerH / 2, z1: ventIntake.z + ventIntake.innerH / 2 };
      pushOp(upVestOps, vVest, opV);
      pushOp(upRoomOps, vRoom, opR);
      const rV = openingRingOnSegment(vVest.a, vVest.b, opV.u0, opV.u1, opV.z0, opV.z1);
      const rRRaw = openingRingOnSegment(vRoom.a, vRoom.b, opR.u0, opR.u1, opR.z0, opR.z1);
      upC.addSteppedTunnel([rV, [rRRaw[1], rRRaw[0], rRRaw[3], rRRaw[2]]], false);
      // Dark-gray protective louvered intake grille recessed on vestibule face (visible looking into entrance!)
      const gx0 = ventIntake.x - ventIntake.outerW / 2 + 0.008;
      const gx1 = ventIntake.x + ventIntake.outerW / 2 - 0.008;
      const gz0 = ventIntake.z - ventIntake.outerH / 2 + 0.008;
      const gz1 = ventIntake.z + ventIntake.outerH / 2 - 0.008;
      const ft = 0.022;
      upM.addBox(gx0, ySpS + 0.012, gz0, gx1, ySpS + 0.044, gz0 + ft);
      upM.addBox(gx0, ySpS + 0.012, gz1 - ft, gx1, ySpS + 0.044, gz1);
      upM.addBox(gx0, ySpS + 0.015, gz0 + ft + 0.002, gx0 + ft, ySpS + 0.042, gz1 - ft - 0.002);
      upM.addBox(gx1 - ft, ySpS + 0.015, gz0 + ft + 0.002, gx1, ySpS + 0.042, gz1 - ft - 0.002);
      for (const frac of [0.28, 0.50, 0.72]) {
        const sz = gz0 + (gz1 - gz0) * frac;
        upM.addBox(gx0 + ft + 0.002, ySpS + 0.018, sz - 0.010, gx1 - ft - 0.002, ySpS + 0.040, sz + 0.010);
      }
    }

    // 100% FLAT underside of 2nd floor at zSplit (= strop dolního patra + průlez 65×80 cm vlevo + zámky/LEGO!)
    if (lowerRimLegoPts.length > 0) {
      addLegoSocketCap(upC, outer, [hatchCW], zSplit, lowerRimLegoPts, mmPerM);
    } else if (details.roofPins && spec.pins && spec.pins.list) {
      const zSock = zSplit + spec.pins.h + spec.pins.clearH;
      const socketRingsCW = [];
      for (const pp of spec.pins.list) {
        const rc = [];
        for (let k = 0; k < 12; k++) { const an = (2 * Math.PI * k) / 12; rc.push([pp.x + (spec.pins.r + spec.pins.clearR) * Math.cos(an), pp.y + (spec.pins.r + spec.pins.clearR) * Math.sin(an)]); }
        socketRingsCW.push(ensureCW(rc));
      }
      upC.addHorizontalCap(outer, [hatchCW, ...socketRingsCW], zSplit, false);
      for (const ring of socketRingsCW) {
        for (let k = 0; k < ring.length; k++) upC.addVerticalWall(ring[k], ring[(k + 1) % ring.length], zSplit, zSock);
        upC.addHorizontalCap(ring, [], zSock, false);
      }
    } else {
      upC.addHorizontalCap(outer, [hatchCW], zSplit, false);
    }

    for (let i = 0; i < outer.length; i++) addWallWithMultiOpenings(upC, outer[i], outer[(i + 1) % outer.length], zSplit, hKorpus, upOuterOps.get(i));
    for (let k = 0; k < hatchCW.length; k++) upC.addVerticalWall(hatchCW[k], hatchCW[(k + 1) % hatchCW.length], zSplit, zUpperFloor);
    addLegoFloorTop(upC, ensureCCW(spec.upperRoomPolyCCW), [hatchCW], zUpperFloor, spec.opts.lego, spec.mmPerM);
    addLegoFloorTop(upC, ensureCCW(spec.upperVestPolyCCW), [], zUpperFloor, spec.opts.lego, spec.mmPerM);
    for (let i = 0; i < holeUpperRoom.length; i++) addWallWithMultiOpenings(upC, holeUpperRoom[i], holeUpperRoom[(i + 1) % holeUpperRoom.length], zUpperFloor, hKorpus, upRoomOps.get(i));
    for (let i = 0; i < holeUpperVest.length; i++) addWallWithMultiOpenings(upC, holeUpperVest[i], holeUpperVest[(i + 1) % holeUpperVest.length], zUpperFloor, hKorpus, upVestOps.get(i));
    const rimLegoPts = addKorpusTopRimWithJoints(upC, outer, [holeUpperRoom, holeUpperVest], hKorpus, spec.dimsM.hRoof, spec);

    // Robust roof-locked lift-and-drop pintle hinge mounts built directly into CONCRETE upper-floor jambs!
    if (details.doorsGrille && spec.doorsRecommended && spec.doors) {
      addRobustDoorHingeMount(upC, spec.doors.r238Pivot, spec.doors.metrics, zUpperFloor, hKorpus);
      addRobustDoorHingeMount(upC, spec.doors.r239Pivot, spec.doors.metrics, zUpperFloor, hKorpus);
    }

    // Upper handhold segment of steel ladder rising through LEFT (-X) hatch
    upM.addBox(lx - 0.025, ly0 - 0.025, zSplit + 0.02, lx + 0.025, ly0 + 0.025, zUpperFloor + 0.25);
    upM.addBox(lx - 0.025, ly1 - 0.025, zSplit + 0.02, lx + 0.025, ly1 + 0.025, zUpperFloor + 0.25);
    upM.addBox(lx - 0.02, ly0 + 0.025, zUpperFloor + 0.06, lx + 0.02, ly1 - 0.025, zUpperFloor + 0.10);
    // Cantilevered inundation shaft sits flush on zSplit (2.35 m) for support-free flat printing (open doorway in interior mode!)
    addInundationShaft(upC, null, zSplit);

    const eqUpM = new MeshBuilder(1e-5), eqUpW = new MeshBuilder(1e-5), eqUpCrew = new MeshBuilder(1e-5);
    if (equipment.tables) {
      for (const em of embrasures.filter(e => e.level === 'upper')) {
        addGunTableAndMG(eqUpM, eqUpW, em.inXY, em.fireDir, zUpperFloor, mmPerM, true, em.z);
      }
    }
    if (equipment.ventilator) {
      // Hand ventilator R244 mounted in front U-niche aligned straight with fresh-air intake duct!
      const vx = ventIntake.x;
      eqUpM.addBox(vx - 0.12, ySpN + 0.02, zUpperFloor + 0.85, vx + 0.12, ySpN + 0.24, zUpperFloor + 1.15);
      eqUpM.addCylinder(vx, ySpN + 0.13, 0.085, zUpperFloor + 1.14, hKorpus - 0.06, 12);
    }
    if (equipment.crew && !spec.opts.lego) {
      for (const p of spec.crew.positions.filter(c => c.z >= zSplit)) addSoldier1938(eqUpCrew, p.x, p.y, p.facing, p.z, p.pose);
    }

    // --- PART 3: 3. STROPNICE 1,06 m s 2× R246 ---
    const pCuts = periscopeCutouts(spec.periscopes, mmPerM, details.periscopes);
    const roofLegoPts = spec.opts.lego ? computeRoofLegoStuds(spec.rawBodyOuter, spec.bodyCornerRadii, rRoof, 0.06, 3, mmPerM, pCuts) : [];
    const roofLegoOpts = spec.opts.lego ? { lego: true, mmPerM, studPts: roofLegoPts } : null;
    const roofC = new MeshBuilder(1e-5);
    const roofM = new MeshBuilder(1e-5);
    const zFillet = hTotal - rRoof;
    for (let i = 0; i < outer.length; i++) roofC.addVerticalWall(outer[i], outer[(i + 1) % outer.length], hKorpus, zFillet);
    addRoundedRoofLoft(roofC, spec.rawBodyOuter, spec.bodyCornerRadii, zFillet, hTotal, rRoof, 8, 3, roofLegoOpts);
    addRoofBottomWithJoints(roofC, outer, hKorpus, spec.dimsM.hRoof, spec, rimLegoPts);
    if (details.periscopes) addPeriscopesGeneric(roofM, spec.periscopes, hTotal, details.grassMound, roofLegoOpts);

    let roofGrass = null;
    if (details.grassMound) {
      roofGrass = new MeshBuilder(1e-5);
      addRoofGrassCap(roofGrass, spec.rawGrassOuter || spec.rawBodyOuter, spec.grassCornerRadii || spec.bodyCornerRadii, hTotal, rRoof, 0.04, 0.14, 3, pCuts, roofLegoOpts);
    }

    const periRes = spec.opts.lego ? null : buildInteriorPeriscopesForBunker(spec, {
      hFloorFn: () => zUpperFloor,
      zCeilFn: () => hKorpus,
      crewPositions: spec.crew.positions.filter(c => c.z >= zSplit),
      roomCentroidXY: [0, -1.75],
    });
    const lowBare = mergeAll([lowC, lowM]);
    const lowEqOnly = mergeAll([eqLowM, eqLowW, eqLowCrew]);
    const lowFull = mergeAll([lowC, lowM, eqLowM, eqLowW, eqLowCrew]);
    const upBare = mergeAll([upC, upM]);
    const upEqOnly = mergeAll([eqUpM, eqUpW, eqUpCrew, periRes && periRes.allMb]);
    const upFull = mergeAll([upC, upM, eqUpM, eqUpW, eqUpCrew, periRes && periRes.heldMb]);
    const roofFull = mergeAll([roofC, roofM]);

    parts.korpus = {
      label: '1. Dolní bojové patro (2× střílna K, bez vchodu, žebřík)',
      mesh: lowBare, combinedMesh: lowFull,
      qa: lowBare.verifyManifold(), combinedQa: lowFull.verifyManifold(),
      submeshes: [
        { key: 'concrete', color: MATERIAL_COLORS.concrete, positionsMm: lowC.toPositionArray(mmPerM) },
        ...(lowM.faces.length ? [{ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: lowM.toPositionArray(mmPerM) }] : []),
      ],
    };
    const lowEqSubs = [];
    if (eqLowW.faces.length)    lowEqSubs.push({ key: 'woodFurniture', color: MATERIAL_COLORS.woodFurniture, positionsMm: eqLowW.toPositionArray(mmPerM) });
    if (eqLowM.faces.length)    lowEqSubs.push({ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: eqLowM.toPositionArray(mmPerM) });
    if (eqLowCrew.faces.length) lowEqSubs.push(makeCrewSubmesh(eqLowCrew, mmPerM, MATERIAL_COLORS.crew));
    if (lowEqSubs.length) parts.equipmentLower = { label: 'Výzbroj dolního patra (2× kulomet)', mesh: lowEqOnly, qa: lowEqOnly.verifyManifold(), submeshes: lowEqSubs };

    parts.horniPatro = {
      label: '2. Horní bojové patro (vč. stropu dolního patra s průlezem 65×80 cm + inundační šachta)',
      mesh: upBare, combinedMesh: upFull,
      qa: upBare.verifyManifold(), combinedQa: upFull.verifyManifold(),
      submeshes: [
        { key: 'concrete', color: MATERIAL_COLORS.concrete, positionsMm: upC.toPositionArray(mmPerM) },
        ...(upM.faces.length ? [{ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: upM.toPositionArray(mmPerM) }] : []),
      ],
    };
    const upEqSubs = [];
    if (eqUpW.faces.length)    upEqSubs.push({ key: 'woodFurniture', color: MATERIAL_COLORS.woodFurniture, positionsMm: eqUpW.toPositionArray(mmPerM) });
    if (eqUpM.faces.length)    upEqSubs.push({ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: eqUpM.toPositionArray(mmPerM) });
    if (periRes)               upEqSubs.push(periRes.submesh);
    if (eqUpCrew.faces.length) upEqSubs.push(makeCrewSubmesh(eqUpCrew, mmPerM, MATERIAL_COLORS.crew));
    if (upEqSubs.length) parts.equipment = { label: 'Výzbroj horního patra (2× kulomet)', mesh: upEqOnly, qa: upEqOnly.verifyManifold(), submeshes: upEqSubs };
    if (periRes) parts.interiorPeriscopes = periRes.part;

    const roofSubs = [{ key: 'concreteRoof', color: MATERIAL_COLORS.concreteRoof, positionsMm: roofC.toPositionArray(mmPerM) }];
    if (roofM.faces.length) roofSubs.push({ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: roofM.toPositionArray(mmPerM) });
    if (roofGrass) roofSubs.push({ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: roofGrass.toPositionArray(mmPerM) });
    parts.strecha = { label: '3. Stropnice 1,06 m s 2× R246 (oddělávací)', mesh: roofFull, qa: roofFull.verifyManifold(), submeshes: roofSubs };
    if (roofGrass) parts.grass = { label: 'Trávník na stropnici', mesh: roofGrass, qa: roofGrass.verifyManifold(), attachedToRoof: true, submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: roofGrass.toPositionArray(mmPerM) }] };
    if (details.doorsGrille && spec.doorsRecommended && spec.doors) {
      const dg = buildGenericArticulatedDoors(spec);
      parts.doorsGrille = {
        label: 'Otočná mříž R238 + pancéřové dveře R239 (horní patro · tisk na plocho)',
        mesh: dg.printPlate, assembledMesh: dg.assembled,
        qa: dg.printPlate.verifyManifold(), assembledQa: dg.assembled.verifyManifold(),
        submeshes: [{ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: dg.assembled.toPositionArray(mmPerM) }],
      };
    }
    if (embrCol) { const ep = embrCol.buildPart(); if (ep) parts.embrasures = ep; }
  }
  return { spec, parts };
}

function buildA160XModel(spec) {
  const { mmPerM, embrasures, hatch, stairWalls, lowerDoor, exhaustVents } = spec;
  const {
    zLowerFloor, zLowerCeil, zUpperFloor, hKorpus, hTotal, rRoof, tSide, hRoof, tRear,
  } = spec.dimsM;
  const { yRearOut, pFrontInL, pSideRearInL, pFrontInR, pSideRearInR } = spec.coords;
  const { details, equipment } = spec.opts;
  const outer = ensureCCW(spec.bodyOuterRing);
  const parts = {};
  const zSplit = zLowerCeil;
  const flueCW = stairWalls.flueHoleCW;

  const pCuts = periscopeCutouts(spec.periscopes, mmPerM, details.periscopes);
  if (!spec.opts.lego) {
    for (const fx of [-0.22, +0.16, +0.54]) pCuts.push({ x: fx, y: -1.62, r: 0.16 });
  }

  const addRoofChimneyHood = (cMb, mMb) => {
    // Hlava komínku nad stropnicí (+0,25 m): plná šířka i hloubka komínku, nahoře zaslepená, otevřená do týla se svislou mříží
    const zBase = hTotal - 0.002;
    const zCapBot = hTotal + 0.17;
    const zTop = hTotal + 0.25;
    cMb.addBox(-0.60, -1.55, zBase, -0.35, -1.15, zCapBot);
    cMb.addBox(+0.68, -1.55, zBase, +0.93, -1.15, zCapBot);
    cMb.addBox(-0.352, -1.25, zBase, +0.682, -1.15, zCapBot);
    cMb.addBox(-0.60, -1.55, zCapBot - 0.002, +0.93, -1.15, zTop);
    const nBars = mmPerM < 15 ? 11 : 17;
    const barW = Math.max(0.016, 0.45 / mmPerM);
    const barD = Math.max(0.016, 0.45 / mmPerM);
    for (let i = 1; i <= nBars; i++) {
      const bx = -0.35 + (1.03 * i) / (nBars + 1);
      mMb.addBox(bx - barW / 2, -1.52 - barD / 2, zBase, bx + barW / 2, -1.52 + barD / 2, zCapBot + 0.002);
    }
  };

  const addFlushExhaustOutlets = (cMb, mMb, outerOpsMap) => {
    for (const ev of exhaustVents) {
      const seg = findSegmentContaining(outer, ev.outXY[0], ev.outXY[1], 0.12);
      if (!seg) continue;
      const sz = 0.22;
      const du = (sz / 2) / seg.len;
      const op = { u0: seg.u - du, u1: seg.u + du, z0: ev.z - sz / 2, z1: ev.z + sz / 2 };
      if (!outerOpsMap.has(seg.idx)) outerOpsMap.set(seg.idx, []);
      outerOpsMap.get(seg.idx).push(op);
      const r0 = openingRingOnSegment(seg.a, seg.b, op.u0, op.u1, op.z0, op.z1);
      const dx = seg.b[0] - seg.a[0], dy = seg.b[1] - seg.a[1];
      const dirU = [dx / seg.len, dy / seg.len], normalIn = [-dy / seg.len, dx / seg.len];
      const cXY = [seg.a[0] + seg.u * dx, seg.a[1] + seg.u * dy];
      const r1 = centeredRectRing(cXY, dirU, normalIn, 0.045, sz, ev.z, sz);
      cMb.addSteppedTunnel([r0, r1], true);
      const nx = ev.nx, ny = ev.ny, ang = Math.atan2(ny, nx) - Math.PI / 2;
      const cx = ev.outXY[0] - nx * 0.022, cy = ev.outXY[1] - ny * 0.022;
      const tx = -ny, ty = nx, barT = 0.020, sideOff = sz / 2 - barT / 2;
      mMb.addRotatedBox(cx, cy, sz, 0.04, ang, ev.z - sz / 2, ev.z - sz / 2 + barT);
      mMb.addRotatedBox(cx, cy, sz, 0.04, ang, ev.z + sz / 2 - barT, ev.z + sz / 2);
      mMb.addRotatedBox(cx - tx * sideOff, cy - ty * sideOff, barT, 0.036, ang, ev.z - sz / 2 + barT + 0.002, ev.z + sz / 2 - barT - 0.002);
      mMb.addRotatedBox(cx + tx * sideOff, cy + ty * sideOff, barT, 0.036, ang, ev.z - sz / 2 + barT + 0.002, ev.z + sz / 2 - barT - 0.002);
      for (const dz of [-0.045, 0, +0.045]) {
        mMb.addRotatedBox(ev.outXY[0] - nx * 0.016, ev.outXY[1] - ny * 0.016, sz - barT * 2 - 0.008, 0.018, ang, ev.z + dz - 0.009, ev.z + dz + 0.009);
      }
      mMb.addLimb([ev.outXY[0] - nx * (tRear - 0.08), ev.outXY[1] - ny * (tRear - 0.08), ev.z], [ev.outXY[0] - nx * 0.03, ev.outXY[1] - ny * 0.03, ev.z], ev.r * 0.94, ev.r * 0.94, 12);
    }
  };

  const roofLegoPts = spec.opts.lego ? computeRoofLegoStuds(spec.rawBodyOuter, spec.bodyCornerRadii, rRoof, 0.14, 2, mmPerM, []) : [];
  const roofLegoOpts = spec.opts.lego ? { lego: true, mmPerM, studPts: roofLegoPts } : null;

  if (spec.opts.mode === 'exterior') {
    const concrete = new MeshBuilder(1e-5);
    const metal = new MeshBuilder(1e-5);
    const zWallTop = hTotal - rRoof;
    const ops = new Map();
    const pushOp = (seg, op) => { if (!seg) return; if (!ops.has(seg.idx)) ops.set(seg.idx, []); ops.get(seg.idx).push(op); };

    // 2× upper embrasures
    const useSepEmbr = Boolean(details.separateEmbrasures) && isSeparateEmbrasuresScaleAllowed(spec.scaleDenom);
    const embrCol = useSepEmbr ? new EmbrasurePlateCollector(mmPerM) : null;
    for (let ei = 0; ei < embrasures.length; ei++) {
      const em = embrasures[ei];
      const seg = findSegmentContaining(outer, em.outXY[0], em.outXY[1], 0.10);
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
          segMarginM: Math.min(op.u0, 1 - op.u1) * seg.len,
          label: ei === 0 ? 'L' : 'P',
        });
      } else {
        const r1 = centeredRectRing(cXY, dirU, normalIn, em.wallT * 0.84, em.concreteOuterW - 0.02, em.z, em.concreteOuterH - 0.02);
        concrete.addSteppedTunnel([r0, r1], true);
        addSteppedEmbrasureInsert(metal, cXY, dirU, normalIn, em.z, em.wallT, steps, em.concreteOuterW - 0.01, em.concreteOuterH - 0.01, true);
      }
    }

    // Lower entrance doorway directly under LEFT embrasure!
    const segDoor = findSegmentContaining(outer, lowerDoor.outXY[0], lowerDoor.outXY[1], 0.10);
    if (segDoor) {
      const du = (lowerDoor.w / 2) / segDoor.len;
      const op = { u0: segDoor.u - du, u1: segDoor.u + du, z0: lowerDoor.sillZ, z1: lowerDoor.sillZ + lowerDoor.h };
      pushOp(segDoor, op);
      const r0 = openingRingOnSegment(segDoor.a, segDoor.b, op.u0, op.u1, op.z0, op.z1);
      const dx = segDoor.b[0] - segDoor.a[0], dy = segDoor.b[1] - segDoor.a[1];
      const dirU = [dx / segDoor.len, dy / segDoor.len], normalIn = [-dy / segDoor.len, dx / segDoor.len];
      const cXY = [segDoor.a[0] + segDoor.u * dx, segDoor.a[1] + segDoor.u * dy];
      const r1 = centeredRectRing(cXY, dirU, normalIn, tSide * 0.80, lowerDoor.w, (op.z0 + op.z1) / 2, lowerDoor.h);
      concrete.addSteppedTunnel([r0, r1], true);
    }

    const roofLegoPts = spec.opts.lego ? computeRoofLegoStuds(spec.rawBodyOuter, spec.bodyCornerRadii, rRoof, 0.06, 3, mmPerM, pCuts) : [];
    const roofLegoOpts = spec.opts.lego ? { lego: true, mmPerM, studPts: roofLegoPts } : null;

    addFlushExhaustOutlets(concrete, metal, ops);
    addGenericBottomStamp(concrete, outer, `5/1242 A-160X`, mmPerM, {
      centerX: 0, centerY: yRearOut * 0.50, maxWidthM: 3.40, maxHeightM: 1.05,
    });
    for (let i = 0; i < outer.length; i++) {
      addWallWithMultiOpenings(concrete, outer[i], outer[(i + 1) % outer.length], 0, zWallTop, ops.get(i));
    }
    addRoundedRoofLoft(concrete, spec.rawBodyOuter, spec.bodyCornerRadii, zWallTop, hTotal, rRoof, 8, 3, roofLegoOpts, spec.opts.lego ? [] : [flueCW]);
    if (!spec.opts.lego) {
      for (let k = 0; k < flueCW.length; k++) concrete.addVerticalWall(flueCW[k], flueCW[(k + 1) % flueCW.length], hKorpus, hTotal);
      concrete.addHorizontalCap(flueCW, [], hKorpus, true);
      addRoofChimneyHood(concrete, metal);
    }
    if (details.periscopes) addPeriscopesGeneric(metal, spec.periscopes, hTotal, details.grassMound, roofLegoOpts);

    const printable = mergeAll([concrete, metal]);
    parts.exterior = {
      label: 'Exteriér (1 díl · 2 patra · vstup pod střílnou)',
      mesh: printable, qa: printable.verifyManifold(),
      submeshes: [
        { key: 'concrete', color: MATERIAL_COLORS.concrete, positionsMm: concrete.toPositionArray(mmPerM) },
        ...(metal.faces.length ? [{ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: metal.toPositionArray(mmPerM) }] : []),
      ],
    };
    if (details.grassMound) {
      const grass = new MeshBuilder(1e-5);
      const grassCuts160 = !spec.opts.lego
        ? [...pCuts.filter(c => !(c.x > -0.80 && c.x < 1.10 && c.y > -1.90 && c.y < -1.00)), { poly: [[-0.64, -1.82], [0.97, -1.82], [0.97, -1.11], [-0.64, -1.11]] }]
        : pCuts;
      addRoofGrassCap(grass, spec.rawGrassOuter || spec.rawBodyOuter, spec.grassCornerRadii || spec.bodyCornerRadii, hTotal, rRoof, 0.04, 0.14, 3, grassCuts160, roofLegoOpts);
      parts.grass = {
        label: 'Terénní zához (tráva)',
        mesh: grass, qa: grass.verifyManifold(),
        submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: grass.toPositionArray(mmPerM) }],
      };
    }
    if (embrCol) { const ep = embrCol.buildPart(); if (ep) parts.embrasures = ep; }
  } else {
    // INTERIOR MODE: TRUE 3-PART VERTICAL SPLIT FOR 5/1242/A-160 X!
    const holeLowerRoom = ensureCW(spec.lowerRoomPolyCCW);
    const holeUpperRoom = ensureCW(spec.upperRoomPolyCCW);
    const hatchCW = ensureCW([[hatch.x0, hatch.y0], [hatch.x1, hatch.y0], [hatch.x1, hatch.y1], [hatch.x0, hatch.y1]]);
    const lowerRimLegoPts = spec.opts.lego ? computeLegoRimPoints(outer, [holeLowerRoom], mmPerM) : [];
    const pushOp = (m, seg, op) => { if (!seg) return; if (!m.has(seg.idx)) m.set(seg.idx, []); m.get(seg.idx).push(op); };

    // --- PART 1: 1. DOLNÍ PATRO (0.00 .. zSplit = 2.20 m, vstup zleva pod střílnou, šachta, komora K) ---
    const lowC = new MeshBuilder(1e-5);
    const lowM = new MeshBuilder(1e-5);
    const lowOuterOps = new Map(), lowRoomOps = new Map();
    const dOut = findSegmentContaining(outer, lowerDoor.outXY[0], lowerDoor.outXY[1], 0.10);
    const dIn  = findSegmentContaining(holeLowerRoom, lowerDoor.inXY[0], lowerDoor.inXY[1], 0.12);
    if (dOut && dIn) {
      const opOut = { u0: dOut.u - (lowerDoor.w / 2) / dOut.len, u1: dOut.u + (lowerDoor.w / 2) / dOut.len, z0: lowerDoor.sillZ, z1: lowerDoor.sillZ + lowerDoor.h };
      const opIn  = { u0: dIn.u - (lowerDoor.w / 2) / dIn.len,   u1: dIn.u + (lowerDoor.w / 2) / dIn.len,   z0: lowerDoor.sillZ, z1: lowerDoor.sillZ + lowerDoor.h };
      pushOp(lowOuterOps, dOut, opOut);
      pushOp(lowRoomOps,  dIn,  opIn);
      const rOut = openingRingOnSegment(dOut.a, dOut.b, opOut.u0, opOut.u1, opOut.z0, opOut.z1);
      const rInRaw = openingRingOnSegment(dIn.a, dIn.b, opIn.u0, opIn.u1, opIn.z0, opIn.z1);
      lowC.addSteppedTunnel([rOut, [rInRaw[1], rInRaw[0], rInRaw[3], rInRaw[2]]], false);
    }

    addGenericBottomStamp(lowC, outer, `5/1242 A-160X`, mmPerM, {
      centerX: 0, centerY: yRearOut * 0.50, maxWidthM: 3.40, maxHeightM: 1.05,
    });
    addLegoFloorTop(lowC, ensureCCW(spec.lowerRoomPolyCCW), [], zLowerFloor, spec.opts.lego, mmPerM);
    for (let i = 0; i < outer.length; i++) addWallWithMultiOpenings(lowC, outer[i], outer[(i + 1) % outer.length], 0, zSplit, lowOuterOps.get(i));
    for (let i = 0; i < holeLowerRoom.length; i++) addWallWithMultiOpenings(lowC, holeLowerRoom[i], holeLowerRoom[(i + 1) % holeLowerRoom.length], zLowerFloor, zSplit, lowRoomOps.get(i));
    if (lowerRimLegoPts.length > 0) {
      addLegoStudCap(lowC, outer, [holeLowerRoom], zSplit, lowerRimLegoPts, mmPerM);
    } else {
      lowC.addHorizontalCap(outer, [holeLowerRoom], zSplit, true);
      if (details.roofPins && spec.pins && spec.pins.list) {
        for (const pp of spec.pins.list) lowC.addFrustum(pp.x, pp.y, spec.pins.r, spec.pins.r * 0.84, zSplit - 0.02, zSplit + spec.pins.h, 12);
      }
    }
    // Vstupní mříž 20 cm od vnějšího prahu ve vstupním otvoru (panty na čelní zdi) + dveře těsně před šachtou (práh a překlad 15 cm)
    if (!spec.opts.lego) {
      const zLW0 = zLowerFloor + 0.002, zLW1 = zSplit - 0.004;
      lowC.addBox(-0.68, -1.146, zLW0, -0.58, -0.506, zLowerFloor + 0.15);
      lowC.addBox(-0.68, -1.146, zSplit - 0.15, -0.58, -0.506, zLW1);
    }
    const useArticulatedDoors = details.doorsGrille && spec.doorsRecommended && spec.doors;
    if (useArticulatedDoors) {
      addRobustDoorHingeMount(lowC, spec.doors.r238Pivot, spec.doors.metrics, zLowerFloor, zSplit);
      addRobustDoorHingeMount(lowC, spec.doors.r239Pivot, spec.doors.metrics, zLowerFloor + 0.15, zSplit - 0.15);
    } else {
      const grCx = lowerDoor.outXY[0] - lowerDoor.dirOut[0] * 0.20;
      const grCy = lowerDoor.outXY[1] - lowerDoor.dirOut[1] * 0.20;
      lowM.addBox(grCx - 0.025, grCy - 0.26, lowerDoor.sillZ + 0.02, grCx + 0.025, grCy + 0.26, lowerDoor.sillZ + lowerDoor.h - 0.04);
      lowM.addBox(-0.65, -1.13, zLowerFloor + 0.15, -0.61, -0.52, zSplit - 0.15);
    }

    // Kramle na čelní stěně (v polovině šířky šachty x = +0.035, y = -0.54)
    const kxFront = (hatch.x0 + hatch.x1) / 2, kyFront = -0.54;
    for (let r = 0; r < 6; r++) {
      const rz = zLowerFloor + 0.28 + r * 0.30;
      if (rz < zSplit - 0.06) lowM.addBox(kxFront - 0.16, kyFront - 0.025, rz - 0.018, kxFront + 0.16, kyFront + 0.025, rz + 0.018);
    }
    // Další kramle POUZE ve spodním patře ve stěně naproti vstupnímu otvoru (x = +0.64, y = -0.82)
    const kxOpp = hatch.x1 - 0.03, kyOpp = -0.82;
    for (let r = 0; r < 6; r++) {
      const rz = zLowerFloor + 0.28 + r * 0.30;
      if (rz < zSplit - 0.06) lowM.addBox(kxOpp - 0.025, kyOpp - 0.16, rz - 0.018, kxOpp + 0.025, kyOpp + 0.16, rz + 0.018);
    }

    // --- PART 2: 2. HORNÍ BOJOVÉ PATRO (2.20 .. 4.39 m) ---
    const useSepEmbr = Boolean(details.separateEmbrasures) && isSeparateEmbrasuresScaleAllowed(spec.scaleDenom);
    const embrCol = useSepEmbr ? new EmbrasurePlateCollector(mmPerM) : null;
    const upC = new MeshBuilder(1e-5);
    const upM = new MeshBuilder(1e-5);
    const upOuterOps = new Map(), upRoomOps = new Map();
    for (let ei = 0; ei < embrasures.length; ei++) {
      const em = embrasures[ei];
      const sOut = findSegmentContaining(outer, em.outXY[0], em.outXY[1], 0.10);
      const sIn  = findSegmentContaining(holeUpperRoom, em.inXY[0], em.inXY[1], 0.12);
      if (!sOut || !sIn) continue;
      const opOut = { u0: sOut.u - (em.concreteOuterW / 2) / sOut.len, u1: sOut.u + (em.concreteOuterW / 2) / sOut.len, z0: em.z - em.concreteOuterH / 2, z1: em.z + em.concreteOuterH / 2 };
      const opIn  = { u0: sIn.u - (em.innerW / 2) / sIn.len, u1: sIn.u + (em.innerW / 2) / sIn.len, z0: em.z - em.innerH / 2, z1: em.z + em.innerH / 2 };
      pushOp(upOuterOps, sOut, opOut);
      pushOp(upRoomOps,  sIn,  opIn);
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
          label: ei === 0 ? 'L' : 'P', attachedToUpper: true,
        });
      } else {
        upC.addSteppedTunnel([rOut, rIn], false);
        addSteppedEmbrasureInsert(upM, cXY, dirU, normalIn, em.z, em.wallT, steps, em.concreteOuterW - 0.01, em.concreteOuterH - 0.01, false);
      }
    }

    if (lowerRimLegoPts.length > 0) {
      addLegoSocketCap(upC, outer, [hatchCW], zSplit, lowerRimLegoPts, mmPerM);
    } else if (details.roofPins && spec.pins && spec.pins.list) {
      const zSock = zSplit + spec.pins.h + spec.pins.clearH;
      const socketRingsCW = [];
      for (const pp of spec.pins.list) {
        const rc = [];
        for (let k = 0; k < 12; k++) { const an = (2 * Math.PI * k) / 12; rc.push([pp.x + (spec.pins.r + spec.pins.clearR) * Math.cos(an), pp.y + (spec.pins.r + spec.pins.clearR) * Math.sin(an)]); }
        socketRingsCW.push(ensureCW(rc));
      }
      upC.addHorizontalCap(outer, [hatchCW, ...socketRingsCW], zSplit, false);
      for (const ring of socketRingsCW) {
        for (let k = 0; k < ring.length; k++) upC.addVerticalWall(ring[k], ring[(k + 1) % ring.length], zSplit, zSock);
        upC.addHorizontalCap(ring, [], zSock, false);
      }
    } else {
      upC.addHorizontalCap(outer, [hatchCW], zSplit, false);
    }

    addFlushExhaustOutlets(upC, upM, upOuterOps);
    for (let i = 0; i < outer.length; i++) addWallWithMultiOpenings(upC, outer[i], outer[(i + 1) % outer.length], zSplit, hKorpus, upOuterOps.get(i));
    for (let k = 0; k < hatchCW.length; k++) upC.addVerticalWall(hatchCW[k], hatchCW[(k + 1) % hatchCW.length], zSplit, zUpperFloor);
    addLegoFloorTop(upC, ensureCCW(spec.upperRoomPolyCCW), [hatchCW], zUpperFloor, spec.opts.lego, mmPerM);
    for (let i = 0; i < holeUpperRoom.length; i++) addWallWithMultiOpenings(upC, holeUpperRoom[i], holeUpperRoom[(i + 1) % holeUpperRoom.length], zUpperFloor, hKorpus, upRoomOps.get(i));
    const rimLegoPts = addKorpusTopRimWithJoints(upC, outer, [holeUpperRoom], hKorpus, hRoof, spec);

    // Silná dutá příčka / komínek sání vzduchu (40 cm směrem k týlu, uvnitř dutá až skrz střechu) + levé a pravé rameno (bez malých bočních zídek!)
    if (!spec.opts.lego) {
      const zW0 = zUpperFloor + 0.002, zW1 = hKorpus - 0.002;
      upC.addExtrudedPoly(stairWalls.chimneyOuterCCW, [stairWalls.flueHoleCW], zW0, zW1);
      upC.addBox(stairWalls.xL0, stairWalls.yArmRear, zW0, stairWalls.xL1, stairWalls.yChimRear - 0.004, zW1);
      upC.addBox(stairWalls.xR0, stairWalls.yArmRear, zW0, stairWalls.xR1, stairWalls.yChimRear - 0.004, zW1);
    }

    // Kramle na čelní stěně pokračují v šachtě do cca 40 % výšky horního patra (+0,80 m)
    for (let r = 0; r < 3; r++) {
      const rz = zUpperFloor + 0.14 + r * 0.30;
      if (rz <= zUpperFloor + 0.82) upM.addBox(kxFront - 0.16, kyFront - 0.025, rz - 0.018, kxFront + 0.16, kyFront + 0.025, rz + 0.018);
    }

    const eqUpM = new MeshBuilder(1e-5), eqUpW = new MeshBuilder(1e-5), eqUpCrew = new MeshBuilder(1e-5);
    if (equipment.tables) {
      for (const em of embrasures) {
        addGunTableAndMG(eqUpM, eqUpW, em.inXY, em.fireDir, zUpperFloor, mmPerM, true, em.z);
      }
    }
    if (equipment.ventilator) {
      // Ventilátor posunutý doprava na pozici u pravého ramene komínku
      eqUpM.addBox(stairWalls.ventX - 0.11, stairWalls.yChimRear - 0.20, zUpperFloor + 0.80, stairWalls.ventX + 0.11, stairWalls.yChimRear - 0.02, zUpperFloor + 1.15);
      eqUpM.addCylinder(stairWalls.ventX, stairWalls.yChimRear - 0.09, 0.075, zUpperFloor + 1.14, zUpperFloor + 1.45, 12);
      // Lapače zplodin (obloukové digestoře nad oběma střílnami + potrubí k výdechům na zadních zkoseních)
      for (const ev of exhaustVents) {
        const pF = ev.side < 0 ? pFrontInL : pFrontInR;
        const pR = ev.side < 0 ? pSideRearInL : pSideRearInR;
        const em = embrasures[ev.side < 0 ? 0 : 1];
        const segLen = Math.hypot(pR[0] - pF[0], pR[1] - pF[1]);
        const tx = (pF[0] - pR[0]) / segLen, ty = (pF[1] - pR[1]) / segLen;
        const ux = em.fireDir[0], uy = em.fireDir[1];
        const sRear = 0.10, sFront = Math.max(sRear + 0.40, segLen - 0.14);
        const midXY = [pR[0] + tx * ((sRear + sFront) / 2), pR[1] + ty * ((sRear + sFront) / 2)];
        const halfSpan = (sFront - sRear) / 2, depth = 0.34, thick = 0.03;
        const outerArc = [], innerArc = [];
        for (let i = 0; i <= 12; i++) {
          const a = -Math.PI / 2 + (Math.PI * i) / 12;
          const dO = depth * Math.pow(Math.max(0, Math.cos(a)), 0.75);
          const dI = Math.max(0.02, (depth - thick) * Math.pow(Math.max(0, Math.cos(a)), 0.75));
          const sO = halfSpan * Math.sin(a), sI = Math.max(0.1, halfSpan - thick * 1.4) * Math.sin(a);
          outerArc.push([midXY[0] + tx * sO - ux * dO, midXY[1] + ty * sO - uy * dO]);
          innerArc.push([midXY[0] + tx * sI - ux * dI, midXY[1] + ty * sI - uy * dI]);
        }
        eqUpM.addExtrudedPoly(ensureCCW([...outerArc, ...innerArc.reverse()]), [], hKorpus - 0.24, hKorpus - 0.02);
        const pInHood = [pR[0] + tx * (sRear + 0.24) - ux * 0.15, pR[1] + ty * (sRear + 0.24) - uy * 0.15, ev.z];
        eqUpM.addLimb(pInHood, [ev.inXY[0], ev.inXY[1], ev.z], ev.r, ev.r, 12);
      }
    }
    if (equipment.crew && !spec.opts.lego) {
      for (const p of spec.crew.positions.filter(c => c.z >= zSplit)) addSoldier1938(eqUpCrew, p.x, p.y, p.facing, p.z, p.pose);
    }

    // --- PART 3: 3. STROPNICE 0,40 m s 2× R246 + PRŮCHOZÍ DÍRA KOMÍNKU + HLAVA NAD STROPNICÍ ---
    const roofLegoPts = spec.opts.lego ? computeRoofLegoStuds(spec.rawBodyOuter, spec.bodyCornerRadii, rRoof, 0.06, 3, mmPerM, pCuts) : [];
    const roofLegoOpts = spec.opts.lego ? { lego: true, mmPerM, studPts: roofLegoPts } : null;
    const roofC = new MeshBuilder(1e-5);
    const roofM = new MeshBuilder(1e-5);
    const zFillet = hTotal - rRoof;
    for (let i = 0; i < outer.length; i++) roofC.addVerticalWall(outer[i], outer[(i + 1) % outer.length], hKorpus, zFillet);
    addRoundedRoofLoft(roofC, spec.rawBodyOuter, spec.bodyCornerRadii, zFillet, hTotal, rRoof, 8, 3, roofLegoOpts, spec.opts.lego ? [] : [flueCW]);
    addRoofBottomWithJoints(roofC, outer, hKorpus, hRoof, spec, rimLegoPts, spec.pins, spec.opts.lego ? [] : [flueCW]);
    if (!spec.opts.lego) {
      for (let k = 0; k < flueCW.length; k++) roofC.addVerticalWall(flueCW[k], flueCW[(k + 1) % flueCW.length], hKorpus, hTotal);
      addRoofChimneyHood(roofC, roofM);
    }
    if (details.periscopes) addPeriscopesGeneric(roofM, spec.periscopes, hTotal, details.grassMound, roofLegoOpts);

    let roofGrass = null;
    if (details.grassMound) {
      roofGrass = new MeshBuilder(1e-5);
      const grassCuts160 = !spec.opts.lego
        ? [...pCuts.filter(c => !(c.x > -0.80 && c.x < 1.10 && c.y > -1.90 && c.y < -1.00)), { poly: [[-0.64, -1.82], [0.97, -1.82], [0.97, -1.11], [-0.64, -1.11]] }]
        : pCuts;
      addRoofGrassCap(roofGrass, spec.rawGrassOuter || spec.rawBodyOuter, spec.grassCornerRadii || spec.bodyCornerRadii, hTotal, rRoof, 0.04, 0.14, 3, grassCuts160, roofLegoOpts);
    }

    const periRes = spec.opts.lego ? null : buildInteriorPeriscopesForBunker(spec, {
      hFloorFn: () => spec.dimsM.hFloor,
      zCeilFn: () => hKorpus,
      hRoofSafe: Math.max(0.18, hRoof),
      crewPositions: spec.crew.positions.filter(c => c.z >= zSplit),
      roomCentroidXY: [0, -1.55],
    });
    const lowFull = mergeAll([lowC, lowM]);
    const upBare = mergeAll([upC, upM]);
    const upEqOnly = mergeAll([eqUpM, eqUpW, eqUpCrew, periRes && periRes.allMb]);
    const upFull = mergeAll([upC, upM, eqUpM, eqUpW, eqUpCrew, periRes && periRes.heldMb]);
    const roofFull = mergeAll([roofC, roofM]);

    parts.korpus = {
      label: '1. Dolní patro (vstup pod střílnou, šachta, komora K)',
      mesh: lowFull, combinedMesh: lowFull,
      qa: lowFull.verifyManifold(), combinedQa: lowFull.verifyManifold(),
      submeshes: [
        { key: 'concrete', color: MATERIAL_COLORS.concrete, positionsMm: lowC.toPositionArray(mmPerM) },
        ...(lowM.faces.length ? [{ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: lowM.toPositionArray(mmPerM) }] : []),
      ],
    };
    parts.horniPatro = {
      label: '2. Horní bojové patro (2× střílna, mezipatrová deska 19 cm, šachta)',
      mesh: upBare, combinedMesh: upFull,
      qa: upBare.verifyManifold(), combinedQa: upFull.verifyManifold(),
      submeshes: [
        { key: 'concrete', color: MATERIAL_COLORS.concrete, positionsMm: upC.toPositionArray(mmPerM) },
        ...(upM.faces.length ? [{ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: upM.toPositionArray(mmPerM) }] : []),
      ],
    };
    const upEqSubs = [];
    if (eqUpW.faces.length)    upEqSubs.push({ key: 'woodFurniture', color: MATERIAL_COLORS.woodFurniture, positionsMm: eqUpW.toPositionArray(mmPerM) });
    if (eqUpM.faces.length)    upEqSubs.push({ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: eqUpM.toPositionArray(mmPerM) });
    if (periRes)               upEqSubs.push(periRes.submesh);
    if (eqUpCrew.faces.length) upEqSubs.push(makeCrewSubmesh(eqUpCrew, mmPerM, MATERIAL_COLORS.crew));
    if (upEqSubs.length) parts.equipment = { label: 'Výzbroj horního patra (2× kulomet + ventilátor)', mesh: upEqOnly, qa: upEqOnly.verifyManifold(), submeshes: upEqSubs };
    if (periRes) parts.interiorPeriscopes = periRes.part;

    const roofSubs = [{ key: 'concreteRoof', color: MATERIAL_COLORS.concreteRoof, positionsMm: roofC.toPositionArray(mmPerM) }];
    if (roofM.faces.length) roofSubs.push({ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: roofM.toPositionArray(mmPerM) });
    if (roofGrass) roofSubs.push({ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: roofGrass.toPositionArray(mmPerM) });
    parts.strecha = { label: '3. Stropnice 0,40 m (2× R246 + průchozí komínek sání)', mesh: roofFull, qa: roofFull.verifyManifold(), submeshes: roofSubs };
    if (roofGrass) parts.grass = { label: 'Trávník na stropnici', mesh: roofGrass, qa: roofGrass.verifyManifold(), attachedToRoof: true, submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: roofGrass.toPositionArray(mmPerM) }] };
    if (useArticulatedDoors) {
      const doorSpec = { ...spec, dimsM: { ...spec.dimsM, hKorpus: zSplit } };
      const dg = buildGenericArticulatedDoors(doorSpec);
      parts.doorsGrille = {
        label: 'Otočná mříž + pancéřové dveře (dolní patro · tisk na plocho)',
        attachedToLower: true,
        mesh: dg.printPlate, assembledMesh: dg.assembled,
        qa: dg.printPlate.verifyManifold(), assembledQa: dg.assembled.verifyManifold(),
        submeshes: [{ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: dg.assembled.toPositionArray(mmPerM) }],
      };
    }
    if (embrCol) { const ep = embrCol.buildPart(); if (ep) parts.embrasures = ep; }
  }
  return { spec, parts };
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

  const roofLegoPts = spec.opts.lego ? computeRoofLegoStuds(spec.rawBodyOuter, spec.bodyCornerRadii, rRoof, 0.14, 2, mmPerM, []) : [];
  const roofLegoOpts = spec.opts.lego ? { lego: true, mmPerM, studPts: roofLegoPts } : null;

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
      const seg = findSegmentContaining(outer, em.outXY[0], em.outXY[1], 0.08);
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
          segMarginM: Math.min(op.u0, 1 - op.u1) * seg.len, label: `P${ei + 1}`,
        });
      } else {
        const r1 = centeredRectRing(cXY, dirU, normalIn, em.wallT * 0.85, em.concreteOuterW - 0.02, em.z, em.concreteOuterH - 0.02);
        concrete.addSteppedTunnel([r0, r1], true);
        addSteppedEmbrasureInsert(metal, cXY, dirU, normalIn, em.z, em.wallT, steps, em.concreteOuterW - 0.01, em.concreteOuterH - 0.01, true);
      }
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

    const pCuts = periscopeCutouts(spec.periscopes, mmPerM, details.periscopes);
    const roofLegoPts = spec.opts.lego ? computeRoofLegoStuds(spec.rawBodyOuter, spec.bodyCornerRadii, rRoof, 0.06, 3, mmPerM, pCuts) : [];
    const roofLegoOpts = spec.opts.lego ? { lego: true, mmPerM, studPts: roofLegoPts } : null;
    addGenericBottomStamp(concrete, outer, `LO vz. 37 — ${atypType}`, mmPerM, {
      centerX: 0, centerY: atypType === 'C-180' ? -1.85 : -1.65, maxWidthM: 2.60, maxHeightM: 1.05,
    });
    for (let i = 0; i < outer.length; i++) {
      concrete.addVerticalWallWithOpenings(outer[i], outer[(i + 1) % outer.length], 0, zWallTop, ops.get(i));
    }
    addRoundedRoofLoft(concrete, spec.rawBodyOuter, spec.bodyCornerRadii, zWallTop, hTotal, rRoof, 8, 3, roofLegoOpts);
    addRearEntranceShield(concrete);
    if (details.periscopes) addPeriscopesGeneric(metal, spec.periscopes, hTotal, details.grassMound, roofLegoOpts);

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
      addRoofGrassCap(grass, spec.rawGrassOuter || spec.rawBodyOuter, spec.grassCornerRadii || spec.bodyCornerRadii, hTotal, rRoof, 0.04, 0.14, 3, pCuts, roofLegoOpts);
      parts.grass = {
        label: 'Terénní zához (tráva)',
        mesh: grass, qa: grass.verifyManifold(),
        submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: grass.toPositionArray(mmPerM) }],
      };
    }
    if (embrCol) { const ep = embrCol.buildPart(); if (ep) parts.embrasures = ep; }
  } else {
    const useSepEmbr = Boolean(details.separateEmbrasures) && isSeparateEmbrasuresScaleAllowed(spec.scaleDenom);
    const embrCol = useSepEmbr ? new EmbrasurePlateCollector(mmPerM) : null;
    const korpC = new MeshBuilder(1e-5);
    const korpM = new MeshBuilder(1e-5);
    const holeRoom = ensureCW(spec.roomPolyCCW);
    const outerOps = new Map(), roomOps = new Map();
    const pushOp = (m, seg, op) => { if (!seg) return; if (!m.has(seg.idx)) m.set(seg.idx, []); m.get(seg.idx).push(op); };

    for (let ei = 0; ei < embrasures.length; ei++) {
      const em = embrasures[ei];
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
      const dx = sOut.b[0] - sOut.a[0], dy = sOut.b[1] - sOut.a[1];
      const dirU = [dx / sOut.len, dy / sOut.len], normalIn = [-dy / sOut.len, dx / sOut.len];
      const cXY = [sOut.a[0] + sOut.u * dx, sOut.a[1] + sOut.u * dy];
      const steps = details.embrasureSteps ? em.steps : [em.steps[0], em.steps[em.steps.length - 1]];
      if (embrCol) {
        embrCol.addEmbrasure(korpC, {
          rOut, rInner: rIn, centerXY: cXY, dirU, normalIn, zMid: em.z,
          wallT: em.wallT, innerW: em.innerW, innerH: em.innerH, steps, closedBack: false,
          segMarginM: Math.min(opOut.u0, 1 - opOut.u1) * sOut.len, label: `P${ei + 1}`,
        });
      } else {
        korpC.addSteppedTunnel([rOut, rIn], false);
        addSteppedEmbrasureInsert(korpM, cXY, dirU, normalIn, em.z, em.wallT, steps, em.concreteOuterW - 0.01, em.concreteOuterH - 0.01, false);
      }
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
    const rimLegoPts = addKorpusTopRimWithJoints(korpC, outer, [holeRoom], hKorpus, spec.dimsM.hRoof, spec);
    for (let i = 0; i < outer.length; i++) korpC.addVerticalWallWithOpenings(outer[i], outer[(i + 1) % outer.length], 0, hKorpus, outerOps.get(i));
    for (let i = 0; i < holeRoom.length; i++) korpC.addVerticalWallWithOpenings(holeRoom[i], holeRoom[(i + 1) % holeRoom.length], hFloor, hKorpus, roomOps.get(i));
    addRearEntranceShield(korpC);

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
    const pCuts = periscopeCutouts(spec.periscopes, mmPerM, details.periscopes);
    const roofLegoPts = spec.opts.lego ? computeRoofLegoStuds(spec.rawBodyOuter, spec.bodyCornerRadii, rRoof, 0.06, 3, mmPerM, pCuts) : [];
    const roofLegoOpts = spec.opts.lego ? { lego: true, mmPerM, studPts: roofLegoPts } : null;
    const roofC = new MeshBuilder(1e-5);
    const roofM = new MeshBuilder(1e-5);
    const zFillet = hTotal - rRoof;
    for (let i = 0; i < outer.length; i++) roofC.addVerticalWall(outer[i], outer[(i + 1) % outer.length], hKorpus, zFillet);
    addRoundedRoofLoft(roofC, spec.rawBodyOuter, spec.bodyCornerRadii, zFillet, hTotal, rRoof, 8, 3, roofLegoOpts);
    addRoofBottomWithJoints(roofC, outer, hKorpus, spec.dimsM.hRoof, spec, rimLegoPts);
    if (details.periscopes) addPeriscopesGeneric(roofM, spec.periscopes, hTotal, details.grassMound, roofLegoOpts);

    let roofGrass = null;
    if (details.grassMound) {
      roofGrass = new MeshBuilder(1e-5);
      addRoofGrassCap(roofGrass, spec.rawGrassOuter || spec.rawBodyOuter, spec.grassCornerRadii || spec.bodyCornerRadii, hTotal, rRoof, 0.04, 0.14, 3, pCuts, roofLegoOpts);
    }

    const periRes = spec.opts.lego ? null : buildInteriorPeriscopesForBunker(spec, {
      roomCentroidXY: [0, (yRearIn - 0.8) * 0.5],
    });
    const korpusBare = mergeAll([korpC, korpM]);
    const equipOnly  = mergeAll([eqMetal, eqWood, eqCrew, periRes && periRes.allMb]);
    const korpusFull = mergeAll([korpC, korpM, eqMetal, eqWood, eqCrew, periRes && periRes.heldMb]);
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
    if (periRes)              eqSubs.push(periRes.submesh);
    if (eqCrew.faces.length)  eqSubs.push(makeCrewSubmesh(eqCrew, mmPerM, MATERIAL_COLORS.crew));
    if (eqSubs.length) parts.equipment = { label: 'Vnitřní vybavení', mesh: equipOnly, qa: equipOnly.verifyManifold(), submeshes: eqSubs };
    if (periRes) parts.interiorPeriscopes = periRes.part;

    const roofSubs = [{ key: 'concreteRoof', color: MATERIAL_COLORS.concreteRoof, positionsMm: roofC.toPositionArray(mmPerM) }];
    if (roofM.faces.length) roofSubs.push({ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: roofM.toPositionArray(mmPerM) });
    if (roofGrass) roofSubs.push({ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: roofGrass.toPositionArray(mmPerM) });
    parts.strecha = { label: 'Střecha (oddělávací)', mesh: roofFull, qa: roofFull.verifyManifold(), submeshes: roofSubs };
    if (roofGrass) parts.grass = { label: 'Trávník na stropnici', mesh: roofGrass, qa: roofGrass.verifyManifold(), attachedToRoof: true, submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: roofGrass.toPositionArray(mmPerM) }] };
    if (embrCol) { const ep = embrCol.buildPart(); if (ep) parts.embrasures = ep; }
  }

  return { spec, parts };
}

/**
 * Authentic C-180 (Vranov — 5/1201 Oslnovice / Brno 5/1214 Bítov) builder:
 *   - True D-shaped apse plan (180° front semicircle R=1.75 m + rectangular rear box 3.50 × 1.25 m, walls 0.40 m)
 *   - Continuous uninterrupted 180° panoramic semicircular slit embrasure (310 mm inside, sloped drip soffit 290 mm outside)
 *   - Stepped parapet ozub (+340 mm above wooden planks), cantilevered semicircular shooting table (800 mm deep)
 *     with radial segmental wooden planks (50 mm), TK vz. 7/24 on field tripod (medium firing height 450 mm -> z=1.70 m)
 *   - Straight centered rear entrance doorway (0.70 × 1.42 m), zero periscopes / zero side holes.
 */
function buildC180Model(spec) {
  const { mmPerM } = spec;
  const {
    hFloor, hKorpus, hTotal, rRoof,
    zTableBot, zTableConc, zTableTop, zSill, zSillOut, zFireAxis, zSlitTopIn, zSlitTopOut, zCeil,
    doorOuterW, doorOuterH, doorOuterSillZ,
  } = spec.dimsM;
  const { rOut, rIn, rWell, N_ARC, yCenter, yRearIn, yRearBodyOut } = spec.coords;
  const { outArc, midArc, inArc, oRL, oRR, iRL, iRR, rearUCCW } = spec.c180Arcs;
  const { details, equipment } = spec.opts;
  const outer = ensureCCW(spec.bodyOuterRing);
  const holeRoom = ensureCW(spec.roomPolyCCW);
  const parts = {};

  const tri = (mb, a, b, c) => mb.addTri(
    mb.addVertex(a[0], a[1], a[2]),
    mb.addVertex(b[0], b[1], b[2]),
    mb.addVertex(c[0], c[1], c[2])
  );

  // Build D-shaped polygon shrunk inward by `d` (preserving exact 27-vertex topology for smooth loft!)
  const dRingAtInset = (d) => {
    const r = Math.max(0.25, rOut - d);
    const yR = yRearBodyOut + d;
    const pts = [[-r, yR], [+r, yR]];
    for (let k = 0; k <= N_ARC; k++) {
      const th = (Math.PI * k) / N_ARC;
      pts.push([r * Math.cos(th), yCenter + r * Math.sin(th)]);
    }
    return ensureCCW(pts);
  };

  // Add smooth rounded D-roof top (zFillet .. hTotal) + optional raised perimeter curb (obruba) or LEGO studs!
  const addC180RoofTop = (mb, roofLegoPts) => {
    const zFillet = hTotal - rRoof;
    const rings = [];
    const steps = 8;
    for (let s = 0; s <= steps; s++) {
      const a = (Math.PI / 2) * (s / steps);
      const inset = rRoof * (1 - Math.cos(a));
      const z = zFillet + rRoof * Math.sin(a);
      rings.push({ pts: dRingAtInset(inset), z });
    }
    // Note: ring[0] matches outer exactly at zFillet
    rings[0].pts = outer;
    for (let s = 0; s < steps; s++) {
      const A = rings[s], B = rings[s + 1];
      const n = A.pts.length;
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        const p0 = [A.pts[i][0], A.pts[i][1], A.z];
        const p1 = [A.pts[j][0], A.pts[j][1], A.z];
        const p2 = [B.pts[j][0], B.pts[j][1], B.z];
        const p3 = [B.pts[i][0], B.pts[i][1], B.z];
        tri(mb, p0, p1, p2);
        tri(mb, p0, p2, p3);
      }
    }
    const topRing = rings[steps].pts;
    if (spec.opts.lego && roofLegoPts.length) {
      addLegoStudCap(mb, topRing, [], hTotal, roofLegoPts, mmPerM);
    } else if (details.roofCurb) {
      // Authentic raised concrete roof curb (obruba) surrounding 10 cm recessed flat basin (c180-tk-01/06!)
      const curbIn = dRingAtInset(rRoof + 0.14);
      const basinFloor = dRingAtInset(rRoof + 0.22);
      const zBasin = hTotal - 0.10;
      const n = topRing.length;
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        // Flat curb top (+Z)
        tri(mb, [topRing[i][0], topRing[i][1], hTotal], [topRing[j][0], topRing[j][1], hTotal], [curbIn[j][0], curbIn[j][1], hTotal]);
        tri(mb, [topRing[i][0], topRing[i][1], hTotal], [curbIn[j][0], curbIn[j][1], hTotal], [curbIn[i][0], curbIn[i][1], hTotal]);
        // Inner sloped curb wall down to recessed basin
        tri(mb, [curbIn[i][0], curbIn[i][1], hTotal], [curbIn[j][0], curbIn[j][1], hTotal], [basinFloor[j][0], basinFloor[j][1], zBasin]);
        tri(mb, [curbIn[i][0], curbIn[i][1], hTotal], [basinFloor[j][0], basinFloor[j][1], zBasin], [basinFloor[i][0], basinFloor[i][1], zBasin]);
      }
      mb.addHorizontalCap(basinFloor, [], zBasin, true);
    } else {
      mb.addHorizontalCap(topRing, [], hTotal, true);
    }
  };

  // Build smooth watertight D-shaped grass cap sitting cleanly on top of C-180 roof (0.000 mm³ overlap!)
  const addC180GrassCap = (mb, roofLegoPts) => {
    const zBot = spec.opts.lego ? hTotal : (details.roofCurb ? (hTotal - 0.080) : (hTotal + 0.002));
    const minH = Math.max(0.16, 3.25 / mmPerM);
    const zTop = zBot + minH;
    const baseIns = spec.opts.lego ? rRoof : (rRoof + (details.roofCurb ? 0.24 : 0.06));
    const topIns  = spec.opts.lego ? (rRoof + 0.04) : (rRoof + (details.roofCurb ? 0.38 : 0.22));
    if (spec.opts.lego) {
      const botRing = dRingAtInset(baseIns);
      const topRing = dRingAtInset(topIns);
      if (roofLegoPts.length) addLegoSocketCap(mb, botRing, [], zBot, roofLegoPts, mmPerM);
      else mb.addHorizontalCap(botRing, [], zBot, false);
      const n = botRing.length;
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        tri(mb, [botRing[i][0], botRing[i][1], zBot], [botRing[j][0], botRing[j][1], zBot], [topRing[j][0], topRing[j][1], zTop]);
        tri(mb, [botRing[i][0], botRing[i][1], zBot], [topRing[j][0], topRing[j][1], zTop], [topRing[i][0], topRing[i][1], zTop]);
      }
      const topPts = computeLegoRimPoints(topRing, [], mmPerM, 4.2);
      addLegoStudCap(mb, topRing, [], zTop, topPts, mmPerM);
    } else {
      const domeLayers = 6;
      const rings = [];
      for (let k = 0; k <= domeLayers; k++) {
        const t = k / domeLayers;
        const ins = baseIns + (topIns - baseIns) * Math.pow(t, 1.35);
        const z = zBot + (zTop - zBot) * Math.pow(Math.sin(t * Math.PI * 0.5), 0.78);
        rings.push({ z, pts: dRingAtInset(ins) });
      }
      mb.addLoft(rings, true, true);
    }
  };

  // Cantilevered semicircular concrete shooting table (800 mm radial depth, tapered underside haunch!)
  const addC180ConcreteTable = (mb) => {
    const r0 = rWell;
    const r1 = rIn + 0.04; // embedded 40 mm into concrete parapet wall (physically fused, zero shared edges!)
    const zTop = zTableConc;
    const zBotIn = zTableBot + 0.04;  // 1.07 m inner lip
    const zBotOut = zTableBot - 0.06; // 0.97 m haunched wall root
    const pIn = [], pOut = [];
    for (let k = 0; k <= N_ARC; k++) {
      const th = (Math.PI * k) / N_ARC;
      pIn.push([r0 * Math.cos(th), yCenter + r0 * Math.sin(th)]);
      pOut.push([r1 * Math.cos(th), yCenter + r1 * Math.sin(th)]);
    }
    for (let k = 0; k < N_ARC; k++) {
      // Top flat deck (+Z)
      tri(mb, [pIn[k][0], pIn[k][1], zTop], [pOut[k][0], pOut[k][1], zTop], [pOut[k + 1][0], pOut[k + 1][1], zTop]);
      tri(mb, [pIn[k][0], pIn[k][1], zTop], [pOut[k + 1][0], pOut[k + 1][1], zTop], [pIn[k + 1][0], pIn[k + 1][1], zTop]);
      // Tapered underside (-Z)
      tri(mb, [pIn[k][0], pIn[k][1], zBotIn], [pIn[k + 1][0], pIn[k + 1][1], zBotIn], [pOut[k + 1][0], pOut[k + 1][1], zBotOut]);
      tri(mb, [pIn[k][0], pIn[k][1], zBotIn], [pOut[k + 1][0], pOut[k + 1][1], zBotOut], [pOut[k][0], pOut[k][1], zBotOut]);
      // Inner vertical fascia facing shooter well (-r)
      mb.addVerticalWall(pIn[k + 1], pIn[k], zBotIn, zTop);
      // Outer vertical back facing bunker wall (+r)
      mb.addVerticalWall(pOut[k], pOut[k + 1], zBotOut, zTop);
    }
    // Right end cap at θ=0 (+X, y=yCenter, normal -Y)
    tri(mb, [pIn[0][0], pIn[0][1], zBotIn], [pOut[0][0], pOut[0][1], zBotOut], [pOut[0][0], pOut[0][1], zTop]);
    tri(mb, [pIn[0][0], pIn[0][1], zBotIn], [pOut[0][0], pOut[0][1], zTop], [pIn[0][0], pIn[0][1], zTop]);
    // Left end cap at θ=π (-X, y=yCenter, normal -Y)
    tri(mb, [pOut[N_ARC][0], pOut[N_ARC][1], zBotOut], [pIn[N_ARC][0], pIn[N_ARC][1], zBotIn], [pIn[N_ARC][0], pIn[N_ARC][1], zTop]);
    tri(mb, [pOut[N_ARC][0], pOut[N_ARC][1], zBotOut], [pIn[N_ARC][0], pIn[N_ARC][1], zTop], [pOut[N_ARC][0], pOut[N_ARC][1], zTop]);
  };

  // Add lower walls + stepped parapet + slit jambs + rear doorway (z = 0 .. hKorpus) into `mb`.
  // When `closeKorpusTop = true` (interior mode), caps rearUCCW at hKorpus with pins/LEGO studs!
  const addLowerC180Shell = (mb, closeKorpusTop) => {
    addGenericBottomStamp(mb, outer, 'LO vz. 37 — C-180', mmPerM, {
      centerX: 0, centerY: yCenter - 0.15, maxWidthM: 2.30, maxHeightM: 0.95,
    });
    addLegoFloorTop(mb, ensureCCW(spec.roomPolyCCW), [], hFloor, spec.opts.lego, mmPerM);

    // Rear wall (with straight centered doorway 0.70 × 1.42 m!)
    const rearLen = 2 * rOut;
    const dOutOp = [{ u0: 0.5 - (doorOuterW / 2) / rearLen, u1: 0.5 + (doorOuterW / 2) / rearLen, z0: doorOuterSillZ, z1: doorOuterSillZ + doorOuterH }];
    const rearInLen = 2 * rIn;
    const dInOp = [{ u0: 0.5 - (doorOuterW / 2) / rearInLen, u1: 0.5 + (doorOuterW / 2) / rearInLen, z0: doorOuterSillZ, z1: doorOuterSillZ + doorOuterH }];
    mb.addVerticalWallWithOpenings(oRL, oRR, 0, hKorpus, dOutOp);
    mb.addVerticalWallWithOpenings(iRR, iRL, hFloor, hKorpus, dInOp);
    const rOutD = openingRingOnSegment(oRL, oRR, dOutOp[0].u0, dOutOp[0].u1, dOutOp[0].z0, dOutOp[0].z1);
    const rInDRaw = openingRingOnSegment(iRR, iRL, dInOp[0].u0, dInOp[0].u1, dInOp[0].z0, dInOp[0].z1);
    mb.addSteppedTunnel([rOutD, [rInDRaw[1], rInDRaw[0], rInDRaw[3], rInDRaw[2]]], false);

    // Straight side walls fanned so rear corner edges stay single (0..hKorpus) matching rear wall,
    // while front slit-jamb edges split cleanly at zSillOut & zSill (ZERO T-junctions!)
    // Right outer wall (oRR -> outArc[0], outward normal +X)
    tri(mb, [oRR[0], oRR[1], 0], [outArc[0][0], outArc[0][1], 0],        [outArc[0][0], outArc[0][1], zSillOut]);
    tri(mb, [oRR[0], oRR[1], 0], [outArc[0][0], outArc[0][1], zSillOut], [outArc[0][0], outArc[0][1], zSill]);
    tri(mb, [oRR[0], oRR[1], 0], [outArc[0][0], outArc[0][1], zSill],    [outArc[0][0], outArc[0][1], hKorpus]);
    tri(mb, [oRR[0], oRR[1], 0], [outArc[0][0], outArc[0][1], hKorpus],  [oRR[0], oRR[1], hKorpus]);
    // Left outer wall (outArc[N_ARC] -> oRL, outward normal -X)
    tri(mb, [oRL[0], oRL[1], 0], [oRL[0], oRL[1], hKorpus],                       [outArc[N_ARC][0], outArc[N_ARC][1], hKorpus]);
    tri(mb, [oRL[0], oRL[1], 0], [outArc[N_ARC][0], outArc[N_ARC][1], hKorpus],   [outArc[N_ARC][0], outArc[N_ARC][1], zSill]);
    tri(mb, [oRL[0], oRL[1], 0], [outArc[N_ARC][0], outArc[N_ARC][1], zSill],     [outArc[N_ARC][0], outArc[N_ARC][1], zSillOut]);
    tri(mb, [oRL[0], oRL[1], 0], [outArc[N_ARC][0], outArc[N_ARC][1], zSillOut],  [outArc[N_ARC][0], outArc[N_ARC][1], 0]);
    // Right inner wall (inArc[0] -> iRR, inward normal -X)
    tri(mb, [iRR[0], iRR[1], hFloor], [iRR[0], iRR[1], hKorpus],                [inArc[0][0], inArc[0][1], hKorpus]);
    tri(mb, [iRR[0], iRR[1], hFloor], [inArc[0][0], inArc[0][1], hKorpus],      [inArc[0][0], inArc[0][1], zSill]);
    tri(mb, [iRR[0], iRR[1], hFloor], [inArc[0][0], inArc[0][1], zSill],        [inArc[0][0], inArc[0][1], hFloor]);
    // Left inner wall (iRL -> inArc[N_ARC], inward normal +X)
    tri(mb, [iRL[0], iRL[1], hFloor], [inArc[N_ARC][0], inArc[N_ARC][1], hFloor], [inArc[N_ARC][0], inArc[N_ARC][1], zSill]);
    tri(mb, [iRL[0], iRL[1], hFloor], [inArc[N_ARC][0], inArc[N_ARC][1], zSill],  [inArc[N_ARC][0], inArc[N_ARC][1], hKorpus]);
    tri(mb, [iRL[0], iRL[1], hFloor], [inArc[N_ARC][0], inArc[N_ARC][1], hKorpus], [iRL[0], iRL[1], hKorpus]);

    // Front 180° semicircular parapet walls + stepped ozub top (zSill = 1.59 m inner, zSillOut = 1.55 m outer)
    for (let k = 0; k < N_ARC; k++) {
      mb.addVerticalWall(outArc[k], outArc[k + 1], 0, zSillOut);
      mb.addVerticalWall(inArc[k + 1], inArc[k], hFloor, zSill);
      // Inner parapet shelf (+Z at zSill)
      tri(mb, [inArc[k][0], inArc[k][1], zSill], [midArc[k][0], midArc[k][1], zSill], [midArc[k + 1][0], midArc[k + 1][1], zSill]);
      tri(mb, [inArc[k][0], inArc[k][1], zSill], [midArc[k + 1][0], midArc[k + 1][1], zSill], [inArc[k + 1][0], inArc[k + 1][1], zSill]);
      // Ozub vertical step riser (+r from zSillOut to zSill)
      mb.addVerticalWall(midArc[k], midArc[k + 1], zSillOut, zSill);
      // Outer parapet shelf (+Z at zSillOut)
      tri(mb, [midArc[k][0], midArc[k][1], zSillOut], [outArc[k][0], outArc[k][1], zSillOut], [outArc[k + 1][0], outArc[k + 1][1], zSillOut]);
      tri(mb, [midArc[k][0], midArc[k][1], zSillOut], [outArc[k + 1][0], outArc[k + 1][1], zSillOut], [midArc[k + 1][0], midArc[k + 1][1], zSillOut]);
    }

    // Left & right vertical slit-end jamb walls at y = yCenter (normal +Y facing forward into the 180° slit!)
    mb.addVerticalWall(outArc[0], midArc[0], zSillOut, zSill);
    mb.addVerticalWall(outArc[0], midArc[0], zSill, hKorpus);
    mb.addVerticalWall(midArc[0], inArc[0], zSill, hKorpus);
    mb.addVerticalWall(midArc[N_ARC], outArc[N_ARC], zSillOut, zSill);
    mb.addVerticalWall(midArc[N_ARC], outArc[N_ARC], zSill, hKorpus);
    mb.addVerticalWall(inArc[N_ARC], midArc[N_ARC], zSill, hKorpus);

    // Cantilevered semicircular concrete shooting table
    addC180ConcreteTable(mb);

    if (closeKorpusTop) {
      return addKorpusTopRimWithJoints(mb, rearUCCW, [], hKorpus, spec.dimsM.hRoof, spec);
    }
    return [];
  };

  // Add upper cantilevered semicircular visor + sloped drip soffit + ceiling + rounded roof (z = 1.84/1.90 .. 2.80 m)
  const addUpperC180Shell = (mb, closeRoofBottom, rimLegoPts, roofLegoPts) => {
    const zFillet = hTotal - rRoof;

    if (closeRoofBottom) {
      addRoofBottomWithJoints(mb, rearUCCW, hKorpus, spec.dimsM.hRoof, spec, rimLegoPts);
    }

    // Sloped front semicircular visor soffit (nadpraží ve spádu: zSlitTopIn = 1.90 inside -> zSlitTopOut = 1.84 outside!)
    for (let k = 0; k < N_ARC; k++) {
      // Downward-facing ruled soffit (-Z / -r)
      tri(mb, [inArc[k][0], inArc[k][1], zSlitTopIn], [inArc[k + 1][0], inArc[k + 1][1], zSlitTopIn], [outArc[k + 1][0], outArc[k + 1][1], zSlitTopOut]);
      tri(mb, [inArc[k][0], inArc[k][1], zSlitTopIn], [outArc[k + 1][0], outArc[k + 1][1], zSlitTopOut], [outArc[k][0], outArc[k][1], zSlitTopOut]);
      // 6 cm vertical outer drip lip skirt (zSlitTopOut -> hKorpus)
      mb.addVerticalWall(outArc[k], outArc[k + 1], zSlitTopOut, hKorpus);
    }
    // Two triangular end cheeks closing the 6 cm drip drop at y = yCenter (normal -Y, matching rearUCCW midArc vertices!)
    tri(mb, [outArc[0][0], outArc[0][1], zSlitTopOut], [outArc[0][0], outArc[0][1], hKorpus], [midArc[0][0], midArc[0][1], hKorpus]);
    tri(mb, [outArc[0][0], outArc[0][1], zSlitTopOut], [midArc[0][0], midArc[0][1], hKorpus], [inArc[0][0], inArc[0][1], hKorpus]);
    tri(mb, [outArc[N_ARC][0], outArc[N_ARC][1], zSlitTopOut], [inArc[N_ARC][0], inArc[N_ARC][1], hKorpus], [midArc[N_ARC][0], midArc[N_ARC][1], hKorpus]);
    tri(mb, [outArc[N_ARC][0], outArc[N_ARC][1], zSlitTopOut], [midArc[N_ARC][0], midArc[N_ARC][1], hKorpus], [outArc[N_ARC][0], outArc[N_ARC][1], hKorpus]);

    // Continuous outer D-wall from hKorpus (1.90 m) up to zFillet (2.56 m)
    for (let i = 0; i < outer.length; i++) {
      mb.addVerticalWall(outer[i], outer[(i + 1) % outer.length], hKorpus, zFillet);
    }
    // Continuous inner room visor wall from hKorpus (1.90 m) up to zCeil (2.30 m) + flat interior ceiling cap
    for (let i = 0; i < holeRoom.length; i++) {
      mb.addVerticalWall(holeRoom[i], holeRoom[(i + 1) % holeRoom.length], hKorpus, zCeil);
    }
    mb.addHorizontalCap(ensureCCW(spec.roomPolyCCW), [], zCeil, false);

    // Rounded roof loft + curb / LEGO studs
    addC180RoofTop(mb, roofLegoPts);
  };

  // Compute LEGO stud grid on top roof (when opts.lego === true)
  const topRoofRing = dRingAtInset(rRoof);
  const roofLegoPts = spec.opts.lego ? computeLegoRimPoints(topRoofRing, [], mmPerM, 4.2) : [];

  if (spec.opts.mode === 'exterior') {
    const extC = new MeshBuilder(1e-5);
    addLowerC180Shell(extC, false);
    addUpperC180Shell(extC, false, [], roofLegoPts);

    let extGrass = null;
    if (details.grassMound) {
      extGrass = new MeshBuilder(1e-5);
      addC180GrassCap(extGrass, roofLegoPts);
    }
    const submeshes = [{ key: 'concrete', color: MATERIAL_COLORS.concrete, positionsMm: extC.toPositionArray(mmPerM) }];
    parts.exterior = { label: 'Exteriér (1 kus)', mesh: extC, qa: extC.verifyManifold(), submeshes };
    if (extGrass) {
      parts.grass = {
        label: 'Trávník na stropnici', mesh: extGrass, qa: extGrass.verifyManifold(), attachedToRoof: false,
        submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: extGrass.toPositionArray(mmPerM) }],
      };
    }
    return { spec, parts };
  }

  // Interior 2-part mode: korpus (0..1.90 m) + removable cantilevered visor roof strecha (1.84/1.90..2.80 m)
  const korpC = new MeshBuilder(1e-5);
  const rimLegoPts = addLowerC180Shell(korpC, true);

  const eqWood = new MeshBuilder(1e-5);
  const eqMetal = new MeshBuilder(1e-5);
  const eqCrew = new MeshBuilder(1e-5);

  if (equipment.tables) {
    // 1. Segmental wooden planks (50 mm thick, 18 fan boards sweeping 180° — "segmentová prkna po celé ploše rampy"!)
    const nBoards = 18;
    const zB0 = zTableConc + 0.004;
    const zB1 = zTableTop;
    const rB0 = rWell + 0.008;
    const rB1 = rIn - 0.015;
    for (let b = 0; b < nBoards; b++) {
      const a0 = (Math.PI * (b + 0.04)) / nBoards;
      const a1 = (Math.PI * (b + 0.96)) / nBoards;
      const poly = ensureCCW([
        [rB0 * Math.cos(a0), yCenter + rB0 * Math.sin(a0)],
        [rB1 * Math.cos(a0), yCenter + rB1 * Math.sin(a0)],
        [rB1 * Math.cos(a1), yCenter + rB1 * Math.sin(a1)],
        [rB0 * Math.cos(a1), yCenter + rB0 * Math.sin(a1)],
      ]);
      eqWood.addExtrudedPoly(poly, [], zB0, zB1);
    }

    // Helper: watertight horizontal cylinder along +Y (water-cooled Schwarzlose TK vz. 7/24 barrel jacket & flash hider!)
    const addHorizCylY = (mb, cx, cz, r, y0, y1, segs = 12) => {
      const r0 = [], r1 = [];
      for (let k = 0; k < segs; k++) {
        const a = (2 * Math.PI * k) / segs;
        const x = cx + r * Math.cos(a), z = cz + r * Math.sin(a);
        r0.push(mb.addVertex(x, y0, z));
        r1.push(mb.addVertex(x, y1, z));
      }
      const c0 = mb.addVertex(cx, y0, cz);
      const c1 = mb.addVertex(cx, y1, cz);
      for (let k = 0; k < segs; k++) {
        const kn = (k + 1) % segs;
        // Outward side wall: (r0[k] -> r1[k] -> r1[kn] -> r0[kn]) -> check: (+Y) x (-sin,0,cos) = (+cos,0,+sin) = outward!
        mb.addTri(r0[k], r1[k], r1[kn]);
        mb.addTri(r0[k], r1[kn], r0[kn]);
        // Back cap at y0 (normal -Y) and front cap at y1 (normal +Y)
        mb.addTri(c0, r0[k], r0[kn]);
        mb.addTri(c1, r1[kn], r1[k]);
      }
    };

    // 2. TK vz. 7/24 (Schwarzlose) Heavy Machine Gun on field tripod in MEDIUM position (450 mm -> zFireAxis = 1.70 m!)
    const gx = 0.0;
    const gyPivot = yCenter + 0.88; // centered on 800 mm shooting table
    const zTripodTop = zFireAxis - 0.13; // 1.57 m cradle pivot below barrel axis
    // Tripod 3 legs resting on wooden planks (zTableTop = 1.25 m) + pivot hub
    const feet = [
      [gx,        gyPivot + 0.24],
      [gx - 0.24, gyPivot - 0.18],
      [gx + 0.24, gyPivot - 0.18],
    ];
    for (const [fx, fy] of feet) {
      eqMetal.addBox(fx - 0.04, fy - 0.04, zTableTop + 0.003, fx + 0.04, fy + 0.04, zTableTop + 0.032);
      const dx = gx - fx, dy = gyPivot - fy;
      const midX = (fx + gx) / 2, midY = (fy + gyPivot) / 2;
      const ang = Math.atan2(dy, dx);
      eqMetal.addRotatedBox(fx + dx * 0.28, fy + dy * 0.28, 0.14, 0.038, ang, zTableTop + 0.025, zTableTop + 0.18);
      eqMetal.addRotatedBox(midX + dx * 0.22, midY + dy * 0.22, 0.14, 0.038, ang, zTableTop + 0.16, zTripodTop);
    }
    eqMetal.addCylinder(gx, gyPivot, 0.045, zTripodTop - 0.03, zFireAxis - 0.03, 10);
    // Receiver box + spade grips (držátka)
    eqMetal.addBox(gx - 0.06, gyPivot - 0.24, zFireAxis - 0.06, gx + 0.06, gyPivot + 0.14, zFireAxis + 0.06);
    eqMetal.addBox(gx - 0.09, gyPivot - 0.30, zFireAxis - 0.04, gx + 0.09, gyPivot - 0.23, zFireAxis + 0.05);
    // Water-cooled Schwarzlose barrel jacket (Ø 11 cm) + flash hider extending straight through 180° slit along +Y!
    addHorizCylY(eqMetal, gx, zFireAxis, 0.054, gyPivot + 0.13, gyPivot + 0.72, 12);
    addHorizCylY(eqMetal, gx, zFireAxis, 0.024, gyPivot + 0.70, gyPivot + 0.90, 10);
    // Ammo box (schránka s nábojovým pásem) beside tripod on right side
    eqWood.addBox(gx + 0.22, gyPivot - 0.06, zTableTop + 0.004, gx + 0.44, gyPivot + 0.14, zTableTop + 0.22);
  }
  if (equipment.crates) {
    eqWood.addBox(-1.12, yRearIn + 0.06, hFloor + 0.003, -0.58, yRearIn + 0.42, hFloor + 0.36);
    eqWood.addBox(+0.58, yRearIn + 0.06, hFloor + 0.003, +1.12, yRearIn + 0.42, hFloor + 0.36);
  }
  if (equipment.crew && !spec.opts.lego) {
    for (const p of spec.crew.positions) addSoldier1938(eqCrew, p.x, p.y, p.facing, hFloor, p.pose);
  }

  const roofC = new MeshBuilder(1e-5);
  addUpperC180Shell(roofC, true, rimLegoPts, roofLegoPts);

  let roofGrass = null;
  if (details.grassMound) {
    roofGrass = new MeshBuilder(1e-5);
    addC180GrassCap(roofGrass, roofLegoPts);
  }

  const equipOnly  = mergeAll([eqMetal, eqWood, eqCrew]);
  const korpusFull = mergeAll([korpC, eqMetal, eqWood, eqCrew]);

  parts.korpus = {
    label: 'Korpus (půlkruhový parapet + střelecká rampa)',
    mesh: korpC, combinedMesh: korpusFull,
    qa: korpC.verifyManifold(), combinedQa: korpusFull.verifyManifold(),
    submeshes: [{ key: 'concrete', color: MATERIAL_COLORS.concrete, positionsMm: korpC.toPositionArray(mmPerM) }],
  };
  const eqSubs = [];
  if (eqWood.faces.length)  eqSubs.push({ key: 'woodFurniture', color: MATERIAL_COLORS.woodFurniture, positionsMm: eqWood.toPositionArray(mmPerM) });
  if (eqMetal.faces.length) eqSubs.push({ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: eqMetal.toPositionArray(mmPerM) });
  if (eqCrew.faces.length)  eqSubs.push(makeCrewSubmesh(eqCrew, mmPerM, MATERIAL_COLORS.crew));
  if (eqSubs.length) parts.equipment = { label: 'Vnitřní vybavení (prkna + TK vz. 7/24)', mesh: equipOnly, qa: equipOnly.verifyManifold(), submeshes: eqSubs };

  const roofSubs = [{ key: 'concreteRoof', color: MATERIAL_COLORS.concreteRoof, positionsMm: roofC.toPositionArray(mmPerM) }];
  if (roofGrass) roofSubs.push({ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: roofGrass.toPositionArray(mmPerM) });
  parts.strecha = { label: 'Střecha s vykonzolovaným 180° nadpražím', mesh: roofC, qa: roofC.verifyManifold(), submeshes: roofSubs };
  if (roofGrass) {
    parts.grass = {
      label: 'Trávník na stropnici', mesh: roofGrass, qa: roofGrass.verifyManifold(), attachedToRoof: true,
      submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: roofGrass.toPositionArray(mmPerM) }],
    };
  }

  return { spec, parts };
}

function buildBrno131Model(spec) {
  const { mmPerM, embrasures, pins, crew, shaft, gutter } = spec;
  const { hFloor, hKorpus, hTotalFront, hTotalRear, rRoof, doorOuterW, doorOuterH, doorOuterSillZ } = spec.dimsM;
  const { yFrontOut, yRearBodyOut } = spec.coords;
  const { details } = spec.opts;
  const equipment = spec.opts.lego ? {} : spec.opts.equipment;
  const outer = ensureCCW(spec.bodyOuterRing);
  const parts = {};

  // Slope function: front (y = 0) -> hTotalFront (2.95 m), rear body (y = yRearBodyOut) -> hTotalRear (2.45 m)
  const roofZAtY = (y) => {
    const t = Math.max(0, Math.min(1, (yFrontOut - y) / Math.max(0.1, yFrontOut - yRearBodyOut)));
    return hTotalFront + (hTotalRear - hTotalFront) * t;
  };
  const slopeRoofVerts = (mb, zMinRef) => {
    for (let i = 0; i < mb.verts.length; i++) {
      const [x, y, z] = mb.verts[i];
      if (z > zMinRef + 0.02) {
        const dz = roofZAtY(y) - hTotalFront;
        const frac = Math.min(1, (z - zMinRef) / Math.max(0.1, hTotalFront - zMinRef));
        mb.verts[i][2] = z + dz * frac;
      }
    }
  };

  // Enclosed 4-sided vertical entrance shaft (open on top at shaft.hTop) + rear wall ladder rungs (kramle)
  const addEntranceShaft = (concreteMb, metalMb, zBot) => {
    const { x0, x1, y0, y1, wallT, hTop } = shaft;
    const shOuter = ensureCCW([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
    // Inner shaft cavity + passage opening through y1 (into combat room doorway)
    const shInner = ensureCW([
      [x0 + wallT, y0 + wallT],
      [x1 - wallT, y0 + wallT],
      [x1 - wallT, y1 + 0.01],
      [x0 + wallT, y1 + 0.01],
    ]);
    // Shaft floor slab (zBot .. hFloor)
    concreteMb.addHorizontalCap(shOuter, [], zBot, false);
    concreteMb.addHorizontalCap(shOuter, [], hFloor, true);
    for (let i = 0; i < 4; i++) concreteMb.addVerticalWall(shOuter[i], shOuter[(i + 1) % 4], zBot, hFloor);
    // 3 enclosing walls (left, rear, right) from hFloor to hTop; front wall is formed by the bunker's own rear wall
    const wt = wallT;
    concreteMb.addBox(x0 + 0.004, y0 + 0.004, hFloor - 0.005, x0 + wt, y1 - 0.004, hTop); // left wall
    concreteMb.addBox(x1 - wt, y0 + 0.004, hFloor - 0.005, x1 - 0.004, y1 - 0.004, hTop); // right wall
    concreteMb.addBox(x0 + wt - 0.004, y0 + 0.004, hFloor - 0.005, x1 - wt + 0.004, y0 + wt, hTop); // rear wall

    // Rear wall steel ladder rungs (kramle)
    if (metalMb) {
      const cx = (x0 + x1) / 2;
      const yWall = y0 + wt;
      for (const rz of [0.72, 1.06, 1.40, 1.74, 2.08]) {
        if (rz < hTop - 0.15) {
          metalMb.addBox(cx - 0.18, yWall - 0.01, rz, cx + 0.18, yWall + 0.12, rz + 0.035);
        }
      }
    }
  };

  // Recessed floor gutter (žlábek) behind the doorway across the room width
  const addFloorWithGutter = (concreteMb) => {
    const { x0, x1, y0, y1, depth } = gutter;
    const roomCCW = ensureCCW(spec.roomPolyCCW);
    const gutterHoleCW = ensureCW([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
    if (spec.opts.lego) {
      addLegoFloorTop(concreteMb, roomCCW, [], hFloor, true, mmPerM);
      return;
    }
    concreteMb.addHorizontalCap(roomCCW, [gutterHoleCW], hFloor, true);
    concreteMb.addHorizontalCap(ensureCCW([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]), [], hFloor - depth, true);
    for (let i = 0; i < 4; i++) {
      concreteMb.addVerticalWall(gutterHoleCW[i], gutterHoleCW[(i + 1) % 4], hFloor - depth, hFloor);
    }
  };

  // Left-hinged door between shaft and combat room, swung 50° INTO the combat room
  const addShaftDoor = (metalMb) => {
    if (!metalMb) return;
    const hingeX = shaft.x0 + shaft.wallT + 0.02;
    const hingeY = spec.coords.yRearIn + 0.02;
    const ang = (52 * Math.PI) / 180; // swings +X, +Y into combat room!
    const len = Math.min(0.66, doorOuterW - 0.04);
    const midX = hingeX + Math.cos(ang) * (len / 2);
    const midY = hingeY + Math.sin(ang) * (len / 2);
    metalMb.addRotatedBox(midX, midY, len, 0.045, ang, hFloor + 0.02, hFloor + doorOuterH - 0.02);
    metalMb.addCylinder(hingeX, hingeY, 0.03, hFloor + 0.02, hFloor + doorOuterH - 0.02, 8);
  };

  // Simple concrete-only embrasure (no steel stepped insert!)
  const addSimpleConcreteEmbrasure = (concreteMb, em, closedBack) => {
    const segOut = findSegmentContaining(outer, em.outXY[0], em.outXY[1], 0.12);
    if (!segOut) return null;
    const duOut = (em.concreteOuterW / 2) / segOut.len;
    const opOut = { u0: segOut.u - duOut, u1: segOut.u + duOut, z0: em.z - em.concreteOuterH / 2, z1: em.z + em.concreteOuterH / 2 };
    const rOut = openingRingOnSegment(segOut.a, segOut.b, opOut.u0, opOut.u1, opOut.z0, opOut.z1);
    const dx = segOut.b[0] - segOut.a[0], dy = segOut.b[1] - segOut.a[1];
    const dirU = [dx / segOut.len, dy / segOut.len], normalIn = [-dy / segOut.len, dx / segOut.len];
    const cXY = [segOut.a[0] + segOut.u * dx, segOut.a[1] + segOut.u * dy];
    const rMid = centeredRectRing(cXY, dirU, normalIn, 0.24, 0.72, em.z, 0.38);
    if (closedBack) {
      const rBack = centeredRectRing(cXY, dirU, normalIn, em.wallT * 0.85, em.innerW, em.z, em.innerH);
      concreteMb.addSteppedTunnel([rOut, rMid, rBack], true);
      return { segOut, opOut, segIn: null, opIn: null };
    }
    const holeRoom = ensureCW(spec.roomPolyCCW);
    const segIn = findSegmentContaining(holeRoom, em.inXY[0], em.inXY[1], 0.12);
    if (!segIn) return null;
    const duIn = (em.innerW / 2) / segIn.len;
    const opIn = { u0: segIn.u - duIn, u1: segIn.u + duIn, z0: em.z - em.innerH / 2, z1: em.z + em.innerH / 2 };
    const rInRaw = openingRingOnSegment(segIn.a, segIn.b, opIn.u0, opIn.u1, opIn.z0, opIn.z1);
    const rIn = [rInRaw[1], rInRaw[0], rInRaw[3], rInRaw[2]];
    concreteMb.addSteppedTunnel([rOut, rMid, rIn], false);
    return { segOut, opOut, segIn, opIn };
  };

  const roofLegoPts = spec.opts.lego ? computeRoofLegoStuds(spec.rawBodyOuter, spec.bodyCornerRadii, rRoof, 0.14, 2, mmPerM, []) : [];
  const roofLegoOpts = spec.opts.lego ? { lego: true, mmPerM, studPts: roofLegoPts } : null;

  if (spec.opts.mode === 'exterior') {
    const concrete = new MeshBuilder(1e-5);
    const metal = new MeshBuilder(1e-5);
    const zFillet = hTotalFront - rRoof;

    addGenericBottomStamp(concrete, outer, 'Brno/1/31', mmPerM, {
      centerX: 0, centerY: -1.50, maxWidthM: 1.75, maxHeightM: 0.80, zBase: 0,
    });
    const emInfo = addSimpleConcreteEmbrasure(concrete, embrasures[0], true);
    for (let i = 0; i < outer.length; i++) {
      const ops = (emInfo && emInfo.segOut.idx === i) ? [emInfo.opOut] : [];
      addWallWithMultiOpenings(concrete, outer[i], outer[(i + 1) % outer.length], 0, zFillet, ops);
    }
    addRoundedRoofLoft(concrete, spec.rawBodyOuter, spec.bodyCornerRadii, zFillet, hTotalFront, rRoof, 4, 2, roofLegoOpts);
    slopeRoofVerts(concrete, hKorpus);
    addEntranceShaft(concrete, metal, 0);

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
      addRoofGrassCap(grass, spec.rawBodyOuter, spec.bodyCornerRadii, hTotalFront, rRoof, 0.14, 0.22, 2, [], roofLegoOpts);
      slopeRoofVerts(grass, hTotalFront - rRoof);
      parts.grass = {
        label: 'Terénní zához na stropnici (tráva)',
        mesh: grass, qa: grass.verifyManifold(),
        submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: grass.toPositionArray(mmPerM) }],
      };
    }
    return { spec, parts };
  }

  // INTERIOR MODE (korpus + removable sloped strecha)
  const korpC = new MeshBuilder(1e-5);
  const korpM = new MeshBuilder(1e-5);
  const holeRoom = ensureCW(spec.roomPolyCCW);

  addGenericBottomStamp(korpC, outer, 'Brno/1/31', mmPerM, {
    centerX: 0, centerY: -1.50, maxWidthM: 1.75, maxHeightM: 0.80, zBase: 0,
  });
  addFloorWithGutter(korpC);

  const emInfo = addSimpleConcreteEmbrasure(korpC, embrasures[0], false);
  // Doorway opening between combat room (yRearIn) and vertical entrance shaft (yRearBodyOut)
  const doorMidX = 0.58;
  const segDoorOut = findSegmentContaining(outer, doorMidX, yRearBodyOut, 0.12);
  const segDoorIn = findSegmentContaining(holeRoom, doorMidX, spec.coords.yRearIn, 0.12);
  let opDoorOut = null, opDoorIn = null;
  if (segDoorOut && segDoorIn) {
    const duOut = (doorOuterW / 2) / segDoorOut.len;
    const duIn = (doorOuterW / 2) / segDoorIn.len;
    opDoorOut = { u0: segDoorOut.u - duOut, u1: segDoorOut.u + duOut, z0: doorOuterSillZ, z1: hFloor + doorOuterH };
    opDoorIn = { u0: segDoorIn.u - duIn, u1: segDoorIn.u + duIn, z0: doorOuterSillZ, z1: hFloor + doorOuterH };
    const rOut = openingRingOnSegment(segDoorOut.a, segDoorOut.b, opDoorOut.u0, opDoorOut.u1, opDoorOut.z0, opDoorOut.z1);
    const rInRaw = openingRingOnSegment(segDoorIn.a, segDoorIn.b, opDoorIn.u0, opDoorIn.u1, opDoorIn.z0, opDoorIn.z1);
    const rIn = [rInRaw[1], rInRaw[0], rInRaw[3], rInRaw[2]];
    korpC.addSteppedTunnel([rOut, rIn], false);
  }
  for (let i = 0; i < outer.length; i++) {
    const ops = [];
    if (emInfo && emInfo.segOut.idx === i) ops.push(emInfo.opOut);
    if (segDoorOut && segDoorOut.idx === i && opDoorOut) ops.push(opDoorOut);
    addWallWithMultiOpenings(korpC, outer[i], outer[(i + 1) % outer.length], 0, hKorpus, ops);
  }
  for (let i = 0; i < holeRoom.length; i++) {
    const ops = [];
    if (emInfo && emInfo.segIn && emInfo.segIn.idx === i) ops.push(emInfo.opIn);
    if (segDoorIn && segDoorIn.idx === i && opDoorIn) ops.push(opDoorIn);
    addWallWithMultiOpenings(korpC, holeRoom[i], holeRoom[(i + 1) % holeRoom.length], hFloor, hKorpus, ops);
  }

  const korpusRimLegoPts = addKorpusTopRimWithJoints(korpC, outer, [holeRoom], hKorpus, spec.dimsM.hRoof, spec);
  addEntranceShaft(korpC, korpM, 0);
  addShaftDoor(korpM);

  const eqMetal = new MeshBuilder(1e-5), eqWood = new MeshBuilder(1e-5), eqCrew = new MeshBuilder(1e-5);
  if (equipment.tables) {
    const em = embrasures[0];
    addGunTableAndMG(eqMetal, eqWood, em.inXY, em.fireDir, hFloor, em.z, mmPerM);
  }
  if (equipment.crew) {
    for (const cp of crew.positions) addSoldier1938(eqCrew, cp.x, cp.y, cp.facing, hFloor, cp.pose);
  }

  const korpusBare = mergeAll([korpC, korpM]);
  const korpusFull = mergeAll([korpC, korpM, eqMetal, eqWood, eqCrew]);
  parts.korpus = {
    label: '1. Spodní část (stěny, šachta s žebříkem, žlábek, dveře)',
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
  if (eqSubs.length) {
    const eqOnly = mergeAll([eqMetal, eqWood, eqCrew]);
    parts.equipment = { label: 'Vybavení & osádka', mesh: eqOnly, qa: eqOnly.verifyManifold(), submeshes: eqSubs };
  }

  // Removable sloped roof (hKorpus -> hTotalFront..hTotalRear)
  const roofC = new MeshBuilder(1e-5);
  const zFillet = hTotalFront - rRoof;
  for (let i = 0; i < outer.length; i++) roofC.addVerticalWall(outer[i], outer[(i + 1) % outer.length], hKorpus, zFillet);
  addRoundedRoofLoft(roofC, spec.rawBodyOuter, spec.bodyCornerRadii, zFillet, hTotalFront, rRoof, 4, 2, roofLegoOpts);
  slopeRoofVerts(roofC, hKorpus);
  addRoofBottomWithJoints(roofC, outer, hKorpus, spec.dimsM.hRoof, spec, korpusRimLegoPts, pins);

  const roofSubs = [{ key: 'concreteRoof', color: MATERIAL_COLORS.concreteRoof, positionsMm: roofC.toPositionArray(mmPerM) }];
  if (details.grassMound) {
    const roofGrass = new MeshBuilder(1e-5);
    addRoofGrassCap(roofGrass, spec.rawBodyOuter, spec.bodyCornerRadii, hTotalFront, rRoof, 0.14, 0.22, 2, [], roofLegoOpts);
    slopeRoofVerts(roofGrass, hTotalFront - rRoof);
    roofSubs.push({ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: roofGrass.toPositionArray(mmPerM) });
    parts.grass = {
      label: 'Terénní zához na stropnici (tráva)',
      mesh: roofGrass, qa: roofGrass.verifyManifold(), attachedToRoof: true,
      submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: roofGrass.toPositionArray(mmPerM) }],
    };
  }
  parts.strecha = {
    label: '2. Šikmá stropnice (oddělávací)',
    mesh: roofC, qa: roofC.verifyManifold(), submeshes: roofSubs,
  };
  return { spec, parts };
}

/**
 * Unified contour-hugging embankment + optional organic turf texture enhancer for the 5 non-A180 atypes
 * (`A-dvoupatrovy`, `A-160X`, `C-180`, `Brno-1-31`, `K-pozorovatelna`).
 * (`A-sikmy`, `H-40-A120`, and `H-40-A120-PAO` inherit their mound & texture directly from `buildA180Model`!)
 */
function attachAtypMoundAndTexture(spec, parts) {
  const { atypType, mmPerM } = spec;
  const { details } = spec.opts;
  const isLego = Boolean(spec.opts.lego);
  const useTex = Boolean(details.moundTexture && !isLego);
  const outer = ensureCCW(spec.bodyOuterRing || spec.outerRing || []);
  if (!outer.length) return;

  const hTotal = spec.dimsM.hTotalFront != null ? spec.dimsM.hTotalFront : spec.dimsM.hTotal;
  const rRoof = spec.dimsM.rRoof || 0.30;
  const zWallTop = hTotal - rRoof;
  const hasRoofTurf = Boolean(details.grassMound && parts.grass);
  const firingArcs = (spec.embrasures || []).map(em => {
    const dir = em.fireDir || em.dir || [0, 1];
    const orig = em.inXY || em.outXY || [0, 0];
    const halfDeg = atypType === 'C-180' ? 92 : (atypType === 'K-pozorovatelna' ? 35 : 30);
    return makeFiringArc(orig, dir, halfDeg, (em.z != null ? em.z : 1.70) - 0.32, 0.14);
  });

  let seamChains = null;
  if (details.earthMound && !parts.mound) {
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const [x, y] of outer) {
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
    }
    const rawMound = new MeshBuilder(1e-5);
    const collectedSeams = [];
    const addLobe = (ch, extra = {}) => {
      if (!ch || ch.length < 2) return;
      const res = addContourEmbankmentLobe(rawMound, {
        chainPts: ch,
        outerPolyCCW: outer,
        zGround: 0, zWallTop, zDeck: hTotal, rRoof, hasRoofTurf,
        zTurfSeam: hTotal + 0.12,
        runM: Math.min(4.2, hTotal * 1.45),
        firingArcs,
        maxStepM: 0.30, zLayers: 14, wallEps: 0.004, hugFillet: true,
        ...extra,
      });
      if (res.seamChain.length >= 2) collectedSeams.push(res.seamChain);
    };

    if (atypType === 'A-dvoupatrovy' || atypType === 'A-160X') {
      // Blind front wall (+Y) strictly clear of both 60° flanking embrasures
      const xSpan = atypType === 'A-dvoupatrovy' ? 2.10 : ((maxX - minX) * 0.38);
      addLobe(extractContourChain(outer, [xSpan, maxY + 0.35], [-xSpan, maxY + 0.35]), {
        runM: Math.min(4.4, hTotal * 1.05),
        // LI/27 lower plinth projects +0.068 m forward on +Y; wallEps=0.082 clears it while still hugging roof fillet!
        wallEps: atypType === 'A-dvoupatrovy' ? 0.082 : 0.024,
        hugFillet: true,
      });
    } else if (atypType === 'Brno-1-31') {
      // Symmetric blind side flanks (-X and +X), sloping smoothly with the sloped roof!
      const hFront = spec.dimsM.hTotalFront, hRear = spec.dimsM.hTotalRear;
      const yRear = spec.coords.yRearBodyOut;
      const roofZAtY = (y) => hFront + (hRear - hFront) * Math.max(0, Math.min(1, -y / Math.max(0.1, -yRear)));
      const maxHFn = ([, y]) => hasRoofTurf ? (roofZAtY(y) + 0.16) : roofZAtY(y);
      addLobe(extractContourChain(outer, [minX - 0.3, -0.28], [minX - 0.3, yRear + 0.25]), { runM: 2.8, hugFillet: false, maxHeightFn: maxHFn });
      addLobe(extractContourChain(outer, [maxX + 0.3, yRear + 0.25], [maxX + 0.3, -0.28]), { runM: 2.8, hugFillet: false, maxHeightFn: maxHFn });
    } else if (atypType === 'C-180') {
      // 180° semicircular slit fires across entire front arc: bank a low rounded earth apron strictly BELOW the slit sill!
      const zSillLim = Math.max(0.55, (spec.dimsM.zSlotBot || 1.50) - 0.24);
      addLobe(extractContourChain(outer, [maxX + 0.3, minY + 0.40], [minX - 0.3, minY + 0.40]), {
        zWallTop: zSillLim, zDeck: zSillLim, rRoof: 0, hugFillet: false,
        hasRoofTurf: false, runM: zSillLim * 1.55, firingArcs: [],
        maxHeightFn: () => zSillLim,
      });
    } else if (atypType === 'K-pozorovatelna') {
      // Rear-side flanks strictly behind the 180° observation slits, clear of rear entrance!
      addLobe(extractContourChain(outer, [minX - 0.3, -1.24], [minX - 0.3, -2.62]), { runM: 2.5, hugFillet: false });
      addLobe(extractContourChain(outer, [maxX + 0.3, -2.62], [maxX + 0.3, -1.24]), { runM: 2.5, hugFillet: false });
    }

    if (rawMound.faces.length > 0) {
      seamChains = collectedSeams.length ? collectedSeams : null;
      const finalMound = useTex
        ? applyTurfTextureToMesh(rawMound, {
            zLockBottom: 0, ampM: 0.040, noiseScaleM: 1.0, maxEdgeM: 0.32, subdivRounds: 2,
            concretePolyCCW: outer, seamChains: hasRoofTurf ? seamChains : null,
            firingArcs, positiveOnly: true,
          })
        : rawMound;
      parts.mound = {
        label: 'Zához před čelem / boky (samostatný díl)',
        mesh: finalMound,
        qa: finalMound.verifyManifold(),
        submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: finalMound.toPositionArray(mmPerM) }],
      };
    }
  }

  if (useTex && parts.grass && parts.grass.mesh) {
    const gMesh = parts.grass.mesh;
    let zMinG = Infinity;
    for (const v of gMesh.verts) if (v[2] < zMinG) zMinG = v[2];
    const pCuts = periscopeCutouts(spec.periscopes || [], mmPerM, Boolean(details.periscopes));
    const texGrass = applyTurfTextureToMesh(gMesh, {
      zLockBottom: Number.isFinite(zMinG) ? zMinG : hTotal,
      ampM: 0.040, noiseScaleM: 1.0, maxEdgeM: 0.32, subdivRounds: 2,
      seamChains, cutouts: pCuts, firingArcs, positiveOnly: true,
    });
    parts.grass = {
      ...parts.grass,
      mesh: texGrass,
      qa: texGrass.verifyManifold(),
      submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: texGrass.toPositionArray(mmPerM) }],
    };
    if (parts.strecha && Array.isArray(parts.strecha.submeshes)) {
      parts.strecha.submeshes = parts.strecha.submeshes.map(sm =>
        sm.key === 'grass' ? { ...sm, positionsMm: texGrass.toPositionArray(mmPerM) } : sm
      );
    }
  }
}

export function buildLO37AtypModel(spec) {
  const { atypType, mmPerM } = spec;
  if (EXTRA_ATYP_TYPES.includes(atypType)) {
    return buildLO37AtypExtraModel(spec);
  }

  if (atypType === 'A-sikmy') {
    const built = buildA180Model(spec.baseSpec);
    const xMinRef = -spec.baseSpec.coords.halfWEars;
    const slope = spec.slopeRatio;
    const baseD = spec.baseSpec.dimsM;
    const hasDoors = Boolean(spec.opts.mode === 'interior' && spec.opts.details.doorsGrille && spec.baseSpec.doorsRecommended && spec.baseSpec.doors);
    const p238Base = hasDoors ? spec.baseSpec.doors.r238Pivot : null;
    const p239Base = hasDoors ? spec.baseSpec.doors.r239Pivot : null;
    const dz238 = p238Base ? Math.max(0, (p238Base.x - xMinRef) * slope) : 0;
    const dz239 = p239Base ? Math.max(0, (p239Base.x - xMinRef) * slope) : 0;
    // Plumb, unsheared hinge mounts matching the level R238 & R239 concrete doorways!
    const hingeMb = hasDoors ? new MeshBuilder(1e-5) : null;
    if (hingeMb) {
      const hMetrics = computeDoorHingeMetrics(mmPerM);
      addRobustDoorHingeMount(hingeMb, { ...p238Base, zBot: p238Base.zBot + dz238, zTop: p238Base.zTop + dz238 }, hMetrics, baseD.hFloor + dz238, baseD.hKorpus + dz238);
      addRobustDoorHingeMount(hingeMb, { ...p239Base, zBot: p239Base.zBot + dz239, zTop: p239Base.zTop + dz239 }, hMetrics, baseD.hFloor + dz239, baseD.hKorpus + dz239);
    }
    const outParts = {};
    for (const [k, part] of Object.entries(built.parts)) {
      if (k === 'doorsGrille' && hasDoors) {
        // Strictly rectangular, level & plumb R238 grille + R239 armored door matching printPlate 1:1 (ZERO shear!)
        const doorSpec = {
          ...spec.baseSpec,
          doors: {
            ...spec.baseSpec.doors,
            r238Pivot: { ...p238Base, zOffset: dz238 },
            r239Pivot: { ...p239Base, zOffset: dz239 },
          },
        };
        const d = buildGenericArticulatedDoors(doorSpec);
        outParts[k] = {
          ...part,
          mesh: d.printPlate,
          assembledMesh: d.assembled,
          qa: d.printPlate.verifyManifold(),
          assembledQa: d.assembled.verifyManifold(),
          submeshes: [{ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: d.assembled.toPositionArray(mmPerM) }],
        };
        continue;
      }
      const keepBot = (k === 'exterior' || k === 'korpus' || k === 'mound');
      const isFlatPlatePart = (k === 'embrasures' || k === 'doorsGrille' || k === 'interiorPeriscopes');
      let newMesh = isFlatPlatePart ? part.mesh : shearMeshSlopeX(part.mesh, slope, xMinRef, keepBot);
      let newComb = part.combinedMesh ? shearMeshSlopeX(part.combinedMesh, slope, xMinRef, keepBot) : null;
      const newAssembled = part.assembledMesh ? shearMeshSlopeX(part.assembledMesh, slope, xMinRef, false) : null;
      if (k === 'korpus' && hingeMb) {
        newMesh = mergeAll([newMesh, hingeMb]);
        if (newComb) newComb = mergeAll([newComb, hingeMb]);
      }
      const hingePosMm = (k === 'korpus' && hingeMb) ? hingeMb.toPositionArray(mmPerM) : null;
      const shearPosMm = (src, keepSub) => {
        const arr = new Float32Array(src.length);
        const xMinMm = xMinRef * mmPerM;
        const zCutMm = 0.12 * mmPerM;
        for (let i = 0; i < src.length; i += 3) {
          const x = src[i], y = src[i + 1], z = src[i + 2];
          const dz = Math.max(0, (x - xMinMm) * slope);
          arr[i] = x; arr[i + 1] = y; arr[i + 2] = (keepSub && z <= zCutMm) ? z : (z + dz);
        }
        return arr;
      };
      const newSubs = (part.submeshes || []).map(sm => {
        const keepSub = keepBot && (sm.key === 'concrete' || sm.key === 'grass' || sm.key === 'mound' || sm.key === 'earth');
        const arr = shearPosMm(sm.positionsMm, keepSub);
        const nextSub = Array.isArray(sm.renderSubmeshes)
          ? { ...sm, positionsMm: arr, renderSubmeshes: sm.renderSubmeshes.map(rs => ({ ...rs, positionsMm: shearPosMm(rs.positionsMm, false) })) }
          : { ...sm, positionsMm: arr };
        if (hingePosMm && sm.key === 'concrete') {
          const merged = new Float32Array(arr.length + hingePosMm.length);
          merged.set(arr, 0);
          merged.set(hingePosMm, arr.length);
          return { ...nextSub, positionsMm: merged };
        }
        return nextSub;
      });
      outParts[k] = {
        ...part,
        mesh: newMesh,
        ...(newComb ? { combinedMesh: newComb, combinedQa: newComb.verifyManifold() } : {}),
        ...(newAssembled ? { assembledMesh: newAssembled, assembledQa: newAssembled.verifyManifold() } : {}),
        qa: newMesh.verifyManifold(),
        submeshes: newSubs,
      };
    }
    if (spec.opts.mode === 'interior') {
      const sliceG = buildKorpusGroups(spec.baseSpec, { unifiedRoof: true });
      sliceG.concrete = shearMeshSlopeX(sliceG.concrete, slope, xMinRef, true);
      if (hingeMb) sliceG.concrete = mergeAll([sliceG.concrete, hingeMb]);
      sliceG.metal = shearMeshSlopeX(sliceG.metal, slope, xMinRef, false);
      const sliceShell = mergeAll([sliceG.concrete, sliceG.metal]);
      Object.defineProperty(outParts, 'sliceShell', {
        value: { label: 'Monolitický plášť pro řezání', mesh: sliceShell, qa: sliceShell.verifyManifold() },
        enumerable: false,
        configurable: true,
      });
    }
    return { spec, parts: outParts };
  }

  if (atypType === 'H-40-A120' || atypType === 'H-40-A120-PAO') {
    return buildH40ChodbičkaModel(spec);
  }
  if (atypType === 'A-dvoupatrovy') {
    const res = buildLI27TwoStoryModel(spec);
    attachAtypMoundAndTexture(spec, res.parts);
    return res;
  }
  if (atypType === 'A-160X') {
    const res = buildA160XModel(spec);
    attachAtypMoundAndTexture(spec, res.parts);
    return res;
  }

  if (atypType === 'C-180') {
    const res = buildC180Model(spec);
    attachAtypMoundAndTexture(spec, res.parts);
    return res;
  }
  if (atypType === 'Brno-1-31') {
    const res = buildBrno131Model(spec);
    attachAtypMoundAndTexture(spec, res.parts);
    return res;
  }

  const res = buildCompactAtypModel(spec);
  attachAtypMoundAndTexture(spec, res.parts);
  return res;
}

// ============================================================================
// SYNCHRONIZED 2D CAD SVG BLUEPRINTS FOR ALL 4 LO vz. 37 ATYPS
// ============================================================================
function renderH40PlanSVG(spec) {
  const b = spec.baseSpec;
  const st = spec.stola;
  const W = 860, H = 550, s = 48, cx = 360, cyFront = 134;
  const map = (x, y) => [cx + x * s, cyFront - y * s];
  const { wEars, wBody, wInt, dTotal, tSide, doorOuterW, doorInnerW } = b.dimsM;
  const { halfWEars, yFrontOut, yFrontIn, yRearIn, yRearOut, yVestFront, yBaffleFront, vestHalfW, r239RoomX } = b.coords;
  const wL = b.variant.wings.left;
  const wR = b.variant.wings.right;
  const el = [];
  el.push(`<rect width="${W}" height="${H}" fill="#12161c"/>`, `<rect width="${W}" height="${H}" fill="url(#grid-plan)"/>`);
  el.push(`<text x="18" y="24" fill="#e8e6e3" font-size="13" font-weight="600" font-family="Inter, sans-serif">PŮDORYS — ${spec.name}</text>`);
  el.push(`<text x="18" y="40" fill="#8f9aa8" font-size="10" font-family="JetBrains Mono, monospace">Měřítko 1:${spec.scaleDenom} · A-120N (120°) + štola 80/180 cm · ${st.isPao ? 'šachta 80×80 s poklopem na 2 pantech (PAO)' : 'prostý otvor 80×180 vedle pravé střílny (1937)'}</text>`);
  el.push(`<text x="${cx}" y="62" text-anchor="middle" fill="#d97762" font-size="10.5" font-weight="600">▲ SMĚR K NEPŘÍTELI (ČELO) ▲</text>`);

  el.push(`<path d="${ptsToPath(b.outerRing, map)} ${ptsToPath(b.roomPolyCCW, map)} ${ptsToPath(b.vestibulePolyCCW, map)}" fill="url(#hatch-plan)" fill-rule="evenodd" stroke="#53a4c9" stroke-width="1.8" stroke-linejoin="round"/>`);
  el.push(`<path d="${ptsToPath(b.roomPolyCCW, map)}" fill="#171c24" fill-opacity="0.78" stroke="#8a95a5" stroke-width="1.1"/>`);
  el.push(`<path d="${ptsToPath(b.vestibulePolyCCW, map)}" fill="#171c24" fill-opacity="0.78" stroke="#8a95a5" stroke-width="1.1"/>`);

  if (!st.isPao) {
    el.push(`<path d="${ptsToPath(st.outerWallOpenCCW, map)}" fill="url(#hatch-plan)" stroke="#d96b38" stroke-width="1.7" stroke-linejoin="round"/>`);
    el.push(`<path d="${ptsToPath(st.innerWallOpenCCW, map)}" fill="url(#hatch-plan)" stroke="#d96b38" stroke-width="1.7" stroke-linejoin="round"/>`);
    el.push(`<path d="${ptsToPath(st.voidOpenCCW, map)}" fill="#141a22" stroke="#d96b38" stroke-width="1.3"/>`);
    const [pL, pY] = map(st.portalNW[0], st.portalNW[1]);
    const [pR] = map(st.portalNE[0], st.portalNE[1]);
    el.push(`<line x1="${pL.toFixed(1)}" y1="${pY.toFixed(1)}" x2="${pR.toFixed(1)}" y2="${pY.toFixed(1)}" stroke="#4cc970" stroke-width="2.4" stroke-dasharray="4,2"/>`);
  } else {
    el.push(`<path d="${ptsToPath(st.wallsCCW, map)}" fill="url(#hatch-plan)" stroke="#d96b38" stroke-width="1.7" stroke-linejoin="round"/>`);
    el.push(`<path d="${ptsToPath(st.voidFullCCW, map)}" fill="#141a22" stroke="#d96b38" stroke-width="1.3"/>`);
    el.push(`<path d="${ptsToPath(st.shaftHoleCCW, map)}" fill="rgba(76, 201, 112, 0.16)" stroke="#4cc970" stroke-width="2.0"/>`);
    const { rx0, rx1, ry0, ry1, hingeYs } = st.rebate;
    const [rL, rT] = map(rx0, ry1), [rR, rB] = map(rx1, ry0);
    el.push(`<rect x="${rL.toFixed(1)}" y="${rT.toFixed(1)}" width="${(rR - rL).toFixed(1)}" height="${(rB - rT).toFixed(1)}" fill="rgba(217,164,65,0.10)" stroke="#d9a441" stroke-width="1.1" stroke-dasharray="4,2"/>`);
    for (const hy of hingeYs) {
      const [hx, hpy] = map(rx1 + 0.03, hy);
      el.push(`<circle cx="${hx.toFixed(1)}" cy="${hpy.toFixed(1)}" r="3.2" fill="#e8e6e3" stroke="#d9a441" stroke-width="1"/>`);
    }
  }

  const clPts = st.centerline.map(([x, y]) => {
    const [px, py] = map(x, y);
    return `${px.toFixed(1)},${py.toFixed(1)}`;
  }).join(' ');
  el.push(`<polyline points="${clPts}" fill="none" stroke="#e07a5f" stroke-width="1.3" stroke-dasharray="5,3"/>`);

  for (const wg of [wL, wR]) {
    const thrXY = [wg.embrOutXY[0] - wg.u[0] * tSide * b.embrasure.dThroat, wg.embrOutXY[1] - wg.u[1] * tSide * b.embrasure.dThroat];
    const [ox, oy] = map(wg.embrOutXY[0], wg.embrOutXY[1]);
    const [ix, iy] = map(wg.embrInXY[0], wg.embrInXY[1]);
    el.push(`<line x1="${ix.toFixed(1)}" y1="${iy.toFixed(1)}" x2="${ox.toFixed(1)}" y2="${oy.toFixed(1)}" stroke="#6b9ac4" stroke-width="4.5"/>`);
    const [tx, ty] = map(thrXY[0], thrXY[1]);
    const coneLen = 2.65 * s;
    const axisAng = Math.atan2(wg.u[1], wg.u[0]);
    const a1 = axisAng - Math.PI / 6, a2 = axisAng + Math.PI / 6;
    el.push(`<path d="M ${tx.toFixed(1)},${ty.toFixed(1)} L ${(tx + coneLen * Math.cos(a1)).toFixed(1)},${(ty - coneLen * Math.sin(a1)).toFixed(1)} A ${coneLen.toFixed(1)},${coneLen.toFixed(1)} 0 0,0 ${(tx + coneLen * Math.cos(a2)).toFixed(1)},${(ty - coneLen * Math.sin(a2)).toFixed(1)} Z" fill="rgba(107,154,196,0.08)" stroke="#6b9ac4" stroke-width="0.9" stroke-dasharray="4,3"/>`);
  }

  const [dLx, dBot] = map(-doorOuterW / 2, yRearOut);
  const [dRx, dTop] = map(+doorOuterW / 2, yRearIn);
  const rOutPx = doorOuterW * s;
  el.push(`<rect x="${dLx.toFixed(1)}" y="${dTop.toFixed(1)}" width="${(dRx - dLx).toFixed(1)}" height="${(dBot - dTop).toFixed(1)}" fill="#141a22" stroke="#e6a84c" stroke-width="1.2"/>`);
  el.push(`<line x1="${dLx.toFixed(1)}" y1="${dTop.toFixed(1)}" x2="${dLx.toFixed(1)}" y2="${(dTop - rOutPx).toFixed(1)}" stroke="#e8e6e3" stroke-width="1.3"/>`);
  el.push(`<path d="M ${dRx.toFixed(1)},${dTop.toFixed(1)} A ${rOutPx.toFixed(1)},${rOutPx.toFixed(1)} 0 0,0 ${dLx.toFixed(1)},${(dTop - rOutPx).toFixed(1)}" fill="none" stroke="#e8e6e3" stroke-width="0.8" stroke-dasharray="3,2"/>`);
  const yDoorMid = (yRearIn + yVestFront) / 2;
  const [r2Lx, r2Top] = map(vestHalfW, yDoorMid + doorInnerW / 2);
  const [r2Rx, r2Bot] = map(r239RoomX, yDoorMid - doorInnerW / 2);
  const rInPx = doorInnerW * s;
  el.push(`<rect x="${r2Lx.toFixed(1)}" y="${r2Top.toFixed(1)}" width="${(r2Rx - r2Lx).toFixed(1)}" height="${(r2Bot - r2Top).toFixed(1)}" fill="#141a22" stroke="#e6a84c" stroke-width="1.0"/>`);
  el.push(`<line x1="${r2Rx.toFixed(1)}" y1="${r2Bot.toFixed(1)}" x2="${(r2Rx + rInPx).toFixed(1)}" y2="${r2Bot.toFixed(1)}" stroke="#e8e6e3" stroke-width="1.3"/>`);
  el.push(`<path d="M ${r2Rx.toFixed(1)},${r2Top.toFixed(1)} A ${rInPx.toFixed(1)},${rInPx.toFixed(1)} 0 0,1 ${(r2Rx + rInPx).toFixed(1)},${r2Bot.toFixed(1)}" fill="none" stroke="#e8e6e3" stroke-width="0.8" stroke-dasharray="3,2"/>`);
  const [eLx, eBot] = map(-0.17, yVestFront);
  const [eRx, eTop] = map(+0.16, yBaffleFront);
  el.push(`<rect x="${eLx.toFixed(1)}" y="${eTop.toFixed(1)}" width="${(eRx - eLx).toFixed(1)}" height="${(eBot - eTop).toFixed(1)}" fill="#12161c" stroke="#6b9ac4" stroke-width="1.0"/>`);
  for (const p of b.periscopes) {
    const [px, py] = map(p.x, p.y);
    el.push(`<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="4.5" fill="none" stroke="#d9a441" stroke-width="1.2" stroke-dasharray="2,2"/>`);
  }

  if (st.isPao) {
    const [vpx, vpy] = map(st.ventPipe.x, st.ventPipe.y);
    el.push(`<circle cx="${vpx.toFixed(1)}" cy="${vpy.toFixed(1)}" r="${(st.ventPipe.r * s).toFixed(1)}" fill="#d9a441" fill-opacity="0.35" stroke="#d9a441" stroke-width="1.3"/>`);
    const [shMx, shMy] = map(st.xS3In + st.voidW / 2, (st.yShaftS + st.yShaftN) / 2);
    el.push(`<text x="${shMx.toFixed(1)}" y="${(shMy - 3).toFixed(1)}" text-anchor="middle" fill="#7ce69b" font-size="7.8" font-weight="700" font-family="JetBrains Mono, monospace">ŠACHTA+POKLOP</text>`);
    el.push(`<text x="${shMx.toFixed(1)}" y="${(shMy + 8).toFixed(1)}" text-anchor="middle" fill="#7ce69b" font-size="7.2" font-family="JetBrains Mono, monospace">80×80 (PAO)</text>`);
  } else {
    const [pMx, pMy] = map(st.xS3In + st.voidW / 2, st.yNorthOut);
    el.push(`<text x="${pMx.toFixed(1)}" y="${(pMy - 8).toFixed(1)}" text-anchor="middle" fill="#7ce69b" font-size="7.8" font-weight="700" font-family="JetBrains Mono, monospace">OTVOR 80/180</text>`);
  }
  const [stLblX, stLblY] = map(0.80, st.yRear - st.voidW / 2);
  el.push(`<text x="${stLblX.toFixed(1)}" y="${(stLblY + 3).toFixed(1)}" text-anchor="middle" fill="#e8e6e3" font-size="8.5" font-weight="600" font-family="JetBrains Mono, monospace">ŠTOLA 80/180 →</text>`);

  const [earL, frontY] = map(-halfWEars, yFrontOut);
  const [earR, rearY] = map(+halfWEars, yRearOut);
  const [, maxY] = map(0, 0.52);
  const [stL, stOutY] = map(st.xStartOut, st.yRearOuter);
  const [, stInY] = map(0, st.yRear);
  const [shOutR] = map(st.xOuterE, 0);
  el.push(dimLineH(earL, earR, maxY - 22, fmtDual(wEars, spec), maxY));
  el.push(dimLineV(earL - 28, frontY, rearY, `hloubka ${fmtDual(dTotal, spec)}`, earL, '#6b9ac4'));
  el.push(dimLineV(stL - 18, stInY, stOutY, `štola ${fmtM(st.voidW)} m`, stL, '#d96b38'));
  el.push(dimLineH(earL, shOutR, stOutY + 34, `celková šířka vč. štoly ${fmtDual(halfWEars + st.xOuterE, spec)} · tělo ${fmtM(wBody)} m (${fmtM(wInt)} m int.)`, stOutY, '#d9a441'));

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Půdorys ${spec.name}">${svgDefs('plan')}${el.join('\n')}</svg>`;
}

function renderH40Section1SVG(spec) {
  const b = spec.baseSpec;
  const st = spec.stola;
  const W = 840, H = 410, s = 50, cx = 340, yGround = 326;
  const map = (x, z) => [cx + x * s, yGround - z * s];
  const { wEars, wInt, hFloor, hRoof, hKorpus, hTotal, rRoof, zEmbrAxis } = b.dimsM;
  const { halfWEars, halfWBody, halfWInt } = b.coords;
  const el = [
    `<rect width="${W}" height="${H}" fill="#12161c"/>`,
    `<rect width="${W}" height="${H}" fill="url(#grid-sec1)"/>`,
    `<text x="18" y="24" fill="#e8e6e3" font-size="13" font-weight="600" font-family="Inter, sans-serif">PODÉLNÝ ŘEZ I–I' — ${spec.name}</text>`,
    `<text x="18" y="40" fill="#8f9aa8" font-size="10" font-family="JetBrains Mono, monospace">${st.isPao ? 'A-120N + šachta PAO s ocelovým poklopem v osazení (2 panty)' : 'A-120N + průchod štoly 80/180 cm až na čelo vedle pravé střílny (1937)'}</text>`,
    `<line x1="20" y1="${yGround}" x2="${W - 20}" y2="${yGround}" stroke="#4e5968" stroke-width="1" stroke-dasharray="6,3"/>`,
  ];
  const [eL, eTop] = map(-halfWEars, hTotal - rRoof), [eR] = map(+halfWEars, 0);
  const [bL, yTop] = map(-halfWBody, hTotal), [bR] = map(+halfWBody, 0);
  const rPx = rRoof * s;
  el.push(`<path d="M ${eL.toFixed(1)},${yGround.toFixed(1)} L ${eL.toFixed(1)},${eTop.toFixed(1)} A ${rPx.toFixed(1)},${rPx.toFixed(1)} 0 0,1 ${(eL + rPx).toFixed(1)},${yTop.toFixed(1)} L ${(eR - rPx).toFixed(1)},${yTop.toFixed(1)} A ${rPx.toFixed(1)},${rPx.toFixed(1)} 0 0,1 ${eR.toFixed(1)},${eTop.toFixed(1)} L ${eR.toFixed(1)},${yGround.toFixed(1)} Z" fill="#1a2029" stroke="#536070" stroke-width="1.2" stroke-dasharray="5,3"/>`);
  el.push(`<path d="M ${bL.toFixed(1)},${yGround.toFixed(1)} L ${bL.toFixed(1)},${eTop.toFixed(1)} A ${rPx.toFixed(1)},${rPx.toFixed(1)} 0 0,1 ${(bL + rPx).toFixed(1)},${yTop.toFixed(1)} L ${(bR - rPx).toFixed(1)},${yTop.toFixed(1)} A ${rPx.toFixed(1)},${rPx.toFixed(1)} 0 0,1 ${bR.toFixed(1)},${eTop.toFixed(1)} L ${bR.toFixed(1)},${yGround.toFixed(1)} Z" fill="url(#hatch-sec1)" stroke="#d9a441" stroke-width="1.8"/>`);
  const [iL, yCeil] = map(-halfWInt, hKorpus), [iR, yFl] = map(+halfWInt, hFloor);
  el.push(`<rect x="${iL.toFixed(1)}" y="${yCeil.toFixed(1)}" width="${(iR - iL).toFixed(1)}" height="${(yFl - yCeil).toFixed(1)}" fill="#141920" stroke="#8a95a5" stroke-width="1.1"/>`);

  const [shColL, yShTop] = map(st.xCollarW, st.zShaftTop);
  const [shOutR, yShRoof] = map(st.xOuterE, st.zRoof);
  const [shInL, yShFl] = map(st.xS3In, st.zFloor);
  const [shInR, yShCeil] = map(st.xS3In + st.voidW, st.zCeil);

  if (!st.isPao) {
    el.push(`<rect x="${shColL.toFixed(1)}" y="${yShRoof.toFixed(1)}" width="${(shOutR - shColL).toFixed(1)}" height="${(yGround - yShRoof).toFixed(1)}" fill="url(#hatch-sec1)" stroke="#d96b38" stroke-width="1.5"/>`);
    el.push(`<rect x="${shInL.toFixed(1)}" y="${yShCeil.toFixed(1)}" width="${(shInR - shInL).toFixed(1)}" height="${(yShFl - yShCeil).toFixed(1)}" fill="#141920" stroke="#4cc970" stroke-width="1.3"/>`);
    el.push(`<text x="${((shInL + shInR) / 2).toFixed(1)}" y="${(yShRoof - 10).toFixed(1)}" text-anchor="middle" fill="#7ce69b" font-size="8.2" font-weight="700" font-family="JetBrains Mono, monospace">ÚSTÍ 80/180</text>`);
    el.push(dimLineV(shOutR + 24, yShCeil, yShFl, `otvor ${fmtM(st.voidH)} m`, shOutR, '#4cc970'));
    el.push(dimLineH(eL, shOutR, yGround + 30, `šířka vč. štoly ${fmtDual(halfWEars + st.xOuterE, spec)} · A-120 ${fmtM(wEars)} m (int. ${fmtM(wInt)} m)`, yGround));
  } else {
    el.push(`<rect x="${shColL.toFixed(1)}" y="${yShRoof.toFixed(1)}" width="${(shOutR - shColL).toFixed(1)}" height="${(yGround - yShRoof).toFixed(1)}" fill="url(#hatch-sec1)" stroke="#d96b38" stroke-width="1.5"/>`);
    el.push(`<rect x="${shColL.toFixed(1)}" y="${yShTop.toFixed(1)}" width="${(shOutR - shColL).toFixed(1)}" height="${(yShRoof - yShTop).toFixed(1)}" fill="url(#hatch-sec1)" stroke="#4cc970" stroke-width="1.6"/>`);
    el.push(`<rect x="${shInL.toFixed(1)}" y="${yShTop.toFixed(1)}" width="${(shInR - shInL).toFixed(1)}" height="${(yShFl - yShTop).toFixed(1)}" fill="#141920" stroke="#4cc970" stroke-width="1.2"/>`);
    for (let rz = 0.85; rz <= st.rebate.zRebateSeat - 0.25; rz += 0.30) {
      const [, ry] = map(0, rz);
      el.push(`<line x1="${(shInL + 6).toFixed(1)}" y1="${ry.toFixed(1)}" x2="${(shInR - 6).toFixed(1)}" y2="${ry.toFixed(1)}" stroke="#8a95a5" stroke-width="1.4"/>`);
    }
    const { rx0, rx1, zRebateSeat } = st.rebate;
    const [rL, ySeat] = map(rx0, zRebateSeat), [rR] = map(rx1, zRebateSeat);
    el.push(`<rect x="${rL.toFixed(1)}" y="${yShTop.toFixed(1)}" width="${(rR - rL).toFixed(1)}" height="${(ySeat - yShTop).toFixed(1)}" fill="rgba(217,164,65,0.45)" stroke="#e8e6e3" stroke-width="1.5"/>`);
    const [vpL, yVpTop] = map(st.ventPipe.x - st.ventPipe.r, st.ventPipe.z1), [vpR] = map(st.ventPipe.x + st.ventPipe.r, st.ventPipe.z0);
    el.push(`<rect x="${vpL.toFixed(1)}" y="${yVpTop.toFixed(1)}" width="${(vpR - vpL).toFixed(1)}" height="${(yShTop - yVpTop).toFixed(1)}" fill="#d9a441" fill-opacity="0.4" stroke="#d9a441" stroke-width="1.3"/>`);
    el.push(`<text x="${((shInL + shInR) / 2).toFixed(1)}" y="${(yShTop - 10).toFixed(1)}" text-anchor="middle" fill="#7ce69b" font-size="8.2" font-weight="700" font-family="JetBrains Mono, monospace">POKLOP PAO</text>`);
    el.push(dimLineV(shOutR + 24, yShTop, yShFl, `šachta ${fmtM(st.zShaftTop - st.zFloor)} m`, shOutR, '#4cc970'));
    el.push(dimLineV(shOutR + 58, yVpTop, yGround, `trubka ${fmtM(st.ventPipe.z1)} m`, shOutR, '#d9a441'));
    el.push(dimLineH(eL, shOutR, yGround + 30, `šířka vč. šachty ${fmtDual(halfWEars + st.xOuterE, spec)} · A-120 ${fmtM(wEars)} m (int. ${fmtM(wInt)} m)`, yGround));
  }

  const [, yEm] = map(0, zEmbrAxis);
  el.push(`<line x1="${(eL - 18).toFixed(1)}" y1="${yEm.toFixed(1)}" x2="${(bR + 14).toFixed(1)}" y2="${yEm.toFixed(1)}" stroke="#6b9ac4" stroke-width="0.9" stroke-dasharray="8,4,2,4"/>`);
  el.push(dimLineV(eL - 24, yTop, yGround, fmtDual(hTotal, spec), eL, '#d9a441'));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Podélný řez I-I' ${spec.name}">${svgDefs('sec1')}${el.join('\n')}</svg>`;
}

function renderH40Section2SVG(spec) {
  const b = spec.baseSpec;
  const st = spec.stola;
  const W = 820, H = 400, s = 64, xFront = 185, yGround = 304;
  const map = (yM, z) => [xFront + (-yM) * s, yGround - z * s];
  const { dTotal, tFront, tRear, hFloor, hRoof, hKorpus, hTotal, rRoof, doorOuterH, doorOuterSillZ } = b.dimsM;
  const { yFrontIn, yRearIn, yRearOut, yVestFront, yBaffleFront } = b.coords;
  const el = [
    `<rect width="${W}" height="${H}" fill="#12161c"/>`,
    `<rect width="${W}" height="${H}" fill="url(#grid-sec2)"/>`,
    `<text x="18" y="24" fill="#e8e6e3" font-size="13" font-weight="600" font-family="Inter, sans-serif">PŘÍČNÝ ŘEZ II–II' — ${spec.name}</text>`,
    `<text x="18" y="40" fill="#8f9aa8" font-size="10" font-family="JetBrains Mono, monospace">Řez vchodem R238 + příčný řez úsekem 1 štoly 80/180 cm (světlá šířka 0,80 m · výška 1,80 m)</text>`,
    `<line x1="20" y1="${yGround}" x2="${W - 20}" y2="${yGround}" stroke="#4e5968" stroke-width="1" stroke-dasharray="6,3"/>`,
  ];

  const [xRear, yTop] = map(yRearOut, hTotal), [, yFil] = map(0, hTotal - rRoof);
  const rPx = rRoof * s;
  el.push(`<path d="M ${xFront.toFixed(1)},${yGround.toFixed(1)} L ${xFront.toFixed(1)},${yFil.toFixed(1)} A ${rPx.toFixed(1)},${rPx.toFixed(1)} 0 0,1 ${(xFront + rPx).toFixed(1)},${yTop.toFixed(1)} L ${(xRear - rPx).toFixed(1)},${yTop.toFixed(1)} A ${rPx.toFixed(1)},${rPx.toFixed(1)} 0 0,1 ${xRear.toFixed(1)},${yFil.toFixed(1)} L ${xRear.toFixed(1)},${yGround.toFixed(1)} Z" fill="url(#hatch-sec2)" stroke="#d9a441" stroke-width="1.8"/>`);

  const [, yCeil] = map(0, hKorpus), [, yFloor] = map(0, hFloor);
  const [xFIn] = map(yFrontIn, 0), [xBafF] = map(yBaffleFront, 0), [xVestF] = map(yVestFront, 0), [xRIn] = map(yRearIn, 0);
  el.push(`<rect x="${xFIn.toFixed(1)}" y="${yCeil.toFixed(1)}" width="${(xBafF - xFIn).toFixed(1)}" height="${(yFloor - yCeil).toFixed(1)}" fill="#141920" stroke="#8a95a5" stroke-width="1.1"/>`);
  el.push(`<rect x="${xVestF.toFixed(1)}" y="${yCeil.toFixed(1)}" width="${(xRIn - xVestF).toFixed(1)}" height="${(yFloor - yCeil).toFixed(1)}" fill="#141920" stroke="#8a95a5" stroke-width="1.1"/>`);
  const [, yDoorTop] = map(0, doorOuterSillZ + doorOuterH), [, yDoorSill] = map(0, doorOuterSillZ);
  el.push(`<rect x="${xRIn.toFixed(1)}" y="${yDoorTop.toFixed(1)}" width="${(xRear - xRIn + 2).toFixed(1)}" height="${(yDoorSill - yDoorTop).toFixed(1)}" fill="#141920" stroke="#e8e6e3" stroke-width="1.2"/>`);

  // Příčný řez 1. úsekem štoly 80/180 za vchodem R238
  const [xStIn, yStRoof] = map(st.yRear, st.zRoof);
  const [xStVOut, yStCeil] = map(st.yRear - st.voidW, st.zCeil);
  const [xStOut, yStFl] = map(st.yRearOuter, st.zFloor);
  el.push(`<rect x="${xStIn.toFixed(1)}" y="${yStRoof.toFixed(1)}" width="${(xStOut - xStIn).toFixed(1)}" height="${(yGround - yStRoof).toFixed(1)}" fill="url(#hatch-sec2)" stroke="#d96b38" stroke-width="1.6"/>`);
  el.push(`<rect x="${(xStIn - 1).toFixed(1)}" y="${yStCeil.toFixed(1)}" width="${(xStVOut - xStIn + 1).toFixed(1)}" height="${(yStFl - yStCeil).toFixed(1)}" fill="#141920" stroke="#d96b38" stroke-width="1.2"/>`);
  el.push(`<text x="${((xStIn + xStVOut) / 2).toFixed(1)}" y="${((yStCeil + yStFl) / 2 + 3).toFixed(1)}" text-anchor="middle" fill="#e8e6e3" font-size="8.2" font-weight="700" font-family="JetBrains Mono, monospace">80/180</text>`);

  el.push(dimLineH(xStIn, xStVOut, yGround + 24, `štola ${fmtM(st.voidW)} m`, yGround, '#d96b38'));
  el.push(dimLineH(xFront, xRear, yGround + 24, `řopík ${fmtM(dTotal)} m (čelo ${fmtM(tFront)}, týl ${fmtM(tRear)})`, yGround, '#6b9ac4'));
  el.push(dimLineH(xFront, xStOut, yGround + 52, `celková hloubka vč. štoly ${fmtDual(-st.yRearOuter, spec)}`, yGround, '#d9a441'));
  el.push(dimLineV(xStOut + 22, yStCeil, yStFl, `světlá v. ${fmtM(st.voidH)} m`, xStOut, '#d96b38'));
  el.push(dimLineV(xStOut + 56, yTop, yGround, fmtDual(hTotal, spec), xRear, '#d9a441'));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Příčný řez II-II' ${spec.name}">${svgDefs('sec2')}${el.join('\n')}</svg>`;
}

export function renderLO37AtypPlanSVG(spec) {
  if (EXTRA_ATYP_TYPES.includes(spec.atypType)) return renderLO37AtypExtraPlanSVG(spec);
  if (spec.atypType === 'A-sikmy') {
    const baseSvg = renderA180PlanSVG(spec.baseSpec);
    return baseSvg.replace(spec.baseSpec.name, spec.name);
  }
  if (spec.atypType === 'H-40-A120' || spec.atypType === 'H-40-A120-PAO') {
    return renderH40PlanSVG(spec);
  }
  if (spec.atypType === 'A-160X') {
    const W = 820, H = 470, s = 42, cyFront = 122;
    const { wEars, dTotal, tFront, tRear, tSide } = spec.dimsM;
    const h = spec.hatch, sw = spec.stairWalls;
    const el = [
      `<rect width="${W}" height="${H}" fill="#12161c"/>`,
      `<rect width="${W}" height="${H}" fill="url(#grid-plan)"/>`,
      `<text x="18" y="24" fill="#e8e6e3" font-size="13" font-weight="600" font-family="Inter, sans-serif">PŮDORYSY OBOU PATER — ${spec.name}</text>`,
      `<text x="18" y="40" fill="#8f9aa8" font-size="10" font-family="JetBrains Mono, monospace">Měřítko 1:${spec.scaleDenom} · Čelo 7,15 m · Stěny ${fmtM(tFront)}/${fmtM(tSide)}/${fmtM(tRear)} m · Vstup zleva pod střílnou · Sání na stropnici</text>`,
    ];
    const drawFloor = (cx, title, isUpper) => {
      const map = (x, y) => [cx + x * s, cyFront - y * s];
      const box = (x0, y0, x1, y1, fill, stroke, dash = '') => {
        const [ax, ay] = map(x0, y1), [bx, by] = map(x1, y0);
        return `<rect x="${ax.toFixed(1)}" y="${ay.toFixed(1)}" width="${(bx - ax).toFixed(1)}" height="${(by - ay).toFixed(1)}" fill="${fill}" stroke="${stroke}" stroke-width="1.2"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
      };
      el.push(`<text x="${cx}" y="68" text-anchor="middle" fill="#d9a441" font-size="11" font-weight="700">${title}</text>`);
      const room = isUpper ? spec.upperRoomPolyCCW : spec.lowerRoomPolyCCW;
      el.push(`<path d="${ptsToPath(spec.bodyOuterRing, map)} ${ptsToPath(room, map)}" fill="url(#hatch-plan)" fill-rule="evenodd" stroke="#d9a441" stroke-width="1.6"/>`);
      el.push(`<path d="${ptsToPath(room, map)}" fill="#171c24" stroke="#8a95a5" stroke-width="1.1"/>`);
      el.push(box(h.x0, h.y0, h.x1, h.y1, isUpper ? '#2a2216' : '#1b2633', '#d9a441', isUpper ? '' : '4,2'));
      const [hx, hy] = map((h.x0 + h.x1) / 2, (h.y0 + h.y1) / 2);
      el.push(`<text x="${hx.toFixed(1)}" y="${(hy + 3).toFixed(1)}" text-anchor="middle" fill="#d9a441" font-size="7.2" font-weight="700">${isUpper ? 'ŠACHTA ↓' : 'ŽEBŘÍK ↑'}</text>`);
      if (isUpper) {
        el.push(box(sw.xL0, sw.yChimRear, sw.xR1, sw.yFront, 'url(#hatch-plan)', '#c5d0dc'));
        el.push(box(-0.35, -1.45, 0.68, -1.25, '#12161c', '#d9a441'));
        el.push(box(sw.xL0, sw.yArmRear, sw.xL1, sw.yChimRear, 'url(#hatch-plan)', '#c5d0dc'));
        el.push(box(sw.xR0, sw.yArmRear, sw.xR1, sw.yChimRear, 'url(#hatch-plan)', '#c5d0dc'));
        el.push(box(sw.ventX - 0.11, sw.yChimRear - 0.20, sw.ventX + 0.11, sw.yChimRear - 0.02, '#285a8c', '#6b9ac4'));
        for (const jm of spec.jimky) el.push(box(jm.x0, jm.y0, jm.x1, jm.y1, '#12161c', '#6b9ac4', '3,2'));
        for (const p of spec.periscopes) {
          const [px, py] = map(p.x, p.y);
          el.push(`<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="4.5" fill="none" stroke="#d9a441" stroke-width="1.2" stroke-dasharray="2,2"/>`);
        }
        for (const em of spec.embrasures) {
          const [ox, oy] = map(em.outXY[0], em.outXY[1]);
          const [ix, iy] = map(em.inXY[0], em.inXY[1]);
          el.push(`<line x1="${ix.toFixed(1)}" y1="${iy.toFixed(1)}" x2="${ox.toFixed(1)}" y2="${oy.toFixed(1)}" stroke="#6b9ac4" stroke-width="4.5"/>`);
          const ang = Math.atan2(em.fireDir[1], em.fireDir[0]);
          const cL = 1.45 * s, a1 = ang - Math.PI / 6, a2 = ang + Math.PI / 6;
          el.push(`<path d="M ${ox.toFixed(1)},${oy.toFixed(1)} L ${(ox + cL * Math.cos(a1)).toFixed(1)},${(oy - cL * Math.sin(a1)).toFixed(1)} A ${cL.toFixed(1)},${cL.toFixed(1)} 0 0,0 ${(ox + cL * Math.cos(a2)).toFixed(1)},${(oy - cL * Math.sin(a2)).toFixed(1)} Z" fill="rgba(107,154,196,0.11)" stroke="#6b9ac4" stroke-width="0.9" stroke-dasharray="4,3"/>`);
        }
      } else {
        const [dx, dy] = map(spec.lowerDoor.outXY[0] - 0.35, spec.lowerDoor.outXY[1]);
        el.push(`<text x="${dx.toFixed(1)}" y="${dy.toFixed(1)}" text-anchor="end" fill="#e6a84c" font-size="8" font-weight="700">VSTUP →</text>`);
      }
    };
    drawFloor(215, 'DOLNÍ PATRO (1,90 m · vstup pod střílnou · komora K)', false);
    drawFloor(605, 'HORNÍ BOJOVÉ PATRO (2,00 m · 2× střílna 160° · 2× R246)', true);
    el.push(`<text x="${W / 2}" y="${H - 14}" text-anchor="middle" fill="#8f9aa8" font-size="9.5" font-family="Inter, sans-serif">5/1242/A-160 X (Vranov nad Dyjí) · Šířka ${fmtDual(wEars, spec)} · Hloubka ${fmtDual(dTotal, spec)} · Zeslabená odolnost</text>`);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Půdorys ${spec.name}">${svgDefs('plan')}${el.join('\n')}</svg>`;
  }
  if (spec.atypType === 'A-dvoupatrovy') {
    // Side-by-side DOLNÍ PATRO + HORNÍ PATRO matching docs/plany/li-27-a140z/plan-ropiky.jpg!
    const W = 820, H = 470, s = 44;
    const cyFront = 115;
    const { wBody, dTotal, tFront, shaftW, doorOuterW, doorInnerW } = spec.dimsM;
    const { yRearIn, yRearBodyOut, yRearExtOut, doorX, ySpN, ySpS, xVestR, xR239Room } = spec.coords;
    const h = spec.hatch;
    const el = [
      `<rect width="${W}" height="${H}" fill="#12161c"/>`,
      `<rect width="${W}" height="${H}" fill="url(#grid-plan)"/>`,
      `<text x="18" y="24" fill="#e8e6e3" font-size="13" font-weight="600" font-family="Inter, sans-serif">PŮDORYSY OBOU PATER — ${spec.name}</text>`,
      `<text x="18" y="40" fill="#8f9aa8" font-size="10" font-family="JetBrains Mono, monospace">Měřítko 1:${spec.scaleDenom} · Čelo 5,20 m bez uší · Stěny ${fmtM(tFront)} m · Vstup POUZE v horním patře (R238 vlevo, R241A+vent. proti, R239 vpravo)</text>`,
    ];
    const drawFloor = (cx, title, isUpper) => {
      const map = (x, y) => [cx + x * s, cyFront - y * s];
      const box = (x0, y0, x1, y1, fill, stroke, dash = '') => {
        const [ax, ay] = map(x0, y1), [bx, by] = map(x1, y0);
        return `<rect x="${ax.toFixed(1)}" y="${ay.toFixed(1)}" width="${(bx - ax).toFixed(1)}" height="${(by - ay).toFixed(1)}" fill="${fill}" stroke="${stroke}" stroke-width="1.2"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
      };
      el.push(`<text x="${cx}" y="68" text-anchor="middle" fill="#d9a441" font-size="11" font-weight="700">${title}</text>`);
      if (isUpper) {
        el.push(`<path d="${ptsToPath(spec.bodyOuterRing, map)} ${ptsToPath(spec.upperRoomPolyCCW, map)} ${ptsToPath(spec.upperVestPolyCCW, map)}" fill="url(#hatch-plan)" fill-rule="evenodd" stroke="#d9a441" stroke-width="1.6"/>`);
        el.push(`<path d="${ptsToPath(spec.upperRoomPolyCCW, map)}" fill="#171c24" stroke="#8a95a5" stroke-width="1.1"/>`);
        el.push(`<path d="${ptsToPath(spec.upperVestPolyCCW, map)}" fill="#171c24" stroke="#8a95a5" stroke-width="1.1"/>`);
      } else {
        el.push(`<path d="${ptsToPath(spec.bodyOuterRing, map)} ${ptsToPath(spec.lowerRoomPolyCCW, map)}" fill="url(#hatch-plan)" fill-rule="evenodd" stroke="#d9a441" stroke-width="1.6"/>`);
        el.push(`<path d="${ptsToPath(spec.lowerRoomPolyCCW, map)}" fill="#171c24" stroke="#8a95a5" stroke-width="1.1"/>`);
      }
      // Floor hatch 65×80 cm + ladder in LEFT (-X) casemate!
      el.push(box(h.x0, h.y0, h.x1, h.y1, isUpper ? '#2a2216' : '#1b2633', '#d9a441', isUpper ? '' : '4,2'));
      const [hx, hy] = map((h.x0 + h.x1) / 2, (h.y0 + h.y1) / 2);
      el.push(`<text x="${hx.toFixed(1)}" y="${(hy + 3).toFixed(1)}" text-anchor="middle" fill="#d9a441" font-size="7.2" font-weight="700">${isUpper ? 'PRŮLEZ ↓' : 'ŽEBŘÍK ↑'}</text>`);
      // Inundation shaft + upper doors R238 (hinged left, inward) & R239 (right side, hinged right, inward) + R241A + vent intake!
      const sx0 = doorX - shaftW / 2, sx1 = doorX + shaftW / 2;
      if (isUpper) {
        el.push(box(sx0, yRearExtOut, sx1, yRearBodyOut, 'url(#hatch-plan)', '#d9a441'));
        el.push(box(sx0 + 0.25, yRearExtOut + 0.25, sx1 - 0.25, yRearBodyOut, '#1d2633', '#8fb8d8'));
        // Outer entrance doorway R238 + left-hinged inward-opening lattice grille arc
        el.push(box(doorX - doorOuterW / 2, yRearBodyOut, doorX + doorOuterW / 2, yRearIn, '#171c24', '#e6a84c'));
        const [gLx, gY] = map(doorX - doorOuterW / 2, yRearIn);
        const [gRx] = map(doorX + doorOuterW / 2, yRearIn);
        const rG = doorOuterW * s;
        el.push(`<line x1="${gLx.toFixed(1)}" y1="${gY.toFixed(1)}" x2="${gLx.toFixed(1)}" y2="${(gY - rG).toFixed(1)}" stroke="#e8e6e3" stroke-width="1.3"/>`);
        el.push(`<path d="M ${gRx.toFixed(1)},${gY.toFixed(1)} A ${rG.toFixed(1)},${rG.toFixed(1)} 0 0,0 ${gLx.toFixed(1)},${(gY - rG).toFixed(1)}" fill="none" stroke="#e8e6e3" stroke-width="0.9" stroke-dasharray="3,2"/>`);
        // Inner armored doorway R239 on RIGHT (+X) side of vestibule + right-hinged (yRearIn jamb) inward-opening arc
        const yDMid = (yRearIn + ySpS) / 2;
        el.push(box(xVestR, yDMid - doorInnerW / 2, xR239Room, yDMid + doorInnerW / 2, '#171c24', '#e6a84c'));
        const [d2X, d2BotY] = map(xR239Room, yDMid - doorInnerW / 2);
        const [, d2TopY] = map(xR239Room, yDMid + doorInnerW / 2);
        const rD2 = doorInnerW * s;
        el.push(`<line x1="${d2X.toFixed(1)}" y1="${d2BotY.toFixed(1)}" x2="${(d2X + rD2).toFixed(1)}" y2="${d2BotY.toFixed(1)}" stroke="#e8e6e3" stroke-width="1.3"/>`);
        el.push(`<path d="M ${d2X.toFixed(1)},${d2TopY.toFixed(1)} A ${rD2.toFixed(1)},${rD2.toFixed(1)} 0 0,1 ${(d2X + rD2).toFixed(1)},${d2BotY.toFixed(1)}" fill="none" stroke="#e8e6e3" stroke-width="0.9" stroke-dasharray="3,2"/>`);
        // Entrance loophole R241A (right half) & ventilator intake grille (left half) opposite entrance on central splinter wall!
        el.push(box(spec.entrEmbr.xVest - 0.14, ySpS, spec.entrEmbr.xRoom + 0.12, ySpN, '#12161c', '#6b9ac4'));
        el.push(box(spec.ventIntake.x - 0.10, ySpS, spec.ventIntake.x + 0.10, ySpN, '#12161c', '#8fb8d8'));
        const [shx, shy] = map(doorX, (yRearBodyOut + yRearExtOut) / 2);
        el.push(`<text x="${shx.toFixed(1)}" y="${(shy + 3).toFixed(1)}" text-anchor="middle" fill="#e6ecf2" font-size="7.2" font-weight="700">ŠACHTA</text>`);
      } else {
        el.push(box(sx0, yRearExtOut, sx1, yRearBodyOut, 'none', '#6b7d91', '4,3'));
        const [tx, ty] = map(doorX, yRearBodyOut - 0.55);
        el.push(`<text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" text-anchor="middle" fill="#7c8fa3" font-size="7.5">bez vchodu (plný týl)</text>`);
      }
      // 2 firing cones per floor!
      for (const em of spec.embrasures.filter(e => e.level === (isUpper ? 'upper' : 'lower'))) {
        const [ox, oy] = map(em.outXY[0], em.outXY[1]);
        const [ix, iy] = map(em.inXY[0], em.inXY[1]);
        el.push(`<line x1="${ix.toFixed(1)}" y1="${iy.toFixed(1)}" x2="${ox.toFixed(1)}" y2="${oy.toFixed(1)}" stroke="#6b9ac4" stroke-width="4.5"/>`);
        const ang = Math.atan2(em.fireDir[1], em.fireDir[0]);
        const cL = 1.45 * s, a1 = ang - Math.PI / 6, a2 = ang + Math.PI / 6;
        el.push(`<path d="M ${ox.toFixed(1)},${oy.toFixed(1)} L ${(ox + cL * Math.cos(a1)).toFixed(1)},${(oy - cL * Math.sin(a1)).toFixed(1)} A ${cL.toFixed(1)},${cL.toFixed(1)} 0 0,0 ${(ox + cL * Math.cos(a2)).toFixed(1)},${(oy - cL * Math.sin(a2)).toFixed(1)} Z" fill="rgba(107,154,196,0.11)" stroke="#6b9ac4" stroke-width="0.9" stroke-dasharray="4,3"/>`);
      }
    };
    drawFloor(215, 'DOLNÍ PATRO (2× střílna K · -80 cm)', false);
    drawFloor(605, 'HORNÍ PATRO (2× střílna K · +130 cm · vstup šachtou)', true);
    el.push(`<text x="${W / 2}" y="${H - 14}" text-anchor="middle" fill="#8f9aa8" font-size="9.5" font-family="Inter, sans-serif">LI/27/A-140Z (řeka Morava, žel. most) · Celkem 4× střílna K (140°) · Průlez vlevo · Šířka ${fmtDual(wBody, spec)} · Hloubka ${fmtDual(dTotal, spec)}</text>`);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Půdorys ${spec.name}">${svgDefs('plan')}${el.join('\n')}</svg>`;
  }
  if (spec.atypType === 'C-180') {
    // Authentic D-plan matching docs/zdroje/c180-tk-vz724/c180-tk-03.png & c180-tk-04.png!
    const W = 760, H = 480, s = 82, cx = W / 2 - 12, cyFront = 112;
    const map = (x, y) => [cx + x * s, cyFront - y * s];
    const { wBody, wInt, dTotal, tFront, doorOuterW } = spec.dimsM;
    const { rOut, rIn, rWell, yCenter, yRearIn, yRearBodyOut } = spec.coords;
    const { rearUCCW } = spec.c180Arcs;
    const [oCx, oCy] = map(0, yCenter);
    const el = [
      `<rect width="${W}" height="${H}" fill="#12161c"/>`,
      `<rect width="${W}" height="${H}" fill="url(#grid-plan)"/>`,
      `<text x="18" y="24" fill="#e8e6e3" font-size="13" font-weight="600" font-family="Inter, sans-serif">PŮDORYS — ${spec.name}</text>`,
      `<text x="18" y="40" fill="#8f9aa8" font-size="10" font-family="JetBrains Mono, monospace">Měřítko 1:${spec.scaleDenom} · D-tvar 3,50 × 3,00 m · stěny 0,40 m · plynulá 180° půlkruhová štěrbinová střílna · TK vz. 7/24</text>`,
      `<text x="${cx}" y="62" text-anchor="middle" fill="#d97762" font-size="10.5" font-weight="600">▲ 180° PANORAMATICKÁ PŮLKRUHOVÁ ŠTĚRBINOVÁ STŘÍLNA ▲</text>`,
    ];
    // 180° panoramic firing arc (dashed blue, matching c180-tk-04.png!)
    const rCone = (rOut + 0.62) * s;
    el.push(`<path d="M ${(oCx - rCone).toFixed(1)},${oCy.toFixed(1)} A ${rCone.toFixed(1)},${rCone.toFixed(1)} 0 0,1 ${(oCx + rCone).toFixed(1)},${oCy.toFixed(1)}" fill="rgba(107,154,196,0.08)" stroke="#6b9ac4" stroke-width="1.1" stroke-dasharray="5,3"/>`);
    el.push(`<line x1="${(oCx - rCone - 12).toFixed(1)}" y1="${oCy.toFixed(1)}" x2="${(oCx + rCone + 12).toFixed(1)}" y2="${oCy.toFixed(1)}" stroke="#6b9ac4" stroke-width="0.9" stroke-dasharray="4,3"/>`);

    // Full D-outline parapet wall (lighter fill under slit) + solid hatched rear U-wall supporting the cantilevered roof!
    el.push(`<path d="${ptsToPath(spec.bodyOuterRing, map)} ${ptsToPath(spec.roomPolyCCW, map)}" fill="#26313e" fill-rule="evenodd" stroke="#d9a441" stroke-width="1.8"/>`);
    el.push(`<path d="${ptsToPath(rearUCCW, map)}" fill="url(#hatch-plan)" stroke="#d9a441" stroke-width="1.8"/>`);
    el.push(`<path d="${ptsToPath(spec.roomPolyCCW, map)}" fill="#171c24" stroke="#8a95a5" stroke-width="1.1"/>`);

    // Semicircular shooting table (rWell=0.55..rIn=1.35 m) with 18 radial segmental planks (c180-tk-03.png!)
    const rT0 = rWell * s, rT1 = rIn * s;
    el.push(`<path d="M ${(oCx + rT1).toFixed(1)},${oCy.toFixed(1)} A ${rT1.toFixed(1)},${rT1.toFixed(1)} 0 0,0 ${(oCx - rT1).toFixed(1)},${oCy.toFixed(1)} L ${(oCx - rT0).toFixed(1)},${oCy.toFixed(1)} A ${rT0.toFixed(1)},${rT0.toFixed(1)} 0 0,1 ${(oCx + rT0).toFixed(1)},${oCy.toFixed(1)} Z" fill="rgba(201,150,76,0.22)" stroke="#c9964c" stroke-width="1.2"/>`);
    for (let b = 1; b < 18; b++) {
      const a = (Math.PI * b) / 18;
      const x0 = oCx + rT0 * Math.cos(a), y0 = oCy - rT0 * Math.sin(a);
      const x1 = oCx + rT1 * Math.cos(a), y1 = oCy - rT1 * Math.sin(a);
      el.push(`<line x1="${x0.toFixed(1)}" y1="${y0.toFixed(1)}" x2="${x1.toFixed(1)}" y2="${y1.toFixed(1)}" stroke="#c9964c" stroke-width="0.65" stroke-opacity="0.7"/>`);
    }
    el.push(`<text x="${oCx.toFixed(1)}" y="${(oCy - (rT0 + rT1) / 2 + 3).toFixed(1)}" text-anchor="middle" fill="#e6c387" font-size="8.2" font-family="JetBrains Mono, monospace">střelecká rampa 800 mm (segmentová prkna)</text>`);

    // Straight centered rear entrance doorway (0.70 m, no rear shield!)
    const [dLx, dTopY] = map(-doorOuterW / 2, yRearIn);
    const [dRx, dBotY] = map(+doorOuterW / 2, yRearBodyOut);
    el.push(`<rect x="${dLx.toFixed(1)}" y="${dTopY.toFixed(1)}" width="${(dRx - dLx).toFixed(1)}" height="${(dBotY - dTopY).toFixed(1)}" fill="#171c24" stroke="#e6a84c" stroke-width="1.3"/>`);
    el.push(`<text x="${cx}" y="${(dBotY + 12).toFixed(1)}" text-anchor="middle" fill="#e6a84c" font-size="8.2" font-family="JetBrains Mono, monospace">VCHOD 0,70 m</text>`);

    const [bL, yTop] = map(-wBody / 2, 0);
    const [bR, yBot] = map(+wBody / 2, yRearBodyOut);
    el.push(dimLineH(bL, bR, yBot + 32, `šířka ${fmtDual(wBody, spec)} (interiér ${fmtM(wInt)} m)`, yBot));
    el.push(dimLineV(bR + 34, yTop, yBot, `hloubka ${fmtDual(dTotal, spec)}`, bR, '#d9a441'));
    el.push(`<text x="18" y="${H - 14}" fill="#8f9aa8" font-size="9.5" font-family="Inter, sans-serif">5/1201 Oslnovice · Brno/5/1214 Bítov (Vranov) · Stěny ${fmtM(tFront)} m · Bez dalších otvorů a bez periskopů [V. Pažourek 2007]</text>`);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Půdorys ${spec.name}">${svgDefs('plan')}${el.join('\n')}</svg>`;
  }
  if (spec.atypType === 'Brno-1-31') {
    const W = 760, H = 490, s = 72, cx = W / 2 - 20, cyFront = 115;
    const map = (x, y) => [cx + x * s, cyFront - y * s];
    const { wBody, wInt, dTotal, dBody, tFront, tSide, tRear } = spec.dimsM;
    const { yFrontOut, yRearBodyOut, yRearExtOut } = spec.coords;
    const sh = spec.shaft;
    const gt = spec.gutter;
    const el = [];
    el.push(`<rect width="${W}" height="${H}" fill="#12161c"/>`, `<rect width="${W}" height="${H}" fill="url(#grid-plan)"/>`);
    el.push(`<text x="18" y="24" fill="#e8e6e3" font-size="13" font-weight="600" font-family="Inter, sans-serif">PŮDORYS — ${spec.name}</text>`);
    el.push(`<text x="18" y="40" fill="#8f9aa8" font-size="10" font-family="JetBrains Mono, monospace">Měřítko 1:${spec.scaleDenom} · 1 m = ${spec.mmPerM.toFixed(2)} mm · jednoduchá betonová střílna · svislá vstupní šachta s žebříkem</text>`);
    el.push(`<text x="${cx}" y="62" text-anchor="middle" fill="#d97762" font-size="10.5" font-weight="600">▲ SMĚR PALBY (PŘÍMÝ) ▲</text>`);

    // Body + interior
    el.push(`<path d="${ptsToPath(spec.bodyOuterRing, map)} ${ptsToPath(spec.roomPolyCCW, map)}" fill="url(#hatch-plan)" fill-rule="evenodd" stroke="#d9a441" stroke-width="1.8"/>`);
    el.push(`<path d="${ptsToPath(spec.roomPolyCCW, map)}" fill="#171c24" fill-opacity="0.78" stroke="#8a95a5" stroke-width="1.1"/>`);

    // Vertical entrance shaft (3 own walls: left, rear, right; front wall is the bunker rear wall at sh.y1)
    const shOut = [[sh.x0, sh.y0], [sh.x1, sh.y0], [sh.x1, sh.y1], [sh.x0, sh.y1]];
    const shIn = [[sh.x0 + sh.wallT, sh.y0 + sh.wallT], [sh.x1 - sh.wallT, sh.y0 + sh.wallT], [sh.x1 - sh.wallT, sh.y1], [sh.x0 + sh.wallT, sh.y1]];
    el.push(`<path d="${ptsToPath(shOut, map)} ${ptsToPath(shIn, map)}" fill="url(#hatch-plan)" fill-rule="evenodd" stroke="#d9a441" stroke-width="1.6"/>`);
    el.push(`<path d="${ptsToPath(shIn, map)}" fill="#141820" fill-opacity="0.85" stroke="#8a95a5" stroke-width="1.0"/>`);
    // Ladder rungs on rear wall of shaft
    const [ladL, ladY] = map(sh.x0 + sh.wallT + 0.14, sh.y0 + sh.wallT + 0.08);
    const [ladR] = map(sh.x1 - sh.wallT - 0.14, sh.y0 + sh.wallT + 0.08);
    el.push(`<line x1="${ladL.toFixed(1)}" y1="${ladY.toFixed(1)}" x2="${ladR.toFixed(1)}" y2="${ladY.toFixed(1)}" stroke="#c9964c" stroke-width="2.2"/>`);
    const [shCx, shCy] = map((sh.x0 + sh.x1) / 2, (sh.y0 + sh.y1) / 2);
    el.push(`<text x="${shCx.toFixed(1)}" y="${(shCy + 3).toFixed(1)}" text-anchor="middle" fill="#c7d0da" font-size="8.5" font-family="Inter, sans-serif">šachta</text>`);

    // Doorway between shaft and combat room (hinges on left = x0+wallT, opening INTO room at 52 deg)
    const doorX0 = sh.x0 + sh.wallT + 0.02, doorW = spec.dimsM.doorOuterW;
    const [dL, dYOut] = map(doorX0, sh.y1);
    const [dR, dYIn] = map(doorX0 + doorW, spec.coords.yRearIn);
    el.push(`<rect x="${dL.toFixed(1)}" y="${dYIn.toFixed(1)}" width="${(dR - dL).toFixed(1)}" height="${(dYOut - dYIn).toFixed(1)}" fill="#171c24" stroke="#6b9ac4" stroke-width="0.9"/>`);
    const [hX, hY] = map(doorX0, spec.coords.yRearIn);
    const doorAng = 52 * Math.PI / 180;
    const leafLen = doorW * s;
    const leafEndX = hX + leafLen * Math.cos(doorAng);
    const leafEndY = hY - leafLen * Math.sin(doorAng);
    el.push(`<line x1="${hX.toFixed(1)}" y1="${hY.toFixed(1)}" x2="${leafEndX.toFixed(1)}" y2="${leafEndY.toFixed(1)}" stroke="#c9964c" stroke-width="2.0"/>`);
    el.push(`<path d="M ${(hX + leafLen).toFixed(1)},${hY.toFixed(1)} A ${leafLen.toFixed(1)},${leafLen.toFixed(1)} 0 0,0 ${leafEndX.toFixed(1)},${leafEndY.toFixed(1)}" fill="none" stroke="#c9964c" stroke-width="0.8" stroke-dasharray="3,2"/>`);

    // Recessed floor gutter (žlábek) across room behind door
    const [gL, gTop] = map(gt.x0, gt.y1);
    const [gR, gBot] = map(gt.x1, gt.y0);
    el.push(`<rect x="${gL.toFixed(1)}" y="${gTop.toFixed(1)}" width="${(gR - gL).toFixed(1)}" height="${(gBot - gTop).toFixed(1)}" fill="rgba(107,154,196,0.22)" stroke="#6b9ac4" stroke-width="1.0" stroke-dasharray="3,2"/>`);
    el.push(`<text x="${((gL + gR) / 2).toFixed(1)}" y="${((gTop + gBot) / 2 + 3).toFixed(1)}" text-anchor="middle" fill="#6b9ac4" font-size="8" font-family="Inter, sans-serif">žlábek</text>`);

    // Simple concrete embrasure
    for (const em of spec.embrasures) {
      const [ox, oy] = map(em.outXY[0], em.outXY[1]);
      const [ix, iy] = map(em.inXY[0], em.inXY[1]);
      el.push(`<line x1="${ix.toFixed(1)}" y1="${iy.toFixed(1)}" x2="${ox.toFixed(1)}" y2="${oy.toFixed(1)}" stroke="#d9a441" stroke-width="6"/>`);
      const ang = Math.atan2(em.fireDir[1], em.fireDir[0]);
      const coneL = 1.1 * s;
      const a1 = ang - Math.PI / 6, a2 = ang + Math.PI / 6;
      const x1 = ox + coneL * Math.cos(a1), y1 = oy - coneL * Math.sin(a1);
      const x2 = ox + coneL * Math.cos(a2), y2 = oy - coneL * Math.sin(a2);
      el.push(`<path d="M ${ox.toFixed(1)},${oy.toFixed(1)} L ${x1.toFixed(1)},${y1.toFixed(1)} A ${coneL.toFixed(1)},${coneL.toFixed(1)} 0 0,0 ${x2.toFixed(1)},${y2.toFixed(1)} Z" fill="rgba(107,154,196,0.09)" stroke="#6b9ac4" stroke-width="0.9" stroke-dasharray="4,3"/>`);
    }

    const [bL, yTop] = map(-wBody / 2, yFrontOut);
    const [bR, yBotB] = map(+wBody / 2, yRearBodyOut);
    const [, yBotE] = map(0, yRearExtOut);
    el.push(dimLineH(bL, bR, yBotE + 26, `šířka ${fmtDual(wBody, spec)} (interiér ${fmtM(wInt)} m)`, yBotE));
    el.push(dimLineV(bR + 34, yTop, yBotB, `tělo ${fmtM(dBody)} m`, bR, '#8a95a5'));
    el.push(dimLineV(bR + 68, yTop, yBotE, `celkem ${fmtDual(dTotal, spec)}`, bR, '#d9a441'));
    el.push(`<text x="18" y="${H - 14}" fill="#8f9aa8" font-size="9.5" font-family="Inter, sans-serif">Brno/1/31 · Čelo ${fmtM(tFront)} · Bok ${fmtM(tSide)} · Týl ${fmtM(tRear)} m · Vstupní šachta s kramlemi · Dveře dovnitř</text>`);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Půdorys ${spec.name}">${svgDefs('plan')}${el.join('\n')}</svg>`;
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
  if (EXTRA_ATYP_TYPES.includes(spec.atypType)) return renderLO37AtypExtraSection1SVG(spec);
  if (spec.atypType === 'H-40-A120' || spec.atypType === 'H-40-A120-PAO') {
    return renderH40Section1SVG(spec);
  }
  if (spec.atypType === 'A-160X') {
    const W = 760, H = 430, s = 48, cx = W / 2 - 14, yGround = 360;
    const map = (x, z) => [cx + x * s, yGround - z * s];
    const { wEars, wInt, zLowerFloor, zLowerCeil, zUpperFloor, hKorpus, hTotal, zEmbrUpper } = spec.dimsM;
    const halfE = wEars / 2, halfI = wInt / 2;
    const el = [
      `<rect width="${W}" height="${H}" fill="#12161c"/>`,
      `<rect width="${W}" height="${H}" fill="url(#grid-sec1)"/>`,
      `<text x="18" y="24" fill="#e8e6e3" font-size="13" font-weight="600" font-family="Inter, sans-serif">ČÁSTEČNÝ ŘEZ A–A' — ${spec.name}</text>`,
      `<text x="18" y="40" fill="#8f9aa8" font-size="10" font-family="JetBrains Mono, monospace">Dolní patro 1,90 m (vlevo vstup + šachta) · Mezipatrová deska 0,19 m · Horní patro 2,00 m · Strop 0,40 m + sání</text>`,
      `<line x1="20" y1="${yGround}" x2="${W - 20}" y2="${yGround}" stroke="#4e5968" stroke-width="1" stroke-dasharray="6,3"/>`,
    ];
    const [bL, yTop] = map(-halfE, hTotal), [bR] = map(+halfE, 0);
    el.push(`<rect x="${bL.toFixed(1)}" y="${yTop.toFixed(1)}" width="${(bR - bL).toFixed(1)}" height="${(yGround - yTop).toFixed(1)}" fill="url(#hatch-sec1)" stroke="#d9a441" stroke-width="1.8"/>`);
    const [iL, yU1] = map(-halfI, hKorpus), [iR, yU0] = map(+halfI, zUpperFloor);
    const [, yL1] = map(0, zLowerCeil), [, yL0] = map(0, zLowerFloor);
    el.push(`<rect x="${iL.toFixed(1)}" y="${yU1.toFixed(1)}" width="${(iR - iL).toFixed(1)}" height="${(yU0 - yU1).toFixed(1)}" fill="#141920" stroke="#8a95a5" stroke-width="1.1"/>`);
    const [lowR] = map(spec.hatch.x1, 0);
    el.push(`<rect x="${iL.toFixed(1)}" y="${yL1.toFixed(1)}" width="${(lowR - iL).toFixed(1)}" height="${(yL0 - yL1).toFixed(1)}" fill="#141920" stroke="#8a95a5" stroke-width="1.1"/>`);
    const [hL] = map(spec.hatch.x0, 0), [hR] = map(spec.hatch.x1, 0);
    el.push(`<rect x="${hL.toFixed(1)}" y="${yU0.toFixed(1)}" width="${(hR - hL).toFixed(1)}" height="${(yL1 - yU0).toFixed(1)}" fill="#141920" stroke="#d9a441" stroke-width="1.2"/>`);
    for (let r = 0; r < 6; r++) {
      const [, ry] = map(0, zLowerFloor + 0.26 + r * 0.30);
      el.push(`<line x1="${(hR - 22).toFixed(1)}" y1="${ry.toFixed(1)}" x2="${(hR - 4).toFixed(1)}" y2="${ry.toFixed(1)}" stroke="#d9a441" stroke-width="1.5"/>`);
    }
    // Hlava komínku sání vzduchu nad stropnicí (+0,25 m)
    const [chL] = map(-0.60, 0), [chR] = map(+0.93, 0), [, yChTop] = map(0, hTotal + 0.25);
    el.push(`<rect x="${chL.toFixed(1)}" y="${yChTop.toFixed(1)}" width="${(chR - chL).toFixed(1)}" height="${(yTop - yChTop).toFixed(1)}" fill="url(#hatch-sec1)" stroke="#d9a441" stroke-width="1.3"/>`);
    const [, ye] = map(0, zEmbrUpper);
    el.push(`<line x1="${(bL - 26).toFixed(1)}" y1="${ye.toFixed(1)}" x2="${(iL + 10).toFixed(1)}" y2="${ye.toFixed(1)}" stroke="#6b9ac4" stroke-width="1.3" stroke-dasharray="5,3"/>`);
    el.push(`<line x1="${(iR - 10).toFixed(1)}" y1="${ye.toFixed(1)}" x2="${(bR + 26).toFixed(1)}" y2="${ye.toFixed(1)}" stroke="#6b9ac4" stroke-width="1.3" stroke-dasharray="5,3"/>`);
    el.push(dimLineV(bR + 48, yL1, yL0, `dolní 1,90`, bR, '#6b9ac4'));
    el.push(dimLineV(bR + 48, yU1, yU0, `horní 2,00`, bR, '#6b9ac4'));
    el.push(dimLineV(bR + 86, yTop, yGround, fmtDual(hTotal, spec), bR, '#d9a441'));
    el.push(dimLineH(bL, bR, yGround + 30, `šířka ${fmtDual(wEars, spec)}`, yGround));
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Částečný řez A-A' ${spec.name}">${svgDefs('sec1')}${el.join('\n')}</svg>`;
  }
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
    // Authentic ŘEZ A-A' matching docs/plany/li-27-a140z/plan-ropiky.jpg (4× embrasures, 25 cm slab, floor hatch + ladder!)
    const W = 760, H = 430, s = 48, cx = W / 2 - 14, yGround = 360;
    const map = (x, z) => [cx + x * s, yGround - z * s];
    const { wBody, wInt, hBase, zLowerFloor, zLowerCeil, zUpperFloor, hKorpus, hTotal, zEmbrLower, zEmbrUpper, hRoof } = spec.dimsM;
    const halfB = wBody / 2, halfI = wInt / 2;
    const el = [
      `<rect width="${W}" height="${H}" fill="#12161c"/>`,
      `<rect width="${W}" height="${H}" fill="url(#grid-sec1)"/>`,
      `<text x="18" y="24" fill="#e8e6e3" font-size="13" font-weight="600" font-family="Inter, sans-serif">PODÉLNÝ ŘEZ A–A' — ${spec.name}</text>`,
      `<text x="18" y="40" fill="#8f9aa8" font-size="10" font-family="JetBrains Mono, monospace">Dolní bojové patro 1,85 m (-80 cm) · Mezipatrová deska 0,25 m s průlezem 65×80 cm · Horní patro 2,00 m (+130 cm) · Strop ${fmtM(hRoof)} m</text>`,
      `<line x1="20" y1="${yGround}" x2="${W - 20}" y2="${yGround}" stroke="#4e5968" stroke-width="1" stroke-dasharray="6,3"/>`,
    ];
    const [bL, yTop] = map(-halfB, hTotal), [bR] = map(+halfB, 0);
    el.push(`<rect x="${bL.toFixed(1)}" y="${yTop.toFixed(1)}" width="${(bR - bL).toFixed(1)}" height="${(yGround - yTop).toFixed(1)}" fill="url(#hatch-sec1)" stroke="#d9a441" stroke-width="1.8"/>`);
    // Lower & Upper combat chambers
    const [iL, yU1] = map(-halfI, hKorpus), [iR, yU0] = map(+halfI, zUpperFloor);
    const [, yL1] = map(0, zLowerCeil), [, yL0] = map(0, zLowerFloor);
    el.push(`<rect x="${iL.toFixed(1)}" y="${yU1.toFixed(1)}" width="${(iR - iL).toFixed(1)}" height="${(yU0 - yU1).toFixed(1)}" fill="#141920" stroke="#8a95a5" stroke-width="1.1"/>`);
    el.push(`<rect x="${iL.toFixed(1)}" y="${yL1.toFixed(1)}" width="${(iR - iL).toFixed(1)}" height="${(yL0 - yL1).toFixed(1)}" fill="#141920" stroke="#8a95a5" stroke-width="1.1"/>`);
    // Central splinter wall
    const [cL] = map(-0.35, 0), [cR] = map(+0.35, 0);
    el.push(`<rect x="${cL.toFixed(1)}" y="${yU1.toFixed(1)}" width="${(cR - cL).toFixed(1)}" height="${(yL0 - yU1).toFixed(1)}" fill="url(#hatch-sec1)" stroke="#c5d0dc" stroke-width="1.2"/>`);
    // Floor hatch cutout + steel ladder in LEFT (-X) casemate!
    const [hL] = map(spec.hatch.x0, 0), [hR] = map(spec.hatch.x1, 0);
    el.push(`<rect x="${hL.toFixed(1)}" y="${yU0.toFixed(1)}" width="${(hR - hL).toFixed(1)}" height="${(yL1 - yU0).toFixed(1)}" fill="#141920" stroke="#d9a441" stroke-width="1.2"/>`);
    for (let r = 0; r < 6; r++) {
      const [, ry] = map(0, zLowerFloor + 0.28 + r * 0.32);
      el.push(`<line x1="${(hL + 4).toFixed(1)}" y1="${ry.toFixed(1)}" x2="${(hR - 4).toFixed(1)}" y2="${ry.toFixed(1)}" stroke="#d9a441" stroke-width="1.5"/>`);
    }
    // 4× embrasure axes (-80 and +130!)
    for (const [zE, lbl] of [[zEmbrLower, '-80'], [zEmbrUpper, '+130']]) {
      const [, ye] = map(0, zE);
      el.push(`<line x1="${(bL - 36).toFixed(1)}" y1="${ye.toFixed(1)}" x2="${(iL + 10).toFixed(1)}" y2="${ye.toFixed(1)}" stroke="#6b9ac4" stroke-width="1.3" stroke-dasharray="5,3"/>`);
      el.push(`<line x1="${(iR - 10).toFixed(1)}" y1="${ye.toFixed(1)}" x2="${(bR + 36).toFixed(1)}" y2="${ye.toFixed(1)}" stroke="#6b9ac4" stroke-width="1.3" stroke-dasharray="5,3"/>`);
      el.push(`<text x="${(bL - 40).toFixed(1)}" y="${(ye + 3).toFixed(1)}" text-anchor="end" fill="#6b9ac4" font-size="8.5">${lbl}</text>`);
    }
    el.push(dimLineV(bR + 48, yL0, yGround, `základ ${fmtM(hBase)}`, bR, '#9aa5b4'));
    el.push(dimLineV(bR + 48, yL1, yL0, `dolní 1,85`, bR, '#6b9ac4'));
    el.push(dimLineV(bR + 48, yU1, yU0, `horní 2,00`, bR, '#6b9ac4'));
    el.push(dimLineV(bR + 86, yTop, yGround, fmtDual(hTotal, spec), bR, '#d9a441'));
    el.push(dimLineH(bL, bR, yGround + 30, `šířka ${fmtDual(wBody, spec)} (bez uší)`, yGround));
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Řez A-A' ${spec.name}">${svgDefs('sec1')}${el.join('\n')}</svg>`;
  }

  if (spec.atypType === 'C-180') {
    // Longitudinal front section / elevation I-I' showing the full uninterrupted 180° panoramic slit!
    const W = 760, H = 400, s = 74, cx = W / 2 - 16, yGround = 318;
    const map = (x, z) => [cx + x * s, yGround - z * s];
    const { wBody, wInt, hFloor, hKorpus, hTotal, rRoof, zTableBot, zTableConc, zTableTop, zSill, zSillOut, zFireAxis, zSlitTopIn, zSlitTopOut, zCeil } = spec.dimsM;
    const { rWell } = spec.coords;
    const el = [
      `<rect width="${W}" height="${H}" fill="#12161c"/>`,
      `<rect width="${W}" height="${H}" fill="url(#grid-sec1)"/>`,
      `<text x="18" y="24" fill="#e8e6e3" font-size="13" font-weight="600" font-family="Inter, sans-serif">PODÉLNÝ ŘEZ I–I' — ${spec.name}</text>`,
      `<text x="18" y="40" fill="#8f9aa8" font-size="10" font-family="JetBrains Mono, monospace">Plynulá 180° štěrbinová střílna (310 mm uvnitř / 290 mm okap) · Vykonzolované nadpraží a střecha · Střelecká rampa 800 mm</text>`,
      `<line x1="20" y1="${yGround}" x2="${W - 20}" y2="${yGround}" stroke="#4e5968" stroke-width="1" stroke-dasharray="6,3"/>`,
    ];
    const [bL, yTop] = map(-wBody / 2, hTotal), [bR, yBot] = map(+wBody / 2, 0), [, yFil] = map(0, hTotal - rRoof);
    const [iL, yCe] = map(-wInt / 2, zCeil), [iR, yFl] = map(+wInt / 2, hFloor);
    const [, ySil] = map(0, zSill), [, ySilO] = map(0, zSillOut), [, ySlT] = map(0, zSlitTopIn), [, ySlTO] = map(0, zSlitTopOut);
    const [, yTB] = map(0, zTableBot), [, yTC] = map(0, zTableConc), [, yTT] = map(0, zTableTop), [, yFA] = map(0, zFireAxis);
    const [wL] = map(-rWell, 0), [wR] = map(+rWell, 0);
    const rPx = rRoof * s;
    el.push(`<path d="M ${bL.toFixed(1)},${yBot.toFixed(1)} L ${bL.toFixed(1)},${yFil.toFixed(1)} A ${rPx.toFixed(1)},${rPx.toFixed(1)} 0 0,1 ${(bL + rPx).toFixed(1)},${yTop.toFixed(1)} L ${(bR - rPx).toFixed(1)},${yTop.toFixed(1)} A ${rPx.toFixed(1)},${rPx.toFixed(1)} 0 0,1 ${bR.toFixed(1)},${yFil.toFixed(1)} L ${bR.toFixed(1)},${yBot.toFixed(1)} Z" fill="url(#hatch-sec1)" stroke="#d9a441" stroke-width="1.8"/>`);
    el.push(`<rect x="${iL.toFixed(1)}" y="${yCe.toFixed(1)}" width="${(iR - iL).toFixed(1)}" height="${(yFl - yCe).toFixed(1)}" fill="#141920" stroke="#8a95a5" stroke-width="1.1"/>`);
    // Full-width panoramic horizontal slit cut through both left and right walls!
    el.push(`<rect x="${(bL - 1).toFixed(1)}" y="${ySlTO.toFixed(1)}" width="${(bR - bL + 2).toFixed(1)}" height="${(ySilO - ySlTO).toFixed(1)}" fill="#12161c" stroke="#6b9ac4" stroke-width="1.3"/>`);
    el.push(`<line x1="${bL.toFixed(1)}" y1="${ySlT.toFixed(1)}" x2="${bR.toFixed(1)}" y2="${ySlT.toFixed(1)}" stroke="#8a95a5" stroke-width="0.9" stroke-dasharray="4,2"/>`);
    el.push(`<line x1="${bL.toFixed(1)}" y1="${ySil.toFixed(1)}" x2="${bR.toFixed(1)}" y2="${ySil.toFixed(1)}" stroke="#8a95a5" stroke-width="0.9" stroke-dasharray="4,2"/>`);
    // Cantilevered shooting table (left & right wings around open shooter well)
    el.push(`<rect x="${iL.toFixed(1)}" y="${yTC.toFixed(1)}" width="${(wL - iL).toFixed(1)}" height="${(yTB - yTC).toFixed(1)}" fill="url(#hatch-sec1)" stroke="#c5d0dc" stroke-width="1.1"/>`);
    el.push(`<rect x="${wR.toFixed(1)}" y="${yTC.toFixed(1)}" width="${(iR - wR).toFixed(1)}" height="${(yTB - yTC).toFixed(1)}" fill="url(#hatch-sec1)" stroke="#c5d0dc" stroke-width="1.1"/>`);
    el.push(`<rect x="${iL.toFixed(1)}" y="${yTT.toFixed(1)}" width="${(wL - iL).toFixed(1)}" height="${(yTC - yTT).toFixed(1)}" fill="#c9964c"/>`);
    el.push(`<rect x="${wR.toFixed(1)}" y="${yTT.toFixed(1)}" width="${(iR - wR).toFixed(1)}" height="${(yTC - yTT).toFixed(1)}" fill="#c9964c"/>`);
    el.push(`<line x1="${(bL - 22).toFixed(1)}" y1="${yFA.toFixed(1)}" x2="${(bR + 22).toFixed(1)}" y2="${yFA.toFixed(1)}" stroke="#d97762" stroke-width="1.1" stroke-dasharray="5,3"/>`);
    el.push(dimLineV(bR + 24, ySil, yTT, '0,34', bR, '#6b9ac4'));
    el.push(dimLineV(bR + 24, ySlT, ySil, '0,31', bR, '#6b9ac4'));
    el.push(dimLineV(bR + 62, yTop, yBot, fmtDual(hTotal, spec), bR, '#d9a441'));
    el.push(dimLineH(bL, bR, yGround + 30, `šířka ${fmtDual(wBody, spec)} (střílna 180° bez sloupků)`, yGround));
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Řez I-I' ${spec.name}">${svgDefs('sec1')}${el.join('\n')}</svg>`;
  }

  if (spec.atypType === 'Brno-1-31') {
    const W = 760, H = 390, s = 64, cx = W / 2 - 15, yGround = 304;
    const map = (x, z) => [cx + x * s, yGround - z * s];
    const { wBody, wInt, hFloor, hKorpus, hTotalFront, rRoof } = spec.dimsM;
    const el = [];
    el.push(`<rect width="${W}" height="${H}" fill="#12161c"/>`, `<rect width="${W}" height="${H}" fill="url(#grid-sec1)"/>`);
    el.push(`<text x="18" y="24" fill="#e8e6e3" font-size="13" font-weight="600" font-family="Inter, sans-serif">PŘÍČNÝ ŘEZ I–I' — ${spec.name}</text>`);
    el.push(`<line x1="20" y1="${yGround}" x2="${W - 20}" y2="${yGround}" stroke="#4e5968" stroke-width="1" stroke-dasharray="6,3"/>`);
    const [bL, yTop] = map(-wBody / 2, hTotalFront), [bR, yBot] = map(+wBody / 2, 0), [, yFil] = map(0, hTotalFront - rRoof);
    const rPx = rRoof * s;
    el.push(`<path d="M ${bL.toFixed(1)},${yBot.toFixed(1)} L ${bL.toFixed(1)},${yFil.toFixed(1)} A ${rPx.toFixed(1)},${rPx.toFixed(1)} 0 0,1 ${(bL + rPx).toFixed(1)},${yTop.toFixed(1)} L ${(bR - rPx).toFixed(1)},${yTop.toFixed(1)} A ${rPx.toFixed(1)},${rPx.toFixed(1)} 0 0,1 ${bR.toFixed(1)},${yFil.toFixed(1)} L ${bR.toFixed(1)},${yBot.toFixed(1)} Z" fill="url(#hatch-sec1)" stroke="#d9a441" stroke-width="1.8"/>`);
    const [iL, yCeil] = map(-wInt / 2, hKorpus), [iR, yFl] = map(+wInt / 2, hFloor);
    el.push(`<rect x="${iL.toFixed(1)}" y="${yCeil.toFixed(1)}" width="${(iR - iL).toFixed(1)}" height="${(yFl - yCeil).toFixed(1)}" fill="#141920" stroke="#8a95a5" stroke-width="1.1"/>`);
    const gt = spec.gutter;
    const [gL, gTop] = map(gt.x0, hFloor), [gR, gBot] = map(gt.x1, hFloor - gt.depth);
    el.push(`<rect x="${gL.toFixed(1)}" y="${gTop.toFixed(1)}" width="${(gR - gL).toFixed(1)}" height="${(gBot - gTop).toFixed(1)}" fill="#141920" stroke="#6b9ac4" stroke-width="1.0"/>`);
    el.push(dimLineV(bR + 40, yTop, yBot, `čelo ${fmtDual(hTotalFront, spec)}`, bR, '#d9a441'));
    el.push(dimLineH(bL, bR, yGround + 30, `šířka ${fmtDual(wBody, spec)} (r=${fmtM(rRoof)} m)`, yGround));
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
  if (EXTRA_ATYP_TYPES.includes(spec.atypType)) return renderLO37AtypExtraSection2SVG(spec);
  if (spec.atypType === 'H-40-A120' || spec.atypType === 'H-40-A120-PAO') {
    return renderH40Section2SVG(spec);
  }
  if (spec.atypType === 'A-160X') {
    const W = 760, H = 420, s = 54, xFront = 230, yGround = 352;
    const map = (yM, z) => [xFront + (-yM) * s, yGround - z * s];
    const { dTotal, zLowerFloor, zLowerCeil, zUpperFloor, hKorpus, hTotal } = spec.dimsM;
    const { yFrontIn, yRearIn, yRearOut } = spec.coords;
    const el = [
      `<rect width="${W}" height="${H}" fill="#12161c"/>`,
      `<rect width="${W}" height="${H}" fill="url(#grid-sec2)"/>`,
      `<text x="18" y="24" fill="#e8e6e3" font-size="13" font-weight="600" font-family="Inter, sans-serif">PŘÍČNÝ ŘEZ B–B' — ${spec.name}</text>`,
      `<text x="18" y="40" fill="#8f9aa8" font-size="10" font-family="JetBrains Mono, monospace">Hloubka 3,20 m · Strop 0,40 m s nasáváním vzduchu · Mezipatrová deska 0,19 m · Šachta + komora "K"</text>`,
      `<line x1="20" y1="${yGround}" x2="${W - 20}" y2="${yGround}" stroke="#4e5968" stroke-width="1" stroke-dasharray="6,3"/>`,
    ];
    const [xRearB, yTop] = map(yRearOut, hTotal);
    const [xFIn, yU1] = map(yFrontIn, hKorpus), [xRIn, yU0] = map(yRearIn, zUpperFloor);
    const [, yL1] = map(0, zLowerCeil), [, yL0] = map(0, zLowerFloor);
    const [xSt0] = map(spec.hatch.y1, 0);
    const [xChim0] = map(spec.stairWalls.yFront, 0), [xChim1] = map(spec.stairWalls.yChimRear, 0);
    el.push(`<rect x="${xFront.toFixed(1)}" y="${yTop.toFixed(1)}" width="${(xRearB - xFront).toFixed(1)}" height="${(yGround - yTop).toFixed(1)}" fill="url(#hatch-sec2)" stroke="#d9a441" stroke-width="1.8"/>`);
    el.push(`<rect x="${xFIn.toFixed(1)}" y="${yU1.toFixed(1)}" width="${(xRIn - xFIn).toFixed(1)}" height="${(yU0 - yU1).toFixed(1)}" fill="#141920" stroke="#8a95a5" stroke-width="1.1"/>`);
    el.push(`<rect x="${xSt0.toFixed(1)}" y="${yL1.toFixed(1)}" width="${(xRIn - xSt0).toFixed(1)}" height="${(yL0 - yL1).toFixed(1)}" fill="#141920" stroke="#8a95a5" stroke-width="1.1"/>`);
    el.push(`<rect x="${xChim0.toFixed(1)}" y="${yU1.toFixed(1)}" width="${(xChim1 - xChim0).toFixed(1)}" height="${(yU0 - yU1).toFixed(1)}" fill="url(#hatch-sec2)" stroke="#c5d0dc" stroke-width="1.1"/>`);
    const [xK] = map(-2.35, 0);
    el.push(`<text x="${xK.toFixed(1)}" y="${((yL0 + yL1) / 2).toFixed(1)}" text-anchor="middle" fill="#8fb8d8" font-size="9.5" font-weight="700">"K"</text>`);
    // Hlava komínku sání vzduchu nad stropnicí (+0,25 m, nahoře zaslepená, otevřená do týla se svislou mříží)
    const [, yChTop] = map(0, hTotal + 0.25), [, yChCapBot] = map(0, hTotal + 0.17);
    const [xFlue0] = map(-1.25, 0), [xFlue1] = map(-1.45, 0);
    el.push(`<rect x="${xFlue0.toFixed(1)}" y="${yChCapBot.toFixed(1)}" width="${(xFlue1 - xFlue0).toFixed(1)}" height="${(yU0 - yChCapBot).toFixed(1)}" fill="#141920" stroke="#8a95a5" stroke-width="1.0"/>`);
    el.push(`<rect x="${xChim0.toFixed(1)}" y="${yChTop.toFixed(1)}" width="${(xChim1 - xChim0).toFixed(1)}" height="${(yChCapBot - yChTop).toFixed(1)}" fill="url(#hatch-sec2)" stroke="#d9a441" stroke-width="1.3"/>`);
    el.push(`<rect x="${xChim0.toFixed(1)}" y="${yChCapBot.toFixed(1)}" width="${(xFlue0 - xChim0).toFixed(1)}" height="${(yTop - yChCapBot).toFixed(1)}" fill="url(#hatch-sec2)" stroke="#d9a441" stroke-width="1.3"/>`);
    el.push(`<rect x="${xFlue1.toFixed(1)}" y="${yChCapBot.toFixed(1)}" width="${(xChim1 - xFlue1).toFixed(1)}" height="${(yTop - yChCapBot).toFixed(1)}" fill="#141920" stroke="#8a95a5" stroke-width="1.0"/>`);
    const [xGr] = map(-1.52, 0);
    el.push(`<line x1="${xGr.toFixed(1)}" y1="${yChCapBot.toFixed(1)}" x2="${xGr.toFixed(1)}" y2="${yTop.toFixed(1)}" stroke="#d9a441" stroke-width="2.0"/>`);
    el.push(dimLineH(xFront, xRearB, yGround + 30, `hloubka ${fmtDual(dTotal, spec)}`, yGround, '#d9a441'));
    el.push(dimLineV(xRearB + 26, yTop, yGround, fmtDual(hTotal, spec), xRearB, '#d9a441'));
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Řez B-B' ${spec.name}">${svgDefs('sec2')}${el.join('\n')}</svg>`;
  }
  if (spec.atypType === 'A-sikmy') {
    const baseSvg = renderA180Sec2SVG(spec.baseSpec);
    return baseSvg.replace(spec.baseSpec.name, spec.name);
  }
  if (spec.atypType === 'A-dvoupatrovy') {
    const W = 760, H = 420, s = 48, xFront = 190, yGround = 352;
    const map = (yM, z) => [xFront + (-yM) * s, yGround - z * s];
    const { dTotal, dBody, zLowerFloor, zLowerCeil, zUpperFloor, hKorpus, hTotal, doorOuterH, doorOuterSillZ } = spec.dimsM;
    const { yFrontIn, yRearIn, yRearBodyOut, yRearExtOut } = spec.coords;
    const el = [
      `<rect width="${W}" height="${H}" fill="#12161c"/>`,
      `<rect width="${W}" height="${H}" fill="url(#grid-sec2)"/>`,
      `<text x="18" y="24" fill="#e8e6e3" font-size="13" font-weight="600" font-family="Inter, sans-serif">PŘÍČNÝ ŘEZ II–II' — ${spec.name}</text>`,
      `<text x="18" y="40" fill="#8f9aa8" font-size="10" font-family="JetBrains Mono, monospace">Vstup pouze v horním patře přes vykonzolovanou inundační šachtu (1,35 m) · Plná týlová zeď v dolním patře</text>`,
      `<line x1="20" y1="${yGround}" x2="${W - 20}" y2="${yGround}" stroke="#4e5968" stroke-width="1" stroke-dasharray="6,3"/>`,
    ];
    const [xRearB, yTop] = map(yRearBodyOut, hTotal), [xRearE] = map(yRearExtOut, 0);
    const [xFIn, yU1] = map(yFrontIn, hKorpus), [xRIn, yU0] = map(yRearIn, zUpperFloor);
    const [, yL1] = map(0, zLowerCeil), [, yL0] = map(0, zLowerFloor);
    el.push(`<rect x="${xFront.toFixed(1)}" y="${yTop.toFixed(1)}" width="${(xRearB - xFront).toFixed(1)}" height="${(yGround - yTop).toFixed(1)}" fill="url(#hatch-sec2)" stroke="#d9a441" stroke-width="1.8"/>`);
    el.push(`<rect x="${xFIn.toFixed(1)}" y="${yU1.toFixed(1)}" width="${(xRIn - xFIn).toFixed(1)}" height="${(yU0 - yU1).toFixed(1)}" fill="#141920" stroke="#8a95a5" stroke-width="1.1"/>`);
    el.push(`<rect x="${xFIn.toFixed(1)}" y="${yL1.toFixed(1)}" width="${(xRIn - xFIn).toFixed(1)}" height="${(yL0 - yL1).toFixed(1)}" fill="#141920" stroke="#8a95a5" stroke-width="1.1"/>`);
    // Upper entrance doorway + cantilevered inundation shaft with 45° corbel!
    const [, yD1] = map(0, doorOuterSillZ + doorOuterH), [, yD0] = map(0, doorOuterSillZ);
    const [, yShBot] = map(0, zUpperFloor - 0.16), [, yCorb] = map(0, zUpperFloor - 1.40);
    el.push(`<rect x="${xRIn.toFixed(1)}" y="${yD1.toFixed(1)}" width="${(xRearB - xRIn).toFixed(1)}" height="${(yD0 - yD1).toFixed(1)}" fill="#1d2633" stroke="#e6a84c" stroke-width="1.2"/>`);
    el.push(`<polygon points="${xRearB.toFixed(1)},${yU1.toFixed(1)} ${xRearE.toFixed(1)},${yU1.toFixed(1)} ${xRearE.toFixed(1)},${yShBot.toFixed(1)} ${xRearB.toFixed(1)},${yCorb.toFixed(1)}" fill="url(#hatch-sec2)" stroke="#d9a441" stroke-width="1.5"/>`);
    el.push(`<text x="${((xRearB + xRearE) / 2).toFixed(1)}" y="${((yU1 + yShBot) / 2).toFixed(1)}" text-anchor="middle" fill="#e6ecf2" font-size="8" font-weight="700">INUND. ŠACHTA</text>`);
    el.push(dimLineH(xFront, xRearB, yGround + 24, `tělo ${fmtM(dBody)} m`, yGround, '#6b9ac4'));
    el.push(dimLineH(xFront, xRearE, yGround + 50, `vč. šachty ${fmtDual(dTotal, spec)}`, yGround, '#d9a441'));
    el.push(dimLineV(xRearE + 26, yTop, yGround, fmtDual(hTotal, spec), xRearB, '#d9a441'));
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Řez II-II' ${spec.name}">${svgDefs('sec2')}${el.join('\n')}</svg>`;
  }
  if (spec.atypType === 'C-180') {
    // Authentic cross-section II-II' matching Vít Pažourek's measured section (docs/zdroje/c180-tk-vz724/c180-tk-01.png & c180-tk-03.png)!
    const W = 760, H = 410, s = 76, xFront = 215, yGround = 328;
    const map = (yM, z) => [xFront + (-yM) * s, yGround - z * s];
    const { dTotal, hFloor, hTotal, rRoof, zTableBot, zTableConc, zTableTop, zSill, zSillOut, zFireAxis, zSlitTopIn, zSlitTopOut, zCeil, doorOuterH, doorOuterSillZ } = spec.dimsM;
    const { yFrontIn, yRearIn, yRearBodyOut, yCenter, rWell } = spec.coords;
    const el = [
      `<rect width="${W}" height="${H}" fill="#12161c"/>`,
      `<rect width="${W}" height="${H}" fill="url(#grid-sec2)"/>`,
      `<text x="18" y="24" fill="#e8e6e3" font-size="13" font-weight="600" font-family="Inter, sans-serif">PŘÍČNÝ ŘEZ II–II' — ${spec.name}</text>`,
      `<text x="18" y="40" fill="#8f9aa8" font-size="10" font-family="JetBrains Mono, monospace">Zaměření V. Pažourek 2007 (5/1201 Oslnovice): stůl 800 mm + 50 mm prkna · parapet 340 mm · štěrbina 310 mm · TK vz. 7/24 pal. výška 450 mm</text>`,
      `<line x1="20" y1="${yGround}" x2="${W - 20}" y2="${yGround}" stroke="#4e5968" stroke-width="1" stroke-dasharray="6,3"/>`,
    ];
    const [xRearB, yTop] = map(yRearBodyOut, hTotal), [, yFil] = map(0, hTotal - rRoof);
    const [xFIn, yCe] = map(yFrontIn, zCeil), [xRIn, yFl] = map(yRearIn, hFloor);
    const [xWell] = map(yCenter + rWell, 0);
    const [, ySil] = map(0, zSill), [, ySilO] = map(0, zSillOut);
    const [, ySlT] = map(0, zSlitTopIn), [, ySlTO] = map(0, zSlitTopOut);
    const [, yTB] = map(0, zTableBot), [, yTC] = map(0, zTableConc), [, yTT] = map(0, zTableTop);
    const [, yFA] = map(0, zFireAxis);
    const [, yD0] = map(0, doorOuterSillZ), [, yD1] = map(0, doorOuterSillZ + doorOuterH);
    const rPx = rRoof * s;

    // Outer concrete silhouette
    el.push(`<path d="M ${xFront.toFixed(1)},${yGround.toFixed(1)} L ${xFront.toFixed(1)},${yFil.toFixed(1)} A ${rPx.toFixed(1)},${rPx.toFixed(1)} 0 0,1 ${(xFront + rPx).toFixed(1)},${yTop.toFixed(1)} L ${(xRearB - rPx).toFixed(1)},${yTop.toFixed(1)} A ${rPx.toFixed(1)},${rPx.toFixed(1)} 0 0,1 ${xRearB.toFixed(1)},${yFil.toFixed(1)} L ${xRearB.toFixed(1)},${yGround.toFixed(1)} Z" fill="url(#hatch-sec2)" stroke="#d9a441" stroke-width="1.8"/>`);
    // Interior room cavity
    el.push(`<rect x="${xFIn.toFixed(1)}" y="${yCe.toFixed(1)}" width="${(xRIn - xFIn).toFixed(1)}" height="${(yFl - yCe).toFixed(1)}" fill="#141920" stroke="#8a95a5" stroke-width="1.1"/>`);
    // Front slit with sloped lintel soffit (drip edge) & parapet ozub step!
    const xMid = (xFront + xFIn) / 2;
    el.push(`<polygon points="${(xFront - 1).toFixed(1)},${ySlTO.toFixed(1)} ${(xFIn + 1).toFixed(1)},${ySlT.toFixed(1)} ${(xFIn + 1).toFixed(1)},${ySil.toFixed(1)} ${xMid.toFixed(1)},${ySil.toFixed(1)} ${xMid.toFixed(1)},${ySilO.toFixed(1)} ${(xFront - 1).toFixed(1)},${ySilO.toFixed(1)}" fill="#12161c" stroke="#6b9ac4" stroke-width="1.3"/>`);
    // Cantilevered shooting table (800 mm concrete with tapered haunch + 50 mm wooden planks)
    el.push(`<polygon points="${xFIn.toFixed(1)},${yTC.toFixed(1)} ${xWell.toFixed(1)},${yTC.toFixed(1)} ${xWell.toFixed(1)},${(yTB - 4).toFixed(1)} ${xFIn.toFixed(1)},${(yTB + 5).toFixed(1)}" fill="url(#hatch-sec2)" stroke="#c5d0dc" stroke-width="1.2"/>`);
    el.push(`<rect x="${xFIn.toFixed(1)}" y="${yTT.toFixed(1)}" width="${(xWell - xFIn).toFixed(1)}" height="${(yTC - yTT).toFixed(1)}" fill="#c9964c"/>`);
    // Rear straight doorway
    el.push(`<rect x="${xRIn.toFixed(1)}" y="${yD1.toFixed(1)}" width="${(xRearB - xRIn + 1).toFixed(1)}" height="${(yD0 - yD1).toFixed(1)}" fill="#12161c" stroke="#e6a84c" stroke-width="1.2"/>`);
    // TK vz. 7/24 firing axis (+450 mm above wooden planks!)
    el.push(`<line x1="${(xFront - 52).toFixed(1)}" y1="${yFA.toFixed(1)}" x2="${(xWell + 8).toFixed(1)}" y2="${yFA.toFixed(1)}" stroke="#d97762" stroke-width="1.4" stroke-dasharray="6,3"/>`);
    el.push(`<text x="${(xFront - 56).toFixed(1)}" y="${(yFA + 3).toFixed(1)}" text-anchor="end" fill="#d97762" font-size="8.8" font-family="JetBrains Mono, monospace">TK vz. 7/24 (450 mm)</text>`);
    // Measured callouts from c180-tk-01.png!
    el.push(dimLineV(xFront - 26, ySlT, ySil, '310 mm', xFront, '#6b9ac4'));
    el.push(dimLineV(xFront - 26, ySil, yTT, '340 mm', xFront, '#6b9ac4'));
    el.push(dimLineH(xFIn, xWell, yTB + 18, 'stůl 800 mm', yTB, '#c9964c'));
    el.push(dimLineH(xFront, xRearB, yGround + 32, `celková hloubka ${fmtDual(dTotal, spec)}`, yGround, '#d9a441'));
    el.push(dimLineV(xRearB + 28, yTop, yGround, fmtDual(hTotal, spec), xRearB, '#d9a441'));
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Řez II-II' ${spec.name}">${svgDefs('sec2')}${el.join('\n')}</svg>`;
  }
  if (spec.atypType === 'Brno-1-31') {
    const W = 760, H = 390, s = 64, xFront = 220, yGround = 304;
    const map = (yM, z) => [xFront + (-yM) * s, yGround - z * s];
    const { dTotal, dBody, hFloor, hKorpus, hTotalFront, hTotalRear, rRoof } = spec.dimsM;
    const { yFrontIn, yRearIn, yRearBodyOut, yRearExtOut } = spec.coords;
    const sh = spec.shaft;
    const gt = spec.gutter;
    const el = [];
    el.push(`<rect width="${W}" height="${H}" fill="#12161c"/>`, `<rect width="${W}" height="${H}" fill="url(#grid-sec2)"/>`);
    el.push(`<text x="18" y="24" fill="#e8e6e3" font-size="13" font-weight="600" font-family="Inter, sans-serif">PODÉLNÝ ŘEZ II–II' — ${spec.name} (svislá šachta &amp; spádovaná stropnice)</text>`);
    el.push(`<line x1="20" y1="${yGround}" x2="${W - 20}" y2="${yGround}" stroke="#4e5968" stroke-width="1" stroke-dasharray="6,3"/>`);

    // Sloped body profile (front hTotalFront -> rear edge of body hTotalRear) + shaft (hTop)
    const [bL, yTopF] = map(0, hTotalFront), [bR, yTopR] = map(yRearBodyOut, hTotalRear);
    const [, yBot] = map(0, 0), [, yFilF] = map(0, hTotalFront - rRoof);
    const rPx = rRoof * s;
    const [shR, yShTop] = map(sh.y0, sh.hTop);
    el.push(`<path d="M ${bL.toFixed(1)},${yBot.toFixed(1)} L ${bL.toFixed(1)},${yFilF.toFixed(1)} A ${rPx.toFixed(1)},${rPx.toFixed(1)} 0 0,1 ${(bL + rPx).toFixed(1)},${yTopF.toFixed(1)} L ${bR.toFixed(1)},${yTopR.toFixed(1)} L ${bR.toFixed(1)},${yShTop.toFixed(1)} L ${shR.toFixed(1)},${yShTop.toFixed(1)} L ${shR.toFixed(1)},${yBot.toFixed(1)} Z" fill="url(#hatch-sec2)" stroke="#d9a441" stroke-width="1.8"/>`);

    // Combat room
    const [iL, yCeil] = map(yFrontIn, hKorpus), [iR, yFl] = map(yRearIn, hFloor);
    el.push(`<rect x="${iL.toFixed(1)}" y="${yCeil.toFixed(1)}" width="${(iR - iL).toFixed(1)}" height="${(yFl - yCeil).toFixed(1)}" fill="#141920" stroke="#8a95a5" stroke-width="1.1"/>`);

    // Gutter
    const [gL, gTop] = map(gt.y1, hFloor), [gR, gBot] = map(gt.y0, hFloor - gt.depth);
    el.push(`<rect x="${gL.toFixed(1)}" y="${gTop.toFixed(1)}" width="${(gR - gL).toFixed(1)}" height="${(gBot - gTop).toFixed(1)}" fill="#141920" stroke="#6b9ac4" stroke-width="1.0"/>`);

    // Shaft interior (extends right up to bunker rear wall sh.y1) + ladder rungs
    const [siL, ySiTop] = map(sh.y1, sh.hTop), [siR, ySiBot] = map(sh.y0 + sh.wallT, hFloor - 0.15);
    el.push(`<rect x="${siL.toFixed(1)}" y="${ySiTop.toFixed(1)}" width="${(siR - siL).toFixed(1)}" height="${(ySiBot - ySiTop).toFixed(1)}" fill="#141920" stroke="#8a95a5" stroke-width="1.0"/>`);
    for (let z = 0.65; z <= 2.25; z += 0.35) {
      const [rx0, rz] = map(sh.y0 + sh.wallT, z);
      const [rx1] = map(sh.y0 + sh.wallT + 0.14, z);
      el.push(`<line x1="${rx0.toFixed(1)}" y1="${rz.toFixed(1)}" x2="${rx1.toFixed(1)}" y2="${rz.toFixed(1)}" stroke="#c9964c" stroke-width="2.0"/>`);
    }

    // Simple concrete embrasure opening
    const em = spec.embrasures[0];
    if (em) {
      const [eL, eT] = map(0, em.z + em.concreteOuterH / 2);
      const [eR, eB] = map(yFrontIn, em.z - em.concreteOuterH / 2);
      el.push(`<rect x="${eL.toFixed(1)}" y="${eT.toFixed(1)}" width="${(eR - eL).toFixed(1)}" height="${(eB - eT).toFixed(1)}" fill="#141920" stroke="#d9a441" stroke-width="1.2"/>`);
    }

    el.push(dimLineV(bL - 36, yTopF, yBot, `čelo ${fmtDual(hTotalFront, spec)}`, bL, '#d9a441'));
    el.push(dimLineV(shR + 36, yShTop, yBot, `šachta ${fmtDual(sh.hTop, spec)}`, shR, '#6b9ac4'));
    el.push(dimLineH(bL, shR, yGround + 30, `celková hloubka ${fmtDual(dTotal, spec)} (tělo ${fmtM(dBody)} m)`, yGround));
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Řez II-II' ${spec.name}">${svgDefs('sec2')}${el.join('\n')}</svg>`;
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
