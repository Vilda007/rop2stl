// lo37-atyp.js — Parametric SSOT + Watertight 3D Builder + CAD SVG Blueprints for LO vz. 37 Atypy.
// Primary sources:
//   - [KST 30.984/1937] data/kst/37-30984.pdf: A-180 šikmý (max. 10% sklon stropu a podlahy + prodloužená základová zeď)
//   - [ROPIKY.NET] Stavební úsek 5 Vranov nad Dyjí (5/1201/C-180 Oslnovice aj.): půlkruhový atyp C-180 (3 střílny 180°, TK vz. 24)
//   - [ROPIKY.NET / VII/LI/27] LI/27/A-140Z (přechody řeky Moravy, žel. most Devínská Nová Ves – Marchegg, 3. 8. 1938):
//     docs/plany/li-27-a140z/plan-ropiky.jpg (zaměřil T. Svoboda 04/1992) — 2 bojová patra (4× střílna K: -80 a +130 cm),
//     čelo 520 cm bez uší, stěny 80 cm, dolní patro 185 cm bez vchodu, mezipatrová deska 25 cm s průlezem 65×80 cm a žebříkem
//     v levé střelecké místnosti, horní patro 200 cm se vstupem přes inundační šachtu 130×135 cm (mříž R238 panty vlevo dovnitř,
//     proti vchodu vchodová střílna R241A + nasávání ventilátoru R244, vpravo pancéřové dveře R239 panty vpravo dovnitř), strop 106 cm (5,66 m).
//   - [KST / ROPIKY.NET] Atypická velitelská pozorovatelna LO (pětiboký objekt se 3 pozorovacími průzory 180° + 2× R246)

import {
  MeshBuilder, ensureCCW, ensureCW, addLegoFloorTop,
  computeLegoRimPoints, addLegoStudCap, addLegoSocketCap,
} from '../geometry/polygon-ops.js?v=202612111900';
import { computeA180Spec } from '../geometry/lo37-a.js?v=202612112100';
import { buildA180Model } from '../mesh/a180-builder.js?v=202612112300';
import { renderPlanSVG as renderA180PlanSVG, renderSection1SVG as renderA180Sec1SVG, renderSection2SVG as renderA180Sec2SVG } from '../drawings/svg-a180.js?v=202612110020';
import {
  MATERIAL_COLORS, mergeAll, findSegmentContaining, openingRingOnSegment, centeredRectRing,
  insetPolygonCCW, roundPolygonCorners, addSteppedEmbrasureInsert, addRoundedRoofLoft,
  addRoofGrassCap, periscopeCutouts, computeRoofLegoStuds, addKorpusTopRimWithJoints, addRoofBottomWithJoints,
  addPeriscopesGeneric, addGunTableAndMG, addSoldier1938, addGenericBottomStamp,
  computeDoorHingeMetrics, addRobustDoorHingeMount, buildGenericArticulatedDoors,
  fmtM, fmtDual, ptsToPath, svgDefs, dimLineH, dimLineV,
} from '../mesh/lo-shared.js?v=202612112300';
import { addWallWithMultiOpenings } from './to-srub.js?v=202612112000';

export const LO37_ATYP_SWITCHERS = [
  {
    key: 'atypType',
    label: 'Typ atypického objektu LO vz. 37',
    options: [
      { value: 'A-sikmy',        label: 'A-180 šikmý (10 % · výnos 30.984/37)' },
      { value: 'C-180',          label: 'C-180 půlkruhový (Vranov · 3 střílny)' },
      { value: 'A-dvoupatrovy',  label: 'LI/27/A-140Z dvoupatrový (inundační · 4 střílny)' },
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
      clearR: 0.25 / mmPerM,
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
      count: 4,
      positions: [
        { role: 'střelec horní vlevo',  pose: 'gunner',    x: -1.62, y: -1.38, z: zUpperFloor, facing: Math.PI - 0.35 },
        { role: 'střelec horní vpravo', pose: 'gunner',    x: +1.62, y: -1.38, z: zUpperFloor, facing: 0.35 },
        { role: 'střelec dolní vlevo',  pose: 'gunner',    x: -1.62, y: -1.38, z: zLowerFloor, facing: Math.PI - 0.35 },
        { role: 'střelec dolní vpravo', pose: 'commander', x: +1.62, y: -1.38, z: zLowerFloor, facing: 0.35 },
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
      // R238 entry lattice grille: hinges on LEFT (-X) jamb, opens INWARD (+Y) against left vestibule wall!
      r238Pivot: {
        x: doorX - doorOuterW / 2 - 0.015,
        y: yRearIn + wallClr,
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
        handleSide: -1,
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

/**
 * Authentic LI/27/A-140Z two-story inundation bunker builder (4× embrasures K, upper-only entrance
 * via cantilevered rear inundation shaft 130×135 cm: R238 lattice grille hinged left opening inward,
 * R241A entrance loophole + ventilator intake opposite entrance, R239 armored door on right hinged right
 * opening inward; 25 cm inter-floor slab with 65×80 cm floor hatch + vertical steel ladder in LEFT casemate).
 */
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

  if (spec.opts.mode === 'exterior') {
    const concrete = new MeshBuilder(1e-5);
    const metal = new MeshBuilder(1e-5);
    const zWallTop = hTotal - rRoof;
    const ops = new Map();
    const pushOp = (seg, op) => { if (!seg) return; if (!ops.has(seg.idx)) ops.set(seg.idx, []); ops.get(seg.idx).push(op); };

    // Punch ALL 4 embrasures (2 lower + 2 upper!) cleanly through outer walls!
    for (const em of embrasures) {
      const seg = findSegmentContaining(outer, em.outXY[0], em.outXY[1], 0.10);
      if (!seg) continue;
      const du = (em.concreteOuterW / 2) / seg.len;
      const op = { u0: seg.u - du, u1: seg.u + du, z0: em.z - em.concreteOuterH / 2, z1: em.z + em.concreteOuterH / 2 };
      pushOp(seg, op);
      const r0 = openingRingOnSegment(seg.a, seg.b, op.u0, op.u1, op.z0, op.z1);
      const dx = seg.b[0] - seg.a[0], dy = seg.b[1] - seg.a[1];
      const dirU = [dx / seg.len, dy / seg.len], normalIn = [-dy / seg.len, dx / seg.len];
      const cXY = [seg.a[0] + seg.u * dx, seg.a[1] + seg.u * dy];
      const r1 = centeredRectRing(cXY, dirU, normalIn, em.wallT * 0.84, em.concreteOuterW - 0.02, em.z, em.concreteOuterH - 0.02);
      concrete.addSteppedTunnel([r0, r1], true);
      const steps = details.embrasureSteps ? em.steps : [em.steps[0], em.steps[em.steps.length - 1]];
      addSteppedEmbrasureInsert(metal, cXY, dirU, normalIn, em.z, em.wallT, steps, em.concreteOuterW - 0.01, em.concreteOuterH - 0.01, true);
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
      addRoofGrassCap(grass, spec.rawBodyOuter, spec.bodyCornerRadii, hTotal, rRoof, 0.06, 0.14, 3, pCuts, roofLegoOpts);
      parts.grass = {
        label: 'Terénní zához (tráva)',
        mesh: grass, qa: grass.verifyManifold(),
        submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: grass.toPositionArray(mmPerM) }],
      };
    }
  } else {
    // INTERIOR MODE: TRUE 3-PART VERTICAL SPLIT FOR LI/27/A-140Z!
    //   1. parts.korpus      = 1. Dolní bojové patro (0.00 .. zLowerCeil = 2.35 m, 2× dolní střílna K, bez vchodu, žebřík vlevo)
    //   2. parts.horniPatro  = 2. Horní bojové patro (2.35 .. 4.60 m, vč. 25 cm mezipatrové desky s průlezem 65×80 cm vlevo,
    //                          inundační šachtou, mříží R238 vlevo, R241A + nasáváním ventilátoru proti vchodu, dveřmi R239 vpravo!)
    //   3. parts.strecha     = 3. Stropnice 1,06 m s 2× R246 (4.60 .. 5.66 m)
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
      lowC.addSteppedTunnel([rOut, [rInRaw[1], rInRaw[0], rInRaw[3], rInRaw[2]]], false);
      const dx = sOut.b[0] - sOut.a[0], dy = sOut.b[1] - sOut.a[1];
      const dirU = [dx / sOut.len, dy / sOut.len], normalIn = [-dy / sOut.len, dx / sOut.len];
      const cXY = [sOut.a[0] + sOut.u * dx, sOut.a[1] + sOut.u * dy];
      const steps = details.embrasureSteps ? em.steps : [em.steps[0], em.steps[em.steps.length - 1]];
      addSteppedEmbrasureInsert(lowM, cXY, dirU, normalIn, em.z, em.wallT, steps, em.concreteOuterW - 0.01, em.concreteOuterH - 0.01, false);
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
      upC.addSteppedTunnel([rOut, [rInRaw[1], rInRaw[0], rInRaw[3], rInRaw[2]]], false);
      const dx = sOut.b[0] - sOut.a[0], dy = sOut.b[1] - sOut.a[1];
      const dirU = [dx / sOut.len, dy / sOut.len], normalIn = [-dy / sOut.len, dx / sOut.len];
      const cXY = [sOut.a[0] + sOut.u * dx, sOut.a[1] + sOut.u * dy];
      const steps = details.embrasureSteps ? em.steps : [em.steps[0], em.steps[em.steps.length - 1]];
      addSteppedEmbrasureInsert(upM, cXY, dirU, normalIn, em.z, em.wallT, steps, em.concreteOuterW - 0.01, em.concreteOuterH - 0.01, false);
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
      upC.addSteppedTunnel([rV, [rRRaw[1], rRRaw[0], rRRaw[3], rRRaw[2]]], false);
      const steps241 = details.embrasureSteps ? entrEmbr.steps : [entrEmbr.steps[0], entrEmbr.steps[entrEmbr.steps.length - 1]];
      addSteppedEmbrasureInsert(upM, [entrEmbr.xVest, ySpS], [1, 0], [0, 1], entrEmbr.z, ySpN - ySpS, steps241, entrEmbr.outerW - 0.01, entrEmbr.outerH - 0.01, false);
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
      addRoofGrassCap(roofGrass, spec.rawBodyOuter, spec.bodyCornerRadii, hTotal, rRoof, 0.06, 0.14, 3, pCuts, roofLegoOpts);
    }

    const lowBare = mergeAll([lowC, lowM]);
    const lowEqOnly = mergeAll([eqLowM, eqLowW, eqLowCrew]);
    const lowFull = mergeAll([lowC, lowM, eqLowM, eqLowW, eqLowCrew]);
    const upBare = mergeAll([upC, upM]);
    const upEqOnly = mergeAll([eqUpM, eqUpW, eqUpCrew]);
    const upFull = mergeAll([upC, upM, eqUpM, eqUpW, eqUpCrew]);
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
    if (eqLowCrew.faces.length) lowEqSubs.push({ key: 'crew', color: MATERIAL_COLORS.crew, positionsMm: eqLowCrew.toPositionArray(mmPerM) });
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
    if (eqUpCrew.faces.length) upEqSubs.push({ key: 'crew', color: MATERIAL_COLORS.crew, positionsMm: eqUpCrew.toPositionArray(mmPerM) });
    if (upEqSubs.length) parts.equipment = { label: 'Výzbroj horního patra (2× kulomet)', mesh: upEqOnly, qa: upEqOnly.verifyManifold(), submeshes: upEqSubs };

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
      addRoofGrassCap(grass, spec.rawBodyOuter, spec.bodyCornerRadii, hTotal, rRoof, 0.06, 0.14, 3, pCuts, roofLegoOpts);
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
      addRoofGrassCap(roofGrass, spec.rawBodyOuter, spec.bodyCornerRadii, hTotal, rRoof, 0.06, 0.14, 3, pCuts, roofLegoOpts);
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
    return buildLI27TwoStoryModel(spec);
  }

  return buildCompactAtypModel(spec);
}

// ============================================================================
// SYNCHRONIZED 2D CAD SVG BLUEPRINTS FOR ALL 4 LO vz. 37 ATYPS
// ============================================================================
export function renderLO37AtypPlanSVG(spec) {
  if (spec.atypType === 'A-sikmy') {
    const baseSvg = renderA180PlanSVG(spec.baseSpec);
    return baseSvg.replace(spec.baseSpec.name, spec.name);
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
